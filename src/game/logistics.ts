import type { ModuleDef } from "./catalog"
import {
  IDLE,
  OX_CART,
  SHOULDER,
  SLED_DONKEY,
  CART_READY,
  FIRST_RAINS,
  type GameConfig,
  type GameState,
  type Season,
  type TransportTier,
} from "./state"
import { max0, round, rowMap, textMap, finite, find, some, or0 } from "./rows"

// Rodada 7 — estações e carro de bois (docs/DECISOES.md perguntas 6 e
// 7, aprovadas pelo dono em 2026-12-15, 17/17). Parametrizado em
// GameConfig para teste/balanceamento; padrão decidido é ligado:
// `seasonsEnabled: false` devolve os números neutros das rodadas 1–6 e
// `oxCartEnabled: false` mantém o teto em trenó/jumento (opção B).
//
// Camadas: [texto] Gn 8:22 promete alternância de estações; gado/tendas
// em Gn 4:20. [inferência] ano de inverno chuvoso/verão seco do
// Crescente Fértil (MUNDO §6) e carro de bois de roda maciça
// (OFICIOS §6). [especulação] ciclo comprimido, multiplicadores,
// custos, capacidade e atolamento determinístico.

/**
 * Ordem do ano do vale, alinhada com o ambiente (frente 5,
 * `valleySeasonAt` em environment-config.ts): o ano começa nas
 * primeiras chuvas (semeadura de outono, MUNDO §6.2). Marco zero e
 * fronteiras são os mesmos nos dois lados para paleta e efeito
 * mecânico nascerem na mesma estação (vigia de coerência V7).
 */
export const SEASON_ORDER: Season[] = [FIRST_RAINS, "inverno", "primavera", "verao"]

/** Fração do ano em que cada estação começa (mesmas do ambiente). */
export const SEASON_YEAR_STARTS = rowMap(
  "primeiras_chuvas|0~inverno|0.18~primavera|0.45~verao|0.68",
  fields => +fields[1],
) as Record<Season, number>

export const SEASON_LABELS = textMap(
  "verao|Verão seco~primeiras_chuvas|Primeiras chuvas~inverno|Inverno chuvoso~primavera|Primavera",
) as Record<Season, string>

export interface SeasonEffects {
  /** Multiplicadores de duração: <1 rende mais rápido, >1 mais lento. */
  harvestDuration: number
  transportDuration: number
  pitchDuration: number
  foodDuration: number
  /** Multiplicador de rendimento do trabalho no módulo: >1 rende mais. */
  workEfficiency: number
  /** Rendimento extra quando o módulo consome betume (verão amolece). */
  pitchWorkEfficiency: number
  /** Madeira úmida pesa mais: fração da capacidade ao carregar madeira. */
  woodCarryCapacity: number
  /** Escambo: quanto se entrega a mais na estação (colheita = aldeia ocupada). */
  tradeGive: number
  /** Lama acumulada por viagem de carro; 0 = trilha seca. */
  cartMudPerTrip: number
}

// Linhas na ordem dos campos de SeasonEffects (colheita, transporte,
// betume, alimento, obra, obra com betume, carga de madeira, escambo,
// lama do carro) — enxugar JS sem mudar regra; objetos reconstruídos
// idênticos, comentários de cada estação preservados na linha.
function seasonEffects(row: readonly number[]): SeasonEffects {
  const [harvestDuration, transportDuration, pitchDuration, foodDuration,
    workEfficiency, pitchWorkEfficiency, woodCarryCapacity, tradeGive,
    cartMudPerTrip] = row
  return { harvestDuration, transportDuration, pitchDuration, foodDuration,
    workEfficiency, pitchWorkEfficiency, woodCarryCapacity, tradeGive,
    cartMudPerTrip }
}

export const NEUTRAL_SEASON_EFFECTS = seasonEffects([1, 1, 1, 1, 1, 1, 1, 1, 0])

/**
 * Efeito mecânico leve (MUNDO §6.2): nenhuma estação trava o jogador —
 * sempre há trabalho que ela favorece. Médias perto de 1 para a obra
 * seguir fechando no prazo com ou sem o sistema ligado.
 */
