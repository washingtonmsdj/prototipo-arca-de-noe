import { smoothstep01, wrapHour } from "./environment-math"
import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import {
  clamp01,
  effectiveWind,
  pieceBudgetOf,
  type EnvironmentQuality,
  type ValleySeason,
} from "./environment-config"
import {
  DECK_FLOOR_Y,
  INTERIOR_JAR_PROFILE,
  INTERIOR_JAR_SEGMENTS,
  type VoyagePhase,
} from "./environment-interior-config"
import { HARVEST_FIELD } from "./environment-limpeza-colheita-config"

/**
 * Rodada 21 — vale em semeadura e interior em dia de estoque/ração.
 * Contrato puro, sem Three.js; dois componentes opt-in em
 * environment-semeadura-estoque.tsx, ainda NÃO integrados na
 * ArcaScene (arquivo de outra frente).
 *
 * Semeadura: cereais semeados no outono, nas primeiras chuvas, e
 * colhidos na primavera (MUNDO §6.1/§6.2) — é o mesmo talhão a
 * oeste da eira da colheita da rodada 20, agora em outro momento do
 * ano: sulcos abertos na terra escurecida, cestos de semente e a
 * medida na cabeceira, arado de madeira (ard) descansando, e nas
 * fileiras já semeadas o sulco coberto com os primeiros brotos
 * verdes esparsos. Sem semeadeira, sem saco industrial, sem
 * fertilizante; boi e gente são de outras frentes — o arado fica
 * sem junta, como ferramenta em repouso. Estação manda: primavera
 * é colheita e verão seco é terra dura, nos dois nada desenha;
 * inverno chuvoso mantém broto crescendo com pouco trabalho.
 * Garoa das primeiras chuvas não para a semeadura (é o ponto dela);
 * chuva forte para. Quem decide estação, hora e fração semeada é o
 * gameplay/integração. Camadas: alternância semeadura/colheita é T
 * (Gn 8:22); calendário de outono/primavera é I (MUNDO §6.1);
 * ritmo e quantidades são E visual.
 *
 * Estoque/ração: alimento armazenado dentro é T (Gn 6:21); as
 * rondas de amanhecer/entardecer servem ração e água e o meio-dia
 * prepara (ANO-DENTRO §2.1). Esta camada veste o dia de estoque nas
 * bordas do corredor dos três pavimentos: jarros selados de reserva
 * que somem conforme o nível do estoque cai, cesto de ração cheio
 * antes da passagem da ronda e vazio depois, monte da ração da
 * classe do pavimento (feno embaixo, grão no meio, semente e fruta
 * seca em cima perto das aves, ANO-DENTRO §3.5), medida de madeira,
 * balde de água e esteira de preparo. A ração dos carnívoros segue
 * a decisão do dono: estoque abstrato fora de cena — aqui ela é só
 * cesto fechado e selado no pavimento inferior, sem conteúdo
 * mostrado, sem abate e sem origem afirmada (ANO-DENTRO §3.3).
 * Gente é da frente de personagens; quem decide fase, hora, nível
 * do estoque e quanto da ronda já foi servido é o gameplay.
 *
 * Padrão neutro travado nos dois cenários: `intensity = 0` (o
 * padrão dos componentes) devolve forças 0 e orçamento 0 em
 * qualquer fase/hora/estação — plugar sem passar a prop não muda
 * as rodadas 1-20.
 */

export type SowingStockPieceKind = "solido" | "monte" | "jarro" | "tecido"

export type SowingPieceRole =
  | "sulco-aberto"
  | "sulco-coberto"
  | "broto"
  | "monte-terra-revolvida"
  | "cesto-sementes"
  | "medida-semente"
  | "arado-madeira"
  | "jarro-agua"
  | "pedra-limite"
  | "poeira-terra"

export type StockPieceRole =
  | "jarro-selado-reserva"
  | "cesto-racao-cheio"
  | "monte-racao"
  | "cesto-racao-vazio"
  | "cesto-selado-abstrato"
  | "tampa-cesto-selado"
  | "medida-madeira"
  | "balde-agua"
  | "esteira-preparo"
  | "fardo-feno"
  | "poeira-grao"

