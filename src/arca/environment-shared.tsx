import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Object3D, Quaternion, Vector2, Vector3, type Blending, type Side } from "three"

/**
 * Rodada 24 — blocos de apresentação compartilhados pelas camadas
 * do ambiente (enxugar JS sem cortar camada de lore). Antes cada
 * camada repetia o mesmo dispose, o mesmo quad instanciado, o
 * mesmo relógio com delta limitado e — nas camadas de peças
 * (mercado, limpeza/colheita, semeadura/estoque) — o mesmo
 * SolidInstances + camada de tecido instanciada. Aqui mora uma
 * cópia só; comportamento, nomes de mesh, orçamentos e padrão
 * neutro de cada camada ficam exatamente como estavam.
 *
 * Tudo continua noCollision: apresentação, sem colisão nova.
 *
 * Nome de atributo GLSL `aP` = parâmetros vec4 da instância
 * (kind/seed/alpha/tilt ou equivalente por camada); encurtado de
 * `aParams` pelo Agente 1 p/ folga no teto de JS — JS e shader
 * usam o mesmo nome, travado pelos testes das camadas.
 */

/**
 * Atributos instanciados de uma geometria numa chamada só (Agente 1,
 * enxugamento): as camadas repetiam
 * `geometry.setAttribute("aX", new InstancedBufferAttribute(arr, n))`
 * 57 vezes. Mesmos nomes/arrays/itemSize, na mesma ordem.
 */
export function setInstancedAttributes(
  geometry: InstancedBufferGeometry,
  attributes: ReadonlyArray<readonly [string, Float32Array, number]>,
): void {
  for (const [name, array, itemSize] of attributes) {
    geometry.setAttribute(
      name,
      new InstancedBufferAttribute(array, itemSize),
    )
  }
}

/** Descarta o recurso (geometria) ao desmontar ou trocar. */
export function useDisposable<T extends { dispose: () => void }>(value: T): T {
  useEffect(() => () => value.dispose(), [value])
  return value
}

/** Idem para atributos comuns (Points/estrelas), sem instância. */
export function setBufferAttributes(
  geometry: BufferGeometry,
  attributes: ReadonlyArray<readonly [string, Float32Array, number]>,
): void {
  for (const [name, array, itemSize] of attributes) {
    geometry.setAttribute(name, new BufferAttribute(array, itemSize))
  }
}

/** Quad unitário instanciado; `flat` deita no chão (xz), senão xy. */
export function instancedQuad(
  count: number,
  flat = false,
): InstancedBufferGeometry {
  const positions = flat
    ? [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5]
    : [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]
  const geo = new InstancedBufferGeometry()
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  )
  geo.setAttribute(
    "uv",
    new BufferAttribute(
      new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]),
      2,
    ),
  )
  geo.instanceCount = count
  return geo
}

/**
 * Relógio da camada: a CPU só avança um tempo por frame e escreve
 * nos uniforms `uTime`. Delta limitado a 0,05s — hitch não faz a
 * camada pular de fase; `paused` congela.
 */
export function useLayerClock(
  paused: boolean,
  ...uniforms: Array<{ uTime: { value: number } }>
): { current: number } {
  const time = useRef(0)
  useFrame((_, delta) => {
    if (paused) return
    time.current += Math.min(delta, 0.05)
    for (const uniform of uniforms) uniform.uTime.value = time.current
  })
  return time
}

/** Pontos do perfil do jarro (lathe) a partir do perfil puro. */
export function useJarPoints(
  profile: ReadonlyArray<readonly [number, number]>,
): Vector2[] {
  return useMemo(
    () => profile.map(([radius, y]) => new Vector2(radius, y)),
    [profile],
  )
}

/**
 * Casca comum das camadas de shader (Agente 1, enxugamento
 * compensatório): 19 camadas repetiam o mesmo par
 * mesh/points + shaderMaterial — geometria pronta, userData
 * noCollision, frustumCulled desligado (a animação é no shader,
 * a esfera da geometria não acompanha), material transparente
 * sem escrever profundidade. Aqui mora uma cópia só; nome,
 * geometria, uniforms, shaders, renderOrder e os extras
 * (side/blending/polygonOffset) de cada camada ficam exatamente
 * como estavam, e o draw call continua sendo um por camada.
 * Extra ausente chega undefined e o R3F ignora a prop, então o
 * material nasce com o padrão do three, como antes.
 */
