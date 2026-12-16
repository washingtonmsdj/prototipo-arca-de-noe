/**
 * Guarda do leanToneMapping (vite.config, Agente 1): aplica o
 * transform no three instalado e exige que o pars enxuto seja
 * exatamente o trecho vivo do original (saturate + uniform +
 * RRTAndODTFit + ACESFilmicToneMapping, byte a byte) e que o
 * seletor devolva a mesma string p/ ACES. As outras seis
 * funções são o corte declarado: a guarda do plugin aborta a
 * build se toneMapping/flat/linear aparecer em src/**.
 * Upgrade do three que mude o pars quebra aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

const parsBody = (code: string) => {
  const line = code.match(/^var tonemapping_pars_fragment = "(.*)";$/m)
  expect(line).toBeTruthy()
  return line![1]
}

describe("lean tone mapping equivalence", () => {
  it("transformed pars is the live ACES slice of the original", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-tone-mapping") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.module.js").code

    const original = parsBody(src)
    const lean = parsBody(out)
    const prefix = original.slice(0, original.indexOf("vec3 LinearToneMapping"))
    const aces = original
      .slice(
        original.indexOf("vec3 RRTAndODTFit"),
        original.indexOf("const mat3 LINEAR_REC2020"),
      )
      .replace(/\\n$/, "")
    expect(lean).toBe(prefix + aces)
    expect(lean).toContain("uniform float toneMappingExposure;")
    expect(lean).toContain("vec3 ACESFilmicToneMapping( vec3 color )")
    // Morto fora do pars e do switch (import/export das
    // constantes segue no módulo e sai no tree-shaking).
    for (const dead of [
      "LinearToneMapping", "Reinhard", "Cineon",
      "AgX", "Neutral", "Custom",
      "agxDefaultContrastApprox", "LINEAR_REC2020",
    ]) {
      expect(lean).not.toContain(dead)
    }
    expect(out).not.toContain("case ReinhardToneMapping:")
    // Seletor enxuto: mesma string que o switch original devolve
    // p/ ACESFilmicToneMapping, aviso mantido p/ fora do contrato.
    expect(out).toContain(
      "return 'vec3 ' + functionName + '( vec3 color ) { return ACESFilmicToneMapping( color ); }';",
    )
    expect(out).toContain("Unsupported toneMapping:")
  })
})
