"use strict";

// Rodada 33: press e criadores sem prometer chave/data e press kit
// atualizado com o estado real (nada enviável ainda).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  PRESS_CREATORS_PLAN,
  allPressCreatorsText,
  renderPressCreatorsPlan,
  validatePressCreatorsPlan,
} = require("../lib/press-creators-plan.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const readKit = (name) =>
  fs.readFileSync(path.join(repoRoot, "desktop", "press-kit", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();
const itemsById = Object.fromEntries(
  PRESS_CREATORS_PLAN.phases.flatMap((p) => p.items.map((i) => [i.id, i])),
);
const assetsById = Object.fromEntries(
  PRESS_CREATORS_PLAN.pressKitInventory.map((a) => [a.id, a]),
);

test("plano válido, sem página/chave/data prometidos", () => {
  assert.deepEqual(validatePressCreatorsPlan(), []);
  for (const flag of [
    "pageLive",
    "keyPromise",
    "datePromise",
    "embargoPromise",
    "reviewCopyAvailable",
    "paidCoverageAssumed",
  ]) {
    assert.equal(PRESS_CREATORS_PLAN[flag], false, flag);
  }
  const text = allPressCreatorsText();
  assert.doesNotMatch(
    text,
    /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/,
  );
  assert.doesNotMatch(text, /\bship\b/i);
});

test("contato só com fato no ar e sem contrapartida", () => {
  assert.ok(
    PRESS_CREATORS_PLAN.principles.some((p) =>
      p.includes("Nenhum contato promete chave"),
    ),
  );
  assert.ok(
    PRESS_CREATORS_PLAN.principles.some((p) =>
      p.includes("Nunca pedir nota, review positivo, wishlist ou cobertura em troca"),
    ),
  );
  assert.equal(itemsById["apresentacao-pagina"].owner, "dono");
  assert.equal(itemsById["apresentacao-pagina"].gate, true);
  assert.match(itemsById["convite-demo-real"].evidencePt, /demo pública abrindo/);
  assert.match(itemsById["festival-sem-antecipar"].textPt, /após registro confirmado/);
  assert.match(itemsById["chave-so-com-build"].textPt, /nenhuma promessa a ninguém/);
  assert.match(itemsById["sem-contrapartida"].textPt, /declaração de recebimento/);
  assert.match(itemsById["embargo-so-combinado"].textPt, /combinar por escrito/);
});

test("modelos PT/EN não prometem chave nem data", () => {
  const byId = Object.fromEntries(
    PRESS_CREATORS_PLAN.outreachTemplates.map((t) => [t.id, t]),
  );
  assert.match(byId["apresentacao-pagina"].pt, /sem data de lançamento anunciada/);
  assert.match(byId["apresentacao-pagina"].pt, /Não tenho cópia de avaliação para prometer/);
  assert.match(byId["apresentacao-pagina"].en, /no release date announced yet/);
  assert.match(byId["apresentacao-pagina"].en, /gopher wood/);
  assert.match(byId["resposta-pedido-chave"].pt, /não prometer chave ou data/);
  assert.match(byId["resposta-pedido-chave"].en, /rather not promise a key or a date/);
  assert.match(byId["convite-demo"].pt, /nenhuma contrapartida pedida/);
  assert.match(byId["convite-demo"].en, /nothing is asked in return/);
});

test("press kit com estado real e nada enviável", () => {
  for (const asset of PRESS_CREATORS_PLAN.pressKitInventory) {
    assert.equal(asset.sendable, false, asset.id);
    assert.ok(asset.statePt, asset.id);
  }
  assert.match(assetsById["screenshots"].statePt, /captura anterior mantida/);
  assert.match(assetsById["capsulas-logo"].statePt, /não-publicar/);
  assert.match(assetsById["estado-build"].statePt, /0\/162 grupos com modelo procedural próprio, 162 com modelagem definitiva e 0 em blocagem/);
  assert.match(assetsById["estado-build"].statePt, /EN na build sem listar na interface/);
  assert.match(assetsById["estado-build"].statePt, /sem prova em hardware/);
  const readme = normalize(readKit("README.md"));
  const factPt = normalize(readKit("fact-sheet-pt.md"));
  const factEn = normalize(readKit("fact-sheet-en.md"));
  assert.match(readme, /press:plan/);
  assert.match(readme, /nenhuma chave ou data é prometida/);
  assert.match(factPt, /0\/162 grupos com modelo procedural próprio, 162 com modelagem definitiva e 0 em blocagem/);
  assert.match(factPt, /sem data prometida/);
  assert.match(factEn, /0\/162 groups with their own procedural model, 162 with definitive modelling and 0 in blockout/);
  assert.match(factEn, /no promised date/);
  assert.doesNotMatch(factEn, /\bship\b/i);
  // Áudio atual: essencial + ambiente + lira rara + chamadas curtas;
  // afirmação vencida ("só eventos essenciais") não volta ao kit.
  assert.match(assetsById["estado-build"].statePt, /lira diegética rara e chamadas curtas/);
  assert.doesNotMatch(readme + factPt, /só de eventos essenciais|só eventos essenciais/);
  assert.match(factEn, /rare diegetic lyre and short wordless calls/);
  // Estado jogável atual: padrão explora a arca finalizada e o modo
  // construção (arco dos 19 beats) segue atrás de opção dev até prova
  // visual/FPS em hardware — fact sheet não vende construção como o
  // padrão que a build abre hoje.
  assert.match(readme, /padrão atual explora a arca finalizada/);
  assert.match(factPt, /padrão atual explora a arca finalizada/);
  assert.match(factPt, /modo construção segue atrás de opção dev/);
  assert.match(factEn, /current default explores the finished ark/);
  assert.match(factEn, /construction mode remains behind a dev option/);
});

test("render PT/EN e docs espelham o plano", () => {
  assert.match(
    renderPressCreatorsPlan("pt"),
    /página fora do ar, nenhuma chave ou data prometida, press kit ainda não enviável/,
  );
  assert.match(
    renderPressCreatorsPlan("en"),
    /no page live, no key or release date promised, press kit not sendable yet/,
  );
  assert.match(
    renderPressCreatorsPlan("pt"),
    /- \[ \] GATE \[dono\] Apresentar o jogo à imprensa\/criadores só com a página aprovada/,
  );
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Press e criadores sem prometer chave\/data \(rodada 33\)/);
  assert.match(steam, /press:plan/);
  assert.match(steam, /press kit ainda não enviável/);
  assert.match(pagina, /Press e criadores sem chave\/data prometida \(rodada 33\)/);
  assert.match(pagina, /sem contrapartida/);
});
