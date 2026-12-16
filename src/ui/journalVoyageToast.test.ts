import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  JOURNAL_ENTRIES,
  journalActLabel,
  journalEntryBody,
  journalEntryDate,
  journalEntryReference,
  journalEntryTitle,
  journalActs,
  journalEntryUnlocked,
  searchJournal,
  unlockedJournalCount,
} from "./journal"
import {
  doveLabel,
  internalDateLabel,
  provisionLabel,
  provisionSignal,
  ravenLabel,
  voyagePhase,
} from "./voyage-hud"
import {
  codexToastLabel,
  dismissCodexToast,
  enqueueCodexToasts,
} from "./codex-toast"
import { CODEX_ENTRIES } from "./codexData"

describe("diário da família (NARRATIVA §3, ANO-DENTRO §8)", () => {
  it("19 entradas, uma por beat, com referência e sem medidor de fé", () => {
    expect(JOURNAL_ENTRIES).toHaveLength(19)
    expect(JOURNAL_ENTRIES.map(entry => entry.beat)).toEqual(
      Array.from({ length: 19 }, (_, index) => index + 1),
    )
    expect(new Set(JOURNAL_ENTRIES.map(entry => entry.id)).size).toBe(19)
    for (const entry of JOURNAL_ENTRIES) {
      expect(entry.reference).toMatch(/Gênesis|Mateus/)
      expect(entry.body.length).toBeGreaterThan(40)
      // Sem barra/pontos de fé nem fala citada inventada.
      expect(entry.body).not.toMatch(/fé \+|pontos de oração|moral \+/i)
      expect(entry.body).not.toMatch(/“|”/)
    }
    expect(journalActs()).toHaveLength(5)
  })

  it("desbloqueio por beat alcançado; futuro sem spoiler na busca", () => {
    expect(unlockedJournalCount(1)).toBe(1)
    expect(unlockedJournalCount(19)).toBe(19)
    expect(journalEntryUnlocked(JOURNAL_ENTRIES[13], 13)).toBe(false)
    expect(journalEntryUnlocked(JOURNAL_ENTRIES[13], 14)).toBe(true)
    // "oliveira" só aparece depois do beat 14: buscar antes não vaza.
    expect(searchJournal("oliveira", null, 1)).toHaveLength(0)
    expect(searchJournal("oliveira", null, 14).map(entry => entry.beat)).toEqual([14])
    // Busca sem acento em página aberta.
    expect(searchJournal("betume", null, 7).length).toBeGreaterThan(0)
    // Filtro por ato.
    expect(searchJournal("", "Ato IV — O ano dentro", 19)).toHaveLength(5)
  })

  it("ato localizado na casca; valor interno e busca PT intactos", () => {
    for (const act of journalActs()) {
      expect(journalActLabel(act)).toBe(act)
      expect(journalActLabel(act, "en-US")).not.toBe(act)
    }
    expect(journalActLabel("Ato IV — O ano dentro", "en-US")).toBe("Act IV — The year inside")
    expect(journalActLabel("Ato novo", "en-US")).toBe("Ato novo")
    expect(searchJournal("year inside", null, 19, "en-US")).toHaveLength(5)
    expect(searchJournal("", "Ato IV — O ano dentro", 19, "en-US")).toHaveLength(5)
    // Rótulo EN do ato não vaza página futura: só ato + dica são acháveis.
    expect(searchJournal("olive", null, 1, "en-US")).toHaveLength(0)
  })

  it("título, data, referência e corpo do diário localizados", () => {
    for (const entry of JOURNAL_ENTRIES) {
      expect(journalEntryTitle(entry)).toBe(entry.title)
      expect(journalEntryDate(entry)).toBe(entry.dateLabel)
      expect(journalEntryReference(entry)).toBe(entry.reference)
      expect(journalEntryTitle(entry, "en-US")).not.toBe(entry.title)
      expect(journalEntryDate(entry, "en-US")).not.toBe(entry.dateLabel)
      expect(journalEntryReference(entry, "en-US")).toContain("Genesis")
      expect(journalEntryReference(entry, "en-US")).not.toContain("Gênesis")
      expect(journalEntryBody(entry)).toBe(entry.body)
      expect(journalEntryBody(entry, "en-US")).not.toBe(entry.body)
      expect(journalEntryBody(entry, "en-US").length).toBeGreaterThan(40)
    }
    expect(journalEntryTitle(JOURNAL_ENTRIES[13], "en-US")).toBe("The olive branch")
    expect(journalEntryReference(JOURNAL_ENTRIES[8], "en-US")).toContain("Matthew 24:38")
    // Busca EN acha pelo título traduzido só depois de desbloquear.
    expect(searchJournal("olive branch", null, 1, "en-US")).toHaveLength(0)
    expect(searchJournal("olive branch", null, 14, "en-US").map(e => e.beat)).toEqual([14])
    // Busca EN pelo corpo traduzido também só depois de desbloquear.
    expect(journalEntryBody(JOURNAL_ENTRIES[13], "en-US")).toContain("olive leaf")
    expect(searchJournal("olive leaf", null, 1, "en-US")).toHaveLength(0)
    expect(searchJournal("olive leaf", null, 14, "en-US").map(e => e.beat)).toEqual([14])
  })
})

