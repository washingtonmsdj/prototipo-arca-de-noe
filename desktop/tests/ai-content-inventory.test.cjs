"use strict";

// Rodada 29: inventário de IA pré-gerada a partir do repo, sem
// inventar uso/autoria/modelo; dono confirma o que o repo não prova.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  AI_CONTENT_INVENTORY,
  renderAiContentInventory,
  validateAiContentInventory,
} = require("../lib/ai-content-inventory.cjs");

const repoRoot = path.join(__dirname, "..", "..");
const readDoc = (name) => fs.readFileSync(path.join(repoRoot, "docs", name), "utf8");
const normalize = (s) => s.replace(/^>\s?/gm, "").replace(/\s+/g, " ").trim();

test("inventário válido, interno e com confirmação do dono", () => {
  assert.deepEqual(validateAiContentInventory(), []);
  assert.equal(AI_CONTENT_INVENTORY.submitted, false);
  assert.equal(AI_CONTENT_INVENTORY.publishable, false);
  assert.equal(AI_CONTENT_INVENTORY.ownerMustConfirm, true);
});

test("evidência do repo: pranchas image_gen, derivados e ausências", () => {
  const byId = Object.fromEntries(AI_CONTENT_INVENTORY.entries.map((e) => [e.id, e]));
  assert.equal(byId["arte-conceito-boards"].evidence, "confirmado-no-repo");
  assert.match(byId["arte-conceito-boards"].detailPt, /image_gen/);
  assert.match(byId["arte-conceito-boards"].detailPt, /não expostos/);
  assert.equal(byId["icone-executavel"].status, "declarar-se-entrar");
  assert.equal(byId["capsulas-rascunho"].status, "declarar-se-entrar");
  assert.match(byId["capsulas-rascunho"].detailPt, /rascunho-conceito-nao-publicar/);
  assert.match(byId["capsulas-rascunho"].detailPt, /animais atuais temporários/i);
  assert.match(byId["capsulas-rascunho"].detailPt, /sem anunciar a modelagem atual como arte final/);
  assert.equal(byId["audio-e-voz"].status, "declarar");
  assert.match(byId["audio-e-voz"].detailPt, /procedural WebAudio/);
  assert.match(byId["audio-e-voz"].detailPt, /sem palavras/);
  assert.doesNotMatch(byId["audio-e-voz"].detailPt, /não há áudio/);
  // Animais atuais são temporários (dono, 2026-12-16): o inventário
  // não pode apresentá-los como modelagem final nem esconder a troca.
  assert.match(byId["modelos-procedurais-codigo"].detailPt, /animais atuais são temporários/);
  assert.match(byId["modelos-procedurais-codigo"].detailPt, /sem anunciar a modelagem atual como arte final/);
  assert.match(byId["modelos-procedurais-codigo"].detailEn, /current animals are temporary/);
  assert.ok(
    AI_CONTENT_INVENTORY.ownerConfirmations.some((item) => /modelagem final dos animais/.test(item)),
    "confirmação do dono precisa cobrir a modelagem final dos animais",
  );
  assert.equal(byId["ia-ao-vivo"].status, "ausente");
  assert.equal(byId["fora-do-pacote"].status, "nao-entra");
});

test("sem prova no repo não vira afirmação: GLBs e modelo", () => {
  const byId = Object.fromEntries(AI_CONTENT_INVENTORY.entries.map((e) => [e.id, e]));
  assert.equal(byId["glbs-blender"].status, "revisar-com-dono");
  assert.equal(byId["glbs-blender"].evidence, "sem-prova-no-repo");
  for (const lang of ["pt", "en"]) {
    const text = renderAiContentInventory(lang);
    assert.doesNotMatch(
      text,
      /\b(ChatGPT|GPT-\d|Claude|Midjourney|Stable Diffusion|DALL[- ]?E|Runway|Sora)\b/i,
    );
    assert.match(text, /image_gen/);
  }
  assert.match(renderAiContentInventory("pt"), /não submetido/);
  assert.match(renderAiContentInventory("en"), /not submitted/);
});

test("caminhos de evidência existem no repo", () => {
  for (const entry of AI_CONTENT_INVENTORY.entries) {
    for (const p of entry.paths) {
      assert.ok(fs.existsSync(path.join(repoRoot, p)), `${entry.id}: ${p}`);
    }
  }
});

test("docs espelham o inventário e a descrição candidata", () => {
  const steam = normalize(readDoc("STEAM.md"));
  const pagina = normalize(readDoc("PAGINA-STEAM.md"));
  assert.match(steam, /Inventário de IA pré-gerada \(rodada 29\)/);
  assert.match(steam, /ai:inventory/);
  assert.match(pagina, /IA pré-gerada — inventário \(rodada 29\)/);
  for (const block of [
    AI_CONTENT_INVENTORY.candidateDisclosurePt,
    AI_CONTENT_INVENTORY.candidateDisclosureEn,
  ]) {
    assert.ok(pagina.includes(normalize(block)), `bloco ausente em PAGINA-STEAM: ${block.slice(0, 60)}…`);
  }
});
