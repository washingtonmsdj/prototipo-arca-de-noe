"use strict"

// Página Steam EN completa (rodada 18, frente 7) — conjunto colável no
// Steamworks, localizado a partir da PT atual de docs/PAGINA-STEAM.md e
// seguindo docs/GLOSSARIO.md (en-US; ark nunca ship; bitumen na loja;
// light opening, nunca window; not clean; kind, nunca species).
//
// Nada aqui autoriza publicar: cada afirmação segue os gates do §7 de
// PAGINA-STEAM.md e só entra na página quando a prova existir na build.
// Sem data, sem preço, sem App ID. Nome EN não decidido (colisão de
// marca a conferir) — "Noah's Ark" é o título de trabalho da página.

const STORE_PAGE_EN = {
  name: "Noah's Ark",
  shortDescription:
    "Build the ark at the text's dimensions — 300 × 50 × 30 cubits, three decks, gopher wood and bitumen — alongside Noah's family, prepare the enclosures and bring the animals aboard two by two. A building game faithful to Genesis 6–9, exploring what the text leaves open.",
  about: [
    "**Three hundred cubits long. Fifty wide. Thirty high.**",
    "*Noah's Ark* is a third-person building game about the work of Genesis 6: raising, piece by piece, the structure of Genesis 6 — not a ship, with no mast, sail or rudder, but the *tevah*: a box that preserves, sealed with bitumen inside and out, with three decks, compartments for every group of animals, a light opening beneath the covering and a single side door.",
    "You are Noah, six hundred years old, working alongside the seven of your family — eight people in all. Fell the gopher wood, gather the bitumen, haul, deliver and raise the modules of the work — cradles, hull, frames, decks, ramps, covering, enclosures and stores — while the neighbors watch without understanding. As each enclosure is ready, the animals come two by two: seven pairs of the clean animals and the birds, one pair of the rest, the great animals below, the birds on the upper deck, every group in its compartment, with food stored for all.",
    "**Faithful to the text, honest about the gaps.** The game follows what Genesis 6–9 states — dimensions, materials, three decks, one door, eight people, pairs of animals — and explores what the text leaves open with research, not invention: what gopher wood was, how the light opening ventilated the decks, how the game's 1,092 planning units fit, ate and were cared for over more than a year. An in-game codex separates, for every decision, what is **text**, what is **grounded reconstruction** and what is **later tradition** — so you always know where the Bible ends and the work of reconstruction begins.",
  ],
  features: [
    "The ark at the text's dimensions — 300 × 50 × 30 cubits (≈135 m long with the adopted cubit; 135–156 m range) — explorable inside and out, with three decks, ramps, enclosures and the side door.",
    "Modular construction with dependencies: no raising the covering before the frames.",
    "The family as your crew: give orders to gather, haul and build to the seven helpers who will enter the ark with you.",
    "162 reconstructed animal groups with body envelopes calibrated by group and posture, housed in 128 enclosure modules.",
    "A source codex: text, inference and tradition, labeled.",
    "No combat, no invented villain: the challenge is the work, the time and the care.",
  ],
  // Só se um dia for Acesso Antecipado (recomendação atual: não usar).
  // Colchetes são placeholders honestos, nunca promessa datada.
  earlyAccess: {
    why: "**Why Early Access?** The full arc is already playable, from the building site to the rainbow. Early Access would be for polish with the community — final animal modeling (the current models are temporary), balance and hardware proof — not for finishing the story.",
    currentState: "**Current state:** [honest list of what exists].",
    planned: "**Planned:** [short, datable list].",
    saves: "Saves may be reset in major updates.",
  },
  privacy:
    "No account of our own, no ads, no analytics, no telemetry. Saves use Steam Cloud and achievements are platform features.",
  // Estado honesto de idioma: EN na casca/HUD/painéis/objetivos/códice/
  // diário/nomes; tela de erro do shell ainda PT-BR e QA de localização
  // em hardware pendente. Listar "English" na interface só depois dos
  // dois (STEAM.md, localização) — até lá, EN só descrito no texto.
  languageDisclosure:
    "English can be selected in settings: menus, HUD, panels, objectives, the codex, the family journal and animal group names are in English; the desktop shell error screen is still in Brazilian Portuguese.",
  matureContent:
    "No player combat or gore. The biblical narrative deals with human violence, destruction by the flood and off-screen deaths; after leaving the ark, there is a burnt offering of clean animals treated soberly, with no staged slaughter or reward.",
}

