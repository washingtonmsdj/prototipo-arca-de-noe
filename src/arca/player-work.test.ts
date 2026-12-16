import { describe, expect, it } from "vitest"
import {
  createNoeWorkState, noeWorkCycleHz, noeWorkSpeedFactor, stepNoeWork,
  type NoeWorkAction, type NoeWorkInput,
} from "./player-work"

const run = (
  action: NoeWorkAction, seconds = 1.5, extra: Partial<NoeWorkInput> = {},
  speed = 0,
) => {
  const state = createNoeWorkState()
  const input: NoeWorkInput = { action, ...extra }
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepNoeWork(state, input, 1 / 60, speed)
  }
  return state
}

describe("gestos de trabalho do Noé", () => {
  it("ocioso não tem peso e o cajado fica na mão", () => {
    const s = run("ocioso")
    expect(s.weight).toBe(0)
    expect(s.propKind).toBe("cajado")
    expect(s.staffMode).toBe("mao")
  })

  it("coletar madeira: machado, cajado some, tronco inclina no golpe", () => {
    const s = run("coletar_madeira", 2, { progress: .75 })
    expect(s.weight).toBeGreaterThan(.95)
    expect(s.propKind).toBe("machado")
    expect(s.staffMode).toBe("some")
    expect(s.lean).toBeGreaterThan(.25)
    // Cabeça do machado à frente das mãos no fim do golpe.
    expect(s.knobZ).toBeGreaterThan(s.rightWristZ)
  })

  it("carregar feixe e pote: duas mãos na carga, andando junto", () => {
    const feixe = run("carregar_feixe", 1.5, {}, 3)
    expect(feixe.weight).toBeGreaterThan(.95)
    expect(feixe.propKind).toBe("feixe")
    expect(feixe.leftWristZ).toBeGreaterThan(.3)
    expect(feixe.rightWristZ).toBeGreaterThan(.3)
    expect(feixe.propRadiusScale).toBeGreaterThan(2)
    const pote = run("carregar_pote", 1.5, {}, 6)
    expect(pote.weight).toBeGreaterThan(.95)
    expect(pote.propKind).toBe("pote")
    expect(pote.knobY).toBeLessThan(pote.propAY) // pote pendura da alça
  })

  it("trabalhar módulo: martelo na direita, esquerda firma a peça", () => {
    const s = run("trabalhar_modulo", 2, { progress: .75 })
    expect(s.propKind).toBe("martelo")
    expect(s.leftWristZ).toBeGreaterThan(.4)
    expect(s.headPitch).toBeGreaterThan(.25)
    expect(s.knobZ).toBeGreaterThan(s.rightWristZ)
  })

  it("entregar segue o progress do núcleo: pousa a carga no fim", () => {
    const inicio = run("entregar", 1.5, { resource: "madeira", progress: 0 })
    const fim = run("entregar", 1.5, { resource: "madeira", progress: 1 })
    expect(inicio.propKind).toBe("feixe")
    expect(fim.knobY).toBeLessThan(inicio.knobY - .25)
    expect(fim.knobZ).toBeGreaterThan(inicio.knobZ + .25)
    expect(fim.lean).toBeGreaterThan(inicio.lean)
    const pote = run("entregar", 1.5, { resource: "betume", progress: .5 })
    expect(pote.propKind).toBe("pote")
  })

  it("alimentar: cesto na esquerda, cajado apoiado ao lado", () => {
    const s = run("alimentar", 2, { progress: .25 })
    expect(s.propKind).toBe("cesto")
    expect(s.staffMode).toBe("apoiado")
    expect(s.propAY).toBe(0) // pé do cajado no chão
    expect(s.propBY).toBeGreaterThan(1.3)
    expect(s.knobX).toBeGreaterThan(0) // cesto do lado esquerdo
    expect(s.rightWristZ).toBeGreaterThan(.4) // mão servindo à frente
  })

  it("progress sincroniza a fase; sem progress, relógio interno gira", () => {
    const sync = run("coletar_madeira", .5, { progress: .3 })
    expect(sync.phase).toBeCloseTo(.3, 6)
    const livre = run("coletar_madeira", 1)
    expect(livre.phase).toBeGreaterThan(.7)
    expect(noeWorkCycleHz("trabalhar_modulo"))
      .toBeGreaterThan(noeWorkCycleHz("alimentar"))
  })

  it("tarefa parada some andando; carregar não", () => {
    expect(noeWorkSpeedFactor("coletar_madeira", 3)).toBe(0)
    expect(noeWorkSpeedFactor("carregar_feixe", 6)).toBe(1)
    const andando = run("trabalhar_modulo", 2, {}, 3)
    expect(andando.weight).toBeLessThan(.05)
  })

  it("pausa congela e não consome a troca de ação", () => {
    const s = run("coletar_madeira", 1)
    const phase = s.phase
    const weight = s.weight
    stepNoeWork(s, { action: "alimentar" }, 0)
    expect(s.phase).toBe(phase)
    expect(s.weight).toBe(weight)
    expect(s.lastAction).toBe("coletar_madeira")
  })

  it("crossfade entre ações mantém peso total ≤ 1 e pose finita", () => {
    const s = createNoeWorkState()
    const input: NoeWorkInput = { action: "coletar_madeira" }
    for (let i = 0; i < 90; i++) stepNoeWork(s, input, 1 / 60)
    input.action = "carregar_feixe"
    for (let i = 0; i < 12; i++) {
      stepNoeWork(s, input, 1 / 60, 2)
      expect(s.weight).toBeLessThanOrEqual(1)
      for (const v of [s.lean, s.leftWristY, s.rightWristZ, s.knobY]) {
        expect(Number.isFinite(v)).toBe(true)
      }
    }
    expect(s.wFeixe).toBeGreaterThan(s.wColetar)
  })
})
