import { describe, expect, it } from "vitest"
import {
  LYRE_BOUNDS, LYRE_NEW_DRAW_CALLS, createLyreAnim,
  createLyrePoseOut, lyreBeatAllowed, lyreContextDeclared,
  lyreDeclared, lyrePhrase, lyreRoundAllowed, lyreTargetWeight,
  stepLyre, writeLyrePose, type LyreInput,
} from "./player-lyre"

const run = (input: LyreInput, seconds: number, moving = false) => {
  const s = createLyreAnim(2)
  const out = createLyrePoseOut()
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepLyre(s, input, 1 / 60, moving)
    writeLyrePose(s, out)
  }
  return { s, out }
}

const inside: LyreInput = { cue: "tocar", beat: 13, idle: true }

describe("lira diegética dentro da arca", () => {
  it("neutro exato sem cue e sem draw call novo", () => {
    const { out } = run({ beat: 13, round: "entardecer" }, 2)
    expect(out.weight).toBe(0)
    expect(out.playing).toBe(0)
    expect(out.propScaleX).toBe(0)
    expect(out.crossRadius).toBe(0)
    expect(out.toolFade).toBe(1)
    expect(LYRE_NEW_DRAW_CALLS).toBe(0)
  })

  it("cue sozinho não liga: exige contexto de dentro declarado", () => {
    expect(lyreDeclared({ cue: "tocar" })).toBe(false)
    expect(run({ cue: "tocar", idle: true }, 3).out.weight).toBe(0)
    expect(lyreDeclared(inside)).toBe(true)
    expect(lyreDeclared({ cue: "tocar", round: "entardecer" })).toBe(true)
    expect(lyreDeclared({ cue: "tocar", round: "vigilia" })).toBe(true)
    // Amanhecer é ronda de trabalho: sem lira.
    expect(lyreRoundAllowed("amanhecer")).toBe(false)
    expect(lyreDeclared({ cue: "tocar", round: "amanhecer" })).toBe(false)
  })

  it("beat fora da arca vence a ronda e desliga", () => {
    for (const beat of [1, 4, 8, 9, 16, 17, 19]) {
      expect(lyreBeatAllowed(beat)).toBe(false)
      expect(lyreContextDeclared({ beat, round: "entardecer" }))
        .toBe(false)
      expect(lyreTargetWeight({ cue: "tocar", beat, idle: true }))
        .toBe(0)
    }
    for (const beat of [10, 11, 12, 13, 14, 15])
      expect(lyreBeatAllowed(beat)).toBe(true)
  })

  it("sem derivação: contexto sem cue não faz ninguém tocar", () => {
    expect(lyreTargetWeight({ beat: 13, round: "meio_dia", idle: true }))
      .toBe(0)
    expect(lyreTargetWeight({ cue: "nenhum", beat: 13, idle: true }))
      .toBe(0)
    // Mãos ocupadas também não ligam.
    expect(lyreTargetWeight({ ...inside, idle: false })).toBe(0)
  })

  it("fragmentos curtos com silêncio longo no ciclo", () => {
    let playingTime = 0
    const total = 26
    for (let t = 0; t < total; t += .05)
      if (lyrePhrase(t) > .5) playingTime += .05
    // Dedilha menos de um terço do ciclo; resto é silêncio.
    expect(playingTime).toBeGreaterThan(3)
    expect(playingTime).toBeLessThan(total / 3)
    expect(lyrePhrase(2)).toBe(1) // frase principal
    expect(lyrePhrase(9)).toBe(0) // silêncio entre fragmentos
    expect(lyrePhrase(20)).toBe(0) // silêncio longo final
  })

  it("lira nas mãos: esquerda segura, direita dedilha, dentro dos limites", () => {
    const s = createLyreAnim(0)
    const out = createLyrePoseOut()
    let peakPluck = 0
    let sawSilenceHeld = false
    let violations = 0
    for (let t = 0; t < 26; t += 1 / 60) {
      stepLyre(s, inside, 1 / 60)
      writeLyrePose(s, out)
      peakPluck = Math.max(peakPluck, out.pluck)
      if (out.weight > .95 && out.playing === 0
        && out.propScaleX > .25 && out.curlLeft > .6)
        sawSilenceHeld = true
      if (out.headPitch > LYRE_BOUNDS.headPitch[1]) violations++
      if (out.torsoPitch > LYRE_BOUNDS.torsoPitch[1]) violations++
      if (out.leftHandY > LYRE_BOUNDS.handY[1]) violations++
      if (out.rightHandY > LYRE_BOUNDS.handY[1]) violations++
      if (out.leftHandZ > LYRE_BOUNDS.handZ[1]) violations++
      if (out.rightHandZ > LYRE_BOUNDS.handZ[1]) violations++
      if (Math.abs(out.leftHandX) > LYRE_BOUNDS.handSpread[1]) violations++
      if (Math.abs(out.rightHandX) > LYRE_BOUNDS.handSpread[1]) violations++
      if (out.propScaleX > LYRE_BOUNDS.propScaleX[1]) violations++
      if (out.propScaleY > LYRE_BOUNDS.propScaleY[1]) violations++
      if (out.propScaleZ > LYRE_BOUNDS.propScaleZ[1]) violations++
    }
    expect(violations).toBe(0)
    expect(out.weight).toBe(1)
    expect(peakPluck).toBeGreaterThan(.3)
    // No silêncio a lira continua visível no colo, segurada.
    expect(sawSilenceHeld).toBe(true)
    expect(out.toolFade).toBe(0)
  })

  it("dedilhado move a mão direita e os dedos; esquerda firme", () => {
    const s = createLyreAnim(0)
    const out = createLyrePoseOut()
    s.weight = 1
    let minX = Infinity, maxX = -Infinity
    let minCurl = Infinity, maxCurl = -Infinity
    for (let t = 0; t < 5; t += 1 / 60) {
      stepLyre(s, inside, 1 / 60)
      writeLyrePose(s, out)
      if (out.playing > .9) {
        minX = Math.min(minX, out.rightHandX)
        maxX = Math.max(maxX, out.rightHandX)
        minCurl = Math.min(minCurl, out.curlRight)
        maxCurl = Math.max(maxCurl, out.curlRight)
      }
      expect(out.curlLeft).toBeCloseTo(.70, 5)
    }
    expect(maxX - minX).toBeGreaterThan(.03)
    expect(maxCurl - minCurl).toBeGreaterThan(.1)
  })

  it("andando desfaz e pausa congela", () => {
    const { s, out } = run(inside, 3)
    expect(out.weight).toBeGreaterThan(.9)
    const frozenTime = s.time
    stepLyre(s, inside, 0)
    expect(s.time).toBe(frozenTime)
    for (let t = 0; t < 3; t += 1 / 60) stepLyre(s, inside, 1 / 60, true)
    writeLyrePose(s, out)
    expect(out.weight).toBeLessThan(.05)
    expect(out.propScaleX).toBeLessThan(.02)
  })

  it("sair do contexto devolve o neutro exato", () => {
    const { s, out } = run(inside, 3)
    for (let t = 0; t < 4; t += 1 / 60)
      stepLyre(s, { cue: "tocar", beat: 16, idle: true }, 1 / 60)
    writeLyrePose(s, out)
    expect(out.weight).toBe(0)
    expect(out.playing).toBe(0)
    expect(out.propScaleY).toBe(0)
    expect(out.crossRadius).toBe(0)
    expect(out.toolFade).toBe(1)
  })

  it("reuso de objeto: mesma referência, sem alocar", () => {
    const s = createLyreAnim(1)
    const out = createLyrePoseOut()
    expect(stepLyre(s, inside, 1 / 60)).toBe(s)
    expect(writeLyrePose(s, out)).toBe(out)
  })
})