const PROHIBITED = [
  // Glossário: termos que a EN nunca usa como termo do jogo.
  { re: /\bunclean\b/i, why: "not clean, nunca unclean" },
  { re: /\bimpure\b/i, why: "not clean, nunca impure" },
  { re: /\bspecies\b/i, why: "kind, nunca species" },
  { re: /\bwindow\b/i, why: "light opening, nunca window" },
  { re: /\bcypress\b/i, why: "espécie do gofer é vazio" },
  { re: /\bshipyard\b/i, why: "building site, nunca shipyard" },
  { re: /\bneighbours\b|\blabelled\b/i, why: "en-US: neighbors/labeled" },
  { re: /\bfloating chest\b/i, why: "tevah = a box that preserves" },
  { re: /\bgreatest work\b/i, why: "sem superlativo de loja" },
  { re: /\brainbow reward\b/i, why: "arco é sinal, não prêmio" },
]

function allText(page = STORE_PAGE_EN) {
  return [
    page.name,
    page.shortDescription,
    ...page.about,
    ...page.features,
    page.earlyAccess.why,
    page.earlyAccess.currentState,
    page.earlyAccess.planned,
    page.earlyAccess.saves,
    page.privacy,
    page.languageDisclosure,
    page.matureContent,
  ].join("\n")
}

function validateStorePageEn(page = STORE_PAGE_EN) {
  const problems = []
  if (page.shortDescription.length > 300) {
    problems.push(`descrição curta EN com ${page.shortDescription.length} > 300 caracteres`)
  }
  const text = allText(page)
  for (const { re, why } of PROHIBITED) {
    if (re.test(text)) problems.push(`termo proibido ${re}: ${why}`)
  }
  // "ship" só na negação explícita ("not a ship"), nunca como termo.
  const shipUses = text.match(/\bship\b/gi) || []
  const negated = text.match(/\bnot a ship\b/gi) || []
  if (shipUses.length !== negated.length) {
    problems.push("ship fora da negação 'not a ship'")
  }
  // Números que a PT afirma e a EN não pode perder nem inventar.
  for (const required of ["300 × 50 × 30", "1,092", "162", "128", "135–156", "Genesis 6–9"]) {
    if (!text.includes(required)) problems.push(`número/referência ausente na EN: ${required}`)
  }
  // Sem data, preço ou App ID inventados.
  if (/\$\s?\d|R\$\s?\d|\b20\d\d\b|App ID\s*\d/i.test(text)) {
    problems.push("data/preço/App ID na página EN")
  }
  // EA (se um dia): o arco inteiro já é jogável até o arco (19 beats
  // provados) — o texto não pode vender como fase futura o ano dentro,
  // que já existe, nem esconder que os animais atuais são temporários
  // (decisão do dono, 2026-12-16).
  const ea = page.earlyAccess.why
  if (/next phase|year inside the ark.*developing|developing.*year inside/i.test(ea)) {
    problems.push("EA promete como futura fase que já é jogável")
  }
  if (!/full arc is already playable/i.test(ea)) {
    problems.push("EA sem declarar o arco inteiro já jogável")
  }
  if (!/temporary/i.test(ea)) {
    problems.push("EA sem declarar animais atuais temporários")
  }
  return problems
}

module.exports = { STORE_PAGE_EN, validateStorePageEn, allText }
