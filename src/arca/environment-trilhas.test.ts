import { describe, expect, it } from "vitest"
import {
  buildGroundMarksLayout,
  environmentGroundMarksBudget,
  GROUND_MARK_TRIS,
  groundMarksState,
  markAlphaAt,
  markGrowthAt,
  TRAIL_ROUTES,
  WEAR_ZONES,
} from "./environment-trilhas-config"

const QUALITIES = ["baixa", "media", "alta"] as const

describe("trilhas, pegadas e desgaste do pátio", () => {
  it("padrão neutro travado: intensidade 0 é zero em tudo, em qualquer progresso", () => {
    for (const quality of QUALITIES) {
      for (const progress of [0, 0.55, 1]) {
        const state = groundMarksState(quality, 0, progress, 1)
        expect(state.visibleMarks).toBe(0)
        expect(state.meanAlpha).toBe(0)
        const budget = environmentGroundMarksBudget(quality, 0)
        expect(budget.drawCalls).toBe(0)
        expect(budget.triangles).toBe(0)
        expect(budget.marks).toBe(0)
      }
      // Sem passar intensidade também é neutro (padrão da prop).
      expect(groundMarksState(quality).visibleMarks).toBe(0)
      expect(environmentGroundMarksBudget(quality).drawCalls).toBe(0)
    }
    const [mark] = buildGroundMarksLayout("alta")
    expect(markAlphaAt(mark, 1, 0, 1)).toBe(0)
  })

  it("layout determinístico, finito e fora do casco e da rampa", () => {
    for (const quality of QUALITIES) {
      const a = buildGroundMarksLayout(quality)
      expect(a).toEqual(buildGroundMarksLayout(quality))
      expect(a).not.toEqual(buildGroundMarksLayout(quality, 7))
      expect(a.length).toBeGreaterThan(400)

      let violations = 0
      for (const mark of a) {
        const [x, y, z] = mark.position
        if (![x, y, z, mark.heading, mark.alpha].every(Number.isFinite)) {
          violations++
        }
        if (mark.size[0] <= 0 || mark.size[1] <= 0) violations++
        if (mark.alpha <= 0 || mark.alpha > 1) violations++
        // Nenhuma marca dentro da pegada do casco.
        if (Math.abs(x) < 67.5 && Math.abs(z) < 11.25) violations++
        // Nem sobre a rampa/porta (x ∈ [-63,-47], z ∈ [10,46]).
        if (x >= -63 && x <= -47 && z >= 10 && z <= 46) violations++
        // Cota de decalque sobre o pátio, sem flutuar nem enterrar.
        if (y < -0.3 || y > -0.2) violations++
      }
      expect(violations).toBe(0)

      // As quatro camadas existem em qualquer qualidade.
      const kinds = new Set(a.map((m) => m.kind))
      expect(kinds).toEqual(new Set(["trilha", "pegada", "desgaste", "sulco"]))
    }
    // Qualidade escala densidade, não inventa rota nova.
    expect(buildGroundMarksLayout("baixa").length).toBeLessThan(
      buildGroundMarksLayout("alta").length,
    )
    expect(TRAIL_ROUTES.length).toBeGreaterThanOrEqual(10)
    expect(WEAR_ZONES.length).toBeGreaterThanOrEqual(8)
  })

  it("o chão conta a obra: aldeia preexiste, pátio nasce, rampa pisa no fim", () => {
    const marks = buildGroundMarksLayout("alta")
    const villageTrail = marks.filter(
      (m) => m.kind === "trilha" && m.baseFactor >= 0.8,
    )
    const yardTrail = marks.filter(
      (m) => m.kind === "trilha" && m.baseFactor <= 0.1 && m.reveal <= 0.1,
    )
    expect(villageTrail.length).toBeGreaterThan(0)
    expect(yardTrail.length).toBeGreaterThan(0)
    // Antes da obra a rua da aldeia já lê; a trilha do pátio, não.
    for (const mark of villageTrail) {
      expect(markGrowthAt(mark, 0)).toBeGreaterThanOrEqual(0.8)
    }
    for (const mark of yardTrail) {
      expect(markGrowthAt(mark, 0)).toBeLessThanOrEqual(0.1)
      expect(markGrowthAt(mark, 1)).toBe(1)
    }

    // Pé da rampa: quase nada no começo, pisado no embarque.
    const rampFoot = marks.filter(
      (m) => m.kind === "desgaste" && m.reveal >= 0.55,
    )
    expect(rampFoot.length).toBeGreaterThan(0)
    for (const mark of rampFoot) {
      expect(markGrowthAt(mark, 0.2)).toBeLessThan(0.1)
      expect(markGrowthAt(mark, 1)).toBe(1)
    }

    // Mais marcas visíveis e chão mais marcado conforme a obra anda.
    const start = groundMarksState("alta", 1, 0)
    const middle = groundMarksState("alta", 1, 0.55)
    const end = groundMarksState("alta", 1, 1)
    expect(start.visibleMarks).toBeGreaterThan(0) // a aldeia já vivia
    expect(middle.visibleMarks).toBeGreaterThan(start.visibleMarks)
    expect(end.visibleMarks).toBeGreaterThan(middle.visibleMarks)
    expect(end.meanAlpha).toBeGreaterThan(start.meanAlpha)
    // Pegadas são a camada que mais se acumula.
    expect(end.byKind.pegada).toBeGreaterThan(start.byKind.pegada * 2)
  })

  it("zonas com relógio próprio: betume e serragem desbotam no acabamento", () => {
    const marks = buildGroundMarksLayout("alta")
    const fading = marks.filter(
      (m) => m.kind === "desgaste" && m.fadeAmount >= 0.4,
    )
    expect(fading.length).toBeGreaterThan(0)
    for (const mark of fading) {
      // Pico antes do desbote, menos no fim — sem sumir de vez.
      expect(markGrowthAt(mark, mark.fadeStart)).toBeGreaterThan(
        markGrowthAt(mark, 1),
      )
      expect(markGrowthAt(mark, 1)).toBeGreaterThan(0.3)
    }
    // Crescimento é monotônico onde não há desbote.
    for (const mark of marks.filter((m) => m.fadeAmount === 0)) {
      let previous = -1
      for (const p of [0, 0.25, 0.5, 0.75, 1]) {
        const growth = markGrowthAt(mark, p)
        expect(growth).toBeGreaterThanOrEqual(previous)
        previous = growth
      }
    }
  })

  it("chuva molha o chão: trilha e pegada leem mais, desgaste quase igual", () => {
    const marks = buildGroundMarksLayout("alta")
    const trail = marks.find((m) => m.kind === "trilha" && m.reveal === 0)!
    const footprint = marks.find((m) => m.kind === "pegada")!
    const wear = marks.find((m) => m.kind === "desgaste")!
    for (const mark of [trail, footprint]) {
      expect(markAlphaAt(mark, 1, 1, 1)).toBeGreaterThan(
        markAlphaAt(mark, 1, 1, 0),
      )
    }
    const dryWear = markAlphaAt(wear, 1, 1, 0)
    const wetWear = markAlphaAt(wear, 1, 1, 1)
    expect(wetWear).toBeGreaterThan(dryWear)
    expect(wetWear).toBeLessThan(dryWear * 1.15)
    // Alfa nunca estoura o teto, nem com chuva e intensidade cheias.
    for (const mark of marks) {
      expect(markAlphaAt(mark, 1, 1, 1)).toBeLessThanOrEqual(1)
    }
  })

  it("orçamento: 1 draw call, 0 sombra, 2 tris por marca", () => {
    for (const quality of QUALITIES) {
      const budget = environmentGroundMarksBudget(quality, 1)
      expect(budget.drawCalls).toBe(1)
      expect(budget.shadowDrawCalls).toBe(0)
      expect(budget.triangles).toBe(budget.marks * GROUND_MARK_TRIS)
      const total =
        budget.byKind.trilha +
        budget.byKind.pegada +
        budget.byKind.desgaste +
        budget.byKind.sulco
      expect(total).toBe(budget.marks)
      expect(budget.byKind.pegada).toBeGreaterThan(budget.byKind.trilha)
      expect(budget.byKind.sulco).toBeGreaterThan(0)
    }
    // Densidade acompanha a qualidade sem mudar o custo de draw calls.
    expect(environmentGroundMarksBudget("baixa", 1).marks).toBeLessThan(
      environmentGroundMarksBudget("alta", 1).marks,
    )
  })
})
