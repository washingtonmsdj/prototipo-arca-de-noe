import type {
  HelperOrder, HelperPhase, HelperState,
} from "../game/state"
import type { LoadBand, Vec3 } from "./player-movement"
import type {
  PlayerCameraSettings, PlayerInputBindings,
} from "./player-input"
import type {
  EnvironmentLayerId, EnvironmentMacroState,
} from "./environment-unificado-config"

/**
 * Lógica pura do modo construção jogável (frente 1, rodada 6).
 *
 * A cena (ArcaScene) consome o núcleo da frente 4 pelo contrato
 * (sceneTick/constructionSnapshot/animalArrivalQueue/embarkNextAnimal)
 * e este módulo só traduz estado do núcleo em destinos visuais:
 * onde cada ajudante anda conforme ordem/fase, ordens iniciais quando
 * ninguém tem ordem, e a trajetória de chegada de um grupo de animais
 * até a porta. Sem Three.js e sem regra de gameplay nova: quem decide
 * tarefa, tempo e embarque continua sendo o núcleo; aqui é leitura.
 *
 * Escala de tempo declarada: o núcleo avança `constructionSpeed`
 * segundos de jogo por segundo real (padrão 60), mas o corpo anda em
 * velocidade humana real (player-movement). O ajudante, portanto, pode
 * receber a próxima fase antes de chegar ao destino anterior — ele
 * redireciona sem teleportar, e a fase visual vira caminhada até
 * chegar. É representação, não simulação 1:1 de deslocamento.
 */

/** Sítios do canteiro, nas mesmas coordenadas do cenário (frente 5). */
export const CONSTRUCTION_SITES = {
  /** Troncos/cavaletes do pátio de madeira (environment-canteiro). */
  madeira: [30, -0.3, 56] as Vec3,
  /** Potes/caldeirão de betume, longe da madeira seca. */
  betume: [76, -0.3, 34] as Vec3,
  /** Estoque de material do canteiro, junto às pilhas de tábuas. */
  estoque: [40, -0.3, 42] as Vec3,
  /** Base da rampa/porta, destino final da chegada dos animais. */
  rampa: [-55, -0.3, 38] as Vec3,
} as const

/**
 * Ordens iniciais por posto declarado da família (ArcaScene
 * FAMILY_POSTS): quem já está perto do sítio assume aquela frente.
 * Só valem quando TODOS estão ociosos (jogo novo ou save sem ordens);
 * ordem dada pelo jogador nunca é sobrescrita por isto.
 */
export const DEFAULT_HELPER_ORDERS: Record<string, HelperOrder> = {
  esposa: "transportar",
  sem: "coletar_madeira",
  cam: "coletar_betume",
  jafe: "trabalhar",
  "mulher-sem": "coletar_madeira",
  "mulher-cam": "transportar",
  "mulher-jafe": "trabalhar",
}

/** Plano de ordens iniciais, ou null se alguém já tem ordem. */
export function defaultOrderPlan(
  helpers: readonly Pick<HelperState, "id" | "order">[],
): { helperId: string; order: HelperOrder }[] | null {
  if (helpers.length === 0) return null
  if (helpers.some((helper) => helper.order !== "ocioso")) return null
  return helpers
    .filter((helper) => DEFAULT_HELPER_ORDERS[helper.id])
    .map((helper) => ({
      helperId: helper.id,
      order: DEFAULT_HELPER_ORDERS[helper.id],
    }))
}

export interface HelperDestination {
  position: Vec3
  load: LoadBand
  /** Chave estável do destino; mudou, a cena redireciona o mover. */
  key: string
}

/**
 * Destino visual do ajudante pela fase do núcleo:
 * - coletando: sítio do recurso (mata de troncos / betume);
 * - transportando: estoque do canteiro, com carga;
 * - entregando/trabalhando: costado sul junto ao módulo alvo
 *   (x da âncora, z fora do casco — andaime, nunca dentro da arca);
 * - ocioso: volta ao posto declarado (ou ao estoque, se vai transportar).
 * `moduleX` é o x da âncora do módulo alvo no snapshot, quando houver.
 */
export function helperDestination(
  helper: Pick<HelperState, "id" | "order" | "phase" | "pendingResource"
    | "targetModuleId" | "carrying">,
  post: Vec3,
  moduleX: number | null,
): HelperDestination {
  const carrying = helper.carrying.madeira > 0 || helper.carrying.betume > 0
  const load: LoadBand = carrying ? "pesada" : "sem-carga"
  switch (helper.phase) {
    case "coletando": {
      const site = helper.pendingResource === "betume"
        ? CONSTRUCTION_SITES.betume : CONSTRUCTION_SITES.madeira
      return { position: site, load: "sem-carga", key: `coleta:${helper.pendingResource}` }
    }
    case "transportando":
      return { position: CONSTRUCTION_SITES.estoque, load, key: "estoque" }
    case "entregando":
    case "trabalhando": {
      const x = moduleX === null ? 0 : Math.max(-64, Math.min(64, moduleX))
      return {
        position: [x, -0.3, 18],
        load,
        key: `modulo:${helper.targetModuleId ?? "?"}`,
      }
    }
    case "ocioso":
    default:
      if (helper.order === "transportar") {
        return { position: CONSTRUCTION_SITES.estoque, load, key: "estoque" }
      }
      return { position: post, load, key: `posto:${helper.id}` }
  }
}

/**
 * Fase que o avatar mostra: andando para o sítio, ninguém martela no
 * ar — coletando/trabalhando longe do destino lê como caminhada
 * (ocioso com passada do mover); com carga, lê como transporte.
 * Chegou (distância curta), vale a fase do núcleo.
 */
export function helperVisualPhase(
  phase: HelperPhase,
  distanceToDestination: number,
  carrying: boolean,
): HelperPhase {
  if (distanceToDestination <= 1.6) return phase
  if (phase === "coletando" || phase === "trabalhando") {
    return carrying ? "transportando" : "ocioso"
  }
  return phase
}

export interface HelperVisualSignatureInput {
  id: string
  phase: HelperPhase
  order?: HelperOrder
  resource?: "madeira" | "betume" | null
  position?: readonly [number, number, number]
  yaw?: number
  tool?: string
  vigil?: boolean
  rest?: string | null
}

/**
 * Assinatura completa do que a cena entrega aos avatares da família.
 * Inclui descanso, vigília e yaw: sem eles, uma troca só de postura
 * no ano dentro podia ficar presa no array anterior porque fase,
 * posto e ferramenta continuavam iguais. A chave do destino entra
 * separada porque o mover é persistente e não faz parte do visual.
 */
export function helperVisualSignature(
  helpers: readonly HelperVisualSignatureInput[],
  destinations: ReadonlyMap<string, { destKey: string }>,
): string {
  return helpers
    .map((helper) => [
      helper.id,
      helper.phase,
      helper.order ?? "",
      helper.resource ?? "",
      destinations.get(helper.id)?.destKey ?? "",
      helper.position?.join(",") ?? "",
      helper.yaw ?? "",
      helper.tool ?? "",
      helper.vigil ? "vigil" : "",
      helper.rest ?? "",
    ].join(":"))
    .join("|")
}

/**
 * Cache preguiçoso do x da âncora por módulo alvo (Agente 1):
 * publishHelpers roda a cada frame, mas os módulos do snapshot só
 * mudam no tick — cada alvo é procurado uma vez por snapshot em
 * vez de varrer os 379 módulos (com Set/Map novos) a cada frame.
 * Snapshot novo (identidade do array) invalida; âncora ausente e
 * módulo inexistente valem null, como na varredura anterior.
 */
export interface ModuleAnchorXSource {
  moduleId: string
  placement: { sceneAnchor: readonly [number, number, number] | null }
}

export interface ModuleAnchorXCache {
  modules: readonly ModuleAnchorXSource[] | null
  byId: Map<string, number | null>
}

export function createModuleAnchorXCache(): ModuleAnchorXCache {
  return { modules: null, byId: new Map() }
}

export function moduleAnchorX(
  cache: ModuleAnchorXCache,
  modules: readonly ModuleAnchorXSource[],
  moduleId: string,
): number | null {
  if (cache.modules !== modules) {
    cache.modules = modules
    cache.byId.clear()
  }
  let x = cache.byId.get(moduleId)
  if (x === undefined) {
    x = modules.find((module) => module.moduleId === moduleId)
      ?.placement.sceneAnchor?.[0] ?? null
    cache.byId.set(moduleId, x)
  }
  return x
}

// ---------------------------------------------------------------------------
// Chegada dos animais: um grupo por vez, conduzido até a porta.
// Sem caça/captura (BASE-BIBLICA §2.8): o grupo vem quando o recinto
// está pronto; a cena anima a condução e só então chama
// embarkNextAnimal, que cobra o tempo de jogo do embarque no núcleo.
// ---------------------------------------------------------------------------

/**
 * Trajeto de chegada no canteiro: surge ao sul (lado da aldeia/mata),
 * cruza o pátio e sobe a rampa até a porta. Y acompanha a rampa
 * declarada da cena (base -0,3 m, soleira ~4,5 m).
 */
export const ARRIVAL_PATH: readonly Vec3[] = [
  [-16, -0.3, 84],
  [-40, -0.3, 58],
  [-55, -0.3, 40],
  [-55, 1.6, 27],
  [-55, 3.6, 18],
  [-55, 4.5, 12.5],
]

const PATH_LENGTHS: number[] = []
let PATH_TOTAL = 0
for (let i = 0; i + 1 < ARRIVAL_PATH.length; i++) {
  const a = ARRIVAL_PATH[i]
  const b = ARRIVAL_PATH[i + 1]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  PATH_LENGTHS.push(length)
  PATH_TOTAL += length
}

/** Comprimento total do trajeto de chegada, em metros. */
export const ARRIVAL_PATH_LENGTH = PATH_TOTAL

/**
 * Duração real da animação de chegada: o tempo de jogo estimado pelo
 * contrato dividido pela velocidade da cena, com piso/teto para o
 * grupo ser visto chegando sem travar a fila (casal ~3 s, sete pares
 * ~7 s na velocidade padrão de 60).
 */
export function arrivalDurationSeconds(
  estimatedGameSeconds: number,
  constructionSpeed: number,
): number {
  const speed = constructionSpeed > 0 ? constructionSpeed : 60
  return Math.max(3, Math.min(12, estimatedGameSeconds / speed))
}

