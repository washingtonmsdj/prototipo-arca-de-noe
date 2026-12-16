// Motor de áudio fase 2 (rodada 17) — sons procedurais WebAudio dos
// eventos essenciais, ligados aos buses e às legendas da rodada 16.
// Rodada 18: ambiente contínuo procedural (rio, mata, interior) em
// loop com crossfade por cena, nos buses ambiente/animais.
// Rodada 19: lira rara e diegética dentro da arca (decisão 10) —
// fragmentos dedilhados curtos e incompletos no bus musica, só com
// fonte visível declarada (contrato em audioSettings.ts).
// Rodada 20: chamadas curtas de voz sem palavras no bus vozes
// (decisão 9) — sílabas sintetizadas de trabalho/esforço/aviso/
// confirmação, com legenda; nenhuma frase é dublada.
//
// Escopo honesto: os 8 eventos essenciais do catálogo, as camadas de
// ambiente, os fragmentos de lira e as chamadas curtas, sintetizados
// na hora (ruído filtrado + osciladores), sem asset externo. Não há
// trilha de fundo nem dublagem; o bus musica só recebe a lira
// declarada, o bus vozes só as chamadas declaradas, o bus ui só o
// confirmar de menu (ui-confirmar) e o bus trabalho só a porta do
// jogador (porta-madeira) — cues condicionais de obra/transporte
// seguem sem som até a fonte visível ser declarada na cena. Selagem é evento
// do beat 10 (Gn 7:16), nunca feedback de botão; nenhum acorde de
// recompensa em ramo, altar ou arco (plano da frente 7).
//
// Autoplay: o AudioContext nasce em gesto do jogador (unlock) ou ao
// entrar no jogo (resume, caminho de quem só usa controle); na web
// sem ativação ele nasce suspenso e o primeiro gesto acorda. Pausa/
// perda de foco suspendem com rampa curta, sem estalo. Cada som
// essencial continua com legenda PT/EN e par visual — áudio nunca é a
// única fonte da informação (VOZES §6.6).

import {
  AUDIO_BUSES,
  BUS_MASTER,
  BUS_AMBIENTE,
  BUS_TRABALHO,
  BUS_ANIMAIS,
  BUS_VOZES,
  BUS_UI,
  CALLOUT_TRABALHO,
  CALLOUT_ESFORCO,
  CALLOUT_AVISO,
  CALLOUT_CONFIRMACAO,
  ANIMAIS_CHEGANDO,
  ANIMAL_SOFRIMENTO,
  SELAGEM,
  CHUVA_CASCO,
  VENTO_BAIXA,
  CORVO,
  POMBA_POUSO,
  POMBA_AFASTA,
  clamp01,
  ESSENTIAL_SOUND_EVENTS,
  INTERIOR,
  essentialSoundEvent,
  type AmbienceSceneId,
  type AudioBusId,
  type AudioBusVolumes,
  type CalloutDeclaration,
  type CalloutKind,
  type EssentialSoundId,
  type LyreSourceDeclaration,
} from "./audioSettings"
import { min, max, floor, abs, stringify, mapOf, isSet, len, find, map, push, sort } from "../game/rows"

// --- Receitas procedurais -------------------------------------------------
//
// Cada evento é uma pilha curta de camadas. Ganhos de pico modestos
// (≤ 0,5) e durações limitadas: pressão por duração/abafamento, nunca
// volume máximo nem susto (plano, fase de mix).

// Constantes de filtro (enxugar JS): as receitas repetem os nomes.
const LP = "lowpass" as const
const BP = "bandpass" as const

export interface NoiseLayer {
  kind: "noise"
  delay: number
  duration: number
  peak: number
  filter: "lowpass" | "bandpass" | "highpass"
  freqStart: number
  freqEnd: number
  q: number
}

export interface ToneLayer {
  kind: "tone"
  delay: number
  duration: number
  peak: number
  wave: OscillatorType
  freqStart: number
  freqEnd: number
}

export type SoundLayer = NoiseLayer | ToneLayer

export interface EssentialSoundRecipe {
  id: EssentialSoundId
  layers: readonly SoundLayer[]
}

const noise = (
  delay: number,
  duration: number,
  peak: number,
  filter: NoiseLayer["filter"],
  freqStart: number,
  freqEnd: number,
  q = 0.7,
): NoiseLayer => ({ kind: "noise", delay, duration, peak, filter, freqStart, freqEnd, q })

const tone = (
  delay: number,
  duration: number,
  peak: number,
  wave: OscillatorType,
  freqStart: number,
  freqEnd: number,
): ToneLayer => ({ kind: "tone", delay, duration, peak, wave, freqStart, freqEnd })

const recipe = (
  id: EssentialSoundId,
  layers: readonly SoundLayer[],
): EssentialSoundRecipe => ({ id, layers })

