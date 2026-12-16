// Helpers puros da UI (enxugar JS, Agente 3): guardas de registro
// JSON moravam duplicadas em cinco módulos; busca sem acento, em dois. Duas semânticas históricas preservadas:
// `isRecord` aceita array (leitura de campo cai no padrão) e
// `isPlainRecord` rejeita array (contrato externo não confiável).

import { min, max, floor, round, finite, isArray, setOf, isStr, isNum, isSet, has, filter, reduce, some, replace } from "../game/rows"
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && isSet(value)
}

/** Número finito vindo de JSON/ponte; NaN/Infinity/texto caem fora. */
export function finiteNumber(value: unknown): value is number {
  return isNum(value) && finite(value)
}

export function isPlainRecord(
  value: unknown,
): value is Record<string, unknown> {
  return isRecord(value) && !isArray(value)
}

/** Texto vindo de JSON/ponte ou padrão (string vazia é texto). */
export function stringOr<T>(value: unknown, fallback: T): string | T {
  return isStr(value) ? value : fallback
}

/** Texto não-vazio vindo de JSON/ponte ou padrão ("" cai no padrão). */
export function nonEmptyStringOr<T>(value: unknown, fallback: T): string | T {
  return isStr(value) && value ? value : fallback
}

/** Número finito vindo de JSON/ponte ou padrão. */
export function numberOr<T>(value: unknown, fallback: T): number | T {
  return finiteNumber(value) ? value : fallback
}

/** Limita ao intervalo (settings, volumes, HUD e planta, Agente 3). */
export function clamp(value: number, lo: number, hi: number): number {
  return min(hi, max(lo, value))
}

/** Inteiro para baixo com piso (dias, estoque e capacidade, Agente 3). */
export function floorMin(value: number, lo = 0): number {
  return max(lo, floor(value))
}

/** Fração como porcentagem inteira de exibição (Agente 3). */
export function roundPercent(fraction: number): number {
  return round(fraction * 100)
}

/** Lista vinda de JSON/ponte ou vazia (resposta que não é lista). */
export function arrayOrEmpty(value: unknown): unknown[] {
  return isArray(value) ? value : []
}

/** Busca sem acento nem caixa (códice e diário). */
export function normalizeSearch(text: string): string {
  return replace(text.normalize("NFD"), /\p{Diacritic}/gu, "")
    .toLowerCase()
}

/**
 * Busca sem acento/caixa com filtro de grupo (códice e diário): quem
 * chama decide as partes pesquisáveis — bloqueado só expõe o que a
 * lista já mostra, sem vazar spoiler pelo conteúdo.
 */
export function filterBySearch<T>(
  entries: T[],
  query: string,
  group: string | null,
  groupOf: (entry: T) => string,
  partsOf: (entry: T) => string[],
): T[] {
  const needle = normalizeSearch(query.trim())
  return filter(entries, entry => {
    if (group && groupOf(entry) !== group) return false
    if (!needle) return true
    return some(partsOf(entry), part => has(normalizeSearch(part), needle))
  })
}

/** Somador de campos numéricos da lista (totais por pavimento). */
export function sumOf<T>(items: T[]) {
  return <K extends { [P in keyof T]: T[P] extends number ? P : never }[keyof T]>(
    key: K,
  ): number => reduce(items, (total, item) => total + (item[key] as number), 0)
}

/** Balde do mapa, criado na primeira visita (pavimento/etapa). */
export function bucket<K, V>(map: Map<K, V>, key: K, create: () => V): V {
  let value = map.get(key)
  if (!value) {
    value = create()
    map.set(key, value)
  }
  return value
}

/** Valores únicos na ordem de aparição (categorias e atos). */
export function uniqueValues<T>(values: Iterable<T>): T[] {
  return [...setOf(values)]
}

/** Listener com limpeza pronta (página e captura de controles). */
export const KEYDOWN = "keydown"
export function listen(
  target: Window | Document,
  type: string,
  handler: (event: never) => void,
  options?: boolean,
): () => void {
  target.addEventListener(type, handler as EventListener, options)
  return () => target.removeEventListener(type, handler as EventListener, options)
}

/** Limpeza conjunta de listeners (página e captura de controles). */
export function cleanupAll(...cleanups: Array<() => void>): () => void {
  return () => cleanups.forEach(fn => fn())
}