/**
 * Intervalo entre sondagens da fila de chegada quando não há grupo
 * pronto (Agente 1): sem isto, `nextAnimalArrival` varria o catálogo
 * a cada frame com a porta aberta — inclusive depois de todos os
 * 162 grupos embarcados, para sempre. 0,25 s é imperceptível na fila
 * (chegada dura 3–12 s) e corta a sondagem de ~60 p/ 4 por segundo.
 */
export const ARRIVAL_POLL_SECONDS = 0.25

/**
 * Placements indexados por grupo, uma vez (Agente 1): a chegada lia
 * os indivíduos do grupo com `filter` sobre as 1.092 unidades a cada
 * grupo novo. O índice preserva a ordem original dentro do grupo —
 * mesma fila indiana, sem varredura repetida.
 */
export function placementsByGroup<T extends { animalKey: string }>(
  placements: readonly T[],
): Map<string, T[]> {
  const byGroup = new Map<string, T[]>()
  for (const placement of placements) {
    const group = byGroup.get(placement.animalKey)
    if (group) group.push(placement)
    else byGroup.set(placement.animalKey, [placement])
  }
  return byGroup
}

export interface ArrivalPose {
  position: [number, number, number]
  /** Yaw do corpo na direção do trajeto (convenção do mover: atan2(dx,dz)). */
  yaw: number
}

/**
 * Pose do indivíduo `index` do grupo em `progress` 0..1 da chegada:
 * fila indiana atrás do líder, espaçamento pelo tamanho do corpo, com
 * leve zigue-zague lateral determinístico. Progresso fora de 0..1 é
 * clampado; o último trecho some porta adentro (a cena escala a zero
 * no fim e o grupo aparece no recinto pelo embarque do núcleo).
 */
export function arrivalPose(
  progress: number,
  index: number,
  bodyLength: number,
): ArrivalPose {
  const spacing = Math.max(0.6, bodyLength * 1.15)
  const leader = Math.max(0, Math.min(1, progress)) * PATH_TOTAL
  const distance = Math.max(0, leader - index * spacing)
  let remaining = distance
  let segment = 0
  while (segment < PATH_LENGTHS.length - 1
    && remaining > PATH_LENGTHS[segment]) {
    remaining -= PATH_LENGTHS[segment]
    segment++
  }
  const a = ARRIVAL_PATH[segment]
  const b = ARRIVAL_PATH[segment + 1]
  const length = PATH_LENGTHS[segment] || 1
  const t = Math.max(0, Math.min(1, remaining / length))
  const dx = b[0] - a[0]
  const dz = b[2] - a[2]
  const yaw = Math.atan2(dx, dz)
  // Lateral perpendicular ao trajeto, alternando por indivíduo.
  const lateral = (index % 2 === 0 ? 1 : -1) * Math.min(0.5, bodyLength * 0.2)
  const px = Math.cos(yaw) * lateral
  const pz = -Math.sin(yaw) * lateral
  return {
    position: [
      a[0] + dx * t + px,
      a[1] + (b[1] - a[1]) * t,
      a[2] + dz * t + pz,
    ],
    yaw,
  }
}

/**
 * Esfera envolvente de toda a chegada (Agente 1): cobre o trajeto
 * inteiro, o zigue-zague lateral (≤0,5 m) e o corpo no envelope do
 * grupo — a cena a declara uma vez por grupo e o frustum culling
 * volta a valer p/ as 14 instâncias móveis, em vez de
 * `frustumCulled={false}` desenhando a fila atrás da câmera.
 * `dimensions` é [comprimento, altura, largura] do placement; o
 * centro da instância fica a altura/2 sobre a pose.
 */
export function arrivalBoundingSphere(
  dimensions: readonly [number, number, number],
): { center: [number, number, number]; radius: number } {
  const [length, height, width] = dimensions
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (const point of ARRIVAL_PATH) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], point[axis])
      max[axis] = Math.max(max[axis], point[axis])
    }
  }
  return {
    center: [
      (min[0] + max[0]) / 2,
      (min[1] + max[1]) / 2 + height / 2,
      (min[2] + max[2]) / 2,
    ],
    radius: Math.hypot(
      (max[0] - min[0]) / 2,
      (max[1] - min[1]) / 2,
      (max[2] - min[2]) / 2,
    ) + 0.5 + Math.hypot(length, height, width) / 2,
  }
}

/**
 * Orçamento do modo construção sobre a cena integrada da rodada 5
 * (~155 draw calls): marcadores de módulo 1 + chegada de animais 1;
 * ajudantes andam nos mesmos 13 instanciados da família. Shadow pass:
 * só o casco em crescimento projeta (+1, renova o mapa estático ao
 * mudar de módulo); marcadores e chegada (móvel) não projetam.
 */
export const CONSTRUCTION_PLAY_BUDGET = {
  sceneIntegrated: 255,
  moduleMarkers: 1,
  animalArrival: 1,
  /** Casco em crescimento: 1 InstancedMesh p/ todas as peças (rodada 7). */
  hullPieces: 1,
  /** Exterior final fundido (11 setores + folha da porta em 2), oculto enquanto o casco cresce. */
  exteriorFinal: 13,
  /** Blocagem dos 1.092 animais: já dentro dos 255 (162 classes/modelos assentados). */
  animalBlockage: 162,
  constructionTotal: 257,
  /** Durante a obra: 257 - exterior final + casco. */
  growingTotal: 245,
  shadowAdded: 1,
} as const

// ---------------------------------------------------------------------------
// Blocagem dos animais + crescimento dos juvenis (plano do dono
// 2026-12-15: animais primeiro em blocagem nas dimensões finais,
// modelagem depois sem mudar envelope). A cena garante os 1.092
// visíveis no modo finalizado e, no construção, só os grupos já
// embarcados; juvenis embarcam menores e crescem no ano dentro
// (growthProgress da frente 3, resíduo AB2 da vigia).
// ---------------------------------------------------------------------------

/** Dias dentro da arca até a terra seca (Gn 7:11 -> 8:14, ~370). */
export const VOYAGE_GROWTH_DAYS = 370

export const ANIMAL_BLOCKAGE_BUDGET = {
  /** Unidades de planejamento aprovadas (64x14 + 98x2). */
  units: 1092,
  groups: 162,
  /**
   * Uma malha instanciada por classe/modelo de silhueta.
   * Sincronizado c/ a fonte assentada (Agente 2): modelos
   * próprios (162/162 grupos) = 162 malhas/draw calls.
   */
  instancedMeshes: 162,
  drawCalls: 162,
} as const

/**
 * Interior/animais só desenham quando a câmera pode vê-los (Agente 1):
 * são 162 malhas instanciadas de animais + recintos que, com o jogador
 * fora olhando o casco fechado, passavam no frustum (bounding spheres
 * dentro do casco, em quadro) e desenhavam atrás da parede — draw call
 * e vértice pagos por pixel que o depth descarta. Regra conservadora,
 * nunca esconde o que dá p/ ver: casco aberto (obra sem fechar ou
 * cobertura removida) mostra sempre; câmera dentro da caixa do casco
 * (135 x 22,5 x 13,5 m, margem de 1 m) mostra; porta aberta com a
 * câmera no lado da porta (z > 0) a até 32 m do vão (x=-55, z=11)
 * mostra — pela porta/rampa o interior é visível. Fora disso, esconde
 * o grupo inteiro (visible=false): colisão não lê `visible` (grid e
 * proxies intactos) e a obstrução de câmera usa o grid, não o render.
 * Histerese (Agente 1): quem já está visível só esconde 2 m além da
 * fronteira (caixa +2 m, porta 32→36 m) — câmera orbitando sobre a
 * linha não liga/desliga as 162 malhas a cada frame. Quem está
 * escondido liga exatamente no limiar de sempre: sem pop-in tardio,
 * o custo extra é só desenhar um pouco mais longe ao sair.
 */
export function interiorDrawVisible(
  camera: { x: number; y: number; z: number },
  options: { doorOpen: boolean; hullOpen: boolean },
  wasVisible = false,
): boolean {
  if (options.hullOpen) return true
  const slack = wasVisible ? 2 : 0
  if (
    Math.abs(camera.x) <= 68.5 + slack
    && camera.y >= -1 - slack && camera.y <= 14.5 + slack
    && Math.abs(camera.z) <= 12.25 + slack
  ) return true
  if (options.doorOpen && camera.z > 0) {
    const dx = camera.x + 55
    const dz = camera.z - 11
    const reach = 32 + slack * 2
    if (dx * dx + dz * dz <= reach * reach) return true
  }
  return false
}

/**
 * Família sob o mesmo gate só quando está dentro (Agente 1): na obra
 * e no pouso ela trabalha fora e desenha sempre; na viagem selada os
 * 13 instanciados ficam nos postos das rondas, atrás do casco — sem
 * o gate desenhavam p/ câmera fora olhando a parede. Cobertura
 * removida (hullOpen) volta a mostrar, como o resto do interior.
 */
export function familyDrawVisible(
  camera: { x: number; y: number; z: number },
  options: { doorOpen: boolean; hullOpen: boolean; doorSealed: boolean },
  wasVisible = false,
): boolean {
  return !options.doorSealed
    || interiorDrawVisible(camera, options, wasVisible)
}

/**
 * Progresso de crescimento dos juvenis pelo estado do núcleo:
 * antes da viagem, tamanho de embarque (0); durante, dia/370;
 * depois da saída, tamanho final do envelope (1). Adultos jovens
 * não escalam em nenhum progresso (regra da frente 3).
 */
export function juvenileGrowthProgress(state: {
  voyage: { day: number; exited: boolean } | null
}): number {
  if (!state.voyage) return 0
  if (state.voyage.exited) return 1
  const day = Number.isFinite(state.voyage.day) ? state.voyage.day : 0
  return Math.min(1, Math.max(0, day / VOYAGE_GROWTH_DAYS))
}

/**
 * Quantiza o crescimento p/ a cena não reescrever as 1.092 matrizes
 * a cada tick: 50 degraus no ano inteiro bastam p/ ler crescimento.
 */
export function quantizeGrowthProgress(progress: number, steps = 50): number {
  const clamped = Math.min(1, Math.max(0, progress))
  return Math.round(clamped * steps) / steps
}

/** Unidades visíveis no recinto: só grupos embarcados (construção). */
export function visibleAnimalUnits(
  placements: readonly { animalKey: string }[],
  embarkedGroups: readonly string[],
): number {
  const embarked = new Set(embarkedGroups)
  return placements.filter((p) => embarked.has(p.animalKey)).length
}

