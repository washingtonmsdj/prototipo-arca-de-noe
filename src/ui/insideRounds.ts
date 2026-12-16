// HUD das rondas do ano dentro (rodada 12, frente 6): lógica pura sobre
// o contrato real da frente 4 (insideSnapshot/performInsideRound em
// src/game/year-inside.ts). Prioridades são as tarefas do núcleo, a
// capacidade vem do contrato e o cuidado por classe aparece como sinal
// nomeado — nunca porcentagem, nunca dias restantes (a família não
// sabia quanto faltava; docs/ANO-DENTRO.md §2/§3/§10.2).
import {
  CARE_CLASSES,
  CARE_SIGNAL_LABELS,
  INSIDE_TASKS,
  RESTED,
  TIRED,
  EXHAUSTED,
  RONDA_CONCLUIDA,
  type CareClass,
  type CareSignal,
  type InsideEvent,
  type InsideRound,
  type InsideSnapshot,
  type InsideTask,
} from "../game"
import { labelFn, orderedKeys, t, type Locale, type ShellStringKey, suffixKeys } from "./i18n"
import { floorMin } from "./record"
import { roundLabel, type RoundId } from "./voyage-hud"
import { rowMap, keys, len, has, filter, find, map, sort, replace } from "../game/rows"

export type { CareClass, CareSignal, InsideEvent, InsideRound, InsideTask }

/** Tarefas de prioridade na ordem de apresentação (ids do núcleo). */
export { INSIDE_TASKS }

const TASK_KEYS = orderedKeys("inside.task.", INSIDE_TASKS, "water,dayFeed,nightFeed,carnivoreFeed,cleaning,bedding,upkeep,signs,familyMeal")

const CLASS_KEYS = orderedKeys("inside.class.", CARE_CLASSES, "largeHerbivores,cleanFlock,carnivores,smallMammals,birds,reptiles,invertebrates")

const SIGNAL_KEYS = orderedKeys("inside.signal.", keys(CARE_SIGNAL_LABELS) as CareSignal[], "calm,restless,damp,heavyAir,notEating,tooQuiet,illness,observation,recovering")

export const insideTaskLabel = labelFn<InsideTask>(TASK_KEYS)
export const careClassLabel = labelFn<CareClass>(CLASS_KEYS)
export const careSignalLabel = labelFn<CareSignal>(SIGNAL_KEYS)
// Rótulo da ronda mora no HUD da viagem (meio_dia -> meio-dia).
export const insideRoundLabel = (round: InsideRound, locale?: Locale) =>
  roundLabel(replace(round, "_", "-") as RoundId, locale)

/**
 * Urgência de apresentação do sinal (só ordena a lista e colore o selo;
 * o número nunca é exibido — sinal nomeado antes de número).
 */
const SIGNAL_SEVERITY = rowMap(
  "calmos|0~se_recuperando|1~inquietos|2~baia_umida|2~ar_pesado|2~nao_comeu|3~quieto_demais|3~em_quarentena|4~sinal_de_doenca|5",
  fields => +fields[1],
) as Record<CareSignal, number>

export type CareTone = "calmo" | "atencao" | "urgente"

export function careTone(signal: CareSignal): CareTone {
  const severity = SIGNAL_SEVERITY[signal]
  return severity >= 4 ? "urgente" : severity >= 2 ? "atencao" : "calmo"
}

export interface InsideClassCare {
  id: CareClass
  signal: CareSignal
  tone: CareTone
  /** Grupo em recinto de observação, quando o contrato nomeia um. */
  observationGroup: string | null
}

export interface InsideFamilyRest {
  id: string
  rest: "descansado" | "cansado" | "exausto"
}

export interface InsideRoundsSummary {
  round: InsideRound
  /**
   * Ronda cumprível agora (viagem em curso e antes da terra seca, na
   * régua de performInsideRound); falso = só leitura das classes.
   */
  canPerform: boolean
  /** Prioridades que a família cobre nesta ronda (capacidade do núcleo). */
  capacity: number
  /** Classes ordenadas: sinal mais urgente primeiro, ordem do contrato no empate. */
  classes: InsideClassCare[]
  /** Classes pedindo atenção (sinal acima de calmo/recuperando). */
  attention: number
  family: InsideFamilyRest[]
  /**
   * Id de quem guarda a próxima vigília; a casca nomeia pelo id.
   * Null sem ronda cumprível (derrota/terra seca): sem ano dentro em
   * curso, não há próxima vigília a prometer.
   */
  nextVigilId: string | null
  /** Estados nomeados do contrato, já mapeados para chave localizada. */
  compostKey: ShellStringKey
  carnivoreKey: ShellStringKey
}

// Compostagem/ração localizam pelo id estável do contrato
// (compostagemEstado/racaoCarnivorosEstado, Agente 3): a frase PT do
// núcleo não é mais chave de tradução nem mora duplicada aqui.

