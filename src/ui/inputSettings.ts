// Remapeamento de controles na UI: consome o contrato desktop
// (desktop/lib/input-settings.cjs via preload window.arcaDesktop).
// A validação de conflito/reservado é do desktop — aqui só
// apresentamos o veredito, nunca aplicamos por conta própria.
// Fora do Electron não há ponte: a tela declara isso, sem fingir
// persistência na web.

import { arrayOrEmpty, isRecord, numberOr, stringOr } from "./record"
import { isEn, t, type Locale, type ShellStringKey } from "./i18n"
import { entries, fromEntries, keys, setOf, split, isTrue, isStr, isNum, len, has, map, join, filter, idx } from "../game/rows"

export type InputDevice = "keyboard" | "gamepad"

/** Dispositivos de remapeamento (enxugar JS): literal uma vez só. */
export const KEYBOARD = "keyboard" as const
export const GAMEPAD = "gamepad" as const

export interface EffectiveBinding {
  keyboard: string | null
  keyboardLabel: string | null
  gamepadButton: number | null
  gamepadLabel: { deck: string; xbox: string } | null
  remapped: boolean
}

export interface CameraInputSettings {
  mouseSensitivity: number
  gamepadSensitivity: number
  invertMouseY: boolean
  invertGamepadY: boolean
  deadzone: number
}

export interface InputSettingsView {
  camera: CameraInputSettings
  effective: Record<string, Record<string, EffectiveBinding>>
}

export interface InputDesktopBridge {
  getInputSettings?: () => Promise<unknown>
  setInputSettings?: (partial: unknown) => Promise<unknown>
  setInputBinding?: (
    setName: string,
    actionName: string,
    device: InputDevice,
    value: string | number | null,
  ) => Promise<unknown>
  resetInputBindings?: (setName?: string, actionName?: string) => Promise<unknown>
}

export function inputDesktopBridge(): InputDesktopBridge | null {
  const candidate = (globalThis as { arcaDesktop?: InputDesktopBridge }).arcaDesktop
  return candidate && typeof candidate.getInputSettings === "function" ? candidate : null
}

/** Rótulos [PT, EN] das ações (desktop/steam/input-actions.cjs).
 * Linhas "id|PT|EN" separadas por ";" (enxugar JS, margem fina). */
const localeIndex = (locale?: Locale) => +isEn(locale)

const labelRows = (rows: string): Record<string, readonly [string, string]> =>
  fromEntries(
    map(split(rows, ";"), row => {
      const [id, pt, en] = split(row, "|")
      return [id, [pt, en]]
    }),
  )

const INPUT_SET_LABELS = labelRows("Gameplay|Jogo|Game;Menu|Menus|Menus")

export function inputSetLabel(setName: string, locale?: Locale): string {
  return INPUT_SET_LABELS[setName]?.[localeIndex(locale)] ?? setName
}

const INPUT_ACTION_LABELS: Record<string, Record<string, readonly [string, string]>> = {
  Gameplay: labelRows(
    "Interact|Interagir|Interact;Cancel|Cancelar / voltar|Cancel / back;Build|Construir / colocar peça|Build / place part;ToggleView|Alternar vista|Toggle view;PrevCategory|Peça / categoria anterior|Previous part / category;NextCategory|Próxima peça / categoria|Next part / category;Run|Correr (alternar)|Run (toggle);CenterCamera|Centralizar câmera|Center camera;Orders|Ordens à família|Family orders;Codex|Códice|Codex;Help|Mapa / ajuda|Map / help;Pause|Pausa / menu|Pause / menu",
  ),
  Menu: labelRows(
    "MenuUp|Para cima|Up;MenuDown|Para baixo|Down;MenuLeft|Para a esquerda|Left;MenuRight|Para a direita|Right;MenuConfirm|Confirmar|Confirm;MenuBack|Voltar|Back;MenuPause|Pausar / retomar|Pause / resume",
  ),
}

export function actionLabel(
  setName: string,
  actionName: string,
  locale?: Locale,
): string {
  return INPUT_ACTION_LABELS[setName]?.[actionName]?.[localeIndex(locale)] ?? actionName
}

