import { clamp01, dampSnap, gestureCycle, lerp } from "./player-math"
/**
 * Entrada dos animais acompanhada pela família (rodada 19, frente 2).
 *
 * Base (docs/NARRATIVA.md beat 8/9; Gn 6:20; 7:8–9,15–16): os
 * animais VÊM a Noé e entram dois a dois — vinda é T, logística é
 * I/E, e não há minigame de caça ou captura. A família acompanha a
 * fila na rampa sem tocar, sem puxar, sem corda nem laço: quem
 * guia indica o caminho com a palma aberta e baixa, quem abre
 * caminho sai da frente de braços abertos e baixos, quem acalma
 * baixa as palmas devagar. Nenhuma mão avança sobre o animal
 * (alcance travado por teste), ninguém encurrala: animal perto
 * demais faz a pessoa recuar um passo, não estender a mão.
 * Nenhuma fala é gerada; gesto é camada E sobre a logística I.
 *
 * Núcleo puro, sem Three.js, zero alocação por frame: escalares
 * de pose consomem as peças que já existem (mãos/cabeça/tronco
 * dos avatares da família; ferramenta some — mãos livres).
 * Nenhum draw call novo. Padrão neutro exato: sem beat 8/9
 * declarado, peso 0 e pose zerada — inclusive papel explícito
 * ou "auto" sozinho não liga (rodada 22, mesma guarda do modo
 * livre: papel sem declaração é armadilha de integração, não
 * intenção; a cena passa beat e papel juntos). Andando, o gesto
 * se desfaz (quem acompanha a fila está parado na lateral
 * dela); pausa congela (dt 0). Cada pessoa tem fase própria
 * (seed).
 *
 * Rodada 28: quando a cena declara que o grupo que entra é de
 * aves pequenas próprias, o sinal corporal fica diagnóstico sem
 * virar pantomima de ave: olhar mais baixo, mãos mais baixas,
 * estreitas e curtas, cotovelos recolhidos, dedos abertos,
 * gesto mais lento e distância mínima maior. É leitura de
 * silhueta da pessoa ao lado da fila — não toca, não chama, não
 * imita voo e não altera modelo/envelope do animal. Sem beat
 * 8/9, `animalKind` sozinho também não liga nada.
 */

export type EmbarkRole = "nenhum" | "guiar" | "abrir_caminho" | "acalmar"

/** Porte/grupo declarado pela cena; só modula gesto já declarado. */
export type EmbarkAnimalKind = "geral" | "ave-pequena"

/** Peças reaproveitadas; orçamento da família não muda. */
export const EMBARK_NEW_DRAW_CALLS = 0

/** Limites sóbrios: fora daqui vira captura ou caricatura. */
export const EMBARK_BOUNDS = {
  headPitch: [0, .34],
  torsoPitch: [0, .18],
  /** Mão nunca passa da cintura/peito baixo (unidades de h). */
  handY: [0, 1.18],
  /** Mão nunca avança além disto à frente do corpo: sem tocar. */
  handZ: [0, .58],
  handSpread: [0, .62],
  /** Passo lateral/recuo máximo ao abrir caminho (m, em h). */
  stepAside: [0, .55],
  stepBack: [0, .45],
} as const

/**
 * Distância mínima declarada pessoa↔animal (m): abaixo dela o
 * gesto vira recuo — a família não toca nem encurrala quem vem.
 */
export const EMBARK_MIN_DISTANCE = 2.2

/**
 * Aves pequenas assustam com presença alta/perto: a família
 * mantém um fio mais de distância e baixa o sinal corporal.
 */
export const EMBARK_SMALL_BIRD_MIN_DISTANCE = 2.8

/** Papéis em rodízio quando a cena não declara um por pessoa. */
const ROLE_ROTATION: readonly EmbarkRole[] = [
  "guiar", "abrir_caminho", "acalmar",
]

