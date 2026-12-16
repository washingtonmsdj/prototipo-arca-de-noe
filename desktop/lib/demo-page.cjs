"use strict";

// Página da demo + preparo do Steam Next Fest (rodada 27, frente 7).
//
// Material preparado, NÃO publicável ainda: a demo continua bloqueada
// pelo corte jogável na cena, pelo app/depot no portal, pela URL real
// da página principal e pela prova da build Windows lançada pela Steam
// (ver demo-readiness.cjs). Nenhuma data, edição do festival, preço,
// App ID ou URL é prometida/inventada aqui.
//
// Os limites abaixo derivam de DEMO_LIMITS (edition.cjs): se o corte
// mudar, esta página precisa mudar junto — o teste trava a coerência.

const { DEMO_LIMITS } = require("./edition.cjs");

const DEMO_PAGE = {
  status: "preparada-nao-publicar",
  publishable: false,
  datePromise: false,
  // Animais atuais temporários (decisão do dono): mídia da demo com
  // animal prova cena/legibilidade, nunca arte final da modelagem atual.
  animalsTemporary: true,
  finalArtClaimAllowed: false,
  limits: { ...DEMO_LIMITS },
  pt: {
    name: "Arca de Noé — Demo",
    shortDescription:
      "Experimente o começo da obra: explore o canteiro, a rampa, a porta lateral e o pavimento inferior, erga a primeira etapa e receba uma amostra dos animais. Não inclui os pavimentos superiores nem o ano dentro da arca.",
    about: [
      "**Uma amostra do começo da obra.** Nesta demo, você explora o canteiro e o exterior da arca nas medidas do texto — 300 × 50 × 30 côvados —, sobe pela rampa, passa pela porta lateral e conhece o pavimento inferior com seus recintos.",
      "A construção jogável fica na primeira etapa, os berços e o início do casco, e o embarque é uma amostra dos primeiros grupos. O restante da obra, os outros pavimentos e a história completa ficam para o jogo completo.",
    ],
    includes: [
      "Canteiro, exterior, rampa e porta lateral exploráveis.",
      "Pavimento inferior com recintos e uma amostra de animais.",
      "Primeira etapa da construção: berços e início do casco.",
      "Família presente, controles e configurações da demo.",
      "Um espaço de salvamento local, separado do jogo completo.",
    ],
    limits: [
      "Somente o pavimento inferior é explorável; os pavimentos intermediário e superior são do jogo completo.",
      "A obra inteira, o embarque completo dos 162 grupos e o ano dentro da arca não estão nesta demo.",
      "Sem conquistas, estatísticas ou salvamento na nuvem nesta demo.",
      "O salvamento da demo não é lido pelo jogo completo.",
    ],
    wishlistCta:
      "Se esta amostra fizer sentido para você, adicione o jogo completo à sua lista de desejos.",
    languageDisclosure:
      "O português brasileiro é o idioma principal. A localização em inglês está em andamento: menus e HUD estão parcialmente traduzidos, enquanto o códice, o diário da família e os objetivos ainda estão em português brasileiro.",
    privacy:
      "Sem conta própria, sem anúncios, sem análise de uso e sem telemetria. Nesta demo, o salvamento fica somente neste computador.",
  },
  en: {
    name: "Noah's Ark — Demo",
    shortDescription:
      "Try the beginning of the work: explore the building site, ramp, side door and lower deck, raise the first stage and receive a sample of the animals. It does not include the upper decks or the year inside the ark.",
    about: [
      "**A sample of the beginning of the work.** In this demo, you explore the building site and the exterior of the ark at the text's dimensions — 300 × 50 × 30 cubits — go up the ramp, pass through the side door and see the lower deck with its enclosures.",
      "Playable construction is limited to the first stage, the cradles and the beginning of the hull, and embarkation is a sample of the first groups. The rest of the work, the other decks and the complete story belong to the full game.",
    ],
    includes: [
      "An explorable building site, exterior, ramp and side door.",
      "The lower deck with enclosures and a sample of animals.",
      "The first construction stage: cradles and the beginning of the hull.",
      "The family present, plus the demo's controls and settings.",
      "One local save slot, kept separate from the full game.",
    ],
    limits: [
      "Only the lower deck is explorable; the middle and upper decks belong to the full game.",
      "The complete work, the full embarkation of all 162 groups and the year inside the ark are not in this demo.",
      "No achievements, statistics or cloud saves in this demo.",
      "The demo save is not read by the full game.",
    ],
    wishlistCta:
      "If this sample speaks to you, add the full game to your wishlist.",
    languageDisclosure:
      "Brazilian Portuguese is the primary language. English can be selected in settings: menus, HUD, panels, objectives, the codex, the family journal and animal group names are in English; the desktop shell error screen is still in Brazilian Portuguese.",
    privacy:
      "No account of our own, no ads, no analytics and no telemetry. In this demo, your save stays only on this computer.",
  },
  nextFest: {
    status: "preparo-sem-edicao-escolhida",
    editionChosen: false,
    datePromise: false,
    // Modelo interno: só usar depois de o dono escolher e registrar a
    // edição. Os colchetes são placeholders, não anúncio.
    announcementPt:
      "[Somente após o registro confirmado] A demo de Arca de Noé participará do Steam Next Fest [edição confirmada pelo dono]. Jogue a amostra, conte o que achou e adicione o jogo completo à sua lista de desejos.",
    announcementEn:
      "[Only after confirmed registration] The Noah's Ark demo will take part in Steam Next Fest [edition confirmed by the owner]. Play the sample, tell us what you think and add the full game to your wishlist.",
    steps: [
      {
        id: "escolher-edicao",
        owner: "dono",
        gate: true,
        title:
          "Escolher a edição sabendo que a participação é única por jogo e que o lançamento só pode ocorrer depois do fim do festival",
      },
      {
        id: "pagina-publica",
        owner: "dono+equipe",
        gate: true,
        title:
          "Ter a página principal pública e revisada antes do registro, sem data ou recurso sem prova",
      },
      {
        id: "demo-jogavel",
        owner: "equipe",
        gate: true,
        title:
          "Demo pública jogável respeitando DEMO_LIMITS, testada lançada pela Steam; não gastar a edição com demo fraca",
      },
      {
        id: "registrar-app-base",
        owner: "dono",
        gate: true,
        title:
          "Registrar pelo app base, não pelo app da demo, dentro do prazo da edição escolhida",
      },
      {
        id: "revisao-demo",
        owner: "equipe",
        gate: true,
        title:
          "Enviar a demo para revisão nos prazos relativos da edição (referência atual: cerca de 5 semanas antes para press preview e 3 semanas para o festival; confirmar no portal)",
      },
      {
        id: "material-demo",
        owner: "equipe",
        gate: false,
        title:
          "Usar cápsulas, screenshots e trailer do conteúdo real da demo, indicando claramente que é demo; os animais atuais são temporários, sem anunciar a modelagem atual como arte final",
      },
      {
        id: "operacao-festival",
        owner: "dono+equipe",
        gate: false,
        title:
          "Demo no ar antes do início, suporte de plantão, triagem diária do feedback e registro de wishlists/downloads",
      },
      {
        id: "pos-festival",
        owner: "dono+equipe",
        gate: false,
        title:
          "Decidir manter ou aposentar a demo depois do festival e registrar o que muda antes da candidata final",
      },
    ],
  },
  publishGate: [
    "corte de conteúdo jogável na cena respeitando DEMO_LIMITS",
    "app e depot da demo criados no Steamworks e ligados à página principal",
    "CTA de wishlist apontando para a URL real da página principal",
    "build Windows da demo testada lançada pela Steam",
    "screenshots e trailer capturados do conteúdo real da demo, com os animais atuais temporários sem anúncio da modelagem atual como arte final",
    "requisitos de sistema publicados somente após o gate da rodada 26",
  ],
};

