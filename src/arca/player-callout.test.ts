import { describe, expect, it } from "vitest"
import {
  CALLOUT_BOUNDS, CALLOUT_NEW_DRAW_CALLS, calloutBeatAllowed,
  calloutCooldown, calloutDeclared, calloutDuration,
  createCalloutAnim, createCalloutPoseOut, stepCallout,
  writeAvatarCalloutInput, writeCalloutPose,
  type CalloutInput, type CalloutKind,
} from "./player-callout"

const run = (
  kind: CalloutKind | null, beat: number | null, seconds: number,
  distance: number | null = 8,
) => {
  const s = createCalloutAnim(3)
  const out = createCalloutPoseOut()
  let peak = 0
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepCallout(s, { cue: kind, beat, distance }, 1 / 60)
    writeCalloutPose(s, distance, out)
    peak = Math.max(peak, out.mouthOpen)
  }
  return { s, out, peak }
}

describe("chamadas curtas como gesto visual", () => {
  it("neutro exato sem cue e sem draw call novo", () => {
    const { out } = run(null, 4, 1)
    expect(out.weight).toBe(0)
    expect(out.mouthOpen).toBe(0)
    expect(CALLOUT_NEW_DRAW_CALLS).toBe(0)
  })

  it("cue sem beat declarado não liga (guarda 21/22)", () => {
    expect(calloutDeclared({ cue: "trabalho", beat: null })).toBe(false)
    expect(run("trabalho", null, 2).peak).toBe(0)
    expect(run("trabalho", 2, 2).peak).toBe(0) // chamado: sem obra
    expect(run("trabalho", 16, 2).peak).toBe(0) // saída: sem chamada
    expect(calloutBeatAllowed("trabalho", 19)).toBe(true)
    expect(calloutBeatAllowed("aviso", 10)).toBe(true)
    expect(calloutBeatAllowed("aviso", 20)).toBe(false)
  })

  it("boca abre em sílabas dentro da faixa do rosto e fecha no fim", () => {
    const { s, out, peak } = run("trabalho", 4, .6)
    expect(peak).toBeGreaterThan(.002)
    expect(peak).toBeLessThanOrEqual(CALLOUT_BOUNDS.mouthOpen[1])
    expect(s.kind).toBe("trabalho")
    const done = run("trabalho", 4, calloutDuration("trabalho") + .2)
    expect(done.s.kind).toBeNull()
    expect(done.out.weight).toBe(0)
    expect(out.handY).toBeLessThanOrEqual(CALLOUT_BOUNDS.handY[1])
  })

  it("cooldown impede repetição em sequência; borda nova espera", () => {
    const s = createCalloutAnim(1)
    const step = (cue: CalloutKind | null, sec: number) => {
      for (let t = 0; t < sec; t += 1 / 60)
        stepCallout(s, { cue, beat: 4 }, 1 / 60)
    }
    step("trabalho", 1.4)
    expect(s.kind).toBeNull()
    step(null, .1)
    step("trabalho", .3) // dentro do cooldown: não dispara
    expect(s.kind).toBeNull()
    step(null, calloutCooldown("trabalho"))
    step("trabalho", .3)
    expect(s.kind).toBe("trabalho")
  })

  it("aviso interrompe trabalho e ignora cooldown", () => {
    const s = createCalloutAnim(1)
    const step = (cue: CalloutKind | null, sec: number) => {
      for (let t = 0; t < sec; t += 1 / 60)
        stepCallout(s, { cue, beat: 4 }, 1 / 60)
    }
    step("trabalho", .4)
    expect(s.kind).toBe("trabalho")
    step("aviso", .1)
    expect(s.kind).toBe("aviso")
    step(null, 2)
    step("aviso", .2) // cooldown do aviso não barra novo aviso
    expect(s.kind).toBe("aviso")
  })

  it("confirmação é a mais discreta; esforço é sílaba única", () => {
    expect(run("confirmacao", 4, .5).peak)
      .toBeLessThan(run("aviso", 4, .8).peak)
    expect(calloutDuration("esforco"))
      .toBeLessThan(calloutDuration("trabalho"))
  })

  it("longe demais a boca não tenta; pausa congela", () => {
    expect(run("aviso", 4, 1, 60).peak).toBe(0)
    const s = createCalloutAnim(2)
    stepCallout(s, { cue: "trabalho", beat: 4 }, .3)
    const age = s.age
    stepCallout(s, { cue: "trabalho", beat: 4 }, 0)
    expect(s.age).toBe(age)
  })

  it("limites agregados e reuso de objeto", () => {
    const out = createCalloutPoseOut()
    for (const kind of ["trabalho", "esforco", "aviso", "confirmacao"] as const) {
      const s = createCalloutAnim(5)
      for (let t = 0; t < 2; t += 1 / 60) {
        stepCallout(s, { cue: kind, beat: 12 }, 1 / 60)
        expect(writeCalloutPose(s, 25, out)).toBe(out)
        expect(out.mouthOpen).toBeGreaterThanOrEqual(0)
        expect(out.mouthOpen).toBeLessThanOrEqual(.006)
        expect(out.headPitch).toBeGreaterThanOrEqual(CALLOUT_BOUNDS.headPitch[0])
        expect(out.handY).toBeLessThanOrEqual(CALLOUT_BOUNDS.handY[1])
        expect(out.curl).toBeLessThan(.3) // mão aberta, não agarrando
      }
    }
  })

  it("cue atômico cue+beat+id: dispara, não repete, id novo redispara", () => {
    const s = createCalloutAnim(1)
    const input: CalloutInput = {}
    const step = (cue: Parameters<typeof writeAvatarCalloutInput>[1],
      legacy: CalloutKind | null, beat: number | null, sec: number) => {
      for (let x = 0; x < sec; x += 1 / 60) {
        expect(writeAvatarCalloutInput(input, cue, legacy, beat)).toBe(input)
        stepCallout(s, input, 1 / 60)
      }
    }
    // Atômico vence legado e dispensa beat do componente.
    step({ cue: "trabalho", beat: 4, id: "ev-1" }, "aviso", null, .3)
    expect(s.kind).toBe("trabalho")
    step({ cue: "trabalho", beat: 4, id: "ev-1" }, null, 4, 1.2)
    expect(s.kind).toBeNull() // mesmo id mantido: não repete
    // Id novo do mesmo tipo é borda nova (cooldown já passou).
    step(null, null, 4, calloutCooldown("trabalho"))
    step({ cue: "trabalho", beat: 4, id: "ev-2" }, null, 4, .3)
    expect(s.kind).toBe("trabalho")
  })

  it("cue atômico velho (beat diverge da cena) não liga; legado segue", () => {
    const input: CalloutInput = {}
    writeAvatarCalloutInput(input, { cue: "aviso", beat: 4, id: 1 }, null, 9)
    expect(input.cue).toBeNull()
    const s = createCalloutAnim(1)
    for (let x = 0; x < 1; x += 1 / 60) stepCallout(s, input, 1 / 60)
    expect(s.kind).toBeNull()
    // Sem cue atômico, legado callout+beat continua valendo.
    writeAvatarCalloutInput(input, null, "trabalho", 4)
    expect(input).toMatchObject({ cue: "trabalho", beat: 4, cueId: null })
    for (let x = 0; x < .3; x += 1 / 60) stepCallout(s, input, 1 / 60)
    expect(s.kind).toBe("trabalho")
    // Cue atômico fora da faixa do tipo também não liga.
    writeAvatarCalloutInput(input, { cue: "trabalho", beat: 16, id: 2 }, null, 16)
    expect(input.cue).toBe("trabalho")
    const s2 = createCalloutAnim(1)
    for (let x = 0; x < 1; x += 1 / 60) stepCallout(s2, input, 1 / 60)
    expect(s2.kind).toBeNull()
  })
})
