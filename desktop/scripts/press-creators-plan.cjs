"use strict";

// Imprime o plano de press e criadores sem prometer chave/data.
// Uso: npm --prefix desktop run press:plan [-- --en]
// Só preparo: sem página no ar e press kit ainda não enviável.

const { renderPressCreatorsPlan } = require("../lib/press-creators-plan.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("press-creators-plan.cjs", process.argv.slice(2));

process.stdout.write(
  renderPressCreatorsPlan(lang),
);
