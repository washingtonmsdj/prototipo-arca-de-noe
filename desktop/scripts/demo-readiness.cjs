// Estado honesto da build demo (rodada 16).
// Uso: node desktop/scripts/demo-readiness.cjs [--json] [--strict]
// --strict sai 1 se o shell da demo não estiver pronto localmente.
// Bloqueios externos (cena, CTA, portal, build Windows) são sempre
// listados: demo publicável não se declara a partir daqui.
const fs = require("node:fs");
const path = require("node:path");
const { evaluateDemoReadiness } = require("../lib/demo-readiness.cjs");
const { parseReadinessArgs } = require("../lib/build-cli.cjs");
const { demoBuilderConfig } = require("./build-demo.cjs");
const { forbiddenInPackageSource } = require("../lib/depot-guard.cjs");

const desktopDir = path.resolve(__dirname, "..");

function collectDemoSnapshot() {
  let manifest = null;
  try {
    manifest = JSON.parse(fs.readFileSync(
      path.join(desktopDir, "app-dist", "build-manifest.json"), "utf8"));
  } catch { manifest = null; }
  const pkg = JSON.parse(
    fs.readFileSync(path.join(desktopDir, "package.json"), "utf8"));
  return {
    manifest,
    builderConfig: demoBuilderConfig(pkg.build || {}),
    forbiddenFiles: forbiddenInPackageSource(desktopDir),
  };
}

function main() {
  let args;
  try {
    args = parseReadinessArgs("demo-readiness.cjs", process.argv.slice(2));
  } catch (err) { console.error(err.message); process.exit(2); }
  const result = evaluateDemoReadiness(collectDemoSnapshot());
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log("Demo — estado local do shell (portal/cena não verificados aqui):");
    for (const c of result.checks)
      console.log(`  ${c.ok ? "OK   " : "FALTA"} ${c.id}: ${c.detalhe}`);
    console.log("Bloqueios externos p/ publicar (declarados, não resolvidos aqui):");
    for (const b of result.externalBlockers)
      console.log(`  - ${b.id}: ${b.detalhe}`);
    console.log(result.shellReady
      ? "Shell da demo pronto localmente; publicar continua bloqueado pelos itens acima."
      : "Shell da demo ainda não pronto localmente (ver FALTA acima).");
  }
  if (args.strict && !result.shellReady) process.exit(1);
}

if (require.main === module) main();
module.exports = { collectDemoSnapshot };
