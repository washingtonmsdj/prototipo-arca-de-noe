"use strict";

// Orçamento de JS e tamanho da build declarados (rodadas 39–51), com o
// teto ESTOURADO dito com todas as letras — sem subir o teto por
// conta própria e sem esconder o estouro atrás de média ou gzip.
//
// Medido nesta VM em 2026-12-15 sobre o dist do Vite (build das
// 06:20 UTC, Agente 4 da equipe de 4), com as mesmas exclusões do
// prepare-dist (laboratório App-*.js e kit modular legado fora do
// pacote) e a mesma definição de JS embarcado do gate de QA
// (scripts/qa-budget.mjs, fora desta lane): todo o JS menos o chunk
// do laboratório, que nunca é carregado em /arca.
//
// Estado honesto (2026-12-16): os plugins lean/shorten religados
// pela lane de produto passaram no smoke de produção obrigatório
// do gate (dist assentado 11:11 UTC, novo jogo, 0 erros de console) e
// a build enxugada padrão (npm run build) voltou a ser a de
// entrega: JS embarcado 1.358.010 B contra o teto aprovado de
// 1.850.000 B — DENTRO do teto, folga de 491.990 B, teto nunca
// subido. A build sem enxugar (ARCA_SEM_ENXUGAR=1, 2.254.635 B)
// virou diagnóstico; o número da enxugada antiga quebrada
// (1.348.434 B) segue histórico não citável. Quem decide se um
// plugin fica é o smoke, não o budget.
// Conferência da rodada 41: o dist em disco é o mesmo das 05:56 UTC
// (rodada 40) e confere com o snapshot — variação de 0 B desde a
// rodada 40; nenhuma build enxugada pousou para remediar.
// Conferência da rodada 42: idem — dist segue o das 05:56 UTC,
// script build:budget confirma o snapshot, variação de 0 B desde a
// rodada 40; remediar só quando uma build nova pousar em disco.
// Conferência da rodada 43: idem — nenhuma build nova pousou,
// variação de 0 B desde a rodada 40; remediar só com build nova.
// Conferência da rodada 44: idem — dist segue o das 05:56 UTC,
// build:budget confirma o snapshot, variação de 0 B desde a
// rodada 40; remediar só quando uma build nova pousar em disco.
// Conferência da rodada 45: idem — nenhuma build nova pousou,
// variação de 0 B desde a rodada 40; remediar só com build nova.
// Conferência da rodada 46: idem — dist segue o das 05:56 UTC,
// build:budget confirma o snapshot, variação de 0 B desde a
// rodada 40; remediar só quando uma build nova pousar em disco.
// Conferência da rodada 47: idem — nenhuma build nova pousou,
// variação de 0 B desde a rodada 40; remediar só com build nova.
// Conferência da rodada 49: idem — dist segue o das 05:56 UTC,
// build:budget confirma o snapshot, variação de 0 B desde a
// rodada 40; remediar só quando uma build nova pousar em disco.
// Conferência da rodada 50: idem — nenhuma build nova pousou,
// variação de 0 B desde a rodada 40; remediar só com build nova.
// Conferência da rodada 51: idem — dist segue o das 05:56 UTC,
// build:budget confirma o snapshot, variação de 0 B desde a
// rodada 40; remediar só quando uma build nova pousar em disco.
// O teto já
// estava estourado antes da integração do ambiente unificado
// (baseline 1.962.610 B, +112.610 B pelo crescimento das frentes
// paralelas); o chunk environment-unificado soma 121.669 B. Quem
// decide é a coordenação/QA: enxugar sem cortar conteúdo ou
// justificar um teto novo pelo conteúdo. Esta lane só declara.
//
// O desktop/app-dist em disco ainda é o snapshot da rodada 26
// (7.814.040 B com manifesto): só volta a refletir a build atual
// quando o prepare-dist rodar de novo. Download/instalação finais
// seguem sem medição do depot win-unpacked (runtime Electron
// estimado em +80–100 MB, rodada 26) — nada daqui é número de loja.

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

