// Edição demo como produto separado: flag, limites, gates do shell.
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  resolveEdition, limitsFor, editionInfo, builderOverrides,
  steamFeatureAllowed, saveSlotAllowed, DEMO_LIMITS,
} = require("../lib/edition.cjs");
const { editionFromArgv } = require("../scripts/prepare-dist.cjs");
const { demoBuilderConfig } = require("../scripts/build-demo.cjs");
const { parseBuildInfoFile } = require("../lib/version.cjs");

test("edição ausente é full, declarada inválida fecha restritiva (demo)", () => {
  assert.equal(resolveEdition("demo"), "demo");
  assert.equal(resolveEdition(" DEMO "), "demo");
  assert.equal(resolveEdition("full"), "full");
  assert.equal(resolveEdition(""), "full");
  assert.equal(resolveEdition(undefined), "full");
  // Declarado inválido fecha restritivo: typo na demo não vaza full.
  assert.equal(resolveEdition("demoo"), "demo");
  assert.equal(resolveEdition("  "), "full"); // branco = ausente
  assert.equal(resolveEdition(123), "demo");
  const invalid = editionInfo("demoo");
  assert.equal(invalid.declaredInvalid, true);
  assert.equal(invalid.declaredEdition, "demoo");
  assert.equal(invalid.isDemo, true);
  assert.equal(invalid.limits.maxDeck, 1);
  assert.equal(invalid.limits.floodPhase, false);
  assert.equal(steamFeatureAllowed("demoo", "achievements"), false);
  assert.equal(editionInfo("demo").declaredInvalid, false);
  assert.equal(editionInfo().declaredInvalid, false);
  assert.equal(editionInfo().declaredEdition, null);
  assert.equal(editionFromArgv(["node", "x"]), "full");
  assert.equal(editionFromArgv(["node", "x", "--edition", "demo"]), "demo");
  assert.equal(parseBuildInfoFile('{"edition":"demo"}').edition, "demo");
  assert.equal(parseBuildInfoFile("lixo").edition, undefined);
  // Declarada não-string não some no parse: sumir caía em full e
  // vazava o completo pela demo ({"edition":123} -> {} -> full).
  for (const declared of ["123", "true", "0", "false", "{}", '["demo"]']) {
    const parsed = parseBuildInfoFile(`{"edition":${declared}}`);
    const info = editionInfo(parsed.edition);
    assert.equal(info.declaredInvalid, true, declared);
    assert.equal(info.isDemo, true, declared);
    assert.equal(steamFeatureAllowed(parsed.edition, "achievements"),
      false, declared);
  }
  // Não-string direto na lib também não coage: o build-manifest é
  // lido do JSON sem filtro em main.cjs e String(["full"]) é
  // "full" — {"edition":["full"]} abria o completo como válido.
  for (const declared of [["full"], ["demo"], true, {}, 0]) {
    const info = editionInfo(declared);
    assert.equal(info.declaredInvalid, true, JSON.stringify(declared));
    assert.equal(info.isDemo, true, JSON.stringify(declared));
    assert.equal(steamFeatureAllowed(declared, "achievements"), false);
  }
  // null/ausente é ausência de declaração, não declaração inválida.
  assert.equal(parseBuildInfoFile('{"edition":null}').edition, undefined);
  assert.equal(parseBuildInfoFile("{}").edition, undefined);
});

test("limites da demo são o corte declarado e estão congelados", () => {
  const info = editionInfo("demo");
  assert.equal(info.isDemo, true);
  assert.equal(info.productName, "Arca de Noe Demo");
  assert.equal(info.limits.maxDeck, 1);
  assert.equal(info.limits.floodPhase, false);
  assert.equal(info.limits.saveSlots, 1);
  assert.equal(info.limits.wishlistCta, true);
  assert.ok(Object.isFrozen(DEMO_LIMITS));
  assert.equal(limitsFor("full").maxDeck, 3);
  assert.equal(editionInfo().isDemo, false);
});

test("demo é produto separado no electron-builder", () => {
  assert.deepEqual(builderOverrides("full"), {});
  const base = {
    appId: "br.com.ordax.arca-de-noe", productName: "Arca de Noe",
    directories: { output: "release" },
    win: { target: "dir", icon: "build/icon.ico", artifactName: "ArcaDeNoe-${version}-win64" },
    linux: { target: "dir", icon: "build/icon.png" },
    files: ["main.cjs"],
  };
  const demo = demoBuilderConfig(base);
  assert.equal(demo.appId, "br.com.ordax.arca-de-noe.demo");
  assert.equal(demo.productName, "Arca de Noe Demo");
  assert.equal(demo.directories.output, "release-demo");
  assert.match(demo.win.artifactName, /^ArcaDeNoeDemo-/);
  assert.equal(demo.win.icon, "build/icon.ico"); // herda o resto
  assert.deepEqual(demo.files, ["main.cjs"]);
  assert.equal(base.appId, "br.com.ordax.arca-de-noe"); // base intacta
});

test("gates do shell: demo sem conquista/stat/cloud, completo com", () => {
  for (const f of ["achievements", "stats", "cloudSaves"]) {
    assert.equal(steamFeatureAllowed("demo", f), false, f);
    assert.equal(steamFeatureAllowed("full", f), true, f);
  }
  assert.equal(steamFeatureAllowed("full", "desconhecido"), false);
});

test("teto de slots: demo 1 slot, regravar o próprio sempre pode", () => {
  assert.equal(saveSlotAllowed("demo", [], "slot1"), true);
  assert.equal(saveSlotAllowed("demo", ["slot1"], "slot1"), true);
  assert.equal(saveSlotAllowed("demo", ["slot1"], "slot2"), false);
  assert.equal(saveSlotAllowed("full", ["a", "b", "c"], "d"), true);
});
