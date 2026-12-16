import {
  clamp01,
  environmentNightSkyBudget,
  type BirdFlightState,
  type BirdKind,
  type EnvironmentQuality,
  type ValleySeason,
} from "./environment-config"
import { canteiroBudget } from "./environment-canteiro-config"
import { dispersalBudget } from "./environment-dispersao-config"
import { environmentSunsetBudget } from "./environment-entardecer-config"
import {
  interiorBudget,
  type VoyagePhase,
} from "./environment-interior-config"
import {
  environmentLifeBudget,
  type LifePhase,
} from "./environment-life-config"
import {
  deepCleaningBudget,
  harvestBudget,
} from "./environment-limpeza-colheita-config"
import { environmentValleyLightBudget } from "./environment-luz-config"
import { marketBudget } from "./environment-mercado-config"
import {
  pousoBudget,
  type PousoPhase,
} from "./environment-pouso-config"
import {
  sowingBudget,
  stockRationBudget,
} from "./environment-semeadura-estoque-config"
import { environmentTitleBudget } from "./environment-titulo-config"
import { environmentGroundMarksBudget } from "./environment-trilhas-config"
import { interiorVigilBudget } from "./environment-vigilia-config"

/**
 * Rodada 22 — ambiente unificado por estado.
 *
 * As rodadas 1–21 entregaram camadas opt-in independentes, cada uma com
 * padrão neutro exato. Esta rodada NÃO muda nenhuma delas: só decide,
 * num contrato puro e testável, QUAIS camadas um estado macro do jogo
 * liga e com que intensidade — para a integração na ArcaScene plugar
 * UM componente (`<ArcaAmbienteUnificado />`) em vez de quinze, e para
 * o orçamento total ser a soma medida das camadas ligadas, nunca um
 * número digitado.
 *
 * Estados macro (o gameplay decide o beat; aqui é só tradução visual):
 * - "titulo": vale ao amanhecer do chamado, câmera do título.
 * - "obra": canteiro vivo, aldeia, escambo e campo conforme a estação.
 * - "embarque": obra pronta, animais vindo — sem mercado nem campo.
 * - "viagem": interior vivo e rondas; o vale da obra some de cena.
 * - "pouso": saída/altar/modo livre nas terras altas (fase separa).
 *
 * Padrão neutro travado: `intensity = 0` (o padrão) = nenhuma camada
 * montada e orçamento 0 em qualquer estado/hora/estação — plugar o
 * componente sem a prop não muda as rodadas 1–21. A intensidade mestra
 * multiplica as camadas com fade próprio; as camadas binárias (base,
 * canteiro, interior, pouso — sem prop de intensidade nas rodadas
 * originais) montam/desmontam com intensity > 0, sem fade inventado:
 * quem quer transição suave usa o fade da UI/cena, declarado.
 */

export type EnvironmentMacroState =
  | "titulo"
  | "obra"
  | "embarque"
  | "viagem"
  | "pouso"

export const ENVIRONMENT_MACRO_STATES: EnvironmentMacroState[] = [
  "titulo",
  "obra",
  "embarque",
  "viagem",
  "pouso",
]

export type EnvironmentLayerId =
  | "base"
  | "titulo"
  | "canteiro"
  | "trilhas"
  | "vida"
  | "luz"
  | "entardecer"
  | "mercado"
  | "colheita"
  | "semeadura"
  | "interior"
  | "vigilia"
  | "limpeza"
  | "estoque"
  | "pouso"
  | "dispersao"

export const ENVIRONMENT_LAYER_IDS: EnvironmentLayerId[] = [
  "base",
  "titulo",
  "canteiro",
  "trilhas",
  "vida",
  "luz",
  "entardecer",
  "mercado",
  "colheita",
  "semeadura",
  "interior",
  "vigilia",
  "limpeza",
  "estoque",
  "pouso",
  "dispersao",
]

/** Camadas sem fade próprio: montam/desmontam com intensity > 0. */
export const ENVIRONMENT_BINARY_LAYERS: EnvironmentLayerId[] = [
  "base",
  "canteiro",
  "interior",
  "pouso",
]

