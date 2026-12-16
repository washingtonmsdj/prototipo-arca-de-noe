import { describe, expect, it } from "vitest"
import { defaultCatalog } from "./catalog"
import {
  assignHelperOrder,
  defaultContext,
  deliverMaterial,
  setDoorOpen,
  tick,
  workOnModule,
} from "./actions"
import { createGame, defaultConfig } from "./state"
import { deserializeGame, serializeGame } from "./save"
import {
  animalArrivalQueue,
  constructionSnapshot,
  diffModuleVisuals,
  embarkNextAnimal,
  embarkReadyAnimals,
  modulePlacement,
  moduleVisual,
  nextAnimalArrival,
  sceneTick,
} from "./scene-contract"

const ctx = defaultContext

function stocked() {
  const state = createGame()
  state.stockpile.madeira = 500
  state.stockpile.betume = 100
  return state
}

describe("contrato de construção por módulo (rodada 6)", () => {
  it("expõe os 379 módulos com etapa, material e posição derivada do manifesto", () => {
    const snap = constructionSnapshot(createGame())
    expect(snap.modules).toHaveLength(379)
    expect(snap.version).toBe(1)
    // Início: só os 27 berços da etapa 1 estão disponíveis (fantasma).
    expect(snap.counts.fantasma).toBe(27)
    expect(snap.counts.oculto).toBe(379 - 27)
    expect(snap.interactableModuleIds).toHaveLength(27)
    expect(snap.stageFractions[1]).toBe(0)

    const berco = snap.modules.find((m) => m.moduleId === "BERCO_00")!
    expect(berco.stage).toBe(1)
    expect(berco.recipe).toEqual({ madeira: 4 })
    expect(berco.placement.precision).toBe("secao_longitudinal")
    expect(berco.placement.sectionIndex).toBe(0)
    expect(berco.placement.sceneAnchor).toEqual([-65, 0, 0])

    // Recinto tem âncora real; conversão Blender Z-up -> cena Y-up.
    const elefantes = snap.modules.find((m) => m.animalKey === "elefantes")!
    expect(elefantes.placement.precision).toBe("recinto")
    expect(elefantes.placement.deck).toBe(1)
    expect(elefantes.placement.side).toBe("BB")
    const [bx, by, bz] = elefantes.placement.anchorBlender!
    expect(elefantes.placement.sceneAnchor).toEqual([bx, bz, -by])

    // Acessos não têm âncora na fonte: precisão declarada, sem inventar.
    const porta = snap.modules.find((m) => m.moduleId === "PORTA")!
    expect(porta.placement.precision).toBe("sem_ancora")
    expect(porta.placement.sceneAnchor).toBeNull()
    expect(porta.pendingRequires).toEqual(["LATERAL_BB_02"])

    // Precisões fecham a conta: 128 recintos, 4 acessos + depósitos sem
    // âncora, o resto é seção longitudinal.
    const byPrecision = { recinto: 0, secao_longitudinal: 0, sem_ancora: 0 }
    for (const m of snap.modules) byPrecision[m.placement.precision] += 1
    expect(byPrecision).toEqual({
      recinto: 128,
      secao_longitudinal: 246,
      sem_ancora: 5,
    })
  })

  it("estado visual acompanha material e trabalho até o sólido", () => {
    let state = stocked()
    expect(moduleVisual(state, defaultCatalog, "BERCO_00").visual).toBe("fantasma")

    state = deliverMaterial(state, "BERCO_00", "madeira", 2, ctx).state
    let visual = moduleVisual(state, defaultCatalog, "BERCO_00")
    expect(visual.visual).toBe("recebendo_material")
    expect(visual.materialFraction).toBe(0.5)
    expect(visual.missing.madeira).toBe(2)
    expect(visual.canWork).toBe(false)

    state = deliverMaterial(state, "BERCO_00", "madeira", 2, ctx).state
    visual = moduleVisual(state, defaultCatalog, "BERCO_00")
    expect(visual.visual).toBe("pronto_para_trabalhar")
    expect(visual.canWork).toBe(true)
    expect(visual.revealFraction).toBe(0)

    const workSeconds = defaultCatalog.modules.find(
      (m) => m.id === "BERCO_00",
    )!.workSeconds
    state = workOnModule(state, "BERCO_00", workSeconds / 2, ctx).state
    visual = moduleVisual(state, defaultCatalog, "BERCO_00")
    expect(visual.visual).toBe("erguendo")
    expect(visual.workFraction).toBeCloseTo(0.5)
    expect(visual.revealFraction).toBeCloseTo(0.5)

    state = workOnModule(state, "BERCO_00", workSeconds, ctx).state
    visual = moduleVisual(state, defaultCatalog, "BERCO_00")
    expect(visual.visual).toBe("solido")
    expect(visual.materialFraction).toBe(1)
    expect(visual.revealFraction).toBe(1)
    // A base que dependia do berço sai do oculto.
    expect(moduleVisual(state, defaultCatalog, "BASE_00").visual).toBe("fantasma")
  })

  it("diff aponta só os módulos que mudaram e ajudantes aparecem no módulo", () => {
    const before = constructionSnapshot(stocked())
    let state = stocked()
    state = deliverMaterial(state, "BERCO_01", "madeira", 4, ctx).state
    state = assignHelperOrder(state, "sem", "trabalhar", ctx).state
    state = tick(state, 30, ctx).state
    const after = constructionSnapshot(state)
    const changed = diffModuleVisuals(before, after)
    expect(changed).toContain("BERCO_01")
    expect(changed.length).toBeLessThan(10)
    const visual = after.modules.find((m) => m.moduleId === "BERCO_01")!
    expect(visual.helperIds).toContain("sem")
    expect(visual.workFraction).toBeGreaterThan(0)
    // Snapshot idêntico não gera diff.
    expect(diffModuleVisuals(after, after)).toEqual([])
  })

  it("placement é puro e determinístico para o catálogo inteiro", () => {
    const a = defaultCatalog.modules.map(modulePlacement)
    const b = defaultCatalog.modules.map(modulePlacement)
    expect(a).toEqual(b)
    expect(a.filter((p) => p.deck === 1).length).toBeGreaterThan(0)
    expect(a.filter((p) => p.side === "BE").length).toBeGreaterThan(0)
  })
})

