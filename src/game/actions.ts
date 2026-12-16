import { defaultCatalog, FOOD, RESOURCES, type GameCatalog, type ResourceId } from "./catalog"
import { ceil, floor, max, max0, min, round, finite, result, len, has, find, filter, join, push, some, or0 } from "./rows"
import { processHelpers, type HelperEvent } from "./helpers"
import {
  seasonAt,
  seasonEffectsOfState,
  secondsUntilNextSeason,
  workEfficiencyAt,
} from "./logistics"
import {
  HELP_OFFER,
  OFERTA_AJUDA,
  neighborRoster,
  neighborStance,
  societyEvents,
  tradeOffers,
  type NeighborStance,
} from "./society"
import {
  begin,
  cloneState,
  configForDifficulty,
  constructionFraction,
  createVoyage,
  defaultConfig,
  embarkBlockers,
  missingMaterials,
  moduleState,
  OX_CART,
  PLAYING,
  BLOCKED,
  PRAZO_ESGOTADO,
  ALIMENTO_INSUFICIENTE,
  ESTOQUE_INSUFICIENTE,
  MODULO_CONCLUIDO,
  ESTACAO_MUDOU,
  PRESSAO_PRAZO,
  DEFEAT,
  SHOULDER,
  SLED_DONKEY,
  CART_READY,
  CART_STUCK,
  BUILD,
  PADRAO,
  PRESSURE_THRESHOLDS,
  recordFoodBeat,
  recordFoodPeak,
  sealBlockers,
  type GameConfig,
  type GameState,
  type HelperOrder,
  type Season,
  type TransportTier,
} from "./state"

// Ações puras: recebem estado, devolvem estado novo + eventos para a cena/UI
// reagirem (som, animação, HUD). Nenhuma ação conhece render, relógio real
// ou aleatoriedade: o tempo de jogo só avança pelas durações das ações e
// por `tick`, o que mantém o loop determinístico e testável.

export type GameEvent =
  | HelperEvent
  | { type: "ordem_atribuida"; helperId: string; order: HelperOrder }
  | { type: "pressao_prazo"; fracaoDoPrazo: number; restanteSegundos: number }
  | { type: "arvore_derrubada"; madeira: number; treesStanding: number }
  | { type: "betume_coletado"; quantidade: number }
  | { type: "depositado"; resource: ResourceId; quantidade: number }
  | { type: "material_entregue"; moduleId: string; resource: ResourceId; quantidade: number }
  | { type: "modulo_concluido"; moduleId: string; stage: number }
  | { type: "porta_aberta" }
  | { type: "porta_fechada" }
  | { type: "grupo_embarcado"; groupId: string; restantes: number }
  | { type: "viagem_iniciada"; alimentoDias: number }
  | { type: "vizinhos_advertidos"; neighborId: string; tom: NeighborStance }
  | { type: "troca_feita"; offerId: string; neighborId: string }
  | { type: "evento_sociedade"; eventId: string; neighborId: string; kind: string }
  | { type: "ajuda_aceita"; neighborId: string }
  | { type: "ajuda_recusada"; neighborId: string }
  | { type: "estacao_mudou"; season: Season; previousSeason: Season }
  | { type: "transporte_adquirido"; tier: TransportTier; method: "construir" | "troca" }
  | { type: "carro_desatolado" }
  | { type: "vitoria" }
  | { type: "derrota"; motivo: "prazo_esgotado" }

export interface ActionResult {
  state: GameState
  events: GameEvent[]
}

export type GameErrorCode =
  | "jogo_encerrado"
  | "sem_arvores"
  | "carga_cheia"
  | "nada_para_depositar"
  | "modulo_desconhecido"
  | "modulo_bloqueado"
  | "modulo_concluido"
  | "estoque_insuficiente"
  | "material_completo"
  | "material_faltando"
  | "porta_nao_construida"
  | "embarque_bloqueado"
  | "animais_fora"
  | "alimento_insuficiente"
  | "quantidade_invalida"
  | "ajudante_desconhecido"
  | "vizinho_desconhecido"
  | "troca_indisponivel"
  | "sem_oferta_ajuda"
  | "transporte_indisponivel"
  | "carro_nao_atolado"
  // Recusas alcançáveis pela ponte da UI (Agente 3): código estável por
  // motivo, para a exibição localizada não casar frase PT.
  | "jogo_terminado"
  | "alimento_apos_selamento"
  | "lote_alimento_invalido"
  | "ano_dentro_fora_de_curso"
  | "terra_seca"
  | "prioridades_invalidas"
  | "tarefa_desconhecida"
  | "obra_incompleta"
  | "canteiro_encerrado"

