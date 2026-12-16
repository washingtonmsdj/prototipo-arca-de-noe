// Códice navegável (apresentação): lista por categoria, busca, verbete
// com selo de camada T/I/R/E por bloco e referência sempre visível.
// Bloqueado aparece como "???" com dica, sem spoiler (docs/CODICE.md).
// Navegação: botões/inputs reais — teclado, mouse e gamepad (foco do
// useGamepadNavigation cobre .game-overlay) funcionam sem código extra.
// Casca, título, referência, nota de camadas e corpo localizados (Agente 3).
import { useMemo, useState } from "react"
import { translators, type Locale } from "./i18n"
import {
  CODEX_LAYERS,
  layerLabel,
  codexCategories,
  codexCategoryLabel,
  codexEntryBlocks,
  codexEntryLayersNote,
  codexEntryReference,
  codexEntryTitle,
  entryLayers,
  searchCodex,
  unlockHint,
  type CodexEntry,
  type CodexLayer,
  type CodexProfile,
} from "./codex"
import { CODEX_ENTRIES } from "./codexData"
import { CategoryFilter, EntryList, PanelSearch, PanelShell, CardNote, PANEL_CODEX, GROUP, CODEX_LAYOUT, CODEX_REFERENCE, DetailTitle, Detail, useNull, sealCls } from "./PanelShell"
import { has, setOf, filter, find, map, split } from "../game/rows"

const LEGEND = "codex-legend"

export function LayerSeal({
  layer,
  locale,
}: {
  layer: CodexLayer
  locale?: Locale
}) {
  // Sem title: o texto já traz letra + rótulo; title repetia o
  // rótulo no hover e p/ o leitor de tela (enxugar JS).
  return (
    <span className={sealCls(layer)}>
      {`${layer} · ${layerLabel(layer, locale)}`}
    </span>
  )
}

function seals(layers: CodexLayer[], locale?: Locale) {
  return map(layers, layer => (
    <LayerSeal key={layer} layer={layer} locale={locale} />
  ))
}

function BlockSeals({ layer, locale }: { layer: string; locale?: Locale }) {
  return (
    <span className="codex-block-seals">
      {seals(filter(CODEX_LAYERS, candidate => has(split(layer, "/"), candidate)), locale)}
    </span>
  )
}

export function CodexPanel({
  profile,
  onOpenEntry,
  onClose,
  entries = CODEX_ENTRIES,
  locale,
  note,
  initialEntryId,
}: {
  profile: CodexProfile
  /** Chamado ao abrir um verbete desbloqueado (marca como lido no perfil). */
  onOpenEntry: (entryId: string) => void
  onClose: () => void
  entries?: CodexEntry[]
  locale?: Locale
  /** Aviso honesto de integração (ex.: fora do modo construção). */
  note?: string
  /** Verbete que abre já selecionado (toast de verbete novo). */
  initialEntryId?: string | null
}) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useNull<string>()
  // Abrir pelo toast nasce no verbete novo: sem isto o botão
  // prometia o verbete e o painel pedia a escolha, obrigando a
  // procurá-lo entre os 51 na lista/busca.
  const [selectedId, setSelectedId] = useState(initialEntryId ?? null)
  const unlocked = useMemo(() => setOf(profile.unlockedIds), [profile.unlockedIds])
  const read = useMemo(() => setOf(profile.readIds), [profile.readIds])
  const visible = useMemo(
    () => searchCodex(entries, query, category, unlocked, locale),
    [entries, query, category, unlocked, locale],
  )
  // Detalhe segue a lista filtrada (como no diário): buscar/filtrar
  // p/ fora do verbete aberto não deixa leitura órfã ao lado da
  // lista; limpar a busca traz o detalhe de volta, seleção intacta.
  const selected = find(visible, entry => entry.id === selectedId)
  const selectedUnlocked = selected && unlocked.has(selected.id)
  // Tradutor do idioma uma vez só (enxugar JS), como nos painéis.
  const [tt, tp] = translators(locale, PANEL_CODEX)
  // Título uma vez só: h2 do painel; sem verbete aberto, também
  // o nome do detalhe rolável.
  const title = tt("title.codex")
  // Nome do detalhe é o verbete aberto (bloqueado: "???", sem
  // spoiler), não o painel — o mesmo texto nomeia o h3 de dentro.
  const detailTitle = selected
    ? selectedUnlocked ? codexEntryTitle(selected, locale) : "???"
    : title
  // Rótulo de categoria uma vez só (enxugar JS).
  const catLabel = (category: string) => codexCategoryLabel(category, locale)

  return (
    <PanelShell label={title} cardClass="codex-card" locale={locale} onClose={onClose}>
        {/* role="group": aria-label em <p> sem papel é ignorado
            pelo leitor de tela e a legenda nunca era dita. */}
        <p className={LEGEND} role={GROUP} aria-label={tp("legend")}>
          {seals(CODEX_LAYERS, locale)}
        </p>
        {note && <CardNote>{note}</CardNote>}
        <PanelSearch
          label={tp("search")}
          value={query}
          placeholder={tp("searchPlaceholder")}
          onChange={setQuery}
        />
        <CategoryFilter
          label={tp("categories")}
          allLabel={tp("allCategories")}
          options={map(codexCategories(entries), category => ({ value: category, label: catLabel(category) }))}
          value={category}
          onSelect={setCategory}
        />

        <div className={CODEX_LAYOUT}>
          <EntryList
            label={tp("entries")}
            pressed
            locale={locale}
            empty={tp("empty")}
            items={map(visible, entry => {
              const { id } = entry
              const isUnlocked = unlocked.has(id)
              const isNew = isUnlocked && !read.has(id)
              return {
                id,
                title: isUnlocked ? codexEntryTitle(entry, locale) : "???",
                note: (
                  <>
                    {catLabel(entry.category)}
                    {isNew && ` · ${tp("newEntry")}`}
                    {!isUnlocked && ` · ${tp("locked")}`}
                  </>
                ),
                active: selectedId === id,
                onClick: () => {
                  setSelectedId(id)
                  if (isUnlocked) onOpenEntry(id)
                },
              }
            })}
          />

          <Detail label={selected ? undefined : detailTitle}>
            {!selected ? (
              <CardNote>{tp("choose")}</CardNote>
            ) : !selectedUnlocked ? (
              <>
                <DetailTitle>{detailTitle}</DetailTitle>
                <p>{unlockHint(selected, locale)}</p>
                <CardNote>{tp("category", { category: catLabel(selected.category) })}</CardNote>
              </>
            ) : (
              <>
                <DetailTitle>{detailTitle}</DetailTitle>
                <p className={CODEX_REFERENCE}>
                  {codexEntryReference(selected, locale)} · {catLabel(selected.category)}
                </p>
                <p className={LEGEND}>
                  {seals(entryLayers(selected), locale)}
                </p>
                {map(codexEntryBlocks(selected, locale), (block, index) => (
                  <p key={index} className="codex-block">
                    {block.layer && <BlockSeals layer={block.layer} locale={locale} />}
                    {block.text}
                  </p>
                ))}
                <CardNote>{tp("layers", { layers: codexEntryLayersNote(selected, locale) })}</CardNote>
              </>
            )}
          </Detail>
        </div>
    </PanelShell>
  )
}
