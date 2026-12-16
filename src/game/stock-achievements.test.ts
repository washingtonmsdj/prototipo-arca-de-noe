import { describe, expect, it } from "vitest"
import {
  ACHIEVEMENT_IDS,
  achievementUnlocks,
  advanceVoyage,
  beatOf,
  buildAltar,
  createGame,
  defaultCatalog,
  defaultConfig,
  deserializeGame,
  exitArk,
  GameError,
  objectiveSnapshot,
  respondToHelpOffer,
  sealArk,
  sealBlockers,
  setDoorOpen,
  serializeGame,
  statsSnapshot,
  stockSnapshot,
  tradeWithNeighbor,
  STOCK_TARGET_FOOD_DAYS,
  type GameState,
} from "./index"

function readyToSeal(foodDays = 380, difficulty: "historia" | "padrao" = "padrao"): GameState {
  const state = createGame(undefined, undefined, { difficulty })
  for (const m of defaultCatalog.modules) state.modules[m.id].done = true
  state.embarkedGroups = defaultCatalog.animalGroups.map((g) => g.id)
  state.foodDays = foodDays
  state.doorOpen = true
  state.elapsedSeconds = 3600
  return state
}

describe("beat 7 — estoque fechado no contrato (rodada 8)", () => {
  it("snapshot expõe alimento, tulhas, meta e bloqueios derivados", () => {
    const state = createGame()
    state.foodDays = 90
    const stock = stockSnapshot(state)!
    expect(stock.beat).toBe(7)
    expect(stock.minFoodDaysToSeal).toBe(defaultConfig.minFoodDaysToSeal)
    expect(stock.targetFoodDays).toBe(STOCK_TARGET_FOOD_DAYS)
    expect(stock.targetFoodDays).toBe(370)
    expect(stock.missingToSealDays).toBe(90)
    expect(stock.missingToTargetDays).toBe(280)
    expect(stock.fractionToSeal).toBeCloseTo(0.5)
    expect(stock.foodReadyToSeal).toBe(false)
    expect(stock.beatComplete).toBe(false)
    expect(stock.storage.total).toBeGreaterThan(0)
    expect(stock.storage.ready).toBe(false)
    expect(stock.carnivoreRationDaysEstimate).toBeCloseTo(13.5)
    expect(stock.readyToSeal).toBe(false)
    // Bloqueios na ordem da recusa: porta, animais, obra, alimento.
    expect(stock.sealBlockers.map((b) => b.code)).toEqual([
      "porta_nao_construida",
      "animais_fora",
      "obra_incompleta",
      "alimento_insuficiente",
    ])
    // Objetivo carrega o mesmo snapshot (HUD consome um contrato só).
    expect(objectiveSnapshot(state).stock).toEqual(stock)
  })

  it("beat 7 fecha com meta do ano + tulhas prontas; mínimo só libera selar", () => {
    const atMinimum = readyToSeal(defaultConfig.minFoodDaysToSeal)
    const min = stockSnapshot(atMinimum)!
    expect(min.foodReadyToSeal).toBe(true)
    expect(min.readyToSeal).toBe(true)
    expect(min.beatComplete).toBe(false) // 180 é metade do ano

    const full = readyToSeal(STOCK_TARGET_FOOD_DAYS)
    const stock = stockSnapshot(full)!
    expect(stock.storage.ready).toBe(true)
    expect(stock.beatComplete).toBe(true)
    expect(stock.sealBlockers).toEqual([])
    expect(beatOf(full)).toBe(9)
  })

  it("selagem subabastecida é recusada nos dois modos, com o bloqueio do contrato", () => {
    for (const difficulty of ["historia", "padrao"] as const) {
      const state = readyToSeal(defaultConfig.minFoodDaysToSeal - 1, difficulty)
      const blockers = sealBlockers(state, defaultCatalog)
      expect(blockers).toHaveLength(1)
      expect(blockers[0].code).toBe("alimento_insuficiente")
      expect(blockers[0].missing).toBe(1)
      let error: unknown
      try {
        sealArk(state)
      } catch (e) {
        error = e
      }
      expect(error).toBeInstanceOf(GameError)
      expect((error as GameError).code).toBe("alimento_insuficiente")
      expect((error as GameError).message).toBe(blockers[0].message)
      expect(state.voyage).toBeNull()
    }
  })

  it("na viagem o snapshot some (provisão é do HUD do ano dentro)", () => {
    const sealed = sealArk(readyToSeal()).state
    expect(stockSnapshot(sealed)).toBeNull()
    expect(objectiveSnapshot(sealed).stock).toBeNull()
  })
})

