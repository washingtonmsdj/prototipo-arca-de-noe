// Shell desktop da Arca de Noé (Electron).
// Serve desktop/app-dist pelo protocolo arca:// e abre direto em /arca.
// Janela fullscreen/borderless/windowed persistida (lib/window-settings.cjs);
// saves atômicos com .bak (lib/saves.cjs). Laboratório fora do pacote.
const { app, BrowserWindow, protocol, net, ipcMain, screen, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const steam = require("./steam/steam.cjs");
const { resolveRequest } = require("./lib/protocol.cjs");
const { atomicWriteFile } = require("./lib/saves.cjs");
const {
  normalizeSettings, mergeWindowSettings, pickDisplay, windowOptionsFor,
  planWindowChange, shortcutAction, shouldCaptureCursor,
} = require("./lib/window-settings.cjs");
const { ACHIEVEMENTS, STATS } = require("./steam/achievements.cjs");
const { inputDefinitions } = require("./steam/input-actions.cjs");
const { createInputBridge } = require("./steam/input-bridge.cjs");
const { createLogger, crashReport, rendererGoneMessage, errorPageHtml } =
  require("./lib/diagnostics.cjs");
const { resolveBuildInfo, parseBuildInfoFile } = require("./lib/version.cjs");
const { editionInfo, steamFeatureAllowed, saveSlotAllowed } = require("./lib/edition.cjs");
const {
  normalizeInputSettings, effectiveBindings, setBinding, resetBindings,
  mergeInputSettings,
} = require("./lib/input-settings.cjs");

const APP_DIST = path.join(__dirname, "app-dist");
const ENTRY_URL = "arca://game/arca";

protocol.registerSchemesAsPrivileged([
  { scheme: "arca", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit(); // 2ª abertura foca a janela

let mainWindow = null;
let logger = null;
let build = null;
let edition = editionInfo(); // full até loadBuildInfo declarar demo
let showingErrorPage = false;

// Versão/canal: package.json + build-info.json do CI (ao lado do exe
// no pacote; na pasta desktop/ em dev) + env p/ teste local.
function loadBuildInfo() {
  const candidates = [
    path.join(process.resourcesPath || "", "..", "build-info.json"),
    path.join(__dirname, "build-info.json"),
  ];
  let fromFile = {};
  for (const file of candidates) {
    try { fromFile = parseBuildInfoFile(fs.readFileSync(file, "utf8")); break; }
    catch { /* próximo */ }
  }
  // Edição: env de teste > build-info do CI > build-manifest do
  // prepare-dist (--edition demo). Sem declaração = full (lib/edition.cjs).
  let manifestEdition;
  try {
    manifestEdition = JSON.parse(
      fs.readFileSync(path.join(APP_DIST, "build-manifest.json"), "utf8")).edition;
  } catch { /* sem manifest: segue full */ }
  edition = editionInfo(process.env.ARCA_EDITION || fromFile.edition || manifestEdition);
  if (edition.declaredInvalid) {
    // Declarado fora de full/demo fecha restritivo (demo), nunca full.
    console.error(`[edition] edição declarada inválida "${edition.declaredEdition}": ` +
      "limites da demo aplicados");
  }
  let packageVersion = null;
  try { packageVersion = require("./package.json").version; } catch { /* segue */ }
  return resolveBuildInfo({
    packageVersion: fromFile.version || packageVersion,
    declaredChannel: process.env.ARCA_CHANNEL || fromFile.declaredChannel,
    isPackaged: app.isPackaged,
    buildSha: process.env.ARCA_BUILD_SHA || fromFile.buildSha,
  });
}

function logsDir() { return path.join(app.getPath("userData"), "logs"); }

function log(level, scope, message) {
  if (logger) logger.log(level, scope, message);
  if (level === "error" || level === "crash") console.error(`[${scope}]`, message);
}

// Tela de erro amigável no lugar do jogo; detalhe técnico só no log.
function showErrorPage(message) {
  if (!mainWindow || mainWindow.isDestroyed() || showingErrorPage) return;
  showingErrorPage = true;
  const html = errorPageHtml({ message, build });
  mainWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
}

function handleCrash(kind, error) {
  const message = error && error.message ? error.message : String(error);
  log("crash", kind, crashReport({
    kind, message, stack: error && error.stack, build,
    platform: `${process.platform} ${process.arch}`,
    electron: process.versions.electron,
  }));
  showErrorPage("O jogo encontrou um erro inesperado e precisou parar esta tela.");
}
let settings = null;
let previousMode = "borderless"; // p/ onde Esc/F11 volta do fullscreen
let quitTimer = null;
let persistTimer = null;

function displays() {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d) => ({
    id: d.id, primary: d.id === primaryId, bounds: d.bounds, workArea: d.workArea,
  }));
}

function settingsFile() {
  return path.join(app.getPath("userData"), "window-settings.json");
}

function loadSettings() {
  let raw = null;
  try { raw = JSON.parse(fs.readFileSync(settingsFile(), "utf8")); } catch { /* 1ª vez */ }
  settings = normalizeSettings(raw, displays());
  if (settings.mode !== "fullscreen") previousMode = settings.mode;
  return settings;
}

function persistSettings() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try { atomicWriteFile(settingsFile(), JSON.stringify(settings, null, 2)); }
    catch (error) { console.error("[window] não salvou settings:", error.message); }
  }, 300);
}

