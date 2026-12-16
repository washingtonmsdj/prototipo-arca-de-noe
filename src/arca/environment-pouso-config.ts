import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import type { EnvironmentQuality } from "./environment-config"
import {
  IDENTITY,
  quatAxisAngle,
  quatFromUpTo,
  quatMultiply,
  quatY,
  smoothstep01,
} from "./environment-math"
import {
  CANTEIRO_TRIS,
  type CanteiroPart,
  type CanteiroPartKind,
} from "./environment-canteiro-config"

/**
 * Cenário do pouso (rodada 7) — layout puro, sem Three.js.
 *
 * Segundo cenário de terras altas (docs/MUNDO.md §8, docs/DEPOIS-DA-SAIDA.md):
 * terra lavada que verdeja, arca repousada em encosta firme, altar de
 * pedras do lugar, acampamento da família, plantio inicial e rebanho
 * solto. "Montes de Ararate" é região (Gn 8:4 — T), não pico: as cristas
 * ao fundo são genéricas, sem cone reconhecível, placa, coordenada ou
 * relíquia; neve só longe, no horizonte. Nada de ruína para saquear,
 * ossada espetacular, fóssil ou cidade fundada.
 *
 * Ordem das fases é a do texto (Gn 8:17–20): saída dos animais por
 * grupos, altar antes de casa/curral/plantação, e só depois o modo
 * livre pós-arco (E aprovado pelo dono). Por isso:
 * - `saida`: lama em placas, troncos encalhados, poças, rastros de
 *   descida e dispersão, rebanho ainda perto da rampa, acampamento
 *   mínimo, altar ainda não levantado (só o lugar limpo e pedras soltas);
 * - `altar`: altar de pedras construído com fogo e fumaça sóbrios
 *   (sem gore nem espetáculo), acampamento crescendo, primeiros sulcos;
 * - `modo-livre`: altar mantido com cinza e lenha ao lado — sacrifício
 *   não se repete como sistema —, tendas e uma casa de barro, curral,
 *   plantio verde com mudas de oliveira/figueira (sem vinha na v1),
 *   rebanho pastando com crias. A arca continua marco, não desmontada.
 *
 * A arca em si é o GLB existente: aqui vão o leito de repouso (pedras e
 * troncos de apoio, rampa de terra do lado da porta) e `ARK_REST`, o
 * transform inclinado para a integração posicionar o modelo. Quem decide
 * beat/cronologia é o gameplay; aqui é só apresentação por prop.
 *
 * Orçamento: peças instanciadas nos mesmos 7 tipos do canteiro + 1 malha
 * de terreno deslocada = até 8 draw calls. Tudo noCollision.
 */

export type PousoPhase = "saida" | "altar" | "modo-livre"

export interface PousoPhaseState {
  /** Verde pioneiro → pasto/plantio estabelecido. */
  greenFactor: number
  /** Lama e poças da terra recém-lavada. */
  mudFactor: number
  /** Acampamento: do mínimo da saída à casa de barro do modo livre. */
  campFactor: number
  /** Plantio inicial (sulcos e brotos); zero na saída, por ordem do texto. */
  plantingFactor: number
  altarBuilt: boolean
  /** Fogo só no beat do altar; modo livre mantém cinza, sem repetir. */
  altarFire: boolean
  /** Rebanho: 0 colado na rampa, 1 pastando longe/no curral. */
  herdSpread: number
}

export function pousoPhaseState(phase: PousoPhase): PousoPhaseState {
  switch (phase) {
    case "saida":
      return {
        greenFactor: 0.25,
        mudFactor: 1,
        campFactor: 0.3,
        plantingFactor: 0,
        altarBuilt: false,
        altarFire: false,
        herdSpread: 0.15,
      }
    case "altar":
      return {
        greenFactor: 0.5,
        mudFactor: 0.55,
        campFactor: 0.65,
        plantingFactor: 0.35,
        altarBuilt: true,
        altarFire: true,
        herdSpread: 0.55,
      }
    case "modo-livre":
      return {
        greenFactor: 1,
        mudFactor: 0.15,
        campFactor: 1,
        plantingFactor: 1,
        altarBuilt: true,
        altarFire: false,
        herdSpread: 1,
      }
  }
}

/**
 * Repouso da arca (E de encenação sobre T): inclinada de leve em encosta
 * firme, proa/popa sem leitura de navio — é caixa pousada, não barco
 * encalhado de filme. A integração aplica isto ao GLB do exterior;
 * `rotation` é Euler XYZ em radianos (roll leve + pitch menor).
 */
export const ARK_REST = {
  position: [0, 2.1, 0] as const,
  rotation: [0.035, 0, 0.02] as const,
  /** Pegada do casco no chão (300 × 50 côvados; 135 × 22,5 m no côvado
   * adotado de 0,45 m, faixa de interpretação 135–156 m). */
  footprint: { halfLength: 67.5, halfWidth: 11.25 } as const,
  /** Lado da porta/rampa de terra (sul, +z), como no canteiro. */
  doorSide: 1 as const,
}

