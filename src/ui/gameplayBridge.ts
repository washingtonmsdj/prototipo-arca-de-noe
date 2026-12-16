// Ponte UI <-> núcleo de gameplay (rodada 5, frente 6): a interface
// consome SÓ o contrato de integração da frente 4 (src/game/integration.ts:
// objectiveSnapshot, beatOf, codexUnlocks, achievementUnlocks) e o envelope
// de save (src/game/save.ts), gravado no campo `gameplay` do slot.
//
// Honestidade de integração: por padrão a cena mostra a arca finalizada e
// NÃO executa a construção. Com a opção dev de modo construção ligada
// (rodada 9), a página passa o estado do slot para a cena, recebe cada
// tick aplicado e persiste o progresso de volta no mesmo slot.
import {
  acquireOxCart,
  acquireSledDonkey,
  achievementUnlocks,
  animalArrivalQueue,
  assignHelperOrder,
  availableTrades,
  buildAltar,
  collectPitch,
  codexUnlocks,
  createGame,
  deliverMaterial,
  depositCarried,
  defaultCatalog,
  defaultConfig,
  deserializeGame,
  exitArk,
  gatherFood,
  harvestTree,
  HELP_OFFER,
  makeCovenant,
  objectiveSnapshot,
  offerSacrifice,
  PLAYING,
  preVoyage,
  WOOD,
  PITCH,
  WORK,
  BUILD,
  DEFEAT,
  SHOULDER,
  SLED_DONKEY,
  CART_STUCK,
  TIRED,
  EXHAUSTED,
  INTERIOR,
  EMBARQUE,
  VIAGEM,
  EPILOGO,
  SELADA,
  PRAZO_ESGOTADO,
  FOME,
  performInsideRound,
  respondToHelpOffer,
  sealArk,
  serializeGame,
  setDoorOpen,
  setRation,
  tradeWithNeighbor,
  workOnModule,
  unstickOxCart,
  VOYAGE_MILESTONES,
  statsSnapshot,
  GameError,
  type GamePhase,
  type GameState,
  type HelperOrder,
  type InsideEvent,
  type InsideTask,
  type ObjectiveSnapshot,
  type RationLevel,
  type TradeOffer,
  type TransportTier,
} from "../game"
import { assign, result, isSet, len, has, filter, find, map, join, push, slice, or0, mapOf, idx, replace } from "../game/rows"
import type { CodexEntry, CodexProfile } from "./codex"
import { summarizeEmbark, type EmbarkSummary } from "./embark-hud"
import { summarizeInside, type InsideRoundsSummary } from "./insideRounds"
import { summarizeStock, type StockSummary } from "./stock-panel"
import { summarizeWork, type WorkSummary } from "./work-panel"
import { summarizeArkPlan, type ArkPlan } from "./arkPlan"
import { DOVE_BACK, DOVE_GONE, DOVE_LEAF, ROUND_ORDER, provisionSignal, type DoveResult, type FamilyEnergy, type RavenState, type RoundId } from "./voyage-hud"
import type { VoyageHudProps } from "./VoyageHud"
import { roundPercent } from "./record"
import {
  refusalText,
  t,
  type Locale,
  type ShellStringKey,
} from "./i18n"
import { min, max, max0, floor, round, entries, setOf } from "../game/rows"

export type GameplaySource = "novo" | "save" | "save-ilegivel"

/**
 * Estado de gameplay a partir do envelope do slot. Slot sem envelope
 * (save antigo/prévia) nasce um jogo novo; envelope ilegível também —
 * mas a fonte é declarada para a UI não fingir que carregou progresso.
 */
export function loadGameplayState(envelope: string | null): {
  state: GameState
  source: GameplaySource
} {
  if (!envelope) return { state: createGame(), source: "novo" }
  try {
    return { state: deserializeGame(envelope), source: "save" }
  } catch {
    return { state: createGame(), source: "save-ilegivel" }
  }
}

export function serializeGameplayState(state: GameState): string {
  return serializeGame(state)
}

/**
 * Cadência da ligação página <-> cena no modo construção: o tick chega a
 * cada frame, mas objetivo/ordens só precisam refletir o progresso algumas
 * vezes por segundo e o save não pode gravar a cada frame. O estado mais
 * recente fica sempre guardado pela página; estes intervalos só decidem
 * quando ele vira render e quando vira gravação no slot.
 */
export const CONSTRUCTION_UI_SYNC_MS = 250
export const CONSTRUCTION_PERSIST_MS = 5000

export function constructionSyncDue(
  lastAt: number | null,
  now: number,
  intervalMs: number,
): boolean {
  return !isSet(lastAt) || now - lastAt >= intervalMs
}