export type SowingStockPieceRole = SowingPieceRole | StockPieceRole

/** Antes/depois da passagem da semeadura ou da ronda; "sempre" fica. */
export type SowingStockStage = "antes" | "depois" | "sempre"

export interface SowingStockPiece {
  kind: SowingStockPieceKind
  role: SowingStockPieceRole
  /** Fileira do campo ou estação de estoque (-1 = peça solta/poeira). */
  group: number
  stage: SowingStockStage
  position: [number, number, number]
  /** Escala da geometria unitária por eixo. */
  scale: [number, number, number]
  rotationY: number
  /** Inclinação do quad de tecido em torno de X (rad); sólidos ignoram. */
  tiltX: number
  color: string
  alpha: number
  seed: number
  /**
   * Nível mínimo de estoque para a peça existir (0 = sempre). Jarros
   * de reserva e o cesto selado somem conforme o estoque cai.
   */
  threshold: number
}

/** Triângulos por instância, das geometrias declaradas no componente. */
export const SOWING_STOCK_TRIS: Record<SowingStockPieceKind, number> = {
  solido: 12, // boxGeometry
  monte: 24, // coneGeometry 8 lados com tampa
  jarro: (INTERIOR_JAR_PROFILE.length - 1) * INTERIOR_JAR_SEGMENTS * 2,
  tecido: 2, // quad
}

/* ------------------------------------------------------------------ */
/* Vale em semeadura                                                   */
/* ------------------------------------------------------------------ */

export interface SowingOptions {
  /** Intensidade da camada 0-1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Hora do dia 0-24. Padrão 9h: manhã de semeadura. */
  hour?: number
  /** Chuva 0-1: garoa não para, chuva forte para. */
  rainIntensity?: number
  /** Vento explícito 0-1 para os brotos; sem prop, brisa mínima. */
  windIntensity?: number
  /** Estação do vale. Padrão "primeiras-chuvas": semeadura (MUNDO §6). */
  season?: ValleySeason
  /** Intensidade da estação 0-1. Padrão 1; 0 = neutra. */
  seasonIntensity?: number
  /** Fração das fileiras já semeadas 0-1. Padrão 0,5. */
  sowingProgress?: number
}

export interface SowingState {
  intensity: number
  hour: number
  season: ValleySeason
  sowingProgress: number
  /** Campo em semeadura 0-1: estação manda; primavera/verão zeram. */
  fieldLevel: number
  /** Trabalho no campo 0-1: manhã e tarde, sesta curta. */
  activity: number
  /** Poeira de terra 0-1: terra das primeiras chuvas é úmida, pouca. */
  dust: number
  /** Umidade do solo 0-1: estação e chuva; leitura visual, não regra. */
  soilMoisture: number
  /** Balanço dos brotos 0-1. */
  sproutSway: number
}

/**
 * Campo por estação (MUNDO §6.2): primeiras chuvas é a semeadura;
 * inverno chuvoso é broto crescendo com pouco trabalho de campo;
 * primavera é colheita (rodada 20) e verão seco é terra dura —
 * nos dois esta camada não desenha nada.
 */
const SEASON_SOWING: Record<ValleySeason, number> = {
  neutra: 0.55,
  "primeiras-chuvas": 1,
  "inverno-chuvoso": 0.45,
  primavera: 0,
  "verao-seco": 0,
}

const SEASON_SOIL_MOISTURE: Record<ValleySeason, number> = {
  neutra: 0.4,
  "primeiras-chuvas": 0.65,
  "inverno-chuvoso": 0.9,
  primavera: 0.3,
  "verao-seco": 0.05,
}

/** Trabalho de semeadura por hora: cedo, sesta curta, até o fim da tarde. */
export function sowingActivityAt(hour: number): number {
  const h = wrapHour(hour, 9)
  const day = smoothstep01(6, 7.5, h) * (1 - smoothstep01(17, 18.5, h))
  const siesta = 1 - Math.exp(-(((h - 13) / 1) ** 2)) * 0.35
  return clamp01(day * siesta)
}

