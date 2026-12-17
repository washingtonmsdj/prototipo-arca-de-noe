# CONTINUIDADE — Arca de Noé 3D para Steam

Última atualização: 2026-12-16 noite (dono cobrou se local e GitHub estavam atualizados; fechamento da pendência tentado de novo — ver GitHub abaixo).

## Estado provado (2026-12-16)

- Jogo jogável em `/arca` (home `/` é laboratório Pilgrimage). Stack: React 19 + TypeScript + Three.js 0.180/R3F + Vite 7 + Vitest. Web é vitrine/teste; produto final é desktop/Steam (Electron + steamworks.js, Deck via Proton).
- **19/19 beats** do arco jogáveis pela UI. Padrão jogável: explorar a arca finalizada com todos os animais nos recintos. Modo construção (arco inteiro) atrás de Configurações → Desenvolvimento, desligado por padrão; selo dev ainda presente.
- **162/162 grupos** de animais em modelagem própria, 1.092 unidades, 162 malhas instanciadas. **Animais atuais são TEMPORÁRIOS por ordem do dono** (2026-12-16: "pare de refinar, quero ver no jogo; depois teremos outros melhores") — nunca anunciar como arte final em loja/trailer/press. Modelos melhores substituem sem mudar envelope/colisão/recinto/quantidade.
- Build de produção **enxugada é a padrão** e smoke-verde (ver números da última build abaixo). `ARCA_SEM_ENXUGAR=1` é só diagnóstico. Teto de JS embarcado: **1.850.000 B** — nunca subir silenciosamente.
- Desktop/Steam scaffold em `desktop/`: protocolo `arca://`, save atômico com `.bak`, Steamworks no-op sem App ID (nenhum App ID inventado; 480 é só prova Spacewar), demo como edição separada restritiva, Steam Input 24 ações, press kit PT/EN não enviável, cápsulas rascunho não-publicar. Sem data/preço inventados.
- Base criativa: Bíblia manda, aprofundar o que fica em aberto sem inventar lore como fato (método T/I/R/E). Decisões fechadas em `docs/DECISOES.md` — não reabrir sem ordem do dono. Docs em `docs/` (BASE-BIBLICA, NARRATIVA, CODICE, GAMEPLAY, STEAM, PAGINA-STEAM, GUIA-PLAYTEST-DONO, VIGIA-COERENCIA etc.). Ler o original antes de reutilizar redação.

## Última build/deploy

- Build enxugada de 2026-12-16: JS embarcado **1.375.137 B** (teto 1.850.000 B); smoke real verde — HUD ok, brilho **94,4**, desvio central **12,7**, **0 erros de console, 0 404** (`SMOKE PRODUCAO OK`, 293 s sob carga da VM). Smoke obrigatório: `scripts/qa-smoke-producao.mjs` sobre o `dist` real — HUD de exploração, 0 erros de console, brilho médio ≥ 20, desvio central ≥ 7, 0 404.
- PC do dono atualizado em 2026-12-16: `C:\Users\ordax\arca-de-noe` (zip `C:\Users\ordax\ArcaDeNoe-jogar.zip`, sha256 `7eed2df0…88c780`, conferido no PC), servidor Node oculto na porta 5178, `http://localhost:5178/arca`, **HTTP 200 provado de dentro do PC** e página aberta no navegador dele. Em 2026-12-16 noite o PC estava online de novo, HTTP 200 reconfirmado de dentro dele e esta continuidade foi recopiada atual para `C:\Users\ordax\arca-de-noe\CONTINUIDADE.md`.
- GitHub: repo `washingtonmsdj/prototipo-arca-de-noe`, branch `main`. O dono autorizou commit+push nesta atualização de 2026-12-16 (antes a regra era sem commit/push). **Próxima IA: confirmar com o dono antes de novos pushes**, se ele não disser o contrário.
  - Commit local completo na VM: **`ffe52e8`** (508 arquivos, sobre `59aba10`) + `4071cd3`/`7021c6d` (continuidade) + merge `4043cea` do snapshot remoto — é a fonte íntegra, incluindo binários; árvore idêntica à local provada, nenhum arquivo só-remoto existia para perder.
  - Push git direto falhou sem credencial HTTPS na VM (`could not read Username`); SSH para github.com é resetado no caminho; `gh` sem login; conector GitHub só sobe UTF-8 (snapshot de texto, head remoto `e3f104e` em 2026-12-16) e o PC estava com `autorizacao git=false` no MCP — não contornar. Nova tentativa em 2026-12-16 noite: mesmo resultado, e `ci.yml` pelo conector de novo 403 `Resource not accessible by integration`.
  - **Pendente no GitHub**: 84 binários (3 GLBs de runtime novos — no remoto seguem os antigos —, ícones/cápsulas/screenshot PNG, `icon.ico`) e `.github/workflows/ci.yml` novo. Para fechar, um destes: dono libera `git` no MCP do PC e o push sai de lá com a credencial dele; ou dono concede permissão de workflows ao app GitHub e fornece via autenticada para binários; ou push manual do clone VM (`git push origin main`, fast-forward, sem force). Até lá, clone novo do GitHub roda com GLBs antigos — o PC do dono e o clone VM estão completos.

