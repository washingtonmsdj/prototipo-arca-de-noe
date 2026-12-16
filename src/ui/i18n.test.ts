// Localização da casca/HUD (rodada 8): paridade PT/EN, interpolação,
// armadilhas do GLOSSARIO.md, persistência do idioma e rótulos EN do
// loading/viagem/ordens. Verbetes do códice e entradas do diário
// ficam fora de propósito; as cascas são localizadas (Agente 3).
import { describe, expect, it } from "vitest"
import {
  LOCALES,
  SHELL_STRINGS,
  deckLabel,
  formatNumber,
  formatSavedAt,
  genesisRef,
  suffixKeys,
  parseLocale,
  refusalText,
  t,
} from "./i18n"
import {
  DEFAULT_SETTINGS,
  loadSettings,
  parseSettings,
  storeSettings,
  type KeyValueStorage,
} from "./gameState"
import { INITIAL_LOADING, loadingLabel } from "./loading"
import {
  doveLabel,
  internalDateLabel,
  provisionLabel,
  ravenLabel,
  roundLabel,
  voyagePhaseLabel,
} from "./voyage-hud"
import { helperDisplayName, helperOrderLabel, helperPhaseLabel } from "./OrdersPanel"
import { JOURNAL_ENTRIES, journalLockedHint, searchJournal } from "./journal"
import { layerLabel, searchCodex, unlockHint } from "./codex"
import { CODEX_ENTRIES } from "./codexData"
import { SEASON_LABELS, createGame, type Season } from "../game"
import { gameplayUiSnapshot } from "./gameplayBridge"
import {
  candidateOriginLabel,
  candidateSummaryLines,
  saveStatusText,
  type SaveCandidate,
} from "./saveChoice"

function memoryStorage(): KeyValueStorage {
  const map = new Map<string, string>()
  return {
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: key => void map.delete(key),
  }
}

