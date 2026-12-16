import type { InsideRound } from "../game/state"
import { clamp01, cyclePhase, dampSnap, lerp, smooth } from "./player-math"

/**
 * Lira diegética visível dentro da arca (rodada 24, frente 2).
 *
 * Decisão do dono nº 10 (docs/DECISOES.md, aprovada): lira rara
 * e diegética dentro da arca — fragmentos curtos e incompletos
 * tocados por uma pessoa da família em refeição ou espera, com
 * longos silêncios (VOZES §6.1, §6.5). Gn 4:21 liga Jubal à
 * lira (*kinnor*) como cultura da época (T para o instrumento,
 * I para a forma, E para qualquer melodia — nenhuma sobreviveu).
 *
 * Esta rodada é só o corpo e o instrumento nas mãos: nenhum som
 * é afirmado aqui (áudio é da frente 6; sem a cena declarar o
 * cue, ninguém toca por conta própria e nada soa). A lira lê na
 * cena como o músico vizinho já lê fora (player-neighbor-tools):
 * corpo/caixa de madeira na peça `bundle` de sempre e travessa
 * superior na peça `tool` — nenhum draw call novo, família
 * continua em 13. Esquerda segura a armação, direita dedilha
 * sobre as cordas em gestos curtos; entre fragmentos, a lira
 * desce ao colo e as mãos descansam nela — silêncio também é
 * pose, não ausência do instrumento.
 *
 * Guarda de declaração (rodadas 21/22): cue sozinho não liga.
 * Exige contexto de dentro da arca declarado — beat 10–15
 * (porta fechada até a cobertura sair) ou, sem beat, ronda de
 * refeição/espera do ano dentro (meio-dia, entardecer,
 * vigília). Beat declarado fora da faixa vence a ronda: lira
 * do ano dentro não vaza para obra, saída ou modo livre (fora,
 * quem toca é o músico vizinho). Sem derivação automática:
 * tocar é raro e de uma pessoa só, escolhida pela cena —
 * rodízio faria a família inteira tocar. Mãos ocupadas
 * (trabalhando/transportando) também não ligam.
 *
 * Núcleo puro, zero alocação por frame. Padrão neutro exato:
 * sem cue/contexto, peso 0 e pose zerada. Andando, desfaz;
 * pausa congela (dt 0). Sentado, como a refeição: o componente
 * senta pelo mesmo caminho do descanso doméstico.
 */

export type LyreCue = "nenhum" | "tocar"

/** Peças reaproveitadas (`bundle` + `tool`); orçamento não muda. */
export const LYRE_NEW_DRAW_CALLS = 0

/** Limites contidos: lira de colo, nunca concerto. Por teste. */
export const LYRE_BOUNDS = {
  headPitch: [0, .30],
  torsoPitch: [0, .20],
  handY: [0, 1.20],
  handZ: [0, .52],
  handSpread: [0, .50],
  /** Caixa da lira (unidades de h): instrumento de colo. */
  propScaleX: [0, .34],
  propScaleY: [0, .42],
  propScaleZ: [0, .12],
} as const

/** Cores da lira nas peças de sempre (madeira, como o músico). */
export const LYRE_COLORS = {
  body: "#8a6a44",
  crossbar: "#4a3524",
} as const

/** Beats de dentro da arca: porta fechada (10) à cobertura (15). */
export function lyreBeatAllowed(
  beat: number | null | undefined,
): boolean {
  if (beat == null || !Number.isFinite(beat)) return false
  const b = Math.round(beat)
  return b >= 10 && b <= 15
}

/** Rondas de refeição/espera; amanhecer é ronda de trabalho. */
export function lyreRoundAllowed(
  round: InsideRound | null | undefined,
): boolean {
  return round === "meio_dia" || round === "entardecer"
    || round === "vigilia"
}

export interface LyreInput {
  /**
   * Cue declarado pela cena para esta pessoa (uma só toca).
   * Ausente/"nenhum" = não toca; sem derivação automática.
   */
  cue?: LyreCue | null
  /** Beat declarado; fora de 10–15, vence a ronda e desliga. */
  beat?: number | null
  /** Ronda do ano dentro; vale como contexto sem beat. */
  round?: InsideRound | null
  /**
   * A pessoa está livre (fase ociosa). Trabalhando ou
   * transportando, as mãos estão ocupadas e nada liga.
   */
  idle?: boolean
}

/**
 * Contexto de dentro da arca declarado: beat na faixa, ou
 * ronda de refeição/espera quando nenhum beat foi declarado.
 */
