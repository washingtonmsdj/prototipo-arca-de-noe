/**
 * Ferramentas e cargas dos vizinhos por ofício (rodada 12, frente 2).
 *
 * Núcleo puro e sem Three.js: decide o que cada figurante mostra e
 * devolve a pose escalar das DUAS peças instanciadas que já existem
 * em player-neighbors.tsx — `prop` (caixa) e `tool` (segmento
 * cilíndrico). Nenhuma peça nova entra: nenhum draw call novo.
 *
 *   ferreiro    trabalho: bigorna + martelo
 *               andando:  bolsa de peças/carvão + martelo na mão
 *   agricultor  trabalho: cesta no chão + enxada a duas mãos
 *               andando:  cesta na mão + enxada ao ombro
 *   pastor      cajado plantado/ritmado com a passada + odre ao quadril
 *   músico      lira ao peito trabalhando; lira segura ao lado andando,
 *               com a travessa/correia no segmento `tool`
 *   aldeão      cesta/saco + vassoura no ponto; cesta com alça andando
 *
 * Overrides genéricos de tarefa (`odre`, `saco`, `feixe`) permitem à
 * cena declarar a carga de um deslocamento (buscar água, levar grão
 * ou madeira) sem trocar o ofício do figurante. `nenhuma` esconde as
 * duas peças. A banda de carga sugerida (`neighborCarryLoadBand`)
 * pode alimentar o `load` do mover na criação; o componente não
 * altera a velocidade de um mover já criado.
 *
 * Ofícios sem anacronismo (docs/OFICIOS.md): bronze e madeira no
 * ferreiro, enxada de cabo de madeira, cajado, lira de madeira,
 * odre de couro, cesta/saco de fibra. Nada de aço nem serrote.
 *
 * Coordenadas locais em unidades da altura do figurante (h): y a
 * partir do chão, +z à frente, x negativo = mão direita (mesma
 * convenção do componente). Zero alocação: pose mutada no lugar.
 */

import type { LoadBand } from "./player-movement"
import { clamp, lerp } from "./player-math"

export type NeighborTrade =
  | "ferreiro" | "musico" | "pastor" | "agricultor" | "aldeao"
export type NeighborRoutine =
  | "trabalhar" | "conversar" | "observar" | "ignorar"

/** Conjunto ferramenta+carga mostrado pelo figurante. */
export type NeighborCarryKind =
  | "ferreiro" | "agricultor" | "pastor" | "musico" | "aldeao"
  | "odre" | "saco" | "feixe" | "nenhuma"

/** Peças reaproveitadas por figurante; orçamento dos vizinhos não muda. */
export const NEIGHBOR_CARRY_PIECES = ["prop", "tool"] as const
export const NEIGHBOR_CARRY_NEW_DRAW_CALLS = 0

/**
 * Conjunto do figurante a partir do ofício. `override` (carga de uma
 * tarefa declarada pela cena) vence a derivação; "auto" ou ausente
 * deriva do ofício.
 */
export function resolveNeighborCarry(
  trade: NeighborTrade,
  override?: NeighborCarryKind | "auto",
): NeighborCarryKind {
  if (override && override !== "auto") return override
  return trade
}

/**
 * Banda de carga sugerida para o mover: ferramenta+bolsa/cesta/odre
 * de pastor pesam leve; odre cheio, saco e feixe de tarefa pesam
 * pesado; lira e mãos livres não pesam.
 */
export function neighborCarryLoadBand(kind: NeighborCarryKind): LoadBand {
  switch (kind) {
    case "odre":
    case "saco":
    case "feixe":
      return "pesada"
    case "ferreiro":
    case "agricultor":
    case "pastor":
    case "aldeao":
      return "leve"
    default:
      return "sem-carga"
  }
}

/** Cores por conjunto; `prop` muda entre ponto de trabalho e carga. */
export const NEIGHBOR_CARRY_COLORS: Record<
  NeighborCarryKind, { workProp: string; carryProp: string; tool: string }
