import { useEffect, useMemo, useRef, type RefObject } from "react"
import { useFrame } from "@react-three/fiber"
import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, Vector3 } from "three"
import { solveTwoBoneLeg } from "../animals/ik"
import { humanPose } from "../humans/pose"
import { humanStride, sampleHumanFoot } from "../humans/gait"
import type { HumanDesign } from "../humans/types"
import {
  createNoeWorkState, stepNoeWork, type NoeWorkInput,
} from "./player-work"
import {
  NOE_WARDROBE, noeHemBand, noeSandalStrap, noeSashBand,
} from "./player-wardrobe"
import {
  buildNoeFaceGeometry, buildNoeHandGeometry, buildNoeHeadGeometry,
  expressionForBeat,
} from "./player-face"
import {
  FAMILY_BUILDS, createPostureOut, designWithBuild, writePosture,
} from "./player-build"
import {
  createRestAnim, createRestPoseOut, stepRest, writeRestPose,
  type InsideRound, type RestCue, type RestPosture, type RestState,
} from "./player-rest"
import {
  createDomesticAnim, createDomesticPoseOut, stepDomestic,
  writeDomesticPose, type DomesticCue, type DomesticInput,
} from "./player-domestic"
import {
  createPreachingAnim, createPreachingPoseOut, stepPreaching,
  writePreachingPose, type PreachingInput,
} from "./player-preaching"
import {
  createCalloutAnim, createCalloutPoseOut, stepCallout,
  writeAvatarCalloutInput, writeCalloutPose,
  type AvatarCalloutCue, type CalloutInput, type CalloutKind,
} from "./player-callout"
import { clamp01 } from "./player-math"
import { contactShadowPose } from "./player-movement"

/**
 * Avatar leve do Noé para a cena da arca.
 *
 * Reutiliza as peças puras do sistema humano do laboratório (design, gait,
 * pose e IK de duas articulações), mas não o componente `Human`: ele é
 * acoplado a um caminho circular e ao `terrainHeight` do mundo procedural,
 * e brigaria com a posição/colisão do jogador. Aqui quem manda é a
 * velocidade real medida pelo `NoePlayer` (m/s), então os pés acompanham
 * o deslocamento — inclusive param quando o jogador encosta numa parede.
 *
 * Custo: ~20 meshes simples, zero alocação por frame.
 *
 * Rodada 10: gestos de trabalho por props (player-work.ts) — coletar
 * madeira, carregar feixe/pote, trabalhar módulo, entregar e
 * alimentar. Cajado e pomo são reaproveitados como
 * ferramenta/carga/cesto (ou cajado apoiado ao alimentar): nenhum
 * mesh novo, nenhum draw call novo. Sem prop `work`, ocioso.
 *
 * Rodada 13: figurino (player-wardrobe.ts, OFICIOS §10) por cor de
 * vértice nas geometrias existentes — faixa diagonal de lã tingida no
 * torso, barra gasta na saia, tiras de couro na sandália. Nenhum mesh
 * novo.
 *
 * Rodada 15: idade/porte (player-build.ts) — idoso vigoroso: altura
 * e passada de adulto, inclinação de tronco pequena que diminui ao
 * andar/correr, ombros/cabeça um fio à frente. Sem mesh novo.
 *
 * Rodada 14: rosto e mãos de perto (player-face.ts) — olhos,
 * sobrancelhas e boca fundidos no mesh que era só o nariz, nariz
 * fundido no crânio, dedos fundidos na geometria das mãos.
 * Expressão só por sobrancelha/boca e só com `beat` declarado:
 * o mesh das feições desloca/escala um fio. Nenhum mesh novo.
 *
 * Rodada 16: cansaço e descanso (player-rest.ts) — ombro/passo/
 * cabeça pelo descanso nomeado e pela ronda; sentar na vigília ou
 * com `restPose` declarado, só parado (andar levanta). Sem props,
 * neutro exato. Nenhum mesh novo.
 *
 * Rodada 17: refeição e oração doméstica (player-domestic.ts) —
 * sentado à mesa nas rondas de refeição ou por cue, pomo vira
 * tigela e cajado o pão na mão direita; oração quieta de mãos
 * juntas baixas nos beats 10/17/18 ou por cue. Andar levanta da
 * mesa; trabalho ativo vence o momento. Nenhum mesh novo.
 *
 * Rodada 18: pregação (player-preaching.ts) — gesto sóbrio de
 * advertência aos vizinhos nos beats da obra (3–9), cajado
 * plantado na direita e esquerda aberta gesticulando com pausas
 * entre frases. Sem fala gerada, sem púlpito; andar/trabalhar
 * desfaz o gesto. Nenhum mesh novo.
 *
 * Rodada 23: chamada curta (player-callout.ts) — boca em sílabas
 * e cabeça erguida como gesto visual, sem dublagem afirmada;
 * cue só com beat declarado na faixa. Nenhum mesh novo.
 */

