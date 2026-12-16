import { PITCH, RESOURCES, WOOD, zeroResources, type GameCatalog, type ResourceId } from "./catalog"
import { floor, max, max0, min, fromEntries, mapOf, len, map, every, find, push, reduce, or0 } from "./rows"
import {
  availableTransportTier,
  seasonEffectsOfState,
  transportSpec,
  workEfficiencyAt,
} from "./logistics"
import {
  missingMaterials,
  IDLE,
  COLLECTING,
  DELIVERING,
  WORKING,
  OX_CART,
  PLAYING,
  SHOULDER,
  SLED_DONKEY,
  CART_READY,
  CART_STUCK,
  TRANSPORTING,
  COLLECT_WOOD,
  COLLECT_PITCH,
  TRANSPORT,
  WORK,
  MODULO_CONCLUIDO,
  type GameConfig,
  type GameState,
  type HelperState,
} from "./state"

// Ajudantes da família: agentes simples e determinísticos do núcleo.
// Não têm render nem posição: cada um executa a ordem vigente em ciclos
// (coletar -> transportar -> depositar / entregar / trabalhar) e progride
// quando o tempo de jogo avança, seja por `tick` ou pela duração de uma
// ação do jogador. A cena anima quem está em cada fase (modo construção).

export type HelperEvent =
  | { type: "ajudante_depositou"; helperId: string; resource: ResourceId; quantidade: number }
  | { type: "ajudante_entregou"; helperId: string; moduleId: string; resource: ResourceId; quantidade: number; tripId: number }
  | { type: "modulo_concluido"; moduleId: string; stage: number }
  | { type: "carro_atolado"; helperId: string; viagens: number }

export interface HelperContext {
  catalog: GameCatalog
  config: GameConfig
}

/**
 * Quanto de um recurso ainda falta garantir: receitas não entregues menos
 * estoque, cargas (jogador + ajudantes) e coletas já reservadas. É o que
 * impede os ajudantes de derrubar a floresta inteira sem necessidade.
 */
export function remainingNeed(
  state: GameState,
  catalog: GameCatalog,
  resource: ResourceId,
): number {
  return remainingNeeds(state, catalog)[resource]
}

/**
 * Os dois recursos numa passada só (rodada 9): a política de simulação
 * e os ajudantes chamam isto a cada tick; duas varreduras dos 379
 * módulos por chamada era o custo dominante da suíte pesada. Mesmo
 * resultado de remainingNeed por recurso, sem mudar balanceamento.
 */
export function remainingNeeds(
  state: GameState,
  catalog: GameCatalog,
): Record<ResourceId, number> {
  const missing = zeroResources()
  for (const def of catalog.modules) {
    if (state.modules[def.id]?.done) continue
    const m = missingMaterials(state, def)
    for (const r of RESOURCES) missing[r] += m[r]
  }
  const secured = fromEntries(
    map(RESOURCES, (r) => [r, state.stockpile[r] + state.carrying[r]]),
  ) as Record<ResourceId, number>
  for (const helper of state.helpers) {
    for (const r of RESOURCES) secured[r] += helper.carrying[r]
    if (helper.phase === COLLECTING && helper.pendingResource) {
      secured[helper.pendingResource] += helper.pendingAmount
    }
  }
  return {
    madeira: missing.madeira - secured.madeira,
    betume: missing.betume - secured.betume,
  }
}

function depsDone(state: GameState, requires: string[]): boolean {
  return every(requires, (req) => state.modules[req]?.done)
}

function resetTask(helper: HelperState): void {
  helper.phase = IDLE
  helper.targetModuleId = null
  helper.pendingResource = null
  helper.pendingAmount = 0
  helper.taskSecondsRemaining = 0
  helper.transportTier = null
  helper.pendingDeliveries = []
  helper.pendingTripId = null
}

