// Códice dentro do jogo: conteúdo em codexData.ts (gerado de
// docs/CODICE.md, frente 9), regras de docs/CODICE.md §"Como a UI deve
// mostrar" e §"Regras de desbloqueio": selo de camada T/I/R/E sempre
// visível, referência sempre visível, desbloqueio por beat (não por
// grind), persistência de perfil (não do save), verbete novo marcado
// até ser aberto. Nenhum texto bíblico é inventado aqui: os verbetes são
// as paráfrases do doc, com a camada de cada bloco.

import {
  defaultStorage,
  readStored,
  writeStored,
  type KeyValueStorage,
} from "./gameState"
import { arrayOrEmpty, filterBySearch, uniqueValues } from "./record"
import { isEn, localized, referenceLabel, t, type Locale, type ShellStringKey } from "./i18n"
import { textMap, setOf, split, isStr, isSet, len, has, filter, map, every, flatMap } from "../game/rows"

export type CodexLayer = "T" | "I" | "R" | "E"

export interface CodexBlock {
  /** Camada do bloco ("T", "I/E"...); null = vale a nota de camadas do verbete. */
  layer: string | null
  text: string
  /** Corpo EN de exibição (codexData); ausente = cai no texto PT. */
  textEn?: string
}

export interface CodexEntry {
  id: string
  title: string
  /** Título EN de exibição (codexData); ausente = cai no título PT. */
  titleEn?: string
  category: string
  blocks: CodexBlock[]
  /** Nota de camadas do doc, ex.: "T (o nome) + I (o que seria)". */
  layersNote: string
  /** Nota de camadas EN de exibição; ausente = igual à nota PT. */
  layersNoteEn?: string
  reference: string
  /** Beat (NARRATIVA §3) em que o verbete desbloqueia. */
  beat: number
}

/** Legenda dos selos (docs/CODICE.md) no idioma da casca. */
export function layerLabel(layer: CodexLayer, locale?: Locale): string {
  return t(locale, `codex.layer${layer}` as ShellStringKey)
}

/** Camadas na ordem de exibição dos selos. */
export const CODEX_LAYERS = split("TIRE", "") as CodexLayer[]

/** Camadas presentes num verbete, na ordem T, I, R, E. */
export function entryLayers(entry: CodexEntry): CodexLayer[] {
  const found = setOf<CodexLayer>()
  const scan = (text: string) => {
    for (const layer of CODEX_LAYERS) {
      if (new RegExp(`(^|[^A-Z])${layer}([^A-Z]|$)`).test(text)) found.add(layer)
    }
  }
  for (const block of entry.blocks) if (block.layer) scan(block.layer)
  if (found.size === 0) {
    // Sem bloco etiquetado, vale o começo da nota ("T", "T + I",
    // "E (sobre T/I/R)" é só E — o parêntese não é camada do verbete).
    scan(split(entry.layersNote, "(")[0])
  }
  return filter(CODEX_LAYERS, layer => found.has(layer))
}

/**
 * Busca por título/categoria/referência/texto, sem acento nem caixa.
 * Verbete bloqueado só é achável pelo que a lista já mostra (categoria e
 * dica): buscar pelo conteúdo não pode vazar spoiler do "???".
 */
export function searchCodex(
  entries: CodexEntry[],
  query: string,
  category: string | null,
  unlocked: ReadonlySet<string>,
  locale?: Locale,
): CodexEntry[] {
  return filterBySearch(entries, query, category, ({ category: c }) => c, entry => {
    const { id, title, category: c, reference, blocks } = entry
    return unlocked.has(id)
      ? [title, codexEntryTitle(entry, locale), c, codexCategoryLabel(c, locale), reference, codexEntryReference(entry, locale), ...flatMap(blocks, b => [b.text, b.textEn ?? ""])]
      : [c, codexCategoryLabel(c, locale), unlockHint(entry, locale)]
  })
}

export function codexCategories(entries: CodexEntry[]): string[] {
  return uniqueValues(map(entries, ({ category }) => category))
}

// Rótulo da categoria no idioma da casca: o valor interno segue o PT
// do catálogo (filtro/busca não mudam); só a exibição traduz.
const CATEGORY_LABELS_EN = textMap(
  "Construção|Construction~Animais|Animals~Mundo|World~Tempo|Time~Fé e aliança|Faith and covenant~Pessoas|People~Jogo|Game",
)

export function codexCategoryLabel(category: string, locale?: Locale): string {
  return localized(locale, CATEGORY_LABELS_EN[category], category)
}

// Título, referência, nota de camadas e corpo no idioma da casca.
// Valor interno (busca PT, perfil) não muda; só a exibição traduz.
export function codexEntryTitle(entry: CodexEntry, locale?: Locale): string {
  return localized(locale, entry.titleEn, entry.title)
}

