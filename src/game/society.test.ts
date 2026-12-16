import { describe, expect, it } from "vitest"
import {
  achievementUnlocks,
  advanceVoyage,
  assignHelperOrder,
  availableTrades,
  beatOf,
  codexUnlocks,
  createGame,
  defaultCatalog,
  deserializeGame,
  farewellTone,
  neighborStance,
  objectiveSnapshot,
  preachToNeighbors,
  respondToHelpOffer,
  sealArk,
  serializeGame,
  statsSnapshot,
  tick,
  tradeWithNeighbor,
  type GameCatalog,
  type GameState,
} from "./index"

describe("sociedade, pregação e troca (rodada 4)", () => {
  it("pregar custa tempo de obra, muda o tom e não converte ninguém", () => {
    let state = createGame()
    const before = state.elapsedSeconds
    const result = preachToNeighbors(state, "musico")
    state = result.state
    expect(state.elapsedSeconds).toBe(before + 1800)
    expect(result.events[0]).toMatchObject({ type: "vizinhos_advertidos" })
    expect(farewellTone(state)).toBe("indiferente")
    // Sem contador de conversão nem recrutamento no estado.
    expect(JSON.stringify(state.society)).not.toMatch(/convert|recrut/i)
    expect(state.helpers).toHaveLength(7)
    for (let i = 0; i < 4; i++) state = preachToNeighbors(state, "musico").state
    expect(neighborStance(state, "musico")).toBe("despedida_pesada")
    expect(() => preachToNeighbors(state, "rei")).toThrowError(/desconhecido/)
  })

  it("família segue trabalhando enquanto Noé prega", () => {
    let state = createGame()
    state = assignHelperOrder(state, "jafe", "coletar_madeira").state
    state = preachToNeighbors(state, "pastor").state
    expect(state.stockpile.madeira + state.helpers[3].carrying.madeira).toBeGreaterThan(0)
  })

  it("escambo simples sem moeda, com estoque limitado", () => {
    let state = createGame()
    state.stockpile.madeira = 24
    state = tradeWithNeighbor(state, "ferreiro-betume").state
    expect(state.stockpile).toEqual({ madeira: 16, betume: 6 })
    state = tradeWithNeighbor(state, "ferreiro-betume").state
    state = tradeWithNeighbor(state, "ferreiro-betume").state
    expect(() => tradeWithNeighbor(state, "ferreiro-betume")).toThrowError(/não tem mais/)
    expect(availableTrades(state).map((o) => o.id)).not.toContain("ferreiro-betume")
    const broke = createGame()
    expect(() => tradeWithNeighbor(broke, "ferreiro-betume")).toThrowError(/exige/)
  })

  it("carga do save: escambo só entra na fonte pela troca registrada", () => {
    // Sem troca nenhuma e sem a oferta de ajuda respondida,
    // estoque/alimento no teto do escambo mais a ajuda não
    // sobrevivem: nada fica na fonte.
    const crafted = JSON.parse(serializeGame(createGame()))
    crafted.state.stockpile = { madeira: 68, betume: 22 }
    crafted.state.foodDays = 8
    const loaded = deserializeGame(JSON.stringify(crafted))
    expect(loaded.stockpile).toEqual({ madeira: 0, betume: 0 })
    expect(loaded.foodDays).toBe(0)
    // Trocas registradas sem relógio de troca caem: contador
    // solto não inventa escambo nem mercadoria.
    crafted.state.society.neighbors.ferreiro.tradesDone = 3
    crafted.state.society.neighbors.agricultor.tradesDone = 2
    crafted.state.society.neighbors.pastor.tradesDone = 2
    const untimed = deserializeGame(JSON.stringify(crafted))
    expect(untimed.stockpile).toEqual({ madeira: 0, betume: 0 })
    expect(untimed.foodDays).toBe(0)
    // Com as trocas registradas no teto de cada vizinho e o
    // relógio que as pagou (7 × tradeSeconds) mais o de reunir
    // os 6 dias de alimento além do líquido do escambo
    // (6 × 20 × 0,95), o escambo fica pelo líquido: madeira 48
    // recebida menos 24 entregue ao ferreiro = 24 (o recebido
    // não conta sem o entregue), alimento 8; o betume 22 a
    // coleta dos ajudantes no mesmo relógio já pagava. A ajuda
    // ainda não, sem o evento.
    crafted.state.elapsedSeconds = 7 * 600 + 6 * 19
    crafted.state.society.neighbors.ferreiro.tradesDone = 3
    crafted.state.society.neighbors.agricultor.tradesDone = 2
    crafted.state.society.neighbors.pastor.tradesDone = 2
    const traded = deserializeGame(JSON.stringify(crafted))
    expect(traded.stockpile).toEqual({ madeira: 24, betume: 22 })
    expect(traded.foodDays).toBe(8)
    // Pregação e escambo dividem o relógio do jogador: com as
    // 7 trocas e a reunião do alimento gastando o relógio,
    // advertência registrada no mesmo relógio cai; com o tempo
    // dela a mais (1.800 s), fica — e as trocas continuam.
    crafted.state.society.neighbors.velho.warningsHeard = 1
    const doubleSpent = deserializeGame(JSON.stringify(crafted))
    expect(doubleSpent.society.neighbors.velho.warningsHeard).toBe(0)
    crafted.state.elapsedSeconds += 1800
    const preached = deserializeGame(JSON.stringify(crafted))
    expect(preached.society.neighbors.velho.warningsHeard).toBe(1)
    expect(preached.society.neighbors.ferreiro.tradesDone).toBe(3)
    crafted.state.elapsedSeconds -= 1800
    crafted.state.society.neighbors.velho.warningsHeard = 0
    // Oferta vista mas ainda pendente também não pagou a ajuda.
    crafted.state.society.eventsSeen = ["ajuda-por-um-dia"]
    crafted.state.society.pendingHelpOffer = "ferreiro"
    const pending = deserializeGame(JSON.stringify(crafted))
    expect(pending.stockpile).toEqual({ madeira: 24, betume: 22 })
    // Oferta "respondida" sem a obra ter cruzado os 55% que a
    // disparam: evento editado não paga a ajuda.
    crafted.state.society.pendingHelpOffer = null
    const early = deserializeGame(JSON.stringify(crafted))
    expect(early.stockpile).toEqual({ madeira: 24, betume: 22 })
    expect(early.foodDays).toBe(8)
    // Com o gatilho cruzado sem a ajuda, o ganho entra na fonte:
    // catálogo mínimo sem floresta, obra pronta, estoque só da
    // ajuda (20 madeira + 4 betume) permanece.
    const mini: GameCatalog = {
      treeCount: 0,
      animalGroups: [],
      modules: ["A", "B"].map((id) => ({
        id,
        stage: 1,
        kind: "temporary_support",
        requires: [],
        recipe: {},
        workSeconds: 0,
      })),
    }
    const helped = JSON.parse(serializeGame(createGame(mini)))
    // 38 s reuniram os 2 dias que pagaram a ajuda (custo dela);
    // sem esse relógio a fixture era fisicamente impossível.
    helped.state.elapsedSeconds = 38
    helped.state.modules.A.done = true
    helped.state.modules.B.done = true
    helped.state.stockpile = { madeira: 20, betume: 4 }
    helped.state.society.eventsSeen = ["ajuda-por-um-dia"]
    const legit = deserializeGame(JSON.stringify(helped), mini)
    expect(legit.stockpile).toEqual({ madeira: 20, betume: 4 })
    // Provisão no teto do relógio (2 dias em 38 s) mais o ganho
    // da ajuda contaria os dias do custo duas vezes: o ganho
    // não entra na fonte e a madeira da ajuda cai do estoque.
    helped.state.foodDays = 2
    const doubleCounted = deserializeGame(JSON.stringify(helped), mini)
    expect(doubleCounted.foodDays).toBe(2)
    expect(doubleCounted.stockpile.madeira).toBe(0)
    // Com o tempo de reunir o custo a mais, provisão e ajuda
    // ficam inteiras.
    helped.state.elapsedSeconds = 76
    const paid = deserializeGame(JSON.stringify(helped), mini)
    expect(paid.foodDays).toBe(2)
    expect(paid.stockpile).toEqual({ madeira: 20, betume: 4 })
    // Reunir os 2 dias que pagaram a ajuda ocupou as mãos do
    // jogador: em 38 s, o betume parado só fica com o que as
    // mãos restantes coletaram além do ganho (4) — os mesmos
    // segundos não reuniam alimento e coletavam betume. Com o
    // dobro do relógio, o estoque inteiro fica.
    helped.state.foodDays = 0
    helped.state.elapsedSeconds = 38
    helped.state.stockpile = { madeira: 20, betume: 10 }
    const gathered = deserializeGame(JSON.stringify(helped), mini)
    expect(gathered.stockpile.madeira).toBe(20)
    expect(gathered.stockpile.betume).toBeLessThan(9.1)
    helped.state.elapsedSeconds = 76
    const rested = deserializeGame(JSON.stringify(helped), mini)
    expect(rested.stockpile).toEqual({ madeira: 20, betume: 10 })
    helped.state.stockpile = { madeira: 20, betume: 4 }
    // Metade da obra (50% < 55%) ainda não dispara a oferta: a
    // madeira da ajuda cai (o betume as mãos coletaram no relógio).
    helped.state.modules.B.done = false
    const half = deserializeGame(JSON.stringify(helped), mini)
    expect(half.stockpile.madeira).toBe(0)
  })

  it("eventos da sociedade disparam por fração da obra, ajuda é temporária", () => {
    let state = createGame()
    const modules = defaultCatalog.modules
    modules.slice(0, Math.ceil(modules.length * 0.6)).forEach((m) => {
      state.modules[m.id].done = true
    })
    const result = tick(state, 60)
    state = result.state
    const society = result.events.filter((e) => e.type === "evento_sociedade")
    expect(society.map((e) => (e as { eventId: string }).eventId)).toEqual([
      "vizinhos-olham-a-obra",
      "dia-de-troca",
      "ajuda-por-um-dia",
    ])
    expect(state.society.pendingHelpOffer).toBe("ferreiro")
    expect(() => respondToHelpOffer(state, true)).toThrowError(/provisão/)
    state.foodDays = 5
    const helped = respondToHelpOffer(state, true)
    expect(helped.state.foodDays).toBe(3)
    expect(helped.state.stockpile.madeira).toBe(20)
    expect(helped.state.society.pendingHelpOffer).toBeNull()
    expect(() => respondToHelpOffer(helped.state, true)).toThrowError(/Nenhuma oferta/)
    // Não repete evento já visto.
    expect(tick(helped.state, 60).events.filter((e) => e.type === "evento_sociedade")).toEqual([])
  })
})

