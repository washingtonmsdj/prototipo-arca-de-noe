import { smoothstep01, wrapHour } from "./environment-math"
import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import {
  clamp01,
  effectiveWind,
  type EnvironmentQuality,
  type ValleySeason,
} from "./environment-config"
import { JAR_PROFILE, JAR_SEGMENTS } from "./environment-canteiro-config"

/**
 * Vale em dia de mercado/escambo (rodada 19) — contrato puro, sem
 * Three.js.
 *
 * A sociedade que o texto pressupõe aparece também trocando: aldeia
 * de ofícios (Gn 4:20-22, T como arquétipos), vizinhos com troca
 * simples (decisão do dono) e caminho aldeia ↔ canteiro como trajeto
 * de troca (MUNDO §2.2-2.3). Esta camada veste um dia de escambo na
 * rua aberta entre o poço e as casas/tendas da aldeia: duas fileiras
 * de bancas de esteira com toldo de pelo de cabra/linho, mercadoria
 * em espécie sobre a esteira e poeira de rua pisada.
 *
 * O que NÃO entra, por documento: moeda (MUNDO §2.2 — troca é em
 * espécie, com medida de grão e pesos de pedra como leitura I),
 * templo/ídolo em destaque, guarda armada, vinho e carne no estoque
 * pré-dilúvio (OFICIOS §13). Gente é da frente de personagens: aqui
 * só mora o cenário da troca, sem duplicar vizinhos nem afirmar
 * preço, calendário de feira ou instituição — dia de mercado é
 * apresentação E sobre troca I; quem decide quando acontece, o que
 * se troca e a que custo é o gameplay.
 *
 * Padrão neutro travado: `intensity = 0` (o padrão do componente)
 * devolve forças 0 e orçamento 0 em qualquer hora/estação/chuva —
 * plugar sem passar a prop não muda o vale das rodadas 1-18. À
 * noite o escambo desmonta (bancas fechadas = nada desenhado), como
 * rua de aldeia de verdade, sem virar praça permanente.
 */

export type MarketTrade =
  | "graos"
  | "oleo"
  | "la-linho"
  | "bronze"
  | "cestos-fibra"
  | "olaria"

export interface MarketTradeProfile {
  id: MarketTrade
  /** Cor dominante da mercadoria (paleta terrosa sóbria). */
  goodsColor: string
  /** Cor do toldo: pelo de cabra escuro ou linho claro, por ofício. */
  canopyColor: string
}

/**
 * Ofícios da troca (OFICIOS/MUNDO §2.2): grão da eira, óleo em jarro
 * selado, lã/linho do rebanho e da fibra, bronze da forja (ferro é
 * raro/herdado, decisão do dono — não vira mercadoria comum), cestos
 * de junco/fibra e olaria de barro. Nada de vinho/carne/moeda.
 */
export const MARKET_TRADE_PROFILES: Record<MarketTrade, MarketTradeProfile> = {
  graos: { id: "graos", goodsColor: "#c9a45c", canopyColor: "#8a7350" },
  oleo: { id: "oleo", goodsColor: "#a9763f", canopyColor: "#6f5a40" },
  "la-linho": { id: "la-linho", goodsColor: "#d8cbb2", canopyColor: "#b7a888" },
  bronze: { id: "bronze", goodsColor: "#9a6a35", canopyColor: "#5f4c36" },
  "cestos-fibra": { id: "cestos-fibra", goodsColor: "#b08d55", canopyColor: "#7d6743" },
  olaria: { id: "olaria", goodsColor: "#a15f3d", canopyColor: "#8a7350" },
}

export const MARKET_TRADES = Object.keys(
  MARKET_TRADE_PROFILES,
) as MarketTrade[]

export interface MarketDayOptions {
  /** Intensidade da camada 0-1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Hora do dia 0-24. Padrão 9,5h: manhã de troca. */
  hour?: number
  /** Chuva 0-1: rua esvazia, poeira apaga. */
  rainIntensity?: number
  /** Vento explícito 0-1 para os toldos; sem prop, nasce da chuva. */
  windIntensity?: number
  /** Estação do vale. Padrão "neutra". */
  season?: ValleySeason
  /** Intensidade da estação 0-1. Padrão 1; 0 = neutra. */
  seasonIntensity?: number
}

