import type { AnimalGroupDef, GameCatalog } from "./catalog"
import { fail } from "./actions"
import {
  begin,
  CARE_CLASSES,
  conditionFloor,
  PLAYING,
  DEFEAT,
  DAWN,
  MIDDAY,
  EVENING,
  VIGIL,
  RESTED,
  TIRED,
  EXHAUSTED,
  CALM,
  QUARANTINE,
  RECOVERING,
  RONDA_CONCLUIDA,
  FOME,
  type CareClass,
  type CareSignal,
  type GameState,
  type InsidePhase,
  type InsideRound,
  type RationLevel,
} from "./state"
import { floor, max, max0, min, rowMap, textMap, keys, entries, fromEntries, setOf, split, result, len, has, find, map, push, some, sort, idx } from "./rows"

// O ano dentro jogável (rodada 5; docs/ANO-DENTRO.md, recomendações do
// dono aprovadas). Camadas:
// [texto] marcos/datas de Gn 7-8, porta fechada por Deus (7:16), alimento
//   armazenado (6:21), os oito saem vivos (8:16-19).
// [inferência] calendário de meses de 30 dias (~370 dias), classes de
//   cuidado a partir do catálogo, ritmo diurno/noturno.
// [tradição] vigília para os noturnos ecoa Sanhedrin 108b — etiquetado no
//   códice, nunca vendido como fato de Gênesis.
// [especulação] rondas, prioridades, sinais, compostagem selada e ração
//   abstrata dos carnívoros como mecânica onde o texto silencia.
// Regras duras: sem barra de dias restantes, sem contador de fé, sinal
// antes de número, nenhum grupo extinto e nenhum par único perdido.

export const VOYAGE_MILESTONES = {
  rainEnds: 40, // Gn 7:12
  watersPrevail: 150, // Gn 7:24; repouso em Ararat ~17/7 (8:4)
  mountainTops: 223, // 1/10 (8:5) [inferência de calendário]
  windowAndRaven: 263, // 40 dias depois dos cumes (8:6)
  groundDrySurface: 314, // 1/1 ano seguinte (8:13) [inferência]
  earthDry: 370, // 27/2 ano 601 (8:14) [inferência]
} as const

const PHASE_RANGES: Record<InsidePhase, [number, number]> = {
  chuva: [0, VOYAGE_MILESTONES.rainEnds],
  aguas_prevalecem: [VOYAGE_MILESTONES.rainEnds, VOYAGE_MILESTONES.watersPrevail],
  repouso_e_baixa: [VOYAGE_MILESTONES.watersPrevail, VOYAGE_MILESTONES.windowAndRaven],
  aves: [VOYAGE_MILESTONES.windowAndRaven, VOYAGE_MILESTONES.groundDrySurface],
  cobertura_e_espera: [VOYAGE_MILESTONES.groundDrySurface, VOYAGE_MILESTONES.earthDry],
}

const PHASES = keys(PHASE_RANGES) as InsidePhase[]

export const INSIDE_PHASE_LABELS = textMap(
  "chuva|Chuva sobre a arca~aguas_prevalecem|As águas prevalecem~repouso_e_baixa|Repouso e baixa das águas~aves|A abertura (challon), o corvo e a pomba~cobertura_e_espera|Cobertura removida; espera da ordem",
) as Record<InsidePhase, string>

export const INSIDE_ROUND_LABELS = textMap(
  "amanhecer|Ronda do amanhecer~meio_dia|Ronda do meio-dia~entardecer|Ronda do entardecer~vigilia|Vigília da noite",
) as Record<InsideRound, string>

export const CARE_CLASS_LABELS = textMap(
  "grandes_herbivoros|Grandes herbívoros~rebanho_limpo|Rebanho limpo~carnivoros|Carnívoros e feras~pequenos_mamiferos|Pequenos mamíferos~aves|Aves~repteis_anfibios|Répteis e anfíbios~insetos_invertebrados|Insetos e invertebrados",
) as Record<CareClass, string>

