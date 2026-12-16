import { describe, expect, it } from "vitest"
import {
  advanceVoyage,
  careClassOf,
  CARE_CLASSES,
  configForDifficulty,
  createGame,
  defaultCatalog,
  deserializeGame,
  insideCalendarLabel,
  insideSnapshot,
  objectiveSnapshot,
  performInsideRound,
  playableDayDates,
  remainingIndividuals,
  sealArk,
  serializeGame,
  type GameState,
  type InsideTask,
} from "./index"

function sealed(
  difficulty: "historia" | "padrao" = "historia",
  foodDays = 380,
): GameState {
  const state = createGame(undefined, undefined, { difficulty })
  for (const m of defaultCatalog.modules) state.modules[m.id].done = true
  state.embarkedGroups = defaultCatalog.animalGroups.map((g) => g.id)
  state.foodDays = foodDays
  // Relógio alcançável: reunir a provisão custou tempo de obra
  // (gatherFood) e a floresta derrubada pagou a madeira da obra,
  // como a carga do save confere.
  state.elapsedSeconds = 40_000
  state.treesStanding = 36
  state.doorOpen = true
  const ctx = {
    catalog: defaultCatalog,
    config: configForDifficulty(difficulty),
  }
  return sealArk(state, ctx).state
}

const GOOD_DAY: InsideTask[][] = [
  ["agua_e_cochos", "racao_diurnos", "sinais_e_quarentena", "substrato_e_vedacao"],
  ["limpeza_e_compostagem", "racao_carnivoros_abstrata", "manutencao_e_faixa_de_luz", "refeicao_e_descanso"],
  ["racao_diurnos", "racao_carnivoros_abstrata", "racao_noturnos", "agua_e_cochos"],
  ["sinais_e_quarentena", "racao_noturnos"],
]

function playGoodDay(state: GameState): GameState {
  let next = state
  for (const priorities of GOOD_DAY) {
    next = performInsideRound(next, priorities, defaultCatalog).state
  }
  return next
}

