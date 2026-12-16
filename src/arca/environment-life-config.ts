import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import {
  clamp01,
  darknessAt,
  twilightAt,
  type EnvironmentQuality,
} from "./environment-config"
import { ALTAR_POSITION, pousoGroundY } from "./environment-pouso-config"

/**
 * Vida visual barata do vale (rodada 10) — configuração pura, sem Three.js.
 *
 * Três camadas de apresentação, todas animadas no shader pela cena:
 * fumaça subindo das fontes que a fase já desenha (aldeia e forja na
 * obra; fogueira do acampamento no pouso; altar só no beat do altar),
 * pássaros distantes em órbitas largas sobre rio/mata/vale e
 * insetos/poeira suspensa perto do trabalho. Nada aqui é lógica de
 * gameplay, fauna catalogada ou sinal narrativo: pássaro distante é
 * vida do vale (I), não o corvo/pomba dos beats — esses têm componente
 * próprio (`ArcaBirdFlight`) e não são duplicados aqui.
 *
 * Padrão neutro travado: intensidade 0 devolve fatores e contagens
 * ativas 0 exatos e orçamento 0 — plugar sem passar a prop não muda
 * a cena das rodadas 1–9. Chuva cheia recolhe pássaros e poeira;
 * noite fechada também (a fumaça fica, mais discreta). Quem decide
 * fase, hora e clima continua sendo o gameplay/integração.
 */

/** Fase visual: obra no canteiro ou os três beats do pouso. */
export type LifePhase = "obra" | "saida" | "altar" | "modo-livre"

export type SmokeSourceKind = "aldeia" | "forja" | "betume" | "acampamento" | "altar"

export interface SmokeSource {
  kind: SmokeSourceKind
  /** Origem da coluna, nas mesmas coordenadas dos layouts existentes. */
  position: [number, number, number]
  /** Força relativa 0–1: altura, densidade e opacidade da coluna. */
  strength: number
  /** 0 = fumaça clara doméstica/altar, 1 = escura de forja/betume. */
  tone: number
}

export interface SmokePuff {
  origin: [number, number, number]
  source: SmokeSourceKind
  seed: number
  size: number
  speed: number
  strength: number
  tone: number
}

export interface DistantBird {
  center: [number, number, number]
  radiusX: number
  radiusZ: number
  phase: number
  /** Velocidade angular (rad/s), já com sinal do sentido da órbita. */
  angularSpeed: number
  /** Envergadura aproximada em metros (silhueta distante, não espécie). */
  scale: number
}

export interface AirMote {
  origin: [number, number, number]
  seed: number
  size: number
  /** 0 = poeira quente do canteiro, 1 = inseto/pólen mais claro. */
  tone: number
}

export interface LifeLayout {
  smokeSources: SmokeSource[]
  smoke: SmokePuff[]
  birds: DistantBird[]
  motes: AirMote[]
}

/** Contagens alocadas por qualidade (o ativo escala com o estado). */
export const LIFE_COUNTS: Record<
  EnvironmentQuality,
  { smokePerSource: number; birds: number; motes: number }
> = {
  baixa: { smokePerSource: 16, birds: 18, motes: 240 },
  media: { smokePerSource: 24, birds: 30, motes: 480 },
  alta: { smokePerSource: 34, birds: 48, motes: 900 },
}

/** Triângulos por pássaro: duas asas + corpo, silhueta distante. */
export const LIFE_BIRD_TRIS = 3

const GROUND_Y = -0.3 // mesma cota do pátio/aldeia do canteiro vivo

/**
 * Casas da aldeia nas mesmas posições de `buildVillage`
 * (environment-canteiro-config): a fumaça nasce sobre os telhados que
 * já existem, sem inventar chaminé monumental — fogo doméstico de
 * pátio/forno baixo, leitura I sobre a aldeia de ofícios (MUNDO §2.2).
 */
const VILLAGE_HOUSES: Array<[number, number, number]> = [
  // x, z, largura (só x/z importam para a origem)
  [-78, 112, 8.5],
  [-58, 122, 7.5],
  [-36, 108, 9],
  [-14, 120, 7],
  [8, 110, 8],
  [30, 122, 7.5],
  [52, 112, 8.5],
  [-92, 126, 7],
]

/**
 * Fontes de fumaça da fase. Na obra: aldeia (quantidade acompanha a
 * qualidade, como as casas desenhadas), forja de bronze (60, 68) e
 * caldeirão de betume (80, 30) — as mesmas fogueiras do canteiro vivo,
 * agora com coluna animada por cima dos blobs estáticos. No pouso:
 * fogueira doméstica do acampamento (34, 62) sempre; altar só na fase
 * "altar" — em "saida" ele ainda não existe e em "modo-livre" é
 * memória com cinza, sem repetir o sacrifício (DEPOIS §8.2).
 */