export const ESSENTIAL_SOUND_RECIPES: readonly EssentialSoundRecipe[] = [
  // Passos e respiração se aproximando, sem vocalização em loop.
  recipe(ANIMAIS_CHEGANDO, [
    noise(0, 3.2, 0.16, LP, 180, 420),
    noise(0.4, 0.18, 0.1, LP, 140, 90),
    noise(1.1, 0.18, 0.12, LP, 140, 90),
    noise(1.8, 0.18, 0.14, LP, 150, 95),
    noise(2.5, 0.2, 0.16, LP, 160, 100),
    ]),
  // Inquietação curta e baixa: dois sopros abafados, sem grito.
  recipe(ANIMAL_SOFRIMENTO, [
    noise(0, 0.7, 0.12, BP, 500, 380, 1.4),
    noise(0.85, 0.6, 0.1, BP, 460, 340, 1.4),
    tone(0, 0.7, 0.03, "sine", 190, 160),
    ]),
  // A porta se fecha: madeira assentando e peso final, sem acorde.
  recipe(SELAGEM, [
    noise(0, 1.4, 0.14, LP, 300, 140),
    noise(1.35, 0.5, 0.3, LP, 220, 70),
    tone(1.35, 0.9, 0.18, "sine", 72, 48),
    ]),
  // Chuva filtrada pela madeira: ruído contínuo abafado.
  recipe(CHUVA_CASCO, [
    noise(0, 5, 0.2, LP, 900, 700),
    noise(0, 5, 0.06, BP, 2400, 2000, 0.5),
    ]),
  // Vento na faixa de luz e águas baixando: varredura descendo.
  recipe(VENTO_BAIXA, [
    noise(0, 4.5, 0.14, BP, 800, 320, 0.8),
    noise(0.6, 3.4, 0.08, LP, 500, 220),
    ]),
  // Asa pesada do corvo: batidas graves se afastando, sem grasnado.
  recipe(CORVO, [
    noise(0, 0.32, 0.2, LP, 600, 300),
    noise(0.45, 0.32, 0.17, LP, 560, 280),
    noise(0.9, 0.34, 0.14, LP, 520, 260),
    noise(1.4, 0.36, 0.1, LP, 480, 240),
    noise(1.95, 0.4, 0.07, LP, 440, 220),
    ]),
  // Pouso da pomba: asas leves desacelerando e toque final macio.
  recipe(POMBA_POUSO, [
    noise(0, 0.22, 0.1, BP, 1400, 900, 0.9),
    noise(0.3, 0.22, 0.09, BP, 1300, 850, 0.9),
    noise(0.6, 0.26, 0.08, BP, 1200, 800, 0.9),
    noise(0.95, 0.18, 0.12, LP, 500, 240),
    ]),
  // Terceiro envio: asas leves sumindo, sem pouso de volta.
  recipe(POMBA_AFASTA, [
    noise(0, 0.22, 0.09, BP, 1300, 950, 0.9),
    noise(0.35, 0.24, 0.07, BP, 1250, 900, 0.9),
    noise(0.75, 0.26, 0.05, BP, 1200, 850, 0.9),
    noise(1.2, 0.3, 0.03, BP, 1150, 800, 0.9),
  ]),
]

export function essentialSoundRecipe(
  id: EssentialSoundId,
): EssentialSoundRecipe | undefined {
  return find(ESSENTIAL_SOUND_RECIPES, recipe => recipe.id === id)
}

/** Duração total da receita (última camada a terminar), em segundos. */
export function recipeDurationSeconds(recipe: EssentialSoundRecipe): number {
  return max(...map(recipe.layers, layer => layer.delay + layer.duration))
}

// --- Ambiente contínuo (rodada 18) ---------------------------------------
//
// Camadas em loop de ruído filtrado com LFO (respiração do rio,
// vento nas copas, madeira/água abafada, presença animal baixa no
// interior e crepitar do fogo só no beat do altar, fonte visível na
// cena). Níveis modestos (≤ 0,06) para nunca mascarar evento
// essencial nem legenda; crossfade longo entre cenas. Nenhuma
// camada usa os buses musica/vozes — sem trilha nem dublagem.

export type AmbienceLayerId =
  | "rio" | "mata" | typeof INTERIOR | "animais-interior" | "altar-fogo"
  | typeof CHUVA_CASCO | typeof VENTO_BAIXA | "arco-mundo" | "aguas-deriva"
  | "saida-terra" | "ambiente-aldeia"

export interface AmbienceLayerRecipe {
  id: AmbienceLayerId
  bus: Exclude<AudioBusId, "master" | "musica" | "vozes">
  filter: NoiseLayer["filter"]
  freq: number
  q: number
  /** LFO sobre a frequência do filtro: taxa (Hz) e profundidade (Hz). */
  lfoRate: number
  lfoDepth: number
  /** Nível por cena; 0 = camada muda naquela cena. */
  levels: Record<AmbienceSceneId, number>
}

