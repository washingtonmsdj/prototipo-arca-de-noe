// Localização da casca/HUD (rodada 8): estrutura de strings PT-BR/EN-US
// com troca de idioma persistida nas configurações (gameState.language).
//
// Escopo honesto: só a casca e o HUD (loading, título, HUD, pausa,
// configurações, ordens da família, HUD da viagem, casca das
// conquistas, casca do diário, casca do códice, escolha de versão
// salva, remapeamento de controles, objetivo vigente do HUD, toast
// de verbete novo, estação vigente do painel de estoque, catálogo
// web de conquistas/estatísticas, nomes dos grupos de animais
// (animalNames.ts), título/data/referência/corpo do diário, título/
// referência/nota de camadas/corpo do códice e avisos da página).
//
// Régua: docs/GLOSSARIO.md. Em EN: ark (nunca ship), gopher wood, bitumen,
// cubits, three decks, compartments, side door, clean/not clean, kind,
// seven pairs, raven/dove, round (nunca patrol), building site (nunca
// shipyard), referências "Gen 6:15" (nunca misturar com "Gn"). O nome do
// jogo em EN não está decidido: mantém-se o título vigente nos dois
// idiomas. Nome de tradição (R) anda etiquetado; camada nunca muda na
// tradução e ressalva ("provavelmente") nunca some.

import { SEASON_LABELS } from "../game/logistics"
import { OBJECTIVE_TEXT } from "../game/state"
import { str, entries, fromEntries, keys, split, len, isNum, isStr, map, slice, has, idx, replace, flatMap } from "../game/rows"

export type Locale = "pt-BR" | "en-US"

export const LOCALES: readonly Locale[] = ["pt-BR", "en-US"]
export const DEFAULT_LOCALE: Locale = "pt-BR"

/** Casca em inglês? (Agente 3: o teste de idioma mora uma vez só.) */
export const isEn = (locale?: Locale): boolean => locale === "en-US"

/** Valor de exibição no idioma: EN quando existe, senão o PT. */
export function localized<T>(locale: Locale | undefined, en: T | undefined, pt: T): T {
  return isEn(locale) ? en ?? pt : pt
}

/** Normaliza qualquer valor guardado; desconhecido volta ao padrão PT. */
export function parseLocale(raw: unknown): Locale {
  return has(LOCALES, raw as Locale) ? (raw as Locale) : DEFAULT_LOCALE
}

