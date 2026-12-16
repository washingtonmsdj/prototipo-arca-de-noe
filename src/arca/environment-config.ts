import { clamp01, smoothstep01, wrapHour } from "./environment-math"

export { clamp01 }
import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"

/**
 * Ambiente do canteiro da arca — configuração pura (sem Three.js).
 *
 * Bounds medidos nos GLBs de runtime (2026-12-15, ver docs/AMBIENTE.md):
 * - terreno-canteiro-v2: x ∈ [-210, 210], z ∈ [-161, 161], y ∈ [-3,7, 32]
 * - pátio de trabalho (berço/estoque/oficina): y ≈ -0,3, z até ~82
 * - rio de blocagem `Agua_Corrente_Blocagem`: x ∈ [137, 165], y ∈ [-2,5, -1,5]
 * - arca: 300 × 50 × 30 côvados centrada na origem — 135 × 22,5 × 13,5 m
 *   no côvado adotado de 0,45 m (faixa de interpretação 135–156 m de
 *   comprimento, BASE-BIBLICA §2.3); porta/rampa em x ≈ -55, z > 11
 *
 * O GLB do terreno já traz 380 árvores, 44 rochas e o rio dentro dos bounds.
 * Este módulo só posiciona o anel distante FORA do terreno, para fechar o
 * horizonte sem invadir arca, rampa, pátio ou rio.
 */

export const CANTEIRO_BOUNDS = {
  terrain: { minX: -210, maxX: 210, minZ: -161, maxZ: 161, minY: -3.7, maxY: 32 },
  /** Arca + rampa + pátio de trabalho: nada de vegetação aqui dentro. */
  exclusion: { minX: -125, maxX: 85, minZ: -45, maxZ: 95 },
  /** Corredor do rio (com margem): sem árvores, a água continua por ele. */
  river: { minX: 128, maxX: 174, surfaceY: -1.6, halfLength: 430 },
  /** Cota do disco de chão distante, abaixo do ponto mais baixo do GLB. */
  groundY: -3.9,
  groundRadius: 720,
} as const

export type EnvironmentQuality = "baixa" | "media" | "alta"

export const ENVIRONMENT_COUNTS: Record<
  EnvironmentQuality,
  { trees: number; rocks: number; hills: number }
> = {
  baixa: { trees: 320, rocks: 48, hills: 16 },
  media: { trees: 620, rocks: 84, hills: 22 },
  alta: { trees: 900, rocks: 120, hills: 28 },
}

/**
 * Lado do shadow map do sol por qualidade (Agente 1): o adaptativo
 * já descia densidade de decoração sob FPS baixo, mas a sombra
 * ficava em 2048² sempre — o maior custo de fill da cena não
 * aliviava. "alta" é identidade (2048, como sempre); média/baixa
 * cortam texels de sombra (4×/16× menos), nunca conteúdo: a
 * cobertura (±240 m) e quem projeta/recebe não mudam.
 */
export const ENVIRONMENT_SHADOW_MAP_SIZE: Record<EnvironmentQuality, number> = {
  baixa: 512,
  media: 1024,
  alta: 2048,
}

/** Meia-extensão (m) da câmera ortográfica de sombra do sol. */
export const ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT = 240

/**
 * Bias normal da sombra (Agente 1): a câmera cobre 480×480 m, então
 * o texel mede 0,23 m na alta (0,94 m na baixa) e, sem bias, o
 * receptor amostra a própria profundidade no texel vizinho — acne
 * em telhado/terreno com sol rasante. Meio texel ao longo da normal
 * limpa o acne sem descolar a sombra do pé (peter-panning fica
 * abaixo do tamanho do texel, invisível nessa escala). Escala com o
 * degrau adaptativo porque o texel cresce quando o mapa encolhe.
 */
export function environmentShadowNormalBias(
  quality: EnvironmentQuality,
): number {
  const texelMeters = (ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT * 2)
    / ENVIRONMENT_SHADOW_MAP_SIZE[quality]
  return texelMeters / 2
}

/**
 * Fator de névoa das águas (Agente 1): rio, lâmina do dilúvio e
 * detritos são ShaderMaterial próprio, sem o chunk de fog do
 * three — a cor saía saturada a qualquer distância, enquanto
 * chão/poças/lama (material padrão) enevoavam ao redor, e a ponta
 * do rio a 430 m recortava contra o horizonte. A mistura no GLSL
 * (`sceneFog`) usa esta mesma fórmula do chunk do three:
 * smoothstep(near, far, profundidade de vista).
 */
export function environmentFogFactor(
  depth: number,
  near: number,
  far: number,
): number {
  return smoothstep01(near, far, depth)
}

/** Triângulos por instância, das geometrias declaradas em environment-scene. */
export const ENVIRONMENT_TRIS = {
  sky: 528, // sphereGeometry 24×12
  ground: 48, // circleGeometry 48 segmentos
  river: 64, // planeGeometry 1×32
  trunk: 28, // cylinderGeometry 7 lados com tampas
  crown: 16, // coneGeometry 8 lados
  rock: 20, // icosahedronGeometry detalhe 0
  hill: 14, // coneGeometry 7 lados
} as const

export interface EnvironmentBudget {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
}

/** Orçamento medido por construção: 7 meshes instanciadas/únicas. */
export function environmentBudget(quality: EnvironmentQuality): EnvironmentBudget {
  const { trees, rocks, hills } = ENVIRONMENT_COUNTS[quality]
  const t = ENVIRONMENT_TRIS
  return {
    drawCalls: 7, // céu, chão, rio, troncos, copas, rochas, colinas
    // O anel fica fora da câmera de sombra (±240 m da ArcaScene): projetar
    // sombra dele seria custo sem pixel. Só recebe sombra.
    shadowDrawCalls: 0,
    triangles:
      t.sky + t.ground + t.river +
      trees * (t.trunk + t.crown) +
      rocks * t.rock +
      hills * t.hill,
  }
}

export interface PieceBudget<S, K extends string> extends EnvironmentBudget {
  pieces: number
  byKind: Record<K, number>
  state: S
}

/**
 * Orçamento medido das camadas de peças instanciadas por kind
 * (Agente 1): limpeza/colheita e semeadura/estoque carregavam
 * cópias idênticas desta contagem; aqui é a fonte única, mesma
 * régua — 1 draw call por kind presente, tecido (quad) fora do
 * shadow pass, triângulos pela tabela da camada.
 */
export function pieceBudgetOf<K extends string, P extends { kind: K }, S>(
  pieces: P[],
  visible: (piece: P) => boolean,
  state: S,
  tris: Record<K, number>,
): PieceBudget<S, K> {
  const kinds = Object.keys(tris) as K[]
  const byKind = Object.fromEntries(kinds.map((kind) => [kind, 0])) as Record<
    K,
    number
  >
  let count = 0
  for (const piece of pieces) {
    if (!visible(piece)) continue
    byKind[piece.kind]++
    count++
  }
  const present = kinds.filter((kind) => byKind[kind] > 0)
  return {
    drawCalls: present.length,
    shadowDrawCalls: present.filter((kind) => kind !== "tecido").length,
    triangles: present.reduce(
      (sum, kind) => sum + byKind[kind] * tris[kind],
      0,
    ),
    pieces: count,
    byKind,
    state,
  }
}

export interface ScatterInstance {
  x: number
  y: number
  z: number
  scale: number
  rotation: number
  /** 0 = mata clara, 1 = mata escura (mesma convenção de GeneratedEnvironment). */
  dark: boolean
}

function insideRect(x: number, z: number, r: { minX: number; maxX: number; minZ: number; maxZ: number }, margin = 0) {
  return x >= r.minX - margin && x <= r.maxX + margin && z >= r.minZ - margin && z <= r.maxZ + margin
}

/** Verdadeiro se o ponto pode receber vegetação distante. */
export function isPlantable(x: number, z: number): boolean {
  const b = CANTEIRO_BOUNDS
  if (insideRect(x, z, b.terrain, 14)) return false // dentro do GLB já há mata
  if (insideRect(x, z, b.exclusion)) return false
  if (x >= b.river.minX && x <= b.river.maxX) return false // corredor do rio
  const ellipse = (x / 400) ** 2 + (z / 335) ** 2
  return ellipse <= 1
}

/**
 * Anel de mata ao redor do canteiro, determinístico por seed.
 * Reusa o RNG do projeto (vendor/pilgrimage) em vez de importar
 * src/world/terrain.ts, que geraria o mundo-laboratório de 44 m junto.
 */
export function scatterVegetation(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { trees } = ENVIRONMENT_COUNTS[quality]
  const rng = makeRng(seed ^ 0x61726361) // "arca"
  const out: ScatterInstance[] = []
  let guard = trees * 40
  while (out.length < trees && guard-- > 0) {
    const angle = rng() * Math.PI * 2
    const ring = 0.62 + rng() * 0.38 // viés para a borda externa do anel
    const x = Math.cos(angle) * 400 * ring
    const z = Math.sin(angle) * 335 * ring
    if (!isPlantable(x, z)) continue
    out.push({
      x,
      y: CANTEIRO_BOUNDS.groundY,
      z,
      scale: 4 + rng() * 3.5, // copa+tronco ≈ 1,97×scale → árvores de 8–15 m
      rotation: rng() * Math.PI * 2,
      dark: rng() < 0.38,
    })
  }
  return out
}

