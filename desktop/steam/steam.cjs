// Ponte Steamworks opcional e tolerante a falha.
// Sem steamworks.js instalado, sem STEAM_APP_ID ou fora da Steam: tudo vira no-op
// e o jogo roda igual (dev, demo web empacotada, build de teste).
// Saves NÃO vão para localStorage: arquivo em userData/saves (Steam Cloud
// sincroniza a pasta via Auto-Cloud configurado no Steamworks, sem código).
const path = require("node:path");
const { createSaveSync } = require("../lib/save-sync.cjs");

const { ACHIEVEMENT_IDS, STAT_IDS } = require("./achievements.cjs");

let client = null;

// STEAM_APP_ID declarado tem de ser o inteiro decimal canônico do app
// (AppId_t é uint32): Number(...) direto aceitava "480.9"/"-5"/"0x1e0"/
// "1e3" e tentava inicializar app errado, e "abc" virava NaN com o
// motivo mentiroso "não definido". Ausente/vazio segue no-op honesto;
// declarado inválido é motivo próprio e nem carrega o binding.
function parseSteamAppId(env = process.env) {
  const raw = env ? env.STEAM_APP_ID : undefined;
  if (raw === undefined || String(raw).trim() === "")
    return { appId: null, reason: "STEAM_APP_ID não definido" };
  const text = String(raw).trim();
  const appId = /^[1-9][0-9]*$/.test(text) ? Number(text) : NaN;
  if (!Number.isInteger(appId) || appId > 4294967295)
    return { appId: null, reason: `STEAM_APP_ID inválido: ${text}` };
  return { appId, reason: null };
}

function initSteam(app, env = process.env,
    loadSteamworks = () => require("steamworks.js")) {
  const { appId, reason } = parseSteamAppId(env);
  if (!appId) {
    client = null;
    return { active: false, reason };
  }
  let steamworks;
  try {
    steamworks = loadSteamworks();
  } catch {
    client = null;
    return { active: false, reason: "steamworks.js não instalado" };
  }
  if (!steamworks || typeof steamworks.init !== "function") {
    client = null;
    return { active: false, reason: "steamworks.js sem init" };
  }
  let candidate;
  try {
    candidate = steamworks.init(appId);
  } catch (error) {
    client = null;
    return { active: false, reason: String(error && error.message || error) };
  }
  // Init que devolve null/false/string sem lançar não inicializou
  // nada: active:true com cliente podre mentia no log/status (e a
  // ponte ISteamInput sondava superfície inexistente). Só objeto de
  // verdade é cliente; a superfície (achievement/stats/input) segue
  // sondada por quem consome, sem presumir método.
  if (!candidate || typeof candidate !== "object" ||
      Array.isArray(candidate)) {
    client = null;
    return { active: false,
      reason: "steamworks.js init não devolveu cliente" };
  }
  client = candidate;
  // Overlay é acessório: falhar ao ligar não descarta um cliente que
  // inicializou — conquista/stat/input seguem possíveis sem overlay.
  let overlay = null; // binding sem a função: não tentado, não fingido
  if (typeof steamworks.electronEnableSteamOverlay === "function") {
    try {
      steamworks.electronEnableSteamOverlay();
      overlay = true;
    } catch {
      overlay = false;
    }
  }
  return { active: true, appId, overlay };
}

function unlockAchievement(name) {
  if (!ACHIEVEMENT_IDS.has(name)) return false; // ID fora da definição: erro de ligação, não desbloqueia
  if (!client) return false;
  try {
    // O binding devolve boolean: false é recusa da Steam (nome fora
    // do portal ou stats ainda não recebidos), não desbloqueio.
    // Só true de verdade é aceite; retorno podre não vira sucesso.
    return client.achievement.activate(name) === true;
  } catch {
    return false;
  }
}

// Saves: lib/save-sync.cjs sobre o store atômico (lib/saves.cjs).
// <userData>/saves é o alvo do Auto-Cloud; <userData>/save-local
// (diário + backups) fica FORA da sincronização de propósito — é a
// rede de segurança contra sobrescrita em conflito (docs/STEAM.md).
let sync = null;
function saveSync(app) {
  if (!sync) {
    const userData = app.getPath("userData");
    let appVersion = null;
    try { appVersion = require("../package.json").version; } catch { /* segue */ }
    sync = createSaveSync({
      savesDir: path.join(userData, "saves"),
      localDir: path.join(userData, "save-local"),
      appVersion,
    });
  }
  return sync;
}

// Sem coerção de slot/candidato: String(["slot1"]) é "slot1" e
// String(null) é "null" — valor podre do renderer gravava/apagava
// save real e criava slot "null", furando o assertSlot da lib, que
// exige string de verdade (provado 2026-12-16). Repassa como veio;
// quem valida tipo é a lib, mesma régua do input:set-binding.
function writeSave(app, slot, json) { return saveSync(app).write(slot, json); }
function readSave(app, slot) { return saveSync(app).read(slot); }
function listSaves(app) { return saveSync(app).list(); }
function deleteSave(app, slot) { return saveSync(app).remove(slot); }
// Conflito local × nuvem: inspect devolve status/candidatos por
// slot; resolve promove o hash escolhido sem apagar os outros.
function inspectSaves(app) { return saveSync(app).inspectAll(); }
function resolveSave(app, slot, candidateId) {
  return saveSync(app).resolve(slot, candidateId);
}
function listSaveBackups(app, slot) {
  return saveSync(app).listBackups(slot)
    .map(({ file, ...rest }) => rest); // caminho local não vai p/ UI
}

function setStat(name, value) {
  // Valor podre não vira número: Number(true)/Number([7])/
  // Number("5") gravariam stat errada na Steam. Só número finito.
  if (!STAT_IDS.has(name) || !client) return false;
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  try {
    if (client.stats && typeof client.stats.setInt === "function" &&
        typeof client.stats.store === "function") {
      // setInt só muda o valor local; sem store() a stat nunca é
      // enviada à Steam. Os dois devolvem boolean e só true de
      // verdade é aceite — recusa não vira stat gravada.
      if (client.stats.setInt(name, Math.trunc(value)) !== true)
        return false;
      return client.stats.store() === true;
    }
  } catch { /* no-op fora da Steam */ }
  return false;
}

// Cliente steamworks.js já inicializado (ou null). Quem consome
// (ponte ISteamInput) sonda a superfície; não presumir métodos.
function getClient() { return client; }

module.exports = {
  parseSteamAppId, initSteam, getClient, unlockAchievement, setStat,
  writeSave, readSave, listSaves, deleteSave,
  inspectSaves, resolveSave, listSaveBackups,
};
