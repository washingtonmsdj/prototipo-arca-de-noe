"use strict";

// Preço e desconto como decisão do dono, sem valor inventado
// (rodada 36, frente 7).
//
// Preparo interno, não publicação: a página ainda não está no ar,
// não há App ID nem pacote no portal, e nenhum preço foi decidido.
// Esta fonte prepara a decisão — fatores, moedas/regiões, métodos
// de conversão, regras de desconto e folha em branco p/ o dono
// preencher no portal — sem afirmar valor, faixa, percentual de
// desconto nosso, data ou modelo comercial fechado. Regras da
// plataforma citadas da documentação Steamworks conferida em
// 2026-12-15 (Pricing, Discounting e Supported Currencies):
// preço em 37 moedas + 4 grupos regionais em USD; moeda sem preço
// torna o jogo indisponível p/ quem depende dela; três métodos de
// conversão a partir do preço em USD escolhido; revisão da Valve
// em geral em 1–2 dias úteis; desconto de lançamento opcional de
// 10% a 40% por 7 a 14 dias, configurado antes do lançamento;
// cooldowns de 30 dias após lançamento, aumento de preço em
// qualquer moeda e desconto anterior (venda sazonal só isenta do
// cooldown entre descontos). Reconferir no portal na época:
// regra da plataforma muda e esta fonte não a congela.

