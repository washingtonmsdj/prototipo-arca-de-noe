import { describe, expect, it } from "vitest"
import {
  canvasDprCeiling, canvasDprNeedsReapply, canvasDprPropChanged,
} from "./scene-dpr"

/**
 * Teto de DPR da UI (Agente 1): o adaptativo capa abaixo deste teto
 * e nunca restaura acima dele — inclusive quando o jogador troca a
 * qualidade com o degrau rebaixado.
 */
describe("scene-dpr", () => {
  it("faixa prende o DPR do aparelho entre mín e máx", () => {
    expect(canvasDprCeiling([1, 1.5], 2)).toBe(1.5)
    expect(canvasDprCeiling([1, 1.25], 2)).toBe(1.25)
    expect(canvasDprCeiling([1, 1], 2)).toBe(1)
    expect(canvasDprCeiling([1, 1.5], 1.2)).toBe(1.2)
    expect(canvasDprCeiling([1.5, 1], 2)).toBe(1.5)
  })

  it("número passa saneado e ausência usa o aparelho", () => {
    expect(canvasDprCeiling(1.75, 2)).toBe(1.75)
    expect(canvasDprCeiling(undefined, 2)).toBe(2)
    expect(canvasDprCeiling(0, 2)).toBe(1)
    expect(canvasDprCeiling(Number.NaN, Number.NaN)).toBe(1)
  })

  it("prop só muda com valor novo (faixa recriada igual não reseta)", () => {
    expect(canvasDprPropChanged([1, 1.5], [1, 1.5])).toBe(false)
    expect(canvasDprPropChanged([1, 1.5], [1, 1.25])).toBe(true)
    expect(canvasDprPropChanged([1, 1.5], [1, 1])).toBe(true)
    expect(canvasDprPropChanged(1.5, 1.5)).toBe(false)
    expect(canvasDprPropChanged(undefined, [1, 1.5])).toBe(true)
    expect(canvasDprPropChanged([1, 1.5], undefined)).toBe(true)
  })

  it("troca de monitor/zoom reaplica mesmo com a prop igual", () => {
    // Mesmo monitor, mesma prop: nada reaplica (cap adaptativo fica).
    expect(canvasDprNeedsReapply([1, 1.5], [1, 1.5], 2, 2)).toBe(false)
    // Janela foi p/ monitor 1× ou voltou p/ retina: reaplica.
    expect(canvasDprNeedsReapply([1, 1.5], [1, 1.5], 2, 1)).toBe(true)
    expect(canvasDprNeedsReapply([1, 1.5], [1, 1.5], 1, 2)).toBe(true)
    // Prop nova reaplica como antes; DPR inválido saneia p/ 1.
    expect(canvasDprNeedsReapply([1, 1.5], [1, 1.25], 2, 2)).toBe(true)
    expect(canvasDprNeedsReapply(1.5, 1.5, Number.NaN, 1)).toBe(false)
  })
})
