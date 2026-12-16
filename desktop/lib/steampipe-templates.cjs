// Gerador de scripts SteamPipe (rodada 16): app_build + depot_build
// em VDF, a partir de IDs REAIS fornecidos pelo dono depois de criar
// app/depot no portal. Sem ID real não gera nada — placeholder ou
// número chutado aqui viraria upload para o app errado.
// Segurança por construção: preview=1 e setlive vazio; o upload
// nunca promove branch sozinho (promover é Preview Change manual,
// roteiro em docs/STEAM.md fases 4/8/9).

function assertRealId(value, rotulo) {
  // AppId_t/DepotId_t são uint32: só inteiro decimal canônico
  // 1–4294967295 declara ID real, mesma régua do parseSteamAppId
  // em steam/steam.cjs. Sem coerção: String(["123"]) é "123" e
  // valor podre fingia ID válido; acima de uint32 (4294967296,
  // 99999999999999999999) gerava VDF exit 0 p/ ID impossível, que
  // só quebraria no steamcmd achando que o template estava pronto
  // (vermelho provado na CLI, Agente 4, 2026-12-16).
  const text = typeof value === "string" ? value.trim()
    : typeof value === "number" && Number.isInteger(value) ? String(value)
    : "";
  if (!/^[1-9]\d*$/.test(text) || Number(text) > 4294967295)
    throw new Error(
      `${rotulo} ausente ou inválido: "${value}". ` +
      "Use o ID real criado no Steamworks; nenhum ID é inventado aqui.");
  return text;
}

function cleanDesc(desc) {
  // Descrição do build: texto livre do dono/equipe, sem aspas/quebra
  // que quebrem o VDF.
  return String(desc || "build").replace(/["\r\n]/g, " ").trim() || "build";
}

function depotBuildVdf({ depotId, contentRoot = "..\\content" } = {}) {
  const id = assertRealId(depotId, "Depot ID");
  return [
    '"depotbuild"',
    "{",
    `\t"depotid" "${id}"`,
    `\t"contentroot" "${contentRoot}"`,
    '\t"filemapping"',
    "\t{",
    '\t\t"localpath" "*"',
    '\t\t"depotpath" "."',
    '\t\t"recursive" "1"',
    "\t}",
    // Nunca sobem: id local de desenvolvimento e símbolos.
    '\t"fileexclusion" "steam_appid.txt"',
    '\t"fileexclusion" "*.pdb"',
    "}",
    "",
  ].join("\n");
}

function appBuildVdf({ appId, depotId, desc, contentRoot = "..\\content",
  buildOutput = "..\\output" } = {}) {
  const app = assertRealId(appId, "App ID");
  const depot = assertRealId(depotId, "Depot ID");
  return [
    '"appbuild"',
    "{",
    `\t"appid" "${app}"`,
    `\t"desc" "${cleanDesc(desc)}"`,
    `\t"buildoutput" "${buildOutput}"`,
    `\t"contentroot" "${contentRoot}"`,
    // Vazio de propósito: nada vai ao ar no upload. Promover a
    // branch é passo manual posterior, com smoke na beta antes.
    '\t"setlive" ""',
    '\t"preview" "1"',
    '\t"local" ""',
    '\t"depots"',
    "\t{",
    `\t\t"${depot}" "depot_build_${depot}.vdf"`,
    "\t}",
    "}",
    "",
  ].join("\n");
}

// Pacote completo p/ um produto (base ou demo): nomes de arquivo
// no padrão que o steamcmd espera ao lado um do outro.
function steamPipeFiles({ appId, depotId, desc } = {}) {
  const app = assertRealId(appId, "App ID");
  const depot = assertRealId(depotId, "Depot ID");
  return {
    [`app_build_${app}.vdf`]: appBuildVdf({ appId: app, depotId: depot, desc }),
    [`depot_build_${depot}.vdf`]: depotBuildVdf({ depotId: depot }),
  };
}

module.exports = { assertRealId, appBuildVdf, depotBuildVdf, steamPipeFiles };
