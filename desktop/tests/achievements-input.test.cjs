// Rodada 8: conquistas/estatísticas mapeadas aos 19 beats + códice
// (docs/NARRATIVA.md §3, docs/CODICE.md) e ponte ISteamInput com
// fallback honesto. Trava as regras: nada farmável, arco sem
// conquista, PT/EN + camada em tudo, ícones gerados batem com o
// disco, ponte sem backend devolve estado neutro com motivo.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  BEATS, ACHIEVEMENTS, STATS, ACHIEVEMENT_IDS, STAT_IDS, achievementsByBeat,
  CORE_ACHIEVEMENT_IDS, CODEX_ACHIEVEMENT_IDS, CORE_STAT_IDS, CODEX_STAT_IDS, ICON_STATUS,
} = require("../steam/achievements.cjs");
const { outputs, manifest } = require("../scripts/make-achievement-icons.cjs");
const { createInputBridge } = require("../steam/input-bridge.cjs");

test("beats 1-19 mapeados; 18 (arco) e 19 (epílogo) sem conquista de propósito", () => {
  assert.deepEqual(BEATS.map((b) => b.beat),
    Array.from({ length: 19 }, (_, i) => i + 1));
  const byBeat = achievementsByBeat();
  for (const b of BEATS) {
    if (b.noAchievement) assert.deepEqual(byBeat.get(b.beat), [], `beat ${b.beat}`);
    else assert.ok(byBeat.get(b.beat).length >= 1, `beat ${b.beat} sem conquista`);
  }
  // Arco/aliança nunca vira troféu, nem disfarçado de outro nome.
  for (const a of ACHIEVEMENTS)
    assert.doesNotMatch(`${a.id} ${a.name} ${a.nameEn}`,
      /arco|alianca|aliança|rainbow|covenant/i, a.id);
});

test("conquista: PT/EN, camada, evento e beat válidos; spoiler oculto", () => {
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.name && a.description, `${a.id} sem texto PT`);
    assert.ok(a.nameEn && a.descriptionEn, `${a.id} sem texto EN`);
    assert.match(a.layer, /^(T|I|R|E)(\/(T|I|R|E))*$/, `${a.id} camada`);
    assert.ok(a.event, `${a.id} sem evento`);
    assert.ok(a.icon && a.icon.motif && Number.isFinite(a.icon.hue), `${a.id} sem ícone`);
    if (a.beat != null) {
      assert.ok(a.beat >= 1 && a.beat <= 19, `${a.id} beat fora do roteiro`);
      if (a.beat >= 10) assert.equal(a.hidden, true, `${a.id} devia ser oculta`);
    }
  }
  // Quem fecha a porta é Deus (Gn 7:16): texto não premia trancar.
  const porta = ACHIEVEMENTS.find((a) => a.id === "porta_fechada");
  assert.match(porta.description, /por fora/);
  assert.match(porta.description, /Gn 7:16/);
});

test("nada farmável: sem contador de repetição; progresso só no códice", () => {
  for (const a of ACHIEVEMENTS) {
    assert.doesNotMatch(`${a.description} ${a.descriptionEn}`,
      /(colete|coleta|repita|farme|collect|repeat|grind)\b/i, a.id);
    if (a.progress) {
      assert.ok(a.id.startsWith("codice_"), `${a.id} com progresso fora do códice`);
      assert.ok(STAT_IDS.has(a.progress.stat), a.id);
    }
  }
  for (const s of STATS) assert.ok(s.name && s.nameEn && s.type === "int", s.id);
});

test("códice: total do progresso bate com os verbetes de docs/CODICE.md", () => {
  const codice = fs.readFileSync(
    path.resolve(__dirname, "../../docs/CODICE.md"), "utf8");
  const entries = codice.match(/^\| `[a-z-]+` \|/gm) || [];
  const completo = ACHIEVEMENTS.find((a) => a.id === "codice_completo");
  assert.equal(completo.progress.total, entries.length);
  for (const id of ["codice_primeiro_verbete", "codice_todas_as_categorias"])
    assert.ok(ACHIEVEMENT_IDS.has(id), id);
});

