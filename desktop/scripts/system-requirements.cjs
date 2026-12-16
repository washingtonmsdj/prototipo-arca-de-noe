"use strict";

// Imprime os requisitos provisórios (rodada 26) e, se desktop/app-dist
// existir, reconfere o tamanho do conteúdo medido contra o snapshot.

const fs = require("node:fs");
const path = require("node:path");
const {
  MEASURED,
  measureContentDir,
  renderSystemRequirements,
} = require("../lib/system-requirements.cjs");

const { langArgsOrExit } = require("../lib/build-cli.cjs");
const { lang } = langArgsOrExit(
  "system-requirements.cjs", process.argv.slice(2));
process.stdout.write(renderSystemRequirements(lang));

const appDist = path.join(__dirname, "..", "app-dist");
if (fs.existsSync(appDist)) {
  const m = measureContentDir(appDist);
  const mib = (b) => (b / 1048576).toFixed(2);
  console.log(
    `\napp-dist agora: ${m.files} arquivos, ${m.contentBytes} bytes (${mib(m.contentBytes)} MiB), ` +
      `GLB ${mib(m.glbBytes)} MiB, JS ${mib(m.jsBytes)} MiB, gzip ${mib(m.gzipBytes)} MiB ` +
      `(snapshot ${MEASURED.date}: ${MEASURED.contentBytes} bytes).`
  );
  if (m.contentBytes !== MEASURED.contentBytes) {
    console.log("Snapshot desatualizado: atualizar MEASURED em lib/system-requirements.cjs.");
  }
} else {
  console.log("\napp-dist ausente: rode prepare-dist p/ reconferir o conteúdo.");
}
