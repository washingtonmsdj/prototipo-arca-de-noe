"use strict";

// Plano de press e criadores sem prometer chave/data (rodada 33,
// frente 7).
//
// Hoje não há página no ar, App ID, demo publicável nem build de
// imprensa: não existe chave para prometer nem data para embargar.
// Este plano é preparo interno — press kit com estado real, modelos
// de contato que não prometem chave, data, embargo nem cobertura, e
// gates para quando página/demo/build existirem. Cobertura paga, se
// um dia houver, é decisão do dono e sempre declarada como paga;
// cópia de avaliação, se um dia for enviada, vai com pedido de
// declaração de recebimento e sem pedir nota, review positivo ou
// wishlist em troca.

const PRESS_CREATORS_PLAN = {
  status: "plano-preparado-sem-pagina-sem-chave",
  pageLive: false,
  keyPromise: false,
  datePromise: false,
  embargoPromise: false,
  reviewCopyAvailable: false,
  paidCoverageAssumed: false,
  principles: [
    "Nenhum contato promete chave, cópia de avaliação, data de lançamento, embargo ou acesso antecipado: hoje não há página, App ID nem build de imprensa para sustentar a promessa.",
    "Press kit só afirma o que a build prova e declara o que falta: blocagem não é modelo final, cápsula de conceito não é arte final, captura antiga não prova a build atual.",
    "Nunca pedir nota, review positivo, wishlist ou cobertura em troca de chave/acesso; se um dia houver cópia de avaliação, pedir só a declaração de recebimento conforme as regras da plataforma.",
    "Cobertura paga não é assumida neste plano; se o dono um dia contratar, é sempre declarada como paga no conteúdo, sem roteiro que esconda a relação.",
    "Contato com imprensa/criador só por canal real e responsável real: nenhum e-mail, perfil ou lista inventada, nenhum envio em massa sem curadoria do dono.",
    "Embargo só existe se for combinado por escrito com data real decidida pelo dono; sem data decidida, não se fala em embargo.",
  ],
  phases: [
    {
      id: "pre-pagina",
      titlePt: "Antes da página (hoje) — só preparo",
      items: [
        {
          id: "press-kit-estado-real",
          owner: "equipe",
          gate: true,
          textPt: "Manter o press kit com o estado real da build (fact sheet PT/EN, inventário de assets com ressalvas) sem publicar nem enviar a ninguém.",
          evidencePt: "inventário deste plano conferido contra desktop/press-kit/; nenhum contato feito nesta fase.",
        },
        {
          id: "lista-curadoria-dono",
          owner: "dono",
          gate: false,
          textPt: "Montar, se quiser, uma lista curta e curada de veículos/criadores do nicho (construção, simulação, história/bíblia) com canal público de contato — sem comprar lista nem raspar e-mail.",
          evidencePt: "lista do dono com fonte pública de cada contato; nenhum envio antes da página existir.",
        },
        {
          id: "resposta-sem-chave",
          owner: "equipe",
          gate: false,
          textPt: "Se alguém pedir chave/cópia hoje, responder com o modelo sem promessa deste plano: agradecer, declarar que ainda não há página nem cópia de avaliação e não prometer envio futuro.",
          evidencePt: "resposta conferida contra o modelo; nenhuma promessa de chave/data registrada.",
        },
      ],
    },
    {
      id: "pagina-no-ar",
      titlePt: "Página \"Em breve\" no ar — apresentação sem chave",
      items: [
        {
          id: "apresentacao-pagina",
          owner: "dono",
          gate: true,
          textPt: "Apresentar o jogo à imprensa/criadores só com a página aprovada e publicada, usando o modelo de apresentação e a URL real, sem prometer chave nem data.",
          evidencePt: "página pública abrindo; texto enviado conferido contra o modelo e o glossário.",
        },
        {
          id: "press-kit-publicavel",
          owner: "equipe",
          gate: true,
          textPt: "Só compartilhar press kit com screenshots de GPU real da build vigente, cápsulas finais e contatos reais preenchidos pelo dono; rascunho de conceito nunca vai como arte final.",
          evidencePt: "manifesto de capturas da build vigente e checklist do press kit fechado antes do envio.",
        },
        {
          id: "curadores-ferramenta-steam",
          owner: "dono",
          gate: false,
          textPt: "Usar as ferramentas de curadores/criadores do Steamworks somente quando conta, app e página existirem, seguindo as regras vigentes no portal na época.",
          evidencePt: "regras reconfirmadas no portal antes de qualquer envio pela ferramenta.",
        },
      ],
    },
    {
      id: "demo-festival",
      titlePt: "Demo e Next Fest — convite só com fato confirmado",
      items: [
        {
          id: "convite-demo-real",
          owner: "equipe",
          gate: true,
          textPt: "Convidar para jogar a demo só quando ela estiver publicável e no ar, declarando os limites da amostra (rodada 27) e sem prometer o jogo completo.",
          evidencePt: "demo pública abrindo e convite conferido contra os limites declarados na oferta.",
        },
        {
          id: "festival-sem-antecipar",
          owner: "dono",
          gate: true,
          textPt: "Next Fest só entra em contato de imprensa após registro confirmado na edição escolhida; nenhuma edição, data de festival ou press preview é prometida antes.",
          evidencePt: "registro confirmado no portal; prazos relativos reconfirmados na edição real.",
        },
      ],
    },
    {
      id: "pre-lancamento",
      titlePt: "Pré-lançamento — cópia de avaliação só com build e decisão",
      items: [
        {
          id: "chave-so-com-build",
          owner: "dono",
          gate: true,
          textPt: "Chave/cópia de avaliação só existe com App ID real, build candidata provada na beta e decisão do dono de quantas enviar e para quem; até lá, nenhuma promessa a ninguém.",
          evidencePt: "build candidata identificada e lista de destinatários aprovada pelo dono antes de gerar chave.",
        },
        {
          id: "sem-contrapartida",
          owner: "equipe",
          gate: true,
          textPt: "Enviar cópia sem contrapartida: nada de pedir nota, review, wishlist, vídeo ou post em troca; pedir apenas a declaração de recebimento da cópia.",
          evidencePt: "texto de envio conferido; nenhuma condição de cobertura registrada.",
        },
        {
          id: "embargo-so-combinado",
          owner: "dono",
          gate: false,
          textPt: "Embargo só se o dono decidir data real e combinar por escrito com cada destinatário; sem isso, quem recebe publica quando quiser.",
          evidencePt: "acordo escrito por destinatário ou ausência declarada de embargo no envio.",
        },
        {
          id: "suporte-imprensa",
          owner: "equipe",
          gate: false,
          textPt: "Responder dúvidas de imprensa com fato provado da build enviada (estado, limites, idiomas, Deck) sem inventar recurso, data ou preço.",
          evidencePt: "respostas conferidas contra fact sheet e checklist vigentes da build.",
        },
      ],
    },
    {
      id: "lancamento-pos",
      titlePt: "Lançamento e depois",
      items: [
        {
          id: "kit-build-vendida",
          owner: "equipe",
          gate: true,
          textPt: "Atualizar press kit e fact sheet para a build vendida antes de qualquer envio de lançamento: screenshot, idioma, requisito e recurso só os da build no ar.",
          evidencePt: "kit reconferido contra a build promovida e a página publicada.",
        },
        {
          id: "cobertura-sem-pressao",
          owner: "equipe",
          gate: false,
          textPt: "Agradecer cobertura sem pressionar por atualização de nota/texto; correção factual, se houver, é pedida com prova e sem ameaça de retirar acesso.",
          evidencePt: "registro de contatos pós-lançamento sem pedido de nota/review.",
        },
      ],
    },
  ],
  // Modelos candidatos PT/EN para o dono adaptar só quando o fato
  // correspondente existir. Placeholders entre colchetes; nenhuma
  // chave, data ou embargo prometido. Glossário: ark, nunca ship.
  outreachTemplates: [
    {
      id: "apresentacao-pagina",
      whenPt: "somente após a página \"Em breve\" aprovada e publicada",
      pt: "Olá, [nome]. Sou [nome/responsável] e estou apresentando Arca de Noé, jogo de construção e cuidado em que você ergue a arca de madeira de gofer com a família de Noé, reúne alimento e recebe os animais que vêm. A página está no ar na Steam, ainda sem data de lançamento anunciada: [URL real da página]. O press kit com fact sheet e imagens da build atual está em [link real do press kit]. Não tenho cópia de avaliação para prometer neste momento; se fizer sentido para a sua cobertura, fico à disposição para responder perguntas sobre o estado real do jogo.",
      en: "Hello [name]. I'm [name/contact] introducing Noah's Ark, a building and caretaking game where you raise the ark of gopher wood with Noah's family, gather food, and receive the animals as they come. The Steam page is live, with no release date announced yet: [real store page URL]. The press kit with fact sheet and images from the current build is at [real press kit link]. I don't have a review copy to promise at this time; if it fits your coverage, I'm happy to answer questions about the game's real state.",
    },
    {
      id: "resposta-pedido-chave",
      whenPt: "quando alguém pedir chave/cópia antes de existir build de imprensa",
      pt: "Obrigado pelo interesse em Arca de Noé. Ainda não temos página publicada nem cópia de avaliação para enviar, e prefiro não prometer chave ou data que não posso garantir. Quando houver página e uma build pronta para imprensa, anuncio pelos canais oficiais [canais reais, se existirem]. Se quiser, acompanhe por lá — e obrigado de novo por pensar no jogo.",
      en: "Thank you for your interest in Noah's Ark. We don't have a published page or a review copy to send yet, and I'd rather not promise a key or a date I can't guarantee. When there is a page and a build ready for press, I'll announce it through the official channels [real channels, if any]. Feel free to follow along there — and thanks again for thinking of the game.",
    },
    {
      id: "convite-demo",
      whenPt: "somente com a demo publicável e no ar",
      pt: "Olá, [nome]. A demo de Arca de Noé está no ar na Steam: [URL real da demo]. É uma amostra com limites declarados na página da demo — [limites reais da amostra] — e o jogo completo segue sem data anunciada. Se jogar e quiser comentar, ótimo; não há nenhuma contrapartida pedida. O press kit atualizado está em [link real do press kit].",
      en: "Hello [name]. The Noah's Ark demo is live on Steam: [real demo URL]. It's a sample with its limits stated on the demo page — [real sample limits] — and the full game still has no announced release date. If you play it and feel like covering it, great; nothing is asked in return. The updated press kit is at [real press kit link].",
    },
  ],
  // Inventário do press kit com estado real nesta rodada. Cada item
  // declara o que existe, a ressalva e o que falta para enviar.
  pressKitInventory: [
    {
      id: "fact-sheet",
      labelPt: "Fact sheet PT/EN (desktop/press-kit/)",
      statePt: "existe, atualizado com estado real; título, desenvolvedor, contato, data e preço seguem TODO/a anunciar",
      sendable: false,
    },
    {
      id: "screenshots",
      labelPt: "Screenshots 1920×1080",
      statePt: "só o título de captura anterior mantida no manifesto; demais cenas sem arquivo — refazer em GPU real na build vigente",
      sendable: false,
    },
    {
      id: "capsulas-logo",
      labelPt: "Cápsulas e logo",
      statePt: "rascunhos gerados da arte de conceito, etiquetados não-publicar; arte final pendente",
      sendable: false,
    },
    {
      id: "trailer-gifs",
      labelPt: "Trailer e GIFs",
      statePt: "roteiro pronto, nenhum vídeo gravado; só gameplay real em GPU quando houver captura",
      sendable: false,
    },
    {
      id: "contatos",
      labelPt: "Contatos de imprensa/suporte e URLs",
      statePt: "placeholders TODO; nenhum contato real definido pelo dono",
      sendable: false,
    },
    {
      id: "estado-build",
      labelPt: "Estado da build declarado no kit",
      statePt: "gate dos 19 beats fechado na cena atrás de opção dev, 0/162 grupos com modelo procedural próprio, 162 com modelagem definitiva e 0 em blocagem nas dimensões finais — animais atuais temporários por decisão do dono (2026-12-16), modelagem final melhor depois sem mudar envelope/recinto, não anunciar os atuais como arte final em imagem, trailer ou texto —, áudio procedural (essencial com legenda, ambiente contínuo, lira diegética rara e chamadas curtas sem palavras) sem trilha de fundo/dublagem e sem prova audível em hardware, EN na build sem listar na interface até QA/shell, Deck sem bloqueador de código e sem prova em hardware, demo não publicável e página fora do ar",
      sendable: false,
    },
  ],
  knownBlockersPt: [
    "sem página publicada, App ID ou conta de loja definida, não há chave, ferramenta de curador nem URL para enviar",
    "screenshots finais dependem de captura em GPU real na build vigente; a única captura mantida é anterior e não prova a build atual",
    "cápsulas/logo finais e trailer dependem de arte/captura real; conceito não vai como final",
    "contato de imprensa, nome final/marca e responsável por responder ainda não definidos pelo dono",
    "demo ainda não publicável e nenhuma edição de Next Fest escolhida/confirmada",
    "build de imprensa/candidata ainda não existe: modo construção segue atrás de opção dev até prova visual/FPS em hardware",
  ],
  ownerDecisions: [
    "contato de imprensa real e quem responde imprensa/criadores",
    "lista curada de veículos/criadores e canais oficiais de anúncio",
    "se haverá cópias de avaliação, quantas e para quem — só com build candidata provada",
    "se haverá embargo, apenas com data real decidida e acordo escrito",
    "se haverá cobertura paga um dia — padrão deste plano é não assumir e, se houver, declarar como paga",
    "nome final/marca e arte final antes de qualquer envio público do kit",
  ],
};

