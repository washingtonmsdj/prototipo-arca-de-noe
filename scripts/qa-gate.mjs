#!/usr/bin/env node
// QA integration gate (Frente 8): runs typecheck + tests + build + budget
// (+ optional flow smoke) and attributes every failure to the front that
// owns the file, so coordination charges the right owner instead of
// guessing. Exit 1 if any step is red.
//
// Usage: node scripts/qa-gate.mjs [--flow] [--only typecheck,test,desktop,assets,build,budget,smoke-producao,flow]
// assets é OBRIGATÓRIO: os contratos dos GLBs de runtime (nó da
// porta, nomes andáveis da colisão, recintos legados, teto de draw
// calls do join) só eram conferidos por `npm run assets:check`
// manual — gate e CI fechavam verdes sem eles, e um GLB novo sem
// nome andável quebraria a colisão sem vermelho (Agente 4,
// 2026-12-16). Budget mede tamanho/primitivas e o smoke abre a
// cena; nenhum dos dois prova esses contratos.
// desktop é OBRIGATÓRIO: desktop/tests é node:test, fora do vitest
// raiz — sem passo próprio, press/loja/hardware só rodavam manual
// e apodreciam com o gate verde (Agente 4, 2026-12-16).
// smoke-producao é OBRIGATÓRIO (dist real em Chromium via CDP, novo
// jogo, console limpo, cena visível e com detalhe no screenshot):
// a build enxugada quebrou em navegador real
// com o gate todo verde em 2026-12-16; sem abrir a build, não fecha.
// O passo build usa a build enxugada padrão (npm run build): os
// plugins lean/shorten religados pela lane de produto passaram no
// smoke de produção (2026-12-16, JS 1.351.833 B < teto, 0 erros).
// QA_BUILD_SEM_ENXUGAR=1 é o opt-out de diagnóstico — budget volta
// a ficar vermelho por desenho e o smoke continua decidindo.
//        [--json] [--report <path.json>] [--shards=12] [--shard-timeout=600] [--only-shard=N]
// Tests run in sequential shards (default 12, 1 worker each) so the suite
// closes on a busy VM without needing a quiet window: a slow/hung shard
// times out alone and is attributed, instead of one 30-min all-or-nothing run.
// Lanes (onda Arca): 1 assets · 2 jogador · 3 animais · 4 gameplay ·
// 5 ambiente · 6 UI/save · 7 Steam/desktop · 8 QA/gates.
import { spawn } from "node:child_process"
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, rmSync, readdirSync, statSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { parseQaBoolEnv } from "./qa-env.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")

export const GATE_STEPS = [
  "typecheck", "test", "desktop", "assets", "build", "budget", "smoke-producao", "flow",
]
export const GATE_USAGE =
  "Uso: node scripts/qa-gate.mjs [--flow] " +
  "[--only typecheck,test,desktop,assets,build,budget,smoke-producao,flow] " +
  "[--json] [--report <path.json>] [--shards=12] " +
  "[--shard-timeout=600] [--only-shard=N]"