describe("chegada ordenada dos animais (rodada 6)", () => {
  function readyArk() {
    const state = createGame()
    for (const m of defaultCatalog.modules) state.modules[m.id].done = true
    return state
  }

  it("fila cobre os 162 grupos por pavimento, sem recinto pronto no início", () => {
    const queue = animalArrivalQueue(createGame())
    expect(queue).toHaveLength(162)
    expect(queue.every((a) => a.status === "aguardando_recinto")).toBe(true)
    expect(nextAnimalArrival(createGame())).toBeNull()
    // Ordem: pavimento 1 (16) -> 2 (47) -> 3 (99), posições 1..162.
    expect(queue.map((a) => a.deck)).toEqual([
      ...Array(16).fill(1),
      ...Array(47).fill(2),
      ...Array(99).fill(3),
    ])
    expect(queue.map((a) => a.queuePosition)).toEqual(
      Array.from({ length: 162 }, (_, i) => i + 1),
    )
    expect(queue[0].groupId).toBe("elefantes")
    expect(queue.reduce((sum, a) => sum + a.quantity, 0)).toBe(1092)
  })

  it("recinto pronto sem porta aberta aguarda a porta; abrindo, é a vez dele", () => {
    let state = readyArk()
    let queue = animalArrivalQueue(state)
    expect(queue.every((a) => a.status === "aguardando_porta")).toBe(true)
    expect(nextAnimalArrival(state)).toBeNull()
    // Sem grupo pronto, embarcar o próximo é no-op, não erro.
    const noop = embarkNextAnimal(state, ctx)
    expect(noop.groupId).toBeNull()
    expect(noop.state).toBe(state)
    expect(noop.events).toEqual([])

    state = setDoorOpen(state, true, ctx).state
    queue = animalArrivalQueue(state)
    expect(queue.every((a) => a.status === "pronto_para_chegar")).toBe(true)
    expect(queue[0].readyPosition).toBe(1)
    expect(queue[0].estimatedSeconds).toBe(2 * defaultConfig.embarkSecondsPerIndividual)
    expect(queue[1].cumulativeReadySeconds).toBe(
      queue[0].estimatedSeconds + queue[1].estimatedSeconds,
    )

    const step = embarkNextAnimal(state, ctx)
    expect(step.groupId).toBe("elefantes")
    expect(step.events.some((e) => e.type === "grupo_embarcado")).toBe(true)
    const after = animalArrivalQueue(step.state)
    expect(after.find((a) => a.groupId === "elefantes")!.status).toBe("embarcado")
    expect(nextAnimalArrival(step.state)!.groupId).toBe(queue[1].groupId)
  })

  it("embarque em sequência respeita a fila e o teto de grupos", () => {
    let state = setDoorOpen(readyArk(), true, ctx).state
    const first = embarkReadyAnimals(state, ctx, 3)
    expect(first.groupIds).toHaveLength(3)
    expect(first.state.embarkedGroups).toEqual(first.groupIds)
    state = first.state
    const rest = embarkReadyAnimals(state, ctx)
    expect(rest.groupIds).toHaveLength(162 - 3)
    expect(rest.state.embarkedGroups).toHaveLength(162)
    // Fila vazia: nova chamada é no-op.
    expect(embarkReadyAnimals(rest.state, ctx).groupIds).toEqual([])
  })

  it("grupo de pavimento alto com recinto pronto aguarda a rampa", () => {
    const state = createGame()
    // Só o recinto de um grupo do pavimento 3 e a porta prontos.
    const upper = defaultCatalog.animalGroups.find(
      (g) => g.deck === 3 && g.enclosureModuleId,
    )!
    state.modules[upper.enclosureModuleId!].done = true
    state.modules["PORTA"].done = true
    state.doorOpen = true
    const arrival = animalArrivalQueue(state).find(
      (a) => a.groupId === upper.id,
    )!
    expect(arrival.status).toBe("aguardando_rampa")
    expect(arrival.blockers.join(" ")).toContain("rampa")
  })
})

