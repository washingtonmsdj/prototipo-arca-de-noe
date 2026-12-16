import { describe, expect, it } from "vitest"
import {
  assignHelperOrder, defaultContext,
} from "../game/actions"
import {
  constructionSnapshot, embarkNextAnimal, nextAnimalArrival, sceneTick,
} from "../game/scene-contract"
import { animalPlacements } from "./enclosureLayout"
import { ANIMAL_SILHOUETTE_CLASSES } from "./animal-silhouettes"
import { createGame, createVoyage, type HelperState } from "../game/state"
import {
  ANIMAL_BLOCKAGE_BUDGET, ARRIVAL_PATH, ARRIVAL_PATH_LENGTH,
  ARRIVAL_POLL_SECONDS, placementsByGroup,
  CONSTRUCTION_BEAT_GATES, CONSTRUCTION_PLAY_BUDGET, CONSTRUCTION_SITES,
  arrivalBoundingSphere, arrivalDurationSeconds, arrivalPose,
  coverPanelPieces, defaultOrderPlan,
  createModuleAnchorXCache, helperDestination, helperVisualPhase,
  helperVisualSignature, moduleAnchorX,
  hullComplete, hullPieceCapacity, interiorDrawVisible, familyDrawVisible,
  sealBandPieces,
  hullPieceSlotCount, hullPiecesForModule, juvenileGrowthProgress,
  SCENE_BEATS_BUDGET, arrivalGuidePieces, canPreachAt,
  deckAccessPieces, doorLeafPieces, foodStockPieces, insideFamilyPosts,
  neighborCueForState, objectiveSite,
  playerInputFromDesktopView, quantizeGrowthProgress,
  sceneEnvironmentForState, sceneEnvironmentSignature, sceneModuleSummary,
  scenePublishNeedsFull,
  SCENE_ADAPTIVE_ENVIRONMENT, adaptiveDpr, createDeclaredFpsSampler,
  stepDeclaredFpsSampler, sceneTickDeltaSeconds,
  SCENE_ENVIRONMENT_BUDGET, SCENE_ENVIRONMENT_LAYERS_BUDGET,
  SCENE_ENVIRONMENT_LAYERS_OFF, sceneEnvironmentLayersOff,
  sceneMacroStateForState,
  uiSensitivityFromStorage, visibleAnimalUnits,
  OFFERING_SMOKE_ORIGIN, OFFERING_SMOKE_PUFFS,
  offeringSmokeBoundingSphere, offeringSmokePuffPose,
} from "./construction-play"
import { unifiedEnvironmentBudget } from "./environment-unificado-config"
import {
  ADAPTIVE_SHED_LAYERS, adaptiveEnvironmentBudget,
  createAdaptiveQualityState, stepAdaptiveQuality,
} from "./environment-adaptativo-config"

const ctx = defaultContext
const POST = [0, -0.3, 26] as const

function helper(patch: Partial<HelperState>): HelperState {
  return { ...createGame().helpers[0], ...patch }
}

