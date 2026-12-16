"use strict";

// `node --check` em todo .cjs fonte do desktop, por descoberta
// (lib/check-syntax.cjs). Sem argumentos: desconhecido é erro de
// uso exit 2 antes de conferir qualquer coisa.

const path = require("node:path");
const { parseNoArgs } = require("../lib/build-cli.cjs");
const { checkSyntax } = require("../lib/check-syntax.cjs");

function main() {
  try {
    parseNoArgs("check-syntax.cjs", process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  const root = path.join(__dirname, "..");
  let result;
  try {
    result = checkSyntax(root);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  for (const failure of result.failures)
    console.error(`SINTAXE QUEBRADA ${failure.file}\n${failure.stderr}`);
  if (result.failures.length > 0) process.exit(1);
  console.log(`sintaxe desktop OK (${result.files.length} arquivos .cjs)`);
}

if (require.main === module) main();