/** Altar em ponto aberto com vista para o vale (Gn 8:20; MUNDO §8). */
export const ALTAR_POSITION = { x: -38, z: 58 } as const

/** Segmentos da malha de terreno por qualidade (tris = seg² × 2). */
export const POUSO_GROUND_SEGMENTS: Record<EnvironmentQuality, number> = {
  baixa: 40,
  media: 56,
  alta: 72,
}
export const POUSO_GROUND_SIZE = 780

const COLORS = {
  vara: "#7a5c3d",
  varaEscura: "#5d4630",
  troncoEncalhado: "#6e5a44",
  tabua: "#96754e",
  barro: "#b08d63",
  barroClaro: "#c2a173",
  barroEscuro: "#96754f",
  junco: "#c9b078",
  peloCabra: "#4e4238",
  jarro: "#a9744f",
  jarroClaro: "#bd8a5f",
  pedra: "#7d7668",
  pedraClara: "#948b7a",
  pedraEscura: "#5f594e",
  cinza: "#8f8a80",
  lama: "#6b563e",
  lamaClara: "#82704f",
  terraLavada: "#9a8563",
  poca: "#5d7268",
  corrego: "#4d6b63",
  capim: "#7d9455",
  capimNovo: "#93a95e",
  oliveira: "#6d7f4a",
  zimbro: "#55684a",
  broto: "#86a354",
  sulco: "#5e4a33",
  ovelha: "#ddd2ba",
  cabra: "#a98f6f",
  cabraEscura: "#7c6750",
  caminho: "#9a8563",
  caminhoClaro: "#ab9671",
  rastro: "#5e4c36",
  linho: "#d8cbb2",
  la: "#b7a68c",
  fogo: "#ff8a3c",
  fumaca: "#cfd4d2",
  crista: "#8a927f",
  cristaLonge: "#7e8a94",
  neve: "#e8ecec",
} as const

type Vec3 = [number, number, number]

/* ------------------------------------------------------------------ */
/* Terreno: planalto alto lavado, vale ao sul, cristas genéricas       */
/* ------------------------------------------------------------------ */

/**
 * Cota do terreno do pouso. Planalto achatado sob a arca (leito firme),
 * descendo para o vale ao sul (+z, onde ficam altar, acampamento e
 * plantio) e subindo para encostas ao norte. Sem pico: a subida é
 * encosta larga, e as cristas do horizonte são peças separadas.
 */
export function pousoGroundY(x: number, z: number): number {
  const raw =
    -z * 0.045 +
    Math.sin(x * 0.012) * 1.7 +
    Math.cos(z * 0.015) * 1.3 +
    Math.max(0, -z - 90) * 0.09 +
    Math.max(0, Math.abs(x) - 190) * 0.035
  const d = Math.hypot(x / 100, z / 58)
  const blend = smoothstep01(0.5, 1.35, d)
  return raw * blend - 0.4 * (1 - blend)
}

