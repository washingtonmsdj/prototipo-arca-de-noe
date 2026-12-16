import { describe, expect, it } from "vitest"
import {
  ARK_EXCLUSIONS, buildRoute, createMover, cruiseSpeed, errandConfig,
  footCycle, gaitBlend, gaitPhase, movementBudget, routeLength,
  airbornePoseWeight, contactShadowPose, landingSpeedFactor, slopeSpeedFactor, stepSlopeGrade, slideStepCandidates, solveLegInto, stepLandingAbsorb, stepMover, stepMovers, stepPlayerFall, stepPlayerVelocity, strideLength,
  type FootCycle, type LegSolutionOut,
} from "./player-movement"

function run(state: ReturnType<typeof createMover>, seconds: number, dt = 1 / 30) {
  for (let t = 0; t < seconds; t += dt) stepMover(state, dt)
  return state
}

describe("player-movement", () => {
  it("velocidade crível por idade e carga", () => {
    expect(cruiseSpeed("adulto", "sem-carga")).toBeCloseTo(1.35)
    expect(cruiseSpeed("idoso", "pesada")).toBeLessThan(cruiseSpeed("adulto", "pesada"))
    expect(cruiseSpeed("jovem", "sem-carga")).toBeGreaterThan(cruiseSpeed("adulto", "sem-carga"))
    expect(cruiseSpeed("adulto", "pesada")).toBeLessThan(cruiseSpeed("adulto", "leve"))
  })

  it("anda até o destino, pausa o dwell e volta (pingpong)", () => {
    const mover = createMover({
      waypoints: [
        { position: [0, 0, 40] },
        { position: [10, 0, 40], dwell: 3 },
      ],
    })
    let sawDwell = false
    for (let t = 0; t < 14; t += 1 / 30) {
      stepMover(mover, 1 / 30)
      if (mover.position[0] > 9.9 && !mover.moving) sawDwell = true
    }
    expect(sawDwell).toBe(true) // chegou e pausou no destino
    run(mover, 10)
    expect(mover.position[0]).toBeLessThan(6) // já voltou
    expect(mover.distanceTravelled).toBeGreaterThan(14)
  })

  it("uma-vez termina no destino (voltar para casa)", () => {
    const mover = createMover(errandConfig({
      kind: "voltar-casa", from: [-38, 0, 42], to: [-80, 0, 60], age: "idoso",
    }))
    run(mover, 90)
    expect(mover.done).toBe(true)
    expect(mover.position[0]).toBeCloseTo(-80, 1)
    expect(mover.position[2]).toBeCloseTo(60, 1)
  })

  it("desvia do casco em trajeto de passagem", () => {
    const route = buildRoute([
      { position: [-90, 0, 0] },
      { position: [90, 0, 0] },
    ])
    expect(route.length).toBeGreaterThan(2)
    // Nenhum ponto da rota dentro do casco, e nenhum segmento o cruza:
    // amostragem densa do caminho.
    for (let i = 0; i + 1 < route.length; i++) {
      const a = route[i].position, b = route[i + 1].position
      for (let s = 0; s <= 20; s++) {
        const x = a[0] + (b[0] - a[0]) * s / 20
        const z = a[2] + (b[2] - a[2]) * s / 20
        const hull = ARK_EXCLUSIONS[0]
        expect(x <= hull.minX || x >= hull.maxX || z <= hull.minZ || z >= hull.maxZ)
          .toBe(true)
      }
    }
    expect(routeLength(route)).toBeGreaterThan(180)
  })

  it("destino declarado junto à rampa não é desviado", () => {
    const route = buildRoute([
      { position: [-38, 0, 42] },
      { position: [-55, 0, 20] }, // base da rampa, dentro da exclusão
    ])
    expect(route).toHaveLength(2)
  })

  it("buscar água: volta mais devagar que a ida (carga)", () => {
    const mover = createMover(errandConfig({
      kind: "buscar-agua", from: [100, 0, 40], to: [140, 0, 40],
    }))
    let peakOut = 0
    for (let t = 0; t < 40 && mover.targetIndex === 1; t += 1 / 30) {
      stepMover(mover, 1 / 30)
      peakOut = Math.max(peakOut, mover.speed)
    }
    run(mover, 8) // dwell do pote
    let peakBack = 0
    for (let t = 0; t < 20; t += 1 / 30) {
      stepMover(mover, 1 / 30)
      peakBack = Math.max(peakBack, mover.speed)
    }
    expect(peakOut).toBeGreaterThan(1.2)
    expect(peakBack).toBeLessThan(peakOut)
    expect(peakBack).toBeCloseTo(cruiseSpeed("adulto", "pesada"), 1)
  })

  it("orçamento: zero draw calls", () => {
    const budget = movementBudget(20)
    expect(budget.drawCalls).toBe(0)
    expect(budget.movers).toBe(20)
  })
})

