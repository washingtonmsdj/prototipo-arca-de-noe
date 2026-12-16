import { clamp01, dampSnap, gestureCycle, lerp } from "./player-math"
/**
 * Família no modo livre (rodada 21, frente 2).
 *
 * Base (docs/DEPOIS-DA-SAIDA.md §8; decisão do dono): o modo
 * livre é pós-história declarado E, sem objetivo obrigatório,
 * sem derrota, sem pontuação de população/produção e sem fundar
 * civilização. As rotinas aqui são presença, não sistema: semear
 * grãos/leguminosas de semente guardada (sem vinha jogável na
 * v1), cuidar do curral do rebanho limpo excedente (feno/água,
 * sem abate, sem ordenha como produção) e visitar a arca como
 * marco e memória (sem desmontar, sem relíquia, sem repetir
 * ritual). Nenhum gesto rende recurso, progresso ou contador —
 * é a família habitando o mundo preservado (camada E sobre T/I;
 * nenhuma fala é gerada).
 *
 * Núcleo puro, sem Three.js, zero alocação por frame: escalares
 * de pose consomem as peças que já existem (mãos/cabeça/tronco
 * dos avatares; `bundle` vira cesto de sementes ou feno, a
 * ferramenta some). Nenhum draw call novo. Padrão neutro exato:
 * sem modo livre declarado, peso 0 e pose zerada — inclusive
 * papel explícito sozinho não liga (a cena declara `freeMode`
 * ou beat 19; papel sem declaração é armadilha de integração,
 * não intenção). Andando, a rotina se desfaz; pausa congela
 * (dt 0). Cada pessoa tem fase própria (seed).
 */

export type FreeRole =
  | "nenhum"
  | "plantar" | "cuidar_curral" | "visitar_arca"

/** Peças reaproveitadas; orçamento da família não muda. */
export const FREE_NEW_DRAW_CALLS = 0

/** Limites contidos: rotina doméstica, nunca espetáculo. */
export const FREE_BOUNDS = {
  /** Negativo só na visita: olhar o casco erguido, sem reverência. */
  headPitch: [-.16, .40],
  torsoPitch: [0, .34],
  handY: [0, 1.05],
  /** Mão nunca avança além disto: sem tocar animal nem casco. */
  handZ: [0, .55],
  handSpread: [0, .55],
  stepAside: [0, .20],
  stepBack: [0, .45],
} as const

/**
 * Distância mínima declarada pessoa↔foco (m): animal do curral
 * perto demais ou casco encostado faz o corpo recuar — cuidar
 * não é encurralar e visitar não é encostar na relíquia.
 */
export const FREE_MIN_DISTANCE = 1.8

/** Cores do prop nas peças de sempre (`bundle` sementes/feno). */
export const FREE_COLORS = {
  sementes: "#9a7b4f",
  feno: "#b39b5e",
} as const

const FREE_ROTATION: readonly FreeRole[] = [
  "plantar", "cuidar_curral", "visitar_arca",
]

export function freeRoleForIndex(index: number): FreeRole {
  const i = Math.abs(Math.round(index)) % FREE_ROTATION.length
  return FREE_ROTATION[i]
}

/**
 * Modo livre declarado: flag explícita da cena ou beat 19.
 * Beat declarado diferente de 19 vence a flag — rotina do
 * pós-história não vaza para dentro da campanha.
 */
export function freeModeDeclared(input: FreeInput): boolean {
  if (input.beat != null && Number.isFinite(input.beat))
    return Math.round(input.beat) === 19
  return input.freeMode === true
}

export interface FreeInput {
  /**
   * Papel declarado pela cena; vence a derivação, "nenhum"
   * desliga. "auto" pede o rodízio. Só vale com modo livre
   * declarado (`freeMode` ou beat 19).
   */
  role?: FreeRole | "auto" | null
  /** Beat narrativo declarado; modo livre é o 19. */
  beat?: number | null
  /** Cena declara estado pós-história sem passar beat. */
  freeMode?: boolean | null
  /** Índice da pessoa no elenco (rodízio de papéis e lado). */
  index?: number
  /**
   * A pessoa está livre para a rotina (fase ociosa). Trabalhando/
   * transportando, a derivação não puxa ninguém; papel explícito
   * continua valendo (com modo livre declarado).
   */
  idle?: boolean
  /**
   * Distância ao foco (m), se a cena souber: canteiro, rebanho
   * ou casco. Longe vira atenção quieta; perto demais recua.
   * Ausente = faixa plena declarada pela cena.
   */
  focusDistance?: number | null
}

/**
 * Papel resolvido: explícito vence; depois rodízio para quem
 * está ocioso. Sem modo livre declarado: nenhum, sempre.
 */
export function resolveFreeRole(input: FreeInput): FreeRole {
  if (!freeModeDeclared(input)) return "nenhum"
  if (input.role === "nenhum") return "nenhum"
  if (input.role && input.role !== "auto") return input.role
  if (input.role === "auto") return freeRoleForIndex(input.index ?? 0)
  if (input.idle !== false) return freeRoleForIndex(input.index ?? 0)
  return "nenhum"
}

