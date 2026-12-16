import { FOOD, PITCH, WOOD, type ResourceId } from "./catalog"
import { seasonEffectsOfState } from "./logistics"
import { ceil, values, find, reduce, or0 } from "./rows"
import { defaultConfig, type GameConfig, type GameState } from "./state"

// Sociedade pré-dilúvio jogável sem vilão (NARRATIVA §1.4, BASE-BIBLICA
// §2.6): figurantes com ofício de Gn 4, espectro de reação à obra e
// pregação como trade-off de tempo. Camadas:
// [texto] ofícios (Jabal/Jubal/Tubalcaim, Gn 4:20-22), Noé pregador da
//   justiça (2Pe 2:5), vida comum até a entrada (Mt 24:38), oito pessoas
//   dentro (Gn 7:13) — ninguém mais entra, ninguém se converte.
// [inferência] aldeia, troca sem moeda e caminho entre povoados.
// [especulação] arquétipos, reações, taxas de escambo e eventos.

/** Posturas da sociedade (enxugar JS): literal uma vez só. */
const CURIOSIDADE = "curiosidade" as const
const INDIFERENCA = "indiferenca" as const
const ESCARNIO = "escarnio" as const
const SILENCIO = "silencio" as const
/** Vizinhos das tabelas (enxugar JS): id uma vez só. */
const PASTOR = "pastor" as const
const FERREIRO = "ferreiro" as const
const AGRICULTOR = "agricultor" as const

export type NeighborStance =
  | typeof CURIOSIDADE
  | typeof INDIFERENCA
  | typeof ESCARNIO
  | typeof SILENCIO
  | "despedida_pesada"

export interface NeighborDef {
  id: string
  /** Arquétipo de ofício, sem nome próprio inventado como fato. */
  role: string
  layer: string
  /** Reação inicial à obra; advertências mudam o tom, não o desfecho. */
  initialStance: NeighborStance
}

// Tuplas [id, role, layer, initialStance] (enxugar JS, Agente 3):
// o export reconstrói os mesmos objetos.
export const neighborRoster: NeighborDef[] = (
  [
    [PASTOR, "Pastor de tendas e rebanhos", "ofício [texto] Gn 4:20; pessoa [especulação]", CURIOSIDADE],
    ["musico", "Músico de lira e flauta", "ofício [texto] Gn 4:21; pessoa [especulação]", INDIFERENCA],
    [FERREIRO, "Ferreiro de bronze e ferro", "ofício [texto] Gn 4:22; pessoa [especulação]", CURIOSIDADE],
    [AGRICULTOR, "Agricultor", "ofício [inferência]; pessoa [especulação]", INDIFERENCA],
    ["velho", "Velho que ouviu de Enoque", "[especulação] sobre longevidade [texto] Gn 5", SILENCIO],
  ] as const
).map(([id, role, layer, initialStance]) => ({ id, role, layer, initialStance }))

export type TradeResource = ResourceId | typeof FOOD

export interface TradeOffer {
  id: string
  neighborId: string
  give: { resource: TradeResource; amount: number }
  receive: { resource: TradeResource; amount: number }
  /** Trocas possíveis no total (estoque do vizinho, sem reposição). */
  maxTrades: number
}

/** Escambo simples, sem moeda (vazio do texto). Taxas [especulação]. */
// Tuplas [id, vizinho, entrega, qtd, recebe, qtd, maxTrades].
export const tradeOffers: TradeOffer[] = (
  [
    ["ferreiro-betume", FERREIRO, WOOD, 8, PITCH, 6, 3],
    ["agricultor-madeira", AGRICULTOR, FOOD, 3, WOOD, 24, 2],
    ["pastor-alimento", PASTOR, PITCH, 6, FOOD, 4, 2],
  ] as const
).map(([id, neighborId, give, giveAmount, receive, receiveAmount, maxTrades]) => ({
  id,
  neighborId,
  give: { resource: give, amount: giveAmount },
  receive: { resource: receive, amount: receiveAmount },
  maxTrades,
}))

