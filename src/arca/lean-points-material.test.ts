/**
 * Guarda do leanPointsMaterial (vite.config, Agente 1): aplica
 * o transform no three instalado (depois do leanObjectKinds,
 * como na cadeia da build) e exige o padrão PointsMaterial do
 * construtor de Points, as entradas mortas do mapa shaderIDs
 * e o resíduo do FogExp2 fora, com o caminho vivo intacto —
 * Points com material próprio (estrelas/camadas), shaderIDs
 * depth/basic/lambert/standard e o Fog linear near/far/color.
 * Upgrade do three que mude os marcadores quebra aqui, não na
 * tela.
 */
import { readFileSync } from "node:fs"
import { BufferGeometry, Fog, Points, ShaderMaterial } from "three"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

type Transform = (code: string, id: string) => { code: string }

function plugin(name: string): { transform: Transform } {
  const plugins = (
    config as unknown as { plugins: Array<Record<string, unknown>> }
  ).plugins.flat(Infinity)
  const found = plugins.find((p) => p && p.name === name) as {
    transform: Transform
  }
  expect(found).toBeTruthy()
  return found
}

describe("lean points material equivalence", () => {
  it("default PointsMaterial, dead shaderIDs and FogExp2 residue out", () => {
    const lean = plugin("arca-lean-points-material")
    const kinds = plugin("arca-lean-object-kinds")

    const core = readFileSync(
      "node_modules/three/build/three.core.js",
      "utf8",
    )
    const coreOut = lean.transform(
      core,
      "/node_modules/three/build/three.core.js",
    ).code
    expect(coreOut).toContain("material = null")
    expect(coreOut).not.toMatch(/new PointsMaterial\s*\(/)
    // Vivos: Points e o material que a cena declara.
    for (const live of ["class Points", "class ShaderMaterial"]) {
      expect(coreOut).toContain(live)
    }

    const mod = readFileSync(
      "node_modules/three/build/three.module.js",
      "utf8",
    )
    const modOut = lean.transform(
      kinds.transform(mod, "/node_modules/three/build/three.module.js").code,
      "/node_modules/three/build/three.module.js",
    ).code
    for (const dead of [
      "'distanceRGBA'",
      "PointsMaterial: 'points'",
      "MeshPhongMaterial: 'phong'",
      "MeshToonMaterial: 'toon'",
      "MeshMatcapMaterial: 'matcap'",
      "MeshNormalMaterial: 'normal'",
      "MeshPhysicalMaterial: 'physical'",
      "ShadowMaterial: 'shadow'",
      "fogDensity: { value",
      "uniforms.fogDensity",
    ]) {
      expect(modOut).not.toContain(dead)
    }
    // Vivos: shaderIDs dos materiais da cena/laboratório e o
    // Fog linear inteiro (uniforms + refresh near/far).
    for (const live of [
      "MeshDepthMaterial: 'depth'",
      "MeshBasicMaterial: 'basic'",
      "MeshLambertMaterial: 'lambert'",
      "MeshStandardMaterial: 'physical'",
      "fogNear: { value: 1 }",
      "fogFar: { value: 2000 }",
      "uniforms.fogNear.value = fog.near;",
      "uniforms.fogFar.value = fog.far;",
    ]) {
      expect(modOut).toContain(live)
    }
    expect(modOut.length).toBeLessThan(mod.length)

    // O caminho vivo não depende do padrão: Points nasce com o
    // ShaderMaterial declarado e o Fog linear guarda near/far.
    const material = new ShaderMaterial()
    const points = new Points(new BufferGeometry(), material)
    expect(points.material).toBe(material)
    const fog = new Fog("#1a2331", 85, 440)
    expect(fog.near).toBe(85)
    expect(fog.far).toBe(440)
  })
})
