"use strict";

// Livro de licenças de modelos externos de animais (rodadas 48–49,
// frente 7). Modo teste/referência apenas, por decisão do dono:
// NENHUM asset externo foi adotado ou embarcado, e o produto final
// usa animais próprios. Só CC0 e CC-BY (com versão) são aceitas até
// para teste por padrão; NC/ND/SA e "grátis" sem licença explícita
// ficam fora. Cada candidato de teste precisa provar fonte, autor,
// licença, data e arquivo; crédito CC-BY é obrigatório e CC0 recebe
// crédito voluntário. Origem por IA declarada pela fonte entra no
// inventário de IA; "desconhecido" bloqueia até o uso em teste.

const ACCEPTED_LICENSES = ["CC0-1.0", "CC-BY-3.0", "CC-BY-4.0"];

const REQUIRED_FIELDS = [
  "id", "animalGroup", "title", "sourceName", "sourceUrl", "author",
  "license", "licenseUrl", "accessedOn", "originalFile", "localFile",
  "sha256", "modifications", "creditText", "creditLocation",
  "aiOrigin", "status",
];

const EXTERNAL_ASSET_LICENSES = {
  status: "modo-teste-referencia-sem-asset-adotado",
  usageMode: "teste-referencia-comparacao",
  adoptedCount: 0,
  shippedExternalCount: 0,
  finalProductExternalAssetsAllowed: false,
  finalProductAnimals: "proprios",
  // Decisão do dono (2026-12-16): os animais próprios atuais são
  // temporários; modelagem final melhor depois, sem mudar
  // envelope/recinto/quantidade e sem anunciar a atual como arte final.
  animalsTemporary: true,
  finalArtClaimAllowed: false,
  entries: [],
  acceptedLicenses: ACCEPTED_LICENSES,
  requiredFields: REQUIRED_FIELDS,
  // Modelo de entrada (não é asset): copiar e preencher por candidato.
  entryTemplate: {
    id: "", animalGroup: "", title: "", sourceName: "", sourceUrl: "",
    author: "", license: "", licenseUrl: "", accessedOn: "AAAA-MM-DD",
    originalFile: "", localFile: "", sha256: "",
    modifications: "nenhuma | escala | retextura | rig | outro (descrever)",
    creditText: "", creditLocation: "livro de teste/referência; produto final não embarca o asset",
    aiOrigin: "nao | sim (declarado pela fonte) | desconhecido",
    status: "candidato-teste | testado | rejeitado",
  },
  rulesPt: [
    "Só CC0-1.0 e CC-BY-3.0/4.0 entram por padrão; NC, ND, SA, editorial ou sem licença explícita ficam fora.",
    "Guardar evidência da licença na data do download (página/arquivo da fonte), não só o link vivo.",
    "CC-BY exige crédito com autor, título, fonte, licença e indicação de modificações; CC0 recebe crédito voluntário no mesmo livro.",
    "Modelo modificado declara o que mudou; envelope/colisão do grupo continuam mandando.",
    "Origem por IA: registrar o que a fonte declara; desconhecido bloqueia até o teste e sim entra no inventário de IA da Steam.",
    "Uso externo é só teste, referência e comparação (decisão do dono): produto final usa animais próprios, sem depender de asset externo embarcado.",
    "Arquivo externo de teste fica fora do pacote final, da página, do trailer e do press kit como animal do produto.",
    "Se uma referência inspirar um animal próprio, registrar a inspiração; geometria, material e rig finais são nossos.",
    "Nenhum asset externo é adotado nesta política: status aprovado/adotado é inválido e adotados/embarcados ficam em 0.",
    "Animais próprios atuais temporários (decisão do dono, 2026-12-16): modelagem final melhor depois, sem mudar envelope/recinto/quantidade e sem anunciar a modelagem atual como arte final em página, trailer ou press; referência externa segue só teste/comparação e não vira atalho para a modelagem final.",
  ],
  rulesEn: [
    "Only CC0-1.0 and CC-BY-3.0/4.0 are accepted by default; NC, ND, SA, editorial or no explicit license stays out.",
    "Keep license evidence from the download date (source page/file), not just the live link.",
    "CC-BY requires credit with author, title, source, license and a note of changes; CC0 gets voluntary credit in the same ledger.",
    "Modified models declare what changed; the group's envelope/collision still rule.",
    "AI origin: record what the source declares; unknown blocks even testing and yes enters the Steam AI inventory.",
    "External use is test, reference and comparison only (owner decision): the final product uses our own animals, with no shipped external asset dependency.",
    "External test files stay out of the final package, store page, trailer and press kit as product animals.",
    "If a reference inspires one of our animals, record the inspiration; final geometry, material and rig are ours.",
    "No external asset is adopted under this policy: approved/adopted status is invalid and adopted/shipped counts stay at 0.",
    "Current own animals are temporary (owner decision, 2026-12-16): better final modeling later, without changing envelope/enclosure/quantity and without presenting the current modeling as final art on the store page, trailer or press; external references stay test/comparison only and never become a shortcut to the final modeling.",
  ],
};

