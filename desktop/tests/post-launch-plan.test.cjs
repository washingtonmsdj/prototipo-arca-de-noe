"use strict";

// Rodada 30: pós-lançamento/suporte sem promessa de conteúdo e
// política de save compatível derivada do mecanismo de save-sync.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  POST_LAUNCH_PLAN,
  renderPostLaunchPlan,
  validatePostLaunchPlan,
} = require("../lib/post-launch-plan.cjs");
const { SUPPORTED_SCHEMA } = require("../lib/save-sync.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();

test("plano válido e sem nenhuma promessa pública", () => {
  assert.deepEqual(validatePostLaunchPlan(), []);
  for (const flag of [
    "contentPromise",
    "dlcPromise",
    "datePromise",
    "cadencePromise",
    "supportSlaPromise",
    "pricePromise",
  ]) {
    assert.equal(POST_LAUNCH_PLAN[flag], false, flag);
  }
  assert.match(POST_LAUNCH_PLAN.candidatePublicPt, /Não prometemos conteúdo novo, DLC ou datas/);
  assert.match(POST_LAUNCH_PLAN.candidatePublicEn, /We do not promise new content, DLC or dates/);
});

test("atualizações passam pela beta e conteúdo novo é decisão futura", () => {
  const byId = Object.fromEntries(POST_LAUNCH_PLAN.updateTypes.map((u) => [u.id, u]));
  assert.deepEqual(Object.keys(byId), [
    "hotfix",
    "patch-correcoes",
    "manutencao",
    "conteudo-novo",
    "demo",
  ]);
  assert.match(byId.hotfix.gatePt, /beta/);
  assert.match(byId.hotfix.gatePt, /save da versão anterior abrindo/);
  assert.match(byId["conteudo-novo"].triggerPt, /não é compromisso assumido na venda/);
  assert.match(byId.demo.gatePt, /aviso prévio/);
  assert.ok(POST_LAUNCH_PLAN.principles.some((p) => p.includes("Nada estreia direto no default")));
});

test("suporte: intake, severidades, privacidade e cadência sem SLA", () => {
  assert.deepEqual(
    POST_LAUNCH_PLAN.support.severities.map((s) => s.id),
    ["P0", "P1", "P2", "P3"],
  );
  assert.match(POST_LAUNCH_PLAN.support.intakePt.join("\n"), /versão\/canal do título da janela/);
  assert.match(POST_LAUNCH_PLAN.support.intakePt.join("\n"), /log apenas manual e voluntário/);
  assert.match(POST_LAUNCH_PLAN.support.privacyPt, /Nunca pedir senha/);
  assert.match(POST_LAUNCH_PLAN.support.privacyPt, /consentimento explícito/);
  assert.match(POST_LAUNCH_PLAN.support.cadencePt.join("\n"), /não SLA anunciado/);
});

test("política de save deriva de save-sync e não promete importação da demo", () => {
  assert.deepEqual(POST_LAUNCH_PLAN.savePolicy.supportedSchema, SUPPORTED_SCHEMA);
  const rules = POST_LAUNCH_PLAN.savePolicy.rulesPt.join("\n");
  assert.match(rules, /snapshot local pré-migração/);
  assert.match(rules, /teto anti-downgrade/);
  assert.match(rules, /escolha do jogador sem apagar candidatos/);
  assert.match(rules, /fixture de save antigo/);
  assert.match(rules, /save da demo não é lido pelo jogo completo/);
  assert.match(rules, /aviso público antes da atualização/);
  assert.ok(
    POST_LAUNCH_PLAN.savePolicy.releaseGatePt.some((g) =>
      g.includes("save da versão pública anterior abre"),
    ),
  );
});

test("render PT/EN e docs espelham plano e texto candidato", () => {
  assert.match(renderPostLaunchPlan("pt"), /sem promessa de conteúdo\/DLC\/data\/cadência\/SLA/);
  assert.match(renderPostLaunchPlan("en"), /no content\/DLC\/date\/cadence\/SLA promise/);
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Atualização pós-lançamento, suporte e save \(rodada 30\)/);
  assert.match(steam, /post-launch:plan/);
  assert.match(pagina, /Atualizações, suporte e saves \(rodada 30\)/);
  for (const block of [
    POST_LAUNCH_PLAN.candidatePublicPt,
    POST_LAUNCH_PLAN.candidatePublicEn,
  ]) {
    assert.ok(pagina.includes(normalize(block)), `bloco ausente em PAGINA-STEAM: ${block.slice(0, 60)}…`);
  }
});
