import { describe, expect, it } from "vitest"
import { CANTEIRO_TRIS } from "./environment-canteiro-config"
import {
  ALTAR_POSITION,
  ARK_REST,
  buildPousoLayout,
  POUSO_GROUND_SEGMENTS,
  pousoBudget,
  pousoGroundColor,
  pousoGroundY,
  pousoPhaseState,
  type PousoPhase,
} from "./environment-pouso-config"

const PHASES: PousoPhase[] = ["saida", "altar", "modo-livre"]
const QUALITIES = ["baixa", "media", "alta"] as const

describe("cenário do pouso", () => {
  it("fases seguem a ordem do texto: saída, altar, modo livre", () => {
    const saida = pousoPhaseState("saida")
    const altar = pousoPhaseState("altar")
    const livre = pousoPhaseState("modo-livre")
    // Altar antes de plantio/casa; fogo só no beat do altar.
    expect(saida.altarBuilt).toBe(false)
    expect(saida.plantingFactor).toBe(0)
    expect(altar.altarBuilt).toBe(true)
    expect(altar.altarFire).toBe(true)
    expect(livre.altarBuilt).toBe(true)
    expect(livre.altarFire).toBe(false)
    // Terra verdeja e lama recua; acampamento e rebanho se espalham.
    expect(saida.greenFactor).toBeLessThan(altar.greenFactor)
    expect(altar.greenFactor).toBeLessThan(livre.greenFactor)
    expect(saida.mudFactor).toBeGreaterThan(altar.mudFactor)
    expect(altar.mudFactor).toBeGreaterThan(livre.mudFactor)
    expect(saida.campFactor).toBeLessThan(livre.campFactor)
    expect(saida.herdSpread).toBeLessThan(livre.herdSpread)
  })

  it("layout determinístico por seed e distinto por fase", () => {
    expect(buildPousoLayout("alta", "altar")).toEqual(buildPousoLayout("alta", "altar"))
    expect(buildPousoLayout("alta", "altar", 1)).not.toEqual(
      buildPousoLayout("alta", "altar", 2),
    )
    expect(buildPousoLayout("alta", "saida").length).not.toBe(
      buildPousoLayout("alta", "modo-livre").length,
    )
  })

  it("nenhuma peça solta nasce dentro do casco; apoios e rampa ficam fora", () => {
    // Violações agregadas: um expect por peça estoura o timeout sob carga.
    let violations = 0
    for (const quality of QUALITIES) {
      for (const phase of PHASES) {
        for (const part of buildPousoLayout(quality, phase)) {
          const [x, y, z] = part.position
          if (!Number.isFinite(y)) violations++
          if (!part.scale.every((s) => s > 0)) violations++
          const q = part.quaternion
          if (Math.abs(Math.hypot(q[0], q[1], q[2], q[3]) - 1) > 1e-4) violations++
          // Dentro da pegada só pode haver apoio do leito (pedra/tronco
          // sob o casco, |z| ≈ 9,5) — nada de cenário atravessando a arca.
          const insideHull =
            Math.abs(x) < ARK_REST.footprint.halfLength &&
            Math.abs(z) < ARK_REST.footprint.halfWidth
          if (insideHull && (Math.abs(z) <= 7.5 || y >= ARK_REST.position[1] + 1.5)) {
            violations++
          }
        }
      }
    }
    expect(violations).toBe(0)
    // Repouso inclinado de leve, sem leitura de navio encalhado.
    expect(Math.abs(ARK_REST.rotation[0])).toBeLessThan(0.08)
    expect(Math.abs(ARK_REST.rotation[2])).toBeLessThan(0.08)
  })

  it("orçamento: até 8 draw calls e tris medidos por qualidade/fase", () => {
    for (const phase of PHASES) {
      const alta = pousoBudget("alta", phase)
      expect(alta.drawCalls).toBeLessThanOrEqual(8)
      expect(alta.shadowDrawCalls).toBe(4)
      expect(alta.parts).toBeGreaterThan(500)
      expect(alta.triangles).toBeLessThan(60_000)
      const baixa = pousoBudget("baixa", phase)
      expect(baixa.triangles).toBeLessThan(alta.triangles)
      expect(baixa.groundTriangles).toBe(
        POUSO_GROUND_SEGMENTS.baixa * POUSO_GROUND_SEGMENTS.baixa * 2,
      )
      const manual =
        alta.groundTriangles +
        (Object.keys(CANTEIRO_TRIS) as Array<keyof typeof CANTEIRO_TRIS>).reduce(
          (sum, kind) => sum + alta.byKind[kind] * CANTEIRO_TRIS[kind],
          0,
        )
      expect(alta.triangles).toBe(manual)
    }
  })

  it("altar, acampamento, plantio e rebanho existem onde devem", () => {
    const inBox = (
      phase: PousoPhase,
      x0: number,
      x1: number,
      z0: number,
      z1: number,
    ) =>
      buildPousoLayout("alta", phase).filter(
        (part) =>
          part.position[0] >= x0 &&
          part.position[0] <= x1 &&
          part.position[2] >= z0 &&
          part.position[2] <= z1,
      ).length

    // Altar: na saída só pedras soltas; construído depois, com fogo só no beat.
    const altarBox = (phase: PousoPhase) =>
      inBox(phase, ALTAR_POSITION.x - 8, ALTAR_POSITION.x + 8, ALTAR_POSITION.z - 8, ALTAR_POSITION.z + 8)
    expect(altarBox("altar")).toBeGreaterThan(altarBox("saida"))
    expect(altarBox("modo-livre")).toBeGreaterThan(altarBox("saida"))
    const altarFires = (phase: PousoPhase) =>
      buildPousoLayout("alta", phase).filter(
        (part) =>
          part.kind === "fogo" &&
          Math.hypot(part.position[0] - ALTAR_POSITION.x, part.position[2] - ALTAR_POSITION.z) < 8,
      ).length
    expect(altarFires("saida")).toBe(0)
    expect(altarFires("altar")).toBe(1)
    expect(altarFires("modo-livre")).toBe(0)

    // Plantio só depois do altar, verde no modo livre.
    expect(inBox("saida", -100, -50, 42, 86)).toBeLessThan(inBox("altar", -100, -50, 42, 86))
    expect(inBox("modo-livre", -100, -50, 42, 86)).toBeGreaterThan(
      inBox("altar", -100, -50, 42, 86),
    )

    // Acampamento cresce; curral e crias só no modo livre (leste).
    expect(inBox("modo-livre", 0, 66, 48, 98)).toBeGreaterThan(inBox("saida", 0, 66, 48, 98))
    expect(inBox("modo-livre", 66, 118, 26, 66)).toBeGreaterThan(inBox("saida", 66, 118, 26, 66))
  })

  it("terreno é planalto sob a arca, vale ao sul e verdeja por fase", () => {
    // Leito firme e quase plano sob o casco.
    expect(Math.abs(pousoGroundY(0, 0) - pousoGroundY(50, 8))).toBeLessThan(0.6)
    // Vale do altar/acampamento abaixo do planalto; norte sobe em encosta.
    expect(pousoGroundY(ALTAR_POSITION.x, ALTAR_POSITION.z)).toBeLessThan(pousoGroundY(0, 0))
    expect(pousoGroundY(0, -180)).toBeGreaterThan(pousoGroundY(0, 0) + 5)
    // Sem pico no chão jogável: cota máxima do miolo é encosta, não monte.
    let maxY = -Infinity
    for (let x = -240; x <= 240; x += 20) {
      for (let z = -180; z <= 200; z += 20) {
        maxY = Math.max(maxY, pousoGroundY(x, z))
      }
    }
    expect(maxY).toBeLessThan(30)

    // Cor do chão: modo livre mais verde que a saída no mesmo ponto.
    const greenOf = (phase: PousoPhase) => {
      let total = 0
      for (let x = -120; x <= 120; x += 24) {
        for (let z = 20; z <= 140; z += 24) {
          const [r, g] = pousoGroundColor(x, z, phase)
          total += g - r
        }
      }
      return total
    }
    expect(greenOf("modo-livre")).toBeGreaterThan(greenOf("saida"))
    for (const phase of PHASES) {
      const color = pousoGroundColor(10, 60, phase)
      expect(color.every((c) => c >= 0 && c <= 1)).toBe(true)
    }
  })
})
