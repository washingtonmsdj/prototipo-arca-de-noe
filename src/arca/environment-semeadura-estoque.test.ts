import { describe, expect, it } from "vitest"
import type { ValleySeason } from "./environment-config"
import { DECK_FLOOR_Y, VOYAGE_PHASES } from "./environment-interior-config"
import {
  buildSowingLayout,
  buildStockRationLayout,
  SOWING_DUST_COUNTS,
  SOWING_FIELD,
  SOWING_ROW_COUNTS,
  sowingActivityAt,
  sowingBudget,
  sowingRowDone,
  sowingState,
  STOCK_DUST_COUNTS,
  STOCK_STATIONS_PER_DECK,
  stockRationActivityAt,
  stockRationBudget,
  stockRationState,
  stockStationServed,
} from "./environment-semeadura-estoque-config"

const SEASONS: ValleySeason[] = [
  "neutra",
  "primeiras-chuvas",
  "inverno-chuvoso",
  "primavera",
  "verao-seco",
]

describe("vale em semeadura", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer estação/hora", () => {
    for (const season of SEASONS) {
      for (const hour of [0, 9, 13, 18, 22]) {
        const state = sowingState({ intensity: 0, season, hour })
        expect(state.fieldLevel).toBe(0)
        expect(state.activity).toBe(0)
        expect(state.dust).toBe(0)
        expect(state.soilMoisture).toBe(0)
        expect(state.sproutSway).toBe(0)
        const budget = sowingBudget("alta", { intensity: 0, season, hour })
        expect(budget.drawCalls).toBe(0)
        expect(budget.shadowDrawCalls).toBe(0)
        expect(budget.triangles).toBe(0)
        expect(budget.pieces).toBe(0)
        expect(budget.rows).toBe(0)
      }
    }
    expect(sowingBudget("alta").drawCalls).toBe(0)
    expect(sowingState().activity).toBe(0)
    expect(sowingState({ intensity: 5 }).intensity).toBe(1)
    expect(sowingState({ intensity: -2 }).activity).toBe(0)
  })

  it("estação manda: primeiras chuvas semeia, primavera e verão seco não desenham", () => {
    const sowing = sowingState({ intensity: 1, season: "primeiras-chuvas" })
    expect(sowing.fieldLevel).toBe(1)
    const winter = sowingState({ intensity: 1, season: "inverno-chuvoso" })
    expect(winter.fieldLevel).toBeGreaterThan(0)
    expect(winter.fieldLevel).toBeLessThan(sowing.fieldLevel)
    expect(winter.soilMoisture).toBeGreaterThan(sowing.soilMoisture)
    for (const season of ["primavera", "verao-seco"] as const) {
      expect(sowingState({ intensity: 1, season }).fieldLevel).toBe(0)
      expect(sowingBudget("alta", { intensity: 1, season }).pieces).toBe(0)
    }
    // Intensidade da estação 0 volta ao neutro declarado.
    expect(
      sowingState({ intensity: 1, season: "primavera", seasonIntensity: 0 })
        .fieldLevel,
    ).toBeGreaterThan(0)
  })

  it("garoa não para a semeadura; chuva forte para e apaga a poeira", () => {
    const dry = sowingState({ intensity: 1, hour: 9, rainIntensity: 0 })
    const drizzle = sowingState({ intensity: 1, hour: 9, rainIntensity: 0.3 })
    const storm = sowingState({ intensity: 1, hour: 9, rainIntensity: 1 })
    expect(drizzle.activity).toBeGreaterThan(dry.activity * 0.85)
    expect(storm.activity).toBeLessThan(dry.activity * 0.3)
    expect(storm.dust).toBe(0)
    expect(storm.soilMoisture).toBeGreaterThan(dry.soilMoisture)
    // Terra das primeiras chuvas é úmida: poeira sempre baixa.
    expect(dry.dust).toBeLessThan(0.4)
  })

  it("relógio do campo: manhã cheia, sesta curta, noite parada", () => {
    expect(sowingActivityAt(3)).toBe(0)
    expect(sowingActivityAt(9)).toBeCloseTo(1, 3)
    expect(sowingActivityAt(13)).toBeLessThan(1)
    expect(sowingActivityAt(13)).toBeGreaterThan(0.4)
    expect(sowingActivityAt(16)).toBeCloseTo(1, 3)
    expect(sowingActivityAt(21)).toBe(0)
  })

  it("layout determinístico dentro do talhão, fora de casco/eira/aldeia", () => {
    const a = buildSowingLayout("alta")
    expect(a).toEqual(buildSowingLayout("alta"))
    expect(buildSowingLayout("alta", 7)).not.toEqual(a)

    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildSowingLayout(quality)
      expect(layout.rows).toBe(SOWING_ROW_COUNTS[quality])
      const dust = layout.pieces.filter((p) => p.role === "poeira-terra")
      expect(dust).toHaveLength(SOWING_DUST_COUNTS[quality])
      const violations = layout.pieces.filter((piece) => {
        const [x, , z] = piece.position
        const inField =
          x >= SOWING_FIELD.minX - 3 &&
          x <= SOWING_FIELD.maxX + 9 &&
          z >= SOWING_FIELD.minZ - 2 &&
          z <= SOWING_FIELD.maxZ + 2
        return (
          !inField ||
          piece.scale.some((s) => !(s > 0)) ||
          piece.alpha <= 0 ||
          piece.alpha > 1 ||
          piece.threshold !== 0 ||
          (piece.group >= layout.rows && piece.group !== -1)
        )
      })
      expect(violations).toEqual([])
      // Cada fileira tem sulco antes, sulco/broto depois e cesto sempre.
      for (let row = 0; row < layout.rows; row++) {
        const mine = layout.pieces.filter((p) => p.group === row)
        expect(mine.some((p) => p.role === "sulco-aberto")).toBe(true)
        expect(mine.some((p) => p.role === "sulco-coberto")).toBe(true)
        expect(mine.some((p) => p.role === "broto")).toBe(true)
        expect(mine.some((p) => p.role === "cesto-sementes")).toBe(true)
      }
      // Arado de madeira presente, sem junta nem gente.
      expect(
        layout.pieces.filter((p) => p.role === "arado-madeira").length,
      ).toBeGreaterThanOrEqual(3)
    }
  })

  it("progresso troca sulco aberto por coberto com broto, fileira a fileira", () => {
    expect(sowingRowDone(0, 10, 0)).toBe(false)
    expect(sowingRowDone(0, 10, 0.5)).toBe(true)
    expect(sowingRowDone(9, 10, 0.5)).toBe(false)
    expect(sowingRowDone(9, 10, 1)).toBe(true)
    expect(sowingRowDone(0, 0, 1)).toBe(false)

    const start = sowingBudget("alta", { intensity: 1, sowingProgress: 0 })
    const done = sowingBudget("alta", { intensity: 1, sowingProgress: 1 })
    // Semeado tem brotos a mais que o campo só aberto.
    expect(done.pieces).toBeGreaterThan(start.pieces)
  })

  it("orçamento medido: máx. 4 draw calls, 3 no shadow pass, qualidade escala contagem", () => {
    const budgets = (["baixa", "media", "alta"] as const).map((quality) =>
      sowingBudget(quality, { intensity: 1, hour: 9, sowingProgress: 0.5 }),
    )
    for (const budget of budgets) {
      expect(budget.drawCalls).toBeLessThanOrEqual(4)
      expect(budget.shadowDrawCalls).toBeLessThanOrEqual(3)
      expect(budget.triangles).toBeGreaterThan(0)
      expect(budget.pieces).toBeGreaterThan(0)
    }
    expect(budgets[2].pieces).toBeGreaterThan(budgets[1].pieces)
    expect(budgets[1].pieces).toBeGreaterThan(budgets[0].pieces)
    expect(budgets[2].drawCalls).toBe(budgets[0].drawCalls)
  })
})

