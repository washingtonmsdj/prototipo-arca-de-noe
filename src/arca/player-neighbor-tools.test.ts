import { describe, expect, it } from "vitest"
import {
  createNeighborCarryPose, neighborCarryLoadBand, neighborCarryPose,
  resolveNeighborCarry, NEIGHBOR_CARRY_COLORS, NEIGHBOR_CARRY_NEW_DRAW_CALLS,
  NEIGHBOR_CARRY_PIECES,
  type NeighborCarryKind, type NeighborRoutine, type NeighborTrade,
} from "./player-neighbor-tools"

const pose = (
  kind: NeighborCarryKind,
  routine: NeighborRoutine = "trabalhar",
  walkBlend = 0, cycle = 0, gait = 0, stillness = 0, armRaise = 0,
) => neighborCarryPose(
  kind, routine, walkBlend, cycle, gait, stillness, armRaise,
  createNeighborCarryPose())

const TRADES: NeighborTrade[] = [
  "ferreiro", "agricultor", "pastor", "musico", "aldeao",
]

describe("resolveNeighborCarry: ofício manda, override de tarefa vence", () => {
  it("deriva o conjunto de cada ofício", () => {
    for (const trade of TRADES) {
      expect(resolveNeighborCarry(trade)).toBe(trade)
      expect(resolveNeighborCarry(trade, "auto")).toBe(trade)
    }
  })

  it("override de carga vence; nenhuma esconde o conjunto", () => {
    expect(resolveNeighborCarry("pastor", "odre")).toBe("odre")
    expect(resolveNeighborCarry("ferreiro", "feixe")).toBe("feixe")
    expect(resolveNeighborCarry("musico", "nenhuma")).toBe("nenhuma")
  })

  it("banda de carga sugerida por conjunto", () => {
    expect(neighborCarryLoadBand("ferreiro")).toBe("leve")
    expect(neighborCarryLoadBand("agricultor")).toBe("leve")
    expect(neighborCarryLoadBand("pastor")).toBe("leve")
    expect(neighborCarryLoadBand("aldeao")).toBe("leve")
    expect(neighborCarryLoadBand("musico")).toBe("sem-carga")
    expect(neighborCarryLoadBand("odre")).toBe("pesada")
    expect(neighborCarryLoadBand("saco")).toBe("pesada")
    expect(neighborCarryLoadBand("feixe")).toBe("pesada")
    expect(neighborCarryLoadBand("nenhuma")).toBe("sem-carga")
  })
})

