import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { Box3, Mesh, MeshStandardMaterial, Object3D, Vector3 } from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import { parseArcaGLB } from "./glb-loader"

/**
 * Equivalência do loader enxuto contra o GLTFLoader genérico nos três
 * GLBs de runtime reais: mesma hierarquia/nomes/TRS, mesmas
 * geometrias (atributos, tipo, normalização, índices), mesmos
 * materiais e mesmos bounds mundiais. É a prova de que trocar o
 * loader não muda um pixel nem um hit de colisão.
 */

const FILES = [
  "arca-exterior-runtime-v1.glb",
  "arca-interior-runtime-v1.glb",
  "terreno-canteiro-v2.glb",
]

function flatten(root: Object3D): Object3D[] {
  const out: Object3D[] = []
  root.traverse((object) => out.push(object))
  return out
}

// Cache por arquivo (Agente 1): cada GLB era parseado pelos dois
// loaders em cada teste — o exterior (5 MiB) estourava o timeout de
// 5 s sob a carga paralela da onda. As asserções são só leitura
// (Box3.setFromObject é idempotente), então compartilhar o parse
// não muda a prova, só corta metade do trabalho.
const loadCache = new Map<string, ReturnType<typeof loadBothUncached>>()

function loadBoth(file: string) {
  let cached = loadCache.get(file)
  if (!cached) {
    cached = loadBothUncached(file)
    loadCache.set(file, cached)
  }
  return cached
}

async function loadBothUncached(file: string) {
  const bytes = readFileSync(join(process.cwd(), "public/assets/arca", file))
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  const reference = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.slice(0) as ArrayBuffer, "")
  const ours = await parseArcaGLB(data.slice(0) as ArrayBuffer)
  return { reference: reference.scene, ours: ours.scene }
}

describe.each(FILES)("glb-loader × GLTFLoader — %s", (file) => {
  it("hierarquia, nomes, TRS e extras idênticos", async () => {
    const { reference, ours } = await loadBoth(file)
    expect(ours.name).toBe(reference.name)
    const refNodes = flatten(reference)
    const ourNodes = flatten(ours)
    expect(ourNodes.length).toBe(refNodes.length)
    refNodes.forEach((ref, i) => {
      const our = ourNodes[i]
      expect(our.name).toBe(ref.name)
      expect(our.children.length).toBe(ref.children.length)
      expect(our.position.toArray()).toEqual(ref.position.toArray())
      expect(our.quaternion.toArray()).toEqual(ref.quaternion.toArray())
      expect(our.scale.toArray()).toEqual(ref.scale.toArray())
      expect(our.userData).toEqual(ref.userData)
      expect(our instanceof Mesh).toBe(ref instanceof Mesh)
    })
  })

  it("geometrias e materiais idênticos, bounds mundiais iguais", async () => {
    const { reference, ours } = await loadBoth(file)
    const refMeshes = flatten(reference).filter((o): o is Mesh => o instanceof Mesh)
    const ourMeshes = flatten(ours).filter((o): o is Mesh => o instanceof Mesh)
    expect(ourMeshes.length).toBe(refMeshes.length)
    refMeshes.forEach((ref, i) => {
      const our = ourMeshes[i]
      expect(Object.keys(our.geometry.attributes).sort())
        .toEqual(Object.keys(ref.geometry.attributes).sort())
      for (const name of Object.keys(ref.geometry.attributes)) {
        const refAttr = ref.geometry.attributes[name]
        const ourAttr = our.geometry.attributes[name]
        expect(ourAttr.count).toBe(refAttr.count)
        expect(ourAttr.itemSize).toBe(refAttr.itemSize)
        expect(ourAttr.normalized).toBe(refAttr.normalized)
        expect(ourAttr.array.constructor).toBe(refAttr.array.constructor)
        // Amostra determinística dos valores desnormalizados.
        for (const vertex of [0, Math.floor(refAttr.count / 2), refAttr.count - 1]) {
          expect(ourAttr.getX(vertex)).toBeCloseTo(refAttr.getX(vertex), 6)
          expect(ourAttr.getY(vertex)).toBeCloseTo(refAttr.getY(vertex), 6)
          expect(ourAttr.getZ(vertex)).toBeCloseTo(refAttr.getZ(vertex), 6)
        }
      }
      expect(our.geometry.index?.count ?? 0).toBe(ref.geometry.index?.count ?? 0)
      if (ref.geometry.index && our.geometry.index) {
        expect(Array.from(our.geometry.index.array.slice(0, 12)))
          .toEqual(Array.from(ref.geometry.index.array.slice(0, 12)))
      }
      const refMat = ref.material as MeshStandardMaterial
      const ourMat = our.material as MeshStandardMaterial
      expect(ourMat.name).toBe(refMat.name)
      expect(ourMat.color.toArray()).toEqual(refMat.color.toArray())
      expect(ourMat.roughness).toBe(refMat.roughness)
      expect(ourMat.metalness).toBe(refMat.metalness)
      expect(ourMat.side).toBe(refMat.side)
      expect(ourMat.opacity).toBe(refMat.opacity)
      expect(ourMat.transparent).toBe(refMat.transparent)
    })
    const refBox = new Box3().setFromObject(reference)
    const ourBox = new Box3().setFromObject(ours)
    const size = (box: Box3) => box.getSize(new Vector3()).toArray()
    size(ourBox).forEach((value, axis) => {
      expect(value).toBeCloseTo(size(refBox)[axis], 4)
    })
    ourBox.min.toArray().forEach((value, axis) => {
      expect(value).toBeCloseTo(refBox.min.toArray()[axis], 4)
    })
  })
})

