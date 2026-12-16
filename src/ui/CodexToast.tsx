// Toast discreto de verbete novo: canto inferior, aria-live educado, sem
// roubar foco. Some sozinho depois de um tempo (pausa com mouse/foco em
// cima, para dar tempo de ler/agir) e os botões são alcançáveis por
// teclado/gamepad pelo seletor de foco da casca. Reduzir movimento vale
// via CSS (.a11y-reduce-motion desliga a animação de entrada).
import { STATUS, useNull } from "./PanelShell"
import { useEffect, useRef } from "react"
import { codexEntryReference, type CodexEntry } from "./codex"
import { codexToastLabel } from "./codex-toast"
import { translator, type Locale } from "./i18n"

export const CODEX_TOAST_MS = 9000

/**
 * Pausa/auto-dismiss compartilhados dos toasts (verbete/conquista):
 * a pausa mora no id da frente, não num boolean que sobrevive à
 * troca — dispensar com mouse/foco em cima não prende o próximo.
 * Devolve o handler de segurar/soltar p/ mouse e foco do contêiner.
 */
export function useHeldToast(
  currentId: string | undefined,
  // Manual = botão dispensar (foco volta à pausa); o timer
  // chama sem arg e não pode roubar o foco de quem joga.
  onDismiss: (manual?: boolean) => void,
  autoDismissMs = CODEX_TOAST_MS,
) {
  const [heldId, setHeldId] = useNull<string>()
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss
  // null (solto) nunca é o id da frente (string) nem fila vazia
  // (undefined): igualdade estrita já diz se este toast está segurado.
  const held = heldId === currentId
  useEffect(() => {
    if (!currentId || held || autoDismissMs <= 0) return
    const timer = setTimeout(() => dismissRef.current(), autoDismissMs)
    return () => clearTimeout(timer)
  }, [currentId, held, autoDismissMs])
  return (id?: string) => () => setHeldId(id ?? null)
}

export function CodexToast({
  queue,
  onOpenCodex,
  onDismiss,
  autoDismissMs = CODEX_TOAST_MS,
  locale,
}: {
  queue: readonly CodexEntry[]
  onOpenCodex: () => void
  onDismiss: (manual?: boolean) => void
  autoDismissMs?: number
  locale?: Locale
}) {
  // Pausa pertence ao verbete da frente, não ao componente: dispensar
  // com o mouse/foco ainda em cima some com o elemento sem
  // mouseleave/blur, e um boolean preso fazia o próximo toast (que
  // nasce sob o mouse parado, sem mouseenter novo) nunca sumir
  // sozinho. Verbete novo só pausa com mouse/foco novo de verdade.
  // Verbete da frente uma vez só (enxugar JS): id, pausa e render.
  const [first] = queue
  const currentId = first?.id
  const hold = useHeldToast(currentId, onDismiss, autoDismissMs)
  const tt = translator(locale, "codexToast")
  // Prefixo das classes/ids uma vez só (enxugar JS).
  const toast = "codex-toast"
  const label = toast + "-label"
  const reference = toast + "-reference"
  const toastNote = label + " " + reference

  // Contêiner e rótulo sempre montados (vazios sem verbete, caixa
  // fora do fluxo via :has no CSS): nascendo já com o texto, a
  // live region não era anunciada, como nos feedbacks.
  return (
    <div
      className={toast}
      onMouseEnter={hold(currentId)}
      onMouseLeave={hold()}
      onFocus={hold(currentId)}
      onBlur={hold()}
    >
      {/* Live region só no rótulo: status no contêiner anunciava
          os botões junto a cada troca de verbete. Rótulo e
          referência são a descrição dos botões: focar "Abrir
          códice" dizia o verbo sem qual verbete abre. */}
      <span className={label} id={label} role={STATUS}>{codexToastLabel(queue, locale)}</span>
      {first && <>
        <span className={reference} id={reference}>{codexEntryReference(first, locale)}</span>
        <div className={toast + "-actions"}>
          <button className={toast + "-open"} onClick={onOpenCodex} aria-describedby={toastNote}>
            {tt("open")}
          </button>
          <button
            className={toast + "-dismiss"}
            onClick={() => onDismiss(true)}
            aria-label={tt("dismissAria")}
            aria-describedby={toastNote}
          >
            {tt("dismiss")}
          </button>
        </div>
      </>}
    </div>
  )
}
