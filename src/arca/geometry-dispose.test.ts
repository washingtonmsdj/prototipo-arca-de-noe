import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

/**
 * Dispose de geometria própria (Agente 1): geometria criada em
 * useMemo e passada via prop `geometry=` NÃO é descartada pelo
 * R3F ao desmontar — o disposeOnIdle dele só chama dispose() do
 * objeto do elemento, e Mesh não tem dispose (só o filho JSX
 * <boxGeometry> e o InstancedMesh têm). Sem cleanup manual, cada
 * remontagem da cena (título↔jogo, troca de slot/modo) vazava os
 * buffers GPU dessas geometrias. A régua é a das estrelas/pouso/
 * camadas (useDisposable): quem cria, descarta ao desmontar/trocar.
 * Auditoria de `geometry={` em src/arca: só o arco da aliança e o
 * avatar do Noé estavam sem cleanup.
 */
const read = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8")

describe("dispose de geometria própria passada via prop", () => {
  it("arco da aliança descarta o anel ao desmontar", () => {
    const source = read("./environment-scene.tsx")
    const rainbow = source.slice(
      source.indexOf("function RainbowArc"),
      source.indexOf("export function ArcaBirdFlight"),
    )
    expect(rainbow).toContain("useDisposable")
    expect(rainbow).toContain("buildRainbowRingGeometry")
  })

  it("avatar do Noé descarta figurino e rosto/mãos ao desmontar", () => {
    const source = read("./player-noe-avatar.tsx")
    expect(source).toContain("wardrobeGeometries")
    expect(source).toContain("faceGeometries")
    // Cleanup único cobrindo os dois grupos de geometria própria.
    expect(source).toMatch(
      /Object\.values\(wardrobeGeometries\)[\s\S]*?\.dispose\(\)/,
    )
    expect(source).toMatch(
      /Object\.values\(faceGeometries\)[\s\S]*?\.dispose\(\)/,
    )
  })
})
