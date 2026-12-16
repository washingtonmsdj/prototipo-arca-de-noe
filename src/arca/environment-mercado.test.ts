import { describe, expect, it } from "vitest"
import type { ValleySeason } from "./environment-config"
import {
  buildMarketLayout,
  MARKET_DUST_COUNTS,
  MARKET_STALL_COUNTS,
  MARKET_STREET,
  MARKET_TRADES,
  marketBudget,
  marketBustleAt,
  marketDayState,
  marketStallsOpenAt,
  openMarketStalls,
} from "./environment-mercado-config"

const SEASONS: ValleySeason[] = [
  "neutra",
  "primeiras-chuvas",
  "inverno-chuvoso",
  "primavera",
  "verao-seco",
]

describe("vale em dia de mercado/escambo", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer hora/estação/chuva", () => {
    for (const season of SEASONS) {
      for (const hour of [0, 6.5, 9.5, 13, 18, 22]) {
        for (const rainIntensity of [0, 1]) {
          const state = marketDayState({
            intensity: 0,
            hour,
            season,
            rainIntensity,
          })
          expect(state.stallsOpen).toBe(0)
          expect(state.bustle).toBe(0)
          expect(state.dust).toBe(0)
          expect(state.canopyFlutter).toBe(0)
          expect(state.goodsLevel).toBe(0)
          const budget = marketBudget("alta", {
            intensity: 0,
            hour,
            season,
            rainIntensity,
          })
          expect(budget.drawCalls).toBe(0)
          expect(budget.shadowDrawCalls).toBe(0)
          expect(budget.triangles).toBe(0)
          expect(budget.pieces).toBe(0)
        }
      }
    }
    // Sem prop nenhuma também é neutro (padrão do componente).
    expect(marketBudget("alta").drawCalls).toBe(0)
    expect(marketDayState().bustle).toBe(0)
    // Intensidade fora de 0-1 é clampada.
    expect(marketDayState({ intensity: 5, hour: 9.5 }).intensity).toBe(1)
    expect(marketDayState({ intensity: -2, hour: 9.5 }).bustle).toBe(0)
  })

  it("relógio do escambo: monta de manhã, pico antes do calor, sesta, desmonta ao entardecer", () => {
    expect(marketStallsOpenAt(3)).toBe(0)
    expect(marketStallsOpenAt(7)).toBeGreaterThan(0)
    expect(marketStallsOpenAt(7)).toBeLessThan(1)
    expect(marketStallsOpenAt(10)).toBe(1)
    expect(marketStallsOpenAt(18.5)).toBeGreaterThan(0)
    expect(marketStallsOpenAt(18.5)).toBeLessThan(1)
    expect(marketStallsOpenAt(21)).toBe(0)

    const morning = marketBustleAt(9.75)
    const siesta = marketBustleAt(13)
    const afternoon = marketBustleAt(15.75)
    expect(morning).toBeGreaterThan(0.85)
    expect(siesta).toBeLessThan(morning - 0.25)
    expect(afternoon).toBeGreaterThan(siesta)
    expect(afternoon).toBeLessThan(morning)
    expect(marketBustleAt(0)).toBe(0)
    // Noite fechada: camada ligada, mas rua desmontada e orçamento 0.
    const night = marketBudget("alta", { intensity: 1, hour: 22 })
    expect(night.state.stallsOpen).toBe(0)
    expect(night.drawCalls).toBe(0)
    expect(night.pieces).toBe(0)
  })

  it("chuva esvazia a rua e apaga a poeira sem desmontar a banca de uma vez", () => {
    const dry = marketDayState({ intensity: 1, hour: 9.75, rainIntensity: 0 })
    const wet = marketDayState({ intensity: 1, hour: 9.75, rainIntensity: 1 })
    expect(wet.stallsOpen).toBe(dry.stallsOpen)
    expect(wet.bustle).toBeLessThan(dry.bustle * 0.3)
    expect(dry.dust).toBeGreaterThan(0.5)
    expect(wet.dust).toBe(0)
    // Toldo balança mais com vento explícito do que na brisa mínima.
    const breeze = marketDayState({ intensity: 1, hour: 10 })
    const gust = marketDayState({ intensity: 1, hour: 10, windIntensity: 1 })
    expect(breeze.canopyFlutter).toBeGreaterThan(0)
    expect(gust.canopyFlutter).toBeGreaterThan(breeze.canopyFlutter)
  })

  it("estação manda na fartura e na poeira: colheita enche, inverno esvazia, verão empoeira", () => {
    const at = (season: ValleySeason) =>
      marketDayState({ intensity: 1, hour: 9.75, season })
    expect(at("primavera").bustle).toBeGreaterThan(at("inverno-chuvoso").bustle)
    expect(at("primavera").goodsLevel).toBe(1)
    expect(at("inverno-chuvoso").goodsLevel).toBeLessThan(
      at("primavera").goodsLevel,
    )
    expect(at("verao-seco").dust).toBeGreaterThan(at("inverno-chuvoso").dust)
    // Intensidade de estação 0 volta ao neutro exato.
    const neutral = marketDayState({
      intensity: 1,
      hour: 9.75,
      season: "primavera",
      seasonIntensity: 0,
    })
    const plain = marketDayState({ intensity: 1, hour: 9.75 })
    expect(neutral.bustle).toBeCloseTo(plain.bustle, 10)
    expect(neutral.goodsLevel).toBeCloseTo(plain.goodsLevel, 10)
  })

  it("layout determinístico: rua entre poço e aldeia, fora de casco/rampa/eira/curral/casas", () => {
    const a = buildMarketLayout("alta")
    expect(a).toEqual(buildMarketLayout("alta"))
    expect(buildMarketLayout("alta", 7)).not.toEqual(a)

    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildMarketLayout(quality)
      expect(layout.stalls).toHaveLength(MARKET_STALL_COUNTS[quality])
      const dust = layout.pieces.filter((piece) => piece.role === "poeira-rua")
      expect(dust).toHaveLength(MARKET_DUST_COUNTS[quality])
      // Todos os ofícios aparecem em qualquer qualidade.
      expect(new Set(layout.stalls.map((stall) => stall.trade)).size).toBe(
        MARKET_TRADES.length,
      )
      const violations = layout.stalls.filter((stall) => {
        const [x, , z] = stall.center
        const dist = (px: number, pz: number) => Math.hypot(x - px, z - pz)
        return (
          x < MARKET_STREET.minX - 1 ||
          x > MARKET_STREET.maxX + 1 ||
          z < 81 ||
          z > 93 ||
          // Casco e rampa ficam muito ao norte; eira a oeste; curral a
          // leste; poço ao norte da rua; casas/tendas ao sul.
          dist(-52, 92) < 14 ||
          dist(78, 96) < 16 ||
          dist(6, 76) < 6.5 ||
          dist(-24, 96) < 5.6 ||
          dist(20, 98) < 5.6 ||
          dist(44, 94) < 5.6
        )
      })
      expect(violations).toEqual([])
      // Peças de banca pertencem a banca existente e têm escala sã.
      const badPieces = layout.pieces.filter(
        (piece) =>
          piece.scale.some((s) => !(s > 0)) ||
          piece.alpha <= 0 ||
          piece.alpha > 1 ||
          (piece.role !== "poeira-rua" &&
            (piece.stall < 0 || piece.stall >= layout.stalls.length)),
      )
      expect(badPieces).toEqual([])
    }
  })

  it("escambo em espécie: medida e pesos presentes, sem moeda/vinho/carne/templo", () => {
    const layout = buildMarketLayout("alta")
    const roles = new Set(layout.pieces.map((piece) => piece.role))
    expect(roles.has("medida-peso")).toBe(true)
    expect(roles.has("toldo")).toBe(true)
    expect(roles.has("esteira")).toBe(true)
    expect(roles.has("monte-grao")).toBe(true)
    expect(roles.has("jarro-oleo")).toBe(true)
    expect(roles.has("pano-pendurado")).toBe(true)
    for (const role of roles) {
      expect(role).not.toMatch(/moeda|vinho|carne|templo|idolo|guarda/)
    }
    // Cada banca tem toldo, esteira e mercadoria do próprio ofício.
    for (let i = 0; i < layout.stalls.length; i++) {
      const mine = layout.pieces.filter((piece) => piece.stall === i)
      expect(mine.some((piece) => piece.role === "toldo")).toBe(true)
      expect(mine.some((piece) => piece.role === "esteira")).toBe(true)
      expect(mine.length).toBeGreaterThanOrEqual(12)
    }
  })

  it("montagem por ordem: fração de abertura mostra subconjunto crescente de bancas", () => {
    const layout = buildMarketLayout("alta")
    expect(openMarketStalls(layout, 0).size).toBe(0)
    expect(openMarketStalls(layout, 1).size).toBe(layout.stalls.length)
    const half = openMarketStalls(layout, 0.5)
    expect(half.size).toBe(layout.stalls.length / 2)
    // Quem montou na metade continua montado na abertura total.
    const full = openMarketStalls(layout, 1)
    for (const index of half) expect(full.has(index)).toBe(true)
    // Orçamento acompanha a montagem da manhã.
    const early = marketBudget("alta", { intensity: 1, hour: 7 })
    const peak = marketBudget("alta", { intensity: 1, hour: 9.75 })
    expect(early.stalls).toBeGreaterThan(0)
    expect(early.stalls).toBeLessThan(peak.stalls)
    expect(early.pieces).toBeLessThan(peak.pieces)
  })

  it("orçamento medido: teto de 4 draw calls, 3 no shadow pass, qualidade escala contagem", () => {
    const peak = marketBudget("alta", { intensity: 1, hour: 9.75 })
    expect(peak.stalls).toBe(MARKET_STALL_COUNTS.alta)
    expect(peak.drawCalls).toBe(4)
    expect(peak.shadowDrawCalls).toBe(3)
    expect(peak.byKind.solido).toBeGreaterThan(0)
    expect(peak.byKind.monte).toBeGreaterThan(0)
    expect(peak.byKind.jarro).toBeGreaterThan(0)
    expect(peak.byKind.tecido).toBeGreaterThan(MARKET_DUST_COUNTS.alta)
    expect(peak.triangles).toBeGreaterThan(0)
    expect(peak.triangles).toBeLessThan(20000)

    const low = marketBudget("baixa", { intensity: 1, hour: 9.75 })
    expect(low.stalls).toBe(MARKET_STALL_COUNTS.baixa)
    expect(low.drawCalls).toBeLessThanOrEqual(4)
    expect(low.pieces).toBeLessThan(peak.pieces)
    expect(low.triangles).toBeLessThan(peak.triangles)

    // Chuva forte: poeira some do orçamento, bancas continuam.
    const wet = marketBudget("alta", {
      intensity: 1,
      hour: 9.75,
      rainIntensity: 1,
    })
    expect(wet.stalls).toBe(peak.stalls)
    expect(wet.pieces).toBe(peak.pieces - MARKET_DUST_COUNTS.alta)
    expect(wet.drawCalls).toBeLessThanOrEqual(4)
  })
})
