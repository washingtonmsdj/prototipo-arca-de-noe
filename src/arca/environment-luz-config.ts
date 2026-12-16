import { gauss, wrapHour } from "./environment-math"
import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import {
  clamp01,
  darknessAt,
  effectiveWind,
  sunPositionAt,
  twilightAt,
  type EnvironmentQuality,
} from "./environment-config"

/**
 * Luz do vale (rodada 14) — sombras de nuvem viajando e luz
 * volumétrica simples do amanhecer, contrato puro sem Three.js.
 *
 * Duas leituras do mesmo céu sobre o canteiro:
 *
 * 1. **Sombras de nuvem**: manchas macias e escuras derivando pelo
 *    piso do vale com o vento, mesmo sem chuva — é o céu parcialmente
 *    nublado de um dia comum de obra, não presságio de tempestade
 *    (chuva cheia achata o contraste: céu fechado não projeta mancha).
 *    São decalques no piso do vale/canteiro, como poças, lama e
 *    trilhas das rodadas anteriores; não escurecem casco nem
 *    personagens (isso seria sombra de verdade, fora do orçamento).
 * 2. **Feixes do amanhecer + neblina baixa**: o sol baixo atravessa a
 *    umidade da manhã sobre o pátio em feixes aditivos orientados pela
 *    direção real do sol da cena (`sunPositionAt`), com bancos de
 *    neblina rasa derivando devagar. É a manhã de trabalho começando
 *    (camada I/E de apresentação; o texto não descreve o amanhecer da
 *    obra). Só amanhecer: o entardecer já tem o brilho de horizonte da
 *    rodada 9 e não ganha feixe aqui.
 *
 * Padrão neutro travado: `intensity = 0` (o padrão do componente)
 * devolve forças 0 e orçamento 0 em qualquer hora/chuva — plugar sem
 * passar a prop não muda a cena das rodadas 1–13. Quem decide hora,
 * chuva e vento continua sendo gameplay/integração.
 */

export interface ValleyLightOptions {
  /** Intensidade da camada 0–1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Hora do dia 0–24. Padrão 10h, como o ambiente. */
  hour?: number
  /** Chuva 0–1: céu fechado apaga mancha e feixe. */
  rainIntensity?: number
  /**
   * Vento explícito 0–1. Sem prop, nasce da chuva (effectiveWind) com
   * uma brisa mínima para a sombra viajar mesmo em dia limpo; com 0
   * explícito, a deriva quase para, respeitando a calmaria pedida.
   */
  windIntensity?: number
}

export interface ValleyLightState {
  /** Intensidade efetiva 0–1. */
  intensity: number
  hour: number
  /** Força das sombras de nuvem 0–1 (0 à noite e no céu fechado). */
  cloudShadow: number
  /** Força dos feixes do amanhecer 0–1 (pico ~6h50). */
  dawnShafts: number
  /** Força da neblina baixa do amanhecer 0–1 (pico ~6h10). */
  dawnMist: number
  /** Velocidade de deriva das manchas, em m/s. */
  driftSpeed: number
  /** Direção da deriva no plano do chão, unitária [x, z]. */
  driftDirection: [number, number]
  /** Direção da luz do sol (do sol para a cena), unitária. */
  sunDirection: [number, number, number]
  /** Cor quente dos feixes/neblina do amanhecer. */
  dawnColor: string
  /** Cor fria da mancha de sombra de nuvem. */
  shadowColor: string
}

/** Direção predominante da deriva: de oeste para leste, leve viés sul. */
const DRIFT_DIRECTION: [number, number] = (() => {
  const length = Math.hypot(1, 0.35)
  return [1 / length, 0.35 / length]
})()

/**
 * Estado puro da luz do vale. Intensidade 0 é identidade: forças 0
 * mesmo com hora/chuva/vento ligados nas camadas anteriores.
 *
 * - Sombra de nuvem pede dia: nasce com a luz, é mais legível do
 *   meio da manhã ao meio da tarde, some na noite e perde contraste
 *   conforme a chuva fecha o céu (em chuva cheia restam ~18%).
 * - Feixe pede sol baixo da manhã: gaussiana com pico às 6h50,
 *   zero prático depois das 9h e antes das 5h; chuva apaga.
 * - Neblina rasa antecede o feixe (pico 6h10) e se dissipa com o
 *   sol subindo; chuva leve a alimenta um pouco, chuva cheia apaga.
 */