export const CARE_SIGNAL_LABELS = textMap(
  "calmos|calmos~inquietos|inquietos~baia_umida|recinto úmido demais~ar_pesado|ar pesado no pavimento~nao_comeu|não comeu~quieto_demais|quieto demais~sinal_de_doenca|sinal de doença — precisa de observação~em_quarentena|em recinto de observação~se_recuperando|se recuperando",
) as Record<CareSignal, string>

// Classificação de cuidado dos 162 grupos [inferência]: aves e rebanho
// vêm da classe de Gn 7:2-3 + pavimento; carnívoros/répteis/insetos são
// listas explícitas de manejo; o restante é pequeno/médio mamífero.
const CARNIVORE_IDS = setOf(split("leoes tigres leopardos jaguares pumas guepardos ursos_pardos ursos_negros lobos raposas hienas chacais mangustos furoes lontras", " "))
const REPTILE_IDS = setOf(split("jabutis iguanas teius camaleoes escincos pitons viboras crocodilianos sapos salamandras tartarugas_semiaquaticas varanos agamas lagartixas jiboias cobras_nao_peconhentas najas ras pererecas cecilias", " "))
const INSECT_IDS = setOf(split("formigas abelhas vespas cupins besouros borboletas mariposas gafanhotos grilos louva-a-deus bichos-pau baratas aranhas escorpioes centopeias piolhos-de-cobra caracois-terrestres lesmas minhocas", " "))

export function careClassOf(group: AnimalGroupDef): CareClass {
  // Índices em CARE_CLASSES (enxugar JS): 0 grandes, 1 rebanho,
  // 2 carnívoros, 3 pequenos, 4 aves, 5 répteis, 6 insetos.
  if (group.animalClass === "ave") return CARE_CLASSES[4]
  if (CARNIVORE_IDS.has(group.id)) return CARE_CLASSES[2]
  if (REPTILE_IDS.has(group.id)) return CARE_CLASSES[5]
  if (INSECT_IDS.has(group.id)) return CARE_CLASSES[6]
  if (group.deck === 1 || group.id === "ocapis") return CARE_CLASSES[0]
  if (group.animalClass === "puro") return CARE_CLASSES[1]
  return CARE_CLASSES[3]
}

export function insidePhaseOfDay(day: number): InsidePhase {
  return (find(entries(PHASE_RANGES), ([, r]) => day < r[1])?.[0] ??
    "cobertura_e_espera") as InsidePhase
}

function validateSchedule(schedule: Record<InsidePhase, number>): void {
  for (const phase of PHASES) {
    const n = schedule[phase]
    if (!Number.isInteger(n) || n < 1 || n > 8) {
      fail(
        "quantidade_invalida",
        `Dias jogáveis da fase ${phase}: inteiro de 1 a 8.`,
      )
    }
  }
}

/**
 * Datas internas dos dias jogáveis representativos. A fase das aves
 * segue o ritmo de sete dias do relato (Gn 8:10,12); as demais espaçam
 * os dias pela fase. Completar a vigília de um dia jogável narra a
 * passagem até o próximo — o calendário é do relato, nunca do jogador.
 */
export function playableDayDates(
  schedule: Record<InsidePhase, number>,
): number[] {
  validateSchedule(schedule)
  const dates: number[] = []
  for (const phase of PHASES) {
    const [start, end] = PHASE_RANGES[phase]
    const n = schedule[phase]
    for (let i = 0; i < n; i++) {
      push(dates, 
        phase === "aves"
          ? min(end - 1, start + 7 * i)
          : start + floor((i * (end - start)) / n),
      )
    }
  }
  return sort([...setOf(dates)], (a, b) => a - b)
}

/** Data interna legível (ano/mês/dia de Noé); nunca "dia X de 370". */
export function insideCalendarLabel(day: number): string {
  const index = 30 + 16 + max0( floor(day)) // 17/2 do ano 600
  const year = 600 + floor(index / 360)
  const month = floor((index % 360) / 30) + 1
  const dayOfMonth = (index % 30) + 1
  return `ano ${year}, mês ${month}, dia ${dayOfMonth}`
}

