# Guia simples de leitura e teste — Arca de Noé

Este guia é para o dono testar o jogo em **10 minutos**. Não precisa
entender de programação. O objetivo não é terminar uma fase: é perceber
se está claro o que fazer, se o mundo parece vivo e se alguma coisa
quebra, trava ou confunde.

> **Estado atual (2026-12-16):** ao abrir um jogo novo, o padrão é
> **explorar a arca finalizada** — objetivo “Explore a arca finalizada”,
> porta lateral abrindo pela rampa e os 162 grupos já nos recintos dos
> três pavimentos (a Planta mostra 162/162 a bordo). A história completa
> (aldeia, obra, embarque, ano dentro, arco) roda ligando o **modo
> construção** em Configurações → Desenvolvimento; o roteiro de minutos
> abaixo é esse caminho da história. Os animais atuais são
> **temporários** (decisão do dono, 2026-12-16): a modelagem final,
> melhor, vem depois, sem mudar envelope, recinto nem quantidade —
> neste teste eles provam legibilidade e espaço, não arte final.

> **Palavra usada no projeto:** “beat” quer dizer apenas uma **parte da
> história**. Por exemplo: beat 1 é a aldeia antes da obra; beat 2 é o
> chamado para construir a arca.

## Antes de começar: leitura rápida

Se quiser reler o desenho antes de jogar, esta ordem basta:

1. **[RESUMO-EXECUTIVO.md](RESUMO-EXECUTIVO.md)** — o jogo inteiro em uma
   página.
2. **[DECISOES.md](DECISOES.md)** — somente as perguntas ainda abertas,
   se quiser decidir alguma.
3. **[NARRATIVA.md](NARRATIVA.md)**, seção 3 — as 19 partes da história,
   na ordem.
4. **[CODICE.md](CODICE.md)** — explicações curtas que também aparecem
   dentro do jogo.

Não é preciso ler os documentos técnicos para testar.

## Controles para este teste

Use teclado e mouse, que é o caminho principal neste momento:

- **W, A, S, D ou setas:** andar.
- **Shift:** correr.
- **Arrastar o mouse:** girar a câmera.
- **Roda do mouse:** aproximar ou afastar a câmera.
- **E:** interagir quando o jogo mostrar essa opção.
- **Esc:** pausar ou voltar.

O controle de videogame já ajuda nos menus. Se algo só funcionar no
controle, ou não funcionar nele, anote também. Para este primeiro teste,
teclado e mouse dão a leitura mais limpa.

## O teste de 10 minutos

Faça na ordem. Se alguma parte ainda não aparecer, **não tente adivinhar**:
anote “não apareceu” e siga para o próximo item que estiver disponível.
Isso também é um resultado útil.

### Minuto 0–1 — Abrir e começar

1. Abra o jogo e espere o carregamento terminar.
2. Comece um jogo novo ou continue do ponto indicado pela equipe.
3. Leia o objetivo mostrado na tela.

**Observe:**

- Você entendeu onde está e o que deve fazer primeiro?
- O texto está legível?
- A tela demorou demais, ficou preta ou mostrou algum erro?
- O som, se houver, começou sem estourar ou repetir de forma estranha?

**Sinal bom:** em poucos segundos você sabe qual é o primeiro passo.

### Antes da história — Explorar a arca finalizada (padrão)

Sem ligar nada: suba a rampa, abra a porta lateral com **E**, entre e
percorra os três pavimentos. Abra a Planta na pausa e confira os
recintos; volte à entrada pelo atalho do HUD e use o atalho aos
aviários.

**Observe:**

- A porta abre e fecha sem travar você dentro ou fora?
- Os animais temporários estão legíveis nos recintos, sem atravessar
  parede nem flutuar? (Arte final é depois; aqui é espaço e leitura.)
- A sombra está limpa, sem manchas tremendo nas paredes?
- O ambiente sonoro é de vale, sem som de interior sobre a cena aberta?
- A Planta mostra 162/162 a bordo, sem “ainda não concluído”?

