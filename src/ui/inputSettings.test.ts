import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  actionLabel,
  applyCameraSettings,
  applyInputBinding,
  backPauseKeyboardAction,
  bindingReasonLabel,
  categoryGamepadButtons,
  categoryKeyboardAction,
  gameplayPanelGamepadButtons,
  gameplayPanelKeyboardAction,
  inputSetLabel,
  hudControlLabels,
  interactPromptLabel,
  isInputCaptureActive,
  loadInputSettings,
  menuDirectionGamepadButtons,
  menuConfirmKeyboardAction,
  menuDirectionKeyboardAction,
  menuGamepadButtons,
  parseInputSettingsView,
  resetInputBindings,
  setInputCaptureActive,
  titleGamepadHint,
  type InputDesktopBridge,
} from "./inputSettings"

const VIEW = {
  settings: {
    camera: {
      mouseSensitivity: 1.2,
      gamepadSensitivity: 0.8,
      invertMouseY: true,
      invertGamepadY: false,
      deadzone: 0.2,
    },
    bindings: {},
  },
  effective: {
    Gameplay: {
      Interact: {
        keyboard: "KeyE",
        keyboardLabel: "E",
        gamepadButton: 0,
        gamepadLabel: { deck: "A", xbox: "A" },
        remapped: false,
      },
      Pause: {
        keyboard: "Escape",
        keyboardLabel: "Esc",
        gamepadButton: 9,
        gamepadLabel: { deck: "☰", xbox: "Menu" },
        remapped: true,
      },
    },
  },
}

