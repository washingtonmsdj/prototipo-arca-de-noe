"use strict"

// Plano/contrato de áudio do jogo (Frente 7, rodada 20).
//
// Estado conferido em 2026-12-16: o jogo TEM áudio procedural
// WebAudio (src/ui/audioEngine.ts) — buses, eventos essenciais com
// legenda, ambiente contínuo, lira rara diegética e chamadas curtas
// sem palavras, tudo sintetizado, sem asset sonoro, sem trilha de
// fundo e sem dublagem. O que falta é prova audível em hardware
// real (PC/Deck, roteiro a-executar). Este arquivo segue sendo o
// contrato de eventos/lira/travas de honestidade; loja/press só
// declaram áudio procedural, nunca trilha, dublagem ou som gravado.
//
// Direção herdada de docs/VOZES.md §6 e das decisões aprovadas pelo
// dono em 2026-12-15: decisão 9 (texto + chamadas curtas antes de
// dublagem completa) e decisão 10 (lira rara e diegética dentro da
// arca, fragmentos curtos em refeição/espera, longos intervalos).
// Regras que o plano trava:
// - som diegético primeiro; música nasce de pessoa visível ou plausível;
// - nenhuma melodia é "música bíblica autêntica" (toda melodia é E);
// - sem órgão/coro/piano/orquestra/shofar como assinatura da arca;
// - nenhuma informação essencial só em áudio (VOZES §6.6): evento
//   essencial tem legenda PT/EN e par visual/textual declarado;
// - arco sem som de recompensa; altar sem coro nem tambor inventado;
// - quem fecha a porta é Deus (Gn 7:16): o som da selagem é evento do
//   beat 10, nunca feedback de botão do jogador.
//
// Onde o sistema mora quando existir: renderer (WebAudio), não o shell
// desktop. O desktop só entrega janela/foco/pause; volume e buses são
// do jogo. Sem dependência nova na primeira versão: WebAudio puro
// cobre buses, ganho, filtro por pavimento e espacialização simples;
// biblioteca só entra se um problema medido pedir.

const AUDIO_STATE = {
  exists: true,
  note: "áudio procedural WebAudio na build (buses, ambiente, lira diegética, chamadas curtas sem palavras); sem asset sonoro, sem trilha, sem dublagem; prova audível em hardware pendente",
  storeClaim: "declarar só áudio procedural; não declarar trilha, dublagem nem som gravado, e prova audível em PC/Deck segue a-executar",
}

// Buses de volume (VOZES §6.6). Padrões relativos, não promessa de mix.
const AUDIO_BUSES = [
  { id: "master", labelPt: "Geral", labelEn: "Master", defaultGain: 0.9 },
  { id: "musica", labelPt: "Música (lira diegética)", labelEn: "Music (diegetic lyre)", defaultGain: 0.8 },
  { id: "ambiente", labelPt: "Ambiente", labelEn: "Ambience", defaultGain: 0.9 },
  { id: "trabalho", labelPt: "Trabalho e efeitos", labelEn: "Work and effects", defaultGain: 0.9 },
  { id: "animais", labelPt: "Animais", labelEn: "Animals", defaultGain: 0.85 },
  { id: "vozes", labelPt: "Chamadas de voz", labelEn: "Voice calls", defaultGain: 0.9 },
  { id: "ui", labelPt: "Interface", labelEn: "Interface", defaultGain: 0.6 },
]

