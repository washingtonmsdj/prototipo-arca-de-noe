// Robustez de save local × Steam Auto-Cloud + migração entre
// versões — node puro, testável sem Electron/Steam.
//
// O Auto-Cloud sincroniza a pasta saves/ por fora do jogo e, em
// conflito, a Steam pergunta ao jogador ANTES de abrir o jogo,
// sobrescrevendo um dos lados. Este módulo é a rede de segurança
// dentro do jogo para o jogador nunca perder partida:
//
// - Linhagem por hash, nunca por relógio: cada gravação gera um
//   sidecar <slot>.meta.json (sincronizado junto, casa com *.json
//   mas não é listado como slot) com hash do conteúdo, hash da
//   versão anterior (baseHash), deviceId aleatório, versão do app
//   e schema do save. Relógio de PC errado não decide vencedor.
// - Diário local FORA da pasta sincronizada (save-local/): o hash
//   que ESTE PC viu/gravou por último em cada slot.
// - Backup local fora da nuvem: toda versão gravada ou vista neste
//   PC é copiada p/ save-local/backups/<slot>/ (rotação). Se a
//   Steam sobrescrever saves/ com a versão de outro PC, a versão
//   deste PC continua aqui, recuperável pela escolha do jogador.
// - Detecção: fast-forward (outro PC continuou da minha última
//   versão) é aceito em silêncio; divergência (os dois jogaram a
//   partir da mesma base) NUNCA é resolvida sozinha — inspect()
//   devolve os candidatos e resolve() promove o escolhido,
//   fotografando o atual antes. Nada é apagado na resolução.
// - Migração: o desktop não transforma conteúdo (quem migra é o
//   jogo: UI v1→v2, envelope do núcleo). Aqui: snapshot
//   pré-migração, carimbo de versão no meta e recusa de
//   sobrescrever save de schema mais novo que o suportado
//   (downgrade do jogo não destrói save de versão futura).
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createSaveStore, assertSlot, atomicWriteFile, readBoundedText } = require("./saves.cjs");

// Schema que esta versão do jogo sabe ler (src/ui/gameState.ts:
// SAVE_SCHEMA_VERSION=2; src/game/save.ts: saveVersion=1). Ao subir
// qualquer um, subir aqui junto — é o teto anti-downgrade.
const SUPPORTED_SCHEMA = { container: 2, gameplay: 1 };
const META_VERSION = 1;
const DEFAULT_MAX_BACKUPS = 10;

function hashContent(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

function isRecord(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function numOrNull(v) {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

// Resumo genérico e defensivo do save p/ a tela de escolha: o
// desktop não conhece o formato do jogo além do envelope público
// (schemaVersion + slots nomeados + gameplay opaco versionado).
function extractSaveSummary(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isRecord(raw)) return { schemaVersion: null, gameplayVersion: null, slots: [] };
  const slots = Array.isArray(raw.slots)
    ? raw.slots.filter(isRecord).map((s) => ({
        slotId: typeof s.slotId === "string" ? s.slotId : null,
        name: typeof s.name === "string" ? s.name.slice(0, 64) : null,
        savedAt: typeof s.savedAt === "string" ? s.savedAt : null,
      }))
    : [];
  // Teto anti-downgrade vale p/ o contêiner inteiro: a gravação
  // substitui todos os slots de uma vez, então a versão que conta
  // é a MAIOR entre os slots — parar no primeiro deixava um slot
  // de gameplay futuro (ex.: o ativo, em segundo) ser destruído
  // por build velha com plano "nenhuma" (2026-12-16).
  let gameplayVersion = numOrNull(raw.saveVersion);
  if (Array.isArray(raw.slots)) {
    for (const s of raw.slots) {
      if (!isRecord(s) || typeof s.gameplay !== "string") continue;
      try {
        const env = JSON.parse(s.gameplay);
        const version = isRecord(env) ? numOrNull(env.saveVersion) : null;
        if (version !== null &&
            (gameplayVersion === null || version > gameplayVersion))
          gameplayVersion = version;
      } catch { /* gameplay opaco ilegível: resumo segue sem */ }
    }
  }
  return {
    schemaVersion: numOrNull(raw.schemaVersion),
    gameplayVersion,
    activeSlotId: typeof raw.activeSlotId === "string" ? raw.activeSlotId : null,
    slots,
  };
}

// Só versão canônica "x.y.z" (pré-lançamento opcional) declara
// versão; o resto é lixo e vira 0.0.0. O appVersion do meta vem
// do sidecar sincronizado pelo Auto-Cloud: String(["9.9.9"]) é
// "9.9.9", 9 vira 9.0.0 e parseInt lia "9.9.9junk"/"v9.9.9" como
// versão futura — meta podre pulava o snapshot pré-migração com
// plano "nenhuma" (provado 2026-12-16), mesma régua de
// version.cjs/edition.cjs. Pré-lançamento é anterior ao mesmo
// núcleo: save de beta aberto na release também fotografa antes.
const VERSION_RE =
  /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})(-[0-9A-Za-z.-]+)?$/;