export function scatterRocks(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { rocks } = ENVIRONMENT_COUNTS[quality]
  const rng = makeRng(seed ^ 0x726f6368) // "roch"
  const out: ScatterInstance[] = []
  let guard = rocks * 40
  while (out.length < rocks && guard-- > 0) {
    const angle = rng() * Math.PI * 2
    const ring = 0.58 + rng() * 0.42
    const x = Math.cos(angle) * 400 * ring
    const z = Math.sin(angle) * 335 * ring
    if (!isPlantable(x, z)) continue
    out.push({
      x,
      y: CANTEIRO_BOUNDS.groundY,
      z,
      scale: 1.2 + rng() * 3.4,
      rotation: rng() * Math.PI * 2,
      dark: false,
    })
  }
  return out
}

/** Colinas de horizonte, fora do anel de mata, para o céu não encostar no chão. */
export function scatterHills(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { hills } = ENVIRONMENT_COUNTS[quality]
  const rng = makeRng(seed ^ 0x636f6c69) // "coli"
  return Array.from({ length: hills }, (_, i) => {
    const angle = (i / hills) * Math.PI * 2 + rng() * 0.12
    return {
      x: Math.cos(angle) * (470 + rng() * 130),
      y: CANTEIRO_BOUNDS.groundY,
      z: Math.sin(angle) * (400 + rng() * 110),
      scale: 55 + rng() * 75,
      rotation: rng() * Math.PI * 2,
      dark: rng() < 0.5,
    }
  })
}

/* ------------------------------------------------------------------ */
/* Hora do dia: céu, névoa e luz saem da mesma paleta, sempre coerentes */
/* ------------------------------------------------------------------ */

export interface DayPalette {
  /** Hora do quadro-chave, 0–24. */
  hour: number
  skyTop: string
  skyHorizon: string
  fog: string
  fogNear: number
  fogFar: number
  sun: string
  sunIntensity: number
  hemisphereSky: string
  hemisphereGround: string
  hemisphereIntensity: number
  ambientIntensity: number
  ground: string
}

/**
 * Quadros-chave do dia. O de 10h reproduz a iluminação atual da ArcaScene
 * (fundo/névoa #aab5a1, sol [-90,170,120] intensidade 2,3) para a troca ser
 * visualmente neutra no horário padrão.
 */
export const DAY_KEYFRAMES: DayPalette[] = [
  // Rodada 9: noite fechada e crepúsculos ganham quadros próprios.
  // O quadro das 10h segue intocado — padrão visual das rodadas 1–8.
  { hour: 0, skyTop: "#0b1220", skyHorizon: "#1c2739", fog: "#1a2331", fogNear: 85, fogFar: 440, sun: "#aebfe0", sunIntensity: 0.28, hemisphereSky: "#4d5f82", hemisphereGround: "#24201c", hemisphereIntensity: 0.34, ambientIntensity: 0.2, ground: "#2e372a" },
  { hour: 4.8, skyTop: "#1d2942", skyHorizon: "#6f5a52", fog: "#4d4c4c", fogNear: 95, fogFar: 470, sun: "#d99a72", sunIntensity: 0.45, hemisphereSky: "#7183a5", hemisphereGround: "#382f27", hemisphereIntensity: 0.42, ambientIntensity: 0.27, ground: "#3a4434" },
  { hour: 5.5, skyTop: "#2e3a55", skyHorizon: "#c98a5e", fog: "#8d7a68", fogNear: 120, fogFar: 520, sun: "#ffb37a", sunIntensity: 0.9, hemisphereSky: "#93a7c9", hemisphereGround: "#4c4034", hemisphereIntensity: 0.55, ambientIntensity: 0.35, ground: "#4a5540" },
  { hour: 6.3, skyTop: "#5f7fa6", skyHorizon: "#e8a56b", fog: "#a58a72", fogNear: 140, fogFar: 560, sun: "#ffb37a", sunIntensity: 1.25, hemisphereSky: "#c9b8a8", hemisphereGround: "#574638", hemisphereIntensity: 0.72, ambientIntensity: 0.52, ground: "#525f42" },
  { hour: 8, skyTop: "#7fa8c9", skyHorizon: "#d9dfc4", fog: "#b3bda3", fogNear: 170, fogFar: 600, sun: "#ffe3b8", sunIntensity: 1.9, hemisphereSky: "#fff0d9", hemisphereGround: "#73604b", hemisphereIntensity: 0.95, ambientIntensity: 0.8, ground: "#5d6b4a" },
  { hour: 10, skyTop: "#8fb4cc", skyHorizon: "#cfd8bd", fog: "#aab5a1", fogNear: 190, fogFar: 620, sun: "#fff2dd", sunIntensity: 2.3, hemisphereSky: "#fff0d9", hemisphereGround: "#73604b", hemisphereIntensity: 1.1, ambientIntensity: 1.05, ground: "#647450" },
  { hour: 13, skyTop: "#7fb0d4", skyHorizon: "#d3dcbf", fog: "#adb9a4", fogNear: 200, fogFar: 640, sun: "#ffffff", sunIntensity: 2.5, hemisphereSky: "#fff4e0", hemisphereGround: "#77634c", hemisphereIntensity: 1.15, ambientIntensity: 1.1, ground: "#677653" },
  { hour: 17.5, skyTop: "#7d9cc0", skyHorizon: "#e8cf9f", fog: "#b8ab8d", fogNear: 160, fogFar: 580, sun: "#ffd9a0", sunIntensity: 1.8, hemisphereSky: "#ffe9c9", hemisphereGround: "#6d563d", hemisphereIntensity: 0.9, ambientIntensity: 0.75, ground: "#5f6a45" },
  { hour: 18.6, skyTop: "#5a6488", skyHorizon: "#ef8f4d", fog: "#9a7660", fogNear: 125, fogFar: 540, sun: "#ff8f4d", sunIntensity: 1.15, hemisphereSky: "#c4a58e", hemisphereGround: "#54402f", hemisphereIntensity: 0.7, ambientIntensity: 0.5, ground: "#545f40" },
  { hour: 19, skyTop: "#44506e", skyHorizon: "#e08a52", fog: "#8f7460", fogNear: 110, fogFar: 500, sun: "#ff9a55", sunIntensity: 1.0, hemisphereSky: "#a8a3c4", hemisphereGround: "#4a3a2c", hemisphereIntensity: 0.6, ambientIntensity: 0.4, ground: "#4c563e" },
  { hour: 20, skyTop: "#24314d", skyHorizon: "#7a5a63", fog: "#4d4653", fogNear: 100, fogFar: 485, sun: "#c7a3b8", sunIntensity: 0.5, hemisphereSky: "#6d7196", hemisphereGround: "#352c26", hemisphereIntensity: 0.48, ambientIntensity: 0.3, ground: "#3d4836" },
  { hour: 21, skyTop: "#131c2e", skyHorizon: "#2c3850", fog: "#232d3d", fogNear: 90, fogFar: 460, sun: "#b9c8e8", sunIntensity: 0.35, hemisphereSky: "#5a6d94", hemisphereGround: "#2c2620", hemisphereIntensity: 0.4, ambientIntensity: 0.25, ground: "#333d2e" },
]

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t))
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Paleta interpolada para qualquer hora (dá a volta no relógio). */
export function paletteAt(hour: number): DayPalette {
  const h = ((hour % 24) + 24) % 24
  const frames = DAY_KEYFRAMES
  let prev = frames[frames.length - 1]
  let next = frames[0]
  for (let i = 0; i < frames.length; i++) {
    if (h >= frames[i].hour) prev = frames[i]
    if (h < frames[i].hour) { next = frames[i]; break }
    if (i === frames.length - 1) next = frames[0]
  }
  const span = ((next.hour - prev.hour) % 24 + 24) % 24 || 24
  const t = (((h - prev.hour) % 24) + 24) % 24 / span
  return {
    hour: h,
    skyTop: mixHex(prev.skyTop, next.skyTop, t),
    skyHorizon: mixHex(prev.skyHorizon, next.skyHorizon, t),
    fog: mixHex(prev.fog, next.fog, t),
    fogNear: mix(prev.fogNear, next.fogNear, t),
    fogFar: mix(prev.fogFar, next.fogFar, t),
    sun: mixHex(prev.sun, next.sun, t),
    sunIntensity: mix(prev.sunIntensity, next.sunIntensity, t),
    hemisphereSky: mixHex(prev.hemisphereSky, next.hemisphereSky, t),
    hemisphereGround: mixHex(prev.hemisphereGround, next.hemisphereGround, t),
    hemisphereIntensity: mix(prev.hemisphereIntensity, next.hemisphereIntensity, t),
    ambientIntensity: mix(prev.ambientIntensity, next.ambientIntensity, t),
    ground: mixHex(prev.ground, next.ground, t),
  }
}

/**
 * Posição do sol (ou da lua, à noite) numa esfera de raio 420 m.
 * Às 10h cai perto do [-90, 170, 120] atual da ArcaScene, de propósito:
 * plugar o ambiente não muda a sombra que o dono já conhece.
 */
