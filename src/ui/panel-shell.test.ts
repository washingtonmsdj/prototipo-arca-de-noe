// Regressão (Agente 3): busca/filtro/lista compartilhados do códice
// e do diário renderizam o mesmo DOM de quando cada painel repetia
// o markup — classes, aria-pressed do códice e aria-current do
// diário inclusos.
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { CategoryFilter, EntryList, MenuItem, Feedback, PanelSearch, PanelShell, RemapButton, SettingsCheck, SettingsRange, SettingsSubtitle, panelDataGone, PANEL_STOCK, PANEL_WORK, PANEL_VOYAGE, PANEL_CODEX } from "./PanelShell"
import { ObjectiveBanner, OrdersPanel } from "./OrdersPanel"
import { Hud, LoadingScreen, PauseMenu, SettingsPanel, TitleScreen, objectiveForMode } from "./GameShell"
import { DEFAULT_SETTINGS, emptySaveSlots } from "./gameState"
import { INITIAL_LOADING } from "./loading"
import { VoyageHud } from "./VoyageHud"
import { CodexToast } from "./CodexToast"
import { EmbarkHud } from "./EmbarkHud"
import { SoundCaptions } from "./SoundCaptions"
import { CODEX_ENTRIES } from "./codexData"
import { CodexPanel } from "./CodexPanel"
import { JournalPanel } from "./JournalPanel"
import { emptyCodexProfile } from "./codex"
import { AchievementsPanel, AchievementToast } from "./AchievementsPanel"
import { newlyReachedAchievements, enqueueAchievementToasts, achievementToastLabel } from "./achievements"
import { CreditsPanel, DefeatScreen, EndingScreen } from "./EndgamePanel"
import { ArkPlanPanel } from "./ArkPlanPanel"
import { WorkPanel } from "./WorkPanel"
import { StockPanel } from "./StockPanel"
import { SaveChoicePanel } from "./SaveChoicePanel"
import { InputRemapPanel } from "./InputRemapPanel"
import { summarizeWork } from "./work-panel"
import { summarizeArkPlan } from "./arkPlan"
import { createGame } from "../game"
import { t } from "./i18n"

describe("painéis de leitura compartilhados", () => {
  it("busca e filtro mantêm classes e aria-pressed", () => {
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(PanelSearch, {
          label: "Buscar",
          value: "gofer",
          placeholder: "gofer…",
          onChange: () => {},
        }),
        createElement(CategoryFilter, {
          label: "Categorias",
          allLabel: "Todas",
          options: [{ value: "Obra", label: "The work" }],
          value: "Obra",
          onSelect: () => {},
        }),
      ),
    )
    expect(html).toContain(
      '<label class="codex-search">Buscar<input type="search" placeholder="gofer…" value="gofer"/></label>',
    )
    expect(html).toContain(
      '<button class="codex-category" aria-pressed="false">Todas</button>',
    )
    // Valor interno estável, rótulo localizado: DOM mostra o rótulo.
    expect(html).toContain(
      '<button class="codex-category codex-category-active" aria-pressed="true">The work</button>',
    )
  })

  it("lista: códice usa aria-pressed, diário usa aria-current", () => {
    const items = [
      { id: "a", title: "A", note: "nota", active: true, onClick: () => {} },
      { id: "b", title: "B", note: "outra", active: false, onClick: () => {} },
    ]
    const codex = renderToStaticMarkup(
      createElement(EntryList, { label: "Verbetes", items, empty: "vazio", pressed: true }),
    )
    expect(codex).toContain('aria-pressed="true"')
    expect(codex).toContain('aria-pressed="false"')
    expect(codex).not.toContain("aria-current")
    const journal = renderToStaticMarkup(
      createElement(EntryList, { label: "Páginas", items, empty: "vazio" }),
    )
    expect(journal).toContain('aria-current="true"')
    expect(journal).not.toContain("aria-pressed")
    const empty = renderToStaticMarkup(
      createElement(EntryList, { label: "Verbetes", items: [], empty: "Nada aqui." }),
    )
    expect(empty).toContain('<li class="game-card-note" role="status">Nada aqui.</li>')
  })
})

describe("subtítulo, aviso e objetivo compartilhados", () => {
  it("mantêm tag, classe e role de antes", () => {
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(SettingsSubtitle, null, "Áudio"),
        createElement(Feedback, null, "Atenção"),
      ),
    )
    expect(html).toContain('<h3 class="game-settings-subtitle">Áudio</h3>')
    expect(html).toContain('<p class="game-menu-warning" role="alert">Atenção</p>')
  })

  it("objetivo: HUD só classe base, ordens soma orders-objective", () => {
    const hud = renderToStaticMarkup(
      createElement(ObjectiveBanner, { objective: "Obra", detail: "detalhe", plain: true }),
    )
    expect(hud).toContain('<div class="game-hud-objective">')
    expect(hud).toContain('<span role="status">Obra</span>')
    expect(hud).toContain('<span class="orders-objective-detail">detalhe</span>')
    const orders = renderToStaticMarkup(
      createElement(ObjectiveBanner, { objective: "Obra" }),
    )
    expect(orders).toContain('<div class="game-hud-objective orders-objective">')
    expect(orders).not.toContain("orders-objective-detail")
  })
})

describe("checkbox e range de configurações compartilhados", () => {
  it("mantêm label, classe, tipo e atributos de antes", () => {
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(SettingsCheck, { checked: true, onChange: () => {}, children: "Legendas" }),
        createElement(SettingsRange, {
          label: "Sensibilidade: 1,00×",
          min: 0.2,
          max: 2,
          step: 0.05,
          value: 1,
          onChange: () => {},
        }),
        createElement(SettingsRange, {
          label: "Geral: 75%",
          min: 0,
          max: 1,
          step: 0.05,
          value: 0.75,
          onChange: () => {},
        }),
      ),
    )
    expect(html).toContain(
      '<label class="game-settings-check"><input type="checkbox" checked=""/>Legendas</label>',
    )
    // Valor dito na unidade do rótulo: sem aria-valuetext o
    // leitor anunciava o número cru do range ("0.75") onde o
    // rótulo diz 75% (buses de áudio, fonte/legenda) e "1" onde
    // diz 1,00× (sensibilidade).
    expect(html).toContain(
      '<label>Sensibilidade: 1,00×<input type="range" min="0.2" max="2" step="0.05" aria-valuetext="1,00×" value="1"/></label>',
    )
    expect(html).toContain(
      '<label>Geral: 75%<input type="range" min="0" max="1" step="0.05" aria-valuetext="75%" value="0.75"/></label>',
    )
  })
})

describe("botões de menu e remapeamento compartilhados", () => {
  it("MenuItem mantém classe, disabled, aria-pressed e nota", () => {
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(MenuItem, { onClick: () => {}, disabled: true, note: "salvo", children: "Continuar" }),
        createElement(MenuItem, { onClick: () => {}, pressed: true, children: "Prévia" }),
        createElement(MenuItem, { onClick: () => {}, children: "Novo jogo" }),
      ),
    )
    // Nota fora do nome: descrição apontada, oculta do nome.
    expect(html).toMatch(
      /<button class="game-menu-item" disabled="" aria-describedby="[^"]+">Continuar<span class="game-menu-note" id="[^"]+" aria-hidden="true">salvo<\/span><\/button>/,
    )
    expect(html).toContain('<button class="game-menu-item" aria-pressed="true">Prévia</button>')
    expect(html).toContain('<button class="game-menu-item">Novo jogo</button>')
  })

  it("RemapButton mantém classes, aria-label e disabled", () => {
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(RemapButton, { ariaLabel: "Tecla de Interagir: E", disabled: true, onClick: () => {}, children: "E" }),
        createElement(RemapButton, { small: true, ariaLabel: "Remover tecla", onClick: () => {}, children: "×" }),
        createElement(RemapButton, { small: true, onClick: () => {}, children: "padrão" }),
      ),
    )
    expect(html).toContain('<button class="remap-binding" disabled="" aria-label="Tecla de Interagir: E">E</button>')
    expect(html).toContain('<button class="remap-small" aria-label="Remover tecla">×</button>')
    expect(html).toContain('<button class="remap-small">padrão</button>')
  })
})

describe("itens opcionais de menu em tabela", () => {
  it("pausa: handler ausente some, nota só onde declarada, ordem mantida", () => {
    const html = renderToStaticMarkup(
      createElement(PauseMenu, {
        save: null,
        onResume: () => {},
        onSettings: () => {},
        onSaveAndTitle: () => {},
        onOrders: () => {},
        onStock: () => {},
      }),
    )
    expect(html).toContain('<button class="game-menu-item">Ordens da família</button>')
    expect(html).toMatch(
      /<button class="game-menu-item" aria-describedby="[^"]+">Estoque e alimento<span class="game-menu-note" id="[^"]+" aria-hidden="true">canteiro e provisão antes do embarque<\/span><\/button>/,
    )
    expect(html).not.toContain("Planta da arca")
    expect(html.indexOf("Ordens da família")).toBeLessThan(html.indexOf("Estoque e alimento"))
  })
})

describe("loading com erro", () => {
  it("retry nasce focado (teclado/gamepad confirmam direto)", () => {
    const html = renderToStaticMarkup(
      createElement(LoadingScreen, {
        loading: { ...INITIAL_LOADING, errorUrl: "arca-exterior.glb" },
      }),
    )
    expect(html).toContain('<button class="game-menu-item" autofocus="">')
    const ok = renderToStaticMarkup(
      createElement(LoadingScreen, { loading: INITIAL_LOADING }),
    )
    expect(ok).not.toContain("autofocus")
  })

  it("rótulo de progresso não é live region (percentual não tagarela)", () => {
    const html = renderToStaticMarkup(
      createElement(LoadingScreen, {
        loading: { ...INITIAL_LOADING, started: true, loaded: 3, total: 10, percent: 30 },
      }),
    )
    // Quem expõe o progresso é a barra (progressbar + valuenow);
    // status no rótulo anunciava cada item carregado.
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-valuenow="30"')
    expect(html).not.toContain('role="status"')
    expect(html).toContain('<p class="game-loading-label">')
  })

  it("erro de carregamento anuncia (alerta montado vazio)", () => {
    // Sem o status do rótulo, a falha era silenciosa p/ leitor de
    // tela: só o retry focado era dito, sem o motivo. O alerta fica
    // montado vazio e o texto que chega anuncia, como os feedbacks.
    const ok = renderToStaticMarkup(
      createElement(LoadingScreen, { loading: INITIAL_LOADING }),
    )
    expect(ok).toContain('<p class="game-menu-warning" role="alert"></p>')
    const html = renderToStaticMarkup(
      createElement(LoadingScreen, {
        loading: { ...INITIAL_LOADING, errorUrl: "arca-exterior.glb" },
      }),
    )
    expect(html).toContain(
      '<p class="game-menu-warning" role="alert">Falha ao carregar um arquivo da arca.</p>',
    )
  })
})

describe("HUD da viagem em leitura", () => {
  it("sem ronda cumprível, não manda distribuir prioridades", () => {
    const inside = {
      round: "amanhecer" as const,
      canPerform: false,
      capacity: 4,
      classes: [],
      attention: 0,
      family: [],
      nextVigilId: null,
      compostKey: "inside.compost.ok" as const,
      carnivoreKey: "inside.carnivore.ok" as const,
    }
    const props = {
      voyageDay: 370,
      foodDays: 10,
      ration: "normal" as const,
      round: "amanhecer" as const,
      raven: "foi-e-voltou" as const,
      doveSends: [],
      inside,
    }
    // Terra seca/derrota: performInsideRound recusa e as tarefas são
    // só leitura — o convite a distribuir prioridades seria falso.
    const readOnly = renderToStaticMarkup(createElement(VoyageHud, props))
    expect(readOnly).not.toContain("Distribua as prioridades")
    expect(readOnly).toContain("Prioridades em leitura nesta tela.")
    // O estado da viagem está ligado; quem recusa é a régua da ronda.
    expect(readOnly).not.toContain("exige o estado da viagem ligado")
    const readOnlyEn = renderToStaticMarkup(
      createElement(VoyageHud, { ...props, locale: "en-US" as const }),
    )
    expect(readOnlyEn).toContain("Priorities are read-only on this screen.")
    expect(readOnlyEn).not.toContain("needs the voyage state connected")
    const performable = renderToStaticMarkup(
      createElement(VoyageHud, { ...props, onPerformRound: () => {} }),
    )
    expect(performable).toContain("Distribua as prioridades")
    // Contagem escolhida/capacidade é a descrição das prioridades
    // e do Cumprir: focar tarefa desabilitada por lotação (ou o
    // Cumprir sem escolha) dizia só o rótulo, sem o porquê; em
    // leitura, a descrição é o aviso de leitura.
    expect(performable).toContain(
      '<span class="inside-selected" role="status" id="inside-selected">0 de 4 prioridades escolhidas</span>',
    )
    expect(performable).toContain('aria-describedby="inside-selected"')
    expect(
      performable.match(/aria-describedby="inside-selected"/g),
    ).toHaveLength(10)
    expect(readOnly).toContain(
      '<p class="inside-readonly" id="inside-readonly">Prioridades em leitura nesta tela.</p>',
    )
    expect(readOnly.match(/aria-describedby="inside-readonly"/g)).toHaveLength(9)
  })

  it("ordens: aceitar ajuda/escambo/transporte sem caber nascem desabilitados", () => {
    const html = renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [],
        objective: "Obra",
        onOrderChange: () => {},
        onClose: () => {},
        helpOffer: { cost: 2, wood: 20, bitumen: 4, canAccept: false },
        onHelpOffer: () => {},
        trades: [{
          id: "ferreiro-betume", neighborId: "ferreiro",
          give: { resource: "madeira" as const, amount: 8 },
          receive: { resource: "betume" as const, amount: 6 },
          maxTrades: 3, remaining: 3, minutes: 10, can: false,
        }],
        onTrade: () => {},
        transport: {
          tier: "ombro" as const, capacity: 16, progress: 0,
          stuckMinutes: null,
          options: [{
            id: "treno" as const, wood: 8, bitumen: 0, foodDays: 0,
            minutes: 7.5, unlock: 10, capacity: 20, can: false,
          }],
        },
        onTransport: () => {},
      }),
    )
    const button = (label: string) =>
      html.match(new RegExp(`<button[^>]*>${label}</button>`))?.[0] ?? ""
    // Aceitar sem provisão, trocar sem estoque e trenó travado:
    // desabilitados; recusar a ajuda segue cabível.
    expect(button("Aceitar a ajuda")).toContain("disabled")
    expect(button("Recusar")).not.toContain("disabled")
    expect(button("Trocar")).toContain("disabled")
    expect(button("Fazer trenó e jumento")).toContain("disabled")
  })

  it("ordens: selo da camada do nome anuncia a explicação, não só a letra", () => {
    // O selo era só a letra (R/T) com a explicação no title — hover
    // que teclado/controle/leitor de tela não alcançam; a etiqueta
    // de tradição (Jubileus) sumia p/ quem não usa mouse.
    const helper = (id: string) => ({
      id, name: id, efficiency: 1, order: "ocioso" as const,
      phase: "ocioso" as const, carrying: { madeira: 0, betume: 0 },
      targetModuleId: null, pendingResource: null, pendingAmount: 0,
      taskSecondsRemaining: 0, transportTier: null,
      pendingDeliveries: [], pendingTripId: null,
    })
    const html = renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [helper("esposa"), helper("sem")],
        objective: "Obra",
        onOrderChange: () => {},
        onClose: () => {},
      }),
    )
    expect(html).toContain(
      'role="img" aria-label="nome da tradição posterior (Jubileus)"',
    )
    expect(html).toContain(
      'role="img" aria-label="nome no texto de Gênesis"',
    )
  })

  it("ordens: seções de escambo/transporte são títulos, lista da família tem nome", () => {
    // Escambo e transporte nasciam como nota em parágrafo e a
    // lista dos sete ajudantes não tinha nome: navegar por
    // títulos no leitor de tela saltava as duas seções e a lista
    // principal do painel (configurações/remapeamento/conquistas
    // já nomeiam seções com h3 e listas com aria-label).
    const panel = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [],
        objective: "Obra",
        locale,
        onOrderChange: () => {},
        onClose: () => {},
        trades: [{
          id: "ferreiro-betume", neighborId: "ferreiro",
          give: { resource: "madeira" as const, amount: 8 },
          receive: { resource: "betume" as const, amount: 6 },
          maxTrades: 3, remaining: 3, minutes: 10, can: true,
        }],
        onTrade: () => {},
        transport: {
          tier: "ombro" as const, capacity: 16, progress: 0,
          stuckMinutes: null, options: [],
        },
        onTransport: () => {},
      }),
    )
    const pt = panel("pt-BR")
    expect(pt).toContain(
      '<h3 class="game-settings-subtitle">Escambo com vizinhos (sem moeda)</h3>',
    )
    expect(pt).toContain(
      '<h3 class="game-settings-subtitle">Transporte da família</h3>',
    )
    expect(pt).toContain(
      '<ul class="orders-list" role="list" aria-label="Os sete ajudantes">',
    )
    const en = panel("en-US")
    expect(en).toContain(
      '<h3 class="game-settings-subtitle">Barter with neighbors (no coin)</h3>',
    )
    expect(en).toContain(
      '<h3 class="game-settings-subtitle">Family transport</h3>',
    )
    expect(en).toContain(
      '<ul class="orders-list" role="list" aria-label="The seven helpers">',
    )
  })

  it("ordens: recusa anuncia em live region e não apaga a nota de modo", () => {
    // A recusa (ordem/ajuda/escambo/transporte) chegava pela prop
    // note e virava nota estática no rodapé: sem live region, o
    // leitor de tela não ouvia a recusa ao clicar (estoque/obra/
    // viagem já anunciam o erro em Feedback montado vazio) — e a
    // nota de modo sumia enquanto o erro durava.
    const panel = (locale: "pt-BR" | "en-US", error: string | null) =>
      renderToStaticMarkup(
        createElement(OrdersPanel, {
          helpers: [],
          objective: "Obra",
          locale,
          onOrderChange: () => {},
          onClose: () => {},
          note: "nota de modo",
          error,
        }),
      )
    for (const locale of ["pt-BR", "en-US"] as const) {
      expect(panel(locale, null)).toContain(
        '<p class="game-menu-warning" role="alert"></p>',
      )
      const refused = panel(locale, "recusa")
      expect(refused).toContain(
        '<p class="game-menu-warning" role="alert">recusa</p>',
      )
      expect(refused).toContain("nota de modo")
    }
  })

  it("ordens: sucesso da ajuda/transporte anuncia recibo, não some em silêncio", () => {
    // Aceitar/recusar a ajuda faz a seção sumir (o foco cai) e
    // adquirir/desatolar muda a linha do transporte: sem recibo,
    // só a recusa anunciava — o sucesso não dizia nada ao leitor
    // de tela, como estoque/viagem já anunciam o recibo. A região
    // nasce vazia; o texto que chega anuncia. Escambo/ordem
    // limpam o recibo anterior p/ não ficar confirmação velha.
    const panel = (receipt: string | null) =>
      renderToStaticMarkup(
        createElement(OrdersPanel, {
          helpers: [],
          objective: "Obra",
          onOrderChange: () => {},
          onClose: () => {},
          receipt,
        }),
      )
    expect(panel(null)).toContain(
      '<p class="orders-receipt" role="status"></p>',
    )
    expect(panel("recibo")).toContain(
      '<p class="orders-receipt" role="status">recibo</p>',
    )
    expect(t("pt-BR", "ordersReceipt.helpAccepted")).toContain("Ajuda aceita")
    expect(t("en-US", "ordersReceipt.helpAccepted")).toContain("Help accepted")
    expect(t("pt-BR", "ordersReceipt.helpRefused")).toContain("Ajuda recusada")
    expect(t("en-US", "ordersReceipt.helpRefused")).toContain("Help declined")
    expect(t("pt-BR", "ordersReceipt.transport")).toContain("Transporte")
    expect(t("en-US", "ordersReceipt.transport")).toContain("Transport")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("receipt={orderReceipt}")
    expect(page).toContain("ordersReceipt.help")
    expect(page).toContain("ordersReceipt.transport")
    expect(page).toContain("bridge(applyTrade, setOrderError, setOrderReceipt)")
    expect(page).toContain(
      "bridge(applyHelperOrder, setOrderError, setOrderReceipt)",
    )
  })
})

