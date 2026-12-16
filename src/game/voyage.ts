import { defaultCatalog, isAltarEligible } from "./catalog"
import {
  advanceTime,
  fail,
  failBlocked,
  failEnded,
  failInvalid,
  type ActionResult,
  type GameContext,
  type GameEvent,
  defaultContext,
} from "./actions"
import { seasonEffectsOfState } from "./logistics"
import { begin, cloneState, DEFEAT, PLAYING, preVoyage, recordFoodPeak, VICTORY, FOME, type GameState, type RationLevel, type Season } from "./state"
import {
  applyInsidePassage,
  consumeVoyageDays,
  milestoneEvents,
  VOYAGE_MILESTONES,
  type InsideEvent,
} from "./year-inside"
import { finite, floor, result, isSet, len, has, map, filter, push, find } from "./rows"

export { VOYAGE_MILESTONES }

// Viagem do dilúvio e epílogo (Gn 7-9), jogável no núcleo — não cutscene:
// o jogador decide ração, cuidado, quando abrir a abertura (challon) e enviar as aves,
// quando sair e o que oferecer; os marcos e a ordem vêm do relato.
//
// Camadas (direção do dono, 2026-12-15):
// [texto] chuva 40 dias (Gn 7:12); águas prevalecem 150 dias (7:24);
//   arca repousa (8:4); cumes aparecem (8:5); abertura/challon e corvo (8:6-7, distinta da tsohar de 6:16);
//   pomba 3 envios com esperas de 7 dias, folha de oliveira no 2º (8:8-12);
//   saída (8:15-19); altar e holocausto de limpos (8:20); aliança e
//   arco (9:8-17); alimento armazenado antes (6:21); 7 pares de limpos/aves
//   e um casal dos demais (7:2-3, leitura adotada no brief).
// [inferência] dias decorridos de cada marco, das datas 17/2 ano 600
//   (7:11) a 27/2 ano 601 (8:14): ~370 dias dentro da arca.
// [especulação] condição, rações e cuidado como mecânica; o texto não
//   descreve a rotina interna — é o espaço de decisão do jogador.

/** Dias de provisão que a viagem inteira consome em ração normal. */
export const VOYAGE_FOOD_DAYS = VOYAGE_MILESTONES.earthDry

export type VoyageEvent =
  | { type: "alimento_armazenado"; dias: number; totalDias: number }
  | { type: "estacao_mudou"; season: Season; previousSeason: Season }
  | { type: "marco_viagem"; marco: string; dia: number }
  | { type: "racao_definida"; ration: RationLevel }
  // Id de evento legado; refere-se à abertura/challon (Gn 8:6), não à tsohar.
  | { type: "janela_aberta"; dia: number }
  | { type: "corvo_enviado"; dia: number }
  | { type: "pomba_enviada"; dia: number; envio: number; resultado: "voltou" | "folha_de_oliveira" | "nao_voltou" }
  | { type: "saiu_da_arca"; dia: number }
  | { type: "altar_erguido" }
  | { type: "holocausto_oferecido"; grupos: number; individuos: number }
  | { type: "alianca" }
  | { type: "derrota"; motivo: "fome" | "prazo_esgotado" }
  | InsideEvent

export interface VoyageResult {
  state: GameState
  // Reunir alimento anda no relógio comum da obra: os eventos dele
  // (ajudante, pressão, sociedade, estação) vêm junto dos da viagem.
  events: (VoyageEvent | GameEvent)[]
}

function ensureVoyage(state: GameState) {
  if (state.status !== PLAYING || !state.voyage) {
    failEnded("A viagem não está em curso.")
  }
  return state.voyage
}

/** Dentro da arca selada: ração, passagem e challon/aves são da viagem. */
function ensureInside(state: GameState) {
  const voyage = ensureVoyage(state)
  if (voyage.exited) failEnded("Já saíram da arca.")
  return voyage
}

/** Challon aberta, dentro da arca: abrir/enviar aves (enxugar JS). */
function insideWindow(state: GameState) {
  const voyage = ensureInside(state)
  if (!voyage.windowOpen) failBlocked("Abra a abertura (challon) antes.")
  return voyage
}

/**
 * Fora da arca: altar, holocausto e aliança são depois da saída
 * (Gn 8:20-9:17). Sem esta régua, flag inconsistente de save
 * (altarBuilt/offeredGroups sem exited) oferecia dentro da arca selada.
 */
function ensureExited(state: GameState, message: string) {
  const voyage = ensureVoyage(state)
  if (!voyage.exited) failBlocked(message)
  return voyage
}

/** Clona, aplica na viagem e devolve o evento único (enxugar JS). */
function voyageDone(
  state: GameState,
  apply: (next: GameState, voyage: NonNullable<GameState["voyage"]>) => VoyageEvent,
): VoyageResult {
  const next = cloneState(state)
  return result(next, [apply(next, next.voyage!)])
}

