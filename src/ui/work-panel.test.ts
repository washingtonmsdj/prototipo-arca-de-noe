import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { constructionSnapshot, createGame, createVoyage, defaultConfig } from "../game"
import { gameplayUiSnapshot } from "./gameplayBridge"
import { t } from "./i18n"
import { summarizeWork, WORK_FOCUS_LIMIT } from "./work-panel"
import { WorkPanel } from "./WorkPanel"

describe("painel da obra por etapa/módulo (rodada 14)", () => {
  it("início: 379 módulos, etapa 1 disponível e resto aguardando", () => {
    const state = createGame()
    const summary = summarizeWork(state)!
    const snap = constructionSnapshot(state)
    expect(summary.modulesTotal).toBe(379)
    expect(summary.modulesDone).toBe(0)
    expect(summary.stages.map(s => s.stage)).toEqual([1, 2, 3, 4, 5, 6])
    expect(summary.stages.reduce((sum, s) => sum + s.total, 0)).toBe(379)
    const stage1 = summary.stages[0]
    expect(stage1.available).toBe(stage1.total)
    expect(summary.stages.slice(1).every(s => s.available === 0)).toBe(true)
    // Material faltante é só da frente disponível, derivado do snapshot.
    const frontier = snap.modules.filter(
      m => m.visual !== "oculto" && m.visual !== "solido",
    )
    expect(summary.missingWood).toBe(
      frontier.reduce((sum, m) => sum + m.missing.madeira, 0),
    )
    expect(summary.missingPitch).toBe(
      frontier.reduce((sum, m) => sum + m.missing.betume, 0),
    )
    expect(summary.focus.length).toBe(WORK_FOCUS_LIMIT)
    expect(summary.focus.every(m => m.stage === 1)).toBe(true)
  })

  it("módulo concluído e ajudante em módulo refletem no resumo", () => {
    const state = createGame()
    const first = summarizeWork(state)!.focus[0]
    state.modules[first.moduleId] = {
      delivered: {},
      workedSeconds: 9999,
      done: true,
    }
    const next = summarizeWork(state)!
    expect(next.modulesDone).toBe(1)
    expect(next.stages[0].done).toBe(1)
    expect(next.focus.some(m => m.moduleId === first.moduleId)).toBe(false)

    const target = next.focus[0]
    const helper = state.helpers[0]
    helper.phase = "trabalhando"
    helper.targetModuleId = target.moduleId
    const withHelper = summarizeWork(state)!
    expect(withHelper.helpersOnWork).toBe(1)
    expect(withHelper.stages[0].helperIds).toContain(helper.id)
    expect(
      withHelper.focus.find(m => m.moduleId === target.moduleId)?.helperIds,
    ).toContain(helper.id)
  })

  it("snapshot expõe obra antes da viagem e null dentro dela", () => {
    const state = createGame()
    expect(gameplayUiSnapshot(state).work?.modulesTotal).toBe(379)
    state.foodDays = 200
    state.voyage = createVoyage(defaultConfig, state.foodDays)
    expect(gameplayUiSnapshot(state).work).toBeNull()
    expect(summarizeWork(state)).toBeNull()
  })

  it("textos PT/EN sem fé, sem dias restantes e sem prazo", () => {
    for (const locale of ["pt-BR", "en-US"] as const) {
      const text = [
        t(locale, "work.title"),
        t(locale, "work.note"),
        t(locale, "work.total", { done: 1, total: 379 }),
        t(locale, "work.missing", { wood: 2, pitch: 1 }),
        t(locale, "pause.work"),
      ]
        .join(" ")
        .toLowerCase()
      expect(text).not.toMatch(/fé|faith|dias restantes|days left|prazo|deadline/)
    }
    expect(t("en-US", "work.stage6")).toContain("enclosures")
    expect(t("pt-BR", "work.kind.enclosure")).toBe("Recinto")
  })

  it("coleta do Noé desabilita com carga cheia ou sem árvores", () => {
    const summary = summarizeWork(createGame())!
    const render = (carrying: number, trees: number, woodCapacity = 20) =>
      renderToStaticMarkup(
        createElement(WorkPanel, {
          summary,
          playerWork: {
            carrying, capacity: 20, woodCapacity, wood: 0, pitch: 0, trees,
            deliver: null, work: null,
          },
          onPlayerWork: () => {},
          onClose: () => {},
        }),
      )
    const button = (html: string, label: string) =>
      html.match(new RegExp(`<button[^>]*>${label}</button>`))?.[0] ?? ""
    // Carga cheia: harvestTree/collectPitch recusam (carga_cheia);
    // depositar segue cabível.
    const full = render(20, 10)
    expect(button(full, "Coletar madeira de gofer")).toContain("disabled")
    expect(button(full, "Coletar betume")).toContain("disabled")
    expect(button(full, "Depositar a carga no estoque")).not.toContain("disabled")
    // Sem árvores: só a madeira recusa (sem_arvores); betume segue.
    const noTrees = render(0, 0)
    expect(button(noTrees, "Coletar madeira de gofer")).toContain("disabled")
    expect(button(noTrees, "Coletar betume")).not.toContain("disabled")
    // Primeiras chuvas: capacidade de madeira 19 < base 20 — com 19
    // carregando, harvestTree recusa (carga_cheia) e o botão de
    // madeira desabilita; betume ainda cabe até a base.
    const wet = render(19, 10, 19)
    expect(button(wet, "Coletar madeira de gofer")).toContain("disabled")
    expect(button(wet, "Coletar betume")).not.toContain("disabled")
    // Com espaço e árvores, as duas coletas seguem cabíveis.
    const free = render(0, 10)
    expect(button(free, "Coletar madeira de gofer")).not.toContain("disabled")
    expect(button(free, "Coletar betume")).not.toContain("disabled")
  })
})