function allPressCreatorsText(plan = PRESS_CREATORS_PLAN) {
  return [
    plan.status,
    ...plan.principles,
    ...plan.phases.flatMap((p) => [
      p.id,
      p.titlePt,
      ...p.items.flatMap((i) => [i.id, i.owner, i.textPt, i.evidencePt]),
    ]),
    ...plan.outreachTemplates.flatMap((t) => [t.id, t.whenPt, t.pt, t.en]),
    ...plan.pressKitInventory.flatMap((i) => [i.id, i.labelPt, i.statePt]),
    ...plan.knownBlockersPt,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validatePressCreatorsPlan(plan = PRESS_CREATORS_PLAN) {
  const problems = [];
  for (const flag of [
    "pageLive",
    "keyPromise",
    "datePromise",
    "embargoPromise",
    "reviewCopyAvailable",
    "paidCoverageAssumed",
  ]) {
    if (plan[flag] !== false) problems.push(`estado indevido: ${flag}`);
  }
  const phaseIds = plan.phases.map((p) => p.id);
  for (const required of [
    "pre-pagina",
    "pagina-no-ar",
    "demo-festival",
    "pre-lancamento",
    "lancamento-pos",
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
  for (const asset of plan.pressKitInventory) {
    if (asset.sendable !== false) {
      problems.push(`asset marcado enviável sem prova: ${asset.id}`);
    }
    if (!asset.statePt) problems.push(`asset sem estado real: ${asset.id}`);
  }
  const text = allPressCreatorsText(plan);
  for (const required of [
    "Nenhum contato promete chave",
    "Nunca pedir nota, review positivo, wishlist ou cobertura em troca",
    "Cobertura paga não é assumida neste plano",
    "sem data de lançamento anunciada",
    "no release date announced yet",
    "não prometer chave ou data",
    "0/162 grupos com modelo procedural próprio, 162 com modelagem definitiva e 0 em blocagem",
    "animais atuais temporários por decisão do dono",
    "não anunciar os atuais como arte final",
  ]) {
    if (!text.includes(required)) problems.push(`plano incompleto: ${required}`);
  }
  // Glossário e honestidade: ark nunca ship; nenhuma data, preço,
  // URL real, App ID ou contato pode nascer deste plano.
  if (/\bship\b/i.test(text)) problems.push("glossário violado: ship");
  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) {
    problems.push("data, preço, URL, App ID ou contato inventado no plano");
  }
  return problems;
}

function renderPressCreatorsPlan(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "PRESS AND CREATORS PLAN — preparation only, no page live, no key or release date promised, press kit not sendable yet."
      : "PLANO DE PRESS E CRIADORES — só preparo, página fora do ar, nenhuma chave ou data prometida, press kit ainda não enviável.",
    "",
    en
      ? "There is no page, App ID, publishable demo or press build today, so there is no key to promise and no date to embargo. Contact only happens with a real fact live, a real channel and the real state of the build."
      : "Hoje não há página, App ID, demo publicável nem build de imprensa, então não há chave para prometer nem data para embargar. Contato só com fato real no ar, canal real e estado real da build.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...PRESS_CREATORS_PLAN.principles.map((item) => `- ${item}`),
  ];
  for (const phase of PRESS_CREATORS_PLAN.phases) {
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
    en ? "## Outreach templates (owner adapts, only when the fact is live)" : "## Modelos de contato (dono adapta, só com o fato no ar)",
    "",
  );
  for (const template of PRESS_CREATORS_PLAN.outreachTemplates) {
    lines.push(
      `- ${template.id} (${template.whenPt})`,
      `  PT: ${template.pt}`,
      `  EN: ${template.en}`,
    );
  }
  lines.push(
    "",
    en ? "## Press kit inventory — real state (nothing sendable yet)" : "## Inventário do press kit — estado real (nada enviável ainda)",
    "",
  );
  for (const asset of PRESS_CREATORS_PLAN.pressKitInventory) {
    lines.push(`- ${asset.labelPt}: ${asset.statePt}`);
  }
  lines.push(
    "",
    en ? "## Known blockers today (reconfirm before any outreach)" : "## Bloqueios conhecidos hoje (reconfirmar antes de qualquer contato)",
    "",
    ...PRESS_CREATORS_PLAN.knownBlockersPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...PRESS_CREATORS_PLAN.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  PRESS_CREATORS_PLAN,
  allPressCreatorsText,
  renderPressCreatorsPlan,
  validatePressCreatorsPlan,
};
