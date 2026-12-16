"use strict";

// Imprime o checklist de submissão da página para revisão da Valve.
// Uso: npm --prefix desktop run page:submission-checklist [-- --en]
// Só preparo: nada é submetido e tempos de espera são estimativa.

const { renderStorePageSubmission } = require("../lib/store-page-submission.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("store-page-submission.cjs", process.argv.slice(2));

process.stdout.write(
  renderStorePageSubmission(lang),
);
