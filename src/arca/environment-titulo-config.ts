import { gauss, wrapHour } from "./environment-math"
import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import {
  clamp01,
  darknessAt,
  twilightAt,
  type EnvironmentQuality,
} from "./environment-config"

/**
 * Título: vale ao amanhecer do chamado (rodada 18) — contrato puro
 * sem Three.js.
 *
 * Duas peças para a tela de título sentar sobre a cena viva:
 *
 * 1. **Câmera proposta** (`titleCameraAt`): dolly lento e contínuo
 *    ao sudoeste do canteiro, enquadrando o casco em diagonal com a
 *    aldeia em primeiro plano e o rio fechando à direita. O caminho
 *    é periódico (senos/cossenos sobre um ciclo de 64 s), então o
 *    loop não tem emenda nem salto; a velocidade é limitada por
 *    construção e travada por teste. `motionScale = 0` congela no
 *    enquadramento central exato (reduzir movimento sem perder o
 *    título). Quem liga/desliga e faz o fade é a integração/UI —
 *    aqui só mora a pose proposta, nenhum estado de jogo.
 * 2. **Vale do amanhecer** (`titleDawnState` + layout): o beat 2 é
 *    o canteiro ainda vazio com "a medida da obra marcada no chão"
 *    (NARRATIVA, Ato I) — a camada desenha essa medida como estacas
 *    e corda dos 300 côvados (135 m no côvado adotado de 0,45 m;
 *    faixa de interpretação 135–156 m) no pátio sul, névoa baixa
 *    sobre o rio e o
 *    vale, e poeira dourada suspensa na primeira luz. É apresentação
 *    de título (E): não afirma que a corda ficou lá durante a obra
 *    nem duplica personagens/animais de outras frentes.
 *
 * Padrão neutro travado: `intensity = 0` (o padrão do componente)
 * devolve forças 0, orçamento 0 e a câmera nem é tocada — plugar
 * sem passar a prop não muda a cena das rodadas 1–17.
 */

export interface TitleOptions {
  /** Intensidade/fade da camada 0–1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Hora do dia 0–24. Padrão 6,25h: amanhecer do chamado. */
  hour?: number
  /** Chuva 0–1: céu fechado apaga a primeira luz e afina a névoa. */
  rainIntensity?: number
  /**
   * Escala do movimento da câmera 0–1. Padrão 1; 0 = enquadramento
   * central fixo (reduzir movimento), sem mudar o resto da camada.
   */
  motionScale?: number
}

export interface TitleDawnState {
  /** Intensidade efetiva 0–1. */
  intensity: number
  hour: number
  /** Névoa baixa do vale/rio 0–1 (pico ~6h15, some com o sol alto). */
  mist: number
  /** Poeira dourada na primeira luz 0–1 (pico ~6h35). */
  goldenDust: number
  /** Brilho do horizonte atrás do casco 0–1 (pico ~6h10). */
  horizonGlow: number
  /**
   * Medida marcada no chão 0–1: segue a intensidade, não a hora —
   * é o sinal do chamado no título, visível enquanto a camada está.
   */
  measureLine: number
  mistColor: string
  dustColor: string
  glowColor: string
  cordColor: string
}

/** Hora padrão do título: amanhecer, sol encostando no horizonte. */
export const TITLE_DAWN_HOUR = 6.25
/** Duração do ciclo da câmera, em segundos. Loop sem emenda. */
export const TITLE_CAMERA_CYCLE_SECONDS = 64
/** Comprimento da medida marcada: os 300 côvados do casco — 135 m no
 * côvado adotado de 0,45 m (faixa de interpretação 135–156 m conforme
 * o côvado comum/longo, BASE-BIBLICA §2.3). A geometria usa o adotado. */
export const TITLE_MEASURE_LENGTH = 135

/**
 * Estado puro do amanhecer do título. Intensidade 0 é identidade:
 * forças 0 em qualquer hora/chuva.
 *
 * - Névoa pede crepúsculo com ar frio: pico às 6h15, ainda presente
 *   na primeira luz e dissipada com o sol alto; chuva afina (o ar
 *   já está saturado e cinza, névoa dourada não lê).
 * - Poeira dourada pede raio rasante: pico às 6h35, chuva apaga.
 * - A medida no chão não depende da hora: é o beat, não o clima.
 */