export interface GameplayUiSnapshot {
  objective: ObjectiveSnapshot
  /** Objetivo vigente no idioma da página (objective.text segue PT). */
  objectiveText: string
  /** Linha de detalhe do HUD (frações reais do contrato, sem inventar). */
  objectiveDetail: string
  /**
   * Última hora do prazo da obra (padrão, antes de selar): o selo
   * do HUD nasce daqui — a reta final chega no tick e o detalhe
   * do objetivo, fora da live region, era a única leitura.
   */
  deadlineSoon: boolean
  /**
   * Provisão crítica/vazia na viagem, antes da terra seca: o selo
   * do HUD nasce daqui — cruza no tick e o sinal só vivia no
   * painel da viagem, aberto por acaso; a ração é a decisão.
   */
  foodCritical: boolean
  /**
   * Cuidado urgente (doença/quarentena) com ronda cumprível na
   * viagem: o selo do HUD nasce daqui — nasce no tick e o sinal
   * só vivia no painel da viagem, aberto por acaso; as rondas
   * são a decisão. Atenção rotineira não avisa.
   */
  careUrgent: boolean
  /**
   * Alguém da família exausto com ronda cumprível na viagem: o
   * selo do HUD nasce daqui — a exaustão nasce na vigília, cobra
   * a capacidade da ronda e só vivia no painel da viagem;
   * refeição e descanso são a decisão. Cansaço não avisa.
   */
  familyExhausted: boolean
  /**
   * Compostagem atrasada/pedindo substrato seco com ronda
   * cumprível na viagem: o selo do HUD nasce daqui — atrasa no
   * tick e o estado só vivia no painel da viagem; limpeza e
   * substrato são a decisão. Em dia não avisa.
   */
  compostLate: boolean
  /**
   * Ração dos carnívoros baixa/esgotada com ronda cumprível na
   * viagem: o selo do HUD nasce daqui — cruza no tick e o
   * estado só vivia no painel da viagem; a ração é a decisão.
   * Suficiente não avisa.
   */
  carnivoreLow: boolean
  beat: number
  codexIds: string[]
  achievements: string[]
  stats: Record<string, number>
  /** Props do HUD da viagem; null fora da viagem (sem valores de exemplo). */
  voyage: VoyageHudProps | null
  /**
   * Resumo do embarque por pavimento (fila de chegada do contrato);
   * null antes do interior/embarque e depois de selar, sem valores
   * de exemplo.
   */
  embark: EmbarkSummary | null
  /**
   * Rondas do ano dentro (insideSnapshot do contrato): prioridades,
   * cuidado por classe com sinal nomeado; null fora da viagem.
   */
  inside: InsideRoundsSummary | null
  /**
   * Estoque/alimento antes do embarque (estado do núcleo + mínimo de
   * selagem do contrato); null na viagem/fim, sem valores de exemplo.
   */
  stock: StockSummary | null
  /**
   * Obra por etapa/módulo (constructionSnapshot do contrato); null na
   * viagem/fim, sem valores de exemplo.
   */
  work: WorkSummary | null
  /**
   * Planta por pavimento (constructionSnapshot + fila de chegada do
   * contrato): recintos posicionados só com precisão "recinto", resto
   * em lista. Sempre presente — antes do embarque mostra a obra dos
   * recintos; na viagem, onde cada grupo está.
   */
  plan: ArkPlan
  /**
   * Derrota do modo padrão (status do núcleo), com motivo derivado:
   * condição zerada na viagem = fome; senão, prazo da obra. Null fora
   * da derrota — o modo história nunca chega aqui.
   */
  defeat: "prazo" | "fome" | null
  /**
   * Oferta de ajuda pendente do núcleo (evento de sociedade aos 55% da
   * obra): custo/ganho reais de HELP_OFFER; null sem oferta ou já na
   * viagem (a aldeia ficou para trás). Sem isto a oferta nascia no
   * tick e o jogador nunca podia responder.
   */
  helpOffer: { cost: number; wood: number; bitumen: number; canAccept: boolean } | null
  /**
   * Escambo vigente com vizinhos (availableTrades do núcleo, já com o
   * preço da estação): restam = estoque do vizinho; vazio na viagem,
   * no fim ou com as trocas esgotadas. Sem isto tradeWithNeighbor
   * existia no núcleo sem superfície jogável.
   */
  trades: Array<TradeOffer & { remaining: number; minutes: number; can: boolean }>
  /**
   * Transporte da família (logistics do contrato + custos do config):
   * próximo salto jogável ou desatolar; null na viagem/fim. Sem isto
   * acquireSledDonkey/acquireOxCart/unstickOxCart só existiam na
   * simulação e o jogador nunca saía do ombro.
   */
  transport: {
    tier: TransportTier
    capacity: number
    progress: number
    stuckMinutes: number | null
    options: Array<{
      id: TransportActionId
      wood: number
      bitumen: number
      foodDays: number
      minutes: number
      unlock: number
      capacity: number
      can: boolean
    }>
  } | null
  /**
   * Próxima passagem do arco disponível agora (entrar/sair/altar/
   * oferta/aliança), derivada das mesmas condições do núcleo; null
   * quando nenhuma cabe (obra/embarque em curso, viagem em curso,
   * derrota ou arco fechado).
   */
  passage: PassageId | null
  /**
   * Trabalho do próprio Noé (harvestTree/collectPitch/depositCarried/
   * deliverMaterial/workOnModule do núcleo): carga, estoque, árvores e
   * módulos em foco para entregar/trabalhar; null na viagem/fim. Sem
   * isto o jogador só ordenava — nunca trabalhava junto.
   */
  playerWork: {
    carrying: number
    capacity: number
    /** Capacidade p/ coletar madeira na estação (úmida pesa mais). */
    woodCapacity: number
    wood: number
    pitch: number
    trees: number
    deliver: string | null
    work: string | null
  } | null
}

