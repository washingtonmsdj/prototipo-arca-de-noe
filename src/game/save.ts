import { defaultCatalog, FOOD, isAltarEligible, PITCH, RESOURCES as RES, WOOD, zeroResources, type GameCatalog } from "./catalog"
import { seasonAt, transportSpec } from "./logistics"
import { floor, max, max0, min, entries, values, keys, assign, finite, isArray, stringify, parseJson, setOf, mapOf, split, isTrue, isStr, isNum, isSet, len, has, filter, find, map, every, push, reduce, some, or0, idx } from "./rows"
import { HELP_OFFER, OFERTA_AJUDA, societyEvents, tradeOffers } from "./society"
import {
  careClassOf,
  playableDayDates,
  signalForNeglect,
  VOYAGE_MILESTONES,
} from "./year-inside"
import {
  CARE_CLASSES,
  conditionFloor,
  configForDifficulty,
  constructionFraction,
  createGame,
  createVoyage,
  defaultConfig,
  embarkBlockers,
  missingMaterials,
  IDLE,
  COLLECTING,
  DELIVERING,
  WORKING,
  OX_CART,
  SLED_DONKEY,
  FIRST_RAINS,
  QUARANTINE,
  RECOVERING,
  PLAYING,
  VICTORY,
  DEFEAT,
  SHOULDER,
  CART_READY,
  CART_UNAVAILABLE,
  CART_STUCK,
  TRANSPORTING,
  DAWN,
  RESTED,
  PADRAO,
  PRESSURE_THRESHOLDS,
  sealBlockers,
  type GameState,
  type Season,
} from "./state"

// Save serializável: o estado já é JSON puro (sem Map/Set/funções), então
// salvar é stringify com envelope versionado e carregar é validar contra o
// catálogo. Onde gravar (arquivo no desktop/Steam, localStorage na prévia
// web) é decisão da camada de plataforma, fora deste núcleo.

export interface SaveEnvelope {
  game: "arca-de-noe"
  saveVersion: 1
  savedAtElapsedSeconds: number
  state: GameState
}

export function serializeGame(state: GameState): string {
  const envelope: SaveEnvelope = {
    game: "arca-de-noe",
    saveVersion: 1,
    savedAtElapsedSeconds: state.elapsedSeconds,
    state,
  }
  return stringify(envelope)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && isSet(value) && !isArray(value)
}

/** Save inválido (enxugar JS): prefixo e Error uma vez só. */
const badSave: (msg: string) => never = (msg) => {
  throw new Error(`Save inválido: ${msg}`)
}

function nonNegative(value: unknown, label: string): number {
  if (!isNum(value) || !finite(value) || value < 0)
    badSave(`${label} deve ser número >= 0.`)
  return value
}

/** Enum do save: valor fora da lista volta undefined (Agente 3). */
function oneOf<T extends string = string>(
  value: unknown,
  options: readonly T[] | string,
): T | undefined {
  const list = isStr(options) ? split(options, "|") : options
  return has(list, value as T) ? (value as T) : undefined
}

/** Enum com padrão (enxugar JS): mesmo oneOf + fallback, uma vez só. */
const pick = <T>(v: unknown, o: string | readonly string[], f: T): T =>
  (oneOf(v, o) as T | undefined) ?? f

/** Texto/lista do save (enxugar JS): mesmas guardas, uma vez só. */
const arr = (v: unknown): unknown[] => (isArray(v) ? v : [])
/** Sem repetidos / conjunto de ids (enxugar JS): uma vez só. */
const uniq = <T>(v: T[]): T[] => [...setOf(v)]
const idSet = (xs: readonly { id: string }[]) => setOf(map(xs, (x) => x.id))

/** Contador inteiro do save: mesmo nonNegative, truncado (Agente 3). */
function intNonNegative(value: unknown, label: string): number {
  return floor(nonNegative(value, label))
}

/**
 * Carrega e valida um save. Módulos/grupos desconhecidos (catálogo mudou
 * entre versões) são descartados e módulos novos entram zerados, para o
 * save sobreviver a atualizações de conteúdo em vez de quebrar.
 */
