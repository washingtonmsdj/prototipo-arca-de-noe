"use strict";

// Rodada 27: página da demo e preparo do Next Fest sem data prometida,
// com os limites da demo declarados e coerentes com DEMO_LIMITS.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  DEMO_PAGE,
  pageText,
  renderDemoPage,
  renderNextFestPlan,
  validateDemoPage,
} = require("../lib/demo-page.cjs");
const { DEMO_LIMITS } = require("../lib/edition.cjs");

const readDoc = (name) =>
  fs.readFileSync(path.join(__dirname, "..", "..", "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();

test("página da demo válida: limites, glossário e nenhuma promessa", () => {
  assert.deepEqual(validateDemoPage(), []);
  assert.equal(DEMO_PAGE.publishable, false);
  // Animais atuais temporários: mídia da demo não anuncia arte final.
  assert.equal(DEMO_PAGE.animalsTemporary, true);
  assert.equal(DEMO_PAGE.finalArtClaimAllowed, false);
  const material = DEMO_PAGE.nextFest.steps.find((s) => s.id === "material-demo");
  assert.match(material.title, /animais atuais são temporários/);
  assert.match(material.title, /sem anunciar a modelagem atual como arte final/);
  assert.equal(DEMO_PAGE.datePromise, false);
  assert.equal(DEMO_PAGE.nextFest.editionChosen, false);
  assert.equal(DEMO_PAGE.nextFest.datePromise, false);
  assert.ok(DEMO_PAGE.pt.shortDescription.length <= 300);
  assert.ok(DEMO_PAGE.en.shortDescription.length <= 300);
});

test("limites publicados derivam de DEMO_LIMITS, sem afrouxar o corte", () => {
  assert.equal(DEMO_PAGE.limits.maxDeck, DEMO_LIMITS.maxDeck);
  assert.equal(DEMO_PAGE.limits.construction, DEMO_LIMITS.construction);
  assert.equal(DEMO_PAGE.limits.embarkation, DEMO_LIMITS.embarkation);
  assert.equal(DEMO_PAGE.limits.floodPhase, false);
  assert.equal(DEMO_PAGE.limits.achievements, false);
  assert.equal(DEMO_PAGE.limits.stats, false);
  assert.equal(DEMO_PAGE.limits.cloudSaves, false);
  assert.equal(DEMO_PAGE.limits.saveSlots, 1);
  assert.equal(DEMO_PAGE.limits.separateSaveNamespace, true);

  const pt = pageText(DEMO_PAGE.pt);
  assert.match(pt, /Somente o pavimento inferior/);
  assert.match(pt, /162 grupos/);
  assert.match(pt, /ano dentro da arca não estão nesta demo/);
  assert.match(pt, /Sem conquistas, estatísticas ou salvamento na nuvem/);
  assert.match(pt, /não é lido pelo jogo completo/);

  const en = pageText(DEMO_PAGE.en);
  assert.match(en, /Only the lower deck/);
  assert.match(en, /162 groups/);
  assert.match(en, /year inside the ark are not in this demo/);
  assert.match(en, /No achievements, statistics or cloud saves/);
  assert.match(en, /not read by the full game/);
});

test("Next Fest: participação única, registro pelo app base e prazos relativos", () => {
  const steps = Object.fromEntries(DEMO_PAGE.nextFest.steps.map((s) => [s.id, s]));
  assert.match(steps["escolher-edicao"].title, /participação é única/);
  assert.match(steps["escolher-edicao"].title, /depois do fim do festival/);
  assert.match(steps["registrar-app-base"].title, /pelo app base, não pelo app da demo/);
  assert.match(steps["revisao-demo"].title, /prazos relativos/);
  assert.match(steps["revisao-demo"].title, /confirmar no portal/);
  assert.ok(DEMO_PAGE.nextFest.steps.filter((s) => s.gate).length >= 5);

  const plan = renderNextFestPlan("pt");
  assert.match(plan, /nenhuma edição escolhida/);
  assert.match(plan, /nenhuma data prometida/);
  assert.match(plan, /Somente após o registro confirmado/);
  assert.doesNotMatch(plan, /\b20\d\d\b|https?:\/\/|App ID\s*\d/);
});

test("render PT/EN declara gate e não inventa data, preço, URL ou App ID", () => {
  for (const lang of ["pt", "en"]) {
    const text = renderDemoPage(lang) + renderNextFestPlan(lang);
    assert.doesNotMatch(text, /\b20\d\d\b/);
    assert.doesNotMatch(text, /(R\$|US\$|\$|€)\s?\d/);
    assert.doesNotMatch(text, /https?:\/\/|www\./i);
    assert.doesNotMatch(text, /App ID\s*\d/i);
  }
  assert.match(renderDemoPage("pt"), /ainda não publicar/);
  assert.match(renderDemoPage("en"), /do not publish yet/);
  assert.match(renderDemoPage("pt"), /corte de conteúdo jogável/);
});

test("docs espelham a fonte da demo/Next Fest sem declarar publicação", () => {
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  const steam = normalize(readDoc("STEAM.md"));

  for (const block of [
    DEMO_PAGE.pt.shortDescription,
    ...DEMO_PAGE.pt.about,
    ...DEMO_PAGE.pt.includes,
    ...DEMO_PAGE.pt.limits,
    DEMO_PAGE.pt.wishlistCta,
    DEMO_PAGE.en.shortDescription,
    ...DEMO_PAGE.en.about,
    ...DEMO_PAGE.en.includes,
    ...DEMO_PAGE.en.limits,
    DEMO_PAGE.en.wishlistCta,
    DEMO_PAGE.nextFest.announcementPt,
    DEMO_PAGE.nextFest.announcementEn,
  ]) {
    assert.ok(pagina.includes(normalize(block)), `bloco ausente em PAGINA-STEAM: ${block.slice(0, 60)}…`);
  }

  assert.match(pagina, /rodada 27/);
  assert.match(pagina, /nenhuma data é prometida/i);
  assert.match(steam, /Página da demo e Next Fest \(rodada 27\)/);
  assert.match(steam, /demo:page/);
  assert.match(steam, /nenhuma edição escolhida/i);
});
