import { describe, expect, it } from "vitest"
import {
  acquireOxCart,
  acquireSledDonkey,
  assignHelperOrder,
  availableTrades,
  createGame,
  defaultConfig,
  deserializeGame,
  GameError,
  harvestTree,
  logisticsSnapshot,
  objectiveSnapshot,
  seasonAt,
  seasonYearPhase,
  secondsUntilNextSeason,
  serializeGame,
  tick,
  tradeWithNeighbor,
  unstickOxCart,
  workOnModule,
  type GameCatalog,
  type GameContext,
} from "./index"

const miniCatalog: GameCatalog = {
  treeCount: 20,
  modules: [
    {
      id: "BERCO_00",
      stage: 1,
      kind: "temporary_support",
      requires: [],
      recipe: { madeira: 200, betume: 10 },
      workSeconds: 600,
    },
    {
      id: "BASE_00",
      stage: 2,
      kind: "hull_base",
      requires: [],
      recipe: { madeira: 10 },
      workSeconds: 120,
    },
  ],
  animalGroups: [],
}

const ctx: GameContext = {
  catalog: miniCatalog,
  config: { ...defaultConfig, deadlineSeconds: 1_000_000 },
}
const ctxOff: GameContext = {
  catalog: miniCatalog,
  config: { ...ctx.config, seasonsEnabled: false, oxCartEnabled: false },
}

