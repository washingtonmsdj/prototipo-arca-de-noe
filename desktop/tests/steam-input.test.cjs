// Steam Input (rodada 7): manifesto de ações + layouts gerados da
// fonte única steam/input-actions.cjs. Garante que toda ação citada
// no layout existe no manifesto, que nada emula teclado/mouse e que
// os arquivos em disco batem com o gerador.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ACTION_SETS, ACTION_NAMES, inputDefinitions } = require("../steam/input-actions.cjs");
const { parseVdf } = require("../lib/vdf.cjs");
const { outputs } = require("../scripts/make-steam-input.cjs");

const DIR = path.join(__dirname, "..", "steam-input");
const read = (name) => fs.readFileSync(path.join(DIR, name), "utf8");

test("ações nomeadas cobrem o gameplay pedido, sem duplicar", () => {
  for (const required of [
    "Gameplay/Move", "Gameplay/Camera", "Gameplay/Interact",
    "Gameplay/Build", "Gameplay/Orders", "Gameplay/Pause",
    "Gameplay/Codex", "Menu/MenuConfirm", "Menu/MenuBack",
  ]) assert.ok(ACTION_NAMES.has(required), required);
  const total = ACTION_SETS.reduce((n, s) => n + s.actions.length, 0);
  assert.equal(ACTION_NAMES.size, total);
  for (const set of ACTION_SETS) {
    for (const a of set.actions) {
      assert.ok(a.title.en && a.title["pt-BR"], `${set.name}/${a.name} sem título`);
      assert.ok(a.glyph.deck && a.glyph.xbox && a.glyph.keyboard,
        `${set.name}/${a.name} sem glifo completo`);
      assert.ok(a.bindings.length >= 1, `${set.name}/${a.name} sem binding padrão`);
    }
  }
});

test("parser VDF: chave herdada do protótipo não é duplicata nem some", () => {
  // "constructor" in {} é true por herança: ocorrência única
  // virava [função Object, valor]; "__proto__" com bloco trocava
  // o protótipo e a chave sumia. Duplicata de verdade segue array.
  assert.equal(parseVdf('"constructor" "x"').constructor, "x");
  assert.deepEqual(
    parseVdf('"constructor" "x" "constructor" "y"').constructor,
    ["x", "y"]);
  const proto = parseVdf('"__proto__" { "a" "1" }');
  assert.deepEqual(Object.keys(proto), ["__proto__"]);
  assert.equal(proto["__proto__"].a, "1");
});

test("manifesto IGA: sets, tipos e localização EN + PT-BR completos", () => {
  const iga = parseVdf(read("game_actions.vdf"))["In Game Actions"];
  assert.ok(iga, "raiz In Game Actions");
  for (const set of ACTION_SETS) {
    const block = iga.actions[set.name];
    assert.ok(block, `set ${set.name}`);
    for (const a of set.actions) {
      const container = a.kind === "stick" ? block.StickPadGyro
        : a.kind === "trigger" ? block.AnalogTrigger : block.Button;
      assert.ok(container && a.name in container, `${set.name}/${a.name} no manifesto`);
      if (a.kind === "stick") assert.equal(container[a.name].input_mode, a.inputMode);
    }
    for (const lang of ["english", "brazilian"]) {
      assert.ok(iga.localization[lang][`Set_${set.name}`], `${lang} Set_${set.name}`);
      for (const a of set.actions) {
        assert.ok(iga.localization[lang][`Action_${set.name}_${a.name}`],
          `${lang} Action_${set.name}_${a.name}`);
      }
    }
  }
});

test("layouts Deck/Xbox: só game_action válido, zero emulação de teclado", () => {
  for (const [file, type] of [
    ["controller_neptune.vdf", "controller_neptune"],
    ["controller_xboxone.vdf", "controller_xboxone"],
  ]) {
    const text = read(file);
    assert.ok(!/key_press|mouse_button|mouse_move|xinput_button/.test(text),
      `${file} emula teclado/mouse/xinput`);
    const root = parseVdf(text).controller_mappings;
    assert.equal(root.controller_type, type);
    assert.equal(root.version, "3");
    const bound = new Set();
    for (const m of text.matchAll(/game_action (\w+) (\w+),/g)) {
      assert.ok(ACTION_NAMES.has(`${m[1]}/${m[2]}`), `ação inexistente ${m[1]}/${m[2]}`);
      bound.add(`${m[1]}/${m[2]}`);
    }
    for (const m of text.matchAll(/"gameactions"\s*\{\s*"(\w+)"\s*"(\w+)"/g)) {
      assert.ok(ACTION_NAMES.has(`${m[1]}/${m[2]}`), `analógica inexistente ${m[1]}/${m[2]}`);
      bound.add(`${m[1]}/${m[2]}`);
    }
    // Toda ação tem binding padrão no layout oficial.
    assert.deepEqual([...bound].sort(), [...ACTION_NAMES].sort(), file);
    const presets = Array.isArray(root.preset) ? root.preset : [root.preset];
    assert.deepEqual(presets.map((p) => p.name), ACTION_SETS.map((s) => s.name));
  }
});

test("arquivos em disco batem com o gerador (fonte única)", () => {
  for (const [name, content] of Object.entries(outputs())) {
    assert.equal(read(name), content, `steam-input/${name} desatualizado; rode npm run steam-input`);
  }
});

test("definições p/ o renderer: serializáveis, com glifos", () => {
  const defs = JSON.parse(JSON.stringify(inputDefinitions()));
  assert.deepEqual(defs.sets.map((s) => s.name), ["Gameplay", "Menu"]);
  const interact = defs.sets[0].actions.find((a) => a.name === "Interact");
  assert.equal(interact.glyph.keyboard, "E");
  assert.equal(interact.title["pt-BR"], "Interagir");
});

test("cabeçalho não declara estado vencido da ponte/gamepad", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "steam", "input-actions.cjs"), "utf8");
  assert.doesNotMatch(src, /ainda não existe|só p\/ menus|gameplay ainda é WASD/);
  assert.match(src, /input-bridge\.cjs/);
});
