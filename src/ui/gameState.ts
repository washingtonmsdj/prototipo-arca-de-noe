// Persistência da casca de jogo (menu/HUD/pausa/configurações/save).
// Schema v2: até 3 slots nomeados, um ativo. Cada slot guarda o estado da
// prévia (porta/ponto de exploração) e um campo `gameplay` opaco — o
// envelope serializado do núcleo de jogo (src/game/save.ts) entra aqui como
// string via gameplayBridge, sem a UI conhecer o formato dele.
// Migração: save v1 (slot único, sem nome) vira o slot 1 na leitura e é
// regravado como v2 na próxima gravação; a chave de storage é a mesma
// (localStorage hoje, arquivo via shell desktop/Steam depois, mesmo formato).

import { DEFAULT_LOCALE, parseLocale, type Locale } from "./i18n"
import {
  DEFAULT_AUDIO_VOLUMES,
  parseAudioVolumes,
  type AudioBusVolumes,
} from "./audioSettings"
import { clamp, finiteNumber, isRecord } from "./record"
import { num, max0, isArray, stringify, parseJson, split, isStr, filter, find, map, push, replace } from "../game/rows"

export const SAVE_SCHEMA_VERSION = 2
export const MAX_SAVE_SLOTS = 3
export const MAX_SLOT_NAME_LENGTH = 24
export const SETTINGS_SCHEMA_VERSION = 1

export const SAVE_KEY = "arca-de-noe:save"
export const SETTINGS_KEY = "arca-de-noe:settings"

export type Quality = "baixa" | "media" | "alta"

export interface GameSettings {
  schemaVersion: typeof SETTINGS_SCHEMA_VERSION
  quality: Quality
  /** 0.2–2. Persistido; a cena aplica a mouse/controle ao despausar. */
  sensitivity: number
  /** 0–1. Bus geral (master) do motor de áudio procedural. */
  volume: number
  /** Volumes 0–1 dos demais buses (música, ambiente, trabalho etc.). */
  audioVolumes: AudioBusVolumes
  /** Legendas de som essencial ligadas (entram junto com o áudio). */
  soundCaptions: boolean
  /** Escala da legenda de som, 0.85–1.3 (1 = padrão). */
  captionScale: number
  /** Fundo sólido atrás da legenda de som. */
  captionBackground: boolean
  /** Acessibilidade: escala da fonte da UI, 0.85–1.3 (1 = padrão). */
  fontScale: number
  /** Acessibilidade: fundo sólido, texto e foco de contraste máximo. */
  highContrast: boolean
  /** Acessibilidade: desliga transições/animações da casca de jogo. */
  reduceMotion: boolean
  /**
   * Idioma da casca/HUD (rodada 8): casca, HUD, objetivos, diário e
   * códice neste idioma; o aviso em configurações declara o alcance.
   */
  language: Locale
  /**
   * Desenvolvimento (rodada 9): liga o modo construção da cena, com tick
   * do núcleo a partir do estado do slot ativo. Padrão desligado — a cena
   * segue no modo arca finalizada, sem tick, como antes.
   */
  constructionMode: boolean
}

export interface GameSave {
  schemaVersion: typeof SAVE_SCHEMA_VERSION
  /** Estável: "slot-1" | "slot-2" | "slot-3". */
  slotId: string
  /** Nome dado pelo jogador (ex.: "Família", "Teste de construção"). */
  name: string
  /** ISO 8601 da última gravação. */
  savedAt: string
  doorOpen: boolean
  /** true = explorando os viveiros de aves; false = entrada/rampa. */
  birds: boolean
  /**
   * Envelope do gameplay serializado (opaco para a UI), ou null enquanto
   * o modo de construção não grava estado próprio neste slot.
   */
  gameplay: string | null
}

/** Container gravado na SAVE_KEY: os slots e qual está ativo. */
export interface SaveSlots {
  schemaVersion: typeof SAVE_SCHEMA_VERSION
  activeSlotId: string
  slots: GameSave[]
}