export interface MarketDayState {
  intensity: number
  hour: number
  season: ValleySeason
  /** Fração das bancas montadas 0-1 (monta de manhã, desmonta ao entardecer). */
  stallsOpen: number
  /** Movimento da rua 0-1: pico na manhã, sesta no calor, fecha à noite. */
  bustle: number
  /** Poeira da rua pisada 0-1: pede movimento e chão seco. */
  dust: number
  /** Balanço dos toldos/panos 0-1 (vento efetivo, com brisa mínima de dia). */
  canopyFlutter: number
  /** Fartura visível da mercadoria 0-1: colheita da primavera no topo. */
  goodsLevel: number
}

/**
 * Bancas montadas por hora: monta entre 6h e 8h, rua cheia até o fim
 * da tarde, desmonta entre 17h30 e 19h30. Fora disso a rua volta a
 * ser só caminho — escambo é dia marcado, não praça fixa (E).
 */
export function marketStallsOpenAt(hour: number): number {
  const h = wrapHour(hour, 9.5)
  return smoothstep01(6, 8, h) * (1 - smoothstep01(17.5, 19.5, h))
}

/**
 * Movimento por hora, sem intensidade/estação/chuva: pico da manhã
 * (troca antes do calor), sesta curta no meio-dia, retomada menor à
 * tarde e esvaziamento com a desmontagem.
 */
export function marketBustleAt(hour: number): number {
  const h = wrapHour(hour, 9.5)
  const open = marketStallsOpenAt(h)
  if (open <= 0) return 0
  const morning = Math.exp(-(((h - 9.75) / 2.1) ** 2))
  const afternoon = Math.exp(-(((h - 15.75) / 1.7) ** 2)) * 0.62
  const siesta = 1 - Math.exp(-(((h - 13) / 1.05) ** 2)) * 0.38
  return clamp01(open * Math.max(morning, afternoon) * siesta)
}

/** Multiplicadores de estação (MUNDO §6): colheita enche, inverno esvazia. */
const SEASON_MARKET: Record<
  ValleySeason,
  { bustle: number; dust: number; goods: number }
> = {
  neutra: { bustle: 1, dust: 1, goods: 0.75 },
  "primeiras-chuvas": { bustle: 0.78, dust: 0.45, goods: 0.62 },
  "inverno-chuvoso": { bustle: 0.55, dust: 0.18, goods: 0.5 },
  primavera: { bustle: 1.15, dust: 0.85, goods: 1 },
  "verao-seco": { bustle: 0.9, dust: 1.35, goods: 0.82 },
}

export function marketDayState(options: MarketDayOptions = {}): MarketDayState {
  const intensity = clamp01(options.intensity ?? 0)
  const hour = wrapHour(options.hour ?? 9.5, 9.5)
  const season = options.season ?? "neutra"
  if (intensity === 0) {
    return {
      intensity: 0,
      hour,
      season,
      stallsOpen: 0,
      bustle: 0,
      dust: 0,
      canopyFlutter: 0,
      goodsLevel: 0,
    }
  }
  const rain = clamp01(options.rainIntensity ?? 0)
  const seasonT = clamp01(options.seasonIntensity ?? 1)
  const full = SEASON_MARKET[season]
  const mix = (neutral: number, value: number) =>
    neutral + (value - neutral) * seasonT
  const stallsOpen = clamp01(marketStallsOpenAt(hour) * intensity)
  // Chuva não fecha a banca montada de uma vez (toldo cobre a
  // mercadoria), mas esvazia a rua: movimento cai forte, poeira some.
  const bustle = clamp01(
    marketBustleAt(hour) *
      intensity *
      mix(1, full.bustle) *
      (1 - rain * 0.85),
  )
  const dust = clamp01(bustle * mix(1, full.dust) * (1 - rain))
  // Toldo mexe com o vento; de dia há brisa mínima do vale mesmo sem
  // prop de vento, para o tecido não ler como placa rígida.
  const flutter =
    stallsOpen > 0
      ? clamp01(0.14 + effectiveWind(rain, options.windIntensity) * 0.86) *
        intensity
      : 0
  return {
    intensity,
    hour,
    season,
    stallsOpen,
    bustle,
    dust,
    canopyFlutter: flutter,
    goodsLevel: clamp01(mix(SEASON_MARKET.neutra.goods, full.goods) * intensity),
  }
}

