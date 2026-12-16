// Leitura de gamepad (layout "standard", o do Steam Deck/Xbox) para
// navegação de menus. Lógica pura e testável; o hook que faz polling e
// mexe no foco do DOM fica em useGamepadNavigation.ts.

import { find, push, map, fromEntries, some } from "../game/rows"

export interface GamepadInput {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  /** Botão A (0) — confirmar. */
  confirm: boolean
  /** Botão B (1) — voltar, mesmo papel do Esc. */
  back: boolean
  /** Start/Menu (9) — pausar/retomar. */
  start: boolean
  /** Painéis do gameplay (ordens/códice/planta/obra/vista). */
  orders: boolean
  codex: boolean
  plan: boolean
  work: boolean
  view: boolean
  /** LB/RB — categoria anterior/próxima do painel aberto. */
  prevCategory: boolean
  nextCategory: boolean
}

export const NO_INPUT: GamepadInput = {
  up: false,
  down: false,
  left: false,
  right: false,
  confirm: false,
  back: false,
  start: false,
  orders: false,
  codex: false,
  plan: false,
  work: false,
  view: false,
  prevCategory: false,
  nextCategory: false,
}

/** Subconjunto estrutural de Gamepad (testável sem navegador). */
export interface GamepadLike {
  buttons: ReadonlyArray<{ pressed: boolean }>
  axes: ReadonlyArray<number>
}

export const AXIS_DEADZONE = 0.5

// Voltar/pausar aceitam os dois conjuntos (Gameplay Cancel/Pause
// e Menu MenuBack/MenuPause): lista dispara em qualquer botão
// ligado; null de um conjunto não desliga o outro.
function pressed(
  pad: GamepadLike,
  index: number | readonly (number | null)[] | null,
): boolean {
  return typeof index === "number"
    ? !!pad.buttons[index]?.pressed
    : !!index && some(index, i => pressed(pad, i))
}

/**
 * Controle vigente, mesma régua da cena (player-input): o standard
 * vence periférico sem esse mapping conectado antes dele (volante,
 * manche) — menu e captura de binding liam o primeiro conectado e o
 * controle de verdade ficava ignorado. Sem standard, o primeiro.
 */
export function pickGamepad<
  T extends { connected: boolean; mapping: string } | null | undefined,
>(pads: readonly T[]): T | undefined {
  return find(pads, pad => pad?.connected && pad.mapping === "standard")
    ?? find(pads, pad => pad?.connected)
}

/** Botões remapeáveis (null = desvinculado): confirmar/voltar/
 * pausar, direções do menu e os painéis do gameplay. Direção
 * ausente (undefined) cai no d-pad padrão; null nunca volta. */
export interface GamepadButtons {
  confirm: number | null
  back: number | readonly (number | null)[] | null
  start: number | readonly (number | null)[] | null
  up?: number | null
  down?: number | null
  left?: number | null
  right?: number | null
  orders?: number | null
  codex?: number | null
  plan?: number | null
  work?: number | null
  view?: number | null
  prevCategory?: number | null
  nextCategory?: number | null
}

export const DEFAULT_GAMEPAD_BUTTONS: GamepadButtons = {
  confirm: 0,
  back: 1,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
  orders: 12,
  codex: 13,
  plan: 8,
  work: 2,
  view: 3,
  prevCategory: 4,
  nextCategory: 5,
}

/**
 * Direção nos botões efetivos de MenuUp/Down/Left/Right (padrão
 * d-pad 12–15) ou analógico esquerdo (axes 0/1, não remapeável);
 * confirmar/voltar/pausar idem (padrão A/B/Start).
 * Analógico direito não navega menu.
 */
export function readGamepad(
  pad: GamepadLike | null | undefined,
  buttons: GamepadButtons = DEFAULT_GAMEPAD_BUTTONS,
): GamepadInput {
  if (!pad) return NO_INPUT
  const [axisX = 0, axisY = 0] = pad.axes
  // Ausente cai no padrão; null (desvinculado) não é undefined e fica.
  const dir = (fallback: number, button: number | null = fallback) =>
    pressed(pad, button)
  return {
    up: dir(12, buttons.up) || axisY < -AXIS_DEADZONE,
    down: dir(13, buttons.down) || axisY > AXIS_DEADZONE,
    left: dir(14, buttons.left) || axisX < -AXIS_DEADZONE,
    right: dir(15, buttons.right) || axisX > AXIS_DEADZONE,
    confirm: pressed(pad, buttons.confirm),
    back: pressed(pad, buttons.back),
    start: pressed(pad, buttons.start),
    ...fromEntries(map(PANEL_ACTIONS, name =>
      [name, pressed(pad, buttons[name] ?? null)])) as Record<
      typeof PANEL_ACTIONS[number], boolean>,
  }
}

export type GamepadAction = "up" | "down" | "left" | "right" | "confirm" | "back" | "start" | typeof PANEL_ACTIONS[number]

const PANEL_ACTIONS = ["orders", "codex", "plan", "work", "view", "prevCategory", "nextCategory"] as const
const DIRECTIONS: GamepadAction[] = ["up", "down", "left", "right"]
const BUTTONS: GamepadAction[] = ["confirm", "back", "start", ...PANEL_ACTIONS]

export const REPEAT_DELAY_MS = 420
export const REPEAT_INTERVAL_MS = 150

/**
 * Converte estado contínuo em ações: botões só na borda de subida;
 * direções repetem ao segurar (delay inicial maior, depois intervalo),
 * como num menu de console. Uma direção por vez: a mais recente vence
 * quando duas estão seguradas (trocar de direção dispara na hora).
 */
export class GamepadRepeater {
  private prev: GamepadInput = NO_INPUT
  private heldDirection: GamepadAction | null = null
  private nextRepeatAt = 0

  update(input: GamepadInput, now: number): GamepadAction[] {
    const actions: GamepadAction[] = []
    for (const button of BUTTONS) {
      if (input[button] && !this.prev[button]) push(actions, button)
    }
    const direction = find(DIRECTIONS, dir => input[dir] && !this.prev[dir])
      ?? (this.heldDirection && input[this.heldDirection] ? this.heldDirection : null)
      ?? find(DIRECTIONS, dir => input[dir])
      ?? null
    if (direction !== this.heldDirection) {
      this.heldDirection = direction
      if (direction) {
        push(actions, direction)
        this.nextRepeatAt = now + REPEAT_DELAY_MS
      }
    } else if (direction && now >= this.nextRepeatAt) {
      push(actions, direction)
      this.nextRepeatAt = now + REPEAT_INTERVAL_MS
    }
    this.prev = { ...input }
    return actions
  }

  reset(): void {
    this.prev = NO_INPUT
    this.heldDirection = null
    this.nextRepeatAt = 0
  }
}
