/**
 * Figurino por personagem (rodada 13, frente 2).
 *
 * Base: docs/OFICIOS.md §10 — Gn 4–6 não descreve corte nem tecido de
 * ninguém (camada T só marca roupa como cuidado, Gn 3:21); o repertório
 * é inferência (I): lã principal, linho fino, pelo de cabra no manto
 * grosso, couro em sandália/cinto, cores de tingimento natural gastas.
 * Proibidos pelo documento: algodão, seda, botão, bolso, zíper, calça
 * comprida como padrão e véu integral anacrônico. Por isso o "véu" das
 * mulheres aqui é lenço/xale de trabalho — cabelo coberto, rosto livre
 * — e não cobertura integral; os nomes de Jubileus seguem só como
 * metadado de tradição (R) nos avatares, nunca no figurino.
 *
 * Cada personagem ganha combinação própria de faixa/manto, barra,
 * cobertura de cabeça, punhos e sandália, sem caricatura: ninguém é
 * marcado como "mau" ou "rico" por roupa (azul raro e caro não
 * uniformiza a família, §10). As peças reaproveitam instâncias extras
 * dos InstancedMesh que já existem (torso/skirt/hair/foot/lowerArm):
 * nenhum draw call novo na família nem nos vizinhos; no Noé, cor de
 * vértice nas geometrias que já existem.
 */

export type HeadCover = "lenco" | "faixa" | "pano" | "nenhum"
export type Layer = "manto" | "xale" | "faixa" | "nenhum"

export interface Wardrobe {
  /** Tecido principal da túnica (lã tingida gasta). */
  fabric: "la" | "linho" | "pelo-de-cabra"
  /** Faixa/manto/xale sobre o torso (instância extra de `torso`). */
  layer: Layer
  layerColor: string
  /** Barra inferior da túnica (instância extra de `skirt`). */
  hemColor: string
  /** Cinto de couro/corda (cor; a peça é a faixa do torso quando manto). */
  beltColor: string
  /** Cobertura de cabeça (instância extra de `hair`). */
  headCover: HeadCover
  headCoverColor: string
  /** Punhos/faixas de pulso (instâncias extras de `lowerArm`). */
  cuffColor: string
  /** Sandália de couro: sola e tiras (instâncias extras de `foot`). */
  sandalColor: string
  strapColor: string
  /** Camada de certeza do figurino inteiro (docs/OFICIOS.md §10). */
  certainty: "I"
}

/**
 * Família: combinação distinta por pessoa, paleta terrosa gasta.
 * Esposa e noras de lenço de trabalho (cabelo coberto, rosto livre);
 * filhos de faixa/pano contra sol e serragem (§10). Sem azul de
 * uniforme: no máximo um fio raro em barra, nunca a túnica.
 */
export const FAMILY_WARDROBE: Record<string, Wardrobe> = {
  esposa: {
    fabric: "la", layer: "xale", layerColor: "#7d6a52",
    hemColor: "#5d4c38", beltColor: "#4a3826",
    headCover: "lenco", headCoverColor: "#8a7a5f",
    cuffColor: "#6e5a44", sandalColor: "#4a3826", strapColor: "#6b4e33",
    certainty: "I",
  },
  sem: {
    fabric: "la", layer: "faixa", layerColor: "#85603f",
    hemColor: "#5a4230", beltColor: "#3f2f20",
    headCover: "faixa", headCoverColor: "#a08a68",
    cuffColor: "#71563c", sandalColor: "#453322", strapColor: "#71563c",
    certainty: "I",
  },
  cam: {
    fabric: "pelo-de-cabra", layer: "manto", layerColor: "#4f4234",
    hemColor: "#453a2c", beltColor: "#33261a",
    headCover: "pano", headCoverColor: "#6b5a44",
    cuffColor: "#5f5142", sandalColor: "#3b2c1e", strapColor: "#5a4230",
    certainty: "I",
  },
  jafe: {
    fabric: "la", layer: "faixa", layerColor: "#96754e",
    hemColor: "#66502f", beltColor: "#4a3826",
    headCover: "nenhum", headCoverColor: "#4a3524",
    cuffColor: "#7d6a4a", sandalColor: "#4a3826", strapColor: "#7d6a4a",
    certainty: "I",
  },
  "mulher-sem": {
    fabric: "linho", layer: "xale", layerColor: "#8a6a4a",
    hemColor: "#6b4e33", beltColor: "#4a3826",
    headCover: "lenco", headCoverColor: "#96754e",
    cuffColor: "#77603f", sandalColor: "#4a3826", strapColor: "#8a6a4a",
    certainty: "I",
  },
  "mulher-cam": {
    fabric: "la", layer: "xale", layerColor: "#6b5a44",
    hemColor: "#4f4234", beltColor: "#33261a",
    headCover: "lenco", headCoverColor: "#7c6a52",
    cuffColor: "#655743", sandalColor: "#3b2c1e", strapColor: "#6b5a44",
    certainty: "I",
  },
  "mulher-jafe": {
    fabric: "la", layer: "xale", layerColor: "#96754e",
    hemColor: "#71563c", beltColor: "#4a3826",
    headCover: "lenco", headCoverColor: "#a0835c",
    cuffColor: "#80684a", sandalColor: "#453322", strapColor: "#96754e",
    certainty: "I",
  },
}