export class GameError extends Error {
  constructor(
    public code: GameErrorCode,
    message: string,
    /** Dado da recusa para exibição (id/capacidade), sem parse da frase. */
    public detail?: string | number,
  ) {
    super(message)
    this.name = "GameError"
  }
}

/** Erro de regra do núcleo (enxugar JS, Agente 3): mesmo GameError. */
export function fail(
  code: GameErrorCode,
  message: string,
  detail?: string | number,
): never {
  throw new GameError(code, message, detail)
}

/** Atalhos dos dois códigos mais repetidos (enxugar JS, Agente 3). */
/** Código de recusa do transporte (enxugar JS): literal uma vez só. */
const NO_TRANSPORT: GameErrorCode = "transporte_indisponivel"

export function failEnded(message: string): never {
  return fail("jogo_encerrado", message)
}

export function failBlocked(message: string): never {
  return fail("embarque_bloqueado", message)
}

export function failInvalid(message: string): never {
  return fail("quantidade_invalida", message)
}

export interface GameContext {
  catalog: GameCatalog
  config: GameConfig
}

export const defaultContext: GameContext = {
  catalog: defaultCatalog,
  config: defaultConfig,
}

function carryingTotal(state: GameState): number {
  return state.carrying.madeira + state.carrying.betume
}

export { PRESSURE_THRESHOLDS }

/**
 * Avança o relógio: ajudantes trabalham durante a passagem de tempo,
 * avisos de pressão disparam ao cruzar frações do prazo e estourar o
 * prazo é derrota (sem avisos redundantes junto da derrota).
 */
export function advanceTime(
  state: GameState,
  seconds: number,
  ctx: GameContext,
  events: GameEvent[],
): void {
  const elapsed = max0( seconds)
  // Config/prazo uma vez só (enxugar JS): mesmos valores.
  const cfg = ctx.config
  const deadline = cfg.deadlineSeconds
  // Segmenta nas viradas de estação: ajudante que começa tarefa depois
  // da virada já rende pela estação nova, e a virada vira evento uma vez.
  let remaining = elapsed
  // Virada de estação anunciada uma vez só (enxugar JS).
  const announceSeason = () => {
    const season = seasonAt(state.elapsedSeconds, cfg)
    if (season && season !== state.logistics.lastSeason) {
      push(events, {
        type: ESTACAO_MUDOU,
        season,
        previousSeason: state.logistics.lastSeason,
      })
      state.logistics.lastSeason = season
    }
  }
  while (remaining > 0) {
    announceSeason()
    const untilNext = secondsUntilNextSeason(state.elapsedSeconds, cfg)
    // Guarda anti-laço: segmento 0 (fronteira já alcançada dentro do
    // epsilon) avança o restante de uma vez — a virada é anunciada na
    // checagem final abaixo, sem travar o relógio.
    const segment =
      untilNext > 0 ? min(remaining, untilNext) : remaining
    // Selada a arca, ajudante não trabalha no canteiro (processHelpers
    // já confere o status); o relógio segue p/ tempo de jogo/estação.
    if (!state.voyage) processHelpers(state, segment, ctx, events)
    state.elapsedSeconds += segment
    remaining -= segment
  }
  announceSeason()
  if (state.status !== PLAYING) return
  // Sociedade pré-dilúvio: eventos determinísticos por fração da obra.
  if (!state.voyage) {
    const fraction = constructionFraction(state, ctx.catalog)
    for (const def of societyEvents) {
      if (
        fraction >= def.atConstructionFraction &&
        !has(state.society.eventsSeen, def.id)
      ) {
        push(state.society.eventsSeen, def.id)
        if (def.kind === OFERTA_AJUDA) {
          state.society.pendingHelpOffer = def.neighborId
        }
        push(events, {
          type: "evento_sociedade",
          eventId: def.id,
          neighborId: def.neighborId,
          kind: def.kind,
        })
      }
    }
  }
  // Prazo/pressão são da obra: selada a arca, não derrotam na viagem.
  if (state.voyage) return
  // Modo história: prazo é referência de pressão, nunca derrota.
  if (
    state.difficulty === PADRAO &&
    state.elapsedSeconds > deadline
  ) {
    state.status = DEFEAT
    push(events, { type: DEFEAT, motivo: PRAZO_ESGOTADO })
    return
  }
  for (const fraction of PRESSURE_THRESHOLDS) {
    if (
      state.elapsedSeconds >= fraction * deadline &&
      !has(state.pressureWarned, fraction)
    ) {
      push(state.pressureWarned, fraction)
      push(events, {
        type: PRESSAO_PRAZO,
        fracaoDoPrazo: fraction,
        restanteSegundos: deadline - state.elapsedSeconds,
      })
    }
  }
}