describe("modos de dificuldade (rodada 4)", () => {
  it("história é o padrão: prazo estourado não derrota", () => {
    const state = createGame()
    expect(state.difficulty).toBe("historia")
    const after = tick(state, 48 * 3600)
    expect(after.state.status).toBe("em_andamento")
    expect(objectiveSnapshot(after.state).deadlineRemainingSeconds).toBeNull()
  })

  it("padrão mantém derrota por prazo e por fome", () => {
    const state = createGame(undefined, undefined, { difficulty: "padrao" })
    expect(tick(state, 48 * 3600).state.status).toBe("derrota")
  })

  it("história sem morte de grupo: condição tem piso na viagem", () => {
    const state: GameState = createGame() // história
    for (const m of defaultCatalog.modules) state.modules[m.id].done = true
    state.embarkedGroups = defaultCatalog.animalGroups.map((g) => g.id)
    state.foodDays = 180
    state.doorOpen = true
    let voyage = sealArk(state).state
    for (let i = 0; i < 6; i++) voyage = advanceVoyage(voyage, 60).state
    expect(voyage.status).toBe("em_andamento")
    expect(voyage.voyage!.condition).toBeGreaterThanOrEqual(5)
    expect(voyage.embarkedGroups).toHaveLength(162)
  })

  it("save antigo carrega como padrão; save novo preserva modo e sociedade", () => {
    const old = JSON.parse(serializeGame(createGame()))
    delete old.state.difficulty
    delete old.state.society
    const loadedOld = deserializeGame(JSON.stringify(old))
    expect(loadedOld.difficulty).toBe("padrao")
    expect(Object.keys(loadedOld.society.neighbors)).toHaveLength(5)

    let state = createGame()
    state = preachToNeighbors(state, "velho").state
    const loaded = deserializeGame(serializeGame(state))
    expect(loaded.difficulty).toBe("historia")
    expect(loaded.society.neighbors.velho.warningsHeard).toBe(1)
    expect(loaded).toEqual(state)
  })
})

