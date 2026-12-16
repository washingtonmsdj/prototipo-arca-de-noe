#!/usr/bin/env node
// Capturas reais da página Steam / press kit (Frente 7), a partir da
// build atual (dist/ na raiz do repo). Roteiro e critério de honestidade
// em desktop/lib/capture-plan.cjs e docs/PAGINA-STEAM.md §5.
//
// Uso:
//   npm run build   (na raiz; build enxugada padrão, provada no smoke
//     de produção obrigatório em 2026-12-16 — captura nunca da build
//     sem enxugar de diagnóstico)
//   cd desktop && npm run capture:press-kit
//
// Opções (ambiente):
//   CAPTURE_QUALITY=baixa|media|alta   (padrão: baixa, viável em software;
//                                        em GPU real, alta)
//   CAPTURE_SETTLE_MS=8000             espera de assentamento por captura
//   CAPTURE_TIMEOUT_MS=180000          teto por passo
//   PLAYWRIGHT_CORE=/caminho           playwright-core fora do node_modules
//   CAPTURE_BUILD="enxugada 2026-12-16" identificação da build no manifesto
// Config/argumento inválido é erro de uso exit 2 antes de capturar
// (desktop/lib/capture-config.cjs) — nunca NaN nem troca silenciosa.
//
// Saída: desktop/press-kit/screenshots/*.png + manifesto.json com
// renderizador, viewport, qualidade e a ressalva de cada cena. Captura
// em SwiftShader (VM sem GPU) é prova de enquadramento, não imagem final
// da loja — refazer em GPU real antes de publicar a página.
import { createServer } from "node:http"
import { createRequire } from "node:module"
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { dirname, extname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const require = createRequire(import.meta.url)
const { capturePlan } = require("../lib/capture-plan.cjs")
const { parseCaptureConfig } = require("../lib/capture-config.cjs")

const desktopDir = join(dirname(fileURLToPath(import.meta.url)), "..")
const root = join(desktopDir, "..")
const dist = join(root, "dist")
const outDir = join(desktopDir, "press-kit", "screenshots")
let config
try {
  config = parseCaptureConfig(process.env, process.argv.slice(2))
} catch (error) {
  console.error(`FALHA de uso: ${error.message}`)
  process.exit(2)
}
const { quality, settleMs, timeoutMs } = config
const plan = capturePlan()

if (config.mode === "plan") {
  console.log(JSON.stringify(plan, null, 2))
  process.exit(0)
}
if (config.mode === "manifest-only") {
  mkdirSync(outDir, { recursive: true })
  const capturas = plan.shots.map((spec) => {
    const file = join(outDir, spec.file)
    if (!existsSync(file)) return { ...spec, status: "sem-arquivo" }
    const st = statSync(file)
    return {
      ...spec,
      status: "anterior-mantida",
      bytes: st.size,
      arquivoGeradoEm: st.mtime.toISOString(),
      nota: "arquivo de captura anterior mantido; não é prova nova desta build",
    }
  })
  const manifest = {
    geradoEm: new Date().toISOString(),
    modo: "manifest-only (sem recaptura)",
    animalsTemporary: plan.animalsTemporary,
    finalArtClaimAllowed: plan.finalArtClaimAllowed,
    viewport: plan.viewport,
    ressalva:
      "Rótulos regenerados do plano vigente. Captura mantida de execução " +
      "anterior não prova a build atual; imagem final da página Steam: " +
      "refazer em GPU real (PC do dono), 1920x1080, qualidade alta. " +
      "Animais atuais temporários (dono, 2026-12-16): captura com " +
      "animal/recinto prova cena/legibilidade, sem anunciar a modelagem " +
      "atual como arte final.",
    capturas,
    bloqueadas: plan.blocked,
  }
  writeFileSync(join(outDir, "manifesto.json"), JSON.stringify(manifest, null, 2) + "\n")
  console.log(`manifesto regenerado (sem recaptura): ${capturas.filter(c=>c.status==="anterior-mantida").length} anterior(es) mantida(s), ${plan.blocked.length} bloqueadas`)
  process.exit(0)
}
if (!existsSync(join(dist, "index.html"))) {
  console.error("FALHA: dist/index.html ausente — rode `npm run build` na raiz antes de capturar")
  process.exit(1)
}
async function loadPlaywright() {
  // Explícito manda: caminho declarado que não carrega é erro de
  // uso, nunca fallback p/ outra instalação (qa-lib, mesma régua).
  if (config.playwrightCoreEntry) {
    try {
      const mod = await import(pathToFileURL(config.playwrightCoreEntry).href)
      if (!mod.chromium) throw new Error("módulo sem export chromium")
      return mod
    } catch (error) {
      console.error(
        `FALHA de uso: PLAYWRIGHT_CORE não carregou (${error.message}) — ` +
          "corrija o caminho ou remova a variável")
      process.exit(2)
    }
  }
  try {
    return await import("playwright-core")
  } catch {
    console.error(
      "FALHA: playwright-core não encontrado. Instale com " +
        "`npm install --no-save playwright-core` na raiz ou aponte PLAYWRIGHT_CORE.",
    )
    process.exit(1)
  }
}

const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png",
}