export type InsideTask =
  | "agua_e_cochos"
  | "racao_diurnos"
  | "racao_noturnos"
  | "racao_carnivoros_abstrata"
  | "limpeza_e_compostagem"
  | "substrato_e_vedacao"
  | "manutencao_e_faixa_de_luz"
  | "sinais_e_quarentena"
  | "refeicao_e_descanso"

/**
 * Tarefas na ordem de apresentação (a UI deriva a lista daqui). Só os
 * ids (enxugar JS): os rótulos PT/EN moram no i18n da UI
 * (inside.task.*), fonte única; o núcleo não duplica o texto.
 */
export const INSIDE_TASKS = split(
  "agua_e_cochos racao_diurnos racao_noturnos racao_carnivoros_abstrata limpeza_e_compostagem substrato_e_vedacao manutencao_e_faixa_de_luz sinais_e_quarentena refeicao_e_descanso",
  " ",
) as InsideTask[]

/** Ronda de sinais (enxugar JS): índice na ordem dos rótulos. */
export const SINAIS_E_QUARENTENA = INSIDE_TASKS[7]
/** Evento de doença (enxugar JS): literal uma vez só. */
export const DOENCA_SINALIZADA = "doenca_sinalizada" as const

/**
 * Necessidade principal de cada classe em cada ronda (ANO-DENTRO §2-3).
 * Matriz de índices em INSIDE_TASKS (linhas: amanhecer, meio-dia,
 * entardecer, vigília; colunas: CARE_CLASSES) — enxugar JS sem mudar
 * regra; o Record reconstruído é o mesmo de antes.
 */
const PRIMARY_NEED_ROWS = "0071055443446611320227772777"
const PRIMARY_NEED = fromEntries(
  ([DAWN, MIDDAY, EVENING, VIGIL] as InsideRound[]).map(
    (round, r) => [
      round,
      fromEntries(
        map(CARE_CLASSES, (classe, c) => [classe, INSIDE_TASKS[+PRIMARY_NEED_ROWS[r * 7 + c]]]),
      ),
    ],
  ),
) as Record<InsideRound, Record<CareClass, InsideTask>>

/** Tarefas fora da sua hora não rendem (diurno à noite, mão no recinto à noite). */
function taskEffective(task: InsideTask, round: InsideRound): boolean {
  // Índices na ordem dos rótulos (enxugar JS): 1 diurnos, 2
  // noturnos, 3 carnívoros, 8 refeição — mesma régua de antes.
  const i = idx(INSIDE_TASKS, task)
  if (i === 1) return round === DAWN || round === EVENING
  if (i === 2) return round === EVENING || round === VIGIL
  if (i === 3) return round !== VIGIL
  if (i === 8) return round === MIDDAY || round === EVENING
  return true
}

export type InsideEvent =
  | { type: "ronda_concluida"; ronda: InsideRound; dataInterna: string }
  | { type: "tarefa_fora_de_hora"; tarefa: InsideTask; ronda: InsideRound }
  | { type: "sinal_cuidado"; classe: CareClass; sinal: CareSignal }
  | { type: "doenca_sinalizada"; classe: CareClass; grupoId: string }
  | { type: "quarentena_iniciada"; classe: CareClass; grupoId: string }
  | { type: "recuperacao"; classe: CareClass; grupoId: string }
  | { type: "compostagem_selada"; estado: string }
  | { type: "refeicao_familia" }
  | { type: "vigilia"; pessoaId: string }
  | { type: "passagem_de_tempo"; de: string; para: string }
  | { type: "marco_viagem"; marco: string; dia: number }
  | { type: "derrota"; motivo: typeof FOME }

export interface InsideResult {
  state: GameState
  events: InsideEvent[]
}

/**
 * Marcos de Gn 7-8 cruzados numa passagem de dias (enxugar JS):
 * mesma régua na passagem narrada (advanceVoyage) e no fim do dia
 * jogável (vigília) — antes só a narrada emitia, e o caminho
 * jogável cruzava chuva/cumes/terra seca sem evento de marco
 * (cue de áudio e recibo nunca viam o marco).
 */
