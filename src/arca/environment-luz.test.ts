import { describe, expect, it } from "vitest"
import {
  buildValleyLightLayout,
  cloudShadowCenterAt,
  CLOUD_SHADOW_DOMAIN,
  environmentValleyLightBudget,
  VALLEY_LIGHT_COUNTS,
  valleyLightState,
} from "./environment-luz-config"

describe("luz do vale", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer hora", () => {
    for (const hour of [0, 6.5, 10, 13, 18.6, 23]) {
      const state = valleyLightState({ intensity: 0, hour, rainIntensity: 0.6 })
      expect(state.cloudShadow).toBe(0)
      expect(state.dawnShafts).toBe(0)
      expect(state.dawnMist).toBe(0)
      const budget = environmentValleyLightBudget("alta", { intensity: 0, hour })
      expect(budget.drawCalls).toBe(0)
      expect(budget.triangles).toBe(0)
      expect(budget.shadowDrawCalls).toBe(0)
    }
    // Sem prop nenhuma também é neutro (padrão do componente).
    expect(environmentValleyLightBudget("alta").drawCalls).toBe(0)
  })

  it("sombra de nuvem é do dia: forte de manhã/tarde, zero à noite, fraca no céu fechado", () => {
    const morning = valleyLightState({ intensity: 1, hour: 10 })
    const afternoon = valleyLightState({ intensity: 1, hour: 15 })
    const night = valleyLightState({ intensity: 1, hour: 0 })
    const closedSky = valleyLightState({ intensity: 1, hour: 10, rainIntensity: 1 })
    expect(morning.cloudShadow).toBeGreaterThan(0.85)
    expect(afternoon.cloudShadow).toBeGreaterThan(0.85)
    expect(night.cloudShadow).toBe(0)
    expect(closedSky.cloudShadow).toBeLessThan(morning.cloudShadow * 0.25)
    // Crepúsculo alonga e enfraquece a mancha.
    const dusk = valleyLightState({ intensity: 1, hour: 18.6 })
    expect(dusk.cloudShadow).toBeLessThan(morning.cloudShadow)
  })

  it("feixes e neblina são só do amanhecer, com neblina antecedendo o feixe", () => {
    const dawn = valleyLightState({ intensity: 1, hour: 6.85 })
    const earlyMist = valleyLightState({ intensity: 1, hour: 6.15 })
    const noon = valleyLightState({ intensity: 1, hour: 12 })
    const dusk = valleyLightState({ intensity: 1, hour: 18.6 })
    const night = valleyLightState({ intensity: 1, hour: 2 })
    expect(dawn.dawnShafts).toBeGreaterThan(0.95)
    expect(earlyMist.dawnMist).toBeGreaterThan(dawn.dawnMist)
    expect(noon.dawnShafts).toBeLessThan(0.01)
    expect(noon.dawnMist).toBeLessThan(0.01)
    expect(dusk.dawnShafts).toBeLessThan(0.01)
    expect(night.dawnShafts).toBeLessThan(0.01)
    // Chuva cheia apaga o feixe; chuva leve alimenta a neblina.
    const rainyDawn = valleyLightState({ intensity: 1, hour: 6.85, rainIntensity: 1 })
    expect(rainyDawn.dawnShafts).toBeLessThan(dawn.dawnShafts * 0.15)
    const dampMist = valleyLightState({ intensity: 1, hour: 6.15, rainIntensity: 0.3 })
    expect(dampMist.dawnMist).toBeGreaterThanOrEqual(earlyMist.dawnMist)
  })

  it("deriva respeita o vento: explícito 0 quase para, vento forte viaja rápido", () => {
    const calm = valleyLightState({ intensity: 1, hour: 10, windIntensity: 0 })
    const breeze = valleyLightState({ intensity: 1, hour: 10 })
    const windy = valleyLightState({ intensity: 1, hour: 10, windIntensity: 1 })
    expect(calm.driftSpeed).toBeLessThan(breeze.driftSpeed)
    expect(breeze.driftSpeed).toBeGreaterThan(1)
    expect(windy.driftSpeed).toBeGreaterThan(breeze.driftSpeed * 2)
    const [dx, dz] = breeze.driftDirection
    expect(Math.hypot(dx, dz)).toBeCloseTo(1, 6)
    expect(dx).toBeGreaterThan(0)
    // Direção do sol é unitária e aponta para baixo de dia.
    const [sx, sy, sz] = breeze.sunDirection
    expect(Math.hypot(sx, sy, sz)).toBeCloseTo(1, 6)
    expect(sy).toBeLessThan(0)
  })

  it("layout determinístico, contagens por qualidade e neblina fora do casco", () => {
    const a = buildValleyLightLayout("alta")
    const b = buildValleyLightLayout("alta")
    expect(a).toEqual(b)
    expect(buildValleyLightLayout("alta", 7)).not.toEqual(a)
    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildValleyLightLayout(quality)
      expect(layout.cloudShadows).toHaveLength(VALLEY_LIGHT_COUNTS[quality].cloudShadows)
      expect(layout.dawnShafts).toHaveLength(VALLEY_LIGHT_COUNTS[quality].dawnShafts)
      expect(layout.mistBanks).toHaveLength(VALLEY_LIGHT_COUNTS[quality].mistBanks)
      for (const patch of layout.cloudShadows) {
        expect(patch.center[0]).toBeGreaterThanOrEqual(CLOUD_SHADOW_DOMAIN.minX)
        expect(patch.center[0]).toBeLessThanOrEqual(CLOUD_SHADOW_DOMAIN.maxX)
        expect(patch.center[1]).toBeGreaterThanOrEqual(CLOUD_SHADOW_DOMAIN.minZ)
        expect(patch.center[1]).toBeLessThanOrEqual(CLOUD_SHADOW_DOMAIN.maxZ)
        expect(patch.radius[0]).toBeGreaterThan(20)
        expect(patch.alpha).toBeGreaterThan(0)
        expect(patch.alpha).toBeLessThan(0.3)
      }
      for (const shaft of layout.dawnShafts) {
        expect(shaft.length).toBeGreaterThan(40)
        expect(shaft.width).toBeGreaterThan(2)
        expect(shaft.anchor[1]).toBeGreaterThan(3)
      }
      for (const bank of layout.mistBanks) {
        const insideHull = Math.abs(bank.center[0]) < 72 && Math.abs(bank.center[2]) < 16
        expect(insideHull).toBe(false)
        expect(bank.center[1]).toBeGreaterThan(0)
        expect(bank.center[1]).toBeLessThan(3)
      }
    }
  })

  it("mancha viaja com o vento e dá a volta no domínio sem sair dele", () => {
    const layout = buildValleyLightLayout("alta")
    const state = valleyLightState({ intensity: 1, hour: 10, windIntensity: 0.6 })
    const patch = layout.cloudShadows[0]
    const start = cloudShadowCenterAt(patch, state, 0)
    expect(start[0]).toBeCloseTo(patch.center[0], 6)
    expect(start[1]).toBeCloseTo(patch.center[1], 6)
    const later = cloudShadowCenterAt(patch, state, 10)
    // Em 10 s a mancha andou na direção da deriva (sem wrap neste trecho
    // ou com wrap: a distância circular é a da deriva).
    const spanX = CLOUD_SHADOW_DOMAIN.maxX - CLOUD_SHADOW_DOMAIN.minX
    const movedX = ((later[0] - start[0]) % spanX + spanX) % spanX
    expect(movedX).toBeCloseTo(
      state.driftDirection[0] * state.driftSpeed * patch.speedFactor * 10,
      4,
    )
    for (const t of [0, 60, 600, 3600, 86400]) {
      for (const p of layout.cloudShadows) {
        const [x, z] = cloudShadowCenterAt(p, state, t)
        expect(x).toBeGreaterThanOrEqual(CLOUD_SHADOW_DOMAIN.minX)
        expect(x).toBeLessThan(CLOUD_SHADOW_DOMAIN.maxX)
        expect(z).toBeGreaterThanOrEqual(CLOUD_SHADOW_DOMAIN.minZ)
        expect(z).toBeLessThan(CLOUD_SHADOW_DOMAIN.maxZ)
      }
    }
  })

  it("orçamento medido: camadas ativas por hora, teto de 3 draw calls", () => {
    // Amanhecer: as três camadas acendem.
    const dawn = environmentValleyLightBudget("alta", { intensity: 1, hour: 6.6 })
    expect(dawn.drawCalls).toBe(3)
    expect(dawn.shadowDrawCalls).toBe(0)
    expect(dawn.cloudShadows).toBe(32)
    expect(dawn.dawnShafts).toBe(24)
    expect(dawn.mistBanks).toBe(26)
    expect(dawn.triangles).toBe((32 + 24 + 26) * 2)
    // Meio-dia: só a sombra de nuvem.
    const noon = environmentValleyLightBudget("alta", { intensity: 1, hour: 12 })
    expect(noon.drawCalls).toBe(1)
    expect(noon.cloudShadows).toBe(32)
    expect(noon.dawnShafts).toBe(0)
    expect(noon.mistBanks).toBe(0)
    // Noite fechada: camada ligada, mas nada acende.
    const night = environmentValleyLightBudget("alta", { intensity: 1, hour: 0 })
    expect(night.drawCalls).toBe(0)
    expect(night.triangles).toBe(0)
    // Qualidade escala contagem, não draw calls.
    const lowDawn = environmentValleyLightBudget("baixa", { intensity: 1, hour: 6.6 })
    expect(lowDawn.drawCalls).toBe(3)
    expect(lowDawn.triangles).toBe((14 + 10 + 12) * 2)
  })
})
