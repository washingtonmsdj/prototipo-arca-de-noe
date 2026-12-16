import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import { clamp01, type EnvironmentQuality } from "./environment-config"
import {
  IDENTITY,
  quatAxisAngle,
  quatFromUpTo,
  quatMultiply,
  quatY,
} from "./environment-math"

/**
 * Canteiro vivo (rodada 5) — layout puro, sem Three.js.
 *
 * Andaimes de varas amarradas junto ao casco, pilhas de madeira secando,
 * potes de betume, estoque de alimento em jarros selados, forja simples,
 * poço, caminho batido e a aldeia ao fundo (tendas de pelo de cabra e
 * casas de barro de pátio). Tudo instanciado por tipo de peça na cena
 * (environment-canteiro.tsx): 7 draw calls no total.
 *
 * Camadas (docs/OFICIOS.md, docs/MUNDO.md): o texto nomeia os materiais
 * e ofícios (gofer/betume Gn 6:14, estoque Gn 6:21, tendas/forja/lira
 * Gn 4:20–22 — T); cada objeto concreto aqui é repertório do Crescente
 * Fértil como inferência declarada (I). Nada da lista de proibições de
 * OFICIOS §13: sem guindaste, roldana composta, andaime metálico, telha,
 * vidro, vinho ou carne no estoque pré-dilúvio, cavalo/camelo padrão.
 *
 * Posições: pátio em y ≈ -0,3 (GLB do terreno), casco |x| ≤ 67,5 e
 * |z| ≤ 11,25, rampa/porta em x ∈ [-63,-47], z ∈ [10,46] — nenhuma peça
 * nasce dentro do casco nem sobre a rampa (travado por teste). A aldeia
 * fica ao sul (z ≈ 95–130), visível mas não colada (MUNDO §2.2); a cota
 * do terreno ali precisa de conferência visual na integração.
 */

export type CanteiroPartKind =
  | "vara" // cilindro: poste, travessa, tronco, corda grossa, viga
  | "tabua" // caixa: tábua, parede de barro, telhado plano, amarração
  | "jarro" // lathe: jarro de estoque, pote de betume, odre, cesto
  | "cone" // cone: tenda, monte de feno/grão/carvão
  | "caminho" // disco achatado: caminho batido, eira, serragem
  | "fogo" // cone emissivo: forja e caldeirão de betume
  | "fumaca" // icosaedro translúcido: fumaça de forno/forja

export interface CanteiroPart {
  kind: CanteiroPartKind
  position: [number, number, number]
  /** Escala da geometria unitária (diâmetro/comprimento por eixo). */
  scale: [number, number, number]
  /** Quaternion [x, y, z, w]. */
  quaternion: [number, number, number, number]
  color: string
}

/** Perfil do jarro (raio, altura), unitário: boca estreita, selo por cima. */
export const JAR_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.02, 0],
  [0.3, 0.02],
  [0.46, 0.22],
  [0.5, 0.48],
  [0.42, 0.74],
  [0.26, 0.9],
  [0.24, 1],
  [0.3, 1.04],
]
export const JAR_SEGMENTS = 9

/** Triângulos por instância, das geometrias declaradas na cena. */
export const CANTEIRO_TRIS: Record<CanteiroPartKind, number> = {
  vara: 28, // cylinderGeometry 7 lados com tampas
  tabua: 12, // boxGeometry
  jarro: (JAR_PROFILE.length - 1) * JAR_SEGMENTS * 2, // latheGeometry
  cone: 24, // coneGeometry 8 lados com tampa
  caminho: 12, // circleGeometry 12 segmentos
  fogo: 24, // coneGeometry 8 lados com tampa
  fumaca: 20, // icosahedronGeometry detalhe 0
}

const SHADOW_KINDS: CanteiroPartKind[] = ["vara", "tabua", "jarro", "cone"]

export interface CanteiroBudget {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  parts: number
  byKind: Record<CanteiroPartKind, number>
}

/** Orçamento medido do layout gerado (contagem real × tris declarados). */
export function canteiroBudget(
  quality: EnvironmentQuality,
  workProgress: number,
  seed?: number,
): CanteiroBudget {
  const parts = buildCanteiroLayout(quality, workProgress, seed)
  const byKind = Object.fromEntries(
    (Object.keys(CANTEIRO_TRIS) as CanteiroPartKind[]).map((kind) => [kind, 0]),
  ) as Record<CanteiroPartKind, number>
  for (const part of parts) byKind[part.kind]++
  const present = (Object.keys(byKind) as CanteiroPartKind[]).filter(
    (kind) => byKind[kind] > 0,
  )
  return {
    drawCalls: present.length,
    shadowDrawCalls: present.filter((kind) => SHADOW_KINDS.includes(kind)).length,
    triangles: present.reduce((sum, kind) => sum + byKind[kind] * CANTEIRO_TRIS[kind], 0),
    parts: parts.length,
    byKind,
  }
}

