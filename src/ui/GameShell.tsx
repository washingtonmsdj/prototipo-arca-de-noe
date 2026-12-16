// Casca de jogo da arca: tela inicial, HUD, pausa e configurações.
// Apresentação pura — quem guarda estado e fala com a cena é a ArcaPage.
import { useEffect, useRef, useState } from "react"
import { HISTORIA, PADRAO, type Difficulty } from "../game"
import {
  MAX_SAVE_SLOTS,
  MAX_SLOT_NAME_LENGTH,
  defaultSlotName,
  sanitizeSlotName,
  slotIdAt,
  slotIndexOf,
  type GameSave,
  type GameSettings,
  type Quality,
  type SaveSlots,
} from "./gameState"
import { loadingLabel, type LoadingState } from "./loading"
import {
  LOCALES,
  LOCALE_LABELS,
  formatNumber, formatSavedAt, suffixKeys,
  t,
  translator, translators,
  type Locale,
  type ShellStringKey,
} from "./i18n"
import { InputRemapPanel } from "./InputRemapPanel"
import { AUDIO_BUSES, BUS_MASTER, CHUVA_CASCO, type AudioBusId } from "./audioSettings"
import { SoundCaptions } from "./SoundCaptions"
import { MenuItem, PanelShell, CardNote, CardSpan, MenuNote, Feedback, SettingsSubtitle, SettingsCheck, SettingsRange, MENU_ITEM, MENU, PANEL_SETTINGS, PANEL_CODEX, PANEL_ORDERS, PANEL_JOURNAL, PANEL_STOCK, PANEL_WORK, PANEL_PLAN, PANEL_VOYAGE, PANEL_ACHIEVEMENTS, PANEL_CREDITS, GROUP, STATUS, EYEBROW, cls, useNull, useFlag } from "./PanelShell"
import { ObjectiveBanner } from "./OrdersPanel"
import { roundPercent } from "./record"
import { keys, isSet, map, find, some } from "../game/rows"

export type GameScreen = "title" | "playing" | "paused"
/** Telas da casca (enxugar JS): literal uma vez só. */
export const SCREEN_TITLE = "title" as const
export const SCREEN_PLAYING = "playing" as const
export const SCREEN_PAUSED = "paused" as const

/**
 * Objetivo padrão fora do modo construção: explorar a arca finalizada.
 * Textos da UI distinguem o que Gênesis afirma (com referência)
 * do que é interpretação/planejamento do jogo — ver docs/BASE-BIBLICA.md.
 */
export function currentObjective(locale?: Locale): string {
  return t(locale, "objective.current")
}

/**
 * Objetivo exibido segue a cena vigente: fora do modo construção
 * a arca está finalizada e a obra não anda, então o objetivo da
 * partida ("Preparar o canteiro…") não pode aparecer como se a
 * construção estivesse em curso.
 */
export function objectiveForMode(
  constructionMode: boolean,
  objective: string,
  locale?: Locale,
): string {
  return constructionMode ? objective : currentObjective(locale)
}

/** Eyebrow + logo do loading/título (DOM idêntico, uma vez só). */
const EyebrowLogo = ({ eyebrow }: { eyebrow: string }) => (
  <>
    <p className={EYEBROW}>{eyebrow}</p>
    <h1 className="game-logo">Arca de Noé</h1>
  </>
)

/**
 * Tela de carregamento sobre a cena: progresso real de itens do
 * DefaultLoadingManager (ver loading.ts — itens, não bytes).
 */
export function LoadingScreen({
  loading,
  locale,
}: {
  loading: LoadingState
  locale?: Locale
}) {
  // Percentual/rótulo uma vez só (enxugar JS): barra e texto leem o mesmo.
  const { percent, errorUrl } = loading
  const label = loadingLabel(loading, locale)
  const tt = translator(locale, "loading")
  return (
    <section className="game-loading" aria-label={tt("aria")}>
      <EyebrowLogo eyebrow={tt("eyebrow")} />
      {/* Progresso quem expõe é a barra (valuenow; min/max são os
          defaults 0/100): status no rótulo anunciava cada item
          carregado ("3 de 10 · 30%", "4 de 10 · 40%"...). */}
      <div
        className="game-loading-bar"
        role="progressbar"
        aria-valuenow={percent}
        aria-label={label}
      >
        <div className="game-loading-fill" style={{ width: percent + "%" }} />
      </div>
      {/* Erro anuncia pelo alerta montado vazio (como os
          feedbacks): sem o status do rótulo, a falha era silenciosa
          p/ leitor de tela — só o retry focado era dito. Com erro,
          o alerta é a linha do rótulo (sem duplicar o texto). */}
      <Feedback>{errorUrl && label}</Feedback>
      {!errorUrl && (
        <p className="game-loading-label">
          {label} · {percent}%
        </p>
      )}
      {errorUrl && (
        <MenuItem autoFocus onClick={() => location.reload()}>{tt("retry")}</MenuItem>
      )}
    </section>
  )
}