// Tetos aprovados (gate de QA da frente 8; decisão da coordenação de
// 2026-12-15 p/ o JS embarcado). Declarar não é aprovar teto novo.
const CEILINGS = {
  shippedJsBytes: 1850000,
  largestChunkBytes: 1050000,
  runtimeGlbTotalBytes: 8 * 1024 * 1024,
  // Meta Steam do gate: aviso, não teto duro — também não atingida.
  targetLargestChunkBytes: 600000,
};

// Snapshot medido (2026-12-16, dist enxugado padrão das 11:11 UTC,
// Agente 4; JS confere com o qa-budget e smoke de produção VERDE).
// contentBytes = arquivos que entram no pacote, sem o
// build-manifest.json que o prepare-dist acrescenta.
const MEASURED = {
  date: "2026-12-16",
  source: "dist do Vite enxugado padrão (npm run build, 11:11 UTC, smoke de produção verde) menos exclusões do prepare-dist",
  distTotalBytes: 13737651,
  droppedLabJsBytes: 220144,
  droppedLegacyKitBytes: 6158616,
  files: 22,
  contentBytes: 7358891,
  glbBytes: 5964616,
  jsBytes: 1358010,
  cssBytes: 32177,
  otherBytes: 4088,
  gzip9Bytes: 827143,
  jsChunks: 15,
  largestChunk: { name: "three-vendor", bytes: 248212 },
  // Snapshot da build enxugada quebrada em navegador real
  // (2026-12-16): histórico, não citável como orçamento vigente.
  leanBrokenSnapshot: { jsBytes: 1348434, contentBytes: 7348796 },
  // Snapshot da build sem enxugar que o dono jogou (2026-12-16):
  // diagnóstico, acima do teto por desenho na época.
  semEnxugarSnapshot: { jsBytes: 2254635, contentBytes: 8254997 },
  // Baseline imediatamente anterior à integração do ambiente
  // unificado (relato da frente 1, rodada 12): já estourado.
  jsBaselineBeforeEnvironmentBytes: 1962610,
  // Snapshot da rodada 39, p/ acompanhar o enxugamento (rodada 40:
  // ainda não pousou nesta build; JS cresceu em vez de encolher).
  rodada39Snapshot: { jsBytes: 2104382, contentBytes: 8103355 },
  // Snapshot anterior desta lane (rodada 26), p/ a variação declarada.
  previousSnapshot: {
    contentBytesWithManifest: 7814040,
    jsBytes: 1819933,
    gzip9Bytes: 804528,
  },
};

const BUILD_BUDGET = {
  status: "dentro-do-teto",
  publishable: false,
  ceilingRaised: false,
  budgetOkClaim: false,
  storeSizeClaim: false,
  downloadMeasuredClaim: false,
  decisionOwner: "coordenação/QA (smoke de produção decide plugin; teto intacto)",
  ceilings: CEILINGS,
  measured: MEASURED,
  // O que continua valendo da rodada 26: quem manda no download é o
  // runtime, e a reserva de armazenamento não vira número de loja.
  downloadEstimateMb: { min: 80, max: 110 },
  storageReserveMb: 500,
  appDistOnDisk: "snapshot da rodada 26 até o prepare-dist rodar de novo",
  // Última conferência (Agente 4): snapshot refeito sobre a build
  // enxugada padrão provada no smoke; dentro do teto, teto intacto.
  lastCheck: {
    rodada: "agente-4",
    distBuildUtc: "11:11",
    newBuildLanded: true,
    buildVariant: "enxugado-padrao-smoke-verde",
  },
};

function mib(bytes) {
  return Math.round((bytes / 1048576) * 100) / 100;
}

