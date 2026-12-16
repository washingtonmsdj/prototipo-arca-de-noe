// Pipeline reproduzível de otimização dos GLBs de runtime da arca.
//
// Uso:
//   npm run assets:optimize          # gera os GLBs otimizados em public/assets/arca/
//   npm run assets:optimize -- --check   # só mede e valida os GLBs atuais, sem gravar
//
// O que faz (rodada 1 — seguro por construção):
//   dedup + prune + Meshopt (EXT_meshopt_compression, quantização).
//   NÃO faz join/flatten/instancing NO GLB: a colisão
//   (src/arca/SceneCollision.ts) faz raycast direto nas meshes e classifica
//   pelo NOME do nó (Piso/Pavimento/Rampa/Patamar/Soleira/Terrain_), a porta
//   depende do nó PORTA_ARCA_DOBRADICA_ANIMADA e os recintos legados do
//   interior são ocultados por regex de nome em ArcaScene.tsx. Fundir no
//   arquivo quebraria os três contratos. O join de draw calls é em
//   RUNTIME (buildMergedVisual em src/arca/collision-proxy.ts, rodadas
//   2–3): toda mesh estática vira proxy invisível de colisão e o visual é
//   fundido por material × setor — exterior só exclui a porta (andáveis
//   incluídos), interior descarta os 381 recintos legados ocultos do
//   clone e funde os 3 visíveis, terreno funde por grade de 105 m. Este
//   script valida os contratos e estima os draw calls antes/depois.
//
// Fontes pristine: exterior e terreno vivem em concepts/arca/ (idênticos aos
// de public/ antes desta otimização). O interior só existe em public/; se ele
// já estiver comprimido, o script pula (recomprimir quantizaria de novo).
// Use --force para recomprimir mesmo assim.
import { NodeIO } from "@gltf-transform/core"
import { ALL_EXTENSIONS } from "@gltf-transform/extensions"
import { dedup, meshopt, prune } from "@gltf-transform/functions"
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer"
import { statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { parseQaFlagArgs, qaConfigOrExit } from "./qa-env.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
// CLI estrita (Agente 4, 2026-12-16): includes("--check") fazia
// --chek regenerar os GLBs em public/ com exit 0. Desconhecido/
// repetido é erro de uso exit 2 antes de ler/gravar; --check com
// --force é contraditório (conferir não recomprime).
const flags = qaConfigOrExit(() => {
  const parsed = parseQaFlagArgs(
    process.argv.slice(2), ["--check", "--force"], "optimize-assets")
  if (parsed.has("--check") && parsed.has("--force"))
    throw new Error("optimize-assets: --check e --force juntos não fazem sentido")
  return parsed
})
const checkOnly = flags.has("--check")
const force = flags.has("--force")

const ASSETS = [
  {
    id: "arca-exterior-runtime-v1",
    source: "concepts/arca/arca-exterior-runtime-v1.glb",
    output: "public/assets/arca/arca-exterior-runtime-v1.glb",
    expectDoor: true,
  },
  {
    id: "arca-interior-runtime-v1",
    // Sem fonte pristine fora de public/: otimiza no lugar, uma única vez.
    source: "public/assets/arca/arca-interior-runtime-v1.glb",
    output: "public/assets/arca/arca-interior-runtime-v1.glb",
    inPlace: true,
  },
  {
    id: "terreno-canteiro-v2",
    source: "concepts/arca/terreno-canteiro-v2.glb",
    output: "public/assets/arca/terreno-canteiro-v2.glb",
  },
]

const WALKABLE_NAME = /Terrain_|Tabua_Rampa_Elevada|Rampa_Animal_4m_Largura|Piso|Pavimento|Patamar|Soleira/i
const LEGACY_ENCLOSURE = /^(?:INF|MED|SUP)-(?:BB|BE)-\d{2}__/
const DOOR_NODE = "PORTA_ARCA_DOBRADICA_ANIMADA"

function measure(doc, path, id) {
  const rootNode = doc.getRoot()
  const nodes = rootNode.listNodes()
  // Conta pelos NÓS (draw calls reais), não por listMeshes(): o dedup
  // compartilha a mesma mesh entre nós idênticos sem mudar a cena.
  let primitives = 0
  let triangles = 0
  for (const node of nodes) {
    const mesh = node.getMesh()
    if (!mesh) continue
    for (const prim of mesh.listPrimitives()) {
      primitives++
      const position = prim.getAttribute("POSITION")
      triangles += (prim.getIndices()?.getCount() ?? position.getCount()) / 3
    }
  }
  const names = nodes.map((node) => node.getName())
  // Estimativa do join visual em runtime (collision-proxy.ts), espelhando
  // as regras de ArcaScene.tsx por asset. "Antes" = draw calls visíveis
  // sem join; "depois" = grupos fundidos (+ porta, no exterior).
  const meshNodes = nodes.filter((node) => node.getMesh())
  const signature = (node) => {
    const name = node.getMesh().listPrimitives()[0]?.getMaterial()?.getName() ?? ""
    // Exterior: material convertido em runtime colapsa em 3 assinaturas.
    if (id === "arca-exterior-runtime-v1") {
      return /Juntas/i.test(name) ? "juntas" : /Fixacao/i.test(name) ? "fixacao" : "madeira"
    }
    return name || "(sem material)"
  }
  let drawCalls = null
  if (id === "arca-exterior-runtime-v1") {
    const doorNode = nodes.find((node) => node.getName() === DOOR_NODE)
    const doorSubtree = new Set()
    if (doorNode) {
      const collect = (node) => { doorSubtree.add(node); node.listChildren().forEach(collect) }
      collect(doorNode)
    }
    let doorMeshes = 0
    let walkableMeshes = 0
    const groups = new Set()
    for (const node of meshNodes) {
      if (doorSubtree.has(node)) { doorMeshes++; continue }
      if (WALKABLE_NAME.test(node.getName())) walkableMeshes++
      const sector = Math.min(5, Math.max(0, Math.floor((node.getWorldTranslation()[0] + 67.5) / 22.5)))
      groups.add(`${signature(node)}@${sector}`)
    }
    drawCalls = {
      before: meshNodes.length,
      after: doorMeshes + groups.size,
      ceiling: 28,
      detail: `porta=${doorMeshes} + fundidos=${groups.size} (${meshNodes.length - doorMeshes} proxies, ${walkableMeshes} andáveis incluídos)`,
    }
  } else if (id === "arca-interior-runtime-v1") {
    const visible = meshNodes.filter((node) => !LEGACY_ENCLOSURE.test(node.getName()))
    const groups = new Set(visible.map((node) => signature(node)))
    drawCalls = {
      before: visible.length,
      after: groups.size,
      ceiling: 1,
      detail: `${meshNodes.length - visible.length} recintos legados ocultos removidos do clone, ${visible.length} visíveis fundidos`,
    }
  } else if (id === "terreno-canteiro-v2") {
    const groups = new Set()
    for (const node of meshNodes) {
      const [x, , z] = node.getWorldTranslation()
      groups.add(`${signature(node)}@${Math.floor((x + 210) / 105)}:${Math.floor((z + 161) / 105)}`)
    }
    drawCalls = {
      before: meshNodes.length,
      after: groups.size,
      ceiling: 16,
      detail: `grade de 105 m, ${meshNodes.filter((n) => WALKABLE_NAME.test(n.getName())).length} andáveis incluídos`,
    }
  }
  return {
    drawCalls,
    mb: statSync(path).size / 1048576,
    nodes: nodes.length,
    meshes: rootNode.listMeshes().length,
    primitives,
    triangles: Math.round(triangles),
    door: names.includes(DOOR_NODE),
    walkableNames: names.filter((name) => WALKABLE_NAME.test(name)).length,
    legacyEnclosures: names.filter((name) => LEGACY_ENCLOSURE.test(name)).length,
    meshopt: rootNode.listExtensionsUsed().some((ext) => ext.extensionName === "EXT_meshopt_compression"),
  }
}

function assertContracts(id, before, after, expectDoor) {
  const problems = []
  if (expectDoor && !after.door) problems.push(`nó ${DOOR_NODE} sumiu`)
  // "meshes" (únicas) pode cair com o dedup; o contrato é nós/primitivas/tris/nomes.
  for (const key of ["nodes", "primitives", "triangles", "walkableNames", "legacyEnclosures"]) {
    if (before[key] !== after[key]) problems.push(`${key}: ${before[key]} -> ${after[key]}`)
  }
  if (problems.length) throw new Error(`${id}: contrato quebrado, nada gravado. ${problems.join("; ")}`)
}

await MeshoptDecoder.ready
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder })

