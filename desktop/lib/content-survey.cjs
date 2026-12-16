"use strict";

// Classificação etária + Content Survey da Steam (rodada 28, frente 7).
//
// Preparação interna honesta, NÃO decisão de classificação: nenhuma
// faixa etária, selo regional ou descriptor oficial é afirmado aqui.
// Quem decide/gera é o processo vigente no portal da Steam (e, quando
// houver, a autoridade regional competente), a partir das respostas do
// dono e da build/página finais. A redação das perguntas abaixo é
// nossa, para preparar a conversa; a redação do portal prevalece.
//
// Processo conferido na documentação Steamworks em 2026-12-15:
// o Content Survey tem três seções obrigatórias antes da revisão —
// General Content, Mature Content e Generative AI Content. A primeira
// gera classificações regionais exibidas na página; a segunda afeta a
// apresentação conforme preferências do cliente e exige declarar todo
// conteúdo adulto enviado na build, mesmo inacessível; a terceira
// trata de conteúdo criado com IA que entra no jogo (pré-gerado) e de
// conteúdo gerado durante a execução (ao vivo).

const CONTENT_SURVEY = {
  status: "preparado-nao-submetido",
  submitted: false,
  ratingDecision: null,
  ratingClaimAllowed: false,
  publishable: false,
  ownerMustAnswerInPortal: true,
  sections: [
    {
      id: "general-content",
      titlePt: "Conteúdo geral",
      titleEn: "General Content",
      purposePt:
        "Temas presentes no jogo; as respostas geram classificações de autoridades regionais exibidas na página após o lançamento.",
      purposeEn:
        "Topics present in the game; the answers generate regional rating-board ratings shown on the store page after release.",
    },
    {
      id: "mature-content",
      titlePt: "Conteúdo maduro",
      titleEn: "Mature Content",
      purposePt:
        "Conteúdo sensível que o jogador pode encontrar; afeta a apresentação conforme as preferências do cliente. Declarar também conteúdo adulto enviado na build mesmo se inacessível.",
      purposeEn:
        "Sensitive content players may encounter; it affects presentation against each customer's preferences. Disclose adult content uploaded in the build even if inaccessible.",
    },
    {
      id: "generative-ai-content",
      titlePt: "Conteúdo de IA generativa",
      titleEn: "Generative AI Content",
      purposePt:
        "Conteúdo criado com ajuda de IA que entra no jogo e é consumido pelo jogador, separado entre pré-gerado e gerado ao vivo durante a execução.",
      purposeEn:
        "AI-assisted content that ships with the game and is consumed by players, split between pre-generated and live-generated while the game runs.",
    },
  ],
  // Respostas propostas para o dono conferir contra a build final.
  // "revisar" não é evasiva: é o ponto em que a redação exata do
  // portal ou o conteúdo final pode mudar a marcação.
  answers: [
    {
      id: "combate-do-jogador",
      section: "general-content",
      topicPt: "Combate ou violência praticada pelo jogador",
      topicEn: "Combat or violence performed by the player",
      proposed: "nao",
      evidencePt:
        "Não há combate, arma, caça, sabotagem ou agressão jogável; o loop é construir, cuidar, embarcar e atravessar o ano.",
      evidenceEn:
        "There is no combat, weapon, hunting, sabotage or playable aggression; the loop is building, caring, embarking and living through the year.",
      reviewerAccessPt: "Loop principal do canteiro ao ano dentro da arca.",
    },
    {
      id: "violencia-tematica",
      section: "general-content",
      topicPt: "Violência como tema da narrativa",
      topicEn: "Violence as a narrative theme",
      proposed: "sim",
      evidencePt:
        "A premissa bíblica descreve uma terra cheia de violência/corrupção e vizinhos podem reagir com indiferença ou escárnio à pregação, sem agressão encenada nem gore.",
      evidenceEn:
        "The biblical premise describes a world filled with violence/corruption, and neighbors may react with indifference or scorn to preaching, without staged aggression or gore.",
      reviewerAccessPt: "Prólogo, códice e interações de pregação/escuta.",
    },
    {
      id: "desastre-e-morte",
      section: "general-content",
      topicPt: "Desastre, destruição e morte",
      topicEn: "Disaster, destruction and death",
      proposed: "sim",
      evidencePt:
        "O dilúvio destrói o mundo conhecido e a morte de quem ficou fora é implicada fora de cena; não há corpos, ferimentos detalhados ou espetáculo de afogamento.",
      evidenceEn:
        "The flood destroys the known world and the deaths of those left outside are implied off-screen; there are no bodies, detailed injuries or drowning spectacle.",
      reviewerAccessPt: "Selagem, chuva, águas e ausência dos vizinhos durante a viagem.",
    },
    {
      id: "sacrificio-animal",
      section: "general-content",
      topicPt: "Morte/sacrifício de animais",
      topicEn: "Animal death/sacrifice",
      proposed: "sim",
      evidencePt:
        "Após a saída há holocausto de um indivíduo de cada grupo limpo presumido, tratado com sobriedade, sem abate encenado, sangue, gore ou recompensa farmável. A ração dos carnívoros é abstrata e fora de cena.",
      evidenceEn:
        "After leaving the ark there is a burnt offering of one individual from each presumed clean group, treated soberly, with no staged slaughter, blood, gore or farmable reward. Carnivore rations are abstract and off-screen.",
      reviewerAccessPt: "Beat do altar após a saída; fornecer save/rota direta ao revisor.",
    },
    {
      id: "doenca-e-cuidado-animal",
      section: "general-content",
      topicPt: "Doença e sofrimento animal",
      topicEn: "Animal illness and suffering",
      proposed: "revisar",
      evidencePt:
        "O ano dentro inclui sinais de cuidado, doença com quarentena e recuperação, sem morte de grupo no desenho aprovado; conferir a apresentação final antes de marcar intensidade.",
      evidenceEn:
        "The year inside includes care signals, illness with quarantine and recovery, with no group death in the approved design; check the final presentation before marking intensity.",
      reviewerAccessPt: "Rondas do ano dentro e HUD de cuidado por classe.",
    },
    {
      id: "sangue-e-gore",
      section: "mature-content",
      topicPt: "Sangue, ferimentos ou gore",
      topicEn: "Blood, injuries or gore",
      proposed: "nao",
      evidencePt:
        "Nenhum sangue ou gore está no desenho aprovado, inclusive no altar. Auditar assets e conteúdo inacessível da build final antes de responder.",
      evidenceEn:
        "No blood or gore is in the approved design, including at the altar. Audit assets and inaccessible content in the final build before answering.",
      reviewerAccessPt: "Altar, viagem e auditoria de assets da build enviada.",
    },
    {
      id: "sexo-e-nudez",
      section: "mature-content",
      topicPt: "Conteúdo sexual ou nudez",
      topicEn: "Sexual content or nudity",
      proposed: "nao",
      evidencePt:
        "Há casais na família e grupos de animais embarcados em pares ou sete pares como unidades de planejamento — com exceções declaradas como colônias fundadoras e hermafroditas — sem ato sexual, nudez, insinuação ou reprodução encenada.",
      evidenceEn:
        "There are couples in the family and animal groups embarked in pairs or seven pairs as planning units — with declared exceptions such as founding colonies and hermaphrodites — with no sexual act, nudity, innuendo or staged reproduction.",
      reviewerAccessPt: "Família, embarque e códice.",
    },
    {
      id: "linguagem",
      section: "general-content",
      topicPt: "Linguagem imprópria",
      topicEn: "Strong language",
      proposed: "nao",
      evidencePt:
        "Nenhum palavrão está no desenho aprovado; conferir todos os textos finais e localizações, inclusive códice, diário e conquistas.",
      evidenceEn:
        "No profanity is in the approved design; check all final text and localization, including the codex, journal and achievements.",
      reviewerAccessPt: "Textos finais PT/EN e busca textual da build.",
    },
    {
      id: "alcool-drogas-tabaco",
      section: "general-content",
      topicPt: "Álcool, drogas ou tabaco",
      topicEn: "Alcohol, drugs or tobacco",
      proposed: "nao",
      evidencePt:
        "A vinha/embriaguez fica fora da versão 1 aprovada; não há vinho como ração nem uso de drogas/tabaco.",
      evidenceEn:
        "The vineyard/drunkenness episode is outside the approved version 1; there is no wine as rations and no drug/tobacco use.",
      reviewerAccessPt: "Estoque, refeições e epílogo até o arco/modo livre.",
    },
    {
      id: "apostas",
      section: "general-content",
      topicPt: "Apostas ou mecânicas semelhantes a jogo de azar",
      topicEn: "Gambling or gambling-like mechanics",
      proposed: "nao",
      evidencePt:
        "Não há aposta, cassino, loot box ou recompensa aleatória comprável; a troca com vizinhos é escambo simples sem moeda.",
      evidenceEn:
        "There is no gambling, casino, loot box or purchasable random reward; neighbor exchange is simple barter without currency.",
      reviewerAccessPt: "Escambo e economia do canteiro.",
    },
    {
      id: "medo-e-tensao",
      section: "general-content",
      topicPt: "Medo, tensão ou conteúdo assustador",
      topicEn: "Fear, tension or frightening content",
      proposed: "revisar",
      evidencePt:
        "Tempestade, águas, confinamento, escuridão e espera podem gerar tensão leve; não é jogo de terror nem usa sustos. Marcar conforme a redação e a apresentação final.",
      evidenceEn:
        "Storm, waters, confinement, darkness and waiting may create mild tension; this is not a horror game and does not use jump scares. Mark according to the wording and final presentation.",
      reviewerAccessPt: "Chuva, águas, interior à noite e vigília.",
    },
    {
      id: "religiao",
      section: "general-content",
      topicPt: "Temas religiosos",
      topicEn: "Religious themes",
      proposed: "sim",
      evidencePt:
        "É uma narrativa bíblica de Gênesis com chamado, pregação, oração doméstica, altar e aliança; sem contador de conversão, barra de fé ou recompensa por crença.",
      evidenceEn:
        "It is a Genesis biblical narrative with a calling, preaching, household prayer, altar and covenant; with no conversion counter, faith meter or reward for belief.",
      reviewerAccessPt: "Arco completo e códice com camadas de certeza.",
    },
    {
      id: "discriminacao",
      section: "general-content",
      topicPt: "Discriminação ou conteúdo de ódio",
      topicEn: "Discrimination or hate content",
      proposed: "nao",
      evidencePt:
        "Cam não é vilão, a maldição registrada é sobre Canaã e usos racistas posteriores não são reproduzidos; nenhum grupo real é alvo.",
      evidenceEn:
        "Ham is not a villain, the recorded curse concerns Canaan, and later racist uses are not reproduced; no real group is targeted.",
      reviewerAccessPt: "Personagens, códice e epílogo.",
    },
    {
      id: "interacao-online",
      section: "general-content",
      topicPt: "Interação online, chat ou conteúdo de usuários",
      topicEn: "Online interaction, chat or user-generated content",
      proposed: "nao",
      evidencePt:
        "Jogo single-player sem chat, multiplayer ou conteúdo gerado por usuários dentro do jogo; comunidade da Steam é recurso da plataforma, fora da build.",
      evidenceEn:
        "A single-player game with no chat, multiplayer or user-generated content inside the game; the Steam community is a platform feature outside the build.",
      reviewerAccessPt: "Menus e ausência de modos online na build.",
    },
    {
      id: "compras-no-jogo",
      section: "general-content",
      topicPt: "Compras dentro do jogo",
      topicEn: "In-game purchases",
      proposed: "revisar",
      evidencePt:
        "Nenhuma microtransação está no desenho atual; preço, DLC e monetização final ainda são decisão do dono, então reconferir antes de submeter.",
      evidenceEn:
        "No microtransaction is in the current design; final price, DLC and monetization are still the owner's decision, so recheck before submitting.",
      reviewerAccessPt: "Build final e página da loja na submissão.",
    },
    {
      id: "ia-pre-gerada",
      section: "generative-ai-content",
      topicPt: "Conteúdo pré-gerado com ajuda de IA",
      topicEn: "Pre-generated AI-assisted content",
      proposed: "declarar-e-descrever",
      evidencePt:
        "O desenvolvimento usa agentes de IA e parte do conteúdo consumido pelo jogador pode ter sido criada com essa ajuda (texto, desenho, localização, arte/modelos procedurais ou áudio, conforme o que entrar na build). O dono deve inventariar a build final e descrever com precisão, sem tratar ganho de eficiência de ferramenta como se fosse o conteúdo.",
      evidenceEn:
        "Development uses AI agents and some player-consumed content may have been created with that help (text, design, localization, art/procedural models or audio, depending on what ships). The owner must inventory the final build and describe it accurately, without treating tool efficiency gains as the content itself.",
      reviewerAccessPt: "Inventário final de texto, arte, áudio e localização da build.",
    },
    {
      id: "ia-ao-vivo",
      section: "generative-ai-content",
      topicPt: "Conteúdo gerado por IA durante a execução",
      topicEn: "Live-generated AI content while running",
      proposed: "nao",
      evidencePt:
        "No desenho atual o jogo não chama serviço de IA enquanto roda e não gera fala, imagem ou texto ao vivo para o jogador; se isso mudar, declarar guardrails antes de submeter.",
      evidenceEn:
        "In the current design the game does not call an AI service while running and does not live-generate speech, images or text for the player; if that changes, disclose guardrails before submitting.",
      reviewerAccessPt: "Build final sem serviço de IA em runtime.",
    },
  ],
  // Candidatos internos de conversa, não descriptors oficiais e não
  // texto para copiar como classificação. Servem para o dono não
  // esquecer temas ao responder às perguntas reais do portal.
  descriptorCandidatesPt: [
    "violência temática e desastre natural na narrativa",
    "morte implicada fora de cena",
    "sacrifício animal tratado sem gore",
    "temas religiosos bíblicos",
    "tensão leve de tempestade e confinamento",
  ],
  descriptorCandidatesEn: [
    "thematic violence and natural disaster in the narrative",
    "implied off-screen death",
    "animal sacrifice treated without gore",
    "biblical religious themes",
    "mild storm and confinement tension",
  ],
  matureDescriptorPt:
    "Sem combate do jogador nem gore. A narrativa bíblica trata de violência humana, destruição pelo dilúvio e mortes fora de cena; após a saída, há holocausto de animais limpos tratado com sobriedade, sem abate encenado nem recompensa.",
  matureDescriptorEn:
    "No player combat or gore. The biblical narrative deals with human violence, destruction by the flood and off-screen deaths; after leaving the ark, there is a burnt offering of clean animals treated soberly, with no staged slaughter or reward.",
  submitGate: [
    "dono responde ao Content Survey vigente no portal, sem copiar faixa ou descriptor desta preparação",
    "respostas conferidas contra a build e a página finais, incluindo conteúdo inacessível enviado",
    "inventário de conteúdo pré-gerado com ajuda de IA fechado sobre o que realmente entra na build",
    "rota/save de revisão para dilúvio, pregação, ano dentro e altar entregue ao revisor",
    "classificações oficiais já emitidas, se existirem, inseridas somente na seção própria do portal",
    "nenhuma faixa etária publicada antes de o portal/autoridade competente gerar ou confirmar a decisão",
  ],
  sources: [
    "https://partner.steamgames.com/doc/gettingstarted/contentsurvey",
    "https://partner.steamgames.com/doc/gettingstarted/contentsurvey/germany",
    "https://partner.steamgames.com/doc/store/age_gate",
  ],
};

