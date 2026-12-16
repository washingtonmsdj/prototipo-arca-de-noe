import { describe, expect, it } from "vitest"
import {
  buildTitleLayout,
  environmentTitleBudget,
  TITLE_CAMERA_CYCLE_SECONDS,
  TITLE_COUNTS,
  TITLE_MEASURE_LENGTH,
  TITLE_MEASURE_STAKES,
  TITLE_MEASURE_Z,
  titleCameraAt,
  titleDawnState,
} from "./environment-titulo-config"

describe("título: vale ao amanhecer do chamado", () => {
  it("padrão neutro travado: intensidade 0 zera forças e orçamento em qualquer hora", () => {
    for (const hour of [0, 6.25, 10, 18, 23]) {
      const state = titleDawnState({ intensity: 0, hour, rainIntensity: 0.6 })
      expect(state.mist).toBe(0)
      expect(state.goldenDust).toBe(0)
      expect(state.horizonGlow).toBe(0)
      expect(state.measureLine).toBe(0)
      const budget = environmentTitleBudget("alta", { intensity: 0, hour })
      expect(budget.drawCalls).toBe(0)
      expect(budget.triangles).toBe(0)
      expect(budget.shadowDrawCalls).toBe(0)
    }
    // Sem prop nenhuma também é neutro (padrão do componente).
    expect(environmentTitleBudget("alta").drawCalls).toBe(0)
    expect(titleDawnState().intensity).toBe(0)
  })

  it("amanhecer tem pico na primeira luz e some com sol alto ou noite fechada", () => {
    const dawn = titleDawnState({ intensity: 1, hour: 6.25 })
    const morning = titleDawnState({ intensity: 1, hour: 8.5 })
    const noon = titleDawnState({ intensity: 1, hour: 12 })
    const night = titleDawnState({ intensity: 1, hour: 22 })
    expect(dawn.mist).toBeGreaterThan(0.5)
    expect(dawn.goldenDust).toBeGreaterThan(0.5)
    expect(dawn.horizonGlow).toBeGreaterThan(0.8)
    expect(morning.mist).toBeLessThan(dawn.mist)
    expect(noon.mist).toBeLessThan(0.01)
    expect(noon.goldenDust).toBeLessThan(0.01)
    expect(night.mist).toBeLessThan(0.01)
    expect(night.horizonGlow).toBeLessThan(0.01)
    // Hora padrão é o amanhecer do chamado.
    expect(titleDawnState({ intensity: 1 }).hour).toBe(6.25)
    // Céu fechado apaga a primeira luz e afina a névoa, sem zerar a medida.
    const rainy = titleDawnState({ intensity: 1, hour: 6.25, rainIntensity: 1 })
    expect(rainy.goldenDust).toBeLessThan(dawn.goldenDust * 0.2)
    expect(rainy.mist).toBeLessThan(dawn.mist)
    expect(rainy.mist).toBeGreaterThan(0)
    // A medida é o beat, não o clima: segue a intensidade em qualquer hora.
    expect(noon.measureLine).toBe(1)
    expect(rainy.measureLine).toBe(1)
  })

  it("câmera proposta: loop sem emenda, velocidade limitada e quadro sudoeste", () => {
    for (const t of [0, 7.3, 31.9, 63.9, 128.4]) {
      const a = titleCameraAt(t)
      const b = titleCameraAt(t + TITLE_CAMERA_CYCLE_SECONDS)
      expect(b.position).toEqual(a.position)
      expect(b.target).toEqual(a.target)
      expect(b.fov).toBe(a.fov)
    }
    // Passo de 1 s nunca teleporta: dolly de título, não voo de drone.
    let previous = titleCameraAt(0)
    for (let t = 1; t <= TITLE_CAMERA_CYCLE_SECONDS; t += 1) {
      const pose = titleCameraAt(t)
      const step = Math.hypot(
        pose.position[0] - previous.position[0],
        pose.position[1] - previous.position[1],
        pose.position[2] - previous.position[2],
      )
      expect(step).toBeLessThan(4)
      // Sempre sudoeste elevado, olhando para o casco: x < 0, z > 0,
      // acima do pátio e longe o bastante para os 300 côvados (135 m
      // no côvado adotado de 0,45 m; faixa 135–156 m) caberem.
      expect(pose.position[0]).toBeLessThan(-60)
      expect(pose.position[2]).toBeGreaterThan(90)
      expect(pose.position[1]).toBeGreaterThan(15)
      expect(pose.position[1]).toBeLessThan(40)
      const distance = Math.hypot(
        pose.position[0] - pose.target[0],
        pose.position[2] - pose.target[2],
      )
      expect(distance).toBeGreaterThan(140)
      expect(distance).toBeLessThan(220)
      expect(Math.abs(pose.target[0])).toBeLessThanOrEqual(18)
      expect(pose.fov).toBeGreaterThanOrEqual(38)
      expect(pose.fov).toBeLessThanOrEqual(42)
      previous = pose
    }
  })

  it("motionScale 0 congela no enquadramento central exato; parcial reduz o arco", () => {
    const center = titleCameraAt(0, { motionScale: 0 })
    for (const t of [5, 17, 32, 49, 63]) {
      const pose = titleCameraAt(t, { motionScale: 0 })
      expect(pose.position).toEqual(center.position)
      expect(pose.target).toEqual(center.target)
      expect(pose.fov).toBe(center.fov)
    }
    const full = titleCameraAt(16, { motionScale: 1 })
    const half = titleCameraAt(16, { motionScale: 0.5 })
    const drift = (p: typeof full) =>
      Math.hypot(
        p.position[0] - center.position[0],
        p.position[2] - center.position[2],
      )
    expect(drift(half)).toBeGreaterThan(0)
    expect(drift(half)).toBeLessThan(drift(full))
  })

  it("layout determinístico: névoa no rio/vale, poeira fora do casco, medida dos 300 côvados", () => {
    const a = buildTitleLayout("alta")
    const b = buildTitleLayout("alta")
    expect(a).toEqual(b)
    expect(buildTitleLayout("alta", 7)).not.toEqual(a)
    for (const quality of ["baixa", "media", "alta"] as const) {
      const layout = buildTitleLayout(quality)
      expect(layout.mist).toHaveLength(TITLE_COUNTS[quality].mist)
      expect(layout.dust).toHaveLength(TITLE_COUNTS[quality].dust)
      // Medida não escala com qualidade: é a medida do chamado.
      expect(layout.measure).toHaveLength(TITLE_MEASURE_STAKES * 2 - 1)
      for (const band of layout.mist) {
        // Faixa baixa sobre rio ou vale sul, nunca parede nem dentro do casco.
        expect(band.center[1]).toBeGreaterThan(0)
        expect(band.center[1]).toBeLessThan(3)
        expect(band.size[0]).toBeGreaterThan(band.size[1])
        const insideHull =
          Math.abs(band.center[0]) < 68 && Math.abs(band.center[2]) < 12
        expect(insideHull).toBe(false)
      }
      for (const mote of layout.dust) {
        // Pátio sul/aldeia, suspensa perto do chão, fora do casco.
        expect(mote.position[2]).toBeGreaterThan(12)
        expect(mote.position[1]).toBeGreaterThan(0)
        expect(mote.position[1]).toBeLessThan(7.5)
      }
    }
    // Estacas em linha reta somando os 300 côvados (135 m no côvado
    // adotado de 0,45 m; faixa 135–156 m), no pátio sul.
    const stakes = a.measure.filter((p) => p.kind === "estaca")
    const cords = a.measure.filter((p) => p.kind === "corda")
    expect(stakes).toHaveLength(TITLE_MEASURE_STAKES)
    expect(cords).toHaveLength(TITLE_MEASURE_STAKES - 1)
    const xs = stakes.map((p) => p.center[0])
    expect(Math.max(...xs) - Math.min(...xs)).toBe(TITLE_MEASURE_LENGTH)
    expect(cords.reduce((sum, p) => sum + p.length, 0)).toBeCloseTo(
      TITLE_MEASURE_LENGTH,
      9,
    )
    for (const piece of a.measure) {
      expect(piece.center[2]).toBe(TITLE_MEASURE_Z)
    }
    // Névoa concentrada no rio: maioria das faixas a leste (x > 110).
    const overRiver = a.mist.filter((band) => band.center[0] > 110)
    expect(overRiver.length).toBeGreaterThan(a.mist.length / 3)
  })

  it("orçamento medido: teto de 3 draw calls, qualidade escala contagem", () => {
    const dawn = environmentTitleBudget("alta", { intensity: 1, hour: 6.25 })
    expect(dawn.drawCalls).toBe(3)
    expect(dawn.shadowDrawCalls).toBe(0)
    expect(dawn.mist).toBe(TITLE_COUNTS.alta.mist)
    expect(dawn.dust).toBe(TITLE_COUNTS.alta.dust)
    expect(dawn.measure).toBe(TITLE_MEASURE_STAKES * 2 - 1)
    expect(dawn.triangles).toBe((dawn.mist + dawn.dust + dawn.measure) * 2)
    // Meio-dia com a camada ligada: só a medida no chão desenha.
    const noon = environmentTitleBudget("alta", { intensity: 1, hour: 12 })
    expect(noon.drawCalls).toBe(1)
    expect(noon.mist).toBe(0)
    expect(noon.dust).toBe(0)
    expect(noon.measure).toBe(TITLE_MEASURE_STAKES * 2 - 1)
    // Qualidade menor: mesmos draw calls, menos instâncias.
    const low = environmentTitleBudget("baixa", { intensity: 1, hour: 6.25 })
    expect(low.drawCalls).toBe(3)
    expect(low.triangles).toBeLessThan(dawn.triangles)
    expect(low.measure).toBe(dawn.measure)
  })
})
