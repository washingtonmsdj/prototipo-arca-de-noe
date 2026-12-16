#!/usr/bin/env node
// QA smoke de PRODUÇÃO (Agente 4): serve o dist real (assets reais,
// sem stub), abre /arca em Chromium headless via CDP cru (zero
// dependência: WebSocket global do Node), clica Novo jogo →
// Confirmar novo jogo e exige o HUD padrão vigente (explorar a
// arca finalizada, sem objetivo fantasma da obra) com console limpo.
//
// Por quê: em 2026-12-16 a build enxugada quebrou em navegador real
// (i.$$V is not a function, gl.depthFunc renomeado pelos plugins de
// enxugamento) e nenhum gate abria a build — typecheck/testes/build/
// budget verdes com o jogo morto na tela do dono. O qa-smoke-arca
// (playwright, GLBs stub, só título) não roda no gate local e não
// entra no jogo. Este smoke é etapa OBRIGATÓRIA do qa-gate: qualquer
// erro de console/exceção reprova, mesmo com todo o resto verde.
// Plugins lean/shorten só voltam um a um passando aqui.
// Console limpo também não basta: em 2026-12-16 o leanObjectKinds
// apagava as luzes e a cena renderizava PRETA com 0 erros (achado
// do Agente 1 por brilho do screenshot: preta ≈ 0, saudável ≈ 80).
// O smoke captura a tela pós-HUD e reprova brilho médio abaixo do
// piso — cena invisível não passa com HUD e console verdes. E
// brilho não basta: cena plana (céu/fog/cor sólida ≈80, arca
// ausente) passa no piso, então o recorte central do screenshot
// também precisa variar (desvio-padrão acima do piso de detalhe).
//
// Chromium: QA_CHROMIUM_PATH, ou cache do playwright
// (~/.cache/ms-playwright, instalado no CI), ou PATH.
// Dist alternativo (prova negativa/manual): QA_SMOKE_PRODUCAO_DIST.
// Timeout total: QA_SMOKE_PRODUCAO_TIMEOUT_MS (padrão 240s — VM sem
// GPU renderiza por SwiftShader e o boot com assets reais é lento).
import { spawn, spawnSync } from "node:child_process"
import { createServer } from "node:http"
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, rmSync } from "node:fs"
import { homedir } from "node:os"
import { join, dirname, extname, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { inflateSync } from "node:zlib"
import { assertNoQaArgs, parseQaNumberEnv, parseQaPathEnv } from "./qa-env.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Ruído conhecido do SwiftShader que não é erro do jogo: aviso de
// performance do driver GL ao ler pixels. Todo o resto reprova.
export function isConsoleFailure(text) {
  return !/GL Driver Message.*Performance|GPU stall due to ReadPixels/.test(text)
}

// HUD padrão (modo construção desligado): a cena mostra a arca
// finalizada, então o objetivo vigente é explorá-la. "Obra N%" /
// "Preparar o canteiro" aqui é objetivo fantasma da partida que a
// cena não executa — resíduo que o smoke antigo exigia por engano
// e reprovaria a build corrigida (Agente 4, 2026-12-16).
export function isProductionHudText(text) {
  return /OBJETIVO/.test(text) &&
    /Explore a arca finalizada/.test(text) &&
    !/Obra \d+%|Preparar o canteiro/.test(text)
}

// Piso de brilho médio (0–255) da cena visível no screenshot
// pós-HUD: cena preta mede ≈ 0 e a saudável ≈ 80 (Agente 1,
// 2026-12-16). 20 é 1/4 do saudável — folga p/ variação de
// enquadramento/HUD sem deixar cena apagada passar.
export const SCENE_BRIGHTNESS_MIN = 20
export function isSceneVisibleBrightness(brightness) {
  return Number.isFinite(brightness) && brightness >= SCENE_BRIGHTNESS_MIN
}

// Brilho médio sozinho aprova cena PLANA: céu/fog/cor sólida ≈80
// passa no piso com a arca ausente (Agente 4, 2026-12-16). O
// recorte central do screenshot (metade central de cada eixo, fora
// do HUD das bordas) precisa variar: cena real mistura céu, casco,
// chão e sombra no mesmo recorte; cor sólida desvia ≈0 mesmo com
// HUD detalhado em volta. Saudável medido no dist enxugado padrão:
// desvio central 14,6 (brilho 93,8); piso 7 é metade do saudável,
// folga p/ qualidade adaptativa/enquadramento sem deixar plano passar.
export const SCENE_CENTER_STDDEV_MIN = 7
export function isSceneDetailed(centerStdDev) {
  return Number.isFinite(centerStdDev) &&
    centerStdDev >= SCENE_CENTER_STDDEV_MIN
}

// Brilho (luminância Rec. 601, 0–255) de um PNG, zero
// dependência: parse de chunks + inflate do zlib + desfiltro.
// Cobre o que o Page.captureScreenshot do Chromium emite (8 bits,
// cinza/RGB/paleta/cinza+alfa/RGBA, sem entrelaçamento); formato
// fora disso lança — screenshot ilegível reprova, não aprova.
// Devolve a média da tela inteira e o desvio-padrão do recorte
// central (metade central de cada eixo, fora do HUD).
export function pngBrightnessStats(buffer) {
  const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
  if (buffer.length < 8 || SIGNATURE.some((b, i) => buffer[i] !== b))
    throw new Error("screenshot não é PNG")
  let width = 0, height = 0, bitDepth = 0, colorType = -1, interlace = 0
  let palette = null
  const idat = []
  for (let offset = 8; offset + 8 <= buffer.length;) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString("ascii", offset + 4, offset + 8)
    const data = buffer.subarray(offset + 8, offset + 8 + length)
    if (type === "IHDR") {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4)
      bitDepth = data[8]; colorType = data[9]; interlace = data[12]
    } else if (type === "PLTE") palette = data
    else if (type === "IDAT") idat.push(data)
    else if (type === "IEND") break
    offset += 12 + length
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType]
  if (!width || !height || bitDepth !== 8 || !channels || interlace !== 0)
    throw new Error(`PNG fora do suportado (bitDepth=${bitDepth} colorType=${colorType} interlace=${interlace})`)
  if (colorType === 3 && !palette) throw new Error("PNG de paleta sem PLTE")
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  if (raw.length < height * (stride + 1)) throw new Error("PNG truncado")
  // Desfiltro PNG (None/Sub/Up/Average/Paeth) linha a linha,
  // somando a luminância sem guardar a imagem inteira.
  let previous = new Uint8Array(stride)
  let sum = 0
  let centerSum = 0, centerSumSq = 0, centerCount = 0
  const centerX0 = Math.floor(width / 4), centerX1 = Math.ceil(width * 3 / 4)
  const centerY0 = Math.floor(height / 4), centerY1 = Math.ceil(height * 3 / 4)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1)
    const filter = raw[rowStart]
    const row = new Uint8Array(stride)
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? row[i - channels] : 0
      const up = previous[i]
      const upLeft = i >= channels ? previous[i - channels] : 0
      let predictor = 0
      if (filter === 1) predictor = left
      else if (filter === 2) predictor = up
      else if (filter === 3) predictor = (left + up) >> 1
      else if (filter === 4) {
        const p = left + up - upLeft
        const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft)
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft
      } else if (filter !== 0) throw new Error(`filtro PNG desconhecido: ${filter}`)
      row[i] = (raw[rowStart + 1 + i] + predictor) & 0xff
    }
    const inCenterY = y >= centerY0 && y < centerY1
    for (let x = 0; x < width; x++) {
      const i = x * channels
      let luminance
      if (colorType === 3) {
        const p = row[i] * 3
        luminance = 0.299 * palette[p] + 0.587 * palette[p + 1] + 0.114 * palette[p + 2]
      } else if (channels === 1 || channels === 2) luminance = row[i]
      else luminance = 0.299 * row[i] + 0.587 * row[i + 1] + 0.114 * row[i + 2]
      sum += luminance
      if (inCenterY && x >= centerX0 && x < centerX1) {
        centerSum += luminance
        centerSumSq += luminance * luminance
        centerCount++
      }
    }
    previous = row
  }
  const centerMean = centerCount > 0 ? centerSum / centerCount : 0
  const centerVariance = centerCount > 0
    ? Math.max(0, centerSumSq / centerCount - centerMean * centerMean) : 0
  return {
    mean: sum / (width * height),
    centerStdDev: Math.sqrt(centerVariance),
  }
}