/* ------------------------------------------------------------------ */
/* Progresso da obra: o canteiro conta a fase sem HUD                   */
/* ------------------------------------------------------------------ */

/**
 * Andaime é o relógio visual da obra (OFICIOS §5): cresce com o casco e
 * é desmontado por trechos no acabamento. Cobertura = fração dos vãos
 * montados; pico no meio da obra, restando poucos vãos no fim.
 */
export function scaffoldCoverage(workProgress: number): number {
  const p = clamp01(workProgress)
  if (p <= 0.7) return 0.25 + (p / 0.7) * 0.75
  return 1 - ((p - 0.7) / 0.3) * 0.7
}

/** Níveis de andaime (piso a cada ~3,1 m; casco tem 13,5 m). */
export function scaffoldLevels(workProgress: number): number {
  const p = clamp01(workProgress)
  if (p < 0.25) return 1
  if (p < 0.55) return 2
  return 3
}

/** Madeira no pátio diminui conforme vira casco. */
export function woodStockFactor(workProgress: number): number {
  return 1 - clamp01(workProgress) * 0.65
}

/** Alimento armazenado cresce rumo ao embarque (Gn 6:21). */
export function foodStockFactor(workProgress: number): number {
  return 0.3 + clamp01(workProgress) * 0.7
}

/** Betume: pico no meio da obra (calafetagem), sobra pouca no fim. */
export function bitumenStockFactor(workProgress: number): number {
  const p = clamp01(workProgress)
  return 0.35 + Math.sin(p * Math.PI) * 0.65
}

/* ------------------------------------------------------------------ */
/* Construção do layout                                                 */
/* ------------------------------------------------------------------ */

const GROUND_Y = -0.3

const COLORS = {
  vara: "#7a5c3d",
  varaEscura: "#5d4630",
  tabua: "#96754e",
  tabuaClara: "#ac885c",
  amarracao: "#4a3826",
  barro: "#b08d63",
  barroClaro: "#c2a173",
  barroEscuro: "#96754f",
  junco: "#c9b078",
  peloCabra: "#4e4238",
  peloCabraClaro: "#66584a",
  jarro: "#a9744f",
  jarroClaro: "#bd8a5f",
  selo: "#8a6a4a",
  betume: "#241d18",
  feno: "#c7a95c",
  grao: "#d9bc72",
  carvao: "#2c2723",
  pedra: "#7d7668",
  bronze: "#b07f3f",
  caminho: "#9a8563",
  caminhoClaro: "#ab9671",
  serragem: "#c8ab7d",
  linho: "#d8cbb2",
  la: "#b7a68c",
  fogo: "#ff8a3c",
  fumaca: "#cfd4d2",
} as const

type Vec3 = [number, number, number]

class LayoutBuilder {
  parts: CanteiroPart[] = []

  add(
    kind: CanteiroPartKind,
    position: Vec3,
    scale: Vec3,
    color: string,
    quaternion: [number, number, number, number] = IDENTITY,
  ) {
    this.parts.push({ kind, position, scale, quaternion, color })
  }

  /** Caixa centrada; rotY gira no plano do chão. */
  box(center: Vec3, size: Vec3, color: string, rotY = 0) {
    this.add("tabua", center, size, color, quatY(rotY))
  }

  /** Vara/tronco/corda entre dois pontos (cilindro unitário no eixo Y). */
  pole(a: Vec3, b: Vec3, diameter: number, color: string = COLORS.vara) {
    const dir: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const len = Math.hypot(dir[0], dir[1], dir[2])
    if (len < 0.01) return
    this.add(
      "vara",
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [diameter, len, diameter],
      color,
      quatFromUpTo(dir),
    )
  }

  post(x: number, z: number, topY: number, diameter = 0.22, baseY = GROUND_Y) {
    this.pole([x, baseY, z], [x, topY, z], diameter)
  }

  /** Jarro/pote apoiado no chão (perfil unitário, altura = scale Y). */
  jar(x: number, z: number, height: number, color: string, width = 0.78) {
    this.add(
      "jarro",
      [x, GROUND_Y, z],
      [height * width, height, height * width],
      color,
    )
  }

  cone(x: number, z: number, diameter: number, height: number, color: string, baseY = GROUND_Y) {
    this.add("cone", [x, baseY + height / 2, z], [diameter, height, diameter], color)
  }

