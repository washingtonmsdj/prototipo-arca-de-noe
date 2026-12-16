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

/**
 * Rodada 20 — interior em dia de limpeza profunda das rondas e vale
 * em colheita. Contrato puro, sem Three.js; dois componentes opt-in
 * em environment-limpeza-colheita.tsx, ainda NÃO integrados na
 * ArcaScene (arquivo de outra frente).
 *
 * Limpeza profunda: a ronda do meio-dia é a da limpeza pesada e da
 * troca de substrato por rodízio de baias (ANO-DENTRO §2.1), com
 * cama seca por cima e retirada por rodízio para a compostagem
 * selada (§6). Esta camada veste esse dia nas bordas do corredor
 * dos três pavimentos: estações de trabalho com substrato velho e
 * cesto de resíduo antes da passagem da ronda, cama nova e esteira
 * arejando depois dela, fardo de palha, pá de madeira e balde
 * sempre à mão. Ferramenta é a do documento — pá de madeira, cesta,
 * balde de madeira/couro, corda (ANO-DENTRO §6, checagem de prop);
 * nada de vassoura moderna, produto de limpeza ou resíduo exposto
 * como espetáculo: o cesto é fechado e o destino é a compostagem
 * selada que já existe no interior vivo. Gente é da frente de
 * personagens; quem decide fase, hora e quanto da ronda já foi é o
 * gameplay. Camadas: alimento/animais dentro e três pavimentos são
 * T (Gn 6:15-21); rodízio de substrato e compostagem são I
 * declarado; ritmo e quantidades são E visual.
 *
 * Colheita: primavera é a colheita de cevada e depois trigo, com a
 * aldeia ocupada e troca mais cara (MUNDO §6); a eira de debulhar
 * já existe no canteiro vivo (-52, 92). Esta camada planta o campo
 * a oeste da eira, entre a mata e as tendas: espigas em pé
 * balançando, fileiras já cortadas virando restolho e feixes
 * amarrados, cestos de espigas e jarro de água na sombra da
 * esteira. Sem foice de ferro como mercadoria comum (ferro é
 * raro/herdado, decisão do dono), sem carroça moderna, sem vinho
 * nem carne no campo (OFICIOS §13); gente colhendo é da frente de
 * personagens. Estação manda: inverno chuvoso não tem colheita e
 * nada desenha; verão seco deixa restolho e poeira; primeiras
 * chuvas é semeadura, campo quase vazio. Quem decide estação,
 * hora e fração cortada é o gameplay/integração.
 *
 * Padrão neutro travado nos dois cenários: `intensity = 0` (o
 * padrão dos componentes) devolve forças 0 e orçamento 0 em
 * qualquer fase/hora/estação — plugar sem passar a prop não muda
 * as rodadas 1-19.
 */

export type CleaningHarvestPieceKind = "solido" | "monte" | "jarro" | "tecido"

export type CleaningPieceRole =
  | "monte-substrato-velho"
  | "cesto-residuo"
  | "monte-cama-nova"
  | "esteira-arejando"
  | "fardo-palha"
  | "pa-madeira"
  | "balde-agua"
  | "pano-limpeza"
  | "poeira-palha"

export type HarvestPieceRole =
  | "espiga-em-pe"
  | "restolho"
  | "feixe-amarrado"
  | "cesto-espigas"
  | "jarro-agua"
  | "sombra-esteira"
  | "pedra-limite"
  | "poeira-debulha"

export type CleaningHarvestPieceRole = CleaningPieceRole | HarvestPieceRole

/** Antes/depois da passagem da ronda ou do corte; "sempre" fica. */
export type PieceStage = "antes" | "depois" | "sempre"

export interface CleaningHarvestPiece {
  kind: CleaningHarvestPieceKind
  role: CleaningHarvestPieceRole
  /** Estação de limpeza ou fileira do campo (-1 = poeira solta). */
  group: number
  stage: PieceStage
  position: [number, number, number]
  /** Escala da geometria unitária por eixo. */
  scale: [number, number, number]
  rotationY: number
  /** Inclinação do quad de tecido em torno de X (rad); sólidos ignoram. */
  tiltX: number
  color: string
  alpha: number
  seed: number
}

