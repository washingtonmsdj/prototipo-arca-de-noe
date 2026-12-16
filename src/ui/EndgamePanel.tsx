// Tela de fim de arco, entrada do modo livre e créditos (rodada 11).
// Apresentação pura: quem deriva o estado do contrato e guarda a
// dispensa da sessão é a ArcaPage (ver endgame.ts). O arco é dado, não
// troféu: sem placar de desempenho, sem conquista do beat 18 e sem
// inventar equipe/data/preço nos créditos.
import { map } from "../game/rows"
import { CREDITS_SECTIONS } from "./endgame"
import { translator, translators, type Locale } from "./i18n"
import { MenuItem, PanelShell, PANEL_CREDITS, CardNote, MENU } from "./PanelShell"

const BODY = "endgame-body"

function EndScreen({
  locale,
  kind,
  body,
  note,
  items,
  returnedPanel,
}: {
  locale?: Locale
  kind: "end" | "defeat"
  body: string
  note: string
  // Primário, créditos e (no fim) título, em tabela (enxugar JS).
  items: readonly (readonly [() => void, string, string?])[]
  returnedPanel?: string | null
}) {
  const tt = translator(locale)
  // Créditos abertos daqui desmontam esta tela: fechar devolve o
  // foco ao item Créditos (segundo), não ao primário (como
  // título/pausa). Retorno de outro painel (estoque/viagem da
  // passagem) não rouba o foco do primário.
  const returnedCredits = returnedPanel === PANEL_CREDITS
  // Contexto é a descrição do item primário: o foco inicial cai
  // nele e o leitor de tela dizia só o verbo, sem corpo/nota
  // acima do menu. Só o primário — créditos/título não releem.
  const noteId = "endgame-note"
  return (
    <PanelShell
      label={tt(`${kind}.aria` as "end.aria")}
      cardClass="endgame-card"
      eyebrow={tt(kind === "end" ? "end.eyebrow" : "difficulty.padrao")}
      title={tt(`${kind}.title` as "end.title")}
    >
        <p className={BODY} id={BODY}>{body}</p>
        <CardNote id={noteId}>{note}</CardNote>
        {/* Sem aria-label no nav: era o mesmo rótulo do diálogo
            que o contém — landmark e diálogo anunciavam igual. */}
        <nav className={MENU}>
          {map(items, ([onClick, text, itemNote], index) => (
            <MenuItem
              key={text}
              onClick={onClick}
              autoFocus={index < 2 && (index ? returnedCredits : !returnedCredits)}
              aria-describedby={!index ? BODY + " " + noteId : undefined}
              note={itemNote}
            >
              {text}
            </MenuItem>
          ))}
        </nav>
    </PanelShell>
  )
}

export function EndingScreen({
  locale,
  codexOpened,
  achievementsReached,
  onFreeMode,
  onCredits,
  onTitle,
  returnedPanel,
}: {
  locale?: Locale
  /** Painel fechado por último: créditos devolvem o foco ao item. */
  returnedPanel?: string | null
  /** Verbetes abertos no perfil do códice (número real, não meta). */
  codexOpened: number
  /** Marcos alcançados no estado atual (o arco não é um deles). */
  achievementsReached: number
  onFreeMode: () => void
  onCredits: () => void
  onTitle: () => void
}) {
  // Só chaves end.* aqui: prefixo no tradutor (enxugar JS).
  const tt = translator(locale, "end")
  return (
    <EndScreen
      locale={locale}
      kind="end"
      body={tt("body")}
      note={tt("summary", {
        codex: codexOpened,
        achievements: achievementsReached,
      })}
      items={[
        [onFreeMode, tt("freeMode"), tt("freeModeNote")],
        [onCredits, tt("credits")],
        [onTitle, tt("titleScreen")],
      ]}
      returnedPanel={returnedPanel}
    />
  )
}

export function DefeatScreen({
  locale,
  reason,
  onCredits,
  onTitle,
  returnedPanel,
}: {
  locale?: Locale
  returnedPanel?: string | null
  /** Motivo derivado do estado do núcleo (prazo da obra ou fome). */
  reason: "prazo" | "fome"
  onCredits: () => void
  onTitle: () => void
}) {
  const [tt, tp] = translators(locale, "defeat")
  return (
    <EndScreen
      locale={locale}
      kind="defeat"
      body={tp(reason === "fome" ? "bodyFome" : "bodyPrazo")}
      note={tp("note")}
      items={[
        [onTitle, tt("end.titleScreen")],
        [onCredits, tt("end.credits")],
      ]}
      returnedPanel={returnedPanel}
    />
  )
}

export function CreditsPanel({
  locale,
  onClose,
}: {
  locale?: Locale
  onClose: () => void
}) {
  const [tt, tp] = translators(locale, PANEL_CREDITS)
  return (
    <PanelShell prefix={PANEL_CREDITS} locale={locale} onClose={onClose}>
        {/* Texto longo sem focável dentro: região rolável focável
            (como a lista de conquistas) p/ teclado/controle
            alcançarem e rolarem — só o Voltar deixava o topo
            inalcançável no d-pad. */}
        <section
          className="credits-scroll"
          tabIndex={0}
          aria-label={tt("listName.creditsScroll")}
        >
          <p className={BODY}>{tp("intro")}</p>
          {map(CREDITS_SECTIONS, ({ titleKey, bodyKey }) => (
            <div key={titleKey} className="credits-section">
              <h3>{tt(titleKey)}</h3>
              <p>{tt(bodyKey)}</p>
            </div>
          ))}
          <CardNote>{tp("teamNote")}</CardNote>
          <CardNote>{tp("languageNote")}</CardNote>
        </section>
    </PanelShell>
  )
}
