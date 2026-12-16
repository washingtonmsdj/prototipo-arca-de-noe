import { Component, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Canvas } from "@react-three/fiber"
import { DefaultLoadingManager } from "three"
import { ArcaScene } from "./ArcaScene"
import { CodexPanel } from "../ui/CodexPanel"
import { CodexToast } from "../ui/CodexToast"
import { JournalPanel } from "../ui/JournalPanel"
import { OrdersPanel } from "../ui/OrdersPanel"
import { VoyageHud } from "../ui/VoyageHud"
import { EmbarkHud } from "../ui/EmbarkHud"
import { StockPanel } from "../ui/StockPanel"
import { WorkPanel } from "../ui/WorkPanel"
import { ArkPlanPanel } from "../ui/ArkPlanPanel"
import { AchievementsPanel, AchievementToast } from "../ui/AchievementsPanel"
import { CreditsPanel, DefeatScreen, EndingScreen } from "../ui/EndgamePanel"
import { endgameState, shouldShowDefeat, shouldShowEnding } from "../ui/endgame"
import { SaveChoicePanel } from "../ui/SaveChoicePanel"
import {
  enqueueAchievementToasts,
  newlyReachedAchievements,
  parseSteamDefinitions,
  type AchievementDefinition,
  type StatDefinition,
} from "../ui/achievements"
import {
  loadSaveInspections,
  type SaveCandidate,
  type SaveInspection,
} from "../ui/saveChoice"
import {
  dismissCodexToast,
  enqueueCodexToasts,
} from "../ui/codex-toast"
import type { CodexEntry } from "../ui/codex"
import {
  codexAchievementIds,
  loadCodexProfile,
  markCodexRead,
  storeCodexProfile,
  type CodexProfile,
} from "../ui/codex"
import {
  CONSTRUCTION_PERSIST_MS,
  CONSTRUCTION_UI_SYNC_MS,
  applyDoorOpen,
  applyGatherFood,
  applyHelperOrder,
  applyHelpOffer,
  applyInsideRound,
  applyPassage,
  applyPlayerWork,
  applyRation,
  applyTrade,
  applyTransport,
  constructionSyncDue,
  desktopBridge,
  doorLeafOpen,
  ENTER,
  gameplayUiSnapshot,
  hudAffordances,
  loadGameplayState,
  pushAchievementsToDesktop,
  serializeGameplayState,
  unlockCodexByIds,
} from "../ui/gameplayBridge"
import { CODEX_ENTRIES } from "../ui/codexData"
import { cleanupAll, listen, KEYDOWN, roundPercent } from "../ui/record"
import { summarizeWork } from "../ui/work-panel"
import { createGame, HISTORIA, PLAYING, type Difficulty, type GameState } from "../game"
import {
  Hud,
  LoadingScreen,
  objectiveForMode,
  PauseMenu,
  SettingsPanel,
  TitleScreen,
  SCREEN_TITLE,
  SCREEN_PLAYING,
  SCREEN_PAUSED,
  type GameScreen,
} from "../ui/GameShell"
import {
  backPauseKeyboardAction,
  categoryGamepadButtons,
  categoryKeyboardAction,
  gameplayPanelGamepadButtons,
  gameplayPanelKeyboardAction,
  hudControlLabels,
  interactPromptLabel,
  isInputCaptureActive,
  loadInputSettings,
  menuDirectionGamepadButtons,
  menuConfirmKeyboardAction,
  menuDirectionKeyboardAction,
  menuGamepadButtons,
  titleGamepadHint,
} from "../ui/inputSettings"
import { SoundCaptions } from "../ui/SoundCaptions"
import {
  PanelShell,
  PANEL_SETTINGS,
  PANEL_CODEX,
  PANEL_ORDERS,
  PANEL_JOURNAL,
  PANEL_VOYAGE,
  PANEL_STOCK,
  PANEL_WORK,
  PANEL_PLAN,
  PANEL_ACHIEVEMENTS,
  PANEL_CREDITS,
  panelDataGone,
  cls,
  STATUS,
  Feedback,
  ALERT, CAPTION_LINE, useNull, useFlag, useNullRef } from "../ui/PanelShell"
import {
  ambienceSceneForBeat,
  calloutCue,
  calloutDeclaration,
  enqueueCaption,
  essentialCaptionsForBirdTransition,
  essentialCaptionsForStateTransition,
  essentialSoundEvent,
  lyreSourceDeclaration,
  pruneCaptions,
  shouldShowSoundCaptions,
  CALLOUT_TRABALHO,
  CALLOUT_ESFORCO,
  CALLOUT_AVISO,
  CALLOUT_CONFIRMACAO,
  type BirdCaptionState,
  type CalloutCue,
  type EssentialState,
  type CalloutKind,
  type SoundCaption,
} from "../ui/audioSettings"
import { EssentialAudioEngine } from "../ui/audioEngine"
import { t, translator, type Locale, type ShellStringKey } from "../ui/i18n"
import { insideEventLines } from "../ui/insideRounds"
import {
  activeSave,
  loadSaveSlots,
  parseSaveSlots,
  loadSettings,
  newSave,
  qualityDpr,
  renameSlot,
  slotIdAt,
  slotIndexOf,
  upsertSlot,
  storeSave,
  storeSaveSlots,
  storeSettings,
  type GameSave,
  type GameSettings,
  type SaveSlots,
} from "../ui/gameState"
import {
  INITIAL_LOADING,
  attachLoadingTracker,
  type LoadingState,
  type LoadingTracker,
} from "../ui/loading"
import { confirmMenu, cycleCategory, navigateMenu, useGamepadNavigation } from "../ui/useGamepadNavigation"
import {
  INITIAL_CONTROLLER_PRESENCE,
  dismissControllerWarning,
  onControllerConnected,
  onControllerDisconnected,
  shouldPauseOnFocusLoss,
  type ControllerPresence,
  type PauseReason,
} from "../ui/pauseGuard"
import { max, floor, nowMs, stringify, parseJson, setOf, mapOf, isStr, isSet, len, join, reduce, or0, filter, map } from "../game/rows"

class SceneError extends Component<
  { children: ReactNode; locale: Locale },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    // Alerta montado vazio ao lado da cena: nascendo já com o
    // texto ao cair, não era anunciado, como nos feedbacks.
    const { failed } = this.state
    return <>
      <Feedback>{failed && t(this.props.locale, "page.sceneError")}</Feedback>
      {!failed && this.props.children}
    </>
  }
}


