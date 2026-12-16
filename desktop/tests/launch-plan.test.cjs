// Rodada 11: roteiro de lançamento ordenado, dono marcado,
// sem data/preço/App ID inventados; suporte com rollback/hotfix.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { PHASES, LAUNCH_STEPS, evaluateLocalReadiness, renderChecklist } =
  require("../lib/launch-plan.cjs");

test("fases na ordem do lançamento, do conta ao suporte", () => {
  assert.deepEqual(PHASES.map((p) => p.id), [
    "conta", "app-depots", "pagina", "build-beta", "demo",
    "next-fest", "beta-fechado", "release", "suporte",
  ]);
  const order = new Map(PHASES.map((p, i) => [p.id, i]));
  let last = -1;
  for (const step of LAUNCH_STEPS) {
    assert.ok(order.has(step.phase), step.id);
    assert.ok(order.get(step.phase) >= last, `fora de ordem: ${step.id}`);
    last = order.get(step.phase);
  }
  // IDs únicos e toda fase tem ao menos um gate de parada.
  assert.equal(new Set(LAUNCH_STEPS.map((s) => s.id)).size, LAUNCH_STEPS.length);
  for (const phase of PHASES)
    assert.ok(LAUNCH_STEPS.some((s) => s.phase === phase.id && s.gate), phase.id);
});

test("o que depende do dono está marcado como dono", () => {
  const byId = new Map(LAUNCH_STEPS.map((s) => [s.id, s]));
  for (const id of ["conta-steamworks", "conta-steam-direct", "app-criar",
    "pagina-preco", "fest-escolher", "release-go-nogo", "release-botao"])
    assert.equal(byId.get(id).owner, "dono", id);
  // Revisões são da Valve, não promessa da equipe.
  assert.equal(byId.get("pagina-revisao").owner, "valve");
  assert.equal(byId.get("build-revisao").owner, "valve");
});

test("mídia da página e da demo não anuncia animais temporários como arte final", () => {
  const byId = new Map(LAUNCH_STEPS.map((s) => [s.id, s]));
  for (const id of ["pagina-material", "demo-material"]) {
    assert.match(byId.get(id).title, /animais atuais temporários/, id);
    assert.match(byId.get(id).title, /sem anunciar a modelagem atual como arte final/, id);
  }
});

test("nenhuma data, preço ou App ID inventados no roteiro", () => {
  const text = renderChecklist();
  assert.doesNotMatch(text, /\b20\d\d-\d\d-\d\d\b/); // sem data ISO
  assert.doesNotMatch(text, /(R\$|US\$|\$)\s?\d/); // sem preço
  assert.doesNotMatch(text, /App ID \d/); // sem App ID numérico
  assert.match(text, /GATE/);
  assert.match(text, /rollback/i);
});

test("prontidão local não finge portal: dono segue pendente", () => {
  const ok = evaluateLocalReadiness({
    docsSteam: true, docsPagina: true, achievements: 32,
    steamInput: true, achievementIcons: 32,
    supportTemplates: true, forbiddenFiles: [],
  });
  assert.equal(ok.readyLocally, true);
  assert.ok(ok.ownerPending.includes("release-botao"));
  const bad = evaluateLocalReadiness({ forbiddenFiles: ["steam_appid.txt"] });
  assert.equal(bad.readyLocally, false);
  assert.ok(bad.blockers.includes("sem-arquivo-proibido"));
});

test("templates de suporte: log manual, sem pedir senha", () => {
  const dir = path.join(__dirname, "..", "support");
  for (const f of ["README.md", "bug-report-pt-BR.md", "bug-report-en.md",
    "release-notes-template.md", "incident-post-template.md"])
    assert.ok(fs.existsSync(path.join(dir, f)), f);
  const pt = fs.readFileSync(path.join(dir, "bug-report-pt-BR.md"), "utf8");
  assert.match(pt, /não envia nada sozinho/);
  assert.match(pt, /Não envie senha/);
  const readme = fs.readFileSync(path.join(dir, "README.md"), "utf8");
  assert.match(readme, /P0/);
  assert.match(readme, /rollback/);
});
