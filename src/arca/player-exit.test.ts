import { describe, expect, it } from "vitest"
import {
  createExitAnim, createExitPoseOut, exitBeatIntensity, exitCycle,
  exitDeclared, exitRetreat, exitRoleBeat, exitRoleForIndex,
  exitTargetWeight,
  resolveExitRole, stepExit, writeExitPose,
  EXIT_BOUNDS, EXIT_MIN_DISTANCE, EXIT_NEW_DRAW_CALLS,
  type ExitInput, type ExitRole,
} from "./player-exit"
import { FAMILY_DRAW_CALLS } from "./player-family-avatars"

/** Assenta o estado rodando o input por alguns segundos. */
function settled(input: ExitInput, seed = 0, moving = false) {
  const state = createExitAnim(seed)
  for (let i = 0; i < 900; i++) stepExit(state, input, 1 / 60, moving)
  return { state, pose: writeExitPose(state, createExitPoseOut()) }
}

describe("saída e altar acompanhados (rodada 20)", () => {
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
    expect(pose.prop).toBe("nenhum")
    expect(pose.propScaleX).toBe(0)
  })

  it("derivação: rodízio da saída no 16, do altar no 17, só ocioso", () => {
    expect(exitRoleForIndex(0, 16)).toBe("despedir")
    expect(exitRoleForIndex(1, 16)).toBe("dar_distancia")
    expect(exitRoleForIndex(2, 16)).toBe("observar")
    expect(exitRoleForIndex(0, 17)).toBe("reverencia")
    expect(exitRoleForIndex(1, 17)).toBe("trazer_pedra")
    expect(exitRoleForIndex(2, 17)).toBe("arrumar_lenha")
    expect(resolveExitRole({ beat: 16, index: 1 })).toBe("dar_distancia")
    expect(resolveExitRole({ beat: 17, index: 2 })).toBe("arrumar_lenha")
    for (const beat of [1, 8, 9, 15, 18, 19])
      expect(resolveExitRole({ beat, index: 0 })).toBe("nenhum")
    // Trabalhando, o beat não puxa ninguém para a lateral da saída.
    expect(resolveExitRole({ beat: 16, index: 0, idle: false }))
      .toBe("nenhum")
    expect(resolveExitRole({ beat: 17, index: 0, idle: false }))
      .toBe("nenhum")
  })

  it("papel explícito vence; 'nenhum' desliga; beat trocado zera", () => {
    expect(resolveExitRole({ role: "observar", beat: 16, index: 0 }))
      .toBe("observar")
    expect(resolveExitRole({ role: "nenhum", beat: 17, index: 0 }))
      .toBe("nenhum")
    expect(resolveExitRole({ role: "auto", beat: 17, index: 4 }))
      .toBe("trazer_pedra")
    expect(resolveExitRole({ role: "despedir", beat: 16, idle: false }))
      .toBe("despedir")
    // Papel de um beat não vaza para o outro nem para fora deles.
    expect(exitTargetWeight({ role: "despedir", beat: 17 })).toBe(0)
    expect(exitTargetWeight({ role: "reverencia", beat: 16 })).toBe(0)
    expect(exitTargetWeight({ role: "despedir", beat: 9 })).toBe(0)
    expect(exitTargetWeight({ role: "despedir", beat: 16 })).toBe(1)
    expect(exitBeatIntensity(16)).toBe(1)
    expect(exitBeatIntensity(17)).toBe(1)
    expect(exitBeatIntensity(18)).toBe(0)
    expect(exitBeatIntensity(null)).toBe(0)
    expect(exitRoleBeat("despedir")).toBe(16)
    expect(exitRoleBeat("reverencia")).toBe(17)
    expect(exitRoleBeat("nenhum")).toBe(0)
  })

  it("papel sem beat 16/17 declarado não liga (armadilha fechada, rodada 22)", () => {
    const roles: ExitRole[] = [
      "despedir", "dar_distancia", "observar",
      "trazer_pedra", "arrumar_lenha", "reverencia",
    ]
    for (const role of roles) {
      expect(exitDeclared({ role })).toBe(false)
      expect(resolveExitRole({ role })).toBe("nenhum")
      expect(resolveExitRole({ role, beat: null })).toBe("nenhum")
      expect(exitTargetWeight({ role })).toBe(0)
      expect(exitRetreat({ role, focusDistance: 0 })).toBe(0)
      expect(settled({ role }).pose.weight).toBe(0)
    }
    expect(resolveExitRole({ role: "auto", index: 4 })).toBe("nenhum")
    expect(exitDeclared({ beat: 16 })).toBe(true)
    expect(exitDeclared({ beat: 17 })).toBe(true)
    for (const beat of [8, 9, 15, 18, 19])
      expect(exitDeclared({ beat, role: "despedir" })).toBe(false)
  })

  it("faixa de distância na saída; no altar longe também reverencia", () => {
    const base = { role: "despedir", beat: 16 } as ExitInput
    expect(exitTargetWeight({ ...base, focusDistance: 40 }))
      .toBeCloseTo(.35)
    expect(exitTargetWeight({ ...base, focusDistance: 17 }))
      .toBeGreaterThan(.35)
    expect(exitTargetWeight({ ...base, focusDistance: 17 }))
      .toBeLessThan(1)
    expect(exitTargetWeight({ ...base, focusDistance: 6 })).toBe(1)
    expect(exitTargetWeight({ ...base, focusDistance: 0 }))
      .toBeLessThan(.5)
    expect(exitTargetWeight({
      role: "reverencia", beat: 17, focusDistance: 40,
    })).toBe(1)
  })

  it("perto demais na saída recua o corpo, nunca estende a mão", () => {
    expect(exitRetreat({ role: "despedir", beat: 16, focusDistance: 6 }))
      .toBe(0)
    expect(exitRetreat({
      role: "despedir", beat: 16, focusDistance: EXIT_MIN_DISTANCE,
    })).toBe(0)
    expect(exitRetreat({ role: "despedir", beat: 16, focusDistance: 0 }))
      .toBe(1)
    // No altar não há recuo: pedra e lenha se trazem de perto.
    expect(exitRetreat({ role: "trazer_pedra", beat: 17, focusDistance: 0 }))
      .toBe(0)
    const near = settled({ role: "despedir", beat: 16, focusDistance: .5 })
    expect(near.pose.stepBack).toBeGreaterThan(.2)
    expect(near.pose.stepBack).toBeLessThanOrEqual(EXIT_BOUNDS.stepBack[1])
  })

  it("despedir: mão só até o ombro, palma aberta, sem aceno festivo", () => {
    const state = createExitAnim(0)
    for (let i = 0; i < 600; i++)
      stepExit(state, { role: "despedir", beat: 16 }, 1 / 60)
    const out = createExitPoseOut()
    let maxY = 0, minX = Infinity, maxX = -Infinity, maxZ = 0
    for (let i = 0; i < 960; i++) {
      stepExit(state, { role: "despedir", beat: 16 }, 1 / 60)
      const pose = writeExitPose(state, out)
      maxY = Math.max(maxY, pose.rightHandY)
      minX = Math.min(minX, pose.rightHandX)
      maxX = Math.max(maxX, pose.rightHandX)
      maxZ = Math.max(maxZ, pose.rightHandZ)
      expect(pose.curlRight).toBeLessThan(.15)
      expect(pose.toolFade).toBeLessThan(.05)
      expect(pose.gaze).toBeGreaterThan(.9)
      expect(pose.prop).toBe("nenhum")
    }
    // Sobe de verdade, mas contida: ombro, não braço erguido.
    expect(maxY).toBeGreaterThan(1.15)
    expect(maxY).toBeLessThanOrEqual(EXIT_BOUNDS.handY[1])
    // Balanço de poucos centímetros: despedida, não aceno.
    expect(maxX - minX).toBeLessThan(.16)
    expect(maxZ).toBeLessThanOrEqual(EXIT_BOUNDS.handZ[1])
  })

  it("dar distância: sai para o lado, recua, braços abertos e baixos", () => {
    const { pose } = settled({ role: "dar_distancia", beat: 16 }, 0)
    const state = createExitAnim(0)
    for (let i = 0; i < 900; i++)
      stepExit(state, { role: "dar_distancia", beat: 16 }, 1 / 60)
    const other = writeExitPose(state, createExitPoseOut(), -1)
    expect(pose.stepAside).toBeGreaterThan(.2)
    expect(pose.stepAside).toBeLessThanOrEqual(EXIT_BOUNDS.stepAside[1])
    expect(other.stepAside).toBeLessThan(-.2)
    expect(pose.stepBack).toBeGreaterThan(.15)
    expect(pose.leftHandX).toBeGreaterThan(.4)
    expect(pose.rightHandX).toBeLessThan(-.4)
    expect(pose.leftHandY).toBeLessThanOrEqual(1.0)
    expect(pose.curlLeft).toBeLessThan(.15)
  })

  it("observar: mãos juntas baixas, olhar sustentado, cabeça um fio", () => {
    const { pose } = settled({ role: "observar", beat: 16 }, 1)
    expect(Math.abs(pose.leftHandX)).toBeLessThan(.15)
    expect(Math.abs(pose.rightHandX)).toBeLessThan(.15)
    expect(pose.leftHandY).toBeLessThan(1.0)
    expect(pose.gaze).toBeGreaterThan(.9)
    expect(pose.headPitch).toBeGreaterThan(.05)
    expect(pose.headPitch).toBeLessThanOrEqual(EXIT_BOUNDS.headPitch[1])
    expect(pose.prop).toBe("nenhum")
  })

  it("trazer pedra: duas mãos sob a pedra, dedos fechados, prop no bundle", () => {
    const { pose } = settled({ role: "trazer_pedra", beat: 17 }, 2)
    expect(pose.prop).toBe("pedra")
    expect(pose.propScaleX).toBeGreaterThan(.25)
    expect(pose.propScaleY).toBeGreaterThan(.1)
    // Mãos sob a pedra, simétricas, na cintura.
    expect(pose.leftHandY).toBeLessThan(pose.propY)
    expect(pose.rightHandY).toBeLessThan(pose.propY)
    expect(pose.leftHandX).toBeCloseTo(-pose.rightHandX)
    expect(pose.curlLeft).toBeGreaterThan(.5)
    expect(pose.curlRight).toBeGreaterThan(.5)
    expect(pose.toolFade).toBeLessThan(.05)
    expect(pose.headPitch).toBeGreaterThan(.15)
  })

  it("arrumar lenha: inclinado, mãos baixas alternando, lenha no bundle", () => {
    const state = createExitAnim(2)
    for (let i = 0; i < 900; i++)
      stepExit(state, { role: "arrumar_lenha", beat: 17 }, 1 / 60)
    const out = createExitPoseOut()
    let leftMin = Infinity, leftMax = -Infinity
    for (let i = 0; i < 720; i++) {
      stepExit(state, { role: "arrumar_lenha", beat: 17 }, 1 / 60)
      const pose = writeExitPose(state, out)
      leftMin = Math.min(leftMin, pose.leftHandY)
      leftMax = Math.max(leftMax, pose.leftHandY)
      expect(pose.prop).toBe("lenha")
      expect(pose.leftHandY).toBeLessThan(.85)
      expect(pose.torsoPitch).toBeGreaterThan(.15)
      expect(pose.torsoPitch).toBeLessThanOrEqual(EXIT_BOUNDS.torsoPitch[1])
    }
    // Alterna de verdade: assenta a lenha, não pose congelada.
    expect(leftMax - leftMin).toBeGreaterThan(.05)
  })

  it("reverência: cabeça baixa sustentada, mãos vazias juntas, nada erguido", () => {
    const { pose } = settled({ role: "reverencia", beat: 17 }, 3)
    expect(pose.headPitch).toBeGreaterThan(.2)
    expect(pose.headPitch).toBeLessThanOrEqual(EXIT_BOUNDS.headPitch[1])
    expect(Math.abs(pose.leftHandX)).toBeLessThan(.15)
    expect(pose.leftHandY).toBeLessThan(1.0)
    expect(pose.rightHandY).toBeLessThan(1.0)
    expect(pose.prop).toBe("nenhum")
    expect(pose.propScaleX).toBe(0)
    expect(pose.toolFade).toBeLessThan(.05)
    expect(pose.stepAside).toBe(0)
    expect(pose.stepBack).toBe(0)
  })

  it("ciclo lento: gesto por menos da metade, resto presença quieta", () => {
    expect(exitCycle(0)).toBe(0)
    expect(exitCycle(8 * .25)).toBe(1)
    expect(exitCycle(8 * .8)).toBe(0)
    let rest = 0
    for (let i = 0; i < 100; i++)
      if (exitCycle(8 * i / 100) === 0) rest++
    expect(rest).toBeGreaterThan(40)
  })

  it("limites sóbrios nos seis papéis, sem espetáculo nem caricatura", () => {
    // Violações agregadas (sem expect por frame): mesmas regras e
    // tolerâncias, teste leve sob carga da onda.
    let worst = 0
    const check = (value: number, max: number) => {
      worst = Math.max(worst, value - max)
    }
    const roles: ExitRole[] = [
      "despedir", "dar_distancia", "observar",
      "trazer_pedra", "arrumar_lenha", "reverencia",
    ]
    for (const role of roles) {
      const beat = exitRoleBeat(role)
      const state = createExitAnim(3)
      const out = createExitPoseOut()
      for (let i = 0; i < 720; i++) {
        stepExit(state,
          { role, beat, focusDistance: 1 + (i % 9) }, 1 / 60)
        const pose = writeExitPose(state, out, i % 2 ? -1 : 1)
        check(-pose.headPitch, 0)
        check(pose.headPitch, EXIT_BOUNDS.headPitch[1])
        check(pose.torsoPitch, EXIT_BOUNDS.torsoPitch[1])
        check(pose.leftHandY, EXIT_BOUNDS.handY[1])
        check(pose.rightHandY, EXIT_BOUNDS.handY[1])
        check(pose.leftHandZ, EXIT_BOUNDS.handZ[1])
        check(pose.rightHandZ, EXIT_BOUNDS.handZ[1])
        check(Math.abs(pose.leftHandX), EXIT_BOUNDS.handSpread[1])
        check(Math.abs(pose.rightHandX), EXIT_BOUNDS.handSpread[1])
        check(Math.abs(pose.stepAside), EXIT_BOUNDS.stepAside[1])
        check(pose.stepBack, EXIT_BOUNDS.stepBack[1])
        check(pose.curlLeft, .8)
        check(pose.curlRight, .8)
        // Prop só pedra/lenha nos papéis do altar que o pedem.
        if (role !== "trazer_pedra" && role !== "arrumar_lenha")
          check(pose.propScaleX, 0)
      }
    }
    expect(worst).toBeLessThanOrEqual(0)
  })

  it("andando desfaz o gesto; pausa congela peso e ciclo", () => {
    const { state } = settled({ role: "reverencia", beat: 17 })
    expect(state.weight).toBe(1)
    for (let i = 0; i < 900; i++)
      stepExit(state, { role: "reverencia", beat: 17 }, 1 / 60, true)
    expect(state.weight).toBe(0)
    const paused = createExitAnim(0)
    stepExit(paused, { role: "despedir", beat: 16 }, 0)
    expect(paused.weight).toBe(0)
    expect(paused.time).toBe(0)
  })

  it("família dessincronizada: seeds diferentes, fases diferentes", () => {
    const hands = [1, 2, 3].map((seed) =>
      settled({ role: "despedir", beat: 16 }, seed).pose.rightHandY)
    expect(new Set(hands.map((y) => y.toFixed(3))).size).toBeGreaterThan(1)
  })

  it("transição suave: entra e sai sem salto, papel some no fim", () => {
    const state = createExitAnim(0)
    stepExit(state, { beat: 17, index: 0 }, 1 / 60)
    expect(state.weight).toBeGreaterThan(0)
    expect(state.weight).toBeLessThan(.2)
    expect(state.role).toBe("reverencia")
    for (let i = 0; i < 900; i++) stepExit(state, {}, 1 / 60)
    expect(state.weight).toBe(0)
    expect(state.role).toBe("nenhum")
  })

  it("orçamento: zero draw calls novos, família em 13", () => {
    expect(EXIT_NEW_DRAW_CALLS).toBe(0)
    expect(FAMILY_DRAW_CALLS).toBe(13)
  })

  it("reuso de objeto: writeExitPose escreve no mesmo out", () => {
    const { state } = settled({ role: "despedir", beat: 16 })
    const out = createExitPoseOut()
    expect(writeExitPose(state, out)).toBe(out)
  })
})
