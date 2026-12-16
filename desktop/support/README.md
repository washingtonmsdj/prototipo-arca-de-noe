# Suporte pós-lançamento — triagem interna

Plano completo em `docs/STEAM.md` (rodada 11). Aqui ficam só os
templates reutilizáveis:

- `bug-report-pt-BR.md` / `bug-report-en.md` — formulário p/ o
  jogador colar no hub da comunidade ou no canal de suporte.
- `release-notes-template.md` — notas de hotfix/update PT+EN.
- `incident-post-template.md` — aviso público de problema grave,
  rollback ou manutenção de build.

Regras que não mudam:

- **Log é manual.** O jogo não envia diagnóstico sozinho; o jogador
  abre a pasta de logs pela tela de erro/configurações, lê o arquivo
  se quiser e anexa por vontade própria.
- **Nunca pedir** senha, código de autenticação, dados de pagamento
  ou documento. Save só com consentimento explícito do jogador —
  e avisar que o nome do slot vai junto.
- Severidade: **P0** não abre/perde save/impede jogar; **P1** quebra
  progresso ou recurso anunciado; **P2** contornável; **P3** visual/
  texto/sugestão. P0 confirmado pausa promoção da build e avalia
  rollback antes de hotfix apressado.
- Toda resposta cita a versão/canal do título da janela quando o
  jogador informa; sem isso, pedir antes de diagnosticar.
- Plano consolidado de atualização/suporte/save entre versões
  (rodada 30, sem promessa de conteúdo/DLC/data/cadência/SLA):
  `desktop/lib/post-launch-plan.cjs`, imprimir com
  `npm --prefix desktop run post-launch:plan`.
