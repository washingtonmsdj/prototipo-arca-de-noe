import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Object3D, Quaternion, Vector3 } from "three"
import {
  footCycle, gaitBlend, gaitPhase, solveLegInto, stepMover, strideLength,
  type FootCycle, type LegSolutionOut, type MoverState,
} from "./player-movement"
import {
  createSocialState, stepSocial,
  type FarewellTone, type NeighborStance, type SocialCue,
  type SocialInput, type SocialState,
} from "./player-social"
import {
  createNeighborCarryPose, neighborCarryPose, resolveNeighborCarry,
  NEIGHBOR_CARRY_COLORS,
  type NeighborCarryKind, type NeighborCarryPose,
  type NeighborRoutine, type NeighborTrade,
} from "./player-neighbor-tools"
import { neighborWardrobe, type Wardrobe } from "./player-wardrobe"
import { neighborBuild } from "./player-build"
import {
  createRestAnim, createRestPoseOut, stepRest, writeRestPose,
  type RestCue, type RestPosture, type RestState, type RestStateAnim,
} from "./player-rest"
import {
  createFaceFeaturePose, createFingerPose, expressionForBeat,
  faceFeatureColor, writeFaceFeature, writeFinger,
  FACE_SLOTS, FINGER_COUNT, PALM_LENGTH, PALM_RADIUS,
} from "./player-face"
import { clamp, wrapAngle } from "./player-math"

export type { NeighborCarryKind, NeighborRoutine, NeighborTrade }

/**
 * Vizinhos figurantes da sociedade pré-dilúvio (rodada 5, frente 2).
 *
 * Base bíblica (docs/BASE-BIBLICA.md §2.6, §4.3–4.4; docs/NARRATIVA.md
 * §1.4): os ofícios são arquétipos de Gn 4 — pastor de tendas (Jabal,
 * 4:20), lira e flauta (Jubal, 4:21), forja de bronze e ferro
 * (Tubalcaim, 4:22) e agricultura (4:2) — camada T como ofício, camada
 * I/E como pessoa concreta. Não há vilão: o espectro é curiosidade,
 * indiferença (Mt 24:38), escárnio contido e vida comum seguindo. Nada
 * de sabotagem, combate ou recrutamento — o texto fecha em oito pessoas
 * na arca, e estes figurantes nunca viram ajudantes permanentes.
 *
 * Sem nomes inventados: cada figurante é só um slot com ofício e rotina.
 * Aparência é variação sóbria determinística (idade, porte, roupa de
 * trabalho, lenço/barba) — o texto não descreve ninguém (camada I), e
 * nenhuma variação marca alguém como "mau" por roupa, pele ou postura.
 *
 * Componente pronto para plugar, SEM integrar na ArcaScene (arquivo de
 * outra frente): a cena futura passa posições/rotinas e, se quiser, a
 * posição do Noé via callback (sem re-render por frame).
 *
 * Rodada 7: figurante com `mover` anda de verdade entre os pontos
 * declarados (buscar água, voltar para casa): o componente avança o
 * mover no useFrame respeitando `paused`, lê posição/yaw/velocidade
 * ao vivo, e as pernas instanciadas seguem o ciclo de passada
 * derivado da distância percorrida (pé plantado sem patinar, braços
 * balançando ou segurando a ferramenta/carga do ofício — rodada 12 —
 * e a rotina retoma no dwell do destino). Não avance o mesmo mover
 * também pelo hook useWaypointMovers: passo dobrado.
 *
 * Orçamento: peças instanciadas por tipo entre todos os figurantes —
 * NEIGHBOR_DRAW_CALLS draw calls na passagem principal para qualquer
 * quantidade (12–20 recomendado), zero alocação por frame.
 *
 * Rodada 8: interação social leve por props (player-social.ts) — o
 * olhar para o Noé perto ganha peso contínuo por distância, a pausa
 * de escuta durante a pregação congela a rotina com o corpo virado
 * para ele (sem contador de conversão: quem escuta volta à vida), e
 * a despedida do beat 9 para o figurante conforme o tom ouvido
 * (indiferente olha; pesada/silenciosa para, baixa a cabeça e ergue
 * a mão contida). Sem fala gerada, orçamento inalterado.
 *
 * Rodada 12: ferramentas e cargas dos ofícios ao andar e trabalhar
 * (player-neighbor-tools.ts) nas mesmas peças `prop` + `tool` —
 * ferreiro sai da bigorna com bolsa e martelo, agricultor leva a
 * cesta e põe a enxada ao ombro, pastor planta o cajado no ritmo da
 * passada com o odre ao quadril, músico segura a lira ao lado. A
 * transição segue o blend do andar e os braços seguram o conjunto;
 * conversar/observar descansam com ele mais baixo, e a despedida
 * libera a mão direita sem derrubar a carga. Nenhum draw call novo.
 *
 * Rodada 13: figurino por ofício (player-wardrobe.ts, OFICIOS §10) —
 * manto grosso do ferreiro/pastor, pano de sol do agricultor, linho e
 * faixa do músico, lenço de trabalho das mulheres (rosto livre, sem
 * véu integral), barra, punhos e sandália de tiras, em instâncias
 * extras dos mesmos InstancedMesh: NEIGHBOR_DRAW_CALLS inalterado.
 *
 * Rodada 14: rostos e mãos de perto (player-face.ts) — olhos,
 * sobrancelhas, nariz e boca em instâncias extras do `beard`;
 * palma + dedos em instâncias extras do `lowerArm`. Expressão só
 * por sobrancelha/boca e só com `beat` declarado, atenuada nos
 * figurantes (fundo de cena, não retrato). Draw calls inalterados.
 *
 * Rodada 16: cansaço e descanso (player-rest.ts) — fim de dia no
 * corpo (ombro/passo) e sentar descansando quando a cena declara
 * `restPose`. Figurante não tem vigília (não está na arca). Sem
 * props, neutro exato; draw calls inalterados.
 *
 * Rodada 25: escuta da pregação com variação pessoal
 * (player-social.ts) — seed do figurante dessincroniza tempo de
 * parar, olhar, meneio, relance p/ fora e balanço de peso dentro
 * do tom declarado, sem coro sincronizado nem caricatura de
 * vilão. Sem contador de conversão; draw calls inalterados.
 */

