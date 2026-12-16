"use strict";

// CLI estrita dos scripts desktop que escrevem/executam (Agente 4,
// 2026-12-16):
// os três liam flags com includes/indexOf — argumento desconhecido
// era ignorado em silêncio. "--dryrun" digitado errado no
// build-windows-ci disparava o build real (npm install na raiz);
// "--edition=demo" no prepare-dist não casava com indexOf e o
// pacote saía FULL achando que era demo; "--linx"/"--print-confg"
// no build-demo caíam em win/build de verdade. Mesma classe do
// "--plna" da captura press-kit. Inválido aqui lança com o uso e
// quem chama sai 2 antes de escrever/executar qualquer coisa.

function usageError(script, usage, detail) {
  return new Error(`${detail} — uso: ${script} ${usage}`);
}

// Flags booleanas + flags com valor (forma "--nome valor" e
// "--nome=valor"), sem desconhecida, repetida ou sem valor.
// valued: { flag, key } ou mapa { "--nome": "key", ... }.
function parseFlags(script, usage, argv, { booleans, valued }) {
  const valuedMap = !valued ? {}
    : valued.flag ? { [valued.flag]: valued.key } : valued;
  const seen = new Set();
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const eq = arg.indexOf("=");
    const name = eq === -1 ? arg : arg.slice(0, eq);
    if (seen.has(name))
      throw usageError(script, usage, `argumento repetido: ${name}`);
    // Só chave própria declara flag: booleans["constructor"]/
    // ["toString"]/["__proto__"] herdam do protótipo e argumento
    // desconhecido com esse nome era aceito em silêncio — o
    // prepare-dist rodava full e o build-windows build real
    // (provado 2026-12-16). Mesma régua no mapa de valor.
    if (Object.hasOwn(booleans, name) && eq === -1) {
      seen.add(name);
      out[booleans[name]] = true;
    } else if (Object.hasOwn(valuedMap, name)) {
      seen.add(name);
      const value = eq === -1 ? argv[++i] : arg.slice(eq + 1);
      if (value === undefined || value === "" || value.startsWith("--"))
        throw usageError(script, usage, `${name} exige um valor`);
      out[valuedMap[name]] = value;
    } else {
      throw usageError(script, usage, `argumento desconhecido: ${arg}`);
    }
  }
  return out;
}

const WINDOWS_USAGE = "[--channel beta|release] [--dry-run]";
function parseBuildWindowsArgs(argv = [], env = {}) {
  const parsed = parseFlags("build-windows-ci.cjs", WINDOWS_USAGE, argv, {
    booleans: { "--dry-run": "dryRun" },
    valued: { flag: "--channel", key: "channel" },
  });
  const channel = parsed.channel ?? env.ARCA_CHANNEL ?? "beta";
  if (!["beta", "release"].includes(channel))
    throw usageError("build-windows-ci.cjs", WINDOWS_USAGE,
      `canal inválido: ${JSON.stringify(channel)} (use beta ou release)`);
  return { channel, dryRun: parsed.dryRun ?? false };
}

const PREPARE_USAGE = "[--edition demo|full] [--dry-run]";
function parsePrepareDistArgs(argv = []) {
  const parsed = parseFlags("prepare-dist.cjs", PREPARE_USAGE, argv, {
    booleans: { "--dry-run": "dryRun" },
    valued: { flag: "--edition", key: "edition" },
  });
  const edition = (parsed.edition ?? "full").toLowerCase();
  if (edition !== "demo" && edition !== "full")
    throw usageError("prepare-dist.cjs", PREPARE_USAGE,
      `--edition inválido: ${JSON.stringify(parsed.edition)} (use demo ou full)`);
  return { edition, dryRun: parsed.dryRun ?? false };
}

