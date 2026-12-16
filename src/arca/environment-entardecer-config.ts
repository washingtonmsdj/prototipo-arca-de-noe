import { gauss, smoothstep01, wrapHour } from "./environment-math"
import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import {
  clamp01,
  darknessAt,
  sunPositionAt,
  twilightAt,
  type EnvironmentQuality,
} from "./environment-config"

/**
 * Entardecer no canteiro (rodada 15) — sombras longas declaradas e
 * lamparinas da aldeia acendendo, contrato puro sem Three.js.
 *
 * O fim do dia de obra em duas leituras:
 *
 * 1. **Sombras longas**: decalques alongados no piso do canteiro a
 *    partir dos volumes que já existem (casco, casas, tendas, tulha,
 *    forja), esticados na direção oposta ao sol real da cena
 *    (`sunPositionAt`) com comprimento derivado da elevação do sol.
 *    O comprimento é **declarado e limitado** (`SHADOW_LENGTH_CAP`):
 *    com o sol no horizonte a sombra geométrica iria ao infinito e
 *    viraria mancha; aqui ela para em 4,5× a altura do volume, que
 *    é onde o olho ainda lê "fim de tarde" sem lavar o pátio. Como
 *    nas sombras de nuvem da rodada 14, é decalque no piso: não
 *    escurece personagens nem substitui o shadow map da cena —
 *    limite registrado, não fingido.
 * 2. **Lamparinas da aldeia**: pontos de luz quente nas casas e
 *    tendas que acendem **uma a uma** conforme escurece (horário de
 *    acender escalonado por lamparina, determinístico), com halo e
 *    poça de luz no chão, tremulação de chama de óleo no shader.
 *    Lamparina de óleo em nicho/porta (OFICIOS §10, camada I): sem
 *    vidro, sem poste de rua, sem fileira de tochas de cenário.
 *    Chuva não apaga (estão abrigadas), só amortece um pouco.
 *
 * Padrão neutro travado: `intensity = 0` (o padrão do componente)
 * devolve forças 0 e orçamento 0 em qualquer hora/chuva — plugar
 * sem passar a prop não muda a cena das rodadas 1–14. Quem decide
 * a hora continua sendo gameplay/integração.
 */

export interface SunsetOptions {
  /** Intensidade da camada 0–1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Hora do dia 0–24. Padrão 10h, como o ambiente. */
  hour?: number
  /** Chuva 0–1: céu fechado apaga sombra longa e amortece a chama. */
  rainIntensity?: number
}

export interface SunsetState {
  /** Intensidade efetiva 0–1. */
  intensity: number
  hour: number
  /** Força das sombras longas 0–1 (pico ~17h50, zero à noite/meio-dia). */
  longShadows: number
  /**
   * Comprimento da sombra por metro de altura do volume, derivado
   * da elevação do sol e limitado ao teto declarado. ~1 ao meio da
   * tarde, teto no pôr do sol.
   */
  shadowLengthFactor: number
  /** Direção horizontal da sombra (oposta ao sol), unitária [x, z]. */
  shadowDirection: [number, number]
  /**
   * Fração das lamparinas já acesas 0–1 nesta hora: sobe de 0
   * (~17h50) a 1 (~19h30), fica acesa na noite e apaga no amanhecer.
   */
  lampsLit: number
  /** Brilho médio das lamparinas acesas 0–1 (cresce com a escuridão). */
  lampBrightness: number
  /** Cor quente da hora dourada / sombra longa. */
  sunsetColor: string
  /** Cor da chama da lamparina de óleo. */
  lampColor: string
  /** Cor fria-violeta da sombra longa sobre o pátio. */
  shadowColor: string
}

/** Teto declarado do comprimento da sombra, em × altura do volume. */
export const SHADOW_LENGTH_CAP = 4.5

/**
 * Janela de acender de uma lamparina: cada uma tem seu horário
 * dentro de [LAMP_IGNITE_START, LAMP_IGNITE_END]; a fração acesa
 * numa hora é a rampa suave dessa janela, e o brilho individual
 * (shader) usa o mesmo horário para acender uma a uma, não em bloco.
 */
