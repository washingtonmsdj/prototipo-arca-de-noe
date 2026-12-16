// Rodada 9: conflito local × Auto-Cloud + migração — node puro.
// Dois "PCs": cada um com sua pasta saves/ local; cloudSync copia
// saves/ de um p/ outro, como o Auto-Cloud faz entre aberturas.
// localDir (diário + backups) nunca sincroniza.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  createSaveSync, hashContent, extractSaveSummary,
  compareVersions, planSaveMigration,
} = require("../lib/save-sync.cjs");

function save(nome, dia, schemaVersion = 2) {
  return JSON.stringify({
    schemaVersion, activeSlotId: "slot-1",
    slots: [{ slotId: "slot-1", name: nome, savedAt: "2026-12-15T00:00:00Z",
      doorOpen: false, birds: false, gameplay: null, dia }],
  });
}

function twoPcs(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "arca-sync-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const mk = (pc, appVersion = "0.1.0") => createSaveSync({
    savesDir: path.join(root, pc, "saves"),
    localDir: path.join(root, pc, "save-local"),
    deviceId: pc, appVersion,
  });
  const cloudSync = (from, to) => {
    fs.mkdirSync(to.store.dir, { recursive: true });
    for (const name of fs.readdirSync(from.store.dir))
      fs.copyFileSync(path.join(from.store.dir, name), path.join(to.store.dir, name));
  };
  const a = mk("pc-a"), b = mk("pc-b");
  return { root, savesDir: a.store.dir, a, b, mk, cloudSync };
}

test("sync: gravar gera meta sincronizável e diário local fora da nuvem", (t) => {
  const { savesDir, a } = twoPcs(t);
  a.write("slot-1", save("Família", 1));
  const names = fs.readdirSync(savesDir).sort();
  assert.deepEqual(names, ["slot-1.json", "slot-1.meta.json"]);
  // list() não confunde sidecar com slot de save.
  assert.deepEqual(a.list().map((s) => s.slot), ["slot-1"]);
  assert.equal(a.inspect("slot-1").status, "ok");
  assert.equal(JSON.parse(a.read("slot-1")).slots[0].dia, 1);
});

test("sync: outro PC continua da minha versão = fast-forward silencioso", (t) => {
  const { a, b, cloudSync } = twoPcs(t);
  a.write("slot-1", save("Família", 1));
  cloudSync(a, b);
  assert.equal(b.inspect("slot-1").status, "novo-neste-pc");
  b.read("slot-1"); // aceita e registra no diário do PC B
  b.write("slot-1", save("Família", 2));
  cloudSync(b, a);
  // Volta p/ o PC A: base é exatamente a última versão que A viu.
  assert.equal(a.inspect("slot-1").status, "fast-forward");
  assert.equal(JSON.parse(a.read("slot-1")).slots[0].dia, 2);
  assert.equal(a.inspect("slot-1").status, "ok");
});

test("sync: os dois jogam da mesma base = divergente, escolha sem perda", (t) => {
  const { a, b, cloudSync } = twoPcs(t);
  a.write("slot-1", save("Base", 1));
  cloudSync(a, b);
  b.read("slot-1");
  // Os dois jogam offline da mesma base; a nuvem traz B por cima de A.
  a.write("slot-1", save("Versão A", 10));
  const hashA = hashContent(save("Versão A", 10));
  b.write("slot-1", save("Versão B", 20));
  cloudSync(b, a);
  const info = a.inspect("slot-1");
  assert.equal(info.status, "divergente");
  assert.equal(info.needsChoice, true);
  // Candidatos: a atual (B) e a última deste PC (A, no backup local).
  const origins = info.candidates.map((c) => c.origin);
  assert.ok(origins.includes("atual") && origins.includes("backup-local"));
  const mine = info.candidates.find((c) => c.id === hashA);
  assert.equal(mine.isLastSeenHere, true);
  assert.equal(mine.summary.slots[0].name, "Versão A");
  // Gravar por cima sem resolver é recusado.
  assert.throws(() => a.write("slot-1", save("X", 99)), /conflito/);
  // Jogador escolhe a versão A: vira atual, B continua recuperável.
  a.resolve("slot-1", hashA);
  assert.equal(JSON.parse(a.read("slot-1")).slots[0].name, "Versão A");
  assert.ok(a.listBackups("slot-1").some((x) => x.summary.slots[0].name === "Versão B"));
  // E p/ o PC B a resolução é fast-forward, não novo conflito.
  cloudSync(a, b);
  assert.equal(b.inspect("slot-1").status, "fast-forward");
});

test("sync: relógio errado não decide — linhagem manda", (t) => {
  const { savesDir, a, b, cloudSync } = twoPcs(t);
  a.write("slot-1", save("Base", 1));
  cloudSync(a, b);
  b.read("slot-1");
  a.write("slot-1", save("A", 2));
  b.write("slot-1", save("B", 3));
  cloudSync(b, a);
  // Mesmo com mtime antigo na versão atual, continua divergente.
  const old = new Date("2020-01-01T00:00:00Z");
  fs.utimesSync(path.join(savesDir, "slot-1.json"), old, old);
  assert.equal(a.inspect("slot-1").status, "divergente");
});