export function embarkRoleForIndex(index: number): EmbarkRole {
  const i = Math.abs(Math.round(index)) % ROLE_ROTATION.length
  return ROLE_ROTATION[i]
}

/**
 * Intensidade por beat declarado: beat 8 (eles vêm) cheio, beat 9
 * (última chamada, família entrando) um fio menos. Fora de 8/9:
 * zero — não se guia animal na obra nem dentro da arca.
 */
export function embarkBeatIntensity(
  beat: number | null | undefined,
): number {
  if (beat == null || !Number.isFinite(beat)) return 0
  switch (Math.round(beat)) {
    case 8: return 1
    case 9: return .8
    default: return 0
  }
}

export interface EmbarkInput {
  /**
   * Papel declarado pela cena; vence a derivação, "nenhum" desliga.
   * "auto" pede o rodízio por índice. Só vale com beat 8/9
   * declarado — papel sozinho não liga (rodada 22).
   */
  role?: EmbarkRole | "auto" | null
  /**
   * Beat narrativo declarado: é a declaração do acompanhamento.
   * Fora de 8/9 — ou ausente — o gesto pesa zero, com ou sem papel.
   */
  beat?: number | null
  /** Índice da pessoa no elenco (rodízio de papéis e lado do passo). */
  index?: number
  /**
   * A pessoa está livre para acompanhar a fila (fase ociosa).
   * Trabalhando/transportando, a derivação por beat não puxa
   * ninguém; papel explícito continua valendo (com beat 8/9).
   */
  idle?: boolean
  /**
   * Distância ao grupo que está entrando (m), se a cena souber:
   * longe observa, na faixa guia/acalma, perto demais recua.
   * Ausente = faixa plena declarada pela cena.
   */
  animalDistance?: number | null
  /**
   * Grupo declarado pela cena. "ave-pequena" reforça o sinal
   * diagnóstico baixo/compacto; ausente/"geral" é o gesto de
   * sempre. Não cria papel nem vence a guarda de beat 8/9.
   */
  animalKind?: EmbarkAnimalKind | null
}

/**
 * Acompanhamento declarado: beat 8/9 declarado pela cena.
 * Papel/"auto" sem essa declaração não liga — mesma guarda do
 * modo livre (rodada 21/22).
 */
export function embarkDeclared(input: EmbarkInput): boolean {
  return embarkBeatIntensity(input.beat) > 0
}

/** Distância mínima efetiva do grupo declarado. */
export function embarkMinDistance(input: EmbarkInput): number {
  return input.animalKind === "ave-pequena"
    ? EMBARK_SMALL_BIRD_MIN_DISTANCE : EMBARK_MIN_DISTANCE
}

/**
 * Papel resolvido: explícito vence; depois beat 8/9 para quem está
 * ocioso, em rodízio por índice. Sem beat 8/9 declarado: nenhum,
 * sempre — papel sozinho é armadilha de integração.
 */
export function resolveEmbarkRole(input: EmbarkInput): EmbarkRole {
  if (!embarkDeclared(input)) return "nenhum"
  if (input.role === "nenhum") return "nenhum"
  if (input.role && input.role !== "auto") return input.role
  if (input.role === "auto") return embarkRoleForIndex(input.index ?? 0)
  if (input.idle !== false)
    return embarkRoleForIndex(input.index ?? 0)
  return "nenhum"
}

/**
 * Peso-alvo do gesto: papel resolvido × intensidade do beat
 * declarado × faixa de distância. Sem beat 8/9, zero — papel
 * explícito não vale cheio por conta própria. Longe (>18 m) é
 * só atenção quieta; perto demais (< mínimo) o gesto encolhe e
 * o recuo assume — nunca a mão.
 */