> = {
  // Bigorna escura no ponto; bolsa de couro com peças/carvão andando.
  ferreiro: { workProp: "#4c443c", carryProp: "#6b5138", tool: "#3d3833" },
  agricultor: { workProp: "#7a6238", carryProp: "#7a6238", tool: "#5d422a" },
  // Odre de couro ao quadril, cajado de madeira.
  pastor: { workProp: "#7b5a3d", carryProp: "#7b5a3d", tool: "#5d422a" },
  musico: { workProp: "#8a6a44", carryProp: "#8a6a44", tool: "#4a3524" },
  aldeao: { workProp: "#7a6238", carryProp: "#7a6238", tool: "#96754e" },
  odre: { workProp: "#7b5a3d", carryProp: "#7b5a3d", tool: "#96754e" },
  saco: { workProp: "#8a7350", carryProp: "#8a7350", tool: "#96754e" },
  feixe: { workProp: "#8a6a44", carryProp: "#8a6a44", tool: "#b49b6d" },
  nenhuma: { workProp: "#7a6238", carryProp: "#7a6238", tool: "#5d422a" },
}

export interface NeighborCarryPose {
  kind: NeighborCarryKind
  /** "trabalho" = prop é o ponto (bigorna/cesta no chão); senão carga. */
  colorMode: "trabalho" | "carga"
  /** Centro/escala/rotação da peça `prop` (unidades de h, y do chão). */
  propX: number; propY: number; propZ: number
  propScaleX: number; propScaleY: number; propScaleZ: number
  propRotX: number; propRotZ: number
  /** 0 = prop apoiado no chão (bigorna/cesta); 1 = acompanha o corpo. */
  propBobWeight: number
  /** Segmento da peça `tool`: extremos e raio (unidades de h). */
  toolAX: number; toolAY: number; toolAZ: number
  toolBX: number; toolBY: number; toolBZ: number
  toolRadius: number
  /**
   * Alvos de cotovelo/pulso e peso de cada braço (0 = postura da
   * rotina manda, 1 = mão presa à ferramenta/carga). O componente
   * interpola a postura atual para estes alvos pelo peso.
   */
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  rightWristX: number; rightWristY: number; rightWristZ: number
  rightArmWeight: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  leftWristX: number; leftWristY: number; leftWristZ: number
  leftArmWeight: number
}

export function createNeighborCarryPose(): NeighborCarryPose {
  return {
    kind: "nenhuma", colorMode: "carga",
    propX: 0, propY: 0, propZ: 0,
    propScaleX: 0, propScaleY: 0, propScaleZ: 0, propRotX: 0, propRotZ: 0,
    propBobWeight: 1,
    toolAX: 0, toolAY: 0, toolAZ: 0,
    toolBX: 0, toolBY: 0, toolBZ: 0, toolRadius: 0,
    rightElbowX: 0, rightElbowY: 0, rightElbowZ: 0,
    rightWristX: 0, rightWristY: 0, rightWristZ: 0, rightArmWeight: 0,
    leftElbowX: 0, leftElbowY: 0, leftElbowZ: 0,
    leftWristX: 0, leftWristY: 0, leftWristZ: 0, leftArmWeight: 0,
  }
}

const finite = (v: number, fallback: number) =>
  Number.isFinite(v) ? v : fallback

type PoseNumbers = Omit<NeighborCarryPose, "kind" | "colorMode">
const POSE_FIELDS = [
  "propX", "propY", "propZ", "propScaleX", "propScaleY", "propScaleZ",
  "propRotX", "propRotZ", "propBobWeight",
  "toolAX", "toolAY", "toolAZ", "toolBX", "toolBY", "toolBZ", "toolRadius",
  "rightElbowX", "rightElbowY", "rightElbowZ",
  "rightWristX", "rightWristY", "rightWristZ", "rightArmWeight",
  "leftElbowX", "leftElbowY", "leftElbowZ",
  "leftWristX", "leftWristY", "leftWristZ", "leftArmWeight",
] as const satisfies readonly (keyof PoseNumbers)[]

// Temporários de módulo para interpolar trabalho -> carga sem alocar.
// Uso síncrono e sem reentrância: a pose final sai em `out`.
const WORK = createNeighborCarryPose()
const CARRY = createNeighborCarryPose()

