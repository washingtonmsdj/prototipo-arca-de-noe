// Painel de estoque/alimento antes do embarque (rodada 13): apresentação
// do resumo do contrato (stock-panel.ts) com ação real de reunir alimento
// pelo núcleo (gatherFood via gameplayBridge). Alimento é estoque
// guardado (Gn 6:21), nunca barra de dias restantes; o mínimo exibido é
// o de selagem do contrato, e alcançá-lo não sela nada sozinho — obra e
// embarque continuam sendo condições próprias.
import { len, map, join } from "../game/rows"
import type { StockSummary } from "./stock-panel"
import { formatNumber, translators, type Locale } from "./i18n"
import { PROVISION_SIGNAL_KEYS } from "./voyage-hud"
import { MenuItem, PanelShell, PANEL_STOCK, PassageAction, Feedback, STATUS, STOCK_ACTIONS, List } from "./PanelShell"
import { ENTER } from "./gameplayBridge"

export function StockPanel({
  summary,
  locale,
  receipt,
  error,
  onGatherFood,
  onEnterArk,
  onClose,
}: {
  summary: StockSummary
  locale?: Locale
  /** Recibo da última reunião de alimento, já localizado. */
  receipt?: string | null
  error?: string | null
  onGatherFood: (days: number) => void
  /**
   * Reunir a família e entrar (passagem "entrar" da ponte): só vem
   * quando obra, embarque e provisão estão prontos; quem fecha a
   * porta é Deus (Gn 7:16), não um botão de selar.
   */
  onEnterArk?: () => void
  onClose: () => void
}) {
  // Tradutor do idioma uma vez só (enxugar JS), como nos painéis.
  const [tt, tp] = translators(locale, PANEL_STOCK)
  // Número no idioma uma vez só (enxugar JS): linhas e alimento.
  const fmt = (value: number, digits = 1) => formatNumber(locale, value, digits)
  // Campos do resumo uma vez só (enxugar JS): DOM idêntico.
  const {
    woodStock, woodCarrying, pitchStock, pitchCarrying, foodDays,
    signal, foodReadyToSeal, minFoodDays, foodMissingDays, season,
    gatherOptions, blockers,
  } = summary
  // Id do estado da provisão uma vez só (enxugar JS): linha e
  // descrição das opções de reunir.
  const foodNote = "stock-food"
  return (
    <PanelShell prefix={PANEL_STOCK} locale={locale} onClose={onClose}>
        <p className="stock-note">{tp("note")}</p>
        <List c="stock-lines" label={tt("listName.stockLines")}>
          {map([
            ["stock.wood", woodStock, woodCarrying],
            ["stock.pitch", pitchStock, pitchCarrying],
          ] as const, ([labelKey, stock, carrying]) => (
            <li key={labelKey}>
              <span>{tt(labelKey)}</span>
              <strong>
                {tp("stockLine", {
                  stock: fmt(stock),
                  carrying: fmt(carrying),
                })}
              </strong>
            </li>
          ))}
        </List>
        <p className="stock-food">
          {tp("food", {
            days: fmt(foodDays),
            signal: tt(PROVISION_SIGNAL_KEYS[signal]),
          })}
        </p>
        {/* Estado da provisão é a descrição do reunir: focar a
            opção dizia o ganho sem quanto falta p/ o mínimo. E
            é status: reunir só mudava o "faltam N" (ou cruzava
            p/ o mínimo alcançado) em silêncio — o recibo abaixo
            anuncia ganho/total, não quanto falta. Montada
            preenchida não anuncia ao abrir; a reunião anuncia. */}
        <p className={`stock-${foodReadyToSeal ? "ready" : "missing"}`} id={foodNote} role={STATUS}>
          {tp(foodReadyToSeal ? "foodReady" : "foodMissing", {
            missing: fmt(foodMissingDays),
            min: minFoodDays,
          })}
        </p>
        {season && (
          <p className="stock-season">
            {tp("season", {
              season: tt(`seasonName.${season}`),
            })}
          </p>
        )}
        <div className={STOCK_ACTIONS}>
          {map(gatherOptions, ({ days, minutes }) => (
            <MenuItem key={days} aria-describedby={foodNote}
              onClick={() => onGatherFood(days)}>
              {tp("gather", {
                days,
                minutes: formatNumber(locale, minutes),
              })}
            </MenuItem>
          ))}
        </div>
        {!!len(blockers) && (
          <p className="stock-missing">
            {tt("seal.title")} {join(blockers, " ")}
          </p>
        )}
        {onEnterArk && (
          <PassageAction id={ENTER} locale={locale} onPassage={onEnterArk} />
        )}
        <Feedback className="stock-receipt" role={STATUS}>{receipt}</Feedback>
        <Feedback className="stock-error">{error}</Feedback>
    </PanelShell>
  )
}
