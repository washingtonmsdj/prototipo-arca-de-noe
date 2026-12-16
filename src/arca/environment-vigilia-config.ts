import { smoothstep01, wrapHour } from "./environment-math"
import { makeRng } from "../../vendor/pilgrimage/lib/game/rng"
import {
  clamp01,
  darknessAt,
  twilightAt,
  type EnvironmentQuality,
} from "./environment-config"
import {
  DECK_FLOOR_Y,
  daylightAt,
  type VoyagePhase,
} from "./environment-interior-config"

/**
 * Interior sonoro e vigília (rodada 16) — contrato puro, sem Three.js.
 *
 * A noite dentro da arca é escura e sonora (docs/ANO-DENTRO.md §4,
 * §7.1): respiração e movimento de muitos animais, uma pessoa acordada
 * por vez com lamparina baixa. Esta camada traduz esse som para leitura
 * visual sem fingir áudio nem duplicar os animais de outra frente:
 *
 * 1. **Movimento das frentes de recinto por classe de cuidado**
 *    (ANO-DENTRO §3): divisórias, cama, poleiros e tampas vibram ou
 *    balançam em ritmos diferentes — passo pesado e lento dos grandes
 *    herbívoros, farfalhar do rebanho, ronda noturna dos carnívoros,
 *    corre-corre dos pequenos, bater de asas das aves ao amanhecer,
 *    deslocamento raro dos répteis e cintilação dos invertebrados.
 *    É sinal antes de número: inquietação se lê no recinto, sem barra
 *    nem ícone sobre a baia.
 * 2. **Ondulações discretas** saindo das frentes mais ativas: poeira e
 *    ar deslocado pelo som/movimento, em arcos baixos e translúcidos.
 *    Não é nota musical nem onda de desenho animado; é a presença
 *    visual do barulho que o olho não veria no escuro.
 * 3. **Luz de vigília**: uma única lamparina de óleo baixa percorrendo
 *    os pavimentos durante a noite (rodízio dos oito, §2.1), com halo
 *    quente e uma luz pontual. De dia ela descansa apagada no canto da
 *    família; quem decide hora/fase continua sendo o gameplay.
 *
 * Camadas: animais, alimento e três pavimentos são T (Gn 6:15-21);
 * classes de cuidado, vigília e lamparina são I/E declarados
 * (ANO-DENTRO §2-4). Ritmos e amplitudes são E de leitura visual.
 *
 * Padrão neutro travado: `intensity = 0` (o padrão do componente)
 * devolve forças 0 e orçamento 0 em qualquer fase/hora — plugar sem
 * passar a prop não muda o interior das rodadas 1-15.
 */

export type AnimalCareClass =
  | "grandes-herbivoros"
  | "rebanho-limpo"
  | "carnivoros"
  | "pequenos-mamiferos"
  | "aves"
  | "repteis-anfibios"
  | "invertebrados"

export interface AnimalClassProfile {
  id: AnimalCareClass
  /** Pavimento predominante da classe (0 inferior, 1 meio, 2 superior). */
  deck: 0 | 1 | 2
  /** Ritmo base do movimento da frente, em ciclos por segundo (E). */
  rhythmHz: number
  /** Amplitude máxima do deslocamento da frente, em metros (E). */
  amplitude: number
  /** 0 = diurna, 1 = noturna; valores médios leem crepúsculo. */
  nocturnality: number
  /** Peso sonoro visual: quanto a classe empurra as ondulações. */
  soundWeight: number
  /** Cor discreta da frente/ondulação da classe. */
  color: string
}

/**
 * Perfis por classe de cuidado (ANO-DENTRO §3). Grandes herbívoros no
 * inferior e aves no superior são do documento; as demais classes se
 * distribuem pelo intermediário/inferior como leitura de cenário, sem
 * afirmar o recinto real de nenhum grupo — quem manda no alojamento é
 * o planejador/catálogo, fora desta lane.
 */