export interface UnifiedEnvironmentOptions {
  /** Intensidade mestra 0–1. Padrão 0 = desligado, neutro exato. */
  intensity?: number
  /** Estado macro. Padrão "obra". */
  state?: EnvironmentMacroState
  /** Hora do dia 0–24. Padrão 10h, como o ambiente. */
  timeOfDay?: number
  rainIntensity?: number
  windIntensity?: number
  floodLevel?: number
  rainbowIntensity?: number
  clearingIntensity?: number
  dryingIntensity?: number
  birdState?: BirdFlightState
  birdKind?: BirdKind
  season?: ValleySeason
  seasonIntensity?: number
  nightSkyIntensity?: number
  moonPhase?: number
  livingIntensity?: number
  /** Progresso da obra 0–1 (canteiro/trilhas). Padrão 0,55. */
  workProgress?: number
  /** Fase da viagem (interior/rondas). Padrão "aguas". */
  voyagePhase?: VoyagePhase
  /** Fase do pouso. Padrão "saida". */
  pousoPhase?: PousoPhase
  /** Atmosfera do interior 0–1. Padrão 1 no estado viagem. */
  atmosphereIntensity?: number
  cleaningProgress?: number
  harvestProgress?: number
  sowingProgress?: number
  rationProgress?: number
  stockLevel?: number
  dispersalProgress?: number
  /** Escala do movimento da câmera do título 0–1. Padrão 1. */
  motionScale?: number
  /**
   * Desliga camadas individuais do plano do estado (ex.: painel dev,
   * qualidade extrema). Só desliga: nunca liga camada fora do estado.
   */
  layersOff?: EnvironmentLayerId[]
}

export interface UnifiedEnvironmentState {
  intensity: number
  state: EnvironmentMacroState
  timeOfDay: number
  rainIntensity: number
  windIntensity?: number
  floodLevel: number
  rainbowIntensity: number
  clearingIntensity: number
  dryingIntensity: number
  birdState: BirdFlightState
  birdKind: BirdKind
  season: ValleySeason
  seasonIntensity: number
  nightSkyIntensity: number
  moonPhase: number
  livingIntensity: number
  workProgress: number
  voyagePhase: VoyagePhase
  pousoPhase: PousoPhase
  atmosphereIntensity: number
  cleaningProgress: number
  harvestProgress: number
  sowingProgress: number
  rationProgress: number
  stockLevel: number
  dispersalProgress?: number
  motionScale: number
  layersOff: EnvironmentLayerId[]
  /** Intensidade efetiva por camada (0 = não monta). */
  layers: Record<EnvironmentLayerId, number>
  /** Fase da vida visual derivada do estado. */
  lifePhase: LifePhase
}

const PLAN: Record<EnvironmentMacroState, EnvironmentLayerId[]> = {
  titulo: ["base", "titulo", "vida", "luz"],
  obra: [
    "base",
    "canteiro",
    "trilhas",
    "vida",
    "luz",
    "entardecer",
    "mercado",
    "colheita",
    "semeadura",
  ],
  embarque: ["base", "canteiro", "trilhas", "vida", "luz", "entardecer"],
  viagem: ["base", "interior", "vigilia", "limpeza", "estoque"],
  pouso: ["base", "pouso", "dispersao", "vida", "luz", "entardecer"],
}

function lifePhaseOf(
  state: EnvironmentMacroState,
  pousoPhase: PousoPhase,
): LifePhase {
  if (state === "pouso") return pousoPhase
  return "obra"
}