// PT agrupado por prefixo (Agente 3, enxugar JS): cada grupo é uma
// linha "chave|valor" separada por "~" (como o EN_VALUES), "#N" é
// valor idêntico já declarado e objetivo/estação vêm das tabelas do
// núcleo sem duplicar texto. PT abaixo reconstrói as chaves
// completas na mesma ordem; ShellStringKey deriva de PtGroups.
const PT_GROUPS: { [P in keyof PtGroups]: string | Record<string, string> } = {
  // Loading
  loading: "aria|Carregando~eyebrow|Gênesis 6–7~retry|Tentar de novo~error|Falha ao carregar um arquivo da arca.~ready|Arca pronta.~preparing|Preparando a arca…~progress|Carregando a arca… {loaded} de {total} arquivos",
  // Título / slots / menu principal
  title: "aria|Tela inicial~eyebrow|Gênesis 6–7 · reconstrução interpretativa~tagline|300 × 50 × 30 côvados (Gn 6.15) · três pavimentos (Gn 6.16) · 162 grupos de animais alocados pelo planejamento do jogo~slotsAria|Slots de save~slotEmpty|vazio~slotName|Nome do slot~menuAria|Menu principal~continue|Continuar~savedAt|salvo em {date}~newGameWarning|Começar de novo apaga o progresso do slot “{name}” (porta e ponto de exploração). Os outros slots ficam intactos.~confirmNewGame|Confirmar novo jogo~back|Voltar~newGame|Novo jogo~settings|Configurações~codex|Códice~codexNote|texto, reconstrução e tradição~journal|Diário da família~journalNote|o registro da espera~achievements|Conquistas~achievementsNote|marcos e estatísticas da partida~credits|Créditos e fontes~creditsNote|base bíblica e reconstrução~lab|Laboratório de fauna (dev)~footGamepad|Gamepad: d-pad/analógico navega, {confirm} confirma, {back} volta, {pause} pausa.",
  // Objetivo
  objective: "current|Explore a arca finalizada e os recintos; no modo construção (dev), o objetivo acompanha a obra e a cena a executa.",
  // HUD
  hud: "objective|Objetivo~pauseAria|Pausar ({pause})~closeDoor|Fechar a porta~openDoor|Abrir a porta~controls|WASD/setas mover · {run} correr · arrastar câmera · roda zoom · {pause} pausa · gamepad: {interact} interage~backToEntrance|Voltar à entrada~goToAviaries|Ir aos viveiros de aves~controllerDisconnected|Controle desconectado. Reconecte ou continue no teclado/mouse.~controllerDismiss|Dispensar aviso de controle",
  // Pausa
  pause: "aria|Pausa~title|#41~menuAria|Menu de pausa~resume|Continuar jogando~settings|#20~orders|Ordens da família~codex|#21~journal|#23~achievements|#25~achievementsNote|#26~credits|#27~creditsNote|#28~voyage|HUD da viagem~voyageNote|estado real da viagem~stock|Estoque e alimento~stockNote|canteiro e provisão antes do embarque~work|A obra por etapa~workNote|módulos, material faltante e ajudantes~plan|Planta da arca~planNote|recintos por pavimento e embarque~noticeFocus|Pausado: a janela perdeu o foco. O jogo não retoma sozinho — continue quando estiver pronto.~noticeController|Pausado: o controle foi desconectado. Reconecte ou continue no teclado/mouse.~saveAndTitle|Salvar e voltar ao título~slotNote|Slot “{name}” · último save: {date}",
  // Configurações
  settings: "aria|#20~title|#20~language|Idioma~languagePartial|Casca, HUD, diário e códice neste idioma.~quality|Qualidade gráfica~qualityLow|Baixa (sem sombras, DPR 1)~qualityMedium|Média (sombras, DPR até 1,25)~qualityHigh|Alta (sombras, DPR até 1,5)~sensitivity|Sensibilidade da câmera: {value}×~sensitivityNote|Aplicada à câmera ao voltar ao jogo (mouse e controle); no desktop, valores próprios do remapeamento têm prioridade.~audio|Áudio~audioNote|Sons essenciais e ambiente contínuo (rio, mata, murmúrio da aldeia, interior da arca, chuva no casco, águas em deriva, vento da baixa, terra seca na saída, fogo do altar e o mundo voltando no arco) sintetizados no aparelho, sem música de fundo nem dublagem nesta build. A lira só aparece rara, dedilhada pela família na refeição ou na espera dentro da arca, com a fonte declarada na tela. Chamadas curtas de trabalho, esforço, aviso e confirmação são sons de voz sem palavras, com legenda; nenhuma frase é dublada.~audioBusVolume|{label}: {value}%~audioBus.master|Geral~audioBus.musica|Música (lira diegética)~audioBus.ambiente|Ambiente~audioBus.trabalho|Trabalho e efeitos~audioBus.animais|Animais~audioBus.vozes|Chamadas de voz~audioBus.ui|Interface~soundCaptions|Legendas de som essencial~soundCaptionsNote|Descrevem sons que importam para jogar (animais chegando, selagem, chuva no casco), sempre com sinal visual correspondente.~captionScale|Tamanho da legenda de som: {value}%~captionBackground|Fundo sólido atrás da legenda de som~captionPreview|Prévia da legenda~captionPreviewNote|Prévia declarada de como a legenda aparece; não é um som tocando agora.~accessibility|Acessibilidade~fontScale|Tamanho da fonte da interface: {value}%~highContrast|Contraste alto (fundo sólido, foco reforçado)~reduceMotion|Reduzir movimento da interface~development|Desenvolvimento~constructionMode|Modo construção (dev)~constructionModeNote|Desligado por padrão. Ligado, a cena avança a construção a partir do estado do slot ativo e salva o progresso nele; desligado, volta à arca finalizada sem avançar o tempo.~controls|Controles e remapeamento~back|#18",
  // Legendas essenciais
  caption: "animaisChegando|[animais se aproximando]~animalSofrimento|[animal inquieto]~selagem|[a porta se fecha]~chuvaCasco|[chuva forte no casco]~ventoBaixa|[vento e águas baixando]~corvo|[corvo em voo]~pombaPouso|[pomba pousando]~pombaAfasta|[pomba se afastando]~liraRefeicao|[lira dedilhada na refeição da família]~liraEspera|[lira dedilhada na espera da família]~chamadaTrabalho|[chamada de trabalho]~chamadaEsforco|[esforço]~chamadaAviso|[aviso chamado]~chamadaConfirmacao|[confirmação curta]",
  // Ordens da família
  orders: "aria|#46~title|#46~intro|Os sete ajudantes são a família de Noé (Gn 6.18; 7.13). Nome com selo R vem do Livro dos Jubileus — Gênesis não nomeia as mulheres. A função de cada um é criação do jogo (E).~nameTradition|nome da tradição posterior (Jubileus)~nameText|nome no texto de Gênesis~helperFallback|ajudante~target|alvo: {id}~orderOf|Ordem de {name}~back|#18~carrying|carregando {parts}~carryingWood|{count} madeira~carryingBitumen|{count} betume~noLoad|sem carga~order.idle|Descansar / aguardar~order.wood|Coletar madeira de gofer~order.bitumen|Coletar betume~order.transport|Transportar para a obra~order.work|Trabalhar no módulo~phase.idle|aguardando ordem~phase.collecting|coletando~phase.transporting|transportando~phase.delivering|entregando material~phase.working|trabalhando na obra~role.wife|estoque e casa~role.shem|medidas, andaimes e ronda~role.ham|carga pesada e animais grandes~role.japheth|madeira do casco e betume~role.shemWife|aves e animais pequenos~role.hamWife|água, limpeza e substrato~role.japhethWife|sementes, grãos e alimento",
  // Nomes
  name: "shem|Sem~ham|Cam~japheth|Jafé",
  // HUD da viagem
  voyage: "roundsAria|Rondas do dia~roundCurrent|atual~roundDone|cumprida~roundUpcoming|por vir~rationLabel|Ração da família e dos animais~round.dawn|ronda do amanhecer~round.midday|ronda do meio-dia~round.evening|ronda do entardecer~round.vigil|vigília da noite~roundShort.dawn|amanhecer~roundShort.midday|meio-dia~roundShort.evening|entardecer~roundShort.vigil|#155~task.dawn|Água fresca nos cochos e ração dos diurnos~task.midday|Limpeza, substrato e manutenção por pavimento~task.evening|Segunda água, ração dos noturnos e fechar compartimentos~task.vigil|Ouvir, acalmar e registrar no diário~ration.rationed|Ração racionada~ration.normal|Ração normal~ration.generous|Ração generosa~rationNote.rationed|Estica o estoque; animais e família sentem.~rationNote.normal|O ritmo planejado do estoque.~rationNote.generous|Todos comem bem; o estoque desce mais rápido.~phase.rain|Chuva intensa~phase.waters|Águas prevalecem~phase.rest|Repouso e baixa das águas~phase.tops|Topos dos montes à vista~phase.birds|Corvo e pomba~phase.finalWait|Cobertura removida, espera final~internalDate|ano {year}, mês {month}, dia {day}~provision|Provisão guardada: {days} {unit} · {signal}~dayOne|dia~dayMany|dias~signal.plenty|estoque folgado~signal.fair|estoque justo~signal.short|estoque curto — racionar é decisão da família~signal.critical|estoque crítico — cada ronda conta~signal.empty|sem provisão guardada~ravenBack|Corvo: enviado, vai e volta (Gn 8:7)~ravenNotSent|Corvo: ainda não enviado~doveNotSent|Pomba: ainda não enviada~doveSend|{n}º envio {result}~doveResult.returned|voltou sem nada~doveResult.leaf|voltou com folha de oliveira~doveResult.notReturned|não voltou~doveHistory|Pomba: {history}~doveWait|Pomba: {history} · esperar {days} {unit} antes do próximo envio~energy.rested|Família descansada~energy.tired|Família cansada — vigília cobra amanhã~energy.exhausted|Família exausta — alguém precisa dormir na próxima ronda",
  // Ano dentro / rondas
  inside: "title|Rondas do ano dentro~choose|Distribua as prioridades desta ronda: a família cobre até {capacity}. O que ficar para depois aparece como sinal, não como número.~selected|{selected} de {capacity} prioridades escolhidas~perform|Cumprir a ronda~readOnly|Prioridades em leitura nesta tela.~error|A ronda não foi cumprida§~careTitle|Cuidado por classe~careCalm|Todas as classes calmas nesta ronda.~objectiveCalm|{round}: água, ração e sinais em dia.~objectiveAttention|{round}: {class} — {signal}.~observation|grupo em observação: {group}~nextVigil|Próxima vigília: {name}~familyTitle|Descanso da família~rest.rested|descansado~rest.tired|cansado~rest.exhausted|exausto~compost.ok|Compostagem selada em dia~compost.late|Limpeza atrasada; a compostagem selada aguarda rodízio~compost.dry|Precisa de substrato seco sobre a compostagem selada~carnivore.ok|Ração dos carnívoros: estoque suficiente, preparo fora de cena~carnivore.low|Ração dos carnívoros: estoque baixo, preparo fora de cena~carnivore.empty|Ração dos carnívoros: estoque esgotado~task.water|Água fresca e cochos limpos~task.dayFeed|Ração dos diurnos~task.nightFeed|Ração dos noturnos~task.carnivoreFeed|Ração armazenada dos carnívoros (preparo fora de cena)~task.cleaning|Limpeza e compostagem selada~task.bedding|Substrato seco e vedação~task.upkeep|Manutenção e faixa de luz~task.signs|Ronda de sinais e recinto de observação~task.familyMeal|Refeição da família e descanso~class.largeHerbivores|Grandes herbívoros~class.cleanFlock|Rebanho limpo~class.carnivores|Carnívoros e feras~class.smallMammals|Pequenos mamíferos~class.birds|Aves~class.reptiles|Répteis e anfíbios~class.invertebrates|Insetos e invertebrados~signal.calm|calmos~signal.restless|inquietos~signal.damp|recinto úmido demais~signal.heavyAir|ar pesado no pavimento~signal.notEating|não comeu~signal.tooQuiet|quieto demais~signal.illness|sinal de doença — precisa de observação~signal.observation|em recinto de observação~signal.recovering|se recuperando~event.roundDone|Ronda cumprida: {round}.~event.offHour|Fora de hora, não rendeu: {task}.~event.signal|{class}: {signal}.~event.illness|{class}: sinal de doença observado.~event.observation|{class}: grupo levado ao recinto de observação.~event.recovery|{class}: grupo se recuperando, fora da observação.~event.compost|Compostagem selada atualizada.~event.familyMeal|A família comeu e descansou junta.~event.vigil|Vigília da noite cumprida.~event.timePasses|O diário narra a passagem até o próximo dia de ronda.~event.defeat|A provisão não sustentou a espera.",
  // Embarque
  embark: "aria|Embarque dos animais~title|Embarque~total|{embarked} de {total} grupos a bordo · {units} de {totalUnits} unidades~deck1|Pavimento inferior~deck2|Pavimento intermediário~deck3|Pavimento superior~deckOther|Pavimento {deck}~deckLine|{embarked}/{total} grupos · faltam {remaining}~nextReady|Próximo a vir: {name} — lugar pronto~nextWaiting|Na fila: {name} — aguardando preparo~allAboard|Todos os grupos a bordo~waitingEnclosure|{count} aguardando recinto~waitingRamp|{count} aguardando rampa~waitingDoor|{count} aguardando a porta",
  // Estoque
  stock: "aria|#55~title|#55~note|Material do canteiro e alimento guardado antes do embarque (Gn 6:21). Reunir alimento consome tempo da obra.~wood|Madeira de gofer~pitch|Betume~stockLine|{stock} no estoque · {carrying} carregando~food|Alimento guardado: {days} dias de provisão · {signal}~foodMissing|Faltam {missing} dias para o mínimo de selagem ({min} dias).~foodReady|Alimento alcança o mínimo de selagem ({min} dias); obra e embarque seguem condições próprias.~season|Estação vigente: {season} (mexe no tempo de reunir).~gather|Reunir alimento: +{days} dias de provisão (≈{minutes} min de jogo)~gathered|Alimento reunido: +{days} dias; total guardado {total} dias.~gatherError|Não foi possível reunir alimento§",
  // Obra
  work: "aria|#57~title|#57~note|Módulos da reconstrução do jogo: progresso, material que falta entregar na frente atual e quem está em cada módulo.~total|{done} de {total} módulos concluídos~missing|faltam {wood} de madeira de gofer e {pitch} de betume~missingNone|material da frente entregue~helpersOnWork|{count} ajudantes na obra agora~stage|Etapa {stage}~stage1|terreno e berços temporários~stage2|base do casco~stage3|armações e piso inferior~stage4|pisos e rampas~stage5|laterais, porta e cobertura~stage6|recintos, depósitos e alojamentos~stageCount|{done}/{total} módulos~stageDone|etapa concluída~stageWaiting|aguardando a etapa anterior~available|{count} módulos disponíveis~helpers|na etapa: {names}~focusTitle|Módulos em foco~visual.ghost|aguardando material~visual.receiving|recebendo material~visual.ready|pronto para trabalhar~visual.raising|erguendo~workFraction|{percent}% do trabalho do módulo~kind.support|Berço temporário~kind.hullBase|Base do casco~kind.frame|Armação~kind.floorLower|Piso inferior~kind.floorMiddle|Piso intermediário~kind.floorUpper|Piso superior~kind.hullSide|Lateral do casco~kind.hullEnd|Extremidade do casco~kind.roof|Cobertura~kind.enclosure|Recinto~kind.access|Acesso~kind.storage|Depósito e alojamento",
  // Planta
  plan: "aria|Planta da arca por pavimento~title|#59~note|Planta esquemática da reconstrução do jogo: cada marca é a posição planejada do recinto, não o tamanho dele. O que não tem posição planejada não ganha lugar inventado — vai para a lista abaixo da planta.~total|{aboard} de {total} grupos a bordo · {unitsAboard} de {unitsTotal} unidades de planejamento · {plotted} de {enclosures} recintos na planta~deckLine|{aboard}/{total} grupos a bordo · {ready} prontos para vir~deckAria|Planta do pavimento: {cells} recintos posicionados~legendTitle|Legenda~status.aboard|a bordo~status.ready|pronto para vir — lugar e caminho livres~status.building|recinto ainda não concluído~status.waitingPath|recinto pronto, aguardando rampa ou porta~cellAria|{name}: {status}~cellNoGroup|Recinto sem grupo dono no planejamento~unplacedTitle|Sem recinto dedicado no planejamento ({count})~unplacedNote|Estes grupos têm pavimento definido, mas nenhum módulo-recinto próprio: ficam listados aqui, sem posição inventada na planta.~unpositionedTitle|Recintos sem posição na planta ({count})~unpositionedNote|A posição conhecida destes recintos não basta para plotá-los; eles aparecem em lista, não na planta.~precision.section|só seção longitudinal~precision.none|sem âncora~precision.enclosure|posição de recinto~unanchoredTitle|Acessos e depósitos sem âncora ({count})~unanchoredNote|Porta, rampas e depósitos não têm posição definida na planta; ela não inventa lugar para eles.~embark.aboard|#326~embark.ready|pronto para vir~embark.waitingEnclosure|aguardando recinto~embark.waitingRamp|aguardando rampa~embark.waitingDoor|aguardando a porta~quantity|{quantity} unidades~visual.done|concluído~selectHint|Toque numa marca para ver o grupo e o estado.",
  // Avisos da página
  page: "sceneError|Não foi possível carregar a arca. Recarregue a página.~saveBridgeMissing|O aplicativo desktop não está disponível para resolver.~saveChosenLoaded|Versão escolhida carregada. As outras cópias continuam em backup.~saveChosenStored|Versão escolhida guardada no desktop. As outras cópias continuam em backup; o formato não foi importado para esta sessão.~saveResolveFailed|Não foi possível promover esta versão. Nenhuma cópia foi apagada; tente de novo.~ordersNote|A ordem é registrada e salva no slot; a execução no tempo e na cena ainda não roda — ninguém se move por ela ainda.~ordersNoteConstruction|Modo construção ligado: a ordem entra no estado do slot e a cena avança o tempo; fase, carga e objetivo acompanham o progresso.~ordersError|A ordem não foi registrada§~journalNote|Páginas conforme o momento real da história; fora do modo construção, a cena não avança a história sozinha.~journalNoteConstruction|Páginas conforme o momento real da história; no modo construção, a cena avança o tempo e o estado do slot ativo.~voyageAria|#53~voyageTitle|#53~voyageNote|Valores reais do estado da viagem: cumprir a ronda executa as prioridades e salva no slot. Sem barra de dias restantes — a família não sabia quanto faltava.~back|#18",
  // Fim de arco / modo livre
  end: "aria|Fim da campanha: a aliança e o arco~eyebrow|Gênesis 9.8–17~title|A aliança e o arco~body|A campanha termina aqui, no arco nas nuvens: sinal dado, não prêmio conquistado. A aliança alcança Noé, a descendência e toda criatura viva que saiu da arca — nunca mais as águas destruirão a terra dessa forma.~summary|Registro da partida: {codex} verbetes do códice abertos · {achievements} marcos alcançados. O arco não entra nessa conta: não é conquista.~freeMode|Continuar no modo livre~freeModeNote|Pós-história criada pelo jogo (E): habitar sem prazo nem derrota — no modo construção, o vale do pouso; fora dele, a arca finalizada. Não é capítulo escondido de Gênesis.~credits|Ver créditos e fontes~titleScreen|#63~freeModeObjective|Modo livre (pós-história, E): sem objetivo obrigatório. A campanha terminou no arco (Gn 9.8–17).",
  // Créditos
  credits: "aria|#27~title|#27~intro|Este jogo é uma reconstrução interpretativa. O que o texto afirma, o que inferimos, o que a tradição posterior conta e o que criamos para jogar andam etiquetados — T, I, R e E — no códice e no diário.~spineTitle|Espinha do relato (T)~spine|Gênesis 4–11, com Gênesis 6–9 como centro. Referências cruzadas (Levítico 11; Ezequiel 14; Hebreus 11; 1 e 2 Pedro) entram etiquetadas, nunca como se fossem Gênesis.~layersTitle|Camadas de certeza~layers|T — o texto afirma. I — inferência fundamentada sobre um vazio. R — tradição posterior (ex.: nomes das mulheres no Livro dos Jubileus; Gênesis não as nomeia). E — criação do jogo, como os 162 grupos e as 1.092 unidades de planejamento dos animais, que são reconstrução nossa, não lista do texto.~consultedTitle|Consulta~consulted|Comentários e referência lidos como leituras, não como árbitros: Calvino, Clarke e Keil e Delitzsch sobre Gênesis 6 e 9; Bible Odyssey; Jewish Encyclopedia; Cambridge e Constable sobre Gênesis 10. Paráfrase própria; nenhuma tradução protegida copiada em volume.~choicesTitle|Escolhas declaradas~choices|Sete pares dos limpos e das aves, um par dos demais (Gn 7.2–3, leitura da maioria das traduções modernas). Animais adultos jovens, juvenis nos grandes: a idade é vazio do texto, decisão de design. A campanha termina no arco; a vinha de Gênesis 9.20–27 fica no códice, sem virar fase.~teamNote|Créditos de equipe, data e preço ainda não estão definidos e por isso não aparecem aqui. Nada nesta tela inventa lançamento.~languageNote|Texto desta tela, da casca, do diário e do códice em português e inglês.~back|#18",
  // Conquistas (casca do painel; nomes/descrições seguem do catálogo)
  achievements: "aria|Conquistas e estatísticas~introCount|{reached} de {total} marcos alcançados nesta partida.~introDesktop|Definições da versão desktop; o estado vem do jogo, e o registro na Steam depende da conta conectada.~introWeb|Registro local desta partida — na web não há Steam, e nada aqui finge desbloqueio na conta.~reached|alcançada~hidden|Marco oculto da história — aparece quando for alcançado.~moment|momento {moment}~layer|camada {layer}~onWay|a caminho~statsTitle|Estatísticas da partida~dashNote|“—” é valor que o jogo ainda não registra nesta partida, não zero. O arco da aliança não é conquista: é sinal dado, não troféu (Gn 9:8-17).",
  // Diário (casca do painel; entradas seguem do catálogo em PT)
  journal: "introCount|{written} de 19 páginas escritas. O fato de cada página vem do relato~introVoice|com a referência; a voz de quem registra é criação do jogo~introReconstruction|sobre reconstrução~introEnd|— nenhuma fala aqui é citação. A espera não tem medidor: tem registro.~search|Buscar no diário~searchPlaceholder|oliveira, betume, vigília…~acts|Atos~allActs|Todos os atos~pages|Páginas do diário~empty|Nenhuma página com esse termo.~unwritten|Página ainda não escrita~detailNote|Momento {moment} · {act}. Registro parafraseado do jogo (E/I) sobre o fato do texto (T).~lockedHint|Esta página ainda não foi escrita. Ela nasce no momento {moment} da história.~lockedNote|O diário registra o que já passou; o futuro é espera.",
  // Códice (casca do painel; verbetes seguem do catálogo em PT)
  codex: "legend|Legenda das camadas~search|Buscar verbete~searchPlaceholder|gofer, porta, pomba, Gênesis 6…~categories|Categorias do códice~allCategories|Todas~entries|Verbetes~empty|Nenhum verbete encontrado para essa busca.~newEntry|novo~locked|bloqueado~choose|Escolha um verbete. Cada um mostra a camada: o que o texto afirma, o que é reconstrução, tradição posterior ou criação do jogo.~category|Categoria: {category}~layers|Camadas: {layers}~lockedHint|Avance na história até o momento {moment} para abrir este verbete.~layerT|o texto afirma~layerI|reconstrução fundamentada~layerR|tradição posterior~layerE|criação do jogo",
  // Escolha de versão salva (tela inteira; nada é apagado)
  saveChoice: "aria|Escolha da versão salva~title|Versões salvas~intro|Encontramos mais de uma versão guardada. Escolher uma não apaga as outras: elas continuam em backup neste computador.~file|Arquivo: {slot}~localBackups|{count} backup(s) local(is) fora da sincronização~fallbackTitle|Versões em conflito~fallbackDetail|Escolha qual versão continua; as outras ficam em backup.~confirm|Continuar com esta versão? A versão atual é fotografada antes e as outras cópias seguem em backup — nada é apagado.~promoting|Guardando e promovendo…~confirmButton|Confirmar esta versão~continueWith|Continuar com esta versão~decideLater|Decidir depois~decideLaterNote|nenhuma versão é apagada; o conflito continua guardado~divergentTitle|Duas versões da mesma partida~divergentDetail|Este computador e outro jogaram a partir da mesma base. Escolha qual versão continua — as outras ficam guardadas em backup, nada é apagado.~unknownOriginTitle|Versão de origem desconhecida~unknownOriginDetail|Chegou uma versão que este computador não reconhece (sincronização parcial ou edição fora do jogo). Escolha qual versão continua — as outras ficam guardadas em backup.~corruptedTitle|Save atual ilegível~corruptedDetail|O arquivo atual não pôde ser lido, mas há cópias guardadas. Escolha qual cópia restaurar — as demais continuam em backup.~newerSaveTitle|Save de uma versão mais nova do jogo~newerSaveDetail|Esta partida foi salva por uma versão mais nova e não será sobrescrita aqui. Atualize o jogo para continuar nela; até lá, ela fica intacta.~originCurrentOther|Versão atual (veio de outro computador)~originCurrentHere|Versão atual neste computador~originSyncedCopy|Cópia anterior sincronizada~originLastSeen|Última versão vista neste computador~originLocalBackup|Backup guardado neste computador~originStoredCopy|Cópia guardada~noSummary|Sem resumo de slots nesta cópia.~unnamedSlot|Slot sem nome~active|ativo~loadError|Não foi possível verificar as versões salvas neste computador.",
  // Remapeamento de controles (tela inteira; persistência no desktop)
  remap: "aria|#98~title|Controles~webNote|O remapeamento persistido vive no aplicativo desktop (Steam). Nesta prévia web valem os controles padrão: WASD/setas movem, E interage, Shift corre, Esc pausa — e o gamepad navega nos menus.~loading|Lendo controles…~captureKeyboard|Aperte uma tecla ou clique para “{action}” (Esc cancela).~captureGamepad|Aperte um botão do controle para “{action}” (Esc cancela).~resetSet|Restaurar conjunto~remapped|remapeado~keyAria|Tecla de {action}: {label}. Ativar para remapear.~noKey|sem tecla~removeKey|Remover tecla de {action}~buttonAria|Botão do controle de {action}: {label}. Ativar para remapear.~noButton|sem botão~removeButton|Remover botão do controle de {action}~default|padrão~camera|Câmera~mouseSensitivity|Sensibilidade do mouse: {value}×~gamepadSensitivity|Sensibilidade do controle: {value}×~deadzone|Zona morta do analógico: {value}~invertMouseY|Inverter Y do mouse~invertGamepadY|Inverter Y do controle~resetAll|Restaurar todos os controles~noBridge|Remapeamento persistido só no aplicativo desktop.~cameraNoBridge|Ajuste de câmera persistido só no aplicativo desktop.~loadError|Não foi possível ler os controles do aplicativo.~saveError|Não foi possível gravar o controle.~resetError|Não foi possível restaurar os controles.~cameraSaveError|Não foi possível gravar a câmera.~conflict|Conflito: já usado por {names}¶~conflictUnknown|Conflito com outra ação¶~reserved|Tecla reservada do aplicativo (F11/F5)¶~invalidCode|Tecla não aceita para remapeamento¶~invalidButton|Botão de controle não aceito¶~notRemappable|Esta ação não é remapeável (analógico/gatilho ficam no layout do Steam Input).~refused|O aplicativo recusou a alteração¶",
  // Objetivo vigente do HUD: PT vem da tabela do núcleo (uma vez só)
  objectiveText: {
    ...OBJECTIVE_TEXT,
    detailWork: "Obra {value}",
    detailEmbark: "embarque {value}",
    detailProvision: "provisão {days} dias",
    detailDeadline: "prazo da obra: {hours} de jogo",
  },
  // Toast de verbete novo (título no idioma da casca, como o códice)
  codexToast: "newEntry|Novo verbete no códice: {title}~extraOne| (+1 verbete)~extraMany| (+{count} verbetes)~open|Abrir códice~dismiss|Dispensar~dismissAria|Dispensar aviso",
  // Estação vigente (painel de estoque): PT vem da tabela do núcleo,
  // uma vez só; o resumo guarda o id e a UI traduz.
  seasonName: SEASON_LABELS,
  // Ração da viagem (Agente 3): grupo no fim para não deslocar os
  // índices numéricos de dedup das chaves anteriores.
  voyageRation: "error|Não foi possível mudar a ração§",
  // Modo de jogo do novo jogo (Agente 3): grupo no fim, mesmo motivo.
  difficulty: "label|Modo de jogo~historia|História~historiaNote|sem derrota por prazo ou fome; a obra espera o seu tempo~padrao|Padrão~padraoNote|prazo da obra, pressão da provisão e derrota possível",
  // Derrota do modo padrão (Agente 3): grupo no fim, mesmo motivo.
  defeat: "aria|Fim da partida: derrota no modo padrão~title|A partida termina aqui~bodyPrazo|O prazo da obra se esgotou antes de a arca ficar pronta.~bodyFome|A provisão não sustentou a família e os animais até o fim da espera.~note|É a regra do modo padrão que você escolheu: o relato não é reescrito e esta partida não continua. O slot fica como está; na tela inicial você pode começar de novo, e no modo História não há derrota por prazo ou fome.",
  // Oferta de ajuda do vizinho (Agente 3): grupo no fim, mesmo motivo.
  helpOffer: "title|Ajuda por um dia~body|Um vizinho ajuda por um dia e depois vai embora: {cost} dias de provisão por {wood} de madeira e {bitumen} de betume.~accept|Aceitar a ajuda~refuse|Recusar~error|Não foi possível responder à oferta§",
  // Escambo com vizinhos (Agente 3): grupo no fim, mesmo motivo.
  trade: "title|Escambo com vizinhos (sem moeda)~body|Entregar {give} por {receive} · restam {remaining} · {minutes} min~action|Trocar~error|Não foi possível trocar§~neighbor.ferreiro|Ferreiro~neighbor.agricultor|Agricultor~neighbor.pastor|Pastor~resource.madeira|madeira de gofer~resource.betume|betume~resource.alimento|dias de provisão",
  // Transporte da família (Agente 3): grupo no fim, mesmo motivo.
  transport: "title|Transporte da família~current|{tier} · capacidade {capacity} por viagem · obra {progress}%~tier.ombro|Ombro e vara de carga~tier.treno_jumento|Trenó e jumento com alforjes~tier.carro_bois|Carro de bois de roda maciça~stuck|O carro está atolado na lama; desatolar leva {minutes} min e não perde material.~body|{cost} · {minutes} min · libera aos {unlock}% da obra · capacidade {capacity} por viagem~action.treno|Fazer trenó e jumento~action.carro-construir|Construir o carro~action.carro-troca|Trocar pelo carro~action.desatolar|Desatolar o carro~error|Não foi possível mudar o transporte§",
  // Passagens do arco (Agente 3): entrar/sair/altar/oferta/aliança —
  // grupo no fim, mesmo motivo. Quem fecha a porta é Deus (Gn 7:16):
  // a ação do jogador é reunir a família e entrar, nunca "selar".
  passage: "action.entrar|Reunir a família e entrar na arca~note.entrar|Obra completa, animais dentro e provisão guardada. Quem fecha a porta é Deus (Gn 7:16); depois de entrar, não há volta ao canteiro.~action.sair|Sair da arca~note.sair|A terra está seca. A família e os animais saem por grupos (Gn 8:15-19).~action.altar|Erguer o altar~note.altar|O primeiro ato em terra seca (Gn 8:20), antes de plantar ou morar.~action.oferta|Oferecer o holocausto~note.oferta|Um de cada grupo limpo presumido; de cada grupo ficam treze. Casais únicos nunca são oferecidos.~action.alianca|A aliança e o arco nas nuvens~note.alianca|A promessa é dada, não conquistada: nunca mais as águas destruirão a terra (Gn 9:8-17).~error|Essa passagem ainda não é possível§",
  // Trabalho do Noé (Agente 3): grupo no fim, mesmo motivo.
  playerWork: "title|Trabalhar junto~body|Carga {carrying}/{capacity} · estoque {wood} madeira, {pitch} betume · {trees} árvores de pé. Cada ação consome tempo da obra.~deposit|Depositar a carga no estoque~error|Não foi possível trabalhar agora§",
  // Bloqueios de entrada no painel de estoque (Agente 3): grupo no
  // fim, mesmo motivo; código estável do núcleo, alimento à parte.
  seal: "title|Para entrar, ainda falta:",
  // Marco da viagem no recibo da ronda (Agente 3): grupo no fim,
  // mesmo motivo; id estável do núcleo (VOYAGE_MILESTONES).
  insideMarco: "line|Marco: {marco}.~rainEnds|quarenta dias de chuva cumpridos (Gn 7:12)~watersPrevail|repouso nos montes de Ararate (Gn 8:4)~mountainTops|cumes dos montes à vista (Gn 8:5)~windowAndRaven|tempo da abertura e do corvo (Gn 8:6-7)~groundDrySurface|cobertura removida (Gn 8:13)~earthDry|terra seca; tempo de sair (Gn 8:14)",
  // Nome relacional da família no HUD da viagem (Agente 3): grupo
  // no fim, mesmo motivo; o núcleo só diz o id, a casca nomeia —
  // sem isto "Esposa de Noé" vazava PT na casca em EN.
  familyName: "noe|Noé~esposa|Esposa de Noé~sem|#144~cam|#145~jafe|#146~mulher-sem|Mulher de Sem~mulher-cam|Mulher de Cam~mulher-jafe|Mulher de Jafé",
  // Planta depois da saída (Agente 3): grupo no fim, mesmo motivo;
  // sem isto a planta dizia "a bordo" com os grupos já soltos
  // (Gn 8:15-19), como o HUD de embarque dizia antes de sumir.
  planExit: "status|saíram da arca",
  // Abas de pavimento da planta (Agente 3): grupo no fim, mesmo
  // motivo; nome próprio do seletor, não o do diálogo da planta.
  planDeck: "aria|Pavimento mostrado na planta",
  // Prioridades da ronda (Agente 3): grupo no fim, mesmo motivo;
  // nome próprio do grupo de escolha, não o título da seção.
  insideTasks: "aria|Prioridades da ronda",
  // Nota de modo do códice (Agente 3): grupo no fim, mesmo motivo;
  // o verbete bloqueado manda avançar na história, mas fora do modo
  // construção a cena não avança a história (como o diário declara).
  codexMode: "note|Segue o momento da história; fora do modo construção, ela não avança sozinha.~noteConstruction|Segue o momento da história; no modo construção, a cena avança o tempo do slot ativo.",
  // Nota de modo das conquistas (Agente 3): grupo no fim, mesmo
  // motivo; a não alcançada diz "a caminho", mas fora do modo
  // construção a cena não avança a história (como códice/diário).
  // Texto idêntico ao do códice: entra por índice (#602/#603).
  achievementsMode: "note|#602~noteConstruction|#603",
  // Nota de modo da planta (Agente 3): grupo no fim, mesmo motivo;
  // fora do modo construção a planta mostra a arca finalizada com
  // 162/162 a bordo sobre um save ainda no início da história.
  planMode: "note|Arca finalizada que você explora: todos a bordo; explorar não avança a história.~noteConstruction|#603",
  // Títulos de seção restantes (Agente 3): grupo no fim, mesmo
  // motivo; geral das configurações e ajudantes das ordens não
  // eram título e sumiam da navegação por headings.
  sectionTitle: "general|#78~helpers|Os sete ajudantes",
  // Nome da seção nas listas/regiões restantes (Agente 3): grupo
  // no fim, mesmo motivo; era o nome do painel/diálogo repetido
  // (conquistas/obra/estoque/créditos/embarque) ou nenhum (recibo).
  listName: "achievements|Marcos da partida~workScroll|Etapas e foco~workStages|Etapas da obra~stockLines|Madeira e betume~creditsScroll|Texto dos créditos~embarkDecks|Por pavimento~insideReceipt|Recibo da ronda",
  // Contagem da busca do códice/diário (Agente 3): grupo no fim,
  // mesmo motivo; filtrar só mudava a lista em silêncio p/ quem
  // usa leitor de tela (só o vazio anunciava).
  entryList: "one|1 resultado~many|{count} resultados",
  // Recibo de ordens (Agente 3): grupo no fim, mesmo motivo;
  // aceitar/recusar ajuda faz a seção sumir e adquirir/desatolar
  // muda o transporte sem anúncio — só a recusa anunciava.
  ordersReceipt: "helpAccepted|Ajuda aceita.~helpRefused|Ajuda recusada.~transport|Transporte atualizado.",
  // Recibo da renomeação do slot (Agente 3): grupo no fim, mesmo
  // motivo; sair do campo salvava em silêncio e nome vazio vira
  // o padrão sem dizer o que ficou salvo.
  slotReceipt: "saved|Nome do slot salvo: “{name}”.",
  // Recibo do trabalho do Noé (Agente 3): grupo no fim, mesmo
  // motivo; trabalhar não muda carga/estoque/árvores da nota
  // status — sem recibo, o sucesso era silencioso.
  workReceipt: "applied|Trabalho em {module}: {percent}% · {done}/{total} módulos prontos.",
  // Recibo da passagem na viagem (Agente 3): grupo no fim, mesmo
  // motivo; sair desmonta as rondas e altar/oferta só trocavam o
  // rótulo do botão focado — sucesso silencioso p/ leitor de tela.
  passageReceipt: "sair|Família e animais saíram da arca.~altar|Altar erguido.~oferta|Holocausto oferecido; treze de cada grupo limpo ficam.~entrar|A família entrou na arca; Deus fechou a porta (Gn 7:16).",
  // Recibo da restauração de controles (Agente 3): grupo no fim,
  // mesmo motivo; restaurar conjunto/todos mantinha o botão
  // focado e só apagava as marcas "remapeado" em silêncio.
  remapReceipt: "set|{set}: controles restaurados ao padrão.~all|Todos os controles restaurados ao padrão.",
  // Falha de gravação local (Agente 3): grupo no fim, mesmo
  // motivo; cota/modo privado recusava em silêncio e progresso,
  // ajustes e códice se perdiam ao fechar achando que salvou.
  saveWrite: "failed|Não foi possível gravar neste aparelho; progresso, ajustes e códice podem se perder ao fechar. Libere espaço ou permita o armazenamento do site.",
  // Toast de conquista alcançada (Agente 3): grupo no fim, mesmo
  // motivo; desbloquear era silencioso no jogo (só ponte/painel).
  achievementToast: "reached|Conquista alcançada: {name}~extraOne| (+1 conquista)~extraMany| (+{count} conquistas)",
  // Aviso do carro atolado no HUD (Agente 3): grupo no fim,
  // mesmo motivo; atola no tick e a cena não mostra o carro.
  cartStuck: "notice|Carro atolado na lama — desatole nas Ordens da família.",
  // Aviso da oferta de ajuda no HUD (Agente 3): grupo no fim,
  // mesmo motivo; a oferta nasce no tick da sociedade e só o
  // painel de ordens a mostrava.
  helpNotice: "notice|Ajuda de vizinho esperando — responda nas Ordens da família.",
  // Aviso da última hora do prazo no HUD (Agente 3): grupo no
  // fim, mesmo motivo; a reta final nasce no tick e o detalhe
  // do objetivo, fora da live region, era a única leitura.
  deadlineNotice: "notice|Última hora do prazo da obra.",
  // Aviso da provisão crítica no HUD (Agente 3): grupo no fim,
  // mesmo motivo; cruza p/ crítica/vazia no tick da viagem e o
  // sinal só vivia no painel da viagem, aberto por acaso.
  foodNotice: "notice|Provisão crítica — ajuste a ração no HUD da viagem.",
  // Aviso do cuidado urgente no HUD (Agente 3): grupo no fim,
  // mesmo motivo; doença/quarentena nasce no tick da viagem e
  // o sinal só vivia no painel da viagem, aberto por acaso.
  careNotice: "notice|Cuidado urgente — veja as rondas no HUD da viagem.",
  // Aviso da família exausta no HUD (Agente 3): grupo no fim,
  // mesmo motivo; a exaustão nasce na vigília, cobra a ronda e
  // o descanso só vivia no painel da viagem, aberto por acaso.
  restNotice: "notice|Família exausta — refeição e descanso na próxima ronda.",
  // Aviso da compostagem atrasada no HUD (Agente 3): grupo no
  // fim, mesmo motivo; atrasa no tick da viagem e o estado só
  // vivia no painel da viagem, aberto por acaso.
  compostNotice: "notice|Compostagem atrasada — limpeza e substrato na próxima ronda.",
  // Aviso da ração dos carnívoros baixa no HUD (Agente 3):
  // grupo no fim, mesmo motivo; cruza p/ baixa/esgotada no
  // tick da viagem e o estado só vivia no painel da viagem.
  carnivoreNotice: "notice|Ração dos carnívoros baixa — ajuste a ração no HUD da viagem.",
  // Aviso da passagem pronta no HUD (Agente 3): grupo no fim,
  // mesmo motivo; fica cabível no tick e a ação só vivia no
  // painel de estoque/viagem, aberto por acaso.
  passageNotice: "notice|Passagem do arco pronta — veja na pausa.",
}