describe("i18n da casca/HUD", () => {
  it("PT e EN têm exatamente as mesmas chaves, sem string vazia", () => {
    const ptKeys = Object.keys(SHELL_STRINGS["pt-BR"]).sort()
    const enKeys = Object.keys(SHELL_STRINGS["en-US"]).sort()
    expect(enKeys).toEqual(ptKeys)
    for (const locale of LOCALES) {
      for (const value of Object.values(SHELL_STRINGS[locale])) {
        expect(value.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it("chave órfã voyage.aria fora; índices #N deslocados resolvem igual", () => {
    // O nome do diálogo da viagem vive em page.voyageAria/voyageTitle;
    // voyage.aria era órfã e a remoção desloca os #N seguintes (#156 e
    // #327 viram #155/#326) sem mudar nenhum texto resolvido.
    for (const locale of LOCALES)
      expect("voyage.aria" in SHELL_STRINGS[locale]).toBe(false)
    expect(t("pt-BR", "page.voyageAria")).toBe("HUD da viagem")
    expect(t("en-US", "page.voyageTitle")).toBe("Voyage HUD")
    expect(t("pt-BR", "voyage.roundShort.vigil")).toBe("vigília da noite")
    expect(t("en-US", "voyage.roundShort.vigil")).toBe("night vigil")
    expect(t("pt-BR", "plan.embark.aboard")).toBe("a bordo")
    expect(t("en-US", "plan.embark.aboard")).toBe("aboard")
    expect(t("pt-BR", "familyName.sem")).toBe("Sem")
    expect(t("en-US", "familyName.sem")).toBe("Shem")
  })

  it("voltar padrão dos painéis é o mesmo texto nos dois idiomas", () => {
    // PanelShell deriva o botão de title.back pelo locale; as chaves
    // *.back dos painéis apontam para o mesmo texto deduplicado.
    expect(t("pt-BR", "title.back")).toBe("Voltar")
    expect(t("en-US", "title.back")).toBe("Back")
    for (const key of ["page.back", "credits.back", "settings.back", "orders.back"] as const) {
      expect(t("pt-BR", key)).toBe(t("pt-BR", "title.back"))
      expect(t("en-US", key)).toBe(t("en-US", "title.back"))
    }
  })

  it("notas ao jogador sem jargão interno de frente/contrato", () => {
    for (const locale of LOCALES) {
      const all = Object.values(SHELL_STRINGS[locale]).join("\n")
      expect(all).not.toMatch(/frente 4|front 4|núcleo|contrato|manifesto|ponte desktop|the core|contract|manifest|desktop bridge|\bbeat\b|\btick\b|gameplay/i)
    }
  })

  it("interpola variáveis e deixa faltante visível", () => {
    expect(t("en-US", "loading.progress", { loaded: 2, total: 6 })).toBe(
      "Loading the ark… 2 of 6 files",
    )
    expect(t("pt-BR", "title.savedAt", {})).toContain("{date}")
  })

  it("EN segue o glossário: sem ship/window/unclean/shipyard/patrol", () => {
    const en = Object.values(SHELL_STRINGS["en-US"]).join("\n").toLowerCase()
    for (const banned of ["ship", "window", "unclean", "impure", "shipyard", "patrol", "rainbow"]) {
      expect(en).not.toContain(banned)
    }
    // Termos aprovados presentes onde a casca os usa.
    expect(t("en-US", "title.tagline")).toContain("300 × 50 × 30 cubits (Gen 6:15)")
    expect(t("en-US", "title.tagline")).toContain("three decks")
    expect(t("en-US", "orders.order.wood")).toBe("Gather gopher wood")
    expect(t("en-US", "orders.order.bitumen")).toBe("Gather bitumen")
    expect(t("en-US", "hud.goToAviaries")).toContain("aviaries")
    // Referência nunca mistura abreviatura: EN usa Gen, PT usa Gn.
    expect(en).not.toMatch(/\bgn \d/)
    expect(genesisRef("en-US", "6:15")).toBe("Gen 6:15")
    expect(genesisRef("pt-BR", "6:15")).toBe("Gn 6:15")
  })

  it("objetivo padrão não nega o modo construção que a cena já executa", () => {
    expect(t("pt-BR", "objective.current")).toContain("modo construção (dev)")
    expect(t("pt-BR", "objective.current")).not.toContain("ainda não é executada")
    expect(t("en-US", "objective.current")).toContain("construction mode (dev)")
    expect(t("en-US", "objective.current")).not.toContain("not executed")
  })

  it("sensibilidade não nega o ajuste que a cena já aplica", () => {
    expect(t("pt-BR", "settings.sensitivityNote")).toContain("Aplicada à câmera")
    expect(t("pt-BR", "settings.sensitivityNote")).not.toContain("quando a câmera aceitar")
    expect(t("en-US", "settings.sensitivityNote")).toContain("Applied to the camera")
    expect(t("en-US", "settings.sensitivityNote")).not.toContain("when the camera accepts")
  })

  it("aviso de idioma cobre casca, HUD, diário e códice nos dois idiomas", () => {
    expect(t("en-US", "settings.languagePartial")).toContain("codex")
    expect(t("en-US", "settings.languagePartial")).not.toContain("Portuguese")
    expect(t("pt-BR", "settings.languagePartial")).toContain("códice")
  })

  it("casca das conquistas localizada; arco não é troféu nos dois idiomas", () => {
    expect(
      t("en-US", "achievements.introCount", { reached: 3, total: 32 }),
    ).toBe("3 of 32 milestones reached in this run.")
    expect(
      t("pt-BR", "achievements.introCount", { reached: 3, total: 32 }),
    ).toBe("3 de 32 marcos alcançados nesta partida.")
    expect(t("en-US", "achievements.dashNote")).toContain("Gen 9:8-17")
    expect(t("en-US", "achievements.dashNote")).toContain("not a trophy")
    expect(t("pt-BR", "achievements.dashNote")).toContain("Gn 9:8-17")
    expect(t("en-US", "achievements.hidden")).toContain("hidden milestone")
  })

  it("casca do diário localizada; dica bloqueada EN sem spoiler", () => {
    expect(t("en-US", "journal.introCount", { written: 3 })).toBe(
      "3 of 19 pages written. The fact on each page comes from the account",
    )
    expect(t("pt-BR", "journal.unwritten")).toBe("Página ainda não escrita")
    expect(t("en-US", "journal.lockedNote")).toContain("future is waiting")
    // Dica segue sem revelar título/corpo; busca EN acha pela dica, não
    // pelo conteúdo ainda não escrito.
    const locked = JOURNAL_ENTRIES[13]
    expect(journalLockedHint(locked, "en-US")).toBe(
      "This page has not been written yet. It is born at moment 14 of the story.",
    )
    expect(journalLockedHint(locked)).toContain("momento 14")
    expect(searchJournal("oliveira", null, 1, "en-US")).toHaveLength(0)
    expect(searchJournal("not been written", null, 1, "en-US").length).toBeGreaterThan(0)
  })

  it("casca do códice localizada; dica bloqueada EN sem spoiler", () => {
    expect(t("en-US", "codex.searchPlaceholder")).toContain("gopher wood")
    expect(t("en-US", "codex.searchPlaceholder")).toContain("Genesis 6")
    expect(t("pt-BR", "codex.locked")).toBe("bloqueado")
    expect(layerLabel("T", "en-US")).toBe("the text states")
    expect(layerLabel("R")).toBe("tradição posterior")
    const gofer = CODEX_ENTRIES.find(entry => entry.id === "construcao-gofer")!
    expect(unlockHint(gofer, "en-US")).toBe(
      "Advance in the story to moment 3 to open this entry.",
    )
    expect(unlockHint(gofer)).toContain("momento 3")
    // Busca EN acha pela dica, nunca pelo conteúdo bloqueado.
    const none = new Set<string>()
    expect(searchCodex(CODEX_ENTRIES, "gofer", null, none, "en-US")).toHaveLength(0)
    expect(
      searchCodex(CODEX_ENTRIES, "advance in the story", null, none, "en-US").length,
    ).toBeGreaterThan(0)
  })

  it("escolha de versão salva localizada; nada é apagado nos dois idiomas", () => {
    expect(t("en-US", "saveChoice.title")).toBe("Saved versions")
    expect(t("pt-BR", "saveChoice.title")).toBe("Versões salvas")
    expect(t("en-US", "saveChoice.confirm")).toContain("nothing is erased")
    expect(t("pt-BR", "saveChoice.confirm")).toContain("nada é apagado")
    expect(t("en-US", "saveChoice.file", { slot: "save.json" })).toBe("File: save.json")
    // Status conhecido e desconhecido seguem o idioma, sem inventar escolha.
    expect(saveStatusText("divergente", "en-US").title).toBe("Two versions of the same run")
    expect(saveStatusText("divergente").title).toBe("Duas versões da mesma partida")
    expect(saveStatusText("???", "en-US").title).toBe("Conflicting versions")
    const candidate: SaveCandidate = {
      id: "abc",
      origin: "atual",
      device: "outro-pc",
      sizeBytes: null,
      summary: {
        schemaVersion: null,
        gameplayVersion: null,
        activeSlotId: "slot-1",
        slots: [{ slotId: "slot-1", name: "Família", savedAt: null }],
      },
    }
    expect(candidateOriginLabel(candidate, "en-US")).toContain("another computer")
    expect(candidateOriginLabel(candidate)).toContain("outro computador")
    expect(candidateSummaryLines(candidate, "en-US")[0]).toBe("Família · active")
    expect(candidateSummaryLines(candidate)[0]).toBe("Família · ativo")
  })

  it("idioma persiste nas configurações; antigo/inválido lê PT", () => {
    const storage = memoryStorage()
    storeSettings({ ...DEFAULT_SETTINGS, language: "en-US" }, storage)
    expect(loadSettings(storage).language).toBe("en-US")
    // Settings de antes da rodada 8 (sem language) e valor inválido.
    const old = parseSettings({ schemaVersion: 1, quality: "media", sensitivity: 1, volume: 0.5 })
    expect(old.language).toBe("pt-BR")
    expect(parseSettings({ schemaVersion: 1, language: "fr-FR" }).language).toBe("pt-BR")
    expect(parseLocale(undefined)).toBe("pt-BR")
    expect(parseLocale("en-US")).toBe("en-US")
  })

  it("data de save formata no idioma", () => {
    const iso = "2026-12-15T03:04:00.000Z"
    expect(formatSavedAt("en-US", iso)).not.toBe("")
    expect(formatSavedAt("pt-BR", iso)).not.toBe("")
    expect(formatSavedAt("en-US", "lixo")).toBe("")
  })

  it("loading em EN, PT continua padrão", () => {
    const state = { ...INITIAL_LOADING, started: true, loaded: 2, total: 6 }
    expect(loadingLabel(state)).toBe("Carregando a arca… 2 de 6 arquivos")
    expect(loadingLabel(state, "en-US")).toBe("Loading the ark… 2 of 6 files")
    expect(loadingLabel({ ...state, done: true }, "en-US")).toBe("Ark ready.")
  })

  it("viagem em EN: data interna, fase, provisão, corvo e pomba", () => {
    expect(internalDateLabel(0)).toBe("ano 600, mês 2, dia 17")
    expect(internalDateLabel(0, "en-US")).toBe("year 600, month 2, day 17")
    expect(voyagePhaseLabel(100, "en-US")).toMatchObject({
      label: "The waters prevailed",
      reference: "Gen 7:19–24",
    })
    expect(roundLabel("vigilia", "en-US")).toBe("night vigil")
    expect(provisionLabel(1, "en-US")).toContain("1 day")
    expect(ravenLabel("foi-e-voltou", "en-US")).toContain("Raven")
    expect(ravenLabel("foi-e-voltou", "en-US")).toContain("Gen 8:7")
    expect(doveLabel(["voltou", "folha-de-oliveira"], 7, "en-US")).toContain("olive leaf")
    expect(doveLabel([], undefined, "en-US")).toContain("not sent yet")
  })

  it("ordens em EN: nomes dos filhos traduzem, nome R não muda de grafia", () => {
    expect(helperDisplayName({ id: "sem", name: "Sem" })).toBe("Sem")
    expect(helperDisplayName({ id: "sem", name: "Sem" }, "en-US")).toBe("Shem")
    expect(helperDisplayName({ id: "cam", name: "Cam" }, "en-US")).toBe("Ham")
    expect(helperDisplayName({ id: "jafe", name: "Jafé" }, "en-US")).toBe("Japheth")
    expect(helperDisplayName({ id: "esposa", name: "x" }, "en-US")).toBe("Emzara")
    expect(helperOrderLabel("coletar_madeira", "en-US")).toBe("Gather gopher wood")
    expect(helperPhaseLabel("trabalhando", "en-US")).toContain("building site")
    // Intro mantém etiqueta R e referência EN.
    expect(t("en-US", "orders.intro")).toContain("Book of Jubilees")
    expect(t("en-US", "orders.intro")).toContain("Genesis does not name the women")
  })
  it("casca do remapeamento em EN, PT padrão e sem variável vazada", () => {
    expect(t("pt-BR", "remap.title")).toBe("Controles")
    expect(t("en-US", "remap.title")).toBe("Controls")
    expect(t("en-US", "remap.webNote")).toContain("desktop app (Steam)")
    expect(t("en-US", "remap.captureKeyboard", { action: "Interact" }))
      .toBe("Press a key or click for “Interact” (Esc cancels).")
    expect(t("pt-BR", "remap.captureGamepad", { action: "Interagir" }))
      .toContain("botão do controle")
    expect(Object.keys(SHELL_STRINGS["pt-BR"]).filter(k => k.startsWith("remap.")))
      .toHaveLength(35)
  })
  it("rodada 22: chaves por prefixo e rótulos derivados, mesmo texto", () => {
    const keys = suffixKeys("voyage.round.", { amanhecer: "dawn" })
    expect(keys.amanhecer).toBe("voyage.round.dawn")
    expect(roundLabel("amanhecer")).toBe("ronda do amanhecer")
    expect(roundLabel("vigilia")).toBe("vigília da noite")
    expect(deckLabel("pt-BR", 2)).toContain("intermediário")
    expect(deckLabel("en-US", 9)).toContain("9")
    expect(formatNumber("pt-BR", 1092)).toBe("1.092")
    expect(formatNumber("en-US", 1.26, 1)).toBe("1.3")
    // Casas fixas no idioma: sensibilidade/zona morta sem toFixed.
    expect(formatNumber("pt-BR", 1, 2, 2)).toBe("1,00")
    expect(formatNumber("en-US", 1, 2, 2)).toBe("1.00")
    expect(formatNumber("pt-BR", 0.1, 2, 2)).toBe("0,10")
  })
  it("objetivo vigente localizado: PT idêntico ao núcleo, EN traduzido", () => {
    const pt = gameplayUiSnapshot(createGame())
    const en = gameplayUiSnapshot(createGame(), "en-US")
    // PT da UI é exatamente o texto que o núcleo sempre devolveu.
    expect(pt.objectiveText).toBe(pt.objective.text)
    expect(pt.objectiveDetail).toContain("Obra 0%")
    expect(en.objectiveText).toContain("building site")
    expect(en.objectiveText).not.toContain("canteiro")
    expect(en.objectiveDetail).toContain("Work 0%")
    expect(en.objectiveDetail).toContain("provision")
    // Todas as variantes do núcleo têm chave nos dois idiomas.
    const ids = Object.keys(SHELL_STRINGS["pt-BR"])
      .filter(k => k.startsWith("objectiveText."))
    expect(ids).toHaveLength(25)
    for (const key of ids) {
      expect(SHELL_STRINGS["en-US"][key as keyof typeof SHELL_STRINGS["en-US"]])
        .not.toBe(SHELL_STRINGS["pt-BR"][key as keyof typeof SHELL_STRINGS["pt-BR"]])
    }
    // Todos dentro: objetivo é provisão + entrar; quem fecha a
    // porta é Deus (Gn 7:16), nunca o jogador, nos dois idiomas.
    expect(t("pt-BR", "objectiveText.embarquePronto")).toContain("entrar na arca")
    expect(t("en-US", "objectiveText.embarquePronto")).toContain("go in")
    expect(t("en-US", "objectiveText.embarquePronto")).not.toContain("close")
    expect(t("en-US", "settings.languagePartial")).not.toContain("objectives")
  })
  it("toast de verbete novo localizado: PT idêntico, EN traduzido", () => {
    expect(t("pt-BR", "codexToast.newEntry", { title: "Gofer" }))
      .toBe("Novo verbete no códice: Gofer")
    expect(t("pt-BR", "codexToast.open")).toBe("Abrir códice")
    expect(t("pt-BR", "codexToast.dismissAria")).toBe("Dispensar aviso")
    expect(t("en-US", "codexToast.newEntry", { title: "Gofer" }))
      .toBe("New codex entry: Gofer")
    expect(t("en-US", "codexToast.open")).toBe("Open codex")
    expect(t("en-US", "codexToast.dismiss")).toBe("Dismiss")
  })
  it("recusa de ordem localizada, sem frase PT do núcleo no EN", () => {
    expect(t("pt-BR", "page.ordersError"))
      .toBe("A ordem não foi registrada; nada foi alterado.")
    expect(t("en-US", "page.ordersError"))
      .toBe("The order was not recorded; nothing was changed.")
  })
  it("tabela de recusas EN cobre todos os códigos do núcleo (Agente 3)", () => {
    // Últimos três códigos fora da tabela: EN específico, PT intacto.
    expect(refusalText("modulo_desconhecido", "X", "Módulo desconhecido: X", "en-US"))
      .toBe("Unknown module: X")
    expect(refusalText("vizinho_desconhecido", "y", "Vizinho desconhecido: y", "en-US"))
      .toBe("Unknown neighbor: y")
    expect(refusalText("quantidade_invalida", undefined, "Quantidade inválida.", "en-US"))
      .toBe("That amount is not valid.")
    expect(refusalText("modulo_desconhecido", "X", "Módulo desconhecido: X", "pt-BR"))
      .toBe("Módulo desconhecido: X")
  })
  it("estação do painel de estoque localizada: PT do núcleo, EN traduzido", () => {
    for (const season of Object.keys(SEASON_LABELS) as Season[]) {
      expect(t("pt-BR", `seasonName.${season}`)).toBe(SEASON_LABELS[season])
      expect(t("en-US", `seasonName.${season}`)).not.toBe(SEASON_LABELS[season])
    }
    expect(t("en-US", "seasonName.primeiras_chuvas")).toBe("First rains")
    // O resumo guarda o id da estação, não o rótulo PT.
    expect(gameplayUiSnapshot(createGame()).stock?.season)
      .toBe("primeiras_chuvas")
  })
})
