import { Box3, InstancedMesh, Matrix4, Mesh, Object3D, Raycaster, Vector3, type Intersection } from "three"

type Entry = {
  mesh: Mesh
  bounds: Box3
  mask: number
  instanceId?: number
  dynamicCollision?: boolean
  /** Última matrixWorld com bounds calculados (só mesh sem filhos). */
  matrixElements?: number[]
}
export const WALKABLE = 1
export const SOLID = 2
export const CAMERA = 4
const CELL = 12

function collisionMask(object: Mesh): number {
  const walk = object.userData.walkable
    || /Terrain_|Tabua_Rampa_Elevada|Rampa_Animal_4m_Largura|Piso|Pavimento|Patamar|Soleira/i
      .test(object.name)
  return (walk
    ? WALKABLE
    : /Arvore|Copa|Rocha|Grama/i.test(object.name) ? 0 : SOLID)
    | (object.userData.colliderOnly ? 0 : CAMERA)
}

function excluded(object: Mesh, player: Object3D): boolean {
  for (let owner: Object3D | null = object; owner; owner = owner.parent) {
    if (owner === player || owner.userData.noCollision) return true
  }
  return false
}

// Static broad-phase grid. The animated entrance door and meshes marked
// `userData.dynamicCollision` stay outside it, with fresh bounds; the
// latter may also mount after the grid is born (staged navigation when
// construction mode is switched on mid-session).
// Chave numérica da célula (Agente 1): firstHit roda 3+ vezes/frame
// e a chave string alocava a cada célula consultada. Offset/largura
// cobrem ±12 km de mundo — muito além do vale (420 x 322 m).
const cellKey = (x: number, z: number) => (x + 1024) * 4096 + (z + 1024)

export class SceneCollision {
  private cells = new Map<number, Entry[]>()
  private dynamic: Entry[] = []
  private candidates = new Set<Entry>()
  private point = new Vector3()
  private end = new Vector3()
  private hits: Intersection[] = []
  private expanded = new Box3()
  private rootChildCount = -1
  private framesSinceScan = 0

