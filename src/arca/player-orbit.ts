import { MathUtils, Vector3, type Camera, type PerspectiveCamera } from "three"
import { clamp } from "./player-math"

/**
 * Órbita enxuta (Agente 1, enxugamento de JS): substitui o
 * OrbitControls do three/examples (~38 KB de fonte) pelo subconjunto
 * que o jogo realmente usa — alvo, limites de distância/polar,
 * arrastar p/ girar (câmera da arca), pan com botão direito, roda e
 * pinça p/ zoom, damping e lookAt. O jogador já tinha rotação/zoom
 * próprios (player-input + delta pendente no NoePlayer); o
 * OrbitControls só restava p/ roda/pinça/limites/lookAt. Mesma
 * convenção de sinais: arrastar p/ direita diminui theta, p/ baixo
 * diminui phi (como o OrbitControls e o mouseCameraAngularDelta).
 * Sem autoRotate, teclas, raycast nem eventos de change — nada disso
 * era usado. Nenhum comportamento de câmera é cortado.
 */

export interface OrbitPointer {
  x: number
  y: number
  button: number
}

/**
 * Arrasto de um ponteiro só (câmera do jogador, Agente 1): o segundo
 * dedo cancela o arrasto e deixa a pinça de zoom com a órbita — mas,
 * quando um dedo da pinça levanta, o que ficou precisa retomar o
 * arrasto da coordenada onde está. Sem retomar, o dedo restante
 * movia e nada girava até soltar e pressionar de novo. As coordenadas
 * de todos os ponteiros são acompanhadas mesmo sem arrastar, então a
 * retomada não pula. Terceiro dedo segue a mesma régua: só retoma
 * quando sobra um.
 */
export class SinglePointerDrag {
  private pointers = new Map<number, { x: number; y: number }>()
  private dragId: number | null = null

  down(pointerId: number, x: number, y: number) {
    if (this.pointers.has(pointerId)) return
    this.pointers.set(pointerId, { x, y })
    this.dragId = this.pointers.size === 1 ? pointerId : null
  }

  /** Delta do arrasto vigente; null se este ponteiro não arrasta. */
  move(
    pointerId: number, x: number, y: number,
  ): { dx: number; dy: number } | null {
    const prev = this.pointers.get(pointerId)
    if (!prev) return null
    const dx = x - prev.x
    const dy = y - prev.y
    prev.x = x
    prev.y = y
    return this.dragId === pointerId ? { dx, dy } : null
  }

  up(pointerId: number) {
    if (!this.pointers.delete(pointerId)) return
    if (this.dragId === pointerId) this.dragId = null
    if (this.dragId === null && this.pointers.size === 1) {
      this.dragId = [...this.pointers.keys()][0]
    }
  }

  clear() {
    this.pointers.clear()
    this.dragId = null
  }
}

/** Delta angular de um arrasto (convenção OrbitControls). */
export function orbitDragDelta(
  dx: number, dy: number, height: number,
): { theta: number; phi: number } {
  const scale = height > 0 ? (2 * Math.PI) / height : 0
  return { theta: -dx * scale, phi: -dy * scale }
}

/**
 * Fator de zoom da roda (Agente 1): um passo clássico de 100 px
 * segue 0,95 (OrbitControls), mas proporcional à magnitude — o
 * trackpad manda dezenas de eventos de poucos px e, com fator fixo
 * por evento, o zoom disparava até o limite num gesto só. Linhas
 * (deltaMode 1, Firefox: 3 por passo) normalizam p/ ~100 px/passo;
 * página (2) e giros enormes travam em 3 passos por evento.
 */
export function orbitWheelScale(deltaY: number, deltaMode = 0): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 1
  const px = deltaY * (deltaMode === 1 ? 33 : deltaMode === 2 ? 100 : 1)
  const steps = clamp(px / 100, -3, 3)
  return Math.pow(0.95, -steps)
}

/**
 * Distância da câmera sob obstrução (Agente 1): entrar é imediato —
 * parede entre alvo e câmera puxa a câmera p/ antes dela no mesmo
 * frame, nunca clipa. Sair é amortecido: quando a obstrução some
 * (virar a esquina da arca, sair do recinto), a câmera volta à
 * distância desejada em ~0,5 s em vez de pular num frame só.
 * `current` é a distância aplicada no frame anterior, `desired` a
 * do zoom/órbita e `obstruction` a do primeiro hit do raio (null =
 * caminho livre); margem de 0,25 m e piso de 0,15 m como antes.
 * Zoom p/ dentro (desired menor) também é imediato; pausado
 * (dt 0) congela a volta, mas nunca segura a câmera dentro da parede.
 */