/* ------------------------------------------------------------------ */
/* Layout determinístico: rua de escambo entre poço e aldeia           */
/* ------------------------------------------------------------------ */

/**
 * Rua de troca: faixa aberta ao sul do poço (6, 76) e ao norte das
 * casas/tendas (z ≈ 94-130), a leste da eira (-52, 92) e do caminho
 * aldeia ↔ canteiro. Duas fileiras de bancas frente a frente com a
 * rua pisada no meio (z ≈ 87). Nenhuma banca dentro do casco, sobre
 * a rampa, na eira, no curral ou sobre casa/tenda — travado por teste.
 */
export const MARKET_STREET = {
  rowNorthZ: 84,
  rowSouthZ: 90.5,
  streetZ: 87.25,
  minX: -30,
  maxX: 29.5,
} as const

export type MarketPieceKind = "solido" | "monte" | "jarro" | "tecido"

export type MarketPieceRole =
  | "poste"
  | "travessa"
  | "caixa-fardo"
  | "medida-peso"
  | "banco"
  | "monte-grao"
  | "monte-fibra"
  | "jarro-oleo"
  | "cesto"
  | "vaso-olaria"
  | "toldo"
  | "esteira"
  | "pano-pendurado"
  | "poeira-rua"

export interface MarketPiece {
  kind: MarketPieceKind
  role: MarketPieceRole
  /** Banca dona da peça (-1 = rua/poeira, sem banca). */
  stall: number
  position: [number, number, number]
  /** Escala da geometria unitária por eixo. */
  scale: [number, number, number]
  /** Rotação em torno de Y (rad). */
  rotationY: number
  /**
   * Inclinação do quad de tecido em torno de X (rad): esteira/poeira
   * deitada (-π/2), toldo inclinado, pano pendurado vertical (0).
   * Peças sólidas ignoram (0).
   */
  tiltX: number
  color: string
  alpha: number
  seed: number
}

export interface MarketStall {
  trade: MarketTrade
  center: [number, number, number]
  /** 1 = fileira norte olhando para o sul; -1 = sul olhando para o norte. */
  facing: 1 | -1
  /** Ordem de montagem 0..n-1: quem monta primeiro desmonta por último. */
  openOrder: number
}

export interface MarketLayout {
  stalls: MarketStall[]
  pieces: MarketPiece[]
}

/** Bancas por qualidade: qualidade escala contagem, não draw calls. */
export const MARKET_STALL_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 8,
  media: 12,
  alta: 16,
}

/** Poeira da rua por qualidade (quads instanciados). */
export const MARKET_DUST_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 60,
  media: 110,
  alta: 170,
}

/** Triângulos por instância, das geometrias declaradas no componente. */
export const MARKET_TRIS: Record<MarketPieceKind, number> = {
  solido: 12, // boxGeometry
  monte: 24, // coneGeometry 8 lados com tampa
  jarro: (JAR_PROFILE.length - 1) * JAR_SEGMENTS * 2, // latheGeometry
  tecido: 2, // quad
}

const GROUND_Y = -0.3 // mesma cota do pátio/aldeia do canteiro vivo
const WOOD = "#7a5c3a"
const WOOD_DARK = "#5f4630"
const MAT = "#b39a68"
const STONE = "#8d8578"
const CLOTH_LIGHT = "#d8cbb2"
const CLOTH_MID = "#b7a888"

/**
 * Layout determinístico por seed. Bancas em duas fileiras frente a
 * frente; ofícios ciclam embaralhados para a rua não virar fileira de
 * um ofício só. Cada banca: 4 postes, 2 travessas, toldo inclinado,
 * esteira no chão e mercadoria do ofício sobre ela — montes de grão
 * com medida de madeira, jarros de óleo/olaria, fardos e panos de
 * lã/linho, caixas e peças de bronze, cestos de fibra. Pesos de
 * pedra e medida acompanham as bancas de grão/bronze: troca em
 * espécie medida, sem moeda (MUNDO §2.2).
 */
