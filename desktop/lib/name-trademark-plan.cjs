"use strict";

// Nome do jogo e busca de marca preparada, sem decidir nome
// (rodada 37, frente 7).
//
// Preparo interno, não decisão nem parecer jurídico: a página
// ainda não está no ar, não há App ID e nenhum nome final foi
// decidido pelo dono. "Arca de Noé" / "Noah's Ark" são nomes de
// trabalho genéricos, com colisão provável na busca da loja e
// risco de marca já registrados em PAGINA-STEAM.md §1; o exemplo
// com subtítulo distintivo de lá continua exemplo, não escolha.
// Esta fonte prepara a conferência — candidatos, variantes,
// superfícies de busca, classes, critérios, folha de evidências
// em branco e gates — sem afirmar nome livre, marca registrada,
// busca feita ou risco afastado. Regras da plataforma citadas da
// documentação Steamworks conferida em 2026-12-15 (Changing
// Your Game's Name): troca livre só até a revisão pré-
// lançamento da página; depois, só com suporte da Valve e
// justificativa; nome vive em três lugares (loja, Steamworks/
// biblioteca e pacote de compra) e aceita localização. Classes
// de Nice citadas como ponto de partida da busca (9 software de
// jogo baixável, 41 entretenimento/jogo online, 28 só se houver
// brinquedo/jogo físico), sem substituir advogado de marcas:
// busca preparada não é clearance e nome genérico/descritivo
// pode não registrar mesmo sem colisão.

