"use strict";

// Rodada 28: classificação etária/content descriptors preparados sem
// declarar decisão; questionário de conteúdo honesto p/ o dono.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  CONTENT_SURVEY,
  renderContentSurvey,
  validateContentSurvey,
} = require("../lib/content-survey.cjs");

const readDoc = (name) =>
  fs.readFileSync(path.join(__dirname, "..", "..", "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();

test("preparação válida e nenhuma decisão etária afirmada", () => {
  assert.deepEqual(validateContentSurvey(), []);
  assert.equal(CONTENT_SURVEY.submitted, false);
  assert.equal(CONTENT_SURVEY.ratingDecision, null);
  assert.equal(CONTENT_SURVEY.ratingClaimAllowed, false);
  assert.equal(CONTENT_SURVEY.publishable, false);
  assert.equal(CONTENT_SURVEY.ownerMustAnswerInPortal, true);
  assert.deepEqual(
    CONTENT_SURVEY.sections.map((section) => section.id),
    ["general-content", "mature-content", "generative-ai-content"],
  );
});

test("temas presentes não são escondidos atrás de 'sem combate'", () => {
  const byId = Object.fromEntries(CONTENT_SURVEY.answers.map((a) => [a.id, a]));
  assert.equal(byId["combate-do-jogador"].proposed, "nao");
  for (const id of [
    "violencia-tematica",
    "desastre-e-morte",
    "sacrificio-animal",
    "religiao",
  ]) {
    assert.equal(byId[id].proposed, "sim", id);
  }
  assert.match(byId["desastre-e-morte"].evidencePt, /fora de cena/);
  assert.match(byId["sacrificio-animal"].evidencePt, /sem abate encenado/);
  assert.match(CONTENT_SURVEY.matureDescriptorPt, /mortes fora de cena/);
  assert.match(CONTENT_SURVEY.matureDescriptorEn, /off-screen deaths/);
  assert.doesNotMatch(renderContentSurvey("pt"), /sem violência/i);
  assert.doesNotMatch(renderContentSurvey("en"), /no violence/i);
});

test("ausências e revisões ficam explícitas p/ a build final", () => {
  const byId = Object.fromEntries(CONTENT_SURVEY.answers.map((a) => [a.id, a]));
  for (const id of [
    "sangue-e-gore",
    "sexo-e-nudez",
    "linguagem",
    "alcool-drogas-tabaco",
    "apostas",
    "discriminacao",
    "interacao-online",
  ]) {
    assert.equal(byId[id].proposed, "nao", id);
  }
  for (const id of ["doenca-e-cuidado-animal", "medo-e-tensao", "compras-no-jogo"]) {
    assert.equal(byId[id].proposed, "revisar", id);
  }
  // AZ5: pares não são universais — colônias/hermafroditas declarados.
  assert.match(byId["sexo-e-nudez"].evidencePt, /unidades de planejamento/);
  assert.match(byId["sexo-e-nudez"].evidencePt, /colônias fundadoras e hermafroditas/);
  assert.match(byId["sexo-e-nudez"].evidenceEn, /founding colonies and hermaphrodites/);
  assert.doesNotMatch(byId["sexo-e-nudez"].evidencePt, /pares macho\/fêmea como fato/);
  assert.match(byId["sangue-e-gore"].evidencePt, /inacessível/);
  assert.match(byId["alcool-drogas-tabaco"].evidencePt, /fora da versão 1/);
});

test("IA pré-gerada é inventariada; IA ao vivo não entra escondida", () => {
  const byId = Object.fromEntries(CONTENT_SURVEY.answers.map((a) => [a.id, a]));
  assert.equal(byId["ia-pre-gerada"].proposed, "declarar-e-descrever");
  assert.match(byId["ia-pre-gerada"].evidencePt, /inventariar a build final/);
  assert.equal(byId["ia-ao-vivo"].proposed, "nao");
  assert.match(byId["ia-ao-vivo"].evidencePt, /guardrails/);
});

test("render PT/EN e docs espelham a fonte sem selo inventado", () => {
  for (const lang of ["pt", "en"]) {
    const text = renderContentSurvey(lang);
    assert.doesNotMatch(text, /\b(PEGI|ESRB|USK|ClassInd|IARC)\s*(?:de\s*)?\d/i);
    assert.doesNotMatch(text, /\b(?:rated\s+\d+\+|ages?\s+\d+\+)\b/i);
  }
  assert.match(renderContentSurvey("pt"), /nenhuma decisão de classificação é afirmada/);
  assert.match(renderContentSurvey("en"), /no rating decision is claimed/);

  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Classificação etária e Content Survey \(rodada 28\)/);
  assert.match(steam, /content:survey/);
  assert.match(steam, /nenhuma faixa etária é afirmada/i);
  assert.match(pagina, /Classificação etária e descriptors \(rodada 28\)/);
  for (const block of [
    CONTENT_SURVEY.matureDescriptorPt,
    CONTENT_SURVEY.matureDescriptorEn,
    ...CONTENT_SURVEY.descriptorCandidatesPt,
    ...CONTENT_SURVEY.descriptorCandidatesEn,
  ]) {
    assert.ok(pagina.includes(normalize(block)), `bloco ausente em PAGINA-STEAM: ${block.slice(0, 60)}…`);
  }
  assert.doesNotMatch(pagina, /sem violência;|No violence or combat/);
});