export function lyreContextDeclared(
  input: Pick<LyreInput, "beat" | "round">,
): boolean {
  if (input.beat != null && Number.isFinite(input.beat))
    return lyreBeatAllowed(input.beat)
  return lyreRoundAllowed(input.round)
}

/** Tocar declarado: cue + contexto + mãos livres. */
export function lyreDeclared(input: LyreInput): boolean {
  return input.cue === "tocar" && input.idle !== false
    && lyreContextDeclared(input)
}

export function lyreTargetWeight(input: LyreInput): number {
  return lyreDeclared(input) ? 1 : 0
}

/**
 * Ciclo do fragmento (período ~26 s): frase dedilhada curta,
 * pausa com a lira no colo, fragmento menor que não resolve,
 * e silêncio longo — a maior parte do ciclo é silêncio
 * (VOZES §6.5: a música não resolve a tensão da espera).
 * Devolve 0 = silêncio (lira no colo), 1 = dedilhando.
 */
export function lyrePhrase(time: number): number {
  const p = cyclePhase(time, 26)
  const seg = (
    a: number, b: number, c: number, d: number,
  ) => {
    if (p < a || p >= d) return 0
    if (p < b) return smooth((p - a) / (b - a))
    if (p < c) return 1
    return 1 - smooth((p - c) / (d - c))
  }
  // Frase principal ~6 s; fragmento ~3,5 s; resto, silêncio.
  return Math.max(seg(0, .02, .20, .25), seg(.42, .44, .53, .57) * .8)
}

export interface LyreAnim {
  /** Peso suavizado de segurar a lira, 0..1. */
  weight: number
  /** Relógio do fragmento, dessincronizado por seed. */
  time: number
}

export function createLyreAnim(seed = 0): LyreAnim {
  return { weight: 0, time: (seed * 2.399963) % 26 }
}

/**
 * Avança a lira. Andando desfaz (ninguém toca andando pelo
 * corredor); dt 0 (pausa) congela frase e peso. Assenta
 * devagar: pegar a lira é gesto de espera, não de pressa.
 */
export function stepLyre(
  state: LyreAnim, input: LyreInput, dt: number,
  moving = false,
): LyreAnim {
  if (dt <= 0) return state
  state.time += dt
  const target = moving ? 0 : lyreTargetWeight(input)
  state.weight = dampSnap(state.weight, target, 1.8, dt)
  return state
}

export interface LyrePoseOut {
  weight: number
  /** 1 = dedilhando o fragmento, 0 = silêncio com lira no colo. */
  playing: number
  /** Dedilhado instantâneo 0..1 (pulso dos dedos; leitura). */
  pluck: number
  headPitch: number
  torsoPitch: number
  breathBob: number
  /** Alvos de pulso/cotovelo (unidades de h, origem no chão, +z frente). */
  leftHandX: number; leftHandY: number; leftHandZ: number
  rightHandX: number; rightHandY: number; rightHandZ: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  /** Esquerda fecha na armação; direita abre/fecha ao dedilhar. */
  curlLeft: number
  curlRight: number
  /** Ferramenta some: as duas peças viram a lira (0 = some). */
  toolFade: number
  /** Caixa da lira na peça `bundle` (origem no chão); 0 some. */
  propX: number; propY: number; propZ: number
  propScaleX: number; propScaleY: number; propScaleZ: number
  propRotX: number
  /** Travessa superior na peça `tool` (segmento A→B). */
  crossAX: number; crossAY: number; crossAZ: number
  crossBX: number; crossBY: number; crossBZ: number
  crossRadius: number
}

export function createLyrePoseOut(): LyrePoseOut {
  return {
    weight: 0, playing: 0, pluck: 0,
    headPitch: 0, torsoPitch: 0, breathBob: 0,
    leftHandX: 0, leftHandY: 0, leftHandZ: 0,
    rightHandX: 0, rightHandY: 0, rightHandZ: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    curlLeft: 0, curlRight: 0, toolFade: 1,
    propX: 0, propY: 0, propZ: 0,
    propScaleX: 0, propScaleY: 0, propScaleZ: 0, propRotX: 0,
    crossAX: 0, crossAY: 0, crossAZ: 0,
    crossBX: 0, crossBY: 0, crossBZ: 0, crossRadius: 0,
  }
}


/**
 * Pose escrita em `out` (zero alocação). Escalares já vêm pelo
 * peso; alvos de mão/cotovelo são absolutos e o componente
 * mistura (lerp) pelo peso. Peso 0 = neutro exato, lira some.
 * Sentado: alturas são de colo/peito de quem sentou à refeição
 * ou na espera — o componente senta pelo descanso doméstico.
 * Dedilhado é gesto curto sobre as cordas, sem palheta erguida
 * nem braço de concerto; no silêncio, lira no colo e cabeça
 * sobe um fio, ouvindo a arca.
 */
