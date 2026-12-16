import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { t } from "./i18n"
import {
  codexAchievementIds,
  codexCategories,
  codexCategoryLabel,
  codexEntryBlocks,
  codexEntryLayersNote,
  codexEntryReference,
  codexEntryTitle,
  emptyCodexProfile,
  entryLayers,
  loadCodexProfile,
  markCodexRead,
  parseCodexProfile,
  searchCodex,
  storeCodexProfile,
  unlockHint,
  unlockUpToBeat,
} from "./codex"
import { CODEX_ENTRIES } from "./codexData"
import { HELPER_DISPLAY, HELPER_ORDERS, helperDisplayName } from "./OrdersPanel"
import { DEFAULT_SETTINGS, parseSettings, type KeyValueStorage } from "./gameState"

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: key => void data.delete(key),
  }
}

describe("códice: conteúdo (docs/CODICE.md)", () => {
  it("51 verbetes, IDs únicos, referência e beat em todos", () => {
    expect(CODEX_ENTRIES).toHaveLength(51)
    expect(new Set(CODEX_ENTRIES.map(entry => entry.id)).size).toBe(51)
    for (const entry of CODEX_ENTRIES) {
      expect(entry.reference.length).toBeGreaterThan(0)
      expect(entry.beat).toBeGreaterThanOrEqual(1)
      expect(entry.beat).toBeLessThanOrEqual(19)
      expect(entry.blocks.length).toBeGreaterThan(0)
      expect(entryLayers(entry).length).toBeGreaterThan(0)
    }
    expect(codexCategories(CODEX_ENTRIES)).toEqual([
      "Construção", "Animais", "Mundo", "Tempo", "Fé e aliança", "Pessoas", "Jogo",
    ])
  })

  it("camadas por bloco: gofer é T+I, mulheres têm R, jogo é E", () => {
    const byId = new Map(CODEX_ENTRIES.map(entry => [entry.id, entry]))
    expect(entryLayers(byId.get("construcao-gofer")!)).toEqual(["T", "I"])
    expect(entryLayers(byId.get("personagem-emzara")!)).toContain("R")
    expect(entryLayers(byId.get("jogo-reconstrucao")!)).toEqual(["E"])
    expect(byId.get("construcao-porta")!.reference).toContain("Gênesis 6:16")
  })
})