export function unifiedEnvironmentState(
  options: UnifiedEnvironmentOptions = {},
): UnifiedEnvironmentState {
  const intensity = clamp01(options.intensity ?? 0)
  const state = options.state ?? "obra"
  const pousoPhase = options.pousoPhase ?? "saida"
  const layersOff = options.layersOff ?? []
  const layers = Object.fromEntries(
    ENVIRONMENT_LAYER_IDS.map((id) => [id, 0]),
  ) as Record<EnvironmentLayerId, number>
  if (intensity > 0) {
    for (const id of PLAN[state]) {
      if (!layersOff.includes(id)) layers[id] = intensity
    }
    // Modo livre: plantio volta ao campo do pouso (decisão 14/15 —
    // presença doméstica, sem mercado nem objetivo inventado).
    if (state === "pouso" && pousoPhase === "modo-livre") {
      for (const id of ["colheita", "semeadura"] as EnvironmentLayerId[]) {
        if (!layersOff.includes(id)) layers[id] = intensity
      }
    }
  }
  return {
    intensity,
    state,
    timeOfDay: options.timeOfDay ?? 10,
    rainIntensity: clamp01(options.rainIntensity ?? 0),
    windIntensity: options.windIntensity,
    floodLevel: clamp01(options.floodLevel ?? 0),
    rainbowIntensity: clamp01(options.rainbowIntensity ?? 0),
    clearingIntensity: clamp01(options.clearingIntensity ?? 0),
    dryingIntensity: clamp01(options.dryingIntensity ?? 0),
    birdState: options.birdState ?? "ausente",
    birdKind: options.birdKind ?? "pomba",
    season: options.season ?? "neutra",
    seasonIntensity: clamp01(options.seasonIntensity ?? 1),
    nightSkyIntensity: clamp01(options.nightSkyIntensity ?? 1),
    moonPhase: clamp01(options.moonPhase ?? 0.5),
    livingIntensity: clamp01(options.livingIntensity ?? 0),
    workProgress: clamp01(options.workProgress ?? 0.55),
    voyagePhase: options.voyagePhase ?? "aguas",
    pousoPhase,
    atmosphereIntensity: clamp01(options.atmosphereIntensity ?? 1),
    cleaningProgress: clamp01(options.cleaningProgress ?? 0.5),
    harvestProgress: clamp01(options.harvestProgress ?? 0.45),
    sowingProgress: clamp01(options.sowingProgress ?? 0.5),
    rationProgress: clamp01(options.rationProgress ?? 0.5),
    stockLevel: clamp01(options.stockLevel ?? 0.65),
    dispersalProgress: options.dispersalProgress,
    motionScale: clamp01(options.motionScale ?? 1),
    layersOff,
    layers,
    lifePhase: lifePhaseOf(state, pousoPhase),
  }
}

export interface UnifiedLayerBudget {
  id: EnvironmentLayerId
  intensity: number
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
}

export interface UnifiedEnvironmentBudget {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  layers: UnifiedLayerBudget[]
  state: UnifiedEnvironmentState
}

/**
 * Orçamento total medido: soma dos orçamentos das camadas ligadas,
 * cada um calculado pela função da própria rodada com os mesmos
 * parâmetros que o componente passa. Camada desligada contribui 0 —
 * e nem é calculada. Qualidade escala contagem dentro de cada camada,
 * nunca o número de camadas.
 */
