import { describe, expect, it } from "vitest"
import { createGame, createVoyage, defaultConfig, objectiveSnapshot } from "../game"
import { applyGatherFood, gameplayUiSnapshot } from "./gameplayBridge"
import { careSignalLabel, insideEventLines, insideTaskLabel } from "./insideRounds"
import { summarizeStock } from "./stock-panel"

describe("painel de estoque/alimento antes do embarque (rodada 13)", () => {
  it("resumo deriva estoque, carga e alimento do estado real", () => {
    const state = createGame()
    state.stockpile.madeira = 120
    state.stockpile.betume = 14
    state.carrying.madeira = 8
    state.foodDays = 42
    const summary = summarizeStock(state, objectiveSnapshot(state))!
    expect(summary.woodStock).toBe(120)
    expect(summary.pitchStock).toBe(14)
    expect(summary.woodCarrying).toBe(8)
    expect(summary.foodDays).toBe(42)
    expect(summary.minFoodDays).toBe(defaultConfig.minFoodDaysToSeal)
    expect(summary.foodMissingDays).toBe(defaultConfig.minFoodDaysToSeal - 42)
    expect(summary.foodReadyToSeal).toBe(false)
    expect(summary.gatherOptions.map(option => option.days)).toEqual([10, 30])
    expect(summary.gatherOptions[0].minutes).toBeGreaterThan(0)
  })

  it("mínimo vem do snapshot recebido, não do padrão embutido", () => {
    const state = createGame()
    state.foodDays = 42
    const objective = objectiveSnapshot(state, undefined, undefined, {
      ...defaultConfig,
      minFoodDaysToSeal: 90,
    })
    const summary = summarizeStock(state, objective)!
    expect(summary.minFoodDays).toBe(90)
    expect(summary.foodMissingDays).toBe(48)
    expect(summary.foodReadyToSeal).toBe(false)
    state.foodDays = 90
    const ready = summarizeStock(
      state,
      objectiveSnapshot(state, undefined, undefined, {
        ...defaultConfig,
        minFoodDaysToSeal: 90,
      }),
    )!
    expect(ready.foodMissingDays).toBe(0)
    expect(ready.foodReadyToSeal).toBe(true)
  })

  it("minutos de reunir vêm da config do snapshot, não do padrão", () => {
    const state = createGame()
    const objective = objectiveSnapshot(state, undefined, undefined, {
      ...defaultConfig,
      foodSecondsPerDayProvision: 60,
      seasonsEnabled: false,
    })
    const summary = summarizeStock(state, objective)!
    // 10 dias x 60 s = 10 min; 30 dias = 30 min (sem estação).
    expect(summary.gatherOptions.map(option => option.minutes)).toEqual([10, 30])
  })

  it("alimento no mínimo marca pronto sem selar nada", () => {
    const state = createGame()
    state.foodDays = defaultConfig.minFoodDaysToSeal
    const summary = summarizeStock(state, objectiveSnapshot(state))!
    expect(summary.foodMissingDays).toBe(0)
    expect(summary.foodReadyToSeal).toBe(true)
    expect(state.voyage).toBeNull()
  })

  it("bloqueios de entrada vêm do contrato, sem duplicar o alimento", () => {
    const state = createGame()
    const summary = summarizeStock(state, objectiveSnapshot(state))!
    // Obra/animais/porta faltando no início; alimento já é linha própria.
    expect(summary.blockers).toHaveLength(3)
    expect(summary.blockers[0]).toContain("porta ainda não foi construída")
    expect(summary.blockers[1]).toContain("162 grupos")
    expect(summary.blockers[2]).toContain("módulos pendentes")
    const en = summarizeStock(state, objectiveSnapshot(state), "en-US")!
    expect(en.blockers[1]).toContain("162 animal groups")
    expect(en.blockers.join(" ")).not.toContain("grupos para embarcar")
  })

  it("snapshot expõe estoque antes da viagem e null dentro dela", () => {
    const state = createGame()
    expect(gameplayUiSnapshot(state).stock).not.toBeNull()
    state.foodDays = 200
    state.voyage = createVoyage(defaultConfig, state.foodDays)
    expect(gameplayUiSnapshot(state).stock).toBeNull()
  })

  it("reunir alimento passa pelo núcleo e recusa não altera", () => {
    const state = createGame()
    const gathered = applyGatherFood(state, 30)
    expect(gathered.error).toBeNull()
    expect(gathered.gatheredDays).toBe(30)
    expect(gathered.totalDays).toBe(30)
    expect(gathered.state.foodDays).toBe(30)
    expect(gathered.state.elapsedSeconds).toBeGreaterThan(state.elapsedSeconds)

    const refused = applyGatherFood(state, 31)
    expect(refused.error).not.toBeNull()
    expect(refused.state).toBe(state)
  })

  it("glossário: recinto/enclosure, nunca baia/pen para qualquer classe", () => {
    expect(insideTaskLabel("sinais_e_quarentena", "pt-BR")).toContain(
      "recinto de observação",
    )
    expect(insideTaskLabel("sinais_e_quarentena", "en-US")).toContain(
      "observation enclosure",
    )
    expect(careSignalLabel("baia_umida", "pt-BR")).toBe("recinto úmido demais")
    expect(careSignalLabel("baia_umida", "en-US")).toBe("enclosure too damp")
    expect(careSignalLabel("em_quarentena", "en-US")).toBe(
      "in the observation enclosure",
    )
    const lines = insideEventLines(
      [{ type: "quarentena_iniciada", classe: "aves", grupoId: "pombas" }],
      "en-US",
    )
    expect(lines[0]).toContain("observation enclosure")
    expect(lines[0]).not.toContain("pen")
  })
})