export const SEASON_EFFECTS: Record<Season, SeasonEffects> = {
  // Betume amolece e aplica melhor; calor do meio-dia cobra no corte
  // e no transporte. Descanso à sombra é gestão, não punição.
  verao: seasonEffects([1, 1, 0.85, 1, 1, 1.12, 1, 1, 0]),
  // Madeira úmida pesa mais; betume frio endurece; semeadura na
  // aldeia favorece reunir o estoque futuro de alimento.
  primeiras_chuvas: seasonEffects([1, 1.05, 1.05, 0.95, 1, 0.95, 0.95, 1, 1]),
  // Corte e transporte na lama rendem menos; trabalho sob cobertura
  // (interior, cavilhas, cordas) rende mais. Carro atola.
  inverno: seasonEffects([1.05, 1.05, 1.05, 1.05, 1.1, 0.95, 1, 1, 2]),
  // Melhor janela de corte e transporte; aldeia na colheita, troca
  // mais cara e vizinho com menos tempo.
  primavera: seasonEffects([0.9, 0.9, 1, 0.95, 1.02, 1, 1, 1.25, 0]),
}

function validCycle(config: GameConfig): number {
  return finite(config.seasonCycleSeconds) &&
    config.seasonCycleSeconds > 0
    ? config.seasonCycleSeconds
    : 8 * 3600
}

/**
 * Fase do ano (0..1) num instante da obra, já com o deslocamento de
 * `config.seasonStart`. É a mesma fração que o ambiente consome em
 * `valleySeasonAt(cycleFraction)`: marco zero compartilhado.
 */
export function seasonYearPhase(
  elapsedSeconds: number,
  config: GameConfig,
): number {
  const cycle = validCycle(config)
  const phase =
    max0( elapsedSeconds) / cycle +
    or0(SEASON_YEAR_STARTS[config.seasonStart])
  // Arredonda como o ambiente: fronteira exata já é a estação nova.
  // O arredondamento pode empurrar 0,9999999996 para 1 — isso é o
  // início do ciclo seguinte (fase 0), não uma fase 1: sem o wrap,
  // `secondsUntilNextSeason` devolvia 0 e o `advanceTime` segmentava
  // em fatias de 0 s para sempre ao cruzar a virada do ciclo
  // (reproduzido no embarque em sequência dos 162 grupos).
  const rounded = round((((phase % 1) + 1) % 1) * 1e9) / 1e9
  return rounded >= 1 ? 0 : rounded
}

/**
 * Estação num instante da obra. O ciclo é compressão de jogo [especulação]:
 * 1 ciclo = 1 ano de obra representado, não o relógio histórico. Começa
 * nas primeiras chuvas (config.seasonStart, alinhado ao ambiente) e gira
 * na ordem do ano do vale, com as fronteiras do ambiente
 * (0,18 / 0,45 / 0,68). Null quando desligado (opção B da pergunta 6).
 */
export function seasonAt(
  elapsedSeconds: number,
  config: GameConfig,
): Season | null {
  if (!config.seasonsEnabled) return null
  const phase = seasonYearPhase(elapsedSeconds, config)
  if (phase < SEASON_YEAR_STARTS.inverno) return FIRST_RAINS
  if (phase < SEASON_YEAR_STARTS.primavera) return "inverno"
  if (phase < SEASON_YEAR_STARTS.verao) return "primavera"
  return "verao"
}

export function seasonEffectsAt(
  elapsedSeconds: number,
  config: GameConfig,
): SeasonEffects {
  const season = seasonAt(elapsedSeconds, config)
  return season ? SEASON_EFFECTS[season] : NEUTRAL_SEASON_EFFECTS
}

export function seasonEffectsOfState(
  state: GameState,
  config: GameConfig,
): SeasonEffects {
  return seasonEffectsAt(state.elapsedSeconds, config)
}

/** Segundos até a próxima estação virar (Infinity se desligado). */
export function secondsUntilNextSeason(
  elapsedSeconds: number,
  config: GameConfig,
): number {
  if (!config.seasonsEnabled) return Infinity
  const cycle = validCycle(config)
  const phase = seasonYearPhase(elapsedSeconds, config)
  const boundaries = [
    SEASON_YEAR_STARTS.inverno,
    SEASON_YEAR_STARTS.primavera,
    SEASON_YEAR_STARTS.verao,
    1,
  ]
  const next = find(boundaries, (b) => phase < b - 1e-12) ?? 1
  return max0( (next - phase) * cycle)
}

