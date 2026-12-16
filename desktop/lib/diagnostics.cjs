// Diagnóstico p/ suporte — node puro, testável sem Electron.
// Log rotativo local SEM dados pessoais: caminhos de usuário, e-mails,
// IPs e tokens são mascarados antes de gravar. Nada sai da máquina:
// o jogador só envia o log se quiser, pelo canal de suporte.
const fs = require("node:fs");
const path = require("node:path");

const MAX_LINE_CHARS = 2000;
const DEFAULT_MAX_BYTES = 1024 * 1024; // 1 MB por arquivo
const DEFAULT_MAX_FILES = 5; // arca.log + arca.1..4.log

// IPv6 inteiro/comprimido, com zona (%12/%eth0) e cauda IPv4
// (::ffff:192.168.0.1). Exige "::" ou os 8 grupos: hora (12:34:56)
// e MAC (6 grupos) não são IP e seguem legíveis p/ suporte.
const IPV6_RE = new RegExp(
  "\\b(?:" +
  "(?:[0-9a-f]{1,4}:){1,6}:(?:\\d{1,3}\\.){3}\\d{1,3}|" +
  "::ffff:(?:\\d{1,3}\\.){3}\\d{1,3}|" +
  "(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|" +
  "(?:[0-9a-f]{1,4}:){1,7}:|" +
  "(?:[0-9a-f]{1,4}:){1,6}(?::[0-9a-f]{1,4}){1,6}|" +
  "::(?:[0-9a-f]{1,4}:)*[0-9a-f]{1,4}" +
  ")(?:%[0-9a-z]+)?\\b", "gi");