// Catálogo de eventos. source: "procedural" (síntese WebAudio, sem
// asset), "gravado" (asset a produzir/licenciar) ou "voz" (chamada
// curta gravada, decisão 9). essential=true exige captionPt/En e
// visualPair — travado por teste. beats: docs/NARRATIVA.md §3.
const AUDIO_EVENTS = [
  { id: "ambiente-vale-dia", bus: "ambiente", beats: [1, 2, 3, 4, 5, 6, 7, 8, 9], source: "procedural", essential: false,
    desc: "vento leve, rio distante, aves do vale; muda com estação e hora",
    captionPt: "[vento e rio ao longe]", captionEn: "[wind and river in the distance]", visualPair: "céu/estação visíveis" },
  { id: "ambiente-aldeia", bus: "ambiente", beats: [1, 3, 5, 6], source: "gravado", essential: false,
    desc: "rotina da aldeia: vozes distantes sem fala inteligível, animais domésticos, moagem",
    captionPt: "[rotina da aldeia ao longe]", captionEn: "[village routine in the distance]", visualPair: "vizinhos em rotina" },
  { id: "trabalho-madeira", bus: "trabalho", beats: [3, 4], source: "procedural", essential: false,
    desc: "machado, cunha, enxó, malho e cavilha sincronizados ao gesto do ajudante",
    captionPt: "[madeira sendo trabalhada]", captionEn: "[wood being worked]", visualPair: "gesto e módulo no HUD" },
  { id: "trabalho-betume-forja", bus: "trabalho", beats: [3, 4], source: "procedural", essential: false,
    desc: "betume borbulhando baixo, fole, martelo em bronze, água chiando no resfriamento",
    captionPt: "[forja e betume]", captionEn: "[forge and bitumen]", visualPair: "forja/caldeirão visíveis" },
  { id: "transporte-carga", bus: "trabalho", beats: [3, 4, 5, 6], source: "procedural", essential: false,
    desc: "passo em terra com carga, respiração, carga assentando; carro de bois quando existir",
    captionPt: "[carga sendo transportada]", captionEn: "[load being carried]", visualPair: "ajudante com carga" },
  { id: "chamada-trabalho", bus: "vozes", beats: [3, 4, 5, 6, 8], source: "voz", essential: false,
    desc: "chamadas curtas funcionais por personagem (Segura/Agora/Desce), variantes, sem grito por golpe",
    captionPt: "“Segura.”", captionEn: "“Hold it.”", visualPair: "legenda com falante" },
  { id: "lira-aldeia", bus: "musica", beats: [1, 5, 6], source: "gravado", essential: false, diegetic: "musico-vizinho",
    desc: "músico vizinho ao entardecer/pausa, fonte visível; para quando a rotina chama",
    captionPt: "[lira na aldeia]", captionEn: "[lyre in the village]", visualPair: "músico visível" },
  { id: "lira-arca-espera", bus: "musica", beats: [11, 12, 13], source: "gravado", essential: false, diegetic: "familia-dentro",
    desc: "fragmentos curtos e incompletos em refeição/espera, longos intervalos; não resolve a tensão (decisão 10)",
    captionPt: "[lira, fragmento curto]", captionEn: "[lyre, short fragment]", visualPair: "pessoa tocando na ronda" },
  { id: "animais-chegando", bus: "animais", beats: [8, 9], source: "gravado", essential: true,
    desc: "passos e respiração dos grupos vindo pelo caminho; sem vocalização em loop",
    captionPt: "[animais se aproximando]", captionEn: "[animals approaching]", visualPair: "fila visível + HUD de embarque" },
  { id: "animais-dentro", bus: "animais", beats: [10, 11, 12, 13, 14, 15], source: "procedural", essential: false,
    desc: "por classe/pavimento: respiração, ruminação, aves na luz, pequenos no substrato; abafado entre pavimentos",
    captionPt: "[animais nos recintos]", captionEn: "[animals in the enclosures]", visualPair: "recintos e rondas" },
  { id: "animal-sofrimento", bus: "animais", beats: [11, 12, 13], source: "gravado", essential: true,
    desc: "sinal sonoro de fome/sede/doença antes do número; nunca só áudio",
    captionPt: "[animal inquieto]", captionEn: "[animal restless]", visualPair: "sinal nomeado na ronda/HUD" },
  { id: "porta-madeira", bus: "trabalho", beats: [3, 9], source: "procedural", essential: false,
    desc: "dobradiça e madeira assentando ao abrir/fechar na obra e no embarque",
    captionPt: "[madeira da porta assentando]", captionEn: "[door timber settling]", visualPair: "porta animada" },
  { id: "selagem", bus: "ambiente", beats: [10], source: "gravado", essential: true,
    desc: "fechamento da porta como evento do beat (Gn 7:16), sem feedback de botão e sem acorde",
    captionPt: "[a porta se fecha]", captionEn: "[the door closes]", visualPair: "beat/diário + porta selada" },
  { id: "chuva-casco", bus: "ambiente", beats: [10, 11], source: "procedural", essential: true,
    desc: "chuva contínua filtrada pela madeira; pressão por duração e abafamento, não volume máximo",
    captionPt: "[chuva forte no casco]", captionEn: "[heavy rain on the hull]", visualPair: "fase da viagem no HUD" },
  { id: "aguas-deriva", bus: "ambiente", beats: [11, 12], source: "procedural", essential: false,
    desc: "água contra o casco, rangidos espaçados, mundo de fora some",
    captionPt: "[águas e madeira trabalhando]", captionEn: "[waters and timber working]", visualPair: "fase da viagem no HUD" },
  { id: "vento-baixa", bus: "ambiente", beats: [12, 13, 14], source: "procedural", essential: true,
    desc: "vento na faixa de luz, água recuando, goteiras diminuindo — mudança audível antes do objetivo",
    captionPt: "[vento e águas baixando]", captionEn: "[wind and waters going down]", visualPair: "objetivo/diário" },
  // AY1: alinhado à UI — nada de evento combinado corvo-pomba. O beat
  // 14 começa com abertura/corvo e a pomba tem três envios; cada som
  // deriva da transição real da viagem, nunca da entrada no beat.
  { id: "corvo", bus: "animais", beats: [14], source: "gravado", essential: true,
    desc: "corvo enviado pela abertura, asa pesada indo e voltando sem trazer resposta (Gn 8:7)",
    captionPt: "[corvo em voo]", captionEn: "[raven in flight]", visualPair: "corvo visível + HUD da viagem" },
  { id: "pomba-pouso", bus: "animais", beats: [14], source: "gravado", essential: true,
    desc: "pomba pousando de volta no primeiro e no segundo envio; com folha, cortar quase tudo, sem acorde de item obtido",
    captionPt: "[pomba pousando]", captionEn: "[dove landing]", visualPair: "pomba/folha visíveis + HUD da viagem" },
  { id: "pomba-afasta", bus: "animais", beats: [14], source: "gravado", essential: true,
    desc: "terceiro envio: asas da pomba se afastando e sumindo, sem pouso de volta",
    captionPt: "[pomba se afastando]", captionEn: "[dove flying away]", visualPair: "HUD da viagem: não voltou" },
  { id: "saida-terra", bus: "ambiente", beats: [15, 16], source: "procedural", essential: false,
    desc: "vento aberto, aves, passos em lama e pedra; retorno gradual, sem fanfarra",
    captionPt: "[vento aberto e aves]", captionEn: "[open wind and birds]", visualPair: "cenário do pouso" },
  { id: "altar-fogo", bus: "ambiente", beats: [17], source: "procedural", essential: false,
    desc: "fogo baixo, pedra, vento, família perto; sem coro, tambor ou som de recompensa",
    captionPt: "[fogo baixo no altar]", captionEn: "[low fire on the altar]", visualPair: "altar visível" },
  { id: "arco-mundo", bus: "ambiente", beats: [18, 19], source: "procedural", essential: false,
    desc: "o mundo voltando: aves, vento, água distante; sinal é visual e dado, sem troféu sonoro",
    captionPt: "[aves e vento]", captionEn: "[birds and wind]", visualPair: "arco visível" },
  { id: "ui-confirmar", bus: "ui", beats: [], source: "procedural", essential: false,
    desc: "confirmação discreta de menu; desligável com o bus de interface",
    captionPt: "", captionEn: "", visualPair: "foco visível" },
]

