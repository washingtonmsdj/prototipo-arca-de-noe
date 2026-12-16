import { describe, expect, it } from "vitest"
import type { ValleySeason } from "./environment-config"
import { DECK_FLOOR_Y, VOYAGE_PHASES } from "./environment-interior-config"
import {
  buildDeepCleaningLayout,
  buildHarvestLayout,
  CLEANING_DUST_COUNTS,
  CLEANING_STATIONS_PER_DECK,
  cleaningStationDone,
  deepCleaningActivityAt,
  deepCleaningBudget,
  deepCleaningState,
  HARVEST_DUST_COUNTS,
  HARVEST_FIELD,
  HARVEST_ROW_COUNTS,
  HARVEST_TUFTS_PER_ROW,
  harvestActivityAt,
  harvestBudget,
  harvestRowCut,
  harvestState,
} from "./environment-limpeza-colheita-config"

const SEASONS: ValleySeason[] = [
  "neutra",
  "primeiras-chuvas",
  "inverno-chuvoso",
  "primavera",
  "verao-seco",
]

describe("interior em dia de limpeza profunda das rondas", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer fase/hora", () => {
    for (const phase of VOYAGE_PHASES) {
      for (const hour of [0, 7, 12.5, 18, 22]) {
        const state = deepCleaningState({ intensity: 0, phase, hour })
        expect(state.activity).toBe(0)
        expect(state.dust).toBe(0)
        expect(state.freshAir).toBe(0)
        expect(state.odorRemaining).toBe(0)
        const budget = deepCleaningBudget("alta", { intensity: 0, phase, hour })
        expect(budget.drawCalls).toBe(0)
        expect(budget.shadowDrawCalls).toBe(0)
        expect(budget.triangles).toBe(0)
        expect(budget.pieces).toBe(0)
        expect(budget.stations).toBe(0)
      }
    }
    expect(deepCleaningBudget("alta").drawCalls).toBe(0)
    expect(deepCleaningState().activity).toBe(0)
    expect(deepCleaningState({ intensity: 5 }).intensity).toBe(1)
    expect(deepCleaningState({ intensity: -2 }).activity).toBe(0)
  })

  it("relógio da ronda: limpeza pesada no meio-dia, noite é vigília sem poeira", () => {
    expect(deepCleaningActivityAt(3)).toBe(0)
    expect(deepCleaningActivityAt(10)).toBeGreaterThan(0)
    expect(deepCleaningActivityAt(10)).toBeLessThan(1)
    expect(deepCleaningActivityAt(12.5)).toBe(1)
    expect(deepCleaningActivityAt(16.5)).toBeGreaterThan(0)
    expect(deepCleaningActivityAt(16.5)).toBeLessThan(1)
    expect(deepCleaningActivityAt(20)).toBe(0)

    // Noite: estações montadas continuam no orçamento, poeira some.
    const night = deepCleaningBudget("alta", { intensity: 1, hour: 22 })
    expect(night.state.dust).toBe(0)
    expect(night.pieces).toBeGreaterThan(0)
    const midday = deepCleaningBudget("alta", { intensity: 1, hour: 12.5 })
    expect(midday.pieces).toBe(night.pieces + CLEANING_DUST_COUNTS.alta)
  })

  it("progresso da ronda: ar renova, cheiro cai e poeira assenta ao terminar", () => {
    const start = deepCleaningState({ intensity: 1, cleaningProgress: 0 })
    const half = deepCleaningState({ intensity: 1, cleaningProgress: 0.5 })
    const done = deepCleaningState({ intensity: 1, cleaningProgress: 1 })
    expect(start.freshAir).toBe(0)
    expect(start.odorRemaining).toBe(1)
    expect(half.freshAir).toBeGreaterThan(start.freshAir)
    expect(done.freshAir).toBe(1)
    expect(done.odorRemaining).toBe(0)
    expect(done.dust).toBeLessThan(start.dust)
  })

  it("layout determinístico: estações nas bordas, passagem central livre nos três pavimentos", () => {
    const a = buildDeepCleaningLayout("alta")
    expect(a).toEqual(buildDeepCleaningLayout("alta"))
    expect(buildDeepCleaningLayout("alta", 7)).not.toEqual(a)

    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildDeepCleaningLayout(quality)
      expect(layout.stations).toBe(CLEANING_STATIONS_PER_DECK[quality] * 3)
      const dust = layout.pieces.filter((p) => p.role === "poeira-palha")
      expect(dust).toHaveLength(CLEANING_DUST_COUNTS[quality])
      const violations = layout.pieces.filter((piece) => {
        const [, y, z] = piece.position
        const deck = DECK_FLOOR_Y.findIndex(
          (floorY) => y >= floorY - 0.01 && y <= floorY + 3.35,
        )
        return (
          // Nada na passagem central nem dentro das baias.
          Math.abs(z) < 2.6 ||
          Math.abs(z) > 4.45 ||
          deck < 0 ||
          piece.scale.some((s) => !(s > 0)) ||
          piece.alpha <= 0 ||
          piece.alpha > 1 ||
          (piece.role !== "poeira-palha" &&
            (piece.group < 0 || piece.group >= layout.stations))
        )
      })
      expect(violations).toEqual([])
      // Cada estação tem antes, depois e sempre.
      for (let station = 0; station < layout.stations; station++) {
        const mine = layout.pieces.filter((p) => p.group === station)
        expect(mine.some((p) => p.stage === "antes")).toBe(true)
        expect(mine.some((p) => p.stage === "depois")).toBe(true)
        expect(mine.some((p) => p.stage === "sempre")).toBe(true)
      }
    }
  })

  it("props do documento: pá de madeira, cesto fechado, cama nova; nada anacrônico", () => {
    const layout = buildDeepCleaningLayout("alta")
    const roles = new Set(layout.pieces.map((p) => p.role))
    expect(roles.has("pa-madeira")).toBe(true)
    expect(roles.has("cesto-residuo")).toBe(true)
    expect(roles.has("monte-cama-nova")).toBe(true)
    expect(roles.has("esteira-arejando")).toBe(true)
    for (const role of roles) {
      expect(role).not.toMatch(/vassoura|detergente|desinfetante|plastico|metal/)
    }
  })

  it("antes/depois por progresso: subconjunto crescente de estações limpas", () => {
    const layout = buildDeepCleaningLayout("alta")
    const doneAt = (progress: number) =>
      Array.from({ length: layout.stations }, (_, i) => i).filter((i) =>
        cleaningStationDone(i, layout.stations, progress),
      )
    expect(doneAt(0)).toEqual([])
    expect(doneAt(1)).toHaveLength(layout.stations)
    const half = doneAt(0.5)
    expect(half.length).toBeGreaterThan(0)
    expect(half.length).toBeLessThan(layout.stations)
    for (const station of half) expect(doneAt(1)).toContain(station)

    // Orçamento troca substrato velho por cama nova sem explodir.
    const start = deepCleaningBudget("alta", {
      intensity: 1,
      cleaningProgress: 0,
    })
    const end = deepCleaningBudget("alta", {
      intensity: 1,
      cleaningProgress: 1,
    })
    expect(start.pieces).toBeGreaterThan(0)
    expect(end.pieces).toBeGreaterThan(0)
    expect(Math.abs(end.pieces - start.pieces)).toBeLessThan(
      layout.stations * 2,
    )
  })

  it("orçamento medido: teto de 4 draw calls, 3 no shadow pass, qualidade escala contagem", () => {
    const peak = deepCleaningBudget("alta", { intensity: 1 })
    expect(peak.stations).toBe(CLEANING_STATIONS_PER_DECK.alta * 3)
    expect(peak.drawCalls).toBe(4)
    expect(peak.shadowDrawCalls).toBe(3)
    expect(peak.triangles).toBeGreaterThan(0)
    expect(peak.triangles).toBeLessThan(20000)

    const low = deepCleaningBudget("baixa", { intensity: 1 })
    expect(low.drawCalls).toBeLessThanOrEqual(4)
    expect(low.pieces).toBeLessThan(peak.pieces)
    expect(low.triangles).toBeLessThan(peak.triangles)
  })
})