  /** Disco de chão (caminho, eira, serragem). */
  groundDisc(x: number, z: number, diameter: number, color: string, rotY = 0, squash = 0.72) {
    this.add(
      "caminho",
      [x, GROUND_Y + 0.06, z],
      [diameter, diameter * squash, 1],
      color,
      quatMultiply(quatY(rotY), quatAxisAngle([1, 0, 0], -Math.PI / 2)),
    )
  }

  fire(x: number, z: number, size: number, baseY: number) {
    this.add("fogo", [x, baseY + size / 2, z], [size * 0.8, size, size * 0.8], COLORS.fogo)
  }

  smoke(x: number, y: number, z: number, puffs: number) {
    for (let i = 0; i < puffs; i++) {
      const t = i / Math.max(1, puffs - 1)
      const size = 1.1 + t * 2.6
      this.add(
        "fumaca",
        [x + t * 4.5, y + i * 1.15, z + t * 1.6],
        [size, size * 0.72, size],
        COLORS.fumaca,
        quatY(i * 1.3),
      )
    }
  }
}

/** Andaimes de varas amarradas nos dois costados, fora da rampa. */
function buildScaffold(b: LayoutBuilder, progress: number) {
  const levels = scaffoldLevels(progress)
  const deckStep = 3.1
  const topY = GROUND_Y + levels * deckStep + 1.15
  const bays: Array<{ x: number; side: 1 | -1 }> = []
  for (let x = -60; x <= 60; x += 12) bays.push({ x, side: -1 }) // norte
  for (let x = -30; x <= 66; x += 12) bays.push({ x, side: 1 }) // sul, sem a rampa
  const activeCount = Math.max(1, Math.round(bays.length * scaffoldCoverage(progress)))
  // Vãos ativos espalhados: desmontar por trechos, não sumir de um lado só.
  const active = new Set<number>()
  for (let i = 0; i < activeCount; i++) {
    active.add(Math.floor((i * bays.length) / activeCount))
  }

  bays.forEach((bay, index) => {
    if (!active.has(index)) return
    const outerZ = bay.side * 14.9
    const deckZ = bay.side * 13.15
    const half = 5.4
    for (const dx of [-half, half]) {
      b.post(bay.x + dx, outerZ, topY, 0.26)
      // Escora diagonal do poste ao piso, rumo ao casco.
      b.pole(
        [bay.x + dx, GROUND_Y + 0.4, outerZ],
        [bay.x + dx, GROUND_Y + levels * deckStep - 0.15, bay.side * 11.9],
        0.16,
        COLORS.varaEscura,
      )
    }
    for (let level = 1; level <= levels; level++) {
      const deckY = GROUND_Y + level * deckStep
      // Piso de pranchas e guarda-corpo de vara amarrada.
      b.box([bay.x, deckY, deckZ], [half * 2 + 0.6, 0.14, 3.1], COLORS.tabuaClara)
      b.pole(
        [bay.x - half, deckY + 1.05, outerZ],
        [bay.x + half, deckY + 1.05, outerZ],
        0.13,
      )
      b.pole(
        [bay.x - half, deckY + 0.5, outerZ],
        [bay.x + half, deckY + 0.5, outerZ],
        0.1,
        COLORS.varaEscura,
      )
      // Amarrações de corda nos nós poste × travessa.
      for (const dx of [-half, half]) {
        b.box(
          [bay.x + dx, deckY + 1.05, outerZ],
          [0.42, 0.34, 0.42],
          COLORS.amarracao,
        )
      }
    }
    // Escada de mão de dois montantes com degraus amarrados, a cada 3 vãos.
    if (index % 3 === 0) {
      const ladderX = bay.x + half + 0.9
      const footZ = bay.side * 17.6
      for (const dx of [-0.32, 0.32]) {
        b.pole(
          [ladderX + dx, GROUND_Y, footZ],
          [ladderX + dx, GROUND_Y + levels * deckStep + 0.5, outerZ + bay.side * 0.2],
          0.11,
        )
      }
      const rungs = levels * 5
      for (let r = 1; r <= rungs; r++) {
        const t = r / (rungs + 1)
        const y = GROUND_Y + t * levels * deckStep
        const z = footZ + (outerZ - footZ) * t
        b.pole([ladderX - 0.32, y, z], [ladderX + 0.32, y, z], 0.07, COLORS.varaEscura)
      }
    }
  })
}