/** Linha do córrego de degelo a leste (outro rio: MUNDO §3, "depois"). */
export function pousoStreamX(z: number): number {
  return 118 + Math.sin(z * 0.02) * 16
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/**
 * Cor do vértice do terreno: lama/terra lavada na saída, verdejando por
 * manchas conforme a fase; encosta alta mais pedra/capim seco, margem do
 * córrego mais verde. Puro e testável; a cena só aplica.
 */
export function pousoGroundColor(
  x: number,
  z: number,
  phase: PousoPhase,
): [number, number, number] {
  const state = pousoPhaseState(phase)
  const y = pousoGroundY(x, z)
  const patch = 0.5 + 0.5 * Math.sin(x * 0.045 + Math.cos(z * 0.05) * 2.1)
  let color = mixRgb(
    hexToRgb(COLORS.lamaClara),
    hexToRgb(COLORS.terraLavada),
    patch,
  )
  const green = state.greenFactor * smoothstep01(0.25, 0.85, patch)
  color = mixRgb(color, hexToRgb(COLORS.capim), green * 0.75)
  // Encosta alta e longe: capim seco e pedra, sem neve no chão jogável.
  const high = smoothstep01(6, 26, y)
  color = mixRgb(color, hexToRgb(COLORS.pedraClara), high * 0.55)
  // Margem do córrego sempre um pouco mais viva.
  const stream = 1 - smoothstep01(4, 18, Math.abs(x - pousoStreamX(z)))
  color = mixRgb(color, hexToRgb(COLORS.capimNovo), stream * 0.35)
  return color
}

/* ------------------------------------------------------------------ */
/* Orçamento                                                           */
/* ------------------------------------------------------------------ */

const SHADOW_KINDS: CanteiroPartKind[] = ["vara", "tabua", "jarro", "cone"]

export interface PousoBudget {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  parts: number
  groundTriangles: number
  byKind: Record<CanteiroPartKind, number>
}

export function pousoBudget(
  quality: EnvironmentQuality,
  phase: PousoPhase,
  seed?: number,
): PousoBudget {
  const parts = buildPousoLayout(quality, phase, seed)
  const byKind = Object.fromEntries(
    (Object.keys(CANTEIRO_TRIS) as CanteiroPartKind[]).map((kind) => [kind, 0]),
  ) as Record<CanteiroPartKind, number>
  for (const part of parts) byKind[part.kind]++
  const present = (Object.keys(byKind) as CanteiroPartKind[]).filter(
    (kind) => byKind[kind] > 0,
  )
  const segments = POUSO_GROUND_SEGMENTS[quality]
  const groundTriangles = segments * segments * 2
  return {
    // Peças instanciadas + a malha de terreno.
    drawCalls: present.length + 1,
    shadowDrawCalls: present.filter((kind) => SHADOW_KINDS.includes(kind)).length,
    triangles:
      groundTriangles +
      present.reduce((sum, kind) => sum + byKind[kind] * CANTEIRO_TRIS[kind], 0),
    parts: parts.length,
    groundTriangles,
    byKind,
  }
}

/* ------------------------------------------------------------------ */
/* Construção do layout                                                */
/* ------------------------------------------------------------------ */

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

  ground(x: number, z: number): number {
    return pousoGroundY(x, z)
  }

  box(center: Vec3, size: Vec3, color: string, rotY = 0) {
    this.add("tabua", center, size, color, quatY(rotY))
  }

  /** Caixa apoiada no terreno (centro sobe metade da altura). */
  boxOnGround(x: number, z: number, size: Vec3, color: string, rotY = 0, lift = 0) {
    this.box([x, this.ground(x, z) + size[1] / 2 + lift, z], size, color, rotY)
  }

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

  post(x: number, z: number, height: number, diameter = 0.22) {
    const y = this.ground(x, z)
    this.pole([x, y, z], [x, y + height, z], diameter)
  }

  jar(x: number, z: number, height: number, color: string, width = 0.78) {
    this.add(
      "jarro",
      [x, this.ground(x, z), z],
      [height * width, height, height * width],
      color,
    )
  }

  cone(x: number, z: number, diameter: number, height: number, color: string, lift = 0) {
    this.add(
      "cone",
      [x, this.ground(x, z) + lift + height / 2, z],
      [diameter, height, diameter],
      color,
    )
  }

  groundDisc(x: number, z: number, diameter: number, color: string, rotY = 0, squash = 0.72) {
    this.add(
      "caminho",
      [x, this.ground(x, z) + 0.07, z],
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
      const size = 1.2 + t * 3
      this.add(
        "fumaca",
        [x + t * 5, y + i * 1.3, z + t * 1.8],
        [size, size * 0.72, size],
        COLORS.fumaca,
        quatY(i * 1.3),
      )
    }
  }
}

function isInsideArk(x: number, z: number, margin = 2): boolean {
  return (
    Math.abs(x) < ARK_REST.footprint.halfLength + margin &&
    Math.abs(z) < ARK_REST.footprint.halfWidth + margin
  )
}

/** Leito de repouso: apoios de pedra/tronco e rampa de terra da porta. */
function buildArkRest(b: LayoutBuilder, rng: () => number) {
  // Apoios sob o casco inclinado: mais altos no lado norte (roll leve).
  for (let x = -60; x <= 60; x += 15) {
    for (const side of [-1, 1] as const) {
      const z = side * 9.5
      const height = side < 0 ? 2.5 : 1.7
      const y = b.ground(x, z)
      b.box([x, y + height / 2, z], [3.4, height, 2.6], COLORS.pedra, (rng() - 0.5) * 0.2)
      b.pole([x - 2.4, y + height + 0.25, z], [x + 2.4, y + height + 0.25, z], 0.55, COLORS.varaEscura)
    }
  }
  // Rampa de terra e pedra descendo da porta (x ≈ -55, sul), como a de
  // embarque mas de terra lavada: degraus largos, sem andaime.
  for (let step = 0; step < 6; step++) {
    const z = 14 + step * 3.4
    const width = 11 - step * 0.7
    const height = 2.6 - step * 0.42
    const y = b.ground(-55, z)
    b.box([-55, y + height / 2 - 0.3, z], [width, height, 3.8], step % 2 ? COLORS.lamaClara : COLORS.terraLavada)
  }
  // Troncos encalhados e junco arrastado encostados no casco (recuo).
  for (let i = 0; i < 9; i++) {
    const x = -58 + i * 14 + (rng() - 0.5) * 5
    const side = i % 2 ? 1 : -1
    const z = side * (14.5 + rng() * 3)
    const y = b.ground(x, z) + 0.35
    const angle = rng() * Math.PI
    b.pole(
      [x - Math.cos(angle) * 3.2, y, z - Math.sin(angle) * 3.2],
      [x + Math.cos(angle) * 3.2, y + 0.15, z + Math.sin(angle) * 3.2],
      0.5,
      COLORS.troncoEncalhado,
    )
  }
}