/**
 * Rótulo do prompt de interagir (HUD da porta): o binding efetivo do
 * desktop, não "E" fixo — remapear a tecla ou desvinculá-la (só
 * gamepad) muda o prompt junto. Sem ponte (web) vale o padrão da cena.
 */
// Rótulo do binding efetivo num lugar só (enxugar JS): prompt, HUD
// e rodapé do título leem conjunto/ação pela mesma régua.
const bindingLabel = (
  view: InputSettingsView | null,
  set: string,
  action: string,
  fallback: string,
  pad = false,
) => {
  const binding = view?.effective[set]?.[action]
  return !binding
    ? fallback
    : (pad
        ? binding.gamepadLabel?.deck
        : binding.keyboardLabel ?? binding.gamepadLabel?.deck) ?? "—"
}

export function interactPromptLabel(view: InputSettingsView | null): string {
  return view ? bindingLabel(view, "Gameplay", "Interact", "—") : "E"
}

/**
 * Linha de controles e aria da pausa do HUD pelos bindings efetivos:
 * correr/pausar/interagir são remapeáveis no desktop, então a dica não
 * pode mandar Shift/Esc/A fixos. Sem ponte (web) valem os padrões.
 * Ação desvinculada aparece "—", nunca a tecla padrão falsa.
 */
export function hudControlLabels(
  view: InputSettingsView | null,
  locale?: Locale,
): { controlsHint: string; pauseAria: string } {
  const label = (action: string, fallback: string, pad = false) =>
    bindingLabel(view, "Gameplay", action, fallback, pad)
  const pauseBinding = view?.effective.Gameplay?.Pause
  const pause = pauseBinding
    ? join(filter([...setOf([pauseBinding.keyboardLabel, pauseBinding.gamepadLabel?.deck])], Boolean), "/") || "—"
    : "Esc/Start"
  return {
    controlsHint: t(locale, "hud.controls", {
      run: label("Run", "Shift"),
      pause,
      interact: label("Interact", "A", true),
    }),
    pauseAria: t(locale, "hud.pauseAria", { pause }),
  }
}

/**
 * Rodapé do título pelos bindings de menu efetivos: confirmar/voltar/
 * pausar são remapeáveis no desktop, então a dica não pode mandar
 * A/B/Start fixos. Sem ponte (web) valem os padrões; desvinculado "—".
 */
export function titleGamepadHint(
  view: InputSettingsView | null,
  locale?: Locale,
): string {
  const label = (action: string, fallback: string) =>
    bindingLabel(view, "Menu", action, fallback, true)
  return t(locale, "title.footGamepad", {
    confirm: label("MenuConfirm", "A"),
    back: label("MenuBack", "B"),
    pause: label("MenuPause", "Start"),
  })
}

// Voltar/pausar pelos bindings efetivos, não Escape/B/Start fixos:
// Cancel/MenuBack voltam (fecham painel ou pausam, como o B sempre
// fez) e Pause/MenuPause só pausam sem painel (como o Start sempre
// fez). Nos padrões os quatro são Escape e o comportamento é o de
// antes. Ação ausente na view cai no padrão; desvinculada (null)
// nunca volta ao padrão falso. Digitar num campo não dispara tecla
// remapeada (Escape segue valendo, como antes).
// Pares conjunto:ação (enxugar JS): mesma régua, sem repetir nomes.
const BACK_PAUSE = {
  back: "Gameplay:Cancel,Menu:MenuBack",
  pause: "Gameplay:Pause,Menu:MenuPause",
}

function bound<T>(
  view: InputSettingsView | null,
  pairs: string,
  pick: (binding: EffectiveBinding) => T | null,
  fallback: T,
): (T | null)[] {
  return map(split(pairs, ","), pair => {
    const [set, action] = split(pair, ":")
    const binding = view?.effective[set]?.[action]
    return binding ? pick(binding) : fallback
  })
}

export function backPauseKeyboardAction(
  view: InputSettingsView | null,
  code: string,
  panelOpen: boolean,
  editable = false,
): "back" | "pause" | null {
  if (editable && code !== "Escape") return null
  const codes = (kind: "back" | "pause") =>
    bound(view, BACK_PAUSE[kind], b => b.keyboard, "Escape")
  if (has(codes("back"), code)) return "back"
  return !panelOpen && has(codes("pause"), code) ? "pause" : null
}

