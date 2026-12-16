import { describe, expect, it, vi } from "vitest"
import {
  BoxGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Raycaster,
  TorusGeometry,
  Vector3,
} from "three"
import { CAMERA, SceneCollision, SOLID, WALKABLE } from "./SceneCollision"

function box(name: string, size: [number, number, number], pos: [number, number, number]) {
  const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial())
  mesh.name = name
  mesh.position.set(...pos)
  return mesh
}

function ray(origin: [number, number, number], dir: [number, number, number], far = 30) {
  const r = new Raycaster(new Vector3(...origin), new Vector3(...dir).normalize())
  r.far = far
  return r
}

function sceneWith(...objects: Object3D[]) {
  const scene = new Group()
  const player = new Group()
  scene.add(player, ...objects)
  return { scene, player }
}

describe("SceneCollision", () => {
  it("piso nomeado é WALKABLE e recebe o raio para baixo", () => {
    const { scene, player } = sceneWith(box("Piso_Inferior", [20, 1, 20], [0, 0, 0]))
    const collision = new SceneCollision(scene, player)
    const hit = collision.firstHit(ray([0, 5, 0], [0, -1, 0]), WALKABLE)
    expect(hit?.point.y).toBeCloseTo(0.5)
    expect(collision.firstHit(ray([0, 5, 0], [0, -1, 0]), SOLID)).toBeUndefined()
  })

  it("parede genérica é SOLID e CAMERA, mas não WALKABLE", () => {
    const { scene, player } = sceneWith(box("Parede_Casco", [1, 4, 10], [5, 2, 0]))
    const collision = new SceneCollision(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)?.point.x).toBeCloseTo(4.5)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), CAMERA)).toBeDefined()
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), WALKABLE)).toBeUndefined()
  })

  it("árvore só bloqueia câmera; colliderOnly não bloqueia câmera", () => {
    const tree = box("Arvore_01", [1, 4, 1], [5, 2, 0])
    const trigger = box("Piso_Trigger", [1, 4, 1], [-5, 2, 0])
    trigger.userData.colliderOnly = true
    const { scene, player } = sceneWith(tree, trigger)
    const collision = new SceneCollision(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)).toBeUndefined()
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), CAMERA)).toBeDefined()
    expect(collision.firstHit(ray([0, 2, 0], [-1, 0, 0]), WALKABLE)).toBeDefined()
    expect(collision.firstHit(ray([0, 2, 0], [-1, 0, 0]), CAMERA)).toBeUndefined()
  })

  it("ignora o próprio jogador e objetos noCollision", () => {
    const { scene, player } = sceneWith(box("Parede_Fantasma", [10, 10, 1], [0, 2, 5]))
    scene.children[1].userData.noCollision = true
    player.add(box("Corpo_Noé", [1, 2, 1], [0, 1, 0]))
    const collision = new SceneCollision(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [0, 0, 1]), SOLID | CAMERA | WALKABLE)).toBeUndefined()
    expect(collision.firstHit(ray([0, 5, 0], [0, -1, 0]), SOLID | CAMERA | WALKABLE)).toBeUndefined()
  })

  it("porta da dobradiça acompanha o movimento após refreshDoor", () => {
    const hinge = new Group()
    hinge.name = "PORTA_ARCA_DOBRADICA_ANIMADA"
    hinge.add(box("Porta_Folha", [1, 4, 4], [5, 2, 0]))
    const { scene, player } = sceneWith(hinge)
    const collision = new SceneCollision(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)).toBeDefined()

    hinge.rotation.y = Math.PI / 2 // folha gira para fora do caminho em +x
    collision.refreshDoor()
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)).toBeUndefined()
    expect(collision.firstHit(ray([0, 2, 10], [0, 0, -1]), SOLID)).toBeDefined()
  })

  it("dynamicCollision montada depois do grid registra, move e desmonta sem fantasma", () => {
    const { scene, player } = sceneWith()
    const collision = new SceneCollision(scene, player)
    const barrier = box("Barreira_Etapa_porta", [1, 4, 4], [5, 2, 0])
    barrier.userData.dynamicCollision = true
    // Antes de montar/sincronizar, nada bloqueia.
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)).toBeUndefined()
    scene.add(barrier)
    collision.syncDynamic(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)?.object)
      .toBe(barrier)
    // Bounds acompanham a peça (desligar = descer p/ debaixo do chão).
    barrier.position.y = -100
    collision.syncDynamic(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)).toBeUndefined()
    // Desmontar descarta o registro: voltar à posição fora da cena não colide.
    barrier.position.y = 2
    scene.remove(barrier)
    collision.syncDynamic(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)).toBeUndefined()
    // Remontar registra de novo, sem duplicar em sincronias repetidas.
    scene.add(barrier)
    collision.syncDynamic(scene, player)
    collision.syncDynamic(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)?.object)
      .toBe(barrier)
  })

  it("syncDynamic não força updateMatrixWorld da cena inteira", () => {
    const { scene, player } = sceneWith()
    const collision = new SceneCollision(scene, player)
    // Peça dinâmica aninhada sob grupo movido depois do grid nascer:
    // registra na posição de mundo certa sem varredura forçada global
    // (engasgo periódico) — setFromObject atualiza só a cadeia dela.
    const stage = new Group()
    stage.position.set(10, 0, 0)
    const barrier = box("Barreira_Etapa_aninhada", [1, 4, 4], [-5, 2, 0])
    barrier.userData.dynamicCollision = true
    stage.add(barrier)
    scene.add(stage)
    const forced = vi.spyOn(scene, "updateMatrixWorld")
    collision.syncDynamic(scene, player)
    expect(forced).not.toHaveBeenCalledWith(true)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)?.object)
      .toBe(barrier)
    // Grupo move: bounds acompanham na sincronia seguinte.
    stage.position.x = -10
    collision.syncDynamic(scene, player)
    expect(collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID))
      .toBeUndefined()
    expect(collision.firstHit(ray([0, 2, 0], [-1, 0, 0]), SOLID)?.object)
      .toBe(barrier)
    forced.mockRestore()
  })

  it("poda pelo hit mais perto: caixa além dele nem paga raycast", () => {
    const near = box("Parede_Perto", [1, 4, 4], [3, 2, 0])
    const far = box("Parede_Longe", [1, 4, 4], [8, 2, 0])
    const { scene, player } = sceneWith(near, far)
    const collision = new SceneCollision(scene, player)
    const farRaycast = vi.spyOn(far, "raycast")
    const hit = collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)
    expect(hit?.object).toBe(near)
    expect(hit?.point.x).toBeCloseTo(2.5)
    // A caixa da parede longe entra a 7,5 m, além do hit a 2,5 m:
    // nenhum triângulo dela é testado, resultado idêntico.
    expect(farRaycast).not.toHaveBeenCalled()
    farRaycast.mockRestore()
    // Ordem inversa na cena: o longe é testado primeiro, mas o
    // perto (caixa entrando antes do melhor hit) continua vencendo.
    const reversed = sceneWith(far, near)
    const collision2 = new SceneCollision(reversed.scene, reversed.player)
    expect(collision2.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)?.object)
      .toBe(near)
  })

  it("origem dentro da caixa envolvente não poda a face perto", () => {
    // Peça grande/fundida cuja caixa envolvente contém a origem:
    // intersectBox devolve a SAÍDA da caixa (x=6), mas a face real
    // está a x=4. Usar a saída como distância de entrada podava a
    // peça quando outro hit (x=5) já existia — o passo atravessava
    // a parede perto e só parava na caixa seguinte.
    const small = box("Parede_Pequena", [1, 4, 4], [5.5, 2, 0])
    const ring = new Mesh(
      new TorusGeometry(5, 1, 8, 24),
      new MeshBasicMaterial({ side: DoubleSide }),
    )
    ring.name = "Casco_Anel"
    ring.position.set(0, 2, 0)
    const { scene, player } = sceneWith(small, ring)
    const collision = new SceneCollision(scene, player)
    const hit = collision.firstHit(ray([0, 2, 0], [1, 0, 0]), SOLID)
    expect(hit?.object).toBe(ring)
    expect(hit?.point.x).toBeCloseTo(4, 1)
  })

  it("instâncias de animais colidem individualmente com instanceId", () => {
    const animals = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 2)
    animals.name = "Animais_Blocos_2"
    animals.userData.individuals = [{}, {}]
    animals.setMatrixAt(0, new Matrix4().setPosition(-3, 0.5, 0))
    animals.setMatrixAt(1, new Matrix4().setPosition(3, 0.5, 0))
    const { scene, player } = sceneWith(animals)
    const collision = new SceneCollision(scene, player)

    const hit = collision.firstHit(ray([3, 5, 0], [0, -1, 0]), SOLID)
    expect(hit?.instanceId).toBe(1)
    expect(hit?.point.y).toBeCloseTo(1)
    // Entre os dois blocos não há colisão fantasma da caixa envolvente.
    expect(collision.firstHit(ray([0, 5, 0], [0, -1, 0]), SOLID)).toBeUndefined()
  })
})
