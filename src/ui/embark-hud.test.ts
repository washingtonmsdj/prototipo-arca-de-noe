import { describe, expect, it } from "vitest"
import { createGame, defaultCatalog, type AnimalArrival } from "../game"
import { summarizeEmbark } from "./embark-hud"
import { gameplayUiSnapshot } from "./gameplayBridge"
import { FALLBACK_ACHIEVEMENTS } from "./achievements"
import { t } from "./i18n"

function entry(
  partial: Partial<AnimalArrival> & Pick<AnimalArrival, "groupId" | "deck" | "quantity" | "status">,
): AnimalArrival {
  return {
    name: partial.groupId,
    animalClass: partial.quantity >= 14 ? "puro" : "casal",
    enclosureModuleId: null,
    queuePosition: null,
    readyPosition: null,
    blockers: [],
    estimatedSeconds: 0,
    cumulativeReadySeconds: null,
    ...partial,
  }
}

describe("HUD de embarque (rodada 10)", () => {
  it("resume grupos/unidades embarcados e restantes por pavimento", () => {
    const summary = summarizeEmbark([
      entry({ groupId: "girafas", deck: 1, quantity: 14, status: "embarcado" }),
      entry({ groupId: "ocapis", deck: 1, quantity: 14, status: "pronto_para_chegar" }),
      entry({ groupId: "pavoes", deck: 2, quantity: 14, status: "aguardando_recinto" }),
      entry({ groupId: "formigas", deck: 3, quantity: 2, status: "aguardando_rampa" }),
      entry({ groupId: "abelhas", deck: 3, quantity: 2, status: "aguardando_porta" }),
    ])
    expect(summary.decks.map(deck => deck.deck)).toEqual([1, 2, 3])
    expect(summary.decks[0]).toMatchObject({
      totalGroups: 2, embarkedGroups: 1, remainingGroups: 1, readyGroups: 1,
      totalUnits: 28, embarkedUnits: 14, remainingUnits: 14,
    })
    expect(summary.decks[2]).toMatchObject({ totalGroups: 2, remainingUnits: 4 })
    expect(summary.totalGroups).toBe(5)
    expect(summary.totalUnits).toBe(46)
    expect(summary.next?.groupId).toBe("ocapis") // pronto vence aguardando
    expect(summary.waiting).toEqual({
      aguardando_recinto: 1, aguardando_rampa: 1, aguardando_porta: 1,
    })
  })

  it("total aprovado deriva da fila: 64 sete pares + 98 um par = 1.092", () => {
    const queue: AnimalArrival[] = []
    for (let i = 0; i < 64; i++) {
      queue.push(entry({
        groupId: `sete-${i}`, deck: (i % 3) + 1, quantity: 14,
        status: i === 0 ? "embarcado" : "aguardando_recinto",
      }))
    }
    for (let i = 0; i < 98; i++) {
      queue.push(entry({
        groupId: `par-${i}`, deck: (i % 3) + 1, quantity: 2,
        status: "aguardando_recinto",
      }))
    }
    const summary = summarizeEmbark(queue)
    expect(summary.totalGroups).toBe(162)
    expect(summary.totalUnits).toBe(1092)
    expect(summary.embarkedUnits).toBe(14)
    expect(summary.remainingUnits).toBe(1078)
  })

  it("fila vazia/tudo a bordo: next null, sem inventar próximo", () => {
    expect(summarizeEmbark([]).next).toBeNull()
    const done = summarizeEmbark([
      entry({ groupId: "girafas", deck: 1, quantity: 14, status: "embarcado" }),
    ])
    expect(done.next).toBeNull()
    expect(done.remainingGroups).toBe(0)
  })

  it("snapshot só expõe embarque na fase certa, derivado do contrato", () => {
    expect(gameplayUiSnapshot(createGame()).embark).toBeNull()
    const state = createGame()
    const first = defaultCatalog.animalGroups[0]
    state.embarkedGroups = [first.id]
    const snap = gameplayUiSnapshot(state)
    expect(snap.embark).not.toBeNull()
    expect(snap.embark?.totalGroups).toBe(defaultCatalog.animalGroups.length)
    expect(snap.embark?.embarkedGroups).toBe(1)
    expect(snap.embark?.embarkedUnits).toBe(first.quantity)
    expect(snap.embark?.decks).toHaveLength(3)
  })

  it("textos da UI citam 1.092, sem 1.080 residual", () => {
    const achievement = FALLBACK_ACHIEVEMENTS.find(item => item.id === "mil_e_oitenta")
    expect(achievement?.name).toContain("1.092")
    expect(achievement?.description).toContain("1.092 unidades de planejamento")
    expect(JSON.stringify(FALLBACK_ACHIEVEMENTS)).not.toContain("1.080")
    expect(t("pt-BR", "embark.total", {
      embarked: 1, total: 162, units: "14", totalUnits: "1.092",
    })).toContain("1.092")
    expect(t("en-US", "embark.deck2")).toBe("Middle deck")
  })
})
