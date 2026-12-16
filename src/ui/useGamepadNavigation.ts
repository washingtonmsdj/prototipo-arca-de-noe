// Navegação por gamepad nos menus/HUD (Steam Deck): polling via rAF,
// foco real do DOM (o mesmo do teclado) e A/B/Start. Não interfere em
// teclado/mouse: só move o foco quando o gamepad é usado, e o clique do
// A é o click normal do botão focado.
import { useEffect, useRef } from "react"
import {
  GamepadRepeater,
  pickGamepad,
  readGamepad,
  type GamepadAction,
  type GamepadButtons,
} from "./gamepad"
import { isInputCaptureActive } from "./inputSettings"
import { clamp } from "./record"
import { num, min, max0, nowMs, len, has, map, join, split, filter, idx } from "../game/rows"

export interface GamepadNavigationOptions {
  /** Desligado no loading (exceto erro, p/ o retry); ligado no resto. */
  enabled: boolean
  /** B — mesmo papel do Esc (fechar config, pausar, retomar). */
  onBack: () => void
  /** Start — pausar/retomar. */
  onStart: () => void
  /**
   * A durante o gameplay sem botão focado (ex.: interagir com a
   * porta é da cena). Botão focado de propósito (d-pad no HUD/toast,
   * autoFocus do fim de arco/derrota) clica antes — senão o A não
   * escolhia nada nessas telas, que nascem jogando sem painel.
   */
  onConfirmInGame?: (() => void) | false
  /** Botões efetivos de confirmar/voltar/pausar (padrão A/B/Start). */
  buttons?: GamepadButtons
  /**
   * Painel do gameplay jogando: devolve true se abriu ou fechou
   * o próprio painel (atalho alterna). Ordens no d-pad ↑ é o
   * mesmo botão da
   * navegação — aberto o painel, a direção do mesmo aperto não
   * move o foco junto; recusado (ordens indisponível), a direção
   * navega como antes.
   */
  onPanel?: ((panel: "orders" | "codex" | "plan" | "work" | "view") => boolean) | false
}

/**
 * Escopos focáveis por gamepad. O loading entra porque o erro de
 * carregamento mostra "tentar de novo" antes de `loading.done` — sem
 * ele, quem joga só no controle/Deck não alcançava o botão.
 */
// Sem escopo voyage-hud: o HUD da viagem só renderiza dentro do
// painel (game-overlay), que já cobre botão/select dele.
export const FOCUSABLE_SELECTOR = join(
  map(
    split(
      "game-loading button|game-title button|game-title a[href]|game-title input|game-overlay button|game-overlay select|game-overlay input|game-overlay .plan-cell|game-overlay .achievements-list|game-overlay .credits-scroll|game-overlay .codex-detail|game-overlay .work-scroll|game-overlay .plan-scroll|game-hud button|codex-toast button|controller-warning button",
      "|",
    ),
    scope => `.${scope}:not(:disabled)`,
  ),
  ", ",
)

function focusables(): HTMLElement[] {
  // getClientRects, não offsetParent: rect SVG da planta não tem
  // offsetParent e cairia fora da navegação mesmo focável.
  return filter(
    [...document.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)],
    element => !!len(element.getClientRects()) || element === document.activeElement,
  )
}

/** Ajusta range/select focado com esquerda/direita, avisando o React. */
function adjustFocused(element: HTMLElement, delta: 1 | -1): boolean {
  if (element instanceof HTMLInputElement && element.type === "range") {
    const next = clamp(
      num(element.value) + delta * (num(element.step) || 0.05),
      num(element.min || 0),
      num(element.max || 1),
    )
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
      ?.set?.call(element, `${next}`)
    for (const type of ["input", "change"]) {
      element.dispatchEvent(new Event(type, { bubbles: true }))
    }
    return true
  }
  if (element instanceof HTMLSelectElement) {
    const next = min(
      len(element.options) - 1,
      max0( element.selectedIndex + delta),
    )
    if (next !== element.selectedIndex) {
      element.selectedIndex = next
      element.dispatchEvent(new Event("change", { bubbles: true }))
    }
    return true
  }
  return false
}

/**
 * Região rolável focada (conquistas/créditos/detalhe): cima/baixo rolam
 * nela e só saem na borda; esquerda/direita já saem direto pelo
 * moveFocus do ramo vizinho.
 */
function scrollFocused(element: HTMLElement | null, delta: 1 | -1): boolean {
  if (!element || element.scrollHeight <= element.clientHeight) return false
  const before = element.scrollTop
  element.scrollTop = clamp(
    before + delta * 80, 0, element.scrollHeight - element.clientHeight,
  )
  return element.scrollTop !== before
}