export function valleyLightState(options: ValleyLightOptions = {}): ValleyLightState {
  const intensity = clamp01(options.intensity ?? 0)
  const hour = wrapHour(options.hour ?? 10)
  const rain = clamp01(options.rainIntensity ?? 0)
  const [sunX, sunY, sunZ] = sunPositionAt(hour)
  const sunLength = Math.hypot(sunX, sunY, sunZ) || 1
  const sunDirection: [number, number, number] = [
    -sunX / sunLength,
    -sunY / sunLength,
    -sunZ / sunLength,
  ]
  const explicitWind = options.windIntensity !== undefined
  const wind = effectiveWind(rain, options.windIntensity)
  const driftSpeed = explicitWind ? 0.4 + wind * 7.6 : 1.6 + wind * 6.4

  if (intensity === 0) {
    return {
      intensity: 0,
      hour,
      cloudShadow: 0,
      dawnShafts: 0,
      dawnMist: 0,
      driftSpeed,
      driftDirection: DRIFT_DIRECTION,
      sunDirection,
      dawnColor: "#ffd9a3",
      shadowColor: "#2e3a33",
    }
  }

  const daylight = 1 - darknessAt(hour)
  const twilight = twilightAt(hour)
  // Sol muito baixo alonga e enfraquece a mancha; o meio do dia lê melhor.
  const cloudShadow =
    intensity * daylight * (1 - twilight * 0.55) * (1 - rain * 0.82)
  const dawnShafts = intensity * gauss(hour, 6.85, 0.85) * (1 - rain * 0.9)
  const dawnMist =
    intensity *
    gauss(hour, 6.15, 1.05) *
    (1 + Math.min(rain, 0.4) * 0.35) *
    (1 - Math.max(0, rain - 0.4) * 1.4)

  return {
    intensity,
    hour,
    cloudShadow: clamp01(cloudShadow),
    dawnShafts: clamp01(dawnShafts),
    dawnMist: clamp01(dawnMist),
    driftSpeed,
    driftDirection: DRIFT_DIRECTION,
    sunDirection,
    dawnColor: "#ffd9a3",
    shadowColor: "#2e3a33",
  }
}

/* ------------------------------------------------------------------ */
/* Layout determinístico: manchas, feixes e bancos de neblina          */
/* ------------------------------------------------------------------ */

export const VALLEY_LIGHT_COUNTS: Record<
  EnvironmentQuality,
  { cloudShadows: number; dawnShafts: number; mistBanks: number }
> = {
  baixa: { cloudShadows: 14, dawnShafts: 10, mistBanks: 12 },
  media: { cloudShadows: 22, dawnShafts: 16, mistBanks: 18 },
  alta: { cloudShadows: 32, dawnShafts: 24, mistBanks: 26 },
}

/** Triângulos por instância: um quad para cada camada. */
export const VALLEY_LIGHT_TRIS = {
  cloudShadow: 2,
  dawnShaft: 2,
  mistBank: 2,
} as const

/**
 * Domínio da deriva das manchas, em metros: maior que o terreno do
 * GLB (±210 × ±161) para a mancha nascer e morrer fora do piso
 * jogável, com wrap no shader (mesma conta de cloudShadowCenterAt).
 */
export const CLOUD_SHADOW_DOMAIN = {
  minX: -300,
  maxX: 300,
  minZ: -230,
  maxZ: 230,
  /** Cota do decalque: acima do pátio (-0,3) e das trilhas (-0,23). */
  y: -0.12,
} as const

export interface CloudShadowPatch {
  /** Centro-base no domínio; a deriva e o wrap são por tempo. */
  center: [number, number]
  /** [raio x, raio z] da elipse macia, em metros. */
  radius: [number, number]
  /** Alfa máximo da mancha antes da força do estado. */
  alpha: number
  /** Fator de velocidade próprio (mancha alta viaja mais rápido). */
  speedFactor: number
  seed: number
}

export interface DawnShaft {
  /** Âncora do feixe sobre o canteiro; o eixo segue o sol. */
  anchor: [number, number, number]
  /** Comprimento ao longo da direção da luz, em metros. */
  length: number
  /** Largura do feixe, em metros. */
  width: number
  alpha: number
  seed: number
}

export interface MistBank {
  center: [number, number, number]
  radius: [number, number]
  alpha: number
  seed: number
}

export interface ValleyLightLayout {
  cloudShadows: CloudShadowPatch[]
  dawnShafts: DawnShaft[]
  mistBanks: MistBank[]
}

/**
 * Layout determinístico por seed. Manchas cobrem o domínio inteiro
 * (a sombra viaja por cima de arca, pátio, aldeia e mata baixa);
 * feixes ancoram sobre o canteiro e o costado sul, onde a manhã de
 * trabalho acontece; neblina rasa fica sobre pátio, rio e baixadas,
 * nunca dentro do casco.
 */
