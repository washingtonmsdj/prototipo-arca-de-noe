import { useEffect, useMemo } from "react"
import { Color } from "three"
import type { EnvironmentQuality } from "./environment-config"
import {
  buildGroundMarksLayout,
  type GroundMarkKind,
} from "./environment-trilhas-config"
import { instancedQuad, useDisposable, setInstancedAttributes, ShaderLayer } from "./environment-shared"

/**
 * Trilhas, pegadas e desgaste do pátio (rodada 12) — componente
 * pronto para plugar, ainda NÃO integrado na ArcaScene (arquivo de
 * outra frente).
 *
 * Todas as marcas são instâncias do mesmo quad decalque deitado no
 * chão: trilhas batidas entre as estações do canteiro, sulcos do
 * arrasto de troncos, pegadas ao longo das rotas e em volta das
 * estações e manchas de desgaste por zona de trabalho. O
 * `workProgress` modula alfa e largura no vertex shader com a mesma
 * fórmula pura de `markGrowthAt` — avançar a obra não realoca
 * geometria nem pede re-render. Sem relógio: decalque é estático,
 * custo de CPU por frame é zero.
 *
 * Padrão neutro travado: `intensity={0}` (o padrão) não desenha
 * nada e custa 0 draw calls — plugar sem passar a prop não muda a
 * cena das rodadas 1–11. Chuva molha o chão (trilha/pegada mais
 * escuras e legíveis). Quem decide progresso e clima é o
 * gameplay/integração.
 *
 * Orçamento: 1 draw call, 0 no shadow pass, 2 tris por marca,
 * medido em environmentGroundMarksBudget() e travado por teste.
 * Tudo noCollision — apresentação, não caminho navegável nem lógica.
 */

export interface ArcaTrilhasProps {
  /** Intensidade da camada 0–1. Padrão 0 = desligada, neutro exato. */
  intensity?: number
  /** Progresso da obra 0–1. Padrão 0,55, como o canteiro vivo. */
  workProgress?: number
  quality?: EnvironmentQuality
  seed?: number
  /** Chuva 0–1: chão molhado escurece trilha, sulco e pegada. */
  rainIntensity?: number
}

const KIND_INDEX: Record<GroundMarkKind, number> = {
  trilha: 0,
  pegada: 1,
  desgaste: 2,
  sulco: 3,
}

const VERTEX = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec2 aSize;
  attribute float aHeading;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute vec4 aP; // reveal, baseFactor, fadeStart, fadeAmount
  attribute float aKind;
  attribute float aSeed;
  uniform float uIntensity;
  uniform float uProgress;
  uniform float uRain;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  varying float vDist;
  // Mesma fórmula de markGrowthAt (environment-trilhas-config):
  // fração preexistente + entrada a partir do reveal em 35% da obra,
  // menos o desbote de fim de obra.
  float growthAt(vec4 params, float p) {
    float entered = smoothstep(params.x, min(1.0, params.x + 0.35), p);
    float growth = params.y + (1.0 - params.y) * entered;
    float fade = 1.0 - params.w * smoothstep(params.z, 1.0, p);
    return clamp(growth * fade, 0.0, 1.0);
  }
  void main() {
    vUv = uv;
    vColor = aColor;
    vKind = aKind;
    vSeed = aSeed;
    float growth = growthAt(aP, uProgress);
    // Chuva molha: trilha/sulco/pegada leem mais na lama; desgaste
    // seco quase não muda (mesma regra de markAlphaAt).
    float wet = aKind > 1.5 && aKind < 2.5
      ? 1.0 + uRain * 0.1
      : 1.0 + uRain * 0.35;
    vAlpha = clamp(uIntensity * aAlpha * growth * wet, 0.0, 1.0);
    vColor *= 1.0 - uRain * (aKind > 1.5 && aKind < 2.5 ? 0.08 : 0.25);
    // Trilha e mancha alargam com o uso; pegada tem tamanho de pé.
    float widthScale = aKind > 0.5 && aKind < 1.5
      ? 1.0
      : 0.55 + 0.45 * growth;
    vec2 dir = vec2(cos(aHeading), sin(aHeading));
    vec2 perp = vec2(-dir.y, dir.x);
    vec2 flat = dir * position.x * aSize.x
      + perp * position.z * aSize.y * widthScale;
    vec3 world = aCenter + vec3(flat.x, 0.0, flat.y);
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  varying float vDist;
  void main() {
    // p.x ao longo do rumo, p.y atravessado; ambos em [-1, 1].
    vec2 p = (vUv - 0.5) * 2.0;
    float shape = 0.0;
    float tone = 1.0;
    if (vKind < 0.5) {
      // Trilha: faixa macia com estrias longitudinais de terra batida.
      float across = smoothstep(1.0, 0.2, abs(p.y));
      float ends = smoothstep(1.0, 0.45, abs(p.x));
      float streak = 0.86 + 0.14 * sin(p.y * 13.0 + vSeed * 41.0);
      float worn = 0.92 + 0.08 * sin(p.x * 7.0 + vSeed * 67.0);
      shape = across * ends;
      tone = streak * worn;
    } else if (vKind < 1.5) {
      // Pegada: planta e calcanhar como duas elipses, sem sola de
      // calçado moderno — pé descalço/sandália lê pelo contorno.
      vec2 ball = (p - vec2(0.32, 0.0)) / vec2(0.58, 0.82);
      vec2 heel = (p - vec2(-0.58, 0.0)) / vec2(0.38, 0.62);
      float d = min(length(ball), length(heel));
      shape = smoothstep(1.0, 0.45, d);
      tone = 0.9 + 0.1 * smoothstep(1.0, 0.0, d);
    } else if (vKind < 2.5) {
      // Desgaste: mancha radial irregular, sem borda de disco.
      float d = length(p);
      float blotch = 0.78
        + 0.22 * sin(atan(p.y, p.x) * 3.0 + vSeed * 53.0)
        * sin(d * 5.0 - vSeed * 29.0);
      shape = smoothstep(1.0, 0.15, d) * blotch;
    } else {
      // Sulco de arrasto: linha estreita e contínua no rumo.
      shape = smoothstep(1.0, 0.1, abs(p.y))
        * smoothstep(1.0, 0.6, abs(p.x));
      tone = 0.88;
    }
    // Decalque distante dissolve na névoa do vale em vez de recortar.
    float fogFade = 1.0 - smoothstep(190.0, 360.0, vDist);
    float alpha = shape * vAlpha * fogFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor * tone, alpha);
  }
