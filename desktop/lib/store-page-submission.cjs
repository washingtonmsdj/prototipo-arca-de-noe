"use strict";

// Checklist de submissão da página da loja para revisão da Valve
// (rodada 31, frente 7).
//
// Isto é preparo, não submissão: nada foi enviado, nenhuma data de
// "Em breve" ou de lançamento é prometida e aprovação não é
// garantida. Tempos de espera são estimativas da documentação
// vigente registradas no roteiro (docs/STEAM.md, rodada 11) e devem
// ser reconfirmados no portal na época — regra de loja muda.
//
// Ordem que não se inverte: revisão da página vem antes da revisão
// da build, e cada afirmação da página (conquistas, nuvem, controle,
// Deck, idiomas, requisitos) só entra com prova na build que o
// jogador recebe.

const STORE_PAGE_SUBMISSION = {
  status: "checklist-preparado-nao-submetido",
  submitted: false,
  publishable: false,
  datePromise: false,
  approvalPromise: false,
  // Animais atuais temporários (dono, 2026-12-16): mídia com animal
  // prova cena/legibilidade, nunca arte final da modelagem atual.
  animalsTemporary: true,
  finalArtClaimAllowed: false,
  principles: [
    "Nada neste checklist submete a página: enviar para revisão é ação do dono no portal, com conta e app reais.",
    "Revisão da página vem antes da revisão da build; não anunciar data de \"Em breve\" ou de lançamento antes da aprovação.",
    "Cada afirmação da página só é marcada com prova na build que o jogador recebe — conceito não é screenshot, blocagem não é modelo final e os animais atuais são temporários — mídia com animal não anuncia a modelagem atual como arte final.",
    "Tempos de espera são estimativa para planejar folga, nunca garantia nem promessa pública; reconfirmar no portal na época.",
    "Rejeição ou pedido de ajuste é retorno normal do processo: corrigir, registrar o que mudou e reenviar, sem anunciar prazo novo.",
  ],
  // Estimativas registradas no roteiro de lançamento (rodada 11) a
  // partir da documentação então vigente. Servem para dimensionar
  // folga; nenhuma é garantia da Valve nem data assumida.
  waitEstimates: [
    {
      id: "revisao-pagina",
      labelPt: "Revisão da página pela Valve",
      estimatePt: "tipicamente 3–5 dias úteis",
      planningPt: "submeter ao menos 7 dias úteis antes do \"Em breve\" desejado",
      guarantee: false,
    },
    {
      id: "correcao-reenvio",
      labelPt: "Correção e reenvio após retorno da revisão",
      estimatePt: "variável; cada reenvio volta para a fila de revisão",
      planningPt: "reservar ao menos um ciclo extra de revisão na folga",
      guarantee: false,
    },
    {
      id: "em-breve-minimo",
      labelPt: "\"Em breve\" no ar antes do lançamento",
      estimatePt: "mínimo exigido de 2 semanas (documentação atual)",
      planningPt: "contar o mínimo a partir da publicação aprovada, não da submissão",
      guarantee: false,
    },
    {
      id: "steam-direct",
      labelPt: "Espera entre pagar o Steam Direct e poder lançar",
      estimatePt: "21 dias (documentação atual)",
      planningPt: "pagar cedo e registrar a data; é espera de lançamento, não da página",
      guarantee: false,
    },
    {
      id: "conta-papelada",
      labelPt: "Conta Steamworks (identidade, banco, fiscal)",
      estimatePt: "pode levar semanas; é o item mais lento",
      planningPt: "começar pela conta antes de preparar a submissão",
      guarantee: false,
    },
    {
      id: "revisao-build",
      labelPt: "Revisão da build",
      estimatePt: "sem número assumido neste checklist; confirmar no portal",
      planningPt: "só depois da página aprovada, com build quase final no default",
      guarantee: false,
    },
  ],
  sections: [
    {
      id: "pre-condicoes",
      titlePt: "Pré-condições (conta, app, nome)",
      items: [
        {
          id: "conta-regular",
          owner: "dono",
          gate: true,
          textPt: "Conta Steamworks regular, com acordo, identidade, dados bancários e fiscais aprovados e 2FA nas contas com acesso.",
          evidencePt: "estado da conta conferido no portal pelo dono; nenhum dado bancário/fiscal entra neste repo.",
        },
        {
          id: "app-criado",
          owner: "dono",
          gate: true,
          textPt: "App base criado e App ID real anotado no registro do dono, nunca chutado em código ou doc.",
          evidencePt: "App ID real no registro do dono; templates SteamPipe só geram com IDs reais.",
        },
        {
          id: "nome-conferido",
          owner: "dono",
          gate: true,
          textPt: "Nome final conferido na busca da loja e quanto a marca; subtítulo distintivo se houver colisão (decisão do dono).",
          evidencePt: "conferência registrada antes de criar a página; trocar depois custa página e wishlist.",
        },
        {
          id: "permissoes-minimas",
          owner: "dono",
          gate: false,
          textPt: "Permissões mínimas: publicar alterações e gerir preço só para quem realmente lança; conta de build separada, sem poder de preço.",
          evidencePt: "papéis conferidos no portal pelo dono.",
        },
      ],
    },
    {
      id: "textos",
      titlePt: "Textos, tags e categorias",
      items: [
        {
          id: "descricao-curta",
          owner: "equipe",
          gate: true,
          textPt: "Descrição curta PT/EN dentro do limite do portal (≤300 caracteres), sem prometer recurso fora da build.",
          evidencePt: "textos de PAGINA-STEAM.md §2 conferidos no campo do portal, com contagem.",
        },
        {
          id: "descricao-longa",
          owner: "equipe",
          gate: true,
          textPt: "Descrição longa PT/EN fiel às camadas: texto afirmado, reconstrução apresentada como reconstrução, tradição etiquetada; 162 grupos/1.092 unidades sempre como reconstrução do jogo.",
          evidencePt: "PAGINA-STEAM.md §3 e gates da descrição cumpridos ou frase cortada.",
        },
        {
          id: "tags-categorias",
          owner: "equipe",
          gate: false,
          textPt: "Tags na ordem de relevância e sem tag errada (nada de Survival/Open World/RPG/Action); categorias só as provadas.",
          evidencePt: "PAGINA-STEAM.md §4 conferido contra as tags existentes no portal.",
        },
        {
          id: "idiomas-declarados",
          owner: "equipe",
          gate: true,
          textPt: "Idiomas declarados sem exagero: PT-BR completo; EN só listado quando casca, objetivos e códice estiverem na build (hoje EN é parcial).",
          evidencePt: "inventário de localização em docs/STEAM.md reconferido contra a build enviada.",
        },
        {
          id: "sem-data-preco",
          owner: "dono",
          gate: true,
          textPt: "Sem data pública enquanto preço regional e desconto não forem decisão registrada do dono; página fica em \"Em breve\" sem promessa.",
          evidencePt: "campos de data/preço do portal conferidos pelo dono antes de enviar.",
        },
      ],
    },
    {
      id: "midia",
      titlePt: "Cápsulas, screenshots e trailer",
      items: [
        {
          id: "capsulas-finais",
          owner: "equipe",
          gate: true,
          textPt: "Cápsulas nos tamanhos vigentes do portal, com arte final declarada; rascunho de conceito etiquetado não-publicar não entra.",
          evidencePt: "arquivos finais conferidos contra os tamanhos do portal; origem registrada no inventário de IA.",
        },
        {
          id: "screenshots-reais",
          owner: "equipe",
          gate: true,
          textPt: "5 ou mais screenshots reais capturados da build que o jogador recebe, em GPU real; conceito não entra como screenshot, blocagem não é apresentada como modelo final e os animais atuais são temporários — screenshot com animal/recinto prova cena/legibilidade, sem anunciar a modelagem atual como arte final.",
          evidencePt: "roteiro de capturas executado na build candidata, com build registrada.",
        },
        {
          id: "trailer-real",
          owner: "equipe",
          gate: true,
          textPt: "Trailer só com gameplay real da build; plano interno atrás de selo dev não vira cena de loja e os animais atuais são temporários, sem anúncio da modelagem atual como arte final.",
          evidencePt: "roteiro do trailer conferido plano a plano contra a build.",
        },
        {
          id: "midia-sem-spoiler-indevido",
          owner: "equipe",
          gate: false,
          textPt: "Mídia sem revelar o que o desenho guarda (dilúvio e arco tratados com sobriedade, sem acorde de recompensa).",
          evidencePt: "revisão do material contra a base bíblica antes de subir.",
        },
      ],
    },
    {
      id: "afirmacoes",
      titlePt: "Afirmações de recurso (só com prova)",
      items: [
        {
          id: "conquistas",
          owner: "equipe",
          gate: true,
          textPt: "Conquistas/estatísticas só marcadas depois de criadas no portal com os IDs exatos e testadas lançando pela Steam.",
          evidencePt: "IDs de desktop/steam/achievements.cjs conferidos no portal e desbloqueio de teste registrado.",
        },
        {
          id: "nuvem",
          owner: "equipe",
          gate: true,
          textPt: "Steam Cloud só marcado com regra de Auto-Cloud configurada só para a pasta de saves e teste ida e volta em 2 PCs, incluindo conflito.",
          evidencePt: "regra no portal e registro do teste com 2 PCs; backups locais fora da sincronização.",
        },
        {
          id: "controle",
          owner: "equipe",
          gate: true,
          textPt: "Controle declarado no nível provado (parcial enquanto não houver prova com controle real); completo só com gameplay inteiro no gamepad.",
          evidencePt: "checklist de acessibilidade/Deck em docs/STEAM.md reconferido contra a build.",
        },
        {
          id: "deck-sem-verificado",
          owner: "equipe",
          gate: true,
          textPt: "Steam Deck sem prometer \"Verificado\" (decisão da Valve); no máximo controle parcial e build não testada via Proton até haver prova em hardware.",
          evidencePt: "texto da página conferido contra o checklist do Deck; verifiedClaimAllowed segue falso.",
        },
        {
          id: "requisitos-medidos",
          owner: "equipe",
          gate: true,
          textPt: "Requisitos de sistema publicados só após depot Windows medido, download/instalação conferidos e FPS nas cenas do roteiro em hardware real; provisório declarado não vai para a loja.",
          evidencePt: "gate da rodada 26 cumprido e números registrados; sem promessa de desempenho.",
        },
        {
          id: "demo-declarada",
          owner: "equipe",
          gate: false,
          textPt: "Demo só anunciada como app separado, com limites declarados na oferta e CTA real; sem corte jogável, não anunciar.",
          evidencePt: "PAGINA-STEAM.md §9 e demo:check sem bloqueio externo para declarar publicável.",
        },
      ],
    },
    {
      id: "conformidade",
      titlePt: "Conformidade e textos legais",
      items: [
        {
          id: "content-survey",
          owner: "dono",
          gate: true,
          textPt: "Content Survey vigente respondido pelo dono contra a build final, declarando violência temática, dilúvio, mortes fora de cena, holocausto sóbrio e temas religiosos; nenhuma faixa etária afirmada por nós.",
          evidencePt: "preparação da rodada 28 conferida contra a build; decisão é do processo da Valve/órgãos.",
        },
        {
          id: "ia-pregerada",
          owner: "dono",
          gate: true,
          textPt: "Declaração de IA pré-gerada respondida a partir do inventário, com confirmações do dono (origem dos GLBs, ícone/cápsulas finais) e IA ao vivo ausente declarada.",
          evidencePt: "inventário da rodada 29 reconferido contra build e página finais.",
        },
        {
          id: "privacidade-url",
          owner: "dono",
          gate: true,
          textPt: "Política de privacidade com responsável, contato e URL pública estável, com revisão legal, antes de linkar na página.",
          evidencePt: "URL pública abrindo e texto conferido; rascunho em desktop/privacy/ não basta.",
        },
        {
          id: "suporte-contato",
          owner: "dono",
          gate: false,
          textPt: "Contato de suporte da página definido pelo dono e com responsável real; nenhum canal anunciado antes de existir.",
          evidencePt: "canal testado pelo dono; plano pós-lançamento da rodada 30 sem promessa de SLA.",
        },
        {
          id: "acesso-antecipado-nao",
          owner: "dono",
          gate: false,
          textPt: "Sem Acesso Antecipado nesta submissão, conforme recomendação registrada; mudar isso é decisão nova do dono com página reescrita.",
          evidencePt: "campo correspondente do portal conferido pelo dono.",
        },
      ],
    },
    {
      id: "submissao",
      titlePt: "Envio para revisão (ação do dono)",
      items: [
        {
          id: "preview-conferido",
          owner: "dono",
          gate: true,
          textPt: "Preview da página conferido por inteiro (PT e EN) antes de enviar: textos, mídia, categorias, requisitos e links abrindo.",
          evidencePt: "leitura completa registrada com data e quem conferiu.",
        },
        {
          id: "enviar-com-folga",
          owner: "dono",
          gate: true,
          textPt: "Enviar para revisão com folga de estimativa: ao menos 7 dias úteis antes do \"Em breve\" desejado, reservando um ciclo extra para correção e reenvio.",
          evidencePt: "data do envio registrada; estimativa não vira anúncio público.",
        },
        {
          id: "registrar-envio",
          owner: "equipe",
          gate: false,
          textPt: "Registrar o que foi enviado (versão dos textos, mídia, build de referência das capturas) para responder retorno sem reconstruir de memória.",
          evidencePt: "registro de evidência no mesmo padrão do roteiro de lançamento.",
        },
        {
          id: "responder-retorno",
          owner: "dono",
          gate: false,
          textPt: "Responder retorno da revisão corrigindo a causa apontada e reenviando; não anunciar prazo novo enquanto a página não aprovar.",
          evidencePt: "retorno e correção registrados; nova espera tratada como estimativa.",
        },
        {
          id: "pagina-antes-build",
          owner: "equipe",
          gate: true,
          textPt: "Build só vai para revisão depois da página aprovada, com build quase final no default e o que a página promete presente nela.",
          evidencePt: "ordem do roteiro de lançamento (Fases 3 e 4) cumprida e registrada.",
        },
      ],
    },
    {
      id: "pos-aprovacao",
      titlePt: "Depois da aprovação",
      items: [
        {
          id: "publicar-em-breve",
          owner: "dono",
          gate: true,
          textPt: "Publicar o \"Em breve\" aprovado e manter no ar pelo mínimo exigido antes de lançar (estimativa atual: 2 semanas).",
          evidencePt: "data de publicação registrada; mínimo contado da publicação, não da submissão.",
        },
        {
          id: "hub-comunidade",
          owner: "equipe",
          gate: false,
          textPt: "Hub da comunidade ativo com tópico de apresentação e template de bug fixados, sem prometer cadência de resposta.",
          evidencePt: "tópicos publicados e conferidos; suporte conforme plano da rodada 30.",
        },
        {
          id: "pagina-viva-honesta",
          owner: "equipe",
          gate: false,
          textPt: "Atualizar a página quando recurso, requisito ou idioma mudar de estado — afirmação que deixou de ser verdade sai ou é corrigida.",
          evidencePt: "revisão da página a cada build promovida, registrada.",
        },
      ],
    },
  ],
  // Bloqueios conhecidos hoje, derivados dos docs das rodadas
  // anteriores. São estado a reconfirmar na época da submissão, não
  // sentença permanente.
  knownBlockersPt: [
    "sem conta Steamworks/app reais ainda (ação do dono)",
    "nome final e marca ainda não conferidos na loja",
    "screenshots e trailer finais dependem de captura em GPU real da build jogável, e mídia com os animais atuais temporários não anuncia a modelagem atual como arte final",
    "requisitos de sistema ainda provisórios, sem depot Windows medido nem FPS em hardware real",
    "Content Survey e declaração de IA ainda não respondidos pelo dono contra a build final",
    "política de privacidade sem responsável, contato e URL pública estáveis",
    "conquistas e Auto-Cloud não criados/configurados no portal nem provados lançando pela Steam",
  ],
  ownerDecisions: [
    "nome final (com ou sem subtítulo distintivo) após conferência de colisão/marca",
    "data desejada do \"Em breve\" para dimensionar a folga — decisão interna, sem anúncio antes da aprovação",
    "preço regional e desconto de lançamento, sem os quais não há data pública",
    "respostas do Content Survey e da declaração de IA contra a build final",
    "responsável e contato de suporte e da política de privacidade",
  ],
};

