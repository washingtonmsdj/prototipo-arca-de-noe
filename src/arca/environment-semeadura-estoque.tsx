import { useMemo } from "react"
import type { EnvironmentQuality, ValleySeason } from "./environment-config"
import {
  INTERIOR_JAR_PROFILE,
  INTERIOR_JAR_SEGMENTS,
  type VoyagePhase,
} from "./environment-interior-config"
import {
  buildSowingLayout,
  buildStockRationLayout,
  sowingRowDone,
  sowingState,
  stockRationState,
  stockStationServed,
  type SowingStockPiece,
  type SowingStockPieceKind,
} from "./environment-semeadura-estoque-config"
import { PieceLayer } from "./environment-shared"

/**
 * Rodada 21 — vale em semeadura e interior em dia de estoque/ração.
 * Componentes prontos para plugar, ainda NÃO integrados na
 * ArcaScene (arquivo de outra frente).
 *
 * `<ArcaValeSemeadura />`: mesmo talhão da colheita nas primeiras
 * chuvas (MUNDO §6) — sulcos abertos na terra escura, fileiras
 * semeadas com sulco coberto e brotos esparsos, cestos de sementes
 * com medida, arado de madeira em repouso. Primavera e verão seco
 * não desenham nada.
 *
 * `<ArcaInteriorEstoqueRacao />`: estações de estoque nas bordas do
 * corredor dos três pavimentos — jarros selados de reserva que
 * somem com o nível do estoque, cesto de ração cheio antes da ronda
 * e vazio depois, monte da classe do pavimento, medida, balde e
 * esteira. Ração dos carnívoros só como cesto fechado selado no
 * pavimento inferior, sem conteúdo mostrado (decisão do dono).
 *
 * Padrão neutro travado nos dois: `intensity={0}` (o padrão) não
 * desenha nada e custa 0 draw calls. Orçamentos medidos em
 * sowingBudget()/stockRationBudget() e travados por teste: no
 * máximo 4 draw calls instanciados cada, 3 no shadow pass. Tudo
 * noCollision; CPU só avança um relógio por frame, `paused`
 * congela poeira e balanço.
 */