describe("modo construção jogável: destinos e ordens (rodada 6)", () => {
  it("ordens iniciais só quando todos estão ociosos", () => {
    const state = createGame()
    const plan = defaultOrderPlan(state.helpers)
    expect(plan).toHaveLength(7)
    expect(plan?.filter((p) => p.order === "coletar_madeira")).toHaveLength(2)
    expect(plan?.filter((p) => p.order === "coletar_betume")).toHaveLength(1)
    expect(plan?.filter((p) => p.order === "transportar")).toHaveLength(2)
    expect(plan?.filter((p) => p.order === "trabalhar")).toHaveLength(2)

    const ordered = assignHelperOrder(state, "sem", "ocioso", ctx).state
    ordered.helpers[1].order = "trabalhar"
    expect(defaultOrderPlan(ordered.helpers)).toBeNull()
  })

  it("destino segue ordem/fase/alvo do núcleo, fora do casco", () => {
    const collecting = helperDestination(
      helper({ phase: "coletando", pendingResource: "madeira" }), POST, null,
    )
    expect(collecting.position).toEqual(CONSTRUCTION_SITES.madeira)

    const pitch = helperDestination(
      helper({ phase: "coletando", pendingResource: "betume" }), POST, null,
    )
    expect(pitch.position).toEqual(CONSTRUCTION_SITES.betume)

    const carrying = helperDestination(
      helper({ phase: "transportando", carrying: { madeira: 8, betume: 0 } }),
      POST, null,
    )
    expect(carrying.position).toEqual(CONSTRUCTION_SITES.estoque)
    expect(carrying.load).toBe("pesada")

    const working = helperDestination(
      helper({ phase: "trabalhando", targetModuleId: "BERCO_00" }), POST, -65,
    )
    expect(working.position).toEqual([-64, -0.3, 18])
    expect(working.key).toBe("modulo:BERCO_00")

    const idle = helperDestination(
      helper({ id: "jafe", phase: "ocioso", order: "ocioso" }), POST, null,
    )
    expect(idle.position).toEqual(POST)
  })

  it("fase visual é caminhada até chegar ao sítio", () => {
    expect(helperVisualPhase("trabalhando", 20, false)).toBe("ocioso")
    expect(helperVisualPhase("coletando", 20, true)).toBe("transportando")
    expect(helperVisualPhase("trabalhando", 1, false)).toBe("trabalhando")
    expect(helperVisualPhase("entregando", 20, true)).toBe("entregando")
  })

  it("assinatura dos ajudantes enxerga descanso, vigília, yaw e destino", () => {
    const base = [{
      id: "esposa",
      phase: "ocioso" as const,
      order: "ocioso" as const,
      position: [-40, 9.25, 0] as const,
      yaw: Math.PI,
      tool: "auto",
      vigil: false,
      rest: "descansado",
    }]
    const destinations = new Map([["esposa", { destKey: "posto:esposa" }]])
    const signature = helperVisualSignature(base, destinations)
    expect(helperVisualSignature(base, destinations)).toBe(signature)
    expect(helperVisualSignature(
      [{ ...base[0], rest: "exausto" }], destinations,
    )).not.toBe(signature)
    expect(helperVisualSignature(
      [{ ...base[0], vigil: true }], destinations,
    )).not.toBe(signature)
    expect(helperVisualSignature(
      [{ ...base[0], yaw: 0 }], destinations,
    )).not.toBe(signature)
    expect(helperVisualSignature(
      base, new Map([["esposa", { destKey: "estoque" }]]),
    )).not.toBe(signature)
  })

  it("cache do x da âncora: uma busca por snapshot, invalida no novo", () => {
    const cache = createModuleAnchorXCache()
    const modules = [
      { moduleId: "A", placement: { sceneAnchor: [-10, 0, 0] as const } },
      { moduleId: "PORTA", placement: { sceneAnchor: null } },
    ]
    expect(moduleAnchorX(cache, modules, "A")).toBe(-10)
    expect(moduleAnchorX(cache, modules, "PORTA")).toBeNull()
    expect(moduleAnchorX(cache, modules, "INEXISTENTE")).toBeNull()
    // Mesmo array: valor vem do cache mesmo se a fonte mudar por baixo
    // (snapshot é imutável entre ticks; quem troca é o array novo).
    const moved = [
      { moduleId: "A", placement: { sceneAnchor: [25, 0, 0] as const } },
    ]
    expect(moduleAnchorX(cache, modules, "A")).toBe(-10)
    expect(moduleAnchorX(cache, moved, "A")).toBe(25)
    expect(moduleAnchorX(cache, moved, "PORTA")).toBeNull()
  })

  it("publicação completa só quando estado, snapshot ou cue mudam", () => {
    const state = { tick: 1 }
    const snapshot = { modules: [] }
    const key = { state, snapshot, cue: "normal" as const }
    expect(scenePublishNeedsFull(null, key)).toBe(true)
    expect(scenePublishNeedsFull(key, { ...key })).toBe(false)
    expect(scenePublishNeedsFull(key, {
      ...key, state: { tick: 2 },
    })).toBe(true)
    expect(scenePublishNeedsFull(key, {
      ...key, snapshot: { modules: [] },
    })).toBe(true)
    expect(scenePublishNeedsFull(key, { ...key, cue: "escuta" })).toBe(true)
  })

  it("chegada: duração clampada e pose do pátio à porta em fila", () => {
    expect(arrivalDurationSeconds(60, 60)).toBe(3)
    expect(arrivalDurationSeconds(420, 60)).toBe(7)
    expect(arrivalDurationSeconds(4200, 60)).toBe(12)
    expect(ARRIVAL_PATH_LENGTH).toBeGreaterThan(70)

    const start = arrivalPose(0, 0, 2)
    expect(start.position[2]).toBeCloseTo(ARRIVAL_PATH[0][2], 0)
    const end = arrivalPose(1, 0, 2)
    expect(end.position[0]).toBeCloseTo(-55, 0)
    expect(end.position[1]).toBeCloseTo(4.5, 1)
    // Fila: o segundo indivíduo vem atrás do líder no mesmo progresso.
    const leader = arrivalPose(0.5, 0, 2)
    const follower = arrivalPose(0.5, 1, 2)
    const gap = Math.hypot(
      leader.position[0] - follower.position[0],
      leader.position[2] - follower.position[2],
    )
    expect(gap).toBeGreaterThan(1)
    // Progresso fora da faixa é clampado, nunca NaN.
    expect(arrivalPose(2, 0, 2).position[1]).toBeCloseTo(4.5, 1)
    expect(arrivalPose(-1, 0, 2).position[2]).toBeCloseTo(84, 0)
  })

  it("chegada: esfera envolvente contém a fila inteira em qualquer pose", () => {
    // Maior envelope do catálogo (elefante) e um pequeno: centro da
    // instância (pose + altura/2) mais meia diagonal do corpo nunca
    // sai da esfera — culling nunca corta animal visível.
    for (const dimensions of [[4.2, 2.4, 1.5], [0.3, 0.25, 0.15]] as const) {
      const { center, radius } = arrivalBoundingSphere(dimensions)
      const halfDiagonal = Math.hypot(...dimensions) / 2
      for (let step = 0; step <= 20; step++) {
        for (let index = 0; index < 14; index++) {
          const pose = arrivalPose(step / 20, index, dimensions[0])
          const distance = Math.hypot(
            pose.position[0] - center[0],
            pose.position[1] + dimensions[1] / 2 - center[1],
            pose.position[2] - center[2],
          )
          expect(distance + halfDiagonal).toBeLessThanOrEqual(radius)
        }
      }
    }
  })

  it("orçamento: construção soma marcadores + chegada sobre a cena", () => {
    expect(CONSTRUCTION_PLAY_BUDGET.constructionTotal).toBe(
      CONSTRUCTION_PLAY_BUDGET.sceneIntegrated
      + CONSTRUCTION_PLAY_BUDGET.moduleMarkers
      + CONSTRUCTION_PLAY_BUDGET.animalArrival,
    )
    // Durante a obra o exterior final (13) sai e o casco (1) entra.
    expect(CONSTRUCTION_PLAY_BUDGET.growingTotal).toBe(
      CONSTRUCTION_PLAY_BUDGET.constructionTotal
      - CONSTRUCTION_PLAY_BUDGET.exteriorFinal
      + CONSTRUCTION_PLAY_BUDGET.hullPieces,
    )
    // Sombra estática: só o casco projeta no modo construção;
    // personagens/chegada móveis usam sombra de contato (projetar no
    // mapa congelava a sombra onde estavam no último refresh).
    expect(CONSTRUCTION_PLAY_BUDGET.shadowAdded)
      .toBe(CONSTRUCTION_PLAY_BUDGET.hullPieces)
  })

  it("blocagem: 1.092 unidades em 162 malhas instanciadas (draw calls)", () => {
    expect(animalPlacements).toHaveLength(ANIMAL_BLOCKAGE_BUDGET.units)
    expect(new Set(animalPlacements.map((p) => p.animalKey)).size)
      .toBe(ANIMAL_BLOCKAGE_BUDGET.groups)
    expect(ANIMAL_SILHOUETTE_CLASSES).toHaveLength(
      ANIMAL_BLOCKAGE_BUDGET.instancedMeshes,
    )
    expect(CONSTRUCTION_PLAY_BUDGET.animalBlockage)
      .toBe(ANIMAL_BLOCKAGE_BUDGET.drawCalls)
    // Construção: visível só quem embarcou; finalizado: todos.
    expect(visibleAnimalUnits(animalPlacements, [])).toBe(0)
    expect(visibleAnimalUnits(animalPlacements, ["ocapis", "elefantes"]))
      .toBe(16)
    const all = [...new Set(animalPlacements.map((p) => p.animalKey))]
    expect(visibleAnimalUnits(animalPlacements, all)).toBe(1092)
  })

  it("interior só desenha quando a câmera pode vê-lo", () => {
    const closed = { doorOpen: false, hullOpen: false }
    // Fora olhando o casco fechado (spawn e aldeia): não desenha.
    expect(interiorDrawVisible({ x: -55, y: 5, z: 30 }, closed)).toBe(false)
    expect(interiorDrawVisible({ x: 0, y: 8, z: 80 }, closed)).toBe(false)
    expect(interiorDrawVisible({ x: 0, y: 40, z: 0 }, closed)).toBe(false)
    // Dentro do casco (qualquer pavimento): desenha.
    expect(interiorDrawVisible({ x: 0, y: 2, z: 0 }, closed)).toBe(true)
    expect(interiorDrawVisible({ x: 60, y: 11, z: -8 }, closed)).toBe(true)
    // Porta aberta: do lado da porta e perto do vão desenha;
    // longe ou do lado oposto, não.
    const open = { doorOpen: true, hullOpen: false }
    expect(interiorDrawVisible({ x: -55, y: 5, z: 25 }, open)).toBe(true)
    expect(interiorDrawVisible({ x: -55, y: 5, z: 60 }, open)).toBe(false)
    expect(interiorDrawVisible({ x: -55, y: 5, z: -25 }, open)).toBe(false)
    // Casco aberto (obra/cobertura removida): sempre desenha.
    expect(interiorDrawVisible(
      { x: 0, y: 40, z: 80 }, { doorOpen: false, hullOpen: true },
    )).toBe(true)
    // Histerese: visível aguenta 2 m além da fronteira (caixa e
    // porta 32→36 m) sem piscar; escondido liga no limiar de sempre
    // e visível longe demais ainda esconde.
    expect(interiorDrawVisible({ x: 70, y: 8, z: 0 }, closed)).toBe(false)
    expect(interiorDrawVisible({ x: 70, y: 8, z: 0 }, closed, true))
      .toBe(true)
    expect(interiorDrawVisible({ x: 72, y: 8, z: 0 }, closed, true))
      .toBe(false)
    expect(interiorDrawVisible({ x: -55, y: 5, z: 45 }, open)).toBe(false)
    expect(interiorDrawVisible({ x: -55, y: 5, z: 45 }, open, true))
      .toBe(true)
    expect(interiorDrawVisible({ x: -55, y: 5, z: 49 }, open, true))
      .toBe(false)
  })

  it("família só entra no gate selada (dentro); fora desenha sempre", () => {
    const outside = { x: 0, y: 8, z: 80 }
    // Obra/pouso: família fora, câmera longe do casco — desenha.
    expect(familyDrawVisible(outside, {
      doorOpen: true, hullOpen: false, doorSealed: false,
    })).toBe(true)
    // Viagem selada, câmera fora: postos de dentro não desenham.
    expect(familyDrawVisible(outside, {
      doorOpen: false, hullOpen: false, doorSealed: true,
    })).toBe(false)
    // Selada com câmera dentro ou cobertura removida: desenha.
    expect(familyDrawVisible({ x: 0, y: 2, z: 0 }, {
      doorOpen: false, hullOpen: false, doorSealed: true,
    })).toBe(true)
    expect(familyDrawVisible(outside, {
      doorOpen: false, hullOpen: true, doorSealed: true,
    })).toBe(true)
  })

  it("chegada: índice por grupo idêntico ao filter, sondagem espaçada", () => {
    const byGroup = placementsByGroup(animalPlacements)
    expect(byGroup.size).toBe(ANIMAL_BLOCKAGE_BUDGET.groups)
    let total = 0
    for (const [groupId, placements] of byGroup) {
      total += placements.length
      // Mesma ordem e mesmos objetos que o filter antigo devolvia.
      expect(placements).toEqual(
        animalPlacements.filter((p) => p.animalKey === groupId),
      )
    }
    expect(total).toBe(ANIMAL_BLOCKAGE_BUDGET.units)
    expect(byGroup.get("grupo-inexistente")).toBeUndefined()
    // Sondagem da fila: nem por frame, nem lenta a ponto de atrasar.
    expect(ARRIVAL_POLL_SECONDS).toBeGreaterThan(0)
    expect(ARRIVAL_POLL_SECONDS).toBeLessThanOrEqual(0.5)
  })

  it("crescimento juvenil: embarque 0, ano dentro até 1, quantizado", () => {
    expect(juvenileGrowthProgress({ voyage: null })).toBe(0)
    expect(juvenileGrowthProgress({ voyage: { day: 0, exited: false } })).toBe(0)
    expect(juvenileGrowthProgress({ voyage: { day: 185, exited: false } })).toBe(0.5)
    expect(juvenileGrowthProgress({ voyage: { day: 370, exited: false } })).toBe(1)
    expect(juvenileGrowthProgress({ voyage: { day: 999, exited: false } })).toBe(1)
    expect(juvenileGrowthProgress({ voyage: { day: 10, exited: true } })).toBe(1)
    expect(quantizeGrowthProgress(0.501)).toBe(0.5)
    expect(quantizeGrowthProgress(-1)).toBe(0)
    expect(quantizeGrowthProgress(2)).toBe(1)
  })

  it("resumo de módulos numa passada equivale às varreduras antigas", () => {
    const fresh = constructionSnapshot(createGame())
    expect(sceneModuleSummary(fresh.modules)).toEqual({
      hullComplete: false,
      doorReveal: 0,
      floorsDone: [false, false, false],
    })
    const doneState = createGame()
    for (const progress of Object.values(doneState.modules)) progress.done = true
    const done = constructionSnapshot(doneState)
    const summary = sceneModuleSummary(done.modules)
    expect(summary.hullComplete).toBe(hullComplete(done.modules))
    expect(summary.doorReveal).toBe(1)
    expect(summary.floorsDone).toEqual([true, true, true])
    // Sem módulo de casco/pavimento: nada fecha por vacuidade.
    expect(sceneModuleSummary([])).toEqual({
      hullComplete: false,
      doorReveal: 0,
      floorsDone: [false, false, false],
    })
  })

  it("casco cresce por seção/etapa e fecha só com a etapa 5 sólida", () => {
    const fresh = constructionSnapshot(createGame())
    expect(hullComplete(fresh.modules)).toBe(false)
    // Slots estáveis: berço/base/quadros/pisos/laterais/telhado/pontas.
    expect(hullPieceSlotCount(fresh.modules)).toBe(491)
    for (const module of fresh.modules) {
      const pieces = hullPiecesForModule(module)
      expect(pieces, module.moduleId).toHaveLength(hullPieceCapacity(module.kind))
      // Nada trabalhado: nenhuma peça visível sobre o canteiro vazio.
      for (const piece of pieces) expect(piece.scale).toEqual([0, 0, 0])
    }
    // Obra completa: casco fechado e peças no envelope final.
    const doneState = createGame()
    for (const progress of Object.values(doneState.modules)) progress.done = true
    const done = constructionSnapshot(doneState)
    expect(hullComplete(done.modules)).toBe(true)
    const pieces = done.modules.flatMap((m) => hullPiecesForModule(m))
      .filter((piece) => piece.scale.some((axis) => axis > 0))
    // 491 slots menos os 2 zeros de preenchimento de cada lateral
    // comum (53 x 2); a lateral da porta usa os 3 slots.
    expect(pieces).toHaveLength(491 - 106)
    for (const piece of pieces) {
      expect(Math.abs(piece.position[0])).toBeLessThanOrEqual(67.5)
      expect(piece.position[1]).toBeGreaterThanOrEqual(-0.3)
      expect(piece.position[1]).toBeLessThanOrEqual(13.5)
      expect(Math.abs(piece.position[2])).toBeLessThanOrEqual(11.25)
    }
    // Lateral da porta deixa vão; extremidades fecham as pontas.
    const doorSide = hullPiecesForModule(
      done.modules.find((m) => m.moduleId === "LATERAL_BB_02")!,
    )
    expect(doorSide.every((piece) => piece.scale[0] > 0)).toBe(true)
    // Meio do trabalho: peça parcial, ancorada, sem passar do envelope.
    const half = hullPiecesForModule({
      ...fresh.modules.find((m) => m.moduleId === "LATERAL_BE_13")!,
      visual: "erguendo", revealFraction: 0.5,
    })
    expect(half[0].scale[1]).toBeCloseTo(6.3)
    expect(half[0].position[1]).toBeCloseTo(0.6 + 3.15)
    // Beat 4 do gate destravado; selo dev segue fechado nos demais.
    expect(CONSTRUCTION_BEAT_GATES.find((g) => g.beat === 4)?.status)
      .toBe("provado")
  })
})