## Regras permanentes

- Sem commit/push/PR/`npm install` sem autorização explícita do dono (a de 2026-12-16 valeu para aquela atualização).
- **Animais pausados** até nova ordem do dono (lane 2 parada). Modelos 3D externos só para teste/referência — nenhum asset externo embarca, nem adaptado.
- Cada agente só na própria lane. Entrega exige prova executada; relatar em português curto, antes/depois honesto.
- Smoke real da build é obrigatório a cada mudança de config. Não subir o teto de JS.
- Nunca trocar literal dentro de template GLSL/shader ao enxugar constantes (bug da rodada 70).
- `/tmp` enche: builds isoladas usam `TMPDIR` no workspace (`.tmp-build`) e limpam scratch.
- Não gastar o PC do dono sem necessidade; entregas jogáveis atualizam direto no PC, sem zip para ele baixar manualmente.

## Lanes dos agentes (onda de 3, sem animais)

1. **Agente 1** — produto/cena/personagens/ambiente (`src/arca/ArcaScene*`, assets, collision, wood, scene-canvas, glb-loader, `player-*`/NoePlayer, `environment-*`, `vite.config.ts`).
2. **Agente 2** — animais/catálogo/Space — **PAUSADO** até nova ordem.
3. **Agente 3** — gameplay/UI/save/áudio (`src/game/**`, `src/ui/**`, `src/arca/ArcaPage.tsx`, `src/styles.css`, `docs/GAMEPLAY.md`).
4. **Agente 4** — qualidade/QA/Steam/base bíblica (`scripts/qa-*`, `desktop/**`, `docs/STEAM.md`, `docs/PAGINA-STEAM.md`, vigia).

Padrão: a cada entrega, repor o agente na mesma lane e relatar ao dono em português curto. Não parar a onda sem ordem dele.

## Como atualizar o PC do dono

1. Build padrão enxugada na VM (`npm run build`, `TMPDIR` no workspace) + smoke real verde.
2. Montar pacote em `~/workspace/arca-analise/jogar/arca-de-noe/` (conteúdo do `dist` na raiz da pasta + `servidor.mjs` + `JOGAR.bat` + `LEIA-ME.txt` + esta `CONTINUIDADE.md`), gerar zip.
3. Gravar o zip no PC via MCP do PC (cliente `~/workspace/custom-connectors/custom.meu-pc-mcp/bin/client.py`, identidade `muse-2`; `write_file_base64` ou `upload_start/chunk/finish` para arquivo grande).
4. No PC: apagar `assets` antigo de `C:\Users\ordax\arca-de-noe`, `Expand-Archive -Force` por cima, matar o Node da porta 5178, subir `node servidor.mjs` oculto, provar HTTP 200 de dentro do PC, abrir `http://localhost:5178/arca` (`open_path`) e avisar o dono para recarregar.

## Pendências

- **Feedback do dono jogando no PC**: prova visual/FPS em GPU real (sombra, placas legíveis, chuva/águas/arco, áudio, gamepad/Deck, sensação de queda/FOV). Guia: `docs/GUIA-PLAYTEST-DONO.md`.
- Decidir selo dev / modo construção como padrão após prova visual (decisão de UX do dono).
- Animais definitivos melhores substituindo os temporários — só com nova ordem.
- Steam real depende do dono: conta, App ID/depots, página, nome final ("Arca de Noé"/"Noah's Ark" são nomes de trabalho sem clearance), preço, classificação, Auto-Cloud, build Windows/overlay/conquistas reais, cápsulas/screenshots/trailer finais, origem dos GLBs do Blender p/ inventário de IA.
- Balanceamento: obra simulada ~17 h vs prazo padrão 24 h — dono decide no playtest.
- Catálogo: regenerar JSON-fonte do Space, aposentar override do ocapi, revisar dieta derivada e idade × envelope.

## Onde está cada coisa

- Clone de trabalho (VM): `~/workspace/arca-analise/prototipo-arca-de-noe`
- Pacote jogável: `~/workspace/arca-analise/jogar/` (zip `arca-de-noe-jogar.zip`)
- Capturas: `~/workspace/arca-analise/capturas/`
- Space "Catálogo dos Animais da Arca": slug `catalogo-dos-animais-da-arca` (162 grupos, 1.092 unidades, 64 grupos de sete pares, 98 de um par, 38 no altar)
- PC do dono: `C:\Users\ordax\arca-de-noe` · `http://localhost:5178/arca`
- GitHub: `washingtonmsdj/prototipo-arca-de-noe` (branch `main`)