export function sunPositionAt(hour: number): [number, number, number] {
  const h = ((hour % 24) + 24) % 24
  const dayT = (h - 6) / 12 // 6h nasce, 18h se põe
  const azimuth = Math.PI * (0.78 - dayT * 0.5)
  const elevation = Math.sin(dayT * Math.PI) * 0.95 + 0.08
  const r = 420
  const y = Math.max(elevation, 0.12) * r * 0.5
  return [Math.cos(azimuth) * r * 0.55, y, Math.sin(azimuth) * r * 0.32 + 40]
}

/* ------------------------------------------------------------------ */
/* Clima (rodada 2): chuva se aproximando, combinável com a hora       */
/* ------------------------------------------------------------------ */


/**
 * Vento efetivo: sem prop explícita, o vento nasce da chuva se aproximando
 * (chuva 0 = copas paradas, visual da rodada 1). Com `windIntensity`
 * explícito, dá para ventar sem chover.
 */
export function effectiveWind(rainIntensity: number, windIntensity?: number): number {
  return clamp01(windIntensity ?? rainIntensity)
}

/** Instâncias de clima por qualidade (nuvens = puffs, chuva = gotas). */
export const WEATHER_COUNTS: Record<
  EnvironmentQuality,
  { cloudPuffs: number; rainDrops: number }
> = {
  baixa: { cloudPuffs: 90, rainDrops: 1500 },
  media: { cloudPuffs: 140, rainDrops: 3000 },
  alta: { cloudPuffs: 200, rainDrops: 5000 },
}

export const WEATHER_TRIS = {
  cloudPuff: 20, // icosahedronGeometry detalhe 0
  rainDrop: 2, // planeGeometry 1×1 (risco billboard no shader)
} as const

/**
 * Nuvens chegam antes da chuva: cobertura satura já em chuva ≈ 0,63,
 * enquanto as gotas crescem linearmente com a intensidade.
 */
export function activeCloudPuffs(quality: EnvironmentQuality, rainIntensity: number): number {
  const rain = clamp01(rainIntensity)
  if (rain === 0) return 0
  return Math.ceil(WEATHER_COUNTS[quality].cloudPuffs * Math.min(1, rain * 1.6))
}

export function activeRainDrops(quality: EnvironmentQuality, rainIntensity: number): number {
  return Math.ceil(WEATHER_COUNTS[quality].rainDrops * clamp01(rainIntensity))
}

/**
 * Orçamento com clima. Chuva 0 devolve EXATAMENTE o orçamento da rodada 1
 * (nuvens/chuva nem são desenhadas); chuva > 0 soma 2 draw calls
 * (nuvens instanciadas + chuva instanciada) e os tris ativos.
 * O vento nas copas é shader no material existente: 0 draw calls.
 */
export function environmentWeatherBudget(
  quality: EnvironmentQuality,
  rainIntensity: number,
): EnvironmentBudget & { cloudPuffs: number; rainDrops: number } {
  const base = environmentBudget(quality)
  const cloudPuffs = activeCloudPuffs(quality, rainIntensity)
  const rainDrops = activeRainDrops(quality, rainIntensity)
  return {
    drawCalls: base.drawCalls + (clamp01(rainIntensity) > 0 ? 2 : 0),
    shadowDrawCalls: base.shadowDrawCalls,
    triangles: base.triangles + cloudPuffs * WEATHER_TRIS.cloudPuff + rainDrops * WEATHER_TRIS.rainDrop,
    cloudPuffs,
    rainDrops,
  }
}

/**
 * Paleta com chuva se aproximando: céu escurece para cinza-azulado,
 * névoa fecha, sol enfraquece. Chuva 0 devolve a paleta intacta
 * (mesma referência), para o padrão ser a rodada 1 sem diferença.
 */
export function paletteWithRain(palette: DayPalette, rainIntensity: number): DayPalette {
  const rain = clamp01(rainIntensity)
  if (rain === 0) return palette
  const storm = "#4b5560"
  const stormDark = "#333c46"
  return {
    ...palette,
    skyTop: mixHex(palette.skyTop, stormDark, rain * 0.85),
    skyHorizon: mixHex(palette.skyHorizon, storm, rain * 0.8),
    fog: mixHex(palette.fog, "#5d666e", rain * 0.75),
    fogNear: Math.max(35, palette.fogNear * (1 - rain * 0.62)),
    fogFar: Math.max(190, palette.fogFar * (1 - rain * 0.68)),
    sun: mixHex(palette.sun, "#aeb8c2", rain * 0.7),
    sunIntensity: palette.sunIntensity * (1 - rain * 0.72),
    hemisphereSky: mixHex(palette.hemisphereSky, "#8d99a6", rain * 0.7),
    hemisphereGround: mixHex(palette.hemisphereGround, "#45423c", rain * 0.5),
    hemisphereIntensity: palette.hemisphereIntensity * (1 - rain * 0.3),
    ambientIntensity: palette.ambientIntensity * (1 - rain * 0.25),
    ground: mixHex(palette.ground, "#3f4a3c", rain * 0.45),
  }
}

/**
 * Puffs de nuvem determinísticos: aglomerados achatados a 150–235 m,
 * sobre o canteiro e o anel. `dark` marca o puff mais carregado (base
 * escura da nuvem); a cena mistura as duas cores pelo material.
 */
export function scatterClouds(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { cloudPuffs } = WEATHER_COUNTS[quality]
  const rng = makeRng(seed ^ 0x6e757665) // "nuve"
  const clusters = Math.max(8, Math.round(cloudPuffs / 9))
  const centers = Array.from({ length: clusters }, () => {
    const angle = rng() * Math.PI * 2
    const radius = 120 + rng() * 480
    return {
      x: Math.cos(angle) * radius,
      y: 150 + rng() * 85,
      z: Math.sin(angle) * radius * 0.85,
    }
  })
  return Array.from({ length: cloudPuffs }, (_, i) => {
    const c = centers[i % clusters]
    const spread = 26 + rng() * 55
    return {
      x: c.x + (rng() - 0.5) * spread * 2,
      y: c.y + (rng() - 0.5) * 16,
      z: c.z + (rng() - 0.5) * spread * 1.2,
      scale: 22 + rng() * 46, // puff de 22–68 m, achatado na cena
      rotation: rng() * Math.PI * 2,
      dark: rng() < 0.45,
    }
  })
}

/**
 * Gotas determinísticas num cilindro r=120 m sobre arca/canteiro,
 * y 0–55 m. A queda e o wrap são no shader; aqui só a posição-base.
 */
export function scatterRain(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { rainDrops } = WEATHER_COUNTS[quality]
  const rng = makeRng(seed ^ 0x63687576) // "chuv"
  return Array.from({ length: rainDrops }, () => {
    const angle = rng() * Math.PI * 2
    const radius = Math.sqrt(rng()) * 120
    return {
      x: Math.cos(angle) * radius,
      y: rng() * 55,
      z: Math.sin(angle) * radius,
      scale: 0.7 + rng() * 0.7,
      rotation: rng() * Math.PI * 2,
      dark: false,
    }
  })
}

/* ------------------------------------------------------------------ */
/* Águas do relato (rodada 3): floodLevel 0–1, só visual              */
/* ------------------------------------------------------------------ */

/**
 * Gn 7:11 descreve a água vindo de duas direções: de cima ("janelas dos
 * céus", aqui é o rainIntensity da rodada 2) e de baixo ("fontes do grande
 * abismo", aqui é o floodLevel subindo do rio e do chão). O nível é
 * normalizado e visual: quem decide cronologia (40 dias de chuva dentro
 * dos 150 de águas prevalecentes, Gn 7:12/7:24) é o núcleo de gameplay
 * (frente 4); este módulo só traduz nível → cota/largura/contagens.
 * Não é a cota literal de 15 côvados acima dos montes (Gn 7:20): em 1 as
 * águas prevalecem ao redor do casco, e flutuar a arca é decisão de
 * gameplay/integração, não deste componente.
 */
export type FloodStage =
  | "seco"
  | "rio-subindo"
  | "transbordando"
  | "lamina-no-canteiro"
  | "aguas-prevalecem"

export function floodStage(floodLevel: number): FloodStage {
  const level = clamp01(floodLevel)
  if (level === 0) return "seco"
  if (level < 0.28) return "rio-subindo"
  if (level < 0.5) return "transbordando"
  if (level < 0.82) return "lamina-no-canteiro"
  return "aguas-prevalecem"
}

/**
 * Cota da superfície da água. Em 0 é a cota atual do rio (-1,6 m, visual
 * da rodada 1); ~0,28 alcança a margem/pátio (y ≈ -0,3); ~0,5 já é lâmina
 * sobre o pátio; em 1 prevalece a 5,6 m ao redor do casco. Curva suave
 * (expoente 1,35) para o começo ser rio enchendo, não parede de água.
 */
export function floodSurfaceY(floodLevel: number): number {
  const level = clamp01(floodLevel)
  return CANTEIRO_BOUNDS.river.surfaceY + Math.pow(level, 1.35) * 7.2
}

/**
 * Largura do rio ao transbordar: a margem leste fica fixa e a água avança
 * para oeste, em direção ao canteiro. Em 1, a borda oeste chega a x ≈ 27.
 */
export function floodRiverWidth(floodLevel: number): number {
  const base = CANTEIRO_BOUNDS.river.maxX - CANTEIRO_BOUNDS.river.minX
  return base * (1 + clamp01(floodLevel) * 2.2)
}