describe("loop jogável mínimo no núcleo (o que a cena dirige)", () => {
  it("ordens iniciais + sceneTick fazem a obra andar sozinha", () => {
    let state = createGame()
    for (const step of defaultOrderPlan(state.helpers)!) {
      state = assignHelperOrder(state, step.helperId, step.order, ctx).state
    }
    // 2 h de jogo a 60x, agregadas em frames de 1 s real quantizados
    // pelo passo fixo da cena (carry entre frames) — mesmo caminho que
    // frames de 1/60 s, sem custo de teste desnecessário.
    let carry = 0
    for (let frame = 0; frame < 120; frame++) {
      const result = sceneTick(state, 1, {
        ctx, speed: 60, fixedStepGameSeconds: 60,
        maxFrameDeltaSeconds: 1, maxGameSecondsPerTick: 3600,
        carryGameSeconds: carry,
      })
      carry = result.remainderGameSeconds
      state = result.state
    }
    const done = Object.values(state.modules).filter((m) => m.done).length
    expect(state.elapsedSeconds).toBeGreaterThan(1.9 * 3600)
    expect(done).toBeGreaterThan(10)
    expect(state.treesStanding).toBeLessThan(190)
  })

  it("recinto pronto + porta aberta: fila entrega grupo e embarca", () => {
    const state = createGame()
    // Obra completa declarada: o teste é da fila/embarque, não da obra.
    for (const progress of Object.values(state.modules)) progress.done = true
    state.doorOpen = true
    const next = nextAnimalArrival(
      state, ctx.catalog, ctx.config.embarkSecondsPerIndividual,
    )
    expect(next?.status).toBe("pronto_para_chegar")
    expect(next?.deck).toBe(1)

    const embarked = embarkNextAnimal(state, ctx)
    expect(embarked.groupId).toBe(next?.groupId)
    expect(embarked.state.embarkedGroups).toEqual([next?.groupId])
    expect(embarked.events.some((e) => e.type === "grupo_embarcado")).toBe(true)

    // Porta fechada: ninguém está pronto, embarque é no-op sem erro.
    const closed = { ...state, doorOpen: false }
    expect(nextAnimalArrival(closed, ctx.catalog)).toBeNull()
    expect(embarkNextAnimal(closed, ctx).groupId).toBeNull()
  })
})