// ---------------------------------------------------------------------------
// Casco crescendo por etapa (rodada 7, blocker principal do gate por
// beat): cada módulo estrutural das etapas 1-5 vira peça(s) de
// blocagem no envelope final (135 x 22,5 x 13,5 m), revelada pelo
// revealFraction do contrato. Um único InstancedMesh de caixas;
// slots estáveis por módulo (capacidade fixa por kind). Enquanto a
// etapa 5 não fecha, o exterior final do GLB fica oculto na cena;
// ao fechar, as peças somem e o GLB assume sem mudar colisão (os
// proxies invisíveis nunca saem do grafo).
// ---------------------------------------------------------------------------

export interface HullModuleLike {
  moduleId: string
  kind: string
  stage: number
  visual: string
  revealFraction: number
  placement: { sectionIndex: number | null; side: "BB" | "BE" | null }
}

export interface HullPiece {
  moduleId: string
  position: [number, number, number]
  scale: [number, number, number]
  rotation: [number, number, number]
  color: string
}

const HULL_COLORS: Record<string, string> = {
  temporary_support: "#6b4a2f",
  hull_base: "#4a3421",
  structural_frame: "#7a5636",
  floor: "#8a683f",
  hull_side: "#7d5a38",
  roof: "#5d4128",
  hull_end: "#755334",
}

const FLOOR_Y: Record<string, number> = {
  floor_lower: 0.65,
  floor_middle: 4.85,
  floor_upper: 9.05,
}

/** Slots de instância por módulo, fixos por kind (0 = sem peça). */
export function hullPieceCapacity(kind: string): number {
  switch (kind) {
    case "temporary_support": return 3
    case "structural_frame": return 3
    case "hull_side": return 3
    case "roof": return 2
    case "hull_base":
    case "floor_lower":
    case "floor_middle":
    case "floor_upper":
    case "hull_end": return 1
    default: return 0
  }
}

const sectionX = (index: number) => -65 + index * 5

/**
 * Peças de blocagem de um módulo no progresso atual. Sempre devolve
 * `hullPieceCapacity(kind)` peças (escala zero antes do trabalho
 * começar), p/ o slot da instância nunca mudar de dono. Crescimento
 * ancorado: laterais/quadros sobem da base, lajes avançam da seção.
 */
export function hullPiecesForModule(
  module: HullModuleLike,
  options: { coverRemoved?: boolean } = {},
): HullPiece[] {
  const capacity = hullPieceCapacity(module.kind)
  if (capacity === 0) return []
  const r = module.visual === "solido"
    ? 1
    : Math.min(1, Math.max(0, module.revealFraction))
  const index = module.placement.sectionIndex ?? 0
  const x = sectionX(index)
  const piece = (
    position: [number, number, number],
    scale: [number, number, number],
    rotation: [number, number, number] = [0, 0, 0],
  ): HullPiece => ({
    moduleId: module.moduleId,
    position,
    scale: r <= 0 ? [0, 0, 0] : scale,
    rotation,
    color: HULL_COLORS[module.kind] ?? HULL_COLORS.floor,
  })
  switch (module.kind) {
    case "temporary_support":
      return [-8, 0, 8].map((z) =>
        piece([x, -0.3 + 0.45 * r, z], [1.2, 0.9 * r, 1.2]))
    case "hull_base":
      return [piece([x - 2.5 + 2.5 * r, 0.3, 0], [5 * r, 0.6, 20.5])]
    case "structural_frame": {
      const frameX = -67.5 + index * 5
      const beam = Math.min(1, Math.max(0, (r - 0.75) / 0.25))
      return [
        piece([frameX, 0.6 + 6.4 * r, -10.7], [0.45, 12.8 * r, 0.45]),
        piece([frameX, 0.6 + 6.4 * r, 10.7], [0.45, 12.8 * r, 0.45]),
        piece([frameX, 13.2, 0], [0.45, 0.45, 21.4 * beam]),
      ]
    }
    case "floor_lower":
    case "floor_middle":
    case "floor_upper":
      return [piece(
        [x - 2.5 + 2.5 * r, FLOOR_Y[module.kind], 0],
        [5 * r, 0.35, 21],
      )]
    case "hull_side": {
      const z = module.placement.side === "BE" ? -11.05 : 11.05
      const y = 0.6 + 6.3 * r
      const height = 12.6 * r
      // Seção da porta (BB_02, x=-55): vão livre p/ a folha/rampa.
      if (module.moduleId === "LATERAL_BB_02") {
        return [
          piece([x - 2, y, z], [1, height, 0.35]),
          piece([x + 2, y, z], [1, height, 0.35]),
          piece([x, 8 + 2.6 * r, z], [3, 5.2 * r, 0.35]),
        ]
      }
      return [
        piece([x, y, z], [5, height, 0.35]),
        piece([x, 0, 0], [0, 0, 0]),
        piece([x, 0, 0], [0, 0, 0]),
      ]
    }
    case "roof": {
      // Cobertura removida (Gn 8:13, rodada 9): peças do teto somem
      // e os painéis removidos aparecem ao lado (coverPanelPieces).
      if (options.coverRemoved) {
        return [piece([x, 0, 0], [0, 0, 0]), piece([x, 0, 0], [0, 0, 0])]
      }
      const angle = Math.atan2(1.1, 11)
      return [
        piece([x - 2.5 + 2.5 * r, 12.95, 5.5], [5 * r, 0.3, 11.05],
          [angle, 0, 0]),
        piece([x - 2.5 + 2.5 * r, 12.95, -5.5], [5 * r, 0.3, 11.05],
          [-angle, 0, 0]),
      ]
    }
    case "hull_end": {
      const endX = module.moduleId.endsWith("-1") ? -67.4 : 67.4
      return [piece([endX, 0.6 + 6.3 * r, 0], [0.35, 12.6 * r, 22.1])]
    }
    default:
      return []
  }
}

/** Total de slots do InstancedMesh do casco p/ um snapshot. */
export function hullPieceSlotCount(
  modules: readonly HullModuleLike[],
): number {
  return modules.reduce((sum, m) => sum + hullPieceCapacity(m.kind), 0)
}

/**
 * Casco fechado: todos os módulos das etapas 1-5 sólidos. Só então
 * o exterior final do GLB volta e as peças de blocagem somem.
 */
export function hullComplete(modules: readonly HullModuleLike[]): boolean {
  let found = false
  for (const module of modules) {
    if (module.stage > 5) continue
    found = true
    if (module.visual !== "solido") return false
  }
  return found
}

export interface SceneModuleSummary {
  hullComplete: boolean
  doorReveal: number
  floorsDone: [boolean, boolean, boolean]
}

/**
 * Resumo dos 379 módulos numa passada só (Agente 1): o publish da
 * cena roda a cada tick aplicado e antes varria a lista várias
 * vezes (casco 3x, porta 1x, pavimentos 3x com filter). Mesma
 * semântica de hullComplete + busca da PORTA + floorsDone anterior,
 * sem alocação intermediária além do resultado.
 */
export function sceneModuleSummary(
  modules: readonly (HullModuleLike & { revealFraction: number })[],
): SceneModuleSummary {
  let hullFound = false
  let hullDone = true
  let doorReveal = 0
  const floorFound = [false, false, false]
  const floorDone = [true, true, true]
  for (const module of modules) {
    if (module.stage <= 5) {
      hullFound = true
      if (module.visual !== "solido") hullDone = false
    }
    if (module.moduleId === "PORTA") doorReveal = module.revealFraction
    const deck = module.kind === "floor_lower" ? 0
      : module.kind === "floor_middle" ? 1
      : module.kind === "floor_upper" ? 2
      : -1
    if (deck >= 0) {
      floorFound[deck] = true
      if (module.visual !== "solido") floorDone[deck] = false
    }
  }
  return {
    hullComplete: hullFound && hullDone,
    doorReveal,
    floorsDone: [
      floorFound[0] && floorDone[0],
      floorFound[1] && floorDone[1],
      floorFound[2] && floorDone[2],
    ],
  }
}


// ---------------------------------------------------------------------------
// Clima/águas/epílogo/pouso por estado real (rodada 8, próximo blocker
// do gate por beat): tradução pura GameState -> props dos componentes
// da frente 5 (ArcaEnvironment/ArcaInteriorVivo/ArcaPouso). Sem regra
// nova: marcos são os do núcleo (VOYAGE_MILESTONES: chuva 40, águas
// 150, cumes 223, abertura 263, superfície seca 314, terra seca 370);
// curvas entre marcos são leitura visual [especulação de apresentação],
// quantizadas p/ a cena não re-renderizar a cada tick. Antes da viagem
// o ambiente é neutro (chuva/águas/arco 0) e só a estação da obra
// (logistics.lastSeason, aprovada) tinge o vale. Arco só com covenant
// (Gn 9): sinal dado, nunca recompensa antecipada.
// ---------------------------------------------------------------------------

export type SceneInteriorPhase =
  | "chuva" | "aguas" | "repouso" | "baixa" | "aves" | "cobertura" | "espera"
export type ScenePousoPhase = "saida" | "altar" | "modo-livre"
export type SceneSeason =
  | "neutra" | "primeiras-chuvas" | "inverno-chuvoso" | "primavera" | "verao-seco"
export type SceneBirdState =
  | "ausente" | "sai" | "volta" | "volta-com-ramo" | "nao-volta"

export interface SceneEnvironmentState {
  rainIntensity: number
  floodLevel: number
  rainbowIntensity: number
  clearingIntensity: number
  dryingIntensity: number
  season: SceneSeason
  interiorPhase: SceneInteriorPhase
  /** Atmosfera do interior (condensação/cheiro) ligada na viagem. */
  interiorAtmosphere: number
  birdState: SceneBirdState
  birdKind: "pomba" | "corvo"
  /** Cenário do pouso visível (só após a saída, Gn 8:15-19). */
  pousoPhase: ScenePousoPhase | null
  /** Vale antigo (terreno/canteiro/vizinhos) some quando o pouso entra. */
  hideValley: boolean
  /** Porta visual: fechada na viagem (selagem), aberta na saída. */
  doorSealed: boolean
  /**
   * Selagem visual (rodada 9, Gn 7:16): 0 antes da viagem, cresce no
   * primeiro dia (banda de betume no batente) e fica 1 até a saída.
   * Quem fecha é o evento do núcleo (sealArk cria a viagem); a cena
   * não tem botão de selar.
   */
  sealingProgress: number
  /**
   * Cobertura removida (rodada 9, Gn 8:13): 0 até o marco 314, painéis
   * saem ao longo de 7 dias de apresentação [especulação] e o casco
   * fica sem teto (luz plena) até a saída; no pouso a cobertura não
   * volta (arca repousada aberta, modo livre visitável).
   */
  coverRemovalProgress: number
  /** Fumaça do holocausto: só com oferta registrada e antes da aliança. */
  offeringSmoke: boolean
  /** Modo livre pós-arco (fase modo-livre do pouso, sem sacrifício). */
  freeMode: boolean
  /** Abertura challon aberta (Gn 8:6, rodada 10): distinta da tsohar. */
  windowOpen: boolean
  /** Progresso do voo da ave no dia do envio, 0..1 (fração do dia). */
  birdProgress: number
}

