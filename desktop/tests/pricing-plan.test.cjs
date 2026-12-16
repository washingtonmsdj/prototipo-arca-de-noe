"use strict";

// Rodada 36: preço e desconto como decisão do dono preparada sem
// valor inventado, regiões/moedas declaradas.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  PRICING_PLAN,
  allPricingPlanText,
  renderPricingPlan,
  validatePricingPlan,
} = require("../lib/pricing-plan.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();
const byId = Object.fromEntries(PRICING_PLAN.decisionFactors.map((f) => [f.id, f]));

test("folha válida, sem preço, desconto ou data inventados", () => {
  assert.deepEqual(validatePricingPlan(), []);
  for (const flag of [
    "pageLive",
    "publishable",
    "priceDecided",
    "basePriceSet",
    "regionalPricesSet",
    "launchDiscountDecided",
    "launchDiscountSet",
    "discountPromise",
    "datePromise",
    "freeToPlayClaim",
    "dlcOrMicrotransactionClaim",
  ]) {
    assert.equal(PRICING_PLAN[flag], false, flag);
  }
  const text = allPricingPlanText();
  assert.doesNotMatch(
    text,
    /R\$\s?\d|US\$\s?\d|\$\s?\d|€\s?\d|£\s?\d|\b\d+(?:[.,]\d+)?\s?(?:USD|BRL|EUR|GBP|JPY)\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/,
  );
  assert.doesNotMatch(text, /\bship\b/i);
  for (const field of PRICING_PLAN.ownerWorksheet) {
    assert.equal(field.blank, "____", field.id);
  }
});

test("moedas e grupos regionais declarados por inteiro", () => {
  assert.equal(PRICING_PLAN.currencies.length, 37);
  assert.equal(new Set(PRICING_PLAN.currencies).size, 37);
  for (const code of ["BRL", "USD", "EUR", "GBP", "JPY", "MXN", "PLN"]) {
    assert.ok(PRICING_PLAN.currencies.includes(code), code);
  }
  assert.deepEqual(
    PRICING_PLAN.regionGroups.map((g) => g.id),
    ["USD_CIS", "USD_LATAM", "USD_MENA", "USD_SASIA"],
  );
  const latam = PRICING_PLAN.regionGroups.find((g) => g.id === "USD_LATAM");
  assert.match(latam.countriesPt, /Argentina/);
  assert.match(latam.countriesPt, /Paraguai/);
  const notes = PRICING_PLAN.currencyNotesPt.join("\n");
  assert.match(notes, /Moeda sem preço = jogo indisponível/);
  assert.match(notes, /BRL se revisa manualmente sempre/);
});

test("métodos de conversão e fatores sem âncora inventada", () => {
  assert.deepEqual(
    PRICING_PLAN.conversionMethods.map((m) => m.id),
    ["cambio", "poder-de-compra", "multivariavel"],
  );
  const multi = PRICING_PLAN.conversionMethods.find((m) => m.id === "multivariavel");
  assert.match(multi.cautionPt, /recomendação desta fonte como ponto de partida/);
  assert.match(multi.cautionPt, /quem decide é o dono/);
  assert.match(byId["multiplayer"].knownPt, /single-player/);
  assert.match(byId["comparaveis"].knownPt, /nenhum comparável foi levantado/);
  assert.match(byId["acesso-antecipado"].knownPt, /não usar Acesso Antecipado agora/);
  assert.match(byId["idioma-e-estado"].knownPt, /EN na build sem listar na interface/);
  for (const factor of PRICING_PLAN.decisionFactors) {
    assert.ok(factor.knownPt, factor.id);
    assert.ok(factor.neededPt, factor.id);
  }
});

test("regras de desconto da plataforma com cooldown", () => {
  const rules = PRICING_PLAN.discountRulesPt.join("\n");
  assert.match(rules, /Desconto de lançamento: opcional, de 10% a 40%, por 7 a 14 dias/);
  assert.match(rules, /configurado antes do lançamento/);
  assert.match(rules, /Desconto comum: de 10% a 95%, de 1 a 14 dias/);
  assert.match(rules, /20% ou mais pode disparar e-mail/);
  assert.match(rules, /Cooldown de 30 dias após o lançamento/);
  assert.match(rules, /aumento de preço em qualquer moeda/);
  assert.match(rules, /venda sazonal da Steam é isenta só do cooldown entre descontos/);
  assert.match(rules, /revisão da Valve, em geral em 1 a 2 dias úteis/);
  const gates = PRICING_PLAN.gatesPt.join("\n");
  assert.match(gates, /Anunciar data só com preço regional e desconto de lançamento decididos/);
  assert.match(gates, /credencial nunca passa por esta fonte nem por chat/);
});

test("render PT/EN e docs espelham a folha", () => {
  assert.match(
    renderPricingPlan("pt"),
    /página fora do ar, nenhum preço ou desconto decidido, dono preenche os campos no portal/,
  );
  assert.match(
    renderPricingPlan("en"),
    /page not live, no price or discount decided, owner fills the blanks in the portal/,
  );
  assert.match(renderPricingPlan("pt"), /## Moedas \(37 vivas, reconferir no portal\)/);
  assert.match(renderPricingPlan("pt"), /USD_LATAM/);
  assert.match(renderPricingPlan("pt"), /## Folha do dono \(em branco até o dono decidir\)/);
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Preço e desconto como decisão do dono \(rodada 36\)/);
  assert.match(steam, /pricing:plan/);
  assert.match(steam, /37 moedas e os 4 grupos regionais/);
  assert.match(steam, /nenhum valor é inventado/);
  assert.match(pagina, /Preço sem valor inventado \(rodada 36\)/);
  assert.match(pagina, /decisão do dono registrada no portal/);
});