describe("vale em colheita", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer estação/hora/chuva", () => {
    for (const season of SEASONS) {
      for (const hour of [0, 7, 10, 13, 18, 22]) {
        for (const rainIntensity of [0, 1]) {
          const state = harvestState({
            intensity: 0,
            season,
            hour,
            rainIntensity,
          })
          expect(state.fieldLevel).toBe(0)
          expect(state.activity).toBe(0)
          expect(state.dust).toBe(0)
          expect(state.grainSway).toBe(0)
          const budget = harvestBudget("alta", {
            intensity: 0,
            season,
            hour,
            rainIntensity,
          })
          expect(budget.drawCalls).toBe(0)
          expect(budget.triangles).toBe(0)
          expect(budget.pieces).toBe(0)
          expect(budget.rows).toBe(0)
        }
      }
    }
    expect(harvestBudget("alta").drawCalls).toBe(0)
    expect(harvestState({ intensity: 5 }).intensity).toBe(1)
  })

  it("estação manda: primavera colhe, inverno não desenha, semeadura quase vazia", () => {
    const at = (season: ValleySeason) =>
      harvestState({ intensity: 1, season, hour: 10 })
    expect(at("primavera").fieldLevel).toBe(1)
    expect(at("inverno-chuvoso").fieldLevel).toBe(0)
    expect(at("primeiras-chuvas").fieldLevel).toBeLessThan(
      at("verao-seco").fieldLevel,
    )
    expect(at("verao-seco").fieldLevel).toBeLessThan(at("primavera").fieldLevel)

    const winter = harvestBudget("alta", {
      intensity: 1,
      season: "inverno-chuvoso",
      hour: 10,
    })
    expect(winter.drawCalls).toBe(0)
    expect(winter.pieces).toBe(0)

    // Intensidade de estação 0 volta ao neutro exato.
    const neutral = harvestState({
      intensity: 1,
      season: "primavera",
      seasonIntensity: 0,
      hour: 10,
    })
    const plain = harvestState({ intensity: 1, season: "neutra", hour: 10 })
    expect(neutral.fieldLevel).toBeCloseTo(plain.fieldLevel, 10)
    expect(neutral.activity).toBeCloseTo(plain.activity, 10)
  })

  it("relógio e chuva: sesta no calor, chuva para o trabalho e apaga a poeira", () => {
    const morning = harvestActivityAt(9.5)
    const siesta = harvestActivityAt(13)
    const afternoon = harvestActivityAt(16)
    expect(morning).toBeGreaterThan(0.9)
    expect(siesta).toBeLessThan(morning - 0.25)
    expect(afternoon).toBeGreaterThan(siesta)
    expect(harvestActivityAt(0)).toBe(0)

    const dry = harvestState({ intensity: 1, hour: 10, rainIntensity: 0 })
    const wet = harvestState({ intensity: 1, hour: 10, rainIntensity: 1 })
    expect(wet.fieldLevel).toBe(dry.fieldLevel)
    expect(wet.activity).toBeLessThan(dry.activity * 0.2)
    expect(dry.dust).toBeGreaterThan(0.5)
    expect(wet.dust).toBe(0)
    // Espiga balança mais com vento explícito do que na brisa mínima.
    const breeze = harvestState({ intensity: 1, hour: 10 })
    const gust = harvestState({ intensity: 1, hour: 10, windIntensity: 1 })
    expect(breeze.grainSway).toBeGreaterThan(0)
    expect(gust.grainSway).toBeGreaterThan(breeze.grainSway)
  })

  it("layout determinístico: campo a oeste da eira, fora de casco/rampa/eira/curral/casas/tendas", () => {
    const a = buildHarvestLayout("alta")
    expect(a).toEqual(buildHarvestLayout("alta"))
    expect(buildHarvestLayout("alta", 7)).not.toEqual(a)

    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildHarvestLayout(quality)
      expect(layout.rows).toBe(HARVEST_ROW_COUNTS[quality])
      const tufts = layout.pieces.filter((p) => p.role === "espiga-em-pe")
      expect(tufts).toHaveLength(
        HARVEST_ROW_COUNTS[quality] * HARVEST_TUFTS_PER_ROW[quality],
      )
      const dust = layout.pieces.filter((p) => p.role === "poeira-debulha")
      expect(dust).toHaveLength(HARVEST_DUST_COUNTS[quality])

      const violations = layout.pieces.filter((piece) => {
        const [x, , z] = piece.position
        const dist = (px: number, pz: number) => Math.hypot(x - px, z - pz)
        return (
          x < HARVEST_FIELD.minX - 6 ||
          x > HARVEST_FIELD.maxX + 8 ||
          z < HARVEST_FIELD.minZ - 2 ||
          z > HARVEST_FIELD.maxZ + 2 ||
          // Eira a leste, curral longe a leste, poço a leste,
          // tendas/casas ao sul e a sudeste do campo.
          dist(-52, 92) < 13 ||
          dist(78, 96) < 18 ||
          dist(6, 76) < 10 ||
          dist(-68, 96) < 6 ||
          dist(-100, 104) < 6 ||
          dist(-78, 112) < 7 ||
          piece.scale.some((s) => !(s > 0)) ||
          piece.alpha <= 0 ||
          piece.alpha > 1
        )
      })
      expect(violations).toEqual([])
      // Cada fileira tem espiga, restolho/feixe e cesto.
      for (let row = 0; row < layout.rows; row++) {
        const mine = layout.pieces.filter((p) => p.group === row)
        expect(mine.some((p) => p.role === "espiga-em-pe")).toBe(true)
        expect(mine.some((p) => p.role === "feixe-amarrado")).toBe(true)
        expect(mine.some((p) => p.role === "cesto-espigas")).toBe(true)
      }
    }
  })

  it("campo sem anacronismo: feixe, cesto e sombra de esteira; sem foice de ferro nem vinho", () => {
    const layout = buildHarvestLayout("alta")
    const roles = new Set(layout.pieces.map((p) => p.role))
    expect(roles.has("feixe-amarrado")).toBe(true)
    expect(roles.has("cesto-espigas")).toBe(true)
    expect(roles.has("sombra-esteira")).toBe(true)
    expect(roles.has("pedra-limite")).toBe(true)
    for (const role of roles) {
      expect(role).not.toMatch(/foice|ferro|vinho|carne|trator|carroca/)
    }
  })

  it("corte por fileira: progresso troca espiga em pé por restolho e feixe", () => {
    const layout = buildHarvestLayout("alta")
    const cutAt = (progress: number) =>
      Array.from({ length: layout.rows }, (_, i) => i).filter((i) =>
        harvestRowCut(i, layout.rows, progress),
      )
    expect(cutAt(0)).toEqual([])
    expect(cutAt(1)).toHaveLength(layout.rows)
    const half = cutAt(0.5)
    expect(half.length).toBe(layout.rows / 2)
    for (const row of half) expect(cutAt(1)).toContain(row)

    const start = harvestBudget("alta", { intensity: 1, harvestProgress: 0 })
    const end = harvestBudget("alta", { intensity: 1, harvestProgress: 1 })
    // Campo cortado tem menos peças que em pé (restolho é metade).
    expect(end.pieces).toBeLessThan(start.pieces)
    expect(end.byKind.tecido).toBeLessThan(start.byKind.tecido)
  })

  it("orçamento medido: teto de 4 draw calls, 3 no shadow pass, qualidade escala contagem", () => {
    const peak = harvestBudget("alta", { intensity: 1, hour: 10 })
    expect(peak.rows).toBe(HARVEST_ROW_COUNTS.alta)
    expect(peak.drawCalls).toBe(4)
    expect(peak.shadowDrawCalls).toBe(3)
    expect(peak.byKind.solido).toBeGreaterThan(0)
    expect(peak.byKind.monte).toBeGreaterThan(0)
    expect(peak.byKind.jarro).toBeGreaterThan(0)
    expect(peak.byKind.tecido).toBeGreaterThan(HARVEST_DUST_COUNTS.alta)
    expect(peak.triangles).toBeGreaterThan(0)
    expect(peak.triangles).toBeLessThan(20000)

    const low = harvestBudget("baixa", { intensity: 1, hour: 10 })
    expect(low.rows).toBe(HARVEST_ROW_COUNTS.baixa)
    expect(low.drawCalls).toBeLessThanOrEqual(4)
    expect(low.pieces).toBeLessThan(peak.pieces)
    expect(low.triangles).toBeLessThan(peak.triangles)

    // Chuva forte: poeira some do orçamento, campo continua.
    const wet = harvestBudget("alta", {
      intensity: 1,
      hour: 10,
      rainIntensity: 1,
    })
    expect(wet.pieces).toBe(peak.pieces - HARVEST_DUST_COUNTS.alta)
    expect(wet.drawCalls).toBeLessThanOrEqual(4)
  })
})
