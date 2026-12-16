import { defaultCatalog, type GameCatalog } from "./catalog"
import { MODULE_KINDS } from "./catalog-data"
import { num, str, ceil, floor, max, max0, min, round, values, entries, fromEntries, setOf, split, isSet, len, has, filter, every, push, slice, some, map, reduce, or0, replace, flatMap } from "./rows"
import type { GameEvent } from "./actions"
import type { VoyageEvent } from "./voyage"
import {
  logisticsSnapshot,
  type LogisticsSnapshot,
} from "./logistics"
import {
  constructionFraction,
  defaultConfig,
  type GameConfig,
  embarkFraction,
  nextObjectiveRef,
  OBJECTIVE_TEXT,
  type ObjectiveTextId,
  phaseOf,
  preVoyage,
  VICTORY,
  HISTORIA,
  sealBlockers,
  type SealBlocker,
  stageProgress,
  type GamePhase,
  type GameState,
} from "./state"
import {
  insideSnapshot,
  VOYAGE_MILESTONES,
  type InsideEvent,
  type InsideSnapshot,
} from "./year-inside"
import { audioSnapshot, type AudioSnapshot } from "./audio-events"
import { textMap } from "./rows"

export type { AudioSnapshot }

export type { InsideSnapshot, LogisticsSnapshot, SealBlocker }

// Contrato de integração estável (rodada 4): cena, HUD, códice e
// conquistas consomem SÓ isto + eventos das ações. IDs abaixo são
// estáveis: renomear quebra save de perfil/conquista/códice — adicionar
// é livre, remover/renomear exige migração registrada em docs/GAMEPLAY.md.

export const INTEGRATION_CONTRACT_VERSION = 1

export interface ObjectiveSnapshot {
  /** ID estável do objetivo (HUD/tutorial/códice). */
  id: string
  phase: GamePhase
  /** Texto legível (nextObjective); ID é a chave, texto pode mudar. */
  text: string
  /** Qual objetivo vale, para a UI traduzir (aditivo, Agente 3). */
  textId: ObjectiveTextId
  /** Grupos que faltam embarcar, só no objetivo de embarque. */
  textRemaining?: number
  constructionFraction: number
  embarkFraction: number
  foodDays: number
  voyageDay: number | null
  /** Segundos até o prazo; null no modo história (sem derrota). */
  deadlineRemainingSeconds: number | null
  /**
   * Ano dentro (rodada 5): data interna, ronda e sinais nomeados.
   * Sem dias restantes e sem contador de fé, por desenho.
   */
  inside: InsideSnapshot | null
  /**
   * Estações e transporte da obra (rodada 7, DECISOES 6–7 aprovadas):
   * estação vigente com efeitos e o salto logístico atual. Com os
   * sistemas desligados por config, season é null e o teto é trenó.
   */
  logistics: LogisticsSnapshot
  /**
   * Beat 7 — estoque (rodada 8): alimento, tulhas/depósitos e a
   * recusa de selagem subabastecido, fechados no contrato. Null na
   * viagem/epílogo, quando reunir alimento já não é ação do núcleo.
   */
  stock: StockSnapshot | null
  /**
   * Áudio por beat (rodada 9): loops vigentes e janelas diegéticas
   * condicionais derivados do beat real. O núcleo não produz som;
   * cues one-shot nascem dos eventos (audioCuesForEvents), nunca da
   * transição de beat — ver src/game/audio-events.ts.
   */
  audio: AudioSnapshot
}

/** Meta do beat 7: provisão do ano inteiro dentro (Gn 6:21; ~370 dias). */
export const STOCK_TARGET_FOOD_DAYS = VOYAGE_MILESTONES.earthDry

// Varreduras dos módulos (beat, conquistas e estatísticas liam o
// mesmo progresso à mão): obra começada é módulo pronto, trabalhado
// ou com material entregue — mesma leitura nos três lugares.
const moduleProgress = (state: GameState) => values(state.modules)
const anyModuleDone = (state: GameState) =>
  some(moduleProgress(state), (m) => m.done)
const anyModuleStarted = (state: GameState) =>
  some(moduleProgress(state), 
    (m) =>
      m.done ||
      m.workedSeconds ||
      some(values(m.delivered), (v) => or0(v) > 0),
  )

