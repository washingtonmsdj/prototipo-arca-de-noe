import {
  Component,
  Suspense,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  createRoot,
  extend,
  unmountComponentAtNode,
  type CanvasProps,
  type RootState,
} from "@react-three/fiber"
import {
  AmbientLight,
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TetrahedronGeometry,
  TorusGeometry,
} from "three"
import {
  CanvasDprCeilingContext, canvasDprCeiling, canvasDprNeedsReapply,
  type CanvasDprProp,
} from "./scene-dpr"

/**
 * Canvas enxuto (Agente 1, enxugamento de JS): o Canvas padrão do
 * @react-three/fiber faz `extend(THREE)` com o namespace inteiro,
 * o que retém TODAS as classes do three no bundle (loaders, áudio,
 * helpers, curvas…) mesmo as que o jogo nunca usa. Aqui o catálogo
 * é só o que a cena/laboratório realmente renderizam como elemento
 * JSX (auditado por grep em src/**), e o resto do three pode ser
 * tree-shaken. O plugin em vite.config.ts redireciona o import de
 * "@react-three/fiber" para este módulo, que re-exporta a API real
 * e só troca o Canvas — nenhum outro arquivo muda.
 *
 * Se um elemento JSX novo entrar na cena, ele precisa entrar no
 * catálogo abaixo, senão o R3F lança em runtime. A lista é travada
 * por scene-canvas.test.ts contra os elementos usados em src/**.
 */
// Só a API que src/** realmente importa (auditado por grep): o
// `export *` anterior deixava o resto do fiber a um import de
// distância do bundle. API nova entra aqui explicitamente.
export { useFrame, useLoader, useThree } from "@react-three/fiber"

export const SCENE_CATALOGUE = {
  AmbientLight,
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TetrahedronGeometry,
  TorusGeometry,
}

/**
 * Defaults de WebGL do jogo (Agente 1): sem `powerPreference`, um
 * notebook com GPU dupla pode abrir o jogo na integrada fraca e o
 * adaptativo passa a rodada aliviando decoração à toa — pedir a GPU
 * dedicada é grátis em desktop/Deck (GPU única ignora a dica) e não
 * corta conteúdo. `stencil: false`: nenhum material liga o
 * recurso e o padrão do three aloca DEPTH24_STENCIL8 — memória e banda de
 * framebuffer pagas à toa no Deck a cada quadro. `alpha: false`: o
 * domo do céu é opaco e cobre a tela inteira, então o canvas
 * transparente padrão só fazia o compositor misturar a página atrás
 * a cada quadro; o clear preto antes do ambiente carregar é o mesmo
 * tom do fundo da página. Quem chama pode
 * sobrescrever qualquer campo; `gl` função/canvas/renderer pronto
 * passa intacto.
 */
export function sceneGlDefaults(
  gl: CanvasProps["gl"],
): CanvasProps["gl"] {
  if (gl !== undefined && (typeof gl !== "object" || gl === null
    || "domElement" in gl || "canvas" in gl)) return gl
  return {
    antialias: true, powerPreference: "high-performance",
    stencil: false, alpha: false, ...gl,
  }
}

/**
 * Perda de contexto WebGL (Agente 1): reset de driver, suspensão do
 * Steam Deck ou troca de GPU derrubam o contexto e a cena congela
 * num quadro preto até o navegador restaurar — o three reinicializa
 * sozinho no `webglcontextrestored`, mas sem sinal o jogador lê
 * "travou" e fecha o jogo no meio da partida. O Canvas mostra um
 * aviso sóbrio sobre a cena enquanto o contexto está fora e some
 * sozinho na restauração; nenhum estado do jogo é tocado.
 */
export type SceneContextState = "ok" | "lost"

export function nextSceneContextState(
  state: SceneContextState,
  event: "lost" | "restored",
): SceneContextState {
  if (event === "lost") return "lost"
  return state === "lost" ? "ok" : state
}

export const SCENE_CONTEXT_LOST_MESSAGE =
  "A placa de vídeo reiniciou. Aguardando ela voltar — a cena continua de onde parou."

/**
 * Tamanho/origem do container (Agente 1): o R3F usa top/left p/
 * converter ponteiro em NDC, mas a medição só comparava
 * width/height — container que muda de lugar sem mudar de tamanho
 * (rolagem da página, layout que empurra a cena) mantinha a origem
 * velha e o ponteiro caía deslocado. Igual nos quatro campos
 * devolve o objeto anterior (sem re-render); qualquer diferença
 * devolve o retângulo novo.
 */
export interface CanvasSize {
  width: number
  height: number
  top: number
  left: number
}

