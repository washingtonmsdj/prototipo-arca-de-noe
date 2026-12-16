"use strict";

// Imprime o plano interno pós-lançamento/suporte/save.
// Uso: npm --prefix desktop run post-launch:plan [-- --en]
// Nada aqui promete conteúdo, DLC, data, cadência ou SLA.

const { renderPostLaunchPlan } = require("../lib/post-launch-plan.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit("post-launch-plan.cjs", process.argv.slice(2));

process.stdout.write(
  renderPostLaunchPlan(lang),
);
