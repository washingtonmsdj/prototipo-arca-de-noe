import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import { clamp01, type EnvironmentQuality } from "./environment-config"
import {
  ALTAR_POSITION,
  ARK_REST,
  pousoGroundY,
  pousoPhaseState,
  type PousoPhase,
} from "./environment-pouso-config"

/**
 * Vale pós-saída: dispersão visual e trilhas novas (rodada 17) —
 * contrato puro, sem Three.js.
 *
 * Camada opt-in sobre o cenário do pouso (rodada 7), seguindo
 * docs/DEPOIS-DA-SAIDA.md §3: os animais saem por grupos e se
 * espalham (Gn 8:17–19 — T); rotas, ritmos e destinos são I/E
 * declarados, sem mapa de migração, marcador de coleção ou radar.
 *
 * 1. **Saída por levas** (§3.2.1): aves primeiro em voos que ganham
 *    altura e distância; pequenos mamíferos e répteis para cobertura
 *    próxima e margem do córrego; grandes herbívoros para o vale
 *    aberto; carnívoros por último, longe e sem espetáculo. O
 *    rebanho limpo é a exceção doméstica (I, §3.2.4): não dispersa,
 *    fica perto do curral/pasto — sem afirmar que todo limpo virou
 *    gado no mesmo dia.
 * 2. **Rastros, não radar** (§3.2.2): trilhas novas de capim pisado,
 *    pegadas na lama que seca por fase, penas caídas nas rotas das
 *    aves e ninhos vazios na cobertura contam a partida. Marca nasce
 *    quando a leva passa (`reveal`) e desbota conforme a terra seca;
 *    nenhuma marca dentro do casco, sobre a rampa ou na clareira do
 *    altar.
 * 3. **Presença decrescente** (§3.2.3): conforme o progresso da
 *    dispersão avança, os grupos selvagens ficam raros e distantes —
 *    ver um grupo partir e não voltar, sem grind de encontros nem
 *    completar espécies. Sem predação encenada (§3.3): no máximo
 *    pegadas que se cruzam longe do acampamento.
 *
 * Não duplica os animais da frente deles nem o corvo/pomba dos beats:
 * aqui são silhuetas distantes de leva e sinais no chão, leitura de
 * cenário. Quem decide fase/progresso é o gameplay/integração.
 *
 * Padrão neutro travado: `intensity = 0` (o padrão do componente)
 * devolve forças 0 e orçamento 0 em qualquer fase/progresso —
 * plugar sem passar a prop não muda o pouso das rodadas 1–16.
 */

export type DispersalClass =
  | "aves"
  | "pequenos-cobertura"
  | "repteis-margem"
  | "grandes-herbivoros"
  | "carnivoros"
  | "rebanho-limpo"

export interface DispersalClassProfile {
  id: DispersalClass
  /**
   * Progresso da dispersão em que a leva começa a partir (ordem de
   * DEPOIS §3.2.1). O rebanho limpo nunca parte: limiar 1 e presença
   * cheia perto do curral.
   */
  departure: number
  /** Presença visual restante com dispersão completa (0–1). */
  finalPresence: number
  /** Altura típica da silhueta distante, em metros (E). */
  silhouetteHeight: number
  /** 1 = voa (ganha altura na rota); 0 = anda pelo chão. */
  flight: number
  color: string
}

export const DISPERSAL_CLASS_PROFILES: Record<
  DispersalClass,
  DispersalClassProfile
> = {
  aves: {
    id: "aves",
    departure: 0.02,
    finalPresence: 0.1,
    silhouetteHeight: 0.55,
    flight: 1,
    color: "#6e6250",
  },
  "pequenos-cobertura": {
    id: "pequenos-cobertura",
    departure: 0.18,
    finalPresence: 0.16,
    silhouetteHeight: 0.45,
    flight: 0,
    color: "#8a6f4d",
  },
  "repteis-margem": {
    id: "repteis-margem",
    departure: 0.3,
    finalPresence: 0.12,
    silhouetteHeight: 0.32,
    flight: 0,
    color: "#6d7a52",
  },
  "grandes-herbivoros": {
    id: "grandes-herbivoros",
    departure: 0.42,
    finalPresence: 0.2,
    silhouetteHeight: 1.7,
    flight: 0,
    color: "#7c6750",
  },
  carnivoros: {
    id: "carnivoros",
    departure: 0.68,
    finalPresence: 0.06,
    silhouetteHeight: 0.95,
    flight: 0,
    color: "#5d4c38",
  },
  "rebanho-limpo": {
    id: "rebanho-limpo",
    departure: 1,
    finalPresence: 1,
    silhouetteHeight: 0.95,
    flight: 0,
    color: "#cfc0a4",
  },
}

