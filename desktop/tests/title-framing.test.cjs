"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")

const {
  TITLE_CAMERA,
  arkScreenBounds,
  titleFramingCheck,
} = require("../lib/title-framing.cjs")

const ASPECTS = [
  ["16:9 (1920x1080)", 16 / 9],
  ["16:10 (Deck 1280x800)", 1.6],
  ["21:9 ultrawide", 21 / 9],
]

test("enquadramento do título: arca inteira e porta fora do menu", () => {
  for (const [name, aspect] of ASPECTS) {
    const result = titleFramingCheck(aspect)
    assert.ok(result.ok, `${name}: ${JSON.stringify(result.checks)}`)
    const b = result.bounds
    assert.ok(b.maxX - b.minX >= 0.4, `${name}: arca pequena demais`)
    assert.ok(b.door.x > 0.34, `${name}: porta atrás do menu`)
  }
})

test("câmera atual do spawn não serve de título (problema provado)", () => {
  const spawnCamera = {
    position: [-55, 9, 26],
    target: [-55, 6.1, 18],
    fov: 55,
  }
  const b = arkScreenBounds(16 / 9, spawnCamera)
  // A caixa da arca estoura a tela: é por isso que a captura do título
  // mostra campo/mata em vez do casco.
  assert.ok(b.maxX > 1.5 || b.minX < -0.1)
})

test("proposta declara transição e respeito a reduzir movimento", () => {
  assert.equal(TITLE_CAMERA.transition.to, "camera-de-gameplay-no-spawn")
  assert.ok(TITLE_CAMERA.drift.amplitudeMeters <= 5)
})

test("cápsulas rascunho existem, nos tamanhos da página e etiquetadas", () => {
  const dir = path.join(__dirname, "..", "press-kit", "capsules")
  const manifesto = JSON.parse(
    fs.readFileSync(path.join(dir, "manifesto.json"), "utf8"),
  )
  assert.equal(manifesto.status, "rascunho-conceito-nao-publicar")
  assert.match(manifesto.ressalva, /não é gameplay|nao e gameplay/i)
  // Animais atuais são temporários (dono, 2026-12-16): cápsula final
  // de captura da build não anuncia a modelagem atual como arte final.
  assert.equal(manifesto.animalsTemporary, true)
  assert.equal(manifesto.finalArtClaimAllowed, false)
  assert.match(manifesto.ressalva, /animais atuais temporários/i)
  assert.match(manifesto.ressalva, /sem anunciar a modelagem atual como arte final/i)
  const expected = {
    "header-920x430.png": [920, 430],
    "small-462x174.png": [462, 174],
    "main-1232x706.png": [1232, 706],
    "vertical-748x896.png": [748, 896],
    "library-600x900.png": [600, 900],
    "hero-1232x706.png": [1232, 706],
    "logo-1280x720.png": [1280, 720],
  }
  for (const [file, [w, h]] of Object.entries(expected)) {
    const buf = fs.readFileSync(path.join(dir, file))
    // IHDR do PNG: largura/altura nos bytes 16-24.
    assert.equal(buf.readUInt32BE(16), w, file)
    assert.equal(buf.readUInt32BE(20), h, file)
    const entry = manifesto.capsulas.find((c) => c.file === file)
    assert.ok(entry, `${file} fora do manifesto`)
    assert.equal(entry.status, "rascunho-conceito-nao-publicar")
  }
})
