import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { doorLeafRotationY } from "./construction-play"

/**
 * Folha da porta (Agente 1): a dobradiça do GLB nasce fechada
 * (rotation.y = 0) e só o useFrame despausado a levava ao alvo.
 * Save carregado com a porta aberta — ou cena montada já no
 * epílogo — desenhava a folha fechada atrás do título/pausa, com
 * a colisão dos proxies filhos do pivô também fechada, enquanto
 * estado/HUD diziam aberta; ao despausar, ela balançava sozinha.
 * A pose inicial tem de nascer no alvo do estado; a animação é
 * só para a troca de estado depois da montagem.
 */
describe("pose inicial da folha da porta", () => {
  it("alvo da dobradiça: fechada em 0, aberta a -90°", () => {
    expect(doorLeafRotationY(false)).toBe(0)
    expect(doorLeafRotationY(true)).toBe(-Math.PI / 2)
  })

  it("montagem do modelo já nasce na pose do estado", () => {
    const source = readFileSync(
      new URL("./ArcaScene.tsx", import.meta.url),
      "utf8",
    )
    const model = source.slice(
      source.indexOf("function ArcaModel"),
      source.indexOf("function InteriorModel"),
    )
    expect(model).toContain(
      "doorPivot.rotation.y = doorLeafRotationY(doorOpen)",
    )
    // A animação segue mirando o mesmo alvo, sem número solto.
    expect(model).toContain("const target = doorLeafRotationY(doorOpen)")
  })
})