/**
 * Botões efetivos de confirmar/voltar/pausar (gamepad). Voltar/
 * pausar leem os dois conjuntos, como o teclado: Cancel/Pause
 * (Gameplay) remapeados no controle valem junto de MenuBack/
 * MenuPause (Menu) — antes só o Menu era lido e remapear o
 * Gameplay no gamepad não fazia nada, apesar de o HUD anunciar
 * o botão de Pause. Desvincular um conjunto não desliga o outro.
 */
export function menuGamepadButtons(view: InputSettingsView | null): {
  confirm: number | null
  back: (number | null)[]
  start: (number | null)[]
} {
  const buttons = (kind: "back" | "pause", fallback: number) =>
    [...setOf(bound(view, BACK_PAUSE[kind], b => b.gamepadButton, fallback))]
  return {
    confirm: bound(view, "Menu:MenuConfirm", b => b.gamepadButton, 0)[0],
    back: buttons("back", 1),
    start: buttons("pause", 9),
  }
}

/**
 * Painéis do gameplay pelas ações declaradas Orders/Codex/Help/
 * Build/ToggleView (O/C/H/clique/V, d-pad ↑/↓/View/X/Y):
 * remapeáveis no desktop, mas nada consumia — apertar não fazia
 * nada. Ajuda é "Mapa / ajuda" e ToggleView alterna a vista:
 * as duas são a Planta. Build abre a Obra (clique não é código
 * de tecla: no teclado só vale remapeado). Ação ausente na view
 * cai no padrão; desvinculada (null) nunca volta ao padrão falso.
 */
// Ação:painel:tecla:botão uma vez só (enxugar JS).
const PANEL_ACTIONS = "Orders:orders:KeyO:12,Codex:codex:KeyC:13,Help:plan:KeyH:8,Build:work:MouseLeft:2,ToggleView:view:KeyV:3"
export type GameplayPanelAction = "orders" | "codex" | "plan" | "work" | "view"

const panelBindings = <T>(
  view: InputSettingsView | null,
  pick: (binding: EffectiveBinding) => T | null,
  fallback: (row: string[]) => T,
  rows = PANEL_ACTIONS,
  set = "Gameplay",
) => map(split(rows, ","), row => {
  const parts = split(row, ":")
  const binding = view?.effective[set]?.[parts[0]]
  return [parts[1], binding ? pick(binding) : fallback(parts)] as const
})

// Tecla/botões efetivos de um conjunto de linhas, uma vez só
// p/ painéis, categoria e direções do menu (enxugar JS).
const actionBindings = <A extends string>(rows: string, set?: string) => ({
  keyboard: (view: InputSettingsView | null, code: string): A | null =>
    (panelBindings(view, b => b.keyboard, row => row[2], rows, set)
      .find(([, boundCode]) => boundCode === code)?.[0] as A) ?? null,
  buttons: (view: InputSettingsView | null): Record<A, number | null> =>
    fromEntries(panelBindings(view, b => b.gamepadButton, row => +row[3], rows, set)) as
      Record<A, number | null>,
})

const panelActionBindings = actionBindings<GameplayPanelAction>(PANEL_ACTIONS)
export const gameplayPanelKeyboardAction = panelActionBindings.keyboard
/** Botões efetivos dos painéis do gameplay (gamepad). */
export const gameplayPanelGamepadButtons = panelActionBindings.buttons

/**
 * Prev/NextCategory (LB/RB; roda no teclado, que não é código de
 * tecla — só remapeado dispara): ciclam a categoria do painel
 * aberto (filtro do códice/diário, pavimento da planta). Sem
 * categoria na tela, nada acontece — não há peça p/ ciclar.
 */
export type CategoryAction = "prevCategory" | "nextCategory"
const categoryActionBindings = actionBindings<CategoryAction>(
  "PrevCategory:prevCategory:MouseWheelDown:4,NextCategory:nextCategory:MouseWheelUp:5",
)
export const categoryKeyboardAction = categoryActionBindings.keyboard
/** Botões efetivos de categoria anterior/próxima (gamepad). */
export const categoryGamepadButtons = categoryActionBindings.buttons

