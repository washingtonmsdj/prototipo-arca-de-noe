# Press kit mínimo — Arca de Noé

Material de imprensa **preparado, não publicado e ainda não enviável**
(rodada 33). Sem data, sem preço, sem App ID, sem contato inventado e
**nenhuma chave ou data é prometida** a imprensa/criadores: hoje não há
página publicada, demo publicável nem build de imprensa. Campos `TODO`
são do dono preencher quando houver conta Steamworks/página. Regra
herdada de `docs/PAGINA-STEAM.md` e `docs/BASE-BIBLICA.md`: só afirmar o
que a build prova; reconstrução é apresentada como reconstrução. O plano
de contato, os modelos PT/EN sem promessa e o inventário com estado
real vivem em `desktop/lib/press-creators-plan.cjs`
(`npm --prefix desktop run press:plan`, `-- --en` para inglês).

## Estado real (rodada 51 — reconfirmar antes de qualquer envio)

- Gate dos 19 beats fechado na cena, mas o modo construção segue atrás
  de opção dev até prova visual/FPS em GPU real no PC do dono; o
  padrão atual explora a arca finalizada (objetivo de exploração, sem
  objetivo de obra fora do modo) — não anunciar construção como o
  padrão que a build abre hoje.
- Animais: 0/162 grupos com modelo procedural próprio, 162 com
  modelagem definitiva e 0 em blocagem nas dimensões finais. Blocagem
  nunca vai como modelo final em imagem, trailer ou texto.
  Decisão do dono (2026-12-16): os modelos atuais são
  **temporários** — a modelagem final, melhor, vem depois, sem
  mudar envelope, recinto nem quantidade; não anunciar os animais
  atuais como arte final em imagem, trailer ou texto.
- Áudio procedural: eventos essenciais com legendas, ambiente
  contínuo, lira diegética rara e chamadas curtas sem palavras;
  sem trilha de fundo nem dublagem para anunciar, e sem prova
  audível em hardware ainda.
- Idiomas: PT-BR completo; EN na casca/HUD/painéis/objetivos/códice/
  diário/nomes, tela de erro do shell ainda PT-BR — não listar inglês
  na interface até QA de localização e shell.
- Steam Deck: sem bloqueador de código conhecido, sem prova em
  hardware/Proton; nada de selo "Verificado".
- Demo preparada e não publicável; página "Em breve" fora do ar;
  nenhuma edição de Next Fest escolhida.

## Conteúdo desta pasta

- `fact-sheet-pt.md` / `fact-sheet-en.md` — ficha do jogo p/ imprensa.
- `screenshots/` — só o título de captura anterior mantida +
  `manifesto.json` (ressalva por cena e cenas bloqueadas); não prova a
  build atual.
- `capsules/` — rascunhos da arte de conceito, etiquetados
  não-publicar; não são arte final.
- Este README — contatos (placeholder) e lista de assets a capturar.

## Capturas: roteiro executável

Na raiz: `npm run build`. Depois: `cd desktop && npm run capture:press-kit`
(qualidade `CAPTURE_QUALITY=alta` em GPU real). O plano e o critério de
honestidade vivem em `desktop/lib/capture-plan.cjs`: só cenas que a build
executa — título, spawn na rampa (exploração da arca finalizada),
códice, diário e ordens (estas só no modo construção). Construção e
embarque já executam na cena pelo contrato, mas capturar exige partida
progredida em GPU real; na VM por software só o título rendeu arquivo,
mantido como anterior no manifesto.

Captura em render por software (VM/SwiftShader) é prova de enquadramento
e conteúdo, **não** imagem final da loja: refazer em GPU real (PC do
dono), 1920×1080, qualidade alta, antes de publicar a página.

## Contatos (placeholder — preencher antes de enviar a qualquer pessoa)

- Imprensa: `TODO: e-mail de imprensa`
- Suporte ao jogador: `TODO: e-mail/canal de suporte`
- Página Steam: `TODO: URL quando a página existir`
- Site/devlog: `TODO: URL se houver`
- Redes sociais: `TODO: perfis oficiais, se houver`

Nenhum contato pessoal entra aqui sem decisão do dono.

## Assets a capturar (checklist)

Só imagem da build real (GPU do PC do dono), nunca montagem nem arte de
conceito como se fosse screenshot. Conceito (`concepts/arca/*.png`) pode
ir no kit **etiquetado como arte de conceito**.

- [ ] Logo transparente (1280×720) — arte final, não o ícone provisório
- [ ] Cápsulas Steam nos tamanhos vigentes do portal (ver PAGINA-STEAM §5)
- [ ] Screenshots 1920×1080 em GPU real pelo roteiro
      `npm run capture:press-kit` (título, rampa/exploração, códice, diário, ordens no modo construção;
      construção/embarque já integrados na cena, captura com partida
      progredida; chuva/entardecer já ligados ao estado, captura em GPU real). Na VM por software só o
      título rendeu arquivo, mantido como anterior no manifesto
- [ ] Trailer 45–60 s só de gameplay real, legendas PT/EN (roteiro em
      PAGINA-STEAM §5)
- [ ] GIFs curtos (porta abrindo, embarque, construção) p/ redes/devlog
- [ ] Ícones de conquistas 64×64 (bloqueada/desbloqueada) — arte pendente
- [ ] Foto/arte do estúdio e do desenvolvedor, se o dono quiser aparecer

## O que NÃO vai no press kit

Data de lançamento, preço, "Acesso Antecipado", selo de Deck
"Verificado", requisitos de sistema chutados, qualquer afirmação da
lista de proibições da BASE-BIBLICA §5.
