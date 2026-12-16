/**
 * Guarda do leanPrimitiveGeometries (vite.config, Agente 1): aplica o
 * transform no three instalado e exige as 7 primitivas idênticas às
 * originais (atributos/índices/grupos/parâmetros, copy e fromJSON).
 * Upgrade do three que mude a fórmula quebra aqui, não na tela.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { describe, expect, it } from "vitest"
import * as THREE from "three"
import config from "../../vite.config"

type Geo = {
  type: string
  parameters: Record<string, unknown>
  groups: unknown[]
  index: { array: ArrayLike<number> } | null
  attributes: Record<string, { array: ArrayLike<number> }>
  copy: (s: Geo) => Geo
}
type GeoClass = (new (...args: never[]) => Geo) & {
  fromJSON: (data: Record<string, unknown>) => Geo
}

const CASES: Array<[string, unknown[][]]> = [
  ["BoxGeometry", [[], [2, 3, 4], [2, 3, 4, 2, 3, 4], [1, 1, 1, 1.9, 2.1, 3.5], [-2, 3, -4, 2, 2, 2]]],
  ["SphereGeometry", [[], [2, 8, 6], [1, 3, 2], [1, 7, 5, 0.3, 4, 0.2, 2], [1, 8, 8, 0, Math.PI * 2, 0, Math.PI], [-1, 8, 6], [0, 8, 6]]],
  ["CylinderGeometry", [[], [2, 3, 4, 12, 3], [0, 1, 2, 8, 2], [1, 0, 2, 8, 2], [1, 1, 1, 8, 1, true], [1, 2, 1, 9, 2, false, 0.4, 4], [1, 1, 0, 8, 1]]],
  ["ConeGeometry", [[], [2, 3, 12, 2], [1, 1, 8, 1, true], [1, 2, 9, 3, false, 0.4, 4]]],
  ["CapsuleGeometry", [[], [0.5, 2, 4, 8], [1, 0, 1, 3, 1], [2, 3, 6, 12, 3], [1, -1, 4, 8, 1], [0, 1, 4, 8, 1]]],
  ["PlaneGeometry", [[], [2, 3], [2, 3, 4, 5], [1, 1, 1.9, 2.9]]],
  ["CircleGeometry", [[], [2, 12], [1, 3], [1, 2], [1, 9, 0.4, 4], [0, 8]]],
]

function snapshot(g: Geo) {
  return {
    type: g.type,
    parameters: g.parameters,
    groups: g.groups,
    index: g.index ? Array.from(g.index.array) : null,
    attributes: Object.fromEntries(
      Object.entries(g.attributes).map(([k, v]) => [k, Array.from(v.array)]),
    ),
  }
}

describe("lean primitive geometries equivalence", () => {
  it("transformed three.core matches original bit for bit", async () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-primitive-geometries") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code
    const file = join(tmpdir(), "three-lean-primitive.mjs")
    writeFileSync(file, out)
    const lean = (await import(pathToFileURL(file).href)) as Record<string, GeoClass>
    for (const [name, cases] of CASES) {
      const Original = (THREE as unknown as Record<string, GeoClass>)[name]
      const Lean = lean[name]
      for (const args of cases) {
        const a = new Original(...(args as never[]))
        const b = new Lean(...(args as never[]))
        expect(snapshot(b), `${name} ${JSON.stringify(args)}`).toEqual(snapshot(a))
        // copy + fromJSON
        const copied = new Lean(...(args as never[])).copy(b)
        expect(snapshot(copied)).toEqual(snapshot(a))
        const round = Lean.fromJSON({ ...a.parameters })
        expect(snapshot(round)).toEqual(snapshot(a))
      }
    }
  })
})
