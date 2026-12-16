import { num, floor, max0, min, finite, setOf, mapOf, assign, result, isTrue, isSet, len, has, fromEntries, filter, map, find, every, join, push, some, sort, or0 } from "./rows"
import {
  defaultCatalog,
  zeroResources,
  type AnimalClass,
  type GameCatalog,
  type ModuleDef,
  type Recipe,
  type ResourceId,
  type Vec3,
} from "./catalog"
import {
  embarkGroup,
  tick,
  type ActionResult,
  type GameContext,
  type GameEvent,
} from "./actions"
import {
  embarkBlockers,
  missingMaterials,
  moduleState,
  PLAYING,
  BLOCKED,
  DELIVERING,
  WORKING,
  type GameState,
  type ModuleState,
} from "./state"

// Contrato cena × gameplay (rodada 6, aditivo ao contrato v1 de
// integration.ts): a cena desenha a obra crescendo e a chegada dos
// animais lendo SÓ estes snapshots e despachando ações do núcleo.
// Nada aqui conhece Three.js, relógio real ou aleatoriedade: posição é
// dado do manifesto, ordem é determinística e o tick da cena é uma
// conversão parametrizada (delta real × velocidade) sobre `tick`.

export const SCENE_CONTRACT_VERSION = 1

// ---------------------------------------------------------------------------
// Posição do módulo (derivada do manifesto, precisão declarada)
// ---------------------------------------------------------------------------

/**
 * Quanto a âncora do manifesto realmente posiciona o módulo:
 * - "recinto": âncora real (x/y/z) do recinto no Blender;
 * - "secao_longitudinal": só o x é posição (seção de ~5 m do casco);
 *   y/z zerados na fonte — a cena resolve o resto pelo nó do GLB/kind;
 * - "sem_ancora": acessos e depósitos, âncora [0,0,0] na fonte; a cena
 *   posiciona pelo kind/ID (porta, rampas, entrada, depósitos).
 */
/** Precisão/estado visual/espera (enxugar JS): literal uma vez só. */
export const ENCLOSURE = "recinto" as const
export const NO_ANCHOR = "sem_ancora" as const
export type AnchorPrecision = typeof ENCLOSURE | "secao_longitudinal" | typeof NO_ANCHOR

export type ArkSide = "BB" | "BE"

export interface ModulePlacement {
  /** Âncora crua do manifesto (Blender, Z para cima, metros) ou null. */
  anchorBlender: Vec3 | null
  /**
   * Âncora convertida para o espaço da cena (Y para cima):
   * (x, z, -y) do Blender. Só é posição final quando
   * `precision === "recinto"`; nos demais casos é referência de seção.
   */
  sceneAnchor: Vec3 | null
  precision: AnchorPrecision
  /** Índice da seção longitudinal (BERCO_07 -> 7), quando o ID o traz. */
  sectionIndex: number | null
  /** Lado do casco pelo ID (BB/BE), quando declarado. */
  side: ArkSide | null
  /** Pavimento 1..3 quando o kind/ID o declara; null no casco geral. */
  deck: number | null
}

const DECK_BY_KIND: Record<string, number> = {
  floor_lower: 1,
  floor_middle: 2,
  floor_upper: 3,
}

export function modulePlacement(def: ModuleDef): ModulePlacement {
  const anchor = def.anchor ?? null
  const sectionMatch = /_(\d+)$/.exec(def.id)
  // [0,0,0] na seção central (índice 13) é posição legítima; sem âncora
  // de verdade são os acessos/depósitos, sem seção no ID.
  const isZero = isSet(anchor) && every(anchor, (v) => v === 0)
  const precision: AnchorPrecision =
    !isSet(anchor) || (isZero && !isSet(sectionMatch))
      ? NO_ANCHOR
      : def.kind === "enclosure"
        ? ENCLOSURE
        : "secao_longitudinal"
  const side: ArkSide | null = /(?:^|[-_])BB(?:[-_]|$)/.test(def.id)
    ? "BB"
    : /(?:^|[-_])BE(?:[-_]|$)/.test(def.id)
      ? "BE"
      : null
  const deck =
    DECK_BY_KIND[def.kind] ??
    (def.id.startsWith("RECINTO_INF")
      ? 1
      : def.id.startsWith("RECINTO_MED")
        ? 2
        : def.id.startsWith("RECINTO_SUP")
          ? 3
          : null)

  return {
    anchorBlender: anchor,
    sceneAnchor:
      !isSet(anchor) || precision === NO_ANCHOR
        ? null
        : [anchor[0], anchor[2], anchor[1] === 0 ? 0 : -anchor[1]],
    precision,
    sectionIndex: sectionMatch ? num(sectionMatch[1]) : null,
    side,
    deck,
  }
}