export function milestoneEvents(before: number, after: number): InsideEvent[] {
  const events: InsideEvent[] = []
  for (const [marco, dia] of entries(VOYAGE_MILESTONES))
    if (before < dia && after >= dia)
      push(events, { type: "marco_viagem", marco, dia })
  return events
}

const rationMap = (rows: string) =>
  rowMap(rows, fields => +fields[1]) as Record<RationLevel, number>
const RATION_FACTOR = rationMap("racionada|0.7~normal|1~generosa|1.3")
const RATION_CONDITION_PER_DAY = rationMap(
  "racionada|-0.08~normal|0.02~generosa|0.1",
)

export function signalForNeglect(classe: CareClass, neglect: number): CareSignal {
  if (neglect >= 3) return "sinal_de_doenca"
  const i = idx(CARE_CLASSES, classe)
  if (neglect === 2) return i >= 5 ? "quieto_demais" : "nao_comeu"
  if (neglect === 1) {
    if (i <= 1) return "baia_umida"
    if (i === 4) return "ar_pesado"
    return "inquietos"
  }
  return CALM
}

function assignSickGroup(
  state: GameState,
  catalog: GameCatalog,
  classe: CareClass,
): string {
  const embarked = find(catalog.animalGroups, 
    (g) => careClassOf(g) === classe && has(state.embarkedGroups, g.id),
  )
  const any = find(catalog.animalGroups, (g) => careClassOf(g) === classe)
  return (embarked ?? any)?.id ?? classe
}

/** Capacidade da ronda: vigília é uma pessoa; exaustão cobra no dia seguinte. */
export function insideRoundCapacity(state: GameState): number {
  const inside = state.voyage?.inside
  if (!inside) return 0
  if (inside.currentRound === VIGIL) return 2
  const exhausted = some(inside.people, (p) => p.rest === EXHAUSTED)
  return max(2, inside.roundCapacity - +exhausted)
}

/**
 * Consome dias do calendário (provisão + condição), compartilhado entre
 * passagem narrada e fim de dia jogável. Retorna true se houve derrota.
 */
export function consumeVoyageDays(
  next: GameState,
  days: number,
  care: boolean,
): boolean {
  const v = next.voyage!
  for (let i = 0; i < days; i++) {
    v.day += 1
    const need = RATION_FACTOR[v.ration]
    if (next.foodDays >= need) {
      next.foodDays -= need
      v.inside.carnivoreRationDays = max0(
        v.inside.carnivoreRationDays - need * 0.15,
      )
      v.condition += RATION_CONDITION_PER_DAY[v.ration] + (care ? 0.05 : 0)
    } else {
      next.foodDays = 0
      v.inside.carnivoreRationDays = 0
      v.condition -= 1.5
    }
    v.condition = max(conditionFloor(next.difficulty), min(100, v.condition))
    if (v.condition <= 0) {
      next.status = DEFEAT
      return true
    }
  }
  return false
}

/**
 * Passagem narrada entre dias jogáveis (advanceVoyage): com rotina de
 * cuidado, sinais assentam e a compostagem anda selada; sem cuidado, o
 * descuido acumula em sinais — nunca em extinção de grupo.
 */
