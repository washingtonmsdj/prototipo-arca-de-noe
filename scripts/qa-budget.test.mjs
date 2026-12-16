// Agente 4: primitivas GLB não são draw calls — a cena junta e
// instancia as malhas (join visual + 162 malhas instanciadas), então
// o orçamento não pode avisar "draw calls acima da meta Steam" a
// partir da contagem de primitivas. Importar não roda o orçamento
// (guard isMain).
import { describe, expect, it } from "vitest"
import {
  assessDistIntegrity,
  assessDistJs,
  distJsChunks,
  indexAssetReferences,
  parseBudgetArgs,
  parseRuntimeAssetUrls,
  steamTargetWarnings,
} from "./qa-budget.mjs"

describe("qa-budget steamTargetWarnings", () => {
  it("634 primitivas GLB não geram aviso de draw calls", () => {
    const warnings = steamTargetWarnings({
      primitives: 634,
      glbBytes: 5.69 * 1024 * 1024,
      largestChunkBytes: 500_000,
    })
    expect(warnings.join("\n")).not.toMatch(/draw calls/)
  })

  it("dist sem JS embarcado nunca fecha orçamento verde", () => {
    // Regressão: dist/assets vazio ou só com o chunk do laboratório
    // pulava os checks de JS e podia imprimir ORÇAMENTO OK.
    expect(assessDistJs({ hasIndex: true, shippedChunks: [] }).join("\n"))
      .toMatch(/nenhum chunk JS embarcado/)
    expect(assessDistJs({
      hasIndex: true,
      shippedChunks: [{ name: "index-vazio.js", bytes: 0 }],
    }).join("\n")).toMatch(/JS embarcado vazio/)
    expect(assessDistJs({ hasIndex: false, shippedChunks: [{ name: "index.js", bytes: 10 }] }).join("\n"))
      .toMatch(/dist\/index\.html ausente/)
    expect(assessDistJs({ hasIndex: true, shippedChunks: [{ name: "index.js", bytes: 10 }] }))
      .toEqual([])
    // Um chunk vazio ao lado de outro válido também é build
    // incompleta: o total positivo não pode esconder o arquivo zerado.
    expect(assessDistJs({
      hasIndex: true,
      shippedChunks: [
        { name: "index.js", bytes: 10 },
        { name: "nested/vazio.js", bytes: 0 },
      ],
    }).join("\n")).toMatch(/chunk JS embarcado vazio.*nested\/vazio\.js/)
  })

  it("integridade do dist confere referências do index e cópias dos GLBs", () => {
    const indexHtml = `
      <script type="module" src="/assets/index-abc.js"></script>
      <link rel="stylesheet" href="./assets/style-abc.css?v=1">
      <link rel="icon" href="data:image/svg+xml,...">
      <script src="https://example.invalid/externo.js"></script>`
    expect(indexAssetReferences(indexHtml)).toEqual([
      "assets/index-abc.js",
      "assets/style-abc.css",
    ])

    const runtimeAssets = [{
      url: "/assets/arca/arca-exterior-runtime-v1.glb",
      bytes: 123,
      sha256: "hash-publico",
    }]
    const complete = new Map([
      ["index.html", { bytes: indexHtml.length }],
      ["assets/index-abc.js", { bytes: 10 }],
      ["assets/style-abc.css", { bytes: 5 }],
      ["assets/arca/arca-exterior-runtime-v1.glb", { bytes: 123, sha256: "hash-publico" }],
    ])
    expect(assessDistIntegrity({ indexHtml, distFiles: complete, runtimeAssets }))
      .toEqual([])

    const broken = new Map(complete)
    broken.delete("assets/style-abc.css")
    broken.set("assets/arca/arca-exterior-runtime-v1.glb", {
      bytes: 123,
      sha256: "hash-velho",
    })
    const failures = assessDistIntegrity({ indexHtml, distFiles: broken, runtimeAssets })
      .join("\n")
    expect(failures).toMatch(/referência do dist\/index\.html ausente.*assets\/style-abc\.css/)
    expect(failures).toMatch(/GLB de runtime diverge no dist.*arca-exterior-runtime-v1\.glb/)

    expect(assessDistIntegrity({
      indexHtml: "<html><body>sem assets</body></html>",
      distFiles: complete,
      runtimeAssets,
    }).join("\n")).toMatch(/index\.html sem referência local/)
  })

  it("JS embarcado é todo .js/.mjs do dist, menos só o laboratório excluído do pacote", () => {
    // Mesma definição do prepare-dist/build-budget: JS na raiz ou
    // .mjs aninhado também embarca e conta no teto — só assets/*.js
    // deixava esse JS fora do orçamento com ORÇAMENTO OK. E o
    // laboratório excluído é só assets/App-*.js (exclusão do
    // prepare-dist): App-*.js na raiz entra no pacote, então conta.
    const { chunks, shippedChunks, labChunks } = distJsChunks(new Map([
      ["index.html", { bytes: 10 }],
      ["assets/index-abc.js", { bytes: 100 }],
      ["assets/App-lab.js", { bytes: 900 }],
      ["extra.js", { bytes: 50 }],
      ["App-raiz.js", { bytes: 70 }],
      ["vendor/mod.mjs", { bytes: 30 }],
      ["assets/style.css", { bytes: 5 }],
    ]))
    expect(chunks.map((c) => c.name)).toEqual([
      "App-lab.js", "index-abc.js", "App-raiz.js", "extra.js", "vendor/mod.mjs",
    ])
    expect(labChunks.map((c) => c.name)).toEqual(["App-lab.js"])
    expect(shippedChunks.reduce((s, c) => s + c.bytes, 0)).toBe(250)
  })

  it("GLB de runtime em qualquer aspa entra no orçamento; fora do contrato reprova nomeado", () => {
    // Regressão: a regex antiga só via aspas duplas — GLB em aspas
    // simples/template sumia do orçamento e do hash do dist com
    // ORÇAMENTO OK sobre asset que a cena carrega.
    expect(parseRuntimeAssetUrls(`
      a: "/assets/arca/x.glb",
      b: '/assets/arca/y.glb',
      c: \`/assets/arca/z.glb\`,
      d: "/assets/arca/x.glb",
    `)).toEqual([
      "/assets/arca/x.glb", "/assets/arca/y.glb", "/assets/arca/z.glb",
    ])
    expect(() => parseRuntimeAssetUrls(`a: "assets/arca/x.glb"`))
      .toThrow(/fora do contrato.*assets\/arca\/x\.glb/)
    expect(() => parseRuntimeAssetUrls("a: `/assets/arca/${nome}.glb`"))
      .toThrow(/fora do contrato/)
    expect(() => parseRuntimeAssetUrls(`a: "/assets/arca/x.glb?v=2"`))
      .toThrow(/fora do contrato/)
    expect(() => parseRuntimeAssetUrls("sem glb aqui"))
      .toThrow(/nenhum GLB de runtime/)
  })

  it("CLI do orçamento é estrita", () => {
    expect(parseBudgetArgs([])).toEqual({ json: false })
    expect(parseBudgetArgs(["--json"])).toEqual({ json: true })
    expect(() => parseBudgetArgs(["--jsonn"])).toThrow(/argumento desconhecido/)
    expect(() => parseBudgetArgs(["--json", "--json"])).toThrow(/repetido/)
  })

  it("avisos reais de meta Steam seguem existindo", () => {
    const warnings = steamTargetWarnings({
      primitives: 634,
      glbBytes: 30 * 1024 * 1024,
      largestChunkBytes: 730_128,
    })
    expect(warnings.some((w) => w.includes("GLBs"))).toBe(true)
    expect(warnings.some((w) => w.includes("maior chunk"))).toBe(true)
  })
})