function buildBudget() {
  const m = MEASURED;
  const overBytes = m.jsBytes - CEILINGS.shippedJsBytes;
  return {
    ...BUILD_BUDGET,
    ceilings: { ...CEILINGS },
    lastCheck: { ...BUILD_BUDGET.lastCheck },
    measured: {
      ...m,
      largestChunk: { ...m.largestChunk },
      previousSnapshot: { ...m.previousSnapshot },
      contentMiB: mib(m.contentBytes),
      glbMiB: mib(m.glbBytes),
      jsMiB: mib(m.jsBytes),
      gzip9MiB: mib(m.gzip9Bytes),
    },
    shippedJs: {
      bytes: m.jsBytes,
      ceilingBytes: CEILINGS.shippedJsBytes,
      overBytes,
      overPercent: Math.round((overBytes / CEILINGS.shippedJsBytes) * 1000) / 10,
      ok: overBytes <= 0,
      baselineOverBytes:
        m.jsBaselineBeforeEnvironmentBytes - CEILINGS.shippedJsBytes,
      previousHeadroomBytes:
        CEILINGS.shippedJsBytes - m.previousSnapshot.jsBytes,
      deltaSinceRodada39Bytes: m.jsBytes - m.rodada39Snapshot.jsBytes,
    },
    largestChunk: {
      ...m.largestChunk,
      ceilingBytes: CEILINGS.largestChunkBytes,
      ok: m.largestChunk.bytes <= CEILINGS.largestChunkBytes,
      targetBytes: CEILINGS.targetLargestChunkBytes,
      targetMet: m.largestChunk.bytes <= CEILINGS.targetLargestChunkBytes,
    },
    runtimeGlb: {
      bytes: m.glbBytes,
      ceilingBytes: CEILINGS.runtimeGlbTotalBytes,
      ok: m.glbBytes <= CEILINGS.runtimeGlbTotalBytes,
    },
  };
}

// Mede um dist (só leitura) com as exclusões do prepare-dist, p/
// reconferir o snapshot quando a build mudar. Não escreve nada.
const EXCLUDE = [
  /^assets\/App-[^/]+\.js$/,
  /^assets\/arca\/arca-modular-v1\.glb$/,
];

function measureDistDir(dir) {
  let files = 0;
  let contentBytes = 0;
  let glbBytes = 0;
  let jsBytes = 0;
  let cssBytes = 0;
  let gzipBytes = 0;
  let largestChunk = { name: null, bytes: 0 };
  const walk = (d, base) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p, base);
      else if (entry.isFile()) {
        const rel = path.relative(base, p).split(path.sep).join("/");
        if (EXCLUDE.some((re) => re.test(rel))) continue;
        const data = fs.readFileSync(p);
        files += 1;
        contentBytes += data.length;
        gzipBytes += zlib.gzipSync(data, { level: 9 }).length;
        if (entry.name.endsWith(".glb")) glbBytes += data.length;
        else if (entry.name.endsWith(".css")) cssBytes += data.length;
        else if (/\.(?:js|mjs)$/.test(entry.name)) {
          jsBytes += data.length;
          if (data.length > largestChunk.bytes) {
            largestChunk = { name: entry.name, bytes: data.length };
          }
        }
      }
    }
  };
  walk(dir, dir);
  return { files, contentBytes, glbBytes, jsBytes, cssBytes, gzipBytes, largestChunk };
}

function validateBuildBudget(budget = buildBudget()) {
  const problems = [];
  if (budget.publishable !== false) problems.push("publishable deve ser false");
  if (budget.ceilingRaised !== false) problems.push("teto não pode subir nesta lane");
  if (budget.budgetOkClaim !== false) problems.push("não afirmar orçamento ok");
  if (budget.storeSizeClaim !== false) problems.push("não afirmar tamanho de loja");
  if (budget.downloadMeasuredClaim !== false) {
    problems.push("download final não foi medido");
  }
  const m = budget.measured;
  if (m.glbBytes + m.jsBytes + m.cssBytes + m.otherBytes !== m.contentBytes) {
    problems.push("partes não somam o conteúdo medido");
  }
  if (
    m.contentBytes + m.droppedLabJsBytes + m.droppedLegacyKitBytes !==
    m.distTotalBytes
  ) {
    problems.push("conteúdo + excluídos não somam o dist");
  }
  if (budget.shippedJs.ok !== (budget.shippedJs.overBytes <= 0)) {
    problems.push("ok do JS diverge do estouro");
  }
  const expectedStatus =
    budget.shippedJs.overBytes <= 0 ? "dentro-do-teto" : "acima-do-teto";
  if (budget.status !== expectedStatus) {
    problems.push("status diverge do JS medido");
  }
  return problems;
}