/** Terra lavada: placas de lama, poças, pedras expostas, verde pioneiro. */
function buildWashedLand(
  b: LayoutBuilder,
  quality: EnvironmentQuality,
  state: PousoPhaseState,
  rng: () => number,
) {
  const q = quality === "baixa" ? 0.5 : quality === "media" ? 0.78 : 1
  const scatter = (count: number, place: (x: number, z: number) => void) => {
    let placed = 0
    let guard = 0
    while (placed < count && guard++ < count * 30) {
      const x = (rng() * 2 - 1) * 230
      const z = -150 + rng() * 320
      if (isInsideArk(x, z, 6)) continue
      if (Math.hypot(x - ALTAR_POSITION.x, z - ALTAR_POSITION.z) < 10) continue
      if (Math.abs(x - pousoStreamX(z)) < 8) continue
      place(x, z)
      placed++
    }
  }

  // Placas de lama secando: muitas na saída, poucas no modo livre.
  scatter(Math.round(120 * q * state.mudFactor), (x, z) => {
    b.groundDisc(x, z, 4 + rng() * 7, rng() < 0.5 ? COLORS.lama : COLORS.lamaClara, rng() * 3)
  })
  // Poças que viram córrego: somem conforme a terra seca.
  scatter(Math.round(36 * q * state.mudFactor), (x, z) => {
    b.groundDisc(x, z, 2.5 + rng() * 4.5, COLORS.poca, rng() * 3, 0.6)
  })
  // Pedra exposta pela lavagem: fica em todas as fases.
  scatter(Math.round(90 * q), (x, z) => {
    const s = 0.5 + rng() * 1.6
    b.boxOnGround(x, z, [s, s * 0.65, s * 0.85], rng() < 0.5 ? COLORS.pedra : COLORS.pedraClara, rng() * 3)
  })
  // Capim pioneiro em manchas, crescendo com o verde da fase.
  scatter(Math.round(220 * q * state.greenFactor), (x, z) => {
    b.cone(x, z, 1 + rng() * 1.8, 0.55 + rng() * 0.8, rng() < 0.5 ? COLORS.capim : COLORS.capimNovo)
  })
  // Zimbro rasteiro de altitude e arbusto seco de encosta.
  scatter(Math.round(46 * q), (x, z) => {
    b.cone(x, z, 1.8 + rng() * 2.2, 1 + rng() * 1.1, COLORS.zimbro)
  })
  // Troncos e galhos encalhados longe do casco (recuo, sem espetáculo).
  scatter(Math.round(22 * q * (0.4 + state.mudFactor * 0.6)), (x, z) => {
    const y = b.ground(x, z) + 0.3
    const angle = rng() * Math.PI
    const len = 2.5 + rng() * 4
    b.pole(
      [x - Math.cos(angle) * len, y, z - Math.sin(angle) * len],
      [x + Math.cos(angle) * len, y + 0.1, z + Math.sin(angle) * len],
      0.42,
      COLORS.troncoEncalhado,
    )
  })

  // Córrego de degelo a leste: discos de água descendo o vale.
  for (let z = -150; z <= 170; z += quality === "baixa" ? 9 : 6.5) {
    const x = pousoStreamX(z)
    b.groundDisc(x, z, 7.5, COLORS.corrego, Math.atan2(1, 0.35), 1.5)
    if (rng() < 0.7) {
      b.cone(x - 6 - rng() * 4, z + (rng() - 0.5) * 5, 1.6, 1.5, COLORS.capimNovo)
    }
  }

  // Oliveira brotando na encosta abrigada (o ramo de Gn 8:11 veio daqui).
  const ox = 62
  const oz = 82
  const oy = b.ground(ox, oz)
  b.pole([ox, oy, oz], [ox + 0.7, oy + 2.6, oz + 0.3], 0.55, COLORS.varaEscura)
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2
    b.cone(
      ox + 0.7 + Math.cos(angle) * 1.7,
      oz + 0.3 + Math.sin(angle) * 1.5,
      3.4,
      1.7,
      COLORS.oliveira,
      2.5 + (i % 2) * 0.5,
    )
  }

  // Cristas genéricas do horizonte: encosta larga, sem cone nomeável.
  const ridges = quality === "baixa" ? 14 : quality === "media" ? 20 : 26
  for (let i = 0; i < ridges; i++) {
    const angle = (i / ridges) * Math.PI * 2 + rng() * 0.12
    const radius = 300 + rng() * 130
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const width = 130 + rng() * 150
    const height = 42 + rng() * 55
    b.add(
      "cone",
      [x, height / 2 - 6, z],
      [width, height, width * (0.55 + rng() * 0.3)],
      rng() < 0.5 ? COLORS.crista : COLORS.cristaLonge,
      quatY(angle),
    )
    // Neve só nas cristas mais altas e longe — nunca no chão jogável.
    if (height > 78) {
      b.add(
        "cone",
        [x, height - 6 - height * 0.14, z],
        [width * 0.34, height * 0.3, width * 0.22],
        COLORS.neve,
        quatY(angle),
      )
    }
  }
}

