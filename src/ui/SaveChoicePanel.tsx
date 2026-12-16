// Tela de escolha de versão de save (apresentação): candidatos da
// versão desktop com origem, resumo dos slots e data; confirmação
// em dois passos dizendo que nada é apagado. Botões reais dentro de
// .game-overlay — teclado, mouse e gamepad (foco do
// useGamepadNavigation) funcionam sem código extra.
import { isSet, len, map, filter, join } from "../game/rows"
import { translators, type Locale } from "./i18n"
import {
  saveStatusText,
  candidateDate,
  candidateOriginLabel,
  candidateSummaryLines,
  formatBytes,
  type SaveCandidate,
  type SaveInspection,
} from "./saveChoice"
import { MenuItem, PanelShell, CardNote, MenuNote, Feedback, STATUS, useNull, List } from "./PanelShell"

export function SaveChoicePanel({
  inspections,
  busyKey,
  confirming,
  onConfirmingChange,
  error,
  notice,
  onResolve,
  onDismiss,
  locale,
}: {
  inspections: SaveInspection[]
  /** `${slot}:${candidateId}` em resolução, ou null. */
  busyKey: string | null
  // Confirmar versão é nível dentro da escolha e o estado mora na
  // página: Esc/B (goBack) volta um nível, sem dispensar o painel.
  confirming: string | null
  onConfirmingChange: (key: string | null) => void
  error: string | null
  notice: string | null
  onResolve: (slot: string, candidate: SaveCandidate) => void
  /** Decidir depois: fecha nesta sessão sem tocar em nenhuma versão. */
  onDismiss: () => void
  locale?: Locale
}) {
  const busy = isSet(busyKey)
  // Confirmação aberta arma o retorno: ao cancelar (Voltar ou
  // Esc/B) o candidato remonta e recebe o foco de volta — sem
  // isto caía no corpo, como ao abrir a confirmação.
  const [returned, setReturned] = useNull<string>()
  if (confirming && returned !== confirming) setReturned(confirming)
  // Tradutor do idioma uma vez só (enxugar JS), como nos painéis.
  const [tt, tp] = translators(locale, "saveChoice")

  return (
    <PanelShell prefix="saveChoice" cardClass="save-choice-card" locale={locale}>
        {!!len(inspections) && (
          <p className="save-choice-intro">
            {tp("intro")}
          </p>
        )}
        <Feedback className="save-choice-notice" role={STATUS}>{notice}</Feedback>
        <Feedback>{error}</Feedback>

        {map(inspections, inspection => {
          const { slot, localBackupCount, needsChoice, candidates } = inspection
          const { title, detail } = saveStatusText(inspection.status, locale)
          // Arquivo uma vez só: linha do cartão e nome da lista de
          // candidatos — com o título do painel, a lista repetia o
          // diálogo e, com mais de um slot, o mesmo nome por slot.
          const file = tp("file", { slot })
          return (
            <article key={slot} className="save-choice-slot">
              <h3>{title}</h3>
              <p>{detail}</p>
              <CardNote>
                {file}
                {isSet(localBackupCount) &&
                  ` · ${tp("localBackups", { count: localBackupCount })}`}
              </CardNote>

              {needsChoice && (
                <List c="save-choice-list" label={join([title, file])}>
                  {map(candidates, candidate => {
                    const { id, sizeBytes } = candidate
                    const key = `${slot}:${id}`
                    const open = confirming === key
                    // Origem uma vez só: cabeçalho do cartão,
                    // nome da lista do resumo e nome dos botões —
                    // "Continuar/Confirmar esta versão" repetido
                    // por candidato não dizia qual versão executa.
                    // Data/tamanho idem: cabeçalho e botão.
                    const origin = candidateOriginLabel(candidate, locale)
                    const meta = join(filter(
                      [candidateDate(candidate, locale), formatBytes(sizeBytes, locale)],
                      Boolean,
                    ))
                    const who = join(filter([origin, meta], Boolean))
                    const confirmLabel = tp(
                      busyKey === key ? "promoting" : "confirmButton",
                    )
                    const continueLabel = tp("continueWith")
                    // Id do aviso uma vez só: descrição do Confirmar.
                    const confirmId = "confirm-" + key
                    return (
                      <li key={key} className="save-choice-candidate">
                        <div className="save-choice-candidate-head">
                          <strong>{origin}</strong>
                          <MenuNote>{meta}</MenuNote>
                        </div>
                        {/* Pelo List da casca, com nome: <ul> cru
                            era lista sem nome na navegação por
                            listas, sem dizer de qual versão é. */}
                        <List c="save-choice-summary" label={origin}>
                          {map(candidateSummaryLines(candidate, locale), (line, index) => (
                            <li key={index}>{line}</li>
                          ))}
                        </List>
                        {/* Aviso montado vazio por candidato: nascer
                            preenchido no ramo da confirmação não
                            anunciava (foco vai direto ao Voltar). */}
                        <Feedback className="save-choice-confirm-text" id={confirmId}>
                          {open && tp("confirm")}
                        </Feedback>
                        {open ? (
                          <div className="save-choice-confirm">
                            <div className="save-choice-actions">
                              {/* Foco nasce no Voltar: com o foco no
                                  promover, Enter segurado/A duas vezes
                                  confirmava sem ler o aviso. */}
                              {/* Aviso é a descrição do Confirmar:
                                  focar dizia só o rótulo, sem o
                                  destino das outras cópias. */}
                              <MenuItem disabled={busy} ariaLabel={`${confirmLabel}: ${who}`} aria-describedby={confirmId} onClick={() => onResolve(slot, candidate)}>
                                {confirmLabel}
                              </MenuItem>
                              <MenuItem disabled={busy} autoFocus onClick={() => onConfirmingChange(null)}>
                                {tt("title.back")}
                              </MenuItem>
                            </div>
                          </div>
                        ) : (
                          <MenuItem disabled={busy} autoFocus={returned === key} ariaLabel={`${continueLabel}: ${who}`} onClick={() => onConfirmingChange(key)}>
                            {continueLabel}
                          </MenuItem>
                        )}
                      </li>
                    )
                  })}
                </List>
              )}
            </article>
          )
        })}

        {/* Foco nasce no decidir depois (padrão seguro): a escolha
            chega assíncrona e desmonta título/pausa/HUD — sem foco,
            o primeiro d-pad/Tab caía no candidato. Na confirmação
            quem foca é o Voltar dela. */}
        <MenuItem autoFocus={!confirming} onClick={onDismiss} disabled={busy} note={tp("decideLaterNote")}>{tp("decideLater")}</MenuItem>
    </PanelShell>
  )
}