export function unifiedEnvironmentBudget(
  quality: EnvironmentQuality,
  options: UnifiedEnvironmentOptions = {},
  seed?: number,
): UnifiedEnvironmentBudget {
  const s = unifiedEnvironmentState(options)
  const layers: UnifiedLayerBudget[] = []
  const push = (
    id: EnvironmentLayerId,
    b: { drawCalls: number; shadowDrawCalls: number; triangles: number },
  ) => {
    layers.push({
      id,
      intensity: s.layers[id],
      drawCalls: b.drawCalls,
      shadowDrawCalls: b.shadowDrawCalls,
      triangles: b.triangles,
    })
  }
  const on = (id: EnvironmentLayerId) => s.layers[id] > 0

  if (on("base")) {
    push(
      "base",
      environmentNightSkyBudget(
        quality,
        s.rainIntensity,
        s.floodLevel,
        0,
        s.rainbowIntensity,
        s.birdState,
        s.season,
        s.seasonIntensity,
        s.timeOfDay,
        s.nightSkyIntensity,
        s.moonPhase,
      ),
    )
  }
  if (on("titulo")) {
    push(
      "titulo",
      environmentTitleBudget(quality, {
        intensity: s.layers.titulo,
        hour: s.timeOfDay,
        rainIntensity: s.rainIntensity,
        motionScale: s.motionScale,
      }),
    )
  }
  if (on("canteiro")) {
    push("canteiro", canteiroBudget(quality, s.workProgress, seed))
  }
  if (on("trilhas")) {
    push(
      "trilhas",
      environmentGroundMarksBudget(quality, s.layers.trilhas),
    )
  }
  if (on("vida")) {
    push(
      "vida",
      environmentLifeBudget(
        quality,
        s.lifePhase,
        s.layers.vida,
        s.timeOfDay,
        s.rainIntensity,
      ),
    )
  }
  if (on("luz")) {
    push(
      "luz",
      environmentValleyLightBudget(quality, {
        intensity: s.layers.luz,
        hour: s.timeOfDay,
        rainIntensity: s.rainIntensity,
        windIntensity: s.windIntensity,
      }),
    )
  }
  if (on("entardecer")) {
    push(
      "entardecer",
      environmentSunsetBudget(quality, {
        intensity: s.layers.entardecer,
        hour: s.timeOfDay,
        rainIntensity: s.rainIntensity,
      }),
    )
  }
  if (on("mercado")) {
    push(
      "mercado",
      marketBudget(quality, {
        intensity: s.layers.mercado,
        hour: s.timeOfDay,
        rainIntensity: s.rainIntensity,
        windIntensity: s.windIntensity,
        season: s.season,
        seasonIntensity: s.seasonIntensity,
      }),
    )
  }
  if (on("colheita")) {
    push(
      "colheita",
      harvestBudget(quality, {
        intensity: s.layers.colheita,
        hour: s.timeOfDay,
        rainIntensity: s.rainIntensity,
        windIntensity: s.windIntensity,
        season: s.season,
        seasonIntensity: s.seasonIntensity,
        harvestProgress: s.harvestProgress,
      }),
    )
  }
  if (on("semeadura")) {
    push(
      "semeadura",
      sowingBudget(quality, {
        intensity: s.layers.semeadura,
        hour: s.timeOfDay,
        rainIntensity: s.rainIntensity,
        windIntensity: s.windIntensity,
        season: s.season,
        seasonIntensity: s.seasonIntensity,
        sowingProgress: s.sowingProgress,
      }),
    )
  }
  if (on("interior")) {
    push(
      "interior",
      interiorBudget(
        quality,
        s.voyagePhase,
        s.timeOfDay,
        seed,
        s.atmosphereIntensity * s.layers.interior,
      ),
    )
  }
  if (on("vigilia")) {
    push(
      "vigilia",
      interiorVigilBudget(quality, {
        intensity: s.layers.vigilia,
        phase: s.voyagePhase,
        hour: s.timeOfDay,
      }),
    )
  }
  if (on("limpeza")) {
    push(
      "limpeza",
      deepCleaningBudget(quality, {
        intensity: s.layers.limpeza,
        phase: s.voyagePhase,
        hour: s.timeOfDay,
        cleaningProgress: s.cleaningProgress,
      }),
    )
  }
  if (on("estoque")) {
    push(
      "estoque",
      stockRationBudget(quality, {
        intensity: s.layers.estoque,
        phase: s.voyagePhase,
        hour: s.timeOfDay,
        rationProgress: s.rationProgress,
        stockLevel: s.stockLevel,
      }),
    )
  }
  if (on("pouso")) {
    push("pouso", pousoBudget(quality, s.pousoPhase, seed))
  }
  if (on("dispersao")) {
    push(
      "dispersao",
      dispersalBudget(quality, {
        intensity: s.layers.dispersao,
        phase: s.pousoPhase,
        progress: s.dispersalProgress,
      }),
    )
  }

  return {
    drawCalls: layers.reduce((sum, l) => sum + l.drawCalls, 0),
    shadowDrawCalls: layers.reduce((sum, l) => sum + l.shadowDrawCalls, 0),
    triangles: layers.reduce((sum, l) => sum + l.triangles, 0),
    layers,
    state: s,
  }
}