describe("painel cujo dado acabou", () => {
  it("estoque/obra/viagem sem dado fecham; com dado e sem painel, não", () => {
    // Entrar na arca pelo estoque zera o resumo; derrota reunindo
    // alimento/trabalhando zera estoque/obra. Sem fechar, o jogo
    // seguia pausado com painel invisível bloqueando fim/derrota.
    const gone = { stock: null, work: null, voyage: null }
    expect(panelDataGone(PANEL_STOCK, gone)).toBe(true)
    expect(panelDataGone(PANEL_WORK, gone)).toBe(true)
    expect(panelDataGone(PANEL_VOYAGE, gone)).toBe(true)
    const present = { stock: {}, work: {}, voyage: {} }
    expect(panelDataGone(PANEL_STOCK, present)).toBe(false)
    expect(panelDataGone(PANEL_WORK, present)).toBe(false)
    expect(panelDataGone(PANEL_VOYAGE, present)).toBe(false)
    // Painel sem dado no mapa (códice etc.) nunca fecha por esta régua.
    expect(panelDataGone(PANEL_CODEX, gone)).toBe(false)
    expect(panelDataGone(null, gone)).toBe(false)
  })
})

describe("live region sem controle dentro", () => {
  it("viagem, toast e aviso de controle anunciam só o texto (Agente 3)", () => {
    // role=status/alert é live region: envolver select/botão fazia
    // o leitor de tela anunciar o bloco inteiro (controles inclusos)
    // a cada mudança, com live regions aninhadas na viagem. O papel
    // mora no texto; o contêiner com controle é grupo comum.
    const voyage = renderToStaticMarkup(
      createElement(VoyageHud, {
        voyageDay: 10,
        foodDays: 300,
        ration: "normal" as const,
        round: "amanhecer" as const,
        raven: "nao-enviado" as const,
        doveSends: [],
        onRationChange: () => {},
      }),
    )
    // Sem grupo no contêiner: o diálogo que contém a viagem já
    // se anuncia com o mesmo nome ("Estado da viagem").
    expect(voyage).toContain('<div class="voyage-hud">')
    expect(voyage).toContain('<div class="voyage-hud-head" role="status">')
    expect(voyage).not.toContain('<div class="voyage-hud" role="status"')
    const toast = renderToStaticMarkup(
      createElement(CodexToast, {
        queue: [CODEX_ENTRIES[0]],
        onOpenCodex: () => {},
        onDismiss: () => {},
      }),
    )
    expect(toast).toContain('<span class="codex-toast-label" id="codex-toast-label" role="status">')
    expect(toast).not.toContain('<div class="codex-toast" role="status"')
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).not.toContain('<div className="controller-warning" role={ALERT}>')
    expect(page).toContain('<span role={ALERT}>{controllerPresence.warning && tt("hud.controllerDisconnected")}</span>')
  })

  it("HUD anuncia só a linha que muda; legenda nasce vazia (Agente 3)", () => {
    // Objetivo: o detalhe (obra %, embarque, provisão, prazo) muda
    // com o relógio — dentro do status, o leitor de tela relia o
    // bloco inteiro a cada mudança. Só o objetivo anuncia.
    const objective = renderToStaticMarkup(
      createElement(ObjectiveBanner, {
        objective: "Erguer a base",
        detail: "obra 42%",
        plain: true,
      }),
    )
    expect(objective).toContain('<span role="status">Erguer a base</span>')
    expect(objective).not.toContain('class="game-hud-objective" role="status"')
    // Embarque: a lista por pavimento dentro do status era relida
    // inteira a cada grupo; só o total anuncia, o resto é grupo.
    const embark = renderToStaticMarkup(
      createElement(EmbarkHud, {
        summary: {
          decks: [],
          totalGroups: 162,
          embarkedGroups: 3,
          remainingGroups: 159,
          readyGroups: 0,
          totalUnits: 1092,
          embarkedUnits: 20,
          remainingUnits: 1072,
          next: null,
          waiting: { aguardando_porta: 0, aguardando_rampa: 0, aguardando_recinto: 0 },
        },
      }),
    )
    expect(embark).toContain('<div class="embark-hud" role="group"')
    expect(embark).toContain('<strong role="status">')
    // Legenda de som: região que nasce já preenchida não é
    // anunciada; vazia ela existe antes da primeira legenda.
    const captions = renderToStaticMarkup(
      createElement(SoundCaptions, {
        captions: [],
        locale: "pt-BR" as const,
        scale: 1,
        background: false,
      }),
    )
    expect(captions).toContain('class="sound-captions"')
    expect(captions).toContain('role="status"')
    // Selo da lira/chamada: idem, região sempre montada fora do
    // título, linhas só quando há fonte a nomear.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).not.toContain("{notTitle && (lyreSourceKey || calloutCaptionKey) && (")
    expect(page).toContain("{notTitle && (")
  })

  it("próximo do embarque e gargalo anunciam ao trocar (Agente 3)", () => {
    // O total anunciava a contagem, mas quem é o próximo da fila
    // e o que falta preparar (recinto/rampa/porta) mudava em
    // silêncio a cada grupo — justamente a informação acionável
    // do HUD de embarque p/ quem usa leitor de tela. A linha do
    // próximo (sempre montada) vira a live region e o gargalo
    // entra nela: nascendo como <p> condicional, não anunciava.
    const embark = (locale: "pt-BR" | "en-US", waiting: number) =>
      renderToStaticMarkup(
        createElement(EmbarkHud, {
          locale,
          summary: {
            decks: [], totalGroups: 162, embarkedGroups: 3,
            remainingGroups: 159, readyGroups: 1, totalUnits: 1092,
            embarkedUnits: 20, remainingUnits: 1072,
            next: {
              groupId: "leao", name: "Leão", deck: 1, quantity: 2,
              status: "pronto_para_chegar" as const,
            },
            waiting: {
              aguardando_porta: 0, aguardando_rampa: 0,
              aguardando_recinto: waiting,
            },
          },
        }),
      )
    expect(embark("pt-BR", 5)).toContain(
      '<p class="embark-next" role="status">Próximo a vir: Leão — lugar pronto' +
      '<span class="embark-waiting">5 aguardando recinto</span></p>',
    )
    expect(embark("en-US", 5)).toContain(
      '<p class="embark-next" role="status">',
    )
    expect(embark("en-US", 5)).toContain('<span class="embark-waiting">')
    // Sem gargalo, sem span pendurado dentro da região.
    expect(embark("pt-BR", 0)).not.toContain("embark-waiting")
    // Gargalo é span em bloco (era <p>): visual idêntico.
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".embark-waiting { display: block;")
  })
})

describe("casca de painel modal", () => {
  it("overlay se anuncia diálogo modal e o Tab circula dentro (Agente 3)", () => {
    // O overlay cobre a tela e pausa o jogo, mas era só uma
    // <section> rotulada: o leitor de tela não sabia que é modal
    // e o Tab do último focável escapava p/ o HUD/título atrás
    // do overlay (o gamepad já era escopado, o teclado não).
    const html = renderToStaticMarkup(
      createElement(PanelShell, { label: "Pausa", title: "Pausa", children: "conteúdo" }),
    )
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
    const shell = readFileSync("src/ui/PanelShell.tsx", "utf8")
    expect(shell).toContain('event.key !== "Tab"')
    expect(shell).toContain("FOCUSABLE_SELECTOR")
    // Foco perdido p/ o corpo (clique no texto do painel, botão
    // que desabilitou focado): o onKeyDown da section não dispara
    // e o Tab caía no HUD/título atrás do modal. A armadilha mora
    // no documento e foco fora da lista entra pela borda certa.
    expect(shell).toContain('listen(document, KEYDOWN')
    expect(shell).toContain("current < 0")
  })
})

describe("detalhe de leitura anuncia só o título", () => {
  it("códice/diário: artigo sem aria-live, título anuncia (Agente 3)", () => {
    // aria-live no <article> inteiro: selecionar verbete/página
    // fazia o leitor de tela reler referência, selos e corpo
    // inteiro a cada troca. Quem anuncia é o título do detalhe
    // (h3 segue título); o corpo fica legível ao navegar.
    const journal = renderToStaticMarkup(
      createElement(JournalPanel, { reachedBeat: 19, onClose: () => {} }),
    )
    expect(journal).not.toContain('aria-live="polite"><p class="journal-date"')
    expect(journal).toContain('<h3 id="detail-title" aria-live="polite">')
    const codex = renderToStaticMarkup(
      createElement(CodexPanel, {
        profile: emptyCodexProfile(),
        onOpenEntry: () => {},
        onClose: () => {},
      }),
    )
    expect(codex).not.toContain('class="codex-detail" aria-live="polite"')
    const panel = readFileSync("src/ui/CodexPanel.tsx", "utf8")
    expect(panel).not.toContain('<article className="codex-detail" aria-live="polite">')
    expect(panel).toContain("<DetailTitle>")
  })
})

describe("feedback anuncia: região montada vazia", () => {
  it("recibo/erro/aviso não nascem preenchidos (Agente 3)", () => {
    // Recibo/erro de ação dentro do painel já aberto nascia como
    // live region já preenchida ({receipt && <p role=status>}) —
    // região que nasce preenchida não é anunciada, como nas
    // legendas de som. A região fica montada vazia (fora do fluxo
    // via :empty no CSS) e o texto que chega anuncia.
    const stock = readFileSync("src/ui/StockPanel.tsx", "utf8")
    expect(stock).not.toContain("{receipt && <p")
    expect(stock).not.toContain("{error && <p")
    const voyage = readFileSync("src/ui/VoyageHud.tsx", "utf8")
    expect(voyage).not.toContain("error && <p")
    expect(voyage).not.toContain("{!!len(roundReceipt) && (")
    for (const file of ["WorkPanel", "SaveChoicePanel", "InputRemapPanel"]) {
      const source = readFileSync(`src/ui/${file}.tsx`, "utf8")
      expect(source).not.toContain("{error && <MenuWarning>")
      expect(source).not.toContain("{error && (\n          <MenuWarning>")
    }
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).not.toContain("{notice && (")
    const pause = renderToStaticMarkup(
      createElement(PauseMenu, {
        save: null,
        onResume: () => {},
        onSettings: () => {},
        onSaveAndTitle: () => {},
      }),
    )
    expect(pause).toContain('<p class="pause-notice" role="alert"></p>')
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".pause-notice:empty")
    expect(css).toContain(".inside-receipt:empty")
  })

  it("aviso da confirmação de save não nasce preenchido (Agente 3)", () => {
    // O aviso da confirmação (nada é apagado) nascia já preenchido
    // dentro do ramo confirming (<p role=alert>) — live region que
    // nasce preenchida não é anunciada e o foco vai direto ao
    // Voltar. Como os demais feedbacks, a região fica montada
    // vazia por candidato e o texto que chega anuncia.
    const choice = readFileSync("src/ui/SaveChoicePanel.tsx", "utf8")
    expect(choice).not.toContain("<p role={ALERT}>")
    expect(choice).toContain(
      '<Feedback className="save-choice-confirm-text" id={confirmId}>',
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".save-choice-confirm-text:empty")
    // role=status não aceita nome: aria-label nas legendas era
    // ignorado (quem anuncia é o texto da legenda que chega) e a
    // intro de conquistas é texto estático nascido preenchido —
    // live region ali não anunciava nada ao abrir.
    const captions = readFileSync("src/ui/SoundCaptions.tsx", "utf8")
    expect(captions).not.toContain("aria-label")
    const achievements = readFileSync("src/ui/AchievementsPanel.tsx", "utf8")
    expect(achievements).not.toContain(
      '<p className="achievements-intro" role={STATUS}>',
    )
  })

  it("aviso de sobrescrever save no novo jogo não nasce preenchido (Agente 3)", () => {
    // O aviso (novo jogo sobrescreve o slot) nascia já preenchido
    // dentro do ramo confirmingNew — live region que nasce
    // preenchida não é anunciada e o foco vai direto ao Voltar,
    // então quem usa leitor de tela confirmava sem ouvir o aviso.
    // A região fica montada vazia no título (fora do fluxo via
    // :empty) e o texto que chega anuncia.
    const noop = () => {}
    const title = renderToStaticMarkup(
      createElement(TitleScreen, {
        gamepadHint: "",
        save: null,
        slots: emptySaveSlots(),
        onSelectSlot: noop,
        onRenameSlot: noop,
        onContinue: noop,
        confirmingNew: false,
        onConfirmingNewChange: noop,
        difficulty: "historia",
        onDifficultyChange: noop,
        onNewGame: noop,
        onSettings: noop,
      }),
    )
    expect(title).toContain('<p class="game-menu-warning" role="alert" id="new-game-warning"></p>')
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".game-menu-warning:empty")
  })

  it("toast de verbete novo não nasce preenchido (Agente 3)", () => {
    // Sem verbete o toast retornava null e, ao chegar o primeiro,
    // a live region do rótulo nascia já com o texto — região que
    // nasce preenchida não é anunciada, como nos feedbacks.
    // Contêiner e rótulo ficam montados vazios (caixa fora do
    // fluxo via :has no CSS, sem botão focável) e o rótulo que
    // chega anuncia.
    const noop = () => {}
    const empty = renderToStaticMarkup(
      createElement(CodexToast, {
        queue: [],
        onOpenCodex: noop,
        onDismiss: noop,
      }),
    )
    expect(empty).toContain(
      '<span class="codex-toast-label" id="codex-toast-label" role="status"></span>',
    )
    expect(empty).not.toContain("<button")
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".codex-toast:has(> .codex-toast-label:empty)")
  })

  it("alerta de controle desconectado não nasce preenchido (Agente 3)", () => {
    // O aviso só renderizava com hudOpen && warning: ao
    // desconectar, a live region do alerta nascia já com o texto
    // — região que nasce preenchida não é anunciada, como nos
    // feedbacks. Contêiner e alerta ficam montados vazios (caixa
    // fora do fluxo via :has no CSS enquanto não há botão) e o
    // texto que chega anuncia; o botão de dispensar segue só com
    // o HUD aberto, sem focável atrás de overlay.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      '<span role={ALERT}>{controllerPresence.warning && tt("hud.controllerDisconnected")}</span>',
    )
    // A régua hudOpen && warning sobra uma vez só: a do botão.
    expect(page.split("{hudOpen && controllerPresence.warning && ("))
      .toHaveLength(2)
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".controller-warning:not(:has(> button))")
  })

  it("erro de cena não nasce preenchido (Agente 3)", () => {
    // O SceneError trocava a cena por <p role=alert> já com o
    // texto — live region que nasce preenchida não é anunciada,
    // como nos feedbacks, e quem usa leitor de tela ficava sem
    // saber que a cena caiu. O alerta (Feedback) fica montado
    // vazio ao lado da cena, fora do fluxo via :empty, e o texto
    // que chega anuncia; a cena segue fora do DOM após a falha.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).not.toContain("<p role={ALERT}>")
    expect(page).toContain(
      '<Feedback>{failed && t(this.props.locale, "page.sceneError")}</Feedback>',
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".game-menu-warning:empty")
  })

  it("busca sem resultado anuncia (Agente 3)", () => {
    // A mensagem de lista vazia do códice/diário só montava
    // quando a busca zerava os itens — sem live region, quem usa
    // leitor de tela digitava e não sabia que nada restou. A
    // região (role=status) fica montada junto da lista: com
    // resultado carrega a contagem só p/ leitor e zerou, a
    // mensagem visível que chega anuncia.
    const props = { label: "Verbetes", empty: "Nenhum verbete." }
    const full = renderToStaticMarkup(
      createElement(EntryList, {
        ...props,
        items: [{ id: "a", title: "A", note: "nota", active: true, onClick: () => {} }],
      }),
    )
    expect(full).toContain('<li class="entry-list-count" role="status">1 resultado</li>')
    const empty = renderToStaticMarkup(
      createElement(EntryList, { ...props, items: [] }),
    )
    expect(empty).toContain(
      '<li class="game-card-note" role="status">Nenhum verbete.</li>',
    )
  })

  it("remapeamento devolve o foco ao vínculo (Agente 3)", () => {
    // Abrir a captura desabilita o botão focado (foco cai no
    // corpo) e desvincular/resetar desmonta o botão clicado:
    // ao terminar, nada devolvia o foco e quem joga no
    // controle/teclado recomeçava a navegação do zero. O alvo
    // fica guardado e o botão do vínculo remonta com autoFocus
    // quando a captura acaba (chave muda só nesse momento).
    const html = renderToStaticMarkup(
      createElement(RemapButton, { autoFocus: true, onClick: () => {}, children: "E" }),
    )
    expect(html).toContain('<button class="remap-binding" autofocus="">E</button>')
    const panel = readFileSync("src/ui/InputRemapPanel.tsx", "utf8")
    expect(panel).toContain("autoFocus={focusBack}")
    expect(panel).toContain("key={focusBack ? `${device}-back` : device}")
  })

  it("captura de remapeamento desabilita câmera e Voltar (Agente 3)", () => {
    // Os botões de vínculo/reset desabilitavam na captura, mas
    // sliders/checks da câmera e o Voltar seguiam clicáveis:
    // clique durante a captura de teclado virava binding
    // MouseLeft e ainda acionava o controle/fecha o painel.
    const range = renderToStaticMarkup(
      createElement(SettingsRange, {
        label: "Sensibilidade: 1,00×", min: 0.2, max: 2, step: 0.05,
        value: 1, disabled: true, onChange: () => {},
      }),
    )
    expect(range).toContain('type="range" min="0.2" max="2" step="0.05" disabled=""')
    const check = renderToStaticMarkup(
      createElement(SettingsCheck, {
        checked: false, disabled: true, onChange: () => {}, children: "Inverter",
      }),
    )
    expect(check).toContain('type="checkbox" disabled=""')
    const shell = renderToStaticMarkup(
      createElement(PanelShell, {
        label: "Controles", title: "Controles", backLabel: "Voltar",
        backDisabled: true, onClose: () => {}, children: null,
      }),
    )
    expect(shell).toContain('<button class="game-menu-item" autofocus="" disabled="">Voltar</button>')
    const panel = readFileSync("src/ui/InputRemapPanel.tsx", "utf8")
    expect(panel).toContain("backDisabled={capturing}")
    expect(panel.match(/disabled=\{capturing\}/g)?.length).toBeGreaterThanOrEqual(7)
  })
})

