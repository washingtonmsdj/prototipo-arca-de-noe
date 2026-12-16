import { useMemo } from "react"
import type { EnvironmentQuality, ValleySeason } from "./environment-config"
import {
  INTERIOR_JAR_PROFILE,
  INTERIOR_JAR_SEGMENTS,
  type VoyagePhase,
} from "./environment-interior-config"
import {
  buildDeepCleaningLayout,
  buildHarvestLayout,
  cleaningStationDone,
  deepCleaningState,
  harvestRowCut,
  harvestState,
  type CleaningHarvestPiece,
  type CleaningHarvestPieceKind,
} from "./environment-limpeza-colheita-config"
import { PieceLayer } from "./environment-shared"

/**
 * Rodada 20 — interior em dia de limpeza profunda das rondas e
 * vale em colheita. Componentes prontos para plugar, ainda NÃO
 * integrados na ArcaScene (arquivo de outra frente).
 *
 * `<ArcaInteriorLimpezaProfunda />`: estações da ronda do meio-dia
 * nas bordas do corredor dos três pavimentos — substrato velho e
 * cesto fechado de resíduo antes da passagem, cama nova e esteira
 * arejando depois, fardo de palha, pá de madeira e balde sempre à
 * mão (ANO-DENTRO §2.1/§6). Passagem central livre; gente é da
 * frente de personagens.
 *
 * `<ArcaValeColheita />`: campo de cevada/trigo a oeste da eira na
 * primavera (MUNDO §6) — espigas em pé balançando, fileiras
 * cortadas em restolho e feixes, cestos na cabeceira, sombra de
 * esteira com jarros de água. Inverno chuvoso não desenha nada.
 *
 * Padrão neutro travado nos dois: `intensity={0}` (o padrão) não
 * desenha nada e custa 0 draw calls. Orçamentos medidos em
 * deepCleaningBudget()/harvestBudget() e travados por teste: no
 * máximo 4 draw calls instanciados cada, 3 no shadow pass. Tudo
 * noCollision; CPU só avança um relógio por frame, `paused`
 * congela poeira e balanço.
 */

