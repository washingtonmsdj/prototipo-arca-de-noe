#!/usr/bin/env node
// QA shared helpers (Frente 8): static dist server, GLB stub and
// playwright-core loading for the headless gates. Zero project deps:
// playwright-core is installed --no-save in CI, or pointed to locally via
// QA_PLAYWRIGHT_CORE=/path/to/playwright-core.
import { createServer } from "node:http"
import { existsSync, statSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { missingAssetFailures, serveDistRequest } from "./qa-smoke-producao.mjs"

export const root = join(dirname(fileURLToPath(import.meta.url)), "..")
export const dist = join(root, "dist")

export function requireDist() {
  if (!existsSync(join(dist, "index.html"))) {
    console.error("FALHA: dist/index.html ausente — rode `npm run build` antes do gate")
    process.exit(1)
  }
}

// QA_PLAYWRIGHT_CORE explícito manda (Agente 4, 2026-12-16): antes
// ele só era consultado se o import do pacote falhasse, então um
// caminho declarado inválido era ignorado em silêncio e a prova
// saía de outra instalação — mesma classe do QA_CHROMIUM_PATH já
// fechada no smoke de produção. Explícito válido é o que carrega;
// vazio/inexistente/sem index.mjs é erro de uso (exit 2), nunca
// troca silenciosa. Sem a variável, descoberta igual: pacote
// instalado, ausente reprova o gate (exit 1).
export function playwrightCoreEntry(env = process.env) {
  const dir = env.QA_PLAYWRIGHT_CORE
  if (dir === undefined) return null
  const entry = dir.trim() === "" ? null : join(dir, "index.mjs")
  let isFile = false
  try {
    isFile = entry !== null && statSync(entry).isFile()
  } catch {
    isFile = false
  }
  if (!isFile)
    throw new Error(
      `QA_PLAYWRIGHT_CORE=${JSON.stringify(dir)} inválido — esperado ` +
        "diretório do playwright-core com index.mjs existente",
    )
  return entry
}

export async function loadPlaywright(env = process.env) {
  let entry
  try {
    entry = playwrightCoreEntry(env)
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`)
    process.exit(2)
  }
  if (entry !== null) {
    try {
      const mod = await import(pathToFileURL(entry).href)
      if (!mod.chromium) throw new Error("módulo sem export chromium")
      return mod
    } catch (error) {
      console.error(
        `FALHA de uso: QA_PLAYWRIGHT_CORE=${JSON.stringify(env.QA_PLAYWRIGHT_CORE)} ` +
          `não carregou (${error.message}) — corrija o caminho ou remova a variável`,
      )
      process.exit(2)
    }
  }
  try {
    return await import("playwright-core")
  } catch {
    console.error(
      "FALHA: playwright-core não encontrado. Instale com " +
        "`npm install --no-save playwright-core@1.66.0` ou aponte QA_PLAYWRIGHT_CORE.",
    )
    process.exit(1)
  }
}

// Minimal valid GLB: one empty node named as the door hinge (scene contract).
export function stubGlb() {
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: "2.0", generator: "qa-smoke-stub" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ name: "PORTA_ARCA_DOBRADICA_ANIMADA" }],
    }),
  )
  const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])
  const header = Buffer.alloc(20)
  header.write("glTF", 0, "ascii")
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(20 + padded.length, 8)
  header.writeUInt32LE(padded.length, 12)
  header.write("JSON", 16, "ascii")
  return Buffer.concat([header, padded])
}

export async function serveDist(distDir = dist) {
  // Mesmo resolvedor do smoke de produção: asset ausente é 404,
  // não index.html com 200 mascarando o dist quebrado — e o 404 é
  // REGISTRADO aqui também (Agente 4, 2026-12-16): flow/frame/smoke
  // via qa-lib dependiam só do console, então loader com fallback e
  // console limpo deixava GLB/chunk/WASM faltando passar nesses
  // gates, a mesma lacuna já fechada no smoke de produção.
  const missing = []
  const server = createServer((req, res) => serveDistRequest(distDir, req, res, missing))
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return {
    server,
    base: `http://127.0.0.1:${server.address().port}`,
    missing,
    missingAssetFailures: () => missingAssetFailures(missing),
  }
}

export async function launchArcaPage({ realAssets = false, viewport = { width: 1024, height: 640 } } = {}) {
  requireDist()
  const { server, base, missing, missingAssetFailures: missingFailures } = await serveDist()
  const { chromium } = await loadPlaywright()
  const browser = await chromium.launch({
    args: [
      "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
      // Sem isto o headless pode estrangular rAF/timers da página "oculta"
      // e o gate de frame mede zero frames em vez de frame time.
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
    ],
  })
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = []
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`)
  })
  page.on("pageerror", (e) => errors.push(`pageerror: ${String(e).slice(0, 300)}`))
  let stubbed = 0
  if (!realAssets) {
    const stub = stubGlb()
    await page.route("**/assets/arca/*.glb", (route) => {
      stubbed += 1
      return route.fulfill({ status: 200, contentType: "model/gltf-binary", body: stub })
    })
  }
  const close = async () => {
    // Browser close can hang under heavy parallel load; never let the
    // gate's verdict wait on teardown.
    await Promise.race([
      browser.close().catch(() => {}),
      new Promise((r) => setTimeout(r, 10_000)),
    ])
    server.close()
  }
  return {
    page, base, errors, close,
    stubbedCount: () => stubbed,
    missing,
    missingAssetFailures: missingFailures,
  }
}
