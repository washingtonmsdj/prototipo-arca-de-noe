import type { InsideRound } from "../game/state"
import { clamp01, cyclePhase, dampSnap, gestureCycle, lerp } from "./player-math"

/**
 * Refeição e oração doméstica discretas (rodada 17, frente 2).
 *
 * Base (docs/ANO-DENTRO.md §2.1, §8): a refeição da família é cena,
 * não medidor — meio-dia e entardecer têm refeição na escala das
 * rondas; o estado espiritual aparece em cena (refeição comum,
 * conversa, silêncio), sem barra de fé, sem pontos de oração e sem
 * retorno mecânico. Oração aqui é postura quieta de gratidão/pedido:
 * cabeça baixa um fio, mãos juntas baixas no colo, respiração lenta.
 * Nada de braços erguidos, joelho no chão ou gesto largo — sem
 * caricatura e sem inventar rito que o texto não descreve (camada
 * E sobre o cotidiano I; nenhuma fala é gerada).
 *
 * Núcleo puro, sem Three.js: a cena declara o momento por props
 * (`domestic`) ou ele deriva da ronda/beat — refeição nas rondas de
 * meio-dia/entardecer para quem está ocioso, oração nos beats 10
 * (porta fechada), 17 (altar) e 18 (aliança). Explícito sempre
 * vence a derivação, inclusive "nenhum" para desligar. Os escalares
 * de pose consomem as peças que já existem (família: `bundle` vira
 * tigela de barro e `tool` o pedaço de pão na mão direita; Noé:
 * pomo vira tigela e cajado o pão) — nenhum draw call novo.
 *
 * Padrão neutro exato: sem cue, sem ronda de refeição e sem beat de
 * oração, peso 0 e pose zerada — idêntica às rodadas anteriores.
 * Andando, o momento se desfaz (ninguém come nem ora andando);
 * pausa congela (dt 0). Cada pessoa tem fase própria (seed) para a
 * mesa não mastigar em uníssono. Zero alocação por frame.
 */

export type DomesticCue = "nenhum" | "refeicao" | "oracao"

/** Peças reaproveitadas; orçamento de família/Noé não muda. */
export const DOMESTIC_NEW_DRAW_CALLS = 0

/** Limites sóbrios: fora daqui vira caricatura. Travados por teste. */
export const DOMESTIC_BOUNDS = {
  headPitch: [0, .30],
  headYaw: [-.45, .45],
  torsoPitch: [0, .16],
  /** Mão nunca passa da boca (y em unidades de h, origem no chão). */
  handY: [0, 1.16],
  handSpread: [0, .34],
} as const

export interface DomesticInput {
  /** Momento declarado pela cena; vence ronda/beat, "nenhum" desliga. */
  cue?: DomesticCue | null
  /** Ronda do ano dentro (refeição no meio-dia/entardecer). */
  round?: InsideRound | null
  /** Beat narrativo declarado (oração em 10/17/18). */
  beat?: number | null
  /**
   * A pessoa está livre para a mesa (fase ociosa / sem tarefa).
   * Trabalhando ou transportando, a derivação por ronda não puxa
   * ninguém para comer; cue explícito continua valendo.
   */
  idle?: boolean
}

/** Beats de oração/reverência quieta: porta fechada, altar, aliança. */
const PRAYER_BEATS = new Set([10, 17, 18])

/**
 * Momento doméstico resolvido: explícito vence; depois beat de
 * oração; depois refeição da ronda para quem está ocioso.
 */
export function resolveDomesticCue(input: DomesticInput): DomesticCue {
  if (input.cue) return input.cue
  if (input.beat != null && PRAYER_BEATS.has(Math.round(input.beat)))
    return "oracao"
  if ((input.round === "meio_dia" || input.round === "entardecer")
    && input.idle !== false)
    return "refeicao"
  return "nenhum"
}

/**
 * Sentado ou em pé: refeição é sentado (mesa/colo no pavimento
 * superior); oração do ano dentro é sentado junto à refeição, e a
 * dos beats (altar/aliança/porta) é em pé, reverente e quieta.
 */
export function domesticSeatedTarget(
  cue: DomesticCue, input: DomesticInput,
): number {
  if (cue === "refeicao") return 1
  if (cue === "oracao") return input.round != null ? 1 : 0
  return 0
}