export const FLOOD_COUNTS: Record<
  EnvironmentQuality,
  { puddles: number; debris: number; mudPatches: number }
> = {
  baixa: { puddles: 60, debris: 40, mudPatches: 60 },
  media: { puddles: 100, debris: 80, mudPatches: 100 },
  alta: { puddles: 140, debris: 120, mudPatches: 140 },
}

export const FLOOD_TRIS = {
  sheet: 24 * 24 * 2, // planeGeometry 24×24 (ondas no shader)
  puddle: 16, // circleGeometry 16 segmentos
  debris: 12, // boxGeometry (tábua/tronco à deriva)
  mudPatch: 16, // circleGeometry 16 segmentos
} as const

/** Poças aparecem cedo (antes da lâmina) e saturam em nível ≈ 0,45. */
export function activePuddles(quality: EnvironmentQuality, floodLevel: number): number {
  const level = clamp01(floodLevel)
  if (level === 0) return 0
  return Math.ceil(FLOOD_COUNTS[quality].puddles * Math.min(1, level / 0.45))
}

/** Detritos só depois que o rio transborda (nível > 0,3). */
export function activeDebris(quality: EnvironmentQuality, floodLevel: number): number {
  const level = clamp01(floodLevel)
  if (level <= 0.3) return 0
  return Math.ceil(FLOOD_COUNTS[quality].debris * Math.min(1, (level - 0.3) / 0.5))
}

/**
 * Lama do recuo: 0 enquanto a água sobe ou está no pico; cresce conforme
 * o nível cai abaixo do pico já visto. Quem guarda o pico é a cena
 * (ref), aqui é só a conta pura e testável.
 */
export function mudFactor(peakLevel: number, floodLevel: number): number {
  const peak = clamp01(peakLevel)
  const level = clamp01(floodLevel)
  if (peak === 0 || level >= peak) return 0
  return clamp01((peak - level) * 2.2)
}

/**
 * Orçamento com águas. Nível 0 (e sem lama de recuo) devolve EXATAMENTE
 * o orçamento de clima/rodada 1: lâmina, poças, detritos e lama nem são
 * desenhados. Com água ou lama, +4 draw calls instanciados/únicos.
 */
export function environmentFloodBudget(
  quality: EnvironmentQuality,
  rainIntensity: number,
  floodLevel: number,
  mud = 0,
): ReturnType<typeof environmentWeatherBudget> & {
  puddles: number
  debris: number
  mudPatches: number
} {
  const base = environmentWeatherBudget(quality, rainIntensity)
  const level = clamp01(floodLevel)
  const wet = clamp01(mud)
  const puddles = activePuddles(quality, level)
  const debris = activeDebris(quality, level)
  const mudPatches = wet > 0 ? FLOOD_COUNTS[quality].mudPatches : 0
  const active = level > 0 || wet > 0
  return {
    ...base,
    drawCalls: base.drawCalls + (active ? 4 : 0),
    shadowDrawCalls: base.shadowDrawCalls,
    triangles:
      base.triangles +
      (active ? FLOOD_TRIS.sheet : 0) +
      puddles * FLOOD_TRIS.puddle +
      debris * FLOOD_TRIS.debris +
      mudPatches * FLOOD_TRIS.mudPatch,
    puddles,
    debris,
    mudPatches,
  }
}

/** Casco da arca + rampa: poça, lama e detrito nunca nascem aqui dentro. */
export function isFloodScatterClear(x: number, z: number): boolean {
  const insideHull = Math.abs(x) < 70 && Math.abs(z) < 14
  const onRamp = x >= -63 && x <= -47 && z >= 10 && z <= 46
  return !insideHull && !onRamp
}

/**
 * Poças no pátio de trabalho (y ≈ -0,3 no GLB; disco a -0,18 para não
 * brigar com o chão), fora do casco e do corredor da rampa.
 */
export function scatterPuddles(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { puddles } = FLOOD_COUNTS[quality]
  const rng = makeRng(seed ^ 0x706f6361) // "poca"
  const out: ScatterInstance[] = []
  let guard = puddles * 40
  while (out.length < puddles && guard-- > 0) {
    const x = -115 + rng() * 195 // -115…80, pátio e entorno oeste/leste
    const z = -40 + rng() * 130 // -40…90
    if (!isFloodScatterClear(x, z)) continue
    out.push({
      x,
      y: -0.18,
      z,
      scale: 1.6 + rng() * 4.2, // poça de 3–12 m de diâmetro
      rotation: rng() * Math.PI * 2,
      dark: rng() < 0.4,
    })
  }
  return out
}

/**
 * Manchas de lama/margem molhada do recuo: mesmo pátio das poças mais a
 * margem oeste do rio, onde a água esteve e baixou.
 */
export function scatterMud(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { mudPatches } = FLOOD_COUNTS[quality]
  const rng = makeRng(seed ^ 0x6c616d61) // "lama"
  const out: ScatterInstance[] = []
  let guard = mudPatches * 40
  while (out.length < mudPatches && guard-- > 0) {
    const nearRiver = rng() < 0.35
    const x = nearRiver ? 95 + rng() * 55 : -115 + rng() * 195
    const z = -60 + rng() * 170
    if (!isFloodScatterClear(x, z)) continue
    out.push({
      x,
      y: -0.16,
      z,
      scale: 2.2 + rng() * 5.5,
      rotation: rng() * Math.PI * 2,
      dark: rng() < 0.5,
    })
  }
  return out
}

/**
 * Detritos à deriva (tábuas/troncos): nascem no corredor do rio e nas
 * planícies leste/oeste, nunca na faixa do casco — a deriva é em +z com
 * wrap no shader, então x fixo fora do casco garante que nada atravessa
 * a arca. `y` é ignorado na cena (flutua na cota da superfície).
 */
export function scatterDebris(quality: EnvironmentQuality, seed = 20250805): ScatterInstance[] {
  const { debris } = FLOOD_COUNTS[quality]
  const rng = makeRng(seed ^ 0x64657472) // "detr"
  return Array.from({ length: debris }, () => {
    const lane = rng()
    const x =
      lane < 0.55
        ? 132 + rng() * 38 // corredor do rio
        : lane < 0.8
          ? 88 + rng() * 105 // planície leste
          : -200 + rng() * 112 // planície oeste
    return {
      x,
      y: 0,
      z: -210 + rng() * 420,
      scale: 1.4 + rng() * 3.2, // tábua/tronco de ~1,4–4,6 m
      rotation: rng() * Math.PI * 2,
      dark: rng() < 0.5,
    }
  })
}

/* ------------------------------------------------------------------ */
/* Epílogo visual (rodada 4): arco, luz pós-chuva, terra secando, ave  */
/* ------------------------------------------------------------------ */

/**
 * Gn 8–9, na ordem do texto: vento e águas baixando (8:1), corvo e pomba
 * de sete em sete dias — volta, volta com ramo de oliveira, não volta
 * (8:6–12), terra seca à vista (8:13–14) e, depois da saída e do altar,
 * o arco nas nuvens como sinal da aliança (9:8–17). Aqui é só a tradução
 * visual por props: quem decide quando cada beat acontece é o gameplay.
 * O arco é dado, não conquistado (docs/BASE-BIBLICA.md §1.5): intensidade
 * é apresentação, não recompensa nem sistema farmável.
 */

/**
 * Luz pós-chuva: ar limpo e névoa abrindo. Intensidade 0 devolve a
 * paleta intacta (mesma referência); em 1, névoa bem mais longe, céu
 * lavado de azul, sol mais quente e presente. Combinável com a hora e
 * com rainIntensity (o epílogo normalmente roda com chuva 0).
 */
export function paletteAfterRain(palette: DayPalette, clearingIntensity: number): DayPalette {
  const clearing = clamp01(clearingIntensity)
  if (clearing === 0) return palette
  return {
    ...palette,
    skyTop: mixHex(palette.skyTop, "#6fa8cf", clearing * 0.65),
    skyHorizon: mixHex(palette.skyHorizon, "#e9e4c8", clearing * 0.55),
    fog: mixHex(palette.fog, "#c3cdb4", clearing * 0.6),
    fogNear: palette.fogNear * (1 + clearing * 0.9),
    fogFar: palette.fogFar * (1 + clearing * 0.75),
    sun: mixHex(palette.sun, "#ffd9a3", clearing * 0.6),
    sunIntensity: palette.sunIntensity * (1 + clearing * 0.18),
    hemisphereSky: mixHex(palette.hemisphereSky, "#eaf2ff", clearing * 0.5),
    hemisphereIntensity: palette.hemisphereIntensity * (1 + clearing * 0.12),
    ambientIntensity: palette.ambientIntensity * (1 + clearing * 0.08),
    ground: mixHex(palette.ground, "#6d7f4e", clearing * 0.35),
  }
}

/**
 * Sol baixo do pós-chuva: a elevação desce em direção ao dourado sem
 * mudar o azimute da hora. Intensidade 0 = posição original exata.
 */
export function sunPositionAfterRain(
  hour: number,
  clearingIntensity: number,
): [number, number, number] {
  const [x, y, z] = sunPositionAt(hour)
  const clearing = clamp01(clearingIntensity)
  if (clearing === 0) return [x, y, z]
  const lowY = 62 // sol baixo, mas ainda acima das colinas do horizonte
  return [x, y + (Math.min(y, lowY) - y) * clearing, z]
}