describe("interior em dia de estoque/ração", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer fase/hora", () => {
    for (const phase of VOYAGE_PHASES) {
      for (const hour of [0, 7.5, 12.5, 17.75, 22]) {
        const state = stockRationState({ intensity: 0, phase, hour })
        expect(state.activity).toBe(0)
        expect(state.dust).toBe(0)
        expect(state.stockRemaining).toBe(0)
        expect(state.servedFraction).toBe(0)
        const budget = stockRationBudget("alta", { intensity: 0, phase, hour })
        expect(budget.drawCalls).toBe(0)
        expect(budget.shadowDrawCalls).toBe(0)
        expect(budget.triangles).toBe(0)
        expect(budget.pieces).toBe(0)
        expect(budget.stations).toBe(0)
      }
    }
    expect(stockRationBudget("alta").drawCalls).toBe(0)
    expect(stockRationState().activity).toBe(0)
    expect(stockRationState({ intensity: 5 }).intensity).toBe(1)
  })

  it("relógio das rondas: picos no amanhecer e entardecer, preparo no meio-dia, noite vigília", () => {
    expect(stockRationActivityAt(3)).toBeLessThan(0.05)
    expect(stockRationActivityAt(7.5)).toBe(1)
    expect(stockRationActivityAt(12.5)).toBeGreaterThan(0.3)
    expect(stockRationActivityAt(12.5)).toBeLessThan(0.6)
    expect(stockRationActivityAt(17.75)).toBe(1)
    expect(stockRationActivityAt(22)).toBeLessThan(0.05)

    // Noite: estações montadas continuam, poeira some.
    const night = stockRationBudget("alta", { intensity: 1, hour: 22 })
    expect(night.state.dust).toBeLessThanOrEqual(0.01)
    expect(night.pieces).toBeGreaterThan(0)
    const dawn = stockRationBudget("alta", { intensity: 1, hour: 7.5 })
    expect(dawn.pieces).toBe(night.pieces + STOCK_DUST_COUNTS.alta)
  })

  it("nível do estoque: jarros de reserva somem um a um conforme cai", () => {
    const full = stockRationBudget("alta", { intensity: 1, stockLevel: 1 })
    const half = stockRationBudget("alta", { intensity: 1, stockLevel: 0.5 })
    const empty = stockRationBudget("alta", { intensity: 1, stockLevel: 0 })
    expect(full.pieces).toBeGreaterThan(half.pieces)
    expect(half.pieces).toBeGreaterThan(empty.pieces)
    // Estoque zerado não apaga as estações: cestos/esteiras ficam.
    expect(empty.pieces).toBeGreaterThan(0)
    expect(empty.drawCalls).toBeLessThanOrEqual(4)

    const layout = buildStockRationLayout("alta")
    const reserves = layout.pieces.filter(
      (p) => p.role === "jarro-selado-reserva" && p.kind === "jarro",
    )
    expect(reserves).toHaveLength(layout.stations)
    for (const piece of reserves) {
      expect(piece.threshold).toBeGreaterThan(0)
      expect(piece.threshold).toBeLessThan(1)
    }
  })

  it("layout determinístico: bordas do corredor, passagem central livre nos três pavimentos", () => {
    const a = buildStockRationLayout("alta")
    expect(a).toEqual(buildStockRationLayout("alta"))
    expect(buildStockRationLayout("alta", 7)).not.toEqual(a)

    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildStockRationLayout(quality)
      expect(layout.stations).toBe(STOCK_STATIONS_PER_DECK[quality] * 3)
      const dust = layout.pieces.filter((p) => p.role === "poeira-grao")
      expect(dust).toHaveLength(STOCK_DUST_COUNTS[quality])
      const violations = layout.pieces.filter((piece) => {
        const [, y, z] = piece.position
        const deck = DECK_FLOOR_Y.findIndex(
          (floorY) => y >= floorY - 0.01 && y <= floorY + 3.35,
        )
        return (
          Math.abs(z) < 2.6 ||
          Math.abs(z) > 4.45 ||
          deck < 0 ||
          piece.scale.some((s) => !(s > 0)) ||
          piece.alpha <= 0 ||
          piece.alpha > 1 ||
          (piece.role !== "poeira-grao" &&
            (piece.group < 0 || piece.group >= layout.stations))
        )
      })
      expect(violations).toEqual([])
      for (let station = 0; station < layout.stations; station++) {
        const mine = layout.pieces.filter((p) => p.group === station)
        expect(mine.some((p) => p.stage === "antes")).toBe(true)
        expect(mine.some((p) => p.stage === "depois")).toBe(true)
        expect(mine.some((p) => p.stage === "sempre")).toBe(true)
      }
    }
  })

  it("ração dos carnívoros abstrata: só cesto fechado selado no pavimento inferior", () => {
    const layout = buildStockRationLayout("alta")
    const sealed = layout.pieces.filter(
      (p) => p.role === "cesto-selado-abstrato",
    )
    const lids = layout.pieces.filter((p) => p.role === "tampa-cesto-selado")
    expect(sealed.length).toBe(STOCK_STATIONS_PER_DECK.alta)
    expect(lids).toHaveLength(sealed.length)
    for (const piece of [...sealed, ...lids]) {
      // Pavimento inferior apenas, sempre fechado, com limiar de estoque.
      expect(piece.position[1]).toBeLessThan(DECK_FLOOR_Y[1])
      expect(piece.stage).toBe("sempre")
      expect(piece.threshold).toBeGreaterThan(0)
    }
    // Nenhum monte de ração nas estações do cesto selado além da
    // classe do pavimento: conteúdo nunca é mostrado.
    const sealedGroups = new Set(sealed.map((p) => p.group))
    const exposed = layout.pieces.filter(
      (p) => sealedGroups.has(p.group) && p.role === "monte-racao",
    )
    expect(exposed.length).toBe(sealed.length)
    for (const piece of exposed) {
      expect(piece.position[1]).toBeLessThan(DECK_FLOOR_Y[1])
    }
  })

  it("progresso da ronda: servido cresce, poeira assenta, estação troca cheio por vazio", () => {
    expect(stockStationServed(0, 24, 0)).toBe(false)
    expect(stockStationServed(0, 24, 0.5)).toBe(true)
    expect(stockStationServed(23, 24, 0.5)).toBe(false)
    expect(stockStationServed(23, 24, 1)).toBe(true)
    expect(stockStationServed(0, 0, 1)).toBe(false)

    const start = stockRationState({ intensity: 1, rationProgress: 0 })
    const done = stockRationState({ intensity: 1, rationProgress: 1 })
    expect(start.servedFraction).toBe(0)
    expect(done.servedFraction).toBe(1)
    expect(done.dust).toBeLessThan(start.dust)

    const before = stockRationBudget("alta", {
      intensity: 1,
      rationProgress: 0,
    })
    const after = stockRationBudget("alta", {
      intensity: 1,
      rationProgress: 1,
    })
    // Antes tem cesto cheio + monte; depois só cesto vazio.
    expect(before.pieces).toBeGreaterThan(after.pieces)
  })

  it("orçamento medido: máx. 4 draw calls, 3 no shadow pass, qualidade escala contagem", () => {
    const budgets = (["baixa", "media", "alta"] as const).map((quality) =>
      stockRationBudget(quality, {
        intensity: 1,
        hour: 7.5,
        rationProgress: 0.5,
        stockLevel: 0.65,
      }),
    )
    for (const budget of budgets) {
      expect(budget.drawCalls).toBeLessThanOrEqual(4)
      expect(budget.shadowDrawCalls).toBeLessThanOrEqual(3)
      expect(budget.triangles).toBeGreaterThan(0)
      expect(budget.pieces).toBeGreaterThan(0)
    }
    expect(budgets[2].pieces).toBeGreaterThan(budgets[1].pieces)
    expect(budgets[1].pieces).toBeGreaterThan(budgets[0].pieces)
    expect(budgets[2].drawCalls).toBe(budgets[0].drawCalls)
  })
})
