import { describe, expect, it } from "vitest"
import {
  createRestAnim, createRestPoseOut, fatigueLevel, resolveRestPosture,
  stepRest, writeRestPose, REST_BOUNDS, type RestCue,
} from "./player-rest"
import { FAMILY_DRAW_CALLS } from "./player-family-avatars"
import { NEIGHBOR_DRAW_CALLS } from "./player-neighbors"

/** Assenta o estado rodando o cue por alguns segundos. */
function settled(cue: RestCue, moving = false) {
  const state = createRestAnim()
  for (let i = 0; i < 600; i++) stepRest(state, cue, 1 / 60, moving)
  return writeRestPose(state, createRestPoseOut())
}

describe("cansaço e descanso (rodada 16)", () => {
  it("padrão neutro exato: sem cue, pose idêntica à anterior", () => {
    const pose = settled({})
    expect(pose.fatigue).toBe(0)
    expect(pose.sit).toBe(0)
    expect(pose.posture).toBe("em-pe")
    expect(pose.stoopExtra).toBe(0)
    expect(pose.shoulderDropExtra).toBe(0)
    expect(pose.headPitchExtra).toBe(0)
    expect(pose.strideScale).toBe(1)
    expect(pose.stepLiftScale).toBe(1)
    expect(pose.bobScale).toBe(1)
    expect(pose.armSwingScale).toBe(1)
    expect(pose.sway).toBe(0)
    expect(pose.hipHeightScale).toBe(1)
    expect(pose.breathBob).toBe(0)
  })

  it("descansado de manhã é neutro; a hora pesa um fio", () => {
    expect(fatigueLevel({ rest: "descansado", round: "amanhecer" })).toBe(0)
    expect(fatigueLevel({ rest: "descansado", round: "entardecer" }))
      .toBeGreaterThan(0)
    expect(fatigueLevel({ rest: "descansado", round: "entardecer" }))
      .toBeLessThan(fatigueLevel({ rest: "cansado", round: "amanhecer" }))
  })

  it("cansado < exausto em ombro, passo e cabeça, dentro dos limites", () => {
    const cansado = settled({ rest: "cansado" })
    const exausto = settled({ rest: "exausto" })
    for (const key of ["stoopExtra", "shoulderDropExtra", "headPitchExtra"] as const) {
      expect(cansado[key]).toBeGreaterThan(0)
      expect(exausto[key]).toBeGreaterThan(cansado[key])
      expect(exausto[key]).toBeLessThanOrEqual(REST_BOUNDS[key][1])
    }
    for (const key of ["strideScale", "stepLiftScale", "bobScale", "armSwingScale"] as const) {
      expect(cansado[key]).toBeLessThan(1)
      expect(exausto[key]).toBeLessThan(cansado[key])
      expect(exausto[key]).toBeGreaterThanOrEqual(REST_BOUNDS[key][0])
    }
    expect(exausto.fatigue).toBe(1)
  })

  it("balanço lateral só no exausto em pé, e some sentado", () => {
    const state = createRestAnim()
    let maxSway = 0
    for (let i = 0; i < 1200; i++) {
      stepRest(state, { rest: "exausto" }, 1 / 60)
      const pose = writeRestPose(state, createRestPoseOut())
      maxSway = Math.max(maxSway, Math.abs(pose.sway))
    }
    expect(maxSway).toBeGreaterThan(0)
    expect(maxSway).toBeLessThanOrEqual(REST_BOUNDS.swayAmp[1])
    const sentado = settled({ rest: "exausto", restPose: "descansando" })
    expect(sentado.sway).toBe(0)
    expect(sentado.stoopExtra).toBe(0)
  })

  it("vigília: vigia senta atento, demais descansam de cabeça baixa", () => {
    expect(resolveRestPosture({ round: "vigilia", vigil: true }))
      .toBe("sentado-vigilia")
    expect(resolveRestPosture({ round: "vigilia" })).toBe("descansando")
    expect(resolveRestPosture({ round: "entardecer" })).toBe("em-pe")
    const vigia = settled({ round: "vigilia", vigil: true, rest: "cansado" })
    const descanso = settled({ round: "vigilia", rest: "cansado" })
    expect(vigia.sit).toBe(1)
    expect(descanso.sit).toBe(1)
    expect(vigia.hipHeightScale).toBeGreaterThanOrEqual(REST_BOUNDS.hipHeightScale[0])
    expect(vigia.hipHeightScale).toBeLessThan(.6)
    // Vigia mais ereto e de cabeça mais alta que quem descansa.
    expect(vigia.sitPitch).toBeLessThan(descanso.sitPitch)
    expect(vigia.sitHeadPitch).toBeLessThan(descanso.sitHeadPitch)
    // Mãos nos joelhos do vigia, no colo de quem descansa.
    expect(vigia.handZ).toBeGreaterThan(descanso.handZ)
    expect(vigia.handSpread).toBeGreaterThan(descanso.handSpread)
  })

  it("olhar do vigia varre devagar; descanso cochila sem varrer", () => {
    const vigia = createRestAnim()
    let maxYaw = 0
    for (let i = 0; i < 1800; i++) {
      stepRest(vigia, { round: "vigilia", vigil: true }, 1 / 60)
      maxYaw = Math.max(maxYaw,
        Math.abs(writeRestPose(vigia, createRestPoseOut()).vigilYaw))
    }
    expect(maxYaw).toBeGreaterThan(.2)
    expect(maxYaw).toBeLessThanOrEqual(.38)
    const descanso = createRestAnim()
    let maxNod = 0
    for (let i = 0; i < 1800; i++) {
      stepRest(descanso, { round: "vigilia" }, 1 / 60)
      const pose = writeRestPose(descanso, createRestPoseOut())
      expect(pose.vigilYaw).toBe(0)
      maxNod = Math.max(maxNod, pose.dozeNod)
    }
    expect(maxNod).toBeGreaterThan(0)
    expect(maxNod).toBeLessThanOrEqual(.045)
  })

  it("override da cena vence a ronda; andando nunca senta", () => {
    expect(resolveRestPosture({ round: "vigilia", restPose: "em-pe" }))
      .toBe("em-pe")
    expect(resolveRestPosture({ round: "meio_dia", restPose: "descansando" }))
      .toBe("descansando")
    const andando = settled({ round: "vigilia", vigil: true }, true)
    expect(andando.sit).toBe(0)
    expect(andando.hipHeightScale).toBe(1)
  })

  it("transição suave: senta e levanta sem salto, pausa congela", () => {
    const state = createRestAnim()
    stepRest(state, { round: "vigilia", vigil: true }, 1 / 60)
    expect(state.sit).toBeGreaterThan(0)
    expect(state.sit).toBeLessThan(.2)
    for (let i = 0; i < 600; i++)
      stepRest(state, { round: "vigilia", vigil: true }, 1 / 60)
    expect(state.sit).toBe(1)
    // Pausa: dt 0 não muda nada, nem o relógio.
    const frozen = { ...state }
    stepRest(state, { round: "amanhecer", rest: "descansado" }, 0)
    expect(state).toEqual(frozen)
    // Levanta e recupera ao amanhecer descansado.
    for (let i = 0; i < 900; i++)
      stepRest(state, { round: "amanhecer", rest: "descansado" }, 1 / 60)
    expect(state.sit).toBe(0)
    expect(state.fatigue).toBe(0)
  })

  it("reuso de objeto: writeRestPose escreve no out dado", () => {
    const state = createRestAnim()
    stepRest(state, { rest: "cansado" }, 1)
    const out = createRestPoseOut()
    expect(writeRestPose(state, out)).toBe(out)
    expect(out.fatigue).toBeGreaterThan(0)
  })

  it("orçamento inalterado: família e vizinhos seguem em 13 draw calls", () => {
    expect(FAMILY_DRAW_CALLS).toBe(13)
    expect(NEIGHBOR_DRAW_CALLS).toBe(13)
  })
})
