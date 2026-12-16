import { useLayoutEffect, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Object3D, Quaternion, Vector3 } from "three"
import type { HumanDesign } from "../humans/types"
import type { HelperOrder, HelperPhase } from "../game/state"
import {
  ackNod, createSocialState, stepSocial,
  type FarewellTone, type SocialCue, type SocialInput,
} from "./player-social"
import {
  footCycle, gaitBlend, gaitPhase, solveLegInto, stepMover, strideLength,
  type FootCycle, type LegSolutionOut, type MoverState,
} from "./player-movement"
import {
  createFamilyToolPose, familyToolPose, resolveFamilyTool,
  FAMILY_TOOL_COLORS, type FamilyToolKind,
} from "./player-family-tools"
import { FAMILY_WARDROBE } from "./player-wardrobe"
import {
  FAMILY_BUILDS, createPostureOut, designWithBuild, writePosture,
  type BuildProfile,
} from "./player-build"
import {
  createRestAnim, createRestPoseOut, stepRest, writeRestPose,
  type InsideRound, type RestCue, type RestPosture, type RestState,
} from "./player-rest"
import {
  createFaceFeaturePose, createFingerPose, expressionForBeat,
  faceFeatureColor, writeFaceFeature, writeFinger,
  FACE_SLOTS, FINGER_COUNT, PALM_LENGTH, PALM_RADIUS,
} from "./player-face"
import {
  createDomesticAnim, createDomesticPoseOut, stepDomestic,
  writeDomesticPose, DOMESTIC_COLORS,
  type DomesticCue, type DomesticInput,
} from "./player-domestic"
import {
  createEmbarkAnim, createEmbarkPoseOut, stepEmbark,
  writeEmbarkPose, type EmbarkAnimalKind, type EmbarkInput,
  type EmbarkRole,
} from "./player-embark"
import {
  createExitAnim, createExitPoseOut, exitTargetWeight, stepExit,
  writeExitPose, EXIT_COLORS, type ExitInput, type ExitRole,
} from "./player-exit"
import {
  createFreeAnim, createFreePoseOut, freeTargetWeight, stepFree,
  writeFreePose, FREE_COLORS, type FreeInput, type FreeRole,
} from "./player-free"
import {
  createCalloutAnim, createCalloutPoseOut, stepCallout,
  writeAvatarCalloutInput, writeCalloutPose,
  type AvatarCalloutCue, type CalloutInput, type CalloutKind,
} from "./player-callout"
import {
  createLyreAnim, createLyreListenAnim, createLyreListenPoseOut,
  createLyrePoseOut, lyreListenTargetWeight, lyrePhrase,
  lyreTargetWeight, stepLyre, stepLyreListen, writeLyreListenPose,
  writeLyrePose, LYRE_COLORS, type LyreCue, type LyreInput,
  type LyreListenCue, type LyreListenInput, type LyreListenStyle,
} from "./player-lyre"

/**
 * Avatares dos 7 ajudantes da família (rodada 4, frente 2).
 *
 * Base bíblica (docs/BASE-BIBLICA.md §1.1, §2.5, §4.3): são 8 pessoas —
 * Noé (jogador), esposa, Sem, Cam, Jafé e as três noras (Gn 6:18; 7:13).
 * As quatro mulheres não têm nome em Gênesis (camada T): o nome exibido é
 * o título relacional, igual ao elenco de src/game/state.ts. Os nomes de
 * Jubileus vão só como metadado etiquetado (camada R) para um futuro
 * códice — nunca como nome bíblico na interface.
 *
 * Sem lógica de gameplay: a cena futura passa fase/posição de cada
 * ajudante (compatível com HelperState de src/game/helpers.ts) e este
 * componente só anima. Não integra na ArcaScene (arquivo da frente 1).
 *
 * Rodada 7: ajudante com `mover` anda de verdade — o componente avança
 * o mover no useFrame (pausa respeitada: não avança e congela a
 * passada), lê posição/yaw/velocidade ao vivo e deriva a fase da
 * passada da distância percorrida (pé plantado sem patinar). Sem
 * mover, vale o comportamento anterior (posição estática por prop,
 * transporte andando no lugar). Não avance o mesmo mover também pelo
 * hook useWaypointMovers: passo dobrado.
 *
 * Orçamento: peças instanciadas por tipo entre os 7 — 13 InstancedMesh
 * no total (13 draw calls na passagem principal, independente de quantos
 * ajudantes estejam visíveis), contra ~20 meshes × 7 = ~140 se cada
 * avatar fosse montado como o do Noé. Zero alocação por frame.
 *
 * Rodada 8: interação social leve por props (player-social.ts) — olha
 * para o Noé quando ele se aproxima, aceno curto de mão+cabeça ao
 * receber ordem nova (confirmação por gesto, docs/VOZES.md §1.8),
 * pausa de escuta durante a pregação e despedida pesada no beat 9
 * (cabeça baixa, mão erguida contida). Sem fala gerada, orçamento
 * inalterado: só escalares sobre as mesmas peças instanciadas.
 *
 * Rodada 11: ferramentas por fase/ordem (player-family-tools.ts) —
 * machado ao coletar madeira, martelo ao trabalhar, feixe/pote ao
 * transportar e entregar, pote ao coletar betume, cesto na ronda de
 * alimentar (override `tool`). Tudo nas mesmas duas peças
 * instanciadas (`bundle` + `tool`): nenhum draw call novo.
 *
 * Rodada 13: figurino por pessoa (player-wardrobe.ts, OFICIOS §10) —
 * faixa/manto/xale, barra da túnica, lenço de trabalho das mulheres
 * (cabelo coberto, rosto livre; sem véu integral anacrônico), faixa/
 * pano dos filhos, punhos e sandália de tiras. Instâncias extras dos
 * mesmos InstancedMesh (torso/skirt/hair/foot/lowerArm): continua
 * 13 draw calls.
 *
 * Rodada 14: rostos e mãos de perto (player-face.ts) — olhos,
 * sobrancelhas, nariz e boca em instâncias extras do `beard`;
 * palma + dedos em instâncias extras do `lowerArm` (a mão nem
 * existia). Expressão só por sobrancelha/boca e só com `beat`
 * declarado (NARRATIVA §3); sem beat, neutro. Continua 13 draw
 * calls.
 *
 * Rodada 16: cansaço e descanso (player-rest.ts) — descanso nomeado
 * do núcleo + ronda do ano dentro viram ombro/passo/cabeça e sentar
 * na vigília (vigia atento de mãos nos joelhos, demais descansando
 * de cabeça baixa). Sem props, neutro exato. Continua 13 draw calls.
 *
 * Rodada 17: refeição e oração doméstica (player-domestic.ts) —
 * refeição sentada nas rondas de meio-dia/entardecer (ocioso) ou
 * por cue explícito, tigela de barro no `bundle` e pão no `tool`;
 * oração quieta de mãos juntas baixas nos beats 10/17/18 ou por
 * cue. Cena, não medidor: nenhum número de fé. Continua 13 draw
 * calls.
 *
 * Rodada 19: entrada dos animais acompanhada (player-embark.ts) —
 * guiar/abrir caminho/acalmar na lateral da fila nos beats 8/9 ou
 * por papel explícito, palmas abertas e baixas, ferramenta fora
 * da mão, passo lateral ao abrir caminho e recuo se o grupo
 * chega perto demais. Sem tocar, sem corda, sem captura: os
 * animais vêm (Gn 6:20; 7:8–9). Continua 13 draw calls.
 *
 * Rodada 20: saída e altar acompanhados (player-exit.ts) —
 * despedida contida, dar distância e observar na saída (beat 16);
 * trazer pedra, arrumar lenha e reverência quieta no altar
 * (beat 17), pedra/lenha no `bundle` de sempre. Sem espetáculo,
 * sem tocar nos animais, ferramenta fora da mão. Continua 13
 * draw calls.
 *
 * Rodada 21: família no modo livre (player-free.ts) — plantar,
 * cuidar do curral e visitar a arca como marco/memória no beat
 * 19 ou com `freeMode` declarado, sem objetivo inventado,
 * sementes/feno no `bundle` de sempre. Papel sem declaração
 * não liga. Continua 13 draw calls.
 *
 * Rodada 22: guarda papel/cue sem beat fechada também em
 * embarque (8/9), saída/altar (16/17), pregação/escuta (3–9) e
 * despedida social (9), como no modo livre: papel/cue sozinho
 * não liga, a cena passa beat e papel/cue juntos. Continua 13
 * draw calls.
 *
 * Rodada 23: chamadas curtas como gesto visual (player-callout.ts)
 * — boca em sílabas e mão aberta breve na borda do cue com beat
 * declarado, sem dublagem, som ou frase afirmados. Continua 13
 * draw calls.
 *
 * Rodada 24: lira diegética visível dentro da arca
 * (player-lyre.ts) — uma pessoa sentada em refeição/espera
 * segura a lira nas peças `bundle`+`tool` de sempre e dedilha
 * fragmentos curtos com silêncio longo, só com cue e contexto
 * de dentro declarados (beat 10–15 ou ronda). Nenhum som é
 * afirmado aqui. Continua 13 draw calls.
 *
 * Rodada 25: família ouvindo a lira (player-lyre.ts) — quem não
 * toca senta e ouve o fragmento e o silêncio, cada um no seu
 * jeito (quieto/balanço/mãos juntas/olhar baixo) e com atraso
 * próprio de reação à frase do tocador, sem coro sincronizado
 * e sem cantar junto. Cue "ouvir" só com contexto de dentro
 * declarado; quem toca não ouve a si mesmo. Escuta social
 * ganha seed por pessoa (variação da pregação, player-social).
 * Continua 13 draw calls.
 *
 * Rodada 27: `calloutCue` atômico ({cue, beat, id}) p/ a cena
 * passar chamada+beat juntos, por ajudante ou p/ todos; vence
 * o legado `callout`+`beat`. Continua 13 draw calls.
 *
 * Rodada 28: `embarkAnimalKind="ave-pequena"` reforça o sinal
 * diagnóstico da família ao lado de aves pequenas próprias —
 * olhar/mãos mais baixos, gesto compacto e lento, distância
 * maior — só dentro do embarque declarado (beat 8/9). Sem a
 * declaração, pose de sempre. Continua 13 draw calls.
 */

