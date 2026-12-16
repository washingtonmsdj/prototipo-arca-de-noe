import {
  defaultCatalog,
  RESOURCES,
  zeroResources,
  type GameCatalog,
  type ModuleDef,
  type Recipe,
  type ResourceId,
} from "./catalog"
import { str, ceil, floor, max0, round, rowMap, textMap, entries, values, fromEntries, split, len, has, filter, map, find, every, push, some, or0, replace } from "./rows"

// Núcleo de gameplay sem dependência de render: estado puro e serializável.
// A cena (rodada 2) lê este estado e despacha ações de `actions.ts`.

export interface GameConfig {
  /** Prazo total da obra, em segundos de tempo de jogo. Esgotou = derrota. */
  deadlineSeconds: number
  /** Capacidade de carga do jogador (transporte coleta -> estoque do canteiro). */
  carryCapacity: number
  /** Madeira obtida por árvore derrubada no canteiro. */
  woodPerTree: number
  /** Tempo de jogo para derrubar e desgalhar uma árvore. */
  harvestSeconds: number
  /** Tempo de jogo para coletar uma unidade de betume. */
  pitchSecondsPerUnit: number
  /** Tempo de jogo por indivíduo embarcado (conduzir até o recinto). */
  embarkSecondsPerIndividual: number
  /** Capacidade de carga de cada ajudante da família. */
  helperCarryCapacity: number
  /** Tempo de uma viagem de transporte do ajudante (coleta->estoque ou estoque->módulo). */
  helperTransportSeconds: number
  /** Unidades de betume por viagem de coleta do ajudante. */
  helperPitchBatch: number
  /**
   * Segundos de jogo para reunir 1 dia de provisão (alimento de todos,
   * Gn 6:21). [especulação/balanceamento] o texto manda armazenar, não
   * quantifica; a unidade abstrata é "dia de provisão da arca inteira".
   */
  foodSecondsPerDayProvision: number
  /** Dias de provisão mínimos para selar (abaixo disso a família recusa). */
  minFoodDaysToSeal: number
  /** Tempo de advertir os vizinhos (pregação, 2Pe 2:5): trade-off de obra. */
  preachSeconds: number
  /** Tempo de uma troca com vizinhos (sem moeda; escambo). */
  tradeSeconds: number
  /**
   * Dias jogáveis representativos do ano dentro, por fase (ANO-DENTRO §1).
   * [especulação/balanceamento] comprime os ~370 dias do relato sem mudar
   * os marcos; história comprime mais que padrão (recomendação aprovada).
   */
  insidePlayableDays: Record<InsidePhase, number>
  /** Prioridades que a família cobre numa ronda diurna. */
  insideRoundCapacity: number
  /**
   * Estações com efeito mecânico leve (DECISOES pergunta 6, aprovada 2026-12-15): false = só visual, números neutros das rodadas 1–6.
   */
  seasonsEnabled: boolean
  /** Segundos de jogo por ciclo anual comprimido da obra [especulação]. */
  seasonCycleSeconds: number
  /** Estação em que a obra começa. */
  seasonStart: Season
  /**
   * Carro de bois jogável (DECISOES pergunta 7, aprovada 2026-12-15):
   * false = teto em trenó/jumento (opção B), sem salto logístico.
   */
  oxCartEnabled: boolean
  /** Fração da obra que libera trenó/jumento e depois o carro. */
  sledDonkeyUnlockFraction: number
  oxCartUnlockFraction: number
  /** Custos de construir o equipamento [especulação de balanceamento]. */
  sledDonkeyCostWood: number
  sledDonkeySeconds: number
  oxCartCostWood: number
  oxCartCostPitch: number
  oxCartBuildSeconds: number
  /** Obter o carro por troca: dias de provisão pagos à aldeia. */
  oxCartTradeFoodDays: number
  /** Capacidade e duração da viagem de cada transporte. */
  sledDonkeyCapacity: number
  sledDonkeyTransportSeconds: number
  oxCartCapacity: number
  oxCartTransportSeconds: number
  /** Desatolar o carro da lama e lama acumulada até atolar. */
  oxCartUnstickSeconds: number
  oxCartMudThreshold: number
}

/** Estações do ano do vale (MUNDO §6): duas marcadas + transições. */
export type Season = "verao" | "primeiras_chuvas" | "inverno" | "primavera"
/** Primeiras chuvas (enxugar JS): literal uma vez só. */
export const FIRST_RAINS = "primeiras_chuvas" as const

/** Progressão de transporte da obra (OFICIOS §6) [inferência/especulação]. */
export type TransportTier = "ombro" | "treno_jumento" | "carro_bois"
/** Tiers com equipamento (enxugar JS): literal uma vez só, como PLAYING. */
export const SLED_DONKEY: TransportTier = "treno_jumento"
export const OX_CART: TransportTier = "carro_bois"
export const SHOULDER: TransportTier = "ombro"
/** Estado do carro (enxugar JS): literal uma vez só, como os tiers. */
export const CART_UNAVAILABLE = "indisponivel" as const
export const CART_READY = "pronto" as const
export const CART_STUCK = "atolado" as const

export interface LogisticsState {
  transportTier: TransportTier
  oxCartStatus: "indisponivel" | "pronto" | "atolado"
  /** Lama acumulada nas trilhas molhadas; zera ao desatolar/secar. */
  mudLoad: number
  cartTrips: number
  cartStuckCount: number
  /** Contador determinístico de viagens de entrega (métrica/eventos). */
  nextTripId: number
  /** Última estação anunciada ao jogador (evento de virada). */
  lastSeason: Season
}

