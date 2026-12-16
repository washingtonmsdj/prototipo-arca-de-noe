// HUD da viagem (Ato IV): apresentação pura por props, sem lógica de
// gameplay. Mostra fase, data interna + ronda, provisão em dias de
// estoque (sem barra de dias restantes), ração, rondas do dia e envios
// do corvo/pomba — regras de docs/ANO-DENTRO.md §1/§2/§10.2. Quem
// alimenta as props é a integração com src/game; daqui só entra o tipo
// RationLevel.
import { len, has, map, or0, DOT } from "../game/rows"
import {
  RATION_LEVELS,
  ROUND_ORDER,
  doveLabel,
  familyEnergyLabel,
  internalDateLabel,
  provisionLabel,
  rationLabel,
  rationNote,
  ravenLabel,
  roundLabel,
  roundShortLabel,
  voyagePhaseLabel,
  type DoveResult,
  type FamilyEnergy,
  type RationLevel,
  type RavenState,
  type RoundId,
} from "./voyage-hud"
import { translators, type Locale } from "./i18n"
import { animalGroupDisplayName } from "./animalNames"
import { CardNote, PassageAction, Feedback, STATUS, GROUP, cls, HUD_LABEL, PANEL_VOYAGE, List } from "./PanelShell"
import { useEffect, useState } from "react"
import {
  INSIDE_TASKS,
  canPerformRound,
  careClassLabel,
  careSignalLabel,
  familyNameLabel,
  insideObjective,
  insideTaskLabel,
  restLabel,
  togglePriority,
  type InsideRoundsSummary,
  type InsideTask,
} from "./insideRounds"

export interface VoyageHudProps {
  locale?: Locale
  /** Dias decorridos desde a selagem (estado da viagem do núcleo). */
  voyageDay: number
  /** Dias de provisão guardados (estoque, não contagem regressiva). */
  foodDays: number
  ration: RationLevel
  /** Ronda atual do dia jogável. */
  round: RoundId
  /** Rondas já cumpridas hoje. */
  roundsDone?: readonly RoundId[]
  raven: RavenState
  doveSends: readonly DoveResult[]
  /** Dias a esperar antes do próximo envio da pomba (intervalo de 7, T). */
  doveWaitingDays?: number
  /** Saída já feita (Gn 8:15-19): ano dentro acabou, só histórico/passagem. */
  exited?: boolean
  familyEnergy?: FamilyEnergy
  /** Callback opcional: sem ele, a ração é só leitura. */
  onRationChange?: (ration: RationLevel) => void
  /** Aviso honesto de integração sobre o estado da viagem. */
  note?: string | false
  /**
   * Rondas do ano dentro (contrato insideSnapshot): prioridades e
   * cuidado por classe com sinal nomeado; null/ausente fora da viagem.
   */
  inside?: InsideRoundsSummary | null
  /** Cumpre a ronda no núcleo; sem ele, prioridades são só leitura. */
  onPerformRound?: (priorities: InsideTask[]) => void
  /** Recibo localizado da última ronda cumprida (eventos do núcleo). */
  roundReceipt?: readonly string[]
  /** Recusa do núcleo já localizada; nada foi alterado. */
  roundError?: string | null
  /**
   * Próxima passagem do arco (sair/altar/oferta/aliança, da ponte);
   * null/ausente enquanto a viagem segue sem passagem cabível.
   */
  passage?: string | null
  /** Executa a passagem no núcleo; sem ele, ela não é oferecida. */
  onPassage?: () => void
  /** Recusa da passagem já localizada; nada foi alterado. */
  passageError?: string | null
  /** Recibo localizado da última passagem cumprida (sair/altar/oferta). */
  passageReceipt?: string | null
}

