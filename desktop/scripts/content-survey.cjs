"use strict";

// Imprime a preparação interna do Content Survey/classificação.
// Uso: npm --prefix desktop run content:survey [-- --en]
// Nada aqui submete o questionário nem afirma faixa etária.

const { renderContentSurvey } = require("../lib/content-survey.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("content-survey.cjs", process.argv.slice(2));

process.stdout.write(renderContentSurvey(lang));
