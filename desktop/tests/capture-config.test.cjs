"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

const { parseCaptureConfig } = require("../lib/capture-config.cjs")

test("captura press-kit: padrão vigente sem env nem argumento", () => {
  assert.deepEqual(parseCaptureConfig({}, []), {
    mode: "capture",
    quality: "baixa",
    settleMs: 8_000,
    timeoutMs: 180_000,
    playwrightCoreEntry: null,
    buildLabel: null,
  })
  assert.equal(parseCaptureConfig({}, ["--plan"]).mode, "plan")
  assert.equal(parseCaptureConfig({}, ["--manifest-only"]).mode, "manifest-only")
})

test("captura press-kit: argumento desconhecido/repetido/combinado é erro de uso", () => {
  // "--plna" antes rodava a captura inteira por cima das anteriores.
  // "constructor"/"toString" herdavam função do protótipo como
  // modo e a captura inteira rodava por cima das anteriores.
  for (const argv of [["--plna"], ["--plan", "--manifest-only"], ["--plan", "--plan"], ["extra"], ["constructor"], ["toString"], ["__proto__"]])
    assert.throws(() => parseCaptureConfig({}, argv), /argumentos inválidos/)
})

test("captura press-kit: env inválida não vira NaN nem qualidade inventada", () => {
  for (const env of [
    { CAPTURE_QUALITY: "ultra" },
    { CAPTURE_QUALITY: "" },
    { CAPTURE_SETTLE_MS: "abc" },
    { CAPTURE_SETTLE_MS: "" },
    { CAPTURE_SETTLE_MS: "-1" },
    { CAPTURE_TIMEOUT_MS: "xyz" },
    { CAPTURE_TIMEOUT_MS: "999" },
    { CAPTURE_TIMEOUT_MS: "900001" },
    { CAPTURE_BUILD: "  " },
  ])
    assert.throws(() => parseCaptureConfig(env, []), /inválid|vazio/)
  const ok = parseCaptureConfig(
    { CAPTURE_QUALITY: "alta", CAPTURE_SETTLE_MS: "0", CAPTURE_BUILD: " enxugada 2026-12-16 " },
    [],
  )
  assert.equal(ok.quality, "alta")
  assert.equal(ok.settleMs, 0)
  assert.equal(ok.buildLabel, "enxugada 2026-12-16")
})

test("captura press-kit: PLAYWRIGHT_CORE explícito manda, inválido não cai p/ outra instalação", () => {
  for (const dir of ["", "  ", "/nao/existe", __dirname])
    assert.throws(
      () => parseCaptureConfig({ PLAYWRIGHT_CORE: dir }, []),
      /PLAYWRIGHT_CORE=.*inválido/)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arca-capture-config-"))
  try {
    fs.writeFileSync(path.join(dir, "index.mjs"), "export const chromium = {}\n")
    assert.equal(
      parseCaptureConfig({ PLAYWRIGHT_CORE: dir }, []).playwrightCoreEntry,
      path.join(dir, "index.mjs"))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("script de captura usa a config estrita e sai 2 antes de capturar", () => {
  const script = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "capture-press-kit.mjs"), "utf8")
  assert.match(script, /parseCaptureConfig\(process\.env, process\.argv\.slice\(2\)\)/)
  assert.match(script, /FALHA de uso/)
  assert.match(script, /process\.exit\(2\)/)
  // Sem leitura solta que reintroduza NaN/fallback silencioso.
  assert.doesNotMatch(script, /Number\(process\.env\.CAPTURE_/)
  assert.doesNotMatch(script, /process\.env\.PLAYWRIGHT_CORE/)
  assert.doesNotMatch(script, /process\.argv\.includes/)
})