export function codexEntryReference(entry: CodexEntry, locale?: Locale): string {
  return referenceLabel(entry.reference, locale)
}

/** Blocos no idioma da casca; camada e ordem nunca mudam. */
export function codexEntryBlocks(entry: CodexEntry, locale?: Locale): CodexBlock[] {
  if (!isEn(locale)) return entry.blocks
  return map(entry.blocks, block => ({ ...block, text: block.textEn ?? block.text }))
}

export function codexEntryLayersNote(entry: CodexEntry, locale?: Locale): string {
  return localized(locale, entry.layersNoteEn, entry.layersNote)
}

/** Dica de desbloqueio sem spoiler (docs/CODICE.md). */
export function unlockHint(entry: CodexEntry, locale?: Locale): string {
  return t(locale, "codex.lockedHint", { moment: entry.beat })
}

// --- Perfil do códice: desbloqueados/lidos, fora do save de campanha ---

export const CODEX_KEY = "arca-de-noe:codex"
export const CODEX_PROFILE_VERSION = 1

export interface CodexProfile {
  schemaVersion: typeof CODEX_PROFILE_VERSION
  unlockedIds: string[]
  readIds: string[]
}

export function emptyCodexProfile(): CodexProfile {
  return { schemaVersion: CODEX_PROFILE_VERSION, unlockedIds: [], readIds: [] }
}

function stringList(raw: unknown, known: ReadonlySet<string>): string[] {
  return [...setOf(filter(arrayOrEmpty(raw), (id): id is string => isStr(id) && known.has(id)))]
}

/** Valida o perfil; IDs desconhecidos (verbete removido) são descartados. */
export function parseCodexProfile(raw: unknown, entries: CodexEntry[]): CodexProfile {
  const known = setOf(map(entries, ({ id }) => id))
  if (typeof raw !== "object" || !isSet(raw)) return emptyCodexProfile()
  const record = raw as Record<string, unknown>
  if (record.schemaVersion !== CODEX_PROFILE_VERSION) return emptyCodexProfile()
  const unlockedIds = stringList(record.unlockedIds, known)
  const unlocked = setOf(unlockedIds)
  return {
    schemaVersion: CODEX_PROFILE_VERSION,
    unlockedIds,
    readIds: filter(stringList(record.readIds, known), id => unlocked.has(id)),
  }
}

/**
 * Desbloqueia tudo até o beat alcançado (retroativo, regra 4 do doc).
 * Retorna o perfil novo e os verbetes recém-abertos (para o marcador).
 */
export function unlockUpToBeat(
  profile: CodexProfile,
  entries: CodexEntry[],
  beat: number,
): { profile: CodexProfile; newlyUnlocked: CodexEntry[] } {
  const { unlockedIds } = profile
  const unlocked = setOf(unlockedIds)
  const newlyUnlocked = filter(entries, ({ beat: entryBeat, id }) => entryBeat <= beat && !unlocked.has(id))
  if (!len(newlyUnlocked)) return { profile, newlyUnlocked }
  return {
    profile: {
      ...profile,
      unlockedIds: [...unlockedIds, ...map(newlyUnlocked, ({ id }) => id)],
    },
    newlyUnlocked,
  }
}

export function markCodexRead(profile: CodexProfile, entryId: string): CodexProfile {
  const { unlockedIds, readIds } = profile
  if (!has(unlockedIds, entryId) || has(readIds, entryId)) {
    return profile
  }
  return { ...profile, readIds: [...readIds, entryId] }
}

/**
 * Conquistas do códice derivadas do perfil de leitura (IDs do desktop,
 * fora do núcleo): primeiro verbete, um de cada categoria e todos.
 * Sem isto elas existiam só na definição da Steam e nunca alcançavam.
 */
export function codexAchievementIds(
  profile: CodexProfile,
  entries: CodexEntry[],
): string[] {
  const read = setOf(profile.readIds)
  if (read.size === 0) return []
  const categories = (list: CodexEntry[]) =>
    setOf(map(list, ({ category }) => category)).size
  return [
    "codice_primeiro_verbete",
    ...(categories(filter(entries, ({ id }) => read.has(id))) ===
    categories(entries)
      ? ["codice_todas_as_categorias"]
      : []),
    ...(every(entries, ({ id }) => read.has(id))
      ? ["codice_completo"]
      : []),
  ]
}

export function loadCodexProfile(
  entries: CodexEntry[],
  storage: KeyValueStorage | null = defaultStorage(),
): CodexProfile {
  return readStored(
    storage,
    CODEX_KEY,
    raw => parseCodexProfile(raw, entries),
    emptyCodexProfile,
  )
}

export function storeCodexProfile(
  profile: CodexProfile,
  storage: KeyValueStorage | null = defaultStorage(),
  onResult?: (ok: boolean) => void,
): CodexProfile {
  return writeStored(storage, CODEX_KEY, profile, onResult)
}
