// Escolha de versão de save (rodada 6, frente 6): apresentação do
// contrato desktop de conflito local × Auto-Cloud
// (desktop/preload.cjs: inspectSaves/resolveSave/listSaveBackups,
// lógica em desktop/lib/save-sync.cjs).
//
// Honestidade: na web não há ponte e nada aparece; no desktop, só
// status que pedem escolha (divergente/origem-desconhecida/
// corrompido) ou save-mais-novo viram tela. Resolver nunca apaga:
// o desktop fotografa a versão atual antes e mantém as outras em
// backup — a UI diz isso e pede confirmação em dois passos.

import { isPlainRecord as isRecord, arrayOrEmpty, nonEmptyStringOr, numberOr, stringOr } from "./record"
import { formatNumber, formatSavedAt, suffixKeys, t, type Locale, type ShellStringKey } from "./i18n"
import { isArray, isTrue, isSet, len, filter, map, push } from "../game/rows"

export type SaveInspectionStatus =
  | "vazio"
  | "ok"
  | "novo-neste-pc"
  | "fast-forward"
  | "legado"
  | "divergente"
  | "origem-desconhecida"
  | "corrompido"
  | "save-mais-novo"

export interface SaveSummarySlot {
  slotId: string | null
  name: string | null
  savedAt: string | null
}

export interface SaveSummary {
  schemaVersion: number | null
  gameplayVersion: number | null
  activeSlotId: string | null
  slots: SaveSummarySlot[]
}

export interface SaveCandidate {
  /** Hash do conteúdo — é o id que resolveSave recebe. */
  id: string
  origin: "atual" | "backup-nuvem" | "backup-local" | string
  sizeBytes: number | null
  summary: SaveSummary | null
  device?: string
  writtenAt?: string | null
  savedAt?: string | null
  reason?: string | null
  isLastSeenHere?: boolean
}

export interface SaveInspection {
  slot: string
  status: SaveInspectionStatus | string
  needsChoice: boolean
  candidates: SaveCandidate[]
  summary: SaveSummary | null
  /** Backups locais fora da nuvem (listSaveBackups), quando lidos. */
  localBackupCount: number | null
}

export interface SaveChoiceBridge {
  inspectSaves?: () => Promise<unknown>
  resolveSave?: (slot: string, candidateId: string) => Promise<unknown>
  listSaveBackups?: (slot: string) => Promise<unknown>
  readSave?: (slot: string) => Promise<unknown>
}


function parseSummary(raw: unknown): SaveSummary | null {
  if (!isRecord(raw)) return null
  const slots = map(filter(arrayOrEmpty(raw.slots), isRecord), slot => ({
    slotId: nonEmptyStringOr(slot.slotId, null),
    name: nonEmptyStringOr(slot.name, null),
    savedAt: nonEmptyStringOr(slot.savedAt, null),
  }))
  return {
    schemaVersion: numberOr(raw.schemaVersion, null),
    gameplayVersion: numberOr(raw.gameplayVersion, null),
    activeSlotId: nonEmptyStringOr(raw.activeSlotId, null),
    slots,
  }
}

function parseCandidate(raw: unknown): SaveCandidate | null {
  if (!isRecord(raw)) return null
  const id = nonEmptyStringOr(raw.id, null)
  if (!id) return null
  return {
    id,
    origin: stringOr(raw.origin, "desconhecida"),
    sizeBytes: numberOr(raw.sizeBytes, null),
    summary: parseSummary(raw.summary),
    device: nonEmptyStringOr(raw.device, null) ?? undefined,
    writtenAt: nonEmptyStringOr(raw.writtenAt, null),
    savedAt: nonEmptyStringOr(raw.savedAt, null),
    reason: nonEmptyStringOr(raw.reason, null),
    isLastSeenHere: isTrue(raw.isLastSeenHere),
  }
}

/**
 * Normaliza a resposta de inspectSaves() sem confiar no formato:
 * item sem slot/status é descartado, candidato sem id também.
 * Resposta que não é lista vira lista vazia (nada de tela fantasma).
 */
export function parseSaveInspections(raw: unknown): SaveInspection[] {
  if (!isArray(raw)) return []
  const out: SaveInspection[] = []
  for (const item of raw) {
    if (!isRecord(item)) continue
    const slot = nonEmptyStringOr(item.slot, null)
    const status = nonEmptyStringOr(item.status, null)
    if (!slot || !status) continue
    const candidates = filter(
      map(arrayOrEmpty(item.candidates), parseCandidate),
      (candidate): candidate is SaveCandidate => isSet(candidate),
    )
    push(out, {
      slot,
      status,
      needsChoice: isTrue(item.needsChoice) && !!len(candidates),
      candidates,
      summary: parseSummary(item.summary),
      localBackupCount: null,
    })
  }
  return out
}