/**
 * Itens opcionais de menu (título e pausa) em tabela: handler ausente
 * não renderiza, nota ausente não vira span — DOM idêntico ao repetido.
 */
function optionalMenuItems(
  locale: Locale | undefined,
  prefix: "title" | "pause",
  handlers: readonly ((() => void) | undefined)[],
  names: readonly string[],
  returnedPanel: string | null | undefined,
  // Nota a partir deste índice (enxugar JS): itens com nota são
  // contíguos no título e na pausa, sem flag por item.
  noteFrom: number,
) {
  return map(names, (name, index) => {
    const onClick = handlers[index]
    return onClick && (
      <MenuItem
        key={name}
        autoFocus={returnedPanel === name}
        onClick={onClick}
        note={index >= noteFrom &&
          t(locale, prefix + "." + name + "Note" as ShellStringKey)}
      >
        {t(locale, prefix + "." + name as ShellStringKey)}
      </MenuItem>
    )
  })
}

/**
 * Retorno ainda presente no menu: painel que fecha sozinho por
 * dado acabado (entrar na arca pelo estoque) devolvia o foco a
 * item que já sumiu — e o primário não focava por haver retorno:
 * foco nenhum. O primário só cede se o item do retorno existe.
 */
const returnedPresentOf = (
  handlers: readonly ((() => void) | undefined)[],
  names: readonly string[],
  returnedPanel?: string | null,
) => some(names, (name, index) => !!handlers[index] && name === returnedPanel)

