import { describe, expect, it } from "vitest"
import * as THREE from "three"
import {
  buildInstancedBoxes, buildMergedVisual, freezeStaticSubtree,
} from "./collision-proxy"
import { guardrailBoxes } from "./RampAccess"
import { createWoodMaterial } from "./wood-material"
import { SceneCollision, SOLID, WALKABLE } from "./SceneCollision"

/**
 * Prova do join com proxy (frente 1, rodadas 2–3): fundir o visual —
 * inclusive meshes andáveis — não muda nenhum hit de colisão, porque o
 * SceneCollision lê os proxies invisíveis pelo nome original e ignora o
 * fundido (userData.noCollision).
 */

function box(
  name: string,
  size: [number, number, number],
  position: [number, number, number],
  color = "#89613e",
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
  )
  mesh.name = name
  mesh.position.set(...position)
  return mesh
}

function buildScene(): { scene: THREE.Group; door: THREE.Group } {
  const scene = new THREE.Group()
  // Andável (classificação por nome) + sólidos + porta excluída do join.
  scene.add(box("Piso_Central.001", [20, 0.2, 8], [0, 0, 0]))
  scene.add(box("Tabua_Rampa_Elevada.001", [4, 0.2, 6], [-12, 1, 0]))
  scene.add(box("Longarina_Casco.001", [20, 3, 0.3], [0, 1.5, -4]))
  scene.add(box("Longarina_Casco.002", [20, 3, 0.3], [0, 1.5, 4]))
  const door = new THREE.Group()
  door.name = "PORTA_ARCA_DOBRADICA_ANIMADA"
  door.position.set(-10, 0, 0)
  door.add(box("Porta_Folha", [0.3, 4, 5], [0, 2, 0], "#38291e"))
  scene.add(door)
  scene.updateMatrixWorld(true)
  return { scene, door }
}

function probe(scene: THREE.Object3D) {
  const player = new THREE.Group()
  scene.add(player)
  const collision = new SceneCollision(scene, player)
  const ray = new THREE.Raycaster()
  const cast = (origin: THREE.Vector3, direction: THREE.Vector3, mask: number) => {
    ray.set(origin, direction)
    ray.far = 50
    const hit = collision.firstHit(ray, mask)
    return hit ? { name: hit.object.name, distance: hit.distance, y: hit.point.y } : null
  }
  return {
    // Chão sobre o piso andável, sobre a rampa e fora de tudo.
    floor: cast(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0), WALKABLE),
    ramp: cast(new THREE.Vector3(-12, 5, 0), new THREE.Vector3(0, -1, 0), WALKABLE),
    void: cast(new THREE.Vector3(30, 5, 0), new THREE.Vector3(0, -1, 0), WALKABLE),
    // Parede sólida e folha da porta (excluída do join, segue individual).
    wall: cast(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), SOLID),
    door: cast(new THREE.Vector3(-5, 2, 0), new THREE.Vector3(-1, 0, 0), SOLID),
  }
}

function visibleMeshes(root: THREE.Object3D): number {
  let count = 0
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && object.visible) count++
  })
  return count
}

