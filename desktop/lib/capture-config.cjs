"use strict"

// Config estrita da captura press-kit (Agente 4, 2026-12-16): o
// script lia CAPTURE_SETTLE_MS/CAPTURE_TIMEOUT_MS com Number(...)
// direto — "abc" virava NaN, a espera de assentamento sumia e a
// captura saía antes de a cena assentar com o manifesto dizendo
// "capturada"; PLAYWRIGHT_CORE declarado só era consultado se o
// import do pacote falhasse (troca silenciosa de instalação, mesma
// classe já fechada no qa-lib); argumento desconhecido era
// ignorado — "--plna" rodava a captura inteira por cima das
// anteriores em vez de erro de uso. Config inválida aqui lança e
// quem chama sai 2 antes de plano/manifesto/navegador.

const fs = require("node:fs")
const path = require("node:path")

const CAPTURE_QUALITIES = ["baixa", "media", "alta"]
const CAPTURE_MODES = { "--plan": "plan", "--manifest-only": "manifest-only" }

function parseNumberEnv(env, name, fallback, { min, max }) {
  const raw = env[name]
  if (raw === undefined) return fallback
  const value = Number(raw)
  if (raw.trim() === "" || !Number.isFinite(value) || value < min || value > max)
    throw new Error(
      `${name}=${JSON.stringify(raw)} inválido — esperado número entre ${min} e ${max}`)
  return value
}

function parseCaptureArgs(argv) {
  if (argv.length === 0) return "capture"
  // Só chave própria é modo: CAPTURE_MODES["constructor"] herda
  // a função Object do protótipo, o modo virava função (nem
  // plan nem manifest-only) e a captura inteira rodava por cima
  // das anteriores, igual ao "--plna" (provado 2026-12-16).
  if (argv.length === 1 && Object.hasOwn(CAPTURE_MODES, argv[0]))
    return CAPTURE_MODES[argv[0]]
  throw new Error(
    `argumentos inválidos: ${argv.join(" ")} — uso: ` +
      "capture-press-kit.mjs [--plan | --manifest-only] (config é por env CAPTURE_*)")
}

// PLAYWRIGHT_CORE explícito manda, como QA_PLAYWRIGHT_CORE no
// qa-lib: válido é o que carrega; vazio/inexistente/sem index.mjs
// é erro de uso, nunca fallback p/ outra instalação.
function playwrightCoreEntry(env) {
  const dir = env.PLAYWRIGHT_CORE
  if (dir === undefined) return null
  const entry = dir.trim() === "" ? null : path.join(dir, "index.mjs")
  let isFile = false
  try {
    isFile = entry !== null && fs.statSync(entry).isFile()
  } catch {
    isFile = false
  }
  if (!isFile)
    throw new Error(
      `PLAYWRIGHT_CORE=${JSON.stringify(dir)} inválido — esperado ` +
        "diretório do playwright-core com index.mjs existente")
  return entry
}

function parseCaptureConfig(env = {}, argv = []) {
  const mode = parseCaptureArgs(argv)
  const quality = env.CAPTURE_QUALITY ?? "baixa"
  if (!CAPTURE_QUALITIES.includes(quality))
    throw new Error(
      `CAPTURE_QUALITY=${JSON.stringify(quality)} inválido — ` +
        `esperado um de: ${CAPTURE_QUALITIES.join(", ")}`)
  // Rótulo da build no manifesto: vazio apagaria a identificação
  // que a folha de hardware/press exige p/ comparar capturas.
  const buildLabel = env.CAPTURE_BUILD === undefined
    ? null
    : env.CAPTURE_BUILD.trim()
  if (buildLabel === "")
    throw new Error("CAPTURE_BUILD vazio — identifique a build ou remova a variável")
  return {
    mode,
    quality,
    settleMs: parseNumberEnv(env, "CAPTURE_SETTLE_MS", 8_000, { min: 0, max: 120_000 }),
    timeoutMs: parseNumberEnv(env, "CAPTURE_TIMEOUT_MS", 180_000, { min: 1_000, max: 900_000 }),
    playwrightCoreEntry: playwrightCoreEntry(env),
    buildLabel,
  }
}

module.exports = { CAPTURE_QUALITIES, parseCaptureArgs, parseCaptureConfig }
