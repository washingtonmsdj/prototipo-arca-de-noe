// Casca compartilhada dos painéis (rodada 22, enxugar o JS sem cortar
// conteúdo): overlay + cartão + título + botão de voltar moram uma vez
// só; cada painel declara rótulo, classe do cartão e texto de voltar.
// O DOM é o mesmo de antes — .game-overlay continua sendo o alvo da
// navegação por gamepad e o título continua h2.game-card-title.
import { num, len, map, filter, split, idx } from "../game/rows"
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react"
import { t, translator, type Locale, type ShellStringKey } from "./i18n"
import { listen, KEYDOWN } from "./record"
import { FOCUSABLE_SELECTOR } from "./useGamepadNavigation"

/** Estado anulável/flag dos painéis (enxugar JS): uma vez só. */
export const useNull = <T,>() => useState<T | null>(null)
export const useFlag = () => useState(false)
/** Ref anulável dos painéis/página (enxugar JS): uma vez só. */
export const useNullRef = <T,>() => useRef<T | null>(null)

// Classes repetidas dos painéis moram uma vez só (enxugar JS, Agente 3);
// o DOM renderizado é o mesmo.
export const CARD_NOTE = "game-card-note"
export const MENU_ITEM = "game-menu-item"
export const MENU = "game-menu"
export const HUD_LABEL = "game-hud-label"
export const EYEBROW = "game-eyebrow"
export const CODEX_LAYOUT = "codex-layout"
export const CODEX_REFERENCE = "codex-reference"
export const STOCK_ACTIONS = "stock-actions"
export const CAPTION_LINE = "sound-caption-line"
/** Classe base + extra condicional (enxugar JS): DOM idêntico;
 *  extra padrão é "<base>-active", o caso repetido. */
export const cls = (base: string, on: unknown, extra: string | false = base + "-active") =>
  on ? base + " " + extra : base
/** Classe do selo de camada T/I/R/E (enxugar JS): DOM idêntico. */
export const sealCls = (layer: string) =>
  "codex-seal codex-seal-" + layer.toLowerCase()
export const STATUS = "status" as const
export const ALERT = "alert" as const
export const GROUP = "group" as const

/** Lista sem marcador (enxugar JS + semântica): list-style:none
 *  apaga a semântica de lista no Safari/VoiceOver e a contagem de
 *  itens sumia p/ quem usa leitor de tela; role=list devolve. */
export function List({ c, label, scroll, children }: {
  /** Classe da lista (c, enxugar JS nas 13 listas). */
  c: string
  label?: string
  /** Lista rolável sem focável dentro (conquistas): tabIndex p/
   *  quem navega no teclado alcançar e rolar a lista. */
  scroll?: boolean
  children: ReactNode
}) {
  return (
    <ul
      className={c}
      role="list"
      aria-label={label}
      tabIndex={scroll ? 0 : undefined}
    >
      {children}
    </ul>
  )
}

/** Nomes dos painéis (enxugar JS): lista uma vez só, casca/menu/página. */
export const [
  PANEL_SETTINGS, PANEL_CODEX, PANEL_ORDERS, PANEL_JOURNAL,
  PANEL_VOYAGE, PANEL_STOCK, PANEL_WORK, PANEL_PLAN,
  PANEL_ACHIEVEMENTS, PANEL_CREDITS,
] = "settings codex orders journal voyage stock work plan achievements credits"
  .split(" ") as [
    "settings", "codex", "orders", "journal", "voyage", "stock",
    "work", "plan", "achievements", "credits",
  ]

/**
 * Painel cujo dado acabou (entrar na arca pelo estoque, derrota
 * reunindo alimento/trabalhando): a página fecha em vez de seguir
 * pausada com painel invisível bloqueando fim/derrota. Só os painéis
 * com dado entram no mapa — os demais sempre têm o que mostrar.
 */
export function panelDataGone(
  panel: string | null,
  data: Record<string, unknown>,
): boolean {
  return !!panel && panel in data && !data[panel]
}

