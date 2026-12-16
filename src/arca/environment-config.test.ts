import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  activeCloudPuffs,
  activeStars,
  darknessAt,
  birdDepthWrite,
  birdPoseAt,
  BIRD_WINDOW,
  activeDebris,
  activePuddles,
  activeRainDrops,
  CANTEIRO_BOUNDS,
  createEnvironmentPaletteCache,
  effectiveWind,
  ENVIRONMENT_COUNTS,
  ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT,
  ENVIRONMENT_SHADOW_MAP_SIZE,
  environmentFogFactor,
  environmentShadowNormalBias,
  environmentBudget,
  environmentEpilogueBudget,
  environmentLivingBudget,
  environmentNightSkyBudget,
  environmentSeasonBudget,
  environmentFloodBudget,
  environmentWeatherBudget,
  FLOOD_COUNTS,
  floodRiverWidth,
  floodStage,
  floodSurfaceY,
  groundColorDrying,
  isFloodScatterClear,
  moonIlluminationAt,
  moonPositionAt,
  mudFactor,
  nightSkyStateAt,
  NIGHT_SKY_COUNTS,
  isPlantable,
  livingEnvironmentState,
  paletteAfterRain,
  pieceBudgetOf,
  paletteAt,
  paletteWithRain,
  paletteWithSeason,
  scatterClouds,
  scatterDebris,
  scatterHills,
  scatterMud,
  scatterPuddles,
  scatterRain,
  scatterRocks,
  scatterStars,
  scatterVegetation,
  STAR_SPHERE_RADIUS,
  seasonVisualState,
  sunPositionAfterRain,
  sunPositionAt,
  sunPositionWithSeason,
  twilightAt,
  valleySeasonAt,
  WEATHER_COUNTS,
} from "./environment-config"

