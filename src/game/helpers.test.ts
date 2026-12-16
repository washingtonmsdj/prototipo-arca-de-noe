import { describe, expect, it } from "vitest"
import {
  assignHelperOrder,
  createGame,
  defaultConfig,
  deserializeGame,
  familyRoster,
  GameError,
  remainingNeed,
  serializeGame,
  tick,
  type GameCatalog,
  type GameContext,
} from "./index"

const miniCatalog: GameCatalog = {
  treeCount: 10,
  modules: [
    {
      id: "BERCO_00",
      stage: 1,
      kind: "temporary_support",
      requires: [],
      recipe: { madeira: 4 },
      workSeconds: 60,
    },
    {
      id: "BASE_00",
      stage: 2,
      kind: "hull_base",
      requires: ["BERCO_00"],
      recipe: { madeira: 10, betume: 2 },
      workSeconds: 120,
    },
  ],
  animalGroups: [],
}

const miniCtx: GameContext = {
  catalog: miniCatalog,
  config: { ...defaultConfig, deadlineSeconds: 100_000 },
}

describe("ajudantes da família", () => {
  it("elenco é a família de 8 pessoas: Noé jogador + 7 ajudantes ociosos", () => {
    const state = createGame()
    expect(familyRoster).toHaveLength(7)
    expect(state.helpers).toHaveLength(7)
    expect(state.helpers.every((h) => h.order === "ocioso")).toBe(true)
    expect(new Set(state.helpers.map((h) => h.id)).size).toBe(7)
  })

  it("ordem desconhecida é recusada e ordem nova não interrompe a tarefa", () => {
    let state = createGame(miniCatalog, miniCtx.config)
    expect(() => assignHelperOrder(state, "ninguem", "trabalhar", miniCtx)).toThrowError(
      GameError,
    )
    state = assignHelperOrder(state, "sem", "coletar_madeira", miniCtx).state
    state = tick(state, 60, miniCtx).state // sem está coletando
    const sem = state.helpers.find((h) => h.id === "sem")!
    expect(sem.phase).toBe("coletando")
    state = assignHelperOrder(state, "sem", "ocioso", miniCtx).state
    const after = state.helpers.find((h) => h.id === "sem")!
    expect(after.order).toBe("ocioso")
    expect(after.phase).toBe("coletando") // termina o ciclo atual
  })

  it("coletar madeira derruba, transporta e deposita no estoque sozinho", () => {
    let state = createGame(miniCatalog, miniCtx.config)
    state = assignHelperOrder(state, "jafe", "coletar_madeira", miniCtx).state
    // Coleta (180/1.1) + transporte (90/1.1) < 300s.
    const result = tick(state, 300, miniCtx)
    state = result.state
    expect(state.treesStanding).toBe(9)
    // Primeiras chuvas: madeira úmida pesa mais, ajudante carrega 15 de 16.
    expect(state.stockpile.madeira).toBe(defaultConfig.woodPerTree - 1)
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: "ajudante_depositou", helperId: "jafe" }),
    )
    // Necessidade total é 14 de madeira: já garantiu 16, não derruba outra.
    state = tick(state, 3600, miniCtx).state
    expect(state.treesStanding).toBe(9)
    expect(remainingNeed(state, miniCatalog, "madeira")).toBeLessThanOrEqual(0)
  })

  it("transportar entrega do estoque e trabalhar conclui o módulo", () => {
    let state = createGame(miniCatalog, miniCtx.config)
    state.stockpile.madeira = 20
    state = assignHelperOrder(state, "cam", "transportar", miniCtx).state
    state = assignHelperOrder(state, "sem", "trabalhar", miniCtx).state
    const result = tick(state, 600, miniCtx)
    state = result.state
    expect(state.modules.BERCO_00.done).toBe(true)
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: "ajudante_entregou", moduleId: "BERCO_00" }),
    )
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: "modulo_concluido", moduleId: "BERCO_00" }),
    )
  })

  it("determinístico: mesma sequência de ordens, mesmo estado final", () => {
    const run = () => {
      let state = createGame()
      state = assignHelperOrder(state, "sem", "coletar_madeira").state
      state = assignHelperOrder(state, "cam", "coletar_betume").state
      state = assignHelperOrder(state, "jafe", "transportar").state
      state = assignHelperOrder(state, "esposa", "trabalhar").state
      return serializeGame(tick(state, 7200).state)
    }
    expect(run()).toBe(run())
  })

  it("save preserva ordens/fases e save antigo sem ajudantes carrega", () => {
    let state = createGame(miniCatalog, miniCtx.config)
    state = assignHelperOrder(state, "sem", "coletar_madeira", miniCtx).state
    state = tick(state, 60, miniCtx).state
    expect(deserializeGame(serializeGame(state), miniCatalog)).toEqual(state)

    const envelope = JSON.parse(serializeGame(state))
    delete envelope.state.helpers
    delete envelope.state.pressureWarned
    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.helpers).toHaveLength(7)
    expect(loaded.helpers.every((h) => h.order === "ocioso")).toBe(true)
    expect(loaded.pressureWarned).toEqual([])
  })
})

describe("pressão do prazo", () => {
  it("avisa uma vez por fração do prazo e não repete", () => {
    const ctx: GameContext = {
      catalog: miniCatalog,
      config: { ...miniCtx.config, deadlineSeconds: 1000 },
    }
    let state = createGame(miniCatalog, ctx.config, { difficulty: "padrao" })
    const first = tick(state, 600, ctx)
    state = first.state
    expect(first.events).toEqual([
      { type: "pressao_prazo", fracaoDoPrazo: 0.5, restanteSegundos: 400 },
    ])
    const second = tick(state, 200, ctx)
    state = second.state
    expect(second.events.map((e) => e.type)).toEqual(["pressao_prazo"])
    const third = tick(state, 100, ctx)
    expect(third.events).toEqual([
      { type: "pressao_prazo", fracaoDoPrazo: 0.9, restanteSegundos: 100 },
    ])
    expect(tick(third.state, 50, ctx).events).toEqual([])
  })
})

// Simulação completa do arco: asserções consolidadas em
// simulation.test.ts / simulation-historia.test.ts (rodada 9,
// sem duplicar a simulação pesada em cada arquivo).
