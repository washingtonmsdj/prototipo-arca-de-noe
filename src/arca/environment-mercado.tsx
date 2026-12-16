import { useMemo } from "react"
import type { EnvironmentQuality, ValleySeason } from "./environment-config"
import { JAR_PROFILE, JAR_SEGMENTS } from "./environment-canteiro-config"
import {
  buildMarketLayout,
  marketDayState,
  openMarketStalls,
  type MarketPiece,
  type MarketPieceKind,
} from "./environment-mercado-config"
import { PieceLayer } from "./environment-shared"

/**
 * Vale em dia de mercado/escambo (rodada 19) — componente pronto
 * para plugar, ainda NÃO integrado na ArcaScene (arquivo de outra
 * frente).
 *
 * Duas fileiras de bancas de esteira e toldo na rua aberta entre o
 * poço e a aldeia, mercadoria em espécie dos ofícios (grão, óleo,
 * lã/linho, bronze, cestos, olaria), medida de grão e pesos de pedra
 * — sem moeda, templo, guarda, vinho ou carne (MUNDO §2.2, OFICIOS
 * §13; ver environment-mercado-config). Gente é da frente de
 * personagens; aqui só o cenário da troca. Quem decide o dia, a hora
 * e a estação é o gameplay/integração.
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha nada
 * e custa 0 draw calls — plugar sem passar a prop não muda o vale
 * das rodadas 1-18. À noite as bancas desmontam e nada desenha.
 * Orçamento medido em marketBudget() e travado por teste: no máximo
 * 4 draw calls instanciados, 3 no shadow pass. Tudo noCollision.
 */

export interface ArcaMercadoProps {
  /** Intensidade da camada 0-1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Hora do dia 0-24. Padrão 9,5h: manhã de troca. */
  timeOfDay?: number
  /** Chuva 0-1: rua esvazia, poeira apaga. */
  rainIntensity?: number
  /** Vento explícito 0-1 para os toldos; sem prop, brisa mínima de dia. */
  windIntensity?: number
  /** Estação do vale. Padrão "neutra". */
  season?: ValleySeason
  /** Intensidade da estação 0-1. Padrão 1; 0 = neutra. */
  seasonIntensity?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

const CLOTH_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec2 aSize;
  attribute vec4 aP; // tipo (0 esteira, 1 toldo, 2 pano, 3 poeira), seed, alfa, inclinação X
  attribute float aRotationY;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uFlutter;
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
    // Balanço do tecido: toldo e pano ondulam na borda livre; esteira
    // fica no chão e poeira deriva em vez de ondular.
    float freeEdge = kind > 1.5 && kind < 2.5
      ? (0.5 - uv.y)
      : abs(uv.x - 0.5) + abs(uv.y - 0.5);
    float flutter = (kind > 0.5 && kind < 2.5)
      ? sin(uTime * 2.6 + aP.y * 41.0 + uv.x * 5.0 + uv.y * 3.0)
        * 0.07 * uFlutter * freeEdge
      : 0.0;
    local.z += flutter;
    // Inclinação em torno de X (esteira/poeira deitada, toldo inclinado).
    float cx = cos(aP.w);
    float sx = sin(aP.w);
    local = vec3(local.x, local.y * cx - local.z * sx, local.y * sx + local.z * cx);
    // Rotação em torno de Y (fileira sul olha para o norte).
    float cy = cos(aRotationY);
    float sy = sin(aRotationY);
    local = vec3(local.x * cy + local.z * sy, local.y, -local.x * sy + local.z * cy);
    vec3 world = aPosition + local;
    if (kind > 2.5) {
      // Poeira da rua: deriva lenta ao longo da rua, sem sair dela.
      world.x += sin(uTime * 0.11 + aP.y * 53.0) * 1.6;
      world.z += cos(uTime * 0.09 + aP.y * 37.0) * 0.7;
      world.y += sin(uTime * 0.35 + aP.y * 71.0) * 0.08;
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
    } else {
      // Trama simples de pelo de cabra/linho/junco: listras finas e
      // remendo ocasional, sem estampa moderna.
      float weave = 0.92 + 0.08 * sin(vUv.x * 90.0 + vSeed * 20.0)
        * sin(vUv.y * 70.0);
      float stripe = smoothstep(0.46, 0.5, abs(fract(vUv.x * 3.0 + vSeed) - 0.5));
      color *= weave * (0.94 + stripe * 0.06);
      float edge = smoothstep(0.0, 0.035, vUv.x) * smoothstep(1.0, 0.965, vUv.x)
        * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
      alpha *= 0.35 + edge * 0.65;
    }
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
  }
`

const CLOTH_KIND: Record<string, number> = {
  esteira: 0,
  toldo: 1,
  "pano-pendurado": 2,
  "poeira-rua": 3,
}

export function ArcaMercadoEscambo({
  intensity = 0,
  timeOfDay = 9.5,
  rainIntensity = 0,
  windIntensity,
  season = "neutra",
  seasonIntensity = 1,
  quality = "alta",
  seed,
  paused = false,
}: ArcaMercadoProps) {
  const layout = useMemo(() => buildMarketLayout(quality, seed), [quality, seed])
  const state = marketDayState({
    intensity,
    hour: timeOfDay,
    rainIntensity,
    windIntensity,
    season,
    seasonIntensity,
  })
  const openStalls = openMarketStalls(layout, state.stallsOpen)
  const openKey = [...openStalls].sort((a, b) => a - b).join(",")

  const visible = useMemo(() => {
    const open = new Set(openKey === "" ? [] : openKey.split(",").map(Number))
    return layout.pieces.filter((piece) =>
      piece.role === "poeira-rua"
        ? state.dust > 0.01
        : open.has(piece.stall),
    )
    // state.dust entra como limiar; o valor fino vai no uniform.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, openKey, state.dust > 0.01])

  if (state.intensity <= 0 || state.stallsOpen <= 0) return null

  return (
    <PieceLayer
      name="Vale_Mercado_Escambo"
      pieces={visible}
      clothKind={CLOTH_KIND}
      vertexShader={CLOTH_VERTEX}
      fragmentShader={CLOTH_FRAGMENT}
      sway={state.canopyFlutter}
      dust={state.dust}
      paused={paused}
      jarProfile={JAR_PROFILE}
      jarSegments={JAR_SEGMENTS}
      names={{
        solido: "Mercado_Postes_Caixas_Pesos",
        monte: "Mercado_Montes",
        jarro: "Mercado_Jarros_Cestos",
        tecido: "Mercado_Toldos_Esteiras_Poeira",
      }}
    />
  )
}