export function TitleScreen({
  locale,
  gamepadHint,
  save,
  slots,
  onSelectSlot,
  onRenameSlot,
  onContinue,
  confirmingNew,
  onConfirmingNewChange,
  difficulty,
  onDifficultyChange,
  onNewGame,
  onSettings,
  onCodex,
  onJournal,
  onAchievements,
  onCredits,
  returnedPanel,
  notice,
}: {
  locale?: Locale
  /** Painel fechado por último: o item que abriu recebe o foco. */
  returnedPanel?: string | null
  /** Aviso da página (gravação do save recusada), já localizado. */
  notice?: string | false
  /** Rodapé de gamepad já pelos bindings efetivos de menu. */
  gamepadHint: string
  /** Save do slot ativo (null = slot vazio). */
  save: GameSave | null
  slots: SaveSlots
  onSelectSlot: (slotId: string) => void
  onRenameSlot: (slotId: string, name: string) => void
  onContinue: () => void
  // Confirmar novo jogo é nível dentro do título e o estado mora na
  // página: Esc/B (goBack) cancela a confirmação, como o Voltar dela.
  confirmingNew: boolean
  onConfirmingNewChange: (confirming: boolean) => void
  // Dificuldade mora na página, junto da confirmação: abrir painel
  // do título desmonta esta tela e a escolha não pode resetar.
  difficulty: Difficulty
  onDifficultyChange: (difficulty: Difficulty) => void
  onNewGame: (difficulty: Difficulty) => void
  onSettings: () => void
  onCodex?: () => void
  onJournal?: () => void
  onAchievements?: () => void
  onCredits?: () => void
}) {
  // Modo do novo jogo (NARRATIVA §5.10): história é o padrão aprovado;
  // padrão só entra se o jogador escolher — antes não havia escolha e
  // todo novo jogo nascia em história sem declarar.
  const [nameDraft, setNameDraft] = useNull<string>()
  // Recibo da renomeação: sair do campo salvava em silêncio e
  // nome vazio/aparado vira o padrão sem dizer o que ficou
  // salvo — região só p/ leitor montada vazia recebe o nome
  // efetivo e anuncia; digitar limpa p/ anunciar de novo.
  const [renamed, setRenamed] = useNull<string>()
  // Confirmação aberta arma o retorno: ao cancelar (Voltar ou
  // Esc/B) o botão Novo jogo remonta e recebe o foco de volta —
  // sem isto caía no corpo, como ao abrir a confirmação. Sem
  // save nasce armado (foco inicial no Novo jogo); trocar de
  // slot desarma, senão cancelar a confirmação pelo slot
  // remontava o Novo jogo roubando o foco do slot clicado.
  const [returned, setReturned] = useState(!save)
  if (confirmingNew && !returned) setReturned(true)
  const [, tp, td] = translators(locale, "title", "difficulty")
  const handlers = [onSettings, onCodex, onJournal, onAchievements, onCredits]
  const names = [PANEL_SETTINGS, PANEL_CODEX, PANEL_JOURNAL, PANEL_ACHIEVEMENTS, PANEL_CREDITS]
  const returnedPresent =
    !confirmingNew && returnedPresentOf(handlers, names, returnedPanel)
  // Id do aviso uma vez só (enxugar JS): live region e descrição.
  const warningId = "new-game-warning"
  return (
    <section className="game-title" aria-label={tp("aria")}>
      <EyebrowLogo eyebrow={tp("eyebrow")} />
      <p className="game-tagline">{tp("tagline")}</p>
      <div className="game-slots" role={GROUP} aria-label={tp("slotsAria")}>
        {Array.from({ length: MAX_SAVE_SLOTS }, (_, index) => {
          const slotId = slotIdAt(index)
          const slot = find(slots.slots, candidate => candidate.slotId === slotId)
          const active = slots.activeSlotId === slotId
          const noteId = "slot-" + slotId
          return (
            <button
              key={slotId}
              className={cls("game-slot", active)}
              aria-pressed={active}
              // Nota (vazio/salvo em) é descrição, não nome, como
              // no MenuItem: dentro do botão virava parte do nome
              // acessível do slot.
              aria-describedby={noteId}
              onClick={() => {
                setReturned(false)
                onConfirmingNewChange(false)
                setNameDraft(null)
                setRenamed(null)
                onSelectSlot(slotId)
              }}
            >
              <span>{slot?.name ?? defaultSlotName(index)}</span>
              <MenuNote id={noteId} hidden>
                {slot ? formatSavedAt(locale,  slot.savedAt) : tp("slotEmpty")}
              </MenuNote>
            </button>
          )
        })}
      </div>
      {save && (
        <label className="game-slot-rename">
          {tp("slotName")}
          <input
            type="text"
            maxLength={MAX_SLOT_NAME_LENGTH}
            value={nameDraft ?? save.name}
            onChange={event => {
              setNameDraft(event.target.value)
              setRenamed(null)
            }}
            onBlur={event => {
              if (isSet(nameDraft)) {
                onRenameSlot(save.slotId, event.currentTarget.value)
                setRenamed(sanitizeSlotName(event.currentTarget.value, slotIndexOf(save.slotId)))
              }
              setNameDraft(null)
            }}
            onKeyDown={event => {
              // Esc cancela a edição: restaura o nome salvo (o blur
              // lê o valor restaurado e nada muda) e não sobe p/ o
              // voltar da página, que cancelaria o nível de trás.
              if (event.key === "Escape") {
                event.stopPropagation()
                event.currentTarget.value = save.name
              }
              if (event.key === "Enter" || event.key === "Escape")
                event.currentTarget.blur()
            }}
          />
        </label>
      )}
      {save && (
        <Feedback className="hud-sr-status" role={STATUS}>
          {renamed && t(locale, "slotReceipt.saved", { name: renamed })}
        </Feedback>
      )}
      {/* Gravação recusada avisa aqui, junto dos slots: montado
          vazio p/ anunciar ao chegar (voltar ao título gravando
          é quando a falha aparece); some quando gravar volta. */}
      <Feedback>{notice}</Feedback>
      <nav className={MENU} aria-label={tp("menuAria")}>
        {/* Foco nasce na ação primária, como pausa/fim/loading: sem
            ele o primeiro focável do d-pad/Tab era o slot 1 e
            baixo+A trocava de slot em vez de continuar. Na
            confirmação quem foca é o Voltar dela. */}
        <MenuItem
          disabled={!save}
          autoFocus={!!save && !confirmingNew && !returnedPresent}
          onClick={onContinue}
          note={save && tp("savedAt", { date: formatSavedAt(locale,  save.savedAt) })}
        >
          {tp("continue")}
        </MenuItem>
        {/* Aviso montado vazio: nascer preenchido no ramo da
            confirmação não anuncia p/ leitor de tela (foco vai ao
            Voltar); o texto que chega anuncia, vazia sai do fluxo.
            Com id, o aviso também é a descrição do Confirmar:
            focar nele diz o que a confirmação apaga. */}
        <Feedback id={warningId}>
          {confirmingNew && save && tp("newGameWarning", { name: save.name })}
        </Feedback>
        {confirmingNew ? (
          <>
            {/* Grupo nomeado como slots/categorias: tabular direto
                a História/Padrão diz o que a escolha decide; a
                classe do menu mantém o mesmo layout em grade. */}
            <div className={MENU} role={GROUP} aria-label={td("label")}>
              <MenuNote>{td("label")}</MenuNote>
              {map([HISTORIA, PADRAO] as const, mode => (
                <MenuItem
                  key={mode}
                  pressed={difficulty === mode}
                  note={td((mode + "Note") as `${typeof mode}Note`)}
                  onClick={() => onDifficultyChange(mode)}
                >
                  {td(mode)}
                </MenuItem>
              ))}
            </div>
            <MenuItem aria-describedby={warningId} onClick={() => onNewGame(difficulty)}>
              {tp("confirmNewGame")}
            </MenuItem>
            {/* Foco nasce no Voltar (padrão seguro, como Esc/B e a
                escolha de versão): abrir a confirmação desmonta o
                botão focado e o foco caía no corpo. */}
            <MenuItem autoFocus onClick={() => onConfirmingNewChange(false)}>{tp("back")}</MenuItem>
          </>
        ) : (
          <MenuItem autoFocus={returned && !returnedPresent} onClick={() => onConfirmingNewChange(true)}>
            {tp("newGame")}
          </MenuItem>
        )}
        {optionalMenuItems(locale, "title", handlers, names,
          confirmingNew ? null : returnedPanel, 1)}
        <a className={MENU_ITEM + " game-menu-link"} href="/">
          {tp("lab")}
        </a>
      </nav>
      <p className="game-title-foot">
        {currentObjective(locale)} {gamepadHint}
      </p>
    </section>
  )
}