describe("buildMergedVisual (join com proxy de colisão)", () => {
  it("colisão idêntica antes/depois, andáveis incluídos, porta fora", () => {
    const { scene, door } = buildScene()
    const before = probe(scene)
    expect(before.floor?.name).toBe("Piso_Central.001")
    expect(before.ramp?.name).toBe("Tabua_Rampa_Elevada.001")
    expect(before.void).toBeNull()
    expect(before.door?.name).toBe("Porta_Folha")

    const doorSubtree = new Set<THREE.Object3D>()
    door.traverse((object) => doorSubtree.add(object))
    const { visual, stats } = buildMergedVisual(scene, {
      name: "Teste",
      exclude: (mesh) => doorSubtree.has(mesh),
      sectorKey: (center) => String(Math.floor(center.x / 10)),
    })
    scene.add(visual)

    // 4 meshes fundidas (2 andáveis + 2 sólidos), porta intacta e visível.
    expect(stats.eligibleMeshes).toBe(4)
    expect(stats.skippedMeshes).toBe(1)
    expect(visibleMeshes(scene)).toBe(1 + stats.mergedGroups)

    const after = probe(scene)
    expect(after).toEqual(before)
  })

  it("não ressuscita mesh invisível nem funde instanciada/multi-material", () => {
    const scene = new THREE.Group()
    const hidden = box("Recinto_Legado", [2, 2, 2], [0, 0, 0])
    hidden.visible = false
    hidden.userData.noCollision = true
    const instanced = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial(),
      3,
    )
    const multi = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [
      new THREE.MeshStandardMaterial(),
      new THREE.MeshStandardMaterial(),
    ])
    scene.add(hidden, instanced, multi, box("Viga.001", [3, 0.3, 0.3], [5, 0, 0]))

    const { stats } = buildMergedVisual(scene, { name: "Teste" })
    expect(stats.eligibleMeshes).toBe(1)
    expect(stats.skippedMeshes).toBe(3)
    expect(hidden.visible).toBe(false)
  })

  it("não funde material que desenha diferente (MASK, depthWrite, madeira × betume)", () => {
    const scene = new THREE.Group()
    const opaque = box("Viga_Opaca", [2, 2, 2], [0, 0, 0])
    // MASK do loader: transparent=false, mas opacity/alphaTest mandam
    // no recorte — fundir com o opaco apagaria ou ressuscitaria a peça.
    const masked = box("Viga_Mascara", [2, 2, 2], [4, 0, 0])
    const maskedMaterial = masked.material as THREE.MeshStandardMaterial
    maskedMaterial.opacity = 0.4
    maskedMaterial.alphaTest = 0.5
    const noDepth = box("Viga_SemProfundidade", [2, 2, 2], [8, 0, 0])
    ;(noDepth.material as THREE.MeshStandardMaterial).depthWrite = false
    // Madeira × betume com a mesma cor/base: só o shader difere
    // (customProgramCacheKey) — fundir desenharia betume como tábua.
    const wood = box("Viga_Madeira", [2, 2, 2], [12, 0, 0])
    wood.material = createWoodMaterial({ color: "#38291e", roughness: 0.9 })
    const bitumen = box("Junta_Betume", [2, 2, 2], [16, 0, 0])
    bitumen.material = createWoodMaterial({
      color: "#38291e", roughness: 0.9, variant: "betume",
    })
    scene.add(opaque, masked, noDepth, wood, bitumen)

    const { visual, stats } = buildMergedVisual(scene, { name: "Teste" })
    expect(stats.eligibleMeshes).toBe(5)
    expect(stats.mergedGroups).toBe(5)
    const materials = visual.children.map(
      (child) => (child as THREE.Mesh).material,
    )
    expect(materials).toContain(maskedMaterial)
    expect(materials).toContain(wood.material)
    expect(materials).toContain(bitumen.material)
  })

  it("atributo de tipo diverso separa o grupo em vez de sumir com o visual", () => {
    const scene = new THREE.Group()
    const first = box("Viga_Float", [2, 2, 2], [0, 0, 0])
    const second = box("Viga_Inteira", [2, 2, 2], [4, 0, 0])
    // Mesmo nome/itemSize, tipo diverso: o merge recusa (null) e,
    // sem separar na assinatura, os proxies já invisíveis deixavam
    // o grupo inteiro sem desenho.
    const uv = second.geometry.attributes.uv
    second.geometry.setAttribute(
      "uv",
      new THREE.BufferAttribute(new Uint16Array(uv.count * 2), 2),
    )
    scene.add(first, second)

    const { visual, stats } = buildMergedVisual(scene, { name: "Teste" })
    expect(stats.eligibleMeshes).toBe(2)
    expect(stats.mergedGroups).toBe(2)
    expect(visibleMeshes(visual)).toBe(2)
  })

  it("peça espelhada (escala negativa) não sai do avesso no fundido", () => {
    // Espelhar no Blender (scale -1, comum em casco simétrico) inverte
    // o winding ao assar a matriz mundial: sem virar os triângulos, o
    // fundido identidade desenha do avesso e material FrontSide
    // (terreno, material padrão do loader) some com a peça — antes do
    // join o renderer compensava pelo determinante do objeto.
    const scene = new THREE.Group()
    const mirrored = box("Rocha_Espelhada", [2, 2, 2], [0, 0, 0])
    mirrored.scale.x = -1
    const ancestor = new THREE.Group()
    ancestor.scale.z = -1
    const nested = box("Arvore_Espelhada", [2, 2, 2], [6, 0, 0])
    nested.geometry = nested.geometry.toNonIndexed()
    ancestor.add(nested)
    scene.add(mirrored, ancestor)

    const { visual, stats } = buildMergedVisual(scene, { name: "Teste" })
    expect(stats.eligibleMeshes).toBe(2)
    // Normal geométrica de cada triângulo alinhada à normal do
    // vértice: face para fora, como a peça original desenhava.
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const c = new THREE.Vector3()
    const normal = new THREE.Vector3()
    let triangles = 0
    visual.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const geometry = object.geometry
      const position = geometry.attributes.position
      const vertexNormal = geometry.attributes.normal
      const index = geometry.index
      const count = index ? index.count : position.count
      for (let i = 0; i < count; i += 3) {
        const ia = index ? index.getX(i) : i
        const ib = index ? index.getX(i + 1) : i + 1
        const ic = index ? index.getX(i + 2) : i + 2
        a.fromBufferAttribute(position, ia)
        b.fromBufferAttribute(position, ib)
        c.fromBufferAttribute(position, ic)
        const geometric = b.sub(a).cross(c.sub(a))
        normal.fromBufferAttribute(vertexNormal, ia)
        expect(geometric.dot(normal)).toBeGreaterThan(0)
        triangles++
      }
    })
    expect(triangles).toBeGreaterThan(0)
  })
})

