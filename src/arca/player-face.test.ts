import { describe, expect, it } from "vitest"
import * as THREE from "three"
import {
  buildNoeFaceGeometry, buildNoeHandGeometry, buildNoeHeadGeometry,
  clampExpression, createFaceFeaturePose, createFingerPose,
  expressionForBeat, faceFeatureColor, writeFaceFeature, writeFinger,
  FACE_SLOTS, FINGER_COUNT, NEUTRAL_EXPRESSION, PALM_LENGTH,
} from "./player-face"
import { FAMILY_DRAW_CALLS } from "./player-family-avatars"
import { NEIGHBOR_DRAW_CALLS, neighborBudget } from "./player-neighbors"

describe("expressão só em beat declarado (rodada 14)", () => {
  it("sem beat ou beat fora de 1–19 = neutro", () => {
    expect(expressionForBeat(undefined)).toEqual(NEUTRAL_EXPRESSION)
    expect(expressionForBeat(null)).toEqual(NEUTRAL_EXPRESSION)
    expect(expressionForBeat(0)).toEqual(NEUTRAL_EXPRESSION)
    expect(expressionForBeat(20)).toEqual(NEUTRAL_EXPRESSION)
  })

  it("beats declarados leem sem caricatura (milímetros)", () => {
    for (let beat = 1; beat <= 19; beat++) {
      const e = expressionForBeat(beat)
      expect(Math.abs(e.browRaise)).toBeLessThanOrEqual(.008)
      expect(Math.abs(e.browAngle)).toBeLessThanOrEqual(.16)
      expect(Math.abs(e.mouthCurve)).toBeLessThanOrEqual(1)
      expect(e.mouthOpen).toBeGreaterThanOrEqual(0)
      expect(e.mouthOpen).toBeLessThanOrEqual(.006)
    }
    // Porta fechada grave; aliança paz contida, sem euforia.
    expect(expressionForBeat(10).browAngle).toBeGreaterThan(0)
    expect(expressionForBeat(10).mouthCurve).toBeLessThan(0)
    expect(expressionForBeat(18).mouthCurve).toBeGreaterThan(0)
    expect(expressionForBeat(18).mouthCurve).toBeLessThan(.8)
    expect(expressionForBeat(8).browRaise)
      .toBeGreaterThan(expressionForBeat(3).browRaise)
  })

  it("clamp trava exagero de qualquer fonte", () => {
    const e = clampExpression({
      browRaise: .05, browAngle: 1, mouthCurve: 3, mouthOpen: .05,
    })
    expect(e).toEqual({
      browRaise: .008, browAngle: .16, mouthCurve: 1, mouthOpen: .006,
    })
  })
})

describe("feições sobre a cabeça", () => {
  const pose = createFaceFeaturePose()

  it("olhos/sobrancelhas espelhados, nariz e boca no centro", () => {
    const esq = { ...writeFaceFeature("olho-esq", NEUTRAL_EXPRESSION, 0, pose) }
    const dir = { ...writeFaceFeature("olho-dir", NEUTRAL_EXPRESSION, 0, pose) }
    expect(esq.x).toBeCloseTo(-dir.x)
    expect(esq.y).toBe(dir.y)
    expect(esq.z).toBeGreaterThan(.12) // na frente, sem afundar
    expect(esq.z).toBeLessThan(.16)
    const nariz = { ...writeFaceFeature("nariz", NEUTRAL_EXPRESSION, 0, pose) }
    expect(nariz.x).toBe(0)
    expect(nariz.z + nariz.sz).toBeGreaterThan(.16) // projeta do rosto
    const boca = writeFaceFeature("boca", NEUTRAL_EXPRESSION, 0, pose)
    expect(boca.x).toBe(0)
    expect(boca.y).toBeLessThan(nariz.y)
  })

  it("sobrancelha sobe no assombro e inclina no grave, espelhada", () => {
    const neutra = writeFaceFeature(
      "sobrancelha-esq", NEUTRAL_EXPRESSION, 0, pose).y
    const assombro = writeFaceFeature(
      "sobrancelha-esq", expressionForBeat(8), 0, pose).y
    expect(assombro).toBeGreaterThan(neutra)
    const graveEsq = writeFaceFeature(
      "sobrancelha-esq", expressionForBeat(10), 0, pose).rotZ
    const graveDir = writeFaceFeature(
      "sobrancelha-dir", expressionForBeat(10), 0, pose).rotZ
    expect(graveEsq).toBeCloseTo(-graveDir)
    expect(Math.abs(graveEsq)).toBeGreaterThan(0)
  })

  it("barba longa encolhe a boca em vez de flutuar sobre ela", () => {
    const sem = writeFaceFeature("boca", NEUTRAL_EXPRESSION, 0, pose).sx
    const com = writeFaceFeature("boca", NEUTRAL_EXPRESSION, 1, pose).sx
    expect(com).toBeLessThan(sem)
    expect(com).toBeGreaterThan(0)
  })

  it("cores sóbrias derivadas de pele/cabelo", () => {
    expect(faceFeatureColor("sobrancelha-esq", "#b98262", "#cfc8bd"))
      .toBe("#cfc8bd")
    expect(faceFeatureColor("nariz", "#b98262", "#cfc8bd")).toBe("#b98262")
    expect(faceFeatureColor("olho-esq", "#b98262", "#cfc8bd"))
      .not.toBe("#000000")
  })
})

