import { describe, expect, it } from "vitest"
import dimensions from "../../concepts/arca/dimensoes-animais-jogo-v1.json"
import { housingClassFor, housingCoverage } from "./animalPlanning"
import {
  animalPlacements,
  pendingAnimals,
  physicalPens,
} from "./enclosureLayout"
import {
  baseModules,
  moduleAccessSummary,
  planningSummary,
  serviceZones,
} from "./plannedEnclosures"

describe("ark animal enclosure layout", () => {
  it("keeps every catalogued individual inside the ark", () => {
    expect(dimensions.total_groups).toBe(162)
    expect(dimensions.total_individuals).toBe(1080)
    expect(dimensions.animals).toHaveLength(162)
    // JSON fonte ainda declara 1.080; resolução aprovada do dono
    // (2026-12-15, ocapis sete pares) entra por override do planejador:
    // placements = 1.092 unidades de planejamento.
    expect(animalPlacements).toHaveLength(1092)
    expect(
      animalPlacements.filter(placement => placement.animalKey === "ocapis"),
    ).toHaveLength(14)
    expect(pendingAnimals).toHaveLength(0)
    expect(dimensions.animals.every(animal => animal.staging_position_m === null)).toBe(true)
  })

  it("assigns one deterministic planned pen and housing class to every group", () => {
    expect(physicalPens).toHaveLength(162)
    expect(new Set(physicalPens.map(pen => pen.id)).size).toBe(162)
    expect(new Set(physicalPens.map(pen => pen.animal_key)).size).toBe(162)
    expect(housingCoverage().size).toBe(162)

    for (const animal of dimensions.animals) {
      expect(() => housingClassFor(animal.id)).not.toThrow()
      expect(physicalPens.some(pen => pen.animal_key === animal.id)).toBe(true)
    }
  })

  it("keeps every planned pen inside its structural Blender module", () => {
    const modules = new Map(baseModules.map(module => [module.id, module]))
    for (const pen of physicalPens) {
      const module = modules.get(pen.module_id)
      expect(module, pen.module_id).toBeDefined()
      expect(pen.bounds_m.min[0]).toBeGreaterThanOrEqual(module!.min[0] - 1e-6)
      expect(pen.bounds_m.min[2]).toBeGreaterThanOrEqual(module!.min[2] - 1e-6)
      expect(pen.bounds_m.max[0]).toBeLessThanOrEqual(module!.max[0] + 1e-6)
      expect(pen.bounds_m.max[2]).toBeLessThanOrEqual(module!.max[2] + 1e-6)
      expect(pen.bounds_m.min[1]).toBeGreaterThanOrEqual(module!.min[1] - 1e-6)
      expect(pen.bounds_m.max[1]).toBeLessThanOrEqual(module!.max[1] + 1e-6)
    }
  })

  it("does not overlap planned pens within the same structural module", () => {
    const byModule = new Map<string, typeof physicalPens>()
    for (const pen of physicalPens) {
      const list = byModule.get(pen.module_id)
      if (list) list.push(pen)
      else byModule.set(pen.module_id, [pen])
    }

    for (const pens of byModule.values()) {
      for (let i = 0; i < pens.length; i++) {
        for (let j = i + 1; j < pens.length; j++) {
          const a = pens[i].bounds_m
          const b = pens[j].bounds_m
          const overlapX = Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0])
          const overlapZ = Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2])
          expect(Math.min(overlapX, overlapZ)).toBeLessThanOrEqual(1e-6)
        }
      }
    }
  })

  it("gives every pen a usable route to the central aisle or a service spine", () => {
    const modules = new Map(baseModules.map(module => [module.id, module]))
    const zones = new Map(serviceZones.map(zone => [zone.id, zone]))

    for (const pen of physicalPens) {
      const module = modules.get(pen.module_id)
      expect(module, pen.module_id).toBeDefined()
      expect(pen.access.opening_width_m, pen.id).toBeGreaterThan(.1)

      if (pen.access.service_zone_id) {
        const zone = zones.get(pen.access.service_zone_id)
        expect(zone, pen.access.service_zone_id).toBeDefined()
        expect(zone!.purpose).toBe("circulacao")
        expect(pen.access.edge).toBe("min_x")
        expect(pen.access.gate_center_m[0]).toBeCloseTo(zone!.bounds_m.max[0], 6)
        expect(pen.access.gate_center_m[2]).toBeGreaterThanOrEqual(
          zone!.bounds_m.min[2] - 1e-6,
        )
        expect(pen.access.gate_center_m[2]).toBeLessThanOrEqual(
          zone!.bounds_m.max[2] + 1e-6,
        )
      } else if (pen.side > 0) {
        expect(pen.access.edge).toBe("max_z")
        expect(pen.access.gate_center_m[2]).toBeCloseTo(module!.max[2], 6)
      } else {
        expect(pen.access.edge).toBe("min_z")
        expect(pen.access.gate_center_m[2]).toBeCloseTo(module!.min[2], 6)
      }
    }
  })

  it("does not concentrate many pens in a few modules", () => {
    const byDeck = new Map<number, typeof moduleAccessSummary>()
    for (const module of moduleAccessSummary) {
      const list = byDeck.get(module.deck)
      if (list) list.push(module)
      else byDeck.set(module.deck, [module])
    }

    expect(Math.max(...byDeck.get(1)!.map(module => module.pens))).toBeLessThanOrEqual(1)
    expect(Math.max(...byDeck.get(2)!.map(module => module.pens))).toBeLessThanOrEqual(3)
    // Recinto dos ocapis redimensionado (14 un.) repacota o pavimento 2:
    // 3 módulos com 3 recintos (antes 1), teto de 3 por módulo mantido.
    expect(byDeck.get(2)!.filter(module => module.pens === 3)).toHaveLength(3)
    expect(Math.max(...byDeck.get(3)!.map(module => module.pens))).toBeLessThanOrEqual(2)
    expect(moduleAccessSummary.filter(module => module.pens > 0)).toHaveLength(128)
  })

  it("keeps service zones separate from animal floor space", () => {
    for (const zone of serviceZones) {
      for (const pen of physicalPens.filter(pen => pen.module_id === zone.module_id)) {
        const overlapX = Math.max(
          0,
          Math.min(zone.bounds_m.max[0], pen.bounds_m.max[0])
          - Math.max(zone.bounds_m.min[0], pen.bounds_m.min[0]),
        )
        const overlapZ = Math.max(
          0,
          Math.min(zone.bounds_m.max[2], pen.bounds_m.max[2])
          - Math.max(zone.bounds_m.min[2], pen.bounds_m.min[2]),
        )
        expect(overlapX * overlapZ, `${zone.id} x ${pen.id}`).toBeLessThanOrEqual(1e-6)
      }
    }
  })

  it("keeps every reference envelope inside its planned pen", () => {
    const pens = new Map(physicalPens.map(pen => [pen.id, pen]))

    for (const block of animalPlacements) {
      const pen = pens.get(block.enclosure)
      expect(pen, block.enclosure).toBeDefined()
      const { min, max } = pen!.bounds_m
      const rotated = Math.abs(block.rotation) > .1
      const halfX = (rotated ? block.dimensions[2] : block.dimensions[0]) / 2
      const halfY = block.dimensions[1] / 2
      const halfZ = (rotated ? block.dimensions[0] : block.dimensions[2]) / 2

      expect(block.position[0] - halfX).toBeGreaterThanOrEqual(min[0] - 1e-6)
      expect(block.position[0] + halfX).toBeLessThanOrEqual(max[0] + 1e-6)
      expect(block.position[1] - halfY).toBeGreaterThanOrEqual(min[1] - 1e-6)
      expect(block.position[1] + halfY).toBeLessThanOrEqual(max[1] + 1e-6)
      expect(block.position[2] - halfZ).toBeGreaterThanOrEqual(min[2] - 1e-6)
      expect(block.position[2] + halfZ).toBeLessThanOrEqual(max[2] + 1e-6)
    }
  })

  it("requires an explicit scale audit record for every animal group", () => {
    for (const animal of dimensions.animals) {
      expect(animal.reference_form, animal.id).toBeTruthy()
      expect(animal.life_stage, animal.id).toMatch(/^(adult|juvenile_independent)$/)
      expect(animal.posture, animal.id).toBeTruthy()
      expect(animal.dimension_basis, animal.id).toBeTruthy()
      expect(animal.scale_review, animal.id).toBe("zoological-proportion-v4")
      expect(animal.scale_confidence, animal.id).toMatch(/^(high|medium)$/)
      expect(animal.staging_position_m, animal.id).toBeNull()
      expect("enclosure" in animal, animal.id).toBe(false)
      expect("housing_status" in animal, animal.id).toBe(false)
      expect("dimension_status" in animal, animal.id).toBe(false)
    }
  })

  it("records posture-aware proportions instead of generic animal blocks", () => {
    const byId = new Map(dimensions.animals.map(animal => [animal.id, animal]))
    const anteater = byId.get("tamanduas")!
    const brownBear = byId.get("ursos_pardos")!
    const pig = byId.get("porcos")!

    expect(anteater.posture).toBe("quadrupede")
    expect(anteater.dimensions_m.height).toBeLessThan(brownBear.dimensions_m.height)
    expect(anteater.dimensions_m.length).toBeGreaterThan(anteater.dimensions_m.height * 2)
    expect(pig.dimensions_m.height).toBeLessThan(1)
    expect(dimensions.animals.every(animal => animal.posture && animal.dimension_basis)).toBe(true)
  })

  it("keeps planned occupancy visually coherent and reserves explicit service space", () => {
    expect(Math.max(...physicalPens.map(pen => pen.occupancy_ratio))).toBeLessThan(.66)

    // Body footprint is useful as a crowding ceiling, but not as a lower bound:
    // burrowing, climbing and flying animals legitimately need habitat area that
    // their body does not physically fill. To catch oversized pens, compare the
    // selected floor area with the planner's species-aware target instead.
    const targetEfficiency = physicalPens.map(pen =>
      pen.target_area_m2 / pen.floor_area_m2
    )
    expect(Math.min(...targetEfficiency)).toBeGreaterThan(.5)

    const pigPen = physicalPens.find(pen => pen.animal_key === "porcos")!
    expect(pigPen.occupancy_ratio).toBeGreaterThan(.3)

    expect(serviceZones.length).toBeGreaterThan(0)
    expect(serviceZones.every(zone => zone.area_m2 >= .5)).toBe(true)

    expect(planningSummary).toHaveLength(3)
    for (const deck of planningSummary) {
      expect(deck.animal_area_ratio).toBeGreaterThan(.25)
      expect(deck.animal_area_ratio).toBeLessThan(.8)
    }
  })

  it("uses compact specialist housing for the smallest animals", () => {
    expect(housingClassFor("camundongos")).toBe("small_cage")
    expect(housingClassFor("hamsters")).toBe("small_cage")
    expect(housingClassFor("pererecas")).toBe("micro_terrarium")
    expect(housingClassFor("formigas")).toBe("insectarium")

    const mousePen = physicalPens.find(pen => pen.animal_key === "camundongos")!
    const antPen = physicalPens.find(pen => pen.animal_key === "formigas")!
    expect(mousePen.floor_area_m2).toBeLessThan(1)
    expect(antPen.floor_area_m2).toBeLessThan(.7)
  })
})