export const LAMP_IGNITE_START = 17.85 // ~17h50, sol encostando
export const LAMP_IGNITE_END = 19.5 // ~19h30, noite fechando
/** No amanhecer as lamparinas apagam nesta janela (inverso). */
export const LAMP_EXTINGUISH_START = 5.6
export const LAMP_EXTINGUISH_END = 6.9

/** Fração acesa numa hora, sem intensidade/chuva (curva pura). */
export function lampsLitAt(hour: number): number {
  const h = wrapHour(hour)
  if (h >= LAMP_IGNITE_END || h <= LAMP_EXTINGUISH_START) return 1
  if (h > LAMP_IGNITE_START) {
    return smoothstep01(LAMP_IGNITE_START, LAMP_IGNITE_END, h)
  }
  if (h < LAMP_EXTINGUISH_END) {
    return 1 - smoothstep01(LAMP_EXTINGUISH_START, LAMP_EXTINGUISH_END, h)
  }
  return 0
}

/**
 * Estado puro do entardecer. Intensidade 0 é identidade: forças 0
 * mesmo com hora/chuva ligadas nas camadas anteriores (a direção e
 * o fator da sombra continuam calculados para a integração ler,
 * mas nada desenha).
 *
 * - Sombra longa pede sol baixo da tarde: gaussiana com pico às
 *   17h50 sobre o crepúsculo, zero prático antes das 15h30 e depois
 *   das 19h30; chuva cheia apaga (céu fechado não projeta sombra).
 * - Lamparina pede escuridão chegando: acende escalonada no
 *   entardecer, brilha mais conforme a noite fecha, apaga no
 *   amanhecer; chuva amortece ~25% (chama abrigada, não exposta).
 */
export function sunsetState(options: SunsetOptions = {}): SunsetState {
  const intensity = clamp01(options.intensity ?? 0)
  const hour = wrapHour(options.hour ?? 10)
  const rain = clamp01(options.rainIntensity ?? 0)
  const [sunX, sunY, sunZ] = sunPositionAt(hour)
  const horizontal = Math.hypot(sunX, sunZ) || 1
  const shadowDirection: [number, number] = [-sunX / horizontal, -sunZ / horizontal]
  // Comprimento geométrico = altura / tan(elevação); teto declarado.
  const geometric = horizontal / Math.max(sunY, 1)
  const shadowLengthFactor = Math.min(geometric, SHADOW_LENGTH_CAP)

  if (intensity === 0) {
    return {
      intensity: 0,
      hour,
      longShadows: 0,
      shadowLengthFactor,
      shadowDirection,
      lampsLit: 0,
      lampBrightness: 0,
      sunsetColor: "#f0a35e",
      lampColor: "#ffb45e",
      shadowColor: "#3a3348",
    }
  }

  const longShadows =
    intensity * gauss(hour, 17.85, 1.05) * (1 - rain * 0.9)
  const lit = lampsLitAt(hour)
  const darkness = darknessAt(hour)
  const twilight = twilightAt(hour)
  // A chama já aparece no crepúsculo, mas só manda na noite fechada.
  const lampBrightness =
    intensity * lit * clamp01(0.35 + darkness * 0.65 + twilight * 0.2) *
    (1 - rain * 0.25)

  return {
    intensity,
    hour,
    longShadows: clamp01(longShadows),
    shadowLengthFactor,
    shadowDirection,
    lampsLit: clamp01(intensity * lit),
    lampBrightness: clamp01(lampBrightness),
    sunsetColor: "#f0a35e",
    lampColor: "#ffb45e",
    shadowColor: "#3a3348",
  }
}

/* ------------------------------------------------------------------ */
/* Layout determinístico: volumes que projetam e lamparinas            */
/* ------------------------------------------------------------------ */

export type ShadowCasterKind = "casco" | "casa" | "tenda" | "tulha" | "forja"

export interface ShadowCaster {
  kind: ShadowCasterKind
  /** Centro da base do volume no piso do canteiro/aldeia. */
  center: [number, number]
  /** Largura do volume perpendicular à sombra, em metros. */
  width: number
  /** Altura do volume: a sombra mede altura × fator (com teto). */
  height: number
  /** Alfa máximo do decalque antes da força do estado. */
  alpha: number
  seed: number
}

