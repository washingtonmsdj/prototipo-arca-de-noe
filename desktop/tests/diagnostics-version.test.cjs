// Rodada 4: diagnóstico (log rotativo sem dados pessoais, crash,
// tela de erro), versão/canal e plano do build Windows em CI.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  sanitize, formatLogLine, rotationPlan, createLogger,
  crashReport, rendererGoneMessage, errorPageHtml,
} = require("../lib/diagnostics.cjs");
const { resolveBuildInfo, parseBuildInfoFile } = require("../lib/version.cjs");
const { planSteps, forbiddenInDepot } = require("../scripts/build-windows-ci.cjs");

test("sanitize mascara usuário, e-mail, IP, SteamID e token", () => {
  const out = sanitize(
    "falha em C:\\Users\\ordax\\AppData e /home/ordax/jogo, " +
    "contato ordax@exemplo.com, ip 192.168.0.10, id 76561198000000000, token=abc123");
  assert.ok(!out.includes("ordax"), out);
  assert.ok(!out.includes("192.168"), out);
  assert.ok(!out.includes("76561198"), out);
  assert.ok(!out.includes("abc123"), out);
  assert.match(out, /<usuario>/);
});

test("sanitize não vaza credencial em Bearer, JSON citado nem UNC", () => {
  // Authorization: Bearer <token>: mascarar só a palavra Bearer
  // deixava o token inteiro no log que o jogador envia ao suporte.
  for (const raw of [
    "Authorization: Bearer segredo-bearer-1",
    "authorization=Basic segredo-basic-2",
    '{"token": "segredo-json-3", "api_key": "segredo-key-4"}',
    "cookie: session=segredo-cookie-5",
    "falha em \\\\servidor\\ordax\\saves e C:/Users/ordax/AppData",
  ]) {
    const out = sanitize(raw);
    assert.ok(!out.includes("segredo"), `${raw} => ${out}`);
    assert.ok(!out.includes("ordax"), `${raw} => ${out}`);
  }
});

test("sanitize não vaza IPv6, usuário com espaço nem JWT solto", () => {
  // A promessa é log sem IP nem nome de usuário: o mascaramento
  // só conhecia IPv4 e nome sem espaço — IPv6 inteiro, o sobrenome
  // de "C:\Users\Joao Silva\..." e JWT fora de chave=valor ficavam
  // no arca.log que o jogador anexa ao suporte.
  for (const raw of [
    "connect ECONNREFUSED 2804:14d:5c87:1234:abcd:ef01:2345:6789:443",
    "addr [fe80::1ff:fe23:4567:890a%12]:5178 falhou",
    "peer ::ffff:192.168.0.10 caiu",
    "falha em C:\\Users\\Joao Silva\\Documents\\save.json",
    "falha em /home/Joao Silva/jogo/save.json",
    "falha em \\\\servidor\\Joao Silva\\saves\\slot1.json",
    "jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0" +
      ".SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",
    "private_key=segredo-pk credential=segredo-cr",
  ]) {
    const out = sanitize(raw);
    assert.ok(!out.includes("2804:14d"), `${raw} => ${out}`);
    assert.ok(!out.includes("fe80"), `${raw} => ${out}`);
    assert.ok(!out.includes("192.168"), `${raw} => ${out}`);
    assert.ok(!out.includes("Silva"), `${raw} => ${out}`);
    assert.ok(!out.includes("eyJ"), `${raw} => ${out}`);
    assert.ok(!out.includes("segredo"), `${raw} => ${out}`);
  }
  // Hora e MAC não são IPv6: seguem legíveis p/ suporte.
  assert.equal(sanitize("boot 12:34:56 ok"), "boot 12:34:56 ok");
});

test("sanitize não vaza credencial em URL, Token/Digest nem SteamID legado", () => {
  // Credencial embutida na URL: o regex de e-mail mascarava só a
  // senha e o usuário ficava; esquema Token/Digest idem — o par
  // genérico mascarava a palavra do esquema e o valor ficava.
  for (const raw of [
    "GET https://joao.silva:vaza-senha-1@api.exemplo.com/v1 falhou",
    "Authorization: Token vaza-token-2",
    'Proxy-Authorization: Digest username="joao", response="vaza-digest-3"',
    "STEAM_0:1:12345678 conectou",
  ]) {
    const out = sanitize(raw);
    assert.ok(!out.includes("vaza"), `${raw} => ${out}`);
    assert.ok(!out.includes("joao"), `${raw} => ${out}`);
    assert.ok(!out.includes("12345678"), `${raw} => ${out}`);
  }
  // URL sem credencial e host seguem legíveis p/ suporte.
  assert.equal(
    sanitize("GET https://api.exemplo.com/v1?x=1 falhou"),
    "GET https://api.exemplo.com/v1?x=1 falhou");
  assert.match(
    sanitize("GET https://joao:vaza@api.exemplo.com/v1"),
    /api\.exemplo\.com/);
});

