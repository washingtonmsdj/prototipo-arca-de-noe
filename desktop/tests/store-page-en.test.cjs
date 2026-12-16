"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")

const { STORE_PAGE_EN, validateStorePageEn } = require("../lib/store-page-en.cjs")

const doc = fs.readFileSync(
  path.join(__dirname, "..", "..", "docs", "PAGINA-STEAM.md"),
  "utf8",
)
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim()
const docNorm = normalize(doc)

test("página EN válida: limite, glossário, números, sem data/preço", () => {
  assert.deepEqual(validateStorePageEn(), [])
  assert.ok(STORE_PAGE_EN.shortDescription.length <= 300)
})

test("doc espelha a fonte EN (paridade PT→EN sem deriva)", () => {
  const blocks = [
    STORE_PAGE_EN.shortDescription,
    ...STORE_PAGE_EN.about,
    ...STORE_PAGE_EN.features,
    STORE_PAGE_EN.earlyAccess.why,
    STORE_PAGE_EN.earlyAccess.currentState,
    STORE_PAGE_EN.earlyAccess.planned,
    STORE_PAGE_EN.earlyAccess.saves,
    STORE_PAGE_EN.privacy,
    STORE_PAGE_EN.languageDisclosure,
    STORE_PAGE_EN.matureContent,
  ]
  for (const block of blocks) {
    assert.ok(docNorm.includes(normalize(block)), `bloco EN ausente no doc: ${block.slice(0, 60)}…`)
  }
})

test("números da PT presentes na EN e vice-versa", () => {
  for (const n of ["300 × 50 × 30", "162", "128"]) {
    assert.ok(doc.includes(n), `PT sem ${n}`)
  }
  assert.ok(doc.includes("1.092") && docNorm.includes("1,092"))
  assert.ok(doc.includes("135–156"))
})

test("EA não vende como futura fase já jogável nem esconde animais temporários", () => {
  assert.match(STORE_PAGE_EN.earlyAccess.why, /full arc is already playable/i)
  assert.match(STORE_PAGE_EN.earlyAccess.why, /temporary/i)
  assert.doesNotMatch(STORE_PAGE_EN.earlyAccess.why, /next phase/i)
  assert.doesNotMatch(doc, /developing the next phase/i)
})

test("EN não promete idioma completo nem recurso sem gate", () => {
  assert.match(STORE_PAGE_EN.languageDisclosure, /can be selected in settings/)
  assert.match(STORE_PAGE_EN.languageDisclosure, /still in Brazilian Portuguese/)
  assert.doesNotMatch(JSON.stringify(STORE_PAGE_EN), /Steam Deck Verified|full controller/i)
})