export function createLogistics(): LogisticsState {
  return {
    transportTier: SHOULDER,
    oxCartStatus: CART_UNAVAILABLE,
    mudLoad: 0,
    cartTrips: 0,
    cartStuckCount: 0,
    nextTripId: 1,
    lastSeason: FIRST_RAINS,
  }
}

/** Fases jogáveis do ano dentro (marcos T, compressão E; ANO-DENTRO §1). */
export type InsidePhase =
  | "chuva" // Gn 7:12 — 40 dias
  | "aguas_prevalecem" // Gn 7:24 — até o repouso (8:4)
  | "repouso_e_baixa" // Gn 8:1-5 — vento, baixa, cumes
  | "aves" // Gn 8:6-12 — abertura (challon), corvo e pomba
  | "cobertura_e_espera" // Gn 8:13-17 — luz plena e espera da ordem

const insideDays = (rows: string) =>
  rowMap(rows, fields => +fields[1]) as Record<InsidePhase, number>

export const HISTORIA_INSIDE_DAYS = insideDays(
  "chuva|3~aguas_prevalecem|3~repouso_e_baixa|3~aves|3~cobertura_e_espera|2",
)

export const PADRAO_INSIDE_DAYS = insideDays(
  "chuva|4~aguas_prevalecem|5~repouso_e_baixa|4~aves|4~cobertura_e_espera|3",
)

/**
 * Modos de dificuldade (NARRATIVA §5.10, recomendações aprovadas pelo dono):
 * "historia" é o padrão — sem derrota por prazo nem por fome e sem morte
 * de grupo; o texto não apresenta Noé falhando. "padrao" mantém prazo,
 * pressão e derrota como desafio opcional. Economia da obra é a mesma;
 * muda a consequência de estourar prazo/provisão e o comprimento do ano
 * dentro (história comprime mais, rodada 5).
 */
export type Difficulty = "historia" | "padrao"
/** Modos (enxugar JS): literal uma vez só, como PLAYING. */
export const HISTORIA = "historia" as const
export const PADRAO = "padrao" as const

export function configForDifficulty(
  difficulty: Difficulty,
  base: GameConfig = defaultConfig,
): GameConfig {
  // Padrão pressiona pelo ano mais longo e pela fome, não por tirar
  // mãos da família: capacidade de ronda é a mesma nos dois modos.
  return {
    ...base,
    insidePlayableDays: {
      ...(difficulty === HISTORIA ? HISTORIA_INSIDE_DAYS : PADRAO_INSIDE_DAYS),
    },
    insideRoundCapacity: 4,
  }
}

export const defaultConfig: GameConfig = {
  // 24 h de tempo de jogo. Rodada 1 tinha 40 h (pensado para o jogador
  // solo, ~45 h de tarefas em sequência); a simulação com a família
  // (simulateBalance) vence em ~19,5 h, então 24 h mantém folga de ~23%
  // para um jogador menos ótimo que a política e faz a pressão do prazo
  // existir de verdade. Balanceamento placeholder, ajustável.
  deadlineSeconds: 24 * 3600,
  carryCapacity: 20,
  // 190 árvores x 16 = 3.040 de madeira disponíveis contra ~2.450 de custo
  // total das receitas: a floresta do canteiro basta, sem sobra infinita.
  woodPerTree: 16,
  harvestSeconds: 180,
  pitchSecondsPerUnit: 60,
  embarkSecondsPerIndividual: 30,
  helperCarryCapacity: 16,
  helperTransportSeconds: 90,
  helperPitchBatch: 8,
  foodSecondsPerDayProvision: 20,
  minFoodDaysToSeal: 180,
  preachSeconds: 1800,
  tradeSeconds: 600,
  // Padrão = modo história (o padrão do jogo); configForDifficulty troca.
  insidePlayableDays: { ...HISTORIA_INSIDE_DAYS },
  insideRoundCapacity: 4,
  // Decidido (DECISOES 6 e 7 aprovadas em 2026-12-15): ligado por
  // padrão; desligar só para teste devolve o balanceamento anterior.
  seasonsEnabled: true,
  seasonCycleSeconds: 8 * 3600,
  seasonStart: FIRST_RAINS,
  oxCartEnabled: true,
  sledDonkeyUnlockFraction: 0.1,
  oxCartUnlockFraction: 0.2,
  sledDonkeyCostWood: 8,
  sledDonkeySeconds: 450,
  oxCartCostWood: 24,
  oxCartCostPitch: 2,
  oxCartBuildSeconds: 900,
  oxCartTradeFoodDays: 12,
  sledDonkeyCapacity: 20,
  sledDonkeyTransportSeconds: 105,
  oxCartCapacity: 64,
  oxCartTransportSeconds: 105,
  oxCartUnstickSeconds: 480,
  oxCartMudThreshold: 6,
}

export type GameStatus = "em_andamento" | "vitoria" | "derrota"

/** Status em curso (Agente 3, enxugar JS): literal mora uma vez só. */
export const PLAYING: GameStatus = "em_andamento"
/** Antes de selar e em curso (enxugar JS): guarda única dos painéis/estoque. */
export const preVoyage = (s: GameState) => !s.voyage && s.status === PLAYING
/** Vitória/derrota (enxugar JS): literal uma vez só, como PLAYING. */
export const VICTORY = "vitoria" as const
export const DEFEAT = "derrota" as const

