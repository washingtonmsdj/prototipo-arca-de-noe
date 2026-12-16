import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  BoxGeometry, Frustum, InstancedMesh, Matrix4,
  MeshBasicMaterial, PerspectiveCamera,
} from "three"

/**
 * Culling dos corpos instanciados (Agente 1): família e vizinhos
 * reescrevem as matrizes todo frame e andam pelo vale/arca inteiros,
 * mas o three só calcula a boundingSphere do InstancedMesh no
 * primeiro teste de frustum — a esfera nasce no spawn e nunca é
 * refeita. Quando ela sai do quadro, TODAS as peças somem, mesmo com
 * um ajudante ao lado da câmera no outro extremo da arca (provado
 * abaixo com o three real). Recalcular a esfera por frame custaria
 * CPU p/ um grupo espalhado que quase nunca seria cortado; o certo
 * é frustumCulled desligado nos refs dos dois componentes (mesma
 * régua da poeira do Noé e da chuva/debris do ambiente).
 */
describe("player-avatars-culling", () => {
  it("esfera do spawn corta o corpo que andou 120 m (o bug)", () => {
    const mesh = new InstancedMesh(
      new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 2,
    )
    const matrix = new Matrix4()
    matrix.setPosition(0, 1, 0)
    mesh.setMatrixAt(0, matrix)
    matrix.setPosition(2, 1, 0)
    mesh.setMatrixAt(1, matrix)
    mesh.updateMatrixWorld()
    const camera = new PerspectiveCamera(55, 1.6, 0.1, 500)
    const frustumAt = (x: number) => {
      camera.position.set(x, 3, 10)
      camera.lookAt(x, 1, 0)
      camera.updateMatrixWorld()
      return new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(
          camera.projectionMatrix, camera.matrixWorldInverse,
        ),
      )
    }
    expect(frustumAt(0).intersectsObject(mesh)).toBe(true)
    // Ajudante anda p/ o outro extremo; a esfera fica no spawn.
    matrix.setPosition(120, 1, 0)
    mesh.setMatrixAt(0, matrix)
    mesh.instanceMatrix.needsUpdate = true
    mesh.updateMatrixWorld()
    expect(frustumAt(120).intersectsObject(mesh)).toBe(false)
  })

  it("família e vizinhos desligam o frustumCulled no ref", () => {
    for (const file of [
      "src/arca/player-family-avatars.tsx",
      "src/arca/player-neighbors.tsx",
    ]) {
      const source = readFileSync(file, "utf8")
      expect(source, file).toContain("node.frustumCulled = false")
    }
  })

  // Colisão fantasma (Agente 1): sombra/membros/pés já nasciam
  // noCollision, mas torso/saia/cabeça/cabelo/barba/fardo não —
  // entravam na grade estática do SceneCollision com os bounds da
  // pose inicial, parados enquanto os corpos andam pelo vale/
  // arca. Perto dos postos iniciais o raio do passo/câmera os
  // elegia candidatos e o raycast lia as matrizes atuais: o
  // corpo bloqueava passo e puxava a câmera só nessa região, e
  // em todo o resto atravessava-se a pessoa. Gente não colide
  // (régua dos membros): o grupo inteiro é noCollision e o
  // SceneCollision exclui pela ancestralidade.
  it("grupo da família e dos vizinhos é noCollision inteiro", () => {
    const family = readFileSync(
      "src/arca/player-family-avatars.tsx", "utf8",
    )
    const neighbors = readFileSync(
      "src/arca/player-neighbors.tsx", "utf8",
    )
    expect(family).toContain(
      '<group name="Familia_Ajudantes" userData={{ noCollision: true }}>',
    )
    expect(neighbors).toContain(
      '<group name="Vizinhos_Figurantes" userData={{ noCollision: true }}>',
    )
  })
})