describe("estações com efeito mecânico leve (DECISOES 6 aprovada)", () => {
  it("gira na ordem do ano do vale e desliga para neutro", () => {
    // Marco zero alinhado ao ambiente (valleySeasonAt): ano começa nas
    // primeiras chuvas, fronteiras em 0,18 / 0,45 / 0,68 do ciclo de 8h.
    expect(seasonAt(0, ctx.config)).toBe("primeiras_chuvas")
    expect(seasonAt(0.17 * 8 * 3600, ctx.config)).toBe("primeiras_chuvas")
    expect(seasonAt(0.18 * 8 * 3600, ctx.config)).toBe("inverno")
    expect(seasonAt(0.45 * 8 * 3600, ctx.config)).toBe("primavera")
    expect(seasonAt(0.68 * 8 * 3600, ctx.config)).toBe("verao")
    expect(seasonAt(8 * 3600, ctx.config)).toBe("primeiras_chuvas")
    expect(seasonAt(2 * 3600, ctxOff.config)).toBeNull()
    expect(logisticsSnapshot(createGame(miniCatalog), ctxOff.config).season).toBeNull()
  })

  it("virada de estação é evento uma vez; desligado não anuncia", () => {
    const state = createGame(miniCatalog, ctx.config)
    const crossed = tick(state, 0.18 * 8 * 3600 + 60, ctx)
    expect(crossed.events.filter((e) => e.type === "estacao_mudou")).toEqual([
      {
        type: "estacao_mudou",
        season: "inverno",
        previousSeason: "primeiras_chuvas",
      },
    ])
    expect(tick(crossed.state, 60, ctx).events).toEqual([])
    const off = tick(createGame(miniCatalog, ctxOff.config), 3 * 3600, ctxOff)
    expect(off.events.filter((e) => e.type === "estacao_mudou")).toEqual([])
  })

  it("cruzar a virada do ciclo não trava o relógio (regressão Agente 3)", () => {
    // A 60 s da virada do ciclo de 8h, o segmento até a fronteira
    // pousava dentro do epsilon de arredondamento da fase (1,0 sem
    // wrap) e o advanceTime segmentava em fatias de 0 s para sempre —
    // era o que travava o embarque em sequência dos 162 grupos.
    const state = createGame(miniCatalog, ctx.config)
    state.elapsedSeconds = 8 * 3600 - 60
    state.logistics.lastSeason = "verao"
    expect(seasonYearPhase(8 * 3600 - 0.00001, ctx.config)).toBe(0)
    expect(secondsUntilNextSeason(8 * 3600 - 60, ctx.config)).toBeGreaterThan(0)
    const crossed = tick(state, 420, ctx)
    expect(crossed.state.elapsedSeconds).toBeCloseTo(8 * 3600 + 360)
    expect(
      crossed.events.filter((e) => e.type === "estacao_mudou"),
    ).toEqual([
      {
        type: "estacao_mudou",
        season: "primeiras_chuvas",
        previousSeason: "verao",
      },
    ])
  })

  it("inverno rende sob cobertura, madeira úmida pesa, primavera encarece troca", () => {
    // Inverno (2h, fase 0,25): trabalhar rende 1.1x o tempo gasto.
    const winter = createGame(miniCatalog, ctx.config)
    winter.elapsedSeconds = 2 * 3600
    winter.logistics.lastSeason = "inverno"
    winter.modules.BERCO_00.delivered = { madeira: 200, betume: 10 }
    // Módulo com betume rende pela aplicação fria (0.95), não cobertura:
    // mesmo trabalho aplicado, mais tempo de jogo gasto.
    const pitchWork = workOnModule(winter, "BERCO_00", 60, ctx).state
    expect(pitchWork.modules.BERCO_00.workedSeconds).toBe(60)
    expect(pitchWork.elapsedSeconds).toBeCloseTo(2 * 3600 + 60 / 0.95)
    const winterWood = createGame(miniCatalog, ctx.config)
    winterWood.elapsedSeconds = 2 * 3600
    winterWood.logistics.lastSeason = "inverno"
    winterWood.modules.BASE_00.delivered = { madeira: 10 }
    const covered = workOnModule(winterWood, "BASE_00", 60, ctx).state
    expect(covered.modules.BASE_00.workedSeconds).toBe(60)
    expect(covered.elapsedSeconds).toBeCloseTo(2 * 3600 + 60 / 1.1)
    const neutral = workOnModule(
      (() => {
        const s = createGame(miniCatalog, ctxOff.config)
        s.elapsedSeconds = 2 * 3600
        s.modules.BASE_00.delivered = { madeira: 10 }
        return s
      })(),
      "BASE_00",
      60,
      ctxOff,
    ).state
    expect(neutral.modules.BASE_00.workedSeconds).toBe(60)

    // Primeiras chuvas (1h, fase 0,125): capacidade de madeira cai 5%.
    const wetCtx: GameContext = {
      catalog: miniCatalog,
      config: { ...ctx.config, carryCapacity: 10 },
    }
    const wet = createGame(miniCatalog, wetCtx.config)
    wet.elapsedSeconds = 1 * 3600
    wet.logistics.lastSeason = "primeiras_chuvas"
    expect(harvestTree(wet, wetCtx).state.carrying.madeira).toBe(9)

    // Primavera (4h, fase 0,5): aldeia na colheita, escambo entrega 25% a mais.
    const spring = createGame(miniCatalog, ctx.config)
    spring.elapsedSeconds = 4 * 3600
    spring.logistics.lastSeason = "primavera"
    spring.stockpile.madeira = 24
    expect(
      availableTrades(spring, ctx.config).find((o) => o.id === "ferreiro-betume")
        ?.give.amount,
    ).toBe(10)
    const traded = tradeWithNeighbor(spring, "ferreiro-betume", ctx).state
    expect(traded.stockpile).toEqual({ madeira: 14, betume: 6 })
  })
})