describe("nota das configurações fora do label (Agente 3)", () => {
  it("nota longa não entra no nome acessível de select/range", () => {
    // A nota morava dentro do <label> do select de idioma e do
    // range de sensibilidade: o nome acessível do controle era
    // rótulo + nota inteira, relida a cada foco. A nota segue
    // visível, fora do label, como a do checkbox.
    const html = renderToStaticMarkup(
      createElement(SettingsPanel, {
        settings: DEFAULT_SETTINGS,
        onChange: () => {},
        onClose: () => {},
        remapOpen: false,
        onRemapOpenChange: () => {},
      }),
    )
    const labels = [...html.matchAll(/<label[^>]*>(.*?)<\/label>/g)].map(m => m[1])
    const withControl = labels.filter(label => /<select|<input type="range"/.test(label))
    expect(withControl.length).toBeGreaterThan(2)
    for (const label of withControl)
      expect(label).not.toContain("game-card-note")
    expect(html).toContain("Casca, HUD, diário e códice neste idioma.")
    expect(html).toContain("Aplicada à câmera ao voltar ao jogo")
    // Fora do label a nota não entra no nome, mas sem
    // aria-describedby ela também não era descrição: quem usa
    // leitor de tela focava o controle e nunca ouvia a nota
    // (idioma parcial, sensibilidade, legendas, modo dev).
    for (const note of [
      "languagePartial", "sensitivityNote",
      "soundCaptionsNote", "constructionModeNote",
    ]) {
      expect(html).toContain(`aria-describedby="${note}"`)
      expect(html).toContain(`id="${note}"`)
    }
    // Foco visível também nas abas da planta e no dispensar do
    // aviso de controle (cursor de gamepad/teclado).
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".plan-tab:focus-visible")
    expect(css).toContain(".controller-warning button:focus-visible")
  })
})

describe("movimento reduzido do sistema (Agente 3)", () => {
  it("prefers-reduced-motion desliga animação da casca, não só a barra", () => {
    // A preferência do sistema só desligava a transição da barra
    // de carregamento: o toast do códice seguia deslizando
    // (codex-toast-in) p/ quem pediu menos movimento no SO, sem
    // ligar a opção nas configurações do jogo.
    const css = readFileSync("src/styles.css", "utf8")
    const media = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"))
    const block = media.slice(0, media.indexOf("\n}\n"))
    expect(block).toContain(".app-shell *")
    expect(block).toContain("animation: none !important")
    expect(block).toContain("transition: none !important")
  })
})

describe("cores forçadas do sistema (Agente 3)", () => {
  it("seleção e barras não dependem só de fundo/sombra", () => {
    // Em forced-colors (alto contraste do Windows) o navegador
    // troca fundos e apaga sombras: slot/categoria/tarefa
    // selecionados, ronda atual e conquista alcançada perdiam a
    // marca visual, e o preenchimento das barras sumia. A marca
    // vira contorno Highlight (cor do sistema, preservada) e o
    // preenchimento, Highlight — sem forçar a paleta do jogo.
    const css = readFileSync("src/styles.css", "utf8")
    const media = css.slice(css.indexOf("@media (forced-colors: active)"))
    expect(media).toContain('[aria-pressed="true"]')
    expect(media).toContain('[aria-current="true"]')
    expect(media).toContain(".voyage-round-atual")
    expect(media).toContain(".achievements-reached")
    expect(media).toContain("outline: 2px solid Highlight")
    expect(media).toContain(".game-loading-fill")
    expect(media).toContain(".work-bar span")
    expect(media).toContain("background: Highlight")
    expect(media).toContain(".plan-cell.selected")
    expect(media).toContain("stroke: Highlight")
  })
})

describe("esquema de cor do sistema (Agente 3)", () => {
  it("controles nativos nascem escuros como a casca", () => {
    // A casca é escura, mas sem color-scheme o navegador desenha
    // lista do select, scrollbar dos painéis e checkbox/range no
    // esquema claro do sistema — bloco claro sobre a UI escura.
    const css = readFileSync("src/styles.css", "utf8")
    const root = css.slice(css.indexOf(":root {"))
    expect(root.slice(0, root.indexOf("}"))).toContain("color-scheme: dark")
  })
})

describe("lista rotulada sem marcador (Agente 3)", () => {
  it("role=list devolve a semântica que list-style:none apaga", () => {
    // .codex-list/.voyage-rounds são list-style:none: no
    // Safari/VoiceOver isso apaga a semântica de lista, e o
    // aria-label do <ul> (verbetes/páginas, rondas do dia) e a
    // contagem de itens sumiam p/ quem usa leitor de tela.
    const list = renderToStaticMarkup(
      createElement(EntryList, { label: "Verbetes", items: [], empty: "vazio" }),
    )
    expect(list).toContain('<ul class="codex-list" role="list" aria-label="Verbetes">')
    const voyage = renderToStaticMarkup(
      createElement(VoyageHud, {
        voyageDay: 100,
        foodDays: 10,
        ration: "normal" as const,
        round: "amanhecer" as const,
        raven: "nao-enviado" as const,
        doveSends: [],
      }),
    )
    expect(voyage).toContain('<ul class="voyage-rounds" role="list" aria-label="Rondas do dia">')
    // As demais listas sem marcador (embarque, ordens, estoque,
    // obra, planta, conquistas, escolha de save, cuidado/família
    // da viagem) perdiam a contagem do mesmo jeito.
    const embark = renderToStaticMarkup(
      createElement(EmbarkHud, {
        summary: {
          decks: [], totalGroups: 162, embarkedGroups: 0,
          remainingGroups: 162, readyGroups: 0, totalUnits: 1092,
          embarkedUnits: 0, remainingUnits: 1092, next: null,
          waiting: { aguardando_porta: 0, aguardando_rampa: 0, aguardando_recinto: 0 },
        },
      }),
    )
    expect(embark).toContain('<ul class="embark-decks" role="list" aria-label="Por pavimento">')
    // Recibo da ronda: marcador visível, mas role=status no <ul>
    // apagava a semântica de lista (li órfão). Live region fora,
    // lista dentro: anuncia as linhas e mantém a contagem.
    const receipt = renderToStaticMarkup(
      createElement(VoyageHud, {
        voyageDay: 100,
        foodDays: 10,
        ration: "normal" as const,
        round: "amanhecer" as const,
        raven: "nao-enviado" as const,
        doveSends: [],
        inside: {
          round: "amanhecer" as const, canPerform: true, capacity: 4,
          classes: [], attention: 0, family: [], nextVigilId: null,
          compostKey: "inside.compost.ok" as const,
          carnivoreKey: "inside.carnivore.ok" as const,
        },
        roundReceipt: ["Ronda cumprida."],
      }),
    )
    expect(receipt).toContain(
      '<div role="status"><ul class="inside-receipt" role="list" aria-label="Recibo da ronda"><li>Ronda cumprida.</li></ul></div>',
    )
    for (const file of [
      "OrdersPanel", "StockPanel", "WorkPanel", "ArkPlanPanel",
      "AchievementsPanel", "SaveChoicePanel", "VoyageHud",
    ]) {
      const src = readFileSync(`src/ui/${file}.tsx`, "utf8")
      // <ul> cru só onde o marcador segue visível (recibo/resumo);
      // lista sem marcador passa pelo List da casca (role=list).
      expect(src).not.toMatch(
        /<ul className="(orders-list|stock-lines|work-stages|work-focus|plan-list|plan-legend|achievements-list|achievements-stats|save-choice-list|inside-care|inside-family)">/,
      )
    }
  })
})

describe("decimal no idioma da casca (Agente 3)", () => {
  it("sensibilidade e zona morta usam vírgula em PT, ponto em EN", () => {
    // toFixed(2) sempre usa ponto: em PT-BR o rótulo dizia
    // "1.00×" (e o aria-valuetext idem), contra o "1,25" das
    // opções de qualidade no mesmo painel. Número exibido passa
    // pelo formatNumber do idioma, com as duas casas fixas.
    const html = renderToStaticMarkup(
      createElement(SettingsPanel, {
        settings: DEFAULT_SETTINGS,
        onChange: () => {},
        onClose: () => {},
        remapOpen: false,
        onRemapOpenChange: () => {},
      }),
    )
    expect(html).toContain("Sensibilidade da câmera: 1,00×")
    expect(html).toContain('aria-valuetext="1,00×"')
    expect(html).not.toContain("1.00×")
    // Câmera do remapeamento (sensibilidades/zona morta) idem:
    // nenhum toFixed sobra nos dois painéis.
    for (const file of ["GameShell", "InputRemapPanel"]) {
      const src = readFileSync(`src/ui/${file}.tsx`, "utf8")
      expect(src).not.toContain(".toFixed(")
    }
  })
})

describe("estado dito uma vez só (Agente 3)", () => {
  it("marca da conquista e ronda atual não repetem o texto ao lado", () => {
    // A marca ✓/· tinha role=img + aria-label "alcançada/ainda
    // não alcançada", mas a nota à direita da mesma linha já diz
    // "alcançada"/"a caminho" em texto — o leitor ouvia o estado
    // duas vezes por conquista. Marca vira decorativa (como a
    // amostra de cor da planta); quem diz é o texto.
    const achievements = renderToStaticMarkup(
      createElement(AchievementsPanel, {
        reachedIds: ["mundo_antes_das_aguas"],
        stats: {},
        definitions: null,
        onClose: () => {},
      }),
    )
    expect(achievements).toContain(
      '<span class="achievements-mark" aria-hidden="true">✓</span>',
    )
    expect(achievements).not.toContain('role="img"')
    expect(achievements).not.toContain('aria-label="alcançada"')
    expect(achievements).not.toContain('aria-label="ainda não alcançada"')
    // O estado segue dito, uma vez, no texto da linha.
    expect(achievements).toContain(">alcançada</span>")
    expect(achievements).toContain(">a caminho</span>")
    // Ronda atual idem: aria-current no <li> + estado "atual" em
    // texto na mesma linha anunciava "atual" duas vezes.
    const voyage = renderToStaticMarkup(
      createElement(VoyageHud, {
        voyageDay: 100,
        foodDays: 10,
        ration: "normal" as const,
        round: "amanhecer" as const,
        raven: "nao-enviado" as const,
        doveSends: [],
      }),
    )
    expect(voyage).not.toContain("aria-current")
    expect(voyage).toContain(
      '<span class="voyage-round-state">atual</span>',
    )
  })

  it("abas de pavimento da planta têm nome próprio, não o do painel", () => {
    // O grupo dos botões de pavimento reusava o aria-label do
    // diálogo ("Planta da arca por pavimento"): ao tabular até as
    // abas, o leitor repetia o nome do painel inteiro em vez de
    // dizer o que o grupo escolhe. Grupo ganha nome próprio, como
    // as categorias do códice e os atos do diário; o nome do
    // diálogo segue uma vez só.
    const plan = summarizeArkPlan(createGame())
    const html = renderToStaticMarkup(
      createElement(ArkPlanPanel, { plan, locale: "pt-BR", onClose: () => {} }),
    )
    expect(html).toContain(
      '<div class="plan-deck-tabs category-cycle" role="group" aria-label="Pavimento mostrado na planta">',
    )
    expect(html.split('aria-label="Planta da arca por pavimento"')).toHaveLength(2)
    const en = renderToStaticMarkup(
      createElement(ArkPlanPanel, { plan, locale: "en-US", onClose: () => {} }),
    )
    expect(en).toContain('aria-label="Deck shown on the plan"')
    expect(en.split('aria-label="Plan of the ark by deck"')).toHaveLength(2)
  })

  it("grupos de escolha têm nome; o da viagem não repete o diálogo", () => {
    // Dificuldade (título) e prioridades da ronda são botões de
    // alternância sem grupo nomeado — tabular direto a um deles
    // não dizia o que a escolha decide, ao contrário de slots,
    // categorias e abas da planta. E o contêiner da viagem era
    // grupo com o mesmo nome do diálogo que já a contém
    // ("Estado da viagem"): nome dito em dobro ao entrar.
    const noop = () => {}
    const title = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(TitleScreen, {
        locale,
        gamepadHint: "",
        save: null,
        slots: emptySaveSlots(),
        onSelectSlot: noop,
        onRenameSlot: noop,
        onContinue: noop,
        confirmingNew: true,
        onConfirmingNewChange: noop,
        difficulty: "historia" as const,
        onDifficultyChange: noop,
        onNewGame: noop,
        onSettings: noop,
      }),
    )
    expect(title("pt-BR")).toContain(
      '<div class="game-menu" role="group" aria-label="Modo de jogo">',
    )
    expect(title("en-US")).toContain('aria-label="Game mode"')
    const voyage = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(VoyageHud, {
        locale,
        voyageDay: 100,
        foodDays: 10,
        ration: "normal" as const,
        round: "amanhecer" as const,
        raven: "nao-enviado" as const,
        doveSends: [],
        inside: {
          round: "amanhecer" as const, canPerform: true, capacity: 4,
          classes: [], attention: 0, family: [], nextVigilId: null,
          compostKey: "inside.compost.ok" as const,
          carnivoreKey: "inside.carnivore.ok" as const,
        },
        onPerformRound: noop,
      }),
    )
    expect(voyage("pt-BR")).toContain(
      '<div class="inside-tasks" role="group" aria-label="Prioridades da ronda">',
    )
    expect(voyage("en-US")).toContain('aria-label="Round priorities"')
    expect(voyage("pt-BR")).toContain('<div class="voyage-hud">')
    expect(voyage("pt-BR")).not.toContain('aria-label="Estado da viagem"')
    expect(voyage("en-US")).not.toContain('aria-label="State of the voyage"')
  })

  it("lista rolável de conquistas recebe foco de teclado", () => {
    // A lista de conquistas rola (max-height + overflow) mas não
    // tem nenhum focável dentro: quem navega só no teclado não
    // alcançava as conquistas abaixo da dobra (o cartão rola,
    // a lista interna não). Lista rolável ganha tabIndex e nome
    // próprio; a de estatísticas, que não rola, segue sem parada
    // de Tab. Foco visível como nos demais controles do painel.
    const panel = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(AchievementsPanel, {
        locale,
        reachedIds: [],
        stats: {},
        definitions: null,
        onClose: () => {},
      }),
    )
    expect(panel("pt-BR")).toContain(
      '<ul class="achievements-list" role="list" aria-label="Marcos da partida" tabindex="0">',
    )
    expect(panel("en-US")).toContain(
      '<ul class="achievements-list" role="list" aria-label="Milestones of this run" tabindex="0">',
    )
    expect(panel("pt-BR")).toContain(
      '<ul class="achievements-stats" role="list" aria-label="Estatísticas da partida">',
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".achievements-list:focus-visible")
  })

  it("fora do modo construção o objetivo é explorar a arca finalizada", () => {
    // A cena padrão mostra a arca finalizada e não executa a
    // obra, mas o HUD recebia o objetivo da partida ("Preparar
    // o canteiro… Obra 0%") como se a construção estivesse em
    // curso. O objetivo da obra só aparece com o modo ligado.
    const obra = "Preparar o canteiro: erguer os berços temporários."
    expect(objectiveForMode(false, obra, "pt-BR")).toContain(
      "Explore a arca finalizada",
    )
    expect(objectiveForMode(false, obra, "en-US")).toContain(
      "Explore the finished ark",
    )
    expect(objectiveForMode(true, obra, "pt-BR")).toBe(obra)
  })

  it("painéis de ação da pausa só existem no modo construção", () => {
    // Fora do modo construção a cena mostra a arca finalizada e
    // não avança a partida, mas a pausa oferecia Ordens/Estoque/
    // Obra/Viagem e as ações executavam no núcleo sem a cena
    // acompanhar. Os quatro são os únicos que passam por
    // panelIf na página; a guarda do modo mora nele.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("constructionMode && available")
    // Abridores uma vez só (pausa e selo do HUD reusam): os
    // quatro nascem do panelIf, nenhum abre direto.
    for (const panel of ["PANEL_ORDERS", "PANEL_VOYAGE", "PANEL_STOCK", "PANEL_WORK"]) {
      expect(page).toContain(`, ${panel})`)
    }
  })

  it("diálogo com nome igual ao título aponta p/ o próprio h2", () => {
    // Configurações/ordens/estoque/obra/créditos/códice/diário:
    // aria-label do diálogo e h2 diziam o mesmo texto — o leitor
    // anunciava o nome do painel e relia o título igual em
    // seguida. Nome igual ao título vira aria-labelledby p/ o
    // h2 (nome acessível idêntico, sem duplicar); nome diferente
    // do título (planta, pausa, escolha de save) segue aria-label.
    const settings = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(SettingsPanel, {
        settings: { ...DEFAULT_SETTINGS, language: locale },
        onChange: () => {},
        onClose: () => {},
        remapOpen: false,
        onRemapOpenChange: () => {},
      }),
    )
    expect(settings("pt-BR")).toContain('aria-labelledby="panel-title"')
    expect(settings("pt-BR")).toContain(
      '<h2 class="game-card-title" id="panel-title">Configurações</h2>',
    )
    expect(settings("pt-BR")).not.toContain('aria-label="Configurações"')
    expect(settings("en-US")).toContain('aria-labelledby="panel-title"')
    expect(settings("en-US")).not.toContain('aria-label="Settings"')
    const plan = renderToStaticMarkup(
      createElement(PanelShell, {
        prefix: "plan", locale: "pt-BR", onClose: () => {},
        children: "conteúdo",
      }),
    )
    expect(plan).toContain('aria-label="Planta da arca por pavimento"')
    expect(plan).not.toContain("aria-labelledby")
  })
})

