// Agente 4 (2026-12-16): os scripts QA de navegador liam env com
// Number(...) direto — QA_FRAME_P95_MS=abc virava NaN e o orçamento
// strict nunca reprovava (comparação com NaN é sempre falsa);
// QA_FRAME_STRICT=sim caía no modo aviso com exit 0; argumento
// desconhecido era ignorado. Config inválida é erro de uso (exit 2),
// nunca gate verde sem medir.
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  assertNoQaArgs,
  parseQaBoolEnv,
  parseQaChoiceEnv,
  parseQaNumberEnv,
  parseQaFlagArgs,
  parseQaPathEnv,
} from "./qa-env.mjs"

describe("qa-env: config inválida não vira falso verde", () => {
  it("número: padrão sem env, valor válido passa, lixo reprova", () => {
    expect(parseQaNumberEnv({}, "QA_X_MS", 50, { min: 1, max: 1000 })).toBe(50)
    expect(parseQaNumberEnv({ QA_X_MS: "80" }, "QA_X_MS", 50, { min: 1, max: 1000 })).toBe(80)
    for (const bad of ["abc", "", " ", "NaN", "Infinity", "0", "-5", "1001", "50ms"])
      expect(
        () => parseQaNumberEnv({ QA_X_MS: bad }, "QA_X_MS", 50, { min: 1, max: 1000 }),
        bad,
      ).toThrow(/QA_X_MS/)
  })

  it("booleano: só 0/1; digitado errado não vira modo aviso", () => {
    expect(parseQaBoolEnv({}, "QA_X")).toBe(false)
    expect(parseQaBoolEnv({ QA_X: "0" }, "QA_X")).toBe(false)
    expect(parseQaBoolEnv({ QA_X: "1" }, "QA_X")).toBe(true)
    for (const bad of ["sim", "true", "", "2"])
      expect(() => parseQaBoolEnv({ QA_X: bad }, "QA_X"), bad).toThrow(/QA_X/)
  })

  it("escolha: fora do conjunto reprova em vez de cair no padrão do jogo", () => {
    const allowed = ["baixa", "media", "alta"]
    expect(parseQaChoiceEnv({}, "QA_Q", "alta", allowed)).toBe("alta")
    expect(parseQaChoiceEnv({ QA_Q: "baixa" }, "QA_Q", "alta", allowed)).toBe("baixa")
    expect(() => parseQaChoiceEnv({ QA_Q: "ultra" }, "QA_Q", "alta", allowed))
      .toThrow(/QA_Q/)
  })

  it("caminho: ausente usa padrão, válido passa, vazio não vira raiz do repo", () => {
    expect(parseQaPathEnv({}, "QA_X_DIST", "/repo/dist")).toBe("/repo/dist")
    expect(parseQaPathEnv({ QA_X_DIST: "/tmp/dist-x" }, "QA_X_DIST", "/repo/dist"))
      .toBe("/tmp/dist-x")
    for (const bad of ["", " ", "  \t"])
      expect(() => parseQaPathEnv({ QA_X_DIST: bad }, "QA_X_DIST", "/repo/dist"), bad)
        .toThrow(/QA_X_DIST/)
    const smoke = readFileSync(
      new URL("./qa-smoke-producao.mjs", import.meta.url), "utf8")
    expect(smoke).toContain("parseQaPathEnv(process.env, \"QA_SMOKE_PRODUCAO_DIST\"")
  })

  it("argumento desconhecido reprova; nenhum argumento passa", () => {
    expect(() => assertNoQaArgs([], "qa-x")).not.toThrow()
    expect(() => assertNoQaArgs(["--strict"], "qa-x")).toThrow(/--strict/)
  })

  it("flags: --chek não regenera GLB achando que confere", () => {
    const allowed = ["--check", "--force"]
    expect([...parseQaFlagArgs([], allowed, "optimize-assets")]).toEqual([])
    expect([...parseQaFlagArgs(["--check"], allowed, "optimize-assets")])
      .toEqual(["--check"])
    for (const bad of [["--chek"], ["--force=true"], ["check"], ["--check", "--check"]])
      expect(() => parseQaFlagArgs(bad, allowed, "optimize-assets"), bad.join(" "))
        .toThrow(/optimize-assets/)
    const src = readFileSync(
      new URL("./optimize-assets.mjs", import.meta.url), "utf8")
    expect(src).toContain("parseQaFlagArgs(")
    expect(src).not.toMatch(/process\.argv\.includes/)
  })

  it("os quatro scripts de navegador usam a régua estrita", () => {
    for (const file of [
      "qa-smoke-arca.mjs", "qa-flow-arca.mjs",
      "qa-frame-arca.mjs", "qa-smoke-producao.mjs",
    ]) {
      const src = readFileSync(new URL(`./${file}`, import.meta.url), "utf8")
      expect(src, file).toContain("qa-env.mjs")
      expect(src, file).toContain("assertNoQaArgs")
      expect(src, file).not.toMatch(/Number\(process\.env\.QA_/)
    }
  })
})