export function titleDawnState(options: TitleOptions = {}): TitleDawnState {
  const intensity = clamp01(options.intensity ?? 0)
  const hour = wrapHour(options.hour ?? TITLE_DAWN_HOUR, TITLE_DAWN_HOUR)
  const rain = clamp01(options.rainIntensity ?? 0)
  const colors = {
    mistColor: "#d8dee6",
    dustColor: "#f2c078",
    glowColor: "#f6b26b",
    cordColor: "#c9b18a",
  }
  if (intensity === 0) {
    return {
      intensity: 0,
      hour,
      mist: 0,
      goldenDust: 0,
      horizonGlow: 0,
      measureLine: 0,
      ...colors,
    }
  }

  const twilight = twilightAt(hour)
  const darkness = darknessAt(hour)
  // Névoa: gaussiana do amanhecer reforçada pelo crepúsculo real da
  // cena, cortada quando a noite fecha (sem luz, névoa não lê).
  const mist =
    intensity *
    gauss(hour, 6.25, 1.15) *
    clamp01(0.45 + twilight * 0.55) *
    (1 - darkness * 0.55) *
    (1 - rain * 0.55)
  const goldenDust =
    intensity * gauss(hour, 6.6, 1.35) * (1 - rain * 0.9) * (1 - darkness * 0.8)
  const horizonGlow =
    intensity * gauss(hour, 6.15, 0.95) * (1 - rain * 0.8)

  return {
    intensity,
    hour,
    mist: clamp01(mist),
    goldenDust: clamp01(goldenDust),
    horizonGlow: clamp01(horizonGlow),
    measureLine: intensity,
    ...colors,
  }
}

/* ------------------------------------------------------------------ */
/* Câmera proposta do título                                           */
/* ------------------------------------------------------------------ */

export interface TitleCameraPose {
  position: [number, number, number]
  target: [number, number, number]
  fov: number
  /** Fase do ciclo 0–1 (0 e 1 são a mesma pose: loop sem emenda). */
  phase: number
}

/**
 * Enquadramento central (motionScale 0): sudoeste elevado, casco em
 * diagonal, aldeia em primeiro plano ao sul, rio à direita (leste).
 * Raio ~178 m para o casco (300 côvados; 135 m no côvado adotado)
 * caber com respiro no fov 40.
 */
const CAMERA_CENTER = {
  azimuth: 0.65, // rad a oeste do sul: x negativo, z positivo
  radius: 178,
  height: 27,
  target: [0, 6.5, 4] as [number, number, number],
  fov: 40,
}

/** Amplitudes do movimento, todas periódicas no ciclo. */
const CAMERA_SWEEP = {
  azimuth: 0.16, // ±9° de arco
  radius: 14, // dolly de aproximação/afastamento
  height: 6,
  targetX: 18, // olhar passeia ao longo do casco
  targetY: 1.5,
  fov: 2,
}

/**
 * Pose da câmera proposta num instante (segundos, qualquer valor —
 * o ciclo envolve). Periódica por construção: pose(t) = pose(t+64)
 * exatamente, sem emenda. `motionScale` escala as amplitudes em
 * torno do enquadramento central; 0 devolve o centro exato em
 * qualquer instante.
 */
export function titleCameraAt(
  timeSeconds: number,
  options: Pick<TitleOptions, "motionScale"> = {},
): TitleCameraPose {
  const motion = clamp01(options.motionScale ?? 1)
  const t = Number.isFinite(timeSeconds) ? timeSeconds : 0
  const phase =
    ((t % TITLE_CAMERA_CYCLE_SECONDS) + TITLE_CAMERA_CYCLE_SECONDS) %
    TITLE_CAMERA_CYCLE_SECONDS /
    TITLE_CAMERA_CYCLE_SECONDS
  const angle = phase * Math.PI * 2

  const azimuth =
    CAMERA_CENTER.azimuth + Math.sin(angle) * CAMERA_SWEEP.azimuth * motion
  const radius =
    CAMERA_CENTER.radius + Math.cos(angle) * CAMERA_SWEEP.radius * motion
  const height =
    CAMERA_CENTER.height +
    Math.sin(angle + 1.1) * CAMERA_SWEEP.height * motion
  const position: [number, number, number] = [
    -Math.sin(azimuth) * radius,
    height,
    Math.cos(azimuth) * radius,
  ]
  const target: [number, number, number] = [
    CAMERA_CENTER.target[0] +
      Math.sin(angle - 0.6) * CAMERA_SWEEP.targetX * motion,
    CAMERA_CENTER.target[1] +
      Math.cos(angle) * CAMERA_SWEEP.targetY * motion,
    CAMERA_CENTER.target[2],
  ]
  const fov =
    CAMERA_CENTER.fov + Math.cos(angle + 0.4) * CAMERA_SWEEP.fov * motion
  return { position, target, fov, phase }
}

/* ------------------------------------------------------------------ */
/* Layout determinístico: névoa, poeira e a medida no chão             */
/* ------------------------------------------------------------------ */

export interface MistBand {
  /** Centro da faixa de névoa. */
  center: [number, number, number]
  /** Comprimento × largura da faixa, em metros. */
  size: [number, number]
  /** Rotação no plano do chão (rad). */
  rotation: number
  alpha: number
  seed: number
}

export interface DustMote {
  position: [number, number, number]
  size: number
  alpha: number
  seed: number
}

export type MeasureKind = "estaca" | "corda"

export interface MeasurePiece {
  kind: MeasureKind
  /** Centro da peça (estaca: base no chão; corda: meio do vão). */
  center: [number, number, number]
  /** Estaca: altura. Corda: comprimento do vão. */
  length: number
  alpha: number
  seed: number
}

