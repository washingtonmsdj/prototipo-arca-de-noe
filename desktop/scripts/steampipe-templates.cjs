// Gera os VDFs do SteamPipe a partir de IDs REAIS do dono (rodada 16).
// Uso: node desktop/scripts/steampipe-templates.cjs \
//        --app-id <id> --depot-id <id> [--desc "texto"] [--out <pasta>]
// Sem --out, só imprime. Com --out, grava app_build_<id>.vdf e
// depot_build_<id>.vdf na pasta indicada (fora do repo: contém os
// IDs reais do dono). Não faz upload; preview=1 e setlive vazio.
const fs = require("node:fs");
const path = require("node:path");
const { steamPipeFiles } = require("../lib/steampipe-templates.cjs");
const { parseSteampipeArgs } = require("../lib/build-cli.cjs");

function main() {
  let args;
  try {
    args = parseSteampipeArgs(process.argv.slice(2));
  } catch (err) { console.error(err.message); process.exit(2); }
  let files;
  try {
    files = steamPipeFiles({
      appId: args.appId,
      depotId: args.depotId,
      desc: args.desc,
    });
  } catch (err) {
    console.error(err.message);
    console.error("Uso: --app-id <id real> --depot-id <id real> [--desc texto] [--out pasta]");
    process.exit(1);
  }
  const out = args.out;
  for (const [name, content] of Object.entries(files)) {
    if (out) {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, name), content);
      console.log(`gravado: ${path.join(out, name)}`);
    } else {
      console.log(`--- ${name} ---`);
      console.log(content);
    }
  }
  console.log("Upload continua manual (steamcmd) e nada vai ao ar: " +
    "preview ligado, setlive vazio, promover é passo posterior.");
}

if (require.main === module) main();
