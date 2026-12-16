// Guarda de pausa do Deck (bloqueador Deck, frente 6): perder o foco
// (overlay da Steam, alt-tab, minimizar) ou desconectar o último
// controle durante o gameplay pausa o jogo e avisa — nunca deixa a
// cena rodando sem ninguém no comando nem retoma sozinho ao voltar.
// Lógica pura e testável; os listeners ficam na ArcaPage.
import { SCREEN_PLAYING, type GameScreen } from "./GameShell"

export type PauseReason = "focus" | "controller"

/**
 * Perda de foco/visibilidade só pausa quem está jogando. No título ou
 * já pausado não muda nada — e voltar o foco nunca retoma sozinho:
 * quem retoma é o jogador, no menu de pausa.
 */
export function shouldPauseOnFocusLoss(screen: GameScreen): boolean {
  return screen === SCREEN_PLAYING
}

export interface ControllerPresence {
  /** Algum controle já foi visto conectado nesta sessão. */
  seenConnected: boolean
  /** Aviso de desconexão ativo (até reconectar ou o jogador dispensar). */
  warning: boolean
}

export const INITIAL_CONTROLLER_PRESENCE: ControllerPresence = {
  seenConnected: false,
  warning: false,
}

export function onControllerConnected(
  _presence: ControllerPresence,
): ControllerPresence {
  return { seenConnected: true, warning: false }
}

export interface ControllerDisconnectResult {
  presence: ControllerPresence
  /** Pausar agora (último controle caiu durante o gameplay). */
  pause: boolean
}

/**
 * Desconexão de um controle:
 * - restando outro conectado, nada acontece;
 * - sem controle já visto na sessão, é evento espúrio: sem aviso;
 * - caindo o último controle visto, avisa sempre e pausa se jogando.
 */
export function onControllerDisconnected(
  presence: ControllerPresence,
  remainingConnected: number,
  screen: GameScreen,
): ControllerDisconnectResult {
  if (remainingConnected > 0) {
    return { presence: { seenConnected: true, warning: false }, pause: false }
  }
  if (!presence.seenConnected) {
    return { presence, pause: false }
  }
  return {
    presence: { seenConnected: true, warning: true },
    pause: screen === SCREEN_PLAYING,
  }
}

/** Jogador dispensa o aviso (ex.: vai seguir no teclado/mouse). */
export function dismissControllerWarning(
  presence: ControllerPresence,
): ControllerPresence {
  return { ...presence, warning: false }
}
