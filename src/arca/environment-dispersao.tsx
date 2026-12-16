import { useEffect, useMemo } from "react"
import { Color, DoubleSide } from "three"
import type { EnvironmentQuality } from "./environment-config"
import type { PousoPhase } from "./environment-pouso-config"
import {
  buildDispersalAgents,
  buildDispersalMarks,
  DISPERSAL_CLASS_PROFILES,
  dispersalState,
} from "./environment-dispersao-config"
import { instancedQuad, useDisposable, useLayerClock, setInstancedAttributes, ShaderLayer } from "./environment-shared"

/**
 * Vale pós-saída: dispersão visual e trilhas novas (rodada 17) —
 * componente pronto para plugar sobre o cenário do pouso, ainda NÃO
 * integrado na ArcaScene (arquivo de outra frente).
 *
 * Silhuetas distantes das levas partindo do pé da rampa na ordem de
 * DEPOIS-DA-SAIDA §3.2.1 (aves primeiro, carnívoros por último,
 * rebanho limpo ficando perto do curral) e marcas novas no chão —
 * trilha de capim pisado, pegada na lama, pena caída e ninho vazio —
 * que nascem quando a leva passa e desbotam conforme a terra seca.
 * Presença selvagem decrescente: sem radar, sem marcador de coleção,
 * sem predação encenada. Não duplica os animais da frente deles nem
 * o corvo/pomba dos beats; quem decide fase/progresso é o gameplay.
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha nada
 * e custa 0 draw calls — plugar sem passar a prop não muda o pouso
 * das rodadas 1–16. Orçamento medido em dispersalBudget() e travado
 * por teste: no máximo 2 draw calls, 0 no shadow pass, 2 tris por
 * instância. Cada camada é um mesh instanciado animado no shader; a
 * CPU só avança um relógio por frame e `paused` congela tudo. Tudo
 * noCollision — apresentação.
 */