describe("nota de modo das conquistas (Agente 3)", () => {
  it("fora do modo construção, \"a caminho\" não promete história andando", () => {
    // A conquista não alcançada diz "a caminho", mas fora do modo
    // construção — o padrão que o dono joga — a cena mostra a arca
    // finalizada e não avança a história: sem a nota de modo (como
    // diário e códice já têm), o painel prometia um avanço que a
    // exploração não executa.
    expect(t("pt-BR", "achievementsMode.note")).toContain(
      "fora do modo construção",
    )
    expect(t("pt-BR", "achievementsMode.noteConstruction")).toContain(
      "no modo construção",
    )
    expect(t("en-US", "achievementsMode.note")).toContain(
      "outside construction mode",
    )
    expect(t("en-US", "achievementsMode.noteConstruction")).toContain(
      "in construction mode",
    )
    const panel = readFileSync("src/ui/AchievementsPanel.tsx", "utf8")
    expect(panel).toContain("{note && <CardNote>{note}</CardNote>}")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("note={modeNote(PANEL_ACHIEVEMENTS)}")
  })

  it("créditos roláveis recebem foco de teclado/controle", () => {
    // Créditos é texto longo sem nenhum focável dentro: só o
    // Voltar, no fim do cartão rolável. Quem joga no controle
    // (Deck) abria já no fim (autoFocus rola p/ o Voltar) e o
    // d-pad circulava no único botão — o topo era inalcançável.
    // Como a lista de conquistas: região rolável focável com
    // nome, no seletor do gamepad/Tab, cima/baixo rolam nela.
    const panel = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(CreditsPanel, { locale, onClose: () => {} }),
    )
    expect(panel("pt-BR")).toContain(
      '<section class="credits-scroll" tabindex="0" aria-label="Texto dos créditos">',
    )
    expect(panel("en-US")).toContain(
      '<section class="credits-scroll" tabindex="0" aria-label="Credits text">',
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".credits-scroll { max-height: 52vh; overflow-y: auto;")
    expect(css).toContain(".credits-scroll:focus-visible")
    const hook = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(hook).toContain("game-overlay .credits-scroll")
  })

  it("detalhe do códice/diário rolável recebe foco de teclado/controle", () => {
    // O detalhe é texto longo sem focável dentro, ao lado da lista
    // rolável: no controle o d-pad circulava pelos verbetes/páginas
    // e saltava p/ o Voltar no fim do cartão — o meio do verbete
    // longo era inalcançável (créditos/conquistas já tinham a
    // região focável; o detalhe, não). Região rolável focável com
    // o nome do verbete/página, no seletor do gamepad/Tab; cima/baixo
    // rolam nela (scrollFocused genérico) e só saem na borda.
    const codex = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(CodexPanel, {
        profile: emptyCodexProfile(),
        onOpenEntry: () => {},
        onClose: () => {},
        locale,
      }),
    )
    expect(codex("pt-BR")).toContain(
      '<article class="codex-detail" tabindex="0" aria-label="Códice">',
    )
    expect(codex("en-US")).toContain(
      '<article class="codex-detail" tabindex="0" aria-label="Codex">',
    )
    const journal = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(JournalPanel, { reachedBeat: 19, onClose: () => {}, locale }),
    )
    // Nome da região é o próprio h3 da página aberta
    // (aria-labelledby), sem aria-label duplicando o título.
    for (const locale of ["pt-BR", "en-US"] as const) {
      expect(journal(locale)).toContain(
        '<article class="codex-detail journal-detail" tabindex="0" aria-labelledby="detail-title">',
      )
    }
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".codex-detail { min-height: 180px; max-height: 46vh; overflow-y: auto;")
    expect(css).toContain(".codex-detail:focus-visible")
    const hook = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(hook).toContain("game-overlay .codex-detail")
  })

  it("resumo da obra rolável recebe foco de teclado/controle", () => {
    // Etapas + módulos em foco são texto longo sem focável dentro;
    // os únicos botões (trabalho do Noé e Voltar) moram no fim do
    // cartão rolável. Quem joga no controle abria já no fim
    // (autoFocus rola p/ o Voltar) e o d-pad circulava pelos
    // botões de baixo — nota, total e etapas eram inalcançáveis
    // (créditos/detalhe já tinham a região focável; a obra, não).
    // Região rolável focável com o nome do painel, no seletor do
    // gamepad/Tab; cima/baixo rolam nela e só saem na borda.
    const summary = summarizeWork(createGame())!
    const panel = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(WorkPanel, { summary, locale, onClose: () => {} }),
    )
    expect(panel("pt-BR")).toContain(
      '<section class="work-scroll" tabindex="0" aria-label="Etapas e foco">',
    )
    expect(panel("en-US")).toContain(
      '<section class="work-scroll" tabindex="0" aria-label="Stages and focus">',
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".work-scroll { max-height: 52vh; overflow-y: auto;")
    expect(css).toContain(".work-scroll:focus-visible")
    const hook = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(hook).toContain("game-overlay .work-scroll")
  })

  it("listas da planta roláveis recebem foco de teclado/controle", () => {
    // As listas da planta (sem recinto/sem posição/sem âncora) são
    // texto longo sem focável dentro, entre as células e o Voltar
    // no fim do cartão rolável: no controle o foco saltava do
    // Voltar p/ as células e o meio da lista era inalcançável
    // (obra/créditos/detalhe já tinham a região focável; a planta,
    // não). Lista rolável focável com o título da seção, no
    // seletor do gamepad/Tab; cima/baixo rolam nela e só saem na
    // borda (scrollFocused genérico).
    const plan = summarizeArkPlan(createGame())
    const panel = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(ArkPlanPanel, { plan, locale, onClose: () => {} }),
    )
    expect(panel("pt-BR")).toMatch(
      /<ul class="plan-list plan-scroll" role="list" aria-label="Acessos e depósitos sem âncora \(\d+\)" tabindex="0">/,
    )
    expect(panel("en-US")).toMatch(
      /<ul class="plan-list plan-scroll" role="list" aria-label="[^"]+" tabindex="0">/,
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".plan-scroll { max-height: 32vh; overflow-y: auto;")
    expect(css).toContain(".plan-scroll:focus-visible")
    const hook = readFileSync("src/ui/useGamepadNavigation.ts", "utf8")
    expect(hook).toContain("game-overlay .plan-scroll")
  })
})

describe("listas restantes têm nome (Agente 3)", () => {
  it("estatísticas, legenda, embarque, estoque, obra, viagem e save nomeiam a lista", () => {
    // Ordens/conquistas/planta já nomeiam a lista principal; as
    // demais (estatísticas, legenda da planta, pavimentos do
    // embarque, linhas do estoque, etapas/foco da obra, cuidado/
    // família do ano dentro, candidatos da escolha de save) eram
    // lista sem nome: navegar por listas no leitor de tela caía
    // nelas sem dizer o que são. Nome é o título da seção/painel
    // que já existe, PT/EN; recibo da ronda segue sem nome — é
    // live region anunciada, não lista de navegação.
    const achievements = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(AchievementsPanel, {
        locale, reachedIds: [], stats: {}, definitions: null, onClose: () => {},
      }),
    )
    expect(achievements("pt-BR")).toContain(
      '<ul class="achievements-stats" role="list" aria-label="Estatísticas da partida">',
    )
    expect(achievements("en-US")).toContain(
      '<ul class="achievements-stats" role="list" aria-label="Stats for this run">',
    )
    const plan = summarizeArkPlan(createGame())
    const planHtml = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(ArkPlanPanel, { plan, locale, onClose: () => {} }),
    )
    expect(planHtml("pt-BR")).toContain(
      '<ul class="plan-legend" role="list" aria-label="Legenda">',
    )
    expect(planHtml("en-US")).toContain(
      '<ul class="plan-legend" role="list" aria-label="Legend">',
    )
    const embark = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(EmbarkHud, {
        locale,
        summary: {
          decks: [], totalGroups: 162, embarkedGroups: 0,
          remainingGroups: 162, readyGroups: 0, totalUnits: 1092,
          embarkedUnits: 0, remainingUnits: 1092, next: null,
          waiting: { aguardando_porta: 0, aguardando_rampa: 0, aguardando_recinto: 0 },
        },
      }),
    )
    expect(embark("pt-BR")).toContain(
      '<ul class="embark-decks" role="list" aria-label="Por pavimento">',
    )
    expect(embark("en-US")).toContain(
      '<ul class="embark-decks" role="list" aria-label="By deck">',
    )
    const stock = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(StockPanel, {
        locale,
        summary: {
          woodStock: 0, pitchStock: 0, woodCarrying: 0, pitchCarrying: 0,
          foodDays: 0, minFoodDays: 180, foodMissingDays: 180,
          foodReadyToSeal: false, signal: "vazia" as const, season: null,
          blockers: [], gatherOptions: [],
        },
        onGatherFood: () => {}, onClose: () => {},
      }),
    )
    expect(stock("pt-BR")).toContain(
      '<ul class="stock-lines" role="list" aria-label="Madeira e betume">',
    )
    expect(stock("en-US")).toContain(
      '<ul class="stock-lines" role="list" aria-label="Wood and pitch">',
    )
    const work = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(WorkPanel, {
        summary: summarizeWork(createGame())!, locale, onClose: () => {},
      }),
    )
    expect(work("pt-BR")).toContain(
      '<ul class="work-stages" role="list" aria-label="Etapas da obra">',
    )
    expect(work("en-US")).toContain(
      '<ul class="work-stages" role="list" aria-label="Stages of the work">',
    )
    const voyage = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(VoyageHud, {
        locale, voyageDay: 100, foodDays: 10, ration: "normal" as const,
        round: "amanhecer" as const, raven: "nao-enviado" as const, doveSends: [],
        inside: {
          round: "amanhecer" as const, canPerform: true, capacity: 4,
          classes: [], attention: 0, family: [], nextVigilId: null,
          compostKey: "inside.compost.ok" as const,
          carnivoreKey: "inside.carnivore.ok" as const,
        },
      }),
    )
    expect(voyage("pt-BR")).toContain(
      '<ul class="inside-care" role="list" aria-label="Cuidado por classe">',
    )
    expect(voyage("pt-BR")).toContain(
      '<ul class="inside-family" role="list" aria-label="Descanso da família">',
    )
    expect(voyage("en-US")).toContain(
      '<ul class="inside-care" role="list" aria-label="Care by class">',
    )
    expect(voyage("en-US")).toContain(
      '<ul class="inside-family" role="list" aria-label="Family rest">',
    )
    const choice = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(SaveChoicePanel, {
        locale, busyKey: null, confirming: null,
        onConfirmingChange: () => {}, error: null, notice: null,
        onResolve: () => {}, onDismiss: () => {},
        inspections: [{
          slot: "save.json", status: "conflito", needsChoice: true,
          summary: null, localBackupCount: null,
          candidates: [{ id: "a", origin: "atual", sizeBytes: 1, summary: null }],
        }],
      }),
    )
    expect(choice("pt-BR")).toContain(
      '<ul class="save-choice-list" role="list" aria-label="Versões em conflito · Arquivo: save.json">',
    )
    expect(choice("en-US")).toContain(
      '<ul class="save-choice-list" role="list" aria-label="Conflicting versions · File: save.json">',
    )
    // Resumo de cada candidato também: era <ul> cru, fora do List
    // da casca, e a guarda abaixo não o enxergava — navegar por
    // listas caía num resumo sem dizer de qual versão ele é.
    // Nome é a origem do candidato, que já encabeça o cartão.
    expect(choice("pt-BR")).toContain(
      '<ul class="save-choice-summary" role="list" aria-label="Versão atual neste computador">',
    )
    expect(choice("en-US")).toContain(
      '<ul class="save-choice-summary" role="list" aria-label="Current version on this computer">',
    )
    // Nenhuma lista da casca sem nome, fora o recibo (live region).
    for (const file of [
      "AchievementsPanel", "ArkPlanPanel", "EmbarkHud", "StockPanel",
      "WorkPanel", "VoyageHud", "SaveChoicePanel", "OrdersPanel",
    ]) {
      const src = readFileSync(`src/ui/${file}.tsx`, "utf8")
      // <ul> cru escapa da guarda do List (foi o resumo do save).
      expect(src, file).not.toMatch(/<ul className=/)
      for (const match of src.matchAll(/<List c="([^"]+)"([^>]*)>/g)) {
        if (match[1] === "inside-receipt") continue
        expect(match[2], `${file}: ${match[1]}`).toContain("label=")
      }
    }
  })
})

describe("seções restantes são títulos (Agente 3)", () => {
  it("configurações e ordens: nenhuma seção fora da navegação por títulos", () => {
    // Áudio/acessibilidade/desenvolvimento e escambo/transporte já
    // eram h3, mas o grupo inicial das configurações (idioma/
    // qualidade/sensibilidade) não tinha título, o botão de
    // controles morava sob "Desenvolvimento" e, nas ordens, a
    // ajuda do vizinho era só um <strong> e a lista principal dos
    // sete ajudantes não tinha título — navegar por headings no
    // leitor de tela saltava essas seções (e controles parecia
    // opção de desenvolvimento).
    const settings = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(SettingsPanel, {
        settings: { ...DEFAULT_SETTINGS, language: locale },
        onChange: () => {},
        onClose: () => {},
        remapOpen: false,
        onRemapOpenChange: () => {},
      }),
    )
    const pt = settings("pt-BR")
    expect(pt).toContain('<h3 class="game-settings-subtitle">Geral</h3>')
    expect(pt.indexOf(">Geral</h3>")).toBeLessThan(pt.indexOf("Idioma"))
    expect(pt.indexOf("Controles e remapeamento")).toBeLessThan(
      pt.indexOf(">Áudio</h3>"),
    )
    expect(pt.indexOf(">Desenvolvimento</h3>")).toBeLessThan(
      pt.indexOf("Modo construção (dev)"),
    )
    const en = settings("en-US")
    expect(en).toContain('<h3 class="game-settings-subtitle">General</h3>')
    expect(en.indexOf("Controls and remapping")).toBeLessThan(
      en.indexOf(">Audio</h3>"),
    )
    const orders = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [],
        objective: "Obra",
        locale,
        onOrderChange: () => {},
        onClose: () => {},
        helpOffer: { cost: 2, wood: 10, bitumen: 4, canAccept: true },
        onHelpOffer: () => {},
      }),
    )
    const ordersPt = orders("pt-BR")
    expect(ordersPt).toContain(
      '<h3 class="game-settings-subtitle">Ajuda por um dia</h3>',
    )
    expect(ordersPt).toContain(
      '<h3 class="game-settings-subtitle">Os sete ajudantes</h3>',
    )
    expect(ordersPt.indexOf("Os sete ajudantes")).toBeLessThan(
      ordersPt.indexOf('class="orders-list"'),
    )
    const ordersEn = orders("en-US")
    expect(ordersEn).toContain(
      '<h3 class="game-settings-subtitle">Help for a day</h3>',
    )
    expect(ordersEn).toContain(
      '<h3 class="game-settings-subtitle">The seven helpers</h3>',
    )
  })
})

describe("ações repetidas têm nome próprio (Agente 3)", () => {
  it("escambo, escolha de save e remapeamento dizem de quem é a ação", () => {
    // "Trocar" por vizinho, "Continuar/Confirmar esta versão" por
    // candidato e "Restaurar conjunto"/"padrão" por conjunto/linha
    // eram botões idênticos no nome acessível: navegar por botões
    // no leitor de tela não dizia qual vizinho, versão ou vínculo
    // cada um executa — o contexto morava só no texto ao lado.
    const trade = (id: string, neighborId: string) => ({
      id, neighborId,
      give: { resource: "madeira" as const, amount: 8 },
      receive: { resource: "betume" as const, amount: 6 },
      maxTrades: 3, remaining: 3, minutes: 10, can: true,
    })
    const orders = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [],
        objective: "Obra",
        locale,
        onOrderChange: () => {},
        onClose: () => {},
        trades: [trade("a", "ferreiro"), trade("b", "agricultor")],
        onTrade: () => {},
      }),
    )
    // Corpo do escambo (entrega/restam/minutos) é descrição, não
    // nome, como ajuda/transporte: no aria-label ele era relido
    // inteiro como nome do botão e o rótulo visível ("Trocar")
    // não casava com comando de voz. Nome diz ação + vizinho; a
    // nota ao lado, com id único por oferta, vira a descrição.
    const ordersPt = orders("pt-BR")
    expect(ordersPt).toContain('aria-label="Trocar — Ferreiro"')
    expect(ordersPt).toContain('aria-label="Trocar — Agricultor"')
    expect(ordersPt).toContain('aria-describedby="trade-a"')
    expect(ordersPt).toContain('aria-describedby="trade-b"')
    // E é status: trocar só mudava o "restam N" em silêncio — o
    // foco segue no botão (ou cai quando ele desabilita no fim)
    // e a descrição só é lida ao focar, como a nota da ração.
    // Montada preenchida não anuncia ao abrir; a troca anuncia.
    expect(ordersPt).toContain(
      '<span class="game-menu-note" id="trade-a" role="status">Entregar 8 madeira de gofer por 6 betume · restam 3 · 10 min</span>',
    )
    expect(ordersPt).not.toContain("Ferreiro: Entregar")
    const ordersEn = orders("en-US")
    expect(ordersEn).toContain('aria-label="Trade — Smith"')
    expect(ordersEn).toContain(
      '<span class="game-menu-note" id="trade-a" role="status">Give 8 gopher wood for 6 bitumen · 3 left · 10 min</span>',
    )
    const choice = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(SaveChoicePanel, {
        locale,
        busyKey: null,
        confirming: "save.json:b",
        onConfirmingChange: () => {},
        error: null,
        notice: null,
        onResolve: () => {},
        onDismiss: () => {},
        inspections: [{
          slot: "save.json", status: "conflito", needsChoice: true,
          summary: null, localBackupCount: null,
          candidates: [
            { id: "a", origin: "atual", sizeBytes: 1024, summary: null },
            { id: "b", origin: "backup-local", sizeBytes: 2048, summary: null },
          ],
        }],
      }),
    )
    expect(choice("pt-BR")).toContain(
      'aria-label="Continuar com esta versão: Versão atual neste computador · 1 KB"',
    )
    expect(choice("pt-BR")).toContain(
      'aria-label="Confirmar esta versão: Backup guardado neste computador · 2 KB"',
    )
    expect(choice("en-US")).toContain(
      'aria-label="Continue with this version: Current version on this computer · 1 KB"',
    )
    expect(choice("en-US")).toContain(
      'aria-label="Confirm this version: Backup stored on this computer · 2 KB"',
    )
    // Aviso da confirmação (versão atual fotografada, nada
    // apagado) é a descrição do Confirmar: focar dizia só
    // "Confirmar esta versão: …", sem o que a confirmação faz
    // com as outras cópias — resíduo das notas que explicam a
    // ação. Id único por candidato, como o escambo.
    expect(choice("pt-BR")).toContain(
      'aria-describedby="confirm-save.json:b"',
    )
    expect(choice("pt-BR")).toContain(
      '<p class="save-choice-confirm-text" role="alert" id="confirm-save.json:b">Continuar com esta versão? A versão atual é fotografada antes e as outras cópias seguem em backup — nada é apagado.</p>',
    )
    expect(choice("en-US")).toContain(
      'aria-describedby="confirm-save.json:b"',
    )
    // Remapeamento só renderiza as linhas com a ponte desktop e a
    // vista assíncrona: guarda de fonte p/ os dois botões repetidos.
    const remap = readFileSync("src/ui/InputRemapPanel.tsx", "utf8")
    expect(remap).toContain('ariaLabel={`${tp("resetSet")}: ${inputSetLabel(setName, locale)}`}')
    expect(remap).toContain('ariaLabel={`${tp("default")}: ${name}`}')
  })
})