/** Texto simples dos painéis (nota/subtítulo/aviso): DOM idêntico. */
function textComponent(Tag: "p" | "span" | "h3", className: string) {
  return ({ children, hidden, ...props }: {
    children: ReactNode; id?: string; hidden?: boolean
    /** Nota cujo texto muda pela ação ao lado (escambo): status
     *  anuncia a troca; montada preenchida, abrir não anuncia. */
    role?: typeof STATUS
  }) => (
    <Tag className={className} {...props} aria-hidden={hidden}>
      {children}
    </Tag>
  )
}
export const CardNote = textComponent("p", CARD_NOTE)
export const CardSpan = textComponent("span", CARD_NOTE)
export const MenuNote = textComponent("span", "game-menu-note")
export const SettingsSubtitle = textComponent("h3", "game-settings-subtitle")
/**
 * Feedback de ação (recibo/erro/aviso/captura): live region montada
 * vazia — nascer preenchida ({error && <p role=alert>}) não anuncia,
 * como nas legendas de som. Vazia sai do fluxo via :empty no CSS
 * (sem caixa, margem nem gap de grid); o texto que chega anuncia.
 * Padrão é o aviso dos menus (classe + alert).
 */
export const Feedback = ({
  className = "game-menu-warning",
  role = ALERT,
  ...props
}: {
  className?: string
  role?: typeof ALERT | typeof STATUS
  /** Aviso que explica a ação ao lado vira a descrição dela. */
  id?: string
  children?: ReactNode
}) => <p className={className} role={role} {...props} />
/**
 * Título do detalhe de leitura (códice/diário): aria-live no h3 —
 * selecionar verbete/página anuncia só o título, não o artigo
 * inteiro (referência, selos e corpo relidos a cada troca); h3
 * segue título p/ navegação por headings, corpo legível ao navegar.
 */
const DETAIL_TITLE = "detail-title"
export const DetailTitle = ({ children }: { children: ReactNode }) => (
  <h3 id={DETAIL_TITLE} aria-live="polite">{children}</h3>
)

/**
 * Detalhe de leitura rolável (códice/diário): texto longo sem
 * focável dentro — região focável com o nome do verbete/página
 * aberta p/ teclado/controle alcançarem e rolarem (como conquistas/
 * créditos); sem ela, o meio do verbete longo era inalcançável
 * no d-pad, que saltava da lista p/ o Voltar.
 */
export const Detail = ({ label, extra, children }: {
  /** Só sem DetailTitle dentro: com título interno, o nome da
      região é o próprio h3, sem aria-label duplicando o mesmo
      texto (como o título do painel). */
  label?: string
  extra?: string
  children: ReactNode
}) => (
  <article
    className={cls("codex-detail", extra, extra ?? false)}
    tabIndex={0}
    aria-label={label}
    aria-labelledby={label ? undefined : DETAIL_TITLE}
  >
    {children}
  </article>
)

/** Input rotulado dos painéis (checkbox/range/busca): DOM idêntico. */
function labeledInput(
  className: string | undefined,
  before: ReactNode,
  input: InputHTMLAttributes<HTMLInputElement>,
  after?: ReactNode,
) {
  return (
    <label className={className}>
      {before}
      <input {...input} />
      {after}
    </label>
  )
}
export function SettingsCheck({
  checked,
  onChange,
  children,
  ...input
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
  disabled?: boolean
  "aria-describedby"?: string
}) {
  return labeledInput("game-settings-check", null, {
    type: "checkbox",
    checked,
    ...input,
    onChange: event => onChange(event.target.checked),
  }, children)
}
export function SettingsRange({
  label,
  onChange,
  children,
  ...input
}: {
  label: ReactNode
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
  children?: ReactNode
  disabled?: boolean
  "aria-describedby"?: string
}) {
  // Nota fora do label: dentro, ela entrava no nome acessível
  // do range e era relida inteira a cada foco. Valor dito na
  // unidade do rótulo ("75%", "1,00×"): sem aria-valuetext o
  // leitor anunciava o número cru ("0.75", "1").
  return <>
    {labeledInput(undefined, label, {
      type: "range",
      ...input,
      "aria-valuetext": split(label as string, ": ").at(-1),
      onChange: event => onChange(num(event.target.value)),
    })}
    {children}
  </>
}