// Tuplas [id, bus, filtro, freq, q, lfoRate, lfoDepth, níveis
// vale/interior/pouso/altar/chuva/baixa/arco/chuva-deriva/
// baixa-deriva/saida/aldeia] (enxugar JS, Agente 3): altar/arco
// ausentes herdam o pouso, chuva/baixa/saida ausentes herdam o
// interior, as cenas de deriva ausentes herdam chuva/baixa e
// aldeia ausente herda o vale — só fogo, chuva, vento, arco,
// deriva, terra e aldeia declaram nível próprio.
export const AMBIENCE_LAYERS: readonly AmbienceLayerRecipe[] = (
  [
    ["rio", BUS_AMBIENTE, LP, 520, 0.5, 0.07, 90, [0.05, 0, 0.035]],
    ["mata", BUS_AMBIENTE, BP, 1900, 0.45, 0.045, 420, [0.032, 0, 0.042]],
    [INTERIOR, BUS_AMBIENTE, LP, 210, 0.6, 0.03, 35, [0, 0.055, 0]],
    ["animais-interior", BUS_ANIMAIS, BP, 420, 0.8, 0.09, 70, [0, 0.014, 0]],
    ["altar-fogo", BUS_AMBIENTE, BP, 900, 0.6, 0.9, 500, [0, 0, 0, 0.04]],
    // Chuva filtrada pela madeira, contínua nos beats 10–11; vento
    // na faixa de luz e águas baixando, contínuo nos 12–14. Mesmo
    // caráter das receitas one-shot dos marcos, nível de fundo.
    [CHUVA_CASCO, BUS_AMBIENTE, LP, 800, 0.5, 0.11, 150, [0, 0, 0, 0, 0.045]],
    [VENTO_BAIXA, BUS_AMBIENTE, BP, 560, 0.8, 0.05, 220, [0, 0, 0, 0, 0, 0.04]],
    // Mundo voltando nos beats 18–19: vento aberto/aves acima da
    // mata do pouso, nível de fundo — sinal é visual e dado, sem
    // acorde de recompensa na aliança nem no modo livre.
    ["arco-mundo", BUS_AMBIENTE, BP, 2600, 0.5, 0.06, 650, [0, 0, 0, 0, 0, 0, 0.028]],
    // Águas em deriva contra o casco, contínua nos beats 11–12
    // (loop do catálogo): grave e lenta, sob a chuva no 11 e sob
    // o vento no 12, nível de fundo.
    ["aguas-deriva", BUS_AMBIENTE, LP, 340, 0.5, 0.04, 60, [0, 0, 0, 0, 0, 0, 0, 0.038, 0.038]],
    // Terra seca nos beats 15–16 (loop do catálogo): ar aberto
    // sobre a terra que seca, por dentro no 15 (sob madeira/
    // animais) e fora no 16 (sob rio/mata do pouso); altar/arco
    // declaram 0 p/ não herdar o pouso como sistema.
    ["saida-terra", BUS_AMBIENTE, BP, 1500, 0.45, 0.05, 380, [0, 0, 0.03, 0, 0, 0, 0, 0, 0, 0.034]],
    // Murmúrio distante da aldeia nos beats 1, 3, 5, 6 (loop do
    // catálogo): ruído de banda média sem palavra nenhuma, sob
    // rio/mata do vale herdados, nível de fundo.
    ["ambiente-aldeia", BUS_AMBIENTE, BP, 720, 0.7, 0.06, 180, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.022]],
  ] as const
).map(([id, bus, filter, freq, q, lfoRate, lfoDepth, levels]) => ({
  id,
  bus,
  filter,
  freq,
  q,
  lfoRate,
  lfoDepth,
  levels: {
    vale: levels[0], interior: levels[1], pouso: levels[2],
    altar: levels[3] ?? levels[2],
    chuva: levels[4] ?? levels[1], baixa: levels[5] ?? levels[1],
    arco: levels[6] ?? levels[2],
    "chuva-deriva": levels[7] ?? levels[4] ?? levels[1],
    "baixa-deriva": levels[8] ?? levels[5] ?? levels[1],
    saida: levels[9] ?? levels[1],
    aldeia: levels[10] ?? levels[0],
  },
}))

/** Nível-alvo de uma camada na cena (null = silêncio total). */
export function ambienceLayerLevel(
  layer: AmbienceLayerRecipe,
  scene: AmbienceSceneId | null,
): number {
  return !isSet(scene) ? 0 : layer.levels[scene]
}

// --- Lira rara e diegética (rodada 19, decisão 10) -----------------------
//
// Fragmentos curtos e incompletos de corda dedilhada (VOZES §6.5): a
// frase não resolve na tônica e para no meio, como memória — nunca
// acorde de recompensa, nunca loop de trilha. Melodia é E, composta
// com poucos sons, sem vender "música bíblica autêntica" (§6.1).
// Registro grave e pico modesto: consolo baixo dentro da madeira,
// sem mascarar evento essencial nem legenda.

