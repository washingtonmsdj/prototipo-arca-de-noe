"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  CATEGORIES,
  DECK_CHECKLIST,
  deckChecklistSummary,
} = require("../lib/deck-checklist.cjs");

test("checklist cobre texto, controle, pausa e suspensão", () => {
  const summary = deckChecklistSummary();
  for (const category of ["texto", "controle", "pausa", "suspensao"]) {
    assert.ok(summary.byCategory[category] >= 2, category);
  }
  assert.equal(summary.total, DECK_CHECKLIST.length);
  const ids = DECK_CHECKLIST.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, "ids únicos");
  for (const item of DECK_CHECKLIST) {
    assert.ok(CATEGORIES.includes(item.category), item.id);
    assert.ok(item.evidence.length > 10, item.id);
    assert.ok(item.missing.length > 10, item.id);
  }
});

test("status/categoria herdados do protótipo ou coagidos são inválidos", () => {
  // "constructor" in {} é true por herança: passava e sumia da
  // contagem (ou virava "function Object()...1"); ["parcial"]
  // coagia p/ a chave certa. Só o declarado conta.
  for (const status of ["constructor", "toString", "__proto__", ["parcial"], null]) {
    assert.throws(
      () => deckChecklistSummary([{ id: "x", status, category: "controle" }]),
      /status inválido/, String(status));
  }
  for (const category of ["constructor", "__proto__", ["controle"], null]) {
    assert.throws(
      () => deckChecklistSummary([{ id: "x", status: "parcial", category }]),
      /categoria inválida/, String(category));
  }
  const ok = deckChecklistSummary([{ id: "x", status: "parcial", category: "controle" }]);
  assert.equal(ok.byStatus.parcial, 1);
  assert.equal(ok.byCategory.controle, 1);
});

test("nunca autoriza declarar Verified e mantém bloqueadores nomeados", () => {
  const summary = deckChecklistSummary();
  assert.equal(summary.verifiedClaimAllowed, false);
  assert.match(summary.storeClaim, /parcial/);
  assert.match(summary.storeClaim, /não testado/);
  // Rodada 24: guarda de pausa ligada na ArcaPage (blur/ocultar/
  // desconectar pausam com aviso, testes da frente 6) — nenhum
  // bloqueador restante; tudo que falta é prova em hardware.
  assert.deepEqual(summary.blockers, []);
  const foco = DECK_CHECKLIST.find((i) => i.id === "pausa-perda-foco");
  assert.equal(foco.status, "parcial");
  assert.match(foco.evidence, /pauseGuard/);
  assert.match(foco.missing, /Deck/);
  for (const id of ["controle-sensibilidade", "controle-remapeamento"]) {
    const item = DECK_CHECKLIST.find((i) => i.id === id);
    assert.equal(item.status, "parcial", id);
  }
  // Áudio procedural já existe: checklist não pode dizer o contrário,
  // mas prova audível/suspensão continua pendente de hardware.
  const audio = DECK_CHECKLIST.find((i) => i.id === "suspensao-audio");
  assert.equal(audio.status, "parcial");
  assert.match(audio.evidence, /audioEngine/);
  assert.doesNotMatch(audio.evidence + audio.missing, /sem sistema de áudio/);
  assert.match(audio.missing, /hardware/);
  // Nada de hardware é declarado provado sem Deck.
  for (const item of DECK_CHECKLIST) {
    if (/Deck|Proton|controle real/.test(item.missing)) {
      assert.notEqual(item.status, "provado-local", item.id);
    }
  }
});

test("FPS/visual no Deck identificam a build e animais são temporários", () => {
  const summary = deckChecklistSummary();
  // Decisão do dono (2026-12-16): animais atuais temporários; prova
  // visual/FPS no Deck nunca aprova arte final.
  assert.equal(summary.animalsTemporary, true);
  assert.equal(summary.finalArtClaimAllowed, false);
  const proton = DECK_CHECKLIST.find((i) => i.id === "compat-proton");
  assert.equal(proton.status, "pendente-hardware");
  assert.match(proton.missing, /identificar a build/);
  assert.match(proton.missing, /QA_BUILD_SEM_ENXUGAR=1/);
  assert.match(proton.missing, /npm run build/);
  assert.match(proton.missing, /smoke de produção/);
  assert.match(proton.missing, /temporários/);
  const contraste = DECK_CHECKLIST.find((i) => i.id === "texto-contraste");
  assert.match(contraste.missing, /temporários/);
  assert.match(contraste.missing, /arte final/);
});

test("docs da lane não declaram Verified nem sensibilidade ligada", () => {
  const root = path.join(__dirname, "..", "..");
  const steam = fs.readFileSync(path.join(root, "docs", "STEAM.md"), "utf8");
  const pagina = fs.readFileSync(path.join(root, "docs", "PAGINA-STEAM.md"), "utf8");
  for (const doc of [steam, pagina]) {
    assert.doesNotMatch(doc, /Deck Verified|Verificado no Deck|Steam Deck Verified/);
  }
  assert.match(steam, /deck-checklist\.cjs/);
  assert.doesNotMatch(pagina, /ainda não chegam ao jogador/);
  assert.doesNotMatch(steam, /ainda sem chegar ao jogador \(bloqueadores/);
  // Vigia AO1/AO2: abertura de controles e UI de save sem contradição.
  assert.doesNotMatch(steam, /Hoje o jogo é WASD\+mouse\./);
  assert.doesNotMatch(steam, /Falta a UI da escolha/);
  assert.match(steam, /SaveChoicePanel/);
});