const clamp01 = (v: number) =>
  Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0))
/** Degraus de 0,05: assinatura estável entre ticks vizinhos. */
const quantize05 = (v: number) => Math.round(clamp01(v) * 20) / 20
const ramp = (day: number, from: number, to: number) =>
  clamp01((day - from) / (to - from))

const SEASON_MAP: Record<string, SceneSeason> = {
  primeiras_chuvas: "primeiras-chuvas",
  inverno: "inverno-chuvoso",
  primavera: "primavera",
  verao: "verao-seco",
}

export interface SceneEnvironmentInput {
  status?: string
  logistics?: { lastSeason?: string } | null
  voyage: {
    day: number
    exited: boolean
    altarBuilt: boolean
    covenant: boolean
    ravenSentDay: number | null
    windowOpen?: boolean
    doveSendDays: readonly number[]
    oliveLeaf: boolean
    doveDidNotReturn: boolean
    offeredGroups?: readonly string[]
  } | null
}

export function sceneEnvironmentForState(
  state: SceneEnvironmentInput,
): SceneEnvironmentState {
  const v = state.voyage
  if (!v) {
    return {
      rainIntensity: 0, floodLevel: 0, rainbowIntensity: 0,
      clearingIntensity: 0, dryingIntensity: 0,
      season: SEASON_MAP[state.logistics?.lastSeason ?? ""] ?? "neutra",
      interiorPhase: "chuva", interiorAtmosphere: 0,
      birdState: "ausente", birdKind: "pomba",
      pousoPhase: null, hideValley: false, doorSealed: false,
      sealingProgress: 0, coverRemovalProgress: 0,
      offeringSmoke: false, freeMode: false,
      windowOpen: false, birdProgress: 0,
    }
  }
  const day = Math.max(0, Number.isFinite(v.day) ? v.day : 0)
  // Chuva 40 dias (Gn 7:12): fecha rápido, abre no fim do marco.
  const rain = v.exited ? 0
    : ramp(day, 0, 2) * (1 - ramp(day, 38, 40))
  // Águas: sobem com a chuva, prevalecem até 150, baixam até secar.
  const flood = v.exited ? 0
    : day < 40 ? 0.55 * ramp(day, 0, 40)
    : day < 150 ? 0.55 + 0.45 * ramp(day, 40, 90)
    : day < 223 ? 1 - 0.55 * ramp(day, 150, 223)
    : day < 314 ? 0.45 - 0.33 * ramp(day, 223, 314)
    : 0.12 * (1 - ramp(day, 314, 370))
  const clearing = v.exited ? 1
    : 0.3 * ramp(day, 40, 150) + 0.4 * ramp(day, 223, 314)
      + 0.3 * ramp(day, 314, 370)
  const drying = v.exited ? 1 : ramp(day, 223, 370)
  const interiorPhase: SceneInteriorPhase =
    day < 40 ? "chuva"
    : day < 150 ? "aguas"
    : day < 190 ? "repouso"
    : day < 263 ? "baixa"
    : day < 314 ? "aves"
    : day < 345 ? "cobertura"
    : "espera"
  // Voo lido do estado: no dia do envio a ave está no ar. Enviar é
  // ação na cena junto à challon (beat 14 provado, rodada 11); aqui
  // é só o voo visível derivado do estado do núcleo.
  let birdState: SceneBirdState = "ausente"
  let birdKind: "pomba" | "corvo" = "pomba"
  const lastDove = v.doveSendDays[v.doveSendDays.length - 1]
  if (!v.exited && lastDove !== undefined && Math.floor(day) === lastDove) {
    birdState = v.doveDidNotReturn ? "nao-volta"
      : v.oliveLeaf ? "volta-com-ramo" : "volta"
  } else if (!v.exited && v.ravenSentDay !== null
    && Math.floor(day) === v.ravenSentDay) {
    birdState = "sai"
    birdKind = "corvo"
  }
  const pousoPhase: ScenePousoPhase | null = !v.exited ? null
    : v.covenant || state.status === "vitoria" ? "modo-livre"
    : v.altarBuilt ? "altar"
    : "saida"
  return {
    rainIntensity: quantize05(rain),
    floodLevel: quantize05(flood),
    rainbowIntensity: v.covenant ? 1 : 0,
    clearingIntensity: quantize05(clearing),
    dryingIntensity: quantize05(drying),
    season: "neutra",
    interiorPhase,
    interiorAtmosphere: 1,
    birdState, birdKind,
    pousoPhase,
    hideValley: v.exited,
    doorSealed: !v.exited,
    // Selagem no primeiro dia da viagem; na saída a banda some com a
    // porta aberta (o selo era p/ as águas, não cadeado eterno).
    sealingProgress: v.exited ? 0 : quantize05(ramp(day, 0, 1)),
    coverRemovalProgress: quantize05(ramp(day, 314, 321)),
    offeringSmoke: v.exited && v.altarBuilt && !v.covenant
      && (v.offeredGroups?.length ?? 0) > 0,
    freeMode: pousoPhase === "modo-livre",
    windowOpen: Boolean(v.windowOpen) && !v.exited,
    birdProgress: birdState === "ausente" ? 0 : quantize05(day % 1),
  }
}

/** Assinatura estável p/ publicar só quando o visual muda de degrau. */
export function sceneEnvironmentSignature(env: SceneEnvironmentState): string {
  return [
    env.rainIntensity, env.floodLevel, env.rainbowIntensity,
    env.clearingIntensity, env.dryingIntensity, env.season,
    env.interiorPhase, env.birdState, env.birdKind,
    env.pousoPhase ?? "-", env.doorSealed ? "selada" : "livre",
    env.sealingProgress, env.coverRemovalProgress,
    env.offeringSmoke ? "fumaca" : "-", env.freeMode ? "livre-pos-arco" : "-",
    env.windowOpen ? "challon" : "-", env.birdProgress,
  ].join("|")
}

/**
 * Banda de selagem no batente da porta (rodada 9): 4 peças de betume
 * ao redor do vão da seção BB_02 (x -56,5..-53,5, soleira à verga),
 * crescendo com sealingProgress. 1 InstancedMesh, noCollision: o
 * grid de colisão não muda (porta fechada já bloqueia pelo proxy).
 */
export function sealBandPieces(progress: number): HullPiece[] {
  const p = clamp01(progress)
  const piece = (
    position: [number, number, number],
    scale: [number, number, number],
  ): HullPiece => ({
    moduleId: "SELAGEM",
    position,
    scale: p <= 0 ? [0, 0, 0] : scale,
    rotation: [0, 0, 0],
    color: "#241a12",
  })
  const height = 7.4 * p
  return [
    piece([-56.65, 0.6 + height / 2, 11.3], [0.35, height, 0.25]),
    piece([-53.35, 0.6 + height / 2, 11.3], [0.35, height, 0.25]),
    piece([-55, 8.15, 11.3], [3.65 * p, 0.35, 0.25]),
    piece([-55, 0.45, 11.3], [3.65 * p, 0.3, 0.25]),
  ]
}

/**
 * Painéis da cobertura removida (rodada 9, Gn 8:13): 9 painéis por
 * água do telhado que deslizam p/ fora e descem, empilhando ao lado
 * do casco (sul/norte). Com progress 0 escala zero; com 1, pilha no
 * chão e casco sem teto (hullPiecesForModule coverRemoved + exterior
 * final oculto na cena). 1 InstancedMesh, noCollision.
 */
export function coverPanelPieces(progress: number): HullPiece[] {
  const p = clamp01(progress)
  const pieces: HullPiece[] = []
  for (const side of [1, -1] as const) {
    for (let i = 0; i < 9; i++) {
      const x = -60 + i * 15
      // Trajeto: telhado (y~13, z~5,5*side) -> pilha ao lado (z~20*side).
      const eased = p * p * (3 - 2 * p)
      const y = 12.95 + (0.35 + (i % 3) * 0.32 - 12.95) * eased
      const z = side * (5.5 + (20 - 5.5) * eased)
      const tilt = Math.atan2(1.1, 11) * side * (1 - eased)
      pieces.push({
        moduleId: "COBERTURA",
        position: [x, y, z],
        scale: p <= 0 ? [0, 0, 0] : [14.6, 0.28, 11.05],
        rotation: [tilt, 0, 0],
        color: "#5d4128",
      })
    }
  }
  return pieces
}

/** Posição do altar do pouso (environment-pouso ALTAR_POSITION). */
export const OFFERING_SMOKE_ORIGIN = [-38, 1.2, 58] as const
/** Baforadas da coluna de fumaça do holocausto (1 InstancedMesh). */
export const OFFERING_SMOKE_PUFFS = 24

export interface OfferingSmokePuffPose {
  x: number
  y: number
  z: number
  size: number
  rotationY: number
}

/**
 * Pose de uma baforada no relógio dado (Agente 1): a mesma fórmula
 * que a cena escrevia inline no useFrame, agora pura p/ a montagem
 * escrever a coluna do relógio 0 antes do primeiro frame — montada
 * com o jogo pausado, a fumaça desenhava as matrizes identidade
 * (24 esferas na origem, centro da arca) até despausar. `out` é
 * reusado (zero alocação por frame); relógio inválido volta a 0.
 */
export function offeringSmokePuffPose(
  index: number,
  clock: number,
  out: OfferingSmokePuffPose,
): OfferingSmokePuffPose {
  const safeClock = Number.isFinite(clock) && clock > 0 ? clock : 0
  const t = (safeClock * 0.07 + index / OFFERING_SMOKE_PUFFS) % 1
  const [ox, oy, oz] = OFFERING_SMOKE_ORIGIN
  out.x = ox + Math.sin(t * 9 + index) * 0.35 * t + t * 1.6
  out.y = oy + t * 11
  out.z = oz + Math.cos(t * 7 + index) * 0.3 * t
  out.size = 0.5 + t * 2.2
  out.rotationY = t * 3 + index
  return out
}