export const DISPERSAL_CLASSES = Object.keys(
  DISPERSAL_CLASS_PROFILES,
) as DispersalClass[]

/** Pé da rampa de terra do pouso: onde toda leva começa. */
export const DISPERSAL_ORIGIN = { x: -55, z: 34 } as const

/**
 * Progresso padrão por fase quando a integração não passa o seu:
 * saída ainda perto, altar com levas a caminho, modo livre com a
 * dispersão assentada e presença selvagem rara.
 */
export const DISPERSAL_PHASE_PROGRESS: Record<PousoPhase, number> = {
  saida: 0.22,
  altar: 0.58,
  "modo-livre": 1,
}

export interface DispersalOptions {
  /** Intensidade da camada 0–1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Fase do pouso. Padrão "saida". */
  phase?: PousoPhase
  /** Progresso da dispersão 0–1; padrão deriva da fase. */
  progress?: number
}

export interface DispersalState {
  intensity: number
  phase: PousoPhase
  progress: number
  /** Presença visual por classe 0–1 (selvagens decaem, rebanho fica). */
  presence: Record<DispersalClass, number>
  /** Frescor das trilhas novas: lama da saída lê forte, seca desbota. */
  trailFreshness: number
  /** Força das silhuetas de leva 0–1. */
  silhouettes: number
  /** Força das marcas no chão 0–1. */
  marks: number
}

/**
 * Presença de uma classe num progresso, sem intensidade da camada:
 * cheia antes da partida, decaindo até o resíduo raro da classe
 * conforme a leva se afasta. O rebanho limpo permanece.
 */
export function dispersalPresenceAt(
  dispersalClass: DispersalClass,
  progress: number,
): number {
  const profile = DISPERSAL_CLASS_PROFILES[dispersalClass]
  const p = clamp01(progress)
  if (dispersalClass === "rebanho-limpo") return 1
  const travelled = clamp01((p - profile.departure) / (1 - profile.departure))
  const eased = travelled * travelled * (3 - 2 * travelled)
  return 1 - eased * (1 - profile.finalPresence)
}

export function dispersalState(options: DispersalOptions = {}): DispersalState {
  const intensity = clamp01(options.intensity ?? 0)
  const phase = options.phase ?? "saida"
  const progress = clamp01(options.progress ?? DISPERSAL_PHASE_PROGRESS[phase])

  if (intensity === 0) {
    return {
      intensity: 0,
      phase,
      progress,
      presence: Object.fromEntries(
        DISPERSAL_CLASSES.map((dispersalClass) => [dispersalClass, 0]),
      ) as Record<DispersalClass, number>,
      trailFreshness: 0,
      silhouettes: 0,
      marks: 0,
    }
  }

  const presence = Object.fromEntries(
    DISPERSAL_CLASSES.map((dispersalClass) => [
      dispersalClass,
      clamp01(dispersalPresenceAt(dispersalClass, progress) * intensity),
    ]),
  ) as Record<DispersalClass, number>

  return {
    intensity,
    phase,
    progress,
    presence,
    // Lama fresca guarda pegada; terra seca e verde apaga o rastro.
    trailFreshness: clamp01(
      (0.3 + pousoPhaseState(phase).mudFactor * 0.7) * intensity,
    ),
    silhouettes: intensity,
    marks: intensity,
  }
}

/* ------------------------------------------------------------------ */
/* Rotas das levas: bezier quadrática do pé da rampa ao destino        */
/* ------------------------------------------------------------------ */