/** Altar de pedras do lugar (Gn 8:20); antes, só o lugar limpo. */
function buildAltar(b: LayoutBuilder, state: PousoPhaseState, rng: () => number) {
  const { x: cx, z: cz } = ALTAR_POSITION
  const gy = b.ground(cx, cz)
  // Clareira batida com vista para o vale.
  b.groundDisc(cx, cz, 15, COLORS.caminhoClaro, 0.4, 0.85)

  if (!state.altarBuilt) {
    // Saída: pedras soltas juntadas ao lado, altar ainda não levantado.
    for (let i = 0; i < 10; i++) {
      const angle = rng() * Math.PI * 2
      const radius = 3.5 + rng() * 3
      const s = 0.7 + rng() * 0.9
      b.boxOnGround(
        cx + Math.cos(angle) * radius,
        cz + Math.sin(angle) * radius,
        [s, s * 0.7, s * 0.85],
        COLORS.pedra,
        rng() * 3,
      )
    }
    return
  }

  // Plataforma de pedras em camadas irregulares, sem cantaria monumental.
  const layers: Array<{ w: number; d: number; h: number }> = [
    { w: 5.2, d: 4.2, h: 0.55 },
    { w: 4.3, d: 3.4, h: 0.55 },
    { w: 3.4, d: 2.7, h: 0.6 },
  ]
  let y = gy
  layers.forEach((layer, index) => {
    const stones = 7 - index
    for (let i = 0; i < stones; i++) {
      const t = stones === 1 ? 0.5 : i / (stones - 1)
      const sx = cx - layer.w / 2 + t * layer.w
      for (const side of [-1, 1] as const) {
        b.box(
          [sx + (rng() - 0.5) * 0.25, y + layer.h / 2, cz + side * (layer.d / 2 - 0.4)],
          [layer.w / stones + 0.35, layer.h, 0.85],
          rng() < 0.5 ? COLORS.pedra : COLORS.pedraClara,
          (rng() - 0.5) * 0.18,
        )
      }
    }
    b.box([cx, y + layer.h / 2, cz], [layer.w - 0.6, layer.h * 0.9, layer.d - 1.2], COLORS.pedraEscura)
    y += layer.h
  })
  // Topo: cinza e lenha. No beat do altar há fogo; depois, memória.
  b.add(
    "caminho",
    [cx, y + 0.06, cz],
    [2.7, 2.1, 1],
    COLORS.cinza,
    quatMultiply(quatY(0.3), quatAxisAngle([1, 0, 0], -Math.PI / 2)),
  )
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI + 0.4
    b.pole(
      [cx - Math.cos(angle) * 0.95, y + 0.22, cz - Math.sin(angle) * 0.7],
      [cx + Math.cos(angle) * 0.95, y + 0.3, cz + Math.sin(angle) * 0.7],
      0.24,
      COLORS.varaEscura,
    )
  }
  if (state.altarFire) {
    b.fire(cx, cz, 1.5, y + 0.25)
    b.smoke(cx, y + 2.4, cz, 7)
  } else {
    // Modo livre: lenha empilhada ao lado, lugar limpo e mantido —
    // sem repetir o sacrifício como ritual farmável (DEPOIS §8.2).
    for (let i = 0; i < 6; i++) {
      const lx = cx + 4.6
      const lz = cz - 1.6 + (i % 3) * 0.75
      const ly = b.ground(lx, lz) + 0.3 + Math.floor(i / 3) * 0.55
      b.pole([lx - 1.3, ly, lz], [lx + 1.3, ly, lz], 0.48, COLORS.vara)
    }
  }
}

/** Tenda de pelo de cabra (mesmo vocabulário do canteiro). */
function buildTent(b: LayoutBuilder, cx: number, cz: number, rotY: number, size: number) {
  const gy = b.ground(cx, cz)
  const height = size * 0.52
  b.add(
    "cone",
    [cx, gy + height / 2, cz],
    [size, height, size * 0.86],
    COLORS.peloCabra,
    quatY(rotY),
  )
  b.post(cx, cz, height + 0.7, 0.14)
  for (let i = 0; i < 5; i++) {
    const angle = rotY + (i / 5) * Math.PI * 2 + 0.4
    b.pole(
      [cx + Math.cos(angle) * size * 0.32, gy + height * 0.55, cz + Math.sin(angle) * size * 0.28],
      [cx + Math.cos(angle) * size * 0.62, b.ground(cx + Math.cos(angle) * size * 0.62, cz + Math.sin(angle) * size * 0.55), cz + Math.sin(angle) * size * 0.55],
      0.05,
      COLORS.varaEscura,
    )
  }
  b.jar(cx + size * 0.55, cz + size * 0.3, 0.95, COLORS.jarroClaro)
}