export function cameraObstructionDistance(
  current: number,
  desired: number,
  obstruction: number | null,
  dt: number,
): number {
  const limit = obstruction === null
    ? desired
    : Math.min(desired, Math.max(0.15, obstruction - 0.25))
  if (limit <= current) return limit
  if (!(dt > 0)) return current
  const next = current + (limit - current) * (1 - Math.exp(-dt * 6))
  return limit - next < 0.01 ? limit : next
}

/** FOV base da câmera do jogador (graus). */
export const PLAYER_CAMERA_FOV = 55

/**
 * FOV de corrida (Agente 1): andar e parado mantêm o FOV base
 * exato; só acima do passo de caminhada (3 m/s) o campo abre, até
 * +3,5° na corrida cheia (6 m/s), em smoothstep p/ não ter degrau
 * ao cruzar o limiar. A abertura é a sensação de velocidade que a
 * poeira sozinha não dá atravessando o vale/arca de 135 m — sutil
 * de propósito (terceira pessoa, tom sóbrio, sem enjoo). Quem chama
 * passa a velocidade real já suavizada (motion.speed), então
 * encostar na parede fecha o FOV junto com o corpo. Amortecimento
 * exponencial ~2,8/s: abre em ~0,7 s de corrida e fecha ao parar,
 * sem pulsar a cada passo; pausa (dt 0) congela, velocidade
 * inválida volta ao base. Assenta exato no alvo p/ o chamador só
 * recalcular a projeção quando o valor muda.
 */
export function playerCameraFov(
  current: number,
  speed: number,
  dt: number,
): number {
  const from = Number.isFinite(current) ? current : PLAYER_CAMERA_FOV
  if (!(dt > 0)) return from
  const t = Number.isFinite(speed)
    ? clamp((speed - 3.2) / (6 - 3.2), 0, 1)
    : 0
  const target = PLAYER_CAMERA_FOV + 3.5 * t * t * (3 - 2 * t)
  const next = from + (target - from) * (1 - Math.exp(-dt * 2.8))
  return Math.abs(target - next) < 0.01 ? target : next
}

export class LeanOrbitControls {
  target = new Vector3()
  minDistance = 0
  maxDistance = Infinity
  minPolarAngle = 0
  maxPolarAngle = Math.PI
  enablePan = true
  enableRotate = true
  /**
   * Entrada do jogador ligada (Agente 1): pausado desliga roda,
   * arrasto e pinça sem desligar update() — a câmera continua
   * seguindo o alvo e respeitando limites, mas nenhum gesto atrás
   * do menu de pausa muda ângulo/zoom p/ o retorno ao jogo.
   */
  private _enabled = true
  get enabled() { return this._enabled }
  set enabled(value: boolean) {
    this._enabled = value
    if (!value) {
      // Gesto interrompido pela pausa não retoma de coordenada
      // velha: pinça/arrasto/damping pendentes morrem aqui.
      this.pointers.clear()
      this.pinchDistance = 0
      this.thetaDelta = 0
      this.phiDelta = 0
      this.panOffset.set(0, 0, 0)
      this.scale = 1
    }
  }
  enableDamping = false
  dampingFactor = 0.05
  /**
   * Entrada aplicada só no update() do chamador (Agente 1): quem
   * chama update() todo frame (NoePlayer) liga isto p/ roda/pinça/
   * arrasto acumularem sem aplicar no evento. Sem adiar, o zoom
   * entre frames aplicava sobre a posição já puxada p/ antes da
   * parede pela obstrução — e a correção restaurada no frame
   * seguinte comia quase todo o passo (zoom p/ dentro mal andava
   * encostado na parede, zoom p/ fora andava demais). Adiado, o
   * update do frame aplica sobre a distância desejada restaurada.
   * Câmera da arca (sem update por frame) mantém o imediato.
   */
  deferInputUpdate = false

  private camera: Camera
  private element: HTMLElement
  private thetaDelta = 0
  private phiDelta = 0
  private scale = 1
  private panOffset = new Vector3()
  // Scratch reutilizado: update() roda todo frame no NoePlayer e
  // pan() a cada movimento — nada de Vector3 novo por chamada.
  private offset = new Vector3()
  private right = new Vector3()
  private up = new Vector3()
  private pointers = new Map<number, OrbitPointer>()
  private pinchDistance = 0
  private disposed = false