describe("tick parametrizado da cena (rodada 6)", () => {
  it("converte delta × velocidade e equivale ao tick do núcleo", () => {
    const state = stocked()
    const viaScene = sceneTick(state, 0.5, {
      speed: 120,
      maxFrameDeltaSeconds: 0.5,
      maxGameSecondsPerTick: 60,
      ctx,
    })
    expect(viaScene.appliedGameSeconds).toBe(60)
    expect(viaScene.discardedGameSeconds).toBe(0)
    const viaCore = tick(state, 60, ctx)
    expect(viaScene.state).toEqual(viaCore.state)
    expect(viaScene.events).toEqual(viaCore.events)
    // Estado recebido não é mutado.
    expect(state.elapsedSeconds).toBe(0)
  })

  it("pausa e jogo encerrado não avançam nem consomem o carry", () => {
    const state = createGame()
    const paused = sceneTick(state, 1, { paused: true, carryGameSeconds: 5, ctx })
    expect(paused.state).toBe(state)
    expect(paused.appliedGameSeconds).toBe(0)
    expect(paused.remainderGameSeconds).toBe(5)
    expect(paused.events).toEqual([])

    const ended = createGame()
    ended.status = "vitoria"
    const after = sceneTick(ended, 1, { ctx })
    expect(after.state).toBe(ended)
    expect(after.appliedGameSeconds).toBe(0)
  })

  it("tetos descartam hitch em vez de saltar o relógio, reportando o descarte", () => {
    const state = createGame()
    // Aba oculta por 10 s a 60×: só 0,25 s de frame entra, teto de 30 s
    // de jogo por tick também segura.
    const result = sceneTick(state, 10, { speed: 60, ctx })
    expect(result.requestedGameSeconds).toBe(600)
    expect(result.appliedGameSeconds).toBe(15)
    expect(result.discardedGameSeconds).toBe(585)
    expect(result.state.elapsedSeconds).toBe(15)

    const capped = sceneTick(state, 0.25, {
      speed: 1000,
      maxGameSecondsPerTick: 30,
      ctx,
    })
    expect(capped.appliedGameSeconds).toBe(30)
    expect(capped.discardedGameSeconds).toBe(220)
  })

  it("passo fixo + carry torna o total independente da taxa de frames", () => {
    const run = (frames: number, delta: number) => {
      let state = createGame()
      let carry = 0
      let applied = 0
      for (let i = 0; i < frames; i++) {
        const result = sceneTick(state, delta, {
          speed: 60,
          fixedStepGameSeconds: 1,
          carryGameSeconds: carry,
          ctx,
        })
        state = result.state
        carry = result.remainderGameSeconds
        applied += result.appliedGameSeconds
      }
      return { elapsed: state.elapsedSeconds, applied, carry }
    }
    const at60 = run(60, 1 / 60)
    const at120 = run(120, 1 / 120)
    const at30 = run(30, 1 / 30)
    expect(at60.applied).toBe(60)
    expect(at120.applied).toBe(60)
    expect(at30.applied).toBe(60)
    expect(at60.elapsed).toBe(at120.elapsed)
  })

  it("parâmetros inválidos são recusados sem tocar o estado", () => {
    const state = createGame()
    expect(() => sceneTick(state, -1, { ctx })).toThrow()
    expect(() => sceneTick(state, Number.NaN, { ctx })).toThrow()
    expect(() => sceneTick(state, 0.1, { speed: 0, ctx })).toThrow()
    expect(() => sceneTick(state, 0.1, { speed: -60, ctx })).toThrow()
    expect(state.elapsedSeconds).toBe(0)
  })

  it("save segue compatível: contrato não adiciona campo ao estado", () => {
    let state = stocked()
    state.treesStanding = 158 // floresta derrubada pagou o estoque
    state.elapsedSeconds = 3600 // relógio que pagou a derrubada
    state = deliverMaterial(state, "BERCO_00", "madeira", 4, ctx).state
    state = sceneTick(state, 0.5, { speed: 60, ctx }).state
    const restored = deserializeGame(serializeGame(state))
    expect(restored.elapsedSeconds).toBe(state.elapsedSeconds)
    expect(moduleVisual(restored, defaultCatalog, "BERCO_00").visual).toBe(
      moduleVisual(state, defaultCatalog, "BERCO_00").visual,
    )
    expect(animalArrivalQueue(restored)).toEqual(animalArrivalQueue(state))
  })
})