export interface LyreNote {
  /** Segundos desde o início do fragmento. */
  at: number
  /** Frequência da corda (Hz). */
  freq: number
  /** Pico do dedilhado (≤ 0,12). */
  peak: number
}

export interface LyreFragment {
  id: string
  notes: readonly LyreNote[]
}

// Escala de poucos sons (ré menor pentatônica grave): D3 F3 G3 A3 C4 D4.
const D3 = 146.83
const F3 = 174.61
const G3 = 196.0
const A3 = 220.0
const C4 = 261.63
const D4 = 293.66

// Notas em tuplas [at, freq, peak] (enxugar JS, Agente 3).
export const LYRE_FRAGMENTS: readonly LyreFragment[] = map(
  [
    ["fragmento-refeicao", [[0, D3, 0.11], [0.85, A3, 0.09], [1.7, F3, 0.1], [2.9, G3, 0.08], [4.1, A3, 0.07]]],
    ["fragmento-espera", [[0, A3, 0.09], [1.1, G3, 0.08], [2.2, F3, 0.09], [3.8, C4, 0.07], [5.0, G3, 0.06]]],
    ["fragmento-memoria", [[0, F3, 0.1], [0.95, D4, 0.08], [2.0, C4, 0.09], [3.4, A3, 0.08], [4.6, G3, 0.06]]],
  ] as const,
  ([id, notes]) => ({
    id,
    notes: notes.map(([at, freq, peak]) => ({ at, freq, peak })),
  }),
)

/** Decaimento audível de cada corda dedilhada, em segundos. */
export const LYRE_NOTE_DECAY_SECONDS = 2.2

/** Duração total do fragmento (última corda até calar), em segundos. */
export function lyreFragmentDurationSeconds(fragment: LyreFragment): number {
  return max(...map(fragment.notes, note => note.at)) + LYRE_NOTE_DECAY_SECONDS
}

/** Fragmento determinístico do dia da viagem (mesmo save, mesmo som). */
export function lyreFragmentForDay(voyageDay: number): LyreFragment {
  const index =
    abs(floor(voyageDay)) % len(LYRE_FRAGMENTS)
  return LYRE_FRAGMENTS[index]
}

// --- Chamadas curtas de voz (rodada 20, decisão 9) -----------------------
//
// Sílabas sintetizadas sem palavras: fundamental grave com formantes
// fixos e envelope de sílaba — soa como voz chamando de longe, sem
// formar frase, nome ou citação (VOZES §1.8/§7.5). Durações e caráter
// espelham o gesto da frente 2: trabalho chama, esforço é sílaba
// única, aviso projeta, confirmação é a mais discreta. Pico modesto
// (≤ 0,14); legenda descreve o tipo, nunca transcreve palavra.

export interface CalloutSyllable {
  /** Segundos desde o início da chamada. */
  at: number
  duration: number
  /** Fundamental inicial/final da sílaba (Hz): contorno, não melodia. */
  freqStart: number
  freqEnd: number
  peak: number
}

export interface CalloutRecipe {
  kind: CalloutKind
  syllables: readonly CalloutSyllable[]
}

const syllable = (
  at: number,
  duration: number,
  freqStart: number,
  freqEnd: number,
  peak: number,
): CalloutSyllable => ({ at, duration, freqStart, freqEnd, peak })

const callout = (
  kind: CalloutKind,
  syllables: readonly CalloutSyllable[],
): CalloutRecipe => ({ kind, syllables })

export const CALLOUT_RECIPES: readonly CalloutRecipe[] = [
  callout(CALLOUT_TRABALHO, [
    syllable(0, 0.22, 138, 150, 0.1),
    syllable(0.3, 0.2, 146, 138, 0.09),
    syllable(0.58, 0.22, 142, 152, 0.1),
    syllable(0.88, 0.3, 136, 122, 0.09),
  ]),
  callout(CALLOUT_ESFORCO, [syllable(0, 0.55, 104, 88, 0.11)]),
  callout(CALLOUT_AVISO, [
    syllable(0, 0.34, 168, 186, 0.14),
    syllable(0.46, 0.34, 178, 190, 0.14),
    syllable(0.94, 0.55, 172, 150, 0.13),
  ]),
  callout(CALLOUT_CONFIRMACAO, [
    syllable(0, 0.2, 128, 134, 0.06),
    syllable(0.3, 0.38, 124, 112, 0.055),
  ]),
]

export function calloutRecipe(kind: CalloutKind): CalloutRecipe | undefined {
  return find(CALLOUT_RECIPES, recipe => recipe.kind === kind)
}

/** Duração total da chamada (última sílaba a calar), em segundos. */
export function calloutDurationSeconds(recipe: CalloutRecipe): number {
  return max(...map(recipe.syllables, s => s.at + s.duration))
}

// --- Grafo WebAudio --------------------------------------------------------

interface GainLike {
  gain: {
    value: number
    setValueAtTime(value: number, time: number): void
    linearRampToValueAtTime(value: number, time: number): void
    exponentialRampToValueAtTime(value: number, time: number): void
    cancelScheduledValues(time: number): void
  }
  connect(destination: unknown): void
  disconnect(): void
}