// Chaves por grupo (só tipo, some no bundle): t() segue checado;
// ao adicionar chave, entrar aqui e na linha do grupo, na mesma
// posição — a ordem achatada é a do EN_VALUES.
type PtGroups = {
  loading: "aria" | "eyebrow" | "retry" | "error" | "ready" | "preparing" | "progress"
  title: "aria" | "eyebrow" | "tagline" | "slotsAria" | "slotEmpty" | "slotName" | "menuAria" | "continue" | "savedAt" | "newGameWarning" | "confirmNewGame" | "back" | "newGame" | "settings" | "codex" | "codexNote" | "journal" | "journalNote" | "achievements" | "achievementsNote" | "credits" | "creditsNote" | "lab" | "footGamepad"
  objective: "current"
  hud: "objective" | "pauseAria" | "closeDoor" | "openDoor" | "controls" | "backToEntrance" | "goToAviaries" | "controllerDisconnected" | "controllerDismiss"
  pause: "aria" | "title" | "menuAria" | "resume" | "settings" | "orders" | "codex" | "journal" | "achievements" | "achievementsNote" | "credits" | "creditsNote" | "voyage" | "voyageNote" | "stock" | "stockNote" | "work" | "workNote" | "plan" | "planNote" | "noticeFocus" | "noticeController" | "saveAndTitle" | "slotNote"
  settings: "aria" | "title" | "language" | "languagePartial" | "quality" | "qualityLow" | "qualityMedium" | "qualityHigh" | "sensitivity" | "sensitivityNote" | "audio" | "audioNote" | "audioBusVolume" | "audioBus.master" | "audioBus.musica" | "audioBus.ambiente" | "audioBus.trabalho" | "audioBus.animais" | "audioBus.vozes" | "audioBus.ui" | "soundCaptions" | "soundCaptionsNote" | "captionScale" | "captionBackground" | "captionPreview" | "captionPreviewNote" | "accessibility" | "fontScale" | "highContrast" | "reduceMotion" | "development" | "constructionMode" | "constructionModeNote" | "controls" | "back"
  caption: "animaisChegando" | "animalSofrimento" | "selagem" | "chuvaCasco" | "ventoBaixa" | "corvo" | "pombaPouso" | "pombaAfasta" | "liraRefeicao" | "liraEspera" | "chamadaTrabalho" | "chamadaEsforco" | "chamadaAviso" | "chamadaConfirmacao"
  orders: "aria" | "title" | "intro" | "nameTradition" | "nameText" | "helperFallback" | "target" | "orderOf" | "back" | "carrying" | "carryingWood" | "carryingBitumen" | "noLoad" | "order.idle" | "order.wood" | "order.bitumen" | "order.transport" | "order.work" | "phase.idle" | "phase.collecting" | "phase.transporting" | "phase.delivering" | "phase.working" | "role.wife" | "role.shem" | "role.ham" | "role.japheth" | "role.shemWife" | "role.hamWife" | "role.japhethWife"
  name: "shem" | "ham" | "japheth"
  voyage: "roundsAria" | "roundCurrent" | "roundDone" | "roundUpcoming" | "rationLabel" | "round.dawn" | "round.midday" | "round.evening" | "round.vigil" | "roundShort.dawn" | "roundShort.midday" | "roundShort.evening" | "roundShort.vigil" | "task.dawn" | "task.midday" | "task.evening" | "task.vigil" | "ration.rationed" | "ration.normal" | "ration.generous" | "rationNote.rationed" | "rationNote.normal" | "rationNote.generous" | "phase.rain" | "phase.waters" | "phase.rest" | "phase.tops" | "phase.birds" | "phase.finalWait" | "internalDate" | "provision" | "dayOne" | "dayMany" | "signal.plenty" | "signal.fair" | "signal.short" | "signal.critical" | "signal.empty" | "ravenBack" | "ravenNotSent" | "doveNotSent" | "doveSend" | "doveResult.returned" | "doveResult.leaf" | "doveResult.notReturned" | "doveHistory" | "doveWait" | "energy.rested" | "energy.tired" | "energy.exhausted"
  inside: "title" | "choose" | "selected" | "perform" | "readOnly" | "error" | "careTitle" | "careCalm" | "objectiveCalm" | "objectiveAttention" | "observation" | "nextVigil" | "familyTitle" | "rest.rested" | "rest.tired" | "rest.exhausted" | "compost.ok" | "compost.late" | "compost.dry" | "carnivore.ok" | "carnivore.low" | "carnivore.empty" | "task.water" | "task.dayFeed" | "task.nightFeed" | "task.carnivoreFeed" | "task.cleaning" | "task.bedding" | "task.upkeep" | "task.signs" | "task.familyMeal" | "class.largeHerbivores" | "class.cleanFlock" | "class.carnivores" | "class.smallMammals" | "class.birds" | "class.reptiles" | "class.invertebrates" | "signal.calm" | "signal.restless" | "signal.damp" | "signal.heavyAir" | "signal.notEating" | "signal.tooQuiet" | "signal.illness" | "signal.observation" | "signal.recovering" | "event.roundDone" | "event.offHour" | "event.signal" | "event.illness" | "event.observation" | "event.recovery" | "event.compost" | "event.familyMeal" | "event.vigil" | "event.timePasses" | "event.defeat"
  embark: "aria" | "title" | "total" | "deck1" | "deck2" | "deck3" | "deckOther" | "deckLine" | "nextReady" | "nextWaiting" | "allAboard" | "waitingEnclosure" | "waitingRamp" | "waitingDoor"
  stock: "aria" | "title" | "note" | "wood" | "pitch" | "stockLine" | "food" | "foodMissing" | "foodReady" | "season" | "gather" | "gathered" | "gatherError"
  work: "aria" | "title" | "note" | "total" | "missing" | "missingNone" | "helpersOnWork" | "stage" | "stage1" | "stage2" | "stage3" | "stage4" | "stage5" | "stage6" | "stageCount" | "stageDone" | "stageWaiting" | "available" | "helpers" | "focusTitle" | "visual.ghost" | "visual.receiving" | "visual.ready" | "visual.raising" | "workFraction" | "kind.support" | "kind.hullBase" | "kind.frame" | "kind.floorLower" | "kind.floorMiddle" | "kind.floorUpper" | "kind.hullSide" | "kind.hullEnd" | "kind.roof" | "kind.enclosure" | "kind.access" | "kind.storage"
  plan: "aria" | "title" | "note" | "total" | "deckLine" | "deckAria" | "legendTitle" | "status.aboard" | "status.ready" | "status.building" | "status.waitingPath" | "cellAria" | "cellNoGroup" | "unplacedTitle" | "unplacedNote" | "unpositionedTitle" | "unpositionedNote" | "precision.section" | "precision.none" | "precision.enclosure" | "unanchoredTitle" | "unanchoredNote" | "embark.aboard" | "embark.ready" | "embark.waitingEnclosure" | "embark.waitingRamp" | "embark.waitingDoor" | "quantity" | "visual.done" | "selectHint"
  page: "sceneError" | "saveBridgeMissing" | "saveChosenLoaded" | "saveChosenStored" | "saveResolveFailed" | "ordersNote" | "ordersNoteConstruction" | "ordersError" | "journalNote" | "journalNoteConstruction" | "voyageAria" | "voyageTitle" | "voyageNote" | "back"
  end: "aria" | "eyebrow" | "title" | "body" | "summary" | "freeMode" | "freeModeNote" | "credits" | "titleScreen" | "freeModeObjective"
  credits: "aria" | "title" | "intro" | "spineTitle" | "spine" | "layersTitle" | "layers" | "consultedTitle" | "consulted" | "choicesTitle" | "choices" | "teamNote" | "languageNote" | "back"
  achievements: "aria" | "introCount" | "introDesktop" | "introWeb" | "reached" | "hidden" | "moment" | "layer" | "onWay" | "statsTitle" | "dashNote"
  journal: "introCount" | "introVoice" | "introReconstruction" | "introEnd" | "search" | "searchPlaceholder" | "acts" | "allActs" | "pages" | "empty" | "unwritten" | "detailNote" | "lockedHint" | "lockedNote"
  codex: "legend" | "search" | "searchPlaceholder" | "categories" | "allCategories" | "entries" | "empty" | "newEntry" | "locked" | "choose" | "category" | "layers" | "lockedHint" | "layerT" | "layerI" | "layerR" | "layerE"
  saveChoice: "aria" | "title" | "intro" | "file" | "localBackups" | "fallbackTitle" | "fallbackDetail" | "confirm" | "promoting" | "confirmButton" | "continueWith" | "decideLater" | "decideLaterNote" | "divergentTitle" | "divergentDetail" | "unknownOriginTitle" | "unknownOriginDetail" | "corruptedTitle" | "corruptedDetail" | "newerSaveTitle" | "newerSaveDetail" | "originCurrentOther" | "originCurrentHere" | "originSyncedCopy" | "originLastSeen" | "originLocalBackup" | "originStoredCopy" | "noSummary" | "unnamedSlot" | "active" | "loadError"
  remap: "aria" | "title" | "webNote" | "loading" | "captureKeyboard" | "captureGamepad" | "resetSet" | "remapped" | "keyAria" | "noKey" | "removeKey" | "buttonAria" | "noButton" | "removeButton" | "default" | "camera" | "mouseSensitivity" | "gamepadSensitivity" | "deadzone" | "invertMouseY" | "invertGamepadY" | "resetAll" | "noBridge" | "cameraNoBridge" | "loadError" | "saveError" | "resetError" | "cameraSaveError" | "conflict" | "conflictUnknown" | "reserved" | "invalidCode" | "invalidButton" | "notRemappable" | "refused"
  objectiveText: string
  codexToast: "newEntry" | "extraOne" | "extraMany" | "open" | "dismiss" | "dismissAria"
  seasonName: string
  voyageRation: "error"
  difficulty: "label" | "historia" | "historiaNote" | "padrao" | "padraoNote"
  defeat: "aria" | "title" | "bodyPrazo" | "bodyFome" | "note"
  helpOffer: "title" | "body" | "accept" | "refuse" | "error"
  trade: "title" | "body" | "action" | "error" | "neighbor.ferreiro" | "neighbor.agricultor" | "neighbor.pastor" | "resource.madeira" | "resource.betume" | "resource.alimento"
  transport: "title" | "current" | "tier.ombro" | "tier.treno_jumento" | "tier.carro_bois" | "stuck" | "body" | "action.treno" | "action.carro-construir" | "action.carro-troca" | "action.desatolar" | "error"
  passage: "action.entrar" | "note.entrar" | "action.sair" | "note.sair" | "action.altar" | "note.altar" | "action.oferta" | "note.oferta" | "action.alianca" | "note.alianca" | "error"
  playerWork: "title" | "body" | "deposit" | "error"
  seal: "title"
  insideMarco: "line" | "rainEnds" | "watersPrevail" | "mountainTops" | "windowAndRaven" | "groundDrySurface" | "earthDry"
  familyName: "noe" | "esposa" | "sem" | "cam" | "jafe" | "mulher-sem" | "mulher-cam" | "mulher-jafe"
  planExit: "status"
  planDeck: "aria"
  insideTasks: "aria"
  codexMode: "note" | "noteConstruction"
  achievementsMode: "note" | "noteConstruction"
  planMode: "note" | "noteConstruction"
  sectionTitle: "general" | "helpers"
  listName: "achievements" | "workScroll" | "workStages" | "stockLines" | "creditsScroll" | "embarkDecks" | "insideReceipt"
  entryList: "one" | "many"
  ordersReceipt: "helpAccepted" | "helpRefused" | "transport"
  slotReceipt: "saved"
  workReceipt: "applied"
  passageReceipt: "sair" | "altar" | "oferta" | "entrar"
  remapReceipt: "set" | "all"
  saveWrite: "failed"
  achievementToast: "reached" | "extraOne" | "extraMany"
  cartStuck: "notice"
  helpNotice: "notice"
  deadlineNotice: "notice"
  foodNotice: "notice"
  careNotice: "notice"
  restNotice: "notice"
  compostNotice: "notice"
  carnivoreNotice: "notice"
  passageNotice: "notice"
}

