"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  CATEGORIES,
  DEVICES,
  FPS_SCENES,
  FPS_TARGETS,
  hardwareTestPlan,
  renderHardwareTestPlan,
} = require("../lib/hardware-test-plan.cjs");

test("roteiro cobre PC e Deck nas frentes pedidas", () => {
  const plan = hardwareTestPlan();
  const ids = plan.steps.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, "ids únicos");
  for (const device of DEVICES) {
    const mine = plan.steps.filter((s) => s.device === device);
    assert.ok(mine.length >= 5, device);
    for (const category of ["fps", "overlay", "suspensao", "controle", "capturas", "audio", "visual"]) {
      assert.ok(
        mine.some((s) => s.category === category),
        `${device} sem passo de ${category}`,
      );
    }
  }
  for (const step of plan.steps) {
    assert.ok(CATEGORIES.includes(step.category), step.id);
    assert.ok(step.steps.length >= 3, step.id);
    assert.ok(step.record.length >= 2, step.id);
  }
});

test("nenhum resultado declarado: tudo a-executar, sem selo", () => {
  const plan = hardwareTestPlan();
  assert.equal(plan.status, "a-executar");
  assert.equal(plan.resultDeclared, false);
  assert.equal(plan.verifiedClaimAllowed, false);
  for (const step of plan.steps) assert.equal(step.status, "a-executar", step.id);
  const folha = renderHardwareTestPlan();
  assert.doesNotMatch(folha, /Deck Verified|Verificado no Deck|Steam Deck Verified/);
  assert.match(folha, /Nada aqui é\s*\n?resultado/);
  // Folha nasce em branco: caixas desmarcadas e campos por preencher.
  assert.doesNotMatch(folha, /- \[x\]/);
  assert.match(folha, /Resultado: \[ \] passou {2}\[ \] falhou {2}\[ \] bloqueado/);
});

test("FPS tem cena, resolução, qualidade e meta só proposta", () => {
  assert.equal(FPS_SCENES.length, 4);
  // Pico da viagem é condicional (slot/modo dev), nunca cena prometida.
  assert.match(FPS_SCENES.find((s) => s.id === "viagem-interior").how, /condicional/);
  assert.equal(FPS_TARGETS.pc.resolution, "1920x1080");
  assert.equal(FPS_TARGETS.deck.resolution, "1280x800");
  for (const target of Object.values(FPS_TARGETS)) {
    assert.match(target.note, /meta proposta/);
    assert.ok(target.targetFps > 0);
  }
  const folha = renderHardwareTestPlan();
  assert.match(folha, /não promessa/);
  assert.match(folha, /bateria/);
});

test("overlay/conquista/nuvem exigem App ID; suspensão usa slot de teste", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-steam-overlay", "pc-steam-conquista-cloud"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.match(step.requires, /App ID/, id);
  }
  const folha = renderHardwareTestPlan();
  assert.match(folha, /não improvisar steam_appid\.txt/);
  assert.match(folha, /slot de teste, nunca na partida principal/);
  // Suspensão curta e longa no Deck; captura de loja é do PC.
  const deckSusp = plan.steps.find((s) => s.id === "deck-suspensao");
  assert.match(deckSusp.steps.join(" "), /1 minuto/);
  assert.match(deckSusp.steps.join(" "), /30\+ minutos/);
  assert.match(folha, /screenshot de loja continua 1920x1080 do PC/);
  // Privacidade: folha nunca pede segredo/identificador.
  assert.match(folha, /Nunca anotar senha, código Steam Guard, SteamID/);
});

test("áudio e qualidade adaptativa têm passo próprio, sem declarar resultado", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-audio", "deck-audio"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "audio", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /estalo/, id);
  }
  const adapt = plan.steps.find((s) => s.id === "pc-qualidade-adaptativa");
  assert.match(adapt.steps.join(" "), /sem cortar conteúdo/);
  assert.match(adapt.steps.join(" "), /não foi exercitado/);
  const folha = renderHardwareTestPlan();
  assert.match(folha, /Áudio procedural audível/);
  assert.match(folha, /Qualidade adaptativa/);
});