test("sanitize não vaza assinatura de URL assinada nem cookie além do primeiro", () => {
  // URL assinada de CDN/storage: a assinatura autoriza baixar o
  // pacote e ficava inteira no log (só token/secret eram chaves
  // conhecidas); idem code/key de query (OAuth/API). No header
  // Cookie, o par genérico mascarava só o primeiro cookie e os
  // seguintes (remember_me etc.) vazavam.
  for (const raw of [
    "GET https://cdn.exemplo.com/p.zip?X-Amz-Signature=vaza-sig-1&expires=123 falhou",
    "GET https://storage.exemplo.com/f?sig=vaza-sig-2&signature=vaza-sig-3 falhou",
    "GET https://storage.exemplo.com/f?X-Goog-Signature=vaza-sig-4 falhou",
    "GET https://api.exemplo.com/v1?code=vaza-code-5&key=vaza-key-6 falhou",
    "Cookie: tema=escuro; remember_me=vaza-cookie-7; pref=vaza-cookie-8",
  ]) {
    const out = sanitize(raw);
    assert.ok(!out.includes("vaza"), `${raw} => ${out}`);
  }
  // Parâmetro comum e code fora de query seguem legíveis p/ suporte.
  assert.equal(
    sanitize("GET https://api.exemplo.com/v1?x=1&expires=123 falhou"),
    "GET https://api.exemplo.com/v1?x=1&expires=123 falhou");
  assert.equal(sanitize("erro code=500 no boot"), "erro code=500 no boot");
});

test("sanitize não vaza valor de Authorization em esquema não listado", () => {
  // Bearer/Basic/Token/Digest tinham regra própria, mas ApiKey,
  // AWS4-HMAC-SHA256, Negotiate e OAuth caíam no par genérico,
  // que mascarava só o nome do esquema e deixava a credencial
  // (e Credential/Signature do AWS) inteira no log.
  for (const raw of [
    "Authorization: ApiKey vaza-apikey-1 falhou",
    "Proxy-Authorization: ApiKey vaza-apikey-2",
    "Authorization: AWS4-HMAC-SHA256 Credential=vaza-aws-3, SignedHeaders=host, Signature=vaza-aws-4",
    "Authorization: Negotiate vaza-negotiate-5",
    'Authorization: OAuth oauth_consumer_key="vaza-oauth-6", oauth_signature="vaza-oauth-7"',
    '{"authorization":"ApiKey vaza-json-8","status":500}',
  ]) {
    const out = sanitize(raw);
    assert.ok(!out.includes("vaza"), `${raw} => ${out}`);
  }
  // Esquema segue legível p/ suporte e o JSON vizinho não some.
  assert.match(sanitize("Authorization: ApiKey vaza-apikey-1"),
    /Authorization: ApiKey <oculto>/);
  assert.match(sanitize('{"authorization":"ApiKey vaza-json-8","status":500}'),
    /"status":500/);
});

test("sanitize não vaza SteamID3 nem perfil Steam com vanity", () => {
  // SteamID64 e legado já mascaravam, mas o formato SteamID3
  // ([U:1:...], [g:1:...] de clã) e a URL de perfil com vanity
  // (steamcommunity.com/id/<nome>) identificam a pessoa do mesmo
  // jeito e ficavam inteiros no arca.log de suporte.
  for (const raw of [
    "steamid [U:1:12345678] entrou",
    "clan [g:1:98765432] ok",
    "perfil https://steamcommunity.com/id/joaosilva falhou",
  ]) {
    const out = sanitize(raw);
    assert.ok(!out.includes("12345678"), `${raw} => ${out}`);
    assert.ok(!out.includes("98765432"), `${raw} => ${out}`);
    assert.ok(!out.includes("joaosilva"), `${raw} => ${out}`);
  }
  // Host e rota seguem legíveis p/ suporte; colchete comum não some.
  assert.match(
    sanitize("perfil https://steamcommunity.com/id/joaosilva falhou"),
    /steamcommunity\.com\/id\/<steamid>/);
  assert.equal(sanitize("boot [info] ok"), "boot [info] ok");
});

test("formatLogLine é uma linha só, com nível válido", () => {
  const line = formatLogLine({
    ts: "2026-12-15T00:00:00.000Z", level: "inventado",
    scope: "boot!", message: "linha1\nlinha2",
  });
  assert.equal(line.trim().split("\n").length, 1);
  assert.match(line, /\[info\] \[boot\]/);
});

test("logger grava, rotaciona e nunca lança", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "arca-log-"));
  const logger = createLogger(dir, { maxBytes: 300, maxFiles: 3 });
  for (let i = 0; i < 30; i++)
    assert.equal(logger.log("info", "boot", `mensagem numero ${i} com texto`), true);
  const files = fs.readdirSync(dir).sort();
  assert.deepEqual(files, ["arca.1.log", "arca.2.log", "arca.log"]);
  assert.ok(fs.statSync(path.join(dir, "arca.log")).size <= 400);
  assert.match(fs.readFileSync(path.join(dir, "arca.log"), "utf8"), /mensagem numero 29/);
  // Diretório impossível (arquivo no lugar): retorna false, não lança.
  const blocker = path.join(dir, "arquivo");
  fs.writeFileSync(blocker, "x");
  assert.equal(createLogger(path.join(blocker, "logs")).log("error", "x", "y"), false);
});

