import type { InsideRound, RestState } from "../game/state"
import { clamp01, dampSnap } from "./player-math"

/**
 * Cansaço e descanso visíveis (rodada 16, frente 2).
 *
 * O núcleo já nomeia o descanso de cada pessoa do ano dentro
 * (descansado/cansado/exausto, src/game/state.ts) e a ronda vigente
 * (amanhecer/meio_dia/entardecer/vigilia, vigília em rodízio). Até
 * aqui isso só aparecia em HUD/texto: o corpo não contava nada.
 * Este módulo traduz o estado nomeado em escalares de pose sobre as
 * peças que já existem — nenhum mesh nem draw call novo em família
 * (13), vizinhos (13) ou Noé.
 *
 * Leitura visual (camada E, como a expressão da rodada 14): o texto
 * não descreve ombro nem passo de ninguém. Sem caricatura: os
 * limites são estreitos — exausto é ombro um fio mais baixo, passo
 * mais curto e baixo, cabeça um fio mais baixa; nada de arrastar os
 * pés em desenho nem de cair de sono em pé. Descanso não vira
 * medidor: nenhum número daqui é exibido, só pose.
 *
 * Sentar: na vigília, quem está de vigia senta atento (mãos nos
 * joelhos, olhar varrendo devagar) e os demais descansam sentados
 * de cabeça baixa — a cena posiciona cada um (caixote, beira do
 * beliche, chão); aqui só a pose. Fora da vigília, sentar só com
 * `restPose` declarado pela cena (ex.: refeição e descanso). Quem
 * está andando nunca senta: o alvo zera com movimento.
 *
 * Padrão neutro exato: sem cue (ou descansado fora da vigília),
 * fadiga 0, sentado 0 e todas as escalas 1 — pose idêntica à das
 * rodadas anteriores. Transições suavizadas por estado (a pessoa
 * senta/levanta e cansa/recupera em ~1 s, sem salto); pausa congela
 * (dt 0 não avança nada). Zero alocação por frame.
 */

export type { InsideRound, RestState }

/** Postura de descanso resolvida do cue. */
export type RestPosture = "em-pe" | "sentado-vigilia" | "descansando"

export interface RestCue {
  /** Descanso nomeado do núcleo; ausente = descansado (neutro). */
  rest?: RestState | null
  /** Ronda do ano dentro; ausente = fora do ano dentro. */
  round?: InsideRound | null
  /** Esta pessoa é a da vigília nesta noite (rodízio do núcleo). */
  vigil?: boolean
  /**
   * Postura forçada pela cena (ex.: "descansando" na refeição, ou
   * "em-pe" para quem a cena mantém de pé na vigília). Vence a
   * derivação por ronda.
   */
  restPose?: RestPosture | null
}

/** Limites sóbrios: fora daqui vira caricatura. Travados por teste. */
export const REST_BOUNDS = {
  stoopExtra: [0, .055],
  shoulderDropExtra: [0, .022],
  headPitchExtra: [0, .09],
  strideScale: [.82, 1],
  stepLiftScale: [.55, 1],
  bobScale: [.70, 1],
  armSwingScale: [.65, 1],
  swayAmp: [0, .02],
  hipHeightScale: [.44, 1],
} as const


/**
 * Fadiga 0..1 do estado nomeado, com o peso da hora: entardecer pesa
 * um fio, vigília pesa mais para quem está acordado nela. Descansado
 * de manhã é 0 exato (neutro); exausto é 1 em qualquer ronda.
 */
export function fatigueLevel(cue: RestCue): number {
  const base = cue.rest === "exausto" ? 1
    : cue.rest === "cansado" ? .55 : 0
  const hour = cue.round === "vigilia" ? (cue.vigil ? .25 : .10)
    : cue.round === "entardecer" ? .15
    : cue.round === "meio_dia" ? .05 : 0
  return clamp01(base + hour)
}

/**
 * Postura resolvida: override da cena vence; na vigília, o vigia
 * senta atento e os demais descansam; fora dela, todos em pé.
 */
export function resolveRestPosture(cue: RestCue): RestPosture {
  if (cue.restPose) return cue.restPose
  if (cue.round === "vigilia")
    return cue.vigil ? "sentado-vigilia" : "descansando"
  return "em-pe"
}

export interface RestStateAnim {
  /** Fadiga suavizada 0..1. */
  fatigue: number
  /** Peso de sentado suavizado 0..1. */
  sit: number
  /** Postura alvo atual (para a pose sentada certa na transição). */
  posture: RestPosture
  /** Relógio próprio (respiração/cochilo/varredura do olhar). */
  time: number
}

export function createRestAnim(): RestStateAnim {
  return { fatigue: 0, sit: 0, posture: "em-pe", time: 0 }
}

/**
 * Avança o estado de descanso. `moving` (andando/corendo de verdade)
 * zera o alvo de sentar — ninguém senta andando — mas a fadiga
 * continua lendo no passo. dt 0 (pausa) congela tudo.
 */
