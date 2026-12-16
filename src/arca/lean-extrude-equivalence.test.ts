/**
 * Guarda do leanExtrudeGeometry (vite.config, Agente 1): aplica o
 * transform no three instalado e exige ExtrudeGeometry idêntica à
 * original (atributos/grupos, copy, toJSON e fromJSON, inclusive
 * bevel, furos, steps, extrudePath e UVGenerator próprio).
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
  toJSON: () => Record<string, unknown>
}
type GeoClass = (new (...args: never[]) => Geo) & {
  fromJSON: (data: Record<string, unknown>, shapes?: unknown) => Geo
}

function snapshot(g: Geo) {
  return {
    type: g.type,
    groups: g.groups,
    index: g.index ? Array.from(g.index.array) : null,
    attributes: Object.fromEntries(
      Object.entries(g.attributes).map(([k, v]) => [k, Array.from(v.array)]),
    ),
  }
}

function jsonSnapshot(g: Geo) {
  const { uuid: _uuid, ...data } = g.toJSON()
  // uuid da forma nasce por instância; o resto é o contrato
  if (Array.isArray(data.shapes)) data.shapes = data.shapes.map(() => "shape")
  return data
}

function shapeCases() {
  const poly = new THREE.Shape([
    new THREE.Vector2(0, 0), new THREE.Vector2(2, 0),
    new THREE.Vector2(2, 1), new THREE.Vector2(0, 1),
  ])
  const reversed = new THREE.Shape([
    new THREE.Vector2(0, 0), new THREE.Vector2(0, 1),
    new THREE.Vector2(2, 1), new THREE.Vector2(2, 0),
  ])
  const holed = new THREE.Shape()
  holed.moveTo(-2, -2); holed.lineTo(2, -2); holed.lineTo(2, 2); holed.lineTo(-2, 2)
  const hole = new THREE.Path()
  hole.absarc(0, 0, 0.8, 0, Math.PI * 2, true)
  holed.holes.push(hole)
  const curved = new THREE.Shape()
  curved.moveTo(0, 0)
  curved.quadraticCurveTo(1, 2, 2, 0)
  curved.bezierCurveTo(3, -1, 1, -2, 0, 0)
  // colinear em sequência e espinho (getBevelVec, ramo colinear)
  const collinear = new THREE.Shape([
    new THREE.Vector2(0, 0), new THREE.Vector2(1, 0),
    new THREE.Vector2(2, 0), new THREE.Vector2(2, 1),
    new THREE.Vector2(1, 1), new THREE.Vector2(1, 0.5),
    new THREE.Vector2(1, 1), new THREE.Vector2(0, 1),
  ])
  // pontos sobrepostos adjacentes (mergeOverlappingPoints)
  const overlapping = new THREE.Shape([
    new THREE.Vector2(0, 0), new THREE.Vector2(0, 0),
    new THREE.Vector2(1, 0), new THREE.Vector2(1, 1),
    new THREE.Vector2(0, 1), new THREE.Vector2(0, 0),
  ])
  return [poly, reversed, holed, curved, collinear, overlapping]
}

describe("lean extrude geometry equivalence", () => {
  it("transformed three.core matches original bit for bit", async () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-extrude-geometry") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code
    const file = join(tmpdir(), "three-lean-extrude.mjs")
    writeFileSync(file, out)
    const lean = (await import(pathToFileURL(file).href)) as Record<string, GeoClass>

    const shapes = shapeCases()
    const catmull = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 2, 0),
      new THREE.Vector3(3, 2, 1), new THREE.Vector3(4, 0, 0),
    ])
    const line = new THREE.LineCurve3(
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 3, 1))
    const uvgen = {
      generateTopUV: (
        _g: unknown, v: number[], a: number, b: number, c: number,
      ) => [a, b, c].map((i) => new THREE.Vector2(v[i * 3] * 2, v[i * 3 + 1] + 1)),
      generateSideWallUV: (
        _g: unknown, v: number[], a: number, b: number, c: number, d: number,
      ) => [a, b, c, d].map((i) => new THREE.Vector2(v[i * 3 + 2], v[i * 3] - v[i * 3 + 1])),
    }
    const args: unknown[][] = [
      [],
      [shapes[0]],
      // caso do laboratório: pena da ave, sem bevel
      [shapes[3], { depth: 0.025, bevelEnabled: false }],
      [shapes[1], { depth: 2, steps: 3 }],
      [shapes[2], { depth: 1.5, curveSegments: 16 }],
      [shapes[2], {
        depth: 1, bevelThickness: 0.3, bevelSize: 0.25,
        bevelOffset: 0.05, bevelSegments: 5, steps: 2,
      }],
      [shapes[0], { bevelSegments: 1, bevelThickness: 0, bevelSize: 0 }],
      [shapes[0], { depth: -1, bevelEnabled: false, steps: 4 }],
      [shapes[4]],
      [shapes[4], { bevelEnabled: false }],
      [shapes[5], { depth: 0.5 }],
      [[shapes[0], shapes[2]], { depth: 1, curveSegments: 10 }],
      [shapes[0], { steps: 12, extrudePath: catmull }],
      [shapes[2], { steps: 6, curveSegments: 8, extrudePath: line }],
      [shapes[0], { depth: 1, UVGenerator: uvgen }],
      [shapes[2], { depth: 1, bevelSegments: 2, UVGenerator: uvgen }],
    ]
    for (const a of args) {
      const orig = new THREE.ExtrudeGeometry(...(a as never[])) as unknown as Geo
      const leanGeo = new lean.ExtrudeGeometry(...(a as never[]))
      expect(snapshot(leanGeo)).toEqual(snapshot(orig))
      expect(jsonSnapshot(leanGeo)).toEqual(jsonSnapshot(orig))
      const copied = new lean.ExtrudeGeometry().copy(leanGeo)
      expect(snapshot(copied)).toEqual(snapshot(orig))
    }
    // fromJSON: índices p/ a lista de formas, como o ObjectLoader faz
    const data = {
      shapes: [2, 0],
      options: { depth: 1.25, bevelSegments: 2, curveSegments: 9 },
    }
    const aJson = (THREE.ExtrudeGeometry as unknown as GeoClass)
      .fromJSON(structuredClone(data), shapes)
    const bJson = lean.ExtrudeGeometry.fromJSON(structuredClone(data), shapes)
    expect(snapshot(bJson)).toEqual(snapshot(aJson))
    // fromJSON com extrudePath serializado
    const pathData = {
      shapes: [0],
      options: { steps: 8, extrudePath: catmull.toJSON() },
    }
    const aPath = (THREE.ExtrudeGeometry as unknown as GeoClass)
      .fromJSON(structuredClone(pathData), shapes)
    const bPath = lean.ExtrudeGeometry.fromJSON(structuredClone(pathData), shapes)
    expect(snapshot(bPath)).toEqual(snapshot(aPath))
  })
})
