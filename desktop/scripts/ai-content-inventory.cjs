"use strict";

// Imprime o inventário interno de IA pré-gerada p/ o Content Survey.
// Uso: npm --prefix desktop run ai:inventory [-- --en]
// Nada aqui submete o questionário nem inventa autoria/modelo.

const { renderAiContentInventory } = require("../lib/ai-content-inventory.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("ai-content-inventory.cjs", process.argv.slice(2));

process.stdout.write(
  renderAiContentInventory(lang),
);