export function pngMeanBrightness(buffer) {
  return pngBrightnessStats(buffer).mean
}

export function findChromium(env = process.env) {
  // Caminho explícito inválido é erro de uso, nunca fallback
  // silencioso p/ outro Chromium: a folha de hardware/gate precisa
  // saber qual navegador provou a build (config estrita, Agente 4).
  if (env.QA_CHROMIUM_PATH !== undefined) {
    let stat = null
    try { stat = statSync(env.QA_CHROMIUM_PATH) } catch { /* abaixo */ }
    if (!stat?.isFile())
      throw new Error(
        `QA_CHROMIUM_PATH não é um arquivo existente: ${env.QA_CHROMIUM_PATH}`)
    return env.QA_CHROMIUM_PATH
  }
  const cache = join(homedir(), ".cache", "ms-playwright")
  const found = []
  const walk = (dir, depth) => {
    if (depth > 4 || !existsSync(dir)) return
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = join(dir, entry.name)
      if (entry.isDirectory()) walk(child, depth + 1)
      else if (entry.name === "chrome-headless-shell" || entry.name === "chrome" || entry.name === "chromium")
        found.push(child)
    }
  }
  walk(cache, 0)
  // headless-shell primeiro: é o que o CI instala e o mais leve.
  found.sort((a, b) => Number(b.includes("headless-shell")) - Number(a.includes("headless-shell")))
  if (found.length > 0) return found[0]
  for (const name of ["chromium", "chromium-browser", "google-chrome", "chrome"]) {
    const which = spawnSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" })
    const path = which.stdout?.trim().split("\n")[0]?.trim()
    if (which.status === 0 && path && existsSync(path)) return path
  }
  return null
}

