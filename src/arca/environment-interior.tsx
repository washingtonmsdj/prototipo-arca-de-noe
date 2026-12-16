import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { AdditiveBlending, DoubleSide, Group, MeshStandardMaterial } from "three"
import type { EnvironmentQuality } from "./environment-config"
import {
  buildInteriorLayout,
  DECK_FLOOR_Y,
  INTERIOR_JAR_PROFILE,
  INTERIOR_JAR_SEGMENTS,
  interiorAtmosphereState,
  interiorState,
  type InteriorPart,
  type InteriorPartKind,
  type VoyagePhase,
} from "./environment-interior-config"
import { PartInstances, useJarPoints } from "./environment-shared"

/**
 * Interior vivo (rodada 6) — componente pronto para plugar, ainda NÃO
 * integrado na ArcaScene (arquivo de outra frente).
 *
 * O ano dentro (docs/ANO-DENTRO.md) como cenário instanciado: feixes da
 * tsohar com poeira suspensa, gradiente de luz por pavimento,
 * lamparinas de óleo, tulhas/jarros de estoque que esvaziam ao longo
 * das fases, tanques de água com canaleta, cama seca e compostagem
 * selada no inferior, canto da família no superior.
 *
 * `phase` e `timeOfDay` são o relógio visual: quem decide é o gameplay
 * (fases de Gn 7-8) e o ambiente exterior (hora). Padrão: deriva ao
 * meio-dia. Sem barra de dias restantes nem medidor — o estado se lê
 * no mundo (jarro faltando, tanque baixando, compostagem subindo).
 *
 * Orçamento: até 8 draw calls instanciados (4 no shadow pass) + 3
 * luzes pontuais de pavimento; com `atmosphereIntensity` ligado,
 * +2 no máximo (gota/vapor, fora do shadow pass). Tris em
 * interiorBudget(), travados por
 * teste. Tudo noCollision — cenário visual, não colisor nem lógica.
 * Na integração, conferir as bordas do corredor contra baias/áreas de
 * serviço e decidir se as luzes de pavimento substituem algum fill da
 * cena (dentro da arca nunca é "dia de laboratório", ANO-DENTRO §4).
 */

export interface ArcaInteriorProps {
  /** Fase da viagem (Gn 7-8). Padrão "aguas": deriva. */
  phase?: VoyagePhase
  /** Hora do dia 0-24, mesma convenção do ArcaEnvironment. Padrão 10. */
  timeOfDay?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
  /**
   * Atmosfera do interior (rodada 13): condensação/goteiras na chuva e
   * cheiro visual de feno/estoque por fase. Padrão 0 = interior das
   * rodadas 1-12 intacto; 1 = camada cheia.
   */
  atmosphereIntensity?: number
  /**
   * Gate de desenho das malhas (Agente 1): a cena alterna
   * `visible` neste grupo pela mesma regra do interior
   * (interiorDrawVisible) — fora do casco fechado as 10 malhas
   * instanciadas não desenham atrás da parede. As 3 luzes de
   * pavimento ficam FORA do gate de propósito: desligar luz muda
   * a contagem de luzes e recompila todo material standard na
   * primeira aproximação da porta. Sem a prop, desenha sempre
   * (uso no ambiente unificado intacto).
   */
  meshGroupRef?: React.RefObject<Group | null>
}

const KIND_NAMES: Record<InteriorPartKind, string> = {
  tabua: "Interior_Tabuas",
  jarro: "Interior_Jarros",
  vara: "Interior_Varas_E_Canaletas",
  cama: "Interior_Cama_Seca",
  chama: "Interior_Lamparinas",
  feixe: "Interior_Feixes_Tsohar",
  poeira: "Interior_Poeira",
  agua: "Interior_Agua",
  gota: "Interior_Condensacao_Goteiras",
  vapor: "Interior_Cheiro_Feno_Estoque",
}

const SHADOW_KINDS = new Set<InteriorPartKind>(["tabua", "jarro", "vara", "cama"])

