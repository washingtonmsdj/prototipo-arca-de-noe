import { readFileSync } from "node:fs"
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from "three"
import { describe, expect, it } from "vitest"

/**
 * Chegada dos animais (Agente 1): a fila instanciada monta via
 * setArrivalVisual dentro do useFrame e as matrizes só eram
 * escritas no useFrame seguinte — que retorna cedo pausado.
 * Pausar entre a montagem e o quadro seguinte desenhava as 14
 * matrizes identidade (corpos de 1 m na origem, centro da arca),
 * mesma classe da fumaça do holocausto pausada. A pose inicial
 * tem de ser escrita na montagem (useLayoutEffect), antes da
 * pintura, sem depender de despausar.
 */
describe("pose inicial da chegada dos animais", () => {
  it("InstancedMesh novo nasce com matrizes identidade na origem", () => {
    const mesh = new InstancedMesh(
      new BoxGeometry(1, 1, 1),
      new MeshBasicMaterial(),
      14,
    )
    const matrix = new Matrix4()
    mesh.getMatrixAt(0, matrix)
    expect(matrix.elements).toEqual(new Matrix4().elements)
    mesh.dispose()
  })

  it("montagem da fila escreve a pose antes de qualquer quadro", () => {
    const source = readFileSync(
      new URL("./ArcaScene.tsx", import.meta.url),
      "utf8",
    )
    const driver = source.slice(
      source.indexOf("const writeArrival"),
      source.indexOf("const interactAtSiteRef"),
    )
    expect(driver).toContain(
      "useLayoutEffect(() => { writeArrival() }, [arrivalVisual, writeArrival])",
    )
  })
})