export const ANIMAL_CLASS_PROFILES: Record<AnimalCareClass, AnimalClassProfile> = {
  "grandes-herbivoros": {
    id: "grandes-herbivoros",
    deck: 0,
    rhythmHz: 0.22,
    amplitude: 0.055,
    nocturnality: 0.35,
    soundWeight: 1,
    color: "#a98f58",
  },
  "rebanho-limpo": {
    id: "rebanho-limpo",
    deck: 0,
    rhythmHz: 0.55,
    amplitude: 0.035,
    nocturnality: 0.3,
    soundWeight: 0.72,
    color: "#c9b078",
  },
  carnivoros: {
    id: "carnivoros",
    deck: 1,
    rhythmHz: 0.38,
    amplitude: 0.045,
    nocturnality: 0.9,
    soundWeight: 0.88,
    color: "#8a6a45",
  },
  "pequenos-mamiferos": {
    id: "pequenos-mamiferos",
    deck: 1,
    rhythmHz: 1.45,
    amplitude: 0.02,
    nocturnality: 0.75,
    soundWeight: 0.42,
    color: "#b98d5f",
  },
  aves: {
    id: "aves",
    deck: 2,
    rhythmHz: 1.15,
    amplitude: 0.03,
    nocturnality: 0.12,
    soundWeight: 0.8,
    color: "#d8bd7a",
  },
  "repteis-anfibios": {
    id: "repteis-anfibios",
    deck: 1,
    rhythmHz: 0.12,
    amplitude: 0.014,
    nocturnality: 0.55,
    soundWeight: 0.2,
    color: "#7d8a5d",
  },
  invertebrados: {
    id: "invertebrados",
    deck: 2,
    rhythmHz: 2.1,
    amplitude: 0.008,
    nocturnality: 0.65,
    soundWeight: 0.16,
    color: "#c2a173",
  },
}

export const ANIMAL_CARE_CLASSES = Object.keys(
  ANIMAL_CLASS_PROFILES,
) as AnimalCareClass[]

export interface InteriorVigilOptions {
  /** Intensidade da camada 0-1. Padrão 0 = neutro exato. */
  intensity?: number
  /** Fase da viagem. Padrão "aguas": deriva. */
  phase?: VoyagePhase
  /** Hora do dia 0-24. Padrão 22h: a vigília é noturna. */
  hour?: number
}

export interface InteriorVigilState {
  intensity: number
  phase: VoyagePhase
  hour: number
  /** Inquietação geral da fase 0-1: chuva no pico, deriva assentando. */
  restlessness: number
  /** Atividade visual por classe 0-1 (ritmo circadiano × fase). */
  activity: Record<AnimalCareClass, number>
  /** Presença sonora visual agregada 0-1, ponderada por classe. */
  soundPresence: number
  /** Força das ondulações 0-1. */
  ripples: number
  /** Brilho da lamparina de vigília 0-1: noite acesa, dia apagada. */
  vigilLight: number
  /** Posição da lamparina de vigília no corredor. */
  vigilPosition: [number, number, number]
  /** Pavimento da ronda de vigília nesta hora. */
  vigilDeck: 0 | 1 | 2
  lampColor: string
}

/**
 * Inquietação por fase: barulho e balanço da chuva no pico
 * (ANO-DENTRO §1), assentando na deriva, com repique leve quando as
 * aves e a cobertura mudam a rotina do fim do ano.
 */
const PHASE_RESTLESSNESS: Record<VoyagePhase, number> = {
  chuva: 1,
  aguas: 0.72,
  repouso: 0.55,
  baixa: 0.5,
  aves: 0.58,
  cobertura: 0.46,
  espera: 0.52,
}

/**
 * Atividade de uma classe numa hora/fase, sem intensidade da camada:
 * mistura diurna/noturna pelo perfil, com empurrão crepuscular para
 * classes intermediárias e coro das aves ao amanhecer. A fase escala
 * sem apagar ninguém: mesmo assentados, os animais respiram e se
 * mexem — o piso de atividade nunca é zero com a camada ligada.
 */
export function animalClassActivityAt(
  careClass: AnimalCareClass,
  phase: VoyagePhase,
  hour: number,
): number {
  const profile = ANIMAL_CLASS_PROFILES[careClass]
  const h = wrapHour(hour, 22)
  const day = daylightAt(h)
  const night = darknessAt(h)
  const twilight = twilightAt(h)
  const circadian =
    day * (1 - profile.nocturnality) +
    night * profile.nocturnality +
    twilight * (1 - Math.abs(profile.nocturnality - 0.5) * 2) * 0.55
  // Coro do amanhecer: aves acordam antes da luz plena (E de leitura).
  const dawnChorus =
    careClass === "aves"
      ? Math.exp(-(((h - 6.1) / 0.85) ** 2)) * 0.55
      : 0
  const restlessness = PHASE_RESTLESSNESS[phase]
  return clamp01(0.14 + (circadian + dawnChorus) * (0.42 + restlessness * 0.58))
}

/**
 * Ronda de vigília: a lamparina percorre o corredor durante a noite,
 * descendo e subindo de pavimento em trechos longos — uma pessoa
 * acordada ouvindo, não patrulha apressada. Fora da noite ela
 * descansa no canto da família do superior (rodada 6), apagada.
 */
