import { clamp01, damp, smooth as smoothstep } from "./player-math"
/**
 * Interação social leve dos personagens (rodada 8, frente 2).
 *
 * Núcleo puro e sem Three.js: a cena passa, por props, a distância até
 * o Noé, a ordem atual do ajudante e o momento social; este módulo
 * devolve escalares de animação (olhar, quietude, aceno, cabeça baixa)
 * que os componentes instanciados já existentes consomem. Nenhuma peça
 * nova, nenhum draw call novo, zero alocação por frame: o estado é
 * mutado no lugar e a entrada é um objeto reutilizável do chamador.
 *
 * Base bíblica (docs/VOZES.md §1.7–1.8, §5; docs/NARRATIVA.md beats
 * 9–10): confirmação de ordem é gesto/olhar, não frase completa (E);
 * a pregação é fato T nas referências cruzadas (2Pe 2:5; 1Pe 3:20),
 * mas conteúdo e reação são E — aqui, pausa de escuta sem contador de
 * conversão, sem recrutamento e sem debate vencível; a despedida do
 * beat 9 é E sobre a entrada T (Gn 7:13) e muda só o tom conforme o
 * quanto foi ouvido (farewellTone do núcleo de gameplay), nunca o
 * desfecho. Nenhuma fala é gerada aqui, muito menos como citação.
 *
 * Rodada 25: escuta com variação pessoal por seed — tempo de
 * parar, olhar, meneio, relance p/ fora e balanço de peso
 * dessincronizados dentro do tom, sem coro nem caricatura.
 */

import {
  listeningResponse, preachingBeatIntensity, type NeighborStance,
} from "./player-preaching"

export type { NeighborStance }

/** Momento social imposto pela cena; "normal" é a vida seguindo. */
export type SocialCue = "normal" | "escuta" | "despedida"

/** Tom da despedida (beat 9), espelho de farewellTone de src/game. */
export type FarewellTone =
  | "sem_despedida" | "indiferente" | "pesada" | "silenciosa"

export interface SocialInput {
  /** Distância até o Noé em metros; null = sem posição do jogador. */
  distanceToPlayer: number | null
  /**
   * Identidade da ordem atual do ajudante (ex.: HelperOrder). Trocar o
   * valor dispara o aceno curto; a primeira leitura não dispara (quem
   * monta a cena não "recebeu ordem" ao aparecer). Vizinhos: null.
   */
  orderToken: string | number | null
  cue: SocialCue
  farewellTone?: FarewellTone
  /**
   * Tom do vizinho (neighborStance do núcleo, rodada 18): modula a
   * escuta da pregação — curiosidade para, indiferença ouve de meio
   * corpo, escárnio meneia e volta ao ofício, silêncio aquieta.
   * Sem tom, escuta plena de sempre. Tom corporal, nunca contador
   * de conversão. Família não passa tom.
   */
  stance?: NeighborStance | null
  /**
   * Beat declarado: é a declaração do momento social (rodada
   * 22, mesma guarda do modo livre). Escuta só com beat 3–9
   * (faixa da pregação) e despedida só no beat 9 — cue sozinho,
   * sem beat, não liga: é armadilha de integração, não intenção.
   * A cena passa cue e beat juntos. Olhar por proximidade e
   * aceno de ordem não dependem de beat.
   */
  beat?: number | null
  /**
   * Seed da pessoa (rodada 25): variação determinística da
   * escuta da pregação — cada vizinho para, olha, meneia e
   * desvia o olhar no seu tempo, sem coro sincronizado nem
   * caricatura. Ausente/null = resposta neutra de sempre.
   * Variação é temperamento corporal, nunca contador de
   * conversão: o tom (stance) continua mandando no sentido.
   */
  seed?: number | null
}

export interface SocialState {
  /** Peso do olhar para o Noé, 0..1 suavizado. */
  gazeWeight: number
  /** Quietude: 0 = rotina cheia, 1 = parado escutando/despedindo-se. */
  stillness: number
  /** Inclinação extra da cabeça para baixo (rad), despedida. */
  headBow: number
  /** Mão levantada 0..1: aceno de ordem ou mão erguida da despedida. */
  armRaise: number
  /** Meneio de cabeça da escuta (rad); só escárnio, curto e sem deboche largo. */
  headShake: number
  /** 0..1: corpo que não vira para o Noé na escuta (segue o ofício). */
  turnAway: number
  /** Desvio lateral da cabeça na escuta (rad): balanço e relance p/ fora. */
  headYaw: number
  /** Balanço de peso do tronco na escuta (rad, roll contido). */
  sway: number
  /** Relógio do meneio; congela na pausa. */
  socialTime: number
  /** Idade do aceno em segundos; -1 = nenhum aceno em curso. */
  ackAge: number
  lastOrderToken: string | number | null
  hasOrderToken: boolean
}

