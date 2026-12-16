import { describe, expect, it } from "vitest"
import {
  applyPlayerCameraDelta,
  applyRadialDeadzone,
  createGameplayGamepadState,
  DEFAULT_PLAYER_CAMERA_SETTINGS,
  DEFAULT_PLAYER_INPUT_BINDINGS,
  gamepadCameraAngularDelta,
  isCenterCameraKeyboardEvent,
  isEditableKeyboardTarget,
  isInteractKeyboardEvent,
  isMovementKeyboardEvent,
  mouseCameraAngularDelta,
  normalizePlayerCameraSettings,
  normalizePlayerInputBindings,
  readGameplayGamepad,
  selectGameplayGamepad,
  type GameplayGamepadLike,
  type PlayerCameraSettings,
  type PlayerInputBindings,
} from "./player-input"

function settings(raw?: Partial<PlayerCameraSettings>): PlayerCameraSettings {
  return normalizePlayerCameraSettings(raw, { ...DEFAULT_PLAYER_CAMERA_SETTINGS })
}

function bindings(raw?: Partial<PlayerInputBindings>): PlayerInputBindings {
  return normalizePlayerInputBindings(raw, { ...DEFAULT_PLAYER_INPUT_BINDINGS })
}

function pad(axes: number[] = [], pressed: number[] = [], values: Record<number, number> = {}): GameplayGamepadLike {
  return {
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: pressed.includes(i),
      value: values[i] ?? (pressed.includes(i) ? 1 : 0),
    })),
  }
}

describe("player-input: padrão neutro e normalização", () => {
  it("sem props é o padrão neutro do contrato desktop", () => {
    expect(settings()).toEqual({
      mouseSensitivity: 1,
      gamepadSensitivity: 1,
      invertMouseY: false,
      invertGamepadY: false,
      deadzone: 0.18,
    })
    expect(bindings()).toEqual({
      interactKeyboard: "KeyE",
      runKeyboard: "ShiftLeft",
      centerCameraKeyboard: null,
      interactGamepadButton: 0,
      runGamepadButton: 10,
      centerCameraGamepadButton: 11,
    })
  })

  it("clampa sensibilidade/zona morta e descarta inválido p/ o padrão", () => {
    const s = settings({
      mouseSensitivity: 9,
      gamepadSensitivity: Number.NaN,
      invertMouseY: true,
      deadzone: 2,
    })
    expect(s.mouseSensitivity).toBe(2)
    expect(s.gamepadSensitivity).toBe(1)
    expect(s.invertMouseY).toBe(true)
    expect(s.invertGamepadY).toBe(false)
    expect(s.deadzone).toBe(0.4)
    expect(settings({ mouseSensitivity: 0 }).mouseSensitivity).toBe(0.2)
    expect(settings({ deadzone: 0 }).deadzone).toBe(0.05)
  })

  it("binding null desvincula; índice inválido volta ao padrão", () => {
    const b = bindings({ interactGamepadButton: null, runGamepadButton: 99, interactKeyboard: "KeyF" })
    expect(b.interactGamepadButton).toBeNull()
    expect(b.runGamepadButton).toBe(10)
    expect(b.interactKeyboard).toBe("KeyF")
  })
})

describe("player-input: sensibilidade e inverter Y por dispositivo", () => {
  it("mouse e gamepad têm sensibilidade e inversão separados", () => {
    const s = settings({ mouseSensitivity: 0.5, gamepadSensitivity: 2, invertGamepadY: true })
    const out = { dx: 0, dy: 0 }
    applyPlayerCameraDelta(s, "mouse", 10, 4, out)
    expect(out).toEqual({ dx: 5, dy: 2 })
    applyPlayerCameraDelta(s, "gamepad", 0.5, 0.25, out)
    expect(out).toEqual({ dx: 1, dy: -0.5 })
  })

  it("delta angular do mouse neutro é o do OrbitControls", () => {
    const out = { dx: 0, dy: 0 }
    mouseCameraAngularDelta(settings(), 100, -50, 800, out)
    expect(out.dx).toBeCloseTo(-2 * Math.PI * 100 / 800)
    expect(out.dy).toBeCloseTo(2 * Math.PI * 50 / 800)
    // Inverter Y do mouse troca só o sinal vertical.
    mouseCameraAngularDelta(settings({ invertMouseY: true }), 100, -50, 800, out)
    expect(out.dx).toBeCloseTo(-2 * Math.PI * 100 / 800)
    expect(out.dy).toBeCloseTo(-2 * Math.PI * 50 / 800)
  })
})