export function stepRest(
  state: RestStateAnim, cue: RestCue, dt: number, moving = false,
): RestStateAnim {
  if (dt <= 0) return state
  state.time += dt
  state.posture = resolveRestPosture(cue)
  const sitTarget = !moving && state.posture !== "em-pe" ? 1 : 0
  // Sentar/levantar ~1,2 s; cansar/recuperar mais lento (~2,5 s).
  state.sit = dampSnap(state.sit, sitTarget, 2.6, dt)
  const fatigueTarget = fatigueLevel(cue)
  state.fatigue = dampSnap(state.fatigue, fatigueTarget, 1.2, dt)
  return state
}

export interface RestPoseOut {
  fatigue: number
  sit: number
  posture: RestPosture
  /** Inclinação extra de tronco (rad) pelo cansaço, em pé. */
  stoopExtra: number
  /** Ombros mais baixos (m na escala base) pelo cansaço. */
  shoulderDropExtra: number
  /** Cabeça um fio mais baixa (rad de pitch extra) pelo cansaço. */
  headPitchExtra: number
  /** Passo mais curto: escala do alcance da passada. */
  strideScale: number
  /** Pé levanta menos: escala da altura do passo. */
  stepLiftScale: number
  /** Balanço vertical menor andando. */
  bobScale: number
  /** Braços balançam menos andando. */
  armSwingScale: number
  /** Balanço lateral lento (rad) de quem está exausto em pé. */
  sway: number
  /** Altura do quadril: 1 em pé, ~.5 sentado (lerp pelo sit). */
  hipHeightScale: number
  /** Pé à frente ao sentar (m na escala base, alvo do tornozelo). */
  sitFootZ: number
  /** Pitch de tronco sentado (rad): vigia ereto, descanso curvado. */
  sitPitch: number
  /** Pitch de cabeça sentado (rad): vigia atento, descanso baixo. */
  sitHeadPitch: number
  /** Varredura lenta do olhar do vigia (rad de yaw). */
  vigilYaw: number
  /** Cochilo mínimo de quem descansa (rad de pitch oscilante). */
  dozeNod: number
  /** Respiração visível sentado/parado (m de bob extra). */
  breathBob: number
  /** Mãos nos joelhos (vigia) ou no colo (descanso): alvo do pulso. */
  handY: number
  handZ: number
  handSpread: number
}

export function createRestPoseOut(): RestPoseOut {
  return {
    fatigue: 0, sit: 0, posture: "em-pe",
    stoopExtra: 0, shoulderDropExtra: 0, headPitchExtra: 0,
    strideScale: 1, stepLiftScale: 1, bobScale: 1, armSwingScale: 1,
    sway: 0, hipHeightScale: 1, sitFootZ: 0, sitPitch: 0,
    sitHeadPitch: 0, vigilYaw: 0, dozeNod: 0, breathBob: 0,
    handY: 0, handZ: 0, handSpread: 0,
  }
}

/**
 * Pose de cansaço/descanso escrita em `out` (zero alocação). Os
 * efeitos de fadiga em pé somem conforme senta (a pose sentada tem
 * a própria leitura); andando, sit é 0 e só o passo/ombro contam.
 */
export function writeRestPose(
  state: RestStateAnim, out: RestPoseOut,
): RestPoseOut {
  const f = clamp01(state.fatigue)
  const sit = clamp01(state.sit)
  const standing = 1 - sit
  const t = state.time
  out.fatigue = f
  out.sit = sit
  out.posture = state.posture
  out.stoopExtra = .055 * f * standing
  out.shoulderDropExtra = .022 * f * standing
  out.headPitchExtra = .09 * f * standing
  out.strideScale = 1 - .18 * f
  out.stepLiftScale = 1 - .45 * f
  out.bobScale = 1 - .30 * f
  out.armSwingScale = 1 - .35 * f
  // Balanço lateral lento só no exausto em pé (f acima de ~.7).
  out.sway = Math.sin(t * .7) * .02
    * clamp01((f - .7) / .3) * standing
  const vigil = state.posture === "sentado-vigilia"
  out.hipHeightScale = 1 - sit * (vigil ? .50 : .54)
  out.sitFootZ = .44
  out.sitPitch = sit * (vigil ? .06 + .05 * f : .16 + .10 * f)
  out.sitHeadPitch = sit * (vigil ? .04 + .06 * f : .30 + .12 * f)
  // Vigia varre o entorno devagar; quem descansa cochila um fio.
  out.vigilYaw = vigil ? Math.sin(t * .32) * .38 * sit : 0
  out.dozeNod = !vigil && sit > 0
    ? (Math.sin(t * .55) * .5 + .5) * .045 * sit : 0
  // Respiração: mais lenta e funda descansando, rasa no exausto.
  const breathRate = vigil ? 1.5 : 1.05
  out.breathBob = Math.sin(t * breathRate) * .004 * sit
    + Math.sin(t * 1.9) * .0025 * f * standing
  // Mãos: nos joelhos do vigia (pronto p/ levantar), no colo de
  // quem descansa. Y/Z em metros da escala base, origem no chão.
  out.handY = vigil ? .52 : .44
  out.handZ = vigil ? .40 : .30
  out.handSpread = vigil ? .17 : .10
  return out
}