function ensurePlaying(state: GameState): void {
  if (state.status !== PLAYING) {
    fail("jogo_terminado", `O jogo já terminou (${state.status}).`)
  }
}

/**
 * Ação do canteiro (coleta, obra, embarque, ordens, sociedade): só
 * antes do selamento. A UI já não oferece depois (playerWork/ordens
 * null na viagem), mas o núcleo não aceita por fora dela — selar de
 * novo reiniciaria a viagem e a porta selada não abre (Gn 7:16).
 */
function ensureYard(
  state: GameState,
  message = "A porta já se fechou; o canteiro ficou para trás.",
): void {
  ensurePlaying(state)
  if (state.voyage) fail("canteiro_encerrado", message)
}

/** Carga cheia (enxugar JS): mesma recusa na coleta de madeira/betume. */
function failFull(): never {
  return fail("carga_cheia", "Carga cheia: deposite no estoque do canteiro.")
}

function ensurePositive(amount: number, label: string): void {
  if (!finite(amount) || amount <= 0) {
    failInvalid(`${label} deve ser positivo: ${amount}`)
  }
}

// ---------------------------------------------------------------------------
// Coleta e transporte
// ---------------------------------------------------------------------------

/** Derruba uma árvore do canteiro; a madeira vai para a carga do jogador. */
export function harvestTree(
  state: GameState,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  const c = ctx.config
  if (state.treesStanding <= 0) {
    fail("sem_arvores", "Não restam árvores no canteiro.")
  }
  const season = seasonEffectsOfState(state, c)
  const capacity = max(
    1,
    floor(c.carryCapacity * season.woodCarryCapacity),
  )
  const free = capacity - carryingTotal(state)
  if (free <= 0) {
    failFull()
  }
  const [next, events] = begin<GameEvent>(state)
  const madeira = min(c.woodPerTree, free)
  next.treesStanding -= 1
  next.carrying.madeira += madeira
  advanceTime(next, c.harvestSeconds * season.harvestDuration, ctx, events)
  events.unshift({
    type: "arvore_derrubada",
    madeira,
    treesStanding: next.treesStanding,
  })
  return result(next, events)
}

/**
 * Coleta betume para vedação. A fonte física do betume não está definida nos
 * conceitos (só o uso, em Gênesis 6:14); por ora é uma coleta genérica no
 * canteiro, a posicionar na cena na rodada 2.
 */
export function collectPitch(
  state: GameState,
  amount: number,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  ensurePositive(amount, "Quantidade de betume")
  const free = ctx.config.carryCapacity - carryingTotal(state)
  if (free <= 0) {
    failFull()
  }
  const [next, events] = begin<GameEvent>(state)
  const quantidade = min(amount, free)
  next.carrying.betume += quantidade
  advanceTime(
    next,
    quantidade *
      ctx.config.pitchSecondsPerUnit *
      seasonEffectsOfState(state, ctx.config).pitchDuration,
    ctx,
    events,
  )
  events.unshift({ type: "betume_coletado", quantidade })
  return result(next, events)
}

/** Deposita tudo o que está carregando no estoque do canteiro. */
export function depositCarried(
  state: GameState,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  if (carryingTotal(state) <= 0) {
    fail("nada_para_depositar", "Nada carregando para depositar.")
  }
  const [next, events] = begin<GameEvent>(state)
  for (const resource of RESOURCES) {
    const quantidade = next.carrying[resource]
    if (quantidade > 0) {
      next.stockpile[resource] += quantidade
      next.carrying[resource] = 0
      push(events, { type: "depositado", resource, quantidade })
    }
  }
  void ctx
  return result(next, events)
}

// ---------------------------------------------------------------------------
// Construção
// ---------------------------------------------------------------------------

function moduleDef(ctx: GameContext, moduleId: string) {
  const def = find(ctx.catalog.modules, (m) => m.id === moduleId)
  if (!def) fail("modulo_desconhecido", `Módulo desconhecido: ${moduleId}`, moduleId)
  return def
}