describe("passada sincronizada (rodada 7)", () => {
  const foot: FootCycle = { z: 0, y: 0, planted: true }

  it("fase deriva da distância e fecha o ciclo a cada passada", () => {
    const cycle = strideLength(.30)
    expect(cycle).toBeCloseTo(1.0) // 2×0,30 / 0,6
    expect(gaitPhase(0, cycle)).toBe(0)
    expect(gaitPhase(cycle / 2, cycle)).toBeCloseTo(.5)
    expect(gaitPhase(cycle, cycle)).toBeCloseTo(0)
    expect(gaitPhase(cycle * 7.25, cycle, .1)).toBeCloseTo(.35)
  })

  it("pé plantado recua exatamente na velocidade do corpo (sem patinar)", () => {
    const reach = .30
    const cycle = strideLength(reach)
    // Derivada dz/d(distância) no apoio tem de ser -1: o pé fica
    // parado no mundo enquanto o corpo avança sobre ele.
    for (const distance of [.05, .2, .4, .55]) {
      const eps = .001
      const z0 = footCycle(gaitPhase(distance, cycle), false, reach, .15, foot).z
      const z1 = footCycle(gaitPhase(distance + eps, cycle), false, reach, .15, foot).z
      expect((z1 - z0) / eps).toBeCloseTo(-1, 3)
      expect(foot.planted).toBe(true)
      expect(foot.y).toBe(0)
    }
  })

  it("balanço levanta o pé e os dois pés ficam a meio ciclo", () => {
    const reach = .30
    footCycle(.8, false, reach, .15, foot) // meio do balanço (apoio=0,6)
    expect(foot.planted).toBe(false)
    expect(foot.y).toBeCloseTo(.15, 2)
    const left = { ...footCycle(.1, false, reach, .15, foot) }
    const right = { ...footCycle(.6, true, reach, .15, foot) }
    expect(right.z).toBeCloseTo(left.z) // direito meio ciclo depois = esquerdo
    // Pontas do ciclo: contato à frente, saída atrás.
    expect(footCycle(0, false, reach, .15, foot).z).toBeCloseTo(reach)
    expect(footCycle(.6, false, reach, .15, foot).z).toBeCloseTo(-reach)
  })

  it("pausa congela mover e passada; retomar continua de onde parou", () => {
    const mover = createMover(errandConfig({
      kind: "buscar-agua", from: [100, 0, 40], to: [140, 0, 40],
    }))
    stepMovers([mover], 1 / 30, false)
    run(mover, 3)
    const frozen = {
      position: [...mover.position], speed: mover.speed,
      distance: mover.distanceTravelled,
      phase: gaitPhase(mover.distanceTravelled, strideLength(.30)),
    }
    expect(frozen.speed).toBeGreaterThan(0)
    for (let i = 0; i < 90; i++) stepMovers([mover], 1 / 30, true)
    expect(mover.position).toEqual(frozen.position)
    expect(mover.speed).toBe(frozen.speed)
    expect(mover.distanceTravelled).toBe(frozen.distance)
    expect(gaitPhase(mover.distanceTravelled, strideLength(.30))).toBe(frozen.phase)
    stepMovers([mover], 1 / 30, false)
    expect(mover.distanceTravelled).toBeGreaterThan(frozen.distance)
  })

  it("blend de andar satura e zera parado", () => {
    expect(gaitBlend(0)).toBe(0)
    expect(gaitBlend(.55)).toBeCloseTo(.5)
    expect(gaitBlend(1.35)).toBe(1)
  })

  it("IK sem alocação respeita os comprimentos e joelho para a frente", () => {
    const leg: LegSolutionOut = { kneeY: 0, kneeZ: 0, footY: 0, footZ: 0 }
    solveLegInto(.875, 0, 0, .25, .46, .46, leg)
    expect(Math.hypot(leg.kneeY - .875, leg.kneeZ)).toBeCloseTo(.46, 5)
    expect(Math.hypot(leg.footY - leg.kneeY, leg.footZ - leg.kneeZ)).toBeCloseTo(.46, 5)
    expect(leg.kneeZ).toBeGreaterThan(0)
    // Alvo fora de alcance é clampado, sem NaN.
    solveLegInto(.875, 0, 0, 5, .46, .46, leg)
    expect(Number.isFinite(leg.kneeY + leg.kneeZ + leg.footY + leg.footZ)).toBe(true)
  })
})

