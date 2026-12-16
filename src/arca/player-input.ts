/**
 * Entrada do jogador (rodada 9, frente 2): câmera e gamepad no
 * gameplay, seguindo o contrato do desktop
 * (desktop/lib/input-settings.cjs + desktop/steam/input-actions.cjs,
 * docs/STEAM.md "Controles Steam Deck / gamepad" e "Acessibilidade
 * de entrada").
 *
 * Núcleo puro e sem Three.js/DOM: a cena/UI passa as configurações
 * por props (padrão neutro abaixo) e o estado bruto do gamepad
 * standard; este módulo devolve ações nomeadas (Move, Camera,
 * Interact, Run, CenterCamera, ZoomIn/ZoomOut) já com zona morta
 * radial reescalada, sensibilidade por dispositivo e inverter Y.
 * Nada emula teclado: fora da Steam lê-se a Gamepad API com o mesmo
 * mapa standard do layout oficial.
 *
 * Zero alocação por frame: estado e saída são objetos reutilizáveis
 * mutados no lugar (a única alocação é a do próprio navegador em
 * navigator.getGamepads(), fora daqui).
 */

/** Configuração de câmera — mesmo formato do contrato desktop. */
export interface PlayerCameraSettings {
  /** 0,2–2× (mesma faixa do ajuste que a UI já persiste). */
  mouseSensitivity: number
  /** 0,2–2×. */
  gamepadSensitivity: number
  invertMouseY: boolean
  invertGamepadY: boolean
  /** Zona morta radial dos analógicos, 0,05–0,4. */
  deadzone: number
}

/**
 * Padrão neutro travado: sensibilidade 1× nos dois dispositivos,
 * sem inverter Y e zona morta 0,18 do contrato do Deck. Sem props,
 * o comportamento é o de antes desta rodada (mouse 1×) + gamepad
 * com a zona morta do contrato.
 */
export const DEFAULT_PLAYER_CAMERA_SETTINGS: Readonly<PlayerCameraSettings> =
  Object.freeze({
    mouseSensitivity: 1,
    gamepadSensitivity: 1,
    invertMouseY: false,
    invertGamepadY: false,
    deadzone: 0.18,
  })

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

/**
 * Normaliza props parciais/inválidas para o contrato, mutando `out`
 * (sem alocar). Campo ausente ou inválido cai no padrão neutro —
 * mesma regra do normalizeInputSettings do desktop.
 */
export function normalizePlayerCameraSettings(
  raw: Partial<PlayerCameraSettings> | null | undefined,
  out: PlayerCameraSettings,
): PlayerCameraSettings {
  const d = DEFAULT_PLAYER_CAMERA_SETTINGS
  out.mouseSensitivity = clampNumber(raw?.mouseSensitivity, 0.2, 2, d.mouseSensitivity)
  out.gamepadSensitivity = clampNumber(raw?.gamepadSensitivity, 0.2, 2, d.gamepadSensitivity)
  out.invertMouseY = raw?.invertMouseY === true
  out.invertGamepadY = raw?.invertGamepadY === true
  out.deadzone = clampNumber(raw?.deadzone, 0.05, 0.4, d.deadzone)
  return out
}

export interface CameraDelta { dx: number; dy: number }

/**
 * Contrato de aplicação da câmera (espelho do applyCameraDelta do
 * desktop): delta bruto × sensibilidade do dispositivo, Y com sinal
 * trocado se invertido. Escreve em `out`, sem alocar.
 */
export function applyPlayerCameraDelta(
  settings: PlayerCameraSettings,
  device: "mouse" | "gamepad",
  dx: number,
  dy: number,
  out: CameraDelta,
): CameraDelta {
  const sensitivity = device === "gamepad"
    ? settings.gamepadSensitivity
    : settings.mouseSensitivity
  const invert = device === "gamepad" ? settings.invertGamepadY : settings.invertMouseY
  out.dx = (Number.isFinite(dx) ? dx : 0) * sensitivity
  out.dy = (invert ? -1 : 1) * (Number.isFinite(dy) ? dy : 0) * sensitivity
  return out
}

/**
 * Zona morta radial com reescala do restante (regra do contrato):
 * dentro da zona é zero; fora, a magnitude útil vai de 0 a 1 sem
 * salto na borda. Escreve em `out`, sem alocar.
 */
export function applyRadialDeadzone(
  x: number,
  y: number,
  deadzone: number,
  out: CameraDelta,
): CameraDelta {
  const dz = clampNumber(deadzone, 0, 0.95, DEFAULT_PLAYER_CAMERA_SETTINGS.deadzone)
  const ax = Number.isFinite(x) ? x : 0
  const ay = Number.isFinite(y) ? y : 0
  const magnitude = Math.hypot(ax, ay)
  if (magnitude <= dz || magnitude === 0) {
    out.dx = 0
    out.dy = 0
    return out
  }
  const scaled = Math.min(1, (magnitude - dz) / (1 - dz)) / magnitude
  out.dx = ax * scaled
  out.dy = ay * scaled
  return out
}