/** Triângulos por instância, das geometrias declaradas no componente. */
export const CLEANING_HARVEST_TRIS: Record<CleaningHarvestPieceKind, number> = {
  solido: 12, // boxGeometry
  monte: 24, // coneGeometry 8 lados com tampa
  jarro: (INTERIOR_JAR_PROFILE.length - 1) * INTERIOR_JAR_SEGMENTS * 2,
  tecido: 2, // quad
}

/* ------------------------------------------------------------------ */
/* Interior em dia de limpeza profunda                                 */
/* ------------------------------------------------------------------ */

export interface DeepCleaningOptions {
  /** Intensidade da camada 0-1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Fase da viagem. Padrão "aguas". */
  phase?: VoyagePhase
  /** Hora do dia 0-24. Padrão 12,5h: ronda do meio-dia. */
  hour?: number
  /** Fração das estações já limpas pela ronda 0-1. Padrão 0,5. */
  cleaningProgress?: number
}

export interface DeepCleaningState {
  intensity: number
  phase: VoyagePhase
  hour: number
  cleaningProgress: number
  /** Trabalho da ronda 0-1: pico no meio-dia, quase nada à noite. */
  activity: number
  /** Poeira de palha levantada 0-1: pede trabalho em curso. */
  dust: number
  /** Ar renovado 0-1: cresce com o que já foi limpo. */
  freshAir: number
  /** Cheiro acumulado restante 0-1: cai conforme a ronda avança. */
  odorRemaining: number
}

/**
 * Ronda do meio-dia (ANO-DENTRO §2.1): limpeza pesada entre o fim
 * da manhã e o meio da tarde; amanhecer e entardecer são rondas de
 * água/ração e a noite é vigília — a estação fica montada, mas o
 * trabalho (e a poeira) param.
 */
export function deepCleaningActivityAt(hour: number): number {
  const h = wrapHour(hour, 12.5)
  return clamp01(smoothstep01(9.5, 11, h) * (1 - smoothstep01(15.5, 17.5, h)))
}

export function deepCleaningState(
  options: DeepCleaningOptions = {},
): DeepCleaningState {
  const intensity = clamp01(options.intensity ?? 0)
  const phase = options.phase ?? "aguas"
  const hour = wrapHour(options.hour ?? 12.5, 12.5)
  const cleaningProgress = clamp01(options.cleaningProgress ?? 0.5)
  if (intensity === 0) {
    return {
      intensity: 0,
      phase,
      hour,
      cleaningProgress,
      activity: 0,
      dust: 0,
      freshAir: 0,
      odorRemaining: 0,
    }
  }
  const activity = deepCleaningActivityAt(hour) * intensity
  // Poeira de palha só enquanto há troca de substrato em curso:
  // ronda terminada (progresso 1) assenta o ar.
  const dust = clamp01(activity * (1 - cleaningProgress * 0.75))
  return {
    intensity,
    phase,
    hour,
    cleaningProgress,
    activity,
    dust,
    freshAir: clamp01(cleaningProgress * intensity),
    odorRemaining: clamp01((1 - cleaningProgress) * intensity),
  }
}

/** Estações de limpeza por pavimento, por qualidade. */
export const CLEANING_STATIONS_PER_DECK: Record<EnvironmentQuality, number> = {
  baixa: 4,
  media: 6,
  alta: 8,
}

/** Poeira de palha por qualidade (quads instanciados). */
export const CLEANING_DUST_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 60,
  media: 110,
  alta: 170,
}

export interface DeepCleaningLayout {
  /** Total de estações nos três pavimentos. */
  stations: number
  pieces: CleaningHarvestPiece[]
}

const CLEANING_COLORS = {
  substratoVelho: "#6b5636",
  substratoEscuro: "#57452c",
  camaNova: "#c9b078",
  palha: "#bfa668",
  esteira: "#b59a68",
  madeira: "#7a5c3a",
  madeiraEscura: "#5f4630",
  cesto: "#96754a",
  barro: "#a67c52",
  pano: "#d8cbb2",
  poeira: "#e6d3a3",
}