export function slotIdAt(index: number): string {
  return `slot-${index + 1}`
}

/** Índice do slot (slot-3 -> 2), não a posição no array: slots vazios
 * não entram na lista, então as posições não coincidem. Id fora do
 * padrão cai no primeiro slot, como nas leituras anteriores. */
export function slotIndexOf(slotId: string): number {
  const index = num(replace(slotId, "slot-", "")) - 1
  return finiteNumber(index) ? max0( index) : 0
}

export function defaultSlotName(index: number): string {
  return `Slot ${index + 1}`
}

/** Nome de slot utilizável: aparado, limitado, nunca vazio. */
export function sanitizeSlotName(raw: unknown, index: number): string {
  const name = isStr(raw) ? raw.trim().slice(0, MAX_SLOT_NAME_LENGTH).trim() : ""
  return name || defaultSlotName(index)
}

/** Container de slots (enxugar JS): mesma forma, uma vez só. */
const slotsContainer = (activeSlotId: string, slots: GameSave[]): SaveSlots => ({
  schemaVersion: SAVE_SCHEMA_VERSION,
  activeSlotId,
  slots,
})

export function emptySaveSlots(): SaveSlots {
  return slotsContainer(slotIdAt(0), [])
}

export function activeSave(slots: SaveSlots): GameSave | null {
  return find(slots.slots, slot => slot.slotId === slots.activeSlotId) ?? null
}

/** Insere/substitui um slot (por slotId) e o torna o ativo. */
export function upsertSlot(slots: SaveSlots, save: GameSave): SaveSlots {
  const rest = filter(slots.slots, slot => slot.slotId !== save.slotId)
  const merged = [...rest, save]
    .sort((a, b) => a.slotId.localeCompare(b.slotId))
    .slice(0, MAX_SAVE_SLOTS)
  return slotsContainer(save.slotId, merged)
}

/** Renomeia um slot existente; slot inexistente não cria save fantasma. */
export function renameSlot(slots: SaveSlots, slotId: string, name: string): SaveSlots {
  const existing = find(slots.slots, slot => slot.slotId === slotId)
  if (!existing) return slots
  const index = slotIndexOf(slotId)
  const renamed = { ...existing, name: sanitizeSlotName(name, index) }
  return {
    ...slots,
    slots: map(slots.slots, slot => (slot.slotId === slotId ? renamed : slot)),
  }
}

export const DEFAULT_SETTINGS: GameSettings = {
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  quality: "alta",
  sensitivity: 1,
  volume: 0.9,
  audioVolumes: { ...DEFAULT_AUDIO_VOLUMES },
  soundCaptions: true,
  captionScale: 1,
  captionBackground: true,
  fontScale: 1,
  highContrast: false,
  reduceMotion: false,
  language: DEFAULT_LOCALE,
  constructionMode: false,
}

export function newSave(
  now: Date = new Date(),
  slotIndex = 0,
  name?: string,
): GameSave {
  // Mesma forma do slot validado (buildSlot, abaixo), uma vez só.
  return buildSlot(
    { savedAt: now.toISOString(), doorOpen: false, birds: false },
    slotIndex,
    sanitizeSlotName(name, slotIndex),
    null,
  )!
}

// Campo numérico/booleano de settings (enxugar JS, Agente 3): inválido
// ou ausente volta ao padrão, sem bump de schema.
function numField(value: unknown, min: number, max: number, fallback: number): number {
  return finiteNumber(value) ? clamp(value, min, max)
    : fallback
}

function boolField(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback
}


function validSavedAt(raw: Record<string, unknown>): string | null {
  return isStr(raw.savedAt) && !isNaN(Date.parse(raw.savedAt))
    ? raw.savedAt
    : null
}