describe("deslize na parede do jogador (Agente 1)", () => {
  const out: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]

  it("diagonal: passo cheio, eixo maior, eixo menor", () => {
    const count = slideStepCandidates(0.8, 0.6, 0.1, out)
    expect(count).toBe(3)
    expect(out[0]).toBeCloseTo(0.08)
    expect(out[1]).toBeCloseTo(0.06)
    expect(out[2]).toBeCloseTo(0.08)
    expect(out[3]).toBe(0)
    expect(out[4]).toBe(0)
    expect(out[5]).toBeCloseTo(0.06)
  })

  it("reto num eixo só: um candidato, sem raio repetido", () => {
    expect(slideStepCandidates(1, 0, 0.1, out)).toBe(1)
    expect(slideStepCandidates(0, -1, 0.1, out)).toBe(1)
    expect(out[1]).toBeCloseTo(-0.1)
  })
})

describe("freio do jogador (Agente 1)", () => {
  it("soltar a tecla freia andando na última direção, sem parar num frame", () => {
    const state = { velocity: 6, dirX: 0, dirZ: 1 }
    let distance = 0
    for (let i = 0; i < 120; i++) {
      const stepping = stepPlayerVelocity(state, 0, 0, 0, 0, 1 / 60, false)
      if (stepping) distance += state.velocity / 60
    }
    expect(state.velocity).toBe(0)
    expect(state.dirZ).toBe(1)
    // Correndo a 6 m/s, para em ~0,5 m — nem instantâneo, nem deslize longo.
    expect(distance).toBeGreaterThan(.35)
    expect(distance).toBeLessThan(.65)
  })

  it("pausa zera a velocidade: retomar não desliza sozinho", () => {
    const state = { velocity: 6, dirX: 1, dirZ: 0 }
    expect(stepPlayerVelocity(state, 0, 0, 0, 0, 1 / 60, true)).toBe(false)
    expect(state.velocity).toBe(0)
    expect(stepPlayerVelocity(state, 0, 0, 0, 0, 1 / 60, false)).toBe(false)
  })

  it("entrada nova assume direção e acelera p/ o alvo", () => {
    const state = { velocity: 0, dirX: 0, dirZ: 0 }
    expect(stepPlayerVelocity(state, 1, 0, 1, 3, 1 / 60, false)).toBe(true)
    expect(state.dirX).toBe(1)
    expect(state.velocity).toBeGreaterThan(0)
    expect(state.velocity).toBeLessThan(3)
  })

  it("no ar, soltar a tecla conserva o embalo (sem freio de chão)", () => {
    const state = { velocity: 6, dirX: 0, dirZ: 1 }
    // 0,7 s de queda de um pavimento sem entrada: perde <10%.
    for (let t = 0; t < .7; t += 1 / 60) {
      expect(stepPlayerVelocity(state, 0, 0, 0, 0, 1 / 60, false, true)).toBe(true)
    }
    expect(state.velocity).toBeGreaterThan(5.4)
    expect(state.dirZ).toBe(1)
  })

  it("no ar, a entrada curva a trajetória devagar, sem teleporte de rumo", () => {
    const state = { velocity: 6, dirX: 0, dirZ: 1 }
    // Um frame pedindo 90° p/ o lado mal desvia o rumo…
    stepPlayerVelocity(state, 1, 0, 1, 6, 1 / 60, false, true)
    expect(state.dirX).toBeLessThan(.1)
    expect(state.dirZ).toBeGreaterThan(.99)
    // …mas segurar a correção por 0,7 s desvia de verdade.
    for (let t = 0; t < .7; t += 1 / 60) {
      stepPlayerVelocity(state, 1, 0, 1, 6, 1 / 60, false, true)
    }
    expect(state.dirX).toBeGreaterThan(.7)
    expect(Math.hypot(state.dirX, state.dirZ)).toBeCloseTo(1)
    expect(state.velocity).toBeCloseTo(6, 0)
  })

  it("no ar, pedir o rumo contrário não inverte o embalo num frame", () => {
    const state = { velocity: 6, dirX: 0, dirZ: 1 }
    for (let t = 0; t < .3; t += 1 / 60) {
      stepPlayerVelocity(state, 0, -1, 1, 6, 1 / 60, false, true)
    }
    // Ainda viajando p/ frente após 0,3 s de entrada contrária.
    expect(state.dirZ).toBeGreaterThan(0)
  })
})

