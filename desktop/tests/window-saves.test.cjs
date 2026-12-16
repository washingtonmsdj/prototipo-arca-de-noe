// Rodada 3: janela configurável + ponte de save — node puro.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  normalizeSettings, mergeWindowSettings, pickDisplay, windowOptionsFor,
  planWindowChange, shortcutAction, shouldCaptureCursor, DEFAULT_SETTINGS,
} = require("../lib/window-settings.cjs");
const { createSaveStore, assertSlot, atomicWriteFile, MAX_SAVE_BYTES } =
  require("../lib/saves.cjs");

const DISPLAYS = [
  { id: 1, primary: true, bounds: { x: 0, y: 0, width: 1920, height: 1080 },
    workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
  { id: 2, primary: false, bounds: { x: 1920, y: 0, width: 2560, height: 1440 },
    workArea: { x: 1920, y: 0, width: 2560, height: 1400 } },
];

test("janela: defaults e normalização defensiva", () => {
  assert.deepEqual(normalizeSettings(null, DISPLAYS),
    { ...DEFAULT_SETTINGS, displayId: 1 });
  const s = normalizeSettings(
    { mode: "inventado", width: 10, height: 99999, displayId: 99 }, DISPLAYS);
  assert.equal(s.mode, "borderless");
  assert.equal(s.width, 800); // mínimo
  assert.equal(s.height, 1080); // teto do monitor primário
  assert.equal(s.displayId, 1); // monitor sumido -> primário
});

test("janela: número não-número cai p/ o padrão, não p/ o mínimo/zero", () => {
  // Number(null)/Number("")/Number(true)/Number([]) são 0/0/1/0:
  // settings podre virava janela 800x450 em (0,1) em vez do
  // padrão 1600x900 centralizada (provado 2026-12-16).
  const s = normalizeSettings(
    { mode: "windowed", width: null, height: "", x: "", y: true, displayId: {} },
    DISPLAYS);
  assert.equal(s.width, DEFAULT_SETTINGS.width);
  assert.equal(s.height, DEFAULT_SETTINGS.height);
  assert.equal(s.x, null);
  assert.equal(s.y, null);
  assert.equal(s.displayId, 1); // objeto não é monitor -> primário
  const semMonitores = normalizeSettings({ displayId: "2" }, []);
  assert.equal(semMonitores.displayId, null); // string não persiste
});

test("janela: monitor salvo respeitado; posição fora da tela recentraliza", () => {
  const s = normalizeSettings(
    { mode: "windowed", width: 1280, height: 720, x: 2000, y: 100, displayId: 2 },
    DISPLAYS);
  assert.equal(pickDisplay(s, DISPLAYS).id, 2);
  assert.equal(s.x, 2000);
  const lost = normalizeSettings(
    { mode: "windowed", width: 1280, height: 720, x: 9000, y: 9000, displayId: 1 },
    DISPLAYS);
  assert.equal(lost.x, null);
  assert.equal(lost.y, null);
});

test("janela: opções por modo (fullscreen/borderless ocupam o monitor)", () => {
  const d2 = DISPLAYS[1];
  const fsOpts = windowOptionsFor(
    normalizeSettings({ mode: "fullscreen", displayId: 2 }, DISPLAYS), d2);
  assert.deepEqual(
    { f: fsOpts.frame, fs: fsOpts.fullscreen, x: fsOpts.x, w: fsOpts.width },
    { f: false, fs: true, x: 1920, w: 2560 });
  const bl = windowOptionsFor(
    normalizeSettings({ mode: "borderless", displayId: 2 }, DISPLAYS), d2);
  assert.equal(bl.frame, false);
  assert.equal(bl.fullscreen, false);
  assert.equal(bl.height, 1440);
  const win = windowOptionsFor(
    normalizeSettings({ mode: "windowed", width: 1280, height: 720 }, DISPLAYS),
    DISPLAYS[0]);
  assert.equal(win.frame, true);
  assert.equal(win.x, 320); // centralizada no primário
  assert.equal(win.y, 160);
});

test("janela: plano de transição (moldura recria, resto é ao vivo)", () => {
  const at = (mode) => normalizeSettings({ mode }, DISPLAYS);
  assert.equal(planWindowChange(at("borderless"), at("windowed")).apply, "recreate");
  assert.equal(planWindowChange(at("windowed"), at("fullscreen")).apply, "recreate");
  assert.equal(planWindowChange(at("borderless"), at("fullscreen")).apply, "live");
  assert.equal(planWindowChange(at("fullscreen"), at("borderless")).apply, "live");
});

test("janela: merge parcial podre mantém vigente e reporta recusa", () => {
  // Spread + normalize caía no padrão sem reportar: modo podre
  // virava borderless (recria a janela e recarrega o jogo),
  // tamanho podre resetava p/ 1600 e posição podre recentralizava
  // — e o main persistia o reset (provado 2026-12-16).
  const base = normalizeSettings(
    { mode: "windowed", width: 1280, height: 720, x: 100, y: 80, displayId: 1 },
    DISPLAYS);
  for (const partial of [
    { mode: "lixo" }, { mode: ["windowed"] }, { width: "lixo" },
    { height: null }, { x: "lixo" }, { y: {} }, { displayId: "1" },
    { inventado: true }, "lixo", ["windowed"],
  ]) {
    const { settings, rejected } = mergeWindowSettings(base, partial, DISPLAYS);
    assert.deepEqual(settings, base, JSON.stringify(partial));
    assert.equal(rejected.length, 1, JSON.stringify(partial));
    assert.equal(planWindowChange(base, settings).apply, "live");
  }
  // Válido aplica (número fora da faixa segue clampado); null
  // explícito recentraliza/primário; ausência é no-op sem recusa.
  const ok = mergeWindowSettings(base,
    { mode: "fullscreen", width: 10, x: null, y: null, displayId: null },
    DISPLAYS);
  assert.equal(ok.settings.mode, "fullscreen");
  assert.equal(ok.settings.width, 800);
  assert.equal(ok.settings.x, null);
  assert.equal(ok.settings.displayId, 1);
  assert.deepEqual(ok.rejected, []);
  assert.deepEqual(mergeWindowSettings(base, undefined, DISPLAYS),
    { settings: base, rejected: [] });
  assert.deepEqual(mergeWindowSettings(base, null, DISPLAYS),
    { settings: base, rejected: [] });
  // A ponte IPC usa o merge, nunca o spread cru de volta.
  const main = fs.readFileSync(path.join(__dirname, "..", "main.cjs"), "utf8");
  assert.match(main, /mergeWindowSettings\(settings, next, displays\(\)\)/);
  assert.doesNotMatch(main, /\{\s*\.\.\.settings, \.\.\.\(next/);
});

test("atalhos: F11/Alt+Enter alterna, Esc só sai do fullscreen, Ctrl+Q sai", () => {
  const down = (key, extra = {}) => ({ type: "keyDown", key, ...extra });
  assert.equal(shortcutAction(down("F11")), "toggle-fullscreen");
  assert.equal(shortcutAction(down("Enter", { alt: true })), "toggle-fullscreen");
  assert.equal(shortcutAction(down("Escape"), { fullscreen: true }), "exit-fullscreen");
  assert.equal(shortcutAction(down("Escape"), { fullscreen: false }), null); // nunca fecha
  assert.equal(shortcutAction(down("q", { control: true })), "quit");
  assert.equal(shortcutAction(down("F5")), "block");
  assert.equal(shortcutAction(down("r", { control: true })), "block");
  assert.equal(shortcutAction(down("w", { control: true })), "block");
  assert.equal(shortcutAction({ type: "keyUp", key: "F11" }), null);
  assert.equal(shortcutAction(down("e")), null); // gameplay intacto
  // Entrada podre não fecha/alterna/bloqueia: String(["q"]) é "q"
  // e control:"false"/alt:[] são truthy (provado 2026-12-16).
  assert.equal(shortcutAction(down(["q"], { control: "false" })), null);
  assert.equal(shortcutAction(down("q", { control: "false" })), null);
  assert.equal(shortcutAction(down("Enter", { alt: [] })), null);
  assert.equal(shortcutAction(down("r", { control: 1 })), null);
  assert.equal(shortcutAction(down("Escape"), { fullscreen: "false" }), null);
});

test("cursor: captura só em gameplay focado e sem menu", () => {
  assert.equal(shouldCaptureCursor({ playing: true, focused: true }), true);
  assert.equal(shouldCaptureCursor({ playing: true, focused: true, menuOpen: true }), false);
  assert.equal(shouldCaptureCursor({ playing: true, focused: false }), false);
  assert.equal(shouldCaptureCursor({ playing: false, focused: true }), false);
  assert.equal(shouldCaptureCursor(), false);
  // Estado podre do renderer (ponte IPC) não autoriza captura:
  // Boolean("false")/Boolean([]) são true.
  assert.equal(shouldCaptureCursor({ playing: "false", focused: true }), false);
  assert.equal(shouldCaptureCursor({ playing: [], focused: true }), false);
  assert.equal(shouldCaptureCursor({ playing: 1, focused: true }), false);
  assert.equal(shouldCaptureCursor({ playing: true, focused: "true" }), false);
  assert.equal(shouldCaptureCursor({ playing: true, focused: true, menuOpen: "false" }), false);
  assert.equal(shouldCaptureCursor({ playing: true, focused: true, menuOpen: null }), false);
});

function tmpStore(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arca-saves-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, store: createSaveStore(dir) };
}

test("saves: gravar/ler/listar/apagar slots", (t) => {
  const { store } = tmpStore(t);
  assert.equal(store.read("slot1"), null);
  store.write("slot1", { dia: 3, pecas: 42 });
  store.write("auto", JSON.stringify({ dia: 4 }));
  assert.deepEqual(JSON.parse(store.read("slot1")), { dia: 3, pecas: 42 });
  const list = store.list();
  assert.deepEqual(list.map((s) => s.slot).sort(), ["auto", "slot1"]);
  assert.ok(list.every((s) => s.sizeBytes > 0 && s.modifiedAt && !s.hasBackup));
  assert.equal(store.remove("slot1"), true);
  assert.equal(store.read("slot1"), null);
  assert.equal(store.remove("slot1"), false);
});

test("saves: lixo de sync na pasta não derruba a listagem", (t) => {
  const { dir, store } = tmpStore(t);
  store.write("slot1", { versao: 1 });
  // Auto-Cloud mexe na pasta por fora: symlink pendurado (alvo
  // sumiu no sync) e diretório com nome de slot não são save —
  // statSync sem proteção lançava ENOENT e a tela de slots
  // perdia TODOS os saves por causa de um lixo (2026-12-16).
  fs.symlinkSync(path.join(dir, "sumiu.json"), path.join(dir, "slot2.json"));
  fs.mkdirSync(path.join(dir, "slot3.json"));
  fs.mkdirSync(path.join(dir, "slot1.json.bak")); // .bak que não é arquivo
  const list = store.list();
  assert.deepEqual(list.map((s) => s.slot), ["slot1"]);
  assert.equal(list[0].hasBackup, false);
});

test("saves: escrita atômica gera .bak e leitura cai p/ backup", (t) => {
  const { dir, store } = tmpStore(t);
  store.write("slot1", { versao: 1 });
  store.write("slot1", { versao: 2 });
  assert.deepEqual(JSON.parse(store.read("slot1")), { versao: 2 });
  assert.ok(fs.existsSync(path.join(dir, "slot1.json.bak")));
  assert.equal(store.list()[0].hasBackup, true);
  // Corrompe o principal (queda de energia/sync): lê o .bak.
  fs.writeFileSync(path.join(dir, "slot1.json"), "{cortado");
  assert.deepEqual(JSON.parse(store.read("slot1")), { versao: 1 });
  // Sem temporário sobrando (Auto-Cloud não sincroniza lixo).
  assert.ok(!fs.readdirSync(dir).some((n) => n.endsWith(".tmp")));
  // Apagar remove principal + backup.
  store.remove("slot1");
  assert.deepEqual(fs.readdirSync(dir), []);
});

test("saves: slot inválido e JSON inválido recusados sem tocar no save", (t) => {
  const { store } = tmpStore(t);
  store.write("slot1", { ok: true });
  for (const bad of ["../segredo", "a/b", "", "com espaço", "x".repeat(33), null])
    assert.throws(() => assertSlot(bad), /inválido/);
  assert.throws(() => store.write("../segredo", {}), /inválido/);
  assert.throws(() => store.write("slot1", "{nao-json"), /JSON/);
  assert.throws(() => store.read("../../etc/passwd"), /inválido/);
  assert.deepEqual(JSON.parse(store.read("slot1")), { ok: true });
});

test("saves: principal acima do teto cai p/ o .bak, nunca é aceito", (t) => {
  const { dir, store } = tmpStore(t);
  store.write("slot1", { versao: 1 });
  store.write("slot1", { versao: 2 }); // .bak = v1
  // Sync corrompido/adulterado: JSON válido, mas acima do teto que
  // a escrita impõe. Ler não pode carregar/aceitar o dump inteiro.
  fs.writeFileSync(path.join(dir, "slot1.json"),
    JSON.stringify({ versao: 3, pad: "x".repeat(MAX_SAVE_BYTES) }));
  assert.deepEqual(JSON.parse(store.read("slot1")), { versao: 1 });
  // Gravar por cima também não copia o gigante p/ o .bak bom.
  store.write("slot1", { versao: 4 });
  assert.deepEqual(JSON.parse(store.read("slot1")), { versao: 4 });
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(dir, "slot1.json.bak"), "utf8")),
    { versao: 1 });
  assert.throws(
    () => store.write("slot1", JSON.stringify({ pad: "x".repeat(MAX_SAVE_BYTES) })),
    /acima/);
});

test("saves: escrita atômica que falha não deixa .tmp na pasta sincronizada", (t) => {
  const { dir, store } = tmpStore(t);
  // Sync trocou o arquivo do slot por um diretório: o rename falha
  // e o temporário ficava na pasta do Auto-Cloud, um lixo novo a
  // cada autosave falho (provado 2026-12-16).
  fs.mkdirSync(path.join(dir, "slot1.json"));
  fs.writeFileSync(path.join(dir, "slot1.json", "x"), "1");
  assert.throws(() => store.write("slot1", { versao: 2 }));
  assert.ok(!fs.readdirSync(dir).some((n) => n.endsWith(".tmp")));
  // Conteúdo inválido p/ escrita também não deixa temporário.
  assert.throws(() => atomicWriteFile(path.join(dir, "settings.json"), 42));
  assert.deepEqual(fs.readdirSync(dir), ["slot1.json"]);
});
