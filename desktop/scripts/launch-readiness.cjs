// Prontidão local de lançamento Steam (rodada 11).
// Uso: node desktop/scripts/launch-readiness.cjs [--json] [--checklist]
//      [--strict]  (exit 1 se faltar evidência local; pendência do
//                   dono no portal nunca é marcada como pronta aqui)
// Não acessa a Steam, não inventa App ID/data/preço e não faz upload.
const fs = require("node:fs");
const path = require("node:path");
const { evaluateLocalReadiness, renderChecklist } =
  require("../lib/launch-plan.cjs");
const { parseReadinessArgs } = require("../lib/build-cli.cjs");
const { forbiddenInPackageSource } = require("../lib/depot-guard.cjs");

const desktopDir = path.resolve(__dirname, "..");
const rootDir = path.resolve(desktopDir, "..");
const exists = (p) => fs.existsSync(p);

function walk(dir, base = dir, acc = []) {
  if (!exists(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, acc);
    else acc.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return acc;
}

function collectSnapshot() {
  let achievements = 0;
  try {
    const mod = require("../steam/achievements.cjs");
    const list = mod.ACHIEVEMENTS || mod.achievements || [];
    achievements = Array.isArray(list) ? list.length : Object.keys(list).length;
  } catch { achievements = 0; }
  return {
    docsSteam: exists(path.join(rootDir, "docs", "STEAM.md")),
    docsPagina: exists(path.join(rootDir, "docs", "PAGINA-STEAM.md")),
    achievements,
    steamInput: exists(path.join(desktopDir, "steam-input", "game_actions.vdf")),
    achievementIcons: walk(path.join(desktopDir, "steam-icons"))
      .filter((f) => f.endsWith(".png") && !f.endsWith("_gray.png")).length,
    supportTemplates: exists(path.join(desktopDir, "support", "bug-report-pt-BR.md")),
    // Fonte inteira do pacote (asar), não só app-dist: steam_appid.txt
    // em steam/ embarcaria invisível p/ o walk do depot pronto.
    forbiddenFiles: forbiddenInPackageSource(desktopDir),
  };
}

function main() {
  let args;
  try {
    args = parseReadinessArgs("launch-readiness.cjs",
      process.argv.slice(2), { checklist: true });
  } catch (err) { console.error(err.message); process.exit(2); }
  if (args.checklist) { console.log(renderChecklist()); return; }
  const result = evaluateLocalReadiness(collectSnapshot());
  if (args.json) { console.log(JSON.stringify(result, null, 2)); }
  else {
    console.log("Prontidão LOCAL de lançamento (portal é do dono, não verificado aqui):");
    for (const c of result.checks)
      console.log(`  ${c.ok ? "OK   " : "FALTA"} ${c.id}: ${c.detalhe}`);
    console.log(`Passos com o dono envolvido no roteiro: ${result.ownerPending.length} ` +
      "(conta, App ID, página, preço, botão de lançamento...).");
    console.log("Checklist completo: node desktop/scripts/launch-readiness.cjs --checklist");
  }
  if (args.strict && !result.readyLocally) process.exit(1);
}

if (require.main === module) main();
module.exports = { collectSnapshot };