describe("queda do jogador (Agente 1)", () => {
  const fresh = () => ({ fallSpeed: 0, airborne: false, landed: 0 })

  it("chão colado: sobe rampa e desce degrau pequeno sem sair do chão", () => {
    const state = fresh()
    // Rampa subindo: dy de frame pequeno cola na hora, como antes.
    expect(stepPlayerFall(state, 5, 5.02, 1 / 60, false)).toBeCloseTo(5.05)
    expect(state.airborne).toBe(false)
    // Degrau de 0,3 m descendo: desce suave sem virar queda.
    let y = 5.33
    const first = stepPlayerFall(state, y, 5, 1 / 60, false)
    expect(y - first).toBeGreaterThan(0)
    expect(y - first).toBeLessThan(.1) // sem teleporte num frame
    y = first
    for (let i = 0; i < 12; i++) y = stepPlayerFall(state, y, 5, 1 / 60, false)
    expect(y).toBeCloseTo(5.03)
    expect(state.airborne).toBe(false)
    expect(state.landed).toBe(0)
  })

  it("degrau p/ cima sobe suave e assenta, sem pose de ar nem impacto", () => {
    const state = fresh()
    // Patamar 0,5 m acima dos pés (teto do raio de chão): antes o
    // corpo teleportava 0,53 m num frame; agora sobe a ≤3,6 m/s.
    let y = 5
    const first = stepPlayerFall(state, y, 5.5, 1 / 60, false)
    expect(first - y).toBeGreaterThan(0)
    expect(first - y).toBeLessThan(.1)
    y = first
    for (let i = 0; i < 12; i++) y = stepPlayerFall(state, y, 5.5, 1 / 60, false)
    expect(y).toBeCloseTo(5.53)
    expect(state.airborne).toBe(false)
    expect(state.landed).toBe(0)
    expect(state.fallSpeed).toBe(0)
  })

  it("sair da borda acelera do zero, sem o afundamento instantâneo antigo", () => {
    const state = fresh()
    const y = stepPlayerFall(state, 9.08, 4.85, 1 / 60, false)
    expect(state.airborne).toBe(true)
    // Primeiro frame cai milímetros (antes: 9,8 m/s desde o 1º frame).
    expect(9.08 - y).toBeLessThan(.02)
    let prev = y
    for (let i = 0; i < 20; i++) {
      const next = stepPlayerFall(state, prev, 4.85, 1 / 60, false)
      expect(prev - next).toBeGreaterThan(0)
      prev = next
    }
    expect(state.fallSpeed).toBeGreaterThan(5)
  })

  it("pouso reporta impacto, cola no chão e zera a queda", () => {
    const state = fresh()
    let y = 9.08
    for (let i = 0; i < 240 && state.landed === 0; i++) {
      y = stepPlayerFall(state, y, 4.85, 1 / 60, false)
    }
    expect(y).toBeCloseTo(4.88)
    expect(state.landed).toBeGreaterThan(3.5)
    expect(state.airborne).toBe(false)
    expect(state.fallSpeed).toBe(0)
    // Frame seguinte no chão não repete o impacto.
    stepPlayerFall(state, y, 4.85, 1 / 60, false)
    expect(state.landed).toBe(0)
  })

  it("velocidade terminal limita a queda longa", () => {
    const state = fresh()
    let y = 100
    for (let i = 0; i < 600; i++) y = stepPlayerFall(state, y, 0, 1 / 60, false)
    expect(state.fallSpeed).toBeLessThanOrEqual(12)
  })

  it("pausa congela a queda e sem chão não move (comportamento antigo)", () => {
    const state = fresh()
    stepPlayerFall(state, 9.08, 4.85, 1 / 60, false)
    const speed = state.fallSpeed
    expect(stepPlayerFall(state, 9.07, 4.85, 1 / 60, true)).toBe(9.07)
    expect(state.fallSpeed).toBe(speed)
    expect(stepPlayerFall(state, 9.07, null, 1 / 60, false)).toBe(9.07)
  })

  it("sem chão zera o impacto preso e preserva a queda p/ a volta", () => {
    const state = fresh()
    stepPlayerFall(state, 9.08, 4.85, 1 / 60, false)
    const speed = state.fallSpeed
    // Pouso reportado no frame anterior não repete sobre o vão:
    // sem isto a mola de absorção recebia o impacto todo frame.
    state.landed = 8
    expect(stepPlayerFall(state, 9.07, null, 1 / 60, false)).toBe(9.07)
    expect(state.landed).toBe(0)
    // A queda não reseta: ao voltar p/ cima do chão, continua dela.
    expect(state.airborne).toBe(true)
    expect(state.fallSpeed).toBe(speed)
  })
})