describe("guardas da rampa instanciadas (rodada 4)", () => {
  it("102 caixas viram 1 InstancedMesh com colisão exata por instância", () => {
    const boxes = guardrailBoxes()
    // 6 guardas: 4 de 35 m (3 travessas + 19 postes) + 2 de 4,6 m (3 + 4).
    expect(boxes.length).toBe(102)

    const scene = new THREE.Group()
    const guardrails = buildInstancedBoxes(
      "Opening_Guardrail",
      boxes,
      new THREE.MeshStandardMaterial({ color: "#ffffff" }),
    )
    scene.add(guardrails)
    expect(guardrails.count).toBe(102)
    expect(guardrails.instanceColor).not.toBeNull()

    const player = new THREE.Group()
    scene.add(player)
    const collision = new SceneCollision(scene, player)
    const ray = new THREE.Raycaster()
    ray.far = 50
    // Travessa superior da guarda z=2,3 do pavimento y=4,85 (nível 1,1):
    // entre postes (x=-29,5), o raio acerta a face z=2,37 da travessa.
    ray.set(new THREE.Vector3(-29.5, 5.95, 5), new THREE.Vector3(0, 0, -1))
    const hit = collision.firstHit(ray, SOLID)
    expect(hit?.object.name).toBe("Opening_Guardrail")
    expect(hit?.distance).toBeCloseTo(5 - 2.37, 5)
    // No vão entre travessas, sem poste no caminho, o raio passa.
    ray.set(new THREE.Vector3(-29.5, 5.68, 5), new THREE.Vector3(0, 0, -1))
    expect(collision.firstHit(ray, SOLID)).toBeUndefined()
  })
})