function validateEntry(entry) {
  const problems = [];
  for (const field of REQUIRED_FIELDS) {
    if (!entry[field] || typeof entry[field] !== "string") {
      problems.push(`campo obrigatório vazio: ${field}`);
    }
  }
  if (entry.license && !ACCEPTED_LICENSES.includes(entry.license)) {
    problems.push(`licença fora do padrão aceito: ${entry.license}`);
  }
  if (entry.accessedOn && !/^\d{4}-\d{2}-\d{2}$/.test(entry.accessedOn)) {
    problems.push("accessedOn deve ser AAAA-MM-DD");
  }
  if (entry.sha256 && !/^[a-f0-9]{64}$/i.test(entry.sha256)) {
    problems.push("sha256 inválido");
  }
  if (/^(aprovado|adotado|approved|adopted)$/i.test(entry.status || "")) {
    problems.push("política atual: externo só teste/referência; adoção no produto final proibida");
  }
  if (entry.status && !/^(candidato-teste|testado|rejeitado)$/.test(entry.status)) {
    problems.push("status deve ser candidato-teste, testado ou rejeitado");
  }
  if (/desconhecido/i.test(entry.aiOrigin || "")) {
    problems.push("origem por IA desconhecida bloqueia até o teste");
  }
  if (/^CC-BY/.test(entry.license || "") && !entry.creditText) {
    problems.push("CC-BY exige texto de crédito");
  }
  return problems;
}

function validateLedger(ledger = EXTERNAL_ASSET_LICENSES) {
  const problems = [];
  if (ledger.usageMode !== "teste-referencia-comparacao") {
    problems.push("usageMode deve ser teste-referencia-comparacao");
  }
  if (ledger.adoptedCount !== 0) {
    problems.push("adoptedCount deve ficar em 0 no modo teste/referência");
  }
  if (ledger.shippedExternalCount !== 0) {
    problems.push("shippedExternalCount deve ficar em 0 no modo teste/referência");
  }
  if (ledger.finalProductExternalAssetsAllowed !== false) {
    problems.push("produto final não pode embarcar asset externo nesta política");
  }
  if (ledger.finalProductAnimals !== "proprios") {
    problems.push("animais do produto final devem ser próprios");
  }
  if (ledger.animalsTemporary !== true) {
    problems.push("animais próprios atuais devem ser declarados temporários (dono, 2026-12-16)");
  }
  if (ledger.finalArtClaimAllowed !== false) {
    problems.push("modelagem atual não pode ser anunciada como arte final");
  }
  if (!(ledger.rulesPt || []).some((r) => /temporári/i.test(r) && /sem anunciar a modelagem atual como arte final/i.test(r))) {
    problems.push("rulesPt deve declarar animais temporários sem anúncio como arte final");
  }
  if (!(ledger.rulesEn || []).some((r) => /temporary/i.test(r) && /without presenting the current modeling as final art/i.test(r))) {
    problems.push("rulesEn deve declarar animais temporários sem anúncio como arte final");
  }
  for (const entry of ledger.entries) {
    problems.push(...validateEntry(entry).map((p) => `${entry.id || "?"}: ${p}`));
  }
  return problems;
}

function renderLedger(lang = "pt") {
  const en = lang === "en";
  const lines = [
    en
      ? "EXTERNAL ANIMAL MODEL LICENSE LEDGER — test/reference only; no external asset adopted or shipped."
      : "LIVRO DE LICENÇAS DE MODELOS EXTERNOS DE ANIMAIS — só teste/referência; nenhum asset externo adotado ou embarcado.",
    "",
    en ? `Accepted by default: ${ACCEPTED_LICENSES.join(", ")}.` : `Aceitas por padrão: ${ACCEPTED_LICENSES.join(", ")}.`,
    en
      ? `Adopted: ${EXTERNAL_ASSET_LICENSES.adoptedCount}. Shipped external: ${EXTERNAL_ASSET_LICENSES.shippedExternalCount}. Final-product animals: our own.`
      : `Adotados: ${EXTERNAL_ASSET_LICENSES.adoptedCount}. Externos embarcados: ${EXTERNAL_ASSET_LICENSES.shippedExternalCount}. Animais do produto final: próprios.`,
    "",
    ...(en ? EXTERNAL_ASSET_LICENSES.rulesEn : EXTERNAL_ASSET_LICENSES.rulesPt).map((r) => `- ${r}`),
    "",
    en ? "## Entry template" : "## Modelo de entrada",
    "",
    ...REQUIRED_FIELDS.map((f) => `- ${f}: ${EXTERNAL_ASSET_LICENSES.entryTemplate[f]}`),
    "",
    en ? "## Final-product credits" : "## Créditos no produto final",
    "",
    en
      ? "- No external model credits in the final product; external files are test/reference only."
      : "- Nenhum crédito de modelo externo no produto final; arquivos externos são só teste/referência.",
    "",
    en ? "## Test/reference credits" : "## Créditos de teste/referência",
    "",
    ...(EXTERNAL_ASSET_LICENSES.entries.filter((e) => e.creditText).length
      ? EXTERNAL_ASSET_LICENSES.entries.filter((e) => e.creditText).map((e) => `- ${e.creditText} (${e.license}; ${e.status})`)
      : [en ? "- No external test/reference credits yet." : "- Nenhum crédito externo de teste/referência ainda."]),
  ];
  return lines.join("\n") + "\n";
}

module.exports = { ACCEPTED_LICENSES, REQUIRED_FIELDS, EXTERNAL_ASSET_LICENSES, validateEntry, validateLedger, renderLedger };