export function createSocialState(): SocialState {
  return {
    gazeWeight: 0, stillness: 0, headBow: 0, armRaise: 0,
    headShake: 0, turnAway: 0, headYaw: 0, sway: 0, socialTime: 0,
    ackAge: -1, lastOrderToken: null, hasOrderToken: false,
  }
}


/**
 * Peso do olhar por proximidade: olhar sustentado a até 3 m, some até
 * 9 m. Quem chama modula por rotina (trabalhando olha menos; "ignorar"
 * só de relance) — aqui é só a curva de distância.
 */
export function proximityGazeWeight(distance: number | null): number {
  if (distance === null || !Number.isFinite(distance)) return 0
  return smoothstep((9 - distance) / 6)
}

/**
 * Intensidade da despedida por tom: sem despedida quase não para;
 * indiferente é uma olhada; pesada e silenciosa param de verdade —
 * a silenciosa é a mais quieta e a de cabeça mais baixa, sem gesto
 * largo (docs/VOZES.md §5: silêncio de perda).
 */
export function farewellIntensity(tone: FarewellTone | undefined): number {
  switch (tone) {
    case "sem_despedida": return .15
    case "indiferente": return .4
    case "pesada": return .85
    case "silenciosa": return 1
    default: return .85
  }
}

/**
 * Variação pessoal da escuta (rodada 25): fatores determinísticos
 * por seed, todos contidos — ninguém vira caricatura nem muda de
 * tom por sorteio. Sem seed, neutro exato (fatores 1, fases 0).
 */
export interface ListeningVariation {
  /** Velocidade de parar p/ ouvir (uns param logo, outros demoram). */
  stillRate: number
  /** Quietude final relativa ao tom (0,85–1). */
  stillScale: number
  /** Olhar sustentado relativo (0,8–1). */
  gazeScale: number
  /** Cabeça baixa relativa (0,75–1,25). */
  bowScale: number
  /** Corpo que não vira, relativo (0,8–1,2, limitado a 1). */
  turnScale: number
  /** Fase e ritmo próprios do meneio (escárnio dessincronizado). */
  shakePhase: number
  shakeRate: number
  /** Relance p/ fora: período (s), profundidade e lado do desvio. */
  glancePeriod: number
  glanceDepth: number
  glanceSide: number
  /** Fase do balanço de peso/cabeça. */
  swayPhase: number
}

const NEUTRAL_VARIATION: ListeningVariation = {
  stillRate: 1, stillScale: 1, gazeScale: 1, bowScale: 1,
  turnScale: 1, shakePhase: 0, shakeRate: 3.4,
  glancePeriod: 0, glanceDepth: 0, glanceSide: 1, swayPhase: 0,
}

/** Hash inteiro estável -> 0..1 por (seed, sal). Sem alocação. */
function seedUnit(seed: number, salt: number): number {
  let x = (Math.round(seed) * 2654435761 + salt * 40503) >>> 0
  x = (x ^ (x >> 13)) >>> 0
  x = (x * 1274126177) >>> 0
  return ((x ^ (x >> 16)) >>> 0) / 4294967296
}

export function listeningVariation(
  seed: number | null | undefined,
): ListeningVariation {
  if (seed == null || !Number.isFinite(seed)) return NEUTRAL_VARIATION
  const u = (salt: number) => seedUnit(seed, salt)
  return {
    stillRate: .65 + u(1) * .8,
    stillScale: .85 + u(2) * .15,
    gazeScale: .8 + u(3) * .2,
    bowScale: .75 + u(4) * .5,
    turnScale: .8 + u(5) * .4,
    shakePhase: u(6) * Math.PI * 2,
    shakeRate: 2.9 + u(7) * 1.1,
    glancePeriod: 7 + u(8) * 6,
    glanceDepth: .25 + u(9) * .45,
    glanceSide: u(10) < .5 ? -1 : 1,
    swayPhase: u(11) * Math.PI * 2,
  }
}

/** Limites da variação: fora daqui vira deboche. Por teste. */
export const SOCIAL_LISTEN_BOUNDS = {
  headYaw: [-.45, .45],
  sway: [-.03, .03],
  headShake: [-.16, .16],
} as const

/** Duração total do aceno de confirmação (s). Curto: gesto, não cena. */
export const ACK_SECONDS = 1.15

/** Envelope do aceno: sobe, sustenta com aceno de cabeça, desce. */
export function ackEnvelope(age: number): number {
  if (age < 0 || age >= ACK_SECONDS) return 0
  const up = smoothstep(age / .25)
  const down = 1 - smoothstep((age - .75) / (ACK_SECONDS - .75))
  return Math.min(up, down)
}

/** Aceno de cabeça que acompanha a mão (rad, positivo = baixa). */
export function ackNod(age: number): number {
  if (age < 0 || age >= ACK_SECONDS) return 0
  return Math.sin(clamp01(age / ACK_SECONDS) * Math.PI) * .16
}