describe("listas nomeadas pela seção (Agente 3)", () => {
  it("ajudantes e candidatos dizem a seção, não o título do painel", () => {
    // A lista dos sete ajudantes e a de candidatos da escolha de
    // save já tinham nome, mas era o título do painel ("Ordens da
    // família"/"Versões salvas") — o mesmo do diálogo/h2, e na
    // escolha repetido por slot: navegar por listas não dizia em
    // qual seção/slot a lista está, o h3 ao lado dizia outra coisa.
    const orders = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [],
        objective: "Obra",
        locale,
        onOrderChange: () => {},
        onClose: () => {},
      }),
    )
    expect(orders("pt-BR")).toContain(
      '<ul class="orders-list" role="list" aria-label="Os sete ajudantes">',
    )
    expect(orders("en-US")).toContain(
      '<ul class="orders-list" role="list" aria-label="The seven helpers">',
    )
    const choice = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(SaveChoicePanel, {
        locale, busyKey: null, confirming: null,
        onConfirmingChange: () => {}, error: null, notice: null,
        onResolve: () => {}, onDismiss: () => {},
        inspections: [{
          slot: "save.json", status: "conflito", needsChoice: true,
          summary: null, localBackupCount: null,
          candidates: [{ id: "a", origin: "atual", sizeBytes: 1, summary: null }],
        }],
      }),
    )
    expect(choice("pt-BR")).toContain(
      '<ul class="save-choice-list" role="list" aria-label="Versões em conflito · Arquivo: save.json">',
    )
    expect(choice("en-US")).toContain(
      '<ul class="save-choice-list" role="list" aria-label="Conflicting versions · File: save.json">',
    )
  })

  it("detalhe rolável tem o nome do verbete/página aberta", () => {
    // A região rolável do detalhe tinha o nome do painel
    // ("Códice"/"Diário da família") — o mesmo do diálogo/h2:
    // focar a região no controle/leitor de tela não dizia qual
    // verbete/página está aberta, o título morava só no h3 de
    // dentro. Nome agora é o título aberto (bloqueado segue
    // "???"/página não escrita, sem spoiler; sem seleção, o
    // painel). Diário abre na primeira página: prova renderizada
    // PT/EN; códice nasce sem seleção, guarda de fonte.
    const journal = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(JournalPanel, { reachedBeat: 19, onClose: () => {}, locale }),
    )
    // Nome da região é o próprio h3 da página aberta
    // (aria-labelledby), sem aria-label duplicando o título.
    for (const locale of ["pt-BR", "en-US"] as const) {
      expect(journal(locale)).toContain(
        '<article class="codex-detail journal-detail" tabindex="0" aria-labelledby="detail-title">',
      )
    }
    for (const file of ["CodexPanel", "JournalPanel"]) {
      const source = readFileSync(`src/ui/${file}.tsx`, "utf8")
      expect(source).toContain("<Detail label={selected ? undefined : detailTitle}")
      expect(source).not.toContain("<Detail label={title}")
    }
  })

  it("listas e regiões restantes têm o nome da seção, não do painel", () => {
    // Conquistas, etapas da obra, linhas do estoque, texto dos
    // créditos e pavimentos do embarque ainda tinham o nome do
    // painel/HUD — o mesmo do diálogo/h2 ou do selo ao lado:
    // navegar por listas/regiões no leitor de tela não dizia em
    // qual seção estava. O recibo da ronda não tinha nome nenhum.
    // Nome agora é a seção (etapas ganham o h3 que faltava).
    const achievements = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(AchievementsPanel, {
        locale, reachedIds: [], stats: {}, definitions: null,
        onClose: () => {},
      }),
    )
    expect(achievements("pt-BR")).toContain(
      '<ul class="achievements-list" role="list" aria-label="Marcos da partida" tabindex="0">',
    )
    expect(achievements("en-US")).toContain(
      '<ul class="achievements-list" role="list" aria-label="Milestones of this run" tabindex="0">',
    )
    const work = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(WorkPanel, {
        summary: summarizeWork(createGame())!, locale, onClose: () => {},
      }),
    )
    expect(work("pt-BR")).toContain(
      '<section class="work-scroll" tabindex="0" aria-label="Etapas e foco">',
    )
    expect(work("pt-BR")).toContain(
      '<h3 class="work-focus-title">Etapas da obra</h3>',
    )
    expect(work("pt-BR")).toContain(
      '<ul class="work-stages" role="list" aria-label="Etapas da obra">',
    )
    expect(work("en-US")).toContain(
      '<section class="work-scroll" tabindex="0" aria-label="Stages and focus">',
    )
    expect(work("en-US")).toContain(
      '<ul class="work-stages" role="list" aria-label="Stages of the work">',
    )
    const stock = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(StockPanel, {
        locale,
        summary: {
          woodStock: 0, pitchStock: 0, woodCarrying: 0, pitchCarrying: 0,
          foodDays: 0, minFoodDays: 180, foodMissingDays: 180,
          foodReadyToSeal: false, signal: "vazia" as const, season: null,
          blockers: [], gatherOptions: [],
        },
        onGatherFood: () => {}, onClose: () => {},
      }),
    )
    expect(stock("pt-BR")).toContain(
      '<ul class="stock-lines" role="list" aria-label="Madeira e betume">',
    )
    expect(stock("en-US")).toContain(
      '<ul class="stock-lines" role="list" aria-label="Wood and pitch">',
    )
    const credits = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(CreditsPanel, { locale, onClose: () => {} }),
    )
    expect(credits("pt-BR")).toContain(
      '<section class="credits-scroll" tabindex="0" aria-label="Texto dos créditos">',
    )
    expect(credits("en-US")).toContain(
      '<section class="credits-scroll" tabindex="0" aria-label="Credits text">',
    )
    const embark = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(EmbarkHud, {
        locale,
        summary: {
          decks: [], totalGroups: 162, embarkedGroups: 0,
          remainingGroups: 162, readyGroups: 0, totalUnits: 1092,
          embarkedUnits: 0, remainingUnits: 1092, next: null,
          waiting: { aguardando_porta: 0, aguardando_rampa: 0, aguardando_recinto: 0 },
        },
      }),
    )
    expect(embark("pt-BR")).toContain(
      '<ul class="embark-decks" role="list" aria-label="Por pavimento">',
    )
    expect(embark("en-US")).toContain(
      '<ul class="embark-decks" role="list" aria-label="By deck">',
    )
    const receipt = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(VoyageHud, {
        locale, voyageDay: 100, foodDays: 10, ration: "normal" as const,
        round: "amanhecer" as const, raven: "nao-enviado" as const, doveSends: [],
        inside: {
          round: "amanhecer" as const, canPerform: true, capacity: 4,
          classes: [], attention: 0, family: [], nextVigilId: null,
          compostKey: "inside.compost.ok" as const,
          carnivoreKey: "inside.carnivore.ok" as const,
        },
        roundReceipt: ["Ronda cumprida."],
      }),
    )
    expect(receipt("pt-BR")).toContain(
      '<ul class="inside-receipt" role="list" aria-label="Recibo da ronda">',
    )
    expect(receipt("en-US")).toContain(
      '<ul class="inside-receipt" role="list" aria-label="Round receipt">',
    )
  })

  it("nota que explica o controle é a descrição dele (ração/transporte/passagem)", () => {
    // A consequência da ração, o custo/liberação de cada transporte
    // e o relato da passagem moravam só no texto ao lado: focar o
    // controle no leitor de tela dizia o rótulo sem o porquê — e o
    // transporte desabilitado, sem o que falta p/ liberar. Nota
    // vira aria-describedby do controle (como nas configurações).
    const voyage = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(VoyageHud, {
        locale, voyageDay: 100, foodDays: 10, ration: "generosa" as const,
        round: "amanhecer" as const, raven: "nao-enviado" as const,
        doveSends: [], onRationChange: () => {},
      }),
    )
    expect(voyage("pt-BR")).toContain('aria-describedby="ration-note"')
    // E é status: trocar o nível no seletor só mudava a nota em
    // silêncio — o leitor dizia o nível novo sem a consequência
    // (a descrição só é lida ao focar). Montada preenchida não
    // anuncia ao abrir; a troca anuncia.
    expect(voyage("pt-BR")).toContain(
      '<span class="voyage-ration-note" id="ration-note" role="status">Todos comem bem; o estoque desce mais rápido.</span>',
    )
    expect(voyage("en-US")).toContain('aria-describedby="ration-note"')
    expect(voyage("en-US")).toContain('id="ration-note" role="status"')
    const orders = renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [], objective: "Obra",
        onOrderChange: () => {}, onClose: () => {},
        transport: {
          tier: "ombro" as const, capacity: 16, progress: 0,
          stuckMinutes: null,
          options: [{
            id: "treno" as const, wood: 8, bitumen: 0, foodDays: 0,
            minutes: 7.5, unlock: 10, capacity: 20, can: false,
          }],
        },
        onTransport: () => {},
      }),
    )
    expect(orders).toContain('aria-describedby="transport-treno"')
    expect(orders).toContain(
      '<span class="game-menu-note" id="transport-treno">8 madeira de gofer · 7.5 min · libera aos 10% da obra · capacidade 20 por viagem</span>',
    )
    const stock = renderToStaticMarkup(
      createElement(StockPanel, {
        summary: {
          woodStock: 0, pitchStock: 0, woodCarrying: 0, pitchCarrying: 0,
          foodDays: 200, minFoodDays: 180, foodMissingDays: 0,
          foodReadyToSeal: true, signal: "folgada" as const, season: null,
          blockers: [], gatherOptions: [],
        },
        onGatherFood: () => {}, onEnterArk: () => {}, onClose: () => {},
      }),
    )
    expect(stock).toContain('aria-describedby="passage-entrar"')
    expect(stock).toContain('<p class="game-card-note" id="passage-entrar">')
    const help = renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [], objective: "Obra",
        onOrderChange: () => {}, onClose: () => {},
        helpOffer: { cost: 2, wood: 20, bitumen: 4, canAccept: false },
        onHelpOffer: () => {},
      }),
    )
    // Custo da ajuda descreve o Aceitar (desabilitado sem provisão);
    // o Recusar não carrega o custo.
    expect(help).toContain(
      'aria-describedby="help-offer"',
    )
    expect(help).toContain('<span class="game-menu-note" id="help-offer">')
    expect(help.match(/aria-describedby="help-offer"/g)).toHaveLength(1)
  })

  it("ordens: nota do carro atolado é descrição do desatolar", () => {
    // A nota do atolamento (minutos e "não perde material")
    // morava solta na coluna das notas: focar "Desatolar o
    // carro" dizia só custo/minutos/liberação da nota da opção,
    // sem a garantia de não perder material — resíduo das notas
    // que explicam a ação. Nota ganha id e entra na descrição
    // das opções enquanto atolado; sem atolamento, sem id nem
    // descrição pendurada.
    const panel = (locale: "pt-BR" | "en-US", stuckMinutes: number | null) =>
      renderToStaticMarkup(
        createElement(OrdersPanel, {
          helpers: [], objective: "Obra", locale,
          onOrderChange: () => {}, onClose: () => {},
          transport: {
            tier: "carro_bois" as const, capacity: 40, progress: 60,
            stuckMinutes,
            options: [{
              id: "desatolar" as const, wood: 0, bitumen: 0, foodDays: 0,
              minutes: 12, unlock: 0, capacity: 40, can: true,
            }],
          },
          onTransport: () => {},
        }),
      )
    const pt = panel("pt-BR", 12)
    expect(pt).toContain(
      'aria-describedby="transport-desatolar transport-stuck"',
    )
    expect(pt).toContain(
      '<span class="game-menu-note" id="transport-stuck">O carro está atolado na lama; desatolar leva 12 min e não perde material.</span>',
    )
    const en = panel("en-US", 12)
    expect(en).toContain(
      'aria-describedby="transport-desatolar transport-stuck"',
    )
    expect(en).toContain('id="transport-stuck"')
    expect(panel("pt-BR", null)).not.toContain("transport-stuck")
  })

  it("ordens: função/fase/carga são a descrição do seletor de ordem", () => {
    // A nota do ajudante (função E, fase, carga, alvo) morava só
    // no texto ao lado do seletor: focar a ordem no leitor de
    // tela dizia "Ordem de X" sem o estado de quem recebe a
    // ordem — o único select da casca sem descrição (ração e
    // configurações já apontam p/ a nota). Nota vira
    // aria-describedby do seletor, com id único por ajudante.
    const helper = (id: string) => ({
      id, name: id, efficiency: 1, order: "ocioso" as const,
      phase: "ocioso" as const, carrying: { madeira: 0, betume: 0 },
      targetModuleId: null, pendingResource: null, pendingAmount: 0,
      taskSecondsRemaining: 0, transportTier: null,
      pendingDeliveries: [], pendingTripId: null,
    })
    const panel = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(OrdersPanel, {
        helpers: [helper("esposa"), helper("sem")],
        objective: "Obra", locale,
        onOrderChange: () => {}, onClose: () => {},
      }),
    )
    const pt = panel("pt-BR")
    expect(pt).toContain('aria-describedby="helper-esposa"')
    expect(pt).toContain(
      '<span class="game-menu-note" id="helper-esposa">estoque e casa · aguardando ordem · sem carga</span>',
    )
    expect(pt).toContain('aria-describedby="helper-sem"')
    expect(pt.match(/id="helper-/g)).toHaveLength(2)
    const en = panel("en-US")
    expect(en).toContain('aria-describedby="helper-esposa"')
    expect(en).toContain(
      '<span class="game-menu-note" id="helper-esposa">stores and household · waiting for an order · no load</span>',
    )
  })
})

describe("nota do MenuItem é descrição, não nome", () => {
  it("nota sai do nome acessível e vira aria-describedby único", () => {
    // A nota do item (modo de jogo, salvo em, decide depois,
    // descrição do painel na pausa) morava dentro do botão sem
    // marcação: virava parte do nome acessível — focar dizia
    // "História sem derrota por prazo ou fome…" como nome, e
    // comando de voz pelo rótulo visível não casava. Nota agora
    // é descrição (aria-describedby p/ a nota oculta do nome),
    // visual idêntico; sem nota, nenhum atributo novo.
    const html = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(MenuItem, { onClick: () => {}, note: "sem derrota", children: "História" }),
        createElement(MenuItem, { onClick: () => {}, note: "prazo e derrota", children: "Padrão" }),
        createElement(MenuItem, { onClick: () => {}, children: "Voltar" }),
      ),
    )
    const described = [...html.matchAll(/aria-describedby="([^"]+)"/g)]
      .map(match => match[1])
    expect(described).toHaveLength(2)
    expect(new Set(described).size).toBe(2)
    for (const [index, note] of ["sem derrota", "prazo e derrota"].entries())
      expect(html).toContain(
        `<span class="game-menu-note" id="${described[index]}" aria-hidden="true">${note}</span>`,
      )
    expect(html).toContain('<button class="game-menu-item">Voltar</button>')
  })
})

