import { useEffect, useMemo } from "react"
import { AdditiveBlending, Color, DoubleSide, Vector2, Vector3, Vector4 } from "three"
import type { EnvironmentQuality } from "./environment-config"
import {
  buildValleyLightLayout,
  CLOUD_SHADOW_DOMAIN,
  valleyLightState,
} from "./environment-luz-config"
import { instancedQuad, useDisposable, useLayerClock, setInstancedAttributes, ShaderLayer } from "./environment-shared"

/**
 * Luz do vale (rodada 14) — componente pronto para plugar, ainda
 * NÃO integrado na ArcaScene (arquivo de outra frente).
 *
 * Sombras de nuvem derivando pelo piso do vale e luz volumétrica
 * simples do amanhecer (feixes orientados pela direção do sol +
 * neblina baixa), cada camada um único mesh instanciado com animação
 * no shader. A CPU só avança um relógio por frame; `paused` congela
 * deriva, cintilar e balanço da neblina.
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha
 * nada e custa 0 draw calls — plugar sem passar a prop não muda a
 * cena das rodadas 1–13. Camada sem força na hora (feixe ao meio-dia,
 * sombra à noite) também não é desenhada. Orçamento medido em
 * environmentValleyLightBudget() e travado por teste: no máximo
 * 3 draw calls, 0 no shadow pass. Tudo noCollision — apresentação,
 * não clima jogável; quem decide hora/chuva/vento é o gameplay.
 */

export interface ArcaLuzDoValeProps {
  /** Intensidade da camada 0–1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Hora do dia 0–24. Padrão 10h, como o ambiente. */
  timeOfDay?: number
  /** Chuva 0–1: céu fechado apaga mancha e feixe. */
  rainIntensity?: number
  /** Vento 0–1 da deriva. Sem prop, nasce da chuva + brisa mínima. */
  windIntensity?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

const CLOUD_VERTEX = /* glsl */ `
  attribute vec2 aCenter;
  attribute vec2 aRadius;
  attribute vec3 aP; // alpha, speedFactor, seed
  uniform float uTime;
  uniform vec3 uDrift; // direção x, direção z, velocidade m/s
  uniform vec4 uDomain; // minX, maxX, minZ, maxZ
  uniform float uY;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  float wrapInto(float value, float minV, float maxV) {
    float span = maxV - minV;
    return minV + mod(value - minV, span);
  }
  void main() {
    vUv = uv;
    vSeed = aP.z;
    float distance = uDrift.z * aP.y * uTime;
    vec2 center = vec2(
      wrapInto(aCenter.x + uDrift.x * distance, uDomain.x, uDomain.y),
      wrapInto(aCenter.y + uDrift.y * distance, uDomain.z, uDomain.w)
    );
    // A mancha nasce/morre macia na borda do domínio, sem salto no wrap.
    vec2 edge = min(center - vec2(uDomain.x, uDomain.z),
                    vec2(uDomain.y, uDomain.w) - center);
    float edgeFade = smoothstep(0.0, 1.0, min(edge.x / aRadius.x, edge.y / aRadius.y));
    vAlpha = aP.x * edgeFade;
    vec3 world = vec3(
      center.x + position.x * 2.0 * aRadius.x,
      uY,
      center.y + position.z * 2.0 * aRadius.y
    );
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const CLOUD_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    // Contorno irregular de nuvem, sem borda de elipse perfeita.
    float wobble = 1.0
      + 0.16 * sin(atan(p.y, p.x) * 3.0 + vSeed * 47.0)
      + 0.08 * sin(atan(p.y, p.x) * 5.0 - vSeed * 31.0);
    float shape = smoothstep(1.0, 0.2, d * wobble);
    float fogFade = 1.0 - smoothstep(260.0, 520.0, vDist);
    float alpha = shape * vAlpha * uStrength * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

const SHAFT_VERTEX = /* glsl */ `
  attribute vec3 aAnchor;
  attribute vec2 aSize; // comprimento, largura
  attribute vec2 aP; // alpha, seed
  uniform vec3 uSunDirection;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    vUv = uv;
    vSeed = aP.y;
    vec3 axis = normalize(uSunDirection);
    vec3 toCamera = cameraPosition - aAnchor;
    float camDist = max(length(toCamera), 0.001);
    vec3 viewDir = toCamera / camDist;
    // Billboard em volta do eixo da luz: a largura sempre encara a
    // câmera, o comprimento segue a direção real do sol.
    vec3 side = normalize(cross(axis, viewDir));
    // Olhar ao longo do feixe o dissolve em vez de mostrar a lâmina.
    float facing = abs(dot(viewDir, axis));
    vAlpha = aP.x * smoothstep(0.98, 0.65, facing);
    vec3 world = aAnchor
      + axis * (position.x * aSize.x)
      + side * (position.y * aSize.y);
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const SHAFT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    // Perfil macio atravessado e pontas dissolvendo ao longo do feixe.
    float across = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.68, vUv.y);
    float along = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
    // Poeira/umidade atravessando a luz, deriva lenta a favor do sol.
    float dust = 0.82 + 0.18 * sin(vUv.x * 16.0 - uTime * 0.4 + vSeed * 43.0);
    float fogFade = 1.0 - smoothstep(220.0, 460.0, vDist);
    float alpha = across * along * dust * vAlpha * uStrength * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

