import { describe, expect, it } from "vitest"
import { simulateBalance, STOCK_TARGET_FOOD_DAYS } from "./index"

// Simulações completas do arco, modo história (rodada 9): asserções
// que viviam em logistics/stock/year-inside, sem duplicar a simulação
// padrão de simulation.test.ts. Ver o cabeçalho de lá.

describe("simulação — história, sistemas decididos ligados", () => {
  it("vence com estoque acima da meta, carro e estações (rodadas 7–8)", () => {
    const report = simulateBalance(undefined, 60, "historia")
    expect(report.status).toBe("vitoria")
    expect(report.modulesDone).toBe(379)
    expect(report.groupsEmbarked).toBe(162)
    expect(report.offeredGroups).toBe(38)
    expect(report.foodDaysStored).toBeGreaterThanOrEqual(
      STOCK_TARGET_FOOD_DAYS,
    )
    expect(report.transportTier).toBe("carro_bois")
    expect(report.cartTrips).toBeGreaterThan(0)
    expect(report.seasonChanges).toBeGreaterThan(0)
  }, 120_000)
})

describe("simulação — história sem os sistemas decididos (rodada 7)", () => {
  it("desligado vence com teto em trenó/jumento e sem virada de estação", () => {
    const report = simulateBalance(undefined, 60, "historia", {
      seasonsEnabled: false,
      oxCartEnabled: false,
    })
    expect(report.status).toBe("vitoria")
    expect(report.modulesDone).toBe(379)
    expect(report.groupsEmbarked).toBe(162)
    expect(report.offeredGroups).toBe(38)
    expect(report.transportTier).toBe("treno_jumento")
    expect(report.cartTrips).toBe(0)
    expect(report.seasonChanges).toBe(0)
    expect(report.finalSeason).toBeNull()
  }, 120_000)
})