export type PlayerWorkActionId =
  | "madeira" | "betume" | "depositar" | "entregar" | "trabalhar"

export type TransportActionId =
  | "treno" | "carro-construir" | "carro-troca" | "desatolar"

/**
 * Passagens do arco jogáveis pela ponte (Agente 3): entrar (a família
 * entra e Deus fecha a porta, Gn 7:16 — nunca botão de "selar"), sair,
 * altar, holocausto e aliança. Sem isto sealArk/exitArk/buildAltar/
 * offerSacrifice/makeCovenant só existiam na simulação e a viagem e o
 * desfecho eram inalcançáveis jogando.
 */
export type PassageId = "entrar" | "sair" | "altar" | "oferta" | "alianca"
/** Passagem de entrada (enxugar JS): literal uma vez só. */
export const ENTER = "entrar" as const

function percent(fraction: number): string {
  return `${roundPercent(fraction)}%`
}

/** Objetivo vigente traduzido; o núcleo só diz qual vale (textId). */
export function objectiveText(
  objective: ObjectiveSnapshot,
  locale?: Locale,
): string {
  return t(locale, `objectiveText.${objective.textId}` as ShellStringKey, {
    remaining: objective.textRemaining ?? "",
  })
}

export function objectiveDetail(
  objective: ObjectiveSnapshot,
  locale?: Locale,
): string {
  const detail = (suffix: string, params: Record<string, string | number>) =>
    t(locale, `objectiveText.detail${suffix}` as ShellStringKey, params)
  // Campos do objetivo uma vez só (enxugar JS): só leitura aqui.
  const {
    foodDays, phase, constructionFraction, embarkFraction,
    deadlineRemainingSeconds,
  } = objective
  const provision = detail("Provision", { days: floor(foodDays) })
  // Depois de selar, obra/embarque/prazo da obra não são mais a pressão
  // vigente: na viagem só a provisão segue viva; no epílogo/fim, nada.
  if (phase === VIAGEM) return provision
  if (phase === EPILOGO || phase === SELADA || phase === PRAZO_ESGOTADO) {
    return ""
  }
  const parts = [
    detail("Work", { value: percent(constructionFraction) }),
    detail("Embark", { value: percent(embarkFraction) }),
    provision,
  ]
  if (isSet(deadlineRemainingSeconds)) {
    // Última hora em minutos (unidade no valor, uma string só):
    // floor(horas) lia "0 h" na reta final da derrota por prazo,
    // quando a leitura mais importa.
    push(parts, detail("Deadline", {
      hours: deadlineRemainingSeconds < 3600
        ? max(1, floor(deadlineRemainingSeconds / 60)) + " min"
        : floor(deadlineRemainingSeconds / 3600) + " h",
    }))
  }
  return join(parts)
}

/**
 * Ações de exploração que o HUD pode oferecer na fase vigente. Fora do
 * modo construção a cena é a arca finalizada no vale, qualquer que
 * seja o momento salvo: porta e aviários existem p/ explorar (a folha
 * é só animação — a ponte não sincroniza o núcleo fora do modo).
 * Na construção, a porta só é do jogador depois de construída e o
 * atalho aos aviários só com o interior de pé. Na viagem (quem fechou
 * a porta foi Deus, Gn 7:16 — prompt de abrir seria falso, e voltar
 * à entrada teletransportaria para fora da arca selada) e na derrota,
 * nenhuma das duas.
 */
export function hudAffordances(
  phase: GamePhase,
  constructionMode: boolean,
  doorBuilt: boolean,
): { door: boolean; aviaries: boolean } {
  const open =
    !constructionMode || (phase !== VIAGEM && phase !== PRAZO_ESGOTADO)
  return {
    door: open && (!constructionMode || doorBuilt),
    aviaries:
      open &&
      (!constructionMode || has([INTERIOR, EMBARQUE, EPILOGO, SELADA], phase)),
  }
}


/** Marco da terra seca (enxugar JS): lido uma vez só na ponte. */
const DRY_SURFACE = VOYAGE_MILESTONES.groundDrySurface
/** Material faltante do módulo em foco (enxugar JS): soma uma vez só. */
const missingOf = (m: { missingWood: number; missingPitch: number }) =>
  m.missingWood + m.missingPitch
