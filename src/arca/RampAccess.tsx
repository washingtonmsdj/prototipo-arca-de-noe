import { useEffect, useMemo } from "react"
import { FrontSide } from "three"
import { buildInstancedBoxes, type BoxInstance } from "./collision-proxy"
import { createWoodMaterial } from "./wood-material"

/**
 * Guardas das aberturas dos pavimentos (frente 1, rodada 4).
 *
 * Antes: 6 guardas × (3 travessas + postes a cada ~2 m) = 102 meshes
 * individuais = 102 draw calls, o maior bloco restante da cena depois
 * do join dos GLBs. Agora as mesmas 102 caixas, nas mesmas posições e
 * tamanhos, vão num único InstancedMesh (1 draw call) com tom variado
 * por peça; colisão idêntica via raycast nas instâncias + os 6
 * colisores invisíveis originais, que não mudaram.
 */

interface GuardSpec {
  x: number
  y: number
  z: number
  span: number
  cross?: boolean
}

const GUARDS: GuardSpec[] = [
  // Actual GLB openings: [-48,-13] and [8,43], width 4.5m.
  // Guard the upper floor, leaving the high end open for ramp arrival.
  ...[{ start: -48, y: 4.85 }, { start: 8, y: 9.05 }].flatMap(({ start, y }): GuardSpec[] => [
    { x: start + 17.5, y, z: -2.3, span: 35 },
    { x: start + 17.5, y, z: 2.3, span: 35 },
    { x: start - 0.08, y, z: 0, span: 4.6, cross: true },
  ]),
]

/** Tom determinístico por peça: nenhuma vara sai da mesma tábua. */
function pieceTone(index: number): string {
  const hash = Math.abs(Math.sin(index * 127.1 + 311.7) * 43758.5453) % 1
  const tone = 0.88 + 0.24 * hash
  const channel = (base: number) =>
    Math.round(Math.min(255, base * tone)).toString(16).padStart(2, "0")
  // Base #795333 modulada; instanceColor multiplica a cor do material,
  // então o material vai branco e o tom mora na instância.
  return `#${channel(0x79)}${channel(0x53)}${channel(0x33)}`
}

export function guardrailBoxes(): BoxInstance[] {
  const boxes: BoxInstance[] = []
  for (const guard of GUARDS) {
    const rotationY = guard.cross ? Math.PI / 2 : 0
    const along = (offset: number): [number, number] =>
      guard.cross ? [guard.x, guard.z - offset] : [guard.x + offset, guard.z]
    for (const level of [0.12, 0.55, 1.1]) {
      boxes.push({
        position: [guard.x, guard.y + level, guard.z],
        size: [guard.span, 0.14, 0.14],
        rotationY,
        color: pieceTone(boxes.length),
      })
    }
    const segments = Math.ceil(guard.span / 2)
    for (let i = 0; i <= segments; i++) {
      const [x, z] = along(-guard.span / 2 + (i * guard.span) / segments)
      boxes.push({
        position: [x, guard.y + 0.6, z],
        size: [0.16, 1.2, 0.16],
        rotationY,
        color: pieceTone(boxes.length),
      })
    }
  }
  return boxes
}

export function RampAccess() {
  const guardrails = useMemo(() => {
    const material = createWoodMaterial({
      name: "Madeira_Guardas_Rampa",
      color: "#ffffff",
      roughness: 0.9,
      side: FrontSide, // caixas fechadas, sem custo de dupla face
    })
    return buildInstancedBoxes("Opening_Guardrail", guardrailBoxes(), material)
  }, [])
  useEffect(() => () => {
    guardrails.geometry.dispose()
    ;(guardrails.material as { dispose: () => void }).dispose()
  }, [guardrails])

  return <group name="Ramp_Access_Runtime">
    {/* Continuous exterior support; no duplicate exterior railings. */}
    <mesh name="Ramp_Walkable" position={[-55, 2.25, 31.55]}
      rotation={[-Math.PI / 2 + Math.atan(5.2 / 40), 0, 0]} userData={{ walkable: true, colliderOnly: true }}>
      <planeGeometry args={[8, Math.hypot(40, 5.2)]} />
      <meshBasicMaterial visible={false} />
    </mesh>
    <primitive object={guardrails} dispose={null} />
    {GUARDS.map((guard, index) => <mesh key={index} name="Opening_Guardrail_Collider"
      position={[guard.x, guard.y + 0.6, guard.z]}
      rotation={[0, guard.cross ? Math.PI / 2 : 0, 0]}
      userData={{ colliderOnly: true }}>
      <boxGeometry args={[guard.span, 1.2, 0.16]} />
      <meshBasicMaterial visible={false} />
    </mesh>)}
  </group>
}