/** Acampamento da família: mínimo na saída, casa de barro no modo livre. */
function buildCamp(b: LayoutBuilder, state: PousoPhaseState, rng: () => number) {
  const tents: Array<[number, number, number, number]> = [
    [26, 58, 0.4, 7],
    [40, 66, -0.3, 6.5],
    [18, 72, 0.9, 6],
    [52, 56, 0.1, 7.5],
    [34, 82, -0.6, 6],
    [58, 74, 0.7, 5.5],
  ]
  const tentCount = Math.max(2, Math.round(tents.length * state.campFactor))
  tents.slice(0, tentCount).forEach(([x, z, rot, size]) => buildTent(b, x, z, rot, size))

  // Fogueira doméstica com pedras, jarros e lenha (cozinha, não altar).
  const fx = 34
  const fz = 62
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    b.boxOnGround(fx + Math.cos(angle) * 1.15, fz + Math.sin(angle) * 1.15, [0.55, 0.42, 0.5], COLORS.pedra, angle)
  }
  b.fire(fx, fz, 0.85, b.ground(fx, fz) + 0.12)
  b.smoke(fx, b.ground(fx, fz) + 1.6, fz, 5)
  for (let i = 0; i < Math.round(4 + state.campFactor * 6); i++) {
    b.jar(28 + rng() * 14, 56 + rng() * 10, 0.85 + rng() * 0.4, i % 2 ? COLORS.jarro : COLORS.jarroClaro)
  }
  for (let i = 0; i < 5; i++) {
    const lx = 44
    const lz = 60 + (i % 3) * 0.7
    const ly = b.ground(lx, lz) + 0.28 + Math.floor(i / 3) * 0.5
    b.pole([lx - 1.4, ly, lz], [lx + 1.4, ly, lz], 0.44, COLORS.varaEscura)
  }

  if (state.campFactor < 1) return

  // Modo livre: uma casa de barro de pátio (sem fundar cidade), varal e
  // tulha pequena de semente guardada.
  const hx = 8
  const hz = 88
  const wallH = 2.7
  const gy = b.ground(hx, hz)
  b.box([hx, gy + wallH / 2, hz - 3.2], [8.5, wallH, 0.45], COLORS.barro)
  b.box([hx - 4.25, gy + wallH / 2, hz], [0.45, wallH, 6.8], COLORS.barroClaro)
  b.box([hx + 4.25, gy + wallH / 2, hz], [0.45, wallH, 6.8], COLORS.barro)
  b.box([hx - 2.6, gy + wallH / 2, hz + 3.2], [3.3, wallH, 0.45], COLORS.barroClaro)
  b.box([hx + 2.9, gy + wallH / 2, hz + 3.2], [2.7, wallH, 0.45], COLORS.barro)
  b.box([hx, gy + wallH + 0.18, hz], [9.4, 0.3, 7.7], COLORS.junco)
  for (let i = 0; i < 6; i++) {
    const bx = hx - 3.6 + i * 1.45
    b.pole([bx, gy + wallH - 0.05, hz - 3.9], [bx, gy + wallH - 0.05, hz + 3.9], 0.2, COLORS.varaEscura)
  }
  b.jar(hx + 5.4, hz + 2.4, 1.15, COLORS.jarro)
  b.cone(hx - 6.2, hz + 2, 2.6, 2, COLORS.junco)

  const lineA: Vec3 = [16, b.ground(16, 84) + 2.1, 84]
  const lineB: Vec3 = [26, b.ground(26, 82) + 2.1, 82]
  b.post(lineA[0], lineA[2], 2.3, 0.12)
  b.post(lineB[0], lineB[2], 2.3, 0.12)
  b.pole(lineA, lineB, 0.045, COLORS.varaEscura)
  ;[COLORS.linho, COLORS.la, COLORS.linho].forEach((color, i) => {
    const t = 0.25 + i * 0.25
    b.box(
      [lineA[0] + (lineB[0] - lineA[0]) * t, lineA[1] - 0.55, lineA[2] + (lineB[2] - lineA[2]) * t],
      [1.25, 1.05, 0.06],
      color,
      Math.atan2(lineB[2] - lineA[2], lineB[0] - lineA[0]),
    )
  })
}

