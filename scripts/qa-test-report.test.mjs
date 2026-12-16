// Agente 4 (2026-12-16): o verify do CI rodava `npm test` cru e
// arquivo só com skip fechava verde sem executar — a régua de
// ≥1 teste passado por arquivo descoberto valia só nas fatias do
// gate. O conferente aplica a mesma régua ao relatório do CI.
import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { parseTestReportArgs, testReportProblems } from "./qa-test-report.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const suite = (name, statuses) => ({
  name: join(root, name),
  assertionResults: statuses.map((status) => ({ status })),
})

describe("qa-test-report", () => {
  it("CLI estrita: exatamente um caminho, sem flag", () => {
    expect(parseTestReportArgs(["relatorio.json"])).toBe("relatorio.json")
    for (const argv of [[], ["a.json", "b.json"], ["--json"], [""]])
      expect(() => parseTestReportArgs(argv)).toThrow()
  })

  it("arquivo só com skip reprova mesmo com o resto verde", () => {
    const report = { testResults: [
      suite("src/ok.test.ts", ["passed"]),
      suite("src/vazio.test.ts", ["skipped"]),
    ] }
    expect(testReportProblems(report,
      ["src/ok.test.ts", "src/vazio.test.ts"]))
      .toEqual([expect.stringContaining("src/vazio.test.ts")])
  })

  it("arquivo descoberto ausente do relatório reprova", () => {
    const report = { testResults: [suite("src/ok.test.ts", ["passed"])] }
    expect(testReportProblems(report,
      ["src/ok.test.ts", "src/sumiu.test.ts"]))
      .toEqual([expect.stringContaining("src/sumiu.test.ts")])
  })

  it("relatório ilegível e zero descoberto reprovam", () => {
    expect(testReportProblems(null, ["src/ok.test.ts"])).toHaveLength(1)
    expect(testReportProblems({ testResults: [] }, [])).toHaveLength(1)
  })

  it("tudo passado fecha sem problema", () => {
    const report = { testResults: [
      suite("src/ok.test.ts", ["passed", "skipped"]),
    ] }
    expect(testReportProblems(report, [{ file: "src/ok.test.ts" }]))
      .toEqual([])
  })

  it("CI confere o relatório em vez de npm test cru", () => {
    const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8")
    expect(ci).toContain("--reporter=json")
    expect(ci).toContain("node scripts/qa-test-report.mjs")
    expect(ci).not.toMatch(/^\s*- run: npm test\s*$/m)
  })
})
