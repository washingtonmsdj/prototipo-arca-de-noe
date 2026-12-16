"use strict";

// Checklist Steam Deck conferido contra o estado real (rodada 24, reconferido;
// 2026-12-15). Fonte única do que pode ser afirmado: nenhum item aqui
// autoriza declarar "Verified"/"Verificado" — isso é decisão da Valve
// após teste no hardware. Status:
//   provado-local      evidência em código/teste nesta máquina
//   parcial            existe, mas incompleto ou sem prova no Deck
//   pendente-hardware  só fecha em Deck/Proton/controle real
//   bloqueador         falta implementação ou ligação conhecida

const CATEGORIES = ["texto", "controle", "pausa", "suspensao", "compatibilidade"];
const STATUSES = ["provado-local", "parcial", "pendente-hardware", "bloqueador"];

const DECK_CHECKLIST = [
  // --- Texto (1280x800) ---
  {
    id: "texto-escala-fonte",
    category: "texto",
    item: "Escala de fonte da interface 85–130% persistida",
    status: "parcial",
    evidence: "ArcaPage aplica --ui-font-scale; styles.css usa zoom na casca/HUD/painéis",
    missing: "zoom CSS não escala placas da cena 3D; legibilidade real em 1280x800 não provada",
  },
  {
    id: "texto-tamanho-base",
    category: "texto",
    item: "Menor texto legível na tela do Deck sem escala",
    status: "pendente-hardware",
    evidence: "styles.css tem textos de 10–12px (notas, chips, dt) e corpo de 12–14px",
    missing: "conferir no Deck quais ficam pequenos demais; subir base ou depender da escala é decisão após ver",
  },
  {
    id: "texto-contraste",
    category: "texto",
    item: "Contraste alto e reduzir movimento na interface",
    status: "parcial",
    evidence: "ajustes existem e persistem (classes a11y-contrast/a11y-reduce-motion)",
    missing: "cena 3D não muda; prova visual no Deck pendente — animais atuais temporários (dono, 2026-12-16): prova de legibilidade na tela do Deck, nunca aprovação de arte final",
  },
  {
    id: "texto-teclado-virtual",
    category: "texto",
    item: "Nenhuma ação exige teclado físico; renomear slot usa teclado virtual",
    status: "pendente-hardware",
    evidence: "renomear slot é <input> comum (GameShell); resto navega por foco/gamepad",
    missing: "confirmar que o teclado virtual da Steam abre no Proton/Electron ao focar o campo",
  },
  // --- Controle ---
  {
    id: "controle-menus",
    category: "controle",
    item: "Menus/HUD navegáveis por gamepad (D-pad/analógico, A, B, Start)",
    status: "parcial",
    evidence: "src/ui/gamepad.ts + useGamepadNavigation, com testes da frente 6",
    missing: "sem prova com controle/Deck real; glifos por dispositivo não conferidos na tela",
  },
  {
    id: "controle-gameplay",
    category: "controle",
    item: "Gameplay no gamepad: mover, câmera, interagir, correr, zoom",
    status: "parcial",
    evidence: "player-input.ts lê Gamepad API standard (analógicos, A, L3 toggle, R3, gatilhos), testes 13/13",
    missing: "sem prova com controle real; ações do contrato sem ligação no gameplay (construir, ordens, códice por botão)",
  },
  {
    id: "controle-sensibilidade",
    category: "controle",
    item: "Sensibilidade/inverter Y/zona morta configuráveis chegando ao jogador",
    status: "parcial",
    evidence: "ArcaScene lê getInputSettings da ponte (fallback sensibilidade da UI) e passa cameraSettings ao NoePlayer; recarrega ao focar/despausar; mapeamento testado em construction-play.test.ts",
    missing: "sem prova com controle/Deck real de que o ajuste muda a sensação da câmera no hardware",
  },
  {
    id: "controle-remapeamento",
    category: "controle",
    item: "Remapeamento persistido aplicado no jogo",
    status: "parcial",
    evidence: "InputRemapPanel grava via desktop/lib/input-settings.cjs; ArcaScene repassa inputBindings efetivos ao NoePlayer (playerInputFromDesktopView testado)",
    missing: "layout Steam Input não validado no configurador; sem prova com controle real",
  },
  {
    id: "controle-steam-input",
    category: "controle",
    item: "Steam Input: layout oficial e ponte ISteamInput",
    status: "pendente-hardware",
    evidence: "24 ações nomeadas, VDFs gerados sem emulação, ponte com fallback honesto",
    missing: "validar no configurador, provar backend real; sem isso no máximo controle parcial na loja",
  },
  {
    id: "controle-desconectar",
    category: "controle",
    item: "Desconectar controle não deixa o Noé andando sozinho",
    status: "parcial",
    evidence: "player-input zera estado e toggle ao desconectar (testado); guarda ligada na ArcaPage: cair o último controle pausa e avisa (PT/EN, dispensável), pauseGuard.test.ts 7/7",
    missing: "sem prova com controle/Deck real (suspender com controle fora, reconectar no overlay)",
  },
  // --- Pausa ---
  {
    id: "pausa-menu",
    category: "pausa",
    item: "Pausar a qualquer momento (Esc/B/Start) congela tick e cena",
    status: "parcial",
    evidence: "ArcaPage: screen paused/painel congela tick, flush de save ao pausar; Start alterna pausa",
    missing: "prova no Deck/Proton; pausa durante chegada de animais/obra longa não exercitada em hardware",
  },
  {
    id: "pausa-perda-foco",
    category: "pausa",
    item: "Perda de foco/overlay pausa o jogo",
    status: "parcial",
    evidence: "guarda ligada na ArcaPage (rodada 24): blur e visibilitychange hidden pausam quem está jogando com aviso no menu de pausa; voltar o foco nunca retoma sozinho; pauseGuard.test.ts 7/7",
    missing: "sem prova no Deck: overlay da Steam e suspensão pelo botão power podem não disparar blur/visibilitychange no Proton; tick não avançar só fecha em hardware",
  },
  // --- Suspensão (botão power do Deck) ---
  {
    id: "suspensao-save",
    category: "suspensao",
    item: "Suspender não perde progresso",
    status: "parcial",
    evidence: "visibilitychange hidden + beforeunload fazem flush; save atômico com .bak; tick persiste a cada 5s no modo construção",
    missing: "suspensão do Deck congela o processo sem visibilitychange garantido: progresso desde o último flush depende da cadência",
  },
  {
    id: "suspensao-retomada",
    category: "suspensao",
    item: "Retomar da suspensão sem salto de tempo/física",
    status: "parcial",
    evidence: "delta de frame clampado em 0,05s na cena (ArcaScene); tick com passo fixo + carry",
    missing: "sem prova suspender/retomar no Deck; relógio de parede em outros sistemas não auditado p/ salto longo",
  },
  {
    id: "suspensao-audio",
    category: "suspensao",
    item: "Áudio suspende/retoma sem estalo nem som preso",
    status: "parcial",
    evidence: "áudio procedural existe (src/ui/audioEngine.ts: eventos essenciais, ambiente contínuo, lira diegética rara, chamadas curtas, 7 buses e legendas de som essencial, com testes da lane UI)",
    missing: "sem prova audível no Deck/Proton: suspender/retomar sem estalo nem loop preso, alto-falante/fone e troca de saída só fecham em hardware (passo deck-audio do roteiro)",
  },
  // --- Compatibilidade/desempenho ---
  {
    id: "compat-proton",
    category: "compatibilidade",
    item: "Build Windows via Proton no Deck: boot, sem tela preta, FPS em 1280x800",
    status: "pendente-hardware",
    evidence: "Electron/Chromium único; qualidade baixa/média/alta com efeito real (sombras/DPR)",
    missing: "nenhum teste em Deck/Proton ainda; FPS e bateria não medidos — a folha precisa identificar a build medida (enxugada padrão (npm run build) que passou no smoke de produção ou sem enxugar diagnóstico (QA_BUILD_SEM_ENXUGAR=1), com data e JS embarcado); animais atuais temporários, número não aprova arte final",
  },
  {
    id: "compat-janela",
    category: "compatibilidade",
    item: "Janela/resolução adequadas ao Deck (borderless padrão, monitor lembrado)",
    status: "parcial",
    evidence: "window-settings persiste modo/monitor; borderless é padrão",
    missing: "conferir 1280x800 nativo e troca p/ monitor externo no Deck",
  },
];

