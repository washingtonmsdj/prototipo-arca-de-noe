// Roteiro de lançamento Steam — fonte única, ordenada e testável.
// Sem data, preço ou App ID inventados: valores reais entram só
// quando o dono os cria/decide no Steamworks. "owner" diz quem
// executa/decide; gate=true é condição de parada (não avançar sem).
// O detalhe operacional de cada fase vive em docs/STEAM.md.

const PHASES = Object.freeze([
  { id: "conta", titulo: "Conta Steamworks e base legal/fiscal" },
  { id: "app-depots", titulo: "App ID, depots, branches e Steamworks" },
  { id: "pagina", titulo: "Página da loja (Em breve)" },
  { id: "build-beta", titulo: "Build candidata e teste pela Steam" },
  { id: "demo", titulo: "Demo como produto separado" },
  { id: "next-fest", titulo: "Steam Next Fest (uma edição só)" },
  { id: "beta-fechado", titulo: "Beta fechado / Steam Playtest" },
  { id: "release", titulo: "Release completo e dia do lançamento" },
  { id: "suporte", titulo: "Suporte pós-lançamento, hotfix e rollback" },
]);

const S = (id, phase, owner, title, gate = false) =>
  Object.freeze({ id, phase, owner, title, gate });

const LAUNCH_STEPS = Object.freeze([
  // Conta: tudo aqui é do dono (identidade, banco, imposto, taxa).
  S("conta-steamworks", "conta", "dono",
    "Criar/regularizar conta Steamworks: acordo, identidade, banco e imposto", true),
  S("conta-permissoes", "conta", "dono",
    "Permissões mínimas: publicar alterações e gerir preço só p/ quem lança; 2FA em toda conta com acesso", true),
  S("conta-steam-direct", "conta", "dono",
    "Pagar Steam Direct do app base e registrar a data do pagamento (espera mínima da Valve antes de lançar)", true),
  S("conta-nome-marca", "conta", "dono",
    "Conferir nome final na loja e marca antes de criar o app", true),

  // App/depots: dono cria no portal; equipe fornece IDs/textos do repo.
  S("app-criar", "app-depots", "dono",
    "Criar app base e anotar o App ID real fora do código (nunca inventar)", true),
  S("app-depot-windows", "app-depots", "dono+equipe",
    "Depot Windows x64 + pacote da loja + launch option p/ o executável", true),
  S("app-branches", "app-depots", "dono+equipe",
    "Branches: default (jogadores), beta (teste com senha) e interna; nunca testar direto no default"),
  S("app-conquistas-cloud", "app-depots", "dono+equipe",
    "Criar conquistas/estatísticas com os IDs de steam/achievements.cjs e configurar Auto-Cloud só p/ saves"),
  S("app-steam-input", "app-depots", "equipe",
    "Renomear game_actions.vdf com o App ID real e validar layout no configurador"),
  S("app-privacidade", "app-depots", "dono",
    "Responsável, contato e URL pública da política de privacidade (revisão legal)", true),

  // Página: revisão da loja antes da revisão da build.
  S("pagina-material", "pagina", "equipe",
    "Cápsulas, 5+ screenshots reais e trailer da build que o jogador recebe; animais atuais temporários, sem anunciar a modelagem atual como arte final", true),
  S("pagina-textos", "pagina", "dono+equipe",
    "Colar textos/tags/categorias de PAGINA-STEAM.md só com afirmação provada na build", true),
  S("pagina-classificacao", "pagina", "dono",
    "Classificação etária, textos legais e contato de suporte no portal"),
  S("pagina-revisao", "pagina", "valve",
    "Enviar página p/ revisão com folga (submeter ao menos 7 dias úteis antes do Em breve desejado)", true),
  S("pagina-em-breve", "pagina", "dono",
    "Publicar Em breve e manter no ar pelo mínimo exigido antes do lançamento (2 semanas)", true),
  S("pagina-preco", "pagina", "dono",
    "Preço regional e desconto de lançamento decididos pelo dono no portal", true),

  // Build: candidata congelada, testada pela Steam na branch beta.
  S("build-congelar", "build-beta", "equipe",
    "Congelar candidata: versão decidida, canal release só no build de lançamento, sha registrado", true),
  S("build-ci-windows", "build-beta", "equipe",
    "Gerar depot pelo roteiro Windows (build-windows-ci) e conferir exe sem steam_appid.txt/DLL do SDK", true),
  S("build-upload-beta", "build-beta", "dono+equipe",
    "Upload SteamPipe p/ branch beta primeiro; registrar Build ID e manifestos do depot", true),
  S("build-teste-steam", "build-beta", "equipe",
    "Testar lançado pela Steam: instalação limpa, overlay, conquistas, Auto-Cloud em 2 PCs, Deck/Proton, gamepad", true),
  S("build-revisao", "build-beta", "valve",
    "Enviar build p/ revisão depois da página aprovada, com a build quase final no default", true),

  // Demo: app associado separado; gate é conteúdo jogável, não promessa.
  S("demo-app", "demo", "dono",
    "Criar app da demo associado ao jogo base e ligar à página principal"),
  S("demo-corte", "demo", "equipe",
    "Corte de conteúdo da demo jogável na build desktop, respeitando DEMO_LIMITS", true),
  S("demo-material", "demo", "equipe",
    "Screenshots/trailer próprios da demo e cápsulas indicando que é demo; animais atuais temporários, sem anunciar a modelagem atual como arte final"),
  S("demo-publicar", "demo", "dono+equipe",
    "Revisão e publicação da demo com CTA de wishlist p/ o jogo base"),

  // Next Fest: uma participação por jogo; prazos relativos à edição.
  S("fest-escolher", "next-fest", "dono",
    "Escolher a edição do Next Fest (participação única; lançamento só depois do fim do festival)", true),
  S("fest-registrar", "next-fest", "dono",
    "Registrar pelo app base (não pela demo) antes do prazo da edição, com página pública", true),
  S("fest-demo-revisao", "next-fest", "equipe",
    "Demo enviada p/ revisão nos prazos relativos da edição (press preview e festival)", true),
  S("fest-operacao", "next-fest", "dono+equipe",
    "Demo no ar antes do início, suporte de plantão e triagem do feedback durante o festival"),

  // Beta fechado: Playtest preferido; chaves nunca vendidas.
  S("beta-playtest", "beta-fechado", "dono+equipe",
    "Abrir Steam Playtest (ou branch com senha) p/ coorte fechada, sem vender chave", true),
  S("beta-criterios", "beta-fechado", "equipe",
    "Critérios de saída: loop completo, saves compatíveis, crashes conhecidos zerados ou documentados", true),
  S("beta-encerrar", "beta-fechado", "dono+equipe",
    "Encerrar/desativar playtest e registrar o que muda antes da candidata final"),

  // Release: botão é do dono; rollback conhecido antes de apertar.
  S("release-go-nogo", "release", "dono",
    "Go/no-go do dono com gates verdes: página, build aprovada, preço, suporte de plantão", true),
  S("release-build-default", "release", "dono+equipe",
    "Build aprovada no default via Preview Change; anotar Build ID novo e o anterior conhecido-bom", true),
  S("release-botao", "release", "dono",
    "Apertar o botão de lançamento no Steamworks (não lança sozinho)", true),
  S("release-smoke", "release", "equipe",
    "Smoke pós-lançamento: página, preço, download limpo, boot, save/cloud, demo e comunidade", true),
  S("release-anuncio", "release", "dono+equipe",
    "Post de lançamento PT/EN e tópico de problemas conhecidos no hub"),

  // Suporte: sem telemetria; log só manual, anexado pelo jogador.
  S("suporte-triagem", "suporte", "equipe",
    "Triagem por severidade com template de bug e log manual mascarado (nunca pedir senha)"),
  S("suporte-hotfix", "suporte", "equipe",
    "Hotfix mínimo: branch beta primeiro, smoke, depois default com notas PT/EN"),
  S("suporte-rollback", "suporte", "dono+equipe",
    "Rollback: voltar o default p/ o Build ID conhecido-bom e comunicar; save mais novo pode exigir hotfix p/ frente", true),
  S("suporte-cadencia", "suporte", "dono+equipe",
    "Cadência pós-lançamento e revisão de avaliações/discussões sem coleta nova de dados"),
]);

