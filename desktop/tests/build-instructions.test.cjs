"use strict";

// 2026-12-16: a build enxugada antiga quebrou em navegador real e a
// jogável virou ARCA_SEM_ENXUGAR=1; depois os plugins religados
// passaram no smoke de produção obrigatório (JS dentro do teto,
// 0 erros; número vigente em desktop/lib/build-budget.cjs) e a
// enxugada padrão (npm run build) voltou a ser a de
// entrega. Nenhuma instrução vigente da lane QA/Steam pode mandar
// buildar sem enxugar p/ depot/captura/QA — essa variante é só
// diagnóstico. Registro histórico datado pode citar o interruptor,
// desde que declare histórico/diagnóstico na mesma linha ou na
// anterior. CI fica fora: lá não há env de enxugamento.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.join(__dirname, "..", "..");
const FILES = [
  "desktop/README.md",
  "desktop/press-kit/README.md",
  "desktop/scripts/prepare-dist.cjs",
  "desktop/scripts/capture-press-kit.mjs",
  "docs/STEAM.md",
  "docs/PAGINA-STEAM.md",
  "scripts/qa-budget.mjs",
  "scripts/qa-flow-arca.mjs",
  "scripts/qa-frame-arca.mjs",
  "scripts/qa-lib.mjs",
  "scripts/qa-smoke-arca.mjs",
  "scripts/qa-smoke-producao.mjs",
];

test("nenhuma instrução vigente manda buildar sem enxugar", () => {
  const offenders = [];
  for (const rel of FILES) {
    const lines = fs.readFileSync(path.join(repoRoot, rel), "utf8").split("\n");
    // Registro histórico datado (bullet "- 2026-..." ou heading com
    // data) pode citar o interruptor; heading vigente sem data fecha
    // o registro. Fora de registro, só com diagnóstico/nunca ao lado.
    let inRegistro = false;
    lines.forEach((line, i) => {
      if (/^#{1,3} /.test(line)) inRegistro = /\(2026-|Registro/.test(line);
      if (/^- 2026-/.test(line)) inRegistro = true;
      if (!line.includes("ARCA_SEM_ENXUGAR")) return;
      if (inRegistro) return;
      const ctx = `${lines[i - 1] || ""} ${line} ${lines[i + 1] || ""}`;
      if (/históric|diagnóstico|quebrad|nunca|opt-out/i.test(ctx)) return;
      offenders.push(`${rel}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(offenders, []);
});
