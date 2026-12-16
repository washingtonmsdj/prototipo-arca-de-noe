import { describe, expect, it } from "vitest"
import {
  bitumenStockFactor,
  buildCanteiroLayout,
  canteiroBudget,
  CANTEIRO_TRIS,
  foodStockFactor,
  scaffoldCoverage,
  scaffoldLevels,
  woodStockFactor,
} from "./environment-canteiro-config"

describe("canteiro vivo", () => {
  it("nenhuma peça nasce dentro do casco nem sobre a rampa", () => {
    // Agrega violações em vez de chamar expect() por peça: são 15
    // layouts × centenas de peças e o overhead do expect estourava o
    // timeout de 5 s na VM. Todas as peças e regras seguem conferidas,
    // com a mesma tolerância do toBeCloseTo(1, 5) anterior.
    const violations = {
      insideHull: 0,
      onRamp: 0,
      belowGround: 0,
      nonPositiveScale: 0,
      nonUnitQuaternion: 0,
    }
    const examples: string[] = []
    let checked = 0
    for (const quality of ["baixa", "media", "alta"] as const) {
      for (const progress of [0, 0.3, 0.55, 0.85, 1]) {
        for (const part of buildCanteiroLayout(quality, progress)) {
          checked++
          const [x, y, z] = part.position
          const insideHull = Math.abs(x) < 68.5 && Math.abs(z) < 12.5
          const onRamp = x >= -63 && x <= -47 && z >= 10 && z <= 46
          const belowGround = y < -0.35
          const nonPositiveScale =
            part.scale[0] <= 0 || part.scale[1] <= 0 || part.scale[2] <= 0
          const q = part.quaternion
          const quaternionNorm = Math.sqrt(
            q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3],
          )
          const nonUnitQuaternion = Math.abs(quaternionNorm - 1) >= 0.000005
          if (insideHull) violations.insideHull++
          if (onRamp) violations.onRamp++
          if (belowGround) violations.belowGround++
          if (nonPositiveScale) violations.nonPositiveScale++
          if (nonUnitQuaternion) violations.nonUnitQuaternion++
          if (
            examples.length < 5 &&
            (insideHull || onRamp || belowGround || nonPositiveScale || nonUnitQuaternion)
          ) {
            examples.push(
              `${quality}/${progress} ${part.kind} pos=${part.position.join(",")} ` +
                `scale=${part.scale.join(",")} q=${q.join(",")}`,
            )
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(9_000)
    expect(violations).toEqual({
      insideHull: 0,
      onRamp: 0,
      belowGround: 0,
      nonPositiveScale: 0,
      nonUnitQuaternion: 0,
    })
    expect(examples).toEqual([])
  })

  it("layout é determinístico e muda com seed/progresso", () => {
    expect(buildCanteiroLayout("alta", 0.55)).toEqual(buildCanteiroLayout("alta", 0.55))
    expect(buildCanteiroLayout("alta", 0.55, 1)).not.toEqual(
      buildCanteiroLayout("alta", 0.55, 2),
    )
    expect(buildCanteiroLayout("alta", 0.1).length).not.toBe(
      buildCanteiroLayout("alta", 0.9).length,
    )
    // Progresso fora de 0–1 é clampado.
    expect(buildCanteiroLayout("media", 5)).toEqual(buildCanteiroLayout("media", 1))
    expect(buildCanteiroLayout("media", -1)).toEqual(buildCanteiroLayout("media", 0))
  })

  it("orçamento: 7 draw calls instanciados e tris medidos por qualidade", () => {
    const alta = canteiroBudget("alta", 0.55)
    expect(alta.drawCalls).toBe(7)
    expect(alta.shadowDrawCalls).toBe(4)
    expect(alta.parts).toBeGreaterThan(600)
    expect(alta.triangles).toBeLessThan(45_000)
    const baixa = canteiroBudget("baixa", 0.55)
    expect(baixa.drawCalls).toBe(7)
    expect(baixa.triangles).toBeLessThan(alta.triangles)
    expect(baixa.triangles).toBeLessThan(30_000)
    // Tris = contagem real por tipo × tris declarados da geometria.
    const manual = (
      Object.keys(CANTEIRO_TRIS) as Array<keyof typeof CANTEIRO_TRIS>
    ).reduce((sum, kind) => sum + alta.byKind[kind] * CANTEIRO_TRIS[kind], 0)
    expect(alta.triangles).toBe(manual)
    for (const kind of Object.keys(CANTEIRO_TRIS) as Array<keyof typeof CANTEIRO_TRIS>) {
      expect(alta.byKind[kind]).toBeGreaterThan(0)
    }
  })

  it("andaime cresce com a obra e é desmontado por trechos no fim", () => {
    expect(scaffoldCoverage(0)).toBeLessThan(scaffoldCoverage(0.4))
    expect(scaffoldCoverage(0.7)).toBe(1)
    expect(scaffoldCoverage(1)).toBeLessThan(0.4)
    expect(scaffoldCoverage(1)).toBeGreaterThan(0)
    expect(scaffoldLevels(0.1)).toBe(1)
    expect(scaffoldLevels(0.4)).toBe(2)
    expect(scaffoldLevels(0.8)).toBe(3)
    // Peças de andaime (varas junto ao casco) acompanham a cobertura.
    const scaffoldPoles = (progress: number) =>
      buildCanteiroLayout("alta", progress).filter(
        (part) =>
          part.kind === "vara" &&
          Math.abs(part.position[2]) > 12.5 &&
          Math.abs(part.position[2]) < 19 &&
          Math.abs(part.position[0]) < 72,
      ).length
    expect(scaffoldPoles(0.55)).toBeGreaterThan(scaffoldPoles(0.05))
    expect(scaffoldPoles(0.55)).toBeGreaterThan(scaffoldPoles(1))
  })

  it("estoques contam a fase: madeira cai, alimento sobe, betume tem pico", () => {
    expect(woodStockFactor(0)).toBe(1)
    expect(woodStockFactor(1)).toBeLessThan(0.4)
    expect(foodStockFactor(0)).toBeLessThan(foodStockFactor(1))
    expect(foodStockFactor(1)).toBe(1)
    expect(bitumenStockFactor(0.5)).toBeGreaterThan(bitumenStockFactor(0))
    expect(bitumenStockFactor(0.5)).toBeGreaterThan(bitumenStockFactor(1))
    // Jarros de alimento (tulha a oeste) aumentam rumo ao embarque.
    const foodJars = (progress: number) =>
      buildCanteiroLayout("alta", progress).filter(
        (part) => part.kind === "jarro" && part.position[0] < -80 && part.position[2] > 40,
      ).length
    expect(foodJars(1)).toBeGreaterThan(foodJars(0))
  })

  it("aldeia, forja, poço e caminhos existem em qualquer progresso", () => {
    for (const progress of [0, 0.55, 1]) {
      const parts = buildCanteiroLayout("alta", progress)
      const inBox = (x0: number, x1: number, z0: number, z1: number) =>
        parts.filter(
          (part) =>
            part.position[0] >= x0 &&
            part.position[0] <= x1 &&
            part.position[2] >= z0 &&
            part.position[2] <= z1,
        ).length
      expect(inBox(-110, 95, 88, 135)).toBeGreaterThan(150) // aldeia ao fundo
      expect(inBox(52, 68, 60, 76)).toBeGreaterThan(15) // forja
      expect(inBox(0, 12, 70, 82)).toBeGreaterThan(15) // poço
      expect(parts.filter((part) => part.kind === "caminho").length).toBeGreaterThan(40)
      expect(parts.filter((part) => part.kind === "fogo").length).toBe(2)
      expect(parts.filter((part) => part.kind === "fumaca").length).toBeGreaterThan(15)
    }
  })
})