/** Plantio inicial: sulcos, brotos e mudas de anos (sem vinha na v1). */
function buildPlanting(
  b: LayoutBuilder,
  quality: EnvironmentQuality,
  state: PousoPhaseState,
  rng: () => number,
) {
  if (state.plantingFactor <= 0) return
  const q = quality === "baixa" ? 0.55 : quality === "media" ? 0.8 : 1
  const rows = Math.max(2, Math.round(7 * state.plantingFactor))
  for (let row = 0; row < rows; row++) {
    const z = 48 + row * 5.2
    for (let x = -94; x <= -56; x += 4.6) {
      b.groundDisc(x, z, 5.4, COLORS.sulco, 0, 0.34)
      const sprouts = Math.round(3 * q * state.plantingFactor)
      for (let s = 0; s < sprouts; s++) {
        b.cone(
          x - 1.6 + s * 1.6 + (rng() - 0.5) * 0.5,
          z + (rng() - 0.5) * 0.7,
          0.65,
          0.55 + state.plantingFactor * 0.75,
          rng() < 0.5 ? COLORS.broto : COLORS.capimNovo,
        )
      }
    }
  }
  if (state.plantingFactor < 1) return

  // Modo livre: cerca baixa de galhos e mudas de oliveira/figueira —
  // plantio de anos, não colheita instantânea (DEPOIS §8.2).
  const fence = (a: Vec3, c: Vec3) => {
    const len = Math.hypot(c[0] - a[0], c[2] - a[2])
    const posts = Math.max(2, Math.round(len / 3.2))
    for (let i = 0; i <= posts; i++) {
      const t = i / posts
      b.post(a[0] + (c[0] - a[0]) * t, a[2] + (c[2] - a[2]) * t, 1.05, 0.11)
    }
    b.pole(
      [a[0], b.ground(a[0], a[2]) + 0.85, a[2]],
      [c[0], b.ground(c[0], c[2]) + 0.85, c[2]],
      0.08,
      COLORS.varaEscura,
    )
  }
  fence([-98, 0, 43], [-52, 0, 43])
  fence([-98, 0, 84], [-52, 0, 84])
  fence([-98, 0, 43], [-98, 0, 84])
  fence([-52, 0, 43], [-52, 0, 84])

  for (const [x, z] of [[-88, 92], [-74, 95], [-60, 92], [-67, 99]] as const) {
    const y = b.ground(x, z)
    b.pole([x, y, z], [x + 0.25, y + 1.7, z], 0.3, COLORS.varaEscura)
    b.cone(x + 0.25, z, 2.5, 1.5, COLORS.oliveira, 1.6)
  }
}

/** Animal de rebanho como cenário: corpo, cabeça e pernas instanciados. */
function buildHerdAnimal(
  b: LayoutBuilder,
  x: number,
  z: number,
  rotY: number,
  scale: number,
  color: string,
  grazing: boolean,
) {
  const gy = b.ground(x, z)
  const cos = Math.cos(rotY)
  const sin = Math.sin(rotY)
  const local = (lx: number, lz: number): [number, number] => [
    x + lx * cos + lz * sin,
    z - lx * sin + lz * cos,
  ]
  const bodyY = gy + 0.78 * scale
  b.box([x, bodyY, z], [1.25 * scale, 0.68 * scale, 0.58 * scale], color, rotY)
  // Lã/pelo como volume por cima do corpo.
  b.add(
    "cone",
    [x, bodyY + 0.3 * scale, z],
    [1.15 * scale, 0.55 * scale, 0.62 * scale],
    color,
    quatY(rotY),
  )
  const [hx, hz] = local(0.82 * scale, 0)
  const headY = grazing ? gy + 0.42 * scale : gy + 0.95 * scale
  b.box([hx, headY, hz], [0.42 * scale, 0.4 * scale, 0.34 * scale], COLORS.cabraEscura, rotY)
  b.pole(
    [x + 0.55 * scale * cos, bodyY + 0.1 * scale, z - 0.55 * scale * sin],
    [hx, headY + 0.08 * scale, hz],
    0.2 * scale,
    color,
  )
  for (const [lx, lz] of [[0.45, 0.2], [0.45, -0.2], [-0.45, 0.2], [-0.45, -0.2]] as const) {
    const [px, pz] = local(lx * scale, lz * scale)
    b.pole([px, b.ground(px, pz), pz], [px, gy + 0.55 * scale, pz], 0.11 * scale, COLORS.cabraEscura)
  }
}