// Avalia evidência local (repo) sem fingir estado do portal:
// portal/conta/preço/data são sempre pendência do dono até ele
// confirmar fora daqui. snapshot: booleanos do script de prontidão.
function evaluateLocalReadiness(snapshot = {}) {
  const checks = [
    { id: "docs-steam", ok: !!snapshot.docsSteam,
      detalhe: "docs/STEAM.md presente" },
    { id: "docs-pagina", ok: !!snapshot.docsPagina,
      detalhe: "docs/PAGINA-STEAM.md presente" },
    { id: "conquistas", ok: snapshot.achievements >= 1,
      detalhe: `${snapshot.achievements || 0} conquistas definidas em código` },
    { id: "steam-input", ok: !!snapshot.steamInput,
      detalhe: "layouts Steam Input gerados (renomear com App ID real depois)" },
    { id: "icones-conquistas", ok: snapshot.achievementIcons >= 1,
      detalhe: `${snapshot.achievementIcons || 0} ícones de conquista (provisórios finais declarados)` },
    { id: "suporte-templates", ok: !!snapshot.supportTemplates,
      detalhe: "templates de suporte em desktop/support/" },
    { id: "sem-arquivo-proibido", ok: (snapshot.forbiddenFiles || []).length === 0,
      detalhe: (snapshot.forbiddenFiles || []).length
        ? `arquivo proibido no pacote: ${snapshot.forbiddenFiles.join(", ")}`
        : "nenhum steam_appid.txt/DLL do SDK na fonte do pacote (asar)" },
  ];
  const blockers = checks.filter((c) => !c.ok).map((c) => c.id);
  const ownerPending = LAUNCH_STEPS
    .filter((s) => s.owner.includes("dono"))
    .map((s) => s.id);
  return { checks, blockers, ownerPending, readyLocally: blockers.length === 0 };
}

function renderChecklist() {
  const lines = ["# Roteiro de lançamento Steam — Arca de Noé", ""];
  for (const phase of PHASES) {
    lines.push(`## ${phase.titulo}`, "");
    for (const step of LAUNCH_STEPS.filter((s) => s.phase === phase.id))
      lines.push(`- [ ] (${step.owner}${step.gate ? ", GATE" : ""}) ${step.title}`);
    lines.push("");
  }
  return lines.join("\n");
}

module.exports = { PHASES, LAUNCH_STEPS, evaluateLocalReadiness, renderChecklist };