export default function ArcaPage() {
  const [settings, setSettings] = useState<GameSettings>(loadSettings)
  const locale = settings.language
  // Campos quentes das configurações uma vez só (enxugar JS).
  const { constructionMode, soundCaptions: captionsMode, quality, volume, audioVolumes } = settings
  // Legenda essencial ligada uma vez só (enxugar JS): som, chamada e
  // render leem a mesma régua.
  const showCaptions = shouldShowSoundCaptions(captionsMode)
  // Tradutor do idioma uma vez só (enxugar JS), como nos painéis.
  const tt = translator(locale)
  const [screen, setScreen] = useState<GameScreen>(SCREEN_TITLE)
  const playing = screen === SCREEN_PLAYING
  // Fora do título (jogando ou pausado): selo/legenda de evento e
  // modo construção valem também na pausa (abaixo).
  const notTitle = screen !== SCREEN_TITLE
  // Rodada 22: um painel por vez (era um boolean por painel) — abrir
  // substitui, fechar volta a null; Esc/B fecha o painel vigente.
  const [panel, setPanel] = useNull<
    | "settings" | "codex" | "orders" | "journal" | "voyage"
    | "stock" | "work" | "plan" | "achievements" | "credits"
  >()
  // Abrir/fechar painel num lugar só (Agente 3): os handlers repetidos
  // de cada menu/painel viram openPanel(nome)/closePanel.
  // Abrir painel do título/pausa desmonta o menu focado: o nome
  // fica guardado p/ fechar devolver o foco ao item que abriu, em
  // vez de remontar no Continuar/Retomar. Entrar no jogo, modo
  // livre e voltar ao título limpam o retorno.
  const [returnedPanel, setReturnedPanel] = useNull<NonNullable<typeof panel>>()
  // Selo do HUD que abriu o painel (chave do aviso; "toast" p/
  // códice/conquista): fechar devolve o foco a ele, ou à pausa
  // se já resolveu — sem isto o foco caía no corpo ao remontar
  // o HUD. Limpa junto do retorno de uso único (abaixo).
  const [returnedNotice, setReturnedNotice] = useNull<string>()
  const openPanel = (name: NonNullable<typeof panel>) => () => {
    setPanel(name); setReturnedPanel(name)
  }
  // Painel de ação da partida (viagem/estoque/obra/ordens): só
  // com dado real e no modo construção — fora dele a cena mostra
  // a arca finalizada sem avançar a partida, e a ação executava
  // no núcleo sem a cena acompanhar (mesma régua do objetivo).
  // Sem dado ou sem o modo, o item some do menu da pausa.
  const panelIf = (available: unknown, name: NonNullable<typeof panel>) =>
    constructionMode && available ? openPanel(name) : undefined
  // Remapeamento (nível dentro das configurações) mora aqui: o
  // voltar efetivo (Esc/B, goBack) fecha esse nível antes do painel,
  // como o botão Voltar dele já fazia; fechar o painel reseta.
  const [remapOpen, setRemapOpen] = useFlag()
  // Verbete que o toast mandou abrir: mora aqui p/ o painel
  // nascer nele; fechar aposenta, senão reabrir pelo menu
  // pré-selecionava o verbete velho.
  const [codexEntryId, setCodexEntryId] = useNull<string>()
  const closePanel = () => { setPanel(null); setRemapOpen(false); setCodexEntryId(null) }
  // Confirmar novo jogo é nível dentro do título (botão Voltar
  // próprio): mora aqui p/ Esc/B cancelar a confirmação em vez de
  // ser no-op no título; entrar no jogo reseta (resumeGame).
  const [confirmingNew, setConfirmingNew] = useFlag()
  // A dificuldade mora junto da confirmação: abrir painel do título
  // desmonta a tela e a escolha local resetava p/ história ao voltar,
  // com a confirmação ainda aberta. Entrar no jogo volta ao padrão.
  const [newGameDifficulty, setNewGameDifficulty] =
    useState<Difficulty>(HISTORIA)
  // Abridores repetidos título/pausa/fim/toast uma vez só
  // (enxugar JS): o objeto espalha nos menus e o códice/créditos
  // leem dele direto, sem variáveis por abridor.
  const menuOpeners = {
    onSettings: openPanel(PANEL_SETTINGS),
    onCodex: openPanel(PANEL_CODEX),
    onJournal: openPanel(PANEL_JOURNAL),
    onAchievements: openPanel(PANEL_ACHIEVEMENTS),
    onCredits: openPanel(PANEL_CREDITS),
  }
  // Guarda de pausa do Deck: motivo da pausa automática (foco/controle)
  // e aviso de controle desconectado, que sobrevive à retomada até
  // reconectar ou o jogador dispensar.
  const [pauseNotice, setPauseNotice] = useNull<PauseReason>()
  // Desfecho das gravações locais (save 1, ajustes 2, códice 4):
  // recusada (cota/privado) avisa no título, na pausa e nas
  // configurações — em silêncio, progresso/ajuste/verbete lido se
  // perdia achando que tinha salvo. Cada uma só aposenta a
  // própria falha: autosave que volta não esconde ajuste que
  // nunca gravou.
  const [writeFailed, setWriteFailed] = useState(0)
  const noteWrite = (kind: number) => (ok: boolean) =>
    setWriteFailed(current => ok ? current & ~kind : current | kind)
  const noteSaveWrite = noteWrite(1)
  // Aviso uma vez só (enxugar JS): título/pausa/configurações.
  const saveWriteNotice = !!writeFailed && tt("saveWrite.failed")
  // Retomar num lugar só: limpa o aviso de pausa automática e joga.
  // Pausar num lugar só (enxugar JS): guarda do Deck, voltar e HUD.
  const pauseGame = () => setScreen(SCREEN_PAUSED)
  const resumeGame = () => {
    setPauseNotice(null); setConfirmingNew(false); setReturnedPanel(null)
    setReturnedNotice(null)
    setNewGameDifficulty(HISTORIA); setScreen(SCREEN_PLAYING)
  }
  // Prompt da porta, dica do HUD e voltar/pausar seguem os bindings
  // efetivos (desktop remapeável); carrega já no título (painel aberto
  // de lá também volta pela tecla remapeada) e recarrega ao trocar de
  // tela ou de painel: remapear nas configurações (do título ou da
  // pausa) vale ao fechar o painel, sem esperar entrar/retomar.
  const [inputView, setInputView] =
    useNull<NonNullable<Awaited<ReturnType<typeof loadInputSettings>>["view"]>>()
  useEffect(() => {
    void loadInputSettings().then(outcome => {
      if (outcome.view) setInputView(outcome.view)
    })
  }, [screen, panel])
  const [controllerPresence, setControllerPresence] =
    useState<ControllerPresence>(INITIAL_CONTROLLER_PRESENCE)
  const controllerPresenceRef = useRef(controllerPresence)
  controllerPresenceRef.current = controllerPresence
  // Dispensar do aviso focado: reconectar desmonta o botão fora
  // do HUD (o resgate dele não alcança) — o efeito abaixo arma
  // o retorno à pausa, como o dispensar manual.
  const warningDismissFocused = useRef(false)
  const screenRef = useRef(screen)
  screenRef.current = screen
  // Fim de arco (rodada 11): dispensa e modo livre são da sessão; o
  // estado selado persiste no slot, então continuar um save concluído
  // oferece o fechamento/modo livre de novo sem campo novo no save.
  const [endDismissed, setEndDismissed] = useFlag()
  const [freeMode, setFreeMode] = useFlag()
  const [steamDefinitions, setSteamDefinitions] = useNull<{
    achievements: AchievementDefinition[]
    stats: StatDefinition[]
  }>()
  // Conflito de save desktop (local × Auto-Cloud): só existe com a
  // ponte do Electron; na web a inspeção volta vazia e nada aparece.
  const [saveInspections, setSaveInspections] = useState<SaveInspection[]>([])
  const [saveChoiceDismissed, setSaveChoiceDismissed] = useFlag()
  const [saveChoiceBusy, setSaveChoiceBusy] = useNull<string>()
  // Confirmar versão é nível dentro da escolha de save: mora aqui
  // p/ Esc/B voltar um nível, sem dispensar o painel inteiro.
  const [saveChoiceConfirming, setSaveChoiceConfirming] =
    useNull<string>()
  // Erro/aviso da escolha guardam a chave, não o texto: a inspeção
  // chega assíncrona e pode nascer atrás das configurações — trocar
  // o idioma ali não pode deixar a escolha no idioma anterior.
  const [saveChoiceError, setSaveChoiceError] =
    useNull<ShellStringKey>()
  const [saveChoiceNotice, setSaveChoiceNotice] =
    useNull<ShellStringKey>()
  const [orderError, setOrderError] = useNull<string>()
  // Recibo do sucesso da ajuda/transporte no painel de ordens:
  // aceitar/recusar faz a seção sumir e adquirir/desatolar só
  // mudava a linha — sem recibo, só a recusa anunciava.
  const [orderReceipt, setOrderReceipt] = useNull<string>()
  // Som essencial procedural (rodada 17) + legendas (rodada 16): o
  // motor só nasce em gesto do jogador; cada evento toca no bus do
  // catálogo e a legenda acompanha se a opção estiver ligada.
  const [soundCaptions, setSoundCaptions] = useState<SoundCaption[]>([])
  // Selo da lira/chamada e cue de gesto do evento vigente: moram aqui
  // p/ a limpeza de feedback da carga externa alcançá-los (abaixo).
  const [lyreSourceKey, setLyreSourceKey] = useNull<ShellStringKey>()
  const [calloutCaptionKey, setCalloutCaptionKey] =
    useNull<ShellStringKey>()
  const [sceneCalloutCue, setSceneCalloutCue] =
    useNull<CalloutCue>()
  // Fila do toast de verbete novo: feedback da partida vigente, mora
  // junto das legendas p/ a carga externa limpá-la (abaixo).
  const [codexToasts, setCodexToasts] = useState<CodexEntry[]>([])
  // Fila do toast de conquista alcançada: mesma régua da de verbete.
  const [achievementToasts, setAchievementToasts] = useState<string[]>([])
  // Timer que apaga o selo (lira/chamada) mora em ref, não no
  // cleanup de efeito: pausar mudava a tela, o cleanup cancelava o
  // timer da lira e, ao retomar no mesmo momento, o selo ficava
  // preso na tela até a próxima lira rara.
  const lyreTimer = useNullRef<number>()
  const calloutTimer = useNullRef<number>()
  const armSeal = (
    timer: { current: number | null },
    set: (key: ShellStringKey | null) => void,
    ms: number,
  ) => {
    // clearTimeout(null) é no-op no navegador (enxugar JS).
    clearTimeout(timer.current as number)
    timer.current = window.setTimeout(() => set(null), ms)
  }
  const audioEngine = useNullRef<EssentialAudioEngine>()
  const engine = () => (audioEngine.current ??= new EssentialAudioEngine())
  useEffect(() => {
    const unlock = () => engine().unlock()
    // Confirmar de UI no clique de botão/link (mouse, Enter nativo
    // e o clique programático do confirmar de menu/gamepad passam
    // pelo mesmo evento, uma vez só): o bus Interface toca o
    // ui-confirmar do catálogo, inclusive título/pausa.
    const confirm = (event: MouseEvent) => {
      if ((event.target as HTMLElement | null)?.closest?.("button,a")) {
        engine().playUiConfirm()
      }
    }
    // Sair da página fecha o motor: sem isto o contexto e os loops
    // de ambiente seguiam tocando na outra rota, sem dono p/ suspender.
    return cleanupAll(
      listen(window, "pointerdown", unlock),
      listen(window, KEYDOWN, unlock),
      listen(window, "click", confirm),
      () => audioEngine.current?.dispose(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    engine().setVolumes(volume, audioVolumes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volume, audioVolumes])
  useEffect(() => {
    if (playing) engine().resume()
    else engine().suspend()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen])
  // Baselines dos cues derivados de transição real (essencial, aves,
  // lira, aviso): primeira leitura e troca de slot/novo jogo só
  // registram, sem disparar som/legenda de um estado que já existia.
  const previousEssential = useNullRef<EssentialState>()
  const previousBirds = useNullRef<BirdCaptionState>()
  const previousLyreMoment = useNullRef<string>()
  const previousAttention = useNullRef<number>()
  // Linha de base das conquistas derivadas: primeira leitura e
  // carga externa só registram — marco já alcançado não é evento.
  const previousAchievements = useNullRef<string[]>()
  // Recibo/recusa da última ronda do ano dentro cumprida pelo HUD.
  const [insideReceipt, setInsideReceipt] = useState<string[]>([])
  const [insideError, setInsideError] = useNull<string>()
  // Recibo/recusa da última reunião de alimento pelo painel de estoque.
  const [stockReceipt, setStockReceipt] = useNull<string>()
  const [stockError, setStockError] = useNull<string>()
  // Recibo/recusa do trabalho do Noé pelo painel da obra.
  const [workReceipt, setWorkReceipt] = useNull<string>()
  const [workError, setWorkError] = useNull<string>()
  // Recibo da passagem na viagem (sair/altar/oferta): sem ele o
  // sucesso só trocava o rótulo do botão focado, em silêncio.
  const [passageReceipt, setPassageReceipt] = useNull<string>()
  // Recibo de transição (entrar na arca, começar/continuar,
  // modo livre): a tela focada desmonta e o HUD remonta já
  // preenchido — status que nasce com texto não anuncia e o
  // foco cai. O recibo mora em região sempre montada na
  // página (também no título, vazia) e anuncia ao chegar.
  const [transitionReceipt, setTransitionReceipt] = useNull<string>()
  // Slots + estado de gameplay do slot ativo (envelope em save.gameplay).
  // Padrão: arca finalizada, sem tick. Com a opção dev de modo construção
  // ligada, `sceneGameplay` entra na cena e cada tick volta para cá:
  // `gameplayRef` guarda sempre o estado mais recente, `gameplay` é a
  // cópia que a UI renderiza (sincronizada em cadência limitada) e o
  // progresso persiste no slot periodicamente e em todo flush.
  const [initialSlots] = useState<SaveSlots>(loadSaveSlots)
  const initialSave = activeSave(initialSlots)
  const [initialGameplay] = useState<GameState>(
    () => loadGameplayState(initialSave?.gameplay ?? null).state,
  )
  // Porta/aviários nascem do save ativo, como o gameplay: sem isto a
  // cena atrás do título abria com a porta fechada de um save aberto.
  // Abertura idem adoção: modo ligado salvo, folha nasce do núcleo.
  const [doorOpen, setDoorOpen] = useState(
    doorLeafOpen(initialGameplay, !!initialSave?.doorOpen, constructionMode),
  )
  const [nearDoor, setNearDoor] = useFlag()
  const [birds, setBirds] = useState(!!initialSave?.birds)
  const [gameplay, setGameplay] = useState<GameState>(initialGameplay)
  const [sceneGameplay, setSceneGameplay] = useState<GameState>(initialGameplay)
  const gameplayRef = useRef<GameState>(initialGameplay)
  // Estado mais recente do tick, leitura num lugar só (enxugar JS).
  const latestGameplay = () => gameplayRef.current
  const lastConstructionUiSync = useNullRef<number>()
  const lastConstructionPersist = useNullRef<number>()
  // Recibo/recusa de painel é texto já localizado da partida vigente:
  // carga externa (slot/novo jogo/continuar) e troca de idioma limpam
  // o feedback, senão a partida nova abre com erro/recibo da anterior.
  // Legenda essencial, selo da lira/chamada e cue de gesto são o
  // mesmo vazamento: evento da partida anterior não aparece na nova.
  const clearFeedback = () => {
    for (const set of [
      setOrderError, setOrderReceipt, setInsideError, setStockReceipt,
      setStockError, setWorkReceipt, setWorkError, setPassageReceipt,
      setTransitionReceipt,
      setLyreSourceKey,
      setCalloutCaptionKey, setSceneCalloutCue,
    ]) set(null)
    setInsideReceipt([])
    setSoundCaptions([])
  }
  /**
   * Estado externo vira o estado de UI e da cena. Carga externa
   * (slot/novo jogo/continuar) reseta as baselines de áudio: o estado
   * carregado já existia, não é evento. Resultado de ação do jogador
   * não reseta — a transição dele é o evento real do cue.
   */
  const adoptGameplay = useCallback((state: GameState, externalLoad = false) => {
    if (externalLoad) {
      for (const ref of [
        previousEssential, previousBirds,
        previousLyreMoment, previousAttention, previousAchievements,
      ]) ref.current = null
      clearFeedback()
      // Toast de verbete da partida anterior não aparece na nova;
      // trocar o idioma não limpa (o toast renderiza no vigente).
      setCodexToasts([])
      setAchievementToasts([])
    }
    setEndDismissed(false)
    setFreeMode(false)
    gameplayRef.current = state
    setGameplay(state)
    setSceneGameplay(state)
    const now = nowMs()
    lastConstructionUiSync.current =
      lastConstructionPersist.current = now
  }, [])
  // Adotar um save é adotar gameplay + porta/aviários dele: trocar de
  // slot ou importar a versão escolhida só com o gameplay deixava a
  // porta do save anterior na cena e no próximo autosave.
  const adoptSave = (save: GameSave | null) => {
    const state = loadGameplayState(save?.gameplay ?? null).state
    adoptGameplay(state, true)
    // Com o modo construção ligado a folha nasce do núcleo: a folha
    // salva explorando a finalizada não vaza p/ a história.
    setDoorOpen(doorLeafOpen(state, !!save?.doorOpen, constructionMode))
    setBirds(!!save?.birds)
    return state
  }
  const snapshot = gameplayUiSnapshot(gameplay, locale, constructionMode)
  // Campos quentes do snapshot uma vez só (enxugar JS).
  const { beat, voyage, inside, passage, objectiveText, objectiveDetail, stock, work, defeat, embark } = snapshot
  // Ronda cumprível uma vez só (enxugar JS): nota, ração e ronda.
  const canPerform = inside?.canPerform
  // Porta/aviários só são oferecidos quando existem na fase vigente
  // (na viagem a porta está selada e o atalho sairia da arca).
  const { door: doorOffered, aviaries: aviariesOffered } = hudAffordances(
    snapshot.objective.phase,
    constructionMode,
    !!gameplay.modules["PORTA"]?.done,
  )
  // Ambiente contínuo (rodada 18): cena sonora segue a cena exibida
  // (modo construção: vale → interior → pouso/altar pelo beat; fora dele,
  // arca finalizada no vale), só jogando; título/pausa silenciam via
  // suspend do motor e cena nula. Crossfade fica no motor.
  useEffect(() => {
    engine().setAmbience(
      playing ? ambienceSceneForBeat(beat, constructionMode) : null,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, beat, constructionMode])
  // Códice: perfil persistido fora do save; desbloqueio pelos IDs que o
  // contrato libera para o estado atual (codexUnlocks), com toast.
  const [codexProfile, setCodexProfile] = useState<CodexProfile>(() =>
    loadCodexProfile(CODEX_ENTRIES),
  )
  // Conquistas/stat do códice nascem do perfil de leitura (fora do
  // núcleo): sem juntar aqui, as 3 nunca alcançavam e a stat do
  // desktop ficava em "—" para sempre.
  const reachedAchievements = [
    ...snapshot.achievements,
    ...codexAchievementIds(codexProfile, CODEX_ENTRIES),
  ]
  const achievementStats = {
    ...snapshot.stats,
    verbetes_codice_lidos: len(codexProfile.readIds),
  }
  const achievementsSent = useRef<Set<string>>(setOf())
  // Pico de estatística já enviado na sessão: trocar de slot não
  // regride a stat gravada na Steam (ponte, gameplayBridge).
  const statsSent = useRef<Map<string, number>>(mapOf())
  const achievementsSignature = useRef("")
  useEffect(() => {
    setCodexProfile(current => {
      const result = unlockCodexByIds(current, CODEX_ENTRIES, snapshot.codexIds)
      if (len(result.newlyUnlocked)) {
        storeCodexProfile(result.profile, undefined, noteWrite(4))
        setCodexToasts(queue => enqueueCodexToasts(queue, result.newlyUnlocked))
      }
      return result.profile
    })
    // Tick sincroniza a UI várias vezes por segundo; a ponte desktop só
    // recebe conquistas/estatísticas quando elas realmente mudam.
    const signature = stringify([reachedAchievements, achievementStats])
    if (signature !== achievementsSignature.current) {
      achievementsSignature.current = signature
      pushAchievementsToDesktop(
        { achievements: reachedAchievements, stats: achievementStats },
        achievementsSent.current,
        undefined,
        statsSent.current,
      )
    }
    // Marco novo avisa no jogo (toast), não só na ponte/painel:
    // a linha de base cala o que já estava alcançado ao abrir.
    const newly = newlyReachedAchievements(
      previousAchievements.current, reachedAchievements,
    )
    previousAchievements.current = reachedAchievements
    if (len(newly))
      setAchievementToasts(queue => enqueueAchievementToasts(queue, newly))
    // codexIds/achievements derivam de gameplay; as do códice,
    // do perfil de leitura — ler um verbete também empurra à ponte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameplay, codexProfile])
  // Cue essencial nasce da transição real do estado (grupo embarcado,
  // selagem, marco da viagem, sinal de cuidado) — nunca do beat
  // sozinho, como manda o contrato do núcleo. Som e legenda são
  // pares; nenhum dos dois é a única fonte da informação.
  const essentialState: EssentialState = {
    embarkedGroups: or0(embark?.embarkedGroups),
    voyageDay: voyage?.voyageDay ?? null,
    attention: or0(inside?.attention),
  }
  // Dia/atenção uma vez só (enxugar JS): chave, lira e aviso.
  const { voyageDay, attention } = essentialState
  const essentialKey = `${essentialState.embarkedGroups}:${voyageDay}:${attention}`
  // Som + legenda essencial nascem juntos (Agente 3, enxugar JS): o
  // par tocar/enfileirar mora uma vez só, p/ estado e corvo/pomba.
  const playEssential = (
    eventIds: ReturnType<typeof essentialCaptionsForStateTransition>,
  ) => {
    for (const eventId of eventIds) engine().play(eventId)
    if (!showCaptions) return
    setSoundCaptions(queue =>
      reduce(eventIds, (current, eventId) => {
        const event = essentialSoundEvent(eventId)
        return event
          ? enqueueCaption(
              current,
              eventId,
              nowMs(),
              tt(event.captionKey),
            )
          : current
      }, queue),
    )
  }
  useEffect(() => {
    const previous = previousEssential.current
    previousEssential.current = essentialState
    if (isSet(previous)) playEssential(essentialCaptionsForStateTransition(previous, essentialState))
    // essentialKey resume o estado essencial; rodar só quando ele muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [essentialKey, captionsMode, locale])
  // Corvo/pomba (vigia AV1): legenda deriva da transição real no
  // snapshot da viagem — corvo enviado, cada pouso da pomba e o
  // afastamento final — nunca da entrada no beat 14. Primeira leitura
  // (abrir/continuar) só registra o estado, sem disparar legenda.
  const voyageBirds: BirdCaptionState | null = voyage
    ? {
        ravenSent: voyage.raven !== "nao-enviado",
        doveResults: voyage.doveSends,
      }
    : null
  const voyageBirdsKey = voyageBirds &&
    `${voyageBirds.ravenSent}:${join(voyageBirds.doveResults, ",")}`
  useEffect(() => {
    const previous = previousBirds.current
    previousBirds.current = voyageBirds
    if (previous && voyageBirds) playEssential(essentialCaptionsForBirdTransition(previous, voyageBirds))
    // voyageBirdsKey resume o estado das aves; rodar só quando ele muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voyageBirdsKey, captionsMode, locale])
  useEffect(() => {
    if (!len(soundCaptions)) return
    const timer = setInterval(
      () => setSoundCaptions(queue => pruneCaptions(queue, nowMs())),
      500,
    )
    return () => clearInterval(timer)
  }, [len(soundCaptions)])
  // Lira rara e diegética (rodada 19, decisão 10): fragmento dedilhado
  // só no entardecer raro da refeição/espera dentro da arca e só com a
  // fonte visível declarada — o selo na tela nomeia quem toca enquanto
  // a corda soa, independente da opção de legendas essenciais. Sem
  // selo não há som (o motor recusa sem declaração); primeira leitura
  // ao abrir/continuar só registra o momento, sem tocar. O selo
  // (lyreSourceKey) mora junto das legendas, acima.
  const lyreRound = inside?.round ?? null
  const lyreMomentKey = `${beat}:${voyageDay}:${lyreRound}`
  useEffect(() => {
    const previous = previousLyreMoment.current
    previousLyreMoment.current = lyreMomentKey
    if (!isSet(previous) || previous === lyreMomentKey || !playing) return
    const declaration = lyreSourceDeclaration({
      beat,
      voyageDay,
      round: lyreRound,
      careAttention: attention,
      // A fonte é declarada visível pelo selo abaixo, exibido durante
      // todo o fragmento; sem selo, esta chamada nem acontece.
      sourceVisible: true,
    })
    if (!declaration) return
    const duration = engine().playLyre(declaration)
    if (duration <= 0) return
    setLyreSourceKey(declaration.captionKey)
    armSeal(lyreTimer, setLyreSourceKey, duration * 1000)
    // lyreMomentKey resume beat/dia/ronda; rodar só quando o momento muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lyreMomentKey, screen])
  // Chamadas curtas de voz sem palavras (rodada 20, decisão 9): som no
  // bus vozes + legenda do tipo, disparadas por ação real do jogador
  // ou sinal real de cuidado — nunca frase dublada. Cooldown e guarda
  // de beat ficam no contrato; legenda respeita a opção de legendas.
  // Gesto visual do mesmo evento (Agente 3): cue atômico p/ a cena,
  // id novo a cada chamada declarada; fica até o próximo evento (o
  // avatar não repete id e recusa beat divergente, fail-closed) —
  // assim chamada feita com painel aberto gesticula ao voltar. Selo e
  // cue moram junto das legendas, acima.
  const calloutSeq = useRef(0)
  const lastCalloutAt = useRef<Partial<Record<CalloutKind, number>>>({})
  const playCallout = useCallback(
    (kind: CalloutKind) => {
      const now = nowMs()
      const declaration = calloutDeclaration({
        kind,
        beat,
        distanceMeters: null,
        lastCalloutAt: lastCalloutAt.current[kind] ?? null,
        now,
      })
      if (!declaration) return
      // Um evento só: gesto na cena, som no bus vozes e legenda nascem
      // da mesma declaração. Gesto/legenda não dependem do contexto de
      // áudio estar rodando (painel aberto suspende a cena, não o
      // evento); cooldown só conta quando o som realmente tocou.
      setSceneCalloutCue(calloutCue(declaration, ++calloutSeq.current))
      const duration = engine().playCallout(declaration)
      if (duration > 0) lastCalloutAt.current[kind] = now
      if (!showCaptions) return
      setCalloutCaptionKey(declaration.captionKey)
      armSeal(calloutTimer, setCalloutCaptionKey, max(1600, duration * 1000))
    },
    // beat/settings derivam do estado vigente a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [beat, captionsMode],
  )
  // Aviso: classe pedindo atenção surge na ronda (transição real
  // 0 → >0), com prioridade e sem cooldown. Primeira leitura só
  // registra, sem chamar.
  useEffect(() => {
    const previous = previousAttention.current
    previousAttention.current = attention
    if (isSet(previous) && playing && !previous && attention > 0) playCallout(CALLOUT_AVISO)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attention, screen])
  const saveChoiceOpen =
    (!!len(saveInspections) || isSet(saveChoiceNotice) || isSet(saveChoiceError)) &&
    !saveChoiceDismissed
  const panelOpen = isSet(panel) || saveChoiceOpen
  // Retorno de foco é de uso único: vale p/ a remontagem imediata
  // do menu que abriu o painel (autoFocus na montagem, antes do
  // efeito) e limpa sem painel aberto — guardado, vazava p/ a
  // pausa seguinte (códice do toast jogando focava na pausa, não
  // o Retomar) e suprimia o foco do Novo jogo ao cancelar a
  // confirmação no título, sem item remontando p/ receber.
  useEffect(() => {
    if (!panelOpen) { setReturnedPanel(null); setReturnedNotice(null) }
  }, [panelOpen])
  const endgame = endgameState(snapshot)
  // Ordens de obra só antes de selar; dentro, quem governa o dia são
  // as rondas do painel da viagem. Uma vez só (enxugar JS): item da
  // pausa e fechamento automático do painel na mesma régua.
  const ordersAvailable = !voyage && !defeat && !endgame.campaignComplete
  // Abridores de ação uma vez só (enxugar JS): item da pausa e
  // selo clicável do HUD abrem o mesmo painel pela mesma régua.
  const ordersOpener = panelIf(ordersAvailable, PANEL_ORDERS)
  const voyageOpener = panelIf(voyage, PANEL_VOYAGE)
  const stockOpener = panelIf(stock, PANEL_STOCK)
  const workOpener = panelIf(work, PANEL_WORK)
  // Selo do tick abre o painel da decisão dele (o Hud diz qual;
  // passagem de entrada mora no estoque, as demais na viagem).
  const noticeOpeners = {
    [PANEL_ORDERS]: ordersOpener,
    [PANEL_WORK]: workOpener,
    [PANEL_VOYAGE]: voyageOpener,
    [PANEL_STOCK]: stockOpener,
  }
  // Atalho de painel jogando (Ordens/Códice/Ajuda=Planta/Build=
  // Obra/ToggleView=Planta pelos bindings efetivos): ordens e
  // obra pela mesma régua do item da pausa (só construção com
  // dado); códice/planta sempre, como na pausa. Apertar de novo
  // fecha o próprio painel (alternar vista); outro painel aberto
  // recusa, sem roubar a navegação dele. Fechar devolve o foco
  // à pausa do HUD (retorno "toast"), sem cair no corpo.
  // Recusado devolve false: no gamepad a direção do mesmo botão
  // segue navegando o HUD/painel.
  const openGameplayPanel = (
    name: "orders" | "codex" | "plan" | "work" | "view",
  ) => {
    const target = name === "view" ? PANEL_PLAN : name
    if (panel === target) { closePanel(); return true }
    if (panelOpen) return false
    if (target === PANEL_ORDERS && !ordersOpener) return false
    if (target === PANEL_WORK && !workOpener) return false
    setReturnedNotice("toast")
    openPanel(target)()
    return true
  }
  // Painel sem dado fecha sozinho (entrar pelo estoque zera o estoque;
  // derrota reunindo/trabalhando zera estoque/obra; escambo/transporte
  // das ordens podem estourar o prazo e derrotar com o painel aberto):
  // sem isto o jogo seguia pausado com painel que o núcleo já recusa
  // e fim/derrota escondidos atrás dele.
  useEffect(() => {
    panelDataGone(panel, { stock, work, voyage, orders: ordersAvailable }) && closePanel()
  }, [panel, stock, work, voyage, ordersAvailable])
  const endInput = { endgame, screen, dismissed: endDismissed, panelOpen, constructionMode }
  const endingOpen = shouldShowEnding(endInput)
  // Derrota do modo padrão: sem esta tela a partida morta seguia
  // jogável na aparência, com toda ação recusada pelo núcleo.
  const defeatOpen = shouldShowDefeat(endInput)
  const endOpen = endingOpen || defeatOpen
  // HUD jogável uma vez só (enxugar JS): objetivo e embarque somem
  // juntos com painel ou tela de fim/derrota aberta.
  const hudOpen = playing && !panelOpen && !endOpen
  // Aviso de controle some por reconexão com o dispensar focado:
  // o botão desmonta fora do HUD e o foco caía no corpo. Arma o
  // retorno à pausa só com o HUD aberto e o foco já no corpo;
  // atrás de painel/pausa o guardado limpa (o foco é do menu, e
  // reconectar ao retomar não rouba o foco de quem joga).
  useEffect(() => {
    if (!hudOpen) {
      warningDismissFocused.current = false
      return
    }
    if (!controllerPresence.warning && warningDismissFocused.current) {
      warningDismissFocused.current = false
      if (document.activeElement === document.body) setReturnedNotice("toast")
    }
  }, [controllerPresence.warning, hudOpen])
  // Modo livre vigente uma vez só: objetivo e detalhe na mesma régua.
  // Fora do modo construção vale o objetivo de explorar a finalizada.
  const inFreeMode = constructionMode && freeMode && endgame.freeModeAvailable
  // Objetivo exibido segue a cena: fora do modo construção a arca
  // está finalizada, sem detalhe de obra/embarque nem HUD de
  // embarque fingindo progresso que a cena não executa.
  const shownObjective = inFreeMode
    ? tt("end.freeModeObjective")
    : objectiveForMode(constructionMode, objectiveText, locale)
  const shownObjectiveDetail =
    constructionMode && !inFreeMode && objectiveDetail
  // Entrar na partida anuncia o objetivo dela na região de
  // transição: o HUD remonta preenchido e não anuncia sozinho.
  const announceObjective = useCallback((state: GameState) =>
    setTransitionReceipt(constructionMode
      ? gameplayUiSnapshot(state, locale, constructionMode).objectiveText
      : shownObjective), [constructionMode, locale, shownObjective])
  const [slots, setSlots] = useState<SaveSlots>(initialSlots)
  const save = activeSave(slots)
  // Slot ativo uma vez só (enxugar JS): persistir/novo jogo/deps.
  const { activeSlotId } = slots

  // Ao abrir: definições de conquistas do desktop (se houver ponte) e
  // inspeção de conflito de save. Falha de leitura é declarada na
  // tela de escolha, nunca vira escolha inventada.
  useEffect(() => {
    const bridge = desktopBridge()
    if (!bridge) return
    let cancelled = false
    bridge
      .steamDefinitions?.()
      .then(raw => cancelled || setSteamDefinitions(parseSteamDefinitions(raw)))
      .catch(() => {})
    loadSaveInspections(bridge).then(({ inspections, error }) => {
      if (cancelled) return
      setSaveInspections(inspections)
      if (error) setSaveChoiceError(error)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const resolveSaveChoice = useCallback(
    async (slot: string, candidate: SaveCandidate) => {
      const bridge = desktopBridge()
      if (!bridge?.resolveSave) {
        setSaveChoiceError("page.saveBridgeMissing")
        return
      }
      setSaveChoiceBusy(`${slot}:${candidate.id}`)
      setSaveChoiceError(null)
      try {
        await bridge.resolveSave(slot, candidate.id)
        // A versão promovida passa a ser a partida desta sessão quando
        // o arquivo é o container de slots da UI; formato diferente é
        // declarado, sem fingir importação.
        let imported = false
        const raw = await bridge.readSave?.(slot).catch(() => null)
        if (isStr(raw)) {
          try {
            const parsed = parseSaveSlots(parseJson(raw))
            if (len(parsed.slots)) {
              const stored = storeSaveSlots(parsed, undefined, noteSaveWrite)
              setSlots(stored)
              adoptSave(activeSave(stored))
              imported = true
            }
          } catch {}
        }
        const { inspections } = await loadSaveInspections(bridge)
        setSaveInspections(inspections)
        setSaveChoiceNotice(
          imported ? "page.saveChosenLoaded" : "page.saveChosenStored",
        )
        len(inspections) || setSaveChoiceDismissed(false)
      } catch {
        setSaveChoiceError("page.saveResolveFailed")
      } finally {
        setSaveChoiceBusy(null)
        setSaveChoiceConfirming(null)
      }
    },
    [adoptSave],
  )
  // Assina o DefaultLoadingManager no initializer: ele roda antes de o
  // Canvas/filhos renderizarem, então nenhum itemStart dos GLBs escapa.
  // (A cena usa useLoader sem manager próprio — ver src/ui/loading.ts.)
  const [loading, setLoading] = useState<LoadingState>(INITIAL_LOADING)
  const [tracker] = useState<LoadingTracker>(() =>
    attachLoadingTracker(DefaultLoadingManager, setLoading),
  )
  useEffect(() => {
    // Nenhum item começou até os efeitos rodarem = GLBs já estavam em
    // cache do useLoader; não há o que esperar.
    if (!tracker.state.started) {
      setLoading({ ...tracker.state, done: true, percent: 100 })
    }
    return () => tracker.detach()
  }, [tracker])
  // Porta salva aberta não aparece aberta na viagem selada/derrota
  // do modo construção: sem affordance, a folha mostrada é a
  // fechada (Gn 7:16). Fora do modo a finalizada explora livre.
  const shownDoorOpen = doorOffered && doorOpen
  // Aviários salvos não teleportam na viagem selada/derrota do modo
  // construção: sem affordance, a cena fica na entrada e o chip some
  // junto (o valor salvo volta a valer no epílogo, arca visitável).
  const shownBirds = aviariesOffered && birds
  // Carregamento concluído uma vez só (enxugar JS).
  const loaded = loading.done
  // Autosave só depois de entrar no jogo: montar a tela inicial não pode
  // sobrescrever o save que o botão "Continuar" ainda vai ler.
  const enteredGame = useRef(false)

  const toggleDoor = useCallback(() => {
    if (!doorOffered) return
    const next = !doorOpen
    setDoorOpen(next)
    // Porta do jogador soa madeira no bus trabalho (porta-madeira);
    // carregar/trocar de slot só posiciona a folha, sem som.
    engine().playDoor(next)
    // Sincroniza o núcleo quando ele aceita: fora do tick da cena,
    // abrir pelo HUD/E só animava a folha e doorOpen seguia fechado
    // (conquista/bloqueador de embarque liam fechada). Fora do modo
    // construção a ponte não sincroniza: explorar a finalizada não
    // avança a história nem destranca conquista do save. Sem
    // adoptGameplay: ele dispensaria o modo livre no epílogo; o
    // efeito de autosave grava o estado já sincronizado.
    const current = latestGameplay()
    const synced = applyDoorOpen(current, next, constructionMode)
    if (synced !== current) {
      gameplayRef.current = synced
      setGameplay(synced)
    }
  }, [doorOffered, doorOpen, constructionMode])

  const persist = useCallback(
    (
      nextDoorOpen: boolean,
      nextBirds: boolean,
      state: GameState = latestGameplay(),
    ) => {
      // Preserva slot/nome do save ativo; slot vazio nasce com o nome
      // padrão da posição ativa. O gameplay gravado é sempre o estado
      // mais recente (tick incluído), nunca a cópia atrasada da UI.
      const index = slotIndexOf(activeSlotId)
      const base = save ?? newSave(undefined, index)
      const stamped = storeSave({
        ...base,
        doorOpen: nextDoorOpen,
        birds: nextBirds,
        gameplay: serializeGameplayState(state),
      }, undefined, noteSaveWrite)
      setSlots(current => upsertSlot(current, stamped))
    },
    [save, activeSlotId],
  )
  const persistRef = useRef(persist)
  persistRef.current = persist

  useEffect(() => {
    enteredGame.current && persistRef.current(doorOpen, birds)
  }, [doorOpen, birds])

  /**
   * Tick do modo construção: guarda o estado mais recente sempre, mas só
   * re-renderiza objetivo/ordens em cadência limitada e só grava o slot
   * periodicamente. O estado do tick NÃO volta como prop para a cena
   * (`sceneGameplay` só muda por ação externa), então não há eco nem
   * rollback do espelho interno da cena.
   */
  const handleConstructionTick = useCallback((next: GameState) => {
    gameplayRef.current = next
    const now = nowMs()
    if (constructionSyncDue(
      lastConstructionUiSync.current,
      now,
      CONSTRUCTION_UI_SYNC_MS,
    )) {
      lastConstructionUiSync.current = now
      setGameplay(next)
    }
    if (
      enteredGame.current &&
      constructionSyncDue(
        lastConstructionPersist.current,
        now,
        CONSTRUCTION_PERSIST_MS,
      )
    ) {
      lastConstructionPersist.current = now
      persistRef.current(doorOpen, birds, next)
    }
  }, [doorOpen, birds])

  /** Fecha o atraso da cadência: UI e slot recebem o estado mais recente. */
  const flushConstruction = useCallback(() => {
    const latest = latestGameplay()
    setGameplay(latest)
    const now = nowMs()
    lastConstructionUiSync.current = now
    if (enteredGame.current) {
      lastConstructionPersist.current = now
      persistRef.current(doorOpen, birds, latest)
    }
  }, [doorOpen, birds])

  // Pausar, abrir painel ou voltar ao título congela o tick (a cena recebe
  // paused) — é o momento de objetivo/ordens e save ficarem exatos.
  useEffect(() => {
    if (!playing || panelOpen) flushConstruction()
  }, [screen, panelOpen, flushConstruction])

  // Fechar/ocultar a aba não pode perder o progresso desde o último save
  // periódico do tick.
  useEffect(() => {
    const flushIfEntered = () => {
      if (enteredGame.current) flushConstruction()
    }
    const onVisibility = () => {
      if (document.hidden) flushIfEntered()
    }
    return cleanupAll(listen(window, "beforeunload", flushIfEntered), listen(document, "visibilitychange", onVisibility))
  }, [flushConstruction])

  // Guarda de pausa do Deck: overlay/alt-tab/minimizar (blur ou aba
  // oculta) pausa o gameplay e registra o motivo; voltar o foco nunca
  // retoma sozinho. Desconectar o último controle idem, com aviso que
  // fica até reconectar ou o jogador dispensar.
  useEffect(() => {
    const pauseFor = (reason: PauseReason) => {
      if (!shouldPauseOnFocusLoss(screenRef.current)) return
      setPauseNotice(reason)
      pauseGame()
    }
    const onBlur = () => pauseFor("focus")
    const onVisibility = () => {
      if (document.hidden) pauseFor("focus")
    }
    const onConnected = () => {
      setControllerPresence(current => onControllerConnected(current))
      setPauseNotice(current => (current === "controller" ? null : current))
    }
    const onDisconnected = () => {
      const remaining = len(filter(
        navigator.getGamepads?.() ?? [], pad => !!pad?.connected,
      ))
      const result = onControllerDisconnected(
        controllerPresenceRef.current,
        remaining,
        screenRef.current,
      )
      setControllerPresence(result.presence)
      if (result.pause) {
        setPauseNotice("controller")
        pauseGame()
      }
    }
    return cleanupAll(
      listen(window, "blur", onBlur),
      listen(document, "visibilitychange", onVisibility),
      listen(window, "gamepadconnected", onConnected),
      listen(window, "gamepaddisconnected", onDisconnected),
    )
  }, [])

  // Pausar/retomar num lugar só (voltar sem painel e pausar).
  const togglePause = () => {
    if (playing) pauseGame()
    else if (screen === SCREEN_PAUSED) resumeGame()
  }
  // Voltar (tecla/botão efetivos) tem sempre o mesmo papel.
  const goBack = useCallback(() => {
    if (remapOpen) setRemapOpen(false)
    // Painel visível fecha antes da escolha de save: a inspeção de
    // conflito chega assíncrona e pode nascer atrás de um painel já
    // aberto — voltar não dispensa o que está escondido (nem vira
    // no-op porque a escolha escondida está ocupada).
    else if (panel) closePanel()
    else if (endOpen) setEndDismissed(true)
    // Ocupado resolvendo: botões desabilitados, voltar também não
    // cancela nem dispensa a escolha no meio da promoção.
    else if (saveChoiceOpen && saveChoiceBusy) {}
    else if (saveChoiceConfirming) setSaveChoiceConfirming(null)
    else if (saveChoiceOpen) setSaveChoiceDismissed(true)
    else if (confirmingNew) setConfirmingNew(false)
    else togglePause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    screen, panel, endOpen, saveChoiceOpen, remapOpen,
    confirmingNew, saveChoiceConfirming, saveChoiceBusy,
  ])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isInputCaptureActive()) return
      const target = event.target as HTMLElement | null
      const editable = !!target?.closest?.("input,textarea,select,[contenteditable]")
      const action = backPauseKeyboardAction(
        inputView, event.code, panelOpen || endOpen, editable,
      )
      if (action === "back") { if (!event.repeat) goBack() }
      else if (action === "pause") { if (!event.repeat) togglePause() }
      else if (!editable && !event.ctrlKey && !event.metaKey && !event.altKey) {
        // Direções do menu (setas pelos bindings efetivos) navegam
        // título/pausa/painel/fim como o d-pad, repetindo ao segurar;
        // jogando sem painel a seta move o Noé e não navega o HUD.
        // Em campo editável a seta é do campo (caret/range/select).
        const menuContext = !playing || panelOpen || endOpen
        const direction = menuContext &&
          menuDirectionKeyboardAction(inputView, event.code)
        const confirm = menuContext &&
          menuConfirmKeyboardAction(inputView, event.code)
        if (direction) {
          event.preventDefault()
          navigateMenu(direction)
        } else if (confirm || (menuContext && event.code === "Enter")) {
          // Confirmar pelo binding efetivo, uma vez só: o
          // preventDefault mata o clique nativo do Enter/Espaço
          // (inclusive no repeat; Enter remapeado/desvinculado
          // não confirma pelo nativo) e o clique é o do gamepad.
          event.preventDefault()
          if (confirm && !event.repeat) confirmMenu()
        } else if (!event.repeat) {
          // Categoria com painel aberto (códice/diário/planta, também
          // vindo da pausa); sem grupo na tela o ciclo é no-op.
          const category = panelOpen &&
            categoryKeyboardAction(inputView, event.code)
          if (category) cycleCategory(category)
          else if (playing && !endOpen) {
            const panelAction = gameplayPanelKeyboardAction(inputView, event.code)
            if (panelAction) openGameplayPanel(panelAction)
          }
        }
      }
    }
    return listen(window, KEYDOWN, onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goBack, inputView, panel, panelOpen, endOpen, screen, !!ordersOpener, !!workOpener])

  useGamepadNavigation({
    // Erro de loading também liga: o "tentar de novo" precisa ser
    // alcançável só no controle (voltar/pausar no título são no-op).
    enabled: loaded || !!loading.errorUrl,
    onBack: goBack,
    onStart: () => panelOpen || togglePause(),
    buttons: { ...menuGamepadButtons(inputView), ...menuDirectionGamepadButtons(inputView), ...gameplayPanelGamepadButtons(inputView), ...categoryGamepadButtons(inputView) },
    onPanel: playing && !endOpen && openGameplayPanel,
    // No gameplay sem botão focado, confirmar é no-op aqui: quem
    // interage com a porta é a cena, pelo binding efetivo de
    // Interact (a página alternar junto duplicava o toggle e a
    // porta não abria). Botão focado (fim/derrota, HUD/toast pelo
    // d-pad) clica no hook, antes deste no-op.
    onConfirmInGame: playing && !panelOpen && (() => {}),
  })

  const startNewGame = useCallback((difficulty: Difficulty) => {
    enteredGame.current = true
    setDoorOpen(false)
    setBirds(false)
    // Novo jogo zera só o slot ativo (mantém o nome dele); os outros slots
    // e o campo gameplay de outros saves não são tocados. O modo vem da
    // escolha no título (história é o padrão; padrão é opt-in).
    const index = slotIndexOf(activeSlotId)
    const freshGame = createGame(undefined, undefined, { difficulty })
    adoptGameplay(freshGame, true)
    const fresh = {
      ...newSave(undefined, index, save?.name),
      slotId: slotIdAt(index),
      gameplay: serializeGameplayState(freshGame),
    }
    const stamped = storeSave(fresh, undefined, noteSaveWrite)
    setSlots(current => upsertSlot(current, stamped))
    announceObjective(freshGame)
    resumeGame()
  }, [save, activeSlotId, adoptGameplay, announceObjective])

  const continueGame = useCallback(() => {
    if (!save) return
    enteredGame.current = true
    announceObjective(adoptSave(save))
    resumeGame()
  }, [save, adoptSave, announceObjective])

  useEffect(() => {
    document.documentElement.lang = locale
    // A aba/janela herdava o título do laboratório ("Protótipo… —
    // Fauna Lab"); no jogo vale o nome vigente, o mesmo nos dois
    // idiomas enquanto o nome em EN não é decidido (ver i18n.ts).
    document.title = "Arca de Noé"
  }, [locale])

  const changeSettings = useCallback((next: GameSettings) => {
    // Feedback guardado já está localizado: trocar o idioma o apaga
    // em vez de mostrar recusa/recibo no idioma anterior.
    if (next.language !== locale) clearFeedback()
    if (next.constructionMode !== constructionMode) {
      // Ligar: a cena nasce do estado mais recente do slot. Desligar:
      // grava o progresso do tick antes de voltar à arca finalizada.
      flushConstruction()
      const latest = latestGameplay()
      // Ligar: a folha segue o núcleo, não a posição deixada
      // explorando a finalizada (desligar mantém a folha vigente).
      setDoorOpen(doorLeafOpen(latest, doorOpen, next.constructionMode))
      setSceneGameplay(latest)
      lastConstructionUiSync.current = null
      lastConstructionPersist.current = nowMs()
    }
    setSettings(next)
    storeSettings(next, undefined, noteWrite(2))
  }, [constructionMode, flushConstruction, locale, doorOpen])

  // Ação do jogador sobre o estado do tick: adota e persiste já (x3).
  const adoptAndPersist = (state: GameState, cue: CalloutKind) => {
    adoptGameplay(state)
    persist(doorOpen, birds, state)
    playCallout(cue)
  }
  // Ação da ponte sobre o estado mais recente do tick, no idioma da
  // página: recusa localizada no painel e limpa o recibo; sucesso
  // limpa a recusa, mostra o recibo e adota/persiste (enxugar JS):
  // os handlers de ordem/ração/estoque/ronda repetiam a mesma régua.
  const bridgeReceipt = <
    A extends unknown[], R,
    S extends { state: GameState; error: string | null },
  >(
    apply: (state: GameState, ...args: [...A, Locale]) => S,
    setError: (error: string | null) => void,
    setReceipt: (receipt: R) => void,
    emptyReceipt: R,
    receiptOf: (result: S, ...args: A) => R,
    cue: CalloutKind,
  ) => (...args: A) => {
    const result = apply(latestGameplay(), ...args, locale)
    setError(result.error)
    setReceipt(result.error ? emptyReceipt : receiptOf(result, ...args))
    if (!result.error) adoptAndPersist(result.state, cue)
    // Ação que encerra a campanha (aliança na passagem, fome na
    // ronda) fecha o painel: o dado da viagem segue existindo como
    // histórico, então o fechamento por dado não dispara e a tela
    // de fim/derrota ficaria escondida atrás do painel só leitura.
    // É a transição que fecha — reabrir o histórico depois vale.
    if (result.state.status !== PLAYING) closePanel()
  }
  // Sem recibo (ordem, ração, passagem): mesma régua, confirmação.
  // clearReceipt (escambo/ordem no painel de ordens): a ação sem
  // recibo apaga o recibo anterior da ajuda/transporte, senão a
  // confirmação velha fica na tela depois de outra ação.
  const bridge = <A extends unknown[]>(
    apply: (
      state: GameState,
      ...args: [...A, Locale]
    ) => { state: GameState; error: string | null },
    setError: (error: string | null) => void,
    clearReceipt?: (receipt: null) => void,
  ) => bridgeReceipt(
    apply, setError, clearReceipt ?? (() => {}), null, () => null,
    CALLOUT_CONFIRMACAO,
  )
  // Ajuda/transporte com recibo no painel de ordens (enxugar JS):
  // erro/recibo/cue uma vez só p/ os dois handlers.
  const bridgeOrder = <A extends unknown[]>(
    apply: (
      state: GameState,
      ...args: [...A, Locale]
    ) => { state: GameState; error: string | null },
    receiptOf: (
      result: { state: GameState; error: string | null },
      ...args: A
    ) => string,
  ) => bridgeReceipt(
    apply, setOrderError, setOrderReceipt, null, receiptOf,
    CALLOUT_CONFIRMACAO,
  )
  // Locale/fechar dos painéis e telas uma vez só (enxugar JS):
  // quem não fecha por onClose só ignora a prop.
  const panelProps = { locale, onClose: closePanel, returnedPanel }
  // Dispensar toast do códice num lugar só (abrir e dispensar).
  // Manual no último da fila arma o retorno de foco à pausa: o
  // botão focado desmonta e o foco caía no corpo; com próximo
  // na fila o botão é reusado e o foco fica nele; o timer de
  // auto-dismiss (sem manual) não rouba o foco de quem joga.
  const dismissToast = (manual?: boolean) => {
    if (manual && len(codexToasts) === 1) setReturnedNotice("toast")
    setCodexToasts(dismissCodexToast)
  }
  // Dispensar conquista num lugar só (abrir e dispensar), idem.
  const dismissAchievement = (manual?: boolean) => {
    if (manual && len(achievementToasts) === 1) setReturnedNotice("toast")
    setAchievementToasts(queue => queue.slice(1))
  }
  // Abrir verbete marca lido num lugar só (lista e toast).
  const markCodexEntryRead = (entryId: string) =>
    setCodexProfile(current => storeCodexProfile(markCodexRead(current, entryId), undefined, noteWrite(4)))
  // Voltar ao título gravando o progresso (pausa, fim de arco, derrota)
  // e desligando a guarda de autosave: sem isto, selecionar um slot
  // vazio no título adotava porta/aviários e o efeito gravava um save
  // novo nele só pela seleção. Continuar/novo jogo religam ao entrar.
  const goTitle = () => {
    setEndDismissed(true); setReturnedPanel(null); setTransitionReceipt(null)
    flushConstruction()
    enteredGame.current = false
    setScreen(SCREEN_TITLE)
  }
  // Nota de modo dos painéis que leem o momento da história
  // (ordens/diário/códice/conquistas) ou a arca finalizada (planta):
  // fora do modo construção a cena não avança a história, e a dica
  // não pode prometer isso.
  const modeNote = (name: "orders" | "journal" | "codex" | "achievements" | "plan") =>
    t(locale, ((name === PANEL_ORDERS || name === PANEL_JOURNAL
      ? `page.${name}Note` : `${name}Mode.note`) +
      (constructionMode ? "Construction" : "")) as ShellStringKey)
  return <main
    className={cls(cls("app-shell", settings.highContrast, "a11y-contrast"), settings.reduceMotion, "a11y-reduce-motion")}
    style={{ "--ui-font-scale": settings.fontScale } as CSSProperties}
  >
    <SceneError {...panelProps}>
      <Canvas
        shadows={quality !== "baixa"}
        dpr={qualityDpr(quality)}
        camera={{ near: 0.1, far: 2000 }}
      >
        <ArcaScene
          doorOpen={shownDoorOpen}
          paused={!playing || panelOpen || endOpen}
          onInteract={toggleDoor}
          onNearDoor={setNearDoor}
          birds={shownBirds}
          // Modo construção só com a opção dev ligada e já dentro do jogo:
          // título e padrão seguem na arca finalizada, sem tick.
          constructionMode={constructionMode && notTitle}
          gameState={sceneGameplay}
          onGameStateChange={handleConstructionTick}
          calloutCue={sceneCalloutCue}
        />
      </Canvas>
    </SceneError>

    {!loaded && <LoadingScreen loading={loading} {...panelProps} />}
    {loaded && !notTitle && !panelOpen && (
      <TitleScreen
        {...panelProps}
        gamepadHint={titleGamepadHint(inputView, locale)}
        save={save}
        slots={slots}
        notice={saveWriteNotice}
        onSelectSlot={slotId => {
          const next = storeSaveSlots(
            { ...slots, activeSlotId: slotId }, undefined, noteSaveWrite,
          )
          setSlots(next)
          adoptSave(activeSave(next))
        }}
        onRenameSlot={(slotId, name) =>
          setSlots(storeSaveSlots(
            renameSlot(slots, slotId, name), undefined, noteSaveWrite,
          ))
        }
        onContinue={continueGame}
        confirmingNew={confirmingNew}
        onConfirmingNewChange={setConfirmingNew}
        difficulty={newGameDifficulty}
        onDifficultyChange={setNewGameDifficulty}
        onNewGame={startNewGame}
        {...menuOpeners}
      />
    )}
    {hudOpen && (
      <Hud
        {...panelProps}
        objective={shownObjective}
        objectiveDetail={shownObjectiveDetail}
        cartStuck={constructionMode && isSet(snapshot.transport?.stuckMinutes)}
        helpOffer={constructionMode && !!snapshot.helpOffer}
        deadlineSoon={constructionMode && snapshot.deadlineSoon}
        foodCritical={constructionMode && snapshot.foodCritical}
        careUrgent={constructionMode && snapshot.careUrgent}
        familyExhausted={constructionMode && snapshot.familyExhausted}
        compostLate={constructionMode && snapshot.compostLate}
        carnivoreLow={constructionMode && snapshot.carnivoreLow}
        passageReady={constructionMode && !!passage}
        returnedNotice={returnedNotice}
        onNoticeReturn={() => setReturnedNotice(null)}
        onNotice={(panel, key) => {
          setReturnedNotice(key); noticeOpeners[panel]?.()
        }}
        passagePanel={passage === ENTER ? PANEL_STOCK : PANEL_VOYAGE}
        interactLabel={interactPromptLabel(inputView)}
        {...hudControlLabels(inputView, locale)}
        nearDoor={nearDoor}
        doorOpen={shownDoorOpen}
        birds={shownBirds}
        onToggleDoor={doorOffered && toggleDoor}
        onToggleBirds={aviariesOffered && (() => setBirds(value => !value))}
        onPause={pauseGame}
      />
    )}
    {hudOpen && constructionMode && embark && (
      <EmbarkHud summary={embark} {...panelProps} />
    )}
    {/* Selo/legenda fora do título, também na pausa: ação da ponte
        só existe em painel aberto a partir da pausa e o timer
        expirava sem a legenda nunca aparecer (som segue suspenso
        na pausa, como o ambiente; gesto vale ao voltar). */}
    {/* Recibo de transição sempre montado (também no título,
        vazio), só p/ leitor: a tela focada desmonta na selagem/
        entrada/modo livre e região que nasce com o texto não
        anuncia. */}
    <span className="hud-sr-status" role={STATUS}>{transitionReceipt}</span>
    {notTitle && (
      // Região sempre montada fora do título (vazia não desenha
      // nada): nascendo já com a linha, não era anunciada.
      <div className="lyre-source" role={STATUS}>
        {map([lyreSourceKey, calloutCaptionKey],
          key => key && (
            <p key={key} className={CAPTION_LINE}>{tt(key)}</p>
          ),
        )}
      </div>
    )}
    {notTitle && showCaptions && (
      <SoundCaptions
        captions={soundCaptions}
        {...panelProps}
        scale={settings.captionScale}
        background={settings.captionBackground}
      />
    )}
    {/* Alerta montado vazio: nascendo já com o texto ao
        desconectar, não era anunciado. A caixa só aparece com o
        botão (HUD aberto): atrás da escolha de save ou da tela de
        fim/derrota ela ficava borrada pelo overlay, mas o
        dispensar seguia focável pelo gamepad. Sobrevive ao overlay
        e volta ao fechar, até reconectar ou dispensar. */}
    <div className="controller-warning">
      {/* Alerta só no texto: no contêiner, anunciava o botão junto. */}
      <span role={ALERT}>{controllerPresence.warning && tt("hud.controllerDisconnected")}</span>
      {hudOpen && controllerPresence.warning && (
        <button
          className="controller-warning-dismiss"
          aria-label={tt("hud.controllerDismiss")}
          onFocus={() => warningDismissFocused.current = true}
          onBlur={() => warningDismissFocused.current = false}
          onClick={() => {
            // Dispensar focado desmonta o botão: foco volta à
            // pausa, como dispensar o último toast.
            setReturnedNotice("toast")
            setControllerPresence(current => dismissControllerWarning(current))
          }}
        >
          ×
        </button>
      )}
    </div>
    {screen === SCREEN_PAUSED && !panelOpen && (
      <PauseMenu
        {...panelProps}
        save={save}
        notice={join(filter([
          pauseNotice && tt(pauseNotice === "focus"
            ? "pause.noticeFocus" : "pause.noticeController"),
          saveWriteNotice,
        ], Boolean), " ") || null}
        onResume={resumeGame}
        onSaveAndTitle={goTitle}
        {...menuOpeners}
        onOrders={ordersOpener}
        onVoyagePreview={voyageOpener}
        onStock={stockOpener}
        onWork={workOpener}
        onPlan={openPanel(PANEL_PLAN)}
      />
    )}
    {endingOpen && (
      <EndingScreen
        {...panelProps}
        codexOpened={len(codexProfile.unlockedIds)}
        achievementsReached={len(reachedAchievements)}
        onFreeMode={() => {
          setFreeMode(true); setReturnedPanel(null)
          setTransitionReceipt(constructionMode
            ? tt("end.freeModeObjective") : shownObjective)
          setEndDismissed(true)
          flushConstruction()
        }}
        onCredits={menuOpeners.onCredits}
        onTitle={goTitle}
      />
    )}
    {defeatOpen && endgame.defeat && (
      <DefeatScreen
        {...panelProps}
        reason={endgame.defeat}
        onCredits={menuOpeners.onCredits}
        onTitle={goTitle}
      />
    )}
    {panel === PANEL_CREDITS && (
      <CreditsPanel {...panelProps} />
    )}
    {/* Escolha só sem painel por cima e fora do loading: a inspeção
        assíncrona pode nascer atrás dos dois, borrada/sem clique,
        mas com os botões focáveis pelo gamepad. O estado mora na
        página; ela volta ao fechar o painel (como o aviso). */}
    {loaded && !panel && saveChoiceOpen && (
      <SaveChoicePanel
        inspections={saveInspections}
        busyKey={saveChoiceBusy}
        confirming={saveChoiceConfirming}
        onConfirmingChange={setSaveChoiceConfirming}
        error={saveChoiceError && tt(saveChoiceError)}
        notice={saveChoiceNotice && tt(saveChoiceNotice)}
        onResolve={resolveSaveChoice}
        onDismiss={() => {
          setSaveChoiceDismissed(true)
          setSaveChoiceConfirming(null)
        }}
        {...panelProps}
      />
    )}
    {panel === PANEL_ACHIEVEMENTS && (
      <AchievementsPanel
        {...panelProps}
        note={modeNote(PANEL_ACHIEVEMENTS)}
        reachedIds={reachedAchievements}
        stats={achievementStats}
        definitions={steamDefinitions}
      />
    )}
    {panel === PANEL_CODEX && (
      <CodexPanel
        {...panelProps}
        note={modeNote(PANEL_CODEX)}
        profile={codexProfile}
        initialEntryId={codexEntryId}
        onOpenEntry={markCodexEntryRead}
      />
    )}
    {panel === PANEL_ORDERS && (
      <OrdersPanel
        {...panelProps}
        helpers={gameplay.helpers}
        objective={shownObjective}
        objectiveDetail={shownObjectiveDetail}
        note={modeNote(PANEL_ORDERS)}
        receipt={orderReceipt}
        error={orderError}
        helpOffer={snapshot.helpOffer}
        onHelpOffer={bridgeOrder(
          applyHelpOffer,
          (_result, accept) => tt(
            ("ordersReceipt.help" +
              (accept ? "Accepted" : "Refused")) as ShellStringKey,
          ),
        )}
        trades={snapshot.trades}
        onTrade={bridge(applyTrade, setOrderError, setOrderReceipt)}
        transport={snapshot.transport}
        onTransport={bridgeOrder(
          applyTransport,
          () => tt("ordersReceipt.transport"),
        )}
        onOrderChange={bridge(applyHelperOrder, setOrderError, setOrderReceipt)}
      />
    )}
    {panel === PANEL_SETTINGS && (
      <SettingsPanel
        notice={saveWriteNotice}
        settings={settings}
        onChange={changeSettings}
        onClose={closePanel}
        remapOpen={remapOpen}
        onRemapOpenChange={setRemapOpen}
      />
    )}
    {panel === PANEL_JOURNAL && (
      <JournalPanel
        {...panelProps}
        reachedBeat={beat}
        note={modeNote(PANEL_JOURNAL)}
      />
    )}
    {panel === PANEL_STOCK && stock && (
      <StockPanel
        {...panelProps}
        summary={stock}
        receipt={stockReceipt}
        error={stockError}
        onGatherFood={bridgeReceipt(
          applyGatherFood, setStockError, setStockReceipt, null,
          result => tt("stock.gathered", {
            days: result.gatheredDays,
            total: floor(result.totalDays),
          }),
          CALLOUT_ESFORCO,
        )}
        onEnterArk={
          passage === ENTER
            ? // A família entra e Deus fecha a porta (Gn 7:16);
              // recibo na região da página: este painel desmonta.
              () => bridgeReceipt(
                applyPassage, setStockError, setTransitionReceipt, null,
                () => tt("passageReceipt.entrar"),
                CALLOUT_CONFIRMACAO,
              )(ENTER)
            : undefined
        }
      />
    )}
    {panel === PANEL_WORK && work && (
      <WorkPanel
        {...panelProps}
        summary={work}
        playerWork={snapshot.playerWork}
        receipt={workReceipt}
        error={workError}
        onPlayerWork={bridgeReceipt(
          applyPlayerWork, setWorkError, setWorkReceipt, null,
          (result, id) => {
            // Trabalhar não muda a nota de carga: recibo com o
            // módulo em foco de antes (o mesmo que a ponte
            // trabalhou) e o progresso de depois — saiu do foco,
            // concluiu. Outra ação limpa o recibo anterior.
            if (id !== "trabalhar") return null
            const before = work.focus[0]
            const after = summarizeWork(result.state)
            if (!before || !after) return null
            const current = after.focus.find(
              module => module.moduleId === before.moduleId,
            )
            return tt("workReceipt.applied", {
              module: before.moduleId,
              percent: current ? roundPercent(current.workFraction) : 100,
              done: after.modulesDone,
              total: after.modulesTotal,
            })
          },
          CALLOUT_CONFIRMACAO,
        )}
      />
    )}
    {panel === PANEL_PLAN && (
      <ArkPlanPanel {...panelProps} plan={snapshot.plan} note={modeNote(PANEL_PLAN)} />
    )}
    {panel === PANEL_VOYAGE && voyage && (
      <PanelShell label={tt("page.voyageAria")} cardClass="voyage-preview-card" title={tt("page.voyageTitle")} {...panelProps}>
          <VoyageHud
            {...voyage}
            {...panelProps}
            // Nota promete cumprir a ronda: só com ronda cumprível
            // (derrota/terra seca/saída ficam sem a promessa).
            note={canPerform && tt("page.voyageNote")}
            inside={inside}
            roundReceipt={insideReceipt}
            roundError={insideError}
            onRationChange={
              // Ração só com ronda cumprível: na terra seca/derrota
              // não há consumo por vir e o seletor vira só leitura,
              // como as tarefas da ronda (depois da saída, inside some).
              canPerform
                ? bridge(applyRation, setInsideError)
                : undefined
            }
            onPerformRound={
              // Ronda só quando cumprível (ponte, régua do núcleo): na
              // derrota ou com a terra seca, o HUD fica só leitura.
              canPerform
                ? bridgeReceipt(
                    applyInsideRound, setInsideError, setInsideReceipt, [],
                    result => insideEventLines(result.events, locale),
                    CALLOUT_TRABALHO,
                  )
                : undefined
            }
            passage={passage}
            passageError={inside ? null : insideError}
            passageReceipt={passageReceipt}
            onPassage={
              passage
                ? () => {
                    // Passagem seguinte aposenta o recibo de entrar.
                    setTransitionReceipt(null)
                    bridgeReceipt(
                      applyPassage, setInsideError, setPassageReceipt,
                      null,
                      // Aliança fecha p/ a tela de fim (bridgeReceipt);
                      // recibo é das passagens que ficam no painel.
                      () => passage === "alianca"
                        ? null
                        : tt(("passageReceipt." + passage) as ShellStringKey),
                      CALLOUT_CONFIRMACAO,
                    )(passage!)
                  }
                : undefined
            }
          />
      </PanelShell>
    )}
    {/* Toast só com o HUD aberto (como o aviso de controle):
        pausar ou voltar ao título com verbete novo na fila
        mostrava o toast da partida sobre o menu, com o timer
        expirando ali e os botões competindo com o menu no
        gamepad. A fila mora na página: volta ao retomar. */}
    {loaded && hudOpen && (<>
      <AchievementToast
        {...panelProps}
        queue={achievementToasts}
        definitions={steamDefinitions}
        onOpenAchievements={() => {
          setReturnedNotice("toast")
          dismissAchievement()
          menuOpeners.onAchievements()
        }}
        onDismiss={dismissAchievement}
      />
      <CodexToast
        {...panelProps}
        queue={codexToasts}
        onOpenCodex={() => {
          // O botão promete o verbete da frente: entrega o id
          // (painel nasce nele) e marca lido, como clicar na
          // lista — abrir sem selecionar obrigava a procurá-lo.
          setReturnedNotice("toast")
          const [entry] = codexToasts
          setCodexEntryId(entry?.id ?? null)
          if (entry) markCodexEntryRead(entry.id)
          dismissToast()
          menuOpeners.onCodex()
        }}
        onDismiss={dismissToast}
      />
    </>)}
  </main>
}