test("rotationPlan respeita o teto de arquivos", () => {
  assert.deepEqual(rotationPlan(1), ["arca.log"]);
  assert.deepEqual(rotationPlan(3), ["arca.log", "arca.1.log", "arca.2.log"]);
});

test("crashReport traz versão/plataforma e mascara stack", () => {
  const build = resolveBuildInfo({ packageVersion: "0.1.0", isPackaged: true });
  const report = crashReport({
    kind: "renderer", message: "boom", build,
    platform: "win32 x64", electron: "33.0.0",
    stack: "at C:\\Users\\ordax\\jogo\\main.cjs:1",
  });
  assert.match(report, /Arca de Noé 0\.1\.0 \(beta\)/);
  assert.ok(!report.includes("ordax"));
});

test("rendererGoneMessage: clean-exit não é erro, oom é amigável", () => {
  assert.equal(rendererGoneMessage("clean-exit"), null);
  assert.match(rendererGoneMessage("oom"), /memória/);
  assert.match(rendererGoneMessage("qualquer"), /travou/);
  // Motivo herdado do protótipo/coagido não é mensagem: cai na
  // genérica em vez de devolver função ou a chave coagida.
  for (const reason of ["constructor", "toString", "__proto__", ["oom"], null]) {
    assert.match(rendererGoneMessage(reason), /travou/, String(reason));
  }
});

test("errorPageHtml escapa mensagem e tem botões da ponte", () => {
  const html = errorPageHtml({
    message: '<script>alert(1)</script>',
    build: resolveBuildInfo({ packageVersion: "0.1.0", isPackaged: false }),
  });
  assert.ok(!html.includes("<script>alert"));
  assert.match(html, /openLogsFolder/);
  assert.match(html, /reloadGame/);
  assert.match(html, /0\.1\.0 \(dev\)/);
});

test("versão/canal: dev no repo, beta empacotado, release só declarado", () => {
  assert.equal(resolveBuildInfo({ packageVersion: "0.1.0", isPackaged: false }).channel, "dev");
  assert.equal(resolveBuildInfo({ packageVersion: "0.1.0", isPackaged: true }).channel, "beta");
  const rel = resolveBuildInfo({
    packageVersion: "0.1.0", isPackaged: true,
    declaredChannel: "release", buildSha: "ABCDEF123456",
  });
  assert.equal(rel.channel, "release");
  assert.equal(rel.label, "Arca de Noé 0.1.0 (release abcdef1)");
  assert.equal(rel.title, rel.label);
  // Canal/versão inválidos não inventam lançamento nem quebram.
  const bad = resolveBuildInfo({ packageVersion: "final!!", declaredChannel: "gold" });
  assert.equal(bad.version, "0.0.0");
  assert.equal(bad.channel, "dev");
});

test("versão/canal/sha só string declara: array não vira release", () => {
  // String(["release"]) é "release", String(["9.9.9"]) é versão e
  // String(["abcdef1"]) é sha: valor podre (package.json com
  // version em array, chamador com tipo errado) fazia build de
  // teste se passar por lançamento público no título/about/log,
  // furando a promessa do cabeçalho de lib/version.cjs.
  const podre = resolveBuildInfo({
    packageVersion: ["9.9.9"], declaredChannel: ["release"],
    isPackaged: true, buildSha: ["abcdef1234"],
  });
  assert.equal(podre.version, "0.0.0");
  assert.equal(podre.channel, "beta");
  assert.equal(podre.buildSha, null);
  assert.ok(!podre.label.includes("release"), podre.label);
  const objeto = resolveBuildInfo({
    packageVersion: { toString: () => "9.9.9" },
    declaredChannel: { toString: () => "release" },
    isPackaged: false, buildSha: 1234567,
  });
  assert.equal(objeto.version, "0.0.0");
  assert.equal(objeto.channel, "dev");
  assert.equal(objeto.buildSha, null);
});

test("parseBuildInfoFile tolera lixo", () => {
  assert.deepEqual(parseBuildInfoFile("não é json"), {});
  assert.deepEqual(
    parseBuildInfoFile('{"channel":"beta","buildSha":"abc1234","version":"0.1.0"}'),
    { declaredChannel: "beta", buildSha: "abc1234", version: "0.1.0" });
});

test("plano CI Windows: ordem, canal validado, depot sem SDK", () => {
  const steps = planSteps({ channel: "beta" });
  assert.deepEqual(steps.map((s) => `${s.cwd}:${s.args.join(" ")}`), [
    ".:install --no-audit --no-fund",
    ".:run build",
    "desktop:install --no-audit --no-fund",
    "desktop:run check",
    "desktop:run dist:win",
  ]);
  assert.throws(() => planSteps({ channel: "dev" }), /canal inválido/);
  assert.deepEqual(
    forbiddenInDepot(["Arca de Noe.exe", "steam_appid.txt", "steam_api64.dll", "resources/app.asar"]),
    ["steam_appid.txt", "steam_api64.dll"]);
});
