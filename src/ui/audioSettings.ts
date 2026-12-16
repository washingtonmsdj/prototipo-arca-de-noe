// Áudio fase 1 na UI (rodada 16) — buses de volume e legendas de som
// essencial, seguindo o plano da frente 7 (desktop/lib/audio-plan.cjs,
// docs/STEAM.md "Plano de áudio", docs/VOZES.md §6.6).
//
// Honestidade: desde a rodada 17 o motor procedural da fase 2
// (audioEngine.ts) toca os eventos essenciais sem asset externo,
// desde a rodada 18 o ambiente contínuo (rio, mata, interior) e,
// desde a rodada 19, a lira rara e diegética dentro da arca —
// fragmento dedilhado em refeição/espera, só com fonte visível
// declarada (decisão 10, VOZES §6.5) — e, desde a rodada 20, as
// chamadas curtas de voz sem palavras (decisão 9). Não há trilha de
// fundo nem dublagem. Este módulo é o contrato da casca: volumes por bus
// controlam o grafo real e as legendas acompanham os sons
// essenciais, sem a tela afirmar o que não existe.

import { suffixKeys, type ShellStringKey } from "./i18n"
import { clamp, finiteNumber, isRecord } from "./record"
import { floor, min, rowMap, fromEntries, finite, split, isSet, len, filter, find, push, slice, map } from "../game/rows"
import {
  EVENING,
  ANIMAIS_CHEGANDO,
  ANIMAL_SOFRIMENTO,
  SELAGEM,
  CHUVA_CASCO,
  VENTO_BAIXA,
  CORVO,
  POMBA_POUSO,
  POMBA_AFASTA,
  INTERIOR,
} from "../game"
import { DOVE_GONE, type DoveResult } from "./voyage-hud"
// Cena interior uma vez só (enxugar JS): mesmo id do núcleo.
export { INTERIOR }

/** Motor procedural da fase 2 na build (rodada 17, audioEngine.ts). */
export const AUDIO_ENGINE_PRESENT = true

export type AudioBusId =
  | "master"
  | "musica"
  | "ambiente"
  | "trabalho"
  | "animais"
  | "vozes"
  | "ui"

/** Buses geral/ambiente/animais/vozes (enxugar JS): literal uma vez só. */
export const BUS_MASTER = "master" as const
export const BUS_AMBIENTE = "ambiente" as const
export const BUS_TRABALHO = "trabalho" as const
export const BUS_ANIMAIS = "animais" as const
export const BUS_VOZES = "vozes" as const
export const BUS_UI = "ui" as const

export interface AudioBus {
  id: AudioBusId
  labelKey: ShellStringKey
  /** Ganho padrão relativo do plano (não é promessa de mix). */
  defaultGain: number
}

// Mesmos buses, ordem e padrões de AUDIO_BUSES no plano da frente 7.
// "master" mora no campo legado `volume` das configurações (compatível
// com saves/settings antigos); os demais moram em `audioVolumes`.
// Tuplas [id, ganho padrão] (enxugar JS, Agente 3): labelKey deriva
// do id e os volumes padrão derivam dos buses — mesmos objetos.
export const AUDIO_BUSES: readonly AudioBus[] = split(
  "master .9~musica .8~ambiente .9~trabalho .9~animais .85~vozes .9~ui .6",
  "~",
).map(row => {
  const [id, gain] = split(row, " ") as [AudioBusId, string]
  return {
    id,
    labelKey: `settings.audioBus.${id}` as ShellStringKey,
    defaultGain: +gain,
  }
})

export type AudioBusVolumes = Record<Exclude<AudioBusId, "master">, number>

export const DEFAULT_AUDIO_VOLUMES = fromEntries(
  map(slice(AUDIO_BUSES, 1), bus => [bus.id, bus.defaultGain]),
) as AudioBusVolumes

export function clamp01(value: number): number {
  return clamp(value, 0, 1)
}


/** Normaliza os volumes por bus; campo inválido volta ao padrão do plano. */
export function parseAudioVolumes(raw: unknown): AudioBusVolumes {
  const record = isRecord(raw) ? raw : {}
  const parsed = { ...DEFAULT_AUDIO_VOLUMES }
  for (const bus of AUDIO_BUSES) {
    if (bus.id === BUS_MASTER) continue
    const value = record[bus.id]
    if (finiteNumber(value)) {
      parsed[bus.id] = clamp01(value)
    }
  }
  return parsed
}