function pageText(page) {
  return [
    page.name,
    page.shortDescription,
    ...page.about,
    ...page.includes,
    ...page.limits,
    page.wishlistCta,
    page.languageDisclosure,
    page.privacy,
  ].join("\n");
}

function allDemoPageText() {
  return [
    pageText(DEMO_PAGE.pt),
    pageText(DEMO_PAGE.en),
    DEMO_PAGE.nextFest.announcementPt,
    DEMO_PAGE.nextFest.announcementEn,
    ...DEMO_PAGE.nextFest.steps.map((step) => step.title),
    ...DEMO_PAGE.publishGate,
  ].join("\n");
}

function validateDemoPage(page = DEMO_PAGE) {
  const problems = [];

  if (page.publishable !== false) problems.push("demo não pode nascer publicável");
  if (page.datePromise !== false) problems.push("página da demo não promete data");
  if (page.animalsTemporary !== true) problems.push("animais atuais devem seguir temporários");
  if (page.finalArtClaimAllowed !== false) problems.push("mídia da demo não pode anunciar animal temporário como arte final");
  if (!allDemoPageText().includes("animais atuais são temporários")) problems.push("material da demo sem declarar animais temporários");
  if (page.nextFest.editionChosen !== false) {
    problems.push("nenhuma edição do Next Fest foi escolhida");
  }
  if (page.nextFest.datePromise !== false) {
    problems.push("preparo do Next Fest não promete data");
  }

  for (const key of [
    "contentScope",
    "maxDeck",
    "construction",
    "embarkation",
    "floodPhase",
    "achievements",
    "stats",
    "cloudSaves",
    "saveSlots",
    "separateSaveNamespace",
    "wishlistCta",
  ]) {
    if (page.limits[key] !== DEMO_LIMITS[key]) {
      problems.push(`limite divergente de DEMO_LIMITS: ${key}`);
    }
  }

  for (const [lang, copy] of [["pt", page.pt], ["en", page.en]]) {
    if (copy.shortDescription.length > 300) {
      problems.push(
        `descrição curta ${lang} com ${copy.shortDescription.length} > 300 caracteres`,
      );
    }
  }

  const text = allDemoPageText();
  // Sem data de calendário, preço, URL ou App ID inventados. Prazos
  // relativos do festival ("5 semanas antes") são permitidos porque
  // não escolhem edição nem prometem quando ela acontece.
  if (/\b20\d\d\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/.test(text)) {
    problems.push("data de calendário no material da demo/Next Fest");
  }
  if (/(R\$|US\$|\$|€)\s?\d/.test(text)) problems.push("preço no material da demo");
  if (/https?:\/\/|www\./i.test(text)) problems.push("URL inventada no material da demo");
  if (/App ID\s*\d/i.test(text)) problems.push("App ID inventado no material da demo");

  const en = pageText(page.en);
  for (const [re, why] of [
    [/\bunclean\b/i, "not clean, nunca unclean"],
    [/\bspecies\b/i, "kind, nunca species"],
    [/\bwindow\b/i, "light opening, nunca window"],
    [/\bshipyard\b/i, "building site, nunca shipyard"],
    [/\bneighbours\b|\blabelled\b/i, "en-US: neighbors/labeled"],
  ]) {
    if (re.test(en)) problems.push(`termo proibido na EN: ${why}`);
  }
  if (/\bship\b/i.test(en)) problems.push("ship não é termo da página EN da demo");

  const requiredPt = [
    "300 × 50 × 30",
    "pavimento inferior",
    "primeira etapa",
    "162 grupos",
    "ano dentro da arca",
    "Sem conquistas",
    "salvamento na nuvem",
  ];
  for (const required of requiredPt) {
    if (!pageText(page.pt).includes(required)) {
      problems.push(`limite/conteúdo ausente na PT: ${required}`);
    }
  }
  const requiredEn = [
    "300 × 50 × 30",
    "lower deck",
    "first stage",
    "162 groups",
    "year inside the ark",
    "No achievements",
    "cloud saves",
  ];
  for (const required of requiredEn) {
    if (!en.includes(required)) problems.push(`limite/conteúdo ausente na EN: ${required}`);
  }

  const stepIds = page.nextFest.steps.map((step) => step.id);
  for (const required of [
    "escolher-edicao",
    "pagina-publica",
    "demo-jogavel",
    "registrar-app-base",
    "revisao-demo",
    "operacao-festival",
  ]) {
    if (!stepIds.includes(required)) problems.push(`passo do Next Fest ausente: ${required}`);
  }

  return problems;
}

