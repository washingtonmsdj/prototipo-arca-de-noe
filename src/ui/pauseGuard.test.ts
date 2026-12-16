import { describe, expect, it } from "vitest"
import {
  INITIAL_CONTROLLER_PRESENCE,
  dismissControllerWarning,
  onControllerConnected,
  onControllerDisconnected,
  shouldPauseOnFocusLoss,
} from "./pauseGuard"
import { t } from "./i18n"

describe("guarda de pausa do Deck (foco e controle)", () => {
  it("perda de foco/visibilidade pausa só quem está jogando", () => {
    expect(shouldPauseOnFocusLoss("playing")).toBe(true)
    expect(shouldPauseOnFocusLoss("paused")).toBe(false)
    expect(shouldPauseOnFocusLoss("title")).toBe(false)
  })

  it("desconectar o último controle jogando pausa e avisa", () => {
    const seen = onControllerConnected(INITIAL_CONTROLLER_PRESENCE)
    expect(seen).toEqual({ seenConnected: true, warning: false })
    const result = onControllerDisconnected(seen, 0, "playing")
    expect(result.pause).toBe(true)
    expect(result.presence.warning).toBe(true)
  })

  it("desconectar fora do gameplay avisa sem pausar de novo", () => {
    const seen = onControllerConnected(INITIAL_CONTROLLER_PRESENCE)
    for (const screen of ["paused", "title"] as const) {
      const result = onControllerDisconnected(seen, 0, screen)
      expect(result.pause).toBe(false)
      expect(result.presence.warning).toBe(true)
    }
  })

  it("restando outro controle conectado, nada acontece", () => {
    const seen = onControllerConnected(INITIAL_CONTROLLER_PRESENCE)
    const result = onControllerDisconnected(seen, 1, "playing")
    expect(result.pause).toBe(false)
    expect(result.presence).toEqual({ seenConnected: true, warning: false })
  })

  it("sem controle já visto na sessão, desconexão é espúria: sem aviso", () => {
    const result = onControllerDisconnected(
      INITIAL_CONTROLLER_PRESENCE,
      0,
      "playing",
    )
    expect(result.pause).toBe(false)
    expect(result.presence.warning).toBe(false)
  })

  it("reconectar limpa o aviso; dispensar também; cair de novo reavisa", () => {
    const seen = onControllerConnected(INITIAL_CONTROLLER_PRESENCE)
    const dropped = onControllerDisconnected(seen, 0, "playing").presence
    expect(dropped.warning).toBe(true)
    expect(onControllerConnected(dropped).warning).toBe(false)
    const dismissed = dismissControllerWarning(dropped)
    expect(dismissed.warning).toBe(false)
    expect(dismissed.seenConnected).toBe(true)
    const droppedAgain = onControllerDisconnected(dismissed, 0, "playing")
    expect(droppedAgain.pause).toBe(true)
    expect(droppedAgain.presence.warning).toBe(true)
  })

  it("textos PT/EN do aviso e do motivo da pausa", () => {
    expect(t("pt-BR", "pause.noticeFocus")).toContain("perdeu o foco")
    expect(t("pt-BR", "pause.noticeFocus")).toContain("não retoma sozinho")
    expect(t("en-US", "pause.noticeFocus")).toContain("lost focus")
    expect(t("pt-BR", "pause.noticeController")).toContain("desconectado")
    expect(t("en-US", "hud.controllerDisconnected")).toContain(
      "Controller disconnected",
    )
    expect(t("pt-BR", "hud.controllerDismiss")).toContain("Dispensar")
  })
})