// Mascara o que identifica a pessoa/máquina. Ordem importa: caminho
// de usuário primeiro (contém o nome), depois o resto.
function sanitize(text) {
  return String(text ?? "")
    // Nome de usuário com espaço ("Joao Silva"): o segmento até o
    // próximo separador é o nome inteiro — parar no espaço deixava
    // o sobrenome no log (2026-12-16). Sem separador depois, vale
    // o token único de antes.
    .replace(/([A-Za-z]:\\Users\\)[^\\"'<>]+?(?=\\)/g, "$1<usuario>")
    .replace(/[A-Za-z]:\\Users\\[^\\\s"']+/g, "C:\\Users\\<usuario>")
    .replace(/([A-Za-z]:\/Users\/)[^/"'<>]+?(?=\/)/g, "$1<usuario>")
    .replace(/[A-Za-z]:\/Users\/[^/\s"']+/g, "C:/Users/<usuario>")
    // UNC \\servidor\usuario\...: servidor e conta identificam a rede.
    .replace(/\\\\[^\\"'<>]+?\\[^\\"'<>]+?(?=\\)/g,
      "\\\\<servidor>\\<usuario>")
    .replace(/\\\\[^\\\s"']+\\[^\\\s"']+/g, "\\\\<servidor>\\<usuario>")
    .replace(/(\/(?:home|Users)\/)[^/"'<>]+?(?=\/)/g, "$1<usuario>")
    .replace(/\/(?:home|Users)\/[^/\s"']+/g, "/home/<usuario>")
    // Credencial embutida na URL antes do e-mail: o regex de
    // e-mail mascarava só a senha (pass@host) e o usuário ficava
    // no log (2026-12-16). Host segue legível p/ suporte.
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^/\s@]+@/gi, "$1<oculto>@")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "<email>")
    // IPv6 antes do IPv4: só IPv4 mascarado deixava o endereço
    // inteiro (e a cauda ::ffff:) no log prometido sem IP.
    .replace(IPV6_RE, "<ip>")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "<ip>")
    .replace(/\b\d{17}\b/g, "<steamid>") // SteamID64
    .replace(/\bSTEAM_\d+:\d+:\d+\b/g, "<steamid>") // SteamID legado
    // SteamID3 ([U:1:...] jogador, [g:1:...] clã) e perfil com
    // vanity identificam a pessoa igual ao SteamID64/legado e
    // ficavam inteiros no log (2026-12-16). Host/rota legíveis.
    .replace(/\[[A-Za-z]:\d+:\d+(?::\d+)?\]/g, "<steamid>")
    .replace(/(steamcommunity\.com\/id\/)[^/\s"'?#]+/gi, "$1<steamid>")
    // Esquema de auth ANTES do par chave=valor: em
    // "Authorization: Bearer <token>" o par genérico mascarava só a
    // palavra Bearer e o token ficava inteiro no log (2026-12-16).
    // Token/Digest idem: o par genérico mascarava só a palavra do
    // esquema e o valor (e username/response do Digest) ficava.
    // Esquema não listado (ApiKey, AWS4-HMAC-SHA256, Negotiate,
    // OAuth) vazava igual: no header Authorization o valor inteiro
    // depois do esquema é credencial, seja qual for o esquema —
    // mascara até o fim da linha/valor citado, esquema legível.
    // Valor citado inteiro (JSON) fecha na aspa; header solto vai
    // até o fim da linha — parâmetro citado do OAuth
    // (oauth_signature="...") não pode parar a máscara na aspa.
    .replace(
      /\b((?:proxy-)?authorization["']?\s*[:=]\s*)(["'])([A-Za-z][\w.+-]*)\s+[^"'\r\n]+\2/gi,
      "$1$2$3 <oculto>$2")
    .replace(
      /\b((?:proxy-)?authorization\s*:\s*)([A-Za-z][\w.+-]*)\s+[^\r\n]+/gi,
      "$1$2 <oculto>")
    .replace(
      /\b((?:proxy-)?authorization\s*=\s*)([A-Za-z][\w.+-]*)\s+[^&\r\n]+/gi,
      "$1$2 <oculto>")
    .replace(/\bDigest\s+(?:[a-z]+=(?:"[^"]*"|[^,\s]+)(?:\s*,\s*)?)+/gi,
      "Digest <oculto>")
    .replace(/\b(Bearer|Basic|Token)\s+\S+/gi, "$1 <oculto>")
    // Header Cookie/Set-Cookie inteiro: o par genérico mascarava
    // só o primeiro cookie e remember_me/pref seguintes vazavam.
    .replace(/\b((?:set-)?cookie\s*:\s*)(?:[^;\s"']+=[^;\s"']*(?:\s*;\s*)?)+/gi,
      "$1<oculto>")
    // Assinatura de URL assinada (CDN/storage) e code/key de
    // query (OAuth/API) autorizam sozinhos; fora de query, code=
    // de erro segue legível p/ suporte (2026-12-16).
    .replace(/([?&](?:[\w-]*?(?:signature|sig)|code|key)=)[^&\s"']+/gi,
      "$1<oculto>")
    // Chave citada ou não ({"token": "x"}), valor citado ou solto.
    // Valor já mascarado com esquema ("ApiKey <oculto>") não é
    // remascarado: o esquema segue legível p/ suporte.
    .replace(
      /((?:token|senha|password|passwd|secret|authorization|api[_-]?key|private[_-]?key|credentials?|auth|cookie|session(?:id)?)["']?\s*[=:]\s*)(?!(?:"[A-Za-z][\w.+-]* <oculto>"|'[A-Za-z][\w.+-]* <oculto>'|[A-Za-z][\w.+-]* <oculto>))(?:"[^"]*"|'[^']*'|\S+)/gi,
      "$1<oculto>")
    // JWT solto, fora de chave=valor: header base64url começa em
    // eyJ e os três segmentos identificam a sessão do mesmo jeito.
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
      "<oculto>")
    .slice(0, MAX_LINE_CHARS);
}

const LEVELS = new Set(["info", "warn", "error", "crash"]);

function formatLogLine({ ts, level, scope, message }) {
  const safeLevel = LEVELS.has(level) ? level : "info";
  const safeScope = String(scope || "app").replace(/[^\w-]/g, "").slice(0, 24) || "app";
  const oneLine = sanitize(message).replace(/\s*\n\s*/g, " \\n ");
  return `${ts} [${safeLevel}] [${safeScope}] ${oneLine}\n`;
}

// Plano puro de rotação: nomes do mais novo p/ o mais velho.
function rotationPlan(maxFiles) {
  const names = ["arca.log"];
  for (let i = 1; i < maxFiles; i++) names.push(`arca.${i}.log`);
  return names;
}

function createLogger(dir, options = {}) {
  const maxBytes = options.maxBytes || DEFAULT_MAX_BYTES;
  const maxFiles = Math.max(1, options.maxFiles || DEFAULT_MAX_FILES);
  const now = options.now || (() => new Date());
  const file = path.join(dir, "arca.log");

  function rotateIfNeeded(incomingBytes) {
    let size = 0;
    try { size = fs.statSync(file).size; } catch { return; }
    if (size + incomingBytes <= maxBytes) return;
    const names = rotationPlan(maxFiles);
    // Apaga o mais velho e empurra os demais um passo.
    for (let i = names.length - 1; i >= 1; i--) {
      const from = path.join(dir, names[i - 1]);
      const to = path.join(dir, names[i]);
      try { fs.rmSync(to, { force: true }); fs.renameSync(from, to); } catch { /* segue */ }
    }
    if (maxFiles === 1) try { fs.rmSync(file, { force: true }); } catch { /* segue */ }
  }

  // Nunca lança: log que quebra o jogo é pior que log nenhum.
  function log(level, scope, message) {
    try {
      const line = formatLogLine({ ts: now().toISOString(), level, scope, message });
      fs.mkdirSync(dir, { recursive: true });
      rotateIfNeeded(Buffer.byteLength(line));
      fs.appendFileSync(file, line);
      return true;
    } catch {
      return false;
    }
  }

  return { log, dir, file };
}

// Relatório de crash: só o que suporte precisa p/ reproduzir.
function crashReport({ kind, message, stack, build, platform, electron }) {
  const lines = [
    `tipo: ${sanitize(kind || "desconhecido")}`,
    `versao: ${build ? build.label : "?"}`,
    `plataforma: ${sanitize(platform || "?")} electron: ${sanitize(electron || "?")}`,
    `erro: ${sanitize(message || "")}`,
  ];
  if (stack) lines.push(`stack: ${sanitize(stack)}`);
  return lines.join("\n");
}

// Motivos do Electron (render-process-gone) em linguagem de jogador.
const GONE_MESSAGES = {
  "clean-exit": null, // fechamento normal, não é erro
  killed: "O jogo foi encerrado pelo sistema (memória ou antivírus).",
  crashed: "A tela do jogo travou inesperadamente.",
  oom: "O jogo ficou sem memória. Feche outros programas e tente de novo.",
  "launch-failed": "O jogo não conseguiu iniciar a parte gráfica.",
  integrity: "Arquivos do jogo parecem corrompidos. Verifique a integridade na Steam.",
  "abnormal-exit": "O jogo fechou de forma inesperada.",
};

function rendererGoneMessage(reason) {
  if (reason === "clean-exit") return null;
  // Só motivo próprio da tabela: "constructor" herdava função do
  // protótipo como mensagem e ["oom"] coagia p/ a chave certa;
  // o resto cai na mensagem genérica de travamento.
  return typeof reason === "string" && Object.hasOwn(GONE_MESSAGES, reason)
    ? GONE_MESSAGES[reason]
    : GONE_MESSAGES.crashed;
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Tela de erro amigável (data: URL no main). Botões chamam a ponte
// do preload: abrir pasta de logs / tentar de novo. Sem stack na cara
// do jogador; o detalhe técnico fica no log.
function errorPageHtml({ message, build }) {
  const label = build ? build.label : "";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>Arca de Noé — algo deu errado</title>
<style>body{font-family:system-ui,sans-serif;background:#171310;color:#f0e6d8;
display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
main{max-width:520px;padding:32px}h1{font-size:22px}p{line-height:1.5;color:#cdbfa9}
button{background:#8a623d;color:#fff;border:0;border-radius:8px;padding:12px 18px;
margin:8px 8px 0 0;cursor:pointer;font-size:15px}button.alt{background:#3a322a}
small{color:#8d7f6a}</style></head><body><main>
<h1>Algo deu errado na arca</h1>
<p>${escapeHtml(message || "O jogo encontrou um erro inesperado.")}</p>
<p>Seu progresso salvo não foi apagado. Se o problema repetir, abra a
pasta de logs e envie o arquivo <b>arca.log</b> para o suporte —
ele não contém dados pessoais.</p>
<button onclick="window.arcaDesktop&&window.arcaDesktop.reloadGame()">Tentar de novo</button>
<button class="alt" onclick="window.arcaDesktop&&window.arcaDesktop.openLogsFolder()">Abrir pasta de logs</button>
<p><small>${escapeHtml(label)}</small></p>
</main></body></html>`;
}

module.exports = {
  sanitize, formatLogLine, rotationPlan, createLogger,
  crashReport, rendererGoneMessage, errorPageHtml, escapeHtml,
  DEFAULT_MAX_BYTES, DEFAULT_MAX_FILES,
};
