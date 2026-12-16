import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import { clamp01, type EnvironmentQuality } from "./environment-config"
import { smoothstep01 } from "./environment-math"

/**
 * Trilhas, pegadas e desgaste do pátio (rodada 12) — layout puro,
 * sem Three.js.
 *
 * O chão conta a obra antes do HUD: caminhos batidos entre as
 * estações do canteiro vivo (estoque, madeira, betume, forja, poço,
 * aldeia, mata, rio) nascem estreitos e claros e alargam/escurecem
 * com o `workProgress`; pegadas se acumulam ao longo das rotas e em
 * volta das estações; o pátio ganha desgaste por zona — serragem no
 * pátio de madeira, mancha escura no betume (pico na calafetagem,
 * como o estoque da rodada 5), cinza na forja, lama no poço, terra
 * pisada no pé da rampa rumo ao embarque. Sulcos paralelos marcam o
 * arrasto de troncos vindos da mata (OFICIOS §2: tronco arrastado,
 * não carregado nem sobre rodas).
 *
 * Leitura histórica (I): caminho batido, pegada e desgaste são
 * inferência de uso sobre os ofícios que o texto nomeia; nenhum
 * calçamento, roda ou marca de veículo. As trilhas da aldeia já
 * existem antes da obra (`baseFactor` alto: a aldeia é anterior ao
 * chamado, MUNDO §2.2); as do pátio nascem com o trabalho.
 *
 * Padrão neutro travado: intensidade 0 devolve alfa 0 em toda marca
 * e orçamento 0 — plugar sem passar a prop não muda a cena das
 * rodadas 1–11. Chuva (`rainIntensity`) molha o chão: trilha e
 * pegada escurecem e leem mais, como lama (sem virar as águas da
 * rodada 3). Quem decide progresso e clima é o gameplay/integração.
 *
 * Posições na mesma cota do canteiro vivo (pátio y ≈ -0,3); nenhuma
 * marca nasce dentro do casco (|x| ≤ 67,5, |z| ≤ 11,25) nem sobre a
 * rampa (x ∈ [-63,-47], z ∈ [10,46]) — travado por teste. As marcas
 * flutuam 2–5 cm sobre o chão por camada (mancha < trilha < pegada)
 * para não brigar com os discos de caminho da rodada 5.
 */

export type GroundMarkKind = "trilha" | "pegada" | "desgaste" | "sulco"

export interface GroundMark {
  kind: GroundMarkKind
  /** Centro da marca; y já é a cota da camada sobre o pátio. */
  position: [number, number, number]
  /** [comprimento ao longo do rumo, largura] em metros. */
  size: [number, number]
  /** Rumo no plano do chão (rad); 0 = +x, cresce para +z. */
  heading: number
  color: string
  /** Alfa máximo da marca (antes de progresso/intensidade). */
  alpha: number
  /**
   * Progresso da obra em que a marca começa a aparecer. Pegadas de
   * rota preexistente podem ter reveal negativo: já estavam no chão
   * antes do chamado, e a densidade acumula a partir daí.
   */
  reveal: number
  /** Fração já visível com progresso 0 (aldeia preexiste à obra). */
  baseFactor: number
  /** Progresso a partir do qual a marca desbota (1 = nunca). */
  fadeStart: number
  /** Quanto desbota até o fim da obra, 0–1. */
  fadeAmount: number
  seed: number
}

/** Triângulos por marca: um quad decalque para todas as camadas. */
export const GROUND_MARK_TRIS = 2

const GROUND_Y = -0.3
/** Cota por camada: desgaste embaixo, pegada por cima de tudo. */
const LAYER_Y: Record<GroundMarkKind, number> = {
  desgaste: GROUND_Y + 0.035,
  sulco: GROUND_Y + 0.045,
  trilha: GROUND_Y + 0.055,
  pegada: GROUND_Y + 0.07,
}

