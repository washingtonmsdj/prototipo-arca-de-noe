import {
  Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo,
  useRef, useState, type ComponentProps,
} from "react"
import { useFrame, useLoader, useThree } from "@react-three/fiber"
import { ArcaGLBLoader } from "./glb-loader"
import { useCanvasDprCeiling } from "./scene-dpr"
import { frameloopNeedsApply, sceneFrameloop } from "./scene-frameloop"
import { scheduleScenePrefetch } from "./scene-prefetch"
import { useAdaptiveEnvironmentQuality } from "./environment-adaptativo-hook"
import {
  Box3, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Material, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Sphere, Vector3,
} from "three"
import { LeanOrbitControls } from "./player-orbit"
import { ARCA_ASSETS } from "./assets"
import { NoePlayer } from "./NoePlayer"
import { RampAccess } from "./RampAccess"
import { EnclosureSigns } from "./EnclosureSigns"
import { EnclosureColliders } from "./EnclosureColliders"
import { PlannedEnclosures } from "./PlannedEnclosureWalls"
import { ServiceZones } from "./ServiceZones"
import { HousingFixtures } from "./HousingFixtures"
import {
  buildMergedVisual, disposeMergedVisual, freezeStaticSubtree,
} from "./collision-proxy"
import { createWoodMaterial, inheritGlbMaterialTraits } from "./wood-material"
import type { FamilyHelperVisual } from "./player-family-avatars"
import type {
  AnimalArrival, ConstructionSnapshot, ModuleVisual,
} from "../game/scene-contract"
import type { GameEvent } from "../game/actions"
import type { GameState } from "../game/state"
import {
  OFFERING_SMOKE_PUFFS,
  offeringSmokeBoundingSphere, offeringSmokePuffPose,
  ARRIVAL_POLL_SECONDS, arrivalBoundingSphere, arrivalDurationSeconds,
  arrivalPose,
  coverPanelPieces, defaultOrderPlan, placementsByGroup,
  createModuleAnchorXCache, helperDestination, helperVisualPhase,
  helperVisualSignature, moduleAnchorX, type ModuleAnchorXCache,
  hullPieceCapacity, interiorDrawVisible, familyDrawVisible,
  hullPieceSlotCount, hullPiecesForModule, juvenileGrowthProgress,
  PREACH_LISTEN_SECONDS, PREACH_ROSTER, STAGED_NAV_OFF_Y,
  arrivalGuidePieces, birdActionForState, canActAtChallon,
  canPreachAt, challonPieces, deckAccessPieces, doorLeafPieces,
  doorLeafRotationY,
  FOOD_STOCK_FULL_DAYS, foodStockPieces, insideFamilyPosts,
  neighborCueForState,
  objectiveSite, playerInputFromDesktopView, quantizeGrowthProgress,
  SCENE_ADAPTIVE_ENVIRONMENT, sceneEnvironmentLayersOff,
  adaptiveDpr, createDeclaredFpsSampler, sceneMacroStateForState,
  sceneTickDeltaSeconds,
  stepDeclaredFpsSampler, type DeclaredFpsSamplerState,
  sceneEnvironmentForState, sealBandPieces, sceneEnvironmentSignature,
  sceneModuleSummary, scenePublishNeedsFull, type ScenePublishKey,
  stagedNavigationPieces, uiSensitivityFromStorage,
  type HullPiece, type PlayerInputProps, type SceneBirdAction,
  type SceneEnvironmentState, type SceneFarewellTone,
  type SceneInsideRound, type SceneSocialCue, type StagedNavPiece,
} from "./construction-play"
import {
  DEFAULT_PLAYER_CAMERA_SETTINGS, DEFAULT_PLAYER_INPUT_BINDINGS,
  createGameplayGamepadState, isInteractKeyboardEvent,
  normalizePlayerInputBindings, readGameplayGamepad,
  selectGameplayGamepad,
  type PlayerCameraSettings, type PlayerInputBindings,
} from "./player-input"
import type { AvatarCalloutCue } from "./player-callout"
import type { EnvironmentQuality } from "./environment-config"
import {
  buildRoute, createMover, type AgeBand, type MoverState,
} from "./player-movement"
import type { AnimalPlacement } from "./animal-silhouettes"

/**
 * Code-split da cena (cobrança QA rodada 6: chunk ArcaScene
 * 1.266.260 B > teto 1.050.000 após a integração das rodadas 5–6).
 * Entorno, canteiro, interior, família, vizinhos e animais internos
 * são leitura visual sem colisão própria: entram lazy, cada um no seu
 * Suspense, e saem do chunk principal sem mudar draw calls nem
 * colisão. Paredes/recintos/colisores/rampa/jogador seguem estáticos
 * porque o grid de colisão nasce deles no primeiro frame.
 */
const ArcaEnvironment = lazy(() => import("./environment-scene")
  .then((m) => ({ default: m.ArcaEnvironment })))
const ArcaCanteiroVivo = lazy(() => import("./environment-canteiro")
  .then((m) => ({ default: m.ArcaCanteiroVivo })))
const ArcaInteriorVivo = lazy(() => import("./environment-interior")
  .then((m) => ({ default: m.ArcaInteriorVivo })))
const ArcaPouso = lazy(() => import("./environment-pouso")
  .then((m) => ({ default: m.ArcaPouso })))
/**
 * Camadas opt-in da frente 5 (rodada 12): um componente unificado
 * lazy, com o estado macro real na obra e o subconjunto vivo
 * (trilhas/vida/luz) na exploração finalizada; camadas já integradas
 * desligadas (sceneEnvironmentLayersOff) p/ não duplicar.
 */
// Só as camadas entram lazy: o controlador adaptativo (hook leve)
// vive na cena; o chunk (~92 KB) é pré-buscado ocioso no título.
const ArcaAmbienteUnificado = lazy(() => import("./environment-unificado")
  .then((m) => ({ default: m.ArcaAmbienteUnificado })))
const FamilyAvatars = lazy(() => import("./player-family-avatars")
  .then((m) => ({ default: m.FamilyAvatars })))
const AnimalBlocks = lazy(() => import("./AnimalBlocks")
  .then((m) => ({ default: m.AnimalBlocks })))
const Neighbors = lazy(async () => {
  const m = await import("./player-neighbors")
  const crowd = m.createNeighborCrowd(16, [-24, -0.3, 104])
  return {
    default: (props: {
      paused?: boolean
      getPlayerPosition?: () => readonly [number, number, number] | null
      socialCue?: SceneSocialCue
      farewellTone?: SceneFarewellTone
      stance?: string | null
      beat?: number | null
    }) => (
      <m.Neighbors
        neighbors={crowd}
        paused={props.paused}
        getPlayerPosition={props.getPlayerPosition}
        socialCue={props.socialCue}
        farewellTone={props.farewellTone}
        stance={props.stance as never}
        beat={props.beat}
      />
    ),
  }
})

/**
 * Contrato de cena da frente 4 carregado sob demanda: import estático
 * puxaria o núcleo de gameplay (catálogo de 379 módulos/162 grupos)
 * para o chunk da cena mesmo no modo arca finalizada. Só tipos entram
 * estáticos (apagados na compilação); o código só baixa com a prop.
 */
type SceneContract = typeof import("../game/scene-contract")
  & Pick<typeof import("../game/actions"),
    "defaultContext" | "assignHelperOrder" | "setDoorOpen"
    | "preachToNeighbors">
  & Pick<typeof import("../game/state"), "createGame">
  & Pick<typeof import("../game/integration"),
    "beatOf" | "objectiveSnapshot">
  & Pick<typeof import("../game/society"),
    "farewellTone" | "neighborStance">
  & Pick<typeof import("../game/voyage"),
    "openWindow" | "sendRaven" | "sendDove">

async function loadSceneContract(): Promise<SceneContract> {
  const [contract, actions, state, integration, society, voyage] =
    await Promise.all([
      import("../game/scene-contract"),
      import("../game/actions"),
      import("../game/state"),
      import("../game/integration"),
      import("../game/society"),
      import("../game/voyage"),
    ])
  return {
    ...contract,
    defaultContext: actions.defaultContext,
    assignHelperOrder: actions.assignHelperOrder,
    setDoorOpen: actions.setDoorOpen,
    preachToNeighbors: actions.preachToNeighbors,
    createGame: state.createGame,
    beatOf: integration.beatOf,
    objectiveSnapshot: integration.objectiveSnapshot,
    farewellTone: society.farewellTone,
    neighborStance: society.neighborStance,
    openWindow: voyage.openWindow,
    sendRaven: voyage.sendRaven,
    sendDove: voyage.sendDove,
  }
}

interface ArcaSceneProps {
  birds?: boolean
  doorOpen: boolean
  paused: boolean
  onInteract?: () => void
  onNearDoor?: (near: boolean) => void
  /**
   * Modo construção (frente 1, rodada 5): consome o contrato de cena da
   * frente 4 (constructionSnapshot/diffModuleVisuals/sceneTick) e desenha
   * marcadores de módulo + canteiro/família pelo estado do núcleo.
   * Padrão desligado: a cena segue o modo arca finalizada, sem tick.
   */
  constructionMode?: boolean
  /** Estado do núcleo; sem ele, o modo construção nasce um jogo novo. */
  gameState?: GameState | null
  /** Recebe o estado após cada tick aplicado (e os eventos do núcleo). */
  onGameStateChange?: (state: GameState, events: GameEvent[]) => void
  /** Segundos de jogo por segundo real no modo construção. Padrão 60. */
  constructionSpeed?: number
  /**
   * Ordens iniciais da família quando ninguém tem ordem (jogo novo):
   * sem isto o modo construção nasce parado esperando a UI de ordens.
   * Ordem do jogador nunca é sobrescrita. Padrão ligado no modo.
   */
  constructionAutoOrders?: boolean
  /**
   * Entrada do jogador (bloqueador Deck): quando a UI passar, manda;
   * sem props a cena lê a ponte desktop (window.arcaDesktop.
   * getInputSettings) e a sensibilidade persistida da UI, e repassa
   * ao NoePlayer — sensibilidade/inverter Y/zona morta/bindings com
   * efeito real no gameplay.
   */
  cameraSettings?: Partial<PlayerCameraSettings>
  inputBindings?: Partial<PlayerInputBindings>
  /**
   * Chamada curta atômica (cue+beat+id, rodada 27): a UI passa o
   * mesmo evento que dispara som/legenda; a cena repassa a Noé e
   * família. Sem prop, ninguém chama — gesto nunca nasce sozinho.
   * Beat divergente do beat da cena é recusado fail-closed no avatar.
   */
  calloutCue?: AvatarCalloutCue | null
  /**
   * Ambiente adaptativo por FPS declarado (Agente 1): ligado por
   * padrão no modo construção, teto "alta" e alvo 60 — só desce
   * qualidade/decoração sob FPS baixo sustentado, nunca corta
   * conteúdo do estado nem passa do orçamento das camadas.
   * `declaredFps` da UI, quando presente, manda no lugar do
   * amostrador interno da cena (média de 0,5 s do loop de render).
   */
  adaptiveEnvironment?: boolean
  declaredFps?: number
  adaptiveTargetFps?: number
}

/**
 * Lê configurações de entrada: ponte desktop (Electron/Deck) tem
 * prioridade; sensibilidade única da UI (localStorage) é o fallback
 * web. Recarrega ao montar, ao focar a janela e ao despausar (o
 * remapeamento acontece nos painéis, com o jogo pausado).
 */
