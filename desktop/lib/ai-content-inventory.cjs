"use strict";

// Inventário de IA pré-gerada p/ o Content Survey (rodada 29, frente 7).
//
// Regra de evidência: só entra como "confirmado" o que o repo prova
// (prompt/briefing, script gerador, manifesto, lista de arquivos do
// pacote). O que o repo não prova — autoria de cada string, quem
// modelou os GLBs do Blender, nome/versão de modelo — fica marcado
// para o dono confirmar, nunca preenchido por inferência.
//
// Escopo da seção na Steam: conteúdo criado com ajuda de IA que entra
// no jogo/página e é consumido pelo jogador (pré-gerado), separado de
// IA ao vivo durante a execução. Ganho de eficiência de ferramenta
// (código, teste, automação) não é, por si, o conteúdo consumido; mas
// texto/arte embutidos no código são conteúdo e entram abaixo.

const AI_CONTENT_INVENTORY = {
  status: "inventario-interno-nao-submetido",
  submitted: false,
  publishable: false,
  ownerMustConfirm: true,
  // status: declarar | declarar-se-entrar | revisar-com-dono |
  //         nao-entra | ausente
  // evidence: confirmado-no-repo | parcial-no-repo | sem-prova-no-repo
  entries: [
    {
      id: "arte-conceito-boards",
      categoryPt: "Arte de conceito (3 pranchas)",
      categoryEn: "Concept art (3 boards)",
      status: "nao-entra",
      evidence: "confirmado-no-repo",
      detailPt:
        "arca-concept-v1.png, construcao-modular-concept-v1.png e ferramentas-concept-v1.png foram geradas com a ferramenta integrada image_gen (nome/versão do modelo não expostos), com prompts integrais guardados. São referência de modelagem: concepts/ não está na lista de arquivos do pacote desktop nem no app-dist.",
      detailEn:
        "arca-concept-v1.png, construcao-modular-concept-v1.png and ferramentas-concept-v1.png were generated with the built-in image_gen tool (model name/version not exposed), with full prompts kept. They are modeling reference: concepts/ is not in the desktop package file list nor in app-dist.",
      paths: [
        "concepts/arca/arca-concept-v1.png",
        "concepts/arca/image-prompt.txt",
        "concepts/arca/brief-astra.md",
        "concepts/arca/construcao-modular-concept-v1.png",
        "concepts/arca/construcao-modular-prompt.txt",
        "concepts/arca/ferramentas-concept-v1.png",
        "concepts/arca/ferramentas-prompt.txt",
      ],
    },
    {
      id: "icone-executavel",
      categoryPt: "Ícone do executável derivado do conceito",
      categoryEn: "Executable icon derived from the concept",
      status: "declarar-se-entrar",
      evidence: "confirmado-no-repo",
      detailPt:
        "desktop/build/icon.ico e icon.png são recorte/redimensionamento determinístico (Node puro) da prancha arca-concept-v1.png gerada por IA. Se esse ícone for o da build/loja final, declarar como arte pré-gerada derivada; se for substituído por arte final, registrar a troca e sair do inventário.",
      detailEn:
        "desktop/build/icon.ico and icon.png are a deterministic crop/resize (plain Node) of the AI-generated arca-concept-v1.png board. If this icon ships in the final build/store, disclose it as derived pre-generated art; if replaced by final art, record the swap and remove it from the inventory.",
      paths: ["desktop/scripts/make-icon.cjs", "desktop/build/icon.ico"],
    },
    {
      id: "capsulas-rascunho",
      categoryPt: "Cápsulas da loja em rascunho",
      categoryEn: "Draft store capsules",
      status: "declarar-se-entrar",
      evidence: "confirmado-no-repo",
      detailPt:
        "As cápsulas em desktop/press-kit/capsules/ derivam da mesma prancha gerada por IA e estão etiquetadas rascunho-conceito-nao-publicar. Não publicar como cápsula final; se qualquer derivada entrar na página, declarar. Final previsto: captura da build em GPU real ou arte de loja declarada. Animais atuais temporários (dono, 2026-12-16): cápsula final com animal prova cena/legibilidade, sem anunciar a modelagem atual como arte final.",
      detailEn:
        "The capsules in desktop/press-kit/capsules/ derive from the same AI-generated board and are labeled draft-concept-do-not-publish. Do not publish them as final capsules; if any derivative reaches the page, disclose it. Planned final: a real-build GPU capture or declared store art. Current animals are temporary (owner, 2026-12-16): a final capsule showing animals proves scene/legibility, without announcing the current modeling as final art.",
      paths: [
        "desktop/scripts/make-capsules.py",
        "desktop/press-kit/capsules/manifesto.json",
      ],
    },
    {
      id: "texto-do-jogo",
      categoryPt: "Texto consumido no jogo (PT completo e EN na build, sem listar na interface)",
      categoryEn: "In-game text (complete PT and EN in the build, not listed as interface language)",
      status: "declarar",
      evidence: "parcial-no-repo",
      detailPt:
        "Códice de 51 verbetes (gerado de docs/CODICE.md), diário, objetivos, HUD/casca, conquistas e a localização EN da build (sem listar inglês na interface até QA/shell) são conteúdo consumido pelo jogador. O desenvolvimento usa agentes de IA e esses textos foram criados/revisados com essa ajuda sob direção e aprovação do dono; o repo não prova a autoria linha a linha nem proporção, então a descrição não quantifica nem nomeia modelo.",
      detailEn:
        "The 51-entry codex (generated from docs/CODICE.md), journal, objectives, HUD/shell, achievements and the build's EN localization (English not listed as an interface language until localization QA and the shell) are player-consumed content. Development uses AI agents and this text was created/revised with that help under the owner's direction and approval; the repo does not prove line-by-line authorship or proportion, so the description neither quantifies nor names a model.",
      paths: ["docs/CODICE.md", "src/ui/codexData.ts", "src/ui/i18n.ts"],
    },
    {
      id: "modelos-procedurais-codigo",
      categoryPt: "Modelos/ambiente procedurais definidos em código",
      categoryEn: "Procedural models/environment defined in code",
      status: "declarar",
      evidence: "parcial-no-repo",
      detailPt:
        "Silhuetas/modelos próprios dos animais, personagens, ambiente, madeira em shader e ícones de conquista são geometria/desenho procedural definido em código, produzido na onda de desenvolvimento com agentes de IA e revisão por testes. Não são saída de modelo generativo de imagem/3D guardada como asset; descrever como conteúdo criado com ajuda de IA, sem fingir asset gerado por prompt. Os animais atuais são temporários (dono, 2026-12-16): modelagem final melhor depois, sem mudar envelope/recinto/quantidade e sem anunciar a modelagem atual como arte final; quando a troca acontecer, reconferir este item e a descrição antes de submeter.",
      detailEn:
        "Animal silhouettes/own models, characters, environment, shader wood and achievement icons are procedural geometry/drawing defined in code, produced during AI-agent development waves and reviewed by tests. They are not generative image/3D model output stored as assets; describe them as AI-assisted content, without pretending they are prompt-generated assets. The current animals are temporary (owner, 2026-12-16): better final modeling later, without changing envelope/enclosure/quantity and without announcing the current modeling as final art; when the swap happens, recheck this item and the disclosure before submitting.",
      paths: [
        "src/arca/animal-silhouettes.ts",
        "src/arca/wood-material.ts",
        "desktop/scripts/make-achievement-icons.cjs",
        "desktop/steam-icons/manifest.json",
      ],
    },
    {
      id: "glbs-blender",
      categoryPt: "GLBs do Blender (exterior, interior, terreno)",
      categoryEn: "Blender GLBs (exterior, interior, terrain)",
      status: "revisar-com-dono",
      evidence: "sem-prova-no-repo",
      detailPt:
        "Os .blend/GLBs seguem a prancha de conceito gerada por IA como referência artística, com medidas do briefing como autoridade. O repo não registra quem ou o quê modelou cada malha; não afirmar geração por IA nem modelagem manual sem o dono confirmar a origem antes de submeter.",
      detailEn:
        "The .blend/GLBs follow the AI-generated concept board as artistic reference, with the brief's measurements as authority. The repo does not record who or what modeled each mesh; do not claim AI generation or manual modeling until the owner confirms the origin before submitting.",
      paths: [
        "concepts/arca/brief-astra.md",
        "public/assets/arca/manifest.json",
      ],
    },
    {
      id: "texto-loja-presskit",
      categoryPt: "Texto da página da loja e press kit",
      categoryEn: "Store page and press-kit text",
      status: "declarar-se-entrar",
      evidence: "parcial-no-repo",
      detailPt:
        "Descrições PT/EN, fact sheets e textos de suporte foram preparados com ajuda de agentes de IA. Se entrarem na página/press kit publicados, entram na descrição; screenshots e trailer finais devem ser captura da build real, não conceito.",
      detailEn:
        "PT/EN descriptions, fact sheets and support text were prepared with AI-agent help. If they reach the published page/press kit, they belong in the description; final screenshots and trailer must be real-build captures, not concept art.",
      paths: ["docs/PAGINA-STEAM.md", "desktop/press-kit/README.md"],
    },
    {
      id: "audio-e-voz",
      categoryPt: "Áudio procedural e chamadas curtas sem palavras",
      categoryEn: "Procedural audio and short wordless calls",
      status: "declarar",
      evidence: "confirmado-no-repo",
      detailPt:
        "O áudio é procedural WebAudio definido em código (buses, eventos essenciais com legenda, ambiente contínuo, lira rara diegética e chamadas curtas sem palavras), produzido com ajuda de agentes de IA e revisão por testes; nenhum asset sonoro, trilha de fundo, dublagem ou voz sintética com fala. Se um dia entrar som gravado/licenciado ou voz sintética, atualizar este inventário antes de submeter.",
      detailEn:
        "Audio is procedural WebAudio defined in code (buses, essential events with captions, continuous ambience, rare diegetic lyre and short wordless calls), produced with AI-agent help and reviewed by tests; no sound asset, background score, dubbing or synthetic speech. If recorded/licensed sound or synthetic voice ever ships, update this inventory before submitting.",
      paths: ["src/ui/audioEngine.ts", "desktop/lib/audio-plan.cjs"],
    },
    {
      id: "ia-ao-vivo",
      categoryPt: "IA ao vivo durante a execução",
      categoryEn: "Live AI while running",
      status: "ausente",
      evidence: "confirmado-no-repo",
      detailPt:
        "Nenhum serviço de IA é chamado em runtime e nenhum texto/imagem/fala é gerado ao vivo para o jogador no desenho atual. Se mudar, declarar com guardrails antes de submeter.",
      detailEn:
        "No AI service is called at runtime and no text/image/speech is live-generated for the player in the current design. If that changes, disclose it with guardrails before submitting.",
      paths: ["desktop/lib/content-survey.cjs"],
    },
    {
      id: "codigo-e-ferramentas",
      categoryPt: "Código, testes e automação",
      categoryEn: "Code, tests and automation",
      status: "nao-entra",
      evidence: "parcial-no-repo",
      detailPt:
        "Código de gameplay/shell, testes, scripts de build e otimização de assets são ferramenta/eficiência de desenvolvimento, não conteúdo consumido por si. Isso não esconde o conteúdo embutido neles: texto, desenho procedural e arte derivada estão nos itens acima.",
      detailEn:
        "Gameplay/shell code, tests, build scripts and asset optimization are development tooling/efficiency, not consumed content by themselves. That does not hide content embedded in them: text, procedural drawing and derived art are in the items above.",
      paths: ["desktop/package.json", "desktop/scripts/prepare-dist.cjs"],
    },
    {
      id: "fora-do-pacote",
      categoryPt: "Laboratório e kit legado fora do pacote",
      categoryEn: "Lab and legacy kit outside the package",
      status: "nao-entra",
      evidence: "confirmado-no-repo",
      detailPt:
        "prepare-dist exclui o chunk do laboratório e o GLB modular legado do pacote desktop; concepts/ e docs/ também não estão na lista de arquivos empacotados. Conteúdo inacessível enviado na build, se um dia existir, volta ao inventário.",
      detailEn:
        "prepare-dist excludes the lab chunk and the legacy modular GLB from the desktop package; concepts/ and docs/ are also not in the packaged file list. Inaccessible content shipped in the build, if it ever exists, returns to the inventory.",
      paths: ["desktop/scripts/prepare-dist.cjs", "desktop/package.json"],
    },
  ],
  // Descrição candidata p/ o dono adaptar no portal. Não submeter
  // sem fechar os itens "revisar-com-dono" e conferir a build final.
  candidateDisclosurePt:
    "Parte do conteúdo pré-gerado deste jogo foi criada com ajuda de IA sob direção e revisão do desenvolvedor: textos do jogo e da página (incluindo códice, diário, objetivos e localização), desenho procedural definido em código (animais, personagens, ambiente e ícones) e arte de conceito usada como referência de modelagem, da qual derivam o ícone atual e rascunhos de cápsula não publicados. Não há IA gerando conteúdo ao vivo durante a execução.",
  candidateDisclosureEn:
    "Some pre-generated content in this game was created with AI assistance under the developer's direction and review: in-game and store-page text (including the codex, journal, objectives and localization), procedural drawing defined in code (animals, characters, environment and icons), and concept art used as modeling reference, from which the current icon and unpublished capsule drafts derive. No AI generates content live while the game runs.",
  ownerConfirmations: [
    "origem dos GLBs do Blender: modelagem manual, assistida ou gerada — o repo não prova",
    "ícone final da build/loja: mantém o derivado do conceito ou substitui por arte final",
    "cápsulas finais: captura da build/arte declarada, sem publicar o rascunho derivado do conceito",
    "modelagem final dos animais (atuais temporários): origem e ajuda de IA da troca registradas antes de submeter, sem anunciar a atual como arte final",
    "áudio futuro além do procedural atual: fonte real (gravado/licenciado ou voz sintética) antes de submeter",
    "qualquer asset de terceiro licenciado que entrar na build, com licença registrada",
    "nome/versão de ferramenta ou modelo só se o dono tiver registro; o repo só prova image_gen sem versão exposta",
  ],
  submitGate: [
    "inventário reconferido contra a build e a página finais, incluindo conteúdo inacessível enviado",
    "itens revisar-com-dono fechados pelo dono, sem autoria inventada",
    "descrição candidata adaptada à redação vigente do portal pelo dono",
    "IA ao vivo continua ausente ou é declarada com guardrails",
  ],
};