export interface VillageLamp {
  /** Posição da chama (nicho/porta da casa ou tenda). */
  position: [number, number, number]
  /** Raio da poça de luz no chão, em metros. */
  poolRadius: number
  /** Tamanho do halo, em metros. */
  haloSize: number
  /**
   * Horário em que esta lamparina acende (dentro da janela
   * declarada): é o que faz a aldeia acender uma a uma.
   */
  igniteHour: number
  alpha: number
  seed: number
}

export interface SunsetLayout {
  casters: ShadowCaster[]
  lamps: VillageLamp[]
}

const GROUND_Y = -0.3 // mesma cota do pátio/aldeia do canteiro vivo

/**
 * Casas e tendas nas mesmas posições de `buildVillage`
 * (environment-canteiro-config), como a fumaça da rodada 10: a
 * sombra e a lamparina nascem nos volumes que já existem.
 */
const VILLAGE_HOUSES: Array<[number, number, number]> = [
  // x, z, largura
  [-78, 112, 8.5],
  [-58, 122, 7.5],
  [-36, 108, 9],
  [-14, 120, 7],
  [8, 110, 8],
  [30, 122, 7.5],
  [52, 112, 8.5],
  [-92, 126, 7],
]
const VILLAGE_TENTS: Array<[number, number, number]> = [
  // x, z, tamanho
  [-68, 96, 6.5],
  [-24, 96, 7.5],
  [20, 98, 6],
  [64, 100, 7],
  [-100, 104, 6],
  [44, 94, 5.5],
  [-46, 100, 5.5],
]

/**
 * Contagens por qualidade, acompanhando quantas casas/tendas o
 * canteiro desenha (baixa 4/3, média 6/5, alta 8/7). Lamparinas:
 * 2 por casa (porta + nicho) e 1 por tenda na alta, menos nas
 * qualidades menores — qualidade escala quantidade, não draw calls.
 */
export const SUNSET_COUNTS: Record<
  EnvironmentQuality,
  { houses: number; tents: number; lampsPerHouse: number; lampsPerTent: number }
> = {
  baixa: { houses: 4, tents: 3, lampsPerHouse: 1, lampsPerTent: 1 },
  media: { houses: 6, tents: 5, lampsPerHouse: 2, lampsPerTent: 1 },
  alta: { houses: 8, tents: 7, lampsPerHouse: 2, lampsPerTent: 1 },
}

/** Triângulos por instância: um quad para cada camada. */
export const SUNSET_TRIS = {
  longShadow: 2,
  lampHalo: 2,
  lampPool: 2,
} as const

/**
 * Layout determinístico por seed. Volumes fixos do canteiro (casco
 * de 300 × 50 × 30 côvados — 135 × 22,5 × 13,5 m no côvado adotado
 * de 0,45 m, faixa 135–156 m —, tulha do estoque, cobertura da forja)
 * mais casas/tendas da aldeia conforme a qualidade. Lamparinas
 * ficam na face sul das casas (voltada ao canteiro) e na boca das
 * tendas, a ~1,4–1,9 m do chão — altura de nicho, não de poste.
 */
