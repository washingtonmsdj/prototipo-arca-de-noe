"use strict"

// Roteiro de trailer por beats (Frente 7, rodada 19).
//
// Regra herdada de docs/PAGINA-STEAM.md §5 e §7: só gameplay real da
// build que o jogador recebe, sem montagem, sem arte de conceito, sem
// data/preço inventados. Este plano separa três estados honestos:
//
// - "filmavel-hoje": a build atual executa na cena em modo normal
//   (arca finalizada explorável, família/vizinhos, interior, códice).
//   Filmar exige GPU real (PC do dono); na VM por software não há
//   prova de FPS nem de enquadramento em movimento.
// - "filmavel-dev": a cena executa pelo contrato do núcleo (gate dos
//   19 beats provado, blockers vazios em src/arca/construction-play.ts,
//   CONSTRUCTION_BEAT_GATES), mas atrás da opção dev "Modo construção
//   (dev)". Serve para corte interno/teaser de desenvolvimento
//   etiquetado; NÃO entra no trailer da loja enquanto o modo não for
//   o padrão jogável sem selo dev.
// - "bloqueado": nenhum plano hoje; estado mantido para beat que volte
//   a não acontecer na cena de forma filmável sem fingir (ex.: usar o
//   E da porta no modo finalizado como se fosse a selagem do beat 10
//   — quem fecha a porta é Deus, Gn 7:16).
//
// Animais atuais são temporários (dono, 2026-12-16): plano com animal
// prova cena/legibilidade/envelope, nunca anuncia a modelagem atual
// como arte final; modelagem final melhor depois, sem mudar envelope,
// recinto nem quantidade.
//
// Áudio: o jogo tem áudio procedural (eventos essenciais, ambiente,
// lira diegética e chamadas curtas; src/ui/audioEngine.ts), ainda sem
// prova audível em hardware. O trailer só usa som do jogo capturado
// da build real na prova de hardware; fora isso, silêncio + legendas
// ou trilha licenciada declarada como trilha do trailer, nunca como
// áudio do gameplay.
//
// Beats e camadas: docs/NARRATIVA.md §3 (19 beats). Legenda nunca
// afirma o que é reconstrução como se fosse texto: 162 grupos/1.092
// unidades são reconstrução do jogo, sempre etiquetados se citados.

const TRAILER_FORMAT = {
  width: 1920,
  height: 1080,
  // Confirmar fps/codec vigentes no Steamworks antes de exportar.
  note: "1920x1080 da build em GPU real; confirmar especificação vigente no portal antes de exportar",
  captions: ["pt-BR", "en-US"],
  audio:
    "áudio procedural existe, sem prova audível em hardware: som do jogo só capturado da build real; senão silêncio com legendas ou trilha licenciada declarada como trilha do trailer",
}

