import { describe, expect, it } from "vitest"
import {
  AUDIO_BUSES,
  AUDIO_ENGINE_PRESENT,
  DEFAULT_AUDIO_VOLUMES,
  ESSENTIAL_SOUND_EVENTS,
  MAX_SOUND_CAPTIONS,
  calloutCue,
  calloutDeclaration,
  captionDurationMs,
  effectiveGain,
  enqueueCaption,
  essentialCaptionsForBirdTransition,
  essentialCaptionsForStateTransition,
  lyreSourceDeclaration,
  parseAudioVolumes,
  pruneCaptions,
  shouldShowSoundCaptions,
} from "./audioSettings"
import { DEFAULT_SETTINGS, parseSettings } from "./gameState"
import { SHELL_STRINGS, t } from "./i18n"

describe("buses de volume (plano da frente 7)", () => {
  it("são os 7 buses do plano, com os padrões declarados", () => {
    expect(AUDIO_BUSES.map(bus => bus.id)).toEqual([
      "master",
      "musica",
      "ambiente",
      "trabalho",
      "animais",
      "vozes",
      "ui",
    ])
    expect(AUDIO_BUSES.map(bus => bus.defaultGain)).toEqual([
      0.9, 0.8, 0.9, 0.9, 0.85, 0.9, 0.6,
    ])
    expect(DEFAULT_SETTINGS.volume).toBe(0.9)
    expect(DEFAULT_AUDIO_VOLUMES).toEqual({
      musica: 0.8,
      ambiente: 0.9,
      trabalho: 0.9,
      animais: 0.85,
      vozes: 0.9,
      ui: 0.6,
    })
  })

  it("rótulo PT/EN de cada bus existe e música é lira diegética", () => {
    for (const bus of AUDIO_BUSES) {
      expect(t("pt-BR", bus.labelKey).length).toBeGreaterThan(0)
      expect(t("en-US", bus.labelKey).length).toBeGreaterThan(0)
    }
    expect(t("pt-BR", "settings.audioBus.musica")).toContain("lira diegética")
    expect(t("en-US", "settings.audioBus.musica")).toContain("diegetic lyre")
  })

  it("ganho efetivo é master × bus, com clamp", () => {
    expect(effectiveGain(0.5, DEFAULT_AUDIO_VOLUMES, "master")).toBe(0.5)
    expect(effectiveGain(0.5, DEFAULT_AUDIO_VOLUMES, "ambiente")).toBeCloseTo(0.45)
    expect(effectiveGain(2, DEFAULT_AUDIO_VOLUMES, "ui")).toBeCloseTo(0.6)
    expect(effectiveGain(-1, DEFAULT_AUDIO_VOLUMES, "animais")).toBe(0)
  })

  it("parse normaliza inválidos e preserva válidos com clamp", () => {
    expect(parseAudioVolumes(null)).toEqual(DEFAULT_AUDIO_VOLUMES)
    expect(parseAudioVolumes("lixo")).toEqual(DEFAULT_AUDIO_VOLUMES)
    const parsed = parseAudioVolumes({ ambiente: 2, ui: -1, vozes: "alto", animais: 0.3 })
    expect(parsed.ambiente).toBe(1)
    expect(parsed.ui).toBe(0)
    expect(parsed.vozes).toBe(DEFAULT_AUDIO_VOLUMES.vozes)
    expect(parsed.animais).toBe(0.3)
  })

  it("settings antigos leem padrões por bus sem perder o volume salvo", () => {
    const old = parseSettings({ schemaVersion: 1, quality: "media", volume: 0.5 })
    expect(old.volume).toBe(0.5)
    expect(old.audioVolumes).toEqual(DEFAULT_AUDIO_VOLUMES)
    expect(old.soundCaptions).toBe(true)
    expect(old.captionScale).toBe(1)
    expect(old.captionBackground).toBe(true)
  })

  it("settings novos persistem buses e legenda com clamp", () => {
    const parsed = parseSettings({
      schemaVersion: 1,
      volume: 0.7,
      audioVolumes: { ...DEFAULT_AUDIO_VOLUMES, musica: 0.2 },
      soundCaptions: false,
      captionScale: 9,
      captionBackground: false,
    })
    expect(parsed.audioVolumes.musica).toBe(0.2)
    expect(parsed.soundCaptions).toBe(false)
    expect(parsed.captionScale).toBe(1.3)
    expect(parsed.captionBackground).toBe(false)
  })
})