/**
 * Layout determinístico: estações alternando os lados do corredor
 * nos três pavimentos, sempre nas bordas (|z| ≈ 3,3-4,2) — a
 * passagem central |z| < 2,6 fica livre, como no interior vivo
 * (travado por teste). A ordem das estações é a ordem da ronda:
 * inferior primeiro, depois intermediário e superior, de oeste
 * para leste em cada pavimento.
 */
export function buildDeepCleaningLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): DeepCleaningLayout {
  const perDeck = CLEANING_STATIONS_PER_DECK[quality]
  const rng = makeRng(seed ^ 0x6c696d70) // "limp"
  const pieces: CleaningHarvestPiece[] = []
  // Posicional p/ enxugar o JS embarcado (chaves repetidas nos sítios);
  // ordem = campos de CleaningHarvestPiece, avaliação/rng idênticos.
  const push = (
    kind: CleaningHarvestPiece["kind"], role: CleaningHarvestPiece["role"],
    group: number, stage: CleaningHarvestPiece["stage"],
    position: CleaningHarvestPiece["position"],
    scale: CleaningHarvestPiece["scale"], rotationY: number, tiltX: number,
    color: string, alpha: number, seed: number,
  ) => pieces.push({ kind, role, group, stage, position, scale, rotationY, tiltX, color, alpha, seed })
  let station = 0

  DECK_FLOOR_Y.forEach((floorY, deck) => {
    for (let i = 0; i < perDeck; i++, station++) {
      const side: 1 | -1 = (i + deck) % 2 === 0 ? 1 : -1
      const x = -44 + (i / Math.max(1, perDeck - 1)) * 88 + (rng() - 0.5) * 2
      const z = side * 3.75
      const jitter = (amount: number) => (rng() - 0.5) * 2 * amount

      // Antes da ronda: substrato velho retirado e cesto fechado de
      // resíduo a caminho da compostagem selada (ANO-DENTRO §6).
      push("monte", "monte-substrato-velho", station, "antes", [x - 0.9, floorY + 0.3, z], [1.7 + rng() * 0.4, 0.62 + rng() * 0.2, 1.4 + rng() * 0.3], rng() * Math.PI, 0, rng() > 0.5 ? CLEANING_COLORS.substratoVelho : CLEANING_COLORS.substratoEscuro, 1, rng())
      push("jarro", "cesto-residuo", station, "antes", [x + 0.55, floorY + 0.02, z + side * 0.35], [0.85, 0.78 + rng() * 0.15, 0.85], rng() * Math.PI, 0, CLEANING_COLORS.cesto, 1, rng())
      // Tampa do cesto: resíduo fechado, sem exposição.
      push("tecido", "cesto-residuo", station, "antes", [x + 0.55, floorY + 0.82, z + side * 0.35], [0.92, 0.92, 1], rng() * Math.PI, -Math.PI / 2, CLEANING_COLORS.esteira, 0.97, rng())

      // Depois da ronda: cama seca nova espalhada e esteira
      // estendida arejando na borda do corredor.
      push("monte", "monte-cama-nova", station, "depois", [x - 0.9, floorY + 0.26, z], [1.9 + rng() * 0.4, 0.52 + rng() * 0.16, 1.55 + rng() * 0.3], rng() * Math.PI, 0, CLEANING_COLORS.camaNova, 1, rng())
      push("tecido", "esteira-arejando", station, "depois", [x + 0.75, floorY + 0.55, z + side * 0.42], [1.7, 1.15, 1], side === 1 ? 0 : Math.PI, -0.5, CLEANING_COLORS.esteira, 0.95, rng())

      // Sempre à mão: fardo de palha de reserva, pá de madeira
      // encostada, balde de água e pano de limpeza sobre o fardo.
      push("solido", "fardo-palha", station, "sempre", [x + 1.85, floorY + 0.34, z - side * 0.15], [1.25, 0.68, 0.95], jitter(0.14), 0, CLEANING_COLORS.palha, 1, rng())
      push("solido", "pa-madeira", station, "sempre", [x - 2.05, floorY + 0.62, z + side * 0.3], [0.09, 1.35, 0.34], jitter(0.2), 0, CLEANING_COLORS.madeira, 1, rng())
      push("jarro", "balde-agua", station, "sempre", [x + 1.15, floorY + 0.02, z - side * 0.55], [0.55, 0.58, 0.55], rng() * Math.PI, 0, rng() > 0.5 ? CLEANING_COLORS.madeiraEscura : CLEANING_COLORS.barro, 1, rng())
      push("tecido", "pano-limpeza", station, "sempre", [x + 1.85, floorY + 0.72, z - side * 0.15], [0.95, 0.8, 1], jitter(0.4), -Math.PI / 2 + jitter(0.12), CLEANING_COLORS.pano, 0.94, rng())
    }
  })

  // Poeira de palha suspensa nas bordas do corredor durante a
  // troca de substrato; deriva devagar e assenta com o progresso.
  const dustCount = CLEANING_DUST_COUNTS[quality]
  for (let i = 0; i < dustCount; i++) {
    const floorY = DECK_FLOOR_Y[i % DECK_FLOOR_Y.length]
    const side = rng() > 0.5 ? 1 : -1
    pieces.push({
      kind: "tecido",
      role: "poeira-palha",
      group: -1,
      stage: "sempre",
      position: [
        -50 + rng() * 100,
        floorY + 0.35 + rng() * 1.9,
        side * (2.9 + rng() * 1.3),
      ],
      scale: [0.7 + rng() * 1.3, 0.5 + rng() * 0.9, 1],
      rotationY: rng() * Math.PI,
      tiltX: -Math.PI / 2,
      color: CLEANING_COLORS.poeira,
      alpha: 0.08 + rng() * 0.16,
      seed: rng(),
    })
  }

  return { stations: station, pieces }
}

