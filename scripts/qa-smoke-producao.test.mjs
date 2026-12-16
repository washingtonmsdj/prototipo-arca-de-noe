// Agente 4: o smoke de produção reprova erro de console da build
// (o $$V de 2026-12-16) e só perdoa ruído de performance do
// SwiftShader. Importar o script não roda o smoke (guard isMain).
import { describe, expect, it } from "vitest"
import { deflateSync } from "node:zlib"
import {
  cleanupProfileDir, findChromium, isConsoleFailure, isProductionHudText, isSceneDetailed,
  isSceneVisibleBrightness, missingAssetFailures, pngBrightnessStats,
  pngMeanBrightness, resolveDistRequest, serveDistRequest,
  SCENE_BRIGHTNESS_MIN, SCENE_CENTER_STDDEV_MIN,
} from "./qa-smoke-producao.mjs"

// Encoder PNG mínimo (RGBA 8 bits, filtro por linha configurável)
// p/ provar o decodificador de brilho sem fixture binária no repo.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, "ascii")
  data.copy(out, 8)
  let crc = 0xffffffff
  for (const byte of out.subarray(4, 8 + data.length))
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 8 + data.length)
  return out
}
function pngRgba(width, height, pixel, filter = 0) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8 bits, RGBA
  const rows = []
  let previous = new Uint8Array(width * 4)
  for (let y = 0; y < height; y++) {
    const row = new Uint8Array(width * 4)
    for (let x = 0; x < width; x++) row.set(pixel(x, y), x * 4)
    const filtered = Buffer.alloc(1 + row.length)
    filtered[0] = filter
    for (let i = 0; i < row.length; i++) {
      const left = i >= 4 ? row[i - 4] : 0
      const up = previous[i]
      const upLeft = i >= 4 ? previous[i - 4] : 0
      let predictor = 0
      if (filter === 1) predictor = left
      else if (filter === 2) predictor = up
      else if (filter === 3) predictor = (left + up) >> 1
      else if (filter === 4) {
        const p = left + up - upLeft
        const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft)
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft
      }
      filtered[1 + i] = (row[i] - predictor) & 0xff
    }
    rows.push(filtered)
    previous = row
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

describe("qa-smoke-producao isConsoleFailure", () => {
  it("erro de plugin de build reprova", () => {
    expect(isConsoleFailure("TypeError: i.$$V is not a function")).toBe(true)
    expect(isConsoleFailure("THREE.WebGLProgram: Shader Error 0 - VALIDATE_STATUS false")).toBe(true)
    expect(isConsoleFailure("ReferenceError: spread is not defined")).toBe(true)
  })

  it("ruído de performance do SwiftShader não reprova", () => {
    expect(isConsoleFailure(
      "[.WebGL-0x1]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels",
    )).toBe(false)
  })
})

describe("qa-smoke-producao HUD padrão", () => {
  it("aceita explorar a arca finalizada fora do modo construção", () => {
    expect(isProductionHudText(
      "OBJETIVO\nExplore a arca finalizada e os recintos",
    )).toBe(true)
  })

  it("reprova objetivo fantasma da obra no padrão jogável", () => {
    expect(isProductionHudText(
      "OBJETIVO\nPreparar o canteiro\nObra 0% · embarque 0%",
    )).toBe(false)
    expect(isProductionHudText(
      "OBJETIVO\nExplore a arca finalizada\nObra 0%",
    )).toBe(false)
  })

  it("reprova título sem HUD do jogo", () => {
    expect(isProductionHudText("Arca de Noé\nNovo jogo")).toBe(false)
  })
})