export interface StockSnapshot {
  beat: 7
  /** Dias de provisão armazenados (unidade abstrata, Gn 6:21). */
  foodDays: number
  /** Mínimo para a família aceitar selar (config.minFoodDaysToSeal). */
  minFoodDaysToSeal: number
  /** Segundos por dia de provisão reunido (config; estação à parte). */
  gatherSeconds: number
  /** Meta do ano inteiro; selar no mínimo é permitido, mas aperta. */
  targetFoodDays: number
  missingToSealDays: number
  missingToTargetDays: number
  fractionToSeal: number
  fractionToTarget: number
  /** Tulhas/depósitos e alojamentos (módulos storage_accommodation). */
  storage: { done: number; total: number; fraction: number; ready: boolean }
  /**
   * Subestoque abstrato da ração dos carnívoros (~15% da provisão,
   * fora de cena, origem não afirmada — decisão aprovada). Antes de
   * selar é estimativa sobre o armazenado; na viagem, o valor real.
   */
  carnivoreRationDaysEstimate: number
  /** Alimento alcança o mínimo de selagem (obra/embarque à parte). */
  foodReadyToSeal: boolean
  /** Beat 7 fechado: meta do ano + tulhas prontas. */
  beatComplete: boolean
  /** Bloqueios de selagem na ordem da recusa de sealArk. */
  sealBlockers: SealBlocker[]
  /** Selar agora passaria (sem bloqueios e jogo em andamento). */
  readyToSeal: boolean
}

export function stockSnapshot(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
  config: GameConfig = defaultConfig,
): StockSnapshot | null {
  if (!preVoyage(state)) return null
  const storageModules = filter(catalog.modules, 
    (m) => m.kind === "storage_accommodation",
  )
  const storageTotal = len(storageModules)
  const storageDone = len(filter(storageModules, 
    (m) => state.modules[m.id]?.done,
  ))
  // Mínimo de selagem uma vez só (enxugar JS): mesmo valor.
  const minFoodDaysToSeal = config.minFoodDaysToSeal
  const blockers = sealBlockers(state, catalog, minFoodDaysToSeal)
  const foodDays = max0( state.foodDays)
  return {
    beat: 7,
    foodDays,
    minFoodDaysToSeal,
    gatherSeconds: config.foodSecondsPerDayProvision,
    targetFoodDays: STOCK_TARGET_FOOD_DAYS,
    missingToSealDays: max0( ceil(minFoodDaysToSeal - foodDays)),
    missingToTargetDays: max0( ceil(STOCK_TARGET_FOOD_DAYS - foodDays)),
    fractionToSeal: min(1, foodDays / minFoodDaysToSeal),
    fractionToTarget: min(1, foodDays / STOCK_TARGET_FOOD_DAYS),
    storage: {
      done: storageDone,
      total: storageTotal,
      fraction:
        !storageTotal ? 1 : storageDone / storageTotal,
      ready: storageDone >= storageTotal,
    },
    carnivoreRationDaysEstimate: round(foodDays * 0.15 * 10) / 10,
    foodReadyToSeal: foodDays >= minFoodDaysToSeal,
    beatComplete:
      foodDays >= STOCK_TARGET_FOOD_DAYS && storageDone >= storageTotal,
    sealBlockers: blockers,
    readyToSeal: !len(blockers),
  }
}

const OBJECTIVE_BY_PHASE = textMap(
  "preparacao|preparar-canteiro~casco|erguer-casco~pavimentos|completar-pavimentos~fechamento|fechar-arca~interior|montar-recintos~embarque|embarcar-animais~viagem|cuidar-na-viagem~epilogo|altar-e-alianca~selada|alianca-feita~prazo_esgotado|obra-nao-pronta",
) as Record<GamePhase, string>

export function objectiveSnapshot(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
  // Prazo explícito é compatibilidade do contrato; sem ele vale o
  // da config (o padrão embutido de 24 h ignorava config própria).
  deadlineSeconds?: number,
  config: GameConfig = defaultConfig,
): ObjectiveSnapshot {
  const phase = phaseOf(state, catalog)
  const ref = nextObjectiveRef(state, catalog)
  return {
    id: OBJECTIVE_BY_PHASE[phase],
    phase,
    // Texto do ref já calculado (enxugar JS): nextObjective
    // recomputava fase e objetivo só para montar esta frase.
    text: replace(OBJECTIVE_TEXT[ref.id], 
      "{remaining}",
      str(ref.remaining ?? ""),
    ),
    textId: ref.id,
    textRemaining: ref.remaining,
    constructionFraction: constructionFraction(state, catalog),
    embarkFraction: embarkFraction(state, catalog),
    foodDays: state.foodDays,
    voyageDay: state.voyage?.day ?? null,
    deadlineRemainingSeconds:
      state.difficulty === HISTORIA
        ? null
        : max0( (deadlineSeconds ?? config.deadlineSeconds) - state.elapsedSeconds),
    inside: insideSnapshot(state),
    logistics: logisticsSnapshot(state, config),
    stock: stockSnapshot(state, catalog, config),
    audio: audioSnapshot(beatOf(state, catalog, config)),
  }
}