/** Pátio de madeira: tábuas secando com espaçador, troncos, cavaletes. */
function buildWoodYard(b: LayoutBuilder, progress: number, q: number, rng: () => number) {
  const stock = woodStockFactor(progress)
  const stacks: Array<[number, number]> = [
    [24, 34],
    [40, 30],
    [52, 40],
    [30, 46],
    [64, 30],
  ]
  const activeStacks = Math.max(1, Math.round(stacks.length * q))
  stacks.slice(0, activeStacks).forEach(([cx, cz], stackIndex) => {
    const layers = Math.max(2, Math.round((5 + (stackIndex % 3)) * stock))
    for (let layer = 0; layer < layers; layer++) {
      const y = GROUND_Y + 0.28 + layer * 0.34
      for (let plank = 0; plank < 4; plank++) {
        b.box(
          [cx + (rng() - 0.5) * 0.3, y, cz - 0.95 + plank * 0.63],
          [7.5, 0.16, 0.55],
          plank % 2 ? COLORS.tabua : COLORS.tabuaClara,
        )
      }
      // Espaçadores da secagem (OFICIOS §2.1).
      if (layer < layers - 1) {
        for (const dx of [-3, 0, 3]) {
          b.box([cx + dx, y + 0.17, cz], [0.18, 0.18, 2.4], COLORS.varaEscura)
        }
      }
    }
    b.groundDisc(cx, cz + 2.6, 6, COLORS.serragem, rng() * 3)
  })

  // Pilha de troncos aguardando desdobro (arrastados, não carregados).
  const logRows = Math.max(1, Math.round(3 * stock))
  for (let row = 0; row < logRows; row++) {
    const count = 4 - row
    for (let i = 0; i < count; i++) {
      const z = 58 + row * 0.1 + i * 0.85 - row * 0.42
      const y = GROUND_Y + 0.42 + row * 0.72
      b.pole([18, y, z], [31, y, z], 0.78, COLORS.varaEscura)
    }
  }
  // Cavaletes de desdobro com tronco por cima (serra a dois, no puxão).
  for (const cx of [44, 50]) {
    for (const dz of [-0.8, 0.8]) {
      b.pole([cx - 0.7, GROUND_Y, 56 + dz], [cx, GROUND_Y + 1.15, 56], 0.14)
      b.pole([cx + 0.7, GROUND_Y, 56 + dz], [cx, GROUND_Y + 1.15, 56], 0.14)
    }
  }
  b.pole([41.5, GROUND_Y + 1.5, 56], [52.5, GROUND_Y + 1.5, 56], 0.62, COLORS.vara)
  b.groundDisc(47, 58.5, 7, COLORS.serragem, 0.4)
  // Tábuas encostadas esperando o enxó.
  for (let i = 0; i < Math.round(6 * q); i++) {
    const x = 58 + i * 0.75
    b.pole([x, GROUND_Y, 52.5], [x, GROUND_Y + 3.1, 51.2], 0.5, COLORS.tabua)
  }
}

/** Betume: potes escuros e caldeirão aquecido longe da madeira seca. */
function buildBitumen(b: LayoutBuilder, progress: number, q: number, rng: () => number) {
  const cx = 80
  const cz = 30
  const pots = Math.max(3, Math.round(16 * q * bitumenStockFactor(progress)))
  for (let i = 0; i < pots; i++) {
    const angle = rng() * Math.PI * 2
    const radius = 2.2 + rng() * 4.2
    b.jar(
      cx + Math.cos(angle) * radius,
      cz + Math.sin(angle) * radius * 0.8,
      0.85 + rng() * 0.5,
      COLORS.betume,
      0.92,
    )
  }
  // Fogo baixo com pedras, tripé de varas e caldeirão de barro por cima.
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2
    b.box(
      [cx + Math.cos(angle) * 1.05, GROUND_Y + 0.22, cz + Math.sin(angle) * 1.05],
      [0.55, 0.45, 0.5],
      COLORS.pedra,
      angle,
    )
  }
  b.fire(cx, cz, 0.95, GROUND_Y + 0.15)
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.5
    b.pole(
      [cx + Math.cos(angle) * 1.7, GROUND_Y, cz + Math.sin(angle) * 1.7],
      [cx, GROUND_Y + 2.5, cz],
      0.13,
    )
  }
  b.pole([cx, GROUND_Y + 2.5, cz], [cx, GROUND_Y + 1.75, cz], 0.07, COLORS.amarracao)
  b.add(
    "jarro",
    [cx, GROUND_Y + 0.85, cz],
    [1.35, 1.0, 1.35],
    COLORS.betume,
  )
  b.smoke(cx, GROUND_Y + 2.2, cz, 5)
}