// CLI estrita (Agente 4, 2026-12-16): passo desconhecido, --only
// vazio/sem valor, --report sem caminho, flag desconhecida ou
// número inválido são erro de uso (exit 2), nunca gate verde com
// zero passos nem gate inteiro disparado por engano. Parse só no
// main: importar o módulo (testes) não lê o argv do vitest.
export function parseGateArgs(argv) {
  const config = {
    only: null, flow: false, jsonOut: false, reportPath: null,
    shardCount: 12, onlyShard: 0, shardTimeoutMs: 600_000, help: false,
  }
  const seen = new Set()
  const claim = (flag) => {
    if (seen.has(flag)) throw new Error(`argumento repetido: ${flag}`)
    seen.add(flag)
  }
  const numeric = {
    "--shards": ["shardCount", 64],
    "--only-shard": ["onlyShard", 64],
    "--shard-timeout": ["shardTimeoutSeconds", 3600],
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === "--help" || arg === "-h") { claim("--help"); config.help = true; continue }
    if (arg === "--flow") { claim(arg); config.flow = true; continue }
    if (arg === "--json") { claim(arg); config.jsonOut = true; continue }
    if (arg === "--only" || arg.startsWith("--only=")) {
      claim("--only")
      const value = arg.startsWith("--only=") ? arg.slice(7) : argv[++i]
      if (value === undefined || value.startsWith("--"))
        throw new Error("--only exige um valor (passos separados por vírgula)")
      const steps = [...new Set(value.split(",").map((s) => s.trim()).filter(Boolean))]
      if (steps.length === 0)
        throw new Error("--only vazio: informe ao menos um passo")
      const unknown = steps.filter((s) => !GATE_STEPS.includes(s))
      if (unknown.length > 0)
        throw new Error(
          `passo desconhecido em --only: ${unknown.join(", ")} ` +
          `(válidos: ${GATE_STEPS.join(", ")})`)
      config.only = steps
      continue
    }
    if (arg === "--report" || arg.startsWith("--report=")) {
      claim("--report")
      const value = arg.startsWith("--report=") ? arg.slice(9) : argv[++i]
      if (!value || value.startsWith("--"))
        throw new Error("--report exige um caminho de arquivo")
      config.reportPath = value
      continue
    }
    const eq = arg.indexOf("=")
    const flag = eq === -1 ? arg : arg.slice(0, eq)
    if (numeric[flag]) {
      claim(flag)
      const [field, max] = numeric[flag]
      const raw = eq === -1 ? "" : arg.slice(eq + 1)
      if (!/^[1-9]\d*$/.test(raw) || Number(raw) > max)
        throw new Error(`${flag} exige inteiro entre 1 e ${max} no formato ${flag}=N`)
      if (field === "shardTimeoutSeconds") config.shardTimeoutMs = Number(raw) * 1000
      else config[field] = Number(raw)
      continue
    }
    throw new Error(`argumento desconhecido: ${arg}`)
  }
  if (config.onlyShard > config.shardCount)
    throw new Error("--only-shard não pode passar de --shards")
  return config
}

let config = parseGateArgs([])
const want = (name) => !config.only || config.only.includes(name) ||
  (name === "flow" && config.flow)

// Discover root-vitest test files (desktop/** is node:test, excluded there too).
// Mesmo alcance do include padrão do vitest (**/*.{test,spec}.?(c|m)[jt]s?(x),
// vite.config só exclui desktop/**): a regex antiga só via .test.(ts|tsx|mjs|js)
// e um .spec.ts/.test.cjs/.test.jsx/.test.mts rodava no `npm test`/CI mas
// nunca nas fatias do gate — gate verde sem executar a suíte inteira
// (provado 2026-12-16: 6 arquivos, descoberta achava 1). O alcance é a
// RAIZ, não só src/scripts: teste em concepts/docs/vendor/raiz também
// é coletado pelo vitest e ficava fora das fatias (provado 2026-12-16:
// 10 arquivos, descoberta achava 6). Fora: desktop (node:test próprio),
// dist/node_modules (exclude padrão) e diretório oculto (.git/.github
// e scratch .tmp-* das lanes — cópia de trabalho, não suíte).
export function discoverTestFiles(base = root) {
  const found = []
  const walk = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === "dist" ||
        entry.name === "desktop" || entry.name.startsWith(".")) continue
      const childRel = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) walk(join(dir, entry.name), childRel)
      else if (/\.(test|spec)\.(c|m)?[jt]sx?$/.test(entry.name))
        found.push({ file: childRel, bytes: statSync(join(dir, entry.name)).size })
    }
  }
  if (existsSync(base)) walk(base, "")
  return found.sort((a, b) => a.file.localeCompare(b.file))
}

