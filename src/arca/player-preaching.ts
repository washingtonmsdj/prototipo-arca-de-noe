import { clamp01, dampSnap, gestureCycle, lerp } from "./player-math"
/**
 * Pregação do Noé e escuta dos vizinhos (rodada 18, frente 2).
 *
 * Base (docs/NARRATIVA.md §1.4/§3, docs/VOZES.md §1.7–1.8;
 * decisão do dono: pregação jogável como trade-off de tempo):
 * Noé pregador da justiça é T nas referências cruzadas (2Pe 2:5;
 * 1Pe 3:20), mas conteúdo, gesto e reação são E — aqui, gesto
 * sóbrio de quem fala a vizinhos no canteiro/aldeia, sem púlpito
 * moderno, sem braços erguidos de orador e SEM fala gerada:
 * nenhuma frase nasce neste módulo, muito menos como citação.
 * E sem contador de conversão: a escuta muda só o tom corporal
 * (quietude, olhar, cabeça) conforme o `neighborStance` do
 * núcleo — ninguém se converte, ninguém é recrutado, quem
 * escuta volta à vida (Mt 24:38) e o desfecho não muda.
 *
 * Por beat: pregar é ato da obra (beats 3–7, intensidade cheia),
 * arrefece quando os animais vêm (8, atenção dividida) e vira
 * palavra curta de despedida na entrada (9). Fora dessa faixa —
 * prólogo, chamado, ano dentro, epílogo — o gesto não existe:
 * cue explícito com beat fora da faixa pesa zero. E cue sozinho,
 * sem beat 3–9 declarado, também não liga (rodada 22, mesma
 * guarda do modo livre: cue sem declaração é armadilha de
 * integração, não intenção; a cena passa cue e beat juntos).
 *
 * Núcleo puro, sem Three.js, zero alocação por frame: escalares
 * de pose consomem as peças que já existem (mãos/cabeça/tronco
 * do avatar; cajado plantado na mão direita). Nenhum draw call
 * novo. Padrão neutro exato: sem cue, peso 0 e pose zerada.
 * Andando ou trabalhando, o gesto se desfaz — quem prega está
 * parado diante de quem ouve; pausa congela (dt 0).
 */

/** Tom do vizinho diante da obra; espelho de NeighborStance (src/game). */
export type NeighborStance =
  | "curiosidade" | "indiferenca" | "escarnio"
  | "silencio" | "despedida_pesada"

/** Peças reaproveitadas; orçamento de Noé/vizinhos não muda. */
export const PREACHING_NEW_DRAW_CALLS = 0

/** Limites sóbrios do gesto: fora daqui vira orador de púlpito. */
export const PREACHING_BOUNDS = {
  headYaw: [-.55, .55],
  headPitch: [-.12, .18],
  torsoPitch: [0, .10],
  /** Mão que gesticula nunca passa do peito (unidades de h). */
  handY: [0, 1.30],
  handSpread: [0, .48],
} as const

/**
 * Intensidade do gesto por beat declarado. Obra cheia (4–6),
 * primeira madeira e estoque um fio menos (3/7: a obra ainda/
 * já fala junto), animais vêm (8) divide a atenção e a entrada
 * (9) é palavra curta. Fora de 3–9: zero — não há pregação no
 * prólogo, dentro da arca nem no epílogo.
 */
export function preachingBeatIntensity(
  beat: number | null | undefined,
): number {
  if (beat == null || !Number.isFinite(beat)) return 0
  switch (Math.round(beat)) {
    case 3: return .75
    case 4: case 5: case 6: return 1
    case 7: return .9
    case 8: return .55
    case 9: return .35
    default: return 0
  }
}

export interface PreachingInput {
  /**
   * Cena declara "Noé está pregando agora"; ausente/false = não.
   * Só vale com beat 3–9 declarado — cue sozinho não liga
   * (rodada 22).
   */
  cue?: boolean | null
  /**
   * Beat narrativo declarado: é a declaração do momento. Fora
   * de 3–9 — ou ausente — o gesto pesa zero, com ou sem cue.
   */
  beat?: number | null
}

