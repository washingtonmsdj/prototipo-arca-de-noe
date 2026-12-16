"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  parseBuildWindowsArgs,
  parsePrepareDistArgs,
  parseBuildDemoArgs,
} = require("../lib/build-cli.cjs");

test("build-windows: válido, =valor e canal por env", () => {
  assert.deepEqual(parseBuildWindowsArgs([], {}),
    { channel: "beta", dryRun: false });
  assert.deepEqual(parseBuildWindowsArgs(["--channel", "release", "--dry-run"], {}),
    { channel: "release", dryRun: true });
  assert.deepEqual(parseBuildWindowsArgs(["--channel=release"], {}),
    { channel: "release", dryRun: false });
  assert.deepEqual(parseBuildWindowsArgs([], { ARCA_CHANNEL: "release" }),
    { channel: "release", dryRun: false });
});

test("build-windows: typo/desconhecido/sem valor/repetido é erro de uso", () => {
  for (const argv of [
    ["--dryrun"], ["--chanel", "release"], ["--channel"],
    ["--channel", "--dry-run"], ["--channel="], ["--channel", "dev"],
    ["--channel", "beta", "--channel", "release"],
    ["--dry-run", "--dry-run"], ["beta"],
  ]) assert.throws(() => parseBuildWindowsArgs(argv, {}), /uso:/, argv.join(" "));
  assert.throws(() => parseBuildWindowsArgs([], { ARCA_CHANNEL: "dev" }), /uso:/);
  assert.throws(() => parseBuildWindowsArgs([], { ARCA_CHANNEL: "" }), /uso:/);
});

test("prepare-dist: --edition=demo é demo, não full silencioso", () => {
  assert.deepEqual(parsePrepareDistArgs([]), { edition: "full", dryRun: false });
  assert.deepEqual(parsePrepareDistArgs(["--edition", "demo", "--dry-run"]),
    { edition: "demo", dryRun: true });
  assert.deepEqual(parsePrepareDistArgs(["--edition=demo"]),
    { edition: "demo", dryRun: false });
  for (const argv of [
    ["--dryrun"], ["--edtion", "demo"], ["--edition"], ["--edition="],
    ["--edition", "Demo2"], ["--edition", "demo", "--edition", "full"],
    ["--dry-run", "--dry-run"],
  ]) assert.throws(() => parsePrepareDistArgs(argv), /uso:/, argv.join(" "));
});

test("build-demo: plataforma única e --print-config exato", () => {
  assert.deepEqual(parseBuildDemoArgs([]), { platform: "win", printConfig: false });
  assert.deepEqual(parseBuildDemoArgs(["--linux", "--print-config"]),
    { platform: "linux", printConfig: true });
  for (const argv of [
    ["--linx"], ["--print-confg"], ["--win", "--linux"],
    ["--linux", "--linux"], ["--print-config", "--print-config"],
  ]) assert.throws(() => parseBuildDemoArgs(argv), /uso:/, argv.join(" "));
});

const { parseCheckArgs, parseNoArgs } = require("../lib/build-cli.cjs");

test("geradores --check: typo não regenera em silêncio", () => {
  assert.deepEqual(parseCheckArgs("make-steam-input.cjs", []), { check: false });
  assert.deepEqual(parseCheckArgs("make-steam-input.cjs", ["--check"]),
    { check: true });
  for (const argv of [
    ["--chek"], ["--check=true"], ["--check", "--check"], ["check"],
  ]) assert.throws(() => parseCheckArgs("make-steam-input.cjs", argv),
    /uso:/, argv.join(" "));
});

test("make-icon sem argumentos: qualquer flag é erro de uso", () => {
  assert.deepEqual(parseNoArgs("make-icon.cjs", []), {});
  for (const argv of [["--check"], ["--chek"], ["extra"]])
    assert.throws(() => parseNoArgs("make-icon.cjs", argv),
      /uso:/, argv.join(" "));
});

const {
  parseReadinessArgs, parseSteampipeArgs, parseLangArgs,
} = require("../lib/build-cli.cjs");

