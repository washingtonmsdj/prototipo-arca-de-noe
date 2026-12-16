import { describe, expect, it } from "vitest"
import { frameloopNeedsApply, sceneFrameloop } from "./scene-frameloop"

/**
 * Frameloop da pausa (Agente 1): pausado não redesenha o mesmo
 * quadro a 60 fps atrás de título/painel; jogando, loop contínuo.
 */
describe("scene-frameloop", () => {
  it("pausado é demand, jogando é always", () => {
    expect(sceneFrameloop(true)).toBe("demand")
    expect(sceneFrameloop(false)).toBe("always")
  })

  it("só aplica na transição (reaplicar zeraria o relógio)", () => {
    expect(frameloopNeedsApply("always", true)).toBe(true)
    expect(frameloopNeedsApply("demand", false)).toBe(true)
    expect(frameloopNeedsApply("demand", true)).toBe(false)
    expect(frameloopNeedsApply("always", false)).toBe(false)
    // Valor estranho (never de outro dono) é corrigido p/ o da pausa.
    expect(frameloopNeedsApply("never", true)).toBe(true)
    expect(frameloopNeedsApply("never", false)).toBe(true)
  })
})
