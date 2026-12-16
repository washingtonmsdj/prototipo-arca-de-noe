// Painel da obra por etapa/módulo (rodada 14): apresentação do resumo do
// contrato (work-panel.ts). Progresso em módulos concluídos por etapa,
// material faltante da frente atual e ajudantes nomeados por módulo em
// foco — sem porcentagem de fé, sem dias restantes, sem prazo.
import { join, len, map, DOT, replace, upper } from "../game/rows"
import type { WorkSummary } from "./work-panel"
import { t, translators, type Locale, type ShellStringKey, suffixKeys } from "./i18n"
import { helperDisplayName } from "./OrdersPanel"
import { RAISING, WORK, type ModuleVisualState } from "../game"
import { CARD_NOTE, MenuItem, Feedback, PanelShell, PANEL_WORK, STATUS, STOCK_ACTIONS, List } from "./PanelShell"
import type { GameplayUiSnapshot, PlayerWorkActionId } from "./gameplayBridge"
import { roundPercent } from "./record"

// Id da nota de carga uma vez só (enxugar JS).
const PLAYER_WORK_NOTE = "player-work"
const VISUAL_KEYS = suffixKeys<string>("work.visual.", "fantasma:ghost,recebendo_material:receiving,pronto_para_trabalhar:ready,erguendo:raising")

// Chaves derivadas (enxugar JS): etapa vira work.stage<N>; tipo vira
// work.kind.<camelCase>, com as duas exceções declaradas.
const KIND_EXCEPTIONS: Record<string, string> = {
  temporary_support: "support",
  storage_accommodation: "storage",
}
// Título de foco uma vez só (enxugar JS): DOM idêntico.
const focusTitle = (text: string) =>
  <h3 className="work-focus-title">{text}</h3>

// Coletas primeiro (madeira, betume): o desabilitado por carga cheia
// lê os dois primeiros itens por índice (enxugar JS).
const PLAYER_WORK_ACTIONS: Array<[PlayerWorkActionId, ShellStringKey]> = [
  ["madeira", "orders.order.wood"],
  ["betume", "orders.order.bitumen"],
  ["depositar", "playerWork.deposit"],
  ["entregar", "orders.order.transport"],
  [WORK, "orders.order.work"],
]