function usePlayerInputProps(
  paused: boolean,
  override: PlayerInputProps,
): PlayerInputProps {
  const [loaded, setLoaded] = useState<PlayerInputProps>({})
  const hasOverride = override.cameraSettings !== undefined
    || override.inputBindings !== undefined
  useEffect(() => {
    if (hasOverride) return
    let alive = true
    const load = () => {
      const sensitivity = uiSensitivityFromStorage(
        typeof localStorage !== "undefined" ? localStorage : null,
      )
      const bridge = (globalThis as {
        arcaDesktop?: { getInputSettings?: () => Promise<unknown> }
      }).arcaDesktop
      if (!bridge?.getInputSettings) {
        if (alive) setLoaded(playerInputFromDesktopView(null, sensitivity))
        return
      }
      bridge.getInputSettings()
        .then((view) => {
          if (alive) {
            setLoaded(playerInputFromDesktopView(view, sensitivity))
          }
        })
        .catch(() => {
          if (alive) setLoaded(playerInputFromDesktopView(null, sensitivity))
        })
    }
    load()
    window.addEventListener("focus", load)
    return () => {
      alive = false
      window.removeEventListener("focus", load)
    }
  }, [hasOverride, paused])
  return hasOverride ? override : loaded
}

/**
 * Orçamento da integração (rodada 5), passagem principal, medido pelos
 * orçamentos declarados de cada componente (canteiroBudget,
 * interiorBudget, FAMILY_DRAW_CALLS, neighborBudget):
 * cena rodada 4 ~97 → +41 dos componentes plugados = ~138, +2 dos
 * modelos próprios de animais (30→47 malhas, frente 3 em paralelo) = ~155;
 * modo construção soma 1 (marcadores instanciados dos 379 módulos) e,
 * na rodada 6, +1 da chegada de animais quando um grupo está a caminho
 * (instanciado, até 14 indivíduos; ajudantes andam nos mesmos 13 da
 * família). Total construção ~157 (casco fechado); durante a obra ~130
 * (exterior final oculto, casco em blocagem +1). Shadow pass: +8 (canteiro 4,
 * interior 4); família/vizinhos/Noé/chegada são móveis e ficam fora do
 * mapa estático (sombra de contato segue o personagem — projetar no
 * mapa congelava a sombra onde ele estava no último refresh).
 * Triângulos adicionados: ~70 mil estimados sobre ~1,06 M da cena.
 * Rodada 8 (SCENE_ENVIRONMENT_BUDGET): viagem no pico ~167
 * (construção 157 + chuva 2 + águas 4 + atmosfera 2 + selo 1 + challon 1;
 * família/vizinhos/canteiro escondidos na viagem -33); epílogo
 * ~135 (pouso 8 + arco 1 + fumaça 1, vale antigo escondido -32).
 * Cobertura removida: painéis +1 e exterior final -13. Ave +6 só no dia
 * do envio. Rodada 10 (SCENE_BEATS_BUDGET): farol/estoque/porta em
 * blocagem/acessos/guia +1 cada. Rodada 11: navegação por etapa até
 * +5 meshes individuais ativas na obra (pico da fase +6 com farol/
 * estoque/folha) e challon +1 na viagem (pico ~167). Rodada 12:
 * camadas opt-in da frente 5 por estado, sem duplicar
 * base/canteiro/interior/pouso — obra +17, embarque +5,
 * viagem +10 (pico ~177), epílogo +6 (modo livre +14), medido por
 * unifiedEnvironmentBudget e travado em teste
 * (SCENE_ENVIRONMENT_LAYERS_BUDGET). Esconder é
 * visible=false: proxies de colisão nunca saem do grafo e o grid é o
 * mesmo (chão colidível segue o do vale). Componentes de evento são
 * noCollision; a única colisão nova é a navegação por etapa durante
 * a obra — casco fechado desliga as peças (subterrâneas) e a colisão
 * final volta a ser exatamente a original. Sincronia Agente 2 rodada
 * 19: animais 47→59 malhas (+12); Agente 2 rodadas seguintes:
 * 59→75 (+16), 75→85 (+10), 85→91 (+6), 91→94 (+3), 94→103 (+9),
 * 103→111 (+8), 111→114 (+3), 114→117 (+3), 117→123 (+6), 123→127 (+4)
 * e 127→129 (+2), 129→132 (+3), 132→133 (+1), 133→138 (+5), 138→141 (+3), 141→144 (+3), 144→146 (+2), 146→148 (+2), 148→151 (+3), 151→154 (+3), 154→157 (+3), 157→160 (+3), 160→162 (+2)
 * — picos acima sobem +115 no total (viagem ~277, epílogo ~241,
 * já com a folha da porta fundida 17→2);
 * constantes em construction-play.ts.
 */
export const SCENE_INTEGRATION_BUDGET = {
  before: 97,
  canteiro: 7,
  interior: 8,
  family: 13,
  neighbors: 13,
  after: 255,
  constructionMarkers: 1,
  animalArrival: 1,
  hullPieces: 1,
  exteriorFinal: 13,
  animalBlockage: 162,
  constructionTotal: 257,
  growingTotal: 245,
  shadowAdded: 8,
  /** Rodada 12: camadas de ambiente por estado (só construção). */
  environmentLayersObra: 17,
  environmentLayersEmbarque: 5,
  environmentLayersViagem: 10,
  environmentLayersPouso: 6,
  voyagePeakTotal: 277,
  epilogueTotal: 241,
  /** Adaptativo: teto = camadas acima; alívio só decorativo, 0 novo. */
  adaptiveAddedDrawCalls: 0,
} as const

// GLBs de runtime são comprimidos com Meshopt (scripts/optimize-assets.mjs)
// e estáticos por contrato: loader enxuto próprio (glb-loader.ts) no
// lugar do GLTFLoader genérico, equivalência travada por teste.
function useArcaGLTF(url: string) {
  return useLoader(ArcaGLBLoader, url)
}

interface PreparedArca {
  root: Group
  // Visual fundido do exterior (join por material × setor). As meshes
  // originais elegíveis ficam invisíveis no root como proxies de colisão.
  visual: Group
  doorPivot: Object3D
  // Folha da porta fundida por material no espaço da dobradiça
  // (17 meshes → 2 draw calls); proxies originais seguem no pivô.
  doorVisual: Group
  materials: Map<string, MeshStandardMaterial>
}

// Join visual com proxies de colisão: mecanismo em collision-proxy.ts
// (rodadas 2–3). Exterior: só a subárvore da porta animada fica fora;
// andáveis (142) entram pelo mesmo mecanismo — a colisão lê o proxy
// invisível pelo nome original, idêntica à de antes. Setores ao longo
// dos 135 m do casco para o frustum continuar cortando por região:
// 11 grupos medidos + folha da porta fundida em 2 = 13 draw calls (antes 1.127).
const MERGE_SECTORS = 6
const MERGE_SECTOR_WIDTH = 135 / MERGE_SECTORS
const exteriorSector = (center: Vector3) =>
  String(MathUtils.clamp(
    Math.floor((center.x + 67.5) / MERGE_SECTOR_WIDTH),
    0,
    MERGE_SECTORS - 1,
  ))

// Terreno do canteiro (420 x 322 m, 554 meshes, material único): grade
// de 105 m = 12 grupos medidos, frustum corta por região do canteiro.
const terrainSector = (center: Vector3) =>
  `${Math.floor((center.x + 210) / 105)}:${Math.floor((center.z + 161) / 105)}`

/**
 * Troca os materiais chapados do GLB (sem UV, cor única) por madeira
 * procedural em shader (wood-material.ts, rodada 4): veio/tábua/junta
 * de betume calculados da posição em metros, zero bytes/draw calls.
 * Juntas viram betume aplicado; fixação segue metal chapado. A folha
 * da porta usa veio em espaço local para acompanhar a dobradiça.
 */
function convertWoodMaterials(
  root: Object3D,
  options: { doorSubtree?: Set<Object3D>; preserveColor?: boolean } = {},
): Map<string, MeshStandardMaterial> {
  const materials = new Map<string, MeshStandardMaterial>()
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const localSpace = options.doorSubtree?.has(object) ?? false
    const convert = (source: Material) => {
      const key = `${source.uuid}|${localSpace ? "local" : "world"}`
      let material = materials.get(key)
      if (!material) {
        const joint = /Juntas/i.test(source.name)
        const metal = /Fixacao/i.test(source.name)
        const sourceColor = (source as MeshStandardMaterial).color
        const color = joint ? "#38291e"
          : metal ? "#716356"
          : options.preserveColor && sourceColor ? sourceColor.clone()
          : "#89613e"
        material = metal
          ? new MeshStandardMaterial({
            name: source.name,
            color,
            roughness: 0.75,
            metalness: 0.15,
            side: DoubleSide,
          })
          : createWoodMaterial({
            name: source.name || "Madeira_Interior_Runtime",
            color,
            roughness: 0.9,
            variant: joint ? "betume" : "madeira",
            localSpace,
          })
        // Traços do loader sobrevivem à troca p/ madeira: cor de
        // vértice/flatShading (COLOR_0, NORMAL ausente — sem isto a
        // cor sumia ou a peça sem normais saía preta) e alphaMode/
        // emissive do glTF (BLEND/MASK/emissivo não viram opaco).
        inheritGlbMaterialTraits(material, source as MeshStandardMaterial)
        materials.set(key, material)
      }
      return material
    }
    object.material = Array.isArray(object.material)
      ? object.material.map(convert) : convert(object.material)
  })
  return materials
}

function prepareStaticMeshes(root: Object3D, castShadow: boolean) {
  root.traverse((object) => {
    if (!(object as Mesh).isMesh) return
    const mesh = object as Mesh
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
  })
}

function ArcaModel({ doorOpen, paused, hideExterior = false, hideDoorLeaf = false }:
  ArcaSceneProps & { hideExterior?: boolean; hideDoorLeaf?: boolean }) {
  const { gl } = useThree()
  const gltf = useArcaGLTF(ARCA_ASSETS.arca)
  const prepared = useMemo<PreparedArca>(() => {
    const root = gltf.scene.clone(true)
    prepareStaticMeshes(root, true)
    const doorPivot = root.getObjectByName("PORTA_ARCA_DOBRADICA_ANIMADA")
    if (!doorPivot) throw new Error("O modelo exportado não contém a dobradiça da porta.")

    const doorSubtree = new Set<Object3D>()
    doorPivot.traverse((object) => doorSubtree.add(object))
    // glTF defaults unassigned materials to metallic white. Interior floors
    // have no assigned material, while the procedural wood lost its color.
    const materials = convertWoodMaterials(root, { doorSubtree })
    const { visual } = buildMergedVisual(root, {
      name: "ArcaExterior",
      exclude: (mesh) => doorSubtree.has(mesh),
      sectorKey: exteriorSector,
      castShadow: true,
      receiveShadow: true,
    })
    // Folha da porta: 17 meshes (11 fixação + 6 madeira) fundem por
    // material no espaço da dobradiça → 2 draw calls, girando com o
    // pivô. Proxies invisíveis continuam filhos do pivô, então a
    // colisão dinâmica da porta lê os mesmos nós. O veio local da
    // madeira passa a ancorar no espaço do pivô (metros, contínuo
    // entre peças) em vez do espaço local de cada peça.
    const { visual: doorVisual } = buildMergedVisual(doorPivot, {
      name: "PortaArca",
      bakeRelativeTo: doorPivot,
      castShadow: true,
      receiveShadow: true,
    })
    doorPivot.add(doorVisual)
    // ~1.128 nós estáticos (proxies incluídos) fora do custo de
    // matriz por frame; só a dobradiça da porta continua automática.
    freezeStaticSubtree(root, doorSubtree)
    return { root, visual, doorPivot, doorVisual, materials }
  }, [gltf.scene])

  useEffect(() => () => {
    prepared.materials.forEach(material => material.dispose())
    disposeMergedVisual(prepared.visual)
    disposeMergedVisual(prepared.doorVisual)
  }, [prepared])

  useEffect(() => { gl.shadowMap.needsUpdate = true }, [gl, prepared])

  // Pose inicial da folha (Agente 1): a dobradiça do GLB nasce
  // fechada e o useFrame retorna cedo pausado — save com a porta
  // aberta desenhava folha (e colisão dos proxies filhos do pivô)
  // fechada atrás do título/pausa e balançava ao despausar. Nasce
  // no alvo do estado, antes da pintura; trocar de estado depois
  // segue animando no useFrame. Uma vez por modelo preparado.
  const doorPosePrepared = useRef<PreparedArca | null>(null)
  useLayoutEffect(() => {
    if (doorPosePrepared.current === prepared) return
    doorPosePrepared.current = prepared
    prepared.doorPivot.rotation.y = doorLeafRotationY(doorOpen)
  }, [prepared, doorOpen])

  // Casco em crescimento (rodada 7): exterior final e folha da porta
  // só aparecem quando o núcleo fecha a etapa 5 / constrói a PORTA.
  // Proxies de colisão (root) nunca saem: colisão idêntica nos modos.
  useEffect(() => {
    prepared.visual.visible = !hideExterior
    prepared.doorPivot.visible = !hideDoorLeaf
    gl.shadowMap.needsUpdate = true
  }, [gl, prepared, hideExterior, hideDoorLeaf])

  useFrame((_, delta) => {
    if (paused) return
    const target = doorLeafRotationY(doorOpen)
    if (Math.abs(prepared.doorPivot.rotation.y - target) < 0.001) return
    gl.shadowMap.needsUpdate = true
    // Teto visual: voltar de suspensão não estala a folha de uma vez.
    const blend = 1 - Math.exp(-Math.min(delta, 0.05) * 5)
    prepared.doorPivot.rotation.y = MathUtils.lerp(
      prepared.doorPivot.rotation.y,
      target,
      blend,
    )
  })

  return <>
    <primitive object={prepared.root} dispose={null} />
    <primitive object={prepared.visual} dispose={null} />
  </>
}