/**
 * Esfera envolvente exata da coluna de fumaça (Agente 1): cobre
 * toda baforada em qualquer fase t∈[0,1] da fórmula da cena
 * (centro sobe 11 m, deriva +1,6 m em x, balanço ±0,35/±0,3 m,
 * tamanho até 2,7 sobre esfera de raio 0,5 achatada a 0,75 em y).
 * Com ela o InstancedMesh volta ao frustum culling — fora de
 * quadro a fumaça não desenha; dentro, nada é cortado.
 */
export function offeringSmokeBoundingSphere(): {
  center: [number, number, number]
  radius: number
} {
  const [ox, oy, oz] = OFFERING_SMOKE_ORIGIN
  const puffRadius = 0.5 * (0.5 + 2.2)
  const dx = 0.8 + 0.35 + puffRadius
  const dy = 5.5 + puffRadius * 0.75
  const dz = 0.3 + puffRadius
  return {
    center: [ox + 0.8, oy + 5.5, oz],
    radius: Math.hypot(dx, dy, dz),
  }
}

/**
 * Orçamento da rodada 8 sobre a cena integrada (~155) / construção
 * (~157), pelos orçamentos declarados da frente 5
 * (environmentWeather/Flood/EpilogueBudget, pousoBudget,
 * interiorBudget): chuva +2, águas +4, arco +1, ave +6 (só no dia do
 * envio), atmosfera do interior +2, pouso até +8 — mas no pouso o
 * vale antigo some (terreno 12 + canteiro 7 + vizinhos 13 = -32),
 * então o epílogo é a fase mais barata da cena. Rio vivo/estações/
 * luz pós-chuva/secagem: 0 draw calls (shader/paleta). Tudo
 * noCollision ou visible=false sobre proxies que nunca saem do
 * grafo: grid de colisão idêntico (limitação declarada: o chão
 * colidível continua o do vale também no pouso).
 */
export const SCENE_ENVIRONMENT_BUDGET = {
  rain: 2,
  flood: 4,
  rainbow: 1,
  bird: 6,
  interiorAtmosphere: 2,
  pouso: 8,
  hiddenAtPouso: 32,
  /** Rodada 9: banda de selagem, painéis da cobertura, fumaça. */
  sealBand: 1,
  coverPanels: 1,
  offeringSmoke: 1,
  /** Família/vizinhos/canteiro somem na viagem (todos dentro). */
  hiddenDuringVoyage: 33,
  /** Rodada 11: challon visual na viagem (1 instanciado). */
  challon: 1,
  /** Pior caso viagem: construção 257 + chuva/águas/atmosfera/selo/challon. */
  voyagePeakTotal: 267,
  /** Epílogo: construção 257 + pouso/arco/fumaça - vale escondido. */
  epilogueTotal: 235,
} as const

/**
 * Camadas de ambiente opt-in da frente 5 integradas por estado
 * (rodada 12): a cena monta UM `<ArcaAmbienteUnificado />` lazy no
 * modo construção, com o estado macro derivado do estado real
 * (env/beats) e as camadas que a cena já monta por conta própria
 * desligadas p/ não duplicar — base (ArcaEnvironment), canteiro,
 * interior e pouso já estavam integrados nas rodadas 5/8. Título
 * fica fora: a cena não tem estado de título (câmera do título é
 * decisão de UI; sem prop, nada de câmera roubada). O que entra de
 * novo: trilhas/vida/luz/entardecer/mercado/colheita/semeadura na
 * obra, vigília/limpeza/estoque na viagem e dispersão/vida/luz/
 * entardecer (+ campo no modo livre) no pouso.
 * Tudo noCollision (contrato das camadas): colisão intacta.
 */
export const SCENE_ENVIRONMENT_LAYERS_OFF: EnvironmentLayerId[] = [
  "base", "canteiro", "interior", "pouso", "titulo",
]

/**
 * Exploração da arca finalizada (Agente 1): fora do modo construção
 * nenhuma camada viva montava — família e vizinhos nos postos, mas
 * vale estático (sem fumaça das casas/forja, pássaros, poeira nem
 * marcas de caminho), enquanto a obra tinha tudo. Agora o subconjunto
 * sem estado inventado monta também na exploração: trilhas, vida e
 * luz do vale às 10h. Mercado/colheita/semeadura seguem só na obra:
 * dependem de dia de escambo/estação/progresso que o modo finalizado
 * não tem — ligar seria inventar estado. Entardecer fora: às 10h é
 * neutro e só custaria draw call. Custo medido (alta, 10h):
 * 5 draw calls / 0 de sombra / 3.508 tris, travado por teste contra
 * unifiedEnvironmentBudget — bem abaixo da obra inteira (17).
 */
export const SCENE_FINISHED_ENVIRONMENT_LAYERS_OFF: EnvironmentLayerId[] = [
  ...SCENE_ENVIRONMENT_LAYERS_OFF,
  "entardecer", "mercado", "colheita", "semeadura",
]

/** Camadas desligadas conforme o modo: obra inteira × exploração. */
export function sceneEnvironmentLayersOff(
  constructionMode: boolean,
): EnvironmentLayerId[] {
  return constructionMode
    ? SCENE_ENVIRONMENT_LAYERS_OFF
    : SCENE_FINISHED_ENVIRONMENT_LAYERS_OFF
}

/** Estado macro do ambiente a partir do estado real da cena. */
export function sceneMacroStateForState(
  env: Pick<SceneEnvironmentState, "pousoPhase" | "doorSealed"> | null,
  objectiveId?: string | null,
): Exclude<EnvironmentMacroState, "titulo"> {
  if (env?.pousoPhase) return "pouso"
  if (env?.doorSealed) return "viagem"
  if (objectiveId === "embarcar-animais") return "embarque"
  return "obra"
}

/**
 * Orçamento medido das camadas novas (rodada 12), qualidade alta,
 * 10h, intensidade 1 e layersOff acima — soma de
 * unifiedEnvironmentBudget, conferida por teste contra a função da
 * frente 5 (nunca número digitado sem prova). Picos da cena com as
 * camadas (picos já com as 162 malhas de animais assentadas): obra
 * em crescimento ~245+17=262, embarque ~257+5=262, viagem
 * ~267+10=277, epílogo ~235+6=241 (modo livre ~249).
 */
export const SCENE_ENVIRONMENT_LAYERS_BUDGET = {
  obra: { drawCalls: 17, shadowDrawCalls: 9, triangles: 16_060 },
  embarque: { drawCalls: 5, shadowDrawCalls: 0, triangles: 3_508 },
  viagem: { drawCalls: 10, shadowDrawCalls: 6, triangles: 8_988 },
  pouso: { drawCalls: 6, shadowDrawCalls: 0, triangles: 1_178 },
  modoLivre: { drawCalls: 14, shadowDrawCalls: 6, triangles: 6_048 },
  voyagePeakTotal: 277,
  epilogueTotal: 241,
} as const

/**
 * Ambiente adaptativo integrado (Agente 1): a cena roda o
 * controlador leve (hook) e monta as camadas unificadas lazy (obra
 * inteira; exploração finalizada só trilhas/vida/luz), com teto
 * "alta" — o orçamento acima continua sendo o teto, nunca superado.
 * Quem declara o FPS é a própria cena, por este amostrador puro:
 * acumula frames do loop de render e emite uma média a cada 0,5 s
 * (~2 Hz, cadência que o controlador espera). Pausa não amostra e
 * buraco de tempo (aba oculta, load, engasgo > 0,25 s num frame)
 * zera a janela sem declarar FPS baixo: ausência de leitura não é
 * leitura baixa. O alívio do controlador só desce qualidade e, no
 * fundo, desliga camadas decorativas — conteúdo do estado (mercado,
 * colheita, vigília de conteúdo, dispersão…) nunca é cortado por FPS.
 * O controlador é hook leve na cena (vale no modo finalizado sem
 * baixar o chunk das camadas); só as camadas entram lazy.
 */
export const SCENE_ADAPTIVE_ENVIRONMENT = {
  ceiling: "alta",
  targetFps: 60,
  sampleSeconds: 0.5,
  maxFrameDeltaSeconds: 0.25,
} as const

/**
 * DPR por degrau adaptativo (Agente 1): em GPU fraca o custo dominante
 * é pixel, não draw call — descer só decoração não bastava. O degrau
 * limita o DPR vigente sem nunca passar do teto que a UI/configuração
 * escolheu (`ceilingDpr`): "alta" devolve o teto intacto, "media"
 * capa em 1,5 e "baixa" em 1. Teto inválido/ausente cai em 1, nunca
 * sobe resolução por conta própria. Conteúdo não muda, só resolução
 * de render; ao recuperar FPS o degrau sobe e o DPR volta ao teto.
 */
export function adaptiveDpr(
  ceilingDpr: number,
  quality: "baixa" | "media" | "alta",
): number {
  const ceiling = Number.isFinite(ceilingDpr) && ceilingDpr > 0
    ? ceilingDpr
    : 1
  if (quality === "baixa") return Math.min(ceiling, 1)
  if (quality === "media") return Math.min(ceiling, 1.5)
  return ceiling
}

/**
 * Delta que a cena entrega ao tick do núcleo (Agente 1): o delta cru
 * do loop pode vir enorme ao voltar de suspensão (Deck), aba oculta
 * ou engasgo de load — sem teto, o tempo de jogo pularia de uma vez
 * (obra/viagem avançando horas num frame). O teto é o mesmo buraco
 * que o amostrador de FPS já reconhece (0,25 s): abaixo dele o jogo
 * anda em tempo real mesmo em FPS baixo; acima, o excedente é
 * descartado, não acumulado. Delta inválido/negativo vira 0.
 */
export function sceneTickDeltaSeconds(deltaSeconds: number): number {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return 0
  return Math.min(
    deltaSeconds,
    SCENE_ADAPTIVE_ENVIRONMENT.maxFrameDeltaSeconds,
  )
}

export interface DeclaredFpsSamplerState {
  frames: number
  seconds: number
  /** Sequência de frames longos (>0,25 s) sustentada, ver abaixo. */
  longFrames?: number
  longSeconds?: number
}

export function createDeclaredFpsSampler(): DeclaredFpsSamplerState {
  return { frames: 0, seconds: 0, longFrames: 0, longSeconds: 0 }
}