`

export function ArcaTrilhasDoCanteiro({
  intensity = 0,
  workProgress = 0.55,
  quality = "alta",
  seed,
  rainIntensity = 0,
}: ArcaTrilhasProps) {
  const marks = useMemo(() => buildGroundMarksLayout(quality, seed), [quality, seed])

  const geometry = useDisposable(
    useMemo(() => {
      const instanced = instancedQuad(marks.length, true)
      const n = marks.length
      const center = new Float32Array(n * 3)
      const size = new Float32Array(n * 2)
      const heading = new Float32Array(n)
      const color = new Float32Array(n * 3)
      const alpha = new Float32Array(n)
      const params = new Float32Array(n * 4)
      const kind = new Float32Array(n)
      const aSeed = new Float32Array(n)
      const tint = new Color()
      marks.forEach((mark, i) => {
        center.set(mark.position, i * 3)
        size.set(mark.size, i * 2)
        heading[i] = mark.heading
        tint.set(mark.color)
        color.set([tint.r, tint.g, tint.b], i * 3)
        alpha[i] = mark.alpha
        params.set([mark.reveal, mark.baseFactor, mark.fadeStart, mark.fadeAmount], i * 4)
        kind[i] = KIND_INDEX[mark.kind]
        aSeed[i] = mark.seed
      })
      setInstancedAttributes(instanced, [["aCenter", center, 3], ["aSize", size, 2], ["aHeading", heading, 1], ["aColor", color, 3], ["aAlpha", alpha, 1], ["aP", params, 4], ["aKind", kind, 1], ["aSeed", aSeed, 1]])
      return instanced
    }, [marks]),
  )

  const uniforms = useMemo(
    () => ({
      uIntensity: { value: 0 },
      uProgress: { value: 0.55 },
      uRain: { value: 0 },
    }),
    [],
  )
  useEffect(() => {
    uniforms.uIntensity.value = Math.min(1, Math.max(0, intensity))
    uniforms.uProgress.value = Math.min(1, Math.max(0, workProgress))
    uniforms.uRain.value = Math.min(1, Math.max(0, rainIntensity))
  }, [intensity, workProgress, rainIntensity, uniforms])

  if (intensity <= 0) return null
  return (
    <ShaderLayer
      name="Canteiro_Trilhas_E_Pegadas"
      geometry={geometry}
      uniforms={uniforms}
      vertex={VERTEX}
      fragment={FRAGMENT}
      renderOrder={1}
    />
  )
}
