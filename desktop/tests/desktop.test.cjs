// Testes leves da lane desktop — node puro, sem Electron e sem rede.
// Rodar: npm test   (ou: node --test tests/)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { resolveRequest } = require("../lib/protocol.cjs");
const { plan } = require("../scripts/prepare-dist.cjs");
const { ACHIEVEMENTS, STATS, ACHIEVEMENT_IDS } = require("../steam/achievements.cjs");
const steam = require("../steam/steam.cjs");
const { ICO_SIZES } = require("../scripts/make-icon.cjs");

const DIST = path.resolve("/jogo/app-dist");
const rel = (url) => {
  const file = resolveRequest(url, DIST);
  return file && path.relative(DIST, file).split(path.sep).join("/");
};

test("protocolo: fallback SPA p/ rotas sem extensão", () => {
  assert.equal(rel("arca://game/arca"), "index.html");
  assert.equal(rel("arca://game/"), "index.html");
  assert.equal(rel("arca://game"), "index.html");
  assert.equal(rel("arca://game/arca?x=1"), "index.html");
});

test("protocolo: arquivos reais resolvem dentro do app-dist", () => {
  assert.equal(rel("arca://game/assets/index-abc.js"), "assets/index-abc.js");
  assert.equal(rel("arca://game/assets/arca/arca-exterior-runtime-v1.glb"),
    "assets/arca/arca-exterior-runtime-v1.glb");
  assert.equal(rel("arca://game//assets//index-abc.css"), "assets/index-abc.css");
});

test("protocolo: path traversal nunca sai do app-dist", () => {
  // Formas codificadas que escapariam: rejeitadas.
  assert.equal(resolveRequest("arca://game/%2e%2e%2fsegredo.txt", DIST), null);
  assert.equal(resolveRequest("arca://game/..%5csegredo.txt", DIST), null);
  assert.equal(resolveRequest("arca://game/%2e%2e%5csegredo.txt", DIST), null);
  assert.equal(resolveRequest("arca://game/assets/%2e%2e%2f%2e%2e%2fsegredo.txt", DIST), null);
  assert.equal(resolveRequest("arca://game/%zz", DIST), null); // escape inválido
  // Formas que o parser de URL normaliza: no máximo caem dentro do
  // app-dist (404), nunca fora — nem no irmão app-dist-evil.
  for (const url of ["arca://game/../segredo.txt",
    "arca://game/assets/../../segredo.txt",
    "arca://game/%2e%2e/segredo.txt",
    "arca://game/../app-dist-evil/x.js"]) {
    const file = resolveRequest(url, DIST);
    assert.ok(file === null || file.startsWith(DIST + path.sep), url);
  }
});

test("prepare-dist: laboratório e kit legado fora, jogo dentro", () => {
  const { kept, dropped } = plan([
    "index.html",
    "assets/index-abc.js",
    "assets/ArcaPage-def.js",
    "assets/enclosureLayout-ghi.js",
    "assets/App-jkl.js",
    "assets/arca/arca-exterior-runtime-v1.glb",
    "assets/arca/arca-interior-runtime-v1.glb",
    "assets/arca/arca-modular-v1.glb",
    "assets/arca/terreno-canteiro-v2.glb",
  ]);
  assert.deepEqual(dropped.sort(), [
    "assets/App-jkl.js",
    "assets/arca/arca-modular-v1.glb",
  ]);
  assert.ok(kept.includes("assets/ArcaPage-def.js"));
  assert.ok(kept.includes("assets/arca/arca-exterior-runtime-v1.glb"));
  assert.equal(kept.length, 7);
});

test("conquistas/estatísticas: IDs únicos e em snake_case", () => {
  for (const list of [ACHIEVEMENTS, STATS]) {
    const ids = list.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.match(id, /^[a-z][a-z0-9_]*$/);
  }
  // Cobertura mínima do gameplay planejado.
  for (const id of ["pavimento_inferior", "pavimento_superior", "arca_completa",
    "primeiro_par", "todos_os_grupos", "porta_fechada"])
    assert.ok(ACHIEVEMENT_IDS.has(id), id);
});

