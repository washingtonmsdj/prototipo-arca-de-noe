/**
 * Guarda do leanSetProgramResidue (vite.config, Agente 1):
 * aplica o transform (depois do leanObjectKinds, como na cadeia
 * da build) no three instalado e exige que os ramos mortos de
 * skinning/morph/envMap/tangentes saiam do setProgram e os
 * vivos fiquem — instancing/instancingColor, fog, vertexAlphas,
 * toneMapping e receiveShadow seguem pelo mesmo caminho.
 * Upgrade do three que renomeie esses ramos quebra aqui, não
 * na tela.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

type TransformPlugin = {
  transform: (code: string, id: string) => { code: string }
}

describe("lean set program residue equivalence", () => {
  it("dead skinning/morph/env branches out, live ones untouched", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const find = (name: string) =>
      plugins.find((p) => p && p.name === name) as TransformPlugin
    const plugin = find("arca-lean-set-program-residue")
    expect(plugin).toBeTruthy()
    const id = "/node_modules/three/build/three.module.js"
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    // Mesma ordem da cadeia da build p/ os cortes vizinhos
    // (refresh envMap e parâmetro skinning já saíram antes).
    let out = src
    for (const name of [
      "arca-lean-material-uniforms",
      "arca-lean-program-parameters",
      "arca-lean-object-kinds",
      "arca-lean-set-program-residue",
    ]) {
      const step = find(name)
      expect(step).toBeTruthy()
      out = step.transform(out, id).code
    }

    for (const dead of [
      "isSkinnedMesh",
      "morphtargets.update",
      "new WebGLMorphtargets",
      "materialProperties.skinning",
      "materialProperties.morphTargets",
      "materialProperties.instancingMorph",
      "materialProperties.vertexTangents",
      "materialProperties.envMap",
      "isMeshGouraudMaterial",
      "environmentIntensity",
      "skeleton.update()",
    ]) {
      expect(src).toContain(dead)
      expect(out).not.toContain(dead)
    }
    // Vivos: troca de programa e uniforms que a cena usa.
    for (const live of [
      "materialProperties.fog = scene.fog;",
      "materialProperties.instancing = parameters.instancing;",
      "materialProperties.instancingColor = parameters.instancingColor;",
      "materialProperties.vertexAlphas = parameters.vertexAlphas;",
      "materialProperties.toneMapping = parameters.toneMapping;",
      "const vertexAlphas = material.vertexColors === true",
      "materialProperties.instancingColor === true && object.instanceColor === null",
      "materialProperties.toneMapping !== toneMapping",
      "materialProperties.receiveShadow !== object.receiveShadow",
      "p_uniforms.setValue( _gl, 'receiveShadow', object.receiveShadow );",
      "attributes.update( object.instanceMatrix, gl.ARRAY_BUFFER );",
      "return buffergeometry;",
    ]) {
      expect(out).toContain(live)
    }
    expect(out.length).toBeLessThan(src.length)
    expect(out).toContain("function setProgram( camera, scene, geometry, material, object )")
  })
})
