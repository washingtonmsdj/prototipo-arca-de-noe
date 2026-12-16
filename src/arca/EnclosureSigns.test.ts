import { describe, expect, it } from "vitest"
import {
  signAtlasInset,
  signBesideGate,
  signCenterY,
  signSize,
  signTextMirrored,
  signTextureAnisotropy,
  signWallOffset,
} from "./EnclosureSigns"
import { physicalPens } from "./enclosureLayout"

/**
 * Placas dos recintos (Agente 1): o atlas é a única textura do jogo
 * e as placas são lidas de esguelha descendo o corredor de 128 m —
 * sem anisotropia o texto borra no ângulo rasante, e sem guarda de
 * UV o mipmap de longe mistura a placa vizinha do atlas.
 */
describe("placas dos recintos", () => {
  it("anisotropia sobe até 8 sem passar do que a GPU declara", () => {
    expect(signTextureAnisotropy(16)).toBe(8)
    expect(signTextureAnisotropy(8)).toBe(8)
    expect(signTextureAnisotropy(4)).toBe(4)
    expect(signTextureAnisotropy(1)).toBe(1)
    expect(signTextureAnisotropy(0)).toBe(1)
    expect(signTextureAnisotropy(Number.NaN)).toBe(1)
  })

  it("guarda de UV recorta 2 px de cada lado da célula do atlas", () => {
    // Atlas real: 8 colunas de 256 px; linhas de 96 px.
    expect(signAtlasInset(2048)).toBeCloseTo(2 / 2048)
    expect(signAtlasInset(2016)).toBeCloseTo(2 / 2016)
    // Nunca maior que a célula nem negativo, mesmo com atlas quebrado.
    expect(signAtlasInset(0)).toBe(0)
    expect(signAtlasInset(-10)).toBe(0)
  })

  it("tamanho preserva o aspecto da célula 256x96 sem passar da baia", () => {
    // Antes: largura até 2,2 m com altura fixa de 0,6 m esticava o
    // texto 37% nas baias grandes e espremia 7x nas de insetos
    // (0,22 m de largura p/ os mesmos 0,6 m de altura).
    const large = signSize(7)
    expect(large.width).toBeCloseTo(1.6)
    expect(large.height).toBeCloseTo(0.6)
    const small = signSize(0.3046)
    expect(small.width).toBeCloseTo(0.2246)
    expect(small.width / small.height).toBeCloseTo(256 / 96)
    expect(signSize(2).width / signSize(2).height).toBeCloseTo(256 / 96)
    // Vão inválido não gera placa negativa/NaN.
    expect(signSize(Number.NaN).width).toBeGreaterThan(0)
    expect(signSize(0).height).toBeGreaterThan(0)
  })

  it("centro da placa não passa do topo da parede da baia", () => {
    // Parede baixa de inseto (0,7 m): centro antigo a 0,55 m com
    // meia-altura de 0,3 m deixava 54 placas acima da parede.
    const small = signSize(0.3046)
    const y = signCenterY(0, 2.625, 0.7, small.height)
    expect(y + small.height / 2).toBeLessThanOrEqual(0.7)
    expect(y - small.height / 2).toBeGreaterThanOrEqual(0)
    // Parede alta mantém a altura de leitura de antes.
    expect(signCenterY(0, 2.625, 2.2, 0.6)).toBeCloseTo(1.584)
  })

  it("placa vista pelas costas do corredor espelha o U p/ ler certo", () => {
    // Quad ao longo de X tem normal +Z: acesso min_z é lido do
    // corredor em -Z (costas do quad) e o texto saía espelhado —
    // 75 das 162 baias. Quad ao longo de Z tem normal -X: max_x
    // idem, se um dia existir. As outras bordas leem de frente.
    expect(signTextMirrored("min_z")).toBe(true)
    expect(signTextMirrored("max_x")).toBe(true)
    expect(signTextMirrored("max_z")).toBe(false)
    expect(signTextMirrored("min_x")).toBe(false)
  })

  it("placa de portão fica ao lado do vão, sem atravessar quem entra", () => {
    // Antes a placa nascia centrada no vão do portão, a 0,96–1,56 m
    // do piso nas baias grandes: entrar na baia atravessava o quad
    // na altura do rosto (116 portões, todos nessa faixa). Ao lado,
    // centrada no trecho de parede, encolhendo só p/ caber nele.
    const large = signBesideGate(4.96, 1.6)
    expect(large.width).toBeCloseTo(1.6)
    expect(large.offset - large.width / 2).toBeGreaterThanOrEqual(0.8)
    expect(large.offset + large.width / 2).toBeLessThanOrEqual(4.96 / 2)
    // Trecho estreito: encolhe p/ caber, sem invadir o vão nem sair
    // da frente da baia (lontras: vão de 2,08 m, abertura de 0,55 m).
    const narrow = signBesideGate(2.08, 0.55)
    expect(narrow.width).toBeLessThan(1.6)
    expect(narrow.offset - narrow.width / 2).toBeGreaterThanOrEqual(0.55 / 2)
    expect(narrow.offset + narrow.width / 2).toBeLessThanOrEqual(2.08 / 2)
    // Nas 116 baias reais de portão, nenhuma placa cruza o vão.
    let gates = 0
    for (const pen of physicalPens) {
      if (pen.access.kind !== "walk_gate") continue
      gates++
      const { min, max } = pen.bounds_m
      const alongX = pen.access.edge === "min_z"
        || pen.access.edge === "max_z"
      const span = alongX ? max[0] - min[0] : max[2] - min[2]
      const sign = signBesideGate(span, pen.access.opening_width_m)
      expect(sign.offset - sign.width / 2)
        .toBeGreaterThanOrEqual(pen.access.opening_width_m / 2)
      expect(sign.offset + sign.width / 2).toBeLessThanOrEqual(span / 2)
      expect(sign.width).toBeGreaterThan(0)
    }
    expect(gates).toBe(116)
  })

  it("placa encosta na parede, sem flutuar no corredor", () => {
    // Antes o quad nascia a 0,12 m do limite da baia, mas a parede
    // (PlannedEnclosures) é centrada no limite com 0,07 m de
    // espessura (0,045 no insetário): a placa flutuava 8,5–9,75 cm
    // fora da face, sem suporte, e invadia o corredor onde a
    // câmera/passo a atravessa. Agora fica a 1 cm da face —
    // longe o bastante p/ não brigar no depth buffer lida de
    // esguelha, perto o bastante p/ ler como placa pregada.
    let insectarium = 0
    for (const pen of physicalPens) {
      const thickness = pen.housing_class === "insectarium" ? .045 : .07
      if (pen.housing_class === "insectarium") insectarium++
      expect(signWallOffset(pen.housing_class) - thickness / 2)
        .toBeCloseTo(.01)
    }
    expect(physicalPens).toHaveLength(162)
    expect(insectarium).toBeGreaterThan(0)
    expect(insectarium).toBeLessThan(162)
  })
})