/** Painel da decisão de cada selo do tick (enxugar JS). */
export type HudNoticePanel =
  | typeof PANEL_ORDERS | typeof PANEL_WORK
  | typeof PANEL_VOYAGE | typeof PANEL_STOCK

export function Hud({
  locale,
  nearDoor,
  doorOpen,
  birds,
  objective,
  objectiveDetail,
  cartStuck,
  helpOffer,
  deadlineSoon,
  foodCritical,
  careUrgent,
  familyExhausted,
  compostLate,
  carnivoreLow,
  passageReady,
  passagePanel = PANEL_VOYAGE,
  returnedNotice,
  onNoticeReturn,
  onNotice,
  interactLabel = "E",
  controlsHint,
  pauseAria,
  onToggleDoor,
  onToggleBirds,
  onPause,
}: {
  locale?: Locale
  nearDoor: boolean
  doorOpen: boolean
  birds: boolean
  /** Objetivo real do estado da partida; ausente usa o padrão. */
  objective?: string
  objectiveDetail?: string | false
  /** Carro de bois atolado no tick: aviso no HUD até desatolar. */
  cartStuck?: boolean
  /** Oferta de ajuda esperando resposta: aviso no HUD. */
  helpOffer?: boolean
  /** Última hora do prazo da obra: aviso no HUD. */
  deadlineSoon?: boolean
  /** Provisão crítica/vazia na viagem: aviso no HUD. */
  foodCritical?: boolean
  /** Cuidado urgente (doença/quarentena) na viagem: aviso no HUD. */
  careUrgent?: boolean
  /** Família exausta na viagem: aviso no HUD. */
  familyExhausted?: boolean
  /** Compostagem atrasada na viagem: aviso no HUD. */
  compostLate?: boolean
  /** Ração dos carnívoros baixa na viagem: aviso no HUD. */
  carnivoreLow?: boolean
  /** Próxima passagem do arco cabível: aviso no HUD. */
  passageReady?: boolean
  /** Painel da passagem pronta: entrada no estoque, resto na viagem. */
  passagePanel?: HudNoticePanel
  /** Selo que abriu o painel fechado por último: foco de volta. */
  returnedNotice?: string | null
  /** Retorno consumido (foco já na pausa): limpa p/ repetir. */
  onNoticeReturn?: () => void
  /** Selo clicável abre o painel da decisão; ausente, só leitura. */
  onNotice?: (panel: HudNoticePanel, key: string) => void
  /** Tecla/botão efetivo de interagir (remapeável no desktop). */
  interactLabel?: string
  /** Linha de controles/aria da pausa já pelos bindings efetivos. */
  controlsHint: string
  pauseAria: string
  /** Ausente quando a fase não oferece a ação (porta selada/sem porta). */
  onToggleDoor?: (() => void) | false
  /** Ausente quando o atalho aos aviários não existe na fase vigente. */
  onToggleBirds?: (() => void) | false
  onPause: () => void
}) {
  // Só chaves hud.* aqui: prefixo no tradutor (enxugar JS).
  const tt = translator(locale, "hud")
  // Prompt da porta uma vez só: botão visível e anúncio.
  const doorPrompt = tt(doorOpen ? "closeDoor" : "openDoor")
  // Rótulo do atalho uma vez só: botão visível e anúncio.
  const birdsLabel = tt(birds ? "backToEntrance" : "goToAviaries")
  // Classe só p/ leitor uma vez só: status da porta e do atalho.
  const srStatus = "hud-sr-status"
  // Aviso do tick uma vez só (carro atolado/oferta de ajuda):
  // região sempre montada (só p/ leitor vazia) recebe o selo
  // visível e anuncia a chegada; resolvido, volta a vazia.
  const tickNotice = (on: boolean | undefined, key: string, panel: HudNoticePanel) => {
    const text = on && t(locale, key as ShellStringKey)
    // Selo clicável: botão dentro da mesma live region — anuncia
    // a chegada e abre o painel da decisão, sem pausar e caçar
    // o painel no menu. Sem onNotice, selo de leitura como antes.
    return on && onNotice ? (
      <span key={key} role={STATUS}>
        <button className="game-hud-notice" autoFocus={returnedNotice === key}
          onClick={() => onNotice(panel, key)}>
          {text}
        </button>
      </span>
    ) : (
      <span key={key} className={on ? "game-hud-notice" : srStatus} role={STATUS}>
        {text}
      </span>
    )
  }
  // Selos do tick numa lista só: render e retorno de foco leem
  // a mesma régua — selo que abriu o painel e ainda espera
  // recebe o foco; resolvido, o foco cai na pausa (abaixo).
  const notices: [boolean | undefined, string, HudNoticePanel][] = [
    [cartStuck, "cartStuck.notice", PANEL_ORDERS],
    [helpOffer, "helpNotice.notice", PANEL_ORDERS],
    [deadlineSoon, "deadlineNotice.notice", PANEL_WORK],
    [foodCritical, "foodNotice.notice", PANEL_VOYAGE],
    [careUrgent, "careNotice.notice", PANEL_VOYAGE],
    [familyExhausted, "restNotice.notice", PANEL_VOYAGE],
    [compostLate, "compostNotice.notice", PANEL_VOYAGE],
    [carnivoreLow, "carnivoreNotice.notice", PANEL_VOYAGE],
    [passageReady, "passageNotice.notice", passagePanel],
  ]
  const returnedOn = some(notices,
    ([on, key]) => on && key === returnedNotice)
  // Dispensar o último toast/aviso de controle arma o retorno
  // com o HUD já montado: autoFocus não dispara e o foco do
  // botão desmontado caía no corpo. O efeito foca a pausa e
  // consome o retorno (dispensar de novo repete); selo vigente
  // (returnedOn) quem foca é o autoFocus dele, sem consumir.
  const pauseRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (returnedNotice && !returnedOn) {
      pauseRef.current?.focus()
      onNoticeReturn?.()
    }
  }, [returnedNotice, returnedOn, onNoticeReturn])
  // Botão focado que desmonta (porta ao andar p/ longe, selo que
  // resolve, chip dos aviários fora da fase): o foco caía no
  // corpo e teclado/leitor de tela perdia o lugar, como a ação
  // que some no painel. Guarda o último focado do HUD e resgata
  // p/ a pausa só se ele sumiu — clique na cena (foco no corpo,
  // botão ainda montado) não rouba o foco de volta.
  const hudLastFocusRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const last = hudLastFocusRef.current
    if (document.activeElement === document.body && last && !last.isConnected)
      pauseRef.current?.focus()
  })
  return (
    <div className="game-hud"
      onFocus={event =>
        hudLastFocusRef.current = event.target as HTMLElement}>
      <ObjectiveBanner
        objective={objective ?? currentObjective(locale)}
        detail={objectiveDetail}
        locale={locale}
        plain
      />
      <button ref={pauseRef} className="game-hud-pause" onClick={onPause} aria-label={pauseAria}
        autoFocus={!!returnedNotice && !returnedOn}>
        ❚❚
      </button>
      {/* Prompt anuncia ao chegar perto: o botão que nasce não
          anuncia, e quem usa leitor de tela não ouvia a ação
          aparecer nem a porta abrir/fechar. Região só p/ leitor,
          sempre montada vazia, recebe o texto do botão. */}
      <span className={srStatus} role={STATUS}>
        {nearDoor && onToggleDoor && `${interactLabel} ${doorPrompt}`}
      </span>
      {nearDoor && onToggleDoor && (
        <button className="game-hud-interact" onClick={onToggleDoor}>
          <kbd>{interactLabel}</kbd> {doorPrompt}
        </button>
      )}
      <div className="game-hud-bottom">
        <span className="game-hud-controls">
          {controlsHint}
        </span>
        {/* Avisos do tick (carro, ajuda, prazo, provisão,
            cuidado, família, compostagem, carnívoros, passagem):
            nascem no tick e a cena não os mostra — sem o selo,
            só o painel aberto por acaso dizia. */}
        {map(notices, ([on, key, panel]) => tickNotice(on, key, panel))}
        {/* Atalho anuncia a troca: teleportar só mudava o texto
            do botão focado, e nome que muda no foco não é
            anunciado — região só p/ leitor, sempre montada,
            recebe o rótulo novo (a volta disponível diz onde
            chegou), como o prompt da porta. */}
        <span className={srStatus} role={STATUS}>
          {onToggleBirds && birdsLabel}
        </span>
        {onToggleBirds && (
          <button className="game-hud-chip" onClick={onToggleBirds}>
            {birdsLabel}
          </button>
        )}
      </div>
    </div>
  )
}