function voyageProps(state: GameState): VoyageHudProps | null {
  const v = state.voyage
  if (!v) return null
  // Campos da viagem uma vez só (enxugar JS): só leitura aqui.
  const {
    day, ration, exited, inside, ravenSentDay, doveSendDays,
    doveDidNotReturn,
  } = v
  const roundId = replace(inside.currentRound, "_", "-") as RoundId
  const roundsDone = slice(ROUND_ORDER, 0, idx(ROUND_ORDER, roundId))
  const raven: RavenState = isSet(ravenSentDay) ? "foi-e-voltou" : "nao-enviado"
  // Resultado de cada envio pelo dia dele, na régua de sendDove:
  // folha só do envio no marco+14, sem retorno só do envio com a
  // terra seca — atribuir ao último envio apagava a folha do 2º
  // quando o 3º não voltava (Gn 8:8-12).
  const doveSends: DoveResult[] = map(doveSendDays, (sendDay) =>
    sendDay >= DRY_SURFACE
      ? DOVE_GONE
      : sendDay >= VOYAGE_MILESTONES.windowAndRaven + 14
        ? DOVE_LEAF
        : DOVE_BACK,
  )
  const sends = len(doveSendDays)
  const lastSend = doveSendDays[sends - 1]
  // Espera só com envio restante cabível na régua de sendDove: até 3
  // envios, dentro da arca e em curso — fora disso o HUD prometia
  // espera para um envio que o núcleo recusa.
  const doveWaitingDays =
    isSet(lastSend) && sends < 3 && !doveDidNotReturn && !exited &&
    state.status === PLAYING
      ? max0(7 - (day - lastSend))
      : 0
  const rests = map(inside.people, person => person.rest)
  const familyEnergy: FamilyEnergy = has(rests, EXHAUSTED)
    ? "exausta"
    : has(rests, TIRED)
      ? "cansada"
      : "descansada"
  return {
    voyageDay: day,
    foodDays: state.foodDays,
    ration,
    round: roundId,
    roundsDone,
    raven,
    doveSends,
    doveWaitingDays: doveWaitingDays || undefined,
    // Saída feita: painel vira histórico das aves + altar/oferta/
    // aliança, sem ronda/provisão/ração do ano dentro já encerrado.
    exited: exited || undefined,
    // Objetivo da ronda fica no HUD (insideObjective localizado): o
    // do núcleo é PT e vazava para a casca em EN.
    familyEnergy,
  }
}