describe("player-input: zona morta radial", () => {
  it("dentro da zona é zero; na borda não há salto; total é 1", () => {
    const out = { dx: 9, dy: 9 }
    applyRadialDeadzone(0.1, 0.1, 0.18, out)
    expect(out).toEqual({ dx: 0, dy: 0 })
    applyRadialDeadzone(0.19, 0, 0.18, out)
    expect(out.dx).toBeCloseTo(0.01 / 0.82)
    expect(out.dy).toBe(0)
    applyRadialDeadzone(1, 0, 0.18, out)
    expect(out.dx).toBeCloseTo(1)
    // Diagonal além do círculo é clampada na magnitude 1.
    applyRadialDeadzone(1, 1, 0.18, out)
    expect(Math.hypot(out.dx, out.dy)).toBeCloseTo(1)
  })
})

describe("player-input: gamepad no gameplay (ações nomeadas)", () => {
  it("Move analógico: frente é p/ cima, magnitude proporcional", () => {
    const state = createGameplayGamepadState()
    readGameplayGamepad(pad([0, -1, 0, 0]), settings(), bindings(), false, state)
    expect(state.moveX).toBeCloseTo(0)
    expect(state.moveY).toBeCloseTo(1)
    expect(state.moveMagnitude).toBeCloseTo(1)
    readGameplayGamepad(pad([0.59, 0, 0, 0]), settings(), bindings(), false, state)
    expect(state.moveMagnitude).toBeCloseTo(0.5, 1)
    // Repouso dentro da zona morta não anda.
    readGameplayGamepad(pad([0.1, -0.1, 0, 0]), settings(), bindings(), false, state)
    expect(state.moveMagnitude).toBe(0)
  })

  it("Camera analógica com sensibilidade e inverter Y do gamepad", () => {
    const state = createGameplayGamepadState()
    const s = settings({ gamepadSensitivity: 2, invertGamepadY: true })
    readGameplayGamepad(pad([0, 0, 1, 1]), s, bindings(), false, state)
    // Diagonal clampada a magnitude 1 antes da sensibilidade 2×.
    expect(Math.hypot(state.cameraX, state.cameraY)).toBeCloseTo(2)
    expect(state.cameraX).toBeGreaterThan(0)
    expect(state.cameraY).toBeLessThan(0) // invertido
    const out = { dx: 0, dy: 0 }
    gamepadCameraAngularDelta(state, 0.5, out)
    expect(out.dx).toBeLessThan(0) // direita diminui theta, como o mouse
    expect(out.dy).toBeGreaterThan(0)
  })

  it("Interact/CenterCamera são borda; Run é toggle (L3)", () => {
    const state = createGameplayGamepadState()
    const s = settings()
    const b = bindings()
    readGameplayGamepad(pad([], [0, 10, 11]), s, b, false, state)
    expect(state.interactPressed).toBe(true)
    expect(state.centerCameraPressed).toBe(true)
    expect(state.running).toBe(true)
    // Segurando: nada repete, toggle não alterna de novo.
    readGameplayGamepad(pad([], [0, 10, 11]), s, b, false, state)
    expect(state.interactPressed).toBe(false)
    expect(state.centerCameraPressed).toBe(false)
    expect(state.running).toBe(true)
    readGameplayGamepad(pad([]), s, b, false, state)
    readGameplayGamepad(pad([], [10]), s, b, false, state)
    expect(state.running).toBe(false)
  })

  it("binding remapeado e desvinculado são respeitados", () => {
    const state = createGameplayGamepadState()
    const b = bindings({ interactGamepadButton: 2, runGamepadButton: null })
    readGameplayGamepad(pad([], [0, 10]), settings(), b, false, state)
    expect(state.interactPressed).toBe(false)
    expect(state.running).toBe(false)
    readGameplayGamepad(pad([], [2]), settings(), b, false, state)
    expect(state.interactPressed).toBe(true)
  })

  it("zoom dos gatilhos analógicos: RT aproxima, LT afasta", () => {
    const state = createGameplayGamepadState()
    readGameplayGamepad(pad([], [], { 7: 0.8, 6: 0.3 }), settings(), bindings(), false, state)
    expect(state.zoom).toBeCloseTo(0.5)
  })

  it("pausa congela e botão segurado não dispara ao retomar", () => {
    const state = createGameplayGamepadState()
    const s = settings()
    const b = bindings()
    readGameplayGamepad(pad([0, -1, 1, 0], [0, 10]), s, b, true, state)
    expect(state.moveMagnitude).toBe(0)
    expect(state.cameraX).toBe(0)
    expect(state.interactPressed).toBe(false)
    expect(state.running).toBe(false)
    readGameplayGamepad(pad([0, -1, 0, 0], [0, 10]), s, b, false, state)
    expect(state.interactPressed).toBe(false)
    expect(state.running).toBe(false)
    expect(state.moveMagnitude).toBeCloseTo(1)
  })

  it("desconectar zera tudo, inclusive o toggle de correr", () => {
    const state = createGameplayGamepadState()
    const s = settings()
    const b = bindings()
    readGameplayGamepad(pad([0, -1, 0, 0], [10]), s, b, false, state)
    expect(state.running).toBe(true)
    readGameplayGamepad(null, s, b, false, state)
    expect(state.connected).toBe(false)
    expect(state.moveMagnitude).toBe(0)
    expect(state.running).toBe(false)
    expect(state.interactPressed).toBe(false)
  })
})