const COLORS = {
  trilha: "#8f7757",
  trilhaAldeia: "#9a8563",
  pegada: "#6e5a41",
  terraPisada: "#7d6a4e",
  serragem: "#c8ab7d",
  betume: "#2b2119",
  cinza: "#5c564e",
  lama: "#5f4f3a",
  eira: "#ab9671",
  curral: "#66543c",
  sulco: "#77644a",
} as const

interface TrailRoute {
  name: string
  points: Array<[number, number]>
  /** Largura final da trilha batida, em metros. */
  width: number
  alpha: number
  reveal: number
  baseFactor: number
  color: string
  /** Sulcos de arrasto de tronco acompanhando a rota. */
  furrows?: boolean
  /** Densidade relativa de pegadas nesta rota. */
  footTraffic: number
}

/**
 * Rotas entre as estações reais do canteiro vivo (rodada 5):
 * estoque (-94,52), madeira (24–64,30–58), betume (80,30), forja
 * (60,68), poço (6,76), aldeia (z≈92–126), curral (78,96), eira
 * (-52,92). Nenhuma cruza casco ou rampa; a do estoque termina no
 * pé da rampa (z=50, ao sul dela), pronta para o embarque.
 */
export const TRAIL_ROUTES: TrailRoute[] = [
  {
    name: "rua-da-aldeia",
    points: [[-78, 104], [-52, 98], [-20, 104], [20, 102], [52, 104], [70, 98]],
    width: 3.4, alpha: 0.5, reveal: 0, baseFactor: 0.85,
    color: COLORS.trilhaAldeia, footTraffic: 0.8,
  },
  {
    name: "aldeia-canteiro",
    points: [[-38, 100], [-44, 78], [-46, 56], [-50, 50]],
    width: 2.8, alpha: 0.55, reveal: 0, baseFactor: 0.45,
    color: COLORS.trilha, footTraffic: 1,
  },
  {
    name: "estoque-pe-da-rampa",
    points: [[-88, 58], [-76, 55], [-64, 52], [-55, 50]],
    width: 3, alpha: 0.6, reveal: 0.35, baseFactor: 0.08,
    color: COLORS.trilha, footTraffic: 1,
  },
  {
    name: "madeira-costado",
    points: [[44, 50], [40, 34], [36, 20]],
    width: 2.6, alpha: 0.58, reveal: 0.05, baseFactor: 0.1,
    color: COLORS.trilha, footTraffic: 1,
  },
  {
    name: "betume-costado",
    points: [[79, 37], [72, 26], [65, 19]],
    width: 2.2, alpha: 0.55, reveal: 0.2, baseFactor: 0.05,
    color: COLORS.trilha, footTraffic: 0.8,
  },
  {
    name: "forja-madeira",
    points: [[59, 61], [53, 52], [47, 45]],
    width: 2.2, alpha: 0.5, reveal: 0.1, baseFactor: 0.1,
    color: COLORS.trilha, footTraffic: 0.7,
  },
  {
    name: "poco-aldeia",
    points: [[6, 81], [-6, 90], [-24, 96], [-36, 101]],
    width: 2.4, alpha: 0.52, reveal: 0, baseFactor: 0.6,
    color: COLORS.trilhaAldeia, footTraffic: 0.9,
  },
  {
    name: "poco-estoque",
    points: [[0, 73], [-30, 66], [-60, 60], [-85, 57]],
    width: 2.2, alpha: 0.48, reveal: 0.15, baseFactor: 0.15,
    color: COLORS.trilha, footTraffic: 0.7,
  },
  {
    name: "mata-arrasto",
    points: [[-150, 34], [-124, 40], [-100, 44], [-80, 32], [-72, 20]],
    width: 3.2, alpha: 0.5, reveal: 0.02, baseFactor: 0.12,
    color: COLORS.trilha, furrows: true, footTraffic: 0.6,
  },
  {
    name: "rio-aldeia",
    points: [[122, 74], [98, 72], [82, 82], [68, 93]],
    width: 2.6, alpha: 0.5, reveal: 0, baseFactor: 0.55,
    color: COLORS.trilhaAldeia, footTraffic: 0.7,
  },
  {
    name: "costado-sul",
    points: [[-40, 20], [0, 19], [40, 20], [63, 21]],
    width: 3, alpha: 0.6, reveal: 0.05, baseFactor: 0.08,
    color: COLORS.trilha, footTraffic: 1,
  },
  {
    name: "costado-norte",
    points: [[-60, -19], [0, -20], [60, -19]],
    width: 2.8, alpha: 0.55, reveal: 0.08, baseFactor: 0.08,
    color: COLORS.trilha, footTraffic: 0.85,
  },
]