/** Leitura completa do contrato para HUD/códice/diário/conquistas. */
export function gameplayUiSnapshot(
  state: GameState,
  locale?: Locale,
  // Modo construção da página: fora dele a planta segue a arca
  // finalizada exibida na cena, não o momento salvo da história.
  constructionMode = true,
): GameplayUiSnapshot {
  const objective = objectiveSnapshot(state)
  // HUD de embarque só quando a fase pede: montando recintos, embarcando
  // ou já com grupo a bordo. Totais derivados da fila, nunca digitados.
  const work = summarizeWork(state)
  // HUD de embarque só antes de selar: na viagem quem governa é o
  // HUD da viagem, e depois da saída "todos a bordo" seria falso —
  // os grupos já foram soltos (Gn 8:15-19), como o detalhe do
  // objetivo já fazia com obra/embarque/prazo.
  // Campos do estado/objetivo uma vez só (enxugar JS): só leitura.
  const {
    stockpile, foodDays, status, embarkedGroups, voyage, society,
    carrying, treesStanding,
  } = state
  const { phase, audio, inside, textId, logistics } = objective
  const embarkRelevant =
    preVoyage(state) &&
    (has([INTERIOR, EMBARQUE], phase) || len(embarkedGroups))
  // Jogo em curso uma vez só (enxugar JS): ronda, ajuda e escambo
  // só prometem o que o núcleo aceita com o jogo em andamento.
  const playing = status === PLAYING
  // Rondas uma vez só (enxugar JS): resumo do painel e selo do
  // cuidado urgente leem o mesmo resumo. Ronda cumprível só em
  // curso e antes da terra seca (régua de performInsideRound);
  // fora disso, leitura das classes/família.
  const insideSummary = summarizeInside(
    inside,
    playing && or0(voyage?.day) < VOYAGE_MILESTONES.earthDry,
  )
  return {
    objective,
    objectiveText: objectiveText(objective, locale),
    objectiveDetail: objectiveDetail(objective, locale),
    deadlineSoon:
      playing &&
      !has([VIAGEM, EPILOGO, SELADA, PRAZO_ESGOTADO], phase) &&
      isSet(objective.deadlineRemainingSeconds) &&
      objective.deadlineRemainingSeconds < 3600,
    foodCritical:
      playing &&
      !!voyage &&
      !voyage.exited &&
      voyage.day < VOYAGE_MILESTONES.earthDry &&
      has(["critica", "vazia"], provisionSignal(foodDays)),
    // Classes ordenadas da mais urgente (summarizeInside): a
    // primeira diz se há doença/quarentena esperando a ronda.
    careUrgent:
      !!insideSummary?.canPerform &&
      insideSummary.classes[0]?.tone === "urgente",
    // Descanso da família uma vez só (enxugar JS): o resumo das
    // rondas já o traz pessoa a pessoa, mesma régua do painel.
    familyExhausted:
      !!insideSummary?.canPerform &&
      has(map(insideSummary.family, person => person.rest), EXHAUSTED),
    // Estado da compostagem uma vez só (enxugar JS): a chave do
    // resumo das rondas já diz atrasada/seca × em dia, mesma
    // régua do painel.
    compostLate:
      !!insideSummary?.canPerform &&
      insideSummary.compostKey !== "inside.compost.ok",
    // Ração dos carnívoros uma vez só (enxugar JS): a chave do
    // resumo das rondas já diz baixa/esgotada × suficiente,
    // mesma régua do painel.
    carnivoreLow:
      !!insideSummary?.canPerform &&
      insideSummary.carnivoreKey !== "inside.carnivore.ok",
    // Beat uma vez só (enxugar JS): o snapshot de áudio já o traz.
    beat: audio.beat,
    codexIds: codexUnlocks(state),
    achievements: achievementUnlocks(state),
    stats: statsSnapshot(state),
    voyage: voyageProps(state),
    inside: insideSummary,
    embark: embarkRelevant ? summarizeEmbark(animalArrivalQueue(state)) : null,
    stock: summarizeStock(state, objective, locale),
    work,
    plan: summarizeArkPlan(state, undefined, !constructionMode),
    // Causa da derrota uma vez só (enxugar JS): o objetivo vigente
    // já a declara (fome na viagem × prazo da obra).
    defeat:
      status !== DEFEAT
        ? null
        : textId === FOME
          ? FOME
          : "prazo",
    helpOffer:
      preVoyage(state) && society.pendingHelpOffer
        ? {
            cost: HELP_OFFER.foodCostDays,
            wood: HELP_OFFER.gain.madeira,
            bitumen: HELP_OFFER.gain.betume,
            // Aceitar sem provisão é recusa do núcleo
            // (respondToHelpOffer); recusar segue sempre cabível.
            canAccept: foodDays >= HELP_OFFER.foodCostDays,
          }
        : null,
    trades:
      playing
        ? map(availableTrades(state), offer => ({
            ...offer,
            remaining:
              offer.maxTrades -
              or0(society.neighbors[offer.neighborId]?.tradesDone),
            minutes: defaultConfig.tradeSeconds / 60,
            // Sem o que entregar (preço da estação já em give) a
            // troca é recusa do núcleo: nasce desabilitada.
            can:
              (offer.give.resource === "alimento"
                ? foodDays
                : stockpile[offer.give.resource]) >= offer.give.amount,
          }))
        : [],
    transport: transportSnapshot(state, objective),
    passage: passageSnapshot(state, objective),
    playerWork: work
      ? {
          carrying: carrying.madeira + carrying.betume,
          capacity: defaultConfig.carryCapacity,
          // Mesma régua de harvestTree: nas primeiras chuvas a
          // madeira úmida derruba a capacidade (19 < 20) e coletar
          // com 19 já é carga_cheia — o botão não promete a recusa.
          woodCapacity: max(1, floor(
            defaultConfig.carryCapacity *
              (logistics.season?.effects.woodCarryCapacity ?? 1),
          )),
          wood: stockpile.madeira,
          pitch: stockpile.betume,
          trees: treesStanding,
          deliver: work.deliver?.moduleId ?? null,
          work:
            find(work.focus, m => missingOf(m) === 0)
              ?.moduleId ?? null,
        }
      : null,
  }
}

/** Próxima passagem cabível, nas condições exatas das ações do núcleo. */
function passageSnapshot(
  state: GameState,
  objective: ObjectiveSnapshot,
): PassageId | null {
  if (state.status !== PLAYING) return null
  const v = state.voyage
  if (!v) return objective.stock?.readyToSeal ? ENTER : null
  if (!v.exited) {
    return v.day >= DRY_SURFACE || v.doveDidNotReturn
      ? "sair"
      : null
  }
  if (!v.altarBuilt) return "altar"
  return !len(v.offeredGroups) ? "oferta" : "alianca"
}