describe("player-input: Interact de teclado em todos os sítios", () => {
  it("padrão é E; remapeado vale só a tecla nova; null desvincula", () => {
    expect(isInteractKeyboardEvent(bindings(), { code: "KeyE" })).toBe(true)
    expect(isInteractKeyboardEvent(bindings(), { code: "KeyF" })).toBe(false)
    const remapped = bindings({ interactKeyboard: "KeyF" })
    expect(isInteractKeyboardEvent(remapped, { code: "KeyF" })).toBe(true)
    // Regressão: pregação/challon ouviam "KeyE" fixo mesmo remapeado.
    expect(isInteractKeyboardEvent(remapped, { code: "KeyE" })).toBe(false)
    const unbound = bindings({ interactKeyboard: null })
    expect(isInteractKeyboardEvent(unbound, { code: "KeyE" })).toBe(false)
  })

  it("repeat e campo editável nunca disparam", () => {
    const b = bindings()
    expect(isInteractKeyboardEvent(b, { code: "KeyE", repeat: true }))
      .toBe(false)
    for (const tagName of ["INPUT", "SELECT", "TEXTAREA"]) {
      expect(isEditableKeyboardTarget({ tagName })).toBe(true)
      expect(isInteractKeyboardEvent(b, { code: "KeyE", target: { tagName } }))
        .toBe(false)
    }
    expect(isEditableKeyboardTarget({ isContentEditable: true })).toBe(true)
    expect(isEditableKeyboardTarget({ tagName: "DIV" })).toBe(false)
    expect(isEditableKeyboardTarget(null)).toBe(false)
    expect(isInteractKeyboardEvent(b, {
      code: "KeyE", target: { tagName: "BODY" },
    })).toBe(true)
  })

  it("atalho com Ctrl/Cmd/Alt nunca dispara; Shift acompanha", () => {
    const b = bindings()
    // Regressão: Ctrl+E abria a porta/pregava e AltGr (Ctrl+Alt)
    // digitando também — atalho do navegador não é gameplay.
    for (const mod of ["ctrlKey", "metaKey", "altKey"] as const) {
      expect(isInteractKeyboardEvent(b, { code: "KeyE", [mod]: true }))
        .toBe(false)
      expect(isMovementKeyboardEvent(b, { code: "KeyW", [mod]: true }, false))
        .toBe(false)
    }
    // A própria tecla modificadora remapeada p/ Run vale.
    const ctrlRun = bindings({ runKeyboard: "ControlLeft" })
    expect(isMovementKeyboardEvent(ctrlRun, {
      code: "ControlLeft", ctrlKey: true,
    }, false)).toBe(true)
  })
})