/** GLB sintético mínimo: 3 triângulos, um material compartilhado. */
function syntheticGLB(extra: Record<string, unknown> = {}): ArrayBuffer {
  const floats = new Float32Array([
    0, 0, 0, 1, 0, 0, 0, 1, 0, // POSITION
    0, 0, 1, 0, 0, 1, 0, 0, 1, // NORMAL
    1, 0, 0, 0, 1, 0, 0, 0, 1, // COLOR_0
  ])
  const view = (index: number) => ({
    buffer: 0, byteOffset: index * 36, byteLength: 36,
  })
  const accessor = (bufferView: number) => ({
    bufferView, componentType: 5126, count: 3, type: "VEC3",
  })
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0, 1, 2] }],
    nodes: [{ mesh: 0 }, { mesh: 1 }, { mesh: 2 }],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0 }] },
      { primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }] },
      { primitives: [{ attributes: { POSITION: 0 }, material: 0 }] },
    ],
    materials: [{ name: "compartilhado" }],
    accessors: [
      { ...accessor(0), min: [0, 0, 0], max: [1, 1, 0] },
      accessor(1),
      accessor(2),
    ],
    bufferViews: [view(0), view(1), view(2)],
    buffers: [{ byteLength: floats.byteLength }],
    ...extra,
  }
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json))
  const jsonPadded = Math.ceil(jsonBytes.length / 4) * 4
  const binPadded = Math.ceil(floats.byteLength / 4) * 4
  const data = new ArrayBuffer(12 + 8 + jsonPadded + 8 + binPadded)
  const header = new DataView(data)
  header.setUint32(0, 0x46546c67, true)
  header.setUint32(4, 2, true)
  header.setUint32(8, data.byteLength, true)
  header.setUint32(12, jsonPadded, true)
  header.setUint32(16, 0x4e4f534a, true)
  new Uint8Array(data, 20, jsonPadded).fill(0x20)
  new Uint8Array(data, 20, jsonBytes.length).set(jsonBytes)
  header.setUint32(20 + jsonPadded, binPadded, true)
  header.setUint32(24 + jsonPadded, 0x004e4942, true)
  new Uint8Array(data, 28 + jsonPadded, floats.byteLength)
    .set(new Uint8Array(floats.buffer))
  return data
}

describe("glb-loader — cor de vértice e normais ausentes", () => {
  // COLOR_0 sem vertexColors: a cor do atributo é ignorada em
  // silêncio. Sem NORMAL e sem flatShading: o shader lê o atributo
  // não ligado (0,0,0) e a peça sai preta. O GLTFLoader clona o
  // material nesses dois casos; o compartilhado não pode ser mutado,
  // senão a mesh vizinha sem cor herdaria USE_COLOR sem atributo
  // (preta, como nas caixas instanciadas).
  it("clona o material como o GLTFLoader, sem mutar o compartilhado", async () => {
    const data = syntheticGLB()
    const reference = await new GLTFLoader().parseAsync(data.slice(0), "")
    const ours = await parseArcaGLB(data.slice(0))
    const flags = (root: Object3D) => flatten(root)
      .filter((o): o is Mesh => o instanceof Mesh)
      .map((mesh) => {
        const material = mesh.material as MeshStandardMaterial
        return [material.vertexColors, material.flatShading]
      })
    expect(flags(ours.scene)).toEqual(flags(reference.scene))
    expect(flags(ours.scene)).toEqual([
      [true, false],
      [false, false],
      [false, true],
    ])
    const materials = flatten(ours.scene)
      .filter((o): o is Mesh => o instanceof Mesh)
      .map((mesh) => mesh.material)
    expect(materials[0]).not.toBe(materials[1])
    expect(materials[2]).not.toBe(materials[1])
  })
})

describe("glb-loader — contrato da cena", () => {
  it("exterior traz a dobradiça da porta pelo nome", async () => {
    const { ours } = await loadBoth(FILES[0])
    expect(ours.getObjectByName("PORTA_ARCA_DOBRADICA_ANIMADA")).toBeTruthy()
  })

  it("rejeita arquivo sem magic glTF", async () => {
    await expect(parseArcaGLB(new ArrayBuffer(16))).rejects.toThrow(/magic/)
  })

  // Extensão fora do contrato (Agente 1): o loader é fail-closed p/
  // textura/skin/animação, mas ignorava extensionsRequired — um GLB
  // com EXT_mesh_gpu_instancing carregava uma cópia só no lugar das
  // instâncias, e KHR_node_visibility desenhava/colidia o nó que o
  // asset mandava esconder, sem erro nenhum. Só meshopt/quantização
  // (os três GLBs de runtime) são do contrato.
  it("rejeita extensão requerida fora do contrato, nomeando-a", async () => {
    const data = syntheticGLB({
      extensionsUsed: ["EXT_mesh_gpu_instancing"],
      extensionsRequired: ["EXT_mesh_gpu_instancing"],
    })
    await expect(parseArcaGLB(data)).rejects.toThrow(/EXT_mesh_gpu_instancing/)
  })

  it("rejeita extensão em nó mesmo sem listá-la em extensionsUsed", async () => {
    const data = syntheticGLB({
      nodes: [
        { mesh: 0, extensions: { KHR_node_visibility: { visible: false } } },
        { mesh: 1 },
        { mesh: 2 },
      ],
    })
    await expect(parseArcaGLB(data)).rejects.toThrow(/KHR_node_visibility/)
  })

  it("aceita as extensões do contrato (meshopt + quantização)", async () => {
    const data = syntheticGLB({
      extensionsUsed: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
      extensionsRequired: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
    })
    const { scene } = await parseArcaGLB(data)
    expect(flatten(scene).filter((o) => o instanceof Mesh)).toHaveLength(3)
  })
})