function transportSnapshot(
  state: GameState,
  objective: ObjectiveSnapshot,
): GameplayUiSnapshot["transport"] {
  if (!preVoyage(state)) return null
  // Campos da config/estado/objetivo uma vez só (enxugar JS).
  const {
    sledDonkeyCostWood, sledDonkeySeconds, sledDonkeyUnlockFraction,
    sledDonkeyCapacity, oxCartEnabled, oxCartCostWood, oxCartCostPitch,
    oxCartBuildSeconds, oxCartUnlockFraction, oxCartCapacity,
    oxCartTradeFoodDays, tradeSeconds, oxCartUnstickSeconds,
  } = defaultConfig
  const { stockpile, foodDays: storedFoodDays } = state
  const { constructionFraction, logistics } = objective
  const { transportTier: tier, oxCartStatus } = state.logistics
  const option = (
    id: TransportActionId, wood: number, bitumen: number, foodDays: number,
    seconds: number, unlockFraction: number, capacity: number,
  ) => ({
    id, wood, bitumen, foodDays,
    minutes: seconds / 60,
    unlock: round(unlockFraction * 100),
    capacity,
    // Antes do desbloqueio ou sem o custo no estoque/alimento, o
    // núcleo recusa (ensureTransportUnlocked/estoque): a opção
    // segue visível com custo/desbloqueio, mas desabilitada.
    can:
      constructionFraction >= unlockFraction &&
      wood <= stockpile.madeira &&
      bitumen <= stockpile.betume &&
      foodDays <= storedFoodDays,
  })
  return {
    tier,
    capacity: logistics.capacity,
    progress: round(constructionFraction * 100),
    stuckMinutes:
      oxCartStatus === CART_STUCK ? oxCartUnstickSeconds / 60 : null,
    options:
      tier === SHOULDER
        ? [option("treno", sledDonkeyCostWood, 0, 0,
            sledDonkeySeconds, sledDonkeyUnlockFraction,
            sledDonkeyCapacity)]
        : tier === SLED_DONKEY && oxCartEnabled
          ? [
              option("carro-construir", oxCartCostWood, oxCartCostPitch,
                0, oxCartBuildSeconds, oxCartUnlockFraction,
                oxCartCapacity),
              option("carro-troca", 0, 0, oxCartTradeFoodDays,
                tradeSeconds, oxCartUnlockFraction, oxCartCapacity),
            ]
          : oxCartStatus === CART_STUCK
            ? [option("desatolar", 0, 0, 0, oxCartUnstickSeconds, 0,
                oxCartCapacity)]
            : [],
  }
}

/**
 * Desbloqueia no perfil os verbetes que o contrato libera (IDs estáveis de
 * codexUnlocks), retroativo e idempotente. Devolve os recém-abertos para
 * o toast. ID do contrato sem verbete na UI é ignorado sem quebrar.
 */
export function unlockCodexByIds(
  profile: CodexProfile,
  entries: CodexEntry[],
  ids: readonly string[],
): { profile: CodexProfile; newlyUnlocked: CodexEntry[] } {
  const wanted = setOf(ids)
  const { unlockedIds } = profile
  const unlocked = setOf(unlockedIds)
  const newlyUnlocked = filter(entries,
    ({ id }) => wanted.has(id) && !unlocked.has(id),
  )
  if (!len(newlyUnlocked)) return { profile, newlyUnlocked }
  return {
    profile: {
      ...profile,
      unlockedIds: [...unlockedIds, ...map(newlyUnlocked, ({ id }) => id)],
    },
    newlyUnlocked,
  }
}

// Recusa ao jogador (Agente 3): o motivo específico da regra chega à
// tela no idioma da casca — PT idêntico ao núcleo, EN pela tabela de
// recusas do i18n (código estável, nunca casando a frase PT). Fora da
// tabela cai no genérico localizado da ação, sem vazar PT nem jargão.
function refusal(error: unknown, locale: Locale | undefined, fallback: ShellStringKey): string {
  return error instanceof GameError
    ? refusalText(error.code, error.detail, error.message, locale) ??
        t(locale, fallback)
    : t(locale, fallback)
}

/**
 * Ordem real pelo núcleo (assignHelperOrder): fica registrada no estado e
 * persiste no slot. No modo construção, o estado ordenado volta para a
 * cena e o tick passa a mover a fase do ajudante; fora dele, a UI declara
 * que a execução ainda não roda.
 */
export function applyHelperOrder(
  state: GameState,
  helperId: string,
  order: HelperOrder,
  locale?: Locale,
): { state: GameState; error: string | null } {
  return applyState(
    state,
    () => assignHelperOrder(state, helperId, order).state,
    locale,
    "page.ordersError",
  )
}

/** Ação do núcleo que só devolve estado (ordem, ração): recusa localizada. */
function applyState(
  state: GameState,
  run: () => GameState,
  locale: Locale | undefined,
  fallback: ShellStringKey,
): { state: GameState; error: string | null } {
  try {
    return { state: run(), error: null }
  } catch (error) {
    return { state, error: refusal(error, locale, fallback) }
  }
}

/**
 * Cumpre uma ronda do ano dentro pelo núcleo (performInsideRound):
 * prioridades escolhidas no HUD, eventos reais de volta para o recibo.
 * Recusa do núcleo não altera o estado e é declarada, nunca fingida.
 */
export function applyInsideRound(
  state: GameState,
  priorities: readonly InsideTask[],
  locale?: Locale,
): { state: GameState; events: InsideEvent[]; error: string | null } {
  try {
    return assign(performInsideRound(state, [...priorities], defaultCatalog), {
      error: null,
    })
  } catch (error) {
    return assign(result(state, [] as InsideEvent[]), {
      error: refusal(error, locale, "inside.error"),
    })
  }
}

// --- Ponte desktop/Steam (window.arcaDesktop, desktop/preload.cjs) ---
// Fora do Electron não existe: conquistas/estatísticas só são derivadas e
// mostradas como estado, sem fingir desbloqueio na Steam.

