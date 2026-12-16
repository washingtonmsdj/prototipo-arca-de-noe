import {
  Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, ColorRepresentation, Euler, Group, InstancedMesh, Material, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3,
} from "three"
import { mergeGeometries } from "./merge-geometries"

/**
 * Join visual em runtime com proxies invisíveis de colisão (frente 1,
 * rodadas 2–3). Generaliza o mecanismo provado no exterior para qualquer
 * GLB estático da cena (exterior, interior, terreno):
 *
 * - cada mesh elegível vira proxy invisível: SceneCollision faz raycast
 *   direto nela e ignora `visible`, então a colisão fica idêntica à de
 *   antes do join — inclusive meshes andáveis (Piso/Rampa/Terrain_/…),
 *   cuja classificação é pelo nome do nó original, que não muda;
 * - o visual fundido (por assinatura de material × setor × atributos)
 *   leva userData.noCollision, então a colisão o ignora;
 * - geometrias são clonadas desquantizadas com a matriz mundial aplicada
 *   (o grupo visual é irmão do root, em coordenadas de mundo).
 *
 * Não elegível (fica desenhado como está): mesh excluída pelo chamador,
 * já invisível, InstancedMesh ou multi-material.
 *
 * Subárvore animada (folha da porta na dobradiça): `bakeRelativeTo`
 * assa a geometria no espaço do pivô e o grupo visual entra como filho
 * dele — gira junto, proxies originais seguem filhos do pivô e a
 * colisão dinâmica lê os mesmos nós de antes.
 */

export interface MergedVisualStats {
  /** Meshes que viraram proxy invisível e entraram no fundido. */
  eligibleMeshes: number
  /** Draw calls do visual fundido. */
  mergedGroups: number
  /** Meshes deixadas como estavam (excluídas/invisíveis/instanciadas). */
  skippedMeshes: number
}

export interface BuildMergedVisualOptions {
  /** Prefixo de nome do grupo/meshes fundidas. */
  name: string
  /** Retorna true para NÃO fundir esta mesh (ex.: porta animada). */
  exclude?: (mesh: Mesh) => boolean
  /**
   * Chave de setor pelo centro mundial da mesh. Sem setor, tudo funde por
   * material; com setor, o frustum culling continua cortando por região.
   */
  sectorKey?: (center: Vector3, mesh: Mesh) => string
  castShadow?: boolean
  receiveShadow?: boolean
  /**
   * Assa a geometria no espaço deste nó (ex.: pivô da dobradiça) em
   * vez do mundo; o chamador adiciona o visual como filho dele.
   */
  bakeRelativeTo?: Object3D
}

/**
 * Clone desquantizado: os GLBs Meshopt trazem POSITION Int16 e NORMAL Int8
 * normalizados (KHR_mesh_quantization). BufferGeometry.applyMatrix4 lê
 * desnormalizado via getX, mas grava cru via setXYZ — aplicar a matriz
 * direto no clone truncaria tudo para inteiros e destruiria a geometria.
 * Converter para Float32 antes é obrigatório (provado na rodada 2: sem
 * isso os bounds do fundido colapsam para [-1, 1]).
 */
function dequantizedClone(geometry: BufferGeometry): BufferGeometry {
  const clone = geometry.clone()
  for (const name of Object.keys(clone.attributes)) {
    const attribute = clone.attributes[name]
    if (!attribute.normalized) continue
    const values = new Float32Array(attribute.count * attribute.itemSize)
    for (let i = 0; i < attribute.count; i++) {
      values[i * attribute.itemSize] = attribute.getX(i)
      if (attribute.itemSize > 1) values[i * attribute.itemSize + 1] = attribute.getY(i)
      if (attribute.itemSize > 2) values[i * attribute.itemSize + 2] = attribute.getZ(i)
      if (attribute.itemSize > 3) values[i * attribute.itemSize + 3] = attribute.getW(i)
    }
    clone.setAttribute(name, new BufferAttribute(values, attribute.itemSize))
  }
  return clone
}

/**
 * Assinatura visual do material: só funde quem desenha igual.
 * Inclui tudo que o loader/conversão variam e muda o desenho:
 * opacity sempre (MASK não é transparent, mas opacity/alphaTest
 * recortam), depthWrite (BLEND não escreve), emissiveIntensity e
 * o shader injetado (customProgramCacheKey separa madeira de
 * betume e veio local de mundial — mesma cor/base fundia errado).
 */
