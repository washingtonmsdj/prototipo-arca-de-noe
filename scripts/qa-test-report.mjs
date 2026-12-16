#!/usr/bin/env node
// Conferente do relatório JSON do vitest (Agente 4, 2026-12-16):
// o verify do CI rodava `npm test` cru, fora da régua do gate —
// arquivo só com skip/todo (ou esvaziado) sai 0 no vitest e o CI
// fechava verde sem executar aquela suíte (provado: arquivo
// skip-only + um ok, exit 0). O gate já exigia ≥1 teste passado
// por arquivo descoberto nas fatias (shardReportProblems); o CI
// mantém o vitest paralelo e confere o relatório com a MESMA
// régua aqui, sem virar fatia sequencial lenta no runner.
// Uso: node scripts/qa-test-report.mjs <relatorio.json>
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { discoverTestFiles, shardReportProblems } from "./qa-gate.mjs"

export const TEST_REPORT_USAGE =
  "Uso: node scripts/qa-test-report.mjs <relatorio.json>"

// CLI estrita, mesma régua dos outros scripts QA: sem caminho,
// caminho repetido ou flag desconhecida é erro de uso (exit 2),
// nunca conferência pulada com exit 0.
export function parseTestReportArgs(argv) {
  if (argv.length !== 1 || !argv[0] || argv[0].startsWith("-"))
    throw new Error("informe exatamente um caminho de relatório JSON")
  return argv[0]
}

export function testReportProblems(report, files = discoverTestFiles()) {
  const names = files.map((f) => (typeof f === "string" ? f : f.file))
  if (names.length === 0)
    return ["nenhum arquivo de teste descoberto na raiz " +
      "(fora desktop/dist/ocultos)"]
  return shardReportProblems(report, names)
}

function main() {
  let path
  try {
    path = parseTestReportArgs(process.argv.slice(2))
  } catch (err) {
    console.error(`ERRO DE USO: ${err.message}\n${TEST_REPORT_USAGE}`)
    return 2
  }
  let report = null
  try {
    report = JSON.parse(readFileSync(path, "utf8"))
  } catch { /* shardReportProblems nomeia o relatório ilegível */ }
  const files = discoverTestFiles()
  const problems = testReportProblems(report, files)
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FALHA: ${problem}`)
    return 1
  }
  console.log(`RELATÓRIO DE TESTES OK — ${files.length} arquivos ` +
    "descobertos, todos com ≥1 teste passado")
  return 0
}

const isMain = process.argv[1] &&
  fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) process.exit(main())