function allInventoryText() {
  return [
    ...AI_CONTENT_INVENTORY.entries.flatMap((entry) => [
      entry.categoryPt,
      entry.categoryEn,
      entry.status,
      entry.evidence,
      entry.detailPt,
      entry.detailEn,
      ...entry.paths,
    ]),
    AI_CONTENT_INVENTORY.candidateDisclosurePt,
    AI_CONTENT_INVENTORY.candidateDisclosureEn,
    ...AI_CONTENT_INVENTORY.ownerConfirmations,
    ...AI_CONTENT_INVENTORY.submitGate,
  ].join("\n");
}

function validateAiContentInventory(inventory = AI_CONTENT_INVENTORY) {
  const problems = [];
  if (inventory.submitted !== false) problems.push("inventário não foi submetido");
  if (inventory.publishable !== false) problems.push("inventário interno não é publicável");
  if (inventory.ownerMustConfirm !== true) {
    problems.push("dono precisa confirmar os itens sem prova no repo");
  }

  const byId = Object.fromEntries(inventory.entries.map((e) => [e.id, e]));
  for (const required of [
    "arte-conceito-boards",
    "icone-executavel",
    "capsulas-rascunho",
    "texto-do-jogo",
    "modelos-procedurais-codigo",
    "glbs-blender",
    "texto-loja-presskit",
    "audio-e-voz",
    "ia-ao-vivo",
    "codigo-e-ferramentas",
    "fora-do-pacote",
  ]) {
    if (!byId[required]) problems.push(`item ausente: ${required}`);
  }
  // O que o repo prova não pode ser escondido nem exagerado.
  if (byId["arte-conceito-boards"]?.evidence !== "confirmado-no-repo") {
    problems.push("pranchas image_gen são fato do repo");
  }
  if (byId["glbs-blender"]?.status !== "revisar-com-dono") {
    problems.push("origem dos GLBs não pode ser afirmada sem o dono");
  }
  if (byId["ia-ao-vivo"]?.status !== "ausente") {
    problems.push("ia-ao-vivo está ausente hoje");
  }
  // Áudio procedural existe na build; declarar sem fingir trilha/dublagem.
  if (byId["audio-e-voz"]?.status !== "declarar") {
    problems.push("áudio procedural precisa ser declarado");
  }
  if (!/sem palavras|wordless/.test(byId["audio-e-voz"]?.detailPt ?? "")) {
    problems.push("chamadas curtas sem palavras precisam ficar explícitas");
  }
  // Animais atuais temporários (dono, 2026-12-16): nunca arte final.
  if (!/animais atuais são temporários/.test(byId["modelos-procedurais-codigo"]?.detailPt ?? "")) {
    problems.push("animais atuais temporários precisam ficar explícitos no inventário");
  }
  if (!/sem anunciar a modelagem atual como arte final/.test(byId["modelos-procedurais-codigo"]?.detailPt ?? "")) {
    problems.push("modelagem atual não pode ser anunciada como arte final");
  }
  if (!/animais atuais temporários/i.test(byId["capsulas-rascunho"]?.detailPt ?? "")) {
    problems.push("cápsulas precisam declarar os animais atuais temporários");
  }
  for (const entry of inventory.entries) {
    if (!entry.paths?.length) problems.push(`sem evidência de caminho: ${entry.id}`);
  }

  const text = allInventoryText();
  // Nenhum modelo/ferramenta nomeado além do que o repo prova.
  if (/\b(ChatGPT|GPT-\d|Claude|Midjourney|Stable Diffusion|DALL[- ]?E|Runway|Sora)\b/i.test(text)) {
    problems.push("modelo/ferramenta nomeado sem prova no repo");
  }
  if (!/image_gen/.test(text)) problems.push("ferramenta provada (image_gen) ausente");
  if (!/sem versão exposta|versão do modelo não expostos|model name\/version not exposed/i.test(text)) {
    problems.push("limite do registro image_gen precisa ficar explícito");
  }
  for (const required of ["pré-gerado", "ajuda de IA", "ao vivo"]) {
    if (!inventory.candidateDisclosurePt.includes(required)) {
      problems.push(`descrição PT incompleta: ${required}`);
    }
  }
  for (const required of ["pre-generated", "AI assistance", "live"]) {
    if (!inventory.candidateDisclosureEn.includes(required)) {
      problems.push(`descrição EN incompleta: ${required}`);
    }
  }
  return problems;
}