describe("dedos simples", () => {
  const finger = createFingerPose()

  it("5 dedos além da palma, polegar lateral e espelhado", () => {
    for (let i = 0; i < FINGER_COUNT; i++) {
      writeFinger(i, 1, 0, finger)
      expect(finger.length).toBeGreaterThan(.04)
      expect(finger.along).toBeGreaterThan(PALM_LENGTH * .3)
      expect(finger.radius).toBeGreaterThan(.008)
      expect(finger.radius).toBeLessThan(.016)
    }
    const polegarEsq = writeFinger(4, 1, 0, finger).spread
    const polegarDir = writeFinger(4, -1, 0, finger).spread
    expect(polegarEsq).toBeCloseTo(-polegarDir)
    expect(Math.abs(polegarEsq)).toBeGreaterThan(.035)
  })

  it("fechar a mão encurta o avanço e desce a ponta p/ a palma", () => {
    const aberto = { ...writeFinger(1, 1, 0, finger) }
    const fechado = { ...writeFinger(1, 1, 1, finger) }
    expect(fechado.length).toBeLessThan(aberto.length)
    expect(fechado.drop).toBeGreaterThan(aberto.drop)
    // Curl fora da faixa trava.
    expect(writeFinger(1, 1, 5, finger).drop).toBe(fechado.drop)
  })
})

describe("geometrias fundidas do Noé e orçamento", () => {
  it("cabeça/rosto/mão fundidos com cor de vértice, tamanho são", () => {
    for (const geo of [
      buildNoeHeadGeometry("#b98262"),
      buildNoeFaceGeometry("#b98262", "#cfc8bd"),
      buildNoeHandGeometry("#b98262", 1),
      buildNoeHandGeometry("#b98262", -1),
    ]) {
      expect(geo.getAttribute("position").count).toBeGreaterThan(50)
      expect(geo.getAttribute("color")).toBeDefined()
      geo.computeBoundingBox()
      const size = geo.boundingBox!.getSize(new THREE.Vector3())
      expect(size.x).toBeLessThan(.4)
      expect(size.y).toBeLessThan(.45)
      expect(size.z).toBeLessThan(.4)
    }
    // Mão: dedos projetam além da palma em +z.
    const hand = buildNoeHandGeometry("#b98262", 1)
    hand.computeBoundingBox()
    expect(hand.boundingBox!.max.z).toBeGreaterThan(PALM_LENGTH)
  })

  it("draw calls inalterados: rosto/mãos são instância extra", () => {
    expect(FAMILY_DRAW_CALLS).toBe(13)
    expect(NEIGHBOR_DRAW_CALLS).toBe(13)
    expect(neighborBudget(16).drawCalls).toBe(13)
    // 6 feições + 12 palma/dedos a mais por figurante.
    expect(neighborBudget(16).instances).toBeGreaterThan(16 * 40)
    expect(FACE_SLOTS).toHaveLength(6)
  })
})