const NAME_TRADEMARK_PLAN = {
  status: "busca-preparada-nome-nao-decidido",
  pageLive: false,
  publishable: false,
  nameDecided: false,
  subtitleDecided: false,
  localizedNameDecided: false,
  trademarkSearchDone: false,
  trademarkFiled: false,
  trademarkRegistered: false,
  legalClearanceClaim: false,
  domainOrHandleClaim: false,
  datePromise: false,
  principles: [
    "Nenhum nome é decidido nesta fonte: nome de trabalho, exemplo com subtítulo e qualquer candidato novo só viram nome final por decisão registrada do dono depois da conferência.",
    "Busca preparada não é parecer jurídico nem clearance: resultado de busca é evidência p/ o dono decidir, e dúvida de colisão vai p/ advogado de marcas antes de anunciar.",
    "Nome genérico ou descritivo é risco próprio: mesmo sem colisão, pode não registrar como marca e não se defende na busca da loja; subtítulo distintivo é a saída candidata, não garantia.",
    "Conferir antes de criar a página: na Steam, nome troca livremente só até a revisão pré-lançamento da página; depois dela, trocar exige suporte da Valve com justificativa, e wishlist já acumulada fica sob o nome antigo.",
    "Nome vive em três lugares na Steam — loja e busca, Steamworks/biblioteca e comunidade, e cada pacote de compra no checkout — e a conferência cobre os três, mais demo e nome localizado.",
    "Colisão não é só nome idêntico: som, grafia, significado e impressão geral parecidos em jogo ou entretenimento relacionado já são risco, inclusive palavra distintiva dentro de nome mais longo.",
    "Nada se anuncia com nome não conferido: página, cápsula, press, wishlist e domínio só usam nome final depois do gate; até lá, material interno diz nome de trabalho.",
  ],
  // Candidatos como estado real, não shortlist aprovada. O
  // exemplo com subtítulo vem de PAGINA-STEAM.md §1 e segue
  // exemplo até o dono decidir outra coisa.
  candidates: [
    {
      id: "nome-de-trabalho-pt",
      labelPt: "Arca de Noé (nome de trabalho PT)",
      labelEn: "Arca de Noé (PT working name)",
      statePt: "nome usado no projeto e na página preparada; genérico, com colisão provável na busca da loja e risco de marca já registrados",
      riskPt: "descritivo do tema: busca devolve outros jogos, livros e brinquedos; registrar e defender pode ser inviável mesmo sem colisão direta",
    },
    {
      id: "nome-de-trabalho-en",
      labelPt: "Noah's Ark (nome de trabalho EN)",
      labelEn: "Noah's Ark (EN working name)",
      statePt: "tradução direta usada nos textos EN preparados; decisão do dono registrada é não inventar esse nome como produto sem checar colisão de marca",
      riskPt: "ainda mais genérico em inglês e fora do idioma completo do jogo (EN parcial, rodada 35): nome localizado só entra com conferência própria",
    },
    {
      id: "exemplo-subtitulo",
      labelPt: "Exemplo com subtítulo distintivo (não decidido)",
      labelEn: "Example with a distinctive subtitle (not decided)",
      statePt: "exemplo já registrado na página preparada, do tipo nome genérico mais subtítulo próprio da obra; serve p/ testar busca e cápsula, não é escolha",
      riskPt: "subtítulo também se confere sozinho e dentro do nome completo; subtítulo descritivo demais não resolve genericidade nem colisão",
    },
    {
      id: "candidato-novo-do-dono",
      labelPt: "Candidato novo do dono (em branco)",
      labelEn: "Owner's new candidate (blank)",
      statePt: "nenhum candidato novo foi registrado nesta fonte; inventar nome aqui seria decidir pelo dono",
      riskPt: "candidato novo recomeça a conferência inteira: variantes, superfícies, classes e folha de evidências próprias",
    },
  ],
  // Variantes que cada candidato precisa passar, em PT e EN.
  searchVariantsPt: [
    "nome exato entre aspas, com e sem acento, com e sem apóstrofo, junto e separado",
    "nome completo com subtítulo e subtítulo sozinho, nos dois idiomas",
    "palavra distintiva sozinha dentro do nome, sem o termo genérico do tema",
    "grafias que soam igual ou quase igual em PT e EN, singular e plural quando fizer sentido",
    "nome seguido de jogo, game, construção, building e dos termos do gênero, p/ separar resultado de jogo de livro, filme e brinquedo",
    "nome do estúdio/editora candidato junto do nome do jogo, sem afirmar editora que não existe",
  ],
  // Superfícies da busca. Cada uma entra na folha de evidências
  // com data da consulta registrada fora desta fonte; resultado
  // vazio também se registra, com a variante usada.
  searchSurfaces: [
    {
      id: "steam-loja",
      labelPt: "Busca da loja Steam (PT e EN)",
      labelEn: "Steam store search (PT and EN)",
      howPt: "buscar cada variante e olhar a primeira página de resultados: jogo com nome igual ou parecido já vendendo é colisão prática, mesmo sem registro de marca",
      cautionPt: "busca da loja mede descoberta, não direito: nome sem resultado na busca não afasta marca de terceiro fora da Steam",
    },
    {
      id: "outras-lojas",
      labelPt: "Outras lojas de jogo",
      labelEn: "Other game stores",
      howPt: "lojas de PC, console e celular e lojas independentes, nas mesmas variantes; jogo antigo à venda gera direito de uso mesmo sem registro",
      cautionPt: "resultado em loja de outro país conta: a Steam vende no mundo todo desde o primeiro dia",
    },
    {
      id: "inpi-brasil",
      labelPt: "INPI (Brasil), classes 9 e 41",
      labelEn: "INPI (Brazil), classes 9 and 41",
      howPt: "busca de marca anterior no INPI nas classes de software de jogo baixável e de entretenimento/jogo online, incluindo pedidos em andamento, não só registro concedido",
      cautionPt: "classe 28 só entra se houver brinquedo ou jogo físico no plano; classe errada ou busca só de nome idêntico não fecha a conferência",
    },
    {
      id: "uspto-eua",
      labelPt: "USPTO (Estados Unidos), classes 9 e 41",
      labelEn: "USPTO (United States), classes 9 and 41",
      howPt: "busca oficial de marcas vivas e pedidos pendentes nas mesmas classes, nome exato, palavra distintiva sozinha e grafias de som parecido",
      cautionPt: "marca de uso sem registro não aparece na base oficial: loja e web cobrem esse buraco, sem fechar sozinhas",
    },
    {
      id: "internacional",
      labelPt: "Bases internacionais (TMview, EUIPO, WIPO Global Brand Database)",
      labelEn: "International databases (TMview, EUIPO, WIPO Global Brand Database)",
      howPt: "mesmas variantes e classes nas bases que agregam registros de vários países, porque a venda na Steam não é só Brasil e Estados Unidos",
      cautionPt: "base agregadora atrasa e resume: achado relevante se confirma na base oficial do país antes de decidir",
    },
    {
      id: "web-dominio-redes",
      labelPt: "Web, domínio e redes sociais",
      labelEn: "Web, domain and social handles",
      howPt: "busca web geral do nome com jogo, disponibilidade de domínio e de nome de usuário nas redes que o plano de anúncio usa",
      cautionPt: "domínio ou usuário livre não é direito de marca, e domínio ocupado por terceiro não impede sozinho o nome do jogo",
    },
  ],
  // Critérios de leitura do resultado, sem nota inventada.
  criteriaPt: [
    "Distintividade: nome que só descreve o tema tende a não registrar e não se defender; elemento próprio é o que a busca precisa limpar.",
    "Descoberta: quem ouve o nome acha o jogo na busca da loja sem cair em outro produto; nome que exige soletrar perde wishlist.",
    "Cápsula: nome e subtítulo oficiais legíveis em miniatura, sem texto extra na arte; nome longo demais encolhe até sumir.",
    "Localização: nome PT e nome EN conferidos em separado; tradução literal de nome genérico continua genérica nos dois idiomas.",
    "Demo e pacote: demo como produto separado e nome do pacote de compra seguem o nome final, sem criar segundo nome p/ conferir depois.",
    "Série e futuro: se um dia houver continuação ou DLC, o nome de hoje não pode prender o dono; decisão de série é do dono, não promessa de loja.",
  ],
  // Folha de evidências em branco. Campo vazio é o estado
  // honesto: preencher só com a busca feita, variante, superfície
  // e resultado guardados fora desta fonte.
  ownerWorksheet: [
    { id: "candidatos-registrados", labelPt: "Candidatos registrados pelo dono, com subtítulo e nome localizado quando houver", labelEn: "Candidates recorded by the owner, with subtitle and localized name when any", blank: "____" },
    { id: "busca-steam", labelPt: "Busca na loja Steam feita nas variantes PT/EN, resultados guardados", labelEn: "Steam store search done for PT/EN variants, results saved", blank: "____" },
    { id: "busca-outras-lojas", labelPt: "Outras lojas de jogo conferidas nas mesmas variantes", labelEn: "Other game stores checked for the same variants", blank: "____" },
    { id: "busca-inpi", labelPt: "INPI conferido nas classes 9 e 41, incluindo pedidos em andamento", labelEn: "INPI checked in classes 9 and 41, including pending applications", blank: "____" },
    { id: "busca-uspto-internacional", labelPt: "USPTO e bases internacionais conferidos nas classes 9 e 41", labelEn: "USPTO and international databases checked in classes 9 and 41", blank: "____" },
    { id: "busca-web-dominio", labelPt: "Web, domínio e redes conferidos sem confundir disponibilidade com direito", labelEn: "Web, domain and handles checked without mistaking availability for rights", blank: "____" },
    { id: "parecer-advogado", labelPt: "Dúvida de colisão levada a advogado de marcas, ou decisão registrada de seguir sem parecer", labelEn: "Collision doubt taken to a trademark attorney, or recorded decision to proceed without an opinion", blank: "____" },
    { id: "registro-marca", labelPt: "Registro de marca: não pedir, ou pedir em quais classes e países, decisão do dono", labelEn: "Trademark filing: do not file, or file in which classes and countries, owner's decision", blank: "____" },
    { id: "nome-final", labelPt: "Nome final decidido pelo dono, com subtítulo e nome localizado", labelEn: "Final name decided by the owner, with subtitle and localized name", blank: "____" },
  ],
  gatesPt: [
    "Nome final só se registra no portal depois da folha de evidências preenchida ou de decisão registrada do dono de assumir o risco sem busca completa.",
    "Enviar a página p/ revisão só com nome final conferido: depois da revisão pré-lançamento, trocar nome exige suporte da Valve com justificativa e pode ser recusado.",
    "Anunciar nome, abrir wishlist ou encomendar cápsula final só com nome final; material anterior diz nome de trabalho e não promete título.",
    "Ao fechar o nome, atualizar na mesma decisão loja, Steamworks/biblioteca, pacote de compra, demo, cápsulas, press kit e textos PT/EN — nome velho em um lugar só já confunde busca e checkout.",
    "Se a busca achar colisão relevante, trocar candidato ou subtítulo e refazer a conferência do novo nome; não anunciar primeiro p/ testar reação.",
    "Registro de marca, se o dono decidir pedir, é processo próprio com classe e país escolhidos; pedido protocolado não se anuncia como registro concedido.",
  ],
  knownBlockersPt: [
    "página ainda fora do ar, sem App ID nem nome registrado no portal",
    "nome de trabalho genérico nos dois idiomas, com colisão provável e risco de marca já registrados e busca ainda por fazer",
    "nenhum candidato novo, subtítulo ou nome localizado decidido pelo dono",
    "EN parcial declarado: nome localizado em inglês não se anuncia como produto em inglês completo",
  ],
  ownerDecisions: [
    "nome final do jogo, com ou sem subtítulo distintivo, e nome localizado em inglês",
    "quanto risco de nome genérico aceitar se a busca não achar colisão direta",
    "levar dúvida de colisão a advogado de marcas ou seguir só com a busca preparada",
    "pedir registro de marca ou não, em quais classes e países, e em nome de quem",
    "domínio e redes do nome final, sem confundir disponibilidade com direito de marca",
  ],
};