/**
 * Bindings discretos das ações de gameplay que este módulo lê.
 * Índices do standard mapping / KeyboardEvent.code, iguais aos
 * defaults do contrato desktop; null desvincula a ação. A UI pode
 * passar os bindings efetivos do remapeamento por props.
 */
export interface PlayerInputBindings {
  interactKeyboard: string | null
  runKeyboard: string | null
  centerCameraKeyboard: string | null
  interactGamepadButton: number | null
  runGamepadButton: number | null
  centerCameraGamepadButton: number | null
}

export const DEFAULT_PLAYER_INPUT_BINDINGS: Readonly<PlayerInputBindings> =
  Object.freeze({
    interactKeyboard: "KeyE",
    runKeyboard: "ShiftLeft",
    // Sem tecla padrão (contrato desktop: KeyC é o Códice); quem
    // remapear CenterCamera nas configurações passa a valer no jogo
    // — antes o binding de teclado era descartado e só o R3 lia.
    centerCameraKeyboard: null,
    interactGamepadButton: 0, // A — Interact
    runGamepadButton: 10, // L3 — Run (toggle, decisão da rodada 7)
    centerCameraGamepadButton: 11, // R3 — CenterCamera
  })

export function normalizePlayerInputBindings(
  raw: Partial<PlayerInputBindings> | null | undefined,
  out: PlayerInputBindings,
): PlayerInputBindings {
  const d = DEFAULT_PLAYER_INPUT_BINDINGS
  const code = (value: string | null | undefined, fallback: string | null) =>
    value === null || (typeof value === "string" && value.length > 0) ? value : fallback
  const button = (value: number | null | undefined, fallback: number | null) =>
    value === null || (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 16)
      ? value
      : fallback
  out.interactKeyboard = code(raw?.interactKeyboard, d.interactKeyboard)
  out.runKeyboard = code(raw?.runKeyboard, d.runKeyboard)
  out.centerCameraKeyboard = code(
    raw?.centerCameraKeyboard, d.centerCameraKeyboard)
  out.interactGamepadButton = button(raw?.interactGamepadButton, d.interactGamepadButton)
  out.runGamepadButton = button(raw?.runGamepadButton, d.runGamepadButton)
  out.centerCameraGamepadButton = button(
    raw?.centerCameraGamepadButton, d.centerCameraGamepadButton)
  return out
}

/**
 * Alvo editável de teclado (Agente 1): digitar num campo (nome do
 * save, busca do códice) nunca é comando de gameplay. Estrutural,
 * sem depender de HTMLElement — testável fora do navegador.
 */
export function isEditableKeyboardTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false
  const node = target as { tagName?: unknown; isContentEditable?: unknown }
  return node.isContentEditable === true
    || (typeof node.tagName === "string"
      && /^(INPUT|SELECT|TEXTAREA)$/.test(node.tagName))
}

/**
 * Atalho do sistema/navegador (Agente 1): Ctrl/Cmd/Alt + tecla é
 * comando do navegador (Ctrl+D, Alt+seta, AltGr digitando), nunca
 * gameplay — sem a guarda, Ctrl+E abria a porta/pregava e o
 * preventDefault das teclas de movimento roubava o atalho. A
 * própria tecla modificadora remapeada p/ uma ação vale: Run em
 * ControlLeft chega com ctrlKey e code "ControlLeft". Shift fica
 * fora: é o Run padrão e acompanha o WASD.
 */
export function hasShortcutModifier(event: {
  code: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
}): boolean {
  return Boolean(
    (event.ctrlKey && !event.code.startsWith("Control"))
    || (event.metaKey && !event.code.startsWith("Meta"))
    || (event.altKey && !event.code.startsWith("Alt")),
  )
}

/**
 * Interact de teclado vale p/ TODOS os sítios (Agente 1): porta,
 * pregação e challon leem o mesmo binding efetivo — remapear p/ F
 * (ou desvincular) vale nos três, e repeat/campo editável/atalho
 * não disparam. Antes pregação/challon ouviam "KeyE" fixo na cena.
 */
type DiscreteKeyboardEvent = {
  code: string
  repeat?: boolean
  target?: unknown
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
}

function isDiscreteKeyboardEvent(
  bound: string | null,
  event: DiscreteKeyboardEvent,
): boolean {
  return bound !== null
    && event.code === bound
    && !event.repeat
    && !hasShortcutModifier(event)
    && !isEditableKeyboardTarget(event.target)
}