/** Estação já limpa nesta fração da ronda (ordem do layout). */
export function cleaningStationDone(
  station: number,
  stations: number,
  cleaningProgress: number,
): boolean {
  if (stations <= 0) return false
  return (station + 0.5) / stations <= clamp01(cleaningProgress)
}

/* ------------------------------------------------------------------ */
/* Vale em colheita                                                    */
/* ------------------------------------------------------------------ */

export interface HarvestOptions {
  /** Intensidade da camada 0-1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Hora do dia 0-24. Padrão 10h: manhã de corte. */
  hour?: number
  /** Chuva 0-1: trabalho para, poeira apaga. */
  rainIntensity?: number
  /** Vento explícito 0-1 para as espigas; sem prop, brisa mínima. */
  windIntensity?: number
  /** Estação do vale. Padrão "primavera": colheita (MUNDO §6). */
  season?: ValleySeason
  /** Intensidade da estação 0-1. Padrão 1; 0 = neutra. */
  seasonIntensity?: number
  /** Fração das fileiras já cortadas 0-1. Padrão 0,45. */
  harvestProgress?: number
}

export interface HarvestState {
  intensity: number
  hour: number
  season: ValleySeason
  harvestProgress: number
  /** Campo em colheita 0-1: estação manda; inverno zera. */
  fieldLevel: number
  /** Trabalho no campo 0-1: manhã e tarde, sesta no calor. */
  activity: number
  /** Poeira de debulha/restolho 0-1: pede trabalho e chão seco. */
  dust: number
  /** Balanço das espigas em pé 0-1. */
  grainSway: number
}

/**
 * Campo por estação (MUNDO §6): primavera é a colheita de cevada e
 * trigo; verão seco é restolho e debulha tardia; primeiras chuvas
 * é semeadura (campo quase vazio); inverno chuvoso não tem campo
 * em pé — camada ligada, mas nada desenha.
 */
const SEASON_HARVEST: Record<ValleySeason, number> = {
  neutra: 0.7,
  "primeiras-chuvas": 0.15,
  "inverno-chuvoso": 0,
  primavera: 1,
  "verao-seco": 0.4,
}

/** Trabalho de colheita por hora: começa cedo, sesta, volta à tarde. */
export function harvestActivityAt(hour: number): number {
  const h = wrapHour(hour, 10)
  const day = smoothstep01(5.5, 7, h) * (1 - smoothstep01(17.5, 19, h))
  const siesta = 1 - Math.exp(-(((h - 13) / 1.1) ** 2)) * 0.45
  return clamp01(day * siesta)
}