/**
 * Terra secando e verdejando após o recuo (Gn 8:13–14): a cor do chão
 * sai do marrom de lama para terra seca e depois verde novo.
 * Intensidade 0 devolve a cor original; a cena também apaga lama/poças
 * e tinge copas/colinas na mesma proporção.
 */
export function groundColorDrying(ground: string, dryingIntensity: number): string {
  const drying = clamp01(dryingIntensity)
  if (drying === 0) return ground
  const dryEarth = mixHex(ground, "#8a7a52", Math.min(1, drying * 1.6))
  return mixHex(dryEarth, "#5d7a3e", Math.max(0, drying - 0.35) / 0.65)
}

export const EPILOGUE_TRIS = {
  rainbow: 96 * 2, // anel próprio 96 segmentos (arco principal + secundário no shader)
  birdBody: 140, // sphereGeometry 10×7
  birdHead: 80, // sphereGeometry 8×6
  birdWing: 2, // planeGeometry 1×1, por asa
  birdTail: 2, // planeGeometry 1×1
  birdBranch: 24, // coneGeometry 6 lados (ramo de oliveira)
} as const

export type BirdFlightState =
  | "ausente"
  | "sai"
  | "volta"
  | "volta-com-ramo"
  | "nao-volta"

export type BirdKind = "pomba" | "corvo"

/** Duração de um voo completo (sai ou volta), em segundos. */
export const BIRD_FLIGHT_SECONDS = 14

/**
 * Ponto de partida: a abertura/faixa sob a cobertura (Gn 8:6), no costado
 * sul da arca. O texto não fixa o ponto exato da janela (ver
 * docs/BASE-BIBLICA.md §2) — aqui é leitura visual, não afirmação.
 */
export const BIRD_WINDOW: [number, number, number] = [-24, 11.6, 12.4]
const BIRD_FAR: [number, number, number] = [285, 92, -205]
const BIRD_CONTROL: [number, number, number] = [70, 58, 95]

export interface BirdPose {
  position: [number, number, number]
  /** Yaw em radianos, convenção atan2(dx, dz) do restante da cena. */
  heading: number
  /** Fase do bater de asas, 0–1 (a cena converte em ângulo). */
  flapPhase: number
  visible: boolean
  /** Ramo de oliveira no bico (só em volta-com-ramo, Gn 8:11). */
  branch: boolean
  /** 0–1; cai no fim de nao-volta, quando a ave some no horizonte. */
  opacity: number
}

function bezier(t: number): [number, number, number] {
  const u = 1 - t
  return [0, 1, 2].map(
    (i) => u * u * BIRD_WINDOW[i] + 2 * u * t * BIRD_CONTROL[i] + t * t * BIRD_FAR[i],
  ) as [number, number, number]
}

/**
 * Pose pura da ave para um estado e progresso 0–1 do voo. Sem lógica de
 * gameplay: "sai"/"nao-volta" percorrem a curva janela→horizonte,
 * "volta"/"volta-com-ramo" percorrem o caminho inverso e pousam na
 * abertura. Quem encadeia os estados (sete em sete dias) é o gameplay.
 */
export function birdPoseAt(state: BirdFlightState, progress: number): BirdPose {
  const t = clamp01(progress)
  if (state === "ausente") {
    return {
      position: BIRD_WINDOW,
      heading: 0,
      flapPhase: 0,
      visible: false,
      branch: false,
      opacity: 0,
    }
  }
  const returning = state === "volta" || state === "volta-com-ramo"
  const along = returning ? 1 - t : t
  // Ease suave nas pontas: sai devagar da abertura, pousa devagar.
  const eased = along * along * (3 - 2 * along)
  const position = bezier(eased)
  const ahead = bezier(Math.min(1, Math.max(0, eased + (returning ? -0.01 : 0.01))))
  const heading = Math.atan2(ahead[0] - position[0], ahead[2] - position[2])
  const landed = returning && t >= 1
  return {
    position,
    heading,
    flapPhase: landed ? 0 : (t * BIRD_FLIGHT_SECONDS * 2.6) % 1,
    visible: !(state === "nao-volta" && t >= 1),
    branch: state === "volta-com-ramo",
    opacity: state === "nao-volta" ? 1 - Math.max(0, (t - 0.8) / 0.2) : 1,
  }
}

/**
 * DepthWrite dos materiais da ave (Agente 1): as 6 peças são
 * transparentes p/ o fade do nao-volta, mas transparente escrevendo
 * profundidade recorta asa/corpo/cabeça um ao outro durante o
 * sumiço (a peça da frente grava o z e a de trás, já desenhada ou
 * não, some em bloco). Opacidade cheia escreve — oclusão exata
 * entre as peças, como hoje; qualquer fade desliga e a ordenação
 * trás→frente do three mistura. É estado de render, não define:
 * trocar por frame não recompila programa.
 */
export function birdDepthWrite(opacity: number): boolean {
  return opacity >= 0.999
}

/**
 * Orçamento do epílogo. Arco 0 + ave ausente devolve EXATAMENTE o
 * orçamento de águas/clima/rodada 1 (nada é desenhado). Arco > 0 soma
 * 1 draw call (anel com shader, arco secundário incluso); ave em voo
 * soma 6 (corpo, cabeça, 2 asas, cauda, ramo — teto, mesmo sem ramo).
 * Luz pós-chuva e terra secando são paleta/material: 0 draw calls.
 */
export function environmentEpilogueBudget(
  quality: EnvironmentQuality,
  rainIntensity: number,
  floodLevel: number,
  mud = 0,
  rainbowIntensity = 0,
  birdState: BirdFlightState = "ausente",
): ReturnType<typeof environmentFloodBudget> & { rainbow: boolean; bird: boolean } {
  const base = environmentFloodBudget(quality, rainIntensity, floodLevel, mud)
  const rainbow = clamp01(rainbowIntensity) > 0
  const bird = birdState !== "ausente"
  const birdTris =
    EPILOGUE_TRIS.birdBody +
    EPILOGUE_TRIS.birdHead +
    EPILOGUE_TRIS.birdWing * 2 +
    EPILOGUE_TRIS.birdTail +
    EPILOGUE_TRIS.birdBranch
  return {
    ...base,
    drawCalls: base.drawCalls + (rainbow ? 1 : 0) + (bird ? 6 : 0),
    triangles:
      base.triangles + (rainbow ? EPILOGUE_TRIS.rainbow : 0) + (bird ? birdTris : 0),
    rainbow,
    bird,
  }
}

/* ------------------------------------------------------------------ */
/* Estações do vale (rodada 8): inverno chuvoso ↔ verão seco           */
/* ------------------------------------------------------------------ */

/**
 * Gn 8:22 (T) promete a alternância — semeadura/colheita, frio/calor,
 * verão/inverno — sem descrever o calendário da obra. A forma concreta
 * aqui é o ano de duas estações do repertório do Crescente Fértil
 * (docs/MUNDO.md §6, camada I): primeiras chuvas, inverno frio e
 * chuvoso, primavera curta e verde, verão quente e seco. A divisão
 * rabínica em seis estações é tradição (R) e fica no códice, nunca
 * como calendário oficial da cena.
 *
 * A estação é só apresentação: quem decide quando ela vira e o efeito
 * mecânico leve (madeira úmida, betume, janela de corte — MUNDO §6.2)
 * é o núcleo de gameplay (frente 4). Aqui a prop traduz estação →
 * paleta, rio, mata, colinas e canteiro, sem presságio do dilúvio:
 * inverno chuvoso é inverno, não sinal de que "está chegando".
 * Padrão "neutra" (ou intensidade 0) é identidade exata com as
 * rodadas 1–7, travado por teste.
 */
export type ValleySeason =
  | "neutra"
  | "primeiras-chuvas"
  | "inverno-chuvoso"
  | "primavera"
  | "verao-seco"

export interface SeasonVisualState {
  season: ValleySeason
  /** Intensidade efetiva 0–1 (0 em "neutra"). */
  intensity: number
  /** Chão/margens encharcados, 0–1. */
  wetness: number
  /** Verde curto e intenso da primavera, 0–1. */
  greenness: number
  /** Capim dourado e poeira do verão seco, 0–1. */
  dryness: number
  /** Deslocamento sazonal da cota do rio, em metros (some com flood). */
  riverLevelOffset: number
  /** Largura do rio relativa ao normal (some com flood). */
  riverWidthScale: number
  /** Correnteza sazonal 0–1 (o flood manda quando sobe). */
  riverFlow: number
  /** Espuma sazonal 0–1. */
  riverFoam: number
  /** Cor-alvo do chão distante; null = não tinge. */
  groundTint: string | null
  /** Cor-alvo do céu; null = não tinge. */
  skyTint: string | null
  /** Multiplicador de cor das copas (instância × material). */
  crownTint: string
  /** Cor-alvo das colinas. */
  hillTint: string
  fogNearScale: number
  fogFarScale: number
  sunIntensityScale: number
  /** Sol baixo no inverno, alto no verão (multiplica a elevação). */
  sunElevationScale: number
  /** Lama/umidade sobre caminhos e barro do canteiro, 0–1. */
  canteiroWetness: number
  /** Poeira clara sobre caminhos e madeira do canteiro, 0–1. */
  canteiroDust: number
}

