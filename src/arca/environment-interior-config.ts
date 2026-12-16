import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import { clamp01, type EnvironmentQuality } from "./environment-config"

/**
 * Interior vivo (rodada 6) — layout puro, sem Three.js.
 *
 * O ano dentro da arca como cenário instanciado (docs/ANO-DENTRO.md):
 * luz da faixa do tsohar com gradiente por pavimento, feixes com poeira,
 * lamparinas de óleo em suporte seguro, tulhas e jarros de estoque,
 * tanques de água por pavimento com canaleta, cama seca e baias de
 * compostagem seladas no inferior. Tudo apresentação: quem decide fase
 * da viagem e hora é o gameplay; aqui só se lê o estado.
 *
 * Camadas: três pavimentos, tsohar, porta fechada por Deus e alimento
 * armazenado são T (Gn 6:15-21; 7:16); lamparina, captação/tanque,
 * cama seca e compostagem selada são I declarado (ANO-DENTRO §4-6);
 * quantidades e ritmos são E de balanceamento visual. Nada de pedra
 * luminosa, alçapão de refugo ou objeto anacrônico (OFICIOS §13).
 *
 * Geometria medida do repo: pisos em y ≈ 0,65 / 4,85 / 9,05, módulos de
 * alojamento a partir de |z| = 4,46 — o corredor central |z| < 4,46 é
 * livre nos três pavimentos. As peças moram nas bordas do corredor
 * (|z| ≈ 3,4-4,1) e nas extremidades, mantendo a passagem |z| < 2,6
 * desimpedida (travado por teste). Conferir contra baias/áreas de
 * serviço na integração.
 */

export type VoyagePhase =
  | "chuva" // 40 dias (Gn 7:12)
  | "aguas" // águas prevalecem, deriva (Gn 7:19-24)
  | "repouso" // mês 7, dia 17 (Gn 8:4)
  | "baixa" // vento, topos visíveis (Gn 8:1-5)
  | "aves" // corvo e pomba (Gn 8:6-12)
  | "cobertura" // cobertura removida (Gn 8:13)
  | "espera" // terra seca, aguardando a ordem (Gn 8:14-17)

export const VOYAGE_PHASES: VoyagePhase[] = [
  "chuva",
  "aguas",
  "repouso",
  "baixa",
  "aves",
  "cobertura",
  "espera",
]

export type InteriorPartKind =
  | "tabua" // caixa: tulha, prateleira, tanque, baia de compostagem, esteira
  | "jarro" // lathe: jarro de estoque, lamparina, balde de couro/madeira
  | "vara" // cilindro: poste, canaleta, corda, travessa
  | "cama" // cone achatado: palha/serragem seca, feno
  | "chama" // cone emissivo: chama da lamparina
  | "feixe" // caixa translúcida aditiva: feixe de luz da tsohar
  | "poeira" // icosaedro pequeno: poeira suspensa no feixe
  | "agua" // caixa translúcida: superfície do tanque/cocho/poça de goteira
  | "gota" // tetraedro alongado: condensação no teto/parede e fio de goteira
  | "vapor" // cone translúcido aditivo: cheiro visual de feno/estoque

export interface InteriorPart {
  kind: InteriorPartKind
  position: [number, number, number]
  scale: [number, number, number]
  quaternion: [number, number, number, number]
  color: string
}

/** Pisos dos três pavimentos (módulos de alojamento do repo). */
export const DECK_FLOOR_Y = [0.65, 4.85, 9.05] as const
/** Pé-direito útil aproximado por pavimento. */
export const DECK_HEIGHT = 3.35

/** Perfil enxuto do jarro interno (peça pequena, vista de perto no corredor). */
export const INTERIOR_JAR_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.02, 0],
  [0.44, 0.18],
  [0.5, 0.5],
  [0.3, 0.88],
  [0.32, 1],
]
export const INTERIOR_JAR_SEGMENTS = 7

