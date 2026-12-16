import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferGeometry } from "three"
import type { EnvironmentQuality } from "./environment-config"
import {
  buildLifeLayout,
  lifeVisualState,
  type LifePhase,
} from "./environment-life-config"
import { useDisposable, setInstancedAttributes, setBufferAttributes, ShaderLayer } from "./environment-shared"

/**
 * Vida visual barata do vale (rodada 10) — componente pronto para
 * plugar, ainda NÃO integrado na ArcaScene (arquivo de outra frente).
 *
 * Fumaça animada sobre as fontes que a fase já desenha (aldeia e
 * forja/betume na obra; fogueira do acampamento no pouso; altar só
 * no beat do altar, sem repetir sacrifício no modo livre), pássaros
 * distantes em órbitas largas e insetos/poeira suspensa perto do
 * trabalho. Tudo animado no shader: CPU só avança um relógio por
 * frame, zero alocação, nenhum re-render.
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha
 * nada e custa 0 draw calls — plugar sem passar a prop não muda a
 * cena das rodadas 1–9. Chuva e noite recolhem pássaros/poeira no
 * estado puro (`lifeVisualState`); quem decide fase, hora e clima
 * é o gameplay/integração. Pássaro distante é vida do vale, não o
 * corvo/pomba dos beats (`ArcaBirdFlight` segue separado).
 *
 * Orçamento: até 3 draw calls (fumaça em pontos, pássaros
 * instanciados de 3 tris, poeira em pontos), 0 no shadow pass,
 * medido em environmentLifeBudget() e travado por teste.
 * Tudo noCollision — apresentação, não fauna nem lógica.
 */

export interface ArcaVidaVisualProps {
  /** Fase visual. Padrão "obra" (canteiro/aldeia/forja). */
  phase?: LifePhase
  /** Intensidade da camada 0–1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
  /** Hora do dia 0–24 (pássaros/poeira são diurnos). Padrão 10. */
  timeOfDay?: number
  /** Chuva 0–1: recolhe pássaros/poeira, afina a fumaça. */
  rainIntensity?: number
  /** Vento 0–1 para a deriva da fumaça/poeira. Padrão 0,25. */
  windIntensity?: number
}

const SMOKE_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  attribute float aTone;
  attribute float aStrength;
  uniform float uTime;
  uniform float uWind;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vTone;
  varying float vCycle;
  void main() {
    float cycle = fract(uTime * (0.045 + aStrength * 0.03) + aSeed);
    vCycle = cycle;
    vTone = aTone;
    vec3 p = position;
    float rise = cycle * (9.0 + aStrength * 11.0);
    p.y += rise;
    // Deriva do vento cresce com a altura; balanço suave por baforada.
    p.x += uWind * cycle * cycle * 22.0 + sin(uTime * 0.35 + aSeed * 40.0) * cycle * 1.6;
    p.z += uWind * cycle * cycle * 9.0 + cos(uTime * 0.28 + aSeed * 31.0) * cycle * 1.2;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float grow = mix(0.55, 2.6, cycle);
    gl_PointSize = clamp(aSize * grow * uPixelRatio * 190.0 / max(1.0, -mv.z), 1.0, 190.0);
    // Nasce, sustenta e dissolve; fonte forte lê de mais longe.
    vAlpha = smoothstep(0.0, 0.16, cycle) * (1.0 - smoothstep(0.55, 1.0, cycle))
      * (0.35 + aStrength * 0.65);
    gl_Position = projectionMatrix * mv;
  }
`

const SMOKE_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  uniform float uDarkness;
  varying float vAlpha;
  varying float vTone;
  varying float vCycle;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    float soft = smoothstep(1.0, 0.15, d);
    // Miolo um pouco mais denso na base da coluna, véu no topo.
    float body = soft * mix(0.85, 0.45, vCycle);
    vec3 light = vec3(0.86, 0.88, 0.85);
    vec3 dark = vec3(0.32, 0.30, 0.28);
    vec3 color = mix(light, dark, vTone);
    color *= 1.0 - uDarkness * 0.72;
    float alpha = body * vAlpha * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
  }
`