/**
 * Pregação declarada: cue da cena E beat 3–9 declarado.
 * Cue sem beat não liga — mesma guarda do modo livre
 * (rodada 21/22).
 */
export function preachingDeclared(input: PreachingInput): boolean {
  return input.cue === true && preachingBeatIntensity(input.beat) > 0
}

/**
 * Peso-alvo do gesto: intensidade do beat declarado, só com
 * pregação declarada (cue + beat 3–9). Beat fora da faixa — ou
 * ausente — zera mesmo com cue: a cena não prega dentro da
 * arca nem por esquecimento de integração.
 */
export function preachingTargetWeight(input: PreachingInput): number {
  if (!preachingDeclared(input)) return 0
  return preachingBeatIntensity(input.beat)
}

export interface PreachingAnim {
  /** Peso suavizado do gesto, 0..1. */
  weight: number
  /** Relógio próprio das frases/pausas. */
  time: number
}

export function createPreachingAnim(): PreachingAnim {
  return { weight: 0, time: 0 }
}

/**
 * Avança o gesto. `moving` (andando/trabalhando) desfaz o peso;
 * dt 0 (pausa) congela inclusive o relógio das frases.
 */
export function stepPreaching(
  state: PreachingAnim, input: PreachingInput, dt: number,
  moving = false,
): PreachingAnim {
  if (dt <= 0) return state
  state.time += dt
  const target = moving ? 0 : preachingTargetWeight(input)
  state.weight = dampSnap(state.weight, target, 2.4, dt)
  return state
}

/**
 * Frase e pausa (período ~5,2 s): gesticula por ~3 s, silencia
 * por ~2 s com a mão descansando — quem adverte vizinhos não
 * fala sem parar nem vira cena de discurso. 0 = pausa, 1 = frase.
 */
export const phraseCycle = (time: number) => gestureCycle(time, 5.2, .10, .58, .70)

export interface PreachingPoseOut {
  weight: number
  /** 0 = pausa entre frases, 1 = gesticulando (leitura, não medidor). */
  phrase: number
  /** Olhar varrendo quem ouve (rad), já pelo peso. */
  headYaw: number
  /** Cabeça um fio erguida na frase, baixa na pausa (rad). */
  headPitch: number
  torsoPitch: number
  breathBob: number
  /** Alvos de pulso/cotovelo (unidades de h, origem no chão, +z frente). */
  leftHandX: number; leftHandY: number; leftHandZ: number
  rightHandX: number; rightHandY: number; rightHandZ: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  /** Dedos: esquerda aberta gesticulando, direita no cajado. */
  curlLeft: number
  curlRight: number
  /** Cajado plantado ao lado (segmento do mesh de sempre). */
  staffTipX: number; staffTipY: number; staffTipZ: number
  staffTopX: number; staffTopY: number; staffTopZ: number
}

export function createPreachingPoseOut(): PreachingPoseOut {
  return {
    weight: 0, phrase: 0, headYaw: 0, headPitch: 0, torsoPitch: 0,
    breathBob: 0,
    leftHandX: 0, leftHandY: 0, leftHandZ: 0,
    rightHandX: 0, rightHandY: 0, rightHandZ: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    curlLeft: 0, curlRight: 0,
    staffTipX: 0, staffTipY: 0, staffTipZ: 0,
    staffTopX: 0, staffTopY: 0, staffTopZ: 0,
  }
}


/**
 * Pose do gesto escrita em `out` (zero alocação), já multiplicada
 * pelo peso nos escalares; alvos de mão/cotovelo são absolutos e
 * o componente mistura (lerp) pelo peso. Peso 0 = neutro exato.
 * Direita segura o cajado plantado; esquerda gesticula aberta na
 * altura do peito e descansa na pausa — advertência de vizinho,
 * não sermão de palco.
 */
