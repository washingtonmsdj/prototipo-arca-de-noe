import { describe, expect, it } from "vitest"
import {
  createFreeAnim, createFreePoseOut, freeCycle, freeModeDeclared,
  freeRetreat, freeRoleForIndex, freeTargetWeight, resolveFreeRole,
  stepFree, writeFreePose,
  FREE_BOUNDS, FREE_MIN_DISTANCE, FREE_NEW_DRAW_CALLS,
  type FreeInput, type FreeRole,
} from "./player-free"
import { FAMILY_DRAW_CALLS } from "./player-family-avatars"

/** Assenta o estado rodando o input por alguns segundos. */
function settled(input: FreeInput, seed = 0, moving = false) {
  const state = createFreeAnim(seed)
  for (let i = 0; i < 900; i++) stepFree(state, input, 1 / 60, moving)
  return { state, pose: writeFreePose(state, createFreePoseOut()) }
}

const ROLES: FreeRole[] = ["plantar", "cuidar_curral", "visitar_arca"]

describe("família no modo livre (rodada 21)", () => {
  it("padrão neutro exato: sem declaração, pose zerada e ferramenta fica", () => {
    const { pose } = settled({})
    expect(pose.weight).toBe(0)
    expect(pose.role).toBe("nenhum")
    expect(pose.gaze).toBe(0)
    expect(pose.headPitch).toBe(0)
    expect(pose.torsoPitch).toBe(0)
    expect(pose.stepAside).toBe(0)
    expect(pose.stepBack).toBe(0)
    expect(pose.toolFade).toBe(1)
    expect(pose.prop).toBe("nenhum")
    expect(pose.propScaleX).toBe(0)
  })

  it("papel explícito sem modo livre declarado não liga (armadilha fechada)", () => {
    for (const role of ROLES) {
      expect(resolveFreeRole({ role })).toBe("nenhum")
      expect(freeTargetWeight({ role })).toBe(0)
      expect(settled({ role }).pose.weight).toBe(0)
    }
    expect(resolveFreeRole({ role: "auto" })).toBe("nenhum")
    expect(freeModeDeclared({})).toBe(false)
    expect(freeModeDeclared({ freeMode: false })).toBe(false)
  })

  it("declaração: beat 19 ou flag; beat da campanha vence a flag", () => {
    expect(freeModeDeclared({ beat: 19 })).toBe(true)
    expect(freeModeDeclared({ freeMode: true })).toBe(true)
    for (const beat of [1, 8, 16, 17, 18]) {
      expect(freeModeDeclared({ beat })).toBe(false)
      expect(freeModeDeclared({ beat, freeMode: true })).toBe(false)
      expect(resolveFreeRole({ beat, freeMode: true, role: "plantar" }))
        .toBe("nenhum")
    }
  })

  it("derivação: rodízio plantar/curral/visita, só ocioso", () => {
    expect(freeRoleForIndex(0)).toBe("plantar")
    expect(freeRoleForIndex(1)).toBe("cuidar_curral")
    expect(freeRoleForIndex(2)).toBe("visitar_arca")
    expect(freeRoleForIndex(3)).toBe("plantar")
    expect(resolveFreeRole({ beat: 19, index: 1 })).toBe("cuidar_curral")
    expect(resolveFreeRole({ freeMode: true, index: 2 }))
      .toBe("visitar_arca")
    // Trabalhando/transportando, a derivação não puxa ninguém.
    expect(resolveFreeRole({ beat: 19, index: 0, idle: false }))
      .toBe("nenhum")
  })

  it("papel explícito vence com declaração; 'nenhum' desliga; 'auto' roda", () => {
    expect(resolveFreeRole({ role: "visitar_arca", beat: 19, index: 0 }))
      .toBe("visitar_arca")
    expect(resolveFreeRole({ role: "nenhum", beat: 19, index: 0 }))
      .toBe("nenhum")
    expect(resolveFreeRole({ role: "auto", beat: 19, index: 4 }))
      .toBe("cuidar_curral")
    expect(resolveFreeRole({ role: "plantar", freeMode: true, idle: false }))
      .toBe("plantar")
  })

  it("faixa de distância: longe atenção quieta, perto demais encolhe", () => {
    const base = { role: "cuidar_curral" as const, beat: 19 }
    expect(freeTargetWeight({ ...base, focusDistance: 6 })).toBe(1)
    expect(freeTargetWeight({ ...base, focusDistance: 30 })).toBe(.35)
    const mid = freeTargetWeight({ ...base, focusDistance: 17 })
    expect(mid).toBeGreaterThan(.35)
    expect(mid).toBeLessThan(1)
    const near = freeTargetWeight({ ...base, focusDistance: .9 })
    expect(near).toBeGreaterThan(.5)
    expect(near).toBeLessThan(1)
    expect(freeTargetWeight(base)).toBe(1)
  })

  it("recuo por proximidade: corpo dá espaço, nunca a mão alcança", () => {
    const base = { role: "visitar_arca" as const, beat: 19 }
    expect(freeRetreat({ ...base, focusDistance: FREE_MIN_DISTANCE }))
      .toBe(0)
    expect(freeRetreat({ ...base, focusDistance: 5 })).toBe(0)
    expect(freeRetreat(base)).toBe(0)
    expect(freeRetreat({ ...base, focusDistance: 0 })).toBe(1)
    const { pose } = settled({ ...base, focusDistance: .6 })
    expect(pose.retreat).toBeGreaterThan(.5)
    expect(pose.stepBack).toBeGreaterThan(0)
    expect(pose.stepBack).toBeLessThanOrEqual(FREE_BOUNDS.stepBack[1])
    // Encostado no casco, a mão encolhe em vez de tocar.
    const far = settled({ ...base, focusDistance: 6 }).pose
    expect(pose.leftHandZ).toBeLessThan(far.leftHandZ)
  })

  it("plantar: cesto de sementes, direita espalha baixo e abre os dedos", () => {
    const { state, pose } = settled({ role: "plantar", beat: 19 })
    expect(pose.weight).toBe(1)
    expect(pose.prop).toBe("sementes")
    expect(pose.propScaleX).toBeGreaterThan(0)
    expect(pose.toolFade).toBe(0)
    expect(pose.torsoPitch).toBeGreaterThan(.2)
    // No auge do ciclo a direita desce e os dedos abrem (soltar).
    let minY = 9, minCurl = 9
    for (let i = 0; i < 600; i++) {
      stepFree(state, { role: "plantar", beat: 19 }, 1 / 60)
      const p = writeFreePose(state, createFreePoseOut())
      minY = Math.min(minY, p.rightHandY)
      minCurl = Math.min(minCurl, p.curlRight)
    }
    expect(minY).toBeLessThan(.75)
    expect(minCurl).toBeLessThan(.3)
    expect(pose.curlLeft).toBeGreaterThan(.4)
  })

  it("curral: feno nas duas mãos, sem gesto de ordenha/laço", () => {
    const { pose } = settled({ role: "cuidar_curral", beat: 19 })
    expect(pose.weight).toBe(1)
    expect(pose.prop).toBe("feno")
    expect(pose.propScaleX).toBeGreaterThan(0)
    expect(pose.leftHandY).toBeLessThan(1)
    expect(pose.rightHandY).toBeLessThan(1)
    expect(pose.curlLeft).toBeGreaterThan(.3)
    expect(pose.curlRight).toBeGreaterThan(.3)
    expect(pose.headPitch).toBeGreaterThan(0)
  })

  it("visita: cabeça erguida e mãos vazias — memória, não reverência", () => {
    const { pose } = settled({ role: "visitar_arca", beat: 19 })
    expect(pose.weight).toBe(1)
    expect(pose.prop).toBe("nenhum")
    expect(pose.propScaleX).toBe(0)
    expect(pose.headPitch).toBeLessThan(0)
    expect(pose.torsoPitch).toBeLessThan(.05)
    expect(pose.gaze).toBe(1)
    expect(pose.curlLeft).toBeLessThan(.25)
    expect(pose.curlRight).toBeLessThan(.25)
  })

  it("limites contidos nos três papéis, agregados no tempo", () => {
    for (const role of ROLES) {
      const state = createFreeAnim(3)
      let maxHandY = 0, maxHandZ = 0, maxSpread = 0
      let minHead = 9, maxHead = -9, maxTorso = 0
      for (let i = 0; i < 1200; i++) {
        stepFree(state, { role, beat: 19, focusDistance: 6 }, 1 / 60)
        const p = writeFreePose(state, createFreePoseOut(), -1)
        maxHandY = Math.max(maxHandY, p.leftHandY, p.rightHandY)
        maxHandZ = Math.max(maxHandZ, p.leftHandZ, p.rightHandZ)
        maxSpread = Math.max(maxSpread,
          Math.abs(p.leftHandX), Math.abs(p.rightHandX))
        minHead = Math.min(minHead, p.headPitch)
        maxHead = Math.max(maxHead, p.headPitch)
        maxTorso = Math.max(maxTorso, p.torsoPitch)
        expect(Math.abs(p.stepAside))
          .toBeLessThanOrEqual(FREE_BOUNDS.stepAside[1])
        expect(p.stepBack).toBeLessThanOrEqual(FREE_BOUNDS.stepBack[1])
      }
      expect(maxHandY).toBeLessThanOrEqual(FREE_BOUNDS.handY[1])
      expect(maxHandZ).toBeLessThanOrEqual(FREE_BOUNDS.handZ[1])
      expect(maxSpread).toBeLessThanOrEqual(FREE_BOUNDS.handSpread[1])
      expect(minHead).toBeGreaterThanOrEqual(FREE_BOUNDS.headPitch[0])
      expect(maxHead).toBeLessThanOrEqual(FREE_BOUNDS.headPitch[1])
      expect(maxTorso).toBeLessThanOrEqual(FREE_BOUNDS.torsoPitch[1])
    }
  })

  it("ciclo lento: maioria de presença quieta, sem ritmo de produção", () => {
    let quiet = 0
    for (let i = 0; i < 900; i++)
      if (freeCycle(i / 100) === 0) quiet++
    expect(quiet / 900).toBeGreaterThan(.35)
    expect(freeCycle(0)).toBe(0)
    expect(Math.max(...Array.from({ length: 90 }, (_, i) => freeCycle(i / 10))))
      .toBe(1)
  })

  it("andando desfaz, pausa congela, sair do modo livre apaga", () => {
    const walking = settled({ role: "plantar", beat: 19 }, 0, true)
    expect(walking.pose.weight).toBe(0)
    const state = createFreeAnim(1)
    for (let i = 0; i < 300; i++)
      stepFree(state, { role: "plantar", beat: 19 }, 1 / 60)
    const frozen = { ...state }
    stepFree(state, { role: "plantar", beat: 19 }, 0)
    expect(state).toEqual(frozen)
    for (let i = 0; i < 900; i++) stepFree(state, { beat: 18 }, 1 / 60)
    const pose = writeFreePose(state, createFreePoseOut())
    expect(pose.weight).toBe(0)
    expect(pose.role).toBe("nenhum")
    expect(pose.toolFade).toBe(1)
  })

  it("dessincronia por seed: a família não semeia em uníssono", () => {
    const a = settled({ role: "plantar", beat: 19 }, 1)
    const b = settled({ role: "plantar", beat: 19 }, 2)
    expect(a.state.time).not.toBe(b.state.time)
    let differ = false
    for (let i = 0; i < 300 && !differ; i++) {
      stepFree(a.state, { role: "plantar", beat: 19 }, 1 / 60)
      stepFree(b.state, { role: "plantar", beat: 19 }, 1 / 60)
      const pa = writeFreePose(a.state, createFreePoseOut())
      const pb = writeFreePose(b.state, createFreePoseOut())
      if (Math.abs(pa.rightHandY - pb.rightHandY) > .01) differ = true
    }
    expect(differ).toBe(true)
  })

  it("orçamento: nenhum draw call novo, família segue em 13", () => {
    expect(FREE_NEW_DRAW_CALLS).toBe(0)
    expect(FAMILY_DRAW_CALLS).toBe(13)
  })

  it("reuso de objeto: writeFreePose escreve no out dado", () => {
    const state = createFreeAnim(0)
    for (let i = 0; i < 300; i++)
      stepFree(state, { role: "cuidar_curral", beat: 19 }, 1 / 60)
    const out = createFreePoseOut()
    expect(writeFreePose(state, out)).toBe(out)
    expect(out.role).toBe("cuidar_curral")
  })
})
