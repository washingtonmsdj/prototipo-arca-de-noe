import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import {
  createMover, stepMovers,
  type MoverConfig, type MoverState,
} from "./player-movement"

/**
 * Ponte React do deslocamento por waypoints (rodada 6, frente 2).
 *
 * Desde a rodada 7, vizinhos e ajudantes recebem o mover direto por
 * prop e eles mesmos o avançam no useFrame (com pausa respeitada e
 * passada sincronizada à distância). Este hook fica para movers SEM
 * avatar — carroça, ponto de câmera, animal solto futuro — ou para a
 * cena que prefere dirigir todos os estados num lugar só e passar só
 * leitura aos componentes... nesse caso não passe o mesmo mover aos
 * dois (componente + hook = passo dobrado).
 *
 * Exemplo (integração futura, fora desta lane):
 *   const movers = useMemo(() => crowd.map((n) => createMover(
 *     errandConfig({ kind: "buscar-agua", from: n.position, to: rio }),
 *   )), [])
 *   <Neighbors neighbors={crowd.map((n, i) => ({ ...n, mover: movers[i] }))}
 *     paused={paused} />
 */
export function useWaypointMovers(
  configs: readonly MoverConfig[],
  paused = false,
): React.RefObject<MoverState[]> {
  const movers = useMemo(() => configs.map(createMover), [configs])
  const ref = useRef(movers)
  ref.current = movers
  useFrame((_, delta) => {
    stepMovers(ref.current, Math.min(delta, .05), paused)
  })
  return ref
}

/** Versão para um único figurante sem avatar próprio. */
export function useWaypointMover(
  config: MoverConfig,
  paused = false,
): React.RefObject<MoverState> {
  const configs = useMemo(() => [config], [config])
  const movers = useWaypointMovers(configs, paused)
  const ref = useRef(movers.current[0])
  ref.current = movers.current[0]
  return ref
}