function renderDemoPage(lang = "pt") {
  const en = lang === "en";
  const copy = en ? DEMO_PAGE.en : DEMO_PAGE.pt;
  const lines = [
    en
      ? "DEMO PAGE PREPARED — do not publish yet; no date is promised."
      : "PÁGINA DA DEMO PREPARADA — ainda não publicar; nenhuma data é prometida.",
    "",
    `# ${copy.name}`,
    "",
    copy.shortDescription,
    "",
    ...copy.about.flatMap((paragraph) => [paragraph, ""]),
    en ? "## In this demo" : "## Nesta demo",
    "",
    ...copy.includes.map((item) => `- ${item}`),
    "",
    en ? "## Demo limits" : "## Limites da demo",
    "",
    ...copy.limits.map((item) => `- ${item}`),
    "",
    copy.wishlistCta,
    "",
    copy.languageDisclosure,
    "",
    copy.privacy,
    "",
    en ? "## Publish gate" : "## Gate de publicação",
    "",
    ...DEMO_PAGE.publishGate.map((item) => `- [ ] ${item}`),
  ];
  return lines.join("\n") + "\n";
}

function renderNextFestPlan(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "STEAM NEXT FEST PREPARATION — no edition chosen and no date promised."
      : "PREPARO DO STEAM NEXT FEST — nenhuma edição escolhida e nenhuma data prometida.",
    "",
    en ? DEMO_PAGE.nextFest.announcementEn : DEMO_PAGE.nextFest.announcementPt,
    "",
    en ? "## Checklist" : "## Checklist",
    "",
    ...DEMO_PAGE.nextFest.steps.map(
      (step) => `- [ ] (${step.owner}${step.gate ? ", GATE" : ""}) ${step.title}`,
    ),
  ];
  return lines.join("\n") + "\n";
}

module.exports = {
  DEMO_PAGE,
  allDemoPageText,
  pageText,
  renderDemoPage,
  renderNextFestPlan,
  validateDemoPage,
};
