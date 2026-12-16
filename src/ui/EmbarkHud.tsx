// HUD de embarque: apresentação pura do resumo da fila de chegada
// (embark-hud.ts, contrato animalArrivalQueue da frente 4). Mostra grupos
// e unidades embarcados/restantes por pavimento, quem é o próximo e o
// que falta preparar — sem caça/captura: eles vêm quando o lugar está
// pronto (Gn 6:20; 7:9).
import { READY_TO_ARRIVE, WAITING_DOOR, WAITING_ENCLOSURE, WAITING_RAMP } from "../game"
import { len, filter, map, join } from "../game/rows"
import { GROUP, STATUS, HUD_LABEL, List } from "./PanelShell"
import type { EmbarkSummary } from "./embark-hud"
import { animalGroupName } from "./animalNames"
import { translators, type Locale, deckLabel, formatNumber, type ShellStringKey } from "./i18n"

const WAITING_KEYS: Array<[keyof EmbarkSummary["waiting"], ShellStringKey]> = [
  [WAITING_ENCLOSURE, "embark.waitingEnclosure"],
  [WAITING_RAMP, "embark.waitingRamp"],
  [WAITING_DOOR, "embark.waitingDoor"],
]

export function EmbarkHud({
  summary,
  locale,
}: {
  summary: EmbarkSummary
  locale?: Locale
}) {
  // Tradutor do idioma uma vez só (enxugar JS), como nos painéis.
  const [tt, tp] = translators(locale, "embark")
  // Campos do total uma vez só (enxugar JS): só leitura aqui.
  const {
    waiting, next, decks,
    embarkedGroups, totalGroups, embarkedUnits, totalUnits,
  } = summary
  // Título uma vez só: selo do HUD e nome da lista por pavimento.
  const title = tp("title")
  // Prefixo das classes uma vez só (enxugar JS): DOM idêntico.
  const embark = "embark-"
  const waitingParts = map(
    filter(WAITING_KEYS, ([status]) => waiting[status] > 0),
    ([status, key]) => tt(key, { count: waiting[status] }),
  )
  return (
    <div className={embark + "hud"} role={GROUP} aria-label={tp("aria")}>
      <span className={HUD_LABEL}>{title}</span>
      {/* Status no total e no próximo: a lista por pavimento
          dentro da live region era relida inteira a cada grupo. */}
      <strong role={STATUS}>
        {tp("total", {
          embarked: embarkedGroups,
          total: totalGroups,
          units: formatNumber(locale, embarkedUnits),
          totalUnits: formatNumber(locale, totalUnits),
        })}
      </strong>
      <List c={embark + "decks"} label={tt("listName.embarkDecks")}>
        {map(decks, ({ deck, embarkedGroups, totalGroups, remainingGroups }) => (
          <li key={deck}>
            <span>
              {deckLabel(locale, deck)}
            </span>
            <span>
              {tp("deckLine", {
                embarked: embarkedGroups,
                total: totalGroups,
                remaining: remainingGroups,
              })}
            </span>
          </li>
        ))}
      </List>
      {/* Próximo e gargalo são status: o total anunciava a
          contagem, mas quem vem e o que falta preparar
          (recinto/rampa/porta) mudava em silêncio a cada grupo.
          O gargalo entra na mesma região sempre montada —
          nascendo como <p> condicional, não anunciava. */}
      <p className={embark + "next"} role={STATUS}>
        {next
          ? tp(next.status === READY_TO_ARRIVE
              ? "nextReady" : "nextWaiting", { name: animalGroupName(next.groupId, next.name, locale) })
          : tp("allAboard")}
        {!!len(waitingParts) && (
          <span className={embark + "waiting"}>{join(waitingParts)}</span>
        )}
      </p>
    </div>
  )
}
