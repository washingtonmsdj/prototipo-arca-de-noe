/**
 * Guarda do leanClipping (vite.config, Agente 1): aplica o
 * transform no three instalado e exige o caminho vivo
 * idêntico sem plano de corte nenhum — init da cena
 * (sem planos, local desligado) e do bake do laboratório
 * (sem planos, local ligado), frame extra ao desligar,
 * beginShadows/setGlobalState/setState mantendo
 * numPlanes/numIntersection zerados e uniform nulo. O
 * corte declarado é a projeção de planos inteira: a guarda
 * do plugin aborta a build se plano/clipShadows/
 * clipIntersection próprio aparecer em src/** (a cópia
 * `source.clippingPlanes` do bake é o null padrão).
 * Upgrade do three que mude os marcadores quebra aqui, não
 * na tela.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

function extract(code: string, startMarker: string, endMarker: string) {
  const start = code.indexOf(startMarker)
  const end = code.indexOf(endMarker, start)
  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  return code.slice(start, end)
}

type Clipping = {
  uniform: { value: unknown; needsUpdate: boolean }
  numPlanes: number
  numIntersection: number
  init: (planes: unknown[], local: boolean) => boolean
  beginShadows: () => void
  endShadows: () => void
  setGlobalState: (planes: unknown[], camera: unknown) => void
  setState: (material: unknown, camera: unknown, cache: boolean) => void
}

function instantiate(fnSource: string): Clipping {
  const factory = new Function(
    "Plane",
    "Matrix3",
    `${fnSource}\nreturn WebGLClipping;`,
  ) as (plane: unknown, matrix3: unknown) => new (props: unknown) => Clipping
  class FakePlane {
    copy() { return this }
    applyMatrix4() { return this }
    normal = { toArray: () => {} }
    constant = 0
  }
  class FakeMatrix3 {
    getNormalMatrix() { return this }
  }
  const Ctor = factory(FakePlane, FakeMatrix3)
  return new Ctor({ get: () => ({}) })
}

function runSequence(clipping: Clipping) {
  const camera = { matrixWorldInverse: {} }
  const material = {
    clippingPlanes: null,
    clipIntersection: false,
    clipShadows: false,
  }
  const emptyMaterial = { ...material, clippingPlanes: [] as unknown[] }
  const log: unknown[] = []
  const snap = () =>
    log.push([
      clipping.numPlanes,
      clipping.numIntersection,
      clipping.uniform.value,
      clipping.uniform.needsUpdate,
    ])
  // Cena: sem planos, local desligado.
  log.push(clipping.init([], false))
  clipping.setGlobalState([], camera)
  clipping.setState(material, camera, false)
  snap()
  // Bake do laboratório: sem planos, local ligado.
  log.push(clipping.init([], true))
  clipping.beginShadows()
  clipping.setState(emptyMaterial, camera, false)
  clipping.endShadows()
  clipping.setGlobalState([], camera)
  clipping.setState(material, camera, true)
  snap()
  // Desligar: um frame extra ligado, depois fora.
  log.push(clipping.init([], false))
  clipping.setState(material, camera, false)
  snap()
  log.push(clipping.init([], false))
  snap()
  return log
}

describe("lean clipping equivalence", () => {
  it("transformed module keeps the live path and drops plane projection", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-clipping") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.module.js").code

    // Morto fora do módulo inteiro.
    expect(out).not.toContain("function projectPlanes")
    expect(out).not.toContain("function resetGlobalState")
    expect(out).not.toContain("viewNormalMatrix")

    const original = extract(
      src,
      "function WebGLClipping( properties ) {",
      "\nfunction WebGLCubeMaps( renderer ) {",
    )
    const lean = extract(
      out,
      "function WebGLClipping() {",
      "\nfunction WebGLCubeMaps( renderer ) {",
    )
    expect(runSequence(instantiate(lean))).toEqual(
      runSequence(instantiate(original)),
    )
  })
})