function KindInstances({
  kind,
  parts,
  opacity,
  materialRef,
}: {
  kind: InteriorPartKind
  parts: InteriorPart[]
  opacity?: number
  materialRef?: React.RefObject<MeshStandardMaterial | null>
}) {
  const jarPoints = useJarPoints(INTERIOR_JAR_PROFILE)
  const shadow = SHADOW_KINDS.has(kind)
  return (
    <PartInstances
      name={KIND_NAMES[kind]}
      parts={parts}
      castShadow={shadow}
      receiveShadow={shadow}
      renderOrder={
        kind === "feixe"
          ? 6
          : kind === "poeira"
            ? 7
            : kind === "vapor"
              ? 8
              : kind === "gota"
                ? 4
                : kind === "agua"
                  ? 3
                  : 0
      }
    >
      {kind === "tabua" && <boxGeometry args={[1, 1, 1]} />}
      {kind === "jarro" && <latheGeometry args={[jarPoints, INTERIOR_JAR_SEGMENTS]} />}
      {kind === "vara" && <cylinderGeometry args={[0.5, 0.5, 1, 7]} />}
      {(kind === "cama" || kind === "chama" || kind === "vapor") && (
        <coneGeometry args={[0.5, 1, 8]} />
      )}
      {kind === "feixe" && <boxGeometry args={[1, 1, 1]} />}
      {(kind === "poeira" || kind === "gota") && <tetrahedronGeometry args={[0.5]} />}
      {kind === "agua" && <boxGeometry args={[1, 1, 1]} />}
      {kind === "chama" ? (
        <meshStandardMaterial
          ref={materialRef}
          roughness={1}
          emissive="#ff9a3c"
          emissiveIntensity={2.2}
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      ) : kind === "feixe" ? (
        <meshBasicMaterial
          color="#ffe9c4"
          transparent
          opacity={opacity ?? 0.1}
          blending={AdditiveBlending}
          depthWrite={false}
          side={DoubleSide}
        />
      ) : kind === "poeira" ? (
        <meshBasicMaterial
          color="#f5e6c8"
          transparent
          opacity={opacity ?? 0.55}
          depthWrite={false}
        />
      ) : kind === "agua" ? (
        // Sem depthWrite: tanque/cocho/poça são um InstancedMesh
        // translúcido (renderOrder 3); escrevendo profundidade, a
        // superfície da frente recortava gota/feixe/poeira/vapor
        // atrás dela em vez de só atenuá-los. Depth test segue
        // ligado, então parede/tanque opacos continuam ocluindo.
        <meshStandardMaterial
          roughness={0.25}
          metalness={0.05}
          transparent
          opacity={0.82}
          depthWrite={false}
        />
      ) : kind === "gota" ? (
        <meshStandardMaterial
          ref={materialRef}
          roughness={0.12}
          metalness={0.05}
          transparent
          opacity={opacity ?? 0.55}
          depthWrite={false}
        />
      ) : kind === "vapor" ? (
        <meshBasicMaterial
          transparent
          opacity={opacity ?? 0.09}
          blending={AdditiveBlending}
          depthWrite={false}
          side={DoubleSide}
        />
      ) : (
        <meshStandardMaterial roughness={1} flatShading={kind === "cama"} />
      )}
    </PartInstances>
  )
}