test("sessão longa no PC e visual dos 162 no Deck, sem declarar resultado", () => {
  const plan = hardwareTestPlan();
  const longa = plan.steps.find((s) => s.id === "pc-sessao-longa");
  assert.equal(longa.device, "pc");
  assert.equal(longa.status, "a-executar");
  assert.match(longa.steps.join(" "), /45-60 minutos/);
  assert.match(longa.record.join(" "), /memória/);
  const deckVisual = plan.steps.find((s) => s.id === "deck-visual-162");
  assert.equal(deckVisual.device, "deck");
  assert.equal(deckVisual.category, "visual");
  assert.equal(deckVisual.status, "a-executar");
  assert.match(deckVisual.steps.join(" "), /1280x800|tela pequena/);
  assert.match(renderHardwareTestPlan(), /Sessão longa/);
  // Animais temporários (dono, 2026-12-16): prova visual no PC e
  // no Deck é legibilidade/envelope, nunca aprovação de arte
  // final nem captura de loja/press como arte final.
  for (const id of ["pc-visual-162", "deck-visual-162"]) {
    const visual = plan.steps.find((s) => s.id === id);
    assert.equal(visual.category, "visual", id);
    assert.equal(visual.status, "a-executar", id);
    assert.match(visual.title, /temporários/, id);
    assert.doesNotMatch(visual.title, /definitivos/, id);
    assert.match(visual.steps.join(" "), /animais atuais são temporários/, id);
    assert.match(visual.steps.join(" "), /não aprovação de arte final/, id);
    assert.match(visual.steps.join(" "), /não vai para loja\/press como arte final/, id);
  }
  // Identidade da build (2026-12-16): FPS/visual só valem com a
  // build identificada — jogável sem enxugar × enxugada opt-in
  // que passou no smoke de produção; sem isso o número não
  // compara quando os plugins lean/shorten voltarem.
  for (const id of ["pc-fps", "deck-fps-bateria", "pc-visual-162", "deck-visual-162"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /QA_BUILD_SEM_ENXUGAR=1/, id);
    assert.match(step.steps.join(" "), /npm run build/, id);
    assert.match(step.steps.join(" "), /smoke de produção/, id);
    assert.match(step.record.join(" "), /build (medida|olhada) \((sem enxugar × enxugada|enxugada padrão smoke-verde × sem enxugar diagnóstico)/, id);
  }
  // Cena visível (2026-12-16): o smoke reprova cena preta por
  // brilho e cena plana por desvio central; a prova visual em
  // hardware anota os dois números da build olhada — sem eles,
  // legibilidade em GPU real/Deck não prova cena visível.
  for (const id of ["pc-visual-162", "deck-visual-162"]) {
    const visual = plan.steps.find((s) => s.id === id);
    assert.match(visual.steps.join(" "), /brilho, desvio central e 404=0 do smoke/, id);
    assert.match(visual.steps.join(" "), /cena preta \(brilho no piso\), plana \(desvio no piso\)/, id);
    assert.match(visual.record.join(" "), /brilho\/desvio\/404=0 do smoke/, id);
  }
  // Smoke completo na folha (2026-12-16): brilho+desvio+404
  // nomeado valem p/ FPS e capturas também, não só visual — FPS
  // sobre cena preta/plana ou sem GLB (404) mede cena ausente, e
  // captura dessa build não prova a build de loja. Visual ganha
  // o 404 que faltava ao lado de brilho/desvio.
  for (const id of ["pc-fps", "deck-fps-bateria", "pc-capturas",
    "deck-capturas", "pc-visual-162", "deck-visual-162"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.match(step.steps.join(" "), /brilho, desvio central e 404=0 do smoke/, id);
    assert.match(step.steps.join(" "), /nenhum asset ausente nomeado/, id);
    assert.match(step.record.join(" "), /brilho\/desvio\/404=0 do smoke/, id);
  }
  // Smoke completo nas demais medições (2026-12-16): qualidade
  // adaptativa, sessão longa, energia/bateria e carregamento
  // frio×quente também medem FPS/tempo sobre a cena — sem
  // brilho/desvio/404=0 anotados, degrau de qualidade, FPS de
  // bateria e tempo de carga sobre cena preta/plana ou sem GLB
  // mediriam cena ausente, igual ao FPS. O registro ainda dizia
  // "sem enxugar × enxugada" (formato anterior à enxugada padrão
  // smoke-verde) e não pedia os números do smoke.
  for (const id of ["pc-qualidade-adaptativa", "pc-sessao-longa",
    "pc-energia-bateria", "pc-carregamento-frio",
    "deck-energia-bateria", "deck-carregamento-frio"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /brilho, desvio central e 404=0 do smoke/, id);
    assert.match(step.steps.join(" "), /nenhum asset ausente nomeado/, id);
    assert.match(step.record.join(" "), /build medida \(enxugada padrão smoke-verde × sem enxugar diagnóstico, data, JS embarcado, brilho\/desvio\/404=0 do smoke\)/, id);
  }
  // Capturas PC/Deck (2026-12-16): mesma trava dos animais
  // temporários — interior/recinto capturado prova cena, nunca
  // arte final de loja/press; PC também identifica a build.
  for (const id of ["pc-capturas", "deck-capturas"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "capturas", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /animais atuais são temporários/, id);
    assert.match(step.steps.join(" "), /não vai para loja\/press como arte final/, id);
  }
  const pcCap = plan.steps.find((s) => s.id === "pc-capturas");
  // Painéis de ação (ordens/estoque/obra/viagem) só existem no modo
  // construção (opção dev); no padrão exploração da arca finalizada
  // eles não aparecem — captura de ordens sem declarar o modo viraria
  // cena de loja de um modo que o jogador não recebe por padrão.
  assert.match(pcCap.steps.join(" "), /ordens só no modo construção/);
  assert.match(pcCap.steps.join(" "), /exploração da arca finalizada/);
  assert.match(pcCap.steps.join(" "), /QA_BUILD_SEM_ENXUGAR=1/);
  assert.match(pcCap.steps.join(" "), /npm run build/);
  assert.match(pcCap.record.join(" "), /build capturada \(enxugada padrão smoke-verde × sem enxugar diagnóstico/);
  // Medição sem build identificada não compara (2026-12-16): vale
  // também p/ qualidade adaptativa, sessão longa, energia/bateria,
  // carregamento frio e capturas do Deck — não só FPS/visual/PC.
  for (const id of ["pc-qualidade-adaptativa", "pc-sessao-longa",
    "pc-energia-bateria", "pc-carregamento-frio", "deck-capturas",
    "deck-energia-bateria", "deck-carregamento-frio"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /identificar a build/, id);
    assert.match(step.steps.join(" "), /QA_BUILD_SEM_ENXUGAR=1/, id);
    assert.match(step.steps.join(" "), /npm run build/, id);
    assert.match(step.steps.join(" "), /smoke de produção/, id);
    assert.match(step.record.join(" "), /build (medida|capturada) \((sem enxugar × enxugada|enxugada padrão smoke-verde × sem enxugar diagnóstico)/, id);
  }
  // Build identificada nas provas de tela/FPS posteriores
  // (2026-12-16): localização, acessibilidade, HDR/cor, gravação,
  // taxa de atualização, download em 2º plano e transmissão julgam
  // texto/cor/FPS da build olhada — sem identificar enxugada
  // padrão smoke-verde × sem enxugar diagnóstico (data, JS e
  // brilho/desvio/404=0 do smoke), o resultado não compara entre
  // variantes nem prova a build de entrega.
  for (const id of ["pc-localizacao-en", "pc-acessibilidade",
    "pc-hdr-cor", "pc-gravacao-video", "pc-taxa-atualizacao",
    "pc-download-segundo-plano", "pc-transmissao-steam",
    "deck-localizacao-en", "deck-acessibilidade", "deck-hdr-brilho",
    "deck-gravacao-clipe", "deck-taxa-atualizacao",
    "deck-download-segundo-plano", "deck-transmissao-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /identificar a build medida na folha: enxugada padrão \(npm run build\) que passou no smoke de produção ou sem enxugar diagnóstico \(QA_BUILD_SEM_ENXUGAR=1\), com data e JS embarcado/, id);
    assert.match(step.steps.join(" "), /brilho, desvio central e 404=0 do smoke/, id);
    assert.match(step.record.join(" "), /build medida \(enxugada padrão smoke-verde × sem enxugar diagnóstico, data, JS embarcado, brilho\/desvio\/404=0 do smoke\)/, id);
  }
});

test("QA de localização EN tem passo no PC e no Deck, sem listar inglês", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-localizacao-en", "deck-localizacao-en"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "localizacao", id);
    assert.equal(step.status, "a-executar", id);
    // Shell em PT-BR bloqueia listar inglês mesmo com o resto verde.
    assert.match(step.steps.join(" "), /tela de erro do shell/, id);
    assert.match(step.steps.join(" "), /PT/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-localizacao-en");
  // Ordens/estoque/viagem em EN só se conferem no modo construção;
  // fora dele (exploração padrão) os painéis de ação não existem e
  // o executor marcaria falha falsa procurando painel inexistente.
  assert.match(pc.steps.join(" "), /ordens, estoque e viagem só no modo construção/);
  assert.match(pc.steps.join(" "), /exploração da arca finalizada/);
  assert.match(pc.steps.join(" "), /ark nunca ship/);
  assert.match(renderHardwareTestPlan(), /QA de localização EN/);
});

test("acessibilidade tem passo no PC e no Deck, sem declarar o que não existe", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-acessibilidade", "deck-acessibilidade"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "acessibilidade", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /contraste alto/, id);
    assert.match(step.steps.join(" "), /legendas de som essencial/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-acessibilidade");
  // Limites honestos: sem daltonismo, sem leitor de tela, câmera sem redução.
  assert.match(pc.steps.join(" "), /não é modo daltonismo/);
  assert.match(pc.steps.join(" "), /sem leitor de tela completo/);
  assert.match(pc.steps.join(" "), /85%/);
  assert.match(renderHardwareTestPlan(), /Acessibilidade da interface/);
});

test("save local tem passo no PC e no Deck, sem forçar corrupção nem declarar nuvem", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-save-local", "deck-save-local"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "save", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slots nomeados/, id);
    assert.match(step.steps.join(" "), /cancelar preserva/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-save-local");
  // Dono não corrompe save na mão: backup/conflito só se a tela aparecer.
  assert.match(pc.steps.join(" "), /sem forçar corrupção/);
  const deck = plan.steps.find((s) => s.id === "deck-save-local");
  assert.match(deck.steps.join(" "), /não declarar nuvem/);
  assert.match(renderHardwareTestPlan(), /Save local sem Steam/);
});

test("offline tem passo no PC e no Deck, sem declarar nuvem/conquista sem App ID", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-offline", "deck-offline"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "offline", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /sem (internet|login)|modo avião/, id);
    // Sem App ID, offline prova só o local: nuvem/conquista bloqueadas.
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /não declarar/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-offline");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(renderHardwareTestPlan(), /Jogar sem internet/);
});

test("atualização de build tem passo no PC e no Deck, sem declarar Steam sem App ID", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-atualizacao", "deck-atualizacao"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "atualizacao", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /ajustes/, id);
    // Troca manual local não prova atualização/branch pela Steam.
    assert.match(step.steps.join(" "), /exige App ID|exigem App ID/, id);
    assert.match(step.steps.join(" "), /não declarar/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-atualizacao");
  // Dono não testa downgrade sobre o slot: regra anti-downgrade é da equipe.
  assert.match(pc.steps.join(" "), /não voltar para a build antiga/);
  const deck = plan.steps.find((s) => s.id === "deck-atualizacao");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(renderHardwareTestPlan(), /Trocar a build por uma mais nova/);
});

test("tela tem passo no PC e no Deck, sem declarar ultrawide/dockado antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-tela-escala", "deck-tela-externa"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "tela", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /sem corte/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    // Suporte não declarado antes da prova em hardware.
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-tela-escala");
  assert.match(pc.steps.join(" "), /125%/);
  assert.match(pc.steps.join(" "), /clique do mouse acerta/);
  const deck = plan.steps.find((s) => s.id === "deck-tela-externa");
  assert.match(deck.steps.join(" "), /1280x800/);
  assert.match(deck.steps.join(" "), /suspender pelo power dockado/);
  assert.match(renderHardwareTestPlan(), /Deck dockado/);
});

test("instalação tem passo no PC e no Deck, sem declarar assinatura/cartão antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-instalacao-caminho", "deck-instalacao-midia"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "instalacao", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste|partida principal/, id);
    // Suporte não declarado antes da prova em hardware.
    assert.match(step.steps.join(" "), /não é declarad[ao] antes desta prova/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-instalacao-caminho");
  assert.match(pc.steps.join(" "), /espaço e acento/);
  assert.match(pc.steps.join(" "), /sem 'executar como administrador'/);
  // Dono não desativa proteção p/ passar no SmartScreen/antivírus.
  assert.match(pc.steps.join(" "), /não desativar a proteção/);
  const deck = plan.steps.find((s) => s.id === "deck-instalacao-midia");
  assert.match(deck.steps.join(" "), /microSD/);
  assert.match(deck.steps.join(" "), /marcar bloqueado/);
  assert.match(deck.steps.join(" "), /exige App ID/);
  assert.match(renderHardwareTestPlan(), /Pasta com espaço\/acento/);
});

test("suporte tem passo no PC e no Deck, sem envio automático nem dado pessoal", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-suporte-log", "deck-suporte-log"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "suporte", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /arca\.log/, id);
    assert.match(step.steps.join(" "), /mascaramento/, id);
    // Log é local e manual: nada de telemetria/upload, save só com consentimento.
    assert.match(step.steps.join(" "), /sem telemetria|não tem telemetria/, id);
    assert.match(step.steps.join(" "), /consentimento explícito/, id);
    assert.match(step.steps.join(" "), /nunca pede senha|nunca pede senha, código/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-suporte-log");
  // Dono não força crash p/ ver a tela de erro.
  assert.match(pc.steps.join(" "), /não forçar crash/);
  const deck = plan.steps.find((s) => s.id === "deck-suporte-log");
  // Caminho do prefixo Proton não declarado antes da prova.
  assert.match(deck.steps.join(" "), /marcar bloqueado/);
  assert.match(deck.steps.join(" "), /não é declarado antes desta prova/);
  assert.match(renderHardwareTestPlan(), /Diagnóstico p\/ suporte/);
});

test("entrada tem passo no PC e no Deck, sem exigir toque/trackpad/giroscópio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-teclado-mouse", "deck-trackpad"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "entrada", id);
    assert.equal(step.status, "a-executar", id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-teclado-mouse");
  assert.match(pc.steps.join(" "), /remapear/);
  assert.match(pc.steps.join(" "), /tecla presa/);
  const deck = plan.steps.find((s) => s.id === "deck-trackpad");
  // Trackpad/toque são reserva; giroscópio não é declarado nem exigido.
  assert.match(deck.steps.join(" "), /mouse reserva/);
  assert.match(deck.steps.join(" "), /nenhuma ação do jogo pode exigir toque, trackpad ou giroscópio/);
  assert.match(deck.steps.join(" "), /exige App ID/);
  assert.match(renderHardwareTestPlan(), /Teclado e mouse do boot/);
});

test("fechamento tem passo no PC e no Deck, sem forçar parada nem declarar Steam sem App ID", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-fechamento-limpo", "deck-fechamento-limpo"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "fechamento", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Fechamento limpo não declarado antes da prova; Steam exige App ID.
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-fechamento-limpo");
  assert.match(pc.steps.join(" "), /Alt\+F4/);
  assert.match(pc.steps.join(" "), /instância única/);
  // Dono não mata processo na mão p/ passar.
  assert.match(pc.steps.join(" "), /não encerrar processo na mão/);
  const deck = plan.steps.find((s) => s.id === "deck-fechamento-limpo");
  assert.match(deck.steps.join(" "), /não usar 'Forçar parada' p\/ passar/);
  assert.match(renderHardwareTestPlan(), /Fechar e reabrir sem processo órfão/);
});