describe("qa-smoke-producao brilho da cena", () => {
  it("cena preta mede ≈0 e reprova (console limpo não basta)", () => {
    const black = pngMeanBrightness(pngRgba(16, 16, () => [0, 0, 0, 255]))
    expect(black).toBe(0)
    expect(isSceneVisibleBrightness(black)).toBe(false)
  })

  it("cena saudável (≈80) aprova com folga sobre o piso", () => {
    const healthy = pngMeanBrightness(pngRgba(16, 16, () => [80, 80, 80, 255]))
    expect(healthy).toBeCloseTo(80, 5)
    expect(isSceneVisibleBrightness(healthy)).toBe(true)
    expect(SCENE_BRIGHTNESS_MIN).toBeLessThan(80)
    expect(isSceneVisibleBrightness(SCENE_BRIGHTNESS_MIN)).toBe(true)
    expect(isSceneVisibleBrightness(SCENE_BRIGHTNESS_MIN - 0.1)).toBe(false)
    expect(isSceneVisibleBrightness(Number.NaN)).toBe(false)
  })

  it("decodifica todos os filtros PNG sem distorcer o brilho", () => {
    const pixel = (x, y) => [(x * 37 + y * 11) % 256, (x * 17 + y * 53) % 256, (x * 91 + y * 7) % 256, 255]
    const reference = pngMeanBrightness(pngRgba(13, 9, pixel, 0))
    for (const filter of [1, 2, 3, 4])
      expect(pngMeanBrightness(pngRgba(13, 9, pixel, filter))).toBeCloseTo(reference, 9)
  })

  it("screenshot que não é PNG lança (reprova, não aprova)", () => {
    expect(() => pngMeanBrightness(Buffer.from("não é png"))).toThrow()
  })
})

describe("qa-smoke-producao detalhe da cena", () => {
  // Brilho médio sozinho aprova cena plana: céu/fog/cor sólida ≈80
  // passa no piso com a arca ausente. O centro do screenshot (fora
  // do HUD das bordas) precisa variar — cena real tem céu, casco,
  // chão e sombra no mesmo recorte.
  it("cena plana cinza ≈80 passa no brilho mas reprova no detalhe", () => {
    const flat = pngBrightnessStats(pngRgba(64, 64, () => [80, 80, 80, 255]))
    expect(flat.mean).toBeCloseTo(80, 5)
    expect(isSceneVisibleBrightness(flat.mean)).toBe(true)
    expect(flat.centerStdDev).toBe(0)
    expect(isSceneDetailed(flat.centerStdDev)).toBe(false)
  })

  it("HUD detalhado nas bordas não salva centro plano", () => {
    const hudOnly = pngBrightnessStats(pngRgba(64, 64, (x, y) =>
      x < 16 || y < 16 ? [x * 16 % 256, y * 16 % 256, 200, 255] : [90, 90, 90, 255]))
    expect(isSceneDetailed(hudOnly.centerStdDev)).toBe(false)
  })

  it("centro com céu/casco/chão aprova com folga sobre o piso", () => {
    const scene = pngBrightnessStats(pngRgba(64, 64, (x, y) => {
      const v = y < 21 ? 170 : y < 43 ? 70 : 110 // céu, casco, chão
      return [v, v, v, 255]
    }))
    expect(scene.centerStdDev).toBeGreaterThan(SCENE_CENTER_STDDEV_MIN * 2)
    expect(isSceneDetailed(scene.centerStdDev)).toBe(true)
    expect(isSceneDetailed(SCENE_CENTER_STDDEV_MIN)).toBe(true)
    expect(isSceneDetailed(SCENE_CENTER_STDDEV_MIN - 0.1)).toBe(false)
    expect(isSceneDetailed(Number.NaN)).toBe(false)
  })
})

describe("qa-smoke-producao limpeza do perfil", () => {
  // O rmSync do finally já derrubou o gate (2026-12-16): Chromium
  // ainda soltando o perfil sob carga → syscall 'rm' sem atribuição,
  // smoke verde virando vermelho de coordenação. Limpeza nunca
  // reprova o smoke: tenta com retry e engole o resto.
  it("remove perfil existente e não lança em perfil ausente", async () => {
    const { mkdtempSync, writeFileSync, existsSync } = await import("node:fs")
    const { join } = await import("node:path")
    const dir = mkdtempSync(join(process.cwd(), "node_modules/.cache/qa-smoke-test-"))
    writeFileSync(join(dir, "lock"), "x")
    expect(cleanupProfileDir(dir)).toBe(true)
    expect(existsSync(dir)).toBe(false)
    expect(cleanupProfileDir(dir)).toBe(true)
  })
})