function versionParts(v) {
  const m = typeof v === "string" ? VERSION_RE.exec(v) : null;
  return m
    ? { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: Boolean(m[4]) }
    : { core: [0, 0, 0], pre: false };
}
function compareVersions(a, b) {
  const pa = versionParts(a), pb = versionParts(b);
  for (let i = 0; i < 3; i++) {
    if (pa.core[i] !== pb.core[i]) return pa.core[i] < pb.core[i] ? -1 : 1;
  }
  if (pa.pre !== pb.pre) return pa.pre ? -1 : 1;
  return 0;
}

// Plano de migração de um save existente p/ esta versão do jogo.
// Não executa transformação: declara o que a UI deve fazer e o que
// o desktop garante (snapshot antes, carimbo depois, teto futuro).
function planSaveMigration(summary, meta, current = {}) {
  const supported = current.supportedSchema || SUPPORTED_SCHEMA;
  const appVersion = current.appVersion || null;
  if (!summary) return { action: "ilegivel" };
  const tooNew =
    (summary.schemaVersion !== null && summary.schemaVersion > supported.container) ||
    (summary.gameplayVersion !== null && summary.gameplayVersion > supported.gameplay);
  if (tooNew) {
    return {
      action: "save-mais-novo",
      schemaVersion: summary.schemaVersion,
      gameplayVersion: summary.gameplayVersion,
      supportedSchema: supported,
      detail: "Save de versão mais nova do jogo: não sobrescrever; atualizar o jogo.",
    };
  }
  const olderSchema =
    (summary.schemaVersion !== null && summary.schemaVersion < supported.container) ||
    (summary.gameplayVersion !== null && summary.gameplayVersion < supported.gameplay);
  const olderApp = meta && appVersion && compareVersions(meta.appVersion, appVersion) < 0;
  if (!meta) return { action: "adotar-legado", schemaVersion: summary.schemaVersion };
  if (olderSchema || olderApp) {
    return {
      action: "migrar-com-backup",
      fromSchema: summary.schemaVersion,
      toSchema: supported.container,
      fromAppVersion: typeof meta.appVersion === "string" &&
          VERSION_RE.test(meta.appVersion) ? meta.appVersion : null,
      toAppVersion: appVersion,
      detail: "Snapshot local antes; o jogo migra na leitura e a próxima gravação carimba a versão nova.",
    };
  }
  return { action: "nenhuma", schemaVersion: summary.schemaVersion };
}

