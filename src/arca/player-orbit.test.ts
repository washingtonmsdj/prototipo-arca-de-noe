import { describe, expect, it } from "vitest"
import { PerspectiveCamera, Vector3 } from "three"
import {
  LeanOrbitControls, PLAYER_CAMERA_FOV, SinglePointerDrag,
  cameraObstructionDistance, orbitDragDelta, orbitWheelScale,
  playerCameraFov,
} from "./player-orbit"

function fakeElement(height = 800) {
  const listeners = new Map<string, (event: never) => void>()
  return {
    clientHeight: height,
    style: {} as CSSStyleDeclaration,
    setPointerCapture: () => {},
    addEventListener: (type: string, fn: (event: never) => void) => {
      listeners.set(type, fn)
    },
    removeEventListener: (type: string) => {
      listeners.delete(type)
    },
    fire: (type: string, event: unknown) =>
      listeners.get(type)?.(
        { type, preventDefault: () => {}, ...(event as object) } as never,
      ),
    has: (type: string) => listeners.has(type),
  }
}

describe("LeanOrbitControls (substituto enxuto do OrbitControls)", () => {
  it("convenção de arrasto e roda igual à do OrbitControls", () => {
    const delta = orbitDragDelta(80, 40, 800)
    expect(delta.theta).toBeCloseTo(-(2 * Math.PI * 80) / 800)
    expect(delta.phi).toBeCloseTo(-(2 * Math.PI * 40) / 800)
    expect(orbitWheelScale(-100)).toBe(0.95)
    expect(orbitWheelScale(100)).toBeCloseTo(1 / 0.95)
    expect(orbitWheelScale(0)).toBe(1)
  })

  it("roda é proporcional: trackpad suave, linhas normalizadas, teto", () => {
    // Evento pequeno de trackpad aproxima só um fio, não um passo.
    expect(orbitWheelScale(-5)).toBeGreaterThan(0.99)
    expect(orbitWheelScale(-5)).toBeLessThan(1)
    // Dez eventos de 10 px = um passo clássico de 100 px.
    expect(Math.pow(orbitWheelScale(-10), 10)).toBeCloseTo(0.95)
    // Firefox em linhas: 3 linhas ≈ um passo.
    expect(orbitWheelScale(-3, 1)).toBeCloseTo(0.95, 2)
    // Giro enorme/página trava em 3 passos por evento.
    expect(orbitWheelScale(-100000)).toBeCloseTo(Math.pow(0.95, 3))
    expect(orbitWheelScale(1, 2)).toBeCloseTo(1 / 0.95)
    expect(orbitWheelScale(Number.NaN)).toBe(1)
  })

  it("update respeita limites de distância/polar e olha p/ o alvo", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 50, 1)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    controls.target.set(0, 0, 0)
    controls.minDistance = 2.5
    controls.maxDistance = 18
    controls.maxPolarAngle = Math.PI / 2 - 0.08
    controls.update()
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(18)
    const phi = Math.acos(camera.position.y / 18)
    expect(phi).toBeLessThanOrEqual(Math.PI / 2 - 0.08 + 1e-9)
    const forward = new Vector3()
    camera.getWorldDirection(forward)
    expect(forward.y).toBeLessThan(0)
    controls.dispose()
    expect(element.has("pointerdown")).toBe(false)
    expect(element.has("wheel")).toBe(false)
  })

  it("roda aproxima e arrastar gira; rotate desligado não gira", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    controls.minDistance = 2
    controls.maxDistance = 20
    let wheelPrevented = false
    element.fire("wheel", {
      deltaY: -100, preventDefault: () => { wheelPrevented = true },
    })
    expect(wheelPrevented).toBe(true)
    expect(camera.position.length()).toBeCloseTo(9.5)
    // Shift+roda/trackpad horizontal chega como deltaX (deltaY 0):
    // zoom anda igual, sem o gesto morrer no preventDefault.
    element.fire("wheel", {
      deltaY: 0, deltaX: -100, preventDefault: () => {},
    })
    expect(camera.position.length()).toBeCloseTo(9.025)
    element.fire("pointerdown", {
      pointerId: 1, clientX: 0, clientY: 0, button: 0,
    })
    element.fire("pointermove", {
      pointerId: 1, clientX: 80, clientY: 0, button: 0,
    })
    expect(camera.position.x).toBeLessThan(0)
    const xAfterRotate = camera.position.x
    controls.enableRotate = false
    element.fire("pointermove", {
      pointerId: 1, clientX: 160, clientY: 0, button: 0,
    })
    expect(camera.position.x).toBe(xAfterRotate)
    controls.dispose()
  })

  it("enabled=false congela gesto da pausa sem desligar update", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    controls.minDistance = 2
    controls.maxDistance = 20
    const down = (pointerId: number, clientX: number, clientY: number) =>
      element.fire("pointerdown", { pointerId, clientX, clientY, button: 0 })
    const move = (pointerId: number, clientX: number, clientY: number) =>
      element.fire("pointermove", { pointerId, clientX, clientY, button: 0 })
    // Pinça em andamento quando a pausa cai: gesto morre inteiro.
    down(1, 0, 0)
    down(2, 100, 0)
    controls.enabled = false
    // Roda na pausa não é roubada: sem preventDefault, ela rola o
    // menu por cima do canvas em vez de morrer no gesto congelado.
    let wheelPrevented = false
    element.fire("wheel", {
      deltaY: -100, preventDefault: () => { wheelPrevented = true },
    })
    expect(wheelPrevented).toBe(false)
    // Idem o menu de contexto: na pausa ele é do navegador; em
    // jogo, o pan com botão direito o suprime.
    let menuPrevented = false
    element.fire("contextmenu", {
      preventDefault: () => { menuPrevented = true },
    })
    expect(menuPrevented).toBe(false)
    move(2, 300, 0)
    down(3, 0, 0)
    move(3, 200, 0)
    expect(camera.position.length()).toBeCloseTo(10)
    expect(camera.position.x).toBeCloseTo(0)
    // update() continua valendo p/ alvo/limites durante a pausa.
    controls.maxDistance = 8
    controls.update()
    expect(camera.position.length()).toBeCloseTo(8)
    // Religado, gesto novo responde — sem salto da coordenada velha.
    controls.maxDistance = 20
    controls.enabled = true
    move(2, 400, 0)
    expect(camera.position.length()).toBeCloseTo(8)
    element.fire("wheel", { deltaY: -100, preventDefault: () => {} })
    expect(camera.position.length()).toBeCloseTo(7.6)
    controls.dispose()
  })

  it("terceiro dedo não quebra a pinça nem gira a câmera", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    controls.minDistance = 2
    controls.maxDistance = 20
    const down = (pointerId: number, clientX: number, clientY: number) =>
      element.fire("pointerdown", { pointerId, clientX, clientY, button: 0 })
    const move = (pointerId: number, clientX: number, clientY: number) =>
      element.fire("pointermove", { pointerId, clientX, clientY, button: 0 })
    down(1, 0, 0)
    down(2, 100, 0)
    move(2, 200, 0) // pinça abre 100→200: zoom p/ metade da distância
    expect(camera.position.length()).toBeCloseTo(5)
    // Palma/terceiro dedo apoiado e deslizando: nada muda.
    down(3, 0, 500)
    move(3, 300, 500)
    expect(camera.position.length()).toBeCloseTo(5)
    expect(camera.position.x).toBeCloseTo(0)
    // A pinça original segue dando zoom com o dedo extra na tela.
    move(2, 300, 0)
    expect(camera.position.length()).toBeCloseTo(5 * (200 / 300))
    controls.dispose()
  })

  it("botão lateral do mouse não gira a câmera", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    // Voltar (3) pressionado e arrastado sobre a cena: nada gira.
    element.fire("pointerdown", {
      pointerId: 1, clientX: 0, clientY: 0, button: 3,
      pointerType: "mouse",
    })
    element.fire("pointermove", {
      pointerId: 1, clientX: 200, clientY: 0, button: 3,
      pointerType: "mouse",
    })
    expect(camera.position.x).toBeCloseTo(0)
    expect(camera.position.length()).toBeCloseTo(10)
    // Botão esquerdo segue girando normalmente.
    element.fire("pointerdown", {
      pointerId: 2, clientX: 0, clientY: 0, button: 0,
      pointerType: "mouse",
    })
    element.fire("pointermove", {
      pointerId: 2, clientX: 80, clientY: 0, button: 0,
      pointerType: "mouse",
    })
    expect(camera.position.x).toBeLessThan(0)
    controls.dispose()
  })

  it("borracha da caneta não gira a câmera", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    // Borracha chega como pointerType "pen" e button 5: escapava da
    // guarda que só valia p/ "mouse" e começava arrasto de rotação.
    element.fire("pointerdown", {
      pointerId: 1, clientX: 0, clientY: 0, button: 5,
      pointerType: "pen",
    })
    element.fire("pointermove", {
      pointerId: 1, clientX: 200, clientY: 0, button: 5,
      pointerType: "pen",
    })
    expect(camera.position.x).toBeCloseTo(0)
    expect(camera.position.length()).toBeCloseTo(10)
    // Ponta da caneta (button 0) segue girando normalmente.
    element.fire("pointerdown", {
      pointerId: 2, clientX: 0, clientY: 0, button: 0,
      pointerType: "pen",
    })
    element.fire("pointermove", {
      pointerId: 2, clientX: 80, clientY: 0, button: 0,
      pointerType: "pen",
    })
    expect(camera.position.x).toBeLessThan(0)
    controls.dispose()
  })

  it("botão do meio faz pan sem autoscroll do navegador", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    // Sem preventDefault no pointerdown, o botão do meio abria o
    // autoscroll do navegador por cima do pan da câmera da arca.
    let prevented = 0
    element.fire("pointerdown", {
      pointerId: 1, clientX: 0, clientY: 0, button: 1,
      pointerType: "mouse",
      preventDefault: () => { prevented++ },
    })
    expect(prevented).toBe(1)
    let menuPrevented = false
    element.fire("contextmenu", {
      preventDefault: () => { menuPrevented = true },
    })
    expect(menuPrevented).toBe(true)
    element.fire("pointermove", {
      pointerId: 1, clientX: 80, clientY: 0, button: 1,
      pointerType: "mouse",
    })
    // Pan move alvo e câmera juntos, sem girar nem mudar distância.
    expect(controls.target.x).toBeLessThan(0)
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(10)
    controls.dispose()
  })

  it("pan desligado: botão direito/meio não vira rotação", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    controls.enablePan = false
    // Sem pan, o botão de pan nem é gesto: pointerdown não é
    // cancelado (autoscroll/menu voltam ao navegador) e o menu de
    // contexto não é suprimido — antes o direito do jogador não
    // fazia nada e ainda roubava os dois.
    let downPrevented = 0
    let menuPrevented = false
    element.fire("contextmenu", {
      preventDefault: () => { menuPrevented = true },
    })
    expect(menuPrevented).toBe(false)
    for (const button of [2, 1]) {
      element.fire("pointerdown", {
        pointerId: button, clientX: 0, clientY: 0, button,
        pointerType: "mouse", preventDefault: () => { downPrevented++ },
      })
      element.fire("pointermove", {
        pointerId: button, clientX: 120, clientY: 40, button,
        buttons: button === 2 ? 2 : 4, pointerType: "mouse",
      })
      element.fire("pointerup", {
        pointerId: button, clientX: 120, clientY: 40, button,
        buttons: 0, pointerType: "mouse",
      })
    }
    expect(downPrevented).toBe(0)
    // Nem pan (alvo parado) nem rotação (câmera parada).
    expect(controls.target.x).toBeCloseTo(0)
    expect(controls.target.y).toBeCloseTo(0)
    expect(camera.position.x).toBeCloseTo(0)
    expect(camera.position.y).toBeCloseTo(0)
    expect(camera.position.z).toBeCloseTo(10)
    controls.dispose()
  })

  it("hover sem botão não gira: pointerup perdido encerra o gesto", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    element.fire("pointerdown", {
      pointerId: 1, clientX: 0, clientY: 0, button: 0,
      pointerType: "mouse", preventDefault: () => {},
    })
    // Soltar fora da janela/Alt-Tab perde o pointerup: o hover
    // seguinte (buttons 0) não pode girar a câmera sem botão.
    element.fire("pointermove", {
      pointerId: 1, clientX: 200, clientY: 0, button: 0, buttons: 0,
      pointerType: "mouse",
    })
    expect(camera.position.x).toBeCloseTo(0)
    expect(camera.position.z).toBeCloseTo(10)
    // E o gesto morreu: move posterior, mesmo com botão, não retoma
    // da coordenada velha.
    element.fire("pointermove", {
      pointerId: 1, clientX: 400, clientY: 0, button: 0, buttons: 1,
      pointerType: "mouse",
    })
    expect(camera.position.x).toBeCloseTo(0)
    controls.dispose()
    expect(element.has("lostpointercapture")).toBe(false)
  })

  it("segundo botão do mesmo ponteiro não troca nem mata o arrasto", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    camera.position.set(0, 0, 10)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    const fire = (type: string, button: number, buttons: number, x: number) =>
      element.fire(type, {
        pointerId: 1, clientX: x, clientY: 0, button, buttons,
        pointerType: "mouse",
      })
    fire("pointerdown", 0, 1, 0)
    fire("pointermove", 0, 1, 20)
    expect(camera.position.x).toBeLessThan(0)
    // Direito pressionado com o esquerdo segurado (mesmo pointerId):
    // não vira pan (alvo parado) nem sobrescreve o botão do gesto.
    fire("pointerdown", 2, 3, 20)
    fire("pointermove", 2, 3, 40)
    expect(controls.target.x).toBeCloseTo(0)
    const xMid = camera.position.x
    expect(xMid).toBeLessThan(0)
    // Soltar o direito (buttons volta a 1) não encerra o arrasto:
    // o esquerdo segue girando da coordenada corrente.
    fire("pointerup", 2, 1, 40)
    fire("pointermove", 0, 1, 60)
    expect(camera.position.x).toBeLessThan(xMid)
    // Soltar o último botão encerra: hover posterior não gira.
    fire("pointerup", 0, 0, 60)
    const xEnd = camera.position.x
    fire("pointermove", 0, 0, 120)
    expect(camera.position.x).toBeCloseTo(xEnd)
    controls.dispose()
  })

  it("zoom adiado aplica sobre a distância desejada, não a obstruída", () => {
    const camera = new PerspectiveCamera(55, 1, 0.1, 100)
    // Desejado 10, mas a obstrução puxou a câmera p/ 3,75 no frame
    // anterior (parede a 4): a correção só volta no frame seguinte.
    camera.position.set(0, 0, 3.75)
    const element = fakeElement()
    const controls = new LeanOrbitControls(
      camera, element as unknown as HTMLElement,
    )
    controls.minDistance = 2
    controls.maxDistance = 20
    controls.deferInputUpdate = true
    element.fire("wheel", { deltaY: -100, preventDefault: () => {} })
    // No evento nada anda: sem adiar, o passo saía de 3,75 e a
    // correção restaurada comia quase todo o zoom p/ dentro.
    expect(camera.position.length()).toBeCloseTo(3.75)
    camera.position.set(0, 0, 10) // correção de obstrução restaurada
    controls.update()
    expect(camera.position.length()).toBeCloseTo(9.5)
    // Pinça adiada idem: acumula e só aplica no update do frame.
    const down = (pointerId: number, clientX: number) =>
      element.fire("pointerdown", {
        pointerId, clientX, clientY: 0, button: 0,
      })
    const move = (pointerId: number, clientX: number) =>
      element.fire("pointermove", {
        pointerId, clientX, clientY: 0, button: 0, buttons: 1,
      })
    down(1, 0)
    down(2, 100)
    move(2, 200)
    expect(camera.position.length()).toBeCloseTo(9.5)
    controls.update()
    expect(camera.position.length()).toBeCloseTo(4.75)
    controls.dispose()
  })
})

