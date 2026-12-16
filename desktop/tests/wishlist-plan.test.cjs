"use strict";

// Rodada 32: plano de wishlist e anúncio sem prometer data, com
// métricas declaradas como leitura interna, nunca meta pública.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  WISHLIST_PLAN,
  allWishlistText,
  renderWishlistPlan,
  validateWishlistPlan,
} = require("../lib/wishlist-plan.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();
const itemsById = Object.fromEntries(
  WISHLIST_PLAN.phases.flatMap((p) => p.items.map((i) => [i.id, i])),
);
const metricsById = Object.fromEntries(WISHLIST_PLAN.metrics.map((m) => [m.id, m]));

test("plano válido, página fora do ar e nenhuma promessa", () => {
  assert.deepEqual(validateWishlistPlan(), []);
  for (const flag of [
    "pageLive",
    "datePromise",
    "pricePromise",
    "wishlistTargetPromise",
    "paidCampaignAssumed",
  ]) {
    assert.equal(WISHLIST_PLAN[flag], false, flag);
  }
  const text = allWishlistText();
  assert.doesNotMatch(
    text,
    /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d/,
  );
  assert.doesNotMatch(text, /\bship\b/i);
});

test("wishlist só com página no ar e anúncio sem data nem incentivo", () => {
  assert.ok(
    WISHLIST_PLAN.principles.some((p) =>
      p.includes("só começa com a página \"Em breve\" aprovada e publicada"),
    ),
  );
  assert.ok(
    WISHLIST_PLAN.principles.some((p) => p.includes("Nunca comprar wishlist")),
  );
  assert.equal(itemsById["anuncio-pagina"].owner, "dono");
  assert.equal(itemsById["anuncio-pagina"].gate, true);
  assert.match(itemsById["cta-unico"].evidencePt, /nenhum incentivo por wishlist/);
  assert.match(itemsById["ritmo-sem-spam"].textPt, /sem contagem regressiva/);
  assert.match(itemsById["data-so-decidida"].textPt, /\"Em breve\" sem data/);
  const [pageTemplate] = WISHLIST_PLAN.announcementTemplates;
  assert.match(pageTemplate.pt, /Sem data anunciada por enquanto/);
  assert.match(pageTemplate.pt, /adicione à sua lista de desejos/);
  assert.match(pageTemplate.en, /No release date announced yet/);
  assert.match(pageTemplate.en, /add it to your wishlist/);
  assert.match(pageTemplate.en, /gopher wood/);
});

test("anúncio não apresenta animais temporários como arte final", () => {
  assert.equal(WISHLIST_PLAN.animalsTemporary, true);
  assert.equal(WISHLIST_PLAN.finalArtClaimAllowed, false);
  assert.ok(
    WISHLIST_PLAN.principles.some((p) =>
      p.includes("animais atuais são temporários sem anunciar a modelagem atual como arte final"),
    ),
  );
});

test("demo e festival só anunciados com fato confirmado", () => {
  assert.match(itemsById["demo-cta-wishlist"].textPt, /página principal real/);
  assert.match(itemsById["demo-cta-wishlist"].evidencePt, /não é anunciada/);
  assert.equal(itemsById["festival-so-confirmado"].owner, "dono");
  assert.match(itemsById["festival-so-confirmado"].textPt, /após registro confirmado/);
  assert.match(itemsById["feedback-sem-promessa"].textPt, /sem prometer que sugestão vira recurso/);
});

test("métricas declaradas com fonte, uso e cadência, sem meta pública", () => {
  for (const metric of WISHLIST_PLAN.metrics) {
    assert.equal(metric.publicPromise, false, metric.id);
    assert.ok(metric.sourcePt && metric.purposePt && metric.cadencePt, metric.id);
  }
  assert.match(metricsById["wishlist-liquida"].labelPt, /adições menos remoções/);
  assert.match(metricsById["origem-utm"].sourcePt, /UTM analytics do Steamworks/);
  assert.match(metricsById["demo-downloads"].purposePt, /download sem wishlist/);
  assert.match(metricsById["conversao-lancamento"].purposePt, /sem divulgar como troféu/);
  assert.ok(
    WISHLIST_PLAN.principles.some((p) => p.includes("Sem telemetria própria")),
  );
  assert.ok(WISHLIST_PLAN.knownBlockersPt.length >= 5);
});

test("render PT/EN e docs espelham plano e métricas", () => {
  assert.match(
    renderWishlistPlan("pt"),
    /página fora do ar, nenhuma data prometida, métricas são leitura interna, nunca meta pública/,
  );
  assert.match(
    renderWishlistPlan("en"),
    /page not live, no release date promised, metrics are internal readings, never public targets/,
  );
  assert.match(renderWishlistPlan("pt"), /- \[ \] GATE \[dono\] Anunciar a página só depois/);
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Plano de wishlist e anúncio sem data \(rodada 32\)/);
  assert.match(steam, /wishlist:plan/);
  assert.match(steam, /nunca meta pública/);
  assert.match(pagina, /Wishlist e anúncio sem data \(rodada 32\)/);
  assert.match(pagina, /sem recompensa por wishlist/);
});
