/**
 * Guarda do leanMathUtils (vite.config, Agente 1): aplica o
 * transform no three instalado e exige o objeto MathUtils só
 * com clamp/lerp/degToRad (as únicas que src/** chama), as 21
 * propriedades mortas fora da declaração e as funções de uso
 * interno solto (generateUUID/denormalize/euclideanModulo)
 * ainda definidas — quem as remove da saída é o tree-shaking
 * só quando ninguém mais referencia. Upgrade do three que
 * mude o conjunto quebra aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import { MathUtils } from "three"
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

describe("lean math utils equivalence", () => {
  it("MathUtils keeps only clamp/lerp/degToRad, internal helpers stay", () => {
    const lean = plugin("arca-lean-math-utils")
    const core = readFileSync(
      "node_modules/three/build/three.core.js",
      "utf8",
    )
    const out = lean.transform(
      core,
      "/node_modules/three/build/three.core.js",
    ).code
    expect(out).toContain(
      "const MathUtils = { clamp: clamp, lerp: lerp, degToRad: degToRad };",
    )
    for (const dead of [
      "DEG2RAD", "RAD2DEG", "generateUUID", "euclideanModulo",
      "mapLinear", "inverseLerp", "damp", "pingpong", "smoothstep",
      "smootherstep", "randInt", "randFloat", "randFloatSpread",
      "seededRandom", "radToDeg", "isPowerOfTwo", "ceilPowerOfTwo",
      "floorPowerOfTwo", "setQuaternionFromProperEuler",
      "denormalize", "normalize",
    ]) {
      expect(out).not.toContain(`${dead}: ${dead}`)
    }
    // Funções de uso interno solto não são apagadas pelo
    // transform (uuid dos objetos, atributo normalizado, HSL).
    for (const live of [
      "function generateUUID(",
      "function denormalize(",
      "function euclideanModulo(",
      "function clamp(",
      "function lerp(",
      "function degToRad(",
    ]) {
      expect(out).toContain(live)
    }
    // As três vivas seguem as do three inteiro (dev/testes).
    expect(MathUtils.clamp(2, 0, 1)).toBe(1)
    expect(MathUtils.lerp(0, 10, 0.25)).toBe(2.5)
    expect(MathUtils.degToRad(180)).toBeCloseTo(Math.PI)
  })
})
