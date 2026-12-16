import { ceil, min, stringify, values, setOf, mapOf, isSet, len, filter, every, find, push, reduce, slice, sort, idx } from "./rows"
import {
  acquireOxCart,
  acquireSledDonkey,
  assignHelperOrder,
  defaultContext,
  embarkGroup,
  sealArk,
  setDoorOpen,
  tick,
  unstickOxCart,
  type GameContext,
  type GameEvent,
} from "./actions"
import { remainingNeeds } from "./helpers"
import {
  advanceVoyage, buildAltar, exitArk, gatherFood, makeCovenant,
  offerSacrifice, openWindow, sendDove, sendRaven, VOYAGE_FOOD_DAYS,
} from "./voyage"
import { seasonAt } from "./logistics"
import {
  canEmbark,
  configForDifficulty,
  createGame,
  missingMaterials,
  IDLE,
  OX_CART,
  PLAYING,
  SHOULDER,
  SLED_DONKEY,
  CART_READY,
  CART_STUCK,
  PADRAO,
  COLLECT_WOOD,
  COLLECT_PITCH,
  TRANSPORT,
  WORK,
  DAWN,
  MIDDAY,
  EVENING,
  VIGIL,
  ESTACAO_MUDOU,
  PRESSAO_PRAZO,
  BUILD,
  type Difficulty,
  type GameState,
  type HelperOrder,
  type InsideRound,
  type Season,
  type TransportTier,
} from "./state"
import {
  insideRoundCapacity,
  performInsideRound,
  DOENCA_SINALIZADA,
  INSIDE_TASKS,
  type InsideTask,
} from "./year-inside"

// Simulação de balanceamento headless: uma política simples de ordens joga
// a economia inteira (379 módulos + 162 grupos) só com os 7 ajudantes e o
// jogador embarcando animais, para provar duração/viagens dentro do prazo.
// Determinística: mesma entrada, mesmo relatório. É também a referência de
// como um jogador razoável distribuiria a família.

export interface BalanceReport {
  status: GameState["status"]
  elapsedSeconds: number
  elapsedHours: number
  deadlineSeconds: number
  /** Folga até o prazo (negativa = estourou). */
  marginSeconds: number
  modulesDone: number
  groupsEmbarked: number
  treesFelled: number
  /** Viagens de coleta concluídas pelos ajudantes (depósitos no estoque). */
  helperCollectionTrips: number
  /** Viagens de entrega estoque -> módulo concluídas pelos ajudantes. */
  helperDeliveryTrips: number
  /** Viagens do jogador: zero nesta política (ele só embarca animais). */
  playerTrips: number
  orderChanges: number
  pressureEvents: number
  /** Dias de provisão armazenados antes de selar (Gn 6:21). */
  foodDaysStored: number
  /** Dias de viagem até a saída (Gn 7-8). */
  voyageDays: number
  /** Grupos limpos elegíveis no holocausto (Gn 8:20). */
  offeredGroups: number
  difficulty: Difficulty
  /** Dias jogáveis representativos planejados do ano dentro (por modo). */
  insidePlayableDaysPlanned: number
  playableDaysCompleted: number
  roundsCompleted: number
  /** Sinais de doença surgidos no ano dentro (quarentena, sem morte). */
  diseaseSignals: number
  /** Rodada 7 decidida: sistemas ligados nesta simulação. */
  seasonsEnabled: boolean
  oxCartEnabled: boolean
  seasonChanges: number
  finalSeason: Season | null
  transportTier: TransportTier
  cartTrips: number
  cartStuckEvents: number
}

export interface SimulateOptions {
  /** Sobrescreve config.seasonsEnabled (DECISOES 6 aprovada; só teste). */
  seasonsEnabled?: boolean
  /** Sobrescreve config.oxCartEnabled (DECISOES 7 aprovada; só teste). */
  oxCartEnabled?: boolean
}

/**
 * Prontos para trabalhar × esperando material numa passada só
 * (rodada 9): a política roda a cada tick da simulação; contar os
 * dois em varreduras separadas dos 379 módulos dobrava o custo.
 */
function moduleBottleneck(
  state: GameState,
  ctx: GameContext,
): { readyToWork: number; waitingMaterial: number } {
  let readyToWork = 0
  let waitingMaterial = 0
  for (const def of ctx.catalog.modules) {
    if (state.modules[def.id]?.done) continue
    if (!every(def.requires, (req) => state.modules[req]?.done)) continue
    const missing = missingMaterials(state, def)
    if (missing.madeira === 0 && missing.betume === 0) readyToWork++
    else waitingMaterial++
  }
  return { readyToWork, waitingMaterial }
}

