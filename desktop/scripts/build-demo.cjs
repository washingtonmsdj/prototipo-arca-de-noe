// Build da DEMO como produto separado: mesma base do electron-builder
// (desktop/package.json "build") + overrides de lib/edition.cjs
// (appId/productName/artefato/saída próprios). Uso:
//   node scripts/build-demo.cjs --win|--linux [--print-config]
// --print-config só imprime a config mesclada (testável, sem Electron).
// Sem electron-builder instalado, imprime a config e o passo que falta —
// nunca finge que empacotou.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { builderOverrides } = require("../lib/edition.cjs");
const { parseBuildDemoArgs } = require("../lib/build-cli.cjs");
const { forbiddenInPackageSource } = require("../lib/depot-guard.cjs");

const desktopDir = path.resolve(__dirname, "..");

// Merge raso por seção: overrides demo vencem, resto herda do completo.
function demoBuilderConfig(baseBuild) {
  const overrides = builderOverrides("demo");
  const config = { ...baseBuild, ...overrides };
  for (const section of ["directories", "win", "linux"]) {
    config[section] = { ...(baseBuild[section] || {}), ...(overrides[section] || {}) };
  }
  return config;
}

function main() {
  let platform, printConfig;
  try {
    ({ platform, printConfig } = parseBuildDemoArgs(process.argv.slice(2)));
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`);
    process.exit(2);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, "package.json"), "utf8"));
  const config = demoBuilderConfig(pkg.build || {});
  if (printConfig) {
    console.log(JSON.stringify(config, null, 2));
    return;
  }
  const forbiddenSource = forbiddenInPackageSource(desktopDir);
  if (forbiddenSource.length) {
    console.error(`ERRO: arquivo proibido na fonte do pacote: ${forbiddenSource.join(", ")}`);
    process.exit(1);
  }
  const manifestFile = path.join(desktopDir, "app-dist", "build-manifest.json");
  let edition = null;
  try { edition = JSON.parse(fs.readFileSync(manifestFile, "utf8")).edition; } catch { /* abaixo */ }
  if (edition !== "demo") {
    console.error("app-dist não é demo. Rode antes: npm run prepare-dist:demo");
    process.exit(1);
  }
  const configFile = path.join(desktopDir, "electron-builder.demo.json");
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
  const bin = path.join(desktopDir, "node_modules", ".bin",
    process.platform === "win32" ? "electron-builder.cmd" : "electron-builder");
  if (!fs.existsSync(bin)) {
    console.error("electron-builder não instalado nesta máquina. Config demo gravada em " +
      `${configFile}. No PC/CI: cd desktop && npm install && npm run dist:${platform}:demo`);
    process.exit(1);
  }
  const result = spawnSync(bin,
    [`--${platform}`, "dir", "--x64", "--config", configFile],
    { cwd: desktopDir, stdio: "inherit" });
  process.exit(result.status === null ? 1 : result.status);
}

if (require.main === module) main();
module.exports = { demoBuilderConfig };