export function smokeSourcesFor(
  phase: LifePhase,
  quality: EnvironmentQuality,
): SmokeSource[] {
  if (phase === "obra") {
    const houseCount = quality === "baixa" ? 4 : quality === "media" ? 6 : 8
    const sources: SmokeSource[] = VILLAGE_HOUSES.slice(0, houseCount).map(
      ([x, z, w], i) => ({
        kind: "aldeia" as const,
        position: [x + w * 0.25, GROUND_Y + 3.4, z - 1],
        // Nem toda casa cozinha ao mesmo tempo: força varia por casa.
        strength: 0.45 + ((i * 37) % 10) / 22,
        tone: 0.18,
      }),
    )
    sources.push(
      {
        kind: "forja",
        position: [60, GROUND_Y + 1.9, 68.2],
        strength: 1,
        tone: 0.85,
      },
      {
        kind: "betume",
        position: [80, GROUND_Y + 1.7, 30],
        strength: 0.8,
        tone: 1,
      },
    )
    return sources
  }

  const campY = pousoGroundY(34, 62)
  const sources: SmokeSource[] = [
    {
      kind: "acampamento",
      position: [34, campY + 0.9, 62],
      strength: phase === "saida" ? 0.55 : 0.75,
      tone: 0.22,
    },
  ]
  if (phase === "altar") {
    const altarY = pousoGroundY(ALTAR_POSITION.x, ALTAR_POSITION.z)
    sources.push({
      kind: "altar",
      // Topo do altar de camadas (~1,7 m sobre a clareira).
      position: [ALTAR_POSITION.x, altarY + 2.1, ALTAR_POSITION.z],
      strength: 1,
      tone: 0.1,
    })
  }
  return sources
}

/** Zonas de poeira/insetos: trabalho e caminho, nunca dentro do casco. */
const MOTE_ZONES: Record<
  LifePhase,
  Array<{ x: number; z: number; rx: number; rz: number; y: number }>
> = {
  obra: [
    { x: -94, z: 52, rx: 16, rz: 10, y: GROUND_Y }, // estoque/tulha
    { x: 60, z: 68, rx: 14, rz: 10, y: GROUND_Y }, // forja
    { x: 80, z: 34, rx: 12, rz: 12, y: GROUND_Y }, // betume/madeira
    { x: -20, z: 78, rx: 42, rz: 12, y: GROUND_Y }, // pátio sul da arca
    { x: -30, z: 108, rx: 55, rz: 14, y: GROUND_Y }, // aldeia/eira
    { x: 6, z: 76, rx: 10, rz: 8, y: GROUND_Y }, // poço
  ],
  saida: [
    { x: 34, z: 62, rx: 16, rz: 12, y: 0 }, // acampamento mínimo
    { x: -38, z: 52, rx: 14, rz: 10, y: 0 }, // clareira do altar (lama)
  ],
  altar: [
    { x: 34, z: 62, rx: 18, rz: 13, y: 0 },
    { x: ALTAR_POSITION.x, z: ALTAR_POSITION.z, rx: 15, rz: 11, y: 0 },
  ],
  "modo-livre": [
    { x: 34, z: 66, rx: 24, rz: 16, y: 0 }, // acampamento/casa
    { x: ALTAR_POSITION.x, z: ALTAR_POSITION.z, rx: 14, rz: 10, y: 0 },
    { x: 78, z: 88, rx: 26, rz: 16, y: 0 }, // plantio/curral
  ],
}

/** Centros de órbita dos pássaros distantes: rio, mata, aldeia, encostas. */
const BIRD_CENTERS: Record<LifePhase, Array<[number, number, number]>> = {
  obra: [
    [150, 52, 30], // sobre o rio
    [-155, 62, 10], // mata a oeste
    [-30, 44, 125], // aldeia
    [40, 70, -140], // encostas ao norte
    [120, 58, -90], // mata/rio ao fundo
  ],
  saida: [
    [118, 58, 40], // córrego de degelo
    [-120, 66, -30], // encosta norte
    [30, 48, 120], // vale ao sul
  ],
  altar: [
    [118, 58, 40],
    [-120, 66, -30],
    [30, 48, 120],
    [-60, 54, 95],
  ],
  "modo-livre": [
    [118, 58, 40],
    [-120, 66, -30],
    [30, 48, 120],
    [-60, 54, 95],
    [85, 44, 95], // plantio/curral
  ],
}

/**
 * Layout determinístico por seed. As partículas nascem intercaladas
 * entre fontes/zonas (round-robin), para a contagem ativa parcial —
 * intensidade, chuva ou noite reduzindo — continuar representativa
 * em vez de apagar uma fonte inteira primeiro.
 */
