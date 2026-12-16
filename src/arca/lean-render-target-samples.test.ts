/**
 * Guarda do leanRenderTargetSamples (vite.config, Agente 1):
 * aplica leanTransmissionPass + o transform no three
 * instalado (mesma ordem da build) e exige o caminho vivo
 * idêntico com samples=0 — setupRenderBufferStorage com e
 * sem depthBuffer/stencil, setupDepthTexture nos dois
 * formatos, updateMultisampleRenderTarget no-op e
 * useMultisampledRTT false. O corte declarado é o MSAA de
 * render target inteiro: a guarda do plugin aborta a build
 * se samples numérico/.samples= aparecer em src/** (sombra
 * e bake nascem com o padrão 0; XR/transmissão já saíram
 * antes nesta cadeia). Upgrade do three que mude os
 * marcadores quebra aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

function extract(code: string, startMarker: string, endMarker: string) {
  const start = code.indexOf(startMarker)
  const end = code.indexOf(endMarker, start)
  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  return code.slice(start, end)
}

type Fns = {
  setupRenderBufferStorage: (
    renderbuffer: unknown,
    renderTarget: unknown,
    isMultisample?: boolean,
  ) => void
  setupDepthTexture: (framebuffer: unknown, renderTarget: unknown) => void
  updateMultisampleRenderTarget: (renderTarget: unknown) => void
  useMultisampledRTT: (renderTarget: unknown) => boolean
}

function instantiate(sources: string, log: unknown[]): Fns {
  const gl = new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (typeof prop === "string" && /^[A-Z_]+$/.test(prop)) return prop
        return (...args: unknown[]) => log.push([prop, ...args])
      },
    },
  )
  const state = {
    bindFramebuffer: (...args: unknown[]) => log.push(["bindFramebuffer", ...args]),
    texImage2D: (...args: unknown[]) => log.push(["texImage2D", ...args]),
  }
  const properties = {
    get: (obj: Record<string, unknown>) => obj.__props ?? (obj.__props = {}),
  }
  const utils = { convert: (value: unknown) => `convert:${String(value)}` }
  const factory = new Function(
    "_gl",
    "state",
    "properties",
    "utils",
    "getInternalFormat",
    "getInternalDepthFormat",
    "DepthFormat",
    "DepthStencilFormat",
    "setTexture2D",
    "extensions",
    "capabilities",
    `${sources}\nreturn { setupRenderBufferStorage, setupDepthTexture, updateMultisampleRenderTarget, useMultisampledRTT };`,
  ) as (...args: unknown[]) => Fns
  return factory(
    gl,
    state,
    properties,
    utils,
    (...args: unknown[]) => `internal:${args.join("/")}`,
    (...args: unknown[]) => `depthInternal:${args.join("/")}`,
    "DepthFormat",
    "DepthStencilFormat",
    (texture: { format: string }, slot: unknown) =>
      log.push(["setTexture2D", texture.format, slot]),
    { has: () => true, get: () => ({}) },
    { maxSamples: 4 },
  )
}

function runSequence(fns: Fns, log: unknown[]) {
  const texture = { format: "RGBA", type: "UnsignedByte", colorSpace: "srgb", internalFormat: null }
  for (const stencilBuffer of [false, true]) {
    fns.setupRenderBufferStorage("rb", {
      depthBuffer: true,
      stencilBuffer,
      depthTexture: null,
      width: 64,
      height: 32,
      samples: 0,
      textures: [texture],
    }, false)
  }
  fns.setupRenderBufferStorage("rb", {
    depthBuffer: false,
    stencilBuffer: false,
    depthTexture: null,
    width: 64,
    height: 32,
    samples: 0,
    textures: [texture, texture],
  }, false)
  for (const format of ["DepthFormat", "DepthStencilFormat"]) {
    fns.setupDepthTexture("fb", {
      isWebGLCubeRenderTarget: false,
      width: 64,
      height: 32,
      samples: 0,
      depthTexture: {
        isDepthTexture: true,
        format,
        image: { width: 64, height: 32 },
        __props: { __webglTexture: "depthTex" },
      },
    })
  }
  const target = { samples: 0, __props: {} }
  fns.updateMultisampleRenderTarget(target)
  log.push(fns.useMultisampledRTT(target))
  return log
}

describe("lean render target samples equivalence", () => {
  it("transformed module keeps the samples=0 path and drops MSAA", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const find = (name: string) =>
      plugins.find((p) => p && p.name === name) as {
        transform: (code: string, id: string) => { code: string }
      }
    const textureUploads = find("arca-lean-texture-uploads")
    const materialUniforms = find("arca-lean-material-uniforms")
    const transmission = find("arca-lean-transmission-pass")
    const plugin = find("arca-lean-render-target-samples")
    expect(textureUploads).toBeTruthy()
    expect(materialUniforms).toBeTruthy()
    expect(transmission).toBeTruthy()
    expect(plugin).toBeTruthy()
    const id = "/node_modules/three/build/three.module.js"
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const out = plugin.transform(
      transmission.transform(
        materialUniforms.transform(textureUploads.transform(src, id).code, id).code,
        id,
      ).code,
      id,
    ).code
    // As funções de render target seguem definidas (o corte
    // de upload de cubo não pode apagá-las com chamada viva).
    expect(out).toContain("function setupFrameBufferTexture(")
    expect(out).toContain("function setupRenderBufferStorage(")

    // Morto fora do módulo inteiro.
    for (const dead of [
      "multisampledRTTExt",
      "renderbufferStorageMultisample",
      "framebufferTexture2DMultisampleEXT",
      "__webglMultisampledFramebuffer",
      "getRenderTargetSamples",
      "WEBGL_multisampled_render_to_texture",
      "invalidateFramebuffer",
    ]) {
      expect(out).not.toContain(dead)
    }

    const segments = (code: string, lean: boolean) =>
      [
        extract(
          code,
          lean
            ? "\tfunction setupRenderBufferStorage( renderbuffer, renderTarget ) {"
            : "\tfunction setupRenderBufferStorage( renderbuffer, renderTarget, isMultisample ) {",
          "\n\t// Setup resources for a Depth Texture",
        ),
        extract(
          code,
          "\tfunction setupDepthTexture( framebuffer, renderTarget ) {",
          "\n\t// Setup GL resources for a non-texture depth buffer",
        ),
        lean
          ? extract(
              code,
              "\tfunction updateMultisampleRenderTarget() {}",
              "\n\tfunction verifyColorSpace",
            )
          : extract(
              code,
              "\tconst invalidationArrayRead = [];",
              "\n\tfunction verifyColorSpace",
            ),
      ].join("\n")

    const originalLog: unknown[] = []
    const leanLog: unknown[] = []
    const leanRun = runSequence(instantiate(segments(out, true), leanLog), leanLog)
    const originalRun = runSequence(
      instantiate(segments(src, false), originalLog),
      originalLog,
    )
    expect(JSON.stringify(leanRun)).toBe(JSON.stringify(originalRun))
  })
})
