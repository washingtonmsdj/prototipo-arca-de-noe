// Rodada 12: remapeamento persistido + sensibilidade/inverter Y.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ACTION_SETS } = require("../steam/input-actions.cjs");
const {
  DEFAULT_BINDINGS, defaultInputSettings, normalizeInputSettings,
  effectiveBindings, validateBinding, setBinding, resetBindings,
  mergeInputSettings, applyCameraDelta, keyboardLabel,
} = require("../lib/input-settings.cjs");

test("input: defaults cobrem exatamente as ações de botão dos sets", () => {
  for (const set of ACTION_SETS) {
    const buttons = set.actions.filter((a) => a.kind === "button").map((a) => a.name).sort();
    assert.deepEqual(Object.keys(DEFAULT_BINDINGS[set.name] || {}).sort(), buttons, set.name);
  }
  const eff = effectiveBindings(defaultInputSettings());
  assert.equal(eff.Gameplay.Interact.keyboardLabel, "E");
  assert.equal(eff.Gameplay.Interact.gamepadLabel.deck, "A");
  assert.equal(eff.Gameplay.Run.gamepadLabel.xbox, "LS");
  assert.equal(eff.Gameplay.PrevCategory.keyboard, null); // roda do mouse
  assert.equal(eff.Menu.MenuConfirm.keyboardLabel, "Enter");
});

test("input: rótulo de tecla herdado do protótipo ou coagido não vale", () => {
  // "constructor" herdava função do protótipo como rótulo e
  // ["Escape"] coagia p/ a chave certa; só string/código real.
  assert.equal(keyboardLabel("Escape"), "Esc");
  assert.equal(keyboardLabel("KeyF"), "F");
  assert.equal(keyboardLabel("constructor"), "constructor");
  assert.equal(keyboardLabel("toString"), "toString");
  assert.equal(keyboardLabel(["Escape"]), null);
  assert.equal(keyboardLabel(null), null);
});

test("input: remapear persiste no override e muda o efetivo", () => {
  const result = setBinding(defaultInputSettings(), "Gameplay", "Interact", "keyboard", "KeyF");
  assert.equal(result.ok, true);
  const eff = effectiveBindings(result.settings);
  assert.equal(eff.Gameplay.Interact.keyboard, "KeyF");
  assert.equal(eff.Gameplay.Interact.keyboardLabel, "F");
  assert.equal(eff.Gameplay.Interact.remapped, true);
  assert.equal(eff.Gameplay.Build.remapped, false);
  // Roundtrip pelo JSON do disco não perde nada.
  const reloaded = normalizeInputSettings(JSON.parse(JSON.stringify(result.settings)));
  assert.deepEqual(reloaded, result.settings);
});

test("input: conflito no mesmo set é recusado; outro set pode repetir", () => {
  const base = defaultInputSettings();
  // KeyE já é Interact no Gameplay.
  const conflict = setBinding(base, "Gameplay", "Build", "keyboard", "KeyE");
  assert.equal(conflict.ok, false);
  assert.equal(conflict.reason, "conflict");
  assert.deepEqual(conflict.conflicts, ["Interact"]);
  assert.deepEqual(conflict.settings.bindings, {}); // nada aplicado
  // Botão 0 já é Interact; no Menu, Confirm pode continuar 0.
  assert.equal(validateBinding(base, "Gameplay", "Cancel", "gamepad", 0).ok, false);
  assert.equal(validateBinding(base, "Menu", "MenuConfirm", "gamepad", 0).ok, true);
  // Esc dividido por padrão (Cancel/Pause) não é conflito.
  assert.equal(validateBinding(base, "Gameplay", "Pause", "keyboard", "Escape").ok, true);
});

test("input: reservado, inválido e analógico são recusados com motivo", () => {
  const base = defaultInputSettings();
  assert.equal(setBinding(base, "Gameplay", "Interact", "keyboard", "F11").reason, "reserved");
  assert.equal(setBinding(base, "Gameplay", "Interact", "keyboard", "banana").reason, "invalid-code");
  assert.equal(setBinding(base, "Gameplay", "Interact", "gamepad", 99).reason, "invalid-button");
  assert.equal(setBinding(base, "Gameplay", "Move", "keyboard", "KeyW").reason, "not-remappable");
  assert.equal(setBinding(base, "Gameplay", "ZoomIn", "gamepad", 7).reason, "not-remappable");
});

