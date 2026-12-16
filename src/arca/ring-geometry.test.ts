import { describe, expect, it } from "vitest"
import { RingGeometry } from "three"
import { buildRainbowRingGeometry } from "./ring-geometry"

describe("buildRainbowRingGeometry", () => {
  it("produz os mesmos atributos e índices do anel do three", () => {
    const own = buildRainbowRingGeometry()
    const reference = new RingGeometry(279, 380, 96, 1, 0, Math.PI)
    for (const name of ["position", "normal", "uv"]) {
      expect(Array.from(own.getAttribute(name).array), name).toEqual(
        Array.from(reference.getAttribute(name).array),
      )
    }
    expect(Array.from(own.getIndex()!.array)).toEqual(
      Array.from(reference.getIndex()!.array),
    )
  })
})
