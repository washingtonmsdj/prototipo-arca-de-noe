// Versão e canal do jogo — node puro, testável sem Electron.
// A versão vem do desktop/package.json (hoje 0.1.0, pré-lançamento);
// nenhum número de lançamento é inventado aqui. O canal só vira
// "release" quando o build declara (ARCA_CHANNEL ou build-info.json
// gravado pelo script de CI): pacote sem declaração é "beta", rodando
// do repo é "dev". Assim build de teste nunca se passa por final.
const CHANNELS = new Set(["dev", "beta", "release"]);
const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

function resolveChannel({ declared, isPackaged }) {
  // Só string declara: String(["release"]) é "release" e valor
  // podre fazia build de teste se passar por lançamento público
  // (2026-12-16), mesma régua de edition/steampipe-templates.
  const value = typeof declared === "string"
    ? declared.trim().toLowerCase() : "";
  if (CHANNELS.has(value)) return value;
  return isPackaged ? "beta" : "dev";
}

function resolveBuildInfo({ packageVersion, declaredChannel, isPackaged, buildSha } = {}) {
  // Idem versão/sha: String(["9.9.9"]) inventava versão no
  // título/log e String(["abcdef1"]) carimbava sha falso.
  const version = typeof packageVersion === "string" &&
      VERSION_RE.test(packageVersion)
    ? packageVersion
    : "0.0.0";
  const channel = resolveChannel({ declared: declaredChannel, isPackaged });
  const sha = typeof buildSha === "string" &&
      /^[0-9a-f]{7,40}$/i.test(buildSha)
    ? buildSha.slice(0, 7).toLowerCase()
    : null;
  const label = `Arca de Noé ${version} (${channel}${sha ? ` ${sha}` : ""})`;
  return {
    name: "Arca de Noé",
    version,
    channel,
    buildSha: sha,
    label,
    title: label, // título da janela: versão sempre visível p/ suporte
    about: `${label}\nConstrução da arca em 3D. Build ${channel} — ` +
      (channel === "release"
        ? "versão pública."
        : "versão de teste, ainda não é o lançamento."),
  };
}

// build-info.json gravado pelo CI (desktop/scripts/build-windows-ci.cjs).
// Conteúdo inválido é ignorado, nunca quebra o boot.
function parseBuildInfoFile(text) {
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== "object") return {};
    const parsed = {
      declaredChannel: typeof data.channel === "string" ? data.channel : undefined,
      buildSha: typeof data.buildSha === "string" ? data.buildSha : undefined,
      version: typeof data.version === "string" ? data.version : undefined,
    };
    // Edição declarada não-string (123, true, {}, ["demo"]) NÃO
    // some: descartá-la fazia editionInfo cair em "full" e vazava
    // o jogo completo pelo app da demo (provado 2026-12-16:
    // {"edition":123} -> {} -> full), furando a regra restritiva
    // de lib/edition.cjs que só valia p/ string inválida. Vira a
    // declaração serializada, que editionInfo marca inválida e
    // fecha demo. null/ausente segue ausente (full em dev).
    // Canal/versão/sha não-string podem sumir: o fallback deles
    // nunca é release nem versão inventada.
    if (data.edition !== undefined && data.edition !== null)
      parsed.edition = typeof data.edition === "string"
        ? data.edition : JSON.stringify(data.edition);
    return parsed;
  } catch {
    return {};
  }
}

module.exports = { resolveBuildInfo, resolveChannel, parseBuildInfoFile, CHANNELS };
