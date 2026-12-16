import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Color, InstancedBufferAttribute, InstancedMesh, Object3D } from "three"
import { animalPlacements } from "./enclosureLayout"
import {
  ANIMAL_COAT_PATTERN_INDEX,
  ANIMAL_SILHOUETTE_CLASSES,
  animalCoatFor,
  animalSilhouetteGeometry,
  createAnimalSilhouetteMaterial,
  groupAnimalPlacements,
  grownPlacementTransform,
  type AnimalGrowthProgress,
  type AnimalPlacement,
  type AnimalSilhouetteClass,
} from "./animal-silhouettes"

// Blockout per owner plan (2026-12-15): every one of the 162 groups is
// visible as a low-poly silhouette exactly inside its final envelope in
// metres (ANIMAL_BLOCKOUT_DIMENSIONS), populating the game now; own
// procedural models ("modelo-proprio" in ANIMAL_MODELING_STATUS, all
// 162 groups from rounds 5-58) are the evolution of the blockout, and
// definitive modelling (rounds 59-63: fifteen groups so far) changes
// no measure. One hundred and sixty-two instanced meshes total (one
// own model per catalogue group),
// each carrying its subset in
// userData.individuals for SceneCollision, whose per-individual bounds come
// from the unit-cube bounding box every silhouette preserves.
//
// Round 4: the envelope is the EXIT size. Juvenile groups (the large ones,
// per the owner's decision: young adults for most, juveniles for the large)
// board smaller inside the envelope and grow to fill it as growthProgress
// goes 0 -> 1 over the year inside; feet stay on the pen floor and no axis
// ever exceeds the envelope. Collision keeps the planner's placements
// verbatim, so the collision envelope is the exit envelope throughout.
// Default progress 1 renders the exit size, exactly as before this round;
// the voyage integration passes the year's progress (number for all
// juvenile groups, or a record keyed by animalKey).
//
// Coat is per catalogue group within the same mesh: sober base colour via
// instanceColor plus a pattern (listras/manchas/malhas/dorso) carried by an
// instanced aCoat attribute and shaded in the fragment shader. No extra
// draw call; explicit markings only where the group name carries them.

const idleUniform = { value: 0 }

function SilhouetteInstances({
  kind,
  placements,
  growthProgress,
}: {
  kind: AnimalSilhouetteClass
  placements: AnimalPlacement[]
  growthProgress: AnimalGrowthProgress
}) {
  const mesh = useRef<InstancedMesh>(null)
  // Clone the shared class geometry: the instanced aCoat attribute belongs
  // to this mesh's placements, not to the cached geometry.
  const geometry = useMemo(() => animalSilhouetteGeometry(kind).clone(), [kind])
  const material = useMemo(() => createAnimalSilhouetteMaterial(idleUniform), [])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useLayoutEffect(() => {
    if (!mesh.current) return
    const transform = new Object3D()
    const color = new Color()
    const coat = new Float32Array(placements.length * 4)
    placements.forEach((placement, index) => {
      const grown = grownPlacementTransform(placement, growthProgress)
      transform.position.set(...grown.position)
      transform.scale.set(...grown.scale)
      transform.rotation.set(0, placement.rotation, 0)
      transform.updateMatrix()
      mesh.current!.setMatrixAt(index, transform.matrix)
      const groupCoat = animalCoatFor(placement)
      // Same coat for the whole group; sex reads as a slight lightness
      // shift only, not a different colour.
      const [hue, saturation, lightness] = groupCoat.hsl
      color.setHSL(hue, saturation, lightness + (placement.sex === "M" ? -0.02 : 0.02))
      mesh.current!.setColorAt(index, color)
      coat.set(
        [ANIMAL_COAT_PATTERN_INDEX[groupCoat.pattern], groupCoat.seed, groupCoat.strength, 0],
        index * 4,
      )
    })
    geometry.setAttribute("aCoat", new InstancedBufferAttribute(coat, 4))
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingBox()
    mesh.current.computeBoundingSphere()
  }, [placements, growthProgress, geometry])

  return (
    <instancedMesh
      ref={mesh}
      name={`Animais_${kind}_${placements.length}`}
      args={[geometry, material, placements.length]}
      userData={{
        individuals: placements,
        purpose:
          "Silhuetas procedurais por classe dentro do envelope calibrado por especie/postura; todos alocados dentro da arca",
      }}
      receiveShadow
    />
  )
}

export function AnimalBlocks({
  growthProgress = 1,
}: {
  /**
   * Year-inside growth of the juvenile groups: 0 at boarding, 1 at exit
   * size. A number applies to every juvenile group; a record sets it per
   * animalKey (groups absent from the record stay at exit size).
   */
  growthProgress?: AnimalGrowthProgress
} = {}) {
  const groups = useMemo(() => groupAnimalPlacements(animalPlacements), [])

  useFrame((_, delta) => {
    idleUniform.value += Math.min(delta, 0.05)
  })

  return (
    <group
      name="Animais_Referencia_Internos"
      userData={{ individuals: animalPlacements }}
    >
      {ANIMAL_SILHOUETTE_CLASSES.map(kind => (
        <SilhouetteInstances
          key={kind}
          kind={kind}
          placements={groups[kind]}
          growthProgress={growthProgress}
        />
      ))}
    </group>
  )
}
