"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { discoverSyntaxFiles, checkSyntax } = require("../lib/check-syntax.cjs");

function tempRoot(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "arca-check-syntax-"));
  for (const [name, code] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), code);
  }
  return root;
}

test("descoberta recursiva ignora tests e saída gerada", () => {
  const root = tempRoot({
    "main.cjs": "\"use strict\";\n",
    "lib/novo.cjs": "\"use strict\";\n",
    "lib/sub/deep.cjs": "\"use strict\";\n",
    "tests/x.test.cjs": "\"use strict\";\n",
    "app-dist/copia.cjs": "\"use strict\";\n",
    "release/copia.cjs": "\"use strict\";\n",
    "node_modules/pkg/index.cjs": "\"use strict\";\n",
    "lib/nota.txt": "não é código\n",
  });
  assert.deepEqual(discoverSyntaxFiles(root),
    ["lib/novo.cjs", "lib/sub/deep.cjs", "main.cjs"]);
});

test("zero descoberto reprova, não fecha verde sem prova", () => {
  const root = tempRoot({ "tests/x.test.cjs": "\"use strict\";\n" });
  assert.throws(() => checkSyntax(root), /nenhum \.cjs descoberto/);
});

test("arquivo novo quebrado reprova (o falso verde da lista manual)", () => {
  const root = tempRoot({
    "main.cjs": "\"use strict\";\n",
    "lib/novo-quebrado.cjs": "\"use strict\";\nconst x = ;\n",
  });
  const { files, failures } = checkSyntax(root);
  assert.equal(files.length, 2);
  assert.deepEqual(failures.map((f) => f.file), ["lib/novo-quebrado.cjs"]);
});

test("shebang e return de topo valem (semântica CommonJS)", () => {
  const root = tempRoot({
    "scripts/gerador.cjs": "#!/usr/bin/env node\n\"use strict\";\nreturn;\n",
  });
  assert.deepEqual(checkSyntax(root).failures, []);
});

test("desktop real: sintaxe de todo .cjs fonte confere na suíte", () => {
  // main.cjs/preload.cjs e os impressores de scripts/ nenhum teste
  // carrega: sem conferir aqui, sintaxe quebrada neles fechava o
  // passo desktop do gate e o CI verdes (só o check manual pegava).
  const root = path.join(__dirname, "..");
  const { files, failures } = checkSyntax(root);
  assert.ok(files.includes("main.cjs"), "main.cjs na descoberta");
  assert.ok(files.includes("preload.cjs"), "preload.cjs na descoberta");
  assert.deepEqual(failures, []);
});

test("desktop real: descoberta cobre fonte e check usa descoberta", () => {
  const root = path.join(__dirname, "..");
  const files = discoverSyntaxFiles(root);
  for (const expected of [
    "main.cjs", "preload.cjs", "lib/build-cli.cjs",
    "lib/check-syntax.cjs", "scripts/check-syntax.cjs",
    "steam/steam.cjs",
  ]) assert.ok(files.includes(expected), expected);
  const check = require("../package.json").scripts.check;
  assert.ok(check.startsWith("node scripts/check-syntax.cjs &&"), check);
  assert.ok(!check.includes("node --check"), check);
  // Os passos que a cadeia manual carregava além da sintaxe ficam.
  for (const step of [
    "make-achievement-icons.cjs --check",
    "make-steam-input.cjs --check",
    "qa-gate.mjs --only=desktop",
    "prepare-dist.cjs --dry-run",
  ]) assert.ok(check.includes(step), step);
});
