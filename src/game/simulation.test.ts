import { describe, expect, it } from "vitest"
import {
  defaultCatalog,
  simulateBalance,
  STOCK_TARGET_FOOD_DAYS,
} from "./index"

// Simulações completas do arco, modo padrão (rodada 9).
//
// Antes eram 10 simulações completas espalhadas por 5 arquivos de
// teste, 8 duplicadas exatas (mesmo modo/sistemas) — a suíte da lane
// não fechava numa execução sob carga da onda. As asserções daqueles
// arquivos vivem aqui e em simulation-historia.test.ts, sem perda:
// cada combinação única roda uma vez por arquivo e simulateBalance
// memoiza repetições no mesmo processo.

describe("simulação de balanceamento — padrão, sistemas decididos ligados", () => {
  it("família constrói, embarca, estoca e vence pela aliança dentro do prazo", () => {
    const report = simulateBalance()
    console.log("balanceamento:", JSON.stringify(report, null, 2))
    // Rodada 2 (helpers): sem grind do jogador.
    expect(report.status).toBe("vitoria")
    expect(report.modulesDone).toBe(379)
    expect(report.groupsEmbarked).toBe(162)
    expect(report.elapsedSeconds).toBeLessThanOrEqual(report.deadlineSeconds)
    expect(report.marginSeconds).toBeGreaterThan(0)
    expect(report.playerTrips).toBe(0)
    expect(report.helperCollectionTrips).toBeGreaterThan(0)
    expect(report.helperDeliveryTrips).toBeGreaterThan(0)
    expect(report.treesFelled).toBeLessThanOrEqual(defaultCatalog.treeCount)
    // Rodada 3 (voyage): arco completo dentro do prazo da obra.
    expect(report.elapsedHours).toBeLessThan(24)
    expect(report.foodDaysStored).toBeGreaterThanOrEqual(370)
    expect(report.voyageDays).toBe(370)
    expect(report.offeredGroups).toBe(38)
    // Rodada 8 (stock): estoque acima da meta do ano.
    expect(report.foodDaysStored).toBeGreaterThanOrEqual(STOCK_TARGET_FOOD_DAYS)
    // Rodada 5 (year-inside): ano dentro do padrão.
    expect(report.insidePlayableDaysPlanned).toBe(20)
    expect(report.roundsCompleted).toBeGreaterThan(0)
    // Rodada 7 (logistics): estações + carro de bois decididos.
    expect(report.transportTier).toBe("carro_bois")
    expect(report.cartTrips).toBeGreaterThan(0)
    expect(report.seasonChanges).toBeGreaterThan(0)
  }, 120_000)

  it("história comprime o ano dentro frente ao padrão (rodada 5)", () => {
    const padrao = simulateBalance()
    const historia = simulateBalance(undefined, 60, "historia")
    expect(historia.status).toBe("vitoria")
    expect(historia.insidePlayableDaysPlanned).toBe(14)
    expect(historia.playableDaysCompleted).toBeLessThan(
      padrao.playableDaysCompleted,
    )
    expect(historia.voyageDays).toBe(370)
    expect(historia.offeredGroups).toBe(38)
    expect(historia.diseaseSignals).toBe(0)
    expect(historia.foodDaysStored).toBeGreaterThanOrEqual(
      STOCK_TARGET_FOOD_DAYS,
    )
  }, 120_000)
})

describe("simulação — padrão sem os sistemas decididos (rodada 7)", () => {
  it("desligado vence com teto em trenó/jumento e sem virada de estação", () => {
    const report = simulateBalance(undefined, 60, "padrao", {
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
