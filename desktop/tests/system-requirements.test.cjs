"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  MEASURED,
  measureContentDir,
  renderSystemRequirements,
  systemRequirements,
} = require("../lib/system-requirements.cjs");

test("provisório declarado: não publicável, com gate de medição", () => {
  const r = systemRequirements();
  assert.equal(r.publishable, false);
  assert.match(r.status, /provisorio/);
  assert.ok(r.publishGate.length >= 3);
  assert.ok(r.publishGate.some((g) => /win-unpacked|depot/.test(g)));
  assert.ok(r.publishGate.some((g) => /FPS/.test(g)));
  const pt = renderSystemRequirements("pt");
  assert.match(pt, /PROVISÓRIOS/);
  assert.match(pt, /não promessa/);
  assert.doesNotMatch(pt, /garantid|roda em qualquer|60 FPS/);
  const en = renderSystemRequirements("en");
  assert.match(en, /PROVISIONAL/);
  assert.match(en, /not a promise/);
});

test("números medidos coerentes entre si", () => {
  assert.ok(MEASURED.glbBytes + MEASURED.jsBytes < MEASURED.contentBytes);
  assert.ok(MEASURED.gzip9Bytes < MEASURED.contentBytes);
  const r = systemRequirements();
  assert.equal(r.measured.contentMiB, 7.02);
  assert.equal(r.measured.glbMiB, 5.69);
  // Download estimado cobre o runtime; conteúdo comprimido é <1 MiB.
  assert.ok(r.downloadEstimateMb.min >= r.electronRuntimeEstimateMb.min);
  assert.ok(r.measured.gzip9MiB < 1);
  // Reserva de disco cobre runtime estimado + conteúdo com folga.
  assert.ok(r.minimum.storageMb > r.electronRuntimeEstimateMb.max + r.measured.contentMiB);
});

test("snapshot medido identifica a build smoke-verde e é citável como conteúdo", () => {
  // Snapshot refeito em 2026-12-16 sobre a build enxugada padrão
  // identificada que passou no smoke de produção (número vigente
  // em desktop/lib/build-budget.cjs, travado aos docs);
  // snapshots da enxugada quebrada e da sem enxugar são histórico.
  const r = systemRequirements();
  assert.equal(r.measured.citable, true);
  assert.match(r.measured.build, /smoke-verde/);
  assert.ok(
    r.publishGate.some((g) => /remedir/i.test(g) && /smoke/i.test(g)),
    "gate exige remediar a cada troca em build que passou no smoke",
  );
  const pt = renderSystemRequirements("pt");
  assert.match(pt, /smoke de produção/i);
  assert.match(pt, /citável como conteúdo medido/i);
  const en = renderSystemRequirements("en");
  assert.match(en, /production smoke/i);
  assert.match(en, /citable as measured content/i);
});

test("mínimo ≤ recomendado e SO 64-bit dos dois lados", () => {
  const r = systemRequirements();
  assert.ok(r.minimum.ramGb <= r.recommended.ramGb);
  assert.ok(r.minimum.storageMb <= r.recommended.storageMb);
  assert.match(r.minimum.os, /64-bit/);
  assert.match(r.recommended.os, /64-bit/);
  assert.match(r.minimum.gpu, /WebGL2/);
});

test("measureContentDir reconfere total/GLB/JS/gzip de um diretório", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arca-req-"));
  try {
    fs.mkdirSync(path.join(dir, "assets"));
    fs.writeFileSync(path.join(dir, "index.html"), "<html></html>");
    fs.writeFileSync(path.join(dir, "assets", "a.js"), "x".repeat(1000));
    fs.writeFileSync(path.join(dir, "assets", "b.glb"), Buffer.alloc(2000));
    fs.writeFileSync(path.join(dir, "extra.mjs"), "x".repeat(500));
    const m = measureContentDir(dir);
    assert.equal(m.files, 4);
    assert.equal(m.jsBytes, 1500);
    assert.equal(m.glbBytes, 2000);
    assert.equal(m.contentBytes, 3513);
    assert.ok(m.gzipBytes > 0 && m.gzipBytes < m.contentBytes);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