/**
 * Beat narrativo alcançado (1..19, NARRATIVA §3): derivado do estado,
 * sem regredir nos beats de alimento (7/9) já registrados em maxBeat
 * quando escambo/ajuda/carro gastaram a provisão. Códice e diário
 * desbloqueiam por beat alcançado; retroativo para save antigo.
 */
export function beatOf(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
  config: GameConfig = defaultConfig,
): number {
  return max(derivedBeatOf(state, catalog, config), min(or0(state.maxBeat), 9))
}

function derivedBeatOf(
  state: GameState,
  catalog: GameCatalog,
  config: GameConfig,
): number {
  const v = state.voyage
  if (state.status === VICTORY || v?.covenant) return 19
  if (v) {
    if (len(v.offeredGroups)) return 18
    if (v.altarBuilt) return 17
    if (v.exited) return 16
    if (v.day >= 314) return 15
    if (v.windowOpen || isSet(v.ravenSentDay)) return 14
    if (v.day >= 223) return 13
    if (v.day >= 150) return 12
    return 11
  }
  // Beat 9 (última chamada/família pronta) antes da porta fechada (10):
  // todos os grupos dentro e estoque ao menos no mínimo de selagem.
  const embarked = len(state.embarkedGroups)
  if (
    embarked &&
    embarked >= len(catalog.animalGroups) &&
    state.foodDays >= config.minFoodDaysToSeal
  ) return 9
  if (embarked) return 8
  if (state.foodDays) return 7
  if (state.modules["PORTA"]?.done) return 6
  if (stageProgress(state, catalog, 4).fraction >= 1) return 5
  if (stageProgress(state, catalog, 2).fraction) return 4
  if (anyModuleDone(state) || state.treesStanding < catalog.treeCount) return 3
  // Beat 2 (o chamado) quando a obra começa a sair do papel.
  if (anyModuleStarted(state)) return 2
  return 1
}

/**
 * Verbetes do códice por beat (IDs de docs/CODICE.md, estáveis).
 * Prefixo codificado numa letra (enxugar JS, Agente 3): m=mundo-,
 * c=construcao-, p=personagem-, a=animais-, t=tempo-, l=alianca-,
 * j=jogo-. O export reconstrói os mesmos IDs.
 */
const CODEX_PREFIXES: Record<string, string> = {
  m: "mundo-", c: "construcao-", p: "personagem-", a: "animais-",
  t: "tempo-", l: "alianca-", j: "jogo-",
}
export const CODEX_BY_BEAT: Record<number, string[]> = fromEntries(
  entries({
    1: "msociedade,moficios,mlongevidade,mfilhos-de-deus,jreconstrucao",
    2: "ctevah,ccovado,pnoe,pemzara",
    3: "cgofer,psem,psedeqetelebab,pcam,pnaeltamauk,pjafe,padataneses",
    4: "ccompartimentos,mpregacao",
    5: "ctsohar,cpavimentos",
    6: "cbetume,cporta",
    7: "aalimento",
    8: "atipos,alimpos,asete-pares,avinda",
    10: "tcronologia",
    11: "maguas,tquarenta-dias",
    12: "mararate",
    13: "tespera",
    14: "acorvo-pomba",
    17: "laltar",
    18: "lbencao,larco",
    19: "lvinha",
  }).map(([beat, ids]) => [
    beat,
    map(split(ids, ","), (id) => CODEX_PREFIXES[id[0]] + slice(id, 1)),
  ]),
)

export function codexUnlocks(state: GameState, catalog: GameCatalog = defaultCatalog): string[] {
  const beat = beatOf(state, catalog)
  return flatMap(
    filter(entries(CODEX_BY_BEAT), ([b]) => num(b) <= beat),
    ([, ids]) => ids,
  )
}

