/**
 * Guarda do leanTubeShapeGeometries (vite.config, Agente 1): aplica
 * o transform no three instalado e exige TubeGeometry/ShapeGeometry
 * idênticas às originais (atributos/índices/grupos/frames, copy,
 * toJSON e fromJSON). Upgrade do three que mude a fórmula quebra
 * aqui, não na tela.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { describe, expect, it } from "vitest"
import * as THREE from "three"
import config from "../../vite.config"

type Vec = { x: number; y: number; z: number }
type Geo = {
  type: string
  parameters: Record<string, unknown>
  groups: unknown[]
  index: { array: ArrayLike<number> } | null
  attributes: Record<string, { array: ArrayLike<number> }>
  tangents?: Vec[]
  normals?: Vec[]
  binormals?: Vec[]
  copy: (s: Geo) => Geo
  toJSON: () => Record<string, unknown>
}
type GeoClass = (new (...args: never[]) => Geo) & {
  fromJSON: (data: Record<string, unknown>, shapes?: unknown) => Geo
}

function snapshot(g: Geo) {
  const { path: _path, shapes: _shapes, ...params } = g.parameters
  const frames = (v?: Vec[]) => v?.map((p) => [p.x, p.y, p.z])
  return {
    type: g.type,
    parameters: params,
    groups: g.groups,
    index: g.index ? Array.from(g.index.array) : null,
    attributes: Object.fromEntries(
      Object.entries(g.attributes).map(([k, v]) => [k, Array.from(v.array)]),
    ),
    tangents: frames(g.tangents),
    normals: frames(g.normals),
    binormals: frames(g.binormals),
  }
}

function jsonSnapshot(g: Geo) {
  const { uuid: _uuid, ...data } = g.toJSON()
  // uuid da forma default nasce por instância; o resto é o contrato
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
  const arc = new THREE.Shape()
  arc.absarc(0, 0, 1.5, 0.2, Math.PI * 1.4, false)
  arc.lineTo(0, 0)
  const ellipse = new THREE.Shape()
  ellipse.absellipse(0, 0, 2, 1, 0, Math.PI * 2, false, 0.3)
  return [poly, reversed, holed, curved, arc, ellipse]
}

function tubeCases(): unknown[][] {
  const catmull = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 2, 0),
    new THREE.Vector3(3, 2, 1), new THREE.Vector3(4, 0, 0),
  ])
  const closedCatmull = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 1),
    new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, -1),
  ], true)
  const line = new THREE.LineCurve3(
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 3, 1))
  const cubic = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2, 0),
    new THREE.Vector3(2, 2, 2), new THREE.Vector3(2, 0, 2))
  return [
    [],
    [catmull, 20, 0.3, 6, false],
    [closedCatmull, 24, 0.2, 5, true],
    [line, 4, 0.5, 3, false],
    [cubic, 1, 0, 4, false],
    [catmull, 7, -0.25, 8, false],
  ]
}

describe("lean tube/shape geometries equivalence", () => {
  it("transformed three.core matches original bit for bit", async () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-tube-shape-geometries") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code
    const file = join(tmpdir(), "three-lean-tube-shape.mjs")
    writeFileSync(file, out)
    const lean = (await import(pathToFileURL(file).href)) as Record<string, GeoClass>

    const shapes = shapeCases()
    const shapeArgs: unknown[][] = [
      [], [shapes[0]], [shapes[1], 4], [shapes[2], 16], [shapes[3], 8],
      [shapes[4], 24], [shapes[5], 12], [[shapes[0], shapes[2]], 10],
    ]
    for (const args of shapeArgs) {
      const a = new THREE.ShapeGeometry(...(args as never[])) as unknown as Geo
      const b = new lean.ShapeGeometry(...(args as never[]))
      expect(snapshot(b)).toEqual(snapshot(a))
      expect(jsonSnapshot(b)).toEqual(jsonSnapshot(a))
      const copied = new lean.ShapeGeometry().copy(b)
      expect(snapshot(copied)).toEqual(snapshot(a))
    }
    // fromJSON: índices p/ a lista de formas, como o ObjectLoader faz
    const data = { shapes: [2, 0], curveSegments: 9 }
    const aJson = (THREE.ShapeGeometry as unknown as GeoClass)
      .fromJSON(data, shapes)
    const bJson = lean.ShapeGeometry.fromJSON(data, shapes)
    expect(snapshot(bJson)).toEqual(snapshot(aJson))

    for (const args of tubeCases()) {
      const a = new THREE.TubeGeometry(...(args as never[])) as unknown as Geo
      const b = new lean.TubeGeometry(...(args as never[]))
      expect(snapshot(b)).toEqual(snapshot(a))
      expect(jsonSnapshot(b)).toEqual(jsonSnapshot(a))
      const copied = new lean.TubeGeometry().copy(b)
      expect(snapshot(copied).attributes).toEqual(snapshot(a).attributes)
      const round = lean.TubeGeometry.fromJSON(jsonSnapshot(a))
      expect(snapshot(round)).toEqual(snapshot(a))
    }
  })
})