describe("gate por beat do selo dev (X2)", () => {
  it("19 beats provados na cena; selo dev não sai sozinho (decisão UI)", async () => {
    const { CONSTRUCTION_BEAT_GATES, constructionDevSealGate } =
      await import("./construction-play")
    expect(CONSTRUCTION_BEAT_GATES.map((g) => g.beat)).toEqual(
      Array.from({ length: 19 }, (_, i) => i + 1),
    )
    const gate = constructionDevSealGate()
    expect(gate.ready).toBe(true)
    expect(gate.blockers).toEqual([])
  })
})

describe("clima/águas/epílogo/pouso por estado real (rodada 8)", () => {
  const at = (patch: Partial<ReturnType<typeof createVoyage>>) => {
    const state = createGame()
    state.voyage = { ...createVoyage(), ...patch }
    return sceneEnvironmentForState(state)
  }

  it("antes da viagem: neutro, só a estação da obra tinge o vale", () => {
    const fresh = sceneEnvironmentForState(createGame())
    expect(fresh.rainIntensity).toBe(0)
    expect(fresh.floodLevel).toBe(0)
    expect(fresh.rainbowIntensity).toBe(0)
    expect(fresh.pousoPhase).toBeNull()
    expect(fresh.hideValley).toBe(false)
    expect(fresh.doorSealed).toBe(false)
    const winter = createGame()
    winter.logistics.lastSeason = "inverno"
    expect(sceneEnvironmentForState(winter).season).toBe("inverno-chuvoso")
  })

  it("chuva 40 dias e águas prevalecendo até o repouso (Gn 7:12/7:24)", () => {
    expect(at({ day: 0 }).rainIntensity).toBe(0)
    expect(at({ day: 10 }).rainIntensity).toBe(1)
    expect(at({ day: 10 }).interiorPhase).toBe("chuva")
    expect(at({ day: 10 }).doorSealed).toBe(true)
    expect(at({ day: 41 }).rainIntensity).toBe(0)
    expect(at({ day: 100 }).floodLevel).toBe(1)
    expect(at({ day: 100 }).interiorPhase).toBe("aguas")
    // Baixa: flood recua sem voltar a subir, interior repouso/baixa.
    const levels = [150, 190, 223, 270, 314, 370].map(
      (day) => at({ day }).floodLevel,
    )
    expect(levels).toEqual([...levels].sort((a, b) => b - a))
    expect(levels[levels.length - 1]).toBe(0)
    expect(at({ day: 170 }).interiorPhase).toBe("repouso")
    expect(at({ day: 240 }).interiorPhase).toBe("baixa")
    expect(at({ day: 300 }).interiorPhase).toBe("aves")
    expect(at({ day: 330 }).interiorPhase).toBe("cobertura")
    expect(at({ day: 365 }).interiorPhase).toBe("espera")
    expect(at({ day: 365 }).dryingIntensity).toBeGreaterThan(0.9)
  })

  it("corvo/pomba: voo visível só no dia do envio registrado", () => {
    expect(at({ day: 263, ravenSentDay: 263 }).birdState).toBe("sai")
    expect(at({ day: 263, ravenSentDay: 263 }).birdKind).toBe("corvo")
    expect(at({ day: 264, ravenSentDay: 263 }).birdState).toBe("ausente")
    expect(at({ day: 284, doveSendDays: [277, 284], oliveLeaf: true })
      .birdState).toBe("volta-com-ramo")
    expect(at({ day: 291, doveSendDays: [277, 284, 291], doveDidNotReturn: true })
      .birdState).toBe("nao-volta")
  })

  it("pouso por fase e arco só com a aliança, nunca antes", () => {
    const saida = at({ day: 370, exited: true })
    expect(saida.pousoPhase).toBe("saida")
    expect(saida.hideValley).toBe(true)
    expect(saida.doorSealed).toBe(false)
    expect(saida.rainbowIntensity).toBe(0)
    expect(at({ day: 370, exited: true, altarBuilt: true }).pousoPhase)
      .toBe("altar")
    expect(at({ day: 370, exited: true, altarBuilt: true }).rainbowIntensity)
      .toBe(0)
    const livre = at({
      day: 370, exited: true, altarBuilt: true, covenant: true,
    })
    expect(livre.pousoPhase).toBe("modo-livre")
    expect(livre.rainbowIntensity).toBe(1)
    expect(livre.clearingIntensity).toBe(1)
    expect(livre.dryingIntensity).toBe(1)
  })

  it("assinatura quantizada estável e orçamento do epílogo mais barato", () => {
    expect(sceneEnvironmentSignature(at({ day: 100 })))
      .toBe(sceneEnvironmentSignature(at({ day: 101 })))
    expect(sceneEnvironmentSignature(at({ day: 100 })))
      .not.toBe(sceneEnvironmentSignature(at({ day: 200 })))
    expect(SCENE_ENVIRONMENT_BUDGET.voyagePeakTotal).toBe(
      CONSTRUCTION_PLAY_BUDGET.constructionTotal
      + SCENE_ENVIRONMENT_BUDGET.rain
      + SCENE_ENVIRONMENT_BUDGET.flood
      + SCENE_ENVIRONMENT_BUDGET.interiorAtmosphere
      + SCENE_ENVIRONMENT_BUDGET.sealBand
      + SCENE_ENVIRONMENT_BUDGET.challon,
    )
    expect(SCENE_ENVIRONMENT_BUDGET.epilogueTotal).toBe(
      CONSTRUCTION_PLAY_BUDGET.constructionTotal
      + SCENE_ENVIRONMENT_BUDGET.pouso
      + SCENE_ENVIRONMENT_BUDGET.rainbow
      + SCENE_ENVIRONMENT_BUDGET.offeringSmoke
      - SCENE_ENVIRONMENT_BUDGET.hiddenAtPouso,
    )
    // Beats destravados nas rodadas 8-9; selo dev segue fechado.
    for (const beat of [10, 11, 12, 15, 16, 17, 18, 19]) {
      expect(CONSTRUCTION_BEAT_GATES.find((g) => g.beat === beat)?.status)
        .toBe("provado")
    }
    // Rodada 10 destravou o 13; rodada 11 destravou 5 e 14.
    expect(CONSTRUCTION_BEAT_GATES.find((g) => g.beat === 13)?.status)
      .toBe("provado")
    expect(CONSTRUCTION_BEAT_GATES.find((g) => g.beat === 14)?.status)
      .toBe("provado")
  })

  it("selagem por evento: banda cresce no 1º dia e some na saída", () => {
    expect(sceneEnvironmentForState(createGame()).sealingProgress).toBe(0)
    expect(at({ day: 0 }).sealingProgress).toBe(0)
    expect(at({ day: 0.5 }).sealingProgress).toBe(0.5)
    expect(at({ day: 1 }).sealingProgress).toBe(1)
    expect(at({ day: 100 }).sealingProgress).toBe(1)
    expect(at({ day: 370, exited: true }).sealingProgress).toBe(0)
    const band = sealBandPieces(1)
    expect(band).toHaveLength(4)
    expect(band.every((p) => p.scale.every((s) => s > 0))).toBe(true)
    expect(sealBandPieces(0).every((p) => p.scale[0] === 0)).toBe(true)
    // Banda ao redor do vão da porta (x -55), fora do casco (z>11).
    expect(band.every((p) => Math.abs(p.position[0] + 55) <= 1.7)).toBe(true)
    expect(band.every((p) => p.position[2] > 11)).toBe(true)
  })

  it("cobertura removida a partir de 314: painéis empilham, teto some", () => {
    expect(at({ day: 313 }).coverRemovalProgress).toBe(0)
    expect(at({ day: 317.5 }).coverRemovalProgress).toBe(0.5)
    expect(at({ day: 321 }).coverRemovalProgress).toBe(1)
    expect(at({ day: 370, exited: true }).coverRemovalProgress).toBe(1)
    const panels = coverPanelPieces(1)
    expect(panels).toHaveLength(18)
    // Empilhados ao lado do casco, perto do chão, sem inclinação.
    expect(panels.every((p) => Math.abs(p.position[2]) >= 19)).toBe(true)
    expect(panels.every((p) => p.position[1] < 1.5)).toBe(true)
    expect(panels.every((p) => p.rotation[0] === 0)).toBe(true)
    expect(coverPanelPieces(0).every((p) => p.scale[0] === 0)).toBe(true)
    const roof = {
      moduleId: "COBERTURA_00", kind: "roof", stage: 5,
      visual: "solido", revealFraction: 1,
      placement: { sectionIndex: 0, side: null },
    } as const
    expect(hullPiecesForModule(roof)[0].scale[0]).toBeGreaterThan(0)
    expect(hullPiecesForModule(roof, { coverRemoved: true })
      .every((p) => p.scale[0] === 0)).toBe(true)
  })

  it("altar com fumaça só com oferta; modo livre não repete", () => {
    const base = { day: 370, exited: true, altarBuilt: true }
    expect(at(base).offeringSmoke).toBe(false)
    expect(at({ ...base, offeredGroups: ["ovelhas"] }).offeringSmoke)
      .toBe(true)
    const livre = at({ ...base, offeredGroups: ["ovelhas"], covenant: true })
    expect(livre.offeringSmoke).toBe(false)
    expect(livre.freeMode).toBe(true)
    expect(at(base).freeMode).toBe(false)
    expect(at({ day: 100 }).offeringSmoke).toBe(false)
  })
})