const MOTE_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  attribute float aTone;
  uniform float uTime;
  uniform float uWind;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vTone;
  void main() {
    vTone = aTone;
    vec3 p = position;
    float t = uTime * (0.5 + aSeed * 0.7) + aSeed * 80.0;
    // Voo curto e errático de inseto + deriva lenta da poeira no vento.
    p.x += sin(t * 1.7) * 0.55 + sin(uTime * 0.11 + aSeed * 20.0) * (0.6 + uWind * 2.4);
    p.y += sin(t * 2.3) * 0.32 + sin(uTime * 0.17 + aSeed * 14.0) * 0.35;
    p.z += cos(t * 1.45) * 0.55 + cos(uTime * 0.09 + aSeed * 26.0) * (0.5 + uWind * 1.4);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * 26.0 / max(1.0, -mv.z), 1.0, 7.0);
    // Some de muito perto (não vira sujeira na lente) e de muito longe.
    float dist = -mv.z;
    vAlpha = smoothstep(2.5, 7.0, dist) * (1.0 - smoothstep(55.0, 110.0, dist));
    vAlpha *= 0.55 + 0.45 * sin(t * 3.1);
    gl_Position = projectionMatrix * mv;
  }
`

const MOTE_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  varying float vTone;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float soft = smoothstep(0.5, 0.05, length(uv));
    vec3 dust = vec3(0.82, 0.72, 0.52);
    vec3 pollen = vec3(0.92, 0.88, 0.68);
    float alpha = soft * vAlpha * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(dust, pollen, vTone), alpha);
  }
`