interface SourceLike {
  connect(destination: unknown): void
  start(when?: number): void
  stop(when?: number): void
}

interface FilterLike {
  type: string
  frequency: {
    setValueAtTime(value: number, time: number): void
    exponentialRampToValueAtTime(value: number, time: number): void
  }
  Q: { value: number }
  connect(destination: unknown): void
}

interface OscillatorLike extends SourceLike {
  type: OscillatorType
  frequency: {
    setValueAtTime(value: number, time: number): void
    exponentialRampToValueAtTime(value: number, time: number): void
  }
}

interface BufferSourceLike extends SourceLike {
  buffer: unknown
  loop: boolean
}

export interface AudioContextLike {
  state: string
  currentTime: number
  sampleRate: number
  destination: unknown
  createGain(): GainLike
  createBiquadFilter(): FilterLike
  createOscillator(): OscillatorLike
  createBufferSource(): BufferSourceLike
  createBuffer(channels: number, length: number, sampleRate: number): {
    getChannelData(channel: number): Float32Array
  }
  createDynamicsCompressor(): { connect(destination: unknown): void }
  resume(): Promise<void>
  suspend(): Promise<void>
  close(): Promise<void>
}

function defaultContextFactory(): AudioContextLike | null {
  if (typeof window === "undefined") return null
  const ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  return ctor ? (new ctor() as unknown as AudioContextLike) : null
}

/** Ruído branco determinístico (LCG com semente fixa), 2 s em loop. */
export function fillNoiseBuffer(data: Float32Array, seed = 0x2f6e2b1): void {
  let state = seed >>> 0
  for (let i = 0; i < len(data); i++) {
    state = (state * 1664525 + 1013904223) >>> 0
    data[i] = state / 0x80000000 - 1
  }
}

const RAMP_SECONDS = 0.06
const AMBIENCE_CROSSFADE_SECONDS = 2.5

// Envelope de ataque/decaimento ligado ao bus (enxugar JS, Agente 3):
// som essencial, lira e chamada repetiam o mesmo ganho programado.
function envelope(
  context: AudioContextLike,
  bus: GainLike,
  at: number,
  peak: number,
  attack: number,
  duration: number,
): GainLike {
  const gain = context.createGain()
  const param = gain.gain
  param.setValueAtTime(0, at)
  param.linearRampToValueAtTime(peak, at + attack)
  param.exponentialRampToValueAtTime(0.0001, at + duration)
  gain.connect(bus)
  return gain
}


/** Filtro com tipo/Q/frequência inicial programados (idem). */
function filter(
  context: AudioContextLike,
  type: string,
  q: number,
  freq: number,
  at: number,
): FilterLike {
  const node = context.createBiquadFilter()
  node.type = type
  node.Q.value = q
  node.frequency.setValueAtTime(freq, at)
  return node
}

/** Oscilador programado (enxugar JS): essencial, lira e chamada. */
function oscillator(
  context: AudioContextLike,
  type: OscillatorType,
  freq: number,
  at: number,
  freqEnd: number | null,
  duration: number,
): OscillatorLike {
  const node = context.createOscillator()
  node.type = type
  node.frequency.setValueAtTime(freq, at)
  if (isSet(freqEnd)) {
    node.frequency.exponentialRampToValueAtTime(
      max(20, freqEnd),
      at + duration,
    )
  }
  return node
}