export function embarkTargetWeight(input: EmbarkInput): number {
  if (resolveEmbarkRole(input) === "nenhum") return 0
  const beat = embarkBeatIntensity(input.beat)
  const d = input.animalDistance
  const minDistance = embarkMinDistance(input)
  let band = 1
  if (d != null && Number.isFinite(d)) {
    if (d > 18) band = .35
    else if (d > 10) band = .35 + .65 * (18 - d) / 8
    else if (d < minDistance)
      band = .45 + .55 * Math.max(0, d) / minDistance
  }
  return beat * band
}

/**
 * Recuo por proximidade 0..1: 0 na faixa normal, 1 encostado.
 * É o corpo que sai, nunca a mão que alcança.
 */
export function embarkRetreat(input: EmbarkInput): number {
  if (resolveEmbarkRole(input) === "nenhum") return 0
  const d = input.animalDistance
  const minDistance = embarkMinDistance(input)
  if (d == null || !Number.isFinite(d) || d >= minDistance)
    return 0
  return Math.min(1, Math.max(0, 1 - Math.max(0, d) / minDistance))
}

export interface EmbarkAnim {
  /** Peso suavizado do gesto, 0..1. */
  weight: number
  /** Recuo suavizado por proximidade, 0..1. */
  retreat: number
  /** Papel atual (mantido durante o fade de saída). */
  role: EmbarkRole
  /** Sinal de ave pequena suavizado 0..1 (sem salto entre grupos). */
  smallBird: number
  /** Relógio próprio, dessincronizado por seed. */
  time: number
  /** Relógio do gesto; anda mais devagar p/ aves pequenas. */
  gestureTime: number
}

export function createEmbarkAnim(seed = 0): EmbarkAnim {
  const time = (seed * 2.399963) % 10
  return {
    weight: 0, retreat: 0, role: "nenhum", smallBird: 0,
    time, gestureTime: time,
  }
}

/**
 * Avança o acompanhamento. `moving` desfaz o peso (andar sai da
 * lateral da fila); dt 0 (pausa) congela tudo.
 */
export function stepEmbark(
  state: EmbarkAnim, input: EmbarkInput, dt: number,
  moving = false,
): EmbarkAnim {
  if (dt <= 0) return state
  state.time += dt
  const role = resolveEmbarkRole(input)
  if (role !== "nenhum") state.role = role
  const target = moving ? 0 : embarkTargetWeight(input)
  state.weight = dampSnap(state.weight, target, 2.2, dt)
  const smallBirdTarget = !moving && target > 0
    && input.animalKind === "ave-pequena" ? 1 : 0
  state.smallBird = dampSnap(state.smallBird, smallBirdTarget, 2.4, dt)
  // Gesto contínuo, só mais lento conforme o sinal assenta:
  // trocar de grupo não teletransporta a fase da mão.
  state.gestureTime += dt * (1 - .18 * state.smallBird)
  const retreatTarget = moving ? 0 : embarkRetreat(input) * (target > 0 ? 1 : 0)
  state.retreat = dampSnap(state.retreat, retreatTarget, 3.0, dt)
  if (state.weight === 0 && role === "nenhum") state.role = "nenhum"
  return state
}

export interface EmbarkPoseOut {
  weight: number
  role: EmbarkRole
  /** Sinal diagnóstico de ave pequena já pelo peso, 0..1. */
  smallBirdSignal: number
  /** Recuo 0..1 já suavizado (leitura p/ o componente). */
  retreat: number
  /** Olhar sustentado no grupo que entra 0..1 (componente gira). */
  gaze: number
  /** Cabeça baixa um fio, de respeito/atenção (rad), pelo peso. */
  headPitch: number
  torsoPitch: number
  breathBob: number
  /** Alvos de pulso/cotovelo (unidades de h, origem no chão, +z frente). */
  leftHandX: number; leftHandY: number; leftHandZ: number
  rightHandX: number; rightHandY: number; rightHandZ: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  /** Dedos abertos: palma livre, sem agarrar nada. */
  curlLeft: number
  curlRight: number
  /**
   * Passo lateral ao abrir caminho (unidades de h, sinal = lado
   * da pessoa na fila, dado por `side`); guiar/acalmar quase 0.
   */
  stepAside: number
  /** Recuo para trás por proximidade (unidades de h). */
  stepBack: number
  /** Ferramenta some: mãos livres (0 = some, 1 = fica). */
  toolFade: number
}

