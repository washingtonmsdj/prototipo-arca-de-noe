/**
 * Guarda do leanObjectKinds (vite.config, Agente 1): aplica o
 * transform no three instalado e exige o core enxuto idêntico ao
 * original no que o jogo usa — Frustum.intersectsObject,
 * Raycaster.params de Mesh/Points e Object3D.toJSON de
 * Mesh/Points/InstancedMesh. Sprite/Line/LOD/BatchedMesh são o
 * corte declarado: intersectsSprite some, params perde
 * Line/LOD/Sprite e o módulo perde os ramos/multiDraw deles (a
 * guarda do plugin aborta a build se aparecerem em src/**).
 * Upgrade do three que mude esses ramos quebra aqui, não na tela.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { describe, expect, it } from "vitest"
import * as THREE from "three"
import config from "../../vite.config"

describe("lean object kinds", () => {
  it("transformed three matches original on mesh/points paths", async () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-object-kinds") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const core = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(core, "/node_modules/three/build/three.core.js").code
    expect(out).not.toContain("intersectsSprite")
    expect(out).not.toContain("object.type = 'BatchedMesh'")
    const mod = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const modOut = plugin.transform(mod, "/node_modules/three/build/three.module.js").code
    expect(modOut).not.toContain("renderMultiDraw")
    expect(modOut).not.toContain("object.isSprite")
    expect(modOut).not.toContain("object.isLOD")
    expect(modOut).not.toContain("object.isLine")
    // object.isBatchedMesh do getParameters sai no leanProgramParameters.
    expect(modOut).not.toContain("'batchingTexture'")

    const file = join(tmpdir(), "three-lean-object-kinds.mjs")
    writeFileSync(file, out)
    const lean = (await import(pathToFileURL(file).href)) as typeof THREE

    // Frustum: intersectsObject idêntico dentro/fora; sprite cortado.
    for (const T of [THREE, lean]) {
      const camera = new T.PerspectiveCamera(60, 1, 0.1, 100)
      camera.position.set(0, 0, 10)
      camera.lookAt(0, 0, 0)
      camera.updateMatrixWorld()
      const frustum = new T.Frustum().setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      )
      const inside = new T.Mesh(new T.BoxGeometry(1, 1, 1))
      inside.updateMatrixWorld()
      const outside = new T.Mesh(new T.BoxGeometry(1, 1, 1))
      outside.position.set(0, 0, 50)
      outside.updateMatrixWorld()
      expect(frustum.intersectsObject(inside)).toBe(true)
      expect(frustum.intersectsObject(outside)).toBe(false)
    }
    expect(
      (lean.Frustum.prototype as unknown as Record<string, unknown>).intersectsSprite,
    ).toBeUndefined()

    // Raycaster: params vivos iguais; mortos fora.
    const leanParams = new lean.Raycaster().params as unknown as Record<string, unknown>
    expect(leanParams.Mesh).toEqual({})
    expect(leanParams.Points).toEqual({ threshold: 1 })
    expect(leanParams.Line).toBeUndefined()
    expect(leanParams.LOD).toBeUndefined()
    expect(leanParams.Sprite).toBeUndefined()

    // toJSON: mesh/points/instanced serializam geometria como antes.
    for (const T of [THREE, lean]) {
      const mesh = new T.Mesh(new T.BoxGeometry(1, 2, 3), new T.MeshBasicMaterial())
      const meshJson = mesh.toJSON() as { object: { geometry?: string } }
      expect(typeof meshJson.object.geometry).toBe("string")
      const points = new T.Points(new T.BufferGeometry(), new T.PointsMaterial())
      const pointsJson = points.toJSON() as { object: { geometry?: string } }
      expect(typeof pointsJson.object.geometry).toBe("string")
      const instanced = new T.InstancedMesh(
        new T.BoxGeometry(1, 1, 1),
        new T.MeshBasicMaterial(),
        3,
      )
      const instJson = instanced.toJSON() as {
        object: { type?: string; count?: number }
      }
      expect(instJson.object.type).toBe("InstancedMesh")
      expect(instJson.object.count).toBe(3)
    }
  })
})