// Acessibilidade de entrada (rodada 12): remapeamento + câmera
// persistidos em userData/input-settings.json, fora dos saves
// (não sincroniza pela nuvem: binding é do dispositivo/PC).
let inputSettings = normalizeInputSettings(null);

function inputSettingsFile() {
  return path.join(app.getPath("userData"), "input-settings.json");
}

function loadInputSettings() {
  let raw = null;
  try { raw = JSON.parse(fs.readFileSync(inputSettingsFile(), "utf8")); } catch { /* 1ª vez */ }
  inputSettings = normalizeInputSettings(raw);
  return inputSettings;
}

function persistInputSettings() {
  try { atomicWriteFile(inputSettingsFile(), JSON.stringify(inputSettings, null, 2)); }
  catch (error) { console.error("[input] não salvou settings:", error.message); }
  if (mainWindow && !mainWindow.isDestroyed())
    mainWindow.webContents.send("input:settings-changed", inputSettingsView());
}

function inputSettingsView() {
  return { settings: inputSettings, effective: effectiveBindings(inputSettings) };
}

function notifySettings() {
  if (mainWindow && !mainWindow.isDestroyed())
    mainWindow.webContents.send("window:settings-changed", settings);
}

// Troca de moldura (borderless <-> windowed) recria a janela e
// recarrega o jogo — a UI deve salvar antes de pedir (docs/STEAM.md).
// Fullscreen, monitor e resolução aplicam ao vivo.
function applySettings(next) {
  const plan = planWindowChange(settings, normalizeSettings(next, displays()));
  settings = normalizeSettings(next, displays());
  if (settings.mode !== "fullscreen") previousMode = settings.mode;
  persistSettings();
  if (!mainWindow || mainWindow.isDestroyed()) { createWindow(); return { applied: "created", settings }; }
  if (plan.apply === "recreate") {
    const old = mainWindow;
    mainWindow = null;
    createWindow();
    old.destroy();
    return { applied: "recreated", settings };
  }
  const display = pickDisplay(settings, displays());
  if (settings.mode === "fullscreen") {
    mainWindow.setBounds(display.bounds);
    mainWindow.setFullScreen(true);
  } else {
    if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
    const opts = windowOptionsFor(settings, display);
    mainWindow.setBounds({ x: opts.x, y: opts.y, width: opts.width, height: opts.height });
  }
  notifySettings();
  return { applied: "live", settings };
}

function toggleFullscreen() {
  applySettings({ ...settings, mode: settings.mode === "fullscreen" ? previousMode : "fullscreen" });
}

// Saída segura: avisa o renderer (autosave) e fecha em 1,5 s;
// segundo Ctrl+Q fecha na hora.
function requestQuit() {
  if (quitTimer) { clearTimeout(quitTimer); app.quit(); return; }
  if (mainWindow && !mainWindow.isDestroyed())
    mainWindow.webContents.send("app:quit-requested");
  quitTimer = setTimeout(() => app.quit(), 1500);
}