test("input: valor/nome podre não vira binding válido por coerção", () => {
  const base = defaultInputSettings();
  // A ponte IPC coagia Number("")/Number([])=0 e String(["KeyF"])
  // ="KeyF": aplicado e persistido (2026-12-16). A lib recusa o
  // tipo podre como veio, e nome em array não monta a chave certa.
  for (const value of ["", [], true, "0", 0.5])
    assert.equal(setBinding(base, "Gameplay", "Interact", "gamepad", value).reason,
      "invalid-button", JSON.stringify(value));
  assert.equal(setBinding(base, "Gameplay", "Interact", "keyboard", ["KeyF"]).reason,
    "invalid-code");
  assert.equal(setBinding(base, ["Gameplay"], ["Help"], "keyboard", "KeyQ").reason,
    "not-remappable");
  assert.equal(setBinding(base, "Gameplay", "Help", ["keyboard"], "KeyQ").reason,
    "unknown-device");
  assert.deepEqual(base.bindings, {});
  // E a ponte IPC não pode voltar a coagir antes da lib.
  const main = fs.readFileSync(path.join(__dirname, "..", "main.cjs"), "utf8");
  assert.ok(!main.includes('device === "gamepad" ? Number(value)'),
    "main.cjs sem coerção no input:set-binding");
});

test("input: desvincular e resetar (ação, set e tudo)", () => {
  let s = setBinding(defaultInputSettings(), "Gameplay", "Help", "keyboard", null).settings;
  assert.equal(effectiveBindings(s).Gameplay.Help.keyboard, null);
  s = setBinding(s, "Menu", "MenuBack", "keyboard", "KeyQ").settings;
  s = resetBindings(s, "Gameplay", "Help");
  assert.equal(effectiveBindings(s).Gameplay.Help.keyboard, "KeyH");
  assert.equal(effectiveBindings(s).Menu.MenuBack.keyboard, "KeyQ");
  s = resetBindings(s);
  assert.deepEqual(s.bindings, {});
  // Set/ação declarados mas podres são no-op: "" caía no "limpa
  // tudo" e apagava todos os remapeamentos (2026-12-16).
  const kept = setBinding(defaultInputSettings(), "Menu", "MenuBack", "keyboard", "KeyQ").settings;
  for (const [setName, actionName] of [["", undefined], [null, undefined],
      [["Menu"], undefined], ["Menu", ""], [undefined, "MenuBack"]])
    assert.deepEqual(resetBindings(kept, setName, actionName).bindings,
      kept.bindings, JSON.stringify([setName, actionName]));
});

test("input: normalize clampa câmera e descarta override podre", () => {
  const s = normalizeInputSettings({
    camera: { mouseSensitivity: 9, gamepadSensitivity: "rápida", invertMouseY: "sim", deadzone: 2 },
    bindings: {
      "Gameplay/Interact": { keyboard: "KeyF", gamepadButton: 42 },
      "Gameplay/Move": { keyboard: "KeyW" },       // analógico: fora
      "Narnia/Interact": { keyboard: "KeyF" },      // set inexistente
      "Gameplay/Build": { keyboard: "F11" },        // reservado
    },
  });
  assert.equal(s.camera.mouseSensitivity, 2);
  assert.equal(s.camera.gamepadSensitivity, 1);
  assert.equal(s.camera.invertMouseY, false);
  assert.equal(s.camera.deadzone, 0.4);
  assert.deepEqual(s.bindings, { "Gameplay/Interact": { keyboard: "KeyF" } });
  assert.deepEqual(normalizeInputSettings(null), defaultInputSettings());
  assert.deepEqual(normalizeInputSettings("lixo"), defaultInputSettings());
  // Number(null)/Number("")/Number([]) são 0: câmera podre virava
  // sensibilidade/deadzone no mínimo em vez do padrão (2026-12-16).
  const podre = normalizeInputSettings({
    camera: { mouseSensitivity: null, gamepadSensitivity: "", deadzone: [] },
  });
  assert.deepEqual(podre.camera, defaultInputSettings().camera);
});

test("input: merge parcial aplica câmera e reporta override recusado", () => {
  const { settings, rejected } = mergeInputSettings(defaultInputSettings(), {
    camera: { invertGamepadY: true, mouseSensitivity: 0.5 },
    bindings: {
      "Gameplay/Interact": { keyboard: "KeyF" },
      "Gameplay/Build": { keyboard: "KeyF" }, // conflita com o novo Interact
    },
  });
  assert.equal(settings.camera.invertGamepadY, true);
  assert.equal(settings.camera.mouseSensitivity, 0.5);
  assert.equal(effectiveBindings(settings).Gameplay.Interact.keyboard, "KeyF");
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason, "conflict");
});

