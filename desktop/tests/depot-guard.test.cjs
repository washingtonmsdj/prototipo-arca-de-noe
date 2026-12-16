const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { forbiddenInDepot, packageSourceFiles, forbiddenInPackageSource } =
  require("../lib/depot-guard.cjs");

function fixture(files, patterns) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arca-depot-guard-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({
    build: { files: patterns ||
      ["main.cjs", "lib/**", "steam/**", "steam-input/**", "app-dist/**", "package.json"] },
  }));
  for (const f of files) {
    const full = path.join(dir, f);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, "x");
  }
  return dir;
}

test("forbiddenInDepot nomeia steam_appid.txt e DLL do SDK, poupa o resto", () => {
  assert.deepEqual(
    forbiddenInDepot(["Arca de Noe.exe", "steam_appid.txt",
      "resources/app.asar", "steam/steam_api64.dll", "lib/steam.cjs"]),
    ["steam_appid.txt", "steam/steam_api64.dll"]);
});

test("fonte do pacote cobre steam/lib/app-dist, não só app-dist", () => {
  // Vermelho original: steam_appid.txt em steam/ e DLL em lib/
  // embarcavam no asar com readiness dizendo OK (só varria app-dist).
  const dir = fixture(["main.cjs", "steam/steam.cjs",
    "steam/steam_appid.txt", "lib/steam_api64.dll",
    "app-dist/index.html", "scripts/fora-do-pacote/steam_appid.txt"]);
  assert.deepEqual(forbiddenInPackageSource(dir).sort(),
    ["lib/steam_api64.dll", "steam/steam_appid.txt"]);
  assert.ok(packageSourceFiles(dir).includes("steam/steam.cjs"));
});

test("padrão build.files fora do contrato é erro nomeado, nunca varredura parcial", () => {
  const dir = fixture(["main.cjs"], ["main.cjs", "steam/*.txt"]);
  assert.throws(() => packageSourceFiles(dir), /steam\/\*\.txt/);
  const semFiles = fixture(["main.cjs"], []);
  assert.throws(() => packageSourceFiles(semFiles), /build\.files/);
});

test("literal que é diretório é erro nomeado, não varredura que pula o conteúdo", () => {
  // Vermelho original: files ["main.cjs", "steam"] listava só
  // "steam" e forbiddenInPackageSource devolvia [] com
  // steam/steam_appid.txt + steam_api64.dll dentro do diretório.
  const dir = fixture(
    ["main.cjs", "steam/steam_appid.txt", "steam/steam_api64.dll"],
    ["main.cjs", "steam"]);
  assert.throws(() => packageSourceFiles(dir), /contrato da guarda do depot: steam$/);
});

test("symlink de diretório dentro de pasta/** não esconde proibido do walk", () => {
  const dir = fixture(["fora/steam_appid.txt"], ["steam/**"]);
  fs.mkdirSync(path.join(dir, "steam"), { recursive: true });
  fs.symlinkSync(path.join(dir, "fora"), path.join(dir, "steam", "link"), "dir");
  assert.deepEqual(forbiddenInPackageSource(dir), ["steam/link/steam_appid.txt"]);
  // Ciclo de link não trava nem duplica a varredura.
  fs.symlinkSync(path.join(dir, "steam"), path.join(dir, "fora", "volta"), "dir");
  assert.deepEqual(forbiddenInPackageSource(dir), ["steam/link/steam_appid.txt"]);
});

test("fonte real do pacote está limpa hoje", () => {
  const desktopDir = path.resolve(__dirname, "..");
  assert.deepEqual(forbiddenInPackageSource(desktopDir), []);
});