export function writePreachingPose(
  state: PreachingAnim, out: PreachingPoseOut,
): PreachingPoseOut {
  const w = clamp01(state.weight)
  const t = state.time
  out.weight = w
  if (w === 0) {
    out.phrase = 0; out.headYaw = 0; out.headPitch = 0
    out.torsoPitch = 0; out.breathBob = 0
    out.curlLeft = 0; out.curlRight = 0
    return out
  }
  const phrase = phraseCycle(t)
  out.phrase = phrase * w
  // Olhar varre devagar quem está diante; na pausa, assenta.
  out.headYaw = Math.sin(t * .42) * .48 * (.35 + .65 * phrase) * w
  out.headPitch = lerp(.10, -.04, phrase) * w
  out.torsoPitch = (.03 + .04 * phrase) * w
  out.breathBob = Math.sin(t * 1.1) * .003 * w
  // Esquerda: sobe aberta ao peito na frase, com gesto curto de
  // palma; descansa ao lado do corpo na pausa.
  const gesture = phrase * (.72 + .28 * Math.sin(t * 2.6))
  out.leftHandX = lerp(.30, .34, gesture)
  out.leftHandY = lerp(.78, 1.16, gesture)
  out.leftHandZ = lerp(.06, .34, gesture)
  out.leftElbowX = lerp(.34, .40, gesture)
  out.leftElbowY = lerp(1.02, .96, gesture)
  out.leftElbowZ = lerp(.02, .14, gesture)
  out.curlLeft = lerp(.30, .08, phrase) * w
  // Direita no cajado plantado, firme e baixa.
  out.rightHandX = -.33; out.rightHandY = .94; out.rightHandZ = .10
  out.rightElbowX = -.42; out.rightElbowY = 1.00; out.rightElbowZ = .04
  out.curlRight = .65 * w
  out.staffTipX = -.38; out.staffTipY = 0; out.staffTipZ = .16
  out.staffTopX = -.31; out.staffTopY = 1.56; out.staffTopZ = .06
  return out
}

/** Resposta corporal de quem ouve, por tom — tom, nunca conversão. */
export interface ListeningResponse {
  /** Quietude alvo 0..1: quanto a rotina para para ouvir. */
  stillness: number
  /** Olhar sustentado no Noé 0..1. */
  gaze: number
  /** Cabeça baixa extra (rad). */
  headBow: number
  /** Amplitude do meneio de cabeça (rad); escárnio meneia e volta. */
  headShake: number
  /** 0..1: quanto o corpo NÃO vira para o Noé (segue o ofício). */
  turnAway: number
}

/**
 * Escuta por tom do núcleo (neighborStance) e beat. Curiosidade
 * para e olha; indiferença ouve de meio corpo e segue a vida;
 * escárnio para um instante, meneia e se volta ao ofício — sem
 * caricatura de vilão; silêncio é o mais quieto, cabeça baixa.
 * Despedida pesada só existe no beat 9; antes dele lê como
 * silêncio. Nenhum número aqui conta convertidos: é postura.
 */
export function listeningResponse(
  stance: NeighborStance | null | undefined,
  beat?: number | null,
): ListeningResponse {
  switch (stance) {
    case "curiosidade":
      return { stillness: .92, gaze: 1, headBow: .02, headShake: 0, turnAway: 0 }
    case "indiferenca":
      return { stillness: .38, gaze: .45, headBow: 0, headShake: 0, turnAway: .65 }
    case "escarnio":
      return { stillness: .30, gaze: .55, headBow: -.03, headShake: .14, turnAway: .8 }
    case "silencio":
      return { stillness: 1, gaze: .9, headBow: .16, headShake: 0, turnAway: .1 }
    case "despedida_pesada":
      return beat != null && Math.round(beat) === 9
        ? { stillness: 1, gaze: 1, headBow: .24, headShake: 0, turnAway: 0 }
        : { stillness: 1, gaze: .9, headBow: .16, headShake: 0, turnAway: .1 }
    default:
      // Sem tom declarado: escuta plena de sempre (rodada 8).
      return { stillness: 1, gaze: 1, headBow: .04, headShake: 0, turnAway: 0 }
  }
}