/**
 * Distribui os 7 ajudantes conforme o gargalo do momento: trabalhadores
 * para módulos com material completo, transportadores para o estoque não
 * parar, coletores para o que ainda falta garantir. Mais eficientes
 * trabalham; os demais coletam/transportam.
 */
function desiredOrders(state: GameState, ctx: GameContext): HelperOrder[] {
  const { readyToWork, waitingMaterial } = moduleBottleneck(state, ctx)
  const needs = remainingNeeds(state, ctx.catalog)
  const needWood = needs.madeira
  const needPitch = needs.betume
  const stock = state.stockpile.madeira + state.stockpile.betume

  const orders: HelperOrder[] = []
  const workers = min(3, readyToWork)
  for (let i = 0; i < workers; i++) push(orders, WORK)
  // Com o carro pronto, um transportador basta (capacidade 4x): a mão
  // que sobra volta para obra/coleta — é o salto logístico sentido.
  const carrierCap =
    state.logistics.transportTier === OX_CART &&
    state.logistics.oxCartStatus === CART_READY &&
    ctx.config.oxCartEnabled
      ? 1
      : state.logistics.transportTier === SLED_DONKEY
        ? 1
        : 2
  const carriers =
    stock > 0 && waitingMaterial > 0 ? min(carrierCap, waitingMaterial) : 0
  for (let i = 0; i < carriers; i++) push(orders, TRANSPORT)
  if (needPitch > 0 && len(orders) < len(state.helpers)) push(orders, COLLECT_PITCH)
  while (len(orders) < len(state.helpers) && needWood > 0) {
    push(orders, COLLECT_WOOD)
  }
  while (len(orders) < len(state.helpers) && needPitch > 0) {
    push(orders, COLLECT_PITCH)
  }
  while (len(orders) < len(state.helpers)) {
    // Sem coleta pendente: reforça obra/transporte, ou fica ocioso no fim.
    if (readyToWork > workers) push(orders, WORK)
    else if (waitingMaterial > 0) push(orders, TRANSPORT)
    else push(orders, IDLE)
  }
  return orders
}

/** Política de prioridades do ano dentro: cobre as necessidades da ronda. */
function insidePriorities(state: GameState): InsideTask[] {
  const round: InsideRound = state.voyage!.inside.currentRound
  // Índices em INSIDE_TASKS por ronda (enxugar JS): mesma lista,
  // na mesma ordem — amanhecer, meio-dia, entardecer, vigília.
  const wanted = ["0175", "4368", "1320", "72"]
  const capacity = insideRoundCapacity(state)
  const list = [...wanted[idx([DAWN, MIDDAY, EVENING, VIGIL], round)]].map(
    (i) => INSIDE_TASKS[+i],
  )
  if (len(list) <= capacity) return list
  // No padrão falta uma mão: roda o que fica para amanhã, sem repetir o
  // mesmo esquecimento todo dia (é a decisão que o jogador faria).
  const drop =
    state.voyage!.inside.playableDaysCompleted % len(list)
  return slice(filter(list, (_, i) => i !== drop), 0, capacity)
}

