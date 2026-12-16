import { createContext, useContext } from "react"

/**
 * Teto de DPR escolhido pela UI (Agente 1): quem monta o Canvas
 * declara `dpr` (número ou faixa [mín, máx]); a cena precisa desse
 * teto para o degrau adaptativo capar a resolução sem nunca passar
 * do que o jogador escolheu — e sem restaurar um teto velho quando
 * o jogador troca a qualidade com o adaptativo rebaixado.
 *
 * Antes a cena capturava `viewport.dpr` enquanto o degrau estava em
 * "alta" e restaurava esse valor ao recuperar FPS: trocar a
 * qualidade na UI nesse meio-tempo era sobrescrito pelo teto velho.
 * Pior: o `configure` do R3F roda a cada render do Canvas e reseta
 * o DPR para o teto da UI sempre que ele difere — ou seja, qualquer
 * re-render da página desfazia o cap adaptativo. O Canvas próprio
 * (scene-canvas) agora só passa `dpr` ao configure quando a prop
 * muda e publica o teto vigente neste contexto.
 */
export const CanvasDprCeilingContext = createContext<number | null>(null)

/** Teto vigente do Canvas, ou null fora do Canvas próprio. */
export function useCanvasDprCeiling(): number | null {
  return useContext(CanvasDprCeilingContext)
}

export type CanvasDprProp = number | [number, number] | undefined

function saneDpr(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 1
}

/**
 * DPR efetivo que o R3F aplicaria para a prop: número passa saneado;
 * faixa prende o DPR do aparelho entre mín e máx (mesma regra do
 * calculateDpr do R3F); sem prop, o DPR do aparelho.
 */
export function canvasDprCeiling(
  dpr: CanvasDprProp,
  deviceDpr: number,
): number {
  const device = saneDpr(deviceDpr)
  if (dpr === undefined) return device
  if (typeof dpr === "number") return saneDpr(dpr)
  const min = saneDpr(Math.min(dpr[0], dpr[1]))
  const max = saneDpr(Math.max(dpr[0], dpr[1]))
  return Math.min(max, Math.max(min, device))
}

/** A prop `dpr` mudou de verdade (faixa nova com mesmos valores, não). */
export function canvasDprPropChanged(
  previous: CanvasDprProp,
  next: CanvasDprProp,
): boolean {
  if (previous === next) return false
  if (Array.isArray(previous) && Array.isArray(next)) {
    return previous[0] !== next[0] || previous[1] !== next[1]
  }
  return true
}

/**
 * O `dpr` precisa voltar ao configure do R3F (Agente 1): prop nova
 * OU DPR do aparelho novo. Arrastar a janela p/ um monitor de outra
 * escala (ou dar zoom no navegador) não muda o tamanho CSS do
 * container, então o ResizeObserver não dispara e, sem isto, o
 * buffer seguia na resolução do monitor anterior — borrado num
 * monitor retina ou pesado à toa num monitor 1×. Reaplicar devolve
 * o teto da UI uma vez; o degrau adaptativo volta a capar na
 * amostra seguinte se o FPS não sustentar.
 */
export function canvasDprNeedsReapply(
  previousProp: CanvasDprProp,
  nextProp: CanvasDprProp,
  previousDeviceDpr: number,
  nextDeviceDpr: number,
): boolean {
  return canvasDprPropChanged(previousProp, nextProp)
    || saneDpr(previousDeviceDpr) !== saneDpr(nextDeviceDpr)
}