export function applyInsidePassage(
  next: GameState,
  days: number,
  care: boolean,
  catalog: GameCatalog,
): InsideEvent[] {
  const inside = next.voyage!.inside
  const events: InsideEvent[] = []
  const weeks = floor(days / 7)
  inside.currentRound = DAWN
  inside.vigilIndex =
    (inside.vigilIndex + days) % max(1, len(inside.people))
  if (care) {
    inside.sealedCompostLoad += days * 0.5
    inside.wasteLoad = min(inside.wasteLoad, 2)
    for (const classe of CARE_CLASSES) {
      const careState = inside.classes[classe]
      if (careState.quarantined) continue
      careState.neglectRounds = max0( careState.neglectRounds - weeks)
      careState.signal = signalForNeglect(classe, careState.neglectRounds)
      if (careState.neglectRounds < 3) careState.sickGroupId = null
    }
    for (const person of inside.people) {
      if (person.rest === EXHAUSTED) person.rest = TIRED
    }
  } else if (weeks > 0) {
    inside.wasteLoad += weeks
    for (const classe of CARE_CLASSES) {
      const careState = inside.classes[classe]
      if (careState.quarantined) continue
      careState.neglectRounds = min(4, careState.neglectRounds + weeks)
      careState.signal = signalForNeglect(classe, careState.neglectRounds)
      if (careState.neglectRounds >= 3 && !careState.sickGroupId) {
        careState.sickGroupId = assignSickGroup(next, catalog, classe)
        push(events, {
          type: DOENCA_SINALIZADA,
          classe,
          grupoId: careState.sickGroupId,
        })
      }
    }
  }
  return events
}

const NEXT_ROUND = textMap(
  "amanhecer|meio_dia~meio_dia|entardecer~entardecer|vigilia~vigilia|amanhecer",
) as Record<InsideRound, InsideRound>

/**
 * Joga uma ronda do ano dentro: o jogador distribui as prioridades que a
 * família cobre; o que fica para amanhã aparece como sinal, não número.
 * Três rondas + vigília fecham um dia jogável representativo e o diário
 * narra a passagem até o próximo marco jogável.
 */
