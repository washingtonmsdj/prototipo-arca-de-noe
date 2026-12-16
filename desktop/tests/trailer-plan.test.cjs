"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")

const {
  TRAILER_FORMAT,
  TRAILER_SHOTS,
  TRAILER_EXCLUDED,
  trailerPlan,
} = require("../lib/trailer-plan.cjs")

test("trailer: 45–60 s contínuos, beats em ordem narrativa", () => {
  const plan = trailerPlan()
  assert.ok(plan.durationSeconds >= 45 && plan.durationSeconds <= 60)
  let cursor = 0
  let lastBeat = 0
  for (const shot of TRAILER_SHOTS) {
    assert.equal(shot.start, cursor, `${shot.id} com buraco ou sobreposição`)
    assert.ok(shot.end > shot.start, `${shot.id} sem duração`)
    cursor = shot.end
    for (const beat of shot.beats) {
      assert.ok(beat > lastBeat, `beat ${beat} fora de ordem em ${shot.id}`)
      lastBeat = beat
    }
    assert.ok(shot.captionPt.length > 5 && shot.captionEn.length > 5)
    assert.ok(shot.honest.length > 40, `${shot.id} sem ressalva de honestidade`)
    assert.ok(shot.capture.length > 2, `${shot.id} sem captura necessária`)
  }
  // Beats 1–18 cobertos; 19 excluído com motivo declarado.
  assert.equal(lastBeat, 18)
  assert.deepEqual(TRAILER_EXCLUDED.map((e) => e.beats), [[19]])
  assert.ok(TRAILER_EXCLUDED[0].reason.length > 40)
})

test("estado honesto: hoje × dev × bloqueado, sem fingir", () => {
  const plan = trailerPlan()
  assert.deepEqual(plan.publishableToday, ["aldeia", "medida", "interior"])
  assert.deepEqual(plan.blocked, [])
  assert.ok(plan.internalOnly.includes("obra"))
  assert.ok(plan.internalOnly.includes("embarque"))
  assert.ok(plan.internalOnly.includes("arco"))
  const byId = Object.fromEntries(TRAILER_SHOTS.map((s) => [s.id, s]))
  // Gate dos 19 beats provado: estoque (7) e selagem (9–10) filmam
  // atrás da opção dev, nunca como publicável hoje nem com substituto.
  assert.equal(byId.estoque.status, "filmavel-dev")
  assert.match(byId.estoque.honest, /beat 7 provado/)
  assert.equal(byId.porta.status, "filmavel-dev")
  assert.match(byId.porta.honest, /quem fecha é Deus/)
  assert.match(byId.porta.honest, /sem botão de selar/)
  // Animais atuais temporários: trailer não anuncia arte final.
  assert.equal(plan.animalsTemporary, true)
  assert.equal(plan.finalArtClaimAllowed, false)
  assert.match(byId.embarque.honest, /temporários/)
  assert.doesNotMatch(JSON.stringify(plan), /animais em blocagem|beat 7 pendente|parcial no gate/)
  // Nada atrás da opção dev é dado como publicável hoje.
  for (const shot of TRAILER_SHOTS) {
    if (/\(dev\)/.test(shot.capture)) assert.notEqual(shot.status, "filmavel-hoje")
  }
})

test("legendas e formato não inventam data, preço nem áudio de jogo", () => {
  const text = JSON.stringify(trailerPlan())
  assert.doesNotMatch(text, /R\$|US\$|\$\d|20\d\d|em breve em|lançamento em/i)
  assert.match(TRAILER_FORMAT.audio, /áudio procedural existe/)
  assert.match(TRAILER_FORMAT.audio, /sem prova audível em hardware/)
  assert.doesNotMatch(text, /sem áudio de jogo|não tem sistema de áudio/)
  assert.deepEqual(TRAILER_FORMAT.captions, ["pt-BR", "en-US"])
  assert.equal(TRAILER_FORMAT.width, 1920)
  assert.equal(TRAILER_FORMAT.height, 1080)
  // Reconstrução nunca citada sem etiqueta nas legendas.
  for (const shot of TRAILER_SHOTS) {
    assert.doesNotMatch(shot.captionPt, /162|1\.092/)
    assert.doesNotMatch(shot.captionEn, /162|1,092/)
  }
})

test("doc da página reflete o roteiro e os estados", () => {
  const doc = fs.readFileSync(
    path.join(__dirname, "..", "..", "docs", "PAGINA-STEAM.md"),
    "utf8",
  )
  assert.match(doc, /trailer-plan\.cjs/)
  assert.match(doc, /filmavel-hoje|filmável hoje/)
  assert.match(doc, /filmavel-dev|atrás da opção dev/)
  assert.match(doc, /19 beats provado/i)
  assert.match(doc, /animais atuais temporários/i)
  assert.doesNotMatch(doc, /beat 7 pendente no gate/)
  // Checklist vigente do STEAM.md não pode declarar bloqueado o que
  // o plano já filma atrás da opção dev (estoque/selagem).
  const steam = fs.readFileSync(
    path.join(__dirname, "..", "..", "docs", "STEAM.md"),
    "utf8",
  )
  const checklist = steam.slice(0, steam.indexOf("### Build e depots"))
  assert.doesNotMatch(checklist, /estoque e\s*\n?\s*selagem bloqueados/)
  assert.match(checklist, /estoque,\s+embarque, selagem/)
})

test("medida: HUD do padrão é exploração, não objetivo da obra", () => {
  const medida = TRAILER_SHOTS.find((s) => s.id === "medida")
  assert.ok(medida)
  // Padrão jogável (sem modo construção) mostra "Explore a arca
  // finalizada"; objetivo da obra/farol só existe no modo construção.
  assert.match(medida.scene + medida.honest, /Explore a arca finalizada/)
  assert.doesNotMatch(medida.scene + medida.honest, /objetivo (real|do núcleo)/)
  assert.doesNotMatch(medida.honest, /farol no sítio do objetivo provados/)
  const pagina = fs.readFileSync(
    path.join(__dirname, "..", "..", "docs", "PAGINA-STEAM.md"),
    "utf8",
  )
  assert.doesNotMatch(pagina, /Noé na rampa, objetivo real no HUD/)
})