/** Campos comuns do slot (v2 e migração v1, enxugar JS, Agente 3). */
function buildSlot(
  raw: Record<string, unknown>,
  index: number,
  name: string,
  gameplay: string | null,
): GameSave | null {
  const savedAt = validSavedAt(raw)
  if (!savedAt || typeof raw.doorOpen !== "boolean" || typeof raw.birds !== "boolean") {
    return null
  }
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    slotId: slotIdAt(index),
    name,
    savedAt,
    doorOpen: raw.doorOpen,
    birds: raw.birds,
    gameplay,
  }
}

/**
 * Valida um slot v2. `index` é a posição esperada (slot-1..3): slotId fora
 * desse conjunto é rejeitado para não colidir com slots futuros.
 */
function parseSlot(raw: unknown, index: number): GameSave | null {
  if (!isRecord(raw) || raw.schemaVersion !== SAVE_SCHEMA_VERSION) return null
  if (raw.slotId !== slotIdAt(index)) return null
  if (raw.gameplay !== null && typeof raw.gameplay !== "string") return null
  return buildSlot(raw, index, sanitizeSlotName(raw.name, index), raw.gameplay)
}

/** Migração v1 -> v2: o save único antigo vira o slot 1, sem gameplay. */
function migrateV1(raw: Record<string, unknown>): GameSave | null {
  return buildSlot(raw, 0, defaultSlotName(0), null)
}

/**
 * Valida/normaliza o container de slots, migrando v1. Slots inválidos são
 * descartados um a um (um slot corrompido não apaga os outros); versão
 * futura desconhecida retorna container vazio em vez de adivinhar formato.
 */
export function parseSaveSlots(raw: unknown): SaveSlots {
  if (!isRecord(raw)) return emptySaveSlots()
  if (raw.schemaVersion === 1) {
    const migrated = migrateV1(raw)
    return migrated
      ? slotsContainer(migrated.slotId, [migrated])
      : emptySaveSlots()
  }
  if (raw.schemaVersion !== SAVE_SCHEMA_VERSION || !isArray(raw.slots)) {
    return emptySaveSlots()
  }
  const slots: GameSave[] = []
  // Slot ativo vazio é seleção válida (jogador escolheu onde o novo
  // jogo nasce): só id fora de slot-1..3 cai no primeiro save.
  let activeSlotId: string | null = null
  for (let index = 0; index < MAX_SAVE_SLOTS; index++) {
    if (raw.activeSlotId === slotIdAt(index)) activeSlotId = slotIdAt(index)
    const found = find(raw.slots,
      slot => isRecord(slot) && slot.slotId === slotIdAt(index),
    )
    const parsed = found ? parseSlot(found, index) : null
    if (parsed) push(slots, parsed)
  }
  return slotsContainer(
    activeSlotId ?? slots[0]?.slotId ?? slotIdAt(0),
    slots,
  )
}

/**
 * Save ativo de um payload qualquer (v1 migra, v2 lê o slot ativo).
 * Retorna null se não houver save utilizável.
 */
export function parseSave(raw: unknown): GameSave | null {
  return activeSave(parseSaveSlots(raw))
}

/** Valida/normaliza configurações; campos inválidos voltam ao padrão. */
export function parseSettings(raw: unknown): GameSettings {
  if (!isRecord(raw) || raw.schemaVersion !== SETTINGS_SCHEMA_VERSION) {
    return { ...DEFAULT_SETTINGS, audioVolumes: { ...DEFAULT_AUDIO_VOLUMES } }
  }
  // Campos por tabela (enxugar JS): numéricos com faixa e booleanos
  // leem o padrão do próprio DEFAULT_SETTINGS — campo que entrou
  // depois (acessibilidade, idioma, construção, áudio) lê o padrão
  // sem bump de schema nem perda das outras escolhas.
  const out: GameSettings = {
    ...DEFAULT_SETTINGS,
    audioVolumes: parseAudioVolumes(raw.audioVolumes),
    language: parseLocale(raw.language),
  }
  if (raw.quality === "baixa" || raw.quality === "media" || raw.quality === "alta")
    out.quality = raw.quality
  const fields = out as unknown as Record<string, number | boolean>
  for (const row of split(
    "sensitivity .2 2~volume 0 1~fontScale .85 1.3~captionScale .85 1.3",
    "~",
  )) {
    const [key, lo, hi] = split(row, " ")
    fields[key] = numField(raw[key], +lo, +hi, fields[key] as number)
  }
  for (const key of split(
    "soundCaptions captionBackground highContrast reduceMotion constructionMode",
    " ",
  ))
    fields[key] = boolField(raw[key], fields[key] as boolean)
  return out
}