/** Fonte de ruído em loop (idem): essencial, unha da lira e sopro. */
function noiseSource(
  context: AudioContextLike,
  buffer: unknown,
): BufferSourceLike {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

/** Liga a fonte pela cadeia de nós e agenda início/fim (idem). */
function playThrough(
  source: SourceLike,
  at: number,
  stop: number,
  ...nodes: { connect(destination: unknown): void }[]
): void {
  let from: { connect(destination: unknown): void } = source
  for (const node of nodes) {
    from.connect(node)
    from = node
  }
  source.start(at)
  source.stop(stop)
}

/** Rampa de ganho a partir do valor vigente, sem estalo (idem). */
function rampGain(
  gain: GainLike,
  now: number,
  target: number,
  seconds: number,
): void {
  const param = gain.gain
  param.setValueAtTime(param.value, now)
  param.linearRampToValueAtTime(target, now + seconds)
}

export class EssentialAudioEngine {
  private context: AudioContextLike | null = null
  private master: GainLike | null = null
  private busGains = mapOf<AudioBusId, GainLike>()
  private noiseBuffer: unknown = null
  private masterVolume = 0.9
  private volumes: AudioBusVolumes | null = null
  private suspendTimer: ReturnType<typeof setTimeout> | null = null
  // Intenção de suspensão (título/pausa): gesto de unlock no menu não
  // pode desfazê-la — só resume() (entrar/retomar) acorda o som.
  private suspended = false
  private ambienceScene: AmbienceSceneId | null = null
  private ambienceGains = mapOf<AmbienceLayerId, GainLike>()
  private ambienceSources: SourceLike[] = []

  constructor(
    private readonly createContext: () => AudioContextLike | null =
      defaultContextFactory,
  ) {}

  /** Cancela a suspensão agendada (enxugar JS): uma vez só. */
  private clearSuspendTimer(): void {
    if (isSet(this.suspendTimer)) clearTimeout(this.suspendTimer)
    this.suspendTimer = null
  }

  /** Contexto rodando + bus + relógio, ou null (enxugar JS).
   * Suspensão vigente (título/pausa) recusa som do mundo mesmo
   * durante o acordar breve do confirmar de UI, abaixo. */
  private runningBus(bus: AudioBusId) {
    const context = this.context
    const busGain = this.running && !this.suspended
      ? this.busGains.get(bus) : undefined
    return context && busGain
      ? ([context, busGain, context.currentTime] as const)
      : null
  }

  /** true depois do gesto que criou o contexto; antes, silêncio total. */
  get unlocked(): boolean {
    return isSet(this.context)
  }

  get running(): boolean {
    return this.context?.state === "running"
  }

  /**
   * Cria o grafo (master → compressor → destino; um ganho por bus) e
   * retoma o contexto — salvo suspensão vigente (título/pausa), que
   * gesto nenhum desfaz. Gesto do jogador ou resume(). Idempotente.
   */
  unlock(): boolean {
    if (!this.context) {
      const context = this.createContext()
      if (!context) return false
      this.context = context
      const compressor = context.createDynamicsCompressor()
      compressor.connect(context.destination)
      this.master = context.createGain()
      this.master.connect(compressor)
      for (const bus of AUDIO_BUSES) {
        if (bus.id === BUS_MASTER) continue
        const gain = context.createGain()
        gain.connect(this.master)
        this.busGains.set(bus.id, gain)
      }
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
      fillNoiseBuffer(buffer.getChannelData(0))
      this.noiseBuffer = buffer
      this.applyVolumes(true)
      this.buildAmbience(context)
    }
    // Master em rampa, sem estalo: zero sob suspensão vigente
    // (contexto pode nascer rodando no gesto; suspende já, sem
    // esperar a rampa da pausa), volume ao acordar.
    this.rampMaster(this.suspended ? 0 : this.masterVolume)
    if (this.suspended) {
      void this.context.suspend()
    } else {
      this.clearSuspendTimer()
      void this.context.resume()
    }
    return true
  }

  /** Volumes reais: master no ganho geral, cada bus no seu ganho. */
  setVolumes(masterVolume: number, volumes: AudioBusVolumes): void {
    this.masterVolume = clamp01(masterVolume)
    this.volumes = { ...volumes }
    this.applyVolumes(false)
  }

  private applyVolumes(immediate: boolean): void {
    if (!this.context || !this.master) return
    const now = this.context.currentTime
    const set = (gain: GainLike, value: number) => {
      if (immediate) gain.gain.value = value
      else rampGain(gain, now, value, RAMP_SECONDS)
    }
    // Suspenso (título/pausa), mexer no slider não levanta o master.
    set(this.master, this.suspended ? 0 : this.masterVolume)
    if (this.volumes) {
      for (const [bus, gain] of this.busGains) {
        const value = this.volumes[bus as Exclude<AudioBusId, "master">]
        set(gain, clamp01(value))
      }
    }
  }

  // Só chamam unlock/suspend, com contexto e master já criados.
  private rampMaster(value: number): void {
    rampGain(this.master!, this.context!.currentTime, value, RAMP_SECONDS)
  }

  /** Pausa/foco: registra a intenção, rampa até zero e suspende. */
  suspend(): void {
    this.suspended = true
    if (!this.context) return
    this.rampMaster(0)
    this.clearSuspendTimer()
    if (!this.running) return
    const context = this.context
    this.suspendTimer = setTimeout(() => {
      this.suspendTimer = null
      void context.suspend()
    }, RAMP_SECONDS * 1000 + 20)
  }

  /**
   * Retoma sem estalo: contexto volta e o master sobe em rampa. Sem
   * contexto (jogador só de controle, que nunca dispara o gesto de
   * unlock), cria o grafo aqui — senão a partida inteira fica muda.
   */
  resume(): void {
    this.suspended = false
    this.unlock()
  }

  /**
   * Toca um evento essencial no bus do catálogo. Sem contexto ou com
   * contexto suspenso, não agenda nada e devolve false — a legenda e o
   * par visual continuam valendo sozinhos.
   */
  play(id: EssentialSoundId): boolean {
    const event = essentialSoundEvent(id)
    const recipe = essentialSoundRecipe(id)
    if (!event || !recipe) return false
    const running = this.runningBus(event.bus)
    if (!running) return false
    const [context, busGain, start] = running
    for (const layer of recipe.layers) {
      const at = start + layer.delay
      const env = envelope(
        context, busGain, at, layer.peak,
        min(0.25, layer.duration / 3), layer.duration,
      )
      if (layer.kind === "noise") {
        const source = noiseSource(context, this.noiseBuffer)
        const node = filter(context, layer.filter, layer.q, layer.freqStart, at)
        node.frequency.exponentialRampToValueAtTime(
          max(20, layer.freqEnd),
          at + layer.duration,
        )
        playThrough(source, at, at + layer.duration + 0.05, node, env)
      } else {
        const tone = oscillator(
          context, layer.wave, layer.freqStart, at, layer.freqEnd,
          layer.duration,
        )
        playThrough(tone, at, at + layer.duration + 0.05, env)
      }
    }
    return true
  }

  /**
   * Confirmar de UI (ui-confirmar do catálogo, bus ui): toque curto
   * de madeira, sem acorde. É som do menu, não do mundo — no
   * título/pausa, onde o motor está suspenso, acorda só para o
   * toque e volta a suspender; o slider Interface controla um som
   * real, não silêncio. Sem contexto possível, devolve false.
   */
  playUiConfirm(): boolean {
    if (!this.context && !this.unlock()) return false
    const context = this.context!
    const busGain = this.busGains.get(BUS_UI)
    if (!busGain) return false
    this.clearSuspendTimer()
    this.rampMaster(this.masterVolume)
    void context.resume()
    const at = context.currentTime
    const env = envelope(context, busGain, at, 0.12, 0.004, 0.14)
    playThrough(
      oscillator(context, "sine", 620, at, 440, 0.14), at, at + 0.19, env,
    )
    if (this.suspended) {
      this.suspendTimer = setTimeout(() => {
        if (this.suspended) this.suspend()
      }, 350)
    }
    return true
  }

  /**
   * Porta do jogador (porta-madeira do catálogo, bus trabalho):
   * rangido de madeira + peso da folha, abrindo sobe, fechando
   * assenta. É som do mundo — título/pausa recusam, sem acordar
   * como o confirmar de UI; o slider Trabalho controla um som
   * real, não silêncio. Nunca é a selagem (Gn 7:16): quem fecha
   * a porta da viagem é evento do núcleo, não este gesto.
   */
  playDoor(open: boolean): boolean {
    const running = this.runningBus(BUS_TRABALHO)
    if (!running) return false
    const [context, busGain, start] = running
    const creak = noiseSource(context, this.noiseBuffer)
    const creakFilter = filter(context, BP, 2.4, open ? 240 : 320, start)
    creakFilter.frequency.exponentialRampToValueAtTime(
      open ? 380 : 190, start + 0.7,
    )
    playThrough(
      creak, start, start + 0.75, creakFilter,
      envelope(context, busGain, start, 0.09, 0.08, 0.7),
    )
    const thudAt = start + (open ? 0.55 : 0.65)
    playThrough(
      oscillator(context, "sine", open ? 96 : 82, thudAt, 52, 0.4),
      thudAt, thudAt + 0.45,
      envelope(context, busGain, thudAt, open ? 0.1 : 0.16, 0.01, 0.4),
    )
    return true
  }

  /**
   * Toca um fragmento de lira no bus musica — só com declaração de
   * fonte visível (contrato da rodada 19). Sem declaração, sem
   * contexto ou suspenso, recusa e devolve 0: lira sem fonte
   * declarada seria trilha invisível. Devolve a duração do
   * fragmento para quem chama manter a declaração na tela enquanto
   * a corda soa. Cada nota é dedilhado procedural: fundamental +
   * harmônico curto + toque de unha em ruído filtrado, decaindo
   * como corda de verdade, sem sustentação de órgão/piano.
   */
  playLyre(declaration: LyreSourceDeclaration | null): number {
    if (!declaration || declaration.sourceVisible !== true) return 0
    const running = this.runningBus("musica")
    if (!running) return 0
    const [context, busGain, start] = running
    const fragment = lyreFragmentForDay(declaration.voyageDay)
    for (const note of fragment.notes) {
      const at = start + note.at
      const env = envelope(
        context, busGain, at, note.peak, 0.012, LYRE_NOTE_DECAY_SECONDS,
      )
      const fundamental = oscillator(
        context, "triangle", note.freq, at, null, 0,
      )
      playThrough(fundamental, at, at + LYRE_NOTE_DECAY_SECONDS + 0.05, env)
      const harmonicEnvelope = envelope(
        context, busGain, at, note.peak * 0.35, 0.008, 0.7,
      )
      const harmonic = oscillator(context, "sine", note.freq * 2, at, null, 0)
      playThrough(harmonic, at, at + 0.75, harmonicEnvelope)
      // Toque da unha na corda: ruído curtíssimo e baixo.
      const pickEnvelope = envelope(context, busGain, at, 0.02, 0.004, 0.05)
      const pick = noiseSource(context, this.noiseBuffer)
      const pickFilter = filter(context, LP, 0.7, 1800, at)
      playThrough(pick, at, at + 0.08, pickFilter, pickEnvelope)
    }
    return lyreFragmentDurationSeconds(fragment)
  }

  /**
   * Toca uma chamada curta de voz no bus vozes — só com declaração
   * (contrato da rodada 20: beat, distância e cooldown já validados).
   * Sem declaração, sem contexto ou suspenso, recusa e devolve 0.
   * Devolve a duração para quem chama manter a legenda na tela.
   * Cada sílaba é fundamental em dente-de-serra filtrado por dois
   * formantes fixos + sopro baixo: voz sem palavras, sem frase.
   */
  playCallout(declaration: CalloutDeclaration | null): number {
    if (!declaration || declaration.bus !== BUS_VOZES) return 0
    const running = this.runningBus(BUS_VOZES)
    if (!running) return 0
    const [context, busGain, start] = running
    const recipe = calloutRecipe(declaration.kind)
    if (!recipe) return 0
    for (const item of recipe.syllables) {
      const at = start + item.at
      const env = envelope(
        context, busGain, at, item.peak,
        min(0.06, item.duration / 4), item.duration,
      )
      const voice = oscillator(
        context, "sawtooth", item.freqStart, at, item.freqEnd, item.duration,
      )
      // Formantes fixos de vogal aberta: timbre de voz, sem palavra.
      for (const formantFreq of [730, 1090]) {
        const formant = filter(context, BP, 2.2, formantFreq, at)
        voice.connect(formant)
        formant.connect(env)
      }
      voice.start(at)
      voice.stop(at + item.duration + 0.05)
      // Sopro da sílaba: ruído baixo filtrado, sem consonante legível.
      const breathEnvelope = envelope(
        context, busGain, at, item.peak * 0.18, 0.03, item.duration,
      )
      const breath = noiseSource(context, this.noiseBuffer)
      const breathFilter = filter(context, BP, 0.9, 1400, at)
      playThrough(breath, at, at + item.duration + 0.05, breathFilter, breathEnvelope)
    }
    return calloutDurationSeconds(recipe)
  }

  /**
   * Cena de ambiente vigente (vale/interior/pouso) ou null para
   * silêncio. Antes do unlock só registra; o grafo nasce já na cena.
   * Troca de cena é crossfade longo, sem corte nem estalo.
   */
  setAmbience(scene: AmbienceSceneId | null): void {
    this.ambienceScene = scene
    this.applyAmbience()
  }

  get ambience(): AmbienceSceneId | null {
    return this.ambienceScene
  }

  private buildAmbience(context: AudioContextLike): void {
    for (const layer of AMBIENCE_LAYERS) {
      const busGain = this.busGains.get(layer.bus)
      if (!busGain) continue
      const gain = context.createGain()
      gain.gain.value = ambienceLayerLevel(layer, this.ambienceScene)
      gain.connect(busGain)
      this.ambienceGains.set(layer.id, gain)
      const node = filter(
        context, layer.filter, layer.q, layer.freq, context.currentTime,
      )
      node.connect(gain)
      const source = noiseSource(context, this.noiseBuffer)
      source.connect(node)
      source.start()
      push(this.ambienceSources, source)
      // LFO lento sobre a frequência: a camada respira sem loop audível.
      const lfo = context.createOscillator()
      lfo.type = "sine"
      lfo.frequency.setValueAtTime(layer.lfoRate, context.currentTime)
      const depth = context.createGain()
      depth.gain.value = layer.lfoDepth
      lfo.connect(depth)
      depth.connect(node.frequency)
      lfo.start()
      push(this.ambienceSources, lfo)
    }
  }

  private applyAmbience(): void {
    if (!this.context) return
    const now = this.context.currentTime
    for (const layer of AMBIENCE_LAYERS) {
      const gain = this.ambienceGains.get(layer.id)
      if (!gain) continue
      gain.gain.cancelScheduledValues(now)
      rampGain(
        gain, now,
        ambienceLayerLevel(layer, this.ambienceScene),
        AMBIENCE_CROSSFADE_SECONDS,
      )
    }
  }

  dispose(): void {
    this.suspended = false
    this.clearSuspendTimer()
    for (const source of this.ambienceSources) {
      try {
        source.stop()
      } catch {
        // Fonte já parada: fechar o contexto basta.
      }
    }
    this.ambienceSources = []
    this.ambienceGains.clear()
    void this.context?.close()
    this.context = null
    this.master = null
    this.busGains.clear()
    this.noiseBuffer = null
  }
}

/** Catálogo e receitas cobrem exatamente os mesmos eventos essenciais. */
export function recipesCoverCatalog(): boolean {
  const catalog = sort(map(ESSENTIAL_SOUND_EVENTS, event => event.id))
  const recipes = sort(map(ESSENTIAL_SOUND_RECIPES, recipe => recipe.id))
  return stringify(catalog) === stringify(recipes)
}