export function sowingState(options: SowingOptions = {}): SowingState {
  const intensity = clamp01(options.intensity ?? 0)
  const hour = wrapHour(options.hour ?? 9, 9)
  const season = options.season ?? "primeiras-chuvas"
  const sowingProgress = clamp01(options.sowingProgress ?? 0.5)
  if (intensity === 0) {
    return {
      intensity: 0,
      hour,
      season,
      sowingProgress,
      fieldLevel: 0,
      activity: 0,
      dust: 0,
      soilMoisture: 0,
      sproutSway: 0,
    }
  }
  const rain = clamp01(options.rainIntensity ?? 0)
  const seasonT = clamp01(options.seasonIntensity ?? 1)
  const blend = (table: Record<ValleySeason, number>) =>
    table.neutra + (table[season] - table.neutra) * seasonT
  const fieldLevel = clamp01(blend(SEASON_SOWING) * intensity)
  // Garoa é o ponto das primeiras chuvas: só chuva forte para o
  // trabalho (quadrática), ao contrário da colheita.
  const activity = clamp01(
    sowingActivityAt(hour) * fieldLevel * (1 - rain * rain * 0.85),
  )
  const soilMoisture = clamp01(
    (blend(SEASON_SOIL_MOISTURE) + rain * 0.35) * intensity,
  )
  return {
    intensity,
    hour,
    season,
    sowingProgress,
    fieldLevel,
    activity,
    // Terra úmida quase não levanta poeira.
    dust: clamp01(activity * (1 - soilMoisture) * (1 - rain)),
    soilMoisture,
    sproutSway:
      fieldLevel > 0
        ? clamp01(0.12 + effectiveWind(rain, options.windIntensity) * 0.6) *
          fieldLevel
        : 0,
  }
}

/** Mesmo talhão da colheita (rodada 20), outro momento do ano. */
export const SOWING_FIELD = HARVEST_FIELD

/** Fileiras do campo por qualidade. */
export const SOWING_ROW_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 6,
  media: 8,
  alta: 10,
}

/** Trechos de sulco por fileira, por qualidade. */
export const SOWING_FURROWS_PER_ROW: Record<EnvironmentQuality, number> = {
  baixa: 18,
  media: 26,
  alta: 36,
}

/** Poeira de terra por qualidade (quads instanciados). */
export const SOWING_DUST_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 30,
  media: 55,
  alta: 85,
}

export interface SowingLayout {
  rows: number
  pieces: SowingStockPiece[]
}

const SOWING_GROUND_Y = -0.3 // mesma cota do pátio/aldeia do canteiro vivo
const SOWING_COLORS = {
  sulcoAberto: "#4a3826",
  sulcoCoberto: "#6b5138",
  terraRevolvida: "#5d4630",
  broto: "#6d8f4a",
  brotoClaro: "#7fa055",
  cesto: "#96754a",
  madeira: "#7a5c3a",
  madeiraEscura: "#5f4630",
  barro: "#a67c52",
  pedra: "#8d8578",
  poeira: "#c9b083",
}

/**
 * Layout determinístico do campo em semeadura. Cada fileira:
 * trechos de sulco aberto escuro (antes), sulco coberto mais claro
 * com brotos verdes esparsos (depois), cesto de sementes na
 * cabeceira leste (sempre). Na cabeceira, o arado de madeira em
 * repouso e jarros de água; pedras de limite nos cantos, como na
 * colheita. A semeadura avança do sul para o norte.
 */
