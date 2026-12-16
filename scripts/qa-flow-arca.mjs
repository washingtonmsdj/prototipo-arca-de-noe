#!/usr/bin/env node
// QA flow gate (Frente 8): real clicks through the game shell —
// título → Novo jogo → Confirmar novo jogo → HUD → Esc/pausa →
// Salvar e voltar ao título →
// Continuar → recarregar e Continuar de novo — asserting the save in
// localStorage at each step. GLBs are stubbed (same rationale as
// qa-smoke-arca.mjs: shell behaviour, not software rendering, is the gate).
// Run after `npm run build`. Timeout: QA_FLOW_TIMEOUT_MS (default 60s).
import { launchArcaPage } from "./qa-lib.mjs"
import { isProductionHudText } from "./qa-smoke-producao.mjs"
import { assertNoQaArgs, parseQaNumberEnv, qaConfigOrExit } from "./qa-env.mjs"

const timeoutMs = qaConfigOrExit(() => {
  assertNoQaArgs(process.argv.slice(2), "qa-flow-arca")
  return parseQaNumberEnv(process.env, "QA_FLOW_TIMEOUT_MS", 60_000,
    { min: 1_000, max: 900_000 })
})
const SAVE_KEY = "arca-de-noe:save"
const failures = []
const steps = []
const step = (name, ok, detail = "") => {
  steps.push(name)
  console.log(`${ok ? "ok  " : "FALHA"} ${name}${detail ? ` · ${detail}` : ""}`)
  if (!ok) failures.push(`${name}${detail ? `: ${detail}` : ""}`)
}

const { page, base, errors, close, stubbedCount, missingAssetFailures } = await launchArcaPage({
  viewport: { width: 800, height: 500 },
})
// Qualidade baixa (sem sombras, DPR 1): o gate é do fluxo da casca, não do
// render — em software WebGL isso corta o custo por frame drasticamente.
await page.addInitScript(() => {
  if (!localStorage.getItem("arca-de-noe:settings")) {
    localStorage.setItem("arca-de-noe:settings", JSON.stringify({
      schemaVersion: 1, quality: "baixa", sensitivity: 1, volume: 0,
      fontScale: 1, highContrast: false, reduceMotion: true,
    }))
  }
})
page.setDefaultTimeout(timeoutMs)
const btn = (name) => page.getByRole("button", { name, exact: false }).first()
async function readSave() {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    try { return JSON.parse(raw) } catch { return { __corrompido: raw.slice(0, 120) } }
  }, SAVE_KEY)
}
function validSave(save) {
  return (
    save && save.schemaVersion === 2 && typeof save.activeSlotId === "string" &&
    Array.isArray(save.slots) && save.slots.length >= 1 &&
    save.slots.some((s) => s.slotId === save.activeSlotId &&
      typeof s.savedAt === "string" && !Number.isNaN(Date.parse(s.savedAt)) &&
      typeof s.doorOpen === "boolean" && typeof s.birds === "boolean")
  )
}