const BIRD_VERTEX = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec4 aOrbit; // raioX, raioZ, fase, velocidade angular com sinal
  attribute vec2 aBird;  // envergadura, frequência do bater de asas
  uniform float uTime;
  varying float vFade;
  void main() {
    float angle = aOrbit.z + uTime * aOrbit.w;
    vec3 center = aCenter + vec3(cos(angle) * aOrbit.x, sin(uTime * 0.23 + aOrbit.z * 3.0) * 2.2, sin(angle) * aOrbit.y);
    // Tangente da elipse = direção do voo; direita perpendicular a ela.
    vec3 forward = normalize(vec3(-sin(angle) * aOrbit.x, 0.0, cos(angle) * aOrbit.y) * sign(aOrbit.w));
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
    vec3 local = position;
    // Asas batem em rajadas: planeio entre sequências de batidas.
    float glide = 0.35 + 0.65 * smoothstep(-0.2, 0.55, sin(uTime * 0.31 + aOrbit.z * 7.0));
    local.y += abs(position.x) * sin(uTime * aBird.y + aOrbit.z * 17.0) * 0.42 * glide;
    vec3 world = center
      + right * local.x * aBird.x
      + vec3(0.0, 1.0, 0.0) * local.y * aBird.x
      + forward * local.z * aBird.x;
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    // Silhueta distante dissolve na névoa do vale em vez de recortar.
    vFade = 1.0 - smoothstep(260.0, 520.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`

const BIRD_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  uniform float uDarkness;
  varying float vFade;
  void main() {
    vec3 color = vec3(0.16, 0.17, 0.18) * (1.0 - uDarkness * 0.5);
    float alpha = uOpacity * vFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
  }
`

export function ArcaVidaVisual({
  phase = "obra",
  intensity = 0,
  quality = "alta",
  seed,
  paused = false,
  timeOfDay = 10,
  rainIntensity = 0,
  windIntensity = 0.25,
}: ArcaVidaVisualProps) {
  const state = lifeVisualState(
    quality,
    phase,
    intensity,
    timeOfDay,
    rainIntensity,
    windIntensity,
  )
  const layout = useMemo(
    () => buildLifeLayout(quality, phase, seed),
    [quality, phase, seed],
  )

  const smokeGeometry = useDisposable(
    useMemo(() => {
      const geometry = new BufferGeometry()
      const n = layout.smoke.length
      const position = new Float32Array(n * 3)
      const aSeed = new Float32Array(n)
      const aSize = new Float32Array(n)
      const aTone = new Float32Array(n)
      const aStrength = new Float32Array(n)
      layout.smoke.forEach((puff, i) => {
        position.set(puff.origin, i * 3)
        aSeed[i] = puff.seed
        aSize[i] = puff.size
        aTone[i] = puff.tone
        aStrength[i] = puff.strength
      })
      setBufferAttributes(geometry, [["position", position, 3], ["aSeed", aSeed, 1], ["aSize", aSize, 1], ["aTone", aTone, 1], ["aStrength", aStrength, 1]])
      return geometry
    }, [layout]),
  )
  const moteGeometry = useDisposable(
    useMemo(() => {
      const geometry = new BufferGeometry()
      const n = layout.motes.length
      const position = new Float32Array(n * 3)
      const aSeed = new Float32Array(n)
      const aSize = new Float32Array(n)
      const aTone = new Float32Array(n)
      layout.motes.forEach((mote, i) => {
        position.set(mote.origin, i * 3)
        aSeed[i] = mote.seed
        aSize[i] = mote.size
        aTone[i] = mote.tone
      })
      setBufferAttributes(geometry, [["position", position, 3], ["aSeed", aSeed, 1], ["aSize", aSize, 1], ["aTone", aTone, 1]])
      return geometry
    }, [layout]),
  )
  const birdGeometry = useDisposable(
    useMemo(() => {
      const base = new BufferGeometry()
      base.setAttribute(
        "position",
        new BufferAttribute(
          new Float32Array([
            -1, 0, -0.08, 0, 0, 0.22, 0, 0, -0.3,
            1, 0, -0.08, 0, 0, -0.3, 0, 0, 0.22,
            0, 0, 0.58, -0.13, 0, -0.38, 0.13, 0, -0.38,
          ]),
          3,
        ),
      )
      const geometry = new InstancedBufferGeometry()
      geometry.index = base.index
      geometry.setAttribute("position", base.getAttribute("position"))
      const n = layout.birds.length
      const center = new Float32Array(n * 3)
      const orbit = new Float32Array(n * 4)
      const bird = new Float32Array(n * 2)
      layout.birds.forEach((entry, i) => {
        center.set(entry.center, i * 3)
        orbit.set([entry.radiusX, entry.radiusZ, entry.phase, entry.angularSpeed], i * 4)
        bird.set([entry.scale, 5.2 + (i % 5) * 0.55], i * 2)
      })
      setInstancedAttributes(geometry, [["aCenter", center, 3], ["aOrbit", orbit, 4], ["aBird", bird, 2]])
      geometry.instanceCount = n
      return geometry
    }, [layout]),
  )

  const smokeUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWind: { value: 0.25 },
      uOpacity: { value: 0 },
      uDarkness: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )
  const moteUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWind: { value: 0.25 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: 1 },
    }),
    [],
  )
  const birdUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uDarkness: { value: 0 },
    }),
    [],
  )
  useEffect(() => {
    smokeGeometry.setDrawRange(0, state.activeSmoke)
    moteGeometry.setDrawRange(0, state.activeMotes)
    birdGeometry.instanceCount = state.activeBirds
    smokeUniforms.uWind.value = state.wind
    smokeUniforms.uOpacity.value = 0.34 * Math.min(1, state.smokeFactor * 1.6)
    smokeUniforms.uDarkness.value = state.darkness
    moteUniforms.uWind.value = state.wind
    moteUniforms.uOpacity.value = 0.5 * Math.min(1, state.moteFactor * 1.8)
    birdUniforms.uOpacity.value = 0.82 * Math.min(1, state.birdFactor * 2.2)
    birdUniforms.uDarkness.value = state.darkness
  }, [
    state.activeSmoke,
    state.activeMotes,
    state.activeBirds,
    state.wind,
    state.smokeFactor,
    state.moteFactor,
    state.birdFactor,
    state.darkness,
    smokeGeometry,
    moteGeometry,
    birdGeometry,
    smokeUniforms,
    moteUniforms,
    birdUniforms,
  ])

  const timeRef = useRef(0)
  useFrame((root, delta) => {
    const pixelRatio = root.gl.getPixelRatio()
    smokeUniforms.uPixelRatio.value = pixelRatio
    moteUniforms.uPixelRatio.value = pixelRatio
    if (!paused) {
      timeRef.current += Math.min(delta, 0.05)
      smokeUniforms.uTime.value = timeRef.current
      moteUniforms.uTime.value = timeRef.current
      birdUniforms.uTime.value = timeRef.current
    }
  })

  if (state.intensity <= 0) return null
  return (
    <group name="Vida_Visual">
      {state.activeSmoke > 0 && (
        <ShaderLayer
          name="Vida_Fumaca"
          geometry={smokeGeometry}
          uniforms={smokeUniforms}
          vertex={SMOKE_VERTEX}
          fragment={SMOKE_FRAGMENT}
          renderOrder={6}
          asPoints
        />
      )}
      {state.activeBirds > 0 && (
        <ShaderLayer
          name="Vida_Passaros_Distantes"
          geometry={birdGeometry}
          uniforms={birdUniforms}
          vertex={BIRD_VERTEX}
          fragment={BIRD_FRAGMENT}
          renderOrder={2}
          side={DoubleSide}
        />
      )}
      {state.activeMotes > 0 && (
        <ShaderLayer
          name="Vida_Insetos_E_Poeira"
          geometry={moteGeometry}
          uniforms={moteUniforms}
          vertex={MOTE_VERTEX}
          fragment={MOTE_FRAGMENT}
          renderOrder={5}
          asPoints
        />
      )}
    </group>
  )
}
