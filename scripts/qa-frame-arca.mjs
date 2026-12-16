#!/usr/bin/env node
// QA frame-time budget (Frente 8) — MANUAL/NIGHTLY ONLY, real GLBs.
// Enters the game (Novo jogo → Confirmar novo jogo), walks forward
// and samples rAF frame times
// in-page. Reports avg/p50/p95/p99, fps and long frames. This is a
// regression radar, not a Steam FPS promise: headless CI renders with
// SwiftShader (software), so numbers there only compare against previous
// SwiftShader runs. On a real GPU (owner PC / self-hosted runner) the
// same script measures the real thing — the renderer string is printed
// so nobody mistakes one for the other.
//
// Budgets (env): QA_FRAME_P95_MS (default 50), QA_FRAME_P99_MS (100),
// QA_FRAME_SAMPLE_MS (20000), QA_FRAME_WARMUP_MS (4000).
// Default mode warns and exits 0; QA_FRAME_STRICT=1 fails on budget.
// Config inválida (número/booleano/qualidade/argumento) é erro de
// uso exit 2 via qa-env.mjs — nunca orçamento NaN que não reprova.
// Run after `npm run build`.
import { launchArcaPage } from "./qa-lib.mjs"
import {
  assertNoQaArgs, parseQaBoolEnv, parseQaChoiceEnv, parseQaNumberEnv,
  qaConfigOrExit,
} from "./qa-env.mjs"

// Config estrita: orçamento NaN nunca reprova e STRICT digitado
// errado caía no modo aviso com exit 0 (Agente 4, 2026-12-16).
const { sampleMs, warmupMs, budgetP95, budgetP99, strict, timeoutMs, quality } =
  qaConfigOrExit(() => {
    assertNoQaArgs(process.argv.slice(2), "qa-frame-arca")
    const num = (name, fallback, min, max) =>
      parseQaNumberEnv(process.env, name, fallback, { min, max })
    return {
      sampleMs: num("QA_FRAME_SAMPLE_MS", 20_000, 1_000, 300_000),
      warmupMs: num("QA_FRAME_WARMUP_MS", 4_000, 0, 120_000),
      budgetP95: num("QA_FRAME_P95_MS", 50, 1, 10_000),
      budgetP99: num("QA_FRAME_P99_MS", 100, 1, 10_000),
      strict: parseQaBoolEnv(process.env, "QA_FRAME_STRICT"),
      timeoutMs: num("QA_FRAME_TIMEOUT_MS", 180_000, 1_000, 900_000),
      quality: parseQaChoiceEnv(process.env, "QA_FRAME_QUALITY", "alta",
        ["baixa", "media", "alta"]),
    }
  })

const { page, base, errors, close, missingAssetFailures } = await launchArcaPage({
  realAssets: true, viewport: { width: 800, height: 500 },
})
page.setDefaultTimeout(timeoutMs)
await page.addInitScript((q) => {
  localStorage.setItem("arca-de-noe:settings", JSON.stringify({
    schemaVersion: 1, quality: q, sensitivity: 1, volume: 0,
    fontScale: 1, highContrast: false, reduceMotion: true,
  }))
}, quality)
const failures = []
try {
  await page.goto(`${base}/arca`, { waitUntil: "domcontentloaded", timeout: timeoutMs })
  await page.getByRole("button", { name: "Novo jogo" }).waitFor({ timeout: timeoutMs })
  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2")
    const ext = gl?.getExtension("WEBGL_debug_renderer_info")
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "desconhecido"
  })
  const software = /swiftshader|llvmpipe|software/i.test(String(renderer))
  // "Novo jogo" só abre a confirmação no título; sem confirmar, o
  // nightly esperava o Pausar até o timeout medindo tela nenhuma.
  await page.getByRole("button", { name: "Novo jogo" }).click()
  await page.getByRole("button", { name: "Confirmar novo jogo" }).click()
  await page.getByRole("button", { name: /Pausar/ }).waitFor({ timeout: timeoutMs })
  await page.waitForTimeout(warmupMs)

  // Walk forward during sampling so movement/collision/camera are in frame.
  await page.keyboard.down("KeyW")
  const frames = await page.evaluate((ms) => new Promise((resolve) => {
    const deltas = []
    let last = performance.now()
    const started = last
    const tick = (now) => {
      deltas.push(now - last)
      last = now
      if (now - started < ms) requestAnimationFrame(tick)
      else resolve(deltas.slice(1))
    }
    requestAnimationFrame(tick)
  }), sampleMs)
  await page.keyboard.up("KeyW")

  if (frames.length < 5)
    throw new Error(`amostra insuficiente: ${frames.length} frames em ${sampleMs}ms ` +
      "(main thread saturada; aumente QA_FRAME_SAMPLE_MS)")
  const sorted = [...frames].sort((a, b) => a - b)
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
  const avg = frames.reduce((s, v) => s + v, 0) / frames.length
  const stats = {
    renderer: String(renderer), softwareRenderer: software,
    frames: frames.length, sampleMs,
    avgMs: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1),
    p50Ms: +pct(50).toFixed(2), p95Ms: +pct(95).toFixed(2), p99Ms: +pct(99).toFixed(2),
    maxMs: +sorted[sorted.length - 1].toFixed(2),
    longFramesOver50Ms: frames.filter((v) => v > 50).length,
    quality, budget: { p95Ms: budgetP95, p99Ms: budgetP99, strict },
    errors,
  }
  console.log(JSON.stringify(stats, null, 2))
  console.log(
    `frame time (${software ? "software/SwiftShader — comparar só com rodadas iguais" : "GPU real"}) ` +
    `avg=${stats.avgMs}ms fps=${stats.fps} p50=${stats.p50Ms} p95=${stats.p95Ms} ` +
    `p99=${stats.p99Ms} max=${stats.maxMs} longos>50ms=${stats.longFramesOver50Ms}/${stats.frames}`)
  if (stats.p95Ms > budgetP95)
    failures.push(`p95 ${stats.p95Ms}ms > orçamento ${budgetP95}ms`)
  if (stats.p99Ms > budgetP99)
    failures.push(`p99 ${stats.p99Ms}ms > orçamento ${budgetP99}ms`)
  failures.push(...errors)
  // 404 registrado pelo servidor QA: frame medido sem asset não é
  // frame da build — nomeia o ausente (Agente 4, 2026-12-16).
  failures.push(...missingAssetFailures())
} catch (error) {
  failures.push(`exceção: ${String(error).slice(0, 500)}`)
  failures.push(...errors)
  failures.push(...missingAssetFailures())
} finally {
  await close()
}

for (const f of failures) console.log(`${strict ? "FALHA" : "AVISO"}: ${f}`)
console.log(failures.length === 0 ? "FRAME OK"
  : strict ? "FRAME ESTOURADO" : "FRAME ACIMA DO ORÇAMENTO (modo aviso; QA_FRAME_STRICT=1 para falhar)")
process.exit(strict && failures.length > 0 ? 1 : 0)
