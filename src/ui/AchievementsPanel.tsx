// Painel de conquistas/estatísticas (apresentação): marcos derivados
// do estado pelo contrato, definições do desktop quando há ponte.
// Na web diz o que é — registro local da partida, sem Steam. Casca
// localizada (achievements.* + catálogo web PT/EN); definições da
// ponte desktop seguem como vêm da lane desktop.
// Oculta não alcançada é "???"; alcançada mostra nome e camada.
// Botões reais em .game-overlay: teclado/mouse/gamepad valem.
import { isSet, len, filter, join, map } from "../game/rows"
import {
  achievementRows,
  achievementToastLabel,
  statRows,
  type AchievementDefinition,
  type StatDefinition,
} from "./achievements"
import { PanelShell, PANEL_ACHIEVEMENTS, CardNote, MenuNote, SettingsSubtitle, STATUS, cls, List } from "./PanelShell"
import { useHeldToast } from "./CodexToast"
import { formatNumber, translators, type Locale } from "./i18n"

export function AchievementsPanel({
  locale,
  note,
  reachedIds,
  stats,
  definitions,
  onClose,
}: {
  locale?: Locale
  /** Nota de modo da página: fora da construção, nada avança. */
  note?: string
  /** IDs de achievementUnlocks(state) via gameplayUiSnapshot. */
  reachedIds: readonly string[]
  /** statsSnapshot(state) via gameplayUiSnapshot. */
  stats: Record<string, number>
  /** Definições da ponte desktop; null na web (catálogo mínimo). */
  definitions: {
    achievements: AchievementDefinition[]
    stats: StatDefinition[]
  } | null
  onClose: () => void
}) {
  const rows = achievementRows(definitions?.achievements, reachedIds, locale)
  const statList = statRows(definitions?.stats, stats, locale)
  const reachedCount = len(filter(rows, row => row.reached))
  // Tradutor do idioma uma vez só (enxugar JS), como nos painéis.
  const [tt, tp] = translators(locale, PANEL_ACHIEVEMENTS)
  // Título uma vez só (enxugar JS): h2 do painel e nome da lista.
  const title = tt("title.achievements")
  // Título das estatísticas uma vez só: h3 e nome da lista.
  const statsTitle = tp("statsTitle")

  return (
    <PanelShell prefix={PANEL_ACHIEVEMENTS} title={title} locale={locale} onClose={onClose}>
        <p className="achievements-intro">
          {tp("introCount", { reached: reachedCount, total: len(rows) })}{" "}
          {tp(definitions ? "introDesktop" : "introWeb")}
        </p>
        {note && <CardNote>{note}</CardNote>}

        {/* Rolável sem focável dentro: tabIndex + nome p/ o
            teclado alcançar as conquistas abaixo da dobra. */}
        <List c="achievements-list" label={tt("listName.achievements")} scroll>
          {map(rows, row => {
            const { reached, id, name, description, beat, layer } = row
            const concealed = row.hidden && !reached
            return (
              <li
                key={id}
                className={cls("achievements-row", reached, "achievements-reached")}
              >
                {/* Marca decorativa: a nota à direita já diz
                    "alcançada"/"a caminho" em texto — role=img com
                    o mesmo estado anunciava duas vezes por linha. */}
                <span className="achievements-mark" aria-hidden>
                  {reached ? "✓" : "·"}
                </span>
                <div className="achievements-text">
                  <strong>{concealed ? "???" : name}</strong>
                  <span>
                    {concealed
                      ? tp("hidden")
                      : description}
                  </span>
                  {!concealed && (isSet(beat) || layer) && (
                    <MenuNote>
                      {join(filter([
                        isSet(beat) && tp("moment", { moment: beat }),
                        layer && tp("layer", { layer }),
                      ], Boolean))}
                    </MenuNote>
                  )}
                </div>
                <MenuNote>
                  {tp(reached ? "reached" : "onWay")}
                </MenuNote>
              </li>
            )
          })}
        </List>

        <SettingsSubtitle>{statsTitle}</SettingsSubtitle>
        <List c="achievements-stats" label={statsTitle}>
          {map(statList, ({ id, name, value }) => (
            <li key={id}>
              <span>{name}</span>
              <strong>
                {!isSet(value)
                  ? "—"
                  : formatNumber(locale, value)}
              </strong>
            </li>
          ))}
        </List>
        <CardNote>{tp("dashNote")}</CardNote>
    </PanelShell>
  )
}

/**
 * Toast de conquista alcançada: desbloquear era silencioso no jogo
 * (só a ponte Steam e este painel sabiam; na web, nada). Mesma
 * régua do toast de verbete: região montada vazia anuncia ao
 * chegar, sem roubar foco, some sozinho e pausa com mouse/foco.
 * Classes do toast de verbete reusadas; a própria só posiciona
 * acima dele quando os dois esperam juntos.
 */
export function AchievementToast({
  queue,
  definitions,
  onOpenAchievements,
  onDismiss,
  locale,
}: {
  queue: readonly string[]
  definitions: { achievements: AchievementDefinition[] } | null
  onOpenAchievements?: () => void
  onDismiss: (manual?: boolean) => void
  locale?: Locale
}) {
  const [first] = queue
  const hold = useHeldToast(first, onDismiss)
  const tt = translators(locale)[0]
  const toast = "codex-toast"
  const label = "achievement-toast-label"
  return (
    <div
      className={toast + " achievement-toast"}
      onMouseEnter={hold(first)}
      onMouseLeave={hold()}
      onFocus={hold(first)}
      onBlur={hold()}
    >
      <span className={toast + "-label"} id={label} role={STATUS}>
        {achievementToastLabel(queue, definitions?.achievements, locale)}
      </span>
      {first && (
        <div className={toast + "-actions"}>
          {onOpenAchievements && (
            <button className={toast + "-open"} onClick={onOpenAchievements}
              aria-describedby={label}>
              {tt("title.achievements")}
            </button>
          )}
          <button
            className={toast + "-dismiss"}
            onClick={() => onDismiss(true)}
            aria-label={tt("codexToast.dismissAria")}
            aria-describedby={label}
          >
            {tt("codexToast.dismiss")}
          </button>
        </div>
      )}
    </div>
  )
}