/**
 * Ganho efetivo de um bus: master × bus (master é ele mesmo). É o valor
 * que o motor aplica no GainNode de cada bus.
 */
export function effectiveGain(
  masterVolume: number,
  volumes: AudioBusVolumes,
  bus: AudioBusId,
): number {
  const master = clamp01(masterVolume)
  return bus === BUS_MASTER ? master : master * clamp01(volumes[bus])
}

// --- Legendas de som essencial -------------------------------------------
//
// Eventos essenciais do plano (essential=true): exigem legenda PT/EN e
// par visual/textual — nenhuma informação essencial só em áudio
// (VOZES §6.6). A legenda descreve o som, sem interpretar significado.

export type EssentialSoundId =
  | "animais-chegando"
  | "animal-sofrimento"
  | "selagem"
  | "chuva-casco"
  | "vento-baixa"
  | "corvo"
  | "pomba-pouso"
  | "pomba-afasta"

/** IDs essenciais moram no núcleo (audio-events); reexportados. */
export {
  ANIMAIS_CHEGANDO,
  ANIMAL_SOFRIMENTO,
  SELAGEM,
  CHUVA_CASCO,
  VENTO_BAIXA,
  CORVO,
  POMBA_POUSO,
  POMBA_AFASTA,
}

export interface EssentialSoundEvent {
  id: EssentialSoundId
  bus: AudioBusId
  /** Beats em que o evento pode ocorrer (docs/NARRATIVA.md §3). */
  beats: readonly number[]
  captionKey: ShellStringKey
}

// Tuplas [id, bus, beats, sufixo da legenda] (enxugar JS, Agente 3).
// O evento combinado "corvo-pomba" do plano foi separado (vigia AV1):
// o beat 14 começa com a abertura e o corvo, e a pomba tem três envios
// com desfechos sonoros distintos. Cada legenda deriva do estado real
// da viagem, nunca da entrada no beat.
export const ESSENTIAL_SOUND_EVENTS: readonly EssentialSoundEvent[] = (
  [
    [ANIMAIS_CHEGANDO, BUS_ANIMAIS, [8, 9], "animaisChegando"],
    [ANIMAL_SOFRIMENTO, BUS_ANIMAIS, [11, 12, 13], "animalSofrimento"],
    [SELAGEM, BUS_AMBIENTE, [10], SELAGEM],
    [CHUVA_CASCO, BUS_AMBIENTE, [10, 11], "chuvaCasco"],
    [VENTO_BAIXA, BUS_AMBIENTE, [12, 13, 14], "ventoBaixa"],
    [CORVO, BUS_ANIMAIS, [14], CORVO],
    [POMBA_POUSO, BUS_ANIMAIS, [14], "pombaPouso"],
    [POMBA_AFASTA, BUS_ANIMAIS, [14], "pombaAfasta"],
  ] as const
).map(([id, bus, beats, suffix]) => ({
  id,
  bus,
  beats,
  captionKey: `caption.${suffix}` as ShellStringKey,
}))

export function essentialSoundEvent(
  id: EssentialSoundId,
): EssentialSoundEvent | undefined {
  return find(ESSENTIAL_SOUND_EVENTS, event => event.id === id)
}

/**
 * Estado real mínimo de que os cues essenciais nascem (espelho do
 * contrato do núcleo, src/game/audio-events.ts: cue essencial nasce
 * de evento real, nunca de transição de beat). A página lê isto do
 * snapshot; trocar de slot/novo jogo só registra a base, sem tocar.
 */
export interface EssentialState {
  /** Grupos já embarcados (grupo_embarcado do núcleo). */
  embarkedGroups: number
  /** Dia da viagem; null antes de selar (viagem_iniciada). */
  voyageDay: number | null
  /** Classes pedindo atenção na ronda (sinal_cuidado). */
  attention: number
}

/**
 * Cues essenciais da transição real de estado, na ordem do núcleo:
 * grupo embarcado, selagem+chuva ao selar, vento nos marcos de
 * 40/223 dias (chuva cessa/cumes) e sofrimento quando um sinal de
 * cuidado surge. Beat sozinho não dispara nada — abrir um save já
 * selado ou no beat 12 não inventa selagem nem vento.
 */