describe("entrada do jogador: desktop/UI -> NoePlayer (bloqueador Deck)", () => {
  it("view do desktop manda: câmera por dispositivo e bindings efetivos", () => {
    const props = playerInputFromDesktopView({
      settings: {
        camera: {
          mouseSensitivity: 1.4, gamepadSensitivity: 0.7,
          invertMouseY: false, invertGamepadY: true, deadzone: 0.25,
        },
      },
      effective: {
        Gameplay: {
          Interact: { keyboard: "KeyF", gamepadButton: 2 },
          Run: { keyboard: null, gamepadButton: 10 },
          CenterCamera: { keyboard: "KeyC", gamepadButton: null },
        },
      },
    }, 1)
    expect(props.cameraSettings).toEqual({
      mouseSensitivity: 1.4, gamepadSensitivity: 0.7,
      invertMouseY: false, invertGamepadY: true, deadzone: 0.25,
    })
    expect(props.inputBindings).toEqual({
      interactKeyboard: "KeyF", runKeyboard: null,
      centerCameraKeyboard: "KeyC",
      interactGamepadButton: 2, runGamepadButton: 10,
      centerCameraGamepadButton: null,
    })
  })

  it("sem ponte, sensibilidade da UI vale p/ mouse e gamepad; sem nada, neutro", () => {
    expect(playerInputFromDesktopView(null, 1.6).cameraSettings).toEqual({
      mouseSensitivity: 1.6, gamepadSensitivity: 1.6,
    })
    expect(playerInputFromDesktopView(null, 9).cameraSettings
      ?.mouseSensitivity).toBe(2)
    expect(playerInputFromDesktopView(null, null)).toEqual({})
    expect(playerInputFromDesktopView("lixo", undefined)).toEqual({})
    // Ação ausente na view não inventa binding (padrão do contrato).
    const partial = playerInputFromDesktopView(
      { settings: { camera: {} }, effective: { Gameplay: {} } }, null,
    )
    expect(partial.inputBindings).toEqual({})
  })

  it("sensibilidade persistida da UI é lida do storage com segurança", () => {
    const storage = {
      getItem: (key: string) => key === "arca-de-noe:settings"
        ? JSON.stringify({ sensitivity: 1.3 }) : null,
    }
    expect(uiSensitivityFromStorage(storage)).toBe(1.3)
    expect(uiSensitivityFromStorage({ getItem: () => "{" })).toBeNull()
    expect(uiSensitivityFromStorage(null)).toBeNull()
  })
})


describe("beats na cena (rodada 10, provados)", () => {
  it("pregação só junto à aldeia, fora da viagem; cue escuta/despedida", () => {
    expect(canPreachAt([-24, -0.3, 104],
      { voyage: false, status: "em_andamento" })).toBe(true)
    expect(canPreachAt([-55, 5, 18],
      { voyage: false, status: "em_andamento" })).toBe(false)
    expect(canPreachAt([-24, -0.3, 104],
      { voyage: true, status: "em_andamento" })).toBe(false)
    const base = { embarkedGroups: 0, totalGroups: 162, voyage: false }
    expect(neighborCueForState({ ...base, preachListenLeft: 3 }))
      .toBe("escuta")
    expect(neighborCueForState({ ...base, preachListenLeft: 0 }))
      .toBe("normal")
    // Todos embarcados, antes da selagem: despedida (beat 9).
    expect(neighborCueForState({
      ...base, embarkedGroups: 162, preachListenLeft: 3,
    })).toBe("despedida")
    expect(neighborCueForState({
      ...base, embarkedGroups: 162, voyage: true, preachListenLeft: 0,
    })).toBe("normal")
  })

  it("farol no sítio do objetivo vigente; objetivo desconhecido sem farol", () => {
    expect(objectiveSite("preparar-canteiro"))
      .toEqual(CONSTRUCTION_SITES.madeira)
    expect(objectiveSite("embarcar-animais")).toEqual(ARRIVAL_PATH[0])
    expect(objectiveSite("inventado")).toBeNull()
  })

  it("estoque visível cresce com os dias de provisão, slots fixos", () => {
    const empty = foodStockPieces(0)
    expect(empty).toHaveLength(24)
    expect(empty.every((piece) => piece.scale[0] === 0)).toBe(true)
    const half = foodStockPieces(190)
      .filter((piece) => piece.scale[0] > 0)
    expect(half).toHaveLength(12)
    expect(foodStockPieces(9999)
      .every((piece) => piece.scale[0] > 0)).toBe(true)
  })

  it("porta em blocagem cresce tábua a tábua e some quando pronta", () => {
    expect(doorLeafPieces(0, false)
      .every((piece) => piece.scale[0] === 0)).toBe(true)
    const mid = doorLeafPieces(0.5, false)
    expect(mid.filter((piece) => piece.scale[1] > 0).length)
      .toBeGreaterThanOrEqual(2)
    expect(mid.every((piece) => Math.abs(piece.position[0] + 55) < 1.6))
      .toBe(true)
    expect(doorLeafPieces(1, true)
      .every((piece) => piece.scale[0] === 0)).toBe(true)
  })

  it("acessos aparecem por pavimento pronto; guia só ativo no embarque", () => {
    expect(deckAccessPieces([true, false, false])
      .every((piece) => piece.scale[0] === 0)).toBe(true)
    const access = deckAccessPieces([true, true, true])
    expect(access).toHaveLength(2)
    expect(access.every((piece) => piece.scale[0] > 0)).toBe(true)
    expect(arrivalGuidePieces(false)
      .every((piece) => piece.scale[0] === 0)).toBe(true)
    expect(arrivalGuidePieces(true)
      .every((piece) => piece.scale[1] === 1)).toBe(true)
  })

  it("rondas: família dentro com cesto; vigília no pavimento superior", () => {
    const round = insideFamilyPosts("amanhecer", null)
    expect(round).toHaveLength(7)
    expect(round.every((post) => post.tool === "cesto")).toBe(true)
    expect(round.every((post) => Math.abs(post.position[2]) <= 2.4))
      .toBe(true)
    const vigil = insideFamilyPosts("vigilia", "sem")
    const watcher = vigil.find((post) => post.vigil)
    expect(watcher?.id).toBe("sem")
    expect(watcher?.position[1]).toBeGreaterThan(9)
    expect(vigil.filter((post) => !post.vigil)
      .every((post) => post.position[1] < 2)).toBe(true)
  })

  it("challon e progresso do voo ligados ao estado (beat 14)", () => {
    const state = createGame()
    state.voyage = {
      ...createVoyage(), day: 263.5, windowOpen: true, ravenSentDay: 263,
    }
    const env = sceneEnvironmentForState(state)
    expect(env.windowOpen).toBe(true)
    expect(env.birdKind).toBe("corvo")
    expect(env.birdProgress).toBe(0.5)
    expect(sceneEnvironmentForState(createGame()).windowOpen).toBe(false)
  })

  it("gate rodada 11: 19/19 provados; orçamento +6 no pico da obra", () => {
    for (const beat of [1, 2, 5, 6, 7, 8, 9, 13, 14]) {
      expect(CONSTRUCTION_BEAT_GATES.find((g) => g.beat === beat)?.status)
        .toBe("provado")
    }
    const blockers = CONSTRUCTION_BEAT_GATES
      .filter((gate) => gate.status !== "provado")
      .map((gate) => gate.beat)
    expect(blockers).toEqual([])
    expect(SCENE_BEATS_BUDGET.peakAdded).toBe(6)
    expect(SCENE_BEATS_BUDGET.stagedNavigation).toBe(5)
  })
})