export interface DesktopBridge {
  unlockAchievement?: (name: string) => Promise<unknown>
  setStat?: (name: string, value: number) => Promise<unknown>
  /** Definições de conquistas/estatísticas (desktop/steam/achievements.cjs). */
  steamDefinitions?: () => Promise<unknown>
  /** Conflito local × nuvem (desktop/lib/save-sync.cjs). */
  inspectSaves?: () => Promise<unknown>
  resolveSave?: (slot: string, candidateId: string) => Promise<unknown>
  listSaveBackups?: (slot: string) => Promise<unknown>
  readSave?: (slot: string) => Promise<unknown>
}

export function desktopBridge(): DesktopBridge | null {
  const candidate = (globalThis as { arcaDesktop?: DesktopBridge }).arcaDesktop
  return candidate && typeof candidate === "object" ? candidate : null
}

/** Recorte do snapshot que vai à ponte desktop (enxugar JS). */
type DesktopSnapshot = Pick<GameplayUiSnapshot, "achievements" | "stats">

/**
 * Envia conquistas/estatísticas derivadas do estado à ponte desktop, uma
 * vez por conquista por sessão (o conjunto `sent` é do chamador). Sem
 * ponte, não faz nada e devolve false. Estatística é pico da sessão
 * (`sentStats`, do chamador): o valor é do slot vigente e trocar para
 * um slot novo mandava o menor por cima do maior já gravado na Steam
 * (setInt incondicional do desktop) — stat alcançada não regride.
 * Falha da ponte repete sozinha (teto de tentativas): a página só
 * empurra quando a assinatura muda, e jogador parado/pausado não gera
 * push novo — sem isto a conquista ficava por enviar até algo mudar.
 * Método ausente na ponte não marca como enviado.
 */
export function pushAchievementsToDesktop(
  snapshot: DesktopSnapshot,
  sent: Set<string>,
  bridge: DesktopBridge | null = desktopBridge(),
  sentStats: Map<string, number> = mapOf(),
  attempts = 3,
): boolean {
  if (!bridge) return false
  // Métodos da ponte e recorte uma vez só (enxugar JS).
  const { unlockAchievement, setStat } = bridge
  const { achievements, stats } = snapshot
  const retry = (part: DesktopSnapshot) => {
    if (attempts <= 1) return
    const timer = setTimeout(
      () => pushAchievementsToDesktop(part, sent, bridge, sentStats, attempts - 1),
      5000,
    ) as unknown as { unref?: () => void }
    timer.unref?.()
  }
  // Chamada da ponte num lugar só: rejeição e lançamento síncrono são
  // a mesma falha p/ quem chamou (enxugar JS).
  const send = (call: () => Promise<unknown>, onFail: () => void) => {
    try {
      void call()?.catch?.(onFail)
    } catch {
      onFail()
    }
  }
  for (const id of achievements) {
    if (sent.has(id) || !unlockAchievement) continue
    sent.add(id)
    send(
      () => unlockAchievement(id),
      () => {
        sent.delete(id)
        retry({ achievements: [id], stats: {} })
      },
    )
  }
  for (const [name, value] of entries(stats)) {
    const peak = sentStats.get(name)
    if ((isSet(peak) && value <= peak) || !setStat) continue
    sentStats.set(name, value)
    send(
      () => setStat(name, value),
      () => {
        // Falha não marca como enviada: volta ao pico anterior e
        // repete; pico mais novo já enviado cobre este valor.
        if (sentStats.get(name) !== value) return
        if (isSet(peak)) sentStats.set(name, peak)
        else sentStats.delete(name)
        retry({ achievements: [], stats: { [name]: value } })
      },
    )
  }
  return true
}

/**
 * Reúne alimento pelo núcleo (gatherFood, Gn 6:21): lote em dias de
 * provisão, tempo cobrado no relógio da obra com efeito da estação.
 * Recusa do núcleo não altera o estado e é declarada, nunca fingida.
 */
export function applyGatherFood(
  state: GameState,
  days: number,
  locale?: Locale,
): { state: GameState; gatheredDays: number; totalDays: number; error: string | null } {
  // Retorno da coleta (enxugar JS): mesmos campos, uma vez só.
  const out = (
    state: GameState,
    gatheredDays: number,
    totalDays: number,
    error: string | null,
  ) => ({ state, gatheredDays, totalDays, error })
  try {
    const step = gatherFood(state, days)
    const stored = find(step.events, 
      entry => entry.type === "alimento_armazenado",
    ) as { dias: number; totalDias: number } | undefined
    return out(
      step.state,
      stored?.dias ?? days,
      stored?.totalDias ?? step.state.foodDays,
      null,
    )
  } catch (error) {
    return out(state, 0, state.foodDays, refusal(error, locale, "stock.gatherError"))
  }
}

// Ações de um argumento pelo núcleo (ajuda, escambo, ração): mesma
// forma — recusa localizada, estado original intacto (enxugar JS).
function applyAction<A>(
  fallback: ShellStringKey,
  run: (state: GameState, arg: A) => GameState,
) {
  return (state: GameState, arg: A, locale?: Locale) =>
    applyState(state, () => run(state, arg), locale, fallback)
}