try {
  const started = Date.now()
  await page.goto(`${base}/arca`, { waitUntil: "domcontentloaded", timeout: timeoutMs })

  // 1. Título, contexto limpo: Continuar desabilitado, sem save.
  await btn("Novo jogo").waitFor({ timeout: timeoutMs })
  step("título visível", true)
  step("Continuar desabilitado sem save", await btn("Continuar").isDisabled())
  step("localStorage sem save no título", (await readSave()) === null)

  // 2. Novo jogo → confirmação no título → HUD do padrão jogável
  // (explorar a arca finalizada, sem objetivo fantasma da obra) e
  // botão de pausa. Mesma régua do smoke de produção: só "objetivo"
  // aprovaria o HUD fantasma. Sem confirmar, "Novo jogo" só abre o
  // nível de confirmação e o Pausar nunca aparece.
  await btn("Novo jogo").click()
  await btn("Confirmar novo jogo").click()
  await page.getByRole("button", { name: /Pausar/ }).waitFor({ timeout: timeoutMs })
  const hudText = await page.locator(".game-hud").innerText().catch(() => "")
  step("HUD de exploração após Novo jogo", isProductionHudText(hudText),
    hudText.split("\n").slice(0, 2).join(" · "))
  const save1 = await readSave()
  step("save gravado ao entrar no jogo", validSave(save1),
    save1 ? `slot ativo=${save1.activeSlotId}` : "ausente")

  // 3. Esc → pausa; Salvar e voltar ao título → Continuar habilitado.
  await page.keyboard.press("Escape")
  await page.getByRole("heading", { name: "Pausa" }).waitFor({ timeout: timeoutMs })
  step("Esc abre a pausa", true)
  // Fora do modo construção a cena não avança a partida: os painéis
  // de ação da história não podem ser oferecidos na pausa.
  const actionPanels = ["Ordens da família", "Estoque e alimento",
    "A obra por etapa", "HUD da viagem"]
  const offered = []
  for (const label of actionPanels)
    if (await btn(label).isVisible().catch(() => false)) offered.push(label)
  step("pausa sem painéis de ação fora do modo construção",
    offered.length === 0, offered.join(", "))
  await btn("Salvar e voltar ao título").click()
  await btn("Novo jogo").waitFor({ timeout: timeoutMs })
  step("voltar ao título após salvar", true)
  step("Continuar habilitado com save", await btn("Continuar").isEnabled())
  const save2 = await readSave()
  step("save válido após salvar/voltar", validSave(save2),
    save2?.slots?.[0] ? `savedAt=${save2.slots[0].savedAt}` : "ausente")

  // 4. Continuar → HUD de novo; pausa pelo botão; Continuar jogando.
  await btn("Continuar").click()
  await page.getByRole("button", { name: /Pausar/ }).waitFor({ timeout: timeoutMs })
  step("Continuar restaura o jogo (HUD)", true)
  await page.getByRole("button", { name: /Pausar/ }).click()
  await page.getByRole("heading", { name: "Pausa" }).waitFor({ timeout: timeoutMs })
  await btn("Continuar jogando").click()
  await page.getByRole("button", { name: /Pausar/ }).waitFor({ timeout: timeoutMs })
  step("pausa pelo botão e Continuar jogando", true)

  // 5. Nova página no mesmo contexto (mesmo localStorage): o save
  // sobrevive e o Continuar segue vivo. Reload da mesma página trava em
  // software WebGL com a main thread saturada pelo render; página nova
  // prova a mesma persistência sem depender disso.
  const page2 = await page.context().newPage()
  await page2.goto(`${base}/arca`, { waitUntil: "commit", timeout: timeoutMs })
  await page2.getByRole("button", { name: "Novo jogo" }).waitFor({ timeout: timeoutMs })
  step("em página nova, Continuar habilitado (persistência)",
    await page2.getByRole("button", { name: "Continuar" }).first().isEnabled())
  const save3 = await page2.evaluate((key) => {
    try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
  }, SAVE_KEY)
  step("save íntegro em página nova", validSave(save3))
  await page2.close()

  const alert = await page.evaluate(
    () => document.querySelector('[role="alert"]')?.textContent ?? null)
  if (alert) failures.push(`error boundary disparou: ${alert}`)
  if (stubbedCount() < 3)
    failures.push(`esperava 3 GLBs de runtime requisitados, stub atendeu ${stubbedCount()}`)
  failures.push(...errors)
  // 404 registrado pelo servidor QA reprova direto: loader com
  // fallback e console limpo não mascara asset ausente (Agente 4).
  failures.push(...missingAssetFailures())
  console.log(`fluxo título→jogo→pausa→save→continuar→página nova em ` +
    `${((Date.now() - started) / 1000).toFixed(1)}s · ${steps.length} passos · erros=${errors.length}`)
} catch (error) {
  failures.push(`exceção: ${String(error).slice(0, 500)}`)
  failures.push(...errors)
  failures.push(...missingAssetFailures())
} finally {
  await close()
}

for (const f of failures) console.log(`FALHA: ${f}`)
console.log(failures.length === 0 ? "FLUXO OK" : "FLUXO FALHOU")
process.exit(failures.length === 0 ? 0 : 1)
