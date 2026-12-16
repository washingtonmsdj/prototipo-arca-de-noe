// Edição do produto: "full" (jogo) ou "demo" (produto separado na Steam,
// app próprio ligado à página principal). Node puro, testável sem Electron.
//
// A demo é a MESMA build com limites declarados por flag de build
// (ARCA_EDITION=demo, build-info.json {edition:"demo"} ou
// prepare-dist --edition demo gravando no build-manifest). Nada aqui toca
// src/: o shell declara os limites, expõe ao renderer pela ponte
// (window.arcaDesktop.getEdition) e aplica os que são do shell
// (título, conquistas/cloud desligados, slots de save). O corte de
// conteúdo dentro da cena é integração da lane de src/gameplay — o
// contrato que ela deve respeitar é DEMO_LIMITS abaixo, documentado em
// docs/STEAM.md §Demo e docs/PAGINA-STEAM.md.
//
// Regra de segurança: edição ausente = "full" (dev sem declaração).
// Edição declarada mas desconhecida ("demoo" no env/build-info/manifest)
// fecha no restritivo "demo" com declaredInvalid — cair em "full"
// vazaria o jogo completo (3 pavimentos, ano, conquistas) pelo app da
// demo por um typo; virar demo por typo é visível no título e seguro.

const EDITIONS = new Set(["full", "demo"]);

// Limites da demo (decisão de produto, ajustável — não é promessa de loja
// até a página da demo existir). Escopo coerente com docs/PAGINA-STEAM.md:
// exterior + porta + um pavimento, sem o arco completo.
const DEMO_LIMITS = Object.freeze({
  edition: "demo",
  // Conteúdo: teto que a cena/gameplay deve respeitar na demo.
  contentScope: "exterior-porta-um-pavimento",
  maxDeck: 1, // só o pavimento inferior explorável; 2/3 são do jogo completo
  construction: "primeira-etapa", // berços/casco; obra inteira é do completo
  embarkation: "amostra", // primeiros grupos; 162 grupos são do completo
  floodPhase: false, // ano dentro da arca nunca entra na demo
  // Shell/Steam: aplicados aqui, sem depender de src/.
  achievements: false, // demo não desbloqueia conquista do jogo completo
  stats: false,
  cloudSaves: false, // save local; Auto-Cloud é do app completo
  saveSlots: 1, // um slot; slots nomeados são do completo
  separateSaveNamespace: true, // userData próprio: demo não lê save do completo
  titleSuffix: "Demo",
  wishlistCta: true, // renderer mostra CTA p/ página principal (sem URL inventada)
});

const FULL_LIMITS = Object.freeze({
  edition: "full",
  contentScope: "completo",
  maxDeck: 3,
  construction: "obra-inteira",
  embarkation: "todos-os-grupos",
  floodPhase: true,
  achievements: true,
  stats: true,
  cloudSaves: true,
  saveSlots: null, // sem teto do shell
  separateSaveNamespace: false,
  titleSuffix: "",
  wishlistCta: false,
});

function declaredEditionValue(declared) {
  if (declared === undefined || declared === null) return "";
  if (typeof declared === "string") return declared.trim().toLowerCase();
  // Declarado não-string é declaração inválida, nunca coerção:
  // String(["full"]) é "full" e o build-manifest (lido direto do
  // JSON em main.cjs, sem o filtro do parseBuildInfoFile) com
  // {"edition":["full"]} abria o jogo completo como declaração
  // válida. Serializado, marca inválido e fecha demo, igual ao
  // build-info em lib/version.cjs.
  try { return JSON.stringify(declared).toLowerCase(); }
  catch { return "[declaracao-invalida]"; }
}

function resolveEdition(declared) {
  const value = declaredEditionValue(declared);
  if (!value) return "full"; // ausente: dev sem declaração
  return EDITIONS.has(value) ? value : "demo"; // declarado inválido: restritivo
}

function limitsFor(edition) {
  return resolveEdition(edition) === "demo" ? DEMO_LIMITS : FULL_LIMITS;
}

// Info completa p/ ponte/título/log. isDemo é o atalho que a UI usa.
function editionInfo(declared) {
  const edition = resolveEdition(declared);
  const limits = limitsFor(edition);
  const value = declaredEditionValue(declared);
  return {
    edition,
    // Declarado fora de full/demo: shell loga e o título mostra Demo;
    // nunca finge que a declaração era válida nem que era full.
    declaredInvalid: Boolean(value) && !EDITIONS.has(value),
    declaredEdition: value || null,
    isDemo: edition === "demo",
    limits,
    // Nome do produto: demo é app separado na Steam, nome próprio.
    productName: edition === "demo" ? "Arca de Noe Demo" : "Arca de Noe",
    displayName: edition === "demo" ? "Arca de Noé — Demo" : "Arca de Noé",
  };
}

// Overrides do electron-builder por edição (produto separado de verdade:
// appId, nome, artefato e pasta de saída próprios; saves/userData seguem
// o productName, então demo e completo não compartilham pasta).
// Sem App ID da Steam aqui: isso é do portal, nunca inventado em código.
function builderOverrides(edition) {
  if (resolveEdition(edition) !== "demo") return {};
  return {
    appId: "br.com.ordax.arca-de-noe.demo",
    productName: "Arca de Noe Demo",
    directories: { output: "release-demo" },
    win: { artifactName: "ArcaDeNoeDemo-${version}-win64" },
    linux: { artifactName: "ArcaDeNoeDemo-${version}-linux64" },
  };
}

// Gate do shell: na demo, conquista/stat não saem nem se o renderer pedir.
function steamFeatureAllowed(edition, feature) {
  const limits = limitsFor(edition);
  if (feature === "achievements") return limits.achievements === true;
  if (feature === "stats") return limits.stats === true;
  if (feature === "cloudSaves") return limits.cloudSaves === true;
  return false; // recurso desconhecido: não libera por padrão
}

// Teto de slots aplicado no shell (demo: 1). Slot fora do teto é recusado
// na escrita; leitura/listagem seguem livres p/ não esconder save existente.
function saveSlotAllowed(edition, existingSlots, slot) {
  const cap = limitsFor(edition).saveSlots;
  if (cap === null || cap === undefined) return true;
  const existing = Array.isArray(existingSlots) ? existingSlots : [];
  if (existing.includes(slot)) return true; // regravar o próprio slot sempre pode
  return existing.length < cap;
}

module.exports = {
  EDITIONS,
  DEMO_LIMITS,
  FULL_LIMITS,
  resolveEdition,
  limitsFor,
  editionInfo,
  builderOverrides,
  steamFeatureAllowed,
  saveSlotAllowed,
};