/** Tenta iniciar a próxima tarefa da ordem vigente. False = sem o que fazer. */
function startTask(
  state: GameState,
  helper: HelperState,
  ctx: HelperContext,
): boolean {
  const { catalog, config } = ctx
  const season = seasonEffectsOfState(state, config)
  switch (helper.order) {
    case IDLE:
      return false
    case COLLECT_WOOD: {
      if (state.treesStanding <= 0) return false
      if (remainingNeed(state, catalog, WOOD) <= 0) return false
      state.treesStanding -= 1 // reserva a árvore: ninguém derruba a mesma
      helper.phase = COLLECTING
      helper.pendingResource = WOOD
      // Madeira úmida pesa mais nas chuvas: carrega menos por viagem.
      helper.pendingAmount = min(
        config.woodPerTree,
        max(1, floor(config.helperCarryCapacity * season.woodCarryCapacity)),
      )
      helper.taskSecondsRemaining =
        (config.harvestSeconds * season.harvestDuration) / helper.efficiency
      return true
    }
    case COLLECT_PITCH: {
      const need = remainingNeed(state, catalog, PITCH)
      if (need <= 0) return false
      // Betume vem do afloramento por trilha: trenó/jumento e depois o
      // carro levam lote maior; o carro não entra na mata da madeira.
      const tier = availableTransportTier(state, config, helper.id)
      const batch =
        tier === OX_CART
          ? config.helperPitchBatch * 4
          : tier === SLED_DONKEY
            ? config.helperPitchBatch * 2
            : config.helperPitchBatch
      const amount = min(
        batch,
        transportSpec(tier, config).capacity,
        need,
      )
      helper.phase = COLLECTING
      helper.pendingResource = PITCH
      helper.pendingAmount = amount
      helper.transportTier = tier === SHOULDER ? null : tier
      helper.taskSecondsRemaining =
        (amount * config.pitchSecondsPerUnit * season.pitchDuration) /
        helper.efficiency
      return true
    }
    case TRANSPORT: {
      const tier = availableTransportTier(state, config, helper.id)
      const spec = transportSpec(tier, config)
      // Rota do equipamento: enche a capacidade com vários módulos na
      // trilha (receita de um módulo só é pequena demais para o carro
      // aparecer). Ombro segue um módulo por viagem.
      const deliveries: HelperState["pendingDeliveries"] = []
      // Planejado por módulo+recurso em mapa (rodada 9): filtrar a rota
      // a cada módulo era O(módulos × rota) por viagem do carro.
      const plannedByKey = mapOf<string, number>()
      let capacityLeft = spec.capacity
      for (const def of catalog.modules) {
        if (capacityLeft <= 0) break
        if (state.modules[def.id]?.done || !depsDone(state, def.requires)) continue
        const missing = missingMaterials(state, def)
        for (const resource of RESOURCES) {
          if (capacityLeft <= 0) break
          const planned = or0(plannedByKey.get(`${def.id}:${resource}`))
          const stillMissing = missing[resource] - planned
          if (stillMissing <= 0 || state.stockpile[resource] <= 0) continue
          const resourceCapacity =
            resource === WOOD
              ? max(
                  1,
                  floor(spec.capacity * season.woodCarryCapacity),
                )
              : spec.capacity
          const amount = min(
            stillMissing,
            state.stockpile[resource],
            capacityLeft,
            resourceCapacity,
          )
          if (amount <= 0) continue
          state.stockpile[resource] -= amount // reserva: sai do estoque já
          helper.carrying[resource] += amount
          push(deliveries, { moduleId: def.id, resource, amount })
          plannedByKey.set(`${def.id}:${resource}`, planned + amount)
          capacityLeft -= amount
          if (tier === SHOULDER) break
        }
        if (tier === SHOULDER && len(deliveries)) break
      }
      if (!len(deliveries)) return false
      helper.phase = DELIVERING
      helper.targetModuleId = deliveries[0].moduleId
      helper.pendingResource = deliveries[0].resource
      helper.pendingAmount = reduce(deliveries, (sum, d) => sum + d.amount, 0)
      helper.pendingDeliveries = tier === SHOULDER ? [] : deliveries
      helper.pendingTripId = state.logistics.nextTripId++
      helper.transportTier = tier === SHOULDER ? null : tier
      helper.taskSecondsRemaining =
        (spec.transportSeconds * season.transportDuration) / helper.efficiency
      return true
    }
    case WORK: {
      for (const def of catalog.modules) {
        const progress = state.modules[def.id]
        if (!progress || progress.done || !depsDone(state, def.requires)) continue
        const missing = missingMaterials(state, def)
        if (missing.madeira > 0 || missing.betume > 0) continue
        helper.phase = WORKING
        helper.targetModuleId = def.id
        helper.taskSecondsRemaining = 0 // contínuo: avança por incremento
        return true
      }
      return false
    }
  }
}

/**
 * Fim de uma viagem de carro: conta a viagem e acumula lama na trilha
 * molhada. Atolamento é determinístico (sem sorteio): ao atingir o
 * limiar, o carro fica atolado depois de entregar — material nunca se
 * perde — e só volta com `unstickOxCart`. Trilha seca limpa a lama.
 */
function finishCartTrip(
  state: GameState,
  helper: HelperState,
  ctx: HelperContext,
  events: { push: (...items: HelperEvent[]) => unknown },
): void {
  if (helper.transportTier !== OX_CART) return
  const logistics = state.logistics
  logistics.cartTrips += 1
  const mud = seasonEffectsOfState(state, ctx.config).cartMudPerTrip
  if (mud <= 0) {
    logistics.mudLoad = max0( logistics.mudLoad - 1)
    return
  }
  logistics.mudLoad += mud
  if (
    logistics.mudLoad >= ctx.config.oxCartMudThreshold &&
    logistics.oxCartStatus === CART_READY
  ) {
    logistics.oxCartStatus = CART_STUCK
    logistics.cartStuckCount += 1
    push(events, {
      type: "carro_atolado",
      helperId: helper.id,
      viagens: logistics.cartTrips,
    })
  }
}