/** Piso da condição: história não derrota por fome (enxugar JS). */
export const conditionFloor = (d: Difficulty) => (d === HISTORIA ? 5 : 0)

/** Frações do prazo que disparam aviso de pressão (chuva se aproximando). */
export const PRESSURE_THRESHOLDS = [0.5, 0.75, 0.9]

/** Fases da obra, derivadas do progresso (etapas 1-6 do brief + embarque). */
export type GamePhase =
  | "preparacao" // etapa 1: terreno e berços temporários
  | "casco" // etapas 2-3: base, armações e piso inferior
  | "pavimentos" // etapa 4: pisos intermediário/superior e rampas
  | "fechamento" // etapa 5: laterais, extremidades, porta e cobertura
  | "interior" // etapa 6: recintos, depósitos e alojamentos
  | "embarque" // obra completa, animais entrando
  | "viagem" // dilúvio: chuva, águas, espera, corvo e pomba (Gn 7-8)
  | "epilogo" // saída, altar e aliança (Gn 8:15-9:17)
  | "selada" // aliança feita: vitória
  | "prazo_esgotado" // derrota

/** Fases/códigos/eventos repetidos (enxugar JS): literal uma vez só. */
export const INTERIOR = "interior" as const
export const EMBARQUE = "embarque" as const
export const VIAGEM = "viagem" as const
export const EPILOGO = "epilogo" as const
export const SELADA = "selada" as const
export const PRAZO_ESGOTADO = "prazo_esgotado" as const
export const FOME = "fome" as const
export const ALIMENTO_INSUFICIENTE = "alimento_insuficiente" as const
export const ESTOQUE_INSUFICIENTE = "estoque_insuficiente" as const
export const MODULO_CONCLUIDO = "modulo_concluido" as const
export const ESTACAO_MUDOU = "estacao_mudou" as const
export const PRESSAO_PRAZO = "pressao_prazo" as const
export const RONDA_CONCLUIDA = "ronda_concluida" as const

export interface ModuleProgress {
  /** Materiais já entregues ao módulo (ainda não consumidos pelo trabalho). */
  delivered: Recipe
  /** Segundos de trabalho já aplicados. */
  workedSeconds: number
  done: boolean
}

/** Ordens que o jogador pode dar a um ajudante da família. */
export type HelperOrder =
  | "ocioso"
  | "coletar_madeira"
  | "coletar_betume"
  | "transportar"
  | "trabalhar"

export type HelperPhase =
  | "ocioso"
  | "coletando"
  | "transportando"
  | "entregando"
  | "trabalhando"

/** Ordem/fase ociosa (enxugar JS): literal uma vez só, como PLAYING. */
export const IDLE: HelperOrder & HelperPhase = "ocioso"
/** Ordens do ajudante (enxugar JS): literal uma vez só, como IDLE. */
export const COLLECT_WOOD = "coletar_madeira" as const
export const COLLECT_PITCH = "coletar_betume" as const
export const TRANSPORT = "transportar" as const
export const WORK = "trabalhar" as const
/** Método de aquisição do carro (enxugar JS): literal uma vez só. */
export const BUILD = "construir" as const
/** Fases do ajudante (enxugar JS): literal uma vez só, como IDLE. */
export const COLLECTING: HelperPhase = "coletando"
export const DELIVERING: HelperPhase = "entregando"
export const WORKING: HelperPhase = "trabalhando"
export const TRANSPORTING: HelperPhase = "transportando"

export interface HelperState {
  id: string
  name: string
  /** Multiplicador de velocidade (1 = ritmo do jogador). */
  efficiency: number
  order: HelperOrder
  phase: HelperPhase
  carrying: Record<ResourceId, number>
  /** Módulo alvo quando entregando/trabalhando. */
  targetModuleId: string | null
  /** Recurso e quantidade reservados da tarefa em curso. */
  pendingResource: ResourceId | null
  pendingAmount: number
  /** Segundos de tempo de jogo restantes da tarefa em curso. */
  taskSecondsRemaining: number
  /** Equipamento reservado na tarefa em curso (um só por família). */
  transportTier: TransportTier | null
  /**
   * Rota de entrega do trenó/carro: uma viagem, vários módulos na trilha.
   * Sem isto a capacidade do carro não aparece, porque a receita de um
   * módulo só é pequena. Ombro entrega um módulo por viagem (lista vazia).
   */
  pendingDeliveries: { moduleId: string; resource: ResourceId; amount: number }[]
  /** ID determinístico da viagem de entrega em curso. */
  pendingTripId: number | null
}

/**
 * As 8 pessoas do conceito: Noé é o jogador; os outros 7 são ajudantes.
 * Eficiências são placeholder de balanceamento, não hierarquia de lore.
 */
// Tuplas [id, nome, eficiência] (enxugar JS): mesmos objetos.
export const familyRoster: { id: string; name: string; efficiency: number }[] = (
  [
    ["esposa", "Esposa de Noé", 0.95],
    ["sem", "Sem", 1.05],
    ["cam", "Cam", 1.0],
    ["jafe", "Jafé", 1.1],
    ["mulher-sem", "Mulher de Sem", 0.9],
    ["mulher-cam", "Mulher de Cam", 0.85],
    ["mulher-jafe", "Mulher de Jafé", 0.92],
  ] as const
).map(([id, name, efficiency]) => ({ id, name, efficiency }))