export interface PlayerMotion {
  /** Velocidade horizontal real do jogador, em m/s (já suavizada). */
  speed: number
  /** Yaw da cabeça (rad, relativo ao corpo) para olhar a porta da arca. */
  doorYaw: number
  /** Peso 0..1 do olhar para a porta; 0 longe dela. */
  doorWeight: number
  /** Aceleração longitudinal real (m/s², suavizada) p/ spring secundário. */
  accel: number
  /** Velocidade de virada do corpo (rad/s, suavizada). */
  turnRate: number
  /** Envelope 0..1 do gesto de empurrar/puxar a porta (por tempo, ver NoePlayer). */
  push: number
  /** Fase 0..1 do gesto da porta. */
  pushPhase: number
  /** +1 empurrando (abrindo), -1 puxando (fechando), inferido por alternância. */
  pushDir: number
  /** Peso 0..1 do agachamento de pouso (mola em NoePlayer). */
  land: number
  /** Peso 0..1 da pose de queda no ar (airbornePoseWeight). */
  air?: number
  /** Altura livre (m) sobre o chão de baixo; 0 no chão/sem leitura. */
  airHeight?: number
}

// Base bíblica (ver docs/BASE-BIBLICA.md, frente 9): Noé já idoso e
// vigoroso no relato (Gn 5:32; 7:6), barba/cabelo grisalhos, túnica
// simples de trabalhador — sem caricatura e sem detalhes que o texto
// não afirma. A família são 8 pessoas (esposa, Sem, Cam, Jafé e as três
// noras, sem nome no texto); quando entrarem como NPCs, nada de nomes
// inventados para esposa/noras.
const NOE_BUILD = FAMILY_BUILDS.noe
const NOE_DESIGN: HumanDesign = designWithBuild({
  id: "noe", label: "Noé",
  skin: "#b98262", hair: "#cfc8bd", // grisalho
  tunic: "#7a6248", trousers: "#5a4a38", accent: "#4a3826",
  height: 1, shoulderWidth: .40, hipWidth: .29, torsoLength: .60,
  upperArm: .35, lowerArm: .32, upperLeg: .46, lowerLeg: .46,
  stride: .60, cadence: 1.0, headScale: 1.0,
}, NOE_BUILD)

const UP = new Vector3(0, 1, 0)
const FORWARD = new Vector3(0, 0, 1)

function setSegment(
  mesh: Mesh | null,
  a: Vector3, b: Vector3,
  direction: Vector3, midpoint: Vector3,
  radiusScale = 1,
) {
  if (!mesh) return
  direction.copy(b).sub(a)
  const length = Math.max(.001, direction.length())
  midpoint.copy(a).add(b).multiplyScalar(.5)
  mesh.position.copy(midpoint)
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize())
  mesh.scale.set(radiusScale, length, radiusScale)
}

function endpoint(
  out: Vector3,
  start: Vector3, length: number, pitch: number, sideOffset = 0,
) {
  return out.set(
    start.x + sideOffset,
    start.y - Math.cos(pitch) * length,
    start.z + Math.sin(pitch) * length,
  )
}


const IDLE_WORK: NoeWorkInput = { action: "ocioso" }

