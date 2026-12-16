"use strict";

// Plano de wishlist e anúncio sem prometer data (rodada 32, frente 7).
//
// Wishlist só existe com a página "Em breve" aprovada e no ar
// (rodada 31): antes disso não há o que anunciar nem métrica para
// acompanhar. Nenhum anúncio promete data de lançamento, preço ou
// conteúdo; nenhum número de wishlist é meta pública nem promessa —
// métrica aqui é instrumento interno de decisão, lido dos relatórios
// agregados da própria Steam, sem telemetria própria (privacidade,
// rodada 16) e sem comprar, incentivar ou simular interesse.

const WISHLIST_PLAN = {
  status: "plano-preparado-pagina-fora-do-ar",
  pageLive: false,
  datePromise: false,
  pricePromise: false,
  wishlistTargetPromise: false,
  paidCampaignAssumed: false,
  // Animais atuais temporários (dono, 2026-12-16): anúncio com animal
  // prova cena/legibilidade, nunca arte final da modelagem atual.
  animalsTemporary: true,
  finalArtClaimAllowed: false,
  principles: [
    "Wishlist só começa com a página \"Em breve\" aprovada e publicada; antes disso, preparo interno sem anúncio público.",
    "Nenhum anúncio promete data de lançamento, preço, desconto ou conteúdo futuro: o pedido é só \"adicione à lista de desejos\".",
    "Nunca comprar wishlist, oferecer recompensa/sorteio por wishlist, simular engajamento ou pedir review: interesse tem que ser real e a regra da loja proíbe incentivo.",
    "Cada anúncio mostra só o que a build/página já prova: conceito não é screenshot, blocagem não é modelo final, os animais atuais são temporários sem anunciar a modelagem atual como arte final, EN parcial não é inglês completo.",
    "Métrica é leitura interna para decidir o próximo passo, nunca meta pública, promessa de vendas ou número divulgado como prova de sucesso.",
    "Sem telemetria própria: acompanham-se só os relatórios agregados da Steam (wishlist, visitas, UTM, demo), coerente com a política de privacidade.",
  ],
  phases: [
    {
      id: "pre-pagina",
      titlePt: "Antes da página (hoje)",
      items: [
        {
          id: "preparar-sem-anunciar",
          owner: "equipe",
          gate: true,
          textPt: "Preparar textos de anúncio, press kit e lista de canais sem publicar nada: sem página no ar, CTA de wishlist não tem para onde apontar.",
          evidencePt: "modelos deste plano e press kit conferidos; nenhum canal anunciado antes de existir.",
        },
        {
          id: "nome-antes-wishlist",
          owner: "dono",
          gate: true,
          textPt: "Nome final conferido antes de acumular wishlist: trocar nome/página depois custa a lista acumulada.",
          evidencePt: "conferência de colisão/marca da rodada 31 registrada antes de publicar o \"Em breve\".",
        },
      ],
    },
    {
      id: "em-breve-no-ar",
      titlePt: "\"Em breve\" no ar — anúncio da página",
      items: [
        {
          id: "anuncio-pagina",
          owner: "dono",
          gate: true,
          textPt: "Anunciar a página só depois de aprovada e publicada, com o modelo sem data deste plano e a URL real da loja.",
          evidencePt: "página pública abrindo e anúncio conferido contra o modelo; nenhuma data/preço no texto.",
        },
        {
          id: "cta-unico",
          owner: "equipe",
          gate: false,
          textPt: "Um CTA por anúncio: adicionar à lista de desejos. Sem pedir compra, review, follow em troca de algo ou cadastro fora da Steam.",
          evidencePt: "texto do anúncio revisado; nenhum incentivo por wishlist em canal nenhum.",
        },
        {
          id: "links-utm",
          owner: "equipe",
          gate: false,
          textPt: "Links de cada canal com UTM própria (fonte/meio/campanha) para saber de onde veio o interesse, sem encurtador que esconda o destino.",
          evidencePt: "UTMs registradas no plano de métricas e conferidas no relatório da Steam após o anúncio.",
        },
        {
          id: "ritmo-sem-spam",
          owner: "equipe",
          gate: false,
          textPt: "Anunciar quando houver fato novo provado (página, demo, festival, build), não por calendário vazio: sem spam e sem contagem regressiva para data que não existe.",
          evidencePt: "registro de cada anúncio com o fato que o motivou e o link usado.",
        },
      ],
    },
    {
      id: "demo-festival",
      titlePt: "Demo e Steam Next Fest",
      items: [
        {
          id: "demo-cta-wishlist",
          owner: "equipe",
          gate: true,
          textPt: "Demo com CTA de wishlist apontando para a página principal real, limites da amostra declarados na oferta (rodada 27).",
          evidencePt: "CTA conferido na demo publicável; demo fora do ar ou sem CTA real não é anunciada.",
        },
        {
          id: "festival-so-confirmado",
          owner: "dono",
          gate: true,
          textPt: "Next Fest só anunciado após registro confirmado na edição escolhida pelo dono, com o modelo da rodada 27; nenhuma edição é prometida antes.",
          evidencePt: "registro confirmado no portal e anúncio com a edição real, sem data de lançamento do jogo completo.",
        },
        {
          id: "feedback-sem-promessa",
          owner: "equipe",
          gate: false,
          textPt: "Pedir feedback da demo sem prometer que sugestão vira recurso, data ou conteúdo: agradecer, registrar e decidir depois.",
          evidencePt: "texto do pedido revisado; triagem registrada sem compromisso público assumido.",
        },
      ],
    },
    {
      id: "janela-lancamento",
      titlePt: "Janela de lançamento (só com decisão do dono)",
      items: [
        {
          id: "data-so-decidida",
          owner: "dono",
          gate: true,
          textPt: "Data de lançamento só anunciada quando preço regional, desconto e build estiverem decididos e a página puder sustentar a afirmação; até lá, \"Em breve\" sem data.",
          evidencePt: "decisão registrada do dono; anúncio de data é ato separado deste plano.",
        },
        {
          id: "aviso-wishlist-steam",
          owner: "equipe",
          gate: false,
          textPt: "Contar com o aviso automático da Steam a quem tem o jogo na lista de desejos, sem prometer e-mail, desconto ou bônus por wishlist.",
          evidencePt: "nenhum benefício por wishlist anunciado; desconto, se houver, é decisão de preço do dono.",
        },
      ],
    },
    {
      id: "pos-lancamento",
      titlePt: "Depois do lançamento",
      items: [
        {
          id: "conversao-leitura",
          owner: "equipe",
          gate: false,
          textPt: "Ler conversão de wishlist em compra como diagnóstico interno (página, preço, demo), sem divulgar número como troféu nem culpar o jogador.",
          evidencePt: "leitura registrada junto ao plano pós-lançamento da rodada 30, sem promessa de conteúdo.",
        },
        {
          id: "pagina-honesta-continua",
          owner: "equipe",
          gate: false,
          textPt: "Manter página e anúncios fiéis à build vendida: afirmação que deixou de ser verdade sai, mesmo que converta menos.",
          evidencePt: "revisão da página a cada build promovida, como na rodada 31.",
        },
      ],
    },
  ],
  // Modelos candidatos PT/EN para o dono adaptar só com página real
  // no ar. Placeholders entre colchetes; nenhuma data, preço ou
  // promessa de conteúdo. Glossário: ark, nunca ship.
  announcementTemplates: [
    {
      id: "pagina-no-ar",
      whenPt: "somente após a página \"Em breve\" aprovada e publicada",
      pt: "A página de Arca de Noé está no ar na Steam. É um jogo de construção e cuidado: erguer a arca de madeira de gofer, reunir alimento e receber os animais que vêm. Sem data anunciada por enquanto — adicione à sua lista de desejos para ser avisado pela Steam: [URL real da página]",
      en: "The Noah's Ark store page is live on Steam. A building and caretaking game: raise the ark of gopher wood, gather food, and receive the animals as they come. No release date announced yet — add it to your wishlist so Steam can notify you: [real store page URL]",
    },
    {
      id: "fato-novo",
      whenPt: "quando houver fato novo provado (demo, festival confirmado, build)",
      pt: "[fato novo, só o que já está no ar]. Arca de Noé segue sem data anunciada; se quiser acompanhar, adicione à sua lista de desejos: [URL real da página]",
      en: "[new fact, only what is already live]. Noah's Ark still has no announced release date; to follow along, add it to your wishlist: [real store page URL]",
    },
  ],
  // Métricas declaradas: o que acompanhar, de onde sai e para que
  // serve. Todas dependem da página no ar; nenhuma é meta pública
  // nem promessa, e nenhuma exige telemetria própria.
  metrics: [
    {
      id: "wishlist-liquida",
      labelPt: "Wishlist líquida (adições menos remoções)",
      sourcePt: "relatório de wishlist do Steamworks",
      purposePt: "sinal principal de demanda antes do lançamento; ler tendência e efeito de cada anúncio, não perseguir número redondo.",
      cadencePt: "leitura semanal interna após a página no ar; diária só em demo/festival/lançamento.",
      publicPromise: false,
    },
    {
      id: "visitas-pagina",
      labelPt: "Visitas à página e conversão visita → wishlist",
      sourcePt: "relatório de tráfego da página no Steamworks",
      purposePt: "separar problema de alcance (pouca visita) de problema de página (visita sem wishlist: cápsula, screenshots, texto).",
      cadencePt: "leitura junto à wishlist, no mesmo ritmo.",
      publicPromise: false,
    },
    {
      id: "origem-utm",
      labelPt: "Origem do tráfego e das wishlists por UTM",
      sourcePt: "UTM analytics do Steamworks, com UTM própria por canal/anúncio",
      purposePt: "saber qual canal/fato trouxe interesse real para repetir o que funciona e parar o que só faz ruído.",
      cadencePt: "conferir após cada anúncio e no fechamento semanal.",
      publicPromise: false,
    },
    {
      id: "seguidores-hub",
      labelPt: "Seguidores da página/hub da comunidade",
      sourcePt: "relatórios da página e do hub no Steamworks",
      purposePt: "público que quer notícia sem necessariamente wishlist; dimensionar anúncio no hub sem prometer cadência.",
      cadencePt: "leitura mensal interna.",
      publicPromise: false,
    },
    {
      id: "demo-downloads",
      labelPt: "Downloads e jogadores da demo (quando existir)",
      sourcePt: "relatórios do app da demo no Steamworks",
      purposePt: "medir se a amostra convence: download sem wishlist depois aponta limite, CTA ou página, não falta de anúncio.",
      cadencePt: "diária durante demo/Next Fest; semanal fora dele.",
      publicPromise: false,
    },
    {
      id: "conversao-lancamento",
      labelPt: "Conversão de wishlist em compra e remoções pós-lançamento",
      sourcePt: "relatórios de vendas/wishlist do Steamworks após lançar",
      purposePt: "diagnóstico interno de página/preço/demo para correções e decisões futuras, sem divulgar como troféu.",
      cadencePt: "leitura nas primeiras semanas e depois mensal.",
      publicPromise: false,
    },
  ],
  knownBlockersPt: [
    "página \"Em breve\" ainda não existe: sem conta/app reais nem submissão aprovada, não há wishlist para acumular",
    "nome final e marca ainda não conferidos — acumular wishlist antes disso arrisca a lista",
    "screenshots, trailer e cápsulas finais dependem de captura/arte real; anúncio com conceito seria afirmação sem prova e mídia com os animais atuais temporários não anuncia a modelagem atual como arte final",
    "demo ainda não publicável e nenhuma edição de Next Fest escolhida/confirmada",
    "canais de anúncio e responsável por eles ainda não definidos pelo dono",
    "nenhuma métrica existe hoje: relatórios da Steam só nascem com a página no ar",
  ],
  ownerDecisions: [
    "canais onde anunciar (e quem responde neles), sem canal anunciado antes de existir",
    "se haverá orçamento de divulgação — este plano não assume campanha paga nenhuma",
    "edição de Next Fest e registro da demo, quando a demo estiver publicável",
    "data e preço do lançamento, sem os quais todo anúncio segue sem data",
    "se algum número de wishlist será divulgado publicamente — padrão deste plano é não divulgar",
  ],
};

