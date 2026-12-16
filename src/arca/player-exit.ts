import { clamp01, dampSnap, gestureCycle, lerp } from "./player-math"
/**
 * Saída e altar acompanhados pela família (rodada 20, frente 2).
 *
 * Base (docs/NARRATIVA.md beats 16/17; Gn 8:17–20): a família sai
 * e solta os animais por grupo para a terra seca, e o primeiro ato
 * em terra firme é o altar — sobriedade, sem minigame de
 * sacrifício, sem recompensa e sem espetáculo. A despedida dos
 * animais é presença contida: mão erguida só até o ombro, palma
 * aberta, sem aceno festivo; quem dá distância recua e abre os
 * braços baixos (a nova relação de Gn 9:2 começa em distância,
 * não em domínio); quem observa fica de mãos juntas baixas
 * olhando o grupo se afastar. Ninguém toca, puxa ou encurrala:
 * animal perto demais faz a pessoa recuar, nunca estender a mão.
 * No altar, a família ajuda sem virar cerimônia encenada: um traz
 * a pedra com as duas mãos, outro arruma a lenha inclinado, os
 * demais em reverência quieta de cabeça baixa e mãos vazias
 * juntas — o holocausto em si não é gesto da família nem cena de
 * abate (camada E sobre o ato T; nenhuma fala é gerada).
 *
 * Núcleo puro, sem Three.js, zero alocação por frame: escalares
 * de pose consomem as peças que já existem (mãos/cabeça/tronco
 * dos avatares; `bundle` vira a pedra ou o feixe de lenha, a
 * ferramenta some). Nenhum draw call novo. Padrão neutro exato:
 * sem beat 16/17 declarado, peso 0 e pose zerada — inclusive
 * papel explícito ou "auto" sozinho não liga (rodada 22, mesma
 * guarda do modo livre: papel sem declaração é armadilha de
 * integração, não intenção; a cena passa beat e papel juntos).
 * Andando, o gesto se desfaz (acompanhar é estar parado na
 * lateral da saída / ao redor do altar); pausa congela (dt 0).
 * Cada pessoa tem fase própria (seed).
 */

export type ExitRole =
  | "nenhum"
  // Beat 16 — saída e despedida dos animais.
  | "despedir" | "dar_distancia" | "observar"
  // Beat 17 — altar sem espetáculo.
  | "trazer_pedra" | "arrumar_lenha" | "reverencia"

/** Peças reaproveitadas; orçamento da família não muda. */
export const EXIT_NEW_DRAW_CALLS = 0

/** Limites sóbrios: fora daqui vira espetáculo ou caricatura. */
export const EXIT_BOUNDS = {
  headPitch: [0, .38],
  torsoPitch: [0, .30],
  /** Mão da despedida sobe só até pouco acima do ombro (unid. de h). */
  handY: [0, 1.32],
  /** Mão nunca avança além disto à frente: sem tocar no animal. */
  handZ: [0, .55],
  handSpread: [0, .62],
  /** Passo lateral máximo ao sair da frente da saída (unid. de h). */
  stepAside: [0, .45],
  /** Recuo máximo dando distância (unid. de h). */
  stepBack: [0, .60],
} as const

/**
 * Distância mínima declarada pessoa↔animal na saída (m): abaixo
 * dela a despedida encolhe e o recuo assume — a família não toca
 * nem encurrala quem sai (Gn 9:2 lido como distância, não poder).
 */
export const EXIT_MIN_DISTANCE = 2.6

/** Cores do prop nas peças de sempre (`bundle` pedra/lenha). */
export const EXIT_COLORS = {
  pedra: "#8d8578",
  lenha: "#6b4e33",
} as const

const EXIT_ROTATION: readonly ExitRole[] = [
  "despedir", "dar_distancia", "observar",
]
const ALTAR_ROTATION: readonly ExitRole[] = [
  "reverencia", "trazer_pedra", "arrumar_lenha",
]

