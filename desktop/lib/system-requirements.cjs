"use strict";

// Requisitos de sistema PROVISÓRIOS (rodada 26), derivados do orçamento
// medido — não são promessa de loja nem requisito publicado.
//
// O que foi medido nesta VM em 2026-12-15 (conteúdo do jogo, sem o
// runtime Electron): desktop/app-dist com 25 arquivos, 7.814.040 bytes
// (7,45 MiB); GLBs de runtime 5.964.616 bytes (5,69 MiB); JS embarcado
// 1.819.933 bytes (1,74 MiB); gzip -9 do conteúdo inteiro 804.528 bytes
// (0,77 MiB — os GLBs meshopt comprimem muito bem). Cena integrada
// ~138 draw calls (~140 no modo construção), ~1,06 M de triângulos
// (orçamento da frente 1/QA).
//
// CITÁVEL COMO CONTEÚDO MEDIDO (2026-12-16): snapshot refeito
// sobre a build enxugada padrão identificada (dist 11:11 UTC) que
// passou no smoke de produção obrigatório (novo jogo, 0 erros);
// JS embarcado 1.358.010 B (build-budget.cjs). O snapshot de
// 2026-12-15 (era da enxugada quebrada) e o da sem enxugar
// (2.254.635 B) são histórico/diagnóstico. Requisito segue
// provisório: depot Windows e FPS em hardware não medidos.
//
// O que NÃO foi medido: o depot win-unpacked (Electron 33 embutido,
// estimado em +80–100 MB na decisão de stack) e FPS em GPU real.
// Download/instalação finais só existem depois do build Windows em CI
// e da prova em hardware (rodada 25). Até lá, qualquer número daqui é
// reserva provisória declarada, com gate de publicação.

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const MEASURED = {
  date: "2026-12-16",
  build: "enxugado-padrao-2026-12-16-smoke-verde",
  citable: true,
  source: "dist do Vite enxugado padrão menos exclusões do prepare-dist (smoke de produção verde)",
  files: 22,
  contentBytes: 7358891,
  glbBytes: 5964616,
  jsBytes: 1358010,
  gzip9Bytes: 827143,
  drawCallsApprox: 138,
  trianglesApprox: 1060000,
};

// Estimativa herdada da decisão Electron × Tauri (docs/STEAM.md), ainda
// sem medição do win-unpacked: é a maior parte do download.
const ELECTRON_RUNTIME_ESTIMATE_MB = { min: 80, max: 100 };

// Provisório derivado do orçamento: cena de ~1 M de triângulos e ~140
// draw calls em WebGL2/Electron é leve p/ GPU integrada moderna; RAM
// cobre Chromium (centenas de MB) + geometria fundida em Float32.
// Nada disto foi provado em hardware — ver gate abaixo.
const PROVISIONAL = {
  status: "provisorio-nao-publicar",
  minimum: {
    os: "Windows 10 64-bit",
    cpu: "processador 64-bit dual-core",
    ramGb: 4,
    gpu: "GPU com suporte a WebGL2 (integrada moderna)",
    storageMb: 500,
    network: "não requer conexão (single-player; Steam p/ baixar/atualizar)",
  },
  recommended: {
    os: "Windows 11 64-bit",
    cpu: "processador 64-bit quad-core",
    ramGb: 8,
    gpu: "GPU dedicada ou integrada recente com WebGL2",
    storageMb: 500,
    network: "não requer conexão (single-player; Steam p/ baixar/atualizar)",
  },
  // Download: conteúdo medido é <1 MiB comprimido; quem manda é o
  // runtime Electron estimado. Ordem de grandeza, não promessa.
  downloadEstimateMb: { min: 80, max: 110 },
  installNote:
    "instalação final = win-unpacked (runtime + conteúdo); 500 MB é reserva provisória até medir o depot",
};

const PUBLISH_GATE = [
  "remedir conteúdo (total/GLB/JS/gzip) a cada troca de build de entrega, sempre em build identificada que passou no smoke de produção (snapshot vigente: enxugada padrão 2026-12-16, citável como conteúdo medido)",
  "build Windows (win-unpacked) gerado em CI e tamanho do depot medido",
  "download/instalação conferidos instalando pela Steam (branch beta)",
  "FPS nas 3 cenas do roteiro da rodada 25 em PC mínimo e recomendado reais",
  "boot em máquina limpa sem Node/repo na especificação mínima declarada",
];

function mib(bytes) {
  return Math.round((bytes / 1048576) * 100) / 100;
}

