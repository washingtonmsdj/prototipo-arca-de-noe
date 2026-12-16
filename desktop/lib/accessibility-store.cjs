"use strict";

// Acessibilidade declarada na loja a partir do que existe
// (rodada 34, frente 7).
//
// Preparo interno, não publicação: a página ainda não está no ar,
// o modo construção segue atrás de opção dev e controle/Deck/áudio
// não têm prova em hardware. Cada recurso abaixo declara evidência
// no código e a limitação que precisa acompanhar qualquer texto de
// loja. Nada aqui cria selo: sem "Verificado", sem controle
// completo, sem leitor de tela completo, sem modo daltonismo e sem
// legenda de diálogo — o que existe são legendas de som essencial,
// e não há dublagem nesta build.

const ACCESSIBILITY_STORE = {
  status: "declaracao-preparada-nao-publicada",
  pageLive: false,
  publishable: false,
  accessibilityBadgeClaim: false,
  deckVerifiedClaim: false,
  fullControllerClaim: false,
  screenReaderClaim: false,
  colorblindModeClaim: false,
  dialogueSubtitlesClaim: false,
  principles: [
    "Só declarar recurso que existe na build vendida, com a limitação junto: ajuste da interface não vira promessa sobre a cena 3D.",
    "Controle é parcial até prova com controle e Deck reais: menus, gameplay e atalhos de painel/categoria estão ligados, mas sensação e layout oficial não têm prova em hardware.",
    "Legenda de som essencial não é legenda de diálogo: são oito eventos sonoros essenciais, sem música de fundo nem dublagem nesta build.",
    "Nenhum selo é inventado nesta fonte: selo de acessibilidade, Deck ou controle completo só existe se a plataforma conceder e a build provar.",
    "EN segue parcial na casca/HUD: texto de acessibilidade em inglês não autoriza listar o jogo como inglês completo.",
  ],
  // Texto candidato p/ a seção de acessibilidade da loja, p/ o dono
  // adaptar só contra a build final publicada. As ressalvas fazem
  // parte do texto, não são nota de rodapé opcional.
  candidateWording: {
    pt: "Acessibilidade: escala de fonte da interface de 85% a 130%, contraste alto e redução de movimento da interface; legendas de som essencial em português e inglês, com tamanho e fundo sólido configuráveis; volumes por canal para os sons existentes; remapeamento de ações de botão no teclado/mouse e no controle, com sensibilidade de câmera, inverter eixo Y e zona morta do analógico configuráveis; pausa a qualquer momento e modo história como padrão, sem derrota por prazo. Limites honestos: os ajustes visuais valem para a interface, não para a cena 3D; o suporte a controle é parcial; não há dublagem, música de fundo, leitor de tela completo nem modo daltonismo nesta build.",
    en: "Accessibility: interface font scaling from 85% to 130%, high contrast and reduced interface motion; essential sound captions in Portuguese and English, with configurable size and solid background; per-channel volume for the sounds that exist; remappable button actions on keyboard/mouse and controller, with configurable camera sensitivity, Y-axis inversion and analog dead zone; pause at any time and story mode by default, with no defeat by deadline. Honest limits: visual settings apply to the interface, not the 3D scene; controller support is partial; this build has no voice acting, background music, full screen-reader support or colorblind mode.",
  },
  features: [
    {
      id: "escala-fonte-interface",
      category: "visual",
      state: "candidato-com-ressalva",
      labelPt: "Escala de fonte da interface 85–130%",
      labelEn: "Interface font scaling 85–130%",
      wordingPt: "escala de fonte da interface de 85% a 130%",
      wordingEn: "interface font scaling from 85% to 130%",
      evidencePt: "fontScale persistido e limitado a 0,85–1,3 (src/ui/gameState.ts), aplicado à casca/HUD/painéis",
      limitationPt: "não escala placas nem texto dentro da cena 3D; legibilidade em 1280×800 sem prova em hardware",
    },
    {
      id: "contraste-alto-interface",
      category: "visual",
      state: "candidato-com-ressalva",
      labelPt: "Contraste alto da interface",
      labelEn: "High-contrast interface",
      wordingPt: "contraste alto da interface",
      wordingEn: "high-contrast interface",
      evidencePt: "highContrast persistido (src/ui/gameState.ts), fundo sólido e foco reforçado na casca",
      limitationPt: "a cena 3D não muda; não é modo daltonismo nem garantia de contraste de todos os elementos do mundo",
    },
    {
      id: "reduzir-movimento-interface",
      category: "visual",
      state: "candidato-com-ressalva",
      labelPt: "Reduzir movimento da interface",
      labelEn: "Reduced interface motion",
      wordingPt: "redução de movimento da interface",
      wordingEn: "reduced interface motion",
      evidencePt: "reduceMotion persistido (src/ui/gameState.ts), desliga transições da casca",
      limitationPt: "câmera e cena 3D não têm redução própria; não declarar como opção contra enjoo de movimento",
    },
    {
      id: "legendas-som-essencial",
      category: "audio",
      state: "candidato-com-ressalva",
      labelPt: "Legendas de som essencial PT/EN configuráveis",
      labelEn: "Configurable PT/EN essential sound captions",
      wordingPt: "legendas de som essencial em português e inglês, com tamanho e fundo sólido configuráveis",
      wordingEn: "essential sound captions in Portuguese and English, with configurable size and solid background",
      evidencePt: "oito eventos essenciais com legenda PT/EN, escala 85–130% e fundo sólido (src/ui/audioSettings.ts, SoundCaptions.tsx)",
      limitationPt: "só os eventos essenciais catalogados; sem dublagem, não é legenda de diálogo nem transcrição de todos os sons",
    },
    {
      id: "volumes-por-canal",
      category: "audio",
      state: "candidato-com-ressalva",
      labelPt: "Volumes por canal dos sons existentes",
      labelEn: "Per-channel volume for existing sounds",
      wordingPt: "volumes por canal para os sons existentes",
      wordingEn: "per-channel volume for the sounds that exist",
      evidencePt: "buses persistidos ligados ao motor procedural de eventos essenciais e ambiente (src/ui/audioSettings.ts, audioEngine.ts)",
      limitationPt: "lira diegética rara e chamadas curtas procedurais existem nos buses; sem trilha de fundo nem dublagem, e sem prova audível em hardware — não declarar trilha/dublagem ajustáveis",
    },
    {
      id: "remapeamento-teclado",
      category: "entrada",
      state: "candidato-com-ressalva",
      labelPt: "Remapeamento de ações de botão no teclado/mouse",
      labelEn: "Remappable button actions on keyboard/mouse",
      wordingPt: "remapeamento de ações de botão no teclado/mouse",
      wordingEn: "remappable button actions on keyboard/mouse",
      evidencePt: "tela de binds valida conflito/reservado/reset e persiste (desktop/lib/input-settings.cjs, InputRemapPanel)",
      limitationPt: "ações analógicas e gatilhos não remapeiam neste contrato; teclas reservadas do shell são recusadas",
    },
    {
      id: "remapeamento-controle",
      category: "entrada",
      state: "candidato-com-ressalva",
      labelPt: "Remapeamento de botões do controle",
      labelEn: "Remappable controller buttons",
      wordingPt: "remapeamento de botões do controle",
      wordingEn: "remappable controller buttons",
      evidencePt: "bindings efetivos repassados pela cena ao jogador (desktop/lib/input-settings.cjs, construction-play)",
      limitationPt: "sem prova com controle real; layout Steam Input sem validação no configurador/backend real",
    },
    {
      id: "camera-sensibilidade-inverter-zona-morta",
      category: "entrada",
      state: "candidato-com-ressalva",
      labelPt: "Sensibilidade, inverter Y e zona morta configuráveis",
      labelEn: "Configurable sensitivity, Y inversion and dead zone",
      wordingPt: "sensibilidade de câmera, inverter eixo Y e zona morta do analógico configuráveis",
      wordingEn: "configurable camera sensitivity, Y-axis inversion and analog dead zone",
      evidencePt: "sensibilidade 0,2–2×, inverter Y por dispositivo e zona morta persistidos e repassados ao jogador",
      limitationPt: "sem prova de sensação com controle/Deck reais",
    },
    {
      id: "controle-parcial",
      category: "entrada",
      state: "candidato-com-ressalva",
      labelPt: "Suporte parcial a controle",
      labelEn: "Partial controller support",
      wordingPt: "suporte a controle é parcial",
      wordingEn: "controller support is partial",
      evidencePt: "gamepad navega menus/HUD, move Noé/câmera, interage, corre, dá zoom e abre painéis/cicla categoria pelos bindings efetivos",
      limitationPt: "sem prova em hardware (controle/Deck reais, layout Steam Input oficial); nunca declarar controle completo",
    },
    {
      id: "pausa-a-qualquer-momento",
      category: "gameplay",
      state: "candidato-com-ressalva",
      labelPt: "Pausa a qualquer momento e guarda de foco",
      labelEn: "Pause at any time and focus guard",
      wordingPt: "pausa a qualquer momento",
      wordingEn: "pause at any time",
      evidencePt: "Esc/B/Start pausam e congelam o tick; perda de foco/ocultar e cair o último controle pausam com aviso PT/EN",
      limitationPt: "overlay e suspensão do Deck sem prova em hardware; voltar o foco não retoma sozinho, por desenho",
    },
    {
      id: "modo-historia-padrao",
      category: "gameplay",
      state: "candidato-com-ressalva",
      labelPt: "Modo história como padrão, sem derrota por prazo",
      labelEn: "Story mode by default, no defeat by deadline",
      wordingPt: "modo história como padrão, sem derrota por prazo",
      wordingEn: "story mode by default, with no defeat by deadline",
      evidencePt: "dificuldade história é o padrão do núcleo e não derrota por prazo nem morte de grupo (src/game/state.ts)",
      limitationPt: "modo padrão mantém prazo e pressão; declarar os dois modos, sem prometer ausência total de desafio",
    },
    {
      id: "qualidade-janela-ajustaveis",
      category: "visual",
      state: "candidato-com-ressalva",
      labelPt: "Qualidade gráfica e janela ajustáveis",
      labelEn: "Adjustable graphics quality and window mode",
      wordingPt: "qualidade gráfica e modo de janela ajustáveis",
      wordingEn: "adjustable graphics quality and window mode",
      evidencePt: "qualidade baixa/média/alta afeta sombras/DPR; fullscreen/borderless/janela persistem com monitor lembrado",
      limitationPt: "requisitos e FPS seguem provisórios até prova em hardware; não declarar desempenho na loja",
    },
    {
      id: "leitor-de-tela-completo",
      category: "visual",
      state: "nao-declarar",
      labelPt: "Leitor de tela completo",
      labelEn: "Full screen-reader support",
      wordingPt: "",
      wordingEn: "",
      evidencePt: "menus/painéis têm aria-label, role e aria-live em vários pontos da casca",
      limitationPt: "cena 3D sem descrição e fluxo inteiro sem prova com leitor de tela; não declarar suporte",
    },
    {
      id: "modo-daltonismo",
      category: "visual",
      state: "nao-declarar",
      labelPt: "Modo daltonismo",
      labelEn: "Colorblind mode",
      wordingPt: "",
      wordingEn: "",
      evidencePt: "selos e estados têm legenda/sinalização textual em pontos da interface",
      limitationPt: "não existe paleta alternativa nem modo daltonismo; não declarar",
    },
    {
      id: "legendas-de-dialogo",
      category: "audio",
      state: "nao-declarar",
      labelPt: "Legendas de diálogo/dublagem",
      labelEn: "Dialogue subtitles/voice acting",
      wordingPt: "",
      wordingEn: "",
      evidencePt: "texto do jogo existe em PT-BR completo e EN na casca/HUD/painéis/objetivos/códice/diário/nomes (shell de erro ainda PT-BR, QA de localização pendente)",
      limitationPt: "não há dublagem nesta build; legenda de som essencial não cobre diálogo falado",
    },
    {
      id: "controle-completo-deck-verificado",
      category: "entrada",
      state: "nao-declarar",
      labelPt: "Controle completo / Steam Deck Verificado",
      labelEn: "Full controller support / Steam Deck Verified",
      wordingPt: "",
      wordingEn: "",
      evidencePt: "checklist do Deck sem bloqueador de código conhecido (desktop/lib/deck-checklist.cjs)",
      limitationPt: "sem prova em hardware e selo é decisão da Valve; declarar no máximo controle parcial e Deck não testado via Proton",
    },
  ],
  gatesPt: [
    "Reconfirmar cada recurso contra a build final publicada, não contra esta fonte: recurso que sair da build sai da declaração no mesmo passo.",
    "Provar controle, pausa por overlay/suspensão, legibilidade 1280×800 e áudio audível em hardware real antes de marcar item que dependa disso no portal.",
    "Marcar no portal somente as opções que a build provar, com a limitação no texto quando a opção for mais ampla que o recurso real.",
    "Se música, voz, leitor de tela ou modo daltonismo entrarem um dia, atualizar esta fonte e a página na mesma build — nunca antes.",
  ],
  knownBlockersPt: [
    "página ainda fora do ar e modo construção atrás de opção dev até prova visual/FPS em GPU real",
    "controle, Steam Input, overlay, suspensão e legibilidade do Deck sem prova em hardware",
    "EN na build (casca/HUD/painéis/objetivos/códice/diário/nomes) sem listar na interface: falta QA de localização em hardware e tela de erro do shell segue PT-BR",
    "áudio procedural (essencial/ambiente/lira diegética rara/chamadas curtas sem palavras), sem trilha de fundo nem dublagem e sem prova audível em hardware",
  ],
  ownerDecisions: [
    "texto final da seção de acessibilidade no portal, adaptado do candidato contra a build publicada",
    "quais opções marcar no portal quando a página existir, sem ampliar o que a build prova",
    "se leitor de tela, modo daltonismo ou redução de movimento da câmera entram no escopo futuro",
  ],
};

