/**
 * Ferramentas da família por fase/ordem (rodada 11, frente 2).
 *
 * Núcleo puro e sem Three.js: decide qual prop cada ajudante mostra e
 * devolve a pose escalar das DUAS peças instanciadas que já existem
 * em player-family-avatars.tsx — `bundle` (caixa) e `tool` (segmento
 * cilíndrico). Nenhuma peça nova entra: nenhum draw call novo.
 *
 *   machado  tool = cabo,            bundle = cabeça de bronze
 *   martelo  tool = cabo curto,      bundle = cabeça menor
 *   feixe    bundle = feixe,        tool = corda atravessada
 *   pote     bundle = pote,         tool = alça
 *   cesto    bundle = cesto,        tool = alça
 *
 * Sincronia com o núcleo (src/game/state.ts): a fase manda; no
 * ocioso, a ordem mostra a ferramenta pronta na mão (quem vai
 * coletar madeira já segura o machado). O cesto é da ronda de
 * alimentar do ano dentro (docs/ANO-DENTRO.md), que não é fase do
 * núcleo de obra — a cena o pede pelo override `tool`.
 *
 * Ofícios sem anacronismo (docs/OFICIOS.md): bronze é o metal do
 * canteiro, cabo de madeira, corda de fibra, pote de barro com
 * betume, cesto de fibra. Nada de aço nem serrote.
 *
 * Coordenadas locais em unidades da altura do ajudante (h), y
 * relativo ao ombro, +z à frente, x negativo = mão direita (mesma
 * convenção do componente). Zero alocação: pose mutada no lugar.
 */

import type { HelperOrder, HelperPhase } from "../game/state"
import { clamp } from "./player-math"

export type FamilyToolKind =
  | "nenhum" | "machado" | "martelo" | "feixe" | "pote" | "cesto"

/** Peças reaproveitadas por ajudante; orçamento da família não muda. */
export const FAMILY_TOOL_PIECES = ["bundle", "tool"] as const
export const FAMILY_TOOLS_NEW_DRAW_CALLS = 0

export type FamilyToolResource = "madeira" | "betume" | null | undefined

/**
 * Prop do ajudante a partir de fase/ordem do núcleo. `override`
 * (ex.: "cesto" na ronda de alimentar) vence a derivação; "auto"
 * ou ausente deriva. Fase ativa vence a ordem; ocioso mostra a
 * ferramenta da ordem pronta, exceto transportar/ocioso (mãos livres).
 */
export function resolveFamilyTool(
  phase: HelperPhase,
  resource?: FamilyToolResource,
  order?: HelperOrder,
  override?: FamilyToolKind | "auto",
): FamilyToolKind {
  if (override && override !== "auto") return override
  switch (phase) {
    case "coletando":
      return resource === "betume" ? "pote" : "machado"
    case "trabalhando":
      return "martelo"
    case "transportando":
    case "entregando":
      return resource === "betume" ? "pote" : "feixe"
    case "ocioso":
      switch (order) {
        case "coletar_madeira": return "machado"
        case "coletar_betume": return "pote"
        case "trabalhar": return "martelo"
        default: return "nenhum"
      }
  }
}

/** Cores por prop (bundle, tool); aplicadas via instanceColor. */
export const FAMILY_TOOL_COLORS: Record<
  FamilyToolKind, { bundle: string; tool: string }
> = {
  nenhum: { bundle: "#8a6a44", tool: "#5d422a" },
  // Cabeça de bronze sobre cabo de madeira.
  machado: { bundle: "#8c6a3f", tool: "#5d422a" },
  martelo: { bundle: "#7d5f38", tool: "#5d422a" },
  // Feixe de madeira amarrado com corda de fibra.
  feixe: { bundle: "#8a6a44", tool: "#b49b6d" },
  // Pote de barro escuro de betume, alça de corda.
  pote: { bundle: "#2e2620", tool: "#8a7350" },
  // Cesto de fibra clara com alça.
  cesto: { bundle: "#b08d57", tool: "#96754e" },
}

export interface FamilyToolPose {
  kind: FamilyToolKind
  /** Centro/escala/rotação X da peça `bundle` (unidades de h). */
  bundleX: number; bundleY: number; bundleZ: number
  bundleScaleX: number; bundleScaleY: number; bundleScaleZ: number
  bundleRotX: number
  /** Segmento da peça `tool`: extremos e raio (unidades de h). */
  toolAX: number; toolAY: number; toolAZ: number
  toolBX: number; toolBY: number; toolBZ: number
  toolRadius: number
}

export function createFamilyToolPose(): FamilyToolPose {
  return {
    kind: "nenhum",
    bundleX: 0, bundleY: 0, bundleZ: 0,
    bundleScaleX: 0, bundleScaleY: 0, bundleScaleZ: 0, bundleRotX: 0,
    toolAX: 0, toolAY: 0, toolAZ: 0,
    toolBX: 0, toolBY: 0, toolBZ: 0, toolRadius: 0,
  }
}


