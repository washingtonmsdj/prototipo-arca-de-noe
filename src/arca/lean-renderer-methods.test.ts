/**
 * Guarda do leanRendererMethods (vite.config, Agente 1): aplica
 * o transform no three instalado e exige que os 26 métodos
 * mortos do WebGLRenderer saiam e os vivos fiquem — inclusive
 * os vizinhos que o laboratório/R3F usam (leitura síncrona de
 * pixels do bake, forceContextLoss, getCurrentViewport).
 * Upgrade do three que renomeie método quebra aqui, não na tela.
 */
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import config from "../../vite.config"

describe("lean renderer methods equivalence", () => {
  it("dead renderer methods out, live ones untouched", () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-renderer-methods") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.module.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.module.js").code

    for (const dead of [
      "forceContextRestore", "getDrawingBufferSize",
      "setDrawingBufferSize", "getScissor", "setScissor",
      "getScissorTest", "setScissorTest", "setOpaqueSort",
      "setTransparentSort", "clearColor", "clearDepth",
      "clearStencil", "compile", "compileAsync",
      "readRenderTargetPixelsAsync", "copyFramebufferToTexture",
      "copyTextureToTexture", "setRenderTargetTextures",
      "setRenderTargetFramebuffer", "initRenderTarget",
      "initTexture", "resetState", "getContextAttributes",
      "getSize", "getViewport", "setClearAlpha",
    ]) {
      expect(src).toContain(`this.${dead} =`)
      expect(out).not.toContain(`this.${dead} =`)
    }
    // Vivos: cena, laboratório (bake) e R3F.
    for (const live of [
      "render", "setSize", "setPixelRatio",
      "getPixelRatio", "setAnimationLoop", "getCurrentViewport",
      "setViewport", "getClearColor",
      "setClearColor", "getClearAlpha",
      "clear", "dispose", "forceContextLoss",
      "readRenderTargetPixels", "getRenderTarget",
      "setRenderTarget", "renderBufferDirect", "getContext",
    ]) {
      expect(out).toContain(`this.${live} =`)
    }
    // O resto do módulo não é tocado: só os métodos saem.
    expect(out.length).toBeLessThan(src.length)
    expect(out).toContain("class WebGLRenderer")
  })
})
