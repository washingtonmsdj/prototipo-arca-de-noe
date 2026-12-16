// Fim de arco / modo livre / créditos (rodada 11): derivação do
// contrato real, dispensa da sessão e créditos sem invenção.
import { describe, expect, it } from "vitest"
import { createGame, createVoyage } from "../game"
import { creditsText, endgameState, shouldShowDefeat, shouldShowEnding } from "./endgame"
import { gameplayUiSnapshot } from "./gameplayBridge"
import { LOCALES, t } from "./i18n"

function sealedSnapshot() {
  const state = createGame()
  state.status = "vitoria"
  return gameplayUiSnapshot(state)
}

describe("fim de arco e modo livre", () => {
  it("campanha só termina na fase selada do contrato; modo livre idem", () => {
    const fresh = endgameState(gameplayUiSnapshot(createGame()))
    expect(fresh.campaignComplete).toBe(false)
    expect(fresh.freeModeAvailable).toBe(false)

    const sealed = endgameState(sealedSnapshot())
    expect(sealed.campaignComplete).toBe(true)
    expect(sealed.freeModeAvailable).toBe(true)
    expect(sealed.beat).toBe(19)
  })

  it("tela de fim: só jogando, uma vez por sessão, sem painel por cima", () => {
    const endgame = endgameState(sealedSnapshot())
    const base = { endgame, screen: "playing" as const, dismissed: false, panelOpen: false, constructionMode: true }
    expect(shouldShowEnding(base)).toBe(true)
    expect(shouldShowEnding({ ...base, dismissed: true })).toBe(false)
    expect(shouldShowEnding({ ...base, panelOpen: true })).toBe(false)
    expect(shouldShowEnding({ ...base, screen: "title" })).toBe(false)
    expect(shouldShowEnding({ ...base, screen: "paused" })).toBe(false)
    // Fora do modo construção a cena é a arca finalizada p/ explorar:
    // o fechamento da campanha só interrompe onde a história roda.
    expect(shouldShowEnding({ ...base, constructionMode: false })).toBe(false)
    const notDone = endgameState(gameplayUiSnapshot(createGame()))
    expect(shouldShowEnding({ ...base, endgame: notDone })).toBe(false)
  })

  it("derrota do modo padrão tem tela e motivo; história nunca", () => {
    expect(gameplayUiSnapshot(createGame()).defeat).toBeNull()

    const prazo = createGame(undefined, undefined, { difficulty: "padrao" })
    prazo.status = "derrota"
    const prazoEnd = endgameState(gameplayUiSnapshot(prazo))
    expect(prazoEnd.defeat).toBe("prazo")
    expect(prazoEnd.campaignComplete).toBe(false)
    expect(prazoEnd.freeModeAvailable).toBe(false)

    const fome = createGame(undefined, undefined, { difficulty: "padrao" })
    fome.voyage = createVoyage(undefined, 180)
    fome.voyage.condition = 0
    fome.status = "derrota"
    expect(gameplayUiSnapshot(fome).defeat).toBe("fome")
    // Objetivo vigente diz a causa real: derrota por fome na viagem
    // não é "prazo da obra" (a fase do contrato segue prazo_esgotado).
    expect(gameplayUiSnapshot(fome).objectiveText).toContain("provisão")
    expect(gameplayUiSnapshot(fome).objectiveText).not.toContain("prazo")
    expect(gameplayUiSnapshot(fome, "en-US").objectiveText).toContain(
      "provision",
    )
    expect(gameplayUiSnapshot(prazo).objectiveText).toContain("prazo")

    const base = { endgame: prazoEnd, screen: "playing" as const, dismissed: false, panelOpen: false, constructionMode: true }
    expect(shouldShowDefeat(base)).toBe(true)
    expect(shouldShowDefeat({ ...base, dismissed: true })).toBe(false)
    expect(shouldShowDefeat({ ...base, panelOpen: true })).toBe(false)
    expect(shouldShowDefeat({ ...base, screen: "title" })).toBe(false)
    // Save derrotado fora do modo construção explora a arca finalizada;
    // a derrota só bloqueia onde a partida roda (sem saída p/ explorar).
    expect(shouldShowDefeat({ ...base, constructionMode: false })).toBe(false)
    expect(shouldShowEnding(base)).toBe(false)

    // Texto sóbrio nos dois idiomas: regra do modo, relato intacto,
    // caminho de volta declarado (novo jogo / modo História).
    expect(t("pt-BR", "defeat.bodyPrazo")).toContain("prazo da obra")
    expect(t("pt-BR", "defeat.bodyFome")).toContain("provisão")
    expect(t("pt-BR", "defeat.note")).toContain("modo História")
    expect(t("en-US", "defeat.bodyPrazo")).toContain("deadline")
    expect(t("en-US", "defeat.bodyFome")).toContain("provision")
    expect(t("en-US", "defeat.note")).toContain("Story mode")
  })

  it("arco é dado, não troféu; modo livre é E declarado nos dois idiomas", () => {
    expect(t("pt-BR", "end.body")).toContain("não prêmio conquistado")
    expect(t("en-US", "end.body")).toContain("not a prize earned")
    expect(t("pt-BR", "end.summary", { codex: 51, achievements: 3 })).toContain(
      "não é conquista",
    )
    expect(t("pt-BR", "end.freeModeNote")).toContain("(E)")
    expect(t("en-US", "end.freeModeNote")).toContain("(E)")
    expect(t("pt-BR", "end.freeModeObjective")).toContain("sem objetivo obrigatório")
    // Honestidade de integração: vale do pouso no modo construção,
    // arca finalizada fora dele — sem prometer integração futura.
    expect(t("pt-BR", "end.freeModeNote")).toContain("vale do pouso")
    expect(t("pt-BR", "end.freeModeNote")).not.toContain("quando a integração")
    expect(t("en-US", "end.freeModeNote")).toContain("landing valley")
  })

  it("créditos citam fontes/camadas e não inventam equipe, data ou preço", () => {
    for (const locale of LOCALES) {
      const text = creditsText(locale)
      expect(text).toContain("T")
      expect(text).toContain("Jubile")
      expect(text).toContain("162")
      expect(text).toContain("Calvin")
      // Sem ano de lançamento, preço ou moeda inventados.
      expect(text).not.toMatch(/\b20\d{2}\b/)
      expect(text).not.toMatch(/R\$|US\$|€|\$\s?\d/)
      expect(text.toLowerCase()).not.toContain("steam")
    }
    expect(creditsText("pt-BR")).toContain("ainda não estão definidos")
    expect(creditsText("en-US")).toContain("not settled yet")
    // Localização declarada também aqui: códice incluído nos dois idiomas.
    expect(creditsText("pt-BR")).toContain("códice em português e inglês")
    expect(creditsText("en-US")).toContain("codex are in Portuguese and English")
  })
})
