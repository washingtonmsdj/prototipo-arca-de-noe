import { describe, expect, it } from "vitest"
import { MeshStandardMaterial } from "three"
import { createWoodMaterial, inheritGlbMaterialTraits } from "./wood-material"

/**
 * Prova da madeira procedural (frente 1, rodada 4): os GLBs não têm UV,
 * então o veio entra por injeção no shader padrão — sem asset, sem draw
 * call extra. Aqui travamos o contrato da injeção (chunks substituídos,
 * uniforms, cache key por variante/espaço) sem precisar de GPU.
 */

function compile(material: ReturnType<typeof createWoodMaterial>) {
  const shader = {
    uniforms: {} as Record<string, { value: number }>,
    vertexShader: "#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>",
    fragmentShader: "#include <map_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>",
  }
  material.onBeforeCompile(shader as never, null as never)
  return shader
}

describe("createWoodMaterial", () => {
  it("injeta veio triplanar em metros e variação de rugosidade", () => {
    const shader = compile(createWoodMaterial({ color: "#89613e" }))
    // vWoodPos/vWoodNormal encurtados p/ v7/v8 pelo mapa GLSL do
    // vite.config (vertex e fragment recebem o mesmo mapa).
    expect(shader.vertexShader).toContain("varying vec3 v7")
    expect(shader.fragmentShader).toContain("varying vec3 v7")
    // GLSL sai compactado pelo plugin do vite.config (também no vitest).
    expect(shader.vertexShader).toContain("modelMatrix*w4")
    // Regressão do compactador: diretiva sempre no início da linha e
    // declarações injetadas terminam com \n antes do shader do three.
    expect(shader.vertexShader).toMatch(/\n#ifdef USE_INSTANCING\n/)
    expect(shader.vertexShader).toMatch(/\n#endif\n/)
    expect(shader.vertexShader).not.toMatch(/uWoodLocal;#/)
    expect(shader.fragmentShader).toContain("wt")
    // tint/woodW encurtados p/ ti/ww pelo mesmo mapa GLSL.
    expect(shader.fragmentShader).toContain("diffuseColor.rgb*=ti")
    expect(shader.fragmentShader).toContain("vec3 ww=")
    expect(shader.fragmentShader).toContain("roughnessFactor=clamp(roughnessFactor+gd")
    expect(shader.uniforms.uWoodLocal.value).toBe(0)
    expect(shader.uniforms.uWoodBetume.value).toBe(0)
  })

  it("rugosidade do betume segue o peso triplanar de cada projeção", () => {
    const shader = compile(createWoodMaterial({ color: "#38291e", variant: "betume" }))
    // As três projeções sempre executam; sem peso, o delta somava
    // 3× e a base 0,9 podia cair no piso 0,05 (betume como verniz),
    // com mancha das projeções que nem aparecem na face.
    expect(shader.fragmentShader).toMatch(/bt\([^)]*ww\.x\)/)
    expect(shader.fragmentShader).toMatch(/bt\([^)]*ww\.y\)/)
    expect(shader.fragmentShader).toMatch(/bt\([^)]*ww\.z\)/)
    expect(shader.fragmentShader).toMatch(/gd\+=[a-zA-Z_$][\w$]*\*mix\(/)
  })

  it("detalhe fino da tábua some com o footprint do pixel (sem moiré)", () => {
    const shader = compile(createWoodMaterial({ color: "#89613e" }))
    // Junta de 0,019 m e linhas de crescimento de 0,066 m viram
    // subpixel a ~15-30 m (Deck/DPR adaptativo): sem fade por
    // fwidth, o casco de 135 m cintila/moiré de longe e de esguelha.
    // O fade preserva a média (junta escura vira o tom médio dela),
    // então de perto nada muda e de longe não clareia.
    expect(shader.fragmentShader).toContain("fwidth(v7)")
    expect(shader.fragmentShader).toMatch(/gf=1\.-smoothstep\(/)
    expect(shader.fragmentShader).toMatch(/gp=1\.-smoothstep\(/)
    expect(shader.fragmentShader).toMatch(/mix\(\.97,mix\(\.42,1\.,/)
  })

  it("betume e espaço local (porta) têm uniform e cache key próprios", () => {
    const betume = createWoodMaterial({ color: "#38291e", variant: "betume" })
    const porta = createWoodMaterial({ color: "#89613e", localSpace: true })
    const casco = createWoodMaterial({ color: "#89613e" })
    expect(compile(betume).uniforms.uWoodBetume.value).toBe(1)
    expect(compile(porta).uniforms.uWoodLocal.value).toBe(1)
    const keys = new Set([betume, porta, casco].map((m) => m.customProgramCacheKey()))
    expect(keys.size).toBe(3)
  })

  // Conversão GLB→madeira (Agente 1): o loader preserva alphaMode/
  // emissive do glTF e o join separa por eles, mas a troca p/ madeira
  // só herdava vertexColors/flatShading — material BLEND/MASK/emissivo
  // do próximo asset viraria madeira opaca sem brilho em silêncio.
  it("herda alpha/emissive/cor de vértice do material do GLB", () => {
    const source = new MeshStandardMaterial({
      transparent: true, opacity: 0.4, alphaTest: 0.25,
      depthWrite: false, emissive: "#ff9a3c", emissiveIntensity: 1.7,
    })
    source.vertexColors = true
    source.flatShading = true
    const wood = inheritGlbMaterialTraits(
      createWoodMaterial({ color: "#89613e" }), source)
    expect(wood.transparent).toBe(true)
    expect(wood.opacity).toBe(0.4)
    expect(wood.alphaTest).toBe(0.25)
    expect(wood.depthWrite).toBe(false)
    expect(wood.emissive.getHexString()).toBe("ff9a3c")
    expect(wood.emissiveIntensity).toBe(1.7)
    expect(wood.vertexColors).toBe(true)
    expect(wood.flatShading).toBe(true)
    // Fonte opaca comum (GLBs atuais): nada muda.
    const plain = inheritGlbMaterialTraits(
      createWoodMaterial({ color: "#89613e" }), new MeshStandardMaterial())
    expect(plain.transparent).toBe(false)
    expect(plain.opacity).toBe(1)
    expect(plain.alphaTest).toBe(0)
    expect(plain.depthWrite).toBe(true)
    expect(plain.emissiveIntensity).toBe(1)
  })
})