export function createHelpers(): HelperState[] {
  return map(familyRoster, (person) => ({
    ...person,
    order: IDLE,
    phase: IDLE,
    carrying: zeroResources(),
    targetModuleId: null,
    pendingResource: null,
    pendingAmount: 0,
    taskSecondsRemaining: 0,
    transportTier: null,
    pendingDeliveries: [],
    pendingTripId: null,
  }))
}

/** Ração diária da viagem: decisão do jogador onde o texto silencia. */
export type RationLevel = "racionada" | "normal" | "generosa"

/** Classes de cuidado do ano dentro (ANO-DENTRO §3) [inferência/especulação]. */
export type CareClass =
  | "grandes_herbivoros"
  | "rebanho_limpo"
  | "carnivoros"
  | "pequenos_mamiferos"
  | "aves"
  | "repteis_anfibios"
  | "insetos_invertebrados"

export const CARE_CLASSES = split("grandes_herbivoros rebanho_limpo carnivoros pequenos_mamiferos aves repteis_anfibios insetos_invertebrados", " ") as CareClass[]

/**
 * Sinal comportamental antes de número (ANO-DENTRO §3.8): a interface lê
 * isto, nunca uma porcentagem de felicidade/saúde por recinto.
 * Id interno legado "baia_umida" mantido por compatibilidade de save;
 * texto visível diz "recinto" (glossário, vigia AF1).
 */
export type CareSignal =
  | "calmos"
  | "inquietos"
  | "baia_umida"
  | "ar_pesado"
  | "nao_comeu"
  | "quieto_demais"
  | "sinal_de_doenca"
  | "em_quarentena"
  | "se_recuperando"

/** Sinais de cuidado (enxugar JS): literal uma vez só. */
export const CALM = "calmos" as const
export const QUARANTINE = "em_quarentena" as const
export const RECOVERING = "se_recuperando" as const

export interface ClassCareState {
  signal: CareSignal
  /** Rondas seguidas sem o cuidado de que a classe precisava (interno). */
  neglectRounds: number
  /** Grupo exceção nomeado quando há sinal de doença; nunca morre. */
  sickGroupId: string | null
  quarantined: boolean
  /** Rondas de cuidado em quarentena até recuperar (interno). */
  recoveryRounds: number
}

export type InsideRound = "amanhecer" | "meio_dia" | "entardecer" | "vigilia"
export type RestState = "descansado" | "cansado" | "exausto"
/** Amanhecer/descansado (enxugar JS): literal uma vez só, como IDLE. */
export const DAWN = "amanhecer" as const
export const RESTED = "descansado" as const
/** Rondas/descanso (enxugar JS): literal uma vez só, como DAWN. */
export const MIDDAY = "meio_dia" as const
export const EVENING = "entardecer" as const
export const VIGIL = "vigilia" as const
export const TIRED = "cansado" as const
export const EXHAUSTED = "exausto" as const

export interface InsidePersonState {
  id: string
  name: string
  rest: RestState
}

/**
 * O ano dentro jogável (ANO-DENTRO). Sem barra de dias restantes e sem
 * contador de fé: só data interna, ronda, sinais nomeados e descanso
 * nomeado. Números internos são balanceamento, não exibição.
 */
export interface YearInsideState {
  playableDaysByPhase: Record<InsidePhase, number>
  roundCapacity: number
  currentRound: InsideRound
  /** Dias jogáveis representativos já concluídos (não é progresso do ano). */
  playableDaysCompleted: number
  roundsCompleted: number
  classes: Record<CareClass, ClassCareState>
  /** Os oito, Noé incluído; vigília em rodízio. */
  people: InsidePersonState[]
  vigilIndex: number
  lastVigilId: string | null
  /**
   * Subestoque da ração dos carnívoros: abstrato e fora de cena
   * (recomendação aprovada; sem abate de embarcado, sem origem afirmada).
   */
  carnivoreRationDays: number
  /** Resíduo aguardando rodízio (interno; exibição é estado nomeado). */
  wasteLoad: number
  /** Compostagem selada no inferior; só esvazia na saída (Gn 7:16). */
  sealedCompostLoad: number
  compostSealed: boolean
}

export function createClassCare(): Record<CareClass, ClassCareState> {
  return fromEntries(
    map(CARE_CLASSES, (c) => [
      c,
      {
        signal: CALM,
        neglectRounds: 0,
        sickGroupId: null,
        quarantined: false,
        recoveryRounds: 0,
      },
    ]),
  ) as Record<CareClass, ClassCareState>
}

export function createYearInside(
  playableDaysByPhase: Record<InsidePhase, number> = HISTORIA_INSIDE_DAYS,
  roundCapacity = 4,
  carnivoreRationDays = 0,
): YearInsideState {
  return {
    playableDaysByPhase: { ...playableDaysByPhase },
    roundCapacity,
    currentRound: DAWN,
    playableDaysCompleted: 0,
    roundsCompleted: 0,
    classes: createClassCare(),
    people: [
      { id: "noe", name: "Noé", rest: RESTED },
      ...map(familyRoster, (p) => ({
        id: p.id,
        name: p.name,
        rest: RESTED,
      })),
    ],
    vigilIndex: 0,
    lastVigilId: null,
    carnivoreRationDays,
    wasteLoad: 0,
    sealedCompostLoad: 0,
    compostSealed: true,
  }
}