/** Estoque de alimento: tulha elevada, jarros selados, feno e sacos. */
function buildFoodStore(b: LayoutBuilder, progress: number, q: number, rng: () => number) {
  const cx = -94
  const cz = 52
  // Cobertura de junco sobre postes, plataforma elevada do chão úmido.
  for (const [dx, dz] of [[-6, -4], [6, -4], [-6, 4], [6, 4]] as const) {
    b.post(cx + dx, cz + dz, GROUND_Y + 3.6, 0.24)
  }
  b.box([cx, GROUND_Y + 3.75, cz], [14.5, 0.28, 10.5], COLORS.junco, 0.02)
  b.box([cx, GROUND_Y + 0.55, cz], [13, 0.22, 9], COLORS.tabua)
  for (const [dx, dz] of [[-5.5, -3.5], [5.5, -3.5], [-5.5, 3.5], [5.5, 3.5]] as const) {
    b.post(cx + dx, cz + dz, GROUND_Y + 0.55, 0.3)
  }
  const jars = Math.max(6, Math.round(34 * q * foodStockFactor(progress)))
  for (let i = 0; i < jars; i++) {
    const col = i % 8
    const row = Math.floor(i / 8)
    const x = cx - 5.2 + col * 1.5 + (rng() - 0.5) * 0.2
    const z = cz - 3 + row * 1.7
    const height = 1.15 + rng() * 0.45
    b.add("jarro", [x, GROUND_Y + 0.66, z], [height * 0.8, height, height * 0.8],
      i % 3 ? COLORS.jarro : COLORS.jarroClaro)
    // Selo de barro na boca: jarro fechado se lê de longe (OFICIOS §8.2).
    if (i % 4 !== 3) {
      b.add("vara", [x, GROUND_Y + 0.66 + height * 1.02, z], [0.52, 0.1, 0.52], COLORS.selo)
    }
  }
  // Sacos de grão/leguminosa e fardos de feno ao lado (sem vinho/carne).
  const sacks = Math.round(8 * q * foodStockFactor(progress))
  for (let i = 0; i < sacks; i++) {
    b.jar(cx - 9.5 + (i % 4) * 1.3, cz + 5.5 + Math.floor(i / 4) * 1.4,
      0.95, i % 2 ? COLORS.linho : COLORS.la, 0.95)
  }
  const bales = Math.round(6 * q)
  for (let i = 0; i < bales; i++) {
    const x = cx + 9 + (i % 3) * 1.7
    const z = cz - 2 + Math.floor(i / 3) * 1.8
    b.pole([x - 0.8, GROUND_Y + 0.55, z], [x + 0.8, GROUND_Y + 0.55, z], 1.05, COLORS.feno)
  }
}

/** Forja simples de bronze: fole de couro, bigorna-bloco, têmpera. */
function buildForge(b: LayoutBuilder, q: number) {
  const cx = 60
  const cz = 68
  for (const [dx, dz] of [[-4.5, -3.5], [4.5, -3.5], [-4.5, 3.5], [4.5, 3.5]] as const) {
    b.post(cx + dx, cz + dz, GROUND_Y + 3.3, 0.22)
  }
  b.box([cx, GROUND_Y + 3.45, cz], [11, 0.24, 9], COLORS.junco, -0.03)
  // Fornalha baixa de barro em U, aberta para o ferreiro.
  b.box([cx - 1.6, GROUND_Y + 0.55, cz], [0.7, 1.1, 2.6], COLORS.barroEscuro)
  b.box([cx + 1.6, GROUND_Y + 0.55, cz], [0.7, 1.1, 2.6], COLORS.barroEscuro)
  b.box([cx, GROUND_Y + 0.55, cz - 1.15], [3.9, 1.1, 0.7], COLORS.barro)
  b.cone(cx, cz + 0.2, 1.7, 0.55, COLORS.carvao, GROUND_Y + 0.35)
  b.fire(cx, cz + 0.2, 1.05, GROUND_Y + 0.6)
  b.smoke(cx, GROUND_Y + 2.6, cz, 6)
  // Fole de couro: duas tábuas em cunha com bico de barro.
  b.box([cx - 3.1, GROUND_Y + 0.75, cz + 0.4], [1.9, 0.14, 1.1], COLORS.tabua, 0.2)
  b.box([cx - 3.1, GROUND_Y + 1.15, cz + 0.4], [1.9, 0.14, 1.1], COLORS.la, 0.2)
  b.pole([cx - 2.2, GROUND_Y + 0.95, cz + 0.3], [cx - 1.2, GROUND_Y + 0.8, cz + 0.2], 0.16, COLORS.jarro)
  // Bigorna-bloco de pedra com peça de bronze, jarro de têmpera ao lado.
  b.box([cx + 3, GROUND_Y + 0.45, cz + 1.2], [1.1, 0.9, 1.1], COLORS.pedra)
  b.box([cx + 3, GROUND_Y + 0.98, cz + 1.2], [0.85, 0.16, 0.4], COLORS.bronze, 0.4)
  b.jar(cx + 4.3, cz + 2.2, 0.95, COLORS.jarro)
  // Monte de carvão vegetal e lenha (combustível da forja, OFICIOS §7).
  b.cone(cx - 4, cz - 2.6, 2.6, 1.3, COLORS.carvao)
  const logs = Math.round(5 * q)
  for (let i = 0; i < logs; i++) {
    b.pole(
      [cx + 2.6, GROUND_Y + 0.25 + (i > 2 ? 0.45 : 0), cz - 3 + (i % 3) * 0.55],
      [cx + 5.4, GROUND_Y + 0.25 + (i > 2 ? 0.45 : 0), cz - 3 + (i % 3) * 0.55],
      0.42,
      COLORS.varaEscura,
    )
  }
}