function InteriorModel() {
  const gltf = useArcaGLTF(ARCA_ASSETS.interior)
  const prepared = useMemo(() => {
    const root = gltf.scene.clone(true)
    // 381 dos 384 nós são recintos legados já ocultos e sem colisão: o
    // plano calculado (plannedEnclosures) é a fonte visual/colisão.
    // Remover do clone (GLB intacto) corta o custo de traverse/matrizes
    // sem mudar um pixel nem um hit de colisão. Sobram 3 meshes visíveis
    // (Manejo/Reserva), fundidas em 1 draw call pelo mesmo mecanismo.
    const legacyEnclosure = /^(?:INF|MED|SUP)-(?:BB|BE)-\d{2}__/
    const legacy: Object3D[] = []
    root.traverse(object => {
      if (legacyEnclosure.test(object.name)) legacy.push(object)
    })
    legacy.forEach(object => object.removeFromParent())
    prepareStaticMeshes(root, false)
    const materials = convertWoodMaterials(root, { preserveColor: true })
    const { visual } = buildMergedVisual(root, {
      name: "ArcaInterior",
      castShadow: false,
      receiveShadow: true,
    })
    freezeStaticSubtree(root)
    return { root, visual, materials }
  }, [gltf.scene])
  useEffect(() => () => {
    prepared.materials.forEach(material => material.dispose())
    disposeMergedVisual(prepared.visual)
  }, [prepared])
  return <>
    <primitive object={prepared.root} dispose={null} />
    <primitive object={prepared.visual} dispose={null} />
  </>
}

function TerrainModel() {
  const gltf = useArcaGLTF(ARCA_ASSETS.terrain)
  const prepared = useMemo(() => {
    const root = gltf.scene.clone(true)
    prepareStaticMeshes(root, false)
    // 554 meshes (380 de árvores, rochas, andáveis Terrain_): todas viram
    // proxy invisível de colisão e o visual funde por grade de 105 m.
    const { visual } = buildMergedVisual(root, {
      name: "TerrenoCanteiro",
      sectorKey: terrainSector,
      castShadow: false,
      receiveShadow: true,
    })
    freezeStaticSubtree(root)
    return { root, visual }
  }, [gltf.scene])
  useEffect(() => () => disposeMergedVisual(prepared.visual), [prepared])
  return <>
    <primitive object={prepared.root} dispose={null} />
    <primitive object={prepared.visual} dispose={null} />
  </>
}

function ArcaCamera() {
  const { camera, gl } = useThree()
  const gltf = useArcaGLTF(ARCA_ASSETS.arca)

  useEffect(() => {
    const perspective = camera as PerspectiveCamera
    const bounds = new Box3().setFromObject(gltf.scene)
    const sphere = bounds.getBoundingSphere(new Sphere())
    const controls = new LeanOrbitControls(camera, gl.domElement)
    controls.target.copy(sphere.center)
    controls.minDistance = 2
    controls.maxDistance = sphere.radius * 10
    controls.maxPolarAngle = Math.PI / 2 - 0.02
    perspective.fov = 46
    const halfFov = Math.min(MathUtils.degToRad(23), Math.atan(Math.tan(MathUtils.degToRad(23)) * perspective.aspect))
    const distance = sphere.radius / Math.sin(halfFov) * 1.1
    perspective.position.copy(sphere.center).add(new Vector3(-1, 0.55, 1).normalize().multiplyScalar(distance))
    perspective.near = 0.1
    perspective.far = sphere.radius * 30
    controls.update()
    perspective.updateProjectionMatrix()
    return () => controls.dispose()
  }, [camera, gl, gltf.scene])

  return null
}

/**
 * Elenco neutro da integração (rodada 5): família em postos declarados
 * do canteiro (estoque, madeira, betume, forja, poço, base da rampa,
 * costado sul), ociosa no modo arca finalizada; no modo construção a
 * fase/ordem vêm do núcleo e só a posição continua declarada aqui até
 * a cena ter deslocamento próprio dos ajudantes. Cota do pátio -0,3 m,
 * a mesma do layout do canteiro (environment-canteiro-config).
 */
const FAMILY_POSTS: Record<string, {
  position: readonly [number, number, number]
  yaw: number
}> = {
  esposa: { position: [-86, -0.3, 44], yaw: Math.PI },
  sem: { position: [47, -0.3, 50], yaw: 0.4 },
  cam: { position: [74, -0.3, 36], yaw: -0.7 },
  jafe: { position: [55, -0.3, 62], yaw: 0.8 },
  "mulher-sem": { position: [2, -0.3, 72], yaw: -0.5 },
  "mulher-cam": { position: [-47, -0.3, 44], yaw: Math.PI },
  "mulher-jafe": { position: [0, -0.3, 26], yaw: Math.PI },
}

const NEUTRAL_HELPERS: FamilyHelperVisual[] = Object.entries(FAMILY_POSTS)
  .map(([id, post]) => ({ id, phase: "ocioso" as const, ...post }))

const HELPER_AGE: Record<string, AgeBand> = {
  esposa: "idoso",
  "mulher-sem": "jovem",
  "mulher-cam": "jovem",
  "mulher-jafe": "jovem",
}

interface HelperMoverEntry {
  mover: MoverState
  destKey: string
}

/**
 * Ajudantes do núcleo como visuais com deslocamento (rodada 6): cada
 * um tem um mover persistente (player-movement) redirecionado quando
 * ordem/fase/alvo mudam o destino (construction-play). Redirecionar
 * troca a rota no mesmo mover — posição, yaw e distância da passada
 * continuam, ninguém teleporta. O FamilyAvatars avança o mover.
 */
function helpersFromState(
  state: GameState,
  snapshot: ConstructionSnapshot,
  movers: Map<string, HelperMoverEntry>,
  anchorX: ModuleAnchorXCache,
): FamilyHelperVisual[] {
  // Ano dentro (beat 13): família nos postos da ronda, dentro da arca.
  if (state.voyage && !state.voyage.exited) {
    const inside = state.voyage.inside
    const posts = insideFamilyPosts(
      inside.currentRound,
      inside.people[inside.vigilIndex % inside.people.length]?.id ?? null,
    )
    return posts.map((post) => ({
      id: post.id,
      phase: "ocioso" as const,
      position: post.position,
      yaw: post.yaw,
      tool: post.tool,
      vigil: post.vigil,
      rest: inside.people.find((person) => person.id === post.id)?.rest,
    }))
  }
  // X da âncora do alvo via cache por snapshot (Agente 1): publish
  // roda a cada frame, a varredura dos 379 módulos não.
  return state.helpers.map((helper) => {
    const post = FAMILY_POSTS[helper.id]
      ?? { position: [0, -0.3, 30] as const, yaw: Math.PI }
    const destination = helperDestination(
      helper,
      post.position,
      helper.targetModuleId
        ? moduleAnchorX(anchorX, snapshot.modules, helper.targetModuleId)
        : null,
    )
    let entry = movers.get(helper.id)
    if (!entry) {
      entry = {
        mover: createMover({
          waypoints: [{ position: post.position }, { position: destination.position }],
          age: HELPER_AGE[helper.id] ?? "adulto",
          load: destination.load,
          mode: "uma-vez",
          yaw: post.yaw,
        }),
        destKey: destination.key,
      }
      movers.set(helper.id, entry)
    } else if (entry.destKey !== destination.key) {
      const { mover } = entry
      mover.route = buildRoute([
        { position: [mover.position[0], mover.position[1], mover.position[2]] },
        { position: destination.position },
      ])
      mover.targetIndex = mover.route.length > 1 ? 1 : 0
      mover.done = mover.route.length < 2
      mover.dwellLeft = 0
      mover.load = destination.load
      entry.destKey = destination.key
    }
    const distance = Math.hypot(
      destination.position[0] - entry.mover.position[0],
      destination.position[2] - entry.mover.position[2],
    )
    const carrying = helper.carrying.madeira > 0 || helper.carrying.betume > 0
    return {
      id: helper.id,
      phase: helperVisualPhase(helper.phase, distance, carrying),
      order: helper.order,
      resource: helper.carrying.madeira > 0 ? "madeira"
        : helper.carrying.betume > 0 ? "betume" : helper.pendingResource,
      position: post.position,
      yaw: post.yaw,
      mover: entry.mover,
    }
  })
}

const MARKER_COLORS: Record<ModuleVisual["visual"], string> = {
  oculto: "#000000",
  fantasma: "#d8c9a3",
  recebendo_material: "#c98f4e",
  pronto_para_trabalhar: "#7fae5a",
  erguendo: "#e0b34c",
  solido: "#000000",
}

const DECK_FLOOR_Y = [0.65, 4.85, 9.05] as const

/**
 * Posição do marcador de módulo a partir da âncora do contrato, com a
 * precisão declarada dele: recinto usa a âncora real; seção longitudinal
 * só tem x (y pelo pavimento, z pelo lado do casco); sem âncora (acessos
 * e depósitos) empilha junto à base da rampa. Marcador é objetivo
 * visual, não geometria da peça nem colisor.
 */
function markerPosition(module: ModuleVisual, index: number): [number, number, number] {
  const { sceneAnchor, precision, side, deck } = module.placement
  if (precision === "recinto" && sceneAnchor) {
    return [sceneAnchor[0], sceneAnchor[1], sceneAnchor[2]]
  }
  if (precision === "secao_longitudinal" && sceneAnchor) {
    return [
      sceneAnchor[0],
      deck ? DECK_FLOOR_Y[deck - 1] : 6,
      side === "BE" ? -9 : 9,
    ]
  }
  return [-55 + (index % 5) * 2.2, 0.4, 54 + Math.floor(index / 5) * 2.2]
}

