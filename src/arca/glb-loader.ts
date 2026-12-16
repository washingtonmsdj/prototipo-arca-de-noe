import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  FileLoader,
  FrontSide,
  Group,
  LinearSRGBColorSpace,
  Loader,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
} from "three"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

/**
 * Loader GLB enxuto da cena (Agente 1, enxugamento de JS): os três
 * GLBs de runtime são estáticos e simples por contrato do pipeline
 * (scripts/optimize-assets.mjs) — sem animação, skin, textura, morph
 * ou primitiva múltipla; só POSITION/NORMAL quantizados, índices,
 * materiais PBR chapados e EXT_meshopt_compression. O GLTFLoader
 * genérico do three/examples custava ~35-45 KB do JS embarcado para
 * cobrir o formato inteiro; este parser cobre exatamente o contrato
 * acima, com a mesma semântica observável (nomes de nó, TRS, extras
 * em userData, material padrão, cor linear, atributo normalizado).
 *
 * Fail-closed: recurso fora do contrato (textura, skin, animação,
 * extensão além de meshopt/quantização, buffer externo, primitiva
 * múltipla, modo != TRIANGLES) lança erro
 * nomeando o recurso — nunca carrega pela metade em silêncio. Se o
 * pipeline um dia gerar algo assim, o teste de equivalência contra o
 * GLTFLoader (glb-loader.test.ts, só dev) acusa antes da build.
 */

export interface ArcaGLTF {
  scene: Group
}

type Json = Record<string, any>

const COMPONENT_TYPES: Record<number, { array: any; bytes: number }> = {
  5120: { array: Int8Array, bytes: 1 },
  5121: { array: Uint8Array, bytes: 1 },
  5122: { array: Int16Array, bytes: 2 },
  5123: { array: Uint16Array, bytes: 2 },
  5125: { array: Uint32Array, bytes: 4 },
  5126: { array: Float32Array, bytes: 4 },
}
const TYPE_SIZES: Record<string, number> = {
  SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16,
}
const ATTRIBUTE_NAMES: Record<string, string> = {
  POSITION: "position",
  NORMAL: "normal",
  TANGENT: "tangent",
  TEXCOORD_0: "uv",
  TEXCOORD_1: "uv1",
  COLOR_0: "color",
}

function unsupported(what: string): Error {
  return new Error(`GLB fora do contrato da cena: ${what} não suportado pelo loader enxuto`)
}

/**
 * Extensões fora do contrato (Agente 1): fail-closed valia p/
 * textura/skin/animação, mas `extensionsRequired` era ignorado —
 * EXT_mesh_gpu_instancing carregava uma cópia só no lugar das
 * instâncias e KHR_node_visibility desenhava/colidia o nó que o
 * asset mandava esconder, sem erro. Só as duas dos GLBs de runtime
 * entram; a varredura lê também o `extensions` de cada objeto
 * (nó/mesh/primitiva/material/bufferView…), p/ extensão não
 * listada em extensionsUsed não passar do mesmo jeito.
 */
const SUPPORTED_EXTENSIONS = new Set([
  "EXT_meshopt_compression", "KHR_mesh_quantization",
])

function rejectUnsupportedExtensions(json: Json): void {
  const check = (name: string) => {
    if (!SUPPORTED_EXTENSIONS.has(name)) throw unsupported(`extensão ${name}`)
  }
  const checkObject = (value: unknown) => {
    if (!value || typeof value !== "object") return
    const extensions = (value as Json).extensions
    if (extensions) Object.keys(extensions).forEach(check)
  }
  for (const list of [json.extensionsUsed, json.extensionsRequired]) {
    if (Array.isArray(list)) list.forEach(check)
  }
  checkObject(json)
  for (const value of Object.values(json)) {
    if (!Array.isArray(value)) continue
    for (const item of value) {
      checkObject(item)
      const primitives = (item as Json)?.primitives
      if (Array.isArray(primitives)) primitives.forEach(checkObject)
    }
  }
}

