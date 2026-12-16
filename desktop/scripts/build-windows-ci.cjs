// Roteiro executável do build Windows em CI (GitHub Actions
// windows-latest) — também roda no PC Windows do dono.
// Uso: node desktop/scripts/build-windows-ci.cjs [--channel beta|release]
//      [--dry-run]   (só imprime o plano, não executa nada)
//
// Faz: instala deps (raiz + desktop), build do Vite, check da lane,
// grava build-info.json (versão/canal/sha), electron-builder --win e
// confere o depot (exe existe; steam_appid.txt/DLL do SDK fora).
// NÃO faz upload p/ Steam: isso exige credencial do dono (docs/STEAM.md).
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { parseBuildWindowsArgs } = require("../lib/build-cli.cjs");
const { forbiddenInDepot, forbiddenInPackageSource } =
  require("../lib/depot-guard.cjs");

const desktopDir = path.resolve(__dirname, "..");
const rootDir = path.resolve(desktopDir, "..");

// Plano puro (testável): comandos na ordem, com cwd relativo ao repo.
function planSteps({ channel = "beta" } = {}) {
  if (!["beta", "release"].includes(channel))
    throw new Error(`canal inválido p/ build Windows: ${channel} (use beta ou release)`);
  return [
    { cwd: ".", cmd: "npm", args: ["install", "--no-audit", "--no-fund"], why: "deps do jogo" },
    { cwd: ".", cmd: "npm", args: ["run", "build"], why: "dist do Vite" },
    { cwd: "desktop", cmd: "npm", args: ["install", "--no-audit", "--no-fund"], why: "deps do shell" },
    { cwd: "desktop", cmd: "npm", args: ["run", "check"], why: "testes da lane desktop" },
    { cwd: "desktop", cmd: "npm", args: ["run", "dist:win"], why: "electron-builder --win dir" },
  ];
}


function walk(dir, base = dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, acc);
    else acc.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return acc;
}

function main() {
  let channel, dryRun;
  try {
    ({ channel, dryRun } = parseBuildWindowsArgs(process.argv.slice(2), process.env));
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`);
    process.exit(2);
  }
  // Fonte do pacote antes de qualquer passo: com asar, o walk do
  // depot pronto não enxerga steam_appid.txt/DLL dentro do asar.
  const forbiddenSource = forbiddenInPackageSource(desktopDir);
  if (forbiddenSource.length) {
    console.error(`ERRO: arquivo proibido na fonte do pacote: ${forbiddenSource.join(", ")}`);
    process.exit(1);
  }
  const steps = planSteps({ channel });
  const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, "package.json"), "utf8"));
  const buildInfo = {
    version: pkg.version,
    channel,
    buildSha: process.env.GITHUB_SHA || process.env.ARCA_BUILD_SHA || null,
    builtAt: new Date().toISOString(),
  };

  console.log(`build Windows: versão ${pkg.version}, canal ${channel}` +
    (buildInfo.buildSha ? `, sha ${buildInfo.buildSha.slice(0, 7)}` : ""));
  for (const step of steps)
    console.log(`  [${step.cwd}] ${step.cmd} ${step.args.join(" ")}  # ${step.why}`);
  if (dryRun) { console.log("dry-run: nada executado."); return; }
  if (process.platform !== "win32")
    console.warn("aviso: fora do Windows o electron-builder pode falhar ou gerar pacote inválido; o caminho suportado é windows-latest.");

  // build-info.json ao lado do shell (dev) e, depois, dentro do depot.
  fs.writeFileSync(path.join(desktopDir, "build-info.json"),
    JSON.stringify(buildInfo, null, 2));

  for (const step of steps) {
    console.log(`\n> (${step.cwd}) ${step.cmd} ${step.args.join(" ")}`);
    const result = spawnSync(step.cmd, step.args, {
      cwd: path.resolve(rootDir, step.cwd),
      stdio: "inherit",
      shell: process.platform === "win32", // npm é .cmd no Windows
      env: { ...process.env, ARCA_CHANNEL: channel },
    });
    if (result.status !== 0) {
      console.error(`FALHOU: ${step.cmd} ${step.args.join(" ")} (exit ${result.status})`);
      process.exit(result.status || 1);
    }
  }

  const depot = path.join(desktopDir, "release", "win-unpacked");
  const exe = path.join(depot, "Arca de Noe.exe");
  if (!fs.existsSync(exe)) {
    console.error(`ERRO: executável não gerado em ${exe}`);
    process.exit(1);
  }
  const files = walk(depot);
  const forbidden = forbiddenInDepot(files);
  if (forbidden.length) {
    console.error(`ERRO: arquivo proibido no depot: ${forbidden.join(", ")}`);
    process.exit(1);
  }
  fs.writeFileSync(path.join(depot, "build-info.json"),
    JSON.stringify(buildInfo, null, 2));
  const sizeMb = files.reduce((sum, f) =>
    sum + fs.statSync(path.join(depot, f)).size, 0) / 1e6;
  console.log(`\ndepot pronto: ${depot}`);
  console.log(`${files.length} arquivos, ${sizeMb.toFixed(1)} MB, exe ${(fs.statSync(exe).size / 1e6).toFixed(1)} MB`);
  console.log("próximo passo (manual, dono): upload via SteamPipe p/ branch beta.");
}

if (require.main === module) main();
module.exports = { planSteps, forbiddenInDepot };