export type ShellStringKey = {
  [P in keyof PtGroups]: `${P}.${PtGroups[P]}`
}[keyof PtGroups]

// Valor numérico em PT_GROUPS/EN_VALUES = índice de valor idêntico já
// declarado (dedup, Agente 3): o texto repetido mora uma vez só e a
// reconstrução abaixo devolve exatamente as mesmas strings. Marcador
// no fim do valor expande o sufixo de recusa repetido: § no PT é
// "; nada foi alterado." e no EN "; nothing was altered."; ¶ é
// ". Nada foi alterado." / ". Nothing was changed." e † é
// "; nothing was changed.".
const PT_FLAT = flatMap(entries(PT_GROUPS), ([prefix, group]) =>
  isStr(group)
    ? map(split(group, "~"), row => {
        const at = idx(row, "|")
        return [prefix + "." + slice(row, 0, at), slice(row, at + 1)] as const
      })
    : map(entries(group), ([suffix, value]) => [prefix + "." + suffix, value] as const),
)
const expandSuffix = (value: string, suffixes: Record<string, string>) => {
  const suffix = suffixes[slice(value, -1)]
  return suffix ? slice(value, 0, -1) + suffix : value
}
const PT = fromEntries(
  map(PT_FLAT, ([key, value]) => [
    key,
    expandSuffix(
      value[0] === "#" ? PT_FLAT[+slice(value, 1)][1] : value,
      { "§": "; nada foi alterado.", "¶": ". Nada foi alterado." },
    ),
  ]),
) as Record<ShellStringKey, string>