const NEUTRAL_SEASON: SeasonVisualState = {
  season: "neutra",
  intensity: 0,
  wetness: 0,
  greenness: 0,
  dryness: 0,
  riverLevelOffset: 0,
  riverWidthScale: 1,
  riverFlow: 0,
  riverFoam: 0,
  groundTint: null,
  skyTint: null,
  crownTint: "#ffffff",
  hillTint: "#51603f",
  fogNearScale: 1,
  fogFarScale: 1,
  sunIntensityScale: 1,
  sunElevationScale: 1,
  canteiroWetness: 0,
  canteiroDust: 0,
}

/** Valores de estação cheia (intensidade 1); a conta interpola até aqui. */
const SEASON_FULL: Record<Exclude<ValleySeason, "neutra">, SeasonVisualState> = {
  "primeiras-chuvas": {
    season: "primeiras-chuvas",
    intensity: 1,
    wetness: 0.45,
    greenness: 0.25,
    dryness: 0.1,
    riverLevelOffset: 0.25,
    riverWidthScale: 1.12,
    riverFlow: 0.25,
    riverFoam: 0.18,
    groundTint: "#6a5c42",
    skyTint: "#8d9aa8",
    crownTint: "#b9c69a",
    hillTint: "#5c6b45",
    fogNearScale: 0.92,
    fogFarScale: 0.94,
    sunIntensityScale: 0.94,
    sunElevationScale: 0.94,
    canteiroWetness: 0.45,
    canteiroDust: 0.1,
  },
  "inverno-chuvoso": {
    season: "inverno-chuvoso",
    intensity: 1,
    wetness: 1,
    greenness: 0.35,
    dryness: 0,
    riverLevelOffset: 0.75,
    riverWidthScale: 1.32,
    riverFlow: 0.65,
    riverFoam: 0.5,
    groundTint: "#4c4a38",
    skyTint: "#77879a",
    crownTint: "#9fb08d",
    hillTint: "#4d5c42",
    fogNearScale: 0.78,
    fogFarScale: 0.82,
    sunIntensityScale: 0.82,
    sunElevationScale: 0.82,
    canteiroWetness: 1,
    canteiroDust: 0,
  },
  primavera: {
    season: "primavera",
    intensity: 1,
    wetness: 0.35,
    greenness: 1,
    dryness: 0.15,
    riverLevelOffset: 0.45,
    riverWidthScale: 1.18,
    riverFlow: 0.4,
    riverFoam: 0.3,
    groundTint: "#5f7a42",
    skyTint: "#9fc4d8",
    crownTint: "#c9e6a3",
    hillTint: "#62804a",
    fogNearScale: 1.03,
    fogFarScale: 1.06,
    sunIntensityScale: 1.04,
    sunElevationScale: 1.02,
    canteiroWetness: 0.3,
    canteiroDust: 0.15,
  },
  "verao-seco": {
    season: "verao-seco",
    intensity: 1,
    wetness: 0,
    greenness: 0.1,
    dryness: 1,
    riverLevelOffset: -0.45,
    riverWidthScale: 0.78,
    riverFlow: 0.08,
    riverFoam: 0.05,
    groundTint: "#8a7a4e",
    skyTint: "#a8c8dc",
    crownTint: "#d8cf9a",
    hillTint: "#7d7a4d",
    fogNearScale: 1.08,
    fogFarScale: 1.12,
    sunIntensityScale: 1.1,
    sunElevationScale: 1.12,
    canteiroWetness: 0,
    canteiroDust: 1,
  },
}

/**
 * Estado visual puro da estação. "neutra" ou intensidade 0 devolve o
 * estado neutro exato (escalas 1, offsets 0, sem tingimento); os demais
 * valores interpolam linearmente com a intensidade, para o gameplay
 * poder atravessar a virada de estação sem salto.
 */
export function seasonVisualState(
  season: ValleySeason = "neutra",
  intensity = 1,
): SeasonVisualState {
  const t = clamp01(intensity)
  if (season === "neutra" || t === 0) return { ...NEUTRAL_SEASON }
  const full = SEASON_FULL[season]
  const lerp = (neutral: number, target: number) => neutral + (target - neutral) * t
  return {
    season,
    intensity: t,
    wetness: full.wetness * t,
    greenness: full.greenness * t,
    dryness: full.dryness * t,
    riverLevelOffset: full.riverLevelOffset * t,
    riverWidthScale: lerp(1, full.riverWidthScale),
    riverFlow: full.riverFlow * t,
    riverFoam: full.riverFoam * t,
    groundTint: full.groundTint,
    skyTint: full.skyTint,
    crownTint: mixHex("#ffffff", full.crownTint, t),
    hillTint: mixHex(NEUTRAL_SEASON.hillTint, full.hillTint, t),
    fogNearScale: lerp(1, full.fogNearScale),
    fogFarScale: lerp(1, full.fogFarScale),
    sunIntensityScale: lerp(1, full.sunIntensityScale),
    sunElevationScale: lerp(1, full.sunElevationScale),
    canteiroWetness: full.canteiroWetness * t,
    canteiroDust: full.canteiroDust * t,
  }
}

/**
 * Fase do ano 0–1 → estação, para o gameplay que já conta o ano em
 * fração (efeito mecânico leve decidido da frente 4, pergunta 6
 * aprovada pelo dono). O ano começa
 * nas primeiras chuvas (semeadura de outono, MUNDO §6.2) e dá a volta:
 * [0, 0,18) primeiras chuvas, [0,18, 0,45) inverno chuvoso,
 * [0,45, 0,68) primavera, [0,68, 1) verão seco.
 */
export function valleySeasonAt(yearPhase: number): Exclude<ValleySeason, "neutra"> {
  const phase = Math.round((((yearPhase % 1) + 1) % 1) * 1e9) / 1e9
  if (!Number.isFinite(phase) || phase < 0.18) return "primeiras-chuvas"
  if (phase < 0.45) return "inverno-chuvoso"
  if (phase < 0.68) return "primavera"
  return "verao-seco"
}

/**
 * Paleta com estação: céu, névoa, sol e chão acompanham o ano sem
 * apagar a hora do dia. Neutra/intensidade 0 devolve a paleta intacta
 * (mesma referência). Compõe com chuva e pós-chuva: a ordem na cena é
 * hora → estação → chuva → luz pós-chuva, então a tempestade do
 * dilúvio continua mandando sobre qualquer estação.
 */
export function paletteWithSeason(
  palette: DayPalette,
  season: ValleySeason = "neutra",
  intensity = 1,
): DayPalette {
  const state = seasonVisualState(season, intensity)
  if (state.intensity === 0) return palette
  const t = state.intensity
  return {
    ...palette,
    skyTop: state.skyTint ? mixHex(palette.skyTop, state.skyTint, t * 0.45) : palette.skyTop,
    skyHorizon: state.skyTint
      ? mixHex(palette.skyHorizon, state.skyTint, t * 0.3)
      : palette.skyHorizon,
    fogNear: Math.max(35, palette.fogNear * state.fogNearScale),
    fogFar: Math.max(190, palette.fogFar * state.fogFarScale),
    sunIntensity: palette.sunIntensity * state.sunIntensityScale,
    hemisphereIntensity: palette.hemisphereIntensity * (1 + (state.sunIntensityScale - 1) * 0.6),
    ground: state.groundTint ? mixHex(palette.ground, state.groundTint, t * 0.55) : palette.ground,
  }
}

/**
 * Sol da estação: baixo e dourado no inverno, alto e duro no verão
 * (MUNDO §6.3), sem mudar o azimute da hora. Neutra devolve a posição
 * original exata.
 */
export function sunPositionWithSeason(
  hour: number,
  season: ValleySeason = "neutra",
  intensity = 1,
): [number, number, number] {
  const [x, y, z] = sunPositionAt(hour)
  const state = seasonVisualState(season, intensity)
  if (state.intensity === 0) return [x, y, z]
  return [x, Math.max(24, y * state.sunElevationScale), z]
}

/**
 * Orçamento com estação: paleta, tingimento de material e transform
 * do rio — 0 draw calls e 0 tris novos sobre o orçamento do epílogo,
 * em qualquer estação/intensidade. Medido por construção e travado
 * por teste, como os demais orçamentos da lane.
 */
export function environmentSeasonBudget(
  quality: EnvironmentQuality,
  rainIntensity: number,
  floodLevel: number,
  mud = 0,
  rainbowIntensity = 0,
  birdState: BirdFlightState = "ausente",
  season: ValleySeason = "neutra",
  seasonIntensity = 1,
): ReturnType<typeof environmentEpilogueBudget> & { season: SeasonVisualState } {
  return {
    ...environmentEpilogueBudget(
      quality,
      rainIntensity,
      floodLevel,
      mud,
      rainbowIntensity,
      birdState,
    ),
    season: seasonVisualState(season, seasonIntensity),
  }
}

/* ------------------------------------------------------------------ */
/* Céu noturno e crepúsculos (rodada 9)                                */
/* ------------------------------------------------------------------ */