export function buildSowingLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): SowingLayout {
  const rows = SOWING_ROW_COUNTS[quality]
  const furrowsPerRow = SOWING_FURROWS_PER_ROW[quality]
  const rng = makeRng(seed ^ 0x73656d65) // "seme"
  const pieces: SowingStockPiece[] = []
  // Posicional p/ enxugar o JS embarcado (chaves repetidas nos sítios);
  // ordem = campos de SowingStockPiece, avaliação/rng idênticos.
  const push = (
    kind: SowingStockPiece["kind"], role: SowingStockPiece["role"],
    group: number, stage: SowingStockPiece["stage"],
    position: SowingStockPiece["position"], scale: SowingStockPiece["scale"],
    rotationY: number, tiltX: number, color: string, alpha: number,
    seed: number, threshold: number,
  ) => pieces.push({ kind, role, group, stage, position, scale, rotationY, tiltX, color, alpha, seed, threshold })
  const spanX = SOWING_FIELD.maxX - SOWING_FIELD.minX
  const spanZ = SOWING_FIELD.maxZ - SOWING_FIELD.minZ
  const segmentX = spanX / furrowsPerRow

  for (let row = 0; row < rows; row++) {
    const rowZ =
      SOWING_FIELD.minZ + ((row + 0.5) / rows) * spanZ + (rng() - 0.5) * 0.4

    for (let i = 0; i < furrowsPerRow; i++) {
      const x = SOWING_FIELD.minX + (i + 0.5) * segmentX
      const z = rowZ + (rng() - 0.5) * 0.22
      // Sulco aberto: faixa de terra escura úmida deitada no chão.
      push("tecido", "sulco-aberto", row, "antes", [x, SOWING_GROUND_Y + 0.03, z], [segmentX * 1.04, 0.62, 1], (rng() - 0.5) * 0.05, -Math.PI / 2, SOWING_COLORS.sulcoAberto, 0.97, rng(), 0)
      // Sulco coberto depois de semear: terra revolvida mais clara.
      push("tecido", "sulco-coberto", row, "depois", [x, SOWING_GROUND_Y + 0.045, z], [segmentX * 1.04, 0.78, 1], (rng() - 0.5) * 0.05, -Math.PI / 2, SOWING_COLORS.sulcoCoberto, 0.97, rng(), 0)
      // Brotos esparsos só em parte dos trechos semeados: começo de
      // estação, não tapete verde.
      if (i % 3 === 0) {
        const h = 0.22 + rng() * 0.2
        push("tecido", "broto", row, "depois", [x + (rng() - 0.5) * 0.4, SOWING_GROUND_Y + h / 2, z], [0.42 + rng() * 0.25, h, 1], rng() * Math.PI, 0, rng() > 0.5 ? SOWING_COLORS.broto : SOWING_COLORS.brotoClaro, 0.96, rng(), 0)
      }
    }

    // Monte de terra revolvida na cabeceira oeste da fileira.
    push("monte", "monte-terra-revolvida", row, "sempre", [
        SOWING_FIELD.minX - 1.4 - rng() * 0.6,
        SOWING_GROUND_Y + 0.3,
        rowZ,
      ], [1.5 + rng() * 0.4, 0.62 + rng() * 0.2, 1.3 + rng() * 0.3], rng() * Math.PI, 0, SOWING_COLORS.terraRevolvida, 1, rng(), 0)

    // Cesto de sementes na cabeceira leste, com a medida por cima.
    const basketX = SOWING_FIELD.maxX + 1.6 + rng() * 0.8
    push("jarro", "cesto-sementes", row, "sempre", [basketX, SOWING_GROUND_Y + 0.02, rowZ], [0.9, 0.8 + rng() * 0.18, 0.9], rng() * Math.PI, 0, SOWING_COLORS.cesto, 1, rng(), 0)
    push("solido", "medida-semente", row, "sempre", [basketX, SOWING_GROUND_Y + 0.92, rowZ], [0.44, 0.16, 0.44], rng() * Math.PI, 0, SOWING_COLORS.madeira, 1, rng(), 0)
  }

  // Arado de madeira (ard) em repouso na cabeceira leste: relha,
  // timão e cabo de varas, sem junta — boi é de outra frente.
  const ardX = SOWING_FIELD.maxX + 4.6
  const ardZ = (SOWING_FIELD.minZ + SOWING_FIELD.maxZ) / 2 - 4
  const ardParts: Array<{
    offset: [number, number, number]
    scale: [number, number, number]
    rotationY: number
  }> = [
    { offset: [0, 0.42, 0], scale: [0.14, 0.85, 0.3], rotationY: 0.2 }, // relha
    { offset: [1.5, 0.72, -0.3], scale: [3.1, 0.13, 0.13], rotationY: 0.2 }, // timão
    { offset: [-0.55, 0.62, 0.12], scale: [0.12, 1.15, 0.12], rotationY: 0.2 }, // cabo
    { offset: [-0.55, 1.22, 0.12], scale: [0.12, 0.12, 0.85], rotationY: 0.2 }, // travessa
  ]
  for (const part of ardParts) {
    push("solido", "arado-madeira", -1, "sempre", [
        ardX + part.offset[0],
        SOWING_GROUND_Y + part.offset[1],
        ardZ + part.offset[2],
      ], part.scale, part.rotationY, 0, SOWING_COLORS.madeiraEscura, 1, rng(), 0)
  }
  for (let i = 0; i < 2; i++) {
    push("jarro", "jarro-agua", -1, "sempre", [
        ardX - 0.4 + i * 1.1,
        SOWING_GROUND_Y + 0.02,
        ardZ + 1.8 + (rng() - 0.5) * 0.4,
      ], [0.62, 0.78 + rng() * 0.2, 0.62], rng() * Math.PI, 0, SOWING_COLORS.barro, 1, rng(), 0)
  }

  // Pedras de limite nos cantos do talhão.
  for (const cx of [SOWING_FIELD.minX - 0.8, SOWING_FIELD.maxX + 0.8]) {
    for (const cz of [SOWING_FIELD.minZ - 0.8, SOWING_FIELD.maxZ + 0.8]) {
      push("solido", "pedra-limite", -1, "sempre", [cx, SOWING_GROUND_Y + 0.28, cz], [0.62, 0.56, 0.55], rng() * Math.PI, 0, SOWING_COLORS.pedra, 1, rng(), 0)
    }
  }

  // Poeira de terra derivando baixo sobre o campo trabalhado.
  const dustCount = SOWING_DUST_COUNTS[quality]
  for (let i = 0; i < dustCount; i++) {
    pieces.push({
      kind: "tecido",
      role: "poeira-terra",
      group: -1,
      stage: "sempre",
      position: [
        SOWING_FIELD.minX + rng() * spanX,
        SOWING_GROUND_Y + 0.2 + rng() * 0.8,
        SOWING_FIELD.minZ + rng() * spanZ,
      ],
      scale: [1.4 + rng() * 2.2, 0.8 + rng() * 1.2, 1],
      rotationY: rng() * Math.PI,
      tiltX: -Math.PI / 2,
      color: SOWING_COLORS.poeira,
      alpha: 0.07 + rng() * 0.15,
      seed: rng(),
      threshold: 0,
    })
  }

  return { rows, pieces }
}