export function nextCanvasSize(
  prev: CanvasSize, rect: CanvasSize,
): CanvasSize {
  return prev.width === rect.width && prev.height === rect.height
    && prev.top === rect.top && prev.left === rect.left
    ? prev
    : { width: rect.width, height: rect.height, top: rect.top, left: rect.left }
}

class CanvasErrorBoundary extends Component<
  { set: (error: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    this.props.set(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Sem sistema de pointer events do R3F por padrão (Agente 1):
 * nenhum elemento da cena (nem do laboratório) usa onClick/
 * onPointer* de mesh — câmera e interação leem DOM/gamepad
 * direto (NoePlayer, ArcaScene). O gerenciador padrão só
 * registrava 8 listeners no container e raycastava a cena a
 * cada pointermove p/ ninguém, além de reter o código de
 * eventos no bundle. Quem um dia precisar passa `events`
 * explícito e o comportamento volta inteiro; sem ele o
 * configure deixa o mock inerte do próprio R3F.
 */
export function sceneEventsDefault(
  events: CanvasProps["events"],
): CanvasProps["events"] {
  return events
}

/**
 * Frameloop só entra no configure quando a prop muda (Agente 1):
 * o configure do R3F trata `frameloop` ausente como "always" e o
 * efeito do Canvas roda a cada render, então qualquer re-render
 * da página pausada (tecla na busca do códice, slider de câmera)
 * religava o loop a 60 fps atrás do painel — a cena voltava p/
 * `demand` no efeito dela, mas cada render custava dois
 * `setFrameloop` e o relógio zerado nas duas viradas. Mesma régua
 * do DPR: prop igual à aplicada, o configure recebe o valor
 * vigente da store (o que a cena ligou p/ a pausa) e não vira
 * nada; prop nova é declaração e entra mesmo contra o vigente.
 * `applied` null = configure nunca rodou (estreia vale a prop,
 * ausente cai no default do R3F).
 */
export function canvasFrameloopForConfigure(
  prop: CanvasProps["frameloop"],
  applied: CanvasProps["frameloop"] | null,
  current: CanvasProps["frameloop"],
): CanvasProps["frameloop"] {
  return applied !== null && prop === applied ? current ?? prop : prop
}

export function Canvas(props: CanvasProps) {
  const {
    ref,
    children,
    fallback,
    style,
    gl,
    events,
    eventSource,
    eventPrefix,
    shadows,
    linear,
    flat,
    legacy,
    orthographic,
    frameloop,
    dpr,
    performance,
    raycaster,
    camera,
    scene,
    onPointerMissed,
    onCreated,
    resize: _resize,
    ...rest
  } = props
  // Catálogo enxuto em vez do namespace inteiro do three (ver topo).
  useMemo(() => extend(SCENE_CATALOGUE), [])
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rootRef = useRef<ReturnType<typeof createRoot> | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0, top: 0, left: 0 })
  const [error, setError] = useState<unknown>(null)
  const [contextState, setContextState] = useState<SceneContextState>("ok")
  useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement)
  const missedRef = useRef(onPointerMissed)
  missedRef.current = onPointerMissed
  const createdRef = useRef(onCreated)
  createdRef.current = onCreated
  // DPR só entra no configure quando a prop muda: o configure do R3F
  // reseta o DPR para o teto da UI sempre que ele difere, e este
  // efeito roda a cada render — sem isto, qualquer re-render da
  // página desfazia o cap do degrau adaptativo da cena (Agente 1).
  const appliedDprRef = useRef<{ prop: CanvasDprProp; device: number } | null>(null)
  // Frameloop idem DPR (ver canvasFrameloopForConfigure): a prop
  // aplicada e a store do root p/ ler o valor vigente que a cena
  // ligou — sem isto o configure de cada render desfazia a pausa.
  const appliedFrameloopRef =
    useRef<{ prop: CanvasProps["frameloop"] } | null>(null)
  const storeRef =
    useRef<ReturnType<ReturnType<typeof createRoot>["render"]> | null>(null)
  // DPR do aparelho vigente (Agente 1): trocar de monitor ou dar
  // zoom muda devicePixelRatio sem mudar o tamanho CSS, e o
  // ResizeObserver não dispara — sem ouvir a resolução, o buffer
  // ficava na escala do monitor anterior. O matchMedia de
  // resolução dispara exatamente nessa troca; cada valor novo
  // rearma a escuta p/ o próximo.
  const [deviceDpr, setDeviceDpr] = useState(() =>
    typeof window === "undefined" ? 1 : window.devicePixelRatio)
  useEffect(() => {
    const query = window.matchMedia(`(resolution: ${deviceDpr}dppx)`)
    const onChange = () => setDeviceDpr(window.devicePixelRatio)
    query.addEventListener("change", onChange)
    return () => query.removeEventListener("change", onChange)
  }, [deviceDpr])

  // Erro dentro da cena sobe para o error boundary de fora (mesmo
  // comportamento do Canvas padrão).
  if (error) throw error

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const measure = () => {
      const rect = container.getBoundingClientRect()
      setSize((prev) => nextCanvasSize(prev, rect))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    // ResizeObserver não dispara quando o container só muda de
    // lugar (rolagem/layout): sem ouvir scroll/resize da janela, a
    // origem top/left ficava velha (ver nextCanvasSize). Medir é
    // barato e setSize desiste se nada mudou.
    window.addEventListener("scroll", measure, { passive: true, capture: true })
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      window.removeEventListener("scroll", measure, { capture: true })
      window.removeEventListener("resize", measure)
    }
  }, [])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.width <= 0 || size.height <= 0) return
    if (!rootRef.current) rootRef.current = createRoot(canvas)
    const root = rootRef.current
    const dprProp = dpr as CanvasDprProp
    const dprChanged = appliedDprRef.current === null
      || canvasDprNeedsReapply(
        appliedDprRef.current.prop, dprProp,
        appliedDprRef.current.device, deviceDpr,
      )
    if (dprChanged) appliedDprRef.current = { prop: dprProp, device: deviceDpr }
    const configureFrameloop = canvasFrameloopForConfigure(
      frameloop,
      appliedFrameloopRef.current
        ? appliedFrameloopRef.current.prop : null,
      storeRef.current?.getState().frameloop,
    )
    appliedFrameloopRef.current = { prop: frameloop }
    const dprCeiling = canvasDprCeiling(dprProp, deviceDpr)
    // Sem cancelamento entre renders (como o Canvas padrão): a página
    // re-renderiza durante o loading e cancelar o configure pendente
    // travaria o Suspense da cena no meio da fila de GLBs.
    void (async () => {
      await root.configure({
        gl: sceneGlDefaults(gl),
        scene,
        events: sceneEventsDefault(events),
        shadows,
        linear,
        flat,
        legacy,
        orthographic,
        frameloop: configureFrameloop,
        dpr: dprChanged ? dpr : undefined,
        performance,
        raycaster,
        camera,
        size,
        onPointerMissed: (...args: Parameters<NonNullable<CanvasProps["onPointerMissed"]>>) =>
          missedRef.current?.(...args),
        onCreated: (state: RootState) => {
          state.events.connect?.(
            eventSource
              ? "current" in eventSource
                ? eventSource.current
                : eventSource
              : containerRef.current,
          )
          if (eventPrefix) {
            state.setEvents({
              compute: (event, state) => {
                const x = (event as unknown as Record<string, number>)[`${eventPrefix}X`]
                const y = (event as unknown as Record<string, number>)[`${eventPrefix}Y`]
                state.pointer.set(
                  (x / state.size.width) * 2 - 1,
                  -(y / state.size.height) * 2 + 1,
                )
                state.raycaster.setFromCamera(state.pointer, state.camera)
              },
            })
          }
          createdRef.current?.(state)
        },
      })
      storeRef.current = root.render(
        <CanvasErrorBoundary set={setError}>
          <CanvasDprCeilingContext.Provider value={dprCeiling}>
            <Suspense fallback={null}>{children ?? null}</Suspense>
          </CanvasDprCeilingContext.Provider>
        </CanvasErrorBoundary>,
      )
    })()
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas) return () => unmountComponentAtNode(canvas)
  }, [])

  // Aviso de contexto perdido (ver SCENE_CONTEXT_LOST_MESSAGE):
  // preventDefault no lost é o que permite ao navegador restaurar o
  // contexto depois; o three cuida de reinicializar os recursos.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onLost = (event: Event) => {
      event.preventDefault()
      setContextState((prev) => nextSceneContextState(prev, "lost"))
    }
    const onRestored = () =>
      setContextState((prev) => nextSceneContextState(prev, "restored"))
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onRestored)
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        pointerEvents: eventSource ? "none" : "auto",
        ...style,
      }}
      {...rest}
    >
      <canvas ref={canvasRef} style={{ display: "block" }}>
        {fallback}
      </canvas>
      {contextState === "lost" && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            padding: "1rem",
            textAlign: "center",
            background: "rgba(12, 10, 8, 0.82)",
            color: "#e8dcc8",
            fontSize: "1rem",
          }}
        >
          {SCENE_CONTEXT_LOST_MESSAGE}
        </div>
      )}
    </div>
  )
}