// ---------------------------------------------------------------------------
// Estado visual por módulo (a obra crescendo)
// ---------------------------------------------------------------------------

/**
 * Como a cena deve desenhar o módulo agora:
 * - "oculto": bloqueado, nada desenhado (no máximo marcador de objetivo);
 * - "fantasma": disponível sem material, contorno/fantasma da peça;
 * - "recebendo_material": pilha de material crescendo junto à peça;
 * - "pronto_para_trabalhar": receita completa entregue, peça ainda não erguida;
 * - "erguendo": trabalho em curso, revelar `revealFraction` da geometria;
 * - "solido": concluído, geometria final (e colisão, se a cena a ligar).
 */
export const SOLID = "solido" as const
export const HIDDEN = "oculto" as const
export const GHOST = "fantasma" as const
export const RECEIVING = "recebendo_material" as const
export const READY_TO_WORK = "pronto_para_trabalhar" as const
export const RAISING = "erguendo" as const
export type ModuleVisualState =
  | typeof HIDDEN
  | typeof GHOST
  | typeof RECEIVING
  | typeof READY_TO_WORK
  | typeof RAISING
  | typeof SOLID

export interface ModuleVisual {
  moduleId: string
  stage: number
  kind: string
  /** Grupo dono do recinto, quando o módulo é recinto. */
  animalKey: string | null
  placement: ModulePlacement
  /** Estado de regra do núcleo (bloqueado/disponivel/em_construcao/concluido). */
  state: ModuleState
  visual: ModuleVisualState
  /** Receita total do módulo (madeira de gofer/betume). */
  recipe: Recipe
  delivered: Record<ResourceId, number>
  missing: Record<ResourceId, number>
  /** 0..1 do material entregue (1 quando concluído). */
  materialFraction: number
  /** 0..1 do trabalho aplicado (1 quando concluído). */
  workFraction: number
  /**
   * 0..1 para revelar a geometria: 0 até o trabalho começar, sobe linear
   * com o trabalho e fecha em 1 no módulo concluído. Linear de propósito:
   * easing é escolha da cena, não do núcleo.
   */
  revealFraction: number
  /** Dependências ainda não concluídas (para marcador/objetivo). */
  pendingRequires: string[]
  /** Ajudantes trabalhando/entregando neste módulo agora. */
  helperIds: string[]
  canDeliver: boolean
  canWork: boolean
}

function clamp01(value: number): number {
  return min(1, max0( value))
}