export function harvestState(options: HarvestOptions = {}): HarvestState {
  const intensity = clamp01(options.intensity ?? 0)
  const hour = wrapHour(options.hour ?? 10, 10)
  const season = options.season ?? "primavera"
  const harvestProgress = clamp01(options.harvestProgress ?? 0.45)
  if (intensity === 0) {
    return {
      intensity: 0,
      hour,
      season,
      harvestProgress,
      fieldLevel: 0,
      activity: 0,
      dust: 0,
      grainSway: 0,
    }
  }
  const rain = clamp01(options.rainIntensity ?? 0)
  const seasonT = clamp01(options.seasonIntensity ?? 1)
  const fieldLevel = clamp01(
    (SEASON_HARVEST.neutra +
      (SEASON_HARVEST[season] - SEASON_HARVEST.neutra) * seasonT) *
      intensity,
  )
  const activity = clamp01(
    harvestActivityAt(hour) * fieldLevel * (1 - rain * 0.9),
  )
  return {
    intensity,
    hour,
    season,
    harvestProgress,
    fieldLevel,
    activity,
    dust: clamp01(activity * (1 - rain)),
    grainSway:
      fieldLevel > 0
        ? clamp01(0.16 + effectiveWind(rain, options.windIntensity) * 0.84) *
          fieldLevel
        : 0,
  }
}

/**
 * Campo a oeste da eira (-52, 92), entre a mata e as tendas da
 * aldeia: retângulo x -120..-86, z 68..92, fora de casco/rampa
 * (muito ao norte), eira, curral, poço, casas e tendas — travado
 * por teste. Fileiras correm de oeste para leste; o corte avança
 * do sul para o norte.
 */
export const HARVEST_FIELD = {
  minX: -120,
  maxX: -86,
  minZ: 68,
  maxZ: 92,
} as const

/** Fileiras do campo por qualidade. */
export const HARVEST_ROW_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 6,
  media: 8,
  alta: 10,
}

/** Touceiras de espiga por fileira, por qualidade. */
export const HARVEST_TUFTS_PER_ROW: Record<EnvironmentQuality, number> = {
  baixa: 26,
  media: 42,
  alta: 64,
}

/** Poeira de debulha por qualidade (quads instanciados). */
export const HARVEST_DUST_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 50,
  media: 90,
  alta: 140,
}

export interface HarvestLayout {
  rows: number
  pieces: CleaningHarvestPiece[]
}

const HARVEST_GROUND_Y = -0.3 // mesma cota do pátio/aldeia do canteiro vivo
const HARVEST_COLORS = {
  espiga: "#c9a45c",
  espigaClara: "#d8b96e",
  restolho: "#b39a5e",
  feixe: "#c2a468",
  cesto: "#96754a",
  barro: "#a67c52",
  esteira: "#b59a68",
  pedra: "#8d8578",
  poeira: "#d9c08a",
}

/**
 * Layout determinístico do campo. Cada fileira: touceiras de
 * espiga em pé (antes do corte), restolho curto e feixes amarrados
 * (depois), cesto de espigas na cabeceira leste (sempre). Na
 * cabeceira, sombra de esteira sobre varas com jarros de água —
 * descanso do meio-dia sem virar construção. Pedras de limite nos
 * cantos marcam o talhão (I, sem cerca moderna).
 */
