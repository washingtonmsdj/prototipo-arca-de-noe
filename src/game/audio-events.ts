import type { GameEvent } from "./actions"
import type { VoyageEvent } from "./voyage"
import type { InsideEvent } from "./year-inside"
import { rowMap, textMap, setOf, mapOf, has, filter, map } from "./rows"

/** União dos eventos do núcleo (mesma de integration.AnyGameEvent). */
type AnyGameEvent = GameEvent | VoyageEvent | InsideEvent

// Eventos de áudio do contrato, por beat (rodada 9).
//
// O núcleo NÃO produz som: nenhum AudioContext, nenhum asset — o motor
// WebAudio é da casca/cena (plano da frente 7, desktop/lib/audio-plan.cjs;
// buses e legendas na UI, src/ui/audioSettings.ts). O que o núcleo
// entrega é a fonte única de QUANDO cada som do plano pode nascer,
// derivada do estado e dos eventos reais das ações, para a UI não
// inventar gatilho a partir do beat sozinho.
//
// Regras que este contrato trava (VOZES §6.6, DECISOES 9–10):
// - IDs, buses, beats e essential espelham o plano da frente 7; o teste
//   de sincronia lê o plano e cobra igualdade — divergiu, um dos dois
//   está errado, nunca os dois certos.
// - Cue essencial nasce de evento real, não de transição de beat:
//   entrar no beat 14 NÃO dispara "[pomba pousando]" (o beat começa na
//   abertura/corvo; a pomba tem três envios e no terceiro não volta —
//   vigia AV1). Corvo e pomba são variantes distintas do mesmo ID do
//   plano, derivadas de corvo_enviado/pomba_enviada + resultado.
// - Selagem é evento do beat 10 (Gn 7:16, quem fecha é Deus): nasce de
//   viagem_iniciada, nunca de porta_fechada do jogador nem de beat.
// - Lira é diegética e condicional: o núcleo só declara a janela
//   (refeição/espera, aldeia); quem toca é pessoa visível na cena —
//   cue condicional não é ordem de tocar.
// - Derrota, vitória, aliança e ramo não têm acorde de recompensa:
//   alianca só abre o loop do mundo voltando (arco-mundo).
// - Nenhuma informação essencial só em áudio: cue essential carrega o
//   ID para a legenda PT/EN + par visual que a UI já declara.

export type AudioBusId =
  | "master"
  | "musica"
  | "ambiente"
  | "trabalho"
  | "animais"
  | "vozes"
  | "ui"

export type AudioEventId =
  | "ambiente-vale-dia"
  | "ambiente-aldeia"
  | "trabalho-madeira"
  | "trabalho-betume-forja"
  | "transporte-carga"
  | "chamada-trabalho"
  | "lira-aldeia"
  | "lira-arca-espera"
  | "animais-chegando"
  | "animais-dentro"
  | "animal-sofrimento"
  | "porta-madeira"
  | "selagem"
  | "chuva-casco"
  | "aguas-deriva"
  | "vento-baixa"
  | "corvo"
  | "pomba-pouso"
  | "pomba-afasta"
  | "saida-terra"
  | "altar-fogo"
  | "arco-mundo"
  | "ui-confirmar"

/** IDs essenciais (enxugar JS): literal uma vez só, núcleo e UI. */
export const ANIMAIS_CHEGANDO = "animais-chegando" as const
export const ANIMAL_SOFRIMENTO = "animal-sofrimento" as const
export const SELAGEM = "selagem" as const
export const CHUVA_CASCO = "chuva-casco" as const
export const VENTO_BAIXA = "vento-baixa" as const
export const CORVO = "corvo" as const
export const POMBA_POUSO = "pomba-pouso" as const
export const POMBA_AFASTA = "pomba-afasta" as const

/**
 * loop: camada contínua enquanto o beat dura (a cena faz crossfade).
 * one-shot: nasce de evento real da ação.
 * condicional: janela declarada; só soa com fonte visível/plausível
 * na cena (lira, chamada de trabalho, trabalho em andamento).
 */
export type AudioEventKind = "loop" | "one-shot" | "condicional"

export interface AudioEventDef {
  id: AudioEventId
  bus: AudioBusId
  /** Beats principais do plano (loop: vigência; one-shot: onde nasce). */
  beats: readonly number[]
  /** Exige legenda PT/EN + par visual (plano da frente 7). */
  essential: boolean
  kind: AudioEventKind
}

// Tuplas [id, bus, beats, essential 0/1, kind] com dicionários de
// bus/kind (enxugar JS, Agente 3): o export reconstrói os mesmos
// objetos; o teste de sincronia com o plano cobra id/bus/beats/
// essential/kind iguais.
const AUDIO_BUSES = ["ambiente", "trabalho", "vozes", "musica", "animais", "ui"] as const
const AUDIO_KINDS = ["loop", "condicional", "one-shot"] as const