export function buildValleyLightLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): ValleyLightLayout {
  const counts = VALLEY_LIGHT_COUNTS[quality]
  const d = CLOUD_SHADOW_DOMAIN

  const cloudRng = makeRng(seed ^ 0x736f6d62) // "somb"
  const cloudShadows: CloudShadowPatch[] = Array.from(
    { length: counts.cloudShadows },
    () => ({
      center: [
        d.minX + cloudRng() * (d.maxX - d.minX),
        d.minZ + cloudRng() * (d.maxZ - d.minZ),
      ],
      radius: [34 + cloudRng() * 58, 24 + cloudRng() * 42],
      alpha: 0.13 + cloudRng() * 0.12,
      speedFactor: 0.75 + cloudRng() * 0.6,
      seed: cloudRng(),
    }),
  )

  const shaftRng = makeRng(seed ^ 0x66656978) // "feix"
  const dawnShafts: DawnShaft[] = Array.from(
    { length: counts.dawnShafts },
    () => ({
      anchor: [
        -125 + shaftRng() * 215, // -125…90, canteiro e costado
        5 + shaftRng() * 13,
        -28 + shaftRng() * 118, // -28…90, pátio sul e aldeia
      ],
      length: 55 + shaftRng() * 60,
      width: 2.6 + shaftRng() * 5.2,
      alpha: 0.1 + shaftRng() * 0.14,
      seed: shaftRng(),
    }),
  )

  const mistRng = makeRng(seed ^ 0x6e65626c) // "nebl"
  const mistBanks: MistBank[] = []
  let guard = counts.mistBanks * 40
  while (mistBanks.length < counts.mistBanks && guard-- > 0) {
    const nearRiver = mistRng() < 0.35
    const x = nearRiver ? 105 + mistRng() * 70 : -140 + mistRng() * 240
    const z = -55 + mistRng() * 165
    // Nunca dentro do casco: neblina é do vale, não do interior.
    if (Math.abs(x) < 72 && Math.abs(z) < 16) continue
    mistBanks.push({
      center: [x, 0.6 + mistRng() * 1.8, z],
      radius: [18 + mistRng() * 30, 12 + mistRng() * 22],
      alpha: 0.05 + mistRng() * 0.07,
      seed: mistRng(),
    })
  }

  return { cloudShadows, dawnShafts, mistBanks }
}

const wrapInto = (value: number, min: number, max: number) => {
  const span = max - min
  return min + ((((value - min) % span) + span) % span)
}

/**
 * Centro da mancha num instante, com a mesma deriva + wrap do
 * vertex shader: viaja na direção do vento e reentra pelo lado
 * oposto do domínio, sem nunca sair dele.
 */
export function cloudShadowCenterAt(
  patch: CloudShadowPatch,
  state: ValleyLightState,
  timeSeconds: number,
): [number, number] {
  const distance = state.driftSpeed * patch.speedFactor * Math.max(0, timeSeconds)
  const d = CLOUD_SHADOW_DOMAIN
  return [
    wrapInto(patch.center[0] + state.driftDirection[0] * distance, d.minX, d.maxX),
    wrapInto(patch.center[1] + state.driftDirection[1] * distance, d.minZ, d.maxZ),
  ]
}

/**
 * Orçamento medido por construção: 1 draw call instanciado por
 * camada ativa (manchas, feixes, neblina), 0 no shadow pass.
 * Intensidade 0 — ou hora em que nenhuma força acende — devolve 0:
 * nada é desenhado e a cena é a das rodadas 1–13.
 */
export function environmentValleyLightBudget(
  quality: EnvironmentQuality,
  options: ValleyLightOptions = {},
): {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  cloudShadows: number
  dawnShafts: number
  mistBanks: number
  state: ValleyLightState
} {
  const state = valleyLightState(options)
  const counts = VALLEY_LIGHT_COUNTS[quality]
  const cloudShadows = state.cloudShadow > 0.01 ? counts.cloudShadows : 0
  const dawnShafts = state.dawnShafts > 0.01 ? counts.dawnShafts : 0
  const mistBanks = state.dawnMist > 0.01 ? counts.mistBanks : 0
  return {
    drawCalls:
      (cloudShadows > 0 ? 1 : 0) + (dawnShafts > 0 ? 1 : 0) + (mistBanks > 0 ? 1 : 0),
    shadowDrawCalls: 0,
    triangles:
      cloudShadows * VALLEY_LIGHT_TRIS.cloudShadow +
      dawnShafts * VALLEY_LIGHT_TRIS.dawnShaft +
      mistBanks * VALLEY_LIGHT_TRIS.mistBank,
    cloudShadows,
    dawnShafts,
    mistBanks,
    state,
  }
}
