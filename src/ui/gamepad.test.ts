import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  GamepadRepeater,
  NO_INPUT,
  pickGamepad,
  REPEAT_DELAY_MS,
  REPEAT_INTERVAL_MS,
  readGamepad,
  type GamepadLike,
} from "./gamepad"
import { FOCUSABLE_SELECTOR } from "./useGamepadNavigation"

function pad(pressedIndexes: number[] = [], axes: number[] = [0, 0]): GamepadLike {
  const buttons = Array.from({ length: 17 }, (_, index) => ({
    pressed: pressedIndexes.includes(index),
  }))
  return { buttons, axes }
}

describe("readGamepad (layout standard / Steam Deck)", () => {
  it("mapeia A/B/Start e d-pad", () => {
    expect(readGamepad(pad([0]))).toMatchObject({ confirm: true, back: false })
    expect(readGamepad(pad([1]))).toMatchObject({ back: true })
    expect(readGamepad(pad([9]))).toMatchObject({ start: true })
    expect(readGamepad(pad([12]))).toMatchObject({ up: true })
    expect(readGamepad(pad([13]))).toMatchObject({ down: true })
    expect(readGamepad(pad([14]))).toMatchObject({ left: true })
    expect(readGamepad(pad([15]))).toMatchObject({ right: true })
  })

  it("confirmar/voltar/pausar seguem os botões efetivos", () => {
    const buttons = { confirm: 2, back: 3, start: null }
    expect(readGamepad(pad([2]), buttons)).toMatchObject({ confirm: true })
    expect(readGamepad(pad([3]), buttons)).toMatchObject({ back: true })
    // Padrões antigos não disparam mais; desvinculado nunca dispara.
    expect(readGamepad(pad([0, 1, 9]), buttons)).toEqual(NO_INPUT)
    // Voltar/pausar têm dois conjuntos (Gameplay Cancel/Pause e
    // Menu MenuBack/MenuPause): qualquer botão ligado dispara,
    // desvinculado de um conjunto não desliga o outro.
    const both = { confirm: 0, back: [3, 4], start: [null, 8] }
    expect(readGamepad(pad([3]), both)).toMatchObject({ back: true })
    expect(readGamepad(pad([4]), both)).toMatchObject({ back: true })
    expect(readGamepad(pad([8]), both)).toMatchObject({ start: true })
    expect(readGamepad(pad([1, 9]), both)).toMatchObject({
      back: false, start: false,
    })
  })

  it("painéis do gameplay seguem os botões efetivos, só na borda", () => {
    // Padrões do contrato: ordens d-pad ↑, códice d-pad ↓, planta View.
    expect(readGamepad(pad([12]))).toMatchObject({ orders: true, up: true })
    expect(readGamepad(pad([13]))).toMatchObject({ codex: true, down: true })
    expect(readGamepad(pad([8]))).toMatchObject({ plan: true })
    // Build X abre a obra; ToggleView Y alterna a planta.
    expect(readGamepad(pad([2]))).toMatchObject({ work: true })
    expect(readGamepad(pad([3]))).toMatchObject({ view: true })
    // LB/RB ciclam a categoria do painel aberto, só na borda.
    expect(readGamepad(pad([4]))).toMatchObject({ prevCategory: true })
    expect(readGamepad(pad([5]))).toMatchObject({ nextCategory: true })
    const repeater2 = new GamepadRepeater()
    expect(repeater2.update(readGamepad(pad([5])), 0)).toEqual(["nextCategory"])
    expect(repeater2.update(readGamepad(pad([5])), REPEAT_DELAY_MS)).toEqual([])
    const buttons = {
      confirm: 0, back: 1, start: 9, orders: 14, codex: null, plan: 15,
    }
    expect(readGamepad(pad([14]), buttons)).toMatchObject({ orders: true })
    // Padrão antigo e desvinculado não disparam o painel.
    expect(readGamepad(pad([12, 13]), buttons)).toMatchObject({
      orders: false, codex: false, plan: false,
    })
    // Segurar não repete o painel (borda de subida, como A/B/Start):
    // a direção do mesmo botão é que repete p/ navegar o painel aberto.
    const repeater = new GamepadRepeater()
    const held = readGamepad(pad([12]))
    expect(repeater.update(held, 0)).toEqual(["orders", "up"])
    expect(repeater.update(held, REPEAT_DELAY_MS)).toEqual(["up"])
  })

  it("direções do menu seguem os botões efetivos, analógico fica", () => {
    // MenuUp/Down/Left/Right remapeadas: o d-pad fixo não navega
    // mais e desvinculado nunca volta ao padrão falso; o analógico
    // esquerdo (não remapeável) segue navegando.
    const buttons = {
      confirm: 0, back: 1, start: 9, up: 4, down: null, left: 6, right: 7,
    }
    expect(readGamepad(pad([4]), buttons)).toMatchObject({ up: true })
    expect(readGamepad(pad([6]), buttons)).toMatchObject({ left: true })
    expect(readGamepad(pad([12, 13, 14, 15]), buttons)).toMatchObject({
      up: false, down: false, left: false, right: false,
    })
    expect(readGamepad(pad([], [0, 0.9]), buttons).down).toBe(true)
  })

  it("analógico esquerdo navega com deadzone; sem gamepad é neutro", () => {
    expect(readGamepad(pad([], [0, -0.9])).up).toBe(true)
    expect(readGamepad(pad([], [0.9, 0])).right).toBe(true)
    expect(readGamepad(pad([], [0.2, -0.2]))).toEqual(NO_INPUT)
    expect(readGamepad(null)).toEqual(NO_INPUT)
    expect(readGamepad(undefined)).toEqual(NO_INPUT)
  })
})

