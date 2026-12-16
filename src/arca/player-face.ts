import { BufferAttribute, BufferGeometry, CapsuleGeometry, Color, SphereGeometry } from "three"
import { mergeGeometries } from "./merge-geometries"
import { clamp } from "./player-math"

/**
 * Rostos e mãos legíveis de perto (rodada 14, frente 2).
 *
 * Até a rodada 13 a cabeça era uma esfera com cabelo/barba (e nariz
 * só no Noé) e a mão da família/vizinhos nem existia — o antebraço
 * terminava no punho. De perto, ninguém tinha olho. Agora:
 *
 * - Olhos, sobrancelhas, nariz e boca são instâncias extras do
 *   InstancedMesh `beard` que já existe (esfera unitária): família e
 *   vizinhos continuam em 13 draw calls. No Noé, as feições são
 *   geometria fundida com cor de vértice nos meshes que já existem
 *   (crânio e o antigo mesh do nariz): nenhum mesh novo.
 * - Palma + 4 dedos + polegar são instâncias extras do `lowerArm`
 *   (cilindro unitário) na família/vizinhos; no Noé, dedos fundidos
 *   na geometria da mão que já existe. Dedos simples, sem unha nem
 *   articulação desenhada: leitura de perto, não retrato.
 * - Expressão só por sobrancelha e boca mínima, e só nos beats
 *   declarados de docs/NARRATIVA.md §3 (1–19). Sem beat, neutro.
 *   Nada de caricatura: os deslocamentos são milímetros, e nenhum
 *   beat vira careta — o beat 18 (aliança) é paz contida, não
 *   sorriso de comercial; o beat 10 (porta fechada) é silêncio
 *   grave, não choro desenhado. A expressão é leitura visual (E),
 *   não afirmação sobre o que a pessoa sentiu (o texto não diz).
 *
 * Coordenadas do rosto: metros locais da cabeça (x direita da
 * pessoa, y cima, z frente), origem no centro da esfera da cabeça
 * (raios .16/.20/.16). As feições sentam sobre a superfície frontal
 * sem flutuar nem afundar: z calculado da elipse no (x, y) de cada
 * uma, com folga pequena para a esfera da feição respirar.
 */

export interface FaceExpression {
  /** Sobe (+) / desce (−) a sobrancelha, em metros. Faixa ±.008. */
  browRaise: number
  /** Inclinação da sobrancelha (rad): + = ponta interna desce (grave). */
  browAngle: number
  /** Curva da boca −1..1: + leve para cima, − leve para baixo. */
  mouthCurve: number
  /** Abertura mínima da boca, em metros. Faixa 0...006. */
  mouthOpen: number
}

export const NEUTRAL_EXPRESSION: FaceExpression = {
  browRaise: 0, browAngle: 0, mouthCurve: 0, mouthOpen: 0,
}


/** Trava qualquer expressão na faixa sóbria (sem caricatura). */
export function clampExpression(e: FaceExpression): FaceExpression {
  return {
    browRaise: clamp(e.browRaise, -.008, .008),
    browAngle: clamp(e.browAngle, -.16, .16),
    mouthCurve: clamp(e.mouthCurve, -1, 1),
    mouthOpen: clamp(e.mouthOpen, 0, .006),
  }
}

/**
 * Expressão por beat declarado (NARRATIVA §3). Beat fora de 1–19 ou
 * ausente = neutro: expressão não aparece por conta própria, só
 * quando a cena declara o momento. Valores pequenos de propósito —
 * de longe somem, de perto leem.
 */
