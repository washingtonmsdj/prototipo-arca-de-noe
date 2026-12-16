// Configuração de janela pura e testável (sem Electron).
// Modos: "fullscreen" (tela cheia do SO), "borderless" (sem moldura,
// ocupando o monitor) e "windowed" (janela comum, com moldura).
// Resolução, posição e monitor persistem em userData/window-settings.json;
// monitor salvo que sumiu cai para o primário, nunca para fora da tela.

const MODES = ["fullscreen", "borderless", "windowed"];

const DEFAULT_SETTINGS = Object.freeze({
  mode: "borderless", // padrão de jogo Steam: sem moldura, alt-tab rápido
  width: 1600,
  height: 900,
  x: null, // null = centralizar no monitor escolhido
  y: null,
  displayId: null, // null = monitor primário
});

const MIN_WIDTH = 800;
const MIN_HEIGHT = 450;
const MAX_WIDTH = 7680;
const MAX_HEIGHT = 4320;

// Só número de verdade vale: Number(null)/Number("")/Number(true)/
// Number([]) são 0/0/1/0 e settings podre virava janela mínima em
// (0,1) em vez do padrão centralizado (Agente 4, 2026-12-16).
function clampInt(value, min, max, fallback) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function coordOrNull(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.trunc(value) : null;
}

// displays: [{ id, primary, bounds: {x,y,width,height}, workArea? }]
function pickDisplay(settings, displays) {
  if (!Array.isArray(displays) || displays.length === 0) return null;
  return (
    displays.find((d) => d.id === settings.displayId) ||
    displays.find((d) => d.primary) ||
    displays[0]
  );
}

function normalizeSettings(raw, displays = []) {
  const input = raw && typeof raw === "object" ? raw : {};
  const settings = {
    mode: MODES.includes(input.mode) ? input.mode : DEFAULT_SETTINGS.mode,
    width: clampInt(input.width, MIN_WIDTH, MAX_WIDTH, DEFAULT_SETTINGS.width),
    height: clampInt(input.height, MIN_HEIGHT, MAX_HEIGHT, DEFAULT_SETTINGS.height),
    x: coordOrNull(input.x),
    y: coordOrNull(input.y),
    // Id de monitor do Electron é número; objeto/string podre não
    // persiste nem finge monitor salvo — cai no primário.
    displayId: typeof input.displayId === "number" &&
      Number.isFinite(input.displayId) ? input.displayId : null,
  };
  const display = pickDisplay(settings, displays);
  if (display) {
    settings.displayId = display.id;
    // Janela maior que o monitor não faz sentido persistir.
    settings.width = Math.min(settings.width, display.bounds.width);
    settings.height = Math.min(settings.height, display.bounds.height);
    if (settings.mode === "windowed" && settings.x !== null && settings.y !== null) {
      // Posição salva fora de qualquer monitor (ex.: monitor removido):
      // recentraliza em vez de abrir invisível.
      const visible = displays.some((d) => {
        const b = d.bounds;
        return settings.x < b.x + b.width && settings.x + settings.width > b.x &&
          settings.y < b.y + b.height && settings.y + settings.height > b.y;
      });
      if (!visible) { settings.x = null; settings.y = null; }
    }
  }
  return settings;
}

// Mescla parcial vindo da UI (campo validado um a um; recusado é
// reportado, nunca aplicado em silêncio). Campo presente mas podre
// mantém o ajuste vigente e entra em rejected: o spread + normalize
// caía no PADRÃO (modo podre virava borderless e recriava a janela
// recarregando o jogo, tamanho resetava p/ 1600, posição
// recentralizava) sem reportar nada, e o main persistia o reset
// (2026-12-16) — mesma régua do mergeInputSettings. Número válido
// fora da faixa segue clampado pela normalize; null explícito em
// x/y/displayId recentraliza/primário, como na normalize.
const WINDOW_NUMBER_FIELDS = ["width", "height"];
const WINDOW_NULLABLE_FIELDS = ["x", "y", "displayId"];