export function WorkPanel({
  summary,
  locale,
  playerWork,
  onPlayerWork,
  receipt,
  error,
  onClose,
}: {
  summary: WorkSummary
  locale?: Locale
  /** Trabalho do Noé (snapshot da ponte); ausente sem ação jogável. */
  playerWork?: GameplayUiSnapshot["playerWork"]
  onPlayerWork?: (id: PlayerWorkActionId) => void
  /** Recibo localizado do trabalho aplicado; outras ações limpam. */
  receipt?: string | null
  error?: string | null
  onClose: () => void
}) {
  const [tt, tp] = translators(locale, PANEL_WORK)
  const { carrying, capacity, wood, pitch, trees, woodCapacity, deliver, work: canWork } =
    playerWork ?? ({} as NonNullable<typeof playerWork>)
  // Rótulos do painel fecham no locale (enxugar JS): tipo do
  // módulo, nomes dos ajudantes e material faltante, uma vez só.
  const kindLabel = (kind: string) =>
    t(locale, `work.kind.${
      KIND_EXCEPTIONS[kind] ??
      replace(kind, /_([a-z])/g, (_, letter: string) => upper(letter))
    }` as ShellStringKey) ?? kind
  const helperNames = (ids: string[]) =>
    join(map(ids, id => helperDisplayName({ id, name: id }, locale)), ", ")
  // Títulos uma vez só: etapas/foco h3 e nome das listas.
  const stages = tt("listName.workStages")
  const focus = tp("focusTitle")
  const missingLine = (wood: number, pitch: number) =>
    wood || pitch
      ? t(locale, "work.missing", { wood, pitch })
      : t(locale, "work.missingNone")
  return (
    <PanelShell prefix={PANEL_WORK} locale={locale} onClose={onClose}>
        {/* Etapas/foco: texto longo sem focável dentro, botões só
            no fim do cartão — região rolável focável (como
            créditos) p/ teclado/controle alcançarem e rolarem. */}
        <section className="work-scroll" tabIndex={0} aria-label={tt("listName.workScroll")}>
        <p className="work-note">{tp("note")}</p>
        <p className="work-total">
          {tp("total", {
            done: summary.modulesDone,
            total: summary.modulesTotal,
          })}
          {DOT}
          {missingLine(summary.missingWood, summary.missingPitch)}
          {DOT}
          {tp("helpersOnWork", { count: summary.helpersOnWork })}
        </p>
        {focusTitle(stages)}
        <List c="work-stages" label={stages}>
          {map(summary.stages, ({ stage, done, total, available, missingWood, missingPitch, helperIds }) => (
            <li key={stage}>
              <div className="work-stage-head">
                <span>
                  {tp("stage", { stage })}
                  {" — "}
                  {stage > 0 && stage < 7 &&
                    tt( `work.stage${stage}` as ShellStringKey)}
                </span>
                <strong>{tp("stageCount", { done, total })}</strong>
              </div>
              {/* Barra decorativa: a contagem ao lado já é dita. */}
              <div className="work-bar" aria-hidden>
                <span
                  style={{
                    width: `${total && done / total * 100}%`,
                  }}
                />
              </div>
              <p className="work-stage-detail">
                {done === total
                  ? tp("stageDone")
                  : available
                    ? `${tp("available", { count: available })} · ${missingLine(missingWood, missingPitch)}`
                    : tp("stageWaiting")}
                {!!len(helperIds) &&
                  ` · ${tp("helpers", {
                    names: helperNames(helperIds),
                  })}`}
              </p>
            </li>
          ))}
        </List>
        {!!len(summary.focus) && (
          <>
            {focusTitle(focus)}
            <List c="work-focus" label={focus}>
              {map(summary.focus, ({ moduleId, kind, visual, workFraction, missingWood, missingPitch, helperIds }) => (
                <li key={moduleId}>
                  <span>
                    {kindLabel(kind)}{" "}
                    <span className="work-module-id">{moduleId}</span>
                    {DOT}
                    {tt( VISUAL_KEYS[visual] as ShellStringKey) ?? visual}
                    {visual === RAISING &&
                      ` · ${tp("workFraction", {
                        percent: roundPercent(workFraction),
                      })}`}
                  </span>
                  <span className="work-focus-detail">
                    {missingLine(missingWood, missingPitch)}
                    {!!len(helperIds) &&
                      ` · ${helperNames(helperIds)}`}
                  </span>
                </li>
              ))}
            </List>
          </>
        )}
        </section>
        {playerWork && onPlayerWork && (
          <>
            {focusTitle(tt( "playerWork.title"))}
            {/* Nota de carga é a descrição das ações: desabilitado
                por carga/árvore/frente dizia só o rótulo. E é
                status: ação que dá certo só mudava a nota em
                silêncio (a recusa já anunciava pelo alerta abaixo)
                — carga/estoque/árvores novos anunciam, como o
                recibo do estoque. */}
            <Feedback className={CARD_NOTE} role={STATUS} id={PLAYER_WORK_NOTE}>
              {tt( "playerWork.body", {
                carrying,
                capacity,
                wood,
                pitch,
                trees,
              })}
            </Feedback>
            <div className={STOCK_ACTIONS}>
              {map(PLAYER_WORK_ACTIONS, ([id, labelKey], index) => (
                <MenuItem
                  key={id}
                  aria-describedby={PLAYER_WORK_NOTE}
                  disabled={
                    // Coleta só com espaço na carga (e árvore de pé p/
                    // madeira): harvestTree recusa na capacidade da
                    // estação (madeira úmida, 19 nas primeiras chuvas)
                    // e collectPitch na base — botão não promete recusa.
                    (!index &&
                      (carrying >= woodCapacity || !trees)) ||
                    (index === 1 && carrying >= capacity) ||
                    (id === "depositar" && !carrying) ||
                    (id === "entregar" && !deliver) ||
                    (id === WORK && !canWork)
                  }
                  onClick={() => onPlayerWork(id)}
                >
                  {tt( labelKey)}
                </MenuItem>
              ))}
            </div>
            {/* Recibo do trabalho: coletar/depositar/entregar
                anunciam pela nota de carga, mas trabalhar não a
                muda (só o percentual/conclusão do módulo) — sem
                recibo o sucesso era silencioso. Montado vazio,
                como ordens/estoque; outra ação limpa. */}
            <Feedback className="work-receipt" role={STATUS}>{receipt}</Feedback>
            <Feedback>{error}</Feedback>
          </>
        )}
    </PanelShell>
  )
}