export function buildLifeLayout(
  quality: EnvironmentQuality,
  phase: LifePhase,
  seed = 20250805,
): LifeLayout {
  const counts = LIFE_COUNTS[quality]
  const rng = makeRng(seed ^ 0x76696461) // "vida"
  const smokeSources = smokeSourcesFor(phase, quality)

  const smoke: SmokePuff[] = []
  for (let i = 0; i < counts.smokePerSource; i++) {
    for (const source of smokeSources) {
      smoke.push({
        origin: [
          source.position[0] + (rng() - 0.5) * 0.7,
          source.position[1] + rng() * 0.4,
          source.position[2] + (rng() - 0.5) * 0.7,
        ],
        source: source.kind,
        seed: rng(),
        size: 1.6 + rng() * 2.2,
        speed: 0.055 + rng() * 0.05,
        strength: source.strength,
        tone: source.tone,
      })
    }
  }

  const centers = BIRD_CENTERS[phase]
  const birds: DistantBird[] = Array.from({ length: counts.birds }, (_, i) => {
    const center = centers[i % centers.length]
    const direction = rng() < 0.5 ? -1 : 1
    return {
      center: [
        center[0] + (rng() - 0.5) * 36,
        center[1] + (rng() - 0.5) * 14,
        center[2] + (rng() - 0.5) * 36,
      ],
      radiusX: 34 + rng() * 52,
      radiusZ: 24 + rng() * 40,
      phase: rng() * Math.PI * 2,
      angularSpeed: direction * (0.035 + rng() * 0.045),
      scale: 1.5 + rng() * 1.5,
    }
  })

  const zones = MOTE_ZONES[phase]
  const motes: AirMote[] = Array.from({ length: counts.motes }, (_, i) => {
    const zone = zones[i % zones.length]
    const angle = rng() * Math.PI * 2
    const radius = Math.sqrt(rng())
    const x = zone.x + Math.cos(angle) * radius * zone.rx
    const z = zone.z + Math.sin(angle) * radius * zone.rz
    const groundY = phase === "obra" ? zone.y : pousoGroundY(x, z)
    return {
      origin: [x, groundY + 0.35 + rng() * 3.4, z],
      seed: rng(),
      size: 0.7 + rng() * 1.5,
      tone: rng(),
    }
  })

  return { smokeSources, smoke, birds, motes }
}

export interface LifeVisualState {
  phase: LifePhase
  /** Intensidade efetiva 0–1 da prop (0 = camada desligada). */
  intensity: number
  /** Fatores 0–1 por camada, já com hora/chuva/fase aplicados. */
  smokeFactor: number
  birdFactor: number
  moteFactor: number
  /** Contagens ativas (draw range / instance count na cena). */
  activeSmoke: number
  activeBirds: number
  activeMotes: number
  /** Vento efetivo 0–1 para a deriva da fumaça e da poeira. */
  wind: number
  darkness: number
}

/**
 * Estado puro da camada. Intensidade 0 é neutro exato em qualquer
 * fase/hora. Pássaros e poeira são diurnos (crepúsculo ainda tem
 * voo de recolha); chuva cheia recolhe os dois e só afina a fumaça.
 * A fase modula a poeira: saída é lama e pouca vida suspensa,
 * modo livre é o vale povoado de novo.
 */
export function lifeVisualState(
  quality: EnvironmentQuality,
  phase: LifePhase,
  intensity = 0,
  timeOfDay = 10,
  rainIntensity = 0,
  windIntensity = 0.25,
): LifeVisualState {
  const amount = clamp01(intensity)
  const rain = clamp01(rainIntensity)
  const darkness = darknessAt(timeOfDay)
  const daylight = clamp01(
    1 - darkness + twilightAt(timeOfDay) * darkness * 0.35,
  )
  const phaseMotes =
    phase === "saida" ? 0.35 : phase === "altar" ? 0.65 : 1
  const phaseBirds = phase === "saida" ? 0.55 : 1

  const smokeFactor = amount * (1 - rain * 0.35)
  const birdFactor = amount * daylight * phaseBirds * (1 - rain * 0.92)
  const moteFactor = amount * daylight * phaseMotes * (1 - rain)

  const layout = buildLifeLayout(quality, phase)
  return {
    phase,
    intensity: amount,
    smokeFactor,
    birdFactor,
    moteFactor,
    activeSmoke: Math.round(layout.smoke.length * smokeFactor),
    activeBirds: Math.round(layout.birds.length * birdFactor),
    activeMotes: Math.round(layout.motes.length * moteFactor),
    wind: clamp01(windIntensity),
    darkness,
  }
}

export interface LifeBudget {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  smokePuffs: number
  birds: number
  motes: number
}

/**
 * Orçamento medido por construção: no máximo 3 draw calls (fumaça em
 * pontos, pássaros instanciados, poeira em pontos), nenhum projeta
 * sombra e só os pássaros têm triângulos (3 por silhueta). Neutro
 * (intensidade 0) é 0 em tudo.
 */
export function environmentLifeBudget(
  quality: EnvironmentQuality,
  phase: LifePhase,
  intensity = 0,
  timeOfDay = 10,
  rainIntensity = 0,
): LifeBudget {
  const state = lifeVisualState(
    quality,
    phase,
    intensity,
    timeOfDay,
    rainIntensity,
  )
  return {
    drawCalls:
      (state.activeSmoke > 0 ? 1 : 0) +
      (state.activeBirds > 0 ? 1 : 0) +
      (state.activeMotes > 0 ? 1 : 0),
    shadowDrawCalls: 0,
    triangles: state.activeBirds * LIFE_BIRD_TRIS,
    smokePuffs: state.activeSmoke,
    birds: state.activeBirds,
    motes: state.activeMotes,
  }
}