export function performInsideRound(
  state: GameState,
  priorities: InsideTask[],
  catalog: GameCatalog,
): InsideResult {
  if (state.status !== PLAYING || !state.voyage || state.voyage.exited) {
    fail("ano_dentro_fora_de_curso", "O ano dentro não está em curso.")
  }
  if (state.voyage.day >= VOYAGE_MILESTONES.earthDry) {
    fail("terra_seca", "A terra está seca: é tempo de sair.")
  }
  const capacity = insideRoundCapacity(state)
  const unique = [...setOf(priorities)]
  if (!len(unique) || len(unique) > capacity) {
    fail(
      "prioridades_invalidas",
      `Escolha de 1 a ${capacity} prioridades para esta ronda.`,
      capacity,
    )
  }
  for (const task of unique) {
    if (!has(INSIDE_TASKS, task)) {
      fail("tarefa_desconhecida", `Tarefa desconhecida: ${task}`, task)
    }
  }

  const [next, events] = begin<InsideEvent>(state)
  const v = next.voyage!
  const inside = v.inside
  const round = inside.currentRound
  const effective = setOf<InsideTask>()
  for (const task of unique) {
    if (taskEffective(task, round)) effective.add(task)
    else push(events, { type: "tarefa_fora_de_hora", tarefa: task, ronda: round })
  }

  // Cuidado por classe: necessidade principal atendida assenta o sinal;
  // esquecida, o sinal sobe um degrau. Doença é sinal com quarentena —
  // ninguém morre, nenhum par se perde (pressão leve aprovada).
  for (const classe of CARE_CLASSES) {
    const careState = inside.classes[classe]
    const primary = PRIMARY_NEED[round][classe]
    const attended = effective.has(primary)
    if (careState.quarantined) {
      if (effective.has(SINAIS_E_QUARENTENA) || attended) {
        careState.recoveryRounds += 1
        if (careState.recoveryRounds >= 2) {
          const grupoId = careState.sickGroupId ?? classe
          careState.quarantined = false
          careState.sickGroupId = null
          careState.neglectRounds = 0
          careState.recoveryRounds = 0
          careState.signal = RECOVERING
          push(events, { type: "recuperacao", classe, grupoId })
        } else {
          careState.signal = QUARANTINE
        }
      }
      continue
    }
    if (careState.signal === RECOVERING && attended) {
      careState.signal = CALM
      continue
    }
    if (
      careState.neglectRounds >= 3 &&
      effective.has(SINAIS_E_QUARENTENA)
    ) {
      careState.quarantined = true
      careState.recoveryRounds = 0
      careState.signal = QUARANTINE
      push(events, {
        type: "quarentena_iniciada",
        classe,
        grupoId: careState.sickGroupId ?? assignSickGroup(next, catalog, classe),
      })
      continue
    }
    careState.neglectRounds = attended
      ? max0( careState.neglectRounds - 2)
      : min(4, careState.neglectRounds + 1)
    const signal = signalForNeglect(classe, careState.neglectRounds)
    if (signal !== careState.signal) {
      careState.signal = signal
      push(events, { type: "sinal_cuidado", classe, sinal: signal })
    }
    if (careState.neglectRounds >= 3 && !careState.sickGroupId) {
      careState.sickGroupId = assignSickGroup(next, catalog, classe)
      push(events, {
        type: DOENCA_SINALIZADA,
        classe,
        grupoId: careState.sickGroupId,
      })
    }
    if (careState.neglectRounds < 3) careState.sickGroupId = null
  }

  // Resíduo: rodízio para a compostagem selada do inferior. A porta não
  // abre para descarte — quem a fechou foi Deus (Gn 7:16).
  inside.wasteLoad += 1
  if (effective.has(INSIDE_TASKS[4])) {
    const moved = min(inside.wasteLoad, 3)
    inside.wasteLoad -= moved
    inside.sealedCompostLoad += moved
    push(events, {
      type: "compostagem_selada",
      estado: inside.wasteLoad < 3 ? "em_dia" : "atrasada",
    })
  }
  if (effective.has(INSIDE_TASKS[5])) {
    inside.wasteLoad *= 0.7
    inside.sealedCompostLoad *= 0.85
  }

  // Família: refeição comum é cena e descanso, sem contador de fé.
  if (effective.has(INSIDE_TASKS[8])) {
    for (const person of inside.people) {
      person.rest = person.rest === EXHAUSTED ? TIRED : RESTED
    }
    push(events, { type: "refeicao_familia" })
  } else if (round === MIDDAY) {
    for (const person of inside.people) {
      if (person.rest === RESTED) person.rest = TIRED
    }
  }

  if (round === VIGIL) {
    const person = inside.people[inside.vigilIndex % len(inside.people)]
    inside.lastVigilId = person.id
    person.rest = person.rest === RESTED ? TIRED : EXHAUSTED
    inside.vigilIndex = (inside.vigilIndex + 1) % len(inside.people)
    push(events, { type: VIGIL, pessoaId: person.id })
  }

  const anyDisease = some(CARE_CLASSES, 
    (c) => inside.classes[c].neglectRounds >= 3 && !inside.classes[c].quarantined,
  )
  v.condition = max(
    conditionFloor(next.difficulty),
    min(100, v.condition + (anyDisease ? -0.5 : 0.2)),
  )
  inside.roundsCompleted += 1
  push(events, {
    type: RONDA_CONCLUIDA,
    ronda: round,
    dataInterna: insideCalendarLabel(v.day),
  })
  inside.currentRound = NEXT_ROUND[round]

  // Fim do dia jogável: o diário narra até o próximo dia representativo.
  if (round === VIGIL) {
    inside.playableDaysCompleted += 1
    const dates = playableDayDates(inside.playableDaysByPhase)
    const nextDate =
      find(dates, (d) => d > v.day) ?? VOYAGE_MILESTONES.earthDry
    const days = max0( nextDate - v.day)
    if (days > 0) {
      const from = insideCalendarLabel(v.day)
      const before = v.day
      const care =
        effective.has(SINAIS_E_QUARENTENA) || effective.has(INSIDE_TASKS[2])
      const defeated = consumeVoyageDays(next, days, care)
      push(events, {
        type: "passagem_de_tempo",
        de: from,
        para: insideCalendarLabel(v.day),
      })
      // Marco cruzado na passagem é evento real, mesmo se a
      // provisão acabou nela: a derrota vem depois do marco.
      push(events, ...milestoneEvents(before, v.day))
      if (defeated) push(events, { type: DEFEAT, motivo: FOME })
    }
  }

  return result(next, events)
}

/**
 * Estados nomeados da compostagem e da ração abstrata (Agente 3): o
 * HUD localiza pelo id estável, nunca pela frase PT — mudar a frase
 * do núcleo não quebra a tradução nem duplica o texto na UI.
 */
