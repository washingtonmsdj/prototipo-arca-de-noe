import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { DECK_FLOOR_Y, VOYAGE_PHASES } from "./environment-interior-config"
import {
  ANIMAL_CARE_CLASSES,
  ANIMAL_CLASS_PROFILES,
  animalClassActivityAt,
  buildInteriorVigilLayout,
  enclosureMotionAt,
  interiorVigilBudget,
  interiorVigilState,
  vigilLampAt,
  VIGIL_FRONT_COUNTS,
} from "./environment-vigilia-config"

describe("interior sonoro e vigília", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer fase/hora", () => {
    for (const phase of VOYAGE_PHASES) {
      for (const hour of [0, 6.1, 12, 22]) {
        const state = interiorVigilState({ intensity: 0, phase, hour })
        expect(state.restlessness).toBe(0)
        expect(state.soundPresence).toBe(0)
        expect(state.ripples).toBe(0)
        expect(state.vigilLight).toBe(0)
        for (const careClass of ANIMAL_CARE_CLASSES) {
          expect(state.activity[careClass]).toBe(0)
        }
        const budget = interiorVigilBudget("alta", { intensity: 0, phase, hour })
        expect(budget.drawCalls).toBe(0)
        expect(budget.triangles).toBe(0)
        expect(budget.shadowDrawCalls).toBe(0)
        expect(budget.pointLights).toBe(0)
      }
    }
    // Sem prop nenhuma também é neutro (padrão do componente).
    expect(interiorVigilBudget("alta").drawCalls).toBe(0)
    // Intensidade fora de 0-1 é clampada.
    expect(interiorVigilState({ intensity: 5 }).intensity).toBe(1)
    expect(interiorVigilState({ intensity: -2 }).soundPresence).toBe(0)
  })

  it("ritmo por classe: aves no amanhecer, carnívoros e pequenos à noite", () => {
    const dawnBirds = animalClassActivityAt("aves", "aguas", 6.1)
    const nightBirds = animalClassActivityAt("aves", "aguas", 0)
    expect(dawnBirds).toBeGreaterThan(nightBirds + 0.25)

    const nightCarnivores = animalClassActivityAt("carnivoros", "aguas", 0)
    const noonCarnivores = animalClassActivityAt("carnivoros", "aguas", 12)
    expect(nightCarnivores).toBeGreaterThan(noonCarnivores + 0.2)

    const nightSmall = animalClassActivityAt("pequenos-mamiferos", "aguas", 0)
    const noonSmall = animalClassActivityAt("pequenos-mamiferos", "aguas", 12)
    expect(nightSmall).toBeGreaterThan(noonSmall)

    // Ninguém some por completo com a camada ligada: respirar e se
    // mexer é o piso do ano dentro, mesmo assentado.
    for (const careClass of ANIMAL_CARE_CLASSES) {
      for (const hour of [0, 6, 12, 18]) {
        expect(animalClassActivityAt(careClass, "espera", hour)).toBeGreaterThan(0.1)
        expect(animalClassActivityAt(careClass, "chuva", hour)).toBeLessThanOrEqual(1)
      }
    }
  })

  it("chuva inquieta mais que a deriva assentada, sem apagar o som visual", () => {
    const rain = interiorVigilState({ intensity: 1, phase: "chuva", hour: 22 })
    const drift = interiorVigilState({ intensity: 1, phase: "aguas", hour: 22 })
    const waiting = interiorVigilState({ intensity: 1, phase: "espera", hour: 22 })
    expect(rain.restlessness).toBe(1)
    expect(rain.soundPresence).toBeGreaterThan(drift.soundPresence)
    expect(drift.soundPresence).toBeGreaterThan(waiting.soundPresence)
    expect(waiting.soundPresence).toBeGreaterThan(0.2)
    expect(rain.ripples).toBeGreaterThan(waiting.ripples)
  })

  it("movimento da frente respeita amplitude e ritmo de cada classe", () => {
    for (const careClass of ANIMAL_CARE_CLASSES) {
      const profile = ANIMAL_CLASS_PROFILES[careClass]
      let peak = 0
      for (let t = 0; t < 30; t += 0.05) {
        const motion = enclosureMotionAt(careClass, 1, 0.37, t)
        expect(Math.abs(motion)).toBeLessThanOrEqual(profile.amplitude + 1e-9)
        peak = Math.max(peak, Math.abs(motion))
      }
      // O movimento aparece de verdade, não é amplitude só no papel.
      expect(peak).toBeGreaterThan(profile.amplitude * 0.5)
      // Atividade zero ou seed parado não inventa movimento.
      expect(enclosureMotionAt(careClass, 0, 0.37, 3)).toBe(0)
    }
    // Grandes herbívoros: lento e pesado; invertebrados: rápido e leve.
    expect(ANIMAL_CLASS_PROFILES["grandes-herbivoros"].rhythmHz).toBeLessThan(
      ANIMAL_CLASS_PROFILES.invertebrados.rhythmHz,
    )
    expect(ANIMAL_CLASS_PROFILES["grandes-herbivoros"].amplitude).toBeGreaterThan(
      ANIMAL_CLASS_PROFILES.invertebrados.amplitude * 4,
    )
  })

  it("lamparina de vigília acende à noite, ronda os pavimentos e apaga de dia", () => {
    expect(vigilLampAt(12).lit).toBe(0)
    expect(vigilLampAt(22).lit).toBe(1)
    expect(vigilLampAt(0).lit).toBe(1)
    expect(vigilLampAt(19.35).lit).toBeGreaterThan(0)
    expect(vigilLampAt(19.35).lit).toBeLessThan(1)
    expect(vigilLampAt(4.75).lit).toBeGreaterThan(0)
    expect(vigilLampAt(4.75).lit).toBeLessThan(1)
    expect(vigilLampAt(8).lit).toBe(0)

    // A ronda desce do superior ao inferior ao longo da noite.
    const decks = [20, 22.5, 0.5, 3].map((hour) => vigilLampAt(hour).deck)
    expect(decks).toEqual([2, 1, 0, 1])
    for (const hour of [20, 22.5, 0.5, 3]) {
      const lamp = vigilLampAt(hour)
      expect(Math.abs(lamp.position[0])).toBeLessThanOrEqual(44)
      expect(Math.abs(lamp.position[2])).toBeLessThan(2.6)
      expect(lamp.position[1]).toBeCloseTo(DECK_FLOOR_Y[lamp.deck] + 1.25, 6)
    }
    // De dia descansa apagada no canto da família do superior.
    const day = vigilLampAt(12)
    expect(day.deck).toBe(2)
    expect(day.position[0]).toBeGreaterThan(50)
  })

  it("layout determinístico, frentes fora da passagem e classes nos pavimentos", () => {
    const a = buildInteriorVigilLayout("alta")
    expect(a).toEqual(buildInteriorVigilLayout("alta"))
    expect(buildInteriorVigilLayout("alta", 7)).not.toEqual(a)

    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildInteriorVigilLayout(quality)
      expect(layout.fronts).toHaveLength(VIGIL_FRONT_COUNTS[quality])
      const violations = layout.fronts.filter((front) => {
        const [x, y, z] = front.position
        return (
          Math.abs(x) > 62 ||
          Math.abs(z) < 4.2 ||
          Math.abs(z) > 4.6 ||
          y < DECK_FLOOR_Y[front.deck] ||
          y > DECK_FLOOR_Y[front.deck] + 3.2 ||
          front.size.some((s) => s <= 0) ||
          front.deck !== ANIMAL_CLASS_PROFILES[front.careClass].deck
        )
      })
      expect(violations).toEqual([])
      // Todas as classes aparecem em qualquer qualidade.
      expect(new Set(layout.fronts.map((front) => front.careClass)).size).toBe(
        ANIMAL_CARE_CLASSES.length,
      )
    }
    // Grandes herbívoros embaixo, aves em cima (ANO-DENTRO §3).
    expect(ANIMAL_CLASS_PROFILES["grandes-herbivoros"].deck).toBe(0)
    expect(ANIMAL_CLASS_PROFILES.aves.deck).toBe(2)
  })

  it("luz da vigília montada sempre com a camada, sem montar no crepúsculo", () => {
    const source = readFileSync(
      new URL("./environment-vigilia.tsx", import.meta.url),
      "utf8",
    )
    // O pointLight não pode nascer dentro do condicional do halo:
    // contagem de luzes mudando recompila os materiais standard.
    const haloGate = source.indexOf("state.vigilLight > 0.01")
    const light = source.indexOf("<pointLight")
    expect(light).toBeGreaterThan(-1)
    expect(haloGate).toBeGreaterThan(light)
  })

  it("luz da vigília não nasce na selagem nem morre na saída", () => {
    // A camada visual só existe na viagem, mas a luz pontual dela
    // montando na selagem (e desmontando no pouso) muda a contagem
    // de luzes e recompila todo material standard bem na passagem
    // central — mesmo apagada às 10h, ela conta no programa. O
    // unificado monta a vigília sempre (keepLight): fora da viagem
    // só a luz apagada fica, sem frentes/ondulações/halo.
    const unified = readFileSync(
      new URL("./environment-unificado.tsx", import.meta.url),
      "utf8",
    )
    expect(unified).not.toContain('on("vigilia")')
    expect(unified).toContain("keepLight")
    const source = readFileSync(
      new URL("./environment-vigilia.tsx", import.meta.url),
      "utf8",
    )
    expect(source).toContain("keepLight")
    // Intensidade 0 com keepLight: só a luz, nenhum ShaderLayer.
    const lightOnly = source.slice(
      source.indexOf("state.intensity <= 0"),
      source.indexOf('name="Interior_Vigilia"'),
    )
    expect(lightOnly).toContain("<pointLight")
    expect(lightOnly).not.toContain("ShaderLayer")
  })

  it("orçamento medido: teto de 3 draw calls, halo só à noite", () => {
    const night = interiorVigilBudget("alta", {
      intensity: 1,
      phase: "chuva",
      hour: 22,
    })
    expect(night.drawCalls).toBe(3)
    expect(night.shadowDrawCalls).toBe(0)
    expect(night.fronts).toBe(VIGIL_FRONT_COUNTS.alta)
    expect(night.ripples).toBe(night.fronts)
    expect(night.pointLights).toBe(1)
    expect(night.triangles).toBe(night.fronts * 4 + 2)

    // Meio-dia: frentes e ondulações, lamparina apagada — mas a luz
    // continua montada (intensidade 0): montar/desmontar no
    // crepúsculo mudaria a contagem de luzes e recompilaria todo
    // material standard no meio da viagem, mesma régua das luzes
    // de pavimento do interior. Só o halo (draw call) some de dia.
    const noon = interiorVigilBudget("alta", {
      intensity: 1,
      phase: "aguas",
      hour: 12,
    })
    expect(noon.state.vigilLight).toBe(0)
    expect(noon.pointLights).toBe(1)
    expect(noon.drawCalls).toBeLessThanOrEqual(2)
    expect(noon.triangles).toBeLessThan(night.triangles)

    // Qualidade escala contagem, não draw calls.
    const low = interiorVigilBudget("baixa", {
      intensity: 1,
      phase: "chuva",
      hour: 22,
    })
    expect(low.drawCalls).toBe(3)
    expect(low.fronts).toBe(VIGIL_FRONT_COUNTS.baixa)
    expect(low.triangles).toBeLessThan(night.triangles)
  })
})
