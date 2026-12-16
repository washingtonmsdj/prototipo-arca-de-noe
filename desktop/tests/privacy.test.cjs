// Rodada 10: privacidade — inventário, telemetria desligada por
// padrão e política PT/EN sem dado inventado. Node puro.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  DATA_INVENTORY, TELEMETRY_CONSENT_VERSION,
  resolveTelemetryConsent, sanitizeTelemetryEvent,
} = require("../lib/privacy.cjs");

test("inventário cobre saves, conquistas, logs, config, entrada e conta", () => {
  const ids = DATA_INVENTORY.map((d) => d.id);
  for (const id of ["saves", "conquistas-estatisticas", "logs-diagnostico",
    "configuracoes-janela", "perfil-local-ui", "entrada-controle", "conta-steam"])
    assert.ok(ids.includes(id), id);
  for (const d of DATA_INVENTORY) {
    assert.ok(d.detalhe.length > 40, d.id);
    assert.ok(["local", "steam", "local+steam-cloud"].includes(d.onde), d.id);
  }
  // Nada sai automático: ou nunca, ou só via Steam, ou só manual.
  for (const d of DATA_INVENTORY)
    assert.ok(["nunca", "so-via-steam", "nunca-automatico"].includes(d.saiDaMaquina), d.id);
});

test("telemetria desligada por padrão: ausência, corrupção e versão antiga", () => {
  for (const stored of [undefined, null, {}, "sim", { optIn: false },
    { optIn: true }, { optIn: true, version: TELEMETRY_CONSENT_VERSION + 1 },
    { optIn: "true", version: TELEMETRY_CONSENT_VERSION }])
    assert.equal(resolveTelemetryConsent(stored).enabled, false, JSON.stringify(stored));
  assert.equal(resolveTelemetryConsent(
    { optIn: true, version: TELEMETRY_CONSENT_VERSION }).enabled, true);
});

test("evento futuro: allowlist descarta identificador e texto livre", () => {
  const clean = sanitizeTelemetryEvent({
    event: "beat-concluido", beat: 10, fpsBucket: "30-60",
    steamId: "76561198000000000", ip: "203.0.113.7",
    slotName: "save do joao", email: "a@b.com", freeText: "oi",
  });
  assert.deepEqual(clean, { event: "beat-concluido", beat: 10, fpsBucket: "30-60" });
  assert.equal(sanitizeTelemetryEvent({ beat: 1 }), null);
  assert.equal(sanitizeTelemetryEvent(null), null);
});

test("módulo de privacidade não tem transporte nem endpoint", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "lib", "privacy.cjs"), "utf8");
  assert.doesNotMatch(src, /https?:\/\/|fetch\(|require\("node:https?"\)/);
});

test("política PT/EN: rascunho honesto, TODOs e promessas centrais", () => {
  const pt = fs.readFileSync(
    path.join(__dirname, "..", "privacy", "PRIVACIDADE-pt-BR.md"), "utf8");
  const en = fs.readFileSync(
    path.join(__dirname, "..", "privacy", "PRIVACY-en.md"), "utf8");
  for (const doc of [pt, en]) {
    assert.match(doc, /TODO/); // responsável/contato não inventados
    assert.doesNotMatch(doc, /[\w.+-]+@[\w-]+\.[\w.]+/); // sem e-mail inventado
  }
  assert.match(pt, /não coleta dados por padrão/);
  assert.match(pt, /desligada por padrão/);
  assert.match(en, /collects no data by default/);
  assert.match(en, /off by default/);
});