/** Frames longos seguidos p/ declarar FPS baixo sustentado. */
export const SAMPLER_LONG_FRAME_STREAK = 3
/** Acima disto é buraco (suspensão/aba oculta), não FPS baixo. */
export const SAMPLER_GAP_SECONDS = 1

/**
 * Um frame do loop: devolve o próximo estado e, quando a janela
 * fecha, o FPS declarado (frames/segundos da janela) com a duração
 * real da amostra. Fora disso, `declaredFps` é null e nada muda.
 *
 * Frame longo isolado (0,25–1 s) segue sendo engasgo e não declara
 * nada; mas TRÊS seguidos são FPS baixo sustentado (<4 fps) — sem
 * isto, justamente a GPU mais fraca nunca declarava FPS (todo frame
 * caía na regra do buraco) e o adaptativo nunca aliviava. Buraco de
 * verdade (>1 s: suspensão/aba oculta) continua sem declarar.
 */
export function stepDeclaredFpsSampler(
  state: DeclaredFpsSamplerState,
  deltaSeconds: number,
  paused = false,
): {
  state: DeclaredFpsSamplerState
  declaredFps: number | null
  sampleSeconds: number
} {
  const idle = { state, declaredFps: null, sampleSeconds: 0 }
  if (paused || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
    return idle
  }
  if (deltaSeconds > SCENE_ADAPTIVE_ENVIRONMENT.maxFrameDeltaSeconds) {
    if (deltaSeconds > SAMPLER_GAP_SECONDS) {
      return {
        state: createDeclaredFpsSampler(),
        declaredFps: null,
        sampleSeconds: 0,
      }
    }
    const longFrames = (state.longFrames ?? 0) + 1
    const longSeconds = (state.longSeconds ?? 0) + deltaSeconds
    if (longFrames < SAMPLER_LONG_FRAME_STREAK) {
      return {
        state: { frames: 0, seconds: 0, longFrames, longSeconds },
        declaredFps: null,
        sampleSeconds: 0,
      }
    }
    return {
      state: createDeclaredFpsSampler(),
      declaredFps: longFrames / longSeconds,
      sampleSeconds: longSeconds,
    }
  }
  const frames = state.frames + 1
  const seconds = state.seconds + deltaSeconds
  if (seconds < SCENE_ADAPTIVE_ENVIRONMENT.sampleSeconds - 1e-9) {
    return {
      state: { frames, seconds, longFrames: 0, longSeconds: 0 },
      declaredFps: null,
      sampleSeconds: 0,
    }
  }
  return {
    state: createDeclaredFpsSampler(),
    declaredFps: frames / seconds,
    sampleSeconds: seconds,
  }
}


// ---------------------------------------------------------------------------
// Beats 1,2,5,6,7,8,9,13,14 (rodadas 10–11, todos provados): tradução
// pura do estado p/ o que a cena mostra. Sociedade: vizinhos já
// existiam na aldeia, mas sem tom/despedida do núcleo; pregação ganha
// gatilho na cena (E junto à aldeia, longe da porta) e escuta visível.
// Objetivo: farol no sítio do objetivo vigente (o texto continua no
// HUD da UI). Estoque: sacos/jarros por dias de provisão. Porta: folha
// em blocagem crescendo com o módulo PORTA. Pavimentos: rampas
// internas de acesso por pavimento pronto e navegação/colisão por
// etapa (rodada 11). Chegada: guia de marcos no trajeto. Rondas:
// família dentro da arca nos postos da ronda vigente. Ave: challon
// aberta + progresso do voo e enviar como ação na cena junto à
// challon, espera de 7 dias cobrada (rodada 11).
// ---------------------------------------------------------------------------

export type SceneSocialCue = "normal" | "escuta" | "despedida"
export type SceneFarewellTone =
  | "sem_despedida" | "indiferente" | "pesada" | "silenciosa"

/** Centro da aldeia (Neighbors em ArcaScene) e raio da pregação. */
export const VILLAGE_CENTER = [-24, -0.3, 104] as const
export const PREACH_RADIUS = 32
/** Arquétipos do núcleo (society.ts), rodízio da pregação na cena. */
export const PREACH_ROSTER = [
  "pastor", "musico", "ferreiro", "agricultor", "velho",
] as const
/** Segundos de escuta visível após pregar na cena. */
export const PREACH_LISTEN_SECONDS = 6

export function canPreachAt(
  position: readonly [number, number, number],
  input: { voyage: boolean; status: string },
): boolean {
  if (input.voyage || input.status !== "em_andamento") return false
  const dx = position[0] - VILLAGE_CENTER[0]
  const dz = position[2] - VILLAGE_CENTER[2]
  return Math.hypot(dx, dz) <= PREACH_RADIUS
}

/**
 * Momento social dos vizinhos: despedida quando todos os grupos já
 * embarcaram e a selagem ainda não veio (beat 9); escuta logo após
 * pregar (beat 1); senão vida comum. Na viagem não há vizinhos fora.
 */
export function neighborCueForState(input: {
  embarkedGroups: number
  totalGroups: number
  voyage: boolean
  preachListenLeft: number
}): SceneSocialCue {
  if (input.voyage) return "normal"
  if (input.totalGroups > 0 && input.embarkedGroups >= input.totalGroups) {
    return "despedida"
  }
  if (input.preachListenLeft > 0) return "escuta"
  return "normal"
}

export interface ScenePublishKey {
  state: object
  snapshot: object
  cue: SceneSocialCue
}

/**
 * Cadência de publicação da cena (Agente 1): ambiente, beats,
 * objetivo, casco e crescimento derivam só do estado/snapshot do
 * núcleo e do cue social. Se os três são os mesmos da última
 * publicação completa, repetir resumo dos 379 módulos, objetivo e
 * JSON dos beats a cada frame não muda nada — só os ajudantes
 * precisam ser reavaliados, porque a fase visual deles depende da
 * distância do mover, que anda fora do tick do núcleo.
 */
export function scenePublishNeedsFull(
  previous: ScenePublishKey | null,
  next: ScenePublishKey,
): boolean {
  return previous === null
    || previous.state !== next.state
    || previous.snapshot !== next.snapshot
    || previous.cue !== next.cue
}

/** Sítio do farol por objetivo do contrato (integration.ts). */
export const OBJECTIVE_SITES: Record<string, Vec3> = {
  "preparar-canteiro": CONSTRUCTION_SITES.madeira,
  "erguer-casco": [0, -0.3, 24],
  "completar-pavimentos": [0, -0.3, 24],
  "fechar-arca": CONSTRUCTION_SITES.rampa,
  "montar-recintos": CONSTRUCTION_SITES.rampa,
  "embarcar-animais": ARRIVAL_PATH[0],
  "cuidar-na-viagem": [0, 5, 0],
  "altar-e-alianca": [-38, 0, 58],
  "alianca-feita": [-38, 0, 58],
  "obra-nao-pronta": CONSTRUCTION_SITES.estoque,
}

export function objectiveSite(objectiveId: string): Vec3 | null {
  return OBJECTIVE_SITES[objectiveId] ?? null
}

/** Dias de provisão de referência (ano dentro + margem, núcleo ~380). */
export const FOOD_STOCK_FULL_DAYS = 380
export const FOOD_STOCK_SLOTS = 24

/**
 * Estoque de alimento visível (beat 7, Gn 6:21): sacos/jarros junto
 * ao estoque do canteiro, quantidade pela fração de provisão
 * armazenada. Slots fixos, escala zero no vazio — 1 InstancedMesh.
 */
export function foodStockPieces(foodDays: number): HullPiece[] {
  const fraction = clamp01(foodDays / FOOD_STOCK_FULL_DAYS)
  const filled = Math.round(fraction * FOOD_STOCK_SLOTS)
  const pieces: HullPiece[] = []
  for (let i = 0; i < FOOD_STOCK_SLOTS; i++) {
    const col = i % 6
    const row = Math.floor(i / 6)
    const jar = i % 3 === 2
    pieces.push({
      moduleId: "ALIMENTO",
      position: [34 + col * 1.5, jar ? 0.35 : 0.1, 36 + row * 1.5],
      scale: i < filled
        ? (jar ? [0.8, 1.3, 0.8] : [1.2, 0.8, 0.9])
        : [0, 0, 0],
      rotation: [0, (i * 37 % 10) / 10, 0],
      color: jar ? "#9a6b4a" : "#c2a15c",
    })
  }
  return pieces
}

/**
 * Alvo da dobradiça da folha da porta (GLB): fechada em 0, aberta
 * a -90°. A montagem nasce neste alvo pelo estado vigente — save
 * com a porta aberta não desenha folha fechada atrás da pausa nem
 * balança sozinha ao despausar; a animação é só para a troca de
 * estado depois da montagem (ArcaModel).
 */
export function doorLeafRotationY(open: boolean): number {
  return open ? -Math.PI / 2 : 0
}

/**
 * Folha da porta em blocagem (beat 6): tábuas verticais crescendo
 * com o revealFraction do módulo PORTA no vão BB_02; pronta, a folha
 * do GLB assume (dobradiça) e estas peças somem.
 */
export function doorLeafPieces(
  revealFraction: number,
  done: boolean,
): HullPiece[] {
  const r = done ? 0 : clamp01(revealFraction)
  const pieces: HullPiece[] = []
  for (let i = 0; i < 5; i++) {
    const plank = clamp01(r * 5 - i)
    pieces.push({
      moduleId: "PORTA",
      position: [-56.2 + i * 0.6, 0.6 + 3.7 * plank, 11.15],
      scale: plank <= 0 ? [0, 0, 0] : [0.55, 7.4 * plank, 0.22],
      rotation: [0, 0, 0],
      color: "#6e4f30",
    })
  }
  return pieces
}

/**
 * Acessos internos por pavimento (beat 5): rampas de madeira ligando
 * os pavimentos junto à porta, aparecendo quando o pavimento de cima
 * fecha. O visual é este; a colisão por etapa é
 * stagedNavigationPieces (rodada 11).
 */
export function deckAccessPieces(
  floorsDone: readonly [boolean, boolean, boolean],
): HullPiece[] {
  const ramp = (
    fromY: number, toY: number, visible: boolean,
  ): HullPiece => {
    const length = Math.hypot(10, toY - fromY)
    return {
      moduleId: "ACESSO",
      position: [-50, (fromY + toY) / 2, 6],
      scale: visible ? [length, 0.22, 2.2] : [0, 0, 0],
      rotation: [0, 0, Math.atan2(toY - fromY, 10)],
      color: "#7a5a38",
    }
  }
  return [
    ramp(DECK_FLOOR_Y[0], DECK_FLOOR_Y[1], floorsDone[1]),
    ramp(DECK_FLOOR_Y[1], DECK_FLOOR_Y[2], floorsDone[2]),
  ]
}