describe("pickGamepad (menu/captura seguem a régua da cena)", () => {
  it("standard vence periférico conectado antes; sem standard, o primeiro", () => {
    const wheel = { connected: true, mapping: "" }
    const deck = { connected: true, mapping: "standard" }
    const gone = { connected: false, mapping: "standard" }
    // Volante/manche na frente não rouba menu nem captura de binding.
    expect(pickGamepad([wheel, deck])).toBe(deck)
    expect(pickGamepad([gone, wheel])).toBe(wheel)
    expect(pickGamepad([null, gone])).toBeUndefined()
    expect(pickGamepad([])).toBeUndefined()
  })
})

describe("GamepadRepeater", () => {
  it("botões só disparam na borda de subida", () => {
    const repeater = new GamepadRepeater()
    const confirm = { ...NO_INPUT, confirm: true }
    expect(repeater.update(confirm, 0)).toEqual(["confirm"])
    expect(repeater.update(confirm, 100)).toEqual([])
    expect(repeater.update(NO_INPUT, 200)).toEqual([])
    expect(repeater.update(confirm, 300)).toEqual(["confirm"])
  })

  it("direção segurada repete após o delay, no intervalo", () => {
    const repeater = new GamepadRepeater()
    const down = { ...NO_INPUT, down: true }
    expect(repeater.update(down, 0)).toEqual(["down"])
    expect(repeater.update(down, REPEAT_DELAY_MS - 1)).toEqual([])
    expect(repeater.update(down, REPEAT_DELAY_MS)).toEqual(["down"])
    expect(repeater.update(down, REPEAT_DELAY_MS + REPEAT_INTERVAL_MS - 1)).toEqual([])
    expect(repeater.update(down, REPEAT_DELAY_MS + REPEAT_INTERVAL_MS)).toEqual(["down"])
  })

  it("trocar de direção dispara na hora e soltar para a repetição", () => {
    const repeater = new GamepadRepeater()
    expect(repeater.update({ ...NO_INPUT, down: true }, 0)).toEqual(["down"])
    expect(repeater.update({ ...NO_INPUT, down: true, up: true }, 50)).toEqual(["up"])
    expect(repeater.update(NO_INPUT, 100)).toEqual([])
    expect(repeater.update(NO_INPUT, 10_000)).toEqual([])
  })
})