// Greedy balance by estimated cost: file size, with heavy simulation/bake
// suites weighted up (small files, minutes of CPU — shard 8 timed out at
// 600s on size-only balance, Agente 4). Deterministic for a given file set.
const HEAVY = /(simulation|bake|scene-contract|year-inside|voyage|construction-play|game\.test)/
export const fileWeight = (f) => f.bytes + (/scene-contract/.test(f.file) ? 400_000 : HEAVY.test(f.file) ? 120_000 : 0)
export function shardFiles(files, count) {
  const shards = Array.from({ length: Math.max(1, Math.min(count, files.length || 1)) },
    () => ({ files: [], bytes: 0 }))
  for (const f of [...files].sort((a, b) => fileWeight(b) - fileWeight(a) || a.file.localeCompare(b.file))) {
    const target = shards.reduce((min, s) => (s.bytes < min.bytes ? s : min), shards[0])
    target.files.push(f.file)
    target.bytes += fileWeight(f)
  }
  for (const s of shards) s.files.sort()
  return shards.filter((s) => s.files.length > 0)
}

const LANES = [
  [/^scripts\/optimize-assets|^public\/assets\/|^src\/arca\/(ArcaScene|assets|construction-play|collision-proxy|wood-material|scene-canvas)\./, "1 assets/performance/cena"],
  [/^src\/arca\/(NoePlayer|player-)/, "2 jogador Noé"],
  [/^src\/arca\/(AnimalBlocks|animal-)/, "3 animais"],
  [/^src\/game\/|^docs\/GAMEPLAY/, "4 gameplay"],
  [/^src\/arca\/environment-|^docs\/AMBIENTE/, "5 ambiente"],
  [/^src\/ui\/|^src\/arca\/ArcaPage\.|^src\/styles\.css/, "6 UI/save"],
  [/^desktop\/|^docs\/STEAM/, "7 Steam/desktop"],
  [/^scripts\/qa-|^\.github\//, "8 QA/gates"],
  [/^src\/(pilgrimage|animals|humans|world|dev)\/|^vendor\//, "base laboratório/Pilgrimage"],
  [/^src\/arca\//, "arca (coordenação decide a frente)"],
  [/^package(-lock)?\.json|^tsconfig|^vite\.config|^index\.html/, "coordenação (config)"],
  [/^docs\/|^concepts\/|^README/, "documentação/conceitos"],
]
export function laneOf(file) {
  const clean = file.replace(/^\.\//, "").replace(/\\/g, "/")
  for (const [re, lane] of LANES) if (re.test(clean)) return lane
  return "sem lane mapeada (coordenação)"
}

// Atribuição do smoke de produção: erro de console/exceção e asset
// ausente no dist (404 registrado pelo servidor QA) são da config
// de build/dist (plugins lean/shorten); infra/timeout/botão e
// screenshot ausente/ilegível são do próprio smoke (QA), não da
// config; HUD padrão incoerente é da ligação objetivo×modo na
// página (UI/save); cena preta (brilho ≈ 0, luzes apagadas) ou
// plana (desvio central ≈ 0, cor sólida sem arca) no screenshot
// com console limpo é da cena/produto.
// Suíte desktop descoberta explicitamente (Agente 4, 2026-12-16):
// o glob cru "desktop/tests/*.test.cjs" que não casa nada fecha
// VERDE com 0 testes (provado em diretório vazio, exit 0) —
// press/loja/hardware apodreceriam com o gate verde, mesma classe
// do zero-arquivo já reprovado no passo test. Zero descoberto
// reprova o passo; com arquivos, node --test recebe a lista.
export function discoverDesktopTestFiles(base = root) {
  const dir = join(base, "desktop", "tests")
  if (!existsSync(dir)) return []
  // Recursivo: teste em subpasta de desktop/tests também é suíte
  // desktop — só o topo o pularia em silêncio com o gate verde.
  const found = []
  const walk = (current, rel) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === "node_modules") continue
      const childRel = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) walk(join(current, entry.name), childRel)
      else if (/\.test\.cjs$/.test(entry.name))
        found.push(`desktop/tests/${childRel}`)
    }
  }
  walk(dir, "")
  return found.sort()
}
export function desktopTestArgs(files = discoverDesktopTestFiles()) {
  // JUnit: atribui cada teste ao arquivo — sem isso, arquivo vazio
  // vira pseudo-teste verde com o nome do caminho e arquivo só com
  // skip some dentro da suíte verde (provado 2026-12-16: node --test
  // de arquivo vazio sai 0 com "pass 1").
  return ["--test", "--test-reporter=junit", ...files]
}

