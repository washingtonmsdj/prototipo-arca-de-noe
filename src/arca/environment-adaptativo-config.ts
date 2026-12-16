import type { EnvironmentQuality } from "./environment-config"
import {
  unifiedEnvironmentBudget,
  type EnvironmentLayerId,
  type UnifiedEnvironmentBudget,
  type UnifiedEnvironmentOptions,
} from "./environment-unificado-config"

/**
 * Rodada 23 — qualidade adaptativa do ambiente por FPS declarado.
 *
 * O ambiente unificado (rodada 22) recebe uma qualidade fixa
 * (baixa/média/alta) escolhida por quem integra. Esta rodada NÃO mede
 * FPS por conta própria nem lê relógio: quem integra DECLARA o FPS
 * observado (ex.: média de 0,5 s do loop de render) e o controlador
 * puro decide, com histerese temporal, se desce um degrau de
 * qualidade para recuperar fluidez — e só volta a subir depois de
 * folga sustentada, para não oscilar a cada oscilação do medidor.
 *
 * Degraus (nunca acima do teto que o jogador/integração escolheu):
 * - nível 0: qualidade do teto, todas as camadas do estado;
 * - nível 1: um degrau abaixo (alta→média, média→baixa);
 * - nível 2: baixa (só existe se o teto é alta);
 * - último nível: baixa + alívio das camadas decorativas exteriores
 *   sem luz (vida, luz, entardecer, trilhas) — conteúdo do estado
 *   (canteiro, mercado, interior, pouso, dispersão…) nunca é cortado
 *   por FPS; quem corta conteúdo é decisão de desenho, não do medidor.
 *
 * Padrão neutro travado: `enabled = false` (o padrão) = decisão
 * identidade — qualidade do teto, nenhum alívio, orçamento idêntico
 * ao do ambiente unificado sem adaptativo. Amostra inválida
 * (FPS ≤ 0, NaN, infinito — pausa, aba oculta, medidor ainda sem
 * leitura) não muda nada: ausência de FPS não é FPS baixo.
 */

export interface AdaptiveQualityOptions {
  /** Liga o adaptativo. Padrão false = neutro exato. */
  enabled?: boolean
  /** Qualidade máxima permitida. Padrão "alta". */
  ceiling?: EnvironmentQuality
  /** FPS alvo declarado pela integração. Padrão 60. */
  targetFps?: number
}

export interface AdaptiveQualityState {
  enabled: boolean
  ceiling: EnvironmentQuality
  targetFps: number
  /** Degrau atual: 0 = teto; último = baixa + alívio decorativo. */
  level: number
  maxLevel: number
  /** FPS suavizado (EMA) das amostras declaradas; null sem amostra. */
  smoothedFps: number | null
  belowSeconds: number
  aboveSeconds: number
  cooldownSeconds: number
  /** Quantas trocas de degrau já aconteceram (diagnóstico/teste). */
  changes: number
}

export interface AdaptiveQualityDecision {
  enabled: boolean
  quality: EnvironmentQuality
  level: number
  maxLevel: number
  /** Camadas decorativas desligadas pelo alívio (vazio fora do fundo). */
  shedLayers: EnvironmentLayerId[]
  smoothedFps: number | null
  targetFps: number
  /** smoothedFps / targetFps; null sem amostra. */
  ratio: number | null
}

/**
 * Camadas que o alívio pode desligar: só decoração sem luz, nunca
 * conteúdo. Vigília fica fora de propósito: ela carrega a luz
 * pontual da lamparina, e desmontá-la no fundo do adaptativo
 * mudava a contagem de luzes e recompilava todo material standard
 * justamente com o FPS baixo — e de novo ao recuperar o degrau
 * (mesma régua da luz sempre montada dentro da camada e das luzes
 * de pavimento do interior). Base/interior idem: têm luz.
 */
export const ADAPTIVE_SHED_LAYERS: EnvironmentLayerId[] = [
  "vida",
  "luz",
  "entardecer",
  "trilhas",
]

const QUALITY_ORDER: EnvironmentQuality[] = ["baixa", "media", "alta"]

/** Segundos abaixo do limiar para descer um degrau. */
export const ADAPTIVE_DOWNGRADE_SECONDS = 2
/** Segundos de queda severa (< 55% do alvo) para descer. */
export const ADAPTIVE_SEVERE_SECONDS = 0.75
/** Segundos de folga sustentada para subir um degrau. */
export const ADAPTIVE_UPGRADE_SECONDS = 10
/** Pausa mínima entre trocas de degrau. */
export const ADAPTIVE_COOLDOWN_SECONDS = 4
/** Constante de tempo da suavização do FPS declarado. */
export const ADAPTIVE_EMA_TAU_SECONDS = 1.25

function maxLevelFor(ceiling: EnvironmentQuality): number {
  // alta: alta → média → baixa → baixa+alívio (3)
  // média: média → baixa → baixa+alívio (2)
  // baixa: baixa → baixa+alívio (1)
  return QUALITY_ORDER.indexOf(ceiling) + 1
}

function qualityForLevel(
  ceiling: EnvironmentQuality,
  level: number,
): EnvironmentQuality {
  const ceilingIndex = QUALITY_ORDER.indexOf(ceiling)
  const index = Math.max(0, ceilingIndex - Math.min(level, ceilingIndex))
  return QUALITY_ORDER[index]
}

function saneTargetFps(targetFps: number | undefined): number {
  if (targetFps === undefined || !Number.isFinite(targetFps) || targetFps <= 0) {
    return 60
  }
  return Math.min(240, Math.max(15, targetFps))
}

