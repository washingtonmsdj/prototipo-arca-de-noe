// Acessibilidade de entrada do desktop (rodada 12): remapeamento
// persistido das ações nomeadas + sensibilidade/inverter Y como
// contrato p/ o renderer. Puro e testável (sem Electron): o main
// guarda em userData/input-settings.json (escrita atômica) e expõe
// via preload; quem consome é a UI/câmera (lane do renderer).
//
// Escopo honesto: remapeáveis aqui são as ações de BOTÃO (teclado/
// mouse e botão de gamepad standard). Analógicos e gatilhos não se
// remapeiam neste contrato — no Steam Input o layout do jogador
// cobre isso; fora dele, zona morta/sensibilidade abaixo ajustam.
// Nada aqui emula tecla: o renderer lê ação -> binding efetivo.

const { ACTION_SETS } = require("../steam/input-actions.cjs");

const INPUT_SETTINGS_SCHEMA = 1;

// Defaults discretos por ação de botão. keyboard = KeyboardEvent.code
// (ou MouseLeft/Right/Middle); gamepadButton = índice standard
// mapping. null = sem binding discreto padrão (ex.: roda do mouse).
const DEFAULT_BINDINGS = {
  Gameplay: {
    Interact: { keyboard: "KeyE", gamepadButton: 0 },
    Cancel: { keyboard: "Escape", gamepadButton: 1 },
    Build: { keyboard: "MouseLeft", gamepadButton: 2 },
    ToggleView: { keyboard: "KeyV", gamepadButton: 3 },
    PrevCategory: { keyboard: null, gamepadButton: 4 },
    NextCategory: { keyboard: null, gamepadButton: 5 },
    Run: { keyboard: "ShiftLeft", gamepadButton: 10 },
    CenterCamera: { keyboard: null, gamepadButton: 11 },
    Orders: { keyboard: "KeyO", gamepadButton: 12 },
    Codex: { keyboard: "KeyC", gamepadButton: 13 },
    Help: { keyboard: "KeyH", gamepadButton: 8 },
    Pause: { keyboard: "Escape", gamepadButton: 9 },
  },
  Menu: {
    MenuUp: { keyboard: "ArrowUp", gamepadButton: 12 },
    MenuDown: { keyboard: "ArrowDown", gamepadButton: 13 },
    MenuLeft: { keyboard: "ArrowLeft", gamepadButton: 14 },
    MenuRight: { keyboard: "ArrowRight", gamepadButton: 15 },
    MenuConfirm: { keyboard: "Enter", gamepadButton: 0 },
    MenuBack: { keyboard: "Escape", gamepadButton: 1 },
    MenuPause: { keyboard: "Escape", gamepadButton: 9 },
  },
};

// Pares que dividem binding de propósito (Esc cancela e pausa):
// não são conflito. Qualquer outro compartilhamento no mesmo set é.
const SHARED_BY_DEFAULT = new Set([
  "Gameplay:Cancel|Pause", "Gameplay:Pause|Cancel",
  "Menu:MenuBack|MenuPause", "Menu:MenuPause|MenuBack",
]);

// Atalhos do shell (main.cjs): não podem virar binding do jogo.
const RESERVED_KEYBOARD_CODES = new Set(["F11", "F5"]);

const KEYBOARD_CODE_RE = /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter|Escape|Tab|Backspace|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|MouseLeft|MouseRight|MouseMiddle|F([1-9]|10|12)|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Backquote)$/;

const GAMEPAD_LABELS = {
  deck: ["A", "B", "X", "Y", "L1", "R1", "L2", "R2", "⧉", "☰", "L3", "R3", "↑", "↓", "←", "→", "⦿"],
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "LS", "RS", "D-pad ↑", "D-pad ↓", "D-pad ←", "D-pad →", "Guia"],
};

const KEYBOARD_LABELS = {
  Escape: "Esc", Space: "Espaço", Enter: "Enter", Tab: "Tab",
  ShiftLeft: "Shift", ShiftRight: "Shift dir.",
  ControlLeft: "Ctrl", ControlRight: "Ctrl dir.",
  AltLeft: "Alt", AltRight: "Alt dir.",
  MouseLeft: "Clique", MouseRight: "Clique dir.", MouseMiddle: "Clique meio",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]",
  Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
  Backslash: "\\", Backquote: "`", Backspace: "⌫",
};