describe("FOCUSABLE_SELECTOR (navegação por gamepad)", () => {
  it("inclui o retry do loading e mantém os escopos de antes", () => {
    // Erro de carregamento mostra "tentar de novo" antes de
    // loading.done: sem o escopo, controle/Deck não alcançava.
    expect(FOCUSABLE_SELECTOR).toContain(".game-loading button:not(:disabled)")
    for (const scope of [
      ".game-title button:not(:disabled)",
      ".game-title a[href]:not(:disabled)",
      ".game-title input:not(:disabled)",
      ".game-overlay button:not(:disabled)",
      ".game-overlay select:not(:disabled)",
      ".game-overlay input:not(:disabled)",
      ".game-hud button:not(:disabled)",
      ".codex-toast button:not(:disabled)",
      // Dispensar o aviso de controle desconectado (ArcaPage): o
      // botão mora fora do HUD/painéis — sem o escopo, o d-pad não
      // alcançava e quem segue no controle não dispensava o aviso.
      ".controller-warning button:not(:disabled)",
    ]) {
      expect(FOCUSABLE_SELECTOR).toContain(scope)
    }
  })

  it("confirmar clica no botão focado mesmo jogando (Agente 3)", () => {
    // Jogando sem painel, a página passa onConfirmInGame (no-op p/
    // não duplicar o Interact da cena) e o confirmar chamava ele
    // antes de olhar o foco: fim de arco/derrota nascem exatamente
    // jogando sem painel, com botão focado (autoFocus), e o A não
    // escolhia modo livre/créditos/título; idem HUD/toast focados
    // pelo d-pad. Botão focado de propósito clica primeiro; sem
    // foco focável, o confirmar segue p/ o gameplay (Interact).
    const hook = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    // Confirmar único (gamepad e MenuConfirm do teclado).
    const confirm = hook.slice(
      hook.indexOf("export function confirmMenu"),
      hook.indexOf("export function useGamepadNavigation"),
    )
    expect(hook).toContain("confirmMenu(onConfirmInGame)")
    expect(confirm).toContain("target.click()")
    expect(confirm.indexOf("target.click()"))
      .toBeLessThan(confirm.indexOf("onConfirmInGame()"))
    expect(confirm).toContain("else if (!target) moveFocus(1)")
  })

  it("célula da planta é focável sem mouse (Agente 3)", () => {
    // A marca do recinto era rect SVG só com onClick: quem joga
    // só no controle/teclado passava pelas abas e pelo Voltar,
    // mas nunca selecionava uma célula p/ ver grupo/estado.
    expect(FOCUSABLE_SELECTOR).toContain(
      ".game-overlay .plan-cell:not(:disabled)",
    )
    const plan = readFileSync("src/ui/ArkPlanPanel.tsx", "utf8")
    expect(plan).toContain("tabIndex={0}")
    expect(plan).toContain('role="button"')
    // O SVG não pode ser role="img": os descendentes viram
    // presentacionais e o botão da célula some p/ leitor de tela.
    // GROUP é a constante "group" da casca (DOM renderizado igual).
    expect(plan).toContain("role={GROUP}")
    expect(plan).not.toContain('role="img"')
    expect(plan).toContain("aria-label={label}")
    // A seleção da célula era só classe visual: leitor de tela
    // não sabia qual recinto está selecionado.
    expect(plan).toContain("aria-pressed={selected}")
    // As abas de pavimento se anunciavam como tab sem tabpanel
    // nem navegação por setas: são botões de alternância, como
    // as categorias do códice (group + aria-pressed).
    expect(plan).not.toContain('role="tablist"')
    expect(plan).not.toContain('role="tab"')
    expect(plan).toContain("aria-pressed={deckId === tabDeck}")
    expect(plan).toContain("onKeyDown")
    // Rect SVG não tem offsetParent: filtrar por ele tirava a
    // célula da lista mesmo com o seletor certo.
    const hook = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(hook).toContain("getClientRects")
    expect(hook).not.toContain("element.offsetParent")
  })

  it("lista rolável de conquistas entra na navegação (Agente 3)", () => {
    // A lista ganhou tabIndex p/ o teclado rolar, mas ficou fora
    // do FOCUSABLE_SELECTOR: a armadilha de Tab da casca usa o
    // mesmo seletor e circulava só entre os botões (no painel de
    // conquistas, só o Voltar) — a lista nunca recebia foco por
    // Tab, e o d-pad também passava direto. No seletor, Tab e
    // d-pad alcançam; cima/baixo no controle rolam a lista e só
    // saem dela na borda (esquerda/direita saem direto).
    expect(FOCUSABLE_SELECTOR).toContain(
      ".game-overlay .achievements-list:not(:disabled)",
    )
    const hook = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(hook).toContain("scrollTop")
    expect(hook).toContain("scrollHeight")
  })

  it("aria-label em elemento genérico ganha papel (Agente 3)", () => {
    // aria-label em <p>/<span> sem papel é ignorado pelo leitor
    // de tela: a legenda das camadas do códice nunca era dita.
    const codex = readFileSync("src/ui/CodexPanel.tsx", "utf8")
    // GROUP/LEGEND são constantes da casca/painel (DOM igual).
    expect(codex).toContain('<p className={LEGEND} role={GROUP}')
    // A marca da conquista é decorativa: o estado já vai em texto
    // na mesma linha ("alcançada"/"a caminho") — role=img com o
    // mesmo estado anunciava duas vezes (panel-shell.test.ts).
    const achievements = readFileSync("src/ui/AchievementsPanel.tsx", "utf8")
    expect(achievements).not.toContain('role="img"')
  })
})
