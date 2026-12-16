// Progresso real de carregamento dos GLBs, sem tocar a cena.
//
// Como funciona: ArcaScene usa useLoader(GLTFLoader, url) do R3F, que
// instancia `new GLTFLoader()` sem manager — ou seja, o loader cai no
// THREE.DefaultLoadingManager. A página assina os callbacks desse manager
// ANTES de o Canvas montar (initializer de useState roda antes dos filhos)
// e observa os itens reais (exterior, interior, terreno).
//
// Honestidade do número: o LoadingManager conta ITENS (itemStart/itemEnd),
// não bytes — o onProgress de bytes do FileLoader não é repassado ao
// manager pelo GLTFLoader. E cada GLB conta 2 itens (o GLTFLoader dá
// itemStart e o FileLoader interno dá outro, mesma URL). Por isso a UI
// mostra "X de Y arquivos" e a barra é fração de itens, nunca MB inventado.
// O total cresce conforme os itens entram, então o percentual é monotônico
// (nunca anda para trás) via maxPercent.

import { t, type Locale } from "./i18n"
import { clamp } from "./record"
import { max, floor, assign } from "../game/rows"

export interface LoadingState {
  /** Itens concluídos segundo o manager. */
  loaded: number
  /** Itens conhecidos até agora (cresce no início). */
  total: number
  /** 0–100, monotônico. 100 só quando o manager sinaliza onLoad. */
  percent: number
  done: boolean
  /** URL que falhou, se alguma. */
  errorUrl: string | null
  /** true se algum item chegou a começar (false = tudo em cache). */
  started: boolean
}

export const INITIAL_LOADING: LoadingState = {
  loaded: 0,
  total: 0,
  percent: 0,
  done: false,
  errorUrl: null,
  started: false,
}

/** Subconjunto do THREE.LoadingManager que assinamos (testável sem three). */
export interface LoadingManagerLike {
  onStart?: ((url: string, loaded: number, total: number) => void) | null
  onProgress?: ((url: string, loaded: number, total: number) => void) | null
  onLoad?: (() => void) | null
  onError?: ((url: string) => void) | null
}

export interface LoadingTracker {
  state: LoadingState
  /** Restaura os callbacks anteriores do manager. */
  detach: () => void
}

/**
 * Assina o manager e reporta cada mudança. Callbacks anteriores são
 * encadeados (não roubados) e restaurados no detach.
 */
export function attachLoadingTracker(
  manager: LoadingManagerLike,
  onChange: (state: LoadingState) => void,
): LoadingTracker {
  const prev = { ...manager }
  const tracker: LoadingTracker = {
    state: { ...INITIAL_LOADING },
    detach() {
      // Restaura os quatro callbacks (enxugar JS): ausente vira
      // null, p/ não deixar o do tracker instalado.
      for (const key of ["onStart", "onProgress", "onLoad", "onError"]) {
        assign(manager, { [key]: prev[key as "onStart"] ?? null })
      }
    },
  }
  const emit = (patch: Partial<LoadingState>) => {
    const next = { ...tracker.state, ...patch }
    if (next.total > 0 && !next.done) {
      const raw = floor((next.loaded / next.total) * 100)
      // Teto de 99 até o onLoad: itemEnd do último arquivo ainda não é
      // "cena pronta" (parse/meshopt pode seguir), e total pode crescer.
      next.percent = clamp(raw, tracker.state.percent, 99)
    }
    tracker.state = next
    onChange(next)
  }
  // onStart/onProgress têm o mesmo corpo (enxugar JS): encadeia o
  // anterior e reporta os itens.
  const item = (
    previous: LoadingManagerLike["onStart"],
  ): LoadingManagerLike["onStart"] => (url, loaded, total) => {
    previous?.(url, loaded, total)
    emit({ loaded, total, started: true })
  }
  manager.onStart = item(prev.onStart)
  manager.onProgress = item(prev.onProgress)
  manager.onLoad = () => {
    prev.onLoad?.()
    const { loaded, total, errorUrl } = tracker.state
    // Item que falhou também dá itemEnd: o manager dispara onLoad
    // quando os demais terminam, mesmo com erro. Fechar aqui
    // escondia a tela de loading e o "tentar de novo" junto — com
    // erro, não está pronto: a tela fica, com o retry alcançável.
    emit(errorUrl
      ? { loaded: max(loaded, total) }
      : { done: true, percent: 100, loaded: max(loaded, total) })
  }
  manager.onError = url => {
    prev.onError?.(url)
    emit({ errorUrl: url, started: true })
  }
  return tracker
}

/** Nome legível do carregamento, para a tela de loading (PT por padrão). */
export function loadingLabel(state: LoadingState, locale?: Locale): string {
  if (state.errorUrl) return t(locale, "loading.error")
  if (state.done) return t(locale, "loading.ready")
  if (!state.started || state.total === 0) return t(locale, "loading.preparing")
  return t(locale, "loading.progress", { loaded: state.loaded, total: state.total })
}