export interface ArcaDispersaoProps {
  /** Intensidade da camada 0–1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Fase do pouso (Gn 8:17–20). Padrão "saida". */
  phase?: PousoPhase
  /** Progresso da dispersão 0–1; padrão deriva da fase. */
  progress?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

const AGENT_VERTEX = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aControl;
  attribute vec3 aEnd;
  attribute vec4 aP; // início da viagem, offset, ritmo, seed
  attribute vec4 aShape; // altura, voo 0/1, presença, —
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uProgress;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vPresence;
  varying float vFlight;
  varying float vSeed;
  varying float vSpeed;
  void main() {
    vUv = uv;
    vColor = aColor;
    vPresence = aShape.z;
    vFlight = aShape.y;
    vSeed = aP.w;
    vSpeed = aP.z;
    // Mesma conta de dispersalAgentPositionAt no contrato puro.
    float span = max(0.001, 1.0 - aP.x);
    float travelled = clamp(
      (uProgress - aP.x) / span + (aP.y - 0.5) * 0.14, 0.0, 1.0);
    float t = travelled * travelled * (3.0 - 2.0 * travelled);
    float u = 1.0 - t;
    vec3 center = u * u * aStart + 2.0 * u * t * aControl + t * t * aEnd;
    center.y += sin(uTime * aP.z * 2.4 + aP.w * 43.7)
      * mix(0.07, 0.55, aShape.y);
    vec4 mv = modelViewMatrix * vec4(center, 1.0);
    // Silhueta distante em billboard: lê de longe, não compete com
    // os animais modelados da frente deles.
    mv.xy += position.xy * vec2(aShape.x * 1.7, aShape.x);
    gl_Position = projectionMatrix * mv;
  }
`

const AGENT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vPresence;
  varying float vFlight;
  varying float vSeed;
  varying float vSpeed;
  float ellipse(vec2 p, vec2 center, vec2 radii) {
    vec2 d = (p - center) / radii;
    return smoothstep(1.0, 0.82, dot(d, d));
  }
  void main() {
    vec2 p = vUv;
    // Corpo e cabeça: leitura mínima de animal ao longe.
    float body = ellipse(p, vec2(0.46, 0.52), vec2(0.34, 0.2));
    float head = ellipse(p, vec2(0.8, 0.66), vec2(0.11, 0.13));
    float shape = max(body, head);
    if (vFlight > 0.5) {
      // Asas batendo: duas lâminas que sobem e descem no ritmo.
      float flap = sin(uTime * vSpeed * 7.0 + vSeed * 31.0) * 0.16;
      float wingL = ellipse(p, vec2(0.3, 0.62 + flap), vec2(0.3, 0.07));
      float wingR = ellipse(p, vec2(0.62, 0.62 - flap * 0.6), vec2(0.26, 0.06));
      shape = max(shape, max(wingL, wingR) * 0.9);
    } else {
      // Pernas em passo alternado, só o suficiente para não flutuar.
      float step = sin(uTime * vSpeed * 5.2 + vSeed * 47.0) * 0.05;
      float legA = ellipse(p, vec2(0.3 + step, 0.2), vec2(0.045, 0.2));
      float legB = ellipse(p, vec2(0.62 - step, 0.2), vec2(0.045, 0.2));
      shape = max(shape, max(legA, legB));
    }
    float alpha = shape * vPresence * uIntensity * 0.88;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`

const MARK_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec2 aSize;
  attribute vec4 aP; // rumo, alfa máximo, reveal, tipo
  attribute vec3 aColor;
  uniform float uProgress;
  uniform float uFreshness;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  void main() {
    vUv = uv;
    vColor = aColor;
    vKind = aP.w;
    // Mesma conta de dispersalMarkAlphaAt no contrato puro.
    float born = clamp((uProgress - aP.z) / 0.06, 0.0, 1.0);
    born = born * born * (3.0 - 2.0 * born);
    vAlpha = aP.y * born * uFreshness;
    float c = cos(aP.x);
    float s = sin(aP.x);
    vec2 local = position.xy * aSize;
    vec3 world = aPosition + vec3(
      local.x * c - local.y * s, 0.0, local.x * s + local.y * c);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`

const MARK_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float shape = smoothstep(1.0, 0.35, d);
    if (vKind < 0.5) {
      // Trilha: capim pisado em faixa com fios ao longo do rumo.
      float strands = 0.55 + 0.45 * sin(vUv.y * 46.0);
      shape *= smoothstep(1.0, 0.15, abs(p.y)) * strands;
    } else if (vKind < 1.5) {
      // Pegada: almofada e dedos, sem sola moderna.
      float pad = smoothstep(0.62, 0.3, length(p - vec2(-0.18, 0.0)));
      float toes = smoothstep(0.34, 0.14, length(p - vec2(0.42, 0.34)))
        + smoothstep(0.34, 0.14, length(p - vec2(0.52, 0.0)))
        + smoothstep(0.34, 0.14, length(p - vec2(0.42, -0.34)));
      shape = clamp(pad + toes, 0.0, 1.0);
    } else if (vKind < 2.5) {
      // Pena caída: haste central e barbas suaves.
      float shaft = smoothstep(0.09, 0.02, abs(p.y));
      float barbs = smoothstep(0.85, 0.1, abs(p.y) + abs(p.x) * 0.55);
      shape = clamp(shaft + barbs * 0.55, 0.0, 1.0)
        * smoothstep(1.0, 0.55, abs(p.x));
    } else {
      // Ninho vazio: anel de palha, centro oco — quem morava partiu.
      shape = smoothstep(0.16, 0.05, abs(d - 0.62));
    }
    float alpha = shape * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`

const MARK_KIND_INDEX = { trilha: 0, pegada: 1, pena: 2, ninho: 3 } as const

export function ArcaDispersaoPosSaida({
  intensity = 0,
  phase = "saida",
  progress,
  quality = "alta",
  seed,
  paused = false,
}: ArcaDispersaoProps) {
  const agents = useMemo(() => buildDispersalAgents(quality, seed), [quality, seed])
  const marks = useMemo(() => buildDispersalMarks(quality, seed), [quality, seed])
  const state = dispersalState({ intensity, phase, progress })
  const presenceKey = Object.values(state.presence)
    .map((value) => value.toFixed(3))
    .join(",")

  const agentGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(agents.length)
      const n = agents.length
      const start = new Float32Array(n * 3)
      const control = new Float32Array(n * 3)
      const end = new Float32Array(n * 3)
      const params = new Float32Array(n * 4)
      const shape = new Float32Array(n * 4)
      const color = new Float32Array(n * 3)
      const tint = new Color()
      agents.forEach((agent, i) => {
        const profile = DISPERSAL_CLASS_PROFILES[agent.dispersalClass]
        start.set(agent.start, i * 3)
        control.set(agent.control, i * 3)
        end.set(agent.end, i * 3)
        params.set(
          [
            agent.dispersalClass === "rebanho-limpo"
              ? 0.3
              : Math.min(profile.departure, 0.92),
            agent.offset,
            agent.speed,
            agent.seed,
          ],
          i * 4,
        )
        shape.set(
          [profile.silhouetteHeight, profile.flight, state.presence[agent.dispersalClass], 0],
          i * 4,
        )
        tint.set(profile.color)
        color.set([tint.r, tint.g, tint.b], i * 3)
      })
      setInstancedAttributes(geometry, [["aStart", start, 3], ["aControl", control, 3], ["aEnd", end, 3], ["aP", params, 4], ["aShape", shape, 4], ["aColor", color, 3]])
      return geometry
      // presenceKey resume state.presence (rebuild só quando muda de fato).
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [agents, presenceKey]),
  )

