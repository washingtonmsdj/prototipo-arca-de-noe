// Planta da arca por pavimento (rodada 15): apresentação do resumo do
// contrato (arkPlan.ts). Só recinto com precisão "recinto" ganha marca
// na planta, na posição da âncora real; precisão menor e grupo sem
// recinto dedicado aparecem em lista, sem posição inventada. A marca é
// posição, não tamanho do recinto — declarado na nota do painel.
import { useState, type ReactNode } from "react"
import type {
  ArkPlan,
  ArkPlanCell,
  ArkPlanCellStatus,
  ArkPlanDeck,
} from "./arkPlan"
import { translators, type Locale, deckLabel, formatNumber, type ShellStringKey, suffixKeys } from "./i18n"
import { HIDDEN, SOLID, type AnchorPrecision, type AnimalArrivalStatus, type ModuleVisualState } from "../game"
import { animalGroupName } from "./animalNames"
import { PanelShell, PANEL_PLAN, STATUS, GROUP, cls, useNull, List } from "./PanelShell"
import { keys, isSet, len, map, find, or0 } from "../game/rows"

// "saiu" mora no grupo do fim do i18n (planExit), como os demais
// acréscimos — a chave plan.status.* não pode nascer no meio.
const STATUS_KEYS: Record<ArkPlanCellStatus, ShellStringKey> = {
  ...suffixKeys<Exclude<ArkPlanCellStatus, "saiu">>("plan.status.", "a_bordo:aboard,pronto_para_vir:ready,recinto_em_obra:building,aguardando_caminho:waitingPath"),
  saiu: "planExit.status",
}

const EMBARK_KEYS: Record<AnimalArrivalStatus | "saiu", ShellStringKey> = {
  ...suffixKeys<AnimalArrivalStatus>("plan.embark.", "embarcado:aboard,pronto_para_chegar:ready,aguardando_recinto:waitingEnclosure,aguardando_rampa:waitingRamp,aguardando_porta:waitingDoor"),
  saiu: STATUS_KEYS.saiu,
}

const PRECISION_KEYS = suffixKeys<AnchorPrecision>("plan.precision.", "recinto:enclosure,secao_longitudinal:section,sem_ancora:none")

// work.visual.* em suffixKeys (enxugar JS); oculto/sólido têm
// prefixo próprio e moram fora da tabela, como saiu acima.
const VISUAL_KEYS: Record<ModuleVisualState, ShellStringKey> = {
  ...suffixKeys<Exclude<ModuleVisualState, typeof HIDDEN | typeof SOLID>>(
    "work.visual.",
    "fantasma:ghost,recebendo_material:receiving,pronto_para_trabalhar:ready,erguendo:raising",
  ),
  [HIDDEN]: "work.stageWaiting",
  [SOLID]: "plan.visual.done",
}

const KIND_KEYS = suffixKeys<string>("work.kind.", "access:access,storage_accommodation:storage")

type PlanItem = { key: string; name: ReactNode; detail: ReactNode }