export function moduleVisual(
  state: GameState,
  catalog: GameCatalog,
  moduleId: string,
): ModuleVisual {
  const def = find(catalog.modules, (m) => m.id === moduleId)
  if (!def) throw new Error(`Módulo desconhecido: ${moduleId}`)
  const progress = state.modules[moduleId] ?? {
    delivered: {},
    workedSeconds: 0,
    done: false,
  }
  const ruleState = moduleState(state, catalog, moduleId)
  const missing = missingMaterials(state, def)
  const delivered: Record<ResourceId, number> = {
    madeira: progress.done
      ? or0(def.recipe.madeira)
      : or0(progress.delivered.madeira),
    betume: progress.done
      ? or0(def.recipe.betume)
      : or0(progress.delivered.betume),
  }
  const recipeTotal = or0(def.recipe.madeira) + or0(def.recipe.betume)
  const materialFraction = progress.done
    ? 1
    : recipeTotal === 0
      ? 1
      : clamp01((delivered.madeira + delivered.betume) / recipeTotal)
  const workFraction = progress.done
    ? 1
    : def.workSeconds > 0
      ? clamp01(progress.workedSeconds / def.workSeconds)
      : 0

  const visual: ModuleVisualState = progress.done
    ? SOLID
    : ruleState === BLOCKED
      ? HIDDEN
      : workFraction > 0
        ? RAISING
        : materialFraction >= 1
          ? READY_TO_WORK
          : materialFraction > 0
            ? RECEIVING
            : GHOST

  return {
    moduleId: def.id,
    stage: def.stage,
    kind: def.kind,
    animalKey: def.animalKey ?? null,
    placement: modulePlacement(def),
    state: ruleState,
    visual,
    recipe: { ...def.recipe },
    delivered,
    missing: progress.done ? zeroResources() : missing,
    materialFraction,
    workFraction,
    revealFraction: workFraction,
    pendingRequires: filter(def.requires, (req) => !state.modules[req]?.done),
    helperIds: state.helpers
      .filter(
        (h) =>
          h.targetModuleId === def.id &&
          (h.phase === WORKING || h.phase === DELIVERING),
      )
      .map((h) => h.id),
    canDeliver:
      !progress.done &&
      ruleState !== BLOCKED &&
      (missing.madeira > 0 || missing.betume > 0),
    canWork:
      !progress.done &&
      ruleState !== BLOCKED &&
      missing.madeira === 0 &&
      missing.betume === 0,
  }
}

export interface ConstructionSnapshot {
  version: typeof SCENE_CONTRACT_VERSION
  /** Os 379 módulos, na ordem do catálogo (etapa/kind do manifesto). */
  modules: ModuleVisual[]
  counts: Record<ModuleVisualState, number>
  /** Fração concluída por etapa 1..6. */
  stageFractions: Record<number, number>
  /** Módulos que a cena pode oferecer como interação agora. */
  interactableModuleIds: string[]
}

export function constructionSnapshot(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
): ConstructionSnapshot {
  const modules = map(catalog.modules, (def) =>
    moduleVisual(state, catalog, def.id),
  )
  const counts = fromEntries(
    map([HIDDEN, GHOST, RECEIVING, READY_TO_WORK, RAISING, SOLID], (v) => [v, 0]),
  ) as Record<ModuleVisualState, number>
  for (const m of modules) counts[m.visual] += 1

  const stageFractions: Record<number, number> = {}
  for (const stage of sort([...setOf(map(catalog.modules, (m) => m.stage))], 
    (a, b) => a - b,
  )) {
    const inStage = filter(modules, (m) => m.stage === stage)
    stageFractions[stage] =
      !len(inStage)
        ? 1
        : len(filter(inStage, (m) => m.visual === SOLID)) / len(inStage)
  }

  return {
    version: SCENE_CONTRACT_VERSION,
    modules,
    counts,
    stageFractions,
    interactableModuleIds: modules
      .filter((m) => m.canDeliver || m.canWork)
      .map((m) => m.moduleId),
  }
}

/**
 * IDs cujo visual mudou entre dois snapshots (a cena atualiza só estes
 * nós em vez de reconstruir os 379 por frame). Compara estado visual,
 * frações, material e ajudantes; posição/etapa são estáticos do catálogo.
 */
export function diffModuleVisuals(
  previous: ConstructionSnapshot,
  next: ConstructionSnapshot,
): string[] {
  const before = mapOf(map(previous.modules, (m) => [m.moduleId, m]))
  const changed: string[] = []
  for (const m of next.modules) {
    const old = before.get(m.moduleId)
    if (
      !old ||
      old.visual !== m.visual ||
      old.materialFraction !== m.materialFraction ||
      old.workFraction !== m.workFraction ||
      join(old.helperIds, ",") !== join(m.helperIds, ",")
    ) {
      push(changed, m.moduleId)
    }
  }
  return changed
}

