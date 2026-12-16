import { describe, expect, it, vi } from "vitest"
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry,
  InterleavedBuffer, InterleavedBufferAttribute, SphereGeometry,
} from "three"
// Caminho direto ao pacote: o plugin leanMergeGeometries redireciona
// o especificador público para o shim, e o teste precisa do real.
// @ts-expect-error caminho direto ao pacote, sem declaração de tipos
import { mergeGeometries as threeMerge } from "../../node_modules/three/examples/jsm/utils/BufferGeometryUtils.js"
import { mergeGeometries } from "./merge-geometries"

/**
 * Equivalência do merge próprio com o do three (Agente 1): o shim
 * só entra no bundle se produzir a mesma geometria — atributos,
 * índice, grupos e null nas incompatibilidades.
 */
function snapshot(geometry: BufferGeometry | null) {
  if (!geometry) return null
  const attributes: Record<string, unknown> = {}
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    attributes[name] = {
      array: Array.from(attribute.array),
      itemSize: attribute.itemSize,
      normalized: attribute.normalized,
      gpuType: (attribute as BufferAttribute).gpuType,
      type: attribute.array.constructor.name,
    }
  }
  return {
    attributes,
    index: geometry.index ? Array.from(geometry.index.array) : null,
    indexType: geometry.index?.array.constructor.name ?? null,
    groups: geometry.groups,
    morphAttributes: Object.fromEntries(
      Object.entries(geometry.morphAttributes).map(([name, targets]) => [
        name,
        targets.map((target) => Array.from(target.array)),
      ]),
    ),
  }
}

function painted(geometry: BufferGeometry, rgb: [number, number, number]) {
  const count = geometry.getAttribute("position").count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) colors.set(rgb, i * 3)
  geometry.setAttribute("color", new BufferAttribute(colors, 3))
  return geometry
}

describe("mergeGeometries próprio", () => {
  it("funde indexadas com cor igual ao three", () => {
    const make = () => [
      painted(new SphereGeometry(1, 8, 6), [1, 0, 0]),
      painted(new CapsuleGeometry(.5, 1, 3, 6), [0, 1, 0]),
      painted(new BoxGeometry(1, 2, 3), [0, 0, 1]),
    ]
    expect(snapshot(mergeGeometries(make())))
      .toEqual(snapshot(threeMerge(make())))
    expect(snapshot(mergeGeometries(make(), true)))
      .toEqual(snapshot(threeMerge(make(), true)))
  })

  it("funde não-indexadas igual ao three", () => {
    const make = () => [
      new BoxGeometry(1, 1, 1).toNonIndexed(),
      new SphereGeometry(1, 6, 4).toNonIndexed(),
    ]
    expect(snapshot(mergeGeometries(make())))
      .toEqual(snapshot(threeMerge(make())))
    expect(snapshot(mergeGeometries(make(), true)))
      .toEqual(snapshot(threeMerge(make(), true)))
  })

  it("preserva atributo normalizado e morph igual ao three", () => {
    const make = () => [0, 1].map((seed) => {
      const geometry = new BoxGeometry(1, 1, 1)
      const count = geometry.getAttribute("position").count
      const weights = new Uint8Array(count).fill(128 + seed)
      geometry.setAttribute(
        "weight", new BufferAttribute(weights, 1, true),
      )
      geometry.morphAttributes.position = [
        new BufferAttribute(new Float32Array(count * 3).fill(seed), 3),
      ]
      return geometry
    })
    expect(snapshot(mergeGeometries(make())))
      .toEqual(snapshot(threeMerge(make())))
  })

  it("desintercala atributo igual ao three", () => {
    const make = () => [0, 1].map((seed) => {
      const geometry = new BoxGeometry(1, 1, 1)
      const count = geometry.getAttribute("position").count
      const interleaved = new InterleavedBuffer(
        new Float32Array(count * 4).fill(seed + .5), 4,
      )
      geometry.setAttribute(
        "packed", new InterleavedBufferAttribute(interleaved, 3, 1),
      )
      return geometry
    })
    expect(snapshot(mergeGeometries(make())))
      .toEqual(snapshot(threeMerge(make())))
  })

  it("devolve null nas incompatibilidades, como o three", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const cases: (() => BufferGeometry[])[] = [
      () => [new BoxGeometry(), new BoxGeometry().toNonIndexed()],
      () => [painted(new BoxGeometry(), [1, 0, 0]), new BoxGeometry()],
      () => {
        const a = new BoxGeometry()
        const b = new BoxGeometry()
        b.setAttribute("uv", new BufferAttribute(new Float32Array(48), 3))
        return [a, b]
      },
      () => {
        const a = new BoxGeometry()
        const b = new BoxGeometry()
        const uv = b.getAttribute("uv")
        b.setAttribute("uv", new BufferAttribute(
          new Uint16Array(uv.count * 2), 2,
        ))
        return [a, b]
      },
    ]
    for (const make of cases) {
      expect(mergeGeometries(make())).toBeNull()
      expect(threeMerge(make())).toBeNull()
    }
    error.mockRestore()
  })

  it("índice passa de Uint16 igual ao three", () => {
    const make = () => [
      new SphereGeometry(1, 200, 200),
      new SphereGeometry(1, 200, 200),
    ]
    const own = mergeGeometries(make())
    const reference = threeMerge(make())
    expect(own?.index?.array.constructor.name).toBe("Uint32Array")
    expect(snapshot(own)).toEqual(snapshot(reference))
  })
})