/** Triângulos por instância, das geometrias declaradas na cena. */
export const INTERIOR_TRIS: Record<InteriorPartKind, number> = {
  tabua: 12,
  jarro: (INTERIOR_JAR_PROFILE.length - 1) * INTERIOR_JAR_SEGMENTS * 2,
  vara: 28,
  cama: 24,
  chama: 24,
  feixe: 12,
  poeira: 4, // tetrahedronGeometry
  agua: 12,
  gota: 4, // tetrahedronGeometry alongado por escala
  vapor: 24, // coneGeometry de 8 segmentos, como cama/chama
}

const SHADOW_KINDS: InteriorPartKind[] = ["tabua", "jarro", "vara", "cama"]

export interface InteriorBudget {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  parts: number
  byKind: Record<InteriorPartKind, number>
}

export function interiorBudget(
  quality: EnvironmentQuality,
  phase: VoyagePhase,
  timeOfDay: number,
  seed?: number,
  atmosphereIntensity = 0,
): InteriorBudget {
  const parts = buildInteriorLayout(quality, phase, timeOfDay, seed, atmosphereIntensity)
  const byKind = Object.fromEntries(
    (Object.keys(INTERIOR_TRIS) as InteriorPartKind[]).map((kind) => [kind, 0]),
  ) as Record<InteriorPartKind, number>
  for (const part of parts) byKind[part.kind]++
  const present = (Object.keys(byKind) as InteriorPartKind[]).filter(
    (kind) => byKind[kind] > 0,
  )
  return {
    drawCalls: present.length,
    shadowDrawCalls: present.filter((kind) => SHADOW_KINDS.includes(kind)).length,
    triangles: present.reduce((sum, kind) => sum + byKind[kind] * INTERIOR_TRIS[kind], 0),
    parts: parts.length,
    byKind,
  }
}

/* ------------------------------------------------------------------ */
/* Estado do interior: fase da viagem × hora do dia                    */
/* ------------------------------------------------------------------ */

export interface InteriorState {
  /** Luz do dia fora da arca, 0-1 (hora + fase). */
  daylight: number
  /** Claridade por pavimento [inferior, intermediário, superior], 0-1. */
  deckLight: [number, number, number]
  /** Lamparinas acesas 0-1: noite, penumbra e pavimento inferior. */
  lamp: number
  /** Feixes da tsohar visíveis 0-1. */
  beam: number
  /** Poeira suspensa nos feixes 0-1. */
  dust: number
  /** Estoque de alimento restante 0-1 (jarros cheios visíveis). */
  stock: number
  /** Nível dos tanques de água 0-1. */
  water: number
  /** Compostagem acumulada 0-1 (enche ao longo do ano). */
  compost: number
  /** Inclinação lateral do feixe (rad, eixo X): sol de um lado só. */
  beamTilt: number
  /** Desvio longitudinal do feixe (rad, eixo Z): manhã/tarde. */
  beamLean: number
}

const PHASE_FACTOR: Record<
  VoyagePhase,
  { light: number; stock: number; water: number; compost: number }
> = {
  // Chuva: luz cinzenta o dia todo, tanque cheio de captação (ANO-DENTRO §5).
  chuva: { light: 0.34, stock: 0.94, water: 1, compost: 0.12 },
  aguas: { light: 0.78, stock: 0.7, water: 0.74, compost: 0.38 },
  repouso: { light: 0.86, stock: 0.54, water: 0.62, compost: 0.55 },
  baixa: { light: 0.95, stock: 0.4, water: 0.56, compost: 0.68 },
  aves: { light: 1, stock: 0.31, water: 0.5, compost: 0.78 },
  // Cobertura fora: luz plena no superior pela primeira vez (Gn 8:13).
  cobertura: { light: 1.45, stock: 0.23, water: 0.45, compost: 0.88 },
  espera: { light: 1.45, stock: 0.17, water: 0.42, compost: 0.95 },
}

/** Curva do dia: 0 à noite, pico ao meio-dia, ombros no amanhecer/entardecer. */
export function daylightAt(timeOfDay: number): number {
  const hour = ((timeOfDay % 24) + 24) % 24
  const elevation = Math.sin(((hour - 6) / 12) * Math.PI)
  return clamp01(elevation * 1.25)
}

