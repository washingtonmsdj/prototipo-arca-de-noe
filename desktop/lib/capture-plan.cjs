"use strict"

// Plano de capturas da página Steam / press kit (Frente 7).
//
// Regra herdada de docs/PAGINA-STEAM.md §5: só imagem da build real,
// HUD real ou limpo, nunca montagem nem arte de conceito como screenshot.
// Este plano só lista cenas que a build atual executa de verdade:
// título, arca finalizada explorável (spawn na rampa), códice, diário e
// ordens. Construção e embarque já são executados na cena (integração
// do contrato da frente 4), mas capturá-los exige progredir a partida
// até o momento certo e render estável — na VM por software isso ainda
// não rendeu prova; ficam como bloqueadas por captura, não por gameplay.
// Chuva/entardecer já derivam do estado real (viagem/estações), mas
// capturá-los exige partida progredida e GPU real; seguem bloqueados
// por captura, não por gameplay.
//
// Captura feita em render por software (SwiftShader na VM) serve como
// prova de enquadramento/conteúdo, não como imagem final da loja: a
// página pede 1920×1080 da build em GPU real (PC do dono). O manifesto
// de cada captura registra o renderizador para ninguém confundir.
//
// Animais atuais são temporários (decisão do dono, 2026-12-16;
// modelagem final melhor vem depois, sem mudar envelope/recinto):
// captura com animal/recinto prova cena/legibilidade, nunca arte
// final — não vai para loja/press como arte final nem aprova a
// modelagem atual.

const CAPTURE_VIEWPORT = { width: 1920, height: 1080 }

const CAPTURE_SHOTS = [
  {
    id: "titulo",
    file: "01-titulo.png",
    scene: "Título/HUD sobre a cena (PAGINA-STEAM §5, cena 5)",
    steps: ["abrir /arca", "aguardar o carregamento terminar e o menu do título"],
    honest: "menu real da build sobre a arca finalizada pausada atrás",
  },
  {
    id: "arca-rampa",
    file: "02-arca-rampa.png",
    scene: "Spawn na rampa, Noé de costas para a porta (cena 2)",
    steps: ["Novo jogo", "aguardar o HUD de exploração (Explore a arca finalizada)"],
    honest:
      "spawn na exploração padrão da arca finalizada, HUD real sem " +
      "objetivo de obra; a história (obra/embarque) roda no modo " +
      "construção e não é o que esta captura mostra",
  },
  {
    id: "codice",
    file: "03-codice.png",
    scene: "Códice aberto (cena 9)",
    steps: ["pausa (Esc)", "Códice", "abrir um verbete desbloqueado"],
    honest: "verbetes e selos T/I/R/E reais da build; bloqueado segue ???",
  },
  {
    id: "diario",
    file: "04-diario.png",
    scene: "Diário da família",
    steps: ["pausa (Esc)", "Diário da família"],
    honest: "entradas reais por beat; página futura segue 'ainda não escrita'",
  },
  {
    id: "ordens",
    file: "05-ordens.png",
    scene: "Ordens da família (modo construção)",
    steps: [
      "ligar o modo construção (Configurações → Desenvolvimento)",
      "pausa (Esc)",
      "Ordens da família",
    ],
    honest:
      "painel de ação só existe no modo construção — fora dele a pausa " +
      "não oferece Ordens; captura de modo dev/história, não do padrão " +
      "de exploração, e do painel, não da execução na cena",
  },
]

// Cenas da tabela da página que hoje NÃO são capturáveis sem fingir.
const CAPTURE_BLOCKED = [
  {
    scene: "Exterior inteiro do canteiro, câmera afastada (cena 1)",
    reason:
      "sem controle de câmera livre na build; o spawn é fixo na rampa. " +
      "Capturar no PC do dono quando houver câmera de foto ou afastamento.",
  },
  {
    scene: "Interior: pavimento com recintos e animais (cena 3)",
    reason:
      "exige andar até o interior com WASD; em render por software o " +
      "deslocamento é lento demais para enquadrar com prova. PC do dono.",
  },
  {
    scene: "Viveiros de aves no pavimento superior (cena 4)",
    reason: "idem cena 3: deslocamento longo em software, sem prova de enquadramento.",
  },
  {
    scene: "Construção em andamento (cena 6)",
    reason:
      "construção já executada na cena pelo contrato (379 módulos), mas " +
      "capturar exige partida progredida e render estável; em software " +
      "na VM o screenshot estoura timeout/crash. Capturar em GPU real.",
  },
  {
    scene: "Embarque: fila de animais na rampa (cena 7)",
    reason:
      "chegada ordenada já integrada à cena (embarkNextAnimal), mas " +
      "capturar exige obra/recintos prontos na partida e render estável; " +
      "em software na VM não rendeu prova. Capturar em GPU real.",
  },
  {
    scene: "Chuva/anoitecer no canteiro (cena 8)",
    reason: "clima/hora já ligados ao estado real (chuva da viagem, entardecer), mas capturar exige partida progredida até a chuva e render estável em GPU real; em software na VM não rendeu prova.",
  },
]

function capturePlan() {
  return {
    animalsTemporary: true,
    finalArtClaimAllowed: false,
    viewport: { ...CAPTURE_VIEWPORT },
    shots: CAPTURE_SHOTS.map((s) => ({ ...s, steps: [...s.steps] })),
    blocked: CAPTURE_BLOCKED.map((b) => ({ ...b })),
  }
}

module.exports = { CAPTURE_VIEWPORT, CAPTURE_SHOTS, CAPTURE_BLOCKED, capturePlan }
