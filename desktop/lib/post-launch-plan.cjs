"use strict";

// Plano de atualização pós-lançamento, suporte e política de save
// entre versões (rodada 30, frente 7).
//
// Regra central: plano interno não é promessa pública. Nenhum
// conteúdo novo, DLC, data, cadência ou prazo de resposta é prometido
// aqui ou na página. Atualização só é anunciada quando existe build
// provada na branch beta; antes disso, é trabalho interno.
//
// A política de save deriva do mecanismo já provado em save-sync.cjs
// (linhagem por hash, backup local fora da nuvem, migração com
// snapshot e teto anti-downgrade) — este módulo declara a política,
// não inventa um segundo mecanismo.
const { SUPPORTED_SCHEMA } = require("./save-sync.cjs");

const POST_LAUNCH_PLAN = {
  status: "plano-interno-nao-publicado",
  contentPromise: false,
  dlcPromise: false,
  datePromise: false,
  cadencePromise: false,
  supportSlaPromise: false,
  pricePromise: false,
  principles: [
    "Correção e estabilidade vêm antes de conteúdo novo; P0 confirmado pausa qualquer outra promoção de build.",
    "Nada estreia direto no default: toda atualização sobe na branch beta, prova lançada pela Steam e só então promove.",
    "Anúncio público só depois de build provada; roadmap, data e conteúdo futuro não são prometidos na página.",
    "Notas de atualização PT/EN dizem o que mudou, o estado dos saves e os problemas conhecidos — sem culpar o jogador.",
    "Métricas são as da Steam e relatos voluntários; telemetria continua inexistente até decisão do dono com política e consentimento.",
  ],
  updateTypes: [
    {
      id: "hotfix",
      namePt: "Hotfix de bloqueador",
      triggerPt: "P0 confirmado (não abre, perde save ou impede jogar) ou P1 que quebra progresso/recurso anunciado.",
      gatePt: "Correção mínima a partir do sha no ar, regressão do relato, beta, smoke pela Steam incluindo save da versão anterior abrindo, promoção e notas PT/EN.",
    },
    {
      id: "patch-correcoes",
      namePt: "Patch de correções",
      triggerPt: "Acúmulo triado de P2/P3 e problemas conhecidos reproduzíveis.",
      gatePt: "Lista fechada antes de buildar; sem correção provada na beta, o item não entra na nota pública.",
    },
    {
      id: "manutencao",
      namePt: "Atualização de manutenção",
      triggerPt: "Compatibilidade (Steamworks, Electron, Proton/Deck, sistema operacional) ou segurança de dependência.",
      gatePt: "Mesmo caminho da beta com smoke de boot, save/cloud, overlay e controle; mudança de requisito de sistema só declarada se medida.",
    },
    {
      id: "conteudo-novo",
      namePt: "Conteúdo novo (se um dia houver)",
      triggerPt: "Decisão expressa do dono depois do lançamento — não é compromisso assumido na venda.",
      gatePt: "Só anunciado com build jogável provada; preço, gratuidade e data são decisão do dono na época, nunca herdados deste plano.",
    },
    {
      id: "demo",
      namePt: "Demo pós-lançamento",
      triggerPt: "Manter a demo coerente com o jogo completo ou aposentá-la.",
      gatePt: "Demo atualizada segue os limites declarados e saves separados; aposentar exige aviso prévio na página, sem apagar save local do jogador.",
    },
  ],
  support: {
    channelsPt:
      "Hub da comunidade da Steam e contato de suporte da página (definido pelo dono no portal); nenhum canal é anunciado antes de existir e ter responsável.",
    intakePt: [
      "versão/canal do título da janela",
      "plataforma e hardware (PC ou Steam Deck/Proton)",
      "controle usado",
      "passo a passo e frequência do problema",
      "log apenas manual e voluntário: o jogador lê o arquivo mascarado e anexa se quiser",
    ],
    severities: [
      { id: "P0", definitionPt: "não abre, perde save ou impede jogar" },
      { id: "P1", definitionPt: "quebra progresso ou recurso anunciado" },
      { id: "P2", definitionPt: "contornável" },
      { id: "P3", definitionPt: "visual, texto ou sugestão" },
    ],
    privacyPt:
      "Nunca pedir senha, código de autenticação, pagamento ou documento. Save só com consentimento explícito, avisando que o nome do slot vai junto. O jogo não envia diagnóstico sozinho.",
    cadencePt: [
      "Primeiras 72 h: plantão e triagem contínua; hotfix só de bloqueador.",
      "Primeiras 2 semanas: revisão diária de avaliações/discussões e lista pública de problemas conhecidos atualizada.",
      "Depois: janela regular interna de revisão, sem cadência pública prometida; tempos de resposta são meta interna do dono conforme a equipe real, não SLA anunciado.",
    ],
  },
  savePolicy: {
    supportedSchema: SUPPORTED_SCHEMA,
    rulesPt: [
      "Versão nova lê save de versão pública anterior: migração acontece na leitura, com snapshot local pré-migração fora da nuvem e carimbo da versão nova na gravação seguinte.",
      "Schema do save só sobe junto de migração implementada, fixture de save antigo e teste provando a abertura; o teto SUPPORTED_SCHEMA em save-sync.cjs sobe no mesmo passo.",
      "Save gravado por versão mais nova nunca é sobrescrito por build antiga (teto anti-downgrade): a build antiga recusa gravar e orienta atualizar o jogo.",
      "Conflito de nuvem nunca é resolvido sozinho nem por relógio: linhagem por hash, escolha do jogador sem apagar candidatos e backups locais fora da sincronização.",
      "Rollback de depot não desfaz conquista/estatística já registrada e pode recusar save mais novo; por isso hotfix para frente é preferível quando save novo já existe.",
      "Beta/Playtest: quebra de save só com aviso prévio explícito aos testadores. Demo tem namespace separado e o save da demo não é lido pelo jogo completo — nenhuma importação é prometida.",
      "Exceção inevitável à compatibilidade exige aviso público antes da atualização, caminho de backup/exportação quando viável e nota de atualização declarando o impacto; silêncio não é opção.",
    ],
    releaseGatePt: [
      "save da versão pública anterior abre na candidata lançada pela Steam",
      "migração nova tem fixture antiga, snapshot pré-migração e teste",
      "conflito de Auto-Cloud e save-mais-novo continuam recusando perda silenciosa",
      "nota de atualização declara o estado dos saves sem prometer o não testado",
    ],
  },
  // Texto público candidato p/ o dono adaptar. Não publicar antes de
  // existir canal de suporte real e build pública.
  candidatePublicPt:
    "Atualizações serão anunciadas aqui quando estiverem prontas e testadas. Não prometemos conteúdo novo, DLC ou datas: o compromisso é corrigir problemas, manter o jogo funcionando e avisar com honestidade. Projetamos cada atualização para continuar lendo os saves das versões públicas anteriores; se uma mudança excepcional impedir isso, avisaremos antes e explicaremos o impacto.",
  candidatePublicEn:
    "Updates will be announced here when they are ready and tested. We do not promise new content, DLC or dates: the commitment is to fix problems, keep the game working and communicate honestly. Each update is designed to keep reading saves from previous public versions; if an exceptional change prevents that, we will say so beforehand and explain the impact.",
  ownerDecisions: [
    "canal de suporte e responsável real antes de anunciar qualquer canal",
    "equipe/plantão disponível nas primeiras 72 h e nas 2 primeiras semanas",
    "se haverá conteúdo novo algum dia — decisão futura, sem promessa na página",
    "manter ou aposentar a demo após o lançamento, com aviso se aposentar",
  ],
};

