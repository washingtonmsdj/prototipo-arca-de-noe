import { describe, expect, it } from "vitest"
import modulesJson from "../../concepts/arca/modulos-construcao-v1.json"
import dimensionsJson from "../../concepts/arca/dimensoes-animais-jogo-v1.json"
import { buildCatalog } from "./catalog"

// Rodada 10 (+ codificação v2 do Agente 3): o núcleo embarca
// catalog-data.ts (linhas compactas) em vez
// dos JSONs de conceito inteiros. Este teste é a trava: deriva o
// catálogo esperado dos JSONs-fonte (com os overrides aprovados) e
// cobra igualdade campo a campo. Se a fonte mudar, reprova aqui até
// catalog-data.ts ser regenerado — sem mudar regra em silêncio.

interface SourceModule {
  id: string
  stage: number
  kind: string
  requires: string[]
  animal_key?: string
  anchor?: number[]
}

interface SourceAnimal {
  id: string
  name: string
  deck: number
  quantity: number
  posture?: string
}

describe("catálogo compacto × JSONs de conceito", () => {
  it("módulos idênticos nos campos que o núcleo consome", () => {
    const source = (modulesJson as { modules: SourceModule[] }).modules
    const catalog = buildCatalog()
    expect(catalog.modules).toHaveLength(source.length)
    expect(
      catalog.modules.map((m) => ({
        id: m.id,
        stage: m.stage,
        kind: m.kind,
        requires: m.requires,
        animalKey: m.animalKey,
        anchor: m.anchor ? [...m.anchor] : undefined,
      })),
    ).toEqual(
      source.map((m) => ({
        id: m.id,
        stage: m.stage,
        kind: m.kind,
        requires: m.requires,
        animalKey: m.animal_key,
        anchor: m.anchor,
      })),
    )
  })

  it("grupos idênticos, com override dos ocapis e classe derivada", () => {
    const source = (dimensionsJson as { animals: SourceAnimal[] }).animals
    const catalog = buildCatalog()
    expect(catalog.animalGroups).toHaveLength(source.length)
    const ratites = new Set(["avestruzes", "emas"])
    expect(
      catalog.animalGroups.map((g) => ({
        id: g.id,
        name: g.name,
        deck: g.deck,
        quantity: g.quantity,
        animalClass: g.animalClass,
      })),
    ).toEqual(
      source.map((a) => {
        const quantity = a.id === "ocapis" ? 14 : a.quantity
        return {
          id: a.id,
          name: a.name,
          deck: a.deck,
          quantity,
          animalClass:
            quantity >= 14
              ? /pousado/.test(a.posture ?? "") || ratites.has(a.id)
                ? "ave"
                : "puro"
              : "casal",
        }
      }),
    )
    // Totais aprovados (16A/17A) seguem os mesmos.
    expect(catalog.animalGroups.reduce((sum, g) => sum + g.quantity, 0)).toBe(1092)
    expect(catalog.animalGroups.filter((g) => g.quantity === 14)).toHaveLength(64)
    expect(catalog.animalGroups.filter((g) => g.quantity === 2)).toHaveLength(98)
  })
})