export function buildHarvestLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): HarvestLayout {
  const rows = HARVEST_ROW_COUNTS[quality]
  const tuftsPerRow = HARVEST_TUFTS_PER_ROW[quality]
  const rng = makeRng(seed ^ 0x636f6c68) // "colh"
  const pieces: CleaningHarvestPiece[] = []
  // Posicional p/ enxugar o JS embarcado (chaves repetidas nos sítios);
  // ordem = campos de CleaningHarvestPiece, avaliação/rng idênticos.
  const push = (
    kind: CleaningHarvestPiece["kind"], role: CleaningHarvestPiece["role"],
    group: number, stage: CleaningHarvestPiece["stage"],
    position: CleaningHarvestPiece["position"],
    scale: CleaningHarvestPiece["scale"], rotationY: number, tiltX: number,
    color: string, alpha: number, seed: number,
  ) => pieces.push({ kind, role, group, stage, position, scale, rotationY, tiltX, color, alpha, seed })
  const spanX = HARVEST_FIELD.maxX - HARVEST_FIELD.minX
  const spanZ = HARVEST_FIELD.maxZ - HARVEST_FIELD.minZ

  for (let row = 0; row < rows; row++) {
    const rowZ =
      HARVEST_FIELD.minZ + ((row + 0.5) / rows) * spanZ + (rng() - 0.5) * 0.5

    for (let i = 0; i < tuftsPerRow; i++) {
      const x =
        HARVEST_FIELD.minX + ((i + rng() * 0.8) / tuftsPerRow) * spanX
      const z = rowZ + (rng() - 0.5) * (spanZ / rows) * 0.72
      const h = 0.95 + rng() * 0.45
      // Espiga em pé: quad vertical que balança no shader.
      push("tecido", "espiga-em-pe", row, "antes", [x, HARVEST_GROUND_Y + h / 2, z], [0.85 + rng() * 0.5, h, 1], rng() * Math.PI, 0, rng() > 0.5 ? HARVEST_COLORS.espiga : HARVEST_COLORS.espigaClara, 0.96, rng())
      // Restolho da mesma touceira depois do corte: curto e seco.
      if (i % 2 === 0) {
        push("tecido", "restolho", row, "depois", [x, HARVEST_GROUND_Y + 0.14, z], [0.7 + rng() * 0.4, 0.28 + rng() * 0.1, 1], rng() * Math.PI, 0, HARVEST_COLORS.restolho, 0.94, rng())
      }
    }

    // Feixes amarrados esperando o caminho até a eira.
    const sheaves = quality === "baixa" ? 3 : quality === "media" ? 4 : 5
    for (let i = 0; i < sheaves; i++) {
      push("monte", "feixe-amarrado", row, "depois", [
          HARVEST_FIELD.minX + 4 + rng() * (spanX - 8),
          HARVEST_GROUND_Y + 0.55,
          rowZ + (rng() - 0.5) * 1.2,
        ], [1.05 + rng() * 0.3, 1.15 + rng() * 0.3, 1.05 + rng() * 0.3], rng() * Math.PI, 0, HARVEST_COLORS.feixe, 1, rng())
    }

    // Cesto de espigas na cabeceira leste, rumo à eira.
    push("jarro", "cesto-espigas", row, "sempre", [
        HARVEST_FIELD.maxX + 1.6 + rng() * 0.8,
        HARVEST_GROUND_Y + 0.02,
        rowZ,
      ], [0.95, 0.85 + rng() * 0.2, 0.95], rng() * Math.PI, 0, HARVEST_COLORS.cesto, 1, rng())
  }

  // Sombra de esteira na cabeceira leste: varas e esteira inclinada,
  // jarros de água embaixo. Descanso da sesta, não construção.
  const shadeX = HARVEST_FIELD.maxX + 4.5
  const shadeZ = (HARVEST_FIELD.minZ + HARVEST_FIELD.maxZ) / 2
  for (const dx of [-1.9, 1.9]) {
    for (const dz of [-1.5, 1.5]) {
      push("solido", "sombra-esteira", -1, "sempre", [shadeX + dx, HARVEST_GROUND_Y + 1.05, shadeZ + dz], [0.12, 2.1, 0.12], 0, 0, "#5f4630", 1, rng())
    }
  }
  push("tecido", "sombra-esteira", -1, "sempre", [shadeX, HARVEST_GROUND_Y + 2.2, shadeZ], [4.6, 3.8, 1], 0, -Math.PI / 2 + 0.16, HARVEST_COLORS.esteira, 0.96, rng())
  for (let i = 0; i < 3; i++) {
    push("jarro", "jarro-agua", -1, "sempre", [
        shadeX - 1.1 + i * 1.1,
        HARVEST_GROUND_Y + 0.02,
        shadeZ + 0.9 + (rng() - 0.5) * 0.4,
      ], [0.62, 0.78 + rng() * 0.2, 0.62], rng() * Math.PI, 0, HARVEST_COLORS.barro, 1, rng())
  }

  // Pedras de limite nos cantos do talhão.
  for (const cx of [HARVEST_FIELD.minX - 0.8, HARVEST_FIELD.maxX + 0.8]) {
    for (const cz of [HARVEST_FIELD.minZ - 0.8, HARVEST_FIELD.maxZ + 0.8]) {
      push("solido", "pedra-limite", -1, "sempre", [cx, HARVEST_GROUND_Y + 0.28, cz], [0.62, 0.56, 0.55], rng() * Math.PI, 0, HARVEST_COLORS.pedra, 1, rng())
    }
  }

  // Poeira de debulha/restolho derivando sobre o campo cortado.
  const dustCount = HARVEST_DUST_COUNTS[quality]
  for (let i = 0; i < dustCount; i++) {
    pieces.push({
      kind: "tecido",
      role: "poeira-debulha",
      group: -1,
      stage: "sempre",
      position: [
        HARVEST_FIELD.minX + rng() * spanX,
        HARVEST_GROUND_Y + 0.25 + rng() * 1.1,
        HARVEST_FIELD.minZ + rng() * spanZ,
      ],
      scale: [1.5 + rng() * 2.4, 0.9 + rng() * 1.4, 1],
      rotationY: rng() * Math.PI,
      tiltX: -Math.PI / 2,
      color: HARVEST_COLORS.poeira,
      alpha: 0.08 + rng() * 0.18,
      seed: rng(),
    })
  }

  return { rows, pieces }
}