function allContentSurveyText() {
  return [
    ...CONTENT_SURVEY.sections.flatMap((section) => [
      section.titlePt,
      section.titleEn,
      section.purposePt,
      section.purposeEn,
    ]),
    ...CONTENT_SURVEY.answers.flatMap((answer) => [
      answer.topicPt,
      answer.topicEn,
      answer.proposed,
      answer.evidencePt,
      answer.evidenceEn,
      answer.reviewerAccessPt,
    ]),
    ...CONTENT_SURVEY.descriptorCandidatesPt,
    ...CONTENT_SURVEY.descriptorCandidatesEn,
    CONTENT_SURVEY.matureDescriptorPt,
    CONTENT_SURVEY.matureDescriptorEn,
    ...CONTENT_SURVEY.submitGate,
  ].join("\n");
}

function validateContentSurvey(survey = CONTENT_SURVEY) {
  const problems = [];

  if (survey.submitted !== false) problems.push("questionário não foi submetido");
  if (survey.ratingDecision !== null) {
    problems.push("nenhuma decisão de classificação pode ser declarada");
  }
  if (survey.ratingClaimAllowed !== false) {
    problems.push("nenhuma faixa etária pode ser afirmada nesta preparação");
  }
  if (survey.publishable !== false) problems.push("preparação não é publicável");
  if (survey.ownerMustAnswerInPortal !== true) {
    problems.push("o dono precisa responder no portal vigente");
  }

  const sectionIds = survey.sections.map((section) => section.id);
  for (const required of [
    "general-content",
    "mature-content",
    "generative-ai-content",
  ]) {
    if (!sectionIds.includes(required)) problems.push(`seção ausente: ${required}`);
  }

  const answerIds = survey.answers.map((answer) => answer.id);
  for (const required of [
    "combate-do-jogador",
    "violencia-tematica",
    "desastre-e-morte",
    "sacrificio-animal",
    "sangue-e-gore",
    "sexo-e-nudez",
    "linguagem",
    "alcool-drogas-tabaco",
    "apostas",
    "religiao",
    "interacao-online",
    "compras-no-jogo",
    "ia-pre-gerada",
    "ia-ao-vivo",
  ]) {
    if (!answerIds.includes(required)) problems.push(`tema ausente: ${required}`);
  }

  const byId = Object.fromEntries(survey.answers.map((answer) => [answer.id, answer]));
  // A honestidade central desta rodada: não esconder os temas que
  // existem só porque não há combate jogável.
  for (const id of ["violencia-tematica", "desastre-e-morte", "sacrificio-animal", "religiao"]) {
    if (byId[id]?.proposed !== "sim") problems.push(`tema presente deve ser declarado: ${id}`);
  }
  if (byId["ia-pre-gerada"]?.proposed !== "declarar-e-descrever") {
    problems.push("IA pré-gerada precisa de inventário e descrição do dono");
  }
  if (byId["ia-ao-vivo"]?.proposed !== "nao") {
    problems.push("IA ao vivo só muda com novo desenho e guardrails declarados");
  }

  const text = allContentSurveyText();
  // Nenhuma faixa/selo inventado. Números de processo e referências
  // bíblicas não entram neste texto; se entrarem, revisar a regra.
  if (/\b(PEGI|ESRB|USK|ClassInd|IARC)\s*(?:de\s*)?\d/i.test(text)) {
    problems.push("faixa de autoridade regional inventada");
  }
  if (/\b(?:livre para todas as idades|classificaç[aã]o\s*(?:é|de|:)?\s*\d+|rated\s+\d+\+|ages?\s+\d+\+)\b/i.test(text)) {
    problems.push("decisão etária afirmada sem portal/autoridade");
  }
  if (/sem viol[êe]ncia|no violence/i.test(text)) {
    problems.push("descriptor amplo demais: violência temática existe");
  }
  if (/https?:\/\/(?!partner\.steamgames\.com\/)/i.test(text)) {
    problems.push("fonte fora da documentação oficial citada");
  }

  for (const required of [
    "mortes fora de cena",
    "holocausto de animais limpos",
    "sem abate encenado",
  ]) {
    if (!survey.matureDescriptorPt.includes(required)) {
      problems.push(`descriptor PT incompleto: ${required}`);
    }
  }
  for (const required of [
    "off-screen deaths",
    "burnt offering of clean animals",
    "no staged slaughter",
  ]) {
    if (!survey.matureDescriptorEn.includes(required)) {
      problems.push(`descriptor EN incompleto: ${required}`);
    }
  }

  return problems;
}

