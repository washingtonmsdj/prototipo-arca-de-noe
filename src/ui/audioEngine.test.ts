import { describe, expect, it, vi } from "vitest"
import {
  AMBIENCE_LAYERS,
  CALLOUT_RECIPES,
  LYRE_FRAGMENTS,
  calloutDurationSeconds,
  calloutRecipe,
  lyreFragmentDurationSeconds,
  lyreFragmentForDay,
  ESSENTIAL_SOUND_RECIPES,
  ambienceLayerLevel,
  EssentialAudioEngine,
  fillNoiseBuffer,
  recipeDurationSeconds,
  recipesCoverCatalog,
  type AudioContextLike,
} from "./audioEngine"
import {
  DEFAULT_AUDIO_VOLUMES,
  ambienceSceneForBeat,
  calloutDeclaration,
  lyreSourceDeclaration,
  ESSENTIAL_SOUND_EVENTS,
  essentialSoundEvent,
} from "./audioSettings"

// Contexto falso que registra o grafo: quem conecta em quem, ganhos e
// fontes agendadas. Prova roteamento por bus e volumes sem áudio real.
class FakeParam {
  value = 0
  ramps: number[] = []
  setValueAtTime(value: number) {
    this.value = value
  }
  linearRampToValueAtTime(value: number) {
    this.ramps.push(value)
    this.value = value
  }
  exponentialRampToValueAtTime(value: number) {
    this.ramps.push(value)
    this.value = value
  }
  cancelScheduledValues() {}
}

class FakeNode {
  connectedTo: unknown = null
  connect(destination: unknown) {
    this.connectedTo = destination
  }
  disconnect() {}
}

class FakeGain extends FakeNode {
  gain = new FakeParam()
}

class FakeSource extends FakeNode {
  startedAt: number | null = null
  stoppedAt: number | null = null
  start(when = 0) {
    this.startedAt = when
  }
  stop(when = 0) {
    this.stoppedAt = when
  }
}

class FakeFilter extends FakeNode {
  type = ""
  frequency = new FakeParam()
  Q = { value: 0 }
}

class FakeOscillator extends FakeSource {
  type: OscillatorType = "sine"
  frequency = new FakeParam()
}

class FakeBufferSource extends FakeSource {
  buffer: unknown = null
  loop = false
}

class FakeContext implements AudioContextLike {
  state = "suspended"
  currentTime = 10
  sampleRate = 48000
  destination = { kind: "destination" }
  gains: FakeGain[] = []
  filters: FakeFilter[] = []
  oscillators: FakeOscillator[] = []
  bufferSources: FakeBufferSource[] = []
  compressor = new FakeNode()
  createGain() {
    const gain = new FakeGain()
    this.gains.push(gain)
    return gain
  }
  createBiquadFilter() {
    const filter = new FakeFilter()
    this.filters.push(filter)
    return filter
  }
  createOscillator() {
    const oscillator = new FakeOscillator()
    this.oscillators.push(oscillator)
    return oscillator
  }
  createBufferSource() {
    const source = new FakeBufferSource()
    this.bufferSources.push(source)
    return source
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length)
    return { getChannelData: () => data }
  }
  createDynamicsCompressor() {
    return this.compressor
  }
  async resume() {
    this.state = "running"
  }
  async suspend() {
    this.state = "suspended"
  }
  async close() {
    this.state = "closed"
  }
}

function unlockedEngine() {
  const context = new FakeContext()
  const engine = new EssentialAudioEngine(() => context)
  return { context, engine }
}

