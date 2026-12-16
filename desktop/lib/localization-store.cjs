"use strict";

// Localização declarada na loja a partir do estado real PT/EN
// (rodada 35, frente 7).
//
// Preparo interno, não publicação: a página ainda não está no ar e
// o modo construção segue atrás de opção dev. PT-BR é o idioma
// completo do jogo. EN existe e é escolhível nas configurações:
// casca, HUD, painéis, objetivos, códice (51 verbetes, corpo
// incluído), diário (19 entradas, corpo incluído) e nomes dos
// 162 grupos de animais já estão em EN na build. A tabela de idiomas do portal
// não tem caixa de "parcial": marcar inglês na interface afirmaria
// interface inglesa completa, o que a build não prova. Por isso a
// declaração candidata lista só português brasileiro na interface
// e descreve o EN no texto, até QA de localização e a tela de
// erro do shell fecharem. Página da loja,
// conquistas e ações Steam Input em EN prontos fora do jogo não
// autorizam marcar inglês do jogo. Não há dublagem em idioma
// nenhum nesta build: "áudio completo" nunca se marca, e legenda
// de som essencial não é legenda de diálogo.

const LOCALIZATION_STORE = {
  status: "declaracao-preparada-nao-publicada",
  pageLive: false,
  publishable: false,
  englishInterfaceClaim: false,
  englishFullAudioClaim: false,
  englishSubtitlesClaim: false,
  portugueseFullAudioClaim: false,
  portugueseSubtitlesClaim: false,
  otherLanguagesClaim: false,
  voiceActingClaim: false,
  principles: [
    "PT-BR é o idioma completo e o padrão; é o único candidato a marcar na interface da tabela de idiomas do portal.",
    "EN ainda não se marca como inglês na interface: falta QA de localização e a tela de erro do shell segue em PT-BR.",
    "O estado do EN vai descrito no texto da página, com o que falta nomeado, para quem lê em inglês decidir sabendo.",
    "Página da loja, conquistas e ações Steam Input em EN são material fora do jogo: não autorizam declarar inglês do jogo.",
    "Sem dublagem em idioma nenhum nesta build: áudio completo nunca se marca, e legenda de som essencial não vira legenda de diálogo.",
    "Nenhum outro idioma é declarado: só PT-BR e EN existem; idioma futuro entra na tabela quando estiver na build.",
  ],
  // Texto candidato p/ a seção de idiomas da loja, p/ o dono
  // adaptar só contra a build final publicada. O que falta em EN
  // faz parte do texto, não é nota de rodapé opcional.
  candidateWording: {
    pt: "Idiomas: português brasileiro completo na interface. O inglês já pode ser escolhido nas configurações: menus, HUD, painéis, objetivos, códice (51 verbetes), diário da família (19 entradas) e nomes dos grupos de animais estão em inglês; a tela de erro do shell desktop ainda está em português brasileiro. Não há dublagem em nenhum idioma nesta build; as legendas existentes são de som essencial, em português e inglês.",
    en: "Languages: Brazilian Portuguese is complete in the interface. English can already be selected in settings: menus, HUD, panels, objectives, the codex (51 entries), the family journal (19 entries) and the animal group names are in English; the desktop shell error screen is still in Brazilian Portuguese. There is no voice acting in any language in this build; the captions that exist are essential sound captions, in Portuguese and English.",
  },
  // Tabela de idiomas do portal (interface / áudio completo /
  // legendas), como candidata: marcar só o que a build prova.
  steamLanguageTable: [
    {
      id: "pt-BR",
      labelPt: "Português (Brasil)",
      labelEn: "Brazilian Portuguese",
      interface: {
        mark: true,
        notePt: "idioma completo e padrão do jogo; marcar quando a página e a build existirem",
      },
      fullAudio: {
        mark: false,
        notePt: "sem dublagem nesta build; áudio procedural é essencial com legenda, ambiente contínuo, lira diegética rara e chamadas curtas sem palavras",
      },
      subtitles: {
        mark: false,
        notePt: "texto do jogo em PT-BR é interface; legenda existente é de som essencial, não de diálogo",
      },
    },
    {
      id: "en-US",
      labelPt: "Inglês (EUA)",
      labelEn: "English (US)",
      interface: {
        mark: false,
        notePt: "casca/HUD/painéis/objetivos/códice/diário/nomes em EN na build; marcar só após QA de localização e tela de erro do shell traduzida",
      },
      fullAudio: {
        mark: false,
        notePt: "sem dublagem em idioma nenhum nesta build",
      },
      subtitles: {
        mark: false,
        notePt: "legenda de som essencial em EN existe, mas não é legenda de diálogo; não marcar",
      },
    },
  ],
  areas: [
    {
      id: "pt-br-jogo-completo",
      state: "completo",
      labelPt: "PT-BR no jogo inteiro",
      labelEn: "Brazilian Portuguese across the whole game",
      evidencePt: "idioma padrão (DEFAULT_LOCALE pt-BR) cobrindo casca, HUD, painéis, códice de 51 verbetes, diário de 19 entradas e objetivos do núcleo",
      limitationPt: "completo não quer dizer revisado por tradutor profissional nem dublagem: não há voz gravada nesta build",
    },
    {
      id: "en-casca-hud-paineis",
      state: "parcial",
      labelPt: "EN na casca, HUD, painéis, objetivos, códice, diário e nomes",
      labelEn: "English in the shell, HUD, panels, objectives, codex, journal and names",
      evidencePt: "strings em paridade PT/EN (src/ui/i18n.ts) cobrindo loading, título, HUD, pausa, configurações, ordens, viagem, rondas, obra, estoque, planta, embarque, conquistas, remapeamento, escolha de save, créditos e legendas; objetivos, códice de 51 verbetes com corpo, diário de 19 entradas com corpo e nomes EN dos 162 grupos ligados na exibição",
      limitationPt: "ainda não autoriza marcar inglês na interface do portal: falta QA de localização e a tela de erro do shell segue em PT-BR",
    },
    {
      id: "en-codice-diario-objetivos",
      state: "parcial",
      labelPt: "Códice, diário e objetivos em EN",
      labelEn: "Codex, journal and objectives in English",
      evidencePt: "51 verbetes com título/referência/nota/corpo EN, 19 entradas do diário com título/data/referência/corpo EN e objetivo vigente localizado por id estável; busca EN só após desbloquear",
      limitationPt: "tradução sem revisão profissional declarada; camadas T/I/R/E e referências mantidas, QA de localização ainda pendente",
    },
    {
      id: "en-paineis-restantes",
      state: "parcial",
      labelPt: "Painéis restantes em EN",
      labelEn: "Remaining panels in English",
      evidencePt: "conquistas/estatísticas, remapeamento de controles, escolha de versão de save, toast de verbete novo e recusas localizados",
      limitationPt: "QA de localização em hardware/Deck ainda pendente antes de listar inglês",
    },
    {
      id: "en-nomes-grupos-mundo",
      state: "parcial",
      labelPt: "Nomes dos 162 grupos de animais em EN",
      labelEn: "Names of the 162 animal groups in English",
      evidencePt: "nomes EN dos 162 grupos ligados no HUD de embarque, planta da arca e grupo em observação das rondas",
      limitationPt: "nome comum traduzido termo a termo, sem prometer taxonomia que o jogo não afirma",
    },
    {
      id: "en-shell-desktop-erros",
      state: "pt-apenas",
      labelPt: "Shell desktop e tela de erro em PT-BR",
      labelEn: "Desktop shell and error screen in Brazilian Portuguese",
      evidencePt: "tela de erro amigável e mensagens do shell em PT (desktop/lib/diagnostics.cjs, main.cjs)",
      limitationPt: "jogador em EN que cair na tela de erro lê português; traduzir junto da casca antes de listar inglês",
    },
    {
      id: "en-pagina-conquistas-acoes",
      state: "en-pronto-fora-do-jogo",
      labelPt: "Página, conquistas e ações Steam Input em EN prontos",
      labelEn: "Store page, achievements and Steam Input actions ready in English",
      evidencePt: "página EN completa (desktop/lib/store-page-en.cjs), 32 conquistas + 10 estatísticas com nome/descrição PT/EN e 24 ações Steam Input com título PT/EN",
      limitationPt: "material fora do jogo não prova interface inglesa; não autoriza marcar inglês do jogo na tabela",
    },
    {
      id: "dublagem-qualquer-idioma",
      state: "nao-existe",
      labelPt: "Dublagem em qualquer idioma",
      labelEn: "Voice acting in any language",
      evidencePt: "áudio procedural de essencial/ambiente/lira diegética rara/chamadas curtas sem palavras, tudo sintetizado sem asset de voz; chamada curta não é dublagem",
      limitationPt: "áudio completo nunca se marca nesta build, em PT nem em EN",
    },
    {
      id: "outros-idiomas",
      state: "nao-existe",
      labelPt: "Outros idiomas além de PT-BR e EN",
      labelEn: "Languages beyond Brazilian Portuguese and English",
      evidencePt: "só pt-BR e en-US existem no seletor (LOCALES em src/ui/i18n.ts); valor desconhecido volta ao padrão PT",
      limitationPt: "nenhum outro idioma é declarado nem prometido; entra na tabela quando estiver na build",
    },
  ],
  gatesPt: [
    "Marcar português brasileiro na interface só quando página e build existirem, reconfirmando contra a build final publicada.",
    "Marcar inglês na interface só com QA de localização feito e tela de erro do shell traduzida; antes disso, EN vai só descrito no texto.",
    "Nunca marcar áudio completo sem dublagem na build, nem legendas por causa de legenda de som essencial.",
    "Se EN fechar ou outro idioma entrar, atualizar esta fonte, o texto da página e a tabela na mesma build — nunca antes.",
    "Tradução mantém camadas T/I/R/E, referências no formato do idioma e termos do glossário; camada nunca fica mais forte ao traduzir.",
  ],
  knownBlockersPt: [
    "página ainda fora do ar e modo construção atrás de opção dev até prova visual/FPS em GPU real",
    "QA de localização pendente (revisão em build/hardware) antes de listar inglês",
    "tela de erro do shell desktop ainda só em PT-BR",
    "sem dublagem em idioma nenhum; legenda existente é de som essencial, não de diálogo",
  ],
  ownerDecisions: [
    "texto final da seção de idiomas no portal, adaptado do candidato contra a build publicada",
    "se a página nasce listando só PT-BR com EN descrito, ou espera QA de localização e shell para listar inglês",
    "nome do jogo em EN, sem inventar título de produto nem arriscar colisão de marca",
    "se outros idiomas entram no escopo futuro e em que ordem",
  ],
};