function createWindow() {
  const win = new BrowserWindow({
    ...windowOptionsFor(settings, pickDisplay(settings, displays())),
    title: build ? build.title + (edition.isDemo ? " — Demo" : "") : edition.displayName,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, // pausa é do jogo, não do shell
    },
  });
  mainWindow = win;
  win.once("ready-to-show", () => { win.show(); notifySettings(); });
  win.loadURL(ENTRY_URL);

  // Título sempre com versão/canal (suporte identifica a build).
  win.on("page-title-updated", (event) => {
    event.preventDefault();
    if (build) win.setTitle(build.title + (edition.isDemo ? " — Demo" : ""));
  });
  win.webContents.on("render-process-gone", (_event, details) => {
    const friendly = rendererGoneMessage(details.reason);
    if (!friendly) return; // clean-exit
    log("crash", "renderer", crashReport({
      kind: `render-process-gone:${details.reason}`, message: friendly, build,
      platform: `${process.platform} ${process.arch}`,
      electron: process.versions.electron,
    }));
    showErrorPage(friendly);
  });
  win.webContents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = navegação abortada
    log("error", "load", `falha ao carregar ${url}: ${code} ${description}`);
    showErrorPage("O jogo não conseguiu carregar. Verifique a integridade dos arquivos na Steam.");
  });
  win.webContents.on("did-finish-load", () => {
    if (win.webContents.getURL() === ENTRY_URL) showingErrorPage = false;
  });
  // Erros do renderer (console.error) vão p/ o log, mascarados.
  win.webContents.on("console-message", (_event, level, message) => {
    if (level >= 3) log("error", "renderer", message);
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("arca://")) event.preventDefault();
  });

  win.webContents.on("before-input-event", (event, input) => {
    const action = shortcutAction(input, { fullscreen: settings.mode === "fullscreen" });
    if (!action) return;
    event.preventDefault();
    if (action === "toggle-fullscreen") toggleFullscreen();
    else if (action === "exit-fullscreen") applySettings({ ...settings, mode: previousMode });
    else if (action === "quit") requestQuit();
    // "block": F5/Ctrl+R/Ctrl+W não fazem nada num jogo.
  });

  // Persiste resolução/posição/monitor só no modo janela.
  const rememberBounds = () => {
    if (settings.mode !== "windowed" || win.isDestroyed() || win.isMinimized()) return;
    const bounds = win.getBounds();
    settings = normalizeSettings(
      { ...settings, ...bounds, displayId: screen.getDisplayMatching(bounds).id }, displays());
    persistSettings();
  };
  win.on("resize", rememberBounds);
  win.on("move", rememberBounds);

  win.on("blur", () => {
    if (!win.isDestroyed()) win.webContents.send("window:cursor-released");
  });
  win.on("closed", () => { if (mainWindow === win) mainWindow = null; });
  return win;
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

process.on("uncaughtException", (error) => handleCrash("main-uncaught", error));
process.on("unhandledRejection", (reason) =>
  handleCrash("main-rejection", reason instanceof Error ? reason : new Error(String(reason))));