describe("neighborCarryPose: duas peças reaproveitadas, nenhum draw call novo", () => {
  it("orçamento: só prop+tool, zero draw calls novos, cores válidas", () => {
    expect(NEIGHBOR_CARRY_PIECES).toEqual(["prop", "tool"])
    expect(NEIGHBOR_CARRY_NEW_DRAW_CALLS).toBe(0)
    for (const kind of Object.keys(NEIGHBOR_CARRY_COLORS) as NeighborCarryKind[]) {
      const colors = NEIGHBOR_CARRY_COLORS[kind]
      expect(colors.workProp).toMatch(/^#[0-9a-f]{6}$/)
      expect(colors.carryProp).toMatch(/^#[0-9a-f]{6}$/)
      expect(colors.tool).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it("nenhuma esconde as duas peças trabalhando e andando", () => {
    for (const blend of [0, .5, 1]) {
      const p = pose("nenhuma", "trabalhar", blend)
      expect(p.propScaleX).toBe(0)
      expect(p.toolRadius).toBe(0)
      expect(p.rightArmWeight).toBe(0)
      expect(p.leftArmWeight).toBe(0)
    }
  })

  it("todo ofício mostra ferramenta e prop trabalhando e andando", () => {
    for (const trade of TRADES) {
      const work = pose(trade, "trabalhar", 0)
      const walk = pose(trade, "trabalhar", 1, 0, .25)
      expect(work.propScaleX).toBeGreaterThan(0)
      expect(work.toolRadius).toBeGreaterThan(0)
      expect(walk.propScaleX).toBeGreaterThan(0)
      expect(walk.toolRadius).toBeGreaterThan(0)
      expect(work.colorMode).toBe("trabalho")
      expect(walk.colorMode).toBe("carga")
    }
  })
})

describe("neighborCarryPose: ponto de trabalho por ofício", () => {
  it("ferreiro: bigorna à frente no chão e martelo segue o golpe", () => {
    const up = pose("ferreiro", "trabalhar", 0, 1)
    const down = pose("ferreiro", "trabalhar", 0, -1)
    expect(up.propY).toBeLessThan(.5)
    expect(up.propZ).toBeGreaterThan(.4)
    expect(up.toolBY).toBeGreaterThan(down.toolBY + .5)
    expect(up.toolAX).toBeLessThan(0) // mão direita
    expect(up.propBobWeight).toBe(0) // bigorna apoiada, sem balanço do corpo
    expect(pose("ferreiro", "trabalhar", 1).propBobWeight).toBe(1)
  })

  it("agricultor: cesta no chão ao lado e enxada alcança o solo", () => {
    const down = pose("agricultor", "trabalhar", 0, -1)
    const up = pose("agricultor", "trabalhar", 0, 1)
    expect(down.propX).toBeGreaterThan(0)
    expect(down.propY).toBeLessThan(.3)
    expect(down.toolBY).toBeLessThan(.1)
    expect(up.toolBY).toBeGreaterThan(down.toolBY + .25)
  })

  it("pastor: cajado plantado no chão e odre ao quadril esquerdo", () => {
    const p = pose("pastor", "trabalhar", 0)
    expect(p.toolAY).toBe(0)
    expect(p.toolBY).toBeGreaterThan(1.2)
    expect(p.propX).toBeGreaterThan(0)
    expect(p.leftArmWeight).toBeGreaterThan(.5)
    expect(p.propBobWeight).toBe(1) // odre acompanha o corpo
    // Repouso/quietude não enterram a ponta do cajado.
    expect(pose("pastor", "conversar", 0, 0, 0, 1).toolAY).toBe(0)
    expect(pose("agricultor", "trabalhar", 0, -1, 0, 1).toolBY)
      .toBeGreaterThanOrEqual(0)
  })

  it("músico: lira ao peito com travessa sobre ela", () => {
    const p = pose("musico", "trabalhar", 0)
    expect(p.propY).toBeGreaterThan(1)
    expect(p.propZ).toBeGreaterThan(.3)
    expect(p.toolAY).toBeGreaterThan(p.propY)
    expect(p.toolAX).toBeLessThan(0)
    expect(p.toolBX).toBeGreaterThan(0)
  })
})

describe("neighborCarryPose: andando com ferramenta e carga", () => {
  it("ferreiro levanta a bolsa ao quadril e o martelo balança com a passada", () => {
    const work = pose("ferreiro", "trabalhar", 0)
    const a = pose("ferreiro", "trabalhar", 1, 0, .25)
    const b = pose("ferreiro", "trabalhar", 1, 0, .75)
    expect(a.propY).toBeGreaterThan(work.propY + .3)
    expect(a.propX).toBeGreaterThan(0) // bolsa na esquerda
    expect(a.toolBZ).not.toBeCloseTo(b.toolBZ)
    expect(a.leftArmWeight).toBeGreaterThan(.8)
    expect(a.rightArmWeight).toBeGreaterThan(.6)
  })

  it("agricultor carrega a cesta na mão e a enxada ao ombro", () => {
    const work = pose("agricultor", "trabalhar", 0)
    const walk = pose("agricultor", "trabalhar", 1, 0, .25)
    expect(walk.propY).toBeGreaterThan(work.propY + .3)
    expect(walk.toolBY).toBeGreaterThan(1.5) // ponta atrás e acima
    expect(walk.toolBZ).toBeLessThan(0)
    expect(walk.rightWristY).toBeGreaterThan(1.1)
    expect(walk.leftArmWeight).toBeGreaterThan(.8)
  })

  it("pastor planta o cajado em ritmo com a fase da passada", () => {
    const front = pose("pastor", "trabalhar", 1, 0, .75)
    const back = pose("pastor", "trabalhar", 1, 0, .25)
    expect(front.toolAY).toBe(0)
    expect(back.toolAY).toBe(0)
    expect(front.toolAZ).toBeGreaterThan(back.toolAZ + .3)
    expect(front.rightArmWeight).toBeGreaterThan(.8)
    // Odre continua ao quadril andando.
    expect(front.propX).toBeGreaterThan(0)
    expect(front.propScaleY).toBeGreaterThan(0)
  })

  it("músico segura a lira ao lado e libera a mão direita", () => {
    const work = pose("musico", "trabalhar", 0)
    const walk = pose("musico", "trabalhar", 1, 0, .25)
    expect(walk.propX).toBeGreaterThan(work.propX)
    expect(walk.leftArmWeight).toBeGreaterThan(.8)
    expect(walk.rightArmWeight).toBeLessThan(.5)
    expect(walk.toolRadius).toBeGreaterThan(0) // correia
  })

  it("cargas de tarefa: odre/saco/feixe prendem a mão certa", () => {
    const odre = pose("odre", "trabalhar", 1)
    expect(odre.leftArmWeight).toBeGreaterThan(.8)
    expect(odre.propX).toBeGreaterThan(0)
    const saco = pose("saco", "trabalhar", 1)
    expect(saco.rightArmWeight).toBeGreaterThan(.8)
    expect(saco.propY).toBeGreaterThan(1.2) // ao ombro
    expect(saco.leftArmWeight).toBeLessThan(.4)
    const feixe = pose("feixe", "trabalhar", 1)
    expect(feixe.rightArmWeight).toBeGreaterThan(.8)
    expect(feixe.leftArmWeight).toBeGreaterThan(.8)
    expect(feixe.propZ).toBeGreaterThan(.3)
  })
})

describe("neighborCarryPose: transição, repouso e social", () => {
  it("transição trabalho->andar interpola e encolhe no meio", () => {
    const work = pose("ferreiro", "trabalhar", 0)
    const mid = pose("ferreiro", "trabalhar", .5)
    const walk = pose("ferreiro", "trabalhar", 1)
    expect(mid.propY).toBeGreaterThan(work.propY)
    expect(mid.propY).toBeLessThan(walk.propY)
    expect(mid.propScaleX).toBeLessThan(
      Math.min(work.propScaleX, walk.propScaleX))
    expect(mid.colorMode).toBe("trabalho")
    expect(pose("ferreiro", "trabalhar", .51).colorMode).toBe("carga")
  })

  it("conversar/observar descansam com o conjunto, sem sumir", () => {
    for (const routine of ["conversar", "observar"] as const) {
      const rest = pose("agricultor", routine, 0)
      const walk = pose("agricultor", "trabalhar", 1)
      expect(rest.propScaleX).toBeGreaterThan(0)
      expect(rest.toolRadius).toBeGreaterThan(0)
      expect(rest.propY).toBeLessThan(walk.propY)
      expect(rest.colorMode).toBe("carga")
    }
    // Conversando, a mão livre gesticula: peso direito menor.
    expect(pose("agricultor", "conversar", 0).rightArmWeight)
      .toBeLessThan(pose("agricultor", "observar", 0).rightArmWeight)
  })

  it("aldeão ignorando segue no ponto; ferreiro ignorando descansa", () => {
    expect(pose("aldeao", "ignorar", 0).colorMode).toBe("trabalho")
    expect(pose("ferreiro", "ignorar", 0).colorMode).toBe("carga")
  })

  it("quietude abaixa sem sumir; despedida libera a mão direita", () => {
    const calm = pose("pastor", "observar", 0, 0, 0, 0, 0)
    const still = pose("pastor", "observar", 0, 0, 0, 1, 0)
    expect(still.propY).toBeLessThan(calm.propY)
    expect(still.propScaleX).toBeGreaterThan(0)
    const farewell = pose("pastor", "observar", 0, 0, 0, 1, 1)
    expect(farewell.toolRadius).toBeLessThan(still.toolRadius * .2)
    expect(farewell.rightArmWeight).toBe(0)
    expect(farewell.propScaleX).toBeGreaterThan(0) // odre fica
    expect(farewell.leftArmWeight).toBeGreaterThan(.8)
  })

  it("entradas inválidas são clampadas e a saída é reutilizada", () => {
    const out = createNeighborCarryPose()
    const p = neighborCarryPose(
      "agricultor", "trabalhar", Number.NaN, 99, Number.NaN, 99, -5, out)
    expect(p).toBe(out)
    expect(Number.isFinite(p.propY)).toBe(true)
    expect(Number.isFinite(p.toolBY)).toBe(true)
    expect(p.propScaleX).toBeGreaterThan(0)
  })
})