function setArms(
  out: NeighborCarryPose,
  rightWeight: number,
  rightElbow: readonly [number, number, number],
  rightWrist: readonly [number, number, number],
  leftWeight: number,
  leftElbow: readonly [number, number, number],
  leftWrist: readonly [number, number, number],
): void {
  out.rightArmWeight = rightWeight
  out.rightElbowX = rightElbow[0]; out.rightElbowY = rightElbow[1]
  out.rightElbowZ = rightElbow[2]
  out.rightWristX = rightWrist[0]; out.rightWristY = rightWrist[1]
  out.rightWristZ = rightWrist[2]
  out.leftArmWeight = leftWeight
  out.leftElbowX = leftElbow[0]; out.leftElbowY = leftElbow[1]
  out.leftElbowZ = leftElbow[2]
  out.leftWristX = leftWrist[0]; out.leftWristY = leftWrist[1]
  out.leftWristZ = leftWrist[2]
}

/** Pose no ponto de trabalho (rotina "trabalhar", parado). */
function workPose(
  kind: NeighborCarryKind, cycle: number, out: NeighborCarryPose,
): void {
  const lift = Math.max(0, cycle)
  out.propRotX = 0; out.propRotZ = 0; out.propBobWeight = 0
  switch (kind) {
    case "ferreiro": {
      // Bigorna sobre cepo à frente; martelo sobe e desce com o golpe.
      out.propX = 0; out.propY = .34; out.propZ = .52
      out.propScaleX = .34; out.propScaleY = .30; out.propScaleZ = .24
      out.toolAX = -.17; out.toolAY = 1.245 + lift * .34
      out.toolAZ = .40 + lift * .06
      out.toolBX = -.17; out.toolBY = 1.245 + lift * .62
      out.toolBZ = .58 + lift * .10
      out.toolRadius = .024
      // Braços do golpe/tenaz já são a postura da rotina.
      setArms(out, 0, [-.30, 1.16, .16], [-.17, out.toolAY, out.toolAZ],
        0, [.30, 1.08, .18], [.15, 1.00, .42])
      break
    }
    case "agricultor": {
      // Cesta ao lado no chão; enxada a duas mãos até o chão à frente.
      out.propX = .34; out.propY = .20; out.propZ = .30
      out.propScaleX = .36; out.propScaleY = .42; out.propScaleZ = .36
      out.toolAX = -.14; out.toolAY = 1.085 + lift * .20
      out.toolAZ = .44 + lift * .05
      out.toolBX = -.10; out.toolBY = .04 + lift * .30
      out.toolBZ = .78 + lift * .08
      out.toolRadius = .020
      setArms(out, 0, [-.30, 1.08, .20], [-.14, out.toolAY, out.toolAZ],
        0, [.30, 1.08, .20], [.20, out.toolAY, out.toolAZ])
      break
    }
    case "pastor": {
      // Cajado plantado com a mão apoiada; odre ao quadril esquerdo.
      out.propX = .30; out.propY = .80; out.propZ = .08
      out.propScaleX = .24; out.propScaleY = .34; out.propScaleZ = .22
      out.propRotZ = -.10; out.propBobWeight = 1
      out.toolAX = -.26; out.toolAY = 0; out.toolAZ = .24
      out.toolBX = -.24; out.toolBY = 1.365; out.toolBZ = .20
      out.toolRadius = .018
      // Direita já apoia no cajado pela rotina; esquerda segura o odre.
      setArms(out, 0, [-.32, 1.06, .08], [-.24, 1.20, .20],
        .85, [.36, 1.05, .02], [.30, .94, .10])
      break
    }
    case "musico": {
      // Lira ao peito; `tool` é a travessa superior/cordas sobre ela.
      const sway = cycle * .02
      out.propX = sway; out.propY = 1.125; out.propZ = .36
      out.propScaleX = .30; out.propScaleY = .38; out.propScaleZ = .09
      out.propRotX = -.25; out.propBobWeight = 1
      out.toolAX = -.14 + sway; out.toolAY = 1.30; out.toolAZ = .40
      out.toolBX = .14 + sway; out.toolBY = 1.30; out.toolBZ = .40
      out.toolRadius = .014
      setArms(out, 0, [-.32, 1.08, .14], [-.10, 1.16, .34],
        0, [.30, 1.06, .12], [.22, 1.26, .32])
      break
    }
    case "aldeao": {
      // Cesta/saco ao lado; vassoura varrendo em ritmo curto.
      out.propX = -.36; out.propY = .22; out.propZ = .26
      out.propScaleX = .36; out.propScaleY = .42; out.propScaleZ = .36
      out.toolAX = -.17; out.toolAY = .96 + cycle * .10
      out.toolAZ = .40 + cycle * .10
      out.toolBX = -.12; out.toolBY = .03
      out.toolBZ = .72 + cycle * .14
      out.toolRadius = .016
      setArms(out, 0, [-.30, 1.06, .16], [-.17, out.toolAY, out.toolAZ],
        0, [.30, 1.06, .16], [.17, .96, .40])
      break
    }
    default:
      // Carga de tarefa não tem ponto de trabalho: já nasce carregada.
      carryPose(kind, 0, out)
  }
}

