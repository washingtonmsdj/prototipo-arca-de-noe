// Fila do toast de verbete novo do códice: discreto, um por vez, sem
// roubar foco de quem está jogando de gamepad/teclado. A lógica é pura
// para ser testável; o componente (CodexToast.tsx) só apresenta.
import { len, setOf, map, slice, filter } from "../game/rows"
import { codexEntryTitle, type CodexEntry } from "./codex"
import { t, type Locale } from "./i18n"

/** Acrescenta verbetes recém-desbloqueados sem duplicar os já na fila. */
export function enqueueCodexToasts(
  queue: readonly CodexEntry[],
  newlyUnlocked: readonly CodexEntry[],
): CodexEntry[] {
  const known = setOf(map(queue, entry => entry.id))
  return [...queue, ...filter(newlyUnlocked, entry => !known.has(entry.id))]
}

/** Dispensa o toast da frente; o próximo da fila assume. */
export function dismissCodexToast(queue: readonly CodexEntry[]): CodexEntry[] {
  return slice(queue, 1)
}

/** Rótulo do toast no idioma pedido (padrão PT), título incluído. */
export function codexToastLabel(
  queue: readonly CodexEntry[],
  locale?: Locale,
): string {
  const [first] = queue
  if (!first) return ""
  const rest = len(queue) - 1
  const extra = rest === 1
    ? t(locale, "codexToast.extraOne")
    : rest > 1
      ? t(locale, "codexToast.extraMany", { count: rest })
      : ""
  return t(locale, "codexToast.newEntry", { title: codexEntryTitle(first, locale) }) + extra
}