describe("freezeStaticSubtree (matriz estática fora do frame)", () => {
  it("colisão idêntica, porta excluída segue girando sob ancestral congelado", () => {
    const { scene, door } = buildScene()
    const doorSubtree = new Set<THREE.Object3D>()
    door.traverse((object) => doorSubtree.add(object))
    const { visual } = buildMergedVisual(scene, {
      name: "Teste",
      exclude: (mesh) => doorSubtree.has(mesh),
    })
    scene.add(visual)
    const before = probe(scene)

    const frozen = freezeStaticSubtree(scene, doorSubtree)
    // Cena + 4 proxies + visual fundido (grupo + meshes) congelados;
    // dobradiça e folha fora da conta e ainda automáticas.
    expect(frozen).toBeGreaterThan(4)
    expect(door.matrixAutoUpdate).toBe(true)
    scene.traverse((object) => {
      if (!doorSubtree.has(object)) {
        expect(object.matrixAutoUpdate).toBe(false)
      }
    })
    scene.updateMatrixWorld(true)
    expect(probe(scene)).toEqual(before)

    // Girar a dobradiça continua movendo a folha e a colisão dela,
    // mesmo com todos os ancestrais congelados.
    door.rotation.y = -Math.PI / 2
    scene.updateMatrixWorld(true)
    const leaf = door.children[0]
    const world = new THREE.Vector3()
    leaf.getWorldPosition(world)
    expect(world.x).toBeCloseTo(-10, 5)
    expect(world.z).toBeCloseTo(0, 5)
    const after = probe(scene)
    // Folha girada: a face que o raio acerta anda de x=-9,85 p/ -7,5.
    expect(after.door?.name).toBe("Porta_Folha")
    expect(after.door?.distance).toBeCloseTo(2.5, 5)
    expect(before.door?.distance).toBeCloseTo(4.85, 5)
    expect(after.floor).toEqual(before.floor)
    expect(after.wall).toEqual(before.wall)
  })

  it("folha da porta funde no espaço da dobradiça e gira com ela", () => {
    const scene = new THREE.Group()
    const door = new THREE.Group()
    door.name = "PORTA_ARCA_DOBRADICA_ANIMADA"
    door.position.set(-10, 0, 0)
    // 2 peças de madeira (mesmo material) + 1 de fixação: 3 → 2.
    door.add(box("Porta_Folha", [0.3, 4, 5], [0, 2, 0]))
    door.add(box("Travessa_Diagonal", [0.2, 0.4, 5], [0.25, 3.5, 0]))
    door.add(box("Cinta_Movel", [0.2, 0.3, 5], [0.25, 0.6, 0], "#716356"))
    scene.add(door)
    scene.updateMatrixWorld(true)
    const before = probe(scene)
    expect(before.door?.name).toBe("Porta_Folha")

    const { visual, stats } = buildMergedVisual(door, {
      name: "PortaArca",
      bakeRelativeTo: door,
      castShadow: true,
      receiveShadow: true,
    })
    door.add(visual)
    expect(stats.eligibleMeshes).toBe(3)
    expect(stats.mergedGroups).toBe(2)
    expect(visual.parent).toBe(door)
    expect(visual.userData.noCollision).toBe(true)
    // Só o fundido desenha; proxies originais invisíveis no pivô.
    expect(visibleMeshes(scene)).toBe(2)
    scene.updateMatrixWorld(true)
    expect(probe(scene).door).toEqual(before.door)

    // Girar a dobradiça move fundido e colisão juntos: bounds do
    // visual conferem com a união dos proxies, hit anda igual.
    door.rotation.y = -Math.PI / 2
    scene.updateMatrixWorld(true)
    const visualBounds = new THREE.Box3().setFromObject(visual)
    const proxyBounds = new THREE.Box3()
    door.children.forEach((child) => {
      if (child instanceof THREE.Mesh) {
        proxyBounds.union(new THREE.Box3().setFromObject(child))
      }
    })
    expect(visualBounds.min.x).toBeCloseTo(proxyBounds.min.x, 5)
    expect(visualBounds.max.x).toBeCloseTo(proxyBounds.max.x, 5)
    expect(visualBounds.min.z).toBeCloseTo(proxyBounds.min.z, 5)
    expect(visualBounds.max.z).toBeCloseTo(proxyBounds.max.z, 5)
    const after = probe(scene)
    expect(after.door?.name).toBe("Porta_Folha")
    expect(after.door?.distance).toBeCloseTo(2.5, 5)
  })
})
