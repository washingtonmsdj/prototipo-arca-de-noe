import { describe, expect, it } from "vitest"
import {
  createEmbarkAnim, createEmbarkPoseOut, embarkBeatIntensity,
  embarkCycle, embarkDeclared, embarkMinDistance, embarkRetreat,
  embarkRoleForIndex, embarkTargetWeight, resolveEmbarkRole,
  stepEmbark, writeEmbarkPose, EMBARK_BOUNDS,
  EMBARK_MIN_DISTANCE, EMBARK_NEW_DRAW_CALLS,
  EMBARK_SMALL_BIRD_MIN_DISTANCE,
  type EmbarkInput, type EmbarkRole,
} from "./player-embark"
import { FAMILY_DRAW_CALLS } from "./player-family-avatars"

/** Assenta o estado rodando o input por alguns segundos. */
function settled(input: EmbarkInput, seed = 0, moving = false) {
  const state = createEmbarkAnim(seed)
  for (let i = 0; i < 900; i++) stepEmbark(state, input, 1 / 60, moving)
  return { state, pose: writeEmbarkPose(state, createEmbarkPoseOut()) }
}

/** Extremos da pose num ciclo inteiro já assentado. */
function poseRange(input: EmbarkInput, seed = 0) {
  const { state } = settled(input, seed)
  const out = createEmbarkPoseOut()
  const range = {
    maxHandY: -Infinity, maxHandZ: -Infinity,
    maxSpread: 0, maxHeadPitch: -Infinity, maxCurl: 0,
    minAbsStepAside: Infinity,
  }
  for (let i = 0; i < 900; i++) {
    stepEmbark(state, input, 1 / 60)
    const pose = writeEmbarkPose(state, out)
    range.maxHandY = Math.max(range.maxHandY,
      pose.leftHandY, pose.rightHandY)
    range.maxHandZ = Math.max(range.maxHandZ,
      pose.leftHandZ, pose.rightHandZ)
    range.maxSpread = Math.max(range.maxSpread,
      Math.abs(pose.leftHandX), Math.abs(pose.rightHandX))
    range.maxHeadPitch = Math.max(range.maxHeadPitch, pose.headPitch)
    range.maxCurl = Math.max(range.maxCurl, pose.curlLeft, pose.curlRight)
    range.minAbsStepAside = Math.min(range.minAbsStepAside,
      Math.abs(pose.stepAside))
  }
  return range
}

