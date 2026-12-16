/**
 * Guarda do leanShadowChunk (vite.config, Agente 1): aplica o
 * transform no three instalado e exige que o pars enxuto seja
 * exatamente o trecho vivo do original (structs guardados +
 * texture2DCompare + getShadow com o ramo PCFSoft
 * desempacotado, byte a byte) e que o seletor de tipo devolva
 * PCF_SOFT. PCF de 17 taps, VSM, basic e o par
 * cubeToUV/getPointShadow são o corte declarado: a guarda do
 * plugin aborta a build se tipo morto, shadowMap.type ou
 * shadows em string/objeto aparecer em src/**. Upgrade do
 * three que mude o pars quebra aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

const parsBody = (code: string) => {
  const line = code.match(/^var shadowmap_pars_fragment = "(.*)";$/m)
  expect(line).toBeTruthy()
  return line![1]
}

describe("lean shadow chunk equivalence", () => {
  it("transformed pars is the live PCFSoft slice of the original", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-shadow-chunk") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.module.js").code

    const original = parsBody(src)
    const lean = parsBody(out)
    const softMarker = "\\t\\t#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\\n"
    const expected =
      original.slice(0, original.indexOf("\\tvec2 texture2DDistribution"))
      + original.slice(
        original.indexOf("\\tfloat getShadow("),
        original.indexOf("\\t\\t#if defined( SHADOWMAP_TYPE_PCF )"),
      )
      + original.slice(
        original.indexOf(softMarker) + softMarker.length,
        original.indexOf("\\t\\t#elif defined( SHADOWMAP_TYPE_VSM )"),
      )
      + original.slice(
        original.indexOf(
          "\\t\\t}\\n\\t\\treturn mix( 1.0, shadow, shadowIntensity );",
        ),
        original.indexOf("\\tvec2 cubeToUV("),
      )
      + "#endif"
    expect(lean).toBe(expected)
    expect(lean).toContain("uniform DirectionalLightShadow directionalLightShadows")
    expect(lean).toContain("float texture2DCompare(")
    expect(lean).toContain("float getShadow(")
    expect(lean).toContain("( 1.0 / 9.0 )")
    // Morto fora do pars e do seletor (import/export das
    // constantes segue no módulo e sai no tree-shaking).
    for (const dead of [
      "VSMShadow", "cubeToUV", "getPointShadow",
      "texture2DDistribution", "SHADOWMAP_TYPE_VSM",
      "SHADOWMAP_TYPE_BASIC", "( 1.0 / 17.0 )",
    ]) {
      expect(lean).not.toContain(dead)
    }
    expect(out).not.toContain("SHADOWMAP_TYPE_BASIC")
    expect(out).toContain("return 'SHADOWMAP_TYPE_PCF_SOFT';")
  })
})