describe("beats 5 e 14 fechados (rodada 11)", () => {
  it("navegação por etapa: barreiras/rampas por pavimento, fim desliga tudo", async () => {
    const { stagedNavigationPieces } = await import("./construction-play")
    const active = (floorsDone: [boolean, boolean, boolean],
      hullComplete = false) => stagedNavigationPieces({ floorsDone, hullComplete })
      .filter((piece) => piece.active).map((piece) => piece.id)
    // Obra no início: porta e pés de acesso barrados, nenhuma rampa.
    expect(active([false, false, false]))
      .toEqual(["porta", "acesso-2", "acesso-3"])
    // Pavimentos 1+2 prontos: rampa-2 andável, acesso-3 segue barrado.
    expect(active([true, true, false]))
      .toEqual(["porta", "acesso-3", "rampa-2"])
    // Todos os pavimentos, casco aberto: as duas rampas, porta barrada.
    expect(active([true, true, true]))
      .toEqual(["porta", "rampa-2", "rampa-3"])
    // Casco fechado: tudo desliga — colisão final é a original.
    expect(active([true, true, true], true)).toEqual([])
    expect(active([false, false, false], true)).toEqual([])
    const pieces = stagedNavigationPieces({
      floorsDone: [true, true, true], hullComplete: false,
    })
    expect(pieces).toHaveLength(5)
    // Rampa casa o regex andável do SceneCollision; barreira não.
    const walkable = /Terrain_|Tabua_Rampa_Elevada|Rampa_Animal_4m_Largura|Piso|Pavimento|Patamar|Soleira/i
    for (const piece of pieces) {
      expect(walkable.test(piece.name)).toBe(piece.kind === "rampa")
    }
  })

  it("grid XZ + raycast exato: barreira bloqueia, desligada some, rampa sustenta", async () => {
    const THREE = await import("three")
    const { SceneCollision, SOLID, WALKABLE } =
      await import("./SceneCollision")
    const { stagedNavigationPieces, STAGED_NAV_OFF_Y } =
      await import("./construction-play")
    const scene = new THREE.Group()
    const meshes = new Map<string, InstanceType<typeof THREE.Mesh>>()
    for (const piece of stagedNavigationPieces({
      floorsDone: [true, true, false], hullComplete: false,
    })) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial(),
      )
      mesh.name = piece.name
      mesh.position.set(...(piece.active
        ? piece.position
        : [piece.position[0], STAGED_NAV_OFF_Y, piece.position[2]] as
          [number, number, number]))
      mesh.rotation.set(...piece.rotation)
      mesh.scale.set(...piece.scale)
      mesh.visible = piece.active
      scene.add(mesh)
      meshes.set(piece.id, mesh)
    }
    const player = new THREE.Group()
    scene.add(player)
    const collision = new SceneCollision(scene, player)
    const ray = new THREE.Raycaster()
    // Barreira da porta ativa bloqueia o vão (raio horizontal sul->norte).
    ray.set(new THREE.Vector3(-55, 6.2, 14), new THREE.Vector3(0, 0, -1))
    ray.far = 6
    expect(collision.firstHit(ray, SOLID, 0.28)?.object.name)
      .toBe("Barreira_Etapa_porta")
    // Desligar = descer p/ debaixo do chão: mesmo grid, nenhum hit.
    const door = meshes.get("porta")!
    door.position.y = STAGED_NAV_OFF_Y
    door.visible = false
    scene.updateMatrixWorld(true)
    expect(collision.firstHit(ray, SOLID, 0.28)).toBeUndefined()
    // Rampa-2 ativa é chão: raio p/ baixo no meio dela acerta ~2,75 m.
    ray.set(new THREE.Vector3(-50, 6, 6), new THREE.Vector3(0, -1, 0))
    ray.far = 30
    const ground = collision.firstHit(ray, WALKABLE)
    expect(ground?.object.name).toBe("Patamar_Acesso_Pavimento_2")
    expect(ground!.point.y).toBeGreaterThan(2.5)
    expect(ground!.point.y).toBeLessThan(3)
    // Barreira do acesso-3 ativa bloqueia o pé da subida ao superior.
    ray.set(new THREE.Vector3(-58, 5.95, 6), new THREE.Vector3(1, 0, 0))
    ray.far = 6
    expect(collision.firstHit(ray, SOLID, 0.28)?.object.name)
      .toBe("Barreira_Etapa_acesso-3")
  })

  it("ave na cena: sequência challon->corvo->pomba com espera de 7 dias", async () => {
    const { birdActionForState, canActAtChallon, CHALLON_SITE } =
      await import("./construction-play")
    const { openWindow, sendRaven, sendDove } =
      await import("../game/voyage")
    let state = createGame()
    state.voyage = { ...createVoyage(), day: 262 }
    // Cedo demais: nada a fazer, libera no marco 263.
    expect(birdActionForState(state))
      .toEqual({ action: null, waitUntilDay: 263, doveSendings: 0 })
    state.voyage.day = 263
    expect(birdActionForState(state).action).toBe("abrir-challon")
    state = openWindow(state).state
    expect(birdActionForState(state).action).toBe("enviar-corvo")
    state = sendRaven(state).state
    expect(birdActionForState(state).action).toBe("enviar-pomba")
    state = sendDove(state).state
    expect(state.voyage!.doveSendDays).toEqual([263])
    // Espera de sete dias (Gn 8:10,12): cena não oferece, núcleo recusa.
    state.voyage!.day = 269
    expect(birdActionForState(state))
      .toEqual({ action: null, waitUntilDay: 270, doveSendings: 1 })
    expect(() => sendDove(state)).toThrow(/sete dias/)
    state.voyage!.day = 270
    expect(birdActionForState(state).action).toBe("enviar-pomba")
    state = sendDove(state).state
    state.voyage!.day = 277
    state = sendDove(state).state
    // Três envios feitos (Gn 8:8-12): sequência encerrada na cena.
    expect(state.voyage!.doveSendDays).toEqual([263, 270, 277])
    expect(birdActionForState(state).action).toBeNull()
    // Sítio: só dentro do pavimento superior junto à challon.
    expect(canActAtChallon(CHALLON_SITE)).toBe(true)
    expect(canActAtChallon([-55, 5, 18])).toBe(false)
    expect(canActAtChallon([-24, 5, 8])).toBe(false)
  })

  it("challon visual: folha desliza ao abrir, batente claro com ação", async () => {
    const { challonPieces } = await import("./construction-play")
    const closed = challonPieces(false, true)
    const open = challonPieces(true, false)
    expect(closed).toHaveLength(6)
    expect(closed.every((piece) => piece.scale[0] > 0)).toBe(true)
    // Folha (5ª peça) corre p/ leste ao abrir; batente muda de tom.
    expect(open[4].position[0]).toBeGreaterThan(closed[4].position[0])
    expect(closed[0].color).not.toBe(open[0].color)
    // Junto ao costado sul do pavimento superior, sob o voo do ambiente.
    expect(closed.every((piece) => piece.position[2] > 10)).toBe(true)
    expect(closed.every((piece) => piece.position[1] > 9)).toBe(true)
  })
})

