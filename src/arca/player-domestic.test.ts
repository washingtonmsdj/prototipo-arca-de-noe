import { describe, expect, it } from "vitest"
import {
  createDomesticAnim, createDomesticPoseOut, domesticSeatedTarget,
  resolveDomesticCue, scoopCycle, stepDomestic, writeDomesticPose,
  DOMESTIC_BOUNDS, DOMESTIC_COLORS, DOMESTIC_NEW_DRAW_CALLS,
  type DomesticInput,
} from "./player-domestic"
import { FAMILY_DRAW_CALLS } from "./player-family-avatars"
import { NEIGHBOR_DRAW_CALLS } from "./player-neighbors"

/** Assenta o estado rodando o input por alguns segundos. */
function settled(input: DomesticInput, seed = 0, moving = false) {
  const state = createDomesticAnim(seed)
  for (let i = 0; i < 900; i++) stepDomestic(state, input, 1 / 60, moving)
  return { state, pose: writeDomesticPose(state, createDomesticPoseOut()) }
}

describe("refeição e oração doméstica (rodada 17)", () => {
  it("padrão neutro exato: sem cue/ronda/beat, pose zerada", () => {
    const { pose } = settled({})
    expect(pose.weight).toBe(0)
    expect(pose.cue).toBe("nenhum")
    expect(pose.headPitch).toBe(0)
    expect(pose.headYaw).toBe(0)
    expect(pose.torsoPitch).toBe(0)
    expect(pose.breathBob).toBe(0)
    expect(pose.chew).toBe(0)
    expect(pose.bowlScaleX).toBe(0)
    expect(pose.breadScale).toBe(0)
  })

  it("derivação: refeição nas rondas certas, só para quem está ocioso", () => {
    expect(resolveDomesticCue({ round: "meio_dia" })).toBe("refeicao")
    expect(resolveDomesticCue({ round: "entardecer" })).toBe("refeicao")
    expect(resolveDomesticCue({ round: "amanhecer" })).toBe("nenhum")
    expect(resolveDomesticCue({ round: "vigilia" })).toBe("nenhum")
    // Trabalhando, a ronda não puxa ninguém para a mesa.
    expect(resolveDomesticCue({ round: "meio_dia", idle: false }))
      .toBe("nenhum")
  })

  it("derivação: oração só nos beats 10/17/18", () => {
    for (const beat of [10, 17, 18])
      expect(resolveDomesticCue({ beat })).toBe("oracao")
    for (const beat of [1, 8, 9, 13, 19])
      expect(resolveDomesticCue({ beat })).toBe("nenhum")
    expect(resolveDomesticCue({ beat: null })).toBe("nenhum")
  })

  it("cue explícito vence ronda/beat, inclusive para desligar", () => {
    expect(resolveDomesticCue({ cue: "oracao", round: "meio_dia" }))
      .toBe("oracao")
    expect(resolveDomesticCue({ cue: "refeicao", beat: 17 }))
      .toBe("refeicao")
    expect(resolveDomesticCue({ cue: "nenhum", round: "entardecer" }))
      .toBe("nenhum")
    expect(resolveDomesticCue({ cue: "nenhum", beat: 18 })).toBe("nenhum")
    // Explícito vale mesmo trabalhando (cena manda).
    expect(resolveDomesticCue({ cue: "refeicao", idle: false }))
      .toBe("refeicao")
  })

  it("sentado: refeição sempre; oração sentada no ano dentro, em pé no beat", () => {
    expect(domesticSeatedTarget("refeicao", {})).toBe(1)
    expect(domesticSeatedTarget("oracao", { round: "entardecer" })).toBe(1)
    expect(domesticSeatedTarget("oracao", { beat: 17 })).toBe(0)
    expect(domesticSeatedTarget("nenhum", { round: "meio_dia" })).toBe(0)
    expect(settled({ round: "meio_dia" }).pose.seated).toBe(1)
    expect(settled({ beat: 18 }).pose.seated).toBe(0)
  })

  it("refeição: tigela no colo, pão vai da tigela à boca e volta", () => {
    // Varre um ciclo inteiro assentado e coleta os extremos da mão.
    const state = createDomesticAnim(0)
    for (let i = 0; i < 600; i++)
      stepDomestic(state, { cue: "refeicao" }, 1 / 60)
    const out = createDomesticPoseOut()
    let minY = Infinity, maxY = -Infinity, maxChew = 0
    for (let i = 0; i < 600; i++) {
      stepDomestic(state, { cue: "refeicao" }, 1 / 60)
      const pose = writeDomesticPose(state, out)
      minY = Math.min(minY, pose.rightHandY)
      maxY = Math.max(maxY, pose.rightHandY)
      maxChew = Math.max(maxChew, pose.chew)
      expect(pose.bowlScaleX).toBeGreaterThan(0)
      expect(pose.breadScale).toBeGreaterThan(0)
      // Pão acompanha a mão direita.
      expect(pose.breadY).toBeCloseTo(pose.rightHandY)
    }
    expect(minY).toBeLessThan(.65)
    expect(maxY).toBeGreaterThan(1.0)
    expect(maxY).toBeLessThanOrEqual(DOMESTIC_BOUNDS.handY[1])
    expect(maxChew).toBeGreaterThan(0)
  })

  it("ciclo da colherada: sobe, segura, volta e descansa conversando", () => {
    expect(scoopCycle(0)).toBe(0)
    expect(scoopCycle(4.4 * .25)).toBe(1)
    expect(scoopCycle(4.4 * .75)).toBe(0)
    // Mais da metade do ciclo é conversa com a mão descansando.
    let rest = 0
    for (let i = 0; i < 100; i++)
      if (scoopCycle(4.4 * i / 100) === 0) rest++
    expect(rest).toBeGreaterThan(50)
  })

  it("oração: mãos juntas e baixas, cabeça baixa, sem tigela nem pão", () => {
    const { pose } = settled({ beat: 17 })
    expect(pose.cue).toBe("oracao")
    expect(pose.weight).toBe(1)
    expect(Math.abs(pose.leftHandX - pose.rightHandX)).toBeLessThan(.1)
    expect(pose.leftHandY).toBeLessThan(1.0)
    expect(pose.rightHandY).toBeLessThan(1.0)
    expect(pose.headPitch).toBeGreaterThan(.15)
    expect(pose.headPitch).toBeLessThanOrEqual(DOMESTIC_BOUNDS.headPitch[1])
    expect(pose.headYaw).toBe(0)
    expect(pose.chew).toBe(0)
    expect(pose.bowlScaleX).toBe(0)
    expect(pose.breadScale).toBe(0)
    // Sentado no ano dentro, as mãos descem ao colo.
    const seated = settled({ cue: "oracao", round: "entardecer" }).pose
    expect(seated.leftHandY).toBeLessThan(pose.leftHandY)
  })

  it("limites sóbrios em refeição e oração, sem caricatura", () => {
    for (const input of [{ cue: "refeicao" }, { cue: "oracao" },
      { cue: "oracao", round: "vigilia" }] as DomesticInput[]) {
      const state = createDomesticAnim(3)
      const out = createDomesticPoseOut()
      for (let i = 0; i < 900; i++) {
        stepDomestic(state, input, 1 / 60)
        const pose = writeDomesticPose(state, out)
        expect(pose.headPitch).toBeGreaterThanOrEqual(0)
        expect(pose.headPitch)
          .toBeLessThanOrEqual(DOMESTIC_BOUNDS.headPitch[1])
        expect(Math.abs(pose.headYaw))
          .toBeLessThanOrEqual(-DOMESTIC_BOUNDS.headYaw[0])
        expect(pose.torsoPitch)
          .toBeLessThanOrEqual(DOMESTIC_BOUNDS.torsoPitch[1])
        expect(pose.leftHandY).toBeLessThanOrEqual(DOMESTIC_BOUNDS.handY[1])
        expect(pose.rightHandY).toBeLessThanOrEqual(DOMESTIC_BOUNDS.handY[1])
      }
    }
  })

  it("andando desfaz o momento; pausa congela peso e mastigação", () => {
    const { state } = settled({ cue: "refeicao" })
    expect(state.weight).toBe(1)
    for (let i = 0; i < 600; i++)
      stepDomestic(state, { cue: "refeicao" }, 1 / 60, true)
    expect(state.weight).toBe(0)
    expect(state.seated).toBe(0)
    // Pausa: dt 0 não avança relógio nem peso.
    const paused = createDomesticAnim(0)
    stepDomestic(paused, { cue: "refeicao" }, 0)
    expect(paused.weight).toBe(0)
    expect(paused.time).toBe(0)
  })

  it("mesa dessincronizada: seeds diferentes, fases diferentes", () => {
    const a = settled({ cue: "refeicao" }, 1).pose
    const b = settled({ cue: "refeicao" }, 2).pose
    const c = settled({ cue: "refeicao" }, 3).pose
    const hands = [a.rightHandY, b.rightHandY, c.rightHandY]
    expect(new Set(hands.map((y) => y.toFixed(3))).size).toBeGreaterThan(1)
  })

  it("transição suave: entra e sai sem salto, cue some no fim", () => {
    const state = createDomesticAnim(0)
    stepDomestic(state, { cue: "oracao" }, 1 / 60)
    expect(state.weight).toBeGreaterThan(0)
    expect(state.weight).toBeLessThan(.2)
    for (let i = 0; i < 600; i++)
      stepDomestic(state, { cue: "oracao" }, 1 / 60)
    expect(state.weight).toBe(1)
    for (let i = 0; i < 600; i++) stepDomestic(state, {}, 1 / 60)
    expect(state.weight).toBe(0)
    expect(state.cue).toBe("nenhum")
  })

  it("orçamento: zero draw calls novos, família e vizinhos em 13", () => {
    expect(DOMESTIC_NEW_DRAW_CALLS).toBe(0)
    expect(FAMILY_DRAW_CALLS).toBe(13)
    expect(NEIGHBOR_DRAW_CALLS).toBe(13)
    expect(DOMESTIC_COLORS.bowl).toMatch(/^#[0-9a-f]{6}$/)
    expect(DOMESTIC_COLORS.bread).toMatch(/^#[0-9a-f]{6}$/)
  })

  it("reuso de objeto: writeDomesticPose escreve no mesmo out", () => {
    const { state } = settled({ cue: "refeicao" })
    const out = createDomesticPoseOut()
    expect(writeDomesticPose(state, out)).toBe(out)
  })
})
