import { describe, expect, it } from "vitest"
import type { EnvironmentQuality, ValleySeason } from "./environment-config"
import {
  ENVIRONMENT_LAYER_IDS,
  ENVIRONMENT_MACRO_STATES,
  unifiedEnvironmentBudget,
  unifiedEnvironmentState,
} from "./environment-unificado-config"

const QUALITIES: EnvironmentQuality[] = ["baixa", "media", "alta"]
const SEASONS: ValleySeason[] = [
  "neutra",
  "primeiras-chuvas",
  "inverno-chuvoso",
  "primavera",
  "verao-seco",
]

describe("ambiente unificado por estado", () => {
  it("padrão neutro exato: intensity 0 = nenhuma camada, orçamento 0", () => {
    for (const state of ENVIRONMENT_MACRO_STATES) {
      for (const quality of QUALITIES) {
        for (const season of SEASONS) {
          for (const timeOfDay of [0, 6.25, 10, 18.5, 22]) {
            const b = unifiedEnvironmentBudget(quality, {
              state,
              season,
              timeOfDay,
              rainIntensity: 1,
              floodLevel: 1,
              rainbowIntensity: 1,
            })
            expect(b.drawCalls).toBe(0)
            expect(b.shadowDrawCalls).toBe(0)
            expect(b.triangles).toBe(0)
            expect(b.layers).toEqual([])
            for (const id of ENVIRONMENT_LAYER_IDS) {
              expect(b.state.layers[id]).toBe(0)
            }
          }
        }
      }
    }
  })

  it("plano por estado: viagem sem vale da obra, pouso sem canteiro", () => {
    const on = (state: (typeof ENVIRONMENT_MACRO_STATES)[number]) =>
      ENVIRONMENT_LAYER_IDS.filter(
        (id) => unifiedEnvironmentState({ intensity: 1, state }).layers[id] > 0,
      )
    expect(on("titulo")).toEqual(["base", "titulo", "vida", "luz"])
    expect(on("obra")).toContain("mercado")
    expect(on("embarque")).not.toContain("mercado")
    expect(on("embarque")).not.toContain("colheita")
    expect(on("viagem")).toEqual([
      "base",
      "interior",
      "vigilia",
      "limpeza",
      "estoque",
    ])
    expect(on("pouso")).toContain("dispersao")
    expect(on("pouso")).not.toContain("canteiro")
    expect(on("pouso")).not.toContain("interior")
  })

  it("modo livre devolve o campo, sem mercado", () => {
    const s = unifiedEnvironmentState({
      intensity: 1,
      state: "pouso",
      pousoPhase: "modo-livre",
    })
    expect(s.layers.colheita).toBe(1)
    expect(s.layers.semeadura).toBe(1)
    expect(s.layers.mercado).toBe(0)
    expect(s.lifePhase).toBe("modo-livre")
    const saida = unifiedEnvironmentState({ intensity: 1, state: "pouso" })
    expect(saida.layers.colheita).toBe(0)
  })

  it("intensidade mestra multiplica as camadas com fade", () => {
    const s = unifiedEnvironmentState({ intensity: 0.4, state: "obra" })
    expect(s.layers.mercado).toBeCloseTo(0.4)
    expect(s.layers.trilhas).toBeCloseTo(0.4)
    expect(s.layers.base).toBeCloseTo(0.4)
  })

  it("layersOff só desliga, nunca liga fora do estado", () => {
    const s = unifiedEnvironmentState({
      intensity: 1,
      state: "viagem",
      layersOff: ["vigilia", "mercado"],
    })
    expect(s.layers.vigilia).toBe(0)
    expect(s.layers.mercado).toBe(0)
    expect(s.layers.interior).toBe(1)
  })

  it("orçamento total é a soma medida das camadas ligadas", () => {
    for (const state of ENVIRONMENT_MACRO_STATES) {
      const b = unifiedEnvironmentBudget("alta", {
        intensity: 1,
        state,
        season: "primavera",
      })
      expect(b.drawCalls).toBe(
        b.layers.reduce((sum, l) => sum + l.drawCalls, 0),
      )
      expect(b.triangles).toBe(
        b.layers.reduce((sum, l) => sum + l.triangles, 0),
      )
      expect(b.shadowDrawCalls).toBe(
        b.layers.reduce((sum, l) => sum + l.shadowDrawCalls, 0),
      )
      expect(b.drawCalls).toBeGreaterThan(0)
    }
  })

  it("teto medido: nenhum estado passa de 41 draw calls na alta", () => {
    // Pior caso forçado (chuva+arco+ave+estrelas juntos): 41. O uso
    // típico por estado fica em 12–27 (ver docs/AMBIENTE.md rodada 22).
    for (const state of ENVIRONMENT_MACRO_STATES) {
      for (const season of SEASONS) {
        for (const timeOfDay of [6.25, 10, 12.5, 18.5, 22]) {
          const b = unifiedEnvironmentBudget("alta", {
            intensity: 1,
            state,
            season,
            timeOfDay,
            rainIntensity: 1,
            floodLevel: state === "viagem" ? 1 : 0,
            rainbowIntensity: state === "pouso" ? 1 : 0,
            pousoPhase: "modo-livre",
            birdState:
              state === "viagem" || state === "pouso"
                ? "volta-com-ramo"
                : "ausente",
          })
          expect(b.drawCalls).toBeLessThanOrEqual(41)
          expect(b.shadowDrawCalls).toBeLessThanOrEqual(13)
        }
      }
    }
  })

  it("qualidade escala triângulos, não o número de camadas", () => {
    const counts = QUALITIES.map(
      (q) =>
        unifiedEnvironmentBudget(q, { intensity: 1, state: "obra" }).layers
          .length,
    )
    expect(new Set(counts).size).toBe(1)
    const tris = QUALITIES.map(
      (q) =>
        unifiedEnvironmentBudget(q, { intensity: 1, state: "obra" }).triangles,
    )
    expect(tris[0]).toBeLessThan(tris[1])
    expect(tris[1]).toBeLessThan(tris[2])
  })
})