export function isInteractKeyboardEvent(
  bindings: PlayerInputBindings,
  event: DiscreteKeyboardEvent,
): boolean {
  return isDiscreteKeyboardEvent(bindings.interactKeyboard, event)
}

/**
 * CenterCamera de teclado (Agente 1): mesma régua do Interact —
 * remapeado vale, desvinculado (padrão) nunca dispara, repeat/
 * campo editável/atalho não centralizam. Antes só o R3 do gamepad
 * centralizava e a tecla remapeada nas configurações era morta.
 */
export function isCenterCameraKeyboardEvent(
  bindings: PlayerInputBindings,
  event: DiscreteKeyboardEvent,
): boolean {
  return isDiscreteKeyboardEvent(bindings.centerCameraKeyboard, event)
}

/** Teclas de movimento/correr fixas (WASD, setas, Shift). */
export const PLAYER_MOVEMENT_KEYS: readonly string[] = [
  "KeyW", "KeyA", "KeyS", "KeyD",
  "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight",
  "ShiftLeft", "ShiftRight",
]

/**
 * Tecla de movimento só entra no conjunto segurado fora da pausa
 * (Agente 1): WASD/setas apertados navegando o menu de pausa não
 * podem andar com o Noé ao retomar — o gamepad já congelava as
 * bordas na pausa, o teclado não. Tecla segurada através da pausa
 * volta pelo repeat do sistema ao retomar. Campo editável nunca
 * é movimento; Run remapeado vale igual às fixas.
 */
export function isMovementKeyboardEvent(
  bindings: PlayerInputBindings,
  event: {
    code: string
    target?: unknown
    ctrlKey?: boolean
    metaKey?: boolean
    altKey?: boolean
  },
  paused: boolean,
): boolean {
  return !paused
    && !hasShortcutModifier(event)
    && !isEditableKeyboardTarget(event.target)
    && (PLAYER_MOVEMENT_KEYS.includes(event.code)
      || event.code === bindings.runKeyboard)
}

/** Subconjunto estrutural de Gamepad (testável sem navegador). */
export interface GameplayGamepadLike {
  buttons: ReadonlyArray<{ pressed: boolean; value?: number }>
  axes: ReadonlyArray<number>
  connected?: boolean
  mapping?: string
}

/**
 * Escolhe o gamepad do gameplay (Agente 1): o contrato lê índices
 * do standard mapping, então um periférico conectado sem esse
 * mapeamento (volante, manche, controle genérico) na frente da
 * lista não pode roubar os controles de um gamepad standard
 * presente. Sem nenhum standard, vale o primeiro conectado —
 * mesmo comportamento de antes p/ navegador que não declara
 * mapeamento. Cena e Noé usam esta mesma seleção, senão Interact
 * dos sítios e movimento podiam ler dispositivos diferentes.
 */
export function selectGameplayGamepad<T extends GameplayGamepadLike>(
  pads: ReadonlyArray<T | null | undefined> | null | undefined,
): T | null {
  if (!pads) return null
  let fallback: T | null = null
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i]
    if (!pad || pad.connected === false) continue
    if (pad.mapping === "standard") return pad
    fallback ??= pad
  }
  return fallback
}

/**
 * Ações nomeadas de gameplay lidas do gamepad num frame.
 * Move/Camera já vêm com zona morta; Camera já vem com
 * sensibilidade e inverter Y aplicados (unidade: deflexão −1..1
 * escalada, o chamador multiplica pela velocidade angular).
 * Botões discretos são por borda de subida, nunca repetem por frame.
 */
export interface GameplayGamepadState {
  /** Move: x = direita, y = frente (analógico p/ cima é frente). */
  moveX: number
  moveY: number
  /** Magnitude analógica 0..1 do Move (velocidade proporcional). */
  moveMagnitude: number
  /** Camera: x = direita, y = baixo positivo (como o delta do mouse). */
  cameraX: number
  cameraY: number
  /** ZoomIn − ZoomOut dos gatilhos analógicos, −1..1. */
  zoom: number
  /** Interact (A) na borda de subida deste frame. */
  interactPressed: boolean
  /** CenterCamera (R3) na borda de subida deste frame. */
  centerCameraPressed: boolean
  /** Run (L3) alternado: estado corrente do toggle. */
  running: boolean
  /** Há gamepad conectado lido neste frame. */
  connected: boolean
  // Memória de borda (não é saída p/ o chamador).
  prevInteract: boolean
  prevRun: boolean
  prevCenterCamera: boolean
}

export function createGameplayGamepadState(): GameplayGamepadState {
  return {
    moveX: 0, moveY: 0, moveMagnitude: 0,
    cameraX: 0, cameraY: 0, zoom: 0,
    interactPressed: false, centerCameraPressed: false,
    running: false, connected: false,
    prevInteract: false, prevRun: false, prevCenterCamera: false,
  }
}