  const markGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(marks.length)
      const n = marks.length
      const position = new Float32Array(n * 3)
      const size = new Float32Array(n * 2)
      const params = new Float32Array(n * 4)
      const color = new Float32Array(n * 3)
      const tint = new Color()
      marks.forEach((mark, i) => {
        position.set(mark.position, i * 3)
        size.set(mark.size, i * 2)
        params.set([mark.heading, mark.alpha, mark.reveal, MARK_KIND_INDEX[mark.kind]], i * 4)
        tint.set(mark.color)
        color.set([tint.r, tint.g, tint.b], i * 3)
      })
      setInstancedAttributes(geometry, [["aPosition", position, 3], ["aSize", size, 2], ["aP", params, 4], ["aColor", color, 3]])
      return geometry
    }, [marks]),
  )

  const agentUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uIntensity: { value: 0 },
    }),
    [],
  )
  const markUniforms = useMemo(
    () => ({ uProgress: { value: 0 }, uFreshness: { value: 0 } }),
    [],
  )
  useEffect(() => {
    agentUniforms.uProgress.value = state.progress
    agentUniforms.uIntensity.value = state.silhouettes
    markUniforms.uProgress.value = state.progress
    markUniforms.uFreshness.value = state.trailFreshness
  }, [state.progress, state.silhouettes, state.trailFreshness, agentUniforms, markUniforms])

  useLayerClock(paused, agentUniforms)

  if (state.intensity <= 0) return null
  return (
    <group name="Vale_Pos_Saida_Dispersao">
      <ShaderLayer
        name="Dispersao_Trilhas_Novas"
        geometry={markGeometry}
        uniforms={markUniforms}
        vertex={MARK_VERTEX}
        fragment={MARK_FRAGMENT}
        renderOrder={2}
        polygonOffsetFactor={-2}
      />
      <ShaderLayer
        name="Dispersao_Levas"
        geometry={agentGeometry}
        uniforms={agentUniforms}
        vertex={AGENT_VERTEX}
        fragment={AGENT_FRAGMENT}
        renderOrder={3}
        side={DoubleSide}
      />
    </group>
  )
}