describe("SinglePointerDrag (arrasto do jogador x pinça)", () => {
  it("levantar um dedo da pinça retoma o arrasto no que ficou", () => {
    const drag = new SinglePointerDrag()
    drag.down(1, 100, 100)
    expect(drag.move(1, 110, 105)).toEqual({ dx: 10, dy: 5 })
    // Segundo dedo: pinça manda, nenhum dos dois arrasta.
    drag.down(2, 200, 100)
    expect(drag.move(1, 130, 105)).toBeNull()
    expect(drag.move(2, 220, 90)).toBeNull()
    // Um dedo levanta: o restante retoma da coordenada atual,
    // sem pulo e sem precisar pressionar de novo.
    drag.up(2)
    expect(drag.move(1, 135, 100)).toEqual({ dx: 5, dy: -5 })
    // lostpointercapture repetido do dedo que saiu é no-op.
    drag.up(2)
    expect(drag.move(1, 140, 100)).toEqual({ dx: 5, dy: 0 })
    drag.up(1)
    expect(drag.move(1, 150, 100)).toBeNull()
  })

  it("terceiro dedo só retoma quando sobra um; clear mata o gesto", () => {
    const drag = new SinglePointerDrag()
    drag.down(1, 0, 0)
    drag.down(2, 50, 0)
    drag.down(3, 100, 0)
    drag.up(3)
    expect(drag.move(1, 10, 0)).toBeNull()
    drag.up(2)
    expect(drag.move(1, 25, 0)).toEqual({ dx: 15, dy: 0 })
    drag.clear()
    expect(drag.move(1, 40, 0)).toBeNull()
  })
})

