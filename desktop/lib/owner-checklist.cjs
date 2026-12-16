// Folha executável do DONO no Steamworks (rodada 16).
// Só o que exige identidade, dinheiro, permissão ou botão do dono,
// na ordem de execução, com os campos em branco que ele devolve à
// equipe. Nenhum valor real mora aqui: App ID, depot, preço e data
// nascem no portal e são anotados pelo dono fora do repo.
// Nunca pedir ao dono: senha, código Steam Guard, dado bancário ou
// fiscal — isso fica só no portal da Valve.
//
// Trava de mídia (decisão do dono, 2026-12-16): os animais atuais
// são temporários — modelagem final melhor depois, sem mudar
// envelope/recinto/quantidade. Quem envia página/demo p/ revisão no
// portal é o dono, então a trava mora também nesta folha: mídia com
// animal/recinto prova cena/legibilidade, sem anunciar a modelagem
// atual como arte final; e build/mídia só sobem identificadas, da
// build que passou no smoke de produção obrigatório do gate.
const OWNER_MEDIA_GATE = Object.freeze({
  animalsTemporary: true,
  finalArtClaimAllowed: false,
});

const OWNER_SECTIONS = Object.freeze([
  {
    id: "conta",
    titulo: "1. Conta Steamworks (começar por aqui: é o mais lento)",
    itens: [
      "Criar/regularizar a conta Steamworks: acordo de distribuição assinado, identidade, dados bancários e fiscais aprovados no portal.",
      "Ativar Steam Guard (2FA) em toda conta com acesso ao app.",
      "Permissões mínimas: publicar alterações e gerir preço/desconto só para quem realmente lança; conta de build separada, sem poder de preço.",
      "Conferir nome final do jogo na loja e marca antes de criar o app (trocar depois custa página e wishlist).",
      "Pagar o Steam Direct do app base e anotar a data do pagamento (há espera mínima da Valve entre pagar e poder lançar; conferir valor e prazo vigentes no portal).",
    ],
  },
  {
    id: "app-base",
    titulo: "2. App base e depots",
    itens: [
      "Criar o app base no portal e anotar o App ID real no registro do dono (nunca chutar em código ou documento).",
      "Criar o depot Windows x64, incluir o depot no pacote da loja e configurar a launch option para o executável do win-unpacked.",
      "Criar as branches beta (com senha, para teste) e interna; o default é só dos jogadores — nada estreia direto nele.",
      "Criar conquistas/estatísticas no portal com os API Names exatos de desktop/steam/achievements.cjs e subir os ícones.",
      "Configurar o Auto-Cloud somente para a pasta de saves (backups locais e configuração de janela fora da nuvem), com cotas compatíveis com os slots.",
      "Definir responsável, contato e URL pública estável da política de privacidade (rascunho em desktop/privacy/, com revisão legal) antes de linkar na página.",
    ],
  },
  {
    id: "demo",
    titulo: "3. App da demo (produto separado)",
    itens: [
      "Criar o app da demo associado ao jogo base e ligado à página principal; anotar o App ID da demo no registro do dono.",
      "Criar o depot próprio da demo (build de release-demo/) e a launch option do executável da demo.",
      "Não publicar a demo antes do gate de conteúdo: corte jogável na build desktop respeitando DEMO_LIMITS e CTA de wishlist com a URL real da página.",
      "Mídia da demo (cápsulas/screenshots/trailer) com animal ou recinto: animais atuais temporários, sem anunciar a modelagem atual como arte final; build da demo identificada e provada no smoke de produção antes de subir.",
    ],
  },
  {
    id: "pagina-preco",
    titulo: "4. Página, preço e lançamento (quando a equipe entregar o material)",
    itens: [
      "Responder a classificação etária, textos legais e contato de suporte no portal.",
      "Enviar a página para revisão com folga e publicar o Em breve pelo mínimo exigido antes de lançar (conferir prazos vigentes).",
      "Antes de enviar: conferir que cápsulas/screenshots/trailer não anunciam os animais atuais temporários como arte final (modelagem final melhor depois, sem mudar envelope/recinto/quantidade) e que a mídia veio de build identificada que passou no smoke de produção obrigatório do gate.",
      "Decidir preço regional (incl. BRL) e desconto de lançamento no portal; sem decisão registrada, nenhuma data pública.",
      "Aprovar go/no-go e apertar o botão de lançamento — o jogo não lança sozinho.",
    ],
  },
]);

// Campos que o dono devolve à equipe depois de executar no portal.
// São identificadores de configuração, não segredos: senha, código
// de guarda e dado bancário NUNCA entram nesta lista.
const OWNER_RETURN_FIELDS = Object.freeze([
  { campo: "app_id_base", rotulo: "App ID do jogo base" },
  { campo: "depot_id_windows", rotulo: "Depot ID Windows x64 do jogo base" },
  { campo: "app_id_demo", rotulo: "App ID da demo" },
  { campo: "depot_id_demo", rotulo: "Depot ID Windows x64 da demo" },
  { campo: "nome_final", rotulo: "Nome final conferido na loja" },
  { campo: "data_steam_direct", rotulo: "Data do pagamento do Steam Direct" },
  { campo: "url_pagina", rotulo: "URL pública da página da loja (quando existir)" },
  { campo: "url_privacidade", rotulo: "URL pública da política de privacidade" },
]);

function renderOwnerChecklist() {
  const lines = [
    "# Checklist do dono — Steamworks (Arca de Noé)",
    "",
    "Executar na ordem. Valores reais nascem no portal; nada aqui",
    "traz App ID, preço ou data inventados. Senha, código Steam",
    "Guard e dados bancários/fiscais ficam só no portal — nunca",
    "enviar à equipe nem anotar neste arquivo.",
    "",
  ];
  for (const section of OWNER_SECTIONS) {
    lines.push(`## ${section.titulo}`, "");
    for (const item of section.itens) lines.push(`- [ ] ${item}`);
    lines.push("");
  }
  lines.push("## Devolver à equipe (preencher fora do repo)", "");
  for (const f of OWNER_RETURN_FIELDS)
    lines.push(`- ${f.rotulo}: ____________________`);
  lines.push(
    "",
    "Com App ID e depot reais em mãos, a equipe gera os scripts",
    "SteamPipe com desktop/scripts/steampipe-templates.cjs",
    "(preview ligado, nada vai ao ar sozinho) e renomeia o",
    "game_actions.vdf do Steam Input.",
    "",
  );
  return lines.join("\n");
}

module.exports = {
  OWNER_SECTIONS,
  OWNER_RETURN_FIELDS,
  OWNER_MEDIA_GATE,
  renderOwnerChecklist,
};