function allLocalizationStoreText(plan = LOCALIZATION_STORE) {
  return [
    plan.status,
    ...plan.principles,
    plan.candidateWording.pt,
    plan.candidateWording.en,
    ...plan.steamLanguageTable.flatMap((row) => [
      row.id, row.labelPt, row.labelEn,
      row.interface.notePt, row.fullAudio.notePt, row.subtitles.notePt,
    ]),
    ...plan.areas.flatMap((a) => [
      a.id, a.state, a.labelPt, a.labelEn, a.evidencePt, a.limitationPt,
    ]),
    ...plan.gatesPt,
    ...plan.knownBlockersPt,
    ...plan.ownerDecisions,
  ].join("\n");
}

function validateLocalizationStore(plan = LOCALIZATION_STORE) {
  const problems = [];
  for (const flag of [
    "pageLive",
    "publishable",
    "englishInterfaceClaim",
    "englishFullAudioClaim",
    "englishSubtitlesClaim",
    "portugueseFullAudioClaim",
    "portugueseSubtitlesClaim",
    "otherLanguagesClaim",
    "voiceActingClaim",
  ]) {
    if (plan[flag] !== false) problems.push(`estado indevido: ${flag}`);
  }
  // Tabela do portal: só PT-BR na interface é candidato; EN
  // parcial, áudio completo e legendas nunca se marcam hoje.
  const byLang = Object.fromEntries(
    plan.steamLanguageTable.map((row) => [row.id, row]),
  );
  if (!byLang["pt-BR"] || byLang["pt-BR"].interface.mark !== true) {
    problems.push("PT-BR deveria ser o único candidato na interface");
  }
  for (const row of plan.steamLanguageTable) {
    if (row.id !== "pt-BR" && row.interface.mark) {
      problems.push(`interface marcada sem prova: ${row.id}`);
    }
    if (row.fullAudio.mark) problems.push(`áudio completo marcado: ${row.id}`);
    if (row.subtitles.mark) problems.push(`legendas marcadas: ${row.id}`);
    for (const column of ["interface", "fullAudio", "subtitles"]) {
      if (!row[column].notePt) {
        problems.push(`célula sem nota: ${row.id}/${column}`);
      }
    }
  }
  const ids = plan.areas.map((a) => a.id);
  if (new Set(ids).size !== ids.length) problems.push("ids de área duplicados");
  for (const required of [
    "pt-br-jogo-completo",
    "en-casca-hud-paineis",
    "en-codice-diario-objetivos",
    "en-paineis-restantes",
    "en-pagina-conquistas-acoes",
    "dublagem-qualquer-idioma",
    "outros-idiomas",
  ]) {
    if (!ids.includes(required)) problems.push(`área ausente: ${required}`);
  }
  const validStates = new Set([
    "completo",
    "parcial",
    "pt-apenas",
    "en-pronto-fora-do-jogo",
    "nao-existe",
  ]);
  for (const area of plan.areas) {
    if (!validStates.has(area.state)) {
      problems.push(`estado inválido em ${area.id}: ${area.state}`);
    }
    if (!area.evidencePt || !area.limitationPt) {
      problems.push(`área sem evidência/limitação: ${area.id}`);
    }
  }
  const candidate = `${plan.candidateWording.pt}\n${plan.candidateWording.en}`;
  for (const required of [
    "português brasileiro completo na interface",
    "inglês já pode ser escolhido nas configurações",
    "51 verbetes",
    "19 entradas",
    "Não há dublagem em nenhum idioma",
    "Brazilian Portuguese is complete in the interface",
    "English can already be selected in settings",
    "51 entries",
    "19 entries",
    "no voice acting in any language",
  ]) {
    if (!candidate.includes(required)) {
      problems.push(`texto candidato incompleto: ${required}`);
    }
  }
  // Promessa indevida é proibida no candidato: EN completo ou
  // dublagem afirmados derrubam a declaração.
  if (/inglês completo|english (is )?complete|fully localized in english|dublagem (completa|em português|em inglês)|full voice acting/i.test(candidate)) {
    problems.push("promessa indevida de idioma no texto candidato");
  }
  const text = allLocalizationStoreText(plan);
  if (/\bship\b/i.test(text)) problems.push("glossário violado: ship");
  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) {
    problems.push("data, preço, URL, App ID ou contato inventado na declaração");
  }
  return problems;
}

