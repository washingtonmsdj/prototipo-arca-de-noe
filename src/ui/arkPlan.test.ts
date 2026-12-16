import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  createGame,
  createVoyage,
  defaultCatalog,
  type GameCatalog,
} from "../game"
import { summarizeArkPlan } from "./arkPlan"
import { gameplayUiSnapshot } from "./gameplayBridge"
import { t } from "./i18n"

describe("planta da arca por pavimento (rodada 15)", () => {
  it("início: 128 recintos posicionados, 162 grupos, 1.092 unidades", () => {
    const plan = summarizeArkPlan(createGame())
    expect(plan.decks.map(deck => deck.deck)).toEqual([1, 2, 3])
    expect(plan.decks.map(deck => deck.cells.length)).toEqual([16, 32, 80])
    expect(plan.decks.map(deck => deck.groupsTotal)).toEqual([16, 47, 99])
    expect(plan.groupsTotal).toBe(162)
    expect(plan.unitsTotal).toBe(1092)
    expect(plan.groupsAboard).toBe(0)
    expect(plan.enclosuresTotal).toBe(128)
    expect(plan.enclosuresPlotted).toBe(128)
    // Toda célula plotada tem posição normalizada e precisão de recinto.
    for (const deck of plan.decks) {
      expect(deck.unpositioned).toEqual([])
      for (const cell of deck.cells) {
        expect(cell.precision).toBe("recinto")
        expect(cell.along).not.toBeNull()
        expect(cell.along!).toBeGreaterThanOrEqual(0)
        expect(cell.along!).toBeLessThanOrEqual(1)
        expect(Math.abs(cell.across!)).toBeLessThanOrEqual(1)
        expect(cell.status).toBe("recinto_em_obra")
      }
    }
    // Lados do casco derivados do ID/âncora: BB de um lado, BE do outro.
    const sides = plan.decks[0].cells.map(cell => ({
      side: cell.side,
      sign: Math.sign(cell.across ?? 0),
    }))
    expect(sides.filter(s => s.side === "BB")).toHaveLength(8)
    expect(sides.filter(s => s.side === "BE")).toHaveLength(8)
    expect(new Set(sides.filter(s => s.side === "BB").map(s => s.sign)).size).toBe(1)
    expect(new Set(sides.filter(s => s.side === "BE").map(s => s.sign)).size).toBe(1)
  })

  it("grupo sem recinto dedicado fica listado por pavimento, sem célula", () => {
    const plan = summarizeArkPlan(createGame())
    expect(plan.decks.map(deck => deck.unplacedGroups.length)).toEqual([0, 15, 19])
    const unplaced = plan.decks.flatMap(deck => deck.unplacedGroups)
    expect(unplaced).toHaveLength(34)
    // Ocapi (sete pares aprovados) está entre os sem recinto dedicado.
    const ocapis = unplaced.find(group => group.groupId === "ocapis")
    expect(ocapis?.deck).toBe(2)
    expect(ocapis?.quantity).toBe(14)
    // Nenhum grupo sem recinto ganha célula inventada.
    const cellGroups = new Set(
      plan.decks.flatMap(deck => deck.cells.map(cell => cell.groupId)),
    )
    for (const group of unplaced) expect(cellGroups.has(group.groupId)).toBe(false)
    // Recintos + sem recinto = todos os grupos do contrato.
    expect(plan.enclosuresTotal + unplaced.length).toBe(plan.groupsTotal)
  })

  it("acessos/depósitos sem âncora são listados, nunca plotados", () => {
    const plan = summarizeArkPlan(createGame())
    expect(plan.unanchored.map(m => m.moduleId).sort()).toEqual([
      "DEPOSITOS_ALOJAMENTOS",
      "ENTRADA",
      "PORTA",
      "RAMPA_INF_MED",
      "RAMPA_MED_SUP",
    ])
    expect(plan.unanchored.every(m => m.precision === "sem_ancora")).toBe(true)
  })

  it("obra concluída e embarque refletem no status das células", () => {
    const state = createGame()
    for (const m of defaultCatalog.modules) {
      state.modules[m.id] = { delivered: {}, workedSeconds: 99999, done: true }
    }
    state.doorOpen = true
    const ready = summarizeArkPlan(state)
    expect(ready.groupsReady).toBe(162)
    expect(
      ready.decks.every(deck =>
        deck.cells.every(cell => cell.status === "pronto_para_vir"),
      ),
    ).toBe(true)

    const first = defaultCatalog.animalGroups[0]
    state.embarkedGroups = [first.id]
    const aboard = summarizeArkPlan(state)
    expect(aboard.groupsAboard).toBe(1)
    expect(aboard.unitsAboard).toBe(first.quantity)
    const cell = aboard.decks
      .flatMap(deck => deck.cells)
      .find(entry => entry.groupId === first.id)
    expect(cell?.status).toBe("a_bordo")

    // Porta fechada com recinto pronto: aguardando caminho, não obra.
    state.doorOpen = false
    const waiting = summarizeArkPlan(state)
    const waitingCell = waiting.decks
      .flatMap(deck => deck.cells)
      .find(entry => entry.groupId !== first.id)
    expect(waitingCell?.status).toBe("aguardando_caminho")
  })

  it("precisão menor que recinto não ganha posição inventada", () => {
    const catalog: GameCatalog = {
      treeCount: 0,
      modules: [
        {
          // Extremo do casco: dá a extensão longitudinal da planta.
          id: "CASCO_01",
          stage: 2,
          kind: "hull_base",
          requires: [],
          recipe: { madeira: 10 },
          workSeconds: 300,
          anchor: [-60, 0, 0],
        },
        {
          id: "RECINTO_SUP-BB-01",
          stage: 6,
          kind: "enclosure",
          requires: [],
          recipe: { madeira: 3 },
          workSeconds: 150,
          animalKey: "com-posicao",
          anchor: [10, -7.4, 9.05],
        },
        {
          // Âncora zerada sem seção no ID: contrato declara sem_ancora.
          id: "RECINTO_SOLTO",
          stage: 6,
          kind: "enclosure",
          requires: [],
          recipe: { madeira: 3 },
          workSeconds: 150,
          animalKey: "sem-posicao",
          anchor: [0, 0, 0],
        },
        {
          id: "PORTA",
          stage: 5,
          kind: "access",
          requires: [],
          recipe: { madeira: 6 },
          workSeconds: 300,
          anchor: [0, 0, 0],
        },
      ],
      animalGroups: [
        {
          id: "com-posicao",
          name: "Com posição",
          animalClass: "casal",
          deck: 3,
          quantity: 2,
          unitKind: "individuo",
          enclosureModuleId: "RECINTO_SUP-BB-01",
        },
        {
          id: "sem-posicao",
          name: "Sem posição",
          animalClass: "casal",
          deck: 3,
          quantity: 2,
          unitKind: "individuo",
          enclosureModuleId: "RECINTO_SOLTO",
        },
        {
          id: "sem-recinto",
          name: "Sem recinto",
          animalClass: "casal",
          deck: 3,
          quantity: 2,
          unitKind: "individuo",
        },
      ],
    }
    const state = createGame()
    for (const m of catalog.modules) {
      state.modules[m.id] = { delivered: {}, workedSeconds: 0, done: false }
    }
    const plan = summarizeArkPlan(state, catalog)
    expect(plan.enclosuresTotal).toBe(2)
    expect(plan.enclosuresPlotted).toBe(1)
    const deck = plan.decks.find(entry => entry.deck === 3)!
    expect(deck.cells.map(cell => cell.groupId)).toEqual(["com-posicao"])
    expect(deck.unpositioned).toHaveLength(1)
    expect(deck.unpositioned[0].groupId).toBe("sem-posicao")
    expect(deck.unpositioned[0].precision).toBe("sem_ancora")
    expect(deck.unpositioned[0].along).toBeNull()
    expect(deck.unpositioned[0].across).toBeNull()
    expect(deck.unplacedGroups.map(group => group.groupId)).toEqual(["sem-recinto"])
    expect(plan.unanchored.map(m => m.moduleId)).toEqual(["PORTA"])
  })

  it("depois da saída a planta não diz mais a bordo (Gn 8:15-19)", () => {
    const state = createGame()
    for (const m of defaultCatalog.modules) {
      state.modules[m.id] = { delivered: {}, workedSeconds: 99999, done: true }
    }
    state.embarkedGroups = defaultCatalog.animalGroups.map(g => g.id)
    state.foodDays = 180
    state.voyage = createVoyage(undefined, 180)

    // Na viagem, todos a bordo de verdade.
    const sailing = summarizeArkPlan(state)
    expect(sailing.groupsAboard).toBe(162)
    expect(sailing.unitsAboard).toBe(1092)

    // Saíram por grupos: a planta vira memória do recinto de cada
    // grupo — status "saiu", nada a bordo nem pronto para vir.
    state.voyage.exited = true
    const plan = summarizeArkPlan(state)
    expect(plan.groupsAboard).toBe(0)
    expect(plan.unitsAboard).toBe(0)
    expect(plan.groupsReady).toBe(0)
    for (const deck of plan.decks) {
      expect(deck.groupsAboard).toBe(0)
      for (const cell of deck.cells) {
        expect(cell.status).toBe("saiu")
        expect(cell.embark).toBe("saiu")
      }
      for (const group of deck.unplacedGroups) {
        expect(group.embark).toBe("saiu")
      }
    }
    expect(t("pt-BR", "planExit.status")).toBe("saíram da arca")
    expect(t("en-US", "planExit.status")).toBe("gone out of the ark")
  })

  it("fora do modo construção a planta segue a arca finalizada da cena", () => {
    // Save novo: a história está no início, mas a cena exibida é a
    // arca finalizada com todos os grupos nos recintos — a planta
    // não pode dizer "recinto ainda não concluído" nem 0 a bordo.
    const plan = summarizeArkPlan(createGame(), undefined, true)
    expect(plan.groupsAboard).toBe(162)
    expect(plan.unitsAboard).toBe(1092)
    expect(plan.groupsReady).toBe(0)
    for (const deck of plan.decks) {
      expect(deck.groupsAboard).toBe(deck.groupsTotal)
      for (const cell of deck.cells) {
        expect(cell.status).toBe("a_bordo")
        expect(cell.embark).toBe("embarcado")
        expect(cell.visual).toBe("solido")
      }
      for (const group of deck.unplacedGroups) {
        expect(group.embark).toBe("embarcado")
      }
    }
    expect(plan.unanchored.every(m => m.visual === "solido")).toBe(true)
    // O snapshot da página recebe o modo: sem construção, finalizada;
    // com construção, o estado real da história.
    expect(
      gameplayUiSnapshot(createGame(), undefined, false).plan.groupsAboard,
    ).toBe(162)
    expect(
      gameplayUiSnapshot(createGame(), undefined, true).plan.groupsAboard,
    ).toBe(0)
  })

  it("snapshot expõe a planta em qualquer fase, derivada do contrato", () => {
    const snap = gameplayUiSnapshot(createGame())
    expect(snap.plan.groupsTotal).toBe(162)
    expect(snap.plan.unitsTotal).toBe(1092)
    expect(snap.plan.decks).toHaveLength(3)
  })

  it("textos PT/EN declaram esquemático e sem posição inventada", () => {
    expect(t("pt-BR", "pause.plan")).toBe("Planta da arca")
    expect(t("en-US", "pause.plan")).toBe("Plan of the ark")
    expect(t("pt-BR", "plan.note")).toContain("não o tamanho")
    expect(t("en-US", "plan.note")).toContain("not its size")
    expect(t("pt-BR", "plan.unplacedNote")).toContain("sem posição inventada")
    expect(t("en-US", "plan.unanchoredNote")).toContain("invents no place")
    expect(t("en-US", "plan.status.aboard")).toBe("aboard")
    const text = [
      t("pt-BR", "plan.title"),
      t("pt-BR", "plan.note"),
      t("en-US", "plan.title"),
      t("en-US", "plan.note"),
    ]
      .join(" ")
      .toLowerCase()
    expect(text).not.toMatch(/\bship\b|fé|faith/)
  })
})

describe("nota de modo da planta (Agente 3)", () => {
  it("fora do modo construção, 162/162 a bordo declara a arca finalizada", () => {
    // Fora do modo construção — o padrão que o dono joga — a planta
    // mostra a arca finalizada com 162/162 a bordo, mas o diário do
    // mesmo save pode estar no momento 1: sem a nota de modo (como
    // diário/códice/conquistas já têm), a planta parecia dizer que a
    // história já embarcou todo mundo.
    expect(t("pt-BR", "planMode.note")).toContain("Arca finalizada")
    expect(t("pt-BR", "planMode.note")).toContain("não avança a história")
    expect(t("pt-BR", "planMode.noteConstruction")).toContain(
      "momento da história",
    )
    expect(t("en-US", "planMode.note")).toContain("finished ark")
    expect(t("en-US", "planMode.noteConstruction")).toContain(
      "in construction mode",
    )
    const panel = readFileSync("src/ui/ArkPlanPanel.tsx", "utf8")
    expect(panel).toContain("{note && planNote(note)}")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("note={modeNote(PANEL_PLAN)}")
  })
})