export const AUDIO_EVENT_CATALOG: readonly AudioEventDef[] = (
  [
  ["ambiente-vale-dia", 0, [1, 2, 3, 4, 5, 6, 7, 8, 9], 0, 0],
  ["ambiente-aldeia", 0, [1, 3, 5, 6], 0, 0],
  ["trabalho-madeira", 1, [3, 4], 0, 1],
  ["trabalho-betume-forja", 1, [3, 4], 0, 1],
  ["transporte-carga", 1, [3, 4, 5, 6], 0, 1],
  ["chamada-trabalho", 2, [3, 4, 5, 6, 8], 0, 1],
  ["lira-aldeia", 3, [1, 5, 6], 0, 1],
  ["lira-arca-espera", 3, [11, 12, 13], 0, 1],
  [ANIMAIS_CHEGANDO, 4, [8, 9], 1, 2],
  ["animais-dentro", 4, [10, 11, 12, 13, 14, 15], 0, 0],
  [ANIMAL_SOFRIMENTO, 4, [11, 12, 13], 1, 2],
  ["porta-madeira", 1, [3, 9], 0, 2],
  [SELAGEM, 0, [10], 1, 2],
  [CHUVA_CASCO, 0, [10, 11], 1, 0],
  ["aguas-deriva", 0, [11, 12], 0, 0],
  [VENTO_BAIXA, 0, [12, 13, 14], 1, 0],
  [CORVO, 4, [14], 1, 2],
  [POMBA_POUSO, 4, [14], 1, 2],
  [POMBA_AFASTA, 4, [14], 1, 2],
  ["saida-terra", 0, [15, 16], 0, 0],
  ["altar-fogo", 0, [17], 0, 0],
  ["arco-mundo", 0, [18, 19], 0, 0],
  ["ui-confirmar", 5, [], 0, 2],
  ] as const
).map(([id, bus, beats, essential, kind]) => ({
  id: id as AudioEventId,
  bus: AUDIO_BUSES[bus],
  beats,
  essential: essential === 1,
  kind: AUDIO_KINDS[kind],
}))

const BY_ID = mapOf(map(AUDIO_EVENT_CATALOG, (def) => [def.id, def]))

export function audioEventDef(id: AudioEventId): AudioEventDef {
  return BY_ID.get(id)!
}

/** Loops vigentes num beat (crossfade é da cena; ordem = catálogo). */
export function audioLoopsForBeat(beat: number): AudioEventId[] {
  return filter(AUDIO_EVENT_CATALOG, 
    (def) => def.kind === "loop" && has(def.beats, beat),
  ).map((def) => def.id)
}

/** Janelas condicionais abertas num beat (lira/chamada/trabalho). */
export function audioConditionalsForBeat(beat: number): AudioEventId[] {
  return filter(AUDIO_EVENT_CATALOG, 
    (def) => def.kind === "condicional" && has(def.beats, beat),
  ).map((def) => def.id)
}

export interface AudioSnapshot {
  beat: number
  /** Loops que devem estar soando neste beat. */
  loops: AudioEventId[]
  /** Janelas diegéticas abertas; soar exige fonte visível na cena. */
  conditionals: AudioEventId[]
  /** Loops essenciais vigentes (legenda enquanto duram). */
  essentialLoops: AudioEventId[]
}

export function audioSnapshot(beat: number): AudioSnapshot {
  const loops = audioLoopsForBeat(beat)
  return {
    beat,
    loops,
    conditionals: audioConditionalsForBeat(beat),
    essentialLoops: filter(loops, (id) => audioEventDef(id).essential),
  }
}

export interface AudioLoopTransition {
  fromBeat: number
  toBeat: number
  started: AudioEventId[]
  stopped: AudioEventId[]
  /**
   * One-shots essenciais NÃO nascem da transição de beat — nascem do
   * evento real (audioCuesForEvents). Campo existe para a UI não
   * reintroduzir o atalho que disparava "[pomba pousando]" no beat 14.
   */
  entryCues: AudioEventId[]
}

/** Diferença de loops entre beats; nenhum cue essencial de entrada. */
export function audioLoopTransition(
  fromBeat: number,
  toBeat: number,
): AudioLoopTransition {
  const from = setOf(audioLoopsForBeat(fromBeat))
  const to = setOf(audioLoopsForBeat(toBeat))
  return {
    fromBeat,
    toBeat,
    started: filter([...to], (id) => !from.has(id)),
    stopped: filter([...from], (id) => !to.has(id)),
    entryCues: [],
  }
}