export interface NeighborVisual {
  /** Slot estável (não é nome de personagem). */
  id: string
  trade: NeighborTrade
  routine: NeighborRoutine
  /** Posição no mundo [x, y, z]; ignorada se houver `mover`. */
  position?: readonly [number, number, number]
  /** Yaw do corpo (rad); padrão: derivado do slot. Ignorado com `mover`. */
  yaw?: number
  /**
   * Deslocamento por waypoints (player-movement.ts): posição/yaw vêm
   * do mover a cada frame; andando, a postura é de andar; parado no
   * destino (dwell/fim), a `routine` retoma.
   */
  mover?: MoverState
  /**
   * Yaw para onde conversa (parceiro). Sem ele, "conversar" usa o yaw do
   * corpo com gestos e acenos alternados pelo slot.
   */
  faceYaw?: number
  /** Semente de variação de aparência; padrão: hash do id. */
  seed?: number
  /** Momento social deste figurante; padrão: o do componente. */
  socialCue?: SocialCue
  /**
   * Tom diante da obra (neighborStance do núcleo, rodada 18):
   * modula a escuta da pregação. Padrão: o do componente; sem
   * tom, escuta plena. Tom corporal, nunca contador de conversão.
   */
  stance?: NeighborStance | null
  /**
   * Ferramenta+carga mostrada; padrão "auto" deriva do ofício.
   * Override declara a carga de uma tarefa (odre/saco/feixe) ou
   * "nenhuma" para mãos livres. A banda de carga sugerida para o
   * mover sai de `neighborCarryLoadBand` (player-neighbor-tools.ts).
   */
  carry?: NeighborCarryKind | "auto"
  /** Cansaço nomeado (fim de dia); padrão descansado (neutro). */
  rest?: RestState | null
  /** Sentar descansando declarado pela cena; padrão em pé. */
  restPose?: RestPosture | null
}

export interface NeighborsProps {
  neighbors: readonly NeighborVisual[]
  paused?: boolean
  /** Ponto da obra para onde "observar" olha; padrão: porta/rampa. */
  arkPosition?: readonly [number, number, number]
  /**
   * Posição atual do Noé, lida por frame sem re-render. Quem está perto
   * olha para ele (exceto "ignorar", que só dá uma olhada breve e volta
   * ao que fazia — indiferença, não hostilidade).
   */
  getPlayerPosition?: () => readonly [number, number, number] | null
  /**
   * Momento social de todos: escuta da pregação (beat 3–9),
   * despedida do beat 9. Sem beat declarado na faixa, cue não
   * liga (rodada 22) — a cena passa cue e beat juntos.
   */
  socialCue?: SocialCue
  /** Tom da despedida (farewellTone do núcleo); padrão: pesada. */
  farewellTone?: FarewellTone
  /** Tom de todos diante da obra; o figurante pode declarar o seu. */
  stance?: NeighborStance | null
  /** Beat narrativo declarado (1–19): expressão mínima; sem ele, neutro. */
  beat?: number | null
}

/** Peças instanciadas: nome -> instâncias por figurante. */
const PARTS = [
  "shadow", "torso", "skirt", "head", "hair", "beard",
  "upperLeg", "lowerLeg", "foot", "upperArm", "lowerArm",
  "prop", "tool",
] as const
type Part = (typeof PARTS)[number]
const PER_NEIGHBOR: Record<Part, number> = {
  // Extras de figurino (rodada 13): torso+manto/faixa, skirt+barra,
  // hair+cobertura, foot sola+tira por pé, lowerArm antebraço+punho.
  // Rodada 14: beard+6 feições do rosto; lowerArm+12 palma/dedos.
  shadow: 1, torso: 2, skirt: 2, head: 1, hair: 2, beard: 7,
  upperLeg: 2, lowerLeg: 2, foot: 4, upperArm: 2, lowerArm: 16,
  prop: 1, tool: 1,
}

/** Draw calls de todos os figurantes juntos (passagem principal). */
export const NEIGHBOR_DRAW_CALLS = PARTS.length

/**
 * Orçamento estimado por quantidade de figurantes. Triângulos são
 * estimativa pelas geometrias declaradas abaixo (segmentos baixos de
 * propósito: figurante é fundo de cena, não retrato).
 */
export function neighborBudget(count: number) {
  const instancesPerNeighbor = PARTS.reduce((sum, part) => sum + PER_NEIGHBOR[part], 0)
  // shadow 20 + torso ~260 + skirt 20 + head 144 + hair 90 + beard 72
  // + pernas/braços/ferramenta 9 cilindros ~28 cada + pé/prop 12 cada
  // + figurino (rodada 13): manto ~260 + barra 20 + cobertura 90
  // + tiras 2×12 + punhos 2×28
  // + rosto/mãos (rodada 14): 6 feições ~72 cada + 12 palma/dedos
  // cilindros ~28 cada.
  const trisPerNeighbor = 20 + 260 + 20 + 144 + 90 + 72 + 9 * 28 + 2 * 12
    + 260 + 20 + 90 + 2 * 12 + 2 * 28
    + 6 * 72 + 12 * 28
  return {
    neighbors: count,
    drawCalls: NEIGHBOR_DRAW_CALLS,
    instances: count * instancesPerNeighbor,
    approxTris: count * trisPerNeighbor,
  }
}

const TUNICS = ["#6e5a44", "#71563c", "#5f5142", "#7d6a4a", "#655743", "#77603f", "#80684a", "#5a4c3a"]
const SCARVES = ["#8a7a5f", "#96754e", "#7c6a52", "#a0835c"]
const SKINS = ["#b98262", "#a9764f", "#c08a68"]
const HAIRS = ["#2e2118", "#3a2c20", "#241a12", "#4a3524"]
const GREY = "#c9c2b4"

