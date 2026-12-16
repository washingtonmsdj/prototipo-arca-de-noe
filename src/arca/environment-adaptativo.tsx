import { useEffect } from "react"
import type { EnvironmentQuality } from "./environment-config"
import {
  ArcaAmbienteUnificado,
  type ArcaAmbienteUnificadoProps,
} from "./environment-unificado"
import {
  useAdaptiveEnvironmentQuality,
  type UseAdaptiveEnvironmentQualityOptions,
} from "./environment-adaptativo-hook"

export {
  useAdaptiveEnvironmentQuality,
  type UseAdaptiveEnvironmentQualityOptions,
} from "./environment-adaptativo-hook"

export interface ArcaAmbienteAdaptativoProps
  extends Omit<ArcaAmbienteUnificadoProps, "quality">,
    UseAdaptiveEnvironmentQualityOptions {
  /** Qualidade escolhida = teto do adaptativo. Padrão "alta". */
  quality?: EnvironmentQuality
  /**
   * Avisa a integração a cada troca de degrau (e na montagem), para
   * as camadas base da cena — fora do ambiente unificado — descerem
   * junto sob FPS baixo sustentado, em vez de ficarem em "alta"
   * enquanto só a decoração alivia. Sem callback, nada muda.
   */
  onQualityChange?: (quality: EnvironmentQuality) => void
}

/**
 * Rodada 23 — ambiente unificado com qualidade adaptativa por FPS
 * declarado. Integrado na ArcaScene pelo Agente 1 (modo construção,
 * teto alta, FPS amostrado do loop de render a ~2 Hz).
 *
 * Padrão neutro travado: sem `adaptiveEnabled`, renderiza exatamente
 * o `<ArcaAmbienteUnificado />` da rodada 22 na qualidade pedida —
 * e sem `intensity`, continua não montando nada. Ligado, desce
 * degraus de qualidade (e, no fundo, alivia camadas decorativas)
 * quando o FPS declarado fica abaixo do alvo, e só volta a subir
 * com folga sustentada. Nunca passa do teto escolhido.
 */
export function ArcaAmbienteAdaptativo({
  quality = "alta",
  adaptiveEnabled = false,
  targetFps,
  declaredFps,
  declaredFpsSampleId,
  sampleSeconds,
  paused = false,
  layersOff,
  onQualityChange,
  ...options
}: ArcaAmbienteAdaptativoProps) {
  const decision = useAdaptiveEnvironmentQuality({
    adaptiveEnabled,
    ceiling: quality,
    targetFps,
    declaredFps,
    declaredFpsSampleId,
    sampleSeconds,
    paused,
  })
  useEffect(() => {
    onQualityChange?.(decision.quality)
  }, [decision.quality, onQualityChange])
  const mergedLayersOff =
    decision.shedLayers.length === 0
      ? layersOff
      : [...new Set([...(layersOff ?? []), ...decision.shedLayers])]
  return (
    <ArcaAmbienteUnificado
      {...options}
      quality={decision.quality}
      paused={paused}
      layersOff={mergedLayersOff}
    />
  )
}
