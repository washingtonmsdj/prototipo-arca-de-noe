"use strict";
// Imprime o livro de licenças de modelos externos. Uso:
// npm --prefix desktop run licenses:external [-- --en]
const { renderLedger } = require("../lib/external-asset-licenses.cjs");
const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("external-asset-licenses.cjs", process.argv.slice(2));

process.stdout.write(renderLedger(lang));