// ---------------------------------------------------------------------------
// Chegada ordenada dos animais (recinto pronto -> grupo vem, Gn 6:20/7:9)
// ---------------------------------------------------------------------------

/**
 * - "embarcado": já está no recinto;
 * - "pronto_para_chegar": recinto, rampas e porta aberta — é a vez dele;
 * - "aguardando_porta": recinto pronto, falta construir/abrir a porta;
 * - "aguardando_rampa": recinto pronto, falta rampa interna do pavimento;
 * - "aguardando_recinto": o recinto (ou os do pavimento) não fechou.
 * Sem minigame de caça/captura: o desafio é preparar o lugar; a chegada
 * é ordenada e determinística (pavimento, depois ordem do catálogo).
 */
export const EMBARKED = "embarcado" as const
export const READY_TO_ARRIVE = "pronto_para_chegar" as const
export const WAITING_DOOR = "aguardando_porta" as const
export const WAITING_RAMP = "aguardando_rampa" as const
export const WAITING_ENCLOSURE = "aguardando_recinto" as const
export type AnimalArrivalStatus =
  | typeof EMBARKED
  | typeof READY_TO_ARRIVE
  | typeof WAITING_DOOR
  | typeof WAITING_RAMP
  | typeof WAITING_ENCLOSURE

export interface AnimalArrival {
  groupId: string
  name: string
  animalClass: AnimalClass
  deck: number
  quantity: number
  enclosureModuleId: string | null
  status: AnimalArrivalStatus
  /** Posição 1..N na fila de chegada dos não embarcados; null se embarcado. */
  queuePosition: number | null
  /** Posição 1..N entre os prontos agora; null se não está pronto. */
  readyPosition: number | null
  /** Bloqueios legíveis do núcleo (embarkBlockers), vazios quando pronto. */
  blockers: string[]
  /** Tempo de jogo da condução do grupo (quantidade × config). */
  estimatedSeconds: number
  /** Soma das estimativas dos prontos até este, inclusive; null se não pronto. */
  cumulativeReadySeconds: number | null
}

function arrivalStatus(
  state: GameState,
  catalog: GameCatalog,
  groupId: string,
): { status: AnimalArrivalStatus; blockers: string[] } {
  if (has(state.embarkedGroups, groupId)) {
    return { status: EMBARKED, blockers: [] }
  }
  const blockers = embarkBlockers(state, catalog, groupId)
  if (!len(blockers)) return { status: READY_TO_ARRIVE, blockers }
  const group = find(catalog.animalGroups, (g) => g.id === groupId)!
  const enclosureReady = group.enclosureModuleId
    ? isTrue(state.modules[group.enclosureModuleId]?.done)
    : !some(blockers, (b) => has(b, "recintos do pavimento"))
  if (!enclosureReady) return { status: WAITING_ENCLOSURE, blockers }
  if (some(blockers, (b) => has(b, "rampa"))) {
    return { status: WAITING_RAMP, blockers }
  }
  return { status: WAITING_DOOR, blockers }
}

/**
 * Fila completa dos 162 grupos na ordem de chegada: pavimento 1 -> 2 -> 3
 * (grandes embaixo, aves no meio, pequenos em cima, como o planejador) e,
 * dentro do pavimento, a ordem do catálogo de dimensões. Determinística:
 * mesmo estado, mesma fila, em qualquer máquina.
 */
export function animalArrivalQueue(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
  embarkSecondsPerIndividual = 30,
): AnimalArrival[] {
  const ordered = catalog.animalGroups
    .map((group, index) => ({ group, index }))
    .sort((a, b) => a.group.deck - b.group.deck || a.index - b.index)

  let queuePosition = 0
  let readyPosition = 0
  let cumulative = 0
  return map(ordered, ({ group }) => {
    const { status, blockers } = arrivalStatus(state, catalog, group.id)
    const estimatedSeconds = group.quantity * embarkSecondsPerIndividual
    const embarked = status === EMBARKED
    const ready = status === READY_TO_ARRIVE
    if (!embarked) queuePosition += 1
    if (ready) {
      readyPosition += 1
      cumulative += estimatedSeconds
    }
    return {
      groupId: group.id,
      name: group.name,
      animalClass: group.animalClass,
      deck: group.deck,
      quantity: group.quantity,
      enclosureModuleId: group.enclosureModuleId ?? null,
      status,
      queuePosition: embarked ? null : queuePosition,
      readyPosition: ready ? readyPosition : null,
      blockers,
      estimatedSeconds,
      cumulativeReadySeconds: ready ? cumulative : null,
    }
  })
}