function simulateBalanceUncached(
  baseCtx: GameContext,
  stepSeconds: number,
  difficulty: Difficulty,
  options: SimulateOptions,
): BalanceReport {
  // Sem pregação (trade-off opcional não entra na política). O modo muda
  // prazo/derrota e o comprimento do ano dentro (história comprime mais).
  // Estações/carro decididos e parametrizados: options liga/desliga p/ teste
  // para comparar o arco com e sem (DECISOES 6 e 7).
  const config = configForDifficulty(difficulty, baseCtx.config)
  if (isSet(options.seasonsEnabled)) {
    config.seasonsEnabled = options.seasonsEnabled
  }
  if (isSet(options.oxCartEnabled)) {
    config.oxCartEnabled = options.oxCartEnabled
  }
  const ctx: GameContext = { catalog: baseCtx.catalog, config }
  let state = createGame(ctx.catalog, ctx.config, { difficulty })
  const report: BalanceReport = {
    status: state.status,
    elapsedSeconds: 0,
    elapsedHours: 0,
    deadlineSeconds: ctx.config.deadlineSeconds,
    marginSeconds: ctx.config.deadlineSeconds,
    modulesDone: 0,
    groupsEmbarked: 0,
    treesFelled: 0,
    helperCollectionTrips: 0,
    helperDeliveryTrips: 0,
    playerTrips: 0,
    orderChanges: 0,
    pressureEvents: 0,
    foodDaysStored: 0,
    voyageDays: 0,
    offeredGroups: 0,
    difficulty,
    insidePlayableDaysPlanned: reduce(values(ctx.config.insidePlayableDays), (a, b) => a + b, 0),
    playableDaysCompleted: 0,
    roundsCompleted: 0,
    diseaseSignals: 0,
    seasonsEnabled: ctx.config.seasonsEnabled,
    oxCartEnabled: ctx.config.oxCartEnabled,
    seasonChanges: 0,
    finalSeason: seasonAt(0, ctx.config),
    transportTier: SHOULDER,
    cartTrips: 0,
    cartStuckEvents: 0,
  }
  const deliveryTripIds = setOf<number>()
  const tally = (events: GameEvent[]) => {
    for (const event of events) {
      if (event.type === "ajudante_depositou") report.helperCollectionTrips++
      else if (event.type === "ajudante_entregou") {
        // Rota do carro entrega em vários módulos: viagem física é uma.
        if (!deliveryTripIds.has(event.tripId)) {
          deliveryTripIds.add(event.tripId)
          report.helperDeliveryTrips++
        }
      }
      else if (event.type === PRESSAO_PRAZO) report.pressureEvents++
      else if (event.type === ESTACAO_MUDOU) report.seasonChanges++
      else if (event.type === "carro_atolado") report.cartStuckEvents++
    }
  }

  // Teto de iterações: prazo + folga, para a simulação nunca girar infinita.
  const maxSteps = ceil(ctx.config.deadlineSeconds / stepSeconds) + 10_000
  const embarkedSet = setOf(state.embarkedGroups)
  for (let step = 0; step < maxSteps && state.status === PLAYING; step++) {
    // Uma contagem serve para allDone e para a fração da obra.
    let modulesDone = 0
    for (const m of ctx.catalog.modules) {
      if (state.modules[m.id]?.done) modulesDone++
    }
    const allDone = modulesDone >= len(ctx.catalog.modules)
    const allEmbarked =
      len(state.embarkedGroups) >= len(ctx.catalog.animalGroups)
    if (allDone && allEmbarked) {
      // Alimento antes de selar (Gn 6:21): provisão para a viagem inteira.
      if (state.foodDays < VOYAGE_FOOD_DAYS + 10) {
        state = gatherFood(state, min(30, VOYAGE_FOOD_DAYS + 10 - state.foodDays), ctx).state
        continue
      }
      const sealed = sealArk(state, ctx)
      tally(sealed.events)
      state = sealed.state
      break
    }

    // Transporte: desatola o carro e compra o salto quando há folga de
    // estoque (não rouba material de módulo esperando entrega).
    if (state.logistics.oxCartStatus === CART_STUCK) {
      const freed = unstickOxCart(state, ctx)
      tally(freed.events)
      state = freed.state
      continue
    }
    const fraction =
      len(ctx.catalog.modules) === 0
        ? 1
        : modulesDone / len(ctx.catalog.modules)
    if (
      state.logistics.transportTier === SHOULDER &&
      fraction >= ctx.config.sledDonkeyUnlockFraction &&
      state.stockpile.madeira >= ctx.config.sledDonkeyCostWood + 8
    ) {
      const acquired = acquireSledDonkey(state, ctx)
      tally(acquired.events)
      state = acquired.state
      continue
    }
    if (
      ctx.config.oxCartEnabled &&
      state.logistics.transportTier === SLED_DONKEY &&
      fraction >= ctx.config.oxCartUnlockFraction &&
      state.stockpile.madeira >= ctx.config.oxCartCostWood + 8 &&
      state.stockpile.betume >= ctx.config.oxCartCostPitch + 2
    ) {
      const acquired = acquireOxCart(state, BUILD, ctx)
      tally(acquired.events)
      state = acquired.state
      continue
    }

    // Ordens da família conforme o gargalo (mais eficientes primeiro).
    const orders = desiredOrders(state, ctx)
    const byEfficiency = sort([...state.helpers], 
      (a, b) => b.efficiency - a.efficiency,
    )
    byEfficiency.forEach((helper, index) => {
      if (helper.order !== orders[index]) {
        const assigned = assignHelperOrder(state, helper.id, orders[index], ctx)
        tally(assigned.events)
        state = assigned.state
        report.orderChanges++
      }
    })

    // Jogador: abre a porta quando ela existe e embarca quem já pode,
    // enquanto a família segue construindo (tempo do embarque também
    // avança os ajudantes).
    if (state.modules["PORTA"]?.done && !state.doorOpen) {
      state = setDoorOpen(state, true, ctx).state
    }
    const embarkable = find(ctx.catalog.animalGroups, 
      (g) => !embarkedSet.has(g.id) && canEmbark(state, ctx.catalog, g.id),
    )
    if (embarkable) {
      embarkedSet.add(embarkable.id)
      const result = embarkGroup(state, embarkable.id, ctx)
      tally(result.events)
      state = result.state
    } else {
      const result = tick(state, stepSeconds, ctx)
      tally(result.events)
      state = result.state
    }
  }

  // Ano dentro jogável: dias representativos em três rondas + vigília,
  // com passagem narrada entre eles; marcos e aves seguem o relato.
  if (state.voyage && state.status === PLAYING) {
    const playDay = () => {
      for (let round = 0; round < 4 && state.status === PLAYING; round++) {
        const result = performInsideRound(
          state,
          insidePriorities(state),
          ctx.catalog,
        )
        report.diseaseSignals += len(
          filter(result.events, (e) => e.type === DOENCA_SINALIZADA),
        )
        state = result.state
      }
    }
    let guard = 0
    while (
      state.voyage!.day < 263 &&
      state.status === PLAYING &&
      guard++ < 40
    ) {
      playDay()
    }
    state = openWindow(state).state
    state = sendRaven(state).state
    state = sendDove(state).state // volta
    state = advanceVoyage(state, 7, { care: true, catalog: ctx.catalog }).state
    state = sendDove(state).state // folha de oliveira
    guard = 0
    while (
      state.voyage!.day < 314 &&
      state.status === PLAYING &&
      guard++ < 40
    ) {
      playDay()
    }
    state = sendDove(state).state // não volta
    state = advanceVoyage(state, 56, { care: true, catalog: ctx.catalog }).state
    state = exitArk(state).state
    state = buildAltar(state).state
    state = offerSacrifice(state, ctx).state
    state = makeCovenant(state).state
  }
  report.foodDaysStored = VOYAGE_FOOD_DAYS + 10
  report.voyageDays = state.voyage?.day ?? 0
  report.offeredGroups = state.voyage?.offeredGroups.length ?? 0
  report.playableDaysCompleted =
    state.voyage?.inside.playableDaysCompleted ?? 0
  report.roundsCompleted = state.voyage?.inside.roundsCompleted ?? 0
  report.status = state.status
  report.elapsedSeconds = state.elapsedSeconds
  report.elapsedHours = state.elapsedSeconds / 3600
  report.marginSeconds = ctx.config.deadlineSeconds - state.elapsedSeconds
  report.modulesDone = len(
    filter(ctx.catalog.modules, (m) => state.modules[m.id]?.done),
  )
  report.groupsEmbarked = len(state.embarkedGroups)
  report.treesFelled = ctx.catalog.treeCount - state.treesStanding
  report.finalSeason = seasonAt(state.elapsedSeconds, ctx.config)
  report.transportTier = state.logistics.transportTier
  report.cartTrips = state.logistics.cartTrips
  return report
}