/**
 * Reúne e armazena alimento na arca (Gn 6:21: "toma de todo alimento que
 * se come, e ajunta-o"). Antes do selamento; lote máximo por chamada é
 * balanceamento [especulação]. O tempo anda no relógio comum da obra
 * (advanceTime), como nas outras ações cronometradas: a família segue
 * trabalhando em paralelo e pressão/sociedade/estação disparam na hora
 * — a carga do save já contava as mãos dos ajudantes nesse intervalo.
 */
export function gatherFood(
  state: GameState,
  daysOfProvision: number,
  ctx: GameContext = defaultContext,
): VoyageResult {
  if (!preVoyage(state)) {
    fail("alimento_apos_selamento", "Alimento se armazena antes de selar a arca.")
  }
  if (!finite(daysOfProvision) || daysOfProvision <= 0 || daysOfProvision > 30) {
    fail("lote_alimento_invalido", "Lote de alimento: 1 a 30 dias de provisão.")
  }
  const next = cloneState(state)
  next.foodDays += daysOfProvision
  recordFoodPeak(next)
  const events: GameEvent[] = []
  // Estação mexe no rendimento de reunir alimento (semeadura/colheita).
  advanceTime(
    next,
    daysOfProvision *
      ctx.config.foodSecondsPerDayProvision *
      seasonEffectsOfState(state, ctx.config).foodDuration,
    ctx,
    events,
  )
  // Prazo estourado reunindo: a derrota vem do relógio comum e o
  // alimento reunido fica registrado no estado, como antes.
  if (next.status === PLAYING) {
    push(events as (VoyageEvent | GameEvent)[], {
      type: "alimento_armazenado", dias: daysOfProvision, totalDias: next.foodDays,
    })
  }
  return result(next, events)
}

export function setRation(state: GameState, ration: RationLevel): VoyageResult {
  // Ração é decisão da viagem: depois da saída não há ração a definir.
  ensureInside(state)
  return voyageDone(state, (_next, v) => {
    v.ration = ration
    return { type: "racao_definida", ration }
  })
}

/**
 * Passagem narrada entre dias jogáveis do ano dentro, consumindo
 * provisão. `care` = a rotina de rondas foi mantida no intervalo
 * [especulação mecânica]: sinais assentam e a compostagem anda selada;
 * sem cuidado, o descuido vira sinal/doença com quarentena, nunca
 * extinção. Sem alimento a condição cai; zero é derrota por fome no
 * modo padrão (história tem piso, sem morte de grupo).
 */
export function advanceVoyage(
  state: GameState,
  days: number,
  options: { care?: boolean; catalog?: GameContext["catalog"] } = {},
): VoyageResult {
  ensureInside(state)
  // Dia é inteiro: fração avançaria o relógio por teto e o rodízio
  // da vigília por fração, quebrando o índice da pessoa da vigília.
  if (!finite(days) || days !== floor(days) || days <= 0 || days > 60) {
    failInvalid("Avance de 1 a 60 dias por vez.")
  }
  const [next, events] = begin<VoyageEvent>(state)
  const v = next.voyage!
  const before = v.day
  const care = options.care ?? false
  const defeated = consumeVoyageDays(next, days, care)
  // Marco cruzado é evento real mesmo na passagem que derrota:
  // mesma régua do fim do dia jogável (milestoneEvents).
  push(events,
    ...applyInsidePassage(next, days, care, options.catalog ?? defaultCatalog),
    ...milestoneEvents(before, v.day),
  )
  if (defeated) push(events, { type: DEFEAT, motivo: FOME })
  return result(next, events)
}

export function openWindow(state: GameState): VoyageResult {
  const voyage = ensureInside(state)
  if (voyage.windowOpen) failBlocked("A abertura já está aberta.")
  if (voyage.day < VOYAGE_MILESTONES.windowAndRaven) {
    failBlocked("Ainda não é tempo de abrir a abertura (challon, Gn 8:6).")
  }
  return voyageDone(state, (_next, v) => {
    v.windowOpen = true
    return { type: "janela_aberta", dia: v.day }
  })
}

/** Corvo (Gn 8:7): vai e volta, sem sinal conclusivo — como no texto. */
export function sendRaven(state: GameState): VoyageResult {
  const voyage = insideWindow(state)
  // Ordem do relato (Gn 8:7-8): o corvo vai antes da pomba; corvo
  // depois de envio da pomba não existe, como o objetivo já dizia.
  if (isSet(voyage.ravenSentDay) || len(voyage.doveSendDays)) {
    failBlocked(isSet(voyage.ravenSentDay)
      ? "O corvo já foi enviado."
      : "Corvo antes da pomba (Gn 8:7-8).")
  }
  return voyageDone(state, (_next, v) => {
    v.ravenSentDay = v.day
    return { type: "corvo_enviado", dia: v.day }
  })
}

