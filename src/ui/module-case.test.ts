// Regressão (Agente 3): módulos da lane não podem diferir só pela
// caixa do nome (CodexToast.tsx × codexToast.ts etc.). Em filesystem
// case-insensitive (Windows/Steam) os dois arquivos colidem e o
// bundler resolve o import de dados para o componente. Módulo de
// dados que acompanha painel usa kebab-case (codex-toast.ts,
// embark-hud.ts, stock-panel.ts, work-panel.ts, voyage-hud.ts).
import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

describe("nomes de módulo da lane", () => {
  it("nenhum par difere só pela caixa do basename", () => {
    for (const dir of ["src/ui", "src/game"]) {
      const seen = new Map<string, string>()
      for (const file of readdirSync(dir)) {
        const base = file.replace(/\.[^.]+$/, "").toLowerCase()
        expect(seen.get(base), `${dir}: ${seen.get(base)} × ${file}`).toBeUndefined()
        seen.set(base, file)
      }
    }
  })

  it("painéis sem jargão interno visível ao jogador (beat/contrato)", () => {
    for (const file of ["JournalPanel.tsx", "AchievementsPanel.tsx"]) {
      const source = readFileSync(`src/ui/${file}`, "utf8")
      expect(source, file).not.toMatch(/>\s*Beat \{|contrato ainda/)
    }
  })
})