const DECK_FLOOR_Y = [0.65, 4.85, 9.05] as const

/** Marcos do guia de chegada (beat 8) ao longo do trajeto à porta. */
export function arrivalGuidePieces(active: boolean): HullPiece[] {
  return ARRIVAL_PATH.slice(0, -1).map((point, i) => ({
    moduleId: "GUIA_CHEGADA",
    position: [point[0] + 2.2, point[1] + 0.5, point[2]],
    scale: active ? [0.28, 1, 0.28] : [0, 0, 0],
    rotation: [0, i * 0.4, 0],
    color: "#d8c9a3",
  }))
}

export type SceneInsideRound =
  | "amanhecer" | "meio_dia" | "entardecer" | "vigilia"

export interface InsideFamilyPost {
  id: string
  position: [number, number, number]
  yaw: number
  tool: "cesto" | "auto"
  vigil: boolean
}

const INSIDE_IDS = [
  "esposa", "sem", "cam", "jafe",
  "mulher-sem", "mulher-cam", "mulher-jafe",
] as const

/**
 * Postos da família dentro da arca por ronda (beat 13): corredor
 * central dos três pavimentos, cesto na ronda de alimentar; na
 * vigília, quem está de vigia fica no pavimento superior junto à
 * abertura e os demais descansam no inferior. Posição declarada de
 * apresentação; a ronda/prioridades são do núcleo (year-inside).
 */
export function insideFamilyPosts(
  round: SceneInsideRound,
  vigilId: string | null,
): InsideFamilyPost[] {
  return INSIDE_IDS.map((id, i) => {
    const vigil = round === "vigilia" && id === vigilId
    if (round === "vigilia") {
      return vigil
        ? { id, position: [-40, DECK_FLOOR_Y[2] + 0.2, 0], yaw: Math.PI, tool: "auto" as const, vigil }
        : {
            id,
            position: [-20 + i * 7, DECK_FLOOR_Y[0] + 0.2, i % 2 ? 3 : -3],
            yaw: i % 2 ? Math.PI : 0, tool: "auto" as const, vigil,
          }
    }
    const deck = i % 3
    const x = -45 + Math.floor(i / 3) * 30 + deck * 6
    return {
      id,
      position: [x, DECK_FLOOR_Y[deck] + 0.2, i % 2 ? 2.4 : -2.4],
      yaw: i % 2 ? Math.PI : 0,
      tool: "cesto" as const,
      vigil: false,
    }
  })
}

/**
 * Orçamento das rodadas 10–11: farol, estoque, folha em blocagem,
 * acessos e guia são 1 InstancedMesh cada; navegação por etapa são
 * até 5 meshes individuais (raycast exato exige mesh própria, ver
 * stagedNavigationPieces) e a challon 1 instanciado na viagem. Pico
 * na obra: farol + estoque + folha + 3 barreiras = +6. Peças de
 * evento seguem noCollision; as de navegação colidem de propósito
 * durante a obra e somem (subterrâneas) com o casco fechado, quando
 * a colisão final volta a ser exatamente a do grid original.
 */
export const SCENE_BEATS_BUDGET = {
  objectiveBeacon: 1,
  foodStock: 1,
  doorLeaf: 1,
  deckAccess: 1,
  arrivalGuide: 1,
  stagedNavigation: 5,
  challon: 1,
  peakAdded: 6,
} as const

// ---------------------------------------------------------------------------
// Beats 5 e 14 (rodada 11, últimos blockers do gate):
//
// Beat 5 — navegação/colisão por etapa. O grid do NoePlayer nasce uma
// vez, da arca finalizada, e nunca é reconstruído; as peças de etapa
// são meshes individuais marcadas dynamicCollision, registradas pelo
// SceneCollision mesmo se o modo construção ligar depois que o grid
// nasceu (e descartadas ao desmontar, sem colisão fantasma). Ligam/
// desligam movendo-se para debaixo do chão (y-100, invisíveis): ativa,
// a barreira bloqueia e a rampa é andável (nome Patamar/Pavimento);
// inativa, nenhum raio a alcança. Com o casco fechado TODAS desligam
// e a colisão final é bit a bit a de antes.
//
// Beat 14 — enviar a ave é ação na cena: E junto à challon, dentro do
// pavimento superior, executa o próximo passo do núcleo (abrir a
// abertura -> corvo -> pomba), com a espera de sete dias entre envios
// da pomba (Gn 8:10,12) cobrada aqui e de novo pelo núcleo. Quem
// decide resultado (volta/ramo/não volta) continua sendo o núcleo.
// ---------------------------------------------------------------------------

export interface StagedNavPiece {
  id: string
  kind: "barreira" | "rampa"
  /** Nome da mesh: rampa casa o regex andável do SceneCollision. */
  name: string
  position: [number, number, number]
  scale: [number, number, number]
  rotation: [number, number, number]
  active: boolean
  color: string
}

/** Y das peças desligadas: fora de qualquer raio de jogo/câmera. */
export const STAGED_NAV_OFF_Y = -100

export function stagedNavigationPieces(input: {
  floorsDone: readonly [boolean, boolean, boolean]
  hullComplete: boolean
}): StagedNavPiece[] {
  const { floorsDone, hullComplete } = input
  const rampLength = Math.hypot(10, DECK_FLOOR_Y[1] - DECK_FLOOR_Y[0])
  const rampAngle = Math.atan2(DECK_FLOOR_Y[1] - DECK_FLOOR_Y[0], 10)
  const ramp = (
    id: string, name: string, fromY: number, toY: number, active: boolean,
  ): StagedNavPiece => ({
    id, kind: "rampa", name,
    position: [-50, (fromY + toY) / 2, 6],
    scale: [rampLength, 0.22, 2.2],
    rotation: [0, 0, rampAngle],
    active: active && !hullComplete,
    color: "#7a5a38",
  })
  const barrier = (
    id: string, position: [number, number, number],
    scale: [number, number, number], active: boolean,
  ): StagedNavPiece => ({
    id, kind: "barreira", name: `Barreira_Etapa_${id}`,
    position, scale, rotation: [0, 0, 0],
    active: active && !hullComplete,
    color: "#5d4128",
  })
  return [
    // Porta: interior só abre p/ o jogador com o casco fechado (os
    // recintos também só aparecem então); antes, nada de atravessar
    // o vão de uma arca que ainda não existe.
    barrier("porta", [-55, 6.2, 11], [3.4, 3.4, 0.35], true),
    // Pé de cada acesso: pavimento de cima (e o de baixo) prontos
    // liberam a subida; antes, barreira de tábuas no vão do acesso.
    barrier("acesso-2", [-55.2, DECK_FLOOR_Y[0] + 1.1, 6],
      [0.35, 2.2, 2.4], !(floorsDone[0] && floorsDone[1])),
    barrier("acesso-3", [-55.2, DECK_FLOOR_Y[1] + 1.1, 6],
      [0.35, 2.2, 2.4], !(floorsDone[1] && floorsDone[2])),
    ramp("rampa-2", "Patamar_Acesso_Pavimento_2",
      DECK_FLOOR_Y[0], DECK_FLOOR_Y[1], floorsDone[0] && floorsDone[1]),
    ramp("rampa-3", "Patamar_Acesso_Pavimento_3",
      DECK_FLOOR_Y[1], DECK_FLOOR_Y[2], floorsDone[1] && floorsDone[2]),
  ]
}

/** Marco da abertura/corvo no núcleo (VOYAGE_MILESTONES.windowAndRaven). */
export const CHALLON_DAY = 263
/** Espera mínima entre envios da pomba (Gn 8:10,12). */
export const DOVE_WAIT_DAYS = 7
/**
 * Sítio da challon por dentro: pavimento superior junto ao costado
 * sul, sob o ponto de voo declarado do ambiente (-24, 11,6, 12,4).
 * O texto não fixa o ponto (BASE-BIBLICA §2): leitura de apresentação.
 */
export const CHALLON_SITE = [-24, DECK_FLOOR_Y[2] + 0.2, 8] as const
export const CHALLON_RADIUS = 6

export type SceneBirdAction =
  | "abrir-challon" | "enviar-corvo" | "enviar-pomba"

export interface BirdActionState {
  /** Próximo passo executável na cena, ou null (cedo/espera/fim). */
  action: SceneBirdAction | null
  /** Dia em que o próximo passo libera, quando em espera. */
  waitUntilDay: number | null
  /** Envios da pomba já feitos (0–3). */
  doveSendings: number
}

export function birdActionForState(input: {
  status: string
  voyage: {
    day: number
    exited: boolean
    windowOpen: boolean
    ravenSentDay: number | null
    doveSendDays: readonly number[]
    doveDidNotReturn: boolean
  } | null
}): BirdActionState {
  const v = input.voyage
  const none = (waitUntilDay: number | null = null): BirdActionState => ({
    action: null, waitUntilDay, doveSendings: v?.doveSendDays.length ?? 0,
  })
  if (!v || v.exited || input.status !== "em_andamento") return none()
  if (v.day < CHALLON_DAY) return none(CHALLON_DAY)
  if (!v.windowOpen) {
    return { action: "abrir-challon", waitUntilDay: null, doveSendings: 0 }
  }
  if (v.ravenSentDay === null) {
    return { action: "enviar-corvo", waitUntilDay: null, doveSendings: 0 }
  }
  if (v.doveDidNotReturn || v.doveSendDays.length >= 3) return none()
  const last = v.doveSendDays[v.doveSendDays.length - 1]
  if (last !== undefined && v.day - last < DOVE_WAIT_DAYS) {
    return none(last + DOVE_WAIT_DAYS)
  }
  return {
    action: "enviar-pomba", waitUntilDay: null,
    doveSendings: v.doveSendDays.length,
  }
}

/** E da ave só junto à challon, dentro do pavimento superior. */
export function canActAtChallon(
  position: readonly [number, number, number],
): boolean {
  const dx = position[0] - CHALLON_SITE[0]
  const dz = position[2] - CHALLON_SITE[2]
  return Math.hypot(dx, dz) <= CHALLON_RADIUS
    && Math.abs(position[1] - CHALLON_SITE[1]) <= 2
}

/**
 * Challon visual (beat 14): batente e folha deslizante no costado sul
 * do pavimento superior, sob o ponto de voo do ambiente. Fechada até
 * o jogador abrir (E); aberta, a folha corre p/ o lado. Peça clara no
 * batente quando há ação disponível. 1 InstancedMesh, noCollision.
 */