export function createEmbarkPoseOut(): EmbarkPoseOut {
  return {
    weight: 0, role: "nenhum", smallBirdSignal: 0, retreat: 0, gaze: 0,
    headPitch: 0, torsoPitch: 0, breathBob: 0,
    leftHandX: 0, leftHandY: 0, leftHandZ: 0,
    rightHandX: 0, rightHandY: 0, rightHandZ: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    curlLeft: 0, curlRight: 0,
    stepAside: 0, stepBack: 0, toolFade: 1,
  }
}


/**
 * Ciclo lento do gesto (período ~6 s): indica/baixa por ~2,5 s e
 * descansa quieto o resto — acompanhar a fila é presença calma,
 * não sinalização contínua. 0 = repouso, 1 = gesto.
 */
export const embarkCycle = (time: number) => gestureCycle(time, 6, .14, .42, .58)

/**
 * Pose do acompanhamento escrita em `out` (zero alocação). `side`
 * é o lado da pessoa na fila (+1/-1, do índice): quem abre
 * caminho sai para o seu lado. Escalares já vêm pelo peso;
 * alvos de mão/cotovelo são absolutos e o componente mistura
 * (lerp) pelo peso. Peso 0 = neutro exato. Nenhuma mão passa de
 * EMBARK_BOUNDS.handZ à frente: indicar não é alcançar.
 */
