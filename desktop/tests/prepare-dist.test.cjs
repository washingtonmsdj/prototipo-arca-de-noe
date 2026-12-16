"use strict";
// prepare-dist empacota o dist que estiver em disco: sem validar
// integridade, dist velho/sem enxugar (diagnóstico, acima do teto),
// referência quebrada no index ou GLB divergente do public/ entrava
// no pacote desktop com exit 0 (Agente 4, 2026-12-16). A régua é a
// mesma do qa-budget: referências locais existem no pacote, JS
// embarcado dentro do teto aprovado e GLB idêntico ao public/.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { distProblems } = require("../scripts/prepare-dist.cjs");
const { CEILINGS } = require("../lib/build-budget.cjs");

const INDEX =
  '<script type="module" src="/assets/index-abc.js"></script>' +
  '<link rel="modulepreload" href="/assets/three-vendor-def.js">' +
  '<link rel="stylesheet" href="/assets/style-ghi.css">';
const VALID = {
  indexHtml: INDEX,
  kept: [
    { file: "index.html", bytes: 500 },
    { file: "assets/index-abc.js", bytes: 1000 },
    { file: "assets/three-vendor-def.js", bytes: 2000 },
    { file: "assets/style-ghi.css", bytes: 300 },
    { file: "assets/ArcaPage-jkl.js", bytes: 4000 },
    { file: "assets/arca/arca-exterior-runtime-v1.glb", bytes: 9000, sha256: "aa" },
  ],
  publicSha256: { "assets/arca/arca-exterior-runtime-v1.glb": "aa" },
};

test("prepare-dist: dist íntegro dentro do teto não tem problema", () => {
  assert.deepEqual(distProblems(VALID), []);
});

test("prepare-dist: referência do index fora do pacote reprova nomeando", () => {
  const problems = distProblems({
    ...VALID,
    kept: VALID.kept.filter((f) => f.file !== "assets/three-vendor-def.js"),
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /three-vendor-def\.js/);
});

test("prepare-dist: JS embarcado acima do teto reprova (dist sem enxugar)", () => {
  const problems = distProblems({
    ...VALID,
    kept: VALID.kept.map((f) =>
      f.file.endsWith(".js") ? { ...f, bytes: CEILINGS.shippedJsBytes } : f),
  });
  assert.ok(problems.some((p) => /teto/.test(p)), problems.join("; "));
});

test("prepare-dist: sem JS embarcado ou chunk vazio reprova", () => {
  const semJs = distProblems({
    ...VALID,
    kept: VALID.kept.filter((f) => !f.file.endsWith(".js")),
  });
  assert.ok(semJs.length > 0);
  const vazio = distProblems({
    ...VALID,
    kept: VALID.kept.map((f) =>
      f.file === "assets/ArcaPage-jkl.js" ? { ...f, bytes: 0 } : f),
  });
  assert.ok(vazio.some((p) => /ArcaPage-jkl\.js/.test(p)), vazio.join("; "));
});

test("prepare-dist: GLB divergente ou sem par no public reprova", () => {
  const divergente = distProblems({
    ...VALID,
    publicSha256: { "assets/arca/arca-exterior-runtime-v1.glb": "bb" },
  });
  assert.ok(divergente.some((p) => /arca-exterior/.test(p)));
  const semPar = distProblems({ ...VALID, publicSha256: {} });
  assert.ok(semPar.some((p) => /arca-exterior/.test(p)));
});

test("prepare-dist: referência externa/data não é cobrada do pacote", () => {
  const problems = distProblems({
    ...VALID,
    indexHtml: INDEX +
      '<link href="https://example.invalid/x.css">' +
      '<img src="data:image/png;base64,AA">',
  });
  assert.deepEqual(problems, []);
});

test("prepare-dist: .mjs embarcado também conta no teto de JS", () => {
  const problems = distProblems({
    ...VALID,
    kept: [...VALID.kept,
      { file: "vendor/mod.mjs", bytes: CEILINGS.shippedJsBytes }],
  });
  assert.ok(problems.some((p) => /teto/.test(p)), problems.join("; "));
});

test("prepare-dist: main valida antes de copiar e também no dry-run", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "prepare-dist.cjs"), "utf8");
  const validateAt = source.indexOf("distProblems(");
  const copyAt = source.indexOf("fs.rmSync(outDir");
  const dryRunAt = source.indexOf("if (dryRun) return;");
  assert.ok(validateAt > 0 && validateAt < dryRunAt && dryRunAt < copyAt,
    "validação precisa rodar antes do retorno do dry-run e da cópia");
});