test("ícones provisórios: 64x64 cor + cinza p/ cada conquista, batem com o gerador", () => {
  const files = outputs();
  assert.equal(files.size, ACHIEVEMENTS.length * 2);
  for (const [name, buf] of files) {
    assert.equal(buf.readUInt32BE(0), 0x89504e47, `${name} não é PNG`);
    assert.equal(buf.readUInt32BE(16), 64, `${name} largura`);
    assert.equal(buf.readUInt32BE(20), 64, `${name} altura`);
    const disk = fs.readFileSync(path.join(__dirname, "..", "steam-icons", name));
    assert.ok(disk.equals(buf), `${name} desatualizado (rode npm run achievement-icons)`);
  }
  // Bloqueada é cinza de verdade, não cópia da colorida.
  const color = files.get("arca_completa.png");
  const gray = files.get("arca_completa_gray.png");
  assert.ok(!color.equals(gray));
});

test("rodada 17: beats batem com docs/NARRATIVA.md §3 (título e camada)", () => {
  const narrativa = fs.readFileSync(
    path.resolve(__dirname, "../../docs/NARRATIVA.md"), "utf8");
  const found = [...narrativa.matchAll(/\*\*Beat (\d+) — (.+?) \(([^)]+)\)\.\*\*/g)];
  assert.equal(found.length, 19, "roteiro de beats mudou de tamanho");
  for (const [, n, title, layer] of found) {
    const beat = BEATS[Number(n) - 1];
    assert.equal(beat.title, title, `beat ${n} título`);
    // Beat 19: cabeçalho diz "decisão do dono" = pós-história E.
    assert.equal(beat.layer, layer === "decisão do dono" ? "E" : layer,
      `beat ${n} camada`);
  }
});