/** Noé: lã gasta, faixa de couro, sandália de tiras; sem cobertura. */
export const NOE_WARDROBE: Wardrobe = {
  fabric: "la", layer: "faixa", layerColor: "#85603f",
  hemColor: "#5d4c38", beltColor: "#4a3826",
  headCover: "nenhum", headCoverColor: "#cfc8bd",
  cuffColor: "#7a6248", sandalColor: "#453322", strapColor: "#71563c",
  certainty: "I",
}

/**
 * Vizinhos: figurino por ofício + variação determinística da semente.
 * Ferreiro de manto grosso de pelo de cabra e punhos de couro (faísca);
 * pastor de manto retangular (carrega e aquece, §10); agricultor de
 * pano na cabeça contra o sol; músico de linho mais fino e faixa;
 * aldeão de lã comum. Mulheres de lenço de trabalho, homens de
 * faixa/pano ou nada — a variação nunca marca caráter.
 */
const NEIGHBOR_LAYERS: Record<string, { layer: Layer; fabric: Wardrobe["fabric"] }> = {
  ferreiro: { layer: "manto", fabric: "pelo-de-cabra" },
  pastor: { layer: "manto", fabric: "pelo-de-cabra" },
  agricultor: { layer: "faixa", fabric: "la" },
  musico: { layer: "faixa", fabric: "linho" },
  aldeao: { layer: "nenhum", fabric: "la" },
}
const EARTH = ["#85603f", "#7d6a52", "#6b5a44", "#96754e", "#5f5142", "#77603f"]
const HEMS = ["#5d4c38", "#453a2c", "#66502f", "#4f4234"]
const COVERS = ["#8a7a5f", "#96754e", "#7c6a52", "#a0835c", "#6b5a44"]

export function neighborWardrobe(
  trade: string, woman: boolean, roll: (salt: number) => number,
): Wardrobe {
  const base = NEIGHBOR_LAYERS[trade] ?? NEIGHBOR_LAYERS.aldeao
  const pick = (list: string[], salt: number) =>
    list[Math.min(list.length - 1, Math.floor(roll(salt) * list.length))]
  const headCover: HeadCover = woman
    ? "lenco"
    : trade === "agricultor" || trade === "pastor"
      ? "pano"
      : roll(21) > .45 ? "faixa" : "nenhum"
  return {
    fabric: base.fabric,
    layer: woman && base.layer === "nenhum" ? "xale" : base.layer,
    layerColor: pick(EARTH, 22),
    hemColor: pick(HEMS, 23),
    beltColor: "#453322",
    headCover,
    headCoverColor: pick(COVERS, 24),
    cuffColor: trade === "ferreiro" ? "#4a3826" : pick(EARTH, 25),
    sandalColor: "#453322",
    strapColor: pick(EARTH, 26),
    certainty: "I",
  }
}

/**
 * Predicados de cor de vértice do Noé (geometrias existentes, sem
 * mesh novo): faixa diagonal no torso, barra na saia, tiras na
 * sandália. Coordenadas locais normalizadas da geometria.
 */
export const noeSashBand = (x: number, y: number) =>
  Math.abs(y + x * .9) < .16
export const noeHemBand = (y: number) => y < -.18
export const noeSandalStrap = (x: number, y: number, z: number) =>
  y > .4 && (Math.abs(z - .18) < .14 || Math.abs(x) < .12)