let totalBefore = 0
let totalAfter = 0
let sceneBefore = 0
let sceneAfter = 0
for (const asset of ASSETS) {
  const sourcePath = join(root, asset.source)
  const outputPath = join(root, asset.output)
  const doc = await io.read(sourcePath)
  const before = measure(doc, sourcePath, asset.id)

  if (checkOnly) {
    const current = await io.read(outputPath)
    const stats = measure(current, outputPath, asset.id)
    assertContracts(asset.id, before, stats, asset.expectDoor)
    console.log(
      `${asset.id}: ${stats.mb.toFixed(2)} MB, ${stats.meshes} meshes, ${stats.triangles.toLocaleString("pt-BR")} tris, ` +
        `meshopt=${stats.meshopt}, porta=${stats.door}, nomes-andáveis=${stats.walkableNames}, legados=${stats.legacyEnclosures}`,
    )
    if (stats.drawCalls) {
      const dc = stats.drawCalls
      if (dc.after > dc.ceiling) {
        throw new Error(`${asset.id}: draw calls depois ${dc.after} > teto ${dc.ceiling}`)
      }
      sceneBefore += dc.before
      sceneAfter += dc.after
      console.log(`  draw calls: ${dc.before} -> ~${dc.after} (${dc.detail})`)
    }
    continue
  }

  if (asset.inPlace && before.meshopt && !force) {
    console.log(`${asset.id}: já comprimido (${before.mb.toFixed(2)} MB), pulando. Use --force para recomprimir.`)
    totalBefore += before.mb
    totalAfter += before.mb
    continue
  }

  await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "high" }))
  // Valida em memória antes de tocar no arquivo de saída.
  const afterInMemory = measure(doc, sourcePath, asset.id)
  assertContracts(asset.id, before, afterInMemory, asset.expectDoor)
  await io.write(outputPath, doc)
  const after = measure(await io.read(outputPath), outputPath, asset.id)
  assertContracts(asset.id, before, after, asset.expectDoor)

  totalBefore += before.mb
  totalAfter += after.mb
  console.log(
    `${asset.id}: ${before.mb.toFixed(2)} MB -> ${after.mb.toFixed(2)} MB ` +
      `(-${(100 - (after.mb / before.mb) * 100).toFixed(1)}%), ${after.meshes} meshes, ` +
      `${after.triangles.toLocaleString("pt-BR")} tris, porta=${after.door}, ` +
      `nomes-andáveis=${after.walkableNames}, legados=${after.legacyEnclosures}`,
  )
}
if (checkOnly) {
  // GLBs + ambiente da frente 5 (7 draw calls, docs/AMBIENTE.md). O resto
  // da cena (animais instanciados, recintos planejados, avatar) é estimado
  // na integração, não neste pipeline; guardas da rampa são 1 InstancedMesh
  // desde a rodada 4 (102 meshes -> 1, provado em collision-proxy.test.ts).
  console.log(
    `CENA (GLBs + ambiente): draw calls visíveis ~${sceneBefore} -> ~${sceneAfter + 7} ` +
      `(GLBs ${sceneBefore} -> ${sceneAfter}, ambiente +7)`,
  )
} else {
  console.log(`TOTAL runtime: ${totalBefore.toFixed(2)} MB -> ${totalAfter.toFixed(2)} MB`)
}
