# Pacotes de decisão 6–15 — aprovados pelo dono

Versão curta das dez perguntas de [DECISOES.md](DECISOES.md)
(Partes II e III). **O dono aprovou as 10 recomendações em
2026-12-15** ("Aprovo as 10 recomendações"): os três pacotes valem
na opção A. Este arquivo fica como registro da recomendação, do
impacto e da alternativa de cada item; o desenho completo e a base
em camadas (T/I/R/E) continuam em DECISOES.md.

Estado em 2026-12-15: Parte I (1–5), resoluções do catálogo,
16A/17A e as dez de 6–15 aprovadas — nenhuma pergunta em aberto.
Nas perguntas 6 e 7, aprovar confirmou o padrão já implementado e
ligado (`seasonsEnabled`/`oxCartEnabled: true`), que segue
desligável por configuração sem tocar save.

## Resposta registrada

"Aprovo as 10 recomendações" — dono, 2026-12-15. Pacotes A, B e C
aprovados na opção A; alternativas abaixo ficam como registro.

---

## Pacote A — obra e mundo (urgência média)

Decidem sistema da fase de construção. Não travam a integração
atual, mas travam balanceamento final da obra.

### 6. Estações com efeito mecânico leve

- **Recomendado (A):** estação muda trabalho de leve — madeira úmida
  pesa mais, inverno rende sob cobertura, primavera transporta
  melhor mas a troca encarece, verão amolece o betume.
- **Se aprovar:** confirma o padrão já ligado — os anos de obra são
  sentidos no planejamento, sem trabalho novo; só sai o selo de
  provisório.
- **Alternativa (B, só visual):** desliga o efeito mecânico
  (`seasonsEnabled: false` devolve os números neutros, sem tocar
  save); balanceamento estável e simples, mas a obra vira um verão
  eterno com figurino trocado.
- **Estado:** A **implementado e ligado por padrão**, desligável:
  ciclo comprimido começando nas primeiras chuvas, efeitos leves por
  estação e simulação do arco com/sem (paridade de propósito:
  ~16,9 h ligado × ~17,1 h desligado). Decidir B não quebra
  balanceamento; decidir A não custa construção.

### 7. Carro de bois como salto logístico

- **Recomendado (A):** progressão ombro → trenó/jumento → carro de
  bois de roda maciça no meio da obra; pede trilha, não sobe a rampa,
  atola na lama do inverno (conversa com a 6).
- **Se aprovar:** confirma o padrão já ligado; resta o custo visual
  (bois e guia animados, trilhas no canteiro) quando a cena consumir
  o sistema.
- **Alternativa (B, só ombro/trenó/jumento):** desliga o carro
  (`oxCartEnabled: false` mantém o teto em trenó/jumento; carro em
  save antigo não é usado) e remove o salto do desenho — mundo mais
  primitivo, progressão achatada, alívio teria de vir de ajudantes
  mais eficientes.
- **Estado:** A **implementado no núcleo e ligado por padrão**,
  desligável: progressão ombro → trenó/jumento (10% da obra) → carro
  (20%, capacidade 64/viagem em rota), atolamento determinístico na
  lama sem perder material, simulação com/sem em paridade. A cena
  ainda não mostra bois/carro — isso é consumo visual, não sistema
  por construir.

### 8. Ferro raro herdado

- **Recomendado (A):** poucas peças de ferro de família (machado
  principal, formões), bronze dominando o canteiro; ferro não é
  recurso coletável nem moeda.
- **Se aprovar:** honra Gn 4:22 sem anacronismo de "era do ferro";
  custo baixo-médio, quase só arte e texto.
- **Alternativa (B, só bronze):** um metal só para modelar e nomear,
  mas exige explicar por que a família não tem nada do metal que o
  texto nomeia no mesmo mundo.
- **Estado:** A no desenho; props da forja já assumem bronze
  dominante. É a troca mais barata das dez.

---

## Pacote B — voz e espera (urgência média)

Decidem produção de áudio/escrita e o conteúdo dos dias do ano
dentro (quantos dias são já foi aprovado na pergunta 5: 14/20).

### 9. Vozes: texto + chamadas curtas

- **Recomendado (A):** diálogo em texto com legendas; voz só em
  chamadas funcionais de trabalho ("Segura", "Agora", "Desce").
  Dublagem completa só depois do arco integrado e localizado, se o
  dono quiser.
- **Se aprovar:** diálogo pode crescer e ser revisado até tarde; EN
  nasce junto sem dobrar elenco; o silêncio continua recurso central.
- **Alternativas:** B, dublagem completa desde já — presença maior,
  custo alto e recorrente, trava o roteiro cedo; C, só texto — custo
  mínimo, perde a chamada que faz o canteiro soar presente.
- **Estado:** A no desenho; nenhuma gravação feita.

### 10. Lira rara dentro da arca

- **Recomendado (A):** fragmentos curtos de lira dedilhada por alguém
  da família em refeição/espera, com longos silêncios; nunca trilha
  contínua nem medidor de moral.
- **Se aprovar:** a espera ganha consolo e memória; o instrumento de
  Gn 4:21 atravessa a porta com a família. Custo baixo-médio
  (fragmentos, animação simples, mixagem por pavimento).