/**
 * MenuUp/Down/Left/Right (setas/d-pad): declaradas e remapeáveis,
 * mas a navegação lia o d-pad fixo e seta no teclado não navegava
 * menu nenhum — remapear era promessa vazia e desvincular não
 * desligava. O analógico esquerdo segue fora (não remapeável).
 */
export type MenuDirection = "up" | "down" | "left" | "right"
const menuDirectionBindings = actionBindings<MenuDirection>(
  "MenuUp:up:ArrowUp:12,MenuDown:down:ArrowDown:13,MenuLeft:left:ArrowLeft:14,MenuRight:right:ArrowRight:15",
  "Menu",
)
export const menuDirectionKeyboardAction = menuDirectionBindings.keyboard
/** Botões efetivos das direções do menu (gamepad). */
export const menuDirectionGamepadButtons = menuDirectionBindings.buttons

/**
 * MenuConfirm (Enter/A): declarada e remapeável, mas o teclado
 * só confirmava pelo Enter nativo do botão focado — remapear
 * não confirmava nada e desvincular não desligava. Sem ponte
 * vale Enter; desvinculada nunca volta ao padrão falso (a
 * página suprime o Enter nativo no menu nesse caso).
 */
export function menuConfirmKeyboardAction(
  view: InputSettingsView | null,
  code: string,
): boolean {
  return bound(view, "Menu:MenuConfirm", b => b.keyboard, "Enter")[0] === code
}

function parseBinding(raw: unknown): EffectiveBinding | null {
  if (!isRecord(raw)) return null
  const label = isRecord(raw.gamepadLabel) ? raw.gamepadLabel : null
  const str = (value: unknown) => stringOr(value, null)
  return {
    keyboard: str(raw.keyboard),
    keyboardLabel: str(raw.keyboardLabel),
    gamepadButton:
      isNum(raw.gamepadButton) ? raw.gamepadButton : null,
    gamepadLabel:
      label && isStr(label.deck) && isStr(label.xbox)
        ? { deck: label.deck, xbox: label.xbox }
        : null,
    remapped: isTrue(raw.remapped),
  }
}

/** Valida a view do desktop ({ settings: { camera }, effective }). */
export function parseInputSettingsView(raw: unknown): InputSettingsView | null {
  if (!isRecord(raw) || !isRecord(raw.effective)) return null
  const settings = isRecord(raw.settings) ? raw.settings : {}
  const cam = isRecord(settings.camera) ? settings.camera : {}
  const num = numberOr
  const effective: InputSettingsView["effective"] = {}
  for (const [setName, actions] of entries(raw.effective)) {
    if (!isRecord(actions)) continue
    effective[setName] = {}
    for (const [actionName, binding] of entries(actions)) {
      const parsed = parseBinding(binding)
      if (parsed) effective[setName][actionName] = parsed
    }
  }
  if (!len(keys(effective))) return null
  return {
    camera: {
      mouseSensitivity: num(cam.mouseSensitivity, 1),
      gamepadSensitivity: num(cam.gamepadSensitivity, 1),
      invertMouseY: isTrue(cam.invertMouseY),
      invertGamepadY: isTrue(cam.invertGamepadY),
      deadzone: num(cam.deadzone, 0.18),
    },
    effective,
  }
}

/** Mensagem do veredito do desktop no idioma (conflito nunca aplica). */
export function bindingReasonLabel(
  setName: string,
  reason: string | null | undefined,
  conflicts: string[] | undefined,
  locale?: Locale,
): string {
  if (reason === "conflict") {
    const names = map(conflicts ?? [], name => actionLabel(setName, name, locale))
    return len(names)
      ? t(locale, "remap.conflict", { names: join(names, ", ") })
      : t(locale, "remap.conflictUnknown")
  }
  // Pares motivo|sufixo (enxugar JS): mesma chave de sempre.
  const pairs =
    split("reserved|reserved|invalid-code|invalidCode|invalid-button|invalidButton|not-remappable|notRemappable", "|")
  const at = idx(pairs, reason ?? "")
  return t(locale, `remap.${at < 0 ? "refused" : pairs[at + 1]}` as ShellStringKey)
}