test("relógio/fuso tem passo no PC e no Deck, sem mexer na data nem declarar nuvem", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-relogio-fuso", "deck-relogio-fuso"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "relogio", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Só fuso: dono não adianta/atrasa data p/ testar prazo/conquista.
    assert.match(step.steps.join(" "), /não adiantar nem atrasar a data\/hora na mão/, id);
    assert.match(step.steps.join(" "), /sem salto de dia da viagem/, id);
    // Resistência não declarada antes da prova; nuvem exige App ID.
    assert.match(step.steps.join(" "), /não é declarada antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID|exigem App ID/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-relogio-fuso");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /não declarar nuvem/);
  assert.match(renderHardwareTestPlan(), /Trocar o fuso horário do Windows/);
});

test("energia tem passo no PC e no Deck, sem declarar bateria/GPU antes da prova", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-energia-bateria", "deck-energia-bateria"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "energia", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Bateria/GPU/autonomia não declarados antes de medir em hardware.
    assert.match(step.steps.join(" "), /não são declarados antes desta prova|não é declarado|não são declarados/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-energia-bateria");
  assert.match(pc.steps.join(" "), /GPU dedicada/);
  assert.match(pc.steps.join(" "), /não mexer em plano de energia/);
  const deck = plan.steps.find((s) => s.id === "deck-energia-bateria");
  // Dono não descarrega até desligar p/ testar aviso de bateria fraca.
  assert.match(deck.steps.join(" "), /não descarregar de propósito/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Notebook na bateria/);
});