describe("cameraObstructionDistance (obstrução sem pop)", () => {
  it("entrar é imediato: parede puxa p/ antes dela no mesmo frame", () => {
    // Desejado 10, parede a 4: aplica 3,75 já, mesmo pausado.
    expect(cameraObstructionDistance(10, 10, 4, 1 / 60)).toBeCloseTo(3.75)
    expect(cameraObstructionDistance(10, 10, 4, 0)).toBeCloseTo(3.75)
    // Piso de 0,15 m com parede colada no alvo.
    expect(cameraObstructionDistance(10, 10, 0.1, 1 / 60)).toBeCloseTo(0.15)
    // Obstrução além do desejado não afasta nem aproxima.
    expect(cameraObstructionDistance(10, 10, 12, 1 / 60)).toBe(10)
  })

  it("sair é amortecido: volta ao desejado sem pular num frame", () => {
    let distance = cameraObstructionDistance(10, 10, 4, 1 / 60)
    const first = cameraObstructionDistance(distance, 10, null, 1 / 60)
    expect(first).toBeGreaterThan(distance)
    expect(first).toBeLessThan(5) // nada de pop p/ 10
    distance = first
    for (let i = 0; i < 120; i++) {
      distance = cameraObstructionDistance(distance, 10, null, 1 / 60)
    }
    expect(distance).toBe(10) // assenta exatamente no desejado
  })

  it("pausa congela a volta; zoom p/ dentro é imediato", () => {
    expect(cameraObstructionDistance(3.75, 10, null, 0)).toBe(3.75)
    expect(cameraObstructionDistance(8, 5, null, 1 / 60)).toBe(5)
    // Zoom p/ fora sob parede: volta só até a margem da parede.
    let distance = 3.75
    for (let i = 0; i < 120; i++) {
      distance = cameraObstructionDistance(distance, 18, 6, 1 / 60)
    }
    expect(distance).toBeCloseTo(5.75)
  })
})