const PRICING_PLAN = {
  status: "decisao-preparada-nao-publicada",
  pageLive: false,
  publishable: false,
  priceDecided: false,
  basePriceSet: false,
  regionalPricesSet: false,
  launchDiscountDecided: false,
  launchDiscountSet: false,
  discountPromise: false,
  datePromise: false,
  freeToPlayClaim: false,
  dlcOrMicrotransactionClaim: false,
  principles: [
    "Nenhum valor é inventado nesta fonte: preço base, preços regionais e desconto são decisão do dono registrada no portal, com a conta que tem permissão de preço.",
    "Preço só se anuncia com página aprovada, build candidata e decisão registrada; estimativa interna nunca vira texto de loja, press ou wishlist.",
    "Toda moeda suportada precisa de preço: moeda sem preço torna o jogo indisponível para quem depende dela, então a folha confere as 37 moedas e os 4 grupos regionais um a um.",
    "Método de conversão é ponto de partida, não decisão: o dono aceita, ajusta moeda a moeda ou define preço próprio, com revisão manual obrigatória do BRL.",
    "Desconto de lançamento é opcional e se configura antes do lançamento; sem decisão registrada, não há desconto prometido em anúncio nenhum.",
    "Cooldown manda no calendário: lançamento, aumento de preço em qualquer moeda e desconto anterior geram 30 dias sem desconto novo, com a venda sazonal isenta só do cooldown entre descontos.",
    "Modelo comercial não está fechado nesta fonte: compra única é a candidata do desenho atual, e DLC, microtransação, assinatura ou gratuidade só existem se o dono decidir e a build provar.",
  ],
  // Fatores da decisão (perguntas da documentação Steamworks,
  // adaptadas ao estado real do jogo). Resposta é do dono com
  // playtest e comparáveis na mão; aqui só o que já se sabe.
  decisionFactors: [
    {
      id: "duracao-conteudo",
      labelPt: "Duração e conteúdo da campanha",
      labelEn: "Campaign length and content",
      knownPt: "arco de 19 beats provado na cena atrás de opção dev, ano dentro jogável e modo livre pós-arco; duração real de uma partida ainda não medida em playtest do dono",
      neededPt: "tempo de conclusão medido no playtest e o que o modo livre acrescenta, sem prometer horas na loja antes de medir",
    },
    {
      id: "rejogabilidade",
      labelPt: "Rejogabilidade",
      labelEn: "Replayability",
      knownPt: "dois modos de dificuldade (história padrão e padrão), ordens dos ajudantes, estações e escambo mudam custo e tom, nunca o desfecho do texto",
      neededPt: "se uma segunda partida se sustenta na prática do playtest, sem transformar trade-off em conteúdo prometido",
    },
    {
      id: "multiplayer",
      labelPt: "Multiplayer",
      labelEn: "Multiplayer",
      knownPt: "single-player; nenhum multiplayer no desenho nem na build",
      neededPt: "nada a medir: preço não se justifica com recurso que não existe",
    },
    {
      id: "acesso-antecipado",
      labelPt: "Acesso Antecipado",
      labelEn: "Early Access",
      knownPt: "recomendação registrada é não usar Acesso Antecipado agora: gate dos 19 beats fechado, mas modo construção atrás de opção dev e sem prova visual/FPS em GPU real",
      neededPt: "decisão do dono se o caminho muda; preço de Acesso Antecipado e aumento p/ 1.0 mexem com cooldown e desconto de lançamento",
    },
    {
      id: "comparaveis",
      labelPt: "Jogos comparáveis",
      labelEn: "Comparable games",
      knownPt: "nenhum comparável foi levantado nesta fonte, de propósito: preço de vizinho sem contexto vira âncora inventada",
      neededPt: "levantamento do dono/equipe na época da decisão, com escopo, duração, idioma e estado de cada comparável registrados",
    },
    {
      id: "promocoes-futuras",
      labelPt: "Promoções futuras no preço",
      labelEn: "Future promotions in the price",
      knownPt: "desconto em degraus ao longo do tempo é a prática recomendada pela plataforma; desconto profundo cedo demais desvaloriza quem comprou no lançamento",
      neededPt: "se o preço base já nasce pensando em desconto futuro, sem anunciar percentual nem calendário de promoção",
    },
    {
      id: "idioma-e-estado",
      labelPt: "Idioma e estado da build",
      labelEn: "Language and build state",
      knownPt: "PT-BR completo e EN na build sem listar na interface até QA/shell (rodada 35); áudio procedural (essencial/ambiente/lira diegética rara/chamadas curtas sem palavras), sem dublagem nem trilha de fundo e sem prova audível em hardware",
      neededPt: "preço coerente com o que a build publicada entrega no dia, não com o que o plano promete depois",
    },
  ],
  // Moedas vivas da Steam na conferência de 2026-12-15. A lista é
  // da plataforma e muda: reconferir em Supported Currencies
  // antes de preencher preço. BRL e USD ganham revisão nomeada
  // porque são a moeda do dono e a referência da ferramenta.
  currencies: [
    "AED", "AUD", "BRL", "CAD", "CHF", "CLP", "CNY", "COP", "CRC",
    "EUR", "GBP", "HKD", "ILS", "IDR", "INR", "JPY", "KRW", "KWD",
    "KZT", "MXN", "MYR", "NOK", "NZD", "PEN", "PHP", "PLN", "QAR",
    "RUB", "SAR", "SGD", "THB", "TWD", "UAH", "USD", "UYU", "VND",
    "ZAR",
  ],
  currencyNotesPt: [
    "USD é a referência da ferramenta de proposta de preços: os métodos de conversão geram as outras moedas a partir do preço em USD escolhido pelo dono.",
    "BRL se revisa manualmente sempre, mesmo aceitando o método de conversão: é a moeda do público de origem e do idioma completo do jogo.",
    "Moeda sem preço = jogo indisponível para quem depende dela; a conferência final é moeda a moeda no portal, incluindo incrementos obrigatórios de cada moeda.",
    "Imposto segue a norma local de exibição da Steam; preço de prateleira e imposto não se somam à mão nesta folha.",
    "País sem moeda local paga em USD, exceto país europeu sem moeda local, que paga em EUR, salvo grupo regional abaixo.",
  ],
  regionGroups: [
    {
      id: "USD_CIS",
      labelPt: "USD_CIS — CEI e afiliados sem preço local",
      labelEn: "USD_CIS — CIS and affiliated countries without local pricing",
      countriesPt: "Armênia, Azerbaijão, Belarus, Geórgia, Quirguistão, Moldávia, Tajiquistão, Turcomenistão e Uzbequistão",
      notePt: "preço em USD geralmente com desconto em relação ao USD base; decidir na ferramenta, sem copiar percentual de outro jogo",
    },
    {
      id: "USD_LATAM",
      labelPt: "USD_LATAM — América Latina sem preço local",
      labelEn: "USD_LATAM — Latin America without local pricing",
      countriesPt: "Belize, El Salvador, Guatemala, Honduras, Nicarágua, Panamá, Argentina, Bolívia, Equador, Guiana, Paraguai, Suriname e Venezuela",
      notePt: "grupo vizinho do público de origem: revisar com o mesmo cuidado do BRL, sem prometer preço em anúncio",
    },
    {
      id: "USD_MENA",
      labelPt: "USD_MENA — Oriente Médio e Norte da África sem preço local",
      labelEn: "USD_MENA — Middle East and North Africa without local pricing",
      countriesPt: "Bahrein, Egito, Iraque, Jordânia, Líbano, Omã, Palestina, Turquia, Iêmen, Argélia, Líbia, Marrocos, Tunísia e Sudão",
      notePt: "preço em USD geralmente com desconto em relação ao USD base; lista de países reconferida no portal na época",
    },
    {
      id: "USD_SASIA",
      labelPt: "USD_SASIA — Sul da Ásia sem preço local",
      labelEn: "USD_SASIA — South Asia without local pricing",
      countriesPt: "Bangladesh, Butão, Nepal, Paquistão e Sri Lanka",
      notePt: "preço em USD geralmente com desconto em relação ao USD base; nenhum país do grupo é declarado como mercado alvo sem decisão do dono",
    },
  ],
  conversionMethods: [
    {
      id: "cambio",
      labelPt: "Só câmbio",
      labelEn: "Exchange rate only",
      howPt: "conversão cambial simples a partir do preço em USD, na data indicada pela ferramenta",
      cautionPt: "ignora poder de compra local; moeda fraca pode ficar cara demais p/ o mercado dela",
    },
    {
      id: "poder-de-compra",
      labelPt: "Só poder de compra",
      labelEn: "Purchasing power only",
      howPt: "dados públicos de poder de compra de cada país ou região",
      cautionPt: "ignora câmbio e preço de entretenimento comparável; conferir moeda a moeda mesmo assim",
    },
    {
      id: "multivariavel",
      labelPt: "Multivariável",
      labelEn: "Multi-variable",
      howPt: "poder de compra local, custo esperado de entretenimento comparável e câmbio juntos",
      cautionPt: "recomendação desta fonte como ponto de partida, com revisão manual do BRL e dos grupos regionais; quem decide é o dono",
    },
  ],
  discountRulesPt: [
    "Desconto de lançamento: opcional, de 10% a 40%, por 7 a 14 dias terminando às 10h do Pacífico, configurado antes do lançamento junto da data pretendida; a plataforma sugere em geral 10% a 15% para quem optar.",
    "Desconto comum: de 10% a 95%, de 1 a 14 dias; desconto de 20% ou mais pode disparar e-mail para quem tem o jogo na lista de desejos.",
    "Cooldown de 30 dias após o lançamento, após aumento de preço em qualquer moeda e após desconto anterior; venda sazonal da Steam é isenta só do cooldown entre descontos, nunca do de lançamento ou aumento.",
    "Preço base não muda durante desconto ativo ou agendado; aumento dentro de 30 dias do lançamento cancela o desconto de lançamento.",
    "Preço inicial e ajustes passam por revisão da Valve, em geral em 1 a 2 dias úteis; mudança de preço não se agenda sozinha, publica-se após a revisão.",
    "Piso da plataforma: preço base mínimo equivalente ao patamar mais baixo em USD pela conversão multivariável, e transação nunca abaixo de metade desse mínimo; desconto que fura o piso numa moeda torna o jogo indisponível nela.",
    "Degrau, não mergulho: desconto cresce com o tempo e amarra em atualização de conteúdo quando houver; nenhum percentual futuro é prometido ao jogador.",
  ],
  // Folha em branco do dono. Campo vazio é o estado honesto:
  // preencher só no portal, com decisão registrada e data da
  // decisão anotada fora desta fonte.
  ownerWorksheet: [
    { id: "modelo-comercial", labelPt: "Modelo comercial (compra única candidata; DLC/microtransação/assinatura/gratuidade só com decisão e build)", labelEn: "Business model", blank: "____" },
    { id: "preco-base-usd", labelPt: "Preço base em USD escolhido pelo dono", labelEn: "Base price in USD chosen by the owner", blank: "____" },
    { id: "metodo-conversao", labelPt: "Método de conversão de partida (câmbio, poder de compra ou multivariável)", labelEn: "Starting conversion method", blank: "____" },
    { id: "revisao-brl", labelPt: "Preço em BRL revisado manualmente e aceito pelo dono", labelEn: "BRL price manually reviewed and accepted by the owner", blank: "____" },
    { id: "grupos-regionais", labelPt: "Preços dos 4 grupos regionais em USD revisados um a um", labelEn: "Four USD region-group prices reviewed one by one", blank: "____" },
    { id: "moedas-conferidas", labelPt: "37 moedas conferidas com preço e incremento válido, nenhuma faltando", labelEn: "37 currencies checked with a valid price and increment, none missing", blank: "____" },
    { id: "desconto-lancamento", labelPt: "Desconto de lançamento: nenhum, ou percentual e duração dentro da regra da plataforma", labelEn: "Launch discount: none, or percentage and duration within platform rules", blank: "____" },
    { id: "comparaveis-levantados", labelPt: "Comparáveis levantados com escopo, duração e idioma registrados", labelEn: "Comparable games surveyed with scope, length and language recorded", blank: "____" },
    { id: "conta-permissao-preco", labelPt: "Conta com permissão de gerenciar preço e desconto confirmada, sem compartilhar credencial", labelEn: "Account with pricing and discount permission confirmed, no credential sharing", blank: "____" },
  ],
  gatesPt: [
    "Preço só entra no portal com conta do parceiro que recebe pelas vendas e permissão de gerenciar preço e desconto; credencial nunca passa por esta fonte nem por chat.",
    "Enviar preço inicial contando a revisão da Valve de 1 a 2 dias úteis e conferindo cada moeda antes de enviar: erro de digitação em preço é do dono, a revisão não garante pegar todos.",
    "Anunciar data só com preço regional e desconto de lançamento decididos ou explicitamente recusados pelo dono, página aprovada e build candidata testada.",
    "Configurar desconto de lançamento antes do lançamento ou aceitar que ele não existe; depois do lançamento, cooldown de 30 dias manda.",
    "Mudança de preço depois do lançamento espera 30 dias, salvo erro grave de lançamento tratado com o suporte da Valve; aumento em qualquer moeda gera cooldown de desconto.",
    "Se modelo, preço ou desconto mudar, atualizar esta fonte, página, press kit e anúncio na mesma decisão — nunca anunciar antes de registrar.",
  ],
  knownBlockersPt: [
    "página ainda fora do ar, sem App ID nem pacote no portal onde preço exista",
    "modo construção atrás de opção dev até prova visual/FPS em GPU real; duração de partida ainda não medida em playtest",
    "nenhum comparável levantado e nenhuma decisão de preço, desconto ou modelo comercial registrada pelo dono",
    "EN na build sem listar na interface até QA/shell: preço não se justifica com idioma que a build ainda não entrega completo",
  ],
  ownerDecisions: [
    "modelo comercial final e se DLC, microtransação ou assinatura entram algum dia no escopo",
    "preço base em USD, método de conversão e revisão manual de BRL e grupos regionais",
    "desconto de lançamento: nenhum ou percentual/duração dentro da regra, configurado antes do lançamento",
    "calendário de descontos futuros em degraus, sem promessa pública de percentual ou data",
    "quem da equipe tem permissão de preço no portal e quem confere a folha antes do envio",
  ],
};