// Verde de verdade exige teste executado por arquivo descoberto:
// exit 0 sozinho não prova (vazio/só-skip também sai 0). Devolve os
// problemas que derrubam o passo mesmo com exit 0 do node --test.
export function desktopTestProblems(out, files) {
  const summary = {}
  for (const m of String(out).matchAll(/<!-- (tests|pass) (\d+) -->/g))
    summary[m[1]] = Number(m[2])
  if (summary.tests === undefined || summary.pass === undefined)
    return ["saída desktop sem resumo JUnit legível (tests/pass)"]
  const cases = []
  const caseRe = /<testcase\b[^>]*\bname="([^"]*)"[^>]*\bfile="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/testcase>)/g
  for (const m of String(out).matchAll(caseRe))
    cases.push({ name: m[1], file: m[2].replace(/\\/g, "/"), child: m[3] ?? "" })
  const problems = []
  if (summary.pass === 0)
    problems.push("suíte desktop sem nenhum teste passado (só skip/todo)")
  for (const file of files) {
    const mine = cases.filter((c) => c.file === file || c.file.endsWith(`/${file}`))
    // Pseudo-teste do arquivo vazio tem o caminho como nome; skip/
    // todo/failure não é teste executado que passou.
    const executed = mine.filter((c) => c.name !== file && c.name !== c.file &&
      !/<(skipped|failure|error)\b/.test(c.child))
    if (executed.length === 0)
      problems.push(`${file} sem nenhum teste executado ` +
        "(arquivo vazio ou só com skip/todo)")
  }
  return problems
}

// Mesma régua nas fatias vitest: fatia só com skip sai 0 e arquivo
// esvaziado/pulado some dentro de fatia verde. Cada arquivo da fatia
// precisa constar no relatório JSON com ≥1 teste passado.
export function shardReportProblems(report, files) {
  if (!report || typeof report !== "object" ||
      !Array.isArray(report.testResults))
    return ["relatório JSON da fatia ausente/ilegível — " +
      "não dá p/ afirmar que os testes rodaram"]
  const byFile = new Map()
  for (const suite of report.testResults) {
    const name = String(suite?.name ?? "").replace(/\\/g, "/")
      .replace(`${root.replace(/\\/g, "/")}/`, "")
    byFile.set(name, suite)
  }
  const problems = []
  for (const file of files) {
    const suite = byFile.get(file)
    if (!suite) {
      problems.push(`${file} ausente do relatório da fatia`)
      continue
    }
    const passed = (suite.assertionResults ?? [])
      .filter((a) => a.status === "passed").length
    if (passed === 0)
      problems.push(`${file} sem nenhum teste passado na fatia ` +
        "(arquivo vazio ou só com skip/todo)")
  }
  return problems
}

export function smokeFailureFile(message) {
  if (/HUD padrão incoerente/.test(message)) return "src/arca/ArcaPage.tsx"
  if (/cena (preta\/invisível|plana\/sem detalhe)/.test(message)) return "src/arca/ArcaScene.tsx"
  return /Chromium não encontrado|dist\/index\.html ausente|timeout esperando|botão 'Novo jogo'|exceção do smoke|screenshot do smoke (ausente|ilegível)/.test(message)
    ? "scripts/qa-smoke-producao.mjs" : "vite.config.ts"
}