export type { AvatarCalloutCue, EmbarkAnimalKind }

export interface FamilyHelperVisual {
  /** Id do elenco de src/game/state.ts: esposa|sem|cam|jafe|mulher-*. */
  id: string
  /** Fase da tarefa (HelperPhase do núcleo de gameplay). */
  phase: HelperPhase
  /** Recurso em mãos/coletando, p/ escolher feixe, pote ou ferramenta. */
  resource?: "madeira" | "betume" | null
  /** Posição no mundo [x, y, z]; padrão: fila de espera perto da rampa. */
  position?: readonly [number, number, number]
  /** Yaw do corpo (rad). */
  yaw?: number
  /**
   * Velocidade real de deslocamento (m/s) quando a cena move o ajudante;
   * a fase da passada avança por ela (pé não patina). Sem ela, fases de
   * transporte andam no lugar a 1,35 m/s. Ignorada se houver `mover`.
   */
  speed?: number
  /**
   * Deslocamento por waypoints (player-movement.ts): quando presente,
   * posição/yaw/velocidade vêm do mover a cada frame e o componente o
   * avança (respeitando `paused`). A fase da tarefa continua vindo de
   * `phase` — a cena mantém as duas coerentes (transportando enquanto
   * anda com carga, trabalhando/ocioso no dwell do destino).
   */
  mover?: MoverState
  /**
   * Ordem atual do núcleo (HelperOrder). Trocar dispara o aceno curto
   * de confirmação; repetir a mesma não. Sem ela, sem aceno.
   */
  order?: HelperOrder
  /** Momento social deste ajudante; padrão: o do componente. */
  socialCue?: SocialCue
  /**
   * Ferramenta forçada pela cena (ex.: "cesto" na ronda de alimentar
   * do ano dentro, que não é fase do núcleo de obra). Padrão "auto":
   * deriva de fase/recurso/ordem.
   */
  tool?: FamilyToolKind | "auto"
  /** Descanso nomeado do núcleo (ano dentro); padrão descansado. */
  rest?: RestState | null
  /** Esta pessoa está de vigia na ronda da vigília (rodízio). */
  vigil?: boolean
  /** Postura de descanso forçada pela cena; vence a derivação. */
  restPose?: RestPosture | null
  /**
   * Momento doméstico deste ajudante (refeição/oração); padrão: o do
   * componente, ou derivado de ronda/beat. "nenhum" desliga.
   */
  domestic?: DomesticCue | null
  /**
   * Papel no acompanhamento da entrada dos animais; padrão: o do
   * componente, ou rodízio derivado dos beats 8/9 (ocioso).
   * "nenhum" desliga, "auto" pede o rodízio. Só vale com beat
   * 8/9 declarado no componente — papel sozinho não liga.
   */
  embark?: EmbarkRole | "auto" | null
  /** Posição do grupo que está entrando (olhar/recuo); padrão: a do componente. */
  animalPosition?: readonly [number, number, number] | null
  /**
   * Grupo que entra p/ este ajudante; "ave-pequena" baixa e
   * compacta o sinal corporal. Só modula embarque beat 8/9.
   * Padrão: o do componente.
   */
  embarkAnimalKind?: EmbarkAnimalKind | null
  /**
   * Papel na saída/altar; padrão: o do componente, ou rodízio
   * derivado dos beats 16/17 (ocioso). "nenhum" desliga. Só
   * vale com beat 16/17 declarado no componente — papel
   * sozinho não liga.
   */
  exit?: ExitRole | "auto" | null
  /** Posição do altar (olhar no beat 17); padrão: a do componente. */
  altarPosition?: readonly [number, number, number] | null
  /**
   * Papel na rotina do modo livre; padrão: o do componente, ou
   * rodízio no beat 19/`freeMode` (ocioso). "nenhum" desliga.
   */
  free?: FreeRole | "auto" | null
  /** Foco da rotina (canteiro/rebanho/casco); padrão: a do componente. */
  freePosition?: readonly [number, number, number] | null
  /**
   * Chamada curta deste ajudante (rodada 23): gesto visual de
   * boca/mão, sem dublagem afirmada. Só vale com beat declarado
   * na faixa — cue sozinho não liga. Padrão: a do componente.
   */
  callout?: CalloutKind | null
  /**
   * Cue atômico deste ajudante (rodada 27): cue+beat+id juntos;
   * vence `callout` legado. Padrão: o do componente.
   */
  calloutCue?: AvatarCalloutCue | null
  /**
   * Lira deste ajudante (rodada 24): "tocar" só vale com
   * contexto de dentro declarado no componente (beat 10–15 ou
   * ronda de refeição/espera) e mãos livres. Sem derivação:
   * uma pessoa só toca, escolhida pela cena. Padrão: a do
   * componente. Nenhum som afirmado.
   */
  lyre?: LyreCue | null
  /**
   * Escuta da lira deste ajudante (rodada 25): "ouvir" só vale
   * com contexto de dentro declarado no componente (beat 10–15
   * ou ronda) e mãos livres; quem toca não ouve a si mesmo.
   * Padrão: a do componente. Nenhum som afirmado.
   */
  lyreListen?: LyreListenCue | null
  /** Jeito de ouvir forçado; padrão deriva da pessoa. */
  lyreListenStyle?: LyreListenStyle | "auto" | null
}

interface Appearance {
  /** Nome exibido: título relacional (camada T) ou nome dado no texto. */
  displayName: string
  /** Nome de tradição (camada R, Jubileus) — só p/ códice etiquetado. */
  traditionName?: string
  design: HumanDesign
  /** Idade/porte (rodada 15, player-build.ts; camada I). */
  build: BuildProfile
  /** Barba: comprimento 0..1 (0 = sem barba) e cor própria. */
  beard: number
  beardColor: string
  /** Lenço de cabeça das mulheres (cor); null = cabelo descoberto. */
  scarf: string | null
  /** Saia da túnica: mulheres mais longa, por sobriedade de época (I). */
  skirtLength: number
}

const base = {
  skin: "#b98262", trousers: "#5a4a38", accent: "#4a3826",
  height: 1, shoulderWidth: .40, hipWidth: .29, torsoLength: .60,
  upperArm: .35, lowerArm: .32, upperLeg: .46, lowerLeg: .46,
  stride: .60, cadence: 1.0, headScale: 1.0,
} satisfies Partial<HumanDesign>

/**
 * Variações sóbrias de idade/porte/roupa/cabelo (camada I: o texto não
 * descreve aparência de ninguém). Esposa idosa como Noé; filhos adultos
 * de barba escura; noras mais jovens, de lenço. Nada de caricatura nem
 * de traço étnico inventado — mesma base de pele/roupa de trabalho.
 */
export const FAMILY_APPEARANCES: Record<string, Appearance> = {
  esposa: {
    displayName: "Esposa de Noé", traditionName: "Emzara (Jubileus 4:33)",
    design: designWithBuild({ ...base, id: "esposa", label: "Esposa de Noé", hair: "#c9c2b4",
      tunic: "#6e5a44" } as HumanDesign, FAMILY_BUILDS["esposa"]),
    build: FAMILY_BUILDS["esposa"],
    beard: 0, beardColor: "#c9c2b4", scarf: "#8a7a5f", skirtLength: .68,
  },
  sem: {
    displayName: "Sem",
    design: designWithBuild({ ...base, id: "sem", label: "Sem", hair: "#3a2c20",
      tunic: "#71563c" } as HumanDesign, FAMILY_BUILDS["sem"]),
    build: FAMILY_BUILDS["sem"],
    beard: .55, beardColor: "#3a2c20", scarf: null, skirtLength: .50,
  },
  cam: {
    displayName: "Cam",
    design: designWithBuild({ ...base, id: "cam", label: "Cam", hair: "#2e2118", skin: "#a9764f",
      tunic: "#5f5142" } as HumanDesign, FAMILY_BUILDS["cam"]),
    build: FAMILY_BUILDS["cam"],
    beard: .4, beardColor: "#2e2118", scarf: null, skirtLength: .50,
  },
  jafe: {
    displayName: "Jafé",
    design: designWithBuild({ ...base, id: "jafe", label: "Jafé", hair: "#4a3524",
      tunic: "#7d6a4a" } as HumanDesign, FAMILY_BUILDS["jafe"]),
    build: FAMILY_BUILDS["jafe"],
    beard: .3, beardColor: "#4a3524", scarf: null, skirtLength: .50,
  },
  "mulher-sem": {
    displayName: "Mulher de Sem", traditionName: "Sedeqetelebab (Jubileus)",
    design: designWithBuild({ ...base, id: "mulher-sem", label: "Mulher de Sem", hair: "#33261b",
      tunic: "#77603f" } as HumanDesign, FAMILY_BUILDS["mulher-sem"]),
    build: FAMILY_BUILDS["mulher-sem"],
    beard: 0, beardColor: "#33261b", scarf: "#96754e", skirtLength: .66,
  },
  "mulher-cam": {
    displayName: "Mulher de Cam", traditionName: "Naeltamauk (Jubileus)",
    design: designWithBuild({ ...base, id: "mulher-cam", label: "Mulher de Cam", hair: "#241a12", skin: "#a9764f",
      tunic: "#655743" } as HumanDesign, FAMILY_BUILDS["mulher-cam"]),
    build: FAMILY_BUILDS["mulher-cam"],
    beard: 0, beardColor: "#241a12", scarf: "#7c6a52", skirtLength: .66,
  },
  "mulher-jafe": {
    displayName: "Mulher de Jafé", traditionName: "Adataneses (Jubileus)",
    design: designWithBuild({ ...base, id: "mulher-jafe", label: "Mulher de Jafé", hair: "#40301f",
      tunic: "#80684a" } as HumanDesign, FAMILY_BUILDS["mulher-jafe"]),
    build: FAMILY_BUILDS["mulher-jafe"],
    beard: 0, beardColor: "#40301f", scarf: "#a0835c", skirtLength: .66,
  },
}

