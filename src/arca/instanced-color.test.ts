import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

/**
 * Cor de instância sem vertexColors (Agente 1): paredes dos
 * recintos, equipamentos e áreas de serviço são caixas instanciadas
 * cuja cor mora no `instanceColor` — a BoxGeometry não tem atributo
 * `color`. Com `vertexColors` no material, o three define USE_COLOR
 * e o shader multiplica por um atributo não ligado, cujo valor
 * genérico do WebGL é (0,0,0,1): a peça sai PRETA, qualquer que
 * seja a cor da instância (provado em Chromium headless com o
 * three real: caixa vermelha com vertexColors lê pixel 0,0,0; sem,
 * 250,0,0). `instanceColor` sozinho já define USE_INSTANCING_COLOR
 * e alimenta o vColor — é a mesma régua da família/vizinhos.
 * vertexColors só vale onde a geometria tem atributo `color` de
 * verdade (Noé, chão do pouso, animais).
 */
describe("cor instanciada sem vertexColors", () => {
  it("caixas instanciadas não declaram vertexColors", () => {
    for (const file of [
      "PlannedEnclosureWalls.tsx",
      "HousingFixtures.tsx",
      "ServiceZones.tsx",
    ]) {
      const source = readFileSync(new URL(file, import.meta.url), "utf8")
      expect(source, file).not.toContain("vertexColors")
      // A cor continua vindo da instância, não some com a correção.
      expect(source, file).toContain("setColorAt")
    }
  })
})