export function PauseMenu({
  locale,
  save,
  notice,
  onResume,
  onSettings,
  onSaveAndTitle,
  onCodex,
  onOrders,
  onJournal,
  onVoyagePreview,
  onStock,
  onWork,
  onPlan,
  onAchievements,
  onCredits,
  returnedPanel,
}: {
  locale?: Locale
  /** Painel fechado por último: o item que abriu recebe o foco. */
  returnedPanel?: string | null
  save: GameSave | null
  /** Motivo da pausa automática (foco/controle), quando houver. */
  notice?: string | null
  onResume: () => void
  onSettings: () => void
  onSaveAndTitle: () => void
  onCodex?: () => void
  onOrders?: () => void
  onJournal?: () => void
  onVoyagePreview?: () => void
  onStock?: () => void
  onWork?: () => void
  onPlan?: () => void
  onAchievements?: () => void
  onCredits?: () => void
}) {
  // Só chaves pause.* aqui: prefixo no tradutor (enxugar JS).
  const tt = translator(locale, "pause")
  const handlers = [
    onSettings, onOrders, onCodex, onJournal, onAchievements,
    onStock, onWork, onPlan, onVoyagePreview, onCredits,
  ]
  const names = [
    PANEL_SETTINGS, PANEL_ORDERS, PANEL_CODEX, PANEL_JOURNAL,
    PANEL_ACHIEVEMENTS, PANEL_STOCK, PANEL_WORK, PANEL_PLAN,
    PANEL_VOYAGE, PANEL_CREDITS,
  ]
  const returnedPresent = returnedPresentOf(handlers, names, returnedPanel)
  // Id da nota do slot uma vez só (enxugar JS): nota e descrição.
  const slotNoteId = "pause-slot"
  return (
    <PanelShell prefix="pause" cardClass="" locale={locale}>
        <Feedback className="pause-notice">{notice}</Feedback>
        <nav className={MENU} aria-label={tt("menuAria")}>
          <MenuItem onClick={onResume} autoFocus={!returnedPresent}>{tt("resume")}</MenuItem>
          {optionalMenuItems(locale, "pause", handlers, names, returnedPanel, 4)}
          {/* Nota do slot é a descrição do salvar: focar dizia o
              verbo sem onde salva nem o último save. */}
          <MenuItem onClick={onSaveAndTitle}
            aria-describedby={save ? slotNoteId : undefined}>
            {tt("saveAndTitle")}
          </MenuItem>
        </nav>
        {save && (
          <CardNote id={slotNoteId}>
            {tt("slotNote", {
              name: save.name,
              date: formatSavedAt(locale, save.savedAt),
            })}
          </CardNote>
        )}
    </PanelShell>
  )
}