function materialSignature(material: Material): string {
  const standard = material as MeshStandardMaterial
  const parts = [
    material.type,
    standard.color?.getHexString() ?? "-",
    standard.roughness ?? "-",
    standard.metalness ?? "-",
    standard.emissive?.getHexString() ?? "-",
    standard.emissiveIntensity ?? "-",
    material.vertexColors ? "vc" : "-",
    material.transparent ? "t" : "-",
    material.opacity,
    material.alphaTest,
    material.depthWrite ? "dw" : "-",
    material.depthTest ? "dt" : "-",
    material.blending,
    material.toneMapped ? "tm" : "-",
    material.side,
    standard.map?.uuid ?? "-",
    standard.flatShading ? "flat" : "-",
    material.customProgramCacheKey(),
  ]
  return parts.join("/")
}

/**
 * mergeGeometries exige o mesmo conjunto de atributos em todas —
 * e mesmo tipo/normalized/gpuType por atributo e mesmos morphs.
 * Assinatura só com nome/itemSize juntava incompatíveis, o merge
 * devolvia null e o grupo inteiro sumia (proxies já invisíveis).
 */
function attributeSignature(geometry: BufferGeometry): string {
  const attributes = Object.entries(geometry.attributes)
    .map(([name, attribute]) =>
      `${name}:${attribute.itemSize}:${attribute.array.constructor.name}`
      + `:${attribute.normalized ? "n" : "-"}`
      + `:${(attribute as BufferAttribute).gpuType ?? "-"}`)
    .sort()
    .join(",")
  const morphs = Object.entries(geometry.morphAttributes)
    .map(([name, targets]) => `${name}:${targets.length}`)
    .sort()
    .join(",")
  return `${attributes}|${geometry.index ? "idx" : "noidx"}`
    + `|${morphs}|${geometry.morphTargetsRelative ? "rel" : "-"}`
}

/**
 * Espelho (determinante negativo: scale -1 no Blender, comum em
 * casco simétrico) inverte o winding ao assar a matriz — sem virar
 * os triângulos, o fundido identidade sai do avesso e material
 * FrontSide (terreno/material padrão) some com a peça; antes do
 * join o renderer compensava pelo determinante do objeto, que o
 * fundido não tem mais. Normais já vêm certas do applyMatrix4.
 */
function flipWinding(geometry: BufferGeometry): void {
  const index = geometry.index
  if (index) {
    // Array direto: setX é método morto do lean (vite.config).
    const { array } = index
    for (let i = 0; i < index.count; i += 3) {
      const second = array[i + 1]
      array[i + 1] = array[i + 2]
      array[i + 2] = second
    }
    return
  }
  const attributes = [
    ...Object.values(geometry.attributes),
    ...Object.values(geometry.morphAttributes).flat(),
  ]
  for (const attribute of attributes) {
    const { array, itemSize } = attribute as BufferAttribute
    for (let i = 0; i < attribute.count; i += 3) {
      for (let c = 0; c < itemSize; c++) {
        const second = (i + 1) * itemSize + c
        const third = (i + 2) * itemSize + c
        const value = array[second]
        array[second] = array[third]
        array[third] = value
      }
    }
  }
}

