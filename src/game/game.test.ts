import { describe, expect, it } from "vitest"
import {
  availableModules,
  canEmbark,
  collectPitch,
  createGame,
  defaultCatalog,
  defaultConfig,
  deliverMaterial,
  depositCarried,
  deserializeGame,
  embarkBlockers,
  embarkGroup,
  gatherFood,
  GameError,
  harvestTree,
  missingMaterials,
  moduleState,
  nextObjective,
  phaseOf,
  sealArk,
  serializeGame,
  setDoorOpen,
  stageProgress,
  tick,
  totalRecipeCost,
  workOnModule,
  type GameCatalog,
  type GameContext,
  type GameState,
} from "./index"

describe("catálogo derivado dos conceitos", () => {
  it("carrega os 379 módulos e os 162 grupos existentes", () => {
    expect(defaultCatalog.modules).toHaveLength(379)
    expect(defaultCatalog.animalGroups).toHaveLength(162)
    expect(
      defaultCatalog.animalGroups.reduce((sum, g) => sum + g.quantity, 0),
     ).toBe(1092)
    expect(new Set(defaultCatalog.modules.map((m) => m.id)).size).toBe(379)
  })

  it("toda dependência aponta para um módulo existente de etapa anterior ou igual", () => {
    const byId = new Map(defaultCatalog.modules.map((m) => [m.id, m]))
    for (const m of defaultCatalog.modules) {
      for (const req of m.requires) {
        expect(byId.has(req), `${m.id} requer ${req}`).toBe(true)
        expect(byId.get(req)!.stage).toBeLessThanOrEqual(m.stage)
      }
    }
  })

  it("a floresta do canteiro cobre o custo total de madeira das receitas", () => {
    const cost = totalRecipeCost(defaultCatalog)
    const available = defaultCatalog.treeCount * defaultConfig.woodPerTree
    expect(cost.madeira).toBeGreaterThan(0)
    expect(cost.betume).toBeGreaterThan(0)
    expect(available).toBeGreaterThan(cost.madeira)
  })

  it("no início só os berços da etapa 1 estão disponíveis", () => {
    const state = createGame()
    const available = availableModules(state, defaultCatalog)
    expect(available).toHaveLength(27)
    expect(available.every((m) => m.stage === 1)).toBe(true)
    expect(moduleState(state, defaultCatalog, "BASE_00")).toBe("bloqueado")
    expect(phaseOf(state, defaultCatalog)).toBe("preparacao")
    expect(nextObjective(state, defaultCatalog)).toContain("berços")
    expect(stageProgress(state, defaultCatalog, 6)).toEqual({
      done: 0,
      total: 129,
      fraction: 0,
    })
  })
})

// Catálogo mínimo para provar o loop fechado de ponta a ponta sem erguer
// os 379 módulos: berço -> base -> porta + recinto -> embarque -> selar.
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
    {
      id: "PORTA",
      stage: 5,
      kind: "access",
      requires: ["BASE_00"],
      recipe: { madeira: 6, betume: 1 },
      workSeconds: 120,
    },
    {
      id: "RECINTO_INF-BB-01",
      stage: 6,
      kind: "enclosure",
      requires: ["BASE_00"],
      recipe: { madeira: 3 },
      workSeconds: 60,
      animalKey: "elefantes",
    },
  ],
  animalGroups: [
    {
      id: "elefantes",
      name: "Elefantes",
      deck: 1,
      quantity: 2,
      animalClass: "casal",
      unitKind: "individuo",
      enclosureModuleId: "RECINTO_INF-BB-01",
    },
  ],
}

const miniCtx: GameContext = {
  catalog: miniCatalog,
  config: { ...defaultConfig, deadlineSeconds: 100_000 },
}

function stockUp(state: GameState, ctx: GameContext): GameState {
  let s = harvestTree(state, ctx).state
  s = depositCarried(s, ctx).state
  s = collectPitch(s, 5, ctx).state
  s = depositCarried(s, ctx).state
  return s
}

function build(state: GameState, moduleId: string, ctx: GameContext): GameState {
  const def = ctx.catalog.modules.find((m) => m.id === moduleId)!
  let s = state
  const missing = missingMaterials(s, def)
  if (missing.madeira > 0) {
    s = deliverMaterial(s, moduleId, "madeira", missing.madeira, ctx).state
  }
  if (missing.betume > 0) {
    s = deliverMaterial(s, moduleId, "betume", missing.betume, ctx).state
  }
  return workOnModule(s, moduleId, def.workSeconds, ctx).state
}