export function createAdaptiveQualityState(
  options: AdaptiveQualityOptions = {},
): AdaptiveQualityState {
  const ceiling = options.ceiling ?? "alta"
  return {
    enabled: options.enabled ?? false,
    ceiling,
    targetFps: saneTargetFps(options.targetFps),
    level: 0,
    maxLevel: maxLevelFor(ceiling),
    smoothedFps: null,
    belowSeconds: 0,
    aboveSeconds: 0,
    cooldownSeconds: 0,
    changes: 0,
  }
}

/**
 * Degrau que a razão FPS/alvo pediria sem histerese. Exportado para a
 * integração mostrar o porquê no painel dev; a troca real passa pela
 * histerese temporal de `stepAdaptiveQuality`.
 */
export function desiredAdaptiveLevel(
  ratio: number,
  ceiling: EnvironmentQuality,
): number {
  const desired = ratio >= 0.92 ? 0 : ratio >= 0.75 ? 1 : ratio >= 0.55 ? 2 : 3
  return Math.min(desired, maxLevelFor(ceiling))
}

/**
 * Avança o controlador com UMA amostra declarada. `sampleSeconds` é a
 * duração que a amostra representa (ex.: 0,5 para média de meio
 * segundo) — declarado junto, porque aqui não há relógio escondido.
 * Função pura: mesmo estado + mesma amostra = mesmo próximo estado.
 */
export function stepAdaptiveQuality(
  state: AdaptiveQualityState,
  declaredFps: number,
  sampleSeconds = 0.5,
): AdaptiveQualityState {
  if (!state.enabled) return state
  if (!Number.isFinite(declaredFps) || declaredFps <= 0) return state
  const dt = Number.isFinite(sampleSeconds)
    ? Math.min(2, Math.max(0, sampleSeconds))
    : 0
  if (dt <= 0) return state

  const fps = Math.min(declaredFps, state.targetFps * 2)
  const alpha = 1 - Math.exp(-dt / ADAPTIVE_EMA_TAU_SECONDS)
  const smoothedFps =
    state.smoothedFps === null
      ? fps
      : state.smoothedFps + (fps - state.smoothedFps) * alpha
  const ratio = smoothedFps / state.targetFps
  const desired = desiredAdaptiveLevel(ratio, state.ceiling)
  const cooldownSeconds = Math.max(0, state.cooldownSeconds - dt)

  let { level, belowSeconds, aboveSeconds, changes } = state
  if (desired > level) {
    aboveSeconds = 0
    belowSeconds += dt
    const needed =
      ratio < 0.55 ? ADAPTIVE_SEVERE_SECONDS : ADAPTIVE_DOWNGRADE_SECONDS
    if (belowSeconds >= needed && cooldownSeconds <= 0) {
      level += 1
      changes += 1
      belowSeconds = 0
      return {
        ...state,
        level,
        smoothedFps,
        belowSeconds,
        aboveSeconds,
        cooldownSeconds: ADAPTIVE_COOLDOWN_SECONDS,
        changes,
      }
    }
  } else if (desired < level && ratio >= 0.98) {
    belowSeconds = 0
    aboveSeconds += dt
    if (aboveSeconds >= ADAPTIVE_UPGRADE_SECONDS && cooldownSeconds <= 0) {
      level -= 1
      changes += 1
      aboveSeconds = 0
      return {
        ...state,
        level,
        smoothedFps,
        belowSeconds,
        aboveSeconds,
        cooldownSeconds: ADAPTIVE_COOLDOWN_SECONDS,
        changes,
      }
    }
  } else {
    belowSeconds = 0
    aboveSeconds = 0
  }
  return {
    ...state,
    level,
    smoothedFps,
    belowSeconds,
    aboveSeconds,
    cooldownSeconds,
    changes,
  }
}

export function adaptiveQualityDecision(
  state: AdaptiveQualityState,
): AdaptiveQualityDecision {
  const atBottom = state.enabled && state.level >= state.maxLevel
  return {
    enabled: state.enabled,
    quality: qualityForLevel(state.ceiling, state.enabled ? state.level : 0),
    level: state.enabled ? state.level : 0,
    maxLevel: state.maxLevel,
    shedLayers: atBottom ? [...ADAPTIVE_SHED_LAYERS] : [],
    smoothedFps: state.smoothedFps,
    targetFps: state.targetFps,
    ratio:
      state.smoothedFps === null ? null : state.smoothedFps / state.targetFps,
  }
}

export interface AdaptiveEnvironmentBudget {
  decision: AdaptiveQualityDecision
  /** Orçamento com a qualidade/alívio decididos. */
  budget: UnifiedEnvironmentBudget
  /** Orçamento no teto, sem alívio — a referência do que se economiza. */
  baseline: UnifiedEnvironmentBudget
}

/**
 * Orçamento medido do adaptativo: soma das camadas do ambiente
 * unificado já com a qualidade decidida e o alívio aplicado sobre os
 * `layersOff` de quem integra (união, nunca re-liga o que ele cortou).
 * Desligado, `budget` é idêntico a `baseline` — neutro exato.
 */
export function adaptiveEnvironmentBudget(
  state: AdaptiveQualityState,
  options: UnifiedEnvironmentOptions = {},
  seed?: number,
): AdaptiveEnvironmentBudget {
  const decision = adaptiveQualityDecision(state)
  const baseline = unifiedEnvironmentBudget(state.ceiling, options, seed)
  if (!decision.enabled || decision.level === 0) {
    return { decision, budget: baseline, baseline }
  }
  const layersOff = [
    ...new Set([...(options.layersOff ?? []), ...decision.shedLayers]),
  ]
  const budget = unifiedEnvironmentBudget(
    decision.quality,
    { ...options, layersOff },
    seed,
  )
  return { decision, budget, baseline }
}