function allPostLaunchText(plan = POST_LAUNCH_PLAN) {
  return [
    plan.status,
    ...plan.principles,
    ...plan.updateTypes.flatMap((u) => [u.id, u.namePt, u.triggerPt, u.gatePt]),
    plan.support.channelsPt,
    ...plan.support.intakePt,
    ...plan.support.severities.flatMap((s) => [s.id, s.definitionPt]),
    plan.support.privacyPt,
    ...plan.support.cadencePt,
    ...plan.savePolicy.rulesPt,
    ...plan.savePolicy.releaseGatePt,
    plan.candidatePublicPt,
    plan.candidatePublicEn,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validatePostLaunchPlan(plan = POST_LAUNCH_PLAN) {
  const problems = [];
  for (const flag of [
    "contentPromise",
    "dlcPromise",
    "datePromise",
    "cadencePromise",
    "supportSlaPromise",
    "pricePromise",
  ]) {
    if (plan[flag] !== false) problems.push(`promessa indevida: ${flag}`);
  }
  const ids = plan.updateTypes.map((u) => u.id);
  for (const required of ["hotfix", "patch-correcoes", "manutencao", "conteudo-novo", "demo"]) {
    if (!ids.includes(required)) problems.push(`tipo de atualização ausente: ${required}`);
  }
  const severities = plan.support.severities.map((s) => s.id);
  if (severities.join(",") !== "P0,P1,P2,P3") problems.push("severidades devem ser P0..P3");
  if (
    plan.savePolicy.supportedSchema.container !== SUPPORTED_SCHEMA.container ||
    plan.savePolicy.supportedSchema.gameplay !== SUPPORTED_SCHEMA.gameplay
  ) {
    problems.push("schema da política diverge de save-sync.cjs");
  }
  const text = allPostLaunchText(plan);
  for (const required of [
    "branch beta",
    "anti-downgrade",
    "snapshot local pré-migração",
    "escolha do jogador",
    "aviso prévio explícito",
    "não é lido pelo jogo completo",
    "Nunca pedir senha",
    "não SLA anunciado",
  ]) {
    if (!text.includes(required)) problems.push(`política incompleta: ${required}`);
  }
  // Nenhuma data/preço/cadência pública pode nascer deste plano.
  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d/.test(text)) {
    problems.push("data ou preço inventado no plano");
  }
  if (!/Não prometemos conteúdo novo, DLC ou datas/.test(plan.candidatePublicPt)) {
    problems.push("texto público PT precisa negar promessa de conteúdo/DLC/data");
  }
  if (!/We do not promise new content, DLC or dates/.test(plan.candidatePublicEn)) {
    problems.push("texto público EN precisa negar promessa de conteúdo/DLC/data");
  }
  return problems;
}

function renderPostLaunchPlan(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "POST-LAUNCH UPDATE, SUPPORT AND SAVE POLICY — internal plan, no content/DLC/date/cadence/SLA promise."
      : "ATUALIZAÇÃO PÓS-LANÇAMENTO, SUPORTE E POLÍTICA DE SAVE — plano interno, sem promessa de conteúdo/DLC/data/cadência/SLA.",
    "",
    en
      ? "Updates are announced only after a build is proven on the beta branch. Save policy derives from save-sync.cjs: migration with a pre-migration local snapshot, anti-downgrade ceiling and player choice on cloud conflicts."
      : "Atualização só é anunciada depois de build provada na branch beta. A política de save deriva de save-sync.cjs: migração com snapshot local pré-migração, teto anti-downgrade e escolha do jogador em conflito de nuvem.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...POST_LAUNCH_PLAN.principles.map((item) => `- ${item}`),
    "",
    en ? "## Update types and gates" : "## Tipos de atualização e gates",
    "",
  ];
  for (const update of POST_LAUNCH_PLAN.updateTypes) {
    lines.push(
      `- [ ] ${update.namePt} (${update.id})`,
      `  ${en ? "Trigger" : "Gatilho"}: ${update.triggerPt}`,
      `  Gate: ${update.gatePt}`,
    );
  }
  lines.push(
    "",
    en ? "## Support" : "## Suporte",
    "",
    POST_LAUNCH_PLAN.support.channelsPt,
    "",
    ...POST_LAUNCH_PLAN.support.intakePt.map((item) => `- [ ] pedir: ${item}`),
    ...POST_LAUNCH_PLAN.support.severities.map(
      (s) => `- ${s.id}: ${s.definitionPt}`,
    ),
    "",
    POST_LAUNCH_PLAN.support.privacyPt,
    "",
    ...POST_LAUNCH_PLAN.support.cadencePt.map((item) => `- ${item}`),
    "",
    en ? "## Save compatibility policy" : "## Política de compatibilidade de save",
    "",
    `${en ? "Supported schema" : "Schema suportado"}: container ${SUPPORTED_SCHEMA.container}, gameplay ${SUPPORTED_SCHEMA.gameplay} (save-sync.cjs).`,
    "",
    ...POST_LAUNCH_PLAN.savePolicy.rulesPt.map((item) => `- ${item}`),
    "",
    en ? "### Release gate" : "### Gate de publicação",
    "",
    ...POST_LAUNCH_PLAN.savePolicy.releaseGatePt.map((item) => `- [ ] ${item}`),
    "",
    en ? "## Candidate public wording" : "## Texto público candidato",
    "",
    en ? POST_LAUNCH_PLAN.candidatePublicEn : POST_LAUNCH_PLAN.candidatePublicPt,
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...POST_LAUNCH_PLAN.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  POST_LAUNCH_PLAN,
  allPostLaunchText,
  renderPostLaunchPlan,
  validatePostLaunchPlan,
};
