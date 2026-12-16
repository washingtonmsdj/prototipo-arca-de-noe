import { describe, expect, it } from "vitest"
import {
  ACK_SECONDS, ackEnvelope, ackNod, createSocialState,
  farewellIntensity, proximityGazeWeight, stepSocial,
  type SocialInput,
} from "./player-social"

const input = (patch: Partial<SocialInput> = {}): SocialInput => ({
  distanceToPlayer: null, orderToken: null, cue: "normal", ...patch,
})

/** Roda o estado por `seconds` em passos de 60 fps. */
function run(state = createSocialState(), patch: Partial<SocialInput> = {}, seconds = 2) {
  const frame = input(patch)
  for (let t = 0; t < seconds; t += 1 / 60) stepSocial(state, frame, 1 / 60)
  return state
}

describe("player-social", () => {
  it("olhar por proximidade: sustentado perto, some longe, null não olha", () => {
    expect(proximityGazeWeight(2)).toBe(1)
    expect(proximityGazeWeight(3)).toBe(1)
    expect(proximityGazeWeight(9)).toBe(0)
    expect(proximityGazeWeight(20)).toBe(0)
    expect(proximityGazeWeight(null)).toBe(0)
    const mid = proximityGazeWeight(6)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    // Aproximar aumenta o olhar; afastar devolve à rotina.
    const state = run(createSocialState(), { distanceToPlayer: 2 }, 1)
    expect(state.gazeWeight).toBeGreaterThan(.95)
    run(state, { distanceToPlayer: 30 }, 2)
    expect(state.gazeWeight).toBeLessThan(.05)
  })

  it("aceno só em ordem nova: primeira leitura e repetição não acenam", () => {
    const state = createSocialState()
    run(state, { orderToken: "trabalhar" }, .5)
    expect(state.ackAge).toBe(-1)
    expect(state.armRaise).toBe(0)
    // Ordem nova: mão sobe, cabeça acena, e termina sozinho.
    run(state, { orderToken: "coletar_madeira" }, .4)
    expect(state.armRaise).toBeGreaterThan(.8)
    expect(ackNod(state.ackAge)).toBeGreaterThan(0)
    run(state, { orderToken: "coletar_madeira" }, ACK_SECONDS)
    expect(state.ackAge).toBe(-1)
    expect(state.armRaise).toBe(0)
    // Repetir a mesma ordem não re-dispara.
    run(state, { orderToken: "coletar_madeira" }, .5)
    expect(state.ackAge).toBe(-1)
  })

  it("pausa congela e não consome a troca de ordem", () => {
    const state = run(createSocialState(), { orderToken: "ocioso" }, .2)
    stepSocial(state, input({ orderToken: "transportar", cue: "escuta" }), 0)
    expect(state.ackAge).toBe(-1)
    expect(state.stillness).toBe(0)
    run(state, { orderToken: "transportar" }, .3)
    expect(state.armRaise).toBeGreaterThan(.5)
  })

  it("escuta: quietude e olhar plenos, depois volta à rotina", () => {
    const state = run(createSocialState(), { cue: "escuta", beat: 5, distanceToPlayer: 7 }, 2)
    expect(state.stillness).toBeGreaterThan(.98)
    expect(state.gazeWeight).toBeGreaterThan(.98)
    expect(state.armRaise).toBe(0)
    run(state, { cue: "normal", distanceToPlayer: 30 }, 3)
    expect(state.stillness).toBeLessThan(.05)
  })

  it("despedida: intensidade segue o tom, sem virar festa", () => {
    expect(farewellIntensity("sem_despedida"))
      .toBeLessThan(farewellIntensity("indiferente"))
    expect(farewellIntensity("indiferente"))
      .toBeLessThan(farewellIntensity("pesada"))
    expect(farewellIntensity("pesada"))
      .toBeLessThan(farewellIntensity("silenciosa"))

    const indiferente = run(createSocialState(),
      { cue: "despedida", beat: 9, farewellTone: "indiferente" }, 2)
    const silenciosa = run(createSocialState(),
      { cue: "despedida", beat: 9, farewellTone: "silenciosa" }, 2)
    expect(indiferente.stillness).toBeLessThan(.5)
    expect(silenciosa.stillness).toBeGreaterThan(.95)
    expect(silenciosa.headBow).toBeGreaterThan(indiferente.headBow)
    // Mão erguida sustentada e contida, nunca aceno alegre cheio.
    expect(silenciosa.armRaise).toBeGreaterThan(0)
    expect(silenciosa.armRaise).toBeLessThan(.5)
    const pesada = run(createSocialState(),
      { cue: "despedida", beat: 9, farewellTone: "pesada" }, 2)
    expect(pesada.armRaise).toBeGreaterThan(silenciosa.armRaise)
    expect(pesada.armRaise).toBeLessThan(.65)
  })

  it("envelope do aceno é fechado e dt grande é limitado", () => {
    expect(ackEnvelope(-1)).toBe(0)
    expect(ackEnvelope(0)).toBe(0)
    expect(ackEnvelope(.5)).toBe(1)
    expect(ackEnvelope(ACK_SECONDS)).toBe(0)
    const state = run(createSocialState(), { cue: "escuta", beat: 5 }, 0)
    stepSocial(state, input({ cue: "escuta", beat: 5 }), 10) // frame travado
    expect(state.stillness).toBeLessThan(.3) // só 50 ms contam
  })

  it("cue sem beat na faixa não liga (armadilha fechada, rodada 22)", () => {
    // Escuta sem beat — ou fora de 3–9 — não aquieta nem vira corpo.
    for (const patch of [
      { cue: "escuta" as const },
      { cue: "escuta" as const, beat: null },
      { cue: "escuta" as const, beat: 12 },
      { cue: "escuta" as const, beat: 16 },
    ]) {
      const state = run(createSocialState(),
        { ...patch, stance: "escarnio" }, 2)
      expect(state.stillness).toBeLessThan(.05)
      expect(state.headBow).toBe(0)
      expect(state.turnAway).toBe(0)
      expect(Math.abs(state.headShake)).toBeLessThan(.01)
    }
    // Despedida só no beat 9: sem beat ou em outro, ninguém para.
    for (const patch of [
      { cue: "despedida" as const, farewellTone: "silenciosa" as const },
      { cue: "despedida" as const, beat: 8, farewellTone: "silenciosa" as const },
      { cue: "despedida" as const, beat: 16, farewellTone: "silenciosa" as const },
    ]) {
      const state = run(createSocialState(), patch, 2)
      expect(state.stillness).toBeLessThan(.05)
      expect(state.headBow).toBe(0)
      expect(state.armRaise).toBe(0)
    }
    // Olhar por proximidade e aceno de ordem seguem sem beat.
    const perto = run(createSocialState(), { distanceToPlayer: 2 }, 1)
    expect(perto.gazeWeight).toBeGreaterThan(.9)
  })
})