describe("nota de verbete e de slot é descrição, não nome", () => {
  it("nota sai do nome acessível e vira aria-describedby único", () => {
    // Resíduo da rodada do MenuItem: a nota do verbete/página
    // (categoria, novo, trancado, data) e a do slot de save
    // (vazio/salvo em) moravam dentro do botão sem marcação e
    // viravam parte do nome acessível — focar dizia o título com
    // a nota colada como nome, e comando de voz pelo rótulo
    // visível não casava. Nota agora é descrição, visual igual.
    const noop = () => {}
    const entries = renderToStaticMarkup(
      createElement(EntryList, {
        label: "Verbetes",
        empty: "vazio",
        pressed: true,
        items: [
          { id: "a", title: "Gofer", note: "Obra · novo", active: true, onClick: noop },
          { id: "b", title: "???", note: "Obra · trancado", active: false, onClick: noop },
        ],
      }),
    )
    const entryIds = [...entries.matchAll(/aria-describedby="([^"]+)"/g)]
      .map(match => match[1])
    expect(entryIds).toHaveLength(2)
    expect(new Set(entryIds).size).toBe(2)
    for (const [index, note] of ["Obra · novo", "Obra · trancado"].entries())
      expect(entries).toContain(
        `<span class="game-menu-note" id="${entryIds[index]}" aria-hidden="true">${note}</span>`,
      )
    const title = renderToStaticMarkup(
      createElement(TitleScreen, {
        gamepadHint: "",
        save: null,
        slots: emptySaveSlots(),
        onSelectSlot: noop,
        onRenameSlot: noop,
        onContinue: noop,
        confirmingNew: false,
        onConfirmingNewChange: noop,
        difficulty: "historia",
        onDifficultyChange: noop,
        onNewGame: noop,
        onSettings: noop,
      }),
    )
    const slotIds = [...title.matchAll(/class="game-slot[^"]*"[^>]*aria-describedby="([^"]+)"/g)]
      .map(match => match[1])
    expect(slotIds.length).toBeGreaterThan(0)
    expect(new Set(slotIds).size).toBe(slotIds.length)
    for (const id of slotIds)
      expect(title).toContain(
        `<span class="game-menu-note" id="${id}" aria-hidden="true">vazio</span>`,
      )
  })
})

describe("carga do Noé é a descrição das ações (Agente 3)", () => {
  it("nota de carga/estoque/árvores descreve os cinco botões", () => {
    // Coletar/depositar/entregar/trabalhar desabilitam por carga
    // cheia, sem árvore, nada carregando ou sem frente — e a nota
    // com carga/estoque/árvores morava só no texto acima: focar
    // no leitor de tela dizia o rótulo sem o porquê. Nota ganha
    // id e vira aria-describedby das cinco ações. E é status:
    // ação que dá certo só mudava a nota em silêncio (a recusa
    // já anunciava pelo alerta) — carga/estoque novos anunciam.
    const work = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(WorkPanel, {
        summary: summarizeWork(createGame())!, locale, onClose: () => {},
        playerWork: {
          carrying: 0, capacity: 20, woodCapacity: 20,
          wood: 0, pitch: 0, trees: 3, deliver: null, work: null,
        },
        onPlayerWork: () => {},
      }),
    )
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = work(locale)
      expect(html).toContain(
        '<p class="game-card-note" role="status" id="player-work">',
      )
      expect(html.match(/aria-describedby="player-work"/g)).toHaveLength(5)
    }
  })

  it("trabalhar anuncia recibo: a nota de carga não muda com o trabalho", () => {
    // Coletar/depositar/entregar mudam carga/estoque/árvores e a
    // nota status anuncia; trabalhar só avança o módulo em foco
    // (percentual/conclusão na lista acima) e a nota fica igual —
    // sucesso silencioso p/ quem usa leitor de tela, e o botão
    // desabilita ao concluir a frente. Recibo em live region
    // montada vazia, como ordens/estoque; as outras ações limpam.
    const panel = (receipt: string | null) => renderToStaticMarkup(
      createElement(WorkPanel, {
        summary: summarizeWork(createGame())!, onClose: () => {},
        playerWork: {
          carrying: 0, capacity: 20, woodCapacity: 20,
          wood: 0, pitch: 0, trees: 3, deliver: null, work: "BASE-01",
        },
        onPlayerWork: () => {}, receipt,
      }),
    )
    expect(panel(null)).toContain(
      '<p class="work-receipt" role="status"></p>',
    )
    expect(panel("recibo")).toContain(
      '<p class="work-receipt" role="status">recibo</p>',
    )
    expect(t("pt-BR", "workReceipt.applied", {
      module: "BASE-01", percent: 50, done: 3, total: 128,
    })).toContain("BASE-01")
    expect(t("en-US", "workReceipt.applied", {
      module: "BASE-01", percent: 50, done: 3, total: 128,
    })).toContain("50%")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("receipt={workReceipt}")
    expect(page).toContain("workReceipt.applied")
  })

  it("passagem na viagem anuncia recibo: sair/altar/oferta eram silenciosos", () => {
    // Erguer o altar/oferecer só trocava o rótulo do botão focado
    // p/ a passagem seguinte (nome que muda no foco não anuncia)
    // e sair desmontava a seção das rondas — sucesso silencioso
    // p/ quem usa leitor de tela; só a recusa anunciava. Recibo
    // em live region montada vazia fora da seção das rondas,
    // como ordens/estoque/obra.
    const hud = (passageReceipt: string | null) => renderToStaticMarkup(
      createElement(VoyageHud, {
        voyageDay: 370, foodDays: 10, ration: "normal" as const,
        round: "amanhecer" as const, raven: "foi-e-voltou" as const,
        doveSends: [], exited: true, passage: "oferta",
        onPassage: () => {}, passageReceipt,
      }),
    )
    expect(hud(null)).toContain(
      '<p class="passage-receipt" role="status"></p>',
    )
    expect(hud("recibo")).toContain(
      '<p class="passage-receipt" role="status">recibo</p>',
    )
    expect(t("pt-BR", "passageReceipt.sair")).toContain("saíram da arca")
    expect(t("en-US", "passageReceipt.sair")).toContain("gone out of the ark")
    expect(t("pt-BR", "passageReceipt.altar")).toContain("Altar erguido")
    expect(t("en-US", "passageReceipt.oferta")).toContain("thirteen")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("passageReceipt={passageReceipt}")
    expect(page).toContain('"passageReceipt." + passage')
  })

  it("entrar na arca anuncia recibo: selagem desmontava o painel em silêncio", () => {
    // Entrar pelo estoque zera o resumo (viagem) e o painel fecha
    // sozinho: o foco caía, o HUD remontava já preenchido (status
    // que nasce com texto não anuncia) e a selagem — a passagem
    // central, Gn 7:16 — era a única sem recibo. Região só p/
    // leitor sempre montada na página, fora de painel/HUD, recebe
    // o recibo ao entrar e anuncia; carga externa/idioma limpam
    // junto do resto do feedback (clearFeedback).
    expect(t("pt-BR", "passageReceipt.entrar")).toContain("entrou na arca")
    expect(t("pt-BR", "passageReceipt.entrar")).toContain("Gn 7:16")
    expect(t("en-US", "passageReceipt.entrar")).toContain("entered the ark")
    expect(t("en-US", "passageReceipt.entrar")).toContain("Gen 7:16")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("passageReceipt.entrar")
    expect(page).toContain(
      '<span className="hud-sr-status" role={STATUS}>{transitionReceipt}</span>',
    )
    expect(page).toContain("setTransitionReceipt,")
  })

  it("entrar na partida anuncia o objetivo: HUD remontava preenchido", () => {
    // Novo jogo/continuar desmontam o título focado e o HUD nasce
    // já preenchido — status que nasce com texto não anuncia e o
    // foco cai: quem usa leitor de tela entrava na partida sem
    // ouvir o objetivo. Idem fim→modo livre. A região do recibo
    // de transição fica sempre montada (também no título, vazia)
    // e recebe o objetivo da partida que entra.
    expect(t("pt-BR", "objective.current")).toContain("Explore a arca finalizada")
    expect(t("en-US", "objective.current")).toContain("Explore the finished ark")
    expect(t("pt-BR", "end.freeModeObjective")).toContain("Modo livre")
    expect(t("en-US", "end.freeModeObjective")).toContain("Free mode")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      '<span className="hud-sr-status" role={STATUS}>{transitionReceipt}</span>',
    )
    expect(page).not.toContain("{notTitle && (\n      <span className=\"hud-sr-status\"")
    expect(page).toContain("announceObjective(freshGame)")
    expect(page).toContain("announceObjective(adoptSave(save))")
    expect(page).toContain("setTransitionReceipt(constructionMode")
  })
})

describe("aviso do novo jogo é a descrição do Confirmar (Agente 3)", () => {
  it("confirmar com slot ocupado é descrito pelo aviso de apagar", () => {
    // O aviso (começar de novo apaga o progresso do slot) morava
    // só na live region acima dos botões: focar o Confirmar no
    // leitor de tela dizia "Confirmar novo jogo" sem o que a
    // confirmação apaga — resíduo das notas que explicam a ação,
    // como na confirmação de versão da escolha de save. Aviso
    // ganha id e vira aria-describedby do Confirmar; a live
    // region montada vazia segue anunciando quando o texto chega.
    const noop = () => {}
    const save = {
      schemaVersion: 2 as const, slotId: "slot-1", name: "Família",
      savedAt: "2026-12-16T00:00:00.000Z", doorOpen: false,
      birds: false, gameplay: null,
    }
    const title = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(TitleScreen, {
        locale, gamepadHint: "", save, slots: emptySaveSlots(),
        onSelectSlot: noop, onRenameSlot: noop, onContinue: noop,
        confirmingNew: true, onConfirmingNewChange: noop,
        difficulty: "historia" as const, onDifficultyChange: noop,
        onNewGame: noop, onSettings: noop,
      }),
    )
    expect(title("pt-BR")).toContain(
      'id="new-game-warning">Começar de novo apaga o progresso do slot “Família”',
    )
    expect(title("pt-BR")).toContain(
      'aria-describedby="new-game-warning">Confirmar novo jogo</button>',
    )
    expect(title("en-US")).toContain(
      'id="new-game-warning">Starting over erases the progress in slot “Família”',
    )
    expect(title("en-US")).toContain(
      'aria-describedby="new-game-warning">Confirm new game</button>',
    )
  })
})

describe("nota do slot da pausa é a descrição do salvar (Agente 3)", () => {
  it("salvar e voltar ao título é descrito pelo slot e último save", () => {
    // A nota (slot ativo e data do último save) morava só no
    // texto sob o menu: focar "Salvar e voltar ao título" no
    // leitor de tela dizia o verbo sem onde salva — resíduo das
    // notas que explicam a ação. Nota ganha id e vira
    // aria-describedby do item; sem save, sem nota nem descrição.
    const noop = () => {}
    const save = {
      schemaVersion: 2 as const, slotId: "slot-1", name: "Família",
      savedAt: "2026-12-16T00:00:00.000Z", doorOpen: false,
      birds: false, gameplay: null,
    }
    const pause = (locale: "pt-BR" | "en-US", withSave = true) =>
      renderToStaticMarkup(
        createElement(PauseMenu, {
          locale, save: withSave ? save : null, onResume: noop,
          onSettings: noop, onSaveAndTitle: noop,
        }),
      )
    expect(pause("pt-BR")).toContain(
      'aria-describedby="pause-slot">Salvar e voltar ao título</button>',
    )
    expect(pause("pt-BR")).toContain(
      '<p class="game-card-note" id="pause-slot">Slot “Família” · último save:',
    )
    expect(pause("en-US")).toContain(
      'aria-describedby="pause-slot">Save and return to title</button>',
    )
    expect(pause("en-US")).toContain(
      '<p class="game-card-note" id="pause-slot">Slot “Família” · last save:',
    )
    expect(pause("pt-BR", false)).not.toContain("pause-slot")
  })
})

describe("estado da provisão é a descrição do reunir (Agente 3)", () => {
  it("reunir alimento é descrito pelo que falta p/ o mínimo", () => {
    // O estado da provisão (faltam N dias p/ o mínimo de
    // selagem, ou mínimo alcançado) morava só no texto acima
    // das ações: focar "Reunir alimento: +30 dias" no leitor
    // de tela dizia o ganho sem quanto falta — resíduo das
    // notas que explicam a ação. Linha ganha id e vira
    // aria-describedby das opções de reunir. E é status:
    // reunir só mudava o "faltam N" (ou cruzava p/ o mínimo
    // alcançado) em silêncio — o recibo anuncia o ganho e o
    // total, não quanto falta nem que o mínimo foi alcançado
    // (a descrição só é lida ao focar). Montada preenchida não
    // anuncia ao abrir; a reunião anuncia.
    const stock = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(StockPanel, {
        locale,
        summary: {
          woodStock: 0, pitchStock: 0, woodCarrying: 0, pitchCarrying: 0,
          foodDays: 30, minFoodDays: 180, foodMissingDays: 150,
          foodReadyToSeal: false, signal: "curta" as const, season: null,
          blockers: [], gatherOptions: [
            { days: 10, minutes: 10 }, { days: 30, minutes: 30 },
          ],
        },
        onGatherFood: () => {}, onClose: () => {},
      }),
    )
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = stock(locale)
      expect(html).toContain(
        '<p class="stock-missing" id="stock-food" role="status">',
      )
      expect(html.match(/aria-describedby="stock-food"/g)).toHaveLength(2)
    }
    expect(stock("pt-BR")).toContain(
      "Faltam 150 dias para o mínimo de selagem (180 dias).",
    )
  })
})

describe("contagem do pavimento é a descrição da aba da planta (Agente 3)", () => {
  it("aba de cada pavimento é descrita pelos grupos a bordo/prontos dele", () => {
    // A contagem (a bordo/total · prontos para vir) morava só na
    // linha do pavimento já selecionado: focar a aba de outro
    // pavimento no leitor de tela dizia só o nome e o pressionado,
    // sem quantos grupos estão nele — resíduo das notas que
    // explicam a ação. Contagem de cada pavimento vira descrição
    // da aba dele (texto só p/ leitor, visual idêntico); a linha
    // visível do selecionado segue como está.
    const plan = summarizeArkPlan(createGame())
    const panel = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(ArkPlanPanel, { plan, locale, onClose: () => {} }),
    )
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = panel(locale)
      expect(html.match(/aria-describedby="plan-deck-\d+"/g)).toHaveLength(3)
      expect(html.match(/<span class="plan-deck-count" id="plan-deck-\d+" aria-hidden="true">/g))
        .toHaveLength(3)
    }
    expect(panel("pt-BR")).toMatch(
      /<span class="plan-deck-count" id="plan-deck-1" aria-hidden="true">\d+\/\d+ grupos a bordo · \d+ prontos para vir<\/span>/,
    )
    expect(panel("en-US")).toMatch(
      /<span class="plan-deck-count" id="plan-deck-1" aria-hidden="true">\d+\/\d+ groups aboard · \d+ ready to come<\/span>/,
    )
    // E a linha visível do selecionado é status: trocar de
    // pavimento só mudava a contagem dela em silêncio — a aba
    // focada anuncia nome/pressionado, mas a descrição (a
    // contagem) só é lida ao focar, e o foco não sai da aba.
    // Montada preenchida não anuncia ao abrir; a troca anuncia.
    for (const locale of ["pt-BR", "en-US"] as const)
      expect(panel(locale)).toContain(
        '<p class="plan-deck-line" role="status">',
      )
    // Texto só p/ leitor: fora da vista sem sair da árvore.
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".plan-deck-count")
  })
})

describe("verbete do toast é a descrição dos botões dele (Agente 3)", () => {
  it("abrir/dispensar são descritos pelo rótulo e pela referência", () => {
    // O título do verbete novo e a referência moravam só no texto
    // acima dos botões: focar "Abrir códice" no leitor de tela
    // dizia o verbo sem qual verbete abre — resíduo das notas que
    // explicam a ação. Rótulo e referência ganham id e viram
    // aria-describedby dos dois botões; sem verbete, sem botão
    // nem descrição pendurada. Visual idêntico.
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = renderToStaticMarkup(
        createElement(CodexToast, {
          queue: [CODEX_ENTRIES[0]],
          onOpenCodex: () => {},
          onDismiss: () => {},
          locale,
        }),
      )
      expect(html).toContain('<span class="codex-toast-label" id="codex-toast-label" role="status">')
      expect(html).toContain('<span class="codex-toast-reference" id="codex-toast-reference">')
      expect(html.match(/aria-describedby="codex-toast-label codex-toast-reference"/g))
        .toHaveLength(2)
    }
    const empty = renderToStaticMarkup(
      createElement(CodexToast, {
        queue: [],
        onOpenCodex: () => {},
        onDismiss: () => {},
      }),
    )
    expect(empty).not.toContain("aria-describedby")
    expect(empty).not.toContain("codex-toast-reference")
  })
})

describe("contexto do fim/derrota é a descrição do item primário (Agente 3)", () => {
  it("foco inicial anuncia corpo e nota, sem reler nos demais itens", () => {
    // Corpo e nota (resumo da partida / regra da derrota) moravam
    // só no texto acima do menu: o foco inicial cai no item
    // primário e o leitor de tela dizia só o verbo, sem o que a
    // tela significa — resíduo das notas que explicam a ação.
    // Corpo e nota ganham id e viram descrição só do primário;
    // créditos/título não releem o contexto a cada foco.
    for (const locale of ["pt-BR", "en-US"] as const) {
      const ending = renderToStaticMarkup(
        createElement(EndingScreen, {
          locale,
          codexOpened: 3,
          achievementsReached: 5,
          onFreeMode: () => {},
          onCredits: () => {},
          onTitle: () => {},
        }),
      )
      const defeat = renderToStaticMarkup(
        createElement(DefeatScreen, {
          locale,
          reason: "prazo",
          onCredits: () => {},
          onTitle: () => {},
        }),
      )
      for (const html of [ending, defeat]) {
        expect(html).toContain('<p class="endgame-body" id="endgame-body">')
        expect(html).toContain('<p class="game-card-note" id="endgame-note">')
        expect(html.match(/aria-describedby="endgame-body endgame-note/g))
          .toHaveLength(1)
      }
      // Derrota: primário sem nota própria, descrição é só o contexto.
      expect(defeat).toContain(
        'aria-describedby="endgame-body endgame-note"',
      )
    }
    // Créditos reusam a classe do corpo, sem id nem descrição pendurada.
    const credits = renderToStaticMarkup(
      createElement(CreditsPanel, { onClose: () => {} }),
    )
    expect(credits).not.toContain('id="endgame-body"')
    expect(credits).not.toContain("endgame-note")
  })
})

describe("prévia da legenda anuncia ao abrir (Agente 3)", () => {
  it("região da prévia monta vazia e a nota é descrição do botão", () => {
    // A prévia montava já preenchida ao clicar (SoundCaptions
    // role=status + nota dentro do ramo condicional): live region
    // que nasce com o texto não anuncia, como nos feedbacks/toast
    // — apertar "Prévia da legenda" dizia só o pressed, sem a
    // legenda de exemplo nem que não é um som tocando. Região
    // sempre montada vazia (caixa fora do fluxo via :has no CSS)
    // recebe a linha ao abrir e anuncia; a nota vira descrição
    // do botão quando aberta, sem descrição pendurada fechada.
    const settings = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(SettingsPanel, {
        settings: { ...DEFAULT_SETTINGS, language: locale },
        onChange: () => {},
        onClose: () => {},
        remapOpen: false,
        onRemapOpenChange: () => {},
      }),
    )
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = settings(locale)
      expect(html).toMatch(
        /<div class="caption-preview"><div class="sound-captions[^"]*"[^>]*role="status"><\/div><\/div>/,
      )
      expect(html).not.toContain('id="captionPreviewNote"')
      expect(html).not.toContain('aria-describedby="captionPreviewNote"')
    }
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain(
      "aria-describedby={captionPreview ? previewNote : undefined}",
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".caption-preview:has(> .sound-captions:empty)")
  })
})

describe("nome do detalhe é o próprio h3 (Agente 3)", () => {
  it("códice/diário apontam p/ o título interno, sem aria-label duplicado", () => {
    // Com verbete/página aberto, o detalhe rolável tinha
    // aria-label com o mesmo texto do h3 de dentro: focar a
    // região e navegar p/ dentro anunciava o título duas vezes
    // seguidas — resíduo do nome do painel igual ao h2, já
    // fechado na casca. Apontar p/ o próprio h3 mantém o nome
    // acessível idêntico sem duplicar; sem verbete aberto (sem
    // h3), o nome segue sendo o do painel, sem descrição
    // pendurada. Busca do diário sem página mostra o vazio no
    // detalhe em vez de caixa focável em branco.
    const journal = (locale: "pt-BR" | "en-US") => renderToStaticMarkup(
      createElement(JournalPanel, { reachedBeat: 19, onClose: () => {}, locale }),
    )
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = journal(locale)
      expect(html).toContain(
        '<article class="codex-detail journal-detail" tabindex="0" aria-labelledby="detail-title">',
      )
      expect(html).toMatch(/<h3 id="detail-title" aria-live="polite">[^<]+<\/h3>/)
      expect(html).not.toContain('aria-label="A aldeia segue a sua vida"')
      expect(html).not.toContain('aria-label="The village goes on with its life"')
    }
    const codex = renderToStaticMarkup(
      createElement(CodexPanel, {
        profile: emptyCodexProfile(),
        onOpenEntry: () => {},
        onClose: () => {},
        locale: "pt-BR",
      }),
    )
    expect(codex).toContain(
      '<article class="codex-detail" tabindex="0" aria-label="Códice">',
    )
    expect(codex).not.toContain('id="detail-title"')
    expect(codex).not.toContain('aria-labelledby="detail-title"')
    for (const file of ["src/ui/CodexPanel.tsx", "src/ui/JournalPanel.tsx"]) {
      expect(readFileSync(file, "utf8")).toContain("label={selected ? undefined : detailTitle}")
    }
    expect(readFileSync("src/ui/JournalPanel.tsx", "utf8")).toContain(
      '{!selected && <CardNote>{tp("empty")}</CardNote>}',
    )
  })
})