/** Beat de cada papel: 16 saída, 17 altar, 0 nenhum. */
export function exitRoleBeat(role: ExitRole): number {
  switch (role) {
    case "despedir": case "dar_distancia": case "observar": return 16
    case "trazer_pedra": case "arrumar_lenha": case "reverencia": return 17
    default: return 0
  }
}

export function exitRoleForIndex(index: number, beat?: number | null): ExitRole {
  const rotation = beat != null && Math.round(beat) === 17
    ? ALTAR_ROTATION : EXIT_ROTATION
  const i = Math.abs(Math.round(index)) % rotation.length
  return rotation[i]
}

/**
 * Intensidade por beat declarado: saída e altar cheios. Fora de
 * 16/17: zero — não se despede animal na obra nem se reverencia
 * altar dentro da arca.
 */
export function exitBeatIntensity(beat: number | null | undefined): number {
  if (beat == null || !Number.isFinite(beat)) return 0
  const b = Math.round(beat)
  return b === 16 || b === 17 ? 1 : 0
}

export interface ExitInput {
  /**
   * Papel declarado pela cena; vence a derivação, "nenhum" desliga.
   * "auto" pede o rodízio do beat (16 saída, 17 altar). Só vale
   * com beat 16/17 declarado — papel sozinho não liga (rodada 22).
   */
  role?: ExitRole | "auto" | null
  /**
   * Beat narrativo declarado: é a declaração do acompanhamento.
   * Fora de 16/17 — ou ausente — o gesto pesa zero, com ou sem papel.
   */
  beat?: number | null
  /** Índice da pessoa no elenco (rodízio de papéis e lado do passo). */
  index?: number
  /**
   * A pessoa está livre para acompanhar (fase ociosa). Trabalhando/
   * transportando, a derivação por beat não puxa ninguém; papel
   * explícito continua valendo (com beat 16/17).
   */
  idle?: boolean
  /**
   * Distância ao foco (m), se a cena souber: ao grupo que sai no
   * beat 16, ao altar no 17. Na saída, longe vira atenção quieta e
   * perto demais recua. Ausente = faixa plena declarada pela cena.
   */
  focusDistance?: number | null
}

/**
 * Acompanhamento declarado: beat 16/17 declarado pela cena.
 * Papel/"auto" sem essa declaração não liga — mesma guarda do
 * modo livre (rodada 21/22).
 */
export function exitDeclared(input: ExitInput): boolean {
  return exitBeatIntensity(input.beat) > 0
}

/**
 * Papel resolvido: explícito vence; depois rodízio dos beats
 * 16/17 para quem está ocioso. Sem beat 16/17 declarado:
 * nenhum, sempre — papel sozinho é armadilha de integração.
 */
export function resolveExitRole(input: ExitInput): ExitRole {
  if (!exitDeclared(input)) return "nenhum"
  if (input.role === "nenhum") return "nenhum"
  if (input.role && input.role !== "auto") return input.role
  if (input.role === "auto")
    return exitRoleForIndex(input.index ?? 0, input.beat)
  if (input.idle !== false)
    return exitRoleForIndex(input.index ?? 0, input.beat)
  return "nenhum"
}

/**
 * Peso-alvo do gesto: papel resolvido × beat compatível com o
 * papel (despedir no beat do altar não acontece; sem beat,
 * zero) × faixa de distância na saída. No altar a distância
 * não encolhe a reverência: quem está longe também está
 * presente.
 */
export function exitTargetWeight(input: ExitInput): number {
  const role = resolveExitRole(input)
  if (role === "nenhum") return 0
  if (exitRoleBeat(role) !== Math.round(input.beat as number)) return 0
  let band = 1
  const d = input.focusDistance
  if (exitRoleBeat(role) === 16 && d != null && Number.isFinite(d)) {
    if (d > 22) band = .35
    else if (d > 12) band = .35 + .65 * (22 - d) / 10
    else if (d < EXIT_MIN_DISTANCE)
      band = .45 + .55 * Math.max(0, d) / EXIT_MIN_DISTANCE
  }
  return band
}