export function writeLyrePose(
  state: LyreAnim, out: LyrePoseOut,
): LyrePoseOut {
  const w = clamp01(state.weight)
  const t = state.time
  out.weight = w
  out.toolFade = 1 - w
  if (w === 0) {
    out.playing = 0; out.pluck = 0
    out.headPitch = 0; out.torsoPitch = 0; out.breathBob = 0
    out.curlLeft = 0; out.curlRight = 0; out.toolFade = 1
    out.propScaleX = 0; out.propScaleY = 0; out.propScaleZ = 0
    out.crossRadius = 0
    return out
  }
  const playing = lyrePhrase(t)
  out.playing = playing * w
  // Pulso do dedilhado: dedos puxam e soltam, fora de metrônomo
  // perfeito (duas frequências próximas), só dentro da frase.
  const pluck = playing
    * (Math.max(0, Math.sin(t * 5.1)) ** 2 * .7
      + Math.max(0, Math.sin(t * 3.7 + 1.3)) ** 2 * .3)
  out.pluck = pluck * w
  // Balanço mínimo de quem escuta o próprio fragmento.
  const sway = Math.sin(t * .8) * .012 * playing
  out.headPitch = lerp(.10, .20, playing) * w
  out.torsoPitch = lerp(.04, .09, playing) * w
  out.breathBob = Math.sin(t * .9) * .0035 * w

  // Lira: erguida ao peito dedilhando, descida ao colo no
  // silêncio. Caixa inclinada para quem toca, como a do músico.
  const lift = playing
  out.propX = sway
  out.propY = lerp(.62, .88, lift)
  out.propZ = lerp(.30, .34, lift)
  out.propScaleX = .30 * w
  out.propScaleY = .38 * w
  out.propScaleZ = .09 * w
  out.propRotX = lerp(-.45, -.25, lift)
  // Travessa superior sobre a caixa, acompanhando a subida.
  const crossY = out.propY + .17
  out.crossAX = -.14 + sway; out.crossAY = crossY; out.crossAZ = out.propZ + .04
  out.crossBX = .14 + sway; out.crossBY = crossY; out.crossBZ = out.propZ + .04
  out.crossRadius = .014 * w

  // Esquerda segura a armação pelo lado, o tempo todo.
  out.leftHandX = .20 + sway
  out.leftHandY = lerp(.70, .94, lift)
  out.leftHandZ = lerp(.30, .33, lift)
  out.leftElbowX = .40; out.leftElbowY = lerp(.72, .86, lift)
  out.leftElbowZ = .10
  out.curlLeft = .70 * w
  // Direita dedilha sobre as cordas: varre curto na horizontal
  // e pulsa com os dedos; no silêncio, descansa sobre a caixa.
  const sweep = Math.sin(t * 2.3) * .05 * playing
  out.rightHandX = lerp(-.06, -.02 + sweep, lift) + sway
  out.rightHandY = lerp(.68, .90, lift) + pluck * .025
  out.rightHandZ = lerp(.32, .40, lift)
  out.rightElbowX = -.38; out.rightElbowY = lerp(.72, .84, lift)
  out.rightElbowZ = .12
  // Fecha ao puxar a corda, abre ao soltar; repouso meio-fechado.
  out.curlRight = lerp(.30, .30 + pluck * .35, lift) * w
  return out
}

/**
 * Família ouvindo a lira (rodada 25, frente 2).
 *
 * Quem não toca também está na cena: sentado em refeição ou
 * espera, ouvindo o fragmento — ou o silêncio entre fragmentos,
 * que é a maior parte (VOZES §6.5). Quatro jeitos de ouvir,
 * derivados por pessoa (seed/índice) para a família não virar
 * coro sincronizado: quieto de mãos no colo, balanço mínimo no
 * fragmento, mãos juntas baixas e olhar baixo que levanta no
 * silêncio. A reação segue a frase com atraso próprio de cada
 * um (ninguém balança em metrônomo) e some no silêncio longo —
 * ouvir não é acompanhar com o corpo o tempo todo, e ninguém
 * canta junto: boca fechada, nenhum som afirmado aqui.
 *
 * Mesma guarda de declaração de quem toca: cue "ouvir" sozinho
 * não liga — exige contexto de dentro declarado (beat 10–15 ou
 * ronda de refeição/espera) e mãos livres. Quem toca não ouve
 * a si mesmo neste módulo: a cena escolhe o tocador e os
 * ouvintes, e o componente suprime a escuta de quem tem a lira.
 * Distância ao tocador regula: longe demais dentro da arca, o
 * fragmento vira fundo e a escuta desfaz — sem radar de som.
 *
 * Núcleo puro, zero alocação por frame, nenhum draw call novo:
 * escalares e alvos de mão nas peças que já existem. Padrão
 * neutro exato; andando desfaz; pausa congela.
 */