/** Próximo grupo cuja vez chegou (recinto pronto e caminho livre). */
export function nextAnimalArrival(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
  embarkSecondsPerIndividual = 30,
): AnimalArrival | null {
  return (
    find(animalArrivalQueue(state, catalog, embarkSecondsPerIndividual), 
      (a) => a.status === READY_TO_ARRIVE,
    ) ?? null
  )
}

export interface EmbarkNextResult extends ActionResult {
  /** Grupo embarcado nesta chamada; null quando ninguém estava pronto. */
  groupId: string | null
}

/**
 * Embarca o próximo grupo pronto da fila (a cena chama ao fim da
 * animação de chegada). Sem grupo pronto, devolve o estado intacto e
 * nenhum evento — não é erro, é só esperar a obra.
 */
export function embarkNextAnimal(
  state: GameState,
  ctx: GameContext,
): EmbarkNextResult {
  const next = nextAnimalArrival(
    state,
    ctx.catalog,
    ctx.config.embarkSecondsPerIndividual,
  )
  if (!next) return assign(result(state, []), { groupId: null })
  const step = embarkGroup(state, next.groupId, ctx)
  return assign(step, { groupId: next.groupId })
}

/**
 * Embarca em sequência até `maxGroups` grupos prontos (padrão: todos os
 * prontos). Cada embarque cobra seu tempo de jogo e pode liberar o
 * próximo da fila; para no primeiro que não estiver pronto. A cena que
 * anima grupo a grupo deve preferir `embarkNextAnimal`.
 */
export function embarkReadyAnimals(
  state: GameState,
  ctx: GameContext,
  maxGroups = Infinity,
): ActionResult & { groupIds: string[] } {
  let current = state
  const events: GameEvent[] = []
  const groupIds: string[] = []
  while (len(groupIds) < maxGroups) {
    const step = embarkNextAnimal(current, ctx)
    if (!isSet(step.groupId)) break
    current = step.state
    push(events, ...step.events)
    push(groupIds, step.groupId)
  }
  return assign(result(current, events), { groupIds })
}

// ---------------------------------------------------------------------------
// Tick parametrizado para a cena
// ---------------------------------------------------------------------------

export interface SceneTickOptions {
  /**
   * Segundos de jogo por segundo real (1 = tempo real da obra; a cena
   * escolhe, ex.: 60 para 1 min de jogo por segundo de tela). Padrão 60.
   */
  speed?: number
  /** Pausado: nenhum tempo passa, estado devolvido intacto. */
  paused?: boolean
  /**
   * Teto do delta real aceito por frame (aba em segundo plano, hitch):
   * o excedente é descartado e reportado, não vira salto de relógio.
   * Padrão 0,25 s.
   */
  maxFrameDeltaSeconds?: number
  /**
   * Teto de segundos de jogo aplicados por chamada (protege os ajudantes
   * e o frame); o excedente é descartado e reportado. Padrão 30 s de
   * jogo, a fatia interna dos ajudantes.
   */
  maxGameSecondsPerTick?: number
  /**
   * Passo fixo de jogo: só múltiplos inteiros são aplicados e o resto
   * volta em `remainderGameSeconds` para a cena carregar ao frame
   * seguinte (via `carryGameSeconds`), o que torna a simulação
   * independente da taxa de frames. 0 = sem quantização. Padrão 0.
   */
  fixedStepGameSeconds?: number
  /** Resto do frame anterior (remainderGameSeconds), em segundos de jogo. */
  carryGameSeconds?: number
  ctx: GameContext
}

