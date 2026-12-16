// Estado honesto da build demo (rodada 16): o que o shell já prova
// localmente × o que continua bloqueando a publicação. Não acessa a
// Steam, não inventa App ID/URL e não marca corte de cena como
// pronto — isso é integração de src/gameplay, fora desta lane.
const { DEMO_LIMITS, builderOverrides } = require("./edition.cjs");

// snapshot: { manifest, builderConfig, forbiddenFiles }
// manifest = app-dist/build-manifest.json (ou null);
// builderConfig = config mesclada da demo (build-demo.cjs).
function evaluateDemoReadiness(snapshot = {}) {
  const manifest = snapshot.manifest || null;
  const config = snapshot.builderConfig || {};
  const limits = (manifest && manifest.limits) || {};
  const checks = [
    { id: "manifest-demo",
      ok: !!manifest && manifest.edition === "demo",
      detalhe: manifest
        ? `app-dist é edição "${manifest.edition}" (demo exige prepare-dist:demo)`
        : "app-dist/build-manifest.json ausente" },
    { id: "limites-no-manifest",
      ok: limits.edition === "demo" &&
        limits.maxDeck === DEMO_LIMITS.maxDeck &&
        limits.floodPhase === false &&
        limits.achievements === false &&
        limits.cloudSaves === false &&
        limits.saveSlots === DEMO_LIMITS.saveSlots,
      detalhe: "limites DEMO_LIMITS gravados no manifest (1 pavimento, sem dilúvio/conquista/cloud, 1 slot)" },
    { id: "produto-separado",
      ok: config.appId === builderOverrides("demo").appId &&
        config.productName === "Arca de Noe Demo" &&
        config.directories && config.directories.output === "release-demo",
      detalhe: "electron-builder da demo: appId/nome/saída próprios, saves separados do completo" },
    { id: "sem-arquivo-proibido",
      ok: (snapshot.forbiddenFiles || []).length === 0,
      detalhe: (snapshot.forbiddenFiles || []).length
        ? `arquivo proibido no pacote: ${snapshot.forbiddenFiles.join(", ")}`
        : "nenhum steam_appid.txt/DLL do SDK na fonte do pacote (asar)" },
  ];
  // Bloqueios que nenhuma checagem local resolve: ficam declarados
  // até a prova existir, para a demo não ser anunciada como pronta.
  const externalBlockers = [
    { id: "corte-na-cena",
      detalhe: "corte de conteúdo dentro da cena respeitando DEMO_LIMITS (src/gameplay) ainda não provado" },
    { id: "cta-wishlist",
      detalhe: "CTA de wishlist sem URL: página principal ainda não existe" },
    { id: "app-demo-portal",
      detalhe: "app/depot da demo no Steamworks dependem do dono (checklist do dono)" },
    { id: "build-windows-demo",
      detalhe: "build Windows da demo (dist:win:demo) e smoke lançado pela Steam pendentes de PC/CI + portal" },
  ];
  const blockers = checks.filter((c) => !c.ok).map((c) => c.id);
  return {
    checks,
    blockers,
    externalBlockers,
    shellReady: blockers.length === 0,
    // Publicável exige shell pronto E bloqueios externos zerados —
    // enquanto existirem, isto é false por construção.
    publishable: blockers.length === 0 && externalBlockers.length === 0,
  };
}

module.exports = { evaluateDemoReadiness };
