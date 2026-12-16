"use strict";

// Imprime o plano de wishlist e anúncio sem prometer data.
// Uso: npm --prefix desktop run wishlist:plan [-- --en]
// Só preparo: página fora do ar e métricas são leitura interna.

const { renderWishlistPlan } = require("../lib/wishlist-plan.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("wishlist-plan.cjs", process.argv.slice(2));

process.stdout.write(
  renderWishlistPlan(lang),
);
