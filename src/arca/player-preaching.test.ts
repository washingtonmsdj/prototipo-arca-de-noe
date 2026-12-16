import { describe, expect, it } from "vitest"
import {
  PREACHING_BOUNDS, PREACHING_NEW_DRAW_CALLS, createPreachingAnim,
  createPreachingPoseOut, listeningResponse, phraseCycle,
  preachingBeatIntensity, preachingDeclared, preachingTargetWeight,
  stepPreaching,
  writePreachingPose,
} from "./player-preaching"
import {
  createSocialState, stepSocial, type SocialInput,
} from "./player-social"

function runPreaching(
  input: { cue?: boolean | null, beat?: number | null },
  seconds = 3, moving = false,
) {
  const state = createPreachingAnim()
  for (let t = 0; t < seconds; t += 1 / 60)
    stepPreaching(state, input, 1 / 60, moving)
  return state
}

function runSocial(patch: Partial<SocialInput>, seconds = 3) {
  const state = createSocialState()
  const frame: SocialInput = {
    distanceToPlayer: 4, orderToken: null, cue: "escuta", ...patch,
  }
  for (let t = 0; t < seconds; t += 1 / 60)
    stepSocial(state, frame, 1 / 60)
  return state
}

describe("player-preaching", () => {
  it("sem cue é neutro exato: peso 0 e pose zerada", () => {
    const state = runPreaching({ beat: 5 })
    expect(state.weight).toBe(0)
    const pose = writePreachingPose(state, createPreachingPoseOut())
    expect(pose.weight).toBe(0)
    expect(pose.phrase).toBe(0)
    expect(pose.headYaw).toBe(0)
    expect(pose.curlLeft).toBe(0)
    expect(PREACHING_NEW_DRAW_CALLS).toBe(0)
  })

  it("por beat: obra cheia, animais/entrada arrefecem, fora de 3–9 zero", () => {
    expect(preachingBeatIntensity(4)).toBe(1)
    expect(preachingBeatIntensity(6)).toBe(1)
    expect(preachingBeatIntensity(3)).toBeLessThan(1)
    expect(preachingBeatIntensity(8)).toBeLessThan(
      preachingBeatIntensity(7))
    expect(preachingBeatIntensity(9)).toBeLessThan(
      preachingBeatIntensity(8))
    for (const beat of [1, 2, 10, 12, 17, 18, 19, 0, 99])
      expect(preachingBeatIntensity(beat)).toBe(0)
    expect(preachingBeatIntensity(null)).toBe(0)
    // Cue explícito não prega dentro da arca nem no epílogo.
    expect(preachingTargetWeight({ cue: true, beat: 12 })).toBe(0)
    expect(preachingTargetWeight({ cue: true, beat: 18 })).toBe(0)
    expect(preachingTargetWeight({ cue: true, beat: 5 })).toBe(1)
    expect(preachingTargetWeight({ cue: false, beat: 5 })).toBe(0)
    const inside = runPreaching({ cue: true, beat: 11 })
    expect(inside.weight).toBe(0)
  })

  it("cue sem beat 3–9 declarado não liga (armadilha fechada, rodada 22)", () => {
    expect(preachingDeclared({ cue: true })).toBe(false)
    expect(preachingDeclared({ cue: true, beat: null })).toBe(false)
    expect(preachingTargetWeight({ cue: true })).toBe(0)
    expect(runPreaching({ cue: true }).weight).toBe(0)
    expect(preachingDeclared({ cue: true, beat: 5 })).toBe(true)
    expect(preachingDeclared({ beat: 5 })).toBe(false)
    for (const beat of [1, 2, 10, 16, 19])
      expect(preachingDeclared({ cue: true, beat })).toBe(false)
    // Escuta idem: cue social sem beat na faixa não aquieta ninguém.
    const semBeat = runSocial({ stance: "curiosidade" })
    expect(semBeat.stillness).toBeLessThan(.05)
    expect(semBeat.turnAway).toBe(0)
  })

  it("gesto sóbrio dentro dos limites, com pausa entre frases", () => {
    const state = runPreaching({ cue: true, beat: 5 }, 12)
    expect(state.weight).toBeGreaterThan(.99)
    const out = createPreachingPoseOut()
    let sawPhrase = false
    let sawPause = false
    for (let t = 0; t < 12; t += 1 / 30) {
      state.time = t
      const pose = writePreachingPose(state, out)
      expect(pose.headYaw).toBeGreaterThanOrEqual(
        PREACHING_BOUNDS.headYaw[0])
      expect(pose.headYaw).toBeLessThanOrEqual(
        PREACHING_BOUNDS.headYaw[1])
      expect(pose.headPitch).toBeGreaterThanOrEqual(
        PREACHING_BOUNDS.headPitch[0])
      expect(pose.headPitch).toBeLessThanOrEqual(
        PREACHING_BOUNDS.headPitch[1])
      expect(pose.torsoPitch).toBeLessThanOrEqual(
        PREACHING_BOUNDS.torsoPitch[1])
      // Mão que gesticula nunca passa do peito: sem púlpito.
      expect(pose.leftHandY).toBeLessThanOrEqual(
        PREACHING_BOUNDS.handY[1])
      expect(Math.abs(pose.leftHandX)).toBeLessThanOrEqual(
        PREACHING_BOUNDS.handSpread[1])
      // Direita firme no cajado plantado o tempo todo.
      expect(pose.staffTipY).toBe(0)
      expect(pose.curlRight).toBeGreaterThan(pose.curlLeft)
      if (pose.phrase > .8) sawPhrase = true
      if (pose.phrase === 0) sawPause = true
    }
    expect(sawPhrase).toBe(true)
    expect(sawPause).toBe(true)
    expect(phraseCycle(0)).toBe(0)
  })

  it("andar desfaz o gesto e pausa congela o relógio", () => {
    const state = runPreaching({ cue: true, beat: 5 }, 3)
    expect(state.weight).toBeGreaterThan(.9)
    for (let t = 0; t < 3; t += 1 / 60)
      stepPreaching(state, { cue: true, beat: 5 }, 1 / 60, true)
    expect(state.weight).toBeLessThan(.01)
    const time = state.time
    stepPreaching(state, { cue: true, beat: 5 }, 0)
    expect(state.time).toBe(time)
  })

  it("escuta por tom: curiosidade para, indiferença segue, escárnio meneia, silêncio aquieta", () => {
    const curiosidade = listeningResponse("curiosidade", 5)
    const indiferenca = listeningResponse("indiferenca", 5)
    const escarnio = listeningResponse("escarnio", 5)
    const silencio = listeningResponse("silencio", 5)
    expect(curiosidade.stillness).toBeGreaterThan(indiferenca.stillness)
    expect(curiosidade.gaze).toBe(1)
    expect(indiferenca.turnAway).toBeGreaterThan(curiosidade.turnAway)
    expect(escarnio.headShake).toBeGreaterThan(0)
    expect(escarnio.stillness).toBeLessThan(indiferenca.stillness)
    expect(silencio.stillness).toBe(1)
    expect(silencio.headBow).toBeGreaterThan(curiosidade.headBow)
    // Despedida pesada só pesa no beat 9; antes lê como silêncio.
    expect(listeningResponse("despedida_pesada", 9).headBow)
      .toBeGreaterThan(listeningResponse("despedida_pesada", 6).headBow)
    // Sem tom: escuta plena da rodada 8, compatível.
    expect(listeningResponse(null, 5).stillness).toBe(1)
    expect(listeningResponse(undefined).gaze).toBe(1)
  })

  it("social consome o tom sem contador: quietude/olhar/meneio assentam e voltam", () => {
    const curioso = runSocial({ stance: "curiosidade", beat: 5 })
    expect(curioso.stillness).toBeGreaterThan(.85)
    expect(curioso.gazeWeight).toBeGreaterThan(.95)
    expect(curioso.turnAway).toBeLessThan(.05)

    const indiferente = runSocial({ stance: "indiferenca", beat: 5 })
    expect(indiferente.stillness).toBeLessThan(.5)
    expect(indiferente.turnAway).toBeGreaterThan(.1)

    // Escárnio meneia a cabeça em algum momento do ciclo.
    const state = createSocialState()
    const frame: SocialInput = {
      distanceToPlayer: 4, orderToken: null, cue: "escuta",
      stance: "escarnio", beat: 5,
    }
    let maxShake = 0
    for (let t = 0; t < 4; t += 1 / 60) {
      stepSocial(state, frame, 1 / 60)
      maxShake = Math.max(maxShake, Math.abs(state.headShake))
    }
    expect(maxShake).toBeGreaterThan(.01)
    expect(maxShake).toBeLessThan(.2)

    // Fim da pregação: volta à rotina, meneio e virada somem.
    const back: SocialInput = {
      distanceToPlayer: 30, orderToken: null, cue: "normal",
      stance: "escarnio", beat: 5,
    }
    for (let t = 0; t < 4; t += 1 / 60) stepSocial(state, back, 1 / 60)
    expect(state.stillness).toBeLessThan(.05)
    expect(Math.abs(state.headShake)).toBeLessThan(.01)
    expect(state.turnAway).toBeLessThan(.05)

    // Sem tom declarado, escuta plena de sempre (com beat na faixa).
    const pleno = runSocial({ beat: 5 })
    expect(pleno.stillness).toBeGreaterThan(.95)
    expect(pleno.headShake).toBe(0)
  })

  it("reuso de objeto: pose escrita no mesmo out, sem alocação nova", () => {
    const state = runPreaching({ cue: true, beat: 6 }, 2)
    const out = createPreachingPoseOut()
    expect(writePreachingPose(state, out)).toBe(out)
    expect(stepPreaching(state, { cue: true, beat: 6 }, 1 / 60))
      .toBe(state)
  })
})