/**
 * Overlay do modo construção jogável (rodadas 5–6): tick do núcleo via
 * sceneTick (passo fixo de 1 s de jogo + carry), marcadores dos 379
 * módulos via constructionSnapshot/diffModuleVisuals (1 draw call),
 * ajudantes andando entre sítios conforme ordem/fase do núcleo,
 * ordens iniciais quando ninguém tem ordem, porta da cena sincronizada
 * com o núcleo e chegada dos animais pela fila do contrato: grupo
 * pronto é conduzido pela rampa (1 draw call instanciado) e só então
 * embarkNextAnimal cobra o embarque. Grupo não embarcado não aparece
 * no recinto (matriz zerada; colisão intacta — o grid do NoePlayer já
 * foi construído dos placements e não lê estas matrizes depois).
 * Estado num espelho interno: prop nova do pai substitui, toda mudança
 * aplicada é reportada em onGameStateChange.
 */
export interface SceneBeatsState {
  beat: number
  objectiveId: string
  cue: SceneSocialCue
  farewellTone: SceneFarewellTone
  stance: string
  foodDays: number
  doorReveal: number
  doorDone: boolean
  floorsDone: [boolean, boolean, boolean]
  insideRound: SceneInsideRound | null
  /** Casco fechado: navegação por etapa desliga (colisão final). */
  hullComplete: boolean
  /** Próximo passo da ave executável na challon (beat 14). */
  birdAction: SceneBirdAction | null
  birdWaitUntilDay: number | null
}

