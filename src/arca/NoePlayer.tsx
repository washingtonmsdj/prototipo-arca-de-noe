import { useEffect, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { DynamicDrawUsage, Group, InstancedMesh, MathUtils, Object3D, PerspectiveCamera, Raycaster, Vector3 } from "three"
import { SceneCollision, WALKABLE, SOLID, CAMERA } from "./SceneCollision"
import {
  LeanOrbitControls, PLAYER_CAMERA_FOV, SinglePointerDrag,
  cameraObstructionDistance, playerCameraFov,
} from "./player-orbit"
import {
  airbornePoseWeight, landingSpeedFactor, slideStepCandidates, slopeSpeedFactor,
  stepLandingAbsorb, stepPlayerFall, stepPlayerVelocity, stepSlopeGrade,
} from "./player-movement"
import { NoeAvatar, type PlayerMotion } from "./player-noe-avatar"
import type {
  NoeWorkAction, NoeWorkInput, NoeWorkResource,
} from "./player-work"
import type { InsideRound, RestPosture, RestState } from "./player-rest"
import type { DomesticCue } from "./player-domestic"
import type { AvatarCalloutCue, CalloutKind } from "./player-callout"
import {
  createGameplayGamepadState,
  DEFAULT_PLAYER_CAMERA_SETTINGS,
  DEFAULT_PLAYER_INPUT_BINDINGS,
  gamepadCameraAngularDelta,
  hasShortcutModifier,
  isCenterCameraKeyboardEvent,
  isEditableKeyboardTarget,
  isInteractKeyboardEvent,
  isMovementKeyboardEvent,
  PLAYER_MOVEMENT_KEYS,
  mouseCameraAngularDelta,
  normalizePlayerCameraSettings,
  normalizePlayerInputBindings,
  readGameplayGamepad,
  selectGameplayGamepad,
  type PlayerCameraSettings,
  type PlayerInputBindings,
} from "./player-input"

export type { PlayerCameraSettings, PlayerInputBindings }
export type { NoeWorkAction, NoeWorkResource }
export type { AvatarCalloutCue }

const WALK_SPEED = 3
const RUN_SPEED = 6

/**
 * Entrada (rodada 9): `cameraSettings`/`inputBindings` são as props
 * do contrato desktop (sensibilidade mouse/gamepad, inverter Y,
 * zona morta, bindings efetivos do remapeamento). Sem props vale o
 * padrão neutro travado em player-input.ts — mouse 1× como antes,
 * gamepad standard com zona morta 0,18. A integração mapeia a
 * sensibilidade única da UI p/ mouseSensitivity (e gamepad, se
 * quiser o mesmo valor) e os bindings efetivos do desktop p/
 * inputBindings; teclado/mouse seguem funcionando junto.
 */
export function NoePlayer({
  paused, onInteract, onNearDoor, birds = false, cameraSettings, inputBindings,
  workAction = "ocioso", workResource = null, workProgress = null,
  workIntensity = 1, beat, rest, round, vigil, restPose, domestic,
  preaching, callout, calloutCue,
}: {
  birds?: boolean
  paused: boolean
  onInteract: () => void
  onNearDoor: (near: boolean) => void
  cameraSettings?: Partial<PlayerCameraSettings>
  inputBindings?: Partial<PlayerInputBindings>
  /**
   * Ação de trabalho do núcleo (rodada 10): coletar madeira, carregar
   * feixe/pote, trabalhar módulo, entregar, alimentar. Padrão ocioso
   * mantém a cena atual intacta; a integração passa a ação real e,
   * quando tiver, a fase normalizada em workProgress.
   */
  workAction?: NoeWorkAction
  workResource?: NoeWorkResource
  workProgress?: number | null
  workIntensity?: number
  /** Beat narrativo declarado (1–19): expressão mínima do Noé. */
  beat?: number | null
  /**
   * Cansaço/descanso do ano dentro (rodada 16): descanso nomeado do
   * núcleo, ronda e vigia da noite leem no corpo (ombro/passo);
   * sentar só com `restPose`/vigília e parado — quem move é o
   * jogador, andar levanta. Sem props, neutro exato.
   */
  rest?: RestState | null
  round?: InsideRound | null
  vigil?: boolean
  restPose?: RestPosture | null
  /**
   * Momento doméstico (rodada 17): refeição/oração discreta; ausente
   * deriva de ronda/beat, "nenhum" desliga. Andar levanta da mesa.
   */
  domestic?: DomesticCue | null
  /**
   * Noé pregando/advertindo vizinhos (rodada 18): gesto sóbrio
   * só com cue E beat 3–9 declarado (cue sozinho não liga,
   * rodada 22), sem fala gerada; padrão desligado. A cena liga
   * junto do cue "escuta" dos vizinhos, do beat e do custo de
   * tempo do núcleo — aqui é só corpo, nenhum contador de
   * conversão.
   */
  preaching?: boolean | null
  /** Chamada curta (rodada 23, legado): gesto visual, sem dublagem. */
  callout?: CalloutKind | null
  /**
   * Cue atômico (rodada 27): a cena passa {cue, beat, id} juntos
   * — impossível cue sem beat. Vence o legado; id novo do mesmo
   * tipo dispara de novo sem limpar a prop.
   */
  calloutCue?: AvatarCalloutCue | null
}) {
  const player = useRef<Group>(null)
  const keys = useRef(new Set<string>())
  const near = useRef(false)
  const controls = useRef<LeanOrbitControls | null>(null)
  const collision = useRef<SceneCollision | null>(null)
  const cameraDesired = useRef<Vector3 | null>(null)
  // Distância aplicada sob obstrução no frame anterior: entrar na
  // parede é imediato, voltar ao zoom desejado é amortecido
  // (cameraObstructionDistance) — sem pop ao virar a esquina.
  const cameraDistance = useRef<number | null>(null)
  const motion = useRef<PlayerMotion>({
    speed: 0, doorYaw: 0, doorWeight: 0, accel: 0, turnRate: 0,
    push: 0, pushPhase: 0, pushDir: 1, land: 0, air: 0, airHeight: 0,
  })
  // Gesto da porta por tempo a partir do E: o contrato (onInteract) não
  // expõe o estado da porta, então a direção é inferida por alternância
  // assumindo que ela começa fechada. Limite: abrir/fechar pelo botão da
  // página dessincroniza a direção do gesto (empurrar vira puxar e
  // vice-versa) até o próximo E; a abertura em si não é afetada.
  const pushGesture = useRef({ active: false, t: 0, assumedOpen: false })
  const prevRealSpeed = useRef(0)
  // Poeira ao correr: pool fixo em espaço de mundo (fora do grupo do
  // jogador, senão as partículas andariam junto), zero alocação/frame.
  const dust = useRef<InstancedMesh>(null)
  const dustPool = useRef({
    life: new Float32Array(48), maxLife: new Float32Array(48),
    pos: new Float32Array(48 * 3), vel: new Float32Array(48 * 3),
    // Slot morto já zerado na matriz: não reescreve todo frame.
    zeroed: new Uint8Array(48),
    next: 0, distAcc: 0, dummy: new Object3D(),
  })
  const velocity = useRef({ velocity: 0, dirX: 0, dirZ: 0 })
  // Queda com gravidade (stepPlayerFall): borda vira queda, pouso
  // com impacto levanta poeira no pool abaixo.
  const fall = useRef({ fallSpeed: 0, airborne: false, landed: 0 })
  // Grade da encosta medido do passo real (stepSlopeGrade): subida
  // íngreme cobra velocidade no alvo; rampa/plano intactos.
  const slopeGrade = useRef(0)
  // Mola do agachamento de pouso (stepLandingAbsorb): o impacto
  // vira peso 0..1 em motion.land, lido pelo avatar.
  const absorb = useRef({ crouch: 0, velocity: 0 })
  const targetYaw = useRef(0)
  const cameraCorrection = useRef(new Vector3())
  // Entrada normalizada em objetos reutilizáveis (zero alocação/frame).
  const settings = useRef<PlayerCameraSettings>({ ...DEFAULT_PLAYER_CAMERA_SETTINGS })
  const bindings = useRef<PlayerInputBindings>({ ...DEFAULT_PLAYER_INPUT_BINDINGS })
  normalizePlayerCameraSettings(cameraSettings, settings.current)
  normalizePlayerInputBindings(inputBindings, bindings.current)
  const gamepad = useRef(createGameplayGamepadState())
  // Delta angular pendente da câmera (mouse + gamepad + centralizar),
  // aplicado com o mesmo amortecimento do OrbitControls (damping .08
  // a 60 fps ≈ taxa 5/s). zoomLog: log do fator de raio pendente.
  const cameraPending = useRef({ theta: 0, phi: 0, zoomLog: 0 })
  // CenterCamera de teclado (remapeado): borda guardada p/ o frame
  // consumir na mesma régua do R3; pausa descarta sem centralizar
  // atrás do menu nem pular ao retomar.
  const centerCameraPending = useRef(false)
  const mouseDrag = useRef(new SinglePointerDrag())
  const angularScratch = useRef({ dx: 0, dy: 0 })
  // Candidatos de passo p/ deslizar na parede (zero alocação/frame).
  const slideScratch = useRef<[number, number, number, number, number, number]>(
    [0, 0, 0, 0, 0, 0])
  const interactRef = useRef<() => void>(() => {})
  // Pausa corrente p/ o handler de teclado (closure do efeito não
  // vê a prop nova): tecla de movimento apertada no menu não entra
  // no conjunto segurado — ver isMovementKeyboardEvent.
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  // Entrada de trabalho reutilizável (zero alocação por frame).
  const work = useRef<NoeWorkInput>({ action: "ocioso" })
  work.current.action = workAction
  work.current.resource = workResource
  work.current.progress = workProgress
  work.current.intensity = workIntensity
  const { camera, gl, scene } = useThree()
  const scratch = useRef({
    forward: new Vector3(), right: new Vector3(), move: new Vector3(),
    next: new Vector3(), old: new Vector3(), origin: new Vector3(),
    offset: new Vector3(),
    down: new Vector3(0, -1, 0), up: new Vector3(0, 1, 0), ray: new Raycaster(),
  })

  // Interagir (E ou A do gamepad): mesmo gesto da porta p/ os dois.
  interactRef.current = () => {
    if (!near.current || paused) return
    const g = pushGesture.current
    motion.current.pushDir = g.assumedOpen ? -1 : 1
    g.assumedOpen = !g.assumedOpen
    g.active = true
    g.t = 0
    onInteract()
  }

  useEffect(() => {
    const orbit = new LeanOrbitControls(camera, gl.domElement)
    controls.current = orbit
    orbit.enablePan = false
    // Rotação é nossa (arrastar abaixo + gamepad no useFrame) p/
    // aplicar sensibilidade/inverter Y do contrato; o OrbitControls
    // fica com zoom de roda/pinça, limites e lookAt.
    orbit.enableRotate = false
    orbit.enableDamping = true
    orbit.dampingFactor = .08
    // Roda/pinça esperam o update() do frame: entre frames a câmera
    // está puxada p/ antes da parede (obstrução) e o zoom aplicado
    // no evento era comido pela correção restaurada no frame.
    orbit.deferInputUpdate = true
    orbit.minDistance = 2.5
    orbit.maxDistance = 18
    orbit.maxPolarAngle = Math.PI / 2 - 0.08
    orbit.target.set(-55, 6.1, 18)
    camera.position.set(-55, 9, 26)
    if (camera instanceof PerspectiveCamera) {
      camera.fov = PLAYER_CAMERA_FOV
      camera.near = 0.1
      camera.far = 1500
      camera.updateProjectionMatrix()
    }
    orbit.update()
    // Arrastar mouse/toque (um ponteiro): delta vira ângulo pendente
    // com a mesma convenção do OrbitControls. Segundo ponteiro
    // cancela o arrastar e deixa a pinça de zoom com o OrbitControls.
    const element = gl.domElement
    const onPointerDown = (event: PointerEvent) => {
      // Pausado, o arrasto não nasce atrás do menu: clique na cena
      // durante a pausa + retomar segurando o botão girava a câmera
      // sem gesto novo (a órbita já tinha a mesma guarda no enabled).
      if (pausedRef.current) return
      // Só botão primário arrasta (toque é button 0): botão direito/
      // lateral do mouse e borracha/barril da caneta ("pen", button
      // 2/5) não giram a câmera do jogador.
      if (event.button !== 0) return
      mouseDrag.current.down(event.pointerId, event.clientX, event.clientY)
      element.setPointerCapture?.(event.pointerId)
    }
    const onPointerMove = (event: PointerEvent) => {
      // Pointerup perdido (soltar fora da janela, Alt-Tab): hover
      // com buttons 0 não gira a câmera do jogador sem botão; o
      // ponteiro sai do rastreio como se tivesse soltado.
      if (event.buttons === 0) {
        mouseDrag.current.up(event.pointerId)
        return
      }
      const delta = mouseDrag.current.move(
        event.pointerId, event.clientX, event.clientY,
      )
      if (!delta) return
      const { dx, dy } = delta
      if (dx === 0 && dy === 0) return
      mouseCameraAngularDelta(settings.current, dx, dy, element.clientHeight, angularScratch.current)
      cameraPending.current.theta += angularScratch.current.dx
      cameraPending.current.phi += angularScratch.current.dy
    }
    const onPointerEnd = (event: PointerEvent) => {
      // Soltar o direito no meio do arrasto com o esquerdo segurado
      // não encerra o gesto (mesmo pointerId, buttons ainda ≠ 0).
      if (event.type === "pointerup" && event.buttons > 0) return
      // Levantar um dedo da pinça retoma o arrasto no que ficou
      // (SinglePointerDrag); lostpointercapture depois do up é no-op.
      mouseDrag.current.up(event.pointerId)
    }
    element.addEventListener("pointerdown", onPointerDown)
    element.addEventListener("pointermove", onPointerMove)
    element.addEventListener("pointerup", onPointerEnd)
    element.addEventListener("pointercancel", onPointerEnd)
    element.addEventListener("lostpointercapture", onPointerEnd)
    return () => {
      element.removeEventListener("pointerdown", onPointerDown)
      element.removeEventListener("pointermove", onPointerMove)
      element.removeEventListener("pointerup", onPointerEnd)
      element.removeEventListener("pointercancel", onPointerEnd)
      element.removeEventListener("lostpointercapture", onPointerEnd)
      mouseDrag.current.clear()
      orbit.dispose()
      controls.current = null
    }
  }, [camera, gl])

  useEffect(() => {
    const body = player.current
    const orbit = controls.current
    if (!body || !orbit) return
    if (birds) body.position.set(-50, 9.08, 0)
    else body.position.set(-55, 5, 18)
    orbit.target.copy(body.position).add(new Vector3(0, 1.25, 0))
    camera.position.copy(body.position).add(new Vector3(0, 4, 8))
    cameraCorrection.current.set(0, 0, 0)
    cameraDesired.current = null
    cameraDistance.current = null
    motion.current.speed = 0
    motion.current.doorYaw = 0
    motion.current.doorWeight = 0
    motion.current.accel = 0
    motion.current.turnRate = 0
    motion.current.push = 0
    pushGesture.current.active = false
    prevRealSpeed.current = 0
    velocity.current.velocity = 0
    fall.current.fallSpeed = 0
    fall.current.airborne = false
    fall.current.landed = 0
    slopeGrade.current = 0
    absorb.current.crouch = 0
    absorb.current.velocity = 0
    motion.current.land = 0
    motion.current.air = 0
    targetYaw.current = body.rotation.y
    keys.current.clear()
    orbit.update()
  }, [birds, camera])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isEditableKeyboardTarget(event.target)) return
      // preventDefault sempre (seta não rola a página atrás do
      // menu), mas só registra fora da pausa: navegar o menu com
      // WASD/setas não anda com o Noé ao retomar. Run remapeado
      // entra pelo mesmo helper. Atalho com Ctrl/Cmd/Alt não é
      // roubado: Ctrl+D/Alt+seta seguem do navegador.
      if (PLAYER_MOVEMENT_KEYS.includes(event.code)
        && !hasShortcutModifier(event)) event.preventDefault()
      if (isMovementKeyboardEvent(bindings.current, event, pausedRef.current)) {
        keys.current.add(event.code)
      }
      if (isInteractKeyboardEvent(bindings.current, event)) {
        interactRef.current()
      }
      if (!pausedRef.current
        && isCenterCameraKeyboardEvent(bindings.current, event)) {
        centerCameraPending.current = true
      }
    }
    const up = (event: KeyboardEvent) => keys.current.delete(event.code)
    const clear = () => keys.current.clear()
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", clear)
    document.addEventListener("visibilitychange", clear)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", clear)
      document.removeEventListener("visibilitychange", clear)
      clear()
    }
  }, [])

  useFrame((_, delta) => {
    const body = player.current
    const orbit = controls.current
    if (!body || !orbit) return
    // Pausa real também p/ câmera (Agente 1): roda/pinça da órbita
    // desligam e o delta pendente do arrasto morre — antes o flick
    // anterior à pausa continuava girando atrás do menu e o retorno
    // caía noutro ângulo. update() segue p/ alvo/limites/obstrução.
    orbit.enabled = !paused
    if (paused) {
      cameraPending.current.theta = 0
      cameraPending.current.phi = 0
      cameraPending.current.zoomLog = 0
      mouseDrag.current.clear()
      // Tecla segurada ao pausar não fica presa no conjunto: se
      // continuar segurada ao retomar, o repeat do sistema a
      // registra de novo; se soltou no menu, não anda sozinho.
      keys.current.clear()
    }
    // Undo only the previous collision correction; preserve mouse/zoom input.
    if (cameraDesired.current) camera.position.add(cameraCorrection.current)
    cameraCorrection.current.set(0, 0, 0)
    // Build these lists after the suspended GLBs have mounted.
    if (!collision.current) collision.current = new SceneCollision(scene, body)
    collision.current.syncDynamic(scene, body)
    const s = scratch.current
    s.old.copy(body.position)
    const dt = Math.min(delta, 0.05)
    // Gamepad standard (ações nomeadas Move/Camera/Interact/Run/
    // CenterCamera/Zoom): poll por frame, sem emular teclado. Sem
    // controle conectado, estado neutro e WASD+mouse intactos.
    const pad = selectGameplayGamepad(
      typeof navigator !== "undefined" ? navigator.getGamepads?.() : null)
    const padState = readGameplayGamepad(
      pad, settings.current, bindings.current, paused, gamepad.current)
    const k = keys.current
    // Teclado e analógico somam no espaço da câmera; magnitude
    // analógica preservada (meio analógico = meia velocidade),
    // teclado continua digital como antes.
    const x = Number(k.has("KeyD") || k.has("ArrowRight")) - Number(k.has("KeyA") || k.has("ArrowLeft"))
      + padState.moveX
    const z = Number(k.has("KeyW") || k.has("ArrowUp")) - Number(k.has("KeyS") || k.has("ArrowDown"))
      + padState.moveY
    camera.getWorldDirection(s.forward)
    s.forward.y = 0
    s.forward.normalize()
    s.right.crossVectors(s.forward, s.up).normalize()
    s.move.copy(s.forward).multiplyScalar(z).addScaledVector(s.right, x)
    const moveMagnitude = Math.min(1, s.move.length())
    if (moveMagnitude > 0) s.move.normalize()
    s.next.copy(body.position)
    // Aceleração/freio suaves em vez de velocidade instantânea.
    const runKey = bindings.current.runKeyboard
    const running = padState.running
      || (runKey !== null && k.has(runKey))
      || (runKey === "ShiftLeft" && k.has("ShiftRight"))
    const wantMove = !paused && moveMagnitude > 0
    const targetSpeed = wantMove
      ? (running ? RUN_SPEED : WALK_SPEED) * moveMagnitude
        * (fall.current.airborne ? 1 : slopeSpeedFactor(slopeGrade.current))
      : 0
    // Freio com passo: sem entrada, segue na última direção
    // enquanto a velocidade cai (stepPlayerVelocity); pausa zera.
    const stepping = stepPlayerVelocity(
      velocity.current, s.move.x, s.move.z, moveMagnitude,
      targetSpeed, dt, paused, fall.current.airborne)
    // No ar o corpo segue o rumo do embalo, não o da tecla: virar
    // de costas no meio da queda lia como teleporte de direção.
    if (wantMove && !fall.current.airborne) {
      targetYaw.current = Math.atan2(s.move.x, s.move.z)
    }
    if (stepping) {
      // Passo cheio; barrado em diagonal, desliza pela parede com a
      // componente maior do eixo (depois a menor), mesmo raio/margem.
      const step = dt * velocity.current.velocity
      const candidates = slideScratch.current
      const count = slideStepCandidates(velocity.current.dirX, velocity.current.dirZ, step, candidates)
      s.origin.copy(body.position); s.origin.y += 1
      for (let i = 0; i < count; i++) {
        const dx = candidates[i * 2]
        const dz = candidates[i * 2 + 1]
        const len = Math.hypot(dx, dz)
        if (len < 1e-6) continue
        s.offset.set(dx / len, 0, dz / len)
        s.ray.set(s.origin, s.offset)
        s.ray.far = len + 0.32
        if (!collision.current.firstHit(s.ray, SOLID, 0.28)) {
          s.next.x += dx
          s.next.z += dz
          break
        }
      }
    }
    // Virada suave pelo arco mais curto, sem girar de costas num frame.
    if (!paused && dt > 0) {
      let yawDelta = targetYaw.current - body.rotation.y
      yawDelta = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta))
      const applied = yawDelta * (1 - Math.exp(-dt * 10))
      body.rotation.y += applied
      const rate = MathUtils.clamp(applied / dt, -6, 6)
      motion.current.turnRate += (rate - motion.current.turnRate) * (1 - Math.exp(-dt * 10))
    } else {
      motion.current.turnRate = 0
    }
    s.origin.copy(s.next); s.origin.y += 0.55
    s.ray.set(s.origin, s.down)
    s.ray.far = 30
    const ground = collision.current.firstHit(s.ray, WALKABLE)
    // Sem chão no raio (vão, troca de modo desmontando o piso) o
    // passo horizontal vale igual e só o Y congela: antes o corpo
    // inteiro travava no ar, sem nem andar de volta p/ o chão, e o
    // `landed` do frame anterior repetia o agachamento todo frame.
    const wasAirborne = fall.current.airborne
    s.next.y = stepPlayerFall(
      fall.current, body.position.y, ground?.point.y ?? null, dt, paused)
    body.position.copy(s.next)
    // Grade só de passo colado no chão nos dois frames: queda/pouso
    // não viram encosta, e parado/no ar o grade decai p/ plano.
    slopeGrade.current = stepSlopeGrade(
      slopeGrade.current, body.position.y - s.old.y,
      Math.hypot(body.position.x - s.old.x, body.position.z - s.old.z),
      paused ? 0 : dt,
      Boolean(ground) && !wasAirborne && !fall.current.airborne)
    if (ground) {
      // Pouso cobra o embalo: impacto sangra a velocidade do passo
      // (landingSpeedFactor) e a aceleração normal a devolve.
      if (fall.current.landed > 0) {
        velocity.current.velocity *= landingSpeedFactor(fall.current.landed)
      }
      // Pouso com impacto: anel de poeira no pool da corrida (mesmo
      // pool, zero draw call novo); queda curta não levanta nada.
      if (fall.current.landed > 3.5) {
        const pool = dustPool.current
        const spread = .7 + fall.current.landed * .07
        for (let i = 0; i < 10; i++) {
          const slot = pool.next
          pool.next = (pool.next + 1) % 48
          const angle = i / 10 * Math.PI * 2
          pool.life[slot] = pool.maxLife[slot] = .45 + (i % 3) * .12
          pool.pos[slot * 3] = body.position.x + Math.sin(angle) * .28
          pool.pos[slot * 3 + 1] = body.position.y + .06
          pool.pos[slot * 3 + 2] = body.position.z + Math.cos(angle) * .28
          pool.vel[slot * 3] = Math.sin(angle) * spread
          pool.vel[slot * 3 + 1] = .5
          pool.vel[slot * 3 + 2] = Math.cos(angle) * spread
        }
      }
    }
    // Agachamento de pouso: impacto deste frame alimenta a mola;
    // nos demais ela só assenta (pausa congela).
    motion.current.land = stepLandingAbsorb(
      absorb.current, fall.current.landed, dt, paused)
    // Peso da pose de queda: nasce da velocidade da queda, morre
    // rápido no pouso (a absorção acima assume o corpo).
    motion.current.air = airbornePoseWeight(
      motion.current.air ?? 0, fall.current.airborne,
      fall.current.fallSpeed, dt, paused)
    // Altura livre p/ a sombra de contato ficar no solo na queda:
    // mesmo raio de chão da queda; sem chão no raio, mantém a
    // última leitura (não inventa solo 30 m abaixo).
    if (ground) {
      motion.current.airHeight = Math.max(0, body.position.y - ground.point.y)
    }
    // Door centre in metres, exported from Blender to Y-up.
    const close = Math.hypot(body.position.x + 55, body.position.z - 11.55) < 4
      && Math.abs(body.position.y - 4.85) < 1.5
    if (near.current !== close) { near.current = close; onNearDoor(close) }
    // Interact do gamepad (A) com a proximidade já atualizada.
    if (padState.interactPressed) interactRef.current()
    // Olhar para a porta quando perto (dica visual do E, sem girar o corpo):
    // yaw relativo limitado a ~50°, peso cresce ao aproximar.
    if (close) {
      const dx = -55 - body.position.x
      const dz = 11.55 - body.position.z
      let rel = Math.atan2(dx, dz) - body.rotation.y
      rel = Math.atan2(Math.sin(rel), Math.cos(rel))
      motion.current.doorYaw = MathUtils.clamp(rel, -.9, .9)
      const dist = Math.hypot(dx, dz)
      motion.current.doorWeight = Math.min(1, Math.max(.35, (4 - dist) / 2))
    } else {
      motion.current.doorWeight = 0
    }
    // Velocidade real (pós-colisão) alimenta a animação: encostou, parou.
    const realSpeed = dt > 0
      ? Math.hypot(body.position.x - s.old.x, body.position.z - s.old.z) / dt
      : 0
    motion.current.speed += (realSpeed - motion.current.speed) * (1 - Math.exp(-dt * 12))
    // FOV de corrida (playerCameraFov): abre +3,5° só correndo, pela
    // velocidade real suavizada — parede fecha junto com o corpo.
    // Pausa congela (dt 0); projeção só recalcula quando muda.
    if (camera instanceof PerspectiveCamera) {
      const fov = playerCameraFov(
        camera.fov, motion.current.speed, paused ? 0 : dt)
      if (fov !== camera.fov) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
    }
    // Aceleração real (derivada suavizada) p/ balanço secundário do avatar.
    if (dt > 0 && !paused) {
      const accel = MathUtils.clamp((realSpeed - prevRealSpeed.current) / dt, -9, 9)
      motion.current.accel += (accel - motion.current.accel) * (1 - Math.exp(-dt * 8))
    } else {
      motion.current.accel = 0
    }
    prevRealSpeed.current = realSpeed
    // Envelope do gesto da porta: ~1,15 s, casando com o assentamento da
    // dobradiça (lerp exp(-5t) na cena). Corpo vira para a porta no gesto.
    const gesture = pushGesture.current
    if (gesture.active && !paused) {
      gesture.t += dt
      const phase = Math.min(1, gesture.t / 1.15)
      motion.current.pushPhase = phase
      motion.current.push = Math.sin(Math.PI * Math.min(1, phase * 1.08)) ** .7
      if (close) targetYaw.current = Math.atan2(-55 - body.position.x, 11.55 - body.position.z)
      if (phase >= 1) { gesture.active = false; motion.current.push = 0 }
    } else if (!gesture.active) {
      motion.current.push = 0
    }
    // Poeira: nasce a cada ~0,55 m correndo (>4 m/s), vive ~0,7 s,
    // sobe devagar, expande e encolhe no fim. Pool circular de 48.
    const pool = dustPool.current
    if (!paused && realSpeed > 4 && dt > 0) {
      pool.distAcc += realSpeed * dt
      while (pool.distAcc > .55) {
        pool.distAcc -= .55
        const i = pool.next
        pool.next = (pool.next + 1) % 48
        const jitter = ((i * 37) % 10) / 10 - .5
        pool.life[i] = pool.maxLife[i] = .55 + ((i * 13) % 10) / 10 * .3
        pool.pos[i * 3] = body.position.x - Math.sin(body.rotation.y) * .25 + jitter * .3
        pool.pos[i * 3 + 1] = body.position.y + .06
        pool.pos[i * 3 + 2] = body.position.z - Math.cos(body.rotation.y) * .25 + jitter * .2
        pool.vel[i * 3] = -Math.sin(body.rotation.y) * .5 + jitter * .4
        pool.vel[i * 3 + 1] = .45
        pool.vel[i * 3 + 2] = -Math.cos(body.rotation.y) * .5 - jitter * .3
      }
    } else {
      pool.distAcc = 0
    }
    if (dust.current) {
      // Sem partícula viva: nem draw call nem reescrita das 48
      // matrizes (era custo fixo andando/parado). Slot morto zera
      // uma vez; o mesh some até a próxima corrida acender o pool.
      let anyAlive = false
      let wrote = false
      for (let i = 0; i < 48; i++) {
        if (pool.life[i] > 0) {
          anyAlive = true
          pool.zeroed[i] = 0
          if (!paused) {
            pool.life[i] -= dt
            pool.pos[i * 3] += pool.vel[i * 3] * dt
            pool.pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt
            pool.pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt
          }
        } else if (pool.zeroed[i]) {
          continue
        } else {
          pool.zeroed[i] = 1
        }
        const k = pool.maxLife[i] > 0 ? Math.max(0, pool.life[i] / pool.maxLife[i]) : 0
        const scale = k <= 0 ? 0 : .10 + (1 - k) * .30
        pool.dummy.position.set(pool.pos[i * 3], pool.pos[i * 3 + 1], pool.pos[i * 3 + 2])
        pool.dummy.scale.set(scale, scale * .55, scale)
        pool.dummy.rotation.set(0, i * 1.7, 0)
        pool.dummy.updateMatrix()
        dust.current.setMatrixAt(i, pool.dummy.matrix)
        wrote = true
      }
      if (wrote) dust.current.instanceMatrix.needsUpdate = true
      if (dust.current.visible !== anyAlive) dust.current.visible = anyAlive
    }
    // Câmera do gamepad (analógico direito) e zoom dos gatilhos
    // entram no mesmo delta pendente do arrastar do mouse.
    if (!paused && dt > 0) {
      gamepadCameraAngularDelta(padState, dt, angularScratch.current)
      cameraPending.current.theta += angularScratch.current.dx
      cameraPending.current.phi += angularScratch.current.dy
      cameraPending.current.zoomLog += -padState.zoom * dt * 1.8
    }
    // CenterCamera (R3 ou tecla remapeada): atrás do Noé, altura
    // média, pelo arco curto. Na pausa a borda morre sem aplicar.
    const centerCamera = padState.centerCameraPressed
      || centerCameraPending.current
    centerCameraPending.current = false
    if (centerCamera && !paused) {
      s.offset.copy(camera.position).sub(orbit.target)
      const radius = Math.max(0.001, s.offset.length())
      const currentTheta = Math.atan2(s.offset.x, s.offset.z)
      let thetaDelta = body.rotation.y + Math.PI - currentTheta
      thetaDelta = Math.atan2(Math.sin(thetaDelta), Math.cos(thetaDelta))
      const currentPhi = Math.acos(MathUtils.clamp(s.offset.y / radius, -1, 1))
      cameraPending.current.theta += thetaDelta
      cameraPending.current.phi += 1.12 - currentPhi
    }
    // Aplica o delta pendente ao offset esférico com amortecimento
    // (mesma sensação do damping do OrbitControls), respeitando os
    // limites de distância/polar já configurados.
    const pending = cameraPending.current
    if (dt > 0 && (pending.theta !== 0 || pending.phi !== 0 || pending.zoomLog !== 0)) {
      const fraction = 1 - Math.exp(-dt * 5)
      const dTheta = pending.theta * fraction
      const dPhi = pending.phi * fraction
      const dZoomLog = pending.zoomLog * fraction
      pending.theta -= dTheta
      pending.phi -= dPhi
      pending.zoomLog -= dZoomLog
      if (Math.abs(pending.theta) < 1e-5) pending.theta = 0
      if (Math.abs(pending.phi) < 1e-5) pending.phi = 0
      if (Math.abs(pending.zoomLog) < 1e-5) pending.zoomLog = 0
      s.offset.copy(camera.position).sub(orbit.target)
      const radius = MathUtils.clamp(
        s.offset.length() * Math.exp(dZoomLog), orbit.minDistance, orbit.maxDistance)
      const theta = Math.atan2(s.offset.x, s.offset.z) + dTheta
      const phi = MathUtils.clamp(
        Math.acos(MathUtils.clamp(s.offset.y / Math.max(0.001, s.offset.length()), -1, 1)) + dPhi,
        0.12, orbit.maxPolarAngle)
      const sinPhi = Math.sin(phi)
      camera.position.set(
        orbit.target.x + radius * sinPhi * Math.sin(theta),
        orbit.target.y + radius * Math.cos(phi),
        orbit.target.z + radius * sinPhi * Math.cos(theta),
      )
    }
    // Câmera segue com amortecimento: mesmo deslocamento para câmera e alvo,
    // preservando ângulo/zoom do mouse, sem tranco a cada passo.
    s.move.copy(body.position); s.move.y += 1.25
    s.move.sub(orbit.target).multiplyScalar(1 - Math.exp(-dt * 8))
    camera.position.add(s.move)
    orbit.target.add(s.move)
    orbit.update()
    if (!cameraDesired.current) cameraDesired.current = new Vector3()
    cameraDesired.current.copy(camera.position)
    s.move.subVectors(camera.position, orbit.target)
    const distance = s.move.length()
    s.move.normalize()
    s.ray.set(orbit.target, s.move)
    s.ray.far = distance + 0.25
    const obstruction = collision.current.firstHit(s.ray, CAMERA)
    const applied = cameraObstructionDistance(
      cameraDistance.current ?? distance,
      distance,
      obstruction ? obstruction.distance : null,
      paused ? 0 : dt,
    )
    cameraDistance.current = applied
    if (applied < distance) {
      camera.position.copy(orbit.target).addScaledVector(s.move, applied)
      camera.lookAt(orbit.target)
    }
    cameraCorrection.current.subVectors(cameraDesired.current, camera.position)
  })

  return <>
    <group ref={player} name="Noe_Player" position={[-55, 5, 18]}>
      <NoeAvatar motion={motion} paused={paused} work={work} beat={beat}
        rest={rest} round={round} vigil={vigil} restPose={restPose}
        domestic={domestic} preaching={preaching} callout={callout}
        calloutCue={calloutCue} />
    </group>
    {/* Poeira em espaço de mundo; noCollision p/ não entrar no grid */}
    <instancedMesh ref={(node) => {
        dust.current = node
        // Poeira reescreve matrizes enquanto viva: buffer dinâmico.
        node?.instanceMatrix.setUsage(DynamicDrawUsage)
      }} args={[undefined, undefined, 48]}
      frustumCulled={false} userData={{ noCollision: true }}>
      <sphereGeometry args={[1, 7, 5]} />
      <meshBasicMaterial color="#c9b18c" transparent opacity={.30} depthWrite={false} />
    </instancedMesh>
  </>
}