describe("códice: busca e desbloqueio", () => {
  const beat1 = unlockUpToBeat(emptyCodexProfile(), CODEX_ENTRIES, 1).profile
  const unlocked = new Set(beat1.unlockedIds)

  it("beat 1 abre mundo + jogo, e só isso", () => {
    expect(beat1.unlockedIds.sort()).toEqual([
      "jogo-reconstrucao",
      "mundo-filhos-de-deus",
      "mundo-longevidade",
      "mundo-oficios",
      "mundo-rio",
      "mundo-sociedade",
      "mundo-vale-e-aldeia",
      "oficios-casa-e-roupa",
      "oficios-forja",
    ])
  })

  it("busca sem acento acha verbete aberto; bloqueado não vaza conteúdo", () => {
    expect(searchCodex(CODEX_ENTRIES, "longevidade", null, unlocked).map(e => e.id))
      .toContain("mundo-longevidade")
    // "gofer" está bloqueado no beat 1: buscar pelo conteúdo não o revela.
    expect(searchCodex(CODEX_ENTRIES, "gofer", null, unlocked)).toHaveLength(0)
    const all = new Set(CODEX_ENTRIES.map(entry => entry.id))
    expect(searchCodex(CODEX_ENTRIES, "gofer", null, all).map(e => e.id))
      .toContain("construcao-gofer")
    expect(searchCodex(CODEX_ENTRIES, "", "Animais", all)).toHaveLength(9)
  })

  it("categoria localizada na casca; valor interno e busca PT intactos", () => {
    for (const category of codexCategories(CODEX_ENTRIES)) {
      expect(codexCategoryLabel(category)).toBe(category)
      expect(codexCategoryLabel(category, "en-US")).not.toBe(category)
    }
    expect(codexCategoryLabel("Fé e aliança", "en-US")).toBe("Faith and covenant")
    expect(codexCategoryLabel("Nova", "en-US")).toBe("Nova")
    const all = new Set(CODEX_ENTRIES.map(entry => entry.id))
    // Busca EN acha categoria e corpo traduzido; filtro interno segue PT.
    expect(searchCodex(CODEX_ENTRIES, "animals", null, all, "en-US").length)
      .toBeGreaterThanOrEqual(9)
    expect(searchCodex(CODEX_ENTRIES, "", "Animais", all, "en-US")).toHaveLength(9)
  })

  it("título/referência/nota/corpo EN nos 51; PT idêntico e bloqueado não vaza", () => {
    for (const entry of CODEX_ENTRIES) {
      expect(entry.titleEn?.length).toBeGreaterThan(0)
      expect(codexEntryTitle(entry)).toBe(entry.title)
      expect(codexEntryReference(entry)).toBe(entry.reference)
      expect(codexEntryLayersNote(entry)).toBe(entry.layersNote)
      expect(codexEntryReference(entry, "en-US")).not.toMatch(/Gênesis|Êxodo|Levítico|Mateus|Hebreus|Jubileus/)
      expect(codexEntryLayersNote(entry, "en-US")).not.toMatch(/nome|ordem|leitura|temperamento|sobre/)
      expect(codexEntryBlocks(entry)).toBe(entry.blocks)
      const enBlocks = codexEntryBlocks(entry, "en-US")
      expect(enBlocks.map(b => b.layer)).toEqual(entry.blocks.map(b => b.layer))
      for (const block of enBlocks) {
        expect(block.text.length).toBeGreaterThan(0)
        expect(block.text).not.toMatch(/Noé|Gênesis|arca deve|neste jogo/i)
      }
    }
    expect(new Set(CODEX_ENTRIES.map(entry => entry.titleEn)).size).toBe(51)
    const gofer = CODEX_ENTRIES.find(entry => entry.id === "construcao-gofer")!
    expect(codexEntryTitle(gofer, "en-US")).toBe("Gopher wood")
    expect(codexEntryReference(gofer, "en-US")).toBe("Genesis 6:14")
    const rio = CODEX_ENTRIES.find(entry => entry.id === "mundo-rio")!
    expect(codexEntryReference(rio, "en-US")).toBe("— (a gap in Genesis 6–7)")
    const all = new Set(CODEX_ENTRIES.map(entry => entry.id))
    expect(searchCodex(CODEX_ENTRIES, "gopher wood", null, all, "en-US").map(e => e.id))
      .toContain("construcao-gofer")
    // Bloqueado: buscar pelo título EN não revela o verbete.
    expect(searchCodex(CODEX_ENTRIES, "gopher wood", null, unlocked, "en-US")).toHaveLength(0)
    // Corpo EN só depois de desbloquear: busca acha, bloqueado não vaza.
    expect(searchCodex(CODEX_ENTRIES, "resinous conifer", null, all, "en-US").map(e => e.id))
      .toContain("construcao-gofer")
    expect(searchCodex(CODEX_ENTRIES, "resinous conifer", null, unlocked, "en-US")).toHaveLength(0)
  })

  it("dica de desbloqueio não tem spoiler e desbloqueio é retroativo", () => {
    const gofer = CODEX_ENTRIES.find(entry => entry.id === "construcao-gofer")!
    expect(unlockHint(gofer)).toContain("momento 3")
    expect(unlockHint(gofer)).not.toContain("beat")
    expect(unlockHint(gofer)).not.toContain("gofer")
    const later = unlockUpToBeat(beat1, CODEX_ENTRIES, 3)
    expect(later.newlyUnlocked.map(entry => entry.id)).toContain("construcao-gofer")
    // Repetir o mesmo beat não reabre nada.
    expect(unlockUpToBeat(later.profile, CODEX_ENTRIES, 3).newlyUnlocked).toHaveLength(0)
  })

  it("perfil persiste, marca lido só de desbloqueado e descarta ID desconhecido", () => {
    const storage = memoryStorage()
    const read = markCodexRead(beat1, "mundo-sociedade")
    expect(markCodexRead(beat1, "construcao-gofer")).toBe(beat1)
    const results: boolean[] = []
    storeCodexProfile(read, storage, ok => results.push(ok))
    expect(loadCodexProfile(CODEX_ENTRIES, storage)).toEqual(read)
    // Perfil recusado também reporta: sem isso o verbete voltava
    // a "novo" e o toast repetia a cada abertura, em silêncio.
    storeCodexProfile(read, {
      getItem: () => null,
      setItem: () => { throw new Error("quota") },
      removeItem: () => {},
    }, ok => results.push(ok))
    expect(results).toEqual([true, false])
    expect(
      parseCodexProfile(
        { schemaVersion: 1, unlockedIds: ["mundo-sociedade", "sumiu"], readIds: ["sumiu"] },
        CODEX_ENTRIES,
      ),
    ).toEqual({ schemaVersion: 1, unlockedIds: ["mundo-sociedade"], readIds: [] })
    expect(parseCodexProfile({ schemaVersion: 99 }, CODEX_ENTRIES)).toEqual(emptyCodexProfile())
  })
})