interface WearZone {
  name: string
  center: [number, number]
  radius: [number, number]
  count: number
  size: [number, number]
  color: string
  alpha: number
  reveal: number
  baseFactor: number
  fadeStart: number
  fadeAmount: number
}

/**
 * Desgaste por zona de trabalho. Cada zona tem seu relógio: serragem
 * cresce com o desdobro e some quando a madeira vira casco; betume
 * mancha no pico da calafetagem e desbota no acabamento; pé da rampa
 * só pisa forte no fim, preparando o embarque; eira e curral já
 * existiam antes da obra.
 */
export const WEAR_ZONES: WearZone[] = [
  { name: "patio-sul", center: [8, 27], radius: [52, 6], count: 26, size: [7, 4.5], color: COLORS.terraPisada, alpha: 0.34, reveal: 0.05, baseFactor: 0.1, fadeStart: 1, fadeAmount: 0 },
  { name: "pe-do-andaime-sul", center: [12, 16.5], radius: [50, 1.6], count: 18, size: [6, 2.4], color: COLORS.terraPisada, alpha: 0.4, reveal: 0.1, baseFactor: 0.05, fadeStart: 0.85, fadeAmount: 0.35 },
  { name: "pe-do-andaime-norte", center: [0, -16.5], radius: [55, 1.6], count: 16, size: [6, 2.4], color: COLORS.terraPisada, alpha: 0.38, reveal: 0.12, baseFactor: 0.05, fadeStart: 0.85, fadeAmount: 0.35 },
  { name: "serragem", center: [42, 42], radius: [17, 11], count: 16, size: [5.5, 3.6], color: COLORS.serragem, alpha: 0.42, reveal: 0.05, baseFactor: 0.08, fadeStart: 0.7, fadeAmount: 0.55 },
  { name: "betume", center: [80, 31], radius: [7, 5.5], count: 12, size: [3.6, 2.6], color: COLORS.betume, alpha: 0.5, reveal: 0.2, baseFactor: 0.04, fadeStart: 0.75, fadeAmount: 0.4 },
  { name: "forja", center: [60, 68], radius: [6, 4.5], count: 12, size: [3.8, 2.8], color: COLORS.cinza, alpha: 0.44, reveal: 0.1, baseFactor: 0.12, fadeStart: 1, fadeAmount: 0 },
  { name: "estoque", center: [-94, 60], radius: [9, 3.5], count: 10, size: [4.5, 2.8], color: COLORS.terraPisada, alpha: 0.4, reveal: 0.3, baseFactor: 0.08, fadeStart: 1, fadeAmount: 0 },
  { name: "poco", center: [6, 76], radius: [3.4, 3.4], count: 8, size: [2.6, 2.2], color: COLORS.lama, alpha: 0.48, reveal: 0, baseFactor: 0.55, fadeStart: 1, fadeAmount: 0 },
  { name: "pe-da-rampa", center: [-55, 51], radius: [8, 3], count: 12, size: [5, 3.2], color: COLORS.terraPisada, alpha: 0.5, reveal: 0.55, baseFactor: 0.04, fadeStart: 1, fadeAmount: 0 },
  { name: "eira", center: [-52, 92], radius: [5, 4], count: 6, size: [4, 3], color: COLORS.eira, alpha: 0.4, reveal: 0, baseFactor: 0.8, fadeStart: 1, fadeAmount: 0 },
  { name: "curral", center: [78, 91], radius: [8, 3], count: 8, size: [4, 2.6], color: COLORS.curral, alpha: 0.44, reveal: 0, baseFactor: 0.7, fadeStart: 1, fadeAmount: 0 },
]

