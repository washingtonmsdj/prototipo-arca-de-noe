/**
 * Guarda do leanColorManagement (vite.config, Agente 1):
 * aplica o transform no three instalado e exige o
 * ColorManagement enxuto idêntico ao original nos três
 * espaços vivos (sRGB, sRGB-linear e nenhum) — conversão
 * nos dois sentidos, desligado, primárias/transferência/
 * luminância, matriz de codificação (identidade, a menos
 * do sinal do zero), drawingBuffer/unpack sRGB e os
 * deprecados com o mesmo aviso. O corte declarado é
 * definir espaço novo: `define()` vira erro nomeado (a
 * guarda do plugin aborta a build se ColorManagement,
 * espaço fora dos três ou `legacy` no Canvas aparecer em
 * src/**). Upgrade do three que mude os marcadores quebra
 * aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import { Color, Matrix3, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

type ColorManagement = {
  enabled: boolean
  workingColorSpace: string
  spaces: Record<string, { primaries: number[]; transfer: string }>
  convert: (c: Color, src: string, tgt: string) => Color
  workingToColorSpace: (c: Color, tgt: string) => Color
  colorSpaceToWorking: (c: Color, src: string) => Color
  getPrimaries: (cs: string) => number[]
  getTransfer: (cs: string) => string
  getToneMappingMode: (cs: string) => string
  getLuminanceCoefficients: (t: Vector3, cs?: string) => Vector3
  define: (spaces: Record<string, unknown>) => void
  _getMatrix: (m: Matrix3, src: string, tgt: string) => Matrix3
  _getDrawingBufferColorSpace: (cs: string) => string
  _getUnpackColorSpace: (cs?: string) => string
  fromWorkingColorSpace: (c: Color, tgt: string) => Color
  toWorkingColorSpace: (c: Color, src: string) => Color
}

function extract(code: string, startMarker: string, endMarker: string) {
  const start = code.indexOf(startMarker)
  const end = code.indexOf(endMarker, start)
  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  return code.slice(start, end + endMarker.length)
}

function instantiate(region: string, transfers: string) {
  const warnings: string[] = []
  const factory = new Function(
    "Matrix3",
    "LinearSRGBColorSpace",
    "SRGBColorSpace",
    "LinearTransfer",
    "SRGBTransfer",
    "NoColorSpace",
    "warnOnce",
    `${transfers}\n${region}\nreturn ColorManagement;`,
  ) as (...args: unknown[]) => ColorManagement
  const cm = factory(
    Matrix3,
    "srgb-linear",
    "srgb",
    "linear",
    "srgb",
    "",
    (m: string) => warnings.push(m),
  )
  return { cm, warnings }
}

function runSequence(cm: ColorManagement) {
  const log: unknown[] = []
  const snap = (c: Color) => log.push([c.r, c.g, c.b])
  log.push(cm.enabled, cm.workingColorSpace)
  snap(cm.convert(new Color(0.5, 0.25, 0.75), "srgb", "srgb-linear"))
  snap(cm.convert(new Color(0.5, 0.25, 0.75), "srgb-linear", "srgb"))
  snap(cm.convert(new Color(0.5, 0.25, 0.75), "srgb", "srgb"))
  snap(cm.convert(new Color(0.5, 0.25, 0.75), "", "srgb"))
  snap(cm.convert(new Color(0.5, 0.25, 0.75), "srgb", ""))
  snap(cm.workingToColorSpace(new Color(0.2, 0.4, 0.6), "srgb"))
  snap(cm.colorSpaceToWorking(new Color(0.2, 0.4, 0.6), "srgb"))
  cm.enabled = false
  snap(cm.convert(new Color(0.5, 0.25, 0.75), "srgb", "srgb-linear"))
  cm.enabled = true
  log.push(cm.getPrimaries("srgb"), cm.getPrimaries("srgb-linear"))
  log.push(
    cm.getTransfer("srgb"),
    cm.getTransfer("srgb-linear"),
    cm.getTransfer(""),
  )
  log.push(cm.getToneMappingMode("srgb"), cm.getToneMappingMode("srgb-linear"))
  const lum = cm.getLuminanceCoefficients(new Vector3())
  log.push([lum.x, lum.y, lum.z])
  for (const tgt of ["srgb", "srgb-linear"]) {
    const m = cm._getMatrix(new Matrix3(), "srgb-linear", tgt)
    // Identidade na régua do shader (toFixed(4), -0.0000 some).
    log.push(m.elements.map((v) => Number(v.toFixed(4)) + 0))
  }
  log.push(
    cm._getDrawingBufferColorSpace("srgb"),
    cm._getDrawingBufferColorSpace("srgb-linear"),
    cm._getUnpackColorSpace(),
  )
  log.push(cm.spaces["srgb"].transfer, cm.spaces["srgb-linear"].transfer)
  snap(cm.fromWorkingColorSpace(new Color(0.2, 0.4, 0.6), "srgb"))
  snap(cm.toWorkingColorSpace(new Color(0.2, 0.4, 0.6), "srgb"))
  return log
}

describe("lean color management equivalence", () => {
  it("transformed module keeps srgb/linear and drops XYZ spaces", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-color-management") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code

    expect(out).not.toContain("createColorManagement")
    expect(out).not.toContain("LINEAR_REC709_TO_XYZ")
    expect(out).not.toContain("XYZ_TO_LINEAR_REC709")

    const endMarker =
      "const ColorManagement = /*@__PURE__*/ createColorManagement();"
    const original = extract(src, "const LINEAR_REC709_TO_XYZ", endMarker)
    const lean = extract(out, "const _rec709Primaries", "};")
    const transfers =
      extract(src, "function SRGBToLinear", "}\n")
      + "\n"
      + extract(src, "function LinearToSRGB", "}\n")

    const a = instantiate(original, transfers)
    const b = instantiate(lean, transfers)
    expect(runSequence(b.cm)).toEqual(runSequence(a.cm))
    expect(b.warnings).toEqual(a.warnings)
    // Corte declarado: espaço novo não entra em silêncio.
    expect(() => b.cm.define({})).toThrow(/define\(\) fora da saída enxuta/)
  })
})
