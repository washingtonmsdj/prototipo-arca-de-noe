"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")

const {
  CAPTURE_VIEWPORT,
  CAPTURE_SHOTS,
  CAPTURE_BLOCKED,
  capturePlan,
} = require("../lib/capture-plan.cjs")

test("plano de capturas: 1920x1080 e as 5 cenas reais da build", () => {
  assert.deepEqual(CAPTURE_VIEWPORT, { width: 1920, height: 1080 })
  assert.deepEqual(
    CAPTURE_SHOTS.map((s) => s.id),
    ["titulo", "arca-rampa", "codice", "diario", "ordens"],
  )
  const files = CAPTURE_SHOTS.map((s) => s.file)
  assert.equal(new Set(files).size, files.length)
  for (const shot of CAPTURE_SHOTS) {
    assert.match(shot.file, /^\d{2}-[a-z-]+\.png$/)
    assert.ok(shot.steps.length >= 1, `${shot.id} sem roteiro`)
    assert.ok(shot.honest.length > 20, `${shot.id} sem ressalva de honestidade`)
  }
})

test("plano não promete gameplay que a cena ainda não executa", () => {
  const text = JSON.stringify(capturePlan()).toLowerCase()
  // Construção/embarque/chuva aparecem só como bloqueadas, nunca como captura.
  for (const shot of CAPTURE_SHOTS) {
    assert.doesNotMatch(shot.scene.toLowerCase(), /construção em andamento|embarque|chuva/)
  }
  assert.ok(CAPTURE_BLOCKED.length >= 6)
  for (const blocked of CAPTURE_BLOCKED) {
    assert.ok(blocked.reason.length > 20, `bloqueio sem evidência: ${blocked.scene}`)
  }
  assert.match(text, /ainda não/)
})

test("script de captura existe e grava manifesto com renderizador", () => {
  const script = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "capture-press-kit.mjs"),
    "utf8",
  )
  assert.match(script, /manifesto\.json/)
  assert.match(script, /UNMASKED_RENDERER_WEBGL/)
  assert.match(script, /GPU real/)
  assert.doesNotMatch(script, /stub|route\(.*\.glb/)
})

test("capturas não aprovam animais temporários como arte final", () => {
  const plan = capturePlan()
  assert.equal(plan.animalsTemporary, true)
  assert.equal(plan.finalArtClaimAllowed, false)
})

test("manifesto em disco e script declaram temporários e a build", () => {
  const manifest = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "press-kit", "screenshots", "manifesto.json"),
      "utf8",
    ),
  )
  assert.equal(manifest.animalsTemporary, true)
  assert.equal(manifest.finalArtClaimAllowed, false)
  assert.match(manifest.ressalva, /temporários/)
  assert.match(manifest.ressalva, /arte final/)
  const script = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "capture-press-kit.mjs"),
    "utf8",
  )
  // Os dois modos (manifest-only e captura real) gravam as travas.
  assert.ok((script.match(/animalsTemporary: plan\.animalsTemporary/g) ?? []).length >= 2)
  assert.ok((script.match(/finalArtClaimAllowed: plan\.finalArtClaimAllowed/g) ?? []).length >= 2)
  // Capturar é da build enxugada padrão provada no smoke de produção,
  // nunca da sem enxugar de diagnóstico.
  assert.match(script, /npm run build/)
  assert.doesNotMatch(script, /ARCA_SEM_ENXUGAR=1 npm run build/)
})

test("cenas seguem o padrão jogável: exploração, ordens só no modo construção", () => {
  const rampa = CAPTURE_SHOTS.find((s) => s.id === "arca-rampa")
  assert.match(rampa.steps.join(" "), /Explore a arca finalizada/)
  assert.doesNotMatch(rampa.honest, /início da partida/)
  const ordens = CAPTURE_SHOTS.find((s) => s.id === "ordens")
  assert.match(ordens.steps.join(" "), /modo construção/)
  assert.match(ordens.honest, /modo construção/)
})

test("script de captura segue o fluxo atual: confirmar novo jogo e ligar construção p/ Ordens", () => {
  const script = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "capture-press-kit.mjs"),
    "utf8",
  )
  // Novo jogo abre confirmação (smoke de produção prova o mesmo fluxo);
  // sem confirmar, a captura da rampa nunca sai do título.
  assert.match(script, /Confirmar novo jogo/)
  // Ordens só existe no modo construção: o script liga o modo pela
  // Configurações (Desenvolvimento) antes de abrir o painel, na ordem.
  const liga = script.indexOf("Modo construção (dev)")
  const ordens = script.indexOf('openPausePanel("Ordens da família")')
  assert.ok(liga >= 0, "script não liga o modo construção")
  assert.ok(ordens > liga, "Ordens aberto antes de ligar o modo construção")
})