/**
 * A noite completa a hora do dia existente: estrelas, Via Láctea
 * discreta e lua nascem da mesma curva de escuridão, e amanhecer/
 * entardecer ganham brilho de horizonte concentrado no azimute do sol
 * (com o lado oposto em rosa-azulado fraco, o cinturão de Vênus).
 *
 * Padrão neutro travado: em pleno dia (inclui o padrão das 10h) todas
 * as visibilidades são 0 — nada é desenhado e o orçamento é o das
 * rodadas 1–8. `nightSkyIntensity = 0` desliga o céu noturno em
 * qualquer hora, sem tocar paleta nem luz. Chuva fecha o céu: com
 * chuva cheia as estrelas somem e a lua vira só um clarão difuso,
 * coerente com as nuvens da rodada 2.
 *
 * Sem presságio nem leitura astrológica: é o céu de uma noite sem
 * poluição luminosa sobre o vale (docs/MUNDO.md §6), apresentação.
 * Quem decide a hora continua sendo o gameplay/integração.
 */
export interface NightSkyState {
  hour: number
  /** Intensidade efetiva 0–1 da prop (0 = céu noturno desligado). */
  intensity: number
  /** Escuridão do céu 0–1: 0 de dia, 1 na noite fechada. */
  darkness: number
  /** Força do crepúsculo 0–1, com pico perto do nascer/pôr do sol. */
  twilight: number
  /** "amanhecer" antes do meio-dia, "entardecer" depois. */
  twilightKind: "amanhecer" | "entardecer"
  /** Cor do brilho de horizonte no azimute do sol. */
  horizonGlow: string
  /** Cor do lado oposto ao sol (cinturão de Vênus). */
  oppositeGlow: string
  starVisibility: number
  milkyWayVisibility: number
  moonVisibility: number
  /** Fase da lua 0–1: 0 nova, 0,5 cheia, 1 nova de novo. */
  moonPhase: number
  /** Fração iluminada do disco lunar, 0–1. */
  moonIllumination: number
  /** Posição da lua (mesma esfera de raio ~420 m do sol). */
  moonPosition: [number, number, number]
}

/**
 * Escuridão por hora: noite fechada das 21h às 4h30, amanhecer
 * clareando até ~6h50 e entardecer escurecendo desde ~17h50.
 * Em pleno dia é 0 exato — é o que trava o neutro das 10h.
 */
export function darknessAt(hour: number): number {
  const h = wrapHour(hour)
  if (h >= 21 || h <= 4.5) return 1
  if (h < 12) return 1 - smoothstep01(4.5, 6.85, h)
  return smoothstep01(17.85, 21, h)
}

/**
 * Crepúsculo por hora: pico no nascer (~6h15) e no pôr (~18h35) do
 * sol da cena (sunPositionAt nasce 6h, põe 18h), caindo para os dois
 * lados. De dia e na noite fechada é 0.
 */
export function twilightAt(hour: number): number {
  const h = wrapHour(hour)
  const dawn = Math.exp(-(((h - 6.25) / 0.95) ** 2))
  const dusk = Math.exp(-(((h - 18.6) / 1.05) ** 2))
  return clamp01(Math.max(dawn, dusk))
}

/**
 * Posição da lua: arco noturno espelhado ao do sol — nasce no
 * entardecer, cruza alto perto da meia-noite e desce no amanhecer.
 * A fase desloca o arco (lua nova acompanha o sol e some no brilho;
 * cheia nasce ao pôr do sol), como no céu real, sem efeméride.
 */
export function moonPositionAt(hour: number, moonPhase = 0.5): [number, number, number] {
  const h = wrapHour(hour)
  const phase = ((moonPhase % 1) + 1) % 1
  // Hora "lunar": a cheia (0,5) está no alto à meia-noite.
  const moonHour = wrapHour(h + (phase - 0.5) * 24)
  const nightT = ((moonHour + 6) % 24) / 12 // 18h nasce, 6h se põe
  const azimuth = Math.PI * (0.28 + nightT * 0.5)
  const elevation = Math.sin(nightT * Math.PI)
  const r = 420
  return [
    Math.cos(azimuth) * r * 0.55,
    Math.max(elevation, -0.25) * r * 0.52,
    Math.sin(azimuth) * r * 0.32 - 60,
  ]
}

/** Fração iluminada do disco: 0 na nova, 1 na cheia. */
export function moonIlluminationAt(moonPhase = 0.5): number {
  const phase = ((moonPhase % 1) + 1) % 1
  return (1 - Math.cos(phase * Math.PI * 2)) / 2
}

/**
 * Estado puro do céu noturno para uma hora. Intensidade 0 ou pleno
 * dia devolvem visibilidades 0 exatas (neutro travado). A chuva
 * apaga estrelas/Via Láctea e reduz a lua a clarão; a lua cheia
 * clareia o céu e lava as estrelas fracas, como no céu real.
 */
export function nightSkyStateAt(
  hour: number,
  intensity = 1,
  rainIntensity = 0,
  moonPhase = 0.5,
): NightSkyState {
  const h = wrapHour(hour)
  const amount = clamp01(intensity)
  const rain = clamp01(rainIntensity)
  const phase = ((moonPhase % 1) + 1) % 1
  const darkness = darknessAt(h)
  const twilight = twilightAt(h)
  const moonPosition = moonPositionAt(h, phase)
  const moonIllumination = moonIlluminationAt(phase)
  const moonUp = smoothstep01(-18, 55, moonPosition[1])
  const clearSky = 1 - rain * 0.94
  const moonWash = 1 - moonIllumination * moonUp * darkness * 0.45
  const dawn = h < 12
  return {
    hour: h,
    intensity: amount,
    darkness,
    twilight,
    twilightKind: dawn ? "amanhecer" : "entardecer",
    horizonGlow: dawn ? "#f2a56b" : "#ef8a4d",
    oppositeGlow: dawn ? "#8d86b8" : "#a37a96",
    starVisibility: amount * darkness * clearSky * moonWash,
    milkyWayVisibility: amount * darkness ** 1.6 * clearSky * moonWash * 0.62,
    moonVisibility:
      amount * moonUp * clamp01(darkness + twilight * 0.55) * (1 - rain * 0.78),
    moonPhase: phase,
    moonIllumination,
    moonPosition,
  }
}

/**
 * Cache da cadeia de paleta do frame (Agente 1): a cena chama
 * hora → estação → chuva → pós-chuva + céu noturno a cada frame,
 * mas no jogo a hora é fixa (10h) e estação/chuva só mudam por
 * estado — recomputar alocava dezenas de objetos/strings hex por
 * frame para produzir exatamente a mesma paleta. Entradas iguais
 * devolvem o MESMO objeto (a cena usa a identidade para pular a
 * reaplicação); qualquer entrada diferente recalcula pela cadeia
 * original, sem mudar uma cor. Cache por instância: nada global
 * compartilhado entre cenas/testes.
 */
export interface EnvironmentPaletteFrame {
  palette: DayPalette
  night: NightSkyState
}

export function createEnvironmentPaletteCache(): (
  hour: number,
  season: ValleySeason,
  seasonIntensity: number,
  rainIntensity: number,
  clearingIntensity: number,
  nightSkyIntensity: number,
  moonPhase: number,
) => EnvironmentPaletteFrame {
  let lastInputs: readonly unknown[] | null = null
  let lastFrame: EnvironmentPaletteFrame | null = null
  return (
    hour,
    season,
    seasonIntensity,
    rainIntensity,
    clearingIntensity,
    nightSkyIntensity,
    moonPhase,
  ) => {
    const inputs = [
      hour, season, seasonIntensity, rainIntensity,
      clearingIntensity, nightSkyIntensity, moonPhase,
    ] as const
    if (
      lastFrame
      && lastInputs
      && inputs.every((value, index) => value === lastInputs?.[index])
    ) {
      return lastFrame
    }
    lastInputs = inputs
    lastFrame = {
      palette: paletteAfterRain(
        paletteWithRain(
          paletteWithSeason(paletteAt(hour), season, seasonIntensity),
          rainIntensity,
        ),
        clearingIntensity,
      ),
      night: nightSkyStateAt(hour, nightSkyIntensity, rainIntensity, moonPhase),
    }
    return lastFrame
  }
}

export const NIGHT_SKY_COUNTS: Record<EnvironmentQuality, { stars: number }> = {
  baixa: { stars: 900 },
  media: { stars: 1600 },
  alta: { stars: 2400 },
}

/** Raio da esfera de estrelas, dentro do domo do céu (900 m). */
export const STAR_SPHERE_RADIUS = 860

export interface StarInstance {
  /** Direção unitária; a cena multiplica pelo raio da esfera. */
  x: number
  y: number
  z: number
  /** Brilho relativo 0–1 (poucas brilhantes, muitas fracas). */
  brightness: number
  /** Tamanho relativo do ponto. */
  size: number
  /** 0 = branco-azulado, 1 = branco quente. */
  warmth: number
  /** Fase do cintilar, 0–1. */
  twinklePhase: number
}

/**
 * Estrelas determinísticas no hemisfério visível (y > -0,02, para o
 * brilho nascer junto ao horizonte sem furar o chão). Distribuição
 * uniforme na esfera; brilho com viés para fracas, como céu real.
 * A Via Láctea é faixa no shader do domo (0 draw calls), não pontos.
 */
