// Frente 8 (QA) rodada 7: timeout do gate mata a árvore inteira.
// Regressão da rodada 6: spawnSync matava só o filho direto e os workers
// vitest órfãos seguiam consumindo CPU, saturando a VM.
import { describe, expect, it } from "vitest"
import { runCommand, laneOf, shardFiles, discoverTestFiles, discoverDesktopTestFiles, gateTmpDir, buildEnv, smokeFailureFile, desktopTestArgs, desktopTestProblems, shardReportProblems, parseGateArgs, GATE_STEPS, assetsCheckArgs, assetsFailureFile } from "./qa-gate.mjs"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const alive = (pid) => {
  try { process.kill(pid, 0); return true } catch { return false }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

describe("qa-gate runCommand", () => {
  it("timeout mata filho e neto (grupo de processos), sem órfão", async () => {
    // Filho imprime o pid do neto e ambos dormem muito além do timeout.
    const script = `
      const { spawn } = require("node:child_process");
      const neto = spawn(process.execPath, ["-e", "setTimeout(()=>{},60000)"]);
      console.log("NETO=" + neto.pid);
      setTimeout(()=>{}, 60000);
    `
    // Timeout folgado p/ o filho subir e imprimir o pid mesmo com a VM
    // saturada pelas lanes paralelas (1,5s já estourou antes do NETO=
    // e o teste caía em NaN sem provar nada — Agente 4, 18:42 UTC).
    const result = await runCommand(process.execPath, ["-e", script],
      { timeout: 6_000, killGraceMs: 500 })
    expect(result.timedOut).toBe(true)
    const netoPid = Number(result.out.match(/NETO=(\d+)/)?.[1])
    expect(netoPid).toBeGreaterThan(0)
    // SIGTERM no grupo derruba os dois; dá uma folga curta p/ o SO colher.
    for (let i = 0; i < 20 && alive(netoPid); i++) await sleep(100)
    expect(alive(netoPid)).toBe(false)
  }, 20_000)

  it("comando rápido devolve código e saída sem timeout", async () => {
    const result = await runCommand(process.execPath, ["-e", "console.log('oi')"],
      { timeout: 10_000 })
    expect(result.code).toBe(0)
    expect(result.timedOut).toBe(false)
    expect(result.out).toContain("oi")
  }, 15_000)

  it("temporários do gate fora do /tmp (tmpfs cheio = ENOSPC)", async () => {
    const dir = gateTmpDir()
    expect(dir).not.toBe("/tmp")
    expect(dir.startsWith("/tmp/")).toBe(false)
    expect(existsSync(dir)).toBe(true)
    const result = await runCommand(process.execPath,
      ["-e", "console.log(process.env.TMPDIR)"], { timeout: 10_000 })
    expect(result.out.trim()).toBe(dir)
  }, 15_000)

  it("shardFiles cobre todos os arquivos uma vez, balanceado e determinístico", () => {
    const files = Array.from({ length: 85 }, (_, i) => ({ file: `src/t${i}.test.ts`, bytes: 1000 + i * 37 }))
    const shards = shardFiles(files, 8)
    expect(shards).toHaveLength(8)
    const all = shards.flatMap((s) => s.files)
    expect(new Set(all).size).toBe(85)
    expect([...all].sort()).toEqual(files.map((f) => f.file).sort())
    const loads = shards.map((s) => s.bytes)
    expect(Math.max(...loads) / Math.min(...loads)).toBeLessThan(1.2)
    expect(shardFiles(files, 8)).toEqual(shards)
    expect(shardFiles(files.slice(0, 3), 8)).toHaveLength(3)
  })

  it("discoverTestFiles acha a suíte raiz sem desktop", () => {
    const files = discoverTestFiles()
    expect(files.length).toBeGreaterThan(50)
    expect(files.every((f) => /\.(test|spec)\.(c|m)?[jt]sx?$/.test(f.file))).toBe(true)
    expect(files.some((f) => f.file.startsWith("desktop/"))).toBe(false)
    expect(files.some((f) => f.file === "scripts/qa-gate.test.mjs")).toBe(true)
  })

  it("discoverTestFiles tem o alcance do include do vitest", () => {
    // O vitest coleta **/*.{test,spec}.?(c|m)[jt]s?(x) (só desktop/**
    // excluído): arquivo fora da regex antiga rodava no npm test/CI
    // mas nunca nas fatias do gate, que fechava verde sem ele.
    const cache = fileURLToPath(new URL("../node_modules/.cache/", import.meta.url))
    mkdirSync(cache, { recursive: true })
    const base = mkdtempSync(join(cache, "qa-gate-raiz-"))
    try {
      for (const p of ["src/a.test.ts", "src/b.spec.ts", "src/c.test.cjs",
        "src/d.test.jsx", "src/e.test.mts", "scripts/f.spec.mjs",
        "src/notas.txt", "desktop/tests/g.test.cjs",
        // Fora de src/scripts o vitest também coleta (include é a
        // raiz, só desktop/** excluído): concepts/docs/vendor/raiz
        // rodavam no npm test/CI mas nunca nas fatias do gate.
        "concepts/h.test.ts", "docs/i.spec.ts", "vendor/j.test.ts",
        "k.test.ts",
        // Fora da suíte: dist/node_modules/desktop e scratch oculto
        // (.tmp-* das lanes) nunca entram, mesmo com .test. no nome.
        "dist/l.test.ts", "node_modules/m.test.ts",
        ".tmp-lane/n.test.ts", ".github/o.test.ts"]) {
        mkdirSync(join(base, p, ".."), { recursive: true })
        writeFileSync(join(base, p), "")
      }
      expect(discoverTestFiles(base).map((f) => f.file)).toEqual([
        "concepts/h.test.ts", "docs/i.spec.ts", "k.test.ts",
        "scripts/f.spec.mjs", "src/a.test.ts", "src/b.spec.ts",
        "src/c.test.cjs", "src/d.test.jsx", "src/e.test.mts",
        "vendor/j.test.ts",
      ])
    } finally {
      rmSync(base, { recursive: true, force: true })
    }
  })

  it("build do gate é enxugado padrão; sem enxugar só diagnóstico", () => {
    // Plugins religados passaram no smoke de produção (2026-12-16,
    // JS 1.351.833 B < teto, 0 erros): o gate builda a enxugada e o
    // smoke obrigatório continua decidindo. Sem enxugar é opt-out
    // de diagnóstico explícito, nunca o padrão silencioso.
    expect(buildEnv({}).ARCA_SEM_ENXUGAR).toBe("0")
    expect(buildEnv({ ARCA_SEM_ENXUGAR: "1" }).ARCA_SEM_ENXUGAR).toBe("0")
    expect(buildEnv({ QA_BUILD_SEM_ENXUGAR: "1" }).ARCA_SEM_ENXUGAR).toBe("1")
    // Valor inválido não cai em silêncio p/ enxugado: quem pediu
    // diagnóstico com "sim" buildaria outra coisa achando que não
    // enxugou (mesma classe do QA_FRAME_STRICT=sim, qa-env).
    expect(buildEnv({ QA_BUILD_SEM_ENXUGAR: "0" }).ARCA_SEM_ENXUGAR).toBe("0")
    expect(() => buildEnv({ QA_BUILD_SEM_ENXUGAR: "sim" }))
      .toThrow(/QA_BUILD_SEM_ENXUGAR.*esperado 0 ou 1/)
  })

  it("smoke: console é config de build; infra/timeout é do QA", () => {
    expect(smokeFailureFile("console: i.$$V is not a function")).toBe("vite.config.ts")
    expect(smokeFailureFile("exceção: spread is not defined")).toBe("vite.config.ts")
    expect(smokeFailureFile("timeout esperando botão 'Novo jogo' no título"))
      .toBe("scripts/qa-smoke-producao.mjs")
    expect(smokeFailureFile("Chromium não encontrado")).toBe("scripts/qa-smoke-producao.mjs")
    expect(smokeFailureFile(
      "HUD padrão incoerente: objetivo fantasma da obra fora do modo construção",
    )).toBe("src/arca/ArcaPage.tsx")
    expect(smokeFailureFile(
      "cena preta/invisível no screenshot do smoke: brilho médio 0.4 < 20",
    )).toBe("src/arca/ArcaScene.tsx")
    expect(smokeFailureFile(
      "cena plana/sem detalhe no screenshot do smoke: desvio central 0.0 < 7",
    )).toBe("src/arca/ArcaScene.tsx")
    expect(smokeFailureFile("screenshot do smoke ilegível: PNG truncado"))
      .toBe("scripts/qa-smoke-producao.mjs")
    // Asset ausente registrado pelo servidor QA é build/dist
    // incompleto, não infra do smoke.
    expect(smokeFailureFile("asset ausente no dist (404): /assets/ausente.glb"))
      .toBe("vite.config.ts")
  })

  it("suíte desktop roda no gate e no CI (não só manual)", () => {
    // desktop/tests é node:test, fora do vitest raiz: sem passo
    // próprio, press/loja/hardware apodrecem com verify verde.
    // Arquivos descobertos explicitamente: glob cru que não casa
    // nada fecha verde com 0 testes (provado 2026-12-16).
    const files = discoverDesktopTestFiles()
    expect(files.length).toBeGreaterThan(0)
    expect(files.every((f) => /^desktop\/tests\/[\w./-]+\.test\.cjs$/.test(f))).toBe(true)
    // JUnit forçado: é o formato que atribui cada teste ao arquivo
    // (skip isolado e pseudo-teste de arquivo vazio ficam legíveis).
    expect(desktopTestArgs(files)).toEqual(
      ["--test", "--test-reporter=junit", ...files])
    const ci = readFileSync(
      new URL("../.github/workflows/ci.yml", import.meta.url), "utf8")
    expect(ci).toContain("node scripts/qa-gate.mjs --only=desktop")
    expect(ci).not.toContain('node --test "desktop/tests/*.test.cjs"')
  })

  it("contratos dos GLBs rodam no gate e no CI (não só manual)", () => {
    // optimize-assets --check prova porta/nomes andáveis da
    // colisão/legados/draw calls do join; budget (tamanho) e
    // smoke (cena abre) não provam nenhum deles. Sem passo
    // próprio, GLB quebrado fechava gate e verify verdes.
    expect(GATE_STEPS).toContain("assets")
    expect(parseGateArgs(["--only=assets"]).only).toEqual(["assets"])
    expect(assetsCheckArgs()).toEqual(
      ["scripts/optimize-assets.mjs", "--check"])
    expect(assetsFailureFile(
      "Error: arca-exterior-runtime-v1: contrato quebrado, nada gravado. walkableNames: 142 -> 0"))
      .toBe("public/assets/arca/arca-exterior-runtime-v1.glb")
    expect(assetsFailureFile("Error: ENOENT concepts/arca"))
      .toBe("scripts/optimize-assets.mjs")
    const gate = readFileSync(new URL("./qa-gate.mjs", import.meta.url), "utf8")
    expect(gate).toContain('want("assets")')
    const ci = readFileSync(
      new URL("../.github/workflows/ci.yml", import.meta.url), "utf8")
    expect(ci).toContain("node scripts/qa-gate.mjs --only=assets")
  })

  it("descoberta desktop vazia é lista vazia (gate reprova, não verde com 0)", () => {
    const cache = fileURLToPath(new URL("../node_modules/.cache/", import.meta.url))
    mkdirSync(cache, { recursive: true })
    const base = mkdtempSync(join(cache, "qa-gate-desktop-"))
    try {
      // Sem desktop/tests: nada descoberto.
      expect(discoverDesktopTestFiles(base)).toEqual([])
      const tests = join(base, "desktop", "tests")
      mkdirSync(join(tests, "sub"), { recursive: true })
      writeFileSync(join(tests, "b.test.cjs"), "")
      writeFileSync(join(tests, "a.test.cjs"), "")
      writeFileSync(join(tests, "notas.txt"), "")
      writeFileSync(join(tests, "sub", "c.test.cjs"), "")
      // Recursivo e ordenado: teste em subpasta também roda — só o
      // topo o pularia em silêncio com o gate verde.
      expect(discoverDesktopTestFiles(base)).toEqual([
        "desktop/tests/a.test.cjs", "desktop/tests/b.test.cjs",
        "desktop/tests/sub/c.test.cjs",
      ])
    } finally {
      rmSync(base, { recursive: true, force: true })
    }
  })

  it("arquivo de teste sem teste executado não fecha verde", () => {
    // Desktop: arquivo .test.cjs vazio/só skip vira pseudo-teste com
    // o nome do caminho e node --test sai 0 (provado 2026-12-16) —
    // esvaziar press/loja/hardware fecharia o gate verde sem prova.
    const files = ["desktop/tests/a.test.cjs", "desktop/tests/b.test.cjs"]
    const junit = (cases, tests, pass, skipped = 0) => [
      '<?xml version="1.0" encoding="utf-8"?>', "<testsuites>",
      ...cases,
      `<!-- tests ${tests} -->`, `<!-- pass ${pass} -->`,
      "<!-- fail 0 -->", `<!-- skipped ${skipped} -->`,
      "<!-- todo 0 -->", "</testsuites>",
    ].join("\n")
    const caso = (name, file, child = null) => child
      ? `<testcase name="${name}" classname="test" ` +
        `file="/repo/${file}">${child}</testcase>`
      : `<testcase name="${name}" classname="test" file="/repo/${file}"/>`
    // Arquivo vazio: pseudo-teste com o nome do caminho.
    expect(desktopTestProblems(junit([
      caso("real", files[0]), caso(files[1], files[1]),
    ], 2, 2), files)).toEqual([
      "desktop/tests/b.test.cjs sem nenhum teste executado " +
      "(arquivo vazio ou só com skip/todo)",
    ])
    // Arquivo só com skip dentro de suíte verde também não prova nada.
    expect(desktopTestProblems(junit([
      caso("real", files[0]),
      caso("pulado", files[1], '<skipped type="skipped"/>'),
    ], 2, 1, 1), files)).toEqual([
      "desktop/tests/b.test.cjs sem nenhum teste executado " +
      "(arquivo vazio ou só com skip/todo)",
    ])
    expect(desktopTestProblems(junit([
      caso("real", files[0]), caso("outra", files[1]),
    ], 2, 2), files)).toEqual([])
    // Sem resumo JUnit legível não dá p/ afirmar que algo rodou.
    expect(desktopTestProblems(caso("real", files[0]), files))
      .toEqual(["saída desktop sem resumo JUnit legível (tests/pass)"])
    expect(desktopTestProblems(junit([
      caso("pulado", files[0], '<skipped type="skipped"/>'),
      caso("pulado", files[1], '<skipped type="skipped"/>'),
    ], 2, 0, 2), files)).toContain(
      "suíte desktop sem nenhum teste passado (só skip/todo)")

    // Vitest: fatia só com skip sai 0; e arquivo esvaziado/pulado
    // dentro de fatia verde some sem vermelho. Cada arquivo da
    // fatia precisa constar no relatório com ≥1 teste passado.
    const shard = ["src/a.test.ts", "src/b.test.ts"]
    const suite = (name, statuses) => ({
      name, status: "passed",
      assertionResults: statuses.map((status) => ({ status })),
    })
    expect(shardReportProblems({
      numTotalTests: 3, numPassedTests: 2,
      testResults: [suite("src/a.test.ts", ["passed", "passed"]),
        suite("src/b.test.ts", ["skipped"])],
    }, shard)).toEqual([
      "src/b.test.ts sem nenhum teste passado na fatia " +
      "(arquivo vazio ou só com skip/todo)",
    ])
    expect(shardReportProblems({
      numTotalTests: 2, numPassedTests: 2,
      testResults: [suite("src/a.test.ts", ["passed"]),
        suite("src/b.test.ts", ["passed"])],
    }, shard)).toEqual([])
    expect(shardReportProblems(null, shard)).toEqual([
      "relatório JSON da fatia ausente/ilegível — " +
      "não dá p/ afirmar que os testes rodaram",
    ])
    expect(shardReportProblems({
      numTotalTests: 1, numPassedTests: 1,
      testResults: [suite("src/a.test.ts", ["passed"])],
    }, shard)).toContain(
      "src/b.test.ts ausente do relatório da fatia")
  })

  it("CLI inválida nunca vira gate verde sem executar passo", () => {
    // Regressão 2026-12-16: --only=smoke (passo inexistente) e
    // --only= saíam 0 com "GATE OK" e zero passos; --report sem
    // caminho disparava o gate inteiro em vez de erro de uso.
    expect(parseGateArgs([
      "--only=budget,smoke-producao", "--json", "--report", "relatorio.json",
      "--shards=4", "--only-shard=2", "--shard-timeout=30",
    ])).toMatchObject({
      only: ["budget", "smoke-producao"], jsonOut: true,
      reportPath: "relatorio.json", shardCount: 4, onlyShard: 2,
      shardTimeoutMs: 30_000,
    })
    expect(() => parseGateArgs(["--only=smoke"])).toThrow(/passo desconhecido.*smoke/)
    expect(() => parseGateArgs(["--only="])).toThrow(/--only.*vazio/)
    expect(() => parseGateArgs(["--only"])).toThrow(/--only.*valor/)
    expect(() => parseGateArgs(["--report"])).toThrow(/--report.*caminho/)
    expect(() => parseGateArgs(["--desconhecido"])).toThrow(/argumento desconhecido/)
    expect(() => parseGateArgs(["--shards=0"])).toThrow(/--shards/)
    expect(() => parseGateArgs(["--shards=2", "--only-shard=3"]))
      .toThrow(/--only-shard.*--shards/)
  })

  it("laneOf atribui arquivos às frentes donas", () => {
    expect(laneOf("src/game/state.ts")).toContain("4 gameplay")
    expect(laneOf("scripts/qa-gate.mjs")).toContain("8 QA")
    expect(laneOf("src/arca/animal-silhouettes.ts")).toContain("3 animais")
    expect(laneOf("src/arca/construction-play.test.ts")).toContain("1 assets")
  })
})