/** Fileira já semeada nesta fração (sul para o norte). */
export function sowingRowDone(
  row: number,
  rows: number,
  sowingProgress: number,
): boolean {
  if (rows <= 0) return false
  return (row + 0.5) / rows <= clamp01(sowingProgress)
}

/* ------------------------------------------------------------------ */
/* Interior em dia de estoque/ração                                    */
/* ------------------------------------------------------------------ */

export interface StockRationOptions {
  /** Intensidade da camada 0-1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Fase da viagem. Padrão "aguas". */
  phase?: VoyagePhase
  /** Hora do dia 0-24. Padrão 7,5h: ronda do amanhecer. */
  hour?: number
  /** Fração das estações já servidas pela ronda 0-1. Padrão 0,5. */
  rationProgress?: number
  /** Nível do estoque de reserva 0-1. Padrão 0,65. */
  stockLevel?: number
}

export interface StockRationState {
  intensity: number
  phase: VoyagePhase
  hour: number
  rationProgress: number
  stockLevel: number
  /** Trabalho de servir/preparar 0-1: picos amanhecer/entardecer. */
  activity: number
  /** Poeira de grão levantada 0-1: pede preparo em curso. */
  dust: number
  /** Reserva restante visível 0-1 (nível × intensidade). */
  stockRemaining: number
  /** Fração já servida nesta ronda 0-1. */
  servedFraction: number
}