test("input: merge com câmera podre mantém ajuste e reporta recusa", () => {
  // Spread + normalize caía no padrão sem reportar: sensibilidade
  // 1,8 -> 1, inversão desligada, deadzone resetada, e o main
  // persistia o reset (2026-12-16).
  const base = normalizeInputSettings({
    camera: { mouseSensitivity: 1.8, invertMouseY: true, deadzone: 0.3 },
  });
  for (const partial of [
    { camera: { mouseSensitivity: "lixo" } },
    { camera: { invertMouseY: "true" } },
    { camera: { deadzone: null } },
    { camera: { mouseSensitivity: NaN } },
  ]) {
    const { settings, rejected } = mergeInputSettings(base, partial);
    assert.deepEqual(settings.camera, base.camera, JSON.stringify(partial));
    assert.equal(rejected.length, 1, JSON.stringify(partial));
    assert.equal(rejected[0].reason, "invalid");
  }
  // Container declarado podre também é recusado, nunca "nada".
  for (const partial of [{ camera: "lixo" }, { bindings: [] }, "lixo", []]) {
    const { settings, rejected } = mergeInputSettings(base, partial);
    assert.deepEqual(settings.camera, base.camera, JSON.stringify(partial));
    assert.equal(rejected.length, 1, JSON.stringify(partial));
    assert.equal(rejected[0].reason, "invalid");
  }
  // Campo desconhecido não some em silêncio; válido segue aplicando
  // (número fora da faixa continua clampado pela normalize).
  const mixed = mergeInputSettings(base, {
    camera: { mouseSensitivity: 9, campoNovo: 1 },
  });
  assert.equal(mixed.settings.camera.mouseSensitivity, 2);
  assert.deepEqual(mixed.rejected,
    [{ key: "camera.campoNovo", reason: "unknown-field" }]);
  // Campo de topo desconhecido e binding malformado também não
  // somem: "camer" (typo) e "keybord" fechavam com rejected vazio
  // fingindo aplicado, e "Gameplay/Help/Extra" caía no split e
  // remapeava Help como se fosse a chave certa (2026-12-16).
  for (const [partial, reason] of [
    [{ camer: { mouseSensitivity: 1.8 } }, "unknown-field"],
    [{ bindings: { "Gameplay/Help": { keybord: "KeyF" } } }, "unknown-field"],
    [{ bindings: { "Gameplay/Help/Extra": { keyboard: "KeyF" } } }, "invalid"],
    [{ bindings: { "Gameplay/Help": {} } }, "invalid"],
    [{ bindings: { "Gameplay/Help": [] } }, "invalid"],
  ]) {
    const r = mergeInputSettings(base, partial);
    assert.equal(r.rejected.length, 1, JSON.stringify(partial));
    assert.equal(r.rejected[0].reason, reason, JSON.stringify(partial));
    assert.deepEqual(r.settings.camera, base.camera, JSON.stringify(partial));
    assert.equal(effectiveBindings(r.settings).Gameplay.Help.keyboard, "KeyH",
      JSON.stringify(partial));
  }
  // Parcial válido de câmera+binding segue aplicando sem recusa.
  const ok = mergeInputSettings(base, {
    camera: { mouseSensitivity: 1.8 },
    bindings: { "Gameplay/Help": { keyboard: "KeyF" } },
  });
  assert.deepEqual(ok.rejected, []);
  assert.equal(effectiveBindings(ok.settings).Gameplay.Help.keyboard, "KeyF");
  // Ausência segue no-op sem recusa.
  assert.deepEqual(mergeInputSettings(base, undefined).rejected, []);
  assert.deepEqual(mergeInputSettings(base, null).rejected, []);
  assert.deepEqual(mergeInputSettings(base, {}).rejected, []);
});

test("input: applyCameraDelta escala e inverte Y por dispositivo", () => {
  const s = normalizeInputSettings({
    camera: { mouseSensitivity: 2, gamepadSensitivity: 0.5, invertMouseY: true },
  });
  assert.deepEqual(applyCameraDelta(s, "mouse", 10, 4), { dx: 20, dy: -8 });
  assert.deepEqual(applyCameraDelta(s, "gamepad", 10, 4), { dx: 5, dy: 2 });
  assert.deepEqual(applyCameraDelta(defaultInputSettings(), "mouse", 3, -2), { dx: 3, dy: -2 });
});