function ConstructionOverlay({
  contract, gameState, paused, speed, doorOpen, autoOrders,
  inputBindings,
  onGameStateChange, onProgress, onHelpers, onHullState, onGrowth,
  onEnvironment, onBeats,
}: {
  contract: SceneContract
  gameState?: GameState | null
  paused: boolean
  speed: number
  doorOpen: boolean
  autoOrders: boolean
  /** Binding efetivo do Interact (mesmo do NoePlayer/porta). */
  inputBindings?: Partial<PlayerInputBindings>
  onGameStateChange?: (state: GameState, events: GameEvent[]) => void
  onProgress: (progress: number) => void
  onHelpers: (helpers: FamilyHelperVisual[]) => void
  onHullState: (complete: boolean, doorBuilt: boolean) => void
  onGrowth: (growthProgress: number) => void
  onEnvironment: (env: SceneEnvironmentState) => void
  onBeats: (beats: SceneBeatsState) => void
}) {
  const { scene, gl } = useThree()
  const mesh = useRef<InstancedMesh>(null)
  const hullMesh = useRef<InstancedMesh>(null)
  const arrivalMesh = useRef<InstancedMesh>(null)
  const mirror = useRef<GameState>(gameState ?? contract.createGame())
  const lastEmitted = useRef<GameState | null>(null)
  const carry = useRef(0)
  const snapshot = useRef<ConstructionSnapshot>(
    contract.constructionSnapshot(mirror.current),
  )
  const scratch = useRef({
    dummy: new Object3D(),
    color: new Color(),
    zero: new Matrix4().makeScale(0, 0, 0),
  })
  const reported = useRef<{
    progress: number
    helpers: string
    hull: string
    growth: number
    environment: string
    beats: string
    publishKey: ScenePublishKey | null
  }>({
    progress: -1, helpers: "", hull: "", growth: -1, environment: "",
    beats: "", publishKey: null,
  })
  const preachListenLeft = useRef(0)
  const preachIndex = useRef(0)
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  // Interact dos sítios (pregação/challon) no mesmo binding da
  // porta (Agente 1): remapear/desvincular vale aqui também, e o
  // botão do gamepad (Deck sem teclado) dispara a mesma ação.
  const bindings = useRef<PlayerInputBindings>({
    ...DEFAULT_PLAYER_INPUT_BINDINGS,
  })
  normalizePlayerInputBindings(inputBindings, bindings.current)
  const siteGamepad = useRef(createGameplayGamepadState())
  // Cobertura removida (rodada 9): teto da blocagem some quando o
  // marco 314 passa; troca reescreve o casco inteiro uma vez.
  const coverRemoved = useRef(false)
  const movers = useRef(new Map<string, HelperMoverEntry>())
  const anchorX = useRef(createModuleAnchorXCache())
  const arrival = useRef<{
    group: AnimalArrival
    placements: AnimalPlacement[]
    elapsed: number
    duration: number
  } | null>(null)
  const arrivalCooldown = useRef(0)
  const [arrivalVisual, setArrivalVisual] = useState<{
    groupId: string
    quantity: number
    dimensions: [number, number, number]
    geometry: BufferGeometry
    color: string
  } | null>(null)
  // Placements/silhuetas da chegada só baixam no modo construção
  // (mesmo chunk lazy do AnimalBlocks), fora do chunk principal.
  const arrivalAssets = useRef<{
    placements: AnimalPlacement[]
    byGroup: Map<string, AnimalPlacement[]>
    coatFor: typeof import("./animal-silhouettes").animalCoatFor
    classFor: typeof import("./animal-silhouettes").silhouetteClassFor
    geometryFor: typeof import("./animal-silhouettes").animalSilhouetteGeometry
    grown: typeof import("./animal-silhouettes").grownPlacementTransform
  } | null>(null)
  useEffect(() => {
    let alive = true
    Promise.all([import("./enclosureLayout"), import("./animal-silhouettes")])
      .then(([layout, silhouettes]) => {
        if (!alive) return
        arrivalAssets.current = {
          placements: layout.animalPlacements,
          byGroup: placementsByGroup(layout.animalPlacements),
          coatFor: silhouettes.animalCoatFor,
          classFor: silhouettes.silhouetteClassFor,
          geometryFor: silhouettes.animalSilhouetteGeometry,
          grown: silhouettes.grownPlacementTransform,
        }
      })
    return () => { alive = false }
  }, [])
  // Matrizes originais dos animais internos, p/ esconder não embarcados
  // e restaurar ao sair do modo sem tocar no AnimalBlocks (frente 3).
  const visibilitySignature = useRef("")
  const visibilityKey = useRef<{
    groups: readonly string[] | null
    growth: number
    assets: boolean
  }>({ groups: null, growth: -1, assets: false })

  const writeMarker = useCallback((module: ModuleVisual, index: number) => {
    const instanced = mesh.current
    if (!instanced) return
    const { dummy, color } = scratch.current
    const hidden = module.visual === "oculto" || module.visual === "solido"
    const height = 0.4 + Math.max(module.revealFraction, module.materialFraction) * 2.6
    const [x, y, z] = markerPosition(module, index)
    dummy.position.set(x, y + height / 2, z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(hidden ? 0 : 1.6, hidden ? 0 : height, hidden ? 0 : 1.6)
    dummy.updateMatrix()
    instanced.setMatrixAt(index, dummy.matrix)
    instanced.setColorAt(index, color.set(MARKER_COLORS[module.visual]))
  }, [])

  /** Índice estável módulo→posição (ordem do catálogo não muda). */
  const moduleIndex = useMemo(() => new Map(
    snapshot.current.modules.map((module, index) => [module.moduleId, index]),
  ), [])

  /** Slots estáveis do casco: offset por módulo na ordem do snapshot. */
  const hullOffsets = useMemo(() => {
    const offsets = new Map<string, number>()
    let offset = 0
    for (const module of snapshot.current.modules) {
      offsets.set(module.moduleId, offset)
      offset += hullPieceCapacity(module.kind)
    }
    return offsets
  }, [])

  const writeHullModule = useCallback((module: ModuleVisual) => {
    const instanced = hullMesh.current
    if (!instanced) return
    const offset = hullOffsets.get(module.moduleId)
    if (offset === undefined) return
    const { dummy, color } = scratch.current
    hullPiecesForModule(module, { coverRemoved: coverRemoved.current })
      .forEach((piece, slot) => {
        dummy.position.set(...piece.position)
        dummy.rotation.set(...piece.rotation)
        dummy.scale.set(...piece.scale)
        dummy.updateMatrix()
        instanced.setMatrixAt(offset + slot, dummy.matrix)
        instanced.setColorAt(offset + slot, color.set(piece.color))
      })
  }, [hullOffsets])

  const publishHelpers = useCallback((
    state: GameState,
    snap: ConstructionSnapshot,
  ) => {
    const helpers = helpersFromState(state, snap, movers.current, anchorX.current)
    const signature = helperVisualSignature(helpers, movers.current)
    if (signature !== reported.current.helpers) {
      reported.current.helpers = signature
      onHelpers(helpers)
    }
  }, [onHelpers])

  const publish = useCallback((state: GameState, snap: ConstructionSnapshot) => {
    const cue = neighborCueForState({
      embarkedGroups: state.embarkedGroups.length,
      totalGroups: contract.defaultContext.catalog.animalGroups.length,
      voyage: Boolean(state.voyage),
      preachListenLeft: preachListenLeft.current,
    })
    const publishKey: ScenePublishKey = { state, snapshot: snap, cue }
    if (!scenePublishNeedsFull(reported.current.publishKey, publishKey)) {
      // Sem tick novo, só a fase dos ajudantes pode ter mudado com o
      // mover; ambiente/beats/objetivo já publicados continuam exatos.
      publishHelpers(state, snap)
      return
    }
    reported.current.publishKey = publishKey
    const summary = sceneModuleSummary(snap.modules)
    const doorDone = Boolean(state.modules["PORTA"]?.done)
    const hullKey = `${summary.hullComplete}:${doorDone}`
    if (hullKey !== reported.current.hull) {
      reported.current.hull = hullKey
      onHullState(summary.hullComplete, doorDone)
    }
    const env = sceneEnvironmentForState(state)
    const cover = env.coverRemovalProgress > 0
    if (cover !== coverRemoved.current) {
      coverRemoved.current = cover
      snap.modules.forEach(writeHullModule)
      if (hullMesh.current) {
        hullMesh.current.instanceMatrix.needsUpdate = true
        if (hullMesh.current.instanceColor) {
          hullMesh.current.instanceColor.needsUpdate = true
        }
        hullMesh.current.computeBoundingSphere()
      }
      gl.shadowMap.needsUpdate = true
    }
    const envSignature = sceneEnvironmentSignature(env)
    if (envSignature !== reported.current.environment) {
      reported.current.environment = envSignature
      onEnvironment(env)
    }
    const growth = quantizeGrowthProgress(juvenileGrowthProgress(state))
    if (growth !== reported.current.growth) {
      reported.current.growth = growth
      onGrowth(growth)
    }
    const progress = snap.counts.solido / Math.max(1, snap.modules.length)
    if (Math.abs(progress - reported.current.progress) >= 0.01) {
      reported.current.progress = progress
      onProgress(progress)
    }
    const objective = contract.objectiveSnapshot(state)
    const beats: SceneBeatsState = {
      beat: contract.beatOf(state),
      objectiveId: objective.id,
      cue,
      farewellTone: contract.farewellTone(state),
      stance: contract.neighborStance(state, "pastor"),
      foodDays: Math.floor(state.foodDays),
      doorReveal: summary.doorReveal,
      doorDone,
      floorsDone: summary.floorsDone,
      insideRound: state.voyage && !state.voyage.exited
        ? state.voyage.inside.currentRound : null,
      hullComplete: summary.hullComplete,
      ...(() => {
        const bird = birdActionForState(state)
        return {
          birdAction: bird.action,
          birdWaitUntilDay: bird.waitUntilDay,
        }
      })(),
    }
    const beatsSignature = JSON.stringify(beats)
    if (beatsSignature !== reported.current.beats) {
      reported.current.beats = beatsSignature
      onBeats(beats)
    }
    publishHelpers(state, snap)
  }, [contract, gl, onProgress, onHullState, onGrowth,
    onEnvironment, onBeats, writeHullModule, publishHelpers])

  const refreshMarkers = useCallback((next: ConstructionSnapshot) => {
    const changed = contract.diffModuleVisuals(snapshot.current, next)
    if (changed.length > 0 && mesh.current) {
      for (const id of changed) {
        const index = moduleIndex.get(id)
        if (index !== undefined) {
          writeMarker(next.modules[index], index)
          writeHullModule(next.modules[index])
        }
      }
      mesh.current.instanceMatrix.needsUpdate = true
      if (mesh.current.instanceColor) {
        mesh.current.instanceColor.needsUpdate = true
      }
      mesh.current.computeBoundingSphere()
      if (hullMesh.current) {
        hullMesh.current.instanceMatrix.needsUpdate = true
        if (hullMesh.current.instanceColor) {
          hullMesh.current.instanceColor.needsUpdate = true
        }
        hullMesh.current.computeBoundingSphere()
      }
      gl.shadowMap.needsUpdate = true
    }
    snapshot.current = next
  }, [contract, gl, moduleIndex, writeMarker, writeHullModule])

  /** Aplica um estado novo do núcleo: marcadores, publicação e aviso. */
  const applyState = useCallback((next: GameState, events: GameEvent[]) => {
    mirror.current = next
    lastEmitted.current = next
    const snap = contract.constructionSnapshot(next)
    refreshMarkers(snap)
    publish(next, snap)
    if (events.length > 0) onGameStateChange?.(next, events)
  }, [contract, onGameStateChange, publish, refreshMarkers])

  const refreshAll = useCallback(() => {
    snapshot.current = contract.constructionSnapshot(mirror.current)
    snapshot.current.modules.forEach(writeMarker)
    snapshot.current.modules.forEach(writeHullModule)
    if (hullMesh.current) {
      hullMesh.current.instanceMatrix.needsUpdate = true
      if (hullMesh.current.instanceColor) {
        hullMesh.current.instanceColor.needsUpdate = true
      }
      // Esfera das instâncias liga o frustum culling do casco e
      // dos marcadores: fora de quadro, nem draw nem sombra.
      hullMesh.current.computeBoundingSphere()
    }
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true
      if (mesh.current.instanceColor) {
        mesh.current.instanceColor.needsUpdate = true
      }
      mesh.current.computeBoundingSphere()
    }
    gl.shadowMap.needsUpdate = true
    publish(mirror.current, snapshot.current)
  }, [contract, gl, publish, writeMarker, writeHullModule])

  useLayoutEffect(refreshAll, [refreshAll])

  // Prop nova do pai (save carregado, ordem da UI) substitui o espelho;
  // o eco do nosso próprio tick não reinicia nada.
  useEffect(() => {
    if (gameState && gameState !== mirror.current
      && gameState !== lastEmitted.current) {
      mirror.current = gameState
      carry.current = 0
      arrival.current = null
      setArrivalVisual(null)
      refreshAll()
    }
  }, [gameState, refreshAll])

  // Ao sair do modo, o pai volta growthProgress a 1 e o AnimalBlocks
  // reescreve as 1.092 matrizes no envelope final: nada a restaurar.

  /**
   * Blocagem conforme embarque: quem não embarcou tem matriz zerada;
   * quem embarcou é reescrito no tamanho do crescimento atual
   * (juvenil menor até o ano fechar). Assinatura inclui embarque +
   * crescimento + assets prontos, p/ a reescrita do AnimalBlocks
   * (mudança de growthProgress) nunca ressuscitar quem não embarcou.
   */
  const applyAnimalVisibility = useCallback((state: GameState) => {
    const growth = quantizeGrowthProgress(juvenileGrowthProgress(state))
    const assets = Boolean(arrivalAssets.current)
    const key = visibilityKey.current
    // Mesmo array de embarque + mesmo crescimento: nem monta a
    // assinatura (join de até 162 grupos a cada frame).
    if (key.groups === state.embarkedGroups
      && key.growth === growth && key.assets === assets
      && visibilitySignature.current !== "") return
    const signature = `${state.embarkedGroups.join(",")}|${growth}`
      + `|${assets ? "assets" : "sem-assets"}`
    if (visibilitySignature.current === signature) {
      visibilityKey.current = {
        groups: state.embarkedGroups, growth, assets,
      }
      return
    }
    const group = scene.getObjectByName("Animais_Referencia_Internos")
    if (!group || !arrivalAssets.current) return
    visibilitySignature.current = signature
    visibilityKey.current = {
      groups: state.embarkedGroups, growth, assets,
    }
    const embarked = new Set(state.embarkedGroups)
    const { dummy } = scratch.current
    group.traverse((object) => {
      if (!(object instanceof InstancedMesh)) return
      const individuals = object.userData.individuals as
        AnimalPlacement[] | undefined
      if (!individuals) return
      individuals.forEach((placement, index) => {
        if (!embarked.has(placement.animalKey)) {
          object.setMatrixAt(index, scratch.current.zero)
          return
        }
        const grown = arrivalAssets.current!.grown(placement, growth)
        dummy.position.set(...grown.position)
        dummy.rotation.set(0, placement.rotation, 0)
        dummy.scale.set(...grown.scale)
        dummy.updateMatrix()
        object.setMatrixAt(index, dummy.matrix)
      })
      object.instanceMatrix.needsUpdate = true
    })
  }, [scene])

  const writeArrival = useCallback(() => {
    const instanced = arrivalMesh.current
    const current = arrival.current
    if (!instanced || !current) return
    const { dummy } = scratch.current
    const progress = current.elapsed / current.duration
    for (let index = 0; index < 14; index++) {
      const placement = current.placements[index]
      if (!placement || progress >= 1) {
        instanced.setMatrixAt(index, scratch.current.zero)
        continue
      }
      const [length, height, width] = placement.dimensions
      const pose = arrivalPose(progress, index, length)
      dummy.position.set(
        pose.position[0],
        pose.position[1] + height / 2,
        pose.position[2],
      )
      dummy.rotation.set(0, pose.yaw, 0)
      dummy.scale.set(length, height, width)
      dummy.updateMatrix()
      instanced.setMatrixAt(index, dummy.matrix)
    }
    instanced.instanceMatrix.needsUpdate = true
  }, [])

  // Pose inicial já na montagem da fila: setArrivalVisual nasce no
  // useFrame e a escrita seguinte também é useFrame — que retorna
  // cedo pausado. Pausar nesse intervalo desenhava as 14 matrizes
  // identidade (corpos de 1 m na origem, centro da arca), mesma
  // classe da fumaça do holocausto pausada. Layout effect escreve
  // antes da pintura; despausado, o useFrame segue como antes.
  useLayoutEffect(() => { writeArrival() }, [arrivalVisual, writeArrival])

  // Interact na cena: junto à challon envia a ave (beat 14); junto
  // à aldeia prega (beat 1). Sítios distantes, sem ambiguidade com
  // a porta. Teclado remapeado e gamepad chamam a mesma ação
  // (Agente 1) — antes era só "KeyE" fixo e o Deck ficava sem os
  // dois beats.
  const interactAtSiteRef = useRef<() => void>(() => {})
  interactAtSiteRef.current = () => {
    if (pausedRef.current) return
    const player = scene.getObjectByName("Noe_Player")
    if (!player) return
    const state = mirror.current
    // Ave (beat 14): próximo passo do núcleo — abrir a challon,
    // corvo, pomba — com a espera de 7 dias cobrada em
    // birdActionForState e de novo pelo núcleo (sendDove lança se
    // cedo; aqui nem chamamos). Eventos da viagem não são
    // GameEvent: o estado novo vai ao pai com lista vazia.
    const bird = birdActionForState(state)
    if (bird.action && canActAtChallon(
      [player.position.x, player.position.y, player.position.z],
    )) {
      const result = bird.action === "abrir-challon"
        ? contract.openWindow(state)
        : bird.action === "enviar-corvo"
          ? contract.sendRaven(state)
          : contract.sendDove(state)
      applyState(result.state, [])
      onGameStateChange?.(result.state, [])
      return
    }
    if (!canPreachAt(
      [player.position.x, player.position.y, player.position.z],
      { voyage: Boolean(state.voyage), status: state.status },
    )) return
    const neighborId = PREACH_ROSTER[
      preachIndex.current % PREACH_ROSTER.length
    ]
    preachIndex.current += 1
    const result = contract.preachToNeighbors(
      state, neighborId, contract.defaultContext,
    )
    preachListenLeft.current = PREACH_LISTEN_SECONDS
    applyState(result.state, result.events)
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isInteractKeyboardEvent(bindings.current, event)) {
        interactAtSiteRef.current()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useFrame((_, delta) => {
    // Interact do gamepad nos sítios: borda própria (estado
    // separado do NoePlayer, sem tocar no toggle de correr dele);
    // pausado lê p/ memória de borda não disparar ao retomar.
    const pad = selectGameplayGamepad(
      typeof navigator !== "undefined" ? navigator.getGamepads?.() : null)
    const padState = readGameplayGamepad(
      pad, DEFAULT_PLAYER_CAMERA_SETTINGS, bindings.current,
      paused, siteGamepad.current)
    if (padState.interactPressed) interactAtSiteRef.current()
    if (paused) return
    const frameDelta = Math.min(delta, 0.05)
    if (preachListenLeft.current > 0) {
      preachListenLeft.current = Math.max(
        0, preachListenLeft.current - frameDelta,
      )
      if (preachListenLeft.current === 0) {
        publish(mirror.current, snapshot.current)
      }
    }
    let state = mirror.current

    // Ordens iniciais: jogo novo não nasce parado. Só quando todos
    // estão ociosos; ordem do jogador (UI) nunca é sobrescrita.
    if (autoOrders && state.status === "em_andamento" && !state.voyage) {
      const plan = defaultOrderPlan(state.helpers)
      if (plan && plan.length > 0) {
        const events: GameEvent[] = []
        for (const step of plan) {
          const result = contract.assignHelperOrder(
            state, step.helperId, step.order, contract.defaultContext,
          )
          state = result.state
          events.push(...result.events)
        }
        applyState(state, events)
      }
    }

    // Porta da cena (E do Noé) sincronizada com o núcleo, quando a
    // porta já foi construída; antes disso o E só anima a folha.
    if (state.modules["PORTA"]?.done && state.doorOpen !== doorOpen
      && state.status === "em_andamento" && !state.voyage) {
      const result = contract.setDoorOpen(state, doorOpen, contract.defaultContext)
      state = result.state
      applyState(state, result.events)
    }

    // Delta com teto: voltar de suspensão/aba oculta não pula o
    // tempo de jogo de uma vez (ver sceneTickDeltaSeconds).
    const result = contract.sceneTick(state, sceneTickDeltaSeconds(delta), {
      ctx: contract.defaultContext,
      speed,
      paused,
      fixedStepGameSeconds: 1,
      carryGameSeconds: carry.current,
    })
    carry.current = result.remainderGameSeconds
    if (result.appliedGameSeconds > 0) {
      state = result.state
      applyState(state, result.events)
    } else {
      // Sem tick aplicado, ainda publica fase visual (chegada ao sítio).
      publish(state, snapshot.current)
    }

    applyAnimalVisibility(state)

    // Chegada dos animais: um grupo pronto por vez, conduzido até a
    // porta; embarque no núcleo só ao fim da condução.
    arrivalCooldown.current = Math.max(0, arrivalCooldown.current - frameDelta)
    if (!arrival.current && arrivalCooldown.current <= 0 && doorOpen
      && state.status === "em_andamento" && !state.voyage) {
      // Sondagem espaçada (ARRIVAL_POLL_SECONDS): sem grupo pronto —
      // ou sem assets ainda — espera 0,25 s em vez de varrer o
      // catálogo a cada frame, inclusive com todos embarcados.
      const assets = arrivalAssets.current
      const next = assets ? contract.nextAnimalArrival(
        state,
        contract.defaultContext.catalog,
        contract.defaultContext.config.embarkSecondsPerIndividual,
      ) : null
      if (!next || !assets) {
        arrivalCooldown.current = ARRIVAL_POLL_SECONDS
      } else {
        const placements = assets.byGroup.get(next.groupId) ?? []
        if (placements.length === 0) {
          arrivalCooldown.current = ARRIVAL_POLL_SECONDS
        } else {
          arrival.current = {
            group: next,
            placements,
            elapsed: 0,
            duration: arrivalDurationSeconds(next.estimatedSeconds, speed),
          }
          const [hue, saturation, lightness] = assets.coatFor(placements[0]).hsl
          setArrivalVisual({
            groupId: next.groupId,
            quantity: placements.length,
            dimensions: placements[0].dimensions,
            geometry: assets.geometryFor(assets.classFor(placements[0])),
            color: `#${new Color()
              .setHSL(hue, saturation, lightness).getHexString()}`,
          })
        }
      }
    }
    if (arrival.current) {
      if (doorOpen) arrival.current.elapsed += frameDelta
      writeArrival()
      if (arrival.current.elapsed >= arrival.current.duration) {
        const embarked = contract.embarkNextAnimal(
          mirror.current, contract.defaultContext,
        )
        arrival.current = null
        setArrivalVisual(null)
        if (embarked.groupId) {
          applyState(embarked.state, embarked.events)
          applyAnimalVisibility(embarked.state)
        } else {
          // Bloqueio mudou no caminho (porta/recinto): espera e tenta
          // de novo pela fila, sem embarcar por fora do núcleo.
          arrivalCooldown.current = 2
        }
      }
    }
  })

  return (
    <>
      {/* Casco em blocagem por seção/etapa (rodada 7): 1 draw call,
          some quando a etapa 5 fecha e o exterior final assume. */}
      <instancedMesh
        ref={hullMesh}
        name="Construction_Hull"
        args={[undefined, undefined, hullPieceSlotCount(snapshot.current.modules)]}
        castShadow
        receiveShadow
        userData={{ noCollision: true }}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={mesh}
        name="Construction_Markers"
        args={[undefined, undefined, snapshot.current.modules.length]}
        userData={{ noCollision: true }}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
      {arrivalVisual && (
        <instancedMesh
          key={arrivalVisual.groupId}
          ref={(node) => {
            arrivalMesh.current = node
            // Chegada reescreve as 14 matrizes por frame: dinâmico.
            node?.instanceMatrix.setUsage(DynamicDrawUsage)
            // Esfera do trajeto inteiro (uma vez por grupo, a key
            // remonta): frustum culling volta a valer p/ a fila
            // móvel — atrás da câmera, nem o draw call existe.
            if (node && !node.boundingSphere) {
              const { center, radius } = arrivalBoundingSphere(
                arrivalVisual.dimensions,
              )
              node.boundingSphere = new Sphere(
                new Vector3(...center), radius,
              )
            }
          }}
          name="Construction_AnimalArrival"
          args={[
            arrivalVisual.geometry,
            undefined,
            14,
          ]}
          userData={{ noCollision: true }}
        >
          <meshStandardMaterial color={arrivalVisual.color} roughness={0.95} />
        </instancedMesh>
      )}
    </>
  )
}

/**
 * Peças instanciadas de evento (rodada 9): banda de selagem e painéis
 * da cobertura removida. 1 draw call cada, noCollision — proxies de
 * colisão nunca saem do grafo, grid idêntico.
 */
function EventPieces({ name, pieces }: { name: string; pieces: HullPiece[] }) {
  const { gl } = useThree()
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const instanced = mesh.current
    if (!instanced) return
    const dummy = new Object3D()
    const color = new Color()
    pieces.forEach((piece, index) => {
      dummy.position.set(...piece.position)
      dummy.rotation.set(...piece.rotation)
      dummy.scale.set(...piece.scale)
      dummy.updateMatrix()
      instanced.setMatrixAt(index, dummy.matrix)
      instanced.setColorAt(index, color.set(piece.color))
    })
    instanced.instanceMatrix.needsUpdate = true
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true
    // Peças estáticas e localizadas (banda na porta, painéis ao lado
    // do casco, estoque, challon): esfera envolvente das instâncias
    // liga o frustum culling — fora de quadro, nem draw call nem
    // passe de sombra. Sem deslocamento em shader, a esfera é exata;
    // recalcula junto das matrizes quando a entrada muda.
    instanced.computeBoundingSphere()
    // Peça discreta projeta no mapa estático: mudou, sombra renova —
    // senão banda/painéis/barreira ficavam com a sombra do estado velho.
    gl.shadowMap.needsUpdate = true
    // Desmontar idem: sem cleanup, a banda que sai deixava a
    // sombra fantasma no terreno/casco.
    return () => {
      gl.shadowMap.needsUpdate = true
    }
  }, [gl, pieces])
  return (
    <instancedMesh
      ref={mesh}
      name={name}
      args={[undefined, undefined, pieces.length]}
      castShadow
      receiveShadow
      userData={{ noCollision: true }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.95} />
    </instancedMesh>
  )
}

