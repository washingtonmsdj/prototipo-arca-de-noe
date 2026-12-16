#!/usr/bin/env node
// QA budget gate (Frente 8) — zero dependencies, Node >= 18.
//
// Declared budget = ratchet over the measured state at HEAD 59aba10
// (2026-12-15), with small headroom. It only ever tightens: when a front
// lands an optimization, lower the ceiling in the same change so the win
// cannot regress silently. Steam targets are reported as warnings until
// the asset work (merge/instancing/texture bake) makes them reachable.
//
// Measured baseline at 59aba10 (runtime GLBs loaded by /arca):
//   total 60.70 MiB · 1623 primitives · 1,152,592 tris
// After the asset front's optimization (same wave, 2026-12-15):
//   exterior 5.06 MiB · 482 primitives · interior 0.36 MiB · 63
//   terrain  0.26 MiB ·  89 primitives · total 5.69 MiB · 634 · 1,064,842 tris
//   largest JS chunk (enclosureLayout) 1,011,914 B · total JS ~1.55 MB
// Ceilings below ratchet to the optimized state, not the baseline.
//
// Usage: node scripts/qa-budget.mjs [--json]   (run after `npm run build`)
import { createHash } from "node:crypto"
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs"
import { join, dirname, sep } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const MiB = 1024 * 1024

const BUDGET = {
  // Hard ceilings (fail). Ratchet: lower, never raise without justification.
  runtimeGlbTotalBytes: 8 * MiB,
  singleGlbBytes: 6 * MiB,
  // Primitivas GLB NÃO são draw calls: a cena junta as malhas
  // (exterior/interior/terreno) e instancia os 162 grupos, então a
  // contagem de primitivas é teto-ratchet de asset, nunca estimativa
  // de draw calls nem comparação com a meta Steam de 600 — draw
  // calls reais só se medem na cena/hardware.
  glbPrimitives: 700,
  triangles: 1_150_000,
  largestChunkBytes: 1_050_000,
  // Decisão da coordenação (2026-12-15, justificativa da frente 1): o teto
  // de JS mede o embarcado, sem o laboratório — o chunk App-*.js é removido
  // pelo prepare-dist do desktop e nunca é carregado em /arca.
  shippedJsBytes: 1_850_000,
  // Steam targets (warn only, until asset optimization lands).
  targetRuntimeGlbTotalBytes: 24 * MiB,
  targetLargestChunkBytes: 600_000,
}

// CLI estrita: flag digitada errada não pode virar orçamento humano
// verde por acidente; --json é a única opção aceita.
export function parseBudgetArgs(argv) {
  if (argv.length === 0) return { json: false }
  if (argv.length === 1 && argv[0] === "--json") return { json: true }
  if (argv.filter((arg) => arg === "--json").length > 1)
    throw new Error("argumento repetido: --json")
  throw new Error(`argumento desconhecido: ${argv.find((arg) => arg !== "--json") ?? argv[0]}`)
}

// Dist incompleto não é orçamento zero: sem index ou sem chunk JS
// embarcado (assets vazio, só laboratório App-*.js ou chunk de 0 B),
// os tetos de JS não podem ser simplesmente pulados.
export function assessDistJs({ hasIndex, shippedChunks }) {
  const failures = []
  if (!hasIndex)
    failures.push("dist/index.html ausente — rode `npm run build` antes do orçamento")
  if (shippedChunks.length === 0)
    failures.push("nenhum chunk JS embarcado no dist — build incompleta ou só laboratório")
  else if (shippedChunks.reduce((sum, chunk) => sum + chunk.bytes, 0) <= 0)
    failures.push("JS embarcado vazio no dist — build incompleta")
  // Total positivo não esconde arquivo zerado: chunk vazio é build
  // incompleta mesmo ao lado de chunks válidos.
  for (const chunk of shippedChunks)
    if (chunk.bytes <= 0)
      failures.push(`chunk JS embarcado vazio no dist: ${chunk.name}`)
  return failures
}