test("sync: legado sem meta é adotado com backup; corrompido oferece candidatos", (t) => {
  const { savesDir, a } = twoPcs(t);
  fs.mkdirSync(savesDir, { recursive: true });
  fs.writeFileSync(path.join(savesDir, "slot-1.json"), save("Antigo", 5));
  assert.equal(a.inspect("slot-1").status, "legado");
  a.read("slot-1");
  assert.equal(a.inspect("slot-1").status, "ok");
  assert.ok(fs.existsSync(path.join(savesDir, "slot-1.meta.json")));
  // Corrompe o principal (sync cortado): candidatos p/ escolha.
  a.write("slot-1", save("Novo", 6));
  fs.writeFileSync(path.join(savesDir, "slot-1.json"), "{cortado");
  const info = a.inspect("slot-1");
  assert.equal(info.status, "corrompido");
  assert.ok(info.candidates.length >= 2); // .bak da nuvem + backup local
  const chosen = info.candidates.find((c) => c.summary.slots[0].name === "Novo");
  a.resolve("slot-1", chosen.id);
  assert.equal(JSON.parse(a.read("slot-1")).slots[0].dia, 6);
});

test("sync: save de versão mais nova não é sobrescrito (downgrade)", (t) => {
  const { a, mk, cloudSync } = twoPcs(t);
  const futuro = mk("pc-futuro", "9.9.9");
  futuro.write("slot-1", save("Futuro", 1, 3)); // schema 3 > suportado 2
  cloudSync(futuro, a);
  assert.equal(a.inspect("slot-1").status, "save-mais-novo");
  assert.throws(() => a.write("slot-1", save("Velho", 2)), /mais nova/);
  assert.equal(JSON.parse(fs.readFileSync(
    path.join(a.store.dir, "slot-1.json"), "utf8")).schemaVersion, 3);
});

test("sync: gameplay futuro em slot que não é o primeiro também trava", (t) => {
  const { a, mk, cloudSync } = twoPcs(t);
  const futuro = mk("pc-futuro", "9.9.9");
  // Schema do contêiner suportado; só o gameplay do 2º slot é futuro.
  futuro.write("slot-1", JSON.stringify({
    schemaVersion: 2, activeSlotId: "slot-2",
    slots: [
      { slotId: "slot-1", name: "Velho",
        gameplay: JSON.stringify({ saveVersion: 1, state: {} }) },
      { slotId: "slot-2", name: "Futuro",
        gameplay: JSON.stringify({ saveVersion: 99, state: {} }) },
    ],
  }));
  cloudSync(futuro, a);
  assert.equal(a.inspect("slot-1").status, "save-mais-novo");
  assert.throws(() => a.write("slot-1", save("Velho", 2)), /mais nova/);
  const kept = JSON.parse(fs.readFileSync(
    path.join(a.store.dir, "slot-1.json"), "utf8"));
  assert.equal(JSON.parse(kept.slots[1].gameplay).saveVersion, 99);
});

test("migração: plano por schema/versão do app, sem transformar conteúdo", () => {
  assert.equal(compareVersions("0.2.0", "0.10.0"), -1);
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
  assert.equal(compareVersions("1.0.0-beta", "1.0.0"), -1);
  // appVersion podre do sidecar sincronizado não é versão futura:
  // String(["9.9.9"])/9/"9.9.9junk" pulavam o snapshot pré-migração
  // com plano "nenhuma". Lixo vira 0.0.0 e fotografa antes.
  const v2atual = extractSaveSummary(save("V2", 1, 2));
  for (const podre of [["9.9.9"], 9, "9.9.9junk", "v9.9.9", "09.9.9", true]) {
    assert.equal(compareVersions(podre, "0.2.0"), -1, JSON.stringify(podre));
    const plano = planSaveMigration(v2atual,
      { appVersion: podre }, { appVersion: "0.2.0" });
    assert.equal(plano.action, "migrar-com-backup", JSON.stringify(podre));
    assert.equal(plano.fromAppVersion, null, JSON.stringify(podre));
  }
  // Save de pré-lançamento aberto na release do mesmo núcleo idem.
  assert.equal(planSaveMigration(v2atual,
    { appVersion: "0.2.0-beta" }, { appVersion: "0.2.0" }).action,
    "migrar-com-backup");
  const v1 = extractSaveSummary(save("V1", 1, 1));
  assert.equal(planSaveMigration(v1, null, {}).action, "adotar-legado");
  const plan = planSaveMigration(v1,
    { appVersion: "0.1.0" }, { appVersion: "0.2.0" });
  assert.equal(plan.action, "migrar-com-backup");
  assert.equal(plan.fromSchema, 1);
  assert.equal(plan.toSchema, 2);
  const v2 = extractSaveSummary(save("V2", 1, 2));
  assert.equal(planSaveMigration(v2, { appVersion: "0.2.0" },
    { appVersion: "0.2.0" }).action, "nenhuma");
  assert.equal(planSaveMigration(extractSaveSummary(save("V3", 1, 3)),
    { appVersion: "9.9.9" }, { appVersion: "0.2.0" }).action, "save-mais-novo");
  // Envelope do gameplay aninhado também entra no resumo/teto.
  const nested = extractSaveSummary(JSON.stringify({
    schemaVersion: 2, slots: [{ slotId: "slot-1", name: "N",
      gameplay: JSON.stringify({ game: "arca-de-noe", saveVersion: 7, state: {} }) }],
  }));
  assert.equal(nested.gameplayVersion, 7);
  assert.equal(planSaveMigration(nested, { appVersion: "0.2.0" },
    { appVersion: "0.2.0" }).action, "save-mais-novo");
  // Contêiner com vários slots: o teto é a MAIOR versão de
  // gameplay entre eles. Parar no primeiro slot deixava o slot
  // ativo futuro (em segundo) ser sobrescrito por build velha.
  const multi = extractSaveSummary(JSON.stringify({
    schemaVersion: 2, activeSlotId: "slot-2",
    slots: [
      { slotId: "slot-1", name: "Velho",
        gameplay: JSON.stringify({ saveVersion: 1, state: {} }) },
      { slotId: "slot-2", name: "Futuro",
        gameplay: JSON.stringify({ saveVersion: 99, state: {} }) },
    ],
  }));
  assert.equal(multi.gameplayVersion, 99);
  assert.equal(planSaveMigration(multi, { appVersion: "0.1.0" },
    { appVersion: "0.1.0" }).action, "save-mais-novo");
});