export function VoyageHud({
  locale,
  voyageDay,
  foodDays,
  ration,
  round,
  roundsDone = [],
  raven,
  doveSends,
  doveWaitingDays,
  exited,
  familyEnergy,
  onRationChange,
  note,
  inside,
  onPerformRound,
  roundReceipt = [],
  roundError,
  passage,
  onPassage,
  passageError,
  passageReceipt,
}: VoyageHudProps) {
  const [tt, tp, tv] = translators(locale, "inside", PANEL_VOYAGE)
  // Seleção de prioridades é da ronda atual: virou a ronda (ou o dia),
  // a escolha recomeça — nada de prioridade velha vazando para a próxima.
  const [selected, setSelected] = useState<InsideTask[]>([])
  const roundKey = inside && `${voyageDay}:${inside.round}`
  useEffect(() => {
    setSelected([])
  }, [roundKey])
  const phase = voyagePhaseLabel(voyageDay, locale)
  // Capacidade da ronda uma vez só (enxugar JS).
  const capacity = or0(inside?.capacity)
  // Id da descrição das prioridades uma vez só (enxugar JS).
  const insideNote = onPerformRound ? "inside-selected" : "inside-readonly"
  // Recusa da ronda/passagem: mesmo aviso, uma vez só (enxugar JS).
  const insideError = (error?: string | null) =>
    <Feedback className="inside-error">{error}</Feedback>
  // Título de seção do ano dentro uma vez só (enxugar JS).
  // Linha corvo/pomba uma vez só (enxugar JS): DOM idêntico.
  const birds = (text: string) => <p className="voyage-birds">{text}</p>
  // Títulos uma vez só: h4 e nome da lista de cada seção.
  const care = tp("careTitle")
  const family = tp("familyTitle")
  const careTitle = (text: string) =>
    <h4 className="inside-care-title">{text}</h4>
  return (
    // Sem grupo nem status no contêiner: ele só vive dentro do
    // diálogo da viagem, que já se anuncia com o mesmo nome
    // ("Estado da viagem") — grupo repetia o nome ao entrar, e
    // status anunciava o bloco inteiro (select/botões inclusos) a
    // cada mudança. Quem anuncia é o cabeçalho, sem controle dentro.
    <div className="voyage-hud">
      <div className="voyage-hud-head" role={STATUS}>
        {!exited && (
          <span className={HUD_LABEL}>
            {phase.label} · {phase.reference}
          </span>
        )}
        <strong>
          {internalDateLabel(voyageDay, locale)}
          {!exited && <> — {roundLabel(round, locale)}</>}
        </strong>
        {inside && (
          <span className="voyage-hud-task">
            {insideObjective(inside, locale)}
          </span>
        )}
      </div>

      {!exited && <>
      <List c="voyage-rounds" label={tv("roundsAria")}>
        {map(ROUND_ORDER, candidate => {
          // Classe CSS usa id estável, nunca o rótulo traduzido;
          // índice único p/ classe e rótulo (enxugar JS).
          const stateIndex =
            candidate === round ? 0 : has(roundsDone, candidate) ? 1 : 2
          return (
            // Sem aria-current: o estado ("atual") já vai em texto
            // na mesma linha — os dois anunciavam "atual" em dobro.
            <li
              key={candidate}
              className={`voyage-round voyage-round-${["atual", "cumprida", "por-vir"][stateIndex]}`}
            >
              {roundShortLabel(candidate, locale)}
              <span className="voyage-round-state">
                {tv((["roundCurrent", "roundDone", "roundUpcoming"] as const)[stateIndex])}
              </span>
            </li>
          )
        })}
      </List>

      <p className="voyage-provision">{provisionLabel(foodDays, locale)}</p>

      <div className="voyage-ration">
        {onRationChange ? (
          <label>
            {tv("rationLabel")}
            <select
              value={ration}
              aria-describedby="ration-note"
              onChange={event => onRationChange(event.target.value as RationLevel)}
            >
              {map(RATION_LEVELS, level => (
                <option key={level} value={level}>
                  {rationLabel(level, locale)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>{rationLabel(ration, locale)}</span>
        )}
        {/* Consequência do nível é a descrição do seletor: focar
            dizia o nível sem o efeito no estoque. E é status:
            trocar o nível só mudava a nota em silêncio — o leitor
            dizia o nível novo sem a consequência (a descrição só
            é lida ao focar). Montada preenchida não anuncia ao
            abrir; a troca anuncia, como a nota de carga da obra. */}
        <span className="voyage-ration-note" id="ration-note" role={STATUS}>
          {rationNote(ration, locale)}
        </span>
      </div>
      </>}

      {birds(ravenLabel(raven, locale))}
      {birds(doveLabel(doveSends, doveWaitingDays, locale))}
      {!exited && familyEnergy && (
        <p className="voyage-energy">
          {familyEnergyLabel(familyEnergy, locale)}
        </p>
      )}
      {/* Sem aria-label na section: era o mesmo texto do h3
          logo abaixo — região e título anunciavam igual. */}
      {inside && (
        <section className="inside-rounds">
          <h3 className="inside-rounds-title">{tp("title")}</h3>
          {/* Convite a distribuir só com ronda cumprível: na derrota/
              terra seca as tarefas são leitura (performInsideRound
              recusa) e o convite seria falso. */}
          {onPerformRound && (
            <p className="inside-choose">
              {tp("choose", { capacity })}
            </p>
          )}
          {/* Grupo nomeado como slots/categorias: tabular direto a
              uma prioridade diz o que a escolha decide. */}
          <div className="inside-tasks" role={GROUP} aria-label={tt("insideTasks.aria")}>
            {map(INSIDE_TASKS, task => {
              const active = has(selected, task)
              const full = !active && len(selected) >= capacity
              return (
                <button
                  key={task}
                  className={cls("inside-task", active)}
                  aria-pressed={active}
                  // Contagem/capacidade (ou o aviso de leitura) é a
                  // descrição: tarefa desabilitada por lotação ou
                  // leitura dizia só o rótulo, sem o porquê.
                  aria-describedby={insideNote}
                  disabled={!onPerformRound || full}
                  onClick={() =>
                    setSelected(current => togglePriority(current, task, capacity))
                  }
                >
                  {insideTaskLabel(task, locale)}
                </button>
              )
            })}
          </div>
          {onPerformRound ? (
            <div className="inside-perform-row">
              <span className="inside-selected" role={STATUS} id={insideNote}>
                {tp("selected", {
                  selected: len(selected),
                  capacity,
                })}
              </span>
              <button
                className="inside-perform"
                aria-describedby={insideNote}
                disabled={!canPerformRound(selected, capacity)}
                onClick={() => onPerformRound(selected)}
              >
                {tp("perform")}
              </button>
            </div>
          ) : (
            <p className="inside-readonly" id={insideNote}>{tp("readOnly")}</p>
          )}
          {insideError(roundError)}
          {/* Live region fora, lista dentro: role=status no <ul>
              apagava a semântica de lista (li órfão, sem contagem). */}
          <div role={STATUS}>
            <List c="inside-receipt" label={tt("listName.insideReceipt")}>
              {map(roundReceipt, (line, index) => (
                <li key={index}>{line}</li>
              ))}
            </List>
          </div>

          {careTitle(care)}
          {!inside.attention && (
            <p className="inside-care-calm">{tp("careCalm")}</p>
          )}
          <List c="inside-care" label={care}>
            {map(inside.classes, ({ id, tone, signal, observationGroup }) => (
              <li key={id} className={`inside-care-row inside-care-${tone}`}>
                <span className="inside-care-class">{careClassLabel(id, locale)}</span>
                <span className="inside-care-signal">
                  {careSignalLabel(signal, locale)}
                  {observationGroup &&
                    ` · ${tp("observation", { group: animalGroupDisplayName(observationGroup, locale) })}`}
                </span>
              </li>
            ))}
          </List>
          <p className="inside-stores">
            {tt( inside.compostKey)}
            {DOT}
            {tt( inside.carnivoreKey)}
          </p>
          {inside.nextVigilId && (
            <p className="inside-vigil">
              {tp("nextVigil", {
                name: familyNameLabel(inside.nextVigilId, locale),
              })}
            </p>
          )}
          {careTitle(family)}
          <List c="inside-family" label={family}>
            {map(inside.family, ({ id, rest }) => (
              <li key={id}>
                {familyNameLabel(id, locale)}: {restLabel(rest, locale)}
              </li>
            ))}
          </List>
        </section>
      )}
      {passage && onPassage && (
        <PassageAction id={passage} locale={locale} onPassage={onPassage} />
      )}
      {/* Recibo da passagem fora da seção das rondas: sair a
          desmonta e altar/oferta já nascem sem ela — dentro,
          a live region sumia junto e o sucesso era silencioso
          (só trocava o rótulo do botão focado p/ a passagem
          seguinte). Montado vazio, como ordens/estoque/obra. */}
      <Feedback className="passage-receipt" role={STATUS}>{passageReceipt}</Feedback>
      {insideError(passageError)}
      {note && <CardNote>{note}</CardNote>}
    </div>
  )
}