const DEMO_USAGE = "[--win | --linux] [--print-config]";
function parseBuildDemoArgs(argv = []) {
  const parsed = parseFlags("build-demo.cjs", DEMO_USAGE, argv, {
    booleans: {
      "--win": "win", "--linux": "linux", "--print-config": "printConfig",
    },
  });
  if (parsed.win && parsed.linux)
    throw usageError("build-demo.cjs", DEMO_USAGE,
      "--win e --linux juntos: escolha uma plataforma");
  return {
    platform: parsed.linux ? "linux" : "win",
    printConfig: parsed.printConfig ?? false,
  };
}

// Geradores com --check (make-steam-input, make-achievement-icons):
// liam includes("--check") — "--chek" digitado errado REGENERAVA os
// arquivos em disco com exit 0 achando que só conferia (provado pelo
// mtime). make-icon nem lia argv: "--check" também regenerava.
function parseCheckArgs(script, argv = []) {
  const parsed = parseFlags(script, "[--check]", argv, {
    booleans: { "--check": "check" },
  });
  return { check: parsed.check ?? false };
}

function parseNoArgs(script, argv = []) {
  parseFlags(script, "(sem argumentos)", argv, { booleans: {} });
  return {};
}

// Prontidão com --strict (demo-readiness, launch-readiness): liam
// includes("--strict") — "--stric" digitado errado saía 0 mesmo com
// FALTA na lista (provado: demo --strict exit 1, --stric exit 0).
// Falso verde de prontidão é a mesma classe do gate sem passos.
function parseReadinessArgs(script, argv = [], { checklist = false } = {}) {
  const booleans = { "--json": "json", "--strict": "strict" };
  if (checklist) booleans["--checklist"] = "checklist";
  const usage = checklist
    ? "[--json] [--checklist] [--strict]" : "[--json] [--strict]";
  const parsed = parseFlags(script, usage, argv, { booleans });
  return {
    json: parsed.json ?? false,
    strict: parsed.strict ?? false,
    checklist: parsed.checklist ?? false,
  };
}

// SteamPipe (escreve VDF com IDs reais do dono): argValue pegava o
// token seguinte mesmo sendo outra flag e "--out" sem valor no fim
// imprimia com exit 0 — dono achava que gravou. Desconhecido e
// repetido também passavam em silêncio.
const STEAMPIPE_USAGE =
  "--app-id <id> --depot-id <id> [--desc texto] [--out pasta]";
function parseSteampipeArgs(argv = []) {
  const parsed = parseFlags("steampipe-templates.cjs", STEAMPIPE_USAGE,
    argv, {
      booleans: {},
      valued: {
        "--app-id": "appId", "--depot-id": "depotId",
        "--desc": "desc", "--out": "out",
      },
    });
  return {
    appId: parsed.appId, depotId: parsed.depotId,
    desc: parsed.desc, out: parsed.out,
  };
}

// Impressores read-only com --en (press/loja/orçamento/requisitos):
// includes("--en") fazia "--enn" imprimir PT com exit 0 achando que
// era EN — texto de loja no idioma errado sem ninguém notar.
// extraBooleans: ex. demo-page tem --fest além do --en.
function parseLangArgs(script, argv = [], extraBooleans = {}) {
  const extra = Object.keys(extraBooleans).map((f) => ` [${f}]`).join("");
  const parsed = parseFlags(script, `[--en]${extra}`, argv, {
    booleans: { "--en": "en", ...extraBooleans },
  });
  const out = { lang: parsed.en ? "en" : "pt" };
  for (const key of Object.values(extraBooleans))
    out[key] = parsed[key] ?? false;
  return out;
}

// Casca fina p/ os impressores sem main(): erro de uso sai 2 antes
// de imprimir qualquer coisa.
function langArgsOrExit(script, argv, extraBooleans) {
  try {
    return parseLangArgs(script, argv, extraBooleans);
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
}

module.exports = {
  parseBuildWindowsArgs, parsePrepareDistArgs, parseBuildDemoArgs,
  parseCheckArgs, parseNoArgs, parseReadinessArgs, parseSteampipeArgs,
  parseLangArgs, langArgsOrExit,
};
