import { useEffect, useRef, useState } from "react"
import type { EnvironmentQuality } from "./environment-config"
import {
  adaptiveQualityDecision,
  createAdaptiveQualityState,
  stepAdaptiveQuality,
  type AdaptiveQualityDecision,
  type AdaptiveQualityState,
} from "./environment-adaptativo-config"

/**
 * Hook do controlador adaptativo isolado das camadas (Agente 1):
 * a cena monta só isto no modo finalizado (degrau p/ qualidade base
 * e DPR) sem baixar o chunk das camadas opt-in, que só entra lazy
 * no modo construção. `environment-adaptativo.tsx` re-exporta daqui
 * e segue sendo o componente completo (controlador + camadas).
 */
export interface UseAdaptiveEnvironmentQualityOptions {
  /** Liga o adaptativo. Padrão false = qualidade do teto, neutro. */
  adaptiveEnabled?: boolean
  /** Teto de qualidade escolhido pelo jogador/integração. */
  ceiling?: EnvironmentQuality
  /** FPS alvo. Padrão 60. */
  targetFps?: number
  /**
   * FPS declarado pela integração (média da janela de amostragem).
   * Declarar em cadência baixa (~2 Hz), não por frame: o controlador
   * só re-renderiza quando o degrau troca. Ausente/inválido = sem
   * amostra, nada muda. `paused` também ignora amostras.
   */
  declaredFps?: number
  /**
   * Identidade da amostra: incremente a cada janela declarada. Sem
   * isto, FPS constante (ex.: 30,0 toda janela) não re-dispara o
   * efeito e a histerese temporal nunca acumula para trocar de
   * degrau. Ausente = comportamento anterior (só valor novo conta).
   */
  declaredFpsSampleId?: number
  /** Duração que cada amostra representa, em segundos. Padrão 0,5. */
  sampleSeconds?: number
  paused?: boolean
}

/**
 * Hook do adaptativo (rodada 23): alimenta o controlador puro com o
 * FPS declarado e expõe só a decisão. O estado interno vive em ref;
 * React só re-renderiza na troca de degrau ou de teto/alvo/liga.
 */
export function useAdaptiveEnvironmentQuality(
  options: UseAdaptiveEnvironmentQualityOptions,
): AdaptiveQualityDecision {
  const {
    adaptiveEnabled = false,
    ceiling = "alta",
    targetFps,
    declaredFps,
    declaredFpsSampleId,
    sampleSeconds = 0.5,
    paused = false,
  } = options
  const stateRef = useRef<AdaptiveQualityState | null>(null)
  const configKey = `${adaptiveEnabled}|${ceiling}|${targetFps ?? 60}`
  const configKeyRef = useRef(configKey)
  if (stateRef.current === null || configKeyRef.current !== configKey) {
    configKeyRef.current = configKey
    stateRef.current = createAdaptiveQualityState({
      enabled: adaptiveEnabled,
      ceiling,
      targetFps,
    })
  }
  const [decision, setDecision] = useState<AdaptiveQualityDecision>(() =>
    adaptiveQualityDecision(stateRef.current as AdaptiveQualityState),
  )

  useEffect(() => {
    const current = stateRef.current as AdaptiveQualityState
    const fresh = adaptiveQualityDecision(current)
    setDecision((prev) =>
      prev.enabled === fresh.enabled &&
      prev.quality === fresh.quality &&
      prev.level === fresh.level
        ? prev
        : fresh,
    )
  }, [configKey])

  useEffect(() => {
    if (!adaptiveEnabled || paused || declaredFps === undefined) return
    const before = stateRef.current as AdaptiveQualityState
    const after = stepAdaptiveQuality(before, declaredFps, sampleSeconds)
    stateRef.current = after
    if (after.level !== before.level) {
      setDecision(adaptiveQualityDecision(after))
    }
  }, [adaptiveEnabled, paused, declaredFps, declaredFpsSampleId,
    sampleSeconds, configKey])

  return decision
}

