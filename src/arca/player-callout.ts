import { clamp01, smooth } from "./player-math"
/**
 * Chamadas curtas como gesto visual (rodada 23, frente 2).
 *
 * Decisão do dono (docs/DECISOES.md): texto e chamadas curtas
 * antes de dublagem completa. Esta rodada NÃO afirma dublagem:
 * nenhum som, nenhuma frase e nenhum texto nascem aqui. É só o
 * corpo de quem chama — boca abrindo em sílabas curtas, cabeça
 * erguida para quem ouve e mão aberta breve — para a chamada de
 * trabalho/esforço/aviso (docs/VOZES.md §1.8, camada E) ler na
 * cena quando a UI/núcleo disparar o cue e, um dia, o áudio
 * curto acompanhar. Sem cue, ninguém "fala" por conta própria.
 *
 * Regras de VOZES §1.8 no gesto: chamada é curta (0,7–1,6 s),
 * tem cooldown (não repete em sequência), aviso interrompe
 * chamada de trabalho e confirmação é a mais breve — gesto ou
 * uma palavra bastam. Distância regula: longe demais, a boca
 * nem tenta (legenda não vira informação perfeita do outro lado
 * do vale); perto, chamada de trabalho é discreta.
 *
 * Guarda de declaração (rodadas 21/22): cue sozinho não liga —
 * exige beat declarado na faixa da chamada. Trabalho/esforço
 * vivem na obra e no cuidado (beats 3–15) e no modo livre (19);
 * aviso vale em qualquer beat declarado 1–19 (perigo/porta têm
 * prioridade); confirmação segue trabalho. Beat ausente ou fora
 * da faixa = peso zero, mesmo com cue.
 *
 * Núcleo puro, zero alocação por frame, nenhum draw call novo:
 * escalares consomem boca/cabeça/mão que já existem.
 *
 * Rodada 27: contrato atômico p/ a cena — `AvatarCalloutCue`
 * carrega cue+beat juntos (e `id` do evento), p/ não depender
 * de duas props separadas chegarem coerentes. As props legadas
 * `callout`+`beat` seguem aceitas; o cue atômico vence.
 */

export type CalloutKind = "trabalho" | "esforco" | "aviso" | "confirmacao"

export const CALLOUT_NEW_DRAW_CALLS = 0

/** Limites sóbrios: boca dentro da faixa do rosto, mão abaixo do ombro. */
export const CALLOUT_BOUNDS = {
  mouthOpen: [0, .006],
  headPitch: [-.14, .06],
  handY: [0, 1.32],
  handSpread: [0, .50],
} as const

const DURATION: Record<CalloutKind, number> = {
  trabalho: 1.2, esforco: .7, aviso: 1.6, confirmacao: .8,
}
const COOLDOWN: Record<CalloutKind, number> = {
  trabalho: 6, esforco: 4, aviso: 3, confirmacao: 5,
}
const PRIORITY: Record<CalloutKind, number> = {
  confirmacao: 1, trabalho: 2, esforco: 2, aviso: 3,
}

export function calloutDuration(kind: CalloutKind): number {
  return DURATION[kind]
}
export function calloutCooldown(kind: CalloutKind): number {
  return COOLDOWN[kind]
}

/** Faixa de beats declarada por tipo; fora dela, cue não liga. */
export function calloutBeatAllowed(
  kind: CalloutKind, beat: number | null | undefined,
): boolean {
  if (beat == null || !Number.isFinite(beat)) return false
  const b = Math.round(beat)
  if (kind === "aviso") return b >= 1 && b <= 19
  return (b >= 3 && b <= 15) || b === 19
}

export interface CalloutInput {
  /** Cena/núcleo declara a chamada agora; ausente = nenhuma. */
  cue?: CalloutKind | null
  /** Beat declarado; sem ele (ou fora da faixa) nada liga. */
  beat?: number | null
  /** Distância a quem ouve (m); longe demais a boca não tenta. */
  distance?: number | null
  /** Id estável do evento; trocar o id é borda nova (rodada 27). */
  cueId?: string | number | null
}

/**
 * Cue atômico da cena (rodada 27): chamada e beat viajam
 * juntos, impossível passar um sem o outro. `id` identifica o
 * evento (ex.: id do evento do núcleo): manter o mesmo objeto/
 * id entre frames não repete a chamada; evento novo do mesmo
 * tipo ganha id novo e dispara sem precisar limpar a prop.
 * A cena limpa p/ null quando quiser (ou troca o id).
 */
export interface AvatarCalloutCue {
  cue: CalloutKind
  /** Beat do evento (1–19); fora da faixa do tipo, não liga. */
  beat: number
  id?: string | number
}

/**
 * Resolve cue atômico (preferido) ou legado `callout`+`beat`
 * p/ o input reutilizável, sem alocar. Fail-closed: se a cena
 * também declara o beat do componente e ele diverge do beat
 * do cue, o cue está velho/incoerente e nada liga.
 */
export function writeAvatarCalloutInput(
  out: CalloutInput,
  cue: AvatarCalloutCue | null | undefined,
  legacy: CalloutKind | null | undefined,
  sceneBeat: number | null | undefined,
): CalloutInput {
  if (cue) {
    const stale = sceneBeat != null && Number.isFinite(sceneBeat)
      && Math.round(sceneBeat) !== Math.round(cue.beat)
    out.cue = stale ? null : cue.cue
    out.beat = cue.beat
    out.cueId = stale ? null : cue.id ?? null
  } else {
    out.cue = legacy ?? null
    out.beat = sceneBeat ?? null
    out.cueId = null
  }
  return out
}