export interface SceneTickResult extends ActionResult {
  /** Segundos de jogo que o delta × velocidade pediria (antes dos tetos). */
  requestedGameSeconds: number
  /** Segundos de jogo efetivamente aplicados ao núcleo. */
  appliedGameSeconds: number
  /** Segundos de jogo descartados pelos tetos (hitch/aba oculta). */
  discardedGameSeconds: number
  /** Resto quantizado para carregar ao próximo frame. */
  remainderGameSeconds: number
  paused: boolean
}

export const SCENE_TICK_DEFAULTS = {
  speed: 60,
  maxFrameDeltaSeconds: 0.25,
  maxGameSecondsPerTick: 30,
  fixedStepGameSeconds: 0,
} as const

function ensureFiniteNonNegative(value: number, label: string): void {
  if (!finite(value) || value < 0) {
    throw new Error(`${label} deve ser finito e >= 0: ${value}`)
  }
}

/**
 * O relógio da cena: converte o delta do frame em tempo de jogo e chama
 * `tick` uma única vez. Determinístico para os mesmos parâmetros; com
 * passo fixo + carry, 120 frames de 1/120 s e 60 de 1/60 s aplicam o
 * mesmo total de jogo. Jogo encerrado ou pausado não avança nem gera
 * evento. Não toca no save: nenhum campo novo no estado.
 */
export function sceneTick(
  state: GameState,
  frameDeltaSeconds: number,
  options: SceneTickOptions,
): SceneTickResult {
  const speed = options.speed ?? SCENE_TICK_DEFAULTS.speed
  const maxFrame =
    options.maxFrameDeltaSeconds ?? SCENE_TICK_DEFAULTS.maxFrameDeltaSeconds
  const maxGame =
    options.maxGameSecondsPerTick ?? SCENE_TICK_DEFAULTS.maxGameSecondsPerTick
  const fixedStep =
    options.fixedStepGameSeconds ?? SCENE_TICK_DEFAULTS.fixedStepGameSeconds
  const carry = or0(options.carryGameSeconds)
  ensureFiniteNonNegative(frameDeltaSeconds, "Delta do frame")
  ensureFiniteNonNegative(carry, "Carry de tempo de jogo")
  if (!finite(speed) || speed <= 0) {
    throw new Error(`Velocidade deve ser finita e > 0: ${speed}`)
  }
  ensureFiniteNonNegative(maxFrame, "Teto de delta do frame")
  ensureFiniteNonNegative(maxGame, "Teto de segundos de jogo por tick")
  ensureFiniteNonNegative(fixedStep, "Passo fixo de jogo")

  const requested = carry + frameDeltaSeconds * speed
  // Retorno do tick (enxugar JS): mesmos campos, uma vez só.
  const out = (
    state: GameState,
    events: GameEvent[],
    appliedGameSeconds: number,
    discardedGameSeconds: number,
    remainderGameSeconds: number,
    paused: boolean,
  ): SceneTickResult => ({
    state,
    events,
    requestedGameSeconds: requested,
    appliedGameSeconds,
    discardedGameSeconds,
    remainderGameSeconds,
    paused,
  })
  if (options.paused || state.status !== PLAYING)
    // Pausa não consome nem descarta: o carry volta como veio e o
    // delta do frame pausado simplesmente não entra no relógio.
    return out(state, [], 0, 0, carry, isTrue(options.paused))

  const acceptedDelta = min(frameDeltaSeconds, maxFrame)
  const total = carry + acceptedDelta * speed
  const capped = min(total, maxGame)
  const applied =
    fixedStep > 0 ? floor(capped / fixedStep) * fixedStep : capped
  const discarded = requested - total + (total - capped)
  const remainder = capped - applied

  if (applied <= 0) return out(state, [], 0, discarded, remainder, false)
  const step = tick(state, applied, options.ctx)
  return out(step.state, step.events, applied, discarded, remainder, false)
}
