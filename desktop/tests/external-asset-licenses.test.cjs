"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { EXTERNAL_ASSET_LICENSES, validateEntry, validateLedger, renderLedger } = require("../lib/external-asset-licenses.cjs");

test("livro em modo teste/referência sem asset adotado ou embarcado", () => {
  assert.equal(EXTERNAL_ASSET_LICENSES.usageMode, "teste-referencia-comparacao");
  assert.equal(EXTERNAL_ASSET_LICENSES.adoptedCount, 0);
  assert.equal(EXTERNAL_ASSET_LICENSES.shippedExternalCount, 0);
  assert.equal(EXTERNAL_ASSET_LICENSES.finalProductExternalAssetsAllowed, false);
  assert.equal(EXTERNAL_ASSET_LICENSES.finalProductAnimals, "proprios");
  assert.equal(EXTERNAL_ASSET_LICENSES.entries.length, 0);
  assert.deepEqual(validateLedger(), []);
  assert.match(renderLedger("pt"), /só teste\/referência/i);
  assert.match(renderLedger("pt"), /nenhum asset externo adotado ou embarcado/i);
  assert.match(renderLedger("pt"), /Animais do produto final: próprios/i);
  assert.match(renderLedger("en"), /test\/reference only/i);
  assert.match(renderLedger("en"), /no external asset adopted or shipped/i);
});

test("animais próprios atuais são temporários, nunca arte final anunciada", () => {
  assert.equal(EXTERNAL_ASSET_LICENSES.animalsTemporary, true);
  assert.equal(EXTERNAL_ASSET_LICENSES.finalArtClaimAllowed, false);
  assert.match(renderLedger("pt"), /animais próprios atuais temporários/i);
  assert.match(renderLedger("pt"), /sem anunciar a modelagem atual como arte final/i);
  assert.match(renderLedger("en"), /current own animals are temporary/i);
  assert.match(renderLedger("en"), /without presenting the current modeling as final art/i);
  assert.ok(validateLedger({ ...EXTERNAL_ASSET_LICENSES, animalsTemporary: false }).length);
  assert.ok(validateLedger({ ...EXTERNAL_ASSET_LICENSES, finalArtClaimAllowed: true }).length);
  assert.ok(validateLedger({ ...EXTERNAL_ASSET_LICENSES, rulesPt: EXTERNAL_ASSET_LICENSES.rulesPt.filter((r) => !/temporári/i.test(r)) }).length);
  assert.ok(validateLedger({ ...EXTERNAL_ASSET_LICENSES, rulesEn: EXTERNAL_ASSET_LICENSES.rulesEn.filter((r) => !/temporary/i.test(r)) }).length);
});

test("só CC0/CC-BY por padrão; NC/ND fora", () => {
  const base = { id: "x", animalGroup: "g", title: "t", sourceName: "s", sourceUrl: "u", author: "a", licenseUrl: "u", accessedOn: "2026-12-15", originalFile: "a.glb", localFile: "b.glb", sha256: "a".repeat(64), modifications: "nenhuma", creditText: "c", creditLocation: "livro de teste/referência", aiOrigin: "nao", status: "candidato-teste" };
  assert.deepEqual(validateEntry({ ...base, license: "CC0-1.0" }), []);
  assert.deepEqual(validateEntry({ ...base, license: "CC-BY-4.0" }), []);
  assert.ok(validateEntry({ ...base, license: "CC-BY-NC-4.0" }).length);
  assert.ok(validateEntry({ ...base, license: "CC-BY-ND-4.0" }).length);
  assert.ok(validateEntry({ ...base, license: "" }).length);
});

test("IA desconhecida bloqueia teste, adoção é inválida e campos são obrigatórios", () => {
  const e = { id: "x", animalGroup: "g", title: "t", sourceName: "s", sourceUrl: "u", author: "a", license: "CC-BY-4.0", licenseUrl: "u", accessedOn: "15/12/2026", originalFile: "a.glb", localFile: "b.glb", sha256: "xyz", modifications: "escala", creditText: "", creditLocation: "livro de teste/referência", aiOrigin: "desconhecido", status: "aprovado" };
  const p = validateEntry(e).join("\n");
  assert.match(p, /accessedOn/); assert.match(p, /sha256/);
  assert.match(p, /desconhecida bloqueia até o teste/); assert.match(p, /crédito/);
  assert.match(p, /adoção no produto final proibida/);
  assert.ok(validateLedger({ ...EXTERNAL_ASSET_LICENSES, adoptedCount: 1 }).length);
  assert.ok(validateLedger({ ...EXTERNAL_ASSET_LICENSES, shippedExternalCount: 1 }).length);
  assert.ok(validateLedger({ ...EXTERNAL_ASSET_LICENSES, finalProductExternalAssetsAllowed: true }).length);
});

test("docs espelham o livro sem adotar asset nem subir teto", () => {
  const steam = fs.readFileSync(path.join(__dirname, "../../docs/STEAM.md"), "utf8");
  const pagina = fs.readFileSync(path.join(__dirname, "../../docs/PAGINA-STEAM.md"), "utf8");
  for (const doc of [steam, pagina]) {
    assert.match(doc, /rodada 48/);
    assert.match(doc, /rodada 49/);
    assert.match(doc, /CC0/); assert.match(doc, /CC-BY/);
    assert.match(doc, /nenhum asset externo adotado/i);
    assert.match(doc, /só teste, referência e comparação/i);
    assert.match(doc, /produto final usa animais próprios/i);
    assert.match(doc, /adotados\/embarcados.*0|0 adotados/i);
  }
});
