"use strict";

// Imprime a folha de decisão de preço e desconto p/ o dono.
// Uso: npm --prefix desktop run pricing:plan [-- --en]
// Só preparo: nenhum preço ou desconto decidido, campos em branco.

const { renderPricingPlan } = require("../lib/pricing-plan.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("pricing-plan.cjs", process.argv.slice(2));

process.stdout.write(
  renderPricingPlan(lang),
);
