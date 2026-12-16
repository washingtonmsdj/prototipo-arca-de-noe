import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { createGame, createVoyage, defaultCatalog } from "../game"
import { CODEX_ENTRIES } from "./codexData"
import { emptyCodexProfile } from "./codex"
import {
  CONSTRUCTION_PERSIST_MS,
  CONSTRUCTION_UI_SYNC_MS,
  applyDoorOpen,
  applyGatherFood,
  applyHelperOrder,
  applyHelpOffer,
  applyInsideRound,
  applyPassage,
  applyPlayerWork,
  applyRation,
  applyTrade,
  applyTransport,
  constructionSyncDue,
  doorLeafOpen,
  gameplayUiSnapshot,
  hudAffordances,
  loadGameplayState,
  pushAchievementsToDesktop,
  serializeGameplayState,
  unlockCodexByIds,
} from "./gameplayBridge"

describe("ponte UI <-> contrato de gameplay (frente 4)", () => {
  it("slot sem envelope nasce jogo novo; envelope válido carrega; ilegível é declarado", () => {
    expect(loadGameplayState(null).source).toBe("novo")

    const state = createGame()
    state.foodDays = 42
    // Relógio alcançável: reunir a provisão custou tempo de obra.
    state.elapsedSeconds = 3600
    const loaded = loadGameplayState(serializeGameplayState(state))
    expect(loaded.source).toBe("save")
    expect(loaded.state.foodDays).toBe(42)

    const broken = loadGameplayState("{não é envelope")
    expect(broken.source).toBe("save-ilegivel")
    expect(broken.state.foodDays).toBe(0)
  })

  it("modo do novo jogo: história é o padrão e padrão escolhido sobrevive ao save", () => {
    // A escolha mora no título (GameShell) e chega ao createGame da
    // página; aqui trava-se o contrato que ela usa.
    expect(createGame().difficulty).toBe("historia")
    const standard = createGame(undefined, undefined, { difficulty: "padrao" })
    const loaded = loadGameplayState(serializeGameplayState(standard))
    expect(loaded.source).toBe("save")
    expect(loaded.state.difficulty).toBe("padrao")
  })

  it("snapshot lê objetivo/beat/códice reais do estado, sem prévia", () => {
    const fresh = gameplayUiSnapshot(createGame())
    expect(fresh.objective.id).toBe("preparar-canteiro")
    expect(fresh.objective.text).toContain("berços")
    expect(fresh.beat).toBe(1)
    expect(fresh.codexIds).toContain("jogo-reconstrucao")
    expect(fresh.voyage).toBeNull()
    expect(fresh.objectiveDetail).toContain("Obra 0%")

    const advanced = createGame()
    advanced.foodDays = 200
    advanced.embarkedGroups = ["grupo-inexistente-no-catalogo"]
    const snap = gameplayUiSnapshot(advanced)
    expect(snap.beat).toBe(8) // embarque começou (beatOf do contrato)
    expect(snap.codexIds).toContain("animais-alimento")
    expect(snap.codexIds).toContain("animais-sete-pares")
    expect(snap.achievements).toContain("primeiro_par")
  })

  it("HUD da viagem só existe com viagem real e deriva aves/rondas do estado", () => {
    const state = createGame()
    state.foodDays = 180
    state.voyage = createVoyage(undefined, 180)
    state.voyage.day = 277
    state.voyage.ravenSentDay = 263
    state.voyage.doveSendDays = [263, 277]
    state.voyage.oliveLeaf = true
    state.voyage.inside.currentRound = "entardecer"
    const snap = gameplayUiSnapshot(state)
    expect(snap.voyage?.voyageDay).toBe(277)
    expect(snap.voyage?.raven).toBe("foi-e-voltou")
    expect(snap.voyage?.doveSends).toEqual(["voltou", "folha-de-oliveira"])
    expect(snap.voyage?.doveWaitingDays).toBe(7)
    expect(snap.voyage?.roundsDone).toEqual(["amanhecer", "meio-dia"])
    expect(snap.voyage?.exited).toBeUndefined()
    expect(snap.beat).toBe(14)
    // Objetivo da ronda não vem da ponte: o do núcleo é PT e vazava
    // para o HUD em EN, por cima da leitura localizada (insideObjective).
    expect(snap.voyage).not.toHaveProperty("objective")

    // Terceiro envio sem retorno não apaga a folha do segundo:
    // o resultado é do dia de cada envio (sendDove), não do último.
    state.voyage.day = 314
    state.voyage.doveSendDays = [263, 277, 314]
    state.voyage.doveDidNotReturn = true
    const third = gameplayUiSnapshot(state)
    expect(third.voyage?.doveSends).toEqual([
      "voltou",
      "folha-de-oliveira",
      "nao-voltou",
    ])
    expect(third.voyage?.doveWaitingDays).toBeUndefined()

    // Terceiro envio que voltou também não promete espera: o núcleo
    // recusa um quarto envio (Gn 8:8-12), e depois da saída a
    // sequência das aves já encerrou.
    state.voyage.day = 284
    state.voyage.doveSendDays = [263, 270, 284]
    state.voyage.doveDidNotReturn = false
    expect(gameplayUiSnapshot(state).voyage?.doveWaitingDays).toBeUndefined()
    state.voyage.doveSendDays = [263, 284]
    state.voyage.exited = true
    const exited = gameplayUiSnapshot(state)
    expect(exited.voyage?.doveWaitingDays).toBeUndefined()
    // Depois da saída (Gn 8:15-19) o painel da viagem é a superfície
    // do altar/oferta/aliança: ele precisa saber que o ano dentro
    // acabou, senão segue mostrando ronda atual, tarefa nos cochos,
    // ração e energia como se a família ainda estivesse dentro.
    expect(exited.voyage?.exited).toBe(true)
    expect(exited.inside).toBeNull()
  })

  it("ronda só é cumprível na viagem em curso e antes da terra seca", () => {
    const state = createGame()
    state.foodDays = 180
    state.voyage = createVoyage(undefined, 180)
    state.voyage.day = 277
    const inside = gameplayUiSnapshot(state).inside
    expect(inside?.canPerform).toBe(true)
    expect(inside?.nextVigilId).toBeTruthy()

    // Terra seca (Gn 8:14): performInsideRound recusa — o snapshot
    // não promete ronda nem próxima vigília, só a leitura das
    // classes/família.
    state.voyage.day = 370
    const dry = gameplayUiSnapshot(state)
    expect(dry.inside).not.toBeNull()
    expect(dry.inside?.canPerform).toBe(false)
    expect(dry.inside?.nextVigilId).toBeNull()

    // Derrota na viagem idem: ano dentro fora de curso no núcleo.
    state.voyage.day = 100
    state.status = "derrota"
    const defeated = gameplayUiSnapshot(state).inside
    expect(defeated?.canPerform).toBe(false)
    expect(defeated?.nextVigilId).toBeNull()

    // A ração segue a mesma régua da ronda: sem ronda cumprível
    // (terra seca/derrota) não há consumo por vir e o seletor da
    // página vira só leitura — editar prometia efeito no estoque.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("canPerform\n                ? bridge(applyRation")
    expect(page).not.toContain("inside && !defeat")
  })

  it("HUD de embarque só antes de selar: na viagem e depois da saída ele some", () => {
    const state = createGame()
    state.embarkedGroups = [defaultCatalog.animalGroups[0].id]
    expect(gameplayUiSnapshot(state).embark).not.toBeNull()

    // Selada a arca, o embarque acabou: quem governa a tela é o HUD
    // da viagem — e depois da saída "todos a bordo" seria falso,
    // pois os grupos já foram soltos (Gn 8:15-19).
    state.foodDays = 180
    state.voyage = createVoyage(undefined, 180)
    expect(gameplayUiSnapshot(state).embark).toBeNull()
    state.voyage.exited = true
    expect(gameplayUiSnapshot(state).embark).toBeNull()
  })

  it("oferta de ajuda só aparece com o jogo em curso", () => {
    const state = createGame()
    state.society.pendingHelpOffer = "ferreiro"
    expect(gameplayUiSnapshot(state).helpOffer).not.toBeNull()
    // respondToHelpOffer exige o canteiro em curso (ensureYard):
    // na derrota a oferta não promete resposta que o núcleo recusa.
    state.status = "derrota"
    expect(gameplayUiSnapshot(state).helpOffer).toBeNull()
  })

  it("detalhe do objetivo segue a fase: prazo da obra não vaza para a viagem/fim", () => {
    // Antes de selar (padrão): obra, embarque, provisão e prazo.
    const before = createGame(undefined, undefined, { difficulty: "padrao" })
    before.foodDays = 200
    expect(gameplayUiSnapshot(before).objectiveDetail).toContain("prazo da obra")

    // Na viagem, só a provisão segue viva — sem obra/embarque/prazo.
    const sailing = createGame(undefined, undefined, { difficulty: "padrao" })
    sailing.foodDays = 123
    sailing.voyage = createVoyage(undefined, 123)
    const detail = gameplayUiSnapshot(sailing).objectiveDetail
    expect(detail).toContain("provisão 123 dias")
    expect(detail).not.toContain("Obra")
    expect(detail).not.toContain("prazo")

    // Epílogo e derrota: nenhuma pressão antiga no detalhe.
    sailing.voyage.exited = true
    expect(gameplayUiSnapshot(sailing).objectiveDetail).toBe("")
    const defeated = createGame(undefined, undefined, { difficulty: "padrao" })
    defeated.status = "derrota"
    expect(gameplayUiSnapshot(defeated).objectiveDetail).toBe("")
  })

  it("última hora do prazo lê em minutos, nunca \"0 h\"", () => {
    // floor(horas) zerava a leitura justamente na reta final da
    // derrota por prazo: 30 min restantes liam "prazo da obra: 0 h".
    const state = createGame(undefined, undefined, { difficulty: "padrao" })
    state.elapsedSeconds = 24 * 3600 - 1800
    const detail = gameplayUiSnapshot(state).objectiveDetail
    expect(detail).toContain("prazo da obra: 30 min de jogo")
    expect(detail).not.toContain("0 h")
    expect(gameplayUiSnapshot(state, "en-US").objectiveDetail)
      .toContain("building deadline: 30 min of play")
    // Último minuto parcial ainda é 1 min, não 0.
    state.elapsedSeconds = 24 * 3600 - 30
    expect(gameplayUiSnapshot(state).objectiveDetail)
      .toContain("prazo da obra: 1 min de jogo")
    // Acima de uma hora, a leitura em horas segue como antes.
    state.elapsedSeconds = 0
    expect(gameplayUiSnapshot(state).objectiveDetail)
      .toContain("prazo da obra: 24 h de jogo")
  })

  it("última hora do prazo é sinal do snapshot, só antes de selar no padrão", () => {
    // O selo do HUD nasce deste sinal: última hora no padrão,
    // antes de selar. História não tem prazo; na viagem e na
    // derrota o prazo da obra não é mais a pressão vigente.
    const state = createGame(undefined, undefined, { difficulty: "padrao" })
    state.elapsedSeconds = 24 * 3600 - 1800
    expect(gameplayUiSnapshot(state).deadlineSoon).toBe(true)
    state.elapsedSeconds = 0
    expect(gameplayUiSnapshot(state).deadlineSoon).toBe(false)
    const story = createGame(undefined, undefined, { difficulty: "historia" })
    story.elapsedSeconds = 24 * 3600 - 1800
    expect(gameplayUiSnapshot(story).deadlineSoon).toBe(false)
    const sailing = createGame(undefined, undefined, { difficulty: "padrao" })
    sailing.elapsedSeconds = 24 * 3600 - 1800
    sailing.voyage = createVoyage(undefined, 123)
    expect(gameplayUiSnapshot(sailing).deadlineSoon).toBe(false)
    const defeated = createGame(undefined, undefined, { difficulty: "padrao" })
    defeated.elapsedSeconds = 24 * 3600 - 1800
    defeated.status = "derrota"
    expect(gameplayUiSnapshot(defeated).deadlineSoon).toBe(false)
  })

  it("provisão crítica é sinal do snapshot, só na viagem antes da terra seca", () => {
    // O selo do HUD nasce deste sinal: provisão crítica/vazia
    // (mesma régua do sinal do painel da viagem, <15 dias) com a
    // espera ainda correndo. Antes de selar é estoque a reunir,
    // não pressão da viagem; terra seca/saída/derrota encerram.
    const sailing = createGame(undefined, undefined, { difficulty: "padrao" })
    sailing.voyage = createVoyage(undefined, 200)
    sailing.foodDays = 14
    expect(gameplayUiSnapshot(sailing).foodCritical).toBe(true)
    sailing.foodDays = 15
    expect(gameplayUiSnapshot(sailing).foodCritical).toBe(false)
    sailing.foodDays = 0
    expect(gameplayUiSnapshot(sailing).foodCritical).toBe(true)
    sailing.voyage.day = 370
    expect(gameplayUiSnapshot(sailing).foodCritical).toBe(false)
    sailing.voyage.day = 100
    sailing.voyage.exited = true
    expect(gameplayUiSnapshot(sailing).foodCritical).toBe(false)
    sailing.voyage.exited = false
    sailing.status = "derrota"
    expect(gameplayUiSnapshot(sailing).foodCritical).toBe(false)
    const building = createGame(undefined, undefined, { difficulty: "padrao" })
    building.foodDays = 0
    expect(gameplayUiSnapshot(building).foodCritical).toBe(false)
  })

  it("cuidado urgente é sinal do snapshot, só na viagem com ronda cumprível", () => {
    // O selo do HUD nasce deste sinal: sinal urgente de cuidado
    // (doença/quarentena, tom do painel da viagem) com a ronda
    // ainda cumprível. Atenção rotineira não avisa; terra
    // seca/saída/derrota encerram o ano dentro.
    const sailing = createGame(undefined, undefined, { difficulty: "padrao" })
    sailing.voyage = createVoyage(undefined, 200)
    const care = sailing.voyage.inside.classes.aves
    expect(gameplayUiSnapshot(sailing).careUrgent).toBe(false)
    care.signal = "inquietos"
    expect(gameplayUiSnapshot(sailing).careUrgent).toBe(false)
    care.signal = "sinal_de_doenca"
    expect(gameplayUiSnapshot(sailing).careUrgent).toBe(true)
    care.signal = "em_quarentena"
    expect(gameplayUiSnapshot(sailing).careUrgent).toBe(true)
    sailing.voyage.day = 370
    expect(gameplayUiSnapshot(sailing).careUrgent).toBe(false)
    sailing.voyage.day = 100
    sailing.voyage.exited = true
    expect(gameplayUiSnapshot(sailing).careUrgent).toBe(false)
    sailing.voyage.exited = false
    sailing.status = "derrota"
    expect(gameplayUiSnapshot(sailing).careUrgent).toBe(false)
    const building = createGame(undefined, undefined, { difficulty: "padrao" })
    expect(gameplayUiSnapshot(building).careUrgent).toBe(false)
  })

  it("família exausta é sinal do snapshot, só na viagem com ronda cumprível", () => {
    // O selo do HUD nasce deste sinal: alguém exausto (a vigília
    // cobra, a capacidade da ronda cai) com a ronda ainda
    // cumprível — refeição e descanso são a decisão. Cansaço
    // rotineiro não avisa; terra seca/saída/derrota encerram.
    const sailing = createGame(undefined, undefined, { difficulty: "padrao" })
    sailing.voyage = createVoyage(undefined, 200)
    const person = sailing.voyage.inside.people[0]
    expect(gameplayUiSnapshot(sailing).familyExhausted).toBe(false)
    person.rest = "cansado"
    expect(gameplayUiSnapshot(sailing).familyExhausted).toBe(false)
    person.rest = "exausto"
    expect(gameplayUiSnapshot(sailing).familyExhausted).toBe(true)
    sailing.voyage.day = 370
    expect(gameplayUiSnapshot(sailing).familyExhausted).toBe(false)
    sailing.voyage.day = 100
    sailing.voyage.exited = true
    expect(gameplayUiSnapshot(sailing).familyExhausted).toBe(false)
    sailing.voyage.exited = false
    sailing.status = "derrota"
    expect(gameplayUiSnapshot(sailing).familyExhausted).toBe(false)
    const building = createGame(undefined, undefined, { difficulty: "padrao" })
    expect(gameplayUiSnapshot(building).familyExhausted).toBe(false)
  })

  it("compostagem atrasada é sinal do snapshot, só na viagem com ronda cumprível", () => {
    // O selo do HUD nasce deste sinal: compostagem atrasada ou
    // pedindo substrato seco (estado do painel da viagem) com a
    // ronda ainda cumprível — limpeza e substrato são a decisão.
    // Em dia não avisa; terra seca/saída/derrota encerram.
    const sailing = createGame(undefined, undefined, { difficulty: "padrao" })
    sailing.voyage = createVoyage(undefined, 200)
    const inside = sailing.voyage.inside
    expect(gameplayUiSnapshot(sailing).compostLate).toBe(false)
    inside.wasteLoad = 3
    expect(gameplayUiSnapshot(sailing).compostLate).toBe(true)
    inside.wasteLoad = 6
    expect(gameplayUiSnapshot(sailing).compostLate).toBe(true)
    sailing.voyage.day = 370
    expect(gameplayUiSnapshot(sailing).compostLate).toBe(false)
    sailing.voyage.day = 100
    sailing.voyage.exited = true
    expect(gameplayUiSnapshot(sailing).compostLate).toBe(false)
    sailing.voyage.exited = false
    sailing.status = "derrota"
    expect(gameplayUiSnapshot(sailing).compostLate).toBe(false)
    const building = createGame(undefined, undefined, { difficulty: "padrao" })
    expect(gameplayUiSnapshot(building).compostLate).toBe(false)
  })

  it("ração dos carnívoros baixa é sinal do snapshot, só na viagem com ronda cumprível", () => {
    // O selo do HUD nasce deste sinal: estoque baixo/esgotado
    // (estado do painel da viagem) com a ronda ainda cumprível
    // — a ração é a decisão. Suficiente não avisa; terra
    // seca/saída/derrota encerram.
    const sailing = createGame(undefined, undefined, { difficulty: "padrao" })
    sailing.voyage = createVoyage(undefined, 200)
    const inside = sailing.voyage.inside
    expect(gameplayUiSnapshot(sailing).carnivoreLow).toBe(false)
    inside.carnivoreRationDays = 7
    expect(gameplayUiSnapshot(sailing).carnivoreLow).toBe(true)
    inside.carnivoreRationDays = 0
    expect(gameplayUiSnapshot(sailing).carnivoreLow).toBe(true)
    sailing.voyage.day = 370
    expect(gameplayUiSnapshot(sailing).carnivoreLow).toBe(false)
    sailing.voyage.day = 100
    sailing.voyage.exited = true
    expect(gameplayUiSnapshot(sailing).carnivoreLow).toBe(false)
    sailing.voyage.exited = false
    sailing.status = "derrota"
    expect(gameplayUiSnapshot(sailing).carnivoreLow).toBe(false)
    const building = createGame(undefined, undefined, { difficulty: "padrao" })
    expect(gameplayUiSnapshot(building).carnivoreLow).toBe(false)
  })

  it("porta/aviários do HUD seguem a fase: selada na viagem, sem atalho p/ fora", () => {
    // Arca finalizada (sem modo construção): exploração livre, como antes.
    expect(hudAffordances("preparacao", false, false))
      .toEqual({ door: true, aviaries: true })
    // Save selado/derrotado com o modo desligado idem: a cena é a
    // arca finalizada no vale (objetivo/planta/fim já seguem ela),
    // então a porta abre p/ explorar e o atalho existe — a selagem
    // do save só governa com o modo ligado (Gn 7:16, abaixo).
    expect(hudAffordances("viagem", false, true))
      .toEqual({ door: true, aviaries: true })
    expect(hudAffordances("prazo_esgotado", false, true))
      .toEqual({ door: true, aviaries: true })
    expect(hudAffordances("epilogo", false, true))
      .toEqual({ door: true, aviaries: true })
    // Construção cedo: sem porta construída nem interior de pé.
    expect(hudAffordances("casco", true, false))
      .toEqual({ door: false, aviaries: false })
    expect(hudAffordances("fechamento", true, true))
      .toEqual({ door: true, aviaries: false })
    expect(hudAffordances("embarque", true, true))
      .toEqual({ door: true, aviaries: true })
    // Viagem: porta selada (Gn 7:16) e atalho não sai da arca.
    expect(hudAffordances("viagem", true, true))
      .toEqual({ door: false, aviaries: false })
    // Saída/aliança: arca visitável de novo; derrota: nada.
    expect(hudAffordances("epilogo", true, true))
      .toEqual({ door: true, aviaries: true })
    expect(hudAffordances("prazo_esgotado", true, true))
      .toEqual({ door: false, aviaries: false })
    // A página consome a affordance também no valor mostrado: aviários
    // salvos não teleportam cena/HUD na viagem selada/derrota (o chip
    // some junto e o jogador ficaria preso nos aviários).
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).not.toContain("birds={birds}")
    expect(page.match(/birds=\{shownBirds\}/g)).toHaveLength(2)
    // Abrir pelo HUD/E sincroniza o núcleo pela ponte: fora do tick
    // da cena, a folha animava mas doorOpen seguia fechado — a
    // conquista porta_aberta e o bloqueador de embarque liam fechada.
    expect(page).toContain("applyDoorOpen(current, next, constructionMode)")
  })

  it("porta aberta pelo HUD sincroniza o núcleo; recusa só anima a folha", () => {
    const built = createGame()
    built.modules["PORTA"].done = true
    // Fora do modo construção a exploração da finalizada não avança
    // a história: abrir a folha não sincroniza o núcleo nem
    // destrava a conquista porta_aberta do save.
    expect(applyDoorOpen(built, true, false)).toBe(built)
    expect(gameplayUiSnapshot(built).achievements)
      .not.toContain("porta_aberta")
    const opened = applyDoorOpen(built, true, true)
    expect(opened.doorOpen).toBe(true)
    expect(built.doorOpen).toBe(false)
    expect(gameplayUiSnapshot(opened).achievements).toContain("porta_aberta")
    expect(applyDoorOpen(opened, false, true).doorOpen).toBe(false)

    // Antes da porta construída (exploração da arca finalizada) e na
    // viagem selada (quem fechou foi Deus, Gn 7:16), o núcleo recusa
    // e o estado volta intacto — a folha é só animação da cena.
    const fresh = createGame()
    expect(applyDoorOpen(fresh, true, true)).toBe(fresh)
    const sailing = createGame()
    sailing.modules["PORTA"].done = true
    sailing.foodDays = 180
    sailing.voyage = createVoyage(undefined, 180)
    expect(applyDoorOpen(sailing, true, true)).toBe(sailing)

    // Folha salva na exploração não vaza p/ a construção: explorar a
    // finalizada grava a folha aberta no save sem sincronizar o
    // núcleo; religar o modo (ou continuar com ele ligado) nascia
    // com a folha aberta e o núcleo fechado — embarque bloqueado
    // atrás de porta visivelmente aberta, e o toggle seguinte
    // "fechava" o que o núcleo já lia fechado. Com o modo, a folha
    // nasce do núcleo; fora dele, vale a folha salva da exploração.
    expect(doorLeafOpen(built, true, true)).toBe(false)
    expect(doorLeafOpen(opened, false, true)).toBe(true)
    expect(doorLeafOpen(built, true, false)).toBe(true)
    expect(doorLeafOpen(opened, false, false)).toBe(false)
    // A página usa a mesma régua na abertura, ao adotar save e ao
    // trocar o modo.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page.match(/doorLeafOpen\(/g)).toHaveLength(3)
  })

  it("códice desbloqueia pelos IDs do contrato, idempotente, para o toast", () => {
    const ids = gameplayUiSnapshot(createGame()).codexIds
    const first = unlockCodexByIds(emptyCodexProfile(), CODEX_ENTRIES, ids)
    expect(first.newlyUnlocked.length).toBeGreaterThan(0)
    expect(first.newlyUnlocked.every(entry => ids.includes(entry.id))).toBe(true)

    const again = unlockCodexByIds(first.profile, CODEX_ENTRIES, ids)
    expect(again.newlyUnlocked).toEqual([])
    expect(again.profile).toBe(first.profile)

    const unknown = unlockCodexByIds(first.profile, CODEX_ENTRIES, ["id-que-nao-existe"])
    expect(unknown.newlyUnlocked).toEqual([])
  })

  it("ordem passa pelo núcleo, persiste no envelope e erro não quebra", () => {
    const state = createGame()
    const ordered = applyHelperOrder(state, "sem", "coletar_madeira")
    expect(ordered.error).toBeNull()
    expect(ordered.state.helpers.find(h => h.id === "sem")?.order).toBe("coletar_madeira")
    // Estado original intacto (ação do núcleo é pura).
    expect(state.helpers.find(h => h.id === "sem")?.order).toBe("ocioso")

    const reloaded = loadGameplayState(serializeGameplayState(ordered.state))
    expect(reloaded.state.helpers.find(h => h.id === "sem")?.order).toBe("coletar_madeira")

    const refused = applyHelperOrder(state, "ninguem", "trabalhar")
    expect(refused.error).toBeTruthy()
    expect(refused.state).toBe(state)
  })

  it("recusas ao jogador não vazam jargão interno (Agente 3)", () => {
    const state = createGame()
    const errors = [
      applyHelperOrder(state, "ninguem", "trabalhar").error,
      applyInsideRound(state, []).error,
      applyGatherFood(state, -1).error,
    ]
    for (const error of errors) {
      expect(error).toBeTruthy()
      expect(error).not.toMatch(/núcleo|contrato|beat|tick|gameplay/i)
    }
  })

  it("recusa mostra o motivo específico no idioma da casca (Agente 3)", () => {
    const state = createGame()
    // PT idêntico à mensagem da regra; EN traduz só a exibição.
    expect(applyHelperOrder(state, "ninguem", "trabalhar").error).toBe(
      "Ajudante desconhecido: ninguem",
    )
    expect(applyHelperOrder(state, "ninguem", "trabalhar", "en-US").error).toBe(
      "Unknown helper: ninguem",
    )
    expect(applyInsideRound(state, []).error).toBe("O ano dentro não está em curso.")
    expect(applyInsideRound(state, [], "en-US").error).toBe(
      "The year inside is not under way.",
    )
    expect(applyGatherFood(state, -1).error).toBe(
      "Lote de alimento: 1 a 30 dias de provisão.",
    )
    expect(applyGatherFood(state, -1, "en-US").error).toBe(
      "Food batch: 1 to 30 days of provision.",
    )
    // Nenhuma recusa EN vaza a frase PT da regra.
    for (const error of [
      applyHelperOrder(state, "ninguem", "trabalhar", "en-US").error,
      applyInsideRound(state, [], "en-US").error,
      applyGatherFood(state, -1, "en-US").error,
    ]) {
      expect(error).not.toMatch(/desconhecido|não está|provisão/i)
    }
  })

  it("recusa EN localiza pelo código estável, não pela frase PT (Agente 3)", () => {
    const sailing = createGame()
    sailing.foodDays = 200
    sailing.voyage = createVoyage(undefined, 200)
    // Capacidade vem do detail da recusa, sem parse do texto PT.
    expect(applyInsideRound(sailing, [], "en-US").error).toMatch(
      /^Choose 1 to \d+ priorities for this round\.$/,
    )
    expect(
      applyInsideRound(sailing, ["tarefa-x" as never], "en-US").error,
    ).toBe("Unknown task: tarefa-x")
    expect(applyGatherFood(sailing, 5, "en-US").error).toBe(
      "Food is stored before sealing the ark.",
    )
    const ended = createGame()
    ended.status = "vitoria"
    expect(applyHelperOrder(ended, "sem", "trabalhar", "en-US").error).toBe(
      "The game has already ended.",
    )
    // PT segue idêntico à mensagem da regra.
    expect(applyInsideRound(sailing, []).error).toMatch(
      /^Escolha de 1 a \d+ prioridades para esta ronda\.$/,
    )
  })

  it("ração é decisão do jogador pela ponte; fora da viagem recusa localizada (Agente 3)", () => {
    const sailing = createGame()
    sailing.foodDays = 200
    sailing.voyage = createVoyage(undefined, 200)
    const changed = applyRation(sailing, "racionada")
    expect(changed.error).toBeNull()
    expect(changed.state.voyage?.ration).toBe("racionada")
    // Estado original não muda (núcleo clona).
    expect(sailing.voyage.ration).toBe("normal")
    const ashore = createGame()
    expect(applyRation(ashore, "generosa").error).toBe(
      "A viagem não está em curso.",
    )
    expect(applyRation(ashore, "generosa", "en-US").error).toBe(
      "The voyage is not under way.",
    )
    expect(applyRation(ashore, "generosa").state).toBe(ashore)
    // Depois da saída a ração não se define mais: recusa localizada,
    // estado original intacto (o seletor da página vira só leitura).
    sailing.voyage.exited = true
    expect(applyRation(sailing, "generosa").error).toBe("Já saíram da arca.")
    expect(applyRation(sailing, "generosa", "en-US").error).toBe(
      "The voyage is not under way.",
    )
    expect(applyRation(sailing, "generosa").state).toBe(sailing)
  })

  it("oferta de ajuda pendente é respondível pela ponte; sem oferta, null (Agente 3)", () => {
    const state = createGame()
    expect(gameplayUiSnapshot(state).helpOffer).toBeNull()
    state.society.pendingHelpOffer = "ferreiro"
    state.foodDays = 10
    const offer = gameplayUiSnapshot(state).helpOffer
    expect(offer).toEqual({ cost: 2, wood: 20, bitumen: 4, canAccept: true })
    const accepted = applyHelpOffer(state, true)
    expect(accepted.error).toBeNull()
    expect(accepted.state.foodDays).toBe(8)
    expect(accepted.state.stockpile.madeira).toBe(state.stockpile.madeira + 20)
    expect(gameplayUiSnapshot(accepted.state).helpOffer).toBeNull()
    // Recusar não custa nem rende; original intacto (núcleo clona).
    const refused = applyHelpOffer(state, false)
    expect(refused.error).toBeNull()
    expect(refused.state.foodDays).toBe(10)
    expect(state.society.pendingHelpOffer).toBe("ferreiro")
    // Sem provisão: recusa localizada, estado original devolvido.
    const poor = createGame()
    poor.society.pendingHelpOffer = "ferreiro"
    // Aceitar sem provisão é recusa do núcleo: snapshot declara, p/
    // o painel desabilitar aceitar (recusar segue cabível).
    expect(gameplayUiSnapshot(poor).helpOffer?.canAccept).toBe(false)
    expect(applyHelpOffer(poor, true).error).toContain("2 dias de provisão")
    expect(applyHelpOffer(poor, true, "en-US").error).toBe(
      "Not enough provision: 2 days of food are needed.",
    )
    expect(applyHelpOffer(poor, true).state).toBe(poor)
    expect(applyHelpOffer(createGame(), true, "en-US").error).toBe(
      "No help offer is waiting.",
    )
  })

  it("escambo vigente é trocável pela ponte; esgotado/sem estoque recusa localizado (Agente 3)", () => {
    const state = createGame()
    state.stockpile.madeira = 24
    const offers = gameplayUiSnapshot(state).trades
    expect(offers).toHaveLength(3)
    expect(offers[0]).toMatchObject({
      id: "ferreiro-betume",
      give: { resource: "madeira", amount: 8 },
      receive: { resource: "betume", amount: 6 },
      remaining: 3,
      minutes: 10,
      can: true,
    })
    const traded = applyTrade(state, "ferreiro-betume")
    expect(traded.error).toBeNull()
    expect(traded.state.stockpile).toEqual({ madeira: 16, betume: 6 })
    expect(gameplayUiSnapshot(traded.state).trades[0].remaining).toBe(2)
    // Original intacto (núcleo clona); sem estoque, recusa PT/EN.
    expect(state.stockpile).toEqual({ madeira: 24, betume: 0 })
    const broke = createGame()
    // Sem o que entregar, a troca nasce desabilitada no snapshot.
    expect(
      gameplayUiSnapshot(broke).trades.find(o => o.id === "ferreiro-betume")?.can,
    ).toBe(false)
    expect(applyTrade(broke, "ferreiro-betume").error).toContain("exige 8")
    expect(applyTrade(broke, "ferreiro-betume", "en-US").error).toBe(
      "Not enough in stock for that.",
    )
    expect(applyTrade(broke, "ferreiro-betume").state).toBe(broke)
    expect(applyTrade(broke, "troca-que-nao-existe", "en-US").error).toBe(
      "This trade is no longer available.",
    )
    // Esgotado some do snapshot; na viagem não há escambo.
    let spent = traded.state
    spent = applyTrade(spent, "ferreiro-betume").state
    spent = applyTrade(spent, "ferreiro-betume").state
    expect(gameplayUiSnapshot(spent).trades.map(o => o.id)).not.toContain(
      "ferreiro-betume",
    )
    const sailing = createGame()
    sailing.voyage = createVoyage(undefined, 180)
    expect(gameplayUiSnapshot(sailing).trades).toEqual([])
  })

  it("tick sincroniza UI e save em cadência limitada, não a cada frame", () => {
    // Primeira sincronização sempre devida; depois só no intervalo.
    expect(constructionSyncDue(null, 0, CONSTRUCTION_UI_SYNC_MS)).toBe(true)
    expect(constructionSyncDue(1000, 1000 + CONSTRUCTION_UI_SYNC_MS - 1, CONSTRUCTION_UI_SYNC_MS)).toBe(false)
    expect(constructionSyncDue(1000, 1000 + CONSTRUCTION_UI_SYNC_MS, CONSTRUCTION_UI_SYNC_MS)).toBe(true)
    // Save é bem menos frequente que a UI, mas ainda periódico.
    expect(CONSTRUCTION_PERSIST_MS).toBeGreaterThan(CONSTRUCTION_UI_SYNC_MS)
    expect(constructionSyncDue(0, CONSTRUCTION_PERSIST_MS - 1, CONSTRUCTION_PERSIST_MS)).toBe(false)
    expect(constructionSyncDue(0, CONSTRUCTION_PERSIST_MS, CONSTRUCTION_PERSIST_MS)).toBe(true)
  })

  it("conquistas vão à ponte desktop uma vez por sessão; sem ponte, nada finge", () => {
    const state = createGame()
    state.embarkedGroups = ["grupo-inexistente-no-catalogo"]
    const snap = gameplayUiSnapshot(state)

    expect(pushAchievementsToDesktop(snap, new Set(), null)).toBe(false)

    const unlocked: string[] = []
    const stats: [string, number][] = []
    const bridge = {
      unlockAchievement: (name: string) => {
        unlocked.push(name)
        return Promise.resolve()
      },
      setStat: (name: string, value: number) => {
        stats.push([name, value])
        return Promise.resolve()
      },
    }
    const sent = new Set<string>()
    expect(pushAchievementsToDesktop(snap, sent, bridge)).toBe(true)
    expect(unlocked).toContain("primeiro_par")
    expect(stats.length).toBeGreaterThan(0)

    pushAchievementsToDesktop(snap, sent, bridge)
    expect(unlocked.filter(id => id === "primeiro_par")).toHaveLength(1)
  })

  it("estatística enviada à ponte não regride ao trocar de slot na sessão", async () => {
    const stats: [string, number][] = []
    let failNext = false
    const bridge = {
      setStat: (name: string, value: number) => {
        stats.push([name, value])
        return failNext
          ? Promise.reject(new Error("ponte fora"))
          : Promise.resolve()
      },
    }
    const sent = new Set<string>()
    const sentStats = new Map<string, number>()
    const snap = (pecas: number) => ({
      achievements: [],
      stats: { pecas_colocadas: pecas },
    })

    // Slot adiantado, depois slot novo: a stat da Steam é o pico da
    // sessão — o valor menor do slot novo não pode sobrescrevê-la.
    pushAchievementsToDesktop(snap(120), sent, bridge, sentStats)
    pushAchievementsToDesktop(snap(0), sent, bridge, sentStats)
    pushAchievementsToDesktop(snap(120), sent, bridge, sentStats)
    expect(stats).toEqual([["pecas_colocadas", 120]])

    // Falha na ponte não marca como enviada: o próximo push repete.
    failNext = true
    pushAchievementsToDesktop(snap(121), sent, bridge, sentStats)
    await Promise.resolve()
    failNext = false
    pushAchievementsToDesktop(snap(121), sent, bridge, sentStats)
    expect(stats).toEqual([
      ["pecas_colocadas", 120],
      ["pecas_colocadas", 121],
      ["pecas_colocadas", 121],
    ])
  })

  it("falha da ponte repete sozinha, sem esperar a assinatura mudar", async () => {
    vi.useFakeTimers()
    try {
      const calls: string[] = []
      let failures = 2
      const bridge = {
        unlockAchievement: (name: string) => {
          calls.push(`unlock:${name}`)
          return failures-- > 0
            ? Promise.reject(new Error("ponte fora"))
            : Promise.resolve()
        },
        setStat: (name: string, value: number) => {
          calls.push(`stat:${name}=${value}`)
          return Promise.resolve()
        },
      }
      const sent = new Set<string>()
      const sentStats = new Map<string, number>()
      // A página só empurra quando a assinatura muda: jogador parado
      // ou pausado não gera push novo — a repetição tem de nascer
      // da própria falha, com teto de tentativas.
      pushAchievementsToDesktop(
        { achievements: ["primeiro_par"], stats: { pecas_colocadas: 7 } },
        sent,
        bridge,
        sentStats,
      )
      await vi.advanceTimersByTimeAsync(60_000)
      expect(calls).toEqual([
        "unlock:primeiro_par",
        "stat:pecas_colocadas=7",
        "unlock:primeiro_par",
        "unlock:primeiro_par",
      ])
      expect(sent.has("primeiro_par")).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it("transporte é jogável pela ponte: trenó, carro e desatolar (Agente 3)", () => {
    const state = createGame()
    // 76/379 módulos = 20% da obra: libera trenó (10%) e carro (20%).
    Object.values(state.modules).slice(0, 76).forEach(m => { m.done = true })
    state.stockpile = { madeira: 100, betume: 10 }
    const snap = gameplayUiSnapshot(state)
    expect(snap.transport).toMatchObject({
      tier: "ombro", capacity: 16, progress: 20, stuckMinutes: null,
    })
    expect(snap.transport?.options).toEqual([{
      id: "treno", wood: 8, bitumen: 0, foodDays: 0,
      minutes: 7.5, unlock: 10, capacity: 20, can: true,
    }])
    const sled = applyTransport(state, "treno")
    expect(sled.error).toBeNull()
    expect(sled.state.logistics.transportTier).toBe("treno_jumento")
    expect(sled.state.stockpile.madeira).toBe(92)
    expect(state.logistics.transportTier).toBe("ombro")
    expect(gameplayUiSnapshot(sled.state).transport?.options.map(o => o.id))
      .toEqual(["carro-construir", "carro-troca"])
    const cart = applyTransport(sled.state, "carro-construir")
    expect(cart.error).toBeNull()
    expect(cart.state.logistics).toMatchObject({
      transportTier: "carro_bois", oxCartStatus: "pronto",
    })
    expect(gameplayUiSnapshot(cart.state).transport?.options).toEqual([])
    cart.state.logistics.oxCartStatus = "atolado"
    expect(gameplayUiSnapshot(cart.state).transport).toMatchObject({
      stuckMinutes: 8,
    })
    const freed = applyTransport(cart.state, "desatolar")
    expect(freed.error).toBeNull()
    expect(freed.state.logistics.oxCartStatus).toBe("pronto")
    // Travado/sem estoque: recusa localizada PT/EN, original intacto.
    const early = createGame()
    early.stockpile.madeira = 100
    // Antes do desbloqueio (ou sem estoque) a opção nasce
    // desabilitada: o painel não promete a recusa do núcleo.
    expect(gameplayUiSnapshot(early).transport?.options[0].can).toBe(false)
    const unlockedBroke = createGame()
    Object.values(unlockedBroke.modules).slice(0, 76)
      .forEach(m => { m.done = true })
    expect(
      gameplayUiSnapshot(unlockedBroke).transport?.options[0].can,
    ).toBe(false)
    expect(applyTransport(early, "treno").error).toContain("meio da obra")
    expect(applyTransport(early, "treno", "en-US").error).toBe(
      "That transport is not available yet.",
    )
    expect(applyTransport(early, "treno").state).toBe(early)
    const sailing = createGame()
    sailing.voyage = createVoyage(undefined, 180)
    expect(gameplayUiSnapshot(sailing).transport).toBeNull()
  })

  it("passagens do arco são jogáveis pela ponte: entrar, sair, altar, oferta, aliança (Agente 3)", () => {
    // Sem obra/embarque/provisão nenhuma passagem é oferecida e a
    // recusa da entrada é localizada pelo código estável.
    const early = createGame()
    expect(gameplayUiSnapshot(early).passage).toBeNull()
    expect(applyPassage(early, "entrar").error).toContain("porta")
    expect(applyPassage(early, "entrar", "en-US").error).toBe(
      "The door has not been built yet.",
    )
    expect(applyPassage(early, "entrar").state).toBe(early)

    // Tudo pronto: a passagem oferecida é entrar; a família entra e
    // a viagem começa (quem fecha a porta é Deus, Gn 7:16).
    const ready = createGame()
    Object.values(ready.modules).forEach(m => { m.done = true })
    ready.embarkedGroups = defaultCatalog.animalGroups.map(g => g.id)
    ready.foodDays = 370
    expect(gameplayUiSnapshot(ready).passage).toBe("entrar")
    const entered = applyPassage(ready, "entrar")
    expect(entered.error).toBeNull()
    expect(entered.state.voyage).not.toBeNull()
    expect(entered.state.doorOpen).toBe(false)
    expect(ready.voyage).toBeNull()
    // Na viagem em curso não há passagem; sair cedo recusa localizado.
    expect(gameplayUiSnapshot(entered.state).passage).toBeNull()
    expect(applyPassage(entered.state, "sair", "en-US").error).toBe(
      "That passage is not yet possible.",
    )
    expect(applyPassage(entered.state, "sair").state).toBe(entered.state)

    // Terra seca: sair -> altar -> oferta (38 grupos) -> aliança.
    const dry = entered.state
    dry.voyage!.day = 370
    expect(gameplayUiSnapshot(dry).passage).toBe("sair")
    const exited = applyPassage(dry, "sair")
    expect(exited.error).toBeNull()
    expect(gameplayUiSnapshot(exited.state).passage).toBe("altar")
    const altar = applyPassage(exited.state, "altar")
    expect(altar.error).toBeNull()
    expect(gameplayUiSnapshot(altar.state).passage).toBe("oferta")
    const offered = applyPassage(altar.state, "oferta")
    expect(offered.error).toBeNull()
    expect(offered.state.voyage!.offeredGroups).toHaveLength(38)
    expect(gameplayUiSnapshot(offered.state).passage).toBe("alianca")
    const covenant = applyPassage(offered.state, "alianca")
    expect(covenant.error).toBeNull()
    expect(covenant.state.status).toBe("vitoria")
    expect(covenant.state.voyage!.covenant).toBe(true)
    expect(gameplayUiSnapshot(covenant.state).passage).toBeNull()
  })
  it("trabalho do Noé é jogável pela ponte: coletar, depositar, entregar, trabalhar (Agente 3)", () => {
    const fresh = createGame()
    const snap = gameplayUiSnapshot(fresh).playerWork
    // Primeiras chuvas: madeira úmida pesa mais e a capacidade de
    // coletar madeira cai p/ 19 (harvestTree), betume segue em 20.
    expect(snap).toMatchObject({
      carrying: 0, capacity: 20, woodCapacity: 19, trees: 190,
    })
    // Sem estoque do que falta ao módulo em foco, entregar não é
    // prometido: deliverMaterial recusaria (estoque_insuficiente).
    expect(snap?.deliver).toBeNull()
    expect(snap?.work).toBeNull()
    // Entregar sem estoque recusa localizado, original intacto.
    expect(applyPlayerWork(fresh, "entregar").error).toContain("estoque")
    expect(applyPlayerWork(fresh, "entregar", "en-US").error).toBe(
      "Not enough in stock for that.",
    )
    expect(applyPlayerWork(fresh, "entregar").state).toBe(fresh)

    const wood = applyPlayerWork(fresh, "madeira")
    expect(wood.error).toBeNull()
    expect(wood.state.carrying.madeira).toBe(16)
    expect(wood.state.treesStanding).toBe(189)
    const pitch = applyPlayerWork(wood.state, "betume")
    expect(pitch.state.carrying.betume).toBe(4)
    // Carga cheia recusa localizado PT/EN, sem alterar o estado.
    expect(applyPlayerWork(pitch.state, "madeira").error).toContain("Carga cheia")
    expect(applyPlayerWork(pitch.state, "madeira", "en-US").error).toBe(
      "Your load is full: deposit it in the stockpile.",
    )
    expect(applyPlayerWork(pitch.state, "madeira").state).toBe(pitch.state)

    const deposited = applyPlayerWork(pitch.state, "depositar")
    expect(deposited.state.carrying).toEqual({ madeira: 0, betume: 0 })
    expect(deposited.state.stockpile).toEqual({ madeira: 16, betume: 4 })
    // Com estoque do que falta, entregar volta a ser cabível.
    expect(gameplayUiSnapshot(deposited.state).playerWork?.deliver)
      .not.toBeNull()
    const delivered = applyPlayerWork(deposited.state, "entregar")
    expect(delivered.error).toBeNull()
    expect(delivered.state.stockpile.madeira).toBeLessThan(16)
    const readyId = gameplayUiSnapshot(delivered.state).playerWork?.work
    expect(readyId).not.toBeNull()
    const worked = applyPlayerWork(delivered.state, "trabalhar")
    expect(worked.error).toBeNull()
    expect(worked.state.modules[readyId!].done).toBe(true)

    const sailing = createGame()
    sailing.voyage = createVoyage(undefined, 180)
    expect(gameplayUiSnapshot(sailing).playerWork).toBeNull()
  })
  it("entregar mira além dos 10 em foco: foco cheio de prontos não trava a entrega (Agente 3)", () => {
    const state = createGame()
    // Dez berços com a receita entregue ocupam todo o foco do painel
    // (pronto > recebendo/fantasma); o 11º segue recebendo material.
    for (let i = 0; i < 10; i++) {
      state.modules[`BERCO_0${i}`].delivered = { madeira: 4 }
    }
    state.stockpile.madeira = 4
    const snap = gameplayUiSnapshot(state)
    expect(snap.work?.focus.every(m => m.missingWood === 0)).toBe(true)
    expect(snap.playerWork?.deliver).toBe("BERCO_10")
    const delivered = applyPlayerWork(state, "entregar")
    expect(delivered.error).toBeNull()
    expect(delivered.state.stockpile.madeira).toBe(0)
    expect(delivered.state.modules.BERCO_10.delivered.madeira).toBe(4)
  })
  it("recibo/recusa de painel não vaza p/ outra partida nem outro idioma (Agente 3)", () => {
    // Erro/recibo são texto já localizado da partida vigente: trocar
    // de slot, novo jogo, continuar (carga externa) ou trocar o
    // idioma não pode mostrar recusa/recibo da partida anterior —
    // a página limpa o feedback dos painéis nos dois momentos.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("const clearFeedback = () => {")
    for (const setter of [
      "setOrderError", "setInsideError", "setStockReceipt",
      "setStockError", "setWorkError",
    ]) {
      expect(page).toContain(setter)
    }
    expect(page).toContain("setInsideReceipt([])")
    // Carga externa e troca de idioma chamam a mesma limpeza.
    expect(page.match(/clearFeedback\(\)/g)).toHaveLength(2)
  })
  it("porta/aviários acompanham o save adotado, sem vazar do anterior (Agente 3)", () => {
    // Trocar de slot no título e importar a versão escolhida adotavam
    // o gameplay, mas porta/aviários seguiam os do save anterior: a
    // cena atrás do título mostrava a porta errada e o próximo
    // autosave gravava o valor velho no save importado. Continuar já
    // sincronizava; agora os três caminhos usam a mesma adoção.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("const adoptSave = (save: GameSave | null) => {")
    expect(page).toContain(
      "setDoorOpen(doorLeafOpen(state, !!save?.doorOpen, constructionMode))",
    )
    expect(page).toContain("setBirds(!!save?.birds)")
    // Versão escolhida, continuar e troca de slot.
    expect(page.match(/adoptSave\(/g)).toHaveLength(3)
    // E a abertura já nasce com porta/aviários do save ativo.
    expect(page).toContain(
      "doorLeafOpen(initialGameplay, !!initialSave?.doorOpen, constructionMode)",
    )
    expect(page).toContain("useState(!!initialSave?.birds)")
  })
  it("remapear nas configurações vale ao fechar o painel (Agente 3)", () => {
    // A página lia os bindings efetivos só ao entrar no título/jogo:
    // remapear nas configurações (abertas do título ou da pausa) e
    // fechar o painel mantinha rodapé do título, voltar/pausar e
    // botões de menu no binding velho até trocar de tela. Recarregar
    // também na troca de painel — e na pausa, não só título/jogo.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("}, [screen, panel])")
    expect(page).not.toContain("if (screen === SCREEN_TITLE || playing)")
  })
  it("legenda/chamada/lira não vazam p/ outra partida (Agente 3)", () => {
    // A limpeza de feedback só cobria recibo/recusa de painel: legenda
    // essencial, selo da chamada/lira e o cue de gesto da partida
    // anterior seguiam vivos na carga externa (trocar de slot e
    // continuar em segundos mostrava "[porta selada]" no jogo novo).
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    const clear = page.slice(
      page.indexOf("const clearFeedback"),
      page.indexOf("const adoptGameplay"),
    )
    for (const setter of [
      "setLyreSourceKey", "setCalloutCaptionKey", "setSceneCalloutCue",
    ]) {
      expect(clear).toContain(setter)
    }
    expect(clear).toContain("setSoundCaptions([])")
  })
  it("toast do códice não vaza p/ outra partida (Agente 3)", () => {
    // A fila de verbete novo também é feedback da partida vigente:
    // desbloquear, voltar ao título e trocar de slot/começar outra
    // partida mantinha o toast enfileirado p/ aparecer no jogo novo
    // (e abrir o códice dele). Carga externa limpa a fila; trocar o
    // idioma não — o toast renderiza no idioma vigente.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    const adopt = page.slice(
      page.indexOf("const adoptGameplay"),
      page.indexOf("const adoptSave"),
    )
    expect(adopt).toContain("setCodexToasts([])")
    const clear = page.slice(
      page.indexOf("const clearFeedback"),
      page.indexOf("const adoptGameplay"),
    )
    expect(clear).not.toContain("setCodexToasts")
  })
  it("pausar durante a lira não prende o selo na tela (Agente 3)", () => {
    // O timer que apaga o selo da lira morava no cleanup do efeito
    // [lyreMomentKey, screen]: pausar no meio do fragmento mudava a
    // tela, o cleanup cancelava o timer e, ao retomar, o efeito via
    // o mesmo momento e retornava sem rearmar — selo preso na tela
    // até a próxima lira rara. Agora o timer mora em ref (mesma
    // régua da legenda da chamada) e a pausa não o cancela.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("armSeal(lyreTimer, setLyreSourceKey")
    expect(page).toContain("armSeal(calloutTimer, setCalloutCaptionKey")
    expect(page).not.toContain("return () => clearTimeout(timer)")
  })
  it("sair da página fecha o motor de áudio (Agente 3)", () => {
    // dispose() existia no motor mas ninguém chamava: sair de /arca
    // (voltar ao laboratório) deixava o AudioContext aberto e os
    // loops de ambiente tocando na outra rota, sem dono p/ suspender.
    // O cleanup do efeito de unlock fecha o motor no unmount; na
    // remontagem (StrictMode) resume/setAmbience recriam o grafo.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("audioEngine.current?.dispose()")
  })
  it("voltar ao título desliga o autosave: selecionar slot vazio não cria save (Agente 3)", () => {
    // enteredGame ligava ao continuar/novo jogo e nunca desligava:
    // de volta ao título, selecionar um slot vazio adotava porta/
    // aviários dele e o efeito de autosave gravava um save novo no
    // slot só pela seleção. Voltar ao título grava o progresso e
    // desliga a guarda; continuar/novo jogo religam ao entrar.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    const goTitle = page.slice(
      page.indexOf("const goTitle"),
      page.indexOf("const modeNote"),
    )
    expect(goTitle).toContain("flushConstruction()")
    expect(goTitle).toContain("enteredGame.current = false")
    expect(goTitle.indexOf("flushConstruction()"))
      .toBeLessThan(goTitle.indexOf("enteredGame.current = false"))
  })
  it("voltar no remapeamento volta às configurações, sem fechar tudo (Agente 3)", () => {
    // O remapeamento é um nível dentro das configurações (o botão
    // Voltar dele retorna ao painel), mas o estado morava no
    // SettingsPanel: Esc/B (voltar efetivo, goBack da página) não o
    // enxergava e fechava as configurações inteiras, pulando o nível.
    // O estado sobe p/ a página: goBack fecha o remapeamento antes
    // do painel, e fechar o painel reseta p/ a próxima abertura.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    const goBack = page.slice(
      page.indexOf("const goBack"),
      page.indexOf("useEffect(() => {", page.indexOf("const goBack")),
    )
    expect(goBack).toContain("if (remapOpen) setRemapOpen(false)")
    expect(goBack.indexOf("setRemapOpen(false)"))
      .toBeLessThan(goBack.indexOf("closePanel()"))
    expect(page).toContain("remapOpen={remapOpen}")
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).not.toContain("useState(false)\n  const [captionPreview]")
    expect(shell).toContain("onRemapOpenChange(false)")
  })
  it("voltar cancela confirmação antes do nível pai (Agente 3)", () => {
    // Confirmar novo jogo (título) e confirmar versão de save são
    // níveis com botão Voltar próprio, mas o estado morava nos
    // componentes: Esc/B no título era no-op com a confirmação
    // aberta e na escolha de save dispensava o painel inteiro —
    // inclusive ocupado resolvendo, quando os botões estão
    // desabilitados. O estado sobe p/ a página, como o remapeamento:
    // goBack cancela a confirmação antes do nível pai e, ocupado,
    // não dispensa a escolha.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    const goBack = page.slice(
      page.indexOf("const goBack"),
      page.indexOf("useEffect(() => {", page.indexOf("const goBack")),
    )
    expect(goBack).toContain("if (saveChoiceConfirming) setSaveChoiceConfirming(null)")
    expect(goBack.indexOf("setSaveChoiceConfirming(null)"))
      .toBeLessThan(goBack.indexOf("setSaveChoiceDismissed(true)"))
    expect(goBack).toContain("else if (confirmingNew) setConfirmingNew(false)")
    expect(goBack.indexOf("setConfirmingNew(false)"))
      .toBeLessThan(goBack.indexOf("togglePause()"))
    expect(page).toContain("confirmingNew={confirmingNew}")
    expect(page).toContain("confirming={saveChoiceConfirming}")
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).not.toContain("const [confirmingNew, setConfirmingNew]")
    const choice = readFileSync("src/ui/SaveChoicePanel.tsx", "utf8")
    expect(choice).not.toContain("const [confirming, setConfirming]")
  })
  it("detalhe do códice segue a lista filtrada (Agente 3)", () => {
    // O detalhe derivava de todas as entradas, não da lista visível:
    // abrir um verbete e buscar/filtrar outra coisa tirava o verbete
    // da lista (nenhum item ativo), mas o detalhe dele seguia aberto
    // ao lado — leitura órfã, sem caminho na lista. Como no diário,
    // o selecionado sai da lista filtrada; limpar a busca o traz de
    // volta, sem perder a seleção.
    const panel = readFileSync("src/ui/CodexPanel.tsx", "utf8")
    expect(panel).toContain("find(visible, entry => entry.id === selectedId)")
    expect(panel).not.toContain("find(entries, entry => entry.id === selectedId)")
  })
  it("voltar fecha o painel visível antes da escolha de save atrás dele (Agente 3)", () => {
    // A inspeção de conflito chega assíncrona: abrir um painel antes
    // dela voltar deixa a escolha de save renderizada atrás do painel
    // (DOM anterior, mesma camada). O goBack tratava a escolha antes
    // do painel: Esc/B dispensava o que estava escondido — ou era
    // no-op com a escolha ocupada — e o painel visível seguia aberto.
    // Voltar fecha primeiro o nível visível; a escolha, depois.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    const goBack = page.slice(
      page.indexOf("const goBack"),
      page.indexOf("useEffect(() => {", page.indexOf("const goBack")),
    )
    expect(goBack).toContain("else if (panel) closePanel()")
    expect(goBack.indexOf("else if (panel) closePanel()"))
      .toBeLessThan(goBack.indexOf("saveChoiceOpen && saveChoiceBusy"))
    expect(goBack.indexOf("else if (panel) closePanel()"))
      .toBeLessThan(goBack.indexOf("setSaveChoiceDismissed(true)"))
    // Créditos não precisam de ramo próprio: painel aberto já fecha
    // pelo mesmo ramo (a tela de fim nem abre com painel aberto).
    expect(goBack).not.toContain("PANEL_CREDITS")
  })
  it("erro/aviso da escolha de save seguem o idioma vigente (Agente 3)", () => {
    // Erro/aviso da escolha de save eram texto já localizado guardado
    // na página: a inspeção chega assíncrona e pode nascer atrás das
    // configurações; trocar o idioma ali e fechar o painel mostrava
    // a escolha no idioma anterior (o resto do painel deriva do
    // locale no render). Como o selo da lira/chamada, o estado
    // guarda a chave e o texto nasce no render, no idioma vigente.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "const [saveChoiceError, setSaveChoiceError] =\n" +
        "    useNull<ShellStringKey>()",
    )
    expect(page).toContain(
      "const [saveChoiceNotice, setSaveChoiceNotice] =\n" +
        "    useNull<ShellStringKey>()",
    )
    expect(page).not.toContain("setSaveChoiceError(tt(")
    expect(page).not.toContain("tt(\"page.saveChosen")
    expect(page).toContain("error={saveChoiceError && tt(saveChoiceError)}")
    expect(page).toContain("notice={saveChoiceNotice && tt(saveChoiceNotice)}")
    const choice = readFileSync("src/ui/saveChoice.ts", "utf8")
    expect(choice).toContain("error: \"saveChoice.loadError\"")
    expect(choice).not.toContain("t(locale, \"saveChoice.loadError\")")
  })
  it("Esc cancela renomear slot sem gravar nem voltar nível (Agente 3)", () => {
    // Renomear slot grava no blur e Enter só tira o foco. Esc não
    // tinha ramo próprio: caía no voltar da página (no título,
    // no-op ou cancelar a confirmação de novo jogo atrás) e o
    // rascunho seguia vivo — o blur seguinte gravava o nome que o
    // jogador tentou cancelar. Esc restaura o nome salvo, tira o
    // foco e não sobe p/ o voltar da página; o blur lê o valor
    // restaurado, então nada muda no save.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain('event.key === "Escape"')
    expect(shell).toContain("event.stopPropagation()")
    expect(shell).toContain("event.currentTarget.value = save.name")
    expect(shell).toContain("onRenameSlot(save.slotId, event.currentTarget.value)")
  })
  it("dificuldade do novo jogo sobrevive a abrir painel do título (Agente 3)", () => {
    // Confirmar novo jogo mora na página (confirmingNew), mas a
    // dificuldade escolhida morava no TitleScreen: abrir
    // configurações/códice do título desmonta a tela e, ao fechar o
    // painel, a confirmação voltava aberta com o modo resetado p/
    // história — confirmar criava o jogo no modo errado, sem aviso.
    // A escolha mora junto da confirmação, na página.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("difficulty={newGameDifficulty}")
    expect(page).toContain("onDifficultyChange={setNewGameDifficulty}")
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).not.toContain("const [difficulty, setDifficulty]")
    expect(shell).toContain("onClick={() => onDifficultyChange(mode)}")
  })
  it("legenda/selo de ação de painel aparecem na pausa (Agente 3)", () => {
    // Ação da ponte (ordem/estoque/obra/ronda/passagem) só existe em
    // painel aberto a partir da pausa: a chamada de confirmação e a
    // legenda essencial (ex.: selagem ao entrar) nasciam com a tela
    // pausada, mas selo e legendas só renderizavam jogando — o timer
    // expirava no painel e o evento nunca aparecia. Fora do título,
    // selo e legenda renderizam também na pausa (acima do painel);
    // o som segue suspenso na pausa, como o ambiente.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("const notTitle = screen !== SCREEN_TITLE")
    // Região do selo sempre montada fora do título (linhas só com
    // fonte): nascendo preenchida, a live region não anunciava.
    expect(page).toContain("{notTitle && (")
    expect(page).toContain('className="lyre-source" role={STATUS}')
    expect(page).toContain("{notTitle && showCaptions && (")
    expect(page).not.toContain("{playing && (lyreSourceKey")
    expect(page).not.toContain("{playing && shouldShowSoundCaptions")
  })
  it("ordens fecham sozinhas quando a disponibilidade acaba (Agente 3)", () => {
    // Escambo/transporte do painel de ordens avançam o relógio: no
    // modo padrão, a ação pode estourar o prazo e derrotar com o
    // painel aberto. Estoque/obra já fechavam sozinhos (dado null);
    // ordens não tinham dado no mapa — o painel seguia aberto com
    // ajuda/ordens que o núcleo já recusa e a derrota escondida
    // atrás dele. A disponibilidade das ordens (mesma régua do
    // item da pausa) entra no mapa do fechamento automático.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "const ordersAvailable = !voyage && !defeat && !endgame.campaignComplete",
    )
    expect(page).toContain(
      "panelDataGone(panel, { stock, work, voyage, orders: ordersAvailable })",
    )
    // Abridor uma vez só: item da pausa e selo do HUD reusam.
    expect(page).toContain(
      "const ordersOpener = panelIf(ordersAvailable, PANEL_ORDERS)",
    )
    expect(page).toContain("onOrders={ordersOpener}")
  })
  it("ação da ponte que encerra a campanha fecha o painel (Agente 3)", () => {
    // A aliança (passagem) e a derrota por fome (ronda) nascem dentro
    // do painel da viagem, cujo dado não some no fim — voyage segue
    // existindo como histórico, então o fechamento automático por
    // dado não dispara e o painel ficava aberto, só leitura, com a
    // tela de fim/derrota escondida atrás dele (panelOpen a bloqueia).
    // Estoque/obra/ordens já fechavam ao encerrar; a ação da ponte
    // que tira o jogo de "em andamento" fecha o painel vigente —
    // reabrir a viagem depois (histórico no modo livre) segue valendo,
    // pois o fechamento é da transição, não do estado.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    const bridge = page.slice(
      page.indexOf("const bridgeReceipt"),
      page.indexOf("const bridge =", page.indexOf("const bridgeReceipt")),
    )
    expect(bridge).toContain(
      "if (result.state.status !== PLAYING) closePanel()",
    )
    expect(bridge.indexOf("adoptAndPersist(result.state, cue)"))
      .toBeLessThan(bridge.indexOf("closePanel()"))
  })
  it("aviso de controle não fica atrás de overlay (Agente 3)", () => {
    // O aviso renderizava só por `playing`: com a escolha de save
    // (painel assíncrono sobre o gameplay) ou a tela de fim/derrota
    // abertas, ele nascia atrás do overlay — borrado, sem clique —
    // mas o botão de dispensar seguia no seletor focável do
    // gamepad, e o d-pad focava o que não se via. Mesma régua do
    // HUD/toast: só com o HUD aberto (jogando, sem painel nem fim);
    // o aviso sobrevive e volta ao fechar o overlay.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("{hudOpen && controllerPresence.warning && (")
    expect(page).not.toContain("{playing && controllerPresence.warning && (")
  })
  it("escolha de save não fica atrás de painel nem do loading (Agente 3)", () => {
    // A inspeção de conflito chega assíncrona: pode voltar com um
    // painel já aberto ou ainda no loading (z-index acima). A
    // escolha renderizava atrás dos dois — borrada/sem clique, mas
    // os botões seguiam no seletor focável do gamepad (.game-overlay)
    // e o d-pad focava/confirmava o que não se via, inclusive
    // promover uma versão por trás do painel. Só renderiza com o
    // loading concluído e sem painel por cima; o estado
    // (confirmação/ocupado/erro) mora na página e ela volta ao
    // fechar o painel, como o aviso de controle.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("{loaded && !panel && saveChoiceOpen && (")
    expect(page).not.toContain("{saveChoiceOpen && (")
  })
  it("toast do códice só com o HUD aberto (Agente 3)", () => {
    // Desbloquear um verbete e pausar (ou voltar ao título)
    // mantinha o toast da partida sobre o menu: o timer expirava
    // ali e os botões competiam com o menu no seletor focável do
    // gamepad. Mesma régua do HUD/aviso de controle (hudOpen:
    // jogando, sem painel nem fim); a fila mora na página e o
    // toast volta ao retomar, com o timer parado desmontado.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("{loaded && hudOpen && (")
    expect(page).not.toContain("{loaded && notTitle && !panelOpen && !endOpen && (")
  })
  it("confirmação de versão foca o voltar, não o promover (Agente 3)", () => {
    // A confirmação em dois passos nascia com o foco no botão que
    // promove a versão: Enter segurado (repeat clica de novo) ou
    // A apertado duas vezes promovia sem ler o aviso — os dois
    // passos viravam um. O foco nasce no Voltar (padrão seguro,
    // como Esc/B); promover exige mover o foco de propósito.
    const choice = readFileSync("src/ui/SaveChoicePanel.tsx", "utf8")
    expect(choice).toContain(
      "<MenuItem disabled={busy} ariaLabel={`${confirmLabel}: ${who}`} aria-describedby={confirmId} onClick={() => onResolve(slot, candidate)}>",
    )
    expect(choice).toContain(
      "<MenuItem disabled={busy} autoFocus onClick={() => onConfirmingChange(null)}>",
    )
  })
  it("confirmação de novo jogo foca o voltar (Agente 3)", () => {
    // Abrir a confirmação desmonta o botão "Novo jogo" focado e o
    // foco caía no corpo: teclado/controle perdiam o lugar e o
    // primeiro focável ao reentrar era o Continuar, não a
    // confirmação aberta (que sobrescreve o slot). Como na escolha
    // de versão, o foco nasce no Voltar (padrão seguro, como
    // Esc/B); confirmar exige mover o foco de propósito.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain(
      "<MenuItem autoFocus onClick={() => onConfirmingNewChange(false)}>",
    )
    expect(shell).toContain(
      "<MenuItem aria-describedby={warningId} onClick={() => onNewGame(difficulty)}>",
    )
  })
  it("título nasce com foco na ação primária (Agente 3)", () => {
    // Pausa (retomar), fim/derrota e erro de loading já nascem com
    // autoFocus no primário; o título era a exceção — foco no corpo
    // e o primeiro focável do d-pad/Tab era o slot 1, então
    // baixo+A trocava de slot (adotando outro save) em vez de
    // continuar. Com save, foco no Continuar (fora da confirmação,
    // cujo Voltar já foca); sem save, no Novo jogo — que também
    // recebe o foco de volta ao cancelar a confirmação (Voltar ou
    // Esc/B), em vez de o foco cair no corpo na remontagem.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain("autoFocus={!!save && !confirmingNew && !returnedPresent}")
    expect(shell).toContain(
      "<MenuItem autoFocus={returned && !returnedPresent} onClick={() => onConfirmingNewChange(true)}>",
    )
    expect(shell).toContain(
      "if (confirmingNew && !returned) setReturned(true)",
    )
  })
  it("escolha de save nasce no decidir depois e devolve o foco ao candidato (Agente 3)", () => {
    // A inspeção chega assíncrona e desmonta título/pausa/HUD: a
    // escolha nascia sem foco e o primeiro d-pad/Tab caía no
    // candidato (promover versão), não no padrão seguro. Foco
    // nasce no "decidir depois" (fora da confirmação, cujo Voltar
    // já foca ao remontar atrás de painel); cancelar a
    // confirmação devolve o foco ao candidato escolhido, em vez
    // de cair no corpo na remontagem.
    const choice = readFileSync("src/ui/SaveChoicePanel.tsx", "utf8")
    expect(choice).toContain(
      "<MenuItem autoFocus={!confirming} onClick={onDismiss} disabled={busy} note={tp(\"decideLaterNote\")}>",
    )
    expect(choice).toContain(
      "<MenuItem disabled={busy} autoFocus={returned === key} ariaLabel={`${continueLabel}: ${who}`} onClick={() => onConfirmingChange(key)}>",
    )
    expect(choice).toContain(
      "if (confirming && returned !== confirming) setReturned(confirming)",
    )
  })
  it("fechar o remapeamento devolve o foco ao Controles (Agente 3)", () => {
    // O remapeamento é nível dentro das configurações: abrir
    // desmonta o botão Controles focado e fechar remontava as
    // configurações com o foco no Voltar (autoFocus da casca) —
    // quem navega só no controle perdia o lugar e um A a mais
    // fechava as configurações. Como no título/escolha de save,
    // abrir arma o retorno: Controles recebe o foco de volta e
    // o Voltar só foca na abertura inicial das configurações.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain(
      "<MenuItem autoFocus={returned} onClick={() => onRemapOpenChange(true)}>",
    )
    expect(shell).toContain("backAutoFocus={!returned}")
    expect(shell).toContain("if (remapOpen && !returned) setReturned(true)")
  })
  it("fechar painel devolve o foco ao item do título/pausa (Agente 3)", () => {
    // Abrir painel do título/pausa desmonta o menu focado e fechar
    // remontava com o foco no Continuar/Retomar (autoFocus do
    // primário) — quem navega só no controle perdia o lugar e um
    // A a mais continuava/retomava. Como no remapeamento, abrir
    // arma o retorno na página (o menu desmonta): o item que abriu
    // recebe o foco de volta e o primário só foca sem retorno.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("setReturnedPanel(name)")
    expect(shell).toContain("autoFocus={returnedPanel === name}")
    expect(shell).toContain(
      "autoFocus={!!save && !confirmingNew && !returnedPresent}",
    )
    expect(shell).toContain(
      "<MenuItem onClick={onResume} autoFocus={!returnedPresent}>",
    )
  })
  it("retorno a item que sumiu e créditos do fim devolvem o foco (Agente 3)", () => {
    // Painel que fecha sozinho por dado acabado (entrar na arca
    // pelo estoque zera o estoque) devolvia o foco a um item que
    // já não está no menu da pausa — e o Retomar não focava por
    // haver retorno: foco nenhum. O primário só cede o foco se o
    // item do retorno ainda existe. Idem créditos abertos da
    // tela de fim/derrota: fechar remontava no primário
    // (modo livre/título), não no item Créditos que abriu.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    const end = readFileSync("src/ui/EndgamePanel.tsx", "utf8")
    expect(shell).toContain("const returnedPresent =")
    expect(shell).toContain("autoFocus={!!save && !confirmingNew && !returnedPresent}")
    expect(shell).toContain(
      "<MenuItem onClick={onResume} autoFocus={!returnedPresent}>",
    )
    expect(end).toContain("returnedPanel === PANEL_CREDITS")
    expect(end).toContain("index ? returnedCredits : !returnedCredits")
    expect(end).toContain("returnedPanel={returnedPanel}")
  })
  it("fechar a viagem devolve o foco ao item da pausa (Agente 3)", () => {
    // O item da viagem na pausa chamava-se "voyageHud" (chave do
    // rótulo), mas o painel aberto é "voyage": o retorno nunca
    // casava e fechar a viagem remontava a pausa com o foco no
    // Retomar, não no item que abriu — um A a mais retomava.
    // Nome do item = nome do painel, como os demais da pausa.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    const i18n = readFileSync("src/ui/i18n.ts", "utf8")
    expect(shell).not.toContain("voyageHud")
    expect(i18n).not.toContain("voyageHud")
    expect(shell).toContain("PANEL_VOYAGE, PANEL_CREDITS")
  })
  it("retorno de foco é de uso único, não vaza p/ a próxima tela (Agente 3)", () => {
    // O retorno só vale p/ a remontagem imediata do menu que abriu
    // o painel, mas ficava guardado depois dela: abrir o códice
    // pelo toast jogando e fechar deixava "codex" guardado, e a
    // pausa seguinte nascia com o foco no Códice, não no Retomar
    // (um A a mais reabria o códice); no título, fechar um painel
    // e cancelar a confirmação de novo jogo perdia o foco, pois
    // o retorno velho suprimia o autoFocus do Novo jogo sem item
    // remontando p/ receber. Sem painel aberto (menu já remontou
    // e recebeu o foco), o retorno limpa.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "if (!panelOpen) { setReturnedPanel(null); setReturnedNotice(null) }",
    )
  })
  it("trocar de slot na confirmação não rouba o foco do slot (Agente 3)", () => {
    // Os slots seguem visíveis com a confirmação de novo jogo
    // aberta e clicar num deles a cancela: o botão Novo jogo
    // remontava com o retorno armado (ou sem save no slot novo)
    // e o autoFocus roubava o foco do slot recém-selecionado —
    // um A a mais reabria a confirmação em vez de seguir no
    // slot. O retorno nasce armado só sem save (foco inicial no
    // Novo jogo) e trocar de slot desarma: quem mantém o foco é
    // o slot clicado; cancelar pelo Voltar/Esc segue devolvendo.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain("useState(!save)")
    expect(shell).toContain("setReturned(false)")
    expect(shell).toContain(
      "<MenuItem autoFocus={returned && !returnedPresent} onClick={() => onConfirmingNewChange(true)}>",
    )
  })
})