export interface SeasonSnapshot {
  season: Season
  effects: SeasonEffects
  /** Fração do ciclo anual já percorrida (0..1), para paleta/HUD. */
  cycleFraction: number
}

export function seasonSnapshot(
  state: GameState,
  config: GameConfig,
): SeasonSnapshot | null {
  const season = seasonAt(state.elapsedSeconds, config)
  if (!season) return null
  return {
    season,
    effects: { ...SEASON_EFFECTS[season] },
    // Mesma fração que o ambiente lê em valleySeasonAt(cycleFraction).
    cycleFraction: seasonYearPhase(state.elapsedSeconds, config),
  }
}

/** Rendimento do trabalho no módulo na estação vigente. */
export function workEfficiencyAt(
  state: GameState,
  config: GameConfig,
  def: Pick<ModuleDef, "recipe">,
): number {
  const effects = seasonEffectsOfState(state, config)
  return or0(def.recipe.betume) > 0
    ? effects.pitchWorkEfficiency
    : effects.workEfficiency
}

// ---------------------------------------------------------------------------
// Transporte: ombro -> trenó/jumento -> carro de bois (OFICIOS §6)
// ---------------------------------------------------------------------------

export interface TransportSpec {
  tier: TransportTier
  /** Capacidade de uma viagem estoque -> módulo (ou lote de betume). */
  capacity: number
  /** Duração base da viagem, antes de eficiência/estação. */
  transportSeconds: number
}

// Sem rótulo aqui (enxugar JS): a UI nomeia o tier pelo id via i18n
// (transportTier.*), fonte única PT/EN; o snapshot não duplica texto.
export function transportSpec(
  tier: TransportTier,
  config: GameConfig,
): TransportSpec {
  const [capacity, transportSeconds] =
    tier === SHOULDER
      ? [config.helperCarryCapacity, config.helperTransportSeconds]
      : tier === SLED_DONKEY
        ? [config.sledDonkeyCapacity, config.sledDonkeyTransportSeconds]
        : [config.oxCartCapacity, config.oxCartTransportSeconds]
  return { tier, capacity, transportSeconds }
}

/**
 * Melhor transporte disponível para um ajudante agora. O equipamento é
 * um só (um trenó/jumento, depois um carro): quem já está usando reserva,
 * os demais vão de ombro. Carro atolado ou desligado por config não entra.
 * O carro não entra na mata fechada nem sobe a rampa: no núcleo ele só
 * faz estoque -> módulo e o lote de betume do afloramento (trilha).
 */
export function availableTransportTier(
  state: GameState,
  config: GameConfig,
  helperId: string,
): TransportTier {
  const tier = state.logistics.transportTier
  if (tier === SHOULDER) return SHOULDER
  if (tier === OX_CART && (!config.oxCartEnabled || state.logistics.oxCartStatus !== CART_READY)) {
    return SHOULDER
  }
  const inUse = some(state.helpers, 
    (h) => h.id !== helperId && h.transportTier === tier && h.phase !== IDLE,
  )
  return inUse ? SHOULDER : tier
}

export interface LogisticsSnapshot {
  seasonsEnabled: boolean
  season: SeasonSnapshot | null
  oxCartEnabled: boolean
  transportTier: TransportTier
  oxCartStatus: GameState["logistics"]["oxCartStatus"]
  /** Capacidade/duração do melhor transporte da família agora. */
  capacity: number
  transportSeconds: number
  cartTrips: number
  cartStuckCount: number
  /** Lama acumulada rumo ao atolamento (interno, exibição nomeada). */
  mudLoad: number
}

export function logisticsSnapshot(
  state: GameState,
  config: GameConfig,
): LogisticsSnapshot {
  const tier = state.logistics.transportTier
  const spec = transportSpec(tier, config)
  return {
    seasonsEnabled: config.seasonsEnabled,
    season: seasonSnapshot(state, config),
    oxCartEnabled: config.oxCartEnabled,
    transportTier: tier,
    oxCartStatus: state.logistics.oxCartStatus,
    capacity: spec.capacity,
    transportSeconds: spec.transportSeconds,
    cartTrips: state.logistics.cartTrips,
    cartStuckCount: state.logistics.cartStuckCount,
    mudLoad: state.logistics.mudLoad,
  }
}