/** Busca dos painéis de leitura (códice e diário): DOM idêntico. */
export function PanelSearch({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return labeledInput("codex-search", label, {
    type: "search",
    value,
    placeholder,
    onChange: event => onChange(event.target.value),
  })
}

/** Filtro por categoria/ato dos painéis de leitura: DOM idêntico. */
export function CategoryFilter({
  label,
  allLabel,
  options,
  value,
  onSelect,
}: {
  label: string
  allLabel: string
  /** Valor interno estável + rótulo no idioma da casca. */
  options: Array<{ value: string; label: string }>
  value: string | null
  onSelect: (value: string | null) => void
}) {
  return (
    <div className="codex-categories category-cycle" role={GROUP} aria-label={label}>
      {map([{ value: null, label: allLabel }, ...options], ({ value: optionValue, label: optionLabel }) => {
        const active = value === optionValue
        return (
          <button
            key={optionValue}
            className={cls("codex-category", active)}
            aria-pressed={active}
            onClick={() => onSelect(optionValue)}
          >
            {optionLabel}
          </button>
        )
      })}
    </div>
  )
}

// Abrir o painel rola a lista até o item ativo (verbete do
// toast, página mais recente do diário): sem isto ele ficava
// abaixo da dobra, detalhe aberto sem o item à vista. Só a
// primeira vez por lista e só ela rola — clique/filtro não
// arrancam a rolagem de quem lê, nem o cartão atrás se mexe.
const scrolledLists = new WeakSet<Element>()
function scrollActiveOnce(el: HTMLButtonElement | null) {
  const list = el?.closest("ul")
  if (!el || !list || scrolledLists.has(list)) return
  scrolledLists.add(list)
  list.scrollTop +=
    el.getBoundingClientRect().top - list.getBoundingClientRect().top
}

/** Lista de verbetes/páginas dos painéis de leitura: DOM idêntico. */
export function EntryList({
  label,
  items,
  empty,
  pressed,
  locale,
}: {
  label: string
  items: Array<{
    id: string
    title: ReactNode
    note: ReactNode
    active: boolean
    onClick: () => void
  }>
  empty: string
  /** Códice marca aria-pressed; diário, aria-current. */
  pressed?: boolean
  locale?: Locale
}) {
  // Nota é descrição, não nome (como no MenuItem): categoria/
  // novo/trancado/data dentro do botão virava parte do nome
  // acessível do verbete/página.
  const notePrefix = useId()
  const count = len(items)
  return (
    <List c="codex-list" label={label}>
      {map(items, ({ id, title, note, active, onClick }, index) => (
        <li key={id}>
          <button
            className={cls("codex-entry-button", active)}
            aria-pressed={pressed && active}
            aria-current={!pressed && active || undefined}
            aria-describedby={notePrefix + index}
            ref={active ? scrollActiveOnce : undefined}
            onClick={onClick}
          >
            <span>{title}</span>
            <MenuNote id={notePrefix + index} hidden>{note}</MenuNote>
          </button>
        </li>
      ))}
      {/* Status da busca: filtrar só mudava a lista em silêncio
          p/ quem usa leitor de tela — só o vazio anunciava. Com
          resultado, a contagem (só p/ leitor, visual idêntico)
          troca a cada filtro e anuncia quantos restaram; zerou,
          a mensagem visível de nenhum resultado assume. */}
      <li className={count ? "entry-list-count" : CARD_NOTE} role={STATUS}>
        {count
          ? translator(locale, "entryList")(count === 1 ? "one" : "many", { count })
          : empty}
      </li>
    </List>
  )
}

/** Botão da casca (menu e remapeamento): mesmos atributos. */
function menuButton(
  className: string,
  { pressed, ariaLabel, ...props }: {
    onClick: () => void
    autoFocus?: boolean
    disabled?: boolean
    pressed?: boolean
    ariaLabel?: string
    "aria-describedby"?: string
  },
  children: ReactNode,
) {
  return (
    <button
      className={className}
      {...props}
      aria-pressed={pressed}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  )
}

/** Item de menu da casca, com nota opcional sob o rótulo. */
export function MenuItem({
  note,
  children,
  "aria-describedby": describedBy,
  ...props
}: {
  onClick: () => void
  note?: ReactNode
  autoFocus?: boolean
  disabled?: boolean
  pressed?: boolean
  /** Nome próprio p/ ação repetida (escambo/save): o rótulo
      visível sozinho não diz de quem é a ação. */
  ariaLabel?: string
  /** Nota que explica a ação (custo/liberação/relato) fora do
      botão: descrição, fora do nome acessível. */
  "aria-describedby"?: string
  children: ReactNode
}) {
  // Nota é descrição, não nome: dentro do botão sem marcação ela
  // entrava no nome acessível ("História sem derrota…") e o
  // rótulo visível não casava com comando de voz. Oculta do nome
  // e apontada pelo aria-describedby, visual idêntico.
  const noteId = useId()
  return menuButton(MENU_ITEM, {
    ...props,
    "aria-describedby": note
      ? describedBy ? describedBy + " " + noteId : noteId
      : describedBy,
  }, <>
    {children}
    {note && <MenuNote id={noteId} hidden>{note}</MenuNote>}
  </>)
}

/**
 * Passagem do arco (entrar/sair/altar/oferta/aliança, Agente 3): nota
 * do relato + ação, uma vez só para estoque e viagem. O id é estável;
 * rótulo e nota vêm das chaves passage.* no idioma da casca.
 */
export function PassageAction({
  id,
  locale,
  onPassage,
}: {
  id: string
  locale?: Locale
  onPassage: () => void
}) {
  const label = (kind: string) =>
    t(locale, ("passage." + kind + "." + id) as ShellStringKey)
  // Relato é a descrição da ação: focar o botão dizia só o verbo
  // ("Sair da arca"), sem o que a passagem significa.
  const noteId = "passage-" + id
  return (
    <div className="passage-action">
      <CardNote id={noteId}>{label("note")}</CardNote>
      <MenuItem onClick={onPassage} aria-describedby={noteId}>
        {label("action")}
      </MenuItem>
    </div>
  )
}

/** Botões do remapeamento (vínculo e ação pequena): DOM idêntico. */
export function RemapButton({
  small,
  children,
  ...props
}: {
  small?: boolean
  ariaLabel?: string
  autoFocus?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return menuButton(
    `remap-${small ? "small" : "binding"}`,
    props,
    children,
  )
}

export function PanelShell({
  locale,
  prefix,
  label = prefix && locale && t(locale, prefix + ".aria" as ShellStringKey),
  cardClass = prefix && prefix + "-card",
  eyebrow,
  // Sem prefixo, título é o próprio rótulo (códice/diário): declarar
  // os dois com o mesmo texto era repetição.
  title = prefix ? locale && t(locale, prefix + ".title" as ShellStringKey) : label,
  backLabel = locale && t(locale, "title.back"),
  onClose,
  backAutoFocus = true,
  backDisabled,
  children,
}: {
  /** Atalho (enxugar JS): aria/título/classe derivam do prefixo. */
  prefix?: string
  label?: string | false
  cardClass?: string | false
  eyebrow?: string
  title?: string | false
  /** Com locale, o voltar padrão ("Voltar"/"Back") nasce aqui uma vez
   * só; sem locale/onClose, o painel fecha pelos próprios botões. */
  locale?: Locale
  backLabel?: string | false
  onClose?: () => void
  backAutoFocus?: boolean
  /** Captura de remapeamento: Voltar não recebe o clique que vira binding. */
  backDisabled?: boolean
  children: ReactNode
}) {
  // Diálogo modal: o overlay cobre a tela e pausa o jogo — sem
  // role/aria-modal o leitor de tela não sabia, e o Tab do
  // último focável escapava p/ o HUD/título atrás do overlay
  // (o gamepad já era escopado pelo mesmo seletor). Nas bordas,
  // o Tab circula dentro do painel; no meio, segue o navegador.
  // A armadilha mora no documento, não na section: foco perdido
  // p/ o corpo (clique no texto, botão que desabilitou focado)
  // não disparava o onKeyDown dela e o Tab caía atrás do modal;
  // foco fora da lista entra pela borda certa. A captura de
  // remapeamento para a propagação na captura (Tab vira
  // binding), então a armadilha não rouba a tecla dela.
  // Focáveis visíveis do overlay uma vez só: armadilha e
  // resgate de foco (abaixo) leem a mesma lista.
  const overlayRef = useNullRef<HTMLElement>()
  const focusableItems = () => filter(
    [...(overlayRef.current?.querySelectorAll<HTMLElement>(
      FOCUSABLE_SELECTOR) ?? [])],
    element => !!len(element.getClientRects()),
  )
  useEffect(() => listen(document, KEYDOWN, (event: KeyboardEvent) => {
    if (event.key !== "Tab") return
    const items = focusableItems()
    const current = idx(items, document.activeElement as HTMLElement)
    const last = len(items) - 1
    const target = event.shiftKey
      ? current <= 0 && items[last]
      : (current < 0 || current === last) && items[0]
    if (!target) return
    event.preventDefault()
    target.focus()
  }), [])
  // Ação que some/desabilita focada (aceitar a ajuda desmonta a
  // seção, última troca e Cumprir a ronda desabilitam o botão):
  // o foco caía no corpo dentro do modal e teclado/leitor de
  // tela perdia o lugar — só o recibo anunciava. A casca guarda
  // o último focado do overlay e resgata p/ o último focável
  // (o Voltar) sem rolar a vista; tudo desabilitado (captura de
  // remapeamento, save ocupado) espera e devolve ao reabilitar.
  // Clique no texto (foco no corpo, focado antigo válido) não
  // rouba o foco de volta: só resgata quem sumiu/desabilitou.
  const lastFocusRef = useNullRef<HTMLElement>()
  const focusLostRef = useRef(false)
  useEffect(() => listen(document, "focusin", (event: FocusEvent) => {
    const target = event.target as HTMLElement
    if (overlayRef.current?.contains(target))
      lastFocusRef.current = target
  }), [])
  useEffect(() => {
    if (document.activeElement !== document.body) {
      focusLostRef.current = false
      return
    }
    const last = lastFocusRef.current
    if (!last) return
    const giveFocus = (target: HTMLElement) => {
      focusLostRef.current = false
      target.focus({ preventScroll: true })
    }
    if (last.isConnected && !(last as HTMLButtonElement).disabled) {
      if (focusLostRef.current) giveFocus(last)
      return
    }
    focusLostRef.current = true
    const items = focusableItems()
    const target = items[len(items) - 1]
    if (target) giveFocus(target)
  })
  // Nome do diálogo igual ao título (configurações, ordens,
  // estoque, obra, créditos, códice, diário): aria-label + h2
  // com o mesmo texto anunciavam o painel duas vezes seguidas.
  // Apontar p/ o próprio h2 mantém o nome acessível idêntico
  // sem duplicar; nome diferente do título (planta, pausa,
  // escolha de save, fim/derrota) segue no aria-label.
  const titleId = title && label === title ? "panel-title" : undefined
  return (
    <section
      ref={overlayRef}
      className="game-overlay"
      role="dialog"
      aria-modal
      aria-label={titleId ? undefined : label || undefined}
      aria-labelledby={titleId}
    >
      <div className={cls("game-card", cardClass, cardClass)}>
        {eyebrow && <p className={EYEBROW}>{eyebrow}</p>}
        {title && <h2 className="game-card-title" id={titleId}>{title}</h2>}
        {children}
        {onClose && backLabel && (
          <MenuItem onClick={onClose} autoFocus={backAutoFocus} disabled={backDisabled}>
            {backLabel}
          </MenuItem>
        )}
      </div>
    </section>
  )
}
