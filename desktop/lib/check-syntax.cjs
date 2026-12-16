"use strict";

// Sintaxe desktop por descoberta (Agente 4, 2026-12-16): o
// `npm run check` era uma cadeia manual de 69 `node --check` no
// package.json — arquivo .cjs novo fora da lista nunca tinha a
// sintaxe conferida e o check fechava verde mesmo com ele quebrado
// (provado: arquivo novo com erro de sintaxe, lista inteira exit 0).
// Mesma classe do glob desktop sem casamento e da descoberta do
// gate: aqui descobre recursivo e zero descoberto reprova.
// Fora da descoberta: tests (rodam no passo desktop do gate, que
// já reprova zero) e saída gerada (app-dist/release*), que é cópia
// do prepare-dist, não fonte.
// A conferência roda na suíte desktop (teste da raiz real), não só
// no `npm run check` manual: main.cjs/preload.cjs e os impressores
// de scripts/ nenhum teste carrega (Electron fora da suíte), então
// sintaxe quebrada neles fechava gate e CI verdes com o jogo sem
// boot (provado 2026-12-16 em cópia isolada: main.cjs quebrado,
// teste focado 4/4 verde, `node --check` exit 1).

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const EXCLUDED_DIRS = new Set([
  "node_modules", "tests", "app-dist", "release", "release-demo",
]);

function discoverSyntaxFiles(root) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.name.endsWith(".cjs")) {
        found.push(path.relative(root, path.join(dir, entry.name)));
      }
    }
  };
  walk(root);
  return found.sort();
}

// Compila sem executar, com o wrapper CommonJS do Node: mesma
// semântica do `node --check` (return de topo e shebang valem),
// sem spawn por arquivo — 71 spawns sequenciais custavam ~16 s sob
// carga e a suíte desktop precisa caber no gate.
function compileCommonJs(file) {
  let code = fs.readFileSync(file, "utf8");
  if (code.startsWith("#!")) code = code.slice(code.indexOf("\n") + 1);
  new vm.Script(
    `(function (exports, require, module, __filename, __dirname) { ${code}\n})`,
    { filename: file });
}

function checkSyntax(root, runCheck) {
  const files = discoverSyntaxFiles(root);
  if (files.length === 0)
    throw new Error(`nenhum .cjs descoberto em ${root} — sintaxe sem prova não fecha verde`);
  const failures = [];
  for (const file of files) {
    if (runCheck) {
      const result = runCheck(file);
      if (result.status !== 0)
        failures.push({ file, stderr: String(result.stderr ?? "").trim() });
      continue;
    }
    try {
      compileCommonJs(path.join(root, file));
    } catch (error) {
      failures.push({ file, stderr: String(error?.stack ?? error).trim() });
    }
  }
  return { files, failures };
}

module.exports = { discoverSyntaxFiles, checkSyntax, EXCLUDED_DIRS };
