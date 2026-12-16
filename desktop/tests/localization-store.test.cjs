"use strict";

// Rodada 35: localização declarada na loja a partir do estado
// real PT/EN, sem marcar inglês na interface até QA/shell.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  LOCALIZATION_STORE,
  allLocalizationStoreText,
  renderLocalizationStore,
  validateLocalizationStore,
} = require("../lib/localization-store.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();
const byId = Object.fromEntries(LOCALIZATION_STORE.areas.map((a) => [a.id, a]));
const byLang = Object.fromEntries(
  LOCALIZATION_STORE.steamLanguageTable.map((row) => [row.id, row]),
);

test("declaração válida, sem página nem idioma inventado", () => {
  assert.deepEqual(validateLocalizationStore(), []);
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
    assert.equal(LOCALIZATION_STORE[flag], false, flag);
  }
  const text = allLocalizationStoreText();
  assert.doesNotMatch(
    text,
    /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|R\$\s?\d|US\$\s?\d|App ID[:\s]+\d|store\.steampowered\.com\/app\/\d|[\w.+-]+@[\w-]+\.[\w.]+/,
  );
  assert.doesNotMatch(text, /\bship\b/i);
});

test("tabela do portal: só PT-BR na interface, resto sem marcar", () => {
  assert.equal(byLang["pt-BR"].interface.mark, true);
  assert.equal(byLang["en-US"].interface.mark, false);
  for (const row of LOCALIZATION_STORE.steamLanguageTable) {
    assert.equal(row.fullAudio.mark, false, row.id);
    assert.equal(row.subtitles.mark, false, row.id);
  }
  assert.match(byLang["en-US"].interface.notePt, /QA de localização/);
  assert.match(byLang["pt-BR"].subtitles.notePt, /não de diálogo/);
  assert.match(byLang["en-US"].subtitles.notePt, /não é legenda de diálogo/);
});

test("estado por área: PT completo, EN na build nomeado", () => {
  assert.equal(byId["pt-br-jogo-completo"].state, "completo");
  assert.equal(byId["en-casca-hud-paineis"].state, "parcial");
  assert.match(byId["en-casca-hud-paineis"].evidencePt, /nomes EN dos 162 grupos/);
  assert.equal(byId["en-codice-diario-objetivos"].state, "parcial");
  assert.match(byId["en-codice-diario-objetivos"].evidencePt, /51 verbetes/);
  assert.match(byId["en-codice-diario-objetivos"].evidencePt, /19 entradas/);
  assert.equal(byId["en-paineis-restantes"].state, "parcial");
  assert.equal(byId["en-pagina-conquistas-acoes"].state, "en-pronto-fora-do-jogo");
  assert.match(
    byId["en-pagina-conquistas-acoes"].limitationPt,
    /não autoriza marcar inglês/,
  );
  assert.equal(byId["dublagem-qualquer-idioma"].state, "nao-existe");
  assert.equal(byId["outros-idiomas"].state, "nao-existe");
  for (const area of LOCALIZATION_STORE.areas) {
    assert.ok(area.evidencePt, area.id);
    assert.ok(area.limitationPt, area.id);
  }
});

test("texto candidato PT/EN com o que falta e sem promessa", () => {
  const { pt, en } = LOCALIZATION_STORE.candidateWording;
  assert.match(pt, /português brasileiro completo na interface/);
  assert.match(pt, /inglês já pode ser escolhido nas configurações/);
  assert.match(pt, /51 verbetes/);
  assert.match(pt, /19 entradas/);
  assert.match(pt, /Não há dublagem em nenhum idioma/);
  assert.match(en, /Brazilian Portuguese is complete in the interface/);
  assert.match(en, /English can already be selected in settings/);
  assert.match(en, /51 entries/);
  assert.match(en, /no voice acting in any language/);
  assert.doesNotMatch(
    `${pt}\n${en}`,
    /inglês completo|english (is )?complete|fully localized in english|full voice acting/i,
  );
});

test("render PT/EN e docs espelham a declaração", () => {
  assert.match(
    renderLocalizationStore("pt"),
    /página fora do ar, português brasileiro completo, inglês na build sem marcar na interface/,
  );
  assert.match(
    renderLocalizationStore("en"),
    /page not live, Brazilian Portuguese complete, English in the build but not listed as interface language/,
  );
  assert.match(renderLocalizationStore("pt"), /\[x\] Interface/);
  assert.match(renderLocalizationStore("pt"), /## Estado de idioma por área/);
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Localização declarada na loja \(rodada 35\)/);
  assert.match(steam, /localization:store/);
  assert.match(steam, /códice de 51 verbetes com corpo/);
  assert.match(steam, /EN ainda não se marca como inglês na interface/);
  assert.match(pagina, /Idiomas declarados sem inglês completo \(rodada 35\)/);
  assert.match(pagina, /só português brasileiro na interface/);
});