// Referências locais do index (script/link): externas, data/blob e
// âncoras não são arquivo do dist. Query/hash não mudam o arquivo.
export function indexAssetReferences(indexHtml) {
  const references = []
  for (const match of String(indexHtml ?? "").matchAll(
    /\b(?:src|href)\s*=\s*(["'])(.*?)\1/gi,
  )) {
    const raw = match[2].trim()
    if (!raw || raw.startsWith("#") || raw.startsWith("//") ||
        /^(?:[a-z][a-z0-9+.-]*:)/i.test(raw)) continue
    let reference = raw.split(/[?#]/, 1)[0]
    try { reference = decodeURIComponent(reference) } catch { /* mantém cru */ }
    reference = reference.replace(/^\.\//, "").replace(/^\//, "")
    if (reference && !references.includes(reference)) references.push(reference)
  }
  return references
}

// Integridade mínima do dist medido: o budget antigo media os GLBs
// em public/ e só listava JS no nível superior de dist/assets —
// cópia de GLB ausente/velha no dist, referência quebrada do index,
// chunk vazio ou JS aninhado podiam fechar ORÇAMENTO OK sobre uma
// build que não é a que o smoke/hardware vai abrir.
export function assessDistIntegrity({ indexHtml, distFiles, runtimeAssets }) {
  const failures = []
  const fileOf = (path) =>
    distFiles instanceof Map ? distFiles.get(path) : distFiles?.[path]
  const references = indexAssetReferences(indexHtml)
  if (references.length === 0)
    failures.push("dist/index.html sem referência local de asset — build incompleta")
  for (const reference of references) {
    const file = fileOf(reference)
    if (!file || file.bytes <= 0)
      failures.push(
        `referência do dist/index.html ausente ou vazia no dist: ${reference}`)
  }
  for (const asset of runtimeAssets) {
    const path = asset.url.replace(/^\//, "")
    const file = fileOf(path)
    if (!file || file.bytes <= 0) {
      failures.push(`GLB de runtime ausente ou vazio no dist: ${path}`)
    } else if (file.bytes !== asset.bytes ||
        (asset.sha256 && file.sha256 !== asset.sha256)) {
      failures.push(
        `GLB de runtime diverge no dist (cópia velha/corrompida): ${path}`)
    }
  }
  return failures
}

// JS embarcado = todo .js/.mjs do dist, menos só o laboratório
// que o prepare-dist exclui do pacote (assets/App-*.js) — mesma
// definição do pacote desktop e do snapshot (build-budget.cjs).
// Só assets/*.js deixava JS na raiz ou .mjs aninhado fora do teto
// com ORÇAMENTO OK, e App-*.js fora de assets/ era excluído aqui
// mas entrava no pacote (Agente 4, 2026-12-16).
export function distJsChunks(distFiles) {
  const chunks = [...distFiles.entries()]
    .filter(([path]) => /\.(?:js|mjs)$/.test(path))
    .map(([path, file]) => ({
      name: path.replace(/^assets\//, ""), path, bytes: file.bytes,
    }))
    .sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path))
  const labChunks = chunks.filter((c) => /^assets\/App-[^/]+\.js$/.test(c.path))
  const shippedChunks = chunks.filter((c) => !labChunks.includes(c))
  return { chunks, shippedChunks, labChunks }
}

export function steamTargetWarnings({ glbBytes, largestChunkBytes }) {
  const warnings = []
  if (glbBytes > BUDGET.targetRuntimeGlbTotalBytes)
    warnings.push(`GLBs ${mib(glbBytes)} acima da meta Steam ${mib(BUDGET.targetRuntimeGlbTotalBytes)}`)
  if (largestChunkBytes && largestChunkBytes > BUDGET.targetLargestChunkBytes)
    warnings.push(`maior chunk embarcado ${largestChunkBytes} B acima da meta ${BUDGET.targetLargestChunkBytes} B`)
  return warnings
}

// GLBs de runtime declarados em src/arca/assets.ts. A regex antiga
// só via aspas duplas: trocar um GLB p/ aspas simples/template o
// tirava em silêncio do orçamento e da conferência de hash do dist
// (provado 2026-12-16: 3 GLBs, captura achava 2) — ORÇAMENTO OK
// sobre asset que a cena carrega e ninguém mediu. Agora qualquer
// string com .glb precisa ser o contrato /assets/...glb; formato
// fora disso (relativo, query, interpolação) é erro nomeado, nunca
// asset pulado.
export function parseRuntimeAssetUrls(src) {
  const urls = []
  for (const match of String(src ?? "").matchAll(/(["'`])([^"'`]*\.glb[^"'`]*)\1/g)) {
    const value = match[2]
    if (!/^\/assets\/[^"'`\s${}]+\.glb$/.test(value))
      throw new Error(
        `GLB de runtime fora do contrato /assets/...glb em src/arca/assets.ts: ${value}`)
    if (!urls.includes(value)) urls.push(value)
  }
  if (urls.length === 0) throw new Error("nenhum GLB de runtime em src/arca/assets.ts")
  return urls
}

function runtimeAssetUrls() {
  return parseRuntimeAssetUrls(
    readFileSync(join(root, "src/arca/assets.ts"), "utf8"))
}

function parseGlb(path) {
  const buf = readFileSync(path)
  if (buf.length < 20 || buf.toString("ascii", 0, 4) !== "glTF") {
    throw new Error(`${path}: não é um GLB válido (magic)`)
  }
  const jsonLength = buf.readUInt32LE(12)
  const gltf = JSON.parse(buf.toString("utf8", 20, 20 + jsonLength))
  let primitives = 0
  let triangles = 0
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      primitives += 1
      const count =
        prim.indices !== undefined
          ? gltf.accessors[prim.indices].count
          : gltf.accessors[prim.attributes.POSITION].count
      triangles += Math.floor(count / 3)
    }
  }
  return {
    bytes: buf.length,
    sha256: createHash("sha256").update(buf).digest("hex"),
    nodes: (gltf.nodes ?? []).length,
    nodeNames: new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean)),
    meshes: (gltf.meshes ?? []).length,
    primitives,
    triangles,
    textures: (gltf.textures ?? []).length,
  }
}

const mib = (v) => `${(v / MiB).toFixed(2)} MiB`

function main(argv = process.argv.slice(2)) {
let options
try {
  options = parseBudgetArgs(argv)
} catch (err) {
  console.error(`ERRO DE USO: ${err.message}\nUso: node scripts/qa-budget.mjs [--json]`)
  process.exit(2)
}
const failures = []
const check = (label, value, ceiling, fmt = (v) => String(v)) => {
  const ok = value <= ceiling
  if (!ok) failures.push(`${label}: ${fmt(value)} > teto ${fmt(ceiling)}`)
  return ok
}

const assets = runtimeAssetUrls().map((url) => {
  const path = join(root, "public", url)
  if (!existsSync(path)) throw new Error(`asset de runtime ausente: public${url}`)
  return { url, ...parseGlb(path) }
})

// Contract the scene depends on (ArcaScene throws without the door hinge).
const exterior = assets.find((a) => a.url.includes("exterior"))
if (!exterior?.nodeNames.has("PORTA_ARCA_DOBRADICA_ANIMADA")) {
  failures.push("GLB exterior sem o nó PORTA_ARCA_DOBRADICA_ANIMADA (contrato da cena)")
}

const totals = {
  bytes: assets.reduce((s, a) => s + a.bytes, 0),
  primitives: assets.reduce((s, a) => s + a.primitives, 0),
  triangles: assets.reduce((s, a) => s + a.triangles, 0),
}
for (const a of assets) check(`GLB ${a.url}`, a.bytes, BUDGET.singleGlbBytes, mib)
check("GLBs de runtime (total)", totals.bytes, BUDGET.runtimeGlbTotalBytes, mib)
check("primitivas GLB (antes do join/instanciamento da cena)", totals.primitives, BUDGET.glbPrimitives)
check("triângulos (runtime)", totals.triangles, BUDGET.triangles)

const distDir = join(root, "dist")
const distAssets = join(distDir, "assets")
if (!existsSync(distAssets)) {
  failures.push("dist/assets ausente — rode `npm run build` antes do orçamento")
}
// Inventário recursivo do dist: JS aninhado também embarca e conta
// no teto; referências do index e cópias dos GLBs precisam existir
// e conferir com public/, não só com o orçamento declarado.
const runtimePaths = new Set(assets.map((a) => a.url.replace(/^\//, "")))
const distFiles = new Map()
const walkDist = (dir, rel = "") => {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${entry.name}` : entry.name
    const childPath = join(dir, entry.name)
    if (entry.isDirectory()) walkDist(childPath, childRel)
    else if (entry.isFile()) {
      const file = { bytes: statSync(childPath).size }
      if (runtimePaths.has(childRel))
        file.sha256 = createHash("sha256")
          .update(readFileSync(childPath)).digest("hex")
      distFiles.set(childRel.split(sep).join("/"), file)
    }
  }
}
walkDist(distDir)
const { chunks, shippedChunks } = distJsChunks(distFiles)
const totalJs = chunks.reduce((s, c) => s + c.bytes, 0)
const shippedJs = shippedChunks.reduce((s, c) => s + c.bytes, 0)
const indexPath = join(distDir, "index.html")
const indexHtml = existsSync(indexPath) ? readFileSync(indexPath, "utf8") : null
failures.push(...assessDistJs({
  hasIndex: indexHtml !== null,
  shippedChunks,
}))
if (indexHtml !== null)
  failures.push(...assessDistIntegrity({
    indexHtml,
    distFiles,
    runtimeAssets: assets,
  }))
if (shippedChunks.length > 0 && shippedJs > 0) {
  check(`maior chunk embarcado (${shippedChunks[0].name})`, shippedChunks[0].bytes, BUDGET.largestChunkBytes)
  check("JS embarcado (sem laboratório)", shippedJs, BUDGET.shippedJsBytes)
}

const warnings = steamTargetWarnings({
  primitives: totals.primitives,
  glbBytes: totals.bytes,
  largestChunkBytes: shippedChunks[0]?.bytes,
})

const report = {
  assets: assets.map(({ nodeNames, ...a }) => a),
  totals,
  chunks,
  totalJs,
  shippedJs,
  labJs: totalJs - shippedJs,
  distIntegrity: {
    files: distFiles.size,
    indexReferences: indexHtml === null ? [] : indexAssetReferences(indexHtml),
    runtimeGlbsChecked: assets.length,
  },
  failures,
  warnings,
}
if (options.json) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log("== Orçamento QA /arca ==")
  for (const a of assets)
    console.log(
      `${a.url}  ${mib(a.bytes)}  primitivas=${a.primitives}  tris=${a.triangles.toLocaleString("pt-BR")}  texturas=${a.textures}`,
    )
  console.log(
    `total runtime  ${mib(totals.bytes)}  primitivas=${totals.primitives}  tris=${totals.triangles.toLocaleString("pt-BR")}`,
  )
  for (const c of chunks) console.log(`chunk ${c.name}  ${c.bytes.toLocaleString("pt-BR")} B`)
  console.log(
    `JS embarcado ${shippedJs.toLocaleString("pt-BR")} B (teto ${BUDGET.shippedJsBytes.toLocaleString("pt-BR")} B) · laboratório fora do embarcado ${(totalJs - shippedJs).toLocaleString("pt-BR")} B · JS total ${totalJs.toLocaleString("pt-BR")} B`,
  )
  console.log(
    `integridade dist: ${distFiles.size} arquivos · ` +
    `${report.distIntegrity.indexReferences.length} referências do index · ` +
    `${assets.length} GLBs conferidos por hash`,
  )
  for (const w of warnings) console.log(`AVISO (meta Steam): ${w}`)
  for (const f of failures) console.log(`FALHA: ${f}`)
  console.log(failures.length === 0 ? "ORÇAMENTO OK" : "ORÇAMENTO ESTOURADO")
}
process.exit(failures.length === 0 ? 0 : 1)
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) main()