/**
 * Recuo por proximidade na saída 0..1: 0 na faixa normal, 1
 * encostado. É o corpo que sai da frente, nunca a mão que alcança.
 * No altar não há recuo: pedra e lenha se trazem de perto.
 */
export function exitRetreat(input: ExitInput): number {
  if (exitRoleBeat(resolveExitRole(input)) !== 16) return 0
  const d = input.focusDistance
  if (d == null || !Number.isFinite(d) || d >= EXIT_MIN_DISTANCE)
    return 0
  return Math.min(1, Math.max(0, 1 - Math.max(0, d) / EXIT_MIN_DISTANCE))
}

export interface ExitAnim {
  /** Peso suavizado do gesto, 0..1. */
  weight: number
  /** Recuo suavizado por proximidade, 0..1. */
  retreat: number
  /** Papel atual (mantido durante o fade de saída). */
  role: ExitRole
  /** Relógio próprio, dessincronizado por seed. */
  time: number
}

export function createExitAnim(seed = 0): ExitAnim {
  return {
    weight: 0, retreat: 0, role: "nenhum",
    time: (seed * 2.399963) % 10,
  }
}

/**
 * Avança o acompanhamento. `moving` desfaz o peso (andar sai da
 * lateral da saída / do redor do altar); dt 0 (pausa) congela.
 * O altar assenta mais devagar que a saída: reverência não liga
 * nem desliga de repente.
 */
export function stepExit(
  state: ExitAnim, input: ExitInput, dt: number,
  moving = false,
): ExitAnim {
  if (dt <= 0) return state
  state.time += dt
  const role = resolveExitRole(input)
  if (role !== "nenhum") state.role = role
  const target = moving ? 0 : exitTargetWeight(input)
  const rate = exitRoleBeat(state.role) === 17 ? 1.4 : 2.2
  state.weight = dampSnap(state.weight, target, rate, dt)
  const retreatTarget = moving ? 0 : exitRetreat(input) * (target > 0 ? 1 : 0)
  state.retreat = dampSnap(state.retreat, retreatTarget, 3.0, dt)
  if (state.weight === 0 && role === "nenhum") state.role = "nenhum"
  return state
}

export interface ExitPoseOut {
  weight: number
  role: ExitRole
  /** Recuo 0..1 já suavizado (leitura p/ o componente). */
  retreat: number
  /** Olhar sustentado no foco 0..1 (componente gira a cabeça). */
  gaze: number
  /** Cabeça baixa de respeito/atenção (rad), já pelo peso. */
  headPitch: number
  torsoPitch: number
  breathBob: number
  /** Alvos de pulso/cotovelo (unidades de h, origem no chão, +z frente). */
  leftHandX: number; leftHandY: number; leftHandZ: number
  rightHandX: number; rightHandY: number; rightHandZ: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  /** Dedos: abertos na despedida/reverência, fechados na pedra. */
  curlLeft: number
  curlRight: number
  /** Passo lateral ao sair da frente (sinal = lado, dado por `side`). */
  stepAside: number
  /** Recuo para trás: dar distância + proximidade (unidades de h). */
  stepBack: number
  /** Ferramenta some: mãos livres ou no prop (0 = some, 1 = fica). */
  toolFade: number
  /** Prop no `bundle` de sempre: pedra, lenha ou nenhum. */
  prop: "nenhum" | "pedra" | "lenha"
  /** Caixa do prop (unidades de h, origem no chão); escala 0 some. */
  propX: number; propY: number; propZ: number
  propScaleX: number; propScaleY: number; propScaleZ: number
}

export function createExitPoseOut(): ExitPoseOut {
  return {
    weight: 0, role: "nenhum", retreat: 0, gaze: 0,
    headPitch: 0, torsoPitch: 0, breathBob: 0,
    leftHandX: 0, leftHandY: 0, leftHandZ: 0,
    rightHandX: 0, rightHandY: 0, rightHandZ: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    curlLeft: 0, curlRight: 0,
    stepAside: 0, stepBack: 0, toolFade: 1,
    prop: "nenhum",
    propX: 0, propY: 0, propZ: 0,
    propScaleX: 0, propScaleY: 0, propScaleZ: 0,
  }
}