/** Hash determinístico simples (mesma variação em toda sessão). */
function hashSeed(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

interface Appearance {
  height: number
  shoulder: number
  hip: number
  tunic: string
  skin: string
  hair: string
  scarf: string | null
  beard: number
  skirtLength: number
  /** Inclinação da idade (rodada 15, player-build.ts; camada I). */
  stoop: number
  shoulderDrop: number
  headForward: number
  limbThickness: number
  headScale: number
  bobScale: number
  armSwingScale: number
  phase: number
  wardrobe: Wardrobe
}

function appearanceOf(neighbor: NeighborVisual): Appearance {
  const r = (salt: number) => hashSeed(`${neighbor.seed ?? neighbor.id}:${salt}`)
  const ageRoll = r(1)
  const elder = ageRoll > .78
  const young = ageRoll < .18
  const woman = r(2) > .52
  const build = neighborBuild(
    elder ? "anciao" : young ? "jovem" : "adulto", r(12))
  return {
    height: (young ? .90 : elder ? .95 : 1) * (.96 + r(3) * .08),
    shoulder: woman ? .34 + r(4) * .03 : .38 + r(4) * .07,
    hip: .28 + r(5) * .04,
    tunic: TUNICS[Math.floor(r(6) * TUNICS.length)],
    skin: SKINS[Math.floor(r(7) * SKINS.length)],
    hair: elder ? GREY : HAIRS[Math.floor(r(8) * HAIRS.length)],
    scarf: woman ? SCARVES[Math.floor(r(9) * SCARVES.length)] : null,
    beard: woman ? 0 : elder ? .8 : .25 + r(10) * .45,
    skirtLength: woman ? .64 + r(11) * .05 : .48 + r(11) * .06,
    stoop: build.stoop,
    shoulderDrop: build.shoulderDrop,
    headForward: build.headForward,
    limbThickness: build.limbThickness,
    headScale: build.headScale,
    bobScale: build.bobScale,
    armSwingScale: build.armSwingScale,
    phase: r(13) * Math.PI * 2,
    wardrobe: neighborWardrobe(neighbor.trade, woman, r),
  }
}

/**
 * Multidão padrão determinística (12–20) em dois agrupamentos genéricos
 * ao redor de um centro: quem trabalha perto dos seus pontos, pares
 * conversando, alguns observando e a maioria seguindo a vida. A cena
 * futura pode ignorar isto e passar posições próprias do canteiro/aldeia.
 */
export function createNeighborCrowd(
  count = 16,
  center: readonly [number, number, number] = [-38, 0, 42],
): NeighborVisual[] {
  const trades: NeighborTrade[] = [
    "ferreiro", "musico", "pastor", "agricultor", "aldeao",
    "agricultor", "pastor", "aldeao", "musico", "ferreiro",
    "agricultor", "aldeao", "pastor", "aldeao", "agricultor", "musico",
    "aldeao", "pastor", "agricultor", "aldeao",
  ]
  const routines: NeighborRoutine[] = [
    "trabalhar", "trabalhar", "observar", "trabalhar", "conversar",
    "ignorar", "trabalhar", "conversar", "trabalhar", "observar",
    "ignorar", "conversar", "trabalhar", "ignorar", "trabalhar", "conversar",
    "observar", "ignorar", "trabalhar", "conversar",
  ]
  const total = Math.min(20, Math.max(1, Math.floor(count)))
  const crowd: NeighborVisual[] = []
  for (let i = 0; i < total; i++) {
    const ring = i % 2 === 0
    const angle = hashSeed(`vizinho-${i}`) * Math.PI * 2
    const radius = ring ? 4 + hashSeed(`raio-${i}`) * 5 : 11 + hashSeed(`raio-${i}`) * 7
    const x = center[0] + Math.cos(angle) * radius
    const z = center[2] + Math.sin(angle) * radius * .72
    // Pares de conversa ficam frente a frente quando vizinhos de índice.
    const partnerAngle = angle + Math.PI
    crowd.push({
      id: `vizinho-${i}`,
      trade: trades[i % trades.length],
      routine: routines[i % routines.length],
      position: [x, center[1], z],
      yaw: Math.atan2(Math.cos(partnerAngle), Math.sin(partnerAngle)),
      faceYaw: Math.atan2(Math.cos(partnerAngle), Math.sin(partnerAngle)),
    })
  }
  return crowd
}

const UP = new Vector3(0, 1, 0)
const ORIGIN: readonly [number, number, number] = [0, 0, 0]

interface Gaze { yaw: number, pitch: number, weight: number }

/** Aponta o olhar para um alvo, escrevendo em `gaze` (zero alocação). */
function gazeToward(
  origin: readonly [number, number, number], h: number,
  target: readonly [number, number, number], weight: number, gaze: Gaze,
): void {
  const dx = target[0] - origin[0]
  const dz = target[2] - origin[2]
  gaze.yaw = Math.atan2(dx, dz)
  gaze.pitch = clamp(Math.atan2(origin[1] + 1.55 * h - target[1],
    Math.hypot(dx, dz)), -.35, .45)
  gaze.weight = Math.max(gaze.weight, weight)
}

export function Neighbors({
  neighbors,
  paused = false,
  arkPosition = [-55, 7, 11.55],
  getPlayerPosition,
  socialCue = "normal",
  farewellTone,
  stance,
  beat,
}: NeighborsProps) {
  const meshes = useRef<Partial<Record<Part, InstancedMesh>>>({})
  const appearances = useMemo(() => neighbors.map(appearanceOf), [neighbors])
  const anim = useRef<{
    blend: number, social: SocialState, socialTime: number,
    carryPose: NeighborCarryPose, carryColorKey: string,
    restAnim: RestStateAnim,
  }[]>([])
  const scratch = useRef({
    dummy: new Object3D(),
    a: new Vector3(), b: new Vector3(),
    dir: new Vector3(), mid: new Vector3(),
    p: Array.from({ length: 14 }, () => new Vector3()),
    socialInput: {
      distanceToPlayer: null, orderToken: null, cue: "normal",
    } as SocialInput,
    color: new Color(),
    foot: { z: 0, y: 0, planted: true } as FootCycle,
    leg: { kneeY: 0, kneeZ: 0, footY: 0, footZ: 0 } as LegSolutionOut,
    gaze: { yaw: 0, pitch: .12, weight: 0 },
    facePose: createFaceFeaturePose(),
    expr: { browRaise: 0, browAngle: 0, mouthCurve: 0, mouthOpen: 0 },
    fingerPose: createFingerPose(),
    restPose: createRestPoseOut(),
    restCue: {} as RestCue,
    handDir: new Vector3(), handRight: new Vector3(),
    handNormal: new Vector3(),
    handBase: new Vector3(), handTip: new Vector3(),
  })

  // Escritores de instância fora do useFrame: o loop não aloca nada.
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
    else { dummy.rotation.order = "YXZ"; dummy.rotation.set(rotX, rotY, rotZ) }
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
  const putV = (
    out: Vector3, base: Vector3,
    cos: number, sin: number, x: number, y: number, z: number,
  ) => out.set(base.x + x * cos + z * sin, base.y + y, base.z - x * sin + z * cos)

  // Cores por instância, uma vez por lista de figurantes.
  useLayoutEffect(() => {
    const s = scratch.current
    neighbors.forEach((neighbor, i) => {
      const app = appearances[i]
      const paint = (part: Part, slot: number, hex: string) => {
        const mesh = meshes.current[part]
        if (mesh) mesh.setColorAt(i * PER_NEIGHBOR[part] + slot, s.color.set(hex))
      }
      const w = app.wardrobe
      paint("torso", 0, app.tunic); paint("skirt", 0, app.tunic)
      paint("torso", 1, w.layerColor); paint("skirt", 1, w.hemColor)
      paint("head", 0, app.skin)
      paint("hair", 0, app.scarf ?? app.hair)
      paint("hair", 1, w.headCoverColor)
      paint("beard", 0, app.hair)
      FACE_SLOTS.forEach((slot, k) =>
        paint("beard", k + 1, faceFeatureColor(slot, app.skin, app.hair)))
      for (let side = 0; side < 2; side++) {
        paint("upperLeg", side, "#5a4a38")
        paint("lowerLeg", side, app.skin)
        paint("foot", side, w.sandalColor)
        paint("foot", side + 2, w.strapColor)
        paint("upperArm", side, app.tunic)
        paint("lowerArm", side, app.skin)
        paint("lowerArm", side + 2, w.cuffColor)
        for (let k = 0; k < 6; k++)
          paint("lowerArm", 4 + side * 6 + k, app.skin)
      }
      // Prop/ferramenta do conjunto (player-neighbor-tools.ts): cor
      // inicial do ponto de trabalho; o frame troca p/ carga andando.
      const carryColors = NEIGHBOR_CARRY_COLORS[
        resolveNeighborCarry(neighbor.trade, neighbor.carry)]
      paint("prop", 0, carryColors.workProp)
      paint("tool", 0, carryColors.tool)
    })
    for (const part of PARTS) {
      const mesh = meshes.current[part]
      if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }, [neighbors, appearances])

  useFrame((_, delta) => {
    const dt = paused ? 0 : Math.min(delta, .05)
    const s = scratch.current
    const dummy = s.dummy
    const player = getPlayerPosition?.() ?? null

    for (let i = 0; i < neighbors.length; i++) {
      const neighbor = neighbors[i]
      const app = appearances[i]
      const h = app.height
      const mover = neighbor.mover
      // Mover presente: avança aqui (pausa = não avança, corpo e
      // passada congelam juntos) e a leitura é ao vivo.
      if (mover && dt > 0) stepMover(mover, dt)
      const origin = mover ? mover.position : neighbor.position ?? ORIGIN
      const baseYaw = mover ? mover.yaw
        : neighbor.yaw ?? hashSeed(neighbor.id) * Math.PI * 2
      const phase = app.phase
      // Andar: blend suavizado da velocidade real; fase da passada
      // derivada da distância (offset pessoal dessincroniza).
      const state = anim.current[i] ?? (anim.current[i] = {
        blend: 0, social: createSocialState(), socialTime: 0,
        carryPose: createNeighborCarryPose(), carryColorKey: "",
        restAnim: createRestAnim(),
      })
      // Social: escuta/despedida e olhar por proximidade. O relógio
      // da rotina é por figurante e desacelera na quietude — a
      // ferramenta para, a conversa cala, sem congelar a respiração.
      const cue = neighbor.socialCue ?? socialCue
      const social = state.social
      s.socialInput.distanceToPlayer = player
        ? Math.hypot(player[0] - origin[0], player[2] - origin[2]) : null
      s.socialInput.orderToken = null
      s.socialInput.cue = cue
      s.socialInput.farewellTone = farewellTone
      s.socialInput.stance = neighbor.stance ?? stance
      s.socialInput.beat = beat
      // Rodada 25: variação pessoal da escuta da pregação — cada
      // figurante para, olha, meneia e desvia no seu tempo (seed
      // própria ou o slot), sem coro nem caricatura.
      s.socialInput.seed = neighbor.seed ?? i + 1
      stepSocial(social, s.socialInput, dt)
      const still = social.stillness
      state.socialTime += dt * (1 - still * .94)
      const localT = state.socialTime + phase
      const speed = paused || !mover ? 0 : mover.speed
      state.blend += (gaitBlend(speed) - state.blend)
        * (dt > 0 ? 1 - Math.exp(-dt * 9) : 0)
      const blend = state.blend
      // Cansaço/descanso (rodada 16): andando não senta.
      s.restCue.rest = neighbor.rest
      s.restCue.round = null
      s.restCue.vigil = false
      s.restCue.restPose = neighbor.restPose
      stepRest(state.restAnim, s.restCue, dt, speed > .25)
      const rest = writeRestPose(state.restAnim, s.restPose)
      const reach = .30 * h * rest.strideScale
      const gait = mover
        ? gaitPhase(mover.distanceTravelled, strideLength(reach), phase / (Math.PI * 2))
        : 0
      const gaitAngle = gait * Math.PI * 2

      // --- Olhar: obra, Noé perto, parceiro de conversa, ou a tarefa.
      // "ignorar" só olha de relance quando o Noé está bem perto e volta
      // ao que fazia; "observar" sustenta o olhar na obra; trabalhando,
      // o olhar fica na tarefa com relances raros.
      const gaze = s.gaze
      gaze.yaw = baseYaw
      gaze.pitch = .12
      gaze.weight = 0
      if (neighbor.routine === "observar") gazeToward(origin, h, arkPosition, .92, gaze)
      if (neighbor.routine === "conversar") {
        gaze.yaw = neighbor.faceYaw ?? baseYaw
        gaze.pitch = .04
        gaze.weight = .85
      }
      if (player) {
        const dist = Math.hypot(player[0] - origin[0], player[2] - origin[2])
        if (cue !== "normal") {
          // Escuta/despedida: olhar sustentado no Noé, peso da quietude.
          gazeToward(origin, h, player, Math.max(social.gazeWeight, still), gaze)
        } else if (neighbor.routine === "ignorar") {
          // Relance breve a cada ~9 s se ele passar bem perto.
          const glance = dist < 5 && (localT % 9) < 1.1 ? .55 : 0
          if (glance > 0) gazeToward(origin, h, player, glance, gaze)
        } else if (social.gazeWeight > 0) {
          // Peso contínuo por distância; trabalhando, olha menos.
          gazeToward(origin, h, player,
            social.gazeWeight * (neighbor.routine === "trabalhar" ? .5 : .95), gaze)
        }
      } else if (cue !== "normal") {
        // Sem posição do Noé, a despedida olha para a arca/porta.
        gazeToward(origin, h, arkPosition, Math.max(social.gazeWeight, still), gaze)
      }
      if (neighbor.routine === "trabalhar" && gaze.weight === 0) {
        // Relance raro para a obra entre um golpe e outro.
        if ((localT % 14) > 12.6) gazeToward(origin, h, arkPosition, .6, gaze)
        else gaze.pitch = .38
      }
      // Andando, o olhar vai para onde o corpo vai (a rotina volta no
      // destino); relance para o Noé perto continua valendo.
      if (blend > .5 && gaze.weight < .8 && cue === "normal") {
        gaze.yaw = baseYaw
        gaze.pitch = .08
        gaze.weight = .8
      }
      const headYaw = baseYaw + clamp(wrapAngle(gaze.yaw - baseYaw), -.95, .95) * gaze.weight
        + social.headShake + social.headYaw
      const headPitch = (gaze.weight > 0 ? gaze.pitch * gaze.weight + .05 : gaze.pitch)
        + social.headBow + rest.headPitchExtra + rest.sitHeadPitch
        + rest.dozeNod

      // Corpo acompanha um pouco quem observa/conversa; quem trabalha ou
      // ignora mantém a orientação do ofício. Na escuta/despedida, vira
      // para o Noé na proporção da quietude. Com mover andando, quem
      // manda na orientação do corpo é o deslocamento.
      const bodyYaw = mover && blend > .5 ? baseYaw
        : cue !== "normal"
          ? baseYaw + clamp(wrapAngle(gaze.yaw - baseYaw), -.7, .7) * .6 * still
            * (1 - social.turnAway)
          : mover ? baseYaw
          : neighbor.routine === "observar" || neighbor.routine === "conversar"
            ? baseYaw + clamp(wrapAngle(gaze.yaw - baseYaw), -.6, .6) * .55
            : baseYaw
      const cos = Math.cos(bodyYaw), sin = Math.sin(bodyYaw)

      // --- Postura e ritmo por rotina/ofício.
      const sway = Math.sin(localT * .9) * .012
      let lean = .03 + app.stoop
      let bob = Math.sin(localT * Math.PI * .5) * .006 * h
      let strike = 0 // ciclo de golpe -1..1 (ferreiro/agricultor)
      let gesture = 0 // gesto de conversa/música
      if (neighbor.routine === "trabalhar") {
        if (neighbor.trade === "ferreiro") {
          strike = Math.sin(localT * 4.6)
          lean = .24 + app.stoop + strike * .05
        } else if (neighbor.trade === "agricultor") {
          strike = Math.sin(localT * 2.7)
          lean = .40 + app.stoop + strike * .11
        } else if (neighbor.trade === "musico") {
          gesture = Math.sin(localT * 2.2)
          lean = .06 + app.stoop
          bob += Math.abs(Math.sin(localT * 2.2)) * .012 * h
        } else if (neighbor.trade === "pastor") {
          lean = .05 + app.stoop
        } else {
          // Aldeão: moer/ordenhar/ajeitar carga — ritmo curto e baixo.
          strike = Math.sin(localT * 3.4)
          lean = .30 + app.stoop + strike * .06
        }
      } else if (neighbor.routine === "conversar") {
        // Turnos: metade do tempo gesticula, metade escuta e acena.
        const turn = Math.sin(localT * .55) > 0
        gesture = turn ? Math.sin(localT * 3.1) : 0
        bob += (turn ? 0 : Math.max(0, Math.sin(localT * 2.4)) * .014) * h
        lean = .05 + app.stoop
      } else if (neighbor.routine === "observar") {
        lean = .01 + app.stoop
      } else {
        // Ignorar: segue a vida — varrer/ajeitar sem olhar para a obra.
        strike = Math.sin(localT * 2.9)
        lean = .26 + app.stoop + strike * .07
      }

      // Quietude assenta a postura: golpe/gesto morrem, tronco endireita
      // (com a curvatura da idade e o peso da despedida), balanço some.
      if (still > 0) {
        strike *= 1 - still
        gesture *= 1 - still
        lean += ((.04 + app.stoop + social.headBow * .5) - lean) * still
        bob *= 1 - still * .8
      }

      strike *= 1 - rest.sit
      gesture *= 1 - rest.sit
      lean = lean * (1 - rest.sit) + rest.sitPitch + rest.stoopExtra
      bob = bob * rest.bobScale + rest.breathBob * h
      const hipH = .875 * h * rest.hipHeightScale
      const torsoC = hipH + .31 * h
      const shoulderY = hipH + .55 * h
      const headY = shoulderY + .28 * app.headScale * h
      const legX = app.hip * .55 * h
      const shoulderX = app.shoulder * .55 * h
      const limbR = .045 * h * app.limbThickness
      // Andando: inclinação de marcha e balanço da passada entram por
      // cima da postura da rotina, na proporção do blend.
      lean += ((.08 + app.stoop) - lean) * blend
      bob += Math.sin(gaitAngle * 2) * .018 * h * blend * app.bobScale
      const bodyPitch = lean + Math.sin(gaitAngle + Math.PI / 2) * .025 * blend
      const bodyRoll = sway * (1 - blend) + Math.sin(gaitAngle) * .018 * blend
        + rest.sway + social.sway
      const armSwing = Math.sin(gaitAngle) * .65 * app.armSwingScale
        * rest.armSwingScale
      // Ferramenta+carga do ofício (rodada 12): pose pura sincronizada
      // à rotina, ao blend do andar e à fase da passada. O ciclo é o
      // mesmo relógio dos braços (golpe/dedilhado).
      const carryKind = resolveNeighborCarry(neighbor.trade, neighbor.carry)
      const carryCycle = neighbor.trade === "musico" ? gesture : strike
      const carry = neighborCarryPose(
        carryKind, neighbor.routine, blend, carryCycle, gait,
        Math.max(still, rest.sit * .9),
        social.armRaise * (1 - blend) * (1 - rest.sit), state.carryPose)
      // Cor do prop troca ponto de trabalho <-> carga só na virada.
      const carryColorKey = `${carryKind}:${carry.colorMode}`
      if (state.carryColorKey !== carryColorKey) {
        state.carryColorKey = carryColorKey
        const colors = NEIGHBOR_CARRY_COLORS[carryKind]
        const propMesh = meshes.current.prop
        const toolMesh = meshes.current.tool
        if (propMesh) {
          propMesh.setColorAt(i * PER_NEIGHBOR.prop, s.color.set(
            carry.colorMode === "trabalho" ? colors.workProp : colors.carryProp))
          if (propMesh.instanceColor) propMesh.instanceColor.needsUpdate = true
        }
        if (toolMesh) {
          toolMesh.setColorAt(i * PER_NEIGHBOR.tool, s.color.set(colors.tool))
          if (toolMesh.instanceColor) toolMesh.instanceColor.needsUpdate = true
        }
      }

      // Sombra de contato + tronco/saia.
      put(s.a, origin, cos, sin, 0, .012, .02)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.quaternion.setFromEuler(dummy.rotation)
      setPart("shadow", i * PER_NEIGHBOR.shadow, s.a, s.b.set(.42 * h, .33 * h, 1), dummy.quaternion)
      put(s.a, origin, cos, sin, 0, torsoC + bob, lean * .10)
      setPart("torso", i * PER_NEIGHBOR.torso, s.a,
        s.b.set(app.shoulder * h, .60 * h, .24 * h), undefined, bodyPitch, bodyRoll, bodyYaw)
      put(s.a, origin, cos, sin, 0, hipH - app.skirtLength * .32 * h + bob, lean * .05)
      setPart("skirt", i * PER_NEIGHBOR.skirt, s.a,
        s.b.set(.24 * h, app.skirtLength * h, .24 * h),
        undefined, bodyPitch * .55, bodyRoll * .7, bodyYaw)

      // Cabeça/cabelo-lenço/barba com yaw próprio (olhar).
      const headCos = Math.cos(headYaw), headSin = Math.sin(headYaw)
      const headBase = put(s.p[6], origin, cos, sin, 0, headY + bob, .01 + lean * .14 + app.headForward * h)
      putV(s.a, headBase, headCos, headSin, 0, 0, 0)
      setPart("head", i * PER_NEIGHBOR.head, s.a, s.b.set(.16, .20, .16).multiplyScalar(h * app.headScale),
        undefined, headPitch, 0, headYaw)
      putV(s.a, headBase, headCos, headSin, 0, (app.scarf ? .045 : .07) * h, app.scarf ? -.045 : -.025)
      setPart("hair", i * PER_NEIGHBOR.hair, s.a,
        s.b.set(.17, app.scarf ? .15 : .08, .175).multiplyScalar(h),
        undefined, headPitch, 0, headYaw)
      putV(s.a, headBase, headCos, headSin, 0, -.17 * h, .075)
      setPart("beard", i * PER_NEIGHBOR.beard, s.a,
        s.b.set(.11, .24 * app.beard, .085).multiplyScalar(h),
        undefined, headPitch + .15, 0, headYaw)
      // Rosto de perto (rodada 14), expressão do beat atenuada.
      const beatExpr = expressionForBeat(beat)
      const expr = s.expr
      expr.browRaise = beatExpr.browRaise * .6
      expr.browAngle = beatExpr.browAngle * .6
      expr.mouthCurve = beatExpr.mouthCurve * .6
      expr.mouthOpen = beatExpr.mouthOpen * .6
      for (let k = 0; k < FACE_SLOTS.length; k++) {
        const fp = writeFaceFeature(FACE_SLOTS[k], expr, app.beard, s.facePose)
        putV(s.a, headBase, headCos, headSin, fp.x * h, fp.y * h, fp.z * h)
        setPart("beard", i * PER_NEIGHBOR.beard + k + 1, s.a,
          s.b.set(fp.sx, fp.sy, fp.sz).multiplyScalar(h),
          undefined, headPitch, fp.rotZ, headYaw)
      }
      // Figurino (rodada 13) nas instâncias extras, como na família.
      const w = app.wardrobe
      if (w.layer === "faixa") {
        put(s.a, origin, cos, sin, 0, torsoC + bob, lean * .10 + .01)
        setPart("torso", i * PER_NEIGHBOR.torso + 1, s.a,
          s.b.set(app.shoulder * 1.02 * h, .30 * h, .255 * h),
          undefined, bodyPitch, bodyRoll + .55, bodyYaw)
      } else if (w.layer === "nenhum") {
        put(s.a, origin, cos, sin, 0, torsoC + bob, 0)
        setPart("torso", i * PER_NEIGHBOR.torso + 1, s.a, s.b.set(0, 0, 0))
      } else {
        put(s.a, origin, cos, sin, 0, shoulderY - .12 * h + bob, lean * .08 - .02)
        setPart("torso", i * PER_NEIGHBOR.torso + 1, s.a,
          s.b.set(app.shoulder * 1.08 * h, .25 * h, .26 * h),
          undefined, bodyPitch, bodyRoll, bodyYaw)
      }
      put(s.a, origin, cos, sin, 0,
        hipH - app.skirtLength * .71 * h + bob, lean * .05)
      setPart("skirt", i * PER_NEIGHBOR.skirt + 1, s.a,
        s.b.set(.262 * h, app.skirtLength * .2 * h, .262 * h),
        undefined, bodyPitch * .55, bodyRoll * .7, bodyYaw)
      if (w.headCover === "lenco") {
        putV(s.a, headBase, headCos, headSin, 0, -.13 * h, -.125)
        setPart("hair", i * PER_NEIGHBOR.hair + 1, s.a,
          s.b.set(.175, .30, .065).multiplyScalar(h),
          undefined, headPitch + .12, 0, headYaw)
      } else if (w.headCover === "nenhum") {
        putV(s.a, headBase, headCos, headSin, 0, 0, 0)
        setPart("hair", i * PER_NEIGHBOR.hair + 1, s.a, s.b.set(0, 0, 0))
      } else {
        putV(s.a, headBase, headCos, headSin, 0,
          (w.headCover === "faixa" ? .035 : .055) * h, -.02)
        setPart("hair", i * PER_NEIGHBOR.hair + 1, s.a,
          s.b.set(.178, w.headCover === "faixa" ? .045 : .10, .178)
            .multiplyScalar(h),
          undefined, headPitch, 0, headYaw)
      }

      // Pernas: paradas com peso alternando de leve; com mover andando,
      // ciclo de passada sincronizado à distância (IK de duas juntas).
      for (let side = 0; side < 2; side++) {
        const right = side === 1
        const sign = right ? -1 : 1
        footCycle(gait, right, reach, .15 * h * rest.stepLiftScale, s.foot)
        const restZ = (side === 0 ? .05 : -.04) * h
        const footZ = (restZ + (s.foot.z - restZ) * blend) * (1 - rest.sit)
          + rest.sitFootZ * h * rest.sit
        const footY = s.foot.y * blend * (1 - rest.sit)
        solveLegInto(hipH + bob, 0, footY, footZ, .46 * h, .46 * h, s.leg)
        const hip = put(s.p[0], origin, cos, sin, sign * legX, hipH + bob, 0)
        const knee = put(s.p[1], origin, cos, sin, sign * legX, s.leg.kneeY, s.leg.kneeZ)
        const foot = put(s.p[2], origin, cos, sin, sign * legX, s.leg.footY, s.leg.footZ)
        segment("upperLeg", i * PER_NEIGHBOR.upperLeg + side, hip, knee, limbR)
        segment("lowerLeg", i * PER_NEIGHBOR.lowerLeg + side, knee, foot, limbR * .85)
        foot.z += Math.cos(bodyYaw) * .055
        foot.x += Math.sin(bodyYaw) * .055
        setPart("foot", i * PER_NEIGHBOR.foot + side, foot,
          s.b.set(.10, .07, .18).multiplyScalar(h), undefined, 0, 0, bodyYaw)
        s.a.copy(foot); s.a.y += .038 * h
        setPart("foot", i * PER_NEIGHBOR.foot + side + 2, s.a,
          s.b.set(.105, .022, .055).multiplyScalar(h), undefined, 0, 0, bodyYaw)
      }

      // Braços por ofício e rotina; prop/ferramenta vêm da pose pura
      // do conjunto (rodada 12), desenhados depois dos braços.

      for (let side = 0; side < 2; side++) {
        const right = side === 1
        const sign = right ? -1 : 1
        const shoulder = put(s.p[3], origin, cos, sin, sign * shoulderX, shoulderY - (app.shoulderDrop + rest.shoulderDropExtra) * h + bob, lean * .12 + app.headForward * h * .5)
        let elbow: Vector3
        let wrist: Vector3

        if (neighbor.routine === "trabalhar" && neighbor.trade === "ferreiro") {
          if (right) {
            // Martelo: levanta e desce sobre a bigorna à frente.
            const lift = Math.max(0, strike)
            wrist = put(s.p[5], origin, cos, sin, sign * .17 * h,
              shoulderY - (.18 - lift * .34) * h + bob, (.40 + lift * .06) * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .09),
              shoulderY - .26 * h + bob, .16 * h)
          } else {
            // Tenaz segurando a peça sobre a bigorna.
            wrist = put(s.p[5], origin, cos, sin, sign * .15 * h, shoulderY - .42 * h + bob, .42 * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07), shoulderY - .34 * h + bob, .18 * h)
          }
        } else if (neighbor.routine === "trabalhar" && neighbor.trade === "agricultor") {
          // Enxada a duas mãos, golpe curto no chão à frente.
          const lift = Math.max(0, strike)
          wrist = put(s.p[5], origin, cos, sin, sign * (right ? .14 : .20) * h,
            shoulderY - (.34 - lift * .20) * h + bob, (.44 + lift * .05) * h)
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07),
            shoulderY - .34 * h + bob, .20 * h)
        } else if (neighbor.routine === "trabalhar" && neighbor.trade === "musico") {
          // Lira ao peito: uma mão segura, a outra dedilha (Jubal, Gn 4:21).
          if (right) {
            wrist = put(s.p[5], origin, cos, sin, sign * .10 * h,
              shoulderY - (.26 + gesture * .05) * h + bob, .34 * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .08), shoulderY - .34 * h + bob, .14 * h)
          } else {
            wrist = put(s.p[5], origin, cos, sin, sign * .22 * h, shoulderY - .16 * h + bob, .32 * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .06), shoulderY - .36 * h + bob, .12 * h)
          }
        } else if (neighbor.trade === "pastor" && neighbor.routine !== "conversar") {
          if (right) {
            // Cajado de pastor plantado, mão apoiada no topo.
            wrist = put(s.p[5], origin, cos, sin, sign * .24 * h, shoulderY - .22 * h + bob, .20 * h)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .08), shoulderY - .36 * h + bob, .08 * h)
          } else {
            wrist = put(s.p[5], origin, cos, sin, sign * (shoulderX + .03), shoulderY - .60 * h + bob, .04)
            elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .02), shoulderY - .32 * h + bob, .01)
          }
        } else if (neighbor.routine === "conversar") {
          const talk = right ? gesture : gesture * .4
          wrist = put(s.p[5], origin, cos, sin, sign * .18 * h,
            shoulderY - (.38 - Math.max(0, talk) * .18) * h + bob,
            (.22 + Math.abs(talk) * .08) * h)
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07), shoulderY - .36 * h + bob, .08 * h)
        } else if (neighbor.routine === "observar") {
          // Braços cruzados/baixos, peso trocando — só olhando a obra.
          wrist = put(s.p[5], origin, cos, sin, sign * .06 * h, shoulderY - .40 * h + bob, .20 * h)
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .06), shoulderY - .38 * h + bob, .05 * h)
        } else {
          // Ignorar/aldeão trabalhando: varrer/ajeitar em ritmo curto.
          const sweep = strike * (right ? 1 : .55)
          wrist = put(s.p[5], origin, cos, sin, sign * .17 * h,
            shoulderY - (.46 - sweep * .10) * h + bob, (.40 + sweep * .10) * h)
          elbow = put(s.p[4], origin, cos, sin, sign * (shoulderX + .07), shoulderY - .36 * h + bob, .16 * h)
        }
        if (blend > 0) {
          // Balanço de braço oposto à perna do mesmo lado; quem segura
          // ferramenta/carga é puxado de volta pelo peso da pose abaixo.
          const swing = (right ? -armSwing : armSwing)
          const elbowSwing = put(s.p[10], origin, cos, sin,
            sign * (shoulderX + .02),
            shoulderY - .35 * h * Math.cos(swing) + bob,
            Math.sin(swing) * .35 * h)
          const wristSwing = put(s.p[11], origin, cos, sin,
            sign * (shoulderX + .03),
            shoulderY - (.35 + .32 * .92) * h + bob,
            Math.sin(swing * .62) * .32 * h + .03)
          elbow.lerp(elbowSwing, blend)
          wrist.lerp(wristSwing, blend)
        }
        if (still > 0) {
          // Escuta/despedida: braços descem ao repouso ao lado do corpo.
          elbow.lerp(put(s.p[12], origin, cos, sin,
            sign * (shoulderX + .02), shoulderY - .35 * h + bob, .01), still * .92)
          wrist.lerp(put(s.p[13], origin, cos, sin,
            sign * (shoulderX + .03), shoulderY - .64 * h + bob, .04), still * .92)
        }
        // Mão presa à ferramenta/carga (rodada 12): o peso da pose
        // puxa cotovelo/pulso para o alvo do conjunto — andando, no
        // repouso social e no odre do pastor trabalhando. Braço livre
        // (peso baixo) continua balançando/gesticulando.
        const carryWeight = right ? carry.rightArmWeight : carry.leftArmWeight
        if (carryWeight > 0) {
          elbow.lerp(put(s.p[12], origin, cos, sin,
            (right ? carry.rightElbowX : carry.leftElbowX) * h,
            (right ? carry.rightElbowY : carry.leftElbowY) * h + bob,
            (right ? carry.rightElbowZ : carry.leftElbowZ) * h), carryWeight)
          wrist.lerp(put(s.p[13], origin, cos, sin,
            (right ? carry.rightWristX : carry.leftWristX) * h,
            (right ? carry.rightWristY : carry.leftWristY) * h + bob,
            (right ? carry.rightWristZ : carry.leftWristZ) * h), carryWeight)
        }
        if (rest.sit > 0) {
          elbow.lerp(put(s.p[12], origin, cos, sin,
            sign * (shoulderX + .08), shoulderY - .30 * h + bob, .10 * h),
            rest.sit * .95)
          wrist.lerp(put(s.p[13], origin, cos, sin,
            sign * rest.handSpread * h, rest.handY * h, rest.handZ * h),
            rest.sit * .95)
        }
        // Mão direita erguida e sustentada na despedida pesada.
        const raise = right ? social.armRaise * (1 - blend) : 0
        if (raise > 0) {
          elbow.lerp(put(s.p[12], origin, cos, sin,
            sign * (shoulderX + .10), shoulderY - .16 * h + bob, .12 * h), raise)
          wrist.lerp(put(s.p[13], origin, cos, sin,
            sign * (shoulderX + .17), shoulderY + .30 * h + bob, .17 * h), raise)
        }
        segment("upperArm", i * PER_NEIGHBOR.upperArm + side, shoulder, elbow, limbR * .82)
        segment("lowerArm", i * PER_NEIGHBOR.lowerArm + side, elbow, wrist, limbR * .68)
        // Punho/faixa de pulso (instância extra de lowerArm).
        s.p[12].copy(elbow).lerp(wrist, .74)
        segment("lowerArm", i * PER_NEIGHBOR.lowerArm + side + 2,
          s.p[12], wrist, limbR * .80)
        // Palma + dedos simples (rodada 14): fecham na ferramenta/
        // carga da rotina, abrem no aceno/despedida.
        const curl = rest.sit > .5 ? .15
          : raise > .3 ? .05
          : neighbor.routine === "trabalhar" ? .8 : .3
        s.handDir.copy(wrist).sub(elbow).normalize()
        s.handRight.set(cos, 0, -sin)
        s.handNormal.crossVectors(s.handRight, s.handDir).normalize()
        const handSlot = i * PER_NEIGHBOR.lowerArm + 4 + side * 6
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
      // Prop e ferramenta do conjunto (rodada 12), direto da pose
      // pura: bigorna/bolsa, cesta, odre, lira, saco, feixe na caixa
      // `prop`; martelo/enxada/cajado/correia/alça no segmento `tool`.
      // No ponto de trabalho o prop fica no chão (sem bob do corpo);
      // carregado, acompanha o balanço.
      const propBob = bob * carry.propBobWeight
      put(s.p[7], origin, cos, sin,
        carry.propX * h, carry.propY * h + propBob, carry.propZ * h)
      setPart("prop", i * PER_NEIGHBOR.prop, s.p[7],
        s.b.set(carry.propScaleX, carry.propScaleY, carry.propScaleZ)
          .multiplyScalar(h),
        undefined, carry.propRotX, carry.propRotZ, bodyYaw)
      if (carry.toolRadius > 0) {
        const toolBobA = carry.toolAY <= 0 ? 0 : bob
        const toolBobB = carry.toolBY <= 0 ? 0 : bob
        segment("tool", i * PER_NEIGHBOR.tool,
          put(s.p[8], origin, cos, sin,
            carry.toolAX * h, carry.toolAY * h + toolBobA, carry.toolAZ * h),
          put(s.p[9], origin, cos, sin,
            carry.toolBX * h, carry.toolBY * h + toolBobB, carry.toolBZ * h),
          carry.toolRadius * h)
      } else {
        put(s.a, origin, cos, sin, 0, -1, 0)
        setPart("tool", i * PER_NEIGHBOR.tool, s.a, s.b.set(0, 0, 0))
      }
    }

    for (const part of PARTS) {
      const mesh = meshes.current[part]
      if (mesh) mesh.instanceMatrix.needsUpdate = true
    }
  })

  const count = (part: Part) => Math.max(1, neighbors.length * PER_NEIGHBOR[part])
  const ref = (part: Part) => (node: InstancedMesh | null) => {
    if (!node) return
    meshes.current[part] = node
    // Matrizes reescritas todo frame (animação dos corpos): uso
    // dinâmico avisa o driver p/ não tratar o buffer como estático
    // e realocar a cada upload. Sem mudança visual (Agente 1).
    node.instanceMatrix.setUsage(DynamicDrawUsage)
    // Sem frustum culling (Agente 1): a boundingSphere do
    // InstancedMesh nasce no spawn e nunca é refeita — vizinho que
    // andou p/ longe da aldeia sumia com todas as peças quando a
    // esfera velha saía do quadro. Grupo espalhado quase nunca
    // seria cortado; recalcular por frame é CPU à toa.
    node.frustumCulled = false
  }
  const std = { roughness: .96 }
  return (
    // Grupo inteiro noCollision (Agente 1): idem família —
    // torso/saia/cabeça/cabelo/barba/prop sem a marca entravam na
    // grade estática do SceneCollision com bounds da pose
    // inicial e só colidiam perto dos postos da aldeia.
    <group name="Vizinhos_Figurantes" userData={{ noCollision: true }}>
      <instancedMesh ref={ref("shadow")} args={[undefined, undefined, count("shadow")]}
        renderOrder={1} userData={{ noCollision: true }}>
        <circleGeometry args={[1, 20]} />
        <meshBasicMaterial color="#1a120b" transparent opacity={.28} depthWrite={false} />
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
      <instancedMesh ref={ref("prop")} args={[undefined, undefined, count("prop")]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...std} roughness={1} />
      </instancedMesh>
    </group>
  )
}
