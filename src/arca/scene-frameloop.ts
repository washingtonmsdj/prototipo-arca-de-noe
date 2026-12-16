/**
 * Frameloop da pausa (Agente 1): pausado (título, painel aberto,
 * fim de jogo) a cena já está congelada por desenho — ambiente,
 * jogador, porta e adaptativo todos retornam cedo com `paused` —
 * mas o R3F seguia renderizando o mesmo quadro a 60 fps atrás do
 * painel/título, gastando GPU e bateria do Deck à toa. Pausado o
 * loop vira `demand`: um quadro por invalidação (montagem/update
 * do reconciler, configure de tamanho/DPR/sombras e a própria
 * transição de pausa invalidam sozinhos); jogando volta a
 * `always`. Nenhum conteúdo some — o quadro pausado é o mesmo,
 * só não é redesenhado sem mudança.
 *
 * `setFrameloop` zera o relógio do R3F nas duas transições; a cena
 * não lê `clock.elapsedTime` (animações acumulam delta com teto,
 * ex. environmentFrameDelta) e o delta do primeiro quadro após a
 * pausa nasce do relógio reiniciado, sem salto.
 */
export type SceneFrameloop = "always" | "demand"

export function sceneFrameloop(paused: boolean): SceneFrameloop {
  return paused ? "demand" : "always"
}

/**
 * Só aplicar quando muda: `setFrameloop` reinicia o relógio mesmo
 * com o mesmo valor, e reaplicar a cada render da página zeraria
 * o delta de quem acumula tempo de quadro.
 */
export function frameloopNeedsApply(
  current: string,
  paused: boolean,
): boolean {
  return current !== sceneFrameloop(paused)
}
