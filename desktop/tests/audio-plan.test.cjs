"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")

const {
  AUDIO_STATE,
  AUDIO_BUSES,
  AUDIO_EVENTS,
  AUDIO_PHASES,
  AUDIO_TECH,
  AUDIO_FORBIDDEN,
  audioPlan,
} = require("../lib/audio-plan.cjs")

test("áudio procedural existe; plano não promete trilha nem dublagem", () => {
  assert.equal(AUDIO_STATE.exists, true)
  assert.match(AUDIO_STATE.note, /áudio procedural WebAudio/)
  assert.match(AUDIO_STATE.note, /sem trilha, sem dublagem/)
  assert.match(AUDIO_STATE.note, /prova audível em hardware pendente/)
  assert.match(AUDIO_STATE.storeClaim, /só áudio procedural/)
  assert.equal(audioPlan().exists, true)
})

test("buses de volume seguem VOZES §6.6", () => {
  assert.deepEqual(
    AUDIO_BUSES.map((b) => b.id),
    ["master", "musica", "ambiente", "trabalho", "animais", "vozes", "ui"],
  )
  for (const bus of AUDIO_BUSES) {
    assert.ok(bus.defaultGain > 0 && bus.defaultGain <= 1, bus.id)
    assert.ok(bus.labelPt.length > 2 && bus.labelEn.length > 2, bus.id)
  }
})

test("evento essencial sempre tem legenda PT/EN e par visual", () => {
  const plan = audioPlan()
  assert.deepEqual(plan.essentialWithoutPair, [])
  assert.deepEqual(plan.eventsWithUnknownBus, [])
  assert.ok(plan.essential.includes("animal-sofrimento"))
  assert.ok(!plan.essential.includes("corvo-pomba"))
  assert.ok(plan.essential.includes("corvo"))
  assert.ok(plan.essential.includes("pomba-pouso"))
  assert.ok(plan.essential.includes("pomba-afasta"))
  assert.ok(plan.essential.includes("selagem"))
})

test("lira é só diegética e rara (decisão 10)", () => {
  const plan = audioPlan()
  assert.equal(plan.liraDiegetic, true)
  const lira = AUDIO_EVENTS.filter((e) => e.bus === "musica")
  assert.deepEqual(lira.map((e) => e.id), ["lira-aldeia", "lira-arca-espera"])
  const espera = lira.find((e) => e.id === "lira-arca-espera")
  assert.match(espera.desc, /fragmentos curtos/)
  assert.match(espera.desc, /longos intervalos/)
})

test("selagem é evento do beat, não feedback de botão; arco sem recompensa", () => {
  const byId = Object.fromEntries(AUDIO_EVENTS.map((e) => [e.id, e]))
  assert.deepEqual(byId.selagem.beats, [10])
  assert.match(byId.selagem.desc, /Gn 7:16/)
  assert.match(byId["arco-mundo"].desc, /sem troféu/)
  assert.match(byId["altar-fogo"].desc, /sem coro/)
  assert.equal(byId["corvo-pomba"], undefined)
  assert.equal(byId.corvo.captionPt, "[corvo em voo]")
  assert.equal(byId.corvo.captionEn, "[raven in flight]")
  assert.equal(byId["pomba-pouso"].captionPt, "[pomba pousando]")
  assert.match(byId["pomba-pouso"].desc, /sem acorde de item/)
  assert.equal(byId["pomba-afasta"].captionPt, "[pomba se afastando]")
  assert.match(byId["pomba-afasta"].desc, /sem pouso de volta/)
})

test("fases em ordem, cada uma com prova antes de virar afirmação", () => {
  assert.equal(AUDIO_PHASES.length, 4)
  for (const phase of AUDIO_PHASES) {
    assert.ok(phase.scope.length > 20, phase.id)
    assert.ok(phase.proves.length > 20, phase.id)
  }
  assert.match(AUDIO_TECH.runtime, /renderer/)
  assert.match(AUDIO_TECH.autoplay, /gesto/)
  assert.ok(AUDIO_FORBIDDEN.some((f) => /loja/.test(f)))
})
