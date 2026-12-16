import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

/**
 * Sombra fantasma (Agente 1): o shadow map da cena é estático
 * (autoUpdate desligado no ArcaEnvironment, renova sob demanda).
 * Caster instanciado que monta, muda de layout, desmonta ou some
 * por `visible` sem pedir renovação deixa a sombra do estado
 * velho no mapa — andaime do canteiro projetando no casco já na
 * viagem selada, banda de selagem projetando depois de sair,
 * barreira da obra projetando na exploração finalizada. A régua
 * é a mesma do EventPieces/StagedNavigation ao mudar peças:
 * quem projeta e muda pede `shadowMap.needsUpdate`.
 */
const read = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8")

describe("renovação do shadow map estático", () => {
  it("peças instanciadas compartilhadas renovam ao mudar e ao desmontar", () => {
    const source = read("./environment-shared.tsx")
    // PartInstances (canteiro/interior/pouso) e SolidPieceInstances
    // (mercado/limpeza/semeadura): layout novo e cleanup pedem
    // renovação — 2 escritas de matriz, 2 renovações + 2 cleanups.
    expect(source.match(/shadowMap\.needsUpdate = true/g)).toHaveLength(4)
    expect(source).toContain("castShadow")
  })

  it("peças de evento e navegação por etapa renovam ao desmontar", () => {
    const source = read("./ArcaScene.tsx")
    const eventPieces = source.slice(
      source.indexOf("function EventPieces"),
      source.indexOf("function StagedNavigation"),
    )
    const staged = source.slice(
      source.indexOf("function StagedNavigation"),
      source.indexOf("function OfferingSmoke"),
    )
    // Cleanup do efeito: desmontar não deixa sombra fantasma.
    expect(eventPieces).toContain("return () =>")
    expect(eventPieces.match(/shadowMap\.needsUpdate = true/g)).toHaveLength(2)
    expect(staged).toContain("return () =>")
    expect(staged.match(/shadowMap\.needsUpdate = true/g)).toHaveLength(2)
  })

  it("contexto WebGL restaurado renova a sombra", () => {
    const source = read("./ArcaScene.tsx")
    const handler = source.slice(
      source.indexOf("webglcontextrestored") - 400,
      source.indexOf("webglcontextrestored") + 200,
    )
    // O three recria o shadow map vazio no restore e preserva o
    // needsUpdate como estava (false no regime estático): sem
    // marcar aqui, a cena volta sem sombra até o próximo gatilho.
    expect(handler).toContain("shadowMap.needsUpdate = true")
  })

  it("gate de câmera do interior renova a sombra ao ligar/desligar", () => {
    const source = read("./ArcaScene.tsx")
    const gate = source.slice(
      source.indexOf("const visible = interiorDrawVisible("),
      source.indexOf("const [helpers, setHelpers]"),
    )
    // O grupo do interior guarda casters (paredes dos recintos,
    // equipamentos, guardas, interior vivo): ligar/desligar o
    // visible por câmera sem renovar deixa sombra fantasma fora
    // ou interior sem sombra ao entrar pela porta já aberta.
    expect(gate).toContain("shadowMap.needsUpdate = true")
  })

  it("vale/interior que somem por visible renovam a sombra", () => {
    const source = read("./ArcaScene.tsx")
    // Canteiro (casters) some na selagem/pouso e recintos somem no
    // modo construção sem casco: o toggle de visible pede renovação.
    expect(source).toContain("valleyCastersVisible")
    expect(source).toContain("interiorCastersVisible")
  })
})