export function ArcaInteriorVivo({
  phase = "aguas",
  timeOfDay = 10,
  quality = "alta",
  seed,
  paused = false,
  atmosphereIntensity = 0,
  meshGroupRef,
}: ArcaInteriorProps) {
  const state = useMemo(() => interiorState(phase, timeOfDay), [phase, timeOfDay])
  const atmosphere = useMemo(
    () => interiorAtmosphereState(phase, timeOfDay, atmosphereIntensity),
    [phase, timeOfDay, atmosphereIntensity],
  )
  const parts = useMemo(
    () => buildInteriorLayout(quality, phase, timeOfDay, seed, atmosphereIntensity),
    [quality, phase, timeOfDay, seed, atmosphereIntensity],
  )
  const byKind = useMemo(() => {
    const grouped = new Map<InteriorPartKind, InteriorPart[]>()
    for (const part of parts) {
      const list = grouped.get(part.kind) ?? []
      list.push(part)
      grouped.set(part.kind, list)
    }
    return grouped
  }, [parts])

  const flameMaterial = useRef<MeshStandardMaterial>(null)
  const dripMaterial = useRef<MeshStandardMaterial>(null)
  const dustGroup = useRef<Group>(null)
  const vaporGroup = useRef<Group>(null)
  const time = useRef(0)

  // Chama tremula, poeira e cheiro derivam, goteira cintila:
  // zero alocação, sem re-render.
  useFrame((_, delta) => {
    if (paused) return
    time.current += Math.min(delta, 0.1)
    if (flameMaterial.current) {
      flameMaterial.current.emissiveIntensity =
        2.2 + Math.sin(time.current * 11.7) * 0.35 + Math.sin(time.current * 27.3) * 0.18
    }
    if (dustGroup.current) {
      dustGroup.current.position.y = Math.sin(time.current * 0.24) * 0.07
      dustGroup.current.position.x = Math.sin(time.current * 0.11) * 0.12
    }
    if (vaporGroup.current) {
      // Voluta sobe e volta em ciclo curto, sem sair da tulha/feno.
      vaporGroup.current.position.y = (Math.sin(time.current * 0.5) * 0.5 + 0.5) * 0.16
      vaporGroup.current.position.x = Math.sin(time.current * 0.31) * 0.06
    }
    if (dripMaterial.current) {
      dripMaterial.current.opacity =
        0.42 + atmosphere.condensation * 0.22 + Math.sin(time.current * 2.3) * 0.06
    }
  })

  return (
    <group name="Interior_Vivo">
      {/* Luz de pavimento: gradiente da tsohar de dia, lamparina à noite.
          Intensidade em unidades físicas (three r180): distância curta,
          decay padrão — conferir na integração contra o fill da cena. */}
      {DECK_FLOOR_Y.map((floorY, deck) => {
        const day = state.deckLight[deck]
        const night = state.lamp * (deck === 0 ? 1 : deck === 1 ? 0.8 : 0.55)
        return (
          <pointLight
            key={deck}
            name={`Interior_Luz_Pavimento_${deck + 1}`}
            position={[0, floorY + 2.7, 0]}
            intensity={day * 260 + night * 90}
            distance={46}
            decay={1.6}
            color={night > day ? "#ffb36b" : "#ffe9c4"}
          />
        )
      })}
      <group ref={meshGroupRef} name="Interior_Vivo_Malhas">
      {(Object.keys(KIND_NAMES) as InteriorPartKind[])
        .filter((kind) => kind !== "poeira" && kind !== "vapor")
        .map((kind) => (
          <KindInstances
            key={kind}
            kind={kind}
            parts={byKind.get(kind) ?? []}
            opacity={
              kind === "feixe"
                ? 0.05 + state.beam * 0.11
                : kind === "gota"
                  ? 0.42 + atmosphere.condensation * 0.22
                  : undefined
            }
            materialRef={
              kind === "chama" ? flameMaterial : kind === "gota" ? dripMaterial : undefined
            }
          />
        ))}
      <group ref={dustGroup}>
        <KindInstances
          kind="poeira"
          parts={byKind.get("poeira") ?? []}
          opacity={0.25 + state.dust * 0.4}
        />
      </group>
      <group ref={vaporGroup}>
        <KindInstances
          kind="vapor"
          parts={byKind.get("vapor") ?? []}
          opacity={
            0.04 +
            Math.max(atmosphere.stockScent, atmosphere.hayScent) * 0.07
          }
        />
      </group>
      </group>
    </group>
  )
}