// Limpeza do perfil do Chromium nunca reprova o smoke: sob carga
// o processo ainda está soltando arquivos quando o finally roda e
// o rmSync lançava (syscall 'rm'), derrubando o gate sem atribuição
// com o smoke verde (2026-12-16). Retry curto + engolir o resto —
// perfil órfão no cache é lixo, não falha de build.
export function cleanupProfileDir(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    return true
  } catch {
    return false
  }
}

const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".wasm": "application/wasm",
}
// Resolução de caminho do servidor QA do dist. O fallback SPA
// antigo devolvia index.html com 200 p/ qualquer caminho: GLB,
// chunk ou WASM ausente no dist era servido como HTML e o 404 da
// hospedagem real ficava mascarado no gate (Agente 4, 2026-12-16).
// Asset com extensão ausente é 404; só rota sem extensão cai no
// index; favicon ausente é 204 (o jogo não declara um — ausência
// não é falha); .. não escapa do dist. O 404 é REGISTRADO pelo
// servidor e reprova o smoke direto (missingAssetFailures): depender
// do log do Chromium deixava asset ausente passar quando o loader
// tratava o erro e seguia com fallback, console limpo.
export function resolveDistRequest(distDir, urlPath) {
  const base = resolve(distDir)
  const file = resolve(base, `.${urlPath}`)
  if (file !== base && !file.startsWith(base + sep)) return { status: 404 }
  if (existsSync(file) && !statSync(file).isDirectory())
    return { status: 200, file }
  if (urlPath === "/favicon.ico") return { status: 204 }
  if (extname(urlPath)) return { status: 404 }
  return { status: 200, file: join(base, "index.html") }
}

export function serveDistRequest(distDir, req, res, missing) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname)
  const { status, file } = resolveDistRequest(distDir, urlPath)
  if (!file) {
    if (status === 404) missing?.push(urlPath)
    res.writeHead(status)
    res.end()
    return
  }
  res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" })
  res.end(readFileSync(file))
}

// Falhas de asset ausente registradas pelo servidor QA: um registro
// por caminho, na ordem da primeira ocorrência, nomeando o asset —
// a atribuição no gate lê esta mensagem, não o log do navegador.
export function missingAssetFailures(missing) {
  return [...new Set(missing)].map(
    (urlPath) => `asset ausente no dist (404): ${urlPath}`)
}

async function serveDist(dist) {
  const missing = []
  const server = createServer((req, res) => serveDistRequest(dist, req, res, missing))
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { server, base: `http://127.0.0.1:${server.address().port}`, missing }
}