test("carregamento tem passo no PC e no Deck, sem declarar tempo antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-carregamento-frio", "deck-carregamento-frio"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "carregamento", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /frio/, id);
    assert.match(step.steps.join(" "), /quente/, id);
    // Tempo de carga não vira promessa de página/requisito sem medição.
    assert.match(step.steps.join(" "), /não é declarado antes desta prova|não são declarados antes desta prova/, id);
    // Dono não apaga cache/save p/ forçar o frio.
    assert.match(step.steps.join(" "), /sem apagar cache/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-carregamento-frio");
  assert.match(pc.steps.join(" "), /recém-reiniciado/);
  assert.match(pc.steps.join(" "), /não encerrar processo na mão/);
  const deck = plan.steps.find((s) => s.id === "deck-carregamento-frio");
  assert.match(deck.steps.join(" "), /cache de shader/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Carregamento frio × quente/);
});

test("hdr tem passo no PC e no Deck, sem declarar suporte antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-hdr-cor", "deck-hdr-brilho"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "hdr", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Suporte a HDR não vira promessa de página sem prova em hardware.
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-hdr-cor");
  assert.match(pc.steps.join(" "), /luz noturna/);
  // Dono não recalibra monitor/driver p/ passar.
  assert.match(pc.steps.join(" "), /não recalibrar monitor\/driver/);
  const deck = plan.steps.find((s) => s.id === "deck-hdr-brilho");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /HDR do Windows e luz noturna/);
});

test("vibracao tem passo no PC e no Deck, sem declarar suporte antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-vibracao-controle", "deck-vibracao-haptica"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "vibracao", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Hoje não há vibração implementada: ausência honesta, sem promessa.
    assert.match(step.steps.join(" "), /não implementa vibração/, id);
    assert.match(step.steps.join(" "), /não é declarada antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /motor preso|vibração presa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-vibracao-haptica");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Vibração do controle: ausência honesta/);
});

test("notificacoes tem passo no PC e no Deck, sem declarar suporte antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-notificacoes-foco", "deck-notificacoes-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "notificacoes", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Jogo não envia toast próprio hoje; nada vira promessa sem prova.
    assert.match(step.steps.join(" "), /não envia (toast|notificação) própria|não envia toast próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID|exigem App ID/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-notificacoes-foco");
  assert.match(pc.steps.join(" "), /Game Bar/);
  // Dono não desativa proteção nem mexe em registro p/ passar.
  assert.match(pc.steps.join(" "), /não desativar antivírus\/firewall/);
  const deck = plan.steps.find((s) => s.id === "deck-notificacoes-steam");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Notificações do Windows e Game Bar/);
});