export interface DomesticAnim {
  /** Peso suavizado do momento, 0..1. */
  weight: number
  /** Peso suavizado de sentado, 0..1. */
  seated: number
  /** Cue atual (mantido durante o fade de saída). */
  cue: DomesticCue
  /** Alvo de sentado do cue atual. */
  seatedTarget: number
  /** Relógio próprio, dessincronizado por seed. */
  time: number
}

export function createDomesticAnim(seed = 0): DomesticAnim {
  return {
    weight: 0, seated: 0, cue: "nenhum", seatedTarget: 0,
    // Ângulo áureo: cada pessoa mastiga/conversa fora de fase.
    time: (seed * 2.399963) % 10,
  }
}

/**
 * Avança o momento doméstico. `moving` desfaz o peso (andar levanta
 * da mesa); dt 0 (pausa) congela tudo, inclusive a mastigação.
 */
export function stepDomestic(
  state: DomesticAnim, input: DomesticInput, dt: number,
  moving = false,
): DomesticAnim {
  if (dt <= 0) return state
  state.time += dt
  const cue = resolveDomesticCue(input)
  if (cue !== "nenhum") {
    state.cue = cue
    state.seatedTarget = domesticSeatedTarget(cue, input)
  }
  const target = cue !== "nenhum" && !moving ? 1 : 0
  state.weight = dampSnap(state.weight, target, 2.2, dt)
  const seatedTarget = target > 0 ? state.seatedTarget : 0
  state.seated = dampSnap(state.seated, seatedTarget, 2.6, dt)
  if (state.weight === 0 && cue === "nenhum") state.cue = "nenhum"
  return state
}

export interface DomesticPoseOut {
  weight: number
  cue: DomesticCue
  /** 1 = sentado à mesa, 0 = em pé (oração dos beats). */
  seated: number
  /** Cabeça baixa extra (rad), já multiplicada pelo peso. */
  headPitch: number
  /** Olhar de conversa na refeição (rad), pelo peso. */
  headYaw: number
  /** Tronco um fio inclinado sobre a tigela / em reverência. */
  torsoPitch: number
  /** Respiração lenta da oração / conversa (m de bob). */
  breathBob: number
  /** Mastigação 0..1 (só refeição; leitura, não medidor). */
  chew: number
  /** Alvos de pulso/cotovelo (unidades de h, origem no chão, +z frente). */
  leftHandX: number; leftHandY: number; leftHandZ: number
  rightHandX: number; rightHandY: number; rightHandZ: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  /** Dedos: segurando tigela/pão na refeição, soltos juntos na oração. */
  curlLeft: number
  curlRight: number
  /** Tigela de barro no colo/mão esquerda (peça `bundle`/pomo). */
  bowlX: number; bowlY: number; bowlZ: number
  bowlScaleX: number; bowlScaleY: number; bowlScaleZ: number
  /** Pedaço de pão na mão direita (peça `tool`/cajado curto). */
  breadX: number; breadY: number; breadZ: number
  breadScale: number
}

export function createDomesticPoseOut(): DomesticPoseOut {
  return {
    weight: 0, cue: "nenhum", seated: 0,
    headPitch: 0, headYaw: 0, torsoPitch: 0, breathBob: 0, chew: 0,
    leftHandX: 0, leftHandY: 0, leftHandZ: 0,
    rightHandX: 0, rightHandY: 0, rightHandZ: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    curlLeft: 0, curlRight: 0,
    bowlX: 0, bowlY: 0, bowlZ: 0,
    bowlScaleX: 0, bowlScaleY: 0, bowlScaleZ: 0,
    breadX: 0, breadY: 0, breadZ: 0, breadScale: 0,
  }
}


/**
 * Ciclo de levar o pão à boca (período ~4,4 s): sobe, segura
 * mastigando, volta à tigela e descansa conversando mais da metade
 * do ciclo — refeição de família, não máquina de comer.
 * Devolve 0 = mão na tigela, 1 = mão na boca.
 */
export const scoopCycle = (time: number) => gestureCycle(time, 4.4, .16, .34, .50)

