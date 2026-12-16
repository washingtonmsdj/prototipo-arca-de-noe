import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { AdditiveBlending, Color, DoubleSide, PointLight } from "three"
import type { EnvironmentQuality } from "./environment-config"
import type { VoyagePhase } from "./environment-interior-config"
import {
  ANIMAL_CLASS_PROFILES,
  buildInteriorVigilLayout,
  interiorVigilState,
} from "./environment-vigilia-config"
import { instancedQuad, useDisposable, useLayerClock, setInstancedAttributes, ShaderLayer } from "./environment-shared"

/**
 * Interior sonoro e vigília (rodada 16) — componente pronto para
 * plugar, ainda NÃO integrado na ArcaScene (arquivo de outra frente).
 *
 * Frentes de recinto se mexendo por classe de cuidado, ondulações
 * discretas do som/movimento e a lamparina de vigília percorrendo os
 * pavimentos à noite (ver environment-vigilia-config). Cada camada é
 * um único mesh instanciado animado no shader; a CPU só avança um
 * relógio por frame e `paused` congela tudo.
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha nada
 * e custa 0 draw calls — plugar sem passar a prop não muda o interior
 * das rodadas 1-15. Orçamento medido em interiorVigilBudget() e
 * travado por teste: no máximo 3 draw calls, 0 no shadow pass e 1
 * luz pontual montada com a camada (apagada de dia, sem recompilar
 * material no crepúsculo). Tudo noCollision —
 * apresentação; quem decide fase/hora é o gameplay, e os animais em
 * si continuam sendo da frente deles.
 */

export interface ArcaVigiliaProps {
  /** Intensidade da camada 0-1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Fase da viagem (Gn 7-8). Padrão "aguas": deriva. */
  phase?: VoyagePhase
  /** Hora do dia 0-24. Padrão 22h: a vigília é noturna. */
  timeOfDay?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
  /**
   * Mantém só a luz pontual montada (apagada) com intensidade 0:
   * montar/desmontar a luz na selagem/saída mudaria a contagem de
   * luzes e recompilaria todo material standard na passagem.
   * Sem a prop, intensidade 0 segue neutro exato (nada monta).
   */
  keepLight?: boolean
}