/** Estações com anel de pegadas em volta (trabalho parado também pisa). */
const FOOTPRINT_STATIONS: Array<{
  center: [number, number]
  radius: number
  count: number
  reveal: number
  baseFactor: number
}> = [
  { center: [6, 76], radius: 3.2, count: 46, reveal: 0, baseFactor: 0.5 },
  { center: [60, 68], radius: 4.6, count: 52, reveal: 0.1, baseFactor: 0.1 },
  { center: [80, 30], radius: 5, count: 44, reveal: 0.2, baseFactor: 0.05 },
  { center: [-94, 58], radius: 7, count: 52, reveal: 0.3, baseFactor: 0.08 },
  { center: [47, 56], radius: 5.5, count: 48, reveal: 0.05, baseFactor: 0.08 },
  { center: [-55, 52], radius: 5, count: 56, reveal: 0.55, baseFactor: 0.04 },
]

/**
 * Crescimento 0–1 da marca com o progresso da obra: fração que já
 * existia (`baseFactor`) + o resto entrando a partir do `reveal` ao
 * longo de 35% da obra, menos o desbote de fim de obra quando há.
 * É a mesma fórmula do vertex shader da cena — mudar aqui exige
 * mudar lá (environment-trilhas.tsx).
 */
export function markGrowthAt(mark: GroundMark, workProgress: number): number {
  const p = clamp01(workProgress)
  const entered = smoothstep01(mark.reveal, Math.min(1, mark.reveal + 0.35), p)
  const growth = mark.baseFactor + (1 - mark.baseFactor) * entered
  const fade = 1 - mark.fadeAmount * smoothstep01(mark.fadeStart, 1, p)
  return clamp01(growth * fade)
}

/**
 * Alfa efetivo da marca. Intensidade 0 é neutro exato em qualquer
 * progresso. Chuva molha: trilha, sulco e pegada leem mais fortes na
 * lama (até +35%); desgaste seco (serragem/eira) quase não muda.
 */
export function markAlphaAt(
  mark: GroundMark,
  workProgress: number,
  intensity = 0,
  rainIntensity = 0,
): number {
  const amount = clamp01(intensity)
  if (amount === 0) return 0
  const wet =
    mark.kind === "desgaste" ? 1 + clamp01(rainIntensity) * 0.1
    : 1 + clamp01(rainIntensity) * 0.35
  return clamp01(amount * mark.alpha * markGrowthAt(mark, workProgress) * wet)
}

/** Amostra uma polilinha em passos regulares: [x, z, rumo, distância]. */
function sampleRoute(
  points: Array<[number, number]>,
  spacing: number,
): Array<[number, number, number, number]> {
  const samples: Array<[number, number, number, number]> = []
  let travelled = 0
  let nextAt = spacing * 0.5
  for (let s = 0; s < points.length - 1; s++) {
    const [ax, az] = points[s]
    const [bx, bz] = points[s + 1]
    const len = Math.hypot(bx - ax, bz - az)
    if (len < 1e-6) continue
    const heading = Math.atan2(bz - az, bx - ax)
    while (nextAt <= travelled + len) {
      const t = (nextAt - travelled) / len
      samples.push([ax + (bx - ax) * t, az + (bz - az) * t, heading, nextAt])
      nextAt += spacing
    }
    travelled += len
  }
  return samples
}

