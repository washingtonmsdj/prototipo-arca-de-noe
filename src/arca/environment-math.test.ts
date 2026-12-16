import { describe, expect, it } from "vitest"
import {
  environmentFrameDelta,
  IDENTITY,
  quatFromUpTo,
  quatMultiply,
  quatY,
  smoothstep01,
} from "./environment-math"

describe("environmentFrameDelta", () => {
  it("mantém o delta normal de frame", () => {
    expect(environmentFrameDelta(1 / 60)).toBeCloseTo(1 / 60)
    expect(environmentFrameDelta(0.05)).toBe(0.05)
  })

  it("capa o salto de suspensão/aba oculta em 0,05 s", () => {
    expect(environmentFrameDelta(0.25)).toBe(0.05)
    expect(environmentFrameDelta(600)).toBe(0.05)
  })

  it("delta inválido ou negativo vira 0", () => {
    expect(environmentFrameDelta(0)).toBe(0)
    expect(environmentFrameDelta(-1)).toBe(0)
    expect(environmentFrameDelta(Number.NaN)).toBe(0)
    expect(environmentFrameDelta(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe("quaternions compartilhados (canteiro/pouso)", () => {
  it("quatY gira em torno do eixo Y e quatMultiply compõe", () => {
    const q = quatY(Math.PI / 2)
    expect(q[0]).toBeCloseTo(0)
    expect(q[1]).toBeCloseTo(Math.SQRT1_2)
    expect(q[3]).toBeCloseTo(Math.SQRT1_2)
    expect(quatMultiply(IDENTITY, q)).toEqual(q)
    expect(quatMultiply(q, quatY(-Math.PI / 2))[3]).toBeCloseTo(1)
  })

  it("quatFromUpTo: cima é identidade, baixo vira 180°, lado inclina", () => {
    expect(quatFromUpTo([0, 5, 0])).toBe(IDENTITY)
    const down = quatFromUpTo([0, -1, 0])
    expect(Math.abs(down[0])).toBeCloseTo(1)
    expect(down[3]).toBeCloseTo(0)
    const side = quatFromUpTo([1, 0, 0])
    // Eixo up × d = [0,0,-1], ângulo 90°: leva Y a X.
    expect(side[2]).toBeCloseTo(-Math.SQRT1_2)
    expect(side[3]).toBeCloseTo(Math.SQRT1_2)
  })

  it("smoothstep01 satura nas bordas e no meio vale 0,5", () => {
    expect(smoothstep01(0.5, 1.35, 0)).toBe(0)
    expect(smoothstep01(0.5, 1.35, 2)).toBe(1)
    expect(smoothstep01(0, 1, 0.5)).toBe(0.5)
    // Borda degenerada das trilhas (fadeStart = 1): sem NaN.
    expect(smoothstep01(1, 1, 0.5)).toBe(0)
    expect(smoothstep01(1, 1, 1)).toBe(0)
    // Marca com reveal > 1 (edge1 capado): nunca entra, não inverte.
    expect(smoothstep01(1.06, 1, 0)).toBe(0)
    expect(smoothstep01(1.06, 1, 1)).toBe(0)
  })
})