export function buildSunsetLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): SunsetLayout {
  const counts = SUNSET_COUNTS[quality]
  const rng = makeRng(seed ^ 0x706f7220) // "por "

  const casters: ShadowCaster[] = [
    // O casco: a sombra que domina o pátio no fim do dia. Largura é
    // o comprimento do casco projetado; o decalque é macio e some
    // na ponta, sem fingir o contorno exato da sombra real.
    { kind: "casco", center: [0, 0], width: 118, height: 13.5, alpha: 0.34, seed: rng() },
    { kind: "tulha", center: [-94, 52], width: 13, height: 3.9, alpha: 0.3, seed: rng() },
    { kind: "forja", center: [60, 68], width: 10, height: 3.6, alpha: 0.3, seed: rng() },
  ]
  const houses = VILLAGE_HOUSES.slice(0, counts.houses)
  const tents = VILLAGE_TENTS.slice(0, counts.tents)
  for (const [x, z, w] of houses) {
    casters.push({
      kind: "casa",
      center: [x, z],
      width: w,
      height: 3.4 + rng() * 0.7,
      alpha: 0.3,
      seed: rng(),
    })
  }
  for (const [x, z, size] of tents) {
    casters.push({
      kind: "tenda",
      center: [x, z],
      width: size,
      height: 2.4 + rng() * 0.5,
      alpha: 0.28,
      seed: rng(),
    })
  }

  const lamps: VillageLamp[] = []
  const igniteSpan = LAMP_IGNITE_END - LAMP_IGNITE_START
  const nextIgnite = () => LAMP_IGNITE_START + rng() * igniteSpan
  for (const [x, z, w] of houses) {
    for (let i = 0; i < counts.lampsPerHouse; i++) {
      lamps.push({
        position: [
          x + (i === 0 ? -w * 0.28 : w * 0.3) + (rng() - 0.5) * 0.6,
          GROUND_Y + 1.45 + rng() * 0.45,
          z - w * 0.32, // face sul, voltada ao canteiro
        ],
        poolRadius: 2.6 + rng() * 1.4,
        haloSize: 1.5 + rng() * 0.7,
        igniteHour: nextIgnite(),
        alpha: 0.75 + rng() * 0.25,
        seed: rng(),
      })
    }
  }
  for (const [x, z, size] of tents) {
    for (let i = 0; i < counts.lampsPerTent; i++) {
      lamps.push({
        position: [
          x + (rng() - 0.5) * 1.2,
          GROUND_Y + 1.25 + rng() * 0.35,
          z - size * 0.34,
        ],
        poolRadius: 2.2 + rng() * 1.1,
        haloSize: 1.3 + rng() * 0.6,
        igniteHour: nextIgnite(),
        alpha: 0.65 + rng() * 0.25,
        seed: rng(),
      })
    }
  }

  return { casters, lamps }
}

/**
 * Brilho de uma lamparina numa hora (0–1), mesma conta do shader:
 * acende em rampa curta a partir do seu horário, fica acesa na
 * noite e apaga em rampa no amanhecer. É o que garante o acender
 * uma a uma em vez de a aldeia inteira piscar junta.
 */
export function lampBrightnessAt(lamp: VillageLamp, hour: number): number {
  const h = wrapHour(hour)
  if (h >= LAMP_IGNITE_START) {
    return smoothstep01(lamp.igniteHour, lamp.igniteHour + 0.35, h)
  }
  if (h <= LAMP_EXTINGUISH_START) return 1
  if (h < LAMP_EXTINGUISH_END) {
    // Apaga na ordem inversa aproximada: quem acendeu cedo apaga cedo.
    const order = (lamp.igniteHour - LAMP_IGNITE_START) /
      (LAMP_IGNITE_END - LAMP_IGNITE_START)
    const offAt = LAMP_EXTINGUISH_START + order *
      (LAMP_EXTINGUISH_END - LAMP_EXTINGUISH_START - 0.3)
    return 1 - smoothstep01(offAt, offAt + 0.3, h)
  }
  return 0
}

/**
 * Ponta da sombra de um volume num instante: centro + direção ×
 * altura × fator. Com o teto declarado, nem a sombra do casco
 * passa de 13,5 × 4,5 ≈ 61 m a partir do centro.
 */
export function shadowTipAt(
  caster: ShadowCaster,
  state: SunsetState,
): [number, number] {
  const length = caster.height * state.shadowLengthFactor
  return [
    caster.center[0] + state.shadowDirection[0] * length,
    caster.center[1] + state.shadowDirection[1] * length,
  ]
}

/**
 * Orçamento medido por construção: 1 draw call instanciado por
 * camada ativa (sombras longas, halos, poças), 0 no shadow pass.
 * Intensidade 0 — ou hora em que nada acende (meio-dia) — devolve
 * 0: nada é desenhado e a cena é a das rodadas 1–14.
 */
export function environmentSunsetBudget(
  quality: EnvironmentQuality,
  options: SunsetOptions = {},
): {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  casters: number
  lamps: number
  state: SunsetState
} {
  const state = sunsetState(options)
  const layout = buildSunsetLayout(quality)
  const casters = state.longShadows > 0.01 ? layout.casters.length : 0
  const lamps = state.lampBrightness > 0.01 ? layout.lamps.length : 0
  return {
    drawCalls:
      (casters > 0 ? 1 : 0) + (lamps > 0 ? 2 : 0),
    shadowDrawCalls: 0,
    triangles:
      casters * SUNSET_TRIS.longShadow +
      lamps * (SUNSET_TRIS.lampHalo + SUNSET_TRIS.lampPool),
    casters,
    lamps,
    state,
  }
}