export function cloneYearInside(inside: YearInsideState): YearInsideState {
  return {
    ...inside,
    playableDaysByPhase: { ...inside.playableDaysByPhase },
    classes: fromEntries(
      map(entries(inside.classes), ([c, s]) => [c, { ...s }]),
    ) as Record<CareClass, ClassCareState>,
    people: map(inside.people, (p) => ({ ...p })),
  }
}

/**
 * Estado da viagem (Gn 7-8). [texto] marcos e ordem dos envios;
 * [inferência] dias decorridos de cada marco a partir das datas de
 * Gn 7:11/8:4/8:5/8:13/8:14; [especulação] condição/rações como mecânica.
 */
export interface VoyageState {
  /** Dias desde a entrada/selamento. */
  day: number
  /**
   * Provisão armazenada no selamento (beat 7): registro monotônico
   * para conquista/HUD não "desligarem" conforme o ano consome.
   * Save antigo sem o campo migra com a provisão atual (piso honesto).
   */
  foodDaysAtSeal: number
  /**
   * Relógio da obra no selamento: `dias_de_obra` para aqui — o tick
   * dentro da arca é tempo de jogo, não obra. Save antigo sem o
   * campo migra com o relógio da carga (piso honesto).
   */
  elapsedAtSeal?: number
  ration: RationLevel
  /** Condição de animais e família, 0..100. Zero = derrota por fome/penúria. */
  condition: number
  windowOpen: boolean
  ravenSentDay: number | null
  /** Dias de cada envio da pomba (até 3, Gn 8:8-12). */
  doveSendDays: number[]
  oliveLeaf: boolean
  doveDidNotReturn: boolean
  exited: boolean
  altarBuilt: boolean
  /** Grupos limpos dos quais saiu 1 indivíduo para o holocausto. */
  offeredGroups: string[]
  covenant: boolean
  /** Rotina do ano dentro: rondas, sinais, família, compostagem. */
  inside: YearInsideState
}

export function createVoyage(
  config: Pick<GameConfig, "insidePlayableDays" | "insideRoundCapacity"> = defaultConfig,
  foodDaysStored = 0,
  elapsedAtSeal?: number,
): VoyageState {
  return {
    day: 0, foodDaysAtSeal: foodDaysStored, elapsedAtSeal, ration: "normal", condition: 80, windowOpen: false,
    ravenSentDay: null, doveSendDays: [], oliveLeaf: false,
    doveDidNotReturn: false, exited: false, altarBuilt: false,
    offeredGroups: [], covenant: false,
    // ~15% da provisão é o subestoque abstrato dos carnívoros
    // [especulação de balanceamento; origem não afirmada].
    inside: createYearInside(
      config.insidePlayableDays,
      config.insideRoundCapacity,
      round(foodDaysStored * 0.15 * 10) / 10,
    ),
  }
}

/** Vizinhos da sociedade pré-dilúvio: figurantes com ofício, sem vilão. */
export interface NeighborState {
  /** Advertências ouvidas (pregação). NÃO é contador de conversão: ninguém
   * se converte nem entra na arca; muda só o tom da despedida. */
  warningsHeard: number
  tradesDone: number
}

export interface SocietyState {
  neighbors: Record<string, NeighborState>
  /** Eventos da sociedade já disparados (IDs estáveis de society.ts). */
  eventsSeen: string[]
  /** Oferta de ajuda temporária aguardando resposta, se houver. */
  pendingHelpOffer: string | null
}

export function createSociety(neighborIds: string[]): SocietyState {
  return {
    neighbors: fromEntries(
      map(neighborIds, (id) => [id, { warningsHeard: 0, tradesDone: 0 }]),
    ),
    eventsSeen: [],
    pendingHelpOffer: null,
  }
}

export interface GameState {
  version: 1
  status: GameStatus
  difficulty: Difficulty
  society: SocietyState
  /** Segundos de tempo de jogo decorridos desde o início da obra. */
  elapsedSeconds: number
  /** Árvores ainda de pé no canteiro. */
  treesStanding: number
  /** O que o jogador está carregando agora (transporte). */
  carrying: Record<ResourceId, number>
  /** Estoque no canteiro (oficina/estoque de madeira do terreno). */
  stockpile: Record<ResourceId, number>
  modules: Record<string, ModuleProgress>
  /** IDs dos grupos de animais já embarcados. */
  embarkedGroups: string[]
  doorOpen: boolean
  /** Dias de provisão armazenados na arca (Gn 6:21). */
  foodDays: number
  /**
   * Maior beat de alimento já alcançado (7 estoque / 9 última chamada).
   * Só esses dois derivam de foodDays, que escambo/ajuda/carro gastam:
   * sem o registro, gastar regredia o beat e a página do diário
   * "desescrevia" (stat beats_concluidos caía junto). Ausente em save
   * antigo; beatOf lê o máximo entre derivado e registrado.
   */
  maxBeat?: number
  /**
   * Porta já aberta alguma vez: a conquista porta_aberta deriva de
   * doorOpen, que fechar de novo antes de selar desfazia — conquista
   * alcançada não desabre. Ausente em save antigo (a carga deriva de
   * doorOpen vigente e exige a PORTA construída).
   */
  doorOpened?: boolean
  /**
   * Maior provisão já armazenada: a conquista estoque_para_um_ano
   * deriva de foodDays, que escambo/ajuda/carro gastam depois de a
   * meta do ano (370) ser alcançada. Registrado ao reunir e antes
   * de gastar (recordFoodBeat); ausente em save antigo.
   */
  maxFoodDays?: number
  /** Viagem do dilúvio; null até selar a arca. */
  voyage: VoyageState | null
  /** Ajudantes da família (7; Noé é o jogador). */
  helpers: HelperState[]
  /** Frações do prazo já avisadas (pressão), para não repetir evento. */
  pressureWarned: number[]
  /** Estações/transporte da obra (rodada 7, DECISOES 6–7 aprovadas). */
  logistics: LogisticsState
}

