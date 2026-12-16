"use strict";

// Rodada 37: nome do jogo e busca de marca preparada sem
// decidir nome, sem busca feita e sem parecer jurídico.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  NAME_TRADEMARK_PLAN,
  allNameTrademarkPlanText,
  renderNameTrademarkPlan,
  validateNameTrademarkPlan,
} = require("../lib/name-trademark-plan.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();
const byId = Object.fromEntries(NAME_TRADEMARK_PLAN.candidates.map((c) => [c.id, c]));

test("folha válida, sem nome decidido, busca feita ou marca afirmada", () => {
  assert.deepEqual(validateNameTrademarkPlan(), []);
  for (const flag of [
    "pageLive",
    "publishable",
    "nameDecided",
    "subtitleDecided",
    "localizedNameDecided",
    "trademarkSearchDone",
    "trademarkFiled",
    "trademarkRegistered",
    "legalClearanceClaim",
    "domainOrHandleClaim",
    "datePromise",
  ]) {
    assert.equal(NAME_TRADEMARK_PLAN[flag], false, flag);
  }
  const text = allNameTrademarkPlanText();
  assert.doesNotMatch(
    text,
    /\bnome final (?:é|será)\b|\bbusca (?:feita|concluída|limpa)\b|\bmarca registrada\b|\bnome livre\b|\bsem risco\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|https?:\/\/|[\w.+-]+@[\w-]+\.[\w.]+/,
  );
  assert.doesNotMatch(text, /\bship\b/i);
  for (const field of NAME_TRADEMARK_PLAN.ownerWorksheet) {
    assert.equal(field.blank, "____", field.id);
  }
});

test("candidatos são nome de trabalho e exemplo, nenhum decidido", () => {
  assert.deepEqual(
    NAME_TRADEMARK_PLAN.candidates.map((c) => c.id),
    [
      "nome-de-trabalho-pt",
      "nome-de-trabalho-en",
      "exemplo-subtitulo",
      "candidato-novo-do-dono",
    ],
  );
  assert.match(byId["nome-de-trabalho-pt"].labelPt, /Arca de Noé \(nome de trabalho PT\)/);
  assert.match(byId["nome-de-trabalho-pt"].riskPt, /descritivo do tema/);
  assert.match(byId["nome-de-trabalho-en"].statePt, /sem checar colisão de marca/);
  assert.match(byId["exemplo-subtitulo"].labelPt, /não decidido/);
  assert.match(byId["candidato-novo-do-dono"].statePt, /nenhum candidato novo foi registrado/);
  for (const candidate of NAME_TRADEMARK_PLAN.candidates) {
    assert.ok(candidate.statePt, candidate.id);
    assert.ok(candidate.riskPt, candidate.id);
  }
});

test("superfícies e classes da busca preparada por inteiro", () => {
  assert.deepEqual(
    NAME_TRADEMARK_PLAN.searchSurfaces.map((s) => s.id),
    [
      "steam-loja",
      "outras-lojas",
      "inpi-brasil",
      "uspto-eua",
      "internacional",
      "web-dominio-redes",
    ],
  );
  const surfaces = Object.fromEntries(
    NAME_TRADEMARK_PLAN.searchSurfaces.map((s) => [s.id, s]),
  );
  assert.match(surfaces["steam-loja"].howPt, /colisão prática/);
  assert.match(surfaces["inpi-brasil"].labelPt, /classes 9 e 41/);
  assert.match(surfaces["inpi-brasil"].howPt, /incluindo pedidos em andamento/);
  assert.match(surfaces["uspto-eua"].howPt, /grafias de som parecido/);
  assert.match(surfaces["internacional"].labelPt, /TMview, EUIPO, WIPO Global Brand Database/);
  assert.match(surfaces["web-dominio-redes"].cautionPt, /não é direito de marca/);
  const variants = NAME_TRADEMARK_PLAN.searchVariantsPt.join("\n");
  assert.match(variants, /com e sem acento/);
  assert.match(variants, /subtítulo sozinho/);
  assert.match(variants, /palavra distintiva sozinha/);
});

test("regra da Steam e gates antes de anunciar nome", () => {
  const principles = NAME_TRADEMARK_PLAN.principles.join("\n");
  assert.match(principles, /nome troca livremente só até a revisão pré-lançamento da página/);
  assert.match(principles, /Nome vive em três lugares na Steam/);
  assert.match(principles, /não é parecer jurídico nem clearance/);
  const gates = NAME_TRADEMARK_PLAN.gatesPt.join("\n");
  assert.match(gates, /Enviar a página p\/ revisão só com nome final conferido/);
  assert.match(gates, /Anunciar nome, abrir wishlist ou encomendar cápsula final só com nome final/);
  assert.match(gates, /loja, Steamworks\/biblioteca, pacote de compra, demo, cápsulas, press kit/);
  assert.match(gates, /pedido protocolado não se anuncia como registro concedido/);
  const criteria = NAME_TRADEMARK_PLAN.criteriaPt.join("\n");
  assert.match(criteria, /Cápsula: nome e subtítulo oficiais legíveis em miniatura/);
  assert.match(criteria, /Localização: nome PT e nome EN conferidos em separado/);
});

test("render PT/EN e docs espelham a folha", () => {
  assert.match(
    renderNameTrademarkPlan("pt"),
    /página fora do ar, nenhum nome final decidido e busca ainda por fazer, dono preenche as evidências/,
  );
  assert.match(
    renderNameTrademarkPlan("en"),
    /page not live, no final name decided and no search done yet, owner fills the evidence blanks/,
  );
  assert.match(renderNameTrademarkPlan("pt"), /## Candidatos como estão \(nenhum decidido\)/);
  assert.match(renderNameTrademarkPlan("pt"), /## Folha de evidências \(em branco até a busca ser feita\)/);
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Nome do jogo e busca de marca sem decidir nome \(rodada 37\)/);
  assert.match(steam, /name:plan/);
  assert.match(steam, /classes 9 e 41/);
  assert.match(steam, /nenhum nome é decidido/);
  assert.match(pagina, /Nome e marca sem nome decidido \(rodada 37\)/);
  assert.match(pagina, /decisão registrada do dono/);
});