const BEAT_EXPRESSIONS: Record<number, FaceExpression> = {
  // 1 Prólogo: terra cheia de violência — gravidade contida.
  1: { browRaise: -.004, browAngle: .10, mouthCurve: -.35, mouthOpen: 0 },
  // 2 O chamado: atenção, sobrancelha sobe um pouco.
  2: { browRaise: .006, browAngle: -.04, mouthCurve: 0, mouthOpen: .002 },
  // 3–7 Obra/estoque: esforço sereno, quase neutro.
  3: { browRaise: -.002, browAngle: .05, mouthCurve: -.1, mouthOpen: 0 },
  4: { browRaise: -.002, browAngle: .05, mouthCurve: -.1, mouthOpen: 0 },
  5: { browRaise: -.002, browAngle: .05, mouthCurve: -.1, mouthOpen: 0 },
  6: { browRaise: -.002, browAngle: .05, mouthCurve: -.1, mouthOpen: 0 },
  7: { browRaise: -.002, browAngle: .05, mouthCurve: -.1, mouthOpen: 0 },
  // 8 Eles vêm: assombro quieto.
  8: { browRaise: .008, browAngle: -.06, mouthCurve: .1, mouthOpen: .004 },
  // 9 Última chamada: peso da despedida (tom, não careta).
  9: { browRaise: .002, browAngle: .08, mouthCurve: -.45, mouthOpen: 0 },
  // 10 Porta fechada por Deus: silêncio grave.
  10: { browRaise: -.005, browAngle: .12, mouthCurve: -.5, mouthOpen: 0 },
  // 11 Chuva: tensão contida.
  11: { browRaise: -.004, browAngle: .10, mouthCurve: -.4, mouthOpen: 0 },
  // 12 Águas prevalecem: cansaço.
  12: { browRaise: -.003, browAngle: .07, mouthCurve: -.3, mouthOpen: 0 },
  // 13 Espera: paciência, quase neutro.
  13: { browRaise: 0, browAngle: .03, mouthCurve: -.1, mouthOpen: 0 },
  // 14 Corvo e pomba: esperança contida.
  14: { browRaise: .004, browAngle: -.02, mouthCurve: .25, mouthOpen: .001 },
  // 15 Cobertura removida: alívio.
  15: { browRaise: .005, browAngle: -.03, mouthCurve: .4, mouthOpen: .002 },
  // 16 Saída: reverência.
  16: { browRaise: .003, browAngle: .02, mouthCurve: .3, mouthOpen: .001 },
  // 17 Altar: solenidade.
  17: { browRaise: -.001, browAngle: .04, mouthCurve: .1, mouthOpen: 0 },
  // 18 Bênção e aliança: paz, sem euforia.
  18: { browRaise: .004, browAngle: -.03, mouthCurve: .55, mouthOpen: 0 },
  // 19 Epílogo/modo livre: leveza do cotidiano retomado.
  19: { browRaise: .002, browAngle: -.01, mouthCurve: .35, mouthOpen: 0 },
}

export function expressionForBeat(
  beat: number | null | undefined,
): FaceExpression {
  if (beat == null) return NEUTRAL_EXPRESSION
  return BEAT_EXPRESSIONS[Math.round(beat)] ?? NEUTRAL_EXPRESSION
}

/** Feições desenhadas, na ordem dos slots extras do mesh `beard`. */
export const FACE_SLOTS = [
  "olho-esq", "olho-dir", "sobrancelha-esq", "sobrancelha-dir",
  "nariz", "boca",
] as const
export type FaceSlot = (typeof FACE_SLOTS)[number]
export const FACE_SLOT_COUNT = FACE_SLOTS.length

export interface FaceFeaturePose {
  x: number; y: number; z: number
  sx: number; sy: number; sz: number
  /** Rolagem no plano do rosto (sobrancelha/boca). */
  rotZ: number
}

export function createFaceFeaturePose(): FaceFeaturePose {
  return { x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, rotZ: 0 }
}

/** z da superfície frontal da cabeça (elipse .16/.20/.16) em (x, y). */
function headSurfaceZ(x: number, y: number): number {
  const q = 1 - (x / .16) ** 2 - (y / .20) ** 2
  return .16 * Math.sqrt(Math.max(0, q))
}

/**
 * Pose de uma feição em metros locais da cabeça, escrita em `out`
 * (zero alocação no loop). `beard` 0..1 encurta a boca visível:
 * barba longa cobre a boca — ela encolhe em vez de flutuar sobre a
 * barba. Olho é esfera achatada escura (sem branco desenhado: de
 * perto lê como olho, de longe não vira ponto de desenho animado).
 */