describe("entrada dos animais acompanhada (rodada 19)", () => {
  it("padrão neutro exato: sem papel/beat, pose zerada e ferramenta fica", () => {
    const { pose } = settled({})
    expect(pose.weight).toBe(0)
    expect(pose.role).toBe("nenhum")
    expect(pose.gaze).toBe(0)
    expect(pose.headPitch).toBe(0)
    expect(pose.torsoPitch).toBe(0)
    expect(pose.stepAside).toBe(0)
    expect(pose.stepBack).toBe(0)
    expect(pose.toolFade).toBe(1)
  })

  it("derivação: rodízio de papéis só nos beats 8/9, só para ocioso", () => {
    expect(embarkRoleForIndex(0)).toBe("guiar")
    expect(embarkRoleForIndex(1)).toBe("abrir_caminho")
    expect(embarkRoleForIndex(2)).toBe("acalmar")
    expect(embarkRoleForIndex(3)).toBe("guiar")
    expect(resolveEmbarkRole({ beat: 8, index: 1 })).toBe("abrir_caminho")
    expect(resolveEmbarkRole({ beat: 9, index: 2 })).toBe("acalmar")
    for (const beat of [1, 7, 10, 11, 18])
      expect(resolveEmbarkRole({ beat, index: 0 })).toBe("nenhum")
    // Trabalhando, o beat não puxa ninguém para a lateral da fila.
    expect(resolveEmbarkRole({ beat: 8, index: 0, idle: false }))
      .toBe("nenhum")
  })

  it("papel explícito vence; 'nenhum' desliga; beat fora da faixa zera", () => {
    expect(resolveEmbarkRole({ role: "acalmar", beat: 8, index: 0 }))
      .toBe("acalmar")
    expect(resolveEmbarkRole({ role: "nenhum", beat: 8, index: 0 }))
      .toBe("nenhum")
    expect(resolveEmbarkRole({ role: "auto", beat: 8, index: 4 }))
      .toBe("abrir_caminho")
    // Explícito vale mesmo trabalhando (cena manda, com beat)...
    expect(resolveEmbarkRole({ role: "guiar", beat: 8, idle: false }))
      .toBe("guiar")
    // ...mas beat declarado fora de 8/9 zera o peso (sem guiar na obra).
    expect(embarkTargetWeight({ role: "guiar", beat: 5 })).toBe(0)
    expect(embarkTargetWeight({ role: "guiar", beat: 11 })).toBe(0)
    expect(embarkTargetWeight({ role: "guiar", beat: 8 })).toBe(1)
    expect(embarkBeatIntensity(8)).toBe(1)
    expect(embarkBeatIntensity(9)).toBeLessThan(1)
    expect(embarkBeatIntensity(null)).toBe(0)
  })

  it("papel sem beat 8/9 declarado não liga (armadilha fechada, rodada 22)", () => {
    const roles: EmbarkRole[] = ["guiar", "abrir_caminho", "acalmar"]
    for (const role of roles) {
      expect(embarkDeclared({ role })).toBe(false)
      expect(resolveEmbarkRole({ role })).toBe("nenhum")
      expect(resolveEmbarkRole({ role, beat: null })).toBe("nenhum")
      expect(embarkTargetWeight({ role })).toBe(0)
      expect(embarkRetreat({ role, animalDistance: 0 })).toBe(0)
      expect(settled({ role }).pose.weight).toBe(0)
    }
    expect(resolveEmbarkRole({ role: "auto", index: 4 })).toBe("nenhum")
    expect(embarkDeclared({ beat: 8 })).toBe(true)
    expect(embarkDeclared({ beat: 9 })).toBe(true)
    for (const beat of [1, 7, 10, 16, 19])
      expect(embarkDeclared({ beat, role: "guiar" })).toBe(false)
  })

  it("faixa de distância: longe observa, na faixa guia, perto encolhe", () => {
    const base = { role: "guiar", beat: 8 } as EmbarkInput
    expect(embarkTargetWeight({ ...base, animalDistance: 30 }))
      .toBeCloseTo(.35)
    expect(embarkTargetWeight({ ...base, animalDistance: 14 }))
      .toBeGreaterThan(.35)
    expect(embarkTargetWeight({ ...base, animalDistance: 14 }))
      .toBeLessThan(1)
    expect(embarkTargetWeight({ ...base, animalDistance: 6 })).toBe(1)
    expect(embarkTargetWeight({ ...base, animalDistance: 0 }))
      .toBeLessThan(.5)
    expect(embarkTargetWeight(base)).toBe(1)
  })

  it("perto demais recua o corpo, nunca estende a mão", () => {
    expect(embarkRetreat({ beat: 8, animalDistance: 6 })).toBe(0)
    expect(embarkRetreat({ beat: 8, animalDistance: EMBARK_MIN_DISTANCE }))
      .toBe(0)
    expect(embarkRetreat({ beat: 8, animalDistance: 0 })).toBe(1)
    expect(embarkRetreat({ beat: 8 })).toBe(0)
    const near = settled({ role: "acalmar", beat: 8, animalDistance: .5 })
    const far = settled({ role: "acalmar", beat: 8, animalDistance: 6 })
    expect(near.pose.stepBack).toBeGreaterThan(.15)
    expect(near.pose.stepBack)
      .toBeLessThanOrEqual(EMBARK_BOUNDS.stepBack[1])
    expect(far.pose.stepBack).toBe(0)
    // Recuando, a mão encolhe em vez de avançar sobre o animal.
    expect(near.pose.leftHandZ).toBeLessThan(far.pose.leftHandZ + .01)
  })

  it("guiar: direita indica baixo e aberto, sem alcançar; mãos livres", () => {
    const state = createEmbarkAnim(0)
    for (let i = 0; i < 600; i++)
      stepEmbark(state, { role: "guiar", beat: 8 }, 1 / 60)
    const out = createEmbarkPoseOut()
    let maxZ = 0, maxY = 0
    for (let i = 0; i < 720; i++) {
      stepEmbark(state, { role: "guiar", beat: 8 }, 1 / 60)
      const pose = writeEmbarkPose(state, out)
      maxZ = Math.max(maxZ, pose.rightHandZ)
      maxY = Math.max(maxY, pose.rightHandY, pose.leftHandY)
      expect(pose.curlRight).toBeLessThan(.2)
      expect(pose.toolFade).toBeLessThan(.05)
      expect(pose.gaze).toBeGreaterThan(.9)
    }
    // Indica à frente, mas dentro do alcance travado: sem tocar.
    expect(maxZ).toBeGreaterThan(.35)
    expect(maxZ).toBeLessThanOrEqual(EMBARK_BOUNDS.handZ[1])
    expect(maxY).toBeLessThanOrEqual(EMBARK_BOUNDS.handY[1])
  })

  it("abrir caminho: sai para o seu lado, braços abertos e baixos", () => {
    const left = settled({ role: "abrir_caminho", beat: 8 }, 0)
    const state = createEmbarkAnim(0)
    for (let i = 0; i < 900; i++)
      stepEmbark(state, { role: "abrir_caminho", beat: 8 }, 1 / 60)
    const right = writeEmbarkPose(state, createEmbarkPoseOut(), -1)
    expect(left.pose.stepAside).toBeGreaterThan(.25)
    expect(left.pose.stepAside)
      .toBeLessThanOrEqual(EMBARK_BOUNDS.stepAside[1])
    expect(right.stepAside).toBeLessThan(-.25)
    // Braços abertos simétricos, palmas livres, sem empurrar.
    expect(left.pose.leftHandX).toBeGreaterThan(.4)
    expect(left.pose.rightHandX).toBeLessThan(-.4)
    expect(left.pose.leftHandX).toBeCloseTo(-left.pose.rightHandX)
    expect(left.pose.leftHandY).toBeLessThanOrEqual(EMBARK_BOUNDS.handY[1])
    expect(left.pose.curlLeft).toBeLessThan(.2)
  })

  it("acalmar: palmas baixas descendo devagar, cabeça baixa um fio", () => {
    const state = createEmbarkAnim(1)
    for (let i = 0; i < 600; i++)
      stepEmbark(state, { role: "acalmar", beat: 8 }, 1 / 60)
    const out = createEmbarkPoseOut()
    let minY = Infinity, maxY = -Infinity
    for (let i = 0; i < 720; i++) {
      stepEmbark(state, { role: "acalmar", beat: 8 }, 1 / 60)
      const pose = writeEmbarkPose(state, out)
      minY = Math.min(minY, pose.leftHandY)
      maxY = Math.max(maxY, pose.leftHandY)
      expect(pose.headPitch).toBeGreaterThan(.1)
      expect(pose.leftHandZ)
        .toBeLessThanOrEqual(EMBARK_BOUNDS.handZ[1])
      expect(pose.curlLeft).toBeLessThan(.15)
    }
    // Sobe e baixa: gesto cíclico, não pose congelada.
    expect(maxY - minY).toBeGreaterThan(.08)
    expect(maxY).toBeLessThanOrEqual(EMBARK_BOUNDS.handY[1])
  })

  it("ciclo lento: gesto por menos da metade, resto presença quieta", () => {
    expect(embarkCycle(0)).toBe(0)
    expect(embarkCycle(6 * .28)).toBe(1)
    expect(embarkCycle(6 * .8)).toBe(0)
    let rest = 0
    for (let i = 0; i < 100; i++)
      if (embarkCycle(6 * i / 100) === 0) rest++
    expect(rest).toBeGreaterThan(40)
  })

  it("limites sóbrios nos três papéis, sem captura nem caricatura", () => {
    // Violações agregadas (sem expect por frame): mesmas regras e
    // tolerâncias, teste leve sob carga da onda.
    let worst = 0
    const check = (value: number, max: number) => {
      worst = Math.max(worst, value - max)
    }
    for (const role of ["guiar", "abrir_caminho", "acalmar"] as EmbarkRole[]) {
      const state = createEmbarkAnim(3)
      const out = createEmbarkPoseOut()
      for (let i = 0; i < 900; i++) {
        stepEmbark(state,
          { role, beat: 8, animalDistance: 1 + (i % 7) }, 1 / 60)
        const pose = writeEmbarkPose(state, out, i % 2 ? -1 : 1)
        check(-pose.headPitch, 0)
        check(pose.headPitch, EMBARK_BOUNDS.headPitch[1])
        check(pose.torsoPitch, EMBARK_BOUNDS.torsoPitch[1])
        check(pose.leftHandY, EMBARK_BOUNDS.handY[1])
        check(pose.rightHandY, EMBARK_BOUNDS.handY[1])
        check(pose.leftHandZ, EMBARK_BOUNDS.handZ[1])
        check(pose.rightHandZ, EMBARK_BOUNDS.handZ[1])
        check(Math.abs(pose.leftHandX), EMBARK_BOUNDS.handSpread[1])
        check(Math.abs(pose.rightHandX), EMBARK_BOUNDS.handSpread[1])
        check(Math.abs(pose.stepAside), EMBARK_BOUNDS.stepAside[1])
        check(pose.stepBack, EMBARK_BOUNDS.stepBack[1])
        // Dedos sempre abertos: nada de agarrar, corda ou laço.
        check(pose.curlLeft, .25)
        check(pose.curlRight, .25)
      }
    }
    expect(worst).toBeLessThanOrEqual(0)
  })

  it("andando desfaz o gesto; pausa congela peso e ciclo", () => {
    const { state } = settled({ role: "guiar", beat: 8 })
    expect(state.weight).toBe(1)
    for (let i = 0; i < 600; i++)
      stepEmbark(state, { role: "guiar", beat: 8 }, 1 / 60, true)
    expect(state.weight).toBe(0)
    const paused = createEmbarkAnim(0)
    stepEmbark(paused, { role: "guiar", beat: 8 }, 0)
    expect(paused.weight).toBe(0)
    expect(paused.time).toBe(0)
  })

  it("fila dessincronizada: seeds diferentes, fases diferentes", () => {
    const hands = [1, 2, 3].map((seed) =>
      settled({ role: "acalmar", beat: 8 }, seed).pose.leftHandY)
    expect(new Set(hands.map((y) => y.toFixed(3))).size).toBeGreaterThan(1)
  })

  it("transição suave: entra e sai sem salto, papel some no fim", () => {
    const state = createEmbarkAnim(0)
    stepEmbark(state, { beat: 8, index: 0 }, 1 / 60)
    expect(state.weight).toBeGreaterThan(0)
    expect(state.weight).toBeLessThan(.2)
    expect(state.role).toBe("guiar")
    for (let i = 0; i < 600; i++) stepEmbark(state, {}, 1 / 60)
    expect(state.weight).toBe(0)
    expect(state.role).toBe("nenhum")
  })

  it("ave pequena: declaração modula embarque, sozinha não liga", () => {
    const alone = settled({ animalKind: "ave-pequena" })
    expect(alone.pose.weight).toBe(0)
    expect(alone.pose.smallBirdSignal).toBe(0)
    const general = settled({ role: "guiar", beat: 8 })
    expect(general.pose.smallBirdSignal).toBe(0)
    const small = settled({
      role: "guiar", beat: 8, animalKind: "ave-pequena",
    })
    expect(small.pose.weight).toBe(1)
    expect(small.pose.smallBirdSignal).toBeGreaterThan(.9)
    // Trocar p/ grupo geral desfaz o sinal sem salto de fase.
    for (let i = 0; i < 600; i++)
      stepEmbark(small.state, { role: "guiar", beat: 8 }, 1 / 60)
    expect(writeEmbarkPose(small.state, createEmbarkPoseOut())
      .smallBirdSignal).toBe(0)
    // Andando também desfaz: ninguém sinaliza em deslocamento.
    const moving = settled({
      role: "acalmar", beat: 9, animalKind: "ave-pequena",
    })
    for (let i = 0; i < 600; i++)
      stepEmbark(moving.state, {
        role: "acalmar", beat: 9, animalKind: "ave-pequena",
      }, 1 / 60, true)
    const pose = writeEmbarkPose(moving.state, createEmbarkPoseOut())
    expect(pose.weight).toBe(0)
    expect(pose.smallBirdSignal).toBe(0)
  })

  it("ave pequena: silhueta baixa/compacta nos três papéis", () => {
    for (const role of ["guiar", "abrir_caminho", "acalmar"] as EmbarkRole[]) {
      const general = poseRange({ role, beat: 8 }, 2)
      const small = poseRange({
        role, beat: 8, animalKind: "ave-pequena",
      }, 2)
      // Diagnóstico: olhar mais baixo, mãos mais baixas e curtas,
      // dedos mais abertos e passo lateral mais sustentado.
      expect(small.maxHeadPitch).toBeGreaterThan(general.maxHeadPitch + .04)
      expect(small.maxHandY).toBeLessThan(general.maxHandY - .07)
      expect(small.maxHandZ).toBeLessThan(general.maxHandZ - .02)
      expect(small.maxCurl).toBeLessThanOrEqual(.031)
      expect(small.minAbsStepAside)
        .toBeGreaterThan(general.minAbsStepAside + .03)
      if (role === "abrir_caminho") {
        // Passagem continua larga — é o sinal deste papel.
        expect(small.maxSpread).toBeGreaterThanOrEqual(general.maxSpread)
      } else {
        expect(small.maxSpread).toBeLessThan(general.maxSpread - .03)
      }
      expect(small.maxHandY).toBeLessThanOrEqual(EMBARK_BOUNDS.handY[1])
      expect(small.maxHandZ).toBeLessThanOrEqual(EMBARK_BOUNDS.handZ[1])
      expect(small.maxSpread).toBeLessThanOrEqual(EMBARK_BOUNDS.handSpread[1])
      expect(small.maxHeadPitch)
        .toBeLessThanOrEqual(EMBARK_BOUNDS.headPitch[1])
    }
  })

  it("ave pequena: distância mínima maior e recuo mais cedo", () => {
    expect(embarkMinDistance({})).toBe(EMBARK_MIN_DISTANCE)
    expect(embarkMinDistance({ animalKind: "ave-pequena" }))
      .toBe(EMBARK_SMALL_BIRD_MIN_DISTANCE)
    const at25 = { role: "acalmar", beat: 8, animalDistance: 2.5 } as EmbarkInput
    expect(embarkRetreat(at25)).toBe(0)
    expect(embarkRetreat({ ...at25, animalKind: "ave-pequena" }))
      .toBeGreaterThan(0)
    expect(embarkTargetWeight({ ...at25, animalKind: "ave-pequena" }))
      .toBeLessThan(embarkTargetWeight(at25))
    const small = settled({ ...at25, animalKind: "ave-pequena" })
    expect(small.pose.stepBack).toBeGreaterThan(.03)
    expect(small.pose.stepBack)
      .toBeLessThanOrEqual(EMBARK_BOUNDS.stepBack[1])
  })

  it("ave pequena: gesto mais lento, relógio do corpo intacto", () => {
    const general = createEmbarkAnim(1)
    const small = createEmbarkAnim(1)
    for (let i = 0; i < 600; i++) {
      stepEmbark(general, { role: "guiar", beat: 8 }, 1 / 60)
      stepEmbark(small, {
        role: "guiar", beat: 8, animalKind: "ave-pequena",
      }, 1 / 60)
    }
    expect(small.time).toBeCloseTo(general.time)
    expect(small.gestureTime).toBeLessThan(general.gestureTime - 1)
    expect(small.smallBird).toBeGreaterThan(.99)
  })

  it("orçamento: zero draw calls novos, família em 13", () => {
    expect(EMBARK_NEW_DRAW_CALLS).toBe(0)
    expect(FAMILY_DRAW_CALLS).toBe(13)
  })

  it("reuso de objeto: writeEmbarkPose escreve no mesmo out", () => {
    const { state } = settled({ role: "guiar", beat: 8 })
    const out = createEmbarkPoseOut()
    expect(writeEmbarkPose(state, out)).toBe(out)
  })
})
