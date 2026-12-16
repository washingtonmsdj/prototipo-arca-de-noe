#!/usr/bin/env node
// Gera os arquivos do Steam Input a partir de steam/input-actions.cjs
// (fonte única). Saída em desktop/steam-input/:
//   game_actions.vdf          manifesto de ações (IGA) — renomear p/
//                             game_actions_<AppID>.vdf quando houver
//                             App ID e subir no Steamworks; NENHUM
//                             App ID é inventado aqui.
//   controller_neptune.vdf    layout padrão Steam Deck
//   controller_xboxone.vdf    layout padrão Xbox
// Uso: node scripts/make-steam-input.cjs [--check]
// --check só confere se os arquivos em disco batem com a fonte.
// O layout precisa ser importado/validado no configurador do Steam
// antes de publicar como oficial (ver docs/STEAM.md).
const fs = require("node:fs");
const path = require("node:path");
const { ACTION_SETS } = require("../steam/input-actions.cjs");
const { serializeVdf } = require("../lib/vdf.cjs");
const { parseCheckArgs } = require("../lib/build-cli.cjs");

const OUT_DIR = path.join(__dirname, "..", "steam-input");
const HEADER = "// Gerado por desktop/scripts/make-steam-input.cjs a partir de\n" +
  "// desktop/steam/input-actions.cjs — não editar à mão.\n";

// ---- Manifesto de ações (In Game Actions) --------------------------
function buildManifest() {
  const sets = ACTION_SETS.map((set) => {
    const byKind = (kind) => set.actions.filter((a) => a.kind === kind);
    const block = [["title", `#Set_${set.name}`]];
    const sticks = byKind("stick");
    if (sticks.length) {
      block.push(["StickPadGyro", sticks.map((a) => [a.name, [
        ["title", `#Action_${set.name}_${a.name}`],
        ["input_mode", a.inputMode],
      ]])]);
    }
    const triggers = byKind("trigger");
    if (triggers.length) {
      block.push(["AnalogTrigger",
        triggers.map((a) => [a.name, `#Action_${set.name}_${a.name}`])]);
    }
    const buttons = byKind("button");
    if (buttons.length) {
      block.push(["Button",
        buttons.map((a) => [a.name, `#Action_${set.name}_${a.name}`])]);
    }
    return [set.name, block];
  });
  const localization = [["english", []], ["brazilian", []]];
  for (const set of ACTION_SETS) {
    localization[0][1].push([`Set_${set.name}`, set.title.en]);
    localization[1][1].push([`Set_${set.name}`, set.title["pt-BR"]]);
    for (const a of set.actions) {
      localization[0][1].push([`Action_${set.name}_${a.name}`, a.title.en]);
      localization[1][1].push([`Action_${set.name}_${a.name}`, a.title["pt-BR"]]);
    }
  }
  return HEADER + serializeVdf([["In Game Actions", [
    ["major_revision", "1"],
    ["minor_revision", "0"],
    ["actions", sets],
    ["localization", localization],
  ]]]) + "\n";
}

// ---- Layout padrão (controller_mappings) ---------------------------
// Um grupo por fonte física e por action set (o D-pad muda de papel
// entre Gameplay e Menu). Binding digital: "game_action <set> <ação>".
// Analógico: bloco "gameactions" do grupo. Sem emulação de teclado.
const GROUP_MODES = {
  left_joystick: "joystick_move",
  right_joystick: "absolute_mouse",
  button_diamond: "four_buttons",
  dpad: "dpad",
  switch: "switch",
  left_trigger: "trigger",
  right_trigger: "trigger",
};

function buildLayout(controllerType, title) {
  const groups = [];
  const presets = [];
  let nextId = 0;
  for (const set of ACTION_SETS) {
    const sourceBindings = [];
    const sources = [...new Set(set.actions.flatMap((a) => a.bindings.map((b) => b.source)))];
    for (const source of sources) {
      const id = String(nextId++);
      const group = [["id", id], ["mode", GROUP_MODES[source]]];
      const analog = set.actions.filter(
        (a) => a.kind !== "button" && a.bindings.some((b) => b.source === source));
      if (analog.length) {
        group.push(["gameactions", analog.map((a) => [set.name, a.name])]);
      }
      const inputs = [];
      for (const action of set.actions) {
        for (const b of action.bindings) {
          if (b.source !== source || !b.input) continue;
          inputs.push([b.input, [["activators", [["Full_Press", [["bindings", [
            ["binding", `game_action ${set.name} ${action.name}, ${action.title.en}`],
          ]]]]]]]]);
        }
      }
      if (inputs.length) group.push(["inputs", inputs]);
      groups.push(["group", group]);
      sourceBindings.push([id, `${source} active`]);
    }
    presets.push(["preset", [
      ["id", String(presets.length)],
      ["name", set.name],
      ["group_source_bindings", sourceBindings],
    ]]);
  }
  const actionsBlock = ACTION_SETS.map((set) => [set.name, [["title", set.title.en]]]);
  return HEADER + serializeVdf([["controller_mappings", [
    ["version", "3"],
    ["revision", "1"],
    ["title", title],
    ["description", "Official layout: named game actions, no keyboard emulation."],
    ["creator", ""],
    ["controller_type", controllerType],
    ["major_revision", "1"],
    ["minor_revision", "0"],
    ["actions", actionsBlock],
    ...groups,
    ...presets,
    ["settings", [["mouse_cursor", "0"]]],
  ]]]) + "\n";
}

function outputs() {
  return {
    "game_actions.vdf": buildManifest(),
    "controller_neptune.vdf": buildLayout("controller_neptune", "Arca de Noe - Steam Deck"),
    "controller_xboxone.vdf": buildLayout("controller_xboxone", "Arca de Noe - Xbox"),
  };
}

function main() {
  let check;
  try {
    ({ check } = parseCheckArgs("make-steam-input.cjs", process.argv.slice(2)));
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`);
    process.exit(2);
  }
  const files = outputs();
  let stale = 0;
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(OUT_DIR, name);
    if (check) {
      const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
      if (current !== content) { console.error(`desatualizado: steam-input/${name}`); stale++; }
    } else {
      fs.mkdirSync(OUT_DIR, { recursive: true });
      fs.writeFileSync(target, content);
      console.log(`steam-input/${name} (${content.length} bytes)`);
    }
  }
  if (stale) process.exit(1);
  if (check) console.log("steam-input: arquivos batem com a fonte");
}

if (require.main === module) main();
module.exports = { buildManifest, buildLayout, outputs };