describe("player-input: CenterCamera de teclado remapeado", () => {
  it("padrão desvinculado nunca dispara; remapeado vale só a tecla nova", () => {
    // Regressão: a tecla remapeada nas configurações era descartada
    // na ponte desktop->jogador e só o R3 centralizava.
    expect(isCenterCameraKeyboardEvent(bindings(), { code: "KeyC" }))
      .toBe(false)
    const remapped = bindings({ centerCameraKeyboard: "KeyV" })
    expect(isCenterCameraKeyboardEvent(remapped, { code: "KeyV" }))
      .toBe(true)
    expect(isCenterCameraKeyboardEvent(remapped, { code: "KeyC" }))
      .toBe(false)
    const unbound = bindings({ centerCameraKeyboard: null })
    expect(isCenterCameraKeyboardEvent(unbound, { code: "KeyV" }))
      .toBe(false)
  })

  it("repeat, campo editável e atalho nunca centralizam", () => {
    const b = bindings({ centerCameraKeyboard: "KeyV" })
    expect(isCenterCameraKeyboardEvent(b, { code: "KeyV", repeat: true }))
      .toBe(false)
    expect(isCenterCameraKeyboardEvent(b, {
      code: "KeyV", target: { tagName: "INPUT" },
    })).toBe(false)
    for (const mod of ["ctrlKey", "metaKey", "altKey"] as const) {
      expect(isCenterCameraKeyboardEvent(b, { code: "KeyV", [mod]: true }))
        .toBe(false)
    }
  })
})

describe("player-input: movimento de teclado e pausa", () => {
  it("WASD/setas/Shift registram fora da pausa; na pausa, nada", () => {
    const b = bindings()
    for (const code of ["KeyW", "KeyA", "ArrowUp", "ArrowRight", "ShiftLeft"]) {
      expect(isMovementKeyboardEvent(b, { code }, false)).toBe(true)
      // Regressão: navegar o menu de pausa com WASD/setas andava
      // com o Noé ao retomar (gamepad já congelava, teclado não).
      expect(isMovementKeyboardEvent(b, { code }, true)).toBe(false)
    }
    expect(isMovementKeyboardEvent(b, { code: "KeyE" }, false)).toBe(false)
  })

  it("Run remapeado registra; desvinculado e campo editável, não", () => {
    const remapped = bindings({ runKeyboard: "KeyR" })
    expect(isMovementKeyboardEvent(remapped, { code: "KeyR" }, false)).toBe(true)
    expect(isMovementKeyboardEvent(remapped, { code: "KeyR" }, true)).toBe(false)
    const unbound = bindings({ runKeyboard: null })
    expect(isMovementKeyboardEvent(unbound, { code: "KeyR" }, false)).toBe(false)
    expect(isMovementKeyboardEvent(bindings(), {
      code: "KeyW", target: { tagName: "INPUT" },
    }, false)).toBe(false)
  })
})

describe("player-input: seleção do gamepad do gameplay", () => {
  it("standard vence periférico sem mapeamento na frente da lista", () => {
    const wheel = { ...pad(), connected: true, mapping: "" }
    const controller = { ...pad(), connected: true, mapping: "standard" }
    // Regressão: cena/Noé pegavam o primeiro conectado, então um
    // volante/manche conectado roubava Move/Interact do controle.
    expect(selectGameplayGamepad([wheel, controller])).toBe(controller)
    expect(selectGameplayGamepad([controller, wheel])).toBe(controller)
  })

  it("sem standard vale o primeiro conectado; desconectado/nulo não conta", () => {
    const generic = { ...pad(), connected: true, mapping: "" }
    const other = { ...pad(), connected: true, mapping: "" }
    expect(selectGameplayGamepad([null, generic, other])).toBe(generic)
    expect(selectGameplayGamepad([
      { ...pad(), connected: false, mapping: "standard" },
    ])).toBeNull()
    expect(selectGameplayGamepad(null)).toBeNull()
    expect(selectGameplayGamepad([])).toBeNull()
  })
})