  constructor(scene: Object3D, player: Object3D) {
    scene.updateMatrixWorld(true)
    scene.traverse(object => {
      if (!(object instanceof Mesh) || object.userData.noCollision) return
      if (excluded(object, player)) return
      let moving = Boolean(object.userData.dynamicCollision)
      for (let owner: Object3D | null = object; owner; owner = owner.parent) {
        if (owner.name === "PORTA_ARCA_DOBRADICA_ANIMADA") moving = true
      }
      const mask = collisionMask(object)
      if (object instanceof InstancedMesh && (object.userData.individuals || object.userData.colliderBoxes)) {
        // Animal references are boxes: intersect their individual bounds directly.
        object.geometry.computeBoundingBox()
        const matrix = new Matrix4()
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, matrix)
          matrix.premultiply(object.matrixWorld)
          this.add({ mesh: object, mask, instanceId: i, bounds: object.geometry.boundingBox!.clone().applyMatrix4(matrix) })
        }
      } else {
        const entry = {
          mesh: object,
          mask,
          bounds: new Box3().setFromObject(object),
          dynamicCollision: Boolean(object.userData.dynamicCollision),
        }
        if (moving) this.dynamic.push(entry)
        else this.add(entry)
      }
    })
    this.rootChildCount = scene.children.length
  }

  private add(entry: Entry) {
    const b = entry.bounds
    if (b.isEmpty()) return
    for (let x = Math.floor(b.min.x / CELL); x <= Math.floor(b.max.x / CELL); x++) {
      for (let z = Math.floor(b.min.z / CELL); z <= Math.floor(b.max.z / CELL); z++) {
        const key = cellKey(x, z)
        const cell = this.cells.get(key)
        if (cell) cell.push(entry)
        else this.cells.set(key, [entry])
      }
    }
  }

  refreshDoor() {
    for (const entry of this.dynamic) {
      entry.mesh.updateWorldMatrix(true, false)
      // Bounds só recalculam quando a matriz de mundo muda: a folha
      // da porta girando recalcula, barreira de etapa parada não paga
      // setFromObject a cada frame. Mesh com filhos sempre recalcula
      // (filho pode mover sem a matriz do pai mudar).
      const elements = entry.mesh.matrixWorld.elements
      const cached = entry.matrixElements
      if (entry.mesh.children.length === 0 && cached
        && cached.every((value, index) => value === elements[index])) {
        continue
      }
      entry.bounds.setFromObject(entry.mesh)
      entry.matrixElements = entry.mesh.children.length === 0
        ? [...elements]
        : undefined
    }
  }

  /**
   * Registers `dynamicCollision` meshes mounted after construction and
   * drops ones that unmounted, then refreshes every dynamic bound.
   * Scanning the whole graph is gated on the root child count changing
   * (toggling construction mode mounts/unmounts at the root), with a
   * slow periodic rescan as a safety net for nested mounts.
   */
  syncDynamic(scene: Object3D, player: Object3D) {
    this.framesSinceScan++
    if (scene.children.length !== this.rootChildCount
      || this.framesSinceScan >= 120) {
      this.rootChildCount = scene.children.length
      this.framesSinceScan = 0
      // Sem scene.updateMatrixWorld(true): forçar a matriz de todos
      // os nós (milhares, proxies incluídos) a cada varredura era um
      // engasgo periódico no loop. Box3.setFromObject já atualiza a
      // cadeia do candidato (updateWorldMatrix(false, true)).
      const seen = new Set<Mesh>()
      const registered = new Set(this.dynamic.map(entry => entry.mesh))
      scene.traverse(object => {
        if (!(object instanceof Mesh)
          || !object.userData.dynamicCollision
          || object.userData.noCollision
          || excluded(object, player)) return
        seen.add(object)
        if (!registered.has(object)) {
          this.dynamic.push({
            mesh: object,
            mask: collisionMask(object),
            bounds: new Box3().setFromObject(object),
            dynamicCollision: true,
          })
        }
      })
      this.dynamic = this.dynamic.filter(entry =>
        !entry.dynamicCollision || seen.has(entry.mesh))
    }
    this.refreshDoor()
  }

  firstHit(raycaster: Raycaster, mask: number, bodyRadius = 0): Intersection | undefined {
    const { ray, far } = raycaster
    ray.at(far, this.end)
    this.candidates.clear()
    for (let x = Math.floor((Math.min(ray.origin.x, this.end.x) - bodyRadius) / CELL); x <= Math.floor((Math.max(ray.origin.x, this.end.x) + bodyRadius) / CELL); x++) {
      for (let z = Math.floor((Math.min(ray.origin.z, this.end.z) - bodyRadius) / CELL); z <= Math.floor((Math.max(ray.origin.z, this.end.z) + bodyRadius) / CELL); z++) {
        for (const entry of this.cells.get(cellKey(x, z)) ?? []) this.candidates.add(entry)
      }
    }
    for (const entry of this.dynamic) this.candidates.add(entry)
    this.hits.length = 0
    // Poda pelo hit mais perto já achado (Agente 1): a caixa do
    // candidato contém a malha, então hit nenhum dele pode ser mais
    // perto que a entrada da caixa — caixa que entra além do melhor
    // hit atual nem paga o raycast de triângulos (firstHit roda 3+
    // vezes/frame: passo, chão e câmera). Empate não poda (só >),
    // resultado idêntico ao de varrer todos. Origem DENTRO da caixa
    // é a exceção: intersectBox devolve a saída, não a entrada, e
    // a face real pode estar bem perto (peça grande/fundida com o
    // jogador dentro da envolvente) — distância de entrada 0,
    // nunca poda.
    let closestDistance = Infinity
    for (const entry of this.candidates) {
      if (!(entry.mask & mask)) continue
      const bounds = this.expanded.copy(entry.bounds)
      if (entry.instanceId !== undefined && bodyRadius > 0) {
        bounds.min.x -= bodyRadius; bounds.max.x += bodyRadius
        bounds.min.z -= bodyRadius; bounds.max.z += bodyRadius
      }
      const inside = bounds.containsPoint(ray.origin)
      const hit = inside && entry.instanceId !== undefined
        ? this.point.copy(ray.origin) : ray.intersectBox(bounds, this.point)
      if (!hit) continue
      const entryDistance = inside ? 0 : hit.distanceTo(ray.origin)
      if (entryDistance > far || entryDistance > closestDistance) continue
      if (entry.instanceId !== undefined) {
        const distance = hit.distanceTo(ray.origin)
        if (distance >= raycaster.near && distance <= far) {
          this.hits.push({ distance, point: hit.clone(), object: entry.mesh, instanceId: entry.instanceId })
          if (distance < closestDistance) closestDistance = distance
        }
      } else {
        const before = this.hits.length
        entry.mesh.raycast(raycaster, this.hits)
        for (let i = before; i < this.hits.length; i++) {
          if (this.hits[i].distance < closestDistance) {
            closestDistance = this.hits[i].distance
          }
        }
      }
    }
    let closest: Intersection | undefined
    for (const hit of this.hits) if (!closest || hit.distance < closest.distance) closest = hit
    return closest
  }
}