describe("prompt da porta anuncia ao chegar perto (Agente 3)", () => {
  it("região montada vazia recebe o prompt; longe/sem ação, vazia", () => {
    // O botão de interagir só montava ao chegar perto da porta:
    // quem usa leitor de tela andando pelo vale não ouvia que a
    // ação apareceu (botão que nasce não anuncia), nem que a
    // porta abriu/fechou ao apertar E. Região de status só p/
    // leitor, sempre montada vazia no HUD, recebe o mesmo texto
    // do botão e anuncia a chegada e a troca abrir/fechar;
    // longe da porta ou sem ação oferecida, volta a vazia, sem
    // anúncio pendurado. Visual idêntico.
    const hud = (locale: "pt-BR" | "en-US", nearDoor: boolean, doorOpen = false, offered = true) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor, doorOpen, birds: false,
        controlsHint: "controles", pauseAria: "pausar",
        onToggleDoor: offered && (() => {}),
        onPause: () => {},
      }))
    for (const [locale, open, close] of [
      ["pt-BR", "Abrir a porta", "Fechar a porta"],
      ["en-US", "Open the door", "Close the door"],
    ] as const) {
      expect(hud(locale, false)).toContain(
        '<span class="hud-sr-status" role="status"></span>',
      )
      expect(hud(locale, false)).not.toContain("game-hud-interact")
      expect(hud(locale, true)).toContain(
        `<span class="hud-sr-status" role="status">E ${open}</span>`,
      )
      expect(hud(locale, true, true)).toContain(
        `<span class="hud-sr-status" role="status">E ${close}</span>`,
      )
      // Sem ação oferecida (porta selada), perto não anuncia nada.
      expect(hud(locale, true, false, false)).toContain(
        '<span class="hud-sr-status" role="status"></span>',
      )
    }
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".orders-order-label, .plan-deck-count, .hud-sr-status, .entry-list-count")
  })
})

describe("contagem da busca anuncia ao filtrar (Agente 3)", () => {
  it("status da lista diz quantos restaram; vazio segue visível", () => {
    // Buscar/filtrar no códice e no diário só mudava a lista em
    // silêncio: a região de status anunciava o vazio, mas com
    // resultado quem usa leitor de tela não sabia quantos
    // verbetes/páginas restaram sem navegar item a item. A mesma
    // região agora carrega a contagem (só p/ leitor, visual
    // idêntico) e troca o texto a cada filtro; zerou, volta a
    // mensagem visível de nenhum resultado.
    const item = (id: string) => ({
      id, title: id, note: "nota", active: false, onClick: () => {},
    })
    const list = (locale: "pt-BR" | "en-US", count: number) =>
      renderToStaticMarkup(createElement(EntryList, {
        label: "Verbetes", empty: "Nenhum verbete.", locale,
        items: ["a", "b", "c"].slice(0, count).map(item),
      }))
    expect(list("pt-BR", 1)).toContain(
      '<li class="entry-list-count" role="status">1 resultado</li>',
    )
    expect(list("pt-BR", 3)).toContain(
      '<li class="entry-list-count" role="status">3 resultados</li>',
    )
    expect(list("en-US", 1)).toContain(
      '<li class="entry-list-count" role="status">1 result</li>',
    )
    expect(list("en-US", 2)).toContain(
      '<li class="entry-list-count" role="status">2 results</li>',
    )
    expect(list("pt-BR", 0)).toContain(
      '<li class="game-card-note" role="status">Nenhum verbete.</li>',
    )
    // Os dois painéis passam o idioma: sem isto a contagem
    // vazaria PT na casca em EN.
    for (const file of ["src/ui/CodexPanel.tsx", "src/ui/JournalPanel.tsx"]) {
      expect(readFileSync(file, "utf8")).toMatch(
        /<EntryList[^>]*locale=\{locale\}/s,
      )
    }
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".hud-sr-status, .entry-list-count")
  })
})

describe("atalho dos viveiros anuncia a troca (Agente 3)", () => {
  it("status só p/ leitor recebe o rótulo novo ao ir/voltar", () => {
    // O atalho teleporta p/ os viveiros/entrada e só trocava o
    // texto do botão focado: nome que muda no elemento focado
    // não é anunciado, e quem usa leitor de tela não ouvia que
    // chegou (nem qual é a volta), como a porta antes do status.
    // Região sempre montada recebe o mesmo rótulo do botão e
    // anuncia a troca; sem atalho oferecido, volta a vazia.
    const hud = (locale: "pt-BR" | "en-US", birds: boolean, offered = true) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds,
        controlsHint: "controles", pauseAria: "pausar",
        onToggleBirds: offered && (() => {}),
        onPause: () => {},
      }))
    for (const [locale, go, back] of [
      ["pt-BR", "Ir aos viveiros de aves", "Voltar à entrada"],
      ["en-US", "Go to the aviaries", "Back to the entrance"],
    ] as const) {
      expect(hud(locale, false)).toContain(
        `<span class="hud-sr-status" role="status">${go}</span>`,
      )
      expect(hud(locale, true)).toContain(
        `<span class="hud-sr-status" role="status">${back}</span>`,
      )
      // Sem atalho na fase vigente, nada anuncia nem oferece.
      expect(hud(locale, true, false)).toContain(
        '<span class="hud-sr-status" role="status"></span>',
      )
      expect(hud(locale, true, false)).not.toContain("game-hud-chip")
    }
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".plan-deck-count, .hud-sr-status, .entry-list-count")
  })
})

describe("renomear o slot anuncia o nome salvo (Agente 3)", () => {
  it("recibo montado vazio recebe o nome efetivo ao sair do campo", () => {
    // Renomear só mudava o valor do campo e o nome do botão do
    // slot em silêncio — e nome vazio/aparado vira o padrão
    // ("Slot N") sem dizer: quem usa leitor de tela saía do
    // campo sem saber o que ficou salvo. Região só p/ leitor,
    // sempre montada vazia junto do campo, recebe o recibo com
    // o nome efetivo (sanitizeSlotName, a mesma régua do
    // renameSlot) e anuncia; digitar limpa p/ a próxima saída
    // anunciar de novo, mesmo repetindo o nome.
    const noop = () => {}
    const save = {
      schemaVersion: 2 as const, slotId: "slot-1", name: "Família",
      savedAt: "2026-12-16T00:00:00.000Z", doorOpen: false,
      birds: false, gameplay: null,
    }
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = renderToStaticMarkup(
        createElement(TitleScreen, {
          locale, gamepadHint: "", save, slots: emptySaveSlots(),
          onSelectSlot: noop, onRenameSlot: noop, onContinue: noop,
          confirmingNew: false, onConfirmingNewChange: noop,
          difficulty: "historia" as const, onDifficultyChange: noop,
          onNewGame: noop, onSettings: noop,
        }),
      )
      expect(html).toContain(
        '<p class="hud-sr-status" role="status"></p>',
      )
    }
    expect(t("pt-BR", "slotReceipt.saved", { name: "Slot 1" }))
      .toContain("Nome do slot salvo: “Slot 1”.")
    expect(t("en-US", "slotReceipt.saved", { name: "Slot 1" }))
      .toContain("Slot name saved: “Slot 1”.")
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain("sanitizeSlotName(event.currentTarget.value, slotIndexOf(save.slotId))")
    expect(shell).toContain('t(locale, "slotReceipt.saved", { name: renamed })')
  })
})

describe("restaurar controles anuncia recibo (Agente 3)", () => {
  it("recibo montado vazio recebe conjunto/todos só no sucesso", () => {
    // Restaurar um conjunto ou todos mantinha o botão clicado
    // focado e só apagava as marcas "remapeado" em silêncio:
    // quem usa leitor de tela não ouvia que a restauração
    // (ação que desfaz vários vínculos de uma vez) aconteceu —
    // só a recusa anunciava pelo alerta. Reset de uma ação já
    // devolve o foco ao vínculo com o rótulo novo, sem recibo
    // p/ não anunciar duas vezes.
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = renderToStaticMarkup(
        createElement(InputRemapPanel, { locale, onClose: () => {} }),
      )
      expect(html).toContain(
        '<p class="remap-receipt" role="status"></p>',
      )
    }
    expect(t("pt-BR", "remapReceipt.set", { set: "Jogo" }))
      .toContain("Jogo: controles restaurados ao padrão.")
    expect(t("en-US", "remapReceipt.set", { set: "Game" }))
      .toContain("Game: controls restored to defaults.")
    expect(t("pt-BR", "remapReceipt.all"))
      .toContain("Todos os controles restaurados ao padrão.")
    expect(t("en-US", "remapReceipt.all"))
      .toContain("All controls restored to defaults.")
    const panel = readFileSync("src/ui/InputRemapPanel.tsx", "utf8")
    expect(panel).toContain('t(locale, "remapReceipt.set"')
    expect(panel).toContain('t(locale, "remapReceipt.all")')
    // Limpa antes da ponte (repetir o mesmo reset anuncia de
    // novo) e só preenche sem erro no desfecho.
    expect(panel).toContain("setReceipt(null)")
    expect(panel).toContain("setReceipt(error ? null : done ?? null)")
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".remap-receipt:empty")
  })
})

describe("abrir códice pelo toast seleciona o verbete (Agente 3)", () => {
  it("verbete inicial abre no detalhe; sem ele, pede escolha", () => {
    // "Abrir códice" do toast de verbete novo abria o painel sem
    // selecionar nada: o botão promete o verbete (a descrição
    // diz qual), mas o jogador tinha de procurá-lo entre os 51
    // na lista/busca. Com o id inicial, o painel nasce com o
    // verbete aberto no detalhe e marcado na lista; abrir pelo
    // menu (sem id) segue pedindo a escolha, como antes.
    const [entry] = CODEX_ENTRIES
    const profile = { ...emptyCodexProfile(), unlockedIds: [entry.id] }
    const panel = (initialEntryId?: string) => renderToStaticMarkup(
      createElement(CodexPanel, {
        profile,
        onOpenEntry: () => {},
        onClose: () => {},
        locale: "pt-BR",
        initialEntryId,
      }),
    )
    const opened = panel(entry.id)
    expect(opened).toContain(
      `<h3 id="detail-title" aria-live="polite">${entry.title}</h3>`,
    )
    expect(opened).toContain(
      'class="codex-entry-button codex-entry-button-active" aria-pressed="true"',
    )
    expect(panel()).not.toContain('id="detail-title"')
    // Fiação da página: o toast entrega o verbete da frente e
    // fechar o painel aposenta o id (reabrir pelo menu não
    // pré-seleciona o verbete velho).
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("initialEntryId={codexEntryId}")
    expect(page).toContain("setCodexEntryId(entry?.id ?? null)")
    expect(page).toContain("if (entry) markCodexEntryRead(entry.id)")
    expect(page).toContain(
      "const closePanel = () => { setPanel(null); setRemapOpen(false); setCodexEntryId(null) }",
    )
  })
})

describe("diário abre na página mais recente (Agente 3)", () => {
  it("detalhe nasce na última escrita; lista rola até a ativa", () => {
    // O diário abria sempre na primeira página (results[0]):
    // no meio/fim da história, quem abre quer a página nova e
    // tinha de procurar a última escrita na lista. Nasce na
    // mais recente desbloqueada, marcada aria-current; e a
    // lista de verbetes/páginas rola até a ativa ao montar —
    // sem isso o verbete do toast/a página nova ficavam abaixo
    // da dobra, detalhe aberto sem o item à vista.
    const journal = (reachedBeat: number, locale: "pt-BR" | "en-US") =>
      renderToStaticMarkup(createElement(JournalPanel, {
        reachedBeat, onClose: () => {}, locale,
      }))
    expect(journal(19, "pt-BR")).toContain(
      '<h3 id="detail-title" aria-live="polite">O que fica por contar</h3>',
    )
    expect(journal(19, "en-US")).toContain(
      '<h3 id="detail-title" aria-live="polite">What remains to be told</h3>',
    )
    expect(journal(10, "pt-BR")).toContain(
      '<h3 id="detail-title" aria-live="polite">A porta se fechou por fora</h3>',
    )
    expect(journal(10, "pt-BR")).toContain(
      'class="codex-entry-button codex-entry-button-active" aria-current="true"',
    )
    const shell = readFileSync("src/ui/PanelShell.tsx", "utf8")
    expect(shell).toContain("ref={active ? scrollActiveOnce : undefined}")
    expect(shell).toContain("scrollTop")
  })
})

describe("falha de gravação do save avisa (Agente 3)", () => {
  it("título mostra o aviso montado vazio; pausa soma ao motivo", () => {
    // A gravação recusada (cota/modo privado) era silenciosa:
    // o autosave e o "Salvar e voltar ao título" pareciam
    // salvar e o progresso se perdia ao fechar. A página
    // guarda o desfecho da última gravação e o aviso aparece
    // no título (região montada vazia, anuncia ao chegar) e
    // na pausa junto do motivo, até uma gravação voltar a
    // funcionar e o aviso sumir sozinho.
    const noop = () => {}
    const title = (notice?: string) => renderToStaticMarkup(
      createElement(TitleScreen, {
        gamepadHint: "", save: null, slots: emptySaveSlots(),
        onSelectSlot: noop, onRenameSlot: noop, onContinue: noop,
        confirmingNew: false, onConfirmingNewChange: noop,
        difficulty: "historia" as const, onDifficultyChange: noop,
        onNewGame: noop, onSettings: noop, notice,
      }),
    )
    expect(title()).toContain('<p class="game-menu-warning" role="alert"></p>')
    expect(title("aviso")).toContain(
      '<p class="game-menu-warning" role="alert">aviso</p>',
    )
    expect(t("pt-BR", "saveWrite.failed")).toContain("Não foi possível gravar neste aparelho")
    expect(t("en-US", "saveWrite.failed")).toContain("Could not save on this device")
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain('tt("saveWrite.failed")')
    expect(page).toContain("noteSaveWrite")
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".game-title .game-menu-warning")
  })
})

describe("falha de gravação de ajustes/códice avisa (Agente 3)", () => {
  it("configurações mostram o aviso; sucesso de um não apaga o outro", () => {
    // Só o save reportava a gravação recusada: mudar idioma,
    // qualidade ou volume parecia gravar e voltava ao padrão ao
    // fechar, e o perfil do códice recusado fazia o verbete
    // voltar a "novo" — tudo em silêncio. O aviso agora cobre
    // progresso, ajustes e códice, aparece também nas
    // configurações (onde o ajuste é feito) e cada gravação só
    // aposenta a própria falha: autosave que volta a passar não
    // esconde ajuste que nunca gravou.
    const noop = () => {}
    const settings = (notice?: string) => renderToStaticMarkup(
      createElement(SettingsPanel, {
        settings: DEFAULT_SETTINGS, onChange: noop, onClose: noop,
        remapOpen: false, onRemapOpenChange: noop, notice,
      }),
    )
    expect(settings()).toContain('<p class="game-menu-warning" role="alert"></p>')
    expect(settings("aviso")).toContain(
      '<p class="game-menu-warning" role="alert">aviso</p>',
    )
    expect(t("pt-BR", "saveWrite.failed")).toContain(
      "progresso, ajustes e códice podem se perder",
    )
    expect(t("en-US", "saveWrite.failed")).toContain(
      "progress, settings, and codex may be lost",
    )
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("storeSettings(next, undefined, noteWrite(2))")
    expect(page).toContain("noteWrite(4)")
    expect(page).toContain("notice={saveWriteNotice}")
  })
})

describe("conquista alcançada avisa no jogo (Agente 3)", () => {
  it("só o marco novo entra na fila; linha de base não inunda", () => {
    // Conquista desbloqueava em silêncio no jogo: só a ponte Steam
    // e o painel sabiam — na web, nada. A primeira leitura da
    // partida (continuar save/explorar a finalizada) é linha de
    // base, não evento: sem ela, abrir o jogo inundaria a fila
    // com tudo que já estava alcançado.
    expect(newlyReachedAchievements(null, ["a", "b"])).toEqual([])
    expect(newlyReachedAchievements(["a"], ["a", "b", "b", "c"]))
      .toEqual(["b", "c"])
    expect(newlyReachedAchievements(["a", "b"], ["a"])).toEqual([])
    let queue = enqueueAchievementToasts([], ["b", "c"])
    queue = enqueueAchievementToasts(queue, ["c", "d"])
    expect(queue).toEqual(["b", "c", "d"])
    expect(achievementToastLabel([], null)).toBe("")
    expect(achievementToastLabel(["primeiro_par"], null))
      .toContain("Conquista alcançada: De dois em dois")
    expect(achievementToastLabel(
      ["primeiro_par", "porta_aberta", "x"], null, "en-US",
    )).toContain("Achievement reached: Two by two (+2 achievements)")
  })

  it("toast montado vazio anuncia e dispensa, PT/EN", () => {
    for (const locale of ["pt-BR", "en-US"] as const) {
      const html = renderToStaticMarkup(
        createElement(AchievementToast, {
          queue: ["primeiro_par"],
          definitions: null,
          onDismiss: () => {},
          locale,
        }),
      )
      expect(html).toContain(
        '<span class="codex-toast-label" id="achievement-toast-label" role="status">',
      )
      expect(html).toContain('aria-describedby="achievement-toast-label"')
    }
    const empty = renderToStaticMarkup(
      createElement(AchievementToast, {
        queue: [], definitions: null, onDismiss: () => {},
      }),
    )
    expect(empty).toContain('role="status"></span>')
    expect(empty).not.toContain("<button")
    // Fiação: baseline reseta na carga externa e a fila limpa
    // junto do toast de verbete, sem vazar p/ a partida nova.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("previousAchievements")
    expect(page).toContain("setAchievementToasts([])")
    expect(page).toContain("<AchievementToast")
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".achievement-toast { bottom:")
  })
})

describe("carro atolado avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; sem atolamento, região vazia", () => {
    // O carro atola no tick da cena (helpers.ts) e a cena não
    // mostra o carro: o transporte parava em silêncio e só o
    // painel de ordens, aberto por acaso, dizia o motivo. O HUD
    // agora carrega o aviso enquanto atolado — região sempre
    // montada (só p/ leitor vazia) recebe o texto e anuncia a
    // chegada; desatolou, volta a vazia e o selo some.
    const hud = (locale: "pt-BR" | "en-US", cartStuck?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", cartStuck,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Carro atolado na lama — desatole nas Ordens da família."],
      ["en-US", "Ox cart stuck in the mud — free it in Family orders."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada o
    // estado salvo não atola nada na cena) e pelo snapshot.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "cartStuck={constructionMode && isSet(snapshot.transport?.stuckMinutes)}",
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toContain(".game-hud-notice")
  })
})