export function writeFaceFeature(
  slot: FaceSlot, expr: FaceExpression, beard: number,
  out: FaceFeaturePose,
): FaceFeaturePose {
  const e = clampExpression(expr)
  const side = slot.endsWith("-esq") ? 1 : -1
  switch (slot) {
    case "olho-esq": case "olho-dir": {
      out.x = side * .058; out.y = .018
      out.z = headSurfaceZ(out.x, out.y) - .004
      out.sx = .016; out.sy = .011; out.sz = .010; out.rotZ = 0
      break
    }
    case "sobrancelha-esq": case "sobrancelha-dir": {
      out.x = side * .060; out.y = .052 + e.browRaise
      out.z = headSurfaceZ(out.x, out.y) - .002
      out.sx = .034; out.sy = .008; out.sz = .012
      // Ponta interna desce no grave: rolagem espelhada por lado.
      out.rotZ = side * e.browAngle
      break
    }
    case "nariz": {
      out.x = 0; out.y = -.018; out.z = .148
      out.sx = .030; out.sy = .042; out.sz = .038; out.rotZ = 0
      break
    }
    case "boca": {
      const visible = 1 - clamp(beard, 0, 1) * .55
      out.x = 0; out.y = -.088 - e.mouthOpen * .5
      out.z = headSurfaceZ(0, out.y) - .006
      out.sx = (.034 + Math.abs(e.mouthCurve) * .006) * visible
      out.sy = (.006 + e.mouthOpen) * visible
      out.sz = .010
      // Curva mínima: a boca inclina um fio, não sorri em arco.
      out.rotZ = e.mouthCurve * .06
      break
    }
  }
  return out
}

/**
 * Cores das feições a partir da pele/cabelo da pessoa: olho e boca
 * escuros derivados da pele (não preto puro), sobrancelha na cor do
 * cabelo, nariz na pele levemente sombreada.
 */
export function faceFeatureColor(
  slot: FaceSlot, skin: string, hair: string,
): string {
  switch (slot) {
    case "olho-esq": case "olho-dir": return "#2a1c12"
    case "sobrancelha-esq": case "sobrancelha-dir": return hair
    case "nariz": return skin
    case "boca": return "#6e4636"
  }
}

/**
 * Dedos simples: 4 dedos + polegar, em metros locais da mão.
 * `along` = quanto avança além do punho na direção do antebraço;
 * `spread` = deslocamento lateral (positivo p/ fora da palma);
 * `curl` 0..1 fecha a mão (segurando ferramenta/carga): o dedo
 * encurta no avanço e desce para a palma.
 */
export interface FingerPose {
  along: number; spread: number; drop: number
  length: number; radius: number
}

export function createFingerPose(): FingerPose {
  return { along: 0, spread: 0, drop: 0, length: 0, radius: 0 }
}

/** Palma: segmento do punho até a base dos dedos. */
export const PALM_LENGTH = .075
export const PALM_RADIUS = .034
export const FINGER_COUNT = 5

const FINGER_LENGTHS = [.062, .072, .066, .052, .048] // indicador..mínimo, polegar
const FINGER_SPREADS = [-.030, -.010, .010, .029, -.042]

export function writeFinger(
  index: number, sideSign: number, curl: number, out: FingerPose,
): FingerPose {
  const i = clamp(Math.round(index), 0, FINGER_COUNT - 1)
  const c = clamp(curl, 0, 1)
  const thumb = i === 4
  const length = FINGER_LENGTHS[i]
  out.length = length * (1 - c * .45)
  out.radius = thumb ? .0135 : .0115
  // Base na palma; polegar nasce mais atrás e para o lado interno.
  out.along = (thumb ? PALM_LENGTH * .35 : PALM_LENGTH)
    + out.length * .5
  out.spread = sideSign * FINGER_SPREADS[i] * (thumb ? 1 : 1 - c * .25)
  // Fechar a mão: ponta desce para a palma (drop = rumo ao dorso−).
  out.drop = c * (thumb ? .020 : .034)
  return out
}

