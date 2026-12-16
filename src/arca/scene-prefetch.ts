/**
 * Pré-busca dos chunks lazy da cena (Agente 1): família, vizinhos e
 * ambiente unificado são `lazy()` e só baixavam quando montavam —
 * entrar no jogo ou ligar o modo construção pagava download+parse
 * de ~92 KB+ no meio da partida, com a cena já rodando. No título a
 * cena está pausada e o navegador ocioso: buscar os chunks um por
 * slot ocioso deixa a montagem lendo do cache de módulos, sem
 * competir com o primeiro quadro. Falha de rede aqui não quebra
 * nada: o `lazy()` importa de novo ao montar (só sucesso entra no
 * cache de módulos). Animais fora da lista: lane pausada por ordem
 * do dono, chunk deles não é tocado.
 */
export interface ScenePrefetchIdle {
  requestIdle: (cb: () => void) => number
  cancelIdle: (id: number) => void
}

function browserIdle(): ScenePrefetchIdle {
  if (typeof requestIdleCallback === "function") {
    return {
      requestIdle: (cb) => requestIdleCallback(cb, { timeout: 4000 }),
      cancelIdle: (id) => cancelIdleCallback(id),
    }
  }
  // Safari antigo sem requestIdleCallback: espera a cena assentar.
  return {
    requestIdle: (cb) => window.setTimeout(cb, 1500),
    cancelIdle: (id) => window.clearTimeout(id),
  }
}

/**
 * Agenda os loaders um por slot ocioso, em ordem. Devolve o
 * cancelamento (desmontar a cena antes do slot não busca nada).
 */
export function scheduleScenePrefetch(
  loaders: readonly (() => Promise<unknown>)[],
  idle: ScenePrefetchIdle = browserIdle(),
): () => void {
  let cancelled = false
  let slot = 0
  const step = (index: number) => {
    if (cancelled || index >= loaders.length) return
    slot = idle.requestIdle(() => {
      if (cancelled) return
      // Erro engolido de propósito: pré-busca é otimização, o
      // lazy() tenta de novo na montagem e aí sim reporta.
      void loaders[index]().catch(() => undefined)
        .then(() => step(index + 1))
    })
  }
  step(0)
  return () => {
    cancelled = true
    idle.cancelIdle(slot)
  }
}