export function interiorState(phase: VoyagePhase, timeOfDay: number): InteriorState {
  const hour = ((timeOfDay % 24) + 24) % 24
  const factor = PHASE_FACTOR[phase]
  const daylight = clamp01(daylightAt(hour) * factor.light)
  // Gradiente da tsohar: superior claro, intermediário em penumbra,
  // inferior quase escuro (ANO-DENTRO §4). Cobertura fora levanta todos.
  const lift = phase === "cobertura" || phase === "espera" ? 0.16 : 0
  const deckLight: [number, number, number] = [
    clamp01(daylight * 0.16 + lift * 0.4),
    clamp01(daylight * 0.45 + lift * 0.7),
    clamp01(daylight + lift),
  ]
  // Lamparina é luz de trabalho: acende quando o pavimento não enxerga.
  const lamp = clamp01(1 - deckLight[1] * 2.6)
  // Feixe precisa de sol direto: some à noite e na chuva fechada.
  const direct = clamp01((daylightAt(hour) - 0.35) * 1.8)
  const beam = clamp01(direct * (phase === "chuva" ? 0.12 : 1))
  const dust = clamp01(beam * 1.1)
  // Sol nasce de um lado e se põe do outro: o feixe atravessa o dia.
  const dayProgress = clamp01((hour - 6) / 12)
  const beamTilt = 0.62 - dayProgress * 0.5
  const beamLean = (dayProgress - 0.5) * 0.55
  return {
    daylight,
    deckLight,
    lamp,
    beam,
    dust,
    stock: factor.stock,
    water: factor.water,
    compost: factor.compost,
    beamTilt,
    beamLean,
  }
}

/* ------------------------------------------------------------------ */
/* Atmosfera do interior (rodada 13): condensação, goteiras e cheiro   */
/* ------------------------------------------------------------------ */

/**
 * Camada opt-in sobre o interior vivo: umidade da chuva condensando no
 * teto/parede com goteiras leves nas bordas do corredor, e o cheiro do
 * ano dentro tornado visível — volutas quentes sobre tulhas de estoque
 * e montes de feno/cama seca. É leitura de estado, não medidor: a
 * umidade seca conforme as águas baixam e a cobertura sai; o cheiro de
 * estoque acompanha o estoque que esvazia (Gn 6:21) e ventila quando a
 * cobertura é removida (Gn 8:13). Camada I/E declarada (ANO-DENTRO
 * §4-6): o texto não descreve goteira nem cheiro; nada aqui afirma
 * vazamento do casco — condensação é do ar úmido de dentro, não água
 * entrando pela madeira calafetada (Gn 6:14).
 */
export interface InteriorAtmosphereState {
  /** Intensidade opt-in 0-1; 0 = interior das rodadas 1-12 intacto. */
  intensity: number
  /** Condensação em teto/parede 0-1: pico na chuva, seca até a cobertura. */
  condensation: number
  /** Goteiras leves nas bordas 0-1: chuva forte, resíduo na deriva, depois 0. */
  drips: number
  /** Cheiro de feno/cama seca 0-1: presente o ano todo, cai devagar. */
  hayScent: number
  /** Cheiro de estoque (grão/jarro selado) 0-1: acompanha o estoque. */
  stockScent: number
}

const ATMOSPHERE_FACTOR: Record<VoyagePhase, { condensation: number; drips: number }> = {
  chuva: { condensation: 1, drips: 1 },
  aguas: { condensation: 0.45, drips: 0.25 },
  repouso: { condensation: 0.25, drips: 0.08 },
  baixa: { condensation: 0.12, drips: 0 },
  aves: { condensation: 0.06, drips: 0 },
  // Cobertura fora: o ar troca e a umidade some (Gn 8:13).
  cobertura: { condensation: 0, drips: 0 },
  espera: { condensation: 0, drips: 0 },
}

export function interiorAtmosphereState(
  phase: VoyagePhase,
  timeOfDay: number,
  intensity = 0,
): InteriorAtmosphereState {
  const amount = clamp01(intensity)
  if (amount === 0) {
    return { intensity: 0, condensation: 0, drips: 0, hayScent: 0, stockScent: 0 }
  }
  const factor = ATMOSPHERE_FACTOR[phase]
  const { stock } = interiorState(phase, timeOfDay)
  // Noite fria condensa um pouco mais; meio-dia seca a superfície.
  const nightBoost = 1 + (1 - daylightAt(timeOfDay)) * 0.18
  // Cobertura removida ventila o cheiro acumulado do ano.
  const ventilation = phase === "cobertura" || phase === "espera" ? 0.55 : 1
  return {
    intensity: amount,
    condensation: clamp01(factor.condensation * nightBoost) * amount,
    drips: factor.drips * amount,
    hayScent: clamp01(0.3 + stock * 0.7) * ventilation * amount,
    stockScent: stock * ventilation * amount,
  }
}