async function serveDist() {
  const server = createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname)
    let file = join(dist, urlPath)
    if (!existsSync(file) || statSync(file).isDirectory()) {
      if (extname(urlPath)) { res.writeHead(404); res.end(); return }
      file = join(dist, "index.html")
    }
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" })
    res.end(readFileSync(file))
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { server, base: `http://127.0.0.1:${server.address().port}` }
}

const { server, base } = await serveDist()
const { chromium } = await loadPlaywright()
const browser = await chromium.launch({
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})
const context = await browser.newContext({ viewport: plan.viewport })
const page = await context.newPage()
page.setDefaultTimeout(timeoutMs)
const errors = []
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`)
})
page.on("pageerror", (e) => errors.push(`pageerror: ${String(e).slice(0, 300)}`))

await page.addInitScript((q) => {
  localStorage.setItem("arca-de-noe:settings", JSON.stringify({
    schemaVersion: 1, quality: q, sensitivity: 1, volume: 0,
    fontScale: 1, highContrast: false, reduceMotion: true,
  }))
}, quality)

mkdirSync(outDir, { recursive: true })
const btn = (name) => page.getByRole("button", { name, exact: false }).first()
async function clickBtn(name) {
  await btn(name).evaluate((el) => el.click())
}
const results = []

async function shot(id) {
  const spec = plan.shots.find((s) => s.id === id)
  await page.waitForTimeout(settleMs)
  const file = join(outDir, spec.file)
  const started = Date.now()
  try {
    try {
      await page.screenshot({ path: file, timeout: Math.min(timeoutMs, 60_000) })
    } catch {
      // Em render por software a main thread saturada faz o screenshot do
      // Playwright estourar esperando estabilidade; o CDP captura o frame
      // composto direto, sem essa espera. Mesma página, mesmo conteúdo.
      const cdp = await page.context().newCDPSession(page)
      const { data } = await Promise.race([
        cdp.send("Page.captureScreenshot", { format: "png" }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("CDP captureScreenshot timeout")), timeoutMs)),
      ])
      writeFileSync(file, Buffer.from(data, "base64"))
      await cdp.detach().catch(() => {})
    }
    const bytes = statSync(file).size
    results.push({ ...spec, status: "capturada", bytes, captureMs: Date.now() - started })
    console.log(`ok  ${spec.file} · ${(bytes / 1024).toFixed(0)} KiB · ${spec.scene}`)
  } catch (error) {
    // Falha de uma cena não apaga as outras: fica registrada no manifesto
    // com a evidência (ex.: timeout do render por software em gameplay).
    const reason = String(error).slice(0, 300)
    results.push({
      ...spec, status: "falhou", reason,
      arquivoAnteriorMantido: existsSync(file),
      captureMs: Date.now() - started,
    })
    console.log(`FALHA ${spec.file} · ${reason.split("\n")[0]}`)
  }
}

async function openPausePanel(name) {
  await page.keyboard.press("Escape")
  await page.getByRole("heading", { name: "Pausa" }).waitFor()
  await clickBtn(name)
  await page.waitForTimeout(1500)
}

async function closePanelToGame() {
  await page.keyboard.press("Escape")
  await page.waitForTimeout(1000)
  const pause = page.getByRole("heading", { name: "Pausa" })
  if (await pause.isVisible().catch(() => false)) {
    await clickBtn("Continuar jogando")
    await page.getByRole("button", { name: /Pausar/ }).waitFor()
  }
}

let renderer = "desconhecido"
try {
  await page.goto(`${base}/arca`, { waitUntil: "domcontentloaded", timeout: timeoutMs })
  await btn("Novo jogo").waitFor()
  renderer = await page.evaluate(() => {
    const canvas = document.createElement("canvas")
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl")
    if (!gl) return "sem WebGL"
    const ext = gl.getExtension("WEBGL_debug_renderer_info")
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "WebGL (renderer oculto)"
  })
  console.log(`renderizador: ${renderer} · qualidade ${quality} · ${plan.viewport.width}x${plan.viewport.height}`)

  const dismiss = btn("Dispensar")
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.evaluate((el) => el.click()).catch(() => {})
    await page.waitForTimeout(500)
  }
  await shot("titulo")

  // Códice e diário abrem do título (cena pausada atrás): capturar antes
  // de entrar no gameplay, onde o render por software satura a main thread.
  await clickBtn("Códice")
  await page.waitForTimeout(1500)
  const entry = page.locator(".game-overlay button").filter({ hasNotText: /voltar|fechar/i }).first()
  if (await entry.isVisible().catch(() => false)) {
    await entry.evaluate((el) => el.click()).catch(() => {})
    await page.waitForTimeout(1500)
  }
  await shot("codice")
  await clickBtn("Voltar")
  await page.waitForTimeout(1000)

  await clickBtn("Diário da família")
  await page.waitForTimeout(1500)
  await shot("diario")
  await clickBtn("Voltar")
  await page.waitForTimeout(1000)

  await clickBtn("Novo jogo")
  // Novo jogo abre confirmação no título (mesmo fluxo do smoke de
  // produção); sem confirmar, nunca sai do título p/ a rampa.
  const confirm = btn("Confirmar novo jogo")
  if (await confirm.isVisible().catch(() => false)) {
    await confirm.evaluate((el) => el.click())
  }
  await page.getByRole("button", { name: /Pausar/ }).waitFor()
  await shot("arca-rampa")

  // Ordens só existe no modo construção (fora dele a pausa não oferece
  // painéis de ação): ligar em Configurações → Desenvolvimento, como
  // manda o roteiro do plano, antes de abrir o painel.
  await openPausePanel("Configurações")
  await clickBtn("Modo construção (dev)")
  await page.waitForTimeout(1500)
  const back = btn("Voltar")
  if (await back.isVisible().catch(() => false)) {
    await back.evaluate((el) => el.click()).catch(() => {})
    await page.waitForTimeout(1000)
  }
  const resume = btn("Continuar jogando")
  if (await resume.isVisible().catch(() => false)) {
    await resume.evaluate((el) => el.click()).catch(() => {})
    await page.getByRole("button", { name: /Pausar/ }).waitFor()
  }
  await openPausePanel("Ordens da família")
  await shot("ordens")
} catch (error) {
  console.error(`FALHA na captura: ${String(error).slice(0, 800)}`)
  process.exitCode = 1
} finally {
  const manifest = {
    geradoEm: new Date().toISOString(),
    build:
      config.buildLabel ??
      "dist/ da raiz do repo — identificar: enxugada padrão " +
        "(npm run build) que passou no smoke de produção ou sem " +
        "enxugar diagnóstico, com data; sem isso não compara",
    animalsTemporary: plan.animalsTemporary,
    finalArtClaimAllowed: plan.finalArtClaimAllowed,
    viewport: plan.viewport,
    qualidade: quality,
    renderizador: renderer,
    ressalva:
      "Captura em render por software serve como prova de enquadramento e " +
      "conteúdo. Imagem final da página Steam: refazer em GPU real " +
      "(PC do dono), 1920x1080, qualidade alta, conforme PAGINA-STEAM §5. " +
      "Animais atuais temporários (dono, 2026-12-16): captura com " +
      "animal/recinto prova cena/legibilidade, sem anunciar a modelagem " +
      "atual como arte final.",
    capturas: results,
    bloqueadas: plan.blocked,
    errosConsole: errors,
  }
  writeFileSync(join(outDir, "manifesto.json"), JSON.stringify(manifest, null, 2) + "\n")
  console.log(`manifesto: press-kit/screenshots/manifesto.json · ${results.length}/${plan.shots.length} capturas · erros=${errors.length}`)
  await Promise.race([
    browser.close().catch(() => {}),
    new Promise((r) => setTimeout(r, 10_000)),
  ])
  server.close()
}