describe("loop fechado: coletar -> transportar -> erguer -> embarcar -> selar", () => {
  it("joga do canteiro vazio até a vitória", () => {
    let state = createGame(miniCatalog, miniCtx.config)
    expect(phaseOf(state, miniCatalog)).toBe("preparacao")

    // Coleta e transporte: árvore vira carga, carga vira estoque.
    state = harvestTree(state, miniCtx).state
    expect(state.carrying.madeira).toBe(miniCtx.config.woodPerTree)
    expect(state.treesStanding).toBe(9)
    state = depositCarried(state, miniCtx).state
    expect(state.stockpile.madeira).toBe(miniCtx.config.woodPerTree)
    expect(state.carrying.madeira).toBe(0)

    // Dependência manda: base bloqueada antes do berço.
    expect(() => build(state, "BASE_00", miniCtx)).toThrowError(GameError)
    state = build(state, "BERCO_00", miniCtx)
    expect(moduleState(state, miniCatalog, "BERCO_00")).toBe("concluido")
    expect(moduleState(state, miniCatalog, "BASE_00")).toBe("disponivel")

    // Sem betume entregue, o trabalho não avança.
    state = deliverMaterial(state, "BASE_00", "madeira", 10, miniCtx).state
    expect(moduleState(state, miniCatalog, "BASE_00")).toBe("em_construcao")
    expect(() => workOnModule(state, "BASE_00", 120, miniCtx)).toThrowError(
      /betume/,
    )
    state = collectPitch(state, 5, miniCtx).state
    state = depositCarried(state, miniCtx).state
    state = build(state, "BASE_00", miniCtx)

    // Embarque bloqueado até recinto + porta existirem e a porta abrir.
    expect(canEmbark(state, miniCatalog, "elefantes")).toBe(false)
    expect(embarkBlockers(state, miniCatalog, "elefantes").join(" ")).toContain(
      "porta",
    )
    expect(() => sealArk(state, miniCtx)).toThrowError(GameError)

    state = stockUp(state, miniCtx)
    state = build(state, "PORTA", miniCtx)
    state = build(state, "RECINTO_INF-BB-01", miniCtx)
    expect(phaseOf(state, miniCatalog)).toBe("embarque")
    expect(canEmbark(state, miniCatalog, "elefantes")).toBe(false) // porta fechada

    state = setDoorOpen(state, true, miniCtx).state
    const embarked = embarkGroup(state, "elefantes", miniCtx)
    state = embarked.state
    expect(embarked.events[0]).toMatchObject({
      type: "grupo_embarcado",
      restantes: 0,
    })
    // Objetivo não atribui a porta ao jogador: quem fecha é Deus
    // (Gn 7:16); ao jogador cabe provisão e entrar.
    expect(nextObjective(state, miniCatalog)).toContain("entrar na arca")
    expect(nextObjective(state, miniCatalog)).not.toContain("fechar a porta")

    // Sem alimento armazenado (Gn 6:21), selar é recusado.
    expect(() => sealArk(state, miniCtx)).toThrowError(/Alimento/)
    for (let i = 0; i < 7; i++) state = gatherFood(state, 30, miniCtx).state

    const sealed = sealArk(state, miniCtx)
    // Selar inicia a viagem do dilúvio; vitória é a aliança (voyage.test).
    expect(sealed.state.status).toBe("em_andamento")
    expect(sealed.state.doorOpen).toBe(false)
    expect(sealed.state.voyage?.day).toBe(0)
    expect(phaseOf(sealed.state, miniCatalog)).toBe("viagem")
    expect(sealed.events.map((e) => e.type)).toEqual([
      "porta_fechada",
      "viagem_iniciada",
    ])

    // Na viagem, ações de obra são recusadas pelo prazo/estado da cena:
    // coletar alimento depois de selar não é possível.
    expect(() => gatherFood(sealed.state, 30, miniCtx)).toThrowError(GameError)
  })

  it("respeita capacidade de carga e estoque", () => {
    const ctx: GameContext = {
      catalog: miniCatalog,
      config: { ...miniCtx.config, carryCapacity: 10, woodPerTree: 16 },
    }
    let state = createGame(miniCatalog, ctx.config)
    state = harvestTree(state, ctx).state
    expect(state.carrying.madeira).toBe(9) // capacidade 10, madeira úmida das primeiras chuvas: -5%
    expect(() => harvestTree(state, ctx)).toThrowError(/Carga cheia/)
    expect(() =>
      deliverMaterial(state, "BERCO_00", "madeira", 4, ctx),
    ).toThrowError(/estoque/i)
  })

  it("prazo esgotado é derrota, inclusive no meio de uma ação", () => {
    const ctx: GameContext = {
      catalog: miniCatalog,
      config: { ...miniCtx.config, deadlineSeconds: 100 },
    }
    const state = createGame(miniCatalog, ctx.config, { difficulty: "padrao" })
    const after = tick(state, 101, ctx)
    expect(after.state.status).toBe("derrota")
    expect(after.events).toEqual([{ type: "derrota", motivo: "prazo_esgotado" }])
    expect(phaseOf(after.state, miniCatalog)).toBe("prazo_esgotado")

    const during = harvestTree(state, ctx) // derrubar leva 180s > prazo
    expect(during.state.status).toBe("derrota")
  })

  it("ações não mutam o estado recebido", () => {
    const state = createGame(miniCatalog, miniCtx.config)
    const snapshot = serializeGame(state)
    harvestTree(state, miniCtx)
    tick(state, 10, miniCtx)
    expect(serializeGame(state)).toBe(snapshot)
  })
})

describe("embarque no catálogo real", () => {
  it("elefantes exigem o recinto próprio, a porta e a porta aberta", () => {
    const state = createGame()
    const blockers = embarkBlockers(state, defaultCatalog, "elefantes")
    expect(blockers.join(" ")).toContain("porta ainda não construída")
    expect(blockers.join(" ")).toContain("RECINTO_INF-BB-01")
  })

  it("grupo de pavimento superior exige as duas rampas", () => {
    const upper = defaultCatalog.animalGroups.find((g) => g.deck === 3)!
    const blockers = embarkBlockers(createGame(), defaultCatalog, upper.id)
    expect(blockers.join(" ")).toContain("rampa inferior")
    expect(blockers.join(" ")).toContain("rampa intermediário")
  })
})