/**
 * Ciclo lento do gesto (período ~8 s): a mão da despedida sobe,
 * sustenta quieta e desce; a maior parte do tempo é presença
 * parada olhando — despedida não é aceno contínuo nem festa.
 * 0 = repouso, 1 = gesto sustentado.
 */
export const exitCycle = (time: number) => gestureCycle(time, 8, .12, .38, .52)

/**
 * Pose escrita em `out` (zero alocação). `side` é o lado da pessoa
 * na saída (+1/-1, do índice). Escalares já vêm pelo peso; alvos
 * de mão/cotovelo são absolutos e o componente mistura (lerp)
 * pelo peso. Peso 0 = neutro exato, prop some. Nenhuma mão passa
 * de EXIT_BOUNDS.handZ à frente nem de handY acima: despedir não
 * é alcançar, reverenciar não é encenar.
 */
export function writeExitPose(
  state: ExitAnim, out: ExitPoseOut, side = 1,
): ExitPoseOut {
  const w = clamp01(state.weight)
  const retreat = clamp01(state.retreat)
  const t = state.time
  const s = side < 0 ? -1 : 1
  out.weight = w
  out.role = state.role
  out.retreat = retreat
  out.toolFade = 1 - w
  out.prop = "nenhum"
  out.propScaleX = 0; out.propScaleY = 0; out.propScaleZ = 0
  if (w === 0 || state.role === "nenhum") {
    out.gaze = 0; out.headPitch = 0; out.torsoPitch = 0
    out.breathBob = 0; out.curlLeft = 0; out.curlRight = 0
    out.stepAside = 0; out.stepBack = 0; out.toolFade = 1
    return out
  }
  const gesture = exitCycle(t)
  out.gaze = w
  // Respiração mais lenta e funda que na obra: terra firme, alívio.
  out.breathBob = Math.sin(t * .8) * .004 * w
  // Recuo encolhe o gesto: perto demais, mãos descem e o corpo sai.
  const reach = 1 - retreat * .55
  out.stepBack = retreat * EXIT_BOUNDS.stepBack[1] * w
  out.stepAside = 0

  switch (state.role) {
    case "despedir": {
      // Direita sobe só até o ombro, palma aberta, balanço mínimo
      // de poucos centímetros — despedida contida, não aceno.
      const raise = gesture * reach
      const sway = Math.sin(t * 1.6) * .035 * gesture
      out.headPitch = (.06 + .05 * gesture) * w
      out.torsoPitch = .03 * w
      out.rightHandX = lerp(-.30, -.34 + sway, raise)
      out.rightHandY = lerp(.82, 1.28, raise)
      out.rightHandZ = lerp(.08, .30, raise) * reach
      out.rightElbowX = lerp(-.40, -.46, raise)
      out.rightElbowY = lerp(1.00, 1.04, raise)
      out.rightElbowZ = lerp(.03, .14, raise) * reach
      out.leftHandX = .30; out.leftHandY = .80; out.leftHandZ = .08
      out.leftElbowX = .40; out.leftElbowY = 1.00; out.leftElbowZ = .03
      out.curlLeft = .10 * w
      out.curlRight = .04 * w
      out.stepAside = s * .08 * w
      return out
    }
    case "dar_distancia": {
      // Sai da frente para o seu lado e recua um passo, braços
      // abertos e baixos: passagem livre para quem sai, sem tocar.
      const open = .5 + .5 * gesture
      out.headPitch = (.12 + .05 * gesture) * w
      out.torsoPitch = .07 * w
      out.leftHandX = lerp(.34, .56, open)
      out.leftHandY = lerp(.84, .96, open)
      out.leftHandZ = .10 * reach
      out.leftElbowX = lerp(.40, .50, open)
      out.leftElbowY = 1.02; out.leftElbowZ = .04
      out.rightHandX = -lerp(.34, .56, open)
      out.rightHandY = lerp(.84, .96, open)
      out.rightHandZ = .10 * reach
      out.rightElbowX = -lerp(.40, .50, open)
      out.rightElbowY = 1.02; out.rightElbowZ = .04
      out.curlLeft = .08 * w
      out.curlRight = .08 * w
      out.stepAside = s * EXIT_BOUNDS.stepAside[1] * (.6 + .4 * gesture) * w
      out.stepBack = Math.max(out.stepBack, .22 * w)
      return out
    }
    case "observar": {
      // Mãos juntas baixas, olhar sustentado no grupo que se
      // afasta; cabeça baixa um fio quando o gesto assenta.
      out.headPitch = (.10 + .08 * gesture) * w
      out.torsoPitch = .04 * w
      out.leftHandX = .07; out.leftHandY = .86; out.leftHandZ = .20 * reach
      out.leftElbowX = .38; out.leftElbowY = 1.02; out.leftElbowZ = .06
      out.rightHandX = -.07; out.rightHandY = .86
      out.rightHandZ = .20 * reach
      out.rightElbowX = -.38; out.rightElbowY = 1.02; out.rightElbowZ = .06
      out.curlLeft = .18 * w
      out.curlRight = .18 * w
      out.stepAside = s * .05 * w
      return out
    }
    case "trazer_pedra": {
      // Pedra com as duas mãos na cintura, dedos fechados sob ela,
      // olhar nela e no altar; balanço mínimo do peso carregado.
      const dip = Math.sin(t * .9) * .015
      out.headPitch = .26 * w
      out.torsoPitch = .12 * w
      out.leftHandX = .16; out.leftHandY = .92 + dip; out.leftHandZ = .34
      out.leftElbowX = .42; out.leftElbowY = 1.00; out.leftElbowZ = .10
      out.rightHandX = -.16; out.rightHandY = .92 + dip
      out.rightHandZ = .34
      out.rightElbowX = -.42; out.rightElbowY = 1.00; out.rightElbowZ = .10
      out.curlLeft = .72 * w
      out.curlRight = .72 * w
      out.prop = "pedra"
      out.propX = 0; out.propY = 1.00 + dip; out.propZ = .36
      out.propScaleX = .34 * w; out.propScaleY = .20 * w
      out.propScaleZ = .26 * w
      return out
    }
    case "arrumar_lenha": {
      // Inclinado sobre o altar, mãos baixas alternando devagar
      // ao assentar a lenha; sem pressa e sem gesto largo.
      const place = .5 + .5 * Math.sin(t * 1.1)
      out.headPitch = .30 * w
      out.torsoPitch = .26 * w
      out.leftHandX = .18
      out.leftHandY = lerp(.72, .62, place)
      out.leftHandZ = lerp(.34, .44, place)
      out.leftElbowX = .40; out.leftElbowY = .96; out.leftElbowZ = .12
      out.rightHandX = -.18
      out.rightHandY = lerp(.62, .72, place)
      out.rightHandZ = lerp(.44, .34, place)
      out.rightElbowX = -.40; out.rightElbowY = .96; out.rightElbowZ = .12
      out.curlLeft = .45 * w
      out.curlRight = .45 * w
      out.prop = "lenha"
      out.propX = 0; out.propY = .58; out.propZ = .42
      out.propScaleX = .40 * w; out.propScaleY = .12 * w
      out.propScaleZ = .18 * w
      return out
    }
    default: {
      // Reverência: cabeça baixa sustentada, mãos vazias juntas
      // baixas, respiração lenta. Nada erguido, nada encenado —
      // a família presente, o ato é de Noé (Gn 8:20).
      out.headPitch = (.28 + .04 * gesture) * w
      out.torsoPitch = .10 * w
      out.leftHandX = .06; out.leftHandY = .84; out.leftHandZ = .22
      out.leftElbowX = .38; out.leftElbowY = 1.02; out.leftElbowZ = .06
      out.rightHandX = -.06; out.rightHandY = .84; out.rightHandZ = .22
      out.rightElbowX = -.38; out.rightElbowY = 1.02; out.rightElbowZ = .06
      out.curlLeft = .20 * w
      out.curlRight = .20 * w
      return out
    }
  }
}