/**
 * Conquistas Steam definidas em desktop/steam/achievements.cjs (32):
 * o núcleo emite as 29 deriváveis do estado; as 3 do códice são do
 * perfil de leitura da UI. Quem chama a ponte é a plataforma.
 */

// Rodada 8: as 14 que estavam "pendente" no desktop entraram; restam
// fora só as 3 do códice. Arco/aliança (beat 18) e epílogo (19) sem
// conquista, por desenho. Ids em string (enxugar JS), na ordem de
// desktop/steam/achievements.cjs.
export const ACHIEVEMENT_IDS = ["mundo_antes_das_aguas", "o_chamado", "primeira_tabua", "casco_e_compartimentos", "pavimento_inferior", "pavimento_intermediario", "pavimento_superior", "faixa_de_luz", "cobertura_fechada", "betume_dentro_e_fora", "porta_aberta", "arca_completa", "estoque_para_um_ano", "primeiro_par", "grandes_mamiferos", "viveiros_cheios", "pequenos_alojados", "todos_os_grupos", "mil_e_oitenta", "oito_pessoas", "porta_fechada", "primeiro_dia_chuva", "quarenta_dias", "repouso_nos_montes", "primeiros_cumes", "ramo_de_oliveira", "cobertura_removida", "terra_seca", "o_altar"] as const

export type AchievementId = (typeof ACHIEVEMENT_IDS)[number]

/** Conquistas deriváveis do estado (retroativas, sem depender de evento). */
/** Módulos dos kinds todos prontos (enxugar JS): régua única. */
function kindsDone(state: GameState, catalog: GameCatalog, kinds: string[]) {
  const mods = filter(catalog.modules, (m) => has(kinds, m.kind))
  return len(mods) && every(mods, (m) => state.modules[m.id]?.done)
}

/**
 * Pavimentos prontos por piso (inferior/médio/superior): a etapa 4
 * junta piso médio + superior e a 3 mistura quadros com o inferior,
 * então conquista/stat de pavimento lê o piso, não a etapa agregada
 * (antes médio e superior só emitiam juntos, no fim da etapa 4).
 */
function floorsDone(state: GameState, catalog: GameCatalog): boolean[] {
  // Pisos são MODULE_KINDS[2..4] (ordem do catálogo, enxugar JS).
  return map(slice(MODULE_KINDS, 2, 5), (kind) =>
    !!kindsDone(state, catalog, [kind]),
  )
}

export function achievementUnlocks(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
): AchievementId[] {
  const out: AchievementId[] = []
  // Emissão por índice uma vez só (enxugar JS): mesma ordem/ids.
  const unlock = (...indexes: number[]) =>
    push(out, ...map(indexes, (i) => ACHIEVEMENT_IDS[i]))
  const done = (id: string) => !!state.modules[id]?.done
  const floors = floorsDone(state, catalog)
  // Prólogo/chamado: andar pelo mundo (tempo de jogo) e a obra sair
  // do papel (material entregue ou trabalho aplicado).
  if (state.elapsedSeconds) unlock(0)
  if (anyModuleStarted(state) || state.treesStanding < catalog.treeCount) {
    unlock(1)
  }
  if (anyModuleDone(state)) unlock(2)
  if (kindsDone(state, catalog, ["hull_base", "structural_frame", "hull_side", "hull_end"])) {
    unlock(3)
  }
  map(floors, (f, i) => f && unlock(4 + i))
  // Tsohar: faixa de luz sob a cobertura — piso superior pronto e a
  // cobertura começando a fechar sobre ela (Gn 6:16).
  if (floors[2] && some(catalog.modules, (m) => m.kind === "roof" && done(m.id))) {
    unlock(7)
  }
  if (kindsDone(state, catalog, ["roof"])) unlock(8)
  // Betume por dentro e por fora: todo módulo com betume na receita.
  const pitchModules = filter(catalog.modules, (m) => or0(m.recipe.betume) > 0)
  if (len(pitchModules) && every(pitchModules, (m) => done(m.id))) {
    unlock(9)
  }
  if (constructionFraction(state, catalog) >= 1) unlock(11)
  // Beat 7 fechado no alimento: meta do ano inteiro (370 dias). O
  // pico registrado mantém a conquista depois de gastar provisão.
  if (
    max(state.foodDays, or0(state.voyage?.foodDaysAtSeal), or0(state.maxFoodDays)) >=
    STOCK_TARGET_FOOD_DAYS
  ) unlock(12)
  if (len(state.embarkedGroups)) unlock(13)
  const embarked = setOf(state.embarkedGroups)
  const allOf = (pred: (g: GameCatalog["animalGroups"][number]) => boolean) => {
    const groups = filter(catalog.animalGroups, pred)
    return len(groups) && every(groups, (g) => embarked.has(g.id))
  }
  if (allOf((g) => g.deck === 1)) unlock(14)
  if (allOf((g) => g.animalClass === "ave")) unlock(15)
  if (allOf((g) => g.deck === 3 && g.animalClass === "casal")) unlock(16)
  if (embarkFraction(state, catalog) >= 1) unlock(17, 18)
  if (state.doorOpen || state.doorOpened || state.voyage) unlock(10)
  const v = state.voyage
  if (v) {
    // Os oito dentro (Gn 7:13) e a porta fechada por Deus (Gn 7:16).
    unlock(19, 20, 21)
    // Marco -> conquista uma vez só (enxugar JS): mesma régua/dias.
    for (const [idx, marco] of [
      [22, "rainEnds"],
      [23, "watersPrevail"],
      [24, "mountainTops"],
      [26, "groundDrySurface"],
    ] as const)
      if (v.day >= VOYAGE_MILESTONES[marco]) unlock(idx)
    if (v.oliveLeaf) unlock(25)
    if (v.exited) unlock(27)
    if (v.altarBuilt) unlock(28)
  }
  return out
}