/**
 * Navegação/colisão por etapa (rodada 11, beat 5): meshes individuais
 * marcadas dynamicCollision — o SceneCollision as registra mesmo se o
 * modo construção ligar depois que o grid nasceu, e as descarta ao
 * desmontar; ativa colide na posição, inativa desce p/
 * STAGED_NAV_OFF_Y e some (nenhum raio a alcança). Casco fechado
 * desliga todas: colisão final intacta. Até 5 draw calls, só as
 * ativas desenham. Sem noCollision de propósito — é a única peça nova
 * que colide, e só durante a obra.
 */
function StagedNavigation({ pieces }: { pieces: StagedNavPiece[] }) {
  const { gl } = useThree()
  // Cleanup idem EventPieces: sair do modo construção desmonta a
  // barreira sem deixar a sombra dela na exploração finalizada.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.needsUpdate = true
    }
  }, [gl, pieces])
  return (
    <>
      {pieces.map((piece) => (
        <mesh
          key={piece.id}
          name={piece.name}
          position={piece.active
            ? piece.position
            : [piece.position[0], STAGED_NAV_OFF_Y, piece.position[2]]}
          rotation={piece.rotation}
          scale={piece.scale}
          visible={piece.active}
          userData={{ dynamicCollision: true }}
          castShadow={piece.kind === "barreira"}
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={piece.color} roughness={0.95} />
        </mesh>
      ))}
    </>
  )
}

/**
 * Fumaça do holocausto (rodada 9): coluna de baforadas instanciadas
 * subindo do altar do pouso, só com oferta registrada e antes da
 * aliança (env.offeringSmoke) — no modo livre não repete sacrifício.
 * 1 draw call, noCollision, sem alocação por frame.
 */