app.whenReady().then(() => {
  build = loadBuildInfo();
  logger = createLogger(logsDir());
  log("info", "boot", `${build.label} | ${process.platform} ${process.arch} | ` +
    `electron ${process.versions.electron} chrome ${process.versions.chrome} | ` +
    `empacotado=${app.isPackaged} | edição=${edition.edition}`);
  app.setAboutPanelOptions({
    applicationName: edition.displayName, applicationVersion: build.version,
    version: build.channel, credits: build.about,
  });
  protocol.handle("arca", (request) => {
    const file = resolveRequest(request.url, APP_DIST);
    if (!file) return new Response("not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  loadSettings();
  loadInputSettings();
  const steamStatus = steam.initSteam(app);
  console.log("[steam]", steamStatus);
  log("info", "steam", JSON.stringify(steamStatus));

  ipcMain.handle("steam:unlock-achievement", (_e, name) =>
    steamFeatureAllowed(edition.edition, "achievements")
      ? steam.unlockAchievement(name) : false);
  ipcMain.handle("steam:set-stat", (_e, name, value) =>
    steamFeatureAllowed(edition.edition, "stats")
      ? steam.setStat(name, value) : false);
  ipcMain.handle("steam:definitions", () => ({ achievements: ACHIEVEMENTS, stats: STATS }));
  // Ponte ISteamInput (rodada 8): só tem backend se a Steam
  // inicializou E o binding expõe input; senão estado neutro com
  // motivo e o renderer segue com Gamepad API/teclado. O estado
  // é por nome de ação, nunca tecla emulada.
  const steamClient = steam.getClient();
  const inputBridge = createInputBridge({
    backend: steamClient && steamClient.input ? steamClient.input : null,
    log,
  });
  const inputStatus = inputBridge.init();
  log("info", "steam-input", JSON.stringify(inputStatus));
  if (inputStatus.active) inputBridge.activateActionSet("Gameplay");
  ipcMain.handle("steam:input-state", () => inputBridge.poll());
  ipcMain.handle("steam:input-activate-set", (_e, name) =>
    inputBridge.activateActionSet(name));
  // Ações nomeadas + glifos (Steam Input): o renderer mostra o glifo
  // da ação pelo último dispositivo, nunca a tecla emulada.
  ipcMain.handle("steam:input-definitions", () => inputDefinitions());
  // Remapeamento/câmera (rodada 12): get devolve settings + bindings
  // efetivos com rótulos; set mescla parcial e reporta recusados;
  // set-binding valida conflito/reservado antes de persistir.
  ipcMain.handle("input:get-settings", () => inputSettingsView());
  ipcMain.handle("input:set-settings", (_e, partial) => {
    const { settings, rejected } = mergeInputSettings(inputSettings, partial);
    inputSettings = settings;
    persistInputSettings();
    return { ...inputSettingsView(), rejected };
  });
  // Sem coerção na ponte: Number("")/Number([]) são 0 e
  // String(["KeyF"]) é "KeyF" — valor podre do renderer virava
  // binding válido aplicado e persistido (2026-12-16). Quem
  // valida tipo é a lib; aqui só repassa como veio.
  ipcMain.handle("input:set-binding", (_e, setName, actionName, device, value) => {
    const result = setBinding(inputSettings, setName, actionName, device, value);
    if (result.ok) { inputSettings = result.settings; persistInputSettings(); }
    return { ok: result.ok, reason: result.reason || null,
      conflicts: result.conflicts || [], ...inputSettingsView() };
  });
  ipcMain.handle("input:reset-bindings", (_e, setName, actionName) => {
    inputSettings = resetBindings(inputSettings, setName, actionName);
    persistInputSettings();
    return inputSettingsView();
  });
  // Sem coerção na ponte (save/conquista/stat/set): String(["slot1"])
  // gravava/apagava save real e String(null) criava slot "null",
  // furando o assertSlot/Set da lib (2026-12-16). Repassa como veio.
  ipcMain.handle("save:write", (_e, slot, json) => {
    const name = slot;
    if (!saveSlotAllowed(edition.edition, steam.listSaves(app).map((s) => s.slot), name)) {
      return { ok: false, reason: "demo-save-slot-limit" };
    }
    return steam.writeSave(app, name, json);
  });
  ipcMain.handle("save:read", (_e, slot) => steam.readSave(app, slot));
  ipcMain.handle("save:list", () => steam.listSaves(app));
  ipcMain.handle("save:delete", (_e, slot) => steam.deleteSave(app, slot));
  // Conflito local × Auto-Cloud: a UI chama inspect ao abrir o
  // título; slot com needsChoice mostra a escolha de versão
  // (candidatos com nome/data) e resolve com o hash escolhido.
  ipcMain.handle("save:inspect", () => steam.inspectSaves(app));
  ipcMain.handle("save:resolve", (_e, slot, candidateId) =>
    steam.resolveSave(app, slot, candidateId));
  ipcMain.handle("save:backups", (_e, slot) => steam.listSaveBackups(app, slot));
  ipcMain.handle("app:get-build-info", () => ({ ...build, edition: edition.edition }));
  ipcMain.handle("app:get-edition", () => edition);
  ipcMain.handle("app:open-logs-folder", async () => {
    fs.mkdirSync(logsDir(), { recursive: true });
    const error = await shell.openPath(logsDir());
    return { ok: !error, path: logsDir(), error: error || null };
  });
  ipcMain.handle("app:reload-game", () => {
    showingErrorPage = false;
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.loadURL(ENTRY_URL);
    return { ok: true };
  });
  // Renderer reporta erro próprio (ex.: falha WebGL) p/ o log local.
  ipcMain.handle("diagnostics:renderer-error", (_e, message) => {
    log("error", "renderer", String(message || "").slice(0, 500));
    return { ok: true };
  });
  ipcMain.handle("window:get-settings", () => settings);
  // Merge validado campo a campo (mesma régua do input): parcial
  // podre mantém o vigente e volta em rejected — o spread cru
  // resetava modo/tamanho/posição e persistia o reset.
  ipcMain.handle("window:set-settings", (_e, next) => {
    const merged = mergeWindowSettings(settings, next, displays());
    return { ...applySettings(merged.settings), rejected: merged.rejected };
  });
  ipcMain.handle("window:request-cursor-capture", (_e, state) =>
    shouldCaptureCursor({ ...(state || {}),
      focused: Boolean(mainWindow && mainWindow.isFocused()) }));

  const onDisplaysChanged = () => {
    const before = settings.displayId;
    settings = normalizeSettings(settings, displays());
    if (settings.displayId !== before && mainWindow && !mainWindow.isDestroyed())
      applySettings(settings);
  };
  screen.on("display-removed", onDisplaysChanged);
  screen.on("display-metrics-changed", onDisplaysChanged);

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