/** Oferta de ajuda pelo núcleo (respondToHelpOffer): aceitar/recusar. */
export const applyHelpOffer = applyAction(
  "helpOffer.error",
  (state, accept: boolean) => respondToHelpOffer(state, accept).state,
)

/** Escambo pelo núcleo (tradeWithNeighbor): sem moeda, estoque limitado. */
export const applyTrade = applyAction(
  "trade.error",
  (state, offerId: string) => tradeWithNeighbor(state, offerId).state,
)

/**
 * Ração da viagem pelo núcleo (setRation): a decisão é do jogador
 * (ANO-DENTRO); recusa fora da viagem não altera o estado.
 */
export const applyRation = applyAction(
  "voyageRation.error",
  (state, ration: RationLevel) => setRation(state, ration).state,
)

/**
 * Porta pelo núcleo (setDoorOpen): abrir pelo HUD/E sincroniza o
 * estado — conquista porta_aberta e bloqueador de embarque leem
 * doorOpen do núcleo, não a folha animada. Recusa (porta ainda não
 * construída na exploração, viagem selada) devolve o estado intacto
 * e sem erro na tela: nesses casos o toggle só anima a folha. Fora
 * do modo construção idem: explorar a finalizada não avança a
 * história, então a folha abre sem sincronizar núcleo nem
 * destrancar conquista do save.
 */
export function applyDoorOpen(
  state: GameState,
  open: boolean,
  constructionMode: boolean,
): GameState {
  try {
    return constructionMode ? setDoorOpen(state, open).state : state
  } catch {
    return state
  }
}

/**
 * Folha da porta ao adotar um save ou trocar o modo: fora da
 * construção vale a folha salva da exploração da finalizada (só
 * animação); com o modo, a folha nasce do núcleo — a folha gravada
 * explorando não pode nascer aberta sobre núcleo fechado (embarque
 * bloqueado atrás de porta visivelmente aberta) nem fechada sobre
 * núcleo aberto.
 */
export const doorLeafOpen = (
  state: GameState,
  savedLeaf: boolean,
  constructionMode: boolean,
) => constructionMode ? state.doorOpen : savedLeaf

/**
 * Transporte pelo núcleo (trenó/jumento, carro construir/trocar,
 * desatolar): recusa localizada, estado original intacto.
 */
export const applyTransport = applyAction(
  "transport.error",
  (state, id: TransportActionId) =>
    (id === "treno"
      ? acquireSledDonkey(state)
      : id === "desatolar"
        ? unstickOxCart(state)
        : acquireOxCart(state, id === "carro-troca" ? "troca" : BUILD)
    ).state,
)

/**
 * Passagem do arco pelo núcleo (entrar/sair/altar/oferta/aliança):
 * recusa localizada pelo código estável, estado original intacto.
 * Entrar é a família reunida dentro; quem fecha a porta é Deus
 * (Gn 7:16) — sealArk é a transição de estado, não botão de selar.
 */
const PASSAGE_ACTIONS = {
  entrar: sealArk,
  sair: exitArk,
  altar: buildAltar,
  oferta: offerSacrifice,
  alianca: makeCovenant,
}
export const applyPassage = applyAction(
  "passage.error",
  (state, id: PassageId) => PASSAGE_ACTIONS[id](state).state,
)

/**
 * Trabalho do Noé pelo núcleo: coletar madeira/betume enche a carga,
 * depositar vai ao estoque, entregar leva do estoque ao módulo em foco
 * que falta material e trabalhar aplica 5 min ao módulo pronto em
 * foco. Recusa localizada, estado original intacto.
 */
export const applyPlayerWork = applyAction(
  "playerWork.error",
  (state, id: PlayerWorkActionId) => {
    if (id === WOOD) return harvestTree(state).state
    if (id === PITCH)
      return collectPitch(state, defaultConfig.helperPitchBatch).state
    if (id === "depositar") return depositCarried(state).state
    const work = summarizeWork(state)
    const focus = work?.focus ?? []
    if (id === WORK) {
      // Erguendo/pronto vêm antes de recebendo/fantasma na ordem do
      // foco: havendo módulo trabalhável ele é o primeiro; sem ele,
      // o primeiro é quem declara a recusa do núcleo.
      return workOnModule(state, focus[0]?.moduleId ?? "", 300).state
    }
    const target = work?.deliver
    if (!target) {
      // Sem módulo que receba agora: a recusa do núcleo declara o
      // motivo (sem estoque do que falta, ou nada a entregar) — o
      // aguardando vem de fora do corte de foco, como o alvo.
      const any = work?.awaiting ?? focus[0]
      return any
        ? deliverMaterial(
            state,
            any.moduleId,
            any.missingWood > 0 ? WOOD : PITCH,
            1,
          ).state
        : depositCarried(state).state
    }
    let next = state
    for (const [resource, missing] of [
      [WOOD, target.missingWood],
      [PITCH, target.missingPitch],
    ] as const) {
      const amount = min(missing, next.stockpile[resource])
      if (amount > 0) {
        next = deliverMaterial(next, target.moduleId, resource, amount).state
      }
    }
    return next
  },
)
