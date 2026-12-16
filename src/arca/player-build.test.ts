import { describe, expect, it } from "vitest"
import {
  BUILD_BOUNDS, FAMILY_BUILDS, createPostureOut, designWithBuild,
  neighborBuild, writePosture,
} from "./player-build"
import {
  FAMILY_APPEARANCES, FAMILY_DRAW_CALLS, FAMILY_HELPER_IDS,
} from "./player-family-avatars"
import { NEIGHBOR_DRAW_CALLS } from "./player-neighbors"
import type { HumanDesign } from "../humans/types"

const SONS = ["sem", "cam", "jafe"]
const DAUGHTERS = ["mulher-sem", "mulher-cam", "mulher-jafe"]

describe("idade e porte da família (rodada 15)", () => {
  it("os 8 têm porte próprio, camada I declarada", () => {
    expect(Object.keys(FAMILY_BUILDS).sort())
      .toEqual(["noe", ...FAMILY_HELPER_IDS].sort())
    for (const b of Object.values(FAMILY_BUILDS)) {
      expect(b.certainty).toBe("I")
    }
    // Aparência da cena consome o mesmo perfil (sem cópia divergente).
    for (const id of FAMILY_HELPER_IDS) {
      expect(FAMILY_APPEARANCES[id].build).toBe(FAMILY_BUILDS[id])
      expect(FAMILY_APPEARANCES[id].design.height)
        .toBe(FAMILY_BUILDS[id].height)
      expect(FAMILY_APPEARANCES[id].design.shoulderWidth)
        .toBe(FAMILY_BUILDS[id].shoulderWidth)
    }
  })

  it("tudo dentro dos limites sóbrios (sem caricatura)", () => {
    for (const b of Object.values(FAMILY_BUILDS)) {
      for (const [key, [lo, hi]] of Object.entries(BUILD_BOUNDS)) {
        const v = b[key as keyof typeof BUILD_BOUNDS]
        expect(v, `${b.ageBand}.${key}`).toBeGreaterThanOrEqual(lo)
        expect(v, `${b.ageBand}.${key}`).toBeLessThanOrEqual(hi)
      }
      // Pernas/braços proporcionais à altura: ninguém vira anão/gigante
      // de membros trocados.
      const leg = b.upperLeg + b.lowerLeg
      expect(leg / b.height).toBeGreaterThan(.85)
      expect(leg / b.height).toBeLessThan(.98)
    }
  })

  it("Noé idoso vigoroso: altura e passada de adulto, inclinação pequena", () => {
    const noe = FAMILY_BUILDS.noe
    expect(noe.ageBand).toBe("idoso-vigoroso")
    expect(noe.height).toBe(1)
    expect(noe.stride).toBeGreaterThanOrEqual(.56)
    expect(noe.cadence).toBeGreaterThanOrEqual(.94)
    // Inclina mais que os filhos, menos que a esposa e que um ancião
    // figurante — vigor, não curvatura de desenho.
    for (const id of SONS) expect(noe.stoop).toBeGreaterThan(FAMILY_BUILDS[id].stoop)
    expect(noe.stoop).toBeLessThan(FAMILY_BUILDS.esposa.stoop)
    expect(noe.stoop).toBeLessThan(neighborBuild("anciao", 0).stoop)
    expect(noe.limbThickness).toBeLessThan(1)
    expect(noe.limbThickness).toBeGreaterThan(.9)
  })

  it("esposa idosa; filhos adultos distintos; noras adultas jovens eretas", () => {
    expect(FAMILY_BUILDS.esposa.ageBand).toBe("idosa")
    expect(FAMILY_BUILDS.esposa.stoop)
      .toBeGreaterThan(FAMILY_BUILDS.noe.stoop)
    for (const id of SONS) {
      expect(FAMILY_BUILDS[id].ageBand).toBe("adulto")
      expect(FAMILY_BUILDS[id].stoop).toBeLessThan(.02)
    }
    // Constituição: Cam mais largo/pesado, Jafé mais leve e de
    // passada longa, Sem no meio.
    expect(FAMILY_BUILDS.cam.shoulderWidth)
      .toBeGreaterThan(FAMILY_BUILDS.sem.shoulderWidth)
    expect(FAMILY_BUILDS.sem.shoulderWidth)
      .toBeGreaterThan(FAMILY_BUILDS.jafe.shoulderWidth)
    expect(FAMILY_BUILDS.cam.limbThickness)
      .toBeGreaterThan(FAMILY_BUILDS.jafe.limbThickness)
    expect(FAMILY_BUILDS.jafe.stride)
      .toBeGreaterThan(FAMILY_BUILDS.cam.stride)
    for (const id of DAUGHTERS) {
      const b = FAMILY_BUILDS[id]
      expect(b.ageBand).toBe("adulta-jovem")
      expect(b.stoop).toBeLessThanOrEqual(.002)
      // Adulta jovem, não criança: altura/cabeça na faixa adulta e
      // mais baixas que os filhos.
      expect(b.height).toBeGreaterThanOrEqual(.92)
      expect(b.headScale).toBeGreaterThanOrEqual(.96)
      for (const son of SONS) {
        expect(b.height).toBeLessThan(FAMILY_BUILDS[son].height)
      }
      expect(b.cadence).toBeGreaterThan(1)
    }
  })

  it("postura modula com andar/correr sem apagar nem alocar", () => {
    const out = createPostureOut()
    const rest = writePosture(FAMILY_BUILDS.noe, 0, 0, out)
    expect(rest).toBe(out)
    expect(rest.stoop).toBe(FAMILY_BUILDS.noe.stoop)
    const restStoop = rest.stoop
    const walkStoop = writePosture(FAMILY_BUILDS.noe, 1, 0, out).stoop
    expect(walkStoop).toBeLessThan(restStoop)
    expect(walkStoop).toBeGreaterThan(0)
    const runStoop = writePosture(FAMILY_BUILDS.noe, 1, 1, out).stoop
    expect(runStoop).toBeLessThan(walkStoop)
    // Jovem ereta continua ereta em qualquer blend.
    expect(writePosture(FAMILY_BUILDS["mulher-jafe"], 0, 0, out).stoop)
      .toBe(0)
    // Entrada fora da faixa é clampada, nunca NaN/negativo.
    const clamped = writePosture(FAMILY_BUILDS.esposa, 5, -2, out)
    expect(clamped.stoop).toBeGreaterThanOrEqual(0)
    expect(Number.isFinite(clamped.headForward)).toBe(true)
  })

  it("designWithBuild preserva identidade/cores e aplica proporções", () => {
    const base = {
      id: "x", label: "X", skin: "#111111", hair: "#222222",
      tunic: "#333333", trousers: "#444444", accent: "#555555",
      height: 1, shoulderWidth: .4, hipWidth: .29, torsoLength: .6,
      upperArm: .35, lowerArm: .32, upperLeg: .46, lowerLeg: .46,
      stride: .6, cadence: 1, headScale: 1,
    } satisfies HumanDesign
    const built = designWithBuild(base, FAMILY_BUILDS.cam)
    expect(built.id).toBe("x")
    expect(built.tunic).toBe("#333333")
    expect(built.height).toBe(FAMILY_BUILDS.cam.height)
    expect(built.stride).toBe(FAMILY_BUILDS.cam.stride)
    expect(base.height).toBe(1)
  })

  it("vizinhos: ancião inclina dentro do limite, jovem é adulto jovem", () => {
    for (const v of [0, .5, 1]) {
      const elder = neighborBuild("anciao", v)
      expect(elder.stoop).toBeLessThanOrEqual(BUILD_BOUNDS.stoop[1])
      expect(elder.stoop).toBeGreaterThan(neighborBuild("adulto", v).stoop)
      const young = neighborBuild("jovem", v)
      expect(young.stoop).toBe(0)
      expect(young.headScale).toBeGreaterThanOrEqual(.96)
      expect(young.limbThickness)
        .toBeLessThanOrEqual(neighborBuild("adulto", v).limbThickness)
    }
  })

  it("orçamento inalterado: nenhum draw call novo", () => {
    expect(FAMILY_DRAW_CALLS).toBe(13)
    expect(NEIGHBOR_DRAW_CALLS).toBe(13)
  })
})