/** Pose andando (ou em repouso social, com `rest` abaixando o conjunto). */
function carryPose(
  kind: NeighborCarryKind, gait: number, out: NeighborCarryPose,
): void {
  const swing = Math.sin(gait * Math.PI * 2)
  const bob = Math.abs(Math.cos(gait * Math.PI * 2)) * .018
  out.propRotX = 0; out.propRotZ = 0; out.propBobWeight = 1
  switch (kind) {
    case "ferreiro": {
      // Bolsa de peças/carvão no quadril esquerdo; martelo na direita,
      // balançando contra a perna do mesmo lado.
      out.propX = .31; out.propY = .82 + bob; out.propZ = .08 + swing * .03
      out.propScaleX = .27; out.propScaleY = .34; out.propScaleZ = .24
      out.propRotZ = -.08
      out.toolAX = -.28; out.toolAY = .82 - swing * .05
      out.toolAZ = .04 - swing * .10
      out.toolBX = -.31; out.toolBY = .50 - swing * .08
      out.toolBZ = -.06 - swing * .14
      out.toolRadius = .034
      setArms(out, .78, [-.35, 1.04, -.02],
        [-.28, .84 - swing * .05, .04 - swing * .10],
        .92, [.37, 1.06, .02], [.30, .96 + bob, .10 + swing * .03])
      break
    }
    case "agricultor": {
      // Cesta de colheita na esquerda; enxada ao ombro direito, lâmina
      // para trás e para cima, sem acertar quem vem atrás na leitura.
      out.propX = .34; out.propY = .68 + bob; out.propZ = .16 + swing * .03
      out.propScaleX = .34; out.propScaleY = .38; out.propScaleZ = .32
      out.propRotZ = .06
      out.toolAX = -.25; out.toolAY = 1.20 + bob; out.toolAZ = .18
      out.toolBX = -.35; out.toolBY = 1.74 + bob; out.toolBZ = -.34
      out.toolRadius = .020
      setArms(out, .92, [-.39, .99, .05], [-.25, 1.20 + bob, .18],
        .92, [.38, 1.05, .05], [.34, .90 + bob, .16 + swing * .03])
      break
    }
    case "pastor": {
      // Cajado planta à frente e recua com a passada (mesma fase do
      // braço direito); odre balança de leve no quadril esquerdo.
      const plant = -swing
      out.propX = .30; out.propY = .80 + bob; out.propZ = .08 + swing * .03
      out.propScaleX = .24; out.propScaleY = .34; out.propScaleZ = .22
      out.propRotZ = -.10
      out.toolAX = -.27; out.toolAY = 0; out.toolAZ = .24 + plant * .22
      out.toolBX = -.24; out.toolBY = 1.34; out.toolBZ = .20 + plant * .07
      out.toolRadius = .018
      setArms(out, .92, [-.36, 1.02, .05],
        [-.24, 1.18, .20 + plant * .07],
        .88, [.36, 1.05, .02], [.30, .94 + bob, .10 + swing * .03])
      break
    }
    case "musico": {
      // Lira segura ao lado do peito com a esquerda; direita livre
      // balança (peso baixo) e `tool` vira a correia diagonal.
      out.propX = .19; out.propY = 1.02 + bob; out.propZ = .30
      out.propScaleX = .29; out.propScaleY = .37; out.propScaleZ = .09
      out.propRotX = -.18; out.propRotZ = .16
      out.toolAX = -.22; out.toolAY = 1.38; out.toolAZ = .16
      out.toolBX = .24; out.toolBY = 1.16 + bob; out.toolBZ = .34
      out.toolRadius = .013
      setArms(out, .30, [-.34, 1.04, .02],
        [-.24, .82 - swing * .08, .04 - swing * .12],
        .94, [.38, .94, .12], [.24, 1.10 + bob, .30])
      break
    }
    case "aldeao": {
      // Cesta na esquerda com alça (`tool` atravessada por cima).
      out.propX = .34; out.propY = .68 + bob; out.propZ = .16 + swing * .03
      out.propScaleX = .34; out.propScaleY = .38; out.propScaleZ = .32
      out.toolAX = .19; out.toolAY = .92 + bob; out.toolAZ = .16 + swing * .03
      out.toolBX = .49; out.toolBY = .92 + bob; out.toolBZ = .16 + swing * .03
      out.toolRadius = .014
      setArms(out, .22, [-.34, 1.04, .02],
        [-.24, .82 - swing * .08, .04 - swing * .12],
        .94, [.38, 1.05, .05], [.34, .92 + bob, .16 + swing * .03])
      break
    }
    case "odre": {
      // Odre cheio ao ombro/quadril esquerdo, correia diagonal.
      out.propX = .31; out.propY = .84 + bob; out.propZ = .06 + swing * .02
      out.propScaleX = .27; out.propScaleY = .40; out.propScaleZ = .25
      out.propRotZ = -.12
      out.toolAX = -.22; out.toolAY = 1.38; out.toolAZ = .14
      out.toolBX = .28; out.toolBY = 1.04 + bob; out.toolBZ = .10
      out.toolRadius = .014
      setArms(out, .28, [-.34, 1.04, .02],
        [-.24, .82 - swing * .08, .04 - swing * .12],
        .94, [.38, 1.06, .02], [.30, .98 + bob, .09 + swing * .02])
      break
    }
    case "saco": {
      // Saco de grão ao ombro direito; mão direita segura a boca,
      // esquerda balança livre. Correia/corda atravessa o peito.
      out.propX = -.30; out.propY = 1.34 + bob; out.propZ = -.04
      out.propScaleX = .34; out.propScaleY = .42; out.propScaleZ = .30
      out.propRotZ = .14
      out.toolAX = -.30; out.toolAY = 1.52 + bob; out.toolAZ = .08
      out.toolBX = .24; out.toolBY = .96; out.toolBZ = .18
      out.toolRadius = .014
      setArms(out, .96, [-.43, 1.18, -.04], [-.28, 1.48 + bob, .06],
        .18, [.34, 1.04, .02], [.24, .82 + swing * .08, .04 + swing * .12])
      break
    }
    case "feixe": {
      // Feixe abraçado à frente do peito, corda por cima; duas mãos.
      out.propX = 0; out.propY = 1.02 + bob; out.propZ = .36
      out.propScaleX = .38; out.propScaleY = .30; out.propScaleZ = .32
      out.propRotX = .18
      out.toolAX = -.22; out.toolAY = 1.19 + bob; out.toolAZ = .36
      out.toolBX = .22; out.toolBY = 1.19 + bob; out.toolBZ = .36
      out.toolRadius = .016
      setArms(out, .96, [-.38, 1.00, .10], [-.18, 1.08 + bob, .34],
        .96, [.38, 1.00, .10], [.18, 1.08 + bob, .34])
      break
    }
    default: {
      out.propX = 0; out.propY = .8; out.propZ = .2
      out.propScaleX = 0; out.propScaleY = 0; out.propScaleZ = 0
      out.toolAX = 0; out.toolAY = .8; out.toolAZ = .2
      out.toolBX = 0; out.toolBY = .8; out.toolBZ = .2
      out.toolRadius = 0
      setArms(out, 0, [-.34, 1.04, .02], [-.24, .82, .04],
        0, [.34, 1.04, .02], [.24, .82, .04])
    }
  }
}