// Fases de implementação, em ordem. Cada fase só vira afirmação de
// loja quando estiver na build jogável e provada (PC/Deck).
const AUDIO_PHASES = [
  { id: "fase-1-ambiente-trabalho", scope: "buses + volume real, ambiente do vale, trabalho procedural, chuva/casco, legendas de som PT/EN",
    proves: "volume controla de verdade; legenda acompanha som relevante; pausa/foco silenciam sem estalo" },
  { id: "fase-2-animais-chamadas", scope: "animais por classe/pavimento, chamadas curtas gravadas (decisão 9), corvo, pomba pousando e pomba se afastando como eventos separados",
    proves: "sinal essencial sempre com par visual; chamada com falante na legenda" },
  { id: "fase-3-lira", scope: "lira diegética aldeia + fragmentos na espera (decisão 10), fonte visível",
    proves: "música só com pessoa tocando; intervalos longos; bus de música isolado" },
  { id: "fase-4-mix-deck", scope: "mix p/ alto-falante do Deck e fone, mono legível, reduzir sons súbitos",
    proves: "mono não perde informação essencial; pico limitado sem susto" },
]

const AUDIO_TECH = {
  runtime: "WebAudio no renderer; shell desktop não processa áudio",
  dependency: "nenhuma na fase 1; biblioteca só com problema medido",
  autoplay: "AudioContext nasce/suspende em gesto do jogador (título/continuar); nunca som antes de interação",
  pauseFocus: "pausa do jogo e perda de foco da janela suspendem o contexto; retomar sem estalo (rampa de ganho)",
  spatial: "ganho por distância + filtro passa-baixa entre pavimentos/dentro-fora; espacialização nunca é a única fonte de informação",
  formats: "assets gravados em Ogg Vorbis/Opus; loops com crossfade; orçamento inicial de assets de áudio a medir na fase 1, fora do teto de GLB",
  licensing: "todo asset gravado com origem/licença registrada; nada de biblioteca sem licença comercial Steam",
  deck: "testar em alto-falante do Deck e fone; chuva não pode mascarar chamada nem legenda",
}

