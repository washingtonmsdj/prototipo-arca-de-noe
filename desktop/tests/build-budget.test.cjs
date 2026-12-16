"use strict";

// Rodadas 39-49: orçamento de JS e tamanho da build declarados com o
// teto estourado honestamente — sem subir o teto nesta lane.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  allBuildBudgetText,
  buildBudget,
  measureDistDir,
  renderBuildBudget,
  validateBuildBudget,
} = require("../lib/build-budget.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();

test("declaração válida, teto não subido e nada publicável", () => {
  assert.deepEqual(validateBuildBudget(), []);
  const b = buildBudget();
  for (const flag of [
    "publishable",
    "ceilingRaised",
    "budgetOkClaim",
    "storeSizeClaim",
    "downloadMeasuredClaim",
  ]) {
    assert.equal(b[flag], false, flag);
  }
  assert.equal(b.status, "dentro-do-teto");
  assert.match(b.decisionOwner, /coordenação\/QA/);
  const text = allBuildBudgetText();
  assert.doesNotMatch(
    text,
    /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/,
  );
  assert.doesNotMatch(text, /\bship\b/i);
});

test("JS da build enxugada padrão dentro do teto, provada no smoke; variantes antigas só históricas", () => {
  const b = buildBudget();
  assert.equal(b.ceilings.shippedJsBytes, 1850000);
  assert.equal(b.shippedJs.bytes, 1358010);
  assert.equal(b.shippedJs.overBytes, -491990);
  assert.equal(b.shippedJs.overPercent, -26.6);
  assert.equal(b.shippedJs.ok, true);
  // O número "dentro do teto" era da build enxugada que quebrou em
  // navegador real — histórico, nunca orçamento citável.
  assert.equal(b.measured.leanBrokenSnapshot.jsBytes, 1348434);
  // Já estava estourado antes do ambiente unificado entrar.
  assert.equal(b.shippedJs.baselineOverBytes, 112610);
  // Na rodada 26 ainda havia folga — a variação é declarada, não some.
  assert.equal(b.shippedJs.previousHeadroomBytes, 30067);
  assert.equal(b.shippedJs.deltaSinceRodada39Bytes, -746372);
  assert.equal(b.measured.semEnxugarSnapshot.jsBytes, 2254635);
  // Agente 4: snapshot refeito sobre a build jogável sem enxugar.
  assert.deepEqual(b.lastCheck, {
    rodada: "agente-4",
    distBuildUtc: "11:11",
    newBuildLanded: true,
    buildVariant: "enxugado-padrao-smoke-verde",
  });
  assert.match(renderBuildBudget("pt"), /declarado dentro do teto/);
  assert.match(renderBuildBudget("pt"), /1.358.010 B/);
  assert.match(renderBuildBudget("pt"), /folga de 491.990 B/);
  assert.match(renderBuildBudget("pt"), /smoke de produção/);
  assert.doesNotMatch(renderBuildBudget("pt"), /acima do teto, por desenho/);
  assert.match(renderBuildBudget("en"), /declared within the ceiling/);
  assert.doesNotMatch(renderBuildBudget("en"), /above the ceiling, on purpose/);
});

test("snapshot citável nas seções vigentes de STEAM/PÁGINA confere com a fonte", () => {
  // As seções vigentes (não os registros históricos no fim dos docs)
  // declaram o snapshot como citável: o número ali tem de ser o da
  // fonte, senão press/loja citam uma build que já não é a medida.
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const current = fmt(buildBudget().shippedJs.bytes) + " B";
  for (const doc of ["STEAM.md", "PAGINA-STEAM.md"]) {
    const text = normalize(readDoc(doc));
    const i = text.indexOf("citável como conteúdo medido");
    assert.notEqual(i, -1, doc);
    const window = text.slice(Math.max(0, i - 400), i);
    assert.ok(window.includes(current), `${doc}: seção citável sem ${current}`);
  }
});

test("tamanho da build coerente: partes, excluídos e outros tetos", () => {
  const b = buildBudget();
  const m = b.measured;
  assert.equal(m.glbBytes + m.jsBytes + m.cssBytes + m.otherBytes, m.contentBytes);
  assert.equal(
    m.contentBytes + m.droppedLabJsBytes + m.droppedLegacyKitBytes,
    m.distTotalBytes,
  );
  assert.equal(m.contentMiB, 7.02);
  assert.equal(m.gzip9MiB, 0.79);
  assert.equal(b.largestChunk.ok, true);
  assert.equal(b.largestChunk.targetMet, true);
  assert.equal(b.runtimeGlb.ok, true);
  assert.deepEqual(b.downloadEstimateMb, { min: 80, max: 110 });
  assert.equal(b.storageReserveMb, 500);
  assert.match(b.appDistOnDisk, /rodada 26/);
});

test("measureDistDir replica as exclusões do prepare-dist", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arca-budget-"));
  try {
    fs.mkdirSync(path.join(dir, "assets", "arca"), { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), "x".repeat(10));
    fs.writeFileSync(path.join(dir, "assets", "App-lab.js"), "x".repeat(100));
    fs.writeFileSync(path.join(dir, "assets", "ArcaPage-a.js"), "x".repeat(40));
    fs.writeFileSync(path.join(dir, "assets", "arca", "exterior.glb"), "x".repeat(50));
    fs.writeFileSync(path.join(dir, "assets", "arca", "arca-modular-v1.glb"), "x".repeat(999));
    fs.writeFileSync(path.join(dir, "extra.mjs"), "x".repeat(30));
    fs.writeFileSync(path.join(dir, "App-raiz.js"), "x".repeat(20));
    const now = measureDistDir(dir);
    assert.equal(now.files, 5);
    assert.equal(now.contentBytes, 150);
    assert.equal(now.jsBytes, 90);
    assert.equal(now.glbBytes, 50);
    assert.equal(now.largestChunk.bytes, 40);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("docs espelham o estouro sem virar número de loja", () => {
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  for (const doc of [steam, pagina]) {
    assert.match(doc, /2\.113\.092 B/);
    assert.match(doc, /1\.850\.000 B/);
    assert.match(doc, /263\.092 B/);
    assert.match(doc, /7,74 MiB/);
    assert.match(doc, /teto não foi subido|sem subir o teto/i);
  }
  assert.match(steam, /Orçamento de JS e tamanho da build \(rodada 40\)/);
  assert.match(pagina, /21\. Orçamento de JS e tamanho da build \(rodada 40\)/);
  assert.match(steam, /Enxugamento acompanhado \(rodada 42\)/);
  assert.match(pagina, /23\. Enxugamento acompanhado \(rodada 42\)/);
  assert.match(steam, /Enxugamento acompanhado \(rodada 43\)/);
  assert.match(pagina, /24\. Enxugamento acompanhado \(rodada 43\)/);
  assert.match(steam, /Enxugamento acompanhado \(rodada 44\)/);
  assert.match(pagina, /25\. Enxugamento acompanhado \(rodada 44\)/);
  assert.match(steam, /Enxugamento acompanhado \(rodada 45\)/);
  assert.match(pagina, /26\. Enxugamento acompanhado \(rodada 45\)/);
  assert.match(steam, /Enxugamento acompanhado \(rodada 46\)/);
  assert.match(pagina, /27\. Enxugamento acompanhado \(rodada 46\)/);
  assert.match(steam, /Enxugamento acompanhado \(rodada 47\)/);
  assert.match(pagina, /28\. Enxugamento acompanhado \(rodada 47\)/);
  assert.match(steam, /rodada 49/);
  assert.match(pagina, /30\. .*rodada 49/);
  assert.match(steam, /rodada 50/);
  assert.match(pagina, /31\. .*rodada 50/);
  assert.match(steam, /rodada 51/);
  assert.match(pagina, /32\. .*rodada 51/);
  assert.match(steam, /156\/162 grupos com modelo procedural próprio, 6 com modelagem definitiva e 0 em blocagem/);
  assert.match(steam, /1\.949\.921 B/);
  assert.match(pagina, /1\.949\.921 B/);
  assert.match(pagina, /156\/162 grupos com modelo procedural próprio, 6 com modelagem definitiva e 0 em blocagem/);
});