describe("contrato de integração (rodada 4)", () => {
  it("objetivo, beat, códice, conquistas e stats derivam do estado", () => {
    const fresh = createGame()
    expect(objectiveSnapshot(fresh).id).toBe("preparar-canteiro")
    expect(beatOf(fresh)).toBe(1)
    expect(codexUnlocks(fresh)).toContain("mundo-sociedade")
    expect(codexUnlocks(fresh)).not.toContain("alianca-arco")
    expect(achievementUnlocks(fresh)).toEqual([])

    const done: GameState = createGame()
    for (const m of defaultCatalog.modules) done.modules[m.id].done = true
    done.embarkedGroups = defaultCatalog.animalGroups.map((g) => g.id)
    done.foodDays = 380
    done.doorOpen = true
    const sealed = sealArk(done).state
    expect(beatOf(sealed)).toBe(11)
    expect(codexUnlocks(sealed)).toContain("animais-sete-pares")
    const achievements = achievementUnlocks(sealed)
    expect(achievements).toContain("arca_completa")
    expect(achievements).toContain("todos_os_grupos")
    expect(achievements).toContain("mil_e_oitenta")
    expect(achievements).toContain("porta_fechada")
    const stats = statsSnapshot(sealed)
    expect(stats.pecas_colocadas).toBe(379)
    expect(stats.animais_embarcados).toBe(1092)
    expect(stats.grupos_alojados).toBe(162)
  })
})