function allPricingPlanText(plan = PRICING_PLAN) {
  return [
    plan.status,
    ...plan.principles,
    ...plan.decisionFactors.flatMap((f) => [
      f.id, f.labelPt, f.labelEn, f.knownPt, f.neededPt,
    ]),
    ...plan.currencies,
    ...plan.currencyNotesPt,
    ...plan.regionGroups.flatMap((g) => [
      g.id, g.labelPt, g.labelEn, g.countriesPt, g.notePt,
    ]),
    ...plan.conversionMethods.flatMap((m) => [
      m.id, m.labelPt, m.labelEn, m.howPt, m.cautionPt,
    ]),
    ...plan.discountRulesPt,
    ...plan.ownerWorksheet.flatMap((w) => [w.id, w.labelPt, w.labelEn, w.blank]),
    ...plan.gatesPt,
    ...plan.knownBlockersPt,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validatePricingPlan(plan = PRICING_PLAN) {
  const problems = [];
  for (const flag of [
    "pageLive",
    "publishable",
    "priceDecided",
    "basePriceSet",
    "regionalPricesSet",
    "launchDiscountDecided",
    "launchDiscountSet",
    "discountPromise",
    "datePromise",
    "freeToPlayClaim",
    "dlcOrMicrotransactionClaim",
  ]) {
    if (plan[flag] !== false) problems.push(`estado indevido: ${flag}`);
  }
  if (plan.currencies.length !== 37) {
    problems.push(`moedas deveriam ser 37: ${plan.currencies.length}`);
  }
  if (new Set(plan.currencies).size !== plan.currencies.length) {
    problems.push("moedas duplicadas");
  }
  for (const required of ["BRL", "USD", "EUR", "GBP", "JPY"]) {
    if (!plan.currencies.includes(required)) {
      problems.push(`moeda ausente: ${required}`);
    }
  }
  const groupIds = plan.regionGroups.map((g) => g.id);
  for (const required of ["USD_CIS", "USD_LATAM", "USD_MENA", "USD_SASIA"]) {
    if (!groupIds.includes(required)) problems.push(`grupo regional ausente: ${required}`);
  }
  const methodIds = plan.conversionMethods.map((m) => m.id);
  for (const required of ["cambio", "poder-de-compra", "multivariavel"]) {
    if (!methodIds.includes(required)) problems.push(`método ausente: ${required}`);
  }
  const factorIds = plan.decisionFactors.map((f) => f.id);
  if (new Set(factorIds).size !== factorIds.length) {
    problems.push("fatores duplicados");
  }
  for (const factor of plan.decisionFactors) {
    if (!factor.knownPt || !factor.neededPt) {
      problems.push(`fator sem estado/necessidade: ${factor.id}`);
    }
  }
  for (const field of plan.ownerWorksheet) {
    if (field.blank !== "____") {
      problems.push(`folha do dono preenchida sem decisão: ${field.id}`);
    }
  }
  const text = allPricingPlanText(plan);
  // Valor monetário nosso é proibido: percentual citado é regra
  // da plataforma, nunca desconto decidido. Símbolo de moeda com
  // número, número com código de moeda ou data de calendário
  // derrubam a folha.
  if (/R\$\s?\d|US\$\s?\d|\$\s?\d|€\s?\d|£\s?\d|\b\d+(?:[.,]\d+)?\s?(?:USD|BRL|EUR|GBP|JPY)\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) {
    problems.push("valor, data, URL, App ID ou contato inventado na folha de preço");
  }
  if (/\bship\b/i.test(text)) problems.push("glossário violado: ship");
  for (const required of [
    "37 moedas",
    "moeda sem preço torna o jogo indisponível",
    "revisão manual obrigatória do BRL",
    "10% a 40%",
    "7 a 14 dias",
    "cooldown",
    "decisão do dono",
  ]) {
    if (!text.includes(required)) problems.push(`folha incompleta: ${required}`);
  }
  return problems;
}

function renderPricingPlan(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "PRICING AND DISCOUNT DECISION SHEET — preparation only, page not live, no price or discount decided, owner fills the blanks in the portal."
      : "FOLHA DE DECISÃO DE PREÇO E DESCONTO — só preparo, página fora do ar, nenhum preço ou desconto decidido, dono preenche os campos no portal.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...PRICING_PLAN.principles.map((item) => `- ${item}`),
    "",
    en ? "## Decision factors" : "## Fatores da decisão",
    "",
  ];
  for (const factor of PRICING_PLAN.decisionFactors) {
    lines.push(
      `- ${en ? factor.labelEn : factor.labelPt}`,
      `  ${en ? "Known (PT)" : "Já se sabe"}: ${factor.knownPt}`,
      `  ${en ? "Still needed (PT)" : "Ainda falta"}: ${factor.neededPt}`,
    );
  }
  lines.push(
    "",
    en
      ? `## Currencies (${PRICING_PLAN.currencies.length} live, recheck in the portal)`
      : `## Moedas (${PRICING_PLAN.currencies.length} vivas, reconferir no portal)`,
    "",
    PRICING_PLAN.currencies.join(", "),
    "",
    ...PRICING_PLAN.currencyNotesPt.map((item) => `- ${item}`),
    "",
    en ? "## USD region groups" : "## Grupos regionais em USD",
    "",
  );
  for (const group of PRICING_PLAN.regionGroups) {
    lines.push(
      `- ${en ? group.labelEn : group.labelPt}`,
      `  ${en ? "Countries (PT)" : "Países"}: ${group.countriesPt}`,
      `  ${en ? "Note (PT)" : "Nota"}: ${group.notePt}`,
    );
  }
  lines.push(
    "",
    en ? "## Conversion methods" : "## Métodos de conversão",
    "",
  );
  for (const method of PRICING_PLAN.conversionMethods) {
    lines.push(
      `- ${en ? method.labelEn : method.labelPt}`,
      `  ${en ? "How (PT)" : "Como"}: ${method.howPt}`,
      `  ${en ? "Caution (PT)" : "Cuidado"}: ${method.cautionPt}`,
    );
  }
  lines.push(
    "",
    en ? "## Platform discount rules (recheck in the portal)" : "## Regras de desconto da plataforma (reconferir no portal)",
    "",
    ...PRICING_PLAN.discountRulesPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner worksheet (blank until the owner decides)" : "## Folha do dono (em branco até o dono decidir)",
    "",
    ...PRICING_PLAN.ownerWorksheet.map(
      (field) => `- [ ] ${en ? field.labelEn : field.labelPt}: ${field.blank}`,
    ),
    "",
    en ? "## Gates before announcing anything" : "## Gates antes de anunciar qualquer coisa",
    "",
    ...PRICING_PLAN.gatesPt.map((item) => `- [ ] GATE ${item}`),
    "",
    en ? "## Known blockers today" : "## Bloqueios conhecidos hoje",
    "",
    ...PRICING_PLAN.knownBlockersPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...PRICING_PLAN.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  PRICING_PLAN,
  allPricingPlanText,
  renderPricingPlan,
  validatePricingPlan,
};