describe("HUD da viagem: fase, data interna e provisão", () => {
  it("fases pelos marcos do relato", () => {
    expect(voyagePhase(0).id).toBe("chuva")
    expect(voyagePhase(39).id).toBe("chuva")
    expect(voyagePhase(40).id).toBe("aguas-prevalecem")
    expect(voyagePhase(150).id).toBe("repouso")
    expect(voyagePhase(230).id).toBe("topos")
    expect(voyagePhase(270).id).toBe("aves")
    expect(voyagePhase(330).id).toBe("espera-final")
    expect(voyagePhase(-5).id).toBe("chuva")
  })

  it("data interna esquemática bate com os marcos datados", () => {
    expect(internalDateLabel(0)).toBe("ano 600, mês 2, dia 17") // Gn 7:11
    expect(internalDateLabel(150)).toBe("ano 600, mês 7, dia 17") // Gn 8:4
    expect(internalDateLabel(224)).toBe("ano 600, mês 10, dia 1") // Gn 8:5
    expect(internalDateLabel(314)).toBe("ano 601, mês 1, dia 1") // Gn 8:13
    expect(internalDateLabel(370)).toBe("ano 601, mês 2, dia 27") // Gn 8:14
  })

  it("provisão é estoque nomeado, sem contagem regressiva nem porcentagem", () => {
    expect(provisionSignal(220)).toBe("folgada")
    expect(provisionSignal(60)).toBe("justa")
    expect(provisionSignal(30)).toBe("curta")
    expect(provisionSignal(5)).toBe("critica")
    expect(provisionSignal(0)).toBe("vazia")
    const label = provisionLabel(220)
    expect(label).toContain("220 dias")
    expect(label).not.toMatch(/%|restam|faltam/i)
    expect(provisionLabel(1)).toContain("1 dia")
  })

  it("envios das aves mostram histórico e espera, sem atalho", () => {
    expect(ravenLabel("nao-enviado")).toContain("ainda não enviado")
    expect(ravenLabel("foi-e-voltou")).toContain("Gn 8:7")
    expect(doveLabel([])).toContain("ainda não enviada")
    expect(doveLabel(["voltou"], 7)).toContain("esperar 7 dias")
    expect(doveLabel(["voltou", "folha-de-oliveira"], 7)).toContain("oliveira")
    expect(doveLabel(["voltou", "folha-de-oliveira", "nao-voltou"])).toContain("não voltou")
  })
})

describe("toast de verbete novo", () => {
  it("fila sem duplicar, um por vez, rótulo com o resto", () => {
    const [a, b, c] = CODEX_ENTRIES
    let queue = enqueueCodexToasts([], [a, b])
    queue = enqueueCodexToasts(queue, [b, c])
    expect(queue.map(entry => entry.id)).toEqual([a.id, b.id, c.id])
    expect(codexToastLabel(queue)).toContain(a.title)
    expect(codexToastLabel(queue)).toContain("+2 verbetes")
    // EN traduz a casca e o título do toast, como o conteúdo do códice.
    expect(codexToastLabel(queue, "en-US")).toContain("New codex entry:")
    expect(codexToastLabel(queue, "en-US")).toContain(a.titleEn)
    expect(codexToastLabel(queue, "en-US")).not.toContain(a.title)
    expect(codexToastLabel(queue, "en-US")).toContain("+2 entries")
    expect(codexToastLabel(queue.slice(0, 2), "en-US")).toContain("+1 entry")
    expect(codexToastLabel(queue.slice(0, 2))).toContain("+1 verbete")
    queue = dismissCodexToast(queue)
    expect(queue[0].id).toBe(b.id)
    expect(codexToastLabel(dismissCodexToast(dismissCodexToast(queue)))).toBe("")
  })

  it("pausa do auto-dismiss não vaza p/ o próximo toast (Agente 3)", () => {
    // Mouse/foco sobre o toast pausa o auto-dismiss (held). Dispensar
    // pelo botão/teclado com o mouse ainda em cima some com o elemento
    // sem mouseleave/blur: held ficava preso e o próximo toast — que
    // nasce sob o mouse parado, sem mouseenter novo — nunca sumia
    // sozinho. Trocar o verbete da frente (ou esvaziar a fila) solta
    // a pausa; segurar o novo exige mouse/foco novo de verdade. A
    // pausa mora no id do verbete da frente, não num boolean do
    // componente que sobrevive à troca de toast.
    const toast = readFileSync("src/ui/CodexToast.tsx", "utf8")
    expect(toast).toContain("const held = heldId === currentId")
    expect(toast).not.toContain("useState(false)")
  })
})