**Sinal bom:** você entra, sobe, desce e sai sem lutar com porta,
câmera ou HUD — e nenhum objetivo de obra aparece fora do modo
construção.

### Minuto 1–2 — Parte 1: aldeia e vida comum (modo construção)

Ande um pouco pela aldeia e pelo canteiro. Gire a câmera, corra por um
trecho curto e pare perto de algumas pessoas.

**Observe:**

- Noé anda sem prender em parede, pedra, árvore ou pessoa?
- A câmera acompanha sem entrar no chão ou atravessar objetos?
- As pessoas parecem trabalhando, conversando ou apenas paradas?
- A aldeia passa sensação de vida comum, sem transformar vizinho em
  vilão?
- Alguma pessoa anda no lugar, atravessa objeto ou fica tremendo?

**Sinal bom:** o lugar parece habitado e você consegue se mover sem lutar
com a câmera.

### Minuto 2–3 — Parte 2: o chamado e o tamanho da obra

Siga o objetivo até a marcação da arca no chão ou até a primeira ordem da
obra. Afaste a câmera para ver o tamanho marcado.

**Observe:**

- Ficou claro que a arca será muito grande?
- Você entendeu onde ela será construída?
- O objetivo mudou depois de chegar ao lugar certo?
- Alguma fala ou texto pareceu inventado como se fosse citação bíblica?

**Sinal bom:** a escala impressiona e o próximo passo aparece sem você
precisar procurar em menus.

### Minuto 3–5 — Parte 3: primeira madeira

Siga o objetivo de madeira. Vá até a mata ou ao ponto indicado, interaja,
pegue ou ajude a transportar material e volte ao canteiro.

**Observe:**

- Você encontrou o caminho sem ficar perdido?
- O jogo mostrou quando apertar **E**?
- A madeira apareceu nas mãos, no estoque ou no lugar esperado?
- O peso ou a demora de carregar parece justo, ou vira espera chata?
- Algum material sumiu, duplicou ou ficou preso no caminho?

**Sinal bom:** você completa uma ida e volta entendendo o ciclo: buscar,
trazer, guardar e usar.

### Minuto 5–7 — Família ajudando

Abra a tela de ordens, se ela estiver disponível. Dê uma tarefa simples a
uma ou duas pessoas da família, feche a tela e observe por alguns
segundos.

**Observe:**

- Você reconheceu quem é cada pessoa?
- Foi fácil escolher a tarefa?
- A pessoa começou a trabalhar ou ficou parada?
- Ela pegou o caminho certo, sem atravessar a arca ou ficar presa?
- O aceno ou olhar de confirmação apareceu?
- O objetivo ou o estoque mudou conforme o trabalho avançou?

**Sinal bom:** a família ajuda de verdade e você não precisa fazer tudo
sozinho.

Se a tela de ordens ainda não estiver ligada à cena, anote isso e apenas
observe se a família se move e trabalha.

### Minuto 7–8 — Partes 4 a 6: a arca tomando forma

Volte ao canteiro e olhe a obra de perto e de longe. Se houver parte
construída, observe casco, compartimentos, pavimentos, faixa de luz,
betume e porta, conforme o ponto em que o teste começar.

**Observe:**

- Dá para perceber progresso, ou a arca parece pronta de repente?
- Ela parece uma grande caixa de preservação, sem mastro, leme ou proa de
  navio?
- A porta fica na lateral e a rampa encosta nela corretamente?
- Madeira e betume parecem materiais diferentes?
- Alguma peça flutua, falta, atravessa outra ou aparece no lugar errado?
- Você consegue entrar, sair e andar sem cair pelo chão?

**Sinal bom:** a obra cresce de um jeito que dá para entender e o tamanho
continua impressionando de perto.

### Minuto 8–9 — Pausa, códice, diário e salvar

Aperte **Esc**. Abra, um de cada vez, o códice e o diário, se estiverem
disponíveis. Depois volte ao jogo.

**Observe:**