export interface DispersalAgent {
  dispersalClass: DispersalClass
  /** Início, controle e fim da rota (bezier quadrática, metros). */
  start: [number, number, number]
  control: [number, number, number]
  end: [number, number, number]
  /** Deslocamento individual dentro da leva, 0–1. */
  offset: number
  /** Ritmo do passo/voo da silhueta (E). */
  speed: number
  seed: number
}

/**
 * Destinos por classe (I/E de cenário sobre o pouso da rodada 7):
 * aves para o céu do vale, pequenos para a cobertura a sudoeste,
 * répteis para a margem do córrego a leste, grandes para o vale
 * aberto ao sul, carnívoros para a encosta norte longe do
 * acampamento e rebanho para o curral a leste, onde fica.
 */
const CLASS_DESTINATIONS: Record<
  DispersalClass,
  { end: [number, number]; control: [number, number]; endHeight: number }
> = {
  aves: { end: [190, 150], control: [40, 110], endHeight: 46 },
  "pequenos-cobertura": { end: [-150, 96], control: [-105, 62], endHeight: 0 },
  "repteis-margem": { end: [128, 96], control: [30, 88], endHeight: 0 },
  "grandes-herbivoros": { end: [-120, 190], control: [-92, 108], endHeight: 0 },
  carnivoros: { end: [60, -168], control: [-6, -70], endHeight: 0 },
  "rebanho-limpo": { end: [92, 46], control: [16, 52], endHeight: 0 },
}

export const DISPERSAL_AGENT_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 36,
  media: 54,
  alta: 78,
}

function groundPoint(x: number, z: number, lift = 0): [number, number, number] {
  return [x, pousoGroundY(x, z) + lift, z]
}

export function buildDispersalAgents(
  quality: EnvironmentQuality,
  seed = 20250805,
): DispersalAgent[] {
  const total = DISPERSAL_AGENT_COUNTS[quality]
  const rng = makeRng(seed ^ 0x64697370) // "disp"
  const agents: DispersalAgent[] = []

  for (let i = 0; i < total; i++) {
    const dispersalClass = DISPERSAL_CLASSES[i % DISPERSAL_CLASSES.length]
    const profile = DISPERSAL_CLASS_PROFILES[dispersalClass]
    const destination = CLASS_DESTINATIONS[dispersalClass]
    const spread = dispersalClass === "rebanho-limpo" ? 16 : 34
    const startX = DISPERSAL_ORIGIN.x + (rng() - 0.5) * 14
    const startZ = DISPERSAL_ORIGIN.z + (rng() - 0.5) * 8
    const endX = destination.end[0] + (rng() - 0.5) * spread
    const endZ = destination.end[1] + (rng() - 0.5) * spread * 0.7
    const controlX = destination.control[0] + (rng() - 0.5) * 26
    const controlZ = destination.control[1] + (rng() - 0.5) * 20
    const flightLift = profile.flight * (14 + rng() * 10)
    agents.push({
      dispersalClass,
      start: groundPoint(startX, startZ, profile.silhouetteHeight / 2),
      control: groundPoint(
        controlX,
        controlZ,
        profile.silhouetteHeight / 2 + flightLift,
      ),
      end: groundPoint(
        endX,
        endZ,
        profile.silhouetteHeight / 2 +
          profile.flight * destination.endHeight * (0.7 + rng() * 0.6),
      ),
      offset: rng(),
      speed: 0.7 + rng() * 0.6,
      seed: rng(),
    })
  }

  return agents
}

/**
 * Posição de uma silhueta de leva (mesma conta do shader): antes do
 * limiar da classe ela espera perto da rampa; depois avança pela
 * bezier conforme o progresso, com respiro individual pelo offset e
 * balanço leve de passo/voo pelo tempo. O rebanho avança só até o
 * curral e fica pastando em volta dele.
 */