export interface AudioCue {
  id: AudioEventId
  bus: AudioBusId
  essential: boolean
  /** Beat vigente quando o evento real aconteceu. */
  beat: number
  /** Tipo do evento do núcleo que gerou o cue (rastreável). */
  sourceEventType: string
  /**
   * Variante legível quando o mesmo ID cobre desfechos distintos
   * (corvo × pomba que volta × ramo × não volta). A legenda da UI
   * escolhe o texto pela variante, nunca pelo beat.
   */
  variant?: string
  /** Só soa com fonte visível/plausível na cena (lira/chamada). */
  conditional?: boolean
}

function cue(
  id: AudioEventId,
  beat: number,
  sourceEventType: string,
  extra: Partial<AudioCue> = {},
): AudioCue {
  const def = audioEventDef(id)
  return {
    id,
    bus: def.bus,
    essential: def.essential,
    beat,
    sourceEventType,
    ...extra,
  }
}

// Cue simples por tipo de evento: [id, variante | 1 condicional |
// 2 variante = tipo do evento] (enxugar JS, Agente 3).
// Linhas "evento|cue[|variante]" (rows.ts); variante 1/2 vira número.
const SIMPLE_CUES: Record<string, readonly [AudioEventId, (string | 1 | 2)?]> =
  rowMap(
    "grupo_embarcado|animais-chegando~porta_aberta|porta-madeira~porta_fechada|porta-madeira~arvore_derrubada|trabalho-madeira|1~modulo_concluido|trabalho-madeira|1~betume_coletado|trabalho-betume-forja|1~material_entregue|transporte-carga|1~ajudante_entregou|transporte-carga|1~ajudante_depositou|transporte-carga|1~depositado|transporte-carga|1~alimento_armazenado|transporte-carga|1~corvo_enviado|corvo~janela_aberta|vento-baixa|abertura~sinal_cuidado|animal-sofrimento~doenca_sinalizada|animal-sofrimento~refeicao_familia|lira-arca-espera|1~saiu_da_arca|saida-terra|saida~altar_erguido|altar-fogo|2~holocausto_oferecido|altar-fogo|2~alianca|arco-mundo|alianca~estacao_mudou|ambiente-vale-dia|estacao",
    ([, cue, variant]) =>
      [
        cue as AudioEventId,
        variant === "1" || variant === "2" ? +variant : variant,
      ] as readonly [AudioEventId, (string | 1 | 2)?],
  )
const MARCO_CUES = textMap(
  "rainEnds|vento-baixa~mountainTops|vento-baixa~watersPrevail|aguas-deriva~groundDrySurface|saida-terra~earthDry|saida-terra",
) as Record<string, AudioEventId>

/**
 * Cues one-shot/condicionais derivados dos eventos reais de uma ação.
 * Deduplicado por id+variante na chamada (tick com 40 entregas não
 * vira 40 sons); throttle fino é do motor. Evento sem som declarado
 * (derrota, vitória, pressão, troca) simplesmente não gera cue —
 * silêncio também é desenho, sem sting inventado.
 */
export function audioCuesForEvents(
  events: readonly AnyGameEvent[],
  beat: number,
): AudioCue[] {
  const out: AudioCue[] = []
  const seen = setOf<string>()
  const push = (c: AudioCue) => {
    const key = `${c.id}:${c.variant ?? ""}`
    if (seen.has(key)) return
    seen.add(key)
    out.push(c)
  }
  for (const event of events) {
    // Casos com desfecho próprio; o resto é tabela (enxugar JS).
    if (event.type === "viagem_iniciada") {
      // Beat 10: a porta se fecha como evento (Gn 7:16) e a chuva
      // começa no casco. É o único nascimento da selagem.
      push(cue(SELAGEM, beat, event.type))
      push(cue(CHUVA_CASCO, beat, event.type, { variant: "inicio" }))
    } else if (event.type === "pomba_enviada") {
      // IDs separados (AZ1): pouso de volta × afastar sem volta; folha
      // é variante do pouso, sem acorde de item.
      if (event.resultado === "nao_voltou") {
        push(cue(POMBA_AFASTA, beat, event.type))
      } else {
        push(cue(POMBA_POUSO, beat, event.type, {
          variant: event.resultado === "folha_de_oliveira" ? "ramo" : "pouso",
        }))
      }
    } else if (event.type === "marco_viagem") {
      const id = MARCO_CUES[event.marco]
      if (id) push(cue(id, beat, event.type, { variant: event.marco }))
    } else {
      // Sem som declarado (ordem, pressão, sociedade, troca, ajuda,
      // ronda, ração, derrota, vitória): silêncio, sem cue inventado.
      // Porta do jogador é madeira, nunca selagem; lira só condicional
      // à pessoa visível tocando.
      const spec = SIMPLE_CUES[event.type]
      if (spec) {
        const [id, flag] = spec
        push(cue(id, beat, event.type,
          flag === 1 ? { conditional: true }
          : flag === 2 ? { variant: event.type }
          : flag ? { variant: flag } : {}))
      }
    }
  }
  return out
}