export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function defaultStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null
  } catch {
    return null
  }
}

/**
 * Leitura/escrita JSON tolerante a falha (Agente 3, enxugar JS):
 * sem storage, texto ausente ou qualquer erro devolve o fallback
 * fresco; gravar nunca lança — sem persistência (modo privado/cota)
 * o jogo segue na sessão. O desfecho da gravação vai p/ quem
 * pediu (onResult): recusada em silêncio, o "Salvar e voltar ao
 * título" parecia salvar e o progresso se perdia ao fechar.
 * Slots, configurações e perfil do códice compartilham a régua.
 */
export function readStored<T>(
  storage: KeyValueStorage | null,
  key: string,
  parse: (raw: unknown) => T,
  fallback: () => T,
): T {
  if (!storage) return fallback()
  try {
    const text = storage.getItem(key)
    return text ? parse(parseJson(text)) : fallback()
  } catch {
    return fallback()
  }
}

export function writeStored<T>(
  storage: KeyValueStorage | null,
  key: string,
  value: T,
  onResult?: (ok: boolean) => void,
): T {
  try {
    // Sem storage o acesso lança e cai no mesmo desfecho: não gravou.
    storage!.setItem(key, stringify(value))
    onResult?.(true)
  } catch {
    // Sem persistência o jogo segue na sessão; não pode travar,
    // mas quem grava fica sabendo p/ avisar o jogador.
    onResult?.(false)
  }
  return value
}

export function loadSaveSlots(
  storage: KeyValueStorage | null = defaultStorage(),
): SaveSlots {
  return readStored(storage, SAVE_KEY, parseSaveSlots, emptySaveSlots)
}

export function storeSaveSlots(
  slots: SaveSlots,
  storage: KeyValueStorage | null = defaultStorage(),
  onResult?: (ok: boolean) => void,
): SaveSlots {
  return writeStored(storage, SAVE_KEY, slots, onResult)
}

/** Save do slot ativo (compatibilidade com quem só quer "o" save). */
export function loadSave(storage: KeyValueStorage | null = defaultStorage()): GameSave | null {
  return activeSave(loadSaveSlots(storage))
}

/**
 * Grava um slot (carimbando savedAt) preservando os demais e o torna ativo.
 * É aqui que um save migrado do v1 passa a ser regravado como v2.
 */
export function storeSave(
  save: GameSave,
  storage: KeyValueStorage | null = defaultStorage(),
  onResult?: (ok: boolean) => void,
): GameSave {
  const stamped: GameSave = { ...save, savedAt: new Date().toISOString() }
  storeSaveSlots(upsertSlot(loadSaveSlots(storage), stamped), storage, onResult)
  return stamped
}

export function loadSettings(
  storage: KeyValueStorage | null = defaultStorage(),
): GameSettings {
  return readStored(storage, SETTINGS_KEY, parseSettings, () => ({
    ...DEFAULT_SETTINGS,
    audioVolumes: { ...DEFAULT_AUDIO_VOLUMES },
  }))
}

export function storeSettings(
  settings: GameSettings,
  storage: KeyValueStorage | null = defaultStorage(),
  onResult?: (ok: boolean) => void,
): void {
  writeStored(storage, SETTINGS_KEY, settings, onResult)
}

/** DPR máximo por qualidade; "baixa" também desliga sombras no Canvas. */
export function qualityDpr(quality: Quality): [number, number] {
  return [1, quality === "baixa" ? 1 : quality === "media" ? 1.25 : 1.5]
}
