/**
 * Guarda do leanColorStyle (vite.config, Agente 1): aplica o
 * transform no three instalado e exige a Color enxuta idêntica à
 * original em tudo que o jogo usa — hex de 3/6 dígitos (maiúsculas
 * e minúsculas), hex inválido, string vazia, construção por
 * número/RGB/HSL e as conversões que a cena lê. Nome CSS e
 * rgb()/hsl() são o corte declarado: avisam e não mudam a cor
 * (a guarda do plugin aborta a build se aparecerem em src/**).
 * Upgrade do three que mude o parser quebra aqui, não na tela.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { describe, expect, it, vi } from "vitest"
import * as THREE from "three"
import config from "../../vite.config"

type ColorLike = {
  r: number
  g: number
  b: number
  set: (v: unknown) => ColorLike
  setStyle: (s: string) => ColorLike
  setColorName: (s: string) => ColorLike
  setHex: (h: number) => ColorLike
  setHSL: (h: number, s: number, l: number) => ColorLike
  offsetHSL: (h: number, s: number, l: number) => ColorLike
  getHex: () => number
  getHexString: () => string
  clone: () => ColorLike
}
type ColorClass = (new (...args: unknown[]) => ColorLike) & {
  NAMES: Record<string, number>
}

const rgb = (c: ColorLike) => [c.r, c.g, c.b]

describe("lean color equivalence", () => {
  it("transformed three.core matches original on hex colors", async () => {
    const plugins = (config as unknown as { plugins: Array<Record<string, unknown>> }).plugins.flat(Infinity)
    const plugin = plugins.find((p) => p && p.name === "arca-lean-color-style") as {
      transform: (code: string, id: string) => { code: string }
    }
    expect(plugin).toBeTruthy()
    const src = readFileSync("node_modules/three/build/three.core.js", "utf8")
    const out = plugin.transform(src, "/node_modules/three/build/three.core.js").code
    expect(out).not.toContain("'aliceblue':")
    const file = join(tmpdir(), "three-lean-color.mjs")
    writeFileSync(file, out)
    const lean = (await import(pathToFileURL(file).href)) as typeof THREE
    const LeanColor = lean.Color as unknown as ColorClass
    const OrigColor = THREE.Color as unknown as ColorClass

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    try {
      const hexes = [
        "#000000", "#ffffff", "#FFFFFF", "#bca77e", "#1a120b",
        "#ffb45e", "#abc", "#ABC", "#f00", "#0f8", "#123456",
      ]
      for (const hex of hexes) {
        const a = new OrigColor(hex as never)
        const b = new LeanColor(hex as never)
        expect(rgb(b)).toEqual(rgb(a))
        expect(b.getHex()).toBe(a.getHex())
        expect(b.getHexString()).toBe(a.getHexString())
        // set/setStyle pelo mesmo caminho
        expect(rgb(new LeanColor().set(hex))).toEqual(rgb(a))
        expect(rgb(new LeanColor().setStyle(hex))).toEqual(rgb(a))
      }
      // hex inválido e vazio: aviso/retorno iguais, cor intacta
      for (const bad of ["#12", "#1234", "#12345", "#1234567", "#xyz", ""]) {
        const a = new OrigColor(0x336699 as never)
        const b = new LeanColor(0x336699 as never)
        warn.mockClear()
        a.setStyle(bad)
        const origWarns = warn.mock.calls.length
        warn.mockClear()
        b.setStyle(bad)
        expect(rgb(b)).toEqual(rgb(a))
        expect(warn.mock.calls.length).toBe(origWarns)
      }
      // construção e conversões que a cena usa, bit a bit
      const builds: Array<(C: ColorClass) => ColorLike> = [
        (C) => new C(),
        (C) => new C(0xff9e45 as never),
        (C) => new C(1, 0.5, 0.25),
        (C) => new C().setHex(0x7a5a38),
        (C) => new C().setHSL(0.08, 0.38, 0.34),
        (C) => new C("#e6d7ae" as never).offsetHSL(0, 0, 0.02),
        (C) => new C("#d8dee6" as never).clone(),
      ]
      for (const build of builds) {
        const a = build(OrigColor)
        const b = build(LeanColor)
        expect(rgb(b)).toEqual(rgb(a))
        expect(b.getHexString()).toBe(a.getHexString())
      }
      // corte declarado: nome CSS / rgb() avisam e não mudam a cor
      for (const cut of ["red", "aliceblue", "rgb(255,0,0)", "hsl(120,50%,50%)"]) {
        const b = new LeanColor(0x336699 as never)
        warn.mockClear()
        b.setStyle(cut)
        expect(rgb(b)).toEqual(rgb(new OrigColor(0x336699 as never)))
        expect(warn).toHaveBeenCalled()
        warn.mockClear()
        b.setColorName(cut)
        expect(rgb(b)).toEqual(rgb(new OrigColor(0x336699 as never)))
        expect(warn).toHaveBeenCalled()
      }
      expect(LeanColor.NAMES).toEqual({})
    } finally {
      warn.mockRestore()
    }
  })
})