export const FAMILY_HELPER_IDS = Object.keys(FAMILY_APPEARANCES)

const UP = new Vector3(0, 1, 0)
/** Fila de espera perto da rampa, sem posição declarada. */
const DEFAULT_ORIGINS: readonly (readonly [number, number, number])[] =
  Array.from({ length: 7 }, (_, i) => [-48 + i * 1.6, 5, 24] as const)

/** Peças instanciadas: nome -> contagem de instâncias por ajudante. */
const PARTS = [
  "shadow", "torso", "skirt", "head", "hair", "beard",
  "upperLeg", "lowerLeg", "foot", "upperArm", "lowerArm",
  "bundle", "tool",
] as const
type Part = (typeof PARTS)[number]
const PER_HELPER: Record<Part, number> = {
  // Extras de figurino (rodada 13): torso+faixa/manto, skirt+barra,
  // hair+cobertura, foot sola+tira por pé, lowerArm antebraço+punho.
  // Rodada 14: beard+6 feições do rosto; lowerArm+12 palma/dedos.
  shadow: 1, torso: 2, skirt: 2, head: 1, hair: 2, beard: 7,
  upperLeg: 2, lowerLeg: 2, foot: 4, upperArm: 2, lowerArm: 16,
  bundle: 1, tool: 1,
}

/** Draw calls da família inteira (passagem principal): 1 por peça. */
export const FAMILY_DRAW_CALLS = PARTS.length

