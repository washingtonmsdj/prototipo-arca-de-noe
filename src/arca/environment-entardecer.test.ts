import { describe, expect, it } from "vitest"
import {
  buildSunsetLayout,
  environmentSunsetBudget,
  lampBrightnessAt,
  lampsLitAt,
  LAMP_IGNITE_END,
  LAMP_IGNITE_START,
  shadowTipAt,
  SHADOW_LENGTH_CAP,
  SUNSET_COUNTS,
  sunsetState,
} from "./environment-entardecer-config"

describe("entardecer no canteiro", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer hora", () => {
    for (const hour of [0, 6.5, 10, 17.85, 19.5, 23]) {
      const state = sunsetState({ intensity: 0, hour, rainIntensity: 0.6 })
      expect(state.longShadows).toBe(0)
      expect(state.lampsLit).toBe(0)
      expect(state.lampBrightness).toBe(0)
      const budget = environmentSunsetBudget("alta", { intensity: 0, hour })
      expect(budget.drawCalls).toBe(0)
      expect(budget.triangles).toBe(0)
      expect(budget.shadowDrawCalls).toBe(0)
    }
    // Sem prop nenhuma também é neutro (padrão do componente).
    expect(environmentSunsetBudget("alta").drawCalls).toBe(0)
  })

  it("sombra longa é do fim da tarde: pico no pôr do sol, zero ao meio-dia e à noite", () => {
    const sunset = sunsetState({ intensity: 1, hour: 17.85 })
    const afternoon = sunsetState({ intensity: 1, hour: 16 })
    const noon = sunsetState({ intensity: 1, hour: 12 })
    const night = sunsetState({ intensity: 1, hour: 22 })
    expect(sunset.longShadows).toBeGreaterThan(0.9)
    expect(afternoon.longShadows).toBeLessThan(sunset.longShadows)
    expect(noon.longShadows).toBeLessThan(0.01)
    expect(night.longShadows).toBeLessThan(0.01)
    // Céu fechado não projeta sombra longa.
    const rainy = sunsetState({ intensity: 1, hour: 17.85, rainIntensity: 1 })
    expect(rainy.longShadows).toBeLessThan(sunset.longShadows * 0.15)
  })

  it("comprimento da sombra cresce com o sol baixando e respeita o teto declarado", () => {
    const midAfternoon = sunsetState({ intensity: 1, hour: 15 })
    const lateAfternoon = sunsetState({ intensity: 1, hour: 17 })
    const sunset = sunsetState({ intensity: 1, hour: 18.2 })
    expect(lateAfternoon.shadowLengthFactor).toBeGreaterThan(
      midAfternoon.shadowLengthFactor,
    )
    expect(sunset.shadowLengthFactor).toBeGreaterThanOrEqual(
      lateAfternoon.shadowLengthFactor,
    )
    for (let hour = 0; hour < 24; hour += 0.25) {
      const state = sunsetState({ intensity: 1, hour })
      expect(state.shadowLengthFactor).toBeLessThanOrEqual(SHADOW_LENGTH_CAP)
      const [dx, dz] = state.shadowDirection
      expect(Math.hypot(dx, dz)).toBeCloseTo(1, 6)
    }
    // No pôr do sol a sombra aponta para longe do sol (para oeste-norte
    // na convenção da cena: sol a leste-sul no fim da tarde).
    const [dx, dz] = sunset.shadowDirection
    expect(dx).toBeLessThan(0)
    // Nem a sombra do casco passa do teto a partir do centro.
    const layout = buildSunsetLayout("alta")
    const hull = layout.casters.find((c) => c.kind === "casco")!
    const tip = shadowTipAt(hull, sunset)
    const length = Math.hypot(tip[0] - hull.center[0], tip[1] - hull.center[1])
    expect(length).toBeLessThanOrEqual(hull.height * SHADOW_LENGTH_CAP + 1e-9)
    expect(length).toBeGreaterThan(hull.height * 3)
  })

  it("lamparinas acendem escalonadas no entardecer, ficam na noite e apagam no amanhecer", () => {
    expect(lampsLitAt(12)).toBe(0)
    expect(lampsLitAt(17.5)).toBe(0)
    const lighting = lampsLitAt(18.6)
    expect(lighting).toBeGreaterThan(0)
    expect(lighting).toBeLessThan(1)
    expect(lampsLitAt(20)).toBe(1)
    expect(lampsLitAt(0)).toBe(1)
    expect(lampsLitAt(6.2)).toBeLessThan(1)
    expect(lampsLitAt(6.2)).toBeGreaterThan(0)
    expect(lampsLitAt(8)).toBe(0)

    const layout = buildSunsetLayout("alta")
    // Horários de acender espalhados pela janela: acende uma a uma.
    const ignites = layout.lamps.map((l) => l.igniteHour)
    expect(Math.min(...ignites)).toBeGreaterThanOrEqual(LAMP_IGNITE_START)
    expect(Math.max(...ignites)).toBeLessThanOrEqual(LAMP_IGNITE_END)
    expect(new Set(ignites.map((h) => h.toFixed(3))).size).toBeGreaterThan(
      ignites.length / 2,
    )
    // No meio da janela, parte acesa e parte apagada — nunca em bloco.
    const mid = layout.lamps.map((l) => lampBrightnessAt(l, 18.6))
    expect(mid.some((b) => b > 0.9)).toBe(true)
    expect(mid.some((b) => b < 0.1)).toBe(true)
    // Noite fechada: todas acesas; manhã: todas apagadas.
    for (const lamp of layout.lamps) {
      expect(lampBrightnessAt(lamp, 22)).toBe(1)
      expect(lampBrightnessAt(lamp, 10)).toBe(0)
    }
    // Brilho cresce com a escuridão e a chuva só amortece.
    const dusk = sunsetState({ intensity: 1, hour: 19 })
    const night = sunsetState({ intensity: 1, hour: 22 })
    const rainyNight = sunsetState({ intensity: 1, hour: 22, rainIntensity: 1 })
    expect(night.lampBrightness).toBeGreaterThan(dusk.lampBrightness)
    expect(rainyNight.lampBrightness).toBeGreaterThan(night.lampBrightness * 0.6)
    expect(rainyNight.lampBrightness).toBeLessThan(night.lampBrightness)
  })

  it("layout determinístico, contagens por qualidade e lamparina em altura de nicho", () => {
    const a = buildSunsetLayout("alta")
    const b = buildSunsetLayout("alta")
    expect(a).toEqual(b)
    expect(buildSunsetLayout("alta", 7)).not.toEqual(a)
    for (const quality of ["baixa", "media", "alta"] as const) {
      const counts = SUNSET_COUNTS[quality]
      const layout = buildSunsetLayout(quality)
      // 3 volumes fixos (casco, tulha, forja) + casas + tendas.
      expect(layout.casters).toHaveLength(3 + counts.houses + counts.tents)
      expect(layout.lamps).toHaveLength(
        counts.houses * counts.lampsPerHouse +
          counts.tents * counts.lampsPerTent,
      )
      for (const caster of layout.casters) {
        expect(caster.width).toBeGreaterThan(0)
        expect(caster.height).toBeGreaterThan(0)
        expect(caster.alpha).toBeGreaterThan(0)
        expect(caster.alpha).toBeLessThan(0.5)
      }
      for (const lamp of layout.lamps) {
        // Altura de nicho/porta sobre o piso da aldeia (-0,3).
        expect(lamp.position[1]).toBeGreaterThan(0.8)
        expect(lamp.position[1]).toBeLessThan(1.8)
        // Aldeia fica ao sul do canteiro; nenhuma lamparina no casco.
        expect(lamp.position[2]).toBeGreaterThan(85)
        expect(lamp.poolRadius).toBeGreaterThan(1.5)
        expect(lamp.haloSize).toBeGreaterThan(1)
      }
    }
    const hull = a.casters.find((c) => c.kind === "casco")!
    expect(hull.height).toBe(13.5)
  })

  it("orçamento medido: camadas ativas por hora, teto de 3 draw calls", () => {
    // Pôr do sol: sombras longas + lamparinas acendendo = 3 camadas.
    const sunset = environmentSunsetBudget("alta", { intensity: 1, hour: 18.4 })
    expect(sunset.drawCalls).toBe(3)
    expect(sunset.shadowDrawCalls).toBe(0)
    expect(sunset.casters).toBe(3 + 8 + 7)
    expect(sunset.lamps).toBe(8 * 2 + 7)
    expect(sunset.triangles).toBe(sunset.casters * 2 + sunset.lamps * 4)
    // Meio-dia: camada ligada, mas nada acende.
    const noon = environmentSunsetBudget("alta", { intensity: 1, hour: 12 })
    expect(noon.drawCalls).toBe(0)
    expect(noon.triangles).toBe(0)
    // Noite fechada: só lamparinas (halo + poça), sem sombra longa.
    const night = environmentSunsetBudget("alta", { intensity: 1, hour: 22 })
    expect(night.drawCalls).toBe(2)
    expect(night.casters).toBe(0)
    expect(night.lamps).toBe(23)
    // Qualidade escala contagem, não draw calls.
    const lowSunset = environmentSunsetBudget("baixa", { intensity: 1, hour: 18.4 })
    expect(lowSunset.drawCalls).toBe(3)
    expect(lowSunset.casters).toBe(3 + 4 + 3)
    expect(lowSunset.lamps).toBe(4 + 3)
    expect(lowSunset.triangles).toBeLessThan(sunset.triangles)
  })
})
