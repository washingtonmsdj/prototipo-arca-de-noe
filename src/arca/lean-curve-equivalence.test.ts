/**
 * Guarda do leanCurve (vite.config, Agente 1): aplica o transform
 * no three instalado e exige a Curve base idêntica à original
 * através das subclasses (CatmullRom/Line/Cubic 3D e Line/Cubic
 * 2D) — pontos, espaçados, comprimentos/cache, mapeamento u→t,
 * tangentes, frames de Frenet, clone/copy e toJSON/fromJSON.
 * Upgrade do three que mude a fórmula quebra aqui, não na tela.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { describe, expect, it } from "vitest"
import * as THREE from "three"
import config from "../../vite.config"

type Vec = { x: number; y: number; z?: number }
type CurveLike = {
  type: string
  arcLengthDivisions: number
  needsUpdate: boolean
  cacheArcLengths: number[] | null
  getPoint: (t: number, target?: Vec) => Vec
  getPointAt: (u: number, target?: Vec) => Vec
  getPoints: (d?: number) => Vec[]
  getSpacedPoints: (d?: number) => Vec[]
  getLength: () => number
  getLengths: (d?: number) => number[]
  getUtoTmapping: (u: number, distance?: number | null) => number
  getTangent: (t: number, target?: Vec) => Vec
  getTangentAt: (u: number, target?: Vec) => Vec
  computeFrenetFrames: (segments: number, closed?: boolean) => {
    tangents: Vec[]; normals: Vec[]; binormals: Vec[]
  }
  clone: () => CurveLike
  copy: (s: CurveLike) => CurveLike
  toJSON: () => Record<string, unknown>
  fromJSON: (json: Record<string, unknown>) => CurveLike
}
type CurveClass = new (...args: never[]) => CurveLike

const xy = (v: Vec) => [v.x, v.y, v.z]

function snapshot(c: CurveLike) {
  const frames = (closed: boolean) => {
    const f = c.computeFrenetFrames(7, closed)
    return {
      tangents: f.tangents.map(xy),
      normals: f.normals.map(xy),
      binormals: f.binormals.map(xy),
    }
  }
  return {
    type: c.type,
    points: c.getPoints().map(xy),
    points13: c.getPoints(13).map(xy),
    spaced: c.getSpacedPoints().map(xy),
    spaced11: c.getSpacedPoints(11).map(xy),
    length: c.getLength(),
    lengths: c.getLengths(),
    lengths9: c.getLengths(9),
    cache: c.cacheArcLengths,
    mapping: [0, 0.1, 0.25, 0.5, 0.9, 1].map((u) => c.getUtoTmapping(u)),
    mappingDist: [0, 0.3, 1, 2.5].map((d) => c.getUtoTmapping(0, d)),
    tangents: [0, 0.00005, 0.3, 0.99995, 1].map((t) => xy(c.getTangent(t))),
    tangentsAt: [0, 0.4, 1].map((u) => xy(c.getTangentAt(u))),
    pointAt: [0, 0.37, 1].map((u) => xy(c.getPointAt(u))),
    frames: frames(false),
    framesClosed: frames(true),
    json: c.toJSON(),
  }
}

function cases(T: typeof THREE): CurveLike[] {
  const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  const v2 = (x: number, y: number) => new T.Vector2(x, y)
  return [
    new T.CatmullRomCurve3([v3(0, 0, 0), v3(1, 2, 0), v3(3, 2, 1), v3(4, 0, 0)]),
    new T.CatmullRomCurve3(
      [v3(1, 0, 0), v3(0, 1, 1), v3(-1, 0, 0), v3(0, -1, -1)], true),
    new T.CatmullRomCurve3(
      [v3(0, 0, 0), v3(1, 1, 1), v3(1, 1, 1), v3(2, 0, 0)], false, "chordal"),
    new T.CatmullRomCurve3(
      [v3(0, 0, 0), v3(2, 3, 0), v3(4, 0, 2)], false, "catmullrom", 0.25),
    new T.LineCurve3(v3(0, 0, 0), v3(0, 3, 1)),
    new T.LineCurve3(v3(1, 1, 1), v3(1, 1, 1)),
    new T.CubicBezierCurve3(v3(0, 0, 0), v3(0, 2, 0), v3(2, 2, 2), v3(2, 0, 2)),
    new T.LineCurve(v2(0, 0), v2(3, 4)),
    new T.CubicBezierCurve(v2(0, 0), v2(0, 2), v2(2, 2), v2(2, 0)),
    new T.EllipseCurve(1, 2, 3, 1.5, 0.2, Math.PI * 1.4, false, 0.3),
    new T.EllipseCurve(0, 0, 2, 1, 0, Math.PI * 2, true),
    new T.EllipseCurve(0, 0, 2, 1, 1, 1, false),
    new T.EllipseCurve(0, 0, 2, 1, 2, -1, true, -0.5),
    new T.EllipseCurve(),
    new T.ArcCurve(1, 1, 2.5, 0.3, Math.PI, false),
    new T.ArcCurve(0, 0, 1, Math.PI * 2, 0, true),
    new T.CatmullRomCurve3([v3(0, 0, 0), v3(1, 0, 0)]),
    new T.CatmullRomCurve3([v3(0, 0, 0), v3(1, 2, 0), v3(2, 0, 1)], true, "catmullrom", 0),
  ] as unknown as CurveLike[]
}

describe("lean curve equivalence", () => {
  it("transformed three.core matches original bit for bit", async () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-curve") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code
    const file = join(tmpdir(), "three-lean-curve.mjs")
    writeFileSync(file, out)
    const lean = (await import(pathToFileURL(file).href)) as typeof THREE

    const originals = cases(THREE)
    const leans = cases(lean)
    for (let i = 0; i < originals.length; i++) {
      expect(snapshot(leans[i])).toEqual(snapshot(originals[i]))
      // clone/copy/fromJSON pela mesma régua
      expect(snapshot(leans[i].clone())).toEqual(snapshot(originals[i].clone()))
      const copied = leans[i].clone().copy(leans[i])
      expect(snapshot(copied)).toEqual(snapshot(originals[i]))
      const round = leans[i].clone().fromJSON(originals[i].toJSON())
      expect(snapshot(round)).toEqual(snapshot(originals[i]))
      // cache: needsUpdate força recálculo idêntico
      leans[i].needsUpdate = true
      originals[i].needsUpdate = true
      expect(leans[i].getLengths()).toEqual(originals[i].getLengths())
      expect(leans[i].needsUpdate).toBe(originals[i].needsUpdate)
    }
    // base abstrata: type/defaults e aviso do getPoint
    const base = new (lean.Curve as unknown as CurveClass)()
    const baseOrig = new (THREE.Curve as unknown as CurveClass)()
    expect(base.type).toBe(baseOrig.type)
    expect(base.arcLengthDivisions).toBe(baseOrig.arcLengthDivisions)
    expect(base.toJSON()).toEqual(baseOrig.toJSON())
  })
})
