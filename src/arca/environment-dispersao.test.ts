import { describe, expect, it } from "vitest"
import { ALTAR_POSITION, ARK_REST } from "./environment-pouso-config"
import {
  buildDispersalAgents,
  buildDispersalMarks,
  DISPERSAL_AGENT_COUNTS,
  DISPERSAL_CLASS_PROFILES,
  DISPERSAL_MARK_COUNTS,
  DISPERSAL_ORIGIN,
  dispersalAgentPositionAt,
  dispersalBudget,
  dispersalMarkAlphaAt,
  dispersalPresenceAt,
  dispersalState,
} from "./environment-dispersao-config"

/**
 * Rodada 17: vale pós-saída com dispersão visual e trilhas novas.
 * Travas: padrão neutro exato, ordem das levas de DEPOIS §3.2.1,
 * presença decrescente com rebanho ficando, marcas nascendo quando a
 * leva passa e desbotando com a terra seca, nenhuma marca em casco/
 * rampa/altar/plantio e orçamento medido.
 */

describe("dispersão pós-saída (rodada 17)", () => {
  it("padrão neutro: intensidade 0 zera forças e orçamento em qualquer fase", () => {
    for (const phase of ["saida", "altar", "modo-livre"] as const) {
      const state = dispersalState({ phase, progress: 0.8 })
      expect(state.intensity).toBe(0)
      expect(state.silhouettes).toBe(0)
      expect(state.marks).toBe(0)
      expect(state.trailFreshness).toBe(0)
      expect(Object.values(state.presence).every((value) => value === 0)).toBe(true)
      const budget = dispersalBudget("alta", { phase, progress: 0.8 })
      expect(budget.drawCalls).toBe(0)
      expect(budget.triangles).toBe(0)
      expect(budget.agents).toBe(0)
      expect(budget.marks).toBe(0)
    }
    // Sem passar nada também é neutro: plugar não muda o pouso.
    expect(dispersalState().intensity).toBe(0)
    expect(dispersalBudget("alta").drawCalls).toBe(0)
  })

  it("ordem das levas: aves primeiro, carnívoros por último, rebanho fica", () => {
    const departure = (id: keyof typeof DISPERSAL_CLASS_PROFILES) =>
      DISPERSAL_CLASS_PROFILES[id].departure
    expect(departure("aves")).toBeLessThan(departure("pequenos-cobertura"))
    expect(departure("pequenos-cobertura")).toBeLessThan(
      departure("grandes-herbivoros"),
    )
    expect(departure("grandes-herbivoros")).toBeLessThan(departure("carnivoros"))
    expect(departure("rebanho-limpo")).toBe(1)
    // Progresso padrão cresce com a fase, na ordem do texto.
    expect(dispersalState({ intensity: 1, phase: "saida" }).progress).toBeLessThan(
      dispersalState({ intensity: 1, phase: "altar" }).progress,
    )
    expect(dispersalState({ intensity: 1, phase: "modo-livre" }).progress).toBe(1)
  })

  it("presença decrescente: selvagens somem, rebanho limpo permanece", () => {
    for (const id of [
      "aves",
      "pequenos-cobertura",
      "repteis-margem",
      "grandes-herbivoros",
      "carnivoros",
    ] as const) {
      expect(dispersalPresenceAt(id, 0)).toBe(1)
      expect(dispersalPresenceAt(id, 1)).toBeLessThan(0.25)
      expect(dispersalPresenceAt(id, 1)).toBeGreaterThan(0)
      expect(dispersalPresenceAt(id, 0.5)).toBeLessThanOrEqual(
        dispersalPresenceAt(id, 0.2),
      )
    }
    expect(dispersalPresenceAt("rebanho-limpo", 0)).toBe(1)
    expect(dispersalPresenceAt("rebanho-limpo", 1)).toBe(1)
    // Carnívoros são os mais raros no fim: distância sem espetáculo.
    expect(dispersalPresenceAt("carnivoros", 1)).toBeLessThan(
      dispersalPresenceAt("grandes-herbivoros", 1),
    )
  })

  it("levas partem do pé da rampa e terminam longe; aves ganham altura", () => {
    const agents = buildDispersalAgents("alta")
    expect(agents.length).toBe(DISPERSAL_AGENT_COUNTS.alta)
    for (const agent of agents) {
      const start = dispersalAgentPositionAt(agent, 0)
      expect(Math.hypot(start[0] - DISPERSAL_ORIGIN.x, start[2] - DISPERSAL_ORIGIN.z))
        .toBeLessThan(12)
      const end = dispersalAgentPositionAt(agent, 1)
      const travelled = Math.hypot(end[0] - start[0], end[2] - start[2])
      if (agent.dispersalClass === "rebanho-limpo") {
        // Curral a leste: perto do acampamento, não dispersão.
        expect(end[0]).toBeGreaterThan(60)
        expect(end[0]).toBeLessThan(125)
        expect(Math.abs(end[2] - 46)).toBeLessThan(25)
      } else {
        expect(travelled).toBeGreaterThan(90)
      }
      if (agent.dispersalClass === "aves") {
        expect(end[1]).toBeGreaterThan(start[1] + 18)
      }
    }
    // Determinístico por seed; outra seed muda a leva.
    expect(buildDispersalAgents("media", 7)).toEqual(buildDispersalAgents("media", 7))
    expect(buildDispersalAgents("media", 7)).not.toEqual(
      buildDispersalAgents("media", 8),
    )
  })

  it("trilhas novas nascem quando a leva passa e desbotam com a terra seca", () => {
    const marks = buildDispersalMarks("alta")
    expect(marks.length).toBe(DISPERSAL_MARK_COUNTS.alta)
    const kinds = new Set(marks.map((mark) => mark.kind))
    expect(kinds).toEqual(new Set(["trilha", "pegada", "pena", "ninho"]))
    // Pena só onde ave passou; ninho só de aves/pequenos.
    for (const mark of marks) {
      if (mark.kind === "pena") expect(mark.dispersalClass).toBe("aves")
      if (mark.kind === "ninho") {
        expect(["aves", "pequenos-cobertura"]).toContain(mark.dispersalClass)
      }
    }

    const early = dispersalState({ intensity: 1, phase: "saida", progress: 0.05 })
    const late = dispersalState({ intensity: 1, phase: "saida", progress: 1 })
    const visibleEarly = marks.filter(
      (mark) => dispersalMarkAlphaAt(mark, early) > 0.01,
    ).length
    const visibleLate = marks.filter(
      (mark) => dispersalMarkAlphaAt(mark, late) > 0.01,
    ).length
    expect(visibleLate).toBeGreaterThan(visibleEarly * 2)

    // Mesma marca, terra seca do modo livre lê mais fraca que lama.
    const muddy = dispersalState({ intensity: 1, phase: "saida", progress: 1 })
    const dry = dispersalState({ intensity: 1, phase: "modo-livre", progress: 1 })
    expect(dry.trailFreshness).toBeLessThan(muddy.trailFreshness)
    const sample = marks.find((mark) => mark.reveal < 0.5)!
    expect(dispersalMarkAlphaAt(sample, dry)).toBeLessThan(
      dispersalMarkAlphaAt(sample, muddy),
    )
    // Intensidade 0 apaga toda marca.
    expect(
      dispersalMarkAlphaAt(sample, dispersalState({ phase: "saida", progress: 1 })),
    ).toBe(0)
  })

  it("nenhuma marca dentro do casco, na rampa, no altar ou no plantio", () => {
    for (const quality of ["baixa", "media", "alta"] as const) {
      for (const mark of buildDispersalMarks(quality)) {
        const [x, , z] = mark.position
        const insideArk =
          Math.abs(x) < ARK_REST.footprint.halfLength + 2 &&
          Math.abs(z) < ARK_REST.footprint.halfWidth + 2
        expect(insideArk).toBe(false)
        expect(x > -64 && x < -46 && z > 10 && z < 32).toBe(false)
        expect(Math.hypot(x - ALTAR_POSITION.x, z - ALTAR_POSITION.z)).toBeGreaterThanOrEqual(9)
        expect(x > -99 && x < -51 && z > 42 && z < 85).toBe(false)
      }
    }
  })

  it("orçamento medido: 2 draw calls, 0 sombra, qualidade escala contagem", () => {
    const alta = dispersalBudget("alta", { intensity: 1, phase: "altar" })
    expect(alta.drawCalls).toBe(2)
    expect(alta.shadowDrawCalls).toBe(0)
    expect(alta.agents).toBe(DISPERSAL_AGENT_COUNTS.alta)
    expect(alta.marks).toBe(DISPERSAL_MARK_COUNTS.alta)
    expect(alta.triangles).toBe((alta.agents + alta.marks) * 2)

    const baixa = dispersalBudget("baixa", { intensity: 1, phase: "altar" })
    expect(baixa.drawCalls).toBe(2)
    expect(baixa.triangles).toBeLessThan(alta.triangles)
    expect(baixa.agents).toBe(DISPERSAL_AGENT_COUNTS.baixa)
    expect(baixa.marks).toBe(DISPERSAL_MARK_COUNTS.baixa)
  })
})