test("readiness --strict: typo não vira falso verde", () => {
  assert.deepEqual(parseReadinessArgs("demo-readiness.cjs", []),
    { json: false, strict: false, checklist: false });
  assert.deepEqual(
    parseReadinessArgs("demo-readiness.cjs", ["--json", "--strict"]),
    { json: true, strict: true, checklist: false });
  assert.deepEqual(
    parseReadinessArgs("launch-readiness.cjs", ["--checklist"],
      { checklist: true }),
    { json: false, strict: false, checklist: true });
  for (const argv of [
    ["--stric"], ["--jsonn"], ["--strict=true"], ["--strict", "--strict"],
    ["--checklist"],
  ]) assert.throws(() => parseReadinessArgs("demo-readiness.cjs", argv),
    /uso:/, argv.join(" "));
  assert.throws(() => parseReadinessArgs("launch-readiness.cjs",
    ["--checklis"], { checklist: true }), /uso:/);
});

test("steampipe: --out sem valor não imprime achando que gravou", () => {
  assert.deepEqual(
    parseSteampipeArgs(["--app-id", "123", "--depot-id=456"]),
    { appId: "123", depotId: "456", desc: undefined, out: undefined });
  assert.deepEqual(
    parseSteampipeArgs(["--app-id", "123", "--depot-id", "456",
      "--desc", "beta", "--out", "/tmp/vdf"]),
    { appId: "123", depotId: "456", desc: "beta", out: "/tmp/vdf" });
  for (const argv of [
    ["--app-id", "123", "--depot-id", "456", "--out"],
    ["--app-id", "123", "--depot-id", "456", "--outt", "/tmp/vdf"],
    ["--app-id", "--depot-id", "456"],
    ["--app-id", "123", "--app-id", "124", "--depot-id", "456"],
    ["--app-id=", "--depot-id", "456"],
    ["extra"],
  ]) assert.throws(() => parseSteampipeArgs(argv), /uso:/, argv.join(" "));
});

test("impressores --en: typo não imprime PT achando que é EN", () => {
  assert.deepEqual(parseLangArgs("build-budget.cjs", []), { lang: "pt" });
  assert.deepEqual(parseLangArgs("build-budget.cjs", ["--en"]),
    { lang: "en" });
  assert.deepEqual(
    parseLangArgs("demo-page.cjs", ["--en", "--fest"], { "--fest": "fest" }),
    { lang: "en", fest: true });
  assert.deepEqual(
    parseLangArgs("demo-page.cjs", [], { "--fest": "fest" }),
    { lang: "pt", fest: false });
  for (const argv of [["--enn"], ["--en=true"], ["--en", "--en"], ["en"]])
    assert.throws(() => parseLangArgs("build-budget.cjs", argv),
      /uso:/, argv.join(" "));
  assert.throws(() => parseLangArgs("demo-page.cjs", ["--festa"],
    { "--fest": "fest" }), /uso:/);
});

test("chave herdada do protótipo não é flag declarada", () => {
  // booleans["constructor"]/["toString"]/["__proto__"] herdam do
  // protótipo: argumento desconhecido com esse nome era aceito em
  // silêncio e o script rodava de verdade (prepare full, build
  // real). Só chave própria declara flag, boolean ou com valor.
  for (const arg of ["constructor", "toString", "__proto__",
    "hasOwnProperty"]) {
    assert.throws(() => parseBuildWindowsArgs([arg], {}), /uso:/, arg);
    assert.throws(() => parsePrepareDistArgs([arg]), /uso:/, arg);
    assert.throws(() => parseNoArgs("make-icon.cjs", [arg]), /uso:/, arg);
    assert.throws(() => parseSteampipeArgs([arg, "123"]), /uso:/, arg);
    assert.throws(() => parseLangArgs("build-budget.cjs", [arg]),
      /uso:/, arg);
  }
});

test("make-capsules.py: --check não regenera cápsulas/manifesto", (t) => {
  const { spawnSync } = require("node:child_process");
  const { statSync } = require("node:fs");
  const path = require("node:path");
  const script = path.join(__dirname, "..", "scripts", "make-capsules.py");
  const manifesto = path.join(__dirname, "..", "press-kit", "capsules",
    "manifesto.json");
  const before = statSync(manifesto).mtimeMs;
  for (const argv of [["--check"], ["--plan"], ["extra"]]) {
    const run = spawnSync("python3", [script, ...argv],
      { encoding: "utf8" });
    if (run.error && run.error.code === "ENOENT") {
      t.skip("python3 ausente neste ambiente");
      return;
    }
    assert.equal(run.status, 2, argv.join(" "));
    assert.match(run.stderr, /uso:/, argv.join(" "));
  }
  assert.equal(statSync(manifesto).mtimeMs, before);
});