// EN como valores na ordem das chaves achatadas do PT (rodada 21:
// as 388 chaves não se repetem no bundle). Ao adicionar chave no
// PT, adicionar o valor EN na mesma posição aqui; paridade,
// glossário e valores são travados por i18n.test.ts.
// Valores EN em uma string só, separados por "~" (enxugar JS,
// margem fina); "#N" = índice de valor idêntico já declarado,
// como antes. Nenhum texto muda; ordem é a das chaves do PT.
const EN_VALUES: readonly (string | number)[] = "Loading~Genesis 6–7~Try again~Failed to load an ark file.~Ark ready.~Preparing the ark…~Loading the ark… {loaded} of {total} files~Title screen~Genesis 6–7 · an interpretive reconstruction~300 × 50 × 30 cubits (Gen 6:15) · three decks (Gen 6:16) · 162 animal groups placed by the game's planning~Save slots~empty~Slot name~Main menu~Continue~saved {date}~Starting over erases the progress in slot “{name}” (door and exploration point). The other slots stay untouched.~Confirm new game~Back~New game~Settings~Codex~text, reconstruction, and tradition~Family journal~the record of the waiting~Achievements~milestones and stats for this run~Credits and sources~biblical basis and reconstruction~Fauna lab (dev)~Gamepad: d-pad/stick navigates, {confirm} confirms, {back} goes back, {pause} pauses.~Explore the finished ark and its enclosures; in construction mode (dev), the objective follows the work and the scene carries it out.~Objective~Pause ({pause})~Close the door~Open the door~WASD/arrows move · {run} run · drag camera · wheel zoom · {pause} pause · gamepad: {interact} interacts~Back to the entrance~Go to the aviaries~Controller disconnected. Reconnect it or keep playing with keyboard/mouse.~Dismiss controller warning~Pause~#41~Pause menu~Keep playing~#20~Family orders~#21~#23~#25~#26~#27~#28~Voyage HUD~the voyage's real state~Stores and food~building site and provisions before embarkation~The work by stage~modules, missing material and helpers~Plan of the ark~enclosures by deck and embarkation~Paused: the game lost focus. It does not resume on its own — continue when you are ready.~Paused: the controller was disconnected. Reconnect it or keep playing with keyboard/mouse.~Save and return to title~Slot “{name}” · last save: {date}~#20~#20~Language~Shell, HUD, journal, and codex in this language.~Graphics quality~Low (no shadows, DPR 1)~Medium (shadows, DPR up to 1.25)~High (shadows, DPR up to 1.5)~Camera sensitivity: {value}×~Applied to the camera when you return to the game (mouse and controller); on desktop, remapping values of their own take priority.~Audio~Essential sounds and continuous ambience (river, woods, the village murmur, the ark interior, rain on the hull, waters drifting, the wind of the waters going down, dry land at the going out, the altar fire and the world returning at the bow) synthesized on the device, with no background music or voice acting in this build. The lyre appears only rarely, plucked by the family at a meal or while waiting inside the ark, with its source declared on screen. Short work, effort, warning and confirmation calls are wordless voice sounds with captions; no line is dubbed.~{label}: {value}%~Master~Music (diegetic lyre)~Ambience~Work and effects~Animals~Voice calls~Interface~Essential sound captions~They describe sounds that matter for playing (animals approaching, the sealing, rain on the hull), always with a matching visual signal.~Sound caption size: {value}%~Solid background behind sound captions~Caption preview~A declared preview of how the caption looks; it is not a sound playing now.~Accessibility~Interface font size: {value}%~High contrast (solid background, stronger focus)~Reduce interface motion~Development~Construction mode (dev)~Off by default. When on, the scene advances construction from the active slot's state and saves progress back to it; when off, it returns to the finished ark without advancing time.~Controls and remapping~#18~[animals approaching]~[animal restless]~[the door closes]~[heavy rain on the hull]~[wind and waters going down]~[raven in flight]~[dove landing]~[dove flying away]~[lyre plucked at the family meal]~[lyre plucked while the family waits]~[work call]~[effort]~[warning call]~[short confirmation]~#46~#46~The seven helpers are Noah's family (Gen 6:18; 7:13). A name with the R seal comes from the Book of Jubilees — Genesis does not name the women. Each one's role is created for the game (E).~a name from later tradition (Jubilees)~a name in the Genesis text~helper~target: {id}~Order for {name}~#18~carrying {parts}~{count} gopher wood~{count} bitumen~no load~Rest / wait~Gather gopher wood~Gather bitumen~Carry to the building site~Work on the module~waiting for an order~gathering~carrying~delivering material~working on the building site~stores and household~measures, lashed-pole scaffolds, and rounds~heavy loads and large animals~hull wood and bitumen~birds and small animals~water, cleaning, and bedding~seeds, grain, and food~Shem~Ham~Japheth~Rounds of the day~current~done~to come~Ration for the family and the animals~dawn round~midday round~evening round~night vigil~dawn~midday~evening~#155~Fresh water in the troughs and feed for the daytime animals~Cleaning, bedding, and upkeep by deck~Second water, feed for the night animals, and close the compartments~Listen, settle, and record in the journal~Rationed feed~Normal ration~Generous ration~Stretches the stores; animals and family feel it.~The planned pace of the stores.~Everyone eats well; the stores fall faster.~Heavy rain~The waters prevailed~Rest and the waters going down~Mountain tops in sight~Raven and dove~Covering removed, final waiting~year {year}, month {month}, day {day}~Stored food: {days} {unit} · {signal}~day~days~stores are plenty~stores are fair~stores are short — rationing is the family's decision~stores are critical — every round counts~no stored food left~Raven: sent out, going back and forth (Gen 8:7)~Raven: not sent yet~Dove: not sent yet~send {n}: {result}~returned with nothing~returned with an olive leaf~did not return~Dove: {history}~Dove: {history} · wait {days} {unit} before the next send~Family rested~Family tired — the vigil will cost tomorrow~Family exhausted — someone must sleep on the next round~Rounds of the year inside~Set this round's priorities: the family can cover up to {capacity}. Whatever waits shows up as a named sign, not as a number.~{selected} of {capacity} priorities chosen~Carry out the round~Priorities are read-only on this screen.~The round was not carried out†~Care by class~Every class is calm this round.~{round}: water, feed, and signs in order.~{round}: {class} — {signal}.~group under observation: {group}~Next night vigil: {name}~Family rest~rested~tired~exhausted~Sealed composting in order~Cleaning behind; the sealed composting awaits rotation~Dry bedding needed over the sealed composting~Carnivore feed: stores sufficient, prepared off-scene~Carnivore feed: stores low, prepared off-scene~Carnivore feed: stores exhausted~Fresh water and clean troughs~Feed for the daytime animals~Feed for the night animals~Stored carnivore feed (prepared off-scene)~Cleaning and sealed composting~Dry bedding and sealing~Upkeep and the band of light~Round of signs and the observation enclosure~Family meal and rest~Large herbivores~Clean flock~Carnivores and wild beasts~Small mammals~Birds~Reptiles and amphibians~Insects and invertebrates~calm~restless~enclosure too damp~heavy air on the deck~did not eat~too quiet~sign of illness — needs observation~in the observation enclosure~recovering~Round carried out: {round}.~Out of its hour, it did no good: {task}.~{class}: {signal}.~{class}: sign of illness observed.~{class}: group taken to the observation enclosure.~{class}: group recovering, out of observation.~Sealed composting updated.~The family ate and rested together.~Night vigil kept.~The journal narrates the passage to the next round day.~The stored food did not sustain the waiting.~Animal embarkation~Embarkation~{embarked} of {total} groups aboard · {units} of {totalUnits} units~Lower deck~Middle deck~Upper deck~Deck {deck}~{embarked}/{total} groups · {remaining} to come~Next to come: {name} — place ready~In line: {name} — waiting for preparation~All groups aboard~{count} waiting for an enclosure~{count} waiting for a ramp~{count} waiting for the door~#55~#55~Building-site material and stored food before embarkation (Gen 6:21). Gathering food takes time from the work.~Gopher wood~Bitumen~{stock} in store · {carrying} carried~Stored food: {days} days of provision · {signal}~{missing} more days to reach the sealing minimum ({min} days).~Food reaches the sealing minimum ({min} days); the work and embarkation remain their own conditions.~Current season: {season} (it affects gathering time).~Gather food: +{days} days of provision (≈{minutes} min of play)~Food gathered: +{days} days; {total} days stored in all.~Food could not be gathered†~#57~#57~Modules of the game's reconstruction: progress, material still to deliver on the current front and who is on each module.~{done} of {total} modules complete~{wood} gopher wood and {pitch} bitumen still to deliver~front material delivered~{count} helpers on the work now~Stage {stage}~ground and temporary cradles~hull base~frames and lower floor~floors and ramps~sides, door and roof~enclosures, stores and quarters~{done}/{total} modules~stage complete~waiting on the previous stage~{count} modules available~on this stage: {names}~Modules in focus~waiting for material~receiving material~ready to work~raising~{percent}% of the module's work~Temporary cradle~Hull base~Frame~Lower floor~Middle floor~Upper floor~Hull side~Hull end~Roof~Enclosure~Access~Stores and quarters~Plan of the ark by deck~#59~Schematic plan of the game's reconstruction: each mark is the enclosure's planned position, not its size. Whatever has no planned position gets no invented place — it goes to the list below the plan.~{aboard} of {total} groups aboard · {unitsAboard} of {unitsTotal} planning units · {plotted} of {enclosures} enclosures on the plan~{aboard}/{total} groups aboard · {ready} ready to come~Deck plan: {cells} positioned enclosures~Legend~aboard~ready to come — place and path clear~enclosure not finished yet~enclosure ready, waiting on ramp or door~{name}: {status}~Enclosure with no owner group in the plan~No dedicated enclosure in the plan ({count})~These groups have a defined deck but no enclosure module of their own: they stay listed here, with no invented position on the plan.~Enclosures with no position on the plan ({count})~The known position of these enclosures is not enough to plot them; they appear as a list, not on the plan.~longitudinal section only~no anchor~enclosure position~Accesses and stores with no anchor ({count})~Door, ramps, and stores have no defined position on the plan; it invents no place for them.~#326~ready to come~waiting for enclosure~waiting for ramp~waiting for the door~{quantity} units~complete~Tap a mark to see the group and its state.~The ark could not be loaded. Reload the page.~The desktop app is not available to resolve this.~Chosen version loaded. The other copies remain in backup.~Chosen version kept on the desktop. The other copies remain in backup; the format was not imported into this session.~This version could not be promoted. No copy was deleted; try again.~The order is recorded and saved in the slot; execution in time and in the scene does not run yet — no one moves because of it yet.~Construction mode is on: the order enters the slot state and the scene advances time; phase, load, and objective follow the progress.~The order was not recorded†~Pages follow the story's real moment; outside construction mode, the scene does not advance the story on its own.~Pages follow the story's real moment; in construction mode, the scene advances time and the active slot state.~#53~#53~Real values from the voyage state: carrying out the round runs the priorities and saves to the slot. No days-remaining bar — the family did not know how long was left.~#18~End of the campaign: the covenant and the bow~Genesis 9:8–17~The covenant and the bow~The campaign ends here, at the bow in the clouds: a sign given, not a prize earned. The covenant reaches Noah, his descendants, and every living creature that came out of the ark — never again will the waters destroy the earth in this way.~Record of this run: {codex} codex entries opened · {achievements} milestones reached. The bow is not part of that count: it is not an achievement.~Continue in free mode~Post-story created for the game (E): dwell with no deadline and no defeat — in construction mode, the landing valley; outside it, the finished ark. It is not a hidden chapter of Genesis.~See credits and sources~#63~Free mode (post-story, E): no required objective. The campaign ended at the bow (Gen 9:8–17).~#27~#27~This game is an interpretive reconstruction. What the text states, what we infer, what later tradition tells, and what we created for play are labeled — T, I, R, and E — in the codex and the journal.~Spine of the account (T)~Genesis 4–11, with Genesis 6–9 at the center. Cross-references (Leviticus 11; Ezekiel 14; Hebrews 11; 1 and 2 Peter) are labeled, never passed off as Genesis.~Layers of certainty~T — the text states it. I — grounded inference over a silence. R — later tradition (e.g. the women's names in the Book of Jubilees; Genesis does not name them). E — created for the game, such as the 162 groups and 1,092 planning units of animals, which are our reconstruction, not a list from the text.~Consulted~Commentaries and reference read as readings, not as arbiters: Calvin, Clarke, and Keil and Delitzsch on Genesis 6 and 9; Bible Odyssey; Jewish Encyclopedia; Cambridge and Constable on Genesis 10. Our own paraphrase; no protected translation copied at length.~Declared choices~Seven pairs of the clean animals and the birds, one pair of the rest (Gen 7:2–3, the reading of most modern translations). Young adults, juveniles among the large ones: age is a silence in the text, a design decision. The campaign ends at the bow; the vineyard of Genesis 9:20–27 stays in the codex, not as a level.~Team credits, date, and price are not settled yet and therefore do not appear here. Nothing on this screen invents a release.~This screen, the shell, the journal, and the codex are in Portuguese and English.~#18~Achievements and stats~{reached} of {total} milestones reached in this run.~Definitions from the desktop version; the state comes from the game, and recording on Steam depends on the connected account.~Local record of this run — on the web there is no Steam, and nothing here pretends to unlock anything on an account.~reached~A hidden milestone of the story — it appears when reached.~moment {moment}~layer {layer}~on the way~Stats for this run~“—” is a value the game does not record yet in this run, not zero. The bow of the covenant is not an achievement: it is a sign given, not a trophy (Gen 9:8-17).~{written} of 19 pages written. The fact on each page comes from the account~with its reference; the voice recording it is created for the game~over a reconstruction~— no line here is a quotation. The waiting has no meter: it has a record.~Search the journal~olive tree, bitumen, vigil…~Acts~All acts~Journal pages~No page with that term.~Page not yet written~Moment {moment} · {act}. A paraphrased record created for the game (E/I) over the fact in the text (T).~This page has not been written yet. It is born at moment {moment} of the story.~The journal records what has already happened; the future is waiting.~Layer legend~Search entries~gopher wood, door, dove, Genesis 6…~Codex categories~All~Entries~No entry found for that search.~new~locked~Choose an entry. Each one shows its layer: what the text states, what is reconstruction, later tradition, or created for the game.~Category: {category}~Layers: {layers}~Advance in the story to moment {moment} to open this entry.~the text states~grounded reconstruction~later tradition~created for the game~Choose the saved version~Saved versions~We found more than one saved version. Choosing one does not erase the others: they stay backed up on this computer.~File: {slot}~{count} local backup(s) outside sync~Conflicting versions~Choose which version continues; the others stay backed up.~Continue with this version? The current version is snapshotted first and the other copies stay backed up — nothing is erased.~Saving and promoting…~Confirm this version~Continue with this version~Decide later~no version is erased; the conflict stays stored~Two versions of the same run~This computer and another played from the same base. Choose which version continues — the others stay backed up, nothing is erased.~Version of unknown origin~A version arrived that this computer does not recognize (partial sync or edited outside the game). Choose which version continues — the others stay backed up.~Current save unreadable~The current file could not be read, but stored copies exist. Choose which copy to restore — the rest stay backed up.~Save from a newer version of the game~This run was saved by a newer version and will not be overwritten here. Update the game to continue it; until then, it stays untouched.~Current version (came from another computer)~Current version on this computer~Earlier synced copy~Last version seen on this computer~Backup stored on this computer~Stored copy~No slot summary in this copy.~Unnamed slot~active~Could not check the saved versions on this computer.~#98~Controls~Persistent remapping lives in the desktop app (Steam). In this web preview the default controls apply: WASD/arrows move, E interacts, Shift runs, Esc pauses — and the gamepad navigates the menus.~Reading controls…~Press a key or click for “{action}” (Esc cancels).~Press a controller button for “{action}” (Esc cancels).~Restore set~remapped~Key for {action}: {label}. Activate to remap.~no key~Remove key for {action}~Controller button for {action}: {label}. Activate to remap.~no button~Remove controller button for {action}~default~Camera~Mouse sensitivity: {value}×~Controller sensitivity: {value}×~Stick dead zone: {value}~Invert mouse Y~Invert controller Y~Restore all controls~Persistent remapping only in the desktop app.~Persistent camera settings only in the desktop app.~Could not read the app's controls.~Could not save the control.~Could not restore the controls.~Could not save the camera.~Conflict: already used by {names}¶~Conflict with another action¶~Reserved app key (F11/F5)¶~Key not accepted for remapping¶~Controller button not accepted¶~This action cannot be remapped (stick/trigger stay in the Steam Input layout).~The app refused the change¶~Prepare the building site: raise the temporary cradles.~Raise the hull base, the frames, and the lower deck.~Complete the middle and upper decks and the ramps.~Close the sides, ends, door, and covering.~Build the enclosures, stores, and quarters.~Bring the animals aboard: {remaining} groups to go.~All aboard: finish the stores and go in.~The ground is dry. Leave the ark (Gen 8:13-16).~Olive leaf: the waters have gone down. Wait and send the dove again.~Open the opening (challon, Gen 8:6 — distinct from the tsohar).~Send the raven through the opening (Gen 8:7).~Send the dove through the opening, seven days between sends (Gen 8:8-12).~The waters are going down. Care for the animals and guard the provision.~The rain has stopped; the waters prevail. Care and ration.~Rain over the ark. Care for the animals and the provision.~Build an altar to the Lord.~Offer a burnt offering of clean animals and clean birds.~The covenant and the bow in the clouds.~Covenant made. Life begins again outside the ark.~The building deadline has run out.~The provision ran out.~Work {value}~boarding {value}~provision {days} days~building deadline: {hours} of play~New codex entry: {title}~ (+1 entry)~ (+{count} entries)~Open codex~Dismiss~Dismiss notice~Dry summer~First rains~Rainy winter~Spring~The ration could not be changed§~Game mode~Story~no defeat by deadline or hunger; the work waits for your pace~Standard~building deadline, provision pressure, and possible defeat~End of the run: defeat in standard mode~The run ends here~The building deadline ran out before the ark was ready.~The provision did not sustain the family and the animals to the end of the waiting.~That is the rule of the standard mode you chose: the account is not rewritten and this run does not continue. The slot stays as it is; on the title screen you can start over, and in Story mode there is no defeat by deadline or hunger.~Help for a day~A neighbor helps for a day and then leaves: {cost} days of provision for {wood} gopher wood and {bitumen} bitumen.~Accept the help~Refuse~The offer could not be answered§~Barter with neighbors (no coin)~Give {give} for {receive} · {remaining} left · {minutes} min~Trade~The trade could not be made§~Smith~Farmer~Shepherd~gopher wood~bitumen~days of provision~Family transport~{tier} · capacity {capacity} per trip · work {progress}%~Shoulder and carrying pole~Sled and donkey with panniers~Solid-wheel ox cart~The cart is stuck in the mud; freeing it takes {minutes} min and loses no material.~{cost} · {minutes} min · unlocks at {unlock}% of the work · capacity {capacity} per trip~Make the sled and donkey~Build the cart~Trade for the cart~Free the cart~The transport could not be changed§~Gather the family and go into the ark~The work is complete, the animals are inside, and the provision is stored. God shuts the door (Gen 7:16); once inside, there is no return to the building site.~Go out of the ark~The land is dry. The family and the animals go out by groups (Gen 8:15-19).~Build the altar~The first act on dry land (Gen 8:20), before planting or dwelling.~Offer the burnt offering~One from each presumed clean group; thirteen of each group remain. Single pairs are never offered.~The covenant and the bow in the clouds~The promise is given, not earned: never again shall the waters destroy the earth (Gen 9:8-17).~That passage is not yet possible§~Work alongside~Load {carrying}/{capacity} · stock {wood} gopher wood, {pitch} bitumen · {trees} trees standing. Each action takes building time.~Deposit the load in stock~That work is not possible now§~Before going in, still missing:~Milestone: {marco}.~forty days of rain fulfilled (Gen 7:12)~rest on the mountains of Ararat (Gen 8:4)~mountain tops in sight (Gen 8:5)~time for the opening and the raven (Gen 8:6-7)~covering removed (Gen 8:13)~dry land; time to go out (Gen 8:14)~Noah~Noah's wife~#144~#145~#146~Shem's wife~Ham's wife~Japheth's wife~gone out of the ark~Deck shown on the plan~Round priorities~Follows the story's moment; outside construction mode, it does not advance on its own.~Follows the story's moment; in construction mode, the scene advances the active slot's time.~#602~#603~The finished ark you are exploring: all aboard; exploring does not advance the story.~#603~General~The seven helpers~Milestones of this run~Stages and focus~Stages of the work~Wood and pitch~Credits text~By deck~Round receipt~1 result~{count} results~Help accepted.~Help declined.~Transport updated.~Slot name saved: “{name}”.~Work on {module}: {percent}% · {done}/{total} modules complete.~Family and animals have gone out of the ark.~Altar built.~Burnt offering offered; thirteen of each clean group remain.~The family entered the ark; God shut the door (Gen 7:16).~{set}: controls restored to defaults.~All controls restored to defaults.~Could not save on this device; progress, settings, and codex may be lost when you close. Free up space or allow site storage.~Achievement reached: {name}~ (+1 achievement)~ (+{count} achievements)~Ox cart stuck in the mud — free it in Family orders.~Neighbor help waiting — answer in Family orders.~Last hour of the building deadline.~Stores critical — adjust the ration in the Voyage HUD.~Urgent care needed — check the rounds in the Voyage HUD.~Family exhausted — meal and rest on the next round.~Composting behind — cleaning and bedding on the next round.~Carnivore feed low — adjust the ration in the Voyage HUD.~The next passage of the arc is ready — see the pause menu."
  .split("~")
  .map(value => (value[0] === "#" ? +slice(value, 1) : value))