describe("conquistas pendentes emitidas pelo núcleo (rodada 8)", () => {
  it("emite 29 deriváveis; códice e arco ficam fora por desenho", () => {
    expect(ACHIEVEMENT_IDS).toHaveLength(29)
    expect(ACHIEVEMENT_IDS).not.toContain("codice_completo" as never)
    expect(achievementUnlocks(createGame())).toEqual([])
  })

  it("prólogo, chamado e obra derivam do estado", () => {
    const state = createGame()
    state.elapsedSeconds = 60
    expect(achievementUnlocks(state)).toEqual(["mundo_antes_das_aguas"])
    const first = defaultCatalog.modules[0]
    state.modules[first.id].delivered = { madeira: 1 }
    expect(achievementUnlocks(state)).toContain("o_chamado")
    expect(achievementUnlocks(state)).not.toContain("primeira_tabua")
    expect(statsSnapshot(state).pecas_colocadas).toBe(0)
    expect(beatOf(state)).toBe(2)

    const built = readyToSeal()
    const unlocks = achievementUnlocks(built)
    for (const id of [
      "primeira_tabua",
      "casco_e_compartimentos",
      "faixa_de_luz",
      "betume_dentro_e_fora",
      "estoque_para_um_ano",
      "arca_completa",
      "todos_os_grupos",
      "mil_e_oitenta",
    ] as const) {
      expect(unlocks).toContain(id)
    }
    // Ainda não selou: nada do ano dentro.
    expect(unlocks).not.toContain("oito_pessoas")
    expect(unlocks).not.toContain("quarenta_dias")
  })

  it("pavimento emite pelo piso pronto, não pela etapa agregada", () => {
    // Etapa 4 junta piso médio + superior: só o médio pronto já é o
    // pavimento intermediário, sem esperar o superior (e vice-versa).
    const state = createGame()
    const doneKind = (kind: string) => {
      for (const m of defaultCatalog.modules)
        if (m.kind === kind) state.modules[m.id].done = true
    }
    doneKind("floor_middle")
    expect(achievementUnlocks(state)).toContain("pavimento_intermediario")
    expect(achievementUnlocks(state)).not.toContain("pavimento_superior")
    expect(achievementUnlocks(state)).not.toContain("pavimento_inferior")
    expect(statsSnapshot(state).pavimentos_concluidos).toBe(1)
    // Quadros (mesma etapa 3 do piso inferior) não são pavimento.
    doneKind("structural_frame")
    expect(achievementUnlocks(state)).not.toContain("pavimento_inferior")
    expect(statsSnapshot(state).pavimentos_concluidos).toBe(1)
    doneKind("floor_lower")
    expect(achievementUnlocks(state)).toContain("pavimento_inferior")
    expect(statsSnapshot(state).pavimentos_concluidos).toBe(2)
    // Faixa de luz: piso superior pronto + cobertura começando.
    doneKind("floor_upper")
    expect(achievementUnlocks(state)).toContain("pavimento_superior")
    expect(achievementUnlocks(state)).not.toContain("faixa_de_luz")
    expect(statsSnapshot(state).pavimentos_concluidos).toBe(3)
    const roof = defaultCatalog.modules.find((m) => m.kind === "roof")!
    state.modules[roof.id].done = true
    expect(achievementUnlocks(state)).toContain("faixa_de_luz")
  })

  it("ano dentro e epílogo emitem pelos marcos, sem conquista do arco", () => {
    let state = sealArk(readyToSeal()).state
    let unlocks = achievementUnlocks(state)
    expect(unlocks).toContain("oito_pessoas")
    expect(unlocks).toContain("porta_fechada")
    expect(unlocks).not.toContain("quarenta_dias")

    state = advanceVoyage(state, 40, { care: true }).state
    expect(achievementUnlocks(state)).toContain("quarenta_dias")
    state = advanceVoyage(state, 60, { care: true }).state
    state = advanceVoyage(state, 50, { care: true }).state // dia 150
    expect(achievementUnlocks(state)).toContain("repouso_nos_montes")
    state = advanceVoyage(state, 60, { care: true }).state
    state = advanceVoyage(state, 13, { care: true }).state // dia 223
    expect(achievementUnlocks(state)).toContain("primeiros_cumes")
    state.voyage!.oliveLeaf = true
    expect(achievementUnlocks(state)).toContain("ramo_de_oliveira")
    state = advanceVoyage(state, 60, { care: true }).state
    state = advanceVoyage(state, 31, { care: true }).state // dia 314
    unlocks = achievementUnlocks(state)
    expect(unlocks).toContain("cobertura_removida")
    expect(unlocks).not.toContain("terra_seca")

    state = exitArk(state).state
    expect(achievementUnlocks(state)).toContain("terra_seca")
    state = buildAltar(state).state
    unlocks = achievementUnlocks(state)
    expect(unlocks).toContain("o_altar")
    // Todas as 29 deriváveis alcançadas no arco completo pré-aliança.
    expect(new Set(unlocks).size).toBe(29)
  })

  it("stats pendentes deriváveis entram; verbetes do códice seguem da UI", () => {
    const sealed = sealArk(readyToSeal()).state
    const stats = statsSnapshot(sealed)
    expect(stats.dias_dentro_da_arca).toBe(0)
    expect(stats.grupos_soltos).toBe(0)
    expect(stats.beats_concluidos).toBe(beatOf(sealed) - 1)
    expect(stats).not.toHaveProperty("verbetes_codice_lidos")

    const late = sealArk(readyToSeal()).state
    late.voyage!.day = 370
    const out = exitArk(late).state
    const outStats = statsSnapshot(out)
    expect(outStats.dias_dentro_da_arca).toBe(370)
    expect(outStats.grupos_soltos).toBe(162)
  })

  it("config atravessa o snapshot: prazo e mínimo do beat 9 são os dela", () => {
    const config = {
      ...defaultConfig,
      deadlineSeconds: 7200,
      minFoodDaysToSeal: 90,
    }
    const state = readyToSeal(90) // elapsedSeconds = 3600
    // Sem o prazo explícito, o restante sai da config — não do
    // padrão de 24 h embutido no snapshot.
    const snapshot = objectiveSnapshot(state, defaultCatalog, undefined, config)
    expect(snapshot.deadlineRemainingSeconds).toBe(3600)
    // Prazo explícito segue valendo (compatibilidade do contrato).
    expect(
      objectiveSnapshot(state, defaultCatalog, 10_000, config)
        .deadlineRemainingSeconds,
    ).toBe(6400)
    // Beat 9 (última chamada) usa o mínimo da config: 90 dias
    // fecham o beat com ela e não fecham com o padrão (180).
    expect(beatOf(state, defaultCatalog, config)).toBe(9)
    expect(beatOf(state)).toBe(8)
    expect(snapshot.audio.beat).toBe(9)
  })
})