describe("receitas procedurais dos eventos essenciais", () => {
  it("cobrem exatamente o catálogo essencial, sem bus de música/voz", () => {
    expect(recipesCoverCatalog()).toBe(true)
    expect(ESSENTIAL_SOUND_RECIPES).toHaveLength(ESSENTIAL_SOUND_EVENTS.length)
    for (const event of ESSENTIAL_SOUND_EVENTS) {
      // Sem trilha nem dublagem: nenhum som essencial usa musica/vozes.
      expect(event.bus).not.toBe("musica")
      expect(event.bus).not.toBe("vozes")
      expect(event.bus).not.toBe("master")
    }
  })

  it("picos modestos e durações limitadas, sem susto nem acorde", () => {
    for (const recipe of ESSENTIAL_SOUND_RECIPES) {
      expect(recipe.layers.length).toBeGreaterThan(0)
      expect(recipeDurationSeconds(recipe)).toBeLessThanOrEqual(5)
      for (const layer of recipe.layers) {
        expect(layer.peak).toBeGreaterThan(0)
        expect(layer.peak).toBeLessThanOrEqual(0.3)
        expect(layer.duration).toBeGreaterThan(0)
      }
    }
    // Selagem é peso de madeira, não feedback: sem camada aguda alta.
    const selagem = ESSENTIAL_SOUND_RECIPES.find(r => r.id === "selagem")!
    for (const layer of selagem.layers) {
      expect(layer.freqStart).toBeLessThanOrEqual(300)
    }
  })

  it("ruído determinístico dentro de [-1, 1]", () => {
    const a = new Float32Array(1000)
    const b = new Float32Array(1000)
    fillNoiseBuffer(a)
    fillNoiseBuffer(b)
    expect([...a]).toEqual([...b])
    expect(Math.max(...a)).toBeLessThanOrEqual(1)
    expect(Math.min(...a)).toBeGreaterThanOrEqual(-1)
  })
})

