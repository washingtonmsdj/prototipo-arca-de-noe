/**
 * Pré-busca dos chunks lazy da cena (Agente 1): família, vizinhos e
 * ambiente unificado só baixam quando montam — ligar o modo
 * construção ou entrar no jogo pagava download+parse no meio da
 * partida. No título (cena pausada, tempo ocioso) os chunks são
 * buscados um por vez; montar depois lê do cache de módulos.
 * Animais fora: lane pausada por ordem do dono.
 */
import { describe, expect, it, vi } from "vitest"
import { scheduleScenePrefetch } from "./scene-prefetch"

function fakeIdle() {
  const queue: Array<() => void> = []
  return {
    queue,
    requestIdle: (cb: () => void) => {
      queue.push(cb)
      return queue.length
    },
    cancelIdle: vi.fn(),
    flushOne() {
      queue.shift()?.()
    },
  }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe("scheduleScenePrefetch", () => {
  it("busca um chunk por slot ocioso, em ordem", async () => {
    const idle = fakeIdle()
    const calls: string[] = []
    const loader = (name: string) => () => {
      calls.push(name)
      return Promise.resolve()
    }
    scheduleScenePrefetch(
      [loader("ambiente"), loader("familia"), loader("vizinhos")],
      idle,
    )
    expect(calls).toEqual([])
    idle.flushOne()
    await tick()
    expect(calls).toEqual(["ambiente"])
    idle.flushOne()
    await tick()
    expect(calls).toEqual(["ambiente", "familia"])
    idle.flushOne()
    await tick()
    expect(calls).toEqual(["ambiente", "familia", "vizinhos"])
    expect(idle.queue).toHaveLength(0)
  })

  it("falha de um chunk não trava os próximos nem rejeita", async () => {
    const idle = fakeIdle()
    const calls: string[] = []
    scheduleScenePrefetch(
      [
        () => Promise.reject(new Error("rede")),
        () => {
          calls.push("ok")
          return Promise.resolve()
        },
      ],
      idle,
    )
    idle.flushOne()
    await tick()
    await tick()
    idle.flushOne()
    await tick()
    expect(calls).toEqual(["ok"])
  })

  it("cancelar antes do slot não busca nada", () => {
    const idle = fakeIdle()
    const loader = vi.fn(() => Promise.resolve())
    const cancel = scheduleScenePrefetch([loader], idle)
    cancel()
    idle.flushOne()
    expect(loader).not.toHaveBeenCalled()
  })

  it("sem loaders, não agenda slot", () => {
    const idle = fakeIdle()
    scheduleScenePrefetch([], idle)
    expect(idle.queue).toHaveLength(0)
  })
})