describe("ambiente do canteiro", () => {
  it("vegetação e rochas nunca invadem terreno, arca/rampa/pátio nem o rio", () => {
    for (const quality of ["baixa", "media", "alta"] as const) {
      for (const item of [...scatterVegetation(quality), ...scatterRocks(quality)]) {
        expect(isPlantable(item.x, item.z)).toBe(true)
        const t = CANTEIRO_BOUNDS.terrain
        const insideTerrain =
          item.x >= t.minX - 14 && item.x <= t.maxX + 14 &&
          item.z >= t.minZ - 14 && item.z <= t.maxZ + 14
        expect(insideTerrain).toBe(false)
        expect(item.x < CANTEIRO_BOUNDS.river.minX || item.x > CANTEIRO_BOUNDS.river.maxX).toBe(true)
      }
    }
  })

  it("exclusão cobre arca, rampa e pátio de trabalho", () => {
    expect(isPlantable(0, 0)).toBe(false) // centro da arca
    expect(isPlantable(-55, 30)).toBe(false) // rampa/porta
    expect(isPlantable(0, 70)).toBe(false) // oficina/estoque
    expect(isPlantable(151, 300)).toBe(false) // corredor do rio
    expect(isPlantable(-300, 0)).toBe(true) // anel distante a oeste
  })

  it("scatter é determinístico e respeita as contagens", () => {
    expect(scatterVegetation("alta")).toEqual(scatterVegetation("alta"))
    expect(scatterVegetation("alta")).toHaveLength(ENVIRONMENT_COUNTS.alta.trees)
    expect(scatterRocks("media")).toHaveLength(ENVIRONMENT_COUNTS.media.rocks)
    expect(scatterHills("baixa")).toHaveLength(ENVIRONMENT_COUNTS.baixa.hills)
    expect(scatterVegetation("alta", 1)).not.toEqual(scatterVegetation("alta", 2))
  })

  it("orçamento: 7 draw calls e tris dentro do teto por qualidade", () => {
    expect(environmentBudget("alta")).toEqual({
      drawCalls: 7,
      shadowDrawCalls: 0,
      triangles: 528 + 48 + 64 + 900 * 44 + 120 * 20 + 28 * 14,
    })
    expect(environmentBudget("alta").triangles).toBeLessThan(45_000)
    expect(environmentBudget("baixa").triangles).toBeLessThan(20_000)
  })

  it("shadow map alivia por qualidade sem mudar a alta (Agente 1)", () => {
    // Alta é identidade com o mapa histórico; degraus do adaptativo
    // cortam texels (4×/16×), nunca cobertura nem conteúdo.
    expect(ENVIRONMENT_SHADOW_MAP_SIZE).toEqual({
      baixa: 512,
      media: 1024,
      alta: 2048,
    })
  })

  it("bias normal da sombra = meio texel por qualidade (Agente 1)", () => {
    // Câmera de 480 m: texel 0,234/0,469/0,938 m. Meio texel limpa
    // o acne sem descolar a sombra além do próprio texel.
    expect(ENVIRONMENT_SHADOW_CAMERA_HALF_EXTENT).toBe(240)
    expect(environmentShadowNormalBias("alta")).toBeCloseTo(480 / 2048 / 2)
    expect(environmentShadowNormalBias("media")).toBeCloseTo(480 / 1024 / 2)
    expect(environmentShadowNormalBias("baixa")).toBeCloseTo(480 / 512 / 2)
    expect(environmentShadowNormalBias("baixa"))
      .toBeGreaterThan(environmentShadowNormalBias("alta"))
  })

  it("névoa das águas segue a fórmula do three e entra nos shaders (Agente 1)", () => {
    // O three mistura p/ a cor da névoa com smoothstep(near, far,
    // profundidade) — rio/lâmina/detritos são ShaderMaterial sem
    // chunk de fog e ficavam saturados contra o chão enevoado,
    // com a ponta do rio (430 m) recortando no horizonte.
    const p = paletteAt(10)
    expect(environmentFogFactor(0, p.fogNear, p.fogFar)).toBe(0)
    expect(environmentFogFactor(p.fogNear, p.fogNear, p.fogFar)).toBe(0)
    expect(environmentFogFactor(p.fogFar, p.fogNear, p.fogFar)).toBe(1)
    expect(environmentFogFactor(900, p.fogNear, p.fogFar)).toBe(1)
    const mid = environmentFogFactor(
      (p.fogNear + p.fogFar) / 2, p.fogNear, p.fogFar)
    expect(mid).toBeCloseTo(0.5)
    // Ponta do rio às 10h: mais da metade do caminho p/ a névoa,
    // como o chão padrão ao redor dela.
    expect(environmentFogFactor(
      CANTEIRO_BOUNDS.river.halfLength, p.fogNear, p.fogFar,
    )).toBeGreaterThan(0.5)
    // Fiação: os três shaders de água misturam pela profundidade e
    // a paleta alimenta os uniforms compartilhados.
    const scene = readFileSync(
      new URL("./environment-scene.tsx", import.meta.url), "utf8")
    // 3 definições (rio/lâmina/detritos) + 4 chamadas (rio tem o
    // ramo legado e o vivo).
    expect(scene.match(/sceneFog\(/g)).toHaveLength(7)
    expect(scene).toContain("fogUniforms.uFogColor.value.set(palette.fog)")
    expect(scene).toContain("...fogUniforms")
  })

  it("paleta das 10h reproduz a iluminação atual da ArcaScene", () => {
    const p = paletteAt(10)
    expect(p.fog).toBe("#aab5a1")
    expect(p.fogNear).toBe(190)
    expect(p.fogFar).toBe(620)
    expect(p.sunIntensity).toBe(2.3)
    expect(p.hemisphereSky).toBe("#fff0d9")
    expect(p.ambientIntensity).toBe(1.05)
  })

  it("paleta interpola e dá a volta no relógio sem quebrar", () => {
    for (const hour of [0, 3, 5.5, 9.3, 12, 18.4, 23.9, 24, 25, -2]) {
      const p = paletteAt(hour)
      expect(p.fog).toMatch(/^#[0-9a-f]{6}$/)
      expect(p.fogFar).toBeGreaterThan(p.fogNear)
      expect(p.sunIntensity).toBeGreaterThan(0)
    }
    expect(paletteAt(19).sunIntensity).toBeLessThan(paletteAt(13).sunIntensity)
  })

  it("sol das 10h fica perto da posição atual e sobe até o meio-dia", () => {
    const [x, y, z] = sunPositionAt(10)
    expect(x).toBeLessThan(0)
    expect(y).toBeGreaterThan(140)
    expect(z).toBeGreaterThan(80)
    expect(sunPositionAt(12.5)[1]).toBeGreaterThan(y)
    expect(sunPositionAt(6)[1]).toBeLessThan(60)
  })

  it("chuva 0 é neutra: paleta intacta e orçamento da rodada 1", () => {
    const palette = paletteAt(10)
    expect(paletteWithRain(palette, 0)).toBe(palette)
    expect(environmentWeatherBudget("alta", 0)).toEqual({
      ...environmentBudget("alta"),
      cloudPuffs: 0,
      rainDrops: 0,
    })
    expect(environmentWeatherBudget("alta", 0).drawCalls).toBe(7)
    expect(effectiveWind(0)).toBe(0)
  })

  it("chuva escurece, fecha a névoa e enfraquece o sol em qualquer hora", () => {
    for (const hour of [6, 10, 13, 17.5, 21]) {
      const dry = paletteAt(hour)
      const wet = paletteWithRain(dry, 1)
      expect(wet.fogFar).toBeLessThan(dry.fogFar)
      expect(wet.fogNear).toBeLessThan(dry.fogNear)
      expect(wet.sunIntensity).toBeLessThan(dry.sunIntensity)
      expect(wet.sunIntensity).toBeGreaterThan(0)
      expect(wet.fog).toMatch(/^#[0-9a-f]{6}$/)
      const half = paletteWithRain(dry, 0.5)
      expect(half.fogFar).toBeLessThan(dry.fogFar)
      expect(half.fogFar).toBeGreaterThan(wet.fogFar)
    }
    // Intensidade fora de 0–1 é clampada, não quebra a paleta.
    expect(paletteWithRain(paletteAt(10), 5)).toEqual(paletteWithRain(paletteAt(10), 1))
    const dry = paletteAt(10)
    expect(paletteWithRain(dry, -1)).toBe(dry)
  })

  it("orçamento do clima: +2 draw calls e tris medidos por intensidade", () => {
    const full = environmentWeatherBudget("alta", 1)
    expect(full.drawCalls).toBe(9)
    expect(full.shadowDrawCalls).toBe(0)
    expect(full.cloudPuffs).toBe(WEATHER_COUNTS.alta.cloudPuffs)
    expect(full.rainDrops).toBe(WEATHER_COUNTS.alta.rainDrops)
    expect(full.triangles).toBe(
      environmentBudget("alta").triangles + 200 * 20 + 5000 * 2,
    )
    expect(full.triangles).toBeLessThan(60_000)
    expect(environmentWeatherBudget("baixa", 1).triangles).toBeLessThan(25_000)
    // Nuvens saturam antes da chuva cheia; gotas crescem linearmente.
    expect(activeCloudPuffs("alta", 0.7)).toBe(WEATHER_COUNTS.alta.cloudPuffs)
    expect(activeCloudPuffs("alta", 0.2)).toBeGreaterThan(0)
    expect(activeRainDrops("alta", 0.5)).toBe(2500)
    expect(activeRainDrops("alta", 0)).toBe(0)
  })

  it("nuvens e chuva são determinísticas e ficam nos bounds declarados", () => {
    expect(scatterClouds("alta")).toEqual(scatterClouds("alta"))
    expect(scatterClouds("alta")).toHaveLength(WEATHER_COUNTS.alta.cloudPuffs)
    for (const puff of scatterClouds("alta")) {
      expect(puff.y).toBeGreaterThan(130)
      expect(puff.y).toBeLessThan(255)
      expect(Math.hypot(puff.x, puff.z)).toBeLessThan(760)
    }
    expect(scatterRain("media")).toEqual(scatterRain("media"))
    expect(scatterRain("media")).toHaveLength(WEATHER_COUNTS.media.rainDrops)
    for (const drop of scatterRain("baixa")) {
      expect(Math.hypot(drop.x, drop.z)).toBeLessThanOrEqual(120)
      expect(drop.y).toBeGreaterThanOrEqual(0)
      expect(drop.y).toBeLessThanOrEqual(55)
    }
  })

  it("vento nasce da chuva, mas aceita prop explícita", () => {
    expect(effectiveWind(0.6)).toBe(0.6)
    expect(effectiveWind(0, 0.8)).toBe(0.8)
    expect(effectiveWind(1, 0)).toBe(0)
    expect(effectiveWind(2)).toBe(1)
  })

  it("águas 0 são neutras: orçamento das rodadas 1–2 e estágio seco", () => {
    expect(floodStage(0)).toBe("seco")
    expect(floodSurfaceY(0)).toBe(CANTEIRO_BOUNDS.river.surfaceY)
    expect(environmentFloodBudget("alta", 0, 0)).toEqual({
      ...environmentWeatherBudget("alta", 0),
      puddles: 0,
      debris: 0,
      mudPatches: 0,
    })
    expect(environmentFloodBudget("alta", 0.6, 0).drawCalls).toBe(
      environmentWeatherBudget("alta", 0.6).drawCalls,
    )
    expect(activePuddles("alta", 0)).toBe(0)
    expect(activeDebris("alta", 0)).toBe(0)
    expect(mudFactor(0, 0)).toBe(0)
  })

  it("cota sobe do rio ao pátio e prevalece ao redor do casco", () => {
    let previous = floodSurfaceY(0)
    for (const level of [0.1, 0.28, 0.5, 0.82, 1]) {
      expect(floodSurfaceY(level)).toBeGreaterThan(previous)
      previous = floodSurfaceY(level)
    }
    // ~0,28 alcança a margem/pátio (y ≈ -0,3); 0,5 já é lâmina sobre ele.
    expect(floodSurfaceY(0.28)).toBeGreaterThan(-0.6)
    expect(floodSurfaceY(0.28)).toBeLessThan(0)
    expect(floodSurfaceY(0.5)).toBeGreaterThan(0)
    expect(floodSurfaceY(1)).toBeCloseTo(5.6, 5)
    expect(floodSurfaceY(5)).toBe(floodSurfaceY(1)) // clamp
    expect(floodStage(0.1)).toBe("rio-subindo")
    expect(floodStage(0.4)).toBe("transbordando")
    expect(floodStage(0.6)).toBe("lamina-no-canteiro")
    expect(floodStage(0.95)).toBe("aguas-prevalecem")
    // Transbordo avança para oeste: borda oeste sai do corredor do rio.
    const westEdge = CANTEIRO_BOUNDS.river.maxX - floodRiverWidth(1)
    expect(westEdge).toBeLessThan(CANTEIRO_BOUNDS.river.minX)
    expect(westEdge).toBeGreaterThan(0)
  })

  it("orçamento das águas: +4 draw calls e tris medidos por qualidade", () => {
    const full = environmentFloodBudget("alta", 0, 1)
    expect(full.drawCalls).toBe(environmentBudget("alta").drawCalls + 4)
    expect(full.shadowDrawCalls).toBe(0)
    expect(full.puddles).toBe(FLOOD_COUNTS.alta.puddles)
    expect(full.debris).toBe(FLOOD_COUNTS.alta.debris)
    expect(full.triangles).toBe(
      environmentBudget("alta").triangles + 24 * 24 * 2 + 140 * 16 + 120 * 12,
    )
    expect(full.triangles).toBeLessThan(55_000)
    expect(environmentFloodBudget("baixa", 1, 1).triangles).toBeLessThan(30_000)
    // Poças cedo, detritos só após o transbordo.
    expect(activePuddles("alta", 0.45)).toBe(FLOOD_COUNTS.alta.puddles)
    expect(activePuddles("alta", 0.1)).toBeGreaterThan(0)
    expect(activeDebris("alta", 0.3)).toBe(0)
    expect(activeDebris("alta", 0.8)).toBe(FLOOD_COUNTS.alta.debris)
    // Lama sozinha (recuo completo) também custa os 4 calls declarados.
    const mudOnly = environmentFloodBudget("media", 0, 0, 0.8)
    expect(mudOnly.drawCalls).toBe(environmentBudget("media").drawCalls + 4)
    expect(mudOnly.mudPatches).toBe(FLOOD_COUNTS.media.mudPatches)
  })

  it("poças, lama e detritos nunca nascem no casco nem na rampa", () => {
    expect(isFloodScatterClear(0, 0)).toBe(false) // casco
    expect(isFloodScatterClear(-55, 30)).toBe(false) // rampa
    expect(isFloodScatterClear(0, 40)).toBe(true) // pátio
    for (const quality of ["baixa", "media", "alta"] as const) {
      for (const item of [...scatterPuddles(quality), ...scatterMud(quality)]) {
        expect(isFloodScatterClear(item.x, item.z)).toBe(true)
      }
      for (const item of scatterDebris(quality)) {
        // Deriva em +z com x fixo: fora da faixa do casco, nunca atravessa.
        expect(Math.abs(item.x)).toBeGreaterThan(70)
        expect(item.z).toBeGreaterThanOrEqual(-210)
        expect(item.z).toBeLessThanOrEqual(210)
      }
    }
    expect(scatterPuddles("alta")).toEqual(scatterPuddles("alta"))
    expect(scatterDebris("media")).toHaveLength(FLOOD_COUNTS.media.debris)
    expect(scatterMud("baixa")).toHaveLength(FLOOD_COUNTS.baixa.mudPatches)
  })

  it("lama nasce do recuo, não da subida", () => {
    expect(mudFactor(0.8, 0.8)).toBe(0) // no pico
    expect(mudFactor(0.8, 0.9)).toBe(0) // ainda subindo
    expect(mudFactor(0.8, 0.5)).toBeGreaterThan(0)
    expect(mudFactor(0.8, 0)).toBe(1) // recuo completo, lama máxima
    expect(mudFactor(0.3, 0)).toBeLessThan(mudFactor(0.8, 0))
  })

  it("epílogo neutro: orçamento idêntico ao das rodadas 1–3", () => {
    expect(environmentEpilogueBudget("alta", 0, 0)).toEqual({
      ...environmentFloodBudget("alta", 0, 0),
      rainbow: false,
      bird: false,
    })
    expect(environmentEpilogueBudget("alta", 0.6, 0.8, 0.5, 0, "ausente").drawCalls).toBe(
      environmentFloodBudget("alta", 0.6, 0.8, 0.5).drawCalls,
    )
    const palette = paletteAt(10)
    expect(paletteAfterRain(palette, 0)).toBe(palette)
    expect(sunPositionAfterRain(10, 0)).toEqual(sunPositionAt(10))
    expect(groundColorDrying(palette.ground, 0)).toBe(palette.ground)
    expect(birdPoseAt("ausente", 0.5).visible).toBe(false)
  })

  it("arco soma 1 draw call e ave soma 6, com tris medidos", () => {
    const full = environmentEpilogueBudget("alta", 0, 0, 0, 1, "volta-com-ramo")
    expect(full.drawCalls).toBe(environmentBudget("alta").drawCalls + 7)
    expect(full.shadowDrawCalls).toBe(0)
    expect(full.triangles).toBe(
      environmentBudget("alta").triangles + 192 + (140 + 80 + 2 * 2 + 2 + 24),
    )
    expect(full.triangles).toBeLessThan(45_000)
    expect(environmentEpilogueBudget("baixa", 0, 0, 0, 0.5).drawCalls).toBe(
      environmentBudget("baixa").drawCalls + 1,
    )
    // Intensidade clampada: arco negativo não desenha.
    expect(environmentEpilogueBudget("alta", 0, 0, 0, -1).rainbow).toBe(false)
  })

  it("luz pós-chuva abre a névoa, aquece o sol e baixa a elevação", () => {
    for (const hour of [8, 10, 13, 17.5]) {
      const dry = paletteAt(hour)
      const clear = paletteAfterRain(dry, 1)
      expect(clear.fogFar).toBeGreaterThan(dry.fogFar)
      expect(clear.fogNear).toBeGreaterThan(dry.fogNear)
      expect(clear.sunIntensity).toBeGreaterThan(dry.sunIntensity)
      expect(clear.fog).toMatch(/^#[0-9a-f]{6}$/)
      const half = paletteAfterRain(dry, 0.5)
      expect(half.fogFar).toBeGreaterThan(dry.fogFar)
      expect(half.fogFar).toBeLessThan(clear.fogFar)
      // Sol baixo sem mudar azimute.
      const [x, y, z] = sunPositionAfterRain(hour, 1)
      const [ox, oy, oz] = sunPositionAt(hour)
      expect(x).toBe(ox)
      expect(z).toBe(oz)
      // Baixa em direção ao dourado; sol já baixo (17,5h) não sobe.
      expect(y).toBeLessThanOrEqual(oy)
      expect(y).toBeGreaterThan(40)
    }
    expect(sunPositionAfterRain(10, 1)[1]).toBeLessThan(sunPositionAt(10)[1])
    expect(paletteAfterRain(paletteAt(10), 5)).toEqual(paletteAfterRain(paletteAt(10), 1))
  })

  it("terra secando sai do marrom para o verde novo", () => {
    const channels = (hex: string) => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ]
    const mud = "#4a3a28"
    const dry = groundColorDrying(mud, 0.4)
    const green = groundColorDrying(mud, 1)
    expect(dry).toMatch(/^#[0-9a-f]{6}$/)
    // Secando clareia; verdejando, o canal verde passa o vermelho.
    expect(channels(dry)[0]).toBeGreaterThan(channels(mud)[0])
    expect(channels(green)[1]).toBeGreaterThan(channels(green)[0])
    expect(groundColorDrying(mud, 5)).toBe(green)
  })

  it("ave: sai da abertura, volta, volta com ramo e não volta (Gn 8:6–12)", () => {
    const start = birdPoseAt("sai", 0)
    expect(start.position).toEqual(BIRD_WINDOW)
    expect(start.visible).toBe(true)
    expect(start.branch).toBe(false)
    const far = birdPoseAt("sai", 1)
    expect(Math.hypot(far.position[0], far.position[2])).toBeGreaterThan(300)
    expect(far.position[1]).toBeGreaterThan(60)
    // Volta é o caminho inverso e pousa na abertura, asas paradas.
    expect(birdPoseAt("volta", 0).position).toEqual(far.position)
    const landed = birdPoseAt("volta", 1)
    expect(landed.position).toEqual(BIRD_WINDOW)
    expect(landed.flapPhase).toBe(0)
    expect(landed.branch).toBe(false)
    // Ramo só no estado do ramo, do começo ao pouso.
    expect(birdPoseAt("volta-com-ramo", 0.2).branch).toBe(true)
    expect(birdPoseAt("volta-com-ramo", 1).branch).toBe(true)
    expect(birdPoseAt("volta-com-ramo", 1).position).toEqual(BIRD_WINDOW)
    // Não volta: some no horizonte (opacidade cai, depois invisível).
    expect(birdPoseAt("nao-volta", 0.9).opacity).toBeLessThan(1)
    // Fade sem depthWrite: transparente escrevendo profundidade faz
    // asa/corpo recortarem um ao outro no sumiço; opaca, escreve
    // (oclusão exata entre as 6 peças). Inválido não escreve.
    expect(birdDepthWrite(1)).toBe(true)
    expect(birdDepthWrite(birdPoseAt("nao-volta", 0.9).opacity)).toBe(false)
    expect(birdDepthWrite(0)).toBe(false)
    expect(birdDepthWrite(Number.NaN)).toBe(false)
    expect(birdPoseAt("nao-volta", 1).visible).toBe(false)
    // Meio do voo: visível, batendo asa, rumo finito.
    const mid = birdPoseAt("sai", 0.5)
    expect(mid.visible).toBe(true)
    expect(mid.opacity).toBe(1)
    expect(Number.isFinite(mid.heading)).toBe(true)
    expect(mid.flapPhase).toBeGreaterThanOrEqual(0)
    expect(mid.flapPhase).toBeLessThan(1)
  })

  it("estação neutra é identidade: paleta, sol e orçamento das rodadas 1–7", () => {
    const palette = paletteAt(10)
    expect(paletteWithSeason(palette)).toBe(palette)
    expect(paletteWithSeason(palette, "neutra", 1)).toBe(palette)
    expect(paletteWithSeason(palette, "inverno-chuvoso", 0)).toBe(palette)
    expect(sunPositionWithSeason(10)).toEqual(sunPositionAt(10))
    expect(sunPositionWithSeason(10, "verao-seco", 0)).toEqual(sunPositionAt(10))
    const neutral = seasonVisualState()
    expect(neutral.intensity).toBe(0)
    expect(neutral.riverLevelOffset).toBe(0)
    expect(neutral.riverWidthScale).toBe(1)
    expect(neutral.crownTint).toBe("#ffffff")
    expect(neutral.groundTint).toBeNull()
    expect(seasonVisualState("inverno-chuvoso", 0)).toEqual(neutral)
    // Orçamento: estação não soma draw call nem triângulo, em nenhuma.
    for (const season of ["primeiras-chuvas", "inverno-chuvoso", "primavera", "verao-seco"] as const) {
      const budget = environmentSeasonBudget("alta", 0, 0, 0, 0, "ausente", season)
      const epilogue = environmentEpilogueBudget("alta", 0, 0)
      expect(budget.drawCalls).toBe(epilogue.drawCalls)
      expect(budget.triangles).toBe(epilogue.triangles)
      expect(budget.shadowDrawCalls).toBe(0)
      expect(budget.season.season).toBe(season)
    }
    expect(environmentSeasonBudget("alta", 0.6, 0.8, 0.5, 1, "volta", "inverno-chuvoso").drawCalls)
      .toBe(environmentEpilogueBudget("alta", 0.6, 0.8, 0.5, 1, "volta").drawCalls)
  })

  it("inverno enche o rio e fecha a névoa; verão seca e abre", () => {
    const winter = seasonVisualState("inverno-chuvoso")
    const summer = seasonVisualState("verao-seco")
    const spring = seasonVisualState("primavera")
    const firstRains = seasonVisualState("primeiras-chuvas")
    // Rio: cheio/turvo no inverno, baixo/claro no verão, primavera no meio.
    expect(winter.riverLevelOffset).toBeGreaterThan(spring.riverLevelOffset)
    expect(spring.riverLevelOffset).toBeGreaterThan(firstRains.riverLevelOffset)
    expect(firstRains.riverLevelOffset).toBeGreaterThan(0)
    expect(summer.riverLevelOffset).toBeLessThan(0)
    expect(winter.riverWidthScale).toBeGreaterThan(1)
    expect(summer.riverWidthScale).toBeLessThan(1)
    expect(winter.riverFlow).toBeGreaterThan(summer.riverFlow)
    expect(winter.riverFoam).toBeGreaterThan(summer.riverFoam)
    // Mata/canteiro: lama no inverno, poeira no verão, verde na primavera.
    expect(winter.wetness).toBe(1)
    expect(winter.canteiroWetness).toBe(1)
    expect(winter.canteiroDust).toBe(0)
    expect(summer.dryness).toBe(1)
    expect(summer.canteiroDust).toBe(1)
    expect(summer.canteiroWetness).toBe(0)
    expect(spring.greenness).toBe(1)
    expect(spring.greenness).toBeGreaterThan(winter.greenness)
    expect(spring.greenness).toBeGreaterThan(summer.greenness)
    // Paleta e sol acompanham, sem apagar a hora.
    for (const hour of [8, 10, 13, 17.5]) {
      const dry = paletteAt(hour)
      const wet = paletteWithSeason(dry, "inverno-chuvoso")
      const hot = paletteWithSeason(dry, "verao-seco")
      expect(wet.fogFar).toBeLessThan(dry.fogFar)
      expect(hot.fogFar).toBeGreaterThan(dry.fogFar)
      expect(wet.sunIntensity).toBeLessThan(dry.sunIntensity)
      expect(hot.sunIntensity).toBeGreaterThan(dry.sunIntensity)
      expect(wet.ground).toMatch(/^#[0-9a-f]{6}$/)
      expect(hot.ground).toMatch(/^#[0-9a-f]{6}$/)
      expect(sunPositionWithSeason(hour, "inverno-chuvoso")[1])
        .toBeLessThan(sunPositionAt(hour)[1])
      expect(sunPositionWithSeason(hour, "verao-seco")[1])
        .toBeGreaterThan(sunPositionAt(hour)[1])
      // Azimute não muda com a estação.
      expect(sunPositionWithSeason(hour, "inverno-chuvoso")[0]).toBe(sunPositionAt(hour)[0])
      expect(sunPositionWithSeason(hour, "verao-seco")[2]).toBe(sunPositionAt(hour)[2])
    }
  })

  it("intensidade interpola a virada e fase do ano mapeia as estações", () => {
    const half = seasonVisualState("inverno-chuvoso", 0.5)
    const full = seasonVisualState("inverno-chuvoso", 1)
    expect(half.wetness).toBe(0.5)
    expect(half.riverLevelOffset).toBe(full.riverLevelOffset / 2)
    expect(half.riverWidthScale).toBeGreaterThan(1)
    expect(half.riverWidthScale).toBeLessThan(full.riverWidthScale)
    expect(half.fogFarScale).toBeLessThan(1)
    expect(half.fogFarScale).toBeGreaterThan(full.fogFarScale)
    // Clamp: intensidade fora de 0–1 não quebra.
    expect(seasonVisualState("verao-seco", 5)).toEqual(seasonVisualState("verao-seco", 1))
    expect(seasonVisualState("verao-seco", -1).intensity).toBe(0)
    // Ano começa nas primeiras chuvas e dá a volta.
    expect(valleySeasonAt(0)).toBe("primeiras-chuvas")
    expect(valleySeasonAt(0.17)).toBe("primeiras-chuvas")
    expect(valleySeasonAt(0.18)).toBe("inverno-chuvoso")
    expect(valleySeasonAt(0.44)).toBe("inverno-chuvoso")
    expect(valleySeasonAt(0.45)).toBe("primavera")
    expect(valleySeasonAt(0.67)).toBe("primavera")
    expect(valleySeasonAt(0.68)).toBe("verao-seco")
    expect(valleySeasonAt(0.99)).toBe("verao-seco")
    expect(valleySeasonAt(1)).toBe("primeiras-chuvas")
    expect(valleySeasonAt(2.3)).toBe("inverno-chuvoso")
    expect(valleySeasonAt(-0.1)).toBe("verao-seco")
  })

  it("chuva do dilúvio manda sobre qualquer estação", () => {
    // Ordem da cena: hora → estação → chuva. Com chuva cheia, a névoa
    // fecha muito além do inverno comum, em qualquer estação.
    for (const season of ["neutra", "inverno-chuvoso", "verao-seco"] as const) {
      const storm = paletteWithRain(paletteWithSeason(paletteAt(10), season), 1)
      expect(storm.fogFar).toBeLessThan(paletteAt(10).fogFar * 0.5)
      expect(storm.sunIntensity).toBeLessThan(paletteAt(10).sunIntensity * 0.4)
    }
  })

  it("céu noturno neutro de dia: visibilidades 0 e orçamento das rodadas 1–8", () => {
    for (const hour of [8, 10, 13, 17]) {
      const night = nightSkyStateAt(hour)
      expect(night.darkness).toBe(0)
      expect(night.starVisibility).toBe(0)
      expect(night.milkyWayVisibility).toBe(0)
      expect(night.moonVisibility).toBe(0)
      expect(activeStars("alta", night)).toBe(0)
    }
    // Intensidade 0 desliga em qualquer hora, sem tocar paleta/orçamento.
    const off = nightSkyStateAt(0, 0)
    expect(off.starVisibility).toBe(0)
    expect(off.moonVisibility).toBe(0)
    const day = environmentNightSkyBudget("alta", 0, 0)
    const season = environmentSeasonBudget("alta", 0, 0)
    expect(day.drawCalls).toBe(season.drawCalls)
    expect(day.triangles).toBe(season.triangles)
    expect(day.stars).toBe(0)
    // Paleta das 10h segue a da ArcaScene, intocada pelos quadros novos.
    expect(paletteAt(10).fog).toBe("#aab5a1")
    expect(paletteAt(10).sunIntensity).toBe(2.3)
  })

  it("noite fecha, amanhecer clareia e crepúsculo tem pico no nascer/pôr", () => {
    expect(darknessAt(0)).toBe(1)
    expect(darknessAt(23)).toBe(1)
    expect(darknessAt(4.5)).toBe(1)
    expect(darknessAt(6)).toBeGreaterThan(0.2)
    expect(darknessAt(6)).toBeLessThan(0.8)
    expect(darknessAt(7)).toBe(0)
    expect(darknessAt(18.6)).toBeGreaterThan(0.1)
    expect(darknessAt(18.6)).toBeLessThan(0.6)
    expect(darknessAt(21)).toBe(1)
    expect(twilightAt(6.25)).toBeGreaterThan(0.95)
    expect(twilightAt(18.6)).toBeGreaterThan(0.95)
    expect(twilightAt(10)).toBeLessThan(0.01)
    expect(twilightAt(0)).toBeLessThan(0.01)
    expect(nightSkyStateAt(6.25).twilightKind).toBe("amanhecer")
    expect(nightSkyStateAt(18.6).twilightKind).toBe("entardecer")
    // Horizonte do crepúsculo é quente; noite fechada é azul profunda.
    expect(paletteAt(18.6).skyHorizon).toBe("#ef8f4d")
    expect(paletteAt(0).skyTop).toBe("#0b1220")
    expect(paletteAt(0).sunIntensity).toBeLessThan(paletteAt(21).sunIntensity)
  })

  it("estrelas e Via Láctea: noite limpa mostra, chuva fecha, lua cheia lava", () => {
    const clear = nightSkyStateAt(0, 1, 0, 0)
    expect(clear.starVisibility).toBe(1)
    expect(clear.milkyWayVisibility).toBeCloseTo(0.62)
    expect(activeStars("alta", clear)).toBe(NIGHT_SKY_COUNTS.alta.stars)
    const storm = nightSkyStateAt(0, 1, 1, 0)
    expect(storm.starVisibility).toBeLessThan(0.1)
    expect(storm.milkyWayVisibility).toBeLessThan(0.05)
    const fullMoon = nightSkyStateAt(0, 1, 0, 0.5)
    expect(fullMoon.starVisibility).toBeLessThan(clear.starVisibility)
    expect(fullMoon.moonVisibility).toBeGreaterThan(0.9)
    // Crepúsculo: poucas estrelas, lua já pode aparecer.
    const dusk = nightSkyStateAt(19.2, 1, 0, 0.5)
    expect(dusk.starVisibility).toBeGreaterThan(0)
    expect(dusk.starVisibility).toBeLessThan(0.7)
  })

  it("lua: fase ilumina o disco e o arco cruza a noite", () => {
    expect(moonIlluminationAt(0)).toBe(0)
    expect(moonIlluminationAt(0.5)).toBe(1)
    expect(moonIlluminationAt(0.25)).toBeCloseTo(0.5)
    expect(moonIlluminationAt(1)).toBe(0)
    // Cheia nasce no entardecer, está alta à meia-noite, desce ao amanhecer.
    expect(moonPositionAt(18.5, 0.5)[1]).toBeGreaterThan(0)
    expect(moonPositionAt(0, 0.5)[1]).toBeGreaterThan(180)
    expect(moonPositionAt(5.5, 0.5)[1]).toBeGreaterThan(0)
    expect(moonPositionAt(12, 0.5)[1]).toBeLessThan(0)
    // Nova acompanha o sol: invisível na noite fechada.
    expect(nightSkyStateAt(0, 1, 0, 0).moonVisibility).toBe(0)
    expect(nightSkyStateAt(0, 1, 0, 0.5).moonIllumination).toBe(1)
  })

  it("scatter de estrelas é determinístico e fica na esfera visível", () => {
    for (const quality of ["baixa", "media", "alta"] as const) {
      const stars = scatterStars(quality)
      expect(stars).toHaveLength(NIGHT_SKY_COUNTS[quality].stars)
      expect(scatterStars(quality)).toEqual(stars)
      // Contagem agregada: expect por estrela estoura o timeout sob carga.
      let violations = 0
      for (const star of stars) {
        const length = Math.hypot(star.x, star.y, star.z)
        if (length <= 0.99 || length >= 1.01) violations++
        if (star.y < -0.02) violations++
        if (star.brightness < 0.18 || star.brightness > 1) violations++
      }
      expect(violations).toBe(0)
    }
    expect(STAR_SPHERE_RADIUS).toBeLessThan(900) // dentro do domo do céu
    expect(scatterStars("alta", 7)).not.toEqual(scatterStars("alta"))
  })

  it("orçamento noturno: +1 draw call de pontos só à noite, 0 tris", () => {
    const night = environmentNightSkyBudget(
      "alta", 0, 0, 0, 0, "ausente", "neutra", 1, 0, 1, 0,
    )
    const day = environmentNightSkyBudget("alta", 0, 0)
    expect(night.drawCalls).toBe(day.drawCalls + 1)
    expect(night.triangles).toBe(day.triangles)
    expect(night.stars).toBe(NIGHT_SKY_COUNTS.alta.stars)
    expect(night.shadowDrawCalls).toBe(0)
    // Chuva cheia à noite: estrelas somem e o draw call some junto.
    const storm = environmentNightSkyBudget(
      "alta", 1, 0, 0, 0, "ausente", "neutra", 1, 0, 1, 0,
    )
    expect(storm.stars).toBeGreaterThan(0) // clarão residual, ainda desenha
    expect(storm.nightSky.starVisibility).toBeLessThan(0.1)
    const off = environmentNightSkyBudget(
      "alta", 0, 0, 0, 0, "ausente", "neutra", 1, 0, 0, 0,
    )
    expect(off.drawCalls).toBe(day.drawCalls)
    expect(off.stars).toBe(0)
  })

  it("rio vivo neutro: fatores 0 e orçamento das rodadas 1–10", () => {
    const neutral = livingEnvironmentState()
    expect(neutral).toEqual({
      intensity: 0,
      current: 0,
      ripple: 0,
      reflection: 0,
      sunGlint: 0,
      bankFoam: 0,
      wetMargin: 0,
      seasonBreeze: 0,
      vegetationWind: 0,
      gust: 0,
      flutter: 0,
      flexibility: 0,
    })
    // Mesmo com estação/chuva/flood, intensidade 0 não injeta fator novo.
    const off = livingEnvironmentState({
      intensity: 0,
      season: "inverno-chuvoso",
      rainIntensity: 1,
      floodLevel: 1,
      windIntensity: 1,
    })
    expect(off.current).toBe(0)
    expect(off.reflection).toBe(0)
    expect(off.vegetationWind).toBe(0)
    expect(off.gust).toBe(0)
    expect(off.flutter).toBe(0)

    for (const quality of ["baixa", "media", "alta"] as const) {
      const living = environmentLivingBudget(
        quality, 0.4, 0.5, 0.2, 0, "ausente",
        "inverno-chuvoso", 1, 10, 1, 0.5, 1,
      )
      const night = environmentNightSkyBudget(
        quality, 0.4, 0.5, 0.2, 0, "ausente",
        "inverno-chuvoso", 1, 10, 1, 0.5,
      )
      expect(living.drawCalls).toBe(night.drawCalls)
      expect(living.shadowDrawCalls).toBe(night.shadowDrawCalls)
      expect(living.triangles).toBe(night.triangles)
      expect(living.living.intensity).toBe(1)
    }
  })

  it("rio vivo lê estação: inverno rápido/turvo, verão lento/claro", () => {
    const winter = livingEnvironmentState({
      intensity: 1,
      season: "inverno-chuvoso",
    })
    const spring = livingEnvironmentState({ intensity: 1, season: "primavera" })
    const summer = livingEnvironmentState({ intensity: 1, season: "verao-seco" })
    const neutralSeason = livingEnvironmentState({ intensity: 1 })

    expect(winter.current).toBeGreaterThan(spring.current)
    expect(spring.current).toBeGreaterThan(summer.current)
    expect(neutralSeason.current).toBeGreaterThan(0)
    expect(winter.bankFoam).toBeGreaterThan(summer.bankFoam)
    expect(winter.wetMargin).toBeGreaterThan(summer.wetMargin)
    // Água turva/cheia reflete menos; verão baixo e claro reflete mais.
    expect(summer.reflection).toBeGreaterThan(winter.reflection)
    expect(summer.sunGlint).toBeGreaterThan(0)
    expect(winter.ripple).toBeGreaterThan(0)

    // Chuva/flood aceleram e espumam, mas derrubam reflexo/brilho.
    const storm = livingEnvironmentState({
      intensity: 1,
      season: "inverno-chuvoso",
      rainIntensity: 1,
      floodLevel: 0.8,
    })
    expect(storm.current).toBeGreaterThan(winter.current)
    expect(storm.bankFoam).toBeGreaterThan(winter.bankFoam)
    expect(storm.reflection).toBeLessThan(winter.reflection)
    expect(storm.sunGlint).toBeLessThan(winter.sunGlint)

    // Intensidade interpola e clamp não quebra.
    const half = livingEnvironmentState({ intensity: 0.5, season: "primavera" })
    expect(half.current).toBeCloseTo(spring.current / 2)
    expect(livingEnvironmentState({ intensity: 5 }).intensity).toBe(1)
    expect(livingEnvironmentState({ intensity: -1 }).intensity).toBe(0)
  })

  it("vegetação balança por vento/estação e respeita calmaria explícita", () => {
    const winter = livingEnvironmentState({
      intensity: 1,
      season: "inverno-chuvoso",
    })
    const spring = livingEnvironmentState({ intensity: 1, season: "primavera" })
    const summer = livingEnvironmentState({ intensity: 1, season: "verao-seco" })
    const ambient = livingEnvironmentState({ intensity: 1 })

    // Sem prop de vento: brisa ambiente + estação movem a mata.
    expect(ambient.vegetationWind).toBeGreaterThan(0)
    expect(winter.vegetationWind).toBeGreaterThan(spring.vegetationWind)
    expect(spring.vegetationWind).toBeGreaterThan(summer.vegetationWind)
    expect(winter.gust).toBeGreaterThan(summer.gust)
    // Primavera é a copa mais flexível; verão seco, a mais rígida.
    expect(spring.flexibility).toBe(1)
    expect(spring.flutter).toBeGreaterThan(summer.flutter)
    expect(summer.flexibility).toBeLessThan(winter.flexibility)

    // Vento explícito manda; 0 explícito é calmaria de verdade.
    const windy = livingEnvironmentState({ intensity: 1, windIntensity: 0.9 })
    const calm = livingEnvironmentState({
      intensity: 1,
      season: "inverno-chuvoso",
      rainIntensity: 1,
      windIntensity: 0,
    })
    expect(windy.vegetationWind).toBe(0.9)
    expect(windy.gust).toBeGreaterThan(ambient.gust)
    expect(calm.vegetationWind).toBe(0)
    expect(calm.flutter).toBeGreaterThan(0) // tremor mínimo da camada
    // Chuva sem prop explícita também levanta o vento.
    expect(
      livingEnvironmentState({ intensity: 1, rainIntensity: 0.8 }).vegetationWind,
    ).toBeGreaterThan(ambient.vegetationWind)
  })

  it("cache de paleta do frame: entradas iguais, mesmo objeto e mesma cor", () => {
    const cache = createEnvironmentPaletteCache()
    const first = cache(10, "primavera", 1, 0.4, 0.2, 1, 0.5)
    // Frame parado (hora fixa do jogo): identidade preservada, p/
    // a cena pular a reaplicação — e o valor é o da cadeia original.
    expect(cache(10, "primavera", 1, 0.4, 0.2, 1, 0.5)).toBe(first)
    expect(first.palette).toEqual(
      paletteAfterRain(
        paletteWithRain(
          paletteWithSeason(paletteAt(10), "primavera", 1),
          0.4,
        ),
        0.2,
      ),
    )
    expect(first.night).toEqual(nightSkyStateAt(10, 1, 0.4, 0.5))
    // Qualquer entrada diferente recalcula (objeto novo, cor nova).
    const rained = cache(10, "primavera", 1, 0.9, 0.2, 1, 0.5)
    expect(rained).not.toBe(first)
    expect(rained.palette.skyTop).not.toBe(first.palette.skyTop)
    expect(cache(18.6, "primavera", 1, 0.9, 0.2, 1, 0.5).palette.hour)
      .toBe(18.6)
    // Cache é por instância: outra cena não herda o frame alheio.
    expect(createEnvironmentPaletteCache()(10, "primavera", 1, 0.4, 0.2, 1, 0.5))
      .not.toBe(first)
  })
})

describe("pieceBudgetOf (limpeza/colheita e semeadura/estoque)", () => {
  const tris = { solido: 12, monte: 24, jarro: 100, tecido: 2 }
  const pieces = [
    { kind: "solido" as const, on: true },
    { kind: "solido" as const, on: false },
    { kind: "tecido" as const, on: true },
    { kind: "jarro" as const, on: true },
  ]

  it("conta só visíveis, tecido fora do shadow pass", () => {
    const budget = pieceBudgetOf(pieces, (piece) => piece.on, "estado", tris)
    expect(budget).toEqual({
      drawCalls: 3,
      shadowDrawCalls: 2,
      triangles: 12 + 2 + 100,
      pieces: 3,
      byKind: { solido: 1, monte: 0, jarro: 1, tecido: 1 },
      state: "estado",
    })
  })

  it("vazio devolve orçamento zerado com byKind completo", () => {
    const budget = pieceBudgetOf([], () => false, null, tris)
    expect(budget.drawCalls).toBe(0)
    expect(budget.shadowDrawCalls).toBe(0)
    expect(budget.triangles).toBe(0)
    expect(budget.byKind).toEqual({ solido: 0, monte: 0, jarro: 0, tecido: 0 })
  })
})