/** Módulo que aceita entrega/trabalho (enxugar JS): mesma recusa nos dois. */
function availableModule(state: GameState, moduleId: string, ctx: GameContext) {
  const def = moduleDef(ctx, moduleId)
  const current = moduleState(state, ctx.catalog, moduleId)
  if (current === "concluido") {
    fail(MODULO_CONCLUIDO, `${moduleId} já está concluído.`)
  }
  if (current === BLOCKED) {
    fail(
      "modulo_bloqueado",
      `${moduleId} aguarda: ${join(filter(def.requires, (r) => !state.modules[r]?.done), ", ")}`,
    )
  }
  return def
}

/**
 * Entrega material do estoque ao módulo (fluxo do brief: verificar
 * dependências → receber materiais → atualizar progresso → exibir geometria).
 * Entrega no máximo o que falta da receita; excesso fica no estoque.
 */
export function deliverMaterial(
  state: GameState,
  moduleId: string,
  resource: ResourceId,
  amount: number,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  ensurePositive(amount, "Quantidade entregue")
  const def = availableModule(state, moduleId, ctx)
  const missing = missingMaterials(state, def)[resource]
  if (missing <= 0) {
    fail(
      "material_completo",
      `${moduleId} já recebeu todo o material de ${resource}.`,
    )
  }
  if (state.stockpile[resource] <= 0) {
    fail(
      ESTOQUE_INSUFICIENTE,
      `Sem ${resource} no estoque do canteiro.`,
    )
  }
  const next = cloneState(state)
  const quantidade = min(amount, missing, next.stockpile[resource])
  next.stockpile[resource] -= quantidade
  const delivered = next.modules[moduleId].delivered
  delivered[resource] = or0(delivered[resource]) + quantidade
  return result(next, [{ type: "material_entregue", moduleId, resource, quantidade }])
}

/**
 * Trabalha no módulo por `seconds` de tempo de jogo. Só avança com a receita
 * completa entregue; ao atingir o tempo de obra, o módulo conclui e os
 * materiais entregues são consumidos.
 */
export function workOnModule(
  state: GameState,
  moduleId: string,
  seconds: number,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  ensurePositive(seconds, "Tempo de trabalho")
  const def = availableModule(state, moduleId, ctx)
  const missing = missingMaterials(state, def)
  if (missing.madeira > 0 || missing.betume > 0) {
    fail(
      "material_faltando",
      `${moduleId} ainda precisa de ${missing.madeira} madeira e ${missing.betume} betume.`,
    )
  }
  const [next, events] = begin<GameEvent>(state)
  const progress = next.modules[moduleId]
  // `seconds` é trabalho aplicado; a estação muda quanto tempo de jogo
  // ele custa (inverno sob cobertura rende, betume frio demora).
  const efficiency = workEfficiencyAt(state, ctx.config, def)
  const applied = min(seconds, def.workSeconds - progress.workedSeconds)
  const timeSpent = applied / efficiency
  progress.workedSeconds += applied
  if (progress.workedSeconds >= def.workSeconds - 1e-9) {
    progress.workedSeconds = def.workSeconds
    progress.done = true
    progress.delivered = {}
    push(events, { type: MODULO_CONCLUIDO, moduleId, stage: def.stage })
  }
  advanceTime(next, timeSpent, ctx, events)
  return result(next, events)
}

// ---------------------------------------------------------------------------
// Porta, embarque e fechamento
// ---------------------------------------------------------------------------

export function setDoorOpen(
  state: GameState,
  open: boolean,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensurePlaying(state)
  if (state.voyage && !state.voyage.exited) {
    fail("canteiro_encerrado", "Quem fechou a porta foi Deus (Gn 7:16).")
  }
  if (!state.modules["PORTA"]?.done) {
    fail("porta_nao_construida", "A porta ainda não foi construída.")
  }
  if (state.doorOpen === open) return result(state, [])
  const next = cloneState(state)
  next.doorOpen = open
  // Qualquer transição prova a porta já aberta: fechar de novo não
  // desabre a conquista porta_aberta.
  next.doorOpened = true
  void ctx
  return result(next, [{ type: open ? "porta_aberta" : "porta_fechada" }])
}