export function dispersalAgentPositionAt(
  agent: DispersalAgent,
  progress: number,
  timeSeconds = 0,
): [number, number, number] {
  const profile = DISPERSAL_CLASS_PROFILES[agent.dispersalClass]
  const p = clamp01(progress)
  // O rebanho não dispersa, mas desce cedo para o curral e fica.
  const travelStart =
    agent.dispersalClass === "rebanho-limpo" ? 0.3 : Math.min(profile.departure, 0.92)
  const span = Math.max(0.001, 1 - travelStart)
  const travelled = clamp01(
    (p - travelStart) / span + (agent.offset - 0.5) * 0.14,
  )
  const t = travelled * travelled * (3 - 2 * travelled)
  const u = 1 - t
  const bob =
    Math.sin(timeSeconds * agent.speed * 2.4 + agent.seed * 43.7) *
    (profile.flight > 0 ? 0.55 : 0.07)
  return [
    u * u * agent.start[0] + 2 * u * t * agent.control[0] + t * t * agent.end[0],
    u * u * agent.start[1] +
      2 * u * t * agent.control[1] +
      t * t * agent.end[1] +
      bob,
    u * u * agent.start[2] + 2 * u * t * agent.control[2] + t * t * agent.end[2],
  ]
}

/* ------------------------------------------------------------------ */
/* Trilhas novas: pegadas, capim pisado, penas e ninhos vazios         */
/* ------------------------------------------------------------------ */

export type DispersalMarkKind = "trilha" | "pegada" | "pena" | "ninho"

export interface DispersalMark {
  kind: DispersalMarkKind
  dispersalClass: DispersalClass
  /** Centro da marca; y é a cota do terreno do pouso + camada. */
  position: [number, number, number]
  /** [comprimento ao longo do rumo, largura] em metros. */
  size: [number, number]
  /** Rumo no plano do chão (rad); 0 = +x, cresce para +z. */
  heading: number
  color: string
  /** Alfa máximo antes de progresso/frescor/intensidade. */
  alpha: number
  /** Progresso em que a leva passa e a marca nasce. */
  reveal: number
  seed: number
}

export const DISPERSAL_MARK_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 180,
  media: 300,
  alta: 440,
}

/** Triângulos por instância: um quad para silhueta e um para marca. */
export const DISPERSAL_TRIS = {
  silhouette: 2,
  mark: 2,
} as const

const MARK_COLORS: Record<DispersalMarkKind, string> = {
  trilha: "#8f7757",
  pegada: "#5e4c36",
  pena: "#ddd2ba",
  ninho: "#77644a",
}

/** Cota por camada sobre o terreno: trilha embaixo, pena por cima. */
const MARK_LIFT: Record<DispersalMarkKind, number> = {
  trilha: 0.045,
  ninho: 0.06,
  pegada: 0.075,
  pena: 0.09,
}

function isForbiddenMark(x: number, z: number): boolean {
  // Dentro do casco ou sobre a rampa de terra: nenhuma marca.
  if (
    Math.abs(x) < ARK_REST.footprint.halfLength + 2 &&
    Math.abs(z) < ARK_REST.footprint.halfWidth + 2
  ) {
    return true
  }
  if (x > -64 && x < -46 && z > 10 && z < 32) return true
  // Clareira do altar fica limpa; plantio cercado não vira trilha.
  if (Math.hypot(x - ALTAR_POSITION.x, z - ALTAR_POSITION.z) < 9) return true
  if (x > -99 && x < -51 && z > 42 && z < 85) return true
  return false
}

/**
 * Marcas ao longo das rotas das levas, amostradas da mesma bezier das
 * silhuetas: trilha e pegada para quem anda, pena onde a ave pousou
 * ou passou baixo, ninho vazio na cobertura dos pequenos/aves. A
 * marca de uma classe só nasce depois do limiar de partida dela.
 */