const EN = fromEntries(
  map(keys(PT), (key, index) => {
    const value = EN_VALUES[index]
    return [
      key,
      expandSuffix((isNum(value) ? EN_VALUES[value] : value) as string, {
        "§": "; nothing was altered.",
        "¶": ". Nothing was changed.",
        "†": "; nothing was changed.",
      }),
    ]
  }),
) as Record<ShellStringKey, string>

export const SHELL_STRINGS: Record<Locale, Record<ShellStringKey, string>> = {
  "pt-BR": PT,
  "en-US": EN,
}

/** Nome de cada idioma na própria língua, para o seletor. */
export const LOCALE_LABELS: Record<Locale, string> = {
  "pt-BR": "Português (Brasil)",
  "en-US": "English (US)",
}

/**
 * String da casca no idioma pedido, com variáveis {nome} substituídas.
 * Variável faltando fica visível como {nome} — erro de chamada aparece na
 * tela/teste em vez de virar texto silenciosamente errado.
 */
// Recusas do núcleo localizadas (Agente 3): pares código estável ->
// frase EN ($ = detail). PT é a mensagem do próprio núcleo; mudar a
// frase PT não quebra a tradução, a chave é o código. Mora aqui para
// a ponte e o painel de estoque (bloqueios de entrada) reusarem a
// mesma tabela sem duplicar texto no bundle.
const REFUSAL_EN =
  "jogo_terminado|The game has already ended.|ajudante_desconhecido|Unknown helper: $|" +
  "alimento_apos_selamento|Food is stored before sealing the ark.|lote_alimento_invalido|Food batch: 1 to 30 days of provision.|" +
  "ano_dentro_fora_de_curso|The year inside is not under way.|terra_seca|The land is dry: it is time to go out.|" +
  "prioridades_invalidas|Choose 1 to $ priorities for this round.|tarefa_desconhecida|Unknown task: $|" +
  "jogo_encerrado|The voyage is not under way.|sem_oferta_ajuda|No help offer is waiting.|" +
  "alimento_insuficiente|Not enough provision: $ days of food are needed.|" +
  "estoque_insuficiente|Not enough in stock for that.|troca_indisponivel|This trade is no longer available.|" +
  "transporte_indisponivel|That transport is not available yet.|carro_nao_atolado|The cart is not stuck.|" +
  "porta_nao_construida|The door has not been built yet.|animais_fora|$ animal groups still have to board.|" +
  "obra_incompleta|The work is not complete: $ modules remain.|embarque_bloqueado|That passage is not yet possible.|" +
  "sem_arvores|No trees are left on the building site.|carga_cheia|Your load is full: deposit it in the stockpile.|" +
  "nada_para_depositar|Nothing is being carried to deposit.|material_completo|That module already has all of that material.|" +
  "material_faltando|That module still needs material delivered first.|modulo_concluido|That module is already finished.|" +
  "modulo_bloqueado|That module is still waiting on earlier work.|modulo_desconhecido|Unknown module: $|" +
  "vizinho_desconhecido|Unknown neighbor: $|quantidade_invalida|That amount is not valid.|" +
  "canteiro_encerrado|The door has closed; the building site is behind you."

