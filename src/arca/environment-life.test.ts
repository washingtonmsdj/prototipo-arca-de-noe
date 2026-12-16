import { describe, expect, it } from "vitest"
import {
  buildLifeLayout,
  environmentLifeBudget,
  LIFE_BIRD_TRIS,
  LIFE_COUNTS,
  lifeVisualState,
  smokeSourcesFor,
  type LifePhase,
} from "./environment-life-config"

const PHASES: LifePhase[] = ["obra", "saida", "altar", "modo-livre"]
const QUALITIES = ["baixa", "media", "alta"] as const

describe("vida visual barata", () => {
  it("padrão neutro travado: intensidade 0 é zero em tudo, em qualquer fase/hora", () => {
    for (const phase of PHASES) {
      for (const hour of [0, 6.25, 10, 18.6, 23]) {
        const state = lifeVisualState("alta", phase, 0, hour)
        expect(state.smokeFactor).toBe(0)
        expect(state.birdFactor).toBe(0)
        expect(state.moteFactor).toBe(0)
        expect(state.activeSmoke).toBe(0)
        expect(state.activeBirds).toBe(0)
        expect(state.activeMotes).toBe(0)
        const budget = environmentLifeBudget("alta", phase, 0, hour)
        expect(budget.drawCalls).toBe(0)
        expect(budget.triangles).toBe(0)
      }
      // Sem passar intensidade também é neutro (padrão da prop).
      expect(lifeVisualState("alta", phase).activeSmoke).toBe(0)
      expect(environmentLifeBudget("alta", phase).drawCalls).toBe(0)
    }
  })

  it("fumaça por fase: aldeia/forja na obra, altar só no beat do altar", () => {
    const obra = smokeSourcesFor("obra", "alta")
    expect(obra.filter((s) => s.kind === "aldeia")).toHaveLength(8)
    expect(obra.some((s) => s.kind === "forja")).toBe(true)
    expect(obra.some((s) => s.kind === "betume")).toBe(true)
    expect(obra.some((s) => s.kind === "altar")).toBe(false)
    // Casas desenhadas acompanham a qualidade, como no canteiro vivo.
    expect(
      smokeSourcesFor("obra", "baixa").filter((s) => s.kind === "aldeia"),
    ).toHaveLength(4)
    // Forja/betume são as colunas escuras; aldeia é clara.
    const forge = obra.find((s) => s.kind === "forja")!
    const house = obra.find((s) => s.kind === "aldeia")!
    expect(forge.tone).toBeGreaterThan(house.tone)
    expect(forge.strength).toBe(1)

    // Pouso: acampamento sempre; altar nem antes nem depois do beat.
    expect(smokeSourcesFor("saida", "alta").map((s) => s.kind)).toEqual([
      "acampamento",
    ])
    expect(smokeSourcesFor("altar", "alta").map((s) => s.kind)).toEqual([
      "acampamento",
      "altar",
    ])
    expect(smokeSourcesFor("modo-livre", "alta").map((s) => s.kind)).toEqual([
      "acampamento",
    ])
  })

  it("layout determinístico, intercalado e fora do casco", () => {
    for (const phase of PHASES) {
      const a = buildLifeLayout("alta", phase)
      expect(a).toEqual(buildLifeLayout("alta", phase))
      expect(a).not.toEqual(buildLifeLayout("alta", phase, 7))
      expect(a.birds).toHaveLength(LIFE_COUNTS.alta.birds)
      expect(a.motes).toHaveLength(LIFE_COUNTS.alta.motes)
      expect(a.smoke).toHaveLength(
        a.smokeSources.length * LIFE_COUNTS.alta.smokePerSource,
      )
      // Round-robin: as primeiras baforadas já cobrem todas as fontes,
      // então contagem ativa parcial não apaga uma fonte inteira.
      const firstRound = new Set(
        a.smoke.slice(0, a.smokeSources.length).map((p) => p.source),
      )
      expect(firstRound.size).toBe(new Set(a.smokeSources.map((s) => s.kind)).size)

      let violations = 0
      for (const mote of a.motes) {
        const [x, y, z] = mote.origin
        if (![x, y, z].every(Number.isFinite)) violations++
        // Poeira/inseto não nasce dentro da pegada do casco.
        if (Math.abs(x) < 67.5 && Math.abs(z) < 11.25) violations++
      }
      for (const bird of a.birds) {
        // Órbita distante e alta: nunca dentro da arca nem no chão.
        if (bird.center[1] - 7 < 24) violations++
        if (bird.radiusX < 30 || bird.radiusZ < 20) violations++
        if (bird.angularSpeed === 0) violations++
      }
      expect(violations).toBe(0)
    }
  })

  it("hora e chuva recolhem pássaros/poeira; fumaça só afina", () => {
    const day = lifeVisualState("alta", "obra", 1, 10)
    expect(day.activeBirds).toBe(LIFE_COUNTS.alta.birds)
    expect(day.activeMotes).toBe(LIFE_COUNTS.alta.motes)
    expect(day.activeSmoke).toBeGreaterThan(0)

    const night = lifeVisualState("alta", "obra", 1, 0)
    expect(night.activeBirds).toBe(0)
    expect(night.activeMotes).toBe(0)
    expect(night.activeSmoke).toBe(day.activeSmoke)

    const rain = lifeVisualState("alta", "obra", 1, 10, 1)
    expect(rain.activeMotes).toBe(0)
    expect(rain.activeBirds).toBeLessThan(day.activeBirds * 0.15)
    expect(rain.activeSmoke).toBeGreaterThan(day.activeSmoke * 0.5)
    expect(rain.activeSmoke).toBeLessThan(day.activeSmoke)

    // Crepúsculo ainda tem voo de recolha, menos que o meio-dia.
    const dusk = lifeVisualState("alta", "obra", 1, 18.6)
    expect(dusk.activeBirds).toBeGreaterThan(0)
    expect(dusk.activeBirds).toBeLessThan(day.activeBirds)

    // Saída é lama: menos poeira que o modo livre povoado.
    const saida = lifeVisualState("alta", "saida", 1, 10)
    const livre = lifeVisualState("alta", "modo-livre", 1, 10)
    expect(saida.activeMotes).toBeLessThan(livre.activeMotes)
  })

  it("orçamento: até 3 draw calls, 0 sombra, tris só dos pássaros", () => {
    for (const quality of QUALITIES) {
      for (const phase of PHASES) {
        const budget = environmentLifeBudget(quality, phase, 1, 10)
        expect(budget.drawCalls).toBeLessThanOrEqual(3)
        expect(budget.shadowDrawCalls).toBe(0)
        expect(budget.triangles).toBe(budget.birds * LIFE_BIRD_TRIS)
        expect(budget.birds).toBeLessThanOrEqual(LIFE_COUNTS[quality].birds)
        expect(budget.motes).toBeLessThanOrEqual(LIFE_COUNTS[quality].motes)
      }
    }
    // Dia limpo em qualidade alta usa as três camadas.
    const full = environmentLifeBudget("alta", "obra", 1, 10)
    expect(full.drawCalls).toBe(3)
    expect(full.triangles).toBe(LIFE_COUNTS.alta.birds * LIFE_BIRD_TRIS)
    // Noite: só a fumaça continua desenhando.
    expect(environmentLifeBudget("alta", "obra", 1, 0).drawCalls).toBe(1)
  })
})