/** Conduz um grupo de animais ao seu recinto (embarque por grupo). */
export function embarkGroup(
  state: GameState,
  groupId: string,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  const blockers = embarkBlockers(state, ctx.catalog, groupId)
  if (len(blockers)) {
    failBlocked(
      `Embarque de ${groupId} bloqueado: ${join(blockers, "; ")}`,
    )
  }
  const group = find(ctx.catalog.animalGroups, (g) => g.id === groupId)!
  const [next, events] = begin<GameEvent>(state)
  push(next.embarkedGroups, groupId)
  advanceTime(
    next,
    group.quantity * ctx.config.embarkSecondsPerIndividual,
    ctx,
    events,
  )
  events.unshift({
    type: "grupo_embarcado",
    groupId,
    restantes: len(ctx.catalog.animalGroups) - len(next.embarkedGroups),
  })
  return result(next, events)
}

/**
 * Entrada: obra completa, todos dentro e alimento armazenado (Gn 6:21)
 * — a família entra e Deus fecha a porta (Gn 7:16), iniciando a viagem
 * do dilúvio (voyage.ts). A vitória é a aliança, depois da saída e do altar.
 */
export function sealArk(
  state: GameState,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  // Recusa na ordem do contrato (sealBlockers, rodada 8): porta,
  // animais, obra e alimento subabastecido (Gn 6:21). Código estável
  // do próprio bloqueio + quanto falta no detail (Agente 3): a UI
  // localiza a recusa sem casar a frase PT — obra incompleta não
  // finge mais ser "animais_fora".
  const [blocker] = sealBlockers(state, ctx.catalog, ctx.config.minFoodDaysToSeal)
  if (blocker) fail(blocker.code, blocker.message, blocker.missing)
  const next = cloneState(state)
  next.doorOpen = false
  // Ano dentro é da dificuldade da partida (14 história / 20 padrão,
  // decisão aprovada), na mesma régua da carga do save: o config
  // padrão carrega os dias do modo história, e selar o modo padrão
  // com ele fazia o ano mudar de comprimento ao recarregar o slot.
  next.voyage = createVoyage(
    configForDifficulty(state.difficulty, ctx.config),
    next.foodDays,
    next.elapsedSeconds,
  )
  return result(next, [
      { type: "porta_fechada" },
      { type: "viagem_iniciada", alimentoDias: next.foodDays },
    ])
}

/**
 * Dá uma ordem a um ajudante da família. Não interrompe a tarefa em curso:
 * a ordem nova vale a partir do próximo ciclo do ajudante.
 */
export function assignHelperOrder(
  state: GameState,
  helperId: string,
  order: HelperOrder,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  if (!some(state.helpers, (h) => h.id === helperId)) {
    fail("ajudante_desconhecido", `Ajudante desconhecido: ${helperId}`, helperId)
  }
  void ctx
  const next = cloneState(state)
  find(next.helpers, (h) => h.id === helperId)!.order = order
  return result(next, [{ type: "ordem_atribuida", helperId, order }])
}

// ---------------------------------------------------------------------------
// Sociedade: pregação, troca e ajuda (sem vilão, sem conversão)
// ---------------------------------------------------------------------------

function ensureNeighbor(state: GameState, neighborId: string): void {
  if (!some(neighborRoster, (n) => n.id === neighborId)) {
    fail("vizinho_desconhecido", `Vizinho desconhecido: ${neighborId}`, neighborId)
  }
  if (!state.society.neighbors[neighborId]) {
    state.society.neighbors[neighborId] = { warningsHeard: 0, tradesDone: 0 }
  }
}

/**
 * Advertir os vizinhos (2Pe 2:5 [texto]; mecânica [especulação]): custa
 * tempo de obra — esse é o trade-off. Não há contador de conversão,
 * recompensa por debate nem recrutamento: o texto fecha em oito pessoas.
 * O que muda é o tom das despedidas (farewellTone/neighborStance).
 * A família segue trabalhando enquanto Noé prega.
 */
export function preachToNeighbors(
  state: GameState,
  neighborId: string,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state, "A porta já se fechou; a aldeia ficou para trás.")
  const [next, events] = begin<GameEvent>(state)
  ensureNeighbor(next, neighborId)
  next.society.neighbors[neighborId].warningsHeard += 1
  advanceTime(next, ctx.config.preachSeconds, ctx, events)
  events.unshift({
    type: "vizinhos_advertidos",
    neighborId,
    tom: neighborStance(next, neighborId),
  })
  return result(next, events)
}