test("steam: fora da Steam é no-op e ID desconhecido não desbloqueia", () => {
  assert.equal(steam.unlockAchievement("arca_completa"), false);
  assert.equal(steam.unlockAchievement("nao_existe"), false);
  assert.equal(steam.setStat("animais_embarcados", 10), false);
  assert.equal(steam.setStat("stat_inventada", 10), false);
  assert.equal(steam.initSteam({}).active, false); // sem STEAM_APP_ID
});

test("steam: recusa do backend não vira conquista/stat gravado", () => {
  // steamworks.js devolve boolean: activate/setInt/store false é
  // recusa da Steam (nome fora do portal, stats ainda não recebidos
  // ou store recusado), não sucesso. setInt sozinho também não
  // envia: sem store() true, a stat não persistiu.
  let activateResult = false;
  let setResult = true;
  let storeResult = false;
  let storeCalls = 0;
  const fake = {
    init: () => ({
      achievement: { activate: () => activateResult },
      stats: {
        setInt: () => setResult,
        store: () => { storeCalls++; return storeResult; },
      },
    }),
  };
  try {
    assert.equal(steam.initSteam({}, { STEAM_APP_ID: "480" },
      () => fake).active, true);
    assert.equal(steam.unlockAchievement("arca_completa"), false);
    activateResult = "true"; // retorno podre não é aceite
    assert.equal(steam.unlockAchievement("arca_completa"), false);
    activateResult = true;
    assert.equal(steam.unlockAchievement("arca_completa"), true);

    assert.equal(steam.setStat("animais_embarcados", 10), false);
    assert.equal(storeCalls, 1);
    storeResult = true;
    assert.equal(steam.setStat("animais_embarcados", 10), true);
    setResult = false;
    assert.equal(steam.setStat("animais_embarcados", 10), false);
    assert.equal(storeCalls, 2); // set recusado nem tenta gravar
  } finally {
    steam.initSteam({}, {}); // limpa o cliente falso do singleton
  }
  assert.equal(steam.unlockAchievement("arca_completa"), false);
});

test("steam: init sem cliente não finge ativo e overlay não derruba cliente", () => {
  // Binding que devolve null/false/string sem lançar não inicializou
  // nada: active:true com getClient() podre mentia no log/status e a
  // ponte ISteamInput sondava superfície inexistente. E o overlay é
  // acessório: electronEnableSteamOverlay lançando não pode descartar
  // um cliente que inicializou (conquista/stat seguiam possíveis).
  try {
    for (const ret of [null, false, undefined, "cliente", 42, []]) {
      const status = steam.initSteam({}, { STEAM_APP_ID: "480" },
        () => ({ init: () => ret }));
      assert.equal(status.active, false, String(ret));
      assert.match(status.reason, /não devolveu cliente/, String(ret));
      assert.equal(steam.getClient(), null, String(ret));
    }
    for (const mod of [null, {}, { init: "não-função" }]) {
      const status = steam.initSteam({}, { STEAM_APP_ID: "480" }, () => mod);
      assert.equal(status.active, false);
      assert.equal(steam.getClient(), null);
    }
    const client = { achievement: { activate: () => true } };
    const status = steam.initSteam({}, { STEAM_APP_ID: "480" }, () => ({
      init: () => client,
      electronEnableSteamOverlay: () => { throw new Error("overlay boom"); },
    }));
    assert.equal(status.active, true);
    assert.equal(status.overlay, false);
    assert.equal(steam.getClient(), client);
    assert.equal(steam.unlockAchievement("arca_completa"), true);
  } finally {
    steam.initSteam({}, {}); // limpa o cliente falso do singleton
  }
});