describe("camadas de ambiente por estado (rodada 12)", () => {
  it("estado macro deriva do estado real, sem título na cena", () => {
    expect(sceneMacroStateForState(null)).toBe("obra")
    expect(sceneMacroStateForState(null, "erguer-casco")).toBe("obra")
    expect(sceneMacroStateForState(null, "embarcar-animais"))
      .toBe("embarque")
    expect(sceneMacroStateForState(
      { pousoPhase: null, doorSealed: true }, "cuidar-na-viagem",
    )).toBe("viagem")
    expect(sceneMacroStateForState(
      { pousoPhase: "altar", doorSealed: false },
    )).toBe("pouso")
    // Pouso vence selagem residual: saída já aconteceu.
    expect(sceneMacroStateForState(
      { pousoPhase: "saida", doorSealed: true },
    )).toBe("pouso")
  })

  it("camadas já integradas desligadas: nada duplica na cena", () => {
    expect(SCENE_ENVIRONMENT_LAYERS_OFF).toEqual([
      "base", "canteiro", "interior", "pouso", "titulo",
    ])
    for (const state of ["obra", "embarque", "viagem", "pouso"] as const) {
      const budget = unifiedEnvironmentBudget("alta", {
        intensity: 1,
        state,
        layersOff: SCENE_ENVIRONMENT_LAYERS_OFF,
      })
      for (const layer of budget.layers) {
        expect(SCENE_ENVIRONMENT_LAYERS_OFF).not.toContain(layer.id)
      }
    }
  })

  it("exploração finalizada monta só trilhas/vida/luz, sem estado inventado", () => {
    expect(sceneEnvironmentLayersOff(true))
      .toBe(SCENE_ENVIRONMENT_LAYERS_OFF)
    const budget = unifiedEnvironmentBudget("alta", {
      intensity: 1,
      state: "obra",
      timeOfDay: 10,
      workProgress: 1,
      layersOff: sceneEnvironmentLayersOff(false),
    })
    // Vale vivo na exploração; mercado/colheita/semeadura (dia de
    // escambo/estação/progresso) e entardecer (neutro às 10h) fora.
    expect(budget.layers.map((layer) => layer.id))
      .toEqual(["trilhas", "vida", "luz"])
    // Subconjunto estrito da obra: custo abaixo dos 17 draw calls
    // dela e acima de zero (monta de verdade, não é lista vazia).
    expect(budget.drawCalls).toBeGreaterThan(0)
    expect(budget.drawCalls)
      .toBeLessThan(SCENE_ENVIRONMENT_LAYERS_BUDGET.obra.drawCalls)
    expect(budget.triangles)
      .toBeLessThan(SCENE_ENVIRONMENT_LAYERS_BUDGET.obra.triangles)
  })

  it("orçamento total medido bate com unifiedEnvironmentBudget", () => {
    const measured = (
      options: Parameters<typeof unifiedEnvironmentBudget>[1],
    ) => {
      const b = unifiedEnvironmentBudget("alta", {
        intensity: 1,
        timeOfDay: 10,
        layersOff: SCENE_ENVIRONMENT_LAYERS_OFF,
        ...options,
      })
      return {
        drawCalls: b.drawCalls,
        shadowDrawCalls: b.shadowDrawCalls,
        triangles: b.triangles,
      }
    }
    expect(measured({ state: "obra", season: "neutra", workProgress: 0.55 }))
      .toEqual(SCENE_ENVIRONMENT_LAYERS_BUDGET.obra)
    expect(measured({ state: "embarque", season: "neutra", workProgress: 1 }))
      .toEqual(SCENE_ENVIRONMENT_LAYERS_BUDGET.embarque)
    expect(measured({
      state: "viagem", voyagePhase: "chuva",
      rainIntensity: 1, floodLevel: 0.55,
    })).toEqual(SCENE_ENVIRONMENT_LAYERS_BUDGET.viagem)
    expect(measured({ state: "pouso", pousoPhase: "saida" }))
      .toEqual(SCENE_ENVIRONMENT_LAYERS_BUDGET.pouso)
    expect(measured({
      state: "pouso", pousoPhase: "modo-livre",
      rainbowIntensity: 1, season: "neutra",
    })).toEqual(SCENE_ENVIRONMENT_LAYERS_BUDGET.modoLivre)
    // Picos da cena: orçamento anterior + camadas do estado.
    expect(SCENE_ENVIRONMENT_LAYERS_BUDGET.voyagePeakTotal).toBe(
      SCENE_ENVIRONMENT_BUDGET.voyagePeakTotal
      + SCENE_ENVIRONMENT_LAYERS_BUDGET.viagem.drawCalls,
    )
    expect(SCENE_ENVIRONMENT_LAYERS_BUDGET.epilogueTotal).toBe(
      SCENE_ENVIRONMENT_BUDGET.epilogueTotal
      + SCENE_ENVIRONMENT_LAYERS_BUDGET.pouso.drawCalls,
    )
  })
})