function keyboardLabel(code) {
  // Só string de verdade é código: ["Escape"] coagia p/ a chave
  // certa e "constructor"/"toString" herdavam função do protótipo
  // como rótulo. Chave própria da tabela ou prefixo Key/Digit.
  if (typeof code !== "string" || !code) return null;
  if (Object.hasOwn(KEYBOARD_LABELS, code)) return KEYBOARD_LABELS[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  return code;
}

const BUTTON_ACTIONS = new Map(); // "Set/Action" -> true
for (const set of ACTION_SETS)
  for (const action of set.actions)
    if (action.kind === "button") BUTTON_ACTIONS.set(`${set.name}/${action.name}`, true);

// Só número de verdade vale: Number(null)/Number("")/Number([])
// são 0 e câmera podre virava sensibilidade/deadzone no mínimo
// em vez do padrão (Agente 4, 2026-12-16).
function clampNumber(value, min, max, fallback) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

const DEFAULT_CAMERA = Object.freeze({
  // Mesma faixa do ajuste que a UI já persiste (0,2–2×).
  mouseSensitivity: 1,
  gamepadSensitivity: 1,
  invertMouseY: false,
  invertGamepadY: false,
  deadzone: 0.18, // radial, conforme contrato do Deck em STEAM.md
});

function defaultInputSettings() {
  return {
    schemaVersion: INPUT_SETTINGS_SCHEMA,
    camera: { ...DEFAULT_CAMERA },
    bindings: {}, // overrides: { "Set/Action": { keyboard?, gamepadButton? } }
  };
}

function isValidKeyboardCode(code) {
  return typeof code === "string" && KEYBOARD_CODE_RE.test(code) &&
    !RESERVED_KEYBOARD_CODES.has(code);
}

function isValidGamepadButton(index) {
  return Number.isInteger(index) && index >= 0 && index <= 16;
}

// Normaliza qualquer coisa vinda do disco/renderer: campo inválido
// cai p/ o padrão, override de ação inexistente/não-botão é
// descartado, valor null = ação propositalmente sem binding.
function normalizeInputSettings(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const cam = input.camera && typeof input.camera === "object" ? input.camera : {};
  const settings = defaultInputSettings();
  settings.camera = {
    mouseSensitivity: clampNumber(cam.mouseSensitivity, 0.2, 2, DEFAULT_CAMERA.mouseSensitivity),
    gamepadSensitivity: clampNumber(cam.gamepadSensitivity, 0.2, 2, DEFAULT_CAMERA.gamepadSensitivity),
    invertMouseY: cam.invertMouseY === true,
    invertGamepadY: cam.invertGamepadY === true,
    deadzone: clampNumber(cam.deadzone, 0.05, 0.4, DEFAULT_CAMERA.deadzone),
  };
  const overrides = input.bindings && typeof input.bindings === "object" ? input.bindings : {};
  for (const [key, value] of Object.entries(overrides)) {
    if (!BUTTON_ACTIONS.has(key) || !value || typeof value !== "object") continue;
    const clean = {};
    if ("keyboard" in value && (value.keyboard === null || isValidKeyboardCode(value.keyboard)))
      clean.keyboard = value.keyboard;
    if ("gamepadButton" in value &&
        (value.gamepadButton === null || isValidGamepadButton(value.gamepadButton)))
      clean.gamepadButton = value.gamepadButton;
    if (Object.keys(clean).length) settings.bindings[key] = clean;
  }
  return settings;
}

// Binding efetivo (default + override) de todas as ações de botão,
// com rótulos p/ a UI mostrar o glifo do binding real.
function effectiveBindings(settings) {
  const normalized = normalizeInputSettings(settings);
  const result = {};
  for (const [setName, actions] of Object.entries(DEFAULT_BINDINGS)) {
    result[setName] = {};
    for (const [actionName, def] of Object.entries(actions)) {
      const override = normalized.bindings[`${setName}/${actionName}`] || {};
      const keyboard = "keyboard" in override ? override.keyboard : def.keyboard;
      const gamepadButton =
        "gamepadButton" in override ? override.gamepadButton : def.gamepadButton;
      result[setName][actionName] = {
        keyboard,
        keyboardLabel: keyboardLabel(keyboard),
        gamepadButton,
        gamepadLabel: gamepadButton === null ? null : {
          deck: GAMEPAD_LABELS.deck[gamepadButton],
          xbox: GAMEPAD_LABELS.xbox[gamepadButton],
        },
        remapped: Object.keys(override).length > 0,
      };
    }
  }
  return result;
}

// Valida um remapeamento sem aplicar. device: "keyboard"|"gamepad".
// value: code/índice, ou null p/ deixar a ação sem binding.
// Conflito = outra ação do MESMO set já usa o valor (pares que
// dividem por padrão não contam). Sets diferentes podem repetir:
// Gameplay e Menu nunca estão ativos ao mesmo tempo.
function validateBinding(settings, setName, actionName, device, value) {
  // Nome podre não vira nome válido por coerção de template:
  // ["Gameplay"]/["Help"] montava a chave certa e remapeava
  // (2026-12-16). Só string de verdade endereça set/ação.
  if (typeof setName !== "string" || typeof actionName !== "string")
    return { ok: false, reason: "not-remappable" };
  const key = `${setName}/${actionName}`;
  if (!BUTTON_ACTIONS.has(key))
    return { ok: false, reason: "not-remappable" };
  if (device !== "keyboard" && device !== "gamepad")
    return { ok: false, reason: "unknown-device" };
  if (value !== null) {
    if (device === "keyboard" && !isValidKeyboardCode(value))
      return { ok: false, reason: RESERVED_KEYBOARD_CODES.has(value) ? "reserved" : "invalid-code" };
    if (device === "gamepad" && !isValidGamepadButton(value))
      return { ok: false, reason: "invalid-button" };
  }
  if (value === null) return { ok: true, conflicts: [] };
  const field = device === "keyboard" ? "keyboard" : "gamepadButton";
  const effective = effectiveBindings(settings)[setName] || {};
  const conflicts = Object.entries(effective)
    .filter(([other, binding]) =>
      other !== actionName && binding[field] === value &&
      !SHARED_BY_DEFAULT.has(`${setName}:${actionName}|${other}`))
    .map(([other]) => other);
  return conflicts.length
    ? { ok: false, reason: "conflict", conflicts }
    : { ok: true, conflicts: [] };
}

// Aplica remapeamento (imutável). Recusa sem tocar nas settings.
function setBinding(settings, setName, actionName, device, value) {
  const current = normalizeInputSettings(settings);
  const verdict = validateBinding(current, setName, actionName, device, value);
  if (!verdict.ok) return { ok: false, reason: verdict.reason, conflicts: verdict.conflicts || [], settings: current };
  const field = device === "keyboard" ? "keyboard" : "gamepadButton";
  const key = `${setName}/${actionName}`;
  const next = normalizeInputSettings({
    ...current,
    bindings: { ...current.bindings, [key]: { ...current.bindings[key], [field]: value } },
  });
  return { ok: true, settings: next };
}

// Volta ao padrão: sem argumentos limpa tudo; com set/action, só ele.
// Set/ação declarados mas podres ("" / não-string) são no-op, nunca
// "limpa tudo"/"limpa o set": "" caía no !setName e apagava todos
// os remapeamentos (2026-12-16). Só undefined é ausência.
function resetBindings(settings, setName, actionName) {
  const current = normalizeInputSettings(settings);
  if (setName === undefined && actionName === undefined)
    return { ...current, bindings: {} };
  if (typeof setName !== "string" || setName === "" ||
      (actionName !== undefined &&
        (typeof actionName !== "string" || actionName === "")))
    return current;
  const bindings = { ...current.bindings };
  if (actionName) delete bindings[`${setName}/${actionName}`];
  else for (const key of Object.keys(bindings))
    if (key.startsWith(`${setName}/`)) delete bindings[key];
  return { ...current, bindings };
}

// Mescla parcial vindo da UI (câmera e/ou overrides validados um a
// um; recusado é reportado, nunca aplicado em silêncio). Campo de
// câmera presente mas podre mantém o ajuste vigente e entra em
// rejected: o spread + normalize caía no PADRÃO (sensibilidade
// 1,8 -> 1, inversão desligada, deadzone resetada) sem reportar
// nada, e o main persistia o reset (2026-12-16). Número válido
// fora da faixa segue clampado pela normalize, como antes.
const CAMERA_NUMBER_FIELDS = ["mouseSensitivity", "gamepadSensitivity", "deadzone"];
const CAMERA_BOOLEAN_FIELDS = ["invertMouseY", "invertGamepadY"];

function mergeInputSettings(current, partial) {
  const base = normalizeInputSettings(current);
  const rejected = [];
  const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  // Parcial ausente (undefined/null) é no-op; declarado podre
  // (string/array/número) é recusado e reportado, nunca "nada".
  if (partial !== undefined && partial !== null && !isPlainObject(partial)) {
    rejected.push({ key: "settings", reason: "invalid" });
    return { settings: base, rejected };
  }
  const input = isPlainObject(partial) ? partial : {};
  // Campo de topo desconhecido (ex.: "camer" com typo) não some em
  // silêncio com rejected vazio fingindo que aplicou — mesma régua
  // do campo de câmera desconhecido e do mergeWindowSettings. O
  // parcial só declara camera/bindings (preload/main).
  for (const field of Object.keys(input))
    if (field !== "camera" && field !== "bindings")
      rejected.push({ key: field, reason: "unknown-field" });
  const camera = { ...base.camera };
  if ("camera" in input) {
    if (!isPlainObject(input.camera)) {
      rejected.push({ key: "camera", reason: "invalid" });
    } else {
      for (const [field, value] of Object.entries(input.camera)) {
        if (CAMERA_NUMBER_FIELDS.includes(field)) {
          if (typeof value === "number" && Number.isFinite(value)) camera[field] = value;
          else rejected.push({ key: `camera.${field}`, reason: "invalid" });
        } else if (CAMERA_BOOLEAN_FIELDS.includes(field)) {
          if (typeof value === "boolean") camera[field] = value;
          else rejected.push({ key: `camera.${field}`, reason: "invalid" });
        } else {
          rejected.push({ key: `camera.${field}`, reason: "unknown-field" });
        }
      }
    }
  }
  let settings = normalizeInputSettings({ ...base, camera });
  if ("bindings" in input && !isPlainObject(input.bindings))
    rejected.push({ key: "bindings", reason: "invalid" });
  const overrides = isPlainObject(input.bindings) ? input.bindings : {};
  for (const [key, value] of Object.entries(overrides)) {
    // Chave malformada não endereça ação: "Gameplay/Help/Extra"
    // caía no split e remapeava Help como se fosse a chave certa,
    // e campo desconhecido ("keybord") sumia com rejected vazio
    // (2026-12-16). Só "Set/Ação" exato com keyboard/gamepadButton.
    const parts = key.split("/");
    if (parts.length !== 2 || !isPlainObject(value) ||
        Object.keys(value).length === 0) {
      rejected.push({ key, reason: "invalid" });
      continue;
    }
    const [setName, actionName] = parts;
    for (const field of Object.keys(value))
      if (field !== "keyboard" && field !== "gamepadButton")
        rejected.push({ key, device: field, reason: "unknown-field" });
    for (const [device, field] of [["keyboard", "keyboard"], ["gamepad", "gamepadButton"]]) {
      if (!(field in value)) continue;
      const result = setBinding(settings, setName, actionName, device, value[field]);
      if (result.ok) settings = result.settings;
      else rejected.push({ key, device, reason: result.reason, conflicts: result.conflicts });
    }
  }
  return { settings, rejected };
}

// Contrato da câmera p/ o renderer: delta bruto -> delta aplicado.
// device: "mouse"|"gamepad". Inverter Y só troca o sinal vertical.
function applyCameraDelta(settings, device, dx, dy) {
  const { camera } = normalizeInputSettings(settings);
  const sensitivity = device === "gamepad" ? camera.gamepadSensitivity : camera.mouseSensitivity;
  const invert = device === "gamepad" ? camera.invertGamepadY : camera.invertMouseY;
  const x = Number(dx) || 0;
  const y = Number(dy) || 0;
  return { dx: x * sensitivity, dy: (invert ? -y : y) * sensitivity };
}

module.exports = {
  INPUT_SETTINGS_SCHEMA, DEFAULT_BINDINGS, DEFAULT_CAMERA,
  RESERVED_KEYBOARD_CODES, defaultInputSettings, normalizeInputSettings,
  effectiveBindings, validateBinding, setBinding, resetBindings,
  mergeInputSettings, applyCameraDelta, keyboardLabel,
};