export function calloutDeclared(input: CalloutInput): boolean {
  return input.cue != null && calloutBeatAllowed(input.cue, input.beat)
}

export interface CalloutAnim {
  kind: CalloutKind | null
  /** Tempo dentro da chamada atual (s). */
  age: number
  /** Cooldown restante após a última chamada (s). */
  cooldown: number
  /** Semente das sílabas (dessincroniza pessoas). */
  seed: number
  /** Último cue visto: disparar é na borda, não contínuo. */
  lastCue: CalloutKind | null
  /** Último id de evento visto (rodada 27). */
  lastCueId: string | number | null
}

export function createCalloutAnim(seed = 1): CalloutAnim {
  return { kind: null, age: 0, cooldown: 0, seed, lastCue: null, lastCueId: null }
}

/**
 * Avança a chamada. Dispara na borda do cue (cue novo ou troca
 * de tipo), respeita cooldown salvo aviso (prioridade maior
 * interrompe e ignora cooldown), pausa congela (dt 0) e cue
 * sem beat declarado nunca dispara.
 */
export function stepCallout(
  state: CalloutAnim, input: CalloutInput, dt: number,
): CalloutAnim {
  if (dt <= 0) return state
  const cue = calloutDeclared(input) ? input.cue! : null
  if (state.kind) {
    state.age += dt
    if (state.age >= DURATION[state.kind]) {
      state.cooldown = COOLDOWN[state.kind]
      state.kind = null
      state.age = 0
    }
  } else if (state.cooldown > 0) {
    state.cooldown = Math.max(0, state.cooldown - dt)
  }
  const cueId = cue !== null ? input.cueId ?? null : null
  const edge = cue !== null && (cue !== state.lastCue
    || (cueId !== null && cueId !== state.lastCueId))
  if (edge) {
    const current = state.kind ? PRIORITY[state.kind] : 0
    if ((state.kind !== null && PRIORITY[cue] > current)
      || (state.kind === null
        && (state.cooldown <= 0 || cue === "aviso"))) {
      state.kind = cue
      state.age = 0
      state.cooldown = 0
    }
  }
  state.lastCue = cue
  state.lastCueId = cueId
  return state
}

export interface CalloutPoseOut {
  /** 0 = silêncio, 1 = chamando (envelope da chamada). */
  weight: number
  /** Abertura da boca em metros, dentro da faixa do rosto. */
  mouthOpen: number
  browRaise: number
  headPitch: number
  /** Mão aberta breve (alvo absoluto em h; componente mistura). */
  handX: number; handY: number; handZ: number
  curl: number
}

export function createCalloutPoseOut(): CalloutPoseOut {
  return {
    weight: 0, mouthOpen: 0, browRaise: 0, headPitch: 0,
    handX: 0, handY: 0, handZ: 0, curl: 0,
  }
}


/**
 * Envelope e sílabas determinísticos: sobe rápido, sílabas de
 * ~0,16 s com pausas curtas (boca fecha entre elas), desce no
 * fim. Esforço é uma sílaba só, mais fechada; aviso abre mais e
 * sustenta; confirmação é breve e discreta. Distância > 40 m
 * zera a boca (longe demais p/ ler); 18–40 m projeta a cabeça
 * um fio mais. Peso 0 = neutro exato.
 */
export function writeCalloutPose(
  state: CalloutAnim, distance: number | null | undefined,
  out: CalloutPoseOut,
): CalloutPoseOut {
  out.weight = 0; out.mouthOpen = 0; out.browRaise = 0
  out.headPitch = 0; out.curl = 0
  if (!state.kind) return out
  const kind = state.kind
  const p = clamp01(state.age / DURATION[kind])
  const envelope = smooth(p / .15) * (1 - smooth((p - .78) / .22))
  if (envelope <= 0) return out
  const d = distance == null || !Number.isFinite(distance) ? 8 : distance
  const far = d > 40 ? 0 : d > 18 ? .75 : 1
  // Sílabas: trem de pulsos com fase pela semente; esforço = 1 pulso.
  const syllable = kind === "esforco"
    ? Math.sin(Math.PI * clamp01(p * 1.15)) ** 2
    : Math.max(0, Math.sin(
      (state.age * 6.2 + state.seed * 1.7) * Math.PI)) ** 1.5
  const openMax = kind === "aviso" ? .006
    : kind === "confirmacao" ? .0035 : .005
  out.weight = envelope * far
  out.mouthOpen = openMax * envelope * (.25 + .75 * syllable) * far
  out.browRaise = (kind === "aviso" ? .006 : .003) * envelope * far
  out.headPitch = -(kind === "aviso" ? .10 : .06)
    * envelope * (d > 18 ? 1.3 : 1) * far
  // Mão aberta breve ao lado, palma p/ quem ouve; confirmação
  // quase não levanta (gesto basta), aviso levanta mais.
  const lift = kind === "confirmacao" ? .25
    : kind === "aviso" ? 1 : .65
  out.handX = .36
  out.handY = .82 + .34 * lift * envelope
  out.handZ = .22 * envelope
  out.curl = .10 * envelope
  return out
}