function OfferingSmoke({ paused }: { paused: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const clock = useRef(0)
  const scratch = useRef(new Object3D())
  const pose = useRef({ x: 0, y: 0, z: 0, size: 0, rotationY: 0 })
  const writePuffs = () => {
    const instanced = mesh.current
    if (!instanced) return
    const dummy = scratch.current
    for (let i = 0; i < OFFERING_SMOKE_PUFFS; i++) {
      const puff = offeringSmokePuffPose(i, clock.current, pose.current)
      dummy.position.set(puff.x, puff.y, puff.z)
      dummy.rotation.set(0, puff.rotationY, 0)
      dummy.scale.set(puff.size, puff.size * 0.75, puff.size)
      dummy.updateMatrix()
      instanced.setMatrixAt(i, dummy.matrix)
    }
    instanced.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => {
    if (!mesh.current) return
    // Coluna localizada: esfera exata liga o frustum culling.
    const { center, radius } = offeringSmokeBoundingSphere()
    mesh.current.boundingSphere = new Sphere(
      new Vector3(...center), radius,
    )
    // Matrizes reescritas todo frame: buffer dinâmico, como
    // família/vizinhos/poeira/chegada.
    mesh.current.instanceMatrix.setUsage(DynamicDrawUsage)
    // Coluna do relógio 0 já na montagem: pausado, o useFrame não
    // escreve e as matrizes identidade desenhavam 24 esferas na
    // origem (centro da arca) até despausar.
    writePuffs()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useFrame((_, delta) => {
    if (!mesh.current || paused) return
    clock.current += Math.min(delta, 0.05)
    writePuffs()
  })
  return (
    <instancedMesh
      ref={mesh}
      name="Offering_Smoke"
      args={[undefined, undefined, OFFERING_SMOKE_PUFFS]}
      userData={{ noCollision: true }}
    >
      <sphereGeometry args={[0.5, 8, 6]} />
      <meshStandardMaterial
        color="#cfc8bd" transparent opacity={0.38} depthWrite={false}
        roughness={1}
      />
    </instancedMesh>
  )
}

/**
 * Farol do objetivo vigente (beat 2): pulso discreto no sítio do
 * objetivo do contrato; o texto legível continua no HUD da UI.
 * 1 draw call, noCollision, sem alocação por frame.
 */
function ObjectiveBeacon({ site, paused }: {
  site: readonly [number, number, number]
  paused: boolean
}) {
  const mesh = useRef<Mesh>(null)
  const clock = useRef(0)
  useFrame((_, delta) => {
    if (!mesh.current || paused) return
    clock.current += Math.min(delta, 0.05)
    const pulse = 1 + Math.sin(clock.current * 2.4) * 0.18
    mesh.current.scale.set(pulse, pulse, pulse)
    mesh.current.position.y = site[1] + 3.2
      + Math.sin(clock.current * 1.6) * 0.35
  })
  return (
    <mesh
      ref={mesh}
      name="Objective_Beacon"
      position={[site[0], site[1] + 3.2, site[2]]}
      userData={{ noCollision: true }}
    >
      <octahedronGeometry args={[0.55]} />
      <meshStandardMaterial
        color="#e8d9a8" emissive="#8a6d2f" emissiveIntensity={0.55}
        transparent opacity={0.85} depthWrite={false}
      />
    </mesh>
  )
}

/**
 * Ambiente adaptativo na cena (Agente 1): amostra o FPS do loop de
 * render a ~2 Hz com o amostrador puro de construction-play e declara
 * ao controlador (hook leve, na própria cena). O estado da amostra
 * vive aqui, então declarar não re-renderiza a cena inteira — e o
 * controlador só re-renderiza na troca de degrau. FPS declarado pela
 * UI (prop) manda e desliga o amostrador; pausado não amostra. Teto
 * "alta": orçamento das camadas é o máximo, alívio só corta
 * qualidade/decoração. Intensidade 0 não monta as camadas nem baixa
 * o chunk delas — só o degrau vale, p/ a base/DPR.
 */
type SceneAdaptiveEnvironmentProps =
  Omit<ComponentProps<typeof ArcaAmbienteUnificado>, "quality"> & {
    quality?: EnvironmentQuality
    adaptiveEnabled?: boolean
    targetFps?: number
    declaredFps?: number
    sampleSeconds?: number
    onQualityChange?: (quality: EnvironmentQuality) => void
  }

function SceneAdaptiveEnvironment(props: SceneAdaptiveEnvironmentProps) {
  const {
    declaredFps: declaredOverride, adaptiveEnabled = true,
    paused = false, sampleSeconds, quality = "alta", targetFps,
    onQualityChange, layersOff, intensity = 0, ...rest
  } = props
  const sampler = useRef<DeclaredFpsSamplerState>(createDeclaredFpsSampler())
  const [sample, setSample] = useState<{
    fps: number
    seconds: number
    id: number
  } | null>(null)
  useFrame((_, delta) => {
    if (!adaptiveEnabled || paused || declaredOverride !== undefined) {
      // Não mistura frames de antes da pausa/desliga com os de depois:
      // a próxima janela nasce limpa e o FPS declarado é só do trecho
      // jogável contínuo.
      if (sampler.current.frames > 0 || (sampler.current.longFrames ?? 0) > 0) {
        sampler.current = createDeclaredFpsSampler()
      }
      return
    }
    const step = stepDeclaredFpsSampler(sampler.current, delta, paused)
    sampler.current = step.state
    if (step.declaredFps !== null) {
      const fps = Math.round(step.declaredFps * 10) / 10
      setSample((prev) => ({
        fps,
        seconds: step.sampleSeconds,
        id: (prev?.id ?? 0) + 1,
      }))
    }
  })
  const decision = useAdaptiveEnvironmentQuality({
    adaptiveEnabled,
    ceiling: quality,
    targetFps,
    declaredFps: declaredOverride ?? sample?.fps,
    declaredFpsSampleId: declaredOverride !== undefined
      ? undefined
      : sample?.id,
    sampleSeconds: sampleSeconds ?? sample?.seconds
      ?? SCENE_ADAPTIVE_ENVIRONMENT.sampleSeconds,
    paused,
  })
  useEffect(() => {
    onQualityChange?.(decision.quality)
  }, [decision.quality, onQualityChange])
  if (intensity <= 0) return null
  const mergedLayersOff = decision.shedLayers.length === 0
    ? layersOff
    : [...new Set([...(layersOff ?? []), ...decision.shedLayers])]
  return (
    <ArcaAmbienteUnificado
      {...rest}
      intensity={intensity}
      quality={decision.quality}
      paused={paused}
      layersOff={mergedLayersOff}
    />
  )
}

export function ArcaScene({
  doorOpen, paused, onInteract, onNearDoor, birds,
  constructionMode = false, gameState, onGameStateChange,
  constructionSpeed = 60, constructionAutoOrders = true,
  cameraSettings, inputBindings, calloutCue,
  adaptiveEnvironment = true, declaredFps, adaptiveTargetFps,
}: ArcaSceneProps) {
  const playerInput = usePlayerInputProps(paused, {
    cameraSettings, inputBindings,
  })
  const { scene, setDpr, viewport, gl, frameloop, setFrameloop, invalidate } =
    useThree()
  // Pausa sem redesenho (Agente 1, scene-frameloop): título/painel/
  // fim congelam a cena por desenho, mas o loop seguia a 60 fps
  // atrás deles. Pausado vira demand (montagem/update/configure
  // invalidam sozinhos; a transição pede um quadro p/ assentar o
  // estado pausado) e jogando volta a always. Contexto restaurado
  // com a pausa vigente também pede um quadro: sem loop, o three
  // reinicializa os recursos mas ninguém redesenha a cena.
  useEffect(() => {
    if (frameloopNeedsApply(frameloop, paused)) {
      setFrameloop(sceneFrameloop(paused))
    }
    if (paused) invalidate()
  }, [paused, frameloop, setFrameloop, invalidate])
  useEffect(() => {
    const canvas = gl.domElement
    // Restore também renova a sombra: o three recria o shadow map
    // vazio e preserva o needsUpdate como estava — false no regime
    // estático (autoUpdate desligado), então sem marcar aqui a cena
    // volta sem sombra até o próximo gatilho (hora fixa às 10h pode
    // demorar). Marcar antes ou depois do listener do three vale:
    // ele preserva o valor lido no restore dele.
    const onRestored = () => {
      gl.shadowMap.needsUpdate = true
      invalidate()
    }
    canvas.addEventListener("webglcontextrestored", onRestored)
    return () => canvas.removeEventListener("webglcontextrestored", onRestored)
  }, [gl, invalidate])
  // Pré-busca ociosa dos chunks lazy (Agente 1, scene-prefetch):
  // ambiente/família/vizinhos baixam no título pausado, um por slot,
  // p/ entrar no jogo ou ligar a construção sem engasgo de parse.
  // Animais fora (lane pausada por ordem do dono).
  useEffect(() => scheduleScenePrefetch([
    () => import("./environment-unificado"),
    () => import("./player-family-avatars"),
    () => import("./player-neighbors"),
  ]), [])
  const playerTuple = useRef<[number, number, number]>([-55, 5, 18])
  const playerObject = useRef<Object3D | null>(null)
  // Olhar social da família/vizinhos sem tocar no NoePlayer: lê o grupo
  // nomeado do jogador por frame, sem re-render e sem alocação nova.
  // O objeto é cacheado (getObjectByName varre a cena inteira e era
  // chamado 2x/frame); se desmontar (parent null), busca de novo.
  const getPlayerPosition = useCallback(() => {
    let player = playerObject.current
    if (!player?.parent) {
      player = scene.getObjectByName("Noe_Player") ?? null
      playerObject.current = player
    }
    if (player) {
      const tuple = playerTuple.current
      tuple[0] = player.position.x
      tuple[1] = player.position.y
      tuple[2] = player.position.z
    }
    return playerTuple.current
  }, [scene])

  // Progresso/fase só mudam por assinatura (overlay), não por frame.
  const [workProgress, setWorkProgress] = useState(1)
  const [hullState, setHullState] = useState({ complete: false, doorBuilt: false })
  const [growthProgress, setGrowthProgress] = useState(1)
  // Clima/águas/epílogo/pouso por estado real (rodada 8): publicado
  // pelo overlay por assinatura quantizada; fora do modo construção
  // fica null e a cena é a neutra das rodadas anteriores.
  const [sceneEnv, setSceneEnv] = useState<SceneEnvironmentState | null>(null)
  const [sceneBeats, setSceneBeats] = useState<SceneBeatsState | null>(null)
  const handleBeats = useCallback((beats: SceneBeatsState) => {
    setSceneBeats(beats)
  }, [])
  const beats = constructionMode ? sceneBeats : null
  const handleEnvironment = useCallback((env: SceneEnvironmentState) => {
    setSceneEnv(env)
  }, [])
  const env = constructionMode ? sceneEnv : null
  // Casters que somem por visible (canteiro na selagem/pouso,
  // recintos na obra sem casco) renovam o shadow map estático no
  // toggle — montados mas invisíveis, não há cleanup que peça.
  const valleyCastersVisible = !env?.hideValley && !env?.doorSealed
  const interiorCastersVisible = !constructionMode || hullState.complete
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
  }, [gl, valleyCastersVisible, interiorCastersVisible])
  const handleHullState = useCallback((complete: boolean, doorBuilt: boolean) => {
    setHullState((prev) => prev.complete === complete && prev.doorBuilt === doorBuilt
      ? prev : { complete, doorBuilt })
  }, [])
  const handleGrowth = useCallback((growth: number) => {
    setGrowthProgress(growth)
  }, [])
  // Degrau adaptativo vigente (Agente 1): as camadas base — ambiente,
  // canteiro, interior e pouso — descem junto com as camadas opt-in
  // sob FPS baixo sustentado, em vez de ficarem em "alta" enquanto só
  // a decoração alivia. Vale também no modo finalizado; com o
  // adaptativo desligado, a base
  // segue em "alta". Conteúdo nunca é cortado, só densidade.
  // (Exploração finalizada: subconjunto vivo trilhas/vida/luz sob o
  // mesmo degrau — sceneEnvironmentLayersOff.)
  const [adaptiveQuality, setAdaptiveQuality] =
    useState<EnvironmentQuality>("alta")
  const handleAdaptiveQuality = useCallback((quality: EnvironmentQuality) => {
    setAdaptiveQuality((prev) => (prev === quality ? prev : quality))
  }, [])
  const baseQuality: EnvironmentQuality =
    adaptiveEnvironment ? adaptiveQuality : "alta"
  // DPR acompanha o degrau (Agente 1): o teto é o DPR vigente que a
  // UI escolheu, publicado pelo Canvas próprio (scene-dpr) — trocar
  // a qualidade com o degrau rebaixado vale na hora e recuperar FPS
  // restaura o teto novo, nunca um capturado antes. viewport.dpr nas
  // deps reaplica o cap se algo resetar o DPR por fora; o próprio
  // setDpr converge (alvo atingido = sem nova troca). Fora do Canvas
  // próprio (sem teto publicado), o DPR vigente é o teto.
  const canvasDprCeiling = useCanvasDprCeiling()
  useEffect(() => {
    const next = adaptiveDpr(canvasDprCeiling ?? viewport.dpr, baseQuality)
    if (Math.abs(next - viewport.dpr) > 1e-6) setDpr(next)
  }, [baseQuality, canvasDprCeiling, setDpr, viewport.dpr])
  // Fora do modo construção: arca finalizada, animais no tamanho final.
  useEffect(() => {
    if (!constructionMode) {
      setSceneEnv(null)
      setSceneBeats(null)
      setGrowthProgress(1)
      setHullState({ complete: false, doorBuilt: false })
    }
  }, [constructionMode])
  // Interior/animais fora do desenho quando a câmera não pode vê-los
  // (Agente 1): toggle por frame no grupo, sem re-render — regra pura
  // em interiorDrawVisible. Porta efetiva é a mesma do ArcaModel;
  // casco aberto = obra sem fechar ou cobertura removida.
  const interiorGroup = useRef<Group>(null)
  // Malhas do interior vivo sob o mesmo gate (Agente 1): desenhavam
  // atrás do casco fechado; as luzes de pavimento ficam fora do
  // gate p/ não recompilar material ao aproximar da porta.
  const interiorMeshGroup = useRef<Group>(null)
  // Família nos postos de dentro na viagem selada: mesmo gate, mas
  // só selada — fora (obra/pouso) ela desenha sempre (familyDrawVisible).
  const familyGroup = useRef<Group>(null)
  const interiorGate = useRef({ doorOpen: false, hullOpen: true, doorSealed: false })
  interiorGate.current.doorOpen = env ? !env.doorSealed : doorOpen
  interiorGate.current.doorSealed = Boolean(env?.doorSealed)
  interiorGate.current.hullOpen = (constructionMode && !hullState.complete)
    || (env?.coverRemovalProgress ?? 0) > 0
  useFrame(({ camera }) => {
    // Histerese: o estado vigente de cada grupo é a memória do gate
    // (visible atual), sem ref nova — sair da fronteira não pisca.
    const visible = interiorDrawVisible(
      camera.position, interiorGate.current,
      interiorGroup.current?.visible ?? false,
    )
    const group = interiorGroup.current
    const meshes = interiorMeshGroup.current
    // O grupo guarda casters (paredes/equipamentos/guardas e o
    // interior vivo): ligar/desligar o visible sem renovar o mapa
    // estático deixava sombra fantasma fora do casco ou interior
    // sem sombra ao entrar pela porta já aberta (a animação da
    // folha renova com o gate desligado). Histerese do gate faz
    // a renovação ser só na travessia, não por frame. Família
    // não projeta (sombra de contato), fica fora da renovação.
    let gateChanged = false
    if (group && group.visible !== visible) {
      group.visible = visible
      gateChanged = true
    }
    if (meshes && meshes.visible !== visible) {
      meshes.visible = visible
      gateChanged = true
    }
    if (gateChanged) gl.shadowMap.needsUpdate = true
    const family = familyGroup.current
    const familyVisible = familyDrawVisible(
      camera.position, interiorGate.current, family?.visible ?? false,
    )
    if (family && family.visible !== familyVisible) family.visible = familyVisible
  })
  const [helpers, setHelpers] = useState<FamilyHelperVisual[]>(NEUTRAL_HELPERS)
  const handleProgress = useCallback((progress: number) => {
    setWorkProgress(progress)
  }, [])
  const handleHelpers = useCallback((next: FamilyHelperVisual[]) => {
    setHelpers(next)
  }, [])

  // Peças de evento memoizadas pela entrada (Agente 1): antes cada
  // render da cena (ajudantes/progresso/degrau) recriava os arrays
  // inline e o EventPieces reescrevia matrizes + renovava o shadow
  // map inteiro mesmo com os mesmos valores. Agora só recomputa —
  // e só então renova a sombra — quando a entrada escalar muda.
  const sealingProgress = env?.sealingProgress ?? 0
  const sealPieces = useMemo(
    () => sealingProgress > 0 ? sealBandPieces(sealingProgress) : null,
    [sealingProgress],
  )
  const coverProgress = env?.coverRemovalProgress ?? 0
  const coverPieces = useMemo(
    () => coverProgress > 0 ? coverPanelPieces(coverProgress) : null,
    [coverProgress],
  )
  const beaconSite = useMemo(
    () => beats ? objectiveSite(beats.objectiveId) : null,
    [beats?.objectiveId],
  )
  const foodDays = beats?.foodDays
  const stockPieces = useMemo(
    () => foodDays === undefined ? null : foodStockPieces(foodDays),
    [foodDays],
  )
  const doorReveal = beats?.doorReveal
  const doorDone = beats?.doorDone
  const doorPieces = useMemo(
    () => doorReveal === undefined || doorDone === undefined
      ? null : doorLeafPieces(doorReveal, doorDone),
    [doorReveal, doorDone],
  )
  const floorsDone = beats?.floorsDone
  const deckPieces = useMemo(
    () => floorsDone ? deckAccessPieces(floorsDone) : null,
    [floorsDone],
  )
  const guidePieces = useMemo(() => arrivalGuidePieces(true), [])
  const hullComplete = beats?.hullComplete ?? false
  const stagedPieces = useMemo(
    () => stagedNavigationPieces({
      floorsDone: floorsDone ?? [false, false, false],
      hullComplete,
    }),
    [floorsDone, hullComplete],
  )
  const windowOpen = env?.windowOpen ?? false
  const birdActionAvailable = beats?.birdAction !== null
    && beats?.birdAction !== undefined
  const challonEventPieces = useMemo(
    () => challonPieces(windowOpen, birdActionAvailable),
    [windowOpen, birdActionAvailable],
  )

  // Contrato da frente 4 só entra (download + tick) com o modo ligado.
  const [contract, setContract] = useState<SceneContract | null>(null)
  useEffect(() => {
    if (!constructionMode || contract) return
    let alive = true
    loadSceneContract().then((loaded) => {
      if (alive) setContract(loaded)
    })
    return () => { alive = false }
  }, [constructionMode, contract])

  return (
    <>
      {/* Ambiente da frente 5 substituindo a iluminação fixa (docs/AMBIENTE.md):
          10h + chuva 0 reproduz a luz anterior, só adiciona o entorno. */}
      <Suspense fallback={null}>
        <ArcaEnvironment
          timeOfDay={10}
          rainIntensity={env?.rainIntensity ?? 0}
          floodLevel={env?.floodLevel ?? 0}
          rainbowIntensity={env?.rainbowIntensity ?? 0}
          clearingIntensity={env?.clearingIntensity ?? 0}
          dryingIntensity={env?.dryingIntensity ?? 0}
          season={env?.season ?? "neutra"}
          birdState={env?.birdState ?? "ausente"}
          birdKind={env?.birdKind ?? "pomba"}
          livingIntensity={env ? 1 : 0}
          quality={baseQuality}
          paused={paused}
        />
      </Suspense>
      <Suspense fallback={null}>
        {onInteract && onNearDoor
          ? <NoePlayer
              paused={paused} onInteract={onInteract} onNearDoor={onNearDoor}
              birds={birds}
              cameraSettings={playerInput.cameraSettings}
              inputBindings={playerInput.inputBindings}
              beat={beats?.beat ?? null}
              calloutCue={calloutCue ?? null}
            />
          : <ArcaCamera />}
        <group visible={!env?.hideValley}>
          <TerrainModel />
        </group>
        <ArcaModel
          doorOpen={env ? !env.doorSealed : doorOpen}
          paused={paused}
          hideExterior={constructionMode
            && (!hullState.complete || (env?.coverRemovalProgress ?? 0) > 0)}
          hideDoorLeaf={constructionMode && !hullState.doorBuilt}
        />
        {/* Eventos da rodada 9: selagem, cobertura removida e fumaça
            do altar, todos por estado real e noCollision. */}
        {sealPieces && (
          <EventPieces name="Sealing_Band" pieces={sealPieces} />
        )}
        {coverPieces && (
          <EventPieces name="Cover_Panels" pieces={coverPieces} />
        )}
        {env?.offeringSmoke && <OfferingSmoke paused={paused} />}
        {/* Beats rodada 10 (provados): farol, estoque, porta em
            blocagem, acessos e guia — 1 draw call cada, noCollision. */}
        {beaconSite && !env?.doorSealed && (
          <ObjectiveBeacon site={beaconSite} paused={paused} />
        )}
        {stockPieces && !env?.hideValley && (
          <EventPieces name="Food_Stock" pieces={stockPieces} />
        )}
        {doorPieces && !beats?.doorDone && (
          <EventPieces name="Door_Leaf_Blockage" pieces={doorPieces} />
        )}
        {deckPieces && (
          <EventPieces name="Deck_Access" pieces={deckPieces} />
        )}
        {beats?.objectiveId === "embarcar-animais" && (
          <EventPieces name="Arrival_Guide" pieces={guidePieces} />
        )}
        {/* Navegação por etapa (beat 5): dynamicCollision registra as
            peças mesmo ligando o modo depois do grid nascer; antes dos
            beats assume obra no início; casco fechado desliga tudo. */}
        {constructionMode && (
          <StagedNavigation pieces={stagedPieces} />
        )}
        {/* Challon (beat 14): batente/folha/poleiro na viagem; batente
            claro quando há ação da ave disponível junto a ela. */}
        {beats && env?.doorSealed && (
          <EventPieces name="Challon" pieces={challonEventPieces} />
        )}
        {/* Interior/recintos só com o casco fechado (ou modo finalizado):
            nada de recinto flutuando dentro de casco pela metade. A
            blocagem dos animais fica sempre: finalizado mostra os
            1.092; construção mostra só embarcados, juvenis crescendo. */}
        {/* Grupo do gate de desenho do interior (Agente 1): visible
            alternado por frame conforme a câmera; colisão ignora. */}
        <group ref={interiorGroup}>
          <group visible={interiorCastersVisible}>
            <InteriorModel />
            <PlannedEnclosures />
            <HousingFixtures />
            <ServiceZones />
            <EnclosureSigns />
          </group>
          <Suspense fallback={null}>
            {/* Orçamento sincronizado c/ Agente 2 (fonte assentada):
                162 malhas instanciadas p/ as 1.092 unidades. */}
            <AnimalBlocks growthProgress={constructionMode ? growthProgress : 1} />
          </Suspense>
          {/* Guardas das aberturas são interior (1 instanciado): sob o
              mesmo gate. Colisores da rampa/guardas são invisíveis e a
              colisão não lê `visible` — grid idêntico. */}
          <RampAccess />
        </group>
        <EnclosureColliders />
        {/* Integração rodada 5, estado neutro do modo arca finalizada:
            canteiro com obra concluída (progresso 1), interior no início
            da viagem (estoque cheio, luz das 10h), família nos postos e
            vizinhos na aldeia. Tudo noCollision: colisão intacta. */}
        {/* Na viagem todos estão dentro: canteiro, família e vizinhos
            somem de fora (selagem, beat 10); voltam no pouso. */}
        <group visible={valleyCastersVisible}>
          <Suspense fallback={null}>
            <ArcaCanteiroVivo
              workProgress={constructionMode ? workProgress : 1}
              quality={baseQuality}
              paused={paused}
            />
          </Suspense>
        </group>
        {env?.pousoPhase && (
          <Suspense fallback={null}>
            <ArcaPouso phase={env.pousoPhase} quality={baseQuality} paused={paused} />
          </Suspense>
        )}
        <Suspense fallback={null}>
          <ArcaInteriorVivo
            phase={env?.interiorPhase ?? "chuva"}
            timeOfDay={10}
            quality={baseQuality}
            paused={paused}
            atmosphereIntensity={env?.interiorAtmosphere ?? 0}
            meshGroupRef={interiorMeshGroup}
          />
        </Suspense>
        {/* Camadas opt-in da frente 5 por estado (rodada 12): no modo
            construção o estado macro vem do estado real; na exploração
            finalizada monta o subconjunto sem estado inventado
            (trilhas/vida/luz — sceneEnvironmentLayersOff), p/ o vale
            não ficar estático atrás da família/vizinhos. Camadas já
            integradas desligadas p/ não duplicar. Progressos de
            ronda/campo sem fonte no núcleo ficam no padrão declarado
            do contrato unificado; estoque lê os dias de provisão.
            Adaptativo (Agente 1): teto alta, FPS declarado amostrado
            do loop — só desce qualidade/decoração, sem cortar
            conteúdo e sem passar do orçamento das camadas. */}
        <Suspense fallback={null}>
          <SceneAdaptiveEnvironment
            intensity={1}
            state={sceneMacroStateForState(env, beats?.objectiveId)}
            timeOfDay={10}
            rainIntensity={env?.rainIntensity ?? 0}
            floodLevel={env?.floodLevel ?? 0}
            rainbowIntensity={env?.rainbowIntensity ?? 0}
            clearingIntensity={env?.clearingIntensity ?? 0}
            dryingIntensity={env?.dryingIntensity ?? 0}
            season={env?.season ?? "neutra"}
            birdState={env?.birdState ?? "ausente"}
            birdKind={env?.birdKind ?? "pomba"}
            workProgress={constructionMode ? workProgress : 1}
            voyagePhase={env?.interiorPhase ?? "chuva"}
            pousoPhase={env?.pousoPhase ?? "saida"}
            atmosphereIntensity={env?.interiorAtmosphere ?? 0}
            stockLevel={(beats?.foodDays ?? FOOD_STOCK_FULL_DAYS)
              / FOOD_STOCK_FULL_DAYS}
            layersOff={sceneEnvironmentLayersOff(constructionMode)}
            quality={SCENE_ADAPTIVE_ENVIRONMENT.ceiling}
            adaptiveEnabled={adaptiveEnvironment}
            onQualityChange={handleAdaptiveQuality}
            declaredFps={declaredFps}
            targetFps={adaptiveTargetFps
              ?? SCENE_ADAPTIVE_ENVIRONMENT.targetFps}
            paused={paused}
          />
        </Suspense>
        {/* Família: fora na obra; dentro da arca nas rondas da viagem
            (gate de desenho só selada, ver familyDrawVisible). */}
        <group ref={familyGroup}>
        <Suspense fallback={null}>
          <FamilyAvatars
            helpers={constructionMode ? helpers : NEUTRAL_HELPERS}
            paused={paused}
            getPlayerPosition={getPlayerPosition}
            socialCue={beats?.cue ?? "normal"}
            farewellTone={beats?.farewellTone}
            beat={beats?.beat ?? null}
            round={beats?.insideRound ?? null}
            calloutCue={calloutCue ?? null}
          />
        </Suspense>
        </group>
        <group visible={valleyCastersVisible}>
          <Suspense fallback={null}>
            <Neighbors
              paused={paused}
              getPlayerPosition={getPlayerPosition}
              socialCue={beats?.cue ?? "normal"}
              farewellTone={beats?.farewellTone}
              stance={beats?.stance ?? null}
              beat={beats?.beat ?? null}
            />
          </Suspense>
        </group>
        {constructionMode && contract && (
          <ConstructionOverlay
            contract={contract}
            gameState={gameState}
            paused={paused}
            speed={constructionSpeed}
            doorOpen={doorOpen}
            autoOrders={constructionAutoOrders}
            inputBindings={playerInput.inputBindings}
            onGameStateChange={onGameStateChange}
            onProgress={handleProgress}
            onHelpers={handleHelpers}
            onHullState={handleHullState}
            onGrowth={handleGrowth}
            onEnvironment={handleEnvironment}
            onBeats={handleBeats}
          />
        )}
      </Suspense>
    </>
  )
}