export function vigilLampAt(hour: number): {
  position: [number, number, number]
  deck: 0 | 1 | 2
  lit: number
} {
  const h = wrapHour(hour, 22)
  // Noite de vigília ~19h-5h, com acender/apagar em rampa no crepúsculo.
  const lit =
    h >= 19
      ? smoothstep01(19, 19.7, h)
      : h <= 5
        ? 1 - smoothstep01(4.4, 5.1, h)
        : h < 6
          ? 1 - smoothstep01(4.4, 5.1, h)
          : 0
  if (lit <= 0) {
    return { position: [58.5, DECK_FLOOR_Y[2] + 1.05, -2.8], deck: 2, lit: 0 }
  }
  // Progresso da noite 0-1 (19h → 5h), ida e volta pelo corredor.
  const nightProgress = ((h - 19 + 24) % 24) / 10
  const sweep = Math.sin(nightProgress * Math.PI * 2 - Math.PI / 2) // -1..1..-1
  const x = sweep * 44
  // Pavimentos em trechos: superior → intermediário → inferior → meio.
  const deck: 0 | 1 | 2 =
    nightProgress < 0.28 ? 2 : nightProgress < 0.52 ? 1 : nightProgress < 0.78 ? 0 : 1
  const side = Math.sin(nightProgress * Math.PI * 4) >= 0 ? 1 : -1
  return {
    position: [x, DECK_FLOOR_Y[deck] + 1.25, side * 2.35],
    deck,
    lit: clamp01(lit),
  }
}

export function interiorVigilState(
  options: InteriorVigilOptions = {},
): InteriorVigilState {
  const intensity = clamp01(options.intensity ?? 0)
  const phase = options.phase ?? "aguas"
  const hour = wrapHour(options.hour ?? 22, 22)
  const lamp = vigilLampAt(hour)

  if (intensity === 0) {
    return {
      intensity: 0,
      phase,
      hour,
      restlessness: 0,
      activity: Object.fromEntries(
        ANIMAL_CARE_CLASSES.map((careClass) => [careClass, 0]),
      ) as Record<AnimalCareClass, number>,
      soundPresence: 0,
      ripples: 0,
      vigilLight: 0,
      vigilPosition: lamp.position,
      vigilDeck: lamp.deck,
      lampColor: "#ffb45e",
    }
  }

  const activity = Object.fromEntries(
    ANIMAL_CARE_CLASSES.map((careClass) => [
      careClass,
      clamp01(animalClassActivityAt(careClass, phase, hour) * intensity),
    ]),
  ) as Record<AnimalCareClass, number>
  const soundPresence = clamp01(
    ANIMAL_CARE_CLASSES.reduce(
      (sum, careClass) =>
        sum + activity[careClass] * ANIMAL_CLASS_PROFILES[careClass].soundWeight,
      0,
    ) /
      ANIMAL_CARE_CLASSES.reduce(
        (sum, careClass) => sum + ANIMAL_CLASS_PROFILES[careClass].soundWeight,
        0,
      ),
  )

  return {
    intensity,
    phase,
    hour,
    restlessness: PHASE_RESTLESSNESS[phase] * intensity,
    activity,
    soundPresence,
    // Ondulação pede som presente; no silêncio assentado ela some.
    ripples: clamp01((soundPresence - 0.18) * 1.35),
    vigilLight: clamp01(lamp.lit * intensity),
    vigilPosition: lamp.position,
    vigilDeck: lamp.deck,
    lampColor: "#ffb45e",
  }
}

/**
 * Deslocamento instantâneo da frente de um recinto (m), mesma conta
 * do shader: seno do ritmo da classe com rajadas lentas por seed —
 * animal não vibra como motor, mexe, para e mexe de novo.
 */
export function enclosureMotionAt(
  careClass: AnimalCareClass,
  activity: number,
  seed: number,
  timeSeconds: number,
): number {
  const profile = ANIMAL_CLASS_PROFILES[careClass]
  const burst = 0.35 + 0.65 * Math.max(0, Math.sin(timeSeconds * 0.23 + seed * 39.7))
  const motion =
    Math.sin(timeSeconds * profile.rhythmHz * Math.PI * 2 + seed * 61.3) *
    profile.amplitude *
    clamp01(activity) *
    burst
  return motion === 0 ? 0 : motion
}

/* ------------------------------------------------------------------ */
/* Layout determinístico das frentes de recinto                        */
/* ------------------------------------------------------------------ */

