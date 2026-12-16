/**
 * Guarda do leanCubeRenderTarget (vite.config, Agente 1):
 * aplica a cadeia até ele no three instalado (mesma ordem
 * da build) e exige o caminho vivo idêntico p/ render
 * target 2D comum — getTargetType, deallocateRenderTarget,
 * setupDepthRenderbuffer (depth texture e renderbuffer,
 * novo e já criado), setupRenderTarget (uma textura e
 * MRT) e setRenderTarget (null, alvo novo, alvo existente
 * com depth). O corte declarado é cube/3D/array render
 * target, face de cubo e nível de mipmap: a guarda do
 * plugin aborta a build se aparecerem em src/** (sombra e
 * bake são 2D sem mipmaps fornecidos). Upgrade do three
 * que mude os marcadores quebra aqui, não na tela.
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
  getTargetType: (texture: unknown) => unknown
  deallocateRenderTarget: (renderTarget: unknown) => void
  setupDepthRenderbuffer: (renderTarget: unknown) => void
  setupRenderTarget: (renderTarget: unknown) => void
  setRenderTarget: (renderTarget: unknown) => void
}

function instantiate(sources: string, log: unknown[]): Fns {
  let counter = 0
  const gl = new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (typeof prop === "string" && /^[A-Z_0-9]+$/.test(prop)) return prop
        return (...args: unknown[]) => {
          log.push([prop, ...args])
          return `${String(prop)}#${++counter}`
        }
      },
    },
  )
  const state = {
    bindFramebuffer: (...args: unknown[]) => {
      log.push(["bindFramebuffer", ...args])
      return true
    },
    bindTexture: (...args: unknown[]) => log.push(["bindTexture", ...args]),
    unbindTexture: () => log.push(["unbindTexture"]),
    viewport: (v: unknown) => log.push(["viewport", v]),
    scissor: (v: unknown) => log.push(["scissor", v]),
    setScissorTest: (v: unknown) => log.push(["setScissorTest", v]),
    drawBuffers: (...args: unknown[]) => log.push(["drawBuffers", ...args]),
  }
  const properties = {
    get: (obj: Record<string, unknown>) => obj.__props ?? (obj.__props = {}),
    has: (obj: Record<string, unknown>) => "__props" in obj,
    remove: (obj: Record<string, unknown>) => log.push(["properties.remove", obj.__name]),
  }
  const textures = {
    setupRenderTarget: () => log.push(["textures.setupRenderTarget"]),
    rebindTextures: () => log.push(["textures.rebindTextures"]),
    setupDepthRenderbuffer: () => log.push(["textures.setupDepthRenderbuffer"]),
  }
  const vec = (name: string) => ({
    copy: (v: unknown) => {
      log.push([`${name}.copy`, v])
      return vec(name)
    },
    multiplyScalar: (v: unknown) => {
      log.push([`${name}.multiplyScalar`, v])
      return vec(name)
    },
    floor: () => {
      log.push([`${name}.floor`])
      return vec(name)
    },
  })
  const factory = new Function(
    "_gl",
    "state",
    "properties",
    "textures",
    "info",
    "onRenderTargetDispose",
    "setupFrameBufferTexture",
    "setTextureParameters",
    "textureNeedsGenerateMipmaps",
    "generateMipmap",
    "setupDepthTexture",
    "setupRenderBufferStorage",
    "_viewport",
    "_scissor",
    "_currentViewport",
    "_currentScissor",
    `
    let _currentRenderTarget = null;
    let _currentActiveCubeFace = 0;
    let _currentActiveMipmapLevel = 0;
    let _currentScissorTest = false;
    let _scissorTest = false;
    let _pixelRatio = 2;
    let _currentMaterialId = 0;
    const _scratchFrameBuffer = "scratch";
    const scope = {};
    ${sources}
    return { getTargetType, deallocateRenderTarget, setupDepthRenderbuffer, setupRenderTarget, setRenderTarget: scope.setRenderTarget };
    `,
  ) as (...args: unknown[]) => Fns
  return factory(
    gl,
    state,
    properties,
    textures,
    { memory: { textures: 0 } },
    () => {},
    (...args: unknown[]) => log.push(["setupFrameBufferTexture", ...args]),
    (...args: unknown[]) => log.push(["setTextureParameters", ...args]),
    (texture: { generateMipmaps: boolean }) => texture.generateMipmaps,
    (target: unknown) => log.push(["generateMipmap", target]),
    (...args: unknown[]) => log.push(["setupDepthTexture", ...args]),
    // Original passava isMultisample=false (morto pelo
    // leanRenderTargetSamples); o enxuto nem declara.
    (...args: unknown[]) => log.push(["setupRenderBufferStorage", args[0], args[1]]),
    "viewport",
    "scissor",
    vec("currentViewport"),
    vec("currentScissor"),
  )
}

function makeTexture(name: string): {
  __name: string
  version: number
  mipmaps: unknown[]
  generateMipmaps: boolean
  image: { width: number; height: number }
  __props?: Record<string, unknown>
} {
  return {
    __name: name,
    version: 3,
    mipmaps: [],
    generateMipmaps: true,
    image: { width: 64, height: 32 },
  }
}

function makeTarget(log: unknown[], extra: Record<string, unknown> = {}) {
  const texture = makeTexture("color")
  return {
    __name: "target",
    texture,
    textures: [texture],
    width: 64,
    height: 32,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture: null,
    viewport: "rtViewport",
    scissor: "rtScissor",
    scissorTest: false,
    addEventListener: (type: string) => log.push(["addEventListener", type]),
    ...extra,
  }
}

function runSequence(fns: Fns, log: unknown[]) {
  log.push(fns.getTargetType({}))
  // setupRenderTarget: uma textura e MRT.
  fns.setupRenderTarget(makeTarget(log))
  const mrtTexture = makeTexture("mrt")
  const mrt = makeTarget(log)
  mrt.textures = [mrt.texture, mrtTexture]
  fns.setupRenderTarget(mrt)
  // setupDepthRenderbuffer: renderbuffer novo, já criado e
  // depth texture.
  fns.setupDepthRenderbuffer(makeTarget(log, { __props: { __webglFramebuffer: "fb" } }))
  fns.setupDepthRenderbuffer(
    makeTarget(log, { __props: { __webglFramebuffer: "fb", __webglDepthbuffer: "db" } }),
  )
  const depthTexture = {
    __name: "depth",
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  fns.setupDepthRenderbuffer(
    makeTarget(log, {
      depthTexture,
      __props: { __webglFramebuffer: "fb", __boundDepthTexture: depthTexture },
    }),
  )
  // deallocateRenderTarget com depth texture.
  const dead = makeTarget(log, {
    depthTexture: { dispose: () => log.push(["depthTexture.dispose"]) },
    __props: { __webglFramebuffer: "fb", __webglDepthbuffer: "db" },
  })
  dead.texture = { ...makeTexture("color"), __props: { __webglTexture: "tex" } }
  dead.textures = [dead.texture]
  fns.deallocateRenderTarget(dead)
  // setRenderTarget: null, alvo novo e alvo existente.
  fns.setRenderTarget(null)
  fns.setRenderTarget(makeTarget(log, { __props: {} }))
  fns.setRenderTarget(
    makeTarget(log, {
      __props: { __webglFramebuffer: "fb", __boundDepthTexture: null },
    }),
  )
  fns.setRenderTarget(null)
  return log
}

describe("lean cube render target equivalence", () => {
  it("transformed module keeps the 2D render target path and drops cube/3D/array", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const find = (name: string) =>
      plugins.find((p) => p && p.name === name) as {
        transform: (code: string, id: string) => { code: string }
      }
    const id = "/node_modules/three/build/three.module.js"
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    let out = src
    for (const name of [
      "arca-lean-texture-uploads",
      "arca-lean-material-uniforms",
      "arca-lean-transmission-pass",
      "arca-lean-render-target-samples",
      "arca-lean-cube-render-target",
    ]) {
      const plugin = find(name)
      expect(plugin).toBeTruthy()
      out = plugin.transform(out, id).code
    }
    for (const dead of [
      "isWebGLCubeRenderTarget",
      "isWebGL3DRenderTarget",
      "isWebGLArrayRenderTarget",
      "getActiveCubeFace",
      "getActiveMipmapLevel",
      "_scratchFrameBuffer",
      "_currentActiveCubeFace",
      "_currentActiveMipmapLevel",
    ]) {
      expect(out).not.toContain(dead)
    }

    const segments = (code: string, lean: boolean) =>
      [
        extract(code, "\tfunction getTargetType(", "\n\tfunction getInternalFormat("),
        extract(code, "\tfunction deallocateRenderTarget(", "\n\t//\n\n\tlet textureUnits"),
        extract(
          code,
          "\tfunction setupDepthRenderbuffer(",
          "\n\t// rebind framebuffer with external textures",
        ),
        extract(code, "\tfunction setupRenderTarget(", "\n\tfunction updateRenderTargetMipmap("),
        lean
          ? extract(code, "\t\tthis.setRenderTarget = function ( renderTarget ) {", "\n\t\t/**\n\t\t * Reads the pixel data").replace(
              "this.setRenderTarget",
              "scope.setRenderTarget",
            )
          : extract(
              code,
              "\t\tthis.setRenderTarget = function ( renderTarget, activeCubeFace = 0, activeMipmapLevel = 0 ) {",
              "\n\t\t/**\n\t\t * Reads the pixel data",
            ).replace("this.setRenderTarget", "scope.setRenderTarget"),
      ].join("\n")

    const originalLog: unknown[] = []
    const leanLog: unknown[] = []
    const leanRun = runSequence(instantiate(segments(out, true), leanLog), leanLog)
    const originalRun = runSequence(instantiate(segments(src, false), originalLog), originalLog)
    expect(JSON.stringify(leanRun)).toBe(JSON.stringify(originalRun))
  })
})