/** Escambo simples com vizinhos: sem moeda, estoque limitado por vizinho. */
export function tradeWithNeighbor(
  state: GameState,
  offerId: string,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state, "Sem troca depois do selamento.")
  const offer = find(tradeOffers, (o) => o.id === offerId)
  if (!offer) {
    fail("troca_indisponivel", `Troca desconhecida: ${offerId}`)
  }
  const next = cloneState(state)
  ensureNeighbor(next, offer.neighborId)
  const neighbor = next.society.neighbors[offer.neighborId]
  if (neighbor.tradesDone >= offer.maxTrades) {
    fail("troca_indisponivel", "O vizinho não tem mais o que trocar.")
  }
  // Primavera: aldeia na colheita, troca encarece (entrega-se mais).
  const giveAmount = ceil(
    offer.give.amount * seasonEffectsOfState(state, ctx.config).tradeGive,
  )
  const balance = (resource: string) =>
    resource === FOOD ? next.foodDays : next.stockpile[resource as ResourceId]
  if (balance(offer.give.resource) < giveAmount) {
    fail(
      ESTOQUE_INSUFICIENTE,
      `Troca exige ${giveAmount} de ${offer.give.resource}.`,
    )
  }
  if (offer.give.resource === FOOD) {
    recordFoodBeat(next, ctx.catalog, ctx.config)
    next.foodDays -= giveAmount
  } else next.stockpile[offer.give.resource] -= giveAmount
  if (offer.receive.resource === FOOD) {
    next.foodDays += offer.receive.amount
    recordFoodPeak(next)
  } else next.stockpile[offer.receive.resource] += offer.receive.amount
  neighbor.tradesDone += 1
  const events: GameEvent[] = []
  advanceTime(next, ctx.config.tradeSeconds, ctx, events)
  events.unshift({ type: "troca_feita", offerId, neighborId: offer.neighborId })
  return result(next, events)
}

/**
 * Ajuda temporária de um vizinho por um dia, paga em alimento; ele vai
 * embora depois — mão de obra permanente enfraqueceria o elenco dos oito.
 */
export function respondToHelpOffer(
  state: GameState,
  accept: boolean,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  const neighborId = state.society.pendingHelpOffer
  if (!neighborId) {
    fail("sem_oferta_ajuda", "Nenhuma oferta de ajuda aguardando.")
  }
  const next = cloneState(state)
  next.society.pendingHelpOffer = null
  if (!accept) {
    return result(next, [{ type: "ajuda_recusada", neighborId }])
  }
  if (next.foodDays < HELP_OFFER.foodCostDays) {
    fail(
      ALIMENTO_INSUFICIENTE,
      `Ajudar por um dia custa ${HELP_OFFER.foodCostDays} dias de provisão em alimento.`,
      HELP_OFFER.foodCostDays,
    )
  }
  recordFoodBeat(next, ctx.catalog, ctx.config)
  next.foodDays -= HELP_OFFER.foodCostDays
  next.stockpile.madeira += HELP_OFFER.gain.madeira
  next.stockpile.betume += HELP_OFFER.gain.betume
  void ctx
  return result(next, [{ type: "ajuda_aceita", neighborId }])
}

// ---------------------------------------------------------------------------
// Transporte: trenó/jumento e carro de bois (DECISOES 7 aprovada)
// ---------------------------------------------------------------------------

function ensureTransportUnlocked(
  state: GameState,
  ctx: GameContext,
  fraction: number,
  label: string,
): void {
  if (state.voyage) {
    fail(NO_TRANSPORT, "A obra já selou; sem transporte novo.")
  }
  const progress = constructionFraction(state, ctx.catalog)
  if (progress < fraction) {
    fail(
      NO_TRANSPORT,
      `${label} só no meio da obra (${round(fraction * 100)}% dos módulos; agora ${round(progress * 100)}%).`,
    )
  }
}

/**
 * Trenó e jumento com alforjes: primeiro salto sobre o ombro. Construído
 * pela família no canteiro; a família segue trabalhando durante a feitura.
 */
