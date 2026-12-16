// HUD de embarque (rodada 10, frente 6): resumo puro da fila de chegada
// do contrato de cena da frente 4 (animalArrivalQueue). Nenhum total é
// digitado aqui: grupos/unidades embarcados e restantes saem da fila, por
// pavimento — quando o catálogo aprovado (1.092 unidades, 17 limpos,
// 64 sete pares, 98 um par) pousar na fonte, o HUD acompanha sozinho.
// "Unidades de planejamento": colônia conta como unidade fundadora, não
// como censo literal de indivíduos.
import { EMBARKED, READY_TO_ARRIVE, WAITING_DOOR, WAITING_ENCLOSURE, WAITING_RAMP, type AnimalArrival, type AnimalArrivalStatus } from "../game"
import { mapOf, sort } from "../game/rows"
import { bucket, sumOf } from "./record"

export interface DeckEmbarkSummary {
  deck: number
  totalGroups: number
  embarkedGroups: number
  remainingGroups: number
  readyGroups: number
  totalUnits: number
  embarkedUnits: number
  remainingUnits: number
}

export interface EmbarkNext {
  groupId: string
  name: string
  deck: number
  quantity: number
  status: AnimalArrivalStatus
}

export interface EmbarkSummary {
  decks: DeckEmbarkSummary[]
  totalGroups: number
  embarkedGroups: number
  remainingGroups: number
  readyGroups: number
  totalUnits: number
  embarkedUnits: number
  remainingUnits: number
  /** Próximo da fila (pronto primeiro; senão o primeiro aguardando). */
  next: EmbarkNext | null
  /** Aguardando por motivo, para o jogador saber o que falta preparar. */
  waiting: Record<Exclude<AnimalArrivalStatus, typeof EMBARKED | typeof READY_TO_ARRIVE>, number>
}

export function summarizeEmbark(queue: readonly AnimalArrival[]): EmbarkSummary {
  const byDeck = mapOf<number, DeckEmbarkSummary>()
  const waiting: EmbarkSummary["waiting"] = {
    [WAITING_DOOR]: 0,
    [WAITING_RAMP]: 0,
    [WAITING_ENCLOSURE]: 0,
  }
  let nextReady: EmbarkNext | null = null
  let nextWaiting: EmbarkNext | null = null

  // Campos da fila uma vez só (enxugar JS): só leitura aqui.
  for (const { deck: deckId, quantity, status, groupId, name } of queue) {
    const deck = bucket(byDeck, deckId, () => ({
      deck: deckId,
      totalGroups: 0,
      embarkedGroups: 0,
      remainingGroups: 0,
      readyGroups: 0,
      totalUnits: 0,
      embarkedUnits: 0,
      remainingUnits: 0,
    }))
    deck.totalGroups += 1
    deck.totalUnits += quantity
    if (status === EMBARKED) {
      deck.embarkedGroups += 1
      deck.embarkedUnits += quantity
    } else {
      deck.remainingGroups += 1
      deck.remainingUnits += quantity
      const candidate: EmbarkNext = {
        groupId, name, deck: deckId, quantity, status,
      }
      if (status === READY_TO_ARRIVE) {
        deck.readyGroups += 1
        nextReady ??= candidate
      } else {
        waiting[status] += 1
        nextWaiting ??= candidate
      }
    }
  }

  const decks = sort([...byDeck.values()], (a, b) => a.deck - b.deck)
  const sum = sumOf(decks)
  return {
    decks,
    totalGroups: sum("totalGroups"),
    embarkedGroups: sum("embarkedGroups"),
    remainingGroups: sum("remainingGroups"),
    readyGroups: sum("readyGroups"),
    totalUnits: sum("totalUnits"),
    embarkedUnits: sum("embarkedUnits"),
    remainingUnits: sum("remainingUnits"),
    next: nextReady ?? nextWaiting,
    waiting,
  }
}