/**
 * Pose final do conjunto, mutando `out` (zero alocação).
 *
 * `walkBlend` 0..1 interpola ponto de trabalho -> carga andando
 * (com leve encolhimento no meio, mascarando a troca bigorna->bolsa
 * e cesta-no-chão->cesta-na-mão). `cycle` é o seno do ritmo da
 * rotina (-1..1: golpe do ferreiro/agricultor, dedilhado do músico).
 * `gait` é a fase da passada 0..1 derivada da distância — cajado,
 * balanço da cesta e martelo seguem a mesma fase das pernas.
 * Fora do trabalho (conversar/observar), o conjunto descansa
 * carregado e mais baixo; `stillness` (escuta/despedida) abaixa
 * ferramenta e carga sem fazê-las sumir, e `armRaise` libera a mão
 * direita da despedida encolhendo a ferramenta dela.
 */
export function neighborCarryPose(
  kind: NeighborCarryKind,
  routine: NeighborRoutine,
  walkBlend: number,
  cycle: number,
  gait: number,
  stillness: number,
  armRaise: number,
  out: NeighborCarryPose,
): NeighborCarryPose {
  const blend = clamp(finite(walkBlend, 0), 0, 1)
  const c = clamp(finite(cycle, 0), -1, 1)
  const g = finite(gait, 0) - Math.floor(finite(gait, 0))
  const still = clamp(finite(stillness, 0), 0, 1)
  const raise = clamp(finite(armRaise, 0), 0, 1)
  // Aldeão "ignorar" segue varrendo no ponto; os demais ofícios fora
  // do trabalho descansam com a ferramenta/carga na mão.
  const atWork = routine === "trabalhar"
    || (routine === "ignorar" && kind === "aldeao")
  workPose(kind, c, WORK)
  carryPose(kind, g, CARRY)
  // Sem ponto de trabalho, a base já é a carga em repouso: mais
  // baixa e sem balanço de passada.
  const t = atWork ? blend : 1
  out.kind = kind
  out.colorMode = atWork && blend <= .5 ? "trabalho" : "carga"
  for (const field of POSE_FIELDS) {
    out[field] = lerp(WORK[field], CARRY[field], t)
  }
  if (!atWork) {
    // Repouso social: conjunto desce um pouco e os braços seguram
    // sem o gesto da rotina (conversa gesticula com a mão livre).
    const rest = .07 + still * .05
    out.propY -= rest
    out.toolAY -= rest; out.toolBY -= rest
    out.rightElbowY -= rest * .6; out.rightWristY -= rest
    out.leftElbowY -= rest * .6; out.leftWristY -= rest
    if (routine === "conversar") {
      // Mão livre gesticula: peso menor no braço sem carga pesada.
      if (kind !== "feixe" && kind !== "saco") out.rightArmWeight *= .45
      if (kind === "saco") out.leftArmWeight *= .45
    }
  } else if (still > 0) {
    // Escuta/despedida no ponto: ferramenta abaixa, carga fica.
    const drop = still * .10 * (1 - blend)
    out.toolAY -= drop; out.toolBY -= drop
    out.rightWristY -= drop; out.leftWristY -= drop
  }
  // Ponta de ferramenta nunca fura o chão no repouso/quietude
  // (cajado plantado e enxada no solo só encurtam a leitura).
  out.toolAY = Math.max(0, out.toolAY)
  out.toolBY = Math.max(0, out.toolBY)
  // Meio da transição encolhe de leve: troca de leitura sem salto.
  const morph = 1 - Math.sin(Math.PI * t) * .22
  out.propScaleX *= morph; out.propScaleY *= morph; out.propScaleZ *= morph
  out.toolRadius *= morph
  // Despedida: mão direita sobe livre; a ferramenta dela encolhe e
  // o peso do braço cede para o gesto (carga da esquerda fica).
  if (raise > 0) {
    out.toolRadius *= 1 - raise * .92
    out.rightArmWeight *= 1 - raise
    if (kind === "feixe") {
      out.propY -= raise * .08
      out.propRotZ += raise * .18
      out.leftArmWeight = Math.max(out.leftArmWeight, raise * .9)
    }
  }
  return out
}