function renderContentSurvey(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "AGE RATING / CONTENT SURVEY PREPARATION — not submitted and no rating decision is claimed."
      : "PREPARAÇÃO DE CLASSIFICAÇÃO ETÁRIA / CONTENT SURVEY — não submetida e nenhuma decisão de classificação é afirmada.",
    "",
    en
      ? "The owner must answer the current Steamworks survey against the final build and store page. The portal wording prevails over this internal preparation."
      : "O dono deve responder ao questionário vigente no Steamworks contra a build e a página finais. A redação do portal prevalece sobre esta preparação interna.",
    "",
  ];

  for (const section of CONTENT_SURVEY.sections) {
    lines.push(`## ${en ? section.titleEn : section.titlePt}`, "");
    lines.push(en ? section.purposeEn : section.purposePt, "");
    for (const answer of CONTENT_SURVEY.answers.filter(
      (item) => item.section === section.id,
    )) {
      lines.push(
        `- [ ] ${en ? answer.topicEn : answer.topicPt} — ${en ? "proposed" : "proposta"}: ${answer.proposed}. ${en ? answer.evidenceEn : answer.evidencePt}`,
      );
      if (!en) lines.push(`  Acesso do revisor: ${answer.reviewerAccessPt}`);
    }
    lines.push("");
  }

  lines.push(
    en ? "## Candidate descriptor topics (not official descriptors)" : "## Temas candidatos a descriptor (não são descriptors oficiais)",
    "",
    ...(en ? CONTENT_SURVEY.descriptorCandidatesEn : CONTENT_SURVEY.descriptorCandidatesPt).map(
      (item) => `- ${item}`,
    ),
    "",
    en ? "## Candidate mature-content description" : "## Descrição candidata de conteúdo maduro",
    "",
    en ? CONTENT_SURVEY.matureDescriptorEn : CONTENT_SURVEY.matureDescriptorPt,
    "",
    en ? "## Submission gate" : "## Gate de submissão",
    "",
    ...CONTENT_SURVEY.submitGate.map((item) => `- [ ] ${item}`),
    "",
    en ? "## Official sources to recheck in the portal" : "## Fontes oficiais para reconferir no portal",
    "",
    ...CONTENT_SURVEY.sources.map((item) => `- ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  CONTENT_SURVEY,
  allContentSurveyText,
  renderContentSurvey,
  validateContentSurvey,
};