describe("ordens da família (apresentação)", () => {
  it("7 ajudantes, nomes R etiquetados, ordens rotuladas", () => {
    expect(Object.keys(HELPER_DISPLAY)).toHaveLength(7)
    expect(HELPER_DISPLAY.esposa).toMatchObject({ name: "Emzara", nameLayer: "R" })
    expect(HELPER_DISPLAY.sem.nameLayer).toBe("T")
    expect(helperDisplayName({ id: "mulher-jafe", name: "Mulher de Jafé" })).toBe("Adataneses")
    expect(HELPER_ORDERS).toEqual([
      "ocioso", "coletar_madeira", "coletar_betume", "transportar", "trabalhar",
    ])
  })
})

describe("acessibilidade nas configurações", () => {
  it("settings antigos sem os campos leem com padrão; valores são clampados", () => {
    const old = parseSettings({ schemaVersion: 1, quality: "media", sensitivity: 1, volume: 0.5 })
    expect(old.fontScale).toBe(DEFAULT_SETTINGS.fontScale)
    expect(old.highContrast).toBe(false)
    expect(old.reduceMotion).toBe(false)
    const clamped = parseSettings({
      schemaVersion: 1, quality: "alta", sensitivity: 1, volume: 0.8,
      fontScale: 9, highContrast: "sim", reduceMotion: true,
    })
    expect(clamped.fontScale).toBe(1.3)
    expect(clamped.highContrast).toBe(false)
    expect(clamped.reduceMotion).toBe(true)
  })
})

describe("códice: conquistas do perfil de leitura", () => {
  const profileWith = (readIds: string[]) => ({
    ...emptyCodexProfile(),
    unlockedIds: CODEX_ENTRIES.map(entry => entry.id),
    readIds,
  })

  it("sem leitura, nenhuma; primeiro verbete, só a primeira", () => {
    expect(codexAchievementIds(profileWith([]), CODEX_ENTRIES)).toEqual([])
    expect(
      codexAchievementIds(profileWith([CODEX_ENTRIES[0].id]), CODEX_ENTRIES),
    ).toEqual(["codice_primeiro_verbete"])
  })

  it("um de cada categoria sem completar; todos, as três", () => {
    const seen = new Set<string>()
    const onePerCategory = CODEX_ENTRIES.filter(entry => {
      if (seen.has(entry.category)) return false
      seen.add(entry.category)
      return true
    }).map(entry => entry.id)
    expect(onePerCategory.length).toBeLessThan(CODEX_ENTRIES.length)
    expect(
      codexAchievementIds(profileWith(onePerCategory), CODEX_ENTRIES),
    ).toEqual(["codice_primeiro_verbete", "codice_todas_as_categorias"])
    expect(
      codexAchievementIds(
        profileWith(CODEX_ENTRIES.map(entry => entry.id)),
        CODEX_ENTRIES,
      ),
    ).toEqual([
      "codice_primeiro_verbete",
      "codice_todas_as_categorias",
      "codice_completo",
    ])
  })
})

describe("nota de modo do códice (Agente 3)", () => {
  it("fora do modo construção, a dica de avanço não promete história andando", () => {
    // O verbete bloqueado manda "avance na história", mas fora do
    // modo construção — o padrão que o dono joga — a cena mostra a
    // arca finalizada e não avança a história: sem a nota de modo
    // (como o diário já tem), o códice prometia um avanço que a
    // exploração não executa.
    expect(t("pt-BR", "codexMode.note")).toContain("fora do modo construção")
    expect(t("pt-BR", "codexMode.noteConstruction")).toContain(
      "no modo construção",
    )
    expect(t("en-US", "codexMode.note")).toContain("outside construction mode")
    expect(t("en-US", "codexMode.noteConstruction")).toContain(
      "in construction mode",
    )
    const panel = readFileSync("src/ui/CodexPanel.tsx", "utf8")
    expect(panel).toContain("{note && <CardNote>{note}</CardNote>}")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("note={modeNote(PANEL_CODEX)}")
  })
})