const scratchStick: CameraDelta = { dx: 0, dy: 0 }

function buttonPressed(pad: GameplayGamepadLike, index: number | null): boolean {
  return index !== null && pad.buttons[index]?.pressed === true
}

function triggerValue(pad: GameplayGamepadLike, index: number): number {
  const button = pad.buttons[index]
  if (!button) return 0
  const value = typeof button.value === "number" && Number.isFinite(button.value)
    ? button.value
    : button.pressed ? 1 : 0
  return Math.min(1, Math.max(0, value))
}

/**
 * Lê um frame do gamepad standard para as ações nomeadas, mutando
 * `state` no lugar. Sem gamepad (ou desconectado no meio): tudo
 * neutro e toggle de correr desligado — o Noé nunca anda sozinho.
 * `paused` congela as bordas: botão segurado durante a pausa não
 * dispara ao retomar (a memória de borda acompanha o botão físico).
 */
export function readGameplayGamepad(
  pad: GameplayGamepadLike | null | undefined,
  settings: PlayerCameraSettings,
  bindings: PlayerInputBindings,
  paused: boolean,
  state: GameplayGamepadState,
): GameplayGamepadState {
  if (!pad) {
    state.moveX = 0
    state.moveY = 0
    state.moveMagnitude = 0
    state.cameraX = 0
    state.cameraY = 0
    state.zoom = 0
    state.interactPressed = false
    state.centerCameraPressed = false
    state.running = false
    state.connected = false
    state.prevInteract = false
    state.prevRun = false
    state.prevCenterCamera = false
    return state
  }
  state.connected = true

  // Move (analógico esquerdo, axes 0/1) com zona morta radial.
  applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, settings.deadzone, scratchStick)
  state.moveX = scratchStick.dx
  state.moveY = -scratchStick.dy // p/ cima no analógico = frente
  state.moveMagnitude = Math.min(1, Math.hypot(state.moveX, state.moveY))

  // Camera (analógico direito, axes 2/3): zona morta, depois
  // sensibilidade/inverter Y do dispositivo.
  applyRadialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, settings.deadzone, scratchStick)
  applyPlayerCameraDelta(settings, "gamepad", scratchStick.dx, scratchStick.dy, scratchStick)
  state.cameraX = scratchStick.dx
  state.cameraY = scratchStick.dy

  // ZoomIn (RT, button 7) − ZoomOut (LT, button 6), analógicos.
  state.zoom = triggerValue(pad, 7) - triggerValue(pad, 6)

  const interact = buttonPressed(pad, bindings.interactGamepadButton)
  const run = buttonPressed(pad, bindings.runGamepadButton)
  const center = buttonPressed(pad, bindings.centerCameraGamepadButton)
  state.interactPressed = !paused && interact && !state.prevInteract
  state.centerCameraPressed = !paused && center && !state.prevCenterCamera
  if (!paused && run && !state.prevRun) state.running = !state.running
  state.prevInteract = interact
  state.prevRun = run
  state.prevCenterCamera = center
  if (paused) {
    state.moveX = 0
    state.moveY = 0
    state.moveMagnitude = 0
    state.cameraX = 0
    state.cameraY = 0
    state.zoom = 0
  }
  return state
}

/** Velocidade angular da câmera no gamepad (rad/s em deflexão total, antes da sensibilidade já aplicada na leitura). */
export const GAMEPAD_CAMERA_RAD_PER_SEC = 2.4

/**
 * Delta angular (theta/phi do offset esférico da câmera) de um
 * frame de Camera do gamepad. Mesma convenção do arrastar do
 * mouse no OrbitControls: direita diminui theta, baixo diminui
 * phi. Escreve em `out` ({dx: dTheta, dy: dPhi}), sem alocar.
 */
export function gamepadCameraAngularDelta(
  state: GameplayGamepadState,
  dt: number,
  out: CameraDelta,
): CameraDelta {
  const step = GAMEPAD_CAMERA_RAD_PER_SEC * (Number.isFinite(dt) ? Math.max(0, dt) : 0)
  out.dx = -state.cameraX * step
  out.dy = -state.cameraY * step
  return out
}

/**
 * Delta angular do arrastar do mouse/toque, idêntico ao
 * OrbitControls (2π × delta / altura do canvas), já com
 * sensibilidade e inverter Y do mouse aplicados.
 */
export function mouseCameraAngularDelta(
  settings: PlayerCameraSettings,
  dxPixels: number,
  dyPixels: number,
  viewportHeight: number,
  out: CameraDelta,
): CameraDelta {
  applyPlayerCameraDelta(settings, "mouse", dxPixels, dyPixels, out)
  const scale = viewportHeight > 0 ? (2 * Math.PI) / viewportHeight : 0
  out.dx = -out.dx * scale
  out.dy = -out.dy * scale
  return out
}