describe("ambiente adaptativo integrado (Agente 1)", () => {
  it("amostrador declara FPS médio a cada 0,5 s e só então", () => {
    let state = createDeclaredFpsSampler()
    let declared: number | null = null
    // 30 frames de 1/60 = 0,5 s a 60 fps.
    for (let i = 0; i < 30; i += 1) {
      const step = stepDeclaredFpsSampler(state, 1 / 60)
      state = step.state
      declared = step.declaredFps
      if (i < 29) expect(declared).toBeNull()
    }
    expect(declared).toBeCloseTo(60, 5)
    expect(state).toEqual(createDeclaredFpsSampler())
    // 15 frames de 1/30 = 0,5 s a 30 fps.
    for (let i = 0; i < 15; i += 1) {
      const step = stepDeclaredFpsSampler(state, 1 / 30)
      state = step.state
      declared = step.declaredFps
    }
    expect(declared).toBeCloseTo(30, 5)
  })

  it("pausa, delta inválido e buraco de tempo não declaram FPS baixo", () => {
    const state = { frames: 10, seconds: 0.4 }
    expect(stepDeclaredFpsSampler(state, 1 / 60, true).declaredFps)
      .toBeNull()
    expect(stepDeclaredFpsSampler(state, Number.NaN).state).toEqual(state)
    expect(stepDeclaredFpsSampler(state, 0).state).toEqual(state)
    const gap = stepDeclaredFpsSampler(state, 5)
    expect(gap.declaredFps).toBeNull()
    expect(gap.state).toEqual(createDeclaredFpsSampler())
  })

  it("FPS baixo sustentado (<4) declara; engasgo isolado, não", () => {
    // 3 frames de 1/3 s seguidos = ~3 fps sustentado: declara p/ o
    // adaptativo aliviar justamente a GPU mais fraca.
    let state = createDeclaredFpsSampler()
    let declared: number | null = null
    for (let i = 0; i < 3; i += 1) {
      const step = stepDeclaredFpsSampler(state, 1 / 3)
      state = step.state
      declared = step.declaredFps
      if (i < 2) expect(declared).toBeNull()
    }
    expect(declared).toBeCloseTo(3, 5)
    expect(state).toEqual(createDeclaredFpsSampler())
    // Engasgo isolado entre frames normais não declara e a sequência
    // zera no frame normal seguinte.
    let mixed = createDeclaredFpsSampler()
    mixed = stepDeclaredFpsSampler(mixed, 0.4).state
    mixed = stepDeclaredFpsSampler(mixed, 0.4).state
    const normal = stepDeclaredFpsSampler(mixed, 1 / 60)
    expect(normal.declaredFps).toBeNull()
    expect(normal.state.longFrames).toBe(0)
    // Buraco de suspensão no meio da sequência também zera.
    let streak = createDeclaredFpsSampler()
    streak = stepDeclaredFpsSampler(streak, 0.4).state
    streak = stepDeclaredFpsSampler(streak, 0.4).state
    const hole = stepDeclaredFpsSampler(streak, 30)
    expect(hole.declaredFps).toBeNull()
    expect(hole.state).toEqual(createDeclaredFpsSampler())
  })

  it("DPR desce com o degrau sem passar do teto da UI", () => {
    expect(adaptiveDpr(2, "alta")).toBe(2)
    expect(adaptiveDpr(2, "media")).toBe(1.5)
    expect(adaptiveDpr(2, "baixa")).toBe(1)
    // Teto da UI abaixo do cap manda: adaptativo nunca sobe resolução.
    expect(adaptiveDpr(1.25, "media")).toBe(1.25)
    expect(adaptiveDpr(0.75, "baixa")).toBe(0.75)
    expect(adaptiveDpr(Number.NaN, "alta")).toBe(1)
    expect(adaptiveDpr(0, "media")).toBe(1)
  })

  it("delta do tick tem teto: suspensão não pula o tempo de jogo", () => {
    // Frame normal e FPS baixo andam em tempo real.
    expect(sceneTickDeltaSeconds(1 / 60)).toBeCloseTo(1 / 60)
    expect(sceneTickDeltaSeconds(0.1)).toBe(0.1)
    // Buraco (suspensão/aba oculta/engasgo) capa em 0,25 s.
    expect(sceneTickDeltaSeconds(0.25)).toBe(0.25)
    expect(sceneTickDeltaSeconds(3600)).toBe(0.25)
    // Inválido não avança nada.
    expect(sceneTickDeltaSeconds(0)).toBe(0)
    expect(sceneTickDeltaSeconds(-1)).toBe(0)
    expect(sceneTickDeltaSeconds(Number.NaN)).toBe(0)
    expect(sceneTickDeltaSeconds(Number.POSITIVE_INFINITY)).toBe(0)
  })

  it("teto da cena é o orçamento das camadas; piso só alivia decoração", () => {
    expect(SCENE_ADAPTIVE_ENVIRONMENT.ceiling).toBe("alta")
    expect(SCENE_ADAPTIVE_ENVIRONMENT.targetFps).toBe(60)
    const options = {
      intensity: 1,
      state: "viagem" as const,
      timeOfDay: 10,
      voyagePhase: "chuva" as const,
      rainIntensity: 1,
      floodLevel: 0.55,
      layersOff: SCENE_ENVIRONMENT_LAYERS_OFF,
    }
    let adaptive = createAdaptiveQualityState({
      enabled: true,
      ceiling: SCENE_ADAPTIVE_ENVIRONMENT.ceiling,
      targetFps: SCENE_ADAPTIVE_ENVIRONMENT.targetFps,
    })
    const ceiling = adaptiveEnvironmentBudget(adaptive, options)
    expect(ceiling.budget.drawCalls)
      .toBe(SCENE_ENVIRONMENT_LAYERS_BUDGET.viagem.drawCalls)
    expect(ceiling.budget.triangles)
      .toBe(SCENE_ENVIRONMENT_LAYERS_BUDGET.viagem.triangles)
    // FPS declarado baixo sustentado leva ao fundo sem cortar conteúdo.
    for (let i = 0; i < 40; i += 1) {
      adaptive = stepAdaptiveQuality(adaptive, 20, 0.5)
    }
    const floor = adaptiveEnvironmentBudget(adaptive, options)
    expect(floor.decision.level).toBe(floor.decision.maxLevel)
    expect(floor.decision.quality).toBe("baixa")
    expect(floor.decision.shedLayers).toEqual(ADAPTIVE_SHED_LAYERS)
    // Na viagem nenhuma camada do alívio está ligada e a vigília
    // fica pela luz pontual (desmontar recompilaria todo material
    // standard com o FPS baixo): draw calls iguais, triângulos da
    // qualidade baixa menores.
    expect(floor.budget.drawCalls).toBe(ceiling.budget.drawCalls)
    expect(floor.budget.triangles).toBeLessThan(ceiling.budget.triangles)
    // Desligado = neutro exato no teto.
    const off = adaptiveEnvironmentBudget(
      createAdaptiveQualityState({ enabled: false, ceiling: "alta" }),
      options,
    )
    expect(off.budget).toEqual(off.baseline)
  })
})

describe("fumaça do holocausto: esfera de culling (Agente 1)", () => {
  it("contém toda baforada em qualquer fase, sem inflar", () => {
    const { center, radius } = offeringSmokeBoundingSphere()
    const [ox, oy, oz] = OFFERING_SMOKE_ORIGIN
    for (let i = 0; i < OFFERING_SMOKE_PUFFS; i++) {
      for (let step = 0; step <= 100; step++) {
        const t = step / 100
        const size = 0.5 + t * 2.2
        const puff: [number, number, number] = [
          ox + Math.sin(t * 9 + i) * 0.35 * t + t * 1.6,
          oy + t * 11,
          oz + Math.cos(t * 7 + i) * 0.3 * t,
        ]
        const dist = Math.hypot(
          puff[0] - center[0], puff[1] - center[1], puff[2] - center[2],
        )
        expect(dist + 0.5 * size).toBeLessThanOrEqual(radius + 1e-9)
      }
    }
    // Justa: coluna de 11 m não vira esfera da cena inteira.
    expect(radius).toBeLessThan(8)
    expect(center[1]).toBeCloseTo(oy + 5.5)
  })

  it("pose inicial (relógio 0) já é a coluna do altar, não a origem", () => {
    // Montada com o jogo pausado, a fumaça não pode desenhar as
    // matrizes identidade (24 esferas na origem, centro da arca):
    // a pose do relógio 0 é escrita na montagem, antes do frame.
    const [ox, oy, oz] = OFFERING_SMOKE_ORIGIN
    const out = { x: 0, y: 0, z: 0, size: 0, rotationY: 0 }
    for (let i = 0; i < OFFERING_SMOKE_PUFFS; i++) {
      const pose = offeringSmokePuffPose(i, 0, out)
      expect(pose).toBe(out)
      const t = i / OFFERING_SMOKE_PUFFS
      expect(pose.x).toBeCloseTo(ox + Math.sin(t * 9 + i) * 0.35 * t + t * 1.6)
      expect(pose.y).toBeCloseTo(oy + t * 11)
      expect(pose.z).toBeCloseTo(oz + Math.cos(t * 7 + i) * 0.3 * t)
      expect(pose.size).toBeCloseTo(0.5 + t * 2.2)
      expect(pose.rotationY).toBeCloseTo(t * 3 + i)
    }
    // Relógio inválido não joga baforada p/ NaN: volta à coluna base.
    const pose = offeringSmokePuffPose(3, Number.NaN, out)
    expect(Number.isFinite(pose.x + pose.y + pose.z + pose.size)).toBe(true)
  })
})