const MIST_VERTEX = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec2 aRadius;
  attribute vec2 aP; // alpha, seed
  uniform float uTime;
  uniform vec2 uDriftDirection;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    vUv = uv;
    vSeed = aP.y;
    vAlpha = aP.x;
    // Balanço lento de ida e volta: neblina rasa não viaja como nuvem.
    vec2 sway = uDriftDirection * sin(uTime * 0.045 + aP.y * 39.0) * 4.0;
    vec3 world = vec3(
      aCenter.x + sway.x + position.x * 2.0 * aRadius.x,
      aCenter.y,
      aCenter.z + sway.y + position.z * 2.0 * aRadius.y
    );
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const MIST_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float wobble = 1.0 + 0.2 * sin(atan(p.y, p.x) * 2.0 + vSeed * 53.0);
    float shape = smoothstep(1.0, 0.1, d * wobble);
    float fogFade = 1.0 - smoothstep(200.0, 440.0, vDist);
    float alpha = shape * vAlpha * uStrength * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

export function ArcaLuzDoVale({
  intensity = 0,
  timeOfDay = 10,
  rainIntensity = 0,
  windIntensity,
  quality = "alta",
  seed,
  paused = false,
}: ArcaLuzDoValeProps) {
  const layout = useMemo(() => buildValleyLightLayout(quality, seed), [quality, seed])
  const state = valleyLightState({
    intensity,
    hour: timeOfDay,
    rainIntensity,
    windIntensity,
  })

  const cloudGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.cloudShadows.length, true)
      const n = layout.cloudShadows.length
      const center = new Float32Array(n * 2)
      const radius = new Float32Array(n * 2)
      const params = new Float32Array(n * 3)
      layout.cloudShadows.forEach((patch, i) => {
        center.set(patch.center, i * 2)
        radius.set(patch.radius, i * 2)
        params.set([patch.alpha, patch.speedFactor, patch.seed], i * 3)
      })
      setInstancedAttributes(geometry, [["aCenter", center, 2], ["aRadius", radius, 2], ["aP", params, 3]])
      return geometry
    }, [layout]),
  )
  const shaftGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.dawnShafts.length)
      const n = layout.dawnShafts.length
      const anchor = new Float32Array(n * 3)
      const size = new Float32Array(n * 2)
      const params = new Float32Array(n * 2)
      layout.dawnShafts.forEach((shaft, i) => {
        anchor.set(shaft.anchor, i * 3)
        size.set([shaft.length, shaft.width], i * 2)
        params.set([shaft.alpha, shaft.seed], i * 2)
      })
      setInstancedAttributes(geometry, [["aAnchor", anchor, 3], ["aSize", size, 2], ["aP", params, 2]])
      return geometry
    }, [layout]),
  )
  const mistGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.mistBanks.length, true)
      const n = layout.mistBanks.length
      const center = new Float32Array(n * 3)
      const radius = new Float32Array(n * 2)
      const params = new Float32Array(n * 2)
      layout.mistBanks.forEach((bank, i) => {
        center.set(bank.center, i * 3)
        radius.set(bank.radius, i * 2)
        params.set([bank.alpha, bank.seed], i * 2)
      })
      setInstancedAttributes(geometry, [["aCenter", center, 3], ["aRadius", radius, 2], ["aP", params, 2]])
      return geometry
    }, [layout]),
  )

  const cloudUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uDrift: { value: new Vector3(1, 0, 0) },
      uDomain: {
        value: new Vector4(
          CLOUD_SHADOW_DOMAIN.minX,
          CLOUD_SHADOW_DOMAIN.maxX,
          CLOUD_SHADOW_DOMAIN.minZ,
          CLOUD_SHADOW_DOMAIN.maxZ,
        ),
      },
      uY: { value: CLOUD_SHADOW_DOMAIN.y },
      uColor: { value: new Color("#2e3a33") },
    }),
    [],
  )
  const shaftUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uSunDirection: { value: new Vector3(0, -1, 0) },
      uColor: { value: new Color("#ffd9a3") },
    }),
    [],
  )
  const mistUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uDriftDirection: { value: new Vector2(1, 0) },
      uColor: { value: new Color("#f2ddba") },
    }),
    [],
  )
  useEffect(() => {
    cloudUniforms.uStrength.value = state.cloudShadow
    cloudUniforms.uDrift.value.set(
      state.driftDirection[0],
      state.driftDirection[1],
      state.driftSpeed,
    )
    cloudUniforms.uColor.value.set(state.shadowColor)
    shaftUniforms.uStrength.value = state.dawnShafts
    shaftUniforms.uSunDirection.value.set(...state.sunDirection)
    shaftUniforms.uColor.value.set(state.dawnColor)
    mistUniforms.uStrength.value = state.dawnMist
    mistUniforms.uDriftDirection.value.set(...state.driftDirection)
  }, [
    state.cloudShadow,
    state.dawnShafts,
    state.dawnMist,
    state.driftDirection,
    state.driftSpeed,
    state.sunDirection,
    state.shadowColor,
    state.dawnColor,
    cloudUniforms,
    shaftUniforms,
    mistUniforms,
  ])

  useLayerClock(paused, cloudUniforms, shaftUniforms, mistUniforms)

  if (state.intensity <= 0) return null
  return (
    <group name="Luz_Do_Vale">
      {state.cloudShadow > 0.01 && (
        <ShaderLayer
          name="Vale_Sombras_De_Nuvem"
          geometry={cloudGeometry}
          uniforms={cloudUniforms}
          vertex={CLOUD_VERTEX}
          fragment={CLOUD_FRAGMENT}
          renderOrder={2}
        />
      )}
      {state.dawnMist > 0.01 && (
        <ShaderLayer
          name="Vale_Neblina_Do_Amanhecer"
          geometry={mistGeometry}
          uniforms={mistUniforms}
          vertex={MIST_VERTEX}
          fragment={MIST_FRAGMENT}
          renderOrder={6}
          blending={AdditiveBlending}
        />
      )}
      {state.dawnShafts > 0.01 && (
        <ShaderLayer
          name="Vale_Feixes_Do_Amanhecer"
          geometry={shaftGeometry}
          uniforms={shaftUniforms}
          vertex={SHAFT_VERTEX}
          fragment={SHAFT_FRAGMENT}
          renderOrder={7}
          side={DoubleSide}
          blending={AdditiveBlending}
        />
      )}
    </group>
  )
}