import {
  LYRE_LISTEN_BOUNDS, createLyreListenAnim,
  createLyreListenPoseOut, lyreListenDeclared,
  lyreListenStyleFor, lyreListenTargetWeight, stepLyreListen,
  writeLyreListenPose, type LyreListenInput,
} from "./player-lyre"

describe("família ouvindo a lira", () => {
  const ouvir: LyreListenInput = { cue: "ouvir", beat: 13, idle: true }
  const runListen = (
    input: LyreListenInput, seconds: number, seed = 1,
    moving = false,
  ) => {
    const s = createLyreListenAnim(seed)
    const out = createLyreListenPoseOut()
    for (let t = 0; t < seconds; t += 1 / 60) {
      stepLyreListen(s, input, 1 / 60, moving)
      writeLyreListenPose(s, input, out)
    }
    return { s, out }
  }

  it("neutro exato sem cue e cue sozinho não liga", () => {
    expect(runListen({ beat: 13, round: "entardecer" }, 2).out.weight)
      .toBe(0)
    expect(lyreListenDeclared({ cue: "ouvir" })).toBe(false)
    expect(runListen({ cue: "ouvir", idle: true }, 3).out.weight).toBe(0)
    expect(lyreListenDeclared(ouvir)).toBe(true)
    expect(lyreListenDeclared({ cue: "ouvir", round: "vigilia" }))
      .toBe(true)
    // Amanhecer é trabalho; beat fora da arca vence a ronda.
    expect(lyreListenDeclared({ cue: "ouvir", round: "amanhecer" }))
      .toBe(false)
    expect(lyreListenTargetWeight(
      { cue: "ouvir", beat: 16, round: "entardecer" })).toBe(0)
    // Mãos ocupadas não param p/ ouvir.
    expect(lyreListenTargetWeight({ ...ouvir, idle: false })).toBe(0)
  })

  it("estilos derivados variam por pessoa, sem coro uniforme", () => {
    const styles = [0, 1, 2, 3].map(lyreListenStyleFor)
    expect(new Set(styles).size).toBe(4)
    expect(lyreListenStyleFor(4)).toBe(styles[0])
    // Estilo forçado vence a derivação.
    const { out } = runListen(
      { ...ouvir, index: 0, style: "olhar_baixo", phrase: 1 }, 3)
    expect(out.style).toBe("olhar_baixo")
    expect(out.headPitch).toBeGreaterThan(.18)
  })

  it("reação segue a frase com atraso próprio e some no silêncio", () => {
    const fast = createLyreListenAnim(0)
    const slow = createLyreListenAnim(4)
    for (let t = 0; t < .5; t += 1 / 60) {
      stepLyreListen(fast, { ...ouvir, phrase: 1 }, 1 / 60)
      stepLyreListen(slow, { ...ouvir, phrase: 1 }, 1 / 60)
    }
    // Seeds diferentes reagem em tempos diferentes.
    expect(Math.abs(fast.reaction - slow.reaction)).toBeGreaterThan(.02)
    const { s, out } = runListen({ ...ouvir, phrase: 1 }, 3)
    expect(out.reaction).toBeGreaterThan(.9)
    for (let t = 0; t < 4; t += 1 / 60)
      stepLyreListen(s, { ...ouvir, phrase: 0 }, 1 / 60)
    writeLyreListenPose(s, ouvir, out)
    expect(out.reaction).toBeLessThan(.05)
    expect(out.weight).toBeGreaterThan(.95) // segue ouvindo o silêncio
  })

  it("balanço só no fragmento; limites contidos em todos os estilos", () => {
    let violations = 0
    let sawSway = false
    for (let seed = 0; seed < 4; seed++) {
      const s = createLyreListenAnim(seed)
      const out = createLyreListenPoseOut()
      for (let t = 0; t < 26; t += 1 / 60) {
        stepLyreListen(s, { ...ouvir, index: seed }, 1 / 60)
        writeLyreListenPose(s, { ...ouvir, index: seed }, out)
        if (Math.abs(out.headYaw) > .02) sawSway = true
        if (out.headPitch > LYRE_LISTEN_BOUNDS.headPitch[1]) violations++
        if (Math.abs(out.headYaw) > -LYRE_LISTEN_BOUNDS.headYaw[0])
          violations++
        if (out.torsoPitch > LYRE_LISTEN_BOUNDS.torsoPitch[1])
          violations++
        if (Math.abs(out.torsoRoll) > -LYRE_LISTEN_BOUNDS.torsoRoll[0])
          violations++
        if (out.leftHandY > LYRE_LISTEN_BOUNDS.handY[1]) violations++
        if (out.leftHandZ > LYRE_LISTEN_BOUNDS.handZ[1]) violations++
        if (Math.abs(out.leftHandX)
          > LYRE_LISTEN_BOUNDS.handSpread[1]) violations++
      }
    }
    expect(violations).toBe(0)
    expect(sawSway).toBe(true)
  })

  it("distância ao tocador regula; longe desfaz, perto sustenta", () => {
    expect(lyreListenTargetWeight({ ...ouvir, distance: 3 })).toBe(1)
    expect(lyreListenTargetWeight({ ...ouvir, distance: 16 })).toBe(0)
    const mid = lyreListenTargetWeight({ ...ouvir, distance: 11.5 })
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    expect(runListen({ ...ouvir, distance: 20 }, 3).out.weight).toBe(0)
  })

  it("andando desfaz, pausa congela, sair do contexto zera", () => {
    const { s, out } = runListen({ ...ouvir, phrase: 1 }, 3)
    expect(out.weight).toBeGreaterThan(.9)
    const frozen = s.time
    stepLyreListen(s, ouvir, 0)
    expect(s.time).toBe(frozen)
    for (let t = 0; t < 3; t += 1 / 60)
      stepLyreListen(s, ouvir, 1 / 60, true)
    writeLyreListenPose(s, ouvir, out)
    expect(out.weight).toBeLessThan(.05)
    const again = runListen(ouvir, 3)
    for (let t = 0; t < 4; t += 1 / 60)
      stepLyreListen(again.s, { cue: "ouvir", beat: 9 }, 1 / 60)
    writeLyreListenPose(again.s, ouvir, again.out)
    expect(again.out.weight).toBe(0)
    expect(again.out.toolFade).toBe(1)
  })

  it("reuso de objeto: mesma referência, sem alocar", () => {
    const s = createLyreListenAnim(2)
    const out = createLyreListenPoseOut()
    expect(stepLyreListen(s, ouvir, 1 / 60)).toBe(s)
    expect(writeLyreListenPose(s, ouvir, out)).toBe(out)
  })
})
