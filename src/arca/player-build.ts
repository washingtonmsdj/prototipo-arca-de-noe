/**
 * Idade e porte por personagem (rodada 15, frente 2).
 *
 * Camadas: o texto afirma Noé idoso no dilúvio (Gn 7:6, 600 anos) e
 * filhos já adultos casados (Gn 6:18; 7:13) — camada T só nisso.
 * Idade exata da esposa e das noras, altura e constituição de todos:
 * o texto não descreve ninguém, então proporções/postura são camada I
 * (inferência de design sóbria), nunca afirmação sobre a pessoa real.
 * "Noras jovens" é escolha de leitura do elenco (adultas jovens, não
 * crianças): cabeça só um fio menor, postura ereta, cadência leve.
 *
 * Sem caricatura: os limites abaixo são estreitos de propósito. Idoso
 * vigoroso não é curvado de desenho — Noé mantém altura e passada de
 * adulto, com inclinação de tronco pequena, ombros um fio mais baixos
 * e cabeça um fio à frente; a esposa inclina um pouco mais. Filhos
 * diferem por constituição (Sem equilibrado, Cam mais largo e pesado,
 * Jafé mais leve e de passada longa), não por traço étnico ou moral.
 *
 * Tudo é escalar sobre as peças que já existem: nenhum mesh nem draw
 * call novo na família (13), nos vizinhos (13) ou no Noé.
 */
import type { HumanDesign } from "../humans/types"
import { clamp01 } from "./player-math"

export type AgeBand =
  | "idoso-vigoroso" | "idosa" | "adulto" | "adulta-jovem"
  | "jovem" | "anciao"

export interface BuildProfile {
  /** Proporções/postura são inferência de design, não dado do texto. */
  certainty: "I"
  ageBand: AgeBand
  /** Escala geral de altura (1 = base ~1,75 m do laboratório). */
  height: number
  shoulderWidth: number
  hipWidth: number
  torsoLength: number
  upperLeg: number
  lowerLeg: number
  upperArm: number
  lowerArm: number
  headScale: number
  stride: number
  cadence: number
  /** Inclinação de tronco em repouso (rad); andar reduz, não apaga. */
  stoop: number
  /** Ombros mais baixos em repouso (m na escala base). */
  shoulderDrop: number
  /** Cabeça um fio à frente do eixo do tronco (m na escala base). */
  headForward: number
  /** Espessura relativa dos membros (raio dos segmentos). */
  limbThickness: number
  /** Profundidade do tronco (eixo z da cápsula/escala). */
  torsoDepth: number
  /** Amplitude relativa do balanço vertical ao andar/repousar. */
  bobScale: number
  /** Amplitude relativa do balanço dos braços ao andar. */
  armSwingScale: number
}

/** Limites sóbrios: fora daqui vira caricatura. Travados por teste. */
export const BUILD_BOUNDS = {
  height: [.90, 1.05],
  shoulderWidth: [.32, .47],
  hipWidth: [.26, .33],
  headScale: [.94, 1.03],
  stride: [.52, .66],
  cadence: [.90, 1.08],
  stoop: [0, .09],
  shoulderDrop: [0, .025],
  headForward: [0, .035],
  limbThickness: [.85, 1.12],
  torsoDepth: [.20, .27],
  bobScale: [.75, 1.12],
  armSwingScale: [.82, 1.10],
} as const

const profile = (p: Omit<BuildProfile, "certainty">): BuildProfile =>
  ({ certainty: "I", ...p })

/**
 * Porte dos 8 da família. Chaves = ids dos ajudantes + "noe".
 * Alturas relativas preservam a leitura das rodadas anteriores
 * (Cam mais alto/largo, noras mais baixas que os filhos).
 */