describe("playerCameraFov (FOV de corrida)", () => {
  it("parado e andando mantêm o FOV base exato", () => {
    expect(playerCameraFov(PLAYER_CAMERA_FOV, 0, 1 / 60))
      .toBe(PLAYER_CAMERA_FOV)
    // Caminhada cheia (3 m/s) ainda é base: só corrida abre.
    let fov = PLAYER_CAMERA_FOV
    for (let i = 0; i < 120; i++) fov = playerCameraFov(fov, 3, 1 / 60)
    expect(fov).toBe(PLAYER_CAMERA_FOV)
  })

  it("corrida cheia abre +3,5° amortecido, sem pular num frame", () => {
    const first = playerCameraFov(PLAYER_CAMERA_FOV, 6, 1 / 60)
    expect(first).toBeGreaterThan(PLAYER_CAMERA_FOV)
    expect(first).toBeLessThan(PLAYER_CAMERA_FOV + 0.5)
    let fov = first
    for (let i = 0; i < 180; i++) fov = playerCameraFov(fov, 6, 1 / 60)
    expect(fov).toBe(PLAYER_CAMERA_FOV + 3.5) // assenta exato
    // Acima da corrida (queda/impulso) não abre além do teto.
    for (let i = 0; i < 180; i++) fov = playerCameraFov(fov, 12, 1 / 60)
    expect(fov).toBe(PLAYER_CAMERA_FOV + 3.5)
  })

  it("parar fecha de volta ao base; pausa congela; inválido é base", () => {
    let fov = PLAYER_CAMERA_FOV + 3.5
    for (let i = 0; i < 180; i++) fov = playerCameraFov(fov, 0, 1 / 60)
    expect(fov).toBe(PLAYER_CAMERA_FOV)
    expect(playerCameraFov(58, 6, 0)).toBe(58) // pausa não mexe
    let invalid = 58
    for (let i = 0; i < 180; i++) {
      invalid = playerCameraFov(invalid, Number.NaN, 1 / 60)
    }
    expect(invalid).toBe(PLAYER_CAMERA_FOV)
    expect(playerCameraFov(Number.NaN, 0, 1 / 60)).toBe(PLAYER_CAMERA_FOV)
  })
})
