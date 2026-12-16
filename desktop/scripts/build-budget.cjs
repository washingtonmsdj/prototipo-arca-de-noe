"use strict";

// Imprime a declaração de orçamento de JS e tamanho da build, com o
// teto estourado dito com todas as letras, e reconfere o dist atual
// (só leitura) contra o snapshot. Uso:
//   npm --prefix desktop run build:budget [-- --en]
// Não sobe teto, não escreve nada e não vira número de loja.

const fs = require("node:fs");
const path = require("node:path");
const { buildBudget, measureDistDir, renderBuildBudget } = require("../lib/build-budget.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("build-budget.cjs", process.argv.slice(2));

process.stdout.write(renderBuildBudget(lang));

const dist = path.join(__dirname, "..", "..", "dist");
if (fs.existsSync(path.join(dist, "index.html"))) {
  const now = measureDistDir(dist);
  const snap = buildBudget().measured;
  const same =
    now.files === snap.files &&
    now.contentBytes === snap.contentBytes &&
    now.jsBytes === snap.jsBytes;
  console.log(
    same
      ? "dist atual confere com o snapshot declarado."
      : `dist atual DIVERGE do snapshot: ${now.files} arquivos, conteúdo ${now.contentBytes} B, JS embarcado ${now.jsBytes} B — atualizar a declaração antes de citar.`,
  );
} else {
  console.log("dist ausente nesta máquina: snapshot não reconferido.");
}