export function essentialCaptionsForStateTransition(
  previous: EssentialState,
  next: EssentialState,
): EssentialSoundId[] {
  const events: EssentialSoundId[] = []
  if (next.embarkedGroups > previous.embarkedGroups && !isSet(next.voyageDay)) {
    push(events, ANIMAIS_CHEGANDO)
  }
  if (!isSet(previous.voyageDay) && isSet(next.voyageDay)) {
    push(events, SELAGEM, CHUVA_CASCO)
  } else if (isSet(previous.voyageDay) && isSet(next.voyageDay)) {
    for (const marco of [40, 223]) {
      if (previous.voyageDay < marco && next.voyageDay >= marco) {
        push(events, VENTO_BAIXA)
      }
    }
  }
  if (previous.attention === 0 && next.attention > 0 && isSet(next.voyageDay)) {
    push(events, ANIMAL_SOFRIMENTO)
  }
  return events
}

/** Estado real das aves no snapshot da viagem (contrato da frente 4). */
export interface BirdCaptionState {
  ravenSent: boolean
  /** Resultado de cada envio da pomba, em ordem (até três). */
  doveResults: readonly DoveResult[]
}

/**
 * Legendas essenciais derivadas da transição real corvo/pomba:
 * corvo enviado, pomba que pousa de volta (1º e 2º envio, com ou sem
 * folha — o som é o pouso; a folha é o par visual no HUD) e pomba que
 * se afasta sem voltar (3º envio, sem pouso). Sem transição, nada.
 */
export function essentialCaptionsForBirdTransition(
  previous: BirdCaptionState,
  next: BirdCaptionState,
): EssentialSoundId[] {
  const events: EssentialSoundId[] = []
  if (!previous.ravenSent && next.ravenSent) push(events, CORVO)
  for (
    let index = len(previous.doveResults);
    index < len(next.doveResults);
    index++
  ) {
    push(events, 
      next.doveResults[index] === DOVE_GONE ? POMBA_AFASTA : POMBA_POUSO,
    )
  }
  return events
}

export interface SoundCaption {
  eventId: EssentialSoundId
  shownAt: number
  expiresAt: number
}

/** No máximo duas linhas por vez (VOZES §7.4). */
export const MAX_SOUND_CAPTIONS = 2

/** Tempo de leitura: base + por caractere, com teto. */
export function captionDurationMs(text: string): number {
  return min(7000, 2600 + len(text) * 45)
}

/**
 * Enfileira uma legenda: mesmo evento renova o prazo em vez de duplicar;
 * fila cheia descarta a mais antiga. Puro — quem chama passa o relógio.
 */
export function enqueueCaption(
  queue: readonly SoundCaption[],
  eventId: EssentialSoundId,
  now: number,
  text: string,
): SoundCaption[] {
  const caption: SoundCaption = {
    eventId,
    shownAt: now,
    expiresAt: now + captionDurationMs(text),
  }
  const rest = filter(queue, item => item.eventId !== eventId && item.expiresAt > now)
  return slice([...rest, caption], -MAX_SOUND_CAPTIONS)
}

/** Remove legendas vencidas; devolve a mesma referência se nada mudou. */
export function pruneCaptions(
  queue: readonly SoundCaption[],
  now: number,
): SoundCaption[] {
  const alive = filter(queue, item => item.expiresAt > now)
  return len(alive) === len(queue) ? (queue as SoundCaption[]) : alive
}

/**
 * Legenda de som só aparece com motor de áudio presente E opção ligada.
 * Sem motor, mostrar "[chuva forte no casco]" afirmaria um som que a
 * build não tem.
 */
export function shouldShowSoundCaptions(
  soundCaptionsEnabled: boolean,
  enginePresent: boolean = AUDIO_ENGINE_PRESENT,
): boolean {
  return enginePresent && soundCaptionsEnabled
}

// --- Ambiente contínuo (rodada 18) ---------------------------------------
//
// Camadas procedurais em loop (rio, mata, interior, terra seca,
// fogo do altar, mundo voltando) derivadas do beat real, nunca de
// relógio de parede: vale antes da selagem, interior durante a
// viagem, saída no beat 15 (cobertura removida, terra secando
// vista de dentro — loop saida-terra 15–16) e pouso no 16, altar
// no beat 17 (altar erguido, fogo visível
// na cena — loop altar-fogo do catálogo do núcleo) e arco nos
// beats 18–19 (loop arco-mundo: aves/vento do mundo voltando, sem
// troféu sonoro; o fogo não se repete como sistema). Ambiente não
// é informação
// essencial — sem legenda; os sinais essenciais seguem nos eventos
// acima, com legenda e par visual.