/**
 * Prev/NextCategory: cicla o grupo de categoria do painel aberto
 * (filtro do códice/diário, pavimento da planta — `.category-cycle`
 * com aria-pressed). Sem grupo na tela, nada acontece. O foco vai
 * p/ a categoria nova: quem usa controle/leitor ouve onde caiu.
 */
export function cycleCategory(action: string): void {
  const delta = action === "prevCategory" ? -1 : 1
  const group = document.querySelector(".game-overlay .category-cycle")
  if (!group) return
  const items = [...group.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")]
  const count = len(items)
  if (!count) return
  const current = items.findIndex(item => item.getAttribute("aria-pressed") === "true")
  const next = items[(max0(current) + delta + count) % count]
  next.click()
  next.focus({ preventScroll: true })
}

/**
 * Direção do menu (gamepad e setas do teclado, mesma régua):
 * cima/baixo rolam a região focada e só saem na borda;
 * esquerda/direita ajustam range/select focado; senão o foco
 * anda na lista focável, circulando.
 */
export function navigateMenu(action: string): void {
  const focused = document.activeElement as HTMLElement | null
  // up/left voltam, down/right avançam (primeira letra decide).
  const delta: 1 | -1 = "ul".includes(action[0]) ? -1 : 1
  if ("ud".includes(action[0])) {
    if (!scrollFocused(focused, delta)) moveFocus(delta)
  } else if (!focused || !adjustFocused(focused, delta)) moveFocus(delta)
}

function moveFocus(delta: 1 | -1): void {
  const items = focusables()
  const count = len(items)
  if (!count) return
  const current = idx(items, document.activeElement as HTMLElement)
  items[
    current < 0
      ? delta > 0 ? 0 : count - 1
      : (current + delta + count) % count
  ].focus()
}

/**
 * Confirmar (A do gamepad e MenuConfirm do teclado, mesma
 * régua): botão/link focado clica primeiro, mesmo jogando (fim
 * de arco/derrota, HUD/toast pelo d-pad); input de texto/
 * select só foca (teclado virtual do Deck). Sem alvo, o
 * confirmar é do gameplay (Interact da cena, sem duplicar)
 * ou, em menu, entra no primeiro focável.
 */
export function confirmMenu(onConfirmInGame?: (() => void) | false): void {
  const focused = document.activeElement as HTMLElement | null
  const target = has(focusables(), focused as HTMLElement) ? focused : null
  if (target && !has(["INPUT", "SELECT"], target.tagName)) target.click()
  else if (onConfirmInGame) onConfirmInGame()
  else if (!target) moveFocus(1)
}

export function useGamepadNavigation(options: GamepadNavigationOptions): void {
  const optionsRef = useRef(options)
  optionsRef.current = options

  useEffect(() => {
    if (!options.enabled || typeof navigator === "undefined" || !navigator.getGamepads) {
      return
    }
    const repeater = new GamepadRepeater()
    let frame = 0
    let suppressDirection = false
    const handle = (action: GamepadAction) => {
      // Capturando binding: o botão apertado é o remapeamento, não comando.
      if (isInputCaptureActive()) return
      const { onBack, onStart, onConfirmInGame, onPanel } = optionsRef.current
      switch (action) {
        case "orders":
        case "codex":
        case "plan":
        case "work":
        case "view":
          suppressDirection = !!onPanel && onPanel(action)
          break
        case "prevCategory":
        case "nextCategory":
          cycleCategory(action)
          break
        case "up":
        case "down":
        case "left":
        case "right":
          // Direção do mesmo aperto que abriu o painel não move
          // o foco junto (ordens no d-pad ↑; remapeado, qualquer
          // direção pode ser o mesmo botão do painel).
          if (suppressDirection) { suppressDirection = false; break }
          navigateMenu(action)
          break
        case "confirm":
          confirmMenu(onConfirmInGame)
          break
        case "back":
          onBack()
          break
        case "start":
          onStart()
          break
      }
    }
    const poll = () => {
      const input = readGamepad(
        pickGamepad(navigator.getGamepads()),
        optionsRef.current.buttons,
      )
      repeater.update(input, nowMs()).forEach(handle)
      // Supressão vale só p/ a direção do mesmo aperto (d-pad):
      // botão sem direção (View) não pode comer a próxima.
      suppressDirection = false
      frame = requestAnimationFrame(poll)
    }
    frame = requestAnimationFrame(poll)
    return () => cancelAnimationFrame(frame)
  }, [options.enabled])
}