/**
 * Peso-alvo da rotina: papel resolvido × faixa de distância.
 * Sem objetivo: o peso não acumula nada, só assenta a presença.
 */
export function freeTargetWeight(input: FreeInput): number {
  const role = resolveFreeRole(input)
  if (role === "nenhum") return 0
  let band = 1
  const d = input.focusDistance
  if (d != null && Number.isFinite(d)) {
    if (d > 22) band = .35
    else if (d > 12) band = .35 + .65 * (22 - d) / 10
    else if (d < FREE_MIN_DISTANCE)
      band = .5 + .5 * Math.max(0, d) / FREE_MIN_DISTANCE
  }
  return band
}

/**
 * Recuo por proximidade 0..1: 0 na faixa normal, 1 encostado.
 * É o corpo que dá espaço, nunca a mão que alcança.
 */
export function freeRetreat(input: FreeInput): number {
  if (resolveFreeRole(input) === "nenhum") return 0
  const d = input.focusDistance
  if (d == null || !Number.isFinite(d) || d >= FREE_MIN_DISTANCE)
    return 0
  return Math.min(1, Math.max(0, 1 - Math.max(0, d) / FREE_MIN_DISTANCE))
}

export interface FreeAnim {
  /** Peso suavizado da rotina, 0..1. */
  weight: number
  /** Recuo suavizado por proximidade, 0..1. */
  retreat: number
  /** Papel atual (mantido durante o fade de saída). */
  role: FreeRole
  /** Relógio próprio, dessincronizado por seed. */
  time: number
}

export function createFreeAnim(seed = 0): FreeAnim {
  return {
    weight: 0, retreat: 0, role: "nenhum",
    time: (seed * 2.399963) % 10,
  }
}

/**
 * Avança a rotina. `moving` desfaz o peso (andar sai do
 * canteiro/curral/pé do casco); dt 0 (pausa) congela. Assenta
 * devagar: modo livre não tem pressa nem prazo.
 */
export function stepFree(
  state: FreeAnim, input: FreeInput, dt: number,
  moving = false,
): FreeAnim {
  if (dt <= 0) return state
  state.time += dt
  const role = resolveFreeRole(input)
  if (role !== "nenhum") state.role = role
  const target = moving ? 0 : freeTargetWeight(input)
  state.weight = dampSnap(state.weight, target, 1.6, dt)
  const retreatTarget = moving ? 0 : freeRetreat(input) * (target > 0 ? 1 : 0)
  state.retreat = dampSnap(state.retreat, retreatTarget, 3.0, dt)
  if (state.weight === 0 && role === "nenhum") state.role = "nenhum"
  return state
}

export interface FreePoseOut {
  weight: number
  role: FreeRole
  /** Recuo 0..1 já suavizado (leitura p/ o componente). */
  retreat: number
  /** Olhar sustentado no foco 0..1 (componente gira a cabeça). */
  gaze: number
  headPitch: number
  torsoPitch: number
  breathBob: number
  /** Alvos de pulso/cotovelo (unidades de h, origem no chão, +z frente). */
  leftHandX: number; leftHandY: number; leftHandZ: number
  rightHandX: number; rightHandY: number; rightHandZ: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  curlLeft: number
  curlRight: number
  /** Passo lateral contido (sinal = lado, dado por `side`). */
  stepAside: number
  /** Recuo por proximidade (unidades de h). */
  stepBack: number
  /** Ferramenta some: mãos na rotina (0 = some, 1 = fica). */
  toolFade: number
  /** Prop no `bundle` de sempre: sementes, feno ou nenhum. */
  prop: "nenhum" | "sementes" | "feno"
  /** Caixa do prop (unidades de h, origem no chão); escala 0 some. */
  propX: number; propY: number; propZ: number
  propScaleX: number; propScaleY: number; propScaleZ: number
}

export function createFreePoseOut(): FreePoseOut {
  return {
    weight: 0, role: "nenhum", retreat: 0, gaze: 0,
    headPitch: 0, torsoPitch: 0, breathBob: 0,
    leftHandX: 0, leftHandY: 0, leftHandZ: 0,
    rightHandX: 0, rightHandY: 0, rightHandZ: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    curlLeft: 0, curlRight: 0,
    stepAside: 0, stepBack: 0, toolFade: 1,
    prop: "nenhum",
    propX: 0, propY: 0, propZ: 0,
    propScaleX: 0, propScaleY: 0, propScaleZ: 0,
  }
}


/**
 * Ciclo lento da rotina (período ~9 s): gesto, sustento quieto
 * e repouso — a maior parte do tempo é presença parada, sem
 * ritmo de produção nem pressa de objetivo.
 * 0 = repouso, 1 = gesto sustentado.
 */
export const freeCycle = (time: number) => gestureCycle(time, 9, .14, .44, .60)

/**
 * Pose escrita em `out` (zero alocação). `side` é o lado da
 * pessoa (+1/-1, do índice). Escalares já vêm pelo peso; alvos
 * de mão/cotovelo são absolutos e o componente mistura (lerp)
 * pelo peso. Peso 0 = neutro exato, prop some. Nenhuma mão
 * passa de FREE_BOUNDS.handZ à frente nem de handY acima:
 * semear não é colher, cuidar não é encurralar, visitar não
 * é tocar no casco.
 */