test("perifericos tem passo no PC e no Deck, sem declarar suporte antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-dois-controles", "deck-controle-externo"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "perifericos", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Um jogador só: segundo controle não é coop nem promessa de loja.
    assert.match(step.steps.join(" "), /não é coop/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-dois-controles");
  assert.match(pc.steps.join(" "), /volante\/manche/);
  assert.match(pc.steps.join(" "), /marcar bloqueado/);
  const deck = plan.steps.find((s) => s.id === "deck-controle-externo");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Dois controles\/periféricos/);
});

test("gravacao tem passo no PC e no Deck, sem declarar suporte antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-gravacao-video", "deck-gravacao-clipe"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "gravacao", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Jogo não tem gravador próprio; gravar é ferramenta externa, sem promessa.
    assert.match(step.steps.join(" "), /não tem gravador próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /tela preta/, id);
    // Clipe de modo dev declarado; não vira material de loja.
    assert.match(step.steps.join(" "), /modo dev/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-gravacao-video");
  assert.match(pc.steps.join(" "), /Game Bar/);
  // Dono não instala programa nem compartilha dado pessoal no clipe.
  assert.match(pc.steps.join(" "), /não instalar programa/);
  assert.match(pc.steps.join(" "), /informação pessoal/);
  const deck = plan.steps.find((s) => s.id === "deck-gravacao-clipe");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /marcar bloqueado/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Gravar vídeo do jogo/);
});

test("remoto tem passo no PC e no Deck, sem declarar suporte antes de medir", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-remote-play-host", "deck-remote-play-cliente"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "remoto", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Um jogador só: Remote Play é outra tela, não coop nem promessa.
    assert.match(step.steps.join(" "), /não é coop/, id);
    assert.match(step.steps.join(" "), /não promete Remote Play Together/, id);
    assert.match(step.steps.join(" "), /não é declarad[oa] antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /atraso percebido/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-remote-play-host");
  // Tela do hospedeiro é compartilhada; jogo não transmite sozinho.
  assert.match(pc.steps.join(" "), /informação pessoal/);
  assert.match(pc.steps.join(" "), /não tem transmissão própria/);
  const deck = plan.steps.find((s) => s.id === "deck-remote-play-cliente");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /marcar bloqueado/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Remote Play: PC hospedando/);
});

test("disco tem passo no PC e no Deck, sem encher o disco nem declarar recuperação", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-disco-pouco-espaco", "deck-disco-pouco-espaco"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "disco", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /save anterior/, id);
    assert.match(step.steps.join(" "), /não encher/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-disco-pouco-espaco");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Pouco espaço em disco ao salvar/);
});

test("bloqueio tem passo no PC e no Deck, sem anotar senha nem declarar suporte", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-bloqueio-tela", "deck-bloqueio-pin"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "bloqueio", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Senha/PIN nunca vai p/ a folha; suporte não se declara antes.
    assert.match(step.steps.join(" "), /não anotar senha|nunca anotar o PIN/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-bloqueio-tela");
  assert.match(pc.steps.join(" "), /Win\+L/);
  assert.match(pc.steps.join(" "), /sem o Noé continuar andando sozinho/);
  const deck = plan.steps.find((s) => s.id === "deck-bloqueio-pin");
  // Não ativar PIN só p/ a prova; Verified segue decisão da Valve.
  assert.match(deck.steps.join(" "), /não ativar bloqueio nem criar PIN/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Bloquear a tela \(Win\+L\)/);
});

test("permissoes tem passo no PC e no Deck, sem pedir microfone/câmera nem declarar voz", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-permissoes-microfone-camera", "deck-permissoes-microfone"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "permissoes", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Jogo sem chat de voz/câmera: pedido de permissão é achado.
    assert.match(step.steps.join(" "), /não tem chat de voz/, id);
    assert.match(step.steps.join(" "), /qualquer pedido é achado/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-permissoes-microfone-camera");
  assert.match(pc.steps.join(" "), /microfone, câmera nem localização|microfone, câmera ou localização/);
  assert.match(pc.steps.join(" "), /não conceder permissão/);
  const deck = plan.steps.find((s) => s.id === "deck-permissoes-microfone");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Permissões do Windows/);
});

test("firewall tem passo no PC e no Deck, sem pedir rede nem declarar online", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-firewall-sem-rede", "deck-firewall-sem-rede"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "firewall", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    // Jogo sem multiplayer/servidor: pedido de rede é achado.
    assert.match(step.steps.join(" "), /não tem multiplayer/, id);
    assert.match(step.steps.join(" "), /qualquer pedido é achado/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete multiplayer/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-firewall-sem-rede");
  assert.match(pc.steps.join(" "), /não liberar p\/ 'testar'/);
  const deck = plan.steps.find((s) => s.id === "deck-firewall-sem-rede");
  assert.match(deck.steps.join(" "), /modo avião/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Firewall do Windows/);
});

test("atalhos tem passo no PC e no Deck, sem declarar compatibilidade com o sistema", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-atalhos-sistema", "deck-atalhos-sistema"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "atalhos", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-atalhos-sistema");
  assert.match(pc.steps.join(" "), /teclas de aderência/);
  assert.match(pc.steps.join(" "), /não desativar o recurso do sistema/);
  const deck = plan.steps.find((s) => s.id === "deck-atalhos-sistema");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Atalhos do Windows jogando/);
});

test("saida-audio tem passo no PC e no Deck, sem declarar troca sem interrupção", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-saida-audio-troca", "deck-saida-audio-troca"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "saida-audio", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /sem duplicar/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete áudio espacial/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-saida-audio-troca");
  assert.match(pc.steps.join(" "), /saída padrão do Windows/);
  const deck = plan.steps.find((s) => s.id === "deck-saida-audio-troca");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Trocar a saída de áudio jogando/);
});

