/**
 * Guarda do leanJsonSerialization (vite.config, Agente 1):
 * aplica o transform no three instalado e exige que os
 * métodos `toJSON`/`fromJSON` das classes saiam e o resto
 * fique — inclusive `copy`/`clone`, que cena e laboratório
 * usam. Upgrade do three que crie chamador interno vivo
 * quebra aqui (o transform aborta), não na tela.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

describe("lean json serialization equivalence", () => {
  it("toJSON/fromJSON methods out, live neighbours untouched", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-json-serialization") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code

    // Definições de método somem (instância e estático).
    expect(src).toMatch(/\n\ttoJSON\(/)
    expect(out).not.toMatch(/\n\t(static )?(toJSON|fromJSON)\(/)
    // Vivos: cópia/clone e o miolo das classes retidas.
    for (const live of [
      "class Object3D", "class BufferGeometry", "class Material",
      "class MeshStandardMaterial", "class InstancedMesh",
    ]) {
      expect(out).toContain(live)
    }
    expect(out).toMatch(/\n\tcopy\(/)
    expect(out).toMatch(/\n\tclone\(/)
    // Só os métodos saem: o módulo encolhe sem sumir.
    expect(out.length).toBeLessThan(src.length)
    expect(out.length).toBeGreaterThan(src.length * 0.9)
  })
})