export function buildMarketLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): MarketLayout {
  const total = MARKET_STALL_COUNTS[quality]
  const rng = makeRng(seed ^ 0x6d657263) // "merc"
  const perRow = total / 2
  const span = MARKET_STREET.maxX - MARKET_STREET.minX
  const step = perRow > 1 ? span / (perRow - 1) : 0

  // Ofícios embaralhados deterministicamente, sem repetir em sequência.
  const trades: MarketTrade[] = []
  const bag = [...MARKET_TRADES]
  while (trades.length < total) {
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[bag[i], bag[j]] = [bag[j], bag[i]]
    }
    for (const trade of bag) {
      if (trades.length >= total) break
      if (trades[trades.length - 1] === trade) continue
      trades.push(trade)
    }
  }

  const stalls: MarketStall[] = []
  const pieces: MarketPiece[] = []
  // Posicional p/ enxugar o JS embarcado (chaves repetidas em 19 sítios);
  // ordem = campos de MarketPiece, avaliação/rng idênticos.
  const push = (
    kind: MarketPiece["kind"], role: MarketPiece["role"], stall: number,
    position: MarketPiece["position"], scale: MarketPiece["scale"],
    rotationY: number, tiltX: number, color: string, alpha: number,
    seed: number,
  ) => pieces.push({ kind, role, stall, position, scale, rotationY, tiltX, color, alpha, seed })

  for (let i = 0; i < total; i++) {
    const row = i < perRow ? 0 : 1
    const slot = i % perRow
    const facing: 1 | -1 = row === 0 ? 1 : -1
    const cx = MARKET_STREET.minX + slot * step + (rng() - 0.5) * 0.7
    const cz =
      (row === 0 ? MARKET_STREET.rowNorthZ : MARKET_STREET.rowSouthZ) +
      (rng() - 0.5) * 0.5
    const trade = trades[i]
    const profile = MARKET_TRADE_PROFILES[trade]
    // Monta do centro da rua para as pontas; desmonta na ordem inversa
    // é leitura do componente via stallsOpen — aqui só a ordem.
    const openOrder = Math.round(Math.abs(slot - (perRow - 1) / 2) * 2) + row
    stalls.push({ trade, center: [cx, GROUND_Y, cz], facing, openOrder })

    const halfW = 2.1 + rng() * 0.35
    const depth = 1.55
    const postH = 2.15 + rng() * 0.25
    // Postes e travessas de vara amarrada (caixa fina lê igual de longe).
    for (const dx of [-halfW, halfW]) {
      for (const dz of [-depth, depth]) {
        push("solido", "poste", i, [cx + dx, GROUND_Y + postH / 2, cz + dz], [0.13, postH, 0.13], 0, 0, WOOD_DARK, 1, rng())
      }
      push("solido", "travessa", i, [cx + dx, GROUND_Y + postH - 0.08, cz], [0.1, 0.1, depth * 2 + 0.3], 0, 0, WOOD, 1, rng())
    }
    push("solido", "travessa", i, [cx, GROUND_Y + postH + 0.12, cz - facing * depth], [halfW * 2 + 0.3, 0.1, 0.1], 0, 0, WOOD, 1, rng())
    // Toldo inclinado descendo para a rua; esteira de junco no chão.
    push("tecido", "toldo", i, [cx, GROUND_Y + postH + 0.18, cz], [halfW * 2 + 0.7, depth * 2 + 0.9, 1], facing === 1 ? 0 : Math.PI, -Math.PI / 2 + facing * 0.24, profile.canopyColor, 0.96, rng())
    push("tecido", "esteira", i, [cx, GROUND_Y + 0.04, cz + facing * 0.25], [halfW * 2 + 0.4, depth * 2 + 0.6, 1], 0, -Math.PI / 2, MAT, 0.92, rng())
    // Banco baixo atrás da esteira, onde senta quem troca.
    push("solido", "banco", i, [cx + (rng() - 0.5) * 1.2, GROUND_Y + 0.22, cz - facing * (depth - 0.35)], [1.5, 0.16, 0.5], (rng() - 0.5) * 0.2, 0, WOOD, 1, rng())

    const goodsZ = cz + facing * 0.55
    const jitterX = () => (rng() - 0.5) * (halfW * 1.5)
    if (trade === "graos") {
      for (let k = 0; k < 3; k++) {
        push("monte", "monte-grao", i, [cx - halfW * 0.55 + k * halfW * 0.55, GROUND_Y + 0.42, goodsZ], [1.25 + rng() * 0.3, 0.85 + rng() * 0.25, 1.25 + rng() * 0.3], rng() * Math.PI, 0, profile.goodsColor, 1, rng())
      }
      // Medida de grão de madeira e pesos de pedra: espécie medida.
      push("solido", "medida-peso", i, [cx + halfW * 0.72, GROUND_Y + 0.3, goodsZ + facing * 0.55], [0.62, 0.6, 0.62], rng() * 0.6, 0, WOOD, 1, rng())
      for (let k = 0; k < 3; k++) {
        push("solido", "medida-peso", i, [cx + halfW * 0.35 + k * 0.34, GROUND_Y + 0.11, goodsZ + facing * 0.95], [0.26 - k * 0.05, 0.22 - k * 0.04, 0.26 - k * 0.05], rng() * Math.PI, 0, STONE, 1, rng())
      }
    } else if (trade === "oleo" || trade === "olaria") {
      const jars = trade === "oleo" ? 5 : 7
      for (let k = 0; k < jars; k++) {
        const h = 0.72 + rng() * 0.5
        push("jarro", trade === "oleo" ? "jarro-oleo" : "vaso-olaria", i, [
            cx - halfW * 0.7 + (k % 4) * halfW * 0.46 + jitterX() * 0.18,
            GROUND_Y + 0.05,
            goodsZ + (k >= 4 ? -facing * 0.75 : facing * 0.25),
          ], [0.62 + rng() * 0.22, h, 0.62 + rng() * 0.22], rng() * Math.PI, 0, k % 3 === 0 ? "#8a5a38" : profile.goodsColor, 1, rng())
      }
    } else if (trade === "la-linho") {
      for (let k = 0; k < 4; k++) {
        push("solido", "caixa-fardo", i, [
            cx - halfW * 0.6 + (k % 2) * halfW * 0.85,
            GROUND_Y + 0.3 + Math.floor(k / 2) * 0.58,
            goodsZ - facing * 0.2,
          ], [1.35, 0.55, 0.95], (rng() - 0.5) * 0.24, 0, k % 2 === 0 ? CLOTH_LIGHT : CLOTH_MID, 1, rng())
      }
      // Panos pendurados na travessa da rua, balançando com o toldo.
      for (let k = 0; k < 3; k++) {
        push("tecido", "pano-pendurado", i, [
            cx - halfW * 0.62 + k * halfW * 0.62,
            GROUND_Y + postH - 0.62,
            cz + facing * (depth + 0.12),
          ], [1.05, 1.25, 1], facing === 1 ? 0 : Math.PI, 0, k % 2 === 0 ? CLOTH_LIGHT : "#9a6a52", 0.95, rng())
      }
    } else if (trade === "bronze") {
      for (let k = 0; k < 3; k++) {
        push("solido", "caixa-fardo", i, [cx - halfW * 0.62 + k * halfW * 0.62, GROUND_Y + 0.32, goodsZ], [1.15, 0.64, 0.9], (rng() - 0.5) * 0.3, 0, WOOD_DARK, 1, rng())
        // Peças de bronze sobre a caixa: lâminas/fivelas como bloco fino.
        push("solido", "medida-peso", i, [cx - halfW * 0.62 + k * halfW * 0.62, GROUND_Y + 0.7, goodsZ], [0.72, 0.09, 0.34], (rng() - 0.5) * 0.9, 0, profile.goodsColor, 1, rng())
      }
      for (let k = 0; k < 3; k++) {
        push("solido", "medida-peso", i, [cx + halfW * 0.4 + k * 0.34, GROUND_Y + 0.11, goodsZ + facing * 0.9], [0.26 - k * 0.05, 0.22 - k * 0.04, 0.26 - k * 0.05], rng() * Math.PI, 0, STONE, 1, rng())
      }
    } else {
      // cestos-fibra: cestos (perfil de jarro em cor de fibra) e montes
      // de junco/fibra por fiar.
      for (let k = 0; k < 5; k++) {
        push("jarro", "cesto", i, [
            cx - halfW * 0.68 + (k % 3) * halfW * 0.58,
            GROUND_Y + 0.05,
            goodsZ + (k >= 3 ? -facing * 0.8 : facing * 0.3),
          ], [0.78 + rng() * 0.2, 0.62 + rng() * 0.3, 0.78 + rng() * 0.2], rng() * Math.PI, 0, k % 2 === 0 ? profile.goodsColor : "#96754a", 1, rng())
      }
      push("monte", "monte-fibra", i, [cx + halfW * 0.62, GROUND_Y + 0.36, goodsZ - facing * 0.55], [1.3, 0.72, 1.3], rng() * Math.PI, 0, "#c2a468", 1, rng())
    }
  }

  // Poeira da rua pisada entre as fileiras, derivando devagar.
  const dustCount = MARKET_DUST_COUNTS[quality]
  for (let i = 0; i < dustCount; i++) {
    pieces.push({
      kind: "tecido",
      role: "poeira-rua",
      stall: -1,
      position: [
        MARKET_STREET.minX - 3 + rng() * (span + 6),
        GROUND_Y + 0.16 + rng() * 0.85,
        MARKET_STREET.streetZ + (rng() - 0.5) * 5.4,
      ],
      scale: [1.6 + rng() * 2.6, 1 + rng() * 1.6, 1],
      rotationY: rng() * Math.PI,
      tiltX: -Math.PI / 2,
      color: "#cbb489",
      alpha: 0.1 + rng() * 0.2,
      seed: rng(),
    })
  }

  return { stalls, pieces }
}