export function challonPieces(
  windowOpen: boolean,
  actionAvailable: boolean,
): HullPiece[] {
  const frame = actionAvailable ? "#d8c9a3" : "#6e4f30"
  const piece = (
    position: [number, number, number],
    scale: [number, number, number],
    color: string,
  ): HullPiece => ({
    moduleId: "CHALLON", position, scale, rotation: [0, 0, 0], color,
  })
  return [
    piece([-24.85, 11.3, 11.15], [0.3, 1.9, 0.25], frame),
    piece([-23.15, 11.3, 11.15], [0.3, 1.9, 0.25], frame),
    piece([-24, 12.35, 11.15], [2, 0.3, 0.25], frame),
    piece([-24, 10.25, 11.15], [2, 0.3, 0.25], frame),
    // Folha: fechada cobre o vão; aberta desliza 1,5 m p/ leste.
    piece([-24 + (windowOpen ? 1.5 : 0), 11.3, 11.05],
      [1.4, 1.8, 0.18], "#7d5a38"),
    // Poleiro interno sob a abertura.
    piece([-24, 10.05, 10.4], [1.6, 0.16, 0.5], "#5d4128"),
  ]
}

/**
 * Gate por beat para tirar o selo dev do modo construção (X2,
 * cobrança QA/vigia): a prévia composta só vira padrão quando cada
 * beat 1–19 (NARRATIVA §3) estiver jogável NA CENA com prova, não só
 * no núcleo. Status honesto da rodada 6: obra/embarque parciais
 * (casco finalizado continua visível sob os marcadores; alimento,
 * viagem e epílogo têm componentes/núcleo, mas não estão ligados ao
 * estado na cena). Rodada 7: beat 4 provado (casco por seção/etapa).
 * Rodada 8: clima/águas/epílogo/pouso por estado real — beats 11, 12,
 * 16 e 18 provados; 13 e 14 parciais (visual ligado, ação continua
 * no núcleo/UI). Rodada 9: selagem por evento, cobertura removida,
 * altar com fumaça e modo livre sem repetir sacrifício — beats 10,
 * 15, 17 e 19 provados. Rodada 10: beats 1, 2, 6, 7, 8, 9 e 13
 * provados (sociedade/pregação na cena, farol de objetivo, porta em
 * blocagem, estoque visível, chegada guiada, despedida por estado,
 * rondas com família dentro). Rodada 11: beats 5 e 14 provados
 * (navegação/colisão por etapa com peças que ligam/desligam sem
 * reconstruir o grid e somem no casco fechado; enviar corvo/pomba é
 * ação na cena junto à challon, espera de 7 dias cobrada). Gate
 * fecha (ready), mas o selo dev NÃO sai sozinho: tirar a opção dev
 * é decisão de UI/coordenação com prova visual/FPS em GPU real.
 */
export type BeatGateStatus = "provado" | "parcial" | "pendente"

export interface BeatGate {
  beat: number
  criterion: string
  status: BeatGateStatus
}

export const CONSTRUCTION_BEAT_GATES: readonly BeatGate[] = [
  { beat: 1, criterion: "Sociedade/vizinhos na aldeia com tom do núcleo; pregação jogável na cena (E junto à aldeia, escuta visível, sem conversão)", status: "provado" },
  { beat: 2, criterion: "Objetivo legível: texto no HUD (UI) e farol na cena no sítio do objetivo vigente do contrato", status: "provado" },
  { beat: 3, criterion: "Obra anda com ordens/tick e marcadores por módulo", status: "provado" },
  { beat: 4, criterion: "Casco cresce visualmente por seção/etapa (blocagem instanciada, exterior final oculto até fechar)", status: "provado" },
  { beat: 5, criterion: "Pavimentos crescem, acessos aparecem por pavimento pronto e a navegação segue a etapa: barreira na porta até o casco fechar, barreiras/rampas andáveis por pavimento; casco fechado desliga tudo e a colisão final é a original", status: "provado" },
  { beat: 6, criterion: "Porta em blocagem cresce com o módulo PORTA; pronta, folha do GLB sincronizada núcleo↔cena (E e chegada)", status: "provado" },
  { beat: 7, criterion: "Estoque de alimento jogável no núcleo (gatherFood/troca) e visível na cena por dias de provisão antes do embarque", status: "provado" },
  { beat: 8, criterion: "Animais chegam guiados pela fila/marcos do trajeto e aparecem no recinto ao embarcar; não embarcados ocultos", status: "provado" },
  { beat: 9, criterion: "Despedida dos vizinhos ligada ao estado na cena: cue de despedida com tom do núcleo quando todos embarcam, antes da selagem", status: "provado" },
  { beat: 10, criterion: "Selagem por evento do núcleo: porta fecha, banda de betume no batente, família/vizinhos/canteiro somem de fora (todos dentro), sem botão de selar na cena", status: "provado" },
  { beat: 11, criterion: "Chuva/águas da viagem ligadas ao estado (rain/flood por dia do núcleo)", status: "provado" },
  { beat: 12, criterion: "Repouso/baixa das águas ligados ao estado (flood recuando, interior repouso/baixa)", status: "provado" },
  { beat: 13, criterion: "Espera/cumes e rondas visíveis na cena: família dentro nos postos da ronda vigente (cesto/vigília), fase do interior ligada; prioridades são UI/núcleo", status: "provado" },
  { beat: 14, criterion: "Corvo/pomba: E junto à challon dentro do pavimento superior abre a abertura e envia corvo e pomba pelo núcleo, espera de 7 dias entre envios cobrada; voo com progresso no dia do envio ligado ao estado", status: "provado" },
  { beat: 15, criterion: "Cobertura removida visual a partir do marco 314: painéis saem e empilham ao lado, casco sem teto e luz plena ligados ao estado", status: "provado" },
  { beat: 16, criterion: "Saída para o cenário do pouso ligada ao estado (pouso entra, vale antigo some)", status: "provado" },
  { beat: 17, criterion: "Altar no pouso ligado ao estado: fase altar visível e fumaça do holocausto só com oferta registrada, sem repetir após a aliança", status: "provado" },
  { beat: 18, criterion: "Aliança/arco como evento, sem recompensa farmável (arco só com covenant do núcleo)", status: "provado" },
  { beat: 19, criterion: "Modo livre pós-arco ligado ao estado: fase modo-livre, arco presente, altar mantido sem fumaça/sacrifício repetido", status: "provado" },
]

/**
 * Entrada do jogador a partir das configurações/desktop (bloqueador
 * Deck, rodada 9): traduz a view do preload
 * ({ settings: { camera }, effective: { Gameplay: {...} } }) e a
 * sensibilidade única da UI (localStorage) p/ as props do NoePlayer.
 * Desktop manda quando existe (sensibilidade por dispositivo,
 * inverter Y, zona morta, bindings efetivos do remapeamento); sem
 * ponte, a sensibilidade da UI vale p/ mouse e gamepad. Sem nada,
 * undefined = padrão neutro do player-input. Nunca inventa binding:
 * ação ausente na view fica fora (padrão do contrato no NoePlayer).
 */
export interface PlayerInputProps {
  cameraSettings?: Partial<PlayerCameraSettings>
  inputBindings?: Partial<PlayerInputBindings>
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null

export function playerInputFromDesktopView(
  raw: unknown,
  uiSensitivity?: number | null,
): PlayerInputProps {
  const fallback = typeof uiSensitivity === "number"
    && Number.isFinite(uiSensitivity)
    ? Math.min(2, Math.max(0.2, uiSensitivity))
    : null
  if (!isRecord(raw)) {
    return fallback === null ? {} : {
      cameraSettings: {
        mouseSensitivity: fallback, gamepadSensitivity: fallback,
      },
    }
  }
  const settings = isRecord(raw.settings) ? raw.settings : {}
  const cam = isRecord(settings.camera) ? settings.camera : {}
  const num = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : undefined
  const cameraSettings: Partial<PlayerCameraSettings> = {
    mouseSensitivity: num(cam.mouseSensitivity) ?? fallback ?? undefined,
    gamepadSensitivity: num(cam.gamepadSensitivity) ?? fallback ?? undefined,
    invertMouseY: cam.invertMouseY === true,
    invertGamepadY: cam.invertGamepadY === true,
    deadzone: num(cam.deadzone),
  }
  const effective = isRecord(raw.effective) ? raw.effective : {}
  const gameplay = isRecord(effective.Gameplay) ? effective.Gameplay : {}
  const binding = (action: string) =>
    isRecord(gameplay[action]) ? gameplay[action] : null
  const keyboard = (action: string) => {
    const b = binding(action)
    return b && (typeof b.keyboard === "string" || b.keyboard === null)
      ? b.keyboard as string | null : undefined
  }
  const button = (action: string) => {
    const b = binding(action)
    return b && (typeof b.gamepadButton === "number" || b.gamepadButton === null)
      ? b.gamepadButton as number | null : undefined
  }
  const inputBindings: Partial<PlayerInputBindings> = {
    interactKeyboard: keyboard("Interact"),
    runKeyboard: keyboard("Run"),
    centerCameraKeyboard: keyboard("CenterCamera"),
    interactGamepadButton: button("Interact"),
    runGamepadButton: button("Run"),
    centerCameraGamepadButton: button("CenterCamera"),
  }
  for (const key of Object.keys(inputBindings) as (keyof PlayerInputBindings)[]) {
    if (inputBindings[key] === undefined) delete inputBindings[key]
  }
  return { cameraSettings, inputBindings }
}

/** Sensibilidade única persistida pela UI (src/ui/gameState.ts). */
export function uiSensitivityFromStorage(
  storage: Pick<Storage, "getItem"> | null | undefined,
): number | null {
  try {
    const text = storage?.getItem("arca-de-noe:settings")
    if (!text) return null
    const parsed: unknown = JSON.parse(text)
    return isRecord(parsed) && typeof parsed.sensitivity === "number"
      && Number.isFinite(parsed.sensitivity)
      ? parsed.sensitivity : null
  } catch {
    return null
  }
}

/** Selo dev só sai com os 19 beats provados na cena. */
export function constructionDevSealGate(): {
  ready: boolean
  blockers: BeatGate[]
} {
  const blockers = CONSTRUCTION_BEAT_GATES.filter(
    (gate) => gate.status !== "provado",
  )
  return { ready: blockers.length === 0, blockers }
}