export interface ArcaValeSemeaduraProps {
  /** Intensidade da camada 0-1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Hora do dia 0-24. Padrão 9h: manhã de semeadura. */
  timeOfDay?: number
  rainIntensity?: number
  windIntensity?: number
  /** Estação do vale. Padrão "primeiras-chuvas": semeadura. */
  season?: ValleySeason
  seasonIntensity?: number
  /** Fração das fileiras já semeadas 0-1. Padrão 0,5. */
  sowingProgress?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

export interface ArcaInteriorEstoqueRacaoProps {
  /** Intensidade da camada 0-1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  phase?: VoyagePhase
  /** Hora do dia 0-24. Padrão 7,5h: ronda do amanhecer. */
  timeOfDay?: number
  /** Fração das estações já servidas 0-1. Padrão 0,5. */
  rationProgress?: number
  /** Nível do estoque de reserva 0-1. Padrão 0,65. */
  stockLevel?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

const CLOTH_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec2 aSize;
  attribute vec4 aP; // tipo (0 tecido, 1 broto, 3 poeira, 4 sulco), seed, alfa, inclinação X
  attribute float aRotationY;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uSway;
  uniform float uDust;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;
  varying float vKind;
  void main() {
    vUv = uv;
    vColor = aColor;
    vSeed = aP.y;
    vKind = aP.x;
    float kind = aP.x;
    vec3 local = vec3(position.x * aSize.x, position.y * aSize.y, 0.0);
    // Broto balança pela ponta, base ancorada; tecido ondula leve;
    // sulco é terra, não se mexe; poeira deriva.
    float swayAmount = kind > 0.5 && kind < 1.5
      ? 0.06
      : kind < 0.5
        ? 0.025
        : 0.0;
    float tip = kind < 2.5 ? uv.y : abs(uv.x - 0.5) + abs(uv.y - 0.5);
    local.z += sin(uTime * 1.9 + aP.y * 47.0 + uv.y * 2.0)
      * swayAmount * uSway * tip;
    local.x += sin(uTime * 1.3 + aP.y * 31.0) * swayAmount * 0.5 * uSway * tip;
    float cx = cos(aP.w);
    float sx = sin(aP.w);
    local = vec3(local.x, local.y * cx - local.z * sx, local.y * sx + local.z * cx);
    float cy = cos(aRotationY);
    float sy = sin(aRotationY);
    local = vec3(local.x * cy + local.z * sy, local.y, -local.x * sy + local.z * cy);
    vec3 world = aPosition + local;
    if (kind > 2.5 && kind < 3.5) {
      world.x += sin(uTime * 0.13 + aP.y * 53.0) * 1.1;
      world.z += cos(uTime * 0.1 + aP.y * 37.0) * 0.55;
      world.y += sin(uTime * 0.4 + aP.y * 71.0) * 0.07;
      vAlpha = aP.z * uDust;
    } else {
      vAlpha = aP.z;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`

const CLOTH_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;
  varying float vKind;
  void main() {
    vec3 color = vColor;
    float alpha = vAlpha;
    if (vKind > 2.5 && vKind < 3.5) {
      // Poeira: mancha macia, sem borda de quad.
      vec2 p = (vUv - 0.5) * 2.0;
      alpha *= smoothstep(1.0, 0.15, length(p));
    } else if (vKind > 3.5) {
      // Sulco: terra revolvida manchada, bordas desfazendo no chão.
      float clods = 0.82 + 0.18 * sin(vUv.x * 60.0 + vSeed * 40.0)
        * sin(vUv.y * 34.0 + vSeed * 17.0);
      color *= clods;
      float edge = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
      alpha *= 0.25 + edge * 0.75;
    } else if (vKind > 0.5) {
      // Broto: hastes finas afinando para a ponta.
      float stalks = 0.55 + 0.45 * sin(vUv.x * 90.0 + vSeed * 40.0);
      float taper = smoothstep(1.0, 0.5, abs(vUv.x - 0.5) * 2.0 + vUv.y * 0.6);
      alpha *= stalks * taper;
      color *= 0.85 + vUv.y * 0.3;
    } else {
      // Trama simples de esteira/selo: listras finas, sem estampa.
      float weave = 0.92 + 0.08 * sin(vUv.x * 90.0 + vSeed * 20.0)
        * sin(vUv.y * 70.0);
      color *= weave;
      float edge = smoothstep(0.0, 0.035, vUv.x) * smoothstep(1.0, 0.965, vUv.x)
        * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
      alpha *= 0.35 + edge * 0.65;
    }
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
  }
`

const CLOTH_KIND: Record<string, number> = {
  broto: 1,
  "poeira-terra": 3,
  "poeira-grao": 3,
  "sulco-aberto": 4,
  "sulco-coberto": 4,
}

export function ArcaValeSemeadura({
  intensity = 0,
  timeOfDay = 9,
  rainIntensity = 0,
  windIntensity,
  season = "primeiras-chuvas",
  seasonIntensity = 1,
  sowingProgress = 0.5,
  quality = "alta",
  seed,
  paused = false,
}: ArcaValeSemeaduraProps) {
  const layout = useMemo(
    () => buildSowingLayout(quality, seed),
    [quality, seed],
  )
  const state = sowingState({
    intensity,
    hour: timeOfDay,
    rainIntensity,
    windIntensity,
    season,
    seasonIntensity,
    sowingProgress,
  })
  const pieces = useMemo(
    () =>
      layout.pieces.filter((piece) => {
        if (piece.role === "poeira-terra") return state.dust > 0.01
        if (piece.stage === "sempre") return true
        const done = sowingRowDone(
          piece.group,
          layout.rows,
          state.sowingProgress,
        )
        return piece.stage === "depois" ? done : !done
      }),
    // state.dust entra como limiar; o valor fino vai no uniform.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, state.sowingProgress, state.dust > 0.01],
  )

  if (state.intensity <= 0 || state.fieldLevel <= 0.01) return null
  return (
    <PieceLayer
      name="Vale_Semeadura"
      pieces={pieces}
      sway={state.sproutSway}
      dust={state.dust}
      paused={paused}
      clothKind={CLOTH_KIND}
      vertexShader={CLOTH_VERTEX}
      fragmentShader={CLOTH_FRAGMENT}
      jarProfile={INTERIOR_JAR_PROFILE}
      jarSegments={INTERIOR_JAR_SEGMENTS}
    />
  )
}

export function ArcaInteriorEstoqueRacao({
  intensity = 0,
  phase = "aguas",
  timeOfDay = 7.5,
  rationProgress = 0.5,
  stockLevel = 0.65,
  quality = "alta",
  seed,
  paused = false,
}: ArcaInteriorEstoqueRacaoProps) {
  const layout = useMemo(
    () => buildStockRationLayout(quality, seed),
    [quality, seed],
  )
  const state = stockRationState({
    intensity,
    phase,
    hour: timeOfDay,
    rationProgress,
    stockLevel,
  })
  const pieces = useMemo(
    () =>
      layout.pieces.filter((piece) => {
        if (piece.threshold > state.stockLevel) return false
        if (piece.role === "poeira-grao") return state.dust > 0.01
        if (piece.stage === "sempre") return true
        const served = stockStationServed(
          piece.group,
          layout.stations,
          state.rationProgress,
        )
        return piece.stage === "depois" ? served : !served
      }),
    // state.dust entra como limiar; o valor fino vai no uniform.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, state.rationProgress, state.stockLevel, state.dust > 0.01],
  )

  if (state.intensity <= 0) return null
  return (
    <PieceLayer
      name="Interior_Estoque_Racao"
      pieces={pieces}
      sway={state.activity}
      dust={state.dust}
      paused={paused}
      clothKind={CLOTH_KIND}
      vertexShader={CLOTH_VERTEX}
      fragmentShader={CLOTH_FRAGMENT}
      jarProfile={INTERIOR_JAR_PROFILE}
      jarSegments={INTERIOR_JAR_SEGMENTS}
    />
  )
}
