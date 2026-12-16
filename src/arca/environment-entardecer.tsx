import { useEffect, useMemo } from "react"
import { AdditiveBlending, Color, Vector2 } from "three"
import type { EnvironmentQuality } from "./environment-config"
import {
  buildSunsetLayout,
  LAMP_EXTINGUISH_END,
  LAMP_EXTINGUISH_START,
  LAMP_IGNITE_END,
  LAMP_IGNITE_START,
  sunsetState,
} from "./environment-entardecer-config"
import { instancedQuad, useDisposable, useLayerClock, setInstancedAttributes, ShaderLayer } from "./environment-shared"

/**
 * Entardecer no canteiro (rodada 15) — componente pronto para
 * plugar, ainda NÃO integrado na ArcaScene (arquivo de outra frente).
 *
 * Sombras longas declaradas no piso do canteiro (decalque alongado
 * na direção oposta ao sol, comprimento com teto — ver
 * environment-entardecer-config) e lamparinas da aldeia acendendo
 * uma a uma conforme escurece: halo aditivo com tremulação de chama
 * de óleo + poça de luz quente no chão, cada camada um único mesh
 * instanciado. A CPU só avança um relógio por frame; `paused`
 * congela a tremulação.
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha
 * nada e custa 0 draw calls — plugar sem passar a prop não muda a
 * cena das rodadas 1–14. Camada sem força na hora (sombra ao
 * meio-dia, lamparina de manhã) também não é desenhada. Orçamento
 * medido em environmentSunsetBudget() e travado por teste: no
 * máximo 3 draw calls, 0 no shadow pass. Tudo noCollision —
 * apresentação; quem decide a hora é o gameplay.
 */

