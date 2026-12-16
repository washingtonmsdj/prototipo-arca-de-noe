import { describe, expect, it } from "vitest"
import {
  ADAPTIVE_SHED_LAYERS,
  adaptiveEnvironmentBudget,
  adaptiveQualityDecision,
  createAdaptiveQualityState,
  desiredAdaptiveLevel,
  stepAdaptiveQuality,
  type AdaptiveQualityState,
} from "./environment-adaptativo-config"
import { unifiedEnvironmentBudget } from "./environment-unificado-config"
import { environmentBudget } from "./environment-config"

/** Alimenta FPS constante declarado em amostras de 0,5 s. */
function feed(
  state: AdaptiveQualityState,
  fps: number,
  seconds: number,
): AdaptiveQualityState {
  let s = state
  for (let t = 0; t < seconds; t += 0.5) s = stepAdaptiveQuality(s, fps, 0.5)
  return s
}

const enabled = (ceiling: "baixa" | "media" | "alta" = "alta") =>
  createAdaptiveQualityState({ enabled: true, ceiling, targetFps: 60 })

describe("qualidade adaptativa por FPS declarado", () => {
  it("padrão neutro exato: desligado ignora FPS e orçamento é o do teto", () => {
    const off = createAdaptiveQualityState({ ceiling: "media" })
    const after = feed(off, 8, 30)
    expect(after.level).toBe(0)
    expect(after.changes).toBe(0)
    expect(adaptiveQualityDecision(after).quality).toBe("media")
    expect(adaptiveQualityDecision(after).shedLayers).toEqual([])

    const options = { intensity: 1, state: "obra" as const, season: "primavera" as const }
    const { budget, baseline } = adaptiveEnvironmentBudget(after, options)
    expect(budget).toBe(baseline)
    expect(budget.triangles).toBe(
      unifiedEnvironmentBudget("media", options).triangles,
    )
    // Ligado mas ainda no teto também é identidade.
    const on = adaptiveEnvironmentBudget(enabled(), options)
    expect(on.budget).toBe(on.baseline)
  })

  it("amostra inválida não é FPS baixo: nada muda", () => {
    const s = enabled()
    for (const fps of [0, -12, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(stepAdaptiveQuality(s, fps, 0.5)).toBe(s)
    }
    expect(stepAdaptiveQuality(s, 20, 0)).toBe(s)
    expect(stepAdaptiveQuality(s, 20, Number.NaN)).toBe(s)
  })

  it("desce degrau a degrau com histerese, nunca de uma vez", () => {
    let s = enabled()
    s = feed(s, 30, 0.5)
    expect(s.level).toBe(0) // queda severa ainda não sustentou 0,75 s
    s = feed(s, 30, 0.5)
    expect(s.level).toBe(1)
    expect(adaptiveQualityDecision(s).quality).toBe("media")
    // Cooldown segura o próximo degrau mesmo com FPS ainda baixo.
    s = feed(s, 30, 2)
    expect(s.level).toBe(1)
    s = feed(s, 30, 30)
    expect(s.level).toBe(3)
    expect(s.changes).toBe(3)
    const decision = adaptiveQualityDecision(s)
    expect(decision.quality).toBe("baixa")
    expect(decision.shedLayers).toEqual(ADAPTIVE_SHED_LAYERS)
  })

  it("só sobe com folga sustentada, um degrau por vez", () => {
    let s = feed(enabled(), 30, 1)
    expect(s.level).toBe(1)
    s = feed(s, 60, 5)
    expect(s.level).toBe(1) // folga curta não sobe
    s = feed(s, 60, 30)
    expect(s.level).toBe(0)
    expect(s.changes).toBe(2)
    expect(adaptiveQualityDecision(s).quality).toBe("alta")
  })

  it("FPS oscilando não faz a qualidade oscilar junto", () => {
    let s = enabled()
    for (let t = 0; t < 40; t += 0.5) {
      s = stepAdaptiveQuality(s, t % 1 === 0 ? 45 : 60, 0.5)
    }
    expect(s.changes).toBeLessThanOrEqual(1)
    expect(s.level).toBeLessThanOrEqual(1)
  })

  it("teto do jogador manda: nunca sobe acima, fundo conforme o teto", () => {
    expect(enabled("alta").maxLevel).toBe(3)
    expect(enabled("media").maxLevel).toBe(2)
    expect(enabled("baixa").maxLevel).toBe(1)
    const media = feed(enabled("media"), 10, 60)
    expect(media.level).toBe(2)
    expect(adaptiveQualityDecision(media).quality).toBe("baixa")
    const baixa = feed(enabled("baixa"), 10, 60)
    expect(baixa.level).toBe(1)
    expect(adaptiveQualityDecision(baixa).quality).toBe("baixa")
    // FPS acima do alvo não inventa qualidade acima do teto.
    const folgado = feed(enabled("media"), 144, 20)
    expect(folgado.level).toBe(0)
    expect(adaptiveQualityDecision(folgado).quality).toBe("media")
  })

  it("alvo declarado manda: 30 FPS num alvo de 30 é folga, não queda", () => {
    const s = feed(
      createAdaptiveQualityState({ enabled: true, targetFps: 30 }),
      30,
      20,
    )
    expect(s.level).toBe(0)
    expect(createAdaptiveQualityState({ targetFps: 0 }).targetFps).toBe(60)
    expect(desiredAdaptiveLevel(1, "alta")).toBe(0)
    expect(desiredAdaptiveLevel(0.8, "alta")).toBe(1)
    expect(desiredAdaptiveLevel(0.6, "alta")).toBe(2)
    expect(desiredAdaptiveLevel(0.4, "baixa")).toBe(1)
  })

  it("orçamento medido: fundo economiza e só corta decoração", () => {
    const options = {
      intensity: 1,
      state: "obra" as const,
      season: "primavera" as const,
    }
    const bottom = { ...enabled(), level: 3 }
    const { budget, baseline } = adaptiveEnvironmentBudget(bottom, options)
    expect(budget.triangles).toBeLessThan(baseline.triangles)
    expect(budget.drawCalls).toBeLessThanOrEqual(baseline.drawCalls)
    const ids = budget.layers.map((l) => l.id)
    for (const shed of ADAPTIVE_SHED_LAYERS) expect(ids).not.toContain(shed)
    // Conteúdo do estado permanece: canteiro, mercado e campo ficam.
    expect(ids).toContain("canteiro")
    expect(ids).toContain("mercado")
    expect(ids).toContain("colheita")
    // layersOff de quem integra é respeitado e nunca re-ligado.
    const custom = adaptiveEnvironmentBudget(bottom, {
      ...options,
      layersOff: ["mercado"],
    })
    expect(custom.budget.layers.map((l) => l.id)).not.toContain("mercado")
  })

  it("na viagem o alívio mantém a vigília: ela carrega a luz pontual", () => {
    // Desmontar a vigília no fundo do adaptativo mudava a contagem
    // de luzes e recompilava todo material standard justamente com
    // o FPS baixo — e de novo ao recuperar. Alívio só corta camada
    // sem luz (vida/luz/entardecer/trilhas); base/interior/vigília
    // têm luz e nunca entram na lista.
    for (const lit of ["base", "interior", "vigilia"] as const) {
      expect(ADAPTIVE_SHED_LAYERS).not.toContain(lit)
    }
    const bottom = { ...enabled(), level: 3 }
    const { budget, baseline } = adaptiveEnvironmentBudget(bottom, {
      intensity: 1,
      state: "viagem",
    })
    const ids = budget.layers.map((l) => l.id)
    expect(ids).toContain("interior")
    expect(ids).toContain("limpeza")
    expect(ids).toContain("estoque")
    expect(ids).toContain("vigilia")
    expect(budget.triangles).toBeLessThan(baseline.triangles)
  })

  it("degrau decidido alivia o ambiente base sem cortar camada", () => {
    // A cena repassa decision.quality às camadas base (ambiente,
    // canteiro, interior, pouso) via onQualityChange: sob FPS baixo
    // sustentado a base desce junto, com menos triângulos de
    // decoração e os mesmos draw calls — conteúdo intacto.
    const alta = environmentBudget("alta")
    const dropped = feed(enabled(), 30, 12)
    const decision = adaptiveQualityDecision(dropped)
    expect(decision.quality).not.toBe("alta")
    const relieved = environmentBudget(decision.quality)
    expect(relieved.triangles).toBeLessThan(alta.triangles)
    expect(relieved.drawCalls).toBe(alta.drawCalls)
    // Desligado, a decisão é o teto: base segue em "alta" (neutro).
    const off = adaptiveQualityDecision(
      createAdaptiveQualityState({ ceiling: "alta", targetFps: 60 }),
    )
    expect(off.quality).toBe("alta")
  })

  it("controlador é puro e determinístico", () => {
    const s = enabled()
    const a = feed(s, 42, 6)
    const b = feed(s, 42, 6)
    expect(a).toEqual(b)
    expect(s.level).toBe(0)
    expect(s.smoothedFps).toBeNull()
  })
})