function allNameTrademarkPlanText(plan = NAME_TRADEMARK_PLAN) {
  return [
    plan.status,
    ...plan.principles,
    ...plan.candidates.flatMap((c) => [
      c.id, c.labelPt, c.labelEn, c.statePt, c.riskPt,
    ]),
    ...plan.searchVariantsPt,
    ...plan.searchSurfaces.flatMap((s) => [
      s.id, s.labelPt, s.labelEn, s.howPt, s.cautionPt,
    ]),
    ...plan.criteriaPt,
    ...plan.ownerWorksheet.flatMap((w) => [w.id, w.labelPt, w.labelEn, w.blank]),
    ...plan.gatesPt,
    ...plan.knownBlockersPt,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validateNameTrademarkPlan(plan = NAME_TRADEMARK_PLAN) {
  const problems = [];
  for (const flag of [
    "pageLive",
    "publishable",
    "nameDecided",
    "subtitleDecided",
    "localizedNameDecided",
    "trademarkSearchDone",
    "trademarkFiled",
    "trademarkRegistered",
    "legalClearanceClaim",
    "domainOrHandleClaim",
    "datePromise",
  ]) {
    if (plan[flag] !== false) problems.push(`estado indevido: ${flag}`);
  }
  const candidateIds = plan.candidates.map((c) => c.id);
  for (const required of [
    "nome-de-trabalho-pt",
    "nome-de-trabalho-en",
    "exemplo-subtitulo",
    "candidato-novo-do-dono",
  ]) {
    if (!candidateIds.includes(required)) {
      problems.push(`candidato ausente: ${required}`);
    }
  }
  const surfaceIds = plan.searchSurfaces.map((s) => s.id);
  for (const required of [
    "steam-loja",
    "outras-lojas",
    "inpi-brasil",
    "uspto-eua",
    "internacional",
    "web-dominio-redes",
  ]) {
    if (!surfaceIds.includes(required)) {
      problems.push(`superfície de busca ausente: ${required}`);
    }
  }
  for (const candidate of plan.candidates) {
    if (!candidate.statePt || !candidate.riskPt) {
      problems.push(`candidato sem estado/risco: ${candidate.id}`);
    }
  }
  for (const surface of plan.searchSurfaces) {
    if (!surface.howPt || !surface.cautionPt) {
      problems.push(`superfície sem método/cuidado: ${surface.id}`);
    }
  }
  for (const field of plan.ownerWorksheet) {
    if (field.blank !== "____") {
      problems.push(`folha de evidências preenchida sem busca: ${field.id}`);
    }
  }
  const text = allNameTrademarkPlanText(plan);
  // Nome decidido, busca feita, marca registrada, data, URL,
  // App ID ou contato derrubam a folha: aqui só preparo.
  if (/\bnome final (?:é|será)\b|\bbusca (?:feita|concluída|limpa)\b|\bmarca registrada\b|\bnome livre\b|\bsem risco\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|https?:\/\/|[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) {
    problems.push("nome decidido, busca feita, marca, data, URL, App ID ou contato inventado na folha de nome");
  }
  if (/\bship\b/i.test(text)) problems.push("glossário violado: ship");
  for (const required of [
    "nome de trabalho",
    "decisão registrada do dono",
    "classes 9 e 41",
    "revisão pré-lançamento",
    "três lugares",
    "não é parecer jurídico",
  ]) {
    if (!text.includes(required)) problems.push(`folha incompleta: ${required}`);
  }
  return problems;
}

function renderNameTrademarkPlan(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "GAME NAME AND TRADEMARK SEARCH SHEET — preparation only, page not live, no final name decided and no search done yet, owner fills the evidence blanks."
      : "FOLHA DE NOME DO JOGO E BUSCA DE MARCA — só preparo, página fora do ar, nenhum nome final decidido e busca ainda por fazer, dono preenche as evidências.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...NAME_TRADEMARK_PLAN.principles.map((item) => `- ${item}`),
    "",
    en ? "## Candidates as they stand (none decided)" : "## Candidatos como estão (nenhum decidido)",
    "",
  ];
  for (const candidate of NAME_TRADEMARK_PLAN.candidates) {
    lines.push(
      `- ${en ? candidate.labelEn : candidate.labelPt}`,
      `  ${en ? "State (PT)" : "Estado"}: ${candidate.statePt}`,
      `  ${en ? "Risk (PT)" : "Risco"}: ${candidate.riskPt}`,
    );
  }
  lines.push(
    "",
    en ? "## Search variants for every candidate" : "## Variantes de busca p/ cada candidato",
    "",
    ...NAME_TRADEMARK_PLAN.searchVariantsPt.map((item) => `- ${item}`),
    "",
    en ? "## Search surfaces" : "## Superfícies de busca",
    "",
  );
  for (const surface of NAME_TRADEMARK_PLAN.searchSurfaces) {
    lines.push(
      `- ${en ? surface.labelEn : surface.labelPt}`,
      `  ${en ? "How (PT)" : "Como"}: ${surface.howPt}`,
      `  ${en ? "Caution (PT)" : "Cuidado"}: ${surface.cautionPt}`,
    );
  }
  lines.push(
    "",
    en ? "## Reading criteria" : "## Critérios de leitura",
    "",
    ...NAME_TRADEMARK_PLAN.criteriaPt.map((item) => `- ${item}`),
    "",
    en ? "## Evidence worksheet (blank until the search is done)" : "## Folha de evidências (em branco até a busca ser feita)",
    "",
    ...NAME_TRADEMARK_PLAN.ownerWorksheet.map(
      (field) => `- [ ] ${en ? field.labelEn : field.labelPt}: ${field.blank}`,
    ),
    "",
    en ? "## Gates before announcing any name" : "## Gates antes de anunciar qualquer nome",
    "",
    ...NAME_TRADEMARK_PLAN.gatesPt.map((item) => `- [ ] GATE ${item}`),
    "",
    en ? "## Known blockers today" : "## Bloqueios conhecidos hoje",
    "",
    ...NAME_TRADEMARK_PLAN.knownBlockersPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...NAME_TRADEMARK_PLAN.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  NAME_TRADEMARK_PLAN,
  allNameTrademarkPlanText,
  renderNameTrademarkPlan,
  validateNameTrademarkPlan,
};