test("steam: slot podre não grava/apaga save real por coerção", () => {
  // A ponte coagia String(["slot1"])="slot1" e String(null)="null":
  // gravava/apagava save real e criava slot "null", furando o
  // assertSlot da lib (provado 2026-12-16). Tipo podre é recusado
  // como veio, mesma régua do input:set-binding.
  const os = require("node:os");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arca-steam-slot-"));
  try {
    const app = { getPath: () => dir };
    const json = JSON.stringify({ schemaVersion: 1,
      slots: [{ slotId: "slot1", gameplay: { saveVersion: 1 } }] });
    steam.writeSave(app, "slot1", json);
    for (const bad of [["slot1"], null, 123, true, {}]) {
      assert.throws(() => steam.writeSave(app, bad, json), /slot de save inválido/);
      assert.throws(() => steam.deleteSave(app, bad), /slot de save inválido/);
      assert.throws(() => steam.readSave(app, bad), /slot de save inválido/);
    }
    assert.throws(() => steam.resolveSave(app, "slot1", ["x"]),
      /candidato de save não encontrado/);
    // O save real segue intacto e nenhum slot "null"/"123" nasceu.
    assert.deepEqual(steam.listSaves(app).map((s) => s.slot), ["slot1"]);
    assert.equal(steam.readSave(app, "slot1"), json);
    // E a ponte IPC não pode voltar a coagir antes da lib.
    const main = fs.readFileSync(path.join(__dirname, "..", "main.cjs"), "utf8");
    for (const coerce of ["String(name)", "String(slot)", "String(candidateId)"])
      assert.ok(!main.includes(coerce), `main.cjs sem ${coerce}`);
    const bridge = fs.readFileSync(
      path.join(__dirname, "..", "steam", "steam.cjs"), "utf8");
    assert.ok(!bridge.includes("String(slot)"), "steam.cjs sem String(slot)");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("steam: STEAM_APP_ID declarado inválido não vira 'não definido' nem app errado", () => {
  // Ausente/vazio segue no-op honesto; 480 (Spacewar) é o único ID de
  // prova citado, nenhum App ID do produto é inventado aqui.
  assert.deepEqual(steam.parseSteamAppId({}),
    { appId: null, reason: "STEAM_APP_ID não definido" });
  assert.deepEqual(steam.parseSteamAppId({ STEAM_APP_ID: "  " }),
    { appId: null, reason: "STEAM_APP_ID não definido" });
  assert.deepEqual(steam.parseSteamAppId({ STEAM_APP_ID: "480" }),
    { appId: 480, reason: null });
  for (const bad of ["abc", "480.9", "-5", "0", "0480", "0x1e0", "1e3",
    "+480", "48 0", "4294967296", "99999999999"]) {
    const parsed = steam.parseSteamAppId({ STEAM_APP_ID: bad });
    assert.equal(parsed.appId, null, bad);
    assert.match(parsed.reason, /STEAM_APP_ID inválido/, bad);
    // initSteam nem tenta carregar o binding com ID inválido: o motivo
    // é o ID, nunca "steamworks.js não instalado" nem "não definido".
    const status = steam.initSteam({}, { STEAM_APP_ID: bad });
    assert.equal(status.active, false, bad);
    assert.match(status.reason, /STEAM_APP_ID inválido/, bad);
  }
});

test("ícone: ICO com os tamanhos Windows e PNG 512 gerados", () => {
  const build = path.resolve(__dirname, "../build");
  const ico = fs.readFileSync(path.join(build, "icon.ico"));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1); // tipo ícone
  assert.equal(ico.readUInt16LE(4), ICO_SIZES.length);
  const sizes = ICO_SIZES.map((_, i) => ico[6 + i * 16] || 256);
  assert.deepEqual(sizes, ICO_SIZES);
  for (const size of ICO_SIZES)
    assert.ok(fs.existsSync(path.join(build, "icons", `${size}x${size}.png`)), `${size}`);
  const png = fs.readFileSync(path.join(build, "icon.png"));
  assert.equal(png.readUInt32BE(16), 512);
  assert.equal(png.readUInt32BE(20), 512);
});