/** Resumo do snapshot do contrato; null fora do ano dentro. */
export function summarizeInside(
  snapshot: InsideSnapshot | null | undefined,
  canPerform: boolean,
): InsideRoundsSummary | null {
  if (!snapshot) return null
  const classes = map(
    sort(
      map(snapshot.classes, (entry, index) => ({
      index,
      care: {
        id: entry.id,
        signal: entry.sinal,
        tone: careTone(entry.sinal),
        observationGroup: entry.grupoEmObservacao,
        } satisfies InsideClassCare,
      })),
      (a, b) =>
        SIGNAL_SEVERITY[b.care.signal] - SIGNAL_SEVERITY[a.care.signal] ||
        a.index - b.index,
    ),
    entry => entry.care,
  )
  const family: InsideFamilyRest[] = map(snapshot.familia, person => ({
    id: person.id,
    rest: has<string>([RESTED, TIRED, EXHAUSTED], person.descanso)
      ? (person.descanso as InsideFamilyRest["rest"])
      : TIRED,
  }))
  return {
    round: snapshot.ronda,
    canPerform,
    capacity: floorMin(snapshot.prioridadesPorRonda, 1),
    classes,
    attention: len(filter(classes, entry => entry.tone !== "calmo")),
    family,
    nextVigilId: canPerform
      ? find(family, person => person.id === snapshot.proximaVigilia)?.id ?? null
      : null,
    compostKey: `inside.compost.${snapshot.compostagemEstado}`,
    carnivoreKey: `inside.carnivore.${snapshot.racaoCarnivorosEstado}`,
  }
}

/**
 * Objetivo da ronda em frase de cuidado localizada, derivado dos sinais
 * do contrato (o objetivo do núcleo é PT; aqui a mesma leitura em PT/EN).
 * Sem contagem regressiva e sem porcentagem.
 */
export function insideObjective(
  summary: InsideRoundsSummary,
  locale?: Locale,
): string {
  const round = insideRoundLabel(summary.round, locale)
  const worst = summary.classes[0]
  if (!worst || worst.tone === "calmo") {
    return t(locale, "inside.objectiveCalm", { round })
  }
  return t(locale, "inside.objectiveAttention", {
    round,
    class: careClassLabel(worst.id, locale),
    signal: careSignalLabel(worst.signal, locale),
  })
}

/**
 * Liga/desliga uma prioridade respeitando a capacidade do contrato:
 * cheia, adicionar não muda nada (o jogador desmarca para trocar);
 * duplicada nunca entra. Ordem de escolha é preservada.
 */
export function togglePriority(
  selected: readonly InsideTask[],
  task: InsideTask,
  capacity: number,
): InsideTask[] {
  if (has(selected, task)) return filter(selected, entry => entry !== task)
  if (len(selected) >= floorMin(capacity, 1)) return [...selected]
  return [...selected, task]
}

/** O núcleo exige de 1 até a capacidade de prioridades por ronda. */
export function canPerformRound(
  selected: readonly InsideTask[],
  capacity: number,
): boolean {
  return len(selected) >= 1 && len(selected) <= floorMin(capacity, 1)
}

const REST_KEYS = suffixKeys<InsideFamilyRest["rest"]>("inside.rest.", "descansado:rested,cansado:tired,exausto:exhausted")

/**
 * Nome relacional da família pelo id estável (familyName.*): o nome
 * PT do contrato não entra no resumo — em EN, "Esposa de Noé"/
 * "Mulher de Sem" não vazam mais no HUD da viagem.
 */
export function familyNameLabel(
  id: string,
  locale?: Locale,
): string {
  return t(locale, `familyName.${id}` as ShellStringKey) ?? id
}

export function restLabel(
  rest: InsideFamilyRest["rest"],
  locale?: Locale,
): string {
  return t(locale, REST_KEYS[rest])
}

const EVENT_KEYS = suffixKeys<InsideEvent["type"]>("inside.event.", "ronda_concluida:roundDone,tarefa_fora_de_hora:offHour,sinal_cuidado:signal,doenca_sinalizada:illness,quarentena_iniciada:observation,recuperacao:recovery,compostagem_selada:compost,refeicao_familia:familyMeal,vigilia:vigil,passagem_de_tempo:timePasses,derrota:defeat")

/**
 * Recibo da ronda cumprida em linhas localizadas, a partir dos eventos
 * reais do núcleo. Datas internas e ids de grupo ficam fora da frase —
 * o que se lê é o sinal nomeado, não o relógio do ano.
 */
export function insideEventLines(
  events: readonly InsideEvent[],
  locale?: Locale,
): string[] {
  // Recibo abre com a ronda cumprida; sinais e passagens vêm depois,
  // na ordem em que o núcleo os emitiu.
  const ordered = [
    ...filter(events, ({ type }) => type === RONDA_CONCLUIDA),
    ...filter(events, ({ type }) => type !== RONDA_CONCLUIDA),
  ]
  return map(ordered, event => {
    const { type } = event
    // Marco da viagem: linha própria pelo id estável do núcleo.
    if (type === "marco_viagem")
      return t(locale, "insideMarco.line", {
        marco: t(locale, `insideMarco.${event.marco}` as ShellStringKey),
      })
    const params: Record<string, string> | undefined =
      type === RONDA_CONCLUIDA
        ? { round: insideRoundLabel(event.ronda, locale) }
        : type === "tarefa_fora_de_hora"
          ? { task: insideTaskLabel(event.tarefa, locale) }
          : type === "sinal_cuidado"
            ? {
                class: careClassLabel(event.classe, locale),
                signal: careSignalLabel(event.sinal, locale),
              }
            : "classe" in event
              ? { class: careClassLabel(event.classe, locale) }
              : undefined
    return t(locale, EVENT_KEYS[type], params)
  })
}