  constructor(camera: Camera, element: HTMLElement) {
    this.camera = camera
    this.element = element
    element.style.touchAction = "none"
    element.addEventListener("pointerdown", this.onPointerDown)
    element.addEventListener("pointermove", this.onPointerMove)
    element.addEventListener("pointerup", this.onPointerEnd)
    element.addEventListener("pointercancel", this.onPointerEnd)
    element.addEventListener("lostpointercapture", this.onPointerEnd)
    element.addEventListener("wheel", this.onWheel, { passive: false })
    element.addEventListener("contextmenu", this.onContextMenu)
  }

  // Pausado — ou com o pan desligado (câmera do jogador) — o menu
  // de contexto volta a ser do navegador (mesma régua da roda): só
  // o pan com botão direito em jogo o suprime. Sem o enablePan na
  // guarda, o direito na câmera do jogador não fazia gesto nenhum
  // e ainda roubava o menu.
  private onContextMenu = (event: Event) => {
    if (this.enabled && this.enablePan) event.preventDefault()
  }

  private onWheel = (event: WheelEvent) => {
    // Pausado, a roda não é da câmera: sem preventDefault, ela volta
    // p/ quem está por cima do canvas (rolar o menu/configurações
    // atrás do qual a cena está) em vez de morrer no gesto congelado.
    if (!this.enabled) return
    event.preventDefault()
    // Shift+roda e swipe horizontal do trackpad chegam como deltaX
    // com deltaY 0: sem o fallback, o gesto era engolido pelo
    // preventDefault e o zoom não andava. deltaY manda quando existe.
    this.scale *= orbitWheelScale(
      event.deltaY || event.deltaX, event.deltaMode,
    )
    if (!this.deferInputUpdate) this.update()
  }