export type AmbienceSceneId =
  | "vale" | typeof INTERIOR | "pouso" | "altar" | "chuva" | "baixa" | "arco"
  | "chuva-deriva" | "baixa-deriva" | "saida" | "aldeia"

/**
 * Cena sonora exibida: no modo construção, o beat vigente
 * (1–19; fora da faixa, silêncio); fora dele, a arca finalizada
 * no vale, qualquer que seja o beat salvo da partida.
 */
export function ambienceSceneForBeat(
  beat: number,
  constructionMode: boolean,
): AmbienceSceneId | null {
  if (!constructionMode) return "vale"
  // Loop ambiente-aldeia do catálogo (beats 1, 3, 5, 6): murmúrio
  // distante da aldeia sobre o vale; nos demais beats do vale
  // (2, 4, 7–9) só rio/mata. Fora da construção, a arca
  // finalizada não afirma aldeia nenhuma.
  if (beat >= 1 && beat <= 9)
    return beat === 1 || beat === 3 || beat === 5 || beat === 6
      ? "aldeia" : "vale"
  // Loops do catálogo viram cena própria: chuva-casco (10–11),
  // aguas-deriva (11–12) e vento-baixa (12–14) se sobrepõem, então
  // os beats 11–12 têm cena de deriva de cada lado; o interior
  // genérico (madeira/animais) segue em todas. Sem isto,
  // chuva/vento/deriva só soavam no one-shot do
  // marco e o ano inteiro dentro tinha o mesmo fundo.
  return beat >= 10 && beat <= 14
    ? (["chuva", "chuva-deriva", "baixa-deriva", "baixa", "baixa"] as const)[beat - 10]
    : beat === 15 ? "saida"
    : beat >= 16 && beat <= 19
      ? beat === 17 ? "altar" : beat >= 18 ? "arco" : "pouso"
      : null
}

// --- Lira rara e diegética (rodada 19, decisão 10) -----------------------
//
// Dentro da arca, em refeição ou espera, uma pessoa da família dedilha
// um fragmento curto e incompleto, com longos silêncios (VOZES §6.5).
// Não é trilha: só toca com fonte visível declarada — quem chama
// declara a fonte na tela (legenda/selo) e o motor recusa sem essa
// declaração. Melodia é E (nenhuma melodia da época sobreviveu);
// instrumento é o kinnor de Gn 4:21 (T existência, I reconstrução).

export type LyreMomentId = "refeicao" | "espera"

/** Ronda do ano dentro (contrato da frente 4, via insideRounds). */
export type LyreRoundId = "amanhecer" | "meio_dia" | "entardecer" | "vigilia"

export interface LyreState {
  beat: number
  /** Dia da viagem do snapshot real; null fora da viagem. */
  voyageDay: number | null
  round: LyreRoundId | null
  /** Classes pedindo atenção na ronda; cuidado urgente silencia a lira. */
  careAttention: number
  /**
   * A fonte está visível e declarada para o jogador (selo/legenda na
   * tela nomeando quem toca e onde). Sem isso, não há lira — seria
   * trilha invisível disfarçada.
   */
  sourceVisible: boolean
}

export interface LyreSourceDeclaration {
  moment: LyreMomentId
  beat: number
  voyageDay: number
  round: LyreRoundId
  /** Literal: declaração sem fonte visível não existe neste contrato. */
  sourceVisible: true
  captionKey: ShellStringKey
}

/**
 * Raridade determinística: um entardecer a cada 29 dias de viagem
 * (~12 fragmentos no ano inteiro, cada um de poucos segundos).
 * Sem relógio de parede e sem sorteio — o mesmo save ouve o mesmo.
 */
export const LYRE_DAY_INTERVAL = 29
export const LYRE_DAY_OFFSET = 14

/**
 * Declaração de fonte da lira para o estado real, ou null (silêncio).
 * Só dentro da arca (beats 11–15, depois da selagem e antes da
 * saída), no entardecer da refeição/espera, sem classe pedindo
 * atenção e com a fonte visível declarada. Beats 13–14 são a espera
 * (águas baixando, corvo/pomba); os demais, refeição da família.
 */
export function lyreSourceDeclaration(
  state: LyreState,
): LyreSourceDeclaration | null {
  if (!state.sourceVisible) return null
  if (state.beat < 11 || state.beat > 15) return null
  if (state.round !== EVENING) return null
  if (!isSet(state.voyageDay) || !finite(state.voyageDay)) return null
  if (state.careAttention > 0) return null
  const day = floor(state.voyageDay)
  if (day % LYRE_DAY_INTERVAL !== LYRE_DAY_OFFSET) return null
  const moment: LyreMomentId =
    state.beat === 13 || state.beat === 14 ? "espera" : "refeicao"
  return {
    moment,
    beat: state.beat,
    voyageDay: day,
    round: state.round,
    sourceVisible: true,
    captionKey: moment === "espera" ? "caption.liraEspera" : "caption.liraRefeicao",
  }
}

