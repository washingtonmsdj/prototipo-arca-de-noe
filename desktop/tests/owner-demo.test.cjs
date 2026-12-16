// Rodada 16: checklist executável do dono, VDFs SteamPipe só com
// ID real e estado honesto da demo. Sem valor inventado em nenhum.
const test = require("node:test");
const assert = require("node:assert/strict");

const { OWNER_RETURN_FIELDS, OWNER_MEDIA_GATE, renderOwnerChecklist } =
  require("../lib/owner-checklist.cjs");
const { steamPipeFiles, appBuildVdf } =
  require("../lib/steampipe-templates.cjs");
const { evaluateDemoReadiness } = require("../lib/demo-readiness.cjs");
const { DEMO_LIMITS } = require("../lib/edition.cjs");
const { demoBuilderConfig } = require("../scripts/build-demo.cjs");

test("checklist do dono: ordem executável e campos em branco", () => {
  const text = renderOwnerChecklist();
  const conta = text.indexOf("Conta Steamworks");
  const app = text.indexOf("App base e depots");
  const demo = text.indexOf("App da demo");
  assert.ok(conta !== -1 && conta < app && app < demo);
  for (const f of OWNER_RETURN_FIELDS) assert.ok(text.includes(f.rotulo), f.campo);
  assert.match(text, /_{10,}/); // campo em branco, não valor
  // Nada inventado: sem App ID numérico, preço ou data ISO.
  assert.doesNotMatch(text, /App ID \d/);
  assert.doesNotMatch(text, /(R\$|US\$|\$)\s?\d/);
  assert.doesNotMatch(text, /\b20\d\d-\d\d-\d\d\b/);
  // Segredo nunca é pedido ao dono.
  assert.match(text, /nunca\s+enviar à equipe/);
  assert.ok(!OWNER_RETURN_FIELDS.some((f) =>
    /senha|guard|banc/i.test(f.campo + f.rotulo)));
});

test("checklist do dono: página/demo não anunciam animal temporário como arte final", () => {
  // Decisão do dono (2026-12-16): animais atuais temporários. Quem
  // aperta o botão no portal é o dono — a trava tem de estar na
  // folha dele, não só nos planos da equipe.
  assert.equal(OWNER_MEDIA_GATE.animalsTemporary, true);
  assert.equal(OWNER_MEDIA_GATE.finalArtClaimAllowed, false);
  const text = renderOwnerChecklist();
  assert.match(text, /animais atuais temporários/);
  assert.match(text, /sem anunciar a modelagem atual como arte final/);
  // Mídia/build enviada p/ revisão identificada e provada no smoke
  // de produção obrigatório — nada de build enxugada quebrada.
  assert.match(text, /smoke de produção/);
  assert.match(text, /build identificada/);
});

test("SteamPipe: só gera com ID real e nunca promove sozinho", () => {
  assert.throws(() => steamPipeFiles({}), /App ID/);
  assert.throws(() => steamPipeFiles({ appId: "abc", depotId: "1" }), /App ID/);
  assert.throws(() => steamPipeFiles({ appId: "123", depotId: "" }), /Depot ID/);
  assert.throws(() => appBuildVdf({ appId: "0", depotId: "1" }), /App ID/);
  // uint32 é o teto de AppId_t/DepotId_t: acima dele o ID é
  // impossível e não gera VDF "pronto" que só quebra no steamcmd;
  // array não coage p/ ID válido (String(["123"]) é "123").
  assert.throws(() => steamPipeFiles({ appId: "4294967296", depotId: "1" }), /App ID/);
  assert.throws(() => steamPipeFiles({ appId: "1", depotId: "99999999999999999999" }), /Depot ID/);
  assert.throws(() => steamPipeFiles({ appId: ["123"], depotId: "1" }), /App ID/);
  assert.throws(() => steamPipeFiles({ appId: true, depotId: "1" }), /App ID/);
  assert.ok(steamPipeFiles({ appId: "4294967295", depotId: 4294967295 })
    ["app_build_4294967295.vdf"]);
  // IDs de exemplo só neste teste, p/ provar o formato.
  const files = steamPipeFiles({ appId: "123", depotId: "124", desc: 'beta "x"' });
  assert.deepEqual(Object.keys(files).sort(),
    ["app_build_123.vdf", "depot_build_124.vdf"]);
  const app = files["app_build_123.vdf"];
  assert.match(app, /"appid" "123"/);
  assert.match(app, /"124" "depot_build_124\.vdf"/);
  assert.match(app, /"preview" "1"/);
  assert.match(app, /"setlive" ""/); // upload não põe no ar
  assert.doesNotMatch(app, /"setlive" "(default|beta)"/);
  assert.doesNotMatch(app, /beta "x"/); // aspas da desc neutralizadas
  const depot = files["depot_build_124.vdf"];
  assert.match(depot, /"depotid" "124"/);
  assert.match(depot, /"fileexclusion" "steam_appid\.txt"/);
});

test("demo: shell pronto não vira publicável sem os bloqueios externos", () => {
  const base = {
    appId: "br.com.ordax.arca-de-noe", productName: "Arca de Noe",
    directories: { output: "release" }, win: {}, linux: {},
  };
  const ok = evaluateDemoReadiness({
    manifest: { edition: "demo", limits: { ...DEMO_LIMITS } },
    builderConfig: demoBuilderConfig(base),
    forbiddenFiles: [],
  });
  assert.equal(ok.shellReady, true);
  assert.equal(ok.publishable, false);
  assert.deepEqual(ok.externalBlockers.map((b) => b.id),
    ["corte-na-cena", "cta-wishlist", "app-demo-portal", "build-windows-demo"]);

  // app-dist do jogo completo não é demo, mesmo com config certa.
  const full = evaluateDemoReadiness({
    manifest: { edition: "full", limits: { edition: "full" } },
    builderConfig: demoBuilderConfig(base),
    forbiddenFiles: [],
  });
  assert.equal(full.shellReady, false);
  assert.ok(full.blockers.includes("manifest-demo"));
  assert.ok(full.blockers.includes("limites-no-manifest"));

  const semManifest = evaluateDemoReadiness({});
  assert.equal(semManifest.shellReady, false);
  assert.equal(semManifest.publishable, false);
});