test("sistema tem passo no PC e no Deck, sem forçar atualização nem declarar versão futura", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-sistema-atualizacao", "deck-sistema-atualizacao"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "sistema", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /fechar o jogo antes/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /não é declarada antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-sistema-atualizacao");
  assert.match(pc.steps.join(" "), /não forçar canal de teste/);
  const deck = plan.steps.find((s) => s.id === "deck-sistema-atualizacao");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Atualização do Windows\/driver/);
});

test("usuarios tem passo no PC e no Deck, sem criar conta nem declarar isolamento", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-usuarios-troca", "deck-usuarios-conta"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "usuarios", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /não criar conta/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete perfis separados/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-usuarios-troca");
  assert.match(pc.steps.join(" "), /segundo usuário do Windows/);
  const deck = plan.steps.find((s) => s.id === "deck-usuarios-conta");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Segundo usuário do Windows/);
});

test("argumentos tem passo no PC e no Deck, sem declarar opção suportada", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-argumentos-inicializacao", "deck-argumentos-inicializacao"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "argumentos", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /nenhuma opção de inicialização é documentada/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete nenhuma opção/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-argumentos-inicializacao");
  assert.match(pc.steps.join(" "), /argumento desconhecido/);
  const deck = plan.steps.find((s) => s.id === "deck-argumentos-inicializacao");
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Opções de inicialização\/argumentos desconhecidos/);
});

test("teclado-virtual tem passo no PC e no Deck, sem declarar entrada de texto suportada", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-teclado-virtual-slot", "deck-teclado-virtual-slot"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "teclado-virtual", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /acento/, id);
    assert.match(step.steps.join(" "), /cancelar/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova|sem declarar suporte antes desta prova/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-teclado-virtual-slot");
  assert.match(pc.steps.join(" "), /teclado touch\/virtual do Windows/);
  assert.match(pc.steps.join(" "), /não promete entrada de texto sem teclado físico/);
  const deck = plan.steps.find((s) => s.id === "deck-teclado-virtual-slot");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Teclado virtual do SteamOS ao nomear slot/);
});

test("idioma-sistema tem passo no PC e no Deck, sem declarar detecção automática de idioma", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-idioma-sistema", "deck-idioma-sistema"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "idioma-sistema", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não trocar sozinho|sem trocar sozinho/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete detecção automática de idioma/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-idioma-sistema");
  assert.match(pc.steps.join(" "), /formato regional do Windows/);
  const deck = plan.steps.find((s) => s.id === "deck-idioma-sistema");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Idioma do SteamOS diferente do jogo/);
});

test("taxa-atualizacao tem passo no PC e no Deck, sem declarar taxa alta/VRR", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-taxa-atualizacao", "deck-taxa-atualizacao"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "taxa-atualizacao", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /cronometrar/, id);
    assert.match(step.steps.join(" "), /praticamente iguais/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-taxa-atualizacao");
  assert.match(pc.title, /120\/144 Hz/);
  assert.match(pc.steps.join(" "), /não promete FPS acima de 60/);
  const deck = plan.steps.find((s) => s.id === "deck-taxa-atualizacao");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Limite de FPS\/taxa da tela do Deck/);
});

test("integridade tem passo no PC e no Deck, sem declarar reparo automático", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-integridade-steam", "deck-integridade-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "integridade", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /[Vv]erificar (a )?integridade/, id);
    assert.match(step.steps.join(" "), /não apagar nem corromper/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete reparo automático/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-integridade-steam");
  assert.match(pc.requires, /App ID/);
  const deck = plan.steps.find((s) => s.id === "deck-integridade-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Verificar integridade dos arquivos no Deck/);
});

test("desinstalacao tem passo no PC e no Deck, sem declarar save sobrevivente", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-desinstalacao-reinstalacao", "deck-desinstalacao-reinstalacao"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "desinstalacao", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /[Dd]esinstalar/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete que save sobrevive/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-desinstalacao-reinstalacao");
  assert.match(pc.steps.join(" "), /sem tocar na pasta de dados do usuário/);
  const deck = plan.steps.find((s) => s.id === "deck-desinstalacao-reinstalacao");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Desinstalar e reinstalar no Deck/);
});

test("layout-teclado tem passo no PC e no Deck, sem declarar suporte a layout", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-layout-teclado", "deck-layout-teclado"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "layout-teclado", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /ABNT/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete suporte a layout/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-layout-teclado");
  assert.match(pc.steps.join(" "), /sem instalar layout p\/ testar/);
  const deck = plan.steps.find((s) => s.id === "deck-layout-teclado");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Layout de teclado no Deck/);
});

test("mover-biblioteca tem passo no PC e no Deck, sem declarar mudança sem perda", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-mover-biblioteca", "deck-mover-biblioteca"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "mover-biblioteca", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /mover a (pasta de )?instalação/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete mudança/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-mover-biblioteca");
  assert.match(pc.steps.join(" "), /sem criar biblioteca nova/);
  const deck = plan.steps.find((s) => s.id === "deck-mover-biblioteca");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Mover a instalação interno\/microSD no Deck/);
});

test("download-segundo-plano tem passo no PC e no Deck, sem declarar FPS mantido", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-download-segundo-plano", "deck-download-segundo-plano"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "download-segundo-plano", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /download/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete FPS/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-download-segundo-plano");
  assert.match(pc.steps.join(" "), /sem baixar jogo grande/);
  const deck = plan.steps.find((s) => s.id === "deck-download-segundo-plano");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Download em segundo plano no Deck/);
});

test("troca-branch tem passo no PC e no Deck, sem declarar compatibilidade de save entre branches", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-troca-branch", "deck-troca-branch"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "troca-branch", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /branch/, id);
    assert.match(step.steps.join(" "), /não é declarada antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete que save de uma branch abre na outra/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem digitar código de acesso na folha/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-troca-branch");
  assert.match(pc.steps.join(" "), /sem segunda branch disponível/);
  const deck = plan.steps.find((s) => s.id === "deck-troca-branch");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Trocar branch pública\/beta no Deck e voltar/);
});