describe("legendas de som essencial", () => {
  it("catálogo essencial do plano, corvo/pomba separados (AV1), legenda PT/EN", () => {
    expect(ESSENTIAL_SOUND_EVENTS.map(event => event.id)).toEqual([
      "animais-chegando",
      "animal-sofrimento",
      "selagem",
      "chuva-casco",
      "vento-baixa",
      "corvo",
      "pomba-pouso",
      "pomba-afasta",
    ])
    for (const event of ESSENTIAL_SOUND_EVENTS) {
      expect(t("pt-BR", event.captionKey)).toMatch(/^\[.*\]$/)
      expect(t("en-US", event.captionKey)).toMatch(/^\[.*\]$/)
      expect(event.beats.length).toBeGreaterThan(0)
    }
    expect(t("pt-BR", "caption.selagem")).toBe("[a porta se fecha]")
    expect(t("en-US", "caption.chuvaCasco")).toBe("[heavy rain on the hull]")
  })

  it("cue essencial nasce da transição real, nunca do beat (contrato do núcleo)", () => {
    const base = { embarkedGroups: 0, voyageDay: null, attention: 0 }
    // Grupo embarcado de verdade; beat 8/9 sozinho não chama animal.
    expect(
      essentialCaptionsForStateTransition(base, { ...base, embarkedGroups: 1 }),
    ).toEqual(["animais-chegando"])
    expect(essentialCaptionsForStateTransition(base, base)).toEqual([])
    // Selar é viagem_iniciada: selagem + chuva no casco, nessa ordem.
    const sealed = { embarkedGroups: 162, voyageDay: 0, attention: 0 }
    expect(
      essentialCaptionsForStateTransition({ ...base, embarkedGroups: 162 }, sealed),
    ).toEqual(["selagem", "chuva-casco"])
    // Abrir save já selado (base = estado atual) não inventa selagem.
    expect(essentialCaptionsForStateTransition(sealed, sealed)).toEqual([])
    // Vento só nos marcos reais de 40 (chuva cessa) e 223 (cumes).
    expect(
      essentialCaptionsForStateTransition(
        { ...sealed, voyageDay: 39 },
        { ...sealed, voyageDay: 40 },
      ),
    ).toEqual(["vento-baixa"])
    expect(
      essentialCaptionsForStateTransition(
        { ...sealed, voyageDay: 100 },
        { ...sealed, voyageDay: 150 },
      ),
    ).toEqual([])
    expect(
      essentialCaptionsForStateTransition(
        { ...sealed, voyageDay: 222 },
        { ...sealed, voyageDay: 223 },
      ),
    ).toEqual(["vento-baixa"])
    // Sinal de cuidado surgindo na ronda: sofrimento animal, uma vez.
    expect(
      essentialCaptionsForStateTransition(sealed, { ...sealed, attention: 2 }),
    ).toEqual(["animal-sofrimento"])
    expect(
      essentialCaptionsForStateTransition(
        { ...sealed, attention: 2 },
        { ...sealed, attention: 3 },
      ),
    ).toEqual([])
  })

  it("corvo/pomba derivam do estado real: corvo, 2 pousos, afastamento", () => {
    const none = { ravenSent: false, doveResults: [] as const }
    const raven = { ravenSent: true, doveResults: [] as const }
    const send1 = { ravenSent: true, doveResults: ["voltou"] as const }
    const send2 = {
      ravenSent: true,
      doveResults: ["voltou", "folha-de-oliveira"] as const,
    }
    const send3 = {
      ravenSent: true,
      doveResults: ["voltou", "folha-de-oliveira", "nao-voltou"] as const,
    }
    expect(essentialCaptionsForBirdTransition(none, none)).toEqual([])
    expect(essentialCaptionsForBirdTransition(none, raven)).toEqual(["corvo"])
    expect(essentialCaptionsForBirdTransition(raven, send1)).toEqual(["pomba-pouso"])
    expect(essentialCaptionsForBirdTransition(send1, send2)).toEqual(["pomba-pouso"])
    // Terceiro envio não pousa: legenda é o afastamento, não pouso.
    expect(essentialCaptionsForBirdTransition(send2, send3)).toEqual(["pomba-afasta"])
    expect(essentialCaptionsForBirdTransition(send3, send3)).toEqual([])
    expect(t("pt-BR", "caption.corvo")).toBe("[corvo em voo]")
    expect(t("pt-BR", "caption.pombaAfasta")).toBe("[pomba se afastando]")
    expect(t("en-US", "caption.pombaAfasta")).toBe("[dove flying away]")
  })

  it("fila: máximo duas linhas, mesmo evento renova, vencida sai", () => {
    let queue = enqueueCaption([], "selagem", 0, "[a porta se fecha]")
    queue = enqueueCaption(queue, "chuva-casco", 100, "[chuva forte no casco]")
    queue = enqueueCaption(queue, "vento-baixa", 200, "[vento e águas baixando]")
    expect(queue).toHaveLength(MAX_SOUND_CAPTIONS)
    expect(queue.map(caption => caption.eventId)).toEqual([
      "chuva-casco",
      "vento-baixa",
    ])
    const renewed = enqueueCaption(queue, "vento-baixa", 1000, "[vento e águas baixando]")
    expect(renewed).toHaveLength(2)
    expect(renewed[1].shownAt).toBe(1000)
    expect(pruneCaptions(renewed, 1000)).toBe(renewed)
    expect(pruneCaptions(renewed, Number.MAX_SAFE_INTEGER)).toEqual([])
  })

  it("duração cresce com o texto e tem teto", () => {
    expect(captionDurationMs("[pomba pousando]")).toBeGreaterThan(2600)
    expect(captionDurationMs("x".repeat(500))).toBe(7000)
  })

  it("motor procedural presente: legenda aparece só com a opção ligada", () => {
    expect(AUDIO_ENGINE_PRESENT).toBe(true)
    expect(shouldShowSoundCaptions(true)).toBe(true)
    expect(shouldShowSoundCaptions(true, false)).toBe(false)
    expect(shouldShowSoundCaptions(true, true)).toBe(true)
    expect(shouldShowSoundCaptions(false, true)).toBe(false)
  })

  it("a tela declara som essencial sem música de fundo nem dublagem", () => {
    expect(t("pt-BR", "settings.audioNote")).toContain("sem música de fundo nem dublagem")
    expect(t("en-US", "settings.audioNote")).toContain("no background music or voice acting")
    expect(t("pt-BR", "settings.captionPreviewNote")).toContain("não é um som")
    // Nenhuma string da casca promete trilha/dublagem existente.
    for (const locale of ["pt-BR", "en-US"] as const) {
      const all = Object.values(SHELL_STRINGS[locale]).join(" ")
      expect(all).not.toMatch(/trilha sonora|soundtrack|dublagem completa|full voice/i)
    }
  })

  it("lira rara só dentro da arca, no entardecer raro e com fonte visível", () => {
    const base = {
      beat: 12,
      voyageDay: 14,
      round: "entardecer" as const,
      careAttention: 0,
      sourceVisible: true,
    }
    // Refeição nos beats da viagem; espera nos beats 13–14.
    expect(lyreSourceDeclaration(base)).toMatchObject({
      moment: "refeicao",
      sourceVisible: true,
      captionKey: "caption.liraRefeicao",
    })
    expect(lyreSourceDeclaration({ ...base, beat: 13, voyageDay: 43 })).toMatchObject({
      moment: "espera",
      captionKey: "caption.liraEspera",
    })
    // Sem fonte visível declarada não há lira: seria trilha invisível.
    expect(lyreSourceDeclaration({ ...base, sourceVisible: false })).toBeNull()
    // Fora da arca, outra ronda, dia comum ou cuidado urgente: silêncio.
    expect(lyreSourceDeclaration({ ...base, beat: 9 })).toBeNull()
    expect(lyreSourceDeclaration({ ...base, beat: 16 })).toBeNull()
    expect(lyreSourceDeclaration({ ...base, round: "vigilia" })).toBeNull()
    expect(lyreSourceDeclaration({ ...base, voyageDay: 15 })).toBeNull()
    expect(lyreSourceDeclaration({ ...base, voyageDay: null })).toBeNull()
    expect(lyreSourceDeclaration({ ...base, careAttention: 1 })).toBeNull()
    // Raridade: no ano inteiro são poucos entardeceres, nunca rotina.
    let moments = 0
    for (let day = 1; day <= 370; day++) {
      if (lyreSourceDeclaration({ ...base, voyageDay: day })) moments++
    }
    expect(moments).toBeGreaterThan(0)
    expect(moments).toBeLessThanOrEqual(13)
    // A declaração nomeia a fonte nas duas línguas, sem prometer trilha.
    expect(t("pt-BR", "caption.liraRefeicao")).toContain("refeição da família")
    expect(t("en-US", "caption.liraEspera")).toContain("family waits")
    expect(t("pt-BR", "settings.audioNote")).toContain("fonte declarada na tela")
  })
})