export function ShaderLayer({
  name,
  geometry,
  uniforms,
  vertex,
  fragment,
  renderOrder,
  asPoints,
  side,
  blending,
  polygonOffsetFactor,
}: {
  name: string
  geometry: BufferGeometry
  uniforms: { [uniform: string]: { value: unknown } }
  vertex: string
  fragment: string
  renderOrder: number
  asPoints?: boolean
  side?: Side
  blending?: Blending
  polygonOffsetFactor?: number
}) {
  const material = (
    <shaderMaterial
      uniforms={uniforms}
      vertexShader={vertex}
      fragmentShader={fragment}
      transparent
      depthWrite={false}
      side={side}
      blending={blending}
      polygonOffset={polygonOffsetFactor !== undefined}
      polygonOffsetFactor={polygonOffsetFactor}
    />
  )
  const props = {
    name,
    geometry,
    userData: { noCollision: true },
    renderOrder,
    frustumCulled: false,
  }
  return asPoints
    ? <points {...props}>{material}</points>
    : <mesh {...props}>{material}</mesh>
}

/** Parte instanciada genérica (canteiro, interior, pouso). */
export interface InstancedPart {
  position: [number, number, number]
  scale: [number, number, number]
  quaternion: [number, number, number, number]
  color: string
}

/**
 * Casca comum das partes instanciadas: matriz/cor por instância e
 * o `<instancedMesh>` noCollision. Geometria e material de cada
 * tipo continuam declarados por quem chama (children).
 */