/**
 * Eventos da sociedade, disparados deterministicamente por fração da obra
 * concluída (não por relógio nem sorteio). Nenhum é combate, sabotagem ou
 * recrutamento; a violência do mundo (Gn 6:11,13) fica como pano de fundo
 * narrado pela cena, fora do núcleo.
 */
/** Kind da oferta de ajuda (enxugar JS): literal uma vez só. */
export const OFERTA_AJUDA = "oferta_ajuda" as const

export interface SocietyEventDef {
  id: string
  neighborId: string
  /** Fração de módulos concluídos que dispara o evento. */
  atConstructionFraction: number
  kind: typeof CURIOSIDADE | "mercado" | typeof OFERTA_AJUDA | typeof ESCARNIO | typeof SILENCIO
  summary: string
}

// Tuplas [id, vizinho, fração da obra, kind, summary].
export const societyEvents: SocietyEventDef[] = (
  [
    ["vizinhos-olham-a-obra", PASTOR, 0.1, CURIOSIDADE, "Vizinhos param para olhar a caixa tomando o canteiro."],
    ["dia-de-troca", AGRICULTOR, 0.35, "mercado", "Dia de troca na aldeia: escambo sem moeda, vida comum."],
    ["ajuda-por-um-dia", FERREIRO, 0.55, OFERTA_AJUDA, "Um vizinho oferece ajuda por um dia, paga em alimento; depois vai embora."],
    ["escarnio-e-indiferenca", "musico", 0.75, ESCARNIO, "Escárnio de uns, indiferença da maioria: comem, bebem, casam."],
    ["silencio-do-velho", "velho", 0.9, SILENCIO, "O velho que ouviu de Enoque olha a arca pronta e fica em silêncio."],
  ] as const
).map(([id, neighborId, atConstructionFraction, kind, summary]) => ({
  id,
  neighborId,
  atConstructionFraction,
  kind,
  summary,
}))

/** Ajuda temporária: custo e ganho determinísticos [especulação]. */
export const HELP_OFFER = {
  foodCostDays: 2,
  gain: { madeira: 20, betume: 4 } as Record<ResourceId, number>,
}

/**
 * Tom atual de um vizinho. Advertir não converte: só desloca escárnio e
 * indiferença para uma despedida mais pesada/silenciosa no fim.
 */
export function neighborStance(state: GameState, neighborId: string): NeighborStance {
  const def = find(neighborRoster, (n) => n.id === neighborId)
  if (!def) return INDIFERENCA
  const heard = or0(state.society.neighbors[neighborId]?.warningsHeard)
  if (heard >= 3) return "despedida_pesada"
  if (heard >= 1 && def.initialStance === ESCARNIO) return SILENCIO
  if (heard >= 2 && def.initialStance === INDIFERENCA) return SILENCIO
  return def.initialStance
}

/**
 * Tom da despedida (beat 9): o que a pregação muda. Sem contador de
 * conversão exposto ao jogador; a cena usa isto para encenar, não pontuar.
 */
export function farewellTone(
  state: GameState,
): "sem_despedida" | "indiferente" | "pesada" | "silenciosa" {
  const heard = reduce(values(state.society.neighbors), 
    (sum, n) => sum + n.warningsHeard,
    0,
  )
  if (!heard) return "sem_despedida"
  if (heard < 5) return "indiferente"
  if (heard < 10) return "pesada"
  return "silenciosa"
}

/**
 * Ofertas vigentes já com o preço da estação (primavera/colheita encarece
 * o que se entrega). Sem estação ligada, devolve as taxas base.
 */
export function availableTrades(
  state: GameState,
  config: GameConfig = defaultConfig,
): TradeOffer[] {
  if (state.voyage) return []
  const giveMultiplier = seasonEffectsOfState(state, config).tradeGive
  return tradeOffers
    .filter(
      (offer) =>
        or0(state.society.neighbors[offer.neighborId]?.tradesDone) <
        offer.maxTrades,
    )
    .map((offer) => ({
      ...offer,
      give: {
        ...offer.give,
        amount: ceil(offer.give.amount * giveMultiplier),
      },
      receive: { ...offer.receive },
    }))
}
