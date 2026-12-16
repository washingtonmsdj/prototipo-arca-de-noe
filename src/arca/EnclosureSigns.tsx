import { useEffect, useMemo } from "react"
import { useThree } from "@react-three/fiber"
import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  SRGBColorSpace,
} from "three"
import { physicalPens } from "./enclosureLayout"
import dimensions from "../../concepts/arca/dimensoes-animais-jogo-v1.json"
import { HOUSING_RULES } from "./animalPlanning"

/**
 * Legibilidade das placas (Agente 1): o atlas é a única textura do
 * jogo e as placas são lidas de esguelha descendo o corredor — sem
 * anisotropia o texto borra no ângulo rasante (o padrão do three é
 * 1). 8 é o ponto em que o ganho some p/ texto; nunca acima do que
 * a GPU declara, e declaração quebrada volta p/ 1 (o de antes).
 */
export function signTextureAnisotropy(maxAnisotropy: number): number {
  return Number.isFinite(maxAnisotropy) && maxAnisotropy > 1
    ? Math.min(8, Math.floor(maxAnisotropy))
    : 1
}

/**
 * Guarda de UV do atlas (Agente 1): recorta 2 px de cada lado da
 * célula p/ o mipmap de longe não misturar a placa vizinha na
 * borda. A moldura desenhada começa a 5 px, então o recorte não
 * come desenho. Atlas sem tamanho válido não recorta nada.
 */
export function signAtlasInset(atlasPixels: number): number {
  return Number.isFinite(atlasPixels) && atlasPixels > 4
    ? 2 / atlasPixels
    : 0
}

/**
 * Texto espelhado do corredor (Agente 1): o quad ao longo de X tem
 * normal +Z e o ao longo de Z tem normal -X, então a placa de
 * acesso min_z (75 das 162 baias, lado norte) era lida pelas
 * costas do quad — nome e medidas espelhados descendo o corredor,
 * com DoubleSide escondendo o erro. Espelhar o U dessas bordas
 * faz o lado do corredor ler certo; de dentro da baia fica o
 * verso da placa, como numa placa impressa de um lado só.
 */
export function signTextMirrored(edge: string): boolean {
  return edge === "min_z" || edge === "max_x"
}

/**
 * Tamanho da placa (Agente 1): a célula do atlas é 256x96, mas o
 * quad tinha altura fixa de 0,6 m p/ largura de 0,22 a 2,2 m — o
 * texto esticava 37% nas baias grandes e espremia ~7x nas de
 * insetos, ilegível justamente onde a placa é a única leitura.
 * Agora a altura segue o aspecto da célula, com teto de 0,6 m
 * (largura 1,6 m) e sem passar do vão da parede da baia.
 */
export function signSize(wallSpan: number): { width: number; height: number } {
  const span = Number.isFinite(wallSpan) ? wallSpan - .08 : .16
  const width = Math.min(1.6, Math.max(.16, span))
  return { width, height: width * 96 / 256 }
}

/**
 * Centro vertical da placa (Agente 1): a altura de leitura antiga
 * (72% da parede, mínimo 0,55 m) com meia-altura fixa deixava 54
 * das 162 placas acima do topo da parede baixa, flutuando no
 * corredor. O centro desce o necessário p/ a placa inteira caber
 * entre o piso e o topo da parede; parede alta não muda.
 */
export function signCenterY(
  floorY: number, ceilingY: number, wallHeight: number, signHeight: number,
): number {
  const reading = Math.min(
    ceilingY - .35,
    floorY + Math.max(.55, wallHeight * .72),
  )
  const half = signHeight / 2
  return Math.max(
    floorY + half,
    Math.min(reading, floorY + wallHeight - half),
  )
}

/**
 * Placa ao lado do portão (Agente 1): centrada no vão, ela ficava
 * a 0,96–1,56 m do piso nas baias grandes e entrar na baia
 * atravessava o quad na altura do rosto — 116 portões, todos
 * nessa faixa, sem colisão p/ barrar. Agora centra no trecho de
 * parede ao lado do vão (o portão é centrado, os dois trechos são
 * iguais), encolhendo só o necessário p/ caber nele com folga;
 * baia grande mantém os 1,6 m de leitura. `offset` é o
 * deslocamento do centro da placa a partir do centro do portão,
 * ao longo da parede. Escotilha de serviço não usa: a parede ali
 * é inteira e a placa centrada não atravessa ninguém.
 */
export function signBesideGate(
  wallSpan: number, openingWidth: number,
): { width: number; offset: number } {
  const span = Number.isFinite(wallSpan) && wallSpan > 0 ? wallSpan : 0
  const opening = Number.isFinite(openingWidth)
    ? Math.min(Math.max(openingWidth, 0), span)
    : 0
  const segment = (span - opening) / 2
  const width = Math.min(
    signSize(span).width,
    Math.max(0.04, segment - 0.04),
  )
  return { width, offset: opening / 2 + segment / 2 }
}

/**
 * Distância da placa ao limite da baia (Agente 1): a parede
 * (PlannedEnclosures) é centrada no limite com 0,07 m de espessura
 * (0,045 m no insetário), mas o quad nascia a 0,12 m fixos —
 * flutuando 8,5–9,75 cm fora da face, sem suporte, invadindo o
 * corredor onde passo/câmera o atravessam (a placa é noCollision).
 * Agora nasce a 1 cm da face da parede da própria classe: longe o
 * bastante p/ não brigar no depth buffer lida de esguelha ao longo
 * dos 128 m, perto o bastante p/ ler como placa pregada.
 */
