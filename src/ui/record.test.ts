import { describe, expect, it } from "vitest"
import {
  arrayOrEmpty,
  bucket,
  clamp,
  cleanupAll,
  filterBySearch,
  finiteNumber,
  floorMin,
  isPlainRecord,
  isRecord,
  listen,
  nonEmptyStringOr,
  normalizeSearch,
  numberOr,
  roundPercent,
  stringOr,
  sumOf,
  uniqueValues,
} from "./record"

// Semânticas históricas dos cinco módulos que duplicavam a guarda:
// isRecord aceita array; isPlainRecord rejeita (contrato externo).
describe("record", () => {
  it("isRecord aceita objeto e array, rejeita null/primitivo", () => {
    expect(isRecord({})).toBe(true)
    expect(isRecord([])).toBe(true)
    expect(isRecord(null)).toBe(false)
    expect(isRecord("x")).toBe(false)
    expect(isRecord(1)).toBe(false)
    expect(isRecord(undefined)).toBe(false)
  })

  it("normalizeSearch tira acento e caixa", () => {
    expect(normalizeSearch("Gênesis ÇÃ")).toBe("genesis ca")
  })

  it("finiteNumber aceita só número finito", () => {
    expect(finiteNumber(0)).toBe(true)
    expect(finiteNumber(-1.5)).toBe(true)
    expect(finiteNumber(Number.NaN)).toBe(false)
    expect(finiteNumber(Number.POSITIVE_INFINITY)).toBe(false)
    expect(finiteNumber("1")).toBe(false)
    expect(finiteNumber(undefined)).toBe(false)
  })

  it("stringOr/numberOr preservam valor válido e caem no padrão", () => {
    expect(stringOr("", null)).toBe("")
    expect(stringOr("x", null)).toBe("x")
    expect(stringOr(1, null)).toBeNull()
    expect(numberOr(0, null)).toBe(0)
    expect(numberOr(Number.NaN, null)).toBeNull()
    expect(numberOr("1", 7)).toBe(7)
  })

  it("listen registra e a limpeza remove o mesmo handler/opção", () => {
    const calls: unknown[][] = []
    const target = {
      addEventListener: (...args: unknown[]) => calls.push(["add", ...args]),
      removeEventListener: (...args: unknown[]) => calls.push(["remove", ...args]),
    }
    const handler = () => {}
    const off = listen(target as unknown as Window, "keydown", handler, true)
    off()
    expect(calls).toEqual([
      ["add", "keydown", handler, true],
      ["remove", "keydown", handler, true],
    ])
  })

  it("isPlainRecord rejeita array", () => {
    expect(isPlainRecord({})).toBe(true)
    expect(isPlainRecord([])).toBe(false)
    expect(isPlainRecord(null)).toBe(false)
  })
  it("clamp/floorMin/roundPercent preservam as contas dos painéis", () => {
    expect(clamp(120, 40, 99)).toBe(99)
    expect(clamp(10, 40, 99)).toBe(40)
    expect(clamp(0.5, -1, 1)).toBe(0.5)
    expect(floorMin(3.9)).toBe(3)
    expect(floorMin(-2.1)).toBe(0)
    expect(floorMin(0.4, 1)).toBe(1)
    expect(roundPercent(0.456)).toBe(46)
    expect(roundPercent(1)).toBe(100)
  })

  it("nonEmptyStringOr/arrayOrEmpty caem no padrão sem inventar valor", () => {
    expect(nonEmptyStringOr("x", null)).toBe("x")
    expect(nonEmptyStringOr("", null)).toBeNull()
    expect(nonEmptyStringOr("", "padrao")).toBe("padrao")
    expect(nonEmptyStringOr(1, null)).toBeNull()
    expect(arrayOrEmpty([1, 2])).toEqual([1, 2])
    expect(arrayOrEmpty("x")).toEqual([])
    expect(arrayOrEmpty(null)).toEqual([])
    expect(arrayOrEmpty(undefined)).toEqual([])
  })

  it("filterBySearch filtra grupo e busca sem acento nas partes dadas", () => {
    const entries = [
      { group: "obra", parts: ["Gênesis", "madeira"] },
      { group: "obra", parts: ["???", "dica"] },
      { group: "viagem", parts: ["Gênesis", "águas"] },
    ]
    const search = (query: string, group: string | null) =>
      filterBySearch(entries, query, group, e => e.group, e => e.parts)
    expect(search("genesis", null)).toEqual([entries[0], entries[2]])
    expect(search("genesis", "obra")).toEqual([entries[0]])
    expect(search("  ", "viagem")).toEqual([entries[2]])
    expect(search("conteudo-oculto", null)).toEqual([])
  })

  it("uniqueValues mantém a ordem de aparição", () => {
    expect(uniqueValues(["b", "a", "b", "c", "a"])).toEqual(["b", "a", "c"])
  })

  it("sumOf soma o campo escolhido e lista vazia soma zero", () => {
    const decks = [{ groups: 2, units: 28 }, { groups: 3, units: 6 }]
    expect(sumOf(decks)("groups")).toBe(5)
    expect(sumOf(decks)("units")).toBe(34)
    expect(sumOf([] as { groups: number }[])("groups")).toBe(0)
  })

  it("bucket cria uma vez e devolve o mesmo balde depois", () => {
    const map = new Map<number, { total: number }>()
    let created = 0
    const make = () => {
      created += 1
      return { total: 0 }
    }
    const first = bucket(map, 2, make)
    first.total += 3
    expect(bucket(map, 2, make)).toBe(first)
    expect(bucket(map, 2, make).total).toBe(3)
    expect(created).toBe(1)
    expect(bucket(map, 3, make)).not.toBe(first)
  })

  it("cleanupAll executa todas as limpezas", () => {
    const calls: number[] = []
    cleanupAll(() => calls.push(1), () => calls.push(2))()
    expect(calls).toEqual([1, 2])
  })
})