import {
  SOCIAL_LISTEN_BOUNDS, listeningVariation,
} from "./player-social"

describe("vizinhos ouvindo a pregação com variação", () => {
  it("sem seed é neutro; com seed, fatores contidos e estáveis", () => {
    const neutral = listeningVariation(null)
    expect(neutral.stillRate).toBe(1)
    expect(neutral.gazeScale).toBe(1)
    expect(neutral.glanceDepth).toBe(0)
    for (let seed = 1; seed <= 20; seed++) {
      const v = listeningVariation(seed)
      expect(v).toEqual(listeningVariation(seed)) // determinístico
      expect(v.stillRate).toBeGreaterThanOrEqual(.65)
      expect(v.stillRate).toBeLessThanOrEqual(1.45)
      expect(v.stillScale).toBeGreaterThanOrEqual(.85)
      expect(v.stillScale).toBeLessThanOrEqual(1)
      expect(v.gazeScale).toBeGreaterThanOrEqual(.8)
      expect(v.bowScale).toBeGreaterThanOrEqual(.75)
      expect(v.bowScale).toBeLessThanOrEqual(1.25)
      expect(v.glancePeriod).toBeGreaterThanOrEqual(7)
      expect(v.glancePeriod).toBeLessThanOrEqual(13)
    }
    // Pessoas diferentes, tempos diferentes.
    expect(listeningVariation(1).stillRate)
      .not.toBeCloseTo(listeningVariation(2).stillRate, 3)
  })

  it("mesmo tom, escutas dessincronizadas (sem coro)", () => {
    const a = run(createSocialState(),
      { cue: "escuta", beat: 5, stance: "curiosidade", seed: 1 }, .6)
    const b = run(createSocialState(),
      { cue: "escuta", beat: 5, stance: "curiosidade", seed: 7 }, .6)
    expect(Math.abs(a.stillness - b.stillness)).toBeGreaterThan(.03)
    // Assentados, ambos ouvem de verdade: variação não muda o tom.
    run(a, { cue: "escuta", beat: 5, stance: "curiosidade", seed: 1 }, 3)
    run(b, { cue: "escuta", beat: 5, stance: "curiosidade", seed: 7 }, 3)
    expect(a.stillness).toBeGreaterThan(.75)
    expect(b.stillness).toBeGreaterThan(.75)
    expect(a.gazeWeight).toBeGreaterThan(.7)
    expect(b.gazeWeight).toBeGreaterThan(.7)
  })

  it("escárnio meneia dessincronizado e dentro dos limites", () => {
    const states = [1, 2, 3, 4].map(seed => {
      const s = createSocialState()
      let peak = 0
      for (let t = 0; t < 6; t += 1 / 60) {
        stepSocial(s, input(
          { cue: "escuta", beat: 5, stance: "escarnio", seed }), 1 / 60)
        peak = Math.max(peak, Math.abs(s.headShake))
        expect(Math.abs(s.headShake))
          .toBeLessThanOrEqual(-SOCIAL_LISTEN_BOUNDS.headShake[0] + .001)
        expect(Math.abs(s.headYaw))
          .toBeLessThanOrEqual(-SOCIAL_LISTEN_BOUNDS.headYaw[0] + .001)
        expect(Math.abs(s.sway))
          .toBeLessThanOrEqual(-SOCIAL_LISTEN_BOUNDS.sway[0] + .001)
      }
      return { s, peak }
    })
    // Todos meneiam um pouco; nenhum em uníssono exato.
    for (const { peak } of states) expect(peak).toBeGreaterThan(.01)
    const shakes = states.map(({ s }) => s.headShake)
    expect(new Set(shakes.map(v => v.toFixed(3))).size)
      .toBeGreaterThan(2)
  })

  it("indiferença desvia o olhar e volta; curiosidade sustenta", () => {
    const indiferente = createSocialState()
    let minGaze = 1, maxYaw = 0
    for (let t = 0; t < 30; t += 1 / 60) {
      stepSocial(indiferente, input(
        { cue: "escuta", beat: 5, stance: "indiferenca", seed: 3 }),
        1 / 60)
      if (t > 3) {
        minGaze = Math.min(minGaze, indiferente.gazeWeight)
        maxYaw = Math.max(maxYaw, Math.abs(indiferente.headYaw))
      }
    }
    // Houve relance p/ fora (olhar caiu, cabeça desviou)...
    expect(minGaze).toBeLessThan(.32)
    expect(maxYaw).toBeGreaterThan(.05)
    // ...e a escuta continua: quietude do tom, sem virar conversão.
    expect(indiferente.stillness).toBeGreaterThan(.28)
    expect(indiferente.stillness).toBeLessThan(.45)
    const curioso = run(createSocialState(),
      { cue: "escuta", beat: 5, stance: "curiosidade", seed: 3 }, 10)
    expect(curioso.gazeWeight).toBeGreaterThan(.75)
  })

  it("fora da escuta, variação não vaza: neutro exato", () => {
    const s = run(createSocialState(),
      { cue: "escuta", beat: 5, stance: "escarnio", seed: 2 }, 3)
    run(s, { cue: "normal", seed: 2 }, 4)
    expect(s.stillness).toBeLessThan(.02)
    expect(Math.abs(s.headYaw)).toBeLessThan(.01)
    expect(Math.abs(s.sway)).toBeLessThan(.005)
    expect(Math.abs(s.headShake)).toBeLessThan(.01)
    // Cue sem beat continua não ligando, com ou sem seed.
    const semBeat = run(createSocialState(),
      { cue: "escuta", stance: "curiosidade", seed: 5 }, 2)
    expect(semBeat.stillness).toBeLessThan(.05)
    expect(semBeat.headYaw).toBe(0)
  })
})
