// Imprime a folha executável do dono no Steamworks (rodada 16).
// Uso: node desktop/scripts/owner-checklist.cjs
// Só imprime: não acessa a Steam e não grava valor nenhum no repo.
const { renderOwnerChecklist } = require("../lib/owner-checklist.cjs");
const { parseNoArgs } = require("../lib/build-cli.cjs");

if (require.main === module) {
  try {
    parseNoArgs("owner-checklist.cjs", process.argv.slice(2));
  } catch (err) { console.error(err.message); process.exit(2); }
  console.log(renderOwnerChecklist());
}
module.exports = { renderOwnerChecklist };