- **Alternativa (B, só sons do mundo):** austeridade máxima — chuva,
  casco, animais e trabalho já são ricos —, mas some o único som que
  a família produz por escolha.
- **Estado:** A no desenho; áudio ainda não existe na build.

### 11. Diário sem cronista oficial

- **Recomendado (A):** registro doméstico breve, sem autor nomeado;
  atribuição só quando a cena mostrar quem escreveu; datas internas
  quando o texto as dá; nenhum medidor de fé.
- **Se aprovar:** as oito vozes cabem no registro; ninguém vira
  narrador oficial inventado. Custo quase zero — o diário da UI já
  nasceu assim (19 entradas, anti-spoiler).
- **Alternativa (B, cronista fixo em primeira pessoa):** intimidade e
  voz contínua, ao custo de reescrever as entradas e atribuir a uma
  pessoa um ofício que o texto não lhe dá.
- **Estado:** A, já implementado na UI, confirmado pela aprovação.

### 12. Manutenção leve no ano dentro

- **Recomendado (A):** manutenção como ritmo da ronda — vedação e
  cavilha, corda, troca de água, substrato, moagem — com sinal antes
  de número (goteira, cheiro, cocho turvo) e consequência leve e
  recuperável.
- **Se aprovar:** a arca continua obra viva depois da porta fechada;
  custo médio, já desenhado e parcialmente no núcleo.
- **Alternativa (B, só cuidado animal e narrativa):** rondas mais
  simples, mas o casco vira cenário intocado por um ano — o que a
  vedação de betume não permite acreditar.
- **Estado:** A no desenho e parcial no núcleo, confirmado pela aprovação.

---

## Pacote C — pós-arco e modo livre (urgência baixa)

Não travam integração, modelo nem balanceamento. Podem esperar a
campanha estar jogável de ponta a ponta; aprovar agora só fecha o
desenho, não encomenda sistema.

### 13. Carne jogável na v1

- **Recomendado (A):** não na v1. A permissão de Gn 9:3 e o limite do
  sangue (Gn 9:4) ficam registrados no códice, no diário e no beat
  18; alimento jogável vegetal e doméstico, sem abate.
- **Se aprovar:** coerência com o verbo do jogo (preservar); nenhum
  sistema novo; nenhuma conquista por caçar ou matar.
- **Alternativas:** B, carne jogável na v1 — custo alto (animais
  matáveis, animação, receita, classificação) para retorno baixo; C,
  carne só de rebanho multiplicado fora de cena, como expansão
  futura — meio-termo já desenhado, adiável.
- **Estado:** A no desenho; nenhum sistema de carne existe.

### 14. Crianças no modo livre

- **Recomendado (A):** só como horizonte após salto de anos declarado
  — presença doméstica protegida, sem função de ajudante, sem ordem
  do jogador, sem contador de população.
- **Se aprovar:** a bênção de Gn 9:1 ganha rosto sem virar sistema de
  fertilidade; custo médio e adiável (modelos, animações, rotinas).
- **Alternativas:** B, desde o começo do modo livre — sugere
  nascimento no ano dentro, que o texto não dá; C, nenhuma visível —
  descendência só em diário/créditos, custo mínimo, perde a presença.
- **Estado:** A no desenho; nenhuma criança modelada.

### 15. Arca depois da saída

- **Recomendado (A):** visitável como marco e memória — abrigo
  temporário no início do modo livre, revisita com códice/diário,
  madeira envelhecendo sem virar ruína saqueável.
- **Se aprovar:** fecho emocional do modo livre; custo baixo-médio
  (estado envelhecido, interior vazio legível, gatilhos de memória).
- **Alternativas:** B, desmontável/reaproveitável — vira sistema de
  construção comendo o cenário e sugere destino que o texto não
  sustenta; C, some do modo livre — custo mínimo, perde o marco.
- **Estado:** A no desenho; nenhum estado envelhecido implementado.

---

## Interações entre pacotes

- **6 × 7:** carro que atola só faz sentido pleno com estação
  mecânica; aprovar 7 sem 6 mantém o salto, sem o custo do inverno.
- **9 × 10:** chamadas curtas e lira rara são o mesmo orçamento de
  áudio enxuto; dublagem completa (9B) competiria com os dois.
- **13–15:** os três desenham o modo livre juntos — alimento,
  descendência e marco. Aprovar o pacote C inteiro fecha o pós-jogo
  no papel sem construir nada ainda.
- Nenhuma das dez muda desfecho que o texto fecha, camada de certeza
  ou decisão já aprovada (1–5, catálogo, 16A/17A).

## Plano aprovado junto — blocagem dos animais

Na mesma conversa (2026-12-15), o dono pediu para colocar no plano:
animais primeiro como **esboço/blocagem nas dimensões finais** de
cada grupo — caixas, prismas, triângulos — populando o jogo, para
modelar de verdade depois sem mudar medidas nem envelope. Registro
completo em [DECISOES.md](DECISOES.md), seção "Plano aprovado —
animais primeiro como esboço (blocagem) nas dimensões finais".

Origem: [DECISOES.md](DECISOES.md) Partes II e III; urgências em
BASE-BIBLICA §11.2. Decisão registrada em 2026-12-15; a coordenação
repassa às frentes afetadas com o custo já mapeado em DECISOES.md.
