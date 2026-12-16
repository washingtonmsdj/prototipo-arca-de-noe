// Imprime o roteiro de prova em hardware p/ o dono (rodada 25).
// Uso: node desktop/scripts/hardware-test-plan.cjs > folha.md
// Só imprime: não mede nada e não declara resultado.
const { renderHardwareTestPlan } = require("../lib/hardware-test-plan.cjs");
const { parseNoArgs } = require("../lib/build-cli.cjs");

if (require.main === module) {
  try {
    parseNoArgs("hardware-test-plan.cjs", process.argv.slice(2));
  } catch (err) { console.error(err.message); process.exit(2); }
  console.log(renderHardwareTestPlan());
}
module.exports = { renderHardwareTestPlan };