export function FamilyAvatars({
  helpers, paused = false, getPlayerPosition,
  socialCue = "normal", farewellTone, beat, round, domestic,
  embark, embarkAnimalKind, getAnimalPosition, exit, getAltarPosition,
  free, freeMode, getFreePosition, callout, calloutCue, lyre,
  lyreListen, getLyrePosition,
}: {
  helpers: readonly FamilyHelperVisual[]
  paused?: boolean
  /** Ronda do ano dentro (vigília senta); ausente = fora dele. */
  round?: InsideRound | null
  /** Momento doméstico de todos; ausente deriva de ronda/beat. */
  domestic?: DomesticCue | null
  /** Papel de todos na entrada; ausente deriva do beat 8/9. Sem beat, não liga. */
  embark?: EmbarkRole | "auto" | null
  /** Grupo que está entrando, lido por frame (olhar/recuo). */
  getAnimalPosition?: () => readonly [number, number, number] | null
  /** "ave-pequena" reforça sinal baixo/compacto; sem beat 8/9, não liga. */
  embarkAnimalKind?: EmbarkAnimalKind | null
  /** Papel de todos na saída/altar; ausente deriva do beat 16/17. Sem beat, não liga. */
  exit?: ExitRole | "auto" | null
  /** Altar, lido por frame (olhar no beat 17). */
  getAltarPosition?: () => readonly [number, number, number] | null
  /** Papel de todos no modo livre; ausente deriva de beat 19/freeMode. */
  free?: FreeRole | "auto" | null
  /** Cena declara pós-história sem passar beat 19. */
  freeMode?: boolean | null
  /** Foco da rotina do modo livre, lido por frame (olhar/recuo). */
  getFreePosition?: () => readonly [number, number, number] | null
  /** Chamada curta de todos (legado); sem beat na faixa, não liga. */
  callout?: CalloutKind | null
  /** Cue atômico de todos (rodada 27): cue+beat+id; vence o legado. */
  calloutCue?: AvatarCalloutCue | null
  /** Lira de todos; sem contexto de dentro declarado, não liga. */
  lyre?: LyreCue | null
  /** Escuta da lira de todos; sem contexto de dentro, não liga. */
  lyreListen?: LyreListenCue | null
  /** Tocador da lira, lido por frame (olhar/distância da escuta). */
  getLyrePosition?: () => readonly [number, number, number] | null
  /** Beat narrativo declarado (1–19): expressão mínima; sem ele, neutro. */
  beat?: number | null
  /** Posição do Noé lida por frame, sem re-render (olhar social). */
  getPlayerPosition?: () => readonly [number, number, number] | null
  /** Momento social de todos: escuta da pregação, despedida do beat 9. */
  socialCue?: SocialCue
  farewellTone?: FarewellTone
}) {
  const meshes = useRef<Partial<Record<Part, InstancedMesh>>>({})
  const anim = useRef(helpers.map((_, i) => ({
    phase: i * .37 % 1, offset: i * .37 % 1, taskTime: i * 1.7, blend: 0,
    social: createSocialState(),
    toolKind: null as string | null,
    restAnim: createRestAnim(),
    domesticAnim: createDomesticAnim(i + 1),
    embarkAnim: createEmbarkAnim(i + 1),
    exitAnim: createExitAnim(i + 1),
    freeAnim: createFreeAnim(i + 1),
    calloutAnim: createCalloutAnim(i + 1),
    lyreAnim: createLyreAnim(i + 1),
    lyreListenAnim: createLyreListenAnim(i + 1),
  })))
  const scratch = useRef({
    dummy: new Object3D(),
    a: new Vector3(), b: new Vector3(),
    dir: new Vector3(), mid: new Vector3(),
    p: Array.from({ length: 10 }, () => new Vector3()),
    socialInput: {
      distanceToPlayer: null, orderToken: null, cue: "normal",
    } as SocialInput,
    color: new Color(),
    foot: { z: 0, y: 0, planted: true } as FootCycle,
    leg: { kneeY: 0, kneeZ: 0, footY: 0, footZ: 0 } as LegSolutionOut,
    toolPose: createFamilyToolPose(),
    posture: createPostureOut(),
    restPose: createRestPoseOut(),
    restCue: {} as RestCue,
    domesticPose: createDomesticPoseOut(),
    domesticInput: {} as DomesticInput,
    embarkPose: createEmbarkPoseOut(),
    embarkInput: {} as EmbarkInput,
    exitPose: createExitPoseOut(),
    exitInput: {} as ExitInput,
    freePose: createFreePoseOut(),
    freeInput: {} as FreeInput,
    calloutPose: createCalloutPoseOut(),
    calloutInput: {} as CalloutInput,
    lyrePose: createLyrePoseOut(),
    lyreInput: {} as LyreInput,
    lyreListenPose: createLyreListenPoseOut(),
    lyreListenInput: {} as LyreListenInput,
    expr: { browRaise: 0, browAngle: 0, mouthCurve: 0, mouthOpen: 0 },
    originArr: [0, 0, 0] as [number, number, number],
    facePose: createFaceFeaturePose(),
    fingerPose: createFingerPose(),
    handDir: new Vector3(), handRight: new Vector3(),
    handNormal: new Vector3(),
    handBase: new Vector3(), handTip: new Vector3(),
  })

  // Escritores de instância definidos fora do useFrame (criados por
  // render, não por frame): o loop de animação não aloca nada.
  const setPart = (
    part: Part, index: number,
    pos: Vector3, scale: Vector3,
    quat?: Quaternion, rotX = 0, rotZ = 0, rotY = 0,
  ) => {
    const mesh = meshes.current[part]
    if (!mesh) return
    const dummy = scratch.current.dummy
    dummy.position.copy(pos)
    dummy.scale.copy(scale)
    if (quat) dummy.quaternion.copy(quat)
    else { dummy.rotation.order = 'YXZ'; dummy.rotation.set(rotX, rotY, rotZ) }
    dummy.updateMatrix()
    mesh.setMatrixAt(index, dummy.matrix)
  }
  const segment = (
    part: Part, index: number,
    a: Vector3, b: Vector3, radius: number,
  ) => {
    const s = scratch.current
    s.dir.copy(b).sub(a)
    const length = Math.max(.001, s.dir.length())
    s.mid.copy(a).add(b).multiplyScalar(.5)
    s.dummy.quaternion.setFromUnitVectors(UP, s.dir.normalize())
    setPart(part, index, s.mid, s.a.set(radius, length, radius), s.dummy.quaternion)
  }
  // Ponto local (x direita, y cima, z frente) -> mundo.
  const put = (
    out: Vector3, origin: readonly [number, number, number],
    cos: number, sin: number, x: number, y: number, z: number,
  ) => out.set(origin[0] + x * cos + z * sin, origin[1] + y, origin[2] - x * sin + z * cos)

  // Cores por instância (pele/roupa/cabelo de cada pessoa), uma vez.
  useLayoutEffect(() => {
    const s = scratch.current
    helpers.forEach((helper, i) => {
      const app = FAMILY_APPEARANCES[helper.id]
      if (!app) return
      const d = app.design
      const paint = (part: Part, slot: number, hex: string) => {
        const mesh = meshes.current[part]
        if (mesh) mesh.setColorAt(i * PER_HELPER[part] + slot, s.color.set(hex))
      }
      const w = FAMILY_WARDROBE[helper.id]
      paint("torso", 0, d.tunic); paint("skirt", 0, d.tunic)
      paint("torso", 1, w.layerColor); paint("skirt", 1, w.hemColor)
      paint("head", 0, d.skin)
      paint("hair", 0, app.scarf ?? d.hair)
      paint("hair", 1, w.headCoverColor)
      paint("beard", 0, app.beardColor)
      // Feições do rosto (rodada 14) nos slots extras do beard.
      FACE_SLOTS.forEach((slot, k) =>
        paint("beard", k + 1, faceFeatureColor(slot, d.skin, app.beardColor)))
      for (let side = 0; side < 2; side++) {
        paint("upperLeg", side, d.trousers)
        paint("lowerLeg", side, d.skin)
        paint("foot", side, w.sandalColor)
        paint("foot", side + 2, w.strapColor)
        paint("upperArm", side, d.tunic)
        paint("lowerArm", side, d.skin)
        paint("lowerArm", side + 2, w.cuffColor)
        // Palma + dedos (rodada 14) na pele, slots 4+side*6..+5.
        for (let k = 0; k < 6; k++)
          paint("lowerArm", 4 + side * 6 + k, d.skin)
      }
      // bundle/tool: cor por ferramenta, aplicada no frame quando o
      // prop muda (player-family-tools.ts), não aqui.
    })
    for (const part of PARTS) {
      const mesh = meshes.current[part]
      if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }, [helpers])

  useFrame((_, delta) => {
    const dt = paused ? 0 : Math.min(delta, .05)
    const s = scratch.current
    const dummy = s.dummy
    const player = getPlayerPosition?.() ?? null
    // Tocador da lira (rodada 25): a frase dele alimenta a reação
    // dos ouvintes; posição declarada regula olhar e distância.
    const lyrePlayerIndex = helpers.findIndex(
      helper => (helper.lyre ?? lyre) === "tocar")
    const lyrePhraseNow = lyrePlayerIndex >= 0
      && anim.current[lyrePlayerIndex]
      ? lyrePhrase(anim.current[lyrePlayerIndex].lyreAnim.time) : null
    const lyrePos = getLyrePosition?.() ?? null

    for (let i = 0; i < helpers.length; i++) {
      const helper = helpers[i]
      const app = FAMILY_APPEARANCES[helper.id]
      const state = anim.current[i]
        ?? (anim.current[i] = {
          phase: 0, offset: 0, taskTime: 0, blend: 0,
          social: createSocialState(), toolKind: null,
          restAnim: createRestAnim(),
          domesticAnim: createDomesticAnim(i + 1),
          embarkAnim: createEmbarkAnim(i + 1),
    exitAnim: createExitAnim(i + 1),
          freeAnim: createFreeAnim(i + 1),
    calloutAnim: createCalloutAnim(i + 1),
          lyreAnim: createLyreAnim(i + 1),
          lyreListenAnim: createLyreListenAnim(i + 1),
        })
      if (!app) continue
      const d = app.design
      const h = d.height
      const mover = helper.mover
      // Mover presente: este componente o avança (pausa = não avança,
      // corpo e passada congelam juntos) e lê o estado ao vivo.
      if (mover && dt > 0) stepMover(mover, dt)
      let origin: readonly [number, number, number] = mover ? mover.position
        : helper.position ?? DEFAULT_ORIGINS[i % DEFAULT_ORIGINS.length]
      const yaw = mover ? mover.yaw : helper.yaw ?? Math.PI
      const walking = helper.phase === "transportando" || helper.phase === "entregando"
      const speed = paused ? 0
        : mover ? mover.speed
        : helper.speed ?? (walking ? 1.35 : 0)
      // Entrada dos animais (rodada 19): papel explícito vence;
      // senão rodízio nos beats 8/9 para quem está ocioso. Andando,
      // o gesto se desfaz. Distância ao grupo regula faixa/recuo.
      const animal = helper.animalPosition ?? getAnimalPosition?.() ?? null
      s.embarkInput.role = helper.embark ?? embark
      s.embarkInput.beat = beat
      s.embarkInput.index = i
      s.embarkInput.idle = helper.phase === "ocioso"
      s.embarkInput.animalDistance = animal
        ? Math.hypot(animal[0] - origin[0], animal[2] - origin[2]) : null
      s.embarkInput.animalKind =
        helper.embarkAnimalKind ?? embarkAnimalKind
      stepEmbark(state.embarkAnim, s.embarkInput, dt, speed > .25)
      const emb = writeEmbarkPose(
        state.embarkAnim, s.embarkPose, i % 2 === 0 ? 1 : -1)
      // Saída/altar (rodada 20): papel explícito vence; senão
      // rodízio nos beats 16/17 para quem está ocioso. Foco é o
      // grupo que sai (16) ou o altar (17): olhar, faixa e recuo.
      const altar = helper.altarPosition ?? getAltarPosition?.() ?? null
      const exitFocus = beat != null && Math.round(beat) === 17
        ? altar : animal
      s.exitInput.role = helper.exit ?? exit
      s.exitInput.beat = beat
      s.exitInput.index = i
      s.exitInput.idle = helper.phase === "ocioso"
      s.exitInput.focusDistance = exitFocus
        ? Math.hypot(exitFocus[0] - origin[0], exitFocus[2] - origin[2])
        : null
      stepExit(state.exitAnim, s.exitInput, dt, speed > .25)
      const ext = writeExitPose(
        state.exitAnim, s.exitPose, i % 2 === 0 ? 1 : -1)
      // Modo livre (rodada 21): papel explícito vence, mas só com
      // beat 19 ou freeMode declarado; senão rodízio do ocioso.
      // Sem objetivo: rotina de presença, andando desfaz.
      const freeFocus = helper.freePosition ?? getFreePosition?.() ?? null
      s.freeInput.role = helper.free ?? free
      s.freeInput.beat = beat
      s.freeInput.freeMode = freeMode
      s.freeInput.index = i
      s.freeInput.idle = helper.phase === "ocioso"
      s.freeInput.focusDistance = freeFocus
        ? Math.hypot(freeFocus[0] - origin[0], freeFocus[2] - origin[2])
        : null
      stepFree(state.freeAnim, s.freeInput, dt, speed > .25)
      const fre = writeFreePose(
        state.freeAnim, s.freePose, i % 2 === 0 ? 1 : -1)
      const stepAside = emb.stepAside + ext.stepAside + fre.stepAside
      const stepBack = emb.stepBack + ext.stepBack + fre.stepBack
      if (stepAside !== 0 || stepBack !== 0) {
        // Abrir caminho/dar distância/recuar: o corpo sai da frente
        // (lateral pelo lado da pessoa, recuo contra a frente).
        const lat = stepAside * h, back = -stepBack * h
        s.originArr[0] = origin[0] + lat * Math.cos(yaw) + back * Math.sin(yaw)
        s.originArr[1] = origin[1]
        s.originArr[2] = origin[2] - lat * Math.sin(yaw) + back * Math.cos(yaw)
        origin = s.originArr
      }

      // Social: olhar p/ o Noé perto, aceno em ordem nova, quietude
      // de escuta/despedida. Entrada reutilizada: zero alocação.
      const cue = helper.socialCue ?? socialCue
      const social = state.social
      s.socialInput.distanceToPlayer = player
        ? Math.hypot(player[0] - origin[0], player[2] - origin[2]) : null
      s.socialInput.orderToken = helper.order ?? null
      s.socialInput.cue = cue
      s.socialInput.farewellTone = farewellTone
      // Rodada 22: cue social só liga com beat declarado na faixa.
      s.socialInput.beat = beat
      // Rodada 25: variação pessoal da escuta (sem coro).
      s.socialInput.seed = i + 1
      stepSocial(social, s.socialInput, dt)
      // Chamada curta (rodada 23): borda do cue + beat declarado;
      // distância ao Noé regula a boca. Sem som/frase afirmados.
      writeAvatarCalloutInput(s.calloutInput,
        helper.calloutCue ?? calloutCue,
        helper.callout ?? callout, beat)
      s.calloutInput.distance = s.socialInput.distanceToPlayer
      stepCallout(state.calloutAnim, s.calloutInput, dt)
      const call = writeCalloutPose(
        state.calloutAnim, s.calloutInput.distance, s.calloutPose)
      // Lira diegética (rodada 24): cue + contexto de dentro
      // (beat 10–15 ou ronda de refeição/espera) + mãos livres.
      // Sem derivação e sem som afirmado; andando desfaz.
      s.lyreInput.cue = helper.lyre ?? lyre
      s.lyreInput.beat = beat
      s.lyreInput.round = round
      s.lyreInput.idle = helper.phase === "ocioso"
      stepLyre(state.lyreAnim, s.lyreInput, dt, speed > .25)
      const lyr = writeLyrePose(state.lyreAnim, s.lyrePose)
      // Ouvindo a lira (rodada 25): cue + contexto de dentro +
      // mãos livres; quem toca não ouve a si mesmo. A frase vem
      // do tocador; distância a ele regula olhar e peso.
      s.lyreListenInput.cue = lyreTargetWeight(s.lyreInput) > 0
        ? "nenhum" : helper.lyreListen ?? lyreListen
      s.lyreListenInput.beat = beat
      s.lyreListenInput.round = round
      s.lyreListenInput.idle = helper.phase === "ocioso"
      s.lyreListenInput.index = i
      s.lyreListenInput.style = helper.lyreListenStyle
      s.lyreListenInput.phrase = lyrePhraseNow
      s.lyreListenInput.distance = lyrePos
        ? Math.hypot(lyrePos[0] - origin[0], lyrePos[2] - origin[2])
        : null
      stepLyreListen(state.lyreListenAnim, s.lyreListenInput, dt,
        speed > .25)
      const lis = writeLyreListenPose(
        state.lyreListenAnim, s.lyreListenInput, s.lyreListenPose)
      let still = social.stillness
      // Desvio do olhar em relação ao corpo, limitado como pescoço.
      let gazeOffset = 0
      if (player) {
        const desired = Math.atan2(player[0] - origin[0], player[2] - origin[2])
        const attention = cue === "normal"
          && (helper.phase === "trabalhando" || helper.phase === "coletando")
          ? .55 : 1
        gazeOffset = Math.max(-.95, Math.min(.95,
          Math.atan2(Math.sin(desired - yaw), Math.cos(desired - yaw))))
          * social.gazeWeight * attention
      }
      const focus = fre.gaze >= Math.max(emb.gaze, ext.gaze) && fre.gaze > 0
        ? freeFocus
        : ext.gaze > emb.gaze ? exitFocus : animal
      const focusGaze = Math.max(emb.gaze, ext.gaze, fre.gaze)
      if (focus && focusGaze > 0) {
        const desired = Math.atan2(focus[0] - origin[0], focus[2] - origin[2])
        const focusOffset = Math.max(-.95, Math.min(.95,
          Math.atan2(Math.sin(desired - yaw), Math.cos(desired - yaw))))
        gazeOffset += (focusOffset - gazeOffset) * focusGaze
      }
      if (lyrePos && lis.gaze > 0) {
        const desired = Math.atan2(
          lyrePos[0] - origin[0], lyrePos[2] - origin[2])
        const listenOffset = Math.max(-.95, Math.min(.95,
          Math.atan2(Math.sin(desired - yaw), Math.cos(desired - yaw))))
        gazeOffset += (listenOffset - gazeOffset) * lis.gaze
      }
      // Na escuta/despedida o corpo vira um pouco junto com a cabeça;
      // andando, quem manda na orientação é o deslocamento.
      const bodyYaw = yaw + gazeOffset * .35 * still
        * (mover && mover.speed > .2 ? 0 : 1)
      const cos = Math.cos(bodyYaw), sin = Math.sin(bodyYaw)

      // Refeição/oração doméstica (rodada 17): cue explícito vence;
      // senão deriva de beat (oração) e ronda (refeição do ocioso).
      // Andando, o momento se desfaz. Entrada reutilizada.
      s.domesticInput.cue = helper.domestic ?? domestic
        ?? (exitTargetWeight(s.exitInput) > 0
          || freeTargetWeight(s.freeInput) > 0
          || lyreTargetWeight(s.lyreInput) > 0
          || lyreListenTargetWeight(s.lyreListenInput) > 0
          ? "nenhum" : null)
      s.domesticInput.round = round
      s.domesticInput.beat = beat
      s.domesticInput.idle = helper.phase === "ocioso"
      stepDomestic(state.domesticAnim, s.domesticInput, dt, speed > .25)
      const dom = writeDomesticPose(state.domesticAnim, s.domesticPose)
      still = Math.max(still, dom.weight, emb.weight * .7, ext.weight * .8,
        fre.weight * .7, lyr.weight * .8, lis.weight * .8)
      // Cansaço/descanso (rodada 16): estado suavizado; andando não
      // senta, mas o passo encurta e baixa com a fadiga. Momento
      // doméstico sentado senta pelo mesmo caminho (descansando),
      // salvo postura explícita da cena.
      s.restCue.rest = helper.rest
      s.restCue.round = round
      s.restCue.vigil = helper.vigil
      s.restCue.restPose = helper.restPose
        ?? ((dom.weight > .01 && state.domesticAnim.seatedTarget > 0)
          || lyr.weight > .01 || lis.weight > .01
          ? "descansando" : null)
      stepRest(state.restAnim, s.restCue, dt, speed > .25)
      const rest = writeRestPose(state.restAnim, s.restPose)
      const reach = d.stride * .5 * h * rest.strideScale
      if (mover) {
        // Fase derivada da distância: pé plantado na velocidade do chão.
        state.phase = gaitPhase(mover.distanceTravelled, strideLength(reach), state.offset)
      } else if (dt > 0) {
        state.phase = gaitPhase(
          state.phase * strideLength(reach) + speed * dt, strideLength(reach))
      }
      // Escuta/despedida congela o ciclo da tarefa (martelo para no ar
      // e assenta), sem congelar respiração nem passada.
      if (dt > 0) state.taskTime += dt * (1 - still * .94) * (1 - rest.sit * .9)
        * (1 - dom.weight * .9) * (1 - emb.weight * .9) * (1 - ext.weight * .9)
        * (1 - fre.weight * .9) * (1 - lyr.weight * .9)
        * (1 - lis.weight * .9)
      const targetBlend = gaitBlend(speed)
      state.blend += (targetBlend - state.blend) * (dt > 0 ? 1 - Math.exp(-dt * 9) : 0)
      const blend = state.blend
      const t = state.taskTime

      // Postura por fase da tarefa (sem lógica: só leitura visual).
      const working = helper.phase === "trabalhando"
      const collecting = helper.phase === "coletando"
      const cycle = Math.sin(t * (working ? 5.2 : 3.6))
      // Ferramenta sincronizada à fase/ordem (override p/ o cesto).
      const toolKind = resolveFamilyTool(
        helper.phase, helper.resource, helper.order, helper.tool)
      const toolActive = working || collecting || walking
      const deliverDip = helper.phase === "entregando"
        ? (Math.sin(t * 2.2 - Math.PI / 2) + 1) / 2 : 0
      const taskLean = working ? .30 + cycle * .07
        : collecting ? .42 + cycle * .12
        : walking ? .08 : .02
      const lean = (taskLean + ((.05 + social.headBow * .5) - taskLean) * still)
        * (1 - rest.sit) + rest.sitPitch * (1 - dom.weight * .6)
        + dom.torsoPitch + emb.torsoPitch + ext.torsoPitch + fre.torsoPitch
        + lyr.torsoPitch + lis.torsoPitch
      // Postura andar/repouso em escalares (mesmas curvas do humanPose
      // do laboratório, sem alocar objetos por frame).
      const gaitAngle = state.phase * Math.PI * 2
      const walkBob = Math.sin(gaitAngle * 2) * .018
      const idleBob = Math.sin(t * Math.PI * .5) * .006
      // Idade/porte (rodada 15): inclinação/ombros/cabeça da idade,
      // modulados pelo andar; balanços na amplitude do personagem.
      const build = app.build
      const posture = writePosture(build, blend, 0, s.posture)
      const bodyY = (idleBob + (walkBob - idleBob) * blend) * h
        * build.bobScale * rest.bobScale + rest.breathBob * h
        + dom.breathBob * h + emb.breathBob * h + ext.breathBob * h
        + fre.breathBob * h + lyr.breathBob * h + lis.breathBob * h
      const bodyPitch = Math.sin(gaitAngle + Math.PI / 2) * .025 * blend
        + lean * (1 - blend) + posture.stoop + rest.stoopExtra
      const bodyRoll = Math.sin(gaitAngle) * .018 * blend + rest.sway
        + lis.torsoRoll + social.sway
      const armSwing = Math.sin(gaitAngle) * .65 * build.armSwingScale
        * rest.armSwingScale

      // Sentado, o quadril desce (caixote/beira que a cena posiciona);
      // tronco, ombros e cabeça acompanham pelas mesmas somas.
      const hipH = (d.upperLeg + d.lowerLeg - .045) * h * rest.hipHeightScale
      const torsoC = hipH + d.torsoLength * .52 * h
      const shoulderY = hipH + d.torsoLength * .92 * h
      const headY = shoulderY + .28 * d.headScale * h
      const legX = d.hipWidth * .55 * h
      const shoulderX = d.shoulderWidth * .55 * h
      const limbR = .045 * h * build.limbThickness

      // Sombra de contato + tronco/saia/cabeça (escala zero esconde peça).
      put(s.a, origin, cos, sin, 0, .012, .02)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.quaternion.setFromEuler(dummy.rotation)
      setPart("shadow", i * PER_HELPER.shadow, s.a, s.b.set(.42 * h, .33 * h, 1), dummy.quaternion)
      put(s.a, origin, cos, sin, 0, torsoC + bodyY, 0)
      setPart("torso", i * PER_HELPER.torso, s.a,
        s.b.set(d.shoulderWidth * h, d.torsoLength * h, build.torsoDepth * h), undefined, bodyPitch, bodyRoll, bodyYaw)
      put(s.a, origin, cos, sin, 0, hipH - app.skirtLength * .32 * h + bodyY, 0)
      setPart("skirt", i * PER_HELPER.skirt, s.a,
        s.b.set(.24 * h, app.skirtLength * h, .24 * h), undefined, bodyPitch * .55, bodyRoll * .7, bodyYaw)
      // Cabeça: tarefa quando trabalha/coleta; Noé quando ele se
      // aproxima (gazeOffset); baixa na despedida; acena na ordem nova.
      const headPitch = ((working || collecting ? .38 : 0) * (1 - still)
        + Math.sin(t * Math.PI * .35) * .018 * (1 - blend)
        + Math.sin(gaitAngle * 2) * .02 * blend)
        + social.headBow + ackNod(social.ackAge)
        + rest.headPitchExtra
        + rest.sitHeadPitch * (1 - dom.weight * .65) * (1 - lyr.weight * .7)
        * (1 - lis.weight * .7)
        + rest.dozeNod * (1 - dom.weight) * (1 - lyr.weight)
        * (1 - lis.weight)
        + dom.headPitch + emb.headPitch
        + ext.headPitch + fre.headPitch + call.headPitch + lyr.headPitch
        + lis.headPitch
      // Vigia varre o entorno; olhar p/ o Noé perto vence a varredura
      // e o olhar de conversa da refeição.
      const headYaw = bodyYaw + gazeOffset * (1 - .35 * still)
        + rest.vigilYaw * (1 - social.gazeWeight)
        + dom.headYaw * (1 - social.gazeWeight)
        + lis.headYaw + social.headYaw
      const headCos = Math.cos(headYaw), headSin = Math.sin(headYaw)
      put(s.a, origin, headCos, headSin, 0, headY + bodyY, .01 + lean * .12 + posture.headForward * h)
      setPart("head", i * PER_HELPER.head, s.a, s.b.set(.16, .20, .16).multiplyScalar(h),
        undefined, headPitch, 0, headYaw)
      // Cabelo ou lenço (lenço cobre mais e desce atrás).
      put(s.a, origin, headCos, headSin, 0, headY + bodyY + (app.scarf ? .045 : .07) * h, (app.scarf ? -.045 : -.025) + posture.headForward * h)
      setPart("hair", i * PER_HELPER.hair, s.a,
        s.b.set(.17, app.scarf ? .15 : .08, .175).multiplyScalar(h),
        undefined, headPitch, 0, headYaw)
      // Barba dos filhos (escala zero nas mulheres).
      put(s.a, origin, headCos, headSin, 0, headY + bodyY - .17 * h, .075 + posture.headForward * h)
      setPart("beard", i * PER_HELPER.beard, s.a,
        s.b.set(.11, .24 * app.beard, .085).multiplyScalar(h),
        undefined, headPitch + .15, 0, headYaw)
      // Rosto de perto (rodada 14): feições sobre a esfera da cabeça,
      // expressão só do beat declarado (sem beat = neutro).
      const beatExpr = expressionForBeat(beat)
      const expr = s.expr
      expr.browRaise = beatExpr.browRaise + call.browRaise
      expr.browAngle = beatExpr.browAngle
      expr.mouthCurve = beatExpr.mouthCurve * (1 - call.weight)
      expr.mouthOpen = Math.max(beatExpr.mouthOpen, call.mouthOpen)
      for (let k = 0; k < FACE_SLOTS.length; k++) {
        const fp = writeFaceFeature(FACE_SLOTS[k], expr, app.beard, s.facePose)
        put(s.a, origin, headCos, headSin, fp.x * h,
          headY + bodyY + fp.y * h, .01 + lean * .12 + posture.headForward * h + fp.z * h)
        setPart("beard", i * PER_HELPER.beard + k + 1, s.a,
          s.b.set(fp.sx, fp.sy, fp.sz).multiplyScalar(h),
          undefined, headPitch, fp.rotZ, headYaw)
      }
      // Figurino (rodada 13) nas instâncias extras: faixa diagonal ou
      // manto/xale nos ombros, barra da túnica, cobertura de cabeça
      // (lenço desce atrás; faixa/pano justos; nenhum = escala zero).
      const w = FAMILY_WARDROBE[helper.id]
      if (w.layer === "faixa") {
        put(s.a, origin, cos, sin, 0, torsoC + bodyY, .01)
        setPart("torso", i * PER_HELPER.torso + 1, s.a,
          s.b.set(d.shoulderWidth * 1.02 * h, d.torsoLength * .5 * h, (build.torsoDepth + .015) * h),
          undefined, bodyPitch, bodyRoll + .55, bodyYaw)
      } else {
        put(s.a, origin, cos, sin, 0, shoulderY - .12 * h + bodyY, -.02)
        setPart("torso", i * PER_HELPER.torso + 1, s.a,
          s.b.set(d.shoulderWidth * 1.08 * h, d.torsoLength * .42 * h, (build.torsoDepth + .02) * h),
          undefined, bodyPitch, bodyRoll, bodyYaw)
      }
      put(s.a, origin, cos, sin, 0,
        hipH - app.skirtLength * .71 * h + bodyY, 0)
      setPart("skirt", i * PER_HELPER.skirt + 1, s.a,
        s.b.set(.262 * h, app.skirtLength * .2 * h, .262 * h),
        undefined, bodyPitch * .55, bodyRoll * .7, bodyYaw)
      if (w.headCover === "lenco") {
        put(s.a, origin, headCos, headSin, 0, headY + bodyY - .13 * h, -.125)
        setPart("hair", i * PER_HELPER.hair + 1, s.a,
          s.b.set(.175, .30, .065).multiplyScalar(h),
          undefined, headPitch + .12, 0, headYaw)
      } else if (w.headCover === "nenhum") {
        put(s.a, origin, headCos, headSin, 0, headY + bodyY, 0)
        setPart("hair", i * PER_HELPER.hair + 1, s.a, s.b.set(0, 0, 0))
      } else {
        put(s.a, origin, headCos, headSin, 0,
          headY + bodyY + (w.headCover === "faixa" ? .035 : .055) * h, -.02)
        setPart("hair", i * PER_HELPER.hair + 1, s.a,
          s.b.set(.178, w.headCover === "faixa" ? .045 : .10, .178)
            .multiplyScalar(h),
          undefined, headPitch, 0, headYaw)
      }

      for (let side = 0; side < 2; side++) {
        const right = side === 1
        const sign = right ? -1 : 1
        footCycle(state.phase, right, reach, .15 * h * rest.stepLiftScale, s.foot)
        const footZ = s.foot.z * blend * (1 - rest.sit)
          + rest.sitFootZ * h * rest.sit
        const footY = s.foot.y * blend * (1 - rest.sit)
        solveLegInto(hipH + bodyY, 0, footY, footZ,
          d.upperLeg * h, d.lowerLeg * h, s.leg)
        const hip = put(s.p[0], origin, cos, sin, sign * legX, hipH + bodyY, 0)
        const knee = put(s.p[1], origin, cos, sin, sign * legX, s.leg.kneeY, s.leg.kneeZ)
        const foot = put(s.p[2], origin, cos, sin, sign * legX, s.leg.footY, s.leg.footZ)
        segment("upperLeg", i * PER_HELPER.upperLeg + side, hip, knee, limbR)
        segment("lowerLeg", i * PER_HELPER.lowerLeg + side, knee, foot, limbR * .85)
        foot.z += Math.cos(bodyYaw) * .055; foot.x += Math.sin(bodyYaw) * .055
        setPart("foot", i * PER_HELPER.foot + side, foot, s.b.set(.10, .07, .18).multiplyScalar(h), undefined, 0, 0, bodyYaw)
        // Tira da sandália sobre o peito do pé (instância extra).
        s.a.copy(foot); s.a.y += .038 * h
        setPart("foot", i * PER_HELPER.foot + side + 2, s.a,
          s.b.set(.105, .022, .055).multiplyScalar(h), undefined, 0, 0, bodyYaw)

        // Braços: balanço ao andar; segurando feixe/pote ao
        // transportar; golpe de machado/martelo ao coletar/trabalhar;
        // cesto na esquerda servindo com a direita; ferramenta pronta
        // na mão no ocioso com ordem; repouso sem ordem.
        const shoulder = put(s.p[3], origin, cos, sin, sign * shoulderX, shoulderY - (posture.shoulderDrop + rest.shoulderDropExtra) * h + bodyY, lean * .1 + posture.headForward * h * .5)
        let elbow: Vector3, wrist: Vector3
        if (toolKind === "cesto") {
          if (right) {
            // Direita pega no cesto e espalha à frente, no ciclo.
            const scoop = (cycle + 1) / 2
            wrist = put(s.p[5], origin, cos, sin, (-.02 - scoop * .10) * h,
              shoulderY - (.40 - scoop * .10) * h + bodyY, (.36 + scoop * .24) * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07),
              shoulderY - .34 * h + bodyY, .14 * h)
          } else {
            // Esquerda segura a alça do cesto.
            wrist = put(s.p[5], origin, cos, sin, .17 * h,
              shoulderY - .27 * h + bodyY, .34 * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07),
              shoulderY - .36 * h + bodyY, .12 * h)
          }
        } else if (collecting && toolKind === "pote") {
          // Coletar betume: esquerda segura o pote, direita raspa.
          if (right) {
            wrist = put(s.p[5], origin, cos, sin, -.10 * h,
              shoulderY - (.36 - cycle * .10) * h + bodyY, (.42 + cycle * .08) * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07),
              shoulderY - .32 * h + bodyY, .16 * h)
          } else {
            wrist = put(s.p[5], origin, cos, sin, .15 * h,
              shoulderY - .22 * h + bodyY, .35 * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07),
              shoulderY - .36 * h + bodyY, .12 * h)
          }
        } else if (walking || toolKind === "feixe" || toolKind === "pote") {
          // Duas mãos na carga/alça à frente do peito; entregando,
          // as mãos descem junto com o dip da carga.
          const gripY = toolKind === "pote" ? .22 : .34
          wrist = put(s.p[5], origin, cos, sin, sign * .13 * h,
            shoulderY - (gripY + deliverDip * .16) * h + bodyY,
            (.34 + deliverDip * .14) * h)
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .08), shoulderY - .34 * h + bodyY, .10)
        } else if (working || collecting) {
          const strike = right ? cycle : cycle * .35
          const reach = (working ? .42 : .38) + strike * .10
          wrist = put(s.p[5], origin, cos, sin, sign * .16 * h,
            shoulderY - (.30 - strike * .16) * h + bodyY, reach * h)
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07),
            shoulderY - .30 * h + bodyY, reach * .45 * h)
        } else if (right && (toolKind === "machado" || toolKind === "martelo")) {
          // Ferramenta pronta descansando na mão direita, ao lado da
          // perna, enquanto espera a ordem executar.
          wrist = put(s.p[5], origin, cos, sin, -.16 * h,
            shoulderY - (toolKind === "machado" ? .62 : .64) * h + bodyY, .10 * h)
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .04),
            shoulderY - .34 * h + bodyY, .04)
        } else {
          const swing = (right ? -armSwing : armSwing) * blend
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .02),
            shoulderY - d.upperArm * h * Math.cos(swing) + bodyY,
            Math.sin(swing) * d.upperArm * h)
          wrist = put(s.p[5], origin, cos, sin, sign * (shoulderX + .03),
            shoulderY - (d.upperArm + d.lowerArm * .92) * h + bodyY,
            Math.sin(swing * .62) * d.lowerArm * h + .03)
        }
        if (still > 0) {
          // Escuta/despedida: braços descem ao repouso ao lado do corpo.
          elbow.lerp(put(s.p[8], origin, cos, sin,
            sign * (shoulderX + .02), shoulderY - d.upperArm * h + bodyY, .01),
            still * .92)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            sign * (shoulderX + .03),
            shoulderY - (d.upperArm + d.lowerArm * .92) * h + bodyY, .04),
            still * .92)
        }
        if (rest.sit > 0) {
          elbow.lerp(put(s.p[8], origin, cos, sin,
            sign * (shoulderX + .08), shoulderY - .30 * h + bodyY, .10 * h),
            rest.sit * .95)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            sign * rest.handSpread * h, rest.handY * h, rest.handZ * h),
            rest.sit * .95)
        }
        if (dom.weight > 0) {
          // Mesa/oração: esquerda na tigela ou junto da direita;
          // direita leva o pão à boca ou descansa junto da esquerda.
          const ex = right ? dom.rightElbowX : dom.leftElbowX
          const ey = right ? dom.rightElbowY : dom.leftElbowY
          const ez = right ? dom.rightElbowZ : dom.leftElbowZ
          const hx = right ? dom.rightHandX : dom.leftHandX
          const hy = right ? dom.rightHandY : dom.leftHandY
          const hz = right ? dom.rightHandZ : dom.leftHandZ
          elbow.lerp(put(s.p[8], origin, cos, sin,
            ex * h, ey * h + bodyY, ez * h), dom.weight * .95)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            hx * h, hy * h + bodyY, hz * h), dom.weight * .95)
        }
        if (emb.weight > 0) {
          // Acompanhar a fila: palmas abertas e baixas guiando,
          // abrindo caminho ou acalmando — sem alcançar o animal.
          const ex = right ? emb.rightElbowX : emb.leftElbowX
          const ey = right ? emb.rightElbowY : emb.leftElbowY
          const ez = right ? emb.rightElbowZ : emb.leftElbowZ
          const hx = right ? emb.rightHandX : emb.leftHandX
          const hy = right ? emb.rightHandY : emb.leftHandY
          const hz = right ? emb.rightHandZ : emb.leftHandZ
          elbow.lerp(put(s.p[8], origin, cos, sin,
            ex * h, ey * h + bodyY, ez * h), emb.weight * .95)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            hx * h, hy * h + bodyY, hz * h), emb.weight * .95)
        }
        if (ext.weight > 0) {
          // Saída/altar: despedida contida, distância, observação,
          // pedra/lenha nas mãos ou reverência de mãos juntas.
          const ex = right ? ext.rightElbowX : ext.leftElbowX
          const ey = right ? ext.rightElbowY : ext.leftElbowY
          const ez = right ? ext.rightElbowZ : ext.leftElbowZ
          const hx = right ? ext.rightHandX : ext.leftHandX
          const hy = right ? ext.rightHandY : ext.leftHandY
          const hz = right ? ext.rightHandZ : ext.leftHandZ
          elbow.lerp(put(s.p[8], origin, cos, sin,
            ex * h, ey * h + bodyY, ez * h), ext.weight * .95)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            hx * h, hy * h + bodyY, hz * h), ext.weight * .95)
        }
        if (fre.weight > 0) {
          // Modo livre: semear, assentar feno ou olhar o casco de
          // mãos vazias — rotina sem objetivo, sem alcançar.
          const ex = right ? fre.rightElbowX : fre.leftElbowX
          const ey = right ? fre.rightElbowY : fre.leftElbowY
          const ez = right ? fre.rightElbowZ : fre.leftElbowZ
          const hx = right ? fre.rightHandX : fre.leftHandX
          const hy = right ? fre.rightHandY : fre.leftHandY
          const hz = right ? fre.rightHandZ : fre.leftHandZ
          elbow.lerp(put(s.p[8], origin, cos, sin,
            ex * h, ey * h + bodyY, ez * h), fre.weight * .95)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            hx * h, hy * h + bodyY, hz * h), fre.weight * .95)
        }
        if (lyr.weight > 0) {
          // Lira no colo/peito: esquerda segura a armação,
          // direita dedilha sobre as cordas ou descansa nela.
          const ex = right ? lyr.rightElbowX : lyr.leftElbowX
          const ey = right ? lyr.rightElbowY : lyr.leftElbowY
          const ez = right ? lyr.rightElbowZ : lyr.leftElbowZ
          const hx = right ? lyr.rightHandX : lyr.leftHandX
          const hy = right ? lyr.rightHandY : lyr.leftHandY
          const hz = right ? lyr.rightHandZ : lyr.leftHandZ
          elbow.lerp(put(s.p[8], origin, cos, sin,
            ex * h, ey * h + bodyY, ez * h), lyr.weight * .95)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            hx * h, hy * h + bodyY, hz * h), lyr.weight * .95)
        }
        if (lis.weight > 0) {
          // Ouvindo a lira: mãos vazias no colo ou juntas baixas,
          // cada um no seu jeito; sem tigela, sem ferramenta.
          const ex = right ? lis.rightElbowX : lis.leftElbowX
          const ey = right ? lis.rightElbowY : lis.leftElbowY
          const ez = right ? lis.rightElbowZ : lis.leftElbowZ
          const hx = right ? lis.rightHandX : lis.leftHandX
          const hy = right ? lis.rightHandY : lis.leftHandY
          const hz = right ? lis.rightHandZ : lis.leftHandZ
          elbow.lerp(put(s.p[8], origin, cos, sin,
            ex * h, ey * h + bodyY, ez * h), lis.weight * .95)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            hx * h, hy * h + bodyY, hz * h), lis.weight * .95)
        }
        // Mão direita erguida: aceno de ordem nova ou adeus contido.
        // Carregando feixe/pote, o gesto encolhe (não solta a carga).
        const raise = right
          ? social.armRaise * (walking ? .25 : 1) * (1 - emb.weight)
          * (1 - ext.weight) * (1 - fre.weight) * (1 - lyr.weight)
          * (1 - lis.weight) : 0
        if (raise > 0) {
          elbow.lerp(put(s.p[8], origin, cos, sin,
            sign * (shoulderX + .10), shoulderY - .16 * h + bodyY, .12 * h), raise)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            sign * (shoulderX + .17), shoulderY + .30 * h + bodyY, .17 * h), raise)
        }
        // Mão aberta breve da chamada (esquerda; encolhe carregando).
        if (!right && call.weight > 0) {
          const cw = call.weight * (walking ? .35 : .8) * (1 - lyr.weight)
            * (1 - lis.weight)
          wrist.lerp(put(s.p[9], origin, cos, sin,
            call.handX * h, call.handY * h + bodyY, call.handZ * h), cw)
        }
        segment("upperArm", i * PER_HELPER.upperArm + side, shoulder, elbow, limbR * .82)
        segment("lowerArm", i * PER_HELPER.lowerArm + side, elbow, wrist, limbR * .68)
        // Punho/faixa de pulso (instância extra de lowerArm).
        s.p[8].copy(elbow).lerp(wrist, .74)
        segment("lowerArm", i * PER_HELPER.lowerArm + side + 2,
          s.p[8], wrist, limbR * .80)
        // Palma + dedos simples (rodada 14): direção do antebraço,
        // dedos fecham segurando ferramenta/carga e abrem no aceno.
        const curl = lyr.weight > .5
          ? (right ? lyr.curlRight : lyr.curlLeft)
          : lis.weight > .5
          ? (right ? lis.curlRight : lis.curlLeft)
          : !right && call.weight > .5 ? call.curl
          : fre.weight > .5
          ? (right ? fre.curlRight : fre.curlLeft)
          : ext.weight > .5
          ? (right ? ext.curlRight : ext.curlLeft)
          : emb.weight > .5
          ? (right ? emb.curlRight : emb.curlLeft)
          : dom.weight > .5
          ? (right ? dom.curlRight : dom.curlLeft)
          : rest.sit > .5 ? .15
          : raise > .3 ? .05
          : toolActive || walking ? .85
          : working || collecting ? (right ? .8 : .5) : .25
        s.handDir.copy(wrist).sub(elbow).normalize()
        s.handRight.set(cos, 0, -sin)
        s.handNormal.crossVectors(s.handRight, s.handDir).normalize()
        const handSlot = i * PER_HELPER.lowerArm + 4 + side * 6
        s.handTip.copy(wrist).addScaledVector(s.handDir, PALM_LENGTH * h)
        segment("lowerArm", handSlot, wrist, s.handTip, PALM_RADIUS * h)
        for (let k = 0; k < FINGER_COUNT; k++) {
          const fg = writeFinger(k, sign, curl, s.fingerPose)
          s.handBase.copy(wrist)
            .addScaledVector(s.handDir, (fg.along - fg.length / 2) * h)
            .addScaledVector(s.handRight, fg.spread * h)
          s.handTip.copy(wrist)
            .addScaledVector(s.handDir, (fg.along + fg.length / 2) * h)
            .addScaledVector(s.handRight, fg.spread * h)
            .addScaledVector(s.handNormal, fg.drop * h)
          segment("lowerArm", handSlot + k + 1,
            s.handBase, s.handTip, fg.radius * h)
        }
      }

      // Prop da fase/ordem nas duas peças de sempre (bundle + tool):
      // cabeça do machado/martelo, feixe+corda, pote/cesto+alça.
      // Abaixa na quietude e sai da mão que acena; carga encolhe só
      // um pouco, sem soltar.
      const fade = (1 - social.armRaise * (working || collecting ? 1 : .25))
        * (1 - social.stillness * .5) * (1 - rest.sit * .85)
        * (1 - dom.weight) * emb.toolFade * ext.toolFade * fre.toolFade
        * lyr.toolFade * lis.toolFade
      const pose = familyToolPose(
        toolKind, cycle, toolActive, deliverDip, fade, s.toolPose)
      if (dom.weight > 0) {
        // Mesmas duas peças: bundle vira tigela de barro no colo,
        // tool vira o pedaço de pão na mão direita (some na oração,
        // onde bowl/bread têm escala zero). Mistura pelo peso.
        const w = dom.weight
        const mix = (a: number, b: number) => a + (b - a) * w
        pose.bundleX = mix(pose.bundleX, dom.bowlX)
        pose.bundleY = mix(pose.bundleY, dom.bowlY - shoulderY / h)
        pose.bundleZ = mix(pose.bundleZ, dom.bowlZ)
        pose.bundleScaleX = mix(pose.bundleScaleX, dom.bowlScaleX)
        pose.bundleScaleY = mix(pose.bundleScaleY, dom.bowlScaleY)
        pose.bundleScaleZ = mix(pose.bundleScaleZ, dom.bowlScaleZ)
        pose.bundleRotX = mix(pose.bundleRotX, 0)
        pose.toolAX = mix(pose.toolAX, dom.breadX - dom.breadScale)
        pose.toolAY = mix(pose.toolAY, dom.breadY - shoulderY / h)
        pose.toolAZ = mix(pose.toolAZ, dom.breadZ)
        pose.toolBX = mix(pose.toolBX, dom.breadX + dom.breadScale)
        pose.toolBY = mix(pose.toolBY, dom.breadY - shoulderY / h)
        pose.toolBZ = mix(pose.toolBZ, dom.breadZ)
        pose.toolRadius = mix(pose.toolRadius, dom.breadScale * .55)
      }
      if (ext.weight > 0 && ext.prop !== "nenhum") {
        // Mesma peça `bundle`: pedra do altar ou feixe de lenha nas
        // mãos; a ferramenta já sumiu pelo fade. Mistura pelo peso.
        const w = ext.weight
        const mix = (a: number, b: number) => a + (b - a) * w
        pose.bundleX = mix(pose.bundleX, ext.propX)
        pose.bundleY = mix(pose.bundleY, ext.propY - shoulderY / h)
        pose.bundleZ = mix(pose.bundleZ, ext.propZ)
        pose.bundleScaleX = mix(pose.bundleScaleX, ext.propScaleX)
        pose.bundleScaleY = mix(pose.bundleScaleY, ext.propScaleY)
        pose.bundleScaleZ = mix(pose.bundleScaleZ, ext.propScaleZ)
        pose.bundleRotX = mix(pose.bundleRotX, 0)
      }
      if (fre.weight > 0 && fre.prop !== "nenhum") {
        // Mesma peça `bundle`: cesto de sementes ou feno do curral
        // nas mãos; a ferramenta já sumiu pelo fade.
        const w = fre.weight
        const mix = (a: number, b: number) => a + (b - a) * w
        pose.bundleX = mix(pose.bundleX, fre.propX)
        pose.bundleY = mix(pose.bundleY, fre.propY - shoulderY / h)
        pose.bundleZ = mix(pose.bundleZ, fre.propZ)
        pose.bundleScaleX = mix(pose.bundleScaleX, fre.propScaleX)
        pose.bundleScaleY = mix(pose.bundleScaleY, fre.propScaleY)
        pose.bundleScaleZ = mix(pose.bundleScaleZ, fre.propScaleZ)
        pose.bundleRotX = mix(pose.bundleRotX, 0)
      }
      if (lyr.weight > 0) {
        // Mesmas duas peças: `bundle` vira a caixa da lira e
        // `tool` a travessa superior sobre ela, nas mãos.
        const w = lyr.weight
        const mix = (a: number, b: number) => a + (b - a) * w
        pose.bundleX = mix(pose.bundleX, lyr.propX)
        pose.bundleY = mix(pose.bundleY, lyr.propY - shoulderY / h)
        pose.bundleZ = mix(pose.bundleZ, lyr.propZ)
        pose.bundleScaleX = mix(pose.bundleScaleX, lyr.propScaleX)
        pose.bundleScaleY = mix(pose.bundleScaleY, lyr.propScaleY)
        pose.bundleScaleZ = mix(pose.bundleScaleZ, lyr.propScaleZ)
        pose.bundleRotX = mix(pose.bundleRotX, lyr.propRotX)
        pose.toolAX = mix(pose.toolAX, lyr.crossAX)
        pose.toolAY = mix(pose.toolAY, lyr.crossAY - shoulderY / h)
        pose.toolAZ = mix(pose.toolAZ, lyr.crossAZ)
        pose.toolBX = mix(pose.toolBX, lyr.crossBX)
        pose.toolBY = mix(pose.toolBY, lyr.crossBY - shoulderY / h)
        pose.toolBZ = mix(pose.toolBZ, lyr.crossBZ)
        pose.toolRadius = mix(pose.toolRadius, lyr.crossRadius)
      }
      const propKey = lyr.weight > .01 ? "lira"
        : fre.weight > .01 && fre.prop !== "nenhum"
        ? `livre-${fre.prop}`
        : ext.weight > .01 && ext.prop !== "nenhum"
        ? `saida-${ext.prop}`
        : dom.weight > .01 ? "domestico" : toolKind
      if (state.toolKind !== propKey) {
        state.toolKind = propKey
        const colors = propKey === "lira"
          ? { bundle: LYRE_COLORS.body, tool: LYRE_COLORS.crossbar }
          : propKey === "livre-sementes"
          ? { bundle: FREE_COLORS.sementes, tool: FREE_COLORS.sementes }
          : propKey === "livre-feno"
          ? { bundle: FREE_COLORS.feno, tool: FREE_COLORS.feno }
          : propKey === "saida-pedra"
          ? { bundle: EXIT_COLORS.pedra, tool: EXIT_COLORS.pedra }
          : propKey === "saida-lenha"
          ? { bundle: EXIT_COLORS.lenha, tool: EXIT_COLORS.lenha }
          : propKey === "domestico"
          ? { bundle: DOMESTIC_COLORS.bowl, tool: DOMESTIC_COLORS.bread }
          : FAMILY_TOOL_COLORS[toolKind]
        const bundleMesh = meshes.current.bundle
        const toolMesh = meshes.current.tool
        if (bundleMesh) {
          bundleMesh.setColorAt(i * PER_HELPER.bundle, s.color.set(colors.bundle))
          if (bundleMesh.instanceColor) bundleMesh.instanceColor.needsUpdate = true
        }
        if (toolMesh) {
          toolMesh.setColorAt(i * PER_HELPER.tool, s.color.set(colors.tool))
          if (toolMesh.instanceColor) toolMesh.instanceColor.needsUpdate = true
        }
      }
      put(s.a, origin, cos, sin, pose.bundleX * h,
        shoulderY + pose.bundleY * h + bodyY, pose.bundleZ * h)
      setPart("bundle", i * PER_HELPER.bundle, s.a,
        s.b.set(pose.bundleScaleX, pose.bundleScaleY, pose.bundleScaleZ)
          .multiplyScalar(h),
        undefined, pose.bundleRotX, 0, bodyYaw)
      const grip = put(s.p[6], origin, cos, sin, pose.toolAX * h,
        shoulderY + pose.toolAY * h + bodyY, pose.toolAZ * h)
      const tip = put(s.p[7], origin, cos, sin, pose.toolBX * h,
        shoulderY + pose.toolBY * h + bodyY, pose.toolBZ * h)
      segment("tool", i * PER_HELPER.tool, grip, tip, pose.toolRadius * h)
    }

    for (const part of PARTS) {
      const mesh = meshes.current[part]
      if (mesh) mesh.instanceMatrix.needsUpdate = true
    }
  })

  const count = (part: Part) => Math.max(1, helpers.length * PER_HELPER[part])
  const ref = (part: Part) => (node: InstancedMesh | null) => {
    if (!node) return
    meshes.current[part] = node
    // Matrizes reescritas todo frame (animação dos corpos): uso
    // dinâmico avisa o driver p/ não tratar o buffer como estático
    // e realocar a cada upload. Sem mudança visual (Agente 1).
    node.instanceMatrix.setUsage(DynamicDrawUsage)
    // Sem frustum culling (Agente 1): a boundingSphere do
    // InstancedMesh nasce no spawn e nunca é refeita — ajudante que
    // andou p/ o outro extremo da arca sumia com todas as peças
    // quando a esfera velha saía do quadro. Grupo espalhado quase
    // nunca seria cortado; recalcular por frame é CPU à toa.
    node.frustumCulled = false
  }
  const std = { roughness: .96 }
  return (
    // Grupo inteiro noCollision (Agente 1): torso/saia/cabeça/
    // cabelo/barba/fardo sem a marca entravam na grade estática
    // do SceneCollision com bounds da pose inicial, parados
    // enquanto os corpos andam — perto dos postos o corpo
    // bloqueava passo/câmera, longe deles atravessava-se a
    // pessoa. Membros/pés/sombra já eram
    // noCollision; gente não colide, a exclusão é pela
    // ancestralidade do grupo.
    <group name="Familia_Ajudantes" userData={{ noCollision: true }}>
      <instancedMesh ref={ref("shadow")} args={[undefined, undefined, count("shadow")]}
        renderOrder={1} userData={{ noCollision: true }}>
        <circleGeometry args={[1, 20]} />
        <meshBasicMaterial color="#1a120b" transparent opacity={.30} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={ref("torso")} args={[undefined, undefined, count("torso")]}>
        <capsuleGeometry args={[.46, .46, 6, 10]} />
        <meshStandardMaterial {...std} />
      </instancedMesh>
      <instancedMesh ref={ref("skirt")} args={[undefined, undefined, count("skirt")]}>
        <cylinderGeometry args={[.82, 1.08, 1, 10, 1, true]} />
        <meshStandardMaterial {...std} roughness={.98} side={DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={ref("head")} args={[undefined, undefined, count("head")]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial {...std} roughness={.92} />
      </instancedMesh>
      <instancedMesh ref={ref("hair")} args={[undefined, undefined, count("hair")]}>
        <sphereGeometry args={[1, 9, 6]} />
        <meshStandardMaterial {...std} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={ref("beard")} args={[undefined, undefined, count("beard")]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial {...std} roughness={1} />
      </instancedMesh>
      {(["upperLeg", "lowerLeg", "upperArm", "lowerArm", "tool"] as Part[]).map((part) => (
        <instancedMesh key={part} ref={ref(part)} args={[undefined, undefined, count(part)]}
          userData={{ noCollision: true }}>
          <cylinderGeometry args={[1, .9, 1, 7]} />
          <meshStandardMaterial {...std} roughness={1} />
        </instancedMesh>
      ))}
      <instancedMesh ref={ref("foot")} args={[undefined, undefined, count("foot")]}
        userData={{ noCollision: true }}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...std} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={ref("bundle")} args={[undefined, undefined, count("bundle")]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...std} roughness={1} />
      </instancedMesh>
    </group>
  )
}
