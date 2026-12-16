// Painel de estoque/alimento antes do embarque (rodada 13, frente 6):
// leitura pura do estado real do núcleo — estoque do canteiro
// (madeira/betume), carga do jogador e alimento armazenado em dias de
// provisão (Gn 6:21) contra o mínimo de selagem do contrato
// (config.minFoodDaysToSeal). Nenhum total digitado: mínimo, falta e
// prontidão e custo de tempo vêm do snapshot recebido
// (objective.stock — reler o padrão embutido ignorava config
// própria); efeito da estação vem de objective.logistics.
// Depois de selar, quem mostra provisão é o HUD
// da viagem — aqui o resumo é null, sem valores de exemplo.
import {
  preVoyage,
  ALIMENTO_INSUFICIENTE,
  type GameState,
  type ObjectiveSnapshot,
  type Season,
} from "../game"
import { refusalText, type Locale } from "./i18n"
import { provisionSignal, type ProvisionSignal } from "./voyage-hud"
import { floorMin } from "./record"
import { filter, round, map } from "../game/rows"

export interface StockGatherOption {
  /** Dias de provisão do lote (teto do núcleo: 30 por chamada). */
  days: number
  /** Minutos de jogo estimados pelo contrato (estação incluída). */
  minutes: number
}

export interface StockSummary {
  woodStock: number
  pitchStock: number
  woodCarrying: number
  pitchCarrying: number
  /** Dias de provisão armazenados (estoque, não contagem regressiva). */
  foodDays: number
  /** Mínimo do contrato para a família aceitar selar. */
  minFoodDays: number
  /** Dias que faltam para o mínimo; 0 quando já alcança. */
  foodMissingDays: number
  /** Alimento já alcança o mínimo de selagem (obra/embarque à parte). */
  foodReadyToSeal: boolean
  signal: ProvisionSignal
  /** Id da estação vigente (UI traduz); null com estações desligadas. */
  season: Season | null
  /**
   * Bloqueios de entrada do contrato (sealBlockers), sem o de alimento
   * — esse já é a linha de provisão acima. Sem isto a ação de entrar
   * simplesmente não aparecia e o painel não dizia o que falta
   * (porta/animais/obra), já localizados pelo código estável.
   */
  blockers: string[]
  gatherOptions: StockGatherOption[]
}

const GATHER_BATCHES = [10, 30] as const

/**
 * Resumo do estoque antes do embarque; null na viagem/epílogo/fim,
 * quando reunir alimento já não é ação do núcleo (gatherFood recusa).
 */
export function summarizeStock(
  state: GameState,
  objective: ObjectiveSnapshot,
  locale?: Locale,
): StockSummary | null {
  if (!preVoyage(state)) return null
  const foodDays = floorMin(state.foodDays)
  // objective é o snapshot deste mesmo estado: stock só é null na
  // viagem/fim, casos que o guarda acima já devolveu null.
  const stock = objective.stock!
  const season = objective.logistics.season
  const { stockpile, carrying } = state
  return {
    woodStock: floorMin(stockpile.madeira),
    pitchStock: floorMin(stockpile.betume),
    woodCarrying: floorMin(carrying.madeira),
    pitchCarrying: floorMin(carrying.betume),
    foodDays,
    minFoodDays: stock.minFoodDaysToSeal,
    foodMissingDays: stock.missingToSealDays,
    foodReadyToSeal: stock.foodReadyToSeal,
    signal: provisionSignal(foodDays),
    season: season?.season ?? null,
    blockers: map(
      filter(
        stock.sealBlockers,
        blocker => blocker.code !== ALIMENTO_INSUFICIENTE,
      ),
      blocker =>
        refusalText(blocker.code, blocker.missing, blocker.message, locale) ??
        blocker.message,
    ),
    gatherOptions: map(GATHER_BATCHES, days => ({
      days,
      // Segundos -> minutos com uma casa: /60 e x10 viram /6.
      minutes:
        round(days * stock.gatherSeconds * (season?.effects.foodDuration ?? 1) / 6) / 10,
    })),
  }
}
