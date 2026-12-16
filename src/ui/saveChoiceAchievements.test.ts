import { describe, expect, it } from "vitest"
import { ACHIEVEMENT_IDS } from "../game"
import {
  achievementRows,
  FALLBACK_ACHIEVEMENTS,
  FALLBACK_STATS,
  parseSteamDefinitions,
  statRows,
} from "./achievements"
import {
  candidateOriginLabel,
  candidateSummaryLines,
  inspectionsNeedingAttention,
  loadSaveInspections,
  parseSaveInspections,
} from "./saveChoice"

const summary = (name: string) => ({
  schemaVersion: 2,
  gameplayVersion: 1,
  activeSlotId: "slot-1",
  slots: [{ slotId: "slot-1", name, savedAt: "2026-12-15T03:00:00Z" }],
})

describe("escolha de versão de save (contrato desktop)", () => {
  it("normaliza inspeções e só pede atenção para conflito/save novo", () => {
    const parsed = parseSaveInspections([
      { slot: "slot-1", status: "ok", needsChoice: false, candidates: [] },
      {
        slot: "slot-2",
        status: "divergente",
        needsChoice: true,
        candidates: [
          { id: "hash-a", origin: "atual", device: "outro-pc", sizeBytes: 2048, summary: summary("Outro PC") },
          { id: "hash-b", origin: "backup-local", isLastSeenHere: true, summary: summary("Este PC") },
          { origin: "atual" }, // sem id: descartado
        ],
      },
      { slot: "slot-3", status: "save-mais-novo", needsChoice: false, candidates: [] },
      { status: "divergente" }, // sem slot: descartado
      "lixo",
    ])
    expect(parsed).toHaveLength(3)
    const attention = inspectionsNeedingAttention(parsed)
    expect(attention.map(item => item.slot)).toEqual(["slot-2", "slot-3"])
    expect(attention[0].candidates).toHaveLength(2)
    expect(candidateOriginLabel(attention[0].candidates[0])).toContain("outro computador")
    expect(candidateOriginLabel(attention[0].candidates[1])).toContain("Última versão vista")
    expect(candidateSummaryLines(attention[0].candidates[0])[0]).toContain("Outro PC")
    expect(candidateSummaryLines(attention[0].candidates[0])[0]).toContain("ativo")
  })

  it("sem ponte (web) nada aparece; com ponte, conta backups locais", async () => {
    expect(await loadSaveInspections(null)).toEqual({ inspections: [], error: null })
    expect(await loadSaveInspections({})).toEqual({ inspections: [], error: null })

    const bridge = {
      inspectSaves: async () => [
        {
          slot: "slot-1",
          status: "corrompido",
          needsChoice: true,
          candidates: [
            { id: "hash-bak", origin: "backup-nuvem", summary: summary("Cópia") },
          ],
        },
        { slot: "slot-2", status: "fast-forward", needsChoice: false, candidates: [] },
      ],
      listSaveBackups: async (slot: string) => {
        expect(slot).toBe("slot-1")
        return [{ hash: "a" }, { hash: "b" }, { hash: "c" }]
      },
    }
    const { inspections, error } = await loadSaveInspections(bridge)
    expect(error).toBeNull()
    expect(inspections).toHaveLength(1)
    expect(inspections[0].localBackupCount).toBe(3)
  })

  it("falha de inspeção vira erro declarado, sem escolha inventada", async () => {
    const bridge = {
      inspectSaves: async () => {
        throw new Error("ipc quebrou")
      },
    }
    const { inspections, error } = await loadSaveInspections(bridge)
    expect(inspections).toEqual([])
    // Chave, não texto: quem renderiza localiza no idioma vigente.
    expect(error).toBe("saveChoice.loadError")
  })
})