describe("remapeamento: contrato desktop", () => {
  it("parseia a view do desktop e descarta lixo", () => {
    const view = parseInputSettingsView(VIEW)
    expect(view?.camera.mouseSensitivity).toBe(1.2)
    expect(view?.camera.invertMouseY).toBe(true)
    expect(view?.effective.Gameplay.Interact.keyboardLabel).toBe("E")
    expect(view?.effective.Gameplay.Pause.remapped).toBe(true)
    expect(parseInputSettingsView(null)).toBeNull()
    expect(parseInputSettingsView({ effective: {} })).toBeNull()
    expect(parseInputSettingsView("lixo")).toBeNull()
  })

  it("conflito é recusado com mensagem nomeando a outra ação", async () => {
    const bridge: InputDesktopBridge = {
      getInputSettings: async () => VIEW,
      setInputBinding: async () => ({
        ok: false,
        reason: "conflict",
        conflicts: ["Pause"],
        ...VIEW,
      }),
    }
    const outcome = await applyInputBinding("Gameplay", "Interact", "keyboard", "Escape", bridge)
    expect(outcome.error).toContain("Pausa / menu")
    expect(outcome.error).toContain("Nada foi alterado")
    expect(outcome.view?.effective.Gameplay.Interact.keyboard).toBe("KeyE")
  })

  it("reservado e sucesso têm vereditos distintos; sem ponte é honesto", async () => {
    const reserved: InputDesktopBridge = {
      setInputBinding: async () => ({ ok: false, reason: "reserved", conflicts: [], ...VIEW }),
    }
    expect(
      (await applyInputBinding("Gameplay", "Interact", "keyboard", "F11", reserved)).error,
    ).toContain("reservada")
    const ok: InputDesktopBridge = {
      setInputBinding: async () => ({ ok: true, reason: null, conflicts: [], ...VIEW }),
    }
    expect(
      (await applyInputBinding("Gameplay", "Interact", "gamepad", 2, ok)).error,
    ).toBeNull()
    expect((await applyInputBinding("Gameplay", "Interact", "keyboard", "KeyF", null)).error)
      .toContain("desktop")
    expect(bindingReasonLabel("Gameplay", "not-remappable", [])).toContain("Steam Input")
  })

  it("reset por ação/conjunto/tudo repassa os argumentos", async () => {
    const calls: unknown[][] = []
    const bridge: InputDesktopBridge = {
      resetInputBindings: async (setName, actionName) => {
        calls.push([setName, actionName])
        return VIEW
      },
    }
    await resetInputBindings("Gameplay", "Interact", bridge)
    await resetInputBindings("Menu", undefined, bridge)
    await resetInputBindings(undefined, undefined, bridge)
    expect(calls).toEqual([
      ["Gameplay", "Interact"],
      ["Menu", undefined],
      [undefined, undefined],
    ])
  })

  it("rótulos PT e guarda de captura", () => {
    expect(actionLabel("Gameplay", "Codex")).toBe("Códice")
    expect(actionLabel("Menu", "MenuConfirm")).toBe("Confirmar")
    expect(actionLabel("Gameplay", "Inexistente")).toBe("Inexistente")
    expect(isInputCaptureActive()).toBe(false)
    setInputCaptureActive(true)
    expect(isInputCaptureActive()).toBe(true)
    setInputCaptureActive(false)
  })
  it("remapeamento em EN: conjuntos, ações e recusas; PT é o padrão", async () => {
    expect(inputSetLabel("Gameplay")).toBe("Jogo")
    expect(inputSetLabel("Gameplay", "en-US")).toBe("Game")
    expect(inputSetLabel("Menu", "en-US")).toBe("Menus")
    expect(actionLabel("Gameplay", "Orders", "en-US")).toBe("Family orders")
    expect(actionLabel("Menu", "MenuBack", "en-US")).toBe("Back")
    expect(actionLabel("Gameplay", "Inexistente", "en-US")).toBe("Inexistente")
    expect(bindingReasonLabel("Gameplay", "conflict", ["Pause"], "en-US"))
      .toBe("Conflict: already used by Pause / menu. Nothing was changed.")
    expect(bindingReasonLabel("Gameplay", "reserved", [], "en-US")).toContain("Reserved app key")
    expect((await applyInputBinding("Gameplay", "Interact", "keyboard", "KeyF", null, "en-US")).error)
      .toBe("Persistent remapping only in the desktop app.")
    expect((await applyCameraSettings({}, null, "en-US")).error)
      .toBe("Persistent camera settings only in the desktop app.")
  })
  it("desfecho único da ponte: ler/câmera, falha e sem ponte", async () => {
    const ok: InputDesktopBridge = {
      getInputSettings: async () => VIEW,
      setInputSettings: async () => VIEW,
    }
    expect((await loadInputSettings(ok)).error).toBeNull()
    expect((await loadInputSettings(ok)).view?.camera.deadzone).toBe(0.2)
    expect((await applyCameraSettings({ deadzone: 0.3 }, ok)).error).toBeNull()
    expect(await loadInputSettings(null)).toEqual({ view: null, error: null })
    expect((await applyCameraSettings({}, null)).error).toContain("desktop")
    const broken: InputDesktopBridge = {
      getInputSettings: async () => { throw new Error("x") },
      setInputSettings: async () => { throw new Error("x") },
      resetInputBindings: async () => { throw new Error("x") },
    }
    expect((await loadInputSettings(broken)).error)
      .toBe("Não foi possível ler os controles do aplicativo.")
    expect((await applyCameraSettings({}, broken)).error)
      .toBe("Não foi possível gravar a câmera.")
    expect((await resetInputBindings(undefined, undefined, broken)).error)
      .toBe("Não foi possível restaurar os controles.")
  })
  it("ponte serializada: leitura depois de remapear espera a gravação (Agente 3)", async () => {
    // Remapear e fechar as configurações em seguida: a página relê os
    // bindings ao fechar o painel. Sem serializar, a leitura podia
    // voltar com a vista anterior à gravação ainda pendente e nada
    // relia depois — voltar/pausar seguiam no binding velho jogando.
    // Idem slider de câmera: respostas fora de ordem revertiam o valor.
    const calls: string[] = []
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const bridge: InputDesktopBridge = {
      setInputBinding: async () => { calls.push("set"); await gate; return VIEW },
      getInputSettings: async () => { calls.push("get"); return VIEW },
    }
    const applying = applyInputBinding("Gameplay", "Pause", "keyboard", "KeyP", bridge)
    const loading = loadInputSettings(bridge)
    await Promise.resolve()
    await Promise.resolve()
    expect(calls).toEqual(["set"])
    release()
    await applying
    await loading
    expect(calls).toEqual(["set", "get"])
  })
  it("recusa de remapeamento segue o idioma da página (Agente 3)", async () => {
    const bridge: InputDesktopBridge = {
      setInputBinding: async () => ({
        ok: false, reason: "conflict", conflicts: ["Pause"], ...VIEW,
      }),
    }
    expect(
      (await applyInputBinding(
        "Gameplay", "Interact", "keyboard", "Escape", bridge, "en-US",
      )).error,
    ).toBe("Conflict: already used by Pause / menu. Nothing was changed.")
  })
  it("prompt de interagir segue o binding efetivo, não E fixo", () => {
    // Sem ponte (web): padrão da cena.
    expect(interactPromptLabel(null)).toBe("E")
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: {
        Gameplay: {
          Interact: {
            keyboard: "KeyF", keyboardLabel: "F",
            gamepadButton: 2, gamepadLabel: { deck: "X", xbox: "X" },
            remapped: true,
          },
        },
      },
    })
    expect(interactPromptLabel(remapped)).toBe("F")
    // Tecla desvinculada: prompt mostra o botão do gamepad.
    const padOnly = parseInputSettingsView({
      ...VIEW,
      effective: {
        Gameplay: {
          Interact: {
            keyboard: null, keyboardLabel: null,
            gamepadButton: 2, gamepadLabel: { deck: "X", xbox: "X" },
            remapped: true,
          },
        },
      },
    })
    expect(interactPromptLabel(padOnly)).toBe("X")
  })
  it("dica de controles do HUD segue os bindings efetivos", () => {
    // Sem ponte (web): padrões de antes, nos dois idiomas.
    expect(hudControlLabels(null).controlsHint).toContain("Shift correr")
    expect(hudControlLabels(null).controlsHint).toContain("Esc/Start pausa")
    expect(hudControlLabels(null).pauseAria).toBe("Pausar (Esc/Start)")
    expect(hudControlLabels(null, "en-US").controlsHint).toContain("Shift run")
    const binding = (keyboardLabel: string | null, deck: string | null) => ({
      keyboard: keyboardLabel, keyboardLabel,
      gamepadButton: deck ? 0 : null,
      gamepadLabel: deck ? { deck, xbox: deck } : null,
      remapped: true,
    })
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: { Gameplay: {
        Run: binding("Ctrl", "L3"),
        Pause: binding("P", "Start"),
        Interact: binding("F", "X"),
      } },
    })
    const labels = hudControlLabels(remapped)
    expect(labels.controlsHint).toContain("Ctrl correr")
    expect(labels.controlsHint).toContain("P/Start pausa")
    expect(labels.controlsHint).toContain("gamepad: X interage")
    expect(labels.controlsHint).not.toContain("Shift")
    expect(labels.pauseAria).toBe("Pausar (P/Start)")
    // Desvinculado não volta ao padrão falso.
    const unbound = parseInputSettingsView({
      ...VIEW,
      effective: { Gameplay: {
        Run: binding(null, null),
        Pause: binding(null, null),
        Interact: binding("F", null),
      } },
    })
    expect(hudControlLabels(unbound).controlsHint).toContain("— correr")
    expect(hudControlLabels(unbound).pauseAria).toBe("Pausar (—)")
  })

  it("rodapé do título segue os bindings de menu, não A/B/Start fixos", () => {
    // Sem ponte (web): texto de antes, nos dois idiomas.
    expect(titleGamepadHint(null)).toBe(
      "Gamepad: d-pad/analógico navega, A confirma, B volta, Start pausa.",
    )
    expect(titleGamepadHint(null, "en-US")).toBe(
      "Gamepad: d-pad/stick navigates, A confirms, B goes back, Start pauses.",
    )
    const binding = (deck: string | null) => ({
      keyboard: null, keyboardLabel: null,
      gamepadButton: deck ? 0 : null,
      gamepadLabel: deck ? { deck, xbox: deck } : null,
      remapped: true,
    })
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: { Menu: {
        MenuConfirm: binding("X"),
        MenuBack: binding("Y"),
        MenuPause: binding(null),
      } },
    })
    const hint = titleGamepadHint(remapped)
    expect(hint).toContain("X confirma, Y volta, — pausa")
    expect(hint).not.toContain("A confirma")
    expect(hint).not.toContain("Start")
  })

  it("voltar/pausar seguem os bindings efetivos, não Escape fixo", () => {
    // Sem ponte (web): Escape volta com e sem painel, como antes.
    expect(backPauseKeyboardAction(null, "Escape", false)).toBe("back")
    expect(backPauseKeyboardAction(null, "Escape", true)).toBe("back")
    expect(backPauseKeyboardAction(null, "KeyP", false)).toBeNull()
    expect(menuGamepadButtons(null)).toEqual({ confirm: 0, back: [1], start: [9] })

    const binding = (keyboard: string | null, gamepadButton: number | null) => ({
      keyboard,
      keyboardLabel: keyboard,
      gamepadButton,
      gamepadLabel: gamepadButton === null ? null : { deck: "X", xbox: "X" },
      remapped: true,
    })
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: {
        Gameplay: { Cancel: binding("KeyQ", 1), Pause: binding("KeyP", 9) },
        Menu: {
          MenuConfirm: binding("Enter", 2),
          MenuBack: binding("KeyQ", 3),
          MenuPause: binding("KeyP", null),
        },
      },
    })
    // Remapeado: Escape não faz mais nada; voltar fecha painel e
    // pausar só sem painel; digitar a tecla num campo não dispara.
    expect(backPauseKeyboardAction(remapped, "Escape", false)).toBeNull()
    expect(backPauseKeyboardAction(remapped, "KeyQ", true)).toBe("back")
    expect(backPauseKeyboardAction(remapped, "KeyP", false)).toBe("pause")
    expect(backPauseKeyboardAction(remapped, "KeyP", true)).toBeNull()
    expect(backPauseKeyboardAction(remapped, "KeyQ", false, true)).toBeNull()
    // No gamepad idem: Cancel/Pause (Gameplay) e MenuBack/
    // MenuPause (Menu) voltam/pausam — remapear só o conjunto
    // Gameplay não pode ser promessa vazia no controle, e
    // desvincular o Menu não desliga o Pause que segue ligado.
    expect(menuGamepadButtons(remapped)).toEqual({
      confirm: 2, back: [1, 3], start: [9, null],
    })
  })

  it("ordens/códice/ajuda abrem painel pelos bindings efetivos", () => {
    // Declaradas e remapeáveis no desktop (O/C/H, d-pad ↑/↓/View),
    // mas nada consumia: apertar não fazia nada. Sem ponte (web)
    // valem os padrões; Ajuda é o mapa — a Planta da arca.
    expect(gameplayPanelKeyboardAction(null, "KeyO")).toBe("orders")
    expect(gameplayPanelKeyboardAction(null, "KeyC")).toBe("codex")
    expect(gameplayPanelKeyboardAction(null, "KeyH")).toBe("plan")
    // Build (X/clique) e ToggleView (Y/V) idem: obra e planta.
    // Clique não é código de tecla — só remapeado p/ tecla dispara.
    expect(gameplayPanelKeyboardAction(null, "KeyV")).toBe("view")
    expect(gameplayPanelKeyboardAction(null, "MouseLeft")).toBe("work")
    expect(gameplayPanelKeyboardAction(null, "KeyE")).toBeNull()
    expect(gameplayPanelGamepadButtons(null)).toEqual({
      orders: 12, codex: 13, plan: 8, work: 2, view: 3,
    })

    const binding = (keyboard: string | null, gamepadButton: number | null) => ({
      keyboard,
      keyboardLabel: keyboard,
      gamepadButton,
      gamepadLabel: gamepadButton === null ? null : { deck: "X", xbox: "X" },
      remapped: true,
    })
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: {
        Gameplay: {
          Orders: binding("KeyU", 14),
          Codex: binding(null, null),
          Help: binding("KeyM", 15),
          Build: binding("KeyB", 4),
          ToggleView: binding(null, null),
        },
      },
    })
    // Remapeado vale o novo; padrão antigo e desvinculado não disparam.
    expect(gameplayPanelKeyboardAction(remapped, "KeyU")).toBe("orders")
    expect(gameplayPanelKeyboardAction(remapped, "KeyO")).toBeNull()
    expect(gameplayPanelKeyboardAction(remapped, "KeyC")).toBeNull()
    expect(gameplayPanelKeyboardAction(remapped, "KeyM")).toBe("plan")
    expect(gameplayPanelKeyboardAction(remapped, "KeyB")).toBe("work")
    expect(gameplayPanelKeyboardAction(remapped, "KeyV")).toBeNull()
    expect(gameplayPanelGamepadButtons(remapped)).toEqual({
      orders: 14, codex: null, plan: 15, work: 4, view: null,
    })
    // Fiação: a página abre pelo teclado e pelo gamepad jogando,
    // sem painel/endgame por cima e sem digitar em campo.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("gameplayPanelKeyboardAction(inputView, event.code)")
    expect(page).toContain("gameplayPanelGamepadButtons(inputView)")
    expect(page).toContain("onPanel: playing && !endOpen && openGameplayPanel")
  })

  it("categoria anterior/próxima ciclam pelos bindings efetivos", () => {
    // Prev/NextCategory (LB/RB, roda no teclado) eram declaradas e
    // remapeáveis, mas nada consumia. Sem ponte valem LB/RB; a roda
    // não é código de tecla — no teclado só vale remapeado.
    expect(categoryGamepadButtons(null)).toEqual({
      prevCategory: 4, nextCategory: 5,
    })
    expect(categoryKeyboardAction(null, "KeyQ")).toBeNull()
    const binding = (keyboard: string | null, gamepadButton: number | null) => ({
      keyboard,
      keyboardLabel: keyboard,
      gamepadButton,
      gamepadLabel: gamepadButton === null ? null : { deck: "X", xbox: "X" },
      remapped: true,
    })
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: {
        Gameplay: {
          PrevCategory: binding("KeyQ", 6),
          NextCategory: binding(null, null),
        },
      },
    })
    expect(categoryKeyboardAction(remapped, "KeyQ")).toBe("prevCategory")
    expect(categoryGamepadButtons(remapped)).toEqual({
      prevCategory: 6, nextCategory: null,
    })
    // Fiação: página liga teclado/gamepad e os grupos de categoria
    // (filtro do códice/diário, pavimentos da planta) são o alvo.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("categoryKeyboardAction(inputView, event.code)")
    expect(page).toContain("categoryGamepadButtons(inputView)")
    const shell = readFileSync("src/ui/PanelShell.tsx", "utf8")
    expect(shell).toContain("codex-categories category-cycle")
    const plan = readFileSync("src/ui/ArkPlanPanel.tsx", "utf8")
    expect(plan).toContain("plan-deck-tabs category-cycle")
    const nav = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(nav).toContain("category-cycle")
  })

  it("direções do menu navegam pelos bindings efetivos", () => {
    // MenuUp/Down/Left/Right (setas/d-pad) eram declaradas e
    // remapeáveis, mas a navegação lia o d-pad fixo e seta no
    // teclado não navegava menu nenhum. Sem ponte valem os padrões.
    expect(menuDirectionKeyboardAction(null, "ArrowUp")).toBe("up")
    expect(menuDirectionKeyboardAction(null, "ArrowDown")).toBe("down")
    expect(menuDirectionKeyboardAction(null, "ArrowLeft")).toBe("left")
    expect(menuDirectionKeyboardAction(null, "ArrowRight")).toBe("right")
    expect(menuDirectionKeyboardAction(null, "KeyW")).toBeNull()
    expect(menuDirectionGamepadButtons(null)).toEqual({
      up: 12, down: 13, left: 14, right: 15,
    })
    const binding = (keyboard: string | null, gamepadButton: number | null) => ({
      keyboard,
      keyboardLabel: keyboard,
      gamepadButton,
      gamepadLabel: gamepadButton === null ? null : { deck: "X", xbox: "X" },
      remapped: true,
    })
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: {
        Menu: {
          MenuUp: binding("KeyI", 4),
          MenuDown: binding(null, null),
          MenuLeft: binding("KeyJ", 6),
          MenuRight: binding("KeyL", 7),
        },
      },
    })
    // Remapeado vale o novo; padrão antigo e desvinculado não navegam.
    expect(menuDirectionKeyboardAction(remapped, "KeyI")).toBe("up")
    expect(menuDirectionKeyboardAction(remapped, "ArrowUp")).toBeNull()
    expect(menuDirectionKeyboardAction(remapped, "ArrowDown")).toBeNull()
    expect(menuDirectionGamepadButtons(remapped)).toEqual({
      up: 4, down: null, left: 6, right: 7,
    })
    // Fiação: página navega pelo teclado fora do gameplay (seta
    // jogando move o Noé) e liga os botões efetivos no gamepad.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("menuDirectionKeyboardAction(inputView, event.code)")
    expect(page).toContain("menuDirectionGamepadButtons(inputView)")
    expect(page).toContain("navigateMenu(direction)")
  })

  it("confirmar do menu vale pelo binding efetivo", () => {
    // MenuConfirm (Enter/A) era declarada e remapeável, mas o
    // teclado só confirmava pelo Enter nativo do botão focado:
    // remapear não confirmava nada e desvincular não desligava.
    expect(menuConfirmKeyboardAction(null, "Enter")).toBe(true)
    expect(menuConfirmKeyboardAction(null, "Space")).toBe(false)
    const binding = (keyboard: string | null, gamepadButton: number | null) => ({
      keyboard,
      keyboardLabel: keyboard,
      gamepadButton,
      gamepadLabel: gamepadButton === null ? null : { deck: "X", xbox: "X" },
      remapped: true,
    })
    const remapped = parseInputSettingsView({
      ...VIEW,
      effective: { Menu: { MenuConfirm: binding("KeyF", 3) } },
    })
    expect(menuConfirmKeyboardAction(remapped, "KeyF")).toBe(true)
    expect(menuConfirmKeyboardAction(remapped, "Enter")).toBe(false)
    const unbound = parseInputSettingsView({
      ...VIEW,
      effective: { Menu: { MenuConfirm: binding(null, null) } },
    })
    expect(menuConfirmKeyboardAction(unbound, "Enter")).toBe(false)
    // Fiação: página confirma fora do gameplay (jogando, Enter
    // nativo/HUD e Interact da cena seguem como antes) e o
    // clique é o mesmo confirmar do gamepad, sem duplicar.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("menuConfirmKeyboardAction(inputView, event.code)")
    expect(page).toContain("confirmMenu()")
    const nav = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(nav).toContain("export function confirmMenu")
    expect(nav).toContain("confirmMenu(onConfirmInGame)")
  })

  it("captura de mouse não abre menu de contexto nem autoscroll", () => {
    // Clique direito/meio são bindings válidos (MouseRight/MouseMiddle):
    // sem preventDefault no mousedown da captura, o navegador abria o
    // menu de contexto/autoscroll por cima do painel ao remapear.
    const panel = readFileSync("src/ui/InputRemapPanel.tsx", "utf8")
    const onMouse = panel.slice(panel.indexOf("const onMouse"))
    const capture = onMouse.slice(0, onMouse.indexOf("return cleanupAll"))
    expect(capture).toContain("event.preventDefault()")
    expect(panel).toContain('"contextmenu"')
  })

  it("captura de teclado/mouse expira como a de gamepad", () => {
    // Quem joga só no controle/Deck e abre a captura de teclado fica
    // preso: a navegação por gamepad está suspensa, Esc não existe e
    // clicar em Voltar vira binding MouseLeft. A captura de gamepad
    // já expira em 10 s; a de teclado/mouse precisa da mesma saída
    // sem gravar nada.
    const panel = readFileSync("src/ui/InputRemapPanel.tsx", "utf8")
    const keyboard = panel.slice(panel.indexOf("Captura de teclado/mouse"))
    const effect = keyboard.slice(0, keyboard.indexOf("Captura de gamepad"))
    expect(effect).toContain("setTimeout(cancel")
    expect(panel).toContain("const cancel = () => finishCapture(null)")
    expect(effect).toContain("clearTimeout")
  })
})
