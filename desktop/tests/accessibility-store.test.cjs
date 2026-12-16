"use strict";

// Rodada 34: acessibilidade declarada na loja a partir do que
// existe, sem selo inventado.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  ACCESSIBILITY_STORE,
  allAccessibilityStoreText,
  renderAccessibilityStore,
  validateAccessibilityStore,
} = require("../lib/accessibility-store.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();
const byId = Object.fromEntries(
  ACCESSIBILITY_STORE.features.map((f) => [f.id, f]),
);

test("declaração válida, sem página nem selo inventado", () => {
  assert.deepEqual(validateAccessibilityStore(), []);
  for (const flag of [
    "pageLive",
    "publishable",
    "accessibilityBadgeClaim",
    "deckVerifiedClaim",
    "fullControllerClaim",
    "screenReaderClaim",
    "colorblindModeClaim",
    "dialogueSubtitlesClaim",
  ]) {
    assert.equal(ACCESSIBILITY_STORE[flag], false, flag);
  }
  const text = allAccessibilityStoreText();
  assert.doesNotMatch(
    text,
    /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/,
  );
  assert.doesNotMatch(text, /\bship\b/i);
});

test("candidato só com recurso existente e limitação junto", () => {
  for (const feature of ACCESSIBILITY_STORE.features) {
    assert.ok(feature.evidencePt, feature.id);
    assert.ok(feature.limitationPt, feature.id);
    if (feature.state === "candidato-com-ressalva") {
      assert.ok(feature.wordingPt && feature.wordingEn, feature.id);
    } else {
      assert.equal(feature.wordingPt, "", feature.id);
      assert.equal(feature.wordingEn, "", feature.id);
    }
  }
  assert.match(byId["escala-fonte-interface"].limitationPt, /cena 3D/);
  assert.match(byId["legendas-som-essencial"].limitationPt, /não é legenda de diálogo/);
  assert.match(byId["volumes-por-canal"].limitationPt, /lira diegética rara e chamadas curtas procedurais existem/);
  assert.match(byId["volumes-por-canal"].limitationPt, /sem prova audível em hardware/);
  assert.doesNotMatch(byId["volumes-por-canal"].limitationPt, /ainda não têm som/);
  assert.match(byId["controle-parcial"].limitationPt, /nunca declarar controle completo/);
  // Parcial é por falta de prova em hardware, não por ação sem
  // consumo: atalhos de painel/categoria já estão ligados.
  assert.match(byId["controle-parcial"].limitationPt, /sem prova em hardware/);
  assert.doesNotMatch(byId["controle-parcial"].limitationPt, /nem toda ação/);
  assert.match(byId["modo-historia-padrao"].evidencePt, /sem derrota por prazo|não derrota por prazo/);
});

test("não declarar leitor de tela, daltonismo, diálogo nem selo Deck", () => {
  for (const id of [
    "leitor-de-tela-completo",
    "modo-daltonismo",
    "legendas-de-dialogo",
    "controle-completo-deck-verificado",
  ]) {
    assert.equal(byId[id].state, "nao-declarar", id);
  }
  assert.match(byId["leitor-de-tela-completo"].limitationPt, /não declarar suporte/);
  assert.match(byId["modo-daltonismo"].limitationPt, /não existe paleta alternativa/);
  assert.match(byId["controle-completo-deck-verificado"].limitationPt, /decisão da Valve/);
});

test("texto candidato PT/EN com ressalvas e sem promessa de selo", () => {
  const { pt, en } = ACCESSIBILITY_STORE.candidateWording;
  assert.match(pt, /85% a 130%/);
  assert.match(pt, /legendas de som essencial/);
  assert.match(pt, /suporte a controle é parcial/);
  assert.match(pt, /interface, não para a cena 3D/);
  assert.match(pt, /não há dublagem, música de fundo, leitor de tela completo nem modo daltonismo/);
  assert.match(en, /essential sound captions/);
  assert.match(en, /controller support is partial/);
  assert.match(en, /interface, not the 3D scene/);
  assert.doesNotMatch(`${pt}\n${en}`, /totalmente acessível|fully accessible|controle completo|steam deck verificado|steam deck verified/i);
});

test("render PT/EN e docs espelham a declaração", () => {
  assert.match(
    renderAccessibilityStore("pt"),
    /página fora do ar, nenhum selo inventado, controle apenas parcial/,
  );
  assert.match(
    renderAccessibilityStore("en"),
    /page not live, no badge invented, partial controller support only/,
  );
  assert.match(renderAccessibilityStore("pt"), /## Não declarar/);
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Acessibilidade declarada na loja \(rodada 34\)/);
  assert.match(steam, /accessibility:store/);
  assert.match(steam, /nenhum selo inventado/);
  assert.match(steam, /legendas de som essencial/);
  assert.doesNotMatch(steam, /jogo sem áudio\/voz hoje \(conferido: nenhum AudioContext\)/);
  assert.match(pagina, /Acessibilidade declarada sem selo inventado \(rodada 34\)/);
  assert.match(pagina, /controle apenas parcial/);
});