function mergeWindowSettings(current, partial, displays = []) {
  const base = normalizeSettings(current, displays);
  const rejected = [];
  const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  // Parcial ausente (undefined/null) é no-op; declarado podre
  // (string/array/número) é recusado e reportado, nunca "nada".
  if (partial !== undefined && partial !== null && !isPlainObject(partial)) {
    rejected.push({ key: "settings", reason: "invalid" });
    return { settings: base, rejected };
  }
  const next = { ...base };
  for (const [field, value] of Object.entries(isPlainObject(partial) ? partial : {})) {
    if (field === "mode") {
      if (MODES.includes(value)) next.mode = value;
      else rejected.push({ key: field, reason: "invalid" });
    } else if (WINDOW_NUMBER_FIELDS.includes(field)) {
      if (typeof value === "number" && Number.isFinite(value)) next[field] = value;
      else rejected.push({ key: field, reason: "invalid" });
    } else if (WINDOW_NULLABLE_FIELDS.includes(field)) {
      if (value === null ||
          (typeof value === "number" && Number.isFinite(value))) next[field] = value;
      else rejected.push({ key: field, reason: "invalid" });
    } else {
      rejected.push({ key: field, reason: "unknown-field" });
    }
  }
  return { settings: normalizeSettings(next, displays), rejected };
}

// Opções de BrowserWindow para o modo. Trocar frame (borderless <->
// windowed) exige recriar a janela no Electron; fullscreen é ao vivo.
function windowOptionsFor(settings, display) {
  const base = { show: false, autoHideMenuBar: true, backgroundColor: "#1a2419" };
  const bounds = display ? display.bounds : { x: 0, y: 0, width: settings.width, height: settings.height };
  if (settings.mode === "fullscreen") {
    return { ...base, frame: false, fullscreen: true,
      x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
  }
  if (settings.mode === "borderless") {
    return { ...base, frame: false, fullscreen: false,
      x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
  }
  const work = (display && display.workArea) || bounds;
  const x = settings.x ?? work.x + Math.max(0, Math.trunc((work.width - settings.width) / 2));
  const y = settings.y ?? work.y + Math.max(0, Math.trunc((work.height - settings.height) / 2));
  return { ...base, frame: true, fullscreen: false,
    x, y, width: settings.width, height: settings.height };
}

// Plano de transição entre modos: o que dá para aplicar ao vivo e o
// que exige recriar a janela (frame não muda depois de criada).
function planWindowChange(current, next) {
  const frameOf = (mode) => mode === "windowed";
  if (frameOf(current.mode) !== frameOf(next.mode)) return { apply: "recreate" };
  if (current.mode !== next.mode || current.displayId !== next.displayId)
    return { apply: "live", fullscreen: next.mode === "fullscreen" };
  return { apply: "live", fullscreen: next.mode === "fullscreen", resize: next.mode === "windowed" };
}

// Atalhos globais da janela. Entrada no formato do before-input-event
// do Electron: { type, key, code, alt, control, shift, meta }.
// Retorna: "toggle-fullscreen" | "exit-fullscreen" | "quit" |
// "block" | null. Escape NUNCA fecha o jogo; sair é Ctrl+Q (com
// aviso ao renderer p/ salvar) ou fechar a janela/Alt+F4 do SO.
function shortcutAction(input, { fullscreen = false } = {}) {
  if (!input || input.type !== "keyDown") return null;
  // Sem coerção: String(["q"]) é "q" e control:"false"/alt:[] são
  // truthy — entrada podre fechava o jogo (quit) ou alternava
  // fullscreen sem tecla de verdade (provado 2026-12-16). Só
  // string de verdade é tecla e só true de verdade é modificador/
  // fullscreen, mesma régua do shouldCaptureCursor.
  const key = typeof input.key === "string" ? input.key.toLowerCase() : "";
  if (key === "f11" || (input.alt === true && key === "enter")) return "toggle-fullscreen";
  if (key === "escape" && fullscreen === true) return "exit-fullscreen";
  if (input.control === true && key === "q") return "quit";
  // Recarregar/fechar aba não existem num jogo: bloqueia o acidente.
  if (key === "f5" || (input.control === true && (key === "r" || key === "w"))) return "block";
  return null;
}

// Cursor capturado (pointer lock) só durante gameplay com a janela
// focada. Menu, pausa, perda de foco ou modo janela sem gameplay:
// cursor livre. Quem captura é o renderer (requestPointerLock);
// o main só autoriza e manda soltar ao desfocar. O estado vem do
// renderer pela ponte IPC: só boolean de verdade vale —
// Boolean("false")/Boolean([]) são true e valor podre autorizava
// capturar o cursor fora de gameplay (provado 2026-12-16);
// menuOpen podre ("false") também não é menu fechado declarado,
// então qualquer valor que não seja false de verdade bloqueia.
function shouldCaptureCursor({ playing = false, menuOpen = false, focused = false } = {}) {
  return playing === true && focused === true && menuOpen === false;
}

module.exports = {
  MODES, DEFAULT_SETTINGS, MIN_WIDTH, MIN_HEIGHT,
  normalizeSettings, mergeWindowSettings, pickDisplay, windowOptionsFor,
  planWindowChange,
  shortcutAction, shouldCaptureCursor,
};