export interface ArcaEntardecerProps {
  /** Intensidade da camada 0–1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Hora do dia 0–24. Padrão 10h, como o ambiente. */
  timeOfDay?: number
  /** Chuva 0–1: céu fechado apaga a sombra longa, amortece a chama. */
  rainIntensity?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

/** Cota do decalque: acima das trilhas (-0,23), abaixo das poças. */
const SHADOW_Y = -0.16
/** Cota da poça de luz: logo acima da sombra longa. */
const POOL_Y = -0.13
const GROUND_Y = -0.3

const SHADOW_VERTEX = /* glsl */ `
  attribute vec2 aCenter;
  attribute vec2 aSize; // largura, altura do volume
  attribute vec2 aP; // alpha, seed
  uniform vec2 uDirection;
  uniform float uLengthFactor;
  uniform float uY;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    vUv = uv;
    vSeed = aP.y;
    vAlpha = aP.x;
    float along = position.x + 0.5; // 0 na base do volume, 1 na ponta
    float length = aSize.y * uLengthFactor;
    vec2 perp = vec2(-uDirection.y, uDirection.x);
    // A penumbra alarga conforme a sombra se afasta do volume.
    float width = aSize.x * (1.0 + along * 0.4);
    vec2 ground = aCenter
      + uDirection * (along * length)
      + perp * (position.z * width);
    vec3 world = vec3(ground.x, uY, ground.y);
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const SHADOW_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    // Borda lateral macia com irregularidade leve, ponta dissolvendo:
    // sombra de fim de tarde não tem contorno de régua.
    float wobble = 0.06 * sin(vUv.x * 9.0 + vSeed * 41.0);
    float across = smoothstep(0.0, 0.3 + wobble, vUv.y)
      * smoothstep(1.0, 0.7 - wobble, vUv.y);
    float along = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.35, vUv.x);
    float fogFade = 1.0 - smoothstep(240.0, 480.0, vDist);
    float alpha = across * along * vAlpha * uStrength * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

/**
 * Brilho individual da lamparina, mesma conta de lampBrightnessAt
 * no contrato puro: acende em rampa a partir do seu horário, fica
 * acesa na noite, apaga em rampa no amanhecer.
 */
const LAMP_LIT_GLSL = /* glsl */ `
  float lampLit(float igniteHour, float hour) {
    if (hour >= ${LAMP_IGNITE_START.toFixed(2)}) {
      return smoothstep(igniteHour, igniteHour + 0.35, hour);
    }
    if (hour <= ${LAMP_EXTINGUISH_START.toFixed(2)}) return 1.0;
    if (hour < ${LAMP_EXTINGUISH_END.toFixed(2)}) {
      float order = (igniteHour - ${LAMP_IGNITE_START.toFixed(2)})
        / ${(LAMP_IGNITE_END - LAMP_IGNITE_START).toFixed(2)};
      float offAt = ${LAMP_EXTINGUISH_START.toFixed(2)} + order
        * ${(LAMP_EXTINGUISH_END - LAMP_EXTINGUISH_START - 0.3).toFixed(2)};
      return 1.0 - smoothstep(offAt, offAt + 0.3, hour);
    }
    return 0.0;
  }
`

const HALO_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec4 aP; // tamanho do halo, hora de acender, alpha, seed
  uniform float uTime;
  uniform float uHour;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vDist;
  ${LAMP_LIT_GLSL}
  void main() {
    vUv = uv;
    float lit = lampLit(aP.y, uHour);
    // Tremulação de chama de óleo: duas frequências desencontradas,
    // amplitude pequena — lamparina abrigada, não tocha ao vento.
    float flicker = 0.92
      + 0.05 * sin(uTime * 11.0 + aP.w * 61.0)
      + 0.03 * sin(uTime * 23.0 - aP.w * 37.0);
    vAlpha = aP.z * lit * flicker;
    vec4 mv = modelViewMatrix * vec4(aPosition, 1.0);
    mv.xy += position.xy * aP.x * (0.7 + 0.3 * lit);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const HALO_FRAGMENT = /* glsl */ `
  uniform float uBrightness;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vDist;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    // Núcleo quente pequeno dentro do halo macio.
    float halo = smoothstep(1.0, 0.0, d);
    float core = smoothstep(0.32, 0.0, d);
    float fogFade = 1.0 - smoothstep(200.0, 440.0, vDist);
    float alpha = (halo * halo * 0.55 + core * 0.8)
      * vAlpha * uBrightness * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

const POOL_VERTEX = /* glsl */ `
  attribute vec2 aCenter;
  attribute vec4 aP; // raio, hora de acender, alpha, seed
  uniform float uTime;
  uniform float uHour;
  uniform float uY;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vDist;
  ${LAMP_LIT_GLSL}
  void main() {
    vUv = uv;
    float lit = lampLit(aP.y, uHour);
    float flicker = 0.95 + 0.05 * sin(uTime * 9.0 + aP.w * 53.0);
    vAlpha = aP.z * lit * flicker;
    vec3 world = vec3(
      aCenter.x + position.x * 2.0 * aP.x,
      uY,
      aCenter.y + position.z * 2.0 * aP.x
    );
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const POOL_FRAGMENT = /* glsl */ `
  uniform float uBrightness;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vDist;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float shape = smoothstep(1.0, 0.15, d);
    float fogFade = 1.0 - smoothstep(200.0, 440.0, vDist);
    float alpha = shape * shape * 0.34 * vAlpha * uBrightness * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

// Referência para a integração: cota do piso da aldeia/canteiro.
export const SUNSET_GROUND_Y = GROUND_Y

export function ArcaEntardecer({
  intensity = 0,
  timeOfDay = 10,
  rainIntensity = 0,
  quality = "alta",
  seed,
  paused = false,
}: ArcaEntardecerProps) {
  const layout = useMemo(() => buildSunsetLayout(quality, seed), [quality, seed])
  const state = sunsetState({ intensity, hour: timeOfDay, rainIntensity })

  const shadowGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.casters.length, true)
      const n = layout.casters.length
      const center = new Float32Array(n * 2)
      const size = new Float32Array(n * 2)
      const params = new Float32Array(n * 2)
      layout.casters.forEach((caster, i) => {
        center.set(caster.center, i * 2)
        size.set([caster.width, caster.height], i * 2)
        params.set([caster.alpha, caster.seed], i * 2)
      })
      setInstancedAttributes(geometry, [["aCenter", center, 2], ["aSize", size, 2], ["aP", params, 2]])
      return geometry
    }, [layout]),
  )
  const haloGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.lamps.length)
      const n = layout.lamps.length
      const position = new Float32Array(n * 3)
      const params = new Float32Array(n * 4)
      layout.lamps.forEach((lamp, i) => {
        position.set(lamp.position, i * 3)
        params.set([lamp.haloSize, lamp.igniteHour, lamp.alpha, lamp.seed], i * 4)
      })
      setInstancedAttributes(geometry, [["aPosition", position, 3], ["aP", params, 4]])
      return geometry
    }, [layout]),
  )
  const poolGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.lamps.length, true)
      const n = layout.lamps.length
      const center = new Float32Array(n * 2)
      const params = new Float32Array(n * 4)
      layout.lamps.forEach((lamp, i) => {
        center.set([lamp.position[0], lamp.position[2]], i * 2)
        params.set([lamp.poolRadius, lamp.igniteHour, lamp.alpha, lamp.seed], i * 4)
      })
      setInstancedAttributes(geometry, [["aCenter", center, 2], ["aP", params, 4]])
      return geometry
    }, [layout]),
  )

  const shadowUniforms = useMemo(
    () => ({
      uStrength: { value: 0 },
      uDirection: { value: new Vector2(1, 0) },
      uLengthFactor: { value: 1 },
      uY: { value: SHADOW_Y },
      uColor: { value: new Color("#3a3348") },
    }),
    [],
  )
  const haloUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHour: { value: 10 },
      uBrightness: { value: 0 },
      uColor: { value: new Color("#ffb45e") },
    }),
    [],
  )
  const poolUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHour: { value: 10 },
      uBrightness: { value: 0 },
      uY: { value: POOL_Y },
      uColor: { value: new Color("#ff9e45") },
    }),
    [],
  )
  useEffect(() => {
    shadowUniforms.uStrength.value = state.longShadows
    shadowUniforms.uDirection.value.set(...state.shadowDirection)
    shadowUniforms.uLengthFactor.value = state.shadowLengthFactor
    shadowUniforms.uColor.value.set(state.shadowColor)
    haloUniforms.uHour.value = state.hour
    haloUniforms.uBrightness.value = state.lampBrightness
    haloUniforms.uColor.value.set(state.lampColor)
    poolUniforms.uHour.value = state.hour
    poolUniforms.uBrightness.value = state.lampBrightness
  }, [
    state.longShadows,
    state.shadowDirection,
    state.shadowLengthFactor,
    state.shadowColor,
    state.hour,
    state.lampBrightness,
    state.lampColor,
    shadowUniforms,
    haloUniforms,
    poolUniforms,
  ])

  useLayerClock(paused, haloUniforms, poolUniforms)

  if (state.intensity <= 0) return null
  return (
    <group name="Entardecer_Do_Canteiro">
      {state.longShadows > 0.01 && (
        <ShaderLayer
          name="Canteiro_Sombras_Longas"
          geometry={shadowGeometry}
          uniforms={shadowUniforms}
          vertex={SHADOW_VERTEX}
          fragment={SHADOW_FRAGMENT}
          renderOrder={2}
        />
      )}
      {state.lampBrightness > 0.01 && (
        <ShaderLayer
          name="Aldeia_Pocas_De_Luz"
          geometry={poolGeometry}
          uniforms={poolUniforms}
          vertex={POOL_VERTEX}
          fragment={POOL_FRAGMENT}
          renderOrder={3}
          blending={AdditiveBlending}
        />
      )}
      {state.lampBrightness > 0.01 && (
        <ShaderLayer
          name="Aldeia_Lamparinas"
          geometry={haloGeometry}
          uniforms={haloUniforms}
          vertex={HALO_VERTEX}
          fragment={HALO_FRAGMENT}
          renderOrder={8}
          blending={AdditiveBlending}
        />
      )}
    </group>
  )
}