// Sufixos da qualidade uma vez só (enxugar JS): tp soma o prefixo.
const QUALITY_KEYS = suffixKeys<Quality>(
  "quality", "baixa:Low,media:Medium,alta:High",
) as unknown as Record<Quality, "qualityLow" | "qualityMedium" | "qualityHigh">

export function SettingsPanel({
  settings,
  onChange,
  onClose,
  remapOpen,
  onRemapOpenChange,
  notice,
}: {
  settings: GameSettings
  onChange: (settings: GameSettings) => void
  onClose: () => void
  /** Gravação local recusada: avisa onde o ajuste é feito. */
  notice?: string | false
  // Remapeamento é um nível dentro das configurações e o estado mora
  // na página: Esc/B (goBack) precisa enxergá-lo p/ voltar um nível
  // em vez de fechar as configurações inteiras.
  remapOpen: boolean
  onRemapOpenChange: (open: boolean) => void
}) {
  const [captionPreview, setCaptionPreview] = useFlag()
  // Remapeamento aberto arma o retorno: ao fechar, o botão
  // Controles remonta e recebe o foco de volta — sem isto o
  // foco caía no Voltar das configurações (autoFocus da casca)
  // e um A a mais fechava as configurações.
  const [returned, setReturned] = useFlag()
  if (remapOpen && !returned) setReturned(true)
  const locale = settings.language
  const [tt, tp] = translators(locale, PANEL_SETTINGS)
  // Campo das configurações num lugar só (DOM idêntico, enxugar JS):
  // checkbox/range/select e o bus geral passam pelo mesmo patch.
  const patch = (key: keyof GameSettings, value: boolean | number | string) =>
    onChange({ ...settings, [key]: value })
  // Handler de campo uma vez só (enxugar JS): check/range/sensibilidade.
  const patcher = <K extends keyof GameSettings>(key: K) =>
    (value: GameSettings[K]) => patch(key, value as boolean | number | string)
  const busValue = (bus: AudioBusId) =>
    bus === BUS_MASTER ? settings.volume : settings.audioVolumes[bus]
  const changeBus = (bus: AudioBusId, value: number) =>
    bus === BUS_MASTER
      ? patch("volume", value)
      : onChange({
          ...settings,
          audioVolumes: { ...settings.audioVolumes, [bus]: value },
        })
  // Rótulo settings.<nome> é o próprio tp (enxugar JS).
  const settingLabel = tp as (name: string) => string
  // Nota das configurações uma vez só (enxugar JS): o id é a
  // própria chave — controle com nota aponta p/ ela via
  // aria-describedby (descrição, fora do nome acessível).
  const noteSpan = (name: string) =>
    <CardSpan id={name}>{settingLabel(name)}</CardSpan>
  const previewNote = "captionPreviewNote"
  const check = (
    key: "soundCaptions" | "captionBackground" | "highContrast" |
      "reduceMotion" | "constructionMode",
    note?: boolean,
  ) => (
    <>
      <SettingsCheck checked={settings[key]} onChange={patcher(key)}
        aria-describedby={note ? key + "Note" : undefined}>
        {settingLabel(key)}
      </SettingsCheck>
      {note && noteSpan(key + "Note")}
    </>
  )
  // Range das configurações uma vez só (DOM idêntico, enxugar JS):
  // percentual, sensibilidade e buses só mudam rótulo/faixa/valor.
  const range = (
    label: string, min: number, max: number, value: number,
    onChange: (value: number) => void, note?: string, key?: string,
  ) => (
    <SettingsRange
      key={key}
      label={label}
      min={min}
      max={max}
      step={0.05}
      value={value}
      onChange={onChange}
      aria-describedby={note}
    >
      {note && noteSpan(note)}
    </SettingsRange>
  )
  const percentRange = (key: "captionScale" | "fontScale") => {
    const value = settings[key]
    return range(tp(key, { value: roundPercent(value) }), 0.85, 1.3,
      value, patcher(key))
  }
  // Selects de idioma/qualidade: DOM idêntico, uma vez só; o
  // rótulo é a própria chave do campo (patch direto).
  const select = (
    label: "language" | "quality",
    value: string,
    options: Array<readonly [string, string]>,
    note?: string,
  ) => (
    // Nota fora do label: dentro, ela entrava no nome acessível
    // do select e era relida inteira a cada foco.
    <>
      <label>
        {settingLabel(label)}
        <select value={value} aria-describedby={note}
          onChange={event => patch(label, event.target.value)}>
          {map(options, ([option, text]) => (
            <option key={option} value={option}>{text}</option>
          ))}
        </select>
      </label>
      {note && noteSpan(note)}
    </>
  )
  const subtitle = (name: string) => (
    <SettingsSubtitle>{settingLabel(name)}</SettingsSubtitle>
  )
  if (remapOpen) return <InputRemapPanel locale={locale} onClose={() => onRemapOpenChange(false)} />
  return (
    <PanelShell prefix={PANEL_SETTINGS} cardClass="" locale={locale} onClose={onClose} backAutoFocus={!returned}>
        <Feedback>{notice}</Feedback>
        {/* Grupo inicial também é seção: sem título, idioma/
            qualidade/sensibilidade sumiam da navegação por
            headings e controles morava sob Desenvolvimento. */}
        <SettingsSubtitle>{tt("sectionTitle.general")}</SettingsSubtitle>
        {select(
          "language",
          locale,
          map(LOCALES, candidate => [candidate, LOCALE_LABELS[candidate]] as const),
          "languagePartial",
        )}
        {select(
          "quality",
          settings.quality,
          map(keys(QUALITY_KEYS) as Quality[], quality =>
            [quality, tp(QUALITY_KEYS[quality])] as const,
          ),
        )}
        {range(
          tp("sensitivity", { value: formatNumber(locale, settings.sensitivity, 2, 2) }),
          0.2, 2, settings.sensitivity,
          patcher("sensitivity"), "sensitivityNote",
        )}
        <MenuItem autoFocus={returned} onClick={() => onRemapOpenChange(true)}>{tp("controls")}</MenuItem>
        {subtitle("audio")}
        {noteSpan("audioNote")}
        {map(AUDIO_BUSES, ({ id, labelKey }) => {
          const value = busValue(id)
          return range(
            tp("audioBusVolume", {
              label: tt(labelKey),
              value: roundPercent(value),
            }),
            0, 1, value,
            next => changeBus(id, next), undefined, id,
          )
        })}
        {check("soundCaptions", true)}
        {percentRange("captionScale")}
        {check("captionBackground")}
        {/* Id da nota uma vez só (enxugar JS): nota e descrição. */}
        <MenuItem onClick={() => setCaptionPreview(value => !value)} pressed={captionPreview}
          aria-describedby={captionPreview ? previewNote : undefined}>
          {tp("captionPreview")}
        </MenuItem>
        {/* Região sempre montada vazia: nascendo já preenchida ao
            clicar, a legenda de exemplo não era anunciada (como
            nos feedbacks/toast) — apertar a prévia dizia só o
            pressed. Fechada, a caixa sai do fluxo via :has no
            CSS; a nota aberta é a descrição do botão. */}
        <div className="caption-preview">
          <SoundCaptions
            captions={captionPreview
              ? [{ eventId: CHUVA_CASCO, shownAt: 0, expiresAt: Infinity }]
              : []}
            locale={locale}
            scale={settings.captionScale}
            background={settings.captionBackground}
          />
        </div>
        {captionPreview && noteSpan(previewNote)}
        {subtitle("accessibility")}
        {percentRange("fontScale")}
        {check("highContrast")}
        {check("reduceMotion")}
        {subtitle("development")}
        {check("constructionMode", true)}
    </PanelShell>
  )
}