/**
 * Relógio do estoque (ANO-DENTRO §2.1): ração dos diurnos no
 * amanhecer, preparo no meio-dia, ração dos noturnos no
 * entardecer; à noite vigília, estações montadas sem trabalho.
 */
export function stockRationActivityAt(hour: number): number {
  const h = wrapHour(hour, 7.5)
  const dawn = Math.exp(-(((h - 7.5) / 1.15) ** 2))
  const dusk = Math.exp(-(((h - 17.75) / 1.15) ** 2))
  const prep = smoothstep01(11, 12, h) * (1 - smoothstep01(14, 15, h)) * 0.45
  return clamp01(Math.max(dawn, dusk, prep))
}

export function stockRationState(
  options: StockRationOptions = {},
): StockRationState {
  const intensity = clamp01(options.intensity ?? 0)
  const phase = options.phase ?? "aguas"
  const hour = wrapHour(options.hour ?? 7.5, 7.5)
  const rationProgress = clamp01(options.rationProgress ?? 0.5)
  const stockLevel = clamp01(options.stockLevel ?? 0.65)
  if (intensity === 0) {
    return {
      intensity: 0,
      phase,
      hour,
      rationProgress,
      stockLevel,
      activity: 0,
      dust: 0,
      stockRemaining: 0,
      servedFraction: 0,
    }
  }
  const activity = stockRationActivityAt(hour) * intensity
  return {
    intensity,
    phase,
    hour,
    rationProgress,
    stockLevel,
    activity,
    dust: clamp01(activity * (1 - rationProgress * 0.6)),
    stockRemaining: clamp01(stockLevel * intensity),
    servedFraction: clamp01(rationProgress * intensity),
  }
}

/** Estações de estoque por pavimento, por qualidade. */
export const STOCK_STATIONS_PER_DECK: Record<EnvironmentQuality, number> = {
  baixa: 4,
  media: 6,
  alta: 8,
}

/** Poeira de grão por qualidade (quads instanciados). */
export const STOCK_DUST_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 45,
  media: 80,
  alta: 120,
}

export interface StockRationLayout {
  /** Total de estações nos três pavimentos. */
  stations: number
  pieces: SowingStockPiece[]
}

/** Ração da classe por pavimento: feno, grão, semente/fruta seca. */
const DECK_RATION_COLORS = ["#bfa668", "#c9a45c", "#a97e4f"]

const STOCK_COLORS = {
  jarroSelado: "#a67c52",
  seloBarro: "#8a6a4a",
  cesto: "#96754a",
  madeira: "#7a5c3a",
  madeiraEscura: "#5f4630",
  esteira: "#b59a68",
  palha: "#bfa668",
  poeira: "#e2cd97",
}

/**
 * Layout determinístico: estações alternando os lados do corredor
 * nos três pavimentos, sempre nas bordas (|z| ≈ 3,3-4,2) — a
 * passagem central |z| < 2,6 fica livre, como no interior vivo
 * (travado por teste). A ordem das estações é a ordem da ronda:
 * inferior primeiro, depois intermediário e superior, de oeste
 * para leste em cada pavimento. Jarros de reserva têm limiar de
 * estoque escalonado: conforme o nível cai, somem um a um.
 */