/**
 * Orçamento medido por construção: peças das bancas montadas nesta
 * hora (montagem/desmontagem por ordem) + poeira quando há movimento.
 * Máx. 4 draw calls instanciados (sólidos, montes, jarros,
 * tecido/poeira), 3 no shadow pass; intensidade 0 ou noite fechada
 * devolvem 0 em tudo.
 */
export function marketBudget(
  quality: EnvironmentQuality,
  options: MarketDayOptions = {},
): {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  stalls: number
  pieces: number
  byKind: Record<MarketPieceKind, number>
  state: MarketDayState
} {
  const state = marketDayState(options)
  const empty: Record<MarketPieceKind, number> = {
    solido: 0,
    monte: 0,
    jarro: 0,
    tecido: 0,
  }
  if (state.intensity <= 0 || state.stallsOpen <= 0) {
    return {
      drawCalls: 0,
      shadowDrawCalls: 0,
      triangles: 0,
      stalls: 0,
      pieces: 0,
      byKind: empty,
      state,
    }
  }
  const layout = buildMarketLayout(quality)
  const openStalls = openMarketStalls(layout, state.stallsOpen)
  const openCount = openStalls.size
  const byKind = { ...empty }
  let pieces = 0
  for (const piece of layout.pieces) {
    const isDust = piece.role === "poeira-rua"
    if (isDust ? state.dust <= 0.01 : !openStalls.has(piece.stall)) continue
    byKind[piece.kind]++
    pieces++
  }
  const present = (Object.keys(byKind) as MarketPieceKind[]).filter(
    (kind) => byKind[kind] > 0,
  )
  return {
    drawCalls: present.length,
    shadowDrawCalls: present.filter((kind) => kind !== "tecido").length,
    triangles: present.reduce(
      (sum, kind) => sum + byKind[kind] * MARKET_TRIS[kind],
      0,
    ),
    stalls: openCount,
    pieces,
    byKind,
    state,
  }
}

/** Índices das bancas montadas nesta fração de abertura (ordem do layout). */
export function openMarketStalls(
  layout: MarketLayout,
  stallsOpen: number,
): Set<number> {
  const openCount = Math.round(clamp01(stallsOpen) * layout.stalls.length)
  return new Set(
    layout.stalls
      .map((stall, index) => ({ stall, index }))
      .sort((a, b) => a.stall.openOrder - b.stall.openOrder || a.index - b.index)
      .slice(0, openCount)
      .map(({ index }) => index),
  )
}