const FRONT_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec2 aSize;
  attribute vec4 aP; // atividade, ritmo Hz, amplitude, seed
  attribute vec3 aColor;
  attribute float aSide;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vActivity;
  varying float vSeed;
  varying float vShift;
  void main() {
    vUv = uv;
    vColor = aColor;
    vActivity = aP.x;
    vSeed = aP.w;
    // Rajadas lentas: mexe, para e mexe de novo (mesma conta de
    // enclosureMotionAt no contrato puro).
    float burst = 0.35 + 0.65 * max(0.0, sin(uTime * 0.23 + aP.w * 39.7));
    float sway = sin(uTime * aP.y * 6.28318 + aP.w * 61.3)
      * aP.z * aP.x * burst;
    vShift = sway;
    vec3 world = aPosition;
    world.x += position.x * aSize.x + sway;
    world.y += position.y * aSize.y;
    // A frente empurra de leve para o corredor e volta.
    world.z += -aSide * abs(sway) * 0.7;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`

const FRONT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vActivity;
  varying float vSeed;
  varying float vShift;
  void main() {
    // Ripas da divisória deslocando com o movimento: a frente lê como
    // madeira/cama mexendo atrás da grade, não como painel aceso.
    float slats = 0.5 + 0.5 * sin((vUv.x + vShift * 2.4) * 44.0 + vSeed * 17.0);
    float rails = smoothstep(0.04, 0.0, abs(vUv.y - 0.32))
      + smoothstep(0.04, 0.0, abs(vUv.y - 0.72));
    float edge = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x)
      * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
    float alpha = edge * (0.05 + vActivity * 0.16) * (0.55 + slats * 0.3 + rails * 0.35);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`

const RIPPLE_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec2 aSize;
  attribute vec4 aP; // alfa sonoro, ritmo Hz, seed, lado
  uniform float uTime;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vRhythm;
  void main() {
    vUv = uv;
    vAlpha = aP.x;
    vSeed = aP.z;
    vRhythm = aP.y;
    vec3 world = aPosition;
    world.x += position.x * aSize.x;
    world.y += position.y * aSize.y;
    // Ondulação mora um passo para dentro do corredor, sem cruzar a
    // passagem da ronda.
    world.z += -aP.w * 0.42;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`

const RIPPLE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vRhythm;
  void main() {
    // Arcos baixos expandindo da frente: ar/poeira deslocados pelo
    // som e pelo movimento, sem nota musical nem ícone.
    vec2 p = vec2((vUv.x - 0.5) * 2.0, (vUv.y - 0.28) * 1.7);
    float d = length(p);
    float wave = fract(d * 1.15 - uTime * (0.16 + vRhythm * 0.14) + vSeed);
    float ring = smoothstep(0.0, 0.18, wave) * smoothstep(0.55, 0.2, wave);
    float falloff = smoothstep(1.15, 0.15, d);
    float alpha = ring * falloff * vAlpha * uStrength * 0.16;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vec3(0.92, 0.82, 0.62), alpha);
  }
`

const HALO_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vFlicker;
  void main() {
    vUv = uv;
    // Tremulação de chama de óleo abrigada, amplitude pequena.
    vFlicker = 0.93
      + 0.04 * sin(uTime * 10.7)
      + 0.03 * sin(uTime * 23.9 + 1.7);
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * 1.35;
    gl_Position = projectionMatrix * mv;
  }
`

const HALO_FRAGMENT = /* glsl */ `
  uniform float uBrightness;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vFlicker;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float halo = smoothstep(1.0, 0.0, d);
    float core = smoothstep(0.3, 0.0, d);
    float alpha = (halo * halo * 0.5 + core * 0.85)
      * uBrightness * vFlicker;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

export function ArcaVigiliaInterior({
  intensity = 0,
  phase = "aguas",
  timeOfDay = 22,
  quality = "alta",
  seed,
  paused = false,
  keepLight = false,
}: ArcaVigiliaProps) {
  const layout = useMemo(() => buildInteriorVigilLayout(quality, seed), [quality, seed])
  const state = interiorVigilState({ intensity, phase, hour: timeOfDay })
  const activityKey = Object.values(state.activity)
    .map((value) => value.toFixed(3))
    .join(",")

  const frontGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.fronts.length)
      const n = layout.fronts.length
      const position = new Float32Array(n * 3)
      const size = new Float32Array(n * 2)
      const params = new Float32Array(n * 4)
      const color = new Float32Array(n * 3)
      const side = new Float32Array(n)
      const tint = new Color()
      layout.fronts.forEach((front, i) => {
        const profile = ANIMAL_CLASS_PROFILES[front.careClass]
        position.set(front.position, i * 3)
        size.set(front.size, i * 2)
        params.set(
          [state.activity[front.careClass], profile.rhythmHz, profile.amplitude, front.seed],
          i * 4,
        )
        tint.set(profile.color)
        color.set([tint.r, tint.g, tint.b], i * 3)
        side[i] = front.side
      })
      setInstancedAttributes(geometry, [["aPosition", position, 3], ["aSize", size, 2], ["aP", params, 4], ["aColor", color, 3], ["aSide", side, 1]])
      return geometry
      // activityKey resume state.activity (rebuild só quando muda de fato).
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [layout, activityKey]),
  )
  const rippleGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.fronts.length)
      const n = layout.fronts.length
      const position = new Float32Array(n * 3)
      const size = new Float32Array(n * 2)
      const params = new Float32Array(n * 4)
      layout.fronts.forEach((front, i) => {
        const profile = ANIMAL_CLASS_PROFILES[front.careClass]
        position.set(front.position, i * 3)
        size.set([front.size[0] * 1.15, front.size[1] * 1.25], i * 2)
        params.set(
          [state.activity[front.careClass] * profile.soundWeight, profile.rhythmHz, front.seed, front.side],
          i * 4,
        )
      })
      setInstancedAttributes(geometry, [["aPosition", position, 3], ["aSize", size, 2], ["aP", params, 4]])
      return geometry
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [layout, activityKey]),
  )

  const frontUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const rippleUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uStrength: { value: 0 } }),
    [],
  )
  const haloUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBrightness: { value: 0 },
      uColor: { value: new Color("#ffb45e") },
    }),
    [],
  )
  useEffect(() => {
    rippleUniforms.uStrength.value = state.ripples
    haloUniforms.uBrightness.value = state.vigilLight
    haloUniforms.uColor.value.set(state.lampColor)
  }, [state.ripples, state.vigilLight, state.lampColor, rippleUniforms, haloUniforms])

  const timeRef = useLayerClock(paused, frontUniforms, rippleUniforms, haloUniforms)
  const vigilLightRef = useRef<PointLight>(null)
  useFrame(() => {
    if (vigilLightRef.current && !paused) {
      const t = timeRef.current
      vigilLightRef.current.intensity =
        state.vigilLight *
        55 *
        (0.93 + 0.04 * Math.sin(t * 10.7) + 0.03 * Math.sin(t * 23.9 + 1.7))
    }
  })

  if (state.intensity <= 0) {
    // Fora da viagem com keepLight: só a luz apagada, na mesma
    // posição/distância/decay da camada ligada — a contagem de
    // luzes não muda na selagem nem na saída, e nenhum draw call
    // visual nasce (frentes/ondulações/halo seguem só na viagem).
    if (!keepLight) return null
    return (
      <group position={state.vigilPosition}>
        <pointLight
          ref={vigilLightRef}
          name="Interior_Luz_Vigilia"
          intensity={0}
          distance={17}
          decay={1.7}
          color={state.lampColor}
        />
      </group>
    )
  }
  return (
    <group name="Interior_Vigilia">
      <ShaderLayer
        name="Interior_Frentes_Recintos"
        geometry={frontGeometry}
        uniforms={frontUniforms}
        vertex={FRONT_VERTEX}
        fragment={FRONT_FRAGMENT}
        renderOrder={4}
        side={DoubleSide}
      />
      {state.ripples > 0.01 && (
        <ShaderLayer
          name="Interior_Som_Visual"
          geometry={rippleGeometry}
          uniforms={rippleUniforms}
          vertex={RIPPLE_VERTEX}
          fragment={RIPPLE_FRAGMENT}
          renderOrder={5}
          blending={AdditiveBlending}
          side={DoubleSide}
        />
      )}
      {/* Luz sempre montada com a camada ligada (intensidade 0 de
          dia, tremulação no useFrame): nascer/morrer no crepúsculo
          mudaria a contagem de luzes e recompilaria todo material
          standard no meio da viagem — mesma régua das luzes de
          pavimento do interior. Só o halo some de dia. */}
      <group position={state.vigilPosition}>
        <pointLight
          ref={vigilLightRef}
          name="Interior_Luz_Vigilia"
          intensity={state.vigilLight * 55}
          distance={17}
          decay={1.7}
          color={state.lampColor}
        />
        {state.vigilLight > 0.01 && (
          <mesh
            name="Interior_Lamparina_Vigilia"
            userData={{ noCollision: true }}
            renderOrder={8}
            frustumCulled={false}
          >
            <planeGeometry args={[1, 1]} />
            <shaderMaterial
              uniforms={haloUniforms}
              vertexShader={HALO_VERTEX}
              fragmentShader={HALO_FRAGMENT}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
        )}
      </group>
    </group>
  )
}