function deckChecklistSummary(items = DECK_CHECKLIST) {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  for (const item of items) {
    // Só status/categoria declarados valem: "constructor" in {}
    // herda do protótipo e passava, sumindo da contagem (ou virando
    // "function Object()...1"); ["parcial"] coagia p/ a chave certa.
    // includes é igualdade estrita: chave herdada/coagida é inválida.
    if (!STATUSES.includes(item.status)) throw new Error(`status inválido: ${item.status}`);
    if (!CATEGORIES.includes(item.category)) throw new Error(`categoria inválida: ${item.category}`);
    byStatus[item.status] += 1;
    byCategory[item.category] += 1;
  }
  return {
    total: items.length,
    byStatus,
    byCategory,
    blockers: items.filter((i) => i.status === "bloqueador").map((i) => i.id),
    // "Verified" é selo da Valve após teste dela; nem checklist todo
    // verde aqui autoriza declarar. Loja diz no máximo o provado.
    verifiedClaimAllowed: false,
    // Animais atuais temporários (dono, 2026-12-16): prova visual/FPS
    // no Deck é legibilidade/envelope, nunca arte final.
    animalsTemporary: true,
    finalArtClaimAllowed: false,
    storeClaim: "controle parcial; Steam Deck não testado via Proton",
  };
}

module.exports = { CATEGORIES, STATUSES, DECK_CHECKLIST, deckChecklistSummary };
