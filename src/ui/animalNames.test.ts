import { describe, expect, it } from "vitest"
import { defaultCatalog } from "../game"
import { animalGroupDisplayName, animalGroupName } from "./animalNames"

describe("nome do grupo de animais localizado (Agente 3)", () => {
  it("EN cobre os 162 grupos do catálogo, sem nome vazio nem repetido", () => {
    const names = defaultCatalog.animalGroups.map(group =>
      animalGroupName(group.id, group.name, "en-US"),
    )
    expect(names).toHaveLength(162)
    expect(names.every(name => name.length > 0)).toBe(true)
    expect(new Set(names).size).toBe(162)
  })

  it("traduz os marcos do relato e mantém o PT intacto", () => {
    const byId = new Map(defaultCatalog.animalGroups.map(g => [g.id, g]))
    for (const [id, en] of [
      ["elefantes", "Elephants"],
      ["corvos", "Ravens"],
      ["pombos", "Doves"],
      ["ocapis", "Okapis"],
      ["minhocas", "Earthworms"],
    ] as const) {
      const group = byId.get(id)!
      expect(animalGroupName(id, group.name, "en-US")).toBe(en)
      expect(animalGroupName(id, group.name, "pt-BR")).toBe(group.name)
      expect(animalGroupName(id, group.name)).toBe(group.name)
    }
  })

  it("nome de exibição pelo id não mostra o slug cru ao jogador", () => {
    expect(animalGroupDisplayName("elefantes")).toBe("Elefantes")
    expect(animalGroupDisplayName("elefantes", "en-US")).toBe("Elephants")
    expect(animalGroupDisplayName("ursos_pardos", "en-US")).toBe("Brown bears")
    expect(animalGroupDisplayName("grupo_que_nao_existe", "en-US")).toBe(
      "grupo_que_nao_existe",
    )
  })

  it("id desconhecido ou ausente cai no nome PT, sem inventar tradução", () => {
    expect(animalGroupName("grupo_que_nao_existe", "Grupo X", "en-US")).toBe("Grupo X")
    expect(animalGroupName(null, "Grupo X", "en-US")).toBe("Grupo X")
  })
})
