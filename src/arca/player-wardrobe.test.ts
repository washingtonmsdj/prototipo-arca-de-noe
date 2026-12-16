import { describe, expect, it } from "vitest"
import {
  FAMILY_WARDROBE, NOE_WARDROBE, neighborWardrobe,
  noeHemBand, noeSandalStrap, noeSashBand, type Wardrobe,
} from "./player-wardrobe"
import { FAMILY_DRAW_CALLS, FAMILY_HELPER_IDS } from "./player-family-avatars"
import { NEIGHBOR_DRAW_CALLS, neighborBudget } from "./player-neighbors"

/** Saturação HSL simples: tingimento natural gasto, nada berrante. */
function saturation(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}
const colorsOf = (w: Wardrobe) => [
  w.layerColor, w.hemColor, w.beltColor, w.headCoverColor,
  w.cuffColor, w.sandalColor, w.strapColor,
]

describe("figurino da família (rodada 13)", () => {
  it("cada ajudante tem figurino próprio, camada I declarada", () => {
    expect(Object.keys(FAMILY_WARDROBE).sort())
      .toEqual([...FAMILY_HELPER_IDS].sort())
    for (const w of Object.values(FAMILY_WARDROBE)) {
      expect(w.certainty).toBe("I")
      expect(["la", "linho", "pelo-de-cabra"]).toContain(w.fabric)
    }
    const combos = new Set(Object.values(FAMILY_WARDROBE)
      .map((w) => colorsOf(w).join()))
    expect(combos.size).toBe(7)
  })

  it("mulheres de lenço de trabalho; filhos de faixa/pano ou nada", () => {
    for (const id of ["esposa", "mulher-sem", "mulher-cam", "mulher-jafe"]) {
      expect(FAMILY_WARDROBE[id].headCover).toBe("lenco")
      expect(FAMILY_WARDROBE[id].layer).toBe("xale")
    }
    for (const id of ["sem", "cam", "jafe"]) {
      expect(FAMILY_WARDROBE[id].headCover).not.toBe("lenco")
    }
  })

  it("paleta terrosa gasta: nenhuma cor saturada (OFICIOS §10)", () => {
    for (const w of [...Object.values(FAMILY_WARDROBE), NOE_WARDROBE]) {
      for (const hex of colorsOf(w)) expect(saturation(hex)).toBeLessThan(.55)
    }
  })

  it("draw calls inalterados: figurino é instância extra", () => {
    expect(FAMILY_DRAW_CALLS).toBe(13)
    expect(NEIGHBOR_DRAW_CALLS).toBe(13)
    // Instâncias sobem (figurino), draw calls não.
    expect(neighborBudget(16).drawCalls).toBe(13)
    expect(neighborBudget(16).instances).toBeGreaterThan(16 * 20)
  })
})

describe("figurino dos vizinhos por ofício", () => {
  const roll = (seed: number) => (salt: number) =>
    ((seed * 31 + salt * 17) % 97) / 97

  it("ofício manda no tecido/camada; mulher de lenço e xale", () => {
    expect(neighborWardrobe("ferreiro", false, roll(1)).fabric)
      .toBe("pelo-de-cabra")
    expect(neighborWardrobe("pastor", false, roll(2)).layer).toBe("manto")
    expect(neighborWardrobe("musico", false, roll(3)).fabric).toBe("linho")
    expect(neighborWardrobe("agricultor", false, roll(4)).headCover)
      .toBe("pano")
    const woman = neighborWardrobe("aldeao", true, roll(5))
    expect(woman.headCover).toBe("lenco")
    expect(woman.layer).toBe("xale")
  })

  it("determinístico pela semente e paleta sóbria", () => {
    const a = neighborWardrobe("pastor", false, roll(7))
    expect(neighborWardrobe("pastor", false, roll(7))).toEqual(a)
    for (const trade of ["ferreiro", "musico", "pastor", "agricultor", "aldeao"]) {
      for (let seed = 0; seed < 12; seed++) {
        const w = neighborWardrobe(trade, seed % 2 === 0, roll(seed))
        for (const hex of colorsOf(w)) {
          expect(saturation(hex)).toBeLessThan(.55)
        }
      }
    }
  })
})

describe("cor de vértice do Noé", () => {
  it("faixa diagonal, barra e tiras só onde devem", () => {
    expect(noeSashBand(0, 0)).toBe(true)
    expect(noeSashBand(.4, .6)).toBe(false)
    expect(noeHemBand(-.25)).toBe(true)
    expect(noeHemBand(0)).toBe(false)
    expect(noeSandalStrap(0, .5, .18)).toBe(true)
    expect(noeSandalStrap(.4, .5, -.4)).toBe(false)
    expect(noeSandalStrap(0, -.5, .18)).toBe(false) // sola, não tira
  })
})