function createSaveSync(options) {
  const savesDir = options.savesDir;
  const localDir = options.localDir; // fora da pasta sincronizada
  const appVersion = options.appVersion || null;
  const supportedSchema = options.supportedSchema || SUPPORTED_SCHEMA;
  const maxBackups = options.maxBackups || DEFAULT_MAX_BACKUPS;
  const now = options.now || (() => new Date());
  const store = createSaveStore(savesDir);
  const backupsRoot = path.join(localDir, "backups");

  const ensure = (dir) => fs.mkdirSync(dir, { recursive: true });
  const metaFor = (slot) => path.join(savesDir, `${assertSlot(slot)}.meta.json`);
  const journalFile = path.join(localDir, "journal.json");
  const deviceFile = path.join(localDir, "device.json");

  function deviceId() {
    if (options.deviceId) return options.deviceId;
    try {
      const raw = JSON.parse(fs.readFileSync(deviceFile, "utf8"));
      if (raw && typeof raw.deviceId === "string") return raw.deviceId;
    } catch { /* primeiro uso neste PC */ }
    const id = crypto.randomUUID();
    ensure(localDir);
    atomicWriteFile(deviceFile, JSON.stringify({ deviceId: id }));
    return id;
  }

  function readJournal() {
    try {
      const raw = JSON.parse(fs.readFileSync(journalFile, "utf8"));
      if (isRecord(raw) && isRecord(raw.slots)) return raw;
    } catch { /* sem diário: PC novo ou apagado */ }
    return { version: 1, slots: {} };
  }

  function journalHash(slot) {
    const entry = readJournal().slots[slot];
    return entry && typeof entry.hash === "string" ? entry.hash : null;
  }

  function setJournal(slot, hash) {
    const journal = readJournal();
    journal.slots[slot] = { hash, seenAt: now().toISOString(), appVersion };
    ensure(localDir);
    atomicWriteFile(journalFile, JSON.stringify(journal));
  }

  function readMeta(slot) {
    try {
      const raw = JSON.parse(readBoundedText(metaFor(slot), 64 * 1024));
      if (isRecord(raw) && typeof raw.hash === "string") return raw;
    } catch { /* legado sem sidecar */ }
    return null;
  }

  function writeMeta(slot, text, baseHash) {
    const summary = extractSaveSummary(text);
    const meta = {
      metaVersion: META_VERSION,
      slot,
      hash: hashContent(text),
      baseHash: baseHash || null,
      sizeBytes: Buffer.byteLength(text, "utf8"),
      writtenAt: now().toISOString(),
      deviceId: deviceId(),
      appVersion,
      schemaVersion: summary ? summary.schemaVersion : null,
      gameplayVersion: summary ? summary.gameplayVersion : null,
    };
    ensure(savesDir);
    atomicWriteFile(metaFor(slot), JSON.stringify(meta));
    return meta;
  }

  // Backup local (fora da nuvem) de uma versão válida. Nome carrega
  // hash: mesmo conteúdo nunca duplica. Rotação mantém os mais
  // recentes e nunca apaga o hash do diário (a "minha última").
  function snapshot(slot, text, reason) {
    if (typeof text !== "string" || !extractSaveSummary(text)) return null;
    const hash = hashContent(text);
    const dir = path.join(backupsRoot, assertSlot(slot));
    ensure(dir);
    const existing = listBackups(slot).find((b) => b.hash === hash);
    if (!existing) {
      // Sequência monotônica: relógio pode empatar ou andar p/ trás,
      // a ordem dos backups não pode depender dele.
      const seq = listBackups(slot).reduce((m, b) => Math.max(m, b.seq || 0), 0) + 1;
      const stamp = now().toISOString().replace(/[:.]/g, "-");
      const file = path.join(dir,
        `${String(seq).padStart(6, "0")}-${stamp}-${hash.slice(0, 12)}.json`);
      atomicWriteFile(file, text);
      atomicWriteFile(`${file}.meta.json`, JSON.stringify({
        slot, hash, reason, seq, savedAt: now().toISOString(), appVersion,
      }));
    }
    pruneBackups(slot);
    return hash;
  }

  function listBackups(slot) {
    const dir = path.join(backupsRoot, assertSlot(slot));
    let names = [];
    try { names = fs.readdirSync(dir); } catch { return []; }
    const out = [];
    for (const name of names) {
      if (!name.endsWith(".json") || name.endsWith(".meta.json")) continue;
      const file = path.join(dir, name);
      const text = readBoundedText(file);
      if (text === null) continue; // acima do teto: não é candidato
      const summary = extractSaveSummary(text);
      if (!summary) continue;
      // Sidecar podre não derruba a listagem: JSON válido mas
      // não-objeto ("null") fazia sidecar.savedAt lançar TypeError
      // e listBackups caía inteiro — snapshot do autosave e
      // candidatos do inspect junto — por um lixo local. Campo
      // podre também não vira ordem/rótulo falso: seq só inteiro
      // finito >= 0 (1e999 é Infinity e envenenava a rotação),
      // savedAt/reason só string (2026-12-16).
      let sidecar = {};
      try {
        const parsed = JSON.parse(readBoundedText(`${file}.meta.json`, 64 * 1024));
        if (isRecord(parsed)) sidecar = parsed;
      } catch { /* ok */ }
      out.push({
        hash: hashContent(text),
        file,
        sizeBytes: Buffer.byteLength(text, "utf8"),
        savedAt: typeof sidecar.savedAt === "string" ? sidecar.savedAt : null,
        reason: typeof sidecar.reason === "string" ? sidecar.reason : null,
        seq: Number.isInteger(sidecar.seq) && sidecar.seq >= 0 ? sidecar.seq : 0,
        summary,
      });
    }
    return out.sort((a, b) => (b.seq - a.seq) ||
      String(b.savedAt || "").localeCompare(String(a.savedAt || "")));
  }

  function pruneBackups(slot) {
    const backups = listBackups(slot);
    const keepHash = journalHash(slot);
    backups.slice(maxBackups).forEach((b) => {
      if (b.hash === keepHash) return;
      try { fs.unlinkSync(b.file); } catch { /* já foi */ }
      try { fs.unlinkSync(`${b.file}.meta.json`); } catch { /* já foi */ }
    });
  }

  // Mesmo teto da escrita (readBoundedText): principal/.bak acima
  // dele conta como corrompido, nunca é carregado/parseado inteiro.
  function currentText(slot) {
    const text = readBoundedText(path.join(savesDir, `${assertSlot(slot)}.json`));
    return text !== null && extractSaveSummary(text) ? text : null;
  }

  function backupText(slot) {
    const text = readBoundedText(path.join(savesDir, `${assertSlot(slot)}.json.bak`));
    return text !== null && extractSaveSummary(text) ? text : null;
  }

  function candidate(slot, origin, text, extra = {}) {
    return {
      id: hashContent(text),
      origin, // "atual" | "backup-nuvem" | "backup-local"
      sizeBytes: Buffer.byteLength(text, "utf8"),
      summary: extractSaveSummary(text),
      ...extra,
    };
  }

  // Classifica um slot sem decidir nada sozinho além do seguro.
  // status: vazio | ok | novo-neste-pc | fast-forward | divergente |
  // origem-desconhecida | legado | corrompido | save-mais-novo
  function inspect(slot) {
    assertSlot(slot);
    ensure(savesDir);
    const text = currentText(slot);
    const meta = readMeta(slot);
    const mine = journalHash(slot);
    if (!text) {
      const bak = backupText(slot);
      const local = listBackups(slot);
      if (!bak && local.length === 0) return { slot, status: "vazio", candidates: [] };
      return {
        slot, status: "corrompido", needsChoice: true,
        candidates: [
          ...(bak ? [candidate(slot, "backup-nuvem", bak)] : []),
          ...local.map((b) => ({
            id: b.hash, origin: "backup-local", sizeBytes: b.sizeBytes,
            summary: b.summary, savedAt: b.savedAt, reason: b.reason,
          })),
        ],
      };
    }
    const hash = hashContent(text);
    const summary = extractSaveSummary(text);
    const migration = planSaveMigration(summary, meta, { appVersion, supportedSchema });
    const base = { slot, hash, summary, meta, migration, candidates: [] };
    if (migration.action === "save-mais-novo")
      return { ...base, status: "save-mais-novo", needsChoice: false };
    if (!meta) return { ...base, status: "legado", needsChoice: false };
    if (meta.hash !== hash) {
      // Sync parcial (save sem meta novo) ou edição fora do jogo.
      if (hash === mine) return { ...base, status: "ok", metaStale: true, needsChoice: false };
      return {
        ...base, status: "origem-desconhecida", needsChoice: true,
        candidates: candidatesFor(slot, text, mine),
      };
    }
    if (hash === mine) return { ...base, status: "ok", needsChoice: false };
    if (mine === null) return { ...base, status: "novo-neste-pc", needsChoice: false };
    if (meta.baseHash === mine) return { ...base, status: "fast-forward", needsChoice: false };
    return {
      ...base, status: "divergente", needsChoice: true,
      candidates: candidatesFor(slot, text, mine),
    };
  }

  function candidatesFor(slot, current, mine) {
    const out = [candidate(slot, "atual", current, {
      device: readMeta(slot) && readMeta(slot).deviceId === deviceId() ? "este-pc" : "outro-pc",
      writtenAt: readMeta(slot) ? readMeta(slot).writtenAt : null,
    })];
    const seen = new Set(out.map((c) => c.id));
    const bak = backupText(slot);
    if (bak && !seen.has(hashContent(bak))) {
      out.push(candidate(slot, "backup-nuvem", bak));
      seen.add(hashContent(bak));
    }
    for (const b of listBackups(slot)) {
      if (seen.has(b.hash)) continue;
      out.push({
        id: b.hash, origin: "backup-local", sizeBytes: b.sizeBytes,
        summary: b.summary, savedAt: b.savedAt, reason: b.reason,
        isLastSeenHere: b.hash === mine,
      });
      seen.add(b.hash);
    }
    return out;
  }

  // Aceita o estado seguro (ok/legado/novo/fast-forward): fotografa
  // a versão vista, carimba meta se faltar/estiver velho e atualiza
  // o diário. Divergente/desconhecido/corrompido: não toca em nada.
  function accept(slot) {
    const info = inspect(slot);
    if (info.needsChoice || info.status === "vazio" || info.status === "save-mais-novo")
      return info;
    const text = currentText(slot);
    snapshot(slot, text, `aceito-${info.status}`);
    if (!info.meta || info.metaStale) writeMeta(slot, text, journalHash(slot));
    setJournal(slot, info.hash);
    return { ...info, status: "ok", accepted: info.status };
  }

  // Escolha do jogador: promove o candidato (por hash) a atual.
  // O atual é fotografado antes e vira .bak: resolver nunca apaga.
  // baseHash = hash substituído, p/ o outro PC ver fast-forward.
  function resolve(slot, candidateId) {
    assertSlot(slot);
    const info = inspect(slot);
    const chosen = (info.candidates || []).find((c) => c.id === candidateId);
    if (!chosen) throw new Error("candidato de save não encontrado");
    let text = null;
    if (chosen.origin === "atual") text = currentText(slot);
    else if (chosen.origin === "backup-nuvem") text = backupText(slot);
    else {
      const b = listBackups(slot).find((x) => x.hash === candidateId);
      if (b) text = readBoundedText(b.file);
    }
    if (!text || hashContent(text) !== candidateId)
      throw new Error("candidato de save ilegível");
    const previous = currentText(slot);
    if (previous) snapshot(slot, previous, "pre-resolucao");
    snapshot(slot, text, "resolucao-escolhida");
    store.write(slot, text);
    writeMeta(slot, text, previous ? hashContent(previous) : null);
    setJournal(slot, candidateId);
    return { slot, status: "ok", resolvedWith: candidateId, origin: chosen.origin };
  }

  function write(slot, data) {
    assertSlot(slot);
    const text = typeof data === "string" ? data : JSON.stringify(data);
    const info = inspect(slot);
    if (info.status === "save-mais-novo")
      throw new Error("save de versão mais nova do jogo: gravação recusada p/ não destruir a partida");
    if (info.needsChoice)
      throw new Error(`conflito de save não resolvido (${info.status}): escolher a versão antes de gravar`);
    const previous = currentText(slot);
    if (previous && hashContent(previous) !== hashContent(text))
      snapshot(slot, previous, "pre-gravacao");
    const result = store.write(slot, text);
    // Fotografa também a versão nova: é ela que a nuvem pode
    // sobrescrever antes da próxima abertura neste PC.
    snapshot(slot, text, "gravado-neste-pc");
    writeMeta(slot, text, previous ? hashContent(previous) : null);
    setJournal(slot, hashContent(text));
    return result;
  }

  function read(slot) {
    const info = inspect(slot);
    if (info.status === "vazio") return null;
    if (!info.needsChoice && info.status !== "save-mais-novo") accept(slot);
    return store.read(slot);
  }

  function list() {
    return store.list().map((entry) => {
      const info = inspect(entry.slot);
      return { ...entry, status: info.status, needsChoice: !!info.needsChoice };
    });
  }

  function inspectAll() {
    return store.list().map((entry) => inspect(entry.slot));
  }

  // Apagar slot apaga o sincronizado (save+.bak+meta); backups
  // locais ficam p/ recuperação, até purgeBackups explícito.
  function remove(slot) {
    const removed = store.remove(slot);
    try { fs.unlinkSync(metaFor(slot)); } catch { /* sem meta */ }
    const journal = readJournal();
    delete journal.slots[slot];
    ensure(localDir);
    atomicWriteFile(journalFile, JSON.stringify(journal));
    return removed;
  }

  function purgeBackups(slot) {
    const dir = path.join(backupsRoot, assertSlot(slot));
    fs.rmSync(dir, { recursive: true, force: true });
    return true;
  }

  return {
    store, deviceId, write, read, list, remove,
    inspect, inspectAll, accept, resolve, listBackups, purgeBackups,
  };
}

module.exports = {
  createSaveSync, hashContent, extractSaveSummary,
  compareVersions, planSaveMigration, SUPPORTED_SCHEMA,
};