describe("save serializável", () => {
  it("round-trip preserva progresso, estoque e embarques", () => {
    let state = createGame(miniCatalog, miniCtx.config)
    state = stockUp(state, miniCtx)
    state = build(state, "BERCO_00", miniCtx)
    state = deliverMaterial(state, "BASE_00", "madeira", 4, miniCtx).state

    const loaded = deserializeGame(serializeGame(state), miniCatalog)
    expect(loaded).toEqual(state)
  })

  it("recusa save corrompido ou de outro jogo", () => {
    expect(() => deserializeGame("não é json", miniCatalog)).toThrowError(
      /Save inválido/,
    )
    expect(() =>
      deserializeGame(JSON.stringify({ game: "outro", saveVersion: 1 }), miniCatalog),
    ).toThrowError(/Save inválido/)
  })

  it("descarta IDs desconhecidos e completa módulos novos zerados", () => {
    let state = createGame(miniCatalog, miniCtx.config)
    state = stockUp(state, miniCtx)
    const envelope = JSON.parse(serializeGame(state))
    envelope.state.modules.MODULO_REMOVIDO = {
      delivered: {},
      workedSeconds: 0,
      done: true,
    }
    envelope.state.embarkedGroups = ["grupo-removido"]
    delete envelope.state.modules.PORTA

    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.modules.MODULO_REMOVIDO).toBeUndefined()
    expect(loaded.embarkedGroups).toEqual([])
    expect(loaded.modules.PORTA).toEqual({
      delivered: {},
      workedSeconds: 0,
      done: false,
    })
  })

  it("obra sem pré-requisito ou sem receita não sobrevive à carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    envelope.state.elapsedSeconds = 3600 // relógio que pagou o trabalho
    envelope.state.treesStanding = 8 // floresta derrubada pagou a madeira
    const mods = envelope.state.modules
    mods.BERCO_00 = { delivered: {}, workedSeconds: 60, done: true }
    // Trabalho sem a receita completa: zera o trabalho, mantém entrega.
    mods.BASE_00 = { delivered: { madeira: 10 }, workedSeconds: 50, done: false }
    // Porta/recinto concluídos sem a base: caem inteiros.
    mods.PORTA = { delivered: {}, workedSeconds: 120, done: true }
    mods["RECINTO_INF-BB-01"] = {
      delivered: { madeira: 3 },
      workedSeconds: 60,
      done: false,
    }
    envelope.state.doorOpen = true
    envelope.state.embarkedGroups = ["elefantes"]

    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.modules.BERCO_00.done).toBe(true)
    expect(loaded.modules.BASE_00).toEqual({
      delivered: { madeira: 10 },
      workedSeconds: 0,
      done: false,
    })
    expect(loaded.modules.PORTA.done).toBe(false)
    expect(loaded.modules["RECINTO_INF-BB-01"]).toEqual({
      delivered: {},
      workedSeconds: 0,
      done: false,
    })
    expect(loaded.doorOpen).toBe(false)
    expect(loaded.embarkedGroups).toEqual([])

    // Receita completa + trabalho completo conclui, como no núcleo,
    // e a porta dependente dela permanece.
    mods.BASE_00 = {
      delivered: { madeira: 10, betume: 2 },
      workedSeconds: 120,
      done: false,
    }
    const legit = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legit.modules.BASE_00.done).toBe(true)
    expect(legit.modules.PORTA.done).toBe(true)
    expect(legit.doorOpen).toBe(true)
  })

  it("sociedade sem fração da obra não sobrevive à carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    envelope.state.elapsedSeconds = 3600 // relógio que pagou o trabalho
    // Floresta derrubada pagou a madeira da obra e a entregue no
    // escambo (líquido: 3 árvores = 48 para 23 da obra + 24 do ferreiro).
    envelope.state.treesStanding = 7
    // Oferta/eventos antes da obra e trocas acima do estoque: caem.
    envelope.state.society.eventsSeen = [
      "ajuda-por-um-dia",
      "ajuda-por-um-dia",
      "evento-inventado",
    ]
    envelope.state.society.pendingHelpOffer = "ferreiro"
    envelope.state.society.neighbors.ferreiro.tradesDone = 99
    envelope.state.society.neighbors.pastor.tradesDone = 99

    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.society.eventsSeen).toEqual([])
    expect(loaded.society.pendingHelpOffer).toBeNull()
    expect(loaded.society.neighbors.ferreiro.tradesDone).toBe(3)
    expect(loaded.society.neighbors.pastor.tradesDone).toBe(2)

    // Obra completa: evento visto e oferta do vizinho dela ficam.
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = true
    const legit = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legit.society.eventsSeen).toEqual(["ajuda-por-um-dia"])
    expect(legit.society.pendingHelpOffer).toBe("ferreiro")
  })

  it("árvore reservada por coletor não volta a ficar de pé na carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    // Floresta cheia (10) com dois coletores de madeira em curso:
    // cada um já reservou a sua árvore (startTask), então só 8
    // seguem de pé — sem isso a madeira da tarefa duplicaria.
    for (const helper of envelope.state.helpers.slice(0, 2)) {
      helper.phase = "coletando"
      helper.pendingResource = "madeira"
      helper.pendingAmount = 4
      helper.taskSecondsRemaining = 60
    }
    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.treesStanding).toBe(8)
    expect(loaded.helpers.slice(0, 2).every((h) => h.phase === "coletando")).toBe(true)

    // Reserva legítima já descontada permanece igual.
    envelope.state.treesStanding = 8
    expect(deserializeGame(JSON.stringify(envelope), miniCatalog).treesStanding).toBe(8)

    // Madeira pendente já saiu da fonte: 2 árvores derrubadas
    // (32) com 8 pendentes nos coletores não sustentam estoque
    // de 32 — a mesma árvore contaria duas vezes ao depositar.
    // Tarefa com tempo restante zero também não termina no
    // primeiro tick: volta à duração cheia da coleta.
    envelope.state.stockpile.madeira = 32
    envelope.state.helpers[0].taskSecondsRemaining = 0
    const duplicated = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(duplicated.stockpile.madeira).toBe(24)
    expect(duplicated.helpers[0].phase).toBe("coletando")
    expect(duplicated.helpers[0].taskSecondsRemaining).toBeGreaterThan(60)

    // Estoque legítimo ao lado da pendente permanece igual.
    envelope.state.stockpile.madeira = 24
    envelope.state.helpers[0].taskSecondsRemaining = 60
    const legitStock = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legitStock.stockpile.madeira).toBe(24)
    expect(legitStock.helpers[0].taskSecondsRemaining).toBe(60)

    // Sete árvores caídas no instante zero sem coletor em curso
    // não existem: ajudante ocioso não reserva árvore (startTask),
    // e a madeira delas não entra na fonte do estoque.
    const invented = JSON.parse(
      serializeGame(createGame(miniCatalog, miniCtx.config)),
    )
    invented.state.treesStanding = 3
    invented.state.stockpile.madeira = 112
    const sane = deserializeGame(JSON.stringify(invented), miniCatalog)
    expect(sane.treesStanding).toBe(10)
    expect(sane.stockpile.madeira).toBe(0)

    // Com o relógio que pagou a derrubada, floresta e estoque ficam.
    invented.state.elapsedSeconds = 3600
    invented.state.treesStanding = 8
    invented.state.stockpile.madeira = 32
    const paid = deserializeGame(JSON.stringify(invented), miniCatalog)
    expect(paid.treesStanding).toBe(8)
    expect(paid.stockpile.madeira).toBe(32)
  })

  it("mão do jogador ocupada conduzindo não coleta betume ao mesmo tempo", () => {
    const envelope = JSON.parse(
      serializeGame(createGame(miniCatalog, miniCtx.config)),
    )
    // 60 s do relógio gastos conduzindo os elefantes (2 × 30 s):
    // só os ajudantes coletaram betume nesse tempo — teto da
    // fonte abaixo de 8, não os 9 que a mão do jogador somaria.
    // (115 s no total: a obra pronta e a floresta também saíram
    // das mesmas mãos, na régua conjunta abaixo.)
    envelope.state.elapsedSeconds = 115
    envelope.state.treesStanding = 8 // madeira da obra
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = true
    envelope.state.embarkedGroups = ["elefantes"]
    envelope.state.stockpile.betume = 9
    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.embarkedGroups).toEqual(["elefantes"])
    expect(loaded.stockpile.betume).toBeLessThan(8)

    // Com mais relógio livre para as mãos (floresta, obra pronta
    // e os 12 de betume coletados pagos), o estoque fica inteiro.
    envelope.state.elapsedSeconds = 180
    const legit = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legit.stockpile.betume).toBe(9)

    // Reunir alimento também ocupa o jogador (gatherFood): 60 s
    // reunindo os 3,15 dias não coletam betume ao mesmo tempo —
    // teto da fonte abaixo de 7, não os 7 que a mão somaria.
    envelope.state.elapsedSeconds = 60
    envelope.state.embarkedGroups = []
    envelope.state.foodDays = 3.15
    envelope.state.stockpile.betume = 7
    const gathering = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(gathering.foodDays).toBeCloseTo(3.15)
    expect(gathering.stockpile.betume).toBeLessThan(7)

    // Com relógio livre para as mãos pagarem floresta, obra
    // pronta e os 10 de betume coletados, o estoque fica inteiro.
    envelope.state.elapsedSeconds = 180
    const legitFood = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legitFood.stockpile.betume).toBe(7)
  })

  it("derrubar, coletar betume e trabalhar disputam as mesmas mãos", () => {
    const envelope = JSON.parse(
      serializeGame(createGame(miniCatalog, miniCtx.config)),
    )
    // 60 s de relógio = 466,2 s de mãos (jogador + 7 ajudantes).
    // Duas árvores derrubadas custam 324 s de mãos e 9 de betume
    // custam 459 s: cada um cabe sozinho, os dois juntos não —
    // o estoque de betume capa no que sobrou da floresta (< 3).
    envelope.state.elapsedSeconds = 60
    envelope.state.treesStanding = 8
    envelope.state.stockpile.betume = 9
    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.treesStanding).toBe(8)
    expect(loaded.stockpile.betume).toBeLessThan(3)

    // Com outro minuto de relógio, floresta e estoque ficam.
    envelope.state.elapsedSeconds = 120
    const legit = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legit.stockpile.betume).toBe(9)

    // Obra inteira pronta nos mesmos 60 s também não cabe:
    // floresta (324) + betume gasto (3 × 51) já passam das mãos,
    // então a base (e quem depende dela) cai na carga.
    envelope.state.elapsedSeconds = 60
    envelope.state.stockpile.betume = 0
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = true
    const invented = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(invented.modules["BASE_00"].done).toBe(false)

    // Com outro minuto, a obra inteira fica de pé.
    envelope.state.elapsedSeconds = 120
    const legitWork = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(
      Object.values(legitWork.modules).every((m) => m.done),
    ).toBe(true)

    // Betume parado no estoque também custou coleta das mesmas
    // mãos: em 60 s (466,2 s de mãos), uma árvore (162), o berço
    // pronto (60 s de trabalho) e 6 de betume no estoque (306)
    // não cabem juntos — o estoque absorve o excesso e capa
    // abaixo de 5, sem derrubar o berço legítimo.
    envelope.state.elapsedSeconds = 60
    envelope.state.treesStanding = 9
    envelope.state.stockpile.betume = 6
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = false
    envelope.state.modules["BERCO_00"].done = true
    const heldPitch = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(heldPitch.modules["BERCO_00"].done).toBe(true)
    expect(heldPitch.stockpile.betume).toBeLessThan(5)

    // Com outro minuto, árvore, betume e berço ficam inteiros.
    envelope.state.elapsedSeconds = 120
    const legitHeld = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legitHeld.modules["BERCO_00"].done).toBe(true)
    expect(legitHeld.stockpile.betume).toBe(6)
  })

  it("transporte sem fração da obra ou duplicado não sobrevive à carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    envelope.state.elapsedSeconds = 3600 // relógio que pagou o trabalho
    // Floresta derrubada pagou obra, trenó e a carga do ajudante.
    envelope.state.treesStanding = 7
    // Carro antes dos 20% da obra, com viagens/lama e dois
    // ajudantes usando o mesmo equipamento: tudo cai.
    envelope.state.logistics = {
      ...envelope.state.logistics,
      transportTier: "carro_bois",
      oxCartStatus: "atolado",
      mudLoad: 9,
      cartTrips: 9,
      cartStuckCount: 9,
      nextTripId: 1,
    }
    for (const helper of envelope.state.helpers.slice(0, 2)) {
      helper.transportTier = "carro_bois"
      helper.phase = "entregando"
      helper.targetModuleId = "BERCO_00"
      helper.pendingResource = "madeira"
      helper.pendingAmount = 4
      helper.carrying.madeira = 4
      helper.pendingTripId = 99
    }

    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.logistics.transportTier).toBe("ombro")
    expect(loaded.logistics.oxCartStatus).toBe("indisponivel")
    expect(loaded.logistics.mudLoad).toBe(0)
    expect(loaded.logistics.cartTrips).toBe(0)
    expect(loaded.logistics.cartStuckCount).toBe(0)
    expect(loaded.helpers[0].transportTier).toBeNull()
    expect(loaded.helpers[1].transportTier).toBeNull()
    // Viagem em curso não colide com o próximo número.
    expect(loaded.logistics.nextTripId).toBe(100)

    // Obra completa: carro fica, atolamento capa nas viagens que
    // o pagaram (3 viagens molhadas por atolamento) e só um
    // ajudante fica com o equipamento.
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = true
    envelope.state.logistics.oxCartStatus = "pronto"
    envelope.state.logistics.cartTrips = 3
    envelope.state.logistics.cartStuckCount = 5
    envelope.state.logistics.nextTripId = 7
    envelope.state.helpers[0].pendingTripId = 6
    envelope.state.helpers[1].pendingTripId = 5
    const legit = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legit.logistics.transportTier).toBe("carro_bois")
    expect(legit.logistics.cartTrips).toBe(3)
    expect(legit.logistics.cartStuckCount).toBe(1)
    expect(legit.helpers[0].transportTier).toBe("carro_bois")
    expect(legit.helpers[1].transportTier).toBeNull()
    expect(legit.logistics.nextTripId).toBe(7)

    // Viagens sem relógio: 6.228 s de obra, carro único a 105 s
    // na estação mais rápida pelas mãos mais rápidas (×1,1).
    // Viagem só depois da aquisição (1.050 s) e fora do
    // desatolamento (480 s cada, 3 viagens por atolamento): na
    // janela de 5.178 s cabem no máximo 21 viagens e 7
    // desatolamentos (7×480 + 21×105×0,9/1,1 ≤ 5.178) —
    // contador inventado capa no par consistente, sem contar
    // os mesmos segundos duas vezes.
    envelope.state.elapsedSeconds = 6_228
    envelope.state.logistics.cartTrips = 999
    envelope.state.logistics.cartStuckCount = 999
    const capped = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(capped.logistics.cartTrips).toBe(21)
    expect(capped.logistics.cartStuckCount).toBe(7)
  })

  it("transporte sem custo nem tempo de feitura não sobrevive à carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    // Obra completa (23 de madeira) com 2 árvores derrubadas
    // (fonte 32): o trenó custou 8 da mesma fonte e 450 s de
    // feitura; o carro, depois dele, ao menos a troca de 600 s.
    envelope.state.elapsedSeconds = 3600
    envelope.state.treesStanding = 8
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = true
    envelope.state.logistics.transportTier = "treno_jumento"
    envelope.state.stockpile.madeira = 999
    const sled = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(sled.logistics.transportTier).toBe("treno_jumento")
    // Estoque não conta de novo a madeira do trenó: 32-23-8 = 1.
    expect(sled.stockpile.madeira).toBe(1)

    // Carro sem o tempo da troca/feitura volta ao trenó pago.
    envelope.state.logistics.transportTier = "carro_bois"
    envelope.state.elapsedSeconds = 600
    expect(
      deserializeGame(JSON.stringify(envelope), miniCatalog).logistics
        .transportTier,
    ).toBe("treno_jumento")

    // Trenó sem o tempo de feitura volta ao ombro.
    envelope.state.logistics.transportTier = "treno_jumento"
    envelope.state.elapsedSeconds = 100
    expect(
      deserializeGame(JSON.stringify(envelope), miniCatalog).logistics
        .transportTier,
    ).toBe("ombro")

    // Trenó sem madeira da fonte para pagá-lo volta ao ombro:
    // 1 árvore derrubada (fonte 16) mal paga berço+base (14).
    envelope.state.elapsedSeconds = 3600
    envelope.state.treesStanding = 9
    expect(
      deserializeGame(JSON.stringify(envelope), miniCatalog).logistics
        .transportTier,
    ).toBe("ombro")

    // Carro construído não devolve o custo ao estoque: 4 árvores
    // derrubadas (fonte 64) pagam obra (23), trenó (8) e carro
    // (24) — sobram 9. Provisão no teto do relógio exclui a
    // troca em alimento, então só resta a construção.
    envelope.state.treesStanding = 6
    envelope.state.logistics.transportTier = "carro_bois"
    envelope.state.foodDays = 999
    envelope.state.stockpile.madeira = 999
    const built = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(built.logistics.transportTier).toBe("carro_bois")
    expect(built.stockpile.madeira).toBe(9)
    // O tempo do equipamento sai do relógio de reunir alimento:
    // 3.600 s menos trenó (450) e construção do carro (900)
    // reúnem no máximo 2.250/19 dias — provisão no teto exclui a
    // troca, então os 300 s a mais da construção também saem;
    // com os 1.050 s a mais, o teto sobe a 3.300/19 e o carro
    // construído segue sem devolver o custo.
    expect(built.foodDays).toBeCloseTo(2_250 / 19)
    envelope.state.elapsedSeconds = 4_650
    const builtTimed = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(builtTimed.foodDays).toBeCloseTo(3_300 / 19)
    expect(builtTimed.stockpile.madeira).toBe(9)
    envelope.state.elapsedSeconds = 3_600

    // Com a troca cabendo no relógio, ela explica o carro e o
    // material fica inteiro: sobram 64-23-8 = 33.
    envelope.state.foodDays = 0
    const traded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(traded.logistics.transportTier).toBe("carro_bois")
    expect(traded.stockpile.madeira).toBe(33)

    // Reunir os 12 dias que pagaram a troca também ocupou as
    // mãos do jogador: em 3.600 s, o betume parado capa abaixo
    // dos 502 que as mãos sem esse desconto coletariam; com os
    // 228 s de reunião a mais no relógio, o estoque fica inteiro.
    envelope.state.stockpile.betume = 502
    const cartGathered = deserializeGame(
      JSON.stringify(envelope),
      miniCatalog,
    )
    expect(cartGathered.stockpile.betume).toBeLessThan(502)
    envelope.state.elapsedSeconds = 3_828
    const cartPaid = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(cartPaid.stockpile.betume).toBe(502)
    envelope.state.elapsedSeconds = 3_600
    envelope.state.stockpile.betume = 0

    // Ajuda aceita e carro trocado disputam o mesmo teto de
    // provisão: provisão a 12 dias do teto (2.550/19) paga a
    // troca do carro sozinha e os 2 dias da ajuda sozinhos, mas
    // não os dois — os mesmos dias não pagam duas vezes. Com a
    // ajuda na fonte (64+20), só resta o carro construído:
    // 84-23-8-24 = 29. Com 38 s a mais de reunião (2 dias), os
    // dois custos cabem e a troca volta a explicar o carro: 53.
    envelope.state.society.eventsSeen = ["ajuda-por-um-dia"]
    envelope.state.foodDays = 2_550 / 19 - 12
    const both = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(both.logistics.transportTier).toBe("carro_bois")
    expect(both.stockpile.madeira).toBe(29)
    envelope.state.elapsedSeconds = 3_638
    const bothPaid = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(bothPaid.stockpile.madeira).toBe(53)
    envelope.state.elapsedSeconds = 3_600
    envelope.state.society.eventsSeen = []

    // Desatolar sai do mesmo relógio sequencial: carro pronto
    // com 1 atolamento registrado (3 viagens) pagou os 480 s do
    // desatolamento, então reunir alimento capa em
    // (3.600-1.350-480)/19 (trenó + construção do carro, pois a
    // provisão no teto exclui a troca); com os 480 s a mais,
    // volta a 2.250/19. Atolado em curso ainda não pagou
    // desatolamento.
    envelope.state.foodDays = 999
    envelope.state.logistics.cartTrips = 3
    envelope.state.logistics.cartStuckCount = 1
    envelope.state.logistics.oxCartStatus = "pronto"
    envelope.state.logistics.mudLoad = 0
    const unstuck = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(unstuck.logistics.cartStuckCount).toBe(1)
    expect(unstuck.foodDays).toBeCloseTo(1_770 / 19)
    envelope.state.elapsedSeconds = 4_080
    expect(
      deserializeGame(JSON.stringify(envelope), miniCatalog).foodDays,
    ).toBeCloseTo(2_250 / 19)
    envelope.state.elapsedSeconds = 3_600
    envelope.state.logistics.oxCartStatus = "atolado"
    envelope.state.logistics.mudLoad = 6
    const stillStuck = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(stillStuck.logistics.oxCartStatus).toBe("atolado")
    expect(stillStuck.foodDays).toBeCloseTo(2_250 / 19)

    // Carro construído sem relógio sequencial para a construção:
    // em 1.150 s, trenó (450) + troca mínima (600) deixam 100 s,
    // mas construir custa 300 s a mais — nem zerando a provisão
    // a construção cabe nas ações sequenciais do jogador, então
    // o carro volta ao trenó pago, sem zerar a provisão que o
    // relógio reuniu (100/19) nem cobrar o material do carro
    // (64-23-8 = 33). Com 1.350 s a construção cabe exata:
    // carro fica, provisão zera e o material é cobrado (9).
    envelope.state.elapsedSeconds = 1_150
    envelope.state.logistics.cartTrips = 0
    envelope.state.logistics.cartStuckCount = 0
    envelope.state.logistics.oxCartStatus = "pronto"
    envelope.state.logistics.mudLoad = 0
    const noTime = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(noTime.logistics.transportTier).toBe("treno_jumento")
    expect(noTime.foodDays).toBeCloseTo(100 / 19)
    expect(noTime.stockpile.madeira).toBe(33)
    envelope.state.elapsedSeconds = 1_350
    const exactTime = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(exactTime.logistics.transportTier).toBe("carro_bois")
    expect(exactTime.foodDays).toBeCloseTo(0)
    expect(exactTime.stockpile.madeira).toBe(9)
  })

  it("viagem de carro também ocupou mãos de ajudante na carga", () => {
    const envelope = JSON.parse(serializeGame(createGame()))
    // Arca inteira pronta em 16.000 s: mãos livres são
    // 16.000×7,77 − 1.050 do equipamento = 123.270; floresta
    // (190×162), trabalho (84.000/1,12), betume gasto na obra
    // (226×51) e reunir os 12 dias da troca do carro (228)
    // deixam 5.736 mãos-segundo — a 94,5 por viagem na estação
    // mais rápida cabem 60 viagens, não as 174 da janela do
    // relógio sozinha. O betume parado absorve o resto: capa
    // em ~1,29, sem derrubar obra nem viagem que coube.
    envelope.state.elapsedSeconds = 16_000
    envelope.state.treesStanding = 0
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = true
    envelope.state.logistics.transportTier = "carro_bois"
    envelope.state.logistics.oxCartStatus = "pronto"
    envelope.state.logistics.cartTrips = 999
    envelope.state.logistics.cartStuckCount = 0
    envelope.state.stockpile.betume = 999
    const capped = deserializeGame(JSON.stringify(envelope))
    expect(
      Object.values(capped.modules).filter((m) => m.done),
    ).toHaveLength(379)
    expect(capped.logistics.cartTrips).toBe(60)
    expect(capped.stockpile.betume).toBeCloseTo(1.29, 2)

    // Com relógio de sobra, as 220 viagens da janela e o betume
    // que as mãos restantes coletaram ficam inteiros.
    envelope.state.elapsedSeconds = 20_000
    const legit = deserializeGame(JSON.stringify(envelope))
    expect(legit.logistics.cartTrips).toBe(220)
    expect(legit.stockpile.betume).toBeCloseTo(314.24, 2)
  })

  it("pregação, estação e lama sem a régua do núcleo não sobrevivem à carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    // Advertências sem tempo de pregação, estação fora do relógio e
    // lama inventada num carro pronto: capa/deriva na carga.
    // 2 pregações de 30 min + reunir os 12 dias da troca do
    // carro (12 × 20 × 0,95) + trenó (450 s) e a troca dele
    // (tradeSeconds): relógio sequencial do jogador que pagou
    // o carro trocado.
    envelope.state.elapsedSeconds = 3600 + 12 * 19 + 450 + 600
    envelope.state.treesStanding = 8 // floresta derrubada pagou a madeira
    for (const neighbor of Object.values(envelope.state.society.neighbors) as {
      warningsHeard: number
    }[])
      neighbor.warningsHeard = 999
    for (const m of Object.values(envelope.state.modules) as { done: boolean }[])
      m.done = true
    envelope.state.logistics = {
      ...envelope.state.logistics,
      transportTier: "carro_bois",
      oxCartStatus: "pronto",
      mudLoad: 999,
      cartTrips: 3,
      cartStuckCount: 0,
      lastSeason: "verao",
    }
    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    const heard = Object.values(loaded.society.neighbors).reduce(
      (sum, n) => sum + n.warningsHeard,
      0,
    )
    expect(heard).toBe(2)
    expect(loaded.logistics.lastSeason).toBe("primeiras_chuvas")
    expect(loaded.logistics.mudLoad).toBe(5) // abaixo do limiar 6

    // Atolado sem lama do limiar ou sem viagem volta a pronto;
    // atolado legítimo capa a lama e conta o atolamento.
    envelope.state.logistics.oxCartStatus = "atolado"
    envelope.state.logistics.mudLoad = 4
    expect(
      deserializeGame(JSON.stringify(envelope), miniCatalog).logistics
        .oxCartStatus,
    ).toBe("pronto")
    envelope.state.logistics.mudLoad = 999
    const stuck = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(stuck.logistics.oxCartStatus).toBe("atolado")
    // 3 viagens pagam no máximo 6 de lama (+2 por viagem molhada).
    expect(stuck.logistics.mudLoad).toBe(6)
    expect(stuck.logistics.cartStuckCount).toBe(1)

    // Lama fracionada não existe (passos inteiros) e uma viagem
    // só não paga lama de atolamento nem o atolamento.
    envelope.state.logistics.oxCartStatus = "pronto"
    envelope.state.logistics.mudLoad = 4.9
    expect(
      deserializeGame(JSON.stringify(envelope), miniCatalog).logistics
        .mudLoad,
    ).toBe(4)
    envelope.state.logistics.oxCartStatus = "atolado"
    envelope.state.logistics.mudLoad = 999
    envelope.state.logistics.cartTrips = 1
    envelope.state.logistics.cartStuckCount = 9
    const invented = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(invented.logistics.oxCartStatus).toBe("pronto")
    expect(invented.logistics.mudLoad).toBe(2)
    expect(invented.logistics.cartStuckCount).toBe(0)
  })

  it("tarefa de ajudante sem a régua do núcleo não sobrevive à carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    envelope.state.elapsedSeconds = 3600 // relógio que pagou o trabalho
    envelope.state.treesStanding = 8 // floresta derrubada pagou a madeira
    const [working, collecting, delivering, carrying, idle] =
      envelope.state.helpers
    // Trabalhando na porta sem base nem receita, coleta/entrega/
    // transporte com material inventado e ocioso carregando: cai/capa.
    Object.assign(working, { phase: "trabalhando", targetModuleId: "PORTA" })
    Object.assign(collecting, {
      phase: "coletando",
      pendingResource: "betume",
      pendingAmount: 999,
      taskSecondsRemaining: 999_999,
    })
    collecting.carrying.madeira = 999
    Object.assign(delivering, {
      phase: "entregando",
      targetModuleId: "BASE_00",
      pendingResource: "madeira",
      pendingAmount: 999,
      pendingDeliveries: [
        { moduleId: "BASE_00", resource: "madeira", amount: 999 },
      ],
    })
    delivering.carrying.madeira = 999
    Object.assign(carrying, {
      phase: "transportando",
      pendingResource: "betume",
      pendingAmount: 999,
    })
    carrying.carrying.betume = 999
    idle.carrying.madeira = 999

    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.helpers[0].phase).toBe("ocioso")
    expect(loaded.helpers[0].targetModuleId).toBeNull()
    expect(loaded.helpers[1].pendingAmount).toBe(8) // lote de ombro
    expect(loaded.helpers[1].carrying).toEqual({ madeira: 0, betume: 0 })
    expect(loaded.helpers[1].taskSecondsRemaining).toBeLessThan(999)
    expect(loaded.helpers[2].phase).toBe("ocioso")
    expect(loaded.helpers[2].carrying).toEqual({ madeira: 0, betume: 0 })
    expect(loaded.helpers[3].carrying).toEqual({ madeira: 0, betume: 8 })
    expect(loaded.helpers[3].pendingAmount).toBe(8)
    expect(loaded.helpers[4].carrying).toEqual({ madeira: 0, betume: 0 })

    // Tarefa legítima em curso fica: base liberada e com a receita
    // entregue sendo trabalhada, coleta de madeira no lote e
    // entrega de ombro com a carga declarada. Três árvores
    // derrubadas (48) pagam obra entregue, pendente e carga.
    envelope.state.treesStanding = 7
    envelope.state.modules.BERCO_00.done = true
    envelope.state.modules.BASE_00.delivered = { madeira: 10, betume: 2 }
    Object.assign(working, { phase: "trabalhando", targetModuleId: "BASE_00" })
    Object.assign(collecting, {
      phase: "coletando",
      pendingResource: "madeira",
      pendingAmount: 16,
      taskSecondsRemaining: 100,
    })
    collecting.carrying.madeira = 0
    Object.assign(delivering, {
      phase: "entregando",
      targetModuleId: "BERCO_00",
      pendingResource: "madeira",
      pendingAmount: 4,
      pendingDeliveries: [],
    })
    delivering.carrying.madeira = 4
    const legit = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(legit.helpers[0].phase).toBe("trabalhando")
    expect(legit.helpers[0].targetModuleId).toBe("BASE_00")
    expect(legit.helpers[1].pendingAmount).toBe(16)
    expect(legit.helpers[2].phase).toBe("entregando")
    expect(legit.helpers[2].carrying.madeira).toBe(4)
    expect(legit.helpers[2].pendingAmount).toBe(4)
  })

  it("carga, pressão e derrota sem a régua do núcleo não sobrevivem à carga", () => {
    const envelope = JSON.parse(serializeGame(createGame(miniCatalog, miniCtx.config)))
    envelope.state.difficulty = "padrao"
    envelope.state.carrying = { madeira: 999, betume: 999 }
    envelope.state.elapsedSeconds = defaultConfig.deadlineSeconds * 0.75
    envelope.state.treesStanding = 8 // floresta derrubada pagou a carga
    envelope.state.pressureWarned = [0.5, 0.5, 0.75, 0.9, 0.3, "0.9"]
    const loaded = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(loaded.carrying).toEqual({
      madeira: defaultConfig.carryCapacity,
      betume: 0,
    })
    expect(loaded.pressureWarned).toEqual([0.5, 0.75])
    expect(loaded.status).toBe("em_andamento")

    // Carga legítima na capacidade fica; prazo estourado no padrão
    // com jogo em curso é a derrota que o núcleo declara no ato.
    envelope.state.carrying = { madeira: 12, betume: 8 }
    envelope.state.elapsedSeconds = defaultConfig.deadlineSeconds + 1
    envelope.state.pressureWarned = [0.5, 0.75, 0.9]
    const defeated = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(defeated.carrying).toEqual({ madeira: 12, betume: 8 })
    expect(defeated.pressureWarned).toEqual([0.5, 0.75, 0.9])
    expect(defeated.status).toBe("derrota")

    // História não derrota por prazo: relógio e avisos ficam.
    envelope.state.difficulty = "historia"
    const historia = deserializeGame(JSON.stringify(envelope), miniCatalog)
    expect(historia.status).toBe("em_andamento")
    expect(historia.pressureWarned).toEqual([0.5, 0.75, 0.9])
  })
})