/** Só o que exige atenção do jogador vira tela; o resto é silêncio. */
export function inspectionsNeedingAttention(
  inspections: SaveInspection[],
): SaveInspection[] {
  return filter(inspections, 
    inspection => inspection.needsChoice || inspection.status === "save-mais-novo",
  )
}

// Textos da tela moram no i18n (saveChoice.* PT/EN, Agente 3); aqui
// só o mapa status -> sufixo. Status desconhecido cai no genérico.
const STATUS_KEYS = suffixKeys<string>("saveChoice.", "divergente:divergent,origem-desconhecida:unknownOrigin,corrompido:corrupted,save-mais-novo:newerSave")

export function saveStatusText(
  status: string,
  locale?: Locale,
): { title: string; detail: string } {
  const base = STATUS_KEYS[status] ?? "saveChoice.fallback"
  return {
    title: t(locale, `${base}Title` as ShellStringKey),
    detail: t(locale, `${base}Detail` as ShellStringKey),
  }
}

export function candidateOriginLabel(
  candidate: SaveCandidate,
  locale?: Locale,
): string {
  const key =
    candidate.origin === "atual"
      ? candidate.device === "outro-pc"
        ? "saveChoice.originCurrentOther"
        : "saveChoice.originCurrentHere"
      : candidate.origin === "backup-nuvem"
        ? "saveChoice.originSyncedCopy"
        : candidate.origin === "backup-local"
          ? candidate.isLastSeenHere
            ? "saveChoice.originLastSeen"
            : "saveChoice.originLocalBackup"
          : "saveChoice.originStoredCopy"
  return t(locale, key)
}

/** Linhas legíveis do resumo: nome/data de cada slot dentro da versão. */
export function candidateSummaryLines(
  candidate: SaveCandidate,
  locale?: Locale,
): string[] {
  const slots = candidate.summary?.slots ?? []
  if (!len(slots)) return [t(locale, "saveChoice.noSummary")]
  return map(slots, slot => {
    const name = slot.name ?? slot.slotId ?? t(locale, "saveChoice.unnamedSlot")
    const when = slot.savedAt ? formatSaveDate(slot.savedAt, locale) : ""
    const active =
      candidate.summary?.activeSlotId && slot.slotId === candidate.summary.activeSlotId
        ? ` · ${t(locale, "saveChoice.active")}`
        : ""
    const saved = when ? ` — ${t(locale, "title.savedAt", { date: when })}` : ""
    return `${name}${saved}${active}`
  })
}

// Data/número pelo helper único do i18n, no idioma da tela.
export function formatSaveDate(iso: string, locale?: Locale): string {
  return formatSavedAt(locale, iso)
}

export function candidateDate(
  candidate: SaveCandidate,
  locale?: Locale,
): string | null {
  const raw = candidate.writtenAt ?? candidate.savedAt ?? null
  return raw ? formatSaveDate(raw, locale) || null : null
}

export function formatBytes(
  sizeBytes: number | null,
  locale?: Locale,
): string | null {
  if (!isSet(sizeBytes)) return null
  if (sizeBytes < 1024) return `${sizeBytes} B`
  return `${formatNumber(locale, sizeBytes / 1024, 1)} KB`
}

/**
 * Lê inspeções e, para cada slot em conflito, confirma quantos
 * backups locais existem fora da nuvem (listSaveBackups). Sem ponte
 * (web) devolve lista vazia; falha de leitura vira erro declarado
 * (chave i18n, p/ o texto seguir o idioma vigente no render),
 * nunca uma escolha inventada.
 */
export async function loadSaveInspections(
  bridge: SaveChoiceBridge | null,
): Promise<{ inspections: SaveInspection[]; error: ShellStringKey | null }> {
  if (!bridge?.inspectSaves) return { inspections: [], error: null }
  try {
    const inspections = inspectionsNeedingAttention(
      parseSaveInspections(await bridge.inspectSaves()),
    )
    for (const inspection of inspections) {
      if (!inspection.needsChoice || !bridge.listSaveBackups) continue
      try {
        const backups = await bridge.listSaveBackups(inspection.slot)
        inspection.localBackupCount = isArray(backups) ? len(backups) : null
      } catch {
        inspection.localBackupCount = null
      }
    }
    return { inspections, error: null }
  } catch {
    return {
      inspections: [],
      error: "saveChoice.loadError",
    }
  }
}
