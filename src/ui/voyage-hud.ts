// Lógica pura do HUD da viagem (Ato IV, docs/ANO-DENTRO.md §1/§2/§10.2):
// relógio da interface é data interna + ronda; provisão aparece em dias
// de estoque, NUNCA como barra de dias restantes nem porcentagem do ano —
// a família não sabia quanto faltava, e o jogador também não deve saber
// com precisão de contador. Estados em linguagem de sinal nomeado, sem
// porcentagem exposta e sem medidor de fé/moral.
import { DAWN, EVENING, VIGIL, type RationLevel } from "../game"
import {
  DEFAULT_LOCALE,
  genesisRef,
  labelFn,
  suffixKeys,
  t,
  type Locale,
} from "./i18n"
import { floorMin } from "./record"
import { floor, join, keys, isSet, len, find, map, replace } from "../game/rows"

export type { RationLevel }

/** Rondas do dia jogável (ANO-DENTRO §2.1, E sobre I). */
export type RoundId = "amanhecer" | "meio-dia" | "entardecer" | "vigilia"

export const ROUND_ORDER: RoundId[] = [DAWN, "meio-dia", EVENING, VIGIL]

/** Fases do ano dentro (ANO-DENTRO §1): marcos T, dias decorridos I. */
export interface VoyagePhase {
  id: string
  label: string
  reference: string
}

const PHASE_KEYS = suffixKeys<string>("voyage.phase.", "chuva:rain,aguas-prevalecem:waters,repouso:rest,topos:tops,aves:birds,espera-final:finalWait")

// Referência sem o "Gn " repetido (enxugar JS): voyagePhase soma.
const PHASES: readonly (readonly [number, string, string])[] = [
  [40, "chuva", "7:12,17"],
  [150, "aguas-prevalecem", "7:19–24"],
  [223, "repouso", "8:1–4"],
  [263, "topos", "8:5"],
  [314, "aves", "8:6–12"],
  [370, "espera-final", "8:13–17"],
]

/** Fase pelo dia decorrido desde a selagem (dia 0 = entrada, Gn 7:11). */
export function voyagePhase(day: number): VoyagePhase {
  const safe = floorMin(day)
  const [, id, reference] =
    find(PHASES, ([untilDay]) => safe < untilDay) ?? PHASES[len(PHASES) - 1]
  return {
    id,
    label: t(DEFAULT_LOCALE, PHASE_KEYS[id]),
    reference: "Gn " + reference,
  }
}

/**
 * Data interna esquemática: selagem no ano 600, mês 2, dia 17 (Gn 7:11),
 * meses de 30 dias (I sobre T, ANO-DENTRO §1). É o relógio da interface —
 * nunca data a.C. e nunca "dia X de 370".
 */
export function internalDateLabel(day: number, locale?: Locale): string {
  const totalDays = 16 + floorMin(day) // dia 17 do mês 2 = índice 16
  const monthIndex = 1 + floor(totalDays / 30) // mês 2 = índice 1
  const year = 600 + floor(monthIndex / 12)
  const month = (monthIndex % 12) + 1
  const dayOfMonth = (totalDays % 30) + 1
  return t(locale, "voyage.internalDate", { year, month, day: dayOfMonth })
}

/**
 * Provisão como estoque nomeado, sem barra nem contagem regressiva:
 * dias de alimento guardado (Gn 6:21) e um sinal qualitativo.
 */
export type ProvisionSignal = "folgada" | "justa" | "curta" | "critica" | "vazia"

export function provisionSignal(foodDays: number): ProvisionSignal {
  if (foodDays <= 0) return "vazia"
  if (foodDays < 15) return "critica"
  if (foodDays < 45) return "curta"
  if (foodDays < 120) return "justa"
  return "folgada"
}

export function provisionLabel(foodDays: number, locale?: Locale): string {
  const days = floorMin(foodDays)
  return t(locale, "voyage.provision", {
    days,
    unit: t(locale, days === 1 ? "voyage.dayOne" : "voyage.dayMany"),
    signal: t(locale, PROVISION_SIGNAL_KEYS[provisionSignal(foodDays)]),
  })
}