export function acquireSledDonkey(
  state: GameState,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensurePlaying(state)
  if (state.logistics.transportTier !== SHOULDER) {
    fail(NO_TRANSPORT, "A família já tem transporte melhor que o ombro.")
  }
  ensureTransportUnlocked(state, ctx, ctx.config.sledDonkeyUnlockFraction, "Trenó e jumento")
  // Custo do trenó uma vez só (enxugar JS): mesmo valor.
  const { sledDonkeyCostWood } = ctx.config
  if (state.stockpile.madeira < sledDonkeyCostWood) {
    fail(
      ESTOQUE_INSUFICIENTE,
      `Trenó e cangalha pedem ${sledDonkeyCostWood} de madeira no estoque.`,
    )
  }
  const [next, events] = begin<GameEvent>(state)
  next.stockpile.madeira -= sledDonkeyCostWood
  advanceTime(next, ctx.config.sledDonkeySeconds, ctx, events)
  next.logistics.transportTier = SLED_DONKEY
  push(events, { type: "transporte_adquirido", tier: SLED_DONKEY, method: BUILD })
  return result(next, events)
}

/**
 * Carro de bois de roda maciça (OFICIOS §6): o grande salto logístico do
 * meio da obra — capacidade 4x a do ombro por viagem de trilha. Construído
 * pela família ou obtido por troca com a aldeia (alimento, sem moeda).
 * Limites honestos: não entra na mata fechada, não sobe a rampa, atola na
 * lama das chuvas/inverno. Desligável por `oxCartEnabled: false`.
 */
export function acquireOxCart(
  state: GameState,
  method: "construir" | "troca" = BUILD,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensurePlaying(state)
  const c = ctx.config
  if (!c.oxCartEnabled) {
    fail(
      NO_TRANSPORT,
      "Carro de bois desligado nesta configuração.",
    )
  }
  if (state.logistics.transportTier === OX_CART) {
    fail(NO_TRANSPORT, "A família já tem o carro de bois.")
  }
  if (state.logistics.transportTier !== SLED_DONKEY) {
    fail(
      NO_TRANSPORT,
      "Antes do carro: trenó e jumento (progressão do transporte).",
    )
  }
  ensureTransportUnlocked(state, ctx, c.oxCartUnlockFraction, "Carro de bois")
  // Custos do carro uma vez só (enxugar JS): mesmos valores.
  const { oxCartTradeFoodDays, oxCartCostWood, oxCartCostPitch } = c
  const [next, events] = begin<GameEvent>(state)
  if (method === "troca") {
    if (next.foodDays < oxCartTradeFoodDays) {
      fail(
        ALIMENTO_INSUFICIENTE,
        `Troca do carro pede ${oxCartTradeFoodDays} dias de provisão em alimento.`,
        oxCartTradeFoodDays,
      )
    }
    recordFoodBeat(next, ctx.catalog, c)
    next.foodDays -= oxCartTradeFoodDays
    advanceTime(next, c.tradeSeconds, ctx, events)
  } else {
    if (
      next.stockpile.madeira < oxCartCostWood ||
      next.stockpile.betume < oxCartCostPitch
    ) {
      fail(
        ESTOQUE_INSUFICIENTE,
        `Carro pede ${oxCartCostWood} de madeira e ${oxCartCostPitch} de betume no estoque.`,
      )
    }
    next.stockpile.madeira -= oxCartCostWood
    next.stockpile.betume -= oxCartCostPitch
    advanceTime(next, c.oxCartBuildSeconds, ctx, events)
  }
  next.logistics.transportTier = OX_CART
  next.logistics.oxCartStatus = CART_READY
  next.logistics.mudLoad = 0
  push(events, { type: "transporte_adquirido", tier: OX_CART, method })
  return result(next, events)
}

/** Desatola o carro da lama: tempo de família, sem perda de material. */
export function unstickOxCart(
  state: GameState,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensureYard(state)
  if (state.logistics.oxCartStatus !== CART_STUCK) {
    fail("carro_nao_atolado", "O carro não está atolado.")
  }
  const [next, events] = begin<GameEvent>(state)
  advanceTime(next, ctx.config.oxCartUnstickSeconds, ctx, events)
  next.logistics.oxCartStatus = CART_READY
  next.logistics.mudLoad = 0
  push(events, { type: "carro_desatolado" })
  return result(next, events)
}

/** Passagem de tempo sem ação (espera, noite, cutscene). */
export function tick(
  state: GameState,
  seconds: number,
  ctx: GameContext = defaultContext,
): ActionResult {
  ensurePositive(seconds, "Tempo decorrido")
  if (state.status !== PLAYING) return result(state, [])
  const [next, events] = begin<GameEvent>(state)
  advanceTime(next, seconds, ctx, events)
  return result(next, events)
}