export type LyreListenCue = "nenhum" | "ouvir"

/** Jeito de ouvir de cada pessoa; derivado, nunca uniforme. */
export type LyreListenStyle =
  | "quieto" | "balanco" | "maos_juntas" | "olhar_baixo"

const LYRE_LISTEN_STYLES: readonly LyreListenStyle[] = [
  "quieto", "balanco", "maos_juntas", "olhar_baixo",
]

/** Estilo derivado da pessoa (seed/índice): rodízio estável. */
export function lyreListenStyleFor(seed: number): LyreListenStyle {
  const s = Number.isFinite(seed) ? Math.round(seed) : 0
  return LYRE_LISTEN_STYLES[((s % 4) + 4) % 4]
}

/** Limites contidos: escuta de colo, nunca plateia. Por teste. */
export const LYRE_LISTEN_BOUNDS = {
  headPitch: [0, .30],
  headYaw: [-.12, .12],
  torsoPitch: [0, .16],
  torsoRoll: [-.04, .04],
  handY: [0, 1.0],
  handZ: [0, .45],
  handSpread: [0, .40],
} as const

export interface LyreListenInput {
  /**
   * Cena declara "esta pessoa está ouvindo a lira"; ausente/
   * "nenhum" = não ouve. Só vale com contexto de dentro.
   */
  cue?: LyreListenCue | null
  /** Beat declarado; fora de 10–15, vence a ronda e desliga. */
  beat?: number | null
  /** Ronda do ano dentro; vale como contexto sem beat. */
  round?: InsideRound | null
  /** Mãos livres (fase ociosa); trabalhando, ninguém para p/ ouvir. */
  idle?: boolean
  /** Índice da pessoa: deriva estilo e atraso de reação. */
  index?: number
  /** Estilo forçado pela cena; "auto"/ausente deriva do índice. */
  style?: LyreListenStyle | "auto" | null
  /**
   * Frase do tocador agora (0 silêncio, 1 dedilhando), lida da
   * lira de quem toca. Ausente: usa o ciclo próprio do ouvinte.
   */
  phrase?: number | null
  /**
   * Distância ao tocador (m); null = sem posição declarada.
   * Longe, a escuta desfaz: fragmento de fundo não para ninguém.
   */
  distance?: number | null
}

/** Escuta declarada: cue + contexto de dentro + mãos livres. */
export function lyreListenDeclared(input: LyreListenInput): boolean {
  return input.cue === "ouvir" && input.idle !== false
    && lyreContextDeclared(input)
}

/**
 * Peso-alvo da escuta: cheio perto do tocador, desfazendo até
 * sumir a 16 m (outro pavimento/fundo do corredor). Sem
 * distância declarada, peso cheio — a cena declarou a escuta.
 */
export function lyreListenTargetWeight(input: LyreListenInput): number {
  if (!lyreListenDeclared(input)) return 0
  const d = input.distance
  if (d == null || !Number.isFinite(d)) return 1
  return smooth((16 - d) / 9)
}

export interface LyreListenAnim {
  /** Peso suavizado da escuta, 0..1. */
  weight: number
  /** Reação à frase, com atraso próprio: 0 silêncio, 1 ouvindo. */
  reaction: number
  /** Relógio próprio (balanço/respiração), dessincronizado. */
  time: number
  /** Seed da pessoa: estilo, fase e atraso derivam daqui. */
  seed: number
}

export function createLyreListenAnim(seed = 0): LyreListenAnim {
  return { weight: 0, reaction: 0, time: (seed * 1.618034) % 26, seed }
}

/**
 * Avança a escuta. A reação persegue a frase com taxa própria
 * (1,2–2,6/s por seed): cada um entra e sai do fragmento no
 * seu tempo, sem coro. Andando desfaz; dt 0 congela tudo.
 */
