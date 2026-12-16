# Steam / desktop — decisão e plano

Destino do jogo: **Steam (desktop)**. A build web é só demo/vitrine.
Scaffold em [`../desktop/`](../desktop/README.md).

## Decisão: Electron (não Tauri, por enquanto)

| Critério | Electron | Tauri v2 |
|---|---|---|
| Tamanho | +80–100 MB de Chromium embutido | runtime <1 MB, usa WebView2 (Win) / WKWebView (Mac) / WebKitGTK (Linux) |
| WebGL | **mesmo Chromium em toda máquina** — comportamento previsível p/ cena de ~1 M de triângulos | 3 engines p/ testar; WebKitGTK é o risco p/ Linux/Deck nativo |
| Steamworks | `steamworks.js` pré-compilado (conquistas, cloud, overlay com helper próprio) | sem binding JS: escrever bridge em Rust sobre o crate `steamworks`; overlay não garantido |
| Build Windows em CI | `windows-latest` + electron-builder, sem toolchain nativa | idem, mas exige Rust + MSVC no runner |
| Manutenção | só JS/TS, igual ao resto do projeto | Rust novo na equipe p/ bridge, updater e plugins |
| Memória | maior (~centenas de MB) | menor |

Por que Electron vence **neste** jogo:

1. **Tamanho não é o gargalo** (contexto da época da decisão: assets
   de ~69 MB no `dist`, GLB exterior de 57 MB; após a otimização da
   frente 1, runtime de 5,69 MiB e pacote desktop de ~7,4 MB — o
   Chromium embutido passa a ser a maior parte do download, e mesmo
   assim segue pequeno para a Steam). Uma tela preta por diferença de
   webview custa review negativo.
2. **Steamworks sem Rust**: conquistas, overlay e cloud via
   `steamworks.js` em JS puro. Ninguém no projeto mantém Rust hoje
   (nem há cargo na máquina da nuvem).
3. **Steam Deck via Proton**: a build Windows roda no Deck pelo
   Proton com o mesmo Chromium testado no Windows. Com Tauri, o
   caminho nativo Linux cairia no WebKitGTK, o elo mais fraco p/ WebGL.
4. **Custo de troca futuro é baixo**: o shell é fino (janela +
   protocolo + ponte). Se um dia tamanho/memória virarem problema
   real, migrar p/ Tauri reaproveita o mesmo `dist`.

Quando reconsiderar Tauri: se a demo web virar produto, se houver
alguém mantendo Rust, ou se o overlay/conquistas deixarem de importar.

## Como o pacote de lançamento é montado

```text
npm run build (raiz)        -> dist/ (jogo + laboratório; build
                            enxugada padrão provada no smoke de
                            produção em 2026-12-16 — sem enxugar
                            é só diagnóstico, nunca depot)
desktop: prepare-dist    -> app-dist/ sem o chunk do laboratório
                            (App-*.js) e sem o kit modular legado
electron-builder --win dir -> release/win-unpacked/  (depot Windows)
```

- Entrada do jogo: protocolo `arca://game/arca` (fallback SPA p/
  `index.html`, igual ao Vite preview). A home/laboratório não é
  carregada nem incluída.
- Saves: arquivo JSON em `userData/saves/` — **não** `localStorage`
  (some com limpeza de cache e não sincroniza). Steam Cloud via
  Auto-Cloud apontando p/ essa pasta, sem código de cloud.
- Conquistas: `window.arcaDesktop.unlockAchievement("nome")` →
  IPC → `steamworks.js`. Fora da Steam é no-op silencioso.
- `steam_appid.txt` e DLLs do SDK **nunca** entram no repo/depot
  (o `desktop/.gitignore` já bloqueia).

## CI Windows (rodada 4 — trecho p/ a frente QA aplicar em .github)

Roteiro executável na lane desktop:
`node desktop/scripts/build-windows-ci.cjs --channel beta`
(`--dry-run` só imprime o plano). Ele instala deps (raiz + desktop),
builda o Vite, roda o check da lane, grava `build-info.json`
(versão/canal/sha) e gera `desktop/release/win-unpacked/`,
conferindo que o exe existe e que `steam_appid.txt`/DLL do SDK
ficaram fora do depot. **Não** faz upload p/ Steam.

Trecho de workflow p/ QA colar em `.github/workflows/` (job novo,
sem mexer no CI atual):

```yaml
  build-windows:
    runs-on: windows-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Build Windows (depot Steam, canal beta)
        run: node desktop/scripts/build-windows-ci.cjs --channel beta
      - uses: actions/upload-artifact@v4
        with:
          name: arca-win-unpacked-${{ github.sha }}
          path: desktop/release/win-unpacked/
          if-no-files-found: error
          retention-days: 14
```

Canal `release` só no build que vai p/ branch `default` da Steam
(`--channel release`, decisão do dono). Upload via SteamPipe a
partir de CI exige credencial de build account nos secrets —
não automatizar sem o dono.

## Diagnóstico e suporte (rodada 4)

Lógica pura em `desktop/lib/diagnostics.cjs` (testada):

- Log rotativo em `<userData>/logs/arca.log` (+ `arca.1..4.log`,
  1 MB cada): boot (versão/canal/plataforma), Steam, erros do
  renderer e crashes. **Sem dados pessoais**: caminho de usuário,
  e-mail, IP, SteamID e token são mascarados antes de gravar.
  Nada é enviado p/ fora; o jogador anexa o arquivo se quiser.
- Crash do renderer (`render-process-gone`, incl. OOM), falha de
  carregamento e exceção do main caem numa **tela de erro amigável**
  (sem stack na cara do jogador) com botões "Tentar de novo" e
  "Abrir pasta de logs"; o detalhe técnico fica no log.
- Ponte p/ UI: `openLogsFolder()`, `reloadGame()` e
  `reportError(msg)` (ex.: falha de WebGL vira linha de log).

## Versão e canal (rodada 4)

`desktop/lib/version.cjs`: versão do `desktop/package.json`
(hoje **0.1.0**, pré-lançamento — nenhum número final inventado) e
canal `dev` (repo) / `beta` (empacotado sem declaração) /
`release` (só quando o build declara via `--channel release`).
Visível no **título da janela** (`Arca de Noé 0.1.0 (beta abc1234)`),
no About do SO e p/ UI via `window.arcaDesktop.getBuildInfo()`
(`{ version, channel, buildSha, label, about }`) — suporte sempre
sabe qual build o jogador está rodando.

## Checklist Steam

### Conta e página
- [ ] Conta Steamworks + Steam Direct (taxa por jogo, reembolsável
      após receita mínima — conferir valor atual no portal)
- [ ] App ID criado; nome final conferido (busca na loja + marca)
- [ ] Página "Em breve" no ar com antecedência p/ acumular wishlists
- [x] Textos da página prontos em [`PAGINA-STEAM.md`](PAGINA-STEAM.md)
      (curta/longa PT+EN, tags, cápsulas, trailer, EA × completo),
      com gate de publicação por afirmação — publicar só com prova
- [ ] Descrição/tags/categorias coladas no portal (single-player,
      conquistas, cloud, controle parcial/completo)
- [ ] Cápsulas nos tamanhos do portal: header, small, main,
      vertical, hero, logo, library capsule/hero (conferir medidas
      vigentes no Steamworks antes de produzir arte)
- [ ] 5+ screenshots reais do jogo (não do conceito), trailer curto
      (roteiro por beats e estado filmável em `desktop/lib/trailer-plan.cjs`:
      aldeia/medida/interior filmáveis hoje p/ a loja; obra, estoque,
      embarque, selagem, chuva, pomba, saída/altar e arco atrás da opção
      dev — nenhum plano bloqueado, 19 beats provados; animais atuais
      temporários, sem anúncio como arte final)
- [ ] Classificação etária (Content Survey do portal; preparação honesta da rodada 28 em `desktop/lib/content-survey.cjs`, sem faixa afirmada) e textos legais

### Build e depots
- [ ] Depot Windows x64 com `win-unpacked` + launch option p/ o .exe
- [ ] Branch `beta` p/ teste fechado antes do `default`
- [x] Ícone do executável gerado do conceito (`desktop/build/icon.ico`,
      script reproduzível; arte final ainda pode substituir)
- [x] Versão/canal visíveis (título, About, ponte) sem inventar lançamento
- [ ] Metadados (nome/versão) conferidos no builder
- [ ] Teste em máquina limpa (sem Node, sem repo): abre, joga, fecha
- [ ] Requisitos de sistema mínimos/recomendados medidos, não chutados
      (provisório declarado da rodada 26 em
      `desktop/lib/system-requirements.cjs`, a partir do orçamento
      medido; publicar só após depot Windows + FPS em hardware real)

### Steamworks no jogo
- [x] Conquistas/estatísticas mapeadas aos 19 beats + códice em
      código, PT/EN e camada declarada (rodada 8, tabela abaixo;
      conferido contra `docs/NARRATIVA.md` §3 na rodada 17);
      ícones provisórios finais declarados 64×64 cor/cinza +
      `manifest.json` com hash (`desktop/steam-icons/`,
      `npm run achievement-icons`)
- [x] Ligação completa no código (rodada 24): 29 conquistas
      derivadas pelo núcleo (`achievementUnlocks` → ponte, painel
      na UI) + 3 do códice pelo perfil de leitura, nenhuma
      aguardando evento; estatísticas 9 emitidas pelo núcleo +
      verbetes do códice pela UI. Sem App ID a ponte é no-op honesto
- [ ] Conquistas criadas no portal com os mesmos
      IDs + ícones, testadas lançando pela Steam; arte definitiva
      dos ícones substituindo os provisórios
- [x] Ponte de save pronta p/ Auto-Cloud (atômica + `.bak`) e
      conflito local × nuvem tratado no jogo (linhagem por hash,
      backup local fora da nuvem, escolha sem perda, teto
      anti-downgrade — rodada 9, seção de saves) e UI da escolha
      ligada na página do jogo (`SaveChoicePanel`); falta
      configurar a regra no portal e testar com 2 PCs
- [ ] Overlay Shift+Tab funcionando lançado pela Steam
- [ ] Rich Presence (opcional): "Construindo a arca — dia N"

### Demo (produto separado — rodada 6)
- [x] Configuração de build demo no shell: flag `--edition demo`
      (`prepare-dist:demo` grava edição+limites no build-manifest;
      `ARCA_EDITION`/`build-info.json` também declaram), produto
      separado no electron-builder (`appId ...demo`, "Arca de Noe Demo",
      artefato/saída próprios, userData/saves separados do completo),
      limites declarados em `desktop/lib/edition.cjs` e expostos ao
      renderer via `window.arcaDesktop.getEdition()`. Gates do shell já
      aplicados: demo não desbloqueia conquista/stat, sem cloud, 1 slot
      de save, título com "— Demo". Testes em `desktop/tests/edition.test.cjs`.
- [ ] Corte de conteúdo dentro da cena respeitando `DEMO_LIMITS`
      (integração src/gameplay): exterior + porta + pavimento inferior,
      construção só da primeira etapa, embarque como amostra; pavimentos
      2/3, obra inteira, 162 grupos e fase do dilúvio são do completo.
- [ ] CTA de wishlist na demo apontando p/ a página principal
      (URL só quando a página existir; nunca inventada em código).
- [ ] App da demo criado no portal e ligado à página principal
      (padrão atual da Steam); depot próprio a partir de
      `npm run dist:win:demo` (release-demo/).
- [ ] Build web como vitrine pública fora da Steam (link na página)

Roteiro da demo (o que contém × o que corta; coerente com
`docs/PAGINA-STEAM.md` — demo não promete o que a página não prova):

| Contém | Corta (só no jogo completo) |
|---|---|
| Canteiro, exterior nas medidas do texto, rampa e porta lateral | Pavimentos 2 e 3 exploráveis |
| Pavimento inferior com recintos e amostra de animais | 162 grupos / 1.092 unidades de planejamento, embarque completo |
| Primeira etapa da construção (berços/casco) quando integrada | Obra inteira: 379 módulos até selar a porta |
| Família presente, controles e configurações | Ordens completas aos ajudantes, slots nomeados |
| Save local de 1 slot | Steam Cloud, conquistas, estatísticas |
| CTA p/ wishlist da página principal | Fase do ano dentro da arca / dilúvio |

Gate da demo: só publicar quando o que ela contém estiver jogável na
build desktop (hoje prévia navegável da arca finalizada + núcleo de
gameplay ligado à UI, sem construção/embarque executados na cena).
Demo não é Acesso Antecipado disfarçado.

### Rodada 16 — folha do dono, SteamPipe e estado da demo

- **Checklist executável do dono**: `npm --prefix desktop run
  owner:checklist` imprime só o que exige identidade, dinheiro,
  permissão ou botão do dono, na ordem conta → app base/depots →
  app da demo → página/preço/lançamento, com os campos em branco
  que ele devolve à equipe (App IDs, depot IDs, nome final, data
  do Steam Direct, URLs). Senha, código Steam Guard e dados
  bancários/fiscais nunca são pedidos nem anotados no repo.
  Fonte: `desktop/lib/owner-checklist.cjs`, travado por teste
  contra App ID/preço/data inventados.
- **Scripts SteamPipe gerados só com ID real**:
  `npm --prefix desktop run steampipe:templates -- --app-id <id>
  --depot-id <id> [--desc texto] [--out pasta]` gera
  `app_build_<id>.vdf` + `depot_build_<id>.vdf` (filemapping
  recursivo, exclusão de `steam_appid.txt`/`*.pdb`). Sem ID real
  recusa gerar; `preview=1` e `setlive` vazio por construção —
  upload não promove branch, promover continua manual com smoke
  na beta antes (fases 4/8/9). Gravar com `--out` fora do repo:
  os arquivos contêm os IDs reais do dono.
- **Estado honesto da demo**: `npm --prefix desktop run demo:check`
  separa o que o shell prova localmente (manifest demo com
  `DEMO_LIMITS`, produto separado no builder, sem arquivo
  proibido) dos bloqueios externos de publicação (corte na cena
  não provado, CTA sem URL, app/depot no portal, build Windows +
  smoke pela Steam). Shell pronto nunca é declarado publicável.
  Prova da rodada: `prepare-dist:demo` + `demo:check --strict`
  verde nos 4 itens locais, bloqueios externos listados, e
  `app-dist` restaurado para a edição completa em seguida.

### Steam Deck / Proton
- [ ] Build Windows rodando via Proton no Deck (ou cliente Linux
      equivalente): boot, FPS em 1280×800, sem tela preta
- [x] Mapeamento gamepad/Deck definido e gameplay básico no
      gamepad implementado; checklist completo (texto, controle,
      pausa, suspensão) em `desktop/lib/deck-checklist.cjs`
      (rodada 21) — sem declarar o selo da Valve
- [ ] Texto legível em 1280×800 provado no Deck; teclado virtual
      só p/ renomear slot, a confirmar no Proton
- [x] Layout de controle gerado (`desktop/steam-input/`, rodada 7);
      publicar como oficial só após validar no configurador do Steam
      e com a ponte ISteamInput lendo as ações (seção Steam Input)

### Lançamento
- [ ] Revisão da Valve (página + build) aprovada com folga de prazo
- [ ] Preço regional (BRL) e desconto de lançamento definidos
- [x] Plano de patch dia 1 e suporte preparado (rodadas 11 e 30,
      sem promessa de conteúdo/DLC/data/cadência/SLA); canal real
      (hub da comunidade + contato) só existe com página/responsável
      do dono

## Conquistas e estatísticas (mapa dos beats + códice — rodada 8)

Fonte única: `desktop/steam/achievements.cjs` (32 conquistas,
10 estatísticas). **Nenhum App ID foi inventado** — quando a conta
Steamworks existir, criar no portal exatamente estes API Names,
com nome/descrição PT-BR e EN do arquivo e os ícones de
`desktop/steam-icons/` (64×64 cor + cinza; conjunto **provisório
final declarado** na rodada 17, com moldura própria e
`manifest.json` de hash/tamanho/motivo, gerado por
`npm run achievement-icons` e conferido no `--check`; arte
definitiva substitui os PNGs mantendo IDs/nomes). O renderer
desbloqueia via `window.arcaDesktop.unlockAchievement(id)` /
`setStat(id, valor)`; ID fora da definição é recusado na ponte,
fora da Steam é no-op e na demo é recusado. O retorno `true` só
vale com aceite real do backend: conquista exige
`achievement.activate(...) === true` e estatística exige
`stats.setInt(...) === true` seguido de `stats.store() === true`
(sem `store`, o valor fica só local e nunca é enviado). Cada conquista
declara beat (1–19 de `docs/NARRATIVA.md` §3 — título e camada
conferidos por teste contra o roteiro atual), camada de certeza
(T/I/R/E), referência quando cita o relato e `wiring` (ligação
real hoje, abaixo).

Regras do mapa (travadas em `desktop/tests/achievements-input.test.cjs`):

- Conquista é **marco único** da história/obra, nunca contador
  farmável ("colete N", "repita X"). Decisão do jogador muda
  custo/ordem/tom, não o desfecho.
- **Beat 18 (bênção/aliança) não tem conquista**: o arco é sinal
  dado, não troféu (Gn 9:8-17). **Beat 19 (epílogo e modo livre)**
  também não: pós-história declarado E não vira troféu de 100%.
- Beat 10 diz quem fecha a porta: *"E fechou-se a porta — todos a
  bordo, e a porta se fecha por fora (Gn 7:16)"*. Nada de premiar
  "trancar por dentro".
- Beats ≥ 10 são **ocultas** (spoiler do ano dentro e da saída).
- 162 grupos/1.092 unidades de planejamento são etiquetados como planejamento/
  reconstrução do jogo (camada E), nunca como número do texto.
- Códice: 3 conquistas de leitura (primeiro verbete, todas as
  categorias, completo com progresso sobre a estatística
  `verbetes_codice_lidos` — total conferido por teste contra
  `docs/CODICE.md`). Verbetes desbloqueiam por beat, sem grind.

| Beat | Conquistas |
|---|---|
| 1 Prólogo | `mundo_antes_das_aguas` |
| 2 Chamado | `o_chamado` (300×50×30, Gn 6:14-16) |
| 3 Primeira madeira | `primeira_tabua` |
| 4 Casco/compartimentos | `casco_e_compartimentos` |
| 5 Pavimentos/luz/cobertura | `pavimento_inferior`, `pavimento_intermediario`, `pavimento_superior`, `faixa_de_luz`, `cobertura_fechada` |
| 6 Vedação/porta | `betume_dentro_e_fora`, `porta_aberta`, `arca_completa` |
| 7 Estoque | `estoque_para_um_ano` (Gn 6:21) |
| 8 Eles vêm | `primeiro_par`, `grandes_mamiferos`, `viveiros_cheios`, `pequenos_alojados`, `todos_os_grupos`, `mil_e_oitenta` |
| 9 Última chamada | `oito_pessoas` (Gn 7:13) |
| 10 Porta fechada por Deus | `porta_fechada` (oculta, Gn 7:16) |
| 11 Chuva | `primeiro_dia_chuva`, `quarenta_dias` (ocultas) |
| 12 Repouso | `repouso_nos_montes` (oculta, Gn 8:4) |
| 13 Espera/vento | `primeiros_cumes` (oculta, Gn 8:5) |
| 14 Corvo/pomba | `ramo_de_oliveira` (oculta, Gn 8:11) |
| 15 Cobertura removida | `cobertura_removida` (oculta, Gn 8:13) |
| 16 Saída | `terra_seca` (oculta, Gn 8:17-19) |
| 17 Altar | `o_altar` (oculta, Gn 8:20; marco único, sem recompensa farmável) |
| 18 Aliança/arco | — nenhuma, de propósito |
| 19 Epílogo e modo livre | — nenhuma, pós-história E |
| Códice | `codice_primeiro_verbete`, `codice_todas_as_categorias`, `codice_completo` (progresso) |

Estatísticas (`int`, acompanhamento — nenhuma conquista depende
de repetir ação): `dias_de_obra`, `pecas_colocadas`,
`pavimentos_concluidos`, `grupos_alojados`, `animais_embarcados`,
`grupos_soltos`, `dias_dentro_da_arca`, `beats_concluidos`,
`verbetes_codice_lidos`, `tempo_de_jogo_min`.

Ligação conferida por teste contra `src/game/integration.ts` e a
UI: campo `wiring` de cada item diz a verdade de hoje — conquistas
**29 `nucleo`** (derivadas do estado por `achievementUnlocks`, já
empurradas à ponte pela UI) + **3 `codice`**
(`codice_primeiro_verbete`, `codice_todas_as_categorias` e
`codice_completo`, derivadas do perfil de leitura em
`src/ui/codex.ts` e juntadas às do núcleo na `ArcaPage`) + **0
`pendente`**; estatísticas **9 `nucleo`** + **1 `codice`**
(`verbetes_codice_lidos`, alimentada pela UI a partir de
`codexProfile.readIds.length`) + **0 `pendente`**. As 32 conquistas
e as 10 estatísticas estão ligadas na build; falta só o portal.

Pendente p/ ligar de verdade: criar no portal com App ID e testar
lançando pela Steam (App ID 480 serve p/ prova de encanamento, não
p/ publicar).

## Ícone e testes da lane desktop

- Ícone: `cd desktop && npm run icon` regenera `build/icon.ico`
  (256/128/64/48/32/24/16), `build/icon.png` (512) e
  `build/icons/*.png` a partir de `concepts/arca/arca-concept-v1.png`
  (recorte proa/porta/rampa), em Node puro, sem baixar nada. É
  placeholder digno; arte final de cápsula/ícone substitui depois.
- Testes: `cd desktop && npm test` (node puro, sem Electron):
  fallback SPA e traversal do protocolo `arca://`, exclusões do
  `prepare-dist`, IDs de conquistas/estatísticas, no-op fora da
  Steam e integridade do ICO. `npm run check` roda tudo + dry-run.

## Janela de jogo (rodada 3)

Shell em `desktop/main.cjs`, lógica pura em
`desktop/lib/window-settings.cjs` (testada). Configuração persiste
em `<userData>/window-settings.json` (escrita atômica):

```js
const s = await window.arcaDesktop.getWindowSettings()
// { mode, width, height, x, y, displayId }
await window.arcaDesktop.setWindowSettings({ mode: "fullscreen" })
await window.arcaDesktop.setWindowSettings(
  { mode: "windowed", width: 1280, height: 720, displayId: 2 })
window.arcaDesktop.onWindowSettingsChanged((s) => { /* refletir na UI */ })
```

- Modos: `fullscreen` (tela cheia do SO), `borderless` (**padrão**,
  sem moldura ocupando o monitor — alt-tab rápido, padrão Steam) e
  `windowed` (moldura, resolução/posição/monitor lembrados).
- Monitor salvo que sumiu, posição fora de qualquer tela ou
  resolução maior que o monitor: normaliza p/ primário/centro,
  nunca abre invisível. Remover monitor em uso move p/ primário.
- Fullscreen, monitor e resolução aplicam **ao vivo**. Trocar a
  moldura (`borderless` <-> `windowed`) **recria a janela e recarrega
  o jogo** (limite do Electron): a UI deve salvar/autosave antes de
  pedir essa troca; o retorno diz `{ applied: "live" | "recreated" }`.
- Atalhos do shell: **F11** ou **Alt+Enter** alterna fullscreen,
  **Esc** sai do fullscreen (nunca fecha o jogo), **Ctrl+Q** sai com
  aviso (`onQuitRequested`, 1,5 s p/ autosave; 2º Ctrl+Q fecha já).
  F5/Ctrl+R/Ctrl+W são bloqueados. Alt+F4/fechar janela são do SO.
- Cursor capturado só em gameplay: a UI pede
  `requestCursorCapture({ playing, menuOpen })` antes de
  `requestPointerLock()`; o shell só autoriza focado e sem menu, e
  manda `onCursorReleased` ao perder foco (sair do pointer lock).
- Instância única (2ª abertura foca a janela), navegação travada em
  `arca://`, links externos não abrem janela.

## Saves e Steam Auto-Cloud (rodada 3)

Store em `desktop/lib/saves.cjs` (testado), um JSON por slot em
`<userData>/saves/<slot>.json` + backup `<slot>.json.bak`:

```js
await window.arcaDesktop.writeSave("slot1", { /* estado */ }) // ou string JSON
const json = await window.arcaDesktop.readSave("slot1")       // string | null
const slots = await window.arcaDesktop.listSaves()
// [{ slot, sizeBytes, modifiedAt, hasBackup }] mais recente primeiro
await window.arcaDesktop.deleteSave("slot1")                  // apaga + .bak
```

- Slot válido: `[a-z0-9_-]{1,32}` (sem caminho, sem espaço). JSON
  inválido ou >16 MB é recusado **sem tocar** no save existente.
- Escrita atômica (temporário + fsync + rename): queda de energia
  não deixa JSON cortado; a versão anterior boa vira `.bak` e a
  leitura cai p/ ele se o principal corromper. Sem `.tmp` sobrando
  nem na falha (disco cheio, destino virado diretório pelo sync):
  o temporário é removido e o erro sobe p/ quem chamou.
- **Auto-Cloud** (configurar no Steamworks quando houver App ID,
  sem código): root `WinAppDataRoaming`, subdiretório
  `Arca de Noe/saves`, padrão `*.json` **e** `*.json.bak`. Conferir
  o nome real da pasta `userData` no Windows antes de publicar a
  regra (vem do `productName`). Testar conflito entre dois PCs.
- `window-settings.json` fica **fora** de `saves/` de propósito:
  resolução/monitor são da máquina, não sincronizam.

### Conflito local × nuvem e migração entre versões (rodada 9)

O Auto-Cloud sincroniza por fora do jogo e, em conflito, a Steam
pergunta antes de abrir, sobrescrevendo um dos lados. A rede de
segurança dentro do jogo é `desktop/lib/save-sync.cjs` (testado com
dois PCs simulados), sobre o store atômico acima:

- **Linhagem por hash, nunca por relógio.** Cada gravação gera
  `<slot>.meta.json` na pasta sincronizada (casa com `*.json`, mas
  não é listado como slot): hash do conteúdo, `baseHash` da versão
  anterior, `deviceId` aleatório (sem nome de máquina), versão do
  app e schema do save. PC com relógio errado não vence conflito.
- **Diário + backups fora da nuvem.** `<userData>/save-local/`
  (não sincroniza) guarda o hash que este PC viu por último e uma
  cópia de toda versão gravada/vista aqui (rotação de 10 por slot,
  nunca apaga a última vista). Se a Steam sobrescrever `saves/`
  com a versão de outro PC, a deste PC continua recuperável.
- **Detecção ao abrir** (`inspectSaves()`): `ok`,
  `novo-neste-pc` (chegou da nuvem, aceita), `fast-forward`
  (outro PC continuou exatamente da minha última versão, aceita em
  silêncio), `legado` (save antigo sem meta, adota com backup),
  `divergente` (os dois jogaram da mesma base),
  `origem-desconhecida` (sync parcial/edição fora do jogo),
  `corrompido` e `save-mais-novo`. Só os três do meio pedem
  escolha; os seguros são aceitos sem tela.
- **Escolha do jogador sem perda** (`resolveSave(slot, id)`): a UI
  mostra os candidatos (atual, `.bak` da nuvem, backups locais)
  com nome/data dos slots do resumo; promover um fotografa o
  atual antes e o mantém em backup + `.bak`. Resolver grava
  `baseHash` = versão substituída, então o outro PC enxerga
  fast-forward, não um novo conflito. Gravar em slot em conflito
  é recusado até resolver — autosave não atropela a escolha.
- **Migração entre versões do desktop/jogo**: o desktop não
  transforma conteúdo (quem migra é o jogo: container v1→v2 na
  UI, envelope do núcleo tolerante a catálogo). O shell garante:
  snapshot local pré-migração, plano declarado em
  `planSaveMigration` (`migrar-com-backup` quando schema/app são
  antigos; a próxima gravação carimba a versão nova no meta) e
  **teto anti-downgrade**: save com schema acima do suportado
  (`SUPPORTED_SCHEMA` em `save-sync.cjs`, hoje container 2 /
  gameplay 1 — subir junto com `src/ui`/`src/game`) é
  `save-mais-novo` e gravar por cima é recusado. Atualizar o jogo
  resolve; reinstalar versão velha não destrói a partida.
- Apagar slot apaga o sincronizado (save + `.bak` + meta);
  backups locais ficam p/ recuperação até purge explícito.
- UI da escolha entregue e ligada (`SaveChoicePanel` na página,
  contrato no `preload.cjs`); falta o teste real com dois PCs +
  regra Auto-Cloud no portal — a simulação cobre a lógica, não a Steam.

## Controles Steam Deck / gamepad (contrato p/ a frente de UI)

Hoje o jogo já tem WASD+mouse **e gamepad básico** (menus/HUD e
mover/câmera/interagir/correr/zoom pela Gamepad API, *standard
mapping*), sem prova com controle real; sensibilidade/bindings do
jogador já chegam ao `NoePlayer` pela cena (rodada 23, abaixo). Para um dia
pleitear "Verificado" no Deck — selo da Valve, não nosso — o
contrato completo segue **esta** tabela — a mesma que vai no layout oficial do Steam Input. Não
emular teclado no layout: mapear como controle de verdade, senão
os glifos na tela mentem.

| Ação do jogo | Teclado/mouse | Gamepad (standard) | Índice |
|---|---|---|---|
| Mover Noé | WASD/setas | analógico esquerdo | axes 0/1 |
| Câmera (orbitar) | arrastar mouse | analógico direito | axes 2/3 |
| Correr | Shift | clicar analógico esq. (toggle)* | button 10 |
| Interagir (porta, peça) | E | A (Deck: botão inferior) | button 0 |
| Cancelar/voltar | Esc | B | button 1 |
| Construir/colocar peça | clique | X | button 2 |
| Alternar vista | V | Y | button 3 |
| Peça/categoria anterior–próxima | roda do mouse | LB / RB | buttons 4/5 |
| Zoom câmera | roda do mouse | LT / RT (analógico) | buttons 6/7 |
| Ordens à família | O | D-pad ↑ | button 12 |
| Códice | C | D-pad ↓ | button 13 |
| Mapa/ajuda | H | View/Select | button 8 |
| Pausa/menu | Esc/P | Menu/Start | button 9 |
| Centralizar câmera | — | clicar analógico dir. | button 11 |
| Navegar menus | mouse/setas | D-pad ou analógico esq. | buttons 12–15 |
| Confirmar no menu | Enter/clique | A | button 0 |

\* Decisão fechada na rodada 7: correr é o clique do analógico
esquerdo (toggle); B é só cancelar/voltar, sem conflito com menu.

Regras de implementação (UI):

- Poll `navigator.getGamepads()` a cada frame; *edge detection*
  p/ botões (não repetir ação a cada frame) e repetição com atraso
  (400 ms, depois 120 ms) só na navegação de menu.
- Zona morta radial 0,18 nos dois analógicos, com reescala do
  restante; câmera com sensibilidade configurável e opção de
  inverter Y. Movimento relativo à câmera, igual ao WASD.
- Último dispositivo usado manda nos glifos da tela (teclado,
  Xbox/Deck). Desconectar controle durante gameplay = pausar e
  mostrar aviso; nunca deixar o Noé andando sozinho.
- Deck é 1280×800: HUD/menus legíveis nessa resolução, alvo de
  foco visível em todo menu, **nenhuma** ação exigindo teclado
  físico (nome de save usa teclado virtual da Steam).
- Trackpads do Deck ficam como mouse reserva (Steam Input), giroscópio
  opcional p/ câmera fina — nenhum dos dois é requisito de gameplay.
- Publicar layout oficial no Steam Input espelhando a tabela e só
  declarar "Full Controller Support" depois de testar no Deck ou
  controle equivalente, do boot ao fechamento, sem tocar no mouse.

## Steam Input de verdade (rodada 7)

Fonte única: `desktop/steam/input-actions.cjs` — dois action sets
(`Gameplay`, `Menu`) e 24 ações nomeadas por gameplay (mover,
câmera, zoom, interagir, cancelar, construir, vista, categoria
anterior/próxima, correr, centralizar, ordens, códice, ajuda,
pausa + navegação/confirmação de menu), cada uma com título EN e
PT-BR, binding padrão Deck/Xbox e glifo por dispositivo.
`cd desktop && npm run steam-input` gera em `desktop/steam-input/`:

- `game_actions.vdf` — manifesto de ações (IGA). Quando houver
  App ID: renomear p/ `game_actions_<AppID>.vdf`, subir no
  Steamworks e apontar o caminho na configuração do Steam Input.
  Nenhum App ID foi inventado.
- `controller_neptune.vdf` / `controller_xboxone.vdf` — layout
  padrão (`controller_mappings` v3) espelhando a tabela acima,
  só com bindings `game_action <set> <ação>`. **Zero emulação de
  teclado/mouse/XInput** — travado por teste
  (`desktop/tests/steam-input.test.cjs`), que também confere que
  toda ação citada existe no manifesto, que toda ação tem binding
  e glifo, e que os arquivos batem com o gerador (`--check` no
  `npm run check`).

Como o renderer lê ações (contrato, sem emular teclado):

1. **Definições/glifos já expostos**: `window.arcaDesktop
   .inputDefinitions()` devolve sets/ações/títulos/glifos; a UI
   mostra o glifo da ação pelo último dispositivo usado (Deck,
   Xbox ou teclado), nunca a tecla que um layout emularia.
2. **Hoje (honesto, reconferido na rodada 23)**: menus e gameplay
   leem gamepad pela Gamepad API (`src/ui/gamepad.ts` nos menus;
   `src/arca/player-input.ts` move Noé/câmera, A interage, L3
   alterna correr, gatilhos dão zoom). O layout VDF sozinho não
   move o Noé: `game_action` só vira entrada se o jogo ler a API
   ISteamInput. Sensibilidade/inverter Y/zona morta e bindings do
   jogador chegam ao `NoePlayer`: a `ArcaScene` lê
   `getInputSettings` da ponte desktop (fallback: sensibilidade da
   UI no localStorage), recarrega ao focar/despausar e repassa
   `cameraSettings`/`inputBindings` — parcial até provar em
   controle/Deck real.
3. **Ponte ISteamInput desenhada (rodada 8)**:
   `desktop/steam/input-bridge.cjs`, testável sem Steam. Ela
   sonda o backend (cliente do `steamworks.js`, se a Steam
   inicializou) em vez de presumir a superfície: sem backend ou
   com backend incompleto, devolve estado neutro
   `{ active:false, source:"none", reason }` e o renderer segue
   com Gamepad API/teclado — nenhum App ID inventado, nada
   fingido. Com backend completo, resolve handles de todos os
   sets/ações na entrada, `activateActionSet("Gameplay"|"Menu")`
   troca o set, e `poll()` devolve estado **nomeado** (digital
   com `pressed`/`released` por borda, analógico clampado) do
   set ativo; erro no meio degrada p/ inativo com motivo, sem
   lançar. Glifo oficial via `GetGlyphForActionOrigin` se o
   backend expuser; senão, tabela das definições. Já fiada no
   shell: `window.arcaDesktop.inputState()` /
   `activateInputSet(name)` (IPC `steam:input-state` /
   `steam:input-activate-set`), logando o status na abertura.
   **Falta provar com backend real** (Steam + controle no
   Windows/Deck): se o `steamworks.js` não expuser input, o
   próximo passo é addon nativo fino atrás da mesma interface
   — o renderer não muda.
4. **Publicar o layout**: importar os VDFs no configurador do
   Steam (conta parceira), conferir cada binding na tela, salvar
   como layout oficial p/ Deck e Xbox e só então declarar
   "Full Controller Support" — depois de jogar do boot ao
   fechamento sem mouse. Trackpads = mouse reserva e giroscópio
   opcional continuam fora do requisito.

## Acessibilidade de entrada no desktop (rodada 12)

Contrato pronto e persistido no shell, p/ a UI/câmera consumirem
(`desktop/lib/input-settings.cjs`, puro e testado; arquivo
`userData/input-settings.json`, escrita atômica, **fora** dos saves
e da nuvem — binding é do dispositivo/PC):

- **Remapeamento das ações de botão** (teclado/mouse e botão de
  gamepad standard): `getInputSettings()` devolve settings +
  bindings efetivos com rótulo por dispositivo (Deck/Xbox/teclado);
  `setInputBinding(set, ação, "keyboard"|"gamepad", valor)` valida
  antes de persistir — conflito no mesmo set, tecla reservada do
  shell (F11/F5), código inválido e ação analógica/gatilho são
  recusados com motivo, sem aplicar nada. Valor `null` desvincula;
  `resetInputBindings(set?, ação?)` volta ao padrão. Esc dividido
  entre Cancelar/Pausa é de propósito e não conta como conflito;
  Gameplay e Menu podem repetir (nunca ativos ao mesmo tempo).
  Analógicos/gatilhos não remapeiam aqui: no Steam Input o layout
  do jogador cobre; fora dele valem zona morta/sensibilidade.
- **Câmera**: `camera: { mouseSensitivity, gamepadSensitivity }`
  (0,2–2×, mesma faixa do ajuste que a UI já persiste),
  `invertMouseY`/`invertGamepadY` separados e `deadzone` radial
  (0,05–0,4; padrão 0,18). Contrato de aplicação p/ o renderer:
  delta × sensibilidade do dispositivo, Y com sinal trocado se
  invertido (`applyCameraDelta` na lib é a referência testada).
  `setInputSettings({ camera: {...} })` mescla parcial e reporta
  override recusado; mudança emite `onInputSettingsChanged`.
- **Ligação (reconferida nas rodadas 23–24)**: a tela de binds
  existe (`InputRemapPanel`) e a `ArcaScene` repassa
  `cameraSettings`/`inputBindings` efetivos ao `NoePlayer`;
  sensibilidade, inverter Y, zona morta e remapeamento chegam ao
  jogador. Falta provar com controle real antes de ampliar a
  declaração na loja.

## Acessibilidade Steam (checklist, estado honesto)

A página da Steam tem seção de acessibilidade própria; só marcar
o que estiver provado na build. Estado conferido no código em
2026-12-15 (rodada 34):

| Recurso | Estado | Evidência / falta |
|---|---|---|
| Remapeamento de controle | parcial | tela de binds persiste e a cena repassa bindings efetivos ao jogador; layout Steam Input sem validação no configurador/backend real |
| Remapeamento de teclado | parcial | tela de binds validada (conflito/reservado/reset) e bindings repassados ao jogador pela cena; sem prova em hardware |
| Sensibilidade de câmera | parcial | ajuste 0,2–2× mouse/gamepad chega ao jogador via ponte desktop (fallback UI); sem prova com controle real |
| Inverter eixo Y | parcial | mouse/gamepad separados, repassados ao jogador pela cena; sem prova em hardware |
| Zona morta do analógico | parcial | padrão 0,18 e ajuste do jogador repassado pela cena; sem prova com controle real |
| Legendas de som essencial | parcial | oito eventos essenciais com legenda PT/EN, tamanho 85–130% e fundo sólido configuráveis; sem dublagem, não é legenda de diálogo |
| Volume | parcial | volumes por canal controlam eventos essenciais, ambiente procedural, lira diegética rara e chamadas curtas; sem trilha de fundo nem dublagem, sem prova audível em hardware |
| Pausar a qualquer momento | parcial | Esc/B/Start pausam e congelam tick; guarda ligada: perda de foco/ocultar e cair o último controle pausam com aviso (PT/EN), voltar o foco não retoma sozinho; sem prova no Deck/overlay real |
| Texto legível / escala de UI | parcial | escala de fonte 85–130% existe e persiste na UI; HUD pensado p/ 1280×800; cena 3D sem escala |
| Contraste alto | parcial | ajuste existe na UI (fundo sólido, texto/foco de contraste máximo); cena 3D não muda |
| Não depender só de cor | parcial | animais têm placa/sinalização além da cor; selos do códice têm legenda textual |
| Qualidade gráfica ajustável | sim | baixa/média/alta com efeito real (sombras/DPR) |
| Janela/resolução | sim | fullscreen/borderless/janela persistidos, monitor lembrado |
| Gamepad completo | não | menus e gameplay básico sim; ações sem ligação + sem prova real — declarar só "controle parcial" |
| Leitor de tela / ARIA | parcial | menus com aria-label/role; cena 3D sem descrição |
| Redução de movimento/trepidação | parcial | ajuste existe e desliga transições da casca; câmera/cena 3D sem redução própria |

Ordem sugerida p/ fechar a seção: provar a guarda de pausa no
Deck (overlay/suspensão), provar ponte ISteamInput +
gameplay/sensibilidade com controle real e áudio audível em
hardware. A declaração candidata, com limitações junto, está na
rodada 34 abaixo.

## Checklist Steam Deck (rodada 24)

Fonte única testável: `desktop/lib/deck-checklist.cjs` — 17 itens
em texto, controle, pausa, suspensão e compatibilidade, cada um
com evidência e o que falta. **Nada aqui declara o selo da Valve**:
"Verified" só existe após teste dela no hardware; a loja diz no
máximo "controle parcial; Steam Deck não testado via Proton".

Resumo reconferido contra o código em 2026-12-15 (rodada 24):
props de input **pousaram** — `ArcaScene` lê a ponte desktop e
passa `cameraSettings`/`inputBindings` ao `NoePlayer` (dois
bloqueadores viraram parcial, pendentes de hardware). Pausa por
foco **pousou e ligou** (rodada 24): guarda em
`src/ui/pauseGuard.ts` com listeners na `ArcaPage` — blur e aba
oculta pausam quem está jogando com aviso no menu de pausa, cair o
último controle pausa e avisa, voltar o foco nunca retoma sozinho
(testes 7/7 da frente 6). **Nenhum bloqueador restante** no
checklist: o que falta é prova em hardware (overlay/suspensão do
Deck podem não disparar blur/`visibilitychange` no Proton), e nada
disso autoriza declarar "Verified".

- **Texto**: escala 85–130% via zoom da casca/HUD (placas 3D não
  escalam), textos base de 10–14px e teclado virtual p/ renomear
  slot — legibilidade real em 1280×800 é pendente de hardware.
- **Controle**: menus e gameplay básico no gamepad pela Gamepad
  API; sensibilidade/inverter Y/zona morta e bindings remapeados
  chegam ao `NoePlayer` pela cena (parcial: sem prova com controle
  real). Steam Input sem validação no configurador/backend real.
- **Pausa**: Esc/B/Start congelam tick e salvam; guarda ligada
  pausa em perda de foco/ocultar e ao cair o último controle, com
  aviso PT/EN e sem retomada automática — parcial até provar
  overlay/suspensão no Deck real.
- **Suspensão**: flush ao ocultar/fechar, save atômico e delta
  clampado em 0,05s protegem contra salto; suspender pelo botão
  power pode não disparar `visibilitychange`, então o progresso
  desde o último flush (cadência de 5s no modo construção) é o
  risco — só prova no Deck fecha.
- **Compatibilidade**: Proton/FPS/bateria sem nenhum teste;
  qualidade ajustável e borderless padrão ajudam, não provam.

## Roteiro de prova em hardware p/ o dono (rodada 25)

Fonte única testável: `desktop/lib/hardware-test-plan.cjs`; folha
imprimível com `npm --prefix desktop run hardware:test-plan`
(redirecionar p/ arquivo e preencher). **Plano, não resultado**:
todo passo nasce "a-executar", nenhum FPS/bateria/legibilidade
daqui pode ir p/ página, requisitos ou selo antes de o dono
executar e devolver a folha com as capturas.

- **PC Windows** (build `win-unpacked`, sem Steam): boot em máquina
  limpa, janela/borderless/F11/alt-tab/monitor, FPS em 1920×1080
  nas três cenas de medição (rampa/porta, canteiro/aldeia,
  interior) por qualidade, controle do boot ao fechamento sem
  mouse (incl. sensibilidade/remapeamento/desconectar), suspensão
  do Windows em slot de teste e capturas 1920×1080 de GPU real
  p/ página/press kit.
- **PC via Steam**: overlay Shift+Tab, conquista e Auto-Cloud
  entre 2 PCs — **só com App ID** (branch beta, ou prova 480
  preparada pela equipe); sem App ID a ponte é no-op e o passo se
  marca bloqueado, nunca improvisar `steam_appid.txt` no depot.
- **Steam Deck/Proton**: boot em 1280×800 declarando o caminho
  (beta × não-Steam) e a versão do Proton, texto/teclado virtual,
  FPS e bateria/W nas mesmas três cenas, controles integrados,
  overlay pelo botão Steam, suspensão curta (1 min) e longa
  (30+ min) pelo power em slot de teste e capturas Steam+R1 como
  prova de Deck — screenshot de loja continua 1920×1080 do PC.
- **Metas de FPS são proposta de leitura** (PC 60 em alta, Deck 30
  em média), não promessa: se não segurar, repete em qualidade
  menor e registra; requisito de sistema só nasce do medido.
- **Folha registra** rótulo da build (título da janela),
  especificação do aparelho, resolução/qualidade, resultado por
  passo (passou/falhou/bloqueado), números e arquivo de evidência
  — nunca senha, Steam Guard, SteamID ou dado bancário. O que
  falhar vira tarefa da frente dona; o checklist do Deck acima só
  muda de status com a folha devolvida.

## Requisitos de sistema provisórios (rodada 26)

Fonte única testável: `desktop/lib/system-requirements.cjs`
(`npm --prefix desktop run system:requirements`, `--en` p/ inglês;
o script reconfere o `app-dist` atual contra o snapshot). **Provisório
declarado, sem promessa**: nada daqui vai p/ a página antes do gate.

Medido nesta VM em 2026-12-15, só o conteúdo do jogo
(`desktop/app-dist`, sem runtime): 25 arquivos, 7.814.040 bytes
(**7,45 MiB** instalados), GLBs de runtime 5,69 MiB, JS embarcado
1,74 MiB, gzip -9 do conteúdo inteiro **0,77 MiB**. Cena integrada
~138 draw calls (~140 no modo construção), ~1,06 M de triângulos.
Quem manda no download é o runtime Electron embutido, estimado em
+80–100 MB desde a decisão de stack e **ainda não medido** no
`win-unpacked`.

Provisório derivado desse orçamento (WebGL2 leve, Chromium de
centenas de MB): mínimo Windows 10 64-bit, dual-core 64-bit, 4 GB de
RAM, GPU integrada moderna com WebGL2, 500 MB livres; recomendado
Windows 11 64-bit, quad-core, 8 GB, GPU dedicada/integrada recente,
500 MB livres. Download estimado em ordem de grandeza: 80–110 MB;
instalação final é o `win-unpacked` inteiro, e os 500 MB são reserva
até medir o depot — não número de loja.

Gate p/ publicar requisito: build Windows em CI com tamanho do depot
medido, download/instalação conferidos pela Steam (branch beta), FPS
nas 3 cenas do roteiro da rodada 25 em PC mínimo/recomendado reais e
boot em máquina limpa na especificação mínima declarada.
Atualização das rodadas 39–40: o JS embarcado passou do teto
aprovado (2.113.092 B contra 1.850.000 B na build das 05:56 UTC;
o enxugamento ainda não pousou nela) e o conteúdo medido subiu
para 7,74 MiB — ver a seção da rodada 40 no fim deste documento; os
números acima ficam como o snapshot da rodada 26.
Atualização 2026-12-16 (Agente 4): snapshot refeito sobre a build
enxugada padrão identificada (dist 11:11 UTC) que passou no smoke
de produção — conteúdo 7,02 MiB, JS embarcado 1.358.010 B dentro
do teto de 1.850.000 B, **citável como conteúdo medido**
(`citable: true` na fonte). Snapshots da enxugada quebrada e da
sem enxugar (2.254.635 B) são histórico/diagnóstico. Requisito
segue provisório: remediar a cada troca de build e medir depot
Windows/FPS em hardware antes de publicar.

## Página da demo e Next Fest (rodada 27)

Fonte única testável: `desktop/lib/demo-page.cjs`; imprimir com
`npm --prefix desktop run demo:page` (PT), `-- --en` (EN) ou
`-- --fest` (checklist do festival). A página da demo está preparada
em PT/EN com os limites declarados na própria oferta, derivados de
`DEMO_LIMITS`: exterior/rampa/porta e pavimento inferior, primeira
etapa da construção, amostra de embarque, um salvamento local
separado e sem conquistas, estatísticas ou nuvem. Pavimentos
superiores, obra e embarque completos e o ano dentro da arca ficam
para o jogo completo.

**Nada disso está publicável ainda e nenhuma data é prometida.**
Continuam bloqueando: corte jogável na cena, app/depot da demo no
portal, CTA com a URL real da página principal, build Windows
testada lançada pela Steam e material capturado do conteúdo real da
demo. No preparo do Next Fest, nenhuma edição escolhida existe ainda:
participação única por jogo, registro pelo app base, página pública e demo
jogável são gates; prazos de revisão são relativos à edição que o
dono escolher e devem ser confirmados no portal. O modelo de anúncio
só pode ser usado depois do registro confirmado.

## Classificação etária e Content Survey (rodada 28)

Fonte única testável: `desktop/lib/content-survey.cjs`; imprimir com
`npm --prefix desktop run content:survey` (PT) ou `-- --en` (EN).
**Preparação interna, não decisão:** nenhuma faixa etária é afirmada,
nenhum selo regional é copiado e nenhum descriptor candidato vira
descriptor oficial. Quem gera/confirma a classificação é o processo
vigente no portal da Steam — e, quando houver, a autoridade regional
competente — a partir das respostas do dono e da build/página finais.
A redação real do portal prevalece sobre as perguntas preparadas aqui.

O questionário vigente tem três seções obrigatórias antes da revisão:
conteúdo geral (gera classificações regionais exibidas na página),
conteúdo maduro (afeta apresentação por preferências do cliente e
exige declarar conteúdo adulto enviado mesmo se inacessível) e IA
generativa (conteúdo pré-gerado que entra no jogo × conteúdo gerado
ao vivo durante a execução). A preparação declara os temas presentes
sem esconder atrás de "sem combate": violência temática, destruição
pelo dilúvio e mortes fora de cena, holocausto de animais limpos sem
abate encenado/gore/recompensa e temas religiosos bíblicos. Também
registra ausências do desenho aprovado (sangue/gore, sexo/nudez,
palavrão, álcool/drogas/tabaco com a vinha fora da v1, apostas, chat/
UGC) e pontos a revisar na build final (doença/cuidado animal, tensão
leve e compras/DLC ainda não decididos).

IA: o desenvolvimento usa agentes de IA, então a seção pré-gerada deve
ser inventariada e descrita pelo dono sobre o conteúdo realmente
consumido pelo jogador na build final (texto, desenho, localização,
arte/modelos ou áudio, conforme entrar). No desenho atual não há IA
ao vivo chamando serviço durante a execução; se mudar, declarar
guardrails antes de submeter. Gate: dono responde no portal, confere
contra build/página finais incluindo conteúdo inacessível, entrega
rota/save de revisão para dilúvio, pregação, ano dentro e altar, e só
publica faixa quando o portal/autoridade gerar ou confirmar. Fontes
oficiais reconferidas em 2026-12-15 estão na fonte testável.

## Inventário de IA pré-gerada (rodada 29)

Fonte única testável: `desktop/lib/ai-content-inventory.cjs`; imprimir
com `npm --prefix desktop run ai:inventory` (PT) ou `-- --en` (EN).
Regra de evidência: só é "confirmado" o que o repo prova; autoria que
o repo não prova fica para o dono confirmar, sem modelo nomeado além
de `image_gen` sem versão exposta.

Confirmado no repo: as 3 pranchas de conceito
(`arca-concept-v1.png`, `construcao-modular-concept-v1.png`,
`ferramentas-concept-v1.png`) foram geradas com a ferramenta integrada
`image_gen`, com prompts integrais guardados, e são referência de
modelagem fora do pacote. Derivados dessa arte: o ícone atual do
executável (recorte determinístico) e as cápsulas rascunho
etiquetadas `rascunho-conceito-nao-publicar` — declarar se entrarem
na build/página finais. Texto do jogo/página e desenho procedural em
código (animais, personagens, ambiente, ícones) entram como conteúdo
criado com ajuda de agentes de IA sob direção/revisão do dono, sem
quantificar proporção nem autoria linha a linha. Áudio/voz e IA ao
vivo estão ausentes hoje; código/testes/automação são ferramenta, sem
esconder o conteúdo embutido neles. Pendente do dono: origem dos GLBs
do Blender (o repo só prova a prancha como referência), ícone e
cápsulas finais, fonte de áudio/voz futura e qualquer asset de
terceiro licenciado. Gate: reconferir contra build/página finais,
incluindo conteúdo inacessível, antes de responder no portal.

## Atualização pós-lançamento, suporte e save (rodada 30)

Fonte única testável: `desktop/lib/post-launch-plan.cjs`; imprimir com
`npm --prefix desktop run post-launch:plan` (PT) ou `-- --en` (EN).
Consolida a Fase 9 do roteiro da rodada 11 sem virar promessa:
**nenhum conteúdo novo, DLC, data, cadência, preço ou SLA de suporte
é prometido** neste plano ou na página. Correção e estabilidade vêm
antes de conteúdo; nada estreia direto no `default` — toda
atualização (hotfix, patch, manutenção, conteúdo novo se o dono um
dia decidir, demo) sobe na branch `beta`, prova lançada pela Steam
(incluindo save da versão anterior abrindo) e só então promove, com
notas PT/EN declarando mudanças, estado dos saves e problemas
conhecidos. Anúncio público só depois de build provada.

Suporte: hub da comunidade + contato da página definido pelo dono,
nenhum canal anunciado antes de existir com responsável. Intake pede
versão/canal do título da janela, plataforma/hardware, controle,
passo a passo/frequência e log apenas manual e voluntário;
severidades P0–P3 da Fase 9, nunca pedir senha/código/pagamento/
documento e save só com consentimento explícito. Plantão de 72 h e
revisão diária por 2 semanas são meta interna conforme a equipe
real do dono, não SLA anunciado; depois, janela regular interna sem
cadência pública prometida.

Política de save entre versões, derivada do mecanismo provado em
`desktop/lib/save-sync.cjs` (schema suportado hoje: container 2,
gameplay 1): versão nova lê save de versão pública anterior, com
migração na leitura, snapshot local pré-migração fora da nuvem e
carimbo na gravação seguinte. Schema só sobe junto de migração,
fixture de save antigo e teste, com `SUPPORTED_SCHEMA` subindo no
mesmo passo. Save de versão mais nova nunca é sobrescrito por build
antiga (teto anti-downgrade); conflito de nuvem é escolha do jogador
sem apagar candidatos e sem decidir por relógio. Rollback pode
recusar save mais novo e não desfaz conquista registrada — hotfix
para frente é preferível nesse caso. Beta/Playtest quebra save só
com aviso prévio explícito; demo tem namespace separado e o save da
demo não é lido pelo jogo completo, sem importação prometida.
Exceção inevitável à compatibilidade exige aviso público antes da
atualização e impacto declarado na nota — silêncio não é opção.
Texto público candidato PT/EN em `PAGINA-STEAM.md` §12, para o dono
adaptar só quando houver canal real e build pública.

## Checklist de submissão da página p/ revisão (rodada 31)

Fonte única testável: `desktop/lib/store-page-submission.cjs`;
imprimir com `npm --prefix desktop run page:submission-checklist`
(PT) ou `-- --en` (EN). É preparo, **não submissão**: nada foi
enviado, nenhuma data de "Em breve" ou de lançamento é prometida e
aprovação não é garantida. Enviar para revisão é ação do dono no
portal, com conta e app reais. A ordem do roteiro se mantém:
**revisão da página vem antes da revisão da build**, e cada
afirmação da página (conquistas, nuvem, controle, Deck, idiomas,
requisitos) só entra com prova na build que o jogador recebe —
conceito não é screenshot, blocagem não é modelo final, EN parcial
não é listado como completo e "Verificado" no Deck nunca é
prometido (decisão da Valve).

Tempos de espera são **estimativa para planejar folga, nunca
garantia** nem promessa pública, a reconfirmar no portal na época
(regra de loja muda): revisão da página tipicamente em 3–5 dias
úteis, submeter ao menos 7 dias úteis antes do "Em breve" desejado
e reservar um ciclo extra para correção e reenvio (cada reenvio
volta para a fila); "Em breve" no ar pelo mínimo exigido antes de
lançar (documentação atual: 2 semanas, contadas da publicação
aprovada, não da submissão); espera do Steam Direct de 21 dias é
de lançamento, não da página; papelada da conta pode levar semanas
e é o item mais lento; revisão da build sem número assumido neste
checklist, só depois da página aprovada. Rejeição ou pedido de
ajuste é retorno normal: corrigir a causa, registrar o que mudou e
reenviar, sem anunciar prazo novo enquanto não aprovar.

O checklist cobre pré-condições (conta, app, nome/marca conferidos),
textos/tags/categorias, cápsulas/screenshots/trailer reais,
afirmações só com prova, conformidade (Content Survey respondido
pelo dono contra a build final sem faixa etária afirmada por nós,
declaração de IA pré-gerada do inventário da rodada 29, privacidade
com responsável/contato/URL pública e revisão legal, contato de
suporte real), o envio em si (preview PT/EN conferido por inteiro,
registro do que foi enviado) e o pós-aprovação (publicar o
"Em breve", hub da comunidade, página mantida honesta a cada build
promovida). Bloqueios conhecidos hoje — sem conta/app reais, nome
não conferido, mídia final dependente de GPU real, requisitos ainda
provisórios, Content Survey/IA não respondidos, privacidade sem URL
estável, conquistas/Auto-Cloud não provados no portal — estão
listados na fonte para reconfirmar na época, não como sentença
permanente. Resumo espelhado em `PAGINA-STEAM.md` §13.

## Plano de wishlist e anúncio sem data (rodada 32)

Fonte única testável: `desktop/lib/wishlist-plan.cjs`; imprimir com
`npm --prefix desktop run wishlist:plan` (PT) ou `-- --en` (EN).
É preparo, **não campanha**: a página ainda não existe, nenhuma
data de lançamento, preço ou número de wishlist é prometido e
nenhuma campanha paga é assumida. Wishlist só começa com a página
"Em breve" aprovada e publicada (rodada 31) — antes disso não há
CTA para onde apontar nem métrica para acompanhar, e o nome final
precisa estar conferido antes de acumular lista, porque trocar
nome/página depois custa a wishlist.

Cada anúncio pede uma coisa só — adicionar à lista de desejos —
sem data, preço, desconto ou conteúdo futuro, e só com fato já
provado (página no ar, demo publicável com CTA real, Next Fest
após registro confirmado na edição do dono). Nunca comprar
wishlist, oferecer recompensa/sorteio por wishlist, simular
engajamento ou pedir review; ritmo por fato novo, sem spam e sem
contagem regressiva para data que não existe. Modelos candidatos
PT/EN do anúncio da página e de fato novo estão na fonte, com
placeholders para a URL real e glossário respeitado (*ark*, nunca
*ship*; *gopher wood*), para o dono adaptar só com página real.
Data de lançamento só é anunciada quando preço regional, desconto
e build estiverem decididos; até lá, "Em breve" sem data, e o
aviso a quem tem o jogo na lista é o automático da Steam, sem
bônus por wishlist.

Métricas declaradas são **leitura interna para decidir o próximo
passo, nunca meta pública** nem número divulgado como prova de
sucesso, e saem só dos relatórios agregados da própria Steam —
sem telemetria própria, coerente com a privacidade: wishlist
líquida (adições menos remoções, leitura semanal; diária só em
demo/festival/lançamento), visitas à página e conversão visita →
wishlist (separar alcance de problema de página), origem por UTM
própria de cada canal/anúncio, seguidores da página/hub, downloads
e jogadores da demo quando ela existir (download sem wishlist
aponta limite, CTA ou página) e, depois de lançar, conversão de
wishlist em compra como diagnóstico interno. Hoje nenhuma dessas
métricas existe: os relatórios só nascem com a página no ar.
Bloqueios conhecidos e decisões do dono (canais e responsável,
orçamento de divulgação, edição do Next Fest, data/preço, divulgar
ou não algum número — padrão: não divulgar) estão listados na
fonte. Resumo espelhado em `PAGINA-STEAM.md` §14.

## Press e criadores sem prometer chave/data (rodada 33)

Fonte única testável: `desktop/lib/press-creators-plan.cjs`;
imprimir com `npm --prefix desktop run press:plan` (PT) ou
`-- --en` (EN). É preparo, **não campanha**: hoje não há página
publicada, App ID, demo publicável nem build de imprensa, então
nenhuma chave, cópia de avaliação, data ou embargo é prometido a
imprensa/criadores, e o press kit ainda não enviável declara o
estado real — gate dos 19 beats fechado atrás de opção dev,
0/162 grupos com modelo procedural próprio, 162 com modelagem
definitiva e 0 em blocagem nas dimensões finais, com os animais
atuais **temporários** por decisão do dono (2026-12-16; modelagem
final melhor depois, sem anunciar os atuais como arte final),
áudio procedural (essencial com legenda, ambiente contínuo, lira
diegética rara e chamadas curtas sem palavras) sem trilha de
fundo/dublagem e sem prova audível em hardware, EN na build sem
listar na interface até QA/shell, Deck sem bloqueador de código
e sem prova em hardware, screenshots só com o título de captura
anterior e cápsulas rascunho de conceito etiquetadas
não-publicar.

Contato só com fato real no ar: apresentação com a página
"Em breve" aprovada e publicada e URL real, convite de demo só
com a demo publicável e limites declarados, Next Fest só após
registro confirmado. Chave/cópia de avaliação só existe com App
ID real, build candidata provada na beta e decisão do dono, e
vai **sem contrapartida** — nada de pedir nota, review, wishlist
ou cobertura em troca; pede-se apenas a declaração de
recebimento. Embargo só com data real decidida e acordo escrito.
Cobertura paga não é assumida; se um dia houver, é declarada como
paga. Modelos candidatos PT/EN (apresentação da página, resposta
a pedido de chave sem promessa e convite de demo) estão na fonte
com placeholders e glossário respeitado (*ark*, nunca *ship*;
*gopher wood*), para o dono adaptar só com o fato correspondente
no ar. Inventário do press kit, bloqueios conhecidos e decisões
do dono (contato real, lista curada, cópias, embargo, cobertura
paga, nome/arte finais) estão listados na fonte e espelhados em
`desktop/press-kit/` e `PAGINA-STEAM.md` §15.

## Acessibilidade declarada na loja (rodada 34)

Fonte única testável: `desktop/lib/accessibility-store.cjs`;
imprimir com `npm --prefix desktop run accessibility:store` (PT)
ou `-- --en` (EN). É preparo, **não publicação**: página fora do
ar, nenhum selo inventado e controle apenas parcial. O texto
candidato PT/EN declara só o que existe — escala de fonte da
interface de 85% a 130%, contraste alto e redução de movimento da
interface; legendas de som essencial em português e inglês com
tamanho e fundo sólido configuráveis; volumes por canal para os
sons existentes; remapeamento de ações de botão, sensibilidade,
inverter eixo Y e zona morta; pausa a qualquer momento e modo
história como padrão, sem derrota por prazo — sempre com os
limites junto: ajustes visuais valem para a interface, não para a
cena 3D; suporte a controle é parcial; não há dublagem, música
de fundo, leitor de tela completo nem modo daltonismo nesta build.

Não declarar: leitor de tela completo (aria existe em menus, cena
3D sem descrição), modo daltonismo (não existe paleta
alternativa), legendas de diálogo (sem dublagem) e controle
completo/Steam Deck Verificado (sem prova em hardware; selo é
decisão da Valve). Antes de marcar qualquer opção no portal,
reconfirmar cada recurso contra a build final publicada e provar
em hardware o que depender de controle, Deck, overlay/suspensão,
legibilidade 1280×800 e áudio audível. EN segue parcial na
casca/HUD, então o texto em inglês não autoriza listar inglês
completo. Resumo espelhado em `PAGINA-STEAM.md` §16.

## Localização declarada na loja (rodada 35)

Fonte única testável: `desktop/lib/localization-store.cjs`;
imprimir com `npm --prefix desktop run localization:store` (PT)
ou `-- --en` (EN). É preparo, **não publicação**: página fora do
ar, PT-BR completo e EN na build sem marcar inglês na
interface. Estado conferido nesta rodada: casca, HUD, painéis,
objetivos, **códice de 51 verbetes com corpo**, diário de 19
entradas com corpo e nomes EN dos 162 grupos em EN
(`src/ui/i18n.ts` e tabelas de exibição), com seletor persistido.
Segue só em PT-BR a tela de erro do shell desktop; QA de
localização ainda pendente. Página da loja, 32 conquistas + 10
estatísticas e 24 ações Steam Input em EN estão prontos fora do
jogo e não autorizam declarar inglês do jogo.

A tabela de idiomas do portal não tem caixa de "parcial":
**EN ainda não se marca como inglês na interface**, até QA de
localização e tela de erro do shell traduzida. A declaração
candidata lista só português brasileiro na interface e descreve
o EN no texto da página, com o que falta nomeado (QA e shell). Áudio completo nunca se marca — não há dublagem em
idioma nenhum nesta build — e legenda de som essencial não vira
legenda de diálogo, em PT nem em EN. Inglês só entra na tabela
com QA de localização feito e tela de erro traduzida. Resumo espelhado em
`PAGINA-STEAM.md` §17.

## Preço e desconto como decisão do dono (rodada 36)

Fonte única testável: `desktop/lib/pricing-plan.cjs`; imprimir
com `npm --prefix desktop run pricing:plan` (PT) ou `-- --en`
(EN). É preparo, **não publicação**: página fora do ar, sem App
ID nem pacote no portal, e **nenhum valor é inventado** — preço
base, preços regionais, desconto e modelo comercial são decisão
do dono registrada no portal, com a conta que tem permissão de
gerenciar preço e desconto. A folha traz os fatores da decisão
(duração ainda não medida em playtest, rejogabilidade,
single-player sem multiplayer, Acesso Antecipado não recomendado
agora, comparáveis ainda não levantados, promoções futuras,
idioma/estado da build com EN parcial declarado) e campos em
branco p/ o dono preencher só na época da decisão.

Regiões e moedas declaradas a partir da documentação Steamworks
conferida em 2026-12-15, p/ reconferir no portal: preço em
**37 moedas e os 4 grupos regionais** em USD (`USD_CIS`,
`USD_LATAM`, `USD_MENA`, `USD_SASIA`, com países nomeados na
fonte). Moeda sem preço torna o jogo indisponível p/ quem
depende dela, então a conferência final é moeda a moeda,
incluindo incrementos obrigatórios. Três métodos de conversão a
partir do preço em USD escolhido — só câmbio, só poder de
compra e multivariável; recomendação desta fonte é começar pela
multivariável, com revisão manual obrigatória do BRL e dos
grupos regionais, aceitando ou ajustando moeda a moeda. Imposto
segue a norma local de exibição da Steam.

Desconto segue a regra da plataforma, sem percentual nosso
decidido: desconto de lançamento opcional de 10% a 40% por 7 a
14 dias, configurado antes do lançamento; desconto comum de
10% a 95% por 1 a 14 dias, com e-mail de wishlist a partir de
20%; cooldown de 30 dias após lançamento, aumento de preço em
qualquer moeda e desconto anterior, com venda sazonal isenta só
do cooldown entre descontos. Preço inicial e ajustes passam por
revisão da Valve em geral em 1 a 2 dias úteis. Data só se
anuncia com preço regional e desconto decididos ou
explicitamente recusados, página aprovada e build candidata
testada. Resumo espelhado em `PAGINA-STEAM.md` §18.

## Nome do jogo e busca de marca sem decidir nome (rodada 37)

Fonte única testável: `desktop/lib/name-trademark-plan.cjs`;
imprimir com `npm --prefix desktop run name:plan` (PT) ou
`-- --en` (EN). É preparo, **não decisão nem parecer jurídico**:
página fora do ar, sem App ID, **nenhum nome é decidido** e
nenhuma busca foi feita ainda. "Arca de Noé" / "Noah's Ark" seguem
nomes de trabalho genéricos, com colisão provável na busca da
loja e risco de marca já registrados; o exemplo com subtítulo
distintivo de `PAGINA-STEAM.md` §1 continua exemplo, não escolha,
e nenhum candidato novo foi registrado. Nome final, subtítulo e
nome localizado são **decisão registrada do dono** depois da
conferência — ou decisão registrada de assumir o risco sem ela.

A folha prepara a conferência inteira: variantes de cada
candidato (exato com e sem acento/apóstrofo, subtítulo sozinho,
palavra distintiva sozinha, grafias de som parecido, nome com
termos do gênero) nas superfícies que importam — busca da loja
Steam em PT/EN, outras lojas de jogo, INPI e USPTO nas
**classes 9 e 41** (software de jogo baixável e
entretenimento/jogo online, incluindo pedidos em andamento;
classe 28 só se houver brinquedo ou jogo físico), bases
internacionais (TMview, EUIPO, WIPO Global Brand Database) e
web/domínio/redes sem confundir disponibilidade com direito.
Colisão não é só nome idêntico: som, grafia, significado e
impressão geral parecidos em entretenimento relacionado já são
risco, e nome genérico ou descritivo pode não registrar mesmo
sem colisão direta. Busca preparada não é clearance: dúvida vai
p/ advogado de marcas, e pedido protocolado não se anuncia como
registro concedido.

Regra da plataforma que manda no calendário, da documentação
Steamworks conferida em 2026-12-15 p/ reconferir no portal:
nome troca livremente só até a revisão pré-lançamento da página;
depois dela, trocar exige suporte da Valve com justificativa. O
nome vive em três lugares — loja e busca, Steamworks/biblioteca
e comunidade, e cada pacote de compra no checkout — mais demo
como produto separado e nome localizado conferido em separado.
Enviar a página p/ revisão, anunciar nome, abrir wishlist ou
encomendar cápsula final só com nome final conferido; ao fechar
o nome, atualizar todos os lugares na mesma decisão. Resumo
espelhado em `PAGINA-STEAM.md` §19.

## Plano de áudio — procedural na build, prova audível pendente (rodada 20, estado 2026-12-16)

Estado conferido em 2026-12-16: **o jogo tem áudio procedural
WebAudio** (`src/ui/audioEngine.ts`) — buses com volume real,
eventos essenciais com legenda, ambiente contínuo, lira rara
diegética e chamadas curtas sem palavras, tudo sintetizado, sem
asset sonoro, sem trilha de fundo e sem dublagem. O contrato vive
em `desktop/lib/audio-plan.cjs` (testado em
`desktop/tests/audio-plan.test.cjs`); loja/press declaram só áudio
procedural. O que falta é prova audível em hardware real (PC/Deck,
roteiro `a-executar`) — sem ela, nada de prometer mix final.

Direção (docs/VOZES.md §6 + decisões do dono de 2026-12-15):
som diegético primeiro; decisão 9 — texto + chamadas curtas antes de
dublagem completa; decisão 10 — lira rara e diegética dentro da arca,
fragmentos curtos em refeição/espera com longos intervalos. Toda
melodia é E, nunca "música bíblica autêntica"; sem órgão/coro/piano/
orquestra/shofar como assinatura.

- **Buses de volume** (VOZES §6.6): geral, música (lira diegética),
  ambiente, trabalho/efeitos, animais, chamadas de voz, interface —
  cada um com padrão e rótulo PT/EN no contrato.
- **Eventos catalogados**: 23, por beat e bus, com fonte declarada
  (procedural WebAudio, gravado a produzir/licenciar, ou chamada de
  voz curta). Evento essencial (animais chegando, animal em
  sofrimento, selagem, chuva no casco, águas baixando, corvo, pomba
  pousando e pomba se afastando) exige legenda PT/EN e par
  visual/textual — nenhuma informação
  essencial só em áudio, travado por teste.
- **Lira**: só com pessoa tocando — músico vizinho na aldeia e
  família na espera. Sem fonte visível/plausível, não toca.
- **Selagem** é evento do beat 10 (quem fecha é Deus, Gn 7:16), nunca
  feedback de botão; ramo, altar e arco sem som de recompensa.
- **Técnica**: WebAudio no renderer, sem dependência nova na fase 1;
  contexto nasce em gesto do jogador; pausa/perda de foco suspendem
  sem estalo; distância + filtro entre pavimentos; mono legível;
  assets gravados em Ogg/Opus com licença registrada.
- **Fases**: 1 ambiente/trabalho + legendas de som → 2 animais e
  chamadas → 3 lira → 4 mix Deck/mono. Legendas da seção de
  acessibilidade entram junto com a fase 1, não antes.

## Localização EN do jogo — inventário e ordem (rodada 9)

PT-BR é o idioma completo; EN está parcial na casca/HUD e completo
na página da loja (rodada 18) e em parte da lane desktop. Inventário a partir dos docs/definições (sem tocar
`src/` nesta rodada; contagens de UI são estimativa por área p/
dimensionar, confirmar na extração de strings):

| Área | Volume estimado | Estado EN | Fonte |
|---|---|---|---|
| Página da loja + press kit | ~2.100 palavras | feito EN completo (curta/longa/features/EA/privacidade/idioma/conteúdo, rodada 18) | `docs/PAGINA-STEAM.md`, `desktop/press-kit/` |
| Conquistas (32) + estatísticas (10) | nome+descrição ×42 | feito PT/EN, camada declarada | `desktop/steam/achievements.cjs` |
| Ações Steam Input (24) | título ×24 | feito PT/EN + glifos | `desktop/steam/input-actions.cjs` |
| Shell desktop (tela de erro, título, About) | ~30 strings curtas | só PT | `desktop/lib/diagnostics.cjs`, `version.cjs` |
| Menus/HUD/pausa/configurações/loading | ~150–250 strings curtas | EN parcial (casca/HUD; resto PT) | áreas da frente 6 (casca Steam) |
| Objetivos e prompts por beat/fase | 19 beats × objetivo+prompts | só PT | `docs/NARRATIVA.md` §3, `docs/GAMEPLAY.md` (seletores) |
| Ordens/ajudantes, família, vizinhos | nomes de papel, ordens, fases | só PT | `docs/NARRATIVA.md` §2, `docs/GAMEPLAY.md` |
| Códice (51 verbetes no doc) | ~5.000 palavras + categorias/selos/dicas | só PT | `docs/CODICE.md` |
| Diário da família | 19 entradas (1 por beat) | só PT | `docs/NARRATIVA.md`, UI do diário |
| Placas/sinalização no mundo, nomes de animais/grupos | 162 grupos + placas | só PT | catálogo do jogo (frentes 3/4) |
| Erros/avisos de save e conflito | ~20 strings | só PT (contrato novo, rodada 9) | seção de saves acima |

Sincronia (rodada 14): `docs/CODICE.md`, a conquista
`codice_completo` e a build (`src/ui/codexData.ts`) estão todos em
**51 verbetes** — material de loja pode afirmar 51.

Regras que a tradução não pode quebrar (base bíblica): selos
T/I/R/E com legenda traduzida sem virar afirmação mais forte;
referências no formato EN (Genesis 6:14); nomes de tradição
(Emzara etc.) sempre etiquetados como tradição; paráfrase nunca
entre aspas como citação, em nenhum idioma; termos hebraicos
(tevah, gofer, tsohar) mantidos com glosa, não traduzidos por
"ark/ship" que apague o sentido. Nome do jogo em EN é decisão do
dono (página usa o título atual; não inventar "Noah's Ark" como
produto sem checar colisão de marca, ver `PAGINA-STEAM.md`).

Ordem de tradução recomendada:

1. **Extração primeiro (frente 6)**: strings da UI/HUD/objetivos
   fora do código, com ID estável e contexto (tela, limite de
   caracteres p/ Deck 1280×800). Sem isso, traduzir é retrabalho.
2. **Casca jogável**: menus, HUD, pausa, configurações, loading,
   prompts, ordens — é o que a demo/Next Fest mostra; EN aqui
   destrava demo internacional antes do conteúdo longo.
3. **Objetivos dos 19 beats + diário**: texto curto, alto impacto;
   fechar o PT do diário antes de traduzir (não traduzir rascunho).
4. **Códice**: maior volume e maior risco teológico; traduzir por
   categoria com revisão de quem mantém a base bíblica, verbete a
   verbete mantendo camada/referência. Pode ir depois do
   lançamento da casca EN se a página declarar o estado honesto.
5. **Mundo**: placas e nomes de grupos (162) — muitos são nomes
   comuns de animais; conferir termo a termo, sem prometer
   taxonomia que o jogo não afirma.
6. **Shell desktop + erros de save/conflito**: pequeno, fazer
   junto da casca (tela de erro em PT p/ jogador EN é suporte
   garantido).
7. **QA de localização**: pseudo-localização (texto 40% maior),
   Deck em EN do boot ao fim, busca do códice sem acento já
   existe — em EN, busca precisa tolerar o mesmo. Só listar
   "Inglês" na página quando casca + objetivos + códice estiverem
   na build; antes disso, declarar parcial ou não listar.

## Privacidade e confiança (rodada 10)

**Estado hoje: coleta zero por padrão.** Sem conta própria, sem
anúncios, sem analytics, sem telemetria, sem relatório de crash
automático. Guardrails puros em `desktop/lib/privacy.cjs`
(inventário + regras, **sem transporte nem endpoint** — ligar
coleta exige decisão do dono, política publicada e revisão legal).

### Inventário honesto de dados

| Dado | Onde fica | Sai da máquina? |
|---|---|---|
| Saves (inclui nome do slot) | `<userData>/saves`; backups em `save-local` | Só via Steam Auto-Cloud (edição completa); backups nunca sincronizam; demo só local |
| Conquistas/estatísticas | Conta Steam | Só o ID/contador, ao desbloquear/atualizar; demo desligado no shell |
| Logs de diagnóstico | `<userData>/logs`, rotativo 5×1 MB, mascarado | Nunca automático; jogador anexa ao suporte se quiser |
| Janela/resolução/monitor | `<userData>/window-settings.json` | Nunca |
| Config da UI + leitura do códice | Armazenamento local do renderer | Nunca (fora do Auto-Cloud) |
| Teclado/gamepad/Steam Input | Memória, tempo real | Nunca gravado/enviado pelo jogo |
| Conta/compra/overlay/amigos | Steam (Valve) | Plataforma, política da Valve; jogo não recebe senha/e-mail |

Ressalva honesta: nome de slot é texto livre do jogador e
sincroniza com o save — a política avisa para não pôr dado
pessoal nele. Log mascarado reduz, mas não é garantia absoluta
contra todo texto que um erro futuro possa embutir; por isso o
envio é sempre manual e o jogador pode ler antes de anexar.

### Política de privacidade PT/EN (rascunho)

`desktop/privacy/PRIVACIDADE-pt-BR.md` e `PRIVACY-en.md`:
resumo em uma frase, o que fica local, o que a Steam processa,
o que o jogo não faz, direitos (LGPD/GDPR), crianças e regra de
mudança (política atualiza **antes** de qualquer coleta nova).
Responsável, contato, vigência e URL pública são `TODO` do dono
— nenhum dado inventado; publicar só com revisão legal e URL
estável p/ o campo de política da página Steam.

### Telemetria futura: desenho, não implementação

Se um dia existir (ex.: balanceamento do ano dentro, crash rate
por build), as regras já estão travadas em código/teste:

- **Opt-in explícito, desligado por padrão**: ausência, corrupção
  ou consentimento de versão antiga = desligado e re-perguntar.
  Sem dark pattern: recusar é tão fácil quanto aceitar, e o jogo
  é idêntico recusando.
- **Allowlist de campos** (`sanitizeTelemetryEvent`): evento,
  versão/canal/edição, plataforma, beat, faixas de duração/FPS,
  código de erro. SteamID, IP, nome de slot, texto livre e
  fingerprint são descartados mesmo se o chamador tentar.
- **Transparência local**: fila visível ao jogador antes do envio,
  botão de apagar fila e de revogar (revogar para e purga).
- **Retenção proposta**: bruto ≤90 dias, agregado ≤13 meses;
  endpoint, controlador e base legal definidos antes de ligar,
  com avaliação de impacto (LGPD/GDPR) e menores sempre fora.
- **Mudança de escopo = novo consentimento** (versão do
  consentimento sobe; opt-in antigo não cobre coleta nova).

Gate de lançamento: nenhuma afirmação de privacidade na página
Steam além do provado aqui; se telemetria entrar, página,
política e consentimento mudam juntos, antes da build.

## Roteiro de lançamento e suporte (rodada 11)

Fonte única ordenada em `desktop/lib/launch-plan.cjs` (fases, dono
de cada passo e gates travados por teste). Checklist imprimível:
`npm --prefix desktop run launch:checklist`. Prontidão local do
repo: `npm --prefix desktop run launch:check` — ela **não** verifica
o portal e nunca marca conta/App ID/preço como prontos. **Nenhuma
data, preço ou App ID neste roteiro**: valores reais entram quando
o dono os cria/decide no Steamworks. Prazos citados são regras
relativas da Valve na documentação vigente — reconfirmar no portal
na época, porque regra de loja muda.

Legenda: **[DONO]** só o dono executa/decide (identidade, dinheiro,
preço, botão) · **[EQUIPE]** frentes/agentes preparam e provam ·
**[VALVE]** revisão externa, fora do nosso controle · **GATE** =
não avançar sem cumprir.

Registro de evidência de cada build que sobe (preencher na hora,
nunca de memória): versão/canal/sha do título da janela, Build ID
do SteamPipe, depot(s) e manifesto(s), branch, quem subiu, smoke
feito e resultado. É esse registro que torna rollback possível.

### Fase 0 — Pré-condição de produto

- [ ] **GATE [EQUIPE]** Loop jogável integrado na cena de ponta a
      ponta em build desktop (gates de afirmação em
      `PAGINA-STEAM.md` §7). Sem isso, página/demo/Next Fest só
      vendem promessa — parar aqui.
- [ ] **[EQUIPE]** Requisitos de sistema medidos em máquina limpa e
      FPS no Deck/Proton registrados; página declara só o medido.

### Fase 1 — Conta Steamworks [DONO]

1. [ ] **[DONO] GATE** Conta Steamworks regular: acordo assinado,
   identidade, dados bancários e fiscais aprovados. A papelada pode
   levar semanas — é o item mais lento, começar por ele.
2. [ ] **[DONO] GATE** Permissões mínimas: publicar alterações e
   gerir preço/desconto só p/ quem realmente lança; 2FA em toda
   conta com acesso; conta de build separada, sem poder de preço.
3. [ ] **[DONO] GATE** Steam Direct do app base pago e data do
   pagamento registrada: há espera mínima da Valve entre pagar a
   taxa e poder lançar (documentação atual: 21 dias), e a taxa é
   recuperável após receita bruta ajustada mínima (atual: US$ 1.000).
   Conferir valores vigentes no portal ao pagar.
4. [ ] **[DONO] GATE** Nome final conferido na loja e marca antes
   de criar o app (trocar depois custa página e wishlist).

### Fase 2 — App ID, depots, branches, Steamworks

1. [ ] **[DONO] GATE** Criar o app base; App ID real anotado no
   registro do dono, **nunca** chutado em código/doc.
2. [ ] **[DONO+EQUIPE] GATE** Depot Windows x64 com o `win-unpacked`,
   pacote da loja incluindo o depot e launch option p/ o executável.
   Linux/Deck: build Windows via Proton é o caminho atual; depot
   Linux só se houver build provada.
3. [ ] **[DONO+EQUIPE]** Branches: `default` (jogadores), `beta`
   com senha (teste) e uma interna. Regra: **nada estreia no
   default** — sobe na beta, prova, depois promove.
4. [ ] **[DONO+EQUIPE]** Conquistas/estatísticas criadas no portal
   com os IDs exatos de `desktop/steam/achievements.cjs` + ícones;
   Auto-Cloud configurado **só** p/ a pasta de saves (backups locais
   e config de janela fora), com cotas compatíveis com 3 slots.
5. [ ] **[EQUIPE]** `game_actions.vdf` renomeado com o App ID real,
   layout validado no configurador do Steam e publicado como
   oficial só com a ponte ISteamInput provada.
6. [ ] **[DONO] GATE** Política de privacidade com responsável,
   contato e URL pública estável (rascunho em `desktop/privacy/`,
   revisão legal) antes de linkar na página.

### Fase 3 — Página "Em breve"

1. [ ] **[EQUIPE] GATE** Cápsulas nos tamanhos vigentes do portal,
   5+ screenshots reais e trailer capturados da build que o
   jogador recebe — conceito não entra como screenshot.
2. [ ] **[DONO+EQUIPE] GATE** Textos/tags/categorias de
   `PAGINA-STEAM.md` colados no portal; cada afirmação (conquistas,
   cloud, controle, Deck, idiomas) só marcada com prova na build.
3. [ ] **[DONO]** Classificação etária (Content Survey vigente,
   preparado na rodada 28 sem decisão afirmada), textos legais e
   contato de suporte.
4. [ ] **[VALVE] GATE** Página enviada p/ revisão com folga:
   submeter ao menos 7 dias úteis antes do "Em breve" desejado
   (revisão típica de 3–5 dias úteis, sem garantia). Revisão da
   página vem **antes** da revisão da build. Checklist completo de
   preparo na seção da rodada 31
   (`npm --prefix desktop run page:submission-checklist`).
5. [ ] **[DONO] GATE** "Em breve" publicado e no ar pelo mínimo
   exigido antes de lançar (documentação atual: 2 semanas).
   Página no ar ativa o hub da comunidade: fixar tópico de
   apresentação e o template de bug (`desktop/support/`).
6. [ ] **[DONO] GATE** Preço regional (incl. BRL) e desconto de
   lançamento decididos no portal. Sem decisão registrada, não há
   data pública — página fica em "Em breve" sem promessa.

### Fase 4 — Build candidata e teste pela Steam

1. [ ] **[EQUIPE] GATE** Congelar candidata: versão decidida (sai
   do 0.1.0 só por decisão), canal `release` apenas no build de
   lançamento, sha registrado; depois do congelamento, só correção
   de bloqueador entra.
2. [ ] **[EQUIPE] GATE** Depot gerado pelo roteiro Windows
   (`build-windows-ci`), exe presente, sem `steam_appid.txt`/DLL
   do SDK, tamanho e conteúdo conferidos.
3. [ ] **[DONO+EQUIPE] GATE** Upload SteamPipe p/ a branch `beta`;
   registrar Build ID/manifesto. Upload exige credencial do dono —
   CI não sobe sozinho sem essa decisão e segredo configurado.
4. [ ] **[EQUIPE] GATE** Teste lançado **pela Steam** (não pelo
   exe solto): instalação limpa sem Node/repo, boot, loop jogável,
   overlay, conquista de teste desbloqueando, Auto-Cloud ida e
   volta em 2 PCs (incl. conflito), Deck via Proton em 1280×800,
   gamepad/Steam Input, fechar e reabrir com save intacto.
5. [ ] **[VALVE] GATE** Build enviada p/ revisão com a página já
   aprovada e build quase final no `default` (pode continuar
   atualizando durante/depois da revisão, mas o que a página
   promete precisa estar nela).

### Fase 5 — Demo (produto separado)

1. [ ] **[DONO]** App da demo criado e associado ao jogo base,
   ligado à página principal.
2. [ ] **[EQUIPE] GATE** Corte da demo jogável na build desktop
   respeitando `DEMO_LIMITS` (exterior/porta/pavimento inferior e
   primeira etapa; sem dilúvio, sem conquistas/cloud, 1 slot).
   Demo não é Acesso Antecipado disfarçado.
3. [ ] **[EQUIPE]** Screenshots/trailer próprios do conteúdo da
   demo; cápsulas indicando claramente que é demo.
4. [ ] **[DONO+EQUIPE]** Revisão e publicação da demo com CTA de
   wishlist p/ o jogo base; decidir manter a demo após o lançamento
   (e mantê-la atualizada) ou aposentar com aviso.

### Fase 6 — Steam Next Fest (opcional, uma vez só)

- [ ] **[DONO] GATE** Escolher a edição sabendo: participação é
      **única por jogo**, exige página pública, demo pública jogável
      até o festival começar e lançamento **depois** do fim dele.
      Gastar a edição com demo fraca queima a única chance.
- [ ] **[DONO] GATE** Registro feito pelo app base (não pela demo)
      antes do prazo da edição; categorias/tags conferidas.
- [ ] **[EQUIPE] GATE** Demo submetida p/ revisão nos prazos
      relativos da edição (documentação geral: ~5 semanas antes p/
      press preview, ~3 semanas p/ o festival). Confirmar os prazos
      da edição escolhida no portal.
- [ ] **[DONO+EQUIPE]** Demo no ar antes do início, plantão de
      suporte durante o festival, triagem diária do feedback e
      registro de wishlists/downloads p/ decidir o próximo passo.

### Fase 7 — Beta fechado

1. [ ] **[DONO+EQUIPE] GATE** Steam Playtest como caminho preferido
   (app associado, acesso controlado, sem reviews/wishlist do jogo
   base) ou branch `beta` com senha p/ coorte pequena. Chave de
   beta/playtest **nunca** é vendida.
2. [ ] **[EQUIPE] GATE** Critérios de saída escritos antes de abrir:
   loop completo sem bloqueador, save compatível com a candidata,
   crashes conhecidos zerados ou documentados, feedback triado.
3. [ ] **[DONO+EQUIPE]** Encerrar/desativar o playtest, agradecer a
   coorte e registrar o que muda antes da candidata final. Save de
   beta quebrar só com aviso prévio explícito aos testadores.

### Fase 8 — Dia do lançamento (ordem de execução)

Pré-requisitos já cumpridos: "Em breve" no ar pelo mínimo exigido,
página e build aprovadas, preço definido, candidata testada na
beta. O lançamento **não acontece sozinho**: quem aperta é o dono.

1. [ ] **[DONO] GATE** Go/no-go final com a lista de gates na mão.
   Qualquer gate vermelho = adiar; data pública não atropela gate.
2. [ ] **[DONO+EQUIPE] GATE** Build aprovada promovida ao `default`
   (SteamPipe > Builds > Preview Change > set live). Anotar o
   Build ID novo **e** o anterior conhecido-bom p/ rollback.
3. [ ] **[EQUIPE]** Conferência final da página: preço/desconto,
   categorias, idiomas, requisitos, screenshots/trailer da build
   final, link da demo, política de privacidade.
4. [ ] **[DONO] GATE** Apertar o botão de lançamento no Steamworks
   com a conta que tem permissão de publicar e de preço.
5. [ ] **[EQUIPE] GATE** Smoke pós-lançamento em conta limpa:
   página compra/baixa, instalação, boot, novo jogo, save + cloud,
   conquista, demo acessível, hub aberto. Falha P0 aqui = Fase 9.
6. [ ] **[DONO+EQUIPE]** Post de lançamento PT/EN, tópico fixo de
   problemas conhecidos e template de bug; press kit enviado.
7. [ ] **[DONO+EQUIPE]** Plantão nas primeiras 72 h: avaliações,
   discussões e relatos triados por severidade; nenhuma promessa
   de prazo de correção sem build provada na beta.

### Fase 9 — Suporte, hotfix e rollback

**Intake e triagem.** Canal: hub da comunidade + contato da página.
Template em `desktop/support/bug-report-pt-BR.md` (e EN). Pedir
sempre: versão/canal do título da janela, plataforma/Deck,
hardware, controle, passo a passo e frequência. **Log só manual**:
o jogador abre a pasta de logs, lê o `arca.log` mascarado e anexa
se quiser — o jogo não envia diagnóstico sozinho (rodadas 4 e 10).
Nunca pedir senha/código/pagamento; save só com consentimento e
aviso de que o nome do slot vai junto.

Severidade: **P0** não abre, perde save ou impede jogar · **P1**
quebra progresso/recurso anunciado · **P2** contornável · **P3**
visual/texto/sugestão. P0 confirmado: aviso público com o template
de incidente, parar de promover a build e decidir rollback ×
hotfix antes de qualquer correção apressada. Tempos de resposta são
meta interna do dono, não promessa pública sem equipe p/ cumprir.

**Hotfix.** Correção mínima a partir do sha da build no ar →
testes da lane + regressão do relato → upload p/ branch `beta` →
smoke lançado pela Steam (incl. save da versão anterior abrindo) →
promover ao `default` → notas PT/EN pelo template → monitorar
relatos do mesmo sintoma. Versão sobe a cada hotfix; canal segue
`release`. Patch "dia 1" segue o mesmo caminho — sem atalho direto
no default.

**Rollback de depot.** Se a build nova for pior que a anterior:
SteamPipe > Builds, localizar o Build ID conhecido-bom registrado
na promoção, Preview Change e set live no `default`; conferir
download/boot em conta limpa; publicar aviso honesto (template de
incidente) dizendo o que voltou e o estado dos saves. Ressalvas:
rollback não desfaz conquista/estatística já registrada na conta;
save gravado por versão mais nova pode ser recusado pela build
antiga (teto anti-downgrade da rodada 9) — nesse caso, hotfix p/
frente é preferível a rollback, e o backup local fora da nuvem é
a rede de segurança do jogador. Atualização parcial de depot
(merge) é recurso de emergência, não rotina.

**Cadência.** Primeiras 72 h: triagem contínua e hotfix só de
bloqueador. Primeiras 2 semanas: revisão diária de avaliações/
discussões, lista pública de problemas conhecidos atualizada.
Depois: janela regular de update com notas, sem coletar dado novo
do jogador — métricas são as da Steam (vendas, wishlist, reviews)
e relatos voluntários; telemetria continua desligada/inexistente
até decisão do dono com política e consentimento (rodada 10).

Fontes (documentação Steamworks, reconfirmar na época — o portal
vigente manda sobre qualquer número citado aqui):
[processo de lançamento](https://partner.steamgames.com/doc/store/releasing?language=malay&l=arabic),
[Steam Direct](https://partner.steamgames.com/steamdirect) e
[taxa](https://partner.steamgames.com/doc/gettingstarted/appfee),
[Coming Soon](https://partner.steamgames.com/doc/store/coming_soon),
[Next Fest](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest),
[testes/Playtest](https://partner.steamgames.com/doc/store/testing),
[upload/SteamPipe](https://partner.steamgames.com/doc/sdk/uploading),
[branches](https://partner.steamgames.com/doc/store/application/branches),
[atualizações](https://partner.steamgames.com/doc/store/updates) e
[Steam Cloud](https://partner.steamgames.com/doc/features/cloud).


## Estado real atualizado: animais e localização (rodada 38)

Conferência na fonte, sem inventar: `ANIMAL_MODELING_STATUS`
(`src/arca/animal-silhouettes.ts`) registra **96/162 grupos com
modelo procedural próprio e 66 em blocagem** nas dimensões
finais (rodadas 5–17; 0 modelagem definitiva), e `src/ui/i18n.ts`
tem **388 strings** em paridade PT/EN. Press kit, plano de
press/criadores e declaração de localização foram atualizados
para esses números; o resto do estado não muda — press kit ainda
não enviável, página fora do ar, EN parcial sem marcar inglês na
interface e blocagem nunca como modelo final. Resumo espelhado
em `PAGINA-STEAM.md` §20.

## Orçamento de JS e tamanho da build (rodada 40)

Fonte única testável: `desktop/lib/build-budget.cjs`
(`npm --prefix desktop run build:budget`, `--en` p/ inglês; o
script reconfere o `dist` atual, só leitura, contra o snapshot e
avisa se divergir). Medido em 2026-12-15 sobre o `dist` das
05:56 UTC, com as exclusões do `prepare-dist` (laboratório e
kit modular legado fora do pacote) e a definição de JS embarcado
do gate de QA.

**Teto de JS estourado, declarado**: JS embarcado de
**2.113.092 B** contra o teto aprovado de **1.850.000 B** —
estouro de **263.092 B (+14,2%)**. Acompanhamento do enxugamento
(rodada 40): ele ainda não pousou nesta build — desde o snapshot
da rodada 39 (2.104.382 B) o JS cresceu 8.710 B com as frentes
paralelas; quando uma build enxugada pousar, esta seção é
remedida antes de qualquer número ser citado. O teto não foi
subido nesta
lane; enxugar sem cortar conteúdo ou justificar um teto novo pelo
conteúdo é decisão da coordenação/QA. O estouro não nasceu na
integração do ambiente unificado: o baseline anterior já media
1.962.610 B (+112.610 B pelo crescimento das frentes paralelas) e
o chunk `environment-unificado` soma 121.669 B. Na rodada 26 o JS
embarcado era 1.819.933 B, com 30.067 B de folga — a variação
fica registrada, não some.

Tamanho da build que entra no pacote: 31 arquivos,
8.112.065 B (**7,74 MiB**, antes do manifesto que o
`prepare-dist` acrescenta), 890.354 B comprimido em gzip -9
(**0,85 MiB**); GLBs de runtime 5.964.616 B (5,69 MiB, abaixo do
teto de 8 MiB), CSS 30.342 B e o resto 4.015 B. O `dist` inteiro
mede 14.495.199 B; fora do pacote ficam o laboratório
(224.518 B) e o kit modular legado (6.158.616 B). Maior chunk
`three-vendor` com 968.401 B: abaixo do teto dele
(1.050.000 B) e acima da meta Steam de 600.000 B, que segue só
aviso. O `desktop/app-dist` em disco ainda é o snapshot da rodada
26 (7.814.040 B com manifesto) até o `prepare-dist` rodar de
novo.

Nada disto vira número de loja: download segue estimativa de
80–110 MB (quem manda é o runtime Electron, ainda não medido no
`win-unpacked`) e os 500 MB de armazenamento seguem reserva
provisória da rodada 26. Resumo espelhado em `PAGINA-STEAM.md`
§21.

## Estado real e enxugamento acompanhados (rodada 41)

Conferência na fonte, sem inventar: `ANIMAL_MODELING_STATUS`
(`src/arca/animal-silhouettes.ts`) já registra **96/162 grupos com
modelo procedural próprio e 66 em blocagem** nas dimensões finais
(rodadas 5–17; 0 modelagem definitiva) — a rodada 17 dos animais
(marrecos, perdizes e pombos) assentou depois do brief desta rodada,
que pedia 36/126, e o número declarado é o da fonte. Press kit,
fact sheets PT/EN e plano de press/criadores atualizados para
42/120; blocagem nunca como modelo final e press kit segue não
enviável.

Enxugamento do JS acompanhado sem subir o teto: o `dist` em disco é
o mesmo build das 05:56 UTC da rodada 40 e o script
`build:budget` confirma que ele confere com o snapshot declarado —
JS embarcado segue **2.113.092 B** contra o teto aprovado de
**1.850.000 B** (estouro de 263.092 B, +14,2%), variação de 0 B
desde a rodada 40. Nenhuma build enxugada pousou para remediar;
quando pousar, a declaração é remedida antes de qualquer número ser
citado. Resumo espelhado em `PAGINA-STEAM.md` §22.

## Enxugamento acompanhado (rodada 42)

Conferência sem subir o teto: o `dist` em disco segue o mesmo
build das 05:56 UTC da rodada 40 e o script `build:budget`
confirma que ele confere com o snapshot declarado — JS embarcado
segue **2.113.092 B** contra o teto aprovado de **1.850.000 B**
(estouro de 263.092 B, +14,2%), variação de 0 B desde a rodada 40.
Nenhuma build enxugada pousou para remediar; quando uma build nova
pousar em disco, a declaração é remedida antes de qualquer número
ser citado. Resumo espelhado em `PAGINA-STEAM.md` §23.

## Enxugamento acompanhado (rodada 43)

Conferência sem subir o teto: o `dist` em disco segue o mesmo
build das 05:56 UTC da rodada 40 e o script `build:budget`
confirma que ele confere com o snapshot declarado — JS embarcado
segue **2.113.092 B** contra o teto aprovado de **1.850.000 B**
(estouro de 263.092 B, +14,2%), variação de 0 B desde a rodada 40.
Nenhuma build enxugada pousou para remediar; quando uma build nova
pousar em disco, a declaração é remedida antes de qualquer número
ser citado. Resumo espelhado em `PAGINA-STEAM.md` §24.

## Enxugamento acompanhado (rodada 44)

Conferência sem subir o teto: o `dist` em disco segue o mesmo
build das 05:56 UTC da rodada 40 e o script `build:budget`
confirma que ele confere com o snapshot declarado — JS embarcado
segue **2.113.092 B** contra o teto aprovado de **1.850.000 B**
(estouro de 263.092 B, +14,2%), variação de 0 B desde a rodada 40.
Nenhuma build enxugada pousou para remediar; quando uma build nova
pousar em disco, a declaração é remedida antes de qualquer número
ser citado. Resumo espelhado em `PAGINA-STEAM.md` §25.

## Enxugamento acompanhado (rodada 45)

Conferência sem subir o teto: o `dist` em disco segue o mesmo
build das 05:56 UTC da rodada 40 e o script `build:budget`
confirma que ele confere com o snapshot declarado — JS embarcado
segue **2.113.092 B** contra o teto aprovado de **1.850.000 B**
(estouro de 263.092 B, +14,2%), variação de 0 B desde a rodada 40.
Nenhuma build enxugada pousou para remediar; quando uma build nova
pousar em disco, a declaração é remedida antes de qualquer número
ser citado. Resumo espelhado em `PAGINA-STEAM.md` §26.

## Enxugamento acompanhado (rodada 46)

Conferência sem subir o teto: o `dist` em disco segue o mesmo
build das 05:56 UTC da rodada 40 e o script `build:budget`
confirma que ele confere com o snapshot declarado — JS embarcado
segue **2.113.092 B** contra o teto aprovado de **1.850.000 B**
(estouro de 263.092 B, +14,2%), variação de 0 B desde a rodada 40.
Nenhuma build enxugada pousou para remediar; quando uma build nova
pousar em disco, a declaração é remedida antes de qualquer número
ser citado. Resumo espelhado em `PAGINA-STEAM.md` §27.

## Enxugamento acompanhado (rodada 47)

Conferência sem subir o teto: o `dist` em disco segue o mesmo
build das 05:56 UTC da rodada 40 e o script `build:budget`
confirma que ele confere com o snapshot declarado — JS embarcado
segue **2.113.092 B** contra o teto aprovado de **1.850.000 B**
(estouro de 263.092 B, +14,2%), variação de 0 B desde a rodada 40.
Nenhuma build enxugada pousou para remediar; quando uma build nova
pousar em disco, a declaração é remedida antes de qualquer número
ser citado. Resumo espelhado em `PAGINA-STEAM.md` §28.

## Livro de licenças de modelos externos (rodada 48)

Preparado `desktop/lib/external-asset-licenses.cjs`
(`npm --prefix desktop run licenses:external [-- --en]`): **nenhum asset externo adotado** ainda. Só **CC0-1.0** e **CC-BY-3.0/4.0**
entram por padrão; NC, ND, SA, editorial ou "grátis" sem licença
explícita ficam fora. Cada candidato registra fonte e URL, autor,
licença e URL, data de acesso, arquivo original e local, SHA-256,
modificações, texto e local do crédito e origem por IA declarada
pela fonte — desconhecida bloqueia adoção, e "sim" entra no
inventário de IA. Evidência da licença da data do download fica
guardada; CC-BY exige crédito completo e CC0 recebe crédito
voluntário. Nenhum modelo entra na build sem entrada completa e
aprovação registrada. Teto de JS não foi subido. Resumo espelhado
em `PAGINA-STEAM.md` §29.
Uso externo é só teste, referência e comparação; produto final usa animais próprios.

## Modelos externos só em teste e enxugamento acompanhado (rodada 49)

Decisão do dono aplicada ao livro de licenças: uso externo é só
teste, referência e comparação; produto final usa animais próprios.
O livro fica em modo teste/referência, com **0 adotados** e
**0 externos embarcados**; status aprovado/adotado é inválido nesta
política, arquivo externo de teste fica fora do pacote final, da
página, do trailer e do press kit como animal do produto, e qualquer
inspiração registrada não substitui geometria, material e rig
nossos. **Nenhum asset externo adotado** ou embarcado.

Enxugamento do JS acompanhado sem subir o teto: o `dist` em disco
segue o mesmo build das 05:56 UTC da rodada 40 e o script
`build:budget` confirma que ele confere com o snapshot declarado —
JS embarcado segue **2.113.092 B** contra o teto aprovado de
**1.850.000 B** (estouro de 263.092 B, +14,2%), variação de 0 B
desde a rodada 40. Nenhuma build enxugada pousou para remediar;
quando uma build nova pousar em disco, a declaração é remedida
antes de qualquer número ser citado. Resumo espelhado em
`PAGINA-STEAM.md` §30.

## Estado real, externos só em teste e enxugamento (rodada 50)

Press kit, fact sheets PT/EN e plano de press/criadores atualizados
para **96/162 grupos com modelo procedural próprio e 66 em
blocagem** nas dimensões finais (0 modelagem definitiva); blocagem
nunca como modelo final e press kit segue não enviável. Modelos
externos de animais seguem **só teste, referência e comparação**
(decisão do dono): produto final usa animais próprios, com **0
adotados** e **0 externos embarcados**; nenhum asset externo
adotado ou embarcado, e arquivo externo de teste fica fora do
pacote final, da página, do trailer e do press kit como animal do
produto.

Enxugamento do JS acompanhado sem subir o teto: o `dist` em disco
segue o mesmo build das 05:56 UTC da rodada 40 e o script
`build:budget` confirma que ele confere com o snapshot declarado —
JS embarcado segue **2.113.092 B** contra o teto aprovado de
**1.850.000 B** (estouro de 263.092 B, +14,2%), variação de 0 B
desde a rodada 40. Nenhuma build enxugada pousou para remediar;
quando uma build nova pousar em disco, a declaração é remedida
antes de qualquer número ser citado. Resumo espelhado em
`PAGINA-STEAM.md` §31.

## Estado real, externos só em teste e enxugamento (rodada 51)

Press kit, fact sheets PT/EN e plano de press/criadores conferidos
no estado assentado: **96/162 grupos com modelo procedural próprio
e 66 em blocagem** nas dimensões finais (0 modelagem definitiva);
blocagem nunca como modelo final e press kit segue não enviável.
Modelos externos de animais seguem **só teste, referência e
comparação** (decisão do dono): produto final usa animais próprios,
com **0 adotados** e **0 externos embarcados**; nenhum asset externo
adotado ou embarcado, e arquivo externo de teste fica fora do
pacote final, da página, do trailer e do press kit como animal do
produto.

Enxugamento do JS acompanhado sem subir o teto: o `dist` em disco
segue o mesmo build das 05:56 UTC da rodada 40 e o script
`build:budget` confirma que ele confere com o snapshot declarado —
JS embarcado segue **2.113.092 B** contra o teto aprovado de
**1.850.000 B** (estouro de 263.092 B, +14,2%), variação de 0 B
desde a rodada 40. Nenhuma build enxugada pousou para remediar;
quando uma build nova pousar em disco, a declaração é remedida
antes de qualquer número ser citado. Resumo espelhado em
`PAGINA-STEAM.md` §32.

## Estado real, gate fatiado e JS remedido (Agente 4, equipe de 4)

Press kit, fact sheets PT/EN e plano de press/criadores sincronizados
no estado assentado: **96/162 grupos com modelo procedural próprio e
66 em blocagem** nas dimensões finais (0 modelagem definitiva);
blocagem nunca como modelo final e press kit segue não enviável.
Modelos externos de animais seguem **só teste, referência e
comparação** (decisão do dono): produto final usa animais próprios,
com **0 adotados** e **0 externos embarcados**.

Gate de testes fatiado (`scripts/qa-gate.mjs --shards=12`, padrão):
87 arquivos em 12 fatias sequenciais de 1 worker, timeout por fatia e
atribuição por frente em cada fatia — fecha sob carga da onda sem
depender de janela quieta; fatia lenta/hung estoura sozinha.

JS remedido no `dist` em disco (build novo em disco; enxugamento pousou), sem
subir o teto: JS embarcado **1.949.921 B** contra o teto aprovado de
**1.850.000 B** (estouro de 99.921 B, +5,4%). Maior chunk
`three-vendor` 967.144 B, abaixo do teto dele (1.050.000 B). Gate de
orçamento segue vermelho só pelo JS embarcado; enxugamento é das
lanes de código, teto não sobe por conta própria. Resumo espelhado
em `PAGINA-STEAM.md` §33.

## Estado real, gate fatiado fechado e JS remedido (Agente 4, rodada 2)

Press kit, fact sheets PT/EN e plano de press/criadores sincronizados
no estado assentado conferido nesta rodada: **96/162 grupos com modelo
procedural próprio e 66 em blocagem** nas dimensões finais (0 modelagem
definitiva); blocagem nunca como modelo final e press kit segue não
enviável. Modelos externos seguem **só teste, referência e comparação**:
produto final usa animais próprios, com **0 adotados** e **0 externos
embarcados**.

Gate de testes fatiado fechado (`scripts/qa-gate.mjs --only=test
--shards=12`): 88 arquivos em 12 fatias sequenciais de 1 worker —
**10/12 fatias verdes**. Vermelhos atribuídos: fatia 1
(`src/game/scene-contract.test.ts`) caiu por erro de infra do worker
(`ERR_IPC_CHANNEL_CLOSED`, sem falha de asserção) após timeout de 300 s
na primeira corrida; fatia 2 (`src/arca/construction-play.test.ts`,
lane 1 cena) espera 94 malhas instanciadas e a cena já tem 100 com os
modelos próprios novos — atualizar a expectativa é da lane dona.
Relatório JSON das fatias saiu do `/tmp` (tmpfs cheio derrubou fatia
com `ENOSPC`) para `node_modules/.cache/qa-gate`, com limpeza.

JS remedido no `dist` em disco (build das 07:13 UTC), sem subir o
teto: JS embarcado **1.949.921 B** contra o teto aprovado de
**1.850.000 B** (estouro de 99.921 B, +5,4%); snapshot do desktop
(`desktop/lib/build-budget.cjs`) atualizado e `build:budget` confirma
que o dist confere. Maior chunk `three-vendor` 811.692 B, abaixo do
teto dele (1.050.000 B). Orçamento segue vermelho só pelo JS
embarcado; enxugamento é das lanes de código. Resumo espelhado em
`PAGINA-STEAM.md` §34.

## JS dentro do teto e gate remedido (Agente 4)

Build nova do Agente 1 pousou (dist das 07:44 UTC) e foi remedida sem
subir o teto: JS embarcado **1.804.683 B** contra o teto aprovado de
**1.850.000 B** — dentro do teto, folga de 45.317 B (-2,4%);
`node scripts/qa-budget.mjs` fecha **ORÇAMENTO OK** (avisos de meta
Steam seguem: draw calls estimados 634 e maior chunk `three-vendor`
727.235 B acima da meta de 600.000 B, abaixo do teto dele).
Snapshot do desktop (`desktop/lib/build-budget.cjs`) atualizado para
esta build. Press/loja seguem no estado assentado **96/162 grupos com
modelo procedural próprio e 66 em blocagem** (fonte em edição além
disso não vira número de loja antes de assentar com prova); modelos
externos só teste/referência, **0 adotados, 0 embarcados**. Resumo
espelhado em `PAGINA-STEAM.md` §35.

## Press/loja 102/60 e JS remedido (Agente 4)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **102/162 grupos com modelo procedural próprio e 60 em
blocagem** (0 modelagem definitiva). Press kit, plano de
press/criadores e fact sheets PT/EN sincronizados; blocagem nunca
como modelo final e press kit segue não enviável. Modelos externos
seguem **só teste, referência e comparação**: produto final usa
animais próprios, com **0 adotados** e **0 externos embarcados**.

JS remedido no dist das 07:55 UTC, sem subir o teto: JS embarcado
**1.810.882 B** contra o teto aprovado de **1.850.000 B** — dentro
do teto, folga de 39.118 B (-2,1%); `qa-budget` **ORÇAMENTO OK**.
Snapshot do desktop atualizado e conferindo com o dist. Resumo
espelhado em `PAGINA-STEAM.md`.

- Gate fatiado fechado nesta rodada: typecheck verde, build verde,
  budget verde e **11/12 fatias de teste verdes** (89 arquivos).
  Vermelho único do gate atribuído à lane da cena (Agente 1):
  `construction-play` espera 111 malhas instanciadas e a cena tem
  114 com os modelos novos — atualizar a expectativa é da lane dona.

## Press/loja 109/53, JS no teto e gate sem ENOSPC (Agente 4)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **109/162 grupos com modelo procedural próprio e 53 em
blocagem** (0 modelagem definitiva). Press kit, plano de
press/criadores e fact sheets PT/EN sincronizados; blocagem nunca
como modelo final e press kit segue não enviável. Modelos externos
seguem **só teste, referência e comparação**: produto final usa
animais próprios, com **0 adotados** e **0 externos embarcados**.

JS embarcado remedido no dist das 07:55 UTC, sem subir o teto:
**1.810.882 B** contra o teto aprovado de **1.850.000 B** — dentro
do teto, folga de 39.118 B (-2,1%); `qa-budget` **ORÇAMENTO OK**
(avisos de meta Steam: draw calls estimados 634 e maior chunk
`three-vendor` 727.235 B acima da meta de 600.000 B, abaixo do teto
dele de 1.050.000 B).

Gate: o tmpfs `/tmp` da VM estava 100% cheio (builds antigas das
lanes) e o vitest morria com `ENOSPC` sem falha de asserção.
`scripts/qa-gate.mjs` agora aponta `TMPDIR/TMP/TEMP` dos filhos para
`node_modules/.cache/qa-gate/tmp`, com teste de regressão
(`qa-gate.test.mjs` 6/6). Resumo espelhado em `PAGINA-STEAM.md`.

## Gate fatiado fechado e JS remedido (Agente 4)

Gate de integração em 12 fatias (89 arquivos): typecheck verde,
build verde, budget verde e 11/12 fatias verdes na corrida; a
fatia 9 vermelha foi `workPanel.test.ts` ausente no meio da edição
paralela da UI e, recorrida isolada, fechou verde — gate fatiado
fechado sem falha de asserção assentada. JS embarcado remedido no
dist das 08:05 UTC: **1.816.335 B** contra o teto aprovado de
**1.850.000 B** — dentro do teto, folga de 33.665 B (-1,8%), teto
não subido; snapshot do desktop atualizado e conferindo com o
dist. Press/loja seguem no estado assentado **109/162 grupos com
modelo procedural próprio e 53 em blocagem** (0 definitiva);
fonte de animais em edição além disso não vira número antes de
assentar com prova. Modelos externos só teste/referência, **0
adotados** e **0 externos embarcados**. Resumo espelhado em
`PAGINA-STEAM.md`.

## Press/loja 115/47 e JS remedido (Agente 4)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **115/162 grupos com modelo procedural próprio e 47 em
blocagem** (0 modelagem definitiva). Press kit, plano de
press/criadores e fact sheets PT/EN sincronizados; blocagem nunca
como modelo final e press kit segue não enviável. Modelos externos
seguem **só teste, referência e comparação**: produto final usa
animais próprios, com **0 adotados** e **0 externos embarcados**.

JS embarcado remedido no dist das 08:09 UTC, sem subir o teto:
**1.816.057 B** contra o teto aprovado de **1.850.000 B** — dentro
do teto, folga de 33.943 B (-1,8%); `qa-budget` **ORÇAMENTO OK** e
snapshot do desktop conferindo com o dist. Gate: typecheck, build e
budget verdes nesta corrida. Resumo espelhado em `PAGINA-STEAM.md`.

Gate fatiado (Agente 4): 90 arquivos em 12 fatias, **10/12 verdes**;
vermelhos atribuídos às lanes donas (`construction-play` 123×124
malhas, Agente 1; pelagem de gorilas em `animal-silhouettes`,
Agente 2). Press/loja permanecem em **115/162 grupos com modelo
procedural próprio e 47 em blocagem** até nova fonte assentada.

## Gate fatiado 11/12 e JS remedido (Agente 4)

Gate de integração nesta corrida: typecheck verde, build verde,
budget verde e **11/12 fatias de teste verdes** (91 arquivos).
Vermelho único atribuído ao Agente 1 (`construction-play`):
expectativas de orçamento da cena 243×244 e 254×253 malhas —
atualizar é da lane dona, não desta. JS embarcado remedido no dist
das 08:22 UTC: **1.822.366 B** contra o teto aprovado de
**1.850.000 B** — dentro do teto, folga de 27.634 B (-1,5%), teto
não subido; snapshot do desktop atualizado e conferindo com o
dist. Press/loja permanecem no estado assentado **115/162 grupos
com modelo procedural próprio e 47 em blocagem** (0 definitiva):
a fonte de animais está em edição além disso (teste focado
11/16 nesta conferência) e não vira número de press antes de
assentar com prova 16/16. Modelos externos só teste/referência,
**0 adotados** e **0 externos embarcados**. Resumo espelhado em
`PAGINA-STEAM.md`.

## Press/loja 130/32, gate 11/12 e JS no teto (Agente 4)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **130/162 grupos com modelo procedural próprio e 32 em
blocagem** (0 definitiva); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist das 08:33
UTC: **1.833.119 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 16.881 B (-0,9%), teto não subido;
`qa-budget` ORÇAMENTO OK e snapshot do desktop conferindo com o dist.
Gate fatiado: typecheck, build e budget verdes, **11/12 fatias de
teste verdes** (91 arquivos); vermelho único atribuído ao Agente 1
(`construction-play` espera 129 malhas instanciadas, cena tem 132
com os modelos novos) — atualizar a expectativa é da lane dona.
Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — orçamento e gate (2026-12-15, dist 08:41 UTC)

JS embarcado **1.836.672 B** contra o teto aprovado de
**1.850.000 B** — dentro do teto, folga de 13.328 B, teto não
subido; snapshot do desktop conferindo com o dist. Press/loja
seguem no estado assentado **130/162 modelo próprio, 32 em
blocagem** (0 definitiva), blocagem nunca como modelo final.
Gate fatiado: build/budget verdes, 11/12 fatias; vermelhos
atribuídos às lanes em edição (UI typecheck, malhas da cena).

### Agente 4 — press/loja 135/27, JS no teto (2026-12-15, dist 08:46 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **135/162 grupos com modelo procedural próprio e 27 em
blocagem** (0 definitiva); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido: **1.784.824 B**
contra o teto aprovado de **1.850.000 B** — dentro do teto, folga
de 65.176 B, teto não subido; typecheck, build e budget verdes e
snapshot do desktop conferindo com o dist. Resumo espelhado em
`PAGINA-STEAM.md`.
Gate fatiado completo nesta corrida: **12/12 fatias verdes**
(91 arquivos), além de typecheck, build e budget verdes.

### Agente 4 — press/loja 138/24, JS no teto (2026-12-15, dist 08:59 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **138/162 grupos com modelo procedural próprio e 24 em
blocagem** (0 definitiva); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido: **1.739.379 B**
contra o teto aprovado de **1.850.000 B** — dentro do teto, folga
de 110.621 B, teto não subido; snapshot do desktop conferindo com o
dist. Resumo espelhado em `PAGINA-STEAM.md`.
Gate fatiado nesta corrida: typecheck, build e budget verdes,
**11/12 fatias de teste verdes** (92 arquivos); vermelho único
atribuído ao Agente 1 (`construction-play` espera 141 malhas
instanciadas, cena tem 144 com os modelos novos em edição do
Agente 2, fonte além dos 138 assentados ainda sem 16/16).

### Agente 4 — press/loja seguem 138/24, JS no teto (2026-12-15, dist 09:04 UTC)

Fonte do Agente 2 além dos 138 assentados em edição nesta
conferência (`animal-silhouettes` 13/16, envelope estourado em
escorpiao/pererecas): não vira número de press antes de assentar
16/16. Press/loja seguem em **138/162 modelo procedural próprio,
24 em blocagem** (0 definitiva), blocagem nunca como modelo
final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist novo do
gate: **1.742.362 B** contra o teto de **1.850.000 B** — folga de
107.638 B, teto não subido; `qa-budget` ORÇAMENTO OK e snapshot
do desktop atualizado e conferindo com o dist. Gate fatiado:
typecheck, build e budget verdes, **11/12 fatias** (92 arquivos);
vermelho único atribuído ao Agente 1 (`construction-play` espera
144 malhas instanciadas, cena tem 147 com os modelos novos em
edição do Agente 2). Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja seguem 138/24, JS no teto (2026-12-15, dist 09:11 UTC)

Fonte do Agente 2 além dos 138 assentados em edição nesta
conferência (`animal-silhouettes` não coleta: `bichoPau` não
definido; typecheck acusa também `musaranho`/`borboleta`): não
vira número de press antes de assentar 16/16. Press/loja seguem
em **138/162 modelo procedural próprio, 24 em blocagem** (0
definitiva), blocagem nunca como modelo final, externos só
teste/referência com **0 adotados** e **0 externos embarcados**.
JS embarcado remedido no dist novo do gate: **1.742.686 B**
contra o teto de **1.850.000 B** — folga de 107.314 B, teto não
subido; `qa-budget` ORÇAMENTO OK e snapshot do desktop
atualizado e conferindo com o dist. Gate fatiado: build e budget
verdes, **11/12 fatias** (93 arquivos); vermelhos atribuídos
fora desta lane — typecheck do Agente 2 (animais em edição) e
`construction-play` do Agente 1 esperando 146 malhas
instanciadas com 148 na cena. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 147/15, JS no teto, gate 12/12 (2026-12-15, dist 09:17 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **147/162 grupos com modelo procedural próprio e 15 em
blocagem** (0 definitiva); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist novo do
gate: **1.746.070 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 103.930 B, teto não subido; `qa-budget`
ORÇAMENTO OK e snapshot do desktop atualizado e conferindo com o
dist. Gate fatiado completo nesta corrida: **12/12 fatias verdes**
(93 arquivos), além de typecheck, build e budget verdes. Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja seguem 147/15, JS no teto (2026-12-15, dist 09:24 UTC)

Fonte do Agente 2 além dos 147 assentados em edição nesta
conferência (154 malhas na cena; typecheck acusa
`gafanhoto`/`centopeia`/`lesma` ainda não definidos): não vira
número de press antes de assentar 16/16. Press/loja seguem em
**147/162 modelo procedural próprio, 15 em blocagem** (0
definitiva), blocagem nunca como modelo final, externos só
teste/referência com **0 adotados** e **0 externos embarcados**.
JS embarcado remedido no dist novo do gate: **1.750.948 B**
contra o teto de **1.850.000 B** — folga de 99.052 B, teto não
subido; `qa-budget` ORÇAMENTO OK e snapshot do desktop
atualizado e conferindo com o dist. Gate fatiado: build e budget
verdes, **11/12 fatias** (93 arquivos); vermelhos atribuídos fora
desta lane — typecheck animais (Agente 2) e UI `sumBy` (Agente 3)
e `construction-play` esperando 151 malhas com 154 na cena
(Agente 1). Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 156/6, JS no teto (2026-12-15, dist 09:36 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **156/162 grupos com modelo procedural próprio e 6 em
blocagem** (0 definitiva); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. Fonte além dos 156 em edição durante o
gate não vira número de press antes de assentar 16/16. JS embarcado
remedido no dist novo do gate: **1.762.305 B** contra o teto aprovado
de **1.850.000 B** — dentro do teto, folga de 87.695 B, teto não
subido; `qa-budget` ORÇAMENTO OK e snapshot do desktop atualizado e
conferindo com o dist. Gate fatiado: typecheck, build e budget
verdes, **10/12 fatias de teste verdes** (93 arquivos); vermelhos
atribuídos fora desta lane — animais em edição (Agente 2, transform)
e `construction-play` esperando 157 malhas instanciadas com 160 na
cena (Agente 1). Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 159/3/0, JS no teto (2026-12-15, dist 09:42 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **159/162 grupos com modelo procedural próprio, 3 com
modelagem definitiva e 0 em blocagem** (definitiva: camelos, girafas
e hipopótamos); press/loja sincronizados, blocagem nunca como modelo
final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist novo do
gate: **1.770.479 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 79.521 B, teto não subido; `qa-budget`
ORÇAMENTO OK e snapshot do desktop atualizado e conferindo com o
dist. Gate fatiado: typecheck, build e budget verdes, **11/12 fatias
de teste verdes** (93 arquivos); vermelho único em animais
(Agente 2) durante a transição p/ modelagem definitiva, assentado
16/16 logo após o gate. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 156/6/0, JS no teto, gate 12/12 (2026-12-15, dist 09:50 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **156/162 grupos com modelo procedural próprio, 6 com
modelagem definitiva e 0 em blocagem** (definitiva: camelos,
hipopótamos, girafas, bisões, búfalos e iaques); press/loja
sincronizados, blocagem nunca como modelo final, externos só
teste/referência com **0 adotados** e **0 externos embarcados**.
JS embarcado remedido no dist novo do gate: **1.774.656 B** contra
o teto aprovado de **1.850.000 B** — dentro do teto, folga de
75.344 B, teto não subido; `qa-budget` ORÇAMENTO OK e snapshot do
desktop atualizado e conferindo com o dist. Gate fatiado completo
nesta corrida: **12/12 fatias verdes** (93 arquivos), além de
typecheck, build e budget verdes; a fonte assentou em 156/6 logo
após o gate e foi conferida 16/16. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 153/9/0, JS no teto, gate 12/12 (2026-12-15, dist 09:58 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **153/162 grupos com modelo procedural próprio, 9 com
modelagem definitiva e 0 em blocagem** (definitiva: alces, bisões,
bovinos, búfalos, camelos, girafas, hipopótamos, iaques e tapires);
press/loja sincronizados, blocagem nunca como modelo final, externos
só teste/referência com **0 adotados** e **0 externos embarcados**.
JS embarcado remedido no dist novo do gate: **1.780.341 B** contra o
teto aprovado de **1.850.000 B** — dentro do teto, folga de 69.659 B,
teto não subido; `qa-budget` ORÇAMENTO OK e snapshot do desktop
atualizado e conferindo com o dist. Gate fatiado completo nesta
corrida: **12/12 fatias verdes** (93 arquivos), além de typecheck,
build e budget verdes. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 150/12/0, JS no teto, gate 12/12 (2026-12-15, dist 10:04 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **150/162 grupos com modelo procedural próprio, 12 com
modelagem definitiva e 0 em blocagem** (definitiva: alces, bisões,
bovinos, búfalos, camelos, cervos, girafas, hipopótamos, iaques,
pavões, renas e tapires); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist novo do
gate: **1.781.749 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 68.251 B, teto não subido; `qa-budget`
ORÇAMENTO OK e snapshot do desktop atualizado e conferindo com o
dist. Gate fatiado completo nesta corrida: **12/12 fatias verdes**
(93 arquivos), além de typecheck, build e budget verdes. Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 147/15/0, JS no teto, gate 12/12 (2026-12-15, dist 10:11 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16, dentro do gate): **147/162 grupos com modelo procedural
próprio, 15 com modelagem definitiva e 0 em blocagem** (definitiva:
alces, bisões, bovinos, búfalos, camelos, cavalos, cervos,
elefantes, girafas, hipopótamos, iaques, pavões, renas,
rinocerontes e tapires); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist novo do
gate: **1.783.618 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 66.382 B, teto não subido; `qa-budget`
ORÇAMENTO OK e snapshot do desktop atualizado e conferindo com o
dist. Maior chunk `three-vendor` em 560.056 B, agora abaixo também
da meta Steam de 600.000 B. Gate fatiado completo nesta corrida:
**12/12 fatias verdes** (94 arquivos), além de typecheck, build e
budget verdes. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 144/18/0, JS no teto (2026-12-15, dist 10:19 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **144/162 grupos com modelo procedural próprio, 18 com
modelagem definitiva e 0 em blocagem** (definitiva: abutres, alces,
bisões, bovinos, búfalos, camelos, cavalos, cervos, cisnes,
elefantes, girafas, hipopótamos, iaques, pavões, perus, renas,
rinocerontes e tapires); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist novo do
gate: **1.788.959 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 61.041 B, teto não subido; `qa-budget`
ORÇAMENTO OK e snapshot do desktop atualizado e conferindo com o
dist. Gate fatiado: typecheck, build e budget verdes, **10/12
fatias de teste verdes** (94 arquivos); vermelhos durante a corrida
em lanes em edição — animais (cisne/abutre fora do envelope por
fração de milímetro) e transform da UI —, ambos assentados logo
após o gate em prova focada (animais 16/16, UI 9/9), sem declarar
12/12 nesta corrida. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 138/24/0, JS no teto, gate 12/12 (2026-12-15, dist 10:26 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **138/162 grupos com modelo procedural próprio, 24 com
modelagem definitiva e 0 em blocagem** (definitiva: abutres, águias,
alces, asnos, bisões, bovinos, búfalos, camelos, cavalos, cervos,
cisnes, cormorões, elefantes, gansos, girafas, hipopótamos, iaques,
pavões, perus, pinguins, renas, rinocerontes, tapires e zebras);
press/loja sincronizados, blocagem nunca como modelo final, externos
só teste/referência com **0 adotados** e **0 externos embarcados**.
JS embarcado remedido no dist novo do gate: **1.795.778 B** contra o
teto aprovado de **1.850.000 B** — dentro do teto, folga de
54.222 B, teto não subido; `qa-budget` ORÇAMENTO OK e snapshot do
desktop atualizado e conferindo com o dist. Gate fatiado completo
nesta corrida: **12/12 fatias verdes** (94 arquivos), além de
typecheck, build e budget verdes; a fonte assentou em 138/24 logo
após o gate e foi conferida 16/16. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 135/27/0, JS no teto (2026-12-15, dist 10:35 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **135/162 grupos com modelo procedural próprio, 27 com
modelagem definitiva e 0 em blocagem** (definitiva: abutres, águias,
alces, araras, asnos, bisões, bovinos, búfalos, camelos, cavalos,
cervos, cisnes, cormorões, elefantes, faisões, gansos, girafas,
hipopótamos, iaques, pavões, perus, pinguins, renas, rinocerontes,
tapires, tucanos e zebras); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. JS embarcado remedido no dist novo do
gate: **1.820.173 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 29.827 B, teto não subido; `qa-budget`
ORÇAMENTO OK e snapshot do desktop atualizado e conferindo com o
dist. Gate fatiado: typecheck, build e budget verdes, **11/12
fatias de teste verdes** (94 arquivos); vermelho único em animais
(Agente 2) durante a edição da rodada definitiva (tucano fora do
envelope por fração de milímetro), assentado 16/16 logo após o
gate, sem declarar 12/12 nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 132/30/0, JS no teto, gate 12/12 (2026-12-15, dist 10:44 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **132/162 grupos com modelo procedural próprio, 30 com
modelagem definitiva e 0 em blocagem** (definitiva: abutres, águias,
alces, araras, asnos, bisões, bovinos, búfalos, camelos, cavalos,
cervos, cisnes, cormorões, elefantes, faisões, galinhas, gansos,
girafas, hipopótamos, iaques, kiwis, patos, pavões, perus, pinguins,
renas, rinocerontes, tapires, tucanos e zebras); press/loja
sincronizados, blocagem nunca como modelo final, externos só
teste/referência com **0 adotados** e **0 externos embarcados**.
JS embarcado remedido no dist novo do gate: **1.820.801 B** contra o
teto aprovado de **1.850.000 B** — dentro do teto, folga de
29.199 B, teto não subido; `qa-budget` ORÇAMENTO OK e snapshot do
desktop atualizado e conferindo com o dist. Gate fatiado completo
nesta corrida: **12/12 fatias verdes** (94 arquivos), além de
typecheck, build e budget verdes. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 126/36/0, JS no teto, gate 12/12 (2026-12-15, dist 10:53 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **126/162 grupos com modelo procedural próprio, 36 com
modelagem definitiva e 0 em blocagem** (definitiva: abutres, águias, alces, araras, asnos, bisões, bovinos, búfalos, cacatuas, camelos, cavalos, cervos, cisnes, cormorões, corvos, elefantes, faisões, falcões pequenos, galinhas, gansos, girafas, gralhas, hipopótamos, iaques, kiwis, papagaios, patos, pavões, perus, pinguins, renas, rinocerontes, tapires, tucanos, turacos e zebras);
press/loja sincronizados, blocagem nunca como modelo final, externos
só teste/referência com **0 adotados** e **0 externos embarcados**.
JS embarcado remedido no dist novo do gate: **1.823.847 B** contra o
teto aprovado de **1.850.000 B** — dentro do teto, folga de
26.153 B, teto não subido; `qa-budget` ORÇAMENTO OK (aviso mantido:
draw calls estimados 634 acima da meta Steam de 600) e snapshot do
desktop atualizado e conferindo com o dist. Gate fatiado completo
nesta corrida: **12/12 fatias verdes** (94 arquivos), além de
typecheck, build e budget verdes. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — EN sincronizado, press/loja 126/36/0, JS no teto, gate 11/12 (2026-12-15, dist 11:05 UTC)

Press/loja seguem no último estado assentado do Agente 2
(`animal-silhouettes` 16/16 na conferência inicial): **126/162
grupos com modelo procedural próprio, 36 com modelagem definitiva
e 0 em blocagem**; fonte em edição além disso não vira press/loja.
Localização sincronizada ao estado real: EN em casca/HUD/painéis/
objetivos/códice/diário/nomes dos 162 grupos, tela de erro do shell
ainda PT-BR e QA de localização pendente — inglês ainda não se
marca na interface. JS embarcado remedido no dist do gate:
**1.822.359 B** contra o teto de **1.850.000 B** (folga de
27.641 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso:
draw calls estimados 634 acima da meta Steam de 600) e snapshot
do desktop atualizado e conferindo com o dist. Gate fatiado:
typecheck, build e budget verdes, **11/12 fatias verdes**
(95 arquivos); vermelho único em animais durante edição da lane
do Agente 2, sem declarar 12/12 nesta corrida. Resumo espelhado
em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 120/42/0, JS no teto, gate 12/12 (2026-12-15, dist 11:13 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **120/162 grupos com modelo procedural próprio, 42 com
modelagem definitiva e 0 em blocagem** (novas definitivas desde a
conferência anterior: cucos, corujas pequenas, marrecos, perdizes,
pombos e rolinhas); press/loja sincronizados, blocagem nunca como
modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. Edição posterior da lane do Agente 2 não
vira press/loja antes de assentar. JS embarcado remedido no dist do
gate: **1.824.205 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 25.795 B, teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado e conferindo com o
dist. Gate fatiado completo nesta corrida: **12/12 fatias verdes**
(95 arquivos), além de typecheck, build e budget verdes. Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 114/48/0, JS no teto, gate 12/12 (2026-12-15, dist 11:24 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **114/162 grupos com modelo procedural próprio, 48 com
modelagem definitiva e 0 em blocagem** (novas definitivas desde a
conferência anterior: andorinhões, codornas, martins-pescadores,
periquitos, pica-paus e poupas); press/loja sincronizados, blocagem
nunca como modelo final, externos só teste/referência com **0
adotados** e **0 externos embarcados**. Edição posterior da lane do
Agente 2 não vira press/loja antes de assentar. JS embarcado
remedido no dist do gate: **1.821.584 B** contra o teto aprovado de
**1.850.000 B** — dentro do teto, folga de 28.416 B, teto não
subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado e conferindo com o dist. Gate fatiado completo nesta
corrida: **12/12 fatias verdes** (95 arquivos), além de typecheck,
build e budget verdes. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 108/54/0, JS no teto, gate 12/12 (2026-12-15, dist 11:31 UTC)

Fonte de animais assentada nesta conferência (`animal-silhouettes`
16/16): **108/162 grupos com modelo procedural próprio, 54 com
modelagem definitiva e 0 em blocagem** (novas definitivas desde a
conferência anterior: andorinhas, canários, cotovias, pardais,
pintassilgos e tentilhões); press/loja sincronizados, blocagem nunca
como modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. Edição posterior da lane do Agente 2 não
vira press/loja antes de assentar. JS embarcado remedido no dist do
gate: **1.822.624 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 27.376 B, teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado e conferindo com o
dist. Gate fatiado completo nesta corrida: **12/12 fatias verdes**
(95 arquivos), além de typecheck, build e budget verdes. Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja segue 108/54/0, JS no teto, gate 11/12 (2026-12-15, dist 11:38 UTC)

Press/loja permanecem no último estado assentado do Agente 2
(`animal-silhouettes` 16/16 na conferência das 11:31 UTC):
**108/162 grupos com modelo procedural próprio, 54 com modelagem
definitiva e 0 em blocagem**; blocagem nunca como modelo final,
externos só teste/referência com **0 adotados** e **0 externos
embarcados**. A fonte de animais seguiu em edição nesta rodada
(contagem em movimento, teste 12/16 na conferência) e não vira
press/loja antes de assentar 16/16. JS embarcado remedido no dist
do gate: **1.829.672 B** contra o teto aprovado de **1.850.000 B**
— dentro do teto, folga de 20.328 B, teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado p/ o dist das 11:38
UTC e conferindo com o dist. Gate fatiado nesta corrida:
**11/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes; vermelho único na fatia 11, em `src/ui/gameplayBridge.test.ts`
(2 asserções de texto EN durante edição da lane do Agente 3),
assentado logo após o gate em prova focada (17/17) — sem declarar
12/12 nesta corrida. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 99/63/0, JS no teto, gate 11/12 (2026-12-15, dist 11:54 UTC)

Fonte de animais assentada após o gate (`animal-silhouettes`
16/16): **99/162 grupos com modelo procedural próprio, 63 com
modelagem definitiva e 0 em blocagem** (novas definitivas desde a
conferência anterior: beija-flores, garças, ursos-negros,
tamanduás, crocodilianos, jaguares, leopardos, pumas e hienas);
press/loja sincronizados, blocagem nunca como modelo final,
externos só teste/referência com **0 adotados** e **0 externos
embarcados**. Edição posterior da lane do Agente 2 não vira
press/loja antes de assentar. JS embarcado remedido no dist do
gate: **1.833.857 B** contra o teto aprovado de **1.850.000 B**
— dentro do teto, folga de 16.143 B, teto não subido;
`qa-budget` ORÇAMENTO OK (aviso mantido: draw calls estimados
634 acima da meta Steam de 600) e snapshot do desktop atualizado
p/ o dist das 11:54 UTC e conferindo com o dist. Gate fatiado
nesta corrida: **11/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes; vermelho único na fatia 11, em
`animal-silhouettes` durante edição da rodada definitiva
(leopardo acima do teto de vértices do v1 antes de assentar
definitivo), assentado logo após o gate em prova focada (16/16)
— sem declarar 12/12 nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 96/66/0, JS no teto, gate 11/12 (2026-12-15, dist 12:03 UTC)

Fonte de animais assentada após o gate (`animal-silhouettes`
16/16): **96/162 grupos com modelo procedural próprio, 66 com
modelagem definitiva e 0 em blocagem**; press/loja sincronizados,
blocagem nunca como modelo final, externos só teste/referência com
**0 adotados** e **0 externos embarcados**. Edição posterior da lane
do Agente 2 não vira press/loja antes de assentar. JS embarcado
remedido no dist do gate: **1.829.995 B** contra o teto aprovado de
**1.850.000 B** — dentro do teto, folga de 20.005 B, teto não
subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado p/ o dist das 12:03 UTC e conferindo com o dist. Gate
fatiado nesta corrida: **11/12 fatias verdes** (95 arquivos),
build/budget verdes; vermelhos durante edição paralela das lanes 1
e 6 (`scene-canvas` e typecheck de `WorkPanel.tsx`), assentados logo
após o gate em prova focada (typecheck limpo, `scene-canvas` +
`animal-silhouettes` 22/22) — sem declarar 12/12 nesta corrida.
Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 93/69/0, JS no teto, gate 12/12 (2026-12-15, dist 12:15 UTC)

Fonte de animais assentada na conferência (`animal-silhouettes`
16/16): **93/162 grupos com modelo procedural próprio, 69 com
modelagem definitiva e 0 em blocagem**; press kit PT/EN, plano de
press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência com **0 adotados** e
**0 externos embarcados**. Edição posterior da lane do Agente 2
(fonte já além de 69 durante o gate) não vira press/loja antes de
assentar 16/16. JS embarcado remedido no dist do gate:
**1.822.952 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 27.048 B, teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da
meta Steam de 600) e snapshot do desktop atualizado p/ o dist das
12:15 UTC e conferindo com o dist. Gate fatiado fechado:
**12/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes — "GATE DE INTEGRAÇÃO OK". Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 87/75/0, JS no teto, gate 11/12 (2026-12-15, dist 12:22 UTC)

Fonte de animais assentada na conferência (`animal-silhouettes`
16/16): **87/162 grupos com modelo procedural próprio, 75 com
modelagem definitiva e 0 em blocagem** (novas definitivas desde a
sincronização anterior: capivaras, iguanas, varanos, teiús,
vombates e pangolins); press kit PT/EN, plano de press/criadores
e fact sheets sincronizados, blocagem nunca como modelo final,
externos só teste/referência com **0 adotados** e **0 externos
embarcados**. Edição posterior da lane do Agente 2 não vira
press/loja antes de assentar 16/16. JS embarcado remedido no
dist do gate: **1.816.191 B** contra o teto aprovado de
**1.850.000 B** — dentro do teto, folga de 33.809 B, teto não
subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado p/ o dist das 12:22 UTC e conferindo com o dist. Gate
fatiado nesta corrida: **11/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes; vermelho único na fatia 12
(`src/ui/saveChoiceAchievements.test.ts`, fallback de conquistas
sem os 3 IDs do códice do núcleo) — lane UI, ainda vermelho na
prova focada logo após o gate, sem declarar 12/12 nesta corrida.
Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — códice ligado no wiring, press/loja 84/78/0, gate 12/12 fatias (2026-12-15, dist 12:29 UTC)

Cobrança da coordenação fechada: as 3 conquistas do códice
(`codice_primeiro_verbete`, `codice_todas_as_categorias`,
`codice_completo`) já derivavam do perfil de leitura na UI
(`codexAchievementIds`, Agente 3) e a stat
`verbetes_codice_lidos` agora é alimentada pela `ArcaPage` a
partir de `codexProfile.readIds.length`; o wiring do desktop
(`desktop/steam/achievements.cjs`) declara as 3 + a stat como
`codice` — conquistas **29 `nucleo` + 3 `codice` + 0 `pendente`**,
estatísticas **9 `nucleo` + 1 `codice` + 0 `pendente`**, com teste
travando a sincronia contra a UI. Fonte de animais assentada na
conferência (`animal-silhouettes` 16/16): **84/162 grupos com
modelo procedural próprio, 78 com modelagem definitiva e 0 em
blocagem**; press kit PT/EN, plano de press/criadores e fact
sheets sincronizados, blocagem nunca como modelo final, externos
só teste/referência com **0 adotados** e **0 externos
embarcados**. JS embarcado remedido no dist do gate:
**1.813.715 B** contra o teto aprovado de **1.850.000 B** —
dentro do teto, folga de 36.285 B, teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da
meta Steam de 600) e snapshot do desktop atualizado p/ o dist das
12:29 UTC e conferindo com o dist. Gate fatiado: **12/12 fatias
verdes** (95 arquivos), build e budget verdes; o typecheck caiu
numa edição paralela do gameplay (`audio-events.ts`) durante a
corrida e fechou verde na reconferência logo após — sem declarar
gate inteiro verde nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 84/78/0 mantidos, JS no teto, gate 12/12 fatias (2026-12-15, dist 12:39 UTC)

Fonte assentada (`animal-silhouettes` 16/16): **84/162 grupos com
modelo procedural próprio, 78 com modelagem definitiva e 0 em
blocagem**; press/loja já sincronizados, blocagem nunca como modelo
final, externos só teste/referência, **0 adotados/embarcados**. JS
embarcado **1.801.828 B** contra o teto aprovado de **1.850.000 B**
(folga 48.172 B), teto não subido; snapshot do desktop atualizado
para o dist das 12:39 UTC e conferindo. Gate fatiado **12/12 fatias
verdes** (95 arquivos); build verde na reconferência assentada após
edição paralela da cena durante a corrida.

### Agente 4 — press/loja 78/84/0, JS no teto, gate 12/12 (2026-12-15, dist 12:48 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**78/162 grupos com modelo procedural próprio, 84 com modelagem
definitiva e 0 em blocagem** (novas definitivas desde a
sincronização anterior: preguiças, coalas, castores, texugos,
tatus e porcos-espinhos); press kit PT/EN, plano de
press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência, **0 adotados/embarcados**.
JS embarcado remedido no dist do gate: **1.797.087 B** contra o
teto aprovado de **1.850.000 B** (folga 52.913 B), teto não
subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado para o dist das 12:48 UTC e conferindo com o dist.
Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
(95 arquivos), typecheck/build/budget verdes — "GATE DE
INTEGRAÇÃO OK". Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 75/87/0, JS no teto, gate 10/12 + focada verde (2026-12-15, dist 12:54 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**75/162 grupos com modelo procedural próprio, 87 com modelagem
definitiva e 0 em blocagem** (novas definitivas: lebres, marmotas
e mangustos); press kit PT/EN, plano de press/criadores e fact
sheets sincronizados, blocagem nunca como modelo final, externos
só teste/referência, **0 adotados/embarcados**. JS embarcado
**1.796.416 B** contra o teto aprovado de **1.850.000 B** (folga
53.584 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
mantido: draw calls estimados 634 acima da meta Steam de 600) e
snapshot do desktop atualizado para o dist das 12:54 UTC e
conferindo com o dist. Gate fatiado: **10/12 fatias verdes** (95
arquivos), typecheck/build/budget verdes; vermelhos nas fatias 8
(gameplay, `groups` antes da inicialização) e 11 (animais em
edição, envelope da lebre) assentaram logo após em prova focada
(`animal-silhouettes` + `logistics` + `society` 33/33) — sem
declarar 12/12 nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 69/93/0, JS no teto, gate 11/12 + focada verde (2026-12-15, dist 13:08 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**69/162 grupos com modelo procedural próprio, 93 com modelagem
definitiva e 0 em blocagem** (novas definitivas: coelhos,
hiraxes, furões, suricatos, camaleões e esquilos); press kit
PT/EN, plano de press/criadores e fact sheets sincronizados,
blocagem nunca como modelo final, externos só teste/referência,
**0 adotados/embarcados**. JS embarcado remedido no dist do
gate: **1.795.818 B** contra o teto aprovado de **1.850.000 B**
(folga 54.182 B), teto não subido; `qa-budget` ORÇAMENTO OK
(aviso mantido: draw calls estimados 634 acima da meta Steam de
600) e snapshot do desktop atualizado para o dist das 13:08 UTC
e conferindo com o dist. Gate fatiado: **11/12 fatias verdes**
(95 arquivos), typecheck/build/budget verdes; vermelho único na
fatia 11 (animais em edição durante a corrida, contagem de
definitivas em transição) assentado logo após em prova focada
(`animal-silhouettes` 16/16) — sem declarar 12/12 nesta corrida.
Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 66/96/0, JS no teto, gate 12/12 (2026-12-15, dist 13:15 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**66/162 grupos com modelo procedural próprio, 96 com modelagem
definitiva e 0 em blocagem** (novas definitivas: toupeiras,
escincos e ouriços); press kit PT/EN, plano de press/criadores e
fact sheets sincronizados, blocagem nunca como modelo final,
externos só teste/referência, **0 adotados/embarcados**. JS
embarcado remedido no dist do gate: **1.795.357 B** contra o teto
aprovado de **1.850.000 B** (folga 54.643 B), teto não subido;
`qa-budget` ORÇAMENTO OK (aviso mantido: draw calls estimados 634
acima da meta Steam de 600) e snapshot do desktop atualizado para
o dist das 13:15 UTC e conferindo com o dist. Gate fatiado fechado
numa corrida só: **12/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes — "GATE DE INTEGRAÇÃO OK". Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 63/99/0, JS no teto, gate 10/12 + focada verde (2026-12-15, dist 13:26 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**63/162 grupos com modelo procedural próprio, 99 com modelagem
definitiva e 0 em blocagem** (novas definitivas: gnus,
avestruzes e ovelhas); press kit PT/EN, plano de press/criadores
e fact sheets sincronizados, blocagem nunca como modelo final,
externos só teste/referência, **0 adotados/embarcados**. JS
embarcado remedido em build assentada: **1.795.455 B** contra o
teto aprovado de **1.850.000 B** (folga 54.545 B), teto não
subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado para o dist das 13:26 UTC e conferindo com o dist.
Gate fatiado: **10/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes; vermelhos nas fatias 3 e 7
(gameplay em edição paralela) assentaram logo após em prova
focada (`game` + `logistics` + `animal-silhouettes` 40/40) — sem
declarar 12/12 nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 61/102/0, JS no teto, gate 12/12 fatias + build verde na reconferência (2026-12-15, dist 13:31 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**61/162 grupos com modelo procedural próprio, 102 com modelagem
definitiva e 0 em blocagem** (novas definitivas: kudu, emas e
cabras); press kit PT/EN, plano de press/criadores e fact sheets
sincronizados, blocagem nunca como modelo final, externos só
teste/referência, **0 adotados/embarcados**. JS embarcado remedido
em build assentada: **1.796.209 B** contra o teto aprovado de
**1.850.000 B** (folga 53.791 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da
meta Steam de 600) e snapshot do desktop atualizado para o dist
das 13:31 UTC e conferindo com o dist. Gate fatiado: **12/12
fatias verdes** (95 arquivos) e typecheck/budget verdes; o build
caiu na corrida em edição paralela do gameplay (`save.ts`
TS2367) e fechou verde na reconferência assentada — sem declarar
gate inteiro verde numa corrida só. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 57/105/0, JS no teto, gate 12/12 (2026-12-15, dist 13:39 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**57/162 grupos com modelo procedural próprio, 105 com modelagem
definitiva e 0 em blocagem** (novas definitivas: pelicanos, grous
e casuares); press kit PT/EN, plano de press/criadores e fact
sheets sincronizados, blocagem nunca como modelo final, externos
só teste/referência, **0 adotados/embarcados**. Correção de
contagem: a sincronização anterior declarou 61/102/0, que soma
163 — o assentado correto era 60/102/0; a conta desta rodada
fecha em 162 (57+105). JS embarcado remedido no dist do gate:
**1.796.665 B** contra o teto aprovado de **1.850.000 B** (folga
53.335 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
mantido: draw calls estimados 634 acima da meta Steam de 600) e
snapshot do desktop atualizado para o dist das 13:39 UTC e
conferindo com o dist. Gate fatiado fechado numa corrida só:
**12/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes — "GATE DE INTEGRAÇÃO OK". Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 54/108/0, JS no teto, gate 12/12 (2026-12-15, dist 13:46 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**54/162 grupos com modelo procedural próprio, 108 com modelagem
definitiva e 0 em blocagem** (novas definitivas: leões, tigres e
ursos-pardos); press kit PT/EN, plano de press/criadores e fact
sheets sincronizados, blocagem nunca como modelo final, externos
só teste/referência, **0 adotados/embarcados**. JS embarcado
remedido no dist do gate: **1.794.658 B** contra o teto aprovado
de **1.850.000 B** (folga 55.342 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da
meta Steam de 600) e snapshot do desktop atualizado para o dist
das 13:46 UTC e conferindo com o dist. Gate fatiado fechado numa
corrida só: **12/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes — "GATE DE INTEGRAÇÃO OK". Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 51/111/0, JS no teto, gate 11/12 + focada verde (2026-12-15, dist 13:46 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**51/162 grupos com modelo procedural próprio, 111 com modelagem
definitiva e 0 em blocagem** (novas definitivas: cegonhas,
flamingos e gazelas); press kit PT/EN, plano de press/criadores e
fact sheets sincronizados, blocagem nunca como modelo final,
externos só teste/referência, **0 adotados/embarcados**. JS
embarcado no último dist assentado (13:46 UTC): **1.794.658 B**
contra o teto aprovado de **1.850.000 B** (folga 55.342 B), teto
não subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
conferindo com esse dist. Gate fatiado: **11/12 fatias verdes**
(95 arquivos), typecheck/budget verdes; vermelho na fatia 12
(`player-orbit`, edição paralela da cena) assentado logo após em
prova focada (15/15) e build vermelho em edição paralela do
gameplay/UI (`ArcaPage.tsx`) ainda em curso na reconferência —
sem declarar gate inteiro verde nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 48/114/0, JS no teto, gate 11/12 + focada verde (2026-12-15, dist 14:08 UTC)

Fonte assentada após o gate (`animal-silhouettes` 16/16):
**48/162 grupos com modelo procedural próprio, 114 com modelagem
definitiva e 0 em blocagem** (novas definitivas: orix, ibex e
impala); press kit PT/EN, plano de press/criadores e fact sheets
sincronizados, blocagem nunca como modelo final, externos só
teste/referência, **0 adotados/embarcados**. JS embarcado remedido
no dist do gate (14:08 UTC): **1.791.994 B** contra o teto
aprovado de **1.850.000 B** (folga 58.006 B), teto não subido;
`qa-budget` ORÇAMENTO OK (aviso mantido: draw calls estimados 634
acima da meta Steam de 600) e snapshot do desktop atualizado para
o dist das 14:08 UTC e conferindo com o dist. Gate fatiado:
**11/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes; vermelho na fatia 5 (`year-inside`, edição paralela do
gameplay) assentado logo após em prova focada (`year-inside` +
`animal-silhouettes` 25/25) — sem declarar 12/12 nesta corrida.
Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 45/117/0, JS no teto, gate 11/12 + focada verde (2026-12-15, dist 14:16 UTC)

Último estado assentado do Agente 2 (`animal-silhouettes` 16/16 na
rodada 97): **45/162 grupos com modelo procedural próprio, 117 com
modelagem definitiva e 0 em blocagem** (novas definitivas: ocapis,
cangurus e gorilas); press kit PT/EN, plano de press/criadores e
fact sheets sincronizados, blocagem nunca como modelo final,
externos só teste/referência, **0 adotados/embarcados**. A fonte já
avançou além de 117 em edição não assentada — não virou press/loja.
JS embarcado remedido no dist do gate (14:16 UTC): **1.791.874 B**
contra o teto aprovado de **1.850.000 B** (folga 58.126 B), teto
não subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado para o dist das 14:16 UTC e conferindo com o dist. Gate
fatiado: **11/12 fatias verdes** (95 arquivos), build/budget
verdes; typecheck vermelho em `vite.config.ts` e fatia 10 vermelha
na UI (`split is not a function`, edição paralela) assentaram logo
após em prova focada (typecheck limpo, 3 arquivos da UI verdes) —
sem declarar 12/12 nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 42/120/0, JS no teto, gate 10/12 + focada verde (2026-12-15, dist 14:26 UTC)

Último estado assentado do Agente 2 (rodada 98, 16/16):
**42/162 grupos com modelo procedural próprio, 120 com modelagem
definitiva e 0 em blocagem** (novas definitivas: chimpanzés,
babuínos e pítons); press kit PT/EN, plano de press/criadores e
fact sheets sincronizados, blocagem nunca como modelo final,
externos só teste/referência, **0 adotados/embarcados**. A fonte já
avançou além de 120 em edição posterior — não virou press/loja
antes de assentar e ser entregue. JS embarcado remedido no dist do
gate (14:26 UTC): **1.794.453 B** contra o teto aprovado de
**1.850.000 B** (folga 55.547 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
14:26 UTC e conferindo com o dist. Gate fatiado: **10/12 fatias
verdes** (95 arquivos), typecheck/build/budget verdes; vermelhos
nas fatias 7 (`logistics`, edição paralela do gameplay) e 11
(`animal-silhouettes`, edição paralela dos animais) assentaram logo
após em prova focada (`logistics` + `animal-silhouettes` **24/24**)
— sem declarar 12/12 nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 36/126/0, JS no teto, gate 11/12 + focada verde (2026-12-15, dist 14:33 UTC)

Último estado assentado do Agente 2 (rodadas 99–100, 16/16):
**36/162 grupos com modelo procedural próprio, 126 com modelagem
definitiva e 0 em blocagem** (novas definitivas: macacos, jiboias,
lêmures, víboras, cobras não peçonhentas e najas); press kit PT/EN,
plano de press/criadores e fact sheets sincronizados, blocagem
nunca como modelo final, externos só teste/referência, **0
adotados/embarcados**. Edição posterior do Agente 2 não virou
press/loja antes de assentar e ser entregue. JS embarcado remedido
no dist do gate (14:33 UTC): **1.787.744 B** contra o teto aprovado
de **1.850.000 B** (folga 62.256 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
14:33 UTC e conferindo com o dist. Gate fatiado: **11/12 fatias
verdes** (95 arquivos), build/budget verdes; typecheck e fatia 4
vermelhos em edição paralela do gameplay assentaram logo após em
prova focada (typecheck limpo, `animal-silhouettes` 16/16) — sem
declarar 12/12 nesta corrida. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 33/129/0, JS no teto, gate 12/12 (2026-12-15, dist 14:41 UTC)

Estado assentado do Agente 2 (rodada 101, `animal-silhouettes`
16/16): **33/162 grupos com modelo procedural próprio, 129 com
modelagem definitiva e 0 em blocagem** (novas definitivas: jabutis,
tartarugas-semiaquáticas e cecílias); press kit PT/EN, plano de
press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência, **0
adotados/embarcados**. JS embarcado remedido no dist do gate
(14:41 UTC): **1.789.533 B** contra o teto aprovado de
**1.850.000 B** (folga 60.467 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
14:41 UTC e conferindo com o dist. Gate fatiado fechado numa corrida
só: **12/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes — "GATE DE INTEGRAÇÃO OK". Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 30/132/0, JS no teto, gate 12/12 fatias + typecheck assentado (2026-12-15, dist 14:49 UTC)

Estado assentado do Agente 2 (rodada 102, `animal-silhouettes`
16/16): **30/162 grupos com modelo procedural próprio, 132 com
modelagem definitiva e 0 em blocagem** (novas definitivas:
chinchilas, porquinhos-da-índia e agamas); press kit PT/EN, plano
de press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência, **0
adotados/embarcados**. JS embarcado remedido no dist do gate
(14:49 UTC): **1.791.213 B** contra o teto aprovado de
**1.850.000 B** (folga 58.787 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
14:49 UTC e conferindo com o dist. Gate fatiado: **12/12 fatias
verdes** (95 arquivos), build/budget verdes; typecheck vermelho em
edição paralela do gameplay (`src/game/save.ts`) assentou logo após
em prova focada (typecheck limpo) — sem declarar gate inteiro verde
numa corrida só. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 27/135/0, JS no teto, gate 12/12 (2026-12-15, dist 14:57 UTC)

Estado assentado do Agente 2 (rodada 103, `animal-silhouettes`
16/16): **27/162 grupos com modelo procedural próprio, 135 com
modelagem definitiva e 0 em blocagem** (novas definitivas: ratos,
morcegos e sapos); press kit PT/EN, plano de press/criadores e fact
sheets sincronizados, blocagem nunca como modelo final, externos só
teste/referência, **0 adotados/embarcados**. JS embarcado remedido
no dist do gate (14:57 UTC): **1.792.254 B** contra o teto aprovado
de **1.850.000 B** (folga 57.746 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
14:57 UTC e conferindo com o dist. Gate fatiado fechado numa corrida
só: **12/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes — "GATE DE INTEGRAÇÃO OK". Teste desktop de conquistas
ajustado na lane QA à refatoração da UI (`len(...)` no lugar de
`.length`, mesma semântica); desktop **173/173 verdes**. Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 24/138/0, JS no teto, gate 12/12 (2026-12-15, dist 15:05 UTC)

Estado assentado do Agente 2 (rodada 104, `animal-silhouettes`
16/16): **24/162 grupos com modelo procedural próprio, 138 com
modelagem definitiva e 0 em blocagem** (novas definitivas: hamsters,
lagartixas e rãs); press kit PT/EN, plano de press/criadores e fact
sheets sincronizados, blocagem nunca como modelo final, externos só
teste/referência, **0 adotados/embarcados**. JS embarcado remedido
no dist do gate (15:05 UTC): **1.791.364 B** contra o teto aprovado
de **1.850.000 B** (folga 58.636 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
15:05 UTC e conferindo com o dist. Gate fatiado fechado numa corrida
só: **12/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes — "GATE DE INTEGRAÇÃO OK". Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 21/141/0, JS no teto, gate 11/12 + typecheck assentado (2026-12-15, dist 15:13 UTC)

Estado assentado do Agente 2 (rodada 105, `animal-silhouettes`
16/16): **21/162 grupos com modelo procedural próprio, 141 com
modelagem definitiva e 0 em blocagem** (novas definitivas: gerbos,
salamandras e camundongos); press kit PT/EN, plano de
press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência, **0
adotados/embarcados**. JS embarcado remedido no dist do gate
(15:13 UTC): **1.794.375 B** contra o teto aprovado de
**1.850.000 B** (folga 55.625 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
15:13 UTC e conferindo com o dist. Gate fatiado: **11/12 fatias
verdes** (95 arquivos), build/budget verdes; typecheck e fatia 4
vermelhos em edição paralela do gameplay (`src/game/voyage.ts`) —
typecheck assentou logo após em prova focada (limpo), `voyage.test`
seguia 5/6 em edição da lane dona na reconferência — sem declarar
12/12 nesta corrida. Desktop **173/173 verdes**. Resumo espelhado
em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 18/144/0, JS no teto, gate 12/12 (2026-12-15, dist 15:22 UTC)

Estado assentado do Agente 2 (rodada 106, `animal-silhouettes`
16/16): **18/162 grupos com modelo procedural próprio, 144 com
modelagem definitiva e 0 em blocagem** (novas definitivas:
escorpiões, aranhas e pererecas); press kit PT/EN, plano de
press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência, **0
adotados/embarcados**. JS embarcado remedido no dist do gate
(15:22 UTC): **1.794.582 B** contra o teto aprovado de
**1.850.000 B** (folga 55.418 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da meta
Steam de 600) e snapshot do desktop atualizado para o dist das
15:22 UTC e conferindo com o dist. Gate fatiado fechado numa corrida
só: **12/12 fatias verdes** (95 arquivos), typecheck/build/budget
verdes — "GATE DE INTEGRAÇÃO OK". Desktop **173/173 verdes**. Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — press/loja 15/147/0, JS no teto, gate 12/12 (2026-12-15, dist 15:29 UTC)

Estado assentado do Agente 2 (rodada 107, `animal-silhouettes`
16/16): **15/162 grupos com modelo procedural próprio, 147 com
modelagem definitiva e 0 em blocagem** (novas definitivas:
bichos-pau, musaranhos e borboletas); press kit PT/EN, plano de
press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência, **0
adotados/embarcados**. A fonte já avançou além de 147 em edição
posterior — não virou press/loja antes de assentar e ser entregue.
JS embarcado remedido no dist do gate (15:29 UTC): **1.797.527 B**
contra o teto aprovado de **1.850.000 B** (folga 52.473 B), teto
não subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado para o dist das 15:29 UTC e conferindo com o dist. Gate
fatiado fechado numa corrida só: **12/12 fatias verdes** (95
arquivos), typecheck/build/budget verdes — "GATE DE INTEGRAÇÃO
OK". Desktop **173/173 verdes**. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 12/150/0, JS no teto, gate 11/12 + animal assentado (2026-12-15, dist 15:38 UTC)

Estado assentado do Agente 2 (rodada 108, `animal-silhouettes`
16/16): **12/162 grupos com modelo procedural próprio, 150 com
modelagem definitiva e 0 em blocagem** (novas definitivas:
louva-a-deus, mariposas e caracóis-terrestres); press kit PT/EN,
plano de press/criadores e fact sheets sincronizados, blocagem nunca
como modelo final, externos só teste/referência, **0
adotados/embarcados**. A fonte já avançou além de 150 em edição
posterior — não virou press/loja antes de assentar e ser entregue.
JS embarcado remedido no dist do gate (15:38 UTC): **1.798.547 B**
contra o teto aprovado de **1.850.000 B** (folga 51.453 B), teto
não subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado para o dist das 15:38 UTC e conferindo com o dist. Gate
fatiado: **11/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes; fatia 11 vermelha em edição paralela
dos animais (`animal-silhouettes`, rodada seguinte em curso)
assentou logo após em prova focada (**16/16**) — sem declarar 12/12
nesta corrida. Desktop **173/173 verdes**. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 9/153/0, JS no teto, gate 11/12 + gameplay assentado (2026-12-15, dist 15:45 UTC)

Estado assentado do Agente 2 (rodada 109, `animal-silhouettes`
16/16): **9/162 grupos com modelo procedural próprio, 153 com
modelagem definitiva e 0 em blocagem** (novas definitivas:
gafanhotos, centopeias e lesmas); press kit PT/EN, plano de
press/criadores e fact sheets sincronizados, blocagem nunca como
modelo final, externos só teste/referência, **0
adotados/embarcados**. A fonte já avançou além de 153 em edição
posterior — não virou press/loja antes de assentar e ser entregue.
JS embarcado remedido no dist do gate (15:45 UTC): **1.796.997 B**
contra o teto aprovado de **1.850.000 B** (folga 53.003 B), teto
não subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado para o dist das 15:45 UTC e conferindo com o dist. Gate
fatiado: **11/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes; fatia 7 vermelha em edição paralela
do gameplay (`simulation`, `PRESSAO_PRAZO` em transição) assentou
logo após em prova focada (**3/3**) — sem declarar 12/12 nesta
corrida. Desktop **173/173 verdes**. Resumo espelhado em
`PAGINA-STEAM.md`.

### Agente 4 — press/loja 0/162/0, JS no teto, gate 12/12 (2026-12-15, dist 15:51 UTC)

Estado assentado do Agente 2 (rodadas 110–112, `animal-silhouettes`
16/16): **0/162 grupos com modelo procedural próprio, 162 com
modelagem definitiva e 0 em blocagem** — modelagem definitiva
própria fechada nos 162 grupos (novas definitivas desde a
sincronização anterior: piolhos-de-cobra, besouros, minhocas,
formigas, abelhas, vespas, cupins, grilos e baratas); press kit
PT/EN, plano de press/criadores e fact sheets sincronizados,
blocagem nunca como modelo final, externos só teste/referência,
**0 adotados/embarcados**. JS embarcado remedido no dist do gate
(15:51 UTC): **1.798.639 B** contra o teto aprovado de
**1.850.000 B** (folga 51.361 B), teto não subido; `qa-budget`
ORÇAMENTO OK (aviso mantido: draw calls estimados 634 acima da
meta Steam de 600) e snapshot do desktop atualizado para o dist
das 15:51 UTC e conferindo com o dist. Gate fatiado fechado numa
corrida só: **12/12 fatias verdes** (95 arquivos),
typecheck/build/budget verdes — "GATE DE INTEGRAÇÃO OK". Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — prova de hardware: áudio/adaptativo, JS no teto, gate 9/12 + focado (2026-12-15, dist 16:12 UTC)

Roteiro de prova em hardware (`desktop/lib/hardware-test-plan.cjs`)
ganhou categoria `audio` com passo no PC (essencial/ambiente/lira/
legendas, sliders por bus, pausa/alt-tab/troca de saída sem estalo
nem som preso) e no Deck (alto-falante/fone, suspensão sem estalo
nem loop preso), passo de qualidade adaptativa no PC (desce sob
carga sem cortar conteúdo, recupera sem piscar, pausa não derruba
degrau; se segurar 60 FPS, declarar não exercitado) e cena
condicional de pico (viagem selada, só com slot/modo dev declarado).
Checklist do Deck corrigido: `suspensao-audio` não diz mais "sem
sistema de áudio" — áudio procedural existe; falta prova audível em
hardware. Tudo segue `a-executar`, sem selo, data, preço ou App ID.
JS embarcado remedido no dist do gate (16:12 UTC): **1.793.951 B**
contra o teto aprovado de **1.850.000 B** (folga 56.049 B), teto
não subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
estimados 634 acima da meta Steam de 600) e snapshot do desktop
atualizado para o dist das 16:12 UTC e conferindo com o dist. Gate
fatiado: **9/12 fatias verdes** (95 arquivos), typecheck/build/
budget verdes; vermelhos nas fatias 1, 4 e 11 eram edição paralela
(gameplay/animais) e assentaram logo após em prova focada
(**36/36** nos três arquivos) — sem declarar 12/12 nesta corrida.
Press/loja seguem em **0/162 modelo procedural próprio, 162
modelagem definitiva, 0 blocagem**, externos só teste/referência,
**0 adotados/embarcados**. Resumo espelhado em `PAGINA-STEAM.md`.

### Agente 4 — prova de hardware: sessão longa/visual Deck, JS no teto, gate 9/12 + focado (2026-12-15, dist 16:23 UTC)

Roteiro de prova em hardware (`desktop/lib/hardware-test-plan.cjs`)
ganhou passo de sessão longa no PC (45-60 min: FPS/memória na
mesma cena no início e no fim, salvar/recarregar no meio, processo
encerrando limpo) e revisão visual dos 162 no Deck (legibilidade em
1280x800 na qualidade média e baixa, captura do recinto ilegível).
Tudo segue `a-executar`, sem selo, data, preço ou App ID. JS
embarcado remedido no dist reconstruído assentado (16:23 UTC):
**1.790.959 B** contra o teto aprovado de **1.850.000 B** (folga
59.041 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
mantido: draw calls estimados 634 acima da meta Steam de 600) e
snapshot do desktop atualizado para o dist das 16:23 UTC e
conferindo com o dist. Gate fatiado: **9/12 fatias verdes** (95
arquivos), typecheck/budget verdes; vermelhos nas fatias 1, 3 e 4
e no build eram edição paralela (gameplay/UI, transform) e
assentaram logo após em prova focada (typecheck limpo, **50/50**
nos quatro arquivos, build verde na reconstrução) — sem declarar
12/12 nesta corrida. Press/loja seguem em **0/162 modelo
procedural próprio, 162 modelagem definitiva, 0 blocagem**,
externos só teste/referência, **0 adotados/embarcados**. Resumo
espelhado em `PAGINA-STEAM.md`.

### Agente 4 — coerência áudio/clima, JS no teto, gate 11/12 (2026-12-15, dist 16:33 UTC)

Afirmações vencidas corrigidas na lane: trailer
(`desktop/lib/trailer-plan.cjs`) não diz mais "sem áudio de jogo" —
o áudio procedural existe (essencial, ambiente, lira diegética,
chamadas curtas), sem prova audível em hardware; som do jogo no
trailer só capturado da build real. Volumes por canal
(`desktop/lib/accessibility-store.cjs`) idem: lira/chamadas existem
nos buses, sem trilha de fundo nem dublagem. Capturas
(`desktop/lib/capture-plan.cjs`, manifesto regenerado sem recaptura):
chuva/entardecer já ligados ao estado real; cena 8 segue bloqueada
por captura (partida progredida + GPU real), não por gameplay. JS
embarcado remedido no dist reconstruído pelo gate (16:33 UTC):
**1.789.524 B** contra o teto aprovado de **1.850.000 B** (folga
60.476 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
mantido: draw calls estimados 634 acima da meta Steam de 600) e
snapshot do desktop atualizado para o dist das 16:33 UTC e
conferindo com o dist. Gate fatiado: **11/12 fatias verdes** (95
arquivos), typecheck/build/budget verdes; vermelho na fatia 3
(`src/game/game.test.ts`, régua de carga do save) é edição paralela
da lane gameplay e seguia vermelho na prova focada imediata
(20/21) — cobrado do dono da lane, sem declarar 12/12 nesta
corrida. Testes do desktop **175/175 verdes**. Press/loja seguem em
**0/162 modelo procedural próprio, 162 modelagem definitiva, 0
blocagem**, externos só teste/referência, **0 adotados/embarcados**.
Resumo espelhado em `PAGINA-STEAM.md`.

## QA de localização EN no roteiro de hardware e coerência de áudio/EN (Agente 4, dist 16:44 UTC)

Roteiro de prova em hardware ganhou categoria `localizacao` com passo
no PC e no Deck: EN na casca/HUD/painéis/objetivos/códice/diário/
nomes dos 162 sem vazar PT, recusa/toast em EN, glossário (ark nunca
ship) e legibilidade em 1280x800 com escala 130%; a tela de erro do
shell segue PT-BR e, sozinha, bloqueia listar inglês na interface
mesmo com o resto verde — inglês continua só descrito no texto, sem
data/preço/App ID inventado. Coerência corrigida na lane: press kit
PT/EN, plano de press/criadores, localização, acessibilidade, preço
e inventário de IA não dizem mais "áudio só de eventos essenciais"
nem "códice/diário/objetivos ainda em PT-BR" — áudio procedural é
essencial com legenda, ambiente contínuo, lira diegética rara e
chamadas curtas sem palavras, sem trilha de fundo/dublagem e sem
prova audível em hardware; testes travam as afirmações vencidas. JS
embarcado remedido no dist reconstruído pelo gate (16:44 UTC):
**1.788.207 B** contra o teto aprovado de **1.850.000 B** (folga
61.793 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
mantido: draw calls estimados 634 acima da meta Steam de 600) e
snapshot do desktop atualizado para o dist das 16:44 UTC e
conferindo com o dist. Gate fatiado: **11/12 fatias verdes** (95
arquivos), typecheck/build/budget verdes; vermelho na fatia 11
(`animal-silhouettes`, envelope) era edição paralela da revisão de
silhueta do Agente 2 e assentou logo após em prova focada (**16/16**)
— sem declarar 12/12 nesta corrida. Testes do desktop **176/176
verdes**. Press/loja seguem em **0/162 modelo procedural próprio,
162 modelagem definitiva, 0 blocagem**, externos só
teste/referência, **0 adotados/embarcados**. Resumo espelhado em
`PAGINA-STEAM.md`.

## Acessibilidade no roteiro de hardware e gate 12/12 (Agente 4, dist 16:54 UTC)

- Roteiro de hardware com categoria `acessibilidade` (PC e Deck):
  escala de fonte 85–130%, contraste alto e reduzir movimento da
  interface, legendas de som essencial com tamanho/fundo sólido —
  só o que a build declara, com limites ditos na folha (interface,
  não cena 3D; sem modo daltonismo, sem leitor de tela completo,
  câmera sem redução própria; legenda de som essencial, não de
  diálogo). Tudo `a-executar`, sem selo de acessibilidade inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (95 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído pelo gate (16:54 UTC):
  **1.787.304 B** contra o teto aprovado de **1.850.000 B** (folga
  62.696 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 16:54 UTC e
  conferindo com o dist. Press/loja seguem **162 definitiva / 0 v1 /
  0 blocagem**, externos só teste/referência, 0 adotados/embarcados.

## Save local no roteiro de hardware e gate 12/12 (Agente 4, dist 17:02 UTC)

- Roteiro de hardware com passo de save local no PC e no Deck
  (categoria `save` sem Steam): slots nomeados com progresso
  distinto alternando sem misturar, cancelar sobrescrever preserva,
  renomear persiste após reabrir; no Deck, tudo no controle com
  teclado virtual e suspensão entre salvar e continuar. Dono não
  corrompe save na mão — conflito/backup (`.bak`, escolha sem
  perda) só se a tela aparecer sozinha; sem App ID isto prova save
  local, não Auto-Cloud. Tudo `a-executar`, sem data/preço/App ID.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (95 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído pelo gate (17:02 UTC):
  **1.786.809 B** contra o teto aprovado de **1.850.000 B** (folga
  63.191 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 17:02 UTC e
  conferindo com o dist. Testes do desktop **178/178 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Offline no roteiro de hardware e gate 12/12 (Agente 4, dist 17:13 UTC)

- Roteiro de hardware ganhou categoria `offline` com passo no PC e
  no Deck: boot, partida e save locais sem internet (modo avião no
  Deck, com suspensão offline), volta da rede sem conflito
  inventado e qualquer pedido de rede como achado (sem conta
  própria nem telemetria). Sem App ID isto prova só o jogo local
  offline; modo offline da Steam, conquista e Auto-Cloud ao
  reconectar seguem bloqueados até App ID — nada declarado. Tudo
  `a-executar`, sem data/preço/App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (95 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído pelo gate (17:13 UTC):
  **1.785.836 B** contra o teto aprovado de **1.850.000 B** (folga
  64.164 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 17:13 UTC e
  conferindo com o dist. Testes do desktop **179/179 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Atualização de build no roteiro de hardware e gate 11/12 (Agente 4, dist 17:23 UTC)

- Roteiro de hardware ganhou categoria `atualizacao` com passo no PC
  e no Deck: trocar a build por uma mais nova (pasta win-unpacked /
  caminho declarado no Deck) sem perder slot de teste nem ajustes
  fora do padrão, rótulo novo no título da janela e suspensão
  pós-troca no Deck. Dono não testa downgrade sobre o slot — save
  mais novo não atropelado por build antiga é regra da equipe.
  Atualização/branch pela Steam e Auto-Cloud na troca exigem App
  ID; sem ele, isto prova só a troca manual local — nada declarado.
  Tudo `a-executar`, sem data/preço/App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (95 arquivos), build/budget
  verdes. Vermelhos eram edição paralela: typecheck em
  `vite.config.ts` (propriedade duplicada, lane do Agente 1) e
  fatia 6 em `src/game/society.test.ts` (lane do Agente 3) —
  assentaram logo após em prova focada (`tsc -b` limpo,
  `society.test.ts` 10/10), sem declarar 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído pelo gate (17:23 UTC):
  **1.778.863 B** contra o teto aprovado de **1.850.000 B** (folga
  71.137 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 17:23 UTC e
  conferindo com o dist. Testes do desktop **180/180 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Tela/escala no roteiro de hardware e gate 12/12 (Agente 4, dist 17:33 UTC)

- Roteiro de hardware ganhou categoria `tela` com passo no PC e no
  Deck: escala do Windows 100/125/150% e ultrawide/16:10 no PC
  (HUD sem corte, clique acertando onde o cursor está, troca de
  resolução ao vivo) e Deck dockado em TV/monitor externo com
  controle externo, migração de tela ao vivo, suspensão dockado e
  volta ao portátil em 1280x800. Sem monitor ultrawide ou sem
  TV/dock, o item nasce bloqueado — suporte a ultrawide/modo
  dockado não é declarado antes desta prova. Tudo `a-executar`,
  sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (95 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído pelo gate (17:33 UTC):
  **1.777.691 B** contra o teto aprovado de **1.850.000 B** (folga
  72.309 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 17:33 UTC e
  conferindo com o dist. Testes do desktop **181/181 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Instalação no roteiro de hardware e gate 11/12 (Agente 4, dist 17:42 UTC)

- Roteiro de hardware ganhou categoria `instalacao` com passo no PC
  e no Deck: pasta com espaço/acento no caminho, usuário comum sem
  elevação e aviso do SmartScreen/antivírus na 1ª abertura no PC
  (dono não desativa a proteção p/ passar; assinatura de código não
  é declarada antes desta prova) e armazenamento interno × microSD
  no Deck (boot/carga/save na mídia lenta, suspensão no cartão; sem
  cartão o item nasce bloqueado e desempenho em microSD não é
  declarado antes de medir; tamanho de download/instalação pela
  Steam exige App ID/depot medido). Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (95 arquivos),
  typecheck/build/budget verdes. Vermelho na fatia 11
  (`animal-silhouettes`, envelope) era edição paralela da revisão
  de silhueta do Agente 2 e assentou logo após em prova focada
  (**16/16**) — sem declarar 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído pelo gate (17:42 UTC):
  **1.777.954 B** contra o teto aprovado de **1.850.000 B** (folga
  72.046 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 17:42 UTC e
  conferindo com o dist. Testes do desktop **182/182 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Suporte/log no roteiro de hardware e gate 12/12 (Agente 4, dist 17:56 UTC)

- Roteiro de hardware ganhou categoria `suporte` com passo no PC
  e no Deck: localizar o `arca.log` local depois de sessão normal
  (slot de teste), conferir o mascaramento (sem usuário/e-mail/IP/
  SteamID/senha/token) e o rótulo da build, sem forçar crash p/
  ver a tela de erro. Nada é enviado sozinho — sem telemetria nem
  upload de diagnóstico, anexar é decisão manual do dono; save só
  com consentimento explícito e pedido do suporte, que nunca pede
  senha, código Steam Guard ou dado bancário. No Deck, achar o log
  sem terminal ou marcar bloqueado: caminho do prefixo Proton não
  é declarado antes desta prova. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (95 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído pelo gate (17:56 UTC):
  **1.776.735 B** contra o teto aprovado de **1.850.000 B** (folga
  73.265 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 17:56 UTC e
  conferindo com o dist. Testes do desktop **183/183 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Entrada no roteiro de hardware e gate 11/12 (Agente 4, dist 18:03 UTC)

- Roteiro de hardware ganhou categoria `entrada` com passo no PC
  e no Deck: teclado/mouse do boot ao fechamento com
  remapeamento, conflito recusado, sensibilidade/inverter Y
  persistentes e tecla presa ao pausar; no Deck, trackpads como
  mouse reserva e toque só como reserva — nenhuma ação pode
  exigir toque, trackpad ou giroscópio, e layout oficial do
  Steam Input segue exigindo App ID. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (95 arquivos),
  typecheck/build/budget verdes. Vermelho na fatia 6
  (`globalSafe is not defined` em 5 arquivos de cena/jogador/
  ambiente) era edição paralela e assentou logo após em prova
  focada (**43/43** nos cinco arquivos) — sem declarar 12/12
  nesta corrida.
- JS embarcado remedido no dist reconstruído pelo gate (18:03 UTC):
  **1.773.467 B** contra o teto aprovado de **1.850.000 B** (folga
  76.533 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 18:03 UTC e
  conferindo com o dist. Testes do desktop **184/184 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Fechamento no roteiro de hardware e gate 12/12 (Agente 4, dist 18:11 UTC)

- Roteiro de hardware ganhou categoria `fechamento` com passo no
  PC e no Deck: fechar pelo menu do jogo, pela janela (X) e por
  Alt+F4 no PC, com instância única e sem processo órfão; no
  Deck, fechar pelo menu do jogo e pelo menu Steam via Proton,
  sem usar Forçar parada p/ passar. Slot de teste nas duas vias;
  fechamento limpo não é declarado antes desta prova e botão
  Parar/nuvem da Steam seguem exigindo App ID. Tudo `a-executar`,
  sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (95 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído pelo gate (18:11 UTC):
  **1.771.849 B** contra o teto aprovado de **1.850.000 B** (folga
  78.151 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 18:11 UTC e
  conferindo com o dist. Testes do desktop **185/185 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Relógio/fuso no roteiro de hardware e gate 11/12 (Agente 4, dist 18:27 UTC)

- Roteiro de hardware ganhou categoria `relogio` com passo no PC e
  no Deck: trocar só o fuso horário (sem adiantar/atrasar a data na
  mão) e conferir que posição/objetivo/provisão não saltam, com
  suspensão no fuso novo no Deck e restauração do fuso original.
  Slot de teste nas duas vias; resistência a relógio/fuso não é
  declarada antes desta prova e conflito de nuvem/Auto-Cloud por
  relógio exige App ID. Tudo `a-executar`, sem selo, data, preço ou
  App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (95 arquivos),
  typecheck/build/budget verdes. Vermelho na fatia 11
  (`animal-silhouettes`, envelope do jabuti/porquinhos-da-índia)
  era edição paralela da revisão de silhueta do Agente 2 e seguia
  vermelho na prova focada imediata (14/16, já em outros grupos) —
  cobrado do dono da lane, sem declarar 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído pelo gate (18:27 UTC):
  **1.769.110 B** contra o teto aprovado de **1.850.000 B** (folga
  80.890 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 18:27 UTC e
  conferindo com o dist. Testes do desktop **186/186 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Energia no roteiro de hardware e gate 11/12 (Agente 4, dist 18:42 UTC)

- Roteiro de hardware ganhou categoria `energia` com passo no PC e
  no Deck: notebook na bateria × na tomada e GPU integrada ×
  dedicada no PC (sem mexer em plano de energia p/ passar); no
  Deck, 15 min fora da tomada, carregamento jogando e aviso de
  bateria fraca sem descarregar de propósito até desligar.
  Desempenho na bateria, GPU dedicada e autonomia não são
  declarados antes desta prova; Verified segue decisão da Valve.
  Tudo `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (95 arquivos),
  typecheck/build/budget verdes. Vermelho na fatia 2 era da
  própria lane QA: o teste de timeout do `qa-gate` dava 1,5 s p/
  o filho imprimir o pid do neto e, com a VM saturada pelas lanes
  paralelas, caía em NaN sem provar nada; prova focada assentou
  6/6 e a margem do teste subiu p/ 6 s (asserção intacta) —
  sem declarar 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído pelo gate (18:42 UTC):
  **1.768.144 B** contra o teto aprovado de **1.850.000 B** (folga
  81.856 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 18:42 UTC e
  conferindo com o dist. Testes do desktop **187/187 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Carregamento no roteiro de hardware e gate 12/12 (Agente 4, dist 18:57 UTC)

- Roteiro de hardware ganhou categoria `carregamento` com passo no
  PC e no Deck: frio (recém-reiniciado) × quente (logo em seguida)
  cronometrando título, Continuar jogável e primeira entrada no
  interior, progresso se movendo sem tela travada; no Deck, também
  engasgos de compilação de shader nos primeiros 5 minutos e
  suspensão logo após carregar. Dono não apaga cache/save p/
  forçar o frio nem encerrar processo/Forçar parada antes de
  registrar. Tempo de carregamento não é declarado antes desta
  prova; Verified segue decisão da Valve. Tudo `a-executar`, sem
  selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (95 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído pelo gate (18:57 UTC):
  **1.764.348 B** contra o teto aprovado de **1.850.000 B** (folga
  85.652 B), teto não subido; `qa-budget` ORÇAMENTO OK (aviso
  mantido: draw calls estimados 634 acima da meta Steam de 600);
  snapshot do desktop atualizado para o dist das 18:57 UTC e
  conferindo com o dist. Testes do desktop **188/188 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## HDR/cor no roteiro de hardware e gate 11/12 (Agente 4, dist 18:57 UTC)

- Roteiro de hardware ganhou categoria `hdr` com passo no PC e no
  Deck: HDR do Windows ligado/desligado e luz noturna forte na
  mesma cena (céu/entardecer, interior escuro, HUD), troca com o
  jogo aberto sem piscada/tela preta; no Deck, brilho ~50% ×
  máximo em 1280x800, HDR do OLED via Proton se houver e
  suspensão com ajuste persistindo. Sem monitor HDR / Deck LCD,
  item nasce bloqueado; suporte a HDR não é declarado antes desta
  prova e a página não promete HDR. Dono não recalibra
  monitor/driver p/ passar. Tudo `a-executar`, sem selo, data,
  preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (96 arquivos),
  typecheck/budget verdes. Vermelhos de edição paralela: fatia 11
  (`animal-silhouettes`, envelope; prova focada imediata seguiu
  15/16, arquivo em edição do Agente 2) e build (`vite.config.ts`
  TS2802, lane do Agente 1) — cobrados dos donos, sem declarar
  12/12 nesta corrida.
- JS embarcado remedido no dist em disco (18:57 UTC, build da
  corrida não emitiu por edição paralela): **1.764.348 B** contra
  o teto aprovado de **1.850.000 B** (folga 85.652 B), teto não
  subido; `qa-budget` ORÇAMENTO OK (aviso mantido: draw calls
  estimados 634 acima da meta Steam de 600); snapshot do desktop
  segue o dist das 18:57 UTC e conferindo com o dist. Testes do
  desktop **189/189 verdes**. Press/loja seguem **162 definitiva
  / 0 v1 / 0 blocagem**, externos só teste/referência, 0
  adotados/embarcados.

## Vibração/háptica no roteiro de hardware e gate 9/12 (Agente 4, dist 19:32 UTC)

- Roteiro de hardware ganhou categoria `vibracao` com passo no PC e
  no Deck: hoje o jogo não implementa vibração/háptica, então a
  folha confirma a ausência honesta em porta/corrida/interação/
  recusa, sem motor preso nem vibração fantasma ao pausar,
  reconectar ou suspender; clique háptico do trackpad do Deck é
  do sistema, não conta como vibração do jogo. Vibração de
  verdade não é declarada antes desta prova e a página não a
  promete; layout Steam Input oficial com háptica exige App ID.
  Tudo `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **9/12 fatias verdes** (96 arquivos),
  typecheck/build/budget verdes. Vermelhos de edição
  paralela/carga: fatia 11 (`animal-silhouettes` envelope e
  `glb-loader` ×2), fatia 7 (`merge-geometries`) e fatia 12
  (`i18n`, 25 ids × 24 esperados) — assentaram logo após em
  prova focada (animais 16/16, i18n 24/24, merge+glb 14/14 com
  timeout maior; os de glb/merge eram timeout de 5 s sob carga,
  sem falha de asserção), sem declarar 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído pelo gate (19:32
  UTC): **1.711.665 B** contra o teto aprovado de **1.850.000 B**
  (folga 138.335 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam de
  600); snapshot do desktop atualizado para o dist das 19:32 UTC
  e conferindo com o dist. Testes do desktop **190/190 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — notificações/Game Bar no roteiro de hardware e gate 9/12 (dist 19:51 UTC)

- Roteiro de hardware ganhou categoria `notificacoes` com passo no
  PC e no Deck: toast do Windows/Game Bar e toast da Steam sem
  roubar foco, prender tecla/botão ou cobrir o HUD; hoje o jogo
  não envia notificação própria, então qualquer toast em nome dele
  é achado. Captura/conquista/chat da Steam exigem App ID e ficam
  bloqueados sem ele; comportamento não é declarado antes desta
  prova e a página não o promete. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **9/12 fatias verdes** (96 arquivos), build/budget
  verdes. Vermelhos de edição paralela/carga: typecheck e fatia 4
  (`src/game`, lane do Agente 3), fatia 9 (`merge-geometries`) e
  fatia 12 (infra, sem arquivo atribuído) — assentaram logo após
  em prova focada (tsc limpo; voyage+merge 16/16), sem declarar
  12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído pelo gate (19:51
  UTC): **1.704.597 B** contra o teto aprovado de **1.850.000 B**
  (folga 145.403 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam de
  600); snapshot do desktop atualizado para o dist das 19:51 UTC
  e conferindo com o dist. Testes do desktop **191/191 verdes**.
  Press/loja seguem **162 definitiva / 0 v1 / 0 blocagem**,
  externos só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — periféricos/dois controles no roteiro de hardware e gate 12/12 segmentado (dist 20:06 UTC)

- Roteiro de hardware ganhou categoria `perifericos` com passo no
  PC e no Deck: dois controles/periféricos (volante/manche junto
  de controle standard no PC; controle externo Bluetooth +
  integrado no Deck) com um mandando por vez — jogo de um
  jogador, segundo controle não é coop, desconectar o que manda
  pausa sem analógico preso e suspensão sem fantasma. Suporte
  não é declarado antes desta prova, a página não promete coop
  nem volante/manche, e layout Steam Input oficial por
  periférico exige App ID. Tudo `a-executar`, sem selo, data,
  preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (96 arquivos) em corridas
  segmentadas por fatia, com typecheck, build e budget verdes —
  a corrida única completa foi morta por carga da VM
  (SIGTERM, sem saída) e não é declarada; vermelho transitório
  da fatia 4 (`merge-geometries`, timeout sob carga) assentou
  em prova focada 6/6 e na re-corrida da fatia.
- JS embarcado remedido no dist reconstruído (20:06 UTC):
  **1.696.176 B** contra o teto aprovado de **1.850.000 B**
  (folga 153.824 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  20:06 UTC e conferindo com o dist. Testes do desktop
  **192/192 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — gravação de vídeo/clipe no roteiro de hardware e gate 12/12 segmentado (dist 20:21 UTC)

- Roteiro de hardware ganhou categoria `gravacao` com passo no
  PC e no Deck: gravar vídeo/clipe (Game Bar/OBS já instalado no
  PC; gravação da Steam no Deck, se disponível p/ a build) com
  FPS sem gravar × gravando na mesma cena, áudio essencial/
  ambiente no arquivo, suspensão no Deck e conferência do
  arquivo sem tela preta. Hoje o jogo não tem gravador próprio
  nem envia vídeo sozinho; desempenho gravando não é declarado
  antes desta prova, a página não promete gravação/streaming,
  clipe de modo dev tem de ser declarado e não vira material de
  loja, e gravação/clipe da Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (96 arquivos) na corrida
  única, com typecheck, build e budget verdes; o vermelho da
  fatia 5 (`merge-geometries`, `STACK_TRACE_ERROR` sob carga)
  assentou em prova focada 6/6 e na re-corrida da fatia 5 —
  **12/12 em corridas segmentadas**, sem declarar 12/12 na
  corrida única.
- JS embarcado remedido no dist reconstruído (20:21 UTC):
  **1.693.300 B** contra o teto aprovado de **1.850.000 B**
  (folga 156.700 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  20:21 UTC e conferindo com o dist. Testes do desktop
  **193/193 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — Remote Play no roteiro de hardware e gate 10/12 sob carga (dist 20:52 UTC)

- Roteiro de hardware ganhou categoria `remoto` com passo no PC
  e no Deck: Remote Play com o PC hospedando e o Deck como
  cliente na mesma rede — latência percebida, FPS/HUD no
  cliente, pausa/alt-tab e encerramento de sessão sem tecla
  presa, suspensão e perda de rede no Deck sem fantasma.
  Jogo de um jogador: transmitir é jogar a própria partida em
  outra tela, não é coop e a página não promete Remote Play
  Together; o jogo hoje não tem transmissão própria, a tela do
  hospedeiro é compartilhada (notificação/informação pessoal
  vai junto) e suporte/qualidade não são declarados antes
  desta prova; Remote Play lançado pela Steam exige App ID.
  Tudo `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **10/12 fatias verdes** (96 arquivos) na corrida
  única, com typecheck, build e budget verdes; os vermelhos
  das fatias 10 (`merge-geometries`) e 11
  (`animal-silhouettes`) foram `STACK_TRACE_ERROR` sob carga da
  VM e seguiram vermelhos na re-corrida das fatias (fatia 11
  com `glb-loader` no mesmo erro) — prova focada dos dois
  arquivos assentou **22/22**, sem declarar 12/12 nesta rodada.
- JS embarcado remedido no dist reconstruído (20:52 UTC):
  **1.662.083 B** contra o teto aprovado de **1.850.000 B**
  (folga 187.917 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  20:52 UTC e conferindo com o dist. Testes do desktop
  **194/194 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — disco no roteiro de hardware e gate 12/12 (dist 21:13 UTC)

- Roteiro de hardware ganhou categoria `disco` com passo no PC
  e no Deck: pouco espaço ao salvar só se já houver pouco
  espaço natural (aviso do sistema), sem encher o disco de
  propósito nem apagar arquivo p/ testar; esperado é aviso
  compreensível com o save anterior intacto e volta a gravar
  após liberar espaço pelo caminho normal; suspensão no Deck
  sem perder o slot. Comportamento sem espaço não é declarado
  antes desta prova, a página não promete recuperação e
  instalação/atualização/Auto-Cloud pela Steam exige App ID.
  Tudo `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes —
  "GATE DE INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (21:13 UTC):
  **1.647.055 B** contra o teto aprovado de **1.850.000 B**
  (folga 202.945 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  21:13 UTC e conferindo com o dist. Testes do desktop
  **195/195 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — bloqueio no roteiro de hardware e gate 12/12 fatias (dist 21:22 UTC)

- Roteiro de hardware ganhou categoria `bloqueio` com passo no PC
  e no Deck: bloquear a tela (Win+L) com o jogo aberto e
  desbloquear conferindo pausa/retomada do mesmo ponto, sem o Noé
  andando sozinho, sem tecla presa e sem som vazando atrás do
  bloqueio; no Deck, bloqueio/PIN ao acordar só se já estiver
  ativado pelo dono — não ativar PIN só p/ a prova e nunca anotar
  senha/PIN na folha. Comportamento com a tela bloqueada não é
  declarado antes desta prova, a página não o promete e troca de
  usuário/conta com Auto-Cloud exige App ID. Tudo `a-executar`,
  sem selo, data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (96 arquivos) e
  build/budget verdes numa corrida só; typecheck vermelho por
  edição paralela fora desta lane (`vite.config.ts` do Agente 1,
  `src/ui`/`src/game` do Agente 3, erros se movendo entre
  passadas) — cobrados dos donos, sem declarar gate fechado
  nesta corrida.
- JS embarcado remedido no dist reconstruído (21:22 UTC):
  **1.623.992 B** contra o teto aprovado de **1.850.000 B**
  (folga 226.008 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  21:22 UTC e conferindo com o dist. Testes do desktop
  **196/196 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — permissões no roteiro de hardware e gate 12/12 (dist 21:32 UTC)

- Roteiro de hardware ganhou categoria `permissoes` com passo no
  PC e no Deck: o jogo não pede microfone, câmera nem
  localização (PC: pedido/indicador de privacidade do Windows e
  lista de apps recentes, sem conceder permissão p/ testar;
  Deck: fone com microfone sem o jogo abrir o microfone, com
  suspensão sem pedido novo). Hoje o jogo não tem chat de voz,
  conta própria nem uso de câmera, então qualquer pedido é
  achado, não recurso; comportamento de permissões não é
  declarado antes desta prova, a página não promete chat de voz
  e voz/overlay da Steam exige App ID. Tudo `a-executar`, sem
  selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes —
  "GATE DE INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (21:32 UTC):
  **1.613.914 B** contra o teto aprovado de **1.850.000 B**
  (folga 236.086 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  21:32 UTC e conferindo com o dist. Testes do desktop
  **197/197 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — firewall no roteiro de hardware e gate 12/12 (dist 21:42 UTC)

- Roteiro de hardware ganhou categoria `firewall` com passo no
  PC e no Deck: jogo sem rede não pede liberação (PC: pedido do
  Firewall do Windows na 1ª abertura e regra de entrada, sem
  liberar p/ testar e sem criar/apagar regra; Deck: modo avião
  no meio da partida e suspensão com Wi-Fi sem pedido novo).
  Hoje o jogo não tem multiplayer, conta própria nem servidor,
  então qualquer pedido é achado, não recurso; comportamento
  de rede/firewall não é declarado antes desta prova, a página
  não promete multiplayer nem recurso online e qualquer recurso
  de rede da Steam exige App ID. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (96 arquivos) numa
  corrida só, build/budget verdes; typecheck vermelho na
  corrida por edição paralela fora desta lane
  (`src/ui/OrdersPanel.tsx`, Agente 3) e limpo na reconferência
  assentada logo após — sem declarar gate fechado na corrida.
- JS embarcado remedido no dist reconstruído (21:42 UTC):
  **1.591.725 B** contra o teto aprovado de **1.850.000 B**
  (folga 258.275 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  21:42 UTC e conferindo com o dist. Testes do desktop
  **198/198 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — atalhos no roteiro de hardware e gate 11/12 (dist 21:51 UTC)

- Roteiro de hardware ganhou categoria `atalhos` com passo no
  PC e no Deck: atalhos/acessibilidade do sistema jogando (PC:
  teclas de aderência ao correr com Shift, lupa do Windows e
  Win+Shift+S sem prender foco/tecla, sem desativar recurso do
  sistema p/ testar; Deck: Steam + R1, brilho e lupa do SteamOS
  se houver, suspensão após atalho sem fantasma). Comportamento
  com atalhos do sistema não é declarado antes desta prova, a
  página não promete compatibilidade com lupa/teclas de
  aderência e atalho/overlay da Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (96 arquivos) numa
  corrida só, typecheck/build/budget verdes. O vermelho da
  fatia 11 (`animal-silhouettes`, envelope de gnu/kudu) era
  edição paralela do Agente 2 e assentou logo após em prova
  focada **16/16** — sem declarar 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (21:51 UTC):
  **1.574.772 B** contra o teto aprovado de **1.850.000 B**
  (folga 275.228 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  21:51 UTC e conferindo com o dist. Testes do desktop
  **199/199 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — saída de áudio no roteiro de hardware e gate 12/12 (dist 21:59 UTC)

- Roteiro de hardware ganhou categoria `saida-audio` com passo no
  PC e no Deck: trocar a saída de áudio jogando (PC: caixa/fone/
  Bluetooth, desconectar no meio e troca na pausa; Deck:
  alto-falante/fone com fio/Bluetooth, desconectar e suspensão
  com fone), sem som duplicado nem volume no máximo.
  Comportamento ao trocar de saída não é declarado antes desta
  prova, a página não promete áudio espacial nem troca sem
  interrupção e áudio/voz da Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (21:59 UTC):
  **1.567.196 B** contra o teto aprovado de **1.850.000 B**
  (folga 282.804 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  21:59 UTC e conferindo com o dist. Testes do desktop
  **200/200 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — atualização do sistema no roteiro de hardware e gate 12/12 (dist 22:09 UTC)

- Roteiro de hardware ganhou categoria `sistema` com passo no
  PC e no Deck: atualização do Windows/driver e do
  SteamOS/Proton só se já pendente pelo caminho normal, com o
  jogo fechado, conferindo Continuar, FPS na mesma cena e
  ajustes depois do reinício/troca de versão; sem atualização
  pendente o item nasce bloqueado — não forçar canal de
  teste/beta nem driver experimental. Compatibilidade com
  versão futura do sistema não é declarada antes desta prova e
  atualização do jogo pela Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (22:09 UTC):
  **1.560.503 B** contra o teto aprovado de **1.850.000 B**
  (folga 289.497 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  22:09 UTC e conferindo com o dist. Testes do desktop
  **201/201 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — troca de usuário/conta no roteiro de hardware e gate 12/12 (dist 22:18 UTC)

- Roteiro de hardware ganhou categoria `usuarios` com passo no
  PC e no Deck: segundo usuário do Windows e segunda conta
  Steam no Deck só se já existirem/logadas, conferindo que
  slot e ajuste de um não vazam p/ o outro e que a volta ao
  principal restaura tudo; sem segundo usuário/conta o item
  nasce bloqueado — não criar conta, não compartilhar senha
  nem copiar save entre usuários p/ testar. Isolamento entre
  usuários/contas não é declarado antes desta prova, a página
  não promete perfis separados e compartilhamento familiar/
  Auto-Cloud por conta exige App ID. Tudo `a-executar`, sem
  selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (22:18 UTC):
  **1.556.213 B** contra o teto aprovado de **1.850.000 B**
  (folga 293.787 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  22:18 UTC e conferindo com o dist. Testes do desktop
  **202/202 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — opções de inicialização no roteiro de hardware e gate 12/12 (dist 22:30 UTC)

- Roteiro de hardware ganhou categoria `argumentos` com passo no
  PC e no Deck: argumento desconhecido inofensivo nas opções de
  inicialização, conferindo abertura no título como sem
  argumento, sem modo dev por acidente e slot/ajuste intactos
  ao voltar a abrir sem argumento (Deck inclui suspensão).
  Nenhuma opção de inicialização é documentada nem prometida na
  página; opções da Steam (%command%) exigem App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (22:30 UTC):
  **1.544.045 B** contra o teto aprovado de **1.850.000 B**
  (folga 305.955 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  22:30 UTC e conferindo com o dist. Testes do desktop
  **203/203 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — teclado virtual no roteiro de hardware e gate 12/12 (dist 22:38 UTC)

- Roteiro de hardware ganhou categoria `teclado-virtual` com
  passo no PC e no Deck: nomear/renomear slot com espaço e
  acento pelo teclado touch/virtual do sistema, cancelar sem
  perder o nome anterior e devolver o foco; no Deck, só com
  controles integrados, sem cobrir campo/botões em 1280x800 e
  com suspensão de campo aberto. Suporte a entrada de texto sem
  teclado físico não é declarado antes desta prova, a página
  não o promete e teclado da Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes — "GATE DE
  INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (22:38 UTC):
  **1.524.520 B** contra o teto aprovado de **1.850.000 B**
  (folga 325.480 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  22:38 UTC e conferindo com o dist. Testes do desktop
  **204/204 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — idioma do sistema no roteiro de hardware e gate 12/12 (dist 22:51 UTC)

- Roteiro de hardware ganhou categoria `idioma-sistema` com
  passo no PC e no Deck: idioma/região do Windows/SteamOS
  diferente do idioma escolhido no jogo, sem troca sozinha,
  sem número/data quebrado pelo formato regional e com
  slot/ajuste intactos; no Deck, só controles integrados e
  suspensão. Detecção automática de idioma não é declarada
  antes desta prova, a página não a promete e idioma pela
  Steam exige App ID. Tudo `a-executar`, sem selo, data,
  preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (96 arquivos),
  build/budget verdes; o typecheck da corrida ficou vermelho
  em `vite.config.ts` por edição paralela do Agente 1 e
  assentou verde na re-corrida logo depois (`tsc -b` exit 0)
  — não é "12/12 numa corrida só" com typecheck.
- JS embarcado remedido no dist reconstruído (22:51 UTC):
  **1.506.464 B** contra o teto aprovado de **1.850.000 B**
  (folga 343.536 B), teto não subido; `qa-budget` ORÇAMENTO OK
  (aviso mantido: draw calls estimados 634 acima da meta Steam
  de 600); snapshot do desktop atualizado para o dist das
  22:51 UTC e conferindo com o dist. Testes do desktop
  **205/205 verdes**. Press/loja seguem **162 definitiva /
  0 v1 / 0 blocagem**, externos só teste/referência,
  0 adotados/embarcados.

## Registro Agente 4 — taxa de atualização no roteiro de hardware e gate 11/12 assentado (dist 23:06 UTC)

- Roteiro de hardware ganhou categoria `taxa-atualizacao` com
  passo no PC e no Deck: monitor 120/144 Hz+ e VRR no PC,
  limite de FPS/taxa da tela no Deck, com trecho e volta de
  câmera cronometrados — velocidade do jogo não pode andar
  com o Hz/limite; no Deck, só controles integrados e
  suspensão com o limite ligado. Taxa alta/VRR não é
  declarada antes desta prova, a página não promete FPS
  acima de 60 nem sincronização adaptativa e medir FPS pelo
  overlay da Steam exige App ID. Tudo `a-executar`, sem
  selo, data, preço ou App ID inventado.
- Gate fatiado numa corrida só: **11/12 fatias verdes**
  (96 arquivos), typecheck/build/budget verdes; o vermelho
  da fatia 12/12 foi edição paralela do Agente 3
  (`gameplayBridge.test.ts` esperando a string antiga da
  porta) e assentou verde na prova focada logo depois
  (29/29) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (23:06 UTC):
  **1.480.740 B** contra o teto aprovado de **1.850.000 B**
  (folga 369.260 B), teto não subido; `qa-budget` ORÇAMENTO
  OK (aviso mantido: draw calls estimados 634 acima da meta
  Steam de 600); snapshot do desktop atualizado para o
  dist das 23:06 UTC e conferindo com o dist. Testes do
  desktop **206/206 verdes**. Press/loja seguem **162
  definitiva / 0 v1 / 0 blocagem**, externos só
  teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — integridade no roteiro de hardware e gate 12/12 (dist 23:16 UTC)

- Roteiro de hardware ganhou categoria `integridade` com
  passo no PC e no Deck: verificar integridade dos
  arquivos pela Steam com slot de teste e ajuste fora do
  padrão anotados, Continuar intacto depois e 5 minutos
  sem erro de asset; no Deck, só controles integrados,
  interno/microSD anotado e suspensão depois. Não apagar
  nem corromper arquivo à mão p/ forçar re-download —
  tudo íntegro é resultado, re-download sem mexida é
  achado de depot/instalação. Comportamento não é
  declarado antes desta prova, a página não promete
  reparo automático de instalação e verificar integridade
  pela Steam exige App ID. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias
  verdes** (96 arquivos), typecheck/build/budget verdes —
  "GATE DE INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (23:16 UTC):
  **1.475.183 B** contra o teto aprovado de **1.850.000 B**
  (folga 374.817 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 23:16 UTC e conferindo com o
  dist. Testes do desktop **207/207 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.
- Roteiro de hardware ganhou categoria `desinstalacao` com
  passo no PC e no Deck: desinstalar e reinstalar a mesma
  build com slot de teste e ajuste fora do padrão anotados,
  Continuar intacto depois e 5 minutos sem erro de asset;
  no Deck, só controles integrados, interno/microSD anotado
  e suspensão depois. Não apagar pasta de dados do
  usuário/compatdata p/ "testar" — save sumir junto é
  achado grave, não comportamento p/ declarar.
  Comportamento não é declarado antes desta prova, a
  página não promete que save sobrevive à desinstalação e
  desinstalar/reinstalar pela Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias
  verdes** (96 arquivos), typecheck/build/budget verdes —
  "GATE DE INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (23:27 UTC):
  **1.460.307 B** contra o teto aprovado de **1.850.000 B**
  (folga 389.693 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 23:27 UTC e conferindo com o
  dist. Testes do desktop **208/208 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — layout-teclado no roteiro de hardware e gate 10/12 assentado (dist 23:43 UTC)

- Roteiro de hardware ganhou categoria `layout-teclado` com
  passo no PC e no Deck: layout ABNT/US com movimento,
  interação e remapeamento pela tecla física no PC (troca de
  layout só se já houver segundo instalado; sem ele, item
  nasce bloqueado nessa parte, sem instalar layout p/
  testar) e, no Deck, teclado virtual com acento/cedilha,
  externo ABNT/US só se já pareado e suspensão com campo
  aberto, só controles integrados. Suporte a layout
  específico não é declarado antes desta prova, a página
  não o promete e layout pela Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **10/12 fatias verdes** (96 arquivos),
  typecheck/build/budget verdes. Ressalva honesta: os
  vermelhos das fatias 6/12 e 11/12 foram
  `STACK_TRACE_ERROR` sob carga da VM
  (`merge-geometries.test.ts` e
  `animal-silhouettes.test.ts`) e assentaram verdes na
  prova focada logo depois (6/6 e 16/16) — não declaro
  12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (23:43 UTC):
  **1.455.298 B** contra o teto aprovado de **1.850.000 B**
  (folga 394.702 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 23:43 UTC e conferindo com o
  dist. Testes do desktop **209/209 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — mover-biblioteca no roteiro de hardware e gate 12/12 assentado (dist 00:04 UTC)

- Roteiro de hardware ganhou categoria `mover-biblioteca` com
  passo no PC e no Deck: mover a instalação p/ outra
  biblioteca/disco da Steam no PC (só biblioteca já existente;
  sem segunda biblioteca, item nasce bloqueado nessa parte,
  sem criar biblioteca nem reparticionar disco p/ testar) e,
  no Deck, mover interno/microSD pelo caminho normal do
  SteamOS, só controles integrados e suspensão depois, sem
  formatar cartão, apagar outro jogo, modo desktop ou
  terminal. Mudança de disco/armazenamento sem perda não é
  declarada antes desta prova, a página não a promete e
  mover pela Steam exige App ID. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (96 arquivos) na
  corrida; typecheck e build ficaram vermelhos nessa corrida
  por edição paralela das lanes de animais/cena e assentaram
  verdes logo depois (`tsc -b` exit 0 e build/budget verdes
  na re-corrida) — sem declarar tudo verde numa corrida só.
- JS embarcado remedido no dist reconstruído (00:04 UTC):
  **1.437.388 B** contra o teto aprovado de **1.850.000 B**
  (folga 412.612 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 00:04 UTC e conferindo com o
  dist. Testes do desktop **210/210 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — download-segundo-plano no roteiro de hardware e gate 12/12 numa corrida só (dist 00:17 UTC)

- Roteiro de hardware ganhou categoria
  `download-segundo-plano` com passo no PC e no Deck:
  download/atualização de outro jogo já pendente baixando
  em segundo plano enquanto joga 10 minutos (canteiro e
  interior, FPS típico/mínimo e engasgos; no Deck também
  bateria/W e suspensão com o download em andamento, só
  controles integrados). Sem download pendente, item nasce
  bloqueado nessa parte, sem baixar jogo grande nem apagar
  nada p/ forçar a prova. Comportamento com download em
  segundo plano não é declarado antes desta prova, a página
  não promete FPS/bateria mantidos durante download e
  download em segundo plano pela Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado fechado numa corrida só: **12/12 fatias
  verdes** (96 arquivos), typecheck/build/budget verdes —
  "GATE DE INTEGRAÇÃO OK".
- JS embarcado remedido no dist reconstruído (00:17 UTC):
  **1.437.154 B** contra o teto aprovado de **1.850.000 B**
  (folga 412.846 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 00:17 UTC e conferindo com o
  dist. Testes do desktop **211/211 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — troca-branch no roteiro de hardware e gate 11/12 assentado (dist 00:31 UTC)

- Roteiro de hardware ganhou categoria `troca-branch` com
  passo no PC e no Deck: trocar branch pública/beta e
  voltar pelo caminho normal da Steam, num slot de teste,
  conferindo rótulo da build, Continuar (ou recusa com
  aviso claro se o save for de versão mais nova, sem apagar
  nem sobrescrever) e slot/ajuste íntegros na volta; no
  Deck também suspensão na branch trocada, só controles
  integrados. Sem segunda branch disponível p/ a conta,
  item nasce bloqueado nessa parte, sem anotar código de
  acesso/senha na folha nem contornar copiando pasta ou
  apagando save/compatdata. Compatibilidade de save entre
  branches não é declarada antes desta prova, a página não
  promete que save de uma branch abre na outra e trocar de
  branch pela Steam exige App ID. Tudo `a-executar`, sem
  selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (97 arquivos),
  typecheck/build/budget verdes. Ressalva honesta: o
  vermelho da fatia 11/12 foi `STACK_TRACE_ERROR` em
  `animal-silhouettes.test.ts` sob carga da VM e assentou
  verde na prova focada logo depois (**16/16**) — não
  declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (00:31 UTC):
  **1.437.070 B** contra o teto aprovado de **1.850.000 B**
  (folga 412.930 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 00:31 UTC e conferindo com o
  dist. Testes do desktop **212/212 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — conquistas-offline no roteiro de hardware e gate 12/12 assentado (dist 00:54 UTC)

- Roteiro de hardware ganhou categoria `conquistas-offline`
  com passo no PC e no Deck: conquista (e estatística
  ligada) ganha em modo offline num slot de teste, aviso
  local e painel conferidos, reabertura/suspensão sem
  repetir o aviso e sincronização ao reconectar uma única
  vez, sem duplicar nem regredir estatística já enviada;
  no Deck, só controles integrados e suspensão pelo power.
  Sem conquista alcançável no slot de teste, item nasce
  bloqueado nessa parte, sem desligar roteador, mexer em
  firewall nem apagar save/compatdata p/ forçar a prova.
  Sincronização de conquista ganha offline não é declarada
  antes desta prova, a página não promete que
  conquista/estatística offline chega ao perfil ao
  reconectar e conquistas pela Steam exigem App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (97 arquivos) e
  typecheck/budget verdes na corrida; o build ficou
  vermelho nessa corrida por edição paralela da lane de
  cena (`lean-primitive-equivalence.test.ts`, TS2578/
  TS2352) e assentou verde na re-corrida build+budget
  logo depois — não declaro tudo verde numa corrida só.
- JS embarcado remedido no dist reconstruído (00:54 UTC):
  **1.436.064 B** contra o teto aprovado de **1.850.000 B**
  (folga 413.936 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 00:54 UTC e conferindo com o
  dist. Testes do desktop **213/213 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — nuvem-conflito no roteiro de hardware e gate assentado (dist 01:13 UTC)

- Roteiro de hardware ganhou categoria `nuvem-conflito`
  com passo no PC e no Deck: slot de teste divergindo
  offline nos dois aparelhos (2 PCs; Deck × PC), tela de
  escolha de versão identificando as duas, cancelar sem
  sobrescrever, versão escolhida abrindo com a outra
  recuperável e convergência ao reabrir; no Deck, só
  controles integrados e suspensão pelo power. Sem
  segundo aparelho da mesma conta, item nasce bloqueado
  nessa parte, sem editar arquivo de save, forçar
  corrupção nem apagar save/compatdata p/ forçar a prova.
  Resolução de conflito de Auto-Cloud sem perda não é
  declarada antes desta prova, a página não promete que
  versões divergentes sempre oferecem escolha recuperável
  e Auto-Cloud pela Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **10/12 fatias verdes** (98 arquivos) e
  typecheck/budget verdes na corrida; vermelhos foram
  `STACK_TRACE_ERROR` sob carga da VM (animais e
  merge-geometries, assentados **22/22** na prova focada)
  e build por edição paralela da lane de animais
  (`Z35` em `animal-silhouettes.ts`), assentado verde na
  re-corrida build+budget — não declaro 12/12 nesta
  corrida.
- JS embarcado remedido no dist reconstruído (01:13 UTC):
  **1.435.812 B** contra o teto aprovado de **1.850.000 B**
  (folga 414.188 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 01:13 UTC e conferindo com o
  dist. Testes do desktop **214/214 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — biblioteca-familiar no roteiro de hardware e gate 12/12 (dist 01:24 UTC)

- Roteiro de hardware ganhou categoria `biblioteca-familiar`
  com passo no PC e no Deck: cópia emprestada (Steam
  Families) num slot de teste, Continuar/ajuste da conta
  dona não vazando p/ a conta que joga, conquista/
  estatística nascendo no perfil de quem joga e volta à
  dona sem mistura nem sobrescrita pela nuvem; no Deck,
  só controles integrados e suspensão pelo power. Sem
  outra conta já na família, item nasce bloqueado nessa
  parte, sem criar conta, convidar ninguém, compartilhar
  senha nem apagar save/compatdata p/ forçar a prova.
  Uso pela biblioteca familiar com save/conquista
  separados por conta não é declarado antes desta prova,
  a página não promete que cópia emprestada guarda
  save/conquista só da conta que joga e biblioteca
  familiar pela Steam exige App ID. Tudo `a-executar`,
  sem selo, data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (99 arquivos),
  typecheck/build/budget verdes na mesma corrida —
  GATE DE INTEGRAÇÃO OK, sem ressalva nesta corrida.
- JS embarcado remedido no dist reconstruído (01:24 UTC):
  **1.429.881 B** contra o teto aprovado de **1.850.000 B**
  (folga 420.119 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 01:24 UTC e conferindo com o
  dist. Testes do desktop **215/215 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — controle-parental no roteiro de hardware e gate 11/12 assentado (dist 01:34 UTC)

- Roteiro de hardware ganhou categoria `controle-parental`
  com passo no PC e no Deck: limite de tempo/PIN/lista
  permitida (Steam Families) num slot de teste, aviso de
  limite pausando/fechando limpo, Continuar intacto ao
  reabrir e bloqueio por lista/horário recusando com aviso
  claro, sem contorno por atalho/.exe ou jogo não-Steam;
  no Deck, só controles integrados e suspensão pelo power.
  Sem conta com controle parental já configurada, item
  nasce bloqueado nessa parte, sem criar conta de criança,
  mudar regra da família, anotar PIN/senha nem apagar
  save/compatdata p/ forçar a prova. Comportamento sob
  controle parental não é declarado antes desta prova, a
  página não promete que limite/PIN sempre preserva o
  save em andamento e controle parental pela Steam exige
  App ID. Tudo `a-executar`, sem selo, data, preço ou
  App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (99 arquivos),
  typecheck/build/budget verdes na corrida. Ressalva
  honesta: o vermelho da fatia 2/12 foi
  `construction-play.test.ts` ("Cannot access 'Z38'
  before initialization") sob edição paralela da lane de
  animais e assentou verde na prova focada logo depois
  (**52/52**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (01:34 UTC):
  **1.429.045 B** contra o teto aprovado de **1.850.000 B**
  (folga 420.955 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 01:34 UTC e conferindo com o
  dist. Testes do desktop **216/216 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — big-picture no roteiro de hardware e gate 12/12 (dist 01:44 UTC)

- Roteiro de hardware ganhou categoria `big-picture`
  com passo no PC e no Deck: lançamento, menus/códice/
  pausa, overlay, teclado virtual e fechamento só no
  controle (PC em Big Picture/modo TV à distância de
  sofá; Deck pela biblioteca no modo jogo, só controles
  integrados, com suspensão pelo power), Continuar
  intacto ao reabrir e qualquer passo exigindo mouse/
  teclado/trackpad anotado como achado de entrada/UI,
  sem contorno por emulação de teclado/mouse no Steam
  Input. Navegação completa só no controle não é
  declarada antes desta prova, a página não promete
  dispensar mouse/teclado/trackpad e Big Picture pela
  Steam exige App ID. Tudo `a-executar`, sem selo, data,
  preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (99 arquivos),
  typecheck/build/budget verdes na mesma corrida —
  GATE DE INTEGRAÇÃO OK, sem ressalva nesta corrida.
- JS embarcado remedido no dist reconstruído (01:44 UTC):
  **1.427.465 B** contra o teto aprovado de **1.850.000 B**
  (folga 422.535 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 01:44 UTC e conferindo com o
  dist. Testes do desktop **217/217 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — steam-input-comunidade no roteiro de hardware e gate 11/12 (dist 01:58 UTC)

- Roteiro de hardware ganhou categoria
  `steam-input-comunidade` com passo no PC e no Deck:
  layout oficial alternativo ou da comunidade já
  publicado aplicado pelo caminho normal, ações/glifos
  conferidos jogando, remapeamento interno do jogo sem
  sobrescrita nem duplicação, suspensão no Deck e volta
  ao layout padrão com Continuar/ajuste intactos; sem
  layout publicado, o item nasce bloqueado nessa parte,
  sem importar arquivo de layout de terceiros, editar
  VDF na mão nem apagar save/compatdata. Compatibilidade
  com layout alternativo/comunidade não é declarada
  antes desta prova, a página não promete layout da
  comunidade nem glifos de todo controle e Steam Input
  pela Steam exige App ID. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (100 arquivos),
  typecheck/build/budget verdes na corrida. Ressalva
  honesta: o vermelho da fatia 12/12 foi
  `gameplayBridge.test.ts` sob edição paralela da lane
  UI e assentou verde na prova focada logo depois
  (**50/50**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (01:58 UTC):
  **1.426.499 B** contra o teto aprovado de **1.850.000 B**
  (folga 423.501 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 01:58 UTC e conferindo com o
  dist. Testes do desktop **218/218 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — voz-overlay no roteiro de hardware e gate 12/12 fatias (dist 02:10 UTC)

- Roteiro de hardware ganhou categoria `voz-overlay`
  com passo no PC e no Deck: chamada de voz do
  overlay/grupo da Steam com alguém já conhecido
  durante a partida (o jogo não tem chat de voz
  próprio), áudio do jogo sem sumir/duplicar/trocar
  de saída, microfone abrindo só pela Steam,
  push-to-talk/mudo sem disparar ação no jogo,
  suspensão no Deck durante a chamada e saída da
  chamada com Continuar/ajuste intactos; sem alguém
  p/ chamar ou sem microfone, o item nasce bloqueado
  nessa parte, sem gravar conversa, criar conta,
  entrar em grupo de estranhos nem conceder permissão
  de microfone ao jogo. Comportamento com voz do
  overlay não é declarado antes desta prova, a página
  não promete chat de voz próprio nem mixagem
  automática e voz do overlay pela Steam exige App ID.
  Tudo `a-executar`, sem selo, data, preço ou App ID
  inventado.
- Gate fatiado: **12/12 fatias verdes** (100 arquivos),
  build/budget verdes na corrida. Ressalva honesta: o
  typecheck ficou vermelho nessa corrida em
  `src/ui/OrdersPanel.tsx` sob edição paralela da lane
  UI e assentou verde na re-corrida logo depois
  (`tsc -b` exit 0) — não declaro tudo verde numa
  corrida só.
- JS embarcado remedido no dist reconstruído (02:10 UTC):
  **1.426.183 B** contra o teto aprovado de **1.850.000 B**
  (folga 423.817 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 02:10 UTC e conferindo com o
  dist. Testes do desktop **219/219 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — transmissao-steam no roteiro de hardware e gate 12/12 fatias (dist 02:21 UTC)

- Roteiro de hardware ganhou categoria `transmissao-steam`
  com passo no PC e no Deck: amigo já conhecido
  assistindo pela transmissão da Steam (o jogo não tem
  transmissão própria), privacidade só p/ amigos/
  convidados e nunca pública p/ testar, imagem/áudio
  sem área de trabalho/notificação vazando, FPS (e
  bateria no Deck) sem queda que inviabilize jogar,
  chat sem prender movimento, suspensão no Deck
  durante a transmissão e encerramento restaurando a
  privacidade anterior com Continuar/ajuste intactos;
  sem alguém p/ assistir, o item nasce bloqueado nessa
  parte, sem criar conta nem transmitir p/ estranhos.
  Comportamento com transmissão Steam não é declarado
  antes desta prova, a página não promete transmissão
  própria nem impacto zero de FPS e transmissão pela
  Steam exige App ID. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (101 arquivos),
  typecheck/build/budget verdes na mesma corrida —
  GATE DE INTEGRAÇÃO OK, sem ressalva nesta corrida.
- JS embarcado remedido no dist reconstruído (02:21 UTC):
  **1.424.702 B** contra o teto aprovado de **1.850.000 B**
  (folga 425.298 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 02:21 UTC e conferindo com o
  dist. Testes do desktop **220/220 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — guias-overlay no roteiro de hardware e gate 12/12 fatias (dist 02:31 UTC)

- Roteiro de hardware ganhou categoria `guias-overlay`
  com passo no PC e no Deck: consultar guia da
  comunidade já publicado ou notas do overlay da Steam
  (o jogo não tem guia nem notas próprias), sem
  publicar guia, leitura sem movimento fantasma atrás
  do overlay, fechar devolvendo foco/controles sem
  botão/tecla preso, suspensão no Deck com o overlay
  aberto e retomada com Continuar/ajuste intactos;
  sem guia publicado ou sem notas, o item nasce
  bloqueado nessa parte, sem criar/publicar guia nem
  contornar com navegador/modo desktop. Comportamento
  com guias/notas do overlay não é declarado antes
  desta prova, a página não promete guia oficial,
  notas próprias nem leitura sem pausar e guias/notas
  pelo overlay da Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID
  inventado.
- Gate fatiado: **12/12 fatias verdes** (101 arquivos)
  e typecheck/budget verdes na corrida; o build ficou
  vermelho nessa corrida por edição paralela da lane
  UI (`ArcaPage.tsx` TS2769) e assentou verde na
  re-corrida build+budget logo depois — não declaro
  tudo verde numa corrida só.
- JS embarcado remedido no dist reconstruído (02:31 UTC):
  **1.423.498 B** contra o teto aprovado de **1.850.000 B**
  (folga 426.502 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 02:31 UTC e conferindo com o
  dist. Testes do desktop **221/221 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — bate-papo-overlay no roteiro de hardware e gate 11/12 fatias (dist 02:42 UTC)

- Roteiro de hardware ganhou categoria `bate-papo-overlay`
  com passo no PC e no Deck — bate-papo de texto da Steam
  com alguém já conhecido durante a partida (o jogo não
  tem bate-papo próprio), digitar sem mover o Noé nem
  disparar ação, aviso de mensagem sem roubar foco,
  teclado virtual e suspensão pelo power no Deck (só
  controles integrados) e fechamento com Continuar/ajuste
  intactos. Sem alguém p/ conversar, o item nasce
  bloqueado nessa parte, sem criar conta, entrar em grupo
  de estranhos nem anotar conteúdo da conversa na folha.
  Comportamento com bate-papo do overlay não é declarado
  antes desta prova, a página não promete bate-papo
  próprio, multiplayer nem leitura sem pausar e bate-papo
  pelo overlay da Steam exige App ID. Tudo `a-executar`,
  sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (101 arquivos),
  typecheck/budget verdes na corrida. Ressalva honesta:
  o vermelho da fatia 11/12 foi `STACK_TRACE_ERROR` em
  `animal-silhouettes.test.ts` sob carga da VM e assentou
  verde na prova focada logo depois (**16/16**); o build
  ficou vermelho nessa corrida por edição paralela da
  lane UI (`ArkPlanPanel.tsx` TS1005) e assentou verde
  na re-corrida build+budget — não declaro 12/12 nesta
  corrida.
- JS embarcado remedido no dist reconstruído (02:42 UTC):
  **1.418.917 B** contra o teto aprovado de **1.850.000 B**
  (folga 431.083 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 02:42 UTC e conferindo com o
  dist. Testes do desktop **222/222 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — navegador-overlay no roteiro de hardware e gate 11/12 fatias (dist 02:52 UTC)

- Roteiro de hardware ganhou categoria `navegador-overlay`
  com passo no PC e no Deck — navegador do overlay da
  Steam numa página pública conhecida durante a partida
  (o jogo não tem navegador próprio nem abre link
  externo), digitar sem mover o Noé, teclado virtual e
  suspensão pelo power no Deck (só controles integrados)
  e fechamento com Continuar/ajuste intactos. Sem
  navegador no overlay ou sem internet, o item nasce
  bloqueado nessa parte, sem fazer login, baixar arquivo
  nem abrir navegador externo como contorno declarado.
  Comportamento com navegador do overlay não é declarado
  antes desta prova, a página não promete navegador
  próprio, link externo dentro do jogo nem leitura sem
  pausar e navegador pelo overlay da Steam exige App ID.
  Tudo `a-executar`, sem selo, data, preço ou App ID
  inventado.
- Gate fatiado: **11/12 fatias verdes** (101 arquivos),
  typecheck/build/budget verdes na corrida. Ressalva
  honesta: o vermelho da fatia 7/12 foi
  `src/ui/gamepad.test.ts` sob edição paralela da lane
  UI e assentou verde na prova focada logo depois
  (**10/10**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (02:52 UTC):
  **1.416.516 B** contra o teto aprovado de **1.850.000 B**
  (folga 433.484 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 02:52 UTC e conferindo com o
  dist. Testes do desktop **223/223 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — musica-overlay no roteiro de hardware e gate 11/12 fatias (dist 03:06 UTC)

- Roteiro de hardware ganhou categoria `musica-overlay`
  com passo no PC e no Deck — faixa da biblioteca já da
  conta no reprodutor do overlay da Steam durante a
  partida (o jogo não tem reprodutor de música próprio
  nem trilha externa), música e áudio do jogo sem sumir,
  duplicar nem trocar de saída, pausar/retomar sem
  disparar ação, suspensão pelo power no Deck com a
  faixa tocando e só controles integrados. Sem música na
  biblioteca ou sem reprodutor no overlay, o item nasce
  bloqueado nessa parte, sem baixar arquivo, sem login
  em streaming nem reprodutor externo como contorno.
  Comportamento com música do overlay não é declarado
  antes desta prova, a página não promete reprodutor
  próprio, trilha externa nem mixagem automática e
  música pelo overlay da Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID
  inventado.
- Gate fatiado: **11/12 fatias verdes** (101 arquivos),
  typecheck/budget verdes na corrida. Ressalva honesta:
  o vermelho da fatia 12/12 foi
  `src/ui/gameplayBridge.test.ts` (1/57) sob edição
  paralela da lane UI e o build ficou vermelho na
  corrida e na primeira re-corrida (`panel-shell`/
  `i18n` da lane UI); build+budget assentaram verdes
  depois — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (03:06 UTC):
  **1.411.728 B** contra o teto aprovado de **1.850.000 B**
  (folga 438.272 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 03:06 UTC e conferindo com o
  dist. Testes do desktop **224/224 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — amigos-overlay no roteiro de hardware e gate 11/12 fatias (dist 03:16 UTC)

- Roteiro de hardware ganhou categoria `amigos-overlay`
  com passo no PC e no Deck — lista de amigos do overlay
  da Steam durante a partida (o jogo é para um jogador,
  sem convite, partida em grupo nem multiplayer próprios),
  status legível, nenhum convite/multiplayer oferecido,
  suspensão pelo power no Deck com o overlay aberto e só
  controles integrados. Sem amigos na lista ou sem lista
  no overlay, o item nasce bloqueado nessa parte, sem
  adicionar estranho nem mandar convite p/ forçar a prova.
  Comportamento com lista de amigos do overlay não é
  declarado antes desta prova, a página não promete
  multiplayer, convite nem jogo em grupo e lista de
  amigos pelo overlay da Steam exige App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (101 arquivos),
  typecheck/build/budget verdes na mesma corrida.
  Ressalva honesta: o vermelho da fatia 11/12 foi
  `STACK_TRACE_ERROR` em `animal-silhouettes.test.ts` sob
  carga da VM e assentou verde na prova focada logo
  depois (**16/16**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (03:16 UTC):
  **1.410.439 B** contra o teto aprovado de **1.850.000 B**
  (folga 439.561 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 03:16 UTC e conferindo com o
  dist. Testes do desktop **225/225 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — notas-overlay no roteiro de hardware e gate 11/12 fatias (dist 03:27 UTC)

- Roteiro de hardware ganhou categoria `notas-overlay`
  com passo no PC e no Deck — notas do overlay da Steam
  durante a partida (o jogo não tem bloco de notas
  próprio; o diário é o relato da família, não anotação
  livre do jogador), digitar sem mover o Noé nem
  disparar ação, fixar/desafixar sem roubar foco,
  teclado virtual e suspensão pelo power no Deck com o
  overlay aberto e só controles integrados, nota de
  teste apagada ao fim. Sem notas no overlay, o item
  nasce bloqueado nessa parte, sem bloco de notas
  externo como contorno. Comportamento com notas do
  overlay não é declarado antes desta prova, a página
  não promete bloco de notas próprio, anotação
  sincronizada nem nota fixada sobre o jogo e notas
  pelo overlay da Steam exigem App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (102 arquivos),
  typecheck/build/budget verdes na mesma corrida.
  Ressalva honesta: o vermelho da fatia 11/12 foi
  `STACK_TRACE_ERROR` em `animal-silhouettes.test.ts` sob
  carga da VM e assentou verde na prova focada logo
  depois (**16/16**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (03:27 UTC):
  **1.406.922 B** contra o teto aprovado de **1.850.000 B**
  (folga 443.078 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 03:27 UTC e conferindo com o
  dist. Testes do desktop **226/226 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — conquistas-overlay no roteiro de hardware e gate 11/12 fatias (dist 03:38 UTC)

- Roteiro de hardware ganhou categoria `conquistas-overlay`
  com passo no PC e no Deck — conquistas do overlay da
  Steam durante a partida, só leitura do perfil, batendo
  com o painel do jogo, ocultas do dilúvio sem spoiler,
  nenhum farm oferecido, teclado/suspensão pelo power no
  Deck com o overlay aberto e só controles integrados.
  Sem conquistas criadas no portal, o item nasce bloqueado
  nessa parte, sem desbloquear por ferramenta externa.
  Comportamento com conquistas do overlay não é declarado
  antes desta prova, a página não promete sincronização
  instantânea, conquista farmável nem spoiler das ocultas
  e conquistas pelo overlay da Steam exigem App ID. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (103 arquivos),
  typecheck/build/budget verdes na mesma corrida.
  Ressalva honesta: o vermelho da fatia 4/12 foi
  `lean-object-kinds.test.ts` (resíduo de tipo morto sob
  edição paralela da lane de cena) e assentou verde na
  prova focada logo depois (**1/1**) — não declaro 12/12
  nesta corrida.
- JS embarcado remedido no dist reconstruído (03:38 UTC):
  **1.403.245 B** contra o teto aprovado de **1.850.000 B**
  (folga 446.755 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 03:38 UTC e conferindo com o
  dist. Testes do desktop **227/227 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — cartas-steam no roteiro de hardware e gate 12/12 fatias (dist 03:52 UTC)

- Roteiro de hardware ganhou categoria `cartas-steam`
  com passo no PC e no Deck — cartas colecionáveis e
  insígnias da Steam só pelo perfil/biblioteca (o jogo
  não promete cartas, insígnias, emoticons nem itens de
  perfil), jogar normalmente sem deixar o jogo parado p/
  farmar, sem comprar/vender/trocar carta nem ferramenta
  de farm/idle, suspensão pelo power no Deck com só
  controles integrados. Sem cartas configuradas no
  portal, o item nasce bloqueado nessa parte.
  Comportamento com cartas/insígnias não é declarado
  antes desta prova, a página não promete cartas,
  insígnias, itens de perfil nem ganho no mercado e
  cartas da Steam exigem App ID e configuração no
  portal. Tudo `a-executar`, sem selo, data, preço ou
  App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (104 arquivos),
  typecheck/budget verdes na corrida. Ressalva honesta:
  o build ficou vermelho nessa corrida por edição
  paralela da lane de cena (`vite.config.ts` TS2802) e
  assentou verde na re-corrida build+budget — não
  declaro tudo verde numa corrida só.
- JS embarcado remedido no dist reconstruído (03:52 UTC):
  **1.394.013 B** contra o teto aprovado de **1.850.000 B**
  (folga 455.987 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 03:52 UTC e conferindo com o
  dist. Testes do desktop **228/228 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — oficina-steam no roteiro de hardware e gate 12/12 fatias (dist 04:03 UTC)

- Roteiro de hardware ganhou categoria `oficina-steam`
  com passo no PC e no Deck — Oficina Steam (Workshop)
  só pela biblioteca/página da Steam (o jogo não tem
  mods, editor nem conteúdo da comunidade próprios),
  nenhum download de item da comunidade, sem assinar
  item de outro jogo nem baixar mod externo, suspensão
  pelo power no Deck com só controles integrados. Sem
  Oficina configurada no portal, o item nasce bloqueado
  nessa parte. Comportamento com Oficina não é declarado
  antes desta prova, a página não promete mods, editor,
  conteúdo da comunidade nem itens assináveis e Oficina
  da Steam exige App ID e configuração no portal. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (105 arquivos),
  typecheck/build/budget verdes na mesma corrida —
  GATE DE INTEGRAÇÃO OK.
- JS embarcado remedido no dist reconstruído (04:03 UTC):
  **1.391.415 B** contra o teto aprovado de **1.850.000 B**
  (folga 458.585 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 04:03 UTC e conferindo com o
  dist. Testes do desktop **229/229 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — placares-steam no roteiro de hardware e gate 11/12 fatias (dist 04:17 UTC)

- Roteiro de hardware ganhou categoria `placares-steam`
  com passo no PC e no Deck — placares Steam
  (leaderboards) só pela biblioteca/página da Steam
  (o jogo é para um jogador, sem placar, ranking,
  pontuação competitiva nem tabela de recordes
  próprios), nenhum envio de pontuação, sem
  ferramenta externa, suspensão pelo power no Deck
  com só controles integrados. Sem placares
  configurados no portal, o item nasce bloqueado
  nessa parte. Comportamento com placares não é
  declarado antes desta prova, a página não promete
  ranking, recorde, pontuação competitiva nem
  comparação com amigos e placares da Steam exigem
  App ID e configuração no portal. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (107 arquivos),
  typecheck/build/budget verdes na mesma corrida.
  Ressalva honesta: o vermelho da fatia 11/12 foi
  `STACK_TRACE_ERROR` em `animal-silhouettes.test.ts`
  sob carga da VM e assentou verde na prova focada
  logo depois (**16/16**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (04:17 UTC):
  **1.385.803 B** contra o teto aprovado de **1.850.000 B**
  (folga 464.197 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 04:17 UTC e conferindo com o
  dist. Testes do desktop **230/230 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — dlc-steam no roteiro de hardware e gate 12/12 fatias (dist 04:26 UTC)

- Roteiro de hardware ganhou categoria `dlc-steam`
  com passo no PC e no Deck — DLC/conteúdo adicional
  Steam só pela biblioteca/página da Steam (o jogo
  não tem DLC, expansão, passe de temporada nem
  conteúdo adicional pago próprios), nenhum download
  de conteúdo adicional, sem ferramenta externa p/
  desbloquear conteúdo, suspensão pelo power no Deck
  com só controles integrados. Sem DLC configurada
  no portal, o item nasce bloqueado nessa parte.
  Comportamento com DLC não é declarado antes desta
  prova, a página não promete DLC, expansão, passe
  de temporada nem conteúdo pago futuro e DLC da
  Steam exige App ID e configuração no portal. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (108 arquivos),
  build/budget verdes na mesma corrida. Ressalva
  honesta: o typecheck ficou vermelho nessa corrida
  por edição paralela da lane UI
  (`panel-shell.test.ts` TS2769) e assentou verde na
  re-corrida `tsc -b` logo depois — não declaro tudo
  verde numa corrida só.
- JS embarcado remedido no dist reconstruído (04:26 UTC):
  **1.384.702 B** contra o teto aprovado de **1.850.000 B**
  (folga 465.298 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 04:26 UTC e conferindo com o
  dist. Testes do desktop **231/231 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — mercado-steam no roteiro de hardware e gate 11/12 fatias (dist 04:38 UTC)

- Roteiro de hardware ganhou categoria `mercado-steam`
  com passo no PC e no Deck — Mercado Steam só pela
  biblioteca/página da Steam (o jogo não tem itens
  negociáveis, inventário negociável, microtransações
  nem ganho no mercado próprios), nenhuma
  listagem/venda/troca, sem ferramenta externa p/
  farmar item, suspensão pelo power no Deck com só
  controles integrados. Sem itens de mercado
  configurados no portal, o item nasce bloqueado
  nessa parte. Comportamento com Mercado Steam não é
  declarado antes desta prova, a página não promete
  itens negociáveis, inventário negociável,
  microtransações nem ganho no mercado e Mercado da
  Steam exige App ID e configuração no portal. Tudo
  `a-executar`, sem selo, data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (108 arquivos),
  typecheck/budget verdes na corrida. Ressalva
  honesta: o vermelho da fatia 12/12 foi
  `panel-shell.test.ts` sob edição paralela da lane
  UI e assentou verde na prova focada logo depois
  (**27/27**); o build ficou vermelho nessa corrida
  por edição paralela da lane UI (`VoyageHud.tsx`) e
  assentou verde na re-corrida build+budget — não
  declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (04:38 UTC):
  **1.383.782 B** contra o teto aprovado de **1.850.000 B**
  (folga 466.218 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 04:38 UTC e conferindo com o
  dist. Testes do desktop **232/232 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — pontos-steam no roteiro de hardware e gate 12/12 fatias (dist 04:47 UTC)

- Roteiro de hardware ganhou categoria `pontos-steam`
  com passo no PC e no Deck — Pontos Steam (loja de
  pontos) só pela biblioteca/página da Steam (o jogo
  não tem itens de perfil, molduras, fundos animados
  nem emoticons próprios), nenhuma compra/resgate
  com pontos, sem ferramenta externa p/ farmar
  pontos, suspensão pelo power no Deck com só
  controles integrados. Sem itens de pontos
  configurados no portal, o item nasce bloqueado
  nessa parte. Comportamento com Pontos Steam não é
  declarado antes desta prova, a página não promete
  itens de perfil, molduras, fundos animados nem
  emoticons e loja de pontos da Steam exige App ID
  e configuração no portal. Tudo `a-executar`, sem
  selo, data, preço ou App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (109 arquivos),
  typecheck/build/budget verdes na mesma corrida —
  GATE DE INTEGRAÇÃO OK.
- JS embarcado remedido no dist reconstruído (04:47 UTC):
  **1.382.879 B** contra o teto aprovado de **1.850.000 B**
  (folga 467.121 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 04:47 UTC e conferindo com o
  dist. Testes do desktop **233/233 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — presente-steam no roteiro de hardware e gate 10/12 fatias (dist 04:57 UTC)

- Roteiro de hardware ganhou categoria `presente-steam`
  com passo no PC e no Deck — presente Steam só pela
  biblioteca/página da Steam (o jogo não tem cópia
  presenteável, presente agendado nem inventário de
  presentes próprios), nenhuma compra/envio de
  presente, sem ferramenta externa p/ farmar
  presente, suspensão pelo power no Deck com só
  controles integrados. Sem presente configurado no
  portal, o item nasce bloqueado nessa parte.
  Comportamento com presente Steam não é declarado
  antes desta prova, a página não promete cópia
  presenteável, presente agendado nem inventário de
  presentes e presente da Steam exige App ID e
  configuração no portal. Tudo `a-executar`, sem
  selo, data, preço ou App ID inventado.
- Gate fatiado: **10/12 fatias verdes** (110 arquivos),
  build/budget verdes na corrida. Ressalva honesta:
  vermelhos foram typecheck e fatia 3/12 sob edição
  paralela (UI/cena) e fatia 11/12 `STACK_TRACE_ERROR`
  em `animal-silhouettes.test.ts` sob carga da VM;
  assentaram verdes na prova focada logo depois
  (`tsc -b` limpo, animais **16/16**, lean-tone **1/1**)
  — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (04:57 UTC):
  **1.380.551 B** contra o teto aprovado de **1.850.000 B**
  (folga 469.449 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 04:57 UTC e conferindo com o
  dist. Testes do desktop **234/234 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — reembolso-steam no roteiro de hardware e gate 10/12 fatias (dist 05:12 UTC)

- Roteiro de hardware ganhou categoria `reembolso-steam`
  com passo no PC e no Deck — reembolso Steam só pela
  biblioteca/página da Steam (o jogo não tem política
  de reembolso, garantia de devolução nem canal de
  reembolso próprios), nenhum pedido de reembolso,
  sem comprar p/ pedir reembolso nem ferramenta
  externa p/ forçar reembolso, suspensão pelo power
  no Deck com só controles integrados. Sem reembolso
  configurado no portal, o item nasce bloqueado nessa
  parte. Comportamento com reembolso Steam não é
  declarado antes desta prova, a página não promete
  política de reembolso, garantia de devolução nem
  canal de reembolso e reembolso da Steam exige
  App ID e configuração no portal. Tudo `a-executar`,
  sem selo, data, preço ou App ID inventado.
- Gate fatiado: **10/12 fatias verdes** (111 arquivos),
  typecheck/budget verdes na corrida. Ressalva honesta:
  vermelhos foram fatia 5/12 (`pauseGuard.test.ts`,
  transform sob edição paralela da lane UI), fatia
  11/12 `STACK_TRACE_ERROR` em
  `animal-silhouettes.test.ts` sob carga da VM e build
  com TS2352 sob edição paralela da lane de animais;
  assentaram verdes na prova focada logo depois
  (`tsc -b` limpo, animais **16/16**, pauseGuard
  **7/7**, build+budget verdes) — não declaro 12/12
  nesta corrida.
- JS embarcado remedido no dist reconstruído (05:12 UTC):
  **1.359.280 B** contra o teto aprovado de **1.850.000 B**
  (folga 490.720 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 05:12 UTC e conferindo com o
  dist. Testes do desktop **235/235 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — avaliacoes-steam no roteiro de hardware e gate 12/12 fatias (dist 05:23 UTC)

- Roteiro de hardware ganhou categoria `avaliacoes-steam`
  com passo no PC e no Deck — avaliações Steam só pela
  biblioteca/página da Steam (o jogo não tem avaliação
  interna, nota própria nem pedido de avaliação), sem
  avaliar o próprio jogo, sem pedir avaliação a
  terceiros nem ferramenta externa p/ manipular
  avaliação, suspensão pelo power no Deck com só
  controles integrados. Sem avaliações configuradas no
  portal, o item nasce bloqueado nessa parte.
  Comportamento com avaliações Steam não é declarado
  antes desta prova, a página não promete avaliação
  interna, nota própria nem pedido de avaliação e
  avaliações da Steam exigem App ID e configuração no
  portal. Tudo `a-executar`, sem selo, data, preço ou
  App ID inventado.
- Gate fatiado: **12/12 fatias verdes** (113 arquivos),
  build/budget verdes na corrida. Ressalva honesta: o
  typecheck ficou vermelho nessa corrida por edição
  paralela da lane de cena (`vite.config.ts` TS1501) e
  assentou verde na re-corrida `tsc -b` logo depois —
  não declaro tudo verde numa corrida só.
- JS embarcado remedido no dist reconstruído (05:23 UTC):
  **1.356.258 B** contra o teto aprovado de **1.850.000 B**
  (folga 493.742 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 05:23 UTC e conferindo com o
  dist. Testes do desktop **236/236 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — forum-steam no roteiro de hardware e gate 11/12 fatias (dist 05:37 UTC)

- Roteiro de hardware ganhou categoria `forum-steam`
  com passo no PC e no Deck — fórum/discussões Steam só
  pela biblioteca/página da Steam (o jogo não tem fórum
  próprio, tópico fixado nem moderação própria), sem
  criar tópico, sem responder a terceiros nem ferramenta
  externa p/ manipular discussão, suspensão pelo power
  no Deck com só controles integrados. Sem discussões
  configuradas no portal, o item nasce bloqueado nessa
  parte. Comportamento com fórum/discussões Steam não é
  declarado antes desta prova, a página não promete
  fórum próprio, moderação própria nem resposta
  garantida e discussões da Steam exigem App ID e
  configuração no portal. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (113 arquivos),
  build/budget verdes na corrida. Ressalva honesta: o
  vermelho da fatia 11/12 foi `STACK_TRACE_ERROR` em
  `animal-silhouettes.test.ts` sob carga da VM e o
  typecheck ficou vermelho sob edição paralela da lane
  UI (`GameShell.tsx` TS2345); assentaram verdes na
  prova focada logo depois (`tsc -b` limpo, animais
  **16/16**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (05:37 UTC):
  **1.353.804 B** contra o teto aprovado de **1.850.000 B**
  (folga 496.196 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 05:37 UTC e conferindo com o
  dist. Testes do desktop **237/237 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — noticias-steam no roteiro de hardware e gate 11/12 fatias (dist 05:50 UTC)

- Roteiro de hardware ganhou categoria `noticias-steam`
  com passo no PC e no Deck — notícias/eventos Steam só
  pela biblioteca/página da Steam (o jogo não tem feed de
  notícias próprio, evento ao vivo nem temporada), sem
  publicar notícia nem criar evento, suspensão pelo power
  no Deck com só controles integrados. Sem
  notícias/eventos configurados no portal, o item nasce
  bloqueado nessa parte. Comportamento com
  notícias/eventos Steam não é declarado antes desta
  prova, a página não promete feed próprio, evento ao
  vivo, temporada nem data de conteúdo e
  notícias/eventos da Steam exigem App ID e
  configuração no portal. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (114 arquivos),
  typecheck/build/budget verdes na mesma corrida.
  Ressalva honesta: o vermelho da fatia 11/12 foi
  `STACK_TRACE_ERROR` em `animal-silhouettes.test.ts` sob
  carga da VM e assentou verde na prova focada logo
  depois (**16/16**) — não declaro 12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (05:50 UTC):
  **1.353.057 B** contra o teto aprovado de **1.850.000 B**
  (folga 496.943 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 05:50 UTC e conferindo com o
  dist. Testes do desktop **238/238 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — lista-desejos-steam no roteiro de hardware e gate 11/12 fatias (dist 06:02 UTC)

- Roteiro de hardware ganhou categoria `lista-desejos-steam`
  com passo no PC e no Deck — lista de desejos/seguir Steam só
  pela página da Steam (o jogo não tem lista interna, botão de
  seguir próprio nem recompensa por adicionar/seguir), sem
  adicionar/remover, seguir/deixar de seguir nem pedir a
  terceiros, suspensão pelo power no Deck com só controles
  integrados. Sem página configurada no portal, o item nasce
  bloqueado nessa parte. Comportamento com lista de
  desejos/seguir Steam não é declarado antes desta prova, a
  página não promete recompensa, desconto, notificação
  garantida nem data e lista de desejos/seguir da Steam exigem
  App ID e configuração no portal. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (115 arquivos),
  typecheck/budget verdes na mesma corrida. Ressalva honesta:
  o vermelho da fatia 11/12 foi `STACK_TRACE_ERROR` em
  `animal-silhouettes.test.ts` sob carga da VM e o build ficou
  vermelho por TS2353 sob edição paralela da lane de cena;
  assentaram verdes na prova focada logo depois (animais
  **16/16**, build+budget verdes) — não declaro 12/12 nesta
  corrida.
- JS embarcado remedido no dist reconstruído (06:02 UTC):
  **1.350.580 B** contra o teto aprovado de **1.850.000 B**
  (folga 499.420 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 06:02 UTC e conferindo com o
  dist. Testes do desktop **239/239 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — playtest-steam no roteiro de hardware e gate 11/12 fatias (dist 06:11 UTC)

- Roteiro de hardware ganhou categoria `playtest-steam`
  com passo no PC e no Deck — Steam Playtest só pela
  página da Steam (o jogo não tem playtest aberto, botão
  de pedir acesso próprio nem vaga garantida), sem pedir
  acesso, aceitar convite nem pedir a terceiros,
  suspensão pelo power no Deck com só controles
  integrados. Sem playtest configurado no portal, o item
  nasce bloqueado nessa parte. Comportamento com Steam
  Playtest não é declarado antes desta prova, a página
  não promete acesso, vaga, convite, recompensa nem data
  e Steam Playtest exige App ID e configuração no
  portal. Tudo `a-executar`, sem selo, data, preço ou
  App ID inventado.
- Gate fatiado: **11/12 fatias verdes** (116 arquivos),
  typecheck/build/budget verdes na mesma corrida.
  Ressalva honesta: o vermelho da fatia 12/12 foi
  `gameplayBridge.test.ts` (2 asserções) sob edição
  paralela da lane UI e assentou verde na prova focada
  logo depois (**57/57**) — não declaro 12/12 nesta
  corrida.
- JS embarcado remedido no dist reconstruído (06:11 UTC):
  **1.350.246 B** contra o teto aprovado de **1.850.000 B**
  (folga 499.754 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 06:11 UTC e conferindo com o
  dist. Testes do desktop **240/240 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.

## Registro Agente 4 — demo-steam no roteiro de hardware e gate 11/12 fatias (dist 06:20 UTC)

- Roteiro de hardware ganhou categoria `demo-steam`
  com passo no PC e no Deck — demo como produto
  separado, limites declarados na oferta (primeira
  etapa da obra, amostra de embarque, 1 slot local
  separado, sem conquistas/estatísticas/nuvem) e save
  da demo não lido pelo jogo completo, sem baixar
  demo, copiar save nem desbloquear limite,
  suspensão pelo power no Deck com só controles
  integrados. Sem demo configurada no portal, o item
  nasce bloqueado nessa parte. Comportamento com demo
  Steam não é declarado antes desta prova, a página
  não promete demo disponível, data, transferência de
  progresso nem conteúdo completo e demo da Steam
  exige App ID e configuração no portal. Tudo
  `a-executar`, sem selo, data, preço ou App ID
  inventado.
- Gate fatiado: **11/12 fatias verdes** (116 arquivos),
  typecheck/build/budget verdes na mesma corrida.
  Ressalva honesta: o vermelho da fatia 12/12 foi
  `panel-shell.test.ts` (lista de conquistas) sob
  edição paralela da lane UI e assentou verde na
  prova focada logo depois (**37/37**) — não declaro
  12/12 nesta corrida.
- JS embarcado remedido no dist reconstruído (06:20 UTC):
  **1.348.434 B** contra o teto aprovado de **1.850.000 B**
  (folga 501.566 B), teto não subido; `qa-budget`
  ORÇAMENTO OK (aviso mantido: draw calls estimados 634
  acima da meta Steam de 600); snapshot do desktop
  atualizado para o dist das 06:20 UTC e conferindo com o
  dist. Testes do desktop **241/241 verdes**. Press/loja
  seguem **162 definitiva / 0 v1 / 0 blocagem**, externos
  só teste/referência, 0 adotados/embarcados.
- Smoke de produção no gate (2026-12-16, Agente 4): a build
  enxugada quebrou em navegador real (`i.$$V is not a function`)
  com typecheck/testes/build/budget verdes — nenhum gate abria a
  build. Novo `scripts/qa-smoke-producao.mjs` (CDP cru, zero
  dependência): serve o dist real com assets reais, abre `/arca`
  em Chromium headless (`--enable-unsafe-swiftshader`), clica
  Novo jogo → Confirmar novo jogo, exige HUD e reprova com
  qualquer erro de console/exceção. Etapa **obrigatória** do
  `qa-gate` (depois do build) e do job smoke do CI; erro de
  console é atribuído à config de build. Prova: verde no dist
  `ARCA_SEM_ENXUGAR=1` que o dono joga (HUD ok, 0 erros, gate
  `--only=smoke-producao` VERDE) e vermelho em dist falso com o
  erro `$$V` injetado (exit 1). Plugins lean/shorten só voltam
  um a um passando neste smoke. Testes do desktop **242/242
  verdes**; press/loja seguem **162 definitiva / 0 v1 /
  0 blocagem**, sem data, preço ou App ID inventado.
- Animais temporários (decisão do dono, 2026-12-16): press/loja
  declaram os modelos atuais como temporários, modelagem final
  melhor depois sem mudar envelope/recinto; contagem segue
  **162 definitiva / 0 v1 / 0 blocagem**. Build jogável
  `ARCA_SEM_ENXUGAR=1` medida em **2.254.635 B** de JS
  embarcado, acima do teto de **1.850.000 B** (budget vermelho
  honesto, teto não subido) até os plugins voltarem um a um
  pelo smoke de produção — smoke verde nesse dist (HUD ok,
  0 erros), desktop **242/242 verdes**.
- Roteiro visual/press com animais temporários (2026-12-16,
  Agente 4): `pc-visual-162`/`deck-visual-162` declaram os
  animais atuais temporários (dono, 2026-12-16), prova de
  legibilidade/envelope sem aprovação de arte final nem
  captura de loja/press como arte final; plano de
  press/criadores declara o mesmo no estado da build, com
  validador cobrando as frases. Contagem segue **162
  definitiva / 0 v1 / 0 blocagem**. Prova: desktop
  **242/242 verdes**; gate `--only=budget,smoke-producao`
  com smoke VERDE e budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido), sem
  data, preço ou App ID inventado.
- Gate/CI alinhados à build jogável (2026-12-16, Agente 4):
  `qa-gate` e CI buildam com `ARCA_SEM_ENXUGAR=1` por padrão —
  antes buildavam enxugado e podiam medir budget verde numa
  build que o smoke de produção reprova. Enxugado só com
  opt-in explícito `QA_BUILD_ENXUGADO=1` (prova de retorno de
  plugin lean/shorten, decidida pelo smoke). Smoke passou a
  esperar o botão "Novo jogo" (poll) em vez de busca única após
  3 s, que gerava falso vermelho sob carga sem erro de console;
  atribuição separa console (config de build) de infra/timeout
  (QA). Prova: testes focados do gate/smoke **10/10 verdes**,
  desktop **242/242 verdes**, gate `--only=budget,smoke-producao`
  com **smoke VERDE** e budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido).
  Press/loja e roteiro de hardware seguem declarando animais
  atuais **temporários** (**162 definitiva / 0 v1 / 0
  blocagem** no catálogo), sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro.
- Identidade da build na prova de hardware (2026-12-16,
  Agente 4): `pc-fps`, `deck-fps-bateria`, `pc-visual-162` e
  `deck-visual-162` exigem identificar a build medida/olhada
  na folha — jogável sem enxugar (`ARCA_SEM_ENXUGAR=1`, a do
  PC do dono) ou enxugada opt-in (`QA_BUILD_ENXUGADO=1`) que
  passou no smoke de produção, com data e JS embarcado;
  número sem build identificada não compara com medição
  futura quando os plugins lean/shorten voltarem. Animais
  seguem declarados **temporários** (**162 definitiva / 0 v1
  / 0 blocagem** no catálogo), sem data, preço ou App ID
  inventado. Prova: desktop **242/242 verdes** (asserções
  novas travam a identidade nos 4 passos); gate
  `--only=budget,smoke-producao` com **smoke VERDE** (27,9 s)
  e budget vermelho por desenho (**2.254.635 B** >
  **1.850.000 B**, teto não subido); prova visual/FPS em GPU
  real segue `a-executar` no roteiro.

## Registro Agente 4 — curadores-steam no roteiro de hardware (2026-12-16)

- Roteiro de hardware ganhou categoria `curadores-steam` com
  passo no PC e no Deck — curadoria só pela Steam (recomendação
  de curador na página/loja), o jogo não tem curadoria interna,
  selo de curador próprio nem canal de contato com curador, sem
  enviar chave/cópia, sem pedir recomendação a terceiros nem
  ferramenta externa p/ forçar recomendação, suspensão pelo
  power no Deck com só controles integrados. Sem
  página/curadoria configurada no portal, o item nasce
  bloqueado nessa parte. Comportamento com curadores Steam não
  é declarado antes desta prova, a página não promete
  recomendação, selo, citação nem contato com curador e
  curadoria da Steam exige App ID e configuração no portal.
  Tudo `a-executar`, sem selo, data, preço ou App ID inventado.
- Prova: testes do desktop **243/243 verdes** (asserção nova
  trava `curadores-steam` PC/Deck sem declarar recomendação ou
  contato); gate `--only=build,budget,smoke-producao`:
  smoke-producao **VERDE**, budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido), build
  vermelho só no typecheck de edição paralela fora desta lane
  (`src/ui/panel-shell.test.ts` TS2769 e `vite.config.ts`
  TS2352/TS2802) — não declaro gate verde nesta corrida.
- Press/loja seguem sincronizados em **0/162 modelo procedural
  próprio, 162 modelagem definitiva, 0 blocagem**, animais
  atuais **temporários** sem anúncio como arte final, externos
  só teste/referência, **0 adotados/embarcados**.

## Registro Agente 4 — premios-steam no roteiro de hardware (2026-12-16)

- Roteiro de hardware ganhou categoria `premios-steam` com
  passo no PC e no Deck — indicação/votação de prêmios só
  pela Steam (página/loja), o jogo não tem prêmio interno,
  botão de indicar/votar próprio nem campanha de votação,
  sem indicar/votar, sem pedir voto a terceiros nem
  ferramenta externa p/ forçar indicação/voto, suspensão
  pelo power no Deck com só controles integrados. Sem
  página/prêmios configurados no portal, o item nasce
  bloqueado nessa parte. Comportamento com prêmios Steam
  não é declarado antes desta prova, a página não promete
  indicação, categoria, finalista, prêmio, selo, resultado
  nem campanha e prêmios da Steam exigem App ID e
  configuração no portal. Tudo `a-executar`, sem selo,
  data, preço ou App ID inventado.
- Prova: testes do desktop **244/244 verdes** (asserção nova
  trava `premios-steam` PC/Deck sem declarar indicação ou
  voto); gate `--only=build,budget,smoke-producao`:
  smoke-producao **VERDE**, budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido),
  build vermelho só no typecheck de edição paralela fora
  desta lane (`vite.config.ts` TS2352/TS2802) — não declaro
  gate verde nesta corrida.
- Press/loja seguem sincronizados em **0/162 modelo
  procedural próprio, 162 modelagem definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio
  como arte final, externos só teste/referência, **0
  adotados/embarcados**.

## Registro Agente 4 — capturas com animais temporários (2026-12-16)

- Lacuna fechada: `pc-capturas`/`deck-capturas` no roteiro de
  hardware e o plano de capturas (`desktop/lib/capture-plan.cjs`)
  não declaravam os animais atuais **temporários** — captura de
  interior/recinto poderia ir para loja/press como arte final.
  Agora os três declaram: prova de cena/legibilidade, sem
  anúncio como arte final nem aprovação da modelagem atual
  (modelagem final melhor depois, sem mudar envelope/recinto);
  `capturePlan()` expõe `animalsTemporary: true` e
  `finalArtClaimAllowed: false`. `pc-capturas` também identifica
  a build capturada (sem enxugar × enxugada opt-in que passou no
  smoke de produção, com data).
- Prova: desktop **245/245 verdes**; gate
  `--only=budget,smoke-producao` com smoke-producao **VERDE** e
  budget vermelho por desenho (**2.254.635 B** > **1.850.000 B**,
  teto não subido). Press/loja seguem **0/162 modelo procedural
  próprio, 162 modelagem definitiva, 0 blocagem**, animais
  temporários, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado.

## Registro Agente 4 — trailer sincronizado ao gate de beats (2026-12-16)

- Resíduo fechado: o roteiro de trailer
  (`desktop/lib/trailer-plan.cjs`) e a tabela em PAGINA-STEAM.md §5
  ainda declaravam estoque (beat 7) e selagem (beats 9–10)
  **bloqueados** e animais "em blocagem/silhueta" — anterior ao
  gate dos 19 beats provado (blockers vazios) e à decisão do dono.
  Agora nenhum plano está bloqueado: obra, estoque, embarque,
  selagem, chuva, pomba, pouso e arco são `filmavel-dev` (corte
  interno etiquetado até o modo construção ser o padrão jogável
  sem selo dev; selagem segue evento do núcleo, sem botão, quem
  fecha é Deus — Gn 7:16); aldeia, rampa/HUD e interior seguem
  `filmavel-hoje`. Animais atuais **temporários** declarados no
  plano (`animalsTemporary: true`, `finalArtClaimAllowed: false`):
  plano com animal prova cena/legibilidade/envelope, nunca anuncia
  a modelagem atual como arte final.
- Prova: desktop **245/245 verdes** (asserções novas travam
  estoque/selagem `filmavel-dev`, temporários e ausência de
  "beat 7 pendente"/"parcial no gate"); gate
  `--only=budget,smoke-producao` com smoke-producao **VERDE**
  (30,1 s, dist real em Chromium) e budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido) — gate não
  declarado verde. Press/loja seguem **0/162 modelo procedural
  próprio, 162 modelagem definitiva, 0 blocagem**, animais
  temporários, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado.

## Registro Agente 4 — mídia de página/demo/wishlist com animais temporários (2026-12-16)

- Lacuna fechada: submissão da página
  (`desktop/lib/store-page-submission.cjs`), plano de wishlist
  (`desktop/lib/wishlist-plan.cjs`), página/material da demo
  (`desktop/lib/demo-page.cjs`) e roteiro de lançamento
  (`desktop/lib/launch-plan.cjs`, passos `pagina-material` e
  `demo-material`) falavam de cápsulas/screenshots/trailer/anúncio
  sem declarar os animais atuais **temporários** — mídia com
  animal/recinto poderia ir para loja/demo/anúncio como arte
  final. Agora os quatro declaram: prova de cena/legibilidade,
  sem anunciar a modelagem atual como arte final (modelagem
  final melhor depois, sem mudar envelope/recinto); os três
  planos expõem `animalsTemporary: true` e
  `finalArtClaimAllowed: false`, com validadores cobrando as
  frases e as travas.
- Prova: desktop **247/247 verdes** (asserções novas nos quatro
  planos); gate `--only=budget,smoke-producao` com
  smoke-producao **VERDE** (103,1 s, dist sem enxugar em
  Chromium) e budget vermelho por desenho (**2.254.635 B** >
  **1.850.000 B**, teto não subido) — gate não declarado verde.
  Press/loja seguem **0/162 modelo procedural próprio, 162
  modelagem definitiva, 0 blocagem**, animais temporários,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data/preço/App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — estado do áudio corrigido no plano/inventário (2026-12-16)

- Resíduo fechado: `desktop/lib/audio-plan.cjs`, o inventário de IA
  (`ai-content-inventory.cjs`, item `audio-e-voz`) e a seção de
  áudio acima ainda diziam "o jogo não tem áudio / sem
  AudioContext" — anterior ao motor procedural. Agora declaram o
  estado real: áudio procedural WebAudio na build (buses, ambiente,
  lira diegética, chamadas curtas sem palavras), sem asset sonoro,
  sem trilha, sem dublagem; item de IA virou `declarar` com
  evidência em `src/ui/audioEngine.ts`. Prova audível em PC/Deck
  segue `a-executar` no roteiro de hardware.
- Prova: testes focados áudio/inventário/content-survey 16/16;
  desktop **247/247 verdes**; gate `--only=budget,smoke-producao`
  com **smoke-producao VERDE** (38,5 s) e budget vermelho por
  desenho (**2.254.635 B** > **1.850.000 B**, teto não subido) —
  gate não declarado verde. Press/loja seguem **0/162 modelo
  procedural próprio, 162 modelagem definitiva, 0 blocagem**,
  animais temporários, externos só teste/referência, **0
  adotados/embarcados**, sem data/preço/App ID inventado.
- 2026-12-16 (Agente 4): Early Access da página EN corrigido para o
  estado real (arco inteiro jogável; animais atuais temporários);
  recomendação segue não usar EA. Desktop **248/248 verdes**;
  smoke-producao VERDE, budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido). Sem data,
  preço ou App ID inventado.
- 2026-12-16 (Agente 4): `desktop/lib/build-budget.cjs` ainda
  declarava status "dentro-do-teto" com 1.348.434 B — número da
  build enxugada que quebrou em navegador real, citável em
  press/loja como orçamento vigente. Snapshot refeito sobre a
  build jogável sem enxugar (dist 07:11 UTC, confere com o dist em
  disco): JS **2.254.635 B** contra o teto **1.850.000 B**, acima
  em 404.635 B (+21,9%), status "acima-do-teto", budget vermelho
  por desenho até os plugins lean/shorten voltarem um a um pelo
  smoke de produção; teto não subido. Render PT/EN declara isso e
  rebaixa o número enxugado a histórico não citável; maior chunk
  three-vendor 730.128 B (abaixo do teto dele, acima da meta
  Steam). Desktop **248/248 verdes**; gate
  `--only=budget,smoke-producao`: smoke VERDE (32,9 s), budget
  vermelho por desenho — gate não declarado verde. Animais atuais
  temporários, **0/162 v1, 162 definitiva, 0 blocagem**, externos
  só teste/referência, **0 adotados/embarcados**, sem data, preço
  ou App ID inventado.
- 2026-12-16 (Agente 4): inventário de IA pré-gerada
  (`desktop/lib/ai-content-inventory.cjs`) declarava os animais
  procedurais sem a decisão do dono — agora o item
  `modelos-procedurais-codigo` declara PT/EN **animais atuais
  temporários**, modelagem final melhor depois sem mudar
  envelope/recinto/quantidade e sem anunciar a modelagem atual
  como arte final, com confirmação do dono cobrindo a troca e
  validador travando as duas frases (vermelho confirmado antes).
  Desktop **248/248 verdes**; gate `--only=budget,smoke-producao`:
  smoke VERDE (24,2 s), budget vermelho por desenho
  (**2.254.635 B** > teto **1.850.000 B**) — gate não declarado
  verde. Press/loja **0/162 v1, 162 definitiva, 0 blocagem**,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado.

- 2026-12-16 (Agente 4): snapshot de requisitos de sistema
  (`desktop/lib/system-requirements.cjs`) declarado histórico não
  citável — medido em 2026-12-15 na era da build enxugada que
  quebrou em navegador real; build jogável é a sem enxugar
  (JS 2.254.635 B). Gate de publicação exige remediar em build
  identificada que passou no smoke de produção. Desktop
  **249/249 verdes**; gate `--only=budget,smoke-producao`: smoke
  VERDE (47,8 s), budget vermelho por desenho. Press/loja
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  temporários sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado.

- 2026-12-16 (Agente 4): smoke de produção alinhado ao HUD
  padrão vigente — fora do modo construção o objetivo é
  explorar a arca finalizada, sem detalhe de obra; o smoke
  ainda exigia "Obra N%" e reprovaria a build corrigida (ou
  aprovaria o objetivo fantasma). Agora
  `isProductionHudText` exige OBJETIVO + "Explore a arca
  finalizada" e reprova "Obra N%"/"Preparar o canteiro";
  falha de HUD é atribuída à UI (`src/arca/ArcaPage.tsx`),
  não à config de build. Prova: vermelho antes (3 testes),
  focados smoke+gate **13/13 verdes**; smoke no dist velho
  em disco (07:11 UTC, anterior à correção do HUD) reprova
  em 30,4 s pelo HUD fantasma com 0 erros de console; build
  fresca sem enxugar em diretório alternativo (sem
  sobrescrever o dist das lanes) passa no smoke em 68,0 s,
  HUD ok, 0 erros. Desktop **249/249 verdes**; budget segue
  vermelho por desenho (**2.254.635 B** > **1.850.000 B**,
  teto não subido) — gate não declarado verde. Press/loja
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  temporários sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data,
  preço ou App ID inventado.

- 2026-12-16 (Agente 4): guia de playtest do dono
  (`docs/GUIA-PLAYTEST-DONO.md`) alinhado ao estado jogável:
  exploração da arca finalizada como padrão, história pelo modo
  construção, animais atuais temporários sem anúncio como arte
  final. Press/loja seguem **0/162 v1, 162 definitiva, 0
  blocagem**, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado.

- 2026-12-16 (Agente 4): `qa-budget` não chama mais primitiva GLB
  de draw call — as 634 primitivas são anteriores ao join visual e
  ao instanciamento dos 162 grupos, e o aviso "draw calls acima da
  meta Steam de 600" era falso e vinha sendo citado como estado
  vigente. Primitivas seguem teto-ratchet de asset (700, sem subir);
  draw calls reais só se medem na cena/hardware. Aviso de meta
  restante é só o maior chunk (730.128 B > 600.000 B). Prova:
  vermelho antes, `scripts/qa-budget.test.mjs` novo, focados
  budget+gate+smoke **15/15 verdes**, desktop **249/249 verdes**;
  smoke de produção em build fresca sem enxugar (diretório
  alternativo, sem sobrescrever o dist das lanes) **VERDE** em
  38,6 s, HUD ok, 0 erros — o dist velho em disco segue reprovando
  pelo HUD fantasma até a próxima build das lanes. Budget vermelho
  por desenho (**2.254.635 B** > **1.850.000 B**, teto não subido)
  — gate não declarado verde. Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais temporários sem anúncio
  como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado.

- 2026-12-16 (Agente 4): manifesto de screenshots do press kit era de
  2026-12-15, sem as travas de animais temporários que o plano já
  expunha, e o roteiro ainda rotulava a rampa como "objetivo real /
  início da partida" e Ordens como painel do padrão — hoje o padrão é
  exploração da arca finalizada e Ordens só existe no modo construção.
  [capture-plan.cjs](../desktop/lib/capture-plan.cjs) e
  [capture-press-kit.mjs](../desktop/scripts/capture-press-kit.mjs)
  corrigidos: os dois modos gravam `animalsTemporary`/
  `finalArtClaimAllowed` e a ressalva no manifesto, captura é da build
  jogável sem enxugar (ou enxugada que passou no smoke) com build
  identificada, manifesto regenerado sem recaptura. Prova: testes
  novos com vermelho confirmado antes; desktop **251/251 verdes**;
  gate `--only=budget` vermelho por desenho (**2.254.635 B** >
  **1.850.000 B**, teto não subido) — smoke não rodado sobre o dist
  velho em disco, que reprovaria pelo HUD fantasma já provado. Press/
  loja **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  temporários sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): instruções de build da lane ainda mandavam
  a build pura, sem o interruptor — a enxugada que quebrou em navegador
  real — no passo a passo do depot (`desktop/README.md`), no roteiro
  de capturas do press kit, no diagrama de empacotamento acima, nas
  mensagens de erro de `prepare-dist`/`capture-press-kit` e dos
  scripts `qa-*`. Quem seguisse empacotaria/capturaria a build
  quebrada. Todas agora são `ARCA_SEM_ENXUGAR=1 npm run build`
  (PowerShell no README desktop); roteiro de capturas declara
  rampa/exploração e Ordens só no modo construção. Trava nova
  `desktop/tests/build-instructions.test.cjs` (vermelho antes: 13
  ocorrências; CI fora da lista, lá o env é global). Prova: desktop
  **252/252 verdes**; gate `--only=budget` vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido) — smoke não
  rodado sobre o dist velho em disco (07:11 UTC), que reprovaria
  pelo HUD fantasma já provado. Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais temporários sem anúncio
  como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado; prova
  visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): plano "medida" do trailer ainda prometia
  "objetivo real no HUD" e farol do objetivo no modo normal — o
  padrão jogável hoje mostra "Explore a arca finalizada" e objetivo
  da obra só existe no modo construção; filmar assim anunciaria HUD
  que a build não mostra. [trailer-plan.cjs](../desktop/lib/trailer-plan.cjs)
  e a tabela em PAGINA-STEAM.md corrigidos para HUD de exploração,
  com teste travando (vermelho confirmado antes). A trava de
  instruções de build também tropeçava no próprio registro histórico
  acima; linha reescrita sem enfraquecer a trava. Prova: desktop
  **253/253 verdes**; gate `--only=budget` vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido) — smoke não
  rodado sobre o dist velho em disco, que reprovaria pelo HUD
  fantasma já provado. Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais temporários sem anúncio como arte
  final, externos só teste/referência, **0 adotados/embarcados**,
  sem data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar`.

- 2026-12-16 (Agente 4): identidade da build no roteiro de
  hardware só cobria FPS/visual/capturas do PC — qualidade
  adaptativa, sessão longa, energia/bateria e carregamento frio
  (PC e Deck) e capturas do Deck mediam/capturavam sem declarar
  qual build, e número sem build não compara quando os plugins
  lean/shorten voltarem um a um pelo smoke. Os 7 passos em
  [hardware-test-plan.cjs](../desktop/lib/hardware-test-plan.cjs)
  agora exigem identificar a build na folha (jogável sem enxugar
  `ARCA_SEM_ENXUGAR=1` × enxugada opt-in `QA_BUILD_ENXUGADO=1` que
  passou no smoke de produção, com data/JS embarcado) e registram
  a build medida/capturada, com teste travando (vermelho
  confirmado antes em `pc-qualidade-adaptativa`). Prova: desktop
  **253/253 verdes**; gate `--only=budget` vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido) — smoke não
  rodado sobre o dist velho em disco, que reprovaria pelo HUD
  fantasma já provado. Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais temporários sem anúncio como arte
  final, externos só teste/referência, **0 adotados/embarcados**,
  sem data, preço ou App ID inventado; prova visual/FPS em GPU
  real segue `a-executar`.

- 2026-12-16 (Agente 4): suíte desktop (node:test, fora do
  vitest raiz) não rodava nem no gate nem no CI — press/loja/
  hardware só eram provados manualmente e podiam apodrecer com
  verify verde. Passo `desktop` obrigatório no
  [qa-gate.mjs](../scripts/qa-gate.mjs) e passo próprio no job
  verify do CI (`node --test "desktop/tests/*.test.cjs"`, sem
  Electron), com teste travando os dois (vermelho confirmado
  antes). Prova: gate `--only=desktop,budget` com **desktop
  VERDE** (253/253, 9,5 s) e budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**, teto não subido); focados
  qa-gate/smoke-producao/budget **16/16 verdes**. Press/loja
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  temporários sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço
  ou App ID inventado; prova visual/FPS em GPU real segue
  `a-executar`.

- 2026-12-16 (Agente 4): fact sheets PT/EN do press kit vendiam
  construção sem declarar o estado jogável atual — padrão explora a
  arca finalizada e o modo construção (arco dos 19 beats provado)
  segue atrás de opção dev até prova visual/FPS em hardware. README
  do kit e fact sheets corrigidos, com teste travando as frases
  (vermelho confirmado antes). Prova: desktop **253/253 verdes**;
  gate `--only=desktop,budget` com **desktop VERDE** e budget
  vermelho por desenho (**2.254.635 B** > **1.850.000 B**, teto não
  subido) — smoke não rodado sobre o dist velho em disco, que
  reprovaria pelo HUD fantasma já provado. Press/loja **0/162 v1,
  162 definitiva, 0 blocagem**, animais atuais temporários sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado; prova
  visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): script de captura do press kit
  ([capture-press-kit.mjs](../desktop/scripts/capture-press-kit.mjs))
  ainda seguia o fluxo antigo — clicava "Novo jogo" sem confirmar
  (nunca sairia do título) e abria Ordens direto da pausa, painel
  que só existe no modo construção. Corrigido para o fluxo atual:
  confirmar novo jogo e ligar o modo construção em Configurações →
  Desenvolvimento antes de Ordens, como manda o roteiro do plano,
  com teste travando a ordem (vermelho confirmado antes). Prova:
  desktop **254/254 verdes**; gate `--only=desktop,budget` com
  **desktop VERDE** e budget vermelho por desenho (**2.254.635 B** >
  **1.850.000 B**, teto não subido) — captura real não rodada nesta
  rodada (dist velho em disco; captura final é em GPU real). Press/
  loja **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  temporários sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): fluxo QA do CI
  ([qa-flow-arca.mjs](../scripts/qa-flow-arca.mjs)) só exigia a
  palavra "objetivo" no HUD — aprovaria o objetivo fantasma da obra
  fora do modo construção, que o smoke de produção já reprova.
  Agora usa a mesma régua (`isProductionHudText`: explorar a arca
  finalizada, sem "Obra N%"/"Preparar o canteiro") e confere que a
  pausa do padrão jogável não oferece Ordens/Estoque/Obra/Viagem,
  com teste travando (vermelho confirmado antes). Prova: testes QA
  focados **18/18 verdes** (flow/smoke-producao/gate/budget),
  desktop **254/254 verdes**; gate `--only=budget` vermelho por
  desenho (**2.254.635 B** > **1.850.000 B**, teto não subido) —
  fluxo/smoke não rodados sobre o dist velho em disco, que
  reprovaria pelo HUD fantasma já provado. Press/loja **0/162 v1,
  162 definitiva, 0 blocagem**, animais atuais temporários sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado; prova
  visual/FPS em GPU real segue `a-executar`.

- **Livro de licenças externas × animais temporários (2026-12-16):**
  `external-asset-licenses.cjs` declarava animais do produto final
  próprios sem a decisão do dono — lido sozinho, apresentaria a
  modelagem atual como definitiva. Agora expõe
  `animalsTemporary: true` / `finalArtClaimAllowed: false`, regra
  PT/EN de animais próprios atuais temporários sem anunciar a
  modelagem atual como arte final (referência externa não vira
  atalho p/ a modelagem final) e validador cobrando campos e
  frases; vermelho confirmado antes. Desktop **255/255 verdes**;
  gate `--only=budget,smoke-producao`: budget vermelho por desenho
  (**2.254.635 B** > **1.850.000 B**) e smoke vermelho sobre o dist
  velho em disco pelo HUD fantasma já provado (0 erro de console
  novo) — gate não declarado verde. Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais temporários, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue `a-executar`.

- **Fluxo/frame QA × confirmação de novo jogo (2026-12-16):**
  `qa-flow-arca.mjs` (CI) e `qa-frame-arca.mjs` (nightly) clicavam
  "Novo jogo" e esperavam o botão Pausar — mas "Novo jogo" só abre o
  nível de confirmação no título (`confirmingNew` no GameShell), sem
  entrar no jogo: os dois esperariam até o timeout sem medir nem
  provar nada. O smoke de produção já confirmava; fluxo e frame
  ficaram para trás. Agora clicam "Confirmar novo jogo" antes de
  esperar o HUD/Pausar, com teste em `qa-flow-arca.test.mjs`
  travando a ordem nos dois scripts (vermelho confirmado antes).
  Testes QA focados **19/19 verdes**; desktop **255/255 verdes**;
  build fresca sem enxugar em diretório alternativo (sem
  sobrescrever o dist das outras lanes) passa no smoke de produção
  (HUD de exploração ok, **0 erros** de console, 24,6 s); budget
  vermelho por desenho (**2.254.635 B** > **1.850.000 B**, teto não
  subido) e typecheck vermelho só em `vite.config.ts` (edição
  paralela fora desta lane) — gate não declarado verde. Press/loja
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  temporários sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue `a-executar`
  no roteiro de hardware.

- 2026-12-16 (Agente 4): checklist do dono no Steamworks ganhou a
  trava de mídia — animais atuais **temporários** sem anúncio como
  arte final em página/demo e build identificada provada no smoke de
  produção obrigatório antes de enviar p/ revisão/subir
  (`OWNER_MEDIA_GATE` em `desktop/lib/owner-checklist.cjs`, teste em
  `desktop/tests/owner-demo.test.cjs`). Desktop **256/256 verdes**;
  budget vermelho por desenho (**2.254.635 B** > **1.850.000 B**);
  smoke vermelho só no dist velho em disco (HUD fantasma). Press/loja
  seguem **0/162 v1, 162 definitiva, 0 blocagem**, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue `a-executar`.
- Agente 4 (2026-12-16): checklist do Deck
  (`desktop/lib/deck-checklist.cjs`) alinhado ao roteiro de hardware:
  `compat-proton` exige identificar a build medida no FPS/bateria
  (sem enxugar `ARCA_SEM_ENXUGAR=1` ou enxugada opt-in que passou no
  smoke de produção, com data e JS embarcado) e `texto-contraste`
  declara animais atuais **temporários** — prova visual/FPS no Deck é
  legibilidade/envelope, nunca arte final (`animalsTemporary: true`,
  `finalArtClaimAllowed: false` no resumo). Desktop **257/257 verdes**
  (vermelho confirmado antes); gate `--only=budget,smoke-producao`
  com budget vermelho por desenho (**2.254.635 B** > **1.850.000 B**)
  e smoke vermelho só no dist velho em disco (07:11 UTC, HUD
  fantasma) — build fresca sem enxugar em diretório alternativo
  passa no smoke (HUD ok, 0 erros). Gate não declarado verde.

- 2026-12-16 (Agente 4): plugins lean/shorten religados pela lane
  de produto passaram no smoke de produção — gate
  `--only=budget,smoke-producao` **VERDE** sobre o dist fresco
  enxugado padrão (09:07 UTC): budget JS embarcado **1.351.833 B**
  dentro do teto de **1.850.000 B** (folga 498.167 B, teto nunca
  subido), smoke novo jogo com **0 erros de console**. A lane
  virou o padrão: gate/CI buildam enxugado, `QA_BUILD_SEM_ENXUGAR=1`
  é opt-out de diagnóstico; instruções vigentes (depot, press kit,
  capturas, scripts qa-*) mandam `npm run build` puro, com trava
  invertida em `build-instructions.test.cjs`. Snapshot de budget e
  de requisitos refeitos sobre essa build (conteúdo 7,01 MiB,
  maior chunk three-vendor 248.097 B abaixo da meta Steam,
  requisitos citáveis como conteúdo medido, ainda provisórios);
  roteiro de hardware/deck identifica build enxugada padrão
  smoke-verde × sem enxugar diagnóstico. Press/loja **0/162 v1,
  162 definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): smoke de produção ganhou checagem de
  cena visível por brilho do screenshot pós-HUD
  (`Page.captureScreenshot` + decodificador PNG zero-dependência
  em `scripts/qa-smoke-producao.mjs`, piso de brilho médio 20):
  console limpo não basta — o leanObjectKinds apagava as luzes e
  a cena preta passava com HUD ok e 0 erros (achado do Agente 1,
  preta ≈ 0 × saudável ≈ 80). Prova: dist enxugado padrão em
  disco **brilho 93,4, HUD ok, 0 erros, SMOKE OK**; dist falso
  com canvas forçado a preto **brilho 1,6, HUD ok, 0 erros,
  SMOKE FALHOU** (exit 1) — a trava pega a classe. Atribuição
  no gate: cena preta → cena/produto, screenshot ausente/ilegível
  → QA. Focados smoke+gate **18/18 verdes**, desktop **257/257
  verdes**. Press/loja **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar`.

- 2026-12-16 (Agente 4): smoke de produção ganhou checagem de
  detalhe da cena além do brilho: desvio-padrão de luminância do
  recorte central do screenshot pós-HUD (metade central de cada
  eixo, fora do HUD; piso 7) em `scripts/qa-smoke-producao.mjs`.
  Brilho médio sozinho aprovava cena plana — céu/fog/cor sólida
  ≈80-124 passa no piso com a arca ausente. Prova: dist enxugado
  padrão em disco **brilho 93,8, desvio central 14,6, HUD ok, 0
  erros, SMOKE OK** (gate `--only=budget,smoke-producao` VERDE);
  dist falso com canvas achatado (`contrast(0)`) **brilho 124,3,
  desvio central 0,0, HUD ok, 0 erros, SMOKE FALHOU** (exit 1) —
  passaria no critério antigo, reprova no novo. Atribuição no
  gate: cena plana → cena/produto. Focados smoke+gate **22/22
  verdes**, desktop **257/257 verdes**. Press/loja **0/162 v1,
  162 definitiva, 0 blocagem**, animais atuais **temporários**
  sem anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar`.
- 2026-12-16 (Agente 4): limpeza do perfil do Chromium no smoke
  não derruba mais o gate — `rmSync` do finally lançava sob carga
  (syscall 'rm', falha sem atribuição com smoke verde); agora
  retry curto e erro engolido (`cleanupProfileDir`), gate
  `--only=budget,smoke-producao` **VERDE** na repetição.

- 2026-12-16 (Agente 4): prova visual em hardware agora anota
  brilho e desvio central do smoke de produção da build olhada
  — `pc-visual-162` e `deck-visual-162` em
  `desktop/lib/hardware-test-plan.cjs` ganharam o passo e o campo
  de registro (build enxugada padrão smoke-verde × sem enxugar
  diagnóstico, data, brilho/desvio do smoke): cena preta
  (brilho no piso) ou plana (desvio no piso) reprova no smoke
  antes do hardware, e legibilidade em GPU real/Deck sem esses
  dois números não prova cena visível. Tudo segue `a-executar`,
  animais atuais **temporários** sem anúncio como arte final.
  Prova: desktop **257/257 verdes** (asserções novas travam
  brilho/desvio nos dois passos visuais); gate
  `--only=budget,smoke-producao` **VERDE** sobre o dist enxugado
  padrão em disco. Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): servidor QA do dist não mascara mais
  asset ausente — o fallback SPA devolvia `index.html` com 200
  p/ qualquer caminho nos três servidores (`qa-smoke-producao`,
  `qa-lib`, `qa-smoke-arca`): GLB/chunk/WASM faltando no dist era
  servido como HTML e o 404 da hospedagem real nunca aparecia no
  gate. Agora `resolveDistRequest`/`serveDistRequest`
  (`scripts/qa-smoke-producao.mjs`, reusados pelos outros dois):
  asset com extensão ausente é **404** (reprova via console/log),
  só rota sem extensão cai no index, favicon ausente é 204 e
  `..` não escapa do dist. Prova: teste novo com vermelho
  confirmado antes; focados QA **28/28 verdes**, desktop
  **257/257 verdes**; a primeira corrida do gate reprovou de
  verdade num chunk renomeado por rebuild paralelo no meio do
  smoke (404 + import dinâmico falho, antes viraria HTML como
  JS) e a repetição com o dist assentado fechou
  `--only=budget,smoke-producao` **VERDE** (smoke 295,6 s sob
  carga, dist enxugado padrão, brilho+desvio no critério).
  Press/loja **0/162 v1, 162 definitiva, 0 blocagem**, animais
  atuais **temporários** sem anúncio como arte final, externos
  só teste/referência, **0 adotados/embarcados**, sem data,
  preço ou App ID inventado; prova visual/FPS em GPU real segue
  `a-executar`.

- 2026-12-16 (Agente 4): 404 do servidor QA agora reprova o smoke
  direto, sem depender do log do Chromium — `serveDistRequest`
  (`scripts/qa-smoke-producao.mjs`) registra cada asset ausente e
  `missingAssetFailures` nomeia o caminho (um registro por caminho);
  loader que trata o erro e segue com fallback, console limpo, não
  deixa mais GLB/chunk/WASM faltando passar. Atribuição no gate:
  asset ausente é build/dist (`vite.config.ts`), não infra do smoke.
  Prova: vermelho confirmado antes; focados smoke+gate **24/24
  verdes**, desktop **257/257 verdes**; dist falso sem
  `arca-interior-runtime-v1.glb` reprovou nomeando o asset (exit 1)
  e o gate `--only=budget,smoke-producao` fechou **VERDE** no dist
  enxugado padrão em disco (smoke 53,6 s, brilho+desvio no critério,
  404=0). Press/loja **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem data,
  preço ou App ID inventado; prova visual/FPS em GPU real segue
  `a-executar`.

- 2026-12-16 (Agente 4): smoke rápido do CI restaurado e 404
  nomeado estendido aos gates via playwright — `qa-smoke-arca.mjs`
  estava truncado (72 linhas, `failures` inexistente: o job smoke
  do CI quebraria com ReferenceError antes de abrir o navegador,
  sem nenhum teste importar o script) e `qa-lib` servia o 404 sem
  registrar, então smoke/flow/frame dependiam só do console e
  loader com fallback deixava asset ausente passar. Agora
  `serveDist`/`launchArcaPage` (`scripts/qa-lib.mjs`) registram e
  expõem `missingAssetFailures()`; smoke (restaurado sobre
  `qa-lib`: título, canvas dimensionado, stub ≥3 GLBs), flow e
  frame reprovam nomeando o asset, inclusive no caminho de
  exceção. Prova: vermelho confirmado antes (exit 1,
  ReferenceError); teste novo `scripts/qa-lib.test.mjs` (fixture
  temporária, sem dist — `npm test` do CI roda antes do build);
  focados QA **31/31 verdes**, desktop **257/257 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** no dist enxugado padrão
  em disco (smoke 170,8 s sob carga, brilho+desvio+404=0).
  Ressalva: smoke/flow/frame via playwright não rodados local
  (playwright-core não instalado na VM e install proibido nesta
  lane) — prova é sintaxe + teste do registro + CI. Press/loja
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  **temporários** sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue
  `a-executar`.

- 2026-12-16 (Agente 4): folha de hardware agora anota o smoke
  completo (brilho, desvio central e 404=0, nenhum asset ausente
  nomeado) nos seis passos PC/Deck de FPS, capturas e visual
  (`pc-fps`, `deck-fps-bateria`, `pc-capturas`, `deck-capturas`,
  `pc-visual-162`, `deck-visual-162` em
  `desktop/lib/hardware-test-plan.cjs`) — antes só o visual anotava
  brilho/desvio (sem 404) e FPS/capturas só identificavam a build
  smoke-verde sem os números: FPS sobre cena preta/plana ou sem
  GLB mediria cena ausente, e captura dessa build não provaria a
  build de loja. Registros alinhados p/ "enxugada padrão
  smoke-verde × sem enxugar diagnóstico". Tudo segue `a-executar`,
  animais atuais **temporários** sem anúncio como arte final.
  Prova: vermelho confirmado antes (`pc-fps` sem a trava);
  desktop **257/257 verdes**; gate `--only=budget,smoke-producao`
  **VERDE** no dist enxugado padrão em disco (smoke 209,5 s sob
  carga, brilho+desvio+404=0). Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): smoke completo estendido às demais
  medições de hardware — qualidade adaptativa, sessão longa,
  energia/bateria (PC e Deck) e carregamento frio×quente (PC e
  Deck) identificavam a build mas não anotavam brilho, desvio
  central e 404=0 do smoke, e o registro ainda dizia "sem
  enxugar × enxugada" (formato anterior à enxugada padrão
  smoke-verde). Agora os seis passos anotam os números do smoke
  (nenhum asset ausente nomeado) e registram "enxugada padrão
  smoke-verde × sem enxugar diagnóstico": degrau de qualidade,
  FPS de bateria e tempo de carga sobre cena preta/plana ou sem
  GLB mediriam cena ausente. Tudo segue `a-executar`, animais
  atuais **temporários** sem anúncio como arte final. Prova:
  vermelho confirmado antes (`pc-qualidade-adaptativa` sem a
  trava); desktop **257/257 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** no dist enxugado
  padrão em disco (smoke 153,9 s sob carga,
  brilho+desvio+404=0). Press/loja **0/162 v1, 162 definitiva,
  0 blocagem**, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): checklist vigente de screenshots/trailer
  corrigido — ainda declarava estoque e selagem bloqueados e só
  aldeia/rampa/interior filmáveis, anterior ao gate dos 19 beats e
  ao plano atual (`desktop/lib/trailer-plan.cjs`: aldeia/medida/
  interior `filmavel-hoje`; obra, estoque, embarque, selagem, chuva,
  pomba, saída/altar e arco `filmavel-dev`, nenhum bloqueado).
  Animais atuais **temporários** sem anúncio como arte final, com
  asserção nova travando o checklist. Prova: vermelho confirmado
  antes; desktop **257/257 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** no dist enxugado padrão
  em disco (smoke 136,3 s sob carga, brilho+desvio+404=0).
  Press/loja **0/162 v1, 162 definitiva, 0 blocagem**, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue
  `a-executar`.

- 2026-12-16 (Agente 4): snapshot de budget/requisitos remedido
  sobre o dist enxugado padrão das 10:15 UTC — o snapshot citável
  ainda era o das 09:07 UTC e o dist em disco já tinha trocado
  (JS embarcado 1.351.833 → **1.355.846 B**, conteúdo
  7.352.473 → **7.356.621 B** / 7,02 MiB, gzip-9 825.847 B,
  GLB inalterado 5.964.616 B, maior chunk three-vendor
  248.097 B). Medição conferida antes e depois do smoke (dist
  assentado, mesmo mtime) e gate `--only=budget,smoke-producao`
  **VERDE** nessa build (smoke 97,4 s, brilho+desvio+404=0);
  teto de 1.850.000 B intacto, folga de 494.154 B. Fontes
  `desktop/lib/build-budget.cjs` e
  `desktop/lib/system-requirements.cjs` e trechos vigentes
  atualizados; registros datados das 09:07 UTC ficam como
  histórico. Vermelho confirmado antes nas asserções novas;
  desktop **257/257 verdes**. Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar`.

- 2026-12-16 (Agente 4): folga declarada no cabeçalho de
  `desktop/lib/build-budget.cjs` corrigida — dizia 498.167 B, o
  certo sobre o snapshot vigente é **494.154 B**
  (1.850.000 − 1.355.846); o render PT/EN já calculava certo.
  Dist em disco reconferido por `measureDistDir` (JS
  **1.355.846 B**, conteúdo **7.356.621 B**, 22 arquivos, maior
  chunk three-vendor 248.097 B — variação 0 B do snapshot) e
  gate `--only=budget,smoke-producao` **VERDE** (smoke 271,0 s
  sob carga, novo jogo, 0 erros de console); teto intacto.
  Desktop **257/257 verdes**. Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware, com a build medida identificada na folha.

- 2026-12-16 (Agente 4): snapshot citável remedido sobre o dist
  enxugado padrão das 10:24 UTC — o dist em disco trocou de novo
  (JS embarcado 1.355.846 → **1.356.491 B**, conteúdo
  7.356.621 → **7.357.266 B** / 7,02 MiB, gzip-9 826.420 B, GLB
  inalterado 5.964.616 B, maior chunk three-vendor 248.097 B) e o
  snapshot das 10:15 UTC ficou velho. Gate
  `--only=budget,smoke-producao` **VERDE** nessa build (smoke
  227,2 s sob carga, novo jogo, 0 erros de console, dist assentado
  com o mesmo mtime antes/depois); teto de 1.850.000 B intacto,
  folga de 493.509 B. Fontes `desktop/lib/build-budget.cjs` e
  `desktop/lib/system-requirements.cjs`, trechos vigentes e
  asserções atualizados; registros das 10:15 UTC ficam como
  histórico datado. Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como arte
  final, externos só teste/referência, **0 adotados/embarcados**,
  sem data, preço ou App ID inventado; prova visual/FPS em GPU
  real segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — build identificada nas provas de tela/FPS (2026-12-16)

- **Lacuna fechada:** localização, acessibilidade, HDR/cor,
  gravação, taxa de atualização, download em 2º plano e
  transmissão (PC e Deck, 14 passos) julgavam texto/cor/FPS sem
  exigir identificar a build — resultado sem build não compara
  entre variantes nem prova a build de entrega, igual a
  FPS/visual/capturas. Injeção única por categoria em
  `desktop/lib/hardware-test-plan.cjs` (passo que já declara não
  duplica): enxugada padrão (`npm run build`) smoke-verde × sem
  enxugar diagnóstico (`QA_BUILD_SEM_ENXUGAR=1`), com data, JS
  embarcado e brilho/desvio/404=0 do smoke de produção na folha.
  Tudo segue `a-executar`, sem selo, data, preço ou App ID
  inventado.
- **Prova:** vermelho confirmado antes (`pc-localizacao-en` sem a
  trava); desktop **257/257 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** no dist enxugado
  padrão (JS embarcado 1.356.491 B dentro do teto de
  1.850.000 B, teto não subido; smoke 109,4 s, novo jogo, 0
  erros de console). Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como
  arte final, externos só teste/referência, **0
  adotados/embarcados**; prova visual/FPS em GPU real segue
  `a-executar` no roteiro de hardware.

## Registro Agente 4 — variante da build na folha geral (2026-12-16)

- **Lacuna fechada:** a folha geral do roteiro de hardware
  (`RECORD_FIELDS` em `desktop/lib/hardware-test-plan.cjs`) só pedia
  o rótulo da build (versão/canal/sha) — não dizia se a build
  provada era a enxugada padrão smoke-verde ou a sem enxugar de
  diagnóstico, nem os números do smoke. Passo fora de FPS/visual
  (boot, controle, suspensão, save, overlay…) podia voltar
  "passou" sobre build que não é a de entrega, sem comparação
  entre variantes. Agora a folha geral exige variante (enxugada
  padrão smoke-verde × sem enxugar diagnóstico, data, JS
  embarcado) e brilho/desvio/404=0 do smoke de produção dessa
  build, valendo p/ todos os 159 passos; tudo segue `a-executar`,
  sem selo, data, preço ou App ID inventado.
- **Prova:** vermelho confirmado antes (asserção nova em
  `hardware-test-plan.test.cjs`); desktop **258/258 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** no dist enxugado padrão
  das 10:24 UTC, assentado antes/depois (JS embarcado
  **1.356.491 B** dentro do teto de 1.850.000 B, teto não subido;
  smoke 96,1 s, novo jogo, 0 erros de console). Press/loja
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  **temporários** sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**; prova visual/FPS em
  GPU real segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — CLI do gate sem falso verde (2026-12-16)

- **Lacuna fechada:** `scripts/qa-gate.mjs` aceitava passo
  desconhecido (`--only=smoke`), `--only=` vazio e flag desconhecida
  saindo 0 com "GATE OK" e zero passos executados; `--report` sem
  caminho disparava o gate inteiro. Agora a CLI é estrita
  (`parseGateArgs`): passo/flag desconhecidos, `--only` vazio ou sem
  valor, `--report` sem caminho, argumento repetido e número fora
  do formato/faixa são erro de uso (exit 2, com uso impresso);
  `--only-shard` além das fatias existentes e zero arquivo de teste
  descoberto reprovam o passo `test` em vez de fechar sem rodar;
  falha ao gravar o relatório também derruba o exit.
- **Prova:** vermelho confirmado antes (asserção nova em
  `scripts/qa-gate.test.mjs` + CLI real saindo 0 sem passos);
  focado do gate **10/10 verdes**, desktop **258/258 verdes** e
  gate `--only=budget,smoke-producao` **VERDE** no dist enxugado
  padrão assentado antes/depois (JS embarcado **1.356.645 B**
  dentro do teto de 1.850.000 B, teto não subido; smoke 46,3 s,
  novo jogo, 0 erros de console). Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.

## Registro Agente 4 — orçamento sem falso verde em dist incompleto (2026-12-16)

- **Lacuna fechada:** `scripts/qa-budget.mjs` pulava os tetos de JS
  quando `dist/assets` existia sem chunk embarcado — vazio, só com o
  laboratório `App-*.js` ou com chunk de 0 B — e podia fechar
  ORÇAMENTO OK sem medir o jogo; flag digitada errada também era
  ignorada. Agora dist sem `index.html`, sem JS embarcado ou com JS
  vazio reprova, e a CLI só aceita `--json` uma vez (erro de uso
  exit 2). Snapshot citável remedido no dist enxugado padrão das
  10:36 UTC: JS embarcado **1.356.645 B** dentro do teto de
  1.850.000 B (folga de 493.355 B, teto intacto), conteúdo
  **7.357.420 B** (7,02 MiB), gzip-9 826.535 B; snapshot das
  10:24 UTC fica como histórico datado.
- **Prova:** vermelho confirmado antes (2 testes novos); focados
  gate+budget **14/14 verdes**, desktop **258/258 verdes** e gate
  `--only=budget,smoke-producao` **VERDE** no dist assentado
  antes/depois (budget 0,5 s; smoke 188,0 s sob carga, novo jogo,
  0 erros de console). Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como arte
  final, externos só teste/referência, **0 adotados/embarcados**,
  sem data, preço ou App ID inventado; prova visual/FPS em GPU
  real segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — config QA estrita sem falso verde (2026-12-16)

- **Lacuna fechada:** os quatro scripts QA de navegador
  (`qa-smoke-arca`, `qa-flow-arca`, `qa-frame-arca`,
  `qa-smoke-producao`) liam env com `Number(...)` direto —
  `QA_FRAME_P95_MS=abc` virava NaN e o orçamento strict nunca
  reprovava (comparação com NaN é sempre falsa),
  `QA_FRAME_STRICT=sim`/`QA_SMOKE_REAL_ASSETS=sim` caíam no modo
  brando com exit 0, qualidade fora de baixa/media/alta era aceita
  em silêncio e argumento desconhecido era ignorado. Novo
  `scripts/qa-env.mjs` (número com faixa, booleano só 0/1, escolha
  fechada, nenhum argumento): config inválida é erro de uso
  exit 2 antes de abrir navegador; no smoke de produção o parse
  mora no `main()` p/ import por qa-lib/flow não herdar a saída.
  Comentário do frame corrigido (amostra padrão 20.000 ms).
- **Prova:** vermelho confirmado antes (teste novo
  `scripts/qa-env.test.mjs`); focados QA **39/39 verdes**, desktop
  **258/258 verdes**, CLI real saindo 2 nos três casos
  (env numérica inválida, booleano digitado errado, argumento
  desconhecido) e gate `--only=budget,smoke-producao` **VERDE**
  no dist enxugado padrão assentado antes/depois (10:36 UTC; JS
  embarcado **1.356.645 B** dentro do teto de 1.850.000 B, teto
  não subido; smoke 21,5 s, novo jogo, 0 erros de console).
  Press/loja **0/162 v1, 162 definitiva, 0 blocagem**, animais
  atuais **temporários** sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue
  `a-executar` no roteiro de hardware.

## Registro Agente 4 — integridade do dist no orçamento (2026-12-16)

- **Lacuna fechada:** `scripts/qa-budget.mjs` media os GLBs em
  `public/` e só listava JS no nível superior de `dist/assets` —
  cópia de GLB ausente/velha no dist, referência quebrada do
  `index.html`, chunk vazio ao lado de chunks válidos ou JS aninhado
  podiam fechar ORÇAMENTO OK sobre build diferente da que o smoke e
  o hardware abrem. Agora o inventário do dist é recursivo (JS
  aninhado conta no teto), todo chunk embarcado precisa ser não
  vazio, as referências locais do index precisam existir e os três
  GLBs de runtime no dist conferem por tamanho e SHA-256 com
  `public/`. Snapshot citável remedido no dist enxugado padrão das
  10:51 UTC: JS embarcado **1.357.377 B** dentro do teto de
  1.850.000 B (folga de 492.623 B, teto intacto), conteúdo
  **7.358.152 B** (7,02 MiB), gzip-9 826.767 B; snapshot das
  10:36 UTC fica como histórico datado.
- **Prova:** vermelho confirmado antes (2 testes); focados QA
  **20/20 verdes**, desktop **258/258 verdes** e gate
  `--only=budget,smoke-producao` **VERDE** no dist assentado
  antes/depois (budget 0,3 s; smoke 178,0 s sob carga, novo jogo,
  0 erros de console, 24 arquivos, 4 referências do index e 3 GLBs
  conferidos por hash). Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como arte
  final, externos só teste/referência, **0 adotados/embarcados**,
  sem data, preço ou App ID inventado; prova visual/FPS em GPU
  real segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — QA_CHROMIUM_PATH estrito no smoke (2026-12-16)

- **Lacuna fechada:** `findChromium` em
  `scripts/qa-smoke-producao.mjs` ignorava `QA_CHROMIUM_PATH`
  inexistente e caía em silêncio p/ outro Chromium do cache/PATH —
  a prova podia sair de um navegador diferente do declarado, contra
  a config estrita do `qa-env`. Agora caminho explícito que não é
  arquivo existente (inexistente ou diretório) é erro de uso
  exit 2 antes de abrir navegador; caminho válido é respeitado;
  sem a variável, a descoberta cache→PATH segue igual e Chromium
  ausente continua reprovando (smoke obrigatório, não pulável).
- **Prova:** vermelho confirmado antes (3 testes novos em
  `qa-smoke-producao.test.mjs`); focados QA **38/38 verdes**,
  desktop **258/258 verdes**, CLI real com caminho inválido saindo
  2 e gate `--only=budget,smoke-producao` **VERDE** (budget 0,6 s;
  smoke 160,6 s sob carga, novo jogo, 0 erros de console).
  Ressalva honesta: lane paralela rebuildou o dist durante o smoke
  (index 10:51→11:02 UTC; JS embarcado remedido depois em
  **1.357.901 B**, dentro do teto de 1.850.000 B, teto não subido)
  — snapshot citável segue o das 10:51 UTC
  (**1.357.377 B**, conteúdo **7.358.152 B**) até remediar em dist
  assentado. Press/loja **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — snapshot remedido no dist assentado (2026-12-16)

- **Resíduo fechado:** o snapshot citável era do dist das 10:51 UTC
  e o `build:budget` acusava divergência contra o dist assentado
  das 11:02 UTC. Snapshot refeito sobre esse dist, provado nesta
  rodada pelo gate `--only=budget,smoke-producao` **VERDE**
  (budget 0,6 s; smoke 167,7 s sob carga, novo jogo, 0 erros de
  console): JS embarcado **1.357.901 B** dentro do teto de
  1.850.000 B (folga de 492.099 B, teto intacto), conteúdo
  **7.358.693 B** (7,02 MiB, 22 arquivos), gzip-9 827.056 B,
  maior chunk three-vendor 248.212 B; `build:budget` agora
  confirma "dist atual confere com o snapshot declarado".
  Fontes: `desktop/lib/build-budget.cjs` e
  `desktop/lib/system-requirements.cjs` (citável como conteúdo
  medido; requisito segue provisório, depot/FPS não medidos).
- **Prova:** focados build-budget/system-requirements **10/10
  verdes**; desktop **258/258 verdes** antes do ajuste de
  snapshot (testes do snapshot atualizados junto). Press/loja
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  **temporários** sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço
  ou App ID inventado; prova visual/FPS em GPU real segue
  `a-executar` no roteiro de hardware.

## Registro Agente 4 — conferência da build enxugada smoke-verde (2026-12-16)

- **Conferência sem resíduo novo:** gate/CI buildam enxugado por
  padrão (`QA_BUILD_SEM_ENXUGAR=1` só diagnóstico), snapshot
  citável em `desktop/lib/build-budget.cjs` e
  `desktop/lib/system-requirements.cjs` na build enxugada
  smoke-verde (JS embarcado **1.357.901 B** dentro do teto de
  1.850.000 B, teto intacto; sem enxugar 2.254.635 B é
  histórico/diagnóstico), roteiro de hardware exigindo build
  identificada (enxugada padrão smoke-verde × sem enxugar
  diagnóstico) nos passos PC/Deck, press-kit sem número de JS
  velho citável.
- **Prova fresca nesta rodada:** desktop **258/258 verdes**;
  gate `--only=budget,smoke-producao` **VERDE** (budget 0,2 s;
  smoke 179,0 s, dist real em Chromium, novo jogo, console
  limpo) — "GATE DE INTEGRAÇÃO OK". Press/loja **0/162 v1,
  162 definitiva, 0 blocagem**, animais atuais **temporários**
  sem anúncio como arte final, externos só teste/referência,
  **0 adotados/embarcados**, sem data, preço ou App ID
  inventado; prova visual/FPS em GPU real segue `a-executar`
  no roteiro de hardware.

## Registro Agente 4 — gates da página alinhados ao arco provado (2026-12-16)

- **Resíduo fechado:** os gates das descrições curta/longa e o
  argumento de EA em `docs/PAGINA-STEAM.md` (§2, §3 e §6) ainda
  diziam "sem construção/embarque visíveis" e "gate dos 19 beats não
  fechou" — anterior ao gate provado. Agora declaram o estado real:
  arco inteiro executa na cena pelo contrato (19 beats provados,
  blockers vazios) atrás da opção dev, padrão jogável é explorar a
  arca finalizada, e publicar/EA só com modo construção como padrão
  sem selo dev + prova visual/FPS em GPU real. EA, se um dia, é
  polimento (modelagem final dos animais temporários, balanceamento,
  hardware), não terminar a história. Recomendação segue não usar EA.
- **Prova:** desktop **258/258 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** (budget 0,5 s; smoke
  227,2 s sob carga, dist enxugado real em Chromium, novo jogo, 0
  erros de console) — "GATE DE INTEGRAÇÃO OK". Press/loja **0/162
  v1, 162 definitiva, 0 blocagem**, animais atuais **temporários**
  sem anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado; prova
  visual/FPS em GPU real segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — snapshot remedido no dist das 11:11 UTC (2026-12-16)

- **Resíduo fechado:** lane paralela rebuildou o dist enxugado
  padrão às 11:11 UTC e o snapshot citável (11:02 UTC) divergia
  — `build:budget` avisava "atualizar a declaração antes de
  citar". Gate `--only=budget,smoke-producao` **VERDE** sobre
  esse dist (smoke 165,9 s, novo jogo, 0 erros de console) e
  snapshot refeito em `desktop/lib/build-budget.cjs` e
  `desktop/lib/system-requirements.cjs`: JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B (folga de
  491.990 B, teto intacto), conteúdo **7.358.891 B** (7,02 MiB,
  22 arquivos), gzip-9 827.143 B; `build:budget` confirma "dist
  atual confere com o snapshot declarado".
- **Prova:** desktop **258/258 verdes**. Press/loja **0/162 v1,
  162 definitiva, 0 blocagem**, animais atuais **temporários**
  sem anúncio como arte final, externos só teste/referência,
  **0 adotados/embarcados**, sem data, preço ou App ID
  inventado; prova visual/FPS em GPU real segue `a-executar`
  no roteiro de hardware.

## Registro Agente 4 — seção citável travada à fonte (2026-12-16)

- **Resíduo fechado:** as seções vigentes de `docs/STEAM.md` e
  `docs/PAGINA-STEAM.md` declaravam o snapshot como citável com
  JS **1.357.901 B** (dist 11:02 UTC), enquanto a fonte
  (`desktop/lib/build-budget.cjs`) e o dist assentado já eram
  **1.358.010 B** (11:11 UTC, teto 1.850.000 B intacto, folga
  491.990 B) — press/loja citariam uma build que não é a medida.
  Seções corrigidas e teste novo em
  `desktop/tests/build-budget.test.cjs` trava a primeira menção
  "citável como conteúdo medido" dos dois docs ao número da
  fonte (vermelho confirmado antes); registros históricos no
  fim dos docs ficam como estavam.
- **Prova:** desktop **259/259 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** sobre o dist assentado
  antes/depois (budget 0,5 s; smoke 135,8 s, novo jogo, 0 erros
  de console) — "GATE DE INTEGRAÇÃO OK". Press/loja **0/162 v1,
  162 definitiva, 0 blocagem**, animais atuais **temporários**
  sem anúncio como arte final, externos só teste/referência,
  **0 adotados/embarcados**, sem data, preço ou App ID
  inventado; prova visual/FPS em GPU real segue `a-executar`
  no roteiro de hardware.

## Registro Agente 4 — QA_PLAYWRIGHT_CORE explícito manda (2026-12-16)

- **Lacuna fechada:** `scripts/qa-lib.mjs` só consultava
  `QA_PLAYWRIGHT_CORE` se o import do pacote falhasse — caminho
  declarado inválido era ignorado em silêncio e a prova
  smoke/flow/frame saía de outra instalação, mesma classe do
  `QA_CHROMIUM_PATH` já fechada no smoke de produção. Agora
  explícito válido é o que carrega; vazio, inexistente ou sem
  `index.mjs` é erro de uso **exit 2** antes de abrir navegador;
  sem a variável, descoberta igual e ausência reprova o gate.
  Comentários de teste desktop que citavam JS de snapshot antigo
  passaram a apontar para a fonte (`desktop/lib/build-budget.cjs`).
- **Prova:** vermelho confirmado antes (3 testes novos em
  `scripts/qa-lib.test.mjs`; CLI real com caminho inválido saindo
  2); focados QA **46/46 verdes**, desktop **259/259 verdes** e
  gate `--only=budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B;
  smoke 182,2 s, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK". Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como
  arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.

## Registro Agente 4 — QA_BUILD_SEM_ENXUGAR estrito no gate (2026-12-16)

- **Lacuna fechada:** o gate lia `QA_BUILD_SEM_ENXUGAR` com
  `=== "1"` direto — valor inválido (`sim`) caía em silêncio para
  enxugado e o diagnóstico buildava outra coisa achando que não
  enxugou, mesma classe do `QA_FRAME_STRICT=sim` fechada no
  qa-env. `buildEnv` usa `parseQaBoolEnv` e o `main` valida antes
  de qualquer passo: inválido é erro de uso **exit 2**; `0`/ausente
  enxugado padrão, `1` diagnóstico, como antes.
- **Prova:** vermelho confirmado antes (CLI real
  `QA_BUILD_SEM_ENXUGAR=sim` saindo 0 verde + asserção nova em
  `scripts/qa-gate.test.mjs`); focados gate+env **15/15 verdes**,
  desktop **259/259 verdes**, CLI inválida saindo 2 e gate
  `--only=budget,smoke-producao` **VERDE** sobre o dist enxugado
  padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 204,0 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja **0/162 v1, 162 definitiva, 0 blocagem**, animais
  atuais **temporários** sem anúncio como arte final, externos
  só teste/referência, **0 adotados/embarcados**, sem data, preço
  ou App ID inventado; prova visual/FPS em GPU real segue
  `a-executar` no roteiro de hardware.

## Registro Agente 4 — captura press-kit com config estrita (2026-12-16)

- **Lacuna fechada:** `desktop/scripts/capture-press-kit.mjs` lia
  `CAPTURE_SETTLE_MS`/`CAPTURE_TIMEOUT_MS` com `Number(...)`
  direto — `abc` virava NaN, a espera de assentamento sumia e a
  captura podia sair antes de a cena assentar com o manifesto
  dizendo "capturada"; `PLAYWRIGHT_CORE` declarado só era
  consultado se o import do pacote falhasse (troca silenciosa de
  instalação, mesma classe do `QA_PLAYWRIGHT_CORE`); argumento
  desconhecido era ignorado — `--plna` rodava a captura inteira
  por cima das anteriores. Nova `desktop/lib/capture-config.cjs`:
  modo só `--plan`/`--manifest-only`/captura, qualidade
  baixa/media/alta, tempos dentro de faixa, `CAPTURE_BUILD`
  não-vazio e `PLAYWRIGHT_CORE` explícito válido é o que carrega;
  inválido é erro de uso **exit 2** antes de plano, manifesto ou
  navegador.
- **Prova:** vermelho confirmado antes (CLI real com env inválida
  e `--plna` saindo 0); focados captura **12/12 verdes** (5 testes
  novos em `desktop/tests/capture-config.test.cjs`), desktop
  **264/264 verdes**, CLI inválida saindo 2 nos quatro casos e
  `--plan` válido exit 0; gate `--only=budget,smoke-producao`
  **VERDE** sobre o dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 166,8 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK". Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.

- **CLI estrita dos scripts de build desktop** (2026-12-16): os
  três liam flags com `includes`/`indexOf` e argumento
  desconhecido era ignorado — `--dryrun` no `build-windows-ci`
  disparava o build real (npm install), `--edition=demo` no
  `prepare-dist` saía **full** em silêncio e `--linx`/
  `--print-confg` no `build-demo` caíam em win/build de verdade.
  Nova `desktop/lib/build-cli.cjs`: desconhecido, repetido, sem
  valor, canal/edição inválidos (inclusive `ARCA_CHANNEL` vazio/
  inválido) e `--win --linux` juntos são erro de uso **exit 2**
  antes de escrever/executar; `--channel=release` e
  `--edition=demo` passam a valer.
- **Prova:** vermelho confirmado antes (CLI real: edição full com
  `--edition=demo`; `--dryrun` iniciando npm install, morto e
  limpo); focados build-cli **4/4 verdes**
  (`desktop/tests/build-cli.test.cjs`), desktop **268/268
  verdes**, CLI inválida saindo 2 e válida exit 0 nos três
  scripts; gate `--only=budget,smoke-producao` **VERDE** sobre o
  dist enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B; smoke
  118,9 s, novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO
  OK". Press/loja **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

- **CLI estrita dos geradores desktop** (2026-12-16):
  `make-steam-input`/`make-achievement-icons` liam
  `includes("--check")` — `--chek` digitado errado **regenerava**
  os arquivos em disco com exit 0 achando que só conferia
  (provado pelo mtime); `make-icon` nem lia argv, `--check`
  também regenerava. `parseCheckArgs`/`parseNoArgs` em
  `desktop/lib/build-cli.cjs`: desconhecido/repetido é erro de
  uso **exit 2** antes de escrever.
- **Prova:** vermelho confirmado antes (CLI real `--chek`
  reescrevendo steam-input, exit 0; testes novos vermelhos);
  focados build-cli **6/6 verdes**, desktop **270/270 verdes**,
  CLI inválida saindo 2 nos três geradores e `--check` válido
  exit 0; gate `--only=budget,smoke-producao` **VERDE** sobre o
  dist enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B; smoke
  91,0 s, novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO
  OK". Press/loja **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

- **CLI estrita restante do desktop** (2026-12-16): os readiness
  liam `includes("--strict")` — `--stric` digitado errado saía
  **0** mesmo com FALTA na lista (provado: demo `--strict` exit 1,
  `--stric` exit 0), falso verde de prontidão; o
  `steampipe-templates` pegava o token seguinte como valor mesmo
  sendo outra flag e `--out` sem valor no fim imprimia com exit 0
  achando que gravou os VDFs; os 14 impressores read-only liam
  `includes("--en")` (`--enn` imprimia PT achando que era EN,
  `--festa` caía na página da demo sem Next Fest) e
  `hardware-test-plan`/`owner-checklist` ignoravam qualquer
  argumento (`--en` imprimia PT). `parseReadinessArgs`/
  `parseSteampipeArgs`/`parseLangArgs` em
  `desktop/lib/build-cli.cjs` ligados em todos: desconhecido,
  repetido ou sem valor é erro de uso **exit 2** antes de
  imprimir/escrever. Nenhum script desktop ignora argumento agora.
- **Prova:** vermelho confirmado antes na CLI real (acima);
  focados build-cli **9/9 verdes**, desktop **273/273 verdes**,
  CLI inválida saindo 2 nos nove casos e válida igual (`--strict`
  da demo segue exit 1 honesto); gate
  `--only=budget,smoke-producao` **VERDE** sobre o dist enxugado
  padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 137,4 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja **0/162 v1, 162 definitiva, 0 blocagem**, animais
  atuais **temporários** sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço ou
  App ID inventado; prova visual/FPS em GPU real segue
  `a-executar` no roteiro de hardware.

- **Resíduo da CLI desktop fechado de verdade:** o registro acima
  dizia "nenhum script desktop ignora argumento", mas
  `desktop/scripts/make-capsules.py` (Python, fora do
  `build-cli.cjs`) não lia argv — `--check` regenerava cápsulas e
  manifesto por cima com exit 0 (provado em cópia isolada). Agora
  qualquer argumento é erro de uso **exit 2** antes de importar o
  Pillow/escrever. Na mesma régua, `QA_SMOKE_PRODUCAO_DIST=""` no
  smoke de produção virava o `index.html` da fonte na raiz do
  repo; `parseQaPathEnv` (`scripts/qa-env.mjs`) reprova caminho
  explícito vazio/branco com exit 2.
- **Prova:** vermelho confirmado antes (acima); focados QA
  **24/24 verdes** (qa-env + qa-smoke-producao), build-cli
  **10/10 verdes**, desktop **274/274 verdes**, CLI real saindo 2
  nos dois casos; gate `--only=budget,smoke-producao` **VERDE**
  sobre o dist enxugado padrão assentado antes/depois (11:11 UTC,
  JS embarcado **1.358.010 B** dentro do teto de 1.850.000 B;
  smoke 103,8 s, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK". Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como
  arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.

- **Último script que escrevia com `includes` fechado:**
  `scripts/optimize-assets.mjs` lia
  `process.argv.includes("--check")` — `--chek` digitado errado
  **regenerava os GLBs de runtime em `public/`** com exit 0
  achando que só conferia (provado em cópia isolada: exterior e
  terreno regravados). Novo `parseQaFlagArgs` em
  `scripts/qa-env.mjs`: desconhecido, repetido e `--check` com
  `--force` são erro de uso **exit 2** antes de ler/gravar asset;
  `--check` válido segue só medindo. Nenhum script do repo que
  escreve em disco ignora argumento agora (fora `vendor/` e
  `concepts/`, que não são do produto).
- **Prova:** vermelho confirmado antes na cópia isolada (acima);
  focado qa-env **7/7 verdes** (teste novo trava o parsing e a
  ausência de `argv.includes`), CLI real saindo 2 nos três casos
  inválidos com GLB intacto (mtime) e `npm run assets:check`
  exit 0; desktop **274/274 verdes**; gate
  `--only=budget,smoke-producao` **VERDE** sobre o dist enxugado
  padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 121,6 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja **0/162 v1, 162 definitiva, 0 blocagem**, animais
  atuais **temporários** sem anúncio como arte final, externos
  só teste/referência, **0 adotados/embarcados**, sem data,
  preço ou App ID inventado; prova visual/FPS em GPU real segue
  `a-executar` no roteiro de hardware.
- **Suíte desktop sem falso verde de glob:** o passo desktop do
  gate, o verify do CI e `test`/`check` do `desktop/package.json`
  rodavam `node --test "desktop/tests/*.test.cjs"` — glob que não
  casa nada fecha **verde com 0 testes** (provado em diretório
  vazio, exit 0): renomear/mover `desktop/tests` apagaria
  press/loja/hardware da prova sem vermelho. Agora
  `discoverDesktopTestFiles` em `scripts/qa-gate.mjs` descobre os
  arquivos do topo de `desktop/tests`, zero descoberto reprova o
  passo (mesma régua do zero-arquivo do passo test) e o CI/scripts
  desktop chamam o gate `--only=desktop`.
- **Prova:** vermelho confirmado antes (2 testes novos em
  `scripts/qa-gate.test.mjs`); focado qa-gate **11/11 verdes**;
  gate `--only=desktop` **VERDE** (35 arquivos descobertos) e
  `npm test` em `desktop/` pelo mesmo caminho; desktop
  **274/274 verdes**; gate `--only=budget,smoke-producao`
  **VERDE** sobre o dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 99,5 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK". Press/loja **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.
- **Descoberta de testes com o alcance dos runners:** a regex do
  passo `test` do gate só via `.test.(ts|tsx|mjs|js)` — um
  `.spec.ts`/`.test.cjs`/`.test.jsx`/`.test.mts` rodava no
  `npm test`/CI (include padrão do vitest) mas nunca nas fatias
  do gate; e a descoberta desktop só via o topo de
  `desktop/tests`, pulando teste em subpasta. Provado em base
  temporária (6 arquivos raiz, descoberta achava 1; desktop em
  subpasta invisível). Agora `discoverTestFiles` usa
  `\.(test|spec)\.(c|m)?[jt]sx?$` e `discoverDesktopTestFiles`
  é recursiva, com atribuição de falha aceitando subcaminho.
- **Prova:** vermelho confirmado antes (acima); focado qa-gate
  **12/12 verdes** (teste novo de alcance raiz + subpasta
  desktop), desktop **274/274 verdes** (35 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B;
  smoke 112,2 s, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK". Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como
  arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.
- **Sintaxe desktop por descoberta:** o `npm run check` era uma
  cadeia manual de 69 `node --check` no `desktop/package.json` —
  `.cjs` novo fora da lista nunca tinha a sintaxe conferida
  (provado: arquivo novo quebrado, lista inteira exit 0). Novo
  `desktop/lib/check-syntax.cjs` + `scripts/check-syntax.cjs`
  descobrem recursivo (fora `tests` e saída gerada), zero
  descoberto reprova e argumento desconhecido é erro de uso
  exit 2; o `check` mantém ícones/Steam Input `--check`, gate
  desktop e `prepare-dist --dry-run`.
- **Prova:** vermelho confirmado antes (acima); focado
  check-syntax **4/4 verdes**, CLI real `--chek` exit 2 e válida
  "sintaxe desktop OK (70 arquivos .cjs)", desktop **278/278
  verdes** (36 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B;
  smoke 116,1 s, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK". Press/loja **0/162 v1, 162 definitiva, 0
  blocagem**, animais atuais **temporários** sem anúncio como
  arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.
- **Descoberta de testes na raiz inteira:** `discoverTestFiles`
  do gate só varria `src`/`scripts`, mas o include padrão do
  vitest é a raiz (só `desktop/**` excluído) — teste em
  `concepts`/`docs`/`vendor`/raiz rodava no `npm test`/CI e
  nunca nas fatias do gate (provado: 10 arquivos, descoberta
  achava 6). Agora varre a raiz fora `desktop`/`dist`/
  `node_modules`/ocultos (scratch `.tmp-*` das lanes não é
  suíte); hoje são 128 arquivos, nenhum fora de `src`/`scripts`.
  Vermelho confirmado antes; focado qa-gate **12/12 verdes**,
  desktop **278/278 verdes** (36 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B;
  smoke 112,1 s, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK". Press/loja seguem **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.
- **Integridade do pacote desktop:** o `prepare-dist` copiava o
  dist que estivesse em disco conferindo só o chunk ArcaPage —
  dist sem enxugar (diagnóstico, acima do teto), referência
  quebrada no index ou GLB velho divergente do `public/` entrava
  no pacote com exit 0 e o erro só aparecia no jogo empacotado.
  Novo `distProblems` em `desktop/scripts/prepare-dist.cjs`,
  mesma régua do qa-budget sobre o que entra no pacote:
  referências locais do index existem no pacote, JS embarcado
  dentro do teto aprovado (chunk vazio/sem JS reprova) e GLB
  idêntico por SHA-256 ao par em `public/`; valida antes de
  copiar e também no `--dry-run` (que o `check` desktop roda).
  Vermelho confirmado antes; focado prepare-dist **7/7 verdes**,
  desktop **285/285 verdes** (37 arquivos), dry-run real
  full/demo exit 0 e gate `--only=desktop,budget,smoke-producao`
  **VERDE** sobre o dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 121,6 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK". Press/loja seguem **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.
- **Definição única de JS embarcado:** o qa-budget só contava
  `assets/*.js`, enquanto prepare-dist/build-budget/
  system-requirements contavam todo `.js` do dist — JS na raiz
  (ex.: arquivo de `public/` copiado verbatim) ou `.mjs` aninhado
  embarcava no pacote sem contar no teto, com ORÇAMENTO OK; e
  `App-*.js` fora de `assets/` era excluído do orçamento mas
  entrava no pacote. Agora `distJsChunks` em
  `scripts/qa-budget.mjs` conta todo `.js`/`.mjs` do dist menos
  só o laboratório excluído do pacote (`assets/App-*.js`), e
  prepare-dist/build-budget/system-requirements contam `.mjs`
  igual. Vermelho confirmado antes; focados qa-budget **6/6
  verdes** e desktop prepare/budget/requisitos **19/19 verdes**,
  orçamento real inalterado (JS embarcado **1.358.010 B** dentro
  do teto de 1.850.000 B), dry-run full/demo exit 0 e gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC; smoke
  190,0 s sob carga, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK". Press/loja seguem **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.
- **STEAM_APP_ID declarado inválido:** `initSteam` lia
  `Number(process.env.STEAM_APP_ID || 0)` direto — `abc` virava NaN
  com o motivo mentiroso "não definido", e `480.9`/`-5`/`0x1e0`/
  `1e3`/acima de uint32 tentavam inicializar app errado no binding.
  Novo `parseSteamAppId` em `desktop/steam/steam.cjs`: ausente/vazio
  segue no-op honesto ("não definido"); declarado tem de ser o
  inteiro decimal canônico 1–4294967295, senão motivo próprio
  "STEAM_APP_ID inválido" sem carregar o `steamworks.js` (480 segue
  só a prova Spacewar citada, nenhum App ID do produto inventado).
  Vermelho confirmado antes (CLI real + teste novo); focados steam
  **2/2 verdes**, desktop **287/287 verdes** (37 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 132,6 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.
- **Teste sem teste executado não fecha verde:** o gate conferia
  arquivo descoberto, mas não teste executado — `.test.cjs` vazio
  vira pseudo-teste com o nome do caminho e `node --test` sai 0
  com "pass 1" (provado 2026-12-16), arquivo só com skip some na
  suíte verde e fatia vitest só com skip também sai 0: esvaziar
  press/loja/hardware fecharia o gate sem prova. Desktop agora
  roda com `--test-reporter=junit` (atribui teste ao arquivo) e
  `desktopTestProblems`/`shardReportProblems` em
  `scripts/qa-gate.mjs` derrubam o passo mesmo com exit 0 se algum
  arquivo descoberto não tiver ≥1 teste passado, se o resumo/
  relatório estiver ilegível ou se nada passar. Vermelho confirmado
  antes; focado qa-gate **13/13 verdes**, desktop **287/287
  verdes** (37 arquivos), fatia real do gate verde e gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 120,5 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.
- **GLB de runtime fora das aspas duplas não some do orçamento:**
  `runtimeAssetUrls` em `scripts/qa-budget.mjs` só via
  `"/assets/...glb"` — trocar um GLB p/ aspas simples/template o
  tirava em silêncio do orçamento e da conferência de hash do dist
  (provado 2026-12-16: 3 GLBs, captura achava 2), ORÇAMENTO OK
  sobre asset que a cena carrega e ninguém mediu. Novo
  `parseRuntimeAssetUrls`: qualquer aspa entra; string com `.glb`
  fora do contrato `/assets/...glb` (relativo, query, interpolação)
  é erro nomeado. Vermelho confirmado antes; focado qa-budget
  **7/7 verdes**, orçamento real inalterado (3 GLBs, 5,69 MiB, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC; smoke 195,5 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.
- Edição declarada inválida fecha restritiva: `demoo` em
  `ARCA_EDITION`/`build-info.json`/manifest caía em "full" (3
  pavimentos, ano, conquistas) — typo vazaria o jogo completo pelo
  app da demo. Ausente segue "full" (dev); declarado fora de
  full/demo vira "demo" com `declaredInvalid`/`declaredEdition`,
  log no shell e título "— Demo". Focado edition **5/5 verdes**,
  desktop **287/287 verdes** (37 arquivos), gate
  desktop+budget+smoke-producao **VERDE** no dist assentado
  (11:11 UTC, JS **1.358.010 B** < teto **1.850.000 B**, smoke
  81,0 s, 0 erros de console). Press/loja seguem **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado; prova
  visual/FPS em GPU real segue `a-executar` no roteiro de hardware.
- Vazamento p/ o asar fechado: readiness só varria `app-dist` e o
  walk do depot pronto só vê `resources/app.asar` opaco — um
  `steam_appid.txt` largado em `desktop/steam/` p/ teste local (ou
  DLL do SDK em `lib/`) embarcaria no asar pelos `files` do
  electron-builder com readiness dizendo OK (provado 2026-12-16 em
  cópia isolada). Nova guarda compartilhada
  `desktop/lib/depot-guard.cjs`: fonte do pacote derivada dos
  próprios `build.files` do `desktop/package.json` (padrão fora de
  arquivo/`pasta/**` é erro nomeado, nunca varredura parcial),
  ligada em launch/demo readiness e antes de qualquer passo do
  build Windows/demo (exit 1 nomeando). Focado depot-guard **4/4
  verdes**, desktop **291/291 verdes** (38 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 193,1 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

- 2026-12-16 (Agente 4): vazamento de credencial no log fechado —
  `sanitize` (`desktop/lib/diagnostics.cjs`) mascarava só a palavra
  Bearer em `Authorization: Bearer <token>` e o token ficava inteiro
  no `arca.log` que o jogador anexa ao suporte; `{"token": "x"}`
  citado, `api_key`, cookie/session, UNC `\\servidor\usuario` e
  `C:/Users/...` também passavam. Esquema Bearer/Basic mascara antes
  do par chave=valor, que agora aceita chave/valor citados. Prova:
  vermelho confirmado antes (token visível na saída), teste novo em
  `desktop/tests/diagnostics-version.test.cjs`; focados
  diagnóstico+privacidade **16/16 verdes**, desktop **292/292
  verdes** (38 arquivos), gate `--only=desktop,budget,smoke-producao`
  **VERDE** sobre o dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 133,7 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK". Press/loja seguem **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado; prova
  visual/FPS em GPU real segue `a-executar` no roteiro de hardware.

- 2026-12-16 (Agente 4): teto anti-downgrade do save valia só p/
  o primeiro slot do contêiner — `extractSaveSummary`
  (`desktop/lib/save-sync.cjs`) parava no primeiro gameplay
  legível, então um slot futuro em segundo (ex.: o ativo com
  `saveVersion` 99 e o primeiro com 1) gerava plano "nenhuma" e a
  build velha sobrescrevia o contêiner inteiro, destruindo a
  partida futura. Agora a versão que conta é a maior entre todos
  os slots. Vermelho confirmado antes (versão 99 no 2º slot,
  plano "nenhuma"); testes novos em
  `desktop/tests/save-sync.test.cjs` (resumo/plano e
  inspect+recusa de gravação de ponta a ponta); focado save-sync
  **9/9 verdes**, desktop **293/293 verdes** (38 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 120,9 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

- 2026-12-16 (Agente 4): teto de tamanho do save valia só na
  escrita — principal acima de 16 MiB vindo da pasta do Auto-Cloud
  (sync corrompido/adulterado) era carregado, parseado e aceito
  como save válido, sem cair p/ o `.bak`. Novo `readBoundedText`
  (`desktop/lib/saves.cjs`) aplica o mesmo teto em toda leitura
  (principal, `.bak`, backups locais, meta sincronizado a 64 KiB);
  acima do teto conta como corrompido e o inspect oferece o `.bak`
  como candidato. Escrita recusa acima do teto antes do parse e
  não copia gigante p/ cima do `.bak` bom. Vermelho confirmado
  antes (leitura devolvendo 16.777.237 B, inspect "legado");
  testes novos em `desktop/tests/window-saves.test.cjs` e
  `desktop/tests/save-sync.test.cjs`, focados **20/20 verdes**,
  desktop **295/295 verdes** (38 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 142,2 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

- 2026-12-16 (Agente 4): contratos dos GLBs de runtime só eram
  conferidos por `npm run assets:check` manual — gate e CI
  fechavam verdes sem provar nó da porta, nomes andáveis da
  colisão, recintos legados nem teto de draw calls do join
  (budget mede tamanho/primitivas; smoke abre a cena; nenhum
  prova esses contratos). Novo passo obrigatório `assets` no
  `scripts/qa-gate.mjs` (optimize-assets `--check`, falha
  atribuída ao GLB em `public/`) e no job verify do CI pelo
  gate. Vermelho confirmado antes (`--only=assets` recusado
  como passo desconhecido, CI sem assets:check); focado
  qa-gate **14/14 verdes**, desktop **295/295 verdes**
  (38 arquivos) e gate `--only=assets,desktop,budget,smoke-producao`
  **VERDE** sobre o dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; assets 6,6 s, smoke 69,3 s, novo jogo, 0 erros
  de console) — "GATE DE INTEGRAÇÃO OK". Press/loja seguem
  **0/162 v1, 162 definitiva, 0 blocagem**, animais atuais
  **temporários** sem anúncio como arte final, externos só
  teste/referência, **0 adotados/embarcados**, sem data, preço
  ou App ID inventado; prova visual/FPS em GPU real segue
  `a-executar` no roteiro de hardware.

- 2026-12-16 (Agente 4): sintaxe desktop só era conferida no
  `npm run check` manual — main.cjs/preload.cjs e os impressores
  de `desktop/scripts/` nenhum teste carrega, então sintaxe
  quebrada neles fechava gate e CI verdes com o jogo sem boot.
  A suíte desktop agora confere a raiz real
  (`desktop/tests/check-syntax.test.cjs`, compilação em processo
  com wrapper CommonJS em `desktop/lib/check-syntax.cjs`, sem
  spawn por arquivo). Vermelho confirmado antes em cópia isolada
  (main.cjs quebrado, focado antigo 4/4 verde, `node --check`
  exit 1; com o teste novo, exit 1 nomeando main.cjs); focado
  **6/6 verdes**, desktop **297/297 verdes** (38 arquivos), gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 89,7 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
  Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

- 2026-12-16 (Agente 4): o verify do CI rodava `npm test` cru,
  fora da régua do gate — arquivo só com skip/todo (ou
  esvaziado) sai 0 no vitest e o CI fechava verde sem executar
  aquela suíte; a exigência de ≥1 teste passado por arquivo
  descoberto valia só nas fatias do gate. Novo
  `scripts/qa-test-report.mjs` confere o relatório JSON do
  vitest paralelo do CI com a mesma régua
  (`discoverTestFiles` + `shardReportProblems`), CLI estrita
  (sem caminho/repetido/flag = erro de uso exit 2). Vermelho
  confirmado antes (sonda isolada skip-only + um ok, vitest
  exit 0); focado qa-test-report **6/6 verdes**, CLI inválida
  saindo 2, desktop **297/297 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B;
  smoke 180,0 s, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK". Press/loja seguem **0/162 v1, 162 definitiva,
  0 blocagem**, animais atuais **temporários** sem anúncio como
  arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.

- 2026-12-16 (Agente 4): vazamento da demo fechado no parse do
  build-info — edição declarada não-string (`{"edition":123}`,
  `true`, `{}`, `["demo"]`) era descartada por
  `parseBuildInfoFile` em `desktop/lib/version.cjs` e
  `editionInfo` caía em **full**, furando a regra restritiva de
  `desktop/lib/edition.cjs` que só valia p/ string inválida
  ("demoo"). Agora declaração não-string vira a declaração
  serializada, marcada inválida e fechando demo (conquista
  desligada); `null`/ausente segue ausência. Vermelho
  confirmado antes (123/true/{}/["demo"] -> {} -> full);
  focado edition+diagnostics-version **16/16 verdes**, desktop
  **297/297 verdes** (38 arquivos, reverde após o registro) e
  gate `--only=desktop,budget,smoke-producao` **VERDE** sobre o
  dist enxugado padrão assentado antes/depois (11:11 UTC, JS
  embarcado **1.358.010 B** dentro do teto de 1.850.000 B;
  smoke 221,8 s sob carga, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK". Press/loja seguem **0/162 v1, 162
  definitiva, 0 blocagem**, animais atuais **temporários** sem
  anúncio como arte final, externos só teste/referência, **0
  adotados/embarcados**, sem data, preço ou App ID inventado;
  prova visual/FPS em GPU real segue `a-executar` no roteiro de
  hardware.

## Registro Agente 4 — settings podre cai p/ o padrão (2026-12-16)

- **Falso estado fechado:** `clampInt`/`clampNumber` de
  `desktop/lib/window-settings.cjs` e `desktop/lib/input-settings.cjs`
  liam com `Number(...)` direto — `null`/`""`/`true`/`[]` viravam
  0/0/1/0, então settings podre abria janela 800x450 em (0,1) e
  câmera com sensibilidade/deadzone no mínimo, em vez do padrão
  (1600x900 centralizada, sensibilidade 1, deadzone 0,18). Agora
  só `typeof number` finito vale; posição e `displayId` não-número
  viram `null` (centraliza / monitor primário), sem persistir lixo.
- **Prova:** vermelho confirmado antes (800 !== 1600; câmera no
  mínimo); focados janela+input **19/19 verdes**, desktop
  **298/298 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** sobre o dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 122,7 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — binding podre não vira válido na ponte IPC (2026-12-16)

- A ponte `input:set-binding` coagia antes da lib: `Number("")`/
  `Number([])` são 0 e `String(["KeyF"])` é `"KeyF"`, então valor
  podre do renderer virava binding válido aplicado e persistido;
  nome de set/ação em array montava a chave certa por template e
  `resetBindings` com set `""` caía no "limpa tudo". Agora a ponte
  repassa como veio, a lib exige string de verdade p/ set/ação e
  set/ação declarados mas podres no reset são no-op (só `undefined`
  é ausência). Vermelho confirmado antes (botão 0 e `KeyF`
  aplicados; reset `""` apagando tudo).
- Prova: focado input-settings **9/9 verdes** (teste novo + guarda
  de fonte da ponte), desktop **299/299 verdes** (38 arquivos) e
  gate `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 154,8 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — slot podre não grava/apaga save na ponte IPC (2026-12-16)

- Restava coerção `String(...)` na ponte de save/conquista/stat/set:
  `String(["slot1"])` é `"slot1"` e `String(null)` é `"null"`, então
  valor podre do renderer gravava/apagava save real e criava slot
  `"null"`, furando o `assertSlot` da lib, que exige string de
  verdade (vermelho provado: write/delete com slot em array e slot
  `null` persistindo). Agora ponte e wrappers repassam como veio —
  quem valida tipo é a lib (`assertSlot`/`Set.has`), mesma régua do
  `input:set-binding` — e `setStat` só aceita número finito
  (`Number(true)`/`Number([7])` gravariam stat errada na Steam).
- Prova: teste novo em `desktop/tests/desktop.test.cjs` (slot podre
  recusado, save real intacto, guarda de fonte da ponte), desktop
  **300/300 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist enxugado
  padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 253,9 s sob
  carga, novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — retorno podre do ISteamInput não aperta/deflete (2026-12-16)

- A ponte ISteamInput coagia o retorno do backend:
  `Boolean("false")` é true e `Number(true)`/`Number("0.5")` são
  1/0,5, então retorno podre do binding virava botão apertado
  (com borda `pressed`) e analógico defletido sem ninguém tocar
  no controle; glifo em array (`String(["A"])`) ainda fingia
  glifo oficial do Steam Input (vermelho provado antes). Agora
  só boolean/número finito de verdade vale em
  `desktop/steam/input-bridge.cjs` — o resto é neutro — e glifo
  oficial exige string, senão cai p/ a tabela das definições.
- Prova: teste novo em `desktop/tests/achievements-input.test.cjs`,
  desktop **301/301 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist enxugado
  padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 152,8 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — edição em array no manifest não abre full (2026-12-16)

- A regra restritiva da edição valia p/ string inválida e p/
  não-string no build-info, mas `declaredEditionValue` em
  `desktop/lib/edition.cjs` ainda coagia com `String(...)`:
  `String(["full"])` é `"full"`, e o build-manifest é lido do
  JSON sem filtro em `desktop/main.cjs` — `{"edition":["full"]}`
  abria o jogo completo como declaração válida, sem
  `declaredInvalid` (vermelho provado antes). Agora só string de
  verdade declara; não-string serializa, marca inválido e fecha
  demo, igual ao build-info em `desktop/lib/version.cjs`.
- Prova: asserções novas em `desktop/tests/edition.test.cjs`
  (focado **5/5 verdes**), desktop reverde pelo gate (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 265,9 s sob carga, novo jogo, 0 erros de
  console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — ID SteamPipe impossível não gera VDF (2026-12-16)

- `assertRealId` em `desktop/lib/steampipe-templates.cjs` aceitava
  qualquer sequência de dígitos: `--app-id 4294967296
  --depot-id 99999999999999999999` gerava os VDFs com exit 0,
  template "pronto" p/ ID impossível (AppId_t/DepotId_t são
  uint32) que só quebraria no steamcmd; e `String(["123"])`
  coagia array p/ ID válido (vermelho provado na CLI antes).
  Agora só inteiro decimal canônico 1–4294967295 declara ID
  real, mesma régua do `parseSteamAppId` em `steam/steam.cjs`,
  sem coerção de array/boolean.
- Prova: asserções novas em `desktop/tests/owner-demo.test.cjs`
  (focado **4/4 verdes**), CLI inválida exit 1 nomeando o App ID
  e válida exit 0, desktop **301/301 verdes** (38 arquivos) e
  gate `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 199,9 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — lixo de sync não derruba a listagem de saves (2026-12-16)

- `list()` em `desktop/lib/saves.cjs` fazia `statSync` sem
  proteção em cada `<slot>.json` da pasta sincronizada pelo
  Auto-Cloud: symlink pendurado (alvo sumiu no sync), diretório
  com nome de slot ou arquivo que some entre o `readdir` e o
  `stat` lançava ENOENT e a tela de slots perdia TODOS os saves
  por causa de um lixo (vermelho provado antes). Agora entrada
  que não é arquivo de verdade é pulada, e `hasBackup` exige
  `.bak` arquivo, não só existência.
- Prova: teste novo em `desktop/tests/window-saves.test.cjs`,
  focados window-saves+save-sync **22/22 verdes**, desktop
  **302/302 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 162,1 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — câmera podre no merge não reseta ajuste (2026-12-16)

- `mergeInputSettings` em `desktop/lib/input-settings.cjs`
  espalhava a câmera parcial e a normalize caía no PADRÃO sem
  reportar: campo podre resetava sensibilidade 1,8 -> 1,
  desligava inversão e resetava deadzone, com `rejected` vazio —
  e o main persistia o reset (vermelho provado antes). Agora
  campo presente mas podre mantém o ajuste vigente e entra em
  `rejected`; container declarado podre (parcial/câmera/bindings
  não-objeto) e campo de câmera desconhecido também são
  recusados e reportados. Número válido fora da faixa segue
  clampado, ausência segue no-op.
- Prova: teste novo em `desktop/tests/input-settings.test.cjs`,
  focado input-settings **10/10 verdes**, desktop **303/303
  verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 95,1 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — janela parcial podre não reseta nem recria (2026-12-16)

- A ponte `window:set-settings` fazia spread cru do parcial +
  normalize, que cai no PADRÃO sem reportar: modo podre virava
  borderless (recria a janela e recarrega o jogo), tamanho podre
  resetava p/ 1600 e posição podre recentralizava — e o main
  persistia o reset (vermelho provado antes). Novo
  `mergeWindowSettings` em `desktop/lib/window-settings.cjs`,
  mesma régua do `mergeInputSettings`: campo presente mas podre
  mantém o vigente e volta em `rejected`; container declarado
  podre e campo desconhecido também são recusados; número válido
  fora da faixa segue clampado e `null` explícito em
  x/y/displayId recentraliza/primário.
- Prova: teste novo em `desktop/tests/window-saves.test.cjs`
  (focado **13/13 verdes**, inclusive guarda de fonte da ponte),
  desktop **304/304 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado antes/depois (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 126,5 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — estado podre não captura o cursor (2026-12-16)

- `shouldCaptureCursor` em `desktop/lib/window-settings.cjs`
  coagia o estado vindo do renderer pela ponte IPC
  (`window:request-cursor-capture`) com `Boolean(...)`:
  `playing:"false"`/`playing:[]` autorizavam capturar o cursor
  fora de gameplay (vermelho provado antes), mesma classe do
  `Boolean("false")` da ponte ISteamInput. Agora só boolean de
  verdade vale: `playing`/`focused` precisam ser `true` e
  `menuOpen` precisa ser `false` declarado — valor podre bloqueia.
- Prova: asserções novas em `desktop/tests/window-saves.test.cjs`
  (focado **13/13 verdes**), desktop **304/304 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 104,0 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — log sem IPv6, sobrenome nem JWT solto (2026-12-16)

- `sanitize` em `desktop/lib/diagnostics.cjs` só conhecia IPv4 e
  nome de usuário sem espaço: IPv6 inteiro (inclusive bracketed
  com zona e cauda `::ffff:`), o sobrenome de
  `C:\Users\Joao Silva\...` (idem `/home/...` e UNC), JWT fora de
  chave=valor e `private_key=`/`credential=` ficavam no
  `arca.log` que o jogador anexa ao suporte, contra a promessa de
  log sem IP/dados pessoais (vermelho provado antes). Agora IPv6
  mascara antes do IPv4 (hora e MAC seguem legíveis), o segmento
  de usuário até o próximo separador é o nome inteiro e JWT solto
  vira `<oculto>`.
- Prova: teste novo em `desktop/tests/diagnostics-version.test.cjs`
  (focado **12/12 verdes**), desktop **305/305 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 241,8 s sob carga, novo jogo, 0 erros de
  console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — log sem credencial em URL, Token/Digest nem SteamID legado (2026-12-16)

- `sanitize` em `desktop/lib/diagnostics.cjs` deixava vazar no
  `arca.log` de suporte: o usuário da credencial embutida em URL
  (`https://joao.silva:senha@api...` — o regex de e-mail mascarava
  só a senha), o valor dos esquemas `Authorization: Token ...` e
  `Digest username=..., response=...` (o par genérico mascarava só
  a palavra do esquema, mesma classe do Bearer) e o SteamID legado
  `STEAM_0:1:...` (vermelho provado antes). Agora userinfo da URL
  vira `<oculto>@` com host legível, Token/Digest mascaram o valor
  e o SteamID legado vira `<steamid>`.
- Prova: teste novo em `desktop/tests/diagnostics-version.test.cjs`
  (focado **13/13 verdes**), desktop **306/306 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 155,1 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — log sem assinatura de URL assinada nem cookie além do primeiro (2026-12-16)

- `sanitize` em `desktop/lib/diagnostics.cjs` deixava vazar no
  `arca.log` de suporte a assinatura de URL assinada de
  CDN/storage (`X-Amz-Signature`, `X-Goog-Signature`, `sig`,
  `signature`) e `code`/`key` de query (OAuth/API), que autorizam
  sozinhos — só token/secret eram chaves conhecidas. No header
  `Cookie`, o par genérico mascarava só o primeiro cookie e os
  seguintes (`remember_me`, `pref`) vazavam (vermelho provado
  antes). Agora query de assinatura/code/key vira `<oculto>` e o
  header Cookie/Set-Cookie inteiro é mascarado; parâmetro comum,
  `expires` e `code=` de erro fora de query seguem legíveis.
- Prova: teste novo em `desktop/tests/diagnostics-version.test.cjs`
  (focado **14/14 verdes**), desktop **307/307 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 135,4 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — log sem valor de Authorization em esquema não listado (2026-12-16)

- `sanitize` em `desktop/lib/diagnostics.cjs` só mascarava o valor
  dos esquemas listados (Bearer/Basic/Token/Digest); esquema fora
  da lista — `ApiKey`, `AWS4-HMAC-SHA256`, `Negotiate`, `OAuth` —
  caía no par genérico, que mascarava só o nome do esquema e
  deixava a credencial inteira no `arca.log` de suporte (inclusive
  `Credential`/`Signature` do AWS e `oauth_signature` citado;
  vermelho provado antes). Agora, no header `Authorization`/
  `Proxy-Authorization`, o valor inteiro depois do esquema é
  mascarado seja qual for o esquema — até o fim da linha no header
  solto, até a aspa no valor citado (JSON vizinho preservado) — e
  o esquema segue legível p/ suporte.
- Prova: teste novo em `desktop/tests/diagnostics-version.test.cjs`
  (focado **15/15 verdes**), desktop **308/308 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 203,7 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — log sem SteamID3 nem perfil com vanity (2026-12-16)

- `sanitize` em `desktop/lib/diagnostics.cjs` mascarava SteamID64
  e legado, mas o SteamID3 (`[U:1:...]` jogador, `[g:1:...]` clã)
  e a URL de perfil com vanity (`steamcommunity.com/id/<nome>`)
  identificam a pessoa do mesmo jeito e ficavam inteiros no
  `arca.log` de suporte (vermelho provado antes). Agora ambos
  viram `<steamid>`, com host/rota legíveis p/ suporte.
- Prova: teste novo em `desktop/tests/diagnostics-version.test.cjs`
  (focado **16/16 verdes**), desktop **309/309 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 163,2 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — canal/versão/sha só string declara (2026-12-16)

- `resolveBuildInfo`/`resolveChannel` em `desktop/lib/version.cjs`
  coagiam com `String(...)`: `String(["release"])` é `"release"`,
  `String(["9.9.9"])` é versão e `String(["abcdef1"])` é sha —
  valor podre (ex.: `version` em array no `package.json`) fazia
  build de teste se passar por lançamento público no
  título/about/log, furando a promessa de que `release` só vem
  declarado (vermelho provado antes). Agora só string de verdade
  declara canal, versão e sha; o resto cai em beta/dev, `0.0.0`
  e sem sha, mesma régua de edition/steampipe-templates.
- Prova: teste novo em `desktop/tests/diagnostics-version.test.cjs`
  (focado **17/17 verdes**), desktop **310/310 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 137,2 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — escrita atômica sem .tmp na falha (2026-12-16)

- `atomicWriteFile` em `desktop/lib/saves.cjs` só limpava o
  temporário no sucesso: falha no write/fsync (disco cheio) ou no
  rename (sync trocou o arquivo do slot por diretório) deixava o
  `.tmp` na pasta sincronizada pelo Auto-Cloud, um lixo novo a cada
  autosave falho, contra a promessa de "sem `.tmp` sobrando"
  (vermelho provado antes). Agora qualquer falha remove o
  temporário e relança o erro; `writeSync` parcial repete até o
  conteúdo inteiro estar gravado.
- Prova: teste novo em `desktop/tests/window-saves.test.cjs`
  (focado **14/14 verdes**), desktop **311/311 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 127,9 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — guarda do depot não pula diretório nem symlink (2026-12-16)

- Falso verde fechado em `desktop/lib/depot-guard.cjs`: padrão
  literal de `build.files` apontando p/ diretório (`"steam"` sem
  `/**`) entrava como um nome só e o conteúdo nunca era varrido —
  `steam/steam_appid.txt` + `steam_api64.dll` dentro dele passavam
  com a guarda dizendo limpo (vermelho provado antes), contra o
  contrato de que padrão fora de "arquivo"/"pasta/**" é erro
  nomeado. Agora literal-diretório é erro nomeado igual ao glob
  não entendido; literal ausente segue pulado (pode ser gerado
  antes do empacotamento). Symlink de diretório dentro de
  `pasta/**` também escondia o conteúdo do walk (Dirent não é
  diretório): agora o walk segue o link com guarda de ciclo, e
  link pendurado segue nomeado pelo nome.
- Prova: testes novos em `desktop/tests/depot-guard.test.cjs`
  (focado **6/6 verdes**), desktop **313/313 verdes** (38
  arquivos) e gate `--only=desktop,budget,smoke-producao`
  **VERDE** no dist enxugado padrão assentado antes/depois
  (11:11 UTC, JS embarcado **1.358.010 B** dentro do teto de
  1.850.000 B; smoke 100,4 s, novo jogo, 0 erros de console) —
  "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — sidecar de backup podre não derruba save (2026-12-16)

- Crash fechado em `desktop/lib/save-sync.cjs`: sidecar de backup
  local com JSON válido mas não-objeto (`null`) fazia
  `sidecar.savedAt` lançar TypeError e `listBackups` caía inteiro
  — snapshot do autosave e candidatos do `inspect` junto — por
  causa de um lixo local (vermelho provado antes). Agora só objeto
  de verdade é sidecar; campo podre também não vira ordem/rótulo
  falso: `seq` só inteiro finito >= 0 (`1e999` é Infinity e
  envenenava a rotação), `savedAt`/`reason` só string.
- Prova: teste novo em `desktop/tests/save-sync.test.cjs`,
  focados save-sync+window-saves **25/25 verdes**, desktop
  **314/314 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 206,1 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Estado do controle sem texto vencido (2026-12-16)

- O cabeçalho de `desktop/steam/input-actions.cjs` ainda dizia que
  a UI lia gamepad só p/ menus, que o gameplay era WASD+mouse e que
  a ponte ISteamInput não existia — tudo vencido: gamepad lê menus,
  gameplay e atalhos de painel/categoria, e a ponte existe em
  `desktop/steam/input-bridge.cjs`, ligada no main. A declaração de
  acessibilidade repetia "nem toda ação está ligada ao gamepad"
  como motivo do controle parcial; o motivo honesto é falta de
  prova em hardware (controle/Deck reais, layout oficial), e é esse
  que ficou nas duas fontes, com guardas de teste contra o texto
  vencido voltar. Controle segue **parcial**, sem selo.
- Prova: guardas novas em `desktop/tests/steam-input.test.cjs` e
  `desktop/tests/accessibility-store.test.cjs`, desktop
  **315/315 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 170,8 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — appVersion podre não pula snapshot (2026-12-16)

- Falso estado fechado em `desktop/lib/save-sync.cjs`:
  `compareVersions` coagia com `String(...)`/`parseInt`, então
  `appVersion` podre no sidecar sincronizado pelo Auto-Cloud
  (`["9.9.9"]`, `9`, `"9.9.9junk"`, `"v9.9.9"`) lia como versão
  futura e o plano de migração pulava o snapshot pré-migração com
  ação "nenhuma" (vermelho provado antes). Agora só versão
  canônica `x.y.z` declara; lixo vira 0.0.0 e fotografa antes,
  pré-lançamento é anterior ao mesmo núcleo e `fromAppVersion`
  podre não vira rótulo. Mesma régua de `version.cjs`/`edition.cjs`.
- Prova: asserções novas em `desktop/tests/save-sync.test.cjs`,
  desktop **315/315 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 91,2 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — merge de input não finge aplicado (2026-12-16)

- Falso estado fechado em `mergeInputSettings`
  (`desktop/lib/input-settings.cjs`): campo de topo desconhecido
  (`camer` com typo) e campo de binding desconhecido (`keybord`)
  sumiam com `rejected` vazio, fingindo que o parcial aplicou; e
  chave malformada `Gameplay/Help/Extra` caía no `split("/")` e
  remapeava Help como se fosse a chave certa (vermelho provado
  antes). Agora parcial só declara `camera`/`bindings`, binding
  só aceita chave exata `Set/Ação` com objeto não-vazio e campos
  `keyboard`/`gamepadButton` — o resto é recusado e reportado,
  mesma régua do campo de câmera desconhecido e do
  `mergeWindowSettings`. Parcial válido segue aplicando.
- Prova: asserções novas em
  `desktop/tests/input-settings.test.cjs` (focado **10/10
  verdes**), desktop **315/315 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 138,2 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — atalho podre não fecha o jogo (2026-12-16)

- Falso estado fechado em `shortcutAction`
  (`desktop/lib/window-settings.cjs`): `String(["q"])` é `"q"` e
  `control:"false"`/`alt:[]` são truthy, então entrada podre
  devolvia `quit`/`toggle-fullscreen`/`block` sem tecla de
  verdade (vermelho provado antes). Agora só string de verdade é
  tecla e só `true` de verdade é modificador/fullscreen, mesma
  régua do `shouldCaptureCursor`. Atalho real intacto.
- Prova: asserções novas em
  `desktop/tests/window-saves.test.cjs` (focado **14/14
  verdes**), desktop **315/315 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 165,2 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — chave herdada do protótipo não declara nada (2026-12-16)

- Falso estado fechado: lookup em objeto literal aceitava chave
  herdada do protótipo como declaração. Em `parseFlags`
  (`desktop/lib/build-cli.cjs`), argumento `constructor`/
  `toString`/`__proto__` era aceito em silêncio — prepare-dist
  rodava full e build-windows build real sem erro de uso; em
  `parseCaptureArgs` (`desktop/lib/capture-config.cjs`) o modo
  virava a função `Object` e a captura inteira rodava por cima
  das anteriores; `glyphFor` (`desktop/steam/input-bridge.cjs`)
  devolvia função como glifo das definições p/ device
  `constructor`; e o parser VDF (`desktop/lib/vdf.cjs`) tratava
  `constructor` único como duplicata `[função Object, valor]` e
  perdia a chave `__proto__` (trocava o protótipo). Vermelho
  provado antes nos quatro. Agora só chave própria declara
  flag/modo/duplicata (`Object.hasOwn`, `__proto__` via
  `defineProperty`) e glifo da tabela só string de verdade.
- Prova: teste novo em `desktop/tests/build-cli.test.cjs` e
  `desktop/tests/steam-input.test.cjs`, asserções novas em
  `desktop/tests/capture-config.test.cjs` e
  `desktop/tests/achievements-input.test.cjs`; desktop
  **317/317 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 82,3 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — protótipo não declara status do Deck, rótulo nem mensagem (2026-12-16)

- Falso estado fechado, resto da classe anterior:
  `deckChecklistSummary` (`desktop/lib/deck-checklist.cjs`)
  validava com `in` — status/categoria `constructor`/`toString`/
  `__proto__` passavam por herança e sumiam da contagem (ou
  viravam `"function Object()...1"`), e `["parcial"]` coagia p/
  a chave certa; `keyboardLabel`
  (`desktop/lib/input-settings.cjs`) devolvia função do
  protótipo como rótulo p/ `constructor` e aceitava
  `["Escape"]`; `rendererGoneMessage`
  (`desktop/lib/diagnostics.cjs`) devolvia função como mensagem
  de erro p/ `constructor`. Vermelho provado antes nos três.
  Agora status/categoria só os declarados (`includes`, igualdade
  estrita), rótulo só string com chave própria/prefixo e motivo
  só chave própria da tabela, senão a mensagem genérica.
- Prova: testes novos em `desktop/tests/deck-checklist.test.cjs`
  e `desktop/tests/input-settings.test.cjs`, asserções novas em
  `desktop/tests/diagnostics-version.test.cjs` (focados
  **33/33 verdes**); desktop **319/319 verdes** (38 arquivos) e
  gate `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 86,2 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — recusa da Steam não vira conquista/stat gravado (2026-12-16)

- Falso estado fechado: `unlockAchievement`/`setStat`
  (`desktop/steam/steam.cjs`) ignoravam o boolean do
  `steamworks.js` e devolviam `true` sempre que a chamada não
  lançava — recusa da Steam (nome fora do portal, stats ainda não
  recebidos) virava desbloqueio/stat gravado p/ o renderer. Pior:
  `setInt` sozinho só muda o valor local e a ponte nunca chamava
  `stats.store()`, então a estatística nem era enviada. Vermelho
  provado antes com backend falso (`activate` devolvendo `false`
  e a ponte respondendo `true`). Agora só `true` de verdade é
  aceite: conquista exige `activate(...) === true`; stat exige
  `setInt(...) === true` e depois `store() === true`, sem tentar
  gravar quando o `setInt` é recusado. A inicialização também
  limpa o cliente anterior quando o App ID some/é inválido ou o
  binding não carrega, p/ status inativo não conviver com cliente
  velho ativo.
- Prova: teste novo em `desktop/tests/desktop.test.cjs`
  (focado **10/10 verdes** no arquivo), desktop **320/320
  verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 263,3 s
  sob carga, novo jogo, 0 erros de console) — "GATE DE
  INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — init sem cliente não finge Steam ativa (2026-12-16)

- Falso estado fechado: `initSteam` (`desktop/steam/steam.cjs`)
  aceitava qualquer retorno do `steamworks.js` `init` — binding
  devolvendo `null`/`false`/string sem lançar virava
  `{active:true}` com cliente podre no log/status, e a ponte
  ISteamInput sondava superfície inexistente. Vermelho provado
  antes com backend falso. Agora módulo sem `init` e retorno que
  não é objeto de verdade são inativos com motivo próprio
  ("steamworks.js init não devolveu cliente"), cliente limpo.
  O overlay virou acessório de verdade:
  `electronEnableSteamOverlay` lançando não descarta mais um
  cliente que inicializou — status declara `overlay:false`
  (sem a função, `overlay:null`, não tentado nem fingido) e
  conquista/stat/input seguem possíveis sem overlay.
- Prova: teste novo em `desktop/tests/desktop.test.cjs`,
  desktop **321/321 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` no dist enxugado
  padrão assentado (11:11 UTC, JS embarcado **1.358.010 B**
  dentro do teto de 1.850.000 B): desktop+budget verdes e
  smoke verde na repetição (186,5 s, novo jogo, 0 erros de
  console) após timeout de 300 s sem falha de asserção com a
  VM saturada — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.

## Registro Agente 4 — ISteamInput recusado/handle podre não ativa a ponte (2026-12-16)

- Falso estado fechado: a ponte ISteamInput
  (`desktop/steam/input-bridge.cjs`) ignorava o boolean do
  `backend.init()` e aceitava handle por truthiness — init
  devolvendo `false` (recusa do ISteamInput) e handle
  `[]`/`true`/`{}`/`"0"` (handle zero = ação não declarada no
  manifesto) declaravam `{active:true}` sobre superfície podre,
  e o renderer confiava numa ponte que não lê controle nenhum.
  Vermelho provado antes com backend falso (cinco variantes
  ativas). Agora `init() === false` degrada com motivo próprio
  (wrapper void segue aceito, sem presumir retorno) e handle só
  vale sendo number/bigint não-zero ou string opaca não-vazia
  diferente de `"0"`, p/ set e ação.
- Prova: teste novo em
  `desktop/tests/achievements-input.test.cjs` (focado **14/14
  verdes**), desktop **322/322 verdes** (38 arquivos) e gate
  `--only=desktop,budget,smoke-producao` **VERDE** no dist
  enxugado padrão assentado (11:11 UTC, JS embarcado
  **1.358.010 B** dentro do teto de 1.850.000 B; smoke 80,3 s,
  novo jogo, 0 erros de console) — "GATE DE INTEGRAÇÃO OK".
- Press/loja seguem **0/162 v1, 162 definitiva, 0 blocagem**,
  animais atuais **temporários** sem anúncio como arte final,
  externos só teste/referência, **0 adotados/embarcados**, sem
  data, preço ou App ID inventado; prova visual/FPS em GPU real
  segue `a-executar` no roteiro de hardware.