/** Envio das aves (Gn 8:6–12): resultado em linguagem de sinal. */
export type RavenState = "nao-enviado" | "foi-e-voltou"
/** Resultados da pomba (enxugar JS): literal uma vez só, reusado na ponte e nas legendas. */
export const DOVE_BACK = "voltou" as const
export const DOVE_LEAF = "folha-de-oliveira" as const
export const DOVE_GONE = "nao-voltou" as const
export type DoveResult = typeof DOVE_BACK | typeof DOVE_LEAF | typeof DOVE_GONE

export function ravenLabel(state: RavenState, locale?: Locale): string {
  return state === "foi-e-voltou"
    ? replace(t(locale, "voyage.ravenBack"), "Gn ", genesisRef(locale, ""))
    : t(locale, "voyage.ravenNotSent")
}

/**
 * Linha dos envios da pomba. Sem "faltam X envios": o que se mostra é o
 * que já aconteceu e, se houver espera, o intervalo de sete dias (T).
 */
export function doveLabel(
  sends: readonly DoveResult[],
  waitingDays?: number,
  locale?: Locale,
): string {
  if (!len(sends)) return t(locale, "voyage.doveNotSent")
  const history = join(
    map(sends, (result, index) =>
      t(locale, "voyage.doveSend", {
        n: index + 1,
        result: t(locale, DOVE_KEYS[result]),
      }),
    ),
  )
  const last = sends[len(sends) - 1]
  if (last === DOVE_GONE) return t(locale, "voyage.doveHistory", { history })
  if (isSet(waitingDays) && waitingDays > 0) {
    return t(locale, "voyage.doveWait", {
      history,
      days: waitingDays,
      unit: t(locale, waitingDays === 1 ? "voyage.dayOne" : "voyage.dayMany"),
    })
  }
  return t(locale, "voyage.doveHistory", { history })
}

/** Cansaço da família como estado nomeado — corpo, não alma (§10.2). */
export type FamilyEnergy = "descansada" | "cansada" | "exausta"

// --- Localização (rodada 8): mesmas regras, strings da casca/HUD. As
// constantes PT acima ficam para compatibilidade; a UI usa estas funções
// com o idioma das configurações. Referência vira "Gen" em EN (GLOSSARIO).

const ROUND_SUFFIXES = "amanhecer:dawn,meio-dia:midday,entardecer:evening,vigilia:vigil"
const ROUND_KEYS = suffixKeys<RoundId>("voyage.round.", ROUND_SUFFIXES)
const ROUND_SHORT_KEYS = suffixKeys<RoundId>("voyage.roundShort.", ROUND_SUFFIXES)
const RATION_SUFFIXES = "racionada:rationed,normal:normal,generosa:generous"
const RATION_KEYS = suffixKeys<RationLevel>("voyage.ration.", RATION_SUFFIXES)
const RATION_NOTE_KEYS = suffixKeys<RationLevel>("voyage.rationNote.", RATION_SUFFIXES)
export const PROVISION_SIGNAL_KEYS = suffixKeys<ProvisionSignal>("voyage.signal.", "folgada:plenty,justa:fair,curta:short,critica:critical,vazia:empty")
const DOVE_KEYS = suffixKeys<DoveResult>("voyage.doveResult.", "voltou:returned,folha-de-oliveira:leaf,nao-voltou:notReturned")
const ENERGY_KEYS = suffixKeys<FamilyEnergy>("voyage.energy.", "descansada:rested,cansada:tired,exausta:exhausted")

/** Níveis de ração na ordem do seletor; rótulo vem de rationLabel(locale). */
export const RATION_LEVELS = keys(RATION_KEYS) as RationLevel[]

export const roundLabel = labelFn<RoundId>(ROUND_KEYS)
export const roundShortLabel = labelFn<RoundId>(ROUND_SHORT_KEYS)
export const rationLabel = labelFn<RationLevel>(RATION_KEYS)
export const rationNote = labelFn<RationLevel>(RATION_NOTE_KEYS)
export const familyEnergyLabel = labelFn<FamilyEnergy>(ENERGY_KEYS)

/** Fase localizada: rótulo traduz, referência troca Gn→Gen em EN. */
export function voyagePhaseLabel(
  day: number,
  locale?: Locale,
): VoyagePhase {
  const phase = voyagePhase(day)
  const key = PHASE_KEYS[phase.id]
  return {
    ...phase,
    label: key ? t(locale, key) : phase.label,
    reference: replace(phase.reference, /^Gn /, genesisRef(locale, "")),
  }
}
