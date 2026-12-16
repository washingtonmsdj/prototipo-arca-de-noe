# Desktop / Steam — Arca de Noé

Shell **Electron** que empacota o `dist` do Vite e abre direto na rota
`/arca`. O laboratório (home) fica fora da build de lançamento.
Decisão e checklist completos em [`../docs/STEAM.md`](../docs/STEAM.md).

## Estrutura

```text
desktop/
  main.cjs              janela de jogo + protocolo arca:// (fallback SPA)
  lib/protocol.cjs      resolução arca:// pura e testável (anti-traversal)
  lib/window-settings.cjs  modos/monitor/atalhos/cursor puros e testados
  lib/saves.cjs         slots atômicos com .bak (pronto p/ Auto-Cloud)
  lib/diagnostics.cjs   log rotativo mascarado + tela de erro de crash
  lib/version.cjs       versão/canal (dev/beta/release) p/ título/About
  scripts/build-windows-ci.cjs  roteiro do build Windows em CI
  preload.cjs           ponte segura: conquistas + saves + janela
  steam/steam.cjs       Steamworks opcional (no-op fora da Steam)
  steam/achievements.cjs  conquistas/estatísticas (IDs p/ o portal)
  scripts/prepare-dist.cjs  copia ../dist -> app-dist sem o laboratório
  scripts/make-icon.cjs     ícone do .exe a partir do conceito (Node puro)
  build/icon.ico        ícone Windows 256..16 (+ icon.png 512)
  tests/                testes node puro: npm test
  package.json          scripts próprios + config do electron-builder
```

## Rodar no PC Windows do dono (passo a passo)

Pré-requisitos: Node 20+ e o repo clonado. Não precisa de Rust nem de
Visual Studio (o `steamworks.js` é pré-compilado).

```powershell
# 1. Build do jogo (raiz do repo) — enxugada padrão, provada no
# smoke de produção do gate (2026-12-16); ARCA_SEM_ENXUGAR=1 só
# p/ diagnóstico, nunca p/ depot/captura
npm install
npm run build

# 2. Shell desktop
cd desktop
npm install
npm run check     # sintaxe + prova do prepare-dist (dry-run)
npm start         # abre o jogo em /arca

# 3. Build de lançamento Windows (pasta pronta p/ depot da Steam)
npm run dist:win  # gera desktop/release/win-unpacked/
npm run dist:win:demo  # demo (produto separado) -> desktop/release-demo/
npm run start:demo     # roda a edição demo local (limites em lib/edition.cjs)
```

A pasta `release/win-unpacked/` é o conteúdo do depot Windows: o
executável é `Arca de Noe.exe`. Upload via SteamPipe (`steamcmd`),
nunca commitar `steam_appid.txt` nem DLLs do SDK.

## Steamworks (quando houver App ID)

```powershell
$env:STEAM_APP_ID = "480"   # 480 = Spacewar, app de teste da Valve
npm start
```

Sem `STEAM_APP_ID` ou fora da Steam, conquistas viram no-op e o jogo
roda igual. Saves vão para `%APPDATA%/Arca de Noe/saves/*.json`
(pasta que o Steam Cloud sincroniza via Auto-Cloud, sem código extra).
Do renderer, quando a lane de `src/` ligar:

```js
window.arcaDesktop?.unlockAchievement("porta_aberta") // IDs em steam/achievements.cjs
window.arcaDesktop?.setStat("animais_embarcados", 42)
window.arcaDesktop?.writeSave("slot1", { /* estado */ })
await window.arcaDesktop?.listSaves()
await window.arcaDesktop?.setWindowSettings({ mode: "fullscreen" }) // F11 também
await window.arcaDesktop?.getBuildInfo()  // { version, channel, label }
window.arcaDesktop?.openLogsFolder()      // suporte: logs mascarados
```

Janela: `fullscreen`/`borderless` (padrão)/`windowed`, resolução e
monitor persistidos; Esc sai do fullscreen, Ctrl+Q sai salvando.
Contrato completo + mapeamento gamepad/Deck em `../docs/STEAM.md`.

## O que ainda falta provar (PC do dono / CI Windows)

- [ ] `npm start` abre a arca com WebGL e FPS real em GPU de verdade
- [ ] Overlay da Steam (Shift+Tab) com o jogo lançado pela Steam
- [ ] Conquista de teste desbloqueando com App ID 480
- [ ] `dist:win` gerando `win-unpacked` e o .exe abrindo fora do repo
- [x] Ícone do executável (`build/icon.ico`, regenerável com `npm run icon`)