/** Recusa localizada; null = código fora da tabela em EN. */
export function refusalText(
  code: string,
  detail: string | number | undefined,
  message: string,
  locale: Locale | undefined,
): string | null {
  if (!isEn(locale)) return message
  const pairs = split(REFUSAL_EN, "|")
  const at = idx(pairs, code)
  return at < 0
    ? null
    : replace(pairs[at + 1], "$", str(detail ?? ""))
}

/** Sufixo das chaves de um prefixo (enxugar JS): tipo deriva da união. */
type KeySuffix<P extends string> = ShellStringKey extends infer K
  ? K extends `${P}${infer S}`
    ? S
    : never
  : never

/**
 * Tradutor do idioma (enxugar JS): sem prefixo, chave inteira; com
 * prefixo ("codex."), o painel guarda só o sufixo de cada chave —
 * mesma string final, tipo continua fechado na união de chaves.
 */
// Prefixo sem ponto final (enxugar JS): o ponto nasce aqui uma
// vez só e o nome do painel (constante) serve de prefixo.
type Dotted<P extends string> = P extends "" ? "" : `${P}.`
export const translator = <P extends string = "">(
  locale?: Locale,
  prefix?: P,
) =>
  (key: KeySuffix<Dotted<P>>, params?: Record<string, string | number>) =>
    t(locale, ((prefix ? prefix + "." : "") + key) as ShellStringKey, params)