describe("qa-smoke-producao servidor do dist", () => {
  // O fallback SPA devolvia index.html com 200 p/ QUALQUER caminho:
  // GLB/chunk/WASM ausente no dist era servido como HTML e o 404
  // real (hospedagem/loja) ficava mascarado no gate. Asset com
  // extensão ausente reprova (404); só rota sem extensão cai no
  // index; favicon ausente é 204 (não é falha do jogo) e caminho
  // com .. não escapa do dist.
  it("asset ausente 404, rota SPA no index, sem escapar do dist", async () => {
    const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs")
    const { join } = await import("node:path")
    const dist = mkdtempSync(join(process.cwd(), "node_modules/.cache/qa-dist-test-"))
    mkdirSync(join(dist, "assets"))
    writeFileSync(join(dist, "index.html"), "<html></html>")
    writeFileSync(join(dist, "assets", "arca.glb"), "glTF")
    expect(resolveDistRequest(dist, "/assets/arca.glb"))
      .toEqual({ status: 200, file: join(dist, "assets", "arca.glb") })
    expect(resolveDistRequest(dist, "/assets/ausente.glb")).toEqual({ status: 404 })
    expect(resolveDistRequest(dist, "/assets/chunk-velho.js")).toEqual({ status: 404 })
    expect(resolveDistRequest(dist, "/arca"))
      .toEqual({ status: 200, file: join(dist, "index.html") })
    expect(resolveDistRequest(dist, "/")).toEqual({ status: 200, file: join(dist, "index.html") })
    expect(resolveDistRequest(dist, "/favicon.ico")).toEqual({ status: 204 })
    expect(resolveDistRequest(dist, "/../package.json")).toEqual({ status: 404 })
    expect(cleanupProfileDir(dist)).toBe(true)
  })

  // 404 respondido não basta: a reprovação dependia do log do
  // Chromium ("Failed to load resource") — loader que trata o erro
  // e segue com fallback deixava asset ausente passar com console
  // limpo. O servidor registra cada 404 e o smoke reprova direto,
  // nomeando o caminho, sem depender da redação do navegador.
  it("servidor registra 404 e o smoke reprova nomeando o asset", async () => {
    const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs")
    const { join } = await import("node:path")
    const dist = mkdtempSync(join(process.cwd(), "node_modules/.cache/qa-dist-test-"))
    mkdirSync(join(dist, "assets"))
    writeFileSync(join(dist, "index.html"), "<html></html>")
    writeFileSync(join(dist, "assets", "arca.glb"), "glTF")
    const missing = []
    const fakeRes = () => ({
      status: null, body: null,
      writeHead(status) { this.status = status },
      end(body) { this.body = body ?? null },
    })
    const get = (url) => {
      const res = fakeRes()
      serveDistRequest(dist, { url }, res, missing)
      return res
    }
    expect(get("/assets/arca.glb").status).toBe(200)
    expect(get("/arca").status).toBe(200)
    expect(get("/favicon.ico").status).toBe(204)
    expect(missing).toEqual([])
    expect(get("/assets/ausente.glb").status).toBe(404)
    expect(get("/assets/ausente.glb").status).toBe(404)
    expect(get("/assets/chunk-velho.js").status).toBe(404)
    // Um registro por caminho (repetição não infla a falha) e a
    // mensagem nomeia o asset p/ atribuição no gate.
    expect(missingAssetFailures(missing)).toEqual([
      "asset ausente no dist (404): /assets/ausente.glb",
      "asset ausente no dist (404): /assets/chunk-velho.js",
    ])
    expect(missingAssetFailures([])).toEqual([])
    expect(cleanupProfileDir(dist)).toBe(true)
  })
})

describe("qa-smoke-producao QA_CHROMIUM_PATH estrito", () => {
  it("caminho explícito inexistente é erro, sem cair p/ outro Chromium", () => {
    expect(() => findChromium({ QA_CHROMIUM_PATH: "/nao/existe/chrome" }))
      .toThrow(/QA_CHROMIUM_PATH/)
  })
  it("caminho explícito p/ diretório é erro, não executável", () => {
    expect(() => findChromium({ QA_CHROMIUM_PATH: process.cwd() }))
      .toThrow(/QA_CHROMIUM_PATH/)
  })
  it("caminho explícito p/ arquivo existente é respeitado", () => {
    expect(findChromium({ QA_CHROMIUM_PATH: process.execPath }))
      .toBe(process.execPath)
  })
})