/* ------------------------------------------------------------------ */
/* Construção do layout                                                */
/* ------------------------------------------------------------------ */

const IDENTITY: [number, number, number, number] = [0, 0, 0, 1]

const COLORS = {
  tabua: "#8a6a45",
  tabuaEscura: "#6d5236",
  tabuaClara: "#a07a50",
  betume: "#2e2620",
  barro: "#a67c52",
  barroClaro: "#b98d5f",
  selo: "#c2a173",
  palha: "#c9b078",
  palhaEscura: "#a98f58",
  feno: "#b3a05e",
  compostagem: "#5d4c33",
  esteira: "#b59a68",
  manto: "#7a4a3a",
  mantoAzul: "#4a5a6d",
  chama: "#ffb347",
  feixe: "#ffe9c4",
  poeira: "#f5e6c8",
  agua: "#5d7d84",
  gota: "#b9cdd2",
  gotaEscura: "#8fa9b2",
  vaporGrao: "#d8bd7a",
  vaporFeno: "#c9b078",
  vaporVelho: "#9a8a5f",
}

type Quat = [number, number, number, number]

function axisAngle(ax: number, ay: number, az: number, angle: number): Quat {
  const s = Math.sin(angle / 2)
  return [ax * s, ay * s, az * s, Math.cos(angle / 2)]
}

function multiplyQuat(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a
  const [bx, by, bz, bw] = b
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ]
}

class Builder {
  parts: InteriorPart[] = []
  constructor(readonly rng: () => number) {}

  add(
    kind: InteriorPartKind,
    position: [number, number, number],
    scale: [number, number, number],
    color: string,
    quaternion: Quat = IDENTITY,
  ) {
    this.parts.push({ kind, position, scale, quaternion, color })
  }

  box(
    position: [number, number, number],
    scale: [number, number, number],
    color: string,
    quaternion: Quat = IDENTITY,
  ) {
    this.add("tabua", position, scale, color, quaternion)
  }

