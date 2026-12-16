// Painel de ordens dos 7 ajudantes + objetivo atual: apresentação pura.
// Recebe props e devolve a ordem escolhida por callback; quem executa é o
// núcleo de gameplay (src/game) no tick da cena (modo construção). Daqui só
// entram TIPOS de src/game — nenhuma lógica importada.
// Nomes: filhos em T; noras/esposa com nome de Jubileus etiquetado R
// (docs/NARRATIVA.md §2, nomes de tradição etiquetados R). Função de cada um
// é E (criação do jogo), dita como tal.
import type { ReactNode } from "react"
import type { HelperOrder, HelperPhase, HelperState, TradeOffer } from "../game"
import type { GameplayUiSnapshot, TransportActionId } from "./gameplayBridge"
import { labelFn, t, translator, translators, type Locale, type ShellStringKey, suffixKeys } from "./i18n"
import { MenuItem, PanelShell, PANEL_ORDERS, CardNote, MenuNote, SettingsSubtitle, STATUS, cls, HUD_LABEL, sealCls, List, Feedback } from "./PanelShell"
import { keys, rowMap, isSet, len, map, join, push, filter } from "../game/rows"

const ROW = "orders-row"
const WHO = "orders-who"
const ORDER_KEYS = suffixKeys<HelperOrder>("orders.order.", "ocioso:idle,coletar_madeira:wood,coletar_betume:bitumen,transportar:transport,trabalhar:work")

const PHASE_KEYS = suffixKeys<HelperPhase>("orders.phase.", "ocioso:idle,coletando:collecting,transportando:transporting,entregando:delivering,trabalhando:working")

export const helperOrderLabel = labelFn<HelperOrder>(ORDER_KEYS)
export const helperPhaseLabel = labelFn<HelperPhase>(PHASE_KEYS)

/** Ordens na ordem do painel; rótulo vem de helperOrderLabel(locale). */
export const HELPER_ORDERS = keys(ORDER_KEYS) as HelperOrder[]

/**
 * Nome de exibição + camada do nome + função de jogo (E). Filhos têm nome
 * por idioma (Sem/Shem, Cam/Ham, Jafé/Japheth — GLOSSARIO §6); nomes R de
 * Jubileus não mudam de grafia entre idiomas e andam etiquetados.
 */
interface HelperDisplay {
  name: string
  nameKey?: ShellStringKey
  nameLayer: "T" | "R"
  roleKey: ShellStringKey
}

// Linhas "id|nome|camada|função[|nomeEN]" (enxugar JS, margem fina):
// função vira orders.role.<função>; nomeEN, name.<nomeEN> (só filhos).
export const HELPER_DISPLAY: Record<string, HelperDisplay> = rowMap(
  "esposa|Emzara|R|wife~sem|Sem|T|shem|shem~cam|Cam|T|ham|ham~jafe|Jafé|T|japheth|japheth~mulher-sem|Sedeqetelebab|R|shemWife~mulher-cam|Naeltamauk|R|hamWife~mulher-jafe|Adataneses|R|japhethWife",
  ([, name, nameLayer, role, nameEn]) => ({
    name,
    nameLayer: nameLayer as HelperDisplay["nameLayer"],
    roleKey: `orders.role.${role}` as ShellStringKey,
    ...(nameEn && { nameKey: `name.${nameEn}` as ShellStringKey }),
  }),
)

export function helperDisplayName(
  helper: Pick<HelperState, "id" | "name">,
  locale?: Locale,
): string {
  const display = HELPER_DISPLAY[helper.id]
  if (!display) return helper.name
  return t(locale, display.nameKey!) ?? display.name
}

function carryingLabel(helper: HelperState, locale?: Locale): string {
  const tp = translator(locale, PANEL_ORDERS)
  const parts: string[] = []
  const { madeira, betume } = helper.carrying
  if (madeira)
    push(parts, tp("carryingWood", { count: madeira }))
  if (betume)
    push(parts, tp("carryingBitumen", { count: betume }))
  return tp(len(parts) ? "carrying" : "noLoad", {
    parts: join(parts, " + "),
  })
}

export function ObjectiveBanner({
  objective,
  detail,
  locale,
  plain,
}: {
  objective: string
  detail?: string | false
  locale?: Locale
  /** HUD usa só a classe base; painel de ordens soma orders-objective. */
  plain?: boolean
}) {
  return (
    <div className={cls("game-hud-objective", !plain, "orders-objective")}>
      <span className={HUD_LABEL}>{t(locale, "hud.objective")}</span>
      {/* Status só no objetivo: o detalhe muda com o relógio e,
          dentro da live region, o bloco inteiro era relido. */}
      <span role={STATUS}>{objective}</span>
      {detail && <span className="orders-objective-detail">{detail}</span>}
    </div>
  )
}

/** Linha de sociedade/transporte (Agente 3, enxugar JS): casca única,
 * DOM idêntico ao das três seções que a usam. */