// Passo assets: optimize-assets --check (só mede/valida, nunca
// grava). A falha nomeia o id do GLB; atribui ao arquivo em
// public/ (lane de assets), não ao script do QA.
export function assetsCheckArgs() {
  return ["scripts/optimize-assets.mjs", "--check"]
}
export function assetsFailureFile(out) {
  const id = String(out ?? "").match(
    /(arca-exterior-runtime-v1|arca-interior-runtime-v1|terreno-canteiro-v2)/)?.[1]
  return id ? `public/assets/arca/${id}.glb` : "scripts/optimize-assets.mjs"
}

const failures = [] // {step, file, lane, message}
const addFailure = (step, file, message) =>
  failures.push({ step, file: file ?? "(sem arquivo)", lane: file ? laneOf(file) : "coordenação", message: String(message).slice(0, 300) })

// Roda um passo em grupo de processos próprio (detached no POSIX): no
// timeout mata a ÁRVORE inteira (SIGTERM no grupo, SIGKILL após a graça),
// não só o filho direto — spawnSync deixava workers vitest órfãos
// consumindo CPU e saturando a VM para as corridas seguintes (rodada 6).
// Temporários do gate fora do /tmp: o tmpfs da VM (512 MB) enche com
// builds antigas das lanes e o vitest morre com ENOSPC sem falha de
// asserção (Agente 4). TMPDIR/TMP/TEMP apontam p/ cache local do repo.
export function gateTmpDir() {
  const dir = join(root, "node_modules", ".cache", "qa-gate", "tmp")
  mkdirSync(dir, { recursive: true })
  return dir
}
export function buildEnv(env = process.env) {
  // Estrito como qa-env: QA_BUILD_SEM_ENXUGAR=sim caía em silêncio
  // p/ enxugado e o diagnóstico buildava outra coisa (Agente 4).
  return {
    ...env,
    ARCA_SEM_ENXUGAR: parseQaBoolEnv(env, "QA_BUILD_SEM_ENXUGAR") ? "1" : "0",
  }
}
export function runCommand(cmd, cmdArgs, { timeout = 600_000, killGraceMs = 5_000, env = {} } = {}) {
  const started = Date.now()
  const tmp = gateTmpDir()
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, {
      cwd: root, detached: process.platform !== "win32",
      env: { ...process.env, ...env, CI: "1", FORCE_COLOR: "0", NO_COLOR: "1",
        TMPDIR: tmp, TMP: tmp, TEMP: tmp },
    })
    let out = ""
    let timedOut = false
    let killTimer = null
    const append = (d) => { if (out.length < 64 * 1024 * 1024) out += d }
    child.stdout?.on("data", append)
    child.stderr?.on("data", append)
    const killTree = (signal) => {
      if (!child.pid) return
      if (process.platform === "win32") {
        spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" })
      } else {
        try { process.kill(-child.pid, signal) } catch { try { child.kill(signal) } catch {} }
      }
    }
    const timer = setTimeout(() => {
      timedOut = true
      killTree("SIGTERM")
      killTimer = setTimeout(() => killTree("SIGKILL"), killGraceMs)
    }, timeout)
    child.on("error", (err) => { out += `\n${err.message}` })
    child.on("close", (code) => {
      clearTimeout(timer)
      if (killTimer) clearTimeout(killTimer)
      resolve({
        code: code ?? 1, out,
        seconds: ((Date.now() - started) / 1000).toFixed(1),
        timedOut,
      })
    })
  })
}
const npm = process.platform === "win32" ? "npm.cmd" : "npm"
const steps = []
function record(name, result, parse) {
  const before = failures.length
  if (result.code !== 0) parse(result.out)
  if (result.code !== 0 && failures.length === before)
    addFailure(name, null, result.timedOut
      ? `timeout do gate (${result.seconds}s) sem falha de asserção registrada — VM saturada ou suíte lenta demais`
      : result.out.trim().split("\n").filter(Boolean).slice(-3).join(" | ") || `exit ${result.code}`)
  steps.push({ name, code: result.code, seconds: Number(result.seconds),
    failures: failures.length - before, timedOut: result.timedOut })
  if (!config.jsonOut)
    console.log(`${result.code === 0 ? "VERDE " : "VERMELHO"} ${name} · ${result.seconds}s` +
      (failures.length > before ? ` · ${failures.length - before} falha(s) atribuída(s)` : ""))
}

