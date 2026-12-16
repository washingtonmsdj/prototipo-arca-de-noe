"use strict";

// Imprime a folha de nome do jogo e busca de marca p/ o dono.
// Uso: npm --prefix desktop run name:plan [-- --en]
// Só preparo: nenhum nome decidido, nenhuma busca feita ainda.

const { renderNameTrademarkPlan } = require("../lib/name-trademark-plan.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("name-trademark-plan.cjs", process.argv.slice(2));

process.stdout.write(
  renderNameTrademarkPlan(lang),
);
