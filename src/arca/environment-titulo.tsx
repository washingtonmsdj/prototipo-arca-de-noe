import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { AdditiveBlending, Color, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three"
import type { EnvironmentQuality } from "./environment-config"
import {
  buildTitleLayout,
  titleCameraAt,
  titleDawnState,
} from "./environment-titulo-config"
import { instancedQuad, useDisposable, setInstancedAttributes, ShaderLayer } from "./environment-shared"

/**
 * Título: vale ao amanhecer do chamado (rodada 18) — componente
 * pronto para plugar, ainda NÃO integrado na ArcaScene (arquivo de
 * outra frente). A integração/UI só passa as props: liga
 * `intensity` na tela de título (com fade, se quiser) e desliga ao
 * entrar no jogo.
 *
 * - **Câmera proposta**: dolly lento em loop de 64 s sem emenda
 *   (contrato puro em environment-titulo-config). A pose de entrada
 *   é capturada no primeiro frame ligado e restaurada ao desligar
 *   ou desmontar; `intensity` entre 0 e 1 interpola entrada → pose
 *   do título, então o fade da UI vira o movimento de chegada.
 *   `motionScale={0}` fixa o enquadramento central (reduzir
 *   movimento). `paused` congela o relógio na pose atual.
 * - **Vale do amanhecer**: névoa baixa instanciada sobre o rio e o
 *   vale sul derivando devagar, poeira dourada suspensa no raio
 *   rasante e a medida dos 300 côvados (135 m no côvado adotado de
 *   0,45 m; faixa 135–156 m) marcada com estacas e corda no
 *   pátio sul (beat 2, apresentação E — ver config).
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha
 * nada, custa 0 draw calls e **não toca na câmera** — plugar sem
 * passar a prop não muda a cena das rodadas 1–17. Orçamento medido
 * em environmentTitleBudget() e travado por teste: no máximo 3
 * draw calls, 0 no shadow pass. Tudo noCollision — apresentação;
 * quem decide hora, fade e quando o título sai é a UI/gameplay.
 */

export interface ArcaTituloAmanhecerProps {
  /** Intensidade/fade da camada 0–1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Hora do dia 0–24. Padrão 6,25h: amanhecer do chamado. */
  timeOfDay?: number
  /** Chuva 0–1: céu fechado apaga a primeira luz e afina a névoa. */
  rainIntensity?: number
  /** Escala do movimento da câmera 0–1. Padrão 1; 0 = quadro fixo. */
  motionScale?: number
  /** Deslocamento inicial do ciclo da câmera, em segundos. */
  timeOffset?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

const MIST_VERTEX = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec2 aSize;
  attribute vec3 aP; // rotação, alpha, seed
  uniform float uTime;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    vUv = uv;
    vSeed = aP.z;
    vAlpha = aP.y;
    // Deriva lenta ao longo do vale, vai-e-volta sem teleporte.
    float drift = sin(uTime * 0.021 + aP.z * 39.0) * 6.0;
    vec2 local = position.xz * aSize;
    float c = cos(aP.x);
    float s = sin(aP.x);
    vec2 rotated = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
    vec3 world = vec3(
      aCenter.x + rotated.x + drift,
      aCenter.y,
      aCenter.z + rotated.y + drift * 0.35
    );
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const MIST_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  uniform vec3 uColor;
  uniform vec3 uGlowColor;
  uniform float uGlow;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDist;
  void main() {
    // Faixa macia nas duas direções, com irregularidade leve: névoa
    // de rio não tem contorno de retângulo.
    float wobble = 0.08 * sin(vUv.x * 7.0 + vSeed * 47.0);
    float across = smoothstep(0.0, 0.42 + wobble, vUv.y)
      * smoothstep(1.0, 0.58 - wobble, vUv.y);
    float along = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
    float fogFade = 1.0 - smoothstep(320.0, 620.0, vDist);
    float alpha = across * along * vAlpha * uStrength * fogFade;
    if (alpha < 0.003) discard;
    // A borda leste da névoa pega o brilho do horizonte.
    vec3 color = mix(uColor, uGlowColor, uGlow * vUv.x * 0.55);
    gl_FragColor = vec4(color, alpha);
  }
`

const DUST_VERTEX = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec3 aP; // tamanho, alpha, seed
  uniform float uTime;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vDist;
  void main() {
    vUv = uv;
    // Suspensa no ar parado da manhã: sobe e desce devagar, sem
    // vento de tempestade nem queda de neve.
    vec3 drifted = aPosition + vec3(
      sin(uTime * 0.11 + aP.z * 61.0) * 0.9,
      sin(uTime * 0.07 + aP.z * 43.0) * 0.45,
      cos(uTime * 0.09 + aP.z * 29.0) * 0.9
    );
    // Cintilação conforme o grão gira no raio rasante.
    float glint = 0.55 + 0.45 * sin(uTime * 0.9 + aP.z * 97.0);
    vAlpha = aP.y * glint;
    vec4 mv = modelViewMatrix * vec4(drifted, 1.0);
    mv.xy += position.xy * aP.x;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const DUST_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vDist;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float shape = smoothstep(1.0, 0.1, d);
    float fogFade = 1.0 - smoothstep(180.0, 420.0, vDist);
    float alpha = shape * shape * 0.5 * vAlpha * uStrength * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`

const MEASURE_VERTEX = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec3 aP; // tipo (0 estaca, 1 corda), comprimento, alpha
  varying vec2 vUv;
  varying float vKind;
  varying float vAlpha;
  varying float vDist;
  void main() {
    vUv = uv;
    vKind = aP.x;
    vAlpha = aP.z;
    vec3 world;
    vec4 mv;
    if (aP.x < 0.5) {
      // Estaca: quad vertical billboard a partir da base no chão,
      // largura de estaca de madeira (~9 cm), altura do layout.
      mv = modelViewMatrix * vec4(aCenter, 1.0);
      mv.x += position.x * 0.09;
      mv.y += (position.y + 0.5) * aP.y;
      world = aCenter;
    } else {
      // Corda: quad fino no plano vertical do vão, com barriga leve
      // no meio (catenária aproximada) — corda esticada à mão, não
      // régua de laser.
      float along = position.x + 0.5;
      float sag = sin(along * 3.14159) * 0.09;
      world = vec3(
        aCenter.x + position.x * aP.y,
        aCenter.y + position.y * 0.035 - sag,
        aCenter.z
      );
      mv = modelViewMatrix * vec4(world, 1.0);
    }
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const MEASURE_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  uniform vec3 uCordColor;
  uniform vec3 uStakeColor;
  varying vec2 vUv;
  varying float vKind;
  varying float vAlpha;
  varying float vDist;
  void main() {
    float fogFade = 1.0 - smoothstep(200.0, 460.0, vDist);
    float alpha = vAlpha * uStrength * fogFade;
    if (alpha < 0.004) discard;
    vec3 color = vKind < 0.5 ? uStakeColor : uCordColor;
    gl_FragColor = vec4(color, alpha);
  }
`

export function ArcaTituloAmanhecer({
  intensity = 0,
  timeOfDay,
  rainIntensity = 0,
  motionScale = 1,
  timeOffset = 0,
  quality = "alta",
  seed,
  paused = false,
}: ArcaTituloAmanhecerProps) {
  const camera = useThree((root) => root.camera)
  const layout = useMemo(() => buildTitleLayout(quality, seed), [quality, seed])
  const state = titleDawnState({ intensity, hour: timeOfDay, rainIntensity })

  const mistGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.mist.length, true)
      const n = layout.mist.length
      const center = new Float32Array(n * 3)
      const size = new Float32Array(n * 2)
      const params = new Float32Array(n * 3)
      layout.mist.forEach((band, i) => {
        center.set(band.center, i * 3)
        size.set(band.size, i * 2)
        params.set([band.rotation, band.alpha, band.seed], i * 3)
      })
      setInstancedAttributes(geometry, [["aCenter", center, 3], ["aSize", size, 2], ["aP", params, 3]])
      return geometry
    }, [layout]),
  )
  const dustGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.dust.length)
      const n = layout.dust.length
      const position = new Float32Array(n * 3)
      const params = new Float32Array(n * 3)
      layout.dust.forEach((grain, i) => {
        position.set(grain.position, i * 3)
        params.set([grain.size, grain.alpha, grain.seed], i * 3)
      })
      setInstancedAttributes(geometry, [["aPosition", position, 3], ["aP", params, 3]])
      return geometry
    }, [layout]),
  )
  const measureGeometry = useDisposable(
    useMemo(() => {
      const geometry = instancedQuad(layout.measure.length)
      const n = layout.measure.length
      const center = new Float32Array(n * 3)
      const params = new Float32Array(n * 3)
      layout.measure.forEach((piece, i) => {
        center.set(piece.center, i * 3)
        params.set([piece.kind === "estaca" ? 0 : 1, piece.length, piece.alpha], i * 3)
      })
      setInstancedAttributes(geometry, [["aCenter", center, 3], ["aP", params, 3]])
      return geometry
    }, [layout]),
  )

  const mistUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uGlow: { value: 0 },
      uColor: { value: new Color("#d8dee6") },
      uGlowColor: { value: new Color("#f6b26b") },
    }),
    [],
  )
  const dustUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uColor: { value: new Color("#f2c078") },
    }),
    [],
  )
  const measureUniforms = useMemo(
    () => ({
      uStrength: { value: 0 },
      uCordColor: { value: new Color("#c9b18a") },
      uStakeColor: { value: new Color("#6e5136") },
    }),
    [],
  )
  useEffect(() => {
    mistUniforms.uStrength.value = state.mist
    mistUniforms.uGlow.value = state.horizonGlow
    mistUniforms.uColor.value.set(state.mistColor)
    mistUniforms.uGlowColor.value.set(state.glowColor)
    dustUniforms.uStrength.value = state.goldenDust
    dustUniforms.uColor.value.set(state.dustColor)
    measureUniforms.uStrength.value = state.measureLine
    measureUniforms.uCordColor.value.set(state.cordColor)
  }, [
    state.mist,
    state.horizonGlow,
    state.mistColor,
    state.glowColor,
    state.goldenDust,
    state.dustColor,
    state.measureLine,
    state.cordColor,
    mistUniforms,
    dustUniforms,
    measureUniforms,
  ])

  const timeRef = useRef(0)
  const savedRef = useRef<{
    position: Vector3
    quaternion: Quaternion
    fov: number | null
  } | null>(null)
  const scratch = useMemo(
    () => ({
      position: new Vector3(),
      target: new Vector3(),
      look: new Matrix4(),
      quaternion: new Quaternion(),
    }),
    [],
  )
  const restore = () => {
    const saved = savedRef.current
    if (!saved) return
    camera.position.copy(saved.position)
    camera.quaternion.copy(saved.quaternion)
    if (saved.fov !== null && camera instanceof PerspectiveCamera) {
      camera.fov = saved.fov
      camera.updateProjectionMatrix()
    }
    savedRef.current = null
  }
  useEffect(() => restore, [camera])

  useFrame((_, delta) => {
    if (state.intensity <= 0) {
      restore()
      return
    }
    if (!paused) timeRef.current += Math.min(delta, 0.05)
    mistUniforms.uTime.value = timeRef.current
    dustUniforms.uTime.value = timeRef.current
    if (!savedRef.current) {
      savedRef.current = {
        position: camera.position.clone(),
        quaternion: camera.quaternion.clone(),
        fov: camera instanceof PerspectiveCamera ? camera.fov : null,
      }
    }
    const pose = titleCameraAt(timeRef.current + timeOffset, { motionScale })
    const blend = state.intensity * state.intensity * (3 - 2 * state.intensity)
    scratch.position.set(...pose.position)
    scratch.target.set(...pose.target)
    scratch.look.lookAt(scratch.position, scratch.target, camera.up)
    scratch.quaternion.setFromRotationMatrix(scratch.look)
    camera.position.lerpVectors(savedRef.current.position, scratch.position, blend)
    camera.quaternion.slerpQuaternions(
      savedRef.current.quaternion,
      scratch.quaternion,
      blend,
    )
    if (camera instanceof PerspectiveCamera && savedRef.current.fov !== null) {
      const fov = savedRef.current.fov + (pose.fov - savedRef.current.fov) * blend
      if (Math.abs(camera.fov - fov) > 0.001) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
    }
  })

  if (state.intensity <= 0) return null
  return (
    <group name="Titulo_Amanhecer_Do_Chamado">
      {state.mist > 0.01 && (
        <ShaderLayer
          name="Titulo_Nevoa_Do_Vale"
          geometry={mistGeometry}
          uniforms={mistUniforms}
          vertex={MIST_VERTEX}
          fragment={MIST_FRAGMENT}
          renderOrder={6}
        />
      )}
      {state.measureLine > 0.01 && (
        <ShaderLayer
          name="Titulo_Medida_No_Chao"
          geometry={measureGeometry}
          uniforms={measureUniforms}
          vertex={MEASURE_VERTEX}
          fragment={MEASURE_FRAGMENT}
          renderOrder={4}
        />
      )}
      {state.goldenDust > 0.01 && (
        <ShaderLayer
          name="Titulo_Poeira_Dourada"
          geometry={dustGeometry}
          uniforms={dustUniforms}
          vertex={DUST_VERTEX}
          fragment={DUST_FRAGMENT}
          renderOrder={8}
          blending={AdditiveBlending}
        />
      )}
    </group>
  )
}