export function buildMergedVisual(
  root: Object3D,
  options: BuildMergedVisualOptions,
): { visual: Group; stats: MergedVisualStats } {
  root.updateMatrixWorld(true)
  const bakeInverse = options.bakeRelativeTo
    ? new Matrix4().copy(options.bakeRelativeTo.matrixWorld).invert()
    : null
  const bakeMatrix = new Matrix4()
  const groups = new Map<string, {
    material: Material
    geometries: BufferGeometry[]
    meshes: Mesh[]
  }>()
  const bounds = new Box3()
  const center = new Vector3()
  let eligibleMeshes = 0
  let skippedMeshes = 0

  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    if (
      object instanceof InstancedMesh ||
      !object.visible ||
      Array.isArray(object.material) ||
      options.exclude?.(object)
    ) {
      skippedMeshes++
      return
    }
    bounds.setFromObject(object)
    bounds.getCenter(center)
    const sector = options.sectorKey?.(center, object) ?? "all"
    const key = `${materialSignature(object.material)}|${attributeSignature(object.geometry)}@${sector}`
    let group = groups.get(key)
    if (!group) {
      group = { material: object.material, geometries: [], meshes: [] }
      groups.set(key, group)
    }
    group.meshes.push(object)
    const matrix = bakeInverse
      ? bakeMatrix.multiplyMatrices(bakeInverse, object.matrixWorld)
      : object.matrixWorld
    const baked = dequantizedClone(object.geometry).applyMatrix4(matrix)
    if (matrix.determinant() < 0) flipWinding(baked)
    group.geometries.push(baked)
    object.visible = false // proxy de colisão; quem desenha é o fundido
    eligibleMeshes++
  })

  const visual = new Group()
  visual.name = `${options.name}_VisualFundido`
  visual.userData.noCollision = true
  let mergedGroups = 0
  for (const group of groups.values()) {
    const merged = mergeGeometries(group.geometries, false)
    group.geometries.forEach((geometry) => geometry.dispose())
    if (!merged) {
      // Merge recusado nunca apaga conteúdo: as originais voltam a
      // desenhar como estavam (colisão lê os mesmos nós).
      group.meshes.forEach((mesh) => { mesh.visible = true })
      eligibleMeshes -= group.meshes.length
      skippedMeshes += group.meshes.length
      continue
    }
    merged.computeBoundingBox()
    merged.computeBoundingSphere()
    const mesh = new Mesh(merged, group.material)
    mesh.name = `${options.name}_Fundido_${mergedGroups}`
    mesh.castShadow = options.castShadow ?? false
    mesh.receiveShadow = options.receiveShadow ?? true
    mesh.userData.noCollision = true
    visual.add(mesh)
    mergedGroups++
  }
  // Geometria assada (mundo ou espaço do pivô) e grupo identidade:
  // congela — sob pivô animado, o force do pai atualiza a matriz.
  freezeStaticSubtree(visual)

  return { visual, stats: { eligibleMeshes, mergedGroups, skippedMeshes } }
}

export interface BoxInstance {
  position: [number, number, number]
  size: [number, number, number]
  rotationY?: number
  /** Tom por peça (instanceColor); omitir mantém a cor do material. */
  color?: ColorRepresentation
}

/**
 * Caixas repetidas (guardas da rampa, rodada 4) num único InstancedMesh:
 * N meshes individuais viram 1 draw call. A colisão continua exata — o
 * SceneCollision faz raycast no InstancedMesh e acerta a caixa de cada
 * instância, com a mesma máscara (sólido + câmera) das meshes originais.
 */
export function buildInstancedBoxes(
  name: string,
  boxes: BoxInstance[],
  material: Material,
): InstancedMesh {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, boxes.length)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  const matrix = new Matrix4()
  const quaternion = new Quaternion()
  const euler = new Euler()
  boxes.forEach((box, index) => {
    quaternion.setFromEuler(euler.set(0, box.rotationY ?? 0, 0))
    matrix.compose(
      new Vector3(...box.position),
      quaternion,
      new Vector3(...box.size),
    )
    mesh.setMatrixAt(index, matrix)
    if (box.color !== undefined) mesh.setColorAt(index, new Color(box.color))
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingBox()
  mesh.computeBoundingSphere()
  freezeStaticSubtree(mesh)
  return mesh
}

/**
 * Congela a subárvore estática (Agente 1): com `matrixAutoUpdate`
 * ligado, cada nó dos GLBs (~1.875 nós nos 3 de runtime, proxies
 * invisíveis incluídos) refazia compose+multiply de matriz a cada
 * frame, mesmo sem nada se mover — `updateMatrix()` marca
 * `matrixWorldNeedsUpdate` sempre e força os filhos. Congelar depois
 * de um `updateMatrixWorld(true)` mantém `matrixWorld` idêntica
 * (colisão por raycast lê a mesma matriz) e o renderer só recursa.
 * Subárvore excluída (dobradiça da porta) continua automática: ela
 * se atualiza sozinha mesmo sob ancestral congelado, porque o
 * `updateMatrix()` dela marca o próprio `matrixWorldNeedsUpdate`.
 * Pré-condição: ancestral acima de `root` não se move (a cena é
 * identidade); quem mover um nó congelado precisa religar a flag.
 */
export function freezeStaticSubtree(
  root: Object3D,
  exclude?: ReadonlySet<Object3D>,
): number {
  root.updateMatrixWorld(true)
  let frozen = 0
  root.traverse((object) => {
    if (exclude?.has(object)) return
    object.matrixAutoUpdate = false
    frozen++
  })
  return frozen
}

/** Descarta as geometrias fundidas (materiais são do GLB/chamador). */
export function disposeMergedVisual(visual: Object3D): void {
  visual.traverse((object) => {
    if (object instanceof Mesh) object.geometry.dispose()
  })
}
