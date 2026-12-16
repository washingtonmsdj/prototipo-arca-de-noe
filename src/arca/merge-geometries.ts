import {
  BufferAttribute, BufferGeometry,
  type InterleavedBufferAttribute,
} from "three"

/**
 * Merge de geometrias próprio (Agente 1, enxugamento compensatório):
 * o único uso do `BufferGeometryUtils` do three no projeto inteiro é
 * `mergeGeometries` (join visual, feições e silhuetas dos animais),
 * mas importar o módulo retém também mergeVertices, deinterleave,
 * computeMikkTSpaceTangents etc. no vendor. Esta é a mesma semântica
 * do merge do three, só ela: índice em todas ou em nenhuma, mesmo
 * conjunto de atributos/morphs, mesmo tipo/itemSize/normalized/
 * gpuType por atributo — qualquer divergência devolve null com
 * console.error, nunca geometria pela metade. `useGroups` gera um
 * grupo por geometria de entrada, na ordem. Equivalência provada
 * contra o utilitário do three em merge-geometries.test.ts; o
 * vite.config redireciona o import do pacote para cá (mesmo padrão
 * do leanCanvas), então fonte das outras lanes não muda.
 */

type AnyAttribute = (BufferAttribute | InterleavedBufferAttribute) & {
  gpuType?: BufferAttribute["gpuType"]
  isInterleavedBufferAttribute?: boolean
}

function mergeAttributes(attributes: AnyAttribute[]): BufferAttribute | null {
  const first = attributes[0]
  const TypedArray = first.array.constructor as
    new (length: number) => typeof first.array
  let arrayLength = 0
  for (const attribute of attributes) {
    if (
      attribute.array.constructor !== TypedArray
      || attribute.itemSize !== first.itemSize
      || attribute.normalized !== first.normalized
      || attribute.gpuType !== first.gpuType
    ) {
      console.error(
        "mergeGeometries: atributo incompatível (tipo/itemSize/normalized/gpuType)",
      )
      return null
    }
    arrayLength += attribute.count * attribute.itemSize
  }
  const array = new TypedArray(arrayLength)
  const result = new BufferAttribute(array, first.itemSize, first.normalized)
  let offset = 0
  for (const attribute of attributes) {
    if (attribute.isInterleavedBufferAttribute) {
      const tupleOffset = offset / first.itemSize
      for (let i = 0; i < attribute.count; i++) {
        for (let c = 0; c < first.itemSize; c++) {
          result.setComponent(
            i + tupleOffset, c, attribute.getComponent(i, c),
          )
        }
      }
    } else {
      array.set(attribute.array, offset)
    }
    offset += attribute.count * first.itemSize
  }
  if (first.gpuType !== undefined) result.gpuType = first.gpuType
  return result
}

export function mergeGeometries(
  geometries: BufferGeometry[],
  useGroups = false,
): BufferGeometry | null {
  const isIndexed = geometries[0].index !== null
  const attributeNames = Object.keys(geometries[0].attributes)
  const morphNames = Object.keys(geometries[0].morphAttributes)
  const morphTargetsRelative = geometries[0].morphTargetsRelative
  const attributes: Record<string, AnyAttribute[]> = {}
  const morphAttributes: Record<string, AnyAttribute[][]> = {}
  const merged = new BufferGeometry()
  let groupOffset = 0

  for (let i = 0; i < geometries.length; i++) {
    const geometry = geometries[i]
    const fail = (reason: string): null => {
      console.error(`mergeGeometries: geometria ${i} incompatível (${reason})`)
      return null
    }
    if (isIndexed !== (geometry.index !== null)) return fail("índice")
    if (morphTargetsRelative !== geometry.morphTargetsRelative) {
      return fail("morphTargetsRelative")
    }
    const names = Object.keys(geometry.attributes)
    if (
      names.length !== attributeNames.length
      || names.some((name) => !attributeNames.includes(name))
    ) return fail("atributos")
    for (const name of names) {
      ;(attributes[name] ??= []).push(geometry.attributes[name])
    }
    const morphs = Object.keys(geometry.morphAttributes)
    if (
      morphs.length !== morphNames.length
      || morphs.some((name) => !morphNames.includes(name))
    ) return fail("morphAttributes")
    for (const name of morphs) {
      ;(morphAttributes[name] ??= []).push((geometry.morphAttributes as Record<string, AnyAttribute[]>)[name])
    }
    if (useGroups) {
      const count = isIndexed
        ? geometry.index!.count
        : geometry.attributes.position?.count
      if (count === undefined) return fail("sem índice nem position")
      merged.addGroup(groupOffset, count, i)
      groupOffset += count
    }
  }

  if (isIndexed) {
    const mergedIndex: number[] = []
    let indexOffset = 0
    for (const geometry of geometries) {
      const index = geometry.index!
      for (let j = 0; j < index.count; j++) {
        mergedIndex.push(index.getX(j) + indexOffset)
      }
      indexOffset += geometry.attributes.position.count
    }
    merged.setIndex(mergedIndex)
  }

  for (const name of attributeNames) {
    const mergedAttribute = mergeAttributes(attributes[name])
    if (!mergedAttribute) return null
    merged.setAttribute(name, mergedAttribute)
  }

  for (const name of morphNames) {
    const numMorphTargets = morphAttributes[name][0].length
    if (numMorphTargets === 0) break
    const mergedTargets: BufferAttribute[] = []
    ;(merged.morphAttributes as Record<string, BufferAttribute[]>)[name] =
      mergedTargets
    for (let i = 0; i < numMorphTargets; i++) {
      const mergedMorph = mergeAttributes(
        morphAttributes[name].map((targets) => targets[i]),
      )
      if (!mergedMorph) return null
      mergedTargets.push(mergedMorph)
    }
  }
  return merged
}