test("rodada 17: wiring confere com o contrato do núcleo (integration.ts)", () => {
  const integration = fs.readFileSync(
    path.resolve(__dirname, "../../src/game/integration.ts"), "utf8");
  const idsBlock = integration.match(/export const ACHIEVEMENT_IDS = \[([\s\S]*?)\] as const/);
  assert.ok(idsBlock, "ACHIEVEMENT_IDS sumiu do contrato");
  const idsCode = idsBlock[1].replace(/\/\/.*$/gm, "");
  const coreIds = [...idsCode.matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(new Set(coreIds), CORE_ACHIEVEMENT_IDS,
    "núcleo derivou conquista nova/removida: atualizar wiring");
  const statsBlock = integration.match(
    /export function statsSnapshot[\s\S]*?return \{([\s\S]*?)\n  \}/);
  assert.ok(statsBlock, "statsSnapshot sumiu do contrato");
  const coreStats = [...statsBlock[1].matchAll(/^\s{4}([a-z_]+):/gm)].map((m) => m[1]);
  assert.deepEqual(new Set(coreStats), CORE_STAT_IDS,
    "núcleo passou a emitir estatística nova/removida: atualizar wiring");
  // Contagens declaradas: 29 núcleo + 3 códice + 0 pendentes;
  // estatísticas 9 núcleo + 1 códice (verbetes, perfil da UI) + 0
  // pendentes. A UI deriva as 3 e alimenta a stat (conferido abaixo).
  const codexUi = fs.readFileSync(
    path.resolve(__dirname, "../../src/ui/codex.ts"), "utf8");
  for (const id of CODEX_ACHIEVEMENT_IDS)
    assert.ok(codexUi.includes(`"${id}"`), `UI não deriva ${id}`);
  const arcaPage = fs.readFileSync(
    path.resolve(__dirname, "../../src/arca/ArcaPage.tsx"), "utf8");
  assert.match(arcaPage,
    /verbetes_codice_lidos: (?:len\(codexProfile\.readIds\)|codexProfile\.readIds\.length)/,
    "UI não alimenta verbetes_codice_lidos");
  assert.match(arcaPage, /codexAchievementIds\(codexProfile, CODEX_ENTRIES\)/,
    "UI não junta as conquistas do códice às do núcleo");
  const count = (list, wiring) => list.filter((x) => x.wiring === wiring).length;
  assert.equal(ACHIEVEMENTS.length, 32);
  assert.equal(count(ACHIEVEMENTS, "nucleo"), 29);
  assert.equal(count(ACHIEVEMENTS, "codice"), 3);
  assert.equal(count(ACHIEVEMENTS, "pendente"), 0);
  assert.equal(STATS.length, 10);
  assert.equal(count(STATS, "nucleo"), 9);
  assert.equal(count(STATS, "codice"), 1);
  assert.equal(count(STATS, "pendente"), 0);
  for (const id of CODEX_STAT_IDS) assert.ok(STAT_IDS.has(id), id);
  for (const id of CODEX_ACHIEVEMENT_IDS) assert.ok(ACHIEVEMENT_IDS.has(id), id);
});

test("rodada 17: ícones provisórios finais declarados, únicos e com manifesto", () => {
  assert.equal(ICON_STATUS.status, "provisorio-final-declarado");
  assert.equal(ICON_STATUS.size, 64);
  const crypto = require("node:crypto");
  const hashes = new Set();
  for (const [name, buf] of outputs()) {
    const hash = crypto.createHash("sha256").update(buf).digest("hex");
    assert.ok(!hashes.has(hash), `${name} duplicado de outro ícone`);
    hashes.add(hash);
  }
  const disk = JSON.parse(fs.readFileSync(
    path.join(__dirname, "..", "steam-icons", "manifest.json"), "utf8"));
  assert.deepEqual(disk, manifest(), "manifest.json desatualizado");
  assert.equal(disk.achievements.length, ACHIEVEMENTS.length);
  for (const entry of disk.achievements) {
    assert.ok(ACHIEVEMENT_IDS.has(entry.id), entry.id);
    assert.match(entry.unlocked.sha256, /^[0-9a-f]{64}$/);
    assert.ok(entry.unlocked.bytes > 0 && entry.locked.bytes > 0, entry.id);
  }
});

// --- ponte ISteamInput ------------------------------------------------
function fakeBackend() {
  const state = { Interact: false, Move: { x: 0.5, y: -2 } };
  const activated = [];
  return {
    state, activated,
    init() {},
    runFrame() {},
    getConnectedControllers: () => [7],
    getActionSetHandle: (name) => `set:${name}`,
    activateActionSet: (controller, set) => activated.push([controller, set]),
    getDigitalActionHandle: (name) => `digital:${name}`,
    getAnalogActionHandle: (name) => `analog:${name}`,
    getDigitalActionData: (_c, handle) => ({
      active: true, state: Boolean(state[handle.slice(8)]),
    }),
    getAnalogActionData: (_c, handle) => ({
      active: true, ...(state[handle.slice(7)] || { x: 0, y: 0 }),
    }),
  };
}

test("ponte sem backend: estado neutro com motivo, nunca lança", () => {
  const bridge = createInputBridge();
  assert.equal(bridge.init().active, false);
  const state = bridge.poll();
  assert.equal(state.active, false);
  assert.equal(state.source, "none");
  assert.match(state.reason, /sem backend/);
  assert.equal(bridge.activateActionSet("Menu"), false);
  // Glifo cai p/ a tabela das definições, sem tecla emulada.
  assert.deepEqual(bridge.glyphFor("Gameplay", "Interact", "deck"),
    { glyph: "A", source: "definitions" });
  assert.equal(bridge.glyphFor("Gameplay", "NaoExiste"), null);
});

test("ponte com backend incompleto declara o que falta", () => {
  const bridge = createInputBridge({ backend: { init() {} } });
  const status = bridge.init();
  assert.equal(status.active, false);
  assert.match(status.reason, /getDigitalActionData/);
  assert.equal(bridge.poll().source, "none");
});

test("ponte ativa: estado nomeado, borda pressed/released, analógico clampado", () => {
  const backend = fakeBackend();
  const bridge = createInputBridge({ backend });
  assert.equal(bridge.init().active, true);
  assert.equal(bridge.activateActionSet("Gameplay"), true);
  assert.deepEqual(backend.activated, [[7, "set:Gameplay"]]);
  assert.equal(bridge.activateActionSet("SetInventado"), false);

  let state = bridge.poll();
  assert.equal(state.source, "steam-input");
  assert.equal(state.set, "Gameplay");
  assert.equal(state.digital.Interact.state, false);
  assert.deepEqual(state.analog.Move, { active: true, x: 0.5, y: -1 });

  backend.state.Interact = true;
  state = bridge.poll();
  assert.equal(state.digital.Interact.pressed, true);
  state = bridge.poll();
  assert.equal(state.digital.Interact.pressed, false); // segurar não repete
  backend.state.Interact = false;
  state = bridge.poll();
  assert.equal(state.digital.Interact.released, true);

  assert.equal(bridge.activateActionSet("Menu"), true);
  assert.equal(bridge.poll().set, "Menu");
  assert.ok(bridge.poll().digital.MenuConfirm);
});

test("ponte degrada sem lançar quando o backend quebra no meio", () => {
  const backend = fakeBackend();
  const bridge = createInputBridge({ backend });
  bridge.init();
  bridge.activateActionSet("Gameplay");
  backend.getDigitalActionData = () => { throw new Error("steam caiu"); };
  const state = bridge.poll();
  assert.equal(state.active, false);
  assert.match(state.reason, /steam caiu/);
});

test("ponte não coage retorno podre do backend: \"false\" não aperta, true não deflete", () => {
  const backend = fakeBackend();
  backend.getDigitalActionData = () => ({ active: "false", state: "false" });
  backend.getAnalogActionData = () => ({ active: "false", x: true, y: "0.5" });
  backend.getActionOrigin = () => 1;
  backend.getGlyphForActionOrigin = () => ["A"];
  const bridge = createInputBridge({ backend });
  bridge.init();
  bridge.activateActionSet("Gameplay");
  const state = bridge.poll();
  assert.deepEqual(state.digital.Interact,
    { active: false, state: false, pressed: false, released: false });
  assert.deepEqual(state.analog.Move, { active: false, x: 0, y: 0 });
  // Glifo em array não é oficial: cai p/ a tabela das definições.
  assert.deepEqual(bridge.glyphFor("Gameplay", "Interact", "deck"),
    { glyph: "A", source: "definitions" });
  // Device herdado do protótipo não é glifo: glyph["constructor"]
  // é a função Object e devolvia função como glifo das definições.
  assert.deepEqual(bridge.glyphFor("Gameplay", "Interact", "constructor"),
    { glyph: "A", source: "definitions" });
});

test("ponte não ativa com init recusado nem handle podre do backend", () => {
  // ISteamInput::Init devolve bool: false explícito é recusa.
  // Truthiness de handle aceitava []/true/{} e "0" (handle zero =
  // ação não declarada) e a ponte declarava ativa sobre superfície
  // podre (provado 2026-12-16). Wrapper void e handle opaco
  // number/bigint/string de verdade seguem ativos.
  const recusado = fakeBackend();
  recusado.init = () => false;
  const ponteRecusada = createInputBridge({ backend: recusado });
  assert.equal(ponteRecusada.init().active, false);
  assert.match(ponteRecusada.status.reason, /init recusou/);
  assert.equal(ponteRecusada.poll().source, "none");

  for (const podre of [[], true, {}, "0", "  ", 0, 0n, NaN, null]) {
    const semSet = fakeBackend();
    semSet.getActionSetHandle = () => podre;
    assert.equal(createInputBridge({ backend: semSet }).init().active,
      false, `set handle ${String(podre)}`);
    const semAcao = fakeBackend();
    semAcao.getDigitalActionHandle = () => podre;
    semAcao.getAnalogActionHandle = () => podre;
    assert.equal(createInputBridge({ backend: semAcao }).init().active,
      false, `action handle ${String(podre)}`);
  }
  for (const valido of [7, 7n, "set:Gameplay"]) {
    const backend = fakeBackend();
    backend.getActionSetHandle = () => valido;
    backend.getDigitalActionHandle = () => valido;
    backend.getAnalogActionHandle = () => valido;
    assert.equal(createInputBridge({ backend }).init().active, true,
      `handle válido ${String(valido)}`);
  }
});