/** Rebanho solto e rastros da dispersão (Gn 8:17–19; DEPOIS §3). */
function buildHerdAndTracks(
  b: LayoutBuilder,
  quality: EnvironmentQuality,
  phase: PousoPhase,
  state: PousoPhaseState,
  rng: () => number,
) {
  // Rastros descendo a rampa e se afastando: pegada/capim pisado contam
  // a dispersão sem radar nem marcador de coleção.
  const trail = (points: Array<[number, number]>, spacing: number, size: number) => {
    for (let s = 0; s < points.length - 1; s++) {
      const [ax, az] = points[s]
      const [cx, cz] = points[s + 1]
      const len = Math.hypot(cx - ax, cz - az)
      const steps = Math.max(1, Math.round(len / spacing))
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps
        b.groundDisc(
          ax + (cx - ax) * t + (rng() - 0.5) * 2.4,
          az + (cz - az) * t + (rng() - 0.5) * 2.4,
          size + rng() * 1.4,
          rng() < 0.6 ? COLORS.rastro : COLORS.caminho,
          Math.atan2(cz - az, cx - ax),
          0.5,
        )
      }
    }
  }
  trail([[-55, 30], [-38, 46], [ALTAR_POSITION.x, ALTAR_POSITION.z]], 4.5, 3.4)
  trail([[-30, 38], [6, 52], [34, 62]], 5, 3.6)
  if (phase !== "saida") {
    trail([[40, 66], [74, 60], [104, 52]], 5.5, 3.2)
    trail([[-44, 62], [-70, 70], [-96, 86]], 6, 3)
  }

  const count = quality === "baixa" ? 8 : quality === "media" ? 12 : 16
  for (let i = 0; i < count; i++) {
    let x: number
    let z: number
    if (phase === "saida") {
      // Ainda perto da rampa e do pé da encosta, saindo por levas.
      x = -48 + (i % 6) * 11 + (rng() - 0.5) * 5
      z = 34 + Math.floor(i / 6) * 9 + (rng() - 0.5) * 4
    } else if (phase === "altar") {
      x = -6 + (i % 6) * 13 + (rng() - 0.5) * 7
      z = 44 + Math.floor(i / 6) * 13 + (rng() - 0.5) * 6
    } else {
      // Modo livre: pasto e curral a leste, longe do plantio.
      x = 70 + (i % 6) * 8.5 + (rng() - 0.5) * 5
      z = 34 + Math.floor(i / 6) * 12 + (rng() - 0.5) * 6
    }
    const sheep = i % 3 !== 2
    buildHerdAnimal(
      b,
      x,
      z,
      rng() * Math.PI * 2,
      0.9 + rng() * 0.25,
      sheep ? COLORS.ovelha : i % 2 ? COLORS.cabra : COLORS.cabraEscura,
      rng() < 0.65,
    )
  }

  if (phase !== "modo-livre") return

  // Crias só depois de estação/salto de tempo (DEPOIS §2.3) e curral
  // simples de cerca de galhos com cocho e feno.
  for (let i = 0; i < 4; i++) {
    buildHerdAnimal(b, 78 + i * 9 + rng() * 3, 58 + rng() * 6, rng() * Math.PI * 2, 0.55, COLORS.ovelha, true)
  }
  const corral = { x: 92, z: 46, w: 44, d: 34 }
  const fenceRun = (a: Vec3, c: Vec3) => {
    const len = Math.hypot(c[0] - a[0], c[2] - a[2])
    const posts = Math.max(2, Math.round(len / 3.4))
    for (let i = 0; i <= posts; i++) {
      const t = i / posts
      b.post(a[0] + (c[0] - a[0]) * t, a[2] + (c[2] - a[2]) * t, 1.25, 0.13)
    }
    for (const h of [0.55, 1.05]) {
      b.pole(
        [a[0], b.ground(a[0], a[2]) + h, a[2]],
        [c[0], b.ground(c[0], c[2]) + h, c[2]],
        0.09,
        COLORS.varaEscura,
      )
    }
  }
  const { x, z, w, d } = corral
  fenceRun([x - w / 2, 0, z - d / 2], [x + w / 2, 0, z - d / 2])
  fenceRun([x - w / 2, 0, z + d / 2], [x + w / 2, 0, z + d / 2])
  fenceRun([x - w / 2, 0, z - d / 2], [x - w / 2, 0, z + d / 2])
  fenceRun([x + w / 2, 0, z - d / 2], [x + w / 2, 0, z + d / 2])
  b.cone(x - 12, z + 6, 3.6, 2.5, COLORS.junco)
  b.boxOnGround(x + 8, z - 6, [3.4, 0.7, 0.9], COLORS.tabua)
}

/**
 * Layout completo do pouso. Determinístico por seed; a fase muda o que
 * existe (ordem do texto), não só a paleta.
 */
export function buildPousoLayout(
  quality: EnvironmentQuality,
  phase: PousoPhase,
  seed = 20250805,
): CanteiroPart[] {
  const state = pousoPhaseState(phase)
  const rng = makeRng(seed ^ 0x706f7573) // "pous"
  const b = new LayoutBuilder()
  buildArkRest(b, rng)
  buildWashedLand(b, quality, state, rng)
  buildAltar(b, state, rng)
  buildCamp(b, state, rng)
  buildPlanting(b, quality, state, rng)
  buildHerdAndTracks(b, quality, phase, state, rng)
  return b.parts
}
