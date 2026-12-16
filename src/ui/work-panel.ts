// Painel da obra por etapa/módulo (rodada 14, frente 6): leitura pura do
// contrato de cena do núcleo (constructionSnapshot, frente 4) — progresso
// por etapa 1..6, material faltante da frente de trabalho atual e
// ajudantes em cada módulo em foco. Nenhum total digitado: tudo deriva
// dos 379 módulos do snapshot. Sem porcentagem de fé, sem dias restantes
// e sem prazo: a obra é contada em módulos e material, como o contrato
// a expõe. Na viagem/fim o resumo é null — quem mostra o estado é o HUD
// da viagem, sem valores de exemplo aqui.
import { filter, isSet, len, has, map, mapOf, setOf, push, slice, sort } from "../game/rows"
import {
  constructionSnapshot,
  preVoyage,
  SOLID,
  GHOST,
  RECEIVING,
  READY_TO_WORK,
  RAISING,
  type GameState,
  type ModuleVisualState,
} from "../game"
import { bucket } from "./record"

export interface WorkStageSummary {
  stage: number
  total: number
  done: number
  /** Módulos disponíveis agora (não bloqueados, não concluídos). */
  available: number
  /** Material que falta entregar aos módulos disponíveis desta etapa. */
  missingWood: number
  missingPitch: number
  /** Ajudantes trabalhando/entregando nesta etapa agora. */
  helperIds: string[]
}

export interface WorkFocusModule {
  moduleId: string
  kind: string
  stage: number
  visual: ModuleVisualState
  missingWood: number
  missingPitch: number
  /** 0..1 do trabalho aplicado (fração do módulo, não da fé). */
  workFraction: number
  helperIds: string[]
}

export interface WorkSummary {
  modulesDone: number
  modulesTotal: number
  /** Material faltante somado só da frente disponível (não bloqueada). */
  missingWood: number
  missingPitch: number
  /** Ajudantes em módulo agora (trabalhando ou entregando). */
  helpersOnWork: number
  stages: WorkStageSummary[]
  /** Módulos em foco: erguendo > pronto > recebendo > fantasma. */
  focus: WorkFocusModule[]
  /**
   * Primeiro módulo que recebe material agora (falta algo e o estoque
   * tem desse algo), na mesma ordem do foco mas sem o corte de 10:
   * foco cheio de prontos não pode travar a entrega do Noé havendo
   * módulo recebendo fora da lista do painel.
   */
  deliver: WorkFocusModule | null
  /** Primeiro aguardando material (motivo da recusa sem estoque). */
  awaiting: WorkFocusModule | null
}

const FOCUS_PRIORITY: Partial<Record<ModuleVisualState, number>> = {
  [RAISING]: 0,
  [READY_TO_WORK]: 1,
  [RECEIVING]: 2,
  [GHOST]: 3,
}

export const WORK_FOCUS_LIMIT = 10

/**
 * Resumo da obra antes da selagem; null na viagem/epílogo/fim, quando a
 * construção já não é a ação do núcleo.
 */
export function summarizeWork(state: GameState): WorkSummary | null {
  if (!preVoyage(state)) return null
  const snap = constructionSnapshot(state)
  const byStage = mapOf<number, WorkStageSummary>()
  const helpers = setOf<string>()
  let missingWood = 0
  let missingPitch = 0
  for (const m of snap.modules) {
    const stage = bucket(byStage, m.stage, () => ({
      stage: m.stage,
      total: 0,
      done: 0,
      available: 0,
      missingWood: 0,
      missingPitch: 0,
      helperIds: [],
    }))
    stage.total += 1
    if (m.visual === SOLID) stage.done += 1
    if (isSet(FOCUS_PRIORITY[m.visual])) {
      const { madeira, betume } = m.missing
      stage.available += 1
      stage.missingWood += madeira
      stage.missingPitch += betume
      missingWood += madeira
      missingPitch += betume
    }
    for (const id of m.helperIds) {
      helpers.add(id)
      if (!has(stage.helperIds, id)) push(stage.helperIds, id)
    }
  }
  const ranked = sort(
    filter(snap.modules, m => isSet(FOCUS_PRIORITY[m.visual])),
    (a, b) =>
      FOCUS_PRIORITY[a.visual]! - FOCUS_PRIORITY[b.visual]! ||
      a.stage - b.stage ||
      a.moduleId.localeCompare(b.moduleId),
  )
  const toFocus = (m: (typeof ranked)[number]): WorkFocusModule => ({
    moduleId: m.moduleId,
    kind: m.kind,
    stage: m.stage,
    visual: m.visual,
    missingWood: m.missing.madeira,
    missingPitch: m.missing.betume,
    workFraction: m.workFraction,
    helperIds: [...m.helperIds],
  })
  const { stockpile } = state
  let awaiting: WorkFocusModule | null = null
  let deliverable: WorkFocusModule | null = null
  for (const m of ranked) {
    const { madeira, betume } = m.missing
    if (!madeira && !betume) continue
    awaiting ??= toFocus(m)
    if (
      (madeira && stockpile.madeira) ||
      (betume && stockpile.betume)
    ) {
      deliverable = toFocus(m)
      break
    }
  }
  return {
    modulesDone: snap.counts.solido,
    modulesTotal: len(snap.modules),
    missingWood,
    missingPitch,
    helpersOnWork: helpers.size,
    stages: sort([...byStage.values()], (a, b) => a.stage - b.stage),
    focus: map(slice(ranked, 0, WORK_FOCUS_LIMIT), toFocus),
    deliver: deliverable,
    awaiting,
  }
}
