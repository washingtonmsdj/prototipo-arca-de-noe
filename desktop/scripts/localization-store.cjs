"use strict";

// Imprime a declaração de idiomas da loja a partir do estado real
// PT/EN. Uso: npm --prefix desktop run localization:store [-- --en]
// Só preparo: página fora do ar, EN parcial sem marcar na interface.

const { renderLocalizationStore } = require("../lib/localization-store.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("localization-store.cjs", process.argv.slice(2));

process.stdout.write(
  renderLocalizationStore(lang),
);
