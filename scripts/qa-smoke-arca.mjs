#!/usr/bin/env node
// QA smoke gate (Frente 8): headless /arca must load, mount a sized canvas,
// show the title panel and produce no console/page errors — nem asset
// ausente no dist (404 registrado pelo servidor QA, sem depender do
// console: loader com fallback e console limpo não mascara GLB/chunk
// faltando; Agente 4, 2026-12-16).
//
// Fast by design: by default the runtime GLBs are stubbed at the
// network layer with a minimal valid GLB (carrying the door-hinge node the
// scene contract requires), via qa-lib. Rendering the real exterior under
// software WebGL takes minutes and proves little about the app shell; the
// real assets are validated statically by scripts/qa-budget.mjs and ao
// vivo pelo smoke de produção obrigatório (qa-smoke-producao.mjs, dist
// real, novo jogo, brilho+desvio). Set QA_SMOKE_REAL_ASSETS=1 for the
// slow, honest full load (manual/nightly, not per-PR).
//
// Requires playwright-core (not a project dependency):
//   CI:  npm install --no-save playwright-core@1.66.0
//        npx playwright-core install --with-deps chromium-headless-shell
//   Local with an existing install: QA_PLAYWRIGHT_CORE=/path/to/playwright-core
// Run after `npm run build`. Timeout: QA_SMOKE_TIMEOUT_MS (default 60s,
// 180s with real assets). No screenshot aqui: pixels são do smoke de
// produção; DOM/canvas/console/404 são este gate.
import { launchArcaPage } from "./qa-lib.mjs"
import {
  assertNoQaArgs, parseQaBoolEnv, parseQaNumberEnv, qaConfigOrExit,
} from "./qa-env.mjs"

const { realAssets, timeoutMs } = qaConfigOrExit(() => {
  assertNoQaArgs(process.argv.slice(2), "qa-smoke-arca")
  const real = parseQaBoolEnv(process.env, "QA_SMOKE_REAL_ASSETS")
  return {
    realAssets: real,
    timeoutMs: parseQaNumberEnv(process.env, "QA_SMOKE_TIMEOUT_MS",
      real ? 180_000 : 60_000, { min: 1_000, max: 900_000 }),
  }
})
const failures = []

const { page, base, errors, close, stubbedCount, missingAssetFailures } =
  await launchArcaPage({ realAssets })
page.setDefaultTimeout(timeoutMs)

try {
  const started = Date.now()
  await page.goto(`${base}/arca`, { waitUntil: "domcontentloaded", timeout: timeoutMs })
  await page.getByRole("button", { name: "Novo jogo" }).waitFor({ timeout: timeoutMs })
  const texto = await page.evaluate(() => document.body.innerText)
  if (!texto.includes("Arca de Noé"))
    failures.push("título 'Arca de Noé' ausente no painel")
  const canvas = await page.evaluate(() => {
    const c = document.querySelector("canvas")
    return c ? { w: c.clientWidth, h: c.clientHeight } : null
  })
  if (!canvas || canvas.w <= 100 || canvas.h <= 100)
    failures.push(`canvas da cena ausente ou sem tamanho: ${JSON.stringify(canvas)}`)
  const alert = await page.evaluate(
    () => document.querySelector('[role="alert"]')?.textContent ?? null)
  if (alert) failures.push(`error boundary disparou: ${alert}`)
  if (!realAssets && stubbedCount() < 3)
    failures.push(`esperava 3 GLBs de runtime requisitados, stub atendeu ${stubbedCount()}`)
  failures.push(...errors)
  failures.push(...missingAssetFailures())
  console.log(
    `smoke /arca (título+canvas, GLBs ${realAssets ? "reais" : "stub"}) em ` +
    `${((Date.now() - started) / 1000).toFixed(1)}s · erros=${errors.length} · ` +
    `404=${missingAssetFailures().length}`)
} catch (error) {
  failures.push(`exceção: ${String(error).slice(0, 500)}`)
  failures.push(...errors)
  failures.push(...missingAssetFailures())
} finally {
  await close()
}

for (const f of failures) console.log(`FALHA: ${f}`)
console.log(failures.length === 0 ? "SMOKE OK" : "SMOKE FALHOU")
process.exit(failures.length === 0 ? 0 : 1)