  /** Poste/viga/canaleta entre dois pontos (cilindro unitário no eixo Y). */
  beamBetween(
    from: [number, number, number],
    to: [number, number, number],
    thickness: number,
    color: string,
  ) {
    const dx = to[0] - from[0]
    const dy = to[1] - from[1]
    const dz = to[2] - from[2]
    const length = Math.hypot(dx, dy, dz)
    if (length < 1e-4) return
    // Quaternion que leva +Y à direção do segmento.
    const ux = dx / length
    const uy = dy / length
    const uz = dz / length
    const dot = uy
    let quat: Quat
    if (dot > 0.9999) quat = IDENTITY
    else if (dot < -0.9999) quat = [1, 0, 0, 0]
    else {
      // eixo = Y × u
      const ax = uz
      const az = -ux
      const inv = 1 / Math.hypot(ax, az)
      quat = axisAngle(ax * inv, 0, az * inv, Math.acos(Math.max(-1, Math.min(1, dot))))
    }
    this.add(
      "vara",
      [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
      [thickness, length, thickness],
      color,
      quat,
    )
  }

  jar(
    position: [number, number, number],
    diameter: number,
    height: number,
    color: string,
  ) {
    this.add("jarro", position, [diameter, height, diameter], color)
  }

  jitter(amount: number) {
    return (this.rng() - 0.5) * 2 * amount
  }
}

/** Tulha com prateleiras e jarros selados; jarros somem conforme o estoque. */
function addTulha(
  b: Builder,
  x: number,
  floorY: number,
  side: 1 | -1,
  stock: number,
  slots: number,
) {
  const z = side * 3.75
  // Estrutura: dois montantes, três prateleiras, fundo encostado na baia.
  for (const dx of [-1.7, 1.7]) {
    b.box([x + dx, floorY + 1.35, z], [0.16, 2.7, 0.9], COLORS.tabuaEscura)
  }
  b.box([x, floorY + 1.35, z + side * 0.42], [3.6, 2.7, 0.1], COLORS.tabuaEscura)
  const shelfYs = [0.45, 1.35, 2.25]
  for (const shelfY of shelfYs) {
    b.box([x, floorY + shelfY, z], [3.6, 0.1, 0.95], COLORS.tabua)
  }
  // Jarros por prateleira: os da frente saem primeiro quando o estoque cai.
  const perShelf = Math.max(2, Math.round(slots / shelfYs.length))
  const total = perShelf * shelfYs.length
  const filled = Math.round(total * stock)
  let placed = 0
  for (const shelfY of shelfYs) {
    for (let i = 0; i < perShelf; i++) {
      if (placed >= filled) return
      placed++
      const jx = x - 1.45 + (i / Math.max(1, perShelf - 1)) * 2.9 + b.jitter(0.05)
      const jz = z + b.jitter(0.12)
      const h = 0.62 + b.rng() * 0.22
      b.jar([jx, floorY + shelfY + 0.05, jz], 0.52, h, b.rng() > 0.5 ? COLORS.barro : COLORS.barroClaro)
      // Selo de barro na boca (Gn 6:21, estoque guardado).
      b.box([jx, floorY + shelfY + 0.05 + h + 0.03, jz], [0.3, 0.07, 0.3], COLORS.selo)
    }
  }
}

/** Tanque revestido de betume com superfície de água e canaleta de captação. */
function addTanque(
  b: Builder,
  x: number,
  floorY: number,
  side: 1 | -1,
  water: number,
) {
  const z = side * 3.55
  const w = 2.6
  const d = 1.5
  const h = 1.25
  b.box([x, floorY + 0.08, z], [w, 0.16, d], COLORS.tabuaEscura)
  for (const dz of [-d / 2, d / 2]) {
    b.box([x, floorY + h / 2, z + dz], [w, h, 0.12], COLORS.tabua)
  }
  for (const dx of [-w / 2, w / 2]) {
    b.box([x + dx, floorY + h / 2, z], [0.12, h, d], COLORS.tabua)
  }
  // Faixa de betume por dentro da borda: vedação visível (Gn 6:14).
  b.box([x, floorY + h - 0.1, z], [w - 0.1, 0.18, d - 0.1], COLORS.betume)
  if (water > 0.03) {
    b.add(
      "agua",
      [x, floorY + 0.18 + (h - 0.3) * water, z],
      [w - 0.24, 0.05, d - 0.24],
      COLORS.agua,
    )
  }
  // Canaleta de madeira descendo da cobertura/faixa até o tanque (I, §5).
  b.beamBetween(
    [x + 1.9, floorY + DECK_HEIGHT - 0.15, side * 4.25],
    [x + 0.7, floorY + h + 0.25, z],
    0.14,
    COLORS.tabuaClara,
  )
  // Baldes ao lado, prontos para a ronda da água.
  b.jar([x - 1.75, floorY, z - side * 0.35], 0.42, 0.5, COLORS.tabuaEscura)
  b.jar([x - 1.75, floorY, z + side * 0.35], 0.42, 0.5, COLORS.barro)
}

/** Lamparina de óleo em suporte de barro, longe da cama seca (ANO-DENTRO §4). */
function addLamparina(
  b: Builder,
  x: number,
  floorY: number,
  side: 1 | -1,
  lamp: number,
) {
  const z = side * 4.05
  b.beamBetween([x, floorY, z], [x, floorY + 1.55, z], 0.11, COLORS.tabuaEscura)
  b.box([x, floorY + 1.58, z], [0.55, 0.09, 0.55], COLORS.barro)
  b.jar([x, floorY + 1.62, z], 0.34, 0.2, COLORS.barroClaro)
  if (lamp > 0.04) {
    const flameH = 0.16 + lamp * 0.2
    b.add(
      "chama",
      [x, floorY + 1.82 + flameH / 2, z],
      [0.13, flameH, 0.13],
      COLORS.chama,
    )
  }
}

/** Monte de cama seca (palha/serragem) pronto para o rodízio das baias. */
function addCamaSeca(b: Builder, x: number, floorY: number, z: number, size: number) {
  b.add(
    "cama",
    [x, floorY + size * 0.22, z],
    [size * 2, size * 0.45, size * 1.6],
    b.rng() > 0.5 ? COLORS.palha : COLORS.palhaEscura,
    axisAngle(0, 1, 0, b.rng() * Math.PI),
  )
}

/** Baia de compostagem selada: tampa, cobertura de substrato e selo de betume. */
function addCompostagem(
  b: Builder,
  x: number,
  floorY: number,
  z: number,
  compost: number,
) {
  const w = 2.8
  const d = 2.2
  const h = 1.5
  for (const dz of [-d / 2, d / 2]) {
    b.box([x, floorY + h / 2, z + dz], [w, h, 0.14], COLORS.tabuaEscura)
  }
  for (const dx of [-w / 2, w / 2]) {
    b.box([x + dx, floorY + h / 2, z], [0.14, h, d], COLORS.tabuaEscura)
  }
  // Conteúdo coberto de substrato seco: sobe ao longo do ano, sem espetáculo.
  const fillH = 0.25 + compost * (h - 0.45)
  b.box([x, floorY + fillH / 2, z], [w - 0.3, fillH, d - 0.3], COLORS.compostagem)
  b.add(
    "cama",
    [x, floorY + fillH + 0.08, z],
    [w - 0.4, 0.22, d - 0.5],
    COLORS.palhaEscura,
  )
  // Tampa inclinada encostada e faixa de betume selando a junta.
  b.box(
    [x, floorY + h + 0.28, z - d / 2 - 0.25],
    [w, 0.1, 1.1],
    COLORS.tabua,
    axisAngle(1, 0, 0, -0.5),
  )
  b.box([x, floorY + h - 0.06, z], [w + 0.06, 0.14, d + 0.06], COLORS.betume)
}

export function buildInteriorLayout(
  quality: EnvironmentQuality,
  phase: VoyagePhase,
  timeOfDay: number,
  seed = 20250805,
  atmosphereIntensity = 0,
): InteriorPart[] {
  const rng = makeRng(seed)
  const b = new Builder(rng)
  const state = interiorState(phase, timeOfDay)
  const density = quality === "baixa" ? 0.55 : quality === "media" ? 0.8 : 1

  DECK_FLOOR_Y.forEach((floorY, deck) => {
    // Tulhas de estoque alternando os lados do corredor.
    const tulhaXs = [-42, -24, -6, 12, 30, 46]
    tulhaXs.forEach((x, i) => {
      if (quality === "baixa" && i % 2 === 1) return
      addTulha(b, x, floorY, i % 2 === 0 ? 1 : -1, state.stock, Math.round(15 * density))
    })

    // Tanques nas duas extremidades de cada pavimento.
    addTanque(b, -52, floorY, deck % 2 === 0 ? 1 : -1, state.water)
    addTanque(b, 52, floorY, deck % 2 === 0 ? -1 : 1, state.water)

    // Lamparinas ao longo do corredor, afastadas dos montes de cama.
    const lampStep = quality === "baixa" ? 24 : 16
    for (let x = -48; x <= 48; x += lampStep) {
      addLamparina(b, x, floorY, (x / lampStep) % 2 === 0 ? 1 : -1, state.lamp)
    }

    // Cama seca de reserva perto das extremidades.
    addCamaSeca(b, -57, floorY, 3.4, 1.15)
    addCamaSeca(b, 57, floorY, -3.4, 1.15)
    if (quality !== "baixa") addCamaSeca(b, -57, floorY, -3.4, 0.9)

    // Cocho/canaleta de água ao longo da borda do corredor (ronda §2).
    for (const side of [1, -1] as const) {
      b.box([0, floorY + 0.32, side * 4.18], [96, 0.5, 0.42], COLORS.tabuaEscura)
      if (state.water > 0.03) {
        b.add(
          "agua",
          [0, floorY + 0.2 + 0.3 * state.water, side * 4.18],
          [95.6, 0.04, 0.3],
          COLORS.agua,
        )
      }
    }
  })

  // Compostagem selada só no inferior, na extremidade leste (ANO-DENTRO §6).
  const lowerY = DECK_FLOOR_Y[0]
  addCompostagem(b, 61.5, lowerY, 2.6, state.compost)
  addCompostagem(b, 61.5, lowerY, -2.6, Math.min(1, state.compost * 0.85))
  addCompostagem(b, -61.5, lowerY, 0, Math.min(1, state.compost * 0.7))

  // Canto da família no superior leste: esteiras, mantos, mesa baixa (§7.1).
  const topY = DECK_FLOOR_Y[2]
  for (let i = 0; i < 4; i++) {
    const x = 55 + i * 2.6
    b.box([x, topY + 0.05, 2.9], [2.2, 0.1, 1.5], COLORS.esteira)
    b.box(
      [x + 0.4, topY + 0.14, 2.9],
      [1.3, 0.09, 1.1],
      i % 2 === 0 ? COLORS.manto : COLORS.mantoAzul,
      axisAngle(0, 1, 0, b.jitter(0.12)),
    )
  }
  b.box([58.5, topY + 0.32, -2.8], [3.4, 0.12, 1.6], COLORS.tabua)
  for (const dx of [-1.5, 1.5]) {
    b.box([58.5 + dx, topY + 0.15, -2.8], [0.16, 0.3, 1.4], COLORS.tabuaEscura)
  }
  b.jar([57.6, topY + 0.38, -2.8], 0.4, 0.5, COLORS.barro)
  b.jar([59.4, topY + 0.38, -2.8], 0.34, 0.42, COLORS.barroClaro)

  /* Feixes da tsohar + poeira: só com sol direto (beam > 0). */
  if (state.beam > 0.03) {
    const beamCount = quality === "baixa" ? 5 : quality === "media" ? 8 : 11
    const beamQuat = multiplyQuat(
      axisAngle(0, 0, 1, state.beamLean),
      axisAngle(1, 0, 0, state.beamTilt),
    )
    for (let i = 0; i < beamCount; i++) {
      const x = -50 + (i / Math.max(1, beamCount - 1)) * 100
      // Feixe principal: da faixa (y≈12,4, z≈10,2) ao piso do superior.
      b.add(
        "feixe",
        [x, topY + 1.9, 6.4],
        [3.4, 5.6, 0.9],
        COLORS.feixe,
        beamQuat,
      )
      // Eco fraco no intermediário: penumbra com direção (§4).
      if (quality !== "baixa" && i % 2 === 0) {
        b.add(
          "feixe",
          [x + 2, DECK_FLOOR_Y[1] + 1.7, 5.6],
          [2.6, 4.4, 0.7],
          COLORS.feixe,
          beamQuat,
        )
      }
    }

    // Poeira suspensa dentro do volume dos feixes do superior.
    const motes = Math.round(
      (quality === "baixa" ? 160 : quality === "media" ? 320 : 520) * state.dust,
    )
    for (let i = 0; i < motes; i++) {
      const x = -52 + rng() * 104
      const t = rng()
      const y = topY + 0.3 + t * 3.1
      const z = 8.6 - t * 4.6 + b.jitter(1.1)
      const s = 0.02 + rng() * 0.035
      b.add("poeira", [x, y, z], [s, s, s], COLORS.poeira)
    }
  }

  /* Atmosfera (rodada 13): camada opt-in gerada por último, com RNG
     próprio — intensidade 0 devolve o layout anterior idêntico, e
     ligada ela só acrescenta peças nas bordas do corredor. */
  const atmosphere = interiorAtmosphereState(phase, timeOfDay, atmosphereIntensity)
  if (atmosphere.intensity > 0) {
    const arng = makeRng(seed + 13013)
    const ab = new Builder(arng)
    const base =
      quality === "baixa"
        ? { condensation: 90, dripSites: 12, vapor: 36 }
        : quality === "media"
          ? { condensation: 160, dripSites: 20, vapor: 64 }
          : { condensation: 240, dripSites: 30, vapor: 96 }

    // Condensação: gotículas no teto de cada pavimento e escorrendo
    // pela parede das baias (|z| ≈ 4,3), nunca sobre a passagem.
    const droplets = Math.round(base.condensation * atmosphere.condensation)
    for (let i = 0; i < droplets; i++) {
      const floorY = DECK_FLOOR_Y[i % DECK_FLOOR_Y.length]
      const side = arng() > 0.5 ? 1 : -1
      const x = -58 + arng() * 116
      const onWall = arng() > 0.55
      const s = 0.03 + arng() * 0.05
      if (onWall) {
        ab.add(
          "gota",
          [x, floorY + 0.7 + arng() * 2.4, side * 4.34],
          [s, s * (2.2 + arng() * 2.4), s],
          arng() > 0.5 ? COLORS.gota : COLORS.gotaEscura,
        )
      } else {
        ab.add(
          "gota",
          [x, floorY + DECK_HEIGHT - 0.12 - arng() * 0.2, side * (3.1 + arng() * 1.2)],
          [s, s * 1.7, s],
          arng() > 0.5 ? COLORS.gota : COLORS.gotaEscura,
        )
      }
    }

    // Goteiras leves: fio fino descendo do teto na borda, gota na
    // ponta e poça rasa no piso encostada na baia — longe do caminho
    // da ronda e sem fingir vazamento do casco.
    const dripSites = Math.round(base.dripSites * atmosphere.drips)
    for (let i = 0; i < dripSites; i++) {
      const floorY = DECK_FLOOR_Y[i % DECK_FLOOR_Y.length]
      const side = i % 2 === 0 ? 1 : -1
      const x = -54 + arng() * 108
      const z = side * (3.55 + arng() * 0.6)
      const length = 0.5 + arng() * 1.3
      const topY = floorY + DECK_HEIGHT - 0.1
      ab.add(
        "gota",
        [x, topY - length / 2, z],
        [0.028, length, 0.028],
        COLORS.gota,
      )
      ab.add(
        "gota",
        [x, topY - length - 0.05, z],
        [0.055, 0.1, 0.055],
        COLORS.gotaEscura,
      )
      ab.add(
        "agua",
        [x, floorY + 0.025, z],
        [0.42 + arng() * 0.3, 0.025, 0.32 + arng() * 0.22],
        COLORS.agua,
      )
    }

    // Cheiro visual: volutas quentes subindo das tulhas (estoque) e
    // dos montes de feno/cama seca nas extremidades. A cor envelhece
    // com a fase: grão dourado no começo, tom gasto no fim do ano.
    const scent = Math.max(atmosphere.stockScent, atmosphere.hayScent)
    const wisps = Math.round(base.vapor * scent)
    const tulhaXs = [-42, -24, -6, 12, 30, 46]
    for (let i = 0; i < wisps; i++) {
      const floorY = DECK_FLOOR_Y[i % DECK_FLOOR_Y.length]
      const fromHay = arng() > 0.62
      const color = fromHay
        ? COLORS.vaporFeno
        : state.stock > 0.45
          ? COLORS.vaporGrao
          : COLORS.vaporVelho
      if (fromHay) {
        const endX = arng() > 0.5 ? -57 : 57
        const side = arng() > 0.5 ? 1 : -1
        ab.add(
          "vapor",
          [endX + ab.jitter(0.7), floorY + 0.85 + arng() * 0.9, side * 3.4 + ab.jitter(0.4)],
          [0.34 + arng() * 0.22, 0.8 + arng() * 0.7, 0.34 + arng() * 0.22],
          color,
          axisAngle(0, 1, 0, arng() * Math.PI),
        )
      } else {
        const tulhaIndex = Math.floor(arng() * tulhaXs.length)
        const side = tulhaIndex % 2 === 0 ? 1 : -1
        ab.add(
          "vapor",
          [
            tulhaXs[tulhaIndex] + ab.jitter(1.3),
            floorY + 2.15 + arng() * 0.85,
            side * 3.75 + ab.jitter(0.3),
          ],
          [0.3 + arng() * 0.24, 0.75 + arng() * 0.75, 0.3 + arng() * 0.24],
          color,
          axisAngle(0, 1, 0, arng() * Math.PI),
        )
      }
    }

    b.parts.push(...ab.parts)
  }

  return b.parts
}
