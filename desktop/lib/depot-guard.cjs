// Guarda do depot: steam_appid.txt e DLL do SDK nunca embarcam.
// O walk do depot pronto não basta: com asar ligado ele só vê
// resources/app.asar (opaco) — um steam_appid.txt largado em
// desktop/steam/ p/ teste local entraria no asar pelos "files" do
// electron-builder sem nenhum readiness ver (readiness só varria
// app-dist). A fonte do pacote é derivada dos próprios "files" do
// desktop/package.json p/ não dessincronizar do que empacota.
const fs = require("node:fs");
const path = require("node:path");

function forbiddenInDepot(files) {
  return files.filter((f) =>
    /(^|\/)steam_appid\.txt$/i.test(f) ||
    (/\.dll$/i.test(f) && /steam/i.test(f)));
}

// Symlink de diretório dentro de "pasta/**" é seguido (stat, não
// Dirent): como arquivo ele escondia o conteúdo do walk e um
// steam_appid.txt atrás do link passava com a guarda dizendo limpo
// (provado 2026-12-16). Ciclo de link não trava a varredura: cada
// diretório real entra uma vez. Link pendurado segue como arquivo
// pelo nome — steam_appid.txt pendurado continua nomeado.
function walk(dir, base, acc, seen = new Set()) {
  let stat;
  try { stat = fs.statSync(dir); } catch { return acc; }
  if (!stat.isDirectory()) return acc;
  const real = fs.realpathSync(dir);
  if (seen.has(real)) return acc;
  seen.add(real);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    let entryStat = null;
    try { entryStat = fs.statSync(full); } catch { /* pendurado */ }
    if (entryStat && entryStat.isDirectory()) walk(full, base, acc, seen);
    else acc.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return acc;
}

// Arquivos que o electron-builder coloca no pacote (asar), relativos
// a desktopDir. Padrão fora de "arquivo" e "pasta/**" é erro nomeado:
// guarda que não entende o padrão não pode fingir que varreu tudo.
function packageSourceFiles(desktopDir) {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(desktopDir, "package.json"), "utf8"));
  const patterns = pkg.build && pkg.build.files;
  if (!Array.isArray(patterns) || patterns.length === 0)
    throw new Error("desktop/package.json sem build.files: fonte do pacote desconhecida");
  const files = [];
  for (const pattern of patterns) {
    if (typeof pattern !== "string" || pattern.startsWith("!"))
      throw new Error(`build.files fora do contrato da guarda do depot: ${pattern}`);
    if (pattern.endsWith("/**")) {
      walk(path.join(desktopDir, pattern.slice(0, -3)), desktopDir, files);
    } else if (pattern.includes("*")) {
      throw new Error(`build.files fora do contrato da guarda do depot: ${pattern}`);
    } else if (fs.existsSync(path.join(desktopDir, pattern))) {
      // Literal que é diretório ("steam" sem /**) não é "arquivo":
      // entrava como um nome só, o conteúdo nunca era varrido e
      // steam/steam_appid.txt embarcava com a guarda dizendo limpo
      // (provado 2026-12-16). Fora do contrato = erro nomeado,
      // igual ao glob que a guarda não entende. Literal ausente
      // segue pulado: pode ser gerado antes do empacotamento.
      if (fs.statSync(path.join(desktopDir, pattern)).isDirectory())
        throw new Error(`build.files fora do contrato da guarda do depot: ${pattern}`);
      files.push(pattern.split(path.sep).join("/"));
    }
  }
  return files;
}

function forbiddenInPackageSource(desktopDir) {
  return forbiddenInDepot(packageSourceFiles(desktopDir));
}

module.exports = { forbiddenInDepot, packageSourceFiles, forbiddenInPackageSource };