async function main() {
  // Config estrita só aqui dentro: o módulo é importado por
  // qa-lib/flow e import não pode sair 2 nem herdar env inválida.
  // Timeout NaN viraria deadline NaN e o smoke esperaria sem prazo
  // (ou reprovaria sem motivo); argumento desconhecido era ignorado.
  let dist, timeoutMs
  try {
    assertNoQaArgs(process.argv.slice(2), "qa-smoke-producao")
    dist = parseQaPathEnv(process.env, "QA_SMOKE_PRODUCAO_DIST", join(root, "dist"))
    timeoutMs = parseQaNumberEnv(process.env, "QA_SMOKE_PRODUCAO_TIMEOUT_MS",
      240_000, { min: 1_000, max: 900_000 })
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`)
    return 2
  }
  const failures = []
  if (!existsSync(join(dist, "index.html"))) {
    console.log("FALHA: dist/index.html ausente — rode `npm run build` antes do smoke de produção")
    console.log("SMOKE PRODUCAO FALHOU")
    return 1
  }
  let chromium
  try {
    chromium = findChromium()
  } catch (error) {
    console.error(`FALHA de uso: ${error.message}`)
    return 2
  }
  if (!chromium) {
    console.log("FALHA: Chromium não encontrado (QA_CHROMIUM_PATH, ~/.cache/ms-playwright ou PATH) — smoke de produção é obrigatório, não pulável")
    console.log("SMOKE PRODUCAO FALHOU")
    return 1
  }

  const { server, base, missing } = await serveDist(dist)
  // Perfil fora do /tmp: tmpfs da VM enche e derruba gate verde.
  const profileDir = join(root, "node_modules", ".cache", "qa-smoke-producao", `profile-${process.pid}`)
  mkdirSync(profileDir, { recursive: true })
  const port = 9300 + (process.pid % 500)
  const chrome = spawn(chromium, [
    "--no-sandbox", "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    "--window-size=1280,720", "about:blank",
  ], { stdio: "ignore", detached: process.platform !== "win32" })

  const deadline = Date.now() + timeoutMs
  const errors = []
  let ws
  try {
    let target = null
    while (Date.now() < deadline && !target) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
        target = list.find((t) => t.webSocketDebuggerUrl)
      } catch { /* chrome ainda subindo */ }
      if (!target) await sleep(500)
    }
    if (!target) throw new Error("Chromium não abriu a porta de depuração CDP")

    ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject })
    let nextId = 0
    const pending = new Map()
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data)
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
      if (m.method === "Runtime.exceptionThrown") {
        const d = m.params.exceptionDetails
        const frame = d.stackTrace?.callFrames?.[0]
        const where = frame ? ` (${frame.url.split("/").pop()}:${frame.lineNumber + 1})` : ""
        errors.push(`exceção: ${(d.exception?.description ?? d.text ?? "").split("\n")[0].slice(0, 300)}${where}`)
      }
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
        const text = m.params.args.map((a) => a.value ?? a.description ?? "").join(" ")
        if (isConsoleFailure(text)) errors.push(`console: ${text.split("\n")[0].slice(0, 300)}`)
      }
      if (m.method === "Log.entryAdded" && m.params.entry.level === "error") {
        const text = m.params.entry.text ?? ""
        if (isConsoleFailure(text)) errors.push(`log: ${text.split("\n")[0].slice(0, 300)}`)
      }
    }
    const send = (method, params = {}) => new Promise((resolve) => {
      const id = ++nextId
      pending.set(id, resolve)
      ws.send(JSON.stringify({ id, method, params }))
    })
    const evaluate = async (expression) =>
      (await send("Runtime.evaluate", { expression, returnByValue: true }))?.result?.result?.value
    const waitFor = async (label, expression) => {
      while (Date.now() < deadline) {
        if (await evaluate(expression)) return true
        await sleep(1000)
      }
      failures.push(`timeout esperando ${label}`)
      return false
    }

    await send("Runtime.enable")
    await send("Page.enable")
    await send("Log.enable")
    const started = Date.now()
    await send("Page.navigate", { url: `${base}/arca` })

    let hudChegou = false
    let brightness = null
    let centerStdDev = null
    const titulo = await waitFor("título + canvas da /arca",
      `document.body.innerText.includes('Arca de Noé') &&
       (() => { const c = document.querySelector('canvas'); return c && c.clientWidth > 100 && c.clientHeight > 100 })()`)
    if (titulo) {
      // Assenta loaders/efeitos: erro tardio de plugin de build
      // aparece no mount da cena, não no primeiro paint. O botão
      // é esperado (poll), não procurado uma vez só: sob carga da
      // VM ele nasce depois do canvas e a busca única gerava
      // falso vermelho sem erro de console (2026-12-16).
      await sleep(3000)
      const botaoNovo = await waitFor("botão 'Novo jogo' no título",
        `[...document.querySelectorAll('button')]
           .some((x) => x.textContent.trim() === 'Novo jogo')`)
      const clicouNovo = botaoNovo && await evaluate(
        `(() => { const b = [...document.querySelectorAll('button')]
           .find((x) => x.textContent.trim() === 'Novo jogo'); b?.click(); return !!b })()`)
      if (!clicouNovo) {
        if (botaoNovo) failures.push("botão 'Novo jogo' não encontrado no título")
      } else {
        const confirmacao = await waitFor("confirmação de novo jogo",
          `[...document.querySelectorAll('button')]
             .some((x) => /confirmar novo jogo/i.test(x.textContent))`)
        if (confirmacao) {
          await evaluate(
            `[...document.querySelectorAll('button')]
               .find((x) => /confirmar novo jogo/i.test(x.textContent))?.click()`)
          // Espera qualquer HUD (vigente ou fantasma) p/ reprovar
          // rápido no predicado abaixo, sem timeout de 240s numa
          // build velha/quebrada que mostre o objetivo da obra.
          hudChegou = await waitFor("HUD do jogo (OBJETIVO)",
            `/OBJETIVO/.test(document.body.innerText) &&
             (/Explore a arca finalizada/.test(document.body.innerText) ||
              /Obra \\d+%/.test(document.body.innerText))`)
          if (hudChegou) {
            await sleep(5000)
            // Cena visível, não só HUD+console: captura a tela e
            // mede brilho médio + detalhe central. Cena preta com
            // console limpo (luzes apagadas por plugin de build)
            // reprova no brilho; cena plana (cor sólida, arca
            // ausente) reprova no detalhe.
            const shot = await send("Page.captureScreenshot",
              { format: "png", fromSurface: true })
            const data = shot?.result?.data
            if (!data) failures.push("screenshot do smoke ausente (Page.captureScreenshot sem dados)")
            else {
              try {
                const stats = pngBrightnessStats(Buffer.from(data, "base64"))
                brightness = stats.mean
                centerStdDev = stats.centerStdDev
                if (!isSceneVisibleBrightness(brightness))
                  failures.push(
                    `cena preta/invisível no screenshot do smoke: brilho médio ` +
                    `${brightness.toFixed(1)} < ${SCENE_BRIGHTNESS_MIN} ` +
                    `(saudável ≈80; console limpo não basta)`)
                if (!isSceneDetailed(centerStdDev))
                  failures.push(
                    `cena plana/sem detalhe no screenshot do smoke: desvio central ` +
                    `${centerStdDev.toFixed(1)} < ${SCENE_CENTER_STDDEV_MIN} ` +
                    `(cor sólida com HUD ok não prova a cena)`)
              } catch (error) {
                failures.push(`screenshot do smoke ilegível: ${String(error).slice(0, 200)}`)
              }
            }
          }
        }
      }
    }
    const texto = (await evaluate("document.body.innerText")) ?? ""
    if (texto.includes("Não foi possível carregar a arca"))
      failures.push("error boundary da cena disparou ('Não foi possível carregar a arca')")
    if (hudChegou && !isProductionHudText(texto))
      failures.push("HUD padrão incoerente: objetivo fantasma da obra fora do modo construção")
    failures.push(...errors)
    failures.push(...missingAssetFailures(missing))
    const elapsed = ((Date.now() - started) / 1000).toFixed(1)
    console.log(
      `smoke produção /arca (dist real, CDP) em ${elapsed}s · ` +
      `hud=${isProductionHudText(texto) ? "ok" : "incoerente/ausente"} · ` +
      `brilho=${brightness === null ? "sem-captura" : brightness.toFixed(1)} · ` +
      `desvio-central=${centerStdDev === null ? "sem-captura" : centerStdDev.toFixed(1)} · ` +
      `erros=${errors.length} · 404=${new Set(missing).size}`)
  } catch (error) {
    failures.push(`exceção do smoke: ${String(error).slice(0, 500)}`)
    failures.push(...errors)
    failures.push(...missingAssetFailures(missing))
  } finally {
    try { ws?.close() } catch {}
    if (chrome.pid) {
      if (process.platform === "win32")
        spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" })
      else {
        try { process.kill(-chrome.pid, "SIGTERM") } catch { try { chrome.kill() } catch {} }
      }
    }
    server.close()
    cleanupProfileDir(profileDir)
  }

  for (const f of failures) console.log(`FALHA: ${f}`)
  console.log(failures.length === 0 ? "SMOKE PRODUCAO OK" : "SMOKE PRODUCAO FALHOU")
  return failures.length === 0 ? 0 : 1
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) main().then((code) => process.exit(code))