function allWishlistText(plan = WISHLIST_PLAN) {
  return [
    plan.status,
    ...plan.principles,
    ...plan.phases.flatMap((p) => [
      p.id,
      p.titlePt,
      ...p.items.flatMap((i) => [i.id, i.owner, i.textPt, i.evidencePt]),
    ]),
    ...plan.announcementTemplates.flatMap((t) => [t.id, t.whenPt, t.pt, t.en]),
    ...plan.metrics.flatMap((m) => [
      m.id,
      m.labelPt,
      m.sourcePt,
      m.purposePt,
      m.cadencePt,
    ]),
    ...plan.knownBlockersPt,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validateWishlistPlan(plan = WISHLIST_PLAN) {
  const problems = [];
  if (plan.animalsTemporary !== true) problems.push("animais atuais devem seguir temporários");
  if (plan.finalArtClaimAllowed !== false) problems.push("anúncio não pode anunciar animal temporário como arte final");
  for (const flag of [
    "pageLive",
    "datePromise",
    "pricePromise",
    "wishlistTargetPromise",
    "paidCampaignAssumed",
  ]) {
    if (plan[flag] !== false) problems.push(`estado indevido: ${flag}`);
  }
  const phaseIds = plan.phases.map((p) => p.id);
  for (const required of [
    "pre-pagina",
    "em-breve-no-ar",
    "demo-festival",
    "janela-lancamento",
    "pos-lancamento",
  ]) {
    if (!phaseIds.includes(required)) problems.push(`fase ausente: ${required}`);
  }
  const itemIds = plan.phases.flatMap((p) => p.items.map((i) => i.id));
  if (new Set(itemIds).size !== itemIds.length) problems.push("ids de item duplicados");
  for (const phase of plan.phases) {
    if (phase.items.length === 0) problems.push(`fase vazia: ${phase.id}`);
    for (const item of phase.items) {
      if (!["dono", "equipe", "valve"].includes(item.owner)) {
        problems.push(`dono inválido em ${item.id}: ${item.owner}`);
      }
      if (!item.evidencePt) problems.push(`item sem evidência: ${item.id}`);
    }
  }
  const metricIds = plan.metrics.map((m) => m.id);
  for (const required of [
    "wishlist-liquida",
    "visitas-pagina",
    "origem-utm",
    "demo-downloads",
    "conversao-lancamento",
  ]) {
    if (!metricIds.includes(required)) problems.push(`métrica ausente: ${required}`);
  }
  for (const metric of plan.metrics) {
    if (metric.publicPromise !== false) {
      problems.push(`métrica tratada como promessa pública: ${metric.id}`);
    }
    if (!metric.sourcePt || !metric.purposePt || !metric.cadencePt) {
      problems.push(`métrica incompleta: ${metric.id}`);
    }
  }
  const text = allWishlistText(plan);
  for (const required of [
    "só começa com a página \"Em breve\" aprovada e publicada",
    "Nunca comprar wishlist",
    "Sem telemetria própria",
    "sem data anunciada",
    "No release date announced yet",
    "add it to your wishlist",
    "animais atuais são temporários",
    "sem anunciar a modelagem atual como arte final",
  ]) {
    if (!text.includes(required)) problems.push(`plano incompleto: ${required}`);
  }
  // Glossário e honestidade: ark nunca ship; nenhuma data, preço,
  // URL real ou App ID pode nascer deste plano.
  if (/\bship\b/i.test(text)) problems.push("glossário violado: ship");
  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d/.test(text)) {
    problems.push("data, preço, URL ou App ID inventado no plano");
  }
  return problems;
}

function renderWishlistPlan(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "WISHLIST AND ANNOUNCEMENT PLAN — preparation only, page not live, no release date promised, metrics are internal readings, never public targets."
      : "PLANO DE WISHLIST E ANÚNCIO — só preparo, página fora do ar, nenhuma data prometida, métricas são leitura interna, nunca meta pública.",
    "",
    en
      ? "Wishlists only start once the Coming Soon page is approved and published. Every announcement asks only for a wishlist add: no date, no price, no reward for wishlisting, no bought or simulated interest."
      : "Wishlist só começa com a página \"Em breve\" aprovada e publicada. Cada anúncio pede só a lista de desejos: sem data, sem preço, sem recompensa por wishlist, sem interesse comprado ou simulado.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...WISHLIST_PLAN.principles.map((item) => `- ${item}`),
  ];
  for (const phase of WISHLIST_PLAN.phases) {
    lines.push("", `## ${phase.titlePt}`, "");
    for (const item of phase.items) {
      lines.push(
        `- [ ] ${item.gate ? "GATE " : ""}[${item.owner}] ${item.textPt}`,
        `  ${en ? "Evidence" : "Evidência"}: ${item.evidencePt}`,
      );
    }
  }
  lines.push(
    "",
    en ? "## Announcement templates (owner adapts, real page only)" : "## Modelos de anúncio (dono adapta, só com página real)",
    "",
  );
  for (const template of WISHLIST_PLAN.announcementTemplates) {
    lines.push(
      `- ${template.id} (${template.whenPt})`,
      `  PT: ${template.pt}`,
      `  EN: ${template.en}`,
    );
  }
  lines.push(
    "",
    en ? "## Declared metrics (Steam aggregate reports, no own telemetry)" : "## Métricas declaradas (relatórios agregados da Steam, sem telemetria própria)",
    "",
  );
  for (const metric of WISHLIST_PLAN.metrics) {
    lines.push(
      `- ${metric.labelPt}`,
      `  ${en ? "Source" : "Fonte"}: ${metric.sourcePt}`,
      `  ${en ? "Purpose" : "Para que serve"}: ${metric.purposePt}`,
      `  ${en ? "Cadence" : "Cadência"}: ${metric.cadencePt} (${en ? "internal reading, not a public target" : "leitura interna, não meta pública"})`,
    );
  }
  lines.push(
    "",
    en ? "## Known blockers today (reconfirm when the page goes live)" : "## Bloqueios conhecidos hoje (reconfirmar quando a página entrar no ar)",
    "",
    ...WISHLIST_PLAN.knownBlockersPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...WISHLIST_PLAN.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  WISHLIST_PLAN,
  allWishlistText,
  renderWishlistPlan,
  validateWishlistPlan,
};