// Trailer principal da loja (alvo 45–60 s). Tempos contínuos, sem buraco.
const TRAILER_SHOTS = [
  {
    id: "aldeia",
    beats: [1],
    start: 0,
    end: 4,
    scene: "Aldeia e canteiro em rotina comum: vizinhos nos ofícios, família nos postos",
    camera: "plano aberto do canteiro com a arca ao fundo, deriva lenta",
    capture: "novo jogo, modo normal; aguardar vizinhos em rotina",
    captionPt: "Uma terra cheia de violência. Uma família que ouve.",
    captionEn: "A land filled with violence. One family that listens.",
    status: "filmavel-hoje",
    honest:
      "vizinhos e família visíveis na cena; pregação jogável provada no gate de beats, mas o plano de abertura mostra a rotina comum — não encenar briga que a cena não faz",
  },
  {
    id: "medida",
    beats: [2],
    start: 4,
    end: 8,
    scene: "Noé na rampa diante da porta; HUD de exploração visível",
    camera: "atrás do Noé no spawn, HUD real visível",
    capture: "novo jogo, modo normal; HUD \"Explore a arca finalizada\"",
    captionPt: "Trezentos côvados. Cinquenta. Trinta.",
    captionEn: "Three hundred cubits. Fifty. Thirty.",
    status: "filmavel-hoje",
    honest:
      "no padrão jogável o HUD diz \"Explore a arca finalizada\" — objetivo da obra e farol do sítio só existem no modo construção (dev); o plano mostra a arca pronta, não o canteiro vazio do chamado, e a legenda das medidas não finge objetivo de obra na tela",
  },
  {
    id: "obra",
    beats: [3, 4],
    start: 8,
    end: 16,
    scene: "Família coletando, transportando e trabalhando; casco crescendo por seção em blocagem",
    camera: "lateral do canteiro acompanhando um ajudante com carga até o módulo",
    capture: "modo construção (dev) com partida progredida; ordens ativas",
    captionPt: "Madeira de gofer, betume por dentro e por fora — peça por peça.",
    captionEn: "Gopher wood, bitumen inside and out — piece by piece.",
    status: "filmavel-dev",
    honest:
      "beats 3 e 4 provados na cena pelo gate, mas atrás da opção dev; a blocagem aqui é o casco crescendo por seção, visual de obra — só entra na loja quando o modo for o padrão jogável",
  },
  {
    id: "interior",
    beats: [5, 6],
    start: 16,
    end: 22,
    scene: "Interior: faixa de luz da tsohar, pavimentos, recintos e animais alojados",
    camera: "corredor de um pavimento subindo para as aves no pavimento superior",
    capture: "modo normal; andar até o interior e subir as rampas",
    captionPt: "Três pavimentos. Uma faixa de luz. Uma só porta.",
    captionEn: "Three decks. One light opening. A single door.",
    status: "filmavel-hoje",
    honest:
      "interior finalizado explorável hoje; não apresentar como resultado da obra do jogador enquanto a construção for dev",
  },
  {
    id: "estoque",
    beats: [7],
    start: 22,
    end: 25,
    scene: "Estoque de alimento enchendo os depósitos antes do embarque",
    camera: "depósito com tulhas e jarros",
    capture: "modo construção (dev), antes do embarque, com dias de provisão visíveis na cena",
    captionPt: "Alimento para todos, armazenado antes.",
    captionEn: "Food for all, stored beforehand.",
    status: "filmavel-dev",
    honest:
      "beat 7 provado no gate: estoque jogável no núcleo e visível na cena por dias de provisão antes do embarque, atrás da opção dev — filmar o estado real, sem encenar depósito cheio que a partida não tenha",
  },
  {
    id: "embarque",
    beats: [8],
    start: 25,
    end: 33,
    scene: "Fila de animais subindo a rampa dois a dois rumo aos recintos prontos",
    camera: "pé da rampa, fila indiana entrando pela porta lateral",
    capture: "modo construção (dev), obra e recintos prontos, fila de chegada ativa",
    captionPt: "Sete pares dos limpos e das aves. Um par dos demais.",
    captionEn: "Seven pairs of the clean animals and the birds. One pair of the rest.",
    status: "filmavel-dev",
    honest:
      "chegada guiada provada no gate (beat 8), atrás da opção dev; animais atuais temporários nas medidas finais, sem anúncio como arte final — legenda não cita 162 grupos nem 1.092 unidades sem etiquetar como reconstrução",
  },
  {
    id: "porta",
    beats: [9, 10],
    start: 33,
    end: 37,
    scene: "Família dentro, luz da porta sumindo, silêncio",
    camera: "interior olhando para a porta que se fecha",
    capture: "modo construção (dev), todos embarcados, no evento de selagem do núcleo",
    captionPt: "E Deus fechou a porta.",
    captionEn: "And God shut the door.",
    status: "filmavel-dev",
    honest:
      "beats 9 e 10 provados no gate: despedida ligada ao estado e selagem por evento do núcleo (porta fecha, banda de betume, sem botão de selar), atrás da opção dev; proibido usar o E da porta no modo finalizado como se fosse a selagem — quem fecha é Deus (Gn 7:16), nunca botão do jogador",
  },
  {
    id: "chuva",
    beats: [11, 12, 13],
    start: 37,
    end: 44,
    scene: "Chuva e águas subindo por fora; rondas de cuidado por dentro",
    camera: "exterior com chuva e nível da água, corte para o corredor na ronda",
    capture: "modo construção (dev) em viagem: rain/flood por dia do núcleo",
    captionPt: "Quarenta dias de chuva. Um ano de cuidado.",
    captionEn: "Forty days of rain. A year of care.",
    status: "filmavel-dev",
    honest:
      "beats 11–13 provados na cena (chuva/águas e rondas visíveis ligadas ao estado, prioridades na UI/núcleo), atrás da opção dev; sem barra de dias restantes no HUD filmado — a família não sabia quanto faltava",
  },
  {
    id: "pomba",
    beats: [14, 15],
    start: 44,
    end: 49,
    scene: "Pomba voltando com o ramo; luz plena no interior",
    camera: "faixa de luz e abertura, pomba pousando",
    capture: "modo construção (dev) no dia do envio; voo visível no dia",
    captionPt: "O primeiro sinal verde.",
    captionEn: "The first green sign.",
    status: "filmavel-dev",
    honest:
      "beats 14 e 15 provados no gate (envio pelo núcleo com espera de 7 dias, voo no dia do envio, cobertura removida visual com luz plena), atrás da opção dev — filmar o estado real do dia, sem acelerar a espera no corte",
  },
  {
    id: "saida-altar",
    beats: [16, 17],
    start: 49,
    end: 54,
    scene: "Saída para a terra alta lavada; altar de pedras ao fundo",
    camera: "rampa de terra do pouso, animais descendo, altar ao fundo",
    capture: "modo construção (dev) na fase de saída/altar do pouso",
    captionPt: "Terra seca. Um altar. Oito pessoas em terra firme.",
    captionEn: "Dry land. An altar. Eight people on solid ground.",
    status: "filmavel-dev",
    honest:
      "beats 16 e 17 provados no gate (pouso e fase do altar ligados ao estado, fumaça só com oferta registrada), atrás da opção dev; animais atuais temporários sem anúncio como arte final — altar sem gore, sem recompensa, sem minigame de sacrifício no enquadramento",
  },
  {
    id: "arco",
    beats: [18],
    start: 54,
    end: 58,
    scene: "Arco nas nuvens sobre o pouso; título e wishlist, sem data",
    camera: "plano aberto do pouso com o arco, título por cima no fim",
    capture: "modo construção (dev) com covenant do núcleo; arco só nesse estado",
    captionPt: "Arca de Noé — adicione à lista de desejos.",
    captionEn: "Noah's Ark — wishlist now.",
    status: "filmavel-dev",
    honest:
      "beat 18 provado (arco só com covenant, sem recompensa farmável); arco é sinal dado, não troféu — sem selo de conquista, sem data, sem preço",
  },
]

