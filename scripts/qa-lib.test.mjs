// Agente 4: o servidor QA compartilhado (qa-lib, usado por
// smoke/flow/frame via playwright) registra o 404 de asset ausente
// e nomeia o caminho — antes só o smoke de produção registrava, e
// loader com fallback + console limpo deixava GLB/chunk faltando
// passar nesses gates. Fixture em diretório temporário: o `npm
// test` do CI roda antes do build, sem dist em disco.
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadPlaywright, playwrightCoreEntry, serveDist } from "./qa-lib.mjs"

describe("qa-lib serveDist: 404 nomeado", () => {
  let dir, server, base, missingAssetFailures
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "qa-lib-dist-"))
    writeFileSync(join(dir, "index.html"), "<html>arca</html>")
    ;({ server, base, missingAssetFailures } = await serveDist(dir))
  })
  afterAll(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })

  it("rota sem extensão cai no index sem registrar 404", async () => {
    const res = await fetch(`${base}/arca`)
    expect(res.status).toBe(200)
    expect(missingAssetFailures()).toEqual([])
  })

  it("asset ausente é 404 registrado e nomeado uma vez por caminho", async () => {
    for (let i = 0; i < 2; i++) {
      const res = await fetch(`${base}/assets/arca/arca-interior-runtime-v1.glb`)
      expect(res.status).toBe(404)
    }
    expect(missingAssetFailures()).toEqual([
      "asset ausente no dist (404): /assets/arca/arca-interior-runtime-v1.glb",
    ])
  })
})

// Agente 4 (2026-12-16): QA_PLAYWRIGHT_CORE explícito era ignorado
// em silêncio quando o playwright-core resolvia de outro lugar — a
// prova smoke/flow/frame podia sair de uma instalação diferente da
// declarada, mesma classe do QA_CHROMIUM_PATH já fechada no smoke
// de produção. Explícito válido é o que carrega; inválido é erro
// de uso (exit 2 em loadPlaywright), nunca troca silenciosa.
describe("qa-lib QA_PLAYWRIGHT_CORE explícito", () => {
  it("sem a variável, nenhum caminho explícito", () => {
    expect(playwrightCoreEntry({})).toBeNull()
  })

  it("vazio, inexistente ou sem index.mjs é erro de uso nomeado", () => {
    expect(() => playwrightCoreEntry({ QA_PLAYWRIGHT_CORE: "" })).toThrow(
      /QA_PLAYWRIGHT_CORE/,
    )
    expect(() =>
      playwrightCoreEntry({ QA_PLAYWRIGHT_CORE: "/nao/existe/playwright-core" }),
    ).toThrow(/QA_PLAYWRIGHT_CORE=.*index\.mjs/)
    const dir = mkdtempSync(join(tmpdir(), "qa-pw-vazio-"))
    try {
      expect(() => playwrightCoreEntry({ QA_PLAYWRIGHT_CORE: dir })).toThrow(
        /QA_PLAYWRIGHT_CORE=/,
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("explícito válido é o que carrega, não o instalado", async () => {
    const dir = mkdtempSync(join(tmpdir(), "qa-pw-fake-"))
    try {
      writeFileSync(
        join(dir, "index.mjs"),
        'export const chromium = { marcador: "explicito" }\n',
      )
      expect(playwrightCoreEntry({ QA_PLAYWRIGHT_CORE: dir })).toBe(
        join(dir, "index.mjs"),
      )
      const pw = await loadPlaywright({ QA_PLAYWRIGHT_CORE: dir })
      expect(pw.chromium.marcador).toBe("explicito")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
