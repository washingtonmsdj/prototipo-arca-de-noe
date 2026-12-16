// Diário da família como painel: apresentação pura por props (beat
// alcançado entra de fora; quem sabe o beat é o gameplay/integração).
// Entrada futura aparece como página ainda não escrita, sem spoiler.
// Sem barra de fé nem medidor algum — a espera é registro (ANO-DENTRO §8).
// Casca, título, data, referência e corpo localizados (Agente 3).
import { find, map } from "../game/rows"
import { Fragment, useMemo, useState } from "react"
import { translators, type Locale } from "./i18n"
import {
  JOURNAL_ENTRIES,
  journalActLabel,
  journalActs,
  journalEntryBody,
  journalEntryDate,
  journalEntryReference,
  journalEntryTitle,
  journalEntryUnlocked,
  journalLockedHint,
  searchJournal,
  unlockedJournalCount,
  type JournalEntry,
} from "./journal"
import { CategoryFilter, EntryList, PanelSearch, PanelShell, CARD_NOTE, CardNote, PANEL_JOURNAL, CODEX_LAYOUT, CODEX_REFERENCE, DetailTitle, Detail, useNull, sealCls } from "./PanelShell"

export function JournalPanel({
  reachedBeat,
  onClose,
  note,
  locale,
}: {
  /** Beat narrativo já alcançado (1..19); entradas acima ficam fechadas. */
  reachedBeat: number
  onClose: () => void
  /** Aviso honesto de integração (ex.: fora do modo construção). */
  note?: string
  locale?: Locale
}) {
  const [tt, tp] = translators(locale, PANEL_JOURNAL)
  // Título uma vez só: h2 do painel; sem página aberta, também
  // o nome do detalhe rolável.
  const title = tt("title.journal")
  const [query, setQuery] = useState("")
  const [act, setAct] = useNull<string>()
  // Nasce na página mais recente escrita (entradas em ordem de
  // beat): abrir no meio/fim da história caía sempre na primeira
  // página e a nova tinha de ser procurada na lista. Sem página
  // escrita, segue o fallback de antes (primeiro resultado).
  const [selectedId, setSelectedId] = useState<string | null>(
    () => JOURNAL_ENTRIES[unlockedJournalCount(reachedBeat) - 1]?.id ?? null,
  )
  const results = useMemo(
    () => searchJournal(query, act, reachedBeat, locale),
    [query, act, reachedBeat, locale],
  )
  const selected: JournalEntry | undefined =
    find(results, entry => entry.id === selectedId) ?? results[0]
  const selectedOpen = selected && journalEntryUnlocked(selected, reachedBeat)
  const unwritten = tp("unwritten")
  // Nome do detalhe é a página aberta (não escrita: o rótulo dela,
  // sem spoiler), não o painel — o mesmo texto nomeia o h3.
  const detailTitle = selected
    ? selectedOpen ? journalEntryTitle(selected, locale) : unwritten
    : title
  // Data/ato uma vez só (enxugar JS).
  const dateOf = (entry: JournalEntry) => journalEntryDate(entry, locale)
  const actOf = (act: string) => journalActLabel(act, locale)

  return (
    <PanelShell label={title} cardClass="codex-card journal-card" locale={locale} onClose={onClose}>
        <p className={`${CARD_NOTE} journal-intro`}>
          {tp("introCount", { written: unlockedJournalCount(reachedBeat) })}
          {map(
            [["T", "introVoice"], ["E", "introReconstruction"], ["I", "introEnd"]] as const,
            ([seal, key]) => (
              <Fragment key={seal}>
                {" "}
                <span className={sealCls(seal)}>{seal}</span>
                {" "}{tp(key)}
              </Fragment>
            ),
          )}
        </p>
        <PanelSearch
          label={tp("search")}
          value={query}
          placeholder={tp("searchPlaceholder")}
          onChange={setQuery}
        />
        <CategoryFilter
          label={tp("acts")}
          allLabel={tp("allActs")}
          options={map(journalActs(), act => ({ value: act, label: actOf(act) }))}
          value={act}
          onSelect={setAct}
        />
        <div className={CODEX_LAYOUT}>
          <EntryList
            label={tp("pages")}
            locale={locale}
            empty={tp("empty")}
            items={map(results, entry => {
              const { id } = entry
              const open = journalEntryUnlocked(entry, reachedBeat)
              return {
                id,
                title: open ? journalEntryTitle(entry, locale) : unwritten,
                note: open
                  ? dateOf(entry)
                  : tt( "achievements.moment", { moment: entry.beat }),
                active: selected?.id === id,
                onClick: () => setSelectedId(id),
              }
            })}
          />
          <Detail label={selected ? undefined : detailTitle} extra="journal-detail">
            {!selected && <CardNote>{tp("empty")}</CardNote>}
            {selected && selectedOpen && (
              <>
                <p className="journal-date">{dateOf(selected)}</p>
                <DetailTitle>{detailTitle}</DetailTitle>
                <p className={CODEX_REFERENCE}>{journalEntryReference(selected, locale)}</p>
                <p className="codex-block journal-body">{journalEntryBody(selected, locale)}</p>
                <CardNote>
                  {tp("detailNote", {
                    moment: selected.beat,
                    act: actOf(selected.act),
                  })}
                </CardNote>
              </>
            )}
            {selected && !selectedOpen && (
              <>
                <DetailTitle>{detailTitle}</DetailTitle>
                <p className="codex-block">{journalLockedHint(selected, locale)}</p>
                <CardNote>{tp("lockedNote")}</CardNote>
              </>
            )}
          </Detail>
        </div>
        {note && <CardNote>{note}</CardNote>}
    </PanelShell>
  )
}