async function decodeBufferViews(json: Json, bin: Uint8Array): Promise<Uint8Array[]> {
  const views: Json[] = json.bufferViews ?? []
  return Promise.all(views.map(async (view) => {
    const ext = view.extensions?.EXT_meshopt_compression
    if (ext) {
      if (ext.buffer !== 0) throw unsupported("EXT_meshopt_compression fora do chunk BIN")
      const source = bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength)
      return MeshoptDecoder.decodeGltfBufferAsync(
        ext.count, ext.byteStride, source, ext.mode, ext.filter,
      )
    }
    if ((view.buffer ?? 0) !== 0) throw unsupported("buffer externo/sem chunk BIN")
    const start = view.byteOffset ?? 0
    return bin.subarray(start, start + view.byteLength)
  }))
}

function readAccessor(
  json: Json,
  views: Uint8Array[],
  index: number,
  cache: Map<number, BufferAttribute>,
): BufferAttribute {
  const cached = cache.get(index)
  if (cached) return cached
  const accessor = json.accessors[index]
  if (accessor.sparse) throw unsupported("accessor sparse")
  const component = COMPONENT_TYPES[accessor.componentType]
  const itemSize = TYPE_SIZES[accessor.type]
  if (!component || !itemSize) {
    throw unsupported(`accessor componentType=${accessor.componentType} type=${accessor.type}`)
  }
  const viewDef = json.bufferViews[accessor.bufferView]
  const bytes = views[accessor.bufferView]
  const elementBytes = component.bytes * itemSize
  const stride = viewDef.byteStride ?? elementBytes
  const offset = accessor.byteOffset ?? 0
  let array: InstanceType<typeof component.array>
  if (stride === elementBytes) {
    // Cópia alinhada da fatia exata do accessor.
    const slice = bytes.slice(offset, offset + elementBytes * accessor.count)
    array = new component.array(slice.buffer, 0, itemSize * accessor.count)
  } else {
    // Interleaved: desintercala preservando tipo e normalização.
    if (stride % component.bytes !== 0) throw unsupported("byteStride não alinhado ao componente")
    const strideElements = stride / component.bytes
    const source = new component.array(
      bytes.slice().buffer, 0, Math.floor(bytes.byteLength / component.bytes),
    )
    const startElement = offset / component.bytes
    array = new component.array(itemSize * accessor.count)
    for (let i = 0; i < accessor.count; i++) {
      for (let j = 0; j < itemSize; j++) {
        array[i * itemSize + j] = source[startElement + i * strideElements + j]
      }
    }
  }
  const attribute = new BufferAttribute(array, itemSize, accessor.normalized === true)
  cache.set(index, attribute)
  return attribute
}

function buildMaterial(def: Json): MeshStandardMaterial {
  const pbr = def.pbrMetallicRoughness ?? {}
  if (
    pbr.baseColorTexture || pbr.metallicRoughnessTexture
    || def.normalTexture || def.occlusionTexture || def.emissiveTexture
  ) throw unsupported("textura em material")
  if (def.extensions && Object.keys(def.extensions).length > 0) {
    throw unsupported(`extensão de material ${Object.keys(def.extensions).join(",")}`)
  }
  const color = new Color(1, 1, 1)
  let opacity = 1
  if (Array.isArray(pbr.baseColorFactor)) {
    color.setRGB(
      pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2],
      LinearSRGBColorSpace,
    )
    opacity = pbr.baseColorFactor[3]
  }
  const alphaMode = def.alphaMode ?? "OPAQUE"
  const material = new MeshStandardMaterial({
    color,
    opacity,
    metalness: pbr.metallicFactor ?? 1,
    roughness: pbr.roughnessFactor ?? 1,
    side: def.doubleSided ? DoubleSide : FrontSide,
    transparent: alphaMode === "BLEND",
    depthWrite: alphaMode !== "BLEND",
    alphaTest: alphaMode === "MASK" ? (def.alphaCutoff ?? 0.5) : 0,
  })
  if (Array.isArray(def.emissiveFactor)) {
    material.emissive.setRGB(
      def.emissiveFactor[0], def.emissiveFactor[1], def.emissiveFactor[2],
      LinearSRGBColorSpace,
    )
  }
  if (def.name) material.name = def.name
  if (def.extras) Object.assign(material.userData, def.extras)
  return material
}