async function main() {
  try {
    config = parseGateArgs(process.argv.slice(2))
  } catch (err) {
    console.error(`ERRO DE USO: ${err.message}\n${GATE_USAGE}`)
    return 2
  }
  if (config.help) {
    console.log(GATE_USAGE)
    return 0
  }
  try {
    config.semEnxugar = parseQaBoolEnv(process.env, "QA_BUILD_SEM_ENXUGAR")
  } catch (err) {
    console.error(`ERRO DE USO: ${err.message}\n${GATE_USAGE}`)
    return 2
  }

  // typecheck: tsc pretty=false → "src/x.ts(12,3): error TS...."
  if (want("typecheck")) {
    record("typecheck", await runCommand(npm, ["run", "typecheck"]), (out) => {
      for (const m of out.matchAll(/^(.+?\.(?:ts|tsx))\((\d+),(\d+)\): error (TS\d+: .*)$/gm))
        addFailure("typecheck", m[1], `${m[1]}:${m[2]} ${m[4]}`)
    })
  }

  // tests: sequential shards, 1 worker each — closes under wave load
  // without a quiet window; each shard is its own attributed step.
  if (want("test")) {
    const files = discoverTestFiles()
    const shards = shardFiles(files, config.shardCount)
    if (!config.jsonOut)
      console.log(`test: ${files.length} arquivos em ${shards.length} fatias sequenciais (1 worker, timeout ${config.shardTimeoutMs / 1000}s/fatia)`)
    // Zero arquivo ou fatia pedida além das existentes também é
    // falso verde: o passo test não pode fechar sem rodar nada.
    const testBlocker = files.length === 0
      ? "nenhum arquivo de teste descoberto na raiz (fora desktop/dist/ocultos)"
      : config.onlyShard > shards.length
        ? `--only-shard=${config.onlyShard} além das ${shards.length} fatias existentes`
        : null
    if (testBlocker)
      record("test", { code: 1, out: testBlocker, seconds: "0.0", timedOut: false },
        () => addFailure("test", "scripts/qa-gate.mjs", testBlocker))
    for (const [i, shard] of (testBlocker ? [] : shards).entries()) {
      if (config.onlyShard && i + 1 !== config.onlyShard) continue
      const stepName = `test ${i + 1}/${shards.length} (${shard.files.length} arq)`
      // Relatório JSON fora do /tmp: o tmpfs da VM enche (ENOSPC na
      // fatia 2, Agente 4) e derruba fatia verde. Cache local + limpeza.
      const cacheDir = join(root, "node_modules", ".cache", "qa-gate")
      mkdirSync(cacheDir, { recursive: true })
      const outDir = mkdtempSync(join(cacheDir, "shard-"))
      const outFile = join(outDir, "vitest.json")
      const result = await runCommand("npx", [
        "vitest", "run", ...shard.files,
        "--reporter=json", `--outputFile=${outFile}`,
        "--maxWorkers=1", "--minWorkers=1",
      ], { timeout: config.shardTimeoutMs })
      let report = null
      try { report = JSON.parse(readFileSync(outFile, "utf8")) } catch { /* abaixo */ }
      // Exit 0 não basta: arquivo vazio/só-skip também sai 0.
      const problems = result.code === 0
        ? shardReportProblems(report, shard.files) : []
      record(stepName,
        problems.length > 0 ? { ...result, code: 1 } : result, () => {
        for (const problem of problems)
          addFailure(stepName,
            shard.files.find((f) => problem.startsWith(f)) ??
              "scripts/qa-gate.mjs", problem)
        if (result.timedOut)
          addFailure(stepName, shard.files.find((f) => /scene-contract|simulation|bake/.test(f)) ?? shard.files[0],
            `timeout da fatia (${result.seconds}s) sem falha de asserção; arquivos: ${shard.files.join(", ")}`)
        else if (/ERR_IPC_CHANNEL_CLOSED|ENOSPC/.test(result.out))
          addFailure(stepName, shard.files[0],
            `erro de infra do worker (${result.out.match(/ERR_IPC_CHANNEL_CLOSED|ENOSPC/)?.[0]}) sem falha de asserção; arquivos: ${shard.files.join(", ")}`)
        if (!report) return
        for (const suite of report.testResults ?? []) {
          const file = suite.name.replace(root + "/", "")
          const failed = (suite.assertionResults ?? []).filter((a) => a.status === "failed")
          for (const a of failed)
            addFailure(stepName, file, `${a.fullName}: ${(a.failureMessages?.[0] ?? "").split("\n")[0]}`)
          if (suite.status === "failed" && failed.length === 0)
            addFailure(stepName, file, (suite.message ?? "suite falhou").split("\n")[0])
        }
      })
      rmSync(outDir, { recursive: true, force: true })
    }
  }

  // desktop: suíte node:test de press/loja/hardware/Steam. Sem
  // dependência de Electron (lib pura), roda da raiz; falha cita o
  // arquivo desktop/tests/*.test.cjs dono da asserção.
  if (want("desktop")) {
    const files = discoverDesktopTestFiles()
    if (!config.jsonOut)
      console.log(`desktop: ${files.length} arquivos em desktop/tests (node:test)`)
    if (files.length === 0) {
      const blocker = "nenhum arquivo de teste desktop descoberto em desktop/tests"
      record("desktop", { code: 1, out: blocker, seconds: "0.0", timedOut: false },
        () => addFailure("desktop", "scripts/qa-gate.mjs", blocker))
    } else {
      const result = await runCommand("node", desktopTestArgs(files),
        { timeout: 300_000 })
      // Exit 0 não basta: arquivo vazio/só-skip também sai 0.
      const problems = result.code === 0
        ? desktopTestProblems(result.out, files) : []
      record("desktop",
        problems.length > 0 ? { ...result, code: 1 } : result, (out) => {
          for (const problem of problems)
            addFailure("desktop",
              files.find((f) => problem.startsWith(f)) ??
                "scripts/qa-gate.mjs", problem)
          if (problems.length > 0) return
          const named = out.match(/desktop\/tests\/[\w./-]+\.test\.cjs/g)
          for (const file of [...new Set(named ?? [])].slice(0, 5))
            addFailure("desktop", file, "suíte desktop vermelha (ver saída completa)")
        })
    }
  }

  // assets: contratos dos GLBs de runtime contra as fontes
  // pristine (porta, nomes andáveis da colisão, legados, draw
  // calls do join). Não depende do dist; roda antes do build p/
  // GLB quebrado reprovar sem gastar build/smoke.
  if (want("assets")) {
    record("assets",
      await runCommand("node", assetsCheckArgs(), { timeout: 300_000 }),
      (out) => addFailure("assets", assetsFailureFile(out),
        out.trim().split("\n").filter(Boolean).slice(-3).join(" | ")))
  }

  // build: tsc -b && vite build, enxugado por padrão (provado no
  // smoke de produção). Attribute tsc errors
  // like typecheck and rollup/vite errors by the file path they
  // name, when present.
  if (want("build")) {
    if (!config.jsonOut)
      console.log(config.semEnxugar
        ? "build: sem enxugar (QA_BUILD_SEM_ENXUGAR=1, diagnóstico)"
        : "build: enxugado padrão (provado no smoke de produção)")
    record("build", await runCommand(npm, ["run", "build"], { env: buildEnv() }), (out) => {
      let attributed = 0
      for (const m of out.matchAll(/^(.+?\.(?:ts|tsx))\((\d+),(\d+)\): error (TS\d+: .*)$/gm)) {
        addFailure("build", m[1], `${m[1]}:${m[2]} ${m[4]}`); attributed += 1
      }
      if (attributed === 0) {
        const named = out.match(/(?:src|desktop|scripts|public)\/[\w./-]+\.(?:ts|tsx|js|mjs|css|json|glb)/g)
        for (const file of [...new Set(named ?? [])].slice(0, 5))
          addFailure("build", file, "citado no erro de build (ver saída completa)")
      }
    })
  }

  // budget: qa-budget --json (needs dist from build step or a previous one).
  if (want("budget")) {
    const result = await runCommand("node", ["scripts/qa-budget.mjs", "--json"])
    record("budget", result, (out) => {
      try {
        const report = JSON.parse(out.slice(out.indexOf("{")))
        for (const f of report.failures ?? []) {
          const file = f.includes(".glb") ? `public${f.match(/\/assets\/\S+\.glb/)?.[0] ?? ""}`
            : f.includes("chunk") || f.includes("JS total") ? "src/arca/enclosureLayout.ts"
            : f.includes("primitivas") || f.includes("triângulos") ? "public/assets/arca/arca-exterior-runtime-v1.glb"
            : null
          addFailure("budget", file, f)
        }
      } catch { /* fallback in record() */ }
    })
  }

  // smoke-producao: OBRIGATÓRIO — abre o dist real em Chromium
  // headless (CDP, SwiftShader), entra em novo jogo e reprova com
  // qualquer erro de console. Roda depois do build (dist fresco);
  // com --only sem build, vale o dist existente. Erro de console é
  // atribuído à config de build (plugins lean/shorten); Chromium
  // ausente é infra do QA.
  if (want("smoke-producao")) {
    record("smoke-producao",
      await runCommand("node", ["scripts/qa-smoke-producao.mjs"], { timeout: 300_000 }),
      (out) => {
        for (const m of out.matchAll(/^FALHA: (.+)$/gm))
          addFailure("smoke-producao", smokeFailureFile(m[1]), m[1])
      })
  }

  // flow: opt-in (needs playwright-core + dist), same gate CI smoke runs.
  if (want("flow") && (config.only?.includes("flow") || config.flow)) {
    record("flow", await runCommand("node", ["scripts/qa-flow-arca.mjs"]), (out) => {
      for (const m of out.matchAll(/^FALHA: (.+)$/gm))
        addFailure("flow", "src/arca/ArcaPage.tsx", m[1])
    })
  }

  const byLane = {}
  for (const f of failures) (byLane[f.lane] ??= []).push(f)
  const report = { ok: failures.length === 0, steps, failures, byLane }
  let reportError = null
  if (config.reportPath) {
    try {
      writeFileSync(config.reportPath, JSON.stringify(report, null, 2))
    } catch (err) {
      reportError = `não consegui gravar o relatório em ${config.reportPath}: ${err.message}`
    }
  }

  if (config.jsonOut) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    if (failures.length > 0) {
      console.log("\n== Vermelho por frente (cobrar o dono da lane) ==")
      for (const [lane, list] of Object.entries(byLane).sort()) {
        console.log(`\nFrente ${lane} — ${list.length} falha(s)`)
        for (const f of list.slice(0, 12))
          console.log(`  [${f.step}] ${f.file} — ${f.message}`)
        if (list.length > 12) console.log(`  … e mais ${list.length - 12}`)
      }
    }
    console.log(failures.length === 0
      ? "\nGATE DE INTEGRAÇÃO OK — todas as frentes verdes"
      : `\nGATE DE INTEGRAÇÃO VERMELHO — ${failures.length} falha(s) em ${Object.keys(byLane).length} frente(s)`)
  }
  if (reportError) console.error(reportError)
  return failures.length === 0 && !reportError ? 0 : 1
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain)
  main().then((code) => process.exit(code)).catch((err) => {
    console.error(`ERRO DO GATE: ${err?.stack ?? err}`)
    process.exit(1)
  })
