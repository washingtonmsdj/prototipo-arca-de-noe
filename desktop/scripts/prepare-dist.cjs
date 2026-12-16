// Prepara desktop/app-dist a partir do dist do Vite (../dist).
// Build de lançamento: entrada /arca; laboratório (chunk App-*.js) e o kit
// modular legado (não carregado) ficam FORA do pacote desktop.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { resolveEdition, limitsFor } = require("../lib/edition.cjs");
const { CEILINGS } = require("../lib/build-budget.cjs");
const { parsePrepareDistArgs } = require("../lib/build-cli.cjs");

const desktopDir = path.resolve(__dirname, "..");
const srcDist = path.resolve(desktopDir, "..", "dist");
const outDir = path.join(desktopDir, "app-dist");

const EXCLUDE = [
  /^assets\/App-[^/]+\.js$/, // laboratório (home) — chunk lazy, nunca carregado em /arca
  /^assets\/arca\/arca-modular-v1\.glb$/, // kit legado, escala errada, não carregado
];

function walk(dir, base = dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, acc);
    else acc.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return acc;
}

// Plano puro (testável): separa o que entra no pacote do que fica fora.
function plan(files) {
  const kept = files.filter((f) => !EXCLUDE.some((re) => re.test(f)));
  const dropped = files.filter((f) => !kept.includes(f));
  return { kept, dropped };
}

// Integridade do pacote (Agente 4, 2026-12-16): o prepare-dist
// copiava o dist que estivesse em disco sem conferir nada além do
// chunk ArcaPage — dist sem enxugar (diagnóstico, acima do teto),
// referência quebrada no index ou GLB velho divergente do public/
// entrava no pacote desktop com exit 0, e o erro só aparecia no
// jogo empacotado. Mesma régua do qa-budget, aplicada ao que ENTRA
// no pacote (kept), antes de copiar e também no --dry-run.
function distProblems({ indexHtml, kept, publicSha256 }) {
  const problems = [];
  const byFile = new Map(kept.map((f) => [f.file, f]));
  for (const m of indexHtml.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const ref = m[1];
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(ref) || ref.startsWith("data:")) continue;
    const rel = ref.replace(/^\//, "").split(/[?#]/)[0];
    if (rel && !byFile.has(rel))
      problems.push(`index.html referencia ${ref}, fora do pacote desktop`);
  }
  const js = kept.filter((f) => /\.(?:js|mjs)$/.test(f.file));
  const jsBytes = js.reduce((sum, f) => sum + f.bytes, 0);
  if (jsBytes === 0)
    problems.push("nenhum JS embarcado no pacote desktop");
  else if (jsBytes > CEILINGS.shippedJsBytes)
    problems.push(
      `JS embarcado ${jsBytes} B acima do teto aprovado de ` +
      `${CEILINGS.shippedJsBytes} B — dist sem enxugar/diagnóstico não empacota`);
  for (const f of js)
    if (f.bytes === 0) problems.push(`chunk vazio no pacote: ${f.file}`);
  for (const f of kept.filter((f) => f.file.endsWith(".glb"))) {
    const expected = publicSha256[f.file];
    if (!expected)
      problems.push(`GLB sem par em public/: ${f.file}`);
    else if (f.sha256 !== expected)
      problems.push(`GLB diverge do public/ (dist velho?): ${f.file}`);
  }
  return problems;
}

const sha256File = (file) =>
  crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

// Edição declarada por flag: --edition demo|full (padrão full).
// Valor inválido aborta: demo nunca nasce de erro de digitação.
function editionFromArgv(argv) {
  return resolveEdition(parsePrepareDistArgs(argv.slice(2)).edition);
}

function main() {
let dryRun, edition;
try {
  ({ dryRun, edition } = parsePrepareDistArgs(process.argv.slice(2)));
} catch (error) {
  console.error(`FALHA de uso: ${error.message}`);
  process.exit(2);
}
if (!fs.existsSync(path.join(srcDist, "index.html"))) {
  console.error(`dist não encontrado em ${srcDist}. Rode "npm run build" na raiz primeiro.`);
  process.exit(1);
}

const files = walk(srcDist);
const { kept, dropped } = plan(files);
const size = (list) =>
  list.reduce((sum, f) => sum + fs.statSync(path.join(srcDist, f)).size, 0);

console.log(`dist: ${files.length} arquivos, ${(size(files) / 1e6).toFixed(1)} MB`);
console.log(`fora do pacote desktop: ${dropped.join(", ") || "(nada)"} (${(size(dropped) / 1e6).toFixed(1)} MB)`);
console.log(`pacote desktop: ${kept.length} arquivos, ${(size(kept) / 1e6).toFixed(1)} MB`);
console.log(`edição: ${edition}`);

if (!kept.some((f) => /^assets\/ArcaPage-[^/]+\.js$/.test(f))) {
  console.error("ERRO: chunk ArcaPage não está no dist — build desatualizado?");
  process.exit(1);
}
const keptEntries = kept.map((f) => ({
  file: f,
  bytes: fs.statSync(path.join(srcDist, f)).size,
  ...(f.endsWith(".glb") ? { sha256: sha256File(path.join(srcDist, f)) } : {}),
}));
const publicSha256 = {};
for (const f of kept.filter((f) => f.endsWith(".glb"))) {
  const counterpart = path.resolve(desktopDir, "..", "public", f);
  if (fs.existsSync(counterpart)) publicSha256[f] = sha256File(counterpart);
}
const problems = distProblems({
  indexHtml: fs.readFileSync(path.join(srcDist, "index.html"), "utf8"),
  kept: keptEntries,
  publicSha256,
});
if (problems.length > 0) {
  for (const problem of problems) console.error(`ERRO: ${problem}`);
  console.error("dist não empacota assim — rode a build enxugada padrão e o gate antes.");
  process.exit(1);
}
if (dryRun) return;

fs.rmSync(outDir, { recursive: true, force: true });
for (const f of kept) {
  const dest = path.join(outDir, f);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(srcDist, f), dest);
}
fs.writeFileSync(
  path.join(outDir, "build-manifest.json"),
  JSON.stringify({
    entry: "/arca", edition, limits: limitsFor(edition),
    files: kept.length, bytes: size(kept), dropped,
  }, null, 2),
);
console.log(`app-dist pronto em ${outDir}`);
}

if (require.main === module) main();
module.exports = { EXCLUDE, plan, editionFromArgv, distProblems };