// Mede um diretório de conteúdo (app-dist) p/ reconferir os números
// acima quando a build mudar: total, GLB, JS e gzip somado por arquivo
// (aproximação do download do conteúdo, sem o runtime).
function measureContentDir(dir) {
  let files = 0;
  let contentBytes = 0;
  let glbBytes = 0;
  let jsBytes = 0;
  let gzipBytes = 0;
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.isFile()) {
        const data = fs.readFileSync(p);
        files += 1;
        contentBytes += data.length;
        if (entry.name.endsWith(".glb")) glbBytes += data.length;
        if (/\.(?:js|mjs)$/.test(entry.name)) jsBytes += data.length;
        gzipBytes += zlib.gzipSync(data, { level: 9 }).length;
      }
    }
  };
  walk(dir);
  return { files, contentBytes, glbBytes, jsBytes, gzipBytes };
}

function systemRequirements() {
  return {
    status: PROVISIONAL.status,
    publishable: false,
    measured: { ...MEASURED, contentMiB: mib(MEASURED.contentBytes), glbMiB: mib(MEASURED.glbBytes), jsMiB: mib(MEASURED.jsBytes), gzip9MiB: mib(MEASURED.gzip9Bytes) },
    electronRuntimeEstimateMb: { ...ELECTRON_RUNTIME_ESTIMATE_MB },
    minimum: { ...PROVISIONAL.minimum },
    recommended: { ...PROVISIONAL.recommended },
    downloadEstimateMb: { ...PROVISIONAL.downloadEstimateMb },
    installNote: PROVISIONAL.installNote,
    publishGate: [...PUBLISH_GATE],
  };
}

function renderSystemRequirements(lang = "pt") {
  const r = systemRequirements();
  const en = lang === "en";
  const row = (label, v) => `- ${label}: ${v}`;
  const lines = en
    ? [
        "PROVISIONAL system requirements — not for the store page yet.",
        `Measured game content (${r.measured.date}, default lean build that passed the production smoke): ${r.measured.contentMiB} MiB installed, ${r.measured.gzip9MiB} MiB compressed — citable as measured content, re-measure on every shipped-build change. The Electron runtime (est. ${r.electronRuntimeEstimateMb.min}–${r.electronRuntimeEstimateMb.max} MB) is most of the download.`,
        "Minimum (provisional):",
        row("OS", "Windows 10 64-bit"),
        row("Processor", "64-bit dual-core"),
        row("Memory", `${r.minimum.ramGb} GB RAM`),
        row("Graphics", "WebGL2-capable GPU (modern integrated)"),
        row("Storage", `${r.minimum.storageMb} MB available (provisional reserve)`),
        "Recommended (provisional):",
        row("OS", "Windows 11 64-bit"),
        row("Processor", "64-bit quad-core"),
        row("Memory", `${r.recommended.ramGb} GB RAM`),
        row("Graphics", "dedicated or recent integrated WebGL2 GPU"),
        row("Storage", `${r.recommended.storageMb} MB available (provisional reserve)`),
        `Estimated download: ${r.downloadEstimateMb.min}–${r.downloadEstimateMb.max} MB (order of magnitude, not a promise).`,
        "Publish only after measuring the Windows depot and real-hardware FPS.",
      ]
    : [
        "Requisitos de sistema PROVISÓRIOS — ainda não vão p/ a página da loja.",
        `Conteúdo do jogo medido (${r.measured.date}, build enxugada padrão que passou no smoke de produção): ${String(r.measured.contentMiB).replace(".", ",")} MiB instalado, ${String(r.measured.gzip9MiB).replace(".", ",")} MiB comprimido — citável como conteúdo medido, remediar a cada troca de build de entrega. O runtime Electron (estimado em ${r.electronRuntimeEstimateMb.min}–${r.electronRuntimeEstimateMb.max} MB) é a maior parte do download.`,
        "Mínimo (provisório):",
        row("SO", r.minimum.os),
        row("Processador", r.minimum.cpu),
        row("Memória", `${r.minimum.ramGb} GB de RAM`),
        row("Placa de vídeo", r.minimum.gpu),
        row("Armazenamento", `${r.minimum.storageMb} MB livres (reserva provisória)`),
        row("Rede", r.minimum.network),
        "Recomendado (provisório):",
        row("SO", r.recommended.os),
        row("Processador", r.recommended.cpu),
        row("Memória", `${r.recommended.ramGb} GB de RAM`),
        row("Placa de vídeo", r.recommended.gpu),
        row("Armazenamento", `${r.recommended.storageMb} MB livres (reserva provisória)`),
        `Download estimado: ${r.downloadEstimateMb.min}–${r.downloadEstimateMb.max} MB (ordem de grandeza, não promessa).`,
        "Publicar só depois de medir o depot Windows e FPS em hardware real.",
      ];
  return lines.join("\n") + "\n";
}

module.exports = {
  ELECTRON_RUNTIME_ESTIMATE_MB,
  MEASURED,
  PROVISIONAL,
  PUBLISH_GATE,
  measureContentDir,
  renderSystemRequirements,
  systemRequirements,
};
