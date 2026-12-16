// Fim de arco / modo livre / créditos (rodada 11, frente 6).
//
// Derivação pura a partir do contrato da frente 4 (objectiveSnapshot +
// beatOf, via gameplayUiSnapshot): a campanha termina no arco quando a
// fase é "selada" (status vitoria / aliança feita, beat 19). Nenhum
// estado novo é inventado aqui — o modo livre é pós-história declarada
// (E, decisão do dono) re-derivável do slot salvo, então não precisa de
// campo novo no save: continuar um slot selado oferece o modo livre de
// novo. Dispensa da tela é só da sessão (ArcaPage).
//
// Créditos sóbrios: fontes da base (docs/BASE-BIBLICA.md e
// docs/DEPOIS-DA-SAIDA.md), camadas T/I/R/E e escolhas declaradas.
// Equipe, data e preço NÃO estão definidos: a tela diz isso em vez de
// inventar lançamento (mesma régua da página Steam, frente 7).
import type { GameplayUiSnapshot } from "./gameplayBridge"
import { SCREEN_PLAYING } from "./GameShell"
import { isSet, join, push } from "../game/rows"
import { SELADA } from "../game"
import { t, type Locale, type ShellStringKey } from "./i18n"

export interface EndgameState {
  /** Campanha concluída: aliança feita (fase selada do contrato). */
  campaignComplete: boolean
  /** Modo livre pode ser oferecido (só depois do arco, nunca antes). */
  freeModeAvailable: boolean
  /** Beat narrativo atual (1..19) vindo do contrato. */
  beat: number
  /** Derrota do modo padrão com motivo; null fora dela. */
  defeat: "prazo" | "fome" | null
}

export function endgameState(
  snapshot: Pick<GameplayUiSnapshot, "beat" | "objective" | "defeat">,
): EndgameState {
  const campaignComplete = snapshot.objective.phase === SELADA
  return {
    campaignComplete,
    // Beat sozinho não libera: beat 19 também é o epílogo registrado no
    // códice; quem fecha a campanha é a fase do núcleo.
    freeModeAvailable: campaignComplete,
    beat: snapshot.beat,
    defeat: snapshot.defeat,
  }
}

/**
 * A tela de fim aparece uma vez por sessão ao alcançar o arco jogando;
 * dispensada (modo livre ou título), não reabre sozinha na mesma sessão.
 * Slot já selado ao continuar também a mostra: é o fechamento da
 * campanha daquele save, não um pop-up repetido por frame. Fora do
 * modo construção a cena é a arca finalizada p/ explorar e nenhuma
 * das duas telas interrompe: fim/derrota só onde a história roda
 * (ligar o modo devolve o fechamento daquele save).
 */
function shouldShowEnd(input: {
  reached: boolean
  screen: "title" | "playing" | "paused"
  dismissed: boolean
  panelOpen: boolean
  constructionMode: boolean
}): boolean {
  return (
    input.constructionMode &&
    input.reached &&
    input.screen === SCREEN_PLAYING &&
    !input.dismissed &&
    !input.panelOpen
  )
}

export function shouldShowEnding(input: {
  endgame: EndgameState
  screen: "title" | "playing" | "paused"
  dismissed: boolean
  panelOpen: boolean
  constructionMode: boolean
}): boolean {
  return shouldShowEnd({ ...input, reached: input.endgame.campaignComplete })
}

/** Tela de derrota: mesma régua da tela de fim (uma vez por sessão). */
export function shouldShowDefeat(input: {
  endgame: EndgameState
  screen: "title" | "playing" | "paused"
  dismissed: boolean
  panelOpen: boolean
  constructionMode: boolean
}): boolean {
  return shouldShowEnd({ ...input, reached: isSet(input.endgame.defeat) })
}

/** Seções dos créditos, na ordem da tela. Chaves i18n PT/EN. */
export const CREDITS_SECTIONS: readonly {
  titleKey: ShellStringKey
  bodyKey: ShellStringKey
}[] = [
  { titleKey: "credits.spineTitle", bodyKey: "credits.spine" },
  { titleKey: "credits.layersTitle", bodyKey: "credits.layers" },
  { titleKey: "credits.consultedTitle", bodyKey: "credits.consulted" },
  { titleKey: "credits.choicesTitle", bodyKey: "credits.choices" },
]

/** Texto completo dos créditos num idioma (para teste e acessibilidade). */
export function creditsText(locale: Locale): string {
  const parts = [t(locale, "credits.title"), t(locale, "credits.intro")]
  for (const section of CREDITS_SECTIONS) {
    push(parts, t(locale, section.titleKey), t(locale, section.bodyKey))
  }
  push(parts, t(locale, "credits.teamNote"), t(locale, "credits.languageNote"))
  return join(parts, "\n")
}
