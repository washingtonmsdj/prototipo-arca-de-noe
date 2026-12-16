/**
 * Guarda do leanWireframe (vite.config, Agente 1): aplica o
 * transform no three instalado e exige o caminho vivo
 * idêntico com wireframe sempre false — binding state um só
 * por geometria+programa (mesmo estado na segunda chamada,
 * outro por programa/geometria), release/dispose apagando o
 * VAO do estado colapsado, geometrias sem atributo de
 * arestas, drawRange/modo de triângulos e flatShading sem o
 * termo morto. O corte declarado é o caminho wireframe
 * inteiro (+ setLineWidth, cujo outro chamador é o ramo
 * Line que o leanObjectKinds tira depois): a guarda do
 * plugin aborta a build se `wireframe` aparecer em src/**.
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

describe("lean wireframe equivalence", () => {
  it("transformed module keeps the live path and drops wireframe", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-wireframe") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.module.js").code

    // Morto fora do módulo inteiro.
    expect(out).not.toMatch(/wireframe(?!Geometry)/i) // re-export da classe sai no tree-shaking
    expect(out).not.toContain("function setLineWidth")
    expect(out).not.toContain("lineWidthAvailable")
    expect(out).not.toContain("rangeFactor")
    // Vivo intacto.
    expect(out).toContain("flatShading: ( material.flatShading === true ),")
    expect(out).toContain("let drawStart = drawRange.start;")
    expect(out).toContain("let drawEnd = drawRange.start + drawRange.count;")
    expect(out).toContain("renderer.setMode( _gl.TRIANGLES );")
    expect(out).toContain("get: get,\n\t\tupdate: update\n")

    // Binding state colapsado: mesmo estado p/ geometria+
    // programa, outro p/ programa ou geometria novos — como
    // o stateMap[false] do original.
    const bindingStates: Record<number, Record<number, { object: string }>> = {}
    let vaoCount = 0
    const getBindingState = new Function(
      "bindingStates",
      "createBindingState",
      "createVertexArrayObject",
      extract(out, "\tfunction getBindingState(", "\n\tfunction createBindingState(")
        + "\nreturn getBindingState;",
    )(
      bindingStates,
      (vao: string) => ({ object: vao }),
      () => `vao-${++vaoCount}`,
    ) as (geometry: { id: number }, program: { id: number }) => { object: string }
    const first = getBindingState({ id: 1 }, { id: 10 })
    expect(getBindingState({ id: 1 }, { id: 10 })).toBe(first)
    expect(getBindingState({ id: 1 }, { id: 11 })).not.toBe(first)
    expect(getBindingState({ id: 2 }, { id: 10 })).not.toBe(first)
    expect(vaoCount).toBe(3)

    // Release/dispose apagam o VAO do estado colapsado e
    // limpam o mapa, como os loops stateMap do original.
    const deleted: string[] = []
    const release = new Function(
      "bindingStates",
      "deleteVertexArrayObject",
      "reset",
      extract(out, "\tfunction dispose() {\n\n\t\treset();", "\n\tfunction reset() {")
        + "\nreturn { dispose, releaseStatesOfGeometry, releaseStatesOfProgram };",
    )(bindingStates, (vao: string) => deleted.push(vao), () => {}) as {
      dispose: () => void
      releaseStatesOfGeometry: (geometry: { id: number }) => void
      releaseStatesOfProgram: (program: { id: number }) => void
    }
    release.releaseStatesOfProgram({ id: 11 })
    expect(deleted).toEqual(["vao-2"])
    expect(bindingStates[1][11]).toBeUndefined()
    expect(bindingStates[1][10]).toBe(first)
    release.releaseStatesOfGeometry({ id: 2 })
    expect(deleted).toEqual(["vao-2", "vao-3"])
    expect(bindingStates[2]).toBeUndefined()
    release.dispose()
    expect(deleted).toEqual(["vao-2", "vao-3", "vao-1"])
    expect(bindingStates).toEqual({})
  })
})
