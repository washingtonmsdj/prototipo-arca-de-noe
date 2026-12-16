// Linhas compactas "id|campo|campo" separadas por "~" (enxugar JS,
// margem fina): reconstrói os mesmos mapas, na mesma ordem de chaves,
// sem sintaxe de objeto por entrada. Nenhum valor muda.
export function rowMap<T>(
  rows: string,
  build: (fields: string[]) => T,
): Record<string, T> {
  return fromEntries(
    rows.split("~").map(row => {
      const fields = row.split("|")
      return [fields[0], build(fields)]
    }),
  )
}

export const textMap = (rows: string): Record<string, string> =>
  rowMap(rows, fields => fields[1])

/** Teto/piso/truncar/arredondar (enxugar JS): Math.* uma vez só. */
export const { min, max, floor, ceil, round, abs } = Math
/** Piso zero (enxugar JS): `max(0, v)` uma vez só. */
export const max0 = (v: number) => max(0, v)
/** Ausente vira zero (enxugar JS): `v ?? 0` uma vez só. */
export const or0 = <T>(v?: T | null) => v ?? 0

/** Conversões globais (enxugar JS): Number/String/parseInt uma vez só. */
export const num = Number
export const str = String
export const int36 = (v: string) => parseInt(v, 36)
/** Number.isFinite/relógio (enxugar JS): uma vez só, como Math.*. */
export const { isFinite: finite } = Number
export const nowMs = () => performance.now()
export const { isArray } = Array
export const { stringify, parse: parseJson } = JSON

/** Object.* (enxugar JS): uma vez só, como Math.* acima. */
export const { values, entries, keys, fromEntries, assign } = Object

/** Set/Map (enxugar JS): construtor uma vez só, como Math.* acima. */
export const setOf = <T>(v?: Iterable<T> | null) => new Set(v)
export const mapOf = <K, V>(v?: Iterable<readonly [K, V]> | null) =>
  new Map(v)
export const split = (s: string, sep: string) => s.split(sep)

/** Resultado de ação do núcleo (enxugar JS): {state, events} uma vez só. */
export const result = <S, E>(state: S, events: E) => ({ state, events })

/** Booleano estrito de JSON/ponte (enxugar JS): uma vez só. */
export const isTrue = (v: unknown) => v === true
/** Texto estrito de JSON/ponte (enxugar JS): uma vez só. */
export const isStr = (v: unknown): v is string => typeof v === "string"
/** Número estrito de JSON/ponte (enxugar JS): uma vez só. */
export const isNum = (v: unknown): v is number => typeof v === "number"
/** Presente (nem null nem undefined; enxugar JS): uma vez só. */
export const isSet = <T>(v: T | null | undefined): v is T => v != null
/** Iteração de lista (enxugar JS): `.map/.filter/.find` uma vez só. */
export const map = <T, U>(
  xs: readonly T[],
  f: (x: T, i: number, xs: readonly T[]) => U,
) => xs.map(f)
export function filter<T, U extends T>(
  xs: readonly T[],
  f: (x: T, i: number, xs: readonly T[]) => x is U,
): U[]
export function filter<T>(
  xs: readonly T[],
  f: (x: T, i: number, xs: readonly T[]) => boolean,
): T[]
export function filter<T>(
  xs: readonly T[],
  f: (x: T, i: number, xs: readonly T[]) => boolean,
) {
  return xs.filter(f)
}
export const find = <T>(
  xs: readonly T[],
  f: (x: T, i: number, xs: readonly T[]) => unknown,
) => xs.find(f)
export const some = <T>(
  xs: readonly T[],
  f: (x: T, i: number, xs: readonly T[]) => unknown,
) => xs.some(f)
export const every = <T>(
  xs: readonly T[],
  f: (x: T, i: number, xs: readonly T[]) => unknown,
) => xs.every(f)
export const reduce = <T, U>(
  xs: readonly T[],
  f: (acc: U, x: T, i: number, xs: readonly T[]) => U,
  init: U,
) => xs.reduce(f, init)
/** Lista/texto (enxugar JS): `.push/.join/.slice/.sort` uma vez só. */
export const push = <T>(
  xs: { push: (...v: T[]) => unknown },
  ...v: T[]
) => xs.push(...v)
export const DOT = " · "
export const join = (xs: readonly unknown[], sep = DOT) =>
  xs.join(sep)
export function slice(xs: string, a?: number, b?: number): string
export function slice<T>(xs: readonly T[], a?: number, b?: number): T[]
export function slice(
  xs: readonly unknown[] | string,
  a?: number,
  b?: number,
) {
  return xs.slice(a, b)
}
export const sort = <T>(xs: T[], f?: (a: T, b: T) => number) =>
  xs.sort(f)
/** Comprimento (enxugar JS): `.length` uma vez só. */
export const len = (v: { length: number }) => v.length
/** Contém (enxugar JS): `.includes` uma vez só, lista ou texto. */
export function has<T>(xs: readonly T[], v: T): boolean
export function has(xs: string, v: string): boolean
export function has(xs: readonly unknown[] | string, v: unknown) {
  return (xs as readonly unknown[]).includes(v)
}
/** Posição (enxugar JS): `.indexOf` uma vez só, lista ou texto. */
export function idx<T>(xs: readonly T[], v: T): number
export function idx(xs: string, v: string): number
export function idx(xs: readonly unknown[] | string, v: unknown) {
  return (xs as readonly unknown[]).indexOf(v)
}
/** Troca em texto (enxugar JS): `.replace` uma vez só. */
export const replace = (
  s: string,
  a: string | RegExp,
  b: string | ((...args: string[]) => string),
) => s.replace(a, b as string)
/** Caixa alta (enxugar JS): `.toUpperCase` uma vez só. */
export const upper = (s: string) => s.toUpperCase()
/** Achatar mapeando (enxugar JS): `.flatMap` uma vez só. */
export const flatMap = <T, U>(
  xs: readonly T[],
  f: (v: T, i: number) => readonly U[],
) => xs.flatMap(f)
