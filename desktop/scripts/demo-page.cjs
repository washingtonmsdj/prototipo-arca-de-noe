"use strict";

// Imprime a página preparada da demo ou o checklist do Next Fest.
// Uso: npm --prefix desktop run demo:page [-- --en] [-- --fest]
// Nada aqui publica, escolhe edição ou promete data.

const { renderDemoPage, renderNextFestPlan } = require("../lib/demo-page.cjs");
const { langArgsOrExit } = require("../lib/build-cli.cjs");

const { lang, fest } = langArgsOrExit(
  "demo-page.cjs", process.argv.slice(2), { "--fest": "fest" });
process.stdout.write(
  fest ? renderNextFestPlan(lang) : renderDemoPage(lang),
);