function renderAiContentInventory(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "PRE-GENERATED AI CONTENT INVENTORY — internal, not submitted; owner confirmation required."
      : "INVENTÁRIO DE IA PRÉ-GERADA — interno, não submetido; confirmação do dono necessária.",
    "",
    en
      ? "Only what the repo proves is marked confirmed. Authorship the repo does not prove stays with the owner to confirm; no model is named beyond image_gen with no exposed version."
      : "Só o que o repo prova é marcado confirmado. Autoria que o repo não prova fica para o dono confirmar; nenhum modelo é nomeado além de image_gen sem versão exposta.",
    "",
  ];
  for (const entry of AI_CONTENT_INVENTORY.entries) {
    lines.push(
      `- [ ] ${en ? entry.categoryEn : entry.categoryPt} — ${entry.status} (${entry.evidence}). ${en ? entry.detailEn : entry.detailPt}`,
      `  ${en ? "Evidence" : "Evidência"}: ${entry.paths.join(", ")}`,
    );
  }
  lines.push(
    "",
    en ? "## Candidate disclosure (owner adapts in the portal)" : "## Descrição candidata (dono adapta no portal)",
    "",
    en ? AI_CONTENT_INVENTORY.candidateDisclosureEn : AI_CONTENT_INVENTORY.candidateDisclosurePt,
    "",
    en ? "## Owner confirmations" : "## Confirmações do dono",
    "",
    ...AI_CONTENT_INVENTORY.ownerConfirmations.map((item) => `- [ ] ${item}`),
    "",
    en ? "## Submission gate" : "## Gate de submissão",
    "",
    ...AI_CONTENT_INVENTORY.submitGate.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  AI_CONTENT_INVENTORY,
  allInventoryText,
  renderAiContentInventory,
  validateAiContentInventory,
};