export interface EnclosureFront {
  careClass: AnimalCareClass
  deck: 0 | 1 | 2
  side: 1 | -1
  /** Centro da frente, encostada na linha dos recintos (|z| ≈ 4,4). */
  position: [number, number, number]
  /** Largura e altura da frente, em metros. */
  size: [number, number]
  seed: number
}

export interface InteriorVigilLayout {
  fronts: EnclosureFront[]
}

/**
 * Frentes por qualidade: qualidade escala quantas frentes leem o
 * movimento, não os draw calls. As classes ocupam faixas ao longo do
 * corredor no seu pavimento predominante, alternando lados; nenhuma
 * frente entra na passagem da ronda (|z| < 2,6 livre).
 */
export const VIGIL_FRONT_COUNTS: Record<EnvironmentQuality, number> = {
  baixa: 42,
  media: 70,
  alta: 98,
}

/** Triângulos por instância: um quad para cada camada. */
export const VIGIL_TRIS = {
  enclosureFront: 2,
  soundRipple: 2,
  vigilHalo: 2,
} as const

export function buildInteriorVigilLayout(
  quality: EnvironmentQuality,
  seed = 20250805,
): InteriorVigilLayout {
  const total = VIGIL_FRONT_COUNTS[quality]
  const rng = makeRng(seed ^ 0x76696769) // "vigi"
  const fronts: EnclosureFront[] = []

  for (let i = 0; i < total; i++) {
    const careClass = ANIMAL_CARE_CLASSES[i % ANIMAL_CARE_CLASSES.length]
    const profile = ANIMAL_CLASS_PROFILES[careClass]
    const deck = profile.deck
    const side: 1 | -1 = Math.floor(i / ANIMAL_CARE_CLASSES.length) % 2 === 0 ? 1 : -1
    // Espalha ao longo do casco sem encostar nas extremidades de serviço.
    const slot = (i + 0.5) / total
    const x = -58 + slot * 116 + (rng() - 0.5) * 2.4
    const large = careClass === "grandes-herbivoros" || careClass === "carnivoros"
    const small = careClass === "invertebrados" || careClass === "pequenos-mamiferos"
    const width = large ? 5.2 + rng() * 1.6 : small ? 2.2 + rng() * 0.9 : 3.6 + rng() * 1.2
    const height = large ? 2.5 + rng() * 0.4 : small ? 1.15 + rng() * 0.4 : 1.9 + rng() * 0.45
    fronts.push({
      careClass,
      deck,
      side,
      position: [x, DECK_FLOOR_Y[deck] + height / 2 + 0.12, side * 4.38],
      size: [width, height],
      seed: rng(),
    })
  }

  return { fronts }
}

/**
 * Orçamento medido por construção: frentes instanciadas (1 draw
 * call), ondulações instanciadas (1, só com som presente) e halo da
 * vigília (1, só à noite), 0 no shadow pass, mais 1 luz pontual
 * quando a lamparina está acesa. Intensidade 0 devolve 0 em tudo.
 */
export function interiorVigilBudget(
  quality: EnvironmentQuality,
  options: InteriorVigilOptions = {},
): {
  drawCalls: number
  shadowDrawCalls: number
  triangles: number
  fronts: number
  ripples: number
  pointLights: number
  state: InteriorVigilState
} {
  const state = interiorVigilState(options)
  if (state.intensity <= 0) {
    return {
      drawCalls: 0,
      shadowDrawCalls: 0,
      triangles: 0,
      fronts: 0,
      ripples: 0,
      pointLights: 0,
      state,
    }
  }
  const layout = buildInteriorVigilLayout(quality)
  const fronts = layout.fronts.length
  const ripples = state.ripples > 0.01 ? fronts : 0
  const halo = state.vigilLight > 0.01 ? 1 : 0
  return {
    drawCalls: 1 + (ripples > 0 ? 1 : 0) + halo,
    shadowDrawCalls: 0,
    triangles:
      fronts * VIGIL_TRIS.enclosureFront +
      ripples * VIGIL_TRIS.soundRipple +
      halo * VIGIL_TRIS.vigilHalo,
    fronts,
    ripples,
    // Luz montada sempre que a camada está ligada (intensidade 0
    // de dia): montar/desmontar no crepúsculo mudaria a contagem
    // de luzes e recompilaria todo material standard no meio da
    // viagem — mesma régua das luzes de pavimento do interior.
    // Quem some de dia é só o halo (draw call acima).
    pointLights: 1,
    state,
  }
}