export function buildStockRationLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): StockRationLayout {
  const perDeck = STOCK_STATIONS_PER_DECK[quality]
  const rng = makeRng(seed ^ 0x6573746f) // "esto"
  const pieces: SowingStockPiece[] = []
  // Posicional p/ enxugar o JS embarcado (chaves repetidas nos sítios);
  // ordem = campos de SowingStockPiece, avaliação/rng idênticos.
  const push = (
    kind: SowingStockPiece["kind"], role: SowingStockPiece["role"],
    group: number, stage: SowingStockPiece["stage"],
    position: SowingStockPiece["position"], scale: SowingStockPiece["scale"],
    rotationY: number, tiltX: number, color: string, alpha: number,
    seed: number, threshold: number,
  ) => pieces.push({ kind, role, group, stage, position, scale, rotationY, tiltX, color, alpha, seed, threshold })
  let station = 0
  const totalStations = perDeck * DECK_FLOOR_Y.length

  DECK_FLOOR_Y.forEach((floorY, deck) => {
    for (let i = 0; i < perDeck; i++, station++) {
      const side: 1 | -1 = (i + deck) % 2 === 0 ? 1 : -1
      const x = -44 + (i / Math.max(1, perDeck - 1)) * 88 + (rng() - 0.5) * 2
      const z = side * 3.75
      const jitter = (amount: number) => (rng() - 0.5) * 2 * amount
      // Limiar escalonado: os últimos jarros somem primeiro quando o
      // estoque cai; com nível 1 todos existem, com 0 nenhum.
      const reserveThreshold = (station + 1) / (totalStations + 1)

      // Reserva selada: jarro com selo de barro por cima.
      push("jarro", "jarro-selado-reserva", station, "sempre", [x - 1.9, floorY + 0.02, z + side * 0.3], [0.78, 1.05 + rng() * 0.2, 0.78], rng() * Math.PI, 0, STOCK_COLORS.jarroSelado, 1, rng(), reserveThreshold)
      push("tecido", "jarro-selado-reserva", station, "sempre", [x - 1.9, floorY + 1.16, z + side * 0.3], [0.72, 0.72, 1], rng() * Math.PI, -Math.PI / 2, STOCK_COLORS.seloBarro, 0.97, rng(), reserveThreshold)

      // Antes da ronda: cesto cheio e monte da ração da classe do
      // pavimento sobre a esteira de preparo.
      push("jarro", "cesto-racao-cheio", station, "antes", [x + 0.45, floorY + 0.02, z], [0.92, 0.88 + rng() * 0.15, 0.92], rng() * Math.PI, 0, STOCK_COLORS.cesto, 1, rng(), 0)
      push("monte", "monte-racao", station, "antes", [x + 0.45, floorY + 0.82, z], [0.78, 0.42 + rng() * 0.12, 0.78], rng() * Math.PI, 0, DECK_RATION_COLORS[deck], 1, rng(), 0)

      // Depois da ronda: cesto vazio de volta, mais baixo e sem monte.
      push("jarro", "cesto-racao-vazio", station, "depois", [x + 0.45, floorY + 0.02, z], [0.92, 0.62, 0.92], rng() * Math.PI, 0, STOCK_COLORS.cesto, 1, rng(), 0)

      // Sempre à mão: esteira de preparo, medida de madeira, balde
      // de água e fardo de feno de reserva.
      push("tecido", "esteira-preparo", station, "sempre", [x + 0.45, floorY + 0.04, z - side * 0.55], [2.1, 1.35, 1], jitter(0.08), -Math.PI / 2, STOCK_COLORS.esteira, 0.95, rng(), 0)
      push("solido", "medida-madeira", station, "sempre", [x + 1.55, floorY + 0.1, z - side * 0.35], [0.5, 0.2, 0.5], jitter(0.4), 0, STOCK_COLORS.madeira, 1, rng(), 0)
      push("jarro", "balde-agua", station, "sempre", [x + 1.7, floorY + 0.02, z + side * 0.4], [0.55, 0.58, 0.55], rng() * Math.PI, 0, rng() > 0.5 ? STOCK_COLORS.madeiraEscura : STOCK_COLORS.jarroSelado, 1, rng(), 0)
      push("solido", "fardo-feno", station, "sempre", [x - 0.75, floorY + 0.32, z - side * 0.45], [1.2, 0.64, 0.9], jitter(0.14), 0, STOCK_COLORS.palha, 1, rng(), 0)

      // Ração dos carnívoros: estoque abstrato fora de cena
      // (decisão do dono) — só cesto fechado e selado no pavimento
      // inferior, sem conteúdo mostrado nem origem afirmada.
      if (deck === 0) {
        push("jarro", "cesto-selado-abstrato", station, "sempre", [x + 2.6, floorY + 0.02, z + side * 0.35], [0.85, 0.8, 0.85], rng() * Math.PI, 0, STOCK_COLORS.cesto, 1, rng(), reserveThreshold)
        push("tecido", "tampa-cesto-selado", station, "sempre", [x + 2.6, floorY + 0.84, z + side * 0.35], [0.92, 0.92, 1], rng() * Math.PI, -Math.PI / 2, STOCK_COLORS.seloBarro, 0.97, rng(), reserveThreshold)
      }
    }
  })

  // Poeira de grão suspensa nas bordas do corredor durante o preparo.
  const dustCount = STOCK_DUST_COUNTS[quality]
  for (let i = 0; i < dustCount; i++) {
    const floorY = DECK_FLOOR_Y[i % DECK_FLOOR_Y.length]
    const side = rng() > 0.5 ? 1 : -1
    pieces.push({
      kind: "tecido",
      role: "poeira-grao",
      group: -1,
      stage: "sempre",
      position: [
        -50 + rng() * 100,
        floorY + 0.35 + rng() * 1.8,
        side * (2.9 + rng() * 1.3),
      ],
      scale: [0.7 + rng() * 1.2, 0.5 + rng() * 0.9, 1],
      rotationY: rng() * Math.PI,
      tiltX: -Math.PI / 2,
      color: STOCK_COLORS.poeira,
      alpha: 0.08 + rng() * 0.15,
      seed: rng(),
      threshold: 0,
    })
  }

  return { stations: station, pieces }
}