export function NoeAvatar({
  motion, paused, work, beat, rest, round, vigil, restPose, domestic,
  preaching, callout, calloutCue,
}: {
  motion: RefObject<PlayerMotion>
  paused: boolean
  /** Ação de trabalho atual do núcleo (ref: sem re-render por frame). */
  work?: RefObject<NoeWorkInput>
  /** Beat narrativo declarado (1–19): expressão mínima; sem ele, neutro. */
  beat?: number | null
  /** Descanso nomeado do núcleo (ano dentro); padrão descansado. */
  rest?: RestState | null
  /** Ronda do ano dentro; na vigília, sentado conforme `vigil`. */
  round?: InsideRound | null
  /** Noé é o vigia desta noite (rodízio do núcleo). */
  vigil?: boolean
  /** Postura de descanso forçada pela cena; vence a derivação. */
  restPose?: RestPosture | null
  /**
   * Momento doméstico (refeição/oração); ausente deriva de
   * ronda/beat, "nenhum" desliga. Andar levanta da mesa.
   */
  domestic?: DomesticCue | null
  /**
   * Noé pregando/advertindo vizinhos (rodada 18): gesto só com
   * cue E beat 3–9 declarado — cue sozinho não liga (rodada
   * 22). Padrão desligado = neutro exato.
   */
  preaching?: boolean | null
  /** Chamada curta (rodada 23, legado); sem beat na faixa, não liga. */
  callout?: CalloutKind | null
  /** Cue atômico (rodada 27): cue+beat+id juntos; vence o legado. */
  calloutCue?: AvatarCalloutCue | null
}) {
  const design = NOE_DESIGN
  // Geometrias com cor de vértice do figurino (rodada 13): mesma
  // contagem de meshes/draw calls, detalhe só na cor.
  const wardrobeGeometries = useMemo(() => {
    const paint = (
      geo: BufferGeometry,
      colorAt: (x: number, y: number, z: number) => string,
    ) => {
      const pos = geo.getAttribute("position")
      const colors = new Float32Array(pos.count * 3)
      const c = new Color()
      for (let i = 0; i < pos.count; i++) {
        c.set(colorAt(pos.getX(i), pos.getY(i), pos.getZ(i)))
        colors.set([c.r, c.g, c.b], i * 3)
      }
      geo.setAttribute("color", new BufferAttribute(colors, 3))
      return geo
    }
    return {
      torso: paint(new CapsuleGeometry(.46, .46, 8, 12), (x, y) =>
        noeSashBand(x, y) ? NOE_WARDROBE.layerColor : design.tunic),
      skirt: paint(new CylinderGeometry(.20, .27, .52, 12, 1, true),
        (_x, y) => noeHemBand(y) ? NOE_WARDROBE.hemColor : design.tunic),
      foot: paint(new BoxGeometry(1, 1, 1), (x, y, z) =>
        noeSandalStrap(x, y, z) ? NOE_WARDROBE.strapColor
          : NOE_WARDROBE.sandalColor),
    }
  }, [design.tunic])
  // Rosto/mãos fundidos (rodada 14): geometrias nos meshes de sempre.
  const faceGeometries = useMemo(() => ({
    head: buildNoeHeadGeometry(design.skin),
    face: buildNoeFaceGeometry(design.skin, design.hair),
    handLeft: buildNoeHandGeometry(design.skin, 1),
    handRight: buildNoeHandGeometry(design.skin, -1),
  }), [design.skin, design.hair])
  // Geometria própria via prop não é descartada pelo R3F ao
  // desmontar (Mesh não tem dispose): sem cleanup, cada remontagem
  // da cena vazava os buffers do figurino/rosto/mãos na GPU.
  useEffect(() => () => {
    Object.values(wardrobeGeometries).forEach((geo) => geo.dispose())
    Object.values(faceGeometries).forEach((geo) => geo.dispose())
  }, [wardrobeGeometries, faceGeometries])
  const torso = useRef<Mesh>(null)
  const skirt = useRef<Mesh>(null)
  const belt = useRef<Mesh>(null)
  const hipMesh = useRef<Mesh>(null)
  const head = useRef<Group>(null)
  const upperLeg = useRef<(Mesh | null)[]>([])
  const lowerLeg = useRef<(Mesh | null)[]>([])
  const feet = useRef<(Mesh | null)[]>([])
  const upperArm = useRef<(Mesh | null)[]>([])
  const lowerArm = useRef<(Mesh | null)[]>([])
  const hands = useRef<(Mesh | null)[]>([])
  const staff = useRef<Mesh>(null)
  const staffKnob = useRef<Mesh>(null)
  const contactShadow = useRef<Mesh>(null)
  const shadowPose = useRef({ y: .012, scale: 1, opacity: .34 })
  const beard = useRef<Group>(null)
  const face = useRef<Mesh>(null)

  const anim = useRef({
    phase: 0, blend: 0, idleTime: 0, headYaw: 0,
    // Springs secundários (ângulo + velocidade): barba e barra da túnica.
    beardX: 0, beardVx: 0, beardZ: 0, beardVz: 0,
    skirtX: 0, skirtVx: 0, skirtZ: 0, skirtVz: 0,
    work: createNoeWorkState(),
    restAnim: createRestAnim(),
    domesticAnim: createDomesticAnim(0),
    preachingAnim: createPreachingAnim(),
    calloutAnim: createCalloutAnim(0),
  })
  const scratch = useRef({
    direction: new Vector3(), midpoint: new Vector3(),
    hip: new Vector3(), knee: new Vector3(), foot: new Vector3(),
    shoulder: new Vector3(), elbow: new Vector3(), wrist: new Vector3(),
    staffTip: new Vector3(), staffTop: new Vector3(), grip: new Vector3(),
    pushWrist: new Vector3(), pushElbow: new Vector3(),
    workElbow: new Vector3(), workWrist: new Vector3(),
    propA: new Vector3(), propB: new Vector3(),
    knobPos: new Vector3(),
    handDir: new Vector3(),
    posture: createPostureOut(),
    restPose: createRestPoseOut(),
    restCue: {} as RestCue,
    domesticPose: createDomesticPoseOut(),
    domesticInput: {} as DomesticInput,
    preachingPose: createPreachingPoseOut(),
    preachingInput: {} as PreachingInput,
    calloutPose: createCalloutPoseOut(),
    calloutInput: {} as CalloutInput,
  })

  const legX = design.hipWidth * .55
  const shoulderX = design.shoulderWidth * .55
  const baseHipHeight = design.upperLeg + design.lowerLeg - .045
  const torsoCenter = baseHipHeight + design.torsoLength * .52
  const shoulderY = baseHipHeight + design.torsoLength * .92
  const headY = shoulderY + .28 * design.headScale
  const limbRadius = .045 * design.height * NOE_BUILD.limbThickness
  const stride = humanStride(design)

  useFrame((_, delta) => {
    const dt = paused ? 0 : Math.min(delta, .05)
    const a = anim.current
    const speed = paused ? 0 : Math.max(0, motion.current?.speed ?? 0)
    // Pose de queda (Agente 1): no ar a passada desliga e o corpo
    // prepara o pouso — pernas escalonadas, braço livre de
    // equilíbrio, cajado fora do chão, barba/saia no vento da queda.
    const air = paused ? 0 : clamp01(motion.current?.air ?? 0)

    // Cansaço/descanso (rodada 16): andando não senta (levanta),
    // mas o passo encurta — fase pela distância com passada menor,
    // pé continua sem patinar.
    const sc = scratch.current
    // Refeição/oração doméstica (rodada 17): deriva de ronda/beat
    // quando ocioso; andando, o momento se desfaz (levanta da mesa).
    sc.domesticInput.cue = domestic
    sc.domesticInput.round = round
    sc.domesticInput.beat = beat
    sc.domesticInput.idle = (work?.current?.action ?? "ocioso") === "ocioso"
    stepDomestic(a.domesticAnim, sc.domesticInput, dt, speed > .25)
    const dom = writeDomesticPose(a.domesticAnim, sc.domesticPose)
    // Pregação (rodada 18): parado e sem trabalho; andar desfaz.
    sc.preachingInput.cue = preaching
    sc.preachingInput.beat = beat
    stepPreaching(a.preachingAnim, sc.preachingInput, dt,
      speed > .25 || (work?.current?.action ?? "ocioso") !== "ocioso")
    const preach = writePreachingPose(a.preachingAnim, sc.preachingPose)
    // Chamada curta (rodada 23): gesto visual, sem som afirmado.
    writeAvatarCalloutInput(sc.calloutInput, calloutCue, callout, beat)
    stepCallout(a.calloutAnim, sc.calloutInput, dt)
    const call = writeCalloutPose(a.calloutAnim, null, sc.calloutPose)
    sc.restCue.rest = rest
    sc.restCue.round = round
    sc.restCue.vigil = vigil
    sc.restCue.restPose = restPose
      ?? (dom.weight > .01 && a.domesticAnim.seatedTarget > 0
        ? "descansando" : null)
    stepRest(a.restAnim, sc.restCue, dt, speed > .25)
    const restPoseOut = writeRestPose(a.restAnim, sc.restPose)
    const sit = restPoseOut.sit
    // Fase avança pela distância percorrida: pé não patina.
    if (dt > 0) {
      a.phase = (a.phase + (speed * dt)
        / Math.max(.05, stride * restPoseOut.strideScale)) % 1
      a.idleTime += dt
    }
    // blend 0 = parado, 1 = andando; acima de ~4,5 m/s vira corrida.
    const targetBlend = clamp01(speed / 1.2)
    a.blend += (targetBlend - a.blend) * (dt > 0 ? 1 - Math.exp(-dt * 10) : 0)
    const blend = a.blend * (1 - air * .85)
    const run = clamp01((speed - 3.4) / 2.2) * (1 - air)

    // Gesto de trabalho (rodada 10): peso/pose do núcleo puro; pausa
    // congela (dt 0) e velocidade real derruba tarefa parada.
    const workState = stepNoeWork(
      a.work, work?.current ?? IDLE_WORK, dt, speed)
    const workWeight = workState.weight
    // Trabalho ativo vence o momento doméstico (não come trabalhando).
    const domWeight = dom.weight * (1 - workWeight)
    const preachWeight = preach.weight * (1 - workWeight)
      * (1 - domWeight)
    const walkPose = humanPose("walk", a.phase)
    const idlePose = humanPose("idle", a.idleTime * .5)
    const bodyY = MathUtils.lerp(idlePose.bodyY, walkPose.bodyY * (1 + run * .8), blend)
      * NOE_BUILD.bobScale * restPoseOut.bobScale + restPoseOut.breathBob
      + dom.breathBob * (1 - workWeight)
    // Postura da idade: inclinação pequena em repouso, menor andando
    // e quase nula correndo (vigoroso, não curvado).
    const posture = writePosture(
      NOE_BUILD, blend, run, scratch.current.posture)
    const bodyPitch = MathUtils.lerp(idlePose.bodyPitch, walkPose.bodyPitch, blend) + run * .14
      + posture.stoop * (1 - workWeight)
      + restPoseOut.stoopExtra + restPoseOut.sitPitch * (1 - domWeight * .6)
      + dom.torsoPitch * (1 - workWeight)
      + preach.torsoPitch * (1 - workWeight)
      + air * .18 * (1 - workWeight) // tronco prepara o pouso
    const bodyRoll = walkPose.bodyRoll * blend + restPoseOut.sway
    // Pouso absorvido (Agente 1): quadril desce até ~16 cm, tronco
    // inclina e os pés abrem um fio — joelho dobra porque o pé fica
    // plantado e o quadril baixa (IK abaixo). Sentado não agacha.
    const land = paused ? 0 : clamp01(motion.current?.land ?? 0)
    const landDrop = land * .16 * (1 - sit)
    const workBodyY = bodyY - workState.crouch * workWeight - landDrop
    const workPitch = bodyPitch + workState.lean * workWeight
      + land * .14 * (1 - workWeight) * (1 - sit)
    const armSwing = (1 + run * .45) * blend * NOE_BUILD.armSwingScale
      * restPoseOut.armSwingScale
    // Gesto da porta: curva de alcance (empurrar estende devagar seguindo a
    // folha; puxar alcança rápido e recolhe trazendo a folha).
    const push = paused ? 0 : clamp01(motion.current?.push ?? 0)
    const pushPhase = clamp01(motion.current?.pushPhase ?? 0)
    const pushDir = motion.current?.pushDir ?? 1
    const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c) }
    const reachCurve = pushDir > 0
      ? smooth((pushPhase - .08) / .67)
      : pushPhase < .3 ? smooth(pushPhase / .3) : 1 - smooth((pushPhase - .3) / .55) * .75
    const pushLean = push * reachCurve * (pushDir > 0 ? .17 : -.11)
    // Springs: alvo pela aceleração/virada/vento da corrida + balanço da
    // passada; integração semi-implícita, sem alocação.
    if (dt > 0) {
      const accel = MathUtils.clamp(motion.current?.accel ?? 0, -9, 9)
      const turn = MathUtils.clamp(motion.current?.turnRate ?? 0, -6, 6)
      const bob = Math.sin(a.phase * Math.PI * 4) * .05 * blend
      const spring = (x: number, v: number, target: number, stiff: number, damp: number) => {
        const nv = v + ((target - x) * stiff - v * damp) * dt
        return [x + nv * dt, nv] as const
      }
      ;[a.beardX, a.beardVx] = spring(a.beardX, a.beardVx,
        MathUtils.clamp(accel * .045 + speed * .022 + bob - air * .4, -.55, .55), 58, 6.5)
      ;[a.beardZ, a.beardVz] = spring(a.beardZ, a.beardVz,
        MathUtils.clamp(-turn * .09, -.4, .4), 58, 6.5)
      ;[a.skirtX, a.skirtVx] = spring(a.skirtX, a.skirtVx,
        MathUtils.clamp(accel * .06 + speed * .03 - bob - air * .45, -.6, .6), 42, 5.5)
      ;[a.skirtZ, a.skirtVz] = spring(a.skirtZ, a.skirtVz,
        MathUtils.clamp(-turn * .12, -.45, .45), 42, 5.5)
    }

    // Sentado, tudo acima do quadril desce junto (mesmos meshes).
    const sitDrop = baseHipHeight * (1 - restPoseOut.hipHeightScale)
    if (torso.current) {
      torso.current.position.set(0, torsoCenter + workBodyY - sitDrop, 0)
      torso.current.rotation.x = workPitch + pushLean
      torso.current.rotation.z = bodyRoll
    }
    if (skirt.current) {
      skirt.current.position.set(0, baseHipHeight + .02 + workBodyY - sitDrop, 0)
      skirt.current.rotation.x = bodyPitch * .55 + a.skirtX
      skirt.current.rotation.z = bodyRoll * .7 + a.skirtZ
      const flare = 1 + Math.abs(a.skirtX) * .18 + run * .06
      skirt.current.scale.set(flare, 1, flare)
    }
    if (hipMesh.current)
      hipMesh.current.position.y = baseHipHeight + .03 + workBodyY - sitDrop
    if (belt.current) {
      belt.current.position.set(0, baseHipHeight + .14 + workBodyY - sitDrop, 0)
      belt.current.rotation.x = Math.PI / 2 + bodyPitch
    }
    if (head.current) {
      head.current.position.set(0, headY + workBodyY - sitDrop, .01 + posture.headForward * (1 - workWeight) + workState.lean * workWeight * .14)
      head.current.rotation.x = MathUtils.lerp(idlePose.headPitch, walkPose.headPitch, blend) - run * .05
        + workState.headPitch * workWeight
        + restPoseOut.headPitchExtra
        + restPoseOut.sitHeadPitch * (1 - domWeight * .65)
        + restPoseOut.dozeNod * (1 - domWeight)
        + dom.headPitch * (1 - workWeight)
        + preach.headPitch * (1 - workWeight)
        + air * .28 // olho no chão que vem
      // Perto da porta, a cabeça (não o corpo) vira para ela: dica do E.
      const doorTarget = (motion.current?.doorYaw ?? 0)
        * Math.max(motion.current?.doorWeight ?? 0, push)
        * (1 - workWeight) + workState.headYaw * workWeight
      a.headYaw += (doorTarget + restPoseOut.vigilYaw
        * (1 - Math.max(motion.current?.doorWeight ?? 0, push))
        + dom.headYaw * (1 - workWeight)
          * (1 - Math.max(motion.current?.doorWeight ?? 0, push))
        + preach.headYaw * (1 - workWeight)
          * (1 - Math.max(motion.current?.doorWeight ?? 0, push))
        - a.headYaw) * (dt > 0 ? 1 - Math.exp(-dt * 6) : 0)
      head.current.rotation.y = a.headYaw
    }
    if (beard.current) {
      beard.current.rotation.x = a.beardX
      beard.current.rotation.z = a.beardZ
    }
    // Expressão mínima do beat declarado: feições sobem/descem um
    // fio e a boca alarga/abre um fio — sem beat, tudo neutro.
    if (face.current) {
      const expr = expressionForBeat(beat)
      face.current.position.y = (expr.browRaise + call.browRaise) * .6
      face.current.scale.set(
        1 + expr.mouthCurve * .05 * (1 - call.weight),
        1 + Math.max(expr.mouthOpen, call.mouthOpen) * 8, 1)
    }

    const s = scratch.current
    for (let side = 0; side < 2; side++) {
      const right = side === 1
      const sign = right ? -1 : 1
      const sample = sampleHumanFoot(design, a.phase, right)
      // Amplitude cresce com blend/corrida; parado, pés juntos no chão.
      // No ar: pernas escalonadas p/ pousar (direita atrás, esquerda
      // à frente e mais baixa), joelho dobra pelo IK.
      const footZ = MathUtils.lerp(
        sample.z * blend * (1 + run * .35) * (1 - sit)
          + restPoseOut.sitFootZ * sit,
        right ? -.20 : .14, air * (1 - sit))
      const footY = MathUtils.lerp(
        sample.y * blend * (1 + run * .6)
          * restPoseOut.stepLiftScale * (1 - sit),
        right ? .16 : .05, air * (1 - sit))
      const solution = solveTwoBoneLeg(
        { y: baseHipHeight + bodyY - landDrop - sitDrop, z: 0 },
        { y: footY, z: footZ },
        design.upperLeg,
        design.lowerLeg,
      )
      s.hip.set(sign * legX, baseHipHeight + bodyY - landDrop - sitDrop, 0)
      s.knee.set(sign * (legX + land * .03), solution.knee.y, solution.knee.z)
      s.foot.set(sign * (legX + land * .05), solution.foot.y, solution.foot.z)
      setSegment(upperLeg.current[side], s.hip, s.knee, s.direction, s.midpoint)
      setSegment(lowerLeg.current[side], s.knee, s.foot, s.direction, s.midpoint)

      const foot = feet.current[side]
      if (foot) {
        foot.position.copy(s.foot)
        foot.position.z += .055
        foot.rotation.x = (sample.planted || blend < .1 ? 0 : -.14 - run * .2)
          - air * .45 // ponta do pé p/ baixo, procurando o chão
      }

      const armPose = right ? walkPose.rightArm : walkPose.leftArm
      const swing = armPose[0] * armSwing
      s.shoulder.set(sign * shoulderX, shoulderY - posture.shoulderDrop
        - restPoseOut.shoulderDropExtra + bodyY - landDrop - sitDrop,
        posture.headForward * .5)
      if (right) {
        // Cajado na mão direita: a ponta apoia no ritmo do pé esquerdo
        // (oposto), então planta e levanta junto da passada, sem patinar.
        // Correndo, cajado plantado tropeçaria/cliparia no chão: ele sobe
        // e é carregado inclinado, como lança, e volta ao parar de correr.
        const leftFoot = sampleHumanFoot(design, a.phase, false)
        const tipZ = MathUtils.lerp(.14, leftFoot.z * (1 + run * .2), blend)
          - air * .22
        const tipY = leftFoot.y * blend + run * .38 + air * .55
        s.staffTip.set(-.36, tipY, tipZ - run * .1)
        s.staffTop.set(-.30, 1.58 + bodyY - landDrop * .7 + run * .1, tipZ * .35 - run * .45)
        // Segmento/pomo são aplicados depois do loop, já misturados
        // com o prop de trabalho (mesmos meshes, sem draw call novo).
        // Mão agarra o cajado a ~60% da altura; cotovelo para fora/baixo.
        s.grip.copy(s.staffTip).lerp(s.staffTop, .58)
        s.elbow.copy(s.shoulder).lerp(s.grip, .5)
        s.elbow.x -= .13; s.elbow.y -= .10
        s.wrist.copy(s.grip)
      } else {
        endpoint(s.elbow, s.shoulder, design.upperArm, swing, sign * .018)
        endpoint(s.wrist, s.elbow, design.lowerArm, swing * .62 - .08 - run * .35, sign * .012)
        if (air > 0) {
          // Braço livre abre p/ o lado e sobe: equilíbrio na queda.
          s.elbow.lerp(s.pushElbow.set(
            s.shoulder.x + .34, s.shoulder.y - .10, -.06), air)
          s.wrist.lerp(s.pushWrist.set(
            s.shoulder.x + .58, s.shoulder.y + .12, -.14), air)
        }
        if (push > 0) {
          // Braço livre alcança a folha na direção da porta (doorYaw):
          // palma à frente do peito, cotovelo baixo/fora, sem soltar o cajado.
          const yaw = motion.current?.doorYaw ?? 0
          const reach = .34 + reachCurve * .30
          s.pushWrist.set(
            s.shoulder.x + Math.sin(yaw) * reach,
            shoulderY + bodyY - landDrop - .06 + reachCurve * .05,
            Math.cos(yaw) * reach,
          )
          s.pushElbow.copy(s.shoulder).lerp(s.pushWrist, .48)
          s.pushElbow.x += .10
          s.pushElbow.y -= .16 - reachCurve * .05
          s.elbow.lerp(s.pushElbow, push)
          s.wrist.lerp(s.pushWrist, push)
        }
      }
      if (sit > 0) {
        s.elbow.lerp(s.pushElbow.set(
          sign * (shoulderX + .08), shoulderY - .30 + bodyY - sitDrop, .10),
          sit * .95)
        s.wrist.lerp(s.pushWrist.set(
          sign * restPoseOut.handSpread, restPoseOut.handY,
          restPoseOut.handZ), sit * .95)
      }
      if (workWeight > .001) {
        // Braços do gesto de trabalho misturam sobre andar/repouso e
        // sobre o gesto da porta (trabalho manda quando está ativo).
        if (right) {
          s.workElbow.set(workState.rightElbowX, workState.rightElbowY + workBodyY * .5, workState.rightElbowZ)
          s.workWrist.set(workState.rightWristX, workState.rightWristY + workBodyY * .5, workState.rightWristZ)
        } else {
          s.workElbow.set(workState.leftElbowX, workState.leftElbowY + workBodyY * .5, workState.leftElbowZ)
          s.workWrist.set(workState.leftWristX, workState.leftWristY + workBodyY * .5, workState.leftWristZ)
        }
        s.elbow.lerp(s.workElbow, workWeight)
        s.wrist.lerp(s.workWrist, workWeight)
      }
      if (domWeight > 0) {
        // Mesa/oração: esquerda na tigela ou junto da direita;
        // direita leva o pão à boca ou descansa junto da esquerda.
        s.workElbow.set(
          right ? dom.rightElbowX : dom.leftElbowX,
          (right ? dom.rightElbowY : dom.leftElbowY) + bodyY,
          right ? dom.rightElbowZ : dom.leftElbowZ)
        s.workWrist.set(
          right ? dom.rightHandX : dom.leftHandX,
          (right ? dom.rightHandY : dom.leftHandY) + bodyY,
          right ? dom.rightHandZ : dom.leftHandZ)
        s.elbow.lerp(s.workElbow, domWeight * .95)
        s.wrist.lerp(s.workWrist, domWeight * .95)
      }
      if (preachWeight > 0) {
        // Esquerda aberta gesticula; direita firme no cajado plantado.
        s.workElbow.set(
          right ? preach.rightElbowX : preach.leftElbowX,
          (right ? preach.rightElbowY : preach.leftElbowY) + bodyY,
          right ? preach.rightElbowZ : preach.leftElbowZ)
        s.workWrist.set(
          right ? preach.rightHandX : preach.leftHandX,
          (right ? preach.rightHandY : preach.leftHandY) + bodyY,
          right ? preach.rightHandZ : preach.leftHandZ)
        s.elbow.lerp(s.workElbow, preachWeight * .95)
        s.wrist.lerp(s.workWrist, preachWeight * .95)
      }
      setSegment(upperArm.current[side], s.shoulder, s.elbow, s.direction, s.midpoint)
      setSegment(lowerArm.current[side], s.elbow, s.wrist, s.direction, s.midpoint)
      const hand = hands.current[side]
      if (hand) {
        hand.position.copy(s.wrist)
        // Dedos acompanham a direção do antebraço (+z local da mão).
        s.handDir.copy(s.wrist).sub(s.elbow).normalize()
        hand.quaternion.setFromUnitVectors(FORWARD, s.handDir)
      }
    }
    // Cajado/pomo: normal na mão; trabalhando, viram ferramenta,
    // carga ou cesto (alimentar: cajado apoiado, pomo é o cesto).
    s.pushWrist.copy(s.staffTop) // topo normal do cajado, p/ o pomo
    s.propA.set(workState.propAX, workState.propAY, workState.propAZ)
    s.propB.set(workState.propBX, workState.propBY, workState.propBZ)
    s.staffTip.lerp(s.propA, workWeight)
    s.staffTop.lerp(s.propB, workWeight)
    if (domWeight > 0) {
      // Mesmos meshes: cajado vira o pão curto na mão direita e o
      // pomo a tigela achatada na esquerda (somem na oração, onde
      // bowl/bread têm escala zero).
      s.propA.set(dom.breadX - dom.breadScale, dom.breadY + bodyY, dom.breadZ)
      s.propB.set(dom.breadX + dom.breadScale, dom.breadY + bodyY, dom.breadZ)
      s.staffTip.lerp(s.propA, domWeight)
      s.staffTop.lerp(s.propB, domWeight)
    }
    if (preachWeight > 0) {
      s.propA.set(preach.staffTipX, preach.staffTipY, preach.staffTipZ)
      s.propB.set(preach.staffTopX, preach.staffTopY + bodyY,
        preach.staffTopZ)
      s.staffTip.lerp(s.propA, preachWeight)
      s.staffTop.lerp(s.propB, preachWeight)
    }
    setSegment(staff.current, s.staffTip, s.staffTop, s.direction, s.midpoint,
      MathUtils.lerp(
        MathUtils.lerp(1, workState.propRadiusScale, workWeight),
        dom.breadScale * 14, domWeight))
    if (staffKnob.current) {
      s.knobPos.set(workState.knobX, workState.knobY, workState.knobZ)
      staffKnob.current.position.copy(s.pushWrist).lerp(s.knobPos, workWeight)
      if (domWeight > 0)
        staffKnob.current.position.lerp(
          s.knobPos.set(dom.bowlX, dom.bowlY + bodyY, dom.bowlZ), domWeight)
      staffKnob.current.scale.set(
        MathUtils.lerp(
          MathUtils.lerp(.045, workState.knobScaleX, workWeight),
          dom.bowlScaleX * .5, domWeight),
        MathUtils.lerp(
          MathUtils.lerp(.055, workState.knobScaleY, workWeight),
          dom.bowlScaleY * .5, domWeight),
        MathUtils.lerp(
          MathUtils.lerp(.045, workState.knobScaleZ, workWeight),
          dom.bowlScaleZ * .5, domWeight),
      )
    }
    // Sombra de contato: disco translúcido, sem shadow map novo;
    // encolhe/clareia correndo e, na queda, fica no solo difundindo
    // (contactShadowPose) em vez de flutuar presa aos pés.
    if (contactShadow.current) {
      const pose = contactShadowPose(
        motion.current.airHeight ?? 0, run, shadowPose.current)
      contactShadow.current.position.y = pose.y
      contactShadow.current.scale.set(pose.scale, pose.scale * .78, 1)
      const mat = contactShadow.current.material as MeshBasicMaterial
      mat.opacity = pose.opacity
    }
  })

  return (
    <group name="Noe_Avatar">
      {/* Sombra de contato sob os pés: é a sombra do Noé — o shadow
          map da cena é estático e personagem móvel projetando nele
          congelava a sombra no ponto do último refresh. */}
      <mesh ref={contactShadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, .012, .02]}
        renderOrder={1} userData={{ noCollision: true }}>
        <circleGeometry args={[.44, 24]} />
        <meshBasicMaterial color="#1a120b" transparent opacity={.34} depthWrite={false} />
      </mesh>
      {/* Cajado */}
      <mesh ref={staff} userData={{ noCollision: true }}>
        <cylinderGeometry args={[.020, .026, 1, 7]} />
        <meshStandardMaterial color="#5d422a" roughness={1} />
      </mesh>
      <mesh ref={staffKnob} scale={[.045, .055, .045]} userData={{ noCollision: true }}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#4a3320" roughness={1} />
      </mesh>
      {/* Túnica */}
      <mesh ref={torso} geometry={wardrobeGeometries.torso}
        scale={[design.shoulderWidth, design.torsoLength, NOE_BUILD.torsoDepth]}>
        <meshStandardMaterial vertexColors roughness={.96} />
      </mesh>
      {/* Saia da túnica até abaixo do joelho; pernas aparecem ao andar */}
      <mesh ref={skirt} geometry={wardrobeGeometries.skirt}>
        <meshStandardMaterial vertexColors roughness={.98} side={DoubleSide} />
      </mesh>
      {/* Cinto */}
      <mesh ref={belt} scale={[1, 1, .72]}>
        <torusGeometry args={[.185, .028, 8, 20]} />
        <meshStandardMaterial color={design.accent} roughness={1} />
      </mesh>
      {/* Quadril */}
      <mesh ref={hipMesh} position={[0, baseHipHeight + .03, 0]} scale={[design.hipWidth, .16, .22]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color={design.trousers} roughness={1} />
      </mesh>

      <group ref={head}>
        {/* Crânio com nariz fundido, cor de vértice (rodada 14) */}
        <mesh geometry={faceGeometries.head}>
          <meshStandardMaterial vertexColors roughness={.92} />
        </mesh>
        {/* Cabelo grisalho */}
        <mesh position={[0, .07, -.025]} scale={[.168, .08, .17]}>
          <sphereGeometry args={[1, 10, 6]} />
          <meshStandardMaterial color={design.hair} roughness={1} />
        </mesh>
        {/* Barba longa grisalha, com pivô no queixo p/ spring secundário */}
        <group ref={beard} position={[0, -.04, .09]}>
          <mesh position={[0, -.13, -.015]} rotation={[.18, 0, 0]} scale={[.115, .24, .09]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color={design.hair} roughness={1} />
          </mesh>
        </group>
        {/* Olhos, sobrancelhas e boca fundidos (rodada 14); era o
            mesh do nariz — expressão desloca/escala um fio. */}
        <mesh ref={face} geometry={faceGeometries.face}>
          <meshStandardMaterial vertexColors roughness={.95} />
        </mesh>
      </group>

      {[0, 1].map((side) => (
        <group key={`leg-${side}`}>
          <mesh ref={(node) => { upperLeg.current[side] = node }}>
            <cylinderGeometry args={[limbRadius, limbRadius * .92, 1, 7]} />
            <meshStandardMaterial color={design.trousers} roughness={1} />
          </mesh>
          <mesh ref={(node) => { lowerLeg.current[side] = node }}>
            <cylinderGeometry args={[limbRadius * .88, limbRadius * .78, 1, 7]} />
            <meshStandardMaterial color={design.skin} roughness={.96} />
          </mesh>
          <mesh ref={(node) => { feet.current[side] = node }}
            geometry={wardrobeGeometries.foot} scale={[.10, .07, .18]}>
            <meshStandardMaterial vertexColors roughness={1} />
          </mesh>
        </group>
      ))}

      {[0, 1].map((side) => (
        <group key={`arm-${side}`}>
          <mesh ref={(node) => { upperArm.current[side] = node }}>
            <cylinderGeometry args={[limbRadius * .82, limbRadius * .74, 1, 7]} />
            <meshStandardMaterial color={design.tunic} roughness={.96} />
          </mesh>
          <mesh ref={(node) => { lowerArm.current[side] = node }}>
            <cylinderGeometry args={[limbRadius * .70, limbRadius * .62, 1, 7]} />
            <meshStandardMaterial color={design.skin} roughness={.94} />
          </mesh>
          {/* Mão com palma e dedos fundidos (rodada 14) */}
          <mesh ref={(node) => { hands.current[side] = node }}
            geometry={side === 0 ? faceGeometries.handLeft : faceGeometries.handRight}>
            <meshStandardMaterial vertexColors roughness={.94} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