export const FAMILY_BUILDS: Record<string, BuildProfile> = {
  // Idoso vigoroso: mesma altura/passada de adulto, tronco com
  // inclinação pequena, membros um fio mais finos — trabalha a obra
  // inteira no relato, nada de fragilidade encenada.
  noe: profile({
    ageBand: "idoso-vigoroso", height: 1.0, shoulderWidth: .395,
    hipWidth: .29, torsoLength: .605, upperLeg: .455, lowerLeg: .455,
    upperArm: .35, lowerArm: .32, headScale: 1.0, stride: .585,
    cadence: .96, stoop: .040, shoulderDrop: .012, headForward: .018,
    limbThickness: .96, torsoDepth: .235, bobScale: .86,
    armSwingScale: .92,
  }),
  // Idosa como Noé (leitura I): inclina um pouco mais, passada curta.
  esposa: profile({
    ageBand: "idosa", height: .94, shoulderWidth: .355, hipWidth: .30,
    torsoLength: .59, upperLeg: .44, lowerLeg: .44, upperArm: .335,
    lowerArm: .305, headScale: .99, stride: .55, cadence: .94,
    stoop: .065, shoulderDrop: .018, headForward: .026,
    limbThickness: .92, torsoDepth: .23, bobScale: .80,
    armSwingScale: .88,
  }),
  // Adultos: constituição própria, postura ereta de trabalhador.
  sem: profile({
    ageBand: "adulto", height: 1.0, shoulderWidth: .42, hipWidth: .295,
    torsoLength: .60, upperLeg: .465, lowerLeg: .465, upperArm: .355,
    lowerArm: .325, headScale: 1.0, stride: .605, cadence: 1.0,
    stoop: .008, shoulderDrop: .002, headForward: .004,
    limbThickness: 1.03, torsoDepth: .245, bobScale: 1.0,
    armSwingScale: 1.0,
  }),
  cam: profile({
    ageBand: "adulto", height: 1.03, shoulderWidth: .45, hipWidth: .315,
    torsoLength: .605, upperLeg: .47, lowerLeg: .465, upperArm: .36,
    lowerArm: .33, headScale: 1.01, stride: .60, cadence: .97,
    stoop: .012, shoulderDrop: .003, headForward: .005,
    limbThickness: 1.10, torsoDepth: .26, bobScale: 1.04,
    armSwingScale: 1.02,
  }),
  jafe: profile({
    ageBand: "adulto", height: .98, shoulderWidth: .39, hipWidth: .28,
    torsoLength: .59, upperLeg: .47, lowerLeg: .47, upperArm: .35,
    lowerArm: .325, headScale: .99, stride: .63, cadence: 1.04,
    stoop: .004, shoulderDrop: .001, headForward: .003,
    limbThickness: .94, torsoDepth: .225, bobScale: 1.08,
    armSwingScale: 1.06,
  }),
  // Adultas jovens: eretas, cabeça um fio menor, cadência leve —
  // sem infantilizar (altura/cabeça dentro da faixa adulta).
  "mulher-sem": profile({
    ageBand: "adulta-jovem", height: .93, shoulderWidth: .35,
    hipWidth: .30, torsoLength: .585, upperLeg: .445, lowerLeg: .445,
    upperArm: .33, lowerArm: .305, headScale: .97, stride: .57,
    cadence: 1.03, stoop: 0, shoulderDrop: 0, headForward: .002,
    limbThickness: .90, torsoDepth: .22, bobScale: 1.04,
    armSwingScale: 1.03,
  }),
  "mulher-cam": profile({
    ageBand: "adulta-jovem", height: .95, shoulderWidth: .36,
    hipWidth: .305, torsoLength: .59, upperLeg: .45, lowerLeg: .45,
    upperArm: .335, lowerArm: .31, headScale: .97, stride: .58,
    cadence: 1.02, stoop: .002, shoulderDrop: 0, headForward: .002,
    limbThickness: .93, torsoDepth: .225, bobScale: 1.02,
    armSwingScale: 1.01,
  }),
  "mulher-jafe": profile({
    ageBand: "adulta-jovem", height: .92, shoulderWidth: .34,
    hipWidth: .29, torsoLength: .58, upperLeg: .44, lowerLeg: .44,
    upperArm: .325, lowerArm: .30, headScale: .96, stride: .56,
    cadence: 1.05, stoop: 0, shoulderDrop: 0, headForward: .002,
    limbThickness: .88, torsoDepth: .215, bobScale: 1.06,
    armSwingScale: 1.05,
  }),
}

/** Aplica o porte sobre um design base (cores/id ficam do chamador). */
export function designWithBuild(
  base: HumanDesign, build: BuildProfile,
): HumanDesign {
  return {
    ...base,
    height: build.height,
    shoulderWidth: build.shoulderWidth,
    hipWidth: build.hipWidth,
    torsoLength: build.torsoLength,
    upperLeg: build.upperLeg,
    lowerLeg: build.lowerLeg,
    upperArm: build.upperArm,
    lowerArm: build.lowerArm,
    headScale: build.headScale,
    stride: build.stride,
    cadence: build.cadence,
  }
}

export interface PostureOut {
  /** Inclinação extra de tronco (rad) já modulada pelo andar. */
  stoop: number
  shoulderDrop: number
  headForward: number
}

export function createPostureOut(): PostureOut {
  return { stoop: 0, shoulderDrop: 0, headForward: 0 }
}


/**
 * Postura da idade modulada pelo movimento: andando a inclinação
 * diminui (o corpo se organiza na passada) mas não some; correndo
 * (run 0..1) quase some — vigor, não fragilidade. Sem alocação.
 */
export function writePosture(
  build: BuildProfile, walkBlend: number, run = 0, out: PostureOut,
): PostureOut {
  const walk = clamp01(walkBlend)
  const k = (1 - .35 * walk) * (1 - .6 * clamp01(run))
  out.stoop = build.stoop * k
  out.shoulderDrop = build.shoulderDrop * k
  out.headForward = build.headForward * k
  return out
}

/**
 * Porte genérico dos vizinhos por faixa etária (figurantes, camada I):
 * ancião inclina mais que Noé — ele é o vigoroso da história — mas
 * ainda dentro do limite sóbrio; jovem é adulto jovem, não criança.
 * `variation` 0..1 é o sorteio determinístico da semente.
 */
export function neighborBuild(
  band: "jovem" | "adulto" | "anciao", variation: number,
): Pick<BuildProfile,
  "stoop" | "shoulderDrop" | "headForward" | "limbThickness"
  | "headScale" | "bobScale" | "armSwingScale"> {
  const v = clamp01(variation)
  if (band === "anciao") {
    return {
      stoop: .055 + v * .035, shoulderDrop: .014 + v * .008,
      headForward: .020 + v * .012, limbThickness: .90 + v * .06,
      headScale: .99, bobScale: .80 + v * .08, armSwingScale: .88,
    }
  }
  if (band === "jovem") {
    return {
      stoop: 0, shoulderDrop: 0, headForward: .002,
      limbThickness: .90 + v * .06, headScale: .97,
      bobScale: 1.04, armSwingScale: 1.04,
    }
  }
  return {
    stoop: .004 + v * .008, shoulderDrop: .001, headForward: .003,
    limbThickness: .97 + v * .10, headScale: 1.0,
    bobScale: 1.0, armSwingScale: 1.0,
  }
}