test("conquistas-offline tem passo no PC e no Deck, sem declarar sincronização ao reconectar", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-conquistas-offline", "deck-conquistas-offline"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "conquistas-offline", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /offline/, id);
    assert.match(step.steps.join(" "), /não é declarada antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete que conquista\/estatística offline chega ao perfil/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem conquista alcançável/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-conquistas-offline");
  assert.match(pc.steps.join(" "), /sem desligar o roteador/);
  const deck = plan.steps.find((s) => s.id === "deck-conquistas-offline");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Conquista ganha offline no Deck sincroniza ao reconectar/);
});

test("nuvem-conflito tem passo no PC e no Deck, sem declarar escolha sem perda", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-nuvem-conflito", "deck-nuvem-conflito"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "nuvem-conflito", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /escolha de versão/, id);
    assert.match(step.steps.join(" "), /não é declarada antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete que versões divergentes sempre oferecem escolha recuperável/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /editar arquivo de save/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-nuvem-conflito");
  assert.match(pc.steps.join(" "), /sem segundo PC/);
  const deck = plan.steps.find((s) => s.id === "deck-nuvem-conflito");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Conflito de Auto-Cloud Deck × PC/);
});

test("biblioteca-familiar tem passo no PC e no Deck, sem declarar save/conquista separados por conta", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-biblioteca-familiar", "deck-biblioteca-familiar"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "biblioteca-familiar", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /cópia emprestada/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete que cópia emprestada guarda save\/conquista só da conta que joga/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem criar conta/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-biblioteca-familiar");
  assert.match(pc.steps.join(" "), /sem simular com segundo usuário do Windows/);
  const deck = plan.steps.find((s) => s.id === "deck-biblioteca-familiar");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Biblioteca familiar no Deck/);
});

test("controle-parental tem passo no PC e no Deck, sem declarar limite/PIN preservando save", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-controle-parental", "deck-controle-parental"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "controle-parental", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /controle parental/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete que limite\/PIN sempre preserva o save em andamento/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem criar conta de criança/, id);
    assert.match(step.steps.join(" "), /sem anotar PIN\/senha/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-controle-parental");
  assert.match(pc.steps.join(" "), /sem simular com temporizador do Windows/);
  const deck = plan.steps.find((s) => s.id === "deck-controle-parental");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Controle parental no Deck/);
});

test("big-picture tem passo no PC e no Deck, sem declarar navegação só no controle", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-big-picture", "deck-big-picture"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "big-picture", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /Big Picture/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete navegação completa/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /emulação de teclado\/mouse/, id);
  }
  const pc = plan.steps.find((s) => s.id === "pc-big-picture");
  assert.match(pc.steps.join(" "), /sem simular só aumentando a escala do Windows/);
  const deck = plan.steps.find((s) => s.id === "deck-big-picture");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Big Picture\/modo jogo no Deck/);
});

test("steam-input-comunidade tem passo no PC e no Deck, sem declarar layout da comunidade", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-steam-input-comunidade", "deck-steam-input-comunidade"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "steam-input-comunidade", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /layout oficial alternativo ou da comunidade/, id);
    assert.match(step.steps.join(" "), /não é declarada antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete layout da comunidade/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem importar arquivo de layout de terceiros/, id);
    assert.match(step.steps.join(" "), /remapeamento interno/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-steam-input-comunidade");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Layout Steam Input alternativo\/comunidade no Deck/);
});

test("voz-overlay tem passo no PC e no Deck, sem declarar chat de voz próprio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-voz-overlay", "deck-voz-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "voz-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem chat de voz próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete chat de voz próprio/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem gravar a conversa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-voz-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Voz do overlay Steam no Deck/);
});

test("transmissao-steam tem passo no PC e no Deck, sem declarar transmissão própria", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-transmissao-steam", "deck-transmissao-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "transmissao-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem transmissão própria/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete transmissão própria/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /nunca pública/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-transmissao-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Transmissão Steam no Deck/);
});

test("guias-overlay tem passo no PC e no Deck, sem declarar guia oficial", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-guias-overlay", "deck-guias-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "guias-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem guia nem notas próprias/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete guia oficial/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem publicar guia/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-guias-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Guias\/notas do overlay Steam no Deck/);
});

test("bate-papo-overlay tem passo no PC e no Deck, sem declarar bate-papo próprio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-bate-papo-overlay", "deck-bate-papo-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "bate-papo-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem bate-papo próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete bate-papo próprio/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /conteúdo da conversa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-bate-papo-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Bate-papo de texto do overlay Steam no Deck/);
});

test("navegador-overlay tem passo no PC e no Deck, sem declarar navegador próprio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-navegador-overlay", "deck-navegador-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "navegador-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem navegador próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete navegador próprio/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem fazer login/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-navegador-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Navegador do overlay Steam no Deck/);
});

test("musica-overlay tem passo no PC e no Deck, sem declarar reprodutor próprio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-musica-overlay", "deck-musica-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "musica-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem reprodutor de música próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete reprodutor próprio/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem baixar arquivo/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-musica-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Reprodutor de música do overlay Steam no Deck/);
});

test("amigos-overlay tem passo no PC e no Deck, sem declarar multiplayer", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-amigos-overlay", "deck-amigos-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "amigos-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem convite/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete multiplayer/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem adicionar estranho/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-amigos-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Lista de amigos do overlay Steam no Deck/);
});

test("notas-overlay tem passo no PC e no Deck, sem declarar bloco de notas próprio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-notas-overlay", "deck-notas-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "notas-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem bloco de notas próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete bloco de notas próprio/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /apagar a nota de teste/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-notas-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Notas do overlay Steam no Deck/);
});

test("conquistas-overlay tem passo no PC e no Deck, sem declarar sincronização nem spoiler", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-conquistas-overlay", "deck-conquistas-overlay"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "conquistas-overlay", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /ocultas do dilúvio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete sincronização instantânea/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem desbloquear por ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-conquistas-overlay");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Conquistas do overlay Steam no Deck/);
});

test("cartas-steam tem passo no PC e no Deck, sem declarar cartas nem farm", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-cartas-steam", "deck-cartas-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "cartas-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não promete cartas colecionáveis/, id);
    assert.match(step.steps.join(" "), /sem deixar o jogo aberto parado p\/ farmar carta/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem comprar\/vender\/trocar carta/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-cartas-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Cartas colecionáveis e insígnias Steam no Deck/);
});