function OrdersRow({
  title,
  heading,
  children,
  actions,
}: {
  title: string
  /** Título da seção (ajuda): h3 como escambo/transporte, sem
      duplicar o texto acima da linha. */
  heading?: boolean
  children?: ReactNode
  actions: ReactNode
}) {
  return (
    <div className={ROW}>
      <div className={WHO}>
        {heading
          ? <SettingsSubtitle>{title}</SettingsSubtitle>
          : <strong>{title}</strong>}
        {children}
      </div>
      {actions}
    </div>
  )
}

export function OrdersPanel({
  locale,
  helpers,
  objective,
  objectiveDetail,
  onOrderChange,
  onClose,
  note,
  receipt,
  error,
  helpOffer,
  onHelpOffer,
  trades,
  onTrade,
  transport,
  onTransport,
}: {
  locale?: Locale
  helpers: readonly HelperState[]
  objective: string
  objectiveDetail?: string | false
  onOrderChange: (helperId: string, order: HelperOrder) => void
  onClose: () => void
  /** Aviso honesto de integração (ex.: fora do modo construção). */
  note?: string
  /** Recibo localizado do sucesso da ajuda/transporte. */
  receipt?: string | null
  /** Recusa do núcleo já localizada; nada foi alterado. */
  error?: string | null
  /** Oferta de ajuda pendente do núcleo; ausente sem oferta vigente. */
  helpOffer?: { cost: number; wood: number; bitumen: number; canAccept: boolean } | null
  onHelpOffer?: (accept: boolean) => void
  /** Escambo vigente (snapshot da ponte); ausente/vazio sem troca. */
  trades?: Array<TradeOffer & { remaining: number; minutes: number; can: boolean }>
  onTrade?: (offerId: string) => void
  /** Transporte vigente + próximo salto (snapshot da ponte). */
  transport?: GameplayUiSnapshot["transport"]
  onTransport?: (id: TransportActionId) => void
}) {
  const [tt, tp, th, tr, tn] =
    translators(locale, PANEL_ORDERS, "helpOffer", "trade", "transport")
  const amount = (part: TradeOffer["give"]) =>
    `${part.amount} ${tr(`resource.${part.resource}`)}`
  // Parte do custo do transporte uma vez só (enxugar JS).
  const costPart = (value: number, key: "madeira" | "betume" | "alimento") =>
    value > 0 && `${value} ${tr(`resource.${key}`)}`
  // Título de seção uma vez só (enxugar JS): escambo/transporte/ajudantes.
  const sectionTitle = (text: string) =>
    <SettingsSubtitle>{text}</SettingsSubtitle>
  // Ajudantes uma vez só: h3 da seção e nome da lista — com o
  // título do painel, a lista repetia o diálogo/h2 e não dizia
  // em qual seção está na navegação por listas.
  const helpersTitle = tt("sectionTitle.helpers")
  // Atolamento uma vez só: nota e descrição das opções.
  const stuck = isSet(transport?.stuckMinutes)
  return (
    <PanelShell prefix={PANEL_ORDERS} locale={locale} onClose={onClose}>
        <ObjectiveBanner objective={objective} detail={objectiveDetail} locale={locale} />
        <CardNote>
          {tp("intro")}
        </CardNote>
        {helpOffer && onHelpOffer && (
          <OrdersRow
            heading
            title={th("title")}
            actions={
              <div>
                {map([true, false], accept => (
                  // Custo é a descrição do Aceitar: desabilitado
                  // sem provisão, focar dizia só "Aceitar a ajuda".
                  <MenuItem key={`${accept}`} disabled={accept && !helpOffer.canAccept}
                    aria-describedby={accept ? "help-offer" : undefined}
                    onClick={() => onHelpOffer(accept)}>
                    {th(accept ? "accept" : "refuse")}
                  </MenuItem>
                ))}
              </div>
            }
          >
            <MenuNote id="help-offer">{th("body", { cost: helpOffer.cost, wood: helpOffer.wood, bitumen: helpOffer.bitumen })}</MenuNote>
          </OrdersRow>
        )}
        {/* Seções com h3 e lista nomeada (como configurações/
            conquistas): título em parágrafo e lista sem nome
            sumiam da navegação por títulos/listas do leitor. */}
        {trades && !!len(trades) && onTrade && (
          <>
            {sectionTitle(tr("title"))}
            {map(trades, offer => {
              // Vizinho uma vez só: título e nome do botão —
              // "Trocar" repetido por vizinho não dizia com quem
              // na navegação por botões. O corpo (entrega/restam/
              // minutos) é a descrição, como ajuda/transporte:
              // no nome, era relido inteiro a cada foco e o
              // rótulo visível não casava com comando de voz.
              const neighbor =
                tr(`neighbor.${offer.neighborId as "ferreiro"}`)
              const action = tr("action")
              const noteId = "trade-" + offer.id
              return (
                <OrdersRow
                  key={offer.id}
                  title={neighbor}
                  actions={
                    <MenuItem
                      disabled={!offer.can}
                      ariaLabel={`${action} — ${neighbor}`}
                      aria-describedby={noteId}
                      onClick={() => onTrade(offer.id)}
                    >
                      {action}
                    </MenuItem>
                  }
                >
                  {/* Status: trocar só mudava o "restam N" em
                      silêncio (descrição só é lida ao focar; no
                      fim o botão desabilita e o foco cai). */}
                  <MenuNote id={noteId} role={STATUS}>{tr("body", {
                    give: amount(offer.give),
                    receive: amount(offer.receive),
                    remaining: offer.remaining,
                    minutes: offer.minutes,
                  })}</MenuNote>
                </OrdersRow>
              )
            })}
          </>
        )}
        {transport && onTransport && (
          <>
            {sectionTitle(tn("title"))}
            <OrdersRow
              title={tn("current", {
                tier: tn(`tier.${transport.tier}`),
                capacity: transport.capacity,
                progress: transport.progress,
              })}
              actions={
                <div>
                  {map(transport.options, option => (
                    // Custo/minutos/liberação da opção são a
                    // descrição do botão: as notas moravam soltas
                    // na outra coluna, sem dizer de qual ação são
                    // — e o desabilitado, sem o que falta liberar.
                    <MenuItem key={option.id} disabled={!option.can}
                      aria-describedby={`transport-${option.id}${stuck ? " transport-stuck" : ""}`}
                      onClick={() => onTransport(option.id)}>
                      {tn(`action.${option.id}`)}
                    </MenuItem>
                  ))}
                </div>
              }
            >
                {/* Nota do atolamento é descrição do desatolar:
                    "não perde material" morava só no texto solto. */}
                {stuck && (
                  <MenuNote id="transport-stuck">
                    {tn("stuck",
                      { minutes: transport.stuckMinutes! })}
                  </MenuNote>
                )}
                {map(transport.options, option => (
                  <MenuNote key={option.id} id={`transport-${option.id}`}>
                    {tn("body", {
                      cost: join(filter([
                        costPart(option.wood, "madeira"),
                        costPart(option.bitumen, "betume"),
                        costPart(option.foodDays, "alimento"),
                      ], Boolean), " + ") || "—",
                      minutes: option.minutes,
                      unlock: option.unlock,
                      capacity: option.capacity,
                    })}
                  </MenuNote>
                ))}
            </OrdersRow>
          </>
        )}
        {sectionTitle(helpersTitle)}
        <List c="orders-list" label={helpersTitle}>
          {map(helpers, helper => {
            const display = HELPER_DISPLAY[helper.id]
            // Nome do ajudante uma vez só (enxugar JS): título e rótulo.
            const name = helperDisplayName(helper, locale)
            // Explicação do selo uma vez só: title (hover) e
            // aria-label (leitor de tela) dizem o mesmo.
            const sealLabel = display &&
              tp(display.nameLayer === "R" ? "nameTradition" : "nameText")
            // Nota do ajudante uma vez só: id dela e descrição
            // do seletor de ordem (função/fase/carga/alvo).
            const noteId = "helper-" + helper.id
            return (
              <li key={helper.id} className={ROW}>
                <div className={WHO}>
                  <strong>
                    {name}{" "}
                    {display && (
                      // role="img": aria-label em <span> sem papel é
                      // ignorado e a explicação do selo (só no title,
                      // hover) não chegava a teclado/controle/leitor.
                      <span
                        className={sealCls(display.nameLayer)}
                        role="img"
                        aria-label={sealLabel!}
                        title={sealLabel!}
                      >
                        {display.nameLayer}
                      </span>
                    )}
                  </strong>
                  <MenuNote id={noteId}>
                    {display ? tt( display.roleKey) : tp("helperFallback")} ·{" "}
                    {helperPhaseLabel(helper.phase, locale)} · {carryingLabel(helper, locale)}
                    {helper.targetModuleId &&
                      ` · ${tp("target", { id: helper.targetModuleId })}`}
                  </MenuNote>
                </div>
                <label className="orders-order">
                  <span className="orders-order-label">{tp("orderOf", { name })}</span>
                  {/* Função/fase/carga são a descrição da ordem:
                      focar o seletor dizia só "Ordem de X", sem o
                      estado de quem recebe a ordem. */}
                  <select
                    value={helper.order}
                    aria-describedby={noteId}
                    onChange={event =>
                      onOrderChange(helper.id, event.target.value as HelperOrder)
                    }
                  >
                    {map(HELPER_ORDERS, order => (
                      <option key={order} value={order}>
                        {helperOrderLabel(order, locale)}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            )
          })}
        </List>
        {/* Sucesso da ajuda/transporte anuncia em live region
            montada vazia, como o recibo do estoque: aceitar/
            recusar faz a seção sumir (o foco cai) e adquirir/
            desatolar só mudava a linha do transporte — sem
            recibo, só a recusa dizia algo ao leitor de tela. */}
        <Feedback className="orders-receipt" role={STATUS}>{receipt}</Feedback>
        {/* Recusa anuncia em live region montada vazia, como
            estoque/obra/viagem: pela nota estática, clicar e ser
            recusado não dizia nada ao leitor de tela — e a nota
            de modo sumia enquanto o erro durava. */}
        <Feedback>{error}</Feedback>
        {note && <CardNote>{note}</CardNote>}
    </PanelShell>
  )
}
