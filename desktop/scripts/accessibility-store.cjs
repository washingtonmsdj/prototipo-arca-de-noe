"use strict";

// Imprime a declaração de acessibilidade da loja a partir do que
// existe. Uso: npm --prefix desktop run accessibility:store [-- --en]
// Só preparo: página fora do ar, nenhum selo inventado.

const { renderAccessibilityStore } = require("../lib/accessibility-store.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("accessibility-store.cjs", process.argv.slice(2));

process.stdout.write(
  renderAccessibilityStore(lang),
);