export function deserializeGame(
  json: string,
  catalog: GameCatalog = defaultCatalog,
): GameState {
  let parsed: unknown
  try {
    parsed = parseJson(json)
  } catch {
    badSave("JSON ilegível.")
  }
  if (!isRecord(parsed) || parsed.game !== "arca-de-noe" || parsed.saveVersion !== 1) {
    badSave("envelope não reconhecido.")
  }
  const raw = parsed.state
  if (!isRecord(raw) || raw.version !== 1) {
    badSave("estado ausente ou de outra versão.")
  }
  if (!oneOf(raw.status, [PLAYING, VICTORY, DEFEAT])) {
    badSave("status desconhecido.")
  }

  const state = createGame(catalog)
  const groups = catalog.animalGroups
  const defs = catalog.modules
  const treeCount = catalog.treeCount
  // Objetos do estado que a carga só muta por dentro (enxugar JS):
  // alias uma vez só, mesma identidade — nada aqui é reatribuído.
  const { society, helpers, modules: progressById, carrying, stockpile } = state
  // IDs conhecidos uma vez só (enxugar JS): mesmas conferências.
  const moduleIds = idSet(defs)
  const groupIds = idSet(groups)
  const altarIds = idSet(filter(groups, isAltarEligible))
  // Contadores do save por chave (enxugar JS): mesmo valor e mesmo
  // rótulo de erro, derivado do prefixo + chave.
  const loadCounters = (
    target: object,
    source: Record<string, unknown>,
    prefix: string,
    ints: readonly string[],
    nums: readonly string[] = [],
  ) => {
    const out = target as Record<string, number>
    for (const k of ints)
      out[k] = intNonNegative(or0(source[k]), `${prefix}.${k}`)
    for (const k of nums)
      out[k] = nonNegative(or0(source[k]), `${prefix}.${k}`)
  }
  state.status = raw.status as GameState["status"]
  // Rodada 4: dificuldade/sociedade. Save antigo não tem os campos e era
  // jogado com prazo/derrota: carrega como "padrao" para não mudar a
  // regra no meio da partida; jogo novo nasce em "historia".
  state.difficulty = pick(raw.difficulty, "historia|padrao", PADRAO)
  if (isRecord(raw.society)) {
    const rawSociety = raw.society
    const neighbors = society.neighbors
    if (isRecord(rawSociety.neighbors)) {
      for (const [id, saved] of entries(rawSociety.neighbors)) {
        if (!isRecord(saved) || !neighbors[id]) continue
        loadCounters(neighbors[id], saved, "society", [
          "warningsHeard",
          "tradesDone",
        ])
        // Escambo não passa do estoque do vizinho (maxTrades da oferta;
        // o contador é do vizinho e cada oferta cobra o seu teto).
        neighbors[id].tradesDone = min(
          neighbors[id].tradesDone,
          reduce(tradeOffers, 
            (acc, o) => (o.neighborId === id ? max(acc, o.maxTrades) : acc),
            0,
          ),
        )
      }
    }
    society.eventsSeen = filter(arr(rawSociety.eventsSeen), isStr)
    society.pendingHelpOffer =
      isStr(rawSociety.pendingHelpOffer) && neighbors[rawSociety.pendingHelpOffer]
        ? rawSociety.pendingHelpOffer
        : null
  }
  state.elapsedSeconds = nonNegative(raw.elapsedSeconds, "elapsedSeconds")
  // Relógio/config/mãos uma vez só (enxugar JS): mesmos valores,
  // reusados nos tetos abaixo; nenhum muda durante a carga.
  const elapsed = state.elapsedSeconds
  const config = configForDifficulty(state.difficulty)
  // Config padrão uma vez só (enxugar JS): mesmo objeto; campos
  // repetidos da régua moram em alias uma vez só, mesmos valores.
  const cfg = defaultConfig
  const {
    oxCartUnstickSeconds: unstickSeconds,
    sledDonkeySeconds,
    sledDonkeyCostWood,
    oxCartMudThreshold,
    pitchSecondsPerUnit,
    woodPerTree,
    tradeSeconds,
    oxCartTradeFoodDays,
    oxCartCostWood,
    oxCartCostPitch,
    oxCartTransportSeconds,
    harvestSeconds,
    deadlineSeconds,
    embarkSecondsPerIndividual,
  } = cfg
  const hands = reduce(helpers, (acc, h) => acc + h.efficiency, 1)
  // Sociedade dentro do relógio: cada troca custou tradeSeconds
  // (tradeWithNeighbor) e cada advertência, preachSeconds
  // (preachToNeighbors) — contador solto não inventa trocas (nem
  // a mercadoria delas, na fonte abaixo) nem muda o tom da
  // despedida sem o tempo ter passado. Aloca na ordem do elenco,
  // escambo antes da pregação, e o tempo gasto sai do mesmo
  // relógio do embarque, abaixo: trocar, pregar e conduzir os
  // animais são ações sequenciais do jogador, o mesmo segundo
  // não paga duas delas.
  let societySeconds = 0
  // Alocação do relógio uma vez só (enxugar JS): mesma ordem do
  // elenco e mesmo teto por contador, escambo antes da pregação.
  const allocateClock = (
    key: "tradesDone" | "warningsHeard",
    seconds: number,
  ) => {
    let budget = floor((elapsed - societySeconds) / seconds)
    for (const neighbor of values(society.neighbors)) {
      neighbor[key] = min(neighbor[key], budget)
      budget -= neighbor[key]
      societySeconds += neighbor[key] * seconds
    }
  }
  allocateClock("tradesDone", tradeSeconds)
  allocateClock("warningsHeard", cfg.preachSeconds)
  // Equipamento dentro do relógio: o trenó custou
  // sledDonkeySeconds de feitura (acquireSledDonkey) e o carro,
  // depois dele, ao menos a troca de tradeSeconds
  // (acquireOxCart; construir custa mais) — ações sequenciais do
  // jogador, então esse tempo sai do mesmo relógio do embarque e
  // de reunir alimento, abaixo. A validade do tier (fração,
  // custo, fonte) segue conferida na logística, mais abaixo; save
  // legítimo nunca perde o equipamento ali, pois fração e fonte
  // só crescem depois da aquisição.
  const rawLogistics = isRecord(raw.logistics) ? raw.logistics : null
  // Desatolar também é ação sequencial do jogador
  // (unstickOxCart): cada atolamento já desfeito custou
  // oxCartUnstickSeconds do mesmo relógio — carro pronto com
  // atolamento registrado pagou o desatolamento, e o atolamento
  // em curso ainda não. Contador capa nas viagens que o pagaram
  // (3 por atolamento, como na logística abaixo). Viagem de
  // carro só existe depois da aquisição e fora do desatolamento
  // (finishCartTrip): viagens e desatolamentos disputam a mesma
  // janela do relógio depois do equipamento — contador solto
  // não inventa 72 viagens e 10 desatolamentos nos mesmos
  // segundos, nem viagem antes de o carro existir.
  const tier = rawLogistics?.transportTier
  const rawCounter = (key: string) =>
    max0( floor(or0(rawLogistics?.[key] as number)))
  const equipmentBase =
    tier === OX_CART
      ? sledDonkeySeconds + tradeSeconds
      : tier === SLED_DONKEY
        ? sledDonkeySeconds
        : 0
  const rawTrips = tier === OX_CART ? rawCounter("cartTrips") : 0
  // Mãos por viagem uma vez só (enxugar JS): duração na estação
  // mais rápida pelas mãos mais rápidas, e o custo em mãos dela
  // (duração × eficiência do condutor) reusado no teto abaixo.
  const tripHandSeconds = oxCartTransportSeconds * 0.9
  const tripSeconds =
    tripHandSeconds / max(...map(helpers, (h) => h.efficiency))
  const window = elapsed - equipmentBase
  const unsticksCap =
    tier === OX_CART
      ? max0(
          min(
            min(rawCounter("cartStuckCount"), floor(rawTrips / 3)) -
              (rawLogistics!.oxCartStatus === CART_STUCK ? 1 : 0),
            floor(
              (elapsed - societySeconds - equipmentBase) /
                unstickSeconds,
            ),
          ),
        )
      : 0
  let cartTripsCap = min(
    rawTrips,
    max0(
      floor((window - unsticksCap * unstickSeconds) / tripSeconds),
    ),
  )
  if (cartTripsCap < 3 * unsticksCap) {
    // Desatolamentos que as viagens sustentam: o par consistente
    // maior que cabe na janela (3 viagens por atolamento).
    cartTripsCap = min(
      rawTrips,
      max0(
        floor(window / (tripSeconds + unstickSeconds / 3)) + 2,
      ),
    )
    const fits = (t: number) =>
      floor(t / 3) * unstickSeconds + t * tripSeconds <= window
    while (cartTripsCap && !fits(cartTripsCap)) cartTripsCap--
    while (cartTripsCap < rawTrips && fits(cartTripsCap + 1)) cartTripsCap++
  }
  const unsticks = min(unsticksCap, floor(cartTripsCap / 3))
  const equipmentSeconds =
    equipmentBase + unsticks * unstickSeconds
  // Embarque dentro do relógio, já aqui: conduzir cada grupo
  // custa quantity × embarkSecondsPerIndividual (embarkGroup) e
  // esse tempo está no relógio da obra, depois do que escambo e
  // pregação já gastaram dele — lista solta não embarca os 162
  // grupos (1.092 indivíduos, ~9,1 h) no instante zero nem sela
  // antes de a condução ter acontecido. Mantém a ordem de
  // embarque: o que o relógio não pagou ainda não entrou. O
  // tempo da condução também sai do relógio de reunir alimento,
  // abaixo: conduzir e reunir são ações sequenciais do jogador.
  let embarkSeconds = 0
  // Custo de condução por grupo mantido (enxugar JS): mesma
  // ordem do embarque, reusado se a construção do carro
  // derrubar o fim da fila abaixo.
  const embarkCosts: number[] = []
  let embarkLeft = elapsed - societySeconds - equipmentSeconds
  const embarkedKept = uniq(
    filter(arr(raw.embarkedGroups), 
      (id): id is string => isStr(id) && groupIds.has(id),
    ),
  ).filter((id) => {
    const cost =
      find(groups, (g) => g.id === id)!.quantity *
      embarkSecondsPerIndividual
    embarkLeft -= cost
    if (embarkLeft < 0) return false
    embarkSeconds += cost
    push(embarkCosts, cost)
    return true
  })
  // Provisão coerente, já aqui: reunir alimento custa
  // foodSecondsPerDayProvision por dia (gatherFood; estação mais
  // favorável rende ×0,95) do mesmo relógio sequencial do jogador
  // que escambo, pregação, equipamento e condução já gastaram, e
  // o escambo só entrega o líquido das trocas registradas
  // (tradeWithNeighbor: tradesDone por vizinho, teto maxTrades, e
  // o entregue sai da mesma fonte — preço da estação nunca abaixo
  // do base, tradeGive >= 1) — contador solto não sela
  // subabastecido nem inventa o ano inteiro nem mercadoria de
  // troca que nunca aconteceu, e o recebido não conta sem o
  // entregue (Gn 6:21). O relógio da obra para no selamento,
  // então o mesmo teto vale para a provisão registrada no selo.
  const tradeNet = (resource: string) =>
    reduce(tradeOffers, (acc, o) => {
      const n = min(
        or0(society.neighbors[o.neighborId]?.tradesDone),
        o.maxTrades,
      )
      return (
        acc +
        ((o.receive.resource === resource ? o.receive.amount : 0) -
          (o.give.resource === resource ? o.give.amount : 0)) *
          n
      )
    }, 0)
  const sequentialBase =
    societySeconds + equipmentSeconds + embarkSeconds
  const foodRate = cfg.foodSecondsPerDayProvision * 0.95
  const tradeFood = tradeNet(FOOD)
  const foodCap =
    max0( elapsed - sequentialBase) / foodRate + tradeFood
  state.foodDays = min(nonNegative(or0(raw.foodDays), "foodDays"), foodCap)
  const rawVoyage = isRecord(raw.voyage) ? raw.voyage : null
  const sealedFood = rawVoyage
    ? min(
        nonNegative(
          rawVoyage.foodDaysAtSeal ?? state.foodDays,
          "voyage.foodDaysAtSeal",
        ),
        foodCap,
      )
    : state.foodDays
  // Provisão guardada uma vez só (enxugar JS): a maior entre a
  // atual e a do selo, reusada nos custos em alimento abaixo.
  const foodHeld = max(state.foodDays, sealedFood)
  // Segundos sequenciais do jogador uma vez só: sociedade,
  // equipamento/desatolamento, condução e reunir alimento (o que
  // o escambo não entregou, na melhor estação) ocuparam as mãos
  // dele — nesses segundos ele não derrubou árvore, coletou
  // betume nem trabalhou módulo (os ajudantes, em paralelo, sim).
  // Os tetos de floresta, betume e trabalho abaixo descontam esse
  // tempo da mão do jogador (eficiência 1 em `hands`); sem isso,
  // o mesmo segundo pagava pregação/troca/condução/alimento e obra.
  // Tempo de reunir uma provisão (enxugar JS): o que o escambo
  // não entregou, na melhor estação, uma vez só.
  const gatherSeconds = (days: number) =>
    max0( days - tradeFood) * foodRate
  const sequentialSeconds = sequentialBase + gatherSeconds(sealedFood)
  const handsSeconds = elapsed * hands - sequentialSeconds
  // Ajudantes (rodada 2); save antigo não tem o campo e entra com
  // elenco zerado. Parse antes do teto da floresta: árvore reservada
  // só existe com coletor de madeira em curso (startTask).
  {
    const savedHelpers = arr(raw.helpers)
    const orders = "ocioso|coletar_madeira|coletar_betume|transportar|trabalhar"
    const phases = "ocioso|coletando|transportando|entregando|trabalhando"
    for (const saved of savedHelpers) {
      if (!isRecord(saved)) continue
      const helper = find(helpers, (h) => h.id === saved.id)
      if (!helper) continue
      helper.order = pick(saved.order, orders, helper.order)
      helper.phase = pick(saved.phase, phases, helper.phase)
      if (isRecord(saved.carrying))
        loadCounters(helper.carrying, saved.carrying, "helper.carrying", [], RES)
      helper.targetModuleId =
        isStr(saved.targetModuleId) && moduleIds.has(saved.targetModuleId)
          ? saved.targetModuleId
          : null
      helper.pendingResource = oneOf(saved.pendingResource, RES) ?? null
      loadCounters(helper, saved, "helper", [], [
        "pendingAmount",
        "taskSecondsRemaining",
      ])
      helper.transportTier =
        (oneOf(saved.transportTier, "treno_jumento|carro_bois") as
          | typeof helper.transportTier
          | undefined) ?? null
      helper.pendingDeliveries = arr(saved.pendingDeliveries)
        .filter(
          (d): d is Record<string, unknown> =>
            isRecord(d) &&
            isStr(d.moduleId) &&
            moduleIds.has(d.moduleId) &&
            isSet(oneOf(d.resource, RES)),
        )
        .map((d) => ({
          moduleId: d.moduleId as string,
          resource: d.resource as "madeira" | "betume",
          amount: nonNegative(or0(d.amount), "helper.pendingDeliveries.amount"),
        }))
        .filter((d) => d.amount)
      helper.pendingTripId =
        isNum(saved.pendingTripId) && saved.pendingTripId > 0
          ? floor(saved.pendingTripId)
          : null
      if (helper.phase !== IDLE && helper.phase !== WORKING && !helper.pendingResource) {
        helper.phase = IDLE
        helper.taskSecondsRemaining = 0
      }
    }
  }
  // Floresta coerente: árvore só cai pela derrubada do jogador
  // (harvestTree) ou pela reserva dos ajudantes em paralelo
  // (startTask), cada uma custando harvestSeconds na estação mais
  // favorável (×0,9) pelas eficiências — floresta derrubada sem
  // relógio não destrava o teto de madeira do estoque. Reserva
  // ainda sem tempo só existe com coletor de madeira em curso:
  // ajudante ocioso não derruba árvore, e sete caídas no instante
  // zero sem coletor não viram 112 de madeira na fonte.
  const reservedTrees = len(
    filter(helpers, 
      (h) =>
        h.phase === COLLECTING &&
        h.pendingResource === WOOD &&
        h.pendingAmount > 0,
    ),
  )
  const harvestRate = harvestSeconds * 0.9
  state.treesStanding = max(
    treeCount -
      reservedTrees -
      floor(handsSeconds / harvestRate),
    min(
      treeCount,
      intNonNegative(raw.treesStanding, "treesStanding"),
    ),
  )
  // Mãos uma vez só: derrubar, coletar betume e trabalhar disputam
  // o mesmo orçamento de mãos (jogador + ajudantes em paralelo) —
  // cada teto sozinho gastava handsSeconds inteiro, e o mesmo
  // segundo derrubava a floresta, coletava o betume e erguia a
  // obra. A floresta paga primeiro (reserva em curso ainda não
  // pagou a derrubada); betume e trabalho saem do restante,
  // abaixo. Save legítimo não perde nada: a soma dos custos
  // mínimos das três atividades nunca passa das mãos livres.
  const afterForest = (extra = 0) =>
    handsSeconds -
    extra -
    max0( treeCount - state.treesStanding - reservedTrees) *
      harvestRate
  let handsAfterForest = afterForest()
  state.doorOpen = isTrue(raw.doorOpen)
  // Ajuda só pela oferta respondida e já disparada: o ganho só
  // entra na fonte se o evento foi visto, ela não está pendente
  // (respondToHelpOffer), a obra que sobrevive sem a ajuda já
  // cruzou os 55% que disparam a oferta (advanceTime) e o custo
  // em alimento dela cabe no teto de provisão do relógio
  // (respondToHelpOffer cobra foodCostDays do estoque: provisão
  // no teto mais o ganho da ajuda contaria os mesmos dias duas
  // vezes, como na troca do carro) — evento editado com a obra
  // no início não nasce com a madeira/betume da ajuda, nem a
  // ajuda ergue a obra até o próprio gatilho. Recusar a oferta
  // com a provisão no teto não perde nada: o ganho nunca entrou.
  // A conferência da fração fica na alocação da obra, abaixo.
  const offer = find(societyEvents, (e) => e.kind === OFERTA_AJUDA)!
  const helpCost = HELP_OFFER.foodCostDays
  const helpGain =
    !society.pendingHelpOffer &&
    has(society.eventsSeen, offer.id) &&
    foodHeld + helpCost <= foodCap
      ? HELP_OFFER.gain
      : zeroResources()
  // Rodada 3: viagem. Save antigo não tem o campo: entra sem
  // viagem (se já era "vitoria" pelo selamento antigo, permanece);
  // a provisão já foi capada acima, junto do relógio sequencial.
  if (rawVoyage) {
    // Save antigo de viagem não tem o ano dentro: migra com o comprimento
    // do modo da partida e sinais calmos, sem mudar dia/provisão.
    const v = createVoyage(config, state.foodDays)
    const rv = rawVoyage
    v.day = intNonNegative(or0(rv.day), "voyage.day")
    v.foodDaysAtSeal = sealedFood
    // Relógio da obra no selamento: nunca acima do relógio da
    // partida; save antigo sem o campo congela no relógio da carga.
    v.elapsedAtSeal = min(
      elapsed,
      nonNegative(rv.elapsedAtSeal ?? elapsed, "voyage.elapsedAtSeal"),
    )
    v.ration = pick(rv.ration, "racionada|normal|generosa", v.ration)
    v.condition = max(
      conditionFloor(state.difficulty),
      min(100, nonNegative(rv.condition ?? 80, "voyage.condition")),
    )
    // Challon/aves coerentes (Gn 8:6-12): abertura só no marco, envio
    // só com abertura e no/ depois do marco, pomba só depois do corvo
    // (Gn 8:7-8) e com espera de 7 dias; folha/sem-retorno só de
    // envio que os produziria. Flag solta não destrava beat,
    // conquista nem saída precoce.
    const { windowAndRaven, groundDrySurface } = VOYAGE_MILESTONES
    v.windowOpen = isTrue(rv.windowOpen) && v.day >= windowAndRaven
    const sendDay = (d: unknown): d is number =>
      v.windowOpen &&
      isNum(d) &&
      finite(d) &&
      d >= windowAndRaven &&
      d <= v.day
    v.ravenSentDay = sendDay(rv.ravenSentDay)
      ? floor(rv.ravenSentDay)
      : null
    v.doveSendDays = uniq(
      map(
        filter(arr(rv.doveSendDays),
          d => sendDay(d) && d >= (v.ravenSentDay ?? Infinity)),
        d => floor(d as number),
      ),
    )
          .sort((a, b) => a - b)
          .reduce<number[]>((kept, d) => {
            const last = kept[len(kept) - 1]
            // Espera de 7 dias e nada depois do envio sem retorno.
            if (
              len(kept) < 3 &&
              (!isSet(last) ||
                (d - last >= 7 && last < groundDrySurface))
            )
              push(kept, d)
            return kept
          }, [])
    v.oliveLeaf =
      isTrue(rv.oliveLeaf) &&
      some(v.doveSendDays, d => d >= windowAndRaven + 14 && d < groundDrySurface)
    v.doveDidNotReturn =
      isTrue(rv.doveDidNotReturn) &&
      some(v.doveSendDays, d => d >= groundDrySurface)
    // Saída só com terra seca ou pomba que não voltou (Gn 8:13-19).
    v.exited =
      isTrue(rv.exited) && (v.day >= groundDrySurface || v.doveDidNotReturn)
    // Epílogo coerente: altar/oferta/aliança só depois da saída
    // (Gn 8:20-9:17); flag sem saída não destrava beat nem conquista.
    v.altarBuilt = v.exited && isTrue(rv.altarBuilt)
    // Holocausto coerente: um de cada grupo elegível (38, decisão
    // 16A; offerSacrifice oferece todos de uma vez) — lista parcial
    // não é oferta feita e não destrava a aliança.
    const offered = v.altarBuilt
      ? uniq(
          filter(arr(rv.offeredGroups), 
            (id): id is string => isStr(id) && altarIds.has(id),
          ),
        )
      : []
    v.offeredGroups = len(offered) === altarIds.size ? offered : []
    v.covenant = !!len(v.offeredGroups) && isTrue(rv.covenant)
    if (isRecord(rv.inside)) {
      const ri = rv.inside
      const inside = v.inside
      // Ano dentro coerente: dias jogáveis por fase (14 história /
      // 20 padrão, decisão aprovada) e capacidade da ronda são da
      // dificuldade (configForDifficulty em createVoyage), nunca do
      // save — campo editado não encurta o ano nem dá mãos extras.
      const roundOrder = split("amanhecer|meio_dia|entardecer|vigilia", "|")
      inside.currentRound = pick(ri.currentRound, roundOrder, inside.currentRound)
      loadCounters(
        inside,
        ri,
        "inside",
        ["playableDaysCompleted", "roundsCompleted"],
        ["wasteLoad", "sealedCompostLoad"],
      )
      // Cada vigília concluída narra até o próximo dia jogável:
      // concluídos só contam dias jogáveis já decorridos na
      // viagem (performInsideRound) — contador solto não fecha o
      // ano dentro no dia do selamento nem passa do planejado.
      const playableDates = playableDayDates(inside.playableDaysByPhase)
      inside.playableDaysCompleted = min(
        inside.playableDaysCompleted,
        len(filter(playableDates, (d) => d < v.day)),
      )
      // Rondas e resíduo coerentes (performInsideRound/
      // applyInsidePassage): três rondas + vigília por dia jogável
      // planejado (14 história / 20 padrão), e ronda só existe em
      // dia já vivido — no selamento são no máximo as três diurnas,
      // pois a vigília fecha o dia jogável e narra a passagem, e a
      // passagem que reinicia a ronda consome ao menos um dia.
      // Ronda atual além das concluídas volta ao amanhecer: flag
      // solta não pula direto para a vigília nem inventa rondas
      // (que ainda inflariam condição e resíduo). Resíduo só nasce
      // da ronda (+1) e das semanas sem cuidado, e a compostagem
      // selada só recebe o resíduo movido mais a passagem com
      // cuidado (0,5/dia).
      inside.roundsCompleted = min(
        inside.roundsCompleted,
        4 * len(playableDates),
        4 * inside.playableDaysCompleted + 3 * (v.day + 1),
      )
      if (
        idx(roundOrder, inside.currentRound) >
        inside.roundsCompleted - 4 * inside.playableDaysCompleted
      )
        inside.currentRound = DAWN
      const wasteMade = inside.roundsCompleted + floor(v.day / 7)
      inside.wasteLoad = min(inside.wasteLoad, wasteMade)
      inside.sealedCompostLoad = min(
        inside.sealedCompostLoad,
        wasteMade + v.day / 2,
      )
      // Classes coerentes (performInsideRound/applyInsidePassage):
      // descuido só nasce de ronda sem cuidado (+1) ou de semana
      // de passagem sem cuidado — o mesmo teto do resíduo
      // (wasteMade) —, grupo em observação só com descuido >= 3 e
      // da própria classe; quarentena só dele, com recuperação
      // < 2 (em 2 recupera na mesma ronda, e ronda de recuperação
      // conta nas concluídas); sinal deriva do descuido, salvo
      // quarentena e o "se_recuperando" recém-saído dela. Flag
      // solta não inventa doença, quarentena nem calma.
      if (isRecord(ri.classes)) {
        for (const classe of CARE_CLASSES) {
          const saved = ri.classes[classe]
          if (!isRecord(saved)) continue
          const target = inside.classes[classe]
          target.neglectRounds = min(
            4,
            wasteMade,
            intNonNegative(or0(saved.neglectRounds), "inside.neglectRounds"),
          )
          const sick = find(groups, (g) => g.id === saved.sickGroupId)
          target.sickGroupId =
            target.neglectRounds >= 3 && sick && careClassOf(sick) === classe
              ? sick.id
              : null
          target.quarantined = isTrue(saved.quarantined) && isSet(target.sickGroupId)
          target.recoveryRounds = target.quarantined
            ? min(
                1,
                inside.roundsCompleted,
                intNonNegative(or0(saved.recoveryRounds), "inside.recoveryRounds"),
              )
            : 0
          target.signal = target.quarantined
            ? QUARANTINE
            : saved.signal === RECOVERING && !target.neglectRounds
              ? RECOVERING
              : signalForNeglect(classe, target.neglectRounds)
        }
      }
      const people = inside.people
      // Descanso coerente (performInsideRound): cansado só depois
      // do meio-dia sem refeição ou da vigília, exausto só da
      // vigília — que fecha um dia jogável. Flag solta não
      // exausta a família no selamento nem corta a ronda.
      const restCap = inside.playableDaysCompleted
        ? "descansado|cansado|exausto"
        : inside.roundsCompleted >= 2
          ? "descansado|cansado"
          : RESTED
      for (const saved of arr(ri.people)) {
        if (!isRecord(saved)) continue
        const person = find(people, (p) => p.id === saved.id)
        if (person)
          person.rest = pick(saved.rest, restCap, person.rest)
      }
      // Rodízio da vigília coerente (performInsideRound/
      // applyInsidePassage): o índice só anda +1 por vigília que
      // fecha dia jogável e +dias por passagem narrada, e passagem
      // nenhuma passa do dia atual da viagem — índice fora do
      // alcance volta ao mínimo vivido, e última vigília só existe
      // se alguma vigília fechou um dia jogável, na pessoa que o
      // rodízio alcançava então. Flag solta não escolhe o vigia.
      const peopleCount = len(people)
      const vigilReachable = (base: number, index: number) =>
        ((index - base) % peopleCount + peopleCount) % peopleCount <= v.day
      const rawVigil =
        intNonNegative(or0(ri.vigilIndex), "inside.vigilIndex") % peopleCount
      inside.vigilIndex = vigilReachable(
        inside.playableDaysCompleted,
        rawVigil,
      )
        ? rawVigil
        : inside.playableDaysCompleted % peopleCount
      const lastVigilIndex = people.findIndex(
        (p) => p.id === ri.lastVigilId,
      )
      inside.lastVigilId =
        inside.playableDaysCompleted &&
        lastVigilIndex >= 0 &&
        vigilReachable(inside.playableDaysCompleted - 1, lastVigilIndex)
          ? (ri.lastVigilId as string)
          : null
      inside.carnivoreRationDays = min(
        state.foodDays,
        nonNegative(ri.carnivoreRationDays ?? inside.carnivoreRationDays, "inside.carnivoreRationDays"),
      )
      inside.compostSealed = true // compostagem é selada por desenho
    }
    state.voyage = v
  }

  for (const bucket of ["carrying", "stockpile"] as const) {
    const source = raw[bucket]
    if (!isRecord(source)) badSave(`${bucket} ausente.`)
    loadCounters(state[bucket], source, bucket, [], RES)
  }
  // Carga do jogador coerente: coleta de madeira/betume só enche até
  // a capacidade (harvestTree/collectPitch) — total acima dela é
  // material inventado que o depósito jogaria no estoque.
  let room = cfg.carryCapacity
  for (const resource of RES) {
    carrying[resource] = min(carrying[resource], room)
    room -= carrying[resource]
  }
  // Fontes de material coerentes: madeira só nasce de árvore
  // derrubada (harvestTree/ajudantes), do escambo e da ajuda do
  // vizinho; betume só da coleta (collectPitch e ajudantes em
  // paralelo, estação mais favorável ×0,85), do escambo e da ajuda
  // (Gn 6:14). Teto generoso: não desconta o já entregue/gasto.
  // A ajuda entra depois, só se a obra sem ela já cruzou o
  // gatilho da oferta (alocação abaixo).
  const pitchRate = pitchSecondsPerUnit * 0.85
  const pitchTrade = tradeNet(PITCH)
  const source = {
    madeira:
      (treeCount - state.treesStanding) *
        woodPerTree +
      tradeNet(WOOD),
    // Betume coletado sai das mãos que a floresta não gastou.
    betume: handsAfterForest / pitchRate + pitchTrade,
  }
  if (!isRecord(raw.modules)) badSave("modules ausente.")
  for (const def of defs) {
    const saved = raw.modules[def.id]
    if (!isRecord(saved)) continue
    const progress = progressById[def.id]
    progress.done = isTrue(saved.done)
    progress.workedSeconds = min(
      def.workSeconds,
      nonNegative(or0(saved.workedSeconds), `${def.id}.workedSeconds`),
    )
    if (progress.done) progress.workedSeconds = def.workSeconds
    if (isRecord(saved.delivered) && !progress.done) {
      for (const resource of RES) {
        const amount = nonNegative(
          or0(saved.delivered[resource]),
          `${def.id}.delivered.${resource}`,
        )
        const capped = min(amount, or0(def.recipe[resource]))
        if (capped) progress.delivered[resource] = capped
      }
    }
  }

  // Módulo zerado na carga (enxugar JS): mesmo reset, uma vez só.
  const zeroModule = (p: (typeof progressById)[string]) =>
    assign(p, { done: false, workedSeconds: 0, delivered: {} })
  // Obra coerente: módulo só recebe material/trabalho com os
  // pré-requisitos concluídos e só trabalha com a receita completa
  // (mesma régua de deliverMaterial/workOnModule). Flag solta não
  // ergue porta/recinto sem casco nem destrava embarque/selagem;
  // trabalho completo com receita entregue conclui, como no núcleo.
  for (let again = true; again; ) {
    again = false
    for (const def of defs) {
      const p = progressById[def.id]
      if (some(def.requires, (r) => !progressById[r]?.done)) {
        if (p.done || p.workedSeconds || len(keys(p.delivered))) {
          zeroModule(p)
          again = true
        }
      } else if (!p.done && p.workedSeconds) {
        if (some(RES, (r) => or0(p.delivered[r]) < or0(def.recipe[r])))
          p.workedSeconds = 0
        else if (p.workedSeconds >= def.workSeconds) {
          p.done = true
          p.delivered = {}
          again = true
        }
      }
    }
  }

  // Obra dentro das fontes e do relógio: material entregue ou já
  // consumido em módulo concluído só veio das fontes acima, e o
  // trabalho aplicado só veio das mãos (jogador + ajudantes) na
  // melhor estação (×1,12, workEfficiencyAt) — arca pronta sem
  // derrubar árvore, coletar betume nem gastar o tempo da obra
  // não sobrevive à carga. Aloca na ordem do catálogo (pré-
  // requisito sempre antes do dependente): a base fica, o excesso
  // cai inteiro, e dependente de módulo caído cai junto. A fonte
  // é uma só: o que a obra consumiu e o que o jogador carrega não
  // volta a existir no estoque (contabilidade única, abaixo).
  const spent = zeroResources()
  const beforeAlloc = map(defs, (d) => ({
    ...progressById[d.id],
    delivered: { ...progressById[d.id].delivered },
  }))
  // Trabalho sai das mãos que floresta e betume gasto na obra não
  // gastaram: o betume já gasto, líquido do que escambo (e ajuda,
  // quando ela entrou na fonte) entregou, custou pitchRate por
  // unidade para coletar.
  // Custo/ganho da ajuda na fonte uma vez só (enxugar JS):
  // zero até ela entrar, mesmos valores depois.
  let helpPaid = 0
  let helpPitch = 0
  const allocate = () => {
    spent.madeira = spent.betume = 0
    let workUsed = 0
    for (const def of defs) {
      const p = progressById[def.id]
      const cost = (r: (typeof RES)[number]) =>
        p.done ? or0(def.recipe[r]) : or0(p.delivered[r])
      const workBudget =
        (handsAfterForest -
          max0(spent.betume - pitchTrade - helpPitch) * pitchRate) *
        1.12
      if (
        some(def.requires, (r) => !progressById[r]?.done) ||
        some(RES, (r) => spent[r] + cost(r) > source[r]) ||
        workUsed + p.workedSeconds > workBudget
      )
        zeroModule(p)
      else {
        for (const r of RES) spent[r] += cost(r)
        workUsed += p.workedSeconds
      }
    }
    return workUsed
  }
  let workUsed = allocate()
  // Realocar do estado pré-alocação (enxugar JS): mesma restauração.
  const reallocate = () => {
    defs.forEach((d, i) =>
      assign(progressById[d.id], beforeAlloc[i], {
        delivered: { ...beforeAlloc[i].delivered },
      }),
    )
    return allocate()
  }
  // Tempo sequencial extra sai das mãos uma vez só (enxugar JS):
  // floresta, betume e trabalho realocam do restante, na mesma
  // régua para ajuda e carro abaixo.
  let extraHands = 0
  const spendHands = (extra: number) => {
    if (extra <= 0) return
    extraHands += extra
    const treeCap =
      treeCount -
      reservedTrees -
      floor((handsSeconds - extraHands) / harvestRate)
    if (state.treesStanding < treeCap) {
      source.madeira -=
        (treeCap - state.treesStanding) * woodPerTree
      state.treesStanding = treeCap
    }
    handsAfterForest = afterForest(extraHands)
    workUsed = reallocate()
  }
  // Ajuda na fonte só com o gatilho cruzado sem ela: aí o ganho
  // entra e a obra realoca com ele (módulo erguido com a ajuda
  // fica); sem o gatilho, a ajuda não existe na carga.
  if (
    helpGain.madeira &&
    constructionFraction(state, catalog) >= offer.atConstructionFraction
  ) {
    helpPaid = helpCost
    helpPitch = helpGain.betume
    for (const r of RES) source[r] += helpGain[r]
    workUsed = reallocate()
    // Reunir o alimento que pagou a ajuda também ocupou as mãos
    // do jogador: a provisão guardada mais o custo dela, líquido
    // do escambo, custou gatherSeconds a mais que a guardada —
    // sem descontar, os mesmos segundos reuniam alimento e
    // derrubavam/coletavam/erguiam. Recusar a oferta não paga
    // nada (o ganho nunca entrou na fonte) e ajuda paga com
    // alimento do escambo não desconta reunião que não houve.
    spendHands(
      gatherSeconds(foodHeld + helpCost) - gatherSeconds(sealedFood),
    )
  }
  // O carro também custou mais que o mínimo já no relógio
  // (trenó + troca): trocado, reunir os dias da troca além da
  // provisão guardada (e da ajuda, quando ela entrou); construído
  // — quando a troca não cabe no teto de provisão — os segundos
  // a mais da construção sobre a troca. Sem descontar, os mesmos
  // segundos reuniam/construíam o carro e derrubavam, coletavam
  // ou erguiam. Quando os dois caminhos cabem, vale o custo
  // menor da troca: save legítimo construído não perde nada.
  // Construído, esse tempo também sai do teto de provisão: a
  // provisão guardada capa no que o relógio sequencial reuniu
  // fora a construção (e fora o custo da ajuda, se ela entrou).
  // Se a construção passa do relógio sequencial mesmo com a
  // provisão no teto dela, quem cai é o embarque do fim da fila
  // que o relógio não pagou, como no equipamento mínimo acima:
  // o carro fica. Só sem embarque para absorver o excesso é que
  // ele não foi construído neste relógio — aí a validade abaixo
  // o devolve ao trenó, sem zerar a provisão que o relógio
  // reuniu nem cobrar o material dele.
  let cartBuildImpossible = false
  if (tier === OX_CART) {
    const paidFood = foodHeld + helpPaid
    const cartCost = oxCartTradeFoodDays
    if (paidFood + cartCost <= foodCap)
      spendHands(
        gatherSeconds(paidFood + cartCost) - gatherSeconds(paidFood),
      )
    else {
      const buildExtra = cfg.oxCartBuildSeconds - tradeSeconds
      const foodCeiling = max0(
        foodCap - buildExtra / foodRate - helpPaid,
      )
      let excess =
        sequentialBase +
        buildExtra +
        gatherSeconds(
          min(foodHeld, foodCeiling) +
            helpPaid,
        ) -
        elapsed
      cartBuildImpossible = excess > embarkSeconds + 1e-9
      if (!cartBuildImpossible) {
        while (excess > 1e-9 && len(embarkedKept)) {
          embarkedKept.pop()
          excess -= embarkCosts.pop()!
        }
        spendHands(buildExtra)
        state.foodDays = min(state.foodDays, foodCeiling)
        if (state.voyage)
          state.voyage.foodDaysAtSeal = min(
            state.voyage.foodDaysAtSeal,
            foodCeiling,
          )
      }
    }
  }
  // Viagem de carro também ocupou mãos de ajudante
  // (finishCartTrip): cada uma custou tripHandSeconds de mãos na
  // estação mais rápida, fora as que floresta, betume já gasto
  // na obra (líquido de escambo/ajuda) e trabalho aplicado
  // gastaram — contador solto não faz 174 viagens nos mesmos
  // segundos que ergueram a arca inteira. Save legítimo não
  // perde viagem: a soma dos custos mínimos nunca passa das
  // mãos livres, e o transporte restante só torna a régua
  // generosa. Atolamento desfeito já saiu do relógio sequencial
  // acima; se as viagens caírem aqui, o contador dele capa
  // junto na logística abaixo.
  cartTripsCap = min(
    cartTripsCap,
    floor(
      max0(
        handsAfterForest -
          workUsed / 1.12 -
          max0(spent.betume - pitchTrade - helpPitch) * pitchRate,
      ) / tripHandSeconds,
    ),
  )
  // Betume parado também custou coleta das mesmas mãos: estoque,
  // carga do jogador e carga dos ajudantes só ficam com o que as
  // mãos que a floresta, o trabalho aplicado e as viagens do
  // carro não gastaram coletaram (líquido de escambo/ajuda) —
  // sem isso, o mesmo segundo erguia a obra, fazia a viagem e
  // coletava o betume do estoque. O inventário absorve o excesso
  // primeiro, como na contabilidade da fonte abaixo: betume
  // inventado não derruba obra nem viagem legítima.
  source.betume = min(
    source.betume,
    (handsAfterForest -
      workUsed / 1.12 -
      cartTripsCap * tripHandSeconds) /
      pitchRate +
      pitchTrade +
      helpPitch,
  )
  // Sobra da fonte (enxugar JS): mesma régua para estoque e para a
  // carga dos ajudantes, uma vez só.
  const sourceLeft = (r: (typeof RES)[number], extra = 0) =>
    max0( source[r] - spent[r] - carrying[r] - extra)

  if (!isArray(raw.embarkedGroups)) {
    badSave("embarkedGroups ausente.")
  }
  // Embarque já conferido contra o relógio, acima (embarkedKept).
  state.embarkedGroups = embarkedKept

  // Viagem coerente: ela só nasce da selagem (sealArk), que exige
  // obra completa, todos os grupos dentro e provisão mínima
  // (Gn 6:21) — e nada disso regride depois. Viagem sem a régua
  // cai inteira e o jogo volta ao canteiro, sem destrancar beat,
  // saída ou aliança; provisão atual nunca passa da do selamento,
  // pois a viagem só consome (mínimo 0 na régua: quem vale é o
  // foodDaysAtSeal, a atual já foi consumida).
  const sealed = state.voyage
  if (
    sealed &&
    (sealed.foodDaysAtSeal < cfg.minFoodDaysToSeal ||
      len(sealBlockers(state, catalog, 0)))
  )
    state.voyage = null
  else if (sealed) {
    // Consumo coerente: cada dia da viagem come pelo menos a ração
    // racionada (0,7; consumeVoyageDays) e nada repõe provisão
    // depois do selo — dia avançado com a despensa cheia não
    // destrava saída/altar sem o ano ter custado alimento. A ração
    // dos carnívoros é 15% do selo e cai junto. A condição nasce
    // em 80: dia alimentado rende no máximo +0,15 (generosa com
    // cuidado, 1,3/dia) e dia sem provisão cobra −1,5; a melhor
    // sobrevivência é racionar (0,7/dia, −0,03) e só gastar o
    // excedente em generosa (+0,18 por dia trocado, +0,6 de
    // provisão), e cada ronda sem doença soma +0,2
    // (performInsideRound; com doença, −0,5) — contar só a
    // vigília cortava condição legítima das rondas diurnas.
    // Teto generoso dessa régua: condição inventada não evita a
    // fome do padrão com selo mínimo e ano avançado.
    const eaten = 0.7 * sealed.day
    state.foodDays = min(
      state.foodDays,
      max0( sealed.foodDaysAtSeal - eaten),
    )
    sealed.inside.carnivoreRationDays = min(
      sealed.inside.carnivoreRationDays,
      // +0,05: o subestoque nasce arredondado a 0,1 (createVoyage).
      max0( (sealed.foodDaysAtSeal - eaten) * 0.15 + 0.05),
    )
    sealed.condition = max(
      conditionFloor(state.difficulty),
      min(
        sealed.condition,
        100,
        80 -
          1.5 * sealed.day +
          2.1 * min(sealed.foodDaysAtSeal, eaten) +
          0.18 *
            min(
              sealed.day,
              max0( (sealed.foodDaysAtSeal - eaten) / 0.6),
            ) +
          0.2 * sealed.inside.roundsCompleted,
      ),
    )
  }

  // Sociedade coerente: evento só foi visto se a fração da obra já
  // o disparava (advanceTime) e a oferta de ajuda só existe do
  // evento dela, do vizinho dela — flag solta não ganha madeira/
  // betume antes dos 55% nem apaga evento futuro da fila.
  const fraction = constructionFraction(state, catalog)
  society.eventsSeen = filter(uniq(society.eventsSeen), (id) =>
    some(societyEvents, 
      (e) => e.id === id && fraction >= e.atConstructionFraction,
    ),
  )
  if (
    society.pendingHelpOffer !== offer.neighborId ||
    !has(society.eventsSeen, offer.id)
  )
    society.pendingHelpOffer = null
  // Embarque coerente fora da viagem: grupo só está dentro se a
  // régua de embarque (porta, rampas, recinto) já valia — módulo
  // nunca des-conclui. Porta pode ter fechado depois, então a
  // conferência abre só para a régua e restaura; selada, ninguém
  // desembarca na carga.
  if (!state.voyage) {
    const embarked = state.embarkedGroups
    const door = state.doorOpen
    state.embarkedGroups = []
    state.doorOpen = true
    state.embarkedGroups = filter(embarked, 
      (id) => !len(embarkBlockers(state, catalog, id)),
    )
    state.doorOpen = door
  }

  // Logística (rodada 7): save antigo não tem o campo e entra de ombro,
  // na estação que o relógio da obra indica; save novo preserva tudo.
  const logistics = state.logistics
  // Tier da família uma vez só (enxugar JS): variável local,
  // sincronizada ao objeto depois dos rebaixamentos abaixo.
  let familyTier = logistics.transportTier
  if (rawLogistics) {
    const rl = rawLogistics
    familyTier = pick(rl.transportTier, "ombro|treno_jumento|carro_bois", familyTier)
    logistics.oxCartStatus =
      familyTier !== OX_CART
        ? CART_UNAVAILABLE
        : rl.oxCartStatus === CART_STUCK
          ? CART_STUCK
          : CART_READY
    loadCounters(
      logistics,
      rl,
      "logistics",
      ["cartTrips", "cartStuckCount", "mudLoad"],
    )
    logistics.nextTripId = max(
      1,
      intNonNegative(rl.nextTripId ?? 1, "logistics.nextTripId"),
    )
    logistics.lastSeason = pick(rl.lastSeason, "verao|primeiras_chuvas|inverno|primavera", logistics.lastSeason)
  } else {
    logistics.lastSeason =
      seasonAt(elapsed, config) ?? FIRST_RAINS
  }
  // Transporte coerente e pago: trenó/carro só depois da fração
  // da obra que os destrava (ensureTransportUnlocked; módulo
  // nunca des-conclui), com o custo e o tempo de feitura pagos
  // (acquireSledDonkey/acquireOxCart) — o trenó sempre custou
  // madeira da fonte e sledDonkeySeconds de relógio, e o carro,
  // depois dele, ou madeira/betume da fonte ou os dias de
  // provisão da troca, no menor tempo dos dois caminhos. Flag
  // solta não ganha o salto logístico de graça: sem a régua do
  // carro volta ao trenó, sem a do trenó volta ao ombro. O
  // equipamento é um só — ajudante não usa o que a família não
  // tem, nem dois usam o mesmo ao mesmo tempo.
  // Viagem/atolamento/lama só existem com o carro (finishCartTrip).
  const sledPaid =
    fraction >= cfg.sledDonkeyUnlockFraction &&
    elapsed >= sledDonkeySeconds &&
    spent.madeira + sledDonkeyCostWood <= source.madeira
  // Ajuda e troca do carro disputam o mesmo teto: se o ganho da
  // ajuda entrou na fonte, o custo dela em alimento já saiu do
  // teto — provisão que paga cada custo sozinho não paga os
  // dois, e aí só resta o carro construído (material cobrado
  // abaixo). Save legítimo com os dois pagou os dois e cabe.
  const cartTraded =
    foodHeld +
      oxCartTradeFoodDays +
      helpPaid <=
    foodCap
  if (
    familyTier === OX_CART &&
    !(
      fraction >= cfg.oxCartUnlockFraction &&
      elapsed >= equipmentSeconds &&
      ((spent.madeira + sledDonkeyCostWood + oxCartCostWood <=
        source.madeira &&
        spent.betume + oxCartCostPitch <= source.betume &&
        !cartBuildImpossible) ||
        cartTraded)
    )
  )
    familyTier = SLED_DONKEY
  if (familyTier !== SHOULDER && !sledPaid)
    familyTier = SHOULDER
  logistics.transportTier = familyTier
  // A madeira do trenó saiu da mesma fonte da obra: entra no
  // gasto para o estoque não contá-la de novo, abaixo. O carro
  // idem quando a troca em alimento não o explica (provisão no
  // teto mais o preço da troca não cabem no relógio): só resta
  // ter sido construído, e o material dele não volta ao estoque.
  // Com a troca cabendo, ela explica o carro e nada se cobra do
  // material — os dois caminhos legítimos ficam inteiros.
  if (familyTier !== SHOULDER)
    spent.madeira += sledDonkeyCostWood
  if (familyTier === OX_CART && !cartTraded) {
    spent.madeira += oxCartCostWood
    spent.betume += oxCartCostPitch
  }
  if (familyTier !== OX_CART)
    assign(logistics, {
      oxCartStatus: CART_UNAVAILABLE,
      mudLoad: 0,
      cartTrips: 0,
      cartStuckCount: 0,
    })
  // Viagens do carro coerentes: o equipamento é um só e cada
  // viagem custa oxCartTransportSeconds na estação mais rápida
  // (×0,9, primavera) pelas mãos mais rápidas, na janela depois
  // da aquisição e fora dos desatolamentos (cartTripsCap,
  // acima) — contador solto não inventa viagens (nem
  // atolamentos) sem o relógio da obra ter andado
  // (finishCartTrip).
  logistics.cartTrips = min(logistics.cartTrips, cartTripsCap)
  // Atolamento coerente: lama só sobe +2 por viagem molhada
  // (inverno) e desatolar zera a lama, então cada atolamento
  // custou ao menos três viagens (limiar 6) — contador solto
  // não inventa atolamentos que as viagens não pagaram.
  logistics.cartStuckCount = min(
    logistics.cartStuckCount,
    floor(logistics.cartTrips / 3),
  )
  // Estação e lama coerentes: lastSeason é a estação do relógio da
  // obra (advanceTime só anuncia a virada real) e a lama do carro
  // só nasce de viagem molhada (finishCartTrip: +1/+2 por viagem,
  // atola ao atingir o limiar, desatolar zera) — flag solta não
  // inventa virada de estação, atolamento que as viagens não
  // pagaram nem lama que atola na primeira viagem.
  logistics.lastSeason =
    seasonAt(elapsed, config) ??
    logistics.lastSeason
  if (familyTier === OX_CART) {
    if (
      logistics.oxCartStatus === CART_STUCK &&
      (logistics.cartTrips * 2 < oxCartMudThreshold ||
        logistics.mudLoad < oxCartMudThreshold)
    )
      logistics.oxCartStatus = CART_READY
    logistics.mudLoad = min(
      logistics.mudLoad,
      2 * logistics.cartTrips,
      oxCartMudThreshold +
        (logistics.oxCartStatus === CART_STUCK ? 1 : -1),
    )
    if (logistics.oxCartStatus === CART_STUCK)
      logistics.cartStuckCount = max(1, logistics.cartStuckCount)
    // Atolamento desfeito só existe com o desatolamento pago no
    // relógio sequencial (unsticks, acima); o em curso, ainda não.
    logistics.cartStuckCount = min(
      logistics.cartStuckCount,
      unsticks + (logistics.oxCartStatus === CART_STUCK ? 1 : 0),
    )
  }
  let equipmentUsed = false
  for (const helper of helpers) {
    const keep =
      helper.transportTier === familyTier &&
      helper.transportTier &&
      !equipmentUsed &&
      helper.phase !== IDLE &&
      helper.phase !== WORKING
    if (keep) equipmentUsed = true
    else helper.transportTier = null
    // Viagem numerada só existe entregando (startTask/resetTask);
    // o próximo número nunca colide com viagem em curso.
    if (helper.phase !== DELIVERING) helper.pendingTripId = null
    if (helper.pendingTripId)
      logistics.nextTripId = max(
        logistics.nextTripId,
        helper.pendingTripId + 1,
      )
  }
  // Ajudantes coerentes: tarefa em curso só na régua de
  // startTask/finishTask (helpers.ts) — trabalhando só em módulo
  // liberado e com a receita entregue, coleta/transporte dentro do
  // lote do tier e entrega com carga igual ao declarado, sem passar
  // da receita nem da capacidade. Flag solta não ergue módulo sem
  // pré-requisito nem deposita material inventado no estoque.
  // Ordem trocada no meio da tarefa é legítima e fica.
  const defOf = (id: string | null) => find(defs, (m) => m.id === id)
  const depsDone = (def: (typeof defs)[number]) =>
    every(def.requires, (r) => progressById[r]?.done)
  // Reset de ajudante uma vez só (enxugar JS): mesma régua na
  // coerência da tarefa e na contabilidade da fonte, abaixo.
  const clearHelper = (
    h: (typeof helpers)[number],
    phase = h.phase,
  ) =>
    assign(h, {
      phase,
      targetModuleId: phase === WORKING ? h.targetModuleId : null,
      pendingResource: null,
      pendingAmount: 0,
      taskSecondsRemaining: 0,
      transportTier: null,
      pendingDeliveries: [],
      pendingTripId: null,
      carrying: zeroResources(),
    })
  // Tempo restante da tarefa uma vez só (enxugar JS): nunca passa
  // da duração (estação mais lenta: ×1,05, como em startTask/
  // finishTask) e nunca é zero fora do trabalho contínuo — em
  // advanceHelper, restante zero termina a tarefa no primeiro
  // tick, sem o tempo dela ter passado; zero volta à duração
  // cheia, que é o teto generoso da mesma régua.
  const capTask = (h: (typeof helpers)[number], seconds: number) => {
    const cap = (seconds * 1.05) / h.efficiency
    h.taskSecondsRemaining =
      h.taskSecondsRemaining > 0 ? min(h.taskSecondsRemaining, cap) : cap
  }
  for (const h of helpers) {
    const clear = (phase?: typeof h.phase) => clearHelper(h, phase)
    const tier = h.transportTier ?? SHOULDER
    const spec = transportSpec(tier, cfg)
    if (h.phase === WORKING) {
      const def = defOf(h.targetModuleId)
      if (
        def &&
        !progressById[def.id].done &&
        depsDone(def) &&
        every(RES, (r) => !missingMaterials(state, def)[r])
      )
        clear()
      else clear(IDLE)
    } else if (h.phase === COLLECTING || h.phase === TRANSPORTING) {
      const resource = h.pendingResource
      if (!resource) clear(IDLE)
      else {
        // O equipamento não entra na mata da madeira (startTask).
        if (resource === WOOD) h.transportTier = null
        const cap =
          resource === WOOD
            ? min(woodPerTree, cfg.helperCarryCapacity)
            : min(
                cfg.helperPitchBatch *
                  (spec.capacity === 64 ? 4 : spec.capacity === 20 ? 2 : 1),
                spec.capacity,
              )
        assign(h, {
          targetModuleId: null,
          pendingDeliveries: [],
          pendingTripId: null,
        })
        if (h.phase === COLLECTING) {
          h.carrying = zeroResources()
          h.pendingAmount = min(h.pendingAmount, cap)
        } else {
          h.pendingAmount = min(h.carrying[resource], cap)
          h.carrying = {
            madeira: 0,
            betume: 0,
            [resource]: h.pendingAmount,
          } as typeof h.carrying
        }
        if (!h.pendingAmount) clear(IDLE)
        else
          capTask(
            h,
            h.phase === COLLECTING
              ? resource === WOOD
                ? harvestSeconds
                : h.pendingAmount * pitchSecondsPerUnit
              : spec.transportSeconds,
          )
      }
    } else if (h.phase === DELIVERING) {
      const planned = mapOf<string, number>()
      let left = spec.capacity
      const deliveries = (
        len(h.pendingDeliveries)
          ? h.pendingDeliveries
          : h.targetModuleId && h.pendingResource
            ? [
                {
                  moduleId: h.targetModuleId,
                  resource: h.pendingResource,
                  amount: h.pendingAmount,
                },
              ]
            : []
      ).flatMap((d) => {
        const def = defOf(d.moduleId)
        if (!def || !depsDone(def)) return []
        const key = `${d.moduleId}:${d.resource}`
        const amount = min(
          d.amount,
          or0(def.recipe[d.resource]) - or0(planned.get(key)),
          left,
        )
        if (amount <= 0) return []
        planned.set(key, or0(planned.get(key)) + amount)
        left -= amount
        return [{ ...d, amount }]
      })
      if (!len(deliveries)) clear(IDLE)
      else {
        // Ombro entrega um módulo sem lista (finishTask); a carga é
        // exatamente o declarado, sem excesso para o estoque.
        const carrying = zeroResources()
        for (const d of deliveries) carrying[d.resource] += d.amount
        assign(h, {
          pendingDeliveries: tier === SHOULDER ? [] : deliveries,
          targetModuleId: deliveries[0].moduleId,
          pendingResource: deliveries[0].resource,
          pendingAmount: reduce(deliveries, (sum, d) => sum + d.amount, 0),
          carrying,
        })
        capTask(h, spec.transportSeconds)
      }
    } else clear(IDLE)
  }
  // Árvore reservada coerente: ajudante coletando madeira já
  // derrubou a sua na reserva (startTask decrementa treesStanding
  // ao começar) — floresta cheia com coletores em curso duplicaria
  // a árvore: a madeira da tarefa mais a árvore de pé de novo. A
  // madeira pendente da tarefa já saiu da fonte (a árvore caiu),
  // então também entra na contabilidade abaixo: estoque cheio
  // mais coletor em curso não conta a mesma árvore duas vezes.
  // Betume pendente é coleta futura, ainda não saiu da fonte.
  const woodCollectors = filter(helpers, 
    (h) => h.phase === COLLECTING && h.pendingResource === WOOD,
  )
  const pendingWood = reduce(woodCollectors, 
    (acc, h) => acc + h.pendingAmount,
    0,
  )
  state.treesStanding = min(
    state.treesStanding,
    treeCount - len(woodCollectors),
  )
  // Contabilidade única da fonte: carga do jogador, estoque e
  // carga dos ajudantes saem da mesma sobra que a obra não
  // consumiu — estoque cheio mais obra pronta mais carga não
  // triplica a floresta nem a coleta. Carga e estoque absorvem o
  // excesso primeiro; ajudante cuja carga ainda passa da sobra
  // perde a tarefa.
  for (const r of RES)
    carrying[r] = min(
      carrying[r],
      max0( source[r] - spent[r] - (r === WOOD ? pendingWood : 0)),
    )
  for (const r of RES)
    stockpile[r] = min(
      stockpile[r],
      sourceLeft(
        r,
        reduce(helpers, (acc, h) => acc + h.carrying[r], 0) +
          (r === WOOD ? pendingWood : 0),
      ),
    )
  {
    const left = {
      madeira: sourceLeft(WOOD, stockpile.madeira + pendingWood),
      betume: sourceLeft(PITCH, stockpile.betume),
    }
    for (const h of helpers) {
      if (some(RES, (r) => h.carrying[r] > left[r]))
        clearHelper(h, IDLE)
      else for (const r of RES) left[r] -= h.carrying[r]
    }
  }
  const voyage = state.voyage
  // Porta coerente: aberta só construída e fora da arca selada —
  // quem fechou foi Deus (Gn 7:16); depois da saída é visitável.
  state.doorOpen =
    state.doorOpen &&
    !!progressById["PORTA"]?.done &&
    !(voyage && !voyage.exited)
  // Porta já aberta coerente: só com a PORTA construída (flag solta
  // não abre a conquista); save antigo com a folha aberta registra.
  state.doorOpened =
    (isTrue(raw.doorOpened) || state.doorOpen) &&
    progressById["PORTA"]?.done
      ? true
      : undefined
  // Avisos de pressão coerentes: só as frações do núcleo, uma vez
  // cada e só depois de o relógio da obra cruzá-las (advanceTime) —
  // aviso inventado não apaga o aviso futuro da fila.
  state.pressureWarned = uniq(
    filter(arr(raw.pressureWarned), 
      (f): f is number =>
        has(PRESSURE_THRESHOLDS, f as number) &&
        elapsed >= (f as number) * deadlineSeconds,
    ),
  )
  // Status coerente: vitória só com aliança (save antigo sem viagem
  // mantém a vitória do selamento antigo); derrota só no padrão e
  // pela causa que o núcleo produz — prazo antes de selar ou
  // condição zerada na viagem — e causa presente com jogo em curso
  // também é derrota, pois o núcleo a declara no ato. Flag solta
  // não fecha, não perde nem ressuscita o jogo.
  const defeatCause =
    state.difficulty === PADRAO &&
    (voyage
      ? voyage.condition <= 0
      : elapsed > deadlineSeconds)
  if (voyage?.covenant) state.status = VICTORY
  else if (state.status === VICTORY && voyage) state.status = PLAYING
  else if (defeatCause) state.status = DEFEAT
  else if (state.status === DEFEAT) state.status = PLAYING
  // Beat de alimento registrado coerente: só 7/9, e só com gasto de
  // provisão que o explique (escambo que entrega alimento, ajuda
  // respondida ou carro de bois) — contador solto não abre página do
  // diário nem stat. Beat 9 ainda exige todos os grupos embarcados.
  const spentFood =
    society.neighbors.agricultor?.tradesDone ||
    (!society.pendingHelpOffer && has(society.eventsSeen, offer.id)) ||
    state.logistics.transportTier === OX_CART
  const recordedBeat = isNum(raw.maxBeat) ? floor(raw.maxBeat) : 0
  state.maxBeat =
    !spentFood || recordedBeat < 7
      ? undefined
      : recordedBeat >= 9 &&
          len(state.embarkedGroups) >= len(catalog.animalGroups)
        ? 9
        : 7
  // Pico de provisão coerente: no máximo o que o relógio reuniu e o
  // escambo entregou (foodCap) mais o que já foi gasto em alimento
  // (escambo pelo preço base, ajuda paga, troca do carro) — pico
  // solto não abre a conquista do estoque do ano.
  const foodGiven = reduce(
    tradeOffers,
    (acc, o) =>
      acc +
      (o.give.resource === FOOD
        ? o.give.amount *
          min(or0(society.neighbors[o.neighborId]?.tradesDone), o.maxTrades)
        : 0),
    0,
  )
  state.maxFoodDays =
    min(
      isNum(raw.maxFoodDays) && finite(raw.maxFoodDays)
        ? max0(raw.maxFoodDays)
        : 0,
      foodCap +
        foodGiven +
        helpPaid +
        (state.logistics.transportTier === OX_CART
          ? oxCartTradeFoodDays
          : 0),
    ) || undefined

  return state
}