export function scatterStars(quality: EnvironmentQuality, seed = 20250805): StarInstance[] {
  const { stars } = NIGHT_SKY_COUNTS[quality]
  const rng = makeRng(seed ^ 0x65737472) // "estr"
  return Array.from({ length: stars }, () => {
    const azimuth = rng() * Math.PI * 2
    const y = -0.02 + rng() * 1.02
    const ring = Math.sqrt(Math.max(0, 1 - y * y))
    const brightness = 0.18 + rng() ** 2.6 * 0.82
    return {
      x: Math.cos(azimuth) * ring,
      y,
      z: Math.sin(azimuth) * ring,
      brightness,
      size: 0.7 + brightness * 1.5,
      warmth: rng(),
      twinklePhase: rng(),
    }
  })
}

/** Estrelas ativas: a contagem acompanha a visibilidade do estado. */
export function activeStars(
  quality: EnvironmentQuality,
  state: NightSkyState,
): number {
  if (state.starVisibility <= 0.01) return 0
  return Math.ceil(NIGHT_SKY_COUNTS[quality].stars * Math.min(1, state.starVisibility * 1.25))
}

/**
 * Orçamento com céu noturno: estrelas são 1 draw call de pontos
 * (0 triângulos) só quando visíveis; Via Láctea, lua e brilho de
 * crepúsculo vivem no shader do domo existente (0 draw calls).
 * De dia ou com intensidade 0, devolve EXATAMENTE o orçamento das
 * estações/rodadas 1–8.
 */
export function environmentNightSkyBudget(
  quality: EnvironmentQuality,
  rainIntensity: number,
  floodLevel: number,
  mud = 0,
  rainbowIntensity = 0,
  birdState: BirdFlightState = "ausente",
  season: ValleySeason = "neutra",
  seasonIntensity = 1,
  hour = 10,
  nightSkyIntensity = 1,
  moonPhase = 0.5,
): ReturnType<typeof environmentSeasonBudget> & {
  nightSky: NightSkyState
  stars: number
} {
  const base = environmentSeasonBudget(
    quality,
    rainIntensity,
    floodLevel,
    mud,
    rainbowIntensity,
    birdState,
    season,
    seasonIntensity,
  )
  const nightSky = nightSkyStateAt(hour, nightSkyIntensity, rainIntensity, moonPhase)
  const stars = activeStars(quality, nightSky)
  return {
    ...base,
    drawCalls: base.drawCalls + (stars > 0 ? 1 : 0),
    stars,
    nightSky,
  }
}

/* ------------------------------------------------------------------ */
/* Rio vivo e vegetação ao vento (rodada 11)                           */
/* ------------------------------------------------------------------ */

/**
 * Camada de apresentação opt-in sobre o rio e o anel de mata que já
 * existem. `intensity = 0` (o padrão da cena) devolve todos os fatores
 * em 0 e preserva exatamente o shader/orçamento das rodadas 1–10.
 * Ligada, ela não cria geometria: correnteza, ondulação, reflexo
 * simples de céu/sol, espuma de margem e faixa molhada vivem no
 * fragment shader do rio; rajadas viajando e tremor de copa vivem no
 * vertex shader das copas/troncos instanciados.
 *
 * A estação modula a leitura sem virar presságio: inverno é rio mais
 * rápido/turvo e brisa mais forte; primavera é copa mais flexível;
 * verão seco é rio mais lento/claro e vegetação mais rígida. Chuva e
 * flood continuam mandando quando sobem. Quem decide intensidade,
 * estação e vento continua sendo gameplay/integração.
 */
export interface LivingEnvironmentOptions {
  /** Intensidade da camada viva 0–1. Padrão 0 = neutro exato. */
  intensity?: number
  season?: ValleySeason
  seasonIntensity?: number
  rainIntensity?: number
  floodLevel?: number
  /**
   * Vento explícito 0–1. Sem prop, a camada usa chuva/estação/brisa
   * ambiente; com 0 explícito, respeita a calmaria pedida.
   */
  windIntensity?: number
}

export interface LivingEnvironmentState {
  /** Intensidade efetiva 0–1. */
  intensity: number
  /** Velocidade visual da correnteza 0–1. */
  current: number
  /** Ondulação fina da superfície 0–1. */
  ripple: number
  /** Reflexo simples de céu por Fresnel 0–1. */
  reflection: number
  /** Brilho especular do sol/lua na água 0–1. */
  sunGlint: number
  /** Linha de espuma junto às margens 0–1. */
  bankFoam: number
  /** Faixa rasa/molhada escurecendo as bordas 0–1. */
  wetMargin: number
  /** Brisa sazonal antes da intensidade da camada, 0–1. */
  seasonBreeze: number
  /** Vento efetivo aplicado à vegetação 0–1. */
  vegetationWind: number
  /** Rajadas viajando pelo anel de mata 0–1. */
  gust: number
  /** Tremor fino das copas 0–1. */
  flutter: number
  /** Flexibilidade sazonal da vegetação 0–1. */
  flexibility: number
}

const SEASON_BREEZE: Record<ValleySeason, number> = {
  neutra: 0,
  "primeiras-chuvas": 0.2,
  "inverno-chuvoso": 0.44,
  primavera: 0.3,
  "verao-seco": 0.16,
}

const SEASON_FLEXIBILITY: Record<ValleySeason, number> = {
  neutra: 0.9,
  "primeiras-chuvas": 0.9,
  "inverno-chuvoso": 0.82,
  primavera: 1,
  "verao-seco": 0.68,
}

/**
 * Estado puro da camada viva. Intensidade 0 é identidade numérica:
 * nenhum fator novo entra no rio nem na vegetação, mesmo com estação,
 * chuva ou flood ligados nas camadas anteriores.
 */
export function livingEnvironmentState(
  options: LivingEnvironmentOptions = {},
): LivingEnvironmentState {
  const intensity = clamp01(options.intensity ?? 0)
  const season = options.season ?? "neutra"
  const seasonState = seasonVisualState(season, options.seasonIntensity ?? 1)
  const rain = clamp01(options.rainIntensity ?? 0)
  const flood = clamp01(options.floodLevel ?? 0)
  const seasonBreeze = SEASON_BREEZE[season] * seasonState.intensity
  const flexibility = SEASON_FLEXIBILITY[season]

  if (intensity === 0) {
    return {
      intensity: 0,
      current: 0,
      ripple: 0,
      reflection: 0,
      sunGlint: 0,
      bankFoam: 0,
      wetMargin: 0,
      seasonBreeze,
      vegetationWind: 0,
      gust: 0,
      flutter: 0,
      flexibility: 0,
    }
  }

  const explicitWind = options.windIntensity !== undefined
  const baseWind = effectiveWind(rain, options.windIntensity)
  const ambientWind = explicitWind
    ? baseWind
    : Math.max(baseWind, 0.14 + seasonBreeze)
  const vegetationWind = intensity * clamp01(ambientWind)
  const turbidity = clamp01(seasonState.wetness * 0.45 + rain * 0.35 + flood * 0.45)

  return {
    intensity,
    current: intensity * clamp01(
      0.3 + seasonState.riverFlow * 0.58 + rain * 0.16 + flood * 0.52,
    ),
    ripple: intensity * clamp01(0.42 + vegetationWind * 0.34 + rain * 0.3),
    reflection: intensity * clamp01(0.78 - turbidity * 0.42),
    sunGlint: intensity * clamp01(0.72 - rain * 0.42 - flood * 0.16),
    bankFoam: intensity * clamp01(
      0.16 + seasonState.riverFoam * 0.72 + rain * 0.18 + flood * 0.62,
    ),
    wetMargin: intensity * clamp01(
      0.3 + seasonState.wetness * 0.5 + rain * 0.22 + flood * 0.42,
    ),
    seasonBreeze,
    vegetationWind,
    gust: intensity * clamp01(0.3 + vegetationWind * 0.85),
    flutter: intensity * flexibility * clamp01(0.22 + vegetationWind * 0.78),
    flexibility: intensity * flexibility,
  }
}

/**
 * Orçamento com a camada viva: rio e vegetação reusam os meshes e
 * materiais existentes, portanto +0 draw calls, +0 triângulos e +0
 * shadow calls em qualquer qualidade/intensidade. O custo novo é só
 * ALU de shader nos pixels do rio e nos vértices instanciados.
 */
export function environmentLivingBudget(
  quality: EnvironmentQuality,
  rainIntensity: number,
  floodLevel: number,
  mud = 0,
  rainbowIntensity = 0,
  birdState: BirdFlightState = "ausente",
  season: ValleySeason = "neutra",
  seasonIntensity = 1,
  hour = 10,
  nightSkyIntensity = 1,
  moonPhase = 0.5,
  livingIntensity = 0,
  windIntensity?: number,
): ReturnType<typeof environmentNightSkyBudget> & {
  living: LivingEnvironmentState
} {
  return {
    ...environmentNightSkyBudget(
      quality,
      rainIntensity,
      floodLevel,
      mud,
      rainbowIntensity,
      birdState,
      season,
      seasonIntensity,
      hour,
      nightSkyIntensity,
      moonPhase,
    ),
    living: livingEnvironmentState({
      intensity: livingIntensity,
      season,
      seasonIntensity,
      rainIntensity,
      floodLevel,
      windIntensity,
    }),
  }
}