describe("ano dentro jogável (rodada 5)", () => {
  it("classifica os 162 grupos nas 7 classes de cuidado", () => {
    const counts = Object.fromEntries(CARE_CLASSES.map((c) => [c, 0]))
    for (const group of defaultCatalog.animalGroups) {
      counts[careClassOf(group)] += 1
    }
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(162)
    for (const classe of CARE_CLASSES) expect(counts[classe]).toBeGreaterThan(0)
    expect(counts.aves).toBe(47)
    expect(counts.rebanho_limpo).toBe(8)
  })

  it("três rondas + vigília fecham o dia e narram a passagem", () => {
    let state = sealed("historia")
    expect(insideSnapshot(state)?.dataInterna).toBe("ano 600, mês 2, dia 17")
    const rounds: string[] = []
    for (const priorities of GOOD_DAY) {
      const result = performInsideRound(state, priorities, defaultCatalog)
      rounds.push(
        result.events.find((e) => e.type === "ronda_concluida")?.ronda ?? "",
      )
      state = result.state
    }
    expect(rounds).toEqual(["amanhecer", "meio_dia", "entardecer", "vigilia"])
    // História: chuva tem 3 dias jogáveis (0, 13, 26); a vigília narra até 13.
    expect(state.voyage?.day).toBe(13)
    expect(state.voyage?.inside.playableDaysCompleted).toBe(1)
    expect(state.voyage?.inside.lastVigilId).toBe("noe")
    expect(state.foodDays).toBeCloseTo(380 - 13)
    expect(state.doorOpen).toBe(false)
  })

  it("comprimento por fase/modo é parametrizado; história comprime mais", () => {
    const historia = playableDayDates(
      configForDifficulty("historia").insidePlayableDays,
    )
    const padrao = playableDayDates(
      configForDifficulty("padrao").insidePlayableDays,
    )
    expect(historia).toHaveLength(14)
    expect(padrao).toHaveLength(20)
    // Fase das aves segue o ritmo de sete dias do relato.
    expect(historia.filter((d) => d >= 263 && d < 314)).toEqual([263, 270, 277])
    expect(insideCalendarLabel(370)).toBe("ano 601, mês 2, dia 27")
    expect(() =>
      playableDayDates({
        chuva: 0,
        aguas_prevalecem: 3,
        repouso_e_baixa: 3,
        aves: 3,
        cobertura_e_espera: 2,
      }),
    ).toThrowError()
  })

  it("sinal antes de número; sem dias restantes nem contador de fé", () => {
    const state = sealed("padrao")
    const snapshot = objectiveSnapshot(state)
    expect(snapshot.inside?.classes).toHaveLength(7)
    for (const classe of snapshot.inside!.classes) {
      expect(Object.values(classe).some((v) => typeof v === "number")).toBe(false)
      expect(classe.sinalRotulo.length).toBeGreaterThan(0)
    }
    const keys = JSON.stringify(Object.keys(snapshot.inside!))
    expect(keys).not.toMatch(/restante|fe|felicidade|porcentagem/i)
    expect(snapshot.inside?.dataInterna).toContain("ano 600")
  })

  it("descuido vira sinal, doença vira quarentena e recuperação sem morte", () => {
    let state = sealed("padrao")
    // Só refeição/sinais fora de hora: as classes acumulam descuido.
    const neglectDay: InsideTask[][] = [
      ["refeicao_e_descanso"],
      ["refeicao_e_descanso"],
      ["refeicao_e_descanso"],
      ["refeicao_e_descanso"],
    ]
    let diseaseEvents = 0
    for (let day = 0; day < 2; day++) {
      for (const priorities of neglectDay) {
        const result = performInsideRound(state, priorities, defaultCatalog)
        diseaseEvents += result.events.filter(
          (e) => e.type === "doenca_sinalizada",
        ).length
        state = result.state
      }
    }
    expect(diseaseEvents).toBeGreaterThan(0)
    const sick = CARE_CLASSES.find(
      (c) => state.voyage!.inside.classes[c].sickGroupId,
    )!
    const sickGroup = state.voyage!.inside.classes[sick].sickGroupId!
    const before = remainingIndividuals(state, sickGroup)

    // Ronda de sinais isola; duas rondas de cuidado recuperam.
    let result = performInsideRound(
      state,
      ["sinais_e_quarentena", "agua_e_cochos", "racao_diurnos", "substrato_e_vedacao"],
      defaultCatalog,
    )
    state = result.state
    expect(state.voyage!.inside.classes[sick].quarantined).toBe(true)
    for (let i = 0; i < 4 && state.voyage!.inside.classes[sick].quarantined; i++) {
      state = performInsideRound(
        state,
        ["sinais_e_quarentena", "racao_noturnos"],
        defaultCatalog,
      ).state
      // Volta ao amanhecer para a próxima ronda de sinais, se preciso.
      while (state.voyage!.inside.currentRound !== "amanhecer") {
        state = performInsideRound(
          state,
          ["sinais_e_quarentena", "racao_noturnos"],
          defaultCatalog,
        ).state
      }
    }
    expect(state.voyage!.inside.classes[sick].quarantined).toBe(false)
    expect(remainingIndividuals(state, sickGroup)).toBe(before)
    expect(state.embarkedGroups).toHaveLength(162)
  })

  it("compostagem é selada e ração de carnívoros é abstrata, sem abate", () => {
    let state = sealed("historia")
    expect(state.voyage!.inside.carnivoreRationDays).toBeCloseTo(57)
    state = performInsideRound(state, GOOD_DAY[0], defaultCatalog).state
    const result = performInsideRound(state, GOOD_DAY[1], defaultCatalog)
    state = result.state
    expect(
      result.events.some((e) => e.type === "compostagem_selada"),
    ).toBe(true)
    expect(state.voyage!.inside.compostSealed).toBe(true)
    expect(state.voyage!.inside.sealedCompostLoad).toBeGreaterThan(0)
    expect(state.doorOpen).toBe(false)
    const snapshot = insideSnapshot(state)!
    expect(snapshot.compostagem).toContain("selada")
    expect(snapshot.racaoCarnivoros).toContain("fora de cena")
    expect(JSON.stringify(snapshot)).not.toMatch(/abate|caça|presa/i)
  })

  it("determinismo: mesma sequência, mesmo estado", () => {
    const a = playGoodDay(sealed("padrao"))
    const b = playGoodDay(sealed("padrao"))
    expect(serializeGame(a)).toBe(serializeGame(b))
  })

  it("passagem narrada sem cuidado acumula sinal; com cuidado assenta", () => {
    const neglected = advanceVoyage(sealed("padrao"), 28, {
      care: false,
    }).state
    expect(
      CARE_CLASSES.some(
        (c) => neglected.voyage!.inside.classes[c].neglectRounds >= 3,
      ),
    ).toBe(true)
    const cared = advanceVoyage(neglected, 28, { care: true }).state
    expect(
      CARE_CLASSES.every(
        (c) => cared.voyage!.inside.classes[c].neglectRounds < 3,
      ),
    ).toBe(true)
  })

  it("save faz round-trip e save antigo de viagem migra", () => {
    const state = playGoodDay(sealed("padrao"))
    const loaded = deserializeGame(serializeGame(state))
    expect(loaded.voyage?.inside).toEqual(state.voyage?.inside)

    const old = JSON.parse(serializeGame(sealed("padrao")))
    delete old.state.voyage.inside
    const migrated = deserializeGame(JSON.stringify(old))
    expect(migrated.voyage?.inside.currentRound).toBe("amanhecer")
    expect(
      Object.values(migrated.voyage!.inside.playableDaysByPhase).reduce(
        (a, b) => a + b,
        0,
      ),
    ).toBe(20)
    expect(migrated.voyage?.inside.people).toHaveLength(8)

    // Ano dentro adulterado cai na régua da dificuldade/núcleo:
    // dias por fase e capacidade não vêm do save, concluídos só
    // contam dias jogáveis já decorridos (no selamento, nenhum) e
    // classe sem descuido não inventa quarentena.
    const tampered = JSON.parse(serializeGame(sealed("padrao")))
    const inside = tampered.state.voyage.inside
    for (const phase of Object.keys(inside.playableDaysByPhase))
      inside.playableDaysByPhase[phase] = 1
    inside.roundCapacity = 6
    inside.playableDaysCompleted = 999
    inside.roundsCompleted = 999
    inside.wasteLoad = 999
    inside.sealedCompostLoad = 999
    inside.vigilIndex = 5
    inside.lastVigilId = "noe"
    const bird = defaultCatalog.animalGroups.find(
      (g) => careClassOf(g) === "aves",
    )!
    inside.classes.aves = {
      signal: "calmos",
      neglectRounds: 3,
      sickGroupId: bird.id,
      quarantined: true,
      recoveryRounds: 1,
    }
    inside.classes.carnivoros = {
      signal: "em_quarentena",
      neglectRounds: 0,
      sickGroupId: bird.id,
      quarantined: true,
      recoveryRounds: 2,
    }
    const sane = deserializeGame(JSON.stringify(tampered)).voyage!.inside
    expect(
      Object.values(sane.playableDaysByPhase).reduce((a, b) => a + b, 0),
    ).toBe(20)
    expect(sane.roundCapacity).toBe(4)
    expect(sane.playableDaysCompleted).toBe(0)
    // Rondas/resíduo soltos caem na régua do dia vivido: no
    // selamento só cabem as três rondas diurnas (a vigília fecha
    // o dia jogável e narra a passagem), resíduo só do que essas
    // rondas geram e nenhuma vigília ainda aconteceu.
    expect(sane.roundsCompleted).toBe(3)
    expect(sane.wasteLoad).toBe(3)
    expect(sane.sealedCompostLoad).toBe(3)
    // Rodízio da vigília sem dia vivido volta ao início: flag
    // solta não escolhe quem faz a primeira vigília.
    expect(sane.vigilIndex).toBe(0)
    expect(sane.lastVigilId).toBeNull()
    // Passagem narrada legítima anda o rodízio e sobrevive à
    // carga; índice além dos dias vividos cai, e fração de dia
    // não avança a viagem (quebraria o índice da vigília).
    const advanced = advanceVoyage(sealed("padrao"), 3, {
      care: true,
    }).state
    expect(
      deserializeGame(serializeGame(advanced)).voyage?.inside
        .vigilIndex,
    ).toBe(3)
    const vigilTampered = JSON.parse(serializeGame(advanced))
    vigilTampered.state.voyage.inside.vigilIndex = 6
    expect(
      deserializeGame(JSON.stringify(vigilTampered)).voyage?.inside
        .vigilIndex,
    ).toBe(0)
    expect(() => advanceVoyage(sealed("padrao"), 2.5)).toThrow()
    // Ronda atual além das concluídas volta ao amanhecer: flag
    // solta não pula direto para a vigília no selamento.
    const skipped = JSON.parse(serializeGame(sealed("padrao")))
    skipped.state.voyage.inside.currentRound = "vigilia"
    expect(
      deserializeGame(JSON.stringify(skipped)).voyage?.inside.currentRound,
    ).toBe("amanhecer")
    // Quarentena legítima permanece, com o sinal derivado dela.
    expect(sane.classes.aves).toMatchObject({
      signal: "em_quarentena",
      sickGroupId: bird.id,
      quarantined: true,
      recoveryRounds: 1,
    })
    expect(sane.classes.carnivoros).toMatchObject({
      signal: "calmos",
      sickGroupId: null,
      quarantined: false,
      recoveryRounds: 0,
    })
    // Descuido/quarentena/exaustão sem ronda nem semana vivida
    // caem: no selamento ninguém está doente nem exausto.
    const invented = JSON.parse(serializeGame(sealed("padrao")))
    const inv = invented.state.voyage.inside
    inv.classes.aves = {
      signal: "em_quarentena",
      neglectRounds: 4,
      sickGroupId: bird.id,
      quarantined: true,
      recoveryRounds: 1,
    }
    for (const person of inv.people) person.rest = "exausto"
    const calm = deserializeGame(JSON.stringify(invented)).voyage!.inside
    expect(calm.classes.aves).toMatchObject({
      signal: "calmos",
      neglectRounds: 0,
      sickGroupId: null,
      quarantined: false,
      recoveryRounds: 0,
    })
    expect(calm.people.every((p) => p.rest === "descansado")).toBe(true)
    // Com duas rondas vividas o descuido capa nelas (sem doença)
    // e exaustão sem vigília cai para o descanso de nascença.
    const twoRounds = JSON.parse(serializeGame(sealed("padrao")))
    const two = twoRounds.state.voyage.inside
    two.roundsCompleted = 2
    two.classes.aves.neglectRounds = 4
    two.people[0].rest = "exausto"
    two.people[1].rest = "cansado"
    const capped = deserializeGame(JSON.stringify(twoRounds)).voyage!.inside
    expect(capped.classes.aves.neglectRounds).toBe(2)
    expect(capped.classes.aves.sickGroupId).toBeNull()
    expect(capped.people[0].rest).toBe("descansado")
    expect(capped.people[1].rest).toBe("cansado")
  })
  it("marco cruzado na passagem da vigília é evento real, uma vez só", () => {
    // Antes só advanceVoyage (simulação) emitia marco_viagem; o
    // caminho jogável cruzava os quarenta dias sem evento de marco.
    let state = sealed("historia")
    const marcos: string[] = []
    for (let day = 0; day < 6 && state.voyage!.day < 40; day++) {
      for (const priorities of GOOD_DAY) {
        const result = performInsideRound(state, priorities, defaultCatalog)
        for (const e of result.events)
          if (e.type === "marco_viagem") marcos.push(e.marco)
        state = result.state
      }
    }
    expect(state.voyage!.day).toBeGreaterThanOrEqual(40)
    expect(marcos).toEqual(["rainEnds"])
  })

  it("marco cruzado na passagem que derrota vem antes da derrota", () => {
    const state = sealed("padrao")
    state.voyage!.day = 39
    state.foodDays = 0
    state.voyage!.condition = 1
    const result = advanceVoyage(state, 2)
    const types = result.events.map((e) => e.type)
    expect(result.state.status).toBe("derrota")
    expect(types.indexOf("marco_viagem")).toBeGreaterThanOrEqual(0)
    expect(types.indexOf("marco_viagem")).toBeLessThan(types.indexOf("derrota"))
  })
})

// Simulação completa do arco: asserções consolidadas em
// simulation.test.ts / simulation-historia.test.ts (rodada 9,
// sem duplicar a simulação pesada em cada arquivo).
