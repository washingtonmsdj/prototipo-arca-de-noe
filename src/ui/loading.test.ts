import { describe, expect, it, vi } from "vitest"
import {
  attachLoadingTracker,
  loadingLabel,
  type LoadingManagerLike,
  type LoadingState,
} from "./loading"

function fakeManager(): LoadingManagerLike {
  return { onStart: null, onProgress: null, onLoad: null, onError: null }
}

describe("attachLoadingTracker", () => {
  it("progresso de itens é monotônico e só fecha 100 no onLoad", () => {
    const manager = fakeManager()
    const seen: LoadingState[] = []
    const tracker = attachLoadingTracker(manager, state => seen.push(state))
    // 3 GLBs × 2 itens (GLTFLoader + FileLoader interno, mesma URL).
    manager.onStart?.("/arca.glb", 0, 1)
    manager.onStart?.("/interior.glb", 0, 3)
    manager.onProgress?.("/arca.glb", 1, 6)
    manager.onProgress?.("/interior.glb", 3, 6)
    manager.onProgress?.("/terreno.glb", 6, 6)
    expect(tracker.state.percent).toBe(99)
    expect(tracker.state.done).toBe(false)
    manager.onLoad?.()
    expect(tracker.state).toMatchObject({ done: true, percent: 100, loaded: 6, total: 6 })
    const percents = seen.map(state => state.percent)
    expect(percents).toEqual([...percents].sort((a, b) => a - b))
    expect(loadingLabel(tracker.state)).toBe("Arca pronta.")
  })

  it("label mostra arquivos X de Y, sem inventar bytes", () => {
    const manager = fakeManager()
    const tracker = attachLoadingTracker(manager, () => {})
    expect(loadingLabel(tracker.state)).toContain("Preparando")
    manager.onProgress?.("/arca.glb", 2, 6)
    expect(loadingLabel(tracker.state)).toBe("Carregando a arca… 2 de 6 arquivos")
  })

  it("erro registra a URL e callbacks anteriores são encadeados/restaurados", () => {
    const previous = vi.fn()
    const manager = fakeManager()
    manager.onError = previous
    const tracker = attachLoadingTracker(manager, () => {})
    manager.onError?.("/quebrado.glb")
    expect(previous).toHaveBeenCalledWith("/quebrado.glb")
    expect(tracker.state.errorUrl).toBe("/quebrado.glb")
    expect(loadingLabel(tracker.state)).toContain("Falha")
    tracker.detach()
    expect(manager.onError).toBe(previous)
    expect(manager.onProgress).toBeNull()
  })

  it("onLoad depois de erro não fecha: retry segue alcançável (Agente 3)", () => {
    // Item que falha dá itemError + itemEnd; quando os demais
    // terminam, o manager dispara onLoad mesmo assim. Marcar done
    // escondia a tela de loading — e com ela o "tentar de novo" —
    // deixando o título sobre a cena quebrada.
    const manager = fakeManager()
    const tracker = attachLoadingTracker(manager, () => {})
    manager.onStart?.("/quebrado.glb", 0, 2)
    manager.onError?.("/quebrado.glb")
    manager.onProgress?.("/ok.glb", 2, 2)
    manager.onLoad?.()
    expect(tracker.state.done).toBe(false)
    expect(tracker.state.percent).toBeLessThan(100)
    expect(tracker.state.errorUrl).toBe("/quebrado.glb")
    expect(loadingLabel(tracker.state)).toContain("Falha")
  })
})