export function createGame(
  catalog: GameCatalog = defaultCatalog,
  _config: GameConfig = defaultConfig,
  options: { difficulty?: Difficulty; neighborIds?: string[] } = {},
): GameState {
  const modules: Record<string, ModuleProgress> = {}
  for (const m of catalog.modules) {
    modules[m.id] = { delivered: {}, workedSeconds: 0, done: false }
  }
  return {
    version: 1,
    status: PLAYING,
    difficulty: options.difficulty ?? HISTORIA,
    society: createSociety(options.neighborIds ?? DEFAULT_NEIGHBOR_IDS),
    elapsedSeconds: 0,
    treesStanding: catalog.treeCount,
    carrying: zeroResources(),
    stockpile: zeroResources(),
    modules,
    embarkedGroups: [],
    doorOpen: false,
    foodDays: 0,
    voyage: null,
    helpers: createHelpers(),
    pressureWarned: [],
    logistics: createLogistics(),
  }
}

/** IDs dos vizinhos; o elenco completo vive em society.ts. */
export const DEFAULT_NEIGHBOR_IDS = ["pastor", "musico", "ferreiro", "agricultor", "velho"]

export function cloneState(state: GameState): GameState {
  return {
    ...state,
    society: {
      ...state.society,
      neighbors: fromEntries(
        map(entries(state.society.neighbors), ([id, n]) => [id, { ...n }]),
      ),
      eventsSeen: [...state.society.eventsSeen],
    },
    carrying: { ...state.carrying },
    stockpile: { ...state.stockpile },
    modules: fromEntries(
      map(entries(state.modules), ([id, p]) => [
        id,
        { ...p, delivered: { ...p.delivered } },
      ]),
    ),
    embarkedGroups: [...state.embarkedGroups],
    voyage: state.voyage
      ? {
          ...state.voyage,
          doveSendDays: [...state.voyage.doveSendDays],
          offeredGroups: [...state.voyage.offeredGroups],
          inside: cloneYearInside(state.voyage.inside),
        }
      : null,
    helpers: map(state.helpers, (h) => ({
      ...h,
      carrying: { ...h.carrying },
      pendingDeliveries: map(h.pendingDeliveries, (d) => ({ ...d })),
    })),
    pressureWarned: [...state.pressureWarned],
    logistics: { ...state.logistics },
  }
}

/** Clone + eventos da ação (enxugar JS): mesmo par, uma vez só. */
export const begin = <E>(state: GameState): [GameState, E[]] => [
  cloneState(state),
  [],
]

// ---------------------------------------------------------------------------
// Seletores (leitura; usados pela UI/cena e pelos testes)
// ---------------------------------------------------------------------------

/** Estados de módulo do brief: bloqueado, disponível, em construção, concluído. */
export const BLOCKED = "bloqueado" as const
export type ModuleState = typeof BLOCKED | "disponivel" | "em_construcao" | "concluido"

export function moduleState(
  state: GameState,
  catalog: GameCatalog,
  moduleId: string,
): ModuleState {
  const def = find(catalog.modules, (m) => m.id === moduleId)
  const progress = state.modules[moduleId]
  if (!def || !progress) throw new Error(`Módulo desconhecido: ${moduleId}`)
  if (progress.done) return "concluido"
  const started =
    progress.workedSeconds ||
    some(values(progress.delivered), (v) => or0(v) > 0)
  if (started) return "em_construcao"
  const unblocked = every(def.requires, (req) => state.modules[req]?.done)
  return unblocked ? "disponivel" : BLOCKED
}

export function availableModules(state: GameState, catalog: GameCatalog): ModuleDef[] {
  return filter(catalog.modules, 
    (m) => moduleState(state, catalog, m.id) === "disponivel",
  )
}

/** Quanto ainda falta entregar de cada material para o módulo poder ser erguido. */
export function missingMaterials(
  state: GameState,
  def: ModuleDef,
): Record<ResourceId, number> {
  const delivered = state.modules[def.id]?.delivered ?? {}
  return fromEntries(
    map(RESOURCES, (r) => [r, max0( or0(def.recipe[r]) - or0(delivered[r]))]),
  ) as Record<ResourceId, number>
}

export function stageProgress(
  state: GameState,
  catalog: GameCatalog,
  stage: number,
): { done: number; total: number; fraction: number } {
  const inStage = filter(catalog.modules, (m) => m.stage === stage)
  const done = len(filter(inStage, (m) => state.modules[m.id]?.done))
  return {
    done,
    total: len(inStage),
    fraction: !len(inStage) ? 1 : done / len(inStage),
  }
}

export function constructionFraction(state: GameState, catalog: GameCatalog): number {
  if (!len(catalog.modules)) return 1
  const done = len(filter(catalog.modules, (m) => state.modules[m.id]?.done))
  return done / len(catalog.modules)
}

export function embarkFraction(state: GameState, catalog: GameCatalog): number {
  if (!len(catalog.animalGroups)) return 1
  return len(state.embarkedGroups) / len(catalog.animalGroups)
}