export function writeEmbarkPose(
  state: EmbarkAnim, out: EmbarkPoseOut, side = 1,
): EmbarkPoseOut {
  const w = clamp01(state.weight)
  const retreat = clamp01(state.retreat)
  const t = state.gestureTime ?? state.time
  const signal = w * clamp01(state.smallBird ?? 0)
  const s = side < 0 ? -1 : 1
  out.weight = w
  out.role = state.role
  out.smallBirdSignal = signal
  out.retreat = retreat
  out.toolFade = 1 - w
  if (w === 0 || state.role === "nenhum") {
    out.smallBirdSignal = 0
    out.gaze = 0; out.headPitch = 0; out.torsoPitch = 0
    out.breathBob = 0; out.curlLeft = 0; out.curlRight = 0
    out.stepAside = 0; out.stepBack = 0; out.toolFade = 1
    return out
  }
  const gesture = embarkCycle(t)
  out.gaze = w
  out.breathBob = Math.sin(t * 1.0) * .003 * w
  // Recuo encolhe o gesto: perto demais, mãos descem e o corpo sai.
  const reach = 1 - retreat * .55
  out.stepBack = retreat * EMBARK_BOUNDS.stepBack[1] * w

  if (state.role === "guiar") {
    // Direita indica o caminho: palma aberta e baixa varrendo
    // devagar em direção à rampa; esquerda aberta ao lado.
    const sweep = gesture * (.7 + .3 * Math.sin(t * 1.4))
    out.headPitch = (.10 + .08 * gesture) * w
    out.torsoPitch = .06 * w
    out.rightHandX = lerp(-.30, -.18, sweep) * reach
    out.rightHandY = lerp(.82, 1.02, sweep)
    out.rightHandZ = lerp(.10, .50, sweep) * reach
    out.rightElbowX = -.40
    out.rightElbowY = lerp(1.00, .98, sweep)
    out.rightElbowZ = lerp(.04, .20, sweep) * reach
    out.leftHandX = .32; out.leftHandY = .80; out.leftHandZ = .08
    out.leftElbowX = .40; out.leftElbowY = 1.00; out.leftElbowZ = .03
    out.curlLeft = .10 * w
    out.curlRight = .06 * w
    out.stepAside = s * .10 * w
  } else if (state.role === "abrir_caminho") {
    // Sai da frente para o seu lado, braços abertos e baixos,
    // palmas para fora — passagem livre, ninguém empurra.
    const open = .45 + .55 * gesture
    out.headPitch = (.14 + .06 * gesture) * w
    out.torsoPitch = .09 * w
    out.leftHandX = lerp(.34, .58, open)
    out.leftHandY = lerp(.84, .98, open)
    out.leftHandZ = .12 * reach
    out.leftElbowX = lerp(.40, .52, open)
    out.leftElbowY = 1.02; out.leftElbowZ = .05
    out.rightHandX = -lerp(.34, .58, open)
    out.rightHandY = lerp(.84, .98, open)
    out.rightHandZ = .12 * reach
    out.rightElbowX = -lerp(.40, .52, open)
    out.rightElbowY = 1.02; out.rightElbowZ = .05
    out.curlLeft = .08 * w
    out.curlRight = .08 * w
    out.stepAside = s * EMBARK_BOUNDS.stepAside[1] * (.55 + .45 * gesture) * w
  } else {
    // Acalmar: palmas voltadas para baixo na altura da cintura,
    // baixando devagar em ciclo — presença que não avança.
    const press = gesture * (.75 + .25 * Math.sin(t * 1.1))
    out.headPitch = (.18 + .06 * press) * w
    out.torsoPitch = .07 * w
    out.leftHandX = .24
    out.leftHandY = lerp(.98, .80, press)
    out.leftHandZ = lerp(.24, .38, press) * reach
    out.leftElbowX = .38; out.leftElbowY = 1.02; out.leftElbowZ = .10
    out.rightHandX = -.24
    out.rightHandY = lerp(.98, .80, press)
    out.rightHandZ = lerp(.24, .38, press) * reach
    out.rightElbowX = -.38; out.rightElbowY = 1.02; out.rightElbowZ = .10
    out.curlLeft = .05 * w
    out.curlRight = .05 * w
    out.stepAside = s * .06 * w
  }

  if (signal > 0) {
    // Protocolo de silhueta (rodada 28): o diagnóstico é a
    // pessoa ficar baixa, compacta e quieta ao lado da fila.
    // Guiar/acalmar estreitam; abrir caminho mantém a passagem
    // larga, mas baixa e sustentada. Nada imita a ave.
    const opening = state.role === "abrir_caminho"
    out.headPitch = Math.min(EMBARK_BOUNDS.headPitch[1],
      out.headPitch + .06 * signal)
    out.torsoPitch = Math.min(EMBARK_BOUNDS.torsoPitch[1],
      out.torsoPitch + .02 * signal)
    out.breathBob *= 1 - .35 * signal
    const lower = (opening ? .10 : .13) * signal
    const handXScale = opening ? 1 + .03 * signal : 1 - .18 * signal
    const elbowXScale = opening ? 1 - .06 * signal : 1 - .14 * signal
    const short = 1 - .22 * signal
    out.leftHandX *= handXScale
    out.rightHandX *= handXScale
    out.leftHandY -= lower
    out.rightHandY -= lower
    out.leftHandZ *= short
    out.rightHandZ *= short
    out.leftElbowX *= elbowXScale
    out.rightElbowX *= elbowXScale
    out.leftElbowY -= .05 * signal
    out.rightElbowY -= .05 * signal
    out.leftElbowZ *= short
    out.rightElbowZ *= short
    out.curlLeft = lerp(out.curlLeft, .03 * w, signal)
    out.curlRight = lerp(out.curlRight, .03 * w, signal)
    const asideTarget = (opening ? .52
      : state.role === "guiar" ? .16 : .12) * w
    out.stepAside = s * lerp(Math.abs(out.stepAside), asideTarget, signal)
  }
  return out
}