/** Fileira já cortada nesta fração da colheita (sul para o norte). */
export function harvestRowCut(
  row: number,
  rows: number,
  harvestProgress: number,
): boolean {
  if (rows <= 0) return false
  return (row + 0.5) / rows <= clamp01(harvestProgress)
}

/* ------------------------------------------------------------------ */
/* Orçamentos medidos                                                  */
/* ------------------------------------------------------------------ */

export interface CleaningHarvestBudget<S> {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  pieces: number
  byKind: Record<CleaningHarvestPieceKind, number>
  state: S
}


/**
 * Orçamento da limpeza profunda: peças das estações conforme o
 * progresso da ronda + poeira quando há trabalho. Máx. 4 draw
 * calls instanciados, 3 no shadow pass; intensidade 0 devolve 0.
 */
export function deepCleaningBudget(
  quality: EnvironmentQuality,
  options: DeepCleaningOptions = {},
): CleaningHarvestBudget<DeepCleaningState> & { stations: number } {
  const state = deepCleaningState(options)
  if (state.intensity <= 0) {
    return { ...pieceBudgetOf([], () => false, state, CLEANING_HARVEST_TRIS), stations: 0 }
  }
  const layout = buildDeepCleaningLayout(quality)
  const budget = pieceBudgetOf(
    layout.pieces,
    (piece) => {
      if (piece.role === "poeira-palha") return state.dust > 0.01
      if (piece.stage === "sempre") return true
      const done = cleaningStationDone(
        piece.group,
        layout.stations,
        state.cleaningProgress,
      )
      return piece.stage === "depois" ? done : !done
    },
    state,
    CLEANING_HARVEST_TRIS,
  )
  return { ...budget, stations: layout.stations }
}

/**
 * Orçamento da colheita: espigas/restolho/feixes conforme a fração
 * cortada + poeira quando há trabalho seco. Máx. 4 draw calls
 * instanciados, 3 no shadow pass; intensidade 0 ou inverno
 * chuvoso devolvem 0.
 */
export function harvestBudget(
  quality: EnvironmentQuality,
  options: HarvestOptions = {},
): CleaningHarvestBudget<HarvestState> & { rows: number } {
  const state = harvestState(options)
  if (state.intensity <= 0 || state.fieldLevel <= 0.01) {
    return { ...pieceBudgetOf([], () => false, state, CLEANING_HARVEST_TRIS), rows: 0 }
  }
  const layout = buildHarvestLayout(quality)
  const budget = pieceBudgetOf(
    layout.pieces,
    (piece) => {
      if (piece.role === "poeira-debulha") return state.dust > 0.01
      if (piece.stage === "sempre") return true
      const cut = harvestRowCut(piece.group, layout.rows, state.harvestProgress)
      return piece.stage === "depois" ? cut : !cut
    },
    state,
    CLEANING_HARVEST_TRIS,
  )
  return { ...budget, rows: layout.rows }
}