function allAccessibilityStoreText(plan = ACCESSIBILITY_STORE) {
  return [
    plan.status,
    ...plan.principles,
    plan.candidateWording.pt,
    plan.candidateWording.en,
    ...plan.features.flatMap((f) => [
      f.id, f.category, f.state, f.labelPt, f.labelEn,
      f.wordingPt, f.wordingEn, f.evidencePt, f.limitationPt,
    ]),
    ...plan.gatesPt,
    ...plan.knownBlockersPt,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validateAccessibilityStore(plan = ACCESSIBILITY_STORE) {
  const problems = [];
  for (const flag of [
    "pageLive",
    "publishable",
    "accessibilityBadgeClaim",
    "deckVerifiedClaim",
    "fullControllerClaim",
    "screenReaderClaim",
    "colorblindModeClaim",
    "dialogueSubtitlesClaim",
  ]) {
    if (plan[flag] !== false) problems.push(`estado indevido: ${flag}`);
  }
  const ids = plan.features.map((f) => f.id);
  if (new Set(ids).size !== ids.length) problems.push("ids de recurso duplicados");
  for (const required of [
    "escala-fonte-interface",
    "legendas-som-essencial",
    "remapeamento-teclado",
    "controle-parcial",
    "leitor-de-tela-completo",
    "modo-daltonismo",
    "controle-completo-deck-verificado",
  ]) {
    if (!ids.includes(required)) problems.push(`recurso ausente: ${required}`);
  }
  for (const feature of plan.features) {
    if (!feature.evidencePt || !feature.limitationPt) {
      problems.push(`recurso sem evidência/limitação: ${feature.id}`);
    }
    if (feature.state === "candidato-com-ressalva") {
      if (!feature.wordingPt || !feature.wordingEn) {
        problems.push(`candidato sem texto PT/EN: ${feature.id}`);
      }
    } else if (feature.state === "nao-declarar") {
      if (feature.wordingPt || feature.wordingEn) {
        problems.push(`não-declarar com texto de loja: ${feature.id}`);
      }
    } else {
      problems.push(`estado inválido em ${feature.id}: ${feature.state}`);
    }
  }
  const candidate = `${plan.candidateWording.pt}\n${plan.candidateWording.en}`;
  for (const required of [
    "85% a 130%",
    "legendas de som essencial",
    "suporte a controle é parcial",
    "interface, não para a cena 3D",
    "essential sound captions",
    "controller support is partial",
    "interface, not the 3D scene",
  ]) {
    if (!candidate.includes(required)) {
      problems.push(`texto candidato incompleto: ${required}`);
    }
  }
  // Selo inventado é proibido no texto candidato: as negações de
  // limite são obrigatórias, a promessa é que não pode nascer.
  if (/totalmente acessível|fully accessible|controle completo|full controller support(?! is partial)|steam deck verificado|steam deck verified/i.test(candidate)) {
    problems.push("selo ou promessa indevida no texto candidato");
  }
  const text = allAccessibilityStoreText(plan);
  if (/\bship\b/i.test(text)) problems.push("glossário violado: ship");
  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) {
    problems.push("data, preço, URL, App ID ou contato inventado na declaração");
  }
  return problems;
}

function renderAccessibilityStore(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "STORE ACCESSIBILITY DECLARATION — preparation only, page not live, no badge invented, partial controller support only."
      : "DECLARAÇÃO DE ACESSIBILIDADE DA LOJA — só preparo, página fora do ar, nenhum selo inventado, controle apenas parcial.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...ACCESSIBILITY_STORE.principles.map((item) => `- ${item}`),
    "",
    en
      ? "## Candidate store wording (owner adapts against the published build)"
      : "## Texto candidato da loja (dono adapta contra a build publicada)",
    "",
    en ? ACCESSIBILITY_STORE.candidateWording.en : ACCESSIBILITY_STORE.candidateWording.pt,
    "",
    en ? "## Features that exist, with limits" : "## Recursos que existem, com limites",
    "",
  ];
  for (const feature of ACCESSIBILITY_STORE.features) {
    if (feature.state !== "candidato-com-ressalva") continue;
    lines.push(
      `- ${en ? feature.labelEn : feature.labelPt}`,
      `  ${en ? "Wording" : "Texto"}: ${en ? feature.wordingEn : feature.wordingPt}`,
      `  ${en ? "Evidence (PT)" : "Evidência"}: ${feature.evidencePt}`,
      `  ${en ? "Limitation (PT)" : "Limitação"}: ${feature.limitationPt}`,
    );
  }
  lines.push(
    "",
    en ? "## Do not declare" : "## Não declarar",
    "",
  );
  for (const feature of ACCESSIBILITY_STORE.features) {
    if (feature.state !== "nao-declarar") continue;
    lines.push(
      `- ${en ? feature.labelEn : feature.labelPt}: ${feature.limitationPt}`,
    );
  }
  lines.push(
    "",
    en ? "## Gates before marking anything in the portal" : "## Gates antes de marcar qualquer coisa no portal",
    "",
    ...ACCESSIBILITY_STORE.gatesPt.map((item) => `- [ ] GATE ${item}`),
    "",
    en ? "## Known blockers today" : "## Bloqueios conhecidos hoje",
    "",
    ...ACCESSIBILITY_STORE.knownBlockersPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...ACCESSIBILITY_STORE.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  ACCESSIBILITY_STORE,
  allAccessibilityStoreText,
  renderAccessibilityStore,
  validateAccessibilityStore,
};