const fmt = (n) => n.toLocaleString("pt-BR");
const fmtMiB = (bytes) => String(mib(bytes)).replace(".", ",");

function renderBuildBudget(lang = "pt") {
  const b = buildBudget();
  const m = b.measured;
  if (lang === "en") {
    return [
      "JS budget and build size — declared within the ceiling, proven by the production smoke.",
      `Shipped JS (lab chunk excluded) in the default lean build (npm run build), proven in the mandatory production smoke (new game, 0 console errors): ${m.jsBytes.toLocaleString("en-US")} B against the approved ceiling of ${b.ceilings.shippedJsBytes.toLocaleString("en-US")} B — headroom of ${(-b.shippedJs.overBytes).toLocaleString("en-US")} B. The ceiling was never raised. The no-lean diagnostic build measured ${m.semEnxugarSnapshot.jsBytes.toLocaleString("en-US")} B and the earlier broken lean build ${m.leanBrokenSnapshot.jsBytes.toLocaleString("en-US")} B; neither is the shipped budget — the smoke, not the budget, decides whether a lean/shorten plugin stays.`,
      `Game content that ships: ${m.contentMiB} MiB (${m.files} files, before the build manifest), ${m.gzip9MiB} MiB compressed; runtime GLBs ${m.glbMiB} MiB. Largest chunk ${m.largestChunk.name} at ${m.largestChunk.bytes.toLocaleString("en-US")} B, under its ceiling and under the Steam target.`,
      `Download is still an estimate (${b.downloadEstimateMb.min}–${b.downloadEstimateMb.max} MB, Electron runtime dominates) and the ${b.storageReserveMb} MB storage figure is a provisional reserve — neither is a store number until the Windows depot is measured.`,
      "",
    ].join("\n");
  }
  return [
    "Orçamento de JS e tamanho da build — declarado dentro do teto, provado no smoke de produção.",
    `JS embarcado (sem o laboratório) na build enxugada padrão (npm run build), provada no smoke de produção obrigatório (novo jogo, 0 erros de console): ${fmt(m.jsBytes)} B contra o teto aprovado de ${fmt(b.ceilings.shippedJsBytes)} B — folga de ${fmt(-b.shippedJs.overBytes)} B. O teto nunca foi subido. A build sem enxugar de diagnóstico media ${fmt(m.semEnxugarSnapshot.jsBytes)} B e a enxugada antiga quebrada ${fmt(m.leanBrokenSnapshot.jsBytes)} B; nenhuma das duas é o orçamento embarcado — quem decide se plugin lean/shorten fica é o smoke, não o budget.`,
    `Conteúdo do jogo que entra no pacote: ${fmtMiB(m.contentBytes)} MiB (${m.files} arquivos, antes do manifesto da build), ${fmtMiB(m.gzip9Bytes)} MiB comprimido; GLBs de runtime ${fmtMiB(m.glbBytes)} MiB. Maior chunk ${m.largestChunk.name} com ${fmt(m.largestChunk.bytes)} B, abaixo do teto dele e da meta Steam.`,
    `Download segue estimativa (${b.downloadEstimateMb.min}–${b.downloadEstimateMb.max} MB, quem manda é o runtime Electron) e os ${b.storageReserveMb} MB de armazenamento são reserva provisória — nenhum dos dois é número de loja até medir o depot Windows.`,
    "",
  ].join("\n");
}

function allBuildBudgetText() {
  return renderBuildBudget("pt") + renderBuildBudget("en");
}

module.exports = {
  BUILD_BUDGET,
  CEILINGS,
  MEASURED,
  allBuildBudgetText,
  buildBudget,
  measureDistDir,
  renderBuildBudget,
  validateBuildBudget,
};