// --- Chamadas curtas de voz (rodada 20, decisão 9) -----------------------
//
// Texto + chamadas curtas antes de dublagem completa (VOZES §1.8/§7.5):
// som de voz SEM palavras — sílabas sintetizadas que não formam frase,
// nome nem citação. Nenhuma fala inventada vira áudio; a legenda
// descreve o tipo da chamada, sem transcrever palavra nenhuma.
// Tipos e durações espelham o gesto visual da frente 2
// (player-callout.ts): trabalho, esforço, aviso e confirmação.

export type CalloutKind = "trabalho" | "esforco" | "aviso" | "confirmacao"

/** Tipos de chamada (enxugar JS): literal uma vez só. */
export const CALLOUT_TRABALHO = "trabalho" as const
export const CALLOUT_ESFORCO = "esforco" as const
export const CALLOUT_AVISO = "aviso" as const
export const CALLOUT_CONFIRMACAO = "confirmacao" as const

export interface CalloutState {
  kind: CalloutKind
  /** Beat real vigente; sem beat declarado, a chamada não liga. */
  beat: number
  /** Distância de quem chama ao jogador (m); null = perto declarado. */
  distanceMeters: number | null
  /** Última chamada do mesmo tipo (ms); null = nenhuma nesta sessão. */
  lastCalloutAt: number | null
  now: number
}

export interface CalloutDeclaration {
  kind: CalloutKind
  beat: number
  bus: "vozes"
  captionKey: ShellStringKey
}

export const CALLOUT_CAPTION_KEYS = suffixKeys<CalloutKind>("caption.", "trabalho:chamadaTrabalho,esforco:chamadaEsforco,aviso:chamadaAviso,confirmacao:chamadaConfirmacao")

/** Cooldown por tipo (VOZES §1.8): chamada não repete em sequência. */
export const CALLOUT_COOLDOWN_MS = rowMap(
  "trabalho|6000~esforco|4000~aviso|3000~confirmacao|5000",
  fields => +fields[1],
) as Record<CalloutKind, number>

/** Longe demais, a boca nem tenta (frente 2): legenda não vira radar. */
export const CALLOUT_MAX_DISTANCE_METERS = 40

/**
 * Declaração de chamada para o estado real, ou null (silêncio).
 * Guarda de beat como no gesto: trabalho/esforço/confirmação só nos
 * beats 3–15 ou 19 (obra, viagem, modo livre); aviso vale em qualquer
 * beat 1–19 declarado e ignora o cooldown (prioridade de aviso).
 */
export function calloutDeclaration(
  state: CalloutState,
): CalloutDeclaration | null {
  if (!finite(state.beat)) return null
  const beat = floor(state.beat)
  if (state.kind === CALLOUT_AVISO) {
    if (beat < 1 || beat > 19) return null
  } else if (!((beat >= 3 && beat <= 15) || beat === 19)) {
    return null
  }
  if (
    isSet(state.distanceMeters) &&
    (!finite(state.distanceMeters) ||
      state.distanceMeters > CALLOUT_MAX_DISTANCE_METERS)
  ) {
    return null
  }
  if (
    state.kind !== CALLOUT_AVISO &&
    isSet(state.lastCalloutAt) &&
    state.now - state.lastCalloutAt < CALLOUT_COOLDOWN_MS[state.kind]
  ) {
    return null
  }
  return {
    kind: state.kind,
    beat,
    bus: BUS_VOZES,
    captionKey: CALLOUT_CAPTION_KEYS[state.kind],
  }
}

/**
 * Cue atômico do gesto visual (Agente 3): a UI passa à cena o MESMO
 * evento declarado que dispara som e legenda — cue e beat viajam
 * juntos (contrato AvatarCalloutCue da cena) e o id novo por evento
 * impede repetir o gesto entre frames sem limpar a prop.
 */
export interface CalloutCue {
  cue: CalloutKind
  beat: number
  id: number
}

export function calloutCue(
  declaration: CalloutDeclaration,
  id: number,
): CalloutCue {
  return { cue: declaration.kind, beat: declaration.beat, id }
}
