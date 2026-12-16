"use strict";

// Rodada 31: checklist de submissão da página para revisão da Valve
// sem submeter nada, com tempos de espera só como estimativa.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  STORE_PAGE_SUBMISSION,
  allSubmissionText,
  renderStorePageSubmission,
  validateStorePageSubmission,
} = require("../lib/store-page-submission.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();
const itemsById = Object.fromEntries(
  STORE_PAGE_SUBMISSION.sections.flatMap((s) => s.items.map((i) => [i.id, i])),
);

test("checklist válido, nada submetido e nenhuma promessa", () => {
  assert.deepEqual(validateStorePageSubmission(), []);
  for (const flag of ["submitted", "publishable", "datePromise", "approvalPromise"]) {
    assert.equal(STORE_PAGE_SUBMISSION[flag], false, flag);
  }
  const text = allSubmissionText();
  assert.doesNotMatch(text, /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d/);
  assert.match(text, /ação do dono no portal/);
});

test("tempos de espera são estimativa sem garantia, com folga planejada", () => {
  const waits = Object.fromEntries(
    STORE_PAGE_SUBMISSION.waitEstimates.map((w) => [w.id, w]),
  );
  for (const wait of STORE_PAGE_SUBMISSION.waitEstimates) {
    assert.equal(wait.guarantee, false, wait.id);
  }
  assert.match(waits["revisao-pagina"].estimatePt, /3–5 dias úteis/);
  assert.match(waits["revisao-pagina"].planningPt, /ao menos 7 dias úteis antes/);
  assert.match(waits["correcao-reenvio"].planningPt, /ciclo extra/);
  assert.match(waits["em-breve-minimo"].estimatePt, /2 semanas/);
  assert.match(waits["revisao-build"].estimatePt, /sem número assumido/);
  assert.ok(
    STORE_PAGE_SUBMISSION.principles.some((p) =>
      p.includes("estimativa para planejar folga, nunca garantia"),
    ),
  );
});

test("ordem página antes da build e envio é do dono com folga", () => {
  assert.ok(
    STORE_PAGE_SUBMISSION.principles.some((p) =>
      p.includes("Revisão da página vem antes da revisão da build"),
    ),
  );
  assert.equal(itemsById["enviar-com-folga"].owner, "dono");
  assert.equal(itemsById["enviar-com-folga"].gate, true);
  assert.match(itemsById["enviar-com-folga"].textPt, /7 dias úteis/);
  assert.match(itemsById["pagina-antes-build"].textPt, /depois da página aprovada/);
  assert.match(itemsById["responder-retorno"].textPt, /não anunciar prazo novo/);
});

test("afirmações e mídia só com prova; conformidade sem faixa afirmada", () => {
  assert.match(itemsById["screenshots-reais"].textPt, /conceito não entra como screenshot/);
  assert.match(itemsById["screenshots-reais"].textPt, /blocagem não é apresentada como modelo final/);
  // Animais atuais temporários: mídia da página não anuncia arte final.
  assert.equal(STORE_PAGE_SUBMISSION.animalsTemporary, true);
  assert.equal(STORE_PAGE_SUBMISSION.finalArtClaimAllowed, false);
  assert.match(itemsById["screenshots-reais"].textPt, /animais atuais são temporários/);
  assert.match(itemsById["screenshots-reais"].textPt, /sem anunciar a modelagem atual como arte final/);
  assert.match(itemsById["trailer-real"].textPt, /animais atuais são temporários/);
  assert.match(itemsById["deck-sem-verificado"].textPt, /sem prometer "Verificado"/);
  assert.match(itemsById["idiomas-declarados"].textPt, /EN é parcial/);
  assert.match(itemsById["requisitos-medidos"].textPt, /provisório declarado não vai para a loja/);
  assert.match(itemsById["content-survey"].textPt, /nenhuma faixa etária afirmada/);
  assert.match(itemsById["ia-pregerada"].textPt, /IA ao vivo ausente/);
  assert.match(itemsById["privacidade-url"].evidencePt, /rascunho .* não basta/);
  assert.ok(STORE_PAGE_SUBMISSION.knownBlockersPt.length >= 5);
});

test("render PT/EN e docs espelham checklist e estimativas", () => {
  assert.match(renderStorePageSubmission("pt"), /nada submetido, tempos de espera são estimativa, nunca garantia/);
  assert.match(renderStorePageSubmission("en"), /nothing submitted, wait times are estimates, never guarantees/);
  assert.match(renderStorePageSubmission("pt"), /- \[ \] GATE \[dono\] Enviar para revisão com folga/);
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Checklist de submissão da página p\/ revisão \(rodada 31\)/);
  assert.match(steam, /page:submission-checklist/);
  assert.match(steam, /3–5 dias úteis/);
  assert.match(pagina, /Submissão da página para revisão \(rodada 31\)/);
  assert.match(pagina, /estimativa, nunca garantia/);
});