// A simulação é pura e determinística (mesma entrada, mesmo
// relatório): memoizar por catálogo+config+passo+modo evita repetir
// o arco inteiro quando vários testes/painéis pedem o mesmo relatório
// no mesmo processo (rodada 9 — eram 10 simulações completas na
// suíte, 8 duplicadas exatas). Devolve cópia: quem chama pode mutar
// o relatório sem envenenar o cache. Config é dado puro (JSON), sem
// função; ordem de chaves diferente só perde o cache, nunca erra.
const simulationCache = new WeakMap<
  GameContext["catalog"],
  Map<string, BalanceReport>
>()

export function simulateBalance(
  baseCtx: GameContext = defaultContext,
  stepSeconds = 60,
  difficulty: Difficulty = PADRAO,
  options: SimulateOptions = {},
): BalanceReport {
  const config = configForDifficulty(difficulty, baseCtx.config)
  if (isSet(options.seasonsEnabled)) {
    config.seasonsEnabled = options.seasonsEnabled
  }
  if (isSet(options.oxCartEnabled)) {
    config.oxCartEnabled = options.oxCartEnabled
  }
  const key = `${stepSeconds}|${difficulty}|${stringify(config)}`
  let byKey = simulationCache.get(baseCtx.catalog)
  if (!byKey) {
    byKey = mapOf()
    simulationCache.set(baseCtx.catalog, byKey)
  }
  const cached = byKey.get(key)
  if (cached) return { ...cached }
  const report = simulateBalanceUncached(baseCtx, stepSeconds, difficulty, options)
  byKey.set(key, report)
  return { ...report }
}