describe("conquistas e estatísticas do contrato", () => {
  it("web usa catálogo mínimo e marca só o derivado do estado", () => {
    const rows = achievementRows(null, ["primeiro_par", "porta_fechada"])
    expect(rows.length).toBeGreaterThanOrEqual(15)
    expect(rows.find(row => row.id === "primeiro_par")?.reached).toBe(true)
    const hidden = rows.find(row => row.id === "porta_fechada")
    expect(hidden?.hidden).toBe(true)
    expect(hidden?.reached).toBe(true)
    expect(rows.find(row => row.id === "arca_completa")?.reached).toBe(false)
    // O arco não é conquista em nenhum catálogo.
    expect(rows.some(row => row.beat === 18)).toBe(false)
  })

  it("fallback cobre núcleo + códice, na ordem, sem ID cru", () => {
    // 29 do núcleo (ACHIEVEMENT_IDS) + 3 do códice do perfil de
    // leitura (fora do núcleo, na ordem do desktop): 32 no total.
    const codexIds = [
      "codice_primeiro_verbete",
      "codice_todas_as_categorias",
      "codice_completo",
    ]
    expect(ACHIEVEMENT_IDS).toHaveLength(29)
    expect(FALLBACK_ACHIEVEMENTS.map(item => item.id)).toEqual([
      ...ACHIEVEMENT_IDS,
      ...codexIds,
    ])
    expect(FALLBACK_ACHIEVEMENTS).toHaveLength(32)
    for (const item of FALLBACK_ACHIEVEMENTS) {
      expect(item.name).not.toBe(item.id)
      expect(item.description.length).toBeGreaterThan(10)
      // Sem "momento 0" nem beat do arco (18) em nenhum catálogo.
      expect(item.beat).not.toBe(0)
      expect(item.beat).not.toBe(18)
    }
    for (const id of codexIds) {
      const item = FALLBACK_ACHIEVEMENTS.find(row => row.id === id)
      expect(item?.beat).toBeNull()
      expect(item?.layer).toBe("E")
      expect(item?.hidden).toBe(false)
    }
    const statIds = FALLBACK_STATS.map(item => item.id)
    expect(FALLBACK_STATS).toHaveLength(10)
    for (const id of [
      "grupos_soltos",
      "dias_dentro_da_arca",
      "beats_concluidos",
      "verbetes_codice_lidos",
    ]) {
      expect(statIds).toContain(id)
    }
    // Stat do códice alimentada mostra valor, nunca "—"/null.
    const stats = statRows(null, { verbetes_codice_lidos: 7 })
    expect(stats.find(stat => stat.id === "verbetes_codice_lidos")).toEqual({
      id: "verbetes_codice_lidos",
      name: "Verbetes do códice lidos",
      value: 7,
    })
    const statsEn = statRows(null, { verbetes_codice_lidos: 7 }, "en-US")
    expect(statsEn.find(stat => stat.id === "verbetes_codice_lidos")?.name).toBe(
      "Codex entries read",
    )
    // EN tem o mesmo número de linhas do PT (conquistas e stats).
    expect(achievementRows(null, [], "en-US")).toHaveLength(32)
    expect(statsEn).toHaveLength(FALLBACK_STATS.length)
  })

  it("definições do desktop substituem o catálogo; lixo cai para null", () => {
    const definitions = parseSteamDefinitions({
      achievements: [
        { id: "o_chamado", name: "Trezentos por cinquenta por trinta", description: "Gn 6:14-16", beat: 2, layer: "T" },
        { id: "quarenta_dias", name: "Quarenta dias", description: "Gn 7:12", beat: 11, layer: "T", hidden: true },
        { name: "sem id" },
      ],
      stats: [{ id: "dias_dentro_da_arca", name: "Dias dentro da arca" }],
    })
    expect(definitions?.achievements).toHaveLength(2)
    const rows = achievementRows(definitions?.achievements ?? null, ["o_chamado"])
    expect(rows.map(row => [row.id, row.reached])).toEqual([
      ["o_chamado", true],
      ["quarenta_dias", false],
    ])
    expect(parseSteamDefinitions(null)).toBeNull()
    expect(parseSteamDefinitions({ achievements: [], stats: [] })).toBeNull()
    expect(parseSteamDefinitions("lixo")).toBeNull()
  })

  it("marco derivado sem definição não some; estatística sem valor é null", () => {
    const rows = achievementRows(null, ["marco_novo_do_contrato"])
    const extra = rows.find(row => row.id === "marco_novo_do_contrato")
    expect(extra?.reached).toBe(true)
    expect(extra?.description).toContain("definição ainda não chegou")

    const stats = statRows(
      [
        { id: "grupos_alojados", name: "Grupos de animais alojados" },
        { id: "dias_dentro_da_arca", name: "Dias dentro da arca" },
      ],
      { grupos_alojados: 162, estatistica_nova: 7 },
    )
    expect(stats).toEqual([
      { id: "grupos_alojados", name: "Grupos de animais alojados", value: 162 },
      { id: "dias_dentro_da_arca", name: "Dias dentro da arca", value: null },
      { id: "estatistica_nova", name: "estatistica_nova", value: 7 },
    ])
  })
  it("catálogo web localiza nome/descrição/estatística; PT é o padrão", () => {
    const pt = achievementRows(null, [])
    const en = achievementRows(null, [], "en-US")
    expect(en).toHaveLength(pt.length)
    expect(pt.find(row => row.id === "o_chamado")?.name).toBe("O chamado")
    const call = en.find(row => row.id === "o_chamado")
    expect(call?.name).toBe("The call")
    expect(call?.description).toContain("(Gen 6:14)")
    expect(call?.description).not.toContain("Gn ")
    // Camada/ocultação/beat não mudam na tradução.
    expect(en.map(row => [row.id, row.beat, row.layer, row.hidden])).toEqual(
      pt.map(row => [row.id, row.beat, row.layer, row.hidden]),
    )
    for (const row of en) {
      expect(row.name.length).toBeGreaterThan(2)
      expect(row.description).not.toMatch(/[áàâãéêíóôõúç]/)
    }
    const statsEn = statRows(null, { dias_de_obra: 3 }, "en-US")
    expect(statsEn.find(stat => stat.id === "dias_de_obra")).toEqual({
      id: "dias_de_obra", name: "Days of work", value: 3,
    })
    expect(statRows(null, {})[0]?.name).toBe("Dias de obra")
    // Definição da ponte desktop passa como vem, mesmo em EN.
    const desktop = achievementRows(
      [{ id: "o_chamado", name: "Texto do desktop", description: "Gn 6:14", beat: 2, layer: "T", hidden: false }],
      [], "en-US",
    )
    expect(desktop[0]?.name).toBe("Texto do desktop")
    // Marco sem definição também localiza a nota.
    const extra = achievementRows(null, ["marco_novo"], "en-US")
      .find(row => row.id === "marco_novo")
    expect(extra?.description).toContain("has not reached the interface")
  })
})
