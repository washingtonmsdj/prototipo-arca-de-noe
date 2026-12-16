import { describe, expect, it } from "vitest"
import {
  advanceVoyage, assignHelperOrder, buildAltar, createGame, defaultCatalog,
  defaultConfig, deserializeGame, exitArk, gatherFood, harvestTree,
  isAltarEligible, makeCovenant, nextObjectiveRef, offerSacrifice, openWindow,
  remainingIndividuals, sealArk,
  sendDove, sendRaven, serializeGame, setDoorOpen, setRation, tick,
  type GameState,
} from "./index"

function readyToSeal(foodDays = 380): GameState {
  const state = createGame(undefined, undefined, { difficulty: "padrao" })
  for (const m of defaultCatalog.modules) state.modules[m.id].done = true
  state.embarkedGroups = defaultCatalog.animalGroups.map((g) => g.id)
  state.foodDays = foodDays
  // Relógio alcançável: reunir a provisão custou tempo de obra
  // (gatherFood) e a floresta derrubada pagou a madeira da obra,
  // como a carga do save confere.
  state.elapsedSeconds = 40_000
  state.treesStanding = 36
  state.doorOpen = true
  return state
}

describe("base bíblica no núcleo (rodada 3)", () => {
  it("classifica limpos, aves e casais pela leitura de Gn 7:2-3", () => {
    const by = (c: string) =>
      defaultCatalog.animalGroups.filter((g) => g.animalClass === c)
    // 17+47: avestruzes/emas são aves ratitas; ocapis entrou como puro
    // pela resolução aprovada de 2026-12-15.
    expect(by("puro")).toHaveLength(17)
    expect(by("ave")).toHaveLength(47)
    expect(by("casal")).toHaveLength(98)
    const group = (id: string) =>
      defaultCatalog.animalGroups.find((g) => g.id === id)!
    // Resolução aprovada 2026-12-15: ocapi limpo/sete pares; gafanhotos e
    // grilos limpos levíticos mantendo um par; colônias fundadoras.
    expect(group("ocapis")).toMatchObject({
      animalClass: "puro",
      quantity: 14,
      leviticalStatusApplied: "limpo",
    })
    for (const id of ["gafanhotos", "grilos"]) {
      expect(group(id)).toMatchObject({
        animalClass: "casal",
        quantity: 2,
        leviticalStatusApplied: "limpo",
      })
    }
    for (const id of ["formigas", "abelhas", "cupins"]) {
      expect(group(id).unitKind).toBe("colonia_fundadora")
    }
    const birdsByStatus = (status: string) =>
      by("ave").filter((g) => g.leviticalStatusApplied === status)
    expect(birdsByStatus("limpo_presumido")).toHaveLength(21)
    expect(birdsByStatus("nao_limpo_provavel")).toHaveLength(12)
    expect(birdsByStatus("incerto")).toHaveLength(14)
    for (const g of [...by("puro"), ...by("ave")]) expect(g.quantity).toBe(14)
    for (const g of by("casal")) expect(g.quantity).toBe(2)
  })

  it("exige alimento armazenado para selar (Gn 6:21)", () => {
    expect(() => sealArk(readyToSeal(0))).toThrowError(/Alimento/)
    let state = readyToSeal(0)
    state = gatherFood(state, 30).state
    expect(state.foodDays).toBe(30)
    expect(() => gatherFood(state, 31)).toThrowError()
  })

  it("reunir alimento anda no relógio comum: ajudante, pressão e sociedade", () => {
    // Mesma régua das outras ações cronometradas (advanceTime): quem
    // reúne é o jogador, a família segue trabalhando em paralelo e
    // cruzar fração do prazo avisa na hora, não na próxima ação.
    const state = createGame(undefined, undefined, { difficulty: "padrao" })
    state.elapsedSeconds = defaultConfig.deadlineSeconds / 2 - 10
    state.helpers[0].order = "coletar_madeira"
    const trees = state.treesStanding
    const gathered = gatherFood(state, 30)
    expect(gathered.state.foodDays).toBe(30)
    expect(gathered.state.pressureWarned).toEqual([0.5])
    expect(gathered.events).toContainEqual(
      expect.objectContaining({ type: "pressao_prazo", fracaoDoPrazo: 0.5 }),
    )
    expect(gathered.state.treesStanding).toBeLessThan(trees)
    expect(gathered.state.stockpile.madeira).toBeGreaterThan(0)
    // Fração da obra já cruzada também dispara o evento da sociedade
    // (e a oferta de ajuda) no tempo de reunir, como em tick.
    const fraction = createGame()
    for (const m of defaultCatalog.modules.slice(0, 220))
      fraction.modules[m.id].done = true
    const society = gatherFood(fraction, 1)
    expect(society.state.society.eventsSeen).toContain("ajuda-por-um-dia")
    expect(society.state.society.pendingHelpOffer).toBe("ferreiro")
  })

  it("selar nasce com o ano dentro da dificuldade da partida", () => {
    // readyToSeal é modo padrão: 20 dias jogáveis (decisão aprovada),
    // não os 14 do modo história que o config padrão carrega — a
    // carga do save já re-deriva pela dificuldade, então selar com
    // 14 fazia o ano mudar de comprimento ao recarregar.
    const planned = (state: GameState) =>
      Object.values(sealArk(state).state.voyage!.inside.playableDaysByPhase)
        .reduce((a, b) => a + b, 0)
    expect(planned(readyToSeal())).toBe(20)
    const historia = readyToSeal()
    historia.difficulty = "historia"
    expect(planned(historia)).toBe(14)
  })

  it("viagem completa: marcos, corvo, pomba x3, saída, altar, aliança", () => {
    let state = sealArk(readyToSeal()).state
    expect(state.voyage?.day).toBe(0)
    expect(() => openWindow(state)).toThrowError()

    const rain = advanceVoyage(state, 40, { care: true })
    state = rain.state
    expect(rain.events).toContainEqual(
      expect.objectContaining({ type: "marco_viagem", marco: "rainEnds" }),
    )
    for (let i = 0; i < 4; i++) state = advanceVoyage(state, 60, { care: true }).state
    state = advanceVoyage(state, 3, { care: true }).state // dia 283? 40+240+3
    // Ajusta para o marco da abertura (challon) se passou dele: envios seguem válidos.
    state = openWindow(state).state
    state = sendRaven(state).state
    const dove1 = sendDove(state)
    state = dove1.state
    expect(() => sendDove(state)).toThrowError(/sete dias/)
    state = advanceVoyage(state, 7, { care: true }).state
    const dove2 = sendDove(state)
    state = dove2.state
    expect(dove2.events[0]).toMatchObject({ resultado: "folha_de_oliveira" })
    expect(state.voyage?.oliveLeaf).toBe(true)
    while ((state.voyage?.day ?? 0) < 314) {
      state = advanceVoyage(state, Math.min(60, 314 - state.voyage!.day), { care: true }).state
    }
    state = advanceVoyage(state, 7, { care: true }).state
    const dove3 = sendDove(state)
    state = dove3.state
    expect(dove3.events[0]).toMatchObject({ resultado: "nao_voltou" })

    state = exitArk(state).state
    // Ração é da viagem: depois da saída, definir ração recusa.
    expect(() => setRation(state, "generosa")).toThrowError(/Já saíram/)
    expect(() => makeCovenant(state)).toThrowError()
    state = buildAltar(state).state
    const offering = offerSacrifice(state)
    state = offering.state
    // 16A: 17 limpos terrestres + 21 aves limpas presumidas = 38.
    expect(offering.events[0]).toMatchObject({ grupos: 38, individuos: 38 })
    const puro = defaultCatalog.animalGroups.find((g) => g.animalClass === "puro")!
    const casal = defaultCatalog.animalGroups.find((g) => g.animalClass === "casal")!
    expect(remainingIndividuals(state, puro.id)).toBe(13)
    expect(remainingIndividuals(state, casal.id)).toBe(2)

    state = makeCovenant(state).state
    expect(state.status).toBe("vitoria")
    expect(state.voyage?.covenant).toBe(true)
  })

  it("objetivo da viagem segue a sequência abertura -> corvo -> pomba", () => {
    // Depois de abrir a challon, o objetivo voltava para "águas
    // baixam" e não dizia o próximo passo real (corvo, depois pomba
    // com sete dias entre envios, Gn 8:6-12).
    let state = sealArk(readyToSeal()).state
    state.voyage!.day = 263
    const objective = () => nextObjectiveRef(state, defaultCatalog).id
    expect(objective()).toBe("viagemAbertura")
    state = openWindow(state).state
    expect(objective()).toBe("viagemCorvo")
    state = sendRaven(state).state
    expect(objective()).toBe("viagemEnviarPomba")
    state = sendDove(state).state
    expect(objective()).toBe("viagemEnviarPomba")
    state = advanceVoyage(state, 14, { care: true }).state
    state = sendDove(state).state
    expect(state.voyage?.oliveLeaf).toBe(true)
    expect(objective()).toBe("viagemFolha")
    // Folha no terceiro envio: não há envio seguinte para esperar.
    state.voyage!.doveSendDays = [263, 270, 277]
    expect(objective()).not.toBe("viagemFolha")
    // Terra seca (dia 314, Gn 8:13): sair já é a passagem cabível
    // (exitArk), mesmo sem ter aberto a challon nem enviado as aves —
    // o objetivo não pode seguir pedindo abertura/pomba.
    state = sealArk(readyToSeal()).state
    state.voyage!.day = 314
    expect(objective()).toBe("viagemPomba")
  })

  it("aves na ordem do relato: corvo antes da pomba (Gn 8:7-8)", () => {
    // O objetivo e a cena já seguiam abertura -> corvo -> pomba, mas
    // o núcleo aceitava pomba sem corvo (e corvo depois da pomba) e
    // a carga do save mantinha envio anterior ao corvo.
    let state = sealArk(readyToSeal()).state
    state.voyage!.day = 263
    state = openWindow(state).state
    expect(() => sendDove(state)).toThrowError(/corvo/i)
    state = sendRaven(state).state
    state = sendDove(state).state
    expect(state.voyage?.doveSendDays).toEqual([263])
    // Corvo depois da pomba também não existe no relato.
    const crafted = sealArk(readyToSeal()).state
    crafted.voyage!.day = 270
    crafted.voyage!.windowOpen = true
    crafted.voyage!.doveSendDays = [263]
    expect(() => sendRaven(crafted)).toThrowError(/pomba/)
    // Save: envio da pomba anterior ao corvo cai; o posterior fica,
    // e folha/sem-retorno derivam só do que ficou.
    const raw = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
    Object.assign(raw.state.voyage, {
      day: 320,
      windowOpen: true,
      ravenSentDay: 277,
      doveSendDays: [263, 284, 314],
      oliveLeaf: true,
      doveDidNotReturn: true,
    })
    const kept = deserializeGame(JSON.stringify(raw))
    expect(kept.voyage?.doveSendDays).toEqual([284, 314])
    expect(kept.voyage?.oliveLeaf).toBe(true)
    expect(kept.voyage?.doveDidNotReturn).toBe(true)
    raw.state.voyage.ravenSentDay = null
    const dropped = deserializeGame(JSON.stringify(raw))
    expect(dropped.voyage?.doveSendDays).toEqual([])
    expect(dropped.voyage?.oliveLeaf).toBe(false)
    expect(dropped.voyage?.doveDidNotReturn).toBe(false)
  })

  it("ração e fome têm consequência determinística", () => {
    let state = sealArk(readyToSeal(180)).state
    state = setRation(state, "racionada").state
    state = advanceVoyage(state, 60).state
    expect(state.foodDays).toBeCloseTo(180 - 42)
    // Sem provisão suficiente e ração generosa, a condição zera: derrota.
    let starving = sealArk(readyToSeal(180)).state
    starving = setRation(starving, "generosa").state
    for (let i = 0; i < 6 && starving.status === "em_andamento"; i++) {
      starving = advanceVoyage(starving, 60).state
    }
    expect(starving.status).toBe("derrota")
  })

  it("selada a arca, canteiro/porta/prazo não voltam; challon e altar não repetem", () => {
    const ready = readyToSeal()
    // Perto do prazo do modo padrão e com ajudante em coleta: selar
    // encerra a ameaça do prazo e o trabalho no canteiro.
    ready.elapsedSeconds = defaultConfig.deadlineSeconds - 10
    ready.helpers[0].order = "coletar_madeira"
    const sealed = sealArk(ready).state
    const trees = sealed.treesStanding
    const ticked = tick(sealed, 3600)
    expect(ticked.state.status).toBe("em_andamento")
    expect(ticked.state.treesStanding).toBe(trees)
    expect(ticked.events.map((e) => e.type)).not.toContain("derrota")
    // Nem por fora da UI: selar de novo reiniciaria a viagem.
    expect(() => sealArk(sealed)).toThrowError(/canteiro/)
    expect(() => harvestTree(sealed)).toThrowError(/canteiro/)
    expect(() => assignHelperOrder(sealed, sealed.helpers[0].id, "ocioso"))
      .toThrowError(/canteiro/)
    expect(() => setDoorOpen(sealed, true)).toThrowError(/Deus/)
    expect(sealed.voyage?.day).toBe(0)
    // Challon abre uma vez; depois da saída não há corvo/pomba.
    sealed.voyage!.day = 263
    const opened = openWindow(sealed).state
    expect(() => openWindow(opened)).toThrowError(/já está aberta/)
    opened.voyage!.day = 370
    const exited = exitArk(opened).state
    expect(() => sendRaven(exited)).toThrowError(/saíram/)
    expect(() => sendDove(exited)).toThrowError(/saíram/)
    // Porta visitável depois da saída; altar uma vez só.
    expect(setDoorOpen(exited, false).state.doorOpen).toBe(false)
    const altar = buildAltar(exited).state
    expect(() => buildAltar(altar)).toThrowError(/já foi erguido/)
    // Flag inconsistente não oferece nem faz aliança dentro da selada.
    const inconsistent = sealArk(readyToSeal()).state
    inconsistent.voyage!.altarBuilt = true
    expect(() => offerSacrifice(inconsistent)).toThrowError(/saída/)
    inconsistent.voyage!.offeredGroups = ["camelos"]
    expect(() => makeCovenant(inconsistent)).toThrowError(/saída/)
  })

  it("save da viagem faz round-trip e save antigo carrega", () => {
    let state = sealArk(readyToSeal()).state
    state = advanceVoyage(state, 50, { care: true }).state
    const loaded = deserializeGame(serializeGame(state))
    expect(loaded.voyage?.day).toBe(50)
    expect(loaded.foodDays).toBeCloseTo(state.foodDays)

    // Save inconsistente: epílogo sem saída e dias repetidos/futuros
    // são saneados na carga, sem destravarem beat nem conquista.
    const crafted = JSON.parse(serializeGame(state))
    crafted.state.voyage.altarBuilt = true
    crafted.state.voyage.offeredGroups = ["camelos", "camelos"]
    crafted.state.voyage.covenant = true
    crafted.state.voyage.ravenSentDay = 999
    crafted.state.voyage.doveSendDays = [50, 10, 10, 999]
    // Challon/aves/saída/porta sem marco (dia 50): flag solta não
    // destrava beat, conquista, saída precoce nem porta selada aberta.
    crafted.state.voyage.windowOpen = true
    crafted.state.voyage.oliveLeaf = true
    crafted.state.voyage.doveDidNotReturn = true
    crafted.state.voyage.exited = true
    crafted.state.doorOpen = true
    // Vitória sem aliança não fecha o jogo.
    crafted.state.status = "vitoria"
    const sanitized = deserializeGame(JSON.stringify(crafted))
    expect(sanitized.voyage?.altarBuilt).toBe(false)
    expect(sanitized.voyage?.offeredGroups).toEqual([])
    expect(sanitized.voyage?.covenant).toBe(false)
    expect(sanitized.voyage?.ravenSentDay).toBeNull()
    expect(sanitized.voyage?.doveSendDays).toEqual([])
    expect(sanitized.voyage?.windowOpen).toBe(false)
    expect(sanitized.voyage?.oliveLeaf).toBe(false)
    expect(sanitized.voyage?.doveDidNotReturn).toBe(false)
    expect(sanitized.voyage?.exited).toBe(false)
    expect(sanitized.doorOpen).toBe(false)
    expect(sanitized.status).toBe("em_andamento")
    expect(() => exitArk(sanitized)).toThrowError(/águas/)
    // Derrota sem causa (padrão, condição viva) também não perde.
    crafted.state.status = "derrota"
    expect(deserializeGame(JSON.stringify(crafted)).status).toBe("em_andamento")
    // História não derrota por fome: condição tem piso na carga.
    crafted.state.difficulty = "historia"
    crafted.state.voyage.condition = 0
    const historia = deserializeGame(JSON.stringify(crafted))
    expect(historia.status).toBe("em_andamento")
    expect(historia.voyage?.condition).toBe(5)

    // O mesmo relato coerente (marco, envios com espera, folha,
    // sem-retorno, saída e porta visitável) sobrevive à carga.
    const coherent = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
    Object.assign(coherent.state.voyage, {
      day: 320,
      windowOpen: true,
      ravenSentDay: 263,
      doveSendDays: [277, 280, 314],
      oliveLeaf: true,
      doveDidNotReturn: true,
      exited: true,
      altarBuilt: true,
      // Holocausto completo: um de cada grupo elegível (38).
      offeredGroups: defaultCatalog.animalGroups
        .filter(isAltarEligible)
        .map((g) => g.id),
      covenant: true,
    })
    coherent.state.doorOpen = true
    const kept = deserializeGame(JSON.stringify(coherent))
    expect(kept.voyage?.windowOpen).toBe(true)
    expect(kept.voyage?.ravenSentDay).toBe(263)
    // Envio a 3 dias do anterior cai pela espera de sete (Gn 8:10,12).
    expect(kept.voyage?.doveSendDays).toEqual([277, 314])
    expect(kept.voyage?.oliveLeaf).toBe(true)
    expect(kept.voyage?.doveDidNotReturn).toBe(true)
    // Consumo coerente: 320 dias comem pelo menos a ração
    // racionada (0,7/dia) dos 380 do selo, e a ração dos
    // carnívoros (15%) cai junto — despensa cheia no dia 320
    // não existe.
    expect(kept.foodDays).toBeCloseTo(156)
    expect(kept.voyage?.inside.carnivoreRationDays).toBeCloseTo(23.45)
    expect(kept.voyage?.exited).toBe(true)
    expect(kept.doorOpen).toBe(true)
    // Aliança coerente fecha o arco mesmo com status defasado.
    expect(kept.voyage?.offeredGroups).toHaveLength(38)
    expect(kept.status).toBe("vitoria")
    // Oferta parcial não é oferta feita: cai na carga e a aliança
    // inventada não fecha o arco.
    const partial = JSON.parse(JSON.stringify(coherent))
    partial.state.voyage.offeredGroups =
      partial.state.voyage.offeredGroups.slice(0, 1)
    const partialLoaded = deserializeGame(JSON.stringify(partial))
    expect(partialLoaded.voyage?.offeredGroups).toEqual([])
    expect(partialLoaded.voyage?.covenant).toBe(false)
    expect(partialLoaded.status).toBe("em_andamento")

    // Embarque sem porta/rampa/recinto cai na carga; com a obra
    // pronta e a porta já fechada depois, todos seguem dentro.
    const early = createGame()
    early.embarkedGroups = [defaultCatalog.animalGroups[0].id]
    expect(deserializeGame(serializeGame(early)).embarkedGroups).toEqual([])
    const ready = readyToSeal()
    ready.doorOpen = false
    expect(deserializeGame(serializeGame(ready)).embarkedGroups).toHaveLength(162)
    // Embarque dentro do relógio: conduzir os 1.092 indivíduos
    // custa 32.760 s (embarkGroup); com 30.000 s de obra só os
    // grupos já pagos entraram (139, na ordem de embarque) e a
    // viagem selada sem esse tempo cai inteira.
    const rushed = readyToSeal()
    rushed.elapsedSeconds = 30_000
    expect(deserializeGame(serializeGame(rushed)).embarkedGroups).toHaveLength(139)
    // Escambo e pregação saem do mesmo relógio da condução: 3
    // trocas (1.800 s) e 1 advertência (1.800 s) nos mesmos
    // 30.000 s embarcam menos grupos — as trocas e a advertência
    // ficam, quem cai é o embarque que o relógio não pagou. Com
    // os 3.600 s a mais, os 139 voltam.
    rushed.society.neighbors.ferreiro.tradesDone = 3
    rushed.society.neighbors.velho.warningsHeard = 1
    const societyTimed = deserializeGame(serializeGame(rushed))
    expect(societyTimed.embarkedGroups.length).toBeLessThan(139)
    expect(societyTimed.society.neighbors.ferreiro.tradesDone).toBe(3)
    expect(societyTimed.society.neighbors.velho.warningsHeard).toBe(1)
    rushed.elapsedSeconds += 3_600
    expect(deserializeGame(serializeGame(rushed)).embarkedGroups).toHaveLength(139)
    // Equipamento sai do mesmo relógio: trenó (450 s de feitura)
    // + carro construído (900 s; sem provisão, a troca não cabe
    // no teto) nos 32.760 s da condução embarcam menos grupos —
    // o carro fica, quem cai é o embarque que o relógio não
    // pagou, inclusive os 300 s da construção sobre a troca.
    // Com os 1.350 s do equipamento a mais, os 162 voltam.
    const cartTimed = readyToSeal(0)
    cartTimed.elapsedSeconds = 32_760
    // Floresta derrubada pagou obra, trenó e carro da mesma fonte.
    cartTimed.treesStanding = 30
    cartTimed.logistics.transportTier = "carro_bois"
    const cartTimedLoaded = deserializeGame(serializeGame(cartTimed))
    expect(cartTimedLoaded.logistics.transportTier).toBe("carro_bois")
    expect(cartTimedLoaded.embarkedGroups.length).toBeLessThan(162)
    cartTimed.elapsedSeconds += 1_350
    const cartTimedFull = deserializeGame(serializeGame(cartTimed))
    expect(cartTimedFull.logistics.transportTier).toBe("carro_bois")
    expect(cartTimedFull.embarkedGroups).toHaveLength(162)
    const rushedSealed = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
    rushedSealed.state.elapsedSeconds = 30_000
    expect(deserializeGame(JSON.stringify(rushedSealed)).voyage).toBeNull()
    // Reunir alimento divide o mesmo relógio sequencial:
    // 32.760 s conduzem os 162 grupos e não reúnem provisão
    // nenhuma (gatherFood); com os 7.220 s de reunir os 380
    // dias (380 × 20 × 0,95) a mais, a provisão fica inteira.
    const embarkOnly = readyToSeal()
    embarkOnly.elapsedSeconds = 32_760
    const embarkOnlyLoaded = deserializeGame(serializeGame(embarkOnly))
    expect(embarkOnlyLoaded.embarkedGroups).toHaveLength(162)
    expect(embarkOnlyLoaded.foodDays).toBe(0)
    embarkOnly.elapsedSeconds += 7_220
    expect(deserializeGame(serializeGame(embarkOnly)).foodDays).toBe(380)

    // Viagem sem a régua da selagem (obra, embarque ou provisão
    // mínima) cai inteira; provisão atual não passa da do selo.
    for (const spoil of [
      (c: typeof coherent) => { c.state.modules.PORTA.done = false },
      (c: typeof coherent) => { c.state.embarkedGroups.pop() },
      (c: typeof coherent) => { c.state.voyage.foodDaysAtSeal = 179 },
    ]) {
      const bad = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
      spoil(bad)
      expect(deserializeGame(JSON.stringify(bad)).voyage).toBeNull()
    }
    const capped = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
    capped.state.foodDays = 9999
    // Condição nasce em 80: 100 no dia do selo, sem dia nem ronda,
    // também não existe.
    capped.state.voyage.condition = 100
    const cappedLoaded = deserializeGame(JSON.stringify(capped))
    expect(cappedLoaded.foodDays).toBe(380)
    expect(cappedLoaded.voyage?.condition).toBe(80)
    // Cada ronda sem doença rende +0,2 de condição
    // (performInsideRound), não só a vigília: as três rondas
    // diurnas do dia do selo, com todas as classes atendidas,
    // levam a condição legítima a 80,6 — a carga não pode
    // cortá-la de volta a 80, e 100 com as mesmas rondas capa
    // nos mesmos 80,6.
    capped.state.voyage.inside.roundsCompleted = 3
    capped.state.voyage.condition = 80.6
    expect(
      deserializeGame(JSON.stringify(capped)).voyage?.condition,
    ).toBeCloseTo(80.6)
    capped.state.voyage.condition = 100
    expect(
      deserializeGame(JSON.stringify(capped)).voyage?.condition,
    ).toBeCloseTo(80.6)
    // Condição coerente com a provisão do selo: selo mínimo (180)
    // não sustenta o dia 320 — nem racionando a família chega lá,
    // então condição inventada não evita a fome do padrão; na
    // história o piso de 5 segura, sem derrota. Com o selo de 380
    // a mesma condição alta é alcançável e fica.
    const starved = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
    starved.state.voyage.day = 320
    starved.state.voyage.foodDaysAtSeal = 180
    starved.state.voyage.condition = 100
    const starvedLoaded = deserializeGame(JSON.stringify(starved))
    expect(starvedLoaded.voyage?.condition).toBe(0)
    expect(starvedLoaded.status).toBe("derrota")
    starved.state.difficulty = "historia"
    const historiaLoaded = deserializeGame(JSON.stringify(starved))
    expect(historiaLoaded.voyage?.condition).toBe(5)
    expect(historiaLoaded.status).toBe("em_andamento")
    starved.state.difficulty = "padrao"
    starved.state.voyage.foodDaysAtSeal = 380
    expect(deserializeGame(JSON.stringify(starved)).voyage?.condition).toBe(100)
    // Provisão sem relógio de obra não existe: reunir custa tempo
    // (gatherFood) e o escambo só entrega pela troca registrada —
    // selo inventado cai abaixo do mínimo e a viagem cai inteira;
    // estoque de madeira sem árvore derrubada capa nas fontes
    // reais (sem escambo nem ajuda não feitos).
    const invented = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
    invented.state.elapsedSeconds = 0
    // Floresta inteira derrubada sem relógio também não existe:
    // sem tempo de derrubada nem coletor de madeira em curso,
    // nenhuma árvore caiu e o estoque capa em zero.
    invented.state.treesStanding = 0
    invented.state.stockpile.madeira = 9999
    invented.state.stockpile.betume = 9999
    const sane = deserializeGame(JSON.stringify(invented))
    expect(sane.voyage).toBeNull()
    // Obra pronta sem floresta derrubada nem relógio de trabalho
    // também não existe: o excesso além das fontes cai na carga.
    expect(
      Object.values(sane.modules).filter((m) => m.done).length,
    ).toBeLessThan(defaultCatalog.modules.length)
    expect(sane.foodDays).toBe(0)
    expect(sane.treesStanding).toBe(190)
    expect(sane.stockpile.madeira).toBe(0)
    // Betume sem coleta, escambo registrado nem ajuda respondida: 0.
    expect(sane.stockpile.betume).toBe(0)
    // Fonte é uma só: obra que consumiu madeira e carga do jogador
    // não voltam a existir no estoque — estoque + obra + carga não
    // passa das 7 árvores derrubadas (112).
    const doubled = JSON.parse(serializeGame(sealArk(readyToSeal()).state))
    doubled.state.treesStanding = 183
    doubled.state.stockpile.madeira = 9999
    doubled.state.carrying.madeira = 20
    const saneDoubled = deserializeGame(JSON.stringify(doubled))
    const spentWood = defaultCatalog.modules.reduce(
      (acc, m) =>
        acc +
        (saneDoubled.modules[m.id].done
          ? (m.recipe.madeira ?? 0)
          : (saneDoubled.modules[m.id].delivered.madeira ?? 0)),
      0,
    )
    expect(spentWood).toBeGreaterThan(0)
    expect(
      saneDoubled.stockpile.madeira +
        spentWood +
        saneDoubled.carrying.madeira,
    ).toBeLessThanOrEqual(112)

    const old = JSON.parse(serializeGame(createGame()))
    delete old.state.foodDays
    delete old.state.voyage
    // Vitória do selamento antigo (sem viagem) permanece.
    old.state.status = "vitoria"
    const loadedOld = deserializeGame(JSON.stringify(old))
    expect(loadedOld.foodDays).toBe(0)
    expect(loadedOld.voyage).toBeNull()
    expect(loadedOld.status).toBe("vitoria")
    // Derrota legítima do padrão (prazo estourado) permanece.
    old.state.status = "derrota"
    old.state.difficulty = "padrao"
    old.state.elapsedSeconds = defaultConfig.deadlineSeconds + 1
    expect(deserializeGame(JSON.stringify(old)).status).toBe("derrota")
  })
})

// Simulação completa do arco: asserções consolidadas em
// simulation.test.ts / simulation-historia.test.ts (rodada 9,
// sem duplicar a simulação pesada em cada arquivo).