/** Estatísticas Steam (IDs de desktop/steam/achievements.cjs). */
export function statsSnapshot(
  state: GameState,
  catalog: GameCatalog = defaultCatalog,
): Record<string, number> {
  const embarkedIndividuals = reduce(
    filter(catalog.animalGroups, (g) => has(state.embarkedGroups, g.id)),
    (sum, g) => sum + g.quantity,
    0,
  )
  const v = state.voyage
  const embarkedCount = len(state.embarkedGroups)
  return {
    // Obra para no selamento; o relógio segue p/ tempo_de_jogo_min.
    dias_de_obra: floor((v?.elapsedAtSeal ?? state.elapsedSeconds) / 3600),
    pecas_colocadas: len(filter(moduleProgress(state), (m) => m.done)),
    pavimentos_concluidos: len(filter(floorsDone(state, catalog), (f) => f)),
    grupos_alojados: embarkedCount,
    animais_embarcados: embarkedIndividuals,
    // Rodada 8: stats que estavam "pendente" no desktop e derivam do
    // estado. verbetes_codice_lidos segue da UI (perfil de leitura).
    grupos_soltos: v?.exited ? embarkedCount : 0,
    dias_dentro_da_arca: or0(v?.day),
    beats_concluidos: max0( beatOf(state, catalog) - 1),
    tempo_de_jogo_min: floor(state.elapsedSeconds / 60),
  }
}

export type AnyGameEvent = GameEvent | VoyageEvent | InsideEvent

/**
 * Tipos de evento estáveis do contrato (cena/HUD/som assinam estes).
 * String delimitada (enxugar JS, Agente 3); o export é o mesmo array,
 * na mesma ordem: obra, viagem, ano dentro (rodada 5) e
 * estações/transporte (rodada 7).
 */
export const EVENT_TYPES: readonly string[] = (
  "ordem_atribuida pressao_prazo arvore_derrubada betume_coletado " +
  "depositado material_entregue modulo_concluido porta_aberta " +
  "porta_fechada grupo_embarcado viagem_iniciada vitoria derrota " +
  "vizinhos_advertidos troca_feita evento_sociedade ajuda_aceita " +
  "ajuda_recusada ajudante_depositou ajudante_entregou " +
  "alimento_armazenado marco_viagem racao_definida janela_aberta " +
  "corvo_enviado pomba_enviada saiu_da_arca altar_erguido " +
  "holocausto_oferecido alianca ronda_concluida tarefa_fora_de_hora " +
  "sinal_cuidado doenca_sinalizada quarentena_iniciada recuperacao " +
  "compostagem_selada refeicao_familia vigilia passagem_de_tempo " +
  "estacao_mudou transporte_adquirido carro_atolado carro_desatolado"
).split(" ")
