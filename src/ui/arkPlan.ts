// Planta da arca por pavimento (rodada 15, frente 6): leitura pura do
// contrato de cena do núcleo (constructionSnapshot + animalArrivalQueue,
// frente 4). Cada recinto vira uma célula na planta do seu pavimento na
// posição da âncora real do manifesto — e SÓ quando o contrato declara
// precisão "recinto". Precisão menor (seção longitudinal/sem âncora) não
// ganha posição inventada: o item sai da planta e entra na lista
// "sem posição na planta", com a precisão declarada. Grupo sem módulo-
// recinto dedicado no manifesto (34 dos 162) também não ganha célula:
// aparece listado por pavimento, com o status de embarque do contrato.
// A célula é marcador de posição, não o tamanho do recinto: o contrato
// expõe âncora (ponto), não dimensões do recinto.
import {
  animalArrivalQueue,
  constructionSnapshot,
  defaultCatalog,
  EMBARKED,
  READY_TO_ARRIVE,
  SOLID,
  ENCLOSURE,
  type AnchorPrecision,
  type AnimalArrivalStatus,
  type ArkSide,
  type GameCatalog,
  type GameState,
  type ModuleVisualState,
} from "../game"
import { bucket, clamp, sumOf } from "./record"
import { min, max, abs, mapOf, isSet, map, push, sort, or0 } from "../game/rows"

/**
 * Estado legível da célula, combinando obra do recinto e embarque do
 * grupo dono. Precedência: saiu (depois da saída, Gn 8:15-19) > a
 * bordo > pronto para vir > recinto ainda não concluído > aguardando
 * rampa/porta (recinto pronto, caminho não).
 */
export type ArkPlanCellStatus =
  | "a_bordo"
  | "pronto_para_vir"
  | "recinto_em_obra"
  | "aguardando_caminho"
  | "saiu"

export interface ArkPlanCell {
  moduleId: string
  groupId: string | null
  /** Nome do grupo dono do recinto; null se o módulo não tem grupo. */
  name: string | null
  deck: number
  side: ArkSide | null
  precision: AnchorPrecision
  /**
   * Posição normalizada na planta: `along` 0..1 ao longo do casco
   * (extremos derivados das âncoras do manifesto) e `across` -1..1
   * entre os bordos (normalizado pela maior distância lateral de
   * recinto). Ambos null quando a precisão não é "recinto" — a célula
   * não é plotada.
   */
  along: number | null
  across: number | null
  /** Estado visual do módulo-recinto no contrato. */
  visual: ModuleVisualState
  /** Status de embarque do grupo dono ("saiu" após a saída); null sem grupo. */
  embark: AnimalArrivalStatus | "saiu" | null
  status: ArkPlanCellStatus
  /** Unidades de planejamento do grupo dono; null sem grupo. */
  quantity: number | null
}

/** Grupo sem módulo-recinto dedicado: listado por pavimento, sem célula. */
export interface ArkPlanUnplacedGroup {
  groupId: string
  name: string
  deck: number
  quantity: number
  embark: AnimalArrivalStatus | "saiu"
}

/** Módulo de acesso/depósito sem âncora: listado, nunca plotado. */
export interface ArkPlanUnanchored {
  moduleId: string
  kind: string
  precision: AnchorPrecision
  visual: ModuleVisualState
}

export interface ArkPlanDeck {
  deck: number
  /** Células com posição real na planta deste pavimento. */
  cells: ArkPlanCell[]
  /** Recintos do pavimento sem precisão para plotar (lista, não planta). */
  unpositioned: ArkPlanCell[]
  /** Grupos do pavimento sem recinto dedicado no manifesto. */
  unplacedGroups: ArkPlanUnplacedGroup[]
  groupsTotal: number
  groupsAboard: number
  groupsReady: number
  unitsTotal: number
  unitsAboard: number
}

export interface ArkPlan {
  decks: ArkPlanDeck[]
  /** Acessos/depósitos sem âncora no contrato (porta, rampas, depósitos). */
  unanchored: ArkPlanUnanchored[]
  groupsTotal: number
  groupsAboard: number
  groupsReady: number
  unitsTotal: number
  unitsAboard: number
  enclosuresTotal: number
  enclosuresPlotted: number
}

function cellStatus(
  visual: ModuleVisualState,
  embark: AnimalArrivalStatus | "saiu" | null,
): ArkPlanCellStatus {
  if (embark === "saiu") return "saiu"
  if (embark === EMBARKED) return "a_bordo"
  if (embark === READY_TO_ARRIVE) return "pronto_para_vir"
  if (visual !== SOLID) return "recinto_em_obra"
  return "aguardando_caminho"
}

/**
 * Planta completa a partir do estado do núcleo. Disponível em qualquer
 * fase: antes do embarque mostra o que falta erguer; na viagem, onde
 * cada grupo está. Nenhum total digitado — tudo deriva do contrato.
 */