/**
 * Avança o estado social um frame, mutando `state` (zero alocação).
 * `dt` é limitado a 50 ms; `dt <= 0` (pausa) congela tudo — inclusive
 * não consome troca de ordem, que dispara ao despausar.
 */
export function stepSocial(
  state: SocialState, input: SocialInput, dt: number,
): SocialState {
  // Primeira leitura da ordem só registra; não é ordem nova.
  if (!state.hasOrderToken) {
    state.hasOrderToken = true
    state.lastOrderToken = input.orderToken
  }
  if (dt <= 0) return state
  const step = Math.min(dt, .05)
  state.socialTime += step

  if (input.orderToken !== null && input.orderToken !== state.lastOrderToken) {
    state.ackAge = 0
  }
  state.lastOrderToken = input.orderToken
  if (state.ackAge >= 0) {
    state.ackAge += step
    if (state.ackAge >= ACK_SECONDS) state.ackAge = -1
  }

  // Guarda da rodada 22: cue social só com beat declarado na
  // faixa do momento — escuta na faixa da pregação (3–9),
  // despedida no beat 9. Sem beat, cue não liga.
  const farewell = input.cue === "despedida"
    && input.beat != null && Math.round(input.beat) === 9
    ? farewellIntensity(input.farewellTone) : 0
  // Escuta por tom (rodada 18): sem tom, resposta plena da rodada 8.
  const listening = input.cue === "escuta"
    && preachingBeatIntensity(input.beat) > 0
    ? listeningResponse(input.stance, input.beat) : null
  // Variação pessoal (rodada 25): o tom manda no sentido, a seed
  // só dessincroniza tempo e amplitude dentro de limites contidos.
  const variation = listeningVariation(input.seed)
  const stillTarget = listening
    ? clamp01(listening.stillness * variation.stillScale) : farewell
  // Entra na quietude mais rápido do que sai dela: parar para escutar é
  // imediato; voltar ao trabalho leva um respiro. Cada um no seu tempo.
  const stillRate = (stillTarget > state.stillness ? 3.2 : 1.6)
    * (listening ? variation.stillRate : 1)
  state.stillness = damp(state.stillness, stillTarget, stillRate, step)

  // Relance p/ fora: quem ouve de meio corpo (indiferença/escárnio)
  // desvia o olhar por um instante a cada poucos segundos e volta
  // — vida seguindo, não deboche. Curiosidade/silêncio não desviam.
  let glance = 0
  if (listening && listening.turnAway > .3
    && variation.glancePeriod > 0) {
    const p = (state.socialTime / variation.glancePeriod
      + variation.swayPhase) % 1
    if (p < .12) glance = Math.sin(p / .12 * Math.PI)
      * variation.glanceDepth
  }
  const gazeTarget = Math.max(
    proximityGazeWeight(input.distanceToPlayer),
    listening
      ? clamp01(listening.gaze * variation.gazeScale) * (1 - glance)
      : farewell,
  )
  state.gazeWeight = damp(state.gazeWeight, gazeTarget, 4.5, step)

  const bowTarget = input.cue === "despedida" ? .30 * farewell
    : listening ? listening.headBow * variation.bowScale : 0
  state.headBow = damp(state.headBow, bowTarget, 2.6, step)

  // Mão: aceno de ordem manda; na despedida pesada/silenciosa, mão
  // erguida e sustentada, sem abanar alegre — é adeus, não festa.
  const farewellHand = input.cue === "despedida"
    ? (input.farewellTone === "silenciosa" ? .35 : .6) * farewell
      * state.stillness
    : 0
  state.armRaise = Math.max(ackEnvelope(state.ackAge), farewellHand)

  // Meneio e corpo que não vira: só na escuta, proporcionais à
  // quietude já assentada; fora dela, somem sem salto.
  const shakeTarget = listening
    ? Math.sin(state.socialTime * variation.shakeRate
        + variation.shakePhase) * listening.headShake
      * state.stillness
    : 0
  state.headShake = damp(state.headShake, shakeTarget, 8, step)
  const turnTarget = listening
    ? clamp01(listening.turnAway * variation.turnScale)
      * state.stillness : 0
  state.turnAway = damp(state.turnAway, turnTarget, 2.6, step)
  // Balanço mínimo de quem ouve em pé e desvio do relance: cabeça
  // acompanha o peso do corpo, sem virar dança nem deboche.
  const yawTarget = listening
    ? (Math.sin(state.socialTime * .5 + variation.swayPhase) * .05
      + glance * .6 * variation.glanceSide) * state.stillness
    : 0
  state.headYaw = damp(state.headYaw, yawTarget, 3.5, step)
  const swayTarget = listening
    ? Math.sin(state.socialTime * .45 + variation.swayPhase) * .015
      * state.stillness * (.5 + listening.turnAway)
    : 0
  state.sway = damp(state.sway, swayTarget, 2.6, step)
  return state
}