const AUDIO_FORBIDDEN = [
  "órgão, coro de igreja, piano ou orquestra como assinatura",
  "shofar/trompete como efeito de momento bíblico",
  "acorde de recompensa no ramo, no altar ou no arco",
  "música invisível ordenando emoção em toda cena",
  "vocalização animal em loop para provar existência",
  "declarar trilha/dublagem/legendas na loja antes da fase estar na build",
]

function audioPlan() {
  const buses = new Set(AUDIO_BUSES.map((b) => b.id))
  const essential = AUDIO_EVENTS.filter((e) => e.essential)
  const lira = AUDIO_EVENTS.filter((e) => e.bus === "musica")
  return {
    exists: AUDIO_STATE.exists,
    buses: AUDIO_BUSES.map((b) => b.id),
    events: AUDIO_EVENTS.length,
    essential: essential.map((e) => e.id),
    essentialWithoutPair: essential
      .filter((e) => !e.captionPt || !e.captionEn || !e.visualPair)
      .map((e) => e.id),
    eventsWithUnknownBus: AUDIO_EVENTS.filter((e) => !buses.has(e.bus)).map((e) => e.id),
    liraDiegetic: lira.every((e) => typeof e.diegetic === "string" && e.diegetic.length > 0),
    phases: AUDIO_PHASES.map((p) => p.id),
    storeClaim: AUDIO_STATE.storeClaim,
  }
}

module.exports = {
  AUDIO_STATE,
  AUDIO_BUSES,
  AUDIO_EVENTS,
  AUDIO_PHASES,
  AUDIO_TECH,
  AUDIO_FORBIDDEN,
  audioPlan,
}