// Beat 19 (epílogo/modo livre) fica fora do trailer principal de
// propósito: é pós-história declarada E e spoiler do fechamento;
// entra, se entrar, em trailer de lançamento com o modo livre provado.
const TRAILER_EXCLUDED = [
  {
    beats: [19],
    reason:
      "modo livre pós-arco provado no gate, mas é pós-história E e spoiler do fechamento; fora do trailer principal para não vender o epílogo como o jogo",
  },
]

// Capturas/saves necessários para filmar, na ordem de produção.
const TRAILER_CAPTURE_NEEDS = [
  {
    need: "GPU real (PC do dono) em 1920x1080 com FPS estável",
    why: "na VM por software a cena completa não rende prova de movimento nem de FPS; trailer de software não representa a build",
  },
  {
    need: "save novo em modo normal (aldeia, rampa, interior, códice)",
    why: "planos filmavel-hoje: beats 1, 2, 5 e 6",
  },
  {
    need: "save progredido no modo construção (dev): obra no meio, estoque antes do embarque, recintos prontos com fila, selagem, viagem em chuva, dia do envio da pomba, pouso e covenant",
    why: "planos filmavel-dev: beats 3, 4, 7–18 (gate dos 19 beats provado); corte interno até o modo virar padrão jogável sem selo dev",
  },
  {
    need: "legendas PT/EN queimadas ou faixa separada, conferidas contra o glossário",
    why: "áudio procedural ainda sem prova audível em hardware; legenda é a voz do trailer e não pode afirmar reconstrução como texto",
  },
  {
    need: "manifesto de captura por plano (build, modo, save, renderizador)",
    why: "mesma regra do press kit: ninguém confunde corte dev/software com gameplay da loja",
  },
]

function trailerPlan() {
  const shots = TRAILER_SHOTS.map((s) => ({ ...s, beats: [...s.beats] }))
  return {
    format: { ...TRAILER_FORMAT, captions: [...TRAILER_FORMAT.captions] },
    durationSeconds: shots.length ? shots[shots.length - 1].end : 0,
    shots,
    excluded: TRAILER_EXCLUDED.map((e) => ({ ...e, beats: [...e.beats] })),
    captureNeeds: TRAILER_CAPTURE_NEEDS.map((c) => ({ ...c })),
    animalsTemporary: true,
    finalArtClaimAllowed: false,
    publishableToday: shots.filter((s) => s.status === "filmavel-hoje").map((s) => s.id),
    internalOnly: shots.filter((s) => s.status === "filmavel-dev").map((s) => s.id),
    blocked: shots.filter((s) => s.status === "bloqueado").map((s) => s.id),
  }
}

module.exports = {
  TRAILER_FORMAT,
  TRAILER_SHOTS,
  TRAILER_EXCLUDED,
  TRAILER_CAPTURE_NEEDS,
  trailerPlan,
}
