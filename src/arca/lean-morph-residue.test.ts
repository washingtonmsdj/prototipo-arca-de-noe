/**
 * Guarda do leanMorphResidue (vite.config, Agente 1): aplica
 * o transform no three instalado e exige o resíduo de morph
 * e o raycast de Points fora, com o caminho vivo intacto —
 * raycast de Mesh (colisão), bounds, copy e os campos
 * morphAttributes/morphTargetsRelative que merge e renderer
 * leem. Sem morph nenhum (loader recusa targets, guardas do
 * plugin abortam a build se aparecer), updateMorphTargets já
 * era no-op e getVertexPosition já era só o
 * fromBufferAttribute. Upgrade do three que mude os
 * marcadores quebra aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

describe("lean morph residue equivalence", () => {
  it("morph residue and Points raycast out, live neighbours untouched", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-morph-residue") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code

    // Morto fora: helper do raycast de Points e ramos morph.
    expect(out).not.toContain("function testPoint")
    expect(out).not.toContain("morphAttributesPosition")
    expect(out).not.toContain("_morphA")
    // Substitutos inertes/lean no lugar, superfície mantida.
    expect(out).toContain("updateMorphTargets() {}")
    expect(out).toContain("raycast() {}")
    expect(out).toContain(
      "getVertexPosition(index, target) {return target.fromBufferAttribute("
      + "this.geometry.attributes.position, index)}",
    )
    // Vivos: raycast da colisão, bounds, copy e campos lidos.
    for (const live of [
      "class Mesh", "class Points", "class BufferGeometry",
      "_computeIntersections", "computeBoundingBox()",
      "computeBoundingSphere()", "this.morphAttributes = {}",
      "this.morphTargetsRelative = false",
      "this.morphTargetDictionary = undefined",
      "this.morphTargetInfluences = undefined",
    ]) {
      expect(out).toContain(live)
    }
    expect(out.length).toBeLessThan(src.length)
    expect(out.length).toBeGreaterThan(src.length * 0.9)

    // Sem morph, o original já devolvia só o atributo — o
    // substituto é essa mesma leitura.
    const geometry = new BufferGeometry()
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute([1, 2, 3, 4, 5, 6], 3),
    )
    const mesh = new Mesh(geometry)
    expect(mesh.morphTargetInfluences).toBeUndefined()
    expect(mesh.morphTargetDictionary).toBeUndefined()
    const target = new Vector3()
    mesh.getVertexPosition(1, target)
    expect(target.toArray()).toEqual([4, 5, 6])
    expect(
      new Vector3().fromBufferAttribute(geometry.attributes.position, 1)
        .toArray(),
    ).toEqual([4, 5, 6])
  })
})