function finishTask(
  state: GameState,
  helper: HelperState,
  ctx: HelperContext,
  events: { push: (...items: HelperEvent[]) => unknown },
): void {
  if (helper.phase === COLLECTING && helper.pendingResource) {
    helper.carrying[helper.pendingResource] += helper.pendingAmount
    helper.phase = TRANSPORTING
    const tier = helper.transportTier ?? SHOULDER
    helper.taskSecondsRemaining =
      (transportSpec(tier, ctx.config).transportSeconds *
        seasonEffectsOfState(state, ctx.config).transportDuration) /
      helper.efficiency
    return
  }
  if (helper.phase === TRANSPORTING) {
    for (const resource of RESOURCES) {
      const quantidade = helper.carrying[resource]
      if (quantidade > 0) {
        state.stockpile[resource] += quantidade
        helper.carrying[resource] = 0
        push(events, { type: "ajudante_depositou", helperId: helper.id, resource, quantidade })
      }
    }
    finishCartTrip(state, helper, ctx, events)
    resetTask(helper)
    return
  }
  if (helper.phase === DELIVERING && helper.targetModuleId && helper.pendingResource) {
    const deliveries =
      len(helper.pendingDeliveries)
        ? helper.pendingDeliveries
        : [
            {
              moduleId: helper.targetModuleId,
              resource: helper.pendingResource,
              amount: helper.pendingAmount,
            },
          ]
    for (const delivery of deliveries) {
      const def = find(ctx.catalog.modules, (m) => m.id === delivery.moduleId)
      const progress = state.modules[delivery.moduleId]
      if (def && progress && !progress.done) {
        const accepted = min(
          delivery.amount,
          missingMaterials(state, def)[delivery.resource],
        )
        progress.delivered[delivery.resource] =
          or0(progress.delivered[delivery.resource]) + accepted
        const excess = delivery.amount - accepted
        if (excess > 0) state.stockpile[delivery.resource] += excess
        helper.carrying[delivery.resource] -= delivery.amount
        if (accepted > 0) {
          push(events, {
            type: "ajudante_entregou",
            helperId: helper.id,
            moduleId: def.id,
            resource: delivery.resource,
            quantidade: accepted,
            tripId: or0(helper.pendingTripId),
          })
        }
      } else {
        // Módulo concluiu no caminho: material volta ao estoque, sem perda.
        state.stockpile[delivery.resource] += delivery.amount
        helper.carrying[delivery.resource] -= delivery.amount
      }
    }
    finishCartTrip(state, helper, ctx, events)
    resetTask(helper)
  }
}
/**
 * Avança todos os ajudantes por `seconds` de tempo de jogo. O avanço é em
 * fatias curtas em rodízio pelo elenco: sem isso, quem está ocioso no
 * início de um tick longo não reagiria a uma entrega feita no mesmo tick,
 * e a ordem do elenco viraria vantagem injusta. Determinístico.
 */
export function processHelpers(
  state: GameState,
  seconds: number,
  ctx: HelperContext,
  // Canal de eventos do chamador (GameEvent[] em actions.ts): só empurramos.
  events: { push: (...items: HelperEvent[]) => unknown },
): void {
  if (seconds <= 0 || state.status !== PLAYING) return
  const SLICE = 30
  let elapsed = 0
  while (elapsed < seconds) {
    const slice = min(SLICE, seconds - elapsed)
    for (const helper of state.helpers) {
      advanceHelper(state, helper, slice, ctx, events)
    }
    elapsed += slice
  }
}

function advanceHelper(
  state: GameState,
  helper: HelperState,
  seconds: number,
  ctx: HelperContext,
  events: { push: (...items: HelperEvent[]) => unknown },
): void {
  let remaining = seconds
  let guard = 0
  while (remaining > 0 && guard++ < 10_000) {
    if (helper.phase === IDLE && !startTask(state, helper, ctx)) break

    if (helper.phase === WORKING) {
      const def = find(ctx.catalog.modules, (m) => m.id === helper.targetModuleId)
      const progress = def ? state.modules[def.id] : undefined
      if (!def || !progress || progress.done) {
        resetTask(helper)
        continue
      }
      const workLeft = def.workSeconds - progress.workedSeconds
      // Inverno rende sob cobertura; verão rende aplicando betume.
      const rate = helper.efficiency * workEfficiencyAt(state, ctx.config, def)
      const applied = min(workLeft, remaining * rate)
      progress.workedSeconds += applied
      remaining -= applied / rate
      if (progress.workedSeconds >= def.workSeconds) {
        progress.done = true
        progress.delivered = {}
        push(events, { type: MODULO_CONCLUIDO, moduleId: def.id, stage: def.stage })
        resetTask(helper)
      }
      continue
    }

    const step = min(remaining, helper.taskSecondsRemaining)
    helper.taskSecondsRemaining -= step
    remaining -= step
    if (helper.taskSecondsRemaining <= 0) finishTask(state, helper, ctx, events)
  }
}