// Simulação completa do arco: asserções consolidadas em
// simulation.test.ts / simulation-historia.test.ts (rodada 9,
// sem duplicar a simulação pesada em cada arquivo).

describe("beat alcançado não regride ao gastar alimento", () => {
  it("aceitar ajuda no mínimo de selagem mantém o beat 9 (diário/stat não voltam)", () => {
    const state = readyToSeal(defaultConfig.minFoodDaysToSeal)
    state.society.pendingHelpOffer = "ferreiro"
    expect(beatOf(state)).toBe(9)
    const next = respondToHelpOffer(state, true).state
    expect(next.foodDays).toBe(defaultConfig.minFoodDaysToSeal - 2)
    expect(beatOf(next)).toBe(9)
    expect(statsSnapshot(next).beats_concluidos).toBe(8)
  })

  it("trocar todo o alimento mantém o beat 7 do estoque", () => {
    const state = createGame()
    state.foodDays = 3
    expect(beatOf(state)).toBe(7)
    const next = tradeWithNeighbor(state, "agricultor-madeira").state
    expect(next.foodDays).toBe(0)
    expect(beatOf(next)).toBe(7)
  })

  it("maxBeat forjado no save sem gasto de alimento não abre beat", () => {
    const forged = createGame()
    forged.maxBeat = 9
    const loaded = deserializeGame(serializeGame(forged))
    expect(beatOf(loaded)).toBe(1)
  })

  it("estoque do ano alcançado não desabre ao gastar provisão", () => {
    const state = readyToSeal(STOCK_TARGET_FOOD_DAYS)
    state.society.pendingHelpOffer = "ferreiro"
    expect(achievementUnlocks(state)).toContain("estoque_para_um_ano")
    const next = respondToHelpOffer(state, true).state
    expect(next.foodDays).toBe(STOCK_TARGET_FOOD_DAYS - 2)
    expect(achievementUnlocks(next)).toContain("estoque_para_um_ano")
  })

  it("pico de provisão e porta aberta forjados no save não abrem conquista", () => {
    const forged = createGame()
    forged.maxFoodDays = STOCK_TARGET_FOOD_DAYS
    forged.doorOpened = true
    const loaded = deserializeGame(serializeGame(forged))
    expect(loaded.maxFoodDays).toBeUndefined()
    expect(loaded.doorOpened).toBeUndefined()
    expect(achievementUnlocks(loaded)).not.toContain("estoque_para_um_ano")
    expect(achievementUnlocks(loaded)).not.toContain("porta_aberta")

    // Pico que o relógio de reunião explica sobrevive à carga, mesmo
    // com a provisão vigente já abaixo da meta.
    const legit = createGame(undefined, undefined, { difficulty: "historia" })
    legit.elapsedSeconds = 8000
    legit.foodDays = STOCK_TARGET_FOOD_DAYS - 2
    legit.maxFoodDays = STOCK_TARGET_FOOD_DAYS
    const reloaded = deserializeGame(serializeGame(legit))
    expect(reloaded.maxFoodDays).toBe(STOCK_TARGET_FOOD_DAYS)
    expect(achievementUnlocks(reloaded)).toContain("estoque_para_um_ano")
  })

  it("porta já aberta não desabre ao fechar de novo antes de selar", () => {
    const state = createGame()
    state.modules["PORTA"].done = true
    const opened = setDoorOpen(state, true).state
    expect(achievementUnlocks(opened)).toContain("porta_aberta")
    const closed = setDoorOpen(opened, false).state
    expect(closed.doorOpen).toBe(false)
    expect(achievementUnlocks(closed)).toContain("porta_aberta")
  })

  it("dias de obra param no selamento; tempo de jogo segue na viagem", () => {
    const ready = readyToSeal()
    // Relógio alcançável p/ a carga aceitar a viagem (voyage.test.ts).
    ready.elapsedSeconds = 40_000
    ready.treesStanding = 36
    const sealed = sealArk(ready).state
    sealed.elapsedSeconds += 7200 // tick da cena dentro da arca
    const stats = statsSnapshot(sealed)
    expect(stats.dias_de_obra).toBe(11)
    expect(stats.tempo_de_jogo_min).toBe(786)
    // O registro sobrevive à carga; forjado acima do relógio, capa nele.
    const loaded = deserializeGame(serializeGame(sealed))
    expect(statsSnapshot(loaded).dias_de_obra).toBe(11)
    const forged = JSON.parse(serializeGame(sealed))
    forged.state.voyage.elapsedAtSeal = 999_999
    expect(
      statsSnapshot(deserializeGame(JSON.stringify(forged))).dias_de_obra,
    ).toBe(13)
  })
})