describe("chamadas curtas de voz sem palavras (rodada 20)", () => {
  const base = {
    kind: "trabalho" as const,
    beat: 5,
    distanceMeters: null,
    lastCalloutAt: null,
    now: 100_000,
  }

  it("declara no bus vozes com legenda do tipo, sem frase", () => {
    expect(calloutDeclaration(base)).toEqual({
      kind: "trabalho",
      beat: 5,
      bus: "vozes",
      captionKey: "caption.chamadaTrabalho",
    })
    expect(calloutDeclaration({ ...base, kind: "confirmacao", beat: 19 })).toMatchObject({
      captionKey: "caption.chamadaConfirmacao",
    })
    expect(t("pt-BR", "caption.chamadaAviso")).toBe("[aviso chamado]")
    expect(t("en-US", "caption.chamadaEsforco")).toBe("[effort]")
    expect(t("pt-BR", "settings.audioNote")).toContain("nenhuma frase é dublada")
    expect(t("en-US", "settings.audioNote")).toContain("no line is dubbed")
  })

  it("cue da cena nasce da mesma declaração (som, legenda e gesto)", () => {
    const declaration = calloutDeclaration(base)!
    expect(calloutCue(declaration, 7)).toEqual({
      cue: "trabalho",
      beat: 5,
      id: 7,
    })
    // Evento novo, id novo: o avatar não repete nem perde a chamada.
    expect(calloutCue(declaration, 8).id).toBe(8)
  })

  it("guarda de beat, distância e cooldown; aviso tem prioridade", () => {
    // Trabalho fora da faixa (prólogo, saída/altar) não liga.
    expect(calloutDeclaration({ ...base, beat: 2 })).toBeNull()
    expect(calloutDeclaration({ ...base, beat: 16 })).toBeNull()
    expect(calloutDeclaration({ ...base, beat: Number.NaN })).toBeNull()
    // Aviso vale em qualquer beat declarado e ignora o cooldown.
    expect(
      calloutDeclaration({
        ...base,
        kind: "aviso",
        beat: 16,
        lastCalloutAt: base.now - 100,
      }),
    ).not.toBeNull()
    expect(calloutDeclaration({ ...base, kind: "aviso", beat: 20 })).toBeNull()
    // Longe demais ou cooldown vigente: silêncio.
    expect(calloutDeclaration({ ...base, distanceMeters: 41 })).toBeNull()
    expect(calloutDeclaration({ ...base, distanceMeters: 40 })).not.toBeNull()
    expect(
      calloutDeclaration({ ...base, lastCalloutAt: base.now - 1000 }),
    ).toBeNull()
    expect(
      calloutDeclaration({ ...base, lastCalloutAt: base.now - 6000 }),
    ).not.toBeNull()
  })
})