type Translator<P extends string> = (
  key: KeySuffix<Dotted<P>>,
  params?: Record<string, string | number>,
) => string

/** Tradutores dos painéis (enxugar JS): chave inteira + um por prefixo. */
export const translators = <const P extends string[]>(
  locale: Locale | undefined,
  ...prefixes: P
) =>
  [translator(locale), ...map(prefixes, prefix => translator(locale, prefix))] as unknown as readonly [
    Translator<"">,
    ...{ [K in keyof P]: Translator<P[K]> },
  ]

export function t(
  locale: Locale | undefined = DEFAULT_LOCALE,
  key: ShellStringKey,
  params?: Record<string, string | number>,
): string {
  const template = SHELL_STRINGS[locale][key]
  if (!params) return template
  return replace(template, /\{(\w+)\}/g, (match, name: string) =>
    name in params ? str(params[name]) : match,
  )
}

// Rodada 22 (enxugar o JS sem cortar conteúdo): mapas de chaves por
// prefixo comum e rótulos PT derivados das próprias strings — o texto
// mora uma vez só, aqui; os painéis guardam só o sufixo de cada chave.
export function suffixKeys<K extends string>(
  prefix: string,
  suffixes: Record<K, string> | string,
): Record<K, ShellStringKey> {
  // Forma compacta "id:sufixo,id:sufixo" (enxugar JS, margem fina):
  // mesmo mapa, sem sintaxe de objeto por entrada.
  const pairs: readonly (readonly [string, unknown])[] =
    isStr(suffixes)
      ? map(split(suffixes, ","), pair => split(pair, ":")) as [string, string][]
      : entries(suffixes)
  return fromEntries(
    map(pairs, ([id, suffix]) => [id, prefix + (suffix as string)]),
  ) as Record<K, ShellStringKey>
}

/** Como suffixKeys, mas os ids vêm de uma lista já existente na
 * mesma ordem e aqui moram só os sufixos (enxugar JS). */
export function orderedKeys<K extends string>(
  prefix: string,
  ids: readonly K[],
  suffixes: string,
): Record<K, ShellStringKey> {
  const list = split(suffixes, ",")
  return fromEntries(
    map(ids, (id, i) => [id, prefix + list[i]]),
  ) as Record<K, ShellStringKey>
}

/** Rótulo localizado de um mapa de chaves (Agente 3, enxugar JS):
 * os dez wrappers idênticos dos HUDs viram esta fábrica só. */
export function labelFn<K extends string>(
  keys: Record<K, ShellStringKey>,
): (key: K, locale?: Locale) => string {
  return (key, locale?: Locale) => t(locale, keys[key])
}

/** Número no formato do idioma (painéis de estoque/planta/embarque). */
// Referência bíblica no idioma da casca (códice e diário): só os nomes
// dos livros traduzem; capítulo/versículo e o valor interno não mudam.
// Pares PT|EN (enxugar JS): mesma troca, na mesma ordem.
const REFERENCE_EN =
  split("Gênesis|Genesis|Êxodo|Exodus|Levítico|Leviticus|Mateus|Matthew|Hebreus|Hebrews|Pedro|Peter|Jubileus|Jubilees|vazio de|a gap in", "|")

export function referenceLabel(reference: string, locale?: Locale): string {
  if (!isEn(locale)) return reference
  for (let i = 0; i < len(REFERENCE_EN); i += 2)
    reference = reference.replaceAll(REFERENCE_EN[i], REFERENCE_EN[i + 1])
  return reference
}

export function formatNumber(
  locale: Locale | undefined = DEFAULT_LOCALE,
  value: number,
  maximumFractionDigits?: number,
  // Casas fixas (sensibilidade/zona morta): mínimo = máximo mantém
  // "1,00" em PT e "1.00" em EN — toFixed(2) sempre usa ponto.
  minimumFractionDigits?: number,
): string {
  return value.toLocaleString(locale, {
    maximumFractionDigits, minimumFractionDigits,
  })
}

/** Pavimento 1–3 nomeado; fora disso, número declarado. */
export function deckLabel(locale: Locale | undefined, deck: number): string {
  return deck >= 1 && deck <= 3
    ? t(locale, "embark.deck" + deck as ShellStringKey)
    : t(locale, "embark.deckOther", { deck })
}

/** Data de save no formato do idioma (curta, com hora). */
export function formatSavedAt(locale: Locale | undefined = DEFAULT_LOCALE, iso: string): string {
  const date = new Date(iso)
  return isNaN(+date)
    ? ""
    : date.toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })
}

/** Referência bíblica abreviada no idioma: PT "Gn", EN "Gen" (GLOSSARIO §6). */
export function genesisRef(locale: Locale | undefined, ref: string): string {
  return (isEn(locale) ? "Gen " : "Gn ") + ref
}