export function summarizeArkPlan(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
  // Fora do modo construção a cena exibida é a arca finalizada, com
  // todos os grupos nos recintos: a planta segue a cena (mesma régua
  // do objetivo/ambiente), não o momento da história salvo no slot.
  finished = false,
): ArkPlan {
  const snap = constructionSnapshot(state, catalog)
  const queue = animalArrivalQueue(state, catalog)
  // Depois da saída (Gn 8:15-19) ninguém está a bordo: a planta é a
  // memória de onde cada grupo esteve, não embarque vigente — como o
  // HUD de embarque, que some ao selar.
  const exited = !!state.voyage?.exited
  const embarkOf = (status: AnimalArrivalStatus | undefined) =>
    finished ? EMBARKED
    : exited && status === EMBARKED ? "saiu" as const : status ?? null
  const arrivalByGroup = mapOf(map(queue, entry => [entry.groupId, entry]))
  const { modules } = snap

  // Extremos longitudinais derivados das âncoras do manifesto (casco),
  // para normalizar a planta sem digitar medida da arca aqui.
  let minAlong = Infinity
  let maxAlong = -Infinity
  let maxAcross = 0
  for (const { kind, placement } of modules) {
    const anchor = placement.sceneAnchor
    if (!anchor) continue
    minAlong = min(minAlong, anchor[0])
    maxAlong = max(maxAlong, anchor[0])
    if (kind === "enclosure" && placement.precision === ENCLOSURE) {
      maxAcross = max(maxAcross, abs(anchor[2]))
    }
  }
  const spanAlong = maxAlong - minAlong

  const decks = mapOf<number, ArkPlanDeck>()
  const deckOf = (deck: number): ArkPlanDeck =>
    bucket(decks, deck, () => ({
      deck,
      cells: [],
      unpositioned: [],
      unplacedGroups: [],
      groupsTotal: 0,
      groupsAboard: 0,
      groupsReady: 0,
      unitsTotal: 0,
      unitsAboard: 0,
    }))

  let enclosuresTotal = 0
  let enclosuresPlotted = 0
  const unanchored: ArkPlanUnanchored[] = []

  for (const m of modules) {
    // Campos quentes uma vez só (enxugar JS).
    const { kind, moduleId, animalKey, visual: rawVisual, placement } = m
    const { precision, sceneAnchor: anchor, side } = placement
    // Visual exibido uma vez só (enxugar JS): finalizada = sólido.
    const visual = finished ? SOLID : rawVisual
    if (kind === "access" || kind === "storage_accommodation") {
      // Precisão declarada pelo contrato; sem posição final, sem plotar.
      push(unanchored, { moduleId, kind, precision, visual })
      continue
    }
    if (kind !== "enclosure") continue
    enclosuresTotal += 1
    const arrival = animalKey ? arrivalByGroup.get(animalKey) : undefined
    const deck = placement.deck ?? or0(arrival?.deck)
    const plotted = precision === ENCLOSURE && isSet(anchor) && spanAlong > 0
    const embark = embarkOf(arrival?.status)
    const cell: ArkPlanCell = {
      moduleId,
      groupId: animalKey,
      name: arrival?.name ?? null,
      deck,
      side,
      precision,
      along: plotted ? (anchor[0] - minAlong) / spanAlong : null,
      across:
        plotted && maxAcross > 0
          ? clamp(anchor[2] / maxAcross, -1, 1)
          : null,
      visual,
      embark,
      status: cellStatus(rawVisual, embark),
      quantity: arrival?.quantity ?? null,
    }
    if (plotted) {
      enclosuresPlotted += 1
      push(deckOf(deck).cells, cell)
    } else {
      push(deckOf(deck).unpositioned, cell)
    }
  }

  for (const entry of queue) {
    const { quantity, status } = entry
    const deck = deckOf(entry.deck)
    deck.groupsTotal += 1
    deck.unitsTotal += quantity
    if (finished || (!exited && status === EMBARKED)) {
      deck.groupsAboard += 1
      deck.unitsAboard += quantity
    } else if (!exited && status === READY_TO_ARRIVE) deck.groupsReady += 1
    if (!entry.enclosureModuleId) {
      push(deck.unplacedGroups, {
        groupId: entry.groupId,
        name: entry.name,
        deck: entry.deck,
        quantity,
        embark: embarkOf(status)!,
      })
    }
  }

  const deckList = sort([...decks.values()], (a, b) => a.deck - b.deck)
  const byModuleId = (a: ArkPlanCell, b: ArkPlanCell) =>
    a.moduleId.localeCompare(b.moduleId)
  for (const deck of deckList) {
    sort(deck.cells, (a, b) => or0(a.along) - or0(b.along) || byModuleId(a, b))
    sort(deck.unpositioned, byModuleId)
  }
  const sum = sumOf(deckList)
  return {
    decks: deckList,
    unanchored,
    groupsTotal: sum("groupsTotal"),
    groupsAboard: sum("groupsAboard"),
    groupsReady: sum("groupsReady"),
    unitsTotal: sum("unitsTotal"),
    unitsAboard: sum("unitsAboard"),
    enclosuresTotal,
    enclosuresPlotted,
  }
}