/**
 * Pomba (Gn 8:8-12): até 3 envios, espera mínima de 7 dias entre eles
 * [texto]. O resultado depende do dia [inferência]: antes dos cumes
 * secarem ela volta sem nada; no momento certo traz folha de oliveira;
 * com a terra seca, não volta. Enviar cedo demais gasta um envio.
 */
export function sendDove(state: GameState): VoyageResult {
  const voyage = insideWindow(state)
  // Ordem do relato (Gn 8:7-8): primeiro o corvo, depois a pomba —
  // a mesma sequência do objetivo vigente e da cena.
  if (!isSet(voyage.ravenSentDay)) {
    failBlocked("Corvo antes da pomba (Gn 8:7-8).")
  }
  if (voyage.doveDidNotReturn) failBlocked("A pomba não voltou; não há o que enviar.")
  const sends = voyage.doveSendDays
  if (len(sends) >= 3) failBlocked("Três envios já foram feitos (Gn 8:8-12).")
  const last = sends[len(sends) - 1]
  if (isSet(last) && voyage.day - last < 7) {
    failBlocked("Esperar sete dias entre envios (Gn 8:10,12).")
  }
  return voyageDone(state, (_next, v) => {
    push(v.doveSendDays, v.day)
    let resultado: "voltou" | "folha_de_oliveira" | "nao_voltou" = "voltou"
    if (v.day >= VOYAGE_MILESTONES.groundDrySurface) {
      resultado = "nao_voltou"
      v.doveDidNotReturn = true
    } else if (v.day >= VOYAGE_MILESTONES.windowAndRaven + 14) {
      resultado = "folha_de_oliveira"
      v.oliveLeaf = true
    }
    return {
      type: "pomba_enviada", dia: v.day, envio: len(v.doveSendDays), resultado,
    }
  })
}

/**
 * Saída (Gn 8:15-19). O texto espera a terra seca; o jogador pode sair
 * antes se a pomba não voltou, assumindo condição menor [especulação].
 */
export function exitArk(state: GameState): VoyageResult {
  const voyage = ensureVoyage(state)
  if (voyage.exited) failEnded("Já saíram da arca.")
  if (voyage.day < VOYAGE_MILESTONES.groundDrySurface && !voyage.doveDidNotReturn) {
    failBlocked("As águas ainda cobrem a terra.")
  }
  return voyageDone(state, (next, v) => {
    v.exited = true
    next.doorOpen = true
    return { type: "saiu_da_arca", dia: v.day }
  })
}

export function buildAltar(state: GameState): VoyageResult {
  const voyage = ensureExited(state, "O altar é depois da saída (Gn 8:20).")
  if (voyage.altarBuilt) failBlocked("O altar já foi erguido.")
  return voyageDone(state, (_next, v) => {
    v.altarBuilt = true
    return { type: "altar_erguido" }
  })
}

/**
 * Holocausto (Gn 8:20): "de todo animal limpo e de toda ave limpa" — um
 * indivíduo de cada grupo elegível (decisão 16A: 17 limpos terrestres +
 * 21 aves limpas presumidas = 38). Aves incertas/não limpas prováveis e
 * grupos de um par nunca são oferecidos.
 */
export function offerSacrifice(
  state: GameState,
  ctx: GameContext = defaultContext,
): VoyageResult {
  const voyage = ensureExited(state, "O holocausto é depois da saída (Gn 8:20).")
  if (!voyage.altarBuilt) failBlocked("Erga o altar antes (Gn 8:20).")
  if (len(voyage.offeredGroups)) failBlocked("O holocausto já foi oferecido.")
  const eligible = filter(ctx.catalog.animalGroups, 
    (g) => isAltarEligible(g) && has(state.embarkedGroups, g.id),
  )
  return voyageDone(state, (_next, v) => {
    v.offeredGroups = map(eligible, (g) => g.id)
    return {
      type: "holocausto_oferecido",
      grupos: len(eligible),
      individuos: len(eligible),
    }
  })
}

/** Aliança e arco (Gn 9:8-17): fecha o arco do jogo — vitória. */
export function makeCovenant(state: GameState): VoyageResult {
  const message =
    "A aliança vem depois da saída, do altar e do holocausto (Gn 8:20-9:17)."
  const voyage = ensureExited(state, message)
  if (!len(voyage.offeredGroups)) failBlocked(message)
  return voyageDone(state, (next, v) => {
    v.covenant = true
    next.status = VICTORY
    return { type: "alianca" }
  })
}

/** Indivíduos restantes de um grupo após o holocausto. */
export function remainingIndividuals(
  state: GameState,
  groupId: string,
  ctx: GameContext = defaultContext,
): number {
  const group = find((ctx.catalog ?? defaultCatalog).animalGroups, (g) => g.id === groupId)
  if (!group) return 0
  return group.quantity - (state.voyage && has(state.voyage.offeredGroups, groupId) ? 1 : 0)
}

export type { ActionResult }