/** Poço com travessa, corda e balde; cocho e jarros ao lado. */
function buildWell(b: LayoutBuilder) {
  const cx = 6
  const cz = 76
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2
    b.box(
      [cx + Math.cos(angle) * 1.35, GROUND_Y + 0.45, cz + Math.sin(angle) * 1.35],
      [0.95, 0.9, 0.55],
      i % 2 ? COLORS.pedra : COLORS.barroEscuro,
      -angle,
    )
  }
  b.post(cx - 1.8, cz, GROUND_Y + 2.7, 0.2)
  b.post(cx + 1.8, cz, GROUND_Y + 2.7, 0.2)
  b.pole([cx - 2, GROUND_Y + 2.6, cz], [cx + 2, GROUND_Y + 2.6, cz], 0.18)
  b.pole([cx, GROUND_Y + 2.6, cz], [cx, GROUND_Y + 1.25, cz], 0.06, COLORS.amarracao)
  b.add("jarro", [cx, GROUND_Y + 0.55, cz], [0.62, 0.7, 0.62], COLORS.varaEscura)
  // Cocho para os animais e jarros esperando.
  b.box([cx + 4.2, GROUND_Y + 0.35, cz + 1], [3.2, 0.7, 0.9], COLORS.tabua)
  b.box([cx + 4.2, GROUND_Y + 0.68, cz + 1], [2.9, 0.08, 0.62], "#4d6b63")
  b.jar(cx - 3.4, cz + 1.6, 1.05, COLORS.jarroClaro)
  b.jar(cx - 2.3, cz + 2.1, 0.9, COLORS.jarro)
}

/** Casa de barro de pátio: telhado plano de vigas e junco, porta baixa. */
function buildHouse(
  b: LayoutBuilder,
  cx: number,
  cz: number,
  rotY: number,
  width: number,
  rng: () => number,
) {
  const depth = width * 0.78
  const wallH = 2.7
  const cos = Math.cos(rotY)
  const sin = Math.sin(rotY)
  const local = (lx: number, lz: number): [number, number] => [
    cx + lx * cos + lz * sin,
    cz - lx * sin + lz * cos,
  ]
  const wall = (lx: number, lz: number, sx: number, sz: number, color: string) => {
    const [x, z] = local(lx, lz)
    b.box([x, GROUND_Y + wallH / 2, z], [sx, wallH, sz], color, rotY)
  }
  wall(0, -depth / 2, width, 0.45, COLORS.barro) // fundo
  wall(-width / 2, 0, 0.45, depth, COLORS.barroClaro)
  wall(width / 2, 0, 0.45, depth, COLORS.barro)
  // Frente com porta baixa deslocada e janela pequena sem vidro.
  const doorX = -width * 0.22
  const leftW = doorX + width / 2 - 0.55
  const rightW = width / 2 - doorX - 0.55
  wall(-width / 2 + leftW / 2, depth / 2, leftW, 0.45, COLORS.barroClaro)
  wall(width / 2 - rightW / 2, depth / 2, rightW, 0.45, COLORS.barro)
  const [lintelX, lintelZ] = local(doorX, depth / 2)
  b.box([lintelX, GROUND_Y + 2.25, lintelZ], [1.35, 0.9, 0.45], COLORS.barro, rotY)
  const [winX, winZ] = local(width * 0.28, depth / 2 + 0.1)
  b.box([winX, GROUND_Y + 1.75, winZ], [0.7, 0.8, 0.18], COLORS.betume, rotY)
  // Telhado plano: vigas com pontas aparentes + esteira de junco e barro.
  const [roofX, roofZ] = local(0, 0)
  b.box([roofX, GROUND_Y + wallH + 0.18, roofZ], [width + 0.9, 0.3, depth + 0.9], COLORS.junco, rotY)
  const beams = Math.max(4, Math.round(width / 1.4))
  for (let i = 0; i < beams; i++) {
    const lx = -width / 2 + 0.6 + (i * (width - 1.2)) / Math.max(1, beams - 1)
    const [x1, z1] = local(lx, -depth / 2 - 0.55)
    const [x2, z2] = local(lx, depth / 2 + 0.55)
    b.pole([x1, GROUND_Y + wallH - 0.05, z1], [x2, GROUND_Y + wallH - 0.05, z2], 0.2, COLORS.varaEscura)
  }
  // Pátio: mureta baixa, jarros e monte de feno.
  const [yardX, yardZ] = local(width * 0.1, depth / 2 + 2.6)
  b.box([yardX, GROUND_Y + 0.5, yardZ], [width * 0.85, 1, 0.4], COLORS.barroEscuro, rotY)
  const [jarX, jarZ] = local(width / 2 + 0.9, depth / 2 - 0.6)
  b.jar(jarX, jarZ, 1.1, COLORS.jarro)
  const [hayX, hayZ] = local(-width / 2 - 1.6, depth / 2 + 1)
  b.cone(hayX, hayZ, 2.4 + rng(), 1.9, COLORS.feno)
}