function allSubmissionText(plan = STORE_PAGE_SUBMISSION) {
  return [
    plan.status,
    ...plan.principles,
    ...plan.waitEstimates.flatMap((w) => [w.id, w.labelPt, w.estimatePt, w.planningPt]),
    ...plan.sections.flatMap((s) => [
      s.id,
      s.titlePt,
      ...s.items.flatMap((i) => [i.id, i.owner, i.textPt, i.evidencePt]),
    ]),
    ...plan.knownBlockersPt,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validateStorePageSubmission(plan = STORE_PAGE_SUBMISSION) {
  const problems = [];
  if (plan.animalsTemporary !== true) problems.push("animais atuais devem seguir temporários");
  if (plan.finalArtClaimAllowed !== false) problems.push("mídia não pode anunciar animal temporário como arte final");
  for (const flag of ["submitted", "publishable", "datePromise", "approvalPromise"]) {
    if (plan[flag] !== false) problems.push(`estado indevido: ${flag}`);
  }
  const sectionIds = plan.sections.map((s) => s.id);
  for (const required of [
    "pre-condicoes",
    "textos",
    "midia",
    "afirmacoes",
    "conformidade",
    "submissao",
    "pos-aprovacao",
  ]) {
    if (!sectionIds.includes(required)) problems.push(`seção ausente: ${required}`);
  }
  const itemIds = plan.sections.flatMap((s) => s.items.map((i) => i.id));
  if (new Set(itemIds).size !== itemIds.length) problems.push("ids de item duplicados");
  for (const section of plan.sections) {
    if (section.items.length === 0) problems.push(`seção vazia: ${section.id}`);
    for (const item of section.items) {
      if (!["dono", "equipe", "valve"].includes(item.owner)) {
        problems.push(`dono inválido em ${item.id}: ${item.owner}`);
      }
      if (!item.evidencePt) problems.push(`item sem evidência: ${item.id}`);
    }
  }
  for (const wait of plan.waitEstimates) {
    if (wait.guarantee !== false) problems.push(`espera tratada como garantia: ${wait.id}`);
  }
  const waitIds = plan.waitEstimates.map((w) => w.id);
  for (const required of ["revisao-pagina", "correcao-reenvio", "em-breve-minimo"]) {
    if (!waitIds.includes(required)) problems.push(`estimativa ausente: ${required}`);
  }
  const text = allSubmissionText(plan);
  for (const required of [
    "antes da revisão da build",
    "estimativa",
    "nunca garantia",
    "conceito não é screenshot",
    "animais atuais são temporários",
    "sem anunciar a modelagem atual como arte final",
    "sem prometer \"Verificado\"",
    "nenhuma faixa etária afirmada",
    "ação do dono no portal",
  ]) {
    if (!text.includes(required)) problems.push(`checklist incompleto: ${required}`);
  }
  // Nenhuma data, preço ou App ID pode nascer deste checklist.
  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d/.test(text)) {
    problems.push("data, preço ou App ID inventado no checklist");
  }
  return problems;
}

function renderStorePageSubmission(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "STORE PAGE REVIEW SUBMISSION CHECKLIST — preparation only, nothing submitted, wait times are estimates, never guarantees."
      : "CHECKLIST DE SUBMISSÃO DA PÁGINA PARA REVISÃO — só preparo, nada submetido, tempos de espera são estimativa, nunca garantia.",
    "",
    en
      ? "Page review comes before build review. Submitting is the owner's action in the portal, with a real account and app. No Coming Soon or release date is promised before approval."
      : "A revisão da página vem antes da revisão da build. Enviar é ação do dono no portal, com conta e app reais. Nenhuma data de \"Em breve\" ou de lançamento é prometida antes da aprovação.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...STORE_PAGE_SUBMISSION.principles.map((item) => `- ${item}`),
    "",
    en ? "## Wait-time estimates (reconfirm in the portal)" : "## Tempos de espera estimados (reconfirmar no portal)",
    "",
  ];
  for (const wait of STORE_PAGE_SUBMISSION.waitEstimates) {
    lines.push(
      `- ${wait.labelPt}: ${wait.estimatePt}.`,
      `  ${en ? "Planning" : "Planejamento"}: ${wait.planningPt} (${en ? "estimate, not a guarantee" : "estimativa, sem garantia"}).`,
    );
  }
  for (const section of STORE_PAGE_SUBMISSION.sections) {
    lines.push("", `## ${section.titlePt}`, "");
    for (const item of section.items) {
      lines.push(
        `- [ ] ${item.gate ? "GATE " : ""}[${item.owner}] ${item.textPt}`,
        `  ${en ? "Evidence" : "Evidência"}: ${item.evidencePt}`,
      );
    }
  }
  lines.push(
    "",
    en ? "## Known blockers today (reconfirm at submission time)" : "## Bloqueios conhecidos hoje (reconfirmar na época)",
    "",
    ...STORE_PAGE_SUBMISSION.knownBlockersPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...STORE_PAGE_SUBMISSION.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  STORE_PAGE_SUBMISSION,
  allSubmissionText,
  renderStorePageSubmission,
  validateStorePageSubmission,
};