  private onPointerDown = (event: PointerEvent) => {
    if (!this.enabled) return
    // Botão lateral do mouse (voltar/avançar, 3/4) e borracha da
    // caneta (5) não são gesto de câmera: sem a guarda, pressionar
    // voltar sobre a cena começava um arrasto de rotação (e o
    // navegador ainda navegava). Só esquerdo/meio/direito e toque
    // (button 0). A guarda vale p/ qualquer pointerType: a borracha
    // chega como "pen", não "mouse", e escapava da versão anterior.
    if (event.button > 2) return
    // Botão de pan (meio/direito) com o pan desligado não é gesto
    // desta câmera: sem sair aqui, o preventDefault abaixo roubava
    // autoscroll/menu e o ponteiro entrava no mapa — um segundo
    // dedo/toque durante esse botão falso virava "pinça" com o
    // mouse e o zoom pulava. Quem desliga o pan (jogador) só
    // recebe esquerdo/toque nesta órbita.
    if ((event.button === 1 || event.button === 2) && !this.enablePan) return
    // Terceiro dedo (palma apoiada na tela do Deck/tablet) não entra:
    // com 3 ponteiros no mapa, o move caía no ramo de arrasto de um
    // dedo só — a pinça parava de dar zoom e a câmera girava/panava
    // pelo dedo extra. O par da pinça fica estável até um deles sair;
    // dedo extra só vale se pressionar de novo depois disso.
    if (this.pointers.size >= 2 && !this.pointers.has(event.pointerId)) return
    // Segundo botão do MESMO ponteiro (direito com o esquerdo já
    // arrastando): o primeiro botão manda até todos soltarem. Sem
    // isto, o down sobrescrevia o botão (giro virava pan) e o up do
    // direito apagava o ponteiro com o esquerdo ainda segurado —
    // o arrasto morria no meio do gesto.
    if (this.pointers.has(event.pointerId)) return
    // Sem preventDefault, o botão do meio (pan) disparava o
    // autoscroll do navegador por cima do arrasto e o esquerdo
    // selecionava texto/arrastava imagem atrás da cena. Cancelar o
    // pointerdown mata os eventos de compatibilidade do mouse;
    // toque já tinha touchAction "none". Como o OrbitControls.
    event.preventDefault()
    this.pointers.set(event.pointerId, {
      x: event.clientX, y: event.clientY, button: event.button,
    })
    this.element.setPointerCapture?.(event.pointerId)
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      this.pinchDistance = Math.hypot(a.x - b.x, a.y - b.y)
    }
  }

  private onPointerMove = (event: PointerEvent) => {
    if (!this.enabled) return
    const prev = this.pointers.get(event.pointerId)
    if (!prev) return
    // Pointerup perdido (soltar fora da janela, Alt-Tab): o hover
    // seguinte chega com buttons 0 e, sem a guarda, girava/panava a
    // câmera sem botão nenhum pressionado. Encerra o gesto aqui.
    if (event.buttons === 0) {
      this.onPointerEnd(event)
      return
    }
    const dx = event.clientX - prev.x
    const dy = event.clientY - prev.y
    prev.x = event.clientX
    prev.y = event.clientY
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (this.pinchDistance > 0 && distance > 0) {
        this.scale *= this.pinchDistance / distance
      }
      this.pinchDistance = distance
      if (!this.deferInputUpdate) this.update()
      return
    }
    if (dx === 0 && dy === 0) return
    const pan = prev.button === 2 || prev.button === 1
    if (pan) {
      // Botão de pan com pan desligado não vira rotação: quem
      // desliga o pan (câmera do jogador) não quer o direito/meio
      // girando a câmera por cima do arrasto próprio.
      if (!this.enablePan) return
      this.pan(dx, dy)
    } else if (this.enableRotate) {
      const delta = orbitDragDelta(dx, dy, this.element.clientHeight)
      this.thetaDelta += delta.theta
      this.phiDelta += delta.phi
    } else {
      return
    }
    if (!this.deferInputUpdate) this.update()
  }

  private onPointerEnd = (event: PointerEvent) => {
    // Soltar um botão com outro ainda segurado (direito no meio do
    // arrasto com o esquerdo) não encerra o gesto: pointerup chega
    // com buttons ≠ 0 e o ponteiro continua no mapa.
    if (event.type === "pointerup" && event.buttons > 0) return
    this.pointers.delete(event.pointerId)
    if (this.pointers.size < 2) this.pinchDistance = 0
  }

  /** Pan em espaço de tela (botão direito), como o OrbitControls. */
  private pan(dx: number, dy: number) {
    const height = this.element.clientHeight || 1
    const distance = this.camera.position.distanceTo(this.target)
    const fov = (this.camera as PerspectiveCamera).fov ?? 50
    const worldPerPixel =
      (2 * distance * Math.tan(MathUtils.degToRad(fov / 2))) / height
    this.right.setFromMatrixColumn(this.camera.matrix, 0)
    this.up.setFromMatrixColumn(this.camera.matrix, 1)
    this.panOffset
      .addScaledVector(this.right, -dx * worldPerPixel)
      .addScaledVector(this.up, dy * worldPerPixel)
  }

  update(): boolean {
    const offset = this.offset.copy(this.camera.position).sub(this.target)
    const radius = clamp(
      offset.length() * this.scale, this.minDistance, this.maxDistance,
    )
    const theta = Math.atan2(offset.x, offset.z) + this.thetaDelta
    const phi = clamp(
      Math.acos(clamp(offset.y / Math.max(0.001, offset.length()), -1, 1))
        + this.phiDelta,
      this.minPolarAngle, this.maxPolarAngle,
    )
    this.target.add(this.panOffset)
    const sinPhi = Math.sin(phi)
    this.camera.position.set(
      this.target.x + radius * sinPhi * Math.sin(theta),
      this.target.y + radius * Math.cos(phi),
      this.target.z + radius * sinPhi * Math.cos(theta),
    )
    this.camera.lookAt(this.target)
    if (this.enableDamping) {
      const keep = 1 - this.dampingFactor
      this.thetaDelta *= keep
      this.phiDelta *= keep
      this.panOffset.multiplyScalar(keep)
      if (Math.abs(this.thetaDelta) < 1e-6) this.thetaDelta = 0
      if (Math.abs(this.phiDelta) < 1e-6) this.phiDelta = 0
    } else {
      this.thetaDelta = 0
      this.phiDelta = 0
      this.panOffset.set(0, 0, 0)
    }
    this.scale = 1
    return true
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    const element = this.element
    element.removeEventListener("pointerdown", this.onPointerDown)
    element.removeEventListener("pointermove", this.onPointerMove)
    element.removeEventListener("pointerup", this.onPointerEnd)
    element.removeEventListener("pointercancel", this.onPointerEnd)
    element.removeEventListener("lostpointercapture", this.onPointerEnd)
    element.removeEventListener("wheel", this.onWheel)
    element.removeEventListener("contextmenu", this.onContextMenu)
    this.pointers.clear()
  }
}