/**
 * Layout determinístico das marcas do chão. A contagem alocada não
 * depende do progresso (quem modula é o alfa/largura no shader via
 * `markGrowthAt`), então avançar a obra não realoca geometria.
 * Qualidade escala densidade de pegadas e manchas, não as rotas.
 */
export function buildGroundMarksLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): GroundMark[] {
  const q = quality === "baixa" ? 0.5 : quality === "media" ? 0.75 : 1
  const rng = makeRng(seed ^ 0x7472696c) // "tril"
  const marks: GroundMark[] = []

  for (const route of TRAIL_ROUTES) {
    // Segmentos sobrepostos de trilha: quad macio a cada ~2,4 m.
    const segmentSpacing = 2.4
    for (const [x, z, heading] of sampleRoute(route.points, segmentSpacing)) {
      const jitter = (rng() - 0.5) * 0.5
      marks.push({
        kind: "trilha",
        position: [
          x - Math.sin(heading) * jitter,
          LAYER_Y.trilha,
          z + Math.cos(heading) * jitter,
        ],
        size: [segmentSpacing * 1.9, route.width * (0.9 + rng() * 0.25)],
        heading: heading + (rng() - 0.5) * 0.06,
        color: route.color,
        alpha: route.alpha,
        reveal: route.reveal,
        baseFactor: route.baseFactor,
        fadeStart: 1,
        fadeAmount: 0,
        seed: rng(),
      })
      if (route.furrows) {
        // Dois sulcos paralelos do tronco arrastado, espaçados do
        // diâmetro dele; nascem com a obra e não desbotam.
        for (const side of [-0.55, 0.55]) {
          marks.push({
            kind: "sulco",
            position: [
              x - Math.sin(heading) * side,
              LAYER_Y.sulco,
              z + Math.cos(heading) * side,
            ],
            size: [segmentSpacing * 1.9, 0.34],
            heading,
            color: COLORS.sulco,
            alpha: 0.42,
            reveal: route.reveal,
            baseFactor: route.baseFactor * 0.5,
            fadeStart: 1,
            fadeAmount: 0,
            seed: rng(),
          })
        }
      }
    }

    // Pegadas ao longo da rota: passo alternado esquerda/direita,
    // revelação espalhada — a densidade cresce com a obra em vez de
    // a trilha inteira aparecer de uma vez.
    const stepSpacing = (0.85 / Math.max(0.3, route.footTraffic)) / q
    const steps = sampleRoute(route.points, stepSpacing)
    steps.forEach(([x, z, heading], i) => {
      const side = i % 2 === 0 ? -0.17 : 0.17
      const wander = (rng() - 0.5) * route.width * 0.45
      marks.push({
        kind: "pegada",
        position: [
          x - Math.sin(heading) * (side + wander),
          LAYER_Y.pegada,
          z + Math.cos(heading) * (side + wander),
        ],
        size: [0.38, 0.16],
        heading: heading + (rng() - 0.5) * 0.22,
        color: COLORS.pegada,
        alpha: 0.5,
        // Revelação espalhada, deslocada para antes da obra nas rotas
        // preexistentes: fração das pegadas da aldeia já está lá no
        // progresso 0 e o resto acumula — densidade, não só alfa.
        reveal: route.reveal + rng() * 0.65 - route.baseFactor * 0.65,
        baseFactor: 0,
        fadeStart: 1,
        fadeAmount: 0,
        seed: rng(),
      })
    })
  }

  // Anéis de pegadas nas estações: rumo variado, como quem trabalha
  // parado, entrega carga e volta.
  for (const station of FOOTPRINT_STATIONS) {
    const count = Math.round(station.count * q)
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2
      const radius = station.radius * (0.35 + Math.sqrt(rng()) * 0.75)
      marks.push({
        kind: "pegada",
        position: [
          station.center[0] + Math.cos(angle) * radius,
          LAYER_Y.pegada,
          station.center[1] + Math.sin(angle) * radius * 0.8,
        ],
        size: [0.38, 0.16],
        heading: angle + Math.PI / 2 + (rng() - 0.5) * 1.1,
        color: COLORS.pegada,
        alpha: 0.5,
        reveal: station.reveal + rng() * 0.6 - station.baseFactor * 0.6,
        baseFactor: 0,
        fadeStart: 1,
        fadeAmount: 0,
        seed: rng(),
      })
    }
  }

  // Manchas de desgaste espalhadas dentro de cada zona.
  for (const zone of WEAR_ZONES) {
    const count = Math.max(2, Math.round(zone.count * q))
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2
      const radius = Math.sqrt(rng())
      marks.push({
        kind: "desgaste",
        position: [
          zone.center[0] + Math.cos(angle) * radius * zone.radius[0],
          LAYER_Y.desgaste,
          zone.center[1] + Math.sin(angle) * radius * zone.radius[1],
        ],
        size: [
          zone.size[0] * (0.7 + rng() * 0.7),
          zone.size[1] * (0.7 + rng() * 0.7),
        ],
        heading: rng() * Math.PI,
        color: zone.color,
        alpha: zone.alpha * (0.75 + rng() * 0.5),
        reveal: zone.reveal,
        baseFactor: zone.baseFactor,
        fadeStart: zone.fadeStart,
        fadeAmount: zone.fadeAmount,
        seed: rng(),
      })
    }
  }

  return marks
}