/** Tenda de pelo de cabra sobre varas, com cordas e entrada escura. */
function buildTent(b: LayoutBuilder, cx: number, cz: number, rotY: number, size: number) {
  const height = size * 0.52
  b.add(
    "cone",
    [cx, GROUND_Y + height / 2, cz],
    [size, height, size * 0.86],
    COLORS.peloCabra,
    quatY(rotY),
  )
  b.post(cx, cz, GROUND_Y + height + 0.7, 0.14)
  for (let i = 0; i < 5; i++) {
    const angle = rotY + (i / 5) * Math.PI * 2 + 0.4
    b.pole(
      [cx + Math.cos(angle) * size * 0.32, GROUND_Y + height * 0.55, cz + Math.sin(angle) * size * 0.28],
      [cx + Math.cos(angle) * size * 0.62, GROUND_Y, cz + Math.sin(angle) * size * 0.55],
      0.05,
      COLORS.amarracao,
    )
  }
  const doorAngle = rotY + Math.PI / 2
  b.box(
    [cx + Math.cos(doorAngle) * size * 0.4, GROUND_Y + height * 0.32, cz + Math.sin(doorAngle) * size * 0.35],
    [1.1, height * 0.64, 0.16],
    COLORS.betume,
    -doorAngle + Math.PI / 2,
  )
  b.jar(cx + size * 0.55, cz + size * 0.3, 0.95, COLORS.jarroClaro)
}