test("oficina-steam tem passo no PC e no Deck, sem declarar mods nem Oficina", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-oficina-steam", "deck-oficina-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "oficina-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem mods/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete mods/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem baixar mod externo/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-oficina-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Oficina Steam \(Workshop\) no Deck/);
});

test("placares-steam tem passo no PC e no Deck, sem declarar ranking nem pontuação", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-placares-steam", "deck-placares-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "placares-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem placar/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete ranking/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-placares-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Placares Steam \(leaderboards\) no Deck/);
});

test("dlc-steam tem passo no PC e no Deck, sem declarar DLC nem expansão", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-dlc-steam", "deck-dlc-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "dlc-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem DLC/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete DLC/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-dlc-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /DLC\/conteúdo adicional Steam no Deck/);
});

test("mercado-steam tem passo no PC e no Deck, sem declarar itens negociáveis nem ganho", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-mercado-steam", "deck-mercado-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "mercado-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem itens negociáveis/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete itens negociáveis/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-mercado-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Mercado Steam no Deck/);
});

test("pontos-steam tem passo no PC e no Deck, sem declarar itens de perfil nem resgate", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-pontos-steam", "deck-pontos-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "pontos-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem itens de perfil/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete itens de perfil/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-pontos-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Pontos Steam \(loja de pontos\) no Deck/);
});

test("presente-steam tem passo no PC e no Deck, sem declarar cópia presenteável nem envio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-presente-steam", "deck-presente-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "presente-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem cópia presenteável/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete cópia presenteável/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-presente-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Presente Steam no Deck/);
});

test("reembolso-steam tem passo no PC e no Deck, sem declarar política própria nem pedido", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-reembolso-steam", "deck-reembolso-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "reembolso-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem política de reembolso/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete política de reembolso/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-reembolso-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Reembolso Steam no Deck/);
});

test("avaliacoes-steam tem passo no PC e no Deck, sem declarar pedido de avaliação", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-avaliacoes-steam", "deck-avaliacoes-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "avaliacoes-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem avaliação interna/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete avaliação interna/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-avaliacoes-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Avaliações Steam no Deck/);
});

test("forum-steam tem passo no PC e no Deck, sem declarar fórum próprio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-forum-steam", "deck-forum-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "forum-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem fórum próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete fórum próprio/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-forum-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Fórum\/discussões Steam no Deck/);
});

test("noticias-steam tem passo no PC e no Deck, sem declarar feed próprio", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-noticias-steam", "deck-noticias-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "noticias-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem feed de notícias próprio/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete feed próprio/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-noticias-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Notícias\/eventos Steam no Deck/);
});

test("lista-desejos-steam tem passo no PC e no Deck, sem declarar pedido ou recompensa", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-lista-desejos-steam", "deck-lista-desejos-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "lista-desejos-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem lista de desejos interna/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete recompensa/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-lista-desejos-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Lista de desejos\/seguir Steam no Deck/);
});

test("playtest-steam tem passo no PC e no Deck, sem declarar acesso ou vaga", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-playtest-steam", "deck-playtest-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "playtest-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem playtest aberto/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete acesso/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-playtest-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Steam Playtest no Deck/);
});

test("demo-steam tem passo no PC e no Deck, sem declarar demo disponível ou transferência", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-demo-steam", "deck-demo-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "demo-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /save da demo não é lido pelo jogo completo/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete demo disponível/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-demo-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Demo Steam no Deck/);
});

test("acesso-antecipado-steam tem passo no PC e no Deck, sem declarar entrada ou preço", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-acesso-antecipado-steam", "deck-acesso-antecipado-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "acesso-antecipado-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não usar Acesso Antecipado agora/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete entrada/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-acesso-antecipado-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Acesso Antecipado Steam no Deck/);
});

test("curadores-steam tem passo no PC e no Deck, sem declarar recomendação ou contato", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-curadores-steam", "deck-curadores-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "curadores-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem curadoria interna/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete recomendação/, id);
    assert.match(step.steps.join(" "), /exige App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-curadores-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Curadores Steam no Deck/);
});

test("premios-steam tem passo no PC e no Deck, sem declarar indicação ou voto", () => {
  const plan = hardwareTestPlan();
  for (const id of ["pc-premios-steam", "deck-premios-steam"]) {
    const step = plan.steps.find((s) => s.id === id);
    assert.equal(step.category, "premios-steam", id);
    assert.equal(step.status, "a-executar", id);
    assert.match(step.steps.join(" "), /slot de teste/, id);
    assert.match(step.steps.join(" "), /não tem prêmio interno/, id);
    assert.match(step.steps.join(" "), /não é declarado antes desta prova/, id);
    assert.match(step.steps.join(" "), /não promete indicação/, id);
    assert.match(step.steps.join(" "), /exigem App ID/, id);
    assert.match(step.steps.join(" "), /marcar bloqueado/, id);
    assert.match(step.steps.join(" "), /sem usar ferramenta externa/, id);
  }
  const deck = plan.steps.find((s) => s.id === "deck-premios-steam");
  assert.match(deck.steps.join(" "), /só nos controles integrados/);
  assert.match(deck.steps.join(" "), /suspender pelo power/);
  assert.match(deck.steps.join(" "), /Verified continua decisão da Valve/);
  assert.match(renderHardwareTestPlan(), /Prêmios Steam no Deck/);
});

test("folha geral identifica variante da build e números do smoke", () => {
  const plan = hardwareTestPlan();
  const fields = plan.recordFields.join(" ");
  assert.match(fields, /rótulo da build \(título da janela: versão\/canal\/sha\)/);
  assert.match(fields, /variante da build \(enxugada padrão smoke-verde × sem enxugar diagnóstico, data, JS embarcado\)/);
  assert.match(fields, /brilho\/desvio\/404=0 do smoke de produção dessa build/);
  assert.match(renderHardwareTestPlan(), /variante da build \(enxugada padrão smoke-verde/);
});