export interface ArcaInteriorLimpezaProfundaProps {
  /** Intensidade da camada 0-1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  phase?: VoyagePhase
  /** Hora do dia 0-24. Padrão 12,5h: ronda do meio-dia. */
  timeOfDay?: number
  /** Fração das estações já limpas 0-1. Padrão 0,5. */
  cleaningProgress?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

export interface ArcaValeColheitaProps {
  /** Intensidade da camada 0-1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Hora do dia 0-24. Padrão 10h: manhã de corte. */
  timeOfDay?: number
  rainIntensity?: number
  windIntensity?: number
  /** Estação do vale. Padrão "primavera": colheita. */
  season?: ValleySeason
  seasonIntensity?: number
  /** Fração das fileiras já cortadas 0-1. Padrão 0,45. */
  harvestProgress?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

const CLOTH_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec2 aSize;
  attribute vec4 aP; // tipo (0 tecido, 1 espiga, 2 restolho, 3 poeira), seed, alfa, inclinação X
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
    // Espiga e restolho balançam pela ponta, base ancorada no chão;
    // tecido comum ondula leve na borda; poeira deriva.
    float swayAmount = kind > 0.5 && kind < 1.5
      ? 0.11
      : kind > 1.5 && kind < 2.5
        ? 0.03
        : kind < 0.5
          ? 0.025
          : 0.0;
    float tip = kind < 2.5 ? uv.y : abs(uv.x - 0.5) + abs(uv.y - 0.5);
    local.z += sin(uTime * 1.9 + aP.y * 47.0 + uv.y * 2.0)
      * swayAmount * uSway * tip;
    local.x += sin(uTime * 1.3 + aP.y * 31.0) * swayAmount * 0.5 * uSway * tip;
    // Inclinação em torno de X (esteira/sombra inclinada, poeira deitada).
    float cx = cos(aP.w);
    float sx = sin(aP.w);
    local = vec3(local.x, local.y * cx - local.z * sx, local.y * sx + local.z * cx);
    // Rotação em torno de Y.
    float cy = cos(aRotationY);
    float sy = sin(aRotationY);
    local = vec3(local.x * cy + local.z * sy, local.y, -local.x * sy + local.z * cy);
    vec3 world = aPosition + local;
    if (kind > 2.5) {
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
    if (vKind > 2.5) {
      // Poeira: mancha macia, sem borda de quad.
      vec2 p = (vUv - 0.5) * 2.0;
      alpha *= smoothstep(1.0, 0.15, length(p));
    } else if (vKind > 0.5 && vKind < 2.5) {
      // Touceira: hastes verticais finas, mais densas na base e
      // afinando para a ponta com a espiga mais clara no topo.
      float stalks = 0.55 + 0.45 * sin(vUv.x * 110.0 + vSeed * 40.0);
      float taper = smoothstep(1.0, 0.55, abs(vUv.x - 0.5) * 2.0 + vUv.y * 0.55);
      alpha *= stalks * taper;
      color *= 0.82 + vUv.y * 0.34;
    } else {
      // Trama simples de esteira/linho: listras finas, sem estampa.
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
  "espiga-em-pe": 1,
  restolho: 2,
  "poeira-palha": 3,
  "poeira-debulha": 3,
}

export function ArcaInteriorLimpezaProfunda({
  intensity = 0,
  phase = "aguas",
  timeOfDay = 12.5,
  cleaningProgress = 0.5,
  quality = "alta",
  seed,
  paused = false,
}: ArcaInteriorLimpezaProfundaProps) {
  const layout = useMemo(
    () => buildDeepCleaningLayout(quality, seed),
    [quality, seed],
  )
  const state = deepCleaningState({
    intensity,
    phase,
    hour: timeOfDay,
    cleaningProgress,
  })
  const pieces = useMemo(
    () =>
      layout.pieces.filter((piece) => {
        if (piece.role === "poeira-palha") return state.dust > 0.01
        if (piece.stage === "sempre") return true
        const done = cleaningStationDone(
          piece.group,
          layout.stations,
          state.cleaningProgress,
        )
        return piece.stage === "depois" ? done : !done
      }),
    // state.dust entra como limiar; o valor fino vai no uniform.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, state.cleaningProgress, state.dust > 0.01],
  )

  if (state.intensity <= 0) return null
  return (
    <PieceLayer
      name="Interior_Limpeza_Profunda"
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

export function ArcaValeColheita({
  intensity = 0,
  timeOfDay = 10,
  rainIntensity = 0,
  windIntensity,
  season = "primavera",
  seasonIntensity = 1,
  harvestProgress = 0.45,
  quality = "alta",
  seed,
  paused = false,
}: ArcaValeColheitaProps) {
  const layout = useMemo(
    () => buildHarvestLayout(quality, seed),
    [quality, seed],
  )
  const state = harvestState({
    intensity,
    hour: timeOfDay,
    rainIntensity,
    windIntensity,
    season,
    seasonIntensity,
    harvestProgress,
  })
  const pieces = useMemo(
    () =>
      layout.pieces.filter((piece) => {
        if (piece.role === "poeira-debulha") return state.dust > 0.01
        if (piece.stage === "sempre") return true
        const cut = harvestRowCut(
          piece.group,
          layout.rows,
          state.harvestProgress,
        )
        return piece.stage === "depois" ? cut : !cut
      }),
    // state.dust entra como limiar; o valor fino vai no uniform.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, state.harvestProgress, state.dust > 0.01],
  )

  if (state.intensity <= 0 || state.fieldLevel <= 0.01) return null
  return (
    <PieceLayer
      name="Vale_Colheita"
      pieces={pieces}
      sway={state.grainSway}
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