export function stepLyreListen(
  state: LyreListenAnim, input: LyreListenInput, dt: number,
  moving = false,
): LyreListenAnim {
  if (dt <= 0) return state
  state.time += dt
  const target = moving ? 0 : lyreListenTargetWeight(input)
  state.weight = dampSnap(state.weight, target, 1.8, dt)
  const phrase = input.phrase != null && Number.isFinite(input.phrase)
    ? clamp01(input.phrase) : lyrePhrase(state.time)
  const lag = 1.2 + (Math.abs(Math.round(state.seed)) % 5) * .35
  const reactionTarget = target > 0 ? phrase : 0
  state.reaction = dampSnap(state.reaction, reactionTarget, lag, dt)
  return state
}

export interface LyreListenPoseOut {
  weight: number
  /** Reação assentada à frase (leitura; some no silêncio). */
  reaction: number
  style: LyreListenStyle
  /** Olhar para o tocador 0..1 (o componente vira a cabeça). */
  gaze: number
  headPitch: number
  headYaw: number
  torsoPitch: number
  torsoRoll: number
  breathBob: number
  /** Alvos de pulso/cotovelo (unidades de h, origem no chão). */
  leftHandX: number; leftHandY: number; leftHandZ: number
  rightHandX: number; rightHandY: number; rightHandZ: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  curlLeft: number
  curlRight: number
  /** Ferramenta/tigela somem: mãos vazias ouvindo (0 = some). */
  toolFade: number
}

export function createLyreListenPoseOut(): LyreListenPoseOut {
  return {
    weight: 0, reaction: 0, style: "quieto", gaze: 0,
    headPitch: 0, headYaw: 0, torsoPitch: 0, torsoRoll: 0,
    breathBob: 0,
    leftHandX: 0, leftHandY: 0, leftHandZ: 0,
    rightHandX: 0, rightHandY: 0, rightHandZ: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    curlLeft: 0, curlRight: 0, toolFade: 1,
  }
}

/**
 * Pose da escuta escrita em `out` (zero alocação). Escalares já
 * pelo peso; alvos de mão absolutos p/ o componente misturar.
 * Peso 0 = neutro exato. Sentado, como quem toca: o componente
 * senta pelo descanso doméstico. No silêncio entre fragmentos
 * o balanço para e a cabeça assenta — ouvir o silêncio também
 * é pose, sem virar estátua (respiração continua).
 */
export function writeLyreListenPose(
  state: LyreListenAnim, input: LyreListenInput,
  out: LyreListenPoseOut,
): LyreListenPoseOut {
  const w = clamp01(state.weight)
  const t = state.time
  const style = input.style && input.style !== "auto"
    ? input.style
    : lyreListenStyleFor(input.index ?? state.seed)
  out.style = style
  out.weight = w
  out.toolFade = 1 - w
  if (w === 0) {
    out.reaction = 0; out.gaze = 0
    out.headPitch = 0; out.headYaw = 0
    out.torsoPitch = 0; out.torsoRoll = 0; out.breathBob = 0
    out.curlLeft = 0; out.curlRight = 0; out.toolFade = 1
    return out
  }
  const r = clamp01(state.reaction)
  out.reaction = r * w
  const phase = state.seed * 2.399963
  out.breathBob = Math.sin(t * .85 + phase) * .0035 * w
  // Padrões por estilo; cada um modula o seu gesto.
  let headPitch = .12, gaze = .85, spread = .18, handY = .68
  let handZ = .28, curl = .22, torsoPitch = .05
  out.headYaw = 0
  out.torsoRoll = 0
  switch (style) {
    case "balanco":
      // Balanço mínimo só dentro do fragmento; silêncio para.
      out.headYaw = Math.sin(t * .8 + phase) * .055 * r * w
      out.torsoRoll = Math.sin(t * .8 + phase) * .02 * r * w
      headPitch = .08 + .04 * r
      gaze = .9
      break
    case "maos_juntas":
      spread = .05; handY = .72; handZ = .31; curl = .38
      headPitch = .15; gaze = .7; torsoPitch = .07
      break
    case "olhar_baixo":
      // Cabeça baixa no fragmento, levanta um fio no silêncio.
      headPitch = .13 + .10 * r
      gaze = .45; spread = .16
      break
    default: // quieto
      headPitch = .11 + .02 * r
      break
  }
  out.gaze = gaze * w
  out.headPitch = headPitch * w
  out.torsoPitch = torsoPitch * w
  out.leftHandX = spread; out.leftHandY = handY; out.leftHandZ = handZ
  out.rightHandX = -spread; out.rightHandY = handY; out.rightHandZ = handZ
  out.leftElbowX = .38; out.leftElbowY = .74; out.leftElbowZ = .10
  out.rightElbowX = -.38; out.rightElbowY = .74; out.rightElbowZ = .10
  out.curlLeft = curl * w
  out.curlRight = curl * w
  return out
}