export function writeFreePose(
  state: FreeAnim, out: FreePoseOut, side = 1,
): FreePoseOut {
  const w = clamp01(state.weight)
  const retreat = clamp01(state.retreat)
  const t = state.time
  const s = side < 0 ? -1 : 1
  out.weight = w
  out.role = state.role
  out.retreat = retreat
  out.toolFade = 1 - w
  out.prop = "nenhum"
  out.propScaleX = 0; out.propScaleY = 0; out.propScaleZ = 0
  if (w === 0 || state.role === "nenhum") {
    out.gaze = 0; out.headPitch = 0; out.torsoPitch = 0
    out.breathBob = 0; out.curlLeft = 0; out.curlRight = 0
    out.stepAside = 0; out.stepBack = 0; out.toolFade = 1
    return out
  }
  const gesture = freeCycle(t)
  out.gaze = w
  // Respiração lenta de quem não tem prazo.
  out.breathBob = Math.sin(t * .7) * .004 * w
  // Recuo encolhe o gesto: perto demais, mãos descem e o corpo sai.
  const reach = 1 - retreat * .55
  out.stepBack = retreat * FREE_BOUNDS.stepBack[1] * w
  out.stepAside = 0

  switch (state.role) {
    case "plantar": {
      // Esquerda segura o cesto de sementes na cintura; direita
      // pega e espalha baixo sobre o sulco, dedos abrindo ao
      // soltar. Inclinação de trabalho leve, sem ritmo de meta.
      const sow = gesture * reach
      const scatter = Math.sin(t * 1.3) * .06 * gesture
      out.headPitch = (.30 + .05 * gesture) * w
      out.torsoPitch = (.24 + .05 * gesture) * w
      out.leftHandX = .20; out.leftHandY = .88; out.leftHandZ = .28
      out.leftElbowX = .42; out.leftElbowY = .98; out.leftElbowZ = .08
      out.rightHandX = lerp(-.06, -.20 + scatter, sow)
      out.rightHandY = lerp(.92, .66, sow)
      out.rightHandZ = lerp(.30, .48, sow) * reach
      out.rightElbowX = lerp(-.36, -.40, sow)
      out.rightElbowY = lerp(.98, .92, sow)
      out.rightElbowZ = lerp(.10, .20, sow) * reach
      out.curlLeft = .55 * w
      // Fecha ao pegar, abre ao espalhar: semear é soltar.
      out.curlRight = lerp(.60, .12, sow) * w
      out.prop = "sementes"
      out.propX = .20; out.propY = .94; out.propZ = .30
      out.propScaleX = .30 * w; out.propScaleY = .18 * w
      out.propScaleZ = .24 * w
      out.stepAside = s * .06 * w
      return out
    }
    case "cuidar_curral": {
      // Feno com as duas mãos, baixo e alternando devagar ao
      // assentar na manjedoura/cerca; olhar no rebanho, sem
      // gesto de ordenha, laço ou condução forçada.
      const place = .5 + .5 * Math.sin(t * .9)
      const dip = Math.sin(t * .9) * .015
      out.headPitch = (.22 + .04 * gesture) * w
      out.torsoPitch = .16 * w
      out.leftHandX = .18
      out.leftHandY = lerp(.84, .74, place) + dip
      out.leftHandZ = lerp(.34, .44, place) * reach
      out.leftElbowX = .42; out.leftElbowY = .98; out.leftElbowZ = .10
      out.rightHandX = -.18
      out.rightHandY = lerp(.74, .84, place) + dip
      out.rightHandZ = lerp(.44, .34, place) * reach
      out.rightElbowX = -.42; out.rightElbowY = .98; out.rightElbowZ = .10
      out.curlLeft = .50 * w
      out.curlRight = .50 * w
      out.prop = "feno"
      out.propX = 0; out.propY = .80 + dip; out.propZ = .40 * reach
      out.propScaleX = .42 * w; out.propScaleY = .16 * w
      out.propScaleZ = .24 * w
      out.stepAside = s * .05 * w
      return out
    }
    default: {
      // Visita à arca: cabeça erguida olhando o casco, mãos
      // juntas baixas e vazias, presença quieta de memória —
      // sem reverência de altar, sem tocar, sem levar nada.
      out.headPitch = (-.12 + .03 * gesture) * w
      out.torsoPitch = .02 * w
      out.leftHandX = .07; out.leftHandY = .84; out.leftHandZ = .18 * reach
      out.leftElbowX = .38; out.leftElbowY = 1.00; out.leftElbowZ = .05
      out.rightHandX = -.07; out.rightHandY = .84
      out.rightHandZ = .18 * reach
      out.rightElbowX = -.38; out.rightElbowY = 1.00; out.rightElbowZ = .05
      out.curlLeft = .16 * w
      out.curlRight = .16 * w
      out.stepAside = s * FREE_BOUNDS.stepAside[1] * .5 * w
      return out
    }
  }
}