export interface BindingOutcome {
  view: InputSettingsView | null
  error: string | null
}

// Desfecho único da ponte (Agente 3): chama, parseia a vista e traduz
// falha em mensagem; `verdict` lê o retorno cru (recusa do desktop).
// Chamadas serializadas numa fila só: remapear e fechar as
// configurações em seguida faz a página reler os bindings — sem
// fila, a leitura podia voltar com a vista anterior à gravação
// pendente e voltar/pausar seguiam no binding velho; slider de
// câmera idem, resposta fora de ordem revertia o valor arrastado.
let bridgeQueue: Promise<BindingOutcome> | null = null
function bridgeOutcome(
  run: () => Promise<unknown>,
  error: string,
  verdict?: (raw: unknown) => string | null,
): Promise<BindingOutcome> {
  const outcome = (bridgeQueue ?? Promise.resolve(null)).then(async () => {
    try {
      const raw = await run()
      return { view: parseInputSettingsView(raw), error: verdict?.(raw) ?? null }
    } catch {
      return { view: null, error }
    }
  })
  bridgeQueue = outcome
  return outcome
}

// Chamada da ponte num lugar só (enxugar JS): sem método, desfecho
// declarado sem chamar; com método, entra na fila serializada.
// `missing`/`error` são sufixos de chave remap.* no idioma da página.
function bridgeCall(
  method: keyof InputDesktopBridge,
  bridge: InputDesktopBridge | null,
  locale: Locale | undefined,
  missing: string | null,
  error: string,
  args: unknown[] = [],
  verdict?: (raw: unknown) => string | null,
): Promise<BindingOutcome> {
  const fn = bridge?.[method] as
    | ((...args: unknown[]) => Promise<unknown>)
    | undefined
  const text = (suffix: string) =>
    t(locale, `remap.${suffix}` as ShellStringKey)
  return fn
    ? bridgeOutcome(() => fn.apply(bridge, args), text(error), verdict)
    : Promise.resolve({
        view: null,
        error: missing ? text(missing) : null,
      })
}

export function loadInputSettings(
  bridge: InputDesktopBridge | null = inputDesktopBridge(),
  locale?: Locale,
): Promise<BindingOutcome> {
  return bridgeCall("getInputSettings", bridge, locale, null, "loadError")
}

export function applyInputBinding(
  setName: string,
  actionName: string,
  device: InputDevice,
  value: string | number | null,
  bridge: InputDesktopBridge | null = inputDesktopBridge(),
  locale?: Locale,
): Promise<BindingOutcome> {
  return bridgeCall(
    "setInputBinding", bridge, locale, "noBridge", "saveError",
    [setName, actionName, device, value],
    raw =>
      isRecord(raw) && raw.ok === false
        ? bindingReasonLabel(
            setName,
            stringOr(raw.reason, null),
            filter(arrayOrEmpty(raw.conflicts), (c): c is string => isStr(c)),
            locale,
          )
        : null,
  )
}

export function resetInputBindings(
  setName?: string,
  actionName?: string,
  bridge: InputDesktopBridge | null = inputDesktopBridge(),
  locale?: Locale,
): Promise<BindingOutcome> {
  return bridgeCall(
    "resetInputBindings", bridge, locale, "noBridge", "resetError",
    [setName, actionName],
  )
}

export function applyCameraSettings(
  camera: Partial<CameraInputSettings>,
  bridge: InputDesktopBridge | null = inputDesktopBridge(),
  locale?: Locale,
): Promise<BindingOutcome> {
  return bridgeCall(
    "setInputSettings", bridge, locale, "cameraNoBridge",
    "cameraSaveError", [{ camera }],
  )
}

// Enquanto a tela captura tecla/botão, navegação por gamepad e o Esc
// global ficam suspensos: o botão apertado é o binding, não um comando.
let captureActive = false
export function setInputCaptureActive(active: boolean): void {
  captureActive = active
}
export function isInputCaptureActive(): boolean {
  return captureActive
}