describe("motor WebAudio", () => {
  it("sem gesto não há contexto nem som; unlock cria grafo e retoma", async () => {
    const { context, engine } = unlockedEngine()
    expect(engine.unlocked).toBe(false)
    expect(engine.play("selagem")).toBe(false)
    expect(context.gains).toHaveLength(0)

    expect(engine.unlock()).toBe(true)
    await Promise.resolve()
    expect(engine.unlocked).toBe(true)
    expect(engine.running).toBe(true)
    // Master + 6 buses + camadas de ambiente (ganho + profundidade do
    // LFO por camada); master vai ao compressor, buses vão ao master.
    expect(context.gains).toHaveLength(7 + AMBIENCE_LAYERS.length * 2)
    expect(context.gains[0].connectedTo).toBe(context.compressor)
    for (const busGain of context.gains.slice(1, 7)) {
      expect(busGain.connectedTo).toBe(context.gains[0])
    }
    expect(context.compressor.connectedTo).toBe(context.destination)
    // Unlock repetido não recria o grafo.
    engine.unlock()
    expect(context.gains).toHaveLength(7 + AMBIENCE_LAYERS.length * 2)
  })

  it("sem AudioContext disponível, unlock falha sem quebrar", () => {
    const engine = new EssentialAudioEngine(() => null)
    expect(engine.unlock()).toBe(false)
    expect(engine.play("corvo")).toBe(false)
  })

  it("volumes reais: master e cada bus no seu ganho, com clamp", async () => {
    const { context, engine } = unlockedEngine()
    engine.setVolumes(0.5, { ...DEFAULT_AUDIO_VOLUMES, ambiente: 0.2, animais: 2 })
    engine.unlock()
    await Promise.resolve()
    expect(context.gains[0].gain.value).toBeCloseTo(0.5)
    // Ordem dos buses: musica, ambiente, trabalho, animais, vozes, ui.
    expect(context.gains[2].gain.value).toBeCloseTo(0.2)
    expect(context.gains[4].gain.value).toBe(1)
    engine.setVolumes(0.25, DEFAULT_AUDIO_VOLUMES)
    expect(context.gains[0].gain.value).toBeCloseTo(0.25)
  })

  it("cada evento essencial agenda camadas no bus do catálogo", async () => {
    const { context, engine } = unlockedEngine()
    engine.unlock()
    await Promise.resolve()
    const busOrder = ["musica", "ambiente", "trabalho", "animais", "vozes", "ui"]
    for (const event of ESSENTIAL_SOUND_EVENTS) {
      const gainsBefore = context.gains.length
      const sourcesBefore =
        context.bufferSources.length + context.oscillators.length
      expect(engine.play(event.id)).toBe(true)
      const recipe = ESSENTIAL_SOUND_RECIPES.find(r => r.id === event.id)!
      const envelopes = context.gains.slice(gainsBefore)
      expect(envelopes).toHaveLength(recipe.layers.length)
      const busGain = context.gains[1 + busOrder.indexOf(event.bus)]
      for (const envelope of envelopes) {
        expect(envelope.connectedTo).toBe(busGain)
      }
      const sources =
        context.bufferSources.length + context.oscillators.length - sourcesBefore
      expect(sources).toBe(recipe.layers.length)
      expect(essentialSoundEvent(event.id)?.bus).toBe(event.bus)
    }
    // Fontes essenciais param depois da camada; as de ambiente são
    // loop contínuo (stoppedAt nulo) e ficam fora desta asserção.
    const essentialSources = [...context.bufferSources, ...context.oscillators]
      .filter(source => source.stoppedAt !== null)
    expect(essentialSources.length).toBeGreaterThan(0)
    for (const source of essentialSources) {
      expect(source.startedAt).not.toBeNull()
      expect(source.stoppedAt!).toBeGreaterThan(source.startedAt!)
      expect(source.stoppedAt! - 10).toBeLessThanOrEqual(5.1)
    }
  })

  it("pausa suspende com rampa e som suspenso não agenda; retomar volta", async () => {
    vi.useFakeTimers()
    try {
      const { context, engine } = unlockedEngine()
      engine.unlock()
      await Promise.resolve()
      engine.suspend()
      expect(context.gains[0].gain.value).toBe(0)
      vi.advanceTimersByTime(200)
      await Promise.resolve()
      expect(context.state).toBe("suspended")
      const sourcesBefore = context.bufferSources.length
      expect(engine.play("chuva-casco")).toBe(false)
      expect(context.bufferSources).toHaveLength(sourcesBefore)

      engine.resume()
      await Promise.resolve()
      expect(context.state).toBe("running")
      expect(context.gains[0].gain.value).toBeCloseTo(0.9)
      expect(engine.play("chuva-casco")).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it("gesto na pausa/título não desfaz a suspensão; só retomar volta", async () => {
    vi.useFakeTimers()
    try {
      // Título antes do primeiro gesto: a página já pediu suspensão;
      // o clique que cria o contexto não pode acordar o som no título.
      const title = unlockedEngine()
      title.engine.suspend()
      expect(title.engine.unlock()).toBe(true)
      await Promise.resolve()
      expect(title.context.state).toBe("suspended")
      expect(title.context.gains[0].gain.value).toBe(0)
      expect(title.engine.play("chuva-casco")).toBe(false)
      title.engine.resume()
      await Promise.resolve()
      expect(title.context.state).toBe("running")

      // Pausa no meio de um som: clicar/teclar no menu (unlock do
      // gesto) não retoma o resto do som; só resume() retoma.
      const { context, engine } = unlockedEngine()
      engine.unlock()
      await Promise.resolve()
      engine.suspend()
      vi.advanceTimersByTime(200)
      await Promise.resolve()
      expect(context.state).toBe("suspended")
      engine.unlock()
      await Promise.resolve()
      expect(context.state).toBe("suspended")
      expect(context.gains[0].gain.value).toBe(0)
      expect(engine.play("chuva-casco")).toBe(false)
      engine.resume()
      await Promise.resolve()
      expect(context.state).toBe("running")
      expect(engine.play("chuva-casco")).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it("confirmar de UI toca no bus ui mesmo no título/pausa e volta a suspender", async () => {
    vi.useFakeTimers()
    try {
      const { context, engine } = unlockedEngine()
      // Título: suspensão pedida antes do gesto; o confirmar é o
      // som do menu (ui-confirmar do catálogo), não som do mundo —
      // o slider Interface não pode controlar silêncio.
      engine.suspend()
      const gainsBefore = context.gains.length
      expect(engine.playUiConfirm()).toBe(true)
      await Promise.resolve()
      expect(context.state).toBe("running")
      expect(context.gains[0].gain.value).toBeCloseTo(0.9)
      // Envelope novo ligado ao ganho do bus ui (último da ordem).
      const envelopes = context.gains.slice(gainsBefore)
        .filter(gain => gain.connectedTo === context.gains[6])
      expect(envelopes.length).toBeGreaterThan(0)
      // Essencial segue recusado na suspensão: só o confirmar acorda.
      expect(engine.play("chuva-casco")).toBe(false)
      vi.advanceTimersByTime(1000)
      await Promise.resolve()
      expect(context.state).toBe("suspended")
      expect(context.gains[0].gain.value).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it("porta do jogador toca madeira no bus trabalho; suspenso recusa", async () => {
    const { context, engine } = unlockedEngine()
    engine.resume()
    await Promise.resolve()
    const gainsBefore = context.gains.length
    expect(engine.playDoor(true)).toBe(true)
    expect(engine.playDoor(false)).toBe(true)
    // Envelopes ligados ao ganho do bus trabalho (3º da ordem).
    const envelopes = context.gains.slice(gainsBefore)
      .filter(gain => gain.connectedTo === context.gains[3])
    expect(envelopes.length).toBeGreaterThan(0)
    // Som do mundo, não do menu: título/pausa não toca porta.
    engine.suspend()
    expect(engine.playDoor(true)).toBe(false)
  })

  it("retomar sem gesto prévio cria o contexto (jogador só de controle)", async () => {
    // Controle não dispara pointerdown/keydown: o unlock de gesto da
    // página nunca roda e entrar no jogo (resume) era no-op sem
    // contexto — partida inteira muda no Deck/controle.
    const { context, engine } = unlockedEngine()
    engine.suspend()
    engine.resume()
    await Promise.resolve()
    expect(engine.unlocked).toBe(true)
    expect(context.state).toBe("running")
    expect(engine.play("chuva-casco")).toBe(true)
  })
})

describe("ambiente contínuo procedural (rodada 18)", () => {
  it("cena deriva do beat real: vale, interior, pouso; fora, silêncio", () => {
    // Loop ambiente-aldeia do catálogo (beats 1, 3, 5, 6): cena
    // própria sobre o vale; os demais beats do vale (2, 4, 7–9)
    // seguem o vale genérico, sem murmúrio da aldeia.
    for (const beat of [1, 3, 5, 6])
      expect(ambienceSceneForBeat(beat, true)).toBe("aldeia")
    for (const beat of [2, 4, 7, 8, 9])
      expect(ambienceSceneForBeat(beat, true)).toBe("vale")
    // Loops do catálogo: chuva-casco (10–11), aguas-deriva
    // (11–12) e vento-baixa (12–14) se sobrepõem nos beats 11–12,
    // então a deriva tem cena própria de cada lado (chuva+deriva,
    // deriva+vento); no beat 15 a cobertura sai e a terra seca
    // entra (loop saida-terra 15–16) ainda por dentro.
    expect(ambienceSceneForBeat(10, true)).toBe("chuva")
    expect(ambienceSceneForBeat(11, true)).toBe("chuva-deriva")
    expect(ambienceSceneForBeat(12, true)).toBe("baixa-deriva")
    expect(ambienceSceneForBeat(13, true)).toBe("baixa")
    expect(ambienceSceneForBeat(14, true)).toBe("baixa")
    expect(ambienceSceneForBeat(15, true)).toBe("saida")
    expect(ambienceSceneForBeat(16, true)).toBe("pouso")
    // Beat 17 é altar erguido (antes da oferta, 18): o loop
    // altar-fogo do catálogo soa só aí, com fogo visível na cena.
    expect(ambienceSceneForBeat(17, true)).toBe("altar")
    // Beats 18–19 (oferta/aliança e modo livre): o loop arco-mundo
    // do catálogo — o mundo voltando, sem troféu sonoro — é cena
    // própria, não o pouso genérico do beat 16.
    expect(ambienceSceneForBeat(18, true)).toBe("arco")
    expect(ambienceSceneForBeat(19, true)).toBe("arco")
    expect(ambienceSceneForBeat(0, true)).toBeNull()
    expect(ambienceSceneForBeat(20, true)).toBeNull()
    expect(ambienceSceneForBeat(Number.NaN, true)).toBeNull()
    // Fora do modo construção a cena é a arca finalizada no vale:
    // o beat do save (viagem/pouso) não troca o ambiente exibido.
    expect(ambienceSceneForBeat(12, false)).toBe("vale")
    expect(ambienceSceneForBeat(18, false)).toBe("vale")
  })

  it("camadas modestas, sem bus de música/voz, interior só na viagem", () => {
    expect(AMBIENCE_LAYERS.map(layer => layer.id)).toEqual([
      "rio",
      "mata",
      "interior",
      "animais-interior",
      "altar-fogo",
      "chuva-casco",
      "vento-baixa",
      "arco-mundo",
      "aguas-deriva",
      "saida-terra",
      "ambiente-aldeia",
    ])
    for (const layer of AMBIENCE_LAYERS) {
      expect(layer.bus).not.toBe("musica")
      expect(layer.bus).not.toBe("vozes")
      for (const scene of ["vale", "interior", "pouso", "altar", "chuva", "baixa", "arco", "chuva-deriva", "baixa-deriva", "saida", "aldeia"] as const) {
        expect(ambienceLayerLevel(layer, scene)).toBeLessThanOrEqual(0.06)
      }
      expect(ambienceLayerLevel(layer, null)).toBe(0)
    }
    const interior = AMBIENCE_LAYERS.find(l => l.id === "interior")!
    expect(ambienceLayerLevel(interior, "vale")).toBe(0)
    expect(ambienceLayerLevel(interior, "interior")).toBeGreaterThan(0)
    const rio = AMBIENCE_LAYERS.find(l => l.id === "rio")!
    expect(ambienceLayerLevel(rio, "interior")).toBe(0)
    expect(ambienceLayerLevel(rio, "vale")).toBeGreaterThan(0)
    // Fogo só no beat do altar; rio/mata do pouso seguem no altar.
    const fogo = AMBIENCE_LAYERS.find(l => l.id === "altar-fogo")!
    expect(fogo.bus).toBe("ambiente")
    expect(ambienceLayerLevel(fogo, "altar")).toBeGreaterThan(0)
    for (const scene of ["vale", "interior", "pouso"] as const)
      expect(ambienceLayerLevel(fogo, scene)).toBe(0)
    expect(ambienceLayerLevel(rio, "altar"))
      .toBe(ambienceLayerLevel(rio, "pouso"))
    // Chuva só nos beats da chuva, vento só na baixa; madeira e
    // animais do interior seguem nas duas cenas (animais-dentro
    // 10–15), rio/mata do vale não vazam para dentro.
    const chuva = AMBIENCE_LAYERS.find(l => l.id === "chuva-casco")!
    const vento = AMBIENCE_LAYERS.find(l => l.id === "vento-baixa")!
    expect(chuva.bus).toBe("ambiente")
    expect(vento.bus).toBe("ambiente")
    expect(ambienceLayerLevel(chuva, "chuva")).toBeGreaterThan(0)
    expect(ambienceLayerLevel(vento, "baixa")).toBeGreaterThan(0)
    for (const scene of ["vale", "interior", "pouso", "altar", "baixa", "arco"] as const)
      expect(ambienceLayerLevel(chuva, scene)).toBe(0)
    for (const scene of ["vale", "interior", "pouso", "altar", "chuva", "arco"] as const)
      expect(ambienceLayerLevel(vento, scene)).toBe(0)
    // Mundo voltando só nos beats do arco; rio/mata do pouso
    // seguem, fogo do altar não vaza para a aliança.
    const arco = AMBIENCE_LAYERS.find(l => l.id === "arco-mundo")!
    expect(arco.bus).toBe("ambiente")
    expect(ambienceLayerLevel(arco, "arco")).toBeGreaterThan(0)
    for (const scene of ["vale", "interior", "pouso", "altar", "chuva", "baixa"] as const)
      expect(ambienceLayerLevel(arco, scene)).toBe(0)
    expect(ambienceLayerLevel(rio, "arco"))
      .toBe(ambienceLayerLevel(rio, "pouso"))
    expect(ambienceLayerLevel(fogo, "arco")).toBe(0)
    for (const scene of ["chuva", "baixa"] as const) {
      expect(ambienceLayerLevel(interior, scene))
        .toBe(ambienceLayerLevel(interior, "interior"))
      expect(ambienceLayerLevel(rio, scene)).toBe(0)
    }
    // Águas em deriva só nos beats 11–12: com a chuva no 11 e com
    // o vento no 12, sem vazar para o 10 nem para o 13–14; madeira
    // e animais do interior seguem nas duas cenas de deriva.
    const deriva = AMBIENCE_LAYERS.find(l => l.id === "aguas-deriva")!
    expect(deriva.bus).toBe("ambiente")
    for (const scene of ["chuva-deriva", "baixa-deriva"] as const) {
      expect(ambienceLayerLevel(deriva, scene)).toBeGreaterThan(0)
      expect(ambienceLayerLevel(interior, scene))
        .toBe(ambienceLayerLevel(interior, "interior"))
      expect(ambienceLayerLevel(rio, scene)).toBe(0)
    }
    for (const scene of ["vale", "interior", "pouso", "altar", "chuva", "baixa", "arco"] as const)
      expect(ambienceLayerLevel(deriva, scene)).toBe(0)
    expect(ambienceLayerLevel(chuva, "chuva-deriva"))
      .toBe(ambienceLayerLevel(chuva, "chuva"))
    expect(ambienceLayerLevel(chuva, "baixa-deriva")).toBe(0)
    expect(ambienceLayerLevel(vento, "baixa-deriva"))
      .toBe(ambienceLayerLevel(vento, "baixa"))
    expect(ambienceLayerLevel(vento, "chuva-deriva")).toBe(0)
    // Terra seca só nos beats 15–16 (loop saida-terra): por
    // dentro no 15, com madeira/animais do interior herdados e
    // sem rio/mata; fora no 16, com rio/mata do pouso e sem
    // interior. Não vaza para altar/arco, que herdam o pouso.
    const terra = AMBIENCE_LAYERS.find(l => l.id === "saida-terra")!
    expect(terra.bus).toBe("ambiente")
    for (const scene of ["saida", "pouso"] as const)
      expect(ambienceLayerLevel(terra, scene)).toBeGreaterThan(0)
    for (const scene of ["vale", "interior", "altar", "chuva", "baixa", "arco", "chuva-deriva", "baixa-deriva"] as const)
      expect(ambienceLayerLevel(terra, scene)).toBe(0)
    expect(ambienceLayerLevel(interior, "saida"))
      .toBe(ambienceLayerLevel(interior, "interior"))
    expect(ambienceLayerLevel(rio, "saida")).toBe(0)
    expect(ambienceLayerLevel(interior, "pouso")).toBe(0)
    // Aldeia só nos beats dela; rio/mata do vale seguem por baixo
    // e o murmúrio não vaza para vale/interior/pouso/arco.
    const aldeia = AMBIENCE_LAYERS.find(l => l.id === "ambiente-aldeia")!
    expect(aldeia.bus).toBe("ambiente")
    expect(ambienceLayerLevel(aldeia, "aldeia")).toBeGreaterThan(0)
    for (const scene of ["vale", "interior", "pouso", "altar", "chuva", "baixa", "arco", "saida"] as const)
      expect(ambienceLayerLevel(aldeia, scene)).toBe(0)
    expect(ambienceLayerLevel(rio, "aldeia"))
      .toBe(ambienceLayerLevel(rio, "vale"))
    expect(ambienceLayerLevel(interior, "aldeia")).toBe(0)
  })

  it("setAmbience antes do unlock registra; grafo nasce na cena e cruza", async () => {
    const { context, engine } = unlockedEngine()
    engine.setAmbience("vale")
    expect(engine.ambience).toBe("vale")
    expect(context.gains).toHaveLength(0)
    engine.unlock()
    await Promise.resolve()
    // 4 fontes em loop + 4 LFOs, todas ligadas e sem parada agendada.
    expect(context.bufferSources).toHaveLength(AMBIENCE_LAYERS.length)
    expect(context.oscillators).toHaveLength(AMBIENCE_LAYERS.length)
    for (const source of context.bufferSources) {
      expect(source.loop).toBe(true)
      expect(source.startedAt).not.toBeNull()
      expect(source.stoppedAt).toBeNull()
    }
    // Ganhos das camadas: após master+buses, alternando ganho/LFO.
    const layerGains = AMBIENCE_LAYERS.map((_, i) => context.gains[7 + i * 2])
    const busOrder = ["musica", "ambiente", "trabalho", "animais", "vozes", "ui"]
    AMBIENCE_LAYERS.forEach((layer, i) => {
      expect(layerGains[i].gain.value).toBeCloseTo(ambienceLayerLevel(layer, "vale"))
      expect(layerGains[i].connectedTo).toBe(
        context.gains[1 + busOrder.indexOf(layer.bus)],
      )
    })
    // Crossfade para o interior e depois silêncio total.
    engine.setAmbience("interior")
    AMBIENCE_LAYERS.forEach((layer, i) => {
      expect(layerGains[i].gain.value).toBeCloseTo(
        ambienceLayerLevel(layer, "interior"),
      )
    })
    engine.setAmbience(null)
    for (const gain of layerGains) expect(gain.gain.value).toBe(0)
    // Dispose para as fontes contínuas.
    engine.dispose()
    for (const source of context.bufferSources) {
      expect(source.stoppedAt).not.toBeNull()
    }
  })

  it("lira: fragmentos curtos incompletos, pico modesto, sem resolver", () => {
    expect(LYRE_FRAGMENTS.length).toBeGreaterThanOrEqual(3)
    for (const fragment of LYRE_FRAGMENTS) {
      expect(fragment.notes.length).toBeLessThanOrEqual(6)
      expect(lyreFragmentDurationSeconds(fragment)).toBeLessThanOrEqual(8)
      for (const note of fragment.notes) {
        expect(note.peak).toBeLessThanOrEqual(0.12)
        expect(note.freq).toBeGreaterThanOrEqual(140)
        expect(note.freq).toBeLessThanOrEqual(300)
      }
      // Incompleto: a última corda não é a tônica grave de abertura.
      const first = fragment.notes[0].freq
      const last = fragment.notes[fragment.notes.length - 1].freq
      expect(last).not.toBe(first)
    }
    // Determinístico por dia: mesmo save, mesmo fragmento.
    expect(lyreFragmentForDay(14)).toBe(lyreFragmentForDay(14))
  })

  it("playLyre recusa sem declaração e roteia ao bus musica com ela", async () => {
    const { context, engine } = unlockedEngine()
    const declaration = lyreSourceDeclaration({
      beat: 12,
      voyageDay: 14,
      round: "entardecer",
      careAttention: 0,
      sourceVisible: true,
    })!
    // Antes do unlock e sem declaração: nada agenda.
    expect(engine.playLyre(declaration)).toBe(0)
    engine.unlock()
    await Promise.resolve()
    const oscillatorsBefore = context.oscillators.length
    expect(engine.playLyre(null)).toBe(0)
    expect(context.oscillators).toHaveLength(oscillatorsBefore)
    const duration = engine.playLyre(declaration)
    expect(duration).toBeGreaterThan(0)
    expect(duration).toBeLessThanOrEqual(8)
    // Fundamental + harmônico por nota, envelopes no bus musica
    // (gains[1]: master é gains[0], musica é o primeiro bus).
    const fragment = lyreFragmentForDay(14)
    const newOscillators = context.oscillators.slice(oscillatorsBefore)
    expect(newOscillators).toHaveLength(fragment.notes.length * 2)
    const musicaGain = context.gains[1]
    const lyreEnvelopes = context.gains.filter(
      gain => gain.connectedTo === musicaGain,
    )
    expect(lyreEnvelopes.length).toBeGreaterThanOrEqual(fragment.notes.length)
    // Nenhum envelope da lira cai no bus vozes (gains[5]).
    const vozesGain = context.gains[5]
    expect(
      context.gains.some(
        gain =>
          gain.connectedTo === vozesGain &&
          lyreEnvelopes.includes(gain),
      ),
    ).toBe(false)
    engine.dispose()
  })
})

describe("chamadas curtas procedurais no bus vozes (rodada 20)", () => {
  it("receitas curtas e modestas, confirmação a mais discreta", () => {
    expect(CALLOUT_RECIPES.map(recipe => recipe.kind)).toEqual([
      "trabalho",
      "esforco",
      "aviso",
      "confirmacao",
    ])
    for (const recipe of CALLOUT_RECIPES) {
      expect(calloutDurationSeconds(recipe)).toBeLessThanOrEqual(1.6)
      for (const item of recipe.syllables) {
        expect(item.peak).toBeLessThanOrEqual(0.14)
        expect(item.freqStart).toBeGreaterThanOrEqual(80)
        expect(item.freqStart).toBeLessThanOrEqual(200)
      }
    }
    const confirmacao = calloutRecipe("confirmacao")!
    const aviso = calloutRecipe("aviso")!
    expect(Math.max(...confirmacao.syllables.map(s => s.peak))).toBeLessThan(
      Math.max(...aviso.syllables.map(s => s.peak)),
    )
    expect(calloutRecipe("esforco")!.syllables).toHaveLength(1)
  })

  it("só toca com declaração, roteado ao bus vozes", async () => {
    const { context, engine } = unlockedEngine()
    const declaration = calloutDeclaration({
      kind: "trabalho",
      beat: 5,
      distanceMeters: null,
      lastCalloutAt: null,
      now: 0,
    })!
    expect(engine.playCallout(declaration)).toBe(0)
    engine.unlock()
    await Promise.resolve()
    const oscillatorsBefore = context.oscillators.length
    expect(engine.playCallout(null)).toBe(0)
    expect(context.oscillators).toHaveLength(oscillatorsBefore)
    const duration = engine.playCallout(declaration)
    expect(duration).toBeGreaterThan(0)
    expect(duration).toBeLessThanOrEqual(1.6)
    // Uma voz por sílaba; envelopes só no bus vozes (gains[5]).
    const recipe = calloutRecipe("trabalho")!
    expect(context.oscillators.slice(oscillatorsBefore)).toHaveLength(
      recipe.syllables.length,
    )
    const vozesGain = context.gains[5]
    const calloutEnvelopes = context.gains.filter(
      gain => gain.connectedTo === vozesGain,
    )
    expect(calloutEnvelopes.length).toBeGreaterThanOrEqual(
      recipe.syllables.length,
    )
    engine.dispose()
  })
})