test("sync: rotação de backups locais preserva a última vista neste PC", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "arca-rot-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const a = createSaveSync({
    savesDir: path.join(root, "saves"), localDir: path.join(root, "local"),
    deviceId: "pc-a", appVersion: "0.1.0", maxBackups: 3,
  });
  for (let dia = 1; dia <= 8; dia++) a.write("slot-1", save(`F${dia}`, dia));
  const backups = a.listBackups("slot-1");
  assert.ok(backups.length <= 4); // teto + a protegida do diário
  assert.ok(backups.some((b) => b.summary.slots[0].name === "F8"));
  // Apagar o slot não apaga backup local; purge é explícito.
  a.remove("slot-1");
  assert.equal(a.inspect("slot-1").status, "corrompido"); // recuperável
  a.purgeBackups("slot-1");
  assert.equal(a.inspect("slot-1").status, "vazio");
});

test("sync: principal acima do teto é corrompido c/ candidato .bak", (t) => {
  const { savesDir, a } = twoPcs(t);
  const { MAX_SAVE_BYTES } = require("../lib/saves.cjs");
  a.write("slot-1", save("Dia1", 1));
  a.write("slot-1", save("Dia2", 2)); // .bak = dia 1
  fs.writeFileSync(path.join(savesDir, "slot-1.json"),
    JSON.stringify({ schemaVersion: 2, pad: "x".repeat(MAX_SAVE_BYTES) }));
  const info = a.inspect("slot-1");
  assert.equal(info.status, "corrompido");
  assert.equal(info.needsChoice, true);
  const bak = info.candidates.find((c) => c.origin === "backup-nuvem");
  assert.ok(bak, "candidato do .bak presente");
  assert.equal(bak.summary.slots[0].name, "Dia1");
  // Resolver pelo .bak restaura sem carregar o gigante.
  a.resolve("slot-1", bak.id);
  assert.equal(JSON.parse(a.read("slot-1")).slots[0].dia, 1);
});

test("sync: sidecar de backup podre não derruba listagem nem gravação", (t) => {
  const { root, a } = twoPcs(t);
  a.write("slot-1", save("Dia1", 1));
  const dir = path.join(root, "pc-a", "save-local", "backups", "slot-1");
  const sidecar = fs.readdirSync(dir).find((f) => f.endsWith(".meta.json"));
  assert.ok(sidecar, "sidecar do backup presente");
  // JSON válido mas não-objeto: sidecar.savedAt lançava TypeError e
  // listBackups (snapshot do autosave, candidatos do inspect) caía
  // inteiro por causa de um lixo local (provado 2026-12-16).
  for (const lixo of ["null", "123", "\"x\"", "[1]"]) {
    fs.writeFileSync(path.join(dir, sidecar), lixo);
    const backups = a.listBackups("slot-1");
    assert.equal(backups.length, 1);
    assert.equal(backups[0].savedAt, null);
    assert.equal(backups[0].reason, null);
    assert.equal(backups[0].seq, 0);
  }
  // Campo podre dentro do objeto também não vira ordem/rótulo falso:
  // seq infinito/negativo e savedAt/reason não-string caem no neutro.
  fs.writeFileSync(path.join(dir, sidecar),
    '{"seq":1e999,"savedAt":{},"reason":["x"]}');
  const [backup] = a.listBackups("slot-1");
  assert.equal(backup.seq, 0);
  assert.equal(backup.savedAt, null);
  assert.equal(backup.reason, null);
  // E o autosave seguinte (snapshot -> listBackups) segue gravando.
  a.write("slot-1", save("Dia2", 2));
  assert.equal(JSON.parse(a.read("slot-1")).slots[0].dia, 2);
});