export type CompostState = "ok" | "late" | "dry"
export type CarnivoreRationState = "ok" | "low" | "empty"

const COMPOST_LABELS = textMap(
  "ok|compostagem selada em dia~late|limpeza atrasada; compostagem selada aguarda rodízio~dry|precisa de substrato seco sobre a compostagem selada",
) as Record<CompostState, string>
const CARNIVORE_LABELS = textMap(
  "ok|estoque abstrato suficiente, preparo fora de cena~low|estoque abstrato baixo, preparo fora de cena~empty|estoque abstrato esgotado",
) as Record<CarnivoreRationState, string>

export interface InsideSnapshot {
  fase: InsidePhase
  faseRotulo: string
  /** Data interna do relato; sem dias restantes, sem porcentagem do ano. */
  dataInterna: string
  ronda: InsideRound
  rondaRotulo: string
  prioridadesPorRonda: number
  objetivo: string
  classes: {
    id: CareClass
    rotulo: string
    sinal: CareSignal
    sinalRotulo: string
    grupoEmObservacao: string | null
  }[]
  familia: { id: string; nome: string; descanso: string }[]
  proximaVigilia: string
  /** Frase PT nomeada (compatibilidade) + id estável para localizar. */
  compostagem: string
  compostagemEstado: CompostState
  racaoCarnivoros: string
  racaoCarnivorosEstado: CarnivoreRationState
}

/** Leitura para HUD/cena: sinais e estados nomeados, nenhum medidor. */
export function insideSnapshot(state: GameState): InsideSnapshot | null {
  const v = state.voyage
  if (!v || v.exited) return null
  const inside = v.inside
  const phase = insidePhaseOfDay(v.day)
  const worst = map(CARE_CLASSES, (c) => inside.classes[c]).sort(
    (a, b) => b.neglectRounds - a.neglectRounds,
  )[0]
  const worstClass = find(CARE_CLASSES, (c) => inside.classes[c] === worst)!
  const objetivo =
    worst.neglectRounds >= 2
      ? `${INSIDE_ROUND_LABELS[inside.currentRound]}: ${CARE_CLASS_LABELS[worstClass]} — ${CARE_SIGNAL_LABELS[worst.signal]}.`
      : `${INSIDE_ROUND_LABELS[inside.currentRound]}: água, ração e sinais em dia.`
  const compostagemEstado: CompostState =
    inside.wasteLoad < 3 ? "ok" : inside.wasteLoad < 6 ? "late" : "dry"
  const racaoCarnivorosEstado: CarnivoreRationState =
    inside.carnivoreRationDays > 7
      ? "ok"
      : inside.carnivoreRationDays > 0
        ? "low"
        : "empty"
  return {
    fase: phase,
    faseRotulo: INSIDE_PHASE_LABELS[phase],
    dataInterna: insideCalendarLabel(v.day),
    ronda: inside.currentRound,
    rondaRotulo: INSIDE_ROUND_LABELS[inside.currentRound],
    prioridadesPorRonda: insideRoundCapacity(state),
    objetivo,
    classes: map(CARE_CLASSES, (classe) => ({
      id: classe,
      rotulo: CARE_CLASS_LABELS[classe],
      sinal: inside.classes[classe].signal,
      sinalRotulo: CARE_SIGNAL_LABELS[inside.classes[classe].signal],
      grupoEmObservacao: inside.classes[classe].quarantined
        ? inside.classes[classe].sickGroupId
        : null,
    })),
    familia: map(inside.people, (p) => ({
      id: p.id,
      nome: p.name,
      descanso: p.rest,
    })),
    proximaVigilia:
      inside.people[inside.vigilIndex % len(inside.people)]?.id ?? "noe",
    compostagem: COMPOST_LABELS[compostagemEstado],
    compostagemEstado,
    racaoCarnivoros: CARNIVORE_LABELS[racaoCarnivorosEstado],
    racaoCarnivorosEstado,
  }
}