- Foi fácil pausar e voltar?
- O códice explica sem texto difícil?
- As marcações de certeza estão claras? Em resumo: **T** é o que o texto
  afirma, **I** é reconstrução bem fundamentada, **R** é tradição
  posterior e **E** é criação para o jogo.
- O diário combina com a parte da história em que você está?
- Algum texto entrega surpresa de uma parte futura?
- Ao voltar, Noé continuou no mesmo lugar e o objetivo não se perdeu?

**Sinal bom:** pausar, ler e voltar não quebra o ritmo nem apaga o que
você fez.

### Minuto 9–10 — Fechar, abrir e conferir

Salve, se houver botão ou opção clara. Feche o jogo, abra de novo e
continue.

**Observe:**

- Você encontrou como salvar e continuar?
- Voltou para o mesmo lugar?
- Objetivo, estoque, ordens e progresso continuaram iguais?
- Alguma coisa voltou ao início sem aviso?

**Sinal bom:** fechar e abrir não faz você perder o caminho.

## Se o teste começar em outra parte

A equipe pode entregar um ponto de teste mais avançado. Nesse caso, use
esta leitura rápida:

| Parte | O que deve ficar claro |
|---|---|
| 7 — Estoque | Quanto alimento falta e por que guardar antes da viagem |
| 8 — Animais vêm | Os animais chegam em ordem; não é caça nem captura |
| 9 — Última chamada | A família entra e a aldeia continua sua vida ao longe |
| 10 — Porta fechada | A porta se fecha por fora; não é botão de trancar por dentro |
| 11–15 — Ano dentro | Cuidar, esperar e perceber sinais, sem contagem de dias restantes |
| 16–18 — Saída, altar e arco | Sair com calma, altar sóbrio e arco como sinal dado, não prêmio |
| 19 — Modo livre | Continuar sem transformar o fim em cidade, guerra ou corrida por pontos |

## Como reportar um problema

Não precisa explicar a causa. Uma frase curta já ajuda, desde que diga
**onde**, **o que você fez** e **o que aconteceu**.

Copie este modelo e preencha:

```text
Onde eu estava:
Objetivo que aparecia na tela:
O que eu fiz:
O que eu esperava:
O que aconteceu:
Aconteceu de novo quando tentei outra vez? Sim / Não / Não tentei
Foto ou vídeo: sim / não
Controle usado: teclado e mouse / controle
```

Exemplo:

```text
Onde eu estava: perto da rampa.
Objetivo que aparecia na tela: levar madeira ao estoque.
O que eu fiz: apertei E perto da pilha.
O que eu esperava: pegar a madeira.
O que aconteceu: Noé ficou preso e não andou mais.
Aconteceu de novo quando tentei outra vez? Sim.
Foto ou vídeo: sim.
Controle usado: teclado e mouse.
```

Se puder, mande foto ou vídeo curto. Para problema de movimento, vídeo de
5 a 10 segundos vale mais que uma explicação longa.

## Como dizer a gravidade, sem termo técnico

Use uma destas quatro frases:

- **Travou:** não consigo continuar.
- **Atrapalha:** consigo continuar, mas fica difícil ou confuso.
- **Estranho:** funciona, mas parece errado.
- **Gosto:** funciona; é só uma preferência minha.

Isso ajuda a equipe a corrigir primeiro o que impede o jogo de andar.

## Perguntas finais para responder depois do teste

Se responder só estas cinco, já teremos uma leitura muito boa:

1. Em que momento você não soube o que fazer?
2. O que pareceu mais vivo ou bonito?
3. O que pareceu falso, vazio ou fora do lugar?
4. A família ajudou ou atrapalhou?
5. Você teve vontade de continuar jogando depois dos 10 minutos? Por quê?

## O que não precisa testar agora

Não precisa procurar todos os animais, terminar a obra, atravessar o ano
inteiro nem caçar erro escondido. Este primeiro teste serve para saber se
o começo está claro, vivo e firme. O restante entra nas próximas rodadas.