export function signWallOffset(housingClass: string): number {
  return (housingClass === "insectarium" ? .045 : .07) / 2 + .01
}

export function EnclosureSigns() {
  const maxAnisotropy = useThree(
    (state) => state.gl.capabilities.getMaxAnisotropy(),
  )
  const signs = useMemo(() => {
    const labels = physicalPens.map(pen => {
      const animal = dimensions.animals.find(a => a.id === pen.animal_key)
      if (!animal) throw new Error(`Baia sem animal: ${pen.id}`)
      const { min, max } = pen.bounds_m
      const composition = animal.quantity === 2
        ? "1 CASAL"
        : `${animal.quantity} animais`
      const edge = pen.access.edge
      const alongX = edge === "min_z" || edge === "max_z"
      const wallSpan = alongX ? max[0] - min[0] : max[2] - min[2]
      let x = pen.access.gate_center_m[0]
      let z = pen.access.gate_center_m[2]

      const wallOffset = signWallOffset(pen.housing_class)
      if (edge === "min_z") z = min[2] - wallOffset
      if (edge === "max_z") z = max[2] + wallOffset
      if (edge === "min_x") x = min[0] - wallOffset
      if (edge === "max_x") x = max[0] + wallOffset

      // Portão: placa ao lado do vão (signBesideGate), deslocada ao
      // longo da parede; escotilha: centrada na parede inteira.
      let size = signSize(wallSpan)
      if (pen.access.kind === "walk_gate") {
        const beside = signBesideGate(wallSpan, pen.access.opening_width_m)
        size = { width: beside.width, height: beside.width * 96 / 256 }
        if (alongX) x += beside.offset
        else z += beside.offset
      }
      return {
        name: animal.name,
        detail: `${composition} · ${HOUSING_RULES[pen.housing_class].label}`,
        measures: `${(max[0] - min[0]).toFixed(2)} × ${(max[2] - min[2]).toFixed(2)} m · área planejada`,
        x,
        y: signCenterY(min[1], max[1], pen.wall_height_m, size.height),
        z,
        alongX,
        mirrored: signTextMirrored(edge),
        width: size.width,
        height: size.height,
      }
    })

    const columns = 8
    const rows = Math.ceil(labels.length / columns)
    const canvas = document.createElement("canvas")
    canvas.width = columns * 256
    canvas.height = rows * 96
    const ctx = canvas.getContext("2d")!
    const positions: number[] = []
    const uv: number[] = []
    const indices: number[] = []

    labels.forEach((label, i) => {
      const column = i % columns
      const row = Math.floor(i / columns)
      const px = column * 256
      const py = row * 96
      ctx.fillStyle = "#352719"
      ctx.fillRect(px, py, 256, 96)
      ctx.strokeStyle = "#c4a676"
      ctx.lineWidth = 3
      ctx.strokeRect(px + 5, py + 5, 246, 86)
      ctx.fillStyle = "#fff1d3"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      let font = 26
      ctx.font = `bold ${font}px sans-serif`
      while (ctx.measureText(label.name).width > 234 && font > 12) {
        ctx.font = `bold ${--font}px sans-serif`
      }
      ctx.fillText(label.name, px + 128, py + 28)
      ctx.font = "13px sans-serif"
      ctx.fillStyle = "#dfc293"
      ctx.fillText(label.detail, px + 128, py + 56, 236)
      ctx.font = "12px sans-serif"
      ctx.fillText(label.measures, px + 128, py + 78, 236)

      const half = label.width / 2
      const h = label.height / 2
      const base = i * 4
      if (label.alongX) {
        positions.push(
          label.x - half, label.y - h, label.z,
          label.x + half, label.y - h, label.z,
          label.x + half, label.y + h, label.z,
          label.x - half, label.y + h, label.z,
        )
      } else {
        positions.push(
          label.x, label.y - h, label.z - half,
          label.x, label.y - h, label.z + half,
          label.x, label.y + h, label.z + half,
          label.x, label.y + h, label.z - half,
        )
      }

      const insetU = signAtlasInset(canvas.width)
      const insetV = signAtlasInset(canvas.height)
      // Borda vista pelas costas: U trocado p/ o texto ler certo
      // do corredor (signTextMirrored).
      const uLeft = column / columns + insetU
      const uRight = (column + 1) / columns - insetU
      const u0 = label.mirrored ? uRight : uLeft
      const u1 = label.mirrored ? uLeft : uRight
      const v0 = 1 - (row + 1) / rows + insetV
      const v1 = 1 - row / rows - insetV
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    })

    const geometry = new BufferGeometry()
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeBoundingSphere()

    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = signTextureAnisotropy(maxAnisotropy)
    return { geometry, texture }
  }, [maxAnisotropy])

  useEffect(
    () => () => {
      signs.geometry.dispose()
      signs.texture.dispose()
    },
    [signs],
  )

  return (
    <mesh
      name="Placas_Identificacao_Recintos"
      geometry={signs.geometry}
      userData={{ noCollision: true }}
    >
      <meshBasicMaterial map={signs.texture} toneMapped={false} side={DoubleSide} />
    </mesh>
  )
}
