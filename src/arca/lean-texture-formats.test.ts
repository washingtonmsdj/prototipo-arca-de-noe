/**
 * Guarda do leanTextureFormats (vite.config, Agente 1): aplica
 * o transform no three instalado e exige convert/getInternalFormat
 * enxutos idênticos aos originais no caminho vivo (RGBA +
 * UnsignedByte c/ e sem sRGB, depth/depth-stencil, fallback
 * gl[p], internalFormat válido/inexistente) — e o corte
 * declarado fora (formatos comprimidos). Upgrade do three que
 * renomeie marcador quebra aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import {
  DepthFormat,
  DepthStencilFormat,
  LinearTransfer,
  NoColorSpace,
  RGBAFormat,
  SRGBColorSpace,
  SRGBTransfer,
  UnsignedByteType,
  UnsignedInt248Type,
  UnsignedIntType,
} from "three"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

const gl = {
  UNSIGNED_BYTE: 5121,
  UNSIGNED_INT: 5125,
  UNSIGNED_INT_24_8: 34042,
  RGBA: 6408,
  DEPTH_COMPONENT: 6402,
  DEPTH_STENCIL: 34041,
  RGBA8: 32856,
  SRGB8_ALPHA8: 35907,
}
const ColorManagement = {
  getTransfer: (colorSpace: string) =>
    colorSpace === SRGBColorSpace ? SRGBTransfer : LinearTransfer,
}
const extensions = { get: () => null }

function extract(code: string, startMarker: string, endMarker: string) {
  const start = code.indexOf(startMarker)
  const end = code.indexOf(endMarker, start)
  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  return code.slice(start, end)
}

function loadConvert(code: string) {
  const body = extract(
    code,
    "\tfunction convert(",
    "\n\treturn { convert: convert };",
  )
  const factory = new Function(
    "gl",
    "extensions",
    "ColorManagement",
    "NoColorSpace",
    "SRGBTransfer",
    "UnsignedByteType",
    "UnsignedIntType",
    "UnsignedInt248Type",
    "RGBAFormat",
    "DepthFormat",
    "DepthStencilFormat",
    // Formatos/tipos mortos só existem no original; no enxuto
    // os parâmetros ficam sem uso.
    "UnsignedShort4444Type",
    "UnsignedShort5551Type",
    "UnsignedInt5999Type",
    "UnsignedInt101111Type",
    "ByteType",
    "ShortType",
    "UnsignedShortType",
    "IntType",
    "FloatType",
    "HalfFloatType",
    "AlphaFormat",
    "RGBFormat",
    "RedFormat",
    "RedIntegerFormat",
    "RGFormat",
    "RGIntegerFormat",
    "RGBAIntegerFormat",
    "RGB_S3TC_DXT1_Format",
    "RGBA_S3TC_DXT1_Format",
    "RGBA_S3TC_DXT3_Format",
    "RGBA_S3TC_DXT5_Format",
    "RGB_PVRTC_4BPPV1_Format",
    "RGB_PVRTC_2BPPV1_Format",
    "RGBA_PVRTC_4BPPV1_Format",
    "RGBA_PVRTC_2BPPV1_Format",
    "RGB_ETC1_Format",
    "RGB_ETC2_Format",
    "RGBA_ETC2_EAC_Format",
    "RGBA_ASTC_4x4_Format",
    "RGBA_ASTC_5x4_Format",
    "RGBA_ASTC_5x5_Format",
    "RGBA_ASTC_6x5_Format",
    "RGBA_ASTC_6x6_Format",
    "RGBA_ASTC_8x5_Format",
    "RGBA_ASTC_8x6_Format",
    "RGBA_ASTC_8x8_Format",
    "RGBA_ASTC_10x5_Format",
    "RGBA_ASTC_10x6_Format",
    "RGBA_ASTC_10x8_Format",
    "RGBA_ASTC_10x10_Format",
    "RGBA_ASTC_12x10_Format",
    "RGBA_ASTC_12x12_Format",
    "RGBA_BPTC_Format",
    "RGB_BPTC_SIGNED_Format",
    "RGB_BPTC_UNSIGNED_Format",
    "RED_RGTC1_Format",
    "SIGNED_RED_RGTC1_Format",
    "RED_GREEN_RGTC2_Format",
    "SIGNED_RED_GREEN_RGTC2_Format",
    `${body}\nreturn convert;`,
  )
  const dead = Array.from({ length: 49 }, (_, i) => 9000 + i)
  return factory(
    gl,
    extensions,
    ColorManagement,
    NoColorSpace,
    SRGBTransfer,
    UnsignedByteType,
    UnsignedIntType,
    UnsignedInt248Type,
    RGBAFormat,
    DepthFormat,
    DepthStencilFormat,
    ...dead,
  ) as (p: unknown, colorSpace?: string) => unknown
}

function loadInternalFormat(code: string) {
  const body = extract(
    code,
    "\tfunction getInternalFormat(",
    "\n\tfunction getInternalDepthFormat(",
  )
  const factory = new Function(
    "_gl",
    "extensions",
    "ColorManagement",
    "LinearTransfer",
    "SRGBTransfer",
    `${body}\nreturn getInternalFormat;`,
  )
  return factory(gl, extensions, ColorManagement, LinearTransfer, SRGBTransfer) as (
    name: string | null,
    glFormat: number,
    glType: number,
    colorSpace: string,
    forceLinear?: boolean,
  ) => unknown
}

describe("lean texture formats equivalence", () => {
  it("live convert/internalFormat identical, compressed cut declared", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-texture-formats") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.module.js").code

    expect(src).toContain("COMPRESSED_RGB_S3TC_DXT1_EXT")
    expect(out).not.toContain("COMPRESSED_")
    expect(out.length).toBeLessThan(src.length)

    const convertBefore = loadConvert(src)
    const convertAfter = loadConvert(out)
    for (const [p, colorSpace] of [
      [UnsignedByteType, undefined],
      [UnsignedIntType, undefined],
      [UnsignedInt248Type, undefined],
      [RGBAFormat, SRGBColorSpace],
      [RGBAFormat, NoColorSpace],
      [DepthFormat, undefined],
      [DepthStencilFormat, undefined],
      ["RGBA", undefined],
      ["formato-inexistente", undefined],
    ] as const) {
      expect(convertAfter(p, colorSpace)).toBe(convertBefore(p, colorSpace))
    }

    const internalBefore = loadInternalFormat(src)
    const internalAfter = loadInternalFormat(out)
    for (const args of [
      [null, gl.RGBA, gl.UNSIGNED_BYTE, SRGBColorSpace, false],
      [null, gl.RGBA, gl.UNSIGNED_BYTE, NoColorSpace, false],
      [null, gl.RGBA, gl.UNSIGNED_BYTE, SRGBColorSpace, true],
      ["RGBA8", gl.RGBA, gl.UNSIGNED_BYTE, NoColorSpace, false],
      ["formato-inexistente", gl.RGBA, gl.UNSIGNED_BYTE, NoColorSpace, false],
    ] as const) {
      const call = args as unknown as Parameters<typeof internalAfter>
      expect(internalAfter(...call)).toBe(internalBefore(...call))
    }
  })
})