describe("absorção do pouso (Agente 1)", () => {
  const fresh = () => ({ crouch: 0, velocity: 0 })
  const peak = (landed: number) => {
    const state = fresh()
    let max = stepLandingAbsorb(state, landed, 1 / 60, false)
    for (let i = 0; i < 120; i++) {
      max = Math.max(max, stepLandingAbsorb(state, 0, 1 / 60, false))
    }
    return { max, end: state.crouch }
  }

  it("queda curta não agacha; pouso de um pavimento agacha e assenta", () => {
    expect(peak(2.5).max).toBe(0)
    const hard = peak(12)
    expect(hard.max).toBeGreaterThan(.35)
    expect(hard.max).toBeLessThanOrEqual(1)
    expect(hard.end).toBeLessThan(.02) // assentou em ~2 s, sem travar
  })

  it("impacto maior agacha mais, sem passar de 1", () => {
    expect(peak(5).max).toBeGreaterThan(peak(3.5).max)
    expect(peak(12).max).toBeGreaterThan(peak(5).max)
  })

  it("pausa congela a mola no meio do agachamento", () => {
    const state = fresh()
    stepLandingAbsorb(state, 12, 1 / 60, false)
    const frozen = stepLandingAbsorb(state, 0, 1 / 60, true)
    expect(frozen).toBe(state.crouch)
    expect(stepLandingAbsorb(state, 12, 1 / 60, true)).toBe(frozen)
  })
})

describe("pose de queda (Agente 1)", () => {
  it("degrau não vira pose; queda de pavimento entra e sai no pouso", () => {
    // No chão ou caindo devagar (degrau): peso zero.
    expect(airbornePoseWeight(0, false, 0, 1 / 60, false)).toBe(0)
    expect(airbornePoseWeight(0, true, 1.2, 1 / 60, false)).toBe(0)
    // Caindo rápido: peso sobe suave, sem saltar a 1 num frame.
    let w = airbornePoseWeight(0, true, 8, 1 / 60, false)
    expect(w).toBeGreaterThan(0)
    expect(w).toBeLessThan(.5)
    for (let i = 0; i < 60; i++) w = airbornePoseWeight(w, true, 8, 1 / 60, false)
    expect(w).toBeGreaterThan(.9)
    expect(w).toBeLessThanOrEqual(1)
    // Pousou: peso cai rápido p/ a absorção assumir.
    for (let i = 0; i < 30; i++) w = airbornePoseWeight(w, false, 0, 1 / 60, false)
    expect(w).toBeLessThan(.05)
  })

  it("pausa congela o peso no ar", () => {
    expect(airbornePoseWeight(.7, true, 9, 1 / 60, true)).toBe(.7)
    expect(airbornePoseWeight(.7, false, 0, 1 / 60, true)).toBe(.7)
  })
})