export function PartInstances({
  name,
  parts,
  castShadow,
  receiveShadow,
  renderOrder = 0,
  children,
}: {
  name: string
  parts: InstancedPart[]
  castShadow: boolean
  receiveShadow: boolean
  renderOrder?: number
  children: ReactNode
}) {
  const mesh = useRef<InstancedMesh>(null)
  const gl = useThree((state) => state.gl)

  useLayoutEffect(() => {
    if (!mesh.current) return
    const dummy = new Object3D()
    const color = new Color()
    parts.forEach((part, index) => {
      dummy.position.set(...part.position)
      dummy.scale.set(...part.scale)
      dummy.quaternion.set(...part.quaternion)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(index, dummy.matrix)
      color.set(part.color)
      mesh.current!.setColorAt(index, color)
    })
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
    // Shadow map estático: caster que monta/muda de layout pede
    // renovação, e o cleanup idem ao desmontar — senão a sombra
    // do estado velho fica no mapa (andaime projetando na viagem).
    if (castShadow) gl.shadowMap.needsUpdate = true
    return () => {
      if (castShadow) gl.shadowMap.needsUpdate = true
    }
  }, [parts, castShadow, gl])

  if (!parts.length) return null
  return (
    <instancedMesh
      ref={mesh}
      name={name}
      args={[undefined, undefined, parts.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      userData={{ noCollision: true }}
      renderOrder={renderOrder}
    >
      {children}
    </instancedMesh>
  )
}

/** Tipos de peça das camadas de peças (mercado/limpeza/semeadura). */
export type EnvironmentPieceKind = "solido" | "monte" | "jarro" | "tecido"

/** Peça genérica dessas camadas; o papel é do contrato de cada uma. */
export interface EnvironmentPiece {
  kind: EnvironmentPieceKind
  role: string
  position: [number, number, number]
  scale: [number, number, number]
  rotationY: number
  tiltX: number
  color: string
  alpha: number
  seed: number
}

function SolidPieceInstances({
  kind,
  pieces,
  name,
  jarProfile,
  jarSegments,
}: {
  kind: Exclude<EnvironmentPieceKind, "tecido">
  pieces: EnvironmentPiece[]
  name: string
  jarProfile: ReadonlyArray<readonly [number, number]>
  jarSegments: number
}) {
  const mesh = useRef<InstancedMesh>(null)
  const gl = useThree((state) => state.gl)
  const jarPoints = useJarPoints(jarProfile)

  // Layout (como PartInstances): matrizes e esfera envolvente prontas
  // antes do primeiro quadro — sem um frame com instâncias na origem
  // nem culling pela esfera errada na estreia da camada.
  useLayoutEffect(() => {
    const target = mesh.current
    if (!target) return
    const matrix = new Matrix4()
    const quaternion = new Quaternion()
    const euler = new Euler()
    const color = new Color()
    pieces.forEach((piece, i) => {
      euler.set(0, piece.rotationY, 0)
      quaternion.setFromEuler(euler)
      matrix.compose(
        new Vector3(...piece.position),
        quaternion,
        new Vector3(...piece.scale),
      )
      target.setMatrixAt(i, matrix)
      target.setColorAt(i, color.set(piece.color))
    })
    target.instanceMatrix.needsUpdate = true
    if (target.instanceColor) target.instanceColor.needsUpdate = true
    // Sólidos/montes/jarros são estáticos e localizados (mercado,
    // limpeza, semeadura): esfera envolvente das instâncias liga o
    // frustum culling, como já faz o PartInstances — fora de quadro
    // saem do desenho e do passe de sombra. Material padrão, sem
    // deslocamento em shader: a esfera é exata e recalcula com as
    // matrizes quando as peças mudam.
    target.computeBoundingSphere()
    // Idem PartInstances: sólido sempre projeta; montar/mudar/
    // desmontar (degrau adaptativo corta a camada) renova o mapa.
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.needsUpdate = true
    }
  }, [pieces, gl])

  if (pieces.length === 0) return null
  return (
    <instancedMesh
      ref={mesh}
      name={name}
      args={[undefined, undefined, pieces.length]}
      castShadow
      receiveShadow
      userData={{ noCollision: true }}
    >
      {kind === "solido" && <boxGeometry args={[1, 1, 1]} />}
      {kind === "monte" && <coneGeometry args={[0.5, 1, 8]} />}
      {kind === "jarro" && <latheGeometry args={[jarPoints, jarSegments]} />}
      <meshStandardMaterial roughness={0.92} metalness={0.02} />
    </instancedMesh>
  )
}

/**
 * Camada de peças completa: sólidos/montes/jarros instanciados +
 * tecido/poeira num quad instanciado com shader da camada. Os
 * uniforms `uSway` e `uFlutter` recebem o mesmo valor — cada
 * shader declara o nome que usa e o outro é ignorado.
 */
export function PieceLayer({
  name,
  pieces,
  clothKind,
  vertexShader,
  fragmentShader,
  sway,
  dust,
  paused,
  jarProfile,
  jarSegments,
  names,
}: {
  name: string
  pieces: EnvironmentPiece[]
  clothKind: Record<string, number>
  vertexShader: string
  fragmentShader: string
  sway: number
  dust: number
  paused: boolean
  jarProfile: ReadonlyArray<readonly [number, number]>
  jarSegments: number
  names?: Partial<Record<EnvironmentPieceKind, string>>
}) {
  const visible = useMemo(() => {
    const byKind: Record<EnvironmentPieceKind, EnvironmentPiece[]> = {
      solido: [],
      monte: [],
      jarro: [],
      tecido: [],
    }
    for (const piece of pieces) byKind[piece.kind].push(piece)
    return byKind
  }, [pieces])

  const clothGeometry = useDisposable(
    useMemo(() => {
      const cloth = visible.tecido
      const geo = instancedQuad(cloth.length)
      const n = cloth.length
      const positions = new Float32Array(n * 3)
      const sizes = new Float32Array(n * 2)
      const params = new Float32Array(n * 4)
      const rotations = new Float32Array(n)
      const colors = new Float32Array(n * 3)
      const color = new Color()
      cloth.forEach((piece, i) => {
        positions.set(piece.position, i * 3)
        sizes.set([piece.scale[0], piece.scale[1]], i * 2)
        params.set(
          [clothKind[piece.role] ?? 0, piece.seed, piece.alpha, piece.tiltX],
          i * 4,
        )
        rotations[i] = piece.rotationY
        color.set(piece.color)
        colors.set([color.r, color.g, color.b], i * 3)
      })
      setInstancedAttributes(geo, [["aPosition", positions, 3], ["aSize", sizes, 2], ["aP", params, 4], ["aRotationY", rotations, 1], ["aColor", colors, 3]])
      return geo
    }, [visible, clothKind]),
  )

  const clothUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSway: { value: 0 },
      uFlutter: { value: 0 },
      uDust: { value: 0 },
    }),
    [],
  )

  useEffect(() => {
    clothUniforms.uSway.value = sway
    clothUniforms.uFlutter.value = sway
    clothUniforms.uDust.value = dust
  }, [sway, dust, clothUniforms])

  useLayerClock(paused, clothUniforms)

  return (
    <group name={name}>
      <SolidPieceInstances
        kind="solido"
        pieces={visible.solido}
        name={names?.solido ?? `${name}_Solidos`}
        jarProfile={jarProfile}
        jarSegments={jarSegments}
      />
      <SolidPieceInstances
        kind="monte"
        pieces={visible.monte}
        name={names?.monte ?? `${name}_Montes`}
        jarProfile={jarProfile}
        jarSegments={jarSegments}
      />
      <SolidPieceInstances
        kind="jarro"
        pieces={visible.jarro}
        name={names?.jarro ?? `${name}_Cestos_Jarros`}
        jarProfile={jarProfile}
        jarSegments={jarSegments}
      />
      {visible.tecido.length > 0 && (
        <ShaderLayer
          name={names?.tecido ?? `${name}_Tecido_Poeira`}
          geometry={clothGeometry}
          uniforms={clothUniforms}
          vertex={vertexShader}
          fragment={fragmentShader}
          renderOrder={3}
          side={DoubleSide}
        />
      )}
    </group>
  )
}