/**
 * Bloqueios da selagem (beat 7/10), na ordem em que `sealArk` recusa.
 * Fonte única da regra: a ação lança o primeiro bloqueio e o contrato
 * de integração expõe a lista inteira para HUD/cena — sem duplicar a
 * regra em dois lugares. Quem fecha a porta é Deus (Gn 7:16); selar
 * aqui é só o gatilho de estado, e subabastecido é recusado (Gn 6:21).
 */
export type SealBlockerCode =
  | "porta_nao_construida"
  | "animais_fora"
  | "obra_incompleta"
  | "alimento_insuficiente"

export interface SealBlocker {
  code: SealBlockerCode
  /** Texto legível (mesma mensagem da recusa em sealArk). */
  message: string
  /** Quantidade que falta (grupos, módulos ou dias de provisão). */
  missing: number
}

/** Pico de provisão armazenada (enxugar JS): régua única do registro. */
export function recordFoodPeak(state: GameState): void {
  if (state.foodDays > or0(state.maxFoodDays))
    state.maxFoodDays = state.foodDays
}

/**
 * Registra o beat de alimento vigente (7/9) e o pico de provisão
 * antes de uma ação gastar alimento (escambo, ajuda, carro por
 * troca): beat e conquista alcançados não regridem quando foodDays
 * cai — mesma régua de beatOf/achievementUnlocks (integration).
 */
export function recordFoodBeat(
  state: GameState,
  catalog: GameCatalog,
  config: GameConfig,
): void {
  recordFoodPeak(state)
  const beat =
    len(state.embarkedGroups) >= len(catalog.animalGroups) &&
    state.foodDays >= config.minFoodDaysToSeal
      ? 9
      : state.foodDays
        ? 7
        : 0
  if (beat > or0(state.maxBeat)) state.maxBeat = beat
}

export function sealBlockers(
  state: GameState,
  catalog: GameCatalog,
  minFoodDaysToSeal: number = defaultConfig.minFoodDaysToSeal,
): SealBlocker[] {
  const blockers: SealBlocker[] = []
  // Bloqueio uma vez só (enxugar JS): mesmos códigos/textos/ordem.
  const block = (code: SealBlockerCode, message: string, missing: number) =>
    push(blockers, { code, message, missing })
  if (!state.modules["PORTA"]?.done)
    block("porta_nao_construida", "A porta ainda não foi construída.", 1)
  const remaining = len(filter(catalog.animalGroups, 
    (g) => !has(state.embarkedGroups, g.id),
  ))
  if (remaining > 0)
    block(
      "animais_fora",
      `Ainda faltam ${remaining} grupos para embarcar.`,
      remaining,
    )
  const unfinished = len(filter(catalog.modules, 
    (m) => !state.modules[m.id]?.done,
  ))
  if (unfinished > 0)
    block(
      "obra_incompleta",
      `A obra não está completa: ${unfinished} módulos pendentes.`,
      unfinished,
    )
  if (state.foodDays < minFoodDaysToSeal)
    block(
      ALIMENTO_INSUFICIENTE,
      `Alimento armazenado: ${floor(state.foodDays)} dias de provisão; mínimo ${minFoodDaysToSeal} (Gn 6:21).`,
      ceil(minFoodDaysToSeal - state.foodDays),
    )
  return blockers
}

export function phaseOf(state: GameState, catalog: GameCatalog): GamePhase {
  if (state.status === VICTORY) return SELADA
  if (state.status === DEFEAT) return PRAZO_ESGOTADO
  if (state.voyage?.exited) return EPILOGO
  if (state.voyage) return VIAGEM
  const stageDone = (stage: number) => stageProgress(state, catalog, stage).fraction >= 1
  if (!stageDone(1)) return "preparacao"
  if (!stageDone(2) || !stageDone(3)) return "casco"
  if (!stageDone(4)) return "pavimentos"
  if (!stageDone(5)) return "fechamento"
  if (!stageDone(6)) return INTERIOR
  return EMBARQUE
}

/**
 * Um grupo pode embarcar quando o seu recinto está pronto. Dos 162 grupos,
 * 128 têm módulo-recinto próprio no manifesto (`animal_key`); os demais
 * ocupam recintos planejados dentro dos módulos estruturais, então exigem
 * todos os recintos do seu pavimento concluídos. Pavimentos 2 e 3 também
 * exigem as rampas internas; todo embarque exige a porta construída e aberta.
 */
export function embarkBlockers(
  state: GameState,
  catalog: GameCatalog,
  groupId: string,
): string[] {
  const group = find(catalog.animalGroups, (g) => g.id === groupId)
  if (!group) return [`grupo desconhecido: ${groupId}`]
  const blockers: string[] = []
  const done = (id: string) => state.modules[id]?.done
  if (has(state.embarkedGroups, groupId)) push(blockers, "grupo já embarcado")
  if (!done("PORTA")) push(blockers, "porta ainda não construída")
  else if (!state.doorOpen) push(blockers, "porta fechada")
  if (group.deck >= 2 && !done("RAMPA_INF_MED"))
    push(blockers, "rampa inferior→intermediário não construída")
  if (group.deck >= 3 && !done("RAMPA_MED_SUP"))
    push(blockers, "rampa intermediário→superior não construída")
  if (group.enclosureModuleId) {
    if (!done(group.enclosureModuleId))
      push(blockers, `recinto ${group.enclosureModuleId} não concluído`)
  } else {
    const deckPrefix = ["", "RECINTO_INF", "RECINTO_MED", "RECINTO_SUP"][group.deck]
    const pending = filter(catalog.modules, 
      (m) => m.id.startsWith(deckPrefix) && !state.modules[m.id]?.done,
    )
    if (len(pending)) {
      push(blockers, `${len(pending)} recintos do pavimento ${group.deck} pendentes`)
    }
  }
  return blockers
}

