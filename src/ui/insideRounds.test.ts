import { describe, expect, it } from "vitest"
import { createGame, createVoyage, insideSnapshot } from "../game"
import { applyInsideRound, gameplayUiSnapshot } from "./gameplayBridge"
import {
  INSIDE_TASKS,
  canPerformRound,
  careSignalLabel,
  familyNameLabel,
  insideEventLines,
  insideObjective,
  insideTaskLabel,
  summarizeInside,
  togglePriority,
} from "./insideRounds"

function voyageState() {
  const state = createGame()
  state.foodDays = 200
  state.voyage = createVoyage(undefined, 200)
  return state
}

describe("rondas do ano dentro (rodada 12)", () => {
  it("resumo vem do contrato real: capacidade, classes e vigília, sem dias restantes", () => {
    const state = voyageState()
    const summary = summarizeInside(insideSnapshot(state), true)
    expect(summary).not.toBeNull()
    expect(summary?.round).toBe("amanhecer")
    expect(summary?.capacity).toBe(4)
    expect(summary?.classes).toHaveLength(7)
    expect(summary?.attention).toBe(0)
    expect(summary?.family).toHaveLength(8)
    expect(summary?.nextVigilId).toBeTruthy()
    expect(summary?.compostKey).toBe("inside.compost.ok")
    expect(summary?.carnivoreKey).toBeTruthy()
    // Nenhum campo de contagem regressiva/progresso do ano no resumo.
    expect(JSON.stringify(summary)).not.toMatch(/restante|remaining|370|percent/i)
    expect(summarizeInside(null, true)).toBeNull()
    expect(gameplayUiSnapshot(createGame()).inside).toBeNull()
    expect(gameplayUiSnapshot(state).inside?.capacity).toBe(4)
  })

  it("nome relacional da família localiza pelo id, sem vazar PT em EN", () => {
    const summary = summarizeInside(insideSnapshot(voyageState()), true)!
    const names = summary.family.map(person =>
      familyNameLabel(person.id, "en-US"),
    )
    expect(names).toEqual([
      "Noah",
      "Noah's wife",
      "Shem",
      "Ham",
      "Japheth",
      "Shem's wife",
      "Ham's wife",
      "Japheth's wife",
    ])
    expect(
      summary.family.map(person => familyNameLabel(person.id, "pt-BR")),
    ).toEqual([
      "Noé",
      "Esposa de Noé",
      "Sem",
      "Cam",
      "Jafé",
      "Mulher de Sem",
      "Mulher de Cam",
      "Mulher de Jafé",
    ])
  })

  it("compostagem/ração localizam pelo id estável, não pela frase PT", () => {
    const state = voyageState()
    const inside = state.voyage!.inside
    const keys = () => {
      const summary = summarizeInside(insideSnapshot(state), true)!
      return [summary.compostKey, summary.carnivoreKey]
    }
    inside.wasteLoad = 0
    inside.carnivoreRationDays = 30
    expect(keys()).toEqual(["inside.compost.ok", "inside.carnivore.ok"])
    inside.wasteLoad = 4
    inside.carnivoreRationDays = 3
    expect(keys()).toEqual(["inside.compost.late", "inside.carnivore.low"])
    inside.wasteLoad = 9
    inside.carnivoreRationDays = 0
    expect(keys()).toEqual(["inside.compost.dry", "inside.carnivore.empty"])
    // Frase PT do contrato segue a mesma de antes, derivada do estado.
    expect(insideSnapshot(state)?.compostagem).toContain("substrato seco")
    expect(insideSnapshot(state)?.racaoCarnivoros).toBe(
      "estoque abstrato esgotado",
    )
  })

  it("cuidado por classe ordena pelo sinal nomeado mais urgente primeiro", () => {
    const state = voyageState()
    state.voyage!.inside.classes.aves.signal = "ar_pesado"
    state.voyage!.inside.classes.aves.neglectRounds = 1
    state.voyage!.inside.classes.carnivoros.signal = "sinal_de_doenca"
    state.voyage!.inside.classes.carnivoros.neglectRounds = 3
    state.voyage!.inside.classes.rebanho_limpo.signal = "em_quarentena"
    state.voyage!.inside.classes.rebanho_limpo.quarantined = true
    state.voyage!.inside.classes.rebanho_limpo.sickGroupId = "ovelhas"
    const summary = summarizeInside(insideSnapshot(state), true)!
    expect(summary.classes[0].id).toBe("carnivoros")
    expect(summary.classes[0].tone).toBe("urgente")
    expect(summary.classes[1].id).toBe("rebanho_limpo")
    expect(summary.classes[1].observationGroup).toBe("ovelhas")
    expect(summary.attention).toBe(3)
    expect(insideObjective(summary, "pt-BR")).toContain("Carnívoros e feras")
    expect(insideObjective(summary, "en-US")).toContain("sign of illness")
    expect(careSignalLabel("baia_umida", "en-US")).toBe("enclosure too damp")
  })

  it("prioridades respeitam a capacidade e nunca duplicam", () => {
    let selected = togglePriority([], "agua_e_cochos", 2)
    selected = togglePriority(selected, "racao_diurnos", 2)
    // Cheia: adicionar não muda; desmarcar libera para trocar.
    expect(togglePriority(selected, "sinais_e_quarentena", 2)).toEqual(selected)
    selected = togglePriority(selected, "agua_e_cochos", 2)
    expect(selected).toEqual(["racao_diurnos"])
    selected = togglePriority(selected, "sinais_e_quarentena", 2)
    expect(selected).toEqual(["racao_diurnos", "sinais_e_quarentena"])
    expect(canPerformRound([], 4)).toBe(false)
    expect(canPerformRound(selected, 2)).toBe(true)
    expect(canPerformRound([...selected, "agua_e_cochos"], 2)).toBe(false)
    expect(INSIDE_TASKS).toHaveLength(9)
    expect(insideTaskLabel("racao_carnivoros_abstrata", "en-US")).toContain("off-scene")
  })

  it("cumprir a ronda executa no núcleo, avança a ronda e devolve recibo PT/EN", () => {
    const state = voyageState()
    const result = applyInsideRound(state, ["agua_e_cochos", "racao_diurnos"])
    expect(result.error).toBeNull()
    expect(result.state.voyage?.inside.currentRound).toBe("meio_dia")
    expect(result.state.voyage?.inside.roundsCompleted).toBe(1)
    // Estado original intacto (ação do núcleo é pura).
    expect(state.voyage?.inside.currentRound).toBe("amanhecer")
    const pt = insideEventLines(result.events, "pt-BR")
    const en = insideEventLines(result.events, "en-US")
    expect(pt[0]).toContain("Ronda cumprida")
    expect(en[0]).toContain("Round carried out")
    expect(pt.join(" ")).not.toMatch(/dias restantes/i)
  })

  it("recibo cobre os 12 tipos de evento sem vazar variável", () => {
    const events = [
      { type: "derrota", motivo: "fome" },
      { type: "ronda_concluida", ronda: "amanhecer", dataInterna: "x" },
      { type: "tarefa_fora_de_hora", tarefa: "agua_e_cochos", ronda: "vigilia" },
      { type: "sinal_cuidado", classe: "aves", sinal: "inquietos" },
      { type: "doenca_sinalizada", classe: "aves", grupoId: "g" },
      { type: "quarentena_iniciada", classe: "aves", grupoId: "g" },
      { type: "recuperacao", classe: "aves", grupoId: "g" },
      { type: "compostagem_selada", estado: "ok" },
      { type: "refeicao_familia" },
      { type: "vigilia", pessoaId: "noe" },
      { type: "passagem_de_tempo", de: "a", para: "b" },
      { type: "marco_viagem", marco: "rainEnds", dia: 40 },
    ] as const
    for (const locale of ["pt-BR", "en-US"] as const) {
      const lines = insideEventLines([...events], locale)
      expect(lines).toHaveLength(12)
      expect(lines.join(" ")).not.toMatch(/\{\w+\}/)
    }
    // Ronda cumprida abre o recibo mesmo chegando depois da derrota.
    expect(insideEventLines([...events], "pt-BR")[0]).toContain("Ronda cumprida")
    expect(insideEventLines([...events], "pt-BR").join(" ")).toContain(
      "Marco: quarenta dias de chuva cumpridos (Gn 7:12).",
    )
    expect(insideEventLines([...events], "en-US").join(" ")).toContain(
      "Milestone: forty days of rain fulfilled (Gen 7:12).",
    )
  })

  it("recusa do núcleo não altera o estado e tarefa fora de hora é nomeada", () => {
    const state = voyageState()
    const refused = applyInsideRound(state, [])
    expect(refused.error).toBeTruthy()
    expect(refused.state).toBe(state)
    expect(refused.events).toEqual([])

    // Ração dos noturnos no amanhecer: fora de hora, recibo diz isso.
    const offHour = applyInsideRound(state, ["racao_noturnos"])
    expect(offHour.error).toBeNull()
    expect(insideEventLines(offHour.events, "pt-BR").join(" ")).toContain("Fora de hora")
    expect(insideEventLines(offHour.events, "en-US").join(" ")).toContain("Out of its hour")
  })
})