/**
 * Pose do momento escrita em `out` (zero alocação). Tudo já vem
 * multiplicado pelo peso: peso 0 = pose zerada, neutro exato.
 * Alvos de mão/cotovelo em unidades de h com origem no chão — o
 * componente mistura (lerp) a partir da pose corrente pelo peso.
 */
export function writeDomesticPose(
  state: DomesticAnim, out: DomesticPoseOut,
): DomesticPoseOut {
  const w = clamp01(state.weight)
  const seated = clamp01(state.seated)
  const t = state.time
  out.weight = w
  out.cue = state.cue
  out.seated = seated
  if (w === 0 || state.cue === "nenhum") {
    out.headPitch = 0; out.headYaw = 0; out.torsoPitch = 0
    out.breathBob = 0; out.chew = 0
    out.curlLeft = 0; out.curlRight = 0
    out.bowlScaleX = 0; out.bowlScaleY = 0; out.bowlScaleZ = 0
    out.breadScale = 0
    return out
  }

  if (state.cue === "refeicao") {
    const scoop = scoopCycle(t)
    // Mastiga depois de levar à boca, com pausa de conversa.
    const p = cyclePhase(t, 4.4)
    out.chew = p > .16 && p < .58
      ? (Math.sin(t * 7.5) * .5 + .5) * w : 0
    // Cabeça baixa sobre a tigela; sobe um fio na conversa (mão
    // descansando) e olha para o lado devagar — mesa, não fila.
    const converse = 1 - scoop
    out.headPitch = (.20 - .07 * converse + out.chew * .012) * w
    out.headYaw = Math.sin(t * .45) * .30 * converse * w
    out.torsoPitch = .10 * w
    out.breathBob = Math.sin(t * 1.3) * .003 * w
    // Esquerda segura a tigela no colo; direita vai da tigela à boca.
    out.leftHandX = .15; out.leftHandY = .50; out.leftHandZ = .34
    out.leftElbowX = .30; out.leftElbowY = .70; out.leftElbowZ = .12
    out.rightHandX = lerp(-.06, -.05, scoop)
    out.rightHandY = lerp(.56, 1.10, scoop)
    out.rightHandZ = lerp(.36, .24, scoop)
    out.rightElbowX = -.30
    out.rightElbowY = lerp(.72, .84, scoop)
    out.rightElbowZ = lerp(.14, .16, scoop)
    out.curlLeft = .55 * w
    out.curlRight = .70 * w
    out.bowlX = .10; out.bowlY = .52; out.bowlZ = .36
    out.bowlScaleX = .24 * w; out.bowlScaleY = .07 * w
    out.bowlScaleZ = .24 * w
    out.breadX = out.rightHandX; out.breadY = out.rightHandY
    out.breadZ = out.rightHandZ + .03
    out.breadScale = .075 * w
    return out
  }

  // Oração doméstica: mãos juntas e baixas, cabeça baixa um fio,
  // respiração lenta. Sentado (ano dentro) ou em pé (beats).
  out.chew = 0
  out.headPitch = .24 * w
  out.headYaw = 0
  out.torsoPitch = .08 * w
  out.breathBob = Math.sin(t * .9) * .004 * w
  const handY = lerp(.92, .58, seated)
  const elbowY = lerp(1.02, .70, seated)
  out.leftHandX = .035; out.leftHandY = handY; out.leftHandZ = .30
  out.rightHandX = -.035; out.rightHandY = handY; out.rightHandZ = .30
  out.leftElbowX = .28; out.leftElbowY = elbowY; out.leftElbowZ = .08
  out.rightElbowX = -.28; out.rightElbowY = elbowY; out.rightElbowZ = .08
  out.curlLeft = .18 * w
  out.curlRight = .18 * w
  // Sem tigela nem pão na oração: peças somem pelo peso.
  out.bowlX = 0; out.bowlY = handY; out.bowlZ = .32
  out.bowlScaleX = 0; out.bowlScaleY = 0; out.bowlScaleZ = 0
  out.breadX = 0; out.breadY = handY; out.breadZ = .32
  out.breadScale = 0
  return out
}

/** Cores das peças reaproveitadas na refeição (barro e pão). */
export const DOMESTIC_COLORS = {
  bowl: "#7a5a40",
  bread: "#c8a468",
} as const
