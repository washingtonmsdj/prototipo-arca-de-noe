import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Color, MeshStandardMaterial } from "three"
import {
  seasonVisualState,
  type EnvironmentQuality,
  type ValleySeason,
} from "./environment-config"
import {
  buildCanteiroLayout,
  JAR_PROFILE,
  JAR_SEGMENTS,
  type CanteiroPart,
  type CanteiroPartKind,
} from "./environment-canteiro-config"
import { PartInstances, useJarPoints } from "./environment-shared"

import { environmentFrameDelta } from "./environment-math"

/**
 * Canteiro vivo (rodada 5) — componente pronto para plugar, ainda NÃO
 * integrado na ArcaScene (arquivo de outra frente).
 *
 * Andaimes de varas amarradas junto ao casco, pilhas de madeira secando
 * com espaçador, potes de betume com caldeirão aquecido, estoque de
 * alimento em jarros selados sob tulha, forja de bronze com fole de
 * couro e bigorna-bloco, poço com corda e balde, caminhos batidos e a
 * aldeia ao fundo (tendas de pelo de cabra, casas de barro de pátio,
 * curral, eira, varal). Repertório de docs/OFICIOS.md e docs/MUNDO.md:
 * cada objeto é inferência declarada (I) sobre os ofícios/materiais que
 * o texto nomeia (T); nada da lista de proibições de OFICIOS §13.
 *
 * `workProgress` 0–1 é o relógio visual da obra: andaime cresce e é
 * desmontado por trechos, madeira diminui, alimento armazenado cresce,
 * betume tem pico na calafetagem. Quem decide o progresso é o gameplay.
 *
 * Rodada 8 — estação do vale (`season`/`seasonIntensity`, padrão
 * "neutra"): lama/umidade escurece caminhos e barro no inverno
 * chuvoso, poeira clara cobre caminhos e madeira no verão seco, por
 * tingimento de material (multiplica a cor da instância). Zero draw
 * calls novos; quem decide a estação é o gameplay.
 *
 * Orçamento: 7 draw calls (um InstancedMesh por tipo de peça), 4 deles
 * no shadow pass; tris medidos em canteiroBudget() e travados por teste.
 * Tudo noCollision — cenário visual, não colisor nem lógica.
 */

export interface ArcaCanteiroProps {
  /** Progresso da obra 0–1. Padrão 0,55: casco subindo, andaime cheio. */
  workProgress?: number
  quality?: EnvironmentQuality
  seed?: number
  paused?: boolean
  /** Estação do vale. Padrão "neutra" = cores da rodada 5 intactas. */
  season?: ValleySeason
  /** Intensidade da estação 0–1. Padrão 1; 0 = neutra. */
  seasonIntensity?: number
}

const KIND_NAMES: Record<CanteiroPartKind, string> = {
  vara: "Canteiro_Varas",
  tabua: "Canteiro_Tabuas_E_Barro",
  jarro: "Canteiro_Jarros_E_Potes",
  cone: "Canteiro_Tendas_E_Montes",
  caminho: "Canteiro_Caminhos",
  fogo: "Canteiro_Fogo",
  fumaca: "Canteiro_Fumaca",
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
        <meshStandardMaterial
          ref={materialRef}
          roughness={1}
          flatShading={kind === "cone"}
        />
      )}
    </PartInstances>
  )
}

export function ArcaCanteiroVivo({
  workProgress = 0.55,
  quality = "alta",
  seed,
  paused = false,
  season = "neutra",
  seasonIntensity = 1,
}: ArcaCanteiroProps) {
  const parts = useMemo(
    () => buildCanteiroLayout(quality, workProgress, seed),
    [quality, workProgress, seed],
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
  const varaMaterial = useRef<MeshStandardMaterial>(null)
  const tabuaMaterial = useRef<MeshStandardMaterial>(null)
  const jarroMaterial = useRef<MeshStandardMaterial>(null)
  const coneMaterial = useRef<MeshStandardMaterial>(null)
  const caminhoMaterial = useRef<MeshStandardMaterial>(null)

  // Tingimento sazonal por tipo de peça: caminho e barro sentem mais a
  // lama/poeira; madeira e jarro, menos. Neutra = branco exato.
  useLayoutEffect(() => {
    const state = seasonVisualState(season, seasonIntensity)
    const tint = (strength: number) =>
      new Color("#ffffff")
        .lerp(new Color("#7a6a58"), state.canteiroWetness * strength)
        .lerp(new Color("#e6d7ae"), state.canteiroDust * strength * 0.7)
    const targets: Array<[React.RefObject<MeshStandardMaterial | null>, number]> = [
      [caminhoMaterial, 0.85],
      [tabuaMaterial, 0.55],
      [coneMaterial, 0.4],
      [varaMaterial, 0.3],
      [jarroMaterial, 0.25],
    ]
    for (const [ref, strength] of targets) {
      if (ref.current) ref.current.color.copy(tint(strength))
    }
  }, [season, seasonIntensity, byKind])
  const time = useRef(0)

  // Só o fogo pulsa e a fumaça respira: zero alocação, sem re-render.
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
    <group name="Canteiro_Vivo">
      {(Object.keys(KIND_NAMES) as CanteiroPartKind[]).map((kind) => (
        <KindInstances
          key={kind}
          kind={kind}
          parts={byKind.get(kind) ?? []}
          materialRef={
            kind === "fogo"
              ? fireMaterial
              : kind === "fumaca"
                ? smokeMaterial
                : kind === "caminho"
                  ? caminhoMaterial
                  : kind === "tabua"
                    ? tabuaMaterial
                    : kind === "cone"
                      ? coneMaterial
                      : kind === "vara"
                        ? varaMaterial
                        : jarroMaterial
          }
        />
      ))}
    </group>
  )
}