/** Estação já servida nesta fração da ronda (ordem do layout). */
export function stockStationServed(
  station: number,
  stations: number,
  rationProgress: number,
): boolean {
  if (stations <= 0) return false
  return (station + 0.5) / stations <= clamp01(rationProgress)
}

/* ------------------------------------------------------------------ */
/* Orçamentos medidos                                                  */
/* ------------------------------------------------------------------ */

export interface SowingStockBudget<S> {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  pieces: number
  byKind: Record<SowingStockPieceKind, number>
  state: S
}


/**
 * Orçamento da semeadura: sulcos/brotos conforme a fração semeada
 * + poeira quando há trabalho seco. Máx. 4 draw calls instanciados,
 * 3 no shadow pass; intensidade 0, primavera ou verão seco
 * devolvem 0.
 */
export function sowingBudget(
  quality: EnvironmentQuality,
  options: SowingOptions = {},
): SowingStockBudget<SowingState> & { rows: number } {
  const state = sowingState(options)
  if (state.intensity <= 0 || state.fieldLevel <= 0.01) {
    return { ...pieceBudgetOf([], () => false, state, SOWING_STOCK_TRIS), rows: 0 }
  }
  const layout = buildSowingLayout(quality)
  const budget = pieceBudgetOf(
    layout.pieces,
    (piece) => {
      if (piece.role === "poeira-terra") return state.dust > 0.01
      if (piece.stage === "sempre") return true
      const done = sowingRowDone(piece.group, layout.rows, state.sowingProgress)
      return piece.stage === "depois" ? done : !done
    },
    state,
    SOWING_STOCK_TRIS,
  )
  return { ...budget, rows: layout.rows }
}

/**
 * Orçamento do estoque/ração: cestos conforme a ronda, reserva
 * conforme o nível do estoque, poeira quando há preparo. Máx. 4
 * draw calls instanciados, 3 no shadow pass; intensidade 0
 * devolve 0.
 */
export function stockRationBudget(
  quality: EnvironmentQuality,
  options: StockRationOptions = {},
): SowingStockBudget<StockRationState> & { stations: number } {
  const state = stockRationState(options)
  if (state.intensity <= 0) {
    return { ...pieceBudgetOf([], () => false, state, SOWING_STOCK_TRIS), stations: 0 }
  }
  const layout = buildStockRationLayout(quality)
  const budget = pieceBudgetOf(
    layout.pieces,
    (piece) => {
      if (piece.threshold > state.stockLevel) return false
      if (piece.role === "poeira-grao") return state.dust > 0.01
      if (piece.stage === "sempre") return true
      const served = stockStationServed(
        piece.group,
        layout.stations,
        state.rationProgress,
      )
      return piece.stage === "depois" ? served : !served
    },
    state,
    SOWING_STOCK_TRIS,
  )
  return { ...budget, stations: layout.stations }
}