/** Aldeia ao fundo + curral, eira e varal (sinais de vida, MUNDO §2.2). */
function buildVillage(b: LayoutBuilder, quality: EnvironmentQuality, rng: () => number) {
  const houses: Array<[number, number, number, number]> = [
    [-78, 112, 0.25, 8.5],
    [-58, 122, -0.15, 7.5],
    [-36, 108, 0.1, 9],
    [-14, 120, -0.3, 7],
    [8, 110, 0.2, 8],
    [30, 122, -0.1, 7.5],
    [52, 112, 0.35, 8.5],
    [-92, 126, 0.5, 7],
  ]
  const houseCount = quality === "baixa" ? 4 : quality === "media" ? 6 : 8
  houses.slice(0, houseCount).forEach(([x, z, rot, w], i) => {
    buildHouse(b, x, z, rot, w, rng)
    if (i % 3 === 0) b.smoke(x + w * 0.25, GROUND_Y + 3.6, z - 1, 5)
  })

  const tents: Array<[number, number, number, number]> = [
    [-68, 96, 0.4, 6.5],
    [-24, 96, -0.3, 7.5],
    [20, 98, 0.8, 6],
    [64, 100, -0.5, 7],
    [-100, 104, 0.1, 6],
    [44, 94, 0.2, 5.5],
    [-46, 100, 1.1, 5.5],
  ]
  const tentCount = quality === "baixa" ? 3 : quality === "media" ? 5 : 7
  tents.slice(0, tentCount).forEach(([x, z, rot, size]) => buildTent(b, x, z, rot, size))

  // Curral de cerca de galhos com cocho e feno.
  const corral = { x: 78, z: 96, w: 20, d: 13 }
  const fenceRun = (a: Vec3, c: Vec3) => {
    const len = Math.hypot(c[0] - a[0], c[2] - a[2])
    const posts = Math.max(2, Math.round(len / 2.6))
    for (let i = 0; i <= posts; i++) {
      const t = i / posts
      b.post(a[0] + (c[0] - a[0]) * t, a[2] + (c[2] - a[2]) * t, GROUND_Y + 1.25, 0.13)
    }
    for (const h of [0.55, 1.05]) {
      b.pole([a[0], GROUND_Y + h, a[2]], [c[0], GROUND_Y + h, c[2]], 0.09, COLORS.varaEscura)
    }
  }
  const { x, z, w, d } = corral
  fenceRun([x - w / 2, 0, z - d / 2], [x + w / 2, 0, z - d / 2])
  fenceRun([x - w / 2, 0, z + d / 2], [x + w / 2, 0, z + d / 2])
  fenceRun([x - w / 2, 0, z - d / 2], [x - w / 2, 0, z + d / 2])
  fenceRun([x + w / 2, 0, z - d / 2], [x + w / 2, 0, z + d / 2])
  b.cone(x - 5, z + 2, 3.4, 2.4, COLORS.feno)
  b.box([x + 4, GROUND_Y + 0.35, z - 2], [3.4, 0.7, 0.9], COLORS.tabua)

  // Eira de debulhar: disco claro com monte de grão.
  b.groundDisc(-52, 92, 11, COLORS.caminhoClaro, 0.3, 0.9)
  b.cone(-52, 92, 3, 1.5, COLORS.grao)

  // Varal de corda com panos de lã/linho entre duas casas.
  const lineA: Vec3 = [-44, GROUND_Y + 2.1, 104]
  const lineB: Vec3 = [-34, GROUND_Y + 2.1, 102]
  b.post(lineA[0], lineA[2], lineA[1] + 0.2, 0.12)
  b.post(lineB[0], lineB[2], lineB[1] + 0.2, 0.12)
  b.pole(lineA, lineB, 0.045, COLORS.amarracao)
  const clothColors = [COLORS.linho, COLORS.la, "#9a6a52", COLORS.linho]
  clothColors.forEach((color, i) => {
    const t = 0.18 + i * 0.21
    b.box(
      [lineA[0] + (lineB[0] - lineA[0]) * t, GROUND_Y + 1.55, lineA[2] + (lineB[2] - lineA[2]) * t],
      [1.25, 1.05, 0.06],
      color,
      Math.atan2(lineB[2] - lineA[2], lineB[0] - lineA[0]),
    )
  })
}

/** Caminhos batidos: aldeia ↔ canteiro, canteiro ↔ rio, canteiro ↔ mata. */
function buildPaths(b: LayoutBuilder, quality: EnvironmentQuality, rng: () => number) {
  const spacing = quality === "baixa" ? 5 : quality === "media" ? 4.2 : 3.6
  const trail = (points: Array<[number, number]>) => {
    for (let s = 0; s < points.length - 1; s++) {
      const [ax, az] = points[s]
      const [cx, cz] = points[s + 1]
      const len = Math.hypot(cx - ax, cz - az)
      const steps = Math.max(1, Math.round(len / spacing))
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps
        b.groundDisc(
          ax + (cx - ax) * t + (rng() - 0.5) * 0.8,
          az + (cz - az) * t + (rng() - 0.5) * 0.8,
          4.6 + rng() * 1.6,
          rng() < 0.5 ? COLORS.caminho : COLORS.caminhoClaro,
          Math.atan2(cz - az, cx - ax),
          0.62,
        )
      }
    }
  }
  // Termina ao sul da rampa, sem pisar nela.
  trail([[-38, 100], [-44, 78], [-46, 54]])
  trail([[72, 62], [98, 68], [124, 74]])
  trail([[-102, 62], [-128, 48], [-152, 34]])
}

/**
 * Layout completo do canteiro vivo. Determinístico por seed; o
 * progresso da obra (0–1) muda andaime e estoques, não a aldeia.
 */
export function buildCanteiroLayout(
  quality: EnvironmentQuality,
  workProgress: number,
  seed = 20250805,
): CanteiroPart[] {
  const progress = clamp01(workProgress)
  const q = quality === "baixa" ? 0.55 : quality === "media" ? 0.8 : 1
  const rng = makeRng(seed ^ 0x63616e74) // "cant"
  const b = new LayoutBuilder()
  buildScaffold(b, progress)
  buildWoodYard(b, progress, q, rng)
  buildBitumen(b, progress, q, rng)
  buildFoodStore(b, progress, q, rng)
  buildForge(b, q)
  buildWell(b)
  buildVillage(b, quality, rng)
  buildPaths(b, quality, rng)
  return b.parts
}
