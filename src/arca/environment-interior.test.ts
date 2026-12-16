import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  buildInteriorLayout,
  daylightAt,
  DECK_FLOOR_Y,
  interiorAtmosphereState,
  interiorBudget,
  interiorState,
  INTERIOR_TRIS,
  VOYAGE_PHASES,
} from "./environment-interior-config"

describe("interior vivo", () => {
  it("água translúcida não escreve profundidade sobre as camadas seguintes", () => {
    const source = readFileSync(
      new URL("./environment-interior.tsx", import.meta.url),
      "utf8",
    )
    const water = source.match(/kind === "agua" \? \(([\s\S]*?)\) : kind === "gota"/)?.[1]
    expect(water).toContain("transparent")
    expect(water).toContain("depthWrite={false}")
  })

  it("peças dentro do casco, fora da passagem central e sobre os pisos", () => {
    // Violações agregadas: expect por peça estoura o timeout sob CPU disputada.
    const violations: string[] = []
    for (const quality of ["baixa", "alta"] as const) {
      for (const phase of VOYAGE_PHASES) {
        for (const hour of [0, 10, 22]) {
          for (const part of buildInteriorLayout(quality, phase, hour)) {
            const [x, y, z] = part.position
            const solid = ["tabua", "jarro", "vara", "cama"].includes(part.kind)
            const bad =
              Math.abs(x) > 66 ||
              Math.abs(z) > 10.6 ||
              y < DECK_FLOOR_Y[0] - 0.01 ||
              y > 13.4 ||
              part.scale.some((s) => s <= 0) ||
              Math.abs(Math.hypot(...part.quaternion) - 1) > 1e-4 ||
              // Passagem central desimpedida (compostagem fica nas extremidades).
              (solid && Math.abs(x) < 58 && Math.abs(z) < 2.6)
            if (bad && violations.length < 5) {
              violations.push(`${quality}/${phase}/${hour} ${JSON.stringify(part)}`)
            }
          }
        }
      }
    }
    expect(violations).toEqual([])
  })

  it("layout é determinístico e muda com seed/fase/hora", () => {
    expect(buildInteriorLayout("alta", "aguas", 10)).toEqual(
      buildInteriorLayout("alta", "aguas", 10),
    )
    expect(buildInteriorLayout("alta", "aguas", 10, 1)).not.toEqual(
      buildInteriorLayout("alta", "aguas", 10, 2),
    )
    // Estoque esvazia e compostagem enche: contagem muda entre fases.
    expect(buildInteriorLayout("alta", "chuva", 10).length).not.toBe(
      buildInteriorLayout("alta", "espera", 10).length,
    )
    // Hora fora de 0-24 gira o relógio.
    expect(interiorState("aguas", 34)).toEqual(interiorState("aguas", 10))
    expect(interiorState("aguas", -2)).toEqual(interiorState("aguas", 22))
  })

  it("gradiente da tsohar: superior claro, inferior quase escuro de dia", () => {
    const noon = interiorState("aguas", 12)
    expect(noon.deckLight[2]).toBeGreaterThan(noon.deckLight[1])
    expect(noon.deckLight[1]).toBeGreaterThan(noon.deckLight[0])
    expect(noon.deckLight[0]).toBeLessThan(0.25)
    // Chuva é cinzenta; cobertura fora é o momento mais claro do ano.
    expect(interiorState("chuva", 12).daylight).toBeLessThan(noon.daylight)
    expect(interiorState("cobertura", 12).deckLight[2]).toBeGreaterThanOrEqual(
      interiorState("aves", 12).deckLight[2],
    )
    expect(daylightAt(0)).toBe(0)
    expect(daylightAt(12)).toBeGreaterThan(0.9)
  })

  it("lamparina acende à noite e na chuva; feixe e poeira só com sol direto", () => {
    expect(interiorState("aguas", 22).lamp).toBeGreaterThan(0.8)
    expect(interiorState("aguas", 12).lamp).toBeLessThan(0.2)
    expect(interiorState("chuva", 12).lamp).toBeGreaterThan(
      interiorState("aguas", 12).lamp,
    )
    expect(interiorState("aguas", 12).beam).toBeGreaterThan(0.7)
    expect(interiorState("aguas", 22).beam).toBe(0)
    expect(interiorState("chuva", 12).beam).toBeLessThan(0.2)
    expect(interiorState("aguas", 22).dust).toBe(0)
    // Layout acompanha: sem feixe/poeira à noite, com chama acesa.
    const night = buildInteriorLayout("alta", "aguas", 22)
    expect(night.some((p) => p.kind === "feixe")).toBe(false)
    expect(night.some((p) => p.kind === "poeira")).toBe(false)
    expect(night.some((p) => p.kind === "chama")).toBe(true)
    const day = buildInteriorLayout("alta", "aguas", 12)
    expect(day.some((p) => p.kind === "feixe")).toBe(true)
    expect(day.some((p) => p.kind === "poeira")).toBe(true)
  })

  it("estoque cai, água baixa e compostagem sobe ao longo das fases", () => {
    const states = VOYAGE_PHASES.map((phase) => interiorState(phase, 10))
    for (let i = 1; i < states.length; i++) {
      expect(states[i].stock).toBeLessThan(states[i - 1].stock)
      expect(states[i].water).toBeLessThan(states[i - 1].water)
      expect(states[i].compost).toBeGreaterThan(states[i - 1].compost)
    }
    // Jarros visíveis acompanham o estoque.
    const jars = (phase: (typeof VOYAGE_PHASES)[number]) =>
      buildInteriorLayout("alta", phase, 10).filter((p) => p.kind === "jarro").length
    expect(jars("chuva")).toBeGreaterThan(jars("espera"))
  })

  it("orçamento: até 8 draw calls instanciados e tris medidos por qualidade", () => {
    const alta = interiorBudget("alta", "aguas", 10)
    expect(alta.drawCalls).toBeLessThanOrEqual(8)
    expect(alta.shadowDrawCalls).toBe(4)
    expect(alta.parts).toBeGreaterThan(700)
    expect(alta.triangles).toBeLessThan(30_000)
    const baixa = interiorBudget("baixa", "aguas", 10)
    expect(baixa.drawCalls).toBeLessThanOrEqual(8)
    expect(baixa.triangles).toBeLessThan(alta.triangles)
    const manual = (
      Object.keys(INTERIOR_TRIS) as Array<keyof typeof INTERIOR_TRIS>
    ).reduce((sum, kind) => sum + alta.byKind[kind] * INTERIOR_TRIS[kind], 0)
    expect(alta.triangles).toBe(manual)
    for (const kind of Object.keys(INTERIOR_TRIS) as Array<keyof typeof INTERIOR_TRIS>) {
      // gota/vapor são da camada opt-in: zero no padrão neutro.
      if (kind === "gota" || kind === "vapor") expect(alta.byKind[kind]).toBe(0)
      else expect(alta.byKind[kind]).toBeGreaterThan(0)
    }
    // Noite perde feixe/poeira: menos draw calls, nunca mais.
    expect(interiorBudget("alta", "aguas", 22).drawCalls).toBeLessThan(alta.drawCalls)
  })

  it("atmosfera: padrão neutro é identidade exata do interior anterior", () => {
    for (const phase of VOYAGE_PHASES) {
      expect(buildInteriorLayout("alta", phase, 10, undefined, 0)).toEqual(
        buildInteriorLayout("alta", phase, 10),
      )
      expect(interiorAtmosphereState(phase, 10)).toEqual({
        intensity: 0,
        condensation: 0,
        drips: 0,
        hayScent: 0,
        stockScent: 0,
      })
    }
    expect(interiorBudget("alta", "chuva", 10, undefined, 0)).toEqual(
      interiorBudget("alta", "chuva", 10),
    )
    // Intensidade fora de 0-1 é clampada, nunca negativa nem explosiva.
    expect(interiorAtmosphereState("chuva", 10, 5).intensity).toBe(1)
    expect(interiorAtmosphereState("chuva", 10, -2).condensation).toBe(0)
  })

  it("condensação e goteiras: pico na chuva, secam até sumir na cobertura", () => {
    const states = VOYAGE_PHASES.map((phase) => interiorAtmosphereState(phase, 10, 1))
    for (let i = 1; i < states.length; i++) {
      expect(states[i].condensation).toBeLessThanOrEqual(states[i - 1].condensation)
      expect(states[i].drips).toBeLessThanOrEqual(states[i - 1].drips)
    }
    expect(states[0].condensation).toBeGreaterThan(0.9)
    expect(states[0].drips).toBe(1)
    expect(interiorAtmosphereState("cobertura", 10, 1).condensation).toBe(0)
    expect(interiorAtmosphereState("espera", 10, 1).drips).toBe(0)
    // Noite fria condensa mais que o meio-dia na mesma fase.
    expect(interiorAtmosphereState("aguas", 2, 1).condensation).toBeGreaterThan(
      interiorAtmosphereState("aguas", 12, 1).condensation,
    )
    // Layout acompanha: gota na chuva, nenhuma gota com cobertura fora.
    const rain = buildInteriorLayout("alta", "chuva", 10, undefined, 1)
    expect(rain.filter((p) => p.kind === "gota").length).toBeGreaterThan(200)
    const open = buildInteriorLayout("alta", "cobertura", 10, undefined, 1)
    expect(open.some((p) => p.kind === "gota")).toBe(false)
  })

  it("cheiro visual: estoque acompanha o estoque, feno persiste e ventila", () => {
    const states = VOYAGE_PHASES.map((phase) => interiorAtmosphereState(phase, 10, 1))
    for (let i = 1; i < states.length; i++) {
      expect(states[i].stockScent).toBeLessThan(states[i - 1].stockScent)
      expect(states[i].hayScent).toBeLessThanOrEqual(states[i - 1].hayScent)
    }
    // Feno/cama seca cheira o ano todo, mesmo com o estoque baixo.
    expect(states[states.length - 1].hayScent).toBeGreaterThan(0.15)
    expect(states[states.length - 1].hayScent).toBeGreaterThan(
      states[states.length - 1].stockScent,
    )
    const early = buildInteriorLayout("alta", "chuva", 10, undefined, 1)
    const late = buildInteriorLayout("alta", "espera", 10, undefined, 1)
    expect(early.filter((p) => p.kind === "vapor").length).toBeGreaterThan(
      late.filter((p) => p.kind === "vapor").length,
    )
    expect(late.some((p) => p.kind === "vapor")).toBe(true)
  })

  it("atmosfera ligada: bordas do corredor, orçamento +2 e determinismo", () => {
    const layout = buildInteriorLayout("alta", "chuva", 10, undefined, 1)
    const extras = layout.filter((p) => p.kind === "gota" || p.kind === "vapor")
    const violations = extras.filter(
      (p) =>
        Math.abs(p.position[2]) < 2.6 ||
        Math.abs(p.position[0]) > 66 ||
        p.position[1] < DECK_FLOOR_Y[0] ||
        p.position[1] > 13.4 ||
        p.scale.some((s) => s <= 0),
    )
    expect(violations).toEqual([])
    expect(buildInteriorLayout("alta", "chuva", 10, undefined, 1)).toEqual(layout)
    // Peças anteriores intactas: a camada só acrescenta no fim.
    const neutral = buildInteriorLayout("alta", "chuva", 10)
    expect(layout.slice(0, neutral.length)).toEqual(neutral)

    const budget = interiorBudget("alta", "chuva", 10, undefined, 1)
    const neutralBudget = interiorBudget("alta", "chuva", 10)
    expect(budget.drawCalls).toBeLessThanOrEqual(neutralBudget.drawCalls + 2)
    expect(budget.drawCalls).toBeLessThanOrEqual(10)
    expect(budget.shadowDrawCalls).toBe(neutralBudget.shadowDrawCalls)
    expect(budget.triangles - neutralBudget.triangles).toBeLessThan(4_000)
    const low = interiorBudget("baixa", "chuva", 10, undefined, 1)
    expect(low.triangles).toBeLessThan(budget.triangles)
    expect(low.byKind.gota).toBeGreaterThan(0)
    expect(low.byKind.vapor).toBeGreaterThan(0)
  })
})