/**
 * Pose das duas peças para o prop, mutando `out` (zero alocação).
 *
 * `cycle` é o seno do ciclo da tarefa (-1..1, mesmo relógio dos
 * braços no componente): machado/martelo erguem e descem com ele.
 * `active` distingue golpe/carga em curso de ferramenta pronta no
 * ocioso (descansando ao lado do corpo, sem balançar).
 * `dip` 0..1 abaixa a carga ao entregar. `fade` 0..1 encolhe as
 * peças na quietude social e quando a mão acena (sem sumir de vez:
 * quem chamou decide o piso).
 */
export function familyToolPose(
  kind: FamilyToolKind,
  cycle: number,
  active: boolean,
  dip: number,
  fade: number,
  out: FamilyToolPose,
): FamilyToolPose {
  const c = clamp(Number.isFinite(cycle) ? cycle : 0, -1, 1)
  const d = clamp(Number.isFinite(dip) ? dip : 0, 0, 1)
  const f = clamp(Number.isFinite(fade) ? fade : 1, 0, 1)
  out.kind = kind
  out.bundleRotX = 0
  switch (kind) {
    case "machado": {
      // Mão direita no cabo; cabeça no fim do golpe. No ocioso,
      // machado descansando de cabeça para baixo ao lado da perna.
      const gripY = active ? -.30 + c * .16 : -.62
      const gripZ = active ? .38 + c * .10 : .10
      const tipY = active ? -.18 + c * .36 : -.92
      const tipZ = active ? .60 + c * .02 : .14
      out.toolAX = -.16; out.toolAY = gripY; out.toolAZ = gripZ
      out.toolBX = -.16; out.toolBY = tipY; out.toolBZ = tipZ
      out.toolRadius = .022 * f
      out.bundleX = -.16; out.bundleY = tipY; out.bundleZ = tipZ + .02
      out.bundleScaleX = .17 * f; out.bundleScaleY = .11 * f
      out.bundleScaleZ = .055 * f
      out.bundleRotX = active ? .45 - c * .35 : .15
      break
    }
    case "martelo": {
      // Cabo mais curto e cabeça menor que o machado; golpe rápido
      // sobre o módulo. No ocioso, na mão ao lado do corpo.
      const gripY = active ? -.30 + c * .16 : -.64
      const gripZ = active ? .42 + c * .10 : .10
      const tipY = active ? -.06 + c * .28 : -.86
      const tipZ = active ? .58 + c * .02 : .13
      out.toolAX = -.16; out.toolAY = gripY; out.toolAZ = gripZ
      out.toolBX = -.16; out.toolBY = tipY; out.toolBZ = tipZ
      out.toolRadius = .020 * f
      out.bundleX = -.16; out.bundleY = tipY; out.bundleZ = tipZ + .015
      out.bundleScaleX = .12 * f; out.bundleScaleY = .085 * f
      out.bundleScaleZ = .085 * f
      out.bundleRotX = active ? .35 - c * .3 : .1
      break
    }
    case "feixe": {
      // Abraçado à frente do peito; corda atravessada por cima.
      // Entregando, desce com o dip até pousar.
      const y = -.36 - d * .16
      const z = .36 + d * .14
      out.bundleX = 0; out.bundleY = y; out.bundleZ = z
      out.bundleScaleX = .34 * f; out.bundleScaleY = .26 * f
      out.bundleScaleZ = .30 * f
      out.bundleRotX = .2
      out.toolAX = -.20; out.toolAY = y + .14; out.toolAZ = z
      out.toolBX = .20; out.toolBY = y + .14; out.toolBZ = z
      out.toolRadius = .016 * f
      break
    }
    case "pote": {
      // Pote pendurado na alça entre as duas mãos, sem balançar.
      const y = -.42 - d * .16
      const z = .35 + d * .14
      out.bundleX = 0; out.bundleY = y; out.bundleZ = z
      out.bundleScaleX = .27 * f; out.bundleScaleY = .31 * f
      out.bundleScaleZ = .27 * f
      out.toolAX = -.15; out.toolAY = y + .20; out.toolAZ = z
      out.toolBX = .15; out.toolBY = y + .20; out.toolBZ = z
      out.toolRadius = .014 * f
      break
    }
    case "cesto": {
      // Cesto na mão esquerda; direita livre p/ pegar e servir.
      out.bundleX = .17; out.bundleY = -.40; out.bundleZ = .34
      out.bundleScaleX = .31 * f; out.bundleScaleY = .19 * f
      out.bundleScaleZ = .25 * f
      out.bundleRotX = .08
      out.toolAX = .04; out.toolAY = -.27; out.toolAZ = .34
      out.toolBX = .30; out.toolBY = -.27; out.toolBZ = .34
      out.toolRadius = .014 * f
      break
    }
    default: {
      out.bundleX = 0; out.bundleY = -.4; out.bundleZ = .3
      out.bundleScaleX = 0; out.bundleScaleY = 0; out.bundleScaleZ = 0
      out.toolAX = 0; out.toolAY = -.4; out.toolAZ = .3
      out.toolBX = 0; out.toolBY = -.4; out.toolBZ = .3
      out.toolRadius = 0
    }
  }
  return out
}
