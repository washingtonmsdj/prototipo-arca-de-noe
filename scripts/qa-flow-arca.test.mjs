// Agente 4 (2026-12-16): o fluxo QA do CI só exigia a palavra
// "objetivo" no HUD — aprovaria o objetivo fantasma da obra fora do
// modo construção, que o smoke de produção já reprova. O fluxo tem
// de usar a mesma régua (isProductionHudText) e conferir que a pausa
// do padrão jogável não oferece os painéis de ação da história.
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const flow = readFileSync(new URL("./qa-flow-arca.mjs", import.meta.url), "utf8")
const frame = readFileSync(new URL("./qa-frame-arca.mjs", import.meta.url), "utf8")

describe("qa-flow-arca régua do padrão jogável", () => {
  it("HUD conferido pela mesma régua do smoke de produção", () => {
    expect(flow).toContain("isProductionHudText")
    expect(flow).not.toMatch(/\/objetivo\/i\.test\(hudText\)/)
  })

  // "Novo jogo" abre o nível de confirmação no título (GameShell:
  // confirmingNew) — sem clicar "Confirmar novo jogo" o fluxo e o
  // frame-nightly esperam o botão Pausar até o timeout e nunca
  // entram no jogo. O smoke de produção já confirma; estes dois
  // ficaram para trás (Agente 4, 2026-12-16).
  it("fluxo e frame confirmam o novo jogo antes de esperar o HUD", () => {
    for (const src of [flow, frame]) {
      const confirm = src.indexOf("Confirmar novo jogo")
      const pause = src.indexOf("Pausar")
      expect(confirm).toBeGreaterThan(-1)
      expect(confirm).toBeLessThan(pause)
    }
  })

  it("pausa sem painéis de ação fora do modo construção", () => {
    for (const label of [
      "Ordens da família",
      "Estoque e alimento",
      "A obra por etapa",
      "HUD da viagem",
    ]) expect(flow).toContain(label)
  })
})