export function canEmbark(
  state: GameState,
  catalog: GameCatalog,
  groupId: string,
): boolean {
  return !len(embarkBlockers(state, catalog, groupId))
}

/**
 * Objetivo vigente como referência estável (Agente 3): o núcleo diz
 * QUAL objetivo vale (id + parâmetro), a UI traduz; `nextObjective`
 * segue devolvendo o texto PT de sempre para quem já consome.
 */
export type ObjectiveTextId = "preparacao" | "casco" | "pavimentos" | "fechamento" | "interior" | "embarque" | "embarquePronto" | "viagemPomba" | "viagemFolha" | "viagemAbertura" | "viagemCorvo" | "viagemEnviarPomba" | "viagemBaixam" | "viagemPrevalecem" | "viagemChuva" | "epilogoAltar" | "epilogoOferta" | "epilogoAlianca" | "selada" | "prazoEsgotado" | "fome"

// Linhas compactas (enxugar JS): mesmos textos, mesma ordem.
export const OBJECTIVE_TEXT = textMap(
  "preparacao|Preparar o canteiro: erguer os berços temporários.~casco|Erguer a base do casco, as armações e o piso inferior.~pavimentos|Completar os pisos intermediário e superior e as rampas.~fechamento|Fechar laterais, extremidades, porta e cobertura.~interior|Montar recintos, depósitos e alojamentos.~embarque|Embarcar os animais: faltam {remaining} grupos.~embarquePronto|Todos dentro: completar a provisão e entrar na arca.~viagemPomba|A terra está seca. Sair da arca (Gn 8:13-16).~viagemFolha|Folha de oliveira: as águas baixaram. Esperar e enviar a pomba outra vez.~viagemAbertura|Abrir a abertura (challon, Gn 8:6 — distinta da tsohar).~viagemCorvo|Enviar o corvo pela abertura (Gn 8:7).~viagemEnviarPomba|Enviar a pomba pela abertura, sete dias entre envios (Gn 8:8-12).~viagemBaixam|As águas baixam. Cuidar dos animais e guardar a provisão.~viagemPrevalecem|A chuva cessou; as águas prevalecem. Cuidar e racionar.~viagemChuva|Chuva sobre a arca. Cuidar dos animais e da provisão.~epilogoAltar|Erguer um altar ao Senhor.~epilogoOferta|Oferecer holocausto de animais limpos e aves limpas.~epilogoAlianca|A aliança e o arco nas nuvens.~selada|Aliança feita. A vida recomeça fora da arca.~prazoEsgotado|O prazo da obra se esgotou.~fome|A provisão acabou.",
) as Record<ObjectiveTextId, string>

export interface ObjectiveRef {
  id: ObjectiveTextId
  remaining?: number
}

export function nextObjectiveRef(
  state: GameState,
  catalog: GameCatalog,
): ObjectiveRef {
  const phase = phaseOf(state, catalog)
  if (phase === EMBARQUE) {
    const remaining = len(catalog.animalGroups) - len(state.embarkedGroups)
    return remaining > 0
      ? { id: EMBARQUE, remaining }
      : { id: "embarquePronto" }
  }
  if (phase === VIAGEM) {
    const v = state.voyage!
    // Sair é a passagem cabível quando a pomba não voltou ou a
    // superfície secou (dia 314, Gn 8:13 — mesma régua de exitArk),
    // mesmo sem challon/aves: o objetivo não pede o que já passou.
    if (v.doveDidNotReturn || v.day >= 314) return { id: "viagemPomba" }
    // Folha só pede outro envio se ainda resta envio (Gn 8:8-12);
    // aberta a challon, o objetivo segue corvo -> pomba, sem voltar
    // para "águas baixam" no meio da sequência das aves.
    if (v.oliveLeaf && len(v.doveSendDays) < 3) return { id: "viagemFolha" }
    if (v.day >= 263 && !v.windowOpen) return { id: "viagemAbertura" }
    if (v.windowOpen) {
      if (v.ravenSentDay == null) return { id: "viagemCorvo" }
      if (len(v.doveSendDays) < 3) return { id: "viagemEnviarPomba" }
    }
    if (v.day >= 150) return { id: "viagemBaixam" }
    if (v.day >= 40) return { id: "viagemPrevalecem" }
    return { id: "viagemChuva" }
  }
  if (phase === EPILOGO) {
    const v = state.voyage!
    if (!v.altarBuilt) return { id: "epilogoAltar" }
    if (!len(v.offeredGroups)) return { id: "epilogoOferta" }
    return { id: "epilogoAlianca" }
  }
  // Derrota diz a causa real: fome na viagem (condição zerada) não
  // é prazo da obra; o snapshot de derrota lê esta mesma régua.
  return {
    id: phase === PRAZO_ESGOTADO
      ? state.voyage && state.voyage.condition <= 0
        ? FOME
        : "prazoEsgotado"
      : phase,
  }
}

/** Próximo objetivo legível para HUD/tutorial, derivado da fase atual. */
export function nextObjective(state: GameState, catalog: GameCatalog): string {
  const ref = nextObjectiveRef(state, catalog)
  return replace(OBJECTIVE_TEXT[ref.id], "{remaining}", str(ref.remaining ?? ""))
}