export interface GroundMarksState {
  intensity: number
  workProgress: number
  rainIntensity: number
  /** Marcas com alfa efetivo acima do limiar de leitura (0,02). */
  visibleMarks: number
  byKind: Record<GroundMarkKind, number>
  /** Alfa médio das marcas visíveis — termômetro do chão pisado. */
  meanAlpha: number
}

/** Estado puro da camada para um progresso/intensidade/clima. */
export function groundMarksState(
  quality: EnvironmentQuality,
  intensity = 0,
  workProgress = 0.55,
  rainIntensity = 0,
): GroundMarksState {
  const marks = buildGroundMarksLayout(quality)
  const byKind: Record<GroundMarkKind, number> = {
    trilha: 0,
    pegada: 0,
    desgaste: 0,
    sulco: 0,
  }
  let visible = 0
  let alphaSum = 0
  for (const mark of marks) {
    const alpha = markAlphaAt(mark, workProgress, intensity, rainIntensity)
    if (alpha > 0.02) {
      visible++
      byKind[mark.kind]++
      alphaSum += alpha
    }
  }
  return {
    intensity: clamp01(intensity),
    workProgress: clamp01(workProgress),
    rainIntensity: clamp01(rainIntensity),
    visibleMarks: visible,
    byKind,
    meanAlpha: visible > 0 ? alphaSum / visible : 0,
  }
}

export interface GroundMarksBudget {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  marks: number
  byKind: Record<GroundMarkKind, number>
}

/**
 * Orçamento medido por construção: todas as marcas são instâncias
 * do mesmo quad decalque — 1 draw call, 0 sombra, 2 tris por marca.
 * Neutro (intensidade 0) é 0 em tudo, sem nem montar a geometria.
 */
export function environmentGroundMarksBudget(
  quality: EnvironmentQuality,
  intensity = 0,
): GroundMarksBudget {
  const byKind: Record<GroundMarkKind, number> = {
    trilha: 0,
    pegada: 0,
    desgaste: 0,
    sulco: 0,
  }
  if (clamp01(intensity) === 0) {
    return { drawCalls: 0, shadowDrawCalls: 0, triangles: 0, marks: 0, byKind }
  }
  const marks = buildGroundMarksLayout(quality)
  for (const mark of marks) byKind[mark.kind]++
  return {
    drawCalls: 1,
    shadowDrawCalls: 0,
    triangles: marks.length * GROUND_MARK_TRIS,
    marks: marks.length,
    byKind,
  }
}
