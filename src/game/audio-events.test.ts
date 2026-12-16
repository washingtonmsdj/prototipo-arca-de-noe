import { createRequire } from "node:module"
import { describe, expect, it } from "vitest"
import {
  AUDIO_EVENT_CATALOG,
  audioCuesForEvents,
  audioLoopsForBeat,
  audioLoopTransition,
  audioSnapshot,
  createGame,
  objectiveSnapshot,
  type AnyGameEvent,
} from "./index"

// Plano da frente 7 (leitura só para sincronia; a lane não edita lá).
const require = createRequire(import.meta.url)
const plan = require("../../desktop/lib/audio-plan.cjs") as {
  AUDIO_EVENTS: Array<{
    id: string
    bus: string
    beats: number[]
    essential: boolean
  }>
  AUDIO_BUSES: Array<{ id: string }>
}

describe("áudio do contrato por beat (rodada 9)", () => {
  it("catálogo espelha o plano da frente 7 (id, bus, beats, essential)", () => {
    expect(AUDIO_EVENT_CATALOG).toHaveLength(plan.AUDIO_EVENTS.length)
    const buses = new Set(plan.AUDIO_BUSES.map((b) => b.id))
    for (const planned of plan.AUDIO_EVENTS) {
      const def = AUDIO_EVENT_CATALOG.find((d) => d.id === planned.id)
      expect(def, planned.id).toBeDefined()
      expect(def!.bus).toBe(planned.bus)
      expect([...def!.beats]).toEqual(planned.beats)
      expect(def!.essential).toBe(planned.essential)
      expect(buses.has(def!.bus)).toBe(true)
    }
    // Nenhum ID do núcleo fora do plano (nem o contrário).
    expect(AUDIO_EVENT_CATALOG.map((d) => d.id).sort()).toEqual(
      plan.AUDIO_EVENTS.map((e) => e.id).sort(),
    )
  })

  it("todo beat 1–19 tem loop vigente; ui-confirmar fica fora dos beats", () => {
    for (let beat = 1; beat <= 19; beat++) {
      expect(audioLoopsForBeat(beat).length, `beat ${beat}`).toBeGreaterThan(0)
      expect(audioLoopsForBeat(beat)).not.toContain("ui-confirmar")
    }
    expect(audioLoopsForBeat(1)).toContain("ambiente-vale-dia")
    expect(audioLoopsForBeat(10)).toEqual(
      expect.arrayContaining(["animais-dentro", "chuva-casco"]),
    )
    expect(audioLoopsForBeat(18)).toContain("arco-mundo")
    expect(audioSnapshot(11).essentialLoops).toContain("chuva-casco")
    // Lira nunca é loop: é janela condicional com fonte visível.
    for (let beat = 1; beat <= 19; beat++) {
      expect(audioLoopsForBeat(beat)).not.toContain("lira-arca-espera")
      expect(audioLoopsForBeat(beat)).not.toContain("lira-aldeia")
    }
    expect(audioSnapshot(12).conditionals).toContain("lira-arca-espera")
  })

  it("transição de beat só mexe em loop — nenhum cue essencial de entrada", () => {
    // Vigia AV1: entrar no beat 14 não pode disparar "[pomba pousando]".
    const to14 = audioLoopTransition(13, 14)
    expect(to14.entryCues).toEqual([])
    expect(to14.started).not.toContain("corvo")
    expect(to14.started).not.toContain("pomba-pouso")
    expect(to14.started).not.toContain("pomba-afasta")
    // Selagem também não nasce de beat: beat 10 só inicia loops.
    const to10 = audioLoopTransition(9, 10)
    expect(to10.entryCues).toEqual([])
    expect(to10.started).not.toContain("selagem")
    expect(to10.started).toContain("chuva-casco")
    expect(to10.stopped).toContain("ambiente-vale-dia")
    // Mesmo beat: nada muda.
    expect(audioLoopTransition(11, 11)).toMatchObject({
      started: [],
      stopped: [],
      entryCues: [],
    })
  })

  it("cues essenciais nascem do evento real, com variante legível", () => {
    const events: AnyGameEvent[] = [
      { type: "grupo_embarcado", groupId: "ovelhas", restantes: 161 },
      { type: "viagem_iniciada", alimentoDias: 380 },
      { type: "corvo_enviado", dia: 263 },
      { type: "pomba_enviada", dia: 263, envio: 1, resultado: "voltou" },
      {
        type: "pomba_enviada",
        dia: 270,
        envio: 2,
        resultado: "folha_de_oliveira",
      },
      { type: "pomba_enviada", dia: 277, envio: 3, resultado: "nao_voltou" },
      { type: "doenca_sinalizada", classe: "grandes_herbivoros", grupoId: "bois" },
    ]
    const cues = audioCuesForEvents(events, 14)
    const byVariant = cues.map((c) => `${c.id}:${c.variant ?? ""}`)
    expect(byVariant).toContain("animais-chegando:")
    expect(byVariant).toContain("selagem:")
    expect(byVariant).toContain("corvo:")
    expect(byVariant).toContain("pomba-pouso:pouso")
    expect(byVariant).toContain("pomba-pouso:ramo")
    expect(byVariant).toContain("pomba-afasta:")
    expect(byVariant).toContain("animal-sofrimento:")
    expect(cues.every((c) => c.beat === 14)).toBe(true)
    expect(
      cues.filter((c) => c.essential).map((c) => c.id),
    ).toEqual(
      expect.arrayContaining([
        "animais-chegando",
        "selagem",
        "corvo",
        "pomba-pouso",
        "pomba-afasta",
        "animal-sofrimento",
      ]),
    )
  })

  it("porta do jogador é madeira, nunca selagem; sem sting de derrota/vitória", () => {
    const cues = audioCuesForEvents(
      [
        { type: "porta_aberta" },
        { type: "porta_fechada" },
        { type: "derrota", motivo: "prazo_esgotado" },
        { type: "vitoria" },
        { type: "pressao_prazo", fracaoDoPrazo: 0.9, restanteSegundos: 10 },
      ],
      9,
    )
    expect(cues.map((c) => c.id)).toEqual(["porta-madeira"])
    expect(cues[0].essential).toBe(false)
  })

  it("deduplica na chamada e lira de refeição é condicional", () => {
    const many: AnyGameEvent[] = Array.from({ length: 40 }, (_, i) => ({
      type: "ajudante_entregou" as const,
      helperId: "sem",
      moduleId: `M${i}`,
      resource: "madeira" as const,
      quantidade: 1,
      tripId: i,
    }))
    many.push({ type: "refeicao_familia" })
    const cues = audioCuesForEvents(many, 12)
    expect(cues.map((c) => c.id)).toEqual([
      "transporte-carga",
      "lira-arca-espera",
    ])
    expect(cues.every((c) => c.conditional)).toBe(true)
  })

  it("objectiveSnapshot carrega o áudio do beat real", () => {
    const state = createGame()
    const objective = objectiveSnapshot(state)
    expect(objective.audio.beat).toBe(1)
    expect(objective.audio.loops).toContain("ambiente-vale-dia")
    expect(objective.audio.essentialLoops).toEqual([])
  })
})