export interface TitleLayout {
  mist: MistBand[]
  dust: DustMote[]
  measure: MeasurePiece[]
}

const GROUND_Y = -0.3 // mesma cota do pátio/aldeia do canteiro vivo
/** Linha da medida no pátio sul, livre da rampa (x ≈ -55, z > 11). */
export const TITLE_MEASURE_Z = 30
/** Estacas a cada 15 m: 10 estacas, 9 vãos de corda, 135 m no total
 * (300 côvados no côvado adotado de 0,45 m; faixa 135–156 m). */
export const TITLE_MEASURE_STAKES = 10

export const TITLE_COUNTS: Record<
  EnvironmentQuality,
  { mist: number; dust: number }
> = {
  baixa: { mist: 18, dust: 120 },
  media: { mist: 28, dust: 220 },
  alta: { mist: 40, dust: 360 },
}

/** Triângulos por instância: um quad para cada camada. */
export const TITLE_TRIS = {
  mist: 2,
  dust: 2,
  measure: 2,
} as const

/**
 * Layout determinístico por seed.
 *
 * - Névoa: ~60% das faixas sobre o corredor do rio (x 120–180,
 *   onde a água fria da noite condensa primeiro) e o resto baixo
 *   sobre o vale sul/aldeia, sempre acima do chão e abaixo das
 *   copas — faixa, não parede.
 * - Poeira: suspensa no pátio sul e sobre a aldeia, onde o raio
 *   rasante do amanhecer a acende; nada dentro do casco.
 * - Medida: estacas e corda em linha reta de 135 m (300 côvados no
 *   côvado adotado de 0,45 m; faixa 135–156 m) paralela ao
 *   casco no pátio sul — a medida do chamado antes da primeira
 *   madeira, sem fingir o retângulo completo do berço.
 */
export function buildTitleLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): TitleLayout {
  const counts = TITLE_COUNTS[quality]
  const rng = makeRng(seed ^ 0x74697475) // "titu"

  const mist: MistBand[] = []
  for (let i = 0; i < counts.mist; i++) {
    const overRiver = rng() < 0.6
    mist.push({
      center: overRiver
        ? [122 + rng() * 58, 0.4 + rng() * 2.2, -150 + rng() * 300]
        : [-150 + rng() * 240, 0.3 + rng() * 1.8, 55 + rng() * 85],
      size: [34 + rng() * 46, 9 + rng() * 13],
      rotation: (rng() - 0.5) * 0.7 + (overRiver ? Math.PI / 2 : 0),
      alpha: 0.1 + rng() * 0.16,
      seed: rng(),
    })
  }

  const dust: DustMote[] = []
  for (let i = 0; i < counts.dust; i++) {
    dust.push({
      position: [-95 + rng() * 190, 0.4 + rng() * 6.5, 18 + rng() * 85],
      size: 0.14 + rng() * 0.3,
      alpha: 0.35 + rng() * 0.65,
      seed: rng(),
    })
  }

  const measure: MeasurePiece[] = []
  const half = TITLE_MEASURE_LENGTH / 2
  const span = TITLE_MEASURE_LENGTH / (TITLE_MEASURE_STAKES - 1)
  for (let i = 0; i < TITLE_MEASURE_STAKES; i++) {
    const x = -half + i * span
    measure.push({
      kind: "estaca",
      center: [x, GROUND_Y, TITLE_MEASURE_Z],
      length: 0.85 + rng() * 0.2,
      alpha: 0.9,
      seed: rng(),
    })
    if (i < TITLE_MEASURE_STAKES - 1) {
      measure.push({
        kind: "corda",
        center: [x + span / 2, GROUND_Y + 0.62, TITLE_MEASURE_Z],
        length: span,
        alpha: 0.85,
        seed: rng(),
      })
    }
  }

  return { mist, dust, measure }
}

/**
 * Orçamento medido por construção: 1 draw call instanciado por
 * camada ativa (névoa, poeira, medida), 0 no shadow pass; a câmera
 * proposta não desenha nada. Intensidade 0 devolve 0 em qualquer
 * hora — nada é desenhado e a câmera não é tocada.
 */
export function environmentTitleBudget(
  quality: EnvironmentQuality,
  options: TitleOptions = {},
): {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  mist: number
  dust: number
  measure: number
  state: TitleDawnState
} {
  const state = titleDawnState(options)
  const layout = buildTitleLayout(quality)
  const mist = state.mist > 0.01 ? layout.mist.length : 0
  const dust = state.goldenDust > 0.01 ? layout.dust.length : 0
  const measure = state.measureLine > 0.01 ? layout.measure.length : 0
  return {
    drawCalls: (mist > 0 ? 1 : 0) + (dust > 0 ? 1 : 0) + (measure > 0 ? 1 : 0),
    shadowDrawCalls: 0,
    triangles:
      mist * TITLE_TRIS.mist +
      dust * TITLE_TRIS.dust +
      measure * TITLE_TRIS.measure,
    mist,
    dust,
    measure,
    state,
  }
}