export function buildDispersalMarks(
  quality: EnvironmentQuality,
  seed = 20250805,
): DispersalMark[] {
  const total = DISPERSAL_MARK_COUNTS[quality]
  const rng = makeRng(seed ^ 0x7472696c) // "tril"
  const marks: DispersalMark[] = []
  let guard = 0

  while (marks.length < total && guard++ < total * 40) {
    const dispersalClass =
      DISPERSAL_CLASSES[Math.floor(rng() * DISPERSAL_CLASSES.length)]
    const profile = DISPERSAL_CLASS_PROFILES[dispersalClass]
    const destination = CLASS_DESTINATIONS[dispersalClass]
    // Ponto da rota: t enviesado para perto da rampa, onde o chão
    // guarda mais rastro; o fim da rota quase não marca.
    const t = Math.pow(rng(), 1.35)
    const u = 1 - t
    const x =
      u * u * DISPERSAL_ORIGIN.x +
      2 * u * t * destination.control[0] +
      t * t * destination.end[0] +
      (rng() - 0.5) * (3 + t * 15)
    const z =
      u * u * DISPERSAL_ORIGIN.z +
      2 * u * t * destination.control[1] +
      t * t * destination.end[1] +
      (rng() - 0.5) * (3 + t * 11)
    if (isForbiddenMark(x, z)) continue

    const roll = rng()
    let kind: DispersalMarkKind
    if (dispersalClass === "aves") {
      kind = roll < 0.72 ? "pena" : "ninho"
    } else if (dispersalClass === "pequenos-cobertura" && roll > 0.86) {
      kind = "ninho"
    } else {
      kind = roll < 0.45 ? "trilha" : "pegada"
    }

    const heading = Math.atan2(
      destination.end[1] - DISPERSAL_ORIGIN.z,
      destination.end[0] - DISPERSAL_ORIGIN.x,
    )
    const big = dispersalClass === "grandes-herbivoros"
    const size: [number, number] =
      kind === "trilha"
        ? [3.2 + rng() * 3.4, 0.9 + rng() * 0.9]
        : kind === "pegada"
          ? [big ? 0.85 : 0.5, big ? 0.7 : 0.42]
          : kind === "pena"
            ? [0.55 + rng() * 0.4, 0.2]
            : [0.9 + rng() * 0.6, 0.9 + rng() * 0.6]

    marks.push({
      kind,
      dispersalClass,
      position: [x, pousoGroundY(x, z) + MARK_LIFT[kind], z],
      size,
      heading: heading + (rng() - 0.5) * 0.7,
      color: MARK_COLORS[kind],
      alpha: kind === "pena" ? 0.75 : kind === "ninho" ? 0.55 : 0.62,
      // A marca nasce quando a leva passa por aquele ponto da rota.
      reveal: clamp01(
        (dispersalClass === "rebanho-limpo"
          ? 0.3
          : Math.min(profile.departure, 0.92)) +
          t *
            (1 -
              (dispersalClass === "rebanho-limpo"
                ? 0.3
                : Math.min(profile.departure, 0.92))) *
            0.92,
      ),
      seed: rng(),
    })
  }

  return marks
}

/**
 * Alfa de uma marca num estado (mesma conta do shader): nasce em
 * rampa curta quando a leva passa, lê forte na lama fresca e desbota
 * conforme a terra seca — rastro velho vira memória, não placa.
 */
export function dispersalMarkAlphaAt(
  mark: DispersalMark,
  state: DispersalState,
): number {
  if (state.intensity <= 0) return 0
  const born = clamp01((state.progress - mark.reveal) / 0.06)
  const bornEased = born * born * (3 - 2 * born)
  return mark.alpha * bornEased * state.trailFreshness
}

/**
 * Orçamento medido por construção: silhuetas de leva instanciadas
 * (1 draw call) + marcas no chão instanciadas (1), 0 no shadow
 * pass, 2 tris por instância. Qualidade escala contagem, não draw
 * calls. Intensidade 0 devolve 0 em tudo.
 */
export function dispersalBudget(
  quality: EnvironmentQuality,
  options: DispersalOptions = {},
): {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  agents: number
  marks: number
  state: DispersalState
} {
  const state = dispersalState(options)
  if (state.intensity <= 0) {
    return {
      drawCalls: 0,
      shadowDrawCalls: 0,
      triangles: 0,
      agents: 0,
      marks: 0,
      state,
    }
  }
  const agents = buildDispersalAgents(quality).length
  const marks = buildDispersalMarks(quality).length
  return {
    drawCalls: 2,
    shadowDrawCalls: 0,
    triangles: agents * DISPERSAL_TRIS.silhouette + marks * DISPERSAL_TRIS.mark,
    agents,
    marks,
    state,
  }
}