describe("sombra de contato na queda (Agente 1)", () => {
  it("no chão é a sombra de sempre; no ar fica no solo e difunde", () => {
    const out = { y: 0, scale: 0, opacity: 0 }
    // Grounded exato: disco a 1,2 cm dos pés, corrida encolhe/clareia.
    contactShadowPose(0, 0, out)
    expect(out).toEqual({ y: .012, scale: 1, opacity: .34 })
    contactShadowPose(0, 1, out)
    expect(out.scale).toBeCloseTo(.82)
    expect(out.opacity).toBeCloseTo(.26)
    // Caindo um pavimento: o disco desce p/ o solo (não flutua com
    // os pés), espalha e clareia — marca onde vai pousar.
    contactShadowPose(4.5, 0, out)
    expect(out.y).toBeCloseTo(.012 - 4.5)
    expect(out.scale).toBeGreaterThan(1.2)
    expect(out.opacity).toBeGreaterThan(.03)
    expect(out.opacity).toBeLessThan(.12)
    // Altura inválida/negativa não inventa sombra enterrada.
    contactShadowPose(Number.NaN, 0, out)
    expect(out).toEqual({ y: .012, scale: 1, opacity: .34 })
    contactShadowPose(-2, 0, out)
    expect(out.y).toBe(.012)
  })
})

describe("embalo do pouso (Agente 1)", () => {
  it("degrau e queda curta não freiam; pavimento sangra o passo", () => {
    expect(landingSpeedFactor(0)).toBe(1)
    expect(landingSpeedFactor(3.5)).toBe(1)
    // Cair um pavimento (~8 m/s) corta mais da metade do embalo.
    expect(landingSpeedFactor(8)).toBeLessThan(.55)
    expect(landingSpeedFactor(8)).toBeGreaterThan(.3)
  })

  it("impacto maior freia mais, com piso p/ não travar o corpo", () => {
    expect(landingSpeedFactor(6)).toBeGreaterThan(landingSpeedFactor(9))
    expect(landingSpeedFactor(12)).toBeGreaterThanOrEqual(.3)
    expect(landingSpeedFactor(99)).toBe(landingSpeedFactor(12))
  })
})

describe("inclinação cobra passo (Agente 1)", () => {
  it("plano, descida e rampa da porta (~0,23) não mudam", () => {
    expect(slopeSpeedFactor(0)).toBe(1)
    expect(slopeSpeedFactor(-.8)).toBe(1)
    expect(slopeSpeedFactor(.23)).toBe(1)
    expect(slopeSpeedFactor(.25)).toBe(1)
    expect(slopeSpeedFactor(Number.NaN)).toBe(1)
  })

  it("encosta íngreme reduz suave, com piso que nunca trava", () => {
    expect(slopeSpeedFactor(.5)).toBeLessThan(1)
    expect(slopeSpeedFactor(.5)).toBeGreaterThan(slopeSpeedFactor(1))
    expect(slopeSpeedFactor(1)).toBeCloseTo(.45)
    expect(slopeSpeedFactor(9)).toBe(slopeSpeedFactor(1))
  })

  it("grade medido suaviza, trava degrau e decai sem chão", () => {
    // Um frame de encosta grade 1 não salta o fator inteiro.
    let grade = stepSlopeGrade(0, .05, .05, 1 / 60, true)
    expect(grade).toBeGreaterThan(0)
    expect(grade).toBeLessThan(.2)
    for (let i = 0; i < 120; i++) grade = stepSlopeGrade(grade, .05, .05, 1 / 60, true)
    expect(grade).toBeCloseTo(1, 1)
    // Degrau de 0,4 m num passo curto trava em 1,5, não grade 8.
    let step = 0
    for (let i = 0; i < 240; i++) step = stepSlopeGrade(step, .4, .05, 1 / 60, true)
    expect(step).toBeLessThanOrEqual(1.5)
    // No ar/parado decai p/ plano; dt 0 congela.
    for (let i = 0; i < 240; i++) grade = stepSlopeGrade(grade, 0, 0, 1 / 60, false)
    expect(grade).toBe(0)
    expect(stepSlopeGrade(.7, 1, 1, 0, true)).toBe(.7)
  })
})