/**
 * Geometria fundida das feições do Noé (olhos, sobrancelhas, boca)
 * com cor de vértice, para o mesh que antes era só o nariz — o
 * nariz entra fundido no crânio por `buildNoeHeadGeometry`.
 * Expressão no Noé: o mesh inteiro desloca/escala um fio (ver
 * player-noe-avatar.tsx); família/vizinhos têm slot por feição.
 */
function paintedSphere(
  pose: FaceFeaturePose, color: string,
): BufferGeometry {
  const geo = new SphereGeometry(1, 8, 6)
  geo.scale(pose.sx, pose.sy, pose.sz)
  if (pose.rotZ) geo.rotateZ(pose.rotZ)
  geo.translate(pose.x, pose.y, pose.z)
  const pos = geo.getAttribute("position")
  const colors = new Float32Array(pos.count * 3)
  const c = new Color(color)
  for (let i = 0; i < pos.count; i++) colors.set([c.r, c.g, c.b], i * 3)
  geo.setAttribute("color", new BufferAttribute(colors, 3))
  return geo
}

export function buildNoeFaceGeometry(
  skin: string, hair: string,
): BufferGeometry {
  const pose = createFaceFeaturePose()
  const parts = FACE_SLOTS
    .filter((slot) => slot !== "nariz")
    .map((slot) => paintedSphere(
      writeFaceFeature(slot, NEUTRAL_EXPRESSION, .8, pose),
      faceFeatureColor(slot, skin, hair)))
  return mergeGeometries(parts, false)!
}

/** Crânio do Noé com nariz fundido e cor de vértice (pele). */
export function buildNoeHeadGeometry(skin: string): BufferGeometry {
  const skull = new SphereGeometry(1, 12, 10)
  skull.scale(.16, .20, .16)
  const pos = skull.getAttribute("position")
  const colors = new Float32Array(pos.count * 3)
  const c = new Color(skin)
  for (let i = 0; i < pos.count; i++) colors.set([c.r, c.g, c.b], i * 3)
  skull.setAttribute("color", new BufferAttribute(colors, 3))
  const pose = writeFaceFeature(
    "nariz", NEUTRAL_EXPRESSION, 0, createFaceFeaturePose())
  return mergeGeometries([skull, paintedSphere(pose, skin)], false)!
}

/**
 * Mão do Noé com dedos fundidos (palma + 4 dedos + polegar),
 * cor de vértice da pele. Local: punho na origem, dedos em +z
 * (frente do corpo quando o braço pende), palma para −y ao fechar.
 * `sideSign` espelha o polegar. Substitui a esfera da mão nos
 * mesmos 2 meshes: nenhum draw call novo.
 */
export function buildNoeHandGeometry(
  skin: string, sideSign: number,
): BufferGeometry {
  const parts: BufferGeometry[] = []
  const paint = (geo: BufferGeometry) => {
    const pos = geo.getAttribute("position")
    const colors = new Float32Array(pos.count * 3)
    const c = new Color(skin)
    for (let i = 0; i < pos.count; i++) colors.set([c.r, c.g, c.b], i * 3)
    geo.setAttribute("color", new BufferAttribute(colors, 3))
    return geo
  }
  const palm = new SphereGeometry(1, 8, 6)
  palm.scale(.042, .030, PALM_LENGTH * .62)
  palm.translate(0, 0, PALM_LENGTH * .45)
  parts.push(paint(palm))
  const finger = createFingerPose()
  for (let i = 0; i < FINGER_COUNT; i++) {
    writeFinger(i, sideSign, .35, finger)
    const geo = new CapsuleGeometry(finger.radius, finger.length, 3, 6)
    geo.rotateX(Math.PI / 2) // eixo do dedo em +z
    geo.translate(finger.spread, -finger.drop * .6, finger.along)
    parts.push(paint(geo))
  }
  return mergeGeometries(parts, false)!
}
