import { describe, expect, it } from "vitest"
import {
  createFamilyToolPose, familyToolPose, resolveFamilyTool,
  FAMILY_TOOL_COLORS, FAMILY_TOOL_PIECES, FAMILY_TOOLS_NEW_DRAW_CALLS,
  type FamilyToolKind,
} from "./player-family-tools"

const pose = (
  kind: FamilyToolKind, cycle = 0, active = true, dip = 0, fade = 1,
) => familyToolPose(kind, cycle, active, dip, fade, createFamilyToolPose())

describe("resolveFamilyTool: fase manda, ordem prepara, override vence", () => {
  it("deriva machado/martelo/feixe/pote das fases do núcleo", () => {
    expect(resolveFamilyTool("coletando", "madeira")).toBe("machado")
    expect(resolveFamilyTool("coletando", null)).toBe("machado")
    expect(resolveFamilyTool("coletando", "betume")).toBe("pote")
    expect(resolveFamilyTool("trabalhando", "madeira")).toBe("martelo")
    expect(resolveFamilyTool("transportando", "madeira")).toBe("feixe")
    expect(resolveFamilyTool("transportando", "betume")).toBe("pote")
    expect(resolveFamilyTool("entregando", "madeira")).toBe("feixe")
    expect(resolveFamilyTool("entregando", "betume")).toBe("pote")
  })

  it("ocioso mostra a ferramenta da ordem; sem ordem, mãos livres", () => {
    expect(resolveFamilyTool("ocioso", null, "coletar_madeira")).toBe("machado")
    expect(resolveFamilyTool("ocioso", null, "coletar_betume")).toBe("pote")
    expect(resolveFamilyTool("ocioso", null, "trabalhar")).toBe("martelo")
    expect(resolveFamilyTool("ocioso", null, "transportar")).toBe("nenhum")
    expect(resolveFamilyTool("ocioso", null, "ocioso")).toBe("nenhum")
    expect(resolveFamilyTool("ocioso")).toBe("nenhum")
  })

  it("fase ativa vence a ordem; override cesto vence tudo", () => {
    expect(resolveFamilyTool("trabalhando", null, "coletar_madeira"))
      .toBe("martelo")
    expect(resolveFamilyTool("ocioso", null, "ocioso", "cesto")).toBe("cesto")
    expect(resolveFamilyTool("transportando", "madeira", "transportar", "cesto"))
      .toBe("cesto")
    expect(resolveFamilyTool("coletando", "madeira", "coletar_madeira", "auto"))
      .toBe("machado")
  })
})

describe("familyToolPose: duas peças reaproveitadas, nenhum draw call novo", () => {
  it("orçamento: só bundle+tool, zero draw calls novos", () => {
    expect(FAMILY_TOOL_PIECES).toEqual(["bundle", "tool"])
    expect(FAMILY_TOOLS_NEW_DRAW_CALLS).toBe(0)
    for (const kind of Object.keys(FAMILY_TOOL_COLORS) as FamilyToolKind[]) {
      expect(FAMILY_TOOL_COLORS[kind].bundle).toMatch(/^#[0-9a-f]{6}$/)
      expect(FAMILY_TOOL_COLORS[kind].tool).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it("nenhum esconde as duas peças (escala e raio zero)", () => {
    const p = pose("nenhum")
    expect(p.bundleScaleX).toBe(0)
    expect(p.bundleScaleY).toBe(0)
    expect(p.toolRadius).toBe(0)
  })

  it("machado ergue e desce com o ciclo; cabeça acompanha a ponta", () => {
    const up = pose("machado", 1)
    const down = pose("machado", -1)
    expect(up.toolBY).toBeGreaterThan(down.toolBY + .5)
    expect(up.bundleY).toBeCloseTo(up.toolBY)
    expect(up.bundleZ).toBeGreaterThan(up.toolAZ)
    // Cabeça maior que a do martelo, cabo na mão direita (x<0).
    expect(up.bundleScaleX).toBeGreaterThan(pose("martelo", 1).bundleScaleX)
    expect(up.toolAX).toBeLessThan(0)
  })

  it("martelo golpeia mais curto que o machado", () => {
    const axe = pose("machado", 1).toolBY - pose("machado", -1).toolBY
    const hammer = pose("martelo", 1).toolBY - pose("martelo", -1).toolBY
    expect(hammer).toBeGreaterThan(.3)
    expect(hammer).toBeLessThan(axe)
  })

  it("ferramenta pronta no ocioso descansa ao lado da perna, sem ciclo", () => {
    const a = pose("machado", 1, false)
    const b = pose("machado", -1, false)
    expect(a.toolBY).toBe(b.toolBY)
    expect(a.toolBY).toBeLessThan(-.8)
    expect(pose("martelo", 0, false).toolBY).toBeLessThan(-.8)
  })

  it("feixe abraçado com corda por cima; dip abaixa ao entregar", () => {
    const carry = pose("feixe")
    expect(carry.bundleX).toBe(0)
    expect(carry.toolAY).toBeGreaterThan(carry.bundleY)
    expect(carry.toolAX).toBeLessThan(0)
    expect(carry.toolBX).toBeGreaterThan(0)
    const deliver = pose("feixe", 0, true, 1)
    expect(deliver.bundleY).toBeLessThan(carry.bundleY)
    expect(deliver.bundleZ).toBeGreaterThan(carry.bundleZ)
  })

  it("pote pendura na alça entre as mãos; cesto fica na esquerda", () => {
    const pot = pose("pote")
    expect(pot.toolAY).toBeGreaterThan(pot.bundleY)
    expect(pot.bundleScaleY).toBeGreaterThan(pot.bundleScaleX)
    const basket = pose("cesto")
    expect(basket.bundleX).toBeGreaterThan(0)
    expect(basket.bundleScaleX).toBeGreaterThan(basket.bundleScaleY)
    expect(basket.toolAY).toBeGreaterThan(basket.bundleY)
  })

  it("fade encolhe sem inverter; entradas inválidas são clampadas", () => {
    const faded = pose("machado", 0, true, 0, .5)
    expect(faded.bundleScaleX).toBeCloseTo(pose("machado").bundleScaleX / 2)
    const wild = pose("feixe", Number.NaN, true, 99, 99)
    expect(Number.isFinite(wild.bundleY)).toBe(true)
    expect(wild.bundleScaleX).toBeCloseTo(pose("feixe").bundleScaleX)
  })

  it("reutiliza o objeto de saída (zero alocação por frame)", () => {
    const out = createFamilyToolPose()
    expect(familyToolPose("pote", 0, true, 0, 1, out)).toBe(out)
    expect(out.kind).toBe("pote")
  })
})
