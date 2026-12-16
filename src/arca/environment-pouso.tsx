import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { BufferAttribute, MeshStandardMaterial, PlaneGeometry } from "three"
import type { EnvironmentQuality } from "./environment-config"
import { JAR_PROFILE, JAR_SEGMENTS, type CanteiroPart, type CanteiroPartKind } from "./environment-canteiro-config"
import {
  buildPousoLayout,
  POUSO_GROUND_SEGMENTS,
  POUSO_GROUND_SIZE,
  pousoGroundColor,
  pousoGroundY,
  type PousoPhase,
} from "./environment-pouso-config"
import { PartInstances, useJarPoints } from "./environment-shared"

import { environmentFrameDelta } from "./environment-math"

/**
 * Cenário do pouso (rodada 7) — componente pronto para plugar, ainda NÃO
 * integrado na ArcaScene (arquivo de outra frente).
 *
 * Terras altas genéricas sem pico reconhecível nem placa (MUNDO §8):
 * terra lavada que verdeja por fase, leito de repouso da arca com rampa
 * de terra, altar de pedras, acampamento da família, plantio inicial e
 * rebanho solto. A arca em si é o GLB existente — a integração posiciona
 * o modelo com `ARK_REST` (environment-pouso-config) sobre este leito,
 * junto do ambiente exterior (céu/hora/chuva/arco) já existente.
 *
 * Fases por prop, na ordem de Gn 8:17–20: "saida" (lama, rastros,
 * rebanho perto da rampa, altar ainda não levantado), "altar" (altar
 * construído com fogo sóbrio, acampamento crescendo, primeiros sulcos)
 * e "modo-livre" (altar mantido sem repetir sacrifício, casa de barro,
 * curral, plantio verde, crias). Quem decide o beat é o gameplay.
 *
 * Orçamento: até 8 draw calls (7 tipos instanciados + terreno), tris
 * medidos em pousoBudget() e travados por teste. Tudo noCollision.
 */

export interface ArcaPousoProps {
  phase?: PousoPhase
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
}

const KIND_NAMES: Record<CanteiroPartKind, string> = {
  vara: "Pouso_Varas_E_Troncos",
  tabua: "Pouso_Pedras_E_Barro",
  jarro: "Pouso_Jarros",
  cone: "Pouso_Tendas_Capim_E_Cristas",
  caminho: "Pouso_Lama_Pocas_E_Rastros",
  fogo: "Pouso_Fogo",
  fumaca: "Pouso_Fumaca",
}

const SHADOW_KINDS = new Set<CanteiroPartKind>(["vara", "tabua", "jarro", "cone"])

function KindInstances({
  kind,
  parts,
  materialRef,
}: {
  kind: CanteiroPartKind
  parts: CanteiroPart[]
  materialRef?: React.RefObject<MeshStandardMaterial | null>
}) {
  const jarPoints = useJarPoints(JAR_PROFILE)
  const shadow = SHADOW_KINDS.has(kind)
  return (
    <PartInstances
      name={KIND_NAMES[kind]}
      parts={parts}
      castShadow={shadow}
      receiveShadow={kind !== "fumaca" && kind !== "fogo"}
      renderOrder={kind === "fumaca" ? 4 : kind === "caminho" ? 1 : 0}
    >
      {kind === "vara" && <cylinderGeometry args={[0.5, 0.5, 1, 7]} />}
      {kind === "tabua" && <boxGeometry args={[1, 1, 1]} />}
      {kind === "jarro" && <latheGeometry args={[jarPoints, JAR_SEGMENTS]} />}
      {(kind === "cone" || kind === "fogo") && <coneGeometry args={[0.5, 1, 8]} />}
      {kind === "caminho" && <circleGeometry args={[0.5, 12]} />}
      {kind === "fumaca" && <icosahedronGeometry args={[0.5, 0]} />}
      {kind === "fogo" ? (
        <meshStandardMaterial
          ref={materialRef}
          roughness={1}
          emissive="#ff7a26"
          emissiveIntensity={1.6}
          transparent
          opacity={0.92}
          depthWrite={false}
        />
      ) : kind === "fumaca" ? (
        <meshStandardMaterial
          ref={materialRef}
          roughness={1}
          flatShading
          transparent
          opacity={0.32}
          depthWrite={false}
        />
      ) : (
        <meshStandardMaterial roughness={1} flatShading={kind === "cone"} />
      )}
    </PartInstances>
  )
}

/** Malha de terreno deslocada pela cota pura, com cor por vértice/fase. */
function PousoGround({
  phase,
  quality,
}: {
  phase: PousoPhase
  quality: EnvironmentQuality
}) {
  const segments = POUSO_GROUND_SEGMENTS[quality]
  const geometry = useMemo(() => {
    const geo = new PlaneGeometry(
      POUSO_GROUND_SIZE,
      POUSO_GROUND_SIZE,
      segments,
      segments,
    )
    geo.rotateX(-Math.PI / 2)
    const position = geo.attributes.position
    const colors = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const z = position.getZ(i)
      position.setY(i, pousoGroundY(x, z))
      const [r, g, b] = pousoGroundColor(x, z, phase)
      colors[i * 3] = r
      colors[i * 3 + 1] = g
      colors[i * 3 + 2] = b
    }
    geo.setAttribute("color", new BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [phase, segments])

  useLayoutEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh
      name="Pouso_Terra_Alta_Lavada"
      geometry={geometry}
      receiveShadow
      userData={{ noCollision: true }}
    >
      <meshStandardMaterial vertexColors roughness={1} />
    </mesh>
  )
}

export function ArcaPouso({
  phase = "saida",
  quality = "alta",
  seed,
  paused = false,
}: ArcaPousoProps) {
  const parts = useMemo(
    () => buildPousoLayout(quality, phase, seed),
    [quality, phase, seed],
  )
  const byKind = useMemo(() => {
    const grouped = new Map<CanteiroPartKind, CanteiroPart[]>()
    for (const part of parts) {
      const list = grouped.get(part.kind) ?? []
      list.push(part)
      grouped.set(part.kind, list)
    }
    return grouped
  }, [parts])

  const fireMaterial = useRef<MeshStandardMaterial>(null)
  const smokeMaterial = useRef<MeshStandardMaterial>(null)
  const time = useRef(0)

  // Só fogo e fumaça respiram: zero alocação, sem re-render por frame.
  useFrame((_, delta) => {
    if (paused) return
    time.current += environmentFrameDelta(delta)
    if (fireMaterial.current) {
      fireMaterial.current.emissiveIntensity =
        1.6 + Math.sin(time.current * 9.3) * 0.28 + Math.sin(time.current * 23.7) * 0.14
    }
    if (smokeMaterial.current) {
      smokeMaterial.current.opacity = 0.3 + Math.sin(time.current * 0.7) * 0.05
    }
  })

  return (
    <group name="Cenario_Do_Pouso">
      <PousoGround phase={phase} quality={quality} />
      {(Object.keys(KIND_NAMES) as CanteiroPartKind[]).map((kind) => (
        <KindInstances
          key={kind}
          kind={kind}
          parts={byKind.get(kind) ?? []}
          materialRef={
            kind === "fogo" ? fireMaterial : kind === "fumaca" ? smokeMaterial : undefined
          }
        />
      ))}
    </group>
  )
}