describe("oferta de ajuda avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; sem oferta, região vazia", () => {
    // A oferta do vizinho nasce no tick da sociedade
    // (pendingHelpOffer) e só o painel de ordens, aberto por
    // acaso, a mostrava — ajuda acionável chegava em silêncio,
    // como o carro atolado. O HUD agora carrega o aviso
    // enquanto a oferta espera resposta: região sempre montada
    // (só p/ leitor vazia) recebe o texto e anuncia a chegada;
    // respondeu, volta a vazia e o selo some.
    const hud = (locale: "pt-BR" | "en-US", helpOffer?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", helpOffer,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Ajuda de vizinho esperando — responda nas Ordens da família."],
      ["en-US", "Neighbor help waiting — answer in Family orders."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada a
    // oferta salva não espera resposta na cena) e pelo snapshot.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "helpOffer={constructionMode && !!snapshot.helpOffer}",
    )
  })
})

describe("última hora do prazo avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; fora da última hora, região vazia", () => {
    // A última hora nasce no tick da cena e o detalhe do
    // objetivo (fora da live region) era a única leitura: quem
    // usa leitor de tela não ouvia a reta final da derrota por
    // prazo chegar, como o carro atolado. O HUD agora carrega
    // o aviso na última hora — região sempre montada (só p/
    // leitor vazia) recebe o texto e anuncia a chegada.
    const hud = (locale: "pt-BR" | "en-US", deadlineSoon?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", deadlineSoon,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Última hora do prazo da obra."],
      ["en-US", "Last hour of the building deadline."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada o
    // prazo salvo não corre na cena) e pelo snapshot da ponte.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "deadlineSoon={constructionMode && snapshot.deadlineSoon}",
    )
  })
})

describe("provisão crítica avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; fora da crítica, região vazia", () => {
    // A provisão cruza p/ crítica/vazia no tick da viagem e o
    // sinal só vivia no painel da viagem, aberto por acaso: a
    // reta final da derrota por fome chegava em silêncio, como
    // a última hora do prazo. O HUD agora carrega o aviso —
    // região sempre montada (só p/ leitor vazia) recebe o
    // texto e anuncia a chegada; a ração é a decisão cabível.
    const hud = (locale: "pt-BR" | "en-US", foodCritical?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", foodCritical,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Provisão crítica — ajuste a ração no HUD da viagem."],
      ["en-US", "Stores critical — adjust the ration in the Voyage HUD."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada a
    // provisão salva não corre na cena) e pelo snapshot da ponte.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "foodCritical={constructionMode && snapshot.foodCritical}",
    )
  })
})

describe("cuidado urgente avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; fora do urgente, região vazia", () => {
    // O sinal urgente de cuidado (doença/quarentena) nasce no
    // tick da viagem e só vivia no painel da viagem, aberto por
    // acaso: a classe adoecia em silêncio, como a provisão
    // crítica. O HUD agora carrega o aviso — região sempre
    // montada (só p/ leitor vazia) recebe o texto e anuncia a
    // chegada; as rondas são a decisão cabível.
    const hud = (locale: "pt-BR" | "en-US", careUrgent?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", careUrgent,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Cuidado urgente — veja as rondas no HUD da viagem."],
      ["en-US", "Urgent care needed — check the rounds in the Voyage HUD."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada o
    // sinal salvo não corre na cena) e pelo snapshot da ponte.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "careUrgent={constructionMode && snapshot.careUrgent}",
    )
  })
})

describe("família exausta avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; sem exaustão, região vazia", () => {
    // A exaustão nasce na vigília/ronda e cobra a capacidade da
    // ronda seguinte, mas só vivia no painel da viagem, aberto
    // por acaso: a família exauria em silêncio, como o cuidado
    // urgente. O HUD agora carrega o aviso — região sempre
    // montada (só p/ leitor vazia) recebe o texto e anuncia a
    // chegada; refeição e descanso são a decisão cabível.
    const hud = (locale: "pt-BR" | "en-US", familyExhausted?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", familyExhausted,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Família exausta — refeição e descanso na próxima ronda."],
      ["en-US", "Family exhausted — meal and rest on the next round."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada o
    // sinal salvo não corre na cena) e pelo snapshot da ponte.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "familyExhausted={constructionMode && snapshot.familyExhausted}",
    )
  })
})

describe("compostagem atrasada avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; em dia, região vazia", () => {
    // A compostagem atrasa no tick da viagem (limpeza fora das
    // prioridades) e o estado só vivia no painel da viagem,
    // aberto por acaso: o resíduo acumulava em silêncio, como a
    // família exausta. O HUD agora carrega o aviso — região
    // sempre montada (só p/ leitor vazia) recebe o texto e
    // anuncia a chegada; limpeza e substrato são a decisão.
    const hud = (locale: "pt-BR" | "en-US", compostLate?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", compostLate,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Compostagem atrasada — limpeza e substrato na próxima ronda."],
      ["en-US", "Composting behind — cleaning and bedding on the next round."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada o
    // sinal salvo não corre na cena) e pelo snapshot da ponte.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "compostLate={constructionMode && snapshot.compostLate}",
    )
  })
})

describe("ração dos carnívoros baixa avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; suficiente, região vazia", () => {
    // A ração dos carnívoros cruza p/ baixa/esgotada no tick da
    // viagem e o estado só vivia no painel da viagem, aberto
    // por acaso: o estoque caía em silêncio, como a
    // compostagem atrasada. O HUD agora carrega o aviso —
    // região sempre montada (só p/ leitor vazia) recebe o
    // texto e anuncia a chegada; a ração é a decisão.
    const hud = (locale: "pt-BR" | "en-US", carnivoreLow?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", carnivoreLow,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Ração dos carnívoros baixa — ajuste a ração no HUD da viagem."],
      ["en-US", "Carnivore feed low — adjust the ration in the Voyage HUD."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada o
    // sinal salvo não corre na cena) e pelo snapshot da ponte.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "carnivoreLow={constructionMode && snapshot.carnivoreLow}",
    )
  })
})

describe("passagem pronta avisa no HUD (Agente 3)", () => {
  it("aviso visível e status; sem passagem, região vazia", () => {
    // A próxima passagem (entrar/sair/altar/oferta/aliança)
    // fica cabível no tick — terra seca, pomba que não volta,
    // provisão/embarque prontos — e a ação só vivia no painel
    // de estoque/viagem, aberto por acaso: o arco esperava em
    // silêncio, como a ração dos carnívoros. O HUD agora
    // carrega o aviso — região sempre montada (só p/ leitor
    // vazia) recebe o texto e anuncia a chegada.
    const hud = (locale: "pt-BR" | "en-US", passageReady?: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar", passageReady,
        onPause: () => {},
      }))
    for (const [locale, notice] of [
      ["pt-BR", "Passagem do arco pronta — veja na pausa."],
      ["en-US", "The next passage of the arc is ready — see the pause menu."],
    ] as const) {
      expect(hud(locale, true)).toContain(
        `<span class="game-hud-notice" role="status">${notice}</span>`,
      )
      expect(hud(locale)).not.toContain("game-hud-notice")
      expect(hud(locale)).not.toContain(notice)
    }
    // Fiação: só no modo construção (explorando a finalizada a
    // passagem salva não corre na cena) e pela ponte.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "passageReady={constructionMode && !!passage}",
    )
  })
})

describe("selos do HUD quebram linha (Agente 3)", () => {
  it("avisos simultâneos empilham sem estourar a largura", () => {
    // Os avisos do tick foram somando (carro, ajuda, prazo,
    // provisão, cuidado, família, compostagem, carnívoros,
    // passagem) e a barra inferior era flex sem quebra:
    // vários selos longos ao mesmo tempo — na viagem, seis —
    // espremiam o texto em pílulas altas ou estouravam a
    // largura da janela/Deck. A barra agora quebra linha, o
    // selo tem teto de largura e o atalho aos aviários segue
    // à direita (margin-left auto, sem space-between espalhar
    // as linhas quebradas pelas bordas).
    const html = renderToStaticMarkup(createElement(Hud, {
      locale: "pt-BR", nearDoor: false, doorOpen: false, birds: false,
      controlsHint: "controles", pauseAria: "pausar",
      cartStuck: true, helpOffer: true, deadlineSoon: true,
      foodCritical: true, careUrgent: true, familyExhausted: true,
      compostLate: true, carnivoreLow: true, passageReady: true,
      onToggleBirds: () => {}, onPause: () => {},
    }))
    expect(html.match(/game-hud-notice/g)).toHaveLength(9)
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toMatch(/\.game-hud-bottom \{[^}]*flex-wrap: wrap/)
    expect(css).toMatch(/\.game-hud-notice \{[^}]*max-width: min\(420px, calc\(100vw - 36px\)\)/)
    expect(css).toMatch(/\.game-hud-chip \{[^}]*margin-left: auto/)
  })
})

describe("selo do HUD abre o painel da decisão (Agente 3)", () => {
  it("aviso clicável dentro da live region; sem onNotice, selo de leitura", () => {
    // Os selos do tick dizem onde resolver ("desatole nas
    // Ordens", "ajuste a ração no HUD da viagem", "veja na
    // pausa"), mas eram texto morto: resolver pedia pausar e
    // caçar o painel no menu. Com onNotice o selo vira botão
    // dentro da mesma região status (anuncia a chegada e abre
    // o painel da decisão); sem ele, o selo segue leitura.
    const hud = (locale: "pt-BR" | "en-US", onNotice?: () => void) =>
      renderToStaticMarkup(createElement(Hud, {
        locale, nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar",
        cartStuck: true, passageReady: true, onNotice,
        onPause: () => {},
      }))
    for (const [locale, cart, passage] of [
      ["pt-BR",
        "Carro atolado na lama — desatole nas Ordens da família.",
        "Passagem do arco pronta — veja na pausa."],
      ["en-US",
        "Ox cart stuck in the mud — free it in Family orders.",
        "The next passage of the arc is ready — see the pause menu."],
    ] as const) {
      const html = hud(locale, () => {})
      expect(html).toContain(
        `<span role="status"><button class="game-hud-notice">${cart}</button></span>`,
      )
      expect(html).toContain(
        `<span role="status"><button class="game-hud-notice">${passage}</button></span>`,
      )
      // Sem onNotice o DOM é o de antes: selo de leitura.
      expect(hud(locale)).toContain(
        `<span class="game-hud-notice" role="status">${cart}</span>`,
      )
    }
    // Fiação: a página mapeia cada selo p/ o painel da decisão
    // (passagem de entrada no estoque, as demais na viagem),
    // reusando os abridores da pausa.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("noticeOpeners[panel]?.()")
    expect(page).toContain(
      "passagePanel={passage === ENTER ? PANEL_STOCK : PANEL_VOYAGE}",
    )
    const css = readFileSync("src/styles.css", "utf8")
    expect(css).toMatch(/button\.game-hud-notice \{[^}]*cursor: pointer/)
  })
})

describe("foco volta ao selo do HUD que abriu o painel (Agente 3)", () => {
  it("selo vigente recebe o foco; resolvido, o foco cai na pausa", () => {
    // Abrir o painel pelo selo desmonta o HUD (e o botão
    // focado); fechar remontava o HUD sem autoFocus e o foco
    // caía no corpo — teclado/leitor de tela perdia o lugar,
    // como o menu que abria painel antes do returnedPanel.
    // O selo que abriu recebe o foco de volta se ainda espera;
    // resolvido dentro do painel (desatolou), o foco cai no
    // botão de pausa em vez de sumir.
    const hud = (cartStuck: boolean) =>
      renderToStaticMarkup(createElement(Hud, {
        locale: "pt-BR", nearDoor: false, doorOpen: false, birds: false,
        controlsHint: "controles", pauseAria: "pausar",
        cartStuck, helpOffer: true,
        returnedNotice: "cartStuck.notice",
        onNotice: () => {}, onPause: () => {},
      }))
    const waiting = hud(true)
    expect(waiting).toMatch(
      /<button class="game-hud-notice" autofocus="">Carro atolado/,
    )
    expect(waiting).not.toMatch(/game-hud-pause"[^>]*autofocus/)
    expect(waiting).not.toMatch(
      /<button class="game-hud-notice" autofocus="">[^<]*ajuda/i,
    )
    const resolved = hud(false)
    expect(resolved).toMatch(/game-hud-pause"[^>]*autofocus/)
    expect(resolved).not.toContain('class="game-hud-notice" autofocus')
    // Fiação: a página guarda a chave do selo que abriu, passa
    // ao HUD e limpa junto do retorno de foco de uso único;
    // toast (códice/conquista) marca retorno p/ a pausa.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("returnedNotice={returnedNotice}")
    expect(page).toContain("setReturnedNotice(key)")
    expect(page).toContain("setReturnedNotice(null)")
  })
})

describe("dispensar toast/aviso devolve o foco à pausa (Agente 3)", () => {
  it("manual no último da fila arma o retorno; timer não rouba foco", () => {
    // Dispensar o último toast (ou o aviso de controle) com o
    // botão focado desmontava o focado e o foco caía no corpo —
    // teclado/leitor de tela perdia o lugar, como ao fechar
    // painel aberto pelo selo. O dispensar manual arma o mesmo
    // retorno do toast ("toast" -> pausa) e o HUD, já montado,
    // foca a pausa e consome o retorno; o timer de auto-dismiss
    // não arma nada (roubaria o foco de quem só está jogando) e
    // com próximo na fila o botão é reusado, foco fica nele.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain(
      "const dismissToast = (manual?: boolean) => {\n" +
      "    if (manual && len(codexToasts) === 1) setReturnedNotice(\"toast\")",
    )
    expect(page).toContain(
      "const dismissAchievement = (manual?: boolean) => {\n" +
      "    if (manual && len(achievementToasts) === 1) setReturnedNotice(\"toast\")",
    )
    expect(page).toContain("onNoticeReturn={() => setReturnedNotice(null)}")
    // Aviso de controle: dispensar focado idem.
    expect(page).toContain(
      "setReturnedNotice(\"toast\")\n" +
      "            setControllerPresence",
    )
    // Botão dispensa manual; o timer do useHeldToast, sem arg.
    for (const file of ["src/ui/CodexToast.tsx", "src/ui/AchievementsPanel.tsx"]) {
      const source = readFileSync(file, "utf8")
      expect(source).toContain("onDismiss: (manual?: boolean) => void")
      expect(source).toContain("onClick={() => onDismiss(true)}")
      expect(source).not.toContain("onClick={onDismiss}")
    }
    const codexToast = readFileSync("src/ui/CodexToast.tsx", "utf8")
    expect(codexToast).toContain("dismissRef.current()")
    // HUD já montado: autoFocus não basta, o efeito foca a
    // pausa e consome o retorno p/ dispensar de novo repetir.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain("pauseRef.current?.focus()")
    expect(shell).toContain("onNoticeReturn?.()")
  })
})

describe("ação que some/desabilita no painel devolve o foco (Agente 3)", () => {
  it("casca guarda o último focado e resgata p/ o Voltar sem rolar", () => {
    // Aceitar/recusar a ajuda desmonta a seção, a última troca
    // desabilita o botão, cumprir a ronda desabilita o Cumprir:
    // o focado some/desabilita e o foco caía no corpo dentro do
    // modal — teclado/leitor de tela perdia o lugar (só o recibo
    // anunciava). A casca guarda o último focado do overlay e,
    // se ele sumiu/desabilitou com o foco no corpo, foca o
    // último focável (o Voltar) sem rolar a vista; tudo
    // desabilitado (captura/busy) espera e devolve ao reabilitar.
    // Clique no texto (foco no corpo, focado antigo válido) não
    // rouba o foco de volta.
    const shell = readFileSync("src/ui/PanelShell.tsx", "utf8")
    expect(shell).toContain("lastFocusRef")
    expect(shell).toContain('listen(document, "focusin"')
    expect(shell).toContain("focusLostRef")
    expect(shell).toContain("document.activeElement !== document.body")
    expect(shell).toContain("preventScroll: true")
    expect(shell).toContain("ref={overlayRef}")
  })
})

describe("botão focado do HUD que desmonta devolve o foco à pausa (Agente 3)", () => {
  it("HUD guarda o último focado e resgata só se ele sumiu", () => {
    // O botão da porta só existe perto dela: focado no Tab e
    // andando p/ longe (WASD com o botão focado), ele desmontava
    // e o foco caía no corpo — teclado/leitor de tela perdia o
    // lugar, como a ação que some no painel antes do resgate da
    // casca. Idem selo do tick que resolve e chip dos aviários
    // quando a fase deixa de oferecê-lo. O HUD guarda o último
    // focado dele e, se ele sumiu com o foco no corpo, foca a
    // pausa; clique na cena (foco no corpo, botão ainda montado)
    // não rouba o foco de volta.
    const shell = readFileSync("src/ui/GameShell.tsx", "utf8")
    expect(shell).toContain("hudLastFocusRef")
    expect(shell).toContain("onFocus={event =>")
    expect(shell).toContain("!last.isConnected")
    expect(shell).toContain("document.activeElement === document.body")
  })
})

describe("reconectar com o dispensar focado devolve o foco à pausa (Agente 3)", () => {
  it("aviso some por reconexão sem derrubar o foco no corpo", () => {
    // O dispensar do aviso de controle mora fora do HUD (a
    // região do alerta sobrevive ao overlay), então o resgate
    // do HUD não o alcança: focado no Tab/d-pad e o controle
    // reconectando, o botão desmontava e o foco caía no corpo —
    // teclado/leitor de tela perdia o lugar, como no dispensar
    // manual antes do retorno. A página guarda o foco do botão
    // e, o aviso sumindo com o HUD aberto e o foco já no corpo,
    // arma o mesmo retorno à pausa; atrás de painel/pausa o
    // guardado limpa (o foco é do menu) e Tab p/ outro botão
    // limpa via onBlur — reconectar não rouba foco de quem joga.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain("warningDismissFocused")
    expect(page).toContain(
      "onFocus={() => warningDismissFocused.current = true}",
    )
    expect(page).toContain(
      "onBlur={() => warningDismissFocused.current = false}",
    )
    expect(page).toContain("if (!hudOpen) {")
    expect(page).toContain(
      "document.activeElement === document.body) setReturnedNotice(\"toast\")",
    )
  })
})

describe("confirmar de UI ligado ao clique (Agente 3)", () => {
  it("botão/link clica e o bus Interface toca o ui-confirmar", () => {
    // O evento ui-confirmar existia no catálogo e o slider
    // Interface nas configurações, mas nada tocava no bus ui:
    // o slider controlava silêncio. O clique de botão/link é o
    // confirmar de mouse, Enter nativo e gamepad (clique
    // programático) numa fiação só.
    const page = readFileSync("src/arca/ArcaPage.tsx", "utf8")
    expect(page).toContain('listen(window, "click", confirm)')
    expect(page).toContain('closest?.("button,a")')
    expect(page).toContain("engine().playUiConfirm()")
    // Porta do jogador soa no bus trabalho pelo mesmo gesto.
    expect(page).toContain("engine().playDoor(next)")
  })
})