describe("carro de bois como salto logístico (DECISOES 7 aprovada)", () => {
  it("progressão ombro -> trenó/jumento -> carro, com custo e trava de meio de obra", () => {
    let state = createGame(miniCatalog, ctx.config)
    state.stockpile = { madeira: 200, betume: 20 }
    expect(() => acquireSledDonkey(state, ctx)).toThrowError(/meio da obra/)
    state.modules.BASE_00.done = true // 50% da obra mini
    expect(() => acquireOxCart(state, "construir", ctx)).toThrowError(
      /trenó e jumento/,
    )
    const sled = acquireSledDonkey(state, ctx)
    state = sled.state
    expect(state.logistics.transportTier).toBe("treno_jumento")
    expect(state.stockpile.madeira).toBe(200 - ctx.config.sledDonkeyCostWood)
    expect(sled.events).toContainEqual({
      type: "transporte_adquirido",
      tier: "treno_jumento",
      method: "construir",
    })

    // Desligado por config: teto fica no trenó (opção B).
    // Decisão 7 aprovada: desligar é só opção de balanceamento, sem
    // chamar a decisão de provisória na mensagem ao jogador.
    expect(() => acquireOxCart(state, "construir", ctxOff)).toThrowError(
      /^Carro de bois desligado nesta configuração\.$/,
    )

    const cart = acquireOxCart(state, "construir", ctx)
    state = cart.state
    expect(state.logistics.transportTier).toBe("carro_bois")
    expect(state.logistics.oxCartStatus).toBe("pronto")
    expect(logisticsSnapshot(state, ctx.config).capacity).toBe(
      ctx.config.oxCartCapacity,
    )
    expect(objectiveSnapshot(state, miniCatalog, 86400, ctx.config).logistics.transportTier).toBe(
      "carro_bois",
    )
  })

  it("carro também vem por troca em alimento, sem moeda", () => {
    let state = createGame(miniCatalog, ctx.config)
    state.modules.BASE_00.done = true
    state.stockpile.madeira = 100
    state = acquireSledDonkey(state, ctx).state
    state.foodDays = 20
    state = acquireOxCart(state, "troca", ctx).state
    expect(state.foodDays).toBe(20 - ctx.config.oxCartTradeFoodDays)
    expect(state.logistics.oxCartStatus).toBe("pronto")
  })

  it("um carro só: viagem 4x, outro ajudante de ombro, atola na lama do inverno", () => {
    let state = createGame(miniCatalog, ctx.config)
    state.elapsedSeconds = 2 * 3600 // inverno
    state.logistics = {
      transportTier: "carro_bois",
      oxCartStatus: "pronto",
      mudLoad: 4,
      cartTrips: 0,
      cartStuckCount: 0,
      lastSeason: "inverno",
      nextTripId: 1,
    }
    state.stockpile.madeira = 79
    state = assignHelperOrder(state, "esposa", "transportar", ctx).state
    state = assignHelperOrder(state, "sem", "transportar", ctx).state
    const result = tick(state, 600, ctx)
    state = result.state
    // Carro leva 64 numa viagem; ombro, 15 do que restou no estoque.
    expect(state.modules.BERCO_00.delivered.madeira).toBe(79)
    expect(state.logistics.cartTrips).toBe(1)
    // Lama 4 (antes) + 2 (inverno) = limiar: atola depois de entregar.
    expect(state.logistics.oxCartStatus).toBe("atolado")
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: "carro_atolado" }),
    )
    const freed = unstickOxCart(state, ctx)
    expect(freed.state.logistics.oxCartStatus).toBe("pronto")
    expect(freed.state.logistics.mudLoad).toBe(0)
    expect(freed.events).toContainEqual({ type: "carro_desatolado" })
    expect(() => unstickOxCart(freed.state, ctx)).toThrowError(GameError)
  })

  it("save antigo entra de ombro; save novo preserva carro atolado", () => {
    let state = createGame(miniCatalog, ctx.config)
    // Carro só existe depois da fração da obra que o destrava:
    // obra completa, como numa partida legítima com o carro.
    for (const def of miniCatalog.modules) {
      state.modules[def.id].done = true
      state.modules[def.id].workedSeconds = def.workSeconds
    }
    state.elapsedSeconds = 2.5 * 3600 // inverno
    state.treesStanding = 6 // floresta derrubada pagou a madeira
    state.logistics = {
      transportTier: "carro_bois",
      oxCartStatus: "atolado",
      // Lama no limiar: é assim que o carro atola (finishCartTrip).
      mudLoad: 6,
      cartTrips: 9,
      cartStuckCount: 1,
      nextTripId: 1,
      lastSeason: "inverno",
    }
    expect(deserializeGame(serializeGame(state), miniCatalog)).toEqual(state)

    const envelope = JSON.parse(serializeGame(state))
    delete envelope.state.logistics
    for (const helper of envelope.state.helpers) delete helper.transportTier
    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.logistics.transportTier).toBe("ombro")
    expect(loaded.logistics.oxCartStatus).toBe("indisponivel")
    expect(loaded.logistics.lastSeason).toBe("inverno")
    expect(loaded.helpers.every((h) => h.transportTier === null)).toBe(true)
  })
})

// Simulação completa do arco: asserções consolidadas em
// simulation.test.ts / simulation-historia.test.ts (rodada 9,
// sem duplicar a simulação pesada em cada arquivo).