let defaultMaterial: MeshStandardMaterial | null = null
function getDefaultMaterial(): MeshStandardMaterial {
  // Mesmo padrão do GLTFLoader para primitiva sem material: cor
  // branca, emissive preto, roughness 1, opaco, depthTest e
  // FrontSide já são o padrão do MeshStandardMaterial — só o
  // metalness 1 difere do construtor.
  defaultMaterial ??= new MeshStandardMaterial({ metalness: 1 })
  return defaultMaterial
}

export async function parseArcaGLB(data: ArrayBuffer): Promise<ArcaGLTF> {
  const view = new DataView(data)
  if (view.getUint32(0, true) !== 0x46546c67) throw unsupported("arquivo sem magic glTF")
  if (view.getUint32(4, true) !== 2) throw unsupported("versão glTF diferente de 2")
  let json: Json | null = null
  let bin = new Uint8Array(0)
  let offset = 12
  while (offset < data.byteLength) {
    const length = view.getUint32(offset, true)
    const type = view.getUint32(offset + 4, true)
    const chunk = new Uint8Array(data, offset + 8, length)
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk))
    else if (type === 0x004e4942) bin = chunk
    offset += 8 + length
  }
  if (!json) throw unsupported("GLB sem chunk JSON")
  rejectUnsupportedExtensions(json)
  if (json.animations?.length) throw unsupported("animação")
  if (json.skins?.length) throw unsupported("skin")
  if (json.textures?.length || json.images?.length) throw unsupported("textura/imagem")
  if ((json.buffers ?? []).some((b: Json, i: number) => i === 0 && b.uri)) {
    throw unsupported("buffer externo")
  }

  await MeshoptDecoder.ready
  const views = await decodeBufferViews(json, bin)
  const accessorCache = new Map<number, BufferAttribute>()
  const materials = (json.materials ?? []).map(buildMaterial)

  // COLOR_0 pede vertexColors e NORMAL ausente pede flatShading
  // (sem ele o shader lê o atributo não ligado (0,0,0) e a peça sai
  // preta) — mesma semântica do GLTFLoader, que clona o material
  // nesses casos. Mutar o compartilhado faria a mesh vizinha sem
  // cor herdar USE_COLOR sem atributo (preta também); o clone é
  // cacheado por material+flags p/ o join continuar agrupando.
  const materialVariants = new Map<string, MeshStandardMaterial>()
  const materialFor = (
    base: MeshStandardMaterial,
    geometry: BufferGeometry,
  ): MeshStandardMaterial => {
    const vertexColors = geometry.attributes.color !== undefined
    const flatShading = geometry.attributes.normal === undefined
    if (!vertexColors && !flatShading) return base
    const key = `${base.uuid}|${vertexColors ? "vc" : "-"}|${flatShading ? "flat" : "-"}`
    let variant = materialVariants.get(key)
    if (!variant) {
      variant = base.clone()
      variant.vertexColors = vertexColors
      variant.flatShading = flatShading
      materialVariants.set(key, variant)
    }
    return variant
  }

  const geometries = new Map<number, { geometry: BufferGeometry; material: MeshStandardMaterial }>()
  const geometryFor = (meshIndex: number) => {
    let entry = geometries.get(meshIndex)
    if (entry) return entry
    const meshDef = json.meshes[meshIndex]
    if (meshDef.primitives.length !== 1) throw unsupported("mesh com primitiva múltipla")
    const primitive = meshDef.primitives[0]
    if ((primitive.mode ?? 4) !== 4) throw unsupported(`primitiva mode=${primitive.mode}`)
    if (primitive.targets) throw unsupported("morph target")
    const geometry = new BufferGeometry()
    for (const [name, accessorIndex] of Object.entries(primitive.attributes)) {
      const threeName = ATTRIBUTE_NAMES[name]
      if (!threeName) throw unsupported(`atributo ${name}`)
      geometry.setAttribute(
        threeName,
        readAccessor(json, views, accessorIndex as number, accessorCache),
      )
    }
    if (primitive.indices !== undefined) {
      geometry.setIndex(readAccessor(json, views, primitive.indices, accessorCache))
    }
    if (meshDef.name) geometry.name = meshDef.name
    entry = {
      geometry,
      material: materialFor(
        primitive.material !== undefined
          ? materials[primitive.material]
          : getDefaultMaterial(),
        geometry,
      ),
    }
    geometries.set(meshIndex, entry)
    return entry
  }

  // Nomes como o GLTFLoader: sanitizados (espaço vira _, [ ] . : /
  // somem), únicos com sufixo _N e original em userData.name. A
  // colisão classifica pelo nome já sanitizado — replicar é contrato.
  const usedNames = new Map<string, number>()
  const uniqueName = (original: string): string => {
    const sanitized = original.replace(/\s/g, "_").replace(/[\[\].:/]/g, "")
    const used = usedNames.get(sanitized)
    if (used === undefined) {
      usedNames.set(sanitized, 0)
      return sanitized
    }
    usedNames.set(sanitized, used + 1)
    return `${sanitized}_${used + 1}`
  }

  const sceneDef = json.scenes?.[json.scene ?? 0]
  if (!sceneDef) throw unsupported("GLB sem cena")
  const scene = new Group()
  if (sceneDef.name) scene.name = uniqueName(sceneDef.name)
  if (sceneDef.extras) Object.assign(scene.userData, sceneDef.extras)

  const built = new Map<number, Object3D>()
  const buildNode = (nodeIndex: number): Object3D => {
    const existing = built.get(nodeIndex)
    if (existing) return existing
    const def: Json = json.nodes[nodeIndex]
    if (def.skin !== undefined || def.camera !== undefined) {
      throw unsupported("nó com skin/câmera")
    }
    // Nome do nó reservado antes do nome da mesh, como no GLTFLoader.
    const nodeName = def.name ? uniqueName(def.name) : ""
    let object: Object3D
    if (def.mesh !== undefined) {
      const { geometry, material } = geometryFor(def.mesh)
      object = new Mesh(geometry, material)
      const meshDef = json.meshes[def.mesh]
      object.name = uniqueName(meshDef.name || `mesh_${def.mesh}`)
      if (meshDef.extras) Object.assign(object.userData, meshDef.extras)
    } else {
      object = new Object3D()
    }
    built.set(nodeIndex, object)
    if (def.name) {
      object.userData.name = def.name
      object.name = nodeName
    }
    if (def.extras) Object.assign(object.userData, def.extras)
    if (def.matrix) {
      object.applyMatrix4(new Matrix4().fromArray(def.matrix))
    } else {
      if (def.translation) object.position.fromArray(def.translation)
      if (def.rotation) object.quaternion.fromArray(def.rotation)
      if (def.scale) object.scale.fromArray(def.scale)
    }
    for (const child of def.children ?? []) object.add(buildNode(child))
    return object
  }
  for (const root of sceneDef.nodes ?? []) scene.add(buildNode(root))
  return { scene }
}

/**
 * Loader no formato que o useLoader do R3F espera (mesmo contrato do
 * GLTFLoader: cache por classe+URL, progresso pelo LoadingManager).
 */
export class ArcaGLBLoader extends Loader<ArcaGLTF> {
  load(
    url: string,
    onLoad?: (data: ArcaGLTF) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ): void {
    const loader = new FileLoader(this.manager)
    loader.setPath(this.path)
    loader.setResponseType("arraybuffer")
    loader.setRequestHeader(this.requestHeader)
    loader.setWithCredentials(this.withCredentials)
    loader.load(
      url,
      (data) => {
        parseArcaGLB(data as ArrayBuffer).then(
          (gltf) => onLoad?.(gltf),
          (error) => onError?.(error),
        )
      },
      onProgress,
      onError,
    )
  }
}