function renderLocalizationStore(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "STORE LANGUAGE DECLARATION — preparation only, page not live, Brazilian Portuguese complete, English in the build but not listed as interface language until localization QA and shell."
      : "DECLARAÇÃO DE IDIOMAS DA LOJA — só preparo, página fora do ar, português brasileiro completo, inglês na build sem marcar na interface até QA de localização e shell.",
    "",
    en ? "## Principles" : "## Princípios",
    "",
    ...LOCALIZATION_STORE.principles.map((item) => `- ${item}`),
    "",
    en
      ? "## Candidate store wording (owner adapts against the published build)"
      : "## Texto candidato da loja (dono adapta contra a build publicada)",
    "",
    en ? LOCALIZATION_STORE.candidateWording.en : LOCALIZATION_STORE.candidateWording.pt,
    "",
    en
      ? "## Portal language table (candidate marks only)"
      : "## Tabela de idiomas do portal (só marcas candidatas)",
    "",
  ];
  for (const row of LOCALIZATION_STORE.steamLanguageTable) {
    const mark = (cell) => (cell.mark ? "[x]" : "[ ]");
    lines.push(
      `- ${en ? row.labelEn : row.labelPt} (${row.id})`,
      `  ${mark(row.interface)} ${en ? "Interface" : "Interface"}: ${row.interface.notePt}`,
      `  ${mark(row.fullAudio)} ${en ? "Full audio" : "Áudio completo"}: ${row.fullAudio.notePt}`,
      `  ${mark(row.subtitles)} ${en ? "Subtitles" : "Legendas"}: ${row.subtitles.notePt}`,
    );
  }
  lines.push(
    "",
    en ? "## Language state by area" : "## Estado de idioma por área",
    "",
  );
  for (const area of LOCALIZATION_STORE.areas) {
    lines.push(
      `- [${area.state}] ${en ? area.labelEn : area.labelPt}`,
      `  ${en ? "Evidence (PT)" : "Evidência"}: ${area.evidencePt}`,
      `  ${en ? "Limitation (PT)" : "Limitação"}: ${area.limitationPt}`,
    );
  }
  lines.push(
    "",
    en ? "## Gates before marking anything in the portal" : "## Gates antes de marcar qualquer coisa no portal",
    "",
    ...LOCALIZATION_STORE.gatesPt.map((item) => `- [ ] GATE ${item}`),
    "",
    en ? "## Known blockers today" : "## Bloqueios conhecidos hoje",
    "",
    ...LOCALIZATION_STORE.knownBlockersPt.map((item) => `- ${item}`),
    "",
    en ? "## Owner decisions" : "## Decisões do dono",
    "",
    ...LOCALIZATION_STORE.ownerDecisions.map((item) => `- [ ] ${item}`),
  );
  return lines.join("\n") + "\n";
}

module.exports = {
  LOCALIZATION_STORE,
  allLocalizationStoreText,
  renderLocalizationStore,
  validateLocalizationStore,
};