export function ArkPlanPanel({
  plan,
  locale,
  onClose,
  note,
}: {
  plan: ArkPlan
  locale?: Locale
  onClose: () => void
  /** Nota de modo da página: finalizada explorável × momento da história. */
  note?: string
}) {
  const [tt, tp] = translators(locale, PANEL_PLAN)
  const quantity = (n: number) => tp("quantity", { quantity: n })
  // Título da legenda uma vez só: h3 e nome da lista.
  const legendTitle = tp("legendTitle")
  // Rótulo de status uma vez só (enxugar JS): célula, seleção e legenda.
  const statusLabel = (status: ArkPlanCellStatus) => tt(STATUS_KEYS[status])
  // Campos quentes uma vez só (enxugar JS).
  const { decks, unanchored } = plan
  const [selectedDeck, setSelectedDeck] = useState(
    find(decks, deck => deck.groupsReady)?.deck ?? decks[0]?.deck ?? 1,
  )
  const [selectedCell, setSelectedCell] = useNull<ArkPlanCell>()
  const deck = find(decks, entry => entry.deck === selectedDeck) ?? decks[0]
  const deckId = deck?.deck
  const cellCount = or0(deck?.cells.length)
  const markerWidth = cellCount > 60 ? 1.4 : cellCount > 24 ? 1.9 : 2.7
  const cellName = ({ name, groupId }: ArkPlanCell) =>
    name ? animalGroupName(groupId, name, locale) : tp("cellNoGroup")
  // Seção de lista uma vez só (enxugar JS): título/nota derivam do
  // nome (unplaced/unpositioned/unanchored), contagem dos itens.
  // Seção de lista inline (sem posição inventada): DOM idêntico
  // ao componente anterior, sem a casca dele no JS embarcado.
  // Nota/título da planta uma vez só (enxugar JS): DOM idêntico.
  const planNote = (text: string) => <p className="plan-note">{text}</p>
  // Contagem do pavimento uma vez só: descrição da aba e linha
  // visível do selecionado dizem o mesmo (enxugar JS).
  const deckLine = ({ groupsAboard, groupsTotal, groupsReady }: ArkPlanDeck) =>
    tp("deckLine", {
      aboard: groupsAboard,
      total: groupsTotal,
      ready: groupsReady,
    })
  const sectionTitle = (text: string) =>
    <h3 className="plan-section-title">{text}</h3>
  const section = (name: string, items: PlanItem[]) => {
    // Título uma vez só (enxugar JS): h3 e nome da lista rolável.
    const title = tp(`${name}Title` as "unplacedTitle", { count: len(items) })
    return !!len(items) && (
      <>
        {sectionTitle(title)}
        {planNote(tp(`${name}Note` as "unplacedNote"))}
        {/* Lista longa sem focável dentro: rolável focável com o
            título da seção p/ teclado/controle alcançarem e
            rolarem (como obra/créditos); sem ela, o foco saltava
            do Voltar p/ as células e o meio da lista sumia. */}
        <List c="plan-list plan-scroll" label={title} scroll>
          {map(items, ({ key, name, detail }) => (
            <li key={key}>
              <span>{name}</span>
              <span className="plan-list-detail">{detail}</span>
            </li>
          ))}
        </List>
      </>
    )
  }

  return (
    <PanelShell prefix={PANEL_PLAN} locale={locale} onClose={onClose}>
        {planNote(tp("note"))}
        {note && planNote(note)}
        <p className="plan-total">
          {tp("total", {
            aboard: plan.groupsAboard,
            total: plan.groupsTotal,
            unitsAboard: formatNumber(locale, plan.unitsAboard),
            unitsTotal: formatNumber(locale, plan.unitsTotal),
            plotted: plan.enclosuresPlotted,
            enclosures: plan.enclosuresTotal,
          })}
        </p>
        {/* Alternância, não tab: sem tabpanel nem setas, o papel
            tab prometia ao leitor de tela uma estrutura que não
            existe; group + aria-pressed, como as categorias. */}
        <div className="plan-deck-tabs category-cycle" role={GROUP} aria-label={tt("planDeck.aria")}>
          {map(decks, entry => {
            const tabDeck = entry.deck
            // Contagem do pavimento é a descrição da aba dele:
            // focar outro pavimento dizia só o nome/pressionado,
            // sem quantos grupos estão nele (a linha visível é
            // só do selecionado). Texto só p/ leitor, visual
            // idêntico; id uma vez só (enxugar JS).
            const countId = "plan-deck-" + tabDeck
            return (
            <button
              key={tabDeck}
              aria-pressed={deckId === tabDeck}
              aria-describedby={countId}
              className={cls("plan-tab", deckId === tabDeck, "active")}
              onClick={() => {
                setSelectedDeck(tabDeck)
                setSelectedCell(null)
              }}
            >
              {deckLabel(locale, tabDeck)}
              <span className="plan-deck-count" id={countId} aria-hidden>
                {deckLine(entry)}
              </span>
            </button>
            )
          })}
        </div>
        {deck && (
          <>
            {/* Linha do selecionado é status: trocar de pavimento
                só mudava a contagem dela em silêncio — a aba
                focada anuncia nome/pressionado, mas a descrição
                (a contagem) só é lida ao focar e o foco não sai
                da aba. Montada preenchida não anuncia ao abrir;
                a troca anuncia, como a nota da ração. */}
            <p className="plan-deck-line" role={STATUS}>{deckLine(deck)}</p>
            {/* role="group", não "img": img torna os descendentes
                presentacionais e esconde o botão da célula do
                leitor de tela (Agente 3). */}
            <svg
              className="plan-svg"
              viewBox="0 0 100 24"
              role={GROUP}
              aria-label={tp("deckAria", { cells: cellCount })}
            >
              <rect className="plan-hull" x="1" y="2" width="98" height="20" rx="3" />
              <line className="plan-corridor" x1="2" y1="12" x2="98" y2="12" />
              {map(deck.cells, cell => {
                // Marca focável sem mouse (Agente 3): rect só com
                // onClick não era alcançável por controle/teclado.
                const label = tp("cellAria", {
                  name: cellName(cell),
                  status: statusLabel(cell.status),
                })
                const select = () => setSelectedCell(cell)
                // Seleção não é só classe visual: aria-pressed diz
                // ao leitor de tela qual recinto está selecionado.
                const selected = selectedCell?.moduleId === cell.moduleId
                return (
                  <rect
                    key={cell.moduleId}
                    className={cls(
                      `plan-cell plan-status-${cell.status}`,
                      selected,
                      "selected",
                    )}
                    x={2 + or0(cell.along) * 96 - markerWidth / 2}
                    y={12 + or0(cell.across) * 8.4 - markerWidth * 0.8}
                    width={markerWidth}
                    height={markerWidth * 1.6}
                    rx="0.4"
                    tabIndex={0}
                    role="button"
                    aria-pressed={selected}
                    aria-label={label}
                    onClick={select}
                    onKeyDown={event => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault()
                        select()
                      }
                    }}
                  >
                    <title>{label}</title>
                  </rect>
                )
              })}
            </svg>
            <p className="plan-selected" role={STATUS}>
              {selectedCell
                ? `${cellName(selectedCell)} · ${statusLabel(selectedCell.status)}${
                    isSet(selectedCell.quantity)
                      ? ` · ${quantity(selectedCell.quantity)}`
                      : ""
                  } · ${selectedCell.moduleId}`
                : tp("selectHint")}
            </p>
            {sectionTitle(legendTitle)}
            <List c="plan-legend" label={legendTitle}>
              {map(keys(STATUS_KEYS) as ArkPlanCellStatus[], status => (
                <li key={status}>
                  <span className={`plan-swatch plan-status-${status}`} aria-hidden />
                  {statusLabel(status)}
                </li>
              ))}
            </List>
            {section("unplaced", map(deck.unplacedGroups, ({ groupId, name, quantity: q, embark }) => ({
                key: groupId,
                name: animalGroupName(groupId, name, locale),
                detail: `${quantity(q)} · ${tt( EMBARK_KEYS[embark])}`,
              })))}
            {section("unpositioned", map(deck.unpositioned, cell => ({
                key: cell.moduleId,
                name: cell.name ? cellName(cell) : cell.moduleId,
                detail: `${tt( PRECISION_KEYS[cell.precision])} · ${statusLabel(cell.status)}`,
              })))}
          </>
        )}
        {section("unanchored", map(unanchored, ({ moduleId, kind, precision, visual }) => ({
            key: moduleId,
            name: (
              <>
                {tt( KIND_KEYS[kind]) ?? kind}{" "}
                <span className="plan-module-id">{moduleId}</span>
              </>
            ),
            detail: `${tt( PRECISION_KEYS[precision])} · ${tt( VISUAL_KEYS[visual])}`,
          })))}
    </PanelShell>
  )
}
