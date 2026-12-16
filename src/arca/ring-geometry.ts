import { BufferGeometry, Float32BufferAttribute } from "three"

/**
 * Meio anel do arco da aliança (Agente 1, enxugamento
 * compensatório): o único uso da geometria de anel do three no
 * jogo é este arco (environment-scene), mas a classe inteira
 * embarcava no three-vendor por esse um uso. Este gerador produz
 * exatamente os mesmos vértices, normais, uvs e índices da classe
 * do three para raios 279/380, 96 segmentos e meia volta
 * (equivalência travada em ring-geometry.test.ts contra a classe
 * real). Nenhum conteúdo cortado: o arco desenha idêntico.
 */
export function buildRainbowRingGeometry(): BufferGeometry {
  const indices: number[] = []
  const vertices: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  for (const radius of [279, 380]) {
    for (let i = 0; i <= 96; i++) {
      const segment = (i / 96) * Math.PI
      const x = radius * Math.cos(segment)
      const y = radius * Math.sin(segment)
      vertices.push(x, y, 0)
      normals.push(0, 0, 1)
      uvs.push((x / 380 + 1) / 2, (y / 380 + 1) / 2)
    }
  }
  for (let i = 0; i < 96; i++) {
    indices.push(i, i + 97, i + 1, i + 97, i + 98, i + 1)
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3))
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2))
  return geometry
}
