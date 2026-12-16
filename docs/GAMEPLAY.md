# Gameplay — núcleo de construção da arca

> **Estado vigente: rodadas 3–7.** As rodadas 1–2 abaixo são
> **histórico superado**, mantidas como registro de como o núcleo
> nasceu — **não integrar a partir delas**. O que mudou e manda hoje:
> selar a arca **não é vitória** (é o começo da viagem; vitória é a
> aliança, rodada 3); quem fecha a porta é Deus (Gn 7:16), então
> `sealArk` é transição do núcleo com alimento/embarque completos,
> **não botão do jogador**; modo **história** (padrão) não tem derrota
> por prazo nem por fome (rodada 4); contrato de cena/integração é o
> das rodadas 4 e 6; números de simulação vigentes são os da rodada 7.

> **Resoluções do catálogo aprovadas pelo dono (2026-12-15):** ocapis
> limpo/sete pares; gafanhotos/grilos limpos levíticos mantendo um par;
> formigas/abelhas/cupins como colônia fundadora (`unitKind`).
> **16A aprovado:** altar só com aves limpas presumidas — **38 grupos**
> (17 limpos terrestres + 21 aves presumidas; 12 não limpas prováveis e
> 14 incertas embarcam sete pares, mas não são oferecidas).
> **17A aprovado:** total declarado **1.092 unidades de planejamento**.
> Quem integra lê da rodada 3 em diante.

## Rodada 1 — núcleo inicial (histórico superado pela rodada 3+)

Rodada 1 (frente gameplay/construção). Este documento descreve o núcleo
testável em `src/game/`, sem dependência de render, e como a cena deve
integrá-lo na rodada 2. Nenhuma lore nova: módulos, etapas e animais vêm dos
conceitos existentes em `concepts/arca/`.

## Fontes e limites

- **379 módulos** de `concepts/arca/modulos-construcao-v1.json`
  (`stage`/`kind`/`requires`), nas 6 etapas do brief
  (`construcao-modular-brief.md`): 1) terreno e berços, 2) base do casco,
  3) armações e piso inferior, 4) pisos intermediário/superior e rampas,
  5) laterais, porta e cobertura, 6) recintos, depósitos e alojamentos.
- **162 grupos / 1.092 unidades de planejamento** de
  `concepts/arca/dimensoes-animais-jogo-v1.json`, com pavimento de cada grupo.
- **190 árvores** do canteiro (`terreno-v2.md`), com oficina e estoque de
  madeira já previstos no terreno.
- Materiais: madeira de gofer e betume (Gênesis 6:14; `brief-astra.md`).
  O manifesto deixa `materials: null` e `recipe_status: not_balanced` de
  propósito; as receitas em `src/game/catalog.ts` são o balanceamento
  inicial desta frente, não medidas históricas. A fonte física do betume
  não está definida nos conceitos — por ora é coleta genérica no canteiro.
- O kit modular GLB segue com a escala errada conhecida (269 m × 135 m);
  o núcleo usa só os IDs/dependências do manifesto, não a geometria.

## O loop fechado

```text
derrubar árvore ──► carregar (capacidade) ──► depositar no estoque do canteiro
      ▲                                                    │
      │                                                    ▼
      └──── tempo de jogo avança ◄── trabalhar no módulo ◄── entregar material
                                                                 (dependências ok)
obra completa por pavimento ──► abrir porta ──► embarcar grupo a grupo
      ──► todos dentro ──► selar a arca (vitória)   ← SUPERADO (rodada 3)
prazo esgotado em qualquer ponto ──► derrota        ← só modo padrão (rodada 4)
```

> **Superado:** o loop vigente é construção → embarque → alimento →
> selamento (porta fechada por Deus, Gn 7:16) → viagem → saída →
> altar → holocausto → aliança (vitória). Ver rodada 3.

1. **Coletar**: `harvestTree` derruba uma das 190 árvores e enche a carga;
   `collectPitch` coleta betume. Ambos consomem tempo de jogo.
2. **Transportar**: a carga tem capacidade (`carryCapacity`, padrão 20);
   `depositCarried` move tudo para o estoque do canteiro. É o vaivém
   floresta → estoque que dá corpo ao ciclo da madeira.
3. **Erguer módulos**: `deliverMaterial` entrega do estoque ao módulo
   (só se as dependências `requires` estiverem concluídas, no máximo o que
   falta da receita); `workOnModule` aplica tempo de trabalho e conclui o
   módulo, consumindo o entregue. Estados por módulo, como no brief:
   `bloqueado → disponivel → em_construcao → concluido`.
4. **Embarcar por grupo**: `embarkGroup` exige porta construída e aberta,
   rampas internas para os pavimentos 2/3 e o recinto do grupo pronto.
   Dos 162 grupos, 128 têm módulo-recinto próprio (`animal_key` no
   manifesto); os 34 restantes ocupam recintos planejados dentro dos módulos
   estruturais e exigem todos os recintos do seu pavimento concluídos.
   O embarque pode começar por pavimento antes de a obra inteira terminar.
5. **Fechamento** *(superado na rodada 3)*: `sealArk` só aceita com os
   379 módulos concluídos e os 162 grupos dentro — e, desde a rodada 3,
   também exige alimento armazenado e **inicia a viagem, não vence**.
   A porta comum abre/fecha com `setDoorOpen` (é a mesma dobradiça da
   prévia atual); o fechamento final é evento do relato (Gn 7:16).
6. **Derrota** *(superado na rodada 4)*: passar de `deadlineSeconds`
   encerra em derrota **só no modo padrão**; no modo história (padrão
   do jogo) o prazo é referência de pressão, nunca derrota.

Fases derivadas do progresso (`phaseOf`): `preparacao → casco → pavimentos
→ fechamento → interior → embarque → selada` (ou `prazo_esgotado`), com
`nextObjective` gerando o texto de objetivo para o HUD.

## Economia e tempo (balanceamento inicial)

| Item | Valor |
|---|---|
| Custo total das receitas | 2.458 madeira + 226 betume |
| Madeira disponível | 190 árvores × 16 = 3.040 (sobra ~24%) |
| Trabalho total dos 379 módulos | ~23,3 h de tempo de jogo |
| Embarque das 1.092 unidades | ~9 h (30 s/indivíduo) |
| Prazo padrão | 24 h de tempo de jogo (rodada 2, ver abaixo) |
| Capacidade de carga | 20 (⇒ ~123 viagens só de madeira) |

Os números vivem em `defaultConfig` (`src/game/state.ts`) e na tabela de
receitas por `kind` (`src/game/catalog.ts`); tudo é injetável via
`GameContext`, o que os testes usam para jogar o loop inteiro num catálogo
mínimo. Ponto de atenção da rodada 1: 123 viagens de transporte seria grind se
fosse só o jogador. A rodada 2 resolve com os ajudantes da família
(abaixo); carroça/estoque móvel ficam para depois, se ainda faltar fôlego.

## Arquitetura

```text
src/game/
  catalog.ts   módulos/animais dos conceitos + receitas por kind
  state.ts     GameState serializável, config, seletores (fase, objetivo…)
  actions.ts   ações puras: (estado) -> { estado novo, eventos } | GameError
  helpers.ts   ajudantes da família: ordens, ciclos, necessidade restante
  simulation.ts simulação de balanceamento headless (política de ordens)
  save.ts      serialize/deserialize versionado, validado contra o catálogo
  index.ts     superfície pública
  game.test.ts 13 testes: catálogo, loop até a vitória, derrota, save
  helpers.test.ts 8 testes: ajudantes, pressão, simulação no catálogo real
```

Regras do núcleo:

- **Puro e determinístico**: sem render, sem relógio real, sem aleatoriedade.
  Ações nunca mutam o estado recebido; erros de regra são `GameError` com
  `code` estável para a UI traduzir.
- **Eventos** (`modulo_concluido`, `grupo_embarcado`, `vitoria`, …) são o
  canal para som/animação/HUD reagirem sem o núcleo conhecer a cena.
- **Save** é JSON puro com envelope versionado. Carregar valida contra o
  catálogo: IDs desconhecidos são descartados e módulos novos entram
  zerados, para o save sobreviver a atualizações de conteúdo. Onde gravar
  (arquivo no desktop/Steam, `localStorage` na prévia web) é da camada de
  plataforma.

## Integração na cena (rodada 2 — histórico superado pelas rodadas 4 e 6)

> **Superado:** o contrato vigente de integração é o da rodada 4
> (`integration.ts`) + rodada 6 (`scene-contract.ts`). Em especial,
> tecla E na porta é `setDoorOpen` — **`sealArk` não é ação do
> jogador**; é a transição do núcleo quando obra, embarque e alimento
> estão completos e a porta se fecha (Gn 7:16).

Quem integrar (`ArcaScene`/`ArcaPage`) deve:

1. Criar o estado com `createGame()` e guardá-lo num store/ref da página;
   despachar ações nos pontos de interação já existentes (tecla E na
   porta → `setDoorOpen`; proximidade de árvore/estoque/módulo →
   `harvestTree`/`depositCarried`/`deliverMaterial`+`workOnModule`).
2. Mostrar/esconder a geometria de cada módulo conforme `moduleState`
   (concluído = visível; em construção = parcial/fantasma; bloqueado =
   oculto), casando o ID do manifesto com o nó do GLB modular — depois que
   a frente do asset corrigir a escala do kit (269 m → 135 m). Até lá, a
   prévia com o exterior v9 continua sendo o modo "arca finalizada".
3. HUD a partir dos seletores: `nextObjective`, `stageProgress`,
   `constructionFraction`, `embarkFraction`, carga/estoque e prazo
   restante (`config.deadlineSeconds - state.elapsedSeconds`).
4. Animais: grupo embarcado sai do staging e aparece no recinto planejado
   (`animalPlacements` já posiciona as 1.092 unidades); grupo fora fica no
   canteiro. A condução até o recinto é animação da cena; o núcleo só
   registra o embarque e cobra o tempo.
5. Persistir com `serializeGame`/`deserializeGame` no fechamento e em
   checkpoints (ex.: a cada `modulo_concluido`).

## Testes

```bash
npx vitest run src/game/game.test.ts src/game/helpers.test.ts
```

21 testes cobrindo: integridade do catálogo real (379/162/1.092,
dependências válidas, floresta cobre o custo), loop completo até a vitória
num catálogo mínimo, capacidade de carga/estoque, derrota por prazo,
imutabilidade das ações, bloqueios de embarque no catálogo real,
round-trip/corrupção/tolerância do save, ordens/ciclos dos ajudantes,
determinismo, avisos de pressão e a simulação de balanceamento completa.

## Rodada 2 — ajudantes, pressão e balanceamento provado (histórico; números superados na rodada 7)

### A família trabalha

As 8 pessoas do conceito: Noé é o jogador e os outros 7 (esposa, Sem,
Cam, Jafé e as três noras) são ajudantes do núcleo, sem render nem
posição. Cada um tem eficiência própria (0,85–1,10, placeholder) e uma
ordem vigente, trocável com `assignHelperOrder` (não interrompe a tarefa
em curso; vale do próximo ciclo):

- `coletar_madeira` / `coletar_betume`: coleta, transporta e deposita no
  estoque em ciclo. Para sozinho quando a necessidade restante
  (`remainingNeed`: receitas não entregues − estoque − cargas − reservas)
  zera — ninguém derruba a floresta inteira sem precisar. Árvore e
  material são reservados no início da tarefa, sem disputa duplicada.
- `transportar`: leva do estoque ao primeiro módulo disponível com
  material faltando (ordem do catálogo), reservando no estoque ao sair;
  se o módulo concluir no caminho, o material volta ao estoque.
- `trabalhar`: ergue o primeiro módulo disponível com receita completa;
  vários ajudantes podem trabalhar no mesmo módulo.

Os ajudantes progridem quando o tempo de jogo avança — `tick` ou a
duração de qualquer ação do jogador — em fatias de 30 s em rodízio pelo
elenco, para ninguém ficar cego a uma entrega feita no mesmo tick e a
ordem do elenco não virar vantagem. Eventos: `ordem_atribuida`,
`ajudante_depositou`, `ajudante_entregou` e o mesmo `modulo_concluido`.
Ordens/fases/tarefas entram no save; save antigo sem ajudantes carrega
com o elenco zerado.

### Pressão do prazo

Ao cruzar 50%, 75% e 90% do prazo, o núcleo emite `pressao_prazo`
(fração + segundos restantes), uma vez por fração — é o gancho honesto
para a cena mostrar a chuva se aproximando, sem lore nova: o prazo já é
a chuva. Junto da derrota não há aviso redundante. *(Leitura superada
nas rodadas 3–4: estação/prazo não é presságio do dilúvio e, no modo
história, estourar o prazo não derrota.)*

### Simulação de balanceamento

`simulateBalance()` joga a economia inteira headless com uma política
simples de ordens (mais eficientes trabalham; transportadores conforme o
estoque; coletores conforme a necessidade) e o jogador só abrindo a porta
e embarcando grupos enquanto a família constrói. Resultado no catálogo
real, com os números atuais:

| Métrica | Valor |
|---|---|
| Resultado | vitória (379 módulos, 162 grupos) |
| Duração total | **19,55 h** de tempo de jogo |
| Prazo | 24 h (folga de 4,45 h, ~23% sobre a simulação) |
| Árvores derrubadas | 154 de 190 |
| Viagens de coleta dos ajudantes | 183 |
| Viagens de entrega estoque→módulo | 523 |
| Viagens do jogador | **0** (o grind solo de ~123 some) |
| Avisos de pressão disparados | 2 (50% e 75%) |

Ajuste de placeholder registrado: o prazo caiu de 40 h (rodada 1, pensado
para o jogador solo, que somaria ~45 h de tarefas em sequência) para
**24 h** — com a família a obra fecha em ~19,5 h, então 40 h não gerava
pressão nenhuma. 24 h mantém folga para um jogador menos ótimo que a
política da simulação e faz os avisos de pressão existirem. Se o
playtest mostrar aperto, o número a mexer é `deadlineSeconds` em
`defaultConfig`, não as receitas.

Integração na cena (próxima rodada): UI de ordens por ajudante
(`assignHelperOrder`), animação por `phase`/`targetModuleId`, HUD de
prazo reagindo a `pressao_prazo`.

## Rodada 3 — base bíblica aprofundada: alimento, viagem e aliança

Direção do dono (2026-12-15): seguir a base bíblica e aprofundar o que
fica em aberto nela. Cada decisão do núcleo marca sua camada:
**[texto]** o relato afirma · **[inferência]** dedução de datas/leitura
adotada · **[tradição]** leitura recebida registrada nos conceitos ·
**[especulação]** mecânica nossa onde o texto silencia. A frente 9 escreve
`docs/BASE-BIBLICA.md`; este núcleo já nasce alinhado a essas camadas e
deve ser conferido contra ele quando existir.

### O que mudou no loop

Selar a arca **não é mais a vitória**: é o começo da viagem. O arco
completo agora é construção → embarque → alimento → selamento → viagem →
saída → altar → holocausto → aliança (vitória).

1. **Alimento (Gn 6:21) [texto]** — `gatherFood` armazena "dias de
   provisão" (unidade abstrata da arca inteira [especulação]) antes de
   selar; `sealArk` recusa abaixo de `minFoodDaysToSeal` (180). A viagem
   consome 1 dia de provisão por dia em ração normal.
2. **Puros, aves e casais (Gn 7:2-3)** — catálogo classifica os 162
   grupos: **17 limpos terrestres + 47 aves** com 14 indivíduos (sete pares, leitura
   adotada no `brief-astra.md` [tradição/inferência]) e **98 grupos de um par** com
   2. A classificação dos grupos modernos por quantidade+postura é
   [inferência]; Levítico 11 é posterior à narrativa.
3. **Viagem jogável (`src/game/voyage.ts`)** — marcos [texto] com dias
   [inferência] das datas de Gn 7:11 a 8:14 (~370 dias dentro):
   chuva até o dia 40, águas prevalecendo até 150, cumes ~223, abertura (challon, distinta da tsohar) e
   corvo ~263, superfície seca ~314, terra seca 370. Decisões do jogador
   onde o texto deixa espaço [especulação mecânica]: ração
   (racionada/normal/generosa), rotina de cuidado, quando abrir a abertura (challon)
   e enviar as aves, quando sair. Pomba: até 3 envios com espera mínima
   de 7 dias [texto, Gn 8:10,12]; resultado pelo dia — volta, folha de
   oliveira, não volta. Enviar cedo demais gasta envio. Sem alimento, a
   condição cai e zerar é derrota por fome: selar subabastecido é decisão
   com consequência, não bloqueio absoluto.
4. **Epílogo (Gn 8:15-9:17)** — saída, altar e holocausto de **um
   indivíduo de cada grupo elegível do altar** (38 no catálogo atual; restam 13 de
   cada grupo — é para isso que servem os sete pares [inferência]);
   casais nunca são oferecidos. Aliança fecha o jogo: vitória.
5. **Cronologia honesta** — dois relógios separados e documentados: a
   obra corre em horas de jogo contra o prazo de 24 h [especulação de
   balanceamento; o texto não dá prazo de construção]; a viagem corre em
   dias do relato (~370) sem prazo, consumindo provisão. Não fingimos que
   24 h de obra são o tempo histórico da construção.

### Simulação com o arco completo

`simulateBalance()` agora também armazena 380 dias de provisão, viaja
seguindo os marcos (corvo, pomba, folha, não volta), sai no dia 370,
oferece os 38 e vence pela aliança:

| Métrica | Valor |
|---|---|
| Obra + embarque + alimento | **21,66 h** (prazo 24 h, folga 2,34 h) |
| Provisão armazenada | 380 dias |
| Viagem | 370 dias |
| Holocausto | 38 grupos (17 limpos terrestres + 21 aves limpas presumidas) |
| Resultado | vitória (aliança) |

Save: `foodDays`/`voyage` entram no envelope v1 como campos opcionais;
save antigo carrega zerado/sem viagem, e save de "vitória" pelo selamento
antigo permanece vitória. Testes: `src/game/voyage.test.ts` (6) +
ajustes em `game.test.ts`; suíte da lane 27/27.

## Rodada 4 — sociedade, dificuldade e contrato de integração

Alinhamento com `BASE-BIBLICA.md`, `NARRATIVA.md` e `CODICE.md` (frente 9).
**Divergência resolvida:** a conta era 18 limpos + 45 aves porque
avestruzes/emas têm postura `ereto` no catálogo de dimensões e caíam
como "limpos" na classificação por regex. São aves ratitas: o correto é
**17 limpos quadrúpedes + 47 aves = 64 grupos de sete pares** no
embarque; holocausto de **38 grupos** pela decisão 16A. Camadas: [texto] sete
pares de limpos/aves (Gn 7:2-3); [inferência] classificar os grupos
modernos do catálogo — Levítico 11 é posterior à narrativa.

### Pregação e vizinhos sem vilão

`src/game/society.ts`: 5 arquétipos de ofício de Gn 4 (pastor, músico,
ferreiro, agricultor [inferência] e o velho que ouviu de Enoque
[especulação]), sem nome próprio como fato. `preachToNeighbors` custa
30 min de tempo de jogo (a família segue trabalhando) — esse é o
trade-off honesto de 2Pe 2:5. **Não há contador de conversão,
recompensa por debate nem recrutamento**: o texto fecha em oito pessoas.
O que muda é o tom (`neighborStance`, `farewellTone`): escárnio e
indiferença viram silêncio/despedida pesada no beat 9.

Troca simples por escambo, sem moeda (vazio do texto): 3 ofertas com
estoque limitado (`tradeWithNeighbor`, `availableTrades`) — madeira↔
betume, alimento↔madeira, betume↔alimento. Eventos da sociedade
disparam deterministicamente por fração da obra (curiosidade 10%, dia de
troca 35%, oferta de ajuda 55%, escárnio/indiferença 75%, silêncio do
velho 90%), nunca combate/sabotagem; a violência do mundo é pano de
fundo da cena, fora do núcleo. A ajuda é temporária (um dia, paga em 2
dias de provisão, `respondToHelpOffer`) e o vizinho vai embora — mão de
obra permanente enfraqueceria o elenco dos oito.

### Modos de dificuldade

Conforme NARRATIVA §5.10/CODICE (decidido): **`historia` é o
padrão** — sem derrota por prazo, sem derrota por fome e sem morte de
grupo (condição da viagem tem piso 5; penúria é pressão narrativa). O
texto não apresenta Noé falhando. **`padrao`** mantém prazo de 24 h,
avisos de pressão e derrotas como desafio opcional. Números de
balanceamento são os mesmos nos dois; `createGame(..., { difficulty })`
escolhe, e a simulação de balanceamento roda em `padrao` sem pregação
(segue 21,66 h, folga de 2,34 h). Save antigo sem o campo carrega como
`padrao` para não mudar a regra no meio da partida.

### Contrato de integração (`src/game/integration.ts`, versão 1)

Cena, HUD, códice e conquistas consomem só estado + eventos + estes
seletores; IDs são estáveis (renomear exige migração registrada aqui):

- `objectiveSnapshot(state)` — ID estável do objetivo, fase, texto,
  frações de obra/embarque, alimento, dia da viagem e prazo restante
  (`null` no modo história).
- `beatOf(state)` — beat narrativo 1..19 (NARRATIVA §3) derivado do
  estado; `codexUnlocks(state)` — verbetes de `CODICE.md` por beat,
  retroativo para save antigo, sem spoiler (aliança só no fim).
- `achievementUnlocks(state)` — conquistas de
  `desktop/steam/achievements.cjs` deriváveis do estado (retroativas;
  rodada 8: 29 das 32, ver abaixo); quem chama a ponte Steam é a
  plataforma. `statsSnapshot(state)` — estatísticas com os mesmos IDs.
- `EVENT_TYPES` — tipos de evento estáveis das ações/viagem/sociedade
  para cena/HUD/som assinarem.

Testes: `src/game/society.test.ts` (9 novos) — pregação sem conversão,
escambo limitado, eventos/ajuda, história sem derrota, save
compatível e contrato. Suíte da lane: **36/36**.

## Rodada 5 — o ano dentro jogável

Implementa `docs/ANO-DENTRO.md` no núcleo (`src/game/year-inside.ts`),
com as 10 recomendações da base bíblica aprovadas pelo dono (2026-12-15):
pressão leve no ano sem morte de grupo, história como modo padrão,
Gênesis como espinha. Camadas: **[texto]** marcos/datas de Gn 7–8, porta
fechada por Deus (7:16), alimento armazenado (6:21), os oito saem vivos;
**[inferência]** calendário de meses de 30 dias e classes de manejo;
**[tradição]** vigília dos noturnos ecoa Sanhedrin 108b, só etiquetada no
códice; **[especulação]** rondas/prioridades/sinais como mecânica.

### Comprimento por fase e modo (parametrizado)

O ano não é simulado dia a dia: cada fase tem dias jogáveis
representativos ligados por passagem narrada no diário. Configurável em
`GameConfig.insidePlayableDays` (1–8 por fase, validado); história
comprime mais que padrão, sem mudar nenhum marco do relato:

| Fase | História | Padrão |
|---|---|---|
| Chuva (Gn 7:12) | 3 | 4 |
| Águas prevalecem (7:24) | 3 | 5 |
| Repouso e baixa (8:1–5) | 3 | 4 |
| Aves (8:6–12, ritmo de 7 dias) | 3 | 4 |
| Cobertura e espera (8:13–17) | 2 | 3 |
| **Total planejado** | **14 dias** | **20 dias** |

`playableDayDates(schedule)` expõe as datas internas; completar a
vigília de um dia jogável consome provisão e narra até o próximo.
`advanceVoyage(days, { care })` continua sendo a passagem narrada entre
dias jogáveis (envios da pomba, espera final).

### O dia: três rondas + vigília

`performInsideRound(state, priorities, catalog)` joga uma ronda —
amanhecer, meio-dia, entardecer, vigília. O jogador distribui até 4
prioridades (2 na vigília, uma pessoa acordada em rodízio pelos oito,
Noé incluído; exaustão reduz a capacidade da ronda seguinte). Tarefas:
água/cochos, ração dos diurnos, ração dos noturnos, ração abstrata dos
carnívoros, limpeza/compostagem, substrato/vedação, manutenção/faixa de
luz, sinais/quarentena, refeição/descanso. Tarefa fora da sua hora não
rende (`tarefa_fora_de_hora`): diurno não come de noite, ninguém põe a
mão no recinto do carnívoro na vigília. A decisão jogável é *o que fica
para amanhã* — recurso escasso é tempo e descanso da família.

### Cuidado por classe, sinal antes de número

Os 162 grupos caem em 7 classes de cuidado (`careClassOf`): grandes
herbívoros, rebanho limpo, carnívoros, pequenos mamíferos, aves (47),
répteis/anfíbios, insetos/invertebrados. Cada classe tem necessidade
principal por ronda; atendida, o sinal assenta; esquecida, sobe um
degrau nomeado — `calmos → inquietos/baia_umida/ar_pesado →
nao_comeu/quieto_demais → sinal_de_doenca`. A interface lê só o sinal
(`insideSnapshot`, também em `objectiveSnapshot().inside`): **sem
porcentagem de felicidade/saúde, sem barra de dias restantes** (só a
data interna, "ano 600, mês 2, dia 17") **e sem contador de fé** —
refeição comum é cena e descanso nomeado, não medidor.

Doença é sinal com exceção nomeada: um grupo da classe vai para o recinto
de observação (`sinais_e_quarentena` → `quarentena_iniciada`) e se
recupera em duas rondas de cuidado. **Nenhum grupo morre, nenhum par
único se perde, ninguém do elenco morre** — nos dois modos. Passagem
narrada sem cuidado acumula sinal do mesmo jeito; com cuidado, assenta.

### Carnívoros e resíduos: as duas decisões aprovadas

- **Ração dos carnívoros abstrata**: subestoque próprio (~15% da
  provisão ao selar, balanceamento) com preparo fora de cena. Sem abate
  de animal embarcado, sem caça interna, sem origem afirmada na
  interface; o códice registra o vazio do texto (Gn 6:21).
- **Compostagem selada**: limpeza move o resíduo para o recinto de
  compostagem selada do pavimento inferior; substrato seco compacta e
  veda. A porta nunca abre para descarte (Gn 7:16); esvazia só na saída,
  como adubo do mundo novo.

### Contrato, save e simulação

Eventos novos estáveis em `EVENT_TYPES`: `ronda_concluida`,
`tarefa_fora_de_hora`, `sinal_cuidado`, `doenca_sinalizada`,
`quarentena_iniciada`, `recuperacao`, `compostagem_selada`,
`refeicao_familia`, `vigilia`, `passagem_de_tempo`. Save: `voyage.inside`
entra no envelope v1; save antigo de viagem migra com o comprimento do
modo da partida e sinais calmos, sem mudar dia nem provisão.

`simulateBalance(ctx, step, difficulty)` agora joga o arco inteiro nos
dois modos, incluindo os dias representativos com política de
prioridades da família: vitória pela aliança nos dois, 370 dias de
viagem, 38 grupos no holocausto; história planeja 14 dias jogáveis e
completa menos que o padrão (20), sem sinal de doença na política boa.

Testes: `src/game/year-inside.test.ts` (10 novos) — classes 162/7,
rondas+vigília+passagem, comprimento por modo, sinal sem número,
doença/quarentena/recuperação sem morte, compostagem selada e ração
abstrata, determinismo, passagem com/sem cuidado, save/migração e
simulação nos dois modos. Suíte da lane: **46/46**.

## Rodada 6 — contrato de integração com a cena

`src/game/scene-contract.ts` (versão 1, aditivo ao contrato da rodada 4;
nenhum campo novo no estado, save intacto). A cena desenha a obra e a
chegada dos animais lendo snapshots e despachando ações; o núcleo segue
sem render, relógio real ou aleatoriedade.

### Construção por módulo: posição, etapa, material, visual

`constructionSnapshot(state)` devolve os **379 módulos** na ordem do
catálogo, cada um com etapa (1–6), `kind`, receita (madeira de
gofer/betume), entregue/faltante, frações de material e de trabalho,
dependências pendentes, ajudantes no módulo e `canDeliver`/`canWork`.
O estado visual traduz a regra para desenho:

`oculto` (bloqueado) → `fantasma` (disponível, sem material) →
`recebendo_material` (pilha crescendo) → `pronto_para_trabalhar`
(receita completa) → `erguendo` (`revealFraction` linear com o
trabalho; easing é da cena) → `solido` (concluído).

Posição vem da âncora do manifesto (`anchor` agora no `ModuleDef`), com
**precisão declarada** em `modulePlacement`, sem inventar coordenada:

| Precisão | Módulos | O que a âncora dá |
|---|---|---|
| `recinto` | 128 | posição real x/y/z do recinto (Blender) |
| `secao_longitudinal` | 246 | só o x da seção de ~5 m; y/z zerados na fonte |
| `sem_ancora` | 5 | acessos (porta, rampas, entrada) e depósitos: `[0,0,0]` na fonte |

`sceneAnchor` converte Blender Z-up → cena Y-up como `(x, z, -y)`, mas
só é posição final nos recintos; nos demais a cena resolve pelo nó do
GLB/`kind` (o manifesto avisa: usar os transforms do GLB, não as
âncoras). `sectionIndex`, `side` (BB/BE) e `deck` (1–3, quando o
kind/ID declara) acompanham para agrupar e filtrar. Resumo do snapshot:
contagem por estado visual, fração por etapa e módulos interagíveis;
`diffModuleVisuals(anterior, novo)` lista só os nós que mudaram, para a
cena não reconstruir os 379 por frame.

### Chegada ordenada dos animais

Sem caça nem captura (Gn 6:20; 7:9 [texto]; ordem [especulação de
design]): o desafio é preparar o lugar, e o grupo vem quando o recinto
está pronto. `animalArrivalQueue(state)` lista os **162 grupos** na
ordem de chegada — pavimento 1 → 2 → 3, ordem do catálogo dentro do
pavimento — com status por grupo (`embarcado`, `pronto_para_chegar`,
`aguardando_porta`, `aguardando_rampa`, `aguardando_recinto`), posição
na fila e entre os prontos, bloqueios legíveis, estimativa de tempo de
condução e soma acumulada dos prontos. `nextAnimalArrival` é o próximo
da vez; `embarkNextAnimal` embarca um (a cena chama ao fim da animação
de chegada; sem grupo pronto é no-op, não erro) e
`embarkReadyAnimals(state, ctx, maxGroups?)` embarca em sequência
respeitando a fila, cada um cobrando seu tempo de jogo.

### Tick parametrizado da cena

`sceneTick(state, frameDeltaSeconds, { ctx, speed, paused,
maxFrameDeltaSeconds, maxGameSecondsPerTick, fixedStepGameSeconds,
carryGameSeconds })` converte o delta do frame em tempo de jogo
(padrão: 60 s de jogo por segundo real) e chama `tick` uma vez.
Pausado ou jogo encerrado não avança nem gera evento. Tetos descartam
hitch/aba oculta em vez de saltar o relógio (padrão: frame até 0,25 s,
até 30 s de jogo por chamada), reportando `requested/applied/discarded`
em segundos de jogo. Com passo fixo + `carryGameSeconds`/
`remainderGameSeconds`, a simulação fica independente da taxa de
frames: 30, 60 e 120 fps aplicam o mesmo total no mesmo tempo real
(provado em teste). Parâmetro inválido (negativo, NaN, velocidade ≤ 0)
é recusado sem tocar o estado.

Testes: `src/game/scene-contract.test.ts` (14 novos) — 379 módulos com
precisões fechando 128/246/5, visual do fantasma ao sólido, diff,
fila 16/47/99 por pavimento, porta/rampa/recinto como status,
embarque um a um e em sequência, equivalência sceneTick ≡ tick,
pausa, tetos, passo fixo em 30/60/120 fps e save compatível.

## Rodada 7 — estações e carro de bois (decidido — DECISOES 6–7 aprovadas)

Implementa as perguntas 6 e 7 de `docs/DECISOES.md`, **aprovadas pelo
dono em 2026-12-15 (17/17)**. Os dois sistemas seguem parametrizados em
`GameConfig` para teste/balanceamento; desligar devolve o comportamento
anterior sem tocar save nem estado, mas o padrão decidido é ligado.

- `seasonsEnabled: false` → efeitos neutros, sem evento de virada,
  `seasonSnapshot`/`objectiveSnapshot().logistics.season` = `null`.
- `oxCartEnabled: false` → teto de transporte em trenó/jumento
  (opção B da pergunta 7); adquirir o carro é recusado e um carro já
  existente em save não é usado enquanto desligado.

Camadas: **[texto]** alternância de estações prometida em Gn 8:22;
gado e tendas em Gn 4:20. **[inferência]** ano de inverno chuvoso e
verão seco do Crescente Fértil (MUNDO §6) e carro de bois de roda
maciça de tábuas cavilhadas, eixo fixo e canga (OFICIOS §6).
**[especulação]** ciclo comprimido, multiplicadores, custos,
capacidades e atolamento. Seis estações rabínicas seguem **tradição**
de códice, nunca calendário de HUD.

### Estações com efeito mecânico leve (`src/game/logistics.ts`)

Um ciclo de `seasonCycleSeconds` (padrão 8 h de jogo) representa um ano
de obra comprimido, começando nas **primeiras chuvas** (`seasonStart`),
alinhado ao ambiente (frente 5, `valleySeasonAt`): mesmo marco zero e
mesmas fronteiras do ano — primeiras chuvas [0, 0,18), inverno
[0,18, 0,45), primavera [0,45, 0,68), verão seco [0,68, 1).
`seasonSnapshot().cycleFraction` é a fração que o ambiente consome
direto, então paleta e efeito mecânico nascem na mesma estação
(vigia de coerência V7). A virada emite
`estacao_mudou` uma vez, e o avanço de tempo segmenta na virada para
tarefa nova já render pela estação nova. Nenhuma estação trava o
jogador: sempre há trabalho que ela favorece (MUNDO §6.2).

| Estação | Efeito mecânico leve |
|---|---|
| Verão seco | Betume coleta 15% mais rápido e aplica 12% melhor; resto neutro |
| Primeiras chuvas | Madeira úmida: capacidade −5%; transporte +5% de tempo; betume frio +5%; alimento −5% |
| Inverno chuvoso | Corte/transporte +5%; trabalho sob cobertura +10%; betume +5%; carro acumula lama |
| Primavera | Corte/transporte −10%; alimento −5%; escambo entrega +25% (aldeia na colheita) |

Estação não é presságio do dilúvio, não muda o desfecho e não vira
contagem regressiva: `seasonSnapshot` expõe estação, efeitos e fração
do ciclo para paleta/HUD.

### Transporte: ombro → trenó/jumento → carro de bois

Progressão de meio de obra, um equipamento por família (quem usa
reserva; os demais vão de ombro):

| Transporte | Libera | Custo | Capacidade/viagem | Duração base |
|---|---|---|---|---|
| Ombro e vara | início | — | 16 | 90 s |
| Trenó e jumento | 10% da obra | 8 madeira + 450 s | 20 | 105 s |
| Carro de bois | 20% da obra, após o trenó | 24 madeira + 2 betume + 900 s, ou troca por 12 dias de provisão | 64 | 105 s |

A viagem do equipamento é **rota**: enche a capacidade entregando em
vários módulos na trilha (`pendingDeliveries`, um `tripId` por viagem
física). Sem isso o salto não aparece, porque a receita de um módulo
só é pequena demais para a capacidade do carro. O carro também leva
lote maior de betume do afloramento (4x o lote de ombro; trenó, 2x).
Limites honestos: carro não entra na mata fechada (madeira segue no
ombro), não sobe a rampa e não embarca animal.

Atolamento é determinístico, sem sorteio: viagem de carro nas
primeiras chuvas acumula 1 de lama, no inverno 2; ao atingir o limiar
(6) o carro atola **depois de entregar** — material nunca se perde —
emite `carro_atolado` e só volta com `unstickOxCart` (480 s de família,
evento `carro_desatolado`). Trilha seca limpa a lama aos poucos.

Contrato: `objectiveSnapshot().logistics` traz estação, transporte,
capacidade, viagens e atolamentos; eventos novos estáveis em
`EVENT_TYPES`: `estacao_mudou`, `transporte_adquirido`,
`carro_atolado`, `carro_desatolado`. Save: `logistics` e a rota em
curso entram no envelope v1; save antigo carrega de ombro, na estação
que o relógio da obra indica.

### Simulação com e sem os sistemas decididos

`simulateBalance(ctx, step, difficulty, { seasonsEnabled, oxCartEnabled })`
joga o arco inteiro nos dois modos, com a política comprando o salto
quando há folga de estoque e desatolando o carro:

| Modo | Estações+carro | Resultado | Obra+embarque+alimento | Viagens de entrega | Viagens de coleta |
|---|---|---|---|---|---|
| história | ligado | vitória (aliança) | ~17,0 h | ~165 | ~188 |
| história | desligado | vitória (aliança) | ~17,2 h | ~185 | ~183 |
| padrão | ligado | vitória (aliança) | ~17,0 h | ~165 | ~188 |
| padrão | desligado | vitória (aliança) | ~17,2 h | ~185 | ~183 |

Ligado: 61 viagens de carro, 1 atolamento desatolado, 7 viradas de
estação. O efeito líquido é paridade de propósito: o salto logístico
paga o custo das estações, então desligar para teste não quebra o
balanceamento. A rota de entregas também derruba o total físico de
viagens de entrega frente às 523 da rodada 2 (contadas por módulo) e
a obra simulada cai de 21,66 h para ~17 h — a folga até o prazo de
24 h cresce para ~7 h. **Recalibrar o prazo segue decisão do dono**;
o núcleo não mexeu no prazo por conta própria.

Testes: `src/game/logistics.test.ts` (8 novos) — ordem/desligamento
das estações, virada como evento único, efeitos de inverno/madeira
úmida/primavera, progressão e custos do transporte, troca do carro,
um carro só com rota 4x e atolamento determinístico, save antigo/novo
e a matriz de simulação história/padrão × ligado/desligado.

## Rodada 8 — beat 7 (estoque) fechado e conquistas pendentes

### Estoque no contrato

`stockSnapshot(state)` (também em `objectiveSnapshot().stock`, `null`
na viagem) fecha o beat 7 para HUD/cena sem total digitado fora do
núcleo: dias de provisão armazenados (Gn 6:21), mínimo de selagem
(180, `config.minFoodDaysToSeal`), meta do ano inteiro (370 dias,
`STOCK_TARGET_FOOD_DAYS` = marco da terra seca), faltas e frações
para os dois, tulhas/depósitos (`storage_accommodation`: feitos,
total, prontos), estimativa do subestoque abstrato dos carnívoros
(~15%, fora de cena, origem não afirmada) e `beatComplete` (meta +
tulhas prontas). Selar no mínimo continua permitido — é metade do
ano e aperta a viagem; a meta é o beat fechado, não uma trava nova.

A recusa de selagem virou fonte única: `sealBlockers(state, catalog,
minFoodDays)` lista porta → animais → obra → alimento
subabastecido, na ordem; `sealArk` lança o primeiro bloqueio com a
mesma mensagem/código de antes (obra incompleta mantém o código
legado `animais_fora`), e o snapshot expõe a lista inteira +
`readyToSeal`. Quem fecha a porta segue sendo Deus (Gn 7:16); o
núcleo só recusa o gatilho subabastecido. `beatOf` ganhou o beat 9
(todos dentro + estoque no mínimo) antes da porta fechada e o beat 2
quando a obra sai do papel. A provisão no selamento fica registrada
em `voyage.foodDaysAtSeal` (save antigo migra com a provisão atual
como piso), para conquista/HUD não desligarem conforme o ano consome.

### Conquistas e estatísticas

`achievementUnlocks` emite agora **29 das 32** conquistas do desktop:
entraram as 14 que estavam "pendente" e derivam do estado —
`mundo_antes_das_aguas`, `o_chamado`, `casco_e_compartimentos`,
`faixa_de_luz` (piso superior + cobertura fechando), 
`betume_dentro_e_fora` (todo módulo com betume na receita),
`estoque_para_um_ano` (meta de 370, monotônica via
`foodDaysAtSeal`), `oito_pessoas`, `quarenta_dias`,
`repouso_nos_montes`, `primeiros_cumes`, `ramo_de_oliveira`,
`cobertura_removida`, `terra_seca` e `o_altar`. Fora, por desenho:
as 3 do códice (perfil de leitura da UI) e o arco/aliança (beat 18)
e o epílogo (19), sem conquista. `statsSnapshot` ganhou
`grupos_soltos`, `dias_dentro_da_arca` e `beats_concluidos`;
`verbetes_codice_lidos` segue da UI. **Handoff frente 7:** mover os
14 IDs e as 3 stats de "pendente" para "nucleo" em
`desktop/steam/achievements.cjs` (o teste de sincronia dela cobra).

Testes: `src/game/stock-achievements.test.ts` (9 novos) — snapshot e
bloqueios derivados, beat 7 fecha na meta, selagem subabastecida
recusada nos dois modos com a mensagem do contrato, 29 conquistas
no arco completo pré-aliança, stats novas e simulação história ×
padrão vencendo com estoque acima da meta e altar de 38 grupos.

## Rodada 9 — áudio do contrato por beat e testes pesados

### Eventos de áudio (`src/game/audio-events.ts`)

O núcleo não produz som (nenhum `AudioContext`, nenhum asset): entrega
a fonte única de quando cada som do plano da frente 7
(`desktop/lib/audio-plan.cjs`, 23 eventos) pode nascer. IDs, buses,
beats e `essential` espelham o plano e um teste de sincronia lê o
plano e cobra igualdade — divergiu, um dos dois está errado.

- `objectiveSnapshot().audio`: loops vigentes e janelas diegéticas
  condicionais do beat real (lira/chamada/trabalho só soam com fonte
  visível na cena; lira nunca é loop).
- `audioLoopTransition(a, b)`: só diferença de loops. Nenhum cue
  essencial nasce de transição de beat — entrar no beat 14 não
  dispara "[pomba pousando]" (vigia AV1) e a selagem não nasce do
  beat 10.
- `audioCuesForEvents(events, beat)`: cues derivados do evento real,
  deduplicados por id+variante. Selagem só de `viagem_iniciada`
  (Gn 7:16; porta do jogador é `porta-madeira`), embarque vira
  `animais-chegando`, sinal/doença vira `animal-sofrimento`, refeição
  abre a janela condicional da lira. **AZ1:** `corvo`, `pomba-pouso`
  (variante `ramo` quando volta com folha — som corta, sem acorde de
  item) e `pomba-afasta` são IDs separados, como desktop/UI; o ID
  combinado `corvo-pomba` não existe mais no núcleo. Derrota, vitória
  e aliança não têm sting: aliança só abre o loop `arco-mundo`.

### Testes pesados consolidados

Eram 10 simulações completas do arco em 5 arquivos, 8 duplicadas
exatas — a suíte da lane não fechava numa execução sob carga da onda.
As asserções vivem agora em `simulation.test.ts` (padrão) e
`simulation-historia.test.ts` (história), sem perda: cada combinação
única roda uma vez por arquivo. `simulateBalance` memoiza por
catálogo+config+passo+modo (pura e determinística; devolve cópia).
Caminho quente sem mudar resultado: `remainingNeeds` numa passada,
gargalo da política numa passada, rota do carro com mapa de
planejado, contagem de módulos e conjunto de embarcados no laço.
Números do relatório idênticos aos da rodada 7 (61 viagens de carro,
1 atolamento, 7 viradas; ~17 h com sistemas ligados).

## Rodada 10 — JS do núcleo enxugado sem mudar regra

O teto de JS embarcado (1.850.000 B) estourou pelo crescimento das
frentes (2.104.382 B medidos pela frente 7). A parte do núcleo era o
catálogo: `catalog.ts` importava os dois JSONs de conceito inteiros
(253.001 B de fonte) e embarcava campos editoriais que o gameplay
nunca lê — `materials`/`recipe_status` dos 379 módulos e as
referências/fontes dos 162 grupos.

- Novo `src/game/catalog-data.ts`: só os campos consumidos, em linhas
  compactas `a|b|c` (módulos: id/etapa/kind/dependências por
  índice/grupo/âncora; animais: id/nome/pavimento/quantidade/pousado).
  24.185 B de fonte no lugar dos 253.001 B dos JSONs.
- `buildCatalog()` lê as linhas e produz exatamente o mesmo
  `GameCatalog` — receitas, overrides aprovados (ocapis 14, 16A/17A),
  classes e âncoras intactos. Nenhuma regra mudou.
- Trava: `src/game/catalog.test.ts` deriva o esperado dos JSONs-fonte
  (que seguem a fonte editorial fora da lane) e cobra igualdade campo
  a campo. Se a fonte mudar, reprova até `catalog-data.ts` ser
  regenerado — inclusive a regeneração que aposenta o override do
  ocapi passa, porque a comparação já aplica o override.
- Medição (esbuild, bundle minificado do barrel `src/game/index.ts`):
  223.844 -> 102.410 B; só o catálogo: 147.255 -> 25.819 B. O esbuild
  não faz o tree-shaking de JSON que o Rollup faz, então o ganho no
  embarcado real é menor que o dessa régua (os campos mortos dos
  módulos, ~35–43 kB estimados); a confirmação no `vite build` fica
  para quando a árvore assentar — nesta rodada o build quebrou numa
  edição paralela de outra lane, fora do núcleo.
- `simulateBalance` segue exportado no barrel (API dos testes/QA) e
  já era eliminado do embarcado pelo tree-shaking (nenhum marcador
  dele nos chunks); não foi removido.

## Agente 3 (equipe de 4) — catálogo compacto v2, JS do núcleo

Continuação do enxugamento da rodada 10, sem cortar conteúdo nem
regra: `catalog-data.ts` ganhou codificação v2 (documentada no
cabeçalho do arquivo) e `buildCatalog()` decodifica produzindo
exatamente o mesmo `GameCatalog`.

- Módulos: id por dicionário de prefixos + sufixo; etapa derivada do
  kind (exceção `access`, com etapa explícita); `requires` como
  distância para trás em base 36; grupo do recinto por índice em
  `ANIMAL_ROWS`; âncoras por dicionário de valores exatos da fonte
  (float32 com ruído decimal — arredondar mudaria a âncora, o
  dicionário não muda valor nenhum).
- Animais: nome derivado do id quando possível (só 4 nomes com acento
  ficam explícitos); pavimento/quantidade/postura num código só.
- Fonte: 24.185 -> 13.744 B. Bundle minificado do barrel
  `src/game/index.ts` (esbuild, mesma régua da rodada 10):
  102.425 -> 90.846 B (**-11.579 B**). O teto de JS embarcado
  (1.850.000 B) não foi subido; a confirmação no `vite build`
  assentado fica com a coordenação/QA.
- Trava mantida: `catalog.test.ts` deriva o esperado dos JSONs-fonte
  e cobra igualdade campo a campo (ids, etapas, kinds, requires,
  grupos, âncoras exatas; totais 1.092, 64x14, 98x2).
- Bug encontrado ao fechar a suíte: `seasonYearPhase` arredondava
  0,9999999996 para 1,0 sem wrap; a 60 s da virada do ciclo de 8h,
  `secondsUntilNextSeason` devolvia 0 e o `advanceTime` segmentava em
  fatias de 0 s para sempre — o embarque em sequência dos 162 grupos
  travava no grupo 120 (cormorões). Correção na causa (fase 1 vira 0,
  início do ciclo seguinte) + guarda anti-segmento-zero no
  `advanceTime` + teste de regressão em `logistics.test.ts`. Nenhuma
  regra de estação mudou: fronteira exata já era a estação nova.

## Agente 3 (equipe de 4) — calloutCue UI→cena + enxugar JS

- A UI agora passa `calloutCue` à cena (`ArcaPage` → `ArcaScene` →
  Noé/família) nascido da **mesma declaração** que dispara som no bus
  `vozes` e legenda: `calloutCue(declaration, id)` em
  `src/ui/audioSettings.ts`, id novo por evento (avatar não repete id
  e recusa beat divergente, fail-closed). O cue fica até o próximo
  evento, então chamada feita com painel aberto (cena pausada)
  gesticula ao voltar; gesto e legenda não dependem mais do contexto
  de áudio estar rodando — cooldown só conta quando o som tocou.
  Fecha o resíduo "cena sem callout" da vigia.
- Enxugamento sem cortar conteúdo/regra (tuplas/helpers, objetos
  reconstruídos idênticos — snapshot JSON antes/depois igual):
  buses/volumes e eventos essenciais (`audioSettings.ts`), receitas
  essenciais/ambiente/lira/chamadas (`audioEngine.ts`) e catálogo de
  eventos de áudio do núcleo (`src/game/audio-events.ts`).
- Medição esbuild bundle+minify: `audioSettings` 43.887 → 43.477 B
  (já com o helper do cue), `audioEngine` 51.610 → 50.846 B,
  `audio-events` 4.426 → 3.548 B, barrel `src/game/index.ts`
  90.867 → 89.993 B (**-874 B** no núcleo; teto de 1.850.000 B não
  subido, confirmação no build assentado com a coordenação/QA).
- Prova: `tsc -b` global limpo; suíte da lane `src/ui` + `src/game`
  **219/219 verdes** (inclui teste novo do cue e a sincronia do
  catálogo de áudio com o plano).

## Agente 3 (equipe de 4) — i18n/códice/diário enxutos + objetivo honesto

- `src/ui/i18n.ts`: strings PT agrupadas por prefixo de chave
  (`PT_GROUPS`); o prefixo mora uma vez só, `PT` reconstrói as 388
  chaves completas e `ShellStringKey` deriva dos grupos, então `t()`
  segue checado em compile-time. EN segue valores na ordem achatada.
- `src/ui/codexData.ts`: dicionários para nota de camadas e camada de
  bloco; referência "Gênesis …" guarda só o resto (espaço inicial
  marca o prefixo na reconstrução).
- `src/ui/journal.ts`: beat derivado da posição (1..19) e referência
  sem o prefixo "Gênesis ", reconstruída na exportação.
- Resíduo fechado: `objective.current` dizia que "a construção ainda
  não é executada na cena" — velho desde o modo construção. PT/EN
  agora declaram a arca finalizada como padrão e o modo construção
  (dev) executando a obra pelo núcleo; teste novo trava a regressão.
- Prova de conteúdo: snapshot JSON de `SHELL_STRINGS` idêntico salvo
  `objective.current` (PT/EN); `CODEX_ENTRIES` e `JOURNAL_ENTRIES`
  byte a byte idênticos antes/depois.
- Medição esbuild bundle+minify por módulo: i18n 40.879 -> 38.032 B
  (-2.847), codexData 27.508 -> 26.811 B (-697), journal 6.717 ->
  6.480 B (-237); total da lane **-3.781 B**, sem cortar conteúdo
  nem regra. Teto de JS embarcado (1.850.000 B) não foi subido;
  confirmação no `vite build` assentado fica com a coordenação/QA.
- Prova: suíte da lane `src/ui` + `src/game` **220/220 verdes** e
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — fallback de conquistas completo + enxugar JS

- Resíduo fechado: o catálogo fallback da web tinha só 15 das 29
  conquistas que o núcleo deriva (`ACHIEVEMENT_IDS`) e 6 das 9
  estatísticas deriváveis — marco alcançado sem definição aparecia
  com ID cru no painel. Agora são os 29 na ordem do núcleo (texto
  derivado da condição real de desbloqueio; beats da viagem ocultos
  contra spoiler; arco segue sem conquista) + `grupos_soltos`,
  `dias_dentro_da_arca` e `beats_concluidos`. Teste novo trava
  fallback = `ACHIEVEMENT_IDS`.
- Enxugamento sem cortar conteúdo/regra, compensando o catálogo
  completo: `PRIMARY_NEED` do ano dentro virou matriz de índices em
  `ALL_TASKS` × `CARE_CLASSES` (Record reconstruído idêntico);
  i18n dedup por índice (valor repetido em PT/EN mora uma vez só,
  27 + 22 ocorrências; strings reconstruídas idênticas, paridade
  travada por `i18n.test.ts`); constantes `LP`/`BP` nas receitas de
  áudio.
- Medição esbuild bundle+minify por módulo: year-inside
  26.987 -> 26.128 B (-859), i18n 38.032 -> 37.332 B (-700),
  audioEngine 47.300 -> 47.047 B (-253), achievements
  3.426 -> 5.086 B (+1.660, catálogo completo); saldo da lane
  ≈ -152 B e barrel `src/game/index.ts` 89.993 -> 89.135 B.
  Teto de JS embarcado (1.850.000 B) não foi subido; confirmação
  no `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/ui` + `src/game`
  **221/221 verdes**.

## Agente 3 (equipe de 4) — resíduos de integração + enxugar JS

- Resíduo fechado: `src/ui/voyageHud.ts` × `src/ui/VoyageHud.tsx`
  confundiam a resolução de `./voyageHud` no bundler (esbuild pegava
  o `.tsx` e quebrava os imports de dados). O módulo de dados virou
  `src/ui/voyage-hud.ts` e os 6 imports foram atualizados; nenhum
  comportamento mudou.
- Resíduo fechado: a nota de sensibilidade dizia "guardada para
  quando a câmera aceitar ajuste", mas a cena já lê a sensibilidade
  persistida e aplica a mouse/controle ao despausar (desktop com
  valores próprios tem prioridade). PT/EN corrigidos e teste novo
  trava a regressão.
- Enxugamento sem cortar conteúdo/regra: helper `fail(code, msg)`
  no núcleo no lugar de 59 `throw new GameError(...)` (mesmo erro,
  código e mensagem); classes repetidas dos painéis
  (`game-card-note` etc.) como constantes em `PanelShell.tsx`, DOM
  idêntico; tuplas de conquistas com camada codificada
  (`TI` = T/I, minúscula = oculta, `§6:14` = "(Gn 6:14)").
- Prova de conteúdo: snapshot JSON de conquistas/estatísticas
  idêntico antes/depois; strings PT/EN idênticas salvo a nota de
  sensibilidade corrigida.
- Medição esbuild bundle+minify: barrel `src/game/index.ts`
  89.135 -> 88.461 B (-674); entrada dos painéis UI
  126.634 -> 125.933 B (-701, já pagando +165 B da nota honesta);
  saldo da lane ≈ -1.375 B. Teto de JS embarcado (1.850.000 B) não
  foi subido; confirmação no `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **222/222 verdes**.

## Agente 3 (equipe de 4) — cue essencial por evento real + enxugar JS

- Resíduo fechado: a UI disparava som/legenda essencial por transição
  de beat (`essentialCaptionForBeatTransition`), contra o contrato do
  núcleo (cue essencial nasce de evento real, nunca do beat) — abrir
  save já selado ou trocar de slot podia inventar selagem/vento, e
  `animal-sofrimento` nunca disparava. Agora
  `essentialCaptionsForStateTransition` deriva do estado real do
  snapshot: grupo embarcado, selagem+chuva ao selar, vento nos marcos
  de 40/223 dias e sofrimento quando sinal de cuidado surge. Carga
  externa (slot/novo jogo/continuar/importar) reseta as baselines de
  áudio (essencial, aves, lira, aviso); resultado de ação não reseta.
- Enxugamento sem cortar conteúdo/regra: vizinhos/escambo/eventos da
  sociedade em tuplas; `CODEX_BY_BEAT` com prefixo codificado numa
  letra; `EVENT_TYPES` em string delimitada. Snapshot JSON de
  sociedade/códice/conquistas/eventos idêntico antes/depois.
- Medição esbuild bundle+minify: barrel `src/game/index.ts`
  88.461 -> 87.864 B (-597); `audioSettings` +199 B pelo contrato novo
  de transição. Teto de JS embarcado (1.850.000 B) não foi subido;
  dist medido nesta rodada em 1.810.882 B embarcados, dentro do teto.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **222/222 verdes** (teste novo trava cue por transição real e
  silêncio ao abrir estado já existente).

## Agente 3 (equipe de 4) — colisões de caixa restantes + storage único

- Resíduo fechado: restavam quatro pares de módulos diferindo só pela
  caixa do nome, mesma classe do `voyageHud` já corrigido —
  `CodexToast.tsx` × `codexToast.ts`, `EmbarkHud.tsx` ×
  `embarkHud.ts`, `StockPanel.tsx` × `stockPanel.ts` e
  `WorkPanel.tsx` × `workPanel.ts`. Em filesystem case-insensitive
  (Windows/Steam) os arquivos colidem e o esbuild resolvia o import
  de dados para o componente (erro de export). Módulos de dados e
  testes viraram kebab-case (`codex-toast.ts`, `embark-hud.ts`,
  `stock-panel.ts`, `work-panel.ts`), imports atualizados e teste
  novo (`module-case.test.ts`) trava a regressão na lane inteira.
  Nenhum comportamento mudou.
- Enxugamento sem cortar conteúdo/regra: leitura/escrita JSON
  tolerante a falha morava duplicada em slots, configurações e
  perfil do códice (com `defaultStorage` copiado). Agora é um helper
  só (`readStored`/`writeStored`/`defaultStorage` em
  `src/ui/gameState.ts`), mesma semântica: sem storage/texto/erro
  devolve fallback fresco e gravar nunca lança.
- Medição esbuild bundle+minify da entrada `ArcaPage` (cena externa):
  235.227 -> 234.974 B (-253). Teto de JS embarcado (1.850.000 B)
  não foi subido; build isolado nesta rodada mediu 1.816.318 B
  embarcados, dentro do teto (margem de 33.682 B; o crescimento
  frente aos 1.810.882 B anteriores veio de outras lanes).
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **223/223 verdes** (222 anteriores + regressão de caixa).

## Agente 3 (equipe de 4) — nota do modo livre honesta + enxugar JS

- Resíduo fechado: a nota do modo livre dizia que a cena ainda era só
  a exploração da arca e que o vale do pouso entraria "quando a
  integração o ligar" — integração já feita. PT/EN agora dizem o
  estado real: no modo construção, habitar o vale do pouso; fora
  dele, a arca finalizada. Teste trava a regressão. Comentários
  velhos de `sensitivity`/`volume` em `gameState.ts` corrigidos
  (sensibilidade aplicada pela cena; volume no motor procedural).
- Enxugamento sem cortar conteúdo/regra: helpers
  `numField`/`boolField` em `parseSettings` no lugar de nove blocos
  finite/clamp/boolean repetidos (mesma semântica, sem bump de
  schema); `clamp01` único exportado de `audioSettings.ts` e usado
  pelo motor de áudio.
- Medição esbuild bundle+minify da entrada `ArcaPage` (cena externa):
  234.974 -> 234.552 B (-422); barrel `src/game/index.ts` inalterado
  em 87.864 B. Teto de JS embarcado (1.850.000 B) não foi subido;
  dist em disco mede 1.816.335 B embarcados, dentro do teto
  (margem de 33.665 B) — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **223/223 verdes**.

## Agente 3 (equipe de 4) — helpers duplicados da UI + comentário velho

- Resíduo fechado: comentário de `gameState.ts` dizia que o envelope
  `gameplay` entraria "quando a integração ligar" — integração já
  ligada via `gameplayBridge` (serialize/deserialize no slot ativo).
  Comentário corrigido; nenhum comportamento mudou.
- Enxugamento sem cortar conteúdo/regra: guarda de registro JSON
  morava duplicada em cinco módulos da UI e a busca sem acento em
  dois (códice/diário). Agora vivem em `src/ui/record.ts`
  (`isRecord`, `isPlainRecord`, `normalizeSearch`), preservando as
  duas semânticas históricas: `isRecord` aceita array (campo cai no
  padrão) e `isPlainRecord` rejeita array (contrato externo). Teste
  novo (`record.test.ts`) trava as três.
- Medição esbuild bundle+minify da entrada `ArcaPage` (cena externa):
  234.552 -> 234.269 B (-283). Teto de JS embarcado (1.850.000 B)
  não foi subido; dist em disco mede 1.816.057 B embarcados, dentro
  do teto (margem de 33.943 B) — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **226/226 verdes** (223 anteriores + 3 do helper). Nota: `/tmp`
  (tmpfs) estava cheio e derrubou a primeira execução com ENOSPC;
  suíte rodou com `TMPDIR` fora do tmpfs.

## Agente 3 (equipe de 4) — tabelas de estação/transporte + helpers do painel

- Enxugamento sem cortar conteúdo/regra: efeitos das estações viraram
  linhas numéricas na ordem dos campos de `SeasonEffects` (objetos
  reconstruídos idênticos, comentários de cada estação preservados);
  `transportSpec` usa tabela de rótulos + par capacidade/duração;
  checkbox/range repetidos do painel de configurações viraram helpers
  locais (`check`/`percentRange`, DOM idêntico); formatação de
  data/número duplicada (`saveChoice`, conquistas) passou ao helper
  único do i18n (`formatSavedAt`/`formatNumber`, locale padrão
  declarado — painel de conflito segue em PT, EN parcial honesto).
- Prova de conteúdo: snapshot JSON de `SEASON_EFFECTS`, neutro,
  rótulos, specs de transporte e rótulos do ano dentro idêntico
  antes/depois.
- Medição esbuild bundle+minify: barrel `src/game/index.ts`
  87.864 -> 87.340 B (-524); entrada `ArcaPage` (cena externa)
  234.269 -> 232.772 B (-1.497). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.816.057 B
  embarcados (sem o laboratório), dentro do teto — o enxugamento
  entra no próximo `vite build` assentado da coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **226/226 verdes**.

## Agente 3 (equipe de 4) — âncoras em bits + handlers de painel

- Enxugamento sem cortar conteúdo/regra: os 140 valores de
  `ANCHOR_VALUES` (float32 exatos da fonte, decimal longo) viraram
  bits float32 em base 36 com decoder em `catalog-data.ts` — mesmo
  número decodificado, sem arredondar âncora; `catalog.test.ts`
  continua cobrando igualdade campo a campo com os JSONs de
  conceito. Contadores inteiros do save usam um helper só
  (`intNonNegative`, mesma validação/mensagem); abrir/fechar painel
  na `ArcaPage` virou `openPanel(nome)`/`closePanel` no lugar de 27
  handlers repetidos; legenda da lira e da chamada compartilham a
  mesma caixa (antes duas caixas sobrepostas); export morto
  `CURRENT_OBJECTIVE` removido do `GameShell`.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena externa)
  229.608 -> 228.948 B (-660); barrel `src/game/index.ts`
  87.340 -> 86.906 B (-434, subconjunto). Teto de JS embarcado
  (1.850.000 B) não foi subido; build isolado nesta rodada mediu
  1.826.831 B embarcados (sem o laboratório), dentro do teto
  (margem de 23.169 B — o crescimento frente aos 1.816.057 B do
  dist em disco veio do chunk de animais, outra lane).
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **226/226 verdes**.

## Agente 3 (equipe de 4) — notas sem jargão interno + finiteNumber único

- Resíduo fechado: notas ao jogador (`page.ordersNote`,
  `page.journalNote`, `page.voyageNote`, PT/EN) vazavam jargão
  interno de desenvolvimento ("contrato da frente 4", "núcleo de
  gameplay"). Agora dizem só o estado real para o jogador, sem
  mudar a honestidade (fora do modo construção a cena não avança a
  história sozinha; ronda executa e salva). Teste novo em
  `i18n.test.ts` trava a regressão nos dois idiomas.
- Enxugamento sem cortar conteúdo/regra: a guarda
  `typeof === "number" && Number.isFinite` morava duplicada em
  cinco módulos da UI; virou `finiteNumber` único em
  `src/ui/record.ts` (conquistas, áudio, settings, input e escolha
  de save), e o parse de definições Steam compartilha o bloco
  id/nome entre conquistas e estatísticas. Snapshot JSON de
  `SHELL_STRINGS` idêntico salvo as três notas corrigidas;
  catálogos fallback de conquistas/estatísticas idênticos.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena externa)
  232.101 -> 231.822 B (-279); barrel `src/game/index.ts`
  inalterado em 86.906 B. Teto de JS embarcado (1.850.000 B) não
  foi subido; confirmação no próximo `vite build` assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **228/228 verdes** (226 anteriores + jargão + finiteNumber).

## Agente 3 (equipe de 4) — carro aprovado sem "provisória" + helpers únicos

- Resíduo fechado: a recusa do carro de bois desligado por config
  dizia "(decisão provisória)", mas a decisão 7 está aprovada pelo
  dono e ligada por padrão — desligar é só opção de balanceamento.
  Mensagem agora é só "Carro de bois desligado nesta configuração.";
  teste trava a redação exata.
- Enxugamento sem cortar conteúdo/regra: os três códigos de erro
  mais repetidos do núcleo (`jogo_encerrado` ×9, `embarque_bloqueado`
  ×13, `quantidade_invalida` ×4) viraram `failEnded`/`failBlocked`/
  `failInvalid` em `actions.ts` (mesmo `GameError`, código e
  mensagem); na UI, `stringOr`/`numberOr` únicos em `record.ts`
  substituem os ternários de guarda duplicados em input, escolha de
  save e conquistas (string vazia segue texto; NaN segue fora).
- Medição esbuild bundle+minify: barrel `src/game/index.ts`
  86.906 -> 86.515 B (-391); entrada `ArcaPage` (cena externa)
  231.822 -> 231.713 B (-109). Teto de JS embarcado (1.850.000 B)
  não foi subido; dist em disco mede 1.826.831 B embarcados (sem o
  laboratório), dentro do teto, `qa-budget` sem falhas.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **229/229 verdes** (228 anteriores + stringOr/numberOr).

## Agente 3 (equipe de 4) — sem "beat"/"tick" para o jogador + labelFn/clamp únicos

- Resíduo fechado: jargão interno vazava para o jogador — dica de
  desbloqueio do códice e do diário diziam "beat N", painéis de
  diário/conquistas mostravam "beat N" e as notas do modo construção
  (PT/EN) falavam em "tick"/"gameplay". Agora é "momento N da
  história" e "a cena avança o tempo/a construção", sem mudar regra
  nem honestidade. Testes travam: dica do códice sem "beat" e
  strings PT/EN sem beat/tick/gameplay.
- Enxugamento sem cortar conteúdo/regra: os dez wrappers idênticos
  de rótulo localizado dos HUDs (viagem + rondas) viraram a fábrica
  `labelFn` em `i18n.ts`; `clamp` único em `record.ts` serve
  settings e `clamp01` do áudio.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena externa)
  231.713 -> 231.504 B (-209, já com os textos mais claros). Teto
  de JS embarcado (1.850.000 B) não foi subido; `qa-budget` no dist
  em disco: 1.837.364 B embarcados, dentro do teto (margem
  12.636 B), orçamento OK.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **229/229 verdes**.

## Agente 3 (equipe de 4) — sem "núcleo/contrato/manifesto" + listen único

- Resíduo fechado: jargão interno ainda vazava para o jogador em
  22 strings PT/EN — "núcleo", "contrato", "manifesto" e "ponte
  desktop" (core/contract/manifest/desktop bridge). Agora é
  linguagem do jogador ("posição planejada", "pavimento definido",
  "aplicativo desktop"), sem mudar regra nem honestidade: o que não
  tem posição planejada continua sem lugar inventado na planta.
  Snapshot prova: só essas 22 de 776 strings mudaram; teste de
  jargão em `i18n.test.ts` ampliado para travar a regressão.
- Enxugamento sem cortar conteúdo/regra: pares
  add/removeEventListener repetidos na página (4 efeitos) e na
  captura de controles viraram o helper único `listen` em
  `src/ui/record.ts`, que devolve a limpeza pronta com o mesmo
  handler/opção; teste novo trava registro e remoção.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena externa)
  231.504 -> 230.823 B (-681, já com os textos mais claros). Teto
  de JS embarcado (1.850.000 B) não foi subido; dist em disco mede
  1.837.364 B embarcados, dentro do teto (margem 12.636 B),
  `qa-budget` sem falhas — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **230/230 verdes** (229 anteriores + listen).

## Agente 3 (equipe de 4) — recibo da ronda em tabela + cleanupAll

- Resíduo fechado: comentários velhos diziam que a cena dos ajudantes
  era "futura" (`src/game/helpers.ts`) e que os nomes de Jubileus
  eram "decisão provisória" (`src/ui/OrdersPanel.tsx`) — a cena já
  anima as fases no modo construção e os nomes são tradição
  etiquetada R aprovada. Comentários corrigidos; nenhum
  comportamento mudou.
- Enxugamento sem cortar conteúdo/regra: o recibo da ronda
  (`insideEventLines`) era um switch de 11 casos repetindo
  `lines.push(t(locale, "inside.event.…"))`; virou tabela de chaves
  por tipo de evento (`suffixKeys`) + parâmetros por evento, mesma
  ordem (ronda cumprida abre) e mesmas frases. Os quatro pares
  `const off = [listen…]; return () => off.forEach(…)` (página e
  captura de controles) viraram o helper único `cleanupAll` em
  `src/ui/record.ts`.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena externa)
  230.823 -> 230.446 B (-377); barrel `src/game/index.ts` inalterado
  em 86.515 B. Teto de JS embarcado (1.850.000 B) não foi subido;
  dist em disco mede 1.836.672 B embarcados, dentro do teto
  (margem 13.328 B), `qa-budget` sem falhas — confirmação no
  próximo `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **232/232 verdes** (230 anteriores + recibo dos 11 tipos de
  evento PT/EN sem variável vazada + cleanupAll).

## Agente 3 (equipe de 4) — notas dos painéis únicas + sem "Beat/contrato" visível

- Resíduo fechado: o detalhe do diário mostrava "Beat N" e a nota de
  estatísticas dizia "valor que o contrato ainda não fornece" —
  jargão interno visível ao jogador, fora do alcance do teste de
  strings PT/EN (texto fixo nos painéis). Agora é "Momento N" e
  "valor que o jogo ainda não registra nesta partida", sem mudar
  regra nem honestidade; teste novo trava a regressão nos dois
  painéis.
- Enxugamento sem cortar conteúdo/regra: as 32 notas repetidas dos
  painéis (`<p/span className={CARD_NOTE|MENU_NOTE}>`) viraram os
  componentes únicos `CardNote`/`CardSpan`/`MenuNote` em
  `PanelShell.tsx`; DOM renderizado idêntico (mesma tag e classe).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena externa)
  230.446 -> 230.285 B (-161, já com os textos mais claros). Teto de
  JS embarcado (1.850.000 B) não foi subido; dist em disco mede
  1.784.824 B embarcados, dentro do teto (margem 65.176 B),
  `qa-budget` sem falhas — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **233/233 verdes** (232 anteriores + jargão visível nos painéis).

## Agente 3 (equipe de 4) — painéis de leitura compartilhados

- Resíduo fechado: códice e diário importavam `MenuItem` sem usar e
  repetiam o mesmo markup de busca, filtro por categoria/ato e lista
  de verbetes/páginas. Os três blocos viraram `PanelSearch`,
  `CategoryFilter` e `EntryList` em `PanelShell.tsx`; DOM renderizado
  idêntico (classes, `aria-pressed` no códice, `aria-current` no
  diário, nota vazia), sem mudar conteúdo nem regra.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena externa)
  230.285 -> 230.045 B (-240). Teto de JS embarcado (1.850.000 B)
  não foi subido; dist em disco mede 1.735.896 B embarcados
  (margem 114.104 B), `qa-budget` ORÇAMENTO OK.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **235/235 verdes** (233 anteriores + 2 do DOM compartilhado em
  `src/ui/panel-shell.test.ts`).

## Agente 3 (equipe de 4) — subtítulo/aviso/objetivo e listas da planta únicos

- Resíduo fechado: comentários velhos chamavam a casca de "prévia
  explorável, sem gameplay" e os avisos de integração de "prévia sem
  gameplay/com valores de exemplo" — o modo construção executa o
  estado real e fora dele a arca finalizada é o padrão declarado.
  Comentários corrigidos; nenhum comportamento mudou.
- Enxugamento sem cortar conteúdo/regra: subtítulos de seção (7) e
  avisos de menu (3) viraram `SettingsSubtitle`/`MenuWarning` em
  `PanelShell.tsx`; o bloco de objetivo do HUD repetia o
  `ObjectiveBanner` do painel de ordens e agora o reusa (`plain`
  mantém só a classe base no HUD); as três seções de lista da planta
  (sem recinto, sem posição, sem âncora) viraram `PlanListSection`
  local em `ArkPlanPanel.tsx`. DOM renderizado idêntico (tags,
  classes, `role="alert"`/`role="status"`, detalhe opcional).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 226.762 -> 226.245 B (-517). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.738.696 B
  embarcados (margem 111.304 B), `qa-budget` ORÇAMENTO OK.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **237/237 verdes** (235 anteriores + subtítulo/aviso e objetivo
  HUD × ordens em `src/ui/panel-shell.test.ts`).

## Agente 3 (equipe de 4) — checkbox/range de configurações únicos

- Resíduo fechado: configurações e remapeamento repetiam o markup de
  checkbox (7 usos) e range (13 usos: sensibilidade, 7 buses de
  áudio, escala de legenda/fonte e câmera do remapeamento). Viraram `SettingsCheck`/
  `SettingsRange` únicos em `PanelShell.tsx`; DOM renderizado idêntico
  (label, classe `game-settings-check`, tipo, min/max/step/value e nota
  após o range de sensibilidade), sem cortar conteúdo nem regra.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 229.483 -> 229.259 B (-224). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.738.696 B
  embarcados (margem 111.304 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **238/238 verdes** (237 anteriores + DOM do checkbox/range em
  `src/ui/panel-shell.test.ts`).

## Agente 3 (equipe de 4) — botões de menu/remapeamento únicos

- Resíduo fechado: botões crus `game-menu-item` fora do `MenuItem`
  (Continuar/Novo jogo/prévia de legenda na casca, confirmar/voltar/
  continuar na escolha de save, reunir alimento no estoque e restaurar
  todos no remapeamento) e os 6 botões repetidos do remapeamento
  (2 de vínculo + 4 pequenos) viraram `MenuItem` (agora com `pressed`)
  e `RemapButton` em `PanelShell.tsx`. DOM renderizado idêntico
  (classe, `disabled`, `autoFocus`, `aria-pressed`, `aria-label`, nota),
  sem cortar conteúdo nem regra; `MENU_ITEM` cru só resta no link do
  laboratório, que é `<a>`, não botão.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 229.259 -> 229.119 B (-140). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.739.379 B
  embarcados (margem 110.621 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **240/240 verdes** (238 anteriores + 2 do DOM compartilhado em
  `src/ui/panel-shell.test.ts`).

## Agente 3 (equipe de 4) — desfecho único da ponte de controles

- Resíduo fechado: ler, remapear, restaurar e câmera repetiam o mesmo
  try/parse/mensagem de falha da ponte desktop em `inputSettings.ts`.
  Viraram o desfecho único `bridgeOutcome` (com `verdict` lendo o
  retorno cru para a recusa do desktop) e a mensagem sem-ponte
  compartilhada; mensagens, vista parseada e ordem de chamada
  idênticas, sem cortar conteúdo nem regra.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 229.119 -> 228.900 B (-219). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.739.379 B
  embarcados (margem 110.621 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **241/241 verdes** (240 anteriores + desfecho da ponte em
  `src/ui/inputSettings.test.ts`).

## Agente 3 (equipe de 4) — inteiro/porcentagem/clamp únicos na UI

- Resíduo fechado: `Math.max(0/1, Math.floor(x))` repetido em
  voyage-hud, stock-panel e insideRounds (11 usos), clamp manual em
  loading, useGamepadNavigation e arkPlan, e `Math.round(f * 100)`
  em GameShell, WorkPanel e gameplayBridge viraram `floorMin`,
  `clamp` e `roundPercent` únicos em `src/ui/record.ts` — mesmas
  contas, sem cortar conteúdo nem regra. Import morto de `MenuItem`
  removido do WorkPanel.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 228.900 -> 228.683 B (-217). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.742.362 B
  embarcados (margem 107.638 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **242/242 verdes** (241 anteriores + helpers em
  `src/ui/record.test.ts`).

## Agente 3 (equipe de 4) — busca e guardas de ponte únicos na UI

- Resíduo fechado: a busca sem acento com filtro de grupo morava
  duplicada no códice e no diário (mesma agulha, mesmo filtro, mesmo
  anti-spoiler por partes), e as guardas de ponte
  `typeof string && valor ? valor : padrão` e
  `Array.isArray(x) ? ... : []` repetiam em saveChoice, achievements,
  inputSettings e codex. Viraram `filterBySearch`, `uniqueValues`,
  `nonEmptyStringOr` e `arrayOrEmpty` únicos em `src/ui/record.ts`;
  quem chama segue decidindo as partes pesquisáveis (bloqueado só
  expõe categoria/ato e dica), sem cortar conteúdo nem regra.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 228.683 -> 228.557 B (-126). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.742.362 B
  embarcados (margem 107.638 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **245/245 verdes** (242 anteriores + 3 dos helpers em
  `src/ui/record.test.ts`).

## Agente 3 (equipe de 4) — índice e fusão de slot únicos

- Resíduo fechado: o índice do slot ativo (`slot-3 -> 2`) era
  recalculado à mão em `renameSlot`, no autosave e no novo jogo, e a
  fusão do save gravado na lista (filtrar, anexar, ordenar) era
  reimplementada na página duas vezes, apesar de `upsertSlot` já
  existir. Viraram `slotIndexOf` único em `src/ui/gameState.ts` e
  `upsertSlot` nos dois caminhos da página — mesmo slot ativo, mesma
  ordem, mesmo teto de slots, sem cortar conteúdo nem regra. De
  quebra, id fora do padrão cai no primeiro slot em vez de virar NaN
  (inalcançável pelo parse, que já saneia o ativo).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 228.557 -> 228.296 B (-261). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.742.686 B
  embarcados (margem 107.314 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **246/246 verdes** (245 anteriores + índice/fusão em
  `src/ui/gameState.test.ts`).

## Agente 3 (equipe de 4) — recusa sem jargão e slot único

- Resíduo fechado: as três recusas da ponte (ordem, ronda e reunião de
  alimento) repetiam o mesmo try/parse de `GameError` e o texto de
  reserva vazava jargão interno ao jogador ("recusada pelo núcleo").
  Viraram o desfecho único `refusal` em `src/ui/gameplayBridge.ts`,
  com frase curta em linguagem do jogador; a mensagem de regra segue
  intacta e estado não muda na recusa. De quebra, a validação e a
  construção do slot de save, duplicadas entre leitura v2 e migração
  v1, viraram `buildSlot` único em `src/ui/gameState.ts` — mesmo
  slot, mesma rejeição de corrompido, sem bump de schema.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 228.296 -> 228.114 B (-182). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.742.686 B
  embarcados (margem 107.314 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **247/247 verdes** (246 anteriores + recusas sem jargão em
  `src/ui/gameplayBridge.test.ts`).

## Agente 3 (equipe de 4) — varredura dos módulos única no contrato

- Resíduo fechado: beat, conquistas e estatísticas varriam
  `Object.values(state.modules)` à mão em cinco lugares, com a
  leitura de "obra começada" (pronto, trabalhado ou material
  entregue) duplicada entre beat 2 e `o_chamado`. Viraram
  `moduleProgress`/`anyModuleDone`/`anyModuleStarted` únicos em
  `src/game/integration.ts` — mesmo beat, mesmas conquistas, mesma
  contagem de peças, sem cortar conteúdo nem regra. Teste trava:
  material entregue sem módulo pronto dá `o_chamado` sem
  `primeira_tabua` e `pecas_colocadas` 0; obra completa emite
  `primeira_tabua`.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 228.114 -> 227.985 B (-129); barrel do núcleo
  86.515 -> 86.386 B. Teto de JS embarcado (1.850.000 B) não foi
  subido; dist em disco mede 1.742.686 B embarcados (margem
  107.314 B), `qa-budget` ORÇAMENTO OK — confirmação no próximo
  `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **247/247 verdes**.

## Agente 3 (equipe de 4) — balde e somador únicos nos resumos

- Resíduo fechado: planta da arca, HUD de embarque e painel da obra
  repetiam o get-or-create de balde por pavimento/etapa, e planta e
  embarque repetiam o fechamento de soma de campos por pavimento.
  Viraram `bucket` e `sumOf` únicos em `src/ui/record.ts` — mesmos
  totais, mesma ordem, sem cortar conteúdo nem regra. Testes novos
  travam criação única do balde e soma por campo (lista vazia = 0).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 224.811 -> 224.778 B (-33). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.746.087 B
  embarcados (margem 103.913 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **249/249 verdes** (247 anteriores + balde/somador em
  `src/ui/record.test.ts`).

## Agente 3 (equipe de 4) — casca das conquistas localizada

- Resíduo fechado: o painel de conquistas/estatísticas ignorava o
  idioma escolhido — título, intro, marco oculto, momento/camada,
  alcançada/a caminho, subtítulo e nota do "—" eram PT fixo e o
  número formatava sempre em PT. Viraram chaves `achievements.*`
  PT/EN (12 strings, paridade 400) com `locale` vindo da página,
  reaproveitando `title.achievements`/`page.back`; import morto
  `MenuItem` saiu. Nomes/descrições das conquistas seguem do
  catálogo em PT — EN continua parcial e declarado, sem fingir
  completo. Glossário respeitado: arco é "bow of the covenant",
  referência EN "Gen 9:8-17", sem troféu nos dois idiomas.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 227.952 -> 229.186 B (+1.234, custo das strings EN da
  casca). Teto de JS embarcado (1.850.000 B) não foi subido; dist
  em disco mede 1.750.942 B embarcados (margem 99.058 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **250/250 verdes** (249 anteriores + casca das conquistas em
  `src/ui/i18n.test.ts`).

## Agente 3 (equipe de 4) — casca do diário localizada

- Resíduo fechado: o painel do diário ignorava o idioma escolhido —
  título, intro com selos T/E/I, busca, filtro de atos, lista, página
  não escrita, dica bloqueada e notas eram PT fixo. Viraram chaves
  `journal.*` PT/EN (14 strings, paridade 414) com `locale` vindo da
  página, reaproveitando `title.journal`/`page.back`/
  `achievements.moment`; a dica bloqueada e a busca por ela seguem o
  idioma sem vazar título/corpo (anti-spoiler intacto). Entradas e
  atos seguem do catálogo em PT — EN continua parcial e declarado,
  sem fingir completo. De quebra, duplicatas literais do i18n
  ("Pausa"/"Pause"/"Codex"/"Back") viraram índice de dedup.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 229.186 -> 230.411 B (+1.225, custo das strings EN da
  casca). Teto de JS embarcado (1.850.000 B) não foi subido; dist em
  disco mede 1.750.948 B embarcados (margem 99.052 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **251/251 verdes** (250 anteriores + casca do diário em
  `src/ui/i18n.test.ts`).

## Agente 3 (equipe de 4) — casca do códice localizada

- Resíduo fechado: o painel do códice ignorava o idioma escolhido —
  título, legenda dos selos T/I/R/E, busca, filtro de categorias,
  lista, novo/bloqueado, texto de escolha, categoria/camadas e dica
  de desbloqueio eram PT fixo. Viraram chaves `codex.*` PT/EN
  (17 strings, paridade 431) com `locale` vindo da página,
  reaproveitando `title.codex`/`page.back`; `layerLabel`,
  `unlockHint` e `searchCodex` aceitam locale (padrão PT, chamadas
  antigas intactas) e a busca EN acha pela dica sem vazar conteúdo
  bloqueado (anti-spoiler intacto). Verbetes seguem do catálogo em
  PT — EN continua parcial e declarado, sem fingir completo.
  Glossário respeitado: placeholder EN usa "gopher wood" e
  "Genesis 6".
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 230.411 -> 231.669 B (+1.258, custo das strings EN da
  casca). Teto de JS embarcado (1.850.000 B) não foi subido; dist em
  disco mede 1.750.948 B embarcados (margem 99.052 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **252/252 verdes** (251 anteriores + casca do códice em
  `src/ui/i18n.test.ts`).

## Agente 3 (equipe de 4) — escolha de versão salva localizada

- Resíduo fechado: a tela de escolha de versão salva ignorava o
  idioma escolhido — título, intro, status (divergente/origem
  desconhecida/corrompido/save mais novo e genérico), origem de
  cada cópia, resumo de slots, confirmação em dois passos, decidir
  depois e erro de leitura eram PT fixo, e data/tamanho formatavam
  sempre em PT. Viraram chaves `saveChoice.*` PT/EN (31 strings,
  paridade 462) com `locale` vindo da página, reaproveitando
  `title.back`/`title.savedAt`; `saveStatusText`,
  `candidateOriginLabel`, `candidateSummaryLines`, `candidateDate`,
  `formatBytes` e `loadSaveInspections` aceitam locale (padrão PT,
  chamadas antigas intactas). A promessa central segue nos dois
  idiomas: escolher uma versão não apaga as outras. EN continua
  parcial e declarado nas configurações (verbetes, diário,
  objetivos e painéis restantes em PT).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 231.669 -> 234.485 B (+2.816, custo das strings EN da
  tela, já com o mapa de status enxugado a um sufixo por status).
  Teto de JS embarcado (1.850.000 B) não foi subido; dist em disco
  mede 1.760.170 B embarcados (margem 89.830 B), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado
  fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **253/253 verdes** (252 anteriores + escolha de versão salva em
  `src/ui/i18n.test.ts`).

## Agente 3 (equipe de 4) — remapeamento de controles localizado

- Resíduo fechado: a tela de controles/remapeamento era o único
  painel sem idioma — título, nota da prévia web, captura de
  tecla/botão, restaurar conjunto/padrão/tudo, câmera
  (sensibilidades, zona morta, inverter Y), aria-labels, conjuntos,
  nomes das 19 ações e todas as recusas/erros da ponte desktop eram
  PT fixo. Viraram chaves `remap.*` PT/EN (35 strings, paridade 497)
  com `locale` vindo das configurações; `actionLabel`,
  `inputSetLabel`, `bindingReasonLabel` e as quatro chamadas da
  ponte aceitam locale (padrão PT, chamadas antigas intactas).
  Rótulos de ação/conjunto viraram tuplas [PT, EN] — chave uma vez
  só. Conflito/reservado continuam recusados sem aplicar nada nos
  dois idiomas; persistência segue só no desktop, declarado na
  prévia web. EN continua parcial e declarado nas configurações
  (verbetes, diário e objetivos em PT).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 234.485 -> 237.797 B (+3.312, custo das strings EN da
  tela, já com tuplas). Teto de JS embarcado (1.850.000 B) não foi
  subido; dist em disco mede 1.762.305 B embarcados (margem
  87.695 B), `qa-budget` ORÇAMENTO OK — confirmação no próximo
  `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **255/255 verdes** (253 anteriores + remapeamento em
  `src/ui/i18n.test.ts` e `src/ui/inputSettings.test.ts`).

## Agente 3 (equipe de 4) — objetivo vigente localizado

- Resíduo fechado: o objetivo do HUD/painel de ordens e sua linha de
  detalhe (obra/embarque/provisão/prazo) eram PT fixo mesmo com EN
  escolhido. O núcleo agora diz QUAL objetivo vale
  (`nextObjectiveRef`: id estável + grupos restantes, tabela
  `OBJECTIVE_TEXT` em `src/game/state.ts`; `nextObjective` devolve o
  mesmo texto PT de sempre) e o contrato ganha `textId`/`textRemaining`
  aditivos, sem renomear nada. A UI traduz por chaves
  `objectiveText.*` PT/EN (22 strings, paridade 519; PT vem da tabela
  do núcleo por spread, uma vez só) com `locale` vindo da página via
  `gameplayUiSnapshot(state, locale)`; chamadas antigas seguem em PT.
  Aviso de idioma parcial atualizado nos dois idiomas: códice, diário
  e alguns painéis seguem em PT — objetivos não mais. EN continua
  parcial e declarado nas configurações.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 237.797 -> 239.760 B (+1.963, custo das strings EN do
  objetivo já sem duplicar o PT). Teto de JS embarcado (1.850.000 B)
  não foi subido; dist em disco mede 1.762.305 B embarcados (margem
  87.695 B), `qa-budget` ORÇAMENTO OK — confirmação no próximo
  `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **256/256 verdes** (255 anteriores + objetivo localizado em
  `src/ui/i18n.test.ts`, PT idêntico ao texto do núcleo).

## Agente 3 (equipe de 4) — toast de verbete novo localizado

- Resíduo fechado: o toast de verbete novo do códice era PT fixo
  mesmo com EN escolhido — rótulo ("Novo verbete no códice: …",
  "+N verbete(s)"), botão "Abrir códice", "Dispensar" e o
  aria-label "Dispensar aviso". Viraram chaves `codexToast.*`
  PT/EN (6 strings, paridade 525) com `locale` vindo da página;
  `codexToastLabel(queue, locale)` mantém PT como padrão e o PT
  sai idêntico ao de antes. O título do verbete segue em PT, como
  o conteúdo do códice — EN continua parcial e declarado nas
  configurações (verbetes, diário e alguns painéis em PT).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 239.760 -> 240.142 B (+382, custo das strings EN do
  toast). Teto de JS embarcado (1.850.000 B) não foi subido; dist
  em disco mede 1.770.479 B embarcados (margem 79.521 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **257/257 verdes** (256 anteriores + toast localizado em
  `src/ui/i18n.test.ts`, com singular/plural EN travados em
  `src/ui/journalVoyageToast.test.ts`).

## Agente 3 (equipe de 4) — estação do painel de estoque localizada

- Resíduo fechado: o painel de estoque já era localizado, mas a
  estação vigente vinha como rótulo PT fixo do núcleo
  (`seasonLabel`) — com EN escolhido, lia-se "Current season:
  Primeiras chuvas". O resumo agora guarda o id da estação
  (`season`, que o snapshot do núcleo já trazia) e a UI traduz por
  chaves `seasonName.*` PT/EN (4 strings, paridade 529; PT vem de
  `SEASON_LABELS` por spread, uma vez só). EN continua parcial e
  declarado nas configurações (verbetes, diário e alguns painéis
  em PT).
- Enxugamento sem cortar conteúdo: as linhas madeira/betume do
  painel, markup idêntico repetido, viraram um `map` sobre tuplas
  [chave, estoque, carregando], DOM idêntico.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 240.142 -> 240.092 B (−50, já com as strings EN da
  estação). Teto de JS embarcado (1.850.000 B) não foi subido;
  dist em disco mede 1.770.479 B embarcados (margem 79.521 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **258/258 verdes** (257 anteriores + estação localizada em
  `src/ui/i18n.test.ts`, PT idêntico à tabela do núcleo).

## Agente 3 (equipe de 4) — recusa de ordem localizada

- Resíduo fechado: a recusa de ordem aos ajudantes mostrava a frase
  PT do núcleo direto na nota do painel, mesmo com EN escolhido —
  estoque e ronda já mostravam erro localizado genérico. Agora a
  página mostra `page.ordersError` PT/EN (2 strings, paridade 530:
  "A ordem não foi registrada; nada foi alterado." / "The order was
  not recorded; nothing was changed."), sem mudar regra: ordem
  recusada continua sem alterar nem persistir estado. EN segue
  parcial e declarado nas configurações (verbetes, diário e alguns
  painéis em PT).
- Enxugamento sem cortar conteúdo: props comuns dos oito painéis
  (`locale`/`onClose`) viraram um spread `panelProps`, o par
  adotar+persistir das três ações do jogador virou `adoptAndPersist`
  e as notas de ordens/diário por modo viraram `modeNote`, DOM e
  comportamento idênticos.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 240.092 -> 240.075 B (−17, já com as strings EN da
  recusa). Teto de JS embarcado (1.850.000 B) não foi subido; dist
  em disco mede 1.774.656 B embarcados (margem 75.344 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **259/259 verdes** (258 anteriores + recusa de ordem localizada
  em `src/ui/i18n.test.ts`).

## Agente 3 (equipe de 4) — catálogo de conquistas localizado

- Resíduo fechado: a casca do painel de conquistas já era
  localizada, mas nomes/descrições das 29 conquistas e nomes das 9
  estatísticas do catálogo web eram PT fixo mesmo com EN escolhido.
  Agora `achievementRows`/`statRows` recebem o `locale` da página e
  o catálogo web tem EN na mesma ordem das tuplas PT ("nome|descrição",
  "§6:14" vira "(Gen 6:14)"); PT segue padrão e idêntico, camada,
  ocultação e beat não mudam na tradução, e a nota de marco sem
  definição também localiza. Definições da ponte desktop passam
  como vêm — o texto delas é da lane desktop. EN continua parcial e
  declarado nas configurações (verbetes, diário e alguns painéis
  em PT).
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 240.075 -> 242.672 B (+2.597, custo das strings EN do
  catálogo, já com tuplas compactadas). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.774.656 B
  embarcados (margem 75.344 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **260/260 verdes** (259 anteriores + catálogo localizado em
  `src/ui/saveChoiceAchievements.test.ts`).

## Agente 3 (equipe de 4) — itens opcionais de menu em tabela

- Enxugamento sem cortar conteúdo/regra: os 13 itens opcionais de
  menu repetidos à mão (4 no título, 9 na pausa, com/sem nota)
  viraram uma tabela única `optionalMenuItems` em
  `src/ui/GameShell.tsx` — handler ausente não renderiza, nota
  ausente não vira span, ordem e DOM idênticos. Teste novo em
  `src/ui/panel-shell.test.ts` trava ausência, nota e ordem na
  pausa.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 242.672 -> 242.189 B (−483). Teto de JS embarcado
  (1.850.000 B) não foi subido; dist em disco mede 1.780.341 B
  embarcados (margem 69.659 B), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **261/261 verdes** (260 anteriores + itens opcionais de menu).

## Agente 3 (equipe de 4) — categorias do códice e atos do diário localizados

- Resíduo fechado: a casca do códice/diário já era localizada, mas
  os filtros e detalhes mostravam categoria/ato em PT fixo mesmo com
  EN escolhido ("Fé e aliança", "Ato IV — O ano dentro"). Agora
  `codexCategoryLabel`/`journalActLabel` traduzem só o rótulo
  exibido (filtro, nota da lista e detalhe); o valor interno segue o
  PT do catálogo, então filtro e busca PT não mudam, e a busca EN
  também acha pelo rótulo traduzido sem vazar conteúdo bloqueado.
  PT sai idêntico ao de antes; verbetes e entradas seguem em PT —
  EN continua parcial e declarado nas configurações.
- Enxugamento sem cortar conteúdo/regra, compensando os rótulos EN:
  papéis dos ajudantes duplicados fora do i18n removidos (o texto
  mora nas chaves `orders.role.*`), listas de ordens/níveis de
  ração/camadas derivadas das chaves em vez de mapas PT só para
  enumerar, textos simples dos painéis numa fábrica só, selects de
  idioma/qualidade e selos do códice compartilhados, linhas de
  aves/energia do HUD da viagem em tabela. DOM idêntico.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 242.189 -> 242.093 B (−96, já com os rótulos EN). Teto
  de JS embarcado (1.850.000 B) não foi subido; dist em disco mede
  1.780.341 B embarcados (margem 69.659 B), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado
  fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **263/263 verdes** (261 anteriores + categoria e ato localizados).

## Agente 3 (equipe de 4) — nomes dos grupos de animais localizados

- Resíduo fechado: com EN escolhido, o HUD de embarque e a planta da
  arca mostravam o nome PT do grupo no meio da casca traduzida; e o
  grupo em observação das rondas exibia o id cru (`elefantes`) ao
  jogador nos dois idiomas. Agora `src/ui/animalNames.ts` guarda o EN
  dos 162 grupos na ordem do catálogo (entrada vazia = nome idêntico,
  cai no PT; id desconhecido cai no nome PT, sem inventar tradução),
  ligado no próximo do embarque, nas células/listas da planta e no
  grupo em observação. PT sai idêntico ao de antes; verbetes do
  códice e entradas do diário seguem em PT — EN continua parcial e
  declarado nas configurações.
- Enxugamento sem cortar conteúdo/regra, compensando parte dos
  nomes EN: motivos de espera do HUD de embarque em tabela única e
  nome de célula da planta num helper só. DOM idêntico.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 242.093 -> 243.652 B (+1.559, custo dos 162 nomes EN).
  Teto de JS embarcado (1.850.000 B) não foi subido; dist em disco
  mede 1.785.262 B embarcados (margem 64.738 B), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **267/267 verdes** (263 anteriores + 4 de `animalNames.test.ts`,
  cobrindo os 162 nomes sem vazio/repetido, marcos corvo/pomba,
  slug de observação e fallback).

## Agente 3 (equipe de 4) — título, data e referência do diário localizados

- Resíduo fechado: com EN escolhido, a lista e o detalhe do diário
  mostravam título, data interna e referência ("Gênesis…; Mateus…")
  em PT no meio da casca traduzida. Agora `journalEntryTitle`/
  `journalEntryDate`/`journalEntryReference` traduzem só a exibição
  das 19 entradas (referência vira "Genesis…; Matthew…"); o valor
  interno segue PT, a busca EN acha pelo título/data traduzidos só
  depois de desbloquear (sem vazar página futura) e o corpo do
  registro continua em PT — EN parcial declarado nas configurações.
  PT sai idêntico ao de antes.
- Enxugamento sem cortar conteúdo/regra, compensando parte dos
  textos EN: cinco mapas de rótulos PT mortos do HUD da viagem
  removidos (junto do `ptLabels` que só eles usavam; a fase lê o
  rótulo direto das strings) e os sufixos de ronda/ração repetidos
  em três/dois mapas viraram uma tabela só cada. DOM idêntico.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 240.731 -> 241.497 B (+766, custo líquido dos 19
  títulos/datas EN). Teto de JS embarcado (1.850.000 B) não foi
  subido; dist em disco mede 1.783.618 B embarcados (margem
  66.382 B), `qa-budget` ORÇAMENTO OK — confirmação no próximo
  `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **268/268 verdes** (267 anteriores + título/data/referência do
  diário localizados sem vazar página futura).

## Agente 3 (equipe de 4) — título, referência e nota de camadas do códice localizados

- Resíduo fechado: com EN escolhido, a lista/detalhe do códice e o
  toast de verbete novo mostravam título, referência ("Gênesis…;
  Êxodo…") e nota de camadas em PT no meio da casca traduzida. Agora
  `codexEntryTitle`/`codexEntryReference`/`codexEntryLayersNote`
  traduzem só a exibição dos 51 verbetes (títulos EN em tabela no
  `codexData`, na ordem das linhas); o valor interno segue PT, a
  busca EN acha pelo título/referência traduzidos só depois de
  desbloquear (sem vazar verbete bloqueado) e o corpo do verbete
  continua em PT — EN parcial declarado nas configurações. PT sai
  idêntico ao de antes.
- Enxugamento sem cortar conteúdo/regra, compensando parte dos
  textos EN: a tradução de nomes de livros da referência virou
  `referenceLabel` único no `i18n.ts`, compartilhado por códice e
  diário (antes o diário tinha a sua cópia), e as notas de camadas
  EN são tabela paralela sem repetir as chaves PT longas.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 244.418 -> 246.038 B (+1.620, custo líquido dos 51
  títulos EN). Teto de JS embarcado (1.850.000 B) não foi subido;
  dist em disco mede 1.783.618 B embarcados (margem 66.382 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **269/269 verdes** (268 anteriores + título/referência/nota do
  códice localizados sem vazar verbete bloqueado).

## Agente 3 (equipe de 4) — corpo do diário localizado

- Resíduo fechado: com EN escolhido, o detalhe do diário mostrava o
  corpo das 19 entradas em PT no meio da casca traduzida. Agora
  `journalEntryBody` traduz só a exibição (terceiro campo das linhas
  EN do `journal.ts`); o valor interno segue PT, a busca EN acha pelo
  corpo traduzido só depois de desbloquear (sem vazar página futura)
  e PT sai idêntico ao de antes. Aviso de idioma parcial atualizado
  nos dois idiomas: casca, HUD e diário neste idioma; só o corpo dos
  verbetes do códice continua em PT.
- Enxugamento compensando parte dos textos EN: as duas legendas de
  fonte (lira/chamada) repetidas na `ArcaPage` viraram um mapa só,
  DOM idêntico.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 246.038 -> 250.386 B (+4.348, custo líquido dos 19
  registros EN). Teto de JS embarcado (1.850.000 B) não foi subido;
  dist em disco mede 1.788.959 B embarcados (margem 61.041 B),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **269/269 verdes** (corpo do diário localizado sem vazar página
  futura; aviso de parcial atualizado).

## Agente 3 (equipe de 4) — recusa mostra o motivo no idioma da casca

- Resíduo fechado: ordem, ronda e reunião de alimento recusadas pelo
  núcleo mostravam só o erro genérico ("não foi registrada; nada foi
  alterado") — a página descartava o motivo específico, cuja mensagem
  é PT. Agora `applyHelperOrder`/`applyInsideRound`/`applyGatherFood`
  recebem o idioma e devolvem o motivo: PT idêntico à mensagem da
  regra, EN traduzido só na exibição (tabela prefixo→frase das 8
  recusas alcançáveis pela ponte); recusa fora da tabela cai no
  genérico localizado da ação, sem vazar PT nem jargão. A página
  exibe `result.error` direto nos três painéis.
- Enxugamento compensando parte dos textos EN: o par
  adotar+persistir+chamada repetido nos três handlers virou
  `adoptAndPersist(state, cue)` único, mesmo comportamento.
- Medição esbuild bundle+minify: entrada `ArcaPage` (cena e libs
  externas) 250.386 -> 250.948 B (+562, custo líquido das frases EN).
  Teto de JS embarcado (1.850.000 B) não foi subido; dist em disco
  mede 1.788.959 B embarcados (margem 61.041 B), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **270/270 verdes** (269 anteriores + motivo específico nos dois
  idiomas sem vazar PT em EN).

## Agente 3 (equipe de 4) — corpo do códice localizado

- Resíduo fechado: com EN escolhido, o detalhe do códice mostrava o
  corpo dos 51 verbetes em PT no meio da casca traduzida — último
  resíduo declarado do EN parcial. Agora os 86 blocos têm corpo EN de
  exibição (`textEn` em `codexData.ts`, na ordem dos blocos;
  `codexEntryBlocks` em `codex.ts`); camada, ordem, valor interno e
  busca PT não mudam, a busca EN acha pelo corpo traduzido só depois
  de desbloquear (sem vazar verbete bloqueado) e PT sai idêntico.
  Avisos de idioma atualizados nos dois idiomas (configurações e
  créditos): casca, HUD, diário e códice neste idioma.
- Enxugamento compensando parte dos textos EN: os 86 corpos moram numa
  string só com `split("\n")`, como os títulos EN, sem sintaxe de
  array por bloco.
- Medição esbuild bundle+minify da entrada `ArcaPage` (mesmo método
  antes/depois nesta rodada): 380.433 -> 401.462 B (+21.029, custo
  líquido dos 86 corpos EN). Teto de JS embarcado (1.850.000 B) não
  foi subido; dist em disco mede 1.788.959 B embarcados (margem
  61.041 B antes desta rodada), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **270/270 verdes** (corpo EN nos 51 sem vazar bloqueado; avisos de
  idioma atualizados).

## Agente 3 (equipe de 4) — resíduo de EN parcial fechado nos comentários

- Resíduo fechado: comentários da lane ainda declaravam EN parcial
  (códice/diário/objetivos "seguem em PT", título do toast em PT) depois
  de diário, códice e objetivos localizados. Corrigidos em
  `gameState.ts`, `CodexPanel.tsx`, `JournalPanel.tsx` e `i18n.ts`; o
  teste do toast agora trava título EN presente e título PT ausente no
  rótulo em inglês. Nenhuma regra ou texto ao jogador mudou.
- Enxugamento sem cortar conteúdo: teste de idioma repetido em 15
  pontos virou `isEn`/`localized` únicos em `i18n.ts` (códice, diário,
  conquistas, controles, ponte, nomes de animais); os três wrappers de
  campo do diário viraram `journalField` só.
- Medição esbuild bundle+minify da entrada `ArcaPage` (cena e libs
  externas, mesmo método antes/depois nesta rodada):
  271.977 -> 271.917 B (-60). Teto de JS embarcado (1.850.000 B) não
  foi subido; dist em disco mede 1.788.959 B embarcados (margem
  61.041 B antes desta rodada), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b --force` global limpo; suíte da lane `src/game` +
  `src/ui` **270/270 verdes** (toast EN com título traduzido travado).

## Agente 3 (equipe de 4) — compostagem/ração pelo id estável

- Resíduo fechado: o HUD das rondas localizava compostagem e ração
  dos carnívoros mapeando a frase PT exata do núcleo
  (`insideRounds.ts` duplicava as seis frases como chave) — mudar a
  frase no núcleo quebrava a tradução em silêncio e caía no PT cru
  em EN. Agora o snapshot declara `compostagemEstado`
  (ok/late/dry) e `racaoCarnivorosEstado` (ok/low/empty), derivados
  dos mesmos limiares; a frase PT segue no contrato, derivada do
  estado, idêntica à de antes. A UI monta a chave pelo id, sem
  fallback de frase crua, e o HUD mostra sempre a string localizada.
- Enxugamento sem cortar conteúdo/regra: as seis frases duplicadas
  saíram da UI. Medição esbuild bundle+minify da entrada `ArcaPage`
  (cena e libs externas, mesmo método antes/depois nesta rodada):
  271.917 -> 271.616 B (-301 líquidos, já com as tabelas do núcleo).
  Teto de JS embarcado (1.850.000 B) não foi subido; dist em disco
  mede 1.819.984 B embarcados (margem 30.016 B), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **271/271 verdes** (270 anteriores + id estável nos três estados
  de compostagem/ração, frase PT preservada).

## Agente 3 (equipe de 4) — recusa localizada pelo código estável

- Resíduo fechado: a ponte (`gameplayBridge.ts`) localizava a recusa
  do núcleo casando o prefixo da frase PT — mudar a frase no núcleo
  quebrava a tradução em silêncio e caía no genérico. Agora as oito
  recusas alcançáveis pela ponte (ordem, ronda, alimento) têm código
  estável próprio no `GameError` (`jogo_terminado`,
  `ajudante_desconhecido`, `alimento_apos_selamento`,
  `lote_alimento_invalido`, `ano_dentro_fora_de_curso`, `terra_seca`,
  `prioridades_invalidas`, `tarefa_desconhecida`) e o dado de exibição
  (id do ajudante/tarefa, capacidade da ronda) viaja em `detail`, sem
  parse do texto. PT segue idêntico à mensagem da regra; EN monta pelo
  código. Nenhuma regra mudou.
- Enxugamento sem cortar conteúdo: sliders/checks de câmera do painel
  de remapeamento viraram tabelas (`CAMERA_RANGES`/`CAMERA_CHECKS`),
  DOM idêntico. Medição esbuild bundle+minify da entrada `ArcaPage`
  (cena e libs externas, mesmo método antes/depois nesta rodada):
  271.616 -> 271.320 B (-296 líquidos, já com os códigos novos). Teto
  de JS embarcado (1.850.000 B) não foi subido; dist em disco mede
  1.819.984 B embarcados (margem 30.016 B), `qa-budget` ORÇAMENTO OK
  — confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **272/272 verdes** (271 anteriores + recusa EN pelo código estável
  nas oito vias, PT preservado).

## Agente 3 (equipe de 4) — ração da viagem ligada ao jogador

- Resíduo fechado: o HUD da viagem já tinha o seletor de ração
  (`onRationChange` no `VoyageHud`) e o núcleo já tinha `setRation`,
  mas a página nunca ligava o callback — a ração, que por desenho é
  decisão do jogador (ANO-DENTRO), era só leitura. Agora a ponte
  expõe `applyRation` no mesmo padrão de ordem/ronda/alimento
  (estado mais recente do tick, adota e persiste no slot já, chamada
  de confirmação) e a página passa `onRationChange` ao HUD.
  Recusa fora da viagem não altera o estado: PT idêntico à regra
  ("A viagem não está em curso."), EN pelo código estável
  `jogo_encerrado` na tabela da ponte, genérico localizado novo
  (`voyageRation.error`, grupo no fim das tabelas PT/EN para não
  deslocar os índices numéricos de dedup).
- Enxugamento compensando parte do custo, sem cortar conteúdo:
  `applyHelperOrder`/`applyRation` viraram um `applyState` só na
  ponte; handler sem recibo da página (ordem, ração) virou
  `adoptResult` único; checkbox+nota das configurações virou
  parâmetro do `check`; string duplicada "Controles e
  remapeamento"/"Controls and remapping" aliasada pelo índice.
  Medição esbuild bundle+minify da entrada `ArcaPage` (cena e libs
  externas, mesmo método antes/depois nesta rodada):
  271.320 -> 271.915 B (+595 líquidos, custo da ligação da ração
  já com o enxugamento). Teto de JS embarcado (1.850.000 B) não
  foi subido; dist em disco mede 1.819.984 B embarcados (margem
  30.016 B antes desta rodada), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **273/273 verdes** (272 anteriores + ração pela ponte com recusa
  PT/EN fora da viagem e estado original intacto).

## Agente 3 (equipe de 4) — escolha do modo de jogo no novo jogo

- Resíduo fechado: os dois modos aprovados (NARRATIVA §5.10) existiam
  no núcleo (`Difficulty`, história padrão sem derrota por prazo/fome,
  padrão com prazo/pressão/derrota), mas a tela inicial nunca oferecia
  a escolha — todo novo jogo nascia em história sem declarar, e o modo
  padrão era inalcançável pelo jogador. Agora "Novo jogo" abre a etapa
  de confirmação também em slot vazio, com o aviso de apagar só quando
  há save, e a escolha História (pré-selecionada) × Padrão com nota do
  que muda em cada um; `onNewGame(difficulty)` chega ao
  `createGame(undefined, undefined, { difficulty })` da página e o modo
  persiste no envelope do slot (save antigo segue carregando como
  estava). Strings PT/EN novas no grupo `difficulty` no fim das
  tabelas, para não deslocar os índices de dedup; nota longa do item
  quebra dentro do botão (`styles.css`).
- JS: entrada `ArcaPage` (esbuild bundle+minify, cena/libs externas,
  mesmo método antes/depois nesta rodada): 271.915 -> 272.543 B
  (+628, custo líquido da escolha e dos textos PT/EN). Teto de
  1.850.000 B não foi subido; dist em disco mede 1.820.801 B
  embarcados (margem 29.199 B antes desta rodada), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **274/274 verdes** (273 anteriores + história como padrão e padrão
  escolhido sobrevivendo à ida e volta do save).

## Agente 3 (equipe de 4) — tela de derrota do modo padrão

- Resíduo fechado: com a escolha de modo no novo jogo, o modo padrão
  (prazo/pressão/derrota) ficou alcançável, mas a derrota do núcleo
  (`status: "derrota"`, por prazo ou por fome) não tinha tela: a
  partida morta seguia "jogável" na aparência, com toda ação recusada
  (`jogo_terminado`), e continuar o slot reabria o mesmo estado sem
  declarar o fim. Agora o snapshot da ponte deriva
  `defeat: "prazo" | "fome" | null` (condição zerada na viagem =
  fome; senão, prazo), `endgameState` carrega o motivo e
  `shouldShowDefeat` segue a mesma régua da tela de fim (só jogando,
  uma vez por sessão, sem painel por cima; dispensa compartilhada e
  resetada ao carregar estado externo). A página pausa a cena, esconde
  HUD/embarque/toast e mostra a `DefeatScreen` sóbria PT/EN: motivo,
  regra do modo escolhido sem reescrever o relato, slot intacto e
  caminho de volta (título/novo jogo; modo História sem derrota).
  Nenhuma regra do núcleo mudou; modo história nunca chega aqui.
- Enxugamento compensando parte do custo, sem cortar conteúdo:
  casca comum fim/derrota (`EndScreen`) uma vez só no
  `EndgamePanel`, DOM idêntico; `goTitle` único (pausa, fim,
  derrota); `endOpen`/`endInput` únicos na página; frase comum dos
  dois motivos mora na nota uma vez só. Entrada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  272.543 -> 274.374 B (+1.831 líquidos, custo da tela e dos textos
  PT/EN). Teto de 1.850.000 B não foi subido; dist em disco mede
  1.823.847 B embarcados (margem 26.153 B antes desta rodada),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **275/275 verdes** (274 anteriores + derrota com motivo prazo/fome,
  tela uma vez por sessão e textos PT/EN).

## Agente 3 (equipe de 4) — detalhe do objetivo e ordens por fase

- Resíduo fechado: o detalhe do objetivo no HUD mostrava sempre
  "Obra % · embarque % · provisão · prazo da obra" — depois de selar,
  o prazo da obra (congelado, já sem ameaça no modo padrão) e as
  frações fechadas seguiam no HUD da viagem/epílogo/fim como pressão
  vigente falsa. Agora `objectiveDetail` segue a fase do contrato:
  antes de selar, igual a antes; na viagem, só a provisão; no
  epílogo/selada/derrota, detalhe vazio (banner não renderiza linha
  morta). Na mesma régua, "Ordens da família" some da pausa durante
  viagem/epílogo/fim — ordem de obra aceita pelo núcleo sem efeito
  dentro da arca não é oferecida; dentro, quem governa o dia são as
  rondas do painel da viagem.
- Enxugamento compensando parte do custo, sem cortar conteúdo:
  chaves de detalhe por sufixo único na ponte e `panelIf` único na
  página para os quatro painéis condicionais (ordens/viagem/estoque/
  obra). Entrada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 274.374 -> 274.483 B (+109
  líquidos). Teto de 1.850.000 B não foi subido; dist em disco mede
  1.823.847 B embarcados (margem 26.153 B antes desta rodada),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **276/276 verdes** (275 anteriores + detalhe por fase no padrão:
  prazo antes de selar, só provisão na viagem, vazio no
  epílogo/derrota).

## Agente 3 (equipe de 4) — porta/aviários do HUD por fase

- Resíduo fechado: o HUD oferecia sempre o prompt da porta (E) e o
  chip "ir aos aviários/voltar à entrada", em qualquer fase do modo
  construção — antes da porta existir, antes do interior de pé e,
  pior, durante a viagem: prompt de abrir a porta que Deus selou
  (Gn 7:16, a cena já ignorava) e atalho que teletransportaria o
  jogador para fora da arca selada. Agora `hudAffordances` na ponte
  deriva da fase: construção cedo, nada; porta construída e antes da
  selagem, prompt da porta; interior de pé até o embarque, os dois;
  viagem e derrota, nenhum; epílogo/aliança, os dois (arca
  visitável). Fora do modo construção, arca finalizada segue com os
  dois, como antes. O gate vale também para a ação (E da cena,
  gamepad e chip), não só para o desenho do HUD; pregação e challon
  têm listener próprio na cena e não são afetados. Nenhuma regra do
  núcleo mudou.
- Enxugamento compensando e passando do custo, sem cortar conteúdo:
  itens opcionais de título/pausa por prefixo+nome (nota derivada) e
  rótulos de configurações por sufixo único (`settingLabel`, check/
  percentRange/select/subtitle), DOM idêntico. Entrada `ArcaPage`
  (esbuild bundle+minify, cena/libs externas, mesmo método
  antes/depois): 274.483 -> 274.260 B (−223 líquidos). Teto de
  1.850.000 B não foi subido; dist em disco mede 1.823.847 B
  embarcados (margem 26.153 B antes desta rodada), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **277/277 verdes** (276 anteriores + porta/aviários por fase:
  finalizada livre, construção cedo sem nada, embarque com os dois,
  viagem/derrota sem nenhum, epílogo com os dois).

## Agente 3 (equipe de 4) — prompt da porta segue o binding efetivo

- Resíduo fechado: o prompt da porta no HUD mostrava `<kbd>E</kbd>`
  fixo — remapear Interagir no desktop (a cena já lia o binding
  efetivo) ou desvincular a tecla deixava o HUD mandando apertar uma
  tecla que não interage mais. Agora `interactPromptLabel` lê o
  binding efetivo da ponte desktop: tecla remapeada aparece no
  prompt, tecla desvinculada mostra o botão do gamepad e, sem ponte
  (web), segue o padrão "E" da cena. A página recarrega o rótulo ao
  entrar/retomar, como a cena recarrega os bindings.
- Enxugamento compensando parte do custo, sem cortar conteúdo:
  retomar (`resumeGame`, cinco sítios) e pausar/retomar
  (`togglePause`, Esc/B e Start) viraram helpers únicos. Entrada
  `ArcaPage` (esbuild bundle+minify, cena/libs externas, mesmo
  método antes/depois): 274.260 -> 274.414 B (+154 líquidos). Teto
  de 1.850.000 B não foi subido; dist em disco mede 1.822.359 B
  embarcados (margem 27.641 B antes desta rodada), `qa-budget`
  ORÇAMENTO OK — confirmação no próximo `vite build` assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **278/278 verdes** (277 anteriores + prompt pelo binding efetivo:
  web "E", remapeado "F", só gamepad "X").

## Agente 3 (equipe de 4) — dica de controles do HUD segue o binding efetivo

- Resíduo fechado: a linha de controles do HUD mandava "Shift correr ·
  Esc/Start pausa · gamepad: A interage" fixos e o aria do botão de
  pausa dizia "Pausar (Esc)" — correr, pausar e interagir são
  remapeáveis no desktop, então remapear/desvincular deixava o HUD
  ensinando tecla/botão que não fazem mais a ação. Agora
  `hudControlLabels` monta a linha e o aria pelos bindings efetivos
  (pausa mostra teclado/gamepad juntos; ação desvinculada aparece
  "—", nunca o padrão falso); sem ponte (web) valem os padrões de
  antes. A página guarda a view de input e deriva prompt da porta,
  dica e aria no render, no idioma vigente. Nenhuma regra mudou.
- Enxugamento compensando parte do custo, sem cortar conteúdo:
  classe `game-menu` dos três navs virou constante compartilhada
  `MENU` no `PanelShell`, DOM idêntico. Entrada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  274.414 -> 274.845 B (+431 líquidos). Teto de 1.850.000 B não foi
  subido; dist em disco mede 1.822.359 B embarcados (margem 27.641 B
  antes desta rodada), `qa-budget` ORÇAMENTO OK — confirmação no
  próximo `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **279/279 verdes** (278 anteriores + dica pelos bindings: padrão
  web PT/EN, remapeado Ctrl/P/Start/X sem Shift, desvinculado "—").

## Agente 3 (equipe de 4) — voltar/pausar seguem o binding efetivo

- Resíduo fechado: voltar/pausar são remapeáveis no desktop
  (Cancel/MenuBack, Pause/MenuPause, MenuConfirm), mas a página só
  ouvia Escape fixo e a navegação de menus só B/Start/A fixos —
  remapear deixava a tecla/botão novos sem efeito e os antigos
  mandando. Agora `backPauseKeyboardAction` e `menuGamepadButtons`
  leem os bindings efetivos: voltar fecha painel ou pausa, pausar só
  sem painel, desvinculado nunca volta ao padrão falso e digitar num
  campo não dispara tecla remapeada. Sem ponte (web) e nos padrões
  o comportamento é o de antes; os bindings carregam já no título.
  Junto, a página parou de alternar a porta no confirmar do gamepad:
  a cena já interage pelo binding de Interact, e os dois toggles se
  anulavam. Nenhuma regra do núcleo mudou.
- Enxugamento compensando parte do custo, sem cortar conteúdo:
  rótulo de binding do prompt da porta e da dica do HUD virou
  `bindingLabel` único. Entrada `ArcaPage` (esbuild bundle+minify,
  cena/libs externas, mesmo método antes/depois): 274.845 ->
  275.561 B (+716 líquidos). Teto de 1.850.000 B não foi subido;
  dist em disco mede 1.824.205 B embarcados (margem 25.795 B antes
  desta rodada), `qa-budget` ORÇAMENTO OK — confirmação no próximo
  `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **281/281 verdes** (279 anteriores + voltar/pausar remapeados no
  teclado/gamepad, Escape antigo inerte, desvinculado sem padrão
  falso e campo editável protegido).

## Agente 3 (equipe de 4) — rodapé do título segue os bindings de menu

- Resíduo fechado: confirmar/voltar/pausar nos menus são remapeáveis
  no desktop (MenuConfirm/MenuBack/MenuPause) e a navegação já lia os
  bindings efetivos, mas o rodapé da tela inicial ainda mandava
  "A confirma, B volta, Start pausa" fixos — remapear/desvincular
  deixava o título ensinando botão que não faz mais a ação. Agora
  `titleGamepadHint` monta a dica pelos bindings efetivos de menu
  (desvinculado aparece "—", nunca o padrão falso) e a página a passa
  ao `TitleScreen`; sem ponte (web) o texto é o de antes, nos dois
  idiomas. Nenhuma regra do núcleo mudou.
- JS: entrada `ArcaPage` (esbuild bundle+minify, cena/libs externas,
  mesmo método antes/depois): 275.561 -> 275.787 B (+226 líquidos,
  custo da dica; tentativas de dedup de helper/componente saíram mais
  caras e foram revertidas). Teto de 1.850.000 B não foi subido;
  dist em disco mede 1.824.205 B embarcados (margem 25.795 B antes
  desta rodada), `qa-budget` ORÇAMENTO OK — confirmação no próximo
  `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **282/282 verdes** (281 anteriores + rodapé pelos bindings: padrão
  web PT/EN idêntico, remapeado X/Y sem A/Start, desvinculado "—").

## Agente 3 (equipe de 4) — título da janela é o do jogo, não o do laboratório

- Resíduo fechado: a aba/janela herdava o `<title>` do laboratório
  ("Protótipo Arca de Noé — Fauna Lab") mesmo dentro do jogo e com
  EN escolhido. Agora a página declara `document.title` junto do
  `lang`: "Arca de Noé", o nome vigente nos dois idiomas enquanto o
  nome em EN não é decidido (régua do i18n.ts). Nenhuma regra mudou.
- Enxugamento compensando com folga, sem cortar conteúdo: o botão
  "Voltar"/"Back" repetido em 11 painéis virou padrão do
  `PanelShell` pelo locale (DOM idêntico; chaves `*.back` seguem na
  tabela deduplicada) e eyebrow+logo do loading/título viraram
  `EyebrowLogo` único. Entrada `ArcaPage` (esbuild bundle+minify,
  cena/libs externas, mesmo método antes/depois): 275.787 ->
  275.655 B (−132 líquidos). Teto de 1.850.000 B não foi subido;
  dist em disco mede 1.824.205 B embarcados (margem 25.795 B antes
  desta rodada), `qa-budget` ORÇAMENTO OK — confirmação no próximo
  `vite build` assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **283/283 verdes** (282 anteriores + voltar padrão idêntico nas
  chaves dos painéis nos dois idiomas).

## Agente 3 (equipe de 4) — retry do loading alcançável no controle

- Resíduo fechado: erro de carregamento mostra "tentar de novo" antes
  de `loading.done`, mas a navegação por gamepad só ligava com
  `loading.done` e o seletor de foco não incluía `.game-loading` —
  quem joga só no controle/Deck não alcançava o botão. Agora a
  página liga a navegação também com `loading.errorUrl` (voltar/
  pausar no título seguem no-op), o seletor inclui o escopo do
  loading e o retry nasce focado, então confirmar recarrega direto.
  Nenhuma regra do núcleo mudou.
- Enxugamento compensando com folga, sem cortar conteúdo: os escopos
  focáveis viraram uma lista compacta expandida por `map` (seletor
  final idêntico nos escopos antigos). Entrada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  275.655 -> 275.580 B (−75 líquidos). Teto de 1.850.000 B não foi
  subido; dist em disco mede 1.821.584 B embarcados (margem
  28.416 B antes desta rodada), `qa-budget` ORÇAMENTO OK —
  confirmação no próximo `vite build` assentado fica com a
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **285/285 verdes** (283 anteriores + seletor com loading e escopos
  antigos preservados, retry focado só no erro).

## Agente 3 (equipe de 4) — oferta de ajuda do vizinho respondível

- Resíduo fechado: o evento de sociedade aos 55% da obra gravava
  `pendingHelpOffer` no núcleo, mas snapshot/painéis nunca o expunham —
  a oferta nascia no tick e o jogador não podia aceitar nem recusar
  (e ela ficava pendente para sempre, inclusive no save). Agora o
  snapshot declara `helpOffer` (custo/ganho reais de `HELP_OFFER`,
  null sem oferta ou já na viagem), o painel de ordens mostra
  aceitar/recusar com custo e ganho, e a página responde pelo núcleo
  (`applyHelpOffer`/`respondToHelpOffer`) sobre o estado mais recente
  do tick, adotando e persistindo já; recusa sem provisão é localizada
  PT/EN pelo código estável, sem alterar o estado. Nenhuma regra do
  núcleo mudou (só o `detail` do custo na recusa, para exibição EN).
  Escambo (`tradeWithNeighbor`) segue sem superfície na UI — resíduo
  conhecido para rodada futura, não fingido aqui.
- JS: entrada `ArcaPage` (esbuild bundle+minify, cena/libs externas,
  mesmo método antes/depois): 275.580 -> 277.428 B (+1.848 líquidos,
  custo da seção/textos PT/EN; botões em tabela e textos enxutos já
  aplicados). Teto de 1.850.000 B não foi subido; dist em disco mede
  1.821.584 B embarcados (margem 28.416 B antes desta rodada),
  `qa-budget` ORÇAMENTO OK — confirmação no próximo `vite build`
  assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **286/286 verdes** (285 anteriores + oferta pendente exposta com
  custo/ganho reais, aceitar/recusar pelo núcleo, recusa localizada
  PT/EN e estado original intacto).

## Agente 3 (equipe de 4) — escambo com vizinhos jogável na UI

- Resíduo fechado: `tradeWithNeighbor`/`availableTrades` existiam no
  núcleo sem superfície — o jogador nunca podia trocar. Agora o
  snapshot declara `trades` (ofertas vigentes já com o preço da
  estação, estoque restante do vizinho e custo de 10 min; vazio na
  viagem/fim/esgotado), o painel de ordens mostra a seção "Escambo
  com vizinhos (sem moeda)" com entregar/receber/restam por oferta
  (ferreiro, agricultor, pastor — ofício, sem nome inventado) e a
  página troca pelo núcleo (`applyTrade`) sobre o estado mais
  recente do tick, adotando e persistindo já. Recusa sem estoque ou
  oferta esgotada é localizada PT/EN pelo código estável
  (`estoque_insuficiente`/`troca_indisponivel`), sem alterar o
  estado; nenhuma regra do núcleo mudou. Com isto não resta ação de
  sociedade sem UI (pregação segue na cena, ajuda e escambo no
  painel).
- Enxugamento compensando parte do custo: ajuda/escambo/ração da
  ponte viraram uma fábrica só (`applyAction`), mesmo comportamento.
  A entrada isolada `ArcaPage` (esbuild, cena externa) sobe
  277.428 -> 287.103 B porque puxa seções do núcleo
  (sociedade/logística) que no build real já embarcam nos chunks
  compartilhados com a cena; o embarcado medido por `vite build` +
  `qa-budget` com o escambo dentro foi 1.824.248 B e, com edições
  paralelas das outras lanes, 1.826.671 B (margem 23.329 B),
  ORÇAMENTO OK. Teto de 1.850.000 B não foi subido.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **287/287 verdes** (286 anteriores + escambo pela ponte: ofertas
  com preço/estoque/minutos, troca pelo núcleo, restante caindo,
  esgotado fora do snapshot, recusa localizada PT/EN, original
  intacto e nada na viagem).

## Agente 3 (equipe de 4) — transporte da família jogável na UI

- Resíduo fechado: trenó/jumento, carro de bois (construir ou trocar
  por alimento) e desatolar existiam no núcleo, mas só a simulação
  os acionava — o jogador nunca saía do ombro e um carro atolado
  ficaria atolado para sempre. Agora o snapshot da ponte declara
  `transport` (tier/capacidade/progresso reais do contrato, próximo
  salto com custo/minutos/trava/capacidade do config; null na
  viagem/fim), o painel de ordens mostra a seção "Transporte da
  família" PT/EN e a página executa pelo núcleo (`applyTransport`)
  sobre o estado mais recente do tick, adotando e persistindo já.
  Recusa (trava de meio de obra, sem estoque/provisão) é localizada
  PT/EN pelo código estável, sem alterar o estado; nenhuma regra do
  núcleo mudou (só o `detail` da provisão na troca do carro, para a
  exibição EN — a frase EN de `alimento_insuficiente` virou genérica
  verdadeira, valendo também para a ajuda).
- JS: entrada isolada `ArcaPage` (esbuild, cena externa) sobe
  287.103 -> 292.846 B porque puxa as ações de transporte que no
  build real já embarcam nos chunks compartilhados; `vite build`
  isolado em temporário mediu 1.829.633 B embarcados (margem
  20.367 B, com edições paralelas das outras lanes). Teto de
  1.850.000 B não foi subido; confirmação no build assentado fica
  com a coordenação/QA.
- Prova: `tsc -b` global limpo (um vermelho transitório da lane de
  animais durante edição paralela assentou); suíte da lane
  `src/game` + `src/ui` **288/288 verdes** (287 anteriores +
  transporte pela ponte: snapshot com custo/trava/capacidade,
  trenó -> carro -> atolado -> desatolar, recusa localizada PT/EN,
  original intacto e nada na viagem).

## Agente 3 (equipe de 4) — passagens do arco jogáveis na UI

- Resíduo fechado: `sealArk`, `exitArk`, `buildAltar`,
  `offerSacrifice` e `makeCovenant` só existiam na simulação — a
  viagem e o desfecho eram inalcançáveis jogando. Agora o snapshot da
  ponte declara `passage` (próxima passagem cabível, nas condições
  exatas do núcleo) e a página executa pelo núcleo (`applyPassage`)
  sobre o estado mais recente do tick, adotando e persistindo já:
  entrar no painel de estoque quando obra/embarque/provisão estão
  prontos (a família entra; quem fecha a porta é Deus, Gn 7:16 —
  nunca botão de "selar"), sair/altar/oferta/aliança no painel da
  viagem. Recusa é localizada PT/EN pelo código estável do bloqueio
  (porta/animais/obra/alimento, com quanto falta no `detail`;
  obra incompleta não finge mais ser `animais_fora`), sem alterar o
  estado; nenhuma regra do núcleo mudou.
- JS: entrada isolada `ArcaPage` (esbuild, cena externa)
  292.846 -> 296.985 B porque puxa a cadeia da viagem que no build
  real já embarca nos chunks compartilhados; `vite build` isolado em
  temporário mediu 1.834.177 B embarcados (margem 15.823 B, com
  edições paralelas das outras lanes). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com a coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **289/289 verdes** (288 anteriores + passagens pela ponte: nada
  oferecido/recusa localizada antes da hora, entrar com tudo pronto,
  sair cedo recusado, terra seca -> sair -> altar -> oferta de 38
  grupos -> aliança/vitória, original intacto).

## Agente 3 (equipe de 4) — trabalho do Noé jogável na UI

- Resíduo fechado: `harvestTree`, `collectPitch`, `depositCarried`,
  `deliverMaterial` e `workOnModule` existiam no núcleo, mas o jogador
  só ordenava aos ajudantes — nunca trabalhava junto. Agora o snapshot
  da ponte declara `playerWork` (carga/capacidade, estoque, árvores e
  módulos em foco para entregar/trabalhar; null na viagem/fim), o
  painel da obra mostra "Trabalhar junto" PT/EN e a página executa
  pelo núcleo (`applyPlayerWork`) sobre o estado mais recente do
  tick, adotando e persistindo já: coletar madeira/betume enche a
  carga, depositar vai ao estoque, entregar leva do estoque ao módulo
  em foco que falta material e trabalhar aplica 5 min ao módulo
  pronto em foco. Recusa (carga cheia, sem estoque, material
  completo/faltando) é localizada PT/EN pelo código estável, sem
  alterar o estado; nenhuma regra do núcleo mudou.
- Enxugamento compensatório: `PanelShell` ganhou atalho `prefix`
  (aria/título/classe derivam do prefixo, DOM idêntico) aplicado a
  11 painéis e as tabelas de chaves de etapa/tipo do painel da obra
  viraram derivação (etapa -> `work.stage<N>`, tipo -> camelCase com
  duas exceções). Entrada isolada `ArcaPage` (esbuild, cena externa)
  296.985 -> 296.317 B só com o enxugamento; com a seção nova ela
  sobe porque puxa as ações do núcleo que no build real já embarcam
  no chunk compartilhado com a cena. `vite build` isolado em
  temporário mediu 1.833.073 B embarcados (margem 16.927 B, com
  edições paralelas das outras lanes). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **290/290 verdes** (289 anteriores + trabalho do Noé pela ponte:
  snapshot, coletar madeira/betume, carga cheia localizada PT/EN,
  depositar, entregar sem estoque localizado, entregar, trabalhar
  até concluir o módulo em foco, original intacto e nada na viagem).

## Agente 3 (equipe de 4) — bloqueios de entrada no painel de estoque

- Resíduo fechado: a ação de reunir a família e entrar só aparecia
  com tudo pronto e o painel de estoque não dizia o que faltava —
  porta não construída, grupos fora e módulos pendentes só existiam
  no contrato (`sealBlockers`) e na recusa, que o jogador nunca via
  porque o botão nem nascia. Agora o resumo do estoque declara
  `blockers` (os bloqueios do contrato, sem o de alimento, que já é
  a linha de provisão do painel) já localizados pelo código estável
  e o painel lista "Para entrar, ainda falta:" com cada motivo e
  quanto falta, PT/EN; nenhuma regra do núcleo mudou e quem fecha a
  porta segue sendo Deus (Gn 7:16).
- Enxugamento compensatório (margem fina): a tabela de recusas EN
  saiu da ponte para o i18n (`refusalText`) e é reusada pelos
  bloqueios sem duplicar texto; os oito handlers da página viraram
  um helper `bridge` só; o bloco repetido das três noras no códice
  (PT e EN) virou constante/segmento vazio reconstruído, texto
  idêntico. Entrada isolada `ArcaPage` (esbuild bundle+minify, cena
  e libs externas, mesmo método antes/depois): 301.944 -> 301.933 B
  (-11 líquidos com a seção nova dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **291/291 verdes** (290 anteriores + bloqueios de entrada no
  resumo: porta/animais/obra com quanto falta, alimento fora por já
  ser linha própria, EN sem vazar PT).

## Agente 3 (equipe de 4) — enxugamento compensatório (margem fina)

- Sem cortar conteúdo/regra: o par tocar som essencial + enfileirar
  legenda, duplicado nos efeitos de transição de estado e de
  corvo/pomba da página, virou `playEssential` único — som e legenda
  seguem nascendo juntos da mesma transição real, primeira leitura
  segue só registrando. A casca das três linhas de sociedade/
  transporte do painel de ordens (ajuda, escambo, transporte) virou
  `OrdersRow` único, DOM idêntico.
- Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 301.933 -> 301.643 B
  (-290 B). Teto de 1.850.000 B não foi subido; confirmação no
  build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **291/291 verdes**.

## Agente 3 (equipe de 4) — recusas EN completas + enxugamento

- Resíduo fechado: três códigos de recusa do núcleo
  (`modulo_desconhecido`, `vizinho_desconhecido`,
  `quantidade_invalida`) estavam fora da tabela EN de recusas e
  caíam no genérico em inglês, perdendo o motivo específico que o
  PT mostra. Agora a tabela cobre todos os `GameErrorCode`, com
  `detail` (id do módulo/vizinho) viajando na recusa como nas
  demais; PT idêntico à mensagem da regra, nenhuma regra mudou.
- Enxugamento compensatório (margem fina): os cues simples de
  áudio viraram tabela evento -> cue (casos com desfecho próprio —
  selagem, pomba, marcos — seguem explícitos); a ordem das rondas
  e o rótulo da ronda moram uma vez só no HUD da viagem
  (`meio_dia` -> `meio-dia` na ponte e nas rondas). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 301.643 -> 301.559 B (-84 líquidos já com
  as três recusas EN dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **292/292 verdes** (291 anteriores + tabela de recusas EN
  completa, PT intacto).

## Agente 3 (equipe de 4) — conquistas/stat do códice ligadas + enxugamento

- Resíduo fechado: as 3 conquistas do códice
  (`codice_primeiro_verbete`, `codice_todas_as_categorias`,
  `codice_completo`) e a estatística `verbetes_codice_lidos`
  existiam só na definição desktop e nunca eram alimentadas — o
  painel as mostraria sempre não alcançadas e a stat em "—" para
  sempre. Agora `codexAchievementIds` deriva as três do perfil de
  leitura (primeiro verbete; um de cada categoria; todos), a
  página mescla conquistas/stats do núcleo com as do códice no
  painel, no fim de arco e na ponte desktop (ler verbete também
  empurra à ponte), e o catálogo web passou a 32 conquistas/10
  stats PT/EN, sem "momento 0" e sem beat 18. Nenhuma regra do
  núcleo mudou; os 29 IDs do núcleo seguem na mesma ordem.
- Correção da fatia 12 do gate: o teste do fallback ainda esperava
  só os 29 do núcleo; agora trava 29 do núcleo + 3 do códice no
  fim (32), stat do códice com valor e paridade EN, e
  `codexAchievementIds` tem prova própria (vazio, primeiro, todas
  as categorias sem completar, completo).
- Enxugamento compensatório (margem fina), sem cortar
  conteúdo/regra: mapas de sufixo em forma compacta
  (`suffixKeys` aceita `id:sufixo,...`), tabela da família e
  rótulos de entrada em linhas, mapas do núcleo/UI em linhas
  `id|campo` separadas por `~` (`src/game/rows.ts`: receitas,
  objetivos, estações, transporte, tarefas/rótulos do ano dentro,
  cues de áudio, severidade, cooldown), diário e conquistas/stats
  em string única por catálogo e valores EN do i18n em string
  única separada por `~` (`#N` = dedup, como antes). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 301.559 -> 301.251 B
  (-308 líquidos já com conquistas/stat do códice dentro, que
  custaram +973 B antes do enxugamento). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; prova focada
  `saveChoiceAchievements.test.ts` + `codex.test.ts` **20/20
  verdes**; suíte da lane `src/game` + `src/ui` **294/294
  verdes** (292 anteriores + conquistas do códice).
- Para o Agente 4 sincronizar: `desktop/steam/achievements.cjs`
  (`wiring` das 3 do códice e da stat, que agora são alimentadas
  pela UI) e press/loja ao estado assentado.

## Agente 3 (equipe de 4) — ração depois da saída + enxugamento

- Resíduo fechado: `setRation` era a única ação da viagem sem a
  régua de saída — depois de sair da arca (janela altar/oferta/
  aliança, ainda em andamento), o seletor de ração do painel da
  viagem seguia ativo e a troca era aceita e persistida, sem
  viagem onde a ração valesse. Agora o núcleo recusa com o mesmo
  `jogo_encerrado` de `advanceVoyage` ("Já saíram da arca.", EN
  pela tabela de recusas) e a página só oferece o seletor na
  viagem em curso (`inside` presente e sem derrota); fora dela a
  ração é só leitura. Nenhuma outra regra mudou.
- Enxugamento compensatório (margem fina), sem cortar conteúdo:
  o envelope programado repetido seis vezes no motor de áudio
  (som essencial, lira x3, chamada x2) virou `envelope` único e
  o filtro programado repetido cinco vezes virou `filter` único —
  mesmos nós, mesmos valores, mesma ordem de criação. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 301.251 -> 300.546 B
  (-705 líquidos já com guarda e gate dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **294/294 verdes** (asserções novas dentro dos testes
  vigentes: ração recusada depois da saída no núcleo e pela
  ponte PT/EN, estado original intacto).

## Agente 3 (equipe de 4) — canteiro/porta/prazo depois do selamento + enxugamento

- Resíduo fechado: as ações do canteiro (coleta, depósito, entrega,
  trabalho, embarque, ordens, pregação, escambo, ajuda, desatolar)
  só conferiam o status — a UI já não as oferecia na viagem
  (playerWork/ordens null), mas o núcleo aceitava por fora dela:
  selar de novo reiniciaria a viagem, a porta selada abriria
  (Gn 7:16) e o tick da cena na viagem processava ajudantes no
  canteiro e podia derrotar pelo prazo da obra já selada. Agora
  `ensureYard` recusa com código estável `canteiro_encerrado`
  (EN na tabela de recusas), a porta só volta a abrir depois da
  saída (arca visitável) e `advanceTime` para ajudantes/prazo/
  pressão no selamento (relógio e estação seguem). Na mesma régua:
  challon/corvo/pomba depois da saída recusados (`ensureInside`,
  compartilhado com ração/passagem), abertura e altar sem repetição.
  Nenhuma regra pré-selamento mudou.
- Enxugamento compensatório (margem fina), sem cortar
  conteúdo/regra: literal `em_andamento` virou constante `PLAYING`
  uma vez só, guarda de módulo concluído/bloqueado duplicada em
  entregar/trabalhar virou `availableModule` e o código de recusa
  do transporte mora uma vez só. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 300.546 -> 300.389 B (-157 líquidos já com as
  guardas dentro). Teto de 1.850.000 B não foi subido; confirmação
  no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **295/295 verdes** (294 anteriores + selada não reabre
  canteiro/porta/prazo e challon/altar não repetem nem depois da
  saída, em `voyage.test.ts`).

## Agente 3 (equipe de 4) — epílogo só depois da saída + enxugamento

- Resíduo fechado: `offerSacrifice` só conferia `altarBuilt` e
  `makeCovenant` só `offeredGroups` — flag inconsistente de save
  (altar/oferta sem `exited`) oferecia o holocausto e fazia a
  aliança dentro da arca selada. Agora `ensureExited` guarda
  altar, holocausto e aliança (Gn 8:20-9:17), e a carga do save
  saneia o epílogo na mesma régua: `altarBuilt` exige saída,
  `offeredGroups` exige altar (sem repetição) e `covenant` exige
  oferta; dias de corvo/pomba fora do relógio, repetidos ou
  futuros também são saneados. Nenhuma regra do fluxo legítimo
  mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: enum do
  save repetido dez vezes virou `oneOf` único; oscilador e fonte
  de ruído do motor de áudio (essencial, lira, chamada) viraram
  `oscillator`/`noiseSource` com a mesma ordem de nós; clone +
  evento único da viagem virou `voyageDone` e a recusa da aliança
  mora uma vez só. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  300.389 -> 300.349 B (-40 líquidos já com as guardas dentro).
  Teto de 1.850.000 B não foi subido; confirmação no build
  assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **295/295 verdes** (asserções novas dentro dos testes
  vigentes de `voyage.test.ts`: oferta/aliança recusadas sem
  saída e save inconsistente saneado na carga).

## Agente 3 (equipe de 4) — challon/aves/saída/porta coerentes no save + enxugamento

- Resíduo fechado: a carga do save saneava o epílogo, mas aceitava
  `windowOpen`/`oliveLeaf`/`doveDidNotReturn`/`exited`/`doorOpen`
  soltos em qualquer dia — flag inconsistente destravava o beat da
  abertura (Gn 8:6), a conquista da folha, a saída precoce pela
  pomba que "não voltou" e a porta aberta dentro da arca selada
  (Gn 7:16). Agora a carga exige a mesma régua do núcleo: abertura
  só no marco (dia 263), corvo/pomba só com abertura e envio no/
  depois do marco, pomba com espera de sete dias entre envios
  (Gn 8:10,12) e nada depois do envio sem retorno, folha só de
  envio que a produziria, sem-retorno só de envio com a superfície
  seca, saída só com terra seca ou sem-retorno, e porta aberta só
  construída e fora da selada (visitável depois da saída). Relato
  coerente sobrevive intacto; nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: contadores
  do save (sociedade, ano dentro, estoque/carga, ajudantes,
  logística) viraram tabela de chaves `loadCounters`, com o mesmo
  valor e o mesmo rótulo de erro derivado de prefixo + chave.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 300.349 -> 300.212 B
  (-137 líquidos já com o saneamento dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado fica
  com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **295/295 verdes** (asserções novas dentro do teste vigente de
  `voyage.test.ts`: flags sem marco saneadas e saída recusada;
  relato coerente preservado, envio sem a espera de sete dias cai).

## Agente 3 (equipe de 4) — status/embarque coerentes no save + enxugamento

- Resíduo fechado: a carga do save saneava challon/aves/saída/
  epílogo/porta, mas aceitava `status` e `embarkedGroups` soltos —
  vitória sem aliança fechava o arco (beat 19/fim de jogo),
  derrota sem causa perdia a partida (inclusive no modo história,
  que não derrota por prazo nem fome) e grupo embarcado sem
  porta/rampa/recinto aparecia dentro da arca antes da obra.
  Agora a carga exige a mesma régua do núcleo: vitória só com
  aliança (save antigo sem viagem mantém a vitória do selamento
  antigo; aliança coerente com status defasado fecha o arco),
  derrota só no padrão e pela causa produzida (prazo estourado
  antes de selar ou condição zerada na viagem; condição da
  história tem piso 5 na carga) e embarque fora da viagem só com
  `embarkBlockers` vazio (porta conferida aberta só para a régua,
  pois pode ter fechado depois; selada, ninguém desembarca).
  Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: guardas
  de texto/lista do save viraram `isStr`/`arr` únicos, enums do
  save viraram string `"a|b|c"` no `oneOf` e cadeias repetidas
  (catálogo, sociedade, logística, pessoas, viagem) viraram
  aliases locais. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 300.212 -> 300.081 B (-131 líquidos já com o
  saneamento dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **295/295 verdes** (asserções novas dentro do teste
  vigente de `voyage.test.ts`: vitória/derrota sem causa caem,
  história com piso, aliança coerente fecha, embarque precoce
  cai e embarque com obra pronta/porta fechada fica, vitória
  antiga e derrota legítima permanecem).

## Agente 3 (equipe de 4) — obra coerente no save + enxugamento

- Resíduo fechado: a carga do save saneava challon/aves/saída/
  epílogo/porta/status/embarque, mas aceitava módulo concluído,
  com material entregue ou trabalho aplicado sem os
  pré-requisitos concluídos — flag inconsistente erguia porta/
  recinto sem casco e destravava embarque/selagem. Agora a carga
  exige a mesma régua de `deliverMaterial`/`workOnModule`:
  bloqueado cai inteiro (done/entrega/trabalho, em cascata até
  assentar), trabalho sem receita completa zera mantendo a
  entrega, e receita completa + trabalho completo conclui, como
  no núcleo. Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: enums do
  save com padrão viraram `pick` único, os dois materiais viraram
  `RESOURCES` do catálogo (save/actions/helpers/state), anúncio
  de virada de estação e recusa de carga cheia moram uma vez só,
  fase do ano dentro deriva de `PHASE_RANGES` e a guarda da
  challon aberta é única para corvo/pomba. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 296.762 -> 296.700 B (-62 líquidos já
  com o saneamento dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **296/296 verdes** (295 anteriores + teste novo em
  `game.test.ts`: porta/recinto sem base caem, trabalho sem
  receita zera mantendo entrega, embarque/porta caem juntos e
  obra legítima completa permanece).

## Agente 3 (equipe de 4) — viagem coerente no save + enxugamento

- Resíduo fechado: a carga do save saneava challon/aves/saída/
  epílogo/porta/status/embarque/obra, mas aceitava `voyage`
  solta — viagem selada sem obra completa, sem todos os grupos
  dentro ou sem a provisão mínima da selagem destravava beats da
  viagem, saída e aliança sem nunca ter selado. Agora a carga
  exige a mesma régua de `sealArk`/`sealBlockers` (obra, embarque
  e `foodDaysAtSeal` >= mínimo, Gn 6:21): viagem sem a régua cai
  inteira e o jogo volta ao canteiro; provisão atual é capada na
  do selamento, pois a viagem só consome. Nenhuma regra do fluxo
  legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: IDs
  conhecidos do save (módulos/grupos/altar) viraram conjuntos uma
  vez só, recurso pendente/entregas reusam `oneOf` sobre
  `RESOURCES`, status do carro de bois simplificado na mesma
  régua e alias da viagem selada. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 300.019 -> 300.005 B (-14 líquidos já com o
  saneamento dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **296/296 verdes** (asserções novas dentro do teste
  vigente de `voyage.test.ts`: viagem sem obra/embarque/provisão
  cai e provisão atual capada na do selo).

## Agente 3 (equipe de 4) — sociedade coerente no save + enxugamento

- Resíduo fechado: a carga do save saneava challon/aves/saída/
  epílogo/porta/status/embarque/obra/viagem, mas aceitava
  `society` solta — evento visto antes da fração da obra que o
  dispara, oferta de ajuda pendente sem o evento dos 55% (ganho
  de madeira/betume antes da hora) e `tradesDone` acima do
  estoque do vizinho. Agora a carga exige a mesma régua de
  `advanceTime`/escambo: evento só com a fração alcançada (sem
  repetidos nem id inventado), oferta só do evento dela e do
  vizinho dela, trocas capadas no `maxTrades` da oferta.
  Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: `uniq`/
  `idSet` únicos no save, objetivo em linhas compactas, roster
  da família em tuplas, classes de cuidado/tarefas do ano dentro
  e kinds/prefixos do catálogo em string, container de slots,
  dificuldade, qualidade/DPR, motivo de binding e referências
  EN uma vez só. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 300.005 -> 299.953 B (-52 líquidos já com o
  saneamento dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **297/297 verdes** (296 anteriores + teste novo em
  `game.test.ts`: oferta/eventos antes da obra caem, trocas
  capadas e, com a obra completa, evento/oferta legítimos
  permanecem).

## Agente 3 (equipe de 4) — transporte coerente no save + enxugamento

- Resíduo fechado: a carga do save saneava challon/aves/saída/
  epílogo/porta/status/embarque/obra/viagem/sociedade, mas aceitava
  `logistics` solta — carro de bois antes da fração da obra que o
  destrava (20%; trenó/jumento 10%), viagens/lama/atolamento sem
  carro, atolamento acima das viagens e dois ajudantes usando o
  mesmo equipamento (ou equipamento que a família não tem). Agora a
  carga exige a mesma régua de `ensureTransportUnlocked`/
  `availableTransportTier`/`finishCartTrip`: tier sem fração volta a
  ombro e zera os contadores do carro, atolamento capa nas viagens,
  só um ajudante fica com o equipamento (e só em tarefa que o usa),
  viagem numerada só entregando e `nextTripId` nunca colide com
  viagem em curso. Nenhuma regra do fluxo legítimo mudou; fixture
  antiga do teste de logística, que montava o carro sem obra, passou
  a montar a obra completa, como numa partida legítima.
- Enxugamento compensatório, sem cortar conteúdo/regra: clone +
  eventos das ações viraram `begin` único; ids das conquistas web
  derivam de `ACHIEVEMENT_IDS` (o núcleo emite por índice na mesma
  lista, + os 3 do códice no fim); `INSIDE_TASKS` do núcleo é a
  lista que a UI reexporta e os mapas de chaves de tarefa/classe/
  sinal derivam os ids das listas existentes (`orderedKeys`, só os
  sufixos moram na UI). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  299.953 -> 299.835 B (-118 líquidos já com o saneamento dentro).
  Teto de 1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **298/298 verdes** (297 anteriores + teste novo em `game.test.ts`:
  carro antes da obra cai com contadores e equipamento duplicado,
  `nextTripId` não colide; obra completa mantém carro, capa
  atolamento e deixa o equipamento com um ajudante só).
- Resíduo fechado: a carga do save aceitava a configuração do ano
  dentro vinda do arquivo — dias jogáveis por fase editados
  encurtavam o ano aprovado (14 história / 20 padrão) e
  `roundCapacity` acima de 4 dava mãos extras na ronda; classes de
  cuidado aceitavam quarentena/doença/sinal sem a régua do núcleo
  (grupo de outra classe em observação, recuperação fora de
  quarentena, sinal inventado). Agora dias/capacidade derivam da
  dificuldade (`configForDifficulty` em `createVoyage`), dias
  jogáveis concluídos capam no total planejado e cada classe exige
  a régua de `performInsideRound`: grupo em observação só com
  descuido >= 3 e da própria classe, quarentena só dele com
  recuperação < 2, sinal derivado do descuido (salvo quarentena e
  o "se_recuperando" recém-saído dela). Nenhuma regra do fluxo
  legítimo mudou; quarentena legítima permanece.
- Enxugamento compensatório, sem cortar conteúdo/regra: a leitura
  da configuração do ano dentro saiu do save (deriva da
  dificuldade) e a tabela de sinais virou o `signalForNeglect` do
  núcleo, reusado na carga. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  299.835 -> 299.681 B (-154 líquidos já com o saneamento dentro).
  Teto de 1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **298/298 verdes** (asserções novas no teste vigente de
  `year-inside.test.ts`: ano adulterado volta a 20 dias/capacidade
  4, concluídos capam, quarentena legítima fica e quarentena sem
  descuido cai).

## Agente 3 (equipe de 4) — ajudantes coerentes no save + enxugamento

- Resíduo fechado: a carga do save saneava obra/viagem/sociedade/
  transporte/ano dentro, mas aceitava a tarefa dos ajudantes solta —
  ajudante "trabalhando" em módulo sem pré-requisitos nem receita
  erguia a porta sem casco (advanceHelper só confere `done`),
  coleta/transporte/entrega com quantidades inventadas depositavam
  material no estoque ao terminar e ocioso carregando guardava
  carga sem tarefa. Agora a carga exige a mesma régua de
  `startTask`/`finishTask`: trabalhando só em módulo liberado e com
  a receita entregue; coleta/transporte dentro do lote do tier
  (madeira sem equipamento, como no núcleo); entrega só em módulo
  liberado, sem passar da receita nem da capacidade, com a carga
  igual ao declarado; tempo restante capado na duração da tarefa.
  Ordem trocada no meio da tarefa é legítima e fica; nenhuma regra
  do fluxo legítimo mudou. Fixture antiga do teste de transporte,
  que entregava sem alvo/carga, passou a declarar a entrega.
- Enxugamento compensatório, sem cortar conteúdo/regra: catálogo
  compacto v3 (separador só onde o campo varia, deltas de
  pré-requisito e bits de âncora em largura fixa, receitas na ordem
  de `MODULE_KINDS`; `catalog.test.ts` segue derivando o esperado
  dos JSONs e cobrando igualdade), conjuntos de ids e matriz do
  ano dentro em string, emissão de conquistas por índice uma vez
  só, `Math.min/max` uma vez só no save e clone por spread.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 299.681 -> 299.629 B
  (-52 líquidos já com o saneamento dentro). Teto de 1.850.000 B
  não foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **299/299 verdes** (298 anteriores + teste novo em
  `game.test.ts`: trabalhando sem régua cai, coleta/transporte
  capam no lote, entrega sem pré-requisito e carga de ocioso
  caem; tarefa legítima em curso fica).

## Agente 3 (equipe de 4) — carga/pressão/derrota coerentes no save + enxugamento

- Resíduo fechado: a carga do save saneava obra/viagem/sociedade/
  transporte/ano dentro/ajudantes, mas aceitava a carga do jogador
  acima da capacidade (material inventado que o depósito jogaria no
  estoque), avisos de pressão inventados/repetidos/fora do relógio
  (apagavam o aviso futuro) e jogo em curso com a causa da derrota
  presente — prazo estourado no padrão antes de selar ou condição
  zerada na viagem, que o núcleo declara derrota no ato. Agora a
  carga exige a mesma régua de `harvestTree`/`collectPitch` (total
  até `carryCapacity`), de `advanceTime` (só as frações de
  `PRESSURE_THRESHOLDS`, uma vez cada e só depois de cruzadas) e a
  causa da derrota vale nos dois sentidos: sem causa não perde, com
  causa não ressuscita. História segue sem derrota por prazo.
  Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `PRESSURE_THRESHOLDS` mora uma vez só no estado (ações reexportam,
  save lê da mesma lista), a causa da derrota é um `defeatCause`
  único nos dois sentidos e `Math.min/max/floor` moram uma vez só
  em `rows.ts`, reusados por ações/ajudantes/integração/ano dentro/
  save. Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 299.629 -> 299.483 B
  (-146 líquidos já com o saneamento dentro). Teto de 1.850.000 B
  não foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **300/300 verdes** (299 anteriores + teste novo em
  `game.test.ts`: carga acima da capacidade capa, aviso inventado/
  repetido/futuro cai, prazo estourado no padrão derrota e na
  história não; carga legítima na capacidade e avisos cruzados
  ficam).

## Agente 3 (equipe de 4) — dias jogáveis coerentes no save + enxugamento

- Resíduo fechado: a carga do save capava os dias jogáveis
  concluídos do ano dentro só no total planejado do modo — save
  adulterado fechava os 14/20 dias representativos já no dia do
  selamento, sem nenhuma vigília jogada. Agora a carga exige a
  mesma régua de `performInsideRound`: concluídos só contam dias
  jogáveis (`playableDayDates`) já decorridos na viagem, pois cada
  vigília concluída narra até o próximo dia jogável. Dia jogável
  legítimo em curso/concluído permanece (round-trip do teste).
  Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `Math.ceil/round` moram uma vez só em `rows.ts`, junto de
  `min/max/floor`, reusados por ações/integração/estado/logística/
  ano dentro/configurações de áudio — nenhum `Math.*` soletrado
  nesses arquivos. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  299.483 -> 299.345 B (-138 líquidos já com a régua dentro).
  Teto de 1.850.000 B não foi subido; confirmação no build
  assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **300/300 verdes** (asserção do save adulterado em
  `year-inside.test.ts` reforçada: 999 dias concluídos no
  selamento caem para 0; round-trip legítimo com dia concluído
  permanece igual).

## Agente 3 (equipe de 4) — rondas/resíduo coerentes no save + enxugamento

- Resíduo fechado: a carga do save capava os dias jogáveis
  concluídos, mas aceitava `roundsCompleted`, `wasteLoad` e
  `sealedCompostLoad` soltos — contador adulterado inventava
  rondas e deixava a limpeza atrasada para sempre (resíduo que
  nenhuma ronda limpa). Agora exige a régua de
  `performInsideRound`/`applyInsidePassage`: três rondas +
  vigília por dia jogável planejado (14 história / 20 padrão),
  resíduo só nasce da ronda (+1) e das semanas sem cuidado, e a
  compostagem selada só recebe o resíduo movido mais a passagem
  com cuidado (0,5/dia). Nenhuma regra do fluxo legítimo mudou;
  round-trip legítimo permanece igual.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `Object.values/entries/keys/fromEntries/assign` moram uma vez
  só em `rows.ts`, junto de `Math.*`, reusados por
  estado/ano dentro/integração/save/ajudantes/rondas/
  configurações de áudio; os últimos `Math.*` soletrados do
  núcleo (catálogo, sociedade, contrato de cena, simulação)
  reusam os mesmos aliases. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 299.345 -> 299.180 B (-165 líquidos já com a
  régua dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **300/300 verdes** (asserções do save adulterado em
  `year-inside.test.ts` reforçadas: 999 rondas/resíduo/
  compostagem no selamento caem para 80/80/80, o teto do modo
  padrão sem nada gerado ainda).

## Agente 3 (equipe de 4) — pregação/estação/lama coerentes no save + enxugamento

- Resíduo fechado: a carga do save aceitava `warningsHeard`,
  `lastSeason` e `mudLoad`/`oxCartStatus` soltos — advertência
  inventada mudava o tom da despedida sem tempo de pregação,
  estação fora do relógio inventava virada anunciada e lama
  inventada atolava o carro na primeira viagem (ou declarava
  atolado sem viagem/lama do limiar). Agora exige a régua de
  `preachToNeighbors` (cada advertência custou `preachSeconds`),
  de `advanceTime`/`seasonAt` (estação derivada do relógio da
  obra) e de `finishCartTrip` (lama +1/+2 por viagem molhada,
  atola ao atingir o limiar; pronto fica abaixo dele, atolado
  capa em limiar+1 e conta o atolamento). Fixture antiga do
  carro atolado com lama 4 passou a lama 6, o estado alcançável.
  Nenhuma regra do fluxo legítimo mudou; round-trip legítimo
  permanece igual.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `Math.*`/`Object.*` soletrados da UI (i18n, ponte, motor de
  áudio, painéis, ArcaPage) reusam os aliases de `rows.ts`
  (`abs` entrou na mesma linha), timers da página/toast sem
  prefixo `window.` onde o tipo permite e o cancelamento da
  suspensão do áudio virou `clearSuspendTimer` único. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 299.180 -> 299.025 B
  (-155 líquidos já com a régua dentro). Teto de 1.850.000 B
  não foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (300 anteriores + teste novo em
  `game.test.ts`: advertências capam no tempo de pregação,
  estação deriva do relógio, lama de carro pronto capa abaixo
  do limiar, atolado sem lama do limiar volta a pronto e
  atolado legítimo capa a lama contando o atolamento).

## Agente 3 (equipe de 4) — provisão/madeira coerentes no save + enxugamento

- Resíduo fechado: a carga do save aceitava `foodDays`/
  `voyage.foodDaysAtSeal` e `stockpile.madeira` soltos — provisão
  inventada selava sem reunir alimento (Gn 6:21) e madeira
  inventada erguia a obra sem floresta. Agora exige a régua de
  `gatherFood` (custo por dia de provisão, estação mais favorável
  ×0,95, mais o estoque de alimento do escambo; o relógio da obra
  para no selamento, então o mesmo teto vale para o selo) e das
  fontes reais de madeira (árvore derrubada, escambo e ajuda do
  vizinho). Fixtures de selamento/ponte ganharam relógio
  alcançável; nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `Number.isFinite`, `performance.now()`, `Array.isArray` e
  `JSON.stringify` soletrados da lane reusam aliases únicos de
  `rows.ts` (`finite`/`nowMs`/`isArray`/`stringify`). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 299.025 -> 299.020 B
  (-5 líquidos já com a régua dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções novas em
  `voyage.test.ts`: provisão sem relógio cai para o teto do
  escambo e a viagem cai inteira abaixo do mínimo, madeira sem
  árvore derrubada capa em escambo + ajuda).

## Agente 3 (equipe de 4) — betume coerente no save + enxugamento

- Resíduo fechado: a carga do save capava madeira/provisão, mas
  aceitava `stockpile.betume` solto — estoque inventado vedava a
  arca sem coleta (Gn 6:14). Agora exige a régua de
  `collectPitch`/ajudantes (coleta do jogador + 7 ajudantes em
  paralelo pelas eficiências, estação mais favorável ×0,85, mais
  escambo e ajuda do vizinho; teto generoso, sem descontar o já
  entregue/gasto). Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `JSON.parse` soletrado da lane virou `parseJson` único em
  `rows.ts`; `Object.values/entries/fromEntries` restantes
  (simulação, sociedade, viagem, catálogo) reusam os aliases;
  `Number.POSITIVE_INFINITY`/`Number.isNaN` viraram
  `Infinity`/`isNaN` onde o argumento já é número;
  `Array.from` sobre iterável/array virou spread/chamada direta;
  `Boolean(...)`/`String(...)` viraram `!!`/template e
  `.length === 0` / `.length > 0` em contexto booleano viraram
  `!.length` / `.length` (JSX que renderizaria `0` manteve a
  comparação). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 299.020 -> 298.983 B (-37 líquidos já com a
  régua dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserção nova em
  `voyage.test.ts`: betume sem coleta capa no escambo + ajuda,
  18 + 4 = 22).

## Agente 3 (equipe de 4) — floresta coerente no save + enxugamento

- Resíduo fechado: a carga do save capava madeira/betume do
  estoque, mas aceitava `treesStanding` solto — floresta inteira
  derrubada sem relógio destravava o teto de madeira e erguia a
  obra sem derrubada. Agora exige a régua de `harvestTree`/
  `startTask` em `save.ts`: árvore só cai pela derrubada do
  jogador ou pela reserva dos ajudantes em paralelo, cada uma
  custando `harvestSeconds` na estação mais favorável (×0,9)
  pelas eficiências, com uma árvore reservada por ajudante ao
  mesmo tempo. Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  relógio, config da dificuldade e mãos (1 + eficiências) moram
  uma vez só na carga (`elapsed`/`config`/`hands`, reusados nos
  tetos de provisão, betume, pregação, estação, pressão e
  derrota) e as comparações de nulo/indefinido tipadas da lane
  viraram `!= null`/`== null` (onde `undefined` tem semântica
  própria, a comparação estrita ficou). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 300.388 -> 300.310 B (-78
  líquidos já com a régua dentro). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções reforçadas em
  `voyage.test.ts`: floresta derrubada sem relógio volta a 183
  árvores de pé e o estoque de madeira capa em 180).

## Agente 3 (equipe de 4) — consumo coerente na viagem + enxugamento

- Resíduo fechado: a carga do save capava a provisão atual na do
  selo, mas aceitava `voyage.day` solto — dia avançado com a
  despensa cheia destravava saída/altar sem o ano ter custado
  alimento, e condição 100 no dia do selo evitava a fome do
  padrão. Agora exige a régua de `consumeVoyageDays` em
  `save.ts`: cada dia come pelo menos a ração racionada
  (0,7/dia) e nada repõe depois do selo, a ração dos carnívoros
  (15% do selo, +0,05 do arredondamento de nascimento) cai
  junto, e a condição nasce em 80 e só sobe com dia alimentado
  (+0,15 no máximo) e ronda (+0,2). Nenhuma regra do fluxo
  legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `new Set`/`new Map` da lane que já importa de `rows.ts`
  viraram `setOf`/`mapOf` únicos e `.split(sep)` simples virou
  `split(s, sep)` único, todos em `rows.ts`. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 298.905 -> 298.868 B (-37
  líquidos já com a régua dentro). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções reforçadas em
  `voyage.test.ts`: dia 320 com 380 do selo capa a provisão em
  156 e a ração dos carnívoros em 23,45; condição 100 no dia
  do selo volta a 80).

## Agente 3 (equipe de 4) — obra dentro das fontes e do relógio + enxugamento

- Resíduo fechado: a carga do save capava estoque, floresta e
  provisão, mas aceitava módulo entregue/concluído solto — arca
  pronta sem derrubar árvore, coletar betume nem gastar o tempo
  da obra destravava embarque e selagem. Agora exige a régua das
  fontes em `save.ts`: material entregue ou consumido em módulo
  concluído só veio da floresta derrubada, da coleta de betume,
  do escambo e da ajuda, e o trabalho aplicado só veio das mãos
  (jogador + ajudantes) na melhor estação (×1,12,
  `workEfficiencyAt`). Aloca na ordem do catálogo (pré-requisito
  antes do dependente): a base fica, o excesso cai inteiro e
  dependente de módulo caído cai junto. Fixtures de selamento/
  carro ganharam floresta derrubada alcançável; nenhuma regra do
  fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: retorno
  `{state, events}` do núcleo virou `result` único em `rows.ts`
  (ações, viagem, ano dentro, contrato de cena e ponte da ronda),
  retorno do tick da cena e da coleta de alimento moram uma vez
  só, fontes de material do save são um objeto só reusado no
  estoque e na obra, reset de módulo é um helper só e
  comparações de `length`/número já validado viraram verdade
  direta. Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena e libs externas, mesmo método antes/depois):
  298.868 -> 298.863 B (-5 líquidos já com a régua dentro).
  Teto de 1.850.000 B não foi subido; confirmação no build
  assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserção nova em
  `voyage.test.ts`: obra pronta sem floresta nem relógio cai na
  carga; round-trips legítimos permanecem iguais).

## Agente 3 (equipe de 4) — fonte de material única na carga + enxugamento

- Resíduo fechado: a carga do save capava estoque, floresta e
  obra cada um contra a fonte inteira — estoque cheio mais obra
  pronta mais carga do jogador/ajudantes contava a mesma
  floresta e a mesma coleta duas ou três vezes. Agora a fonte é
  uma só em `save.ts`: a obra aloca primeiro (base fica), e
  carga do jogador, estoque e carga dos ajudantes saem da sobra;
  ajudante cuja carga ainda passa da sobra perde a tarefa.
  Nenhuma regra do fluxo legítimo mudou; round-trips legítimos
  permanecem iguais.
- Enxugamento compensatório, sem cortar conteúdo/regra: reset de
  ajudante mora uma vez só (`clearHelper`, reusado na coerência
  da tarefa e na contabilidade), `begin` genérico e
  `conditionFloor` moram no estado e são reusados por ações,
  viagem, ano dentro e save, `isTrue`/`isStr` moram uma vez só
  em `rows.ts`, `parseSettings` é dirigido por tabela sobre os
  padrões e os buses de áudio viraram linhas compactas. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 300.268 -> 300.224 B
  (-44 líquidos já com a régua dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserção nova em
  `voyage.test.ts`: estoque + obra + carga não passa das 7
  árvores derrubadas + escambo + ajuda, 180).

## Agente 3 (equipe de 4) — rondas dentro do dia vivido + enxugamento

- Resíduo fechado: a carga do save capava `roundsCompleted` só no
  total planejado (4 por dia jogável) — contador adulterado no
  selamento inventava as 80 rondas do padrão, inflando o teto de
  condição (+0,2 por ronda) e o resíduo, e `currentRound` solto
  pulava direto para a vigília, fechando um dia jogável sem as
  três rondas diurnas; `lastVigilId` também existia sem vigília.
  Agora exige a régua de `performInsideRound`/`applyInsidePassage`
  em `save.ts`: ronda só existe em dia já vivido (no selamento,
  no máximo as três diurnas, pois a vigília fecha o dia jogável
  e narra a passagem, e a passagem que reinicia a ronda consome
  ao menos um dia), ronda atual além das concluídas volta ao
  amanhecer e última vigília só com dia jogável concluído.
  Nenhuma regra do fluxo legítimo mudou; round-trip legítimo
  permanece igual.
- Enxugamento compensatório, sem cortar conteúdo/regra: no motor
  de áudio, contexto rodando + bus + relógio moram uma vez só
  (`runningBus`, som essencial/lira/chamada), ligar fonte pela
  cadeia de nós e agendar início/fim mora uma vez só
  (`playThrough`) e a rampa de ganho a partir do valor vigente
  mora uma vez só (`rampGain`, volumes/master/ambiente) — mesmos
  nós, valores e ordem de criação. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 298.819 -> 298.759 B (-60 líquidos já com a
  régua dentro). Teto de 1.850.000 B não foi subido; confirmação
  no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções reforçadas em
  `year-inside.test.ts`: 999 rondas/resíduo/compostagem no
  selamento caem para 3/3/3, última vigília inventada cai e
  ronda atual na vigília sem rondas volta ao amanhecer).

## Agente 3 (equipe de 4) — holocausto completo na carga + enxugamento

- Resíduo fechado: a carga do save aceitava `offeredGroups` parcial
  — um grupo elegível qualquer já contava como holocausto oferecido
  e, com `covenant`, fechava o arco em vitória sem a oferta do
  relato. Agora exige a régua de `offerSacrifice` em `save.ts`: um
  de cada grupo elegível (38, decisão 16A), oferecidos todos de uma
  vez; lista parcial cai inteira, a aliança inventada cai junto e o
  jogador oferece de verdade no altar. Nenhuma regra do fluxo
  legítimo mudou; a fixture coerente do teste passou a montar os 38.
- Enxugamento compensatório, sem cortar conteúdo/regra: os objetos
  do estado que a carga só muta por dentro (sociedade, ajudantes,
  progresso dos módulos, carga e estoque) moram em alias uma vez só
  na carga, mesma identidade e nada reatribuído; as definições do
  catálogo viraram `defs` para não colidir com o progresso. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 298.759 -> 298.593 B (-166 líquidos
  já com a régua dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **301/301 verdes** (asserções em `voyage.test.ts`: oferta completa
  de 38 sobrevive e fecha o arco; oferta de um grupo só cai, sem
  aliança nem vitória).

## Agente 3 (equipe de 4) — descuido/descanso dentro do vivido + enxugamento

- Resíduo fechado: a carga do save capava `neglectRounds` só em
  4 — classe em quarentena com recuperação nascia no selamento,
  sem ronda nem semana vivida, e a família inteira podia nascer
  exausta cortando a capacidade da ronda. Agora exige a régua de
  `performInsideRound`/`applyInsidePassage` em `save.ts`: descuido
  só nasce de ronda sem cuidado (+1) ou de semana de passagem sem
  cuidado, o mesmo teto do resíduo (`roundsCompleted` + semanas
  da viagem); ronda de recuperação conta nas concluídas; cansado
  só depois do meio-dia sem refeição ou da vigília e exausto só
  da vigília, que fecha um dia jogável. Nenhuma regra do fluxo
  legítimo mudou; quarentena legítima permanece.
- Enxugamento compensatório, sem cortar conteúdo/regra: os oito
  `throw new Error("Save inválido: …")` da carga viraram
  `badSave` único (prefixo e Error uma vez só, mesma mensagem).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 298.593 -> 298.492 B
  (-101 líquidos já com a régua dentro). Teto de 1.850.000 B
  não foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções novas em
  `year-inside.test.ts`: quarentena/exaustão inventadas no
  selamento caem para calmos/descansado; com duas rondas vividas
  o descuido capa em 2, sem doença, e cansado legítimo fica).

## Agente 3 (equipe de 4) — condição dentro da provisão do selo + enxugamento

- Resíduo fechado: a carga do save capava a condição só pelo
  teto de dias alimentados e rondas — selo mínimo (180 dias)
  no dia 320 com condição 100 sobrevivia à carga, embora nem
  racionando (0,7/dia, −0,03) a provisão sustente o ano e o
  dia sem alimento cobre −1,5 (`consumeVoyageDays`). Agora a
  condição exige essa régua em `save.ts`: melhor sobrevivência
  é racionar e só gastar o excedente em generosa (+0,18 por
  dia trocado), vigília soma +0,2 por dia jogável fechado;
  teto generoso, piso da dificuldade preservado (história 5,
  sem derrota; padrão zera e a causa de fome vale). Nenhuma
  regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: os
  tiers com equipamento (`treno_jumento`/`carro_bois`) viraram
  constantes únicas `SLED_DONKEY`/`OX_CART` em `state.ts`,
  como `PLAYING`, reusadas por ações, ajudantes, logística,
  simulação, save e ponte da UI — mesmo valor em todo lugar.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 298.492 ->
  298.451 B (-41 líquidos já com a régua dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções novas em
  `voyage.test.ts`: selo de 180 no dia 320 com condição 100
  cai para 0/derrota no padrão e para o piso 5 na história;
  com selo de 380 a condição 100 é alcançável e fica).

## Agente 3 (equipe de 4) — rodízio da vigília dentro do vivido + enxugamento

- Resíduo fechado: a carga do save aceitava `vigilIndex` solto —
  no selamento, flag editada escolhia quem faz a primeira
  vigília, e `lastVigilId` podia nomear pessoa que o rodízio
  nunca alcançou. Agora exige a régua de
  `performInsideRound`/`applyInsidePassage` em `save.ts`: o
  índice só anda +1 por vigília que fecha dia jogável e +dias
  por passagem narrada, e passagem nenhuma passa do dia atual
  da viagem — índice fora do alcance volta ao mínimo vivido e
  última vigília fora do alcance cai. Na mesma régua,
  `advanceVoyage` recusa fração de dia: o relógio avançava por
  teto e o rodízio por fração, quebrando o índice da pessoa da
  vigília. Nenhuma regra do fluxo legítimo mudou; passagem
  narrada legítima sobrevive à carga.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `isSet` (presente, nem null nem undefined) e `len`
  (`.length`) moram uma vez só em `rows.ts`, reusados na lane
  inteira no lugar de `!= null`/`== null` e `.length` de
  receptor simples. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 298.451 -> 298.022 B (-429 líquidos já com a
  régua dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções novas em
  `year-inside.test.ts`: vigília inventada no selamento volta
  ao início, passagem de 3 dias mantém o rodízio em 3, índice
  além dos dias vividos cai e fração de dia é recusada).

## Agente 3 (equipe de 4) — viagens do carro dentro do relógio + enxugamento

- Resíduo fechado: a carga do save capava o atolamento nas
  viagens, mas aceitava `cartTrips` solto — contador editado
  inventava viagens (e atolamentos) do carro de bois sem o
  relógio da obra ter andado. Agora exige a régua de
  `finishCartTrip` em `save.ts`: o equipamento é um só e cada
  viagem custa `oxCartTransportSeconds` na estação mais rápida
  (×0,9, primavera) pelas mãos mais rápidas; o atolamento capa
  junto. Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `has` (`.includes` de lista ou texto) mora uma vez só em
  `rows.ts`, reusado na lane inteira, e os `.length` restantes
  de receptor composto viraram `len(...)`. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 298.022 -> 297.888 B (-134
  líquidos já com a régua dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserção nova em
  `game.test.ts`: 999 viagens/atolamentos em 1 h de obra
  capam em 41/41; as 3 viagens legítimas ficam).

## Agente 3 (equipe de 4) — lama/atolamento dentro das viagens + enxugamento

- Resíduo fechado: a carga do save capava a lama só pelo limiar
  e o atolamento só nas viagens — uma viagem com lama 999
  nascia atolada, e 3 viagens contavam 3 atolamentos. Agora
  exige a régua de `finishCartTrip`/`unstickOxCart` em
  `save.ts`: lama só sobe +1/+2 por viagem molhada e desatolar
  zera, então lama capa em 2×viagens (passos inteiros, sem
  fração) e cada atolamento custou ao menos três viagens
  (limiar 6). Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: os
  literais `ombro`/`ocioso` viraram constantes únicas
  `SHOULDER`/`IDLE` em `state.ts`, como `PLAYING` e os tiers
  com equipamento, reusadas por ações, ajudantes, logística,
  simulação, save e ponte da UI — mesmo valor em todo lugar.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 297.888 ->
  297.785 B (-103 líquidos já com a régua dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **301/301 verdes** (asserções em `game.test.ts`:
  3 viagens pagam 1 atolamento e 6 de lama, 41 viagens pagam
  13 atolamentos, lama 4,9 cai para 4 e 1 viagem com lama 999
  volta a pronto com lama 2 e nenhum atolamento).

## Agente 3 (equipe de 4) — árvore reservada fora da floresta + enxugamento

- Resíduo fechado: a carga do save aceitava floresta cheia com
  ajudantes coletando madeira em curso — cada coletor já reservou
  a sua árvore ao começar (`startTask` decrementa
  `treesStanding`), então a madeira da tarefa duplicava com a
  árvore de pé de novo. Agora `save.ts` capa `treesStanding` em
  `treeCount` menos os coletores de madeira em curso, depois da
  coerência da tarefa. Nenhuma regra do fluxo legítimo mudou;
  reserva já descontada permanece igual.
- Enxugamento compensatório, sem cortar conteúdo/regra: as
  fases `coletando`/`entregando`/`trabalhando` viraram constantes
  únicas `COLLECTING`/`DELIVERING`/`WORKING` em `state.ts`, como
  `IDLE`, reusadas por ajudantes, save e contrato de cena.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 297.785 -> 297.750 B
  (-35 líquidos já com a régua dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **302/302 verdes** (teste novo em `game.test.ts`:
  floresta cheia de 10 com dois coletores capa em 8 de pé, com
  as tarefas mantidas; reserva legítima de 8 permanece).

## Agente 3 (equipe de 4) — embarque dentro do relógio + enxugamento

- Resíduo fechado: a carga do save conferia porta/rampa/recinto
  do embarque, mas não o tempo de condução — lista editada
  embarcava os 162 grupos (1.092 indivíduos) no instante zero
  e selava sem as ~9,1 h de condução terem acontecido. Agora
  exige a régua de `embarkGroup` em `save.ts`: cada grupo custa
  `quantity × embarkSecondsPerIndividual` do relógio da obra,
  na ordem de embarque; o que o relógio não pagou ainda não
  entrou, e viagem selada sem esse tempo cai inteira. Nenhuma
  regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: os
  literais `vitoria`/`derrota` viraram constantes únicas
  `VICTORY`/`DEFEAT` em `state.ts` e `madeira`/`betume`
  constantes únicas `WOOD`/`PITCH` em `catalog.ts`, como
  `PLAYING` — mesmo valor em todo lugar (tipos e texto de i18n
  intactos). Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena e libs externas, mesmo método antes/depois): 297.750 ->
  297.639 B (-111 líquidos já com a régua dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo (vermelho transitório em
  `vite.config.ts` de edição paralela assentou na reconferência);
  suíte da lane `src/game` + `src/ui` **302/302 verdes**
  (asserções novas em `voyage.test.ts`: 30.000 s de obra pagam
  139 dos 162 grupos e a viagem selada com esse relógio cai;
  com 40.000 s os 162 seguem dentro).

## Agente 3 (equipe de 4) — escambo só pela troca registrada + enxugamento

- Resíduo fechado: a carga do save somava o escambo inteiro
  (`receive.amount × maxTrades`) às fontes de madeira, betume e
  alimento mesmo sem nenhuma troca feita — estoque/alimento no
  teto do escambo nasciam sem entregar nada nem gastar o tempo
  da troca. Agora `tradeReceive` em `save.ts` só entrega o que
  as trocas registradas pagaram (`tradeWithNeighbor`:
  `tradesDone` por vizinho, teto `maxTrades`). Nenhuma regra do
  fluxo legítimo mudou; fixtures de selamento/carro que contavam
  com a folga ganharam floresta derrubada alcançável, e as
  asserções do save inventado foram atualizadas (sem troca
  registrada: alimento 0, madeira só das árvores reservadas +
  ajuda, betume só da ajuda).
- Enxugamento compensatório, sem cortar conteúdo/regra: os
  literais `pronto`/`atolado`/`transportando`/`amanhecer`/
  `descansado` viraram constantes únicas `CART_READY`/
  `CART_STUCK`/`TRANSPORTING`/`DAWN`/`RESTED` em `state.ts`,
  como `PLAYING`/`IDLE`, reusadas por ações, ajudantes,
  logística, simulação, ano dentro, save e ponte da UI — mesmo
  valor em todo lugar (tipos e texto de i18n intactos). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 297.639 -> 297.514 B
  (-125 líquidos já com a régua dentro). Teto de 1.850.000 B
  não foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **303/303 verdes** (teste novo em `society.test.ts`:
  sem troca, estoque 68/22 e alimento 8 capam em 20/4 e 0; com
  as trocas registradas no teto de cada vizinho, o mesmo
  estoque/alimento permanece).

## Agente 3 (equipe de 4) — ajuda só pela oferta respondida + enxugamento

- Resíduo fechado: a carga do save somava o ganho da ajuda do
  vizinho (20 madeira + 4 betume) às fontes de material mesmo
  sem a oferta ter acontecido — antes dos 55% da obra, sem o
  evento visto ou com a oferta ainda pendente, o estoque
  nascia com a ajuda sem responder nem pagar o alimento. Agora
  `helpGain` em `save.ts` só entra na fonte se o evento da
  oferta já foi visto e ela não está mais pendente
  (`respondToHelpOffer`); respondida, o teto generoso fica.
  Nenhuma regra do fluxo legítimo mudou; fixtures que contavam
  com a folga ganharam floresta derrubada alcançável e as
  asserções do save inventado foram atualizadas (sem ajuda
  respondida: madeira só das árvores reservadas, betume 0).
- Enxugamento compensatório, sem cortar conteúdo/regra: os
  literais `historia`/`padrao` viraram constantes únicas
  `HISTORIA`/`PADRAO` e `meio_dia`/`entardecer`/`vigilia`/
  `cansado`/`exausto` constantes únicas `MIDDAY`/`EVENING`/
  `VIGIL`/`TIRED`/`EXHAUSTED` em `state.ts`, como
  `DAWN`/`RESTED`, reusadas por núcleo, save e UI. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 297.514 -> 297.380 B
  (-134 líquidos já com a régua dentro). Teto de 1.850.000 B
  não foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **303/303 verdes** (asserções em `society.test.ts`:
  sem troca nem ajuda, estoque 68/22 capa em 0/0; com trocas
  registradas, 48/18; oferta pendente não paga a ajuda;
  oferta respondida fecha 68/22).

## Agente 3 (equipe de 4) — escambo dentro do relógio + enxugamento

- Resíduo fechado: a carga do save capava `tradesDone` só no
  estoque do vizinho (`maxTrades`) — contador editado no
  instante zero registrava as 7 trocas e a mercadoria delas
  (madeira/betume/alimento) entrava na fonte sem o tempo de
  troca ter passado. Agora exige a régua de
  `tradeWithNeighbor` em `save.ts`: cada troca custou
  `tradeSeconds` do relógio da obra, alocado na ordem do
  elenco como a pregação. Nenhuma regra do fluxo legítimo
  mudou; a fixture do escambo ganhou o relógio que pagou as
  trocas (7 × 600 s).
- Enxugamento compensatório, sem cortar conteúdo/regra: os
  literais `embarcado`/`pronto_para_chegar`/`solido` viraram
  constantes únicas `EMBARKED`/`READY_TO_ARRIVE`/`SOLID` em
  `scene-contract.ts` e `bloqueado` constante única `BLOCKED`
  em `state.ts`, reusadas por núcleo, contrato e UI. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 297.380 -> 297.326 B
  (-54 líquidos já com a régua dentro). Teto de 1.850.000 B
  não foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **303/303 verdes** (asserções em
  `society.test.ts`: trocas registradas sem relógio caem e
  estoque/alimento capam em 0/0; com o relógio das 7 trocas,
  o escambo permanece).

## Agente 3 (equipe de 4) — transporte pago na carga + enxugamento

- Resíduo fechado: a carga do save aceitava trenó/carro só pela
  fração da obra que os destrava — equipamento editado nascia sem
  pagar custo nem tempo de feitura, e a madeira do trenó ainda
  contava de novo no estoque. Agora exige a régua de
  `acquireSledDonkey`/`acquireOxCart` em `save.ts`: o trenó sempre
  custou madeira da mesma fonte da obra e `sledDonkeySeconds` de
  relógio; o carro, depois dele, ou madeira/betume da fonte ou os
  dias de provisão da troca, no menor tempo dos dois caminhos.
  Sem a régua do carro volta ao trenó, sem a do trenó volta ao
  ombro, e a madeira do trenó entra no gasto da contabilidade da
  fonte. Nenhuma regra do fluxo legítimo mudou; a fixture do
  transporte ganhou a árvore que pagava obra, trenó e carga.
- Enxugamento compensatório, sem cortar conteúdo/regra: ordens do
  ajudante (`COLLECT_WOOD`/`COLLECT_PITCH`/`TRANSPORT`/`WORK`),
  `FOOD`, sinais de cuidado (`CALM`/`QUARANTINE`/`RECOVERING`),
  `FIRST_RAINS`, telas da casca (`SCREEN_TITLE`/`SCREEN_PLAYING`/
  `SCREEN_PAUSED`), painéis da página e IDs essenciais de áudio
  viraram constantes únicas reusadas na lane. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 297.326 -> 297.286 B (-40 líquidos já com
  a régua dentro). Teto de 1.850.000 B não foi subido;
  confirmação no build assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (teste novo em `game.test.ts`:
  trenó pago fica e o estoque capa em 32-23-8 = 1; carro sem o
  tempo da troca volta ao trenó; trenó sem tempo ou sem madeira
  da fonte volta ao ombro).

## Agente 3 (equipe de 4) — ajuda só depois do gatilho + enxugamento

- Resíduo fechado: a carga do save punha o ganho da ajuda do
  vizinho (20 madeira + 4 betume) na fonte só pelo evento visto
  e não pendente, sem conferir os 55% da obra que disparam a
  oferta (`advanceTime`) — evento editado com a obra no início
  nascia com a ajuda. Agora a fonte nasce sem a ajuda, a obra
  aloca sem ela e o ganho só entra (com realocação) se a obra
  que sobrevive sem a ajuda já cruzou o gatilho: a ajuda não
  ergue a obra até o próprio gatilho, e módulo erguido com ela
  depois do gatilho fica. Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: fases
  (`INTERIOR`/`EMBARQUE`/`VIAGEM`/`EPILOGO`/`SELADA`/
  `PRAZO_ESGOTADO`), códigos de recusa
  (`ALIMENTO_INSUFICIENTE`/`ESTOQUE_INSUFICIENTE`/
  `MODULO_CONCLUIDO`) e eventos (`ESTACAO_MUDOU`/
  `PRESSAO_PRAZO`/`RONDA_CONCLUIDA`) viraram constantes únicas
  em `state.ts`, reusadas por núcleo e UI. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 297.286 -> 297.217 B (-69
  líquidos já com a régua dentro). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `society.test.ts`:
  oferta "respondida" com obra em 0% não paga a ajuda — estoque
  fica 48/22 do escambo; catálogo mínimo com obra pronta mantém
  os 20/4 da ajuda e com metade da obra, abaixo do gatilho,
  cai para 0/0).

## Agente 3 (equipe de 4) — escambo líquido na fonte + enxugamento

- Resíduo fechado: a carga do save somava o recebido do escambo
  às fontes de madeira, betume e alimento sem descontar o
  entregue — estoque nascia com a mercadoria da troca e com o
  preço dela ao mesmo tempo. Agora `tradeNet` em `save.ts` só
  entra o líquido das trocas registradas (`tradeWithNeighbor`;
  preço da estação nunca abaixo do base, `tradeGive >= 1`):
  madeira recebida do agricultor menos a entregue ao ferreiro,
  e o mesmo para betume e alimento. Nenhuma regra do fluxo
  legítimo mudou; fixtures que contavam com a folga ganharam a
  floresta que pagou o entregue.
- Enxugamento compensatório, sem cortar conteúdo/regra: buses
  `BUS_AMBIENTE`/`BUS_ANIMAIS` e a ronda `SINAIS_E_QUARENTENA`
  viraram constantes únicas reusadas na lane. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 297.217 -> 297.181 B (-36
  líquidos já com a régua dentro). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `society.test.ts`:
  com as 7 trocas registradas e o relógio delas, estoque de
  madeira capa no líquido 48-24 = 24, não nos 48 recebidos).

## Agente 3 (equipe de 4) — resultado da pomba por envio + enxugamento

- Resíduo fechado: o snapshot da ponte atribuía folha/sem-retorno
  ao último envio da pomba — na sequência do relato (voltou,
  folha de oliveira, não voltou, Gn 8:8-12) o HUD mostrava
  voltou/voltou/não-voltou e apagava a folha do segundo envio.
  Agora cada resultado deriva do dia do próprio envio, na régua
  de `sendDove` (folha só do marco+14, sem retorno só com a
  terra seca); a fixture do teste, que punha folha num envio do
  dia 270, virou envio legítimo do dia 277.
- Enxugamento compensatório, sem cortar conteúdo/regra: os
  resultados da pomba (`DOVE_BACK`/`DOVE_LEAF`/`DOVE_GONE` em
  `voyage-hud.ts`), o estado `CART_UNAVAILABLE` do carro e o
  kind `OFERTA_AJUDA` da sociedade viraram constantes únicas
  reusadas por núcleo, save, ponte e legendas. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 293.895 -> 293.828 B (-67
  líquidos já com a régua dentro). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em
  `gameplayBridge.test.ts`: envios 263/277/314 leem
  voltou/folha-de-oliveira/nao-voltou e a espera some).

## Agente 3 (equipe de 4) — madeira pendente na fonte + enxugamento

- Resíduo fechado: a contabilidade única da carga do save não
  contava a madeira pendente do ajudante coletando — a árvore
  já caiu na reserva (`startTask`), mas o estoque podia contar
  essa madeira de novo e o depósito duplicava a árvore. Agora
  a pendente entra na mesma sobra (carga do jogador, estoque e
  carga dos ajudantes); betume pendente é coleta futura e não
  sai da fonte antes da hora. Na mesma régua, tarefa fora do
  trabalho contínuo com tempo restante zero volta à duração
  cheia (`capTask` em `save.ts`): em `advanceHelper`, restante
  zero terminava a tarefa no primeiro tick sem o tempo dela
  ter passado. Nenhuma regra do fluxo legítimo mudou; a
  fixture da tarefa legítima ganhou a terceira árvore que
  pagava obra, pendente e carga.
- Enxugamento compensatório, sem cortar conteúdo/regra: o
  tempo restante da tarefa mora uma vez só (`capTask`) e os
  recursos zerados moram uma vez só (`zeroResources` em
  `catalog.ts`, reusado por núcleo, save e contrato de cena).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 297.114 ->
  297.053 B (-61 líquidos já com a régua dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `game.test.ts`:
  2 árvores derrubadas com 8 pendentes capam o estoque em
  24, não 32; estoque legítimo de 24 fica e restante zero
  volta à duração cheia).

## Agente 3 (equipe de 4) — custo do carro na fonte + enxugamento

- Resíduo fechado: a carga do save conferia se o carro de bois
  cabia na fonte (construído) ou na provisão (troca), mas não
  cobrava o custo de construção — estoque cheio mais carro
  contava a madeira/betume do carro duas vezes. Agora, em
  `save.ts`, quando a troca em alimento não explica o carro
  (provisão no teto do relógio mais o preço da troca não
  cabem), só resta a construção e o custo entra no gasto da
  fonte, como o trenó; com a troca cabendo, ela explica o
  carro e o material fica inteiro. Nenhuma regra do fluxo
  legítimo mudou; os dois caminhos legítimos ficam inteiros.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  tarefas da ronda e classes de cuidado viraram índices nas
  listas existentes (`INSIDE_TASKS`/`CARE_CLASSES`) em
  `year-inside.ts` — mesma régua de hora da tarefa, mesma
  classificação e mesmo sinal de descuido. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 297.053 -> 296.914 B (-139
  líquidos já com a régua dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `game.test.ts`:
  carro construído com provisão no teto capa o estoque em
  64-23-8-24 = 9; com a troca cabendo, o estoque fica em
  64-23-8 = 33).

## Agente 3 (equipe de 4) — árvore reservada só com coletor + enxugamento

- Resíduo fechado: o teto da floresta na carga do save permitia
  sete árvores caídas sem relógio (uma por ajudante), mesmo com
  todos ociosos — sete caídas no instante zero viravam 112 de
  madeira na fonte do estoque/obra. Agora, em `save.ts`, o parse
  dos ajudantes vem antes do teto da floresta e árvore reservada
  sem tempo só existe com coletor de madeira em curso
  (`startTask`): ajudante ocioso não derruba árvore. Nenhuma
  regra do fluxo legítimo mudou; reserva de coletor e derrubada
  paga pelo relógio ficam inteiras. Fixtures que contavam com a
  floresta fantasma ganharam o relógio que pagou a derrubada.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  prioridades da ronda da simulação viraram índices em
  `INSIDE_TASKS` por ronda, tarefas de limpeza/substrato/refeição
  e o evento de doença moram por índice/constante uma vez só, e
  o evento de alimento armazenado é lido uma vez só na ponte.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 296.914 ->
  296.877 B (-37 líquidos já com a régua dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `game.test.ts`:
  sete caídas sem coletor nem relógio voltam a floresta cheia e
  estoque zero; com o relógio da derrubada, floresta e estoque
  permanecem).

## Agente 3 (equipe de 4) — pregação e escambo no mesmo relógio + enxugamento

- Resíduo fechado: a carga do save cobrava escambo e pregação
  cada um contra o relógio inteiro da obra — 7 trocas gastando
  os 4.200 s e uma advertência de 1.800 s no mesmo relógio
  sobreviviam juntas, embora pregar e trocar sejam ações
  sequenciais do jogador (`preachToNeighbors`/
  `tradeWithNeighbor` avançam o mesmo `elapsedSeconds`). Agora
  o tempo das trocas registradas sai do relógio antes do teto
  da pregação, em `save.ts`: o mesmo segundo não paga troca e
  advertência. Nenhuma regra do fluxo legítimo mudou; troca e
  advertência com o tempo das duas permanecem.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  posturas da sociedade (`curiosidade`/`indiferenca`/`escarnio`/
  `silencio`) e ids de vizinho das tabelas moram uma vez só em
  `society.ts`, e o bus geral virou `BUS_MASTER` em
  `audioSettings.ts`, reusado por casca e motor. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 296.877 -> 296.862 B (-15
  líquidos já com a régua dentro). Teto de 1.850.000 B não foi
  subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `society.test.ts`:
  7 trocas nos 4.200 s derrubam a advertência registrada no
  mesmo relógio; com +1.800 s ela fica e as trocas seguem).

## Agente 3 (equipe de 4) — embarque depois da sociedade no mesmo relógio + enxugamento

- Resíduo fechado: a carga do save cobrava o embarque contra o
  relógio inteiro da obra, sem descontar o que escambo e pregação
  já gastaram dele — 7 trocas e advertências pagas nos mesmos
  segundos ainda conduziam os 162 grupos como se o relógio
  estivesse livre. Agora, em `save.ts`, a alocação da sociedade
  (escambo antes da pregação, ordem do elenco) soma
  `societySeconds` e o embarque só usa o que sobrou
  (`elapsed - societySeconds`): trocar, pregar e conduzir os
  animais são ações sequenciais do jogador, o mesmo segundo não
  paga duas. Nenhuma regra do fluxo legítimo mudou; troca,
  advertência e embarque com o tempo dos três permanecem.
- Enxugamento compensatório, sem cortar conteúdo/regra: a
  alocação do relógio da sociedade mora uma vez só
  (`allocateClock` em `save.ts`, no lugar dos dois laços de
  escambo/pregação) e literais viraram constantes já existentes
  (`INTERIOR` na ponte, `SELAGEM`/`CORVO` nas legendas de som).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 296.862 ->
  296.751 B (-111 líquidos já com a régua dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `voyage.test.ts`:
  3 trocas e 1 advertência nos 30.000 s embarcam menos de 139
  grupos, com trocas/advertência preservadas; com os 3.600 s a
  mais, os 139 voltam).

## Agente 3 (equipe de 4) — reunir alimento depois da sociedade e da condução no mesmo relógio + enxugamento

- Resíduo fechado: a carga do save capava a provisão contra o
  relógio inteiro da obra, sem descontar escambo, pregação e
  condução dos animais — 32.760 s conduzindo os 162 grupos
  ainda reuniam os 380 dias como se o relógio estivesse livre.
  Agora, em `save.ts`, o embarque é conferido contra o relógio
  logo depois da alocação da sociedade (mesma ordem, mesmo
  prefixo pago) e o tempo da condução que ficou sai do teto de
  reunir alimento (`elapsed - societySeconds - embarkSeconds`):
  trocar, pregar, conduzir e reunir são ações sequenciais do
  jogador, o mesmo segundo não paga duas. Nenhuma regra do
  fluxo legítimo mudou; fixtures que contavam com a folga
  ganharam o relógio que pagou o alimento/a troca do carro.
- Enxugamento compensatório, sem cortar conteúdo/regra: o
  embarque mora uma vez só na carga (`embarkedKept`, no lugar
  do bloco tardio) e os literais `construir`/`entrar` viraram
  constantes únicas (`BUILD` em `state.ts`, `ENTER` na ponte),
  com `trabalhar` reusando o `WORK` existente no painel/ponte.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 296.751 ->
  296.733 B (-18 líquidos já com a régua dentro). Teto de
  1.850.000 B não foi subido; confirmação no build assentado
  fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções novas em
  `voyage.test.ts`: 32.760 s embarcam os 162 grupos e reúnem
  0 dias; com os 7.220 s de reunir os 380 a mais, a provisão
  fica inteira).

## Agente 3 (equipe de 4) — equipamento no mesmo relógio sequencial + enxugamento

- Resíduo fechado: a carga do save conferia custo/fração do
  trenó e do carro, mas o tempo de feitura/troca deles não
  saía do relógio sequencial do jogador — os 450 s do trenó
  (acquireSledDonkey) e ao menos os 600 s da troca do carro
  (acquireOxCart; construir custa 900 s) ainda pagavam
  condução dos animais e reunir alimento nos mesmos segundos.
  Agora, em `save.ts`, `equipmentSeconds` reserva esse tempo
  depois da sociedade e antes do embarque e do teto de
  provisão: pregar, trocar, fazer o equipamento, conduzir e
  reunir são ações sequenciais, o mesmo segundo não paga
  duas. A validade do tier (fração, custo, fonte) segue na
  logística; save legítimo não perde o equipamento, pois
  fração e fonte só crescem depois da aquisição. Nenhuma
  regra do fluxo legítimo mudou; a fixture do carro trocado
  ganhou os 450 s do trenó que faltavam no relógio dela.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  nomes dos painéis moram uma vez só em `PanelShell.tsx`
  (`PANEL_*`, reusados por menu, prefixo dos painéis e
  página), tipos de chamada uma vez só em `audioSettings.ts`
  (`CALLOUT_*`), dispositivos de remapeamento em
  `inputSettings.ts` (`KEYBOARD`/`GAMEPAD`), bus de vozes
  (`BUS_VOZES`) e o registro de logística do save é lido uma
  vez só. Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena e libs externas, mesmo método antes/depois):
  296.733 -> 296.639 B (-94 líquidos já com a régua dentro).
  Teto de 1.850.000 B não foi subido; confirmação no build
  assentado fica com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções novas: carro nos
  32.760 s da condução embarca menos de 162 grupos e com os
  1.050 s do equipamento a mais os 162 voltam, em
  `voyage.test.ts`; provisão do carro construído capa em
  2.550/19 dias nos 3.600 s e volta a 3.600/19 com os
  1.050 s a mais, em `game.test.ts`).

## Agente 3 (equipe de 4) — desatolar no mesmo relógio sequencial + enxugamento

- Resíduo fechado: a carga do save conferia viagens, lama e
  atolamentos do carro, mas o tempo de desatolar não saía do
  relógio sequencial do jogador — carro pronto com atolamentos
  registrados ainda conduzia os animais e reunia alimento nos
  mesmos 480 s de cada desatolamento (`unstickOxCart`). Agora,
  em `save.ts`, `unsticks` reserva esse tempo depois da
  sociedade e do equipamento e antes do embarque e do teto de
  provisão: cada atolamento já desfeito pagou o desatolamento,
  o atolamento em curso ainda não, e o contador capa nas
  viagens que o pagaram (3 por atolamento) e no relógio que
  sobrou depois de sociedade/equipamento. Nenhuma regra do
  fluxo legítimo mudou; a fixture do contador inventado ganhou
  o relógio que pagou viagens, desatolamentos e a troca do
  carro.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  estados de espera/visual/precisão viraram constantes únicas
  em `scene-contract.ts` (`WAITING_*`, `HIDDEN`/`GHOST`/
  `RECEIVING`/`READY_TO_WORK`/`RAISING`, `ENCLOSURE`/
  `NO_ANCHOR`, reusadas por HUD de embarque, planta e painel
  da obra), o tradutor do idioma mora uma vez só no título e
  nas configurações (`t.bind`), e totais repetidos moram uma
  vez só (`storageTotal`, `peopleCount`). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 296.639 -> 296.626 B (-13
  líquidos já com a régua dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções novas em
  `game.test.ts`: carro pronto com 1 atolamento em 3 viagens
  capa a provisão em 2.070/19 nos 3.600 s e volta a 2.550/19
  com os 480 s do desatolamento a mais; atolado em curso não
  reserva desatolamento; contador inventado capa em 72
  viagens e 10 atolamentos desfeitos pagos pelo relógio).

## Agente 3 (equipe de 4) — janela única do carro + enxugamento

- Resíduo fechado: a carga do save capava viagens do carro
  contra o relógio inteiro da obra e desatolamentos contra o
  relógio sequencial, separadamente — os mesmos segundos
  pagavam aquisição, viagens e desatolamentos duas vezes, e
  viagem existia antes de o carro existir. Agora, em
  `save.ts`, viagens e desatolamentos disputam a mesma janela
  depois da aquisição (trenó + troca) e fora um do outro
  (`finishCartTrip`/`unstickOxCart`): cada viagem custa
  `oxCartTransportSeconds` na estação mais rápida pelas mãos
  mais rápidas e cada atolamento desfeito, 3 viagens e
  `oxCartUnstickSeconds`. Contador inventado capa no par
  consistente maior que cabe na janela; o atolamento em curso
  ainda não pagou desatolamento. Nenhuma regra do fluxo
  legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  campos repetidos da config moram em alias uma vez só no
  save (`unstickSeconds`, custos/tempos do trenó, limiar de
  lama, betume por unidade), o mínimo de selagem mora uma
  vez só em `stockSnapshot`, os custos do trenó/carro moram
  uma vez só em `acquireSledDonkey`/`acquireOxCart` e o
  motivo de derrota por fome virou constante única `FOME`
  reusada por viagem, ano dentro e ponte. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 296.626 -> 296.431 B (-195
  líquidos já com a régua dentro). Teto de 1.850.000 B não
  foi subido; confirmação no build assentado fica com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **304/304 verdes** (asserções em `game.test.ts`:
  999 viagens/atolamentos em 6.228 s capam em 21 viagens e
  7 desatolamentos, o par consistente da janela depois da
  aquisição; as 3 viagens legítimas ficam).

## Agente 3 (equipe de 4) — mão do jogador ocupada + enxugamento

- Resíduo fechado: os tetos de floresta derrubada, fonte de
  betume e trabalho aplicado na carga do save contavam a mão
  do jogador (eficiência 1 em `hands`) também nos segundos
  sequenciais já gastos com sociedade, equipamento/
  desatolamento e condução dos animais — o mesmo segundo
  pagava pregação/troca/condução e derrubada/coleta/obra.
  Agora, em `save.ts`, `sequentialSeconds` sai de
  `handsSeconds` e os três tetos usam só o tempo de mãos
  livre; os ajudantes, em paralelo, seguem contando inteiro.
  Nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `sequentialSeconds` mora uma vez só (reusado no teto de
  reunir alimento) e `typeof … === "number"` virou `isNum`
  único em `rows.ts`, reusado por save, remapeamento, i18n
  e registro. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 296.431 -> 296.377 B (-54 líquidos já com
  a régua dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **305/305 verdes** (teste novo em `game.test.ts`:
  60 s conduzindo os elefantes capa o betume abaixo de 8,
  não nos 9 que a mão do jogador somaria; com outro minuto
  livre, o estoque fica inteiro).

## Agente 3 (equipe de 4) — reunir alimento ocupa o jogador + enxugamento

- Resíduo fechado: a carga do save descontava sociedade,
  equipamento/desatolamento e condução dos animais da mão do
  jogador nos tetos de floresta, betume e trabalho, mas não o
  tempo de reunir alimento (`gatherFood`) — os mesmos segundos
  reuniam os dias de provisão e coletavam betume/trabalhavam.
  Agora, em `save.ts`, a provisão é capada junto do relógio
  sequencial e o tempo de reunir o que o escambo não entregou
  (líquido das trocas registradas, na melhor estação; no selo,
  vale a provisão registrada nele) sai de `handsSeconds` como
  as demais ações sequenciais. Nenhuma regra do fluxo legítimo
  mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: os 8
  IDs essenciais de áudio moram uma vez só no núcleo
  (`audio-events.ts`, reusados no catálogo, nos cues e na UI,
  que reexporta), `tradeNet(FOOD)`/viagem crua em alias uma vez
  só no save, `values` no relógio da sociedade, álgebra do teto
  de desatolamentos e `newSave` reusando a forma de `buildSlot`.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 297.782 ->
  297.716 B (-66 líquidos já com a régua dentro). Teto de
  1.850.000 B não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **305/305 verdes** (asserções novas em
  `game.test.ts`: 60 s reunindo 3,15 dias capa o betume abaixo
  de 7, não nos 7 que a mão do jogador somaria; com outro
  minuto livre, o estoque fica inteiro).

## Agente 3 (equipe de 4) — mãos disputadas entre floresta, betume e obra + enxugamento

- Resíduo fechado: na carga do save, os tetos de floresta
  derrubada, fonte de betume e trabalho aplicado gastavam cada
  um o orçamento inteiro de mãos (`handsSeconds`) — o mesmo
  segundo de mãos derrubava a floresta, coletava o betume e
  erguia a obra ao mesmo tempo. Agora, em `save.ts`, as mãos
  são um orçamento só, na ordem da alocação: a floresta paga
  primeiro (árvore reservada por coletor em curso ainda não
  pagou a derrubada), a fonte de betume sai das mãos que
  sobraram e o trabalho sai do restante depois do betume já
  gasto na obra, líquido do que escambo e ajuda entregaram.
  Save legítimo não perde nada: a soma dos custos mínimos das
  três atividades nunca passa das mãos livres (transporte e
  ociosidade só consomem mais). Nenhuma regra do fluxo
  legítimo mudou; uma fixture antiga fisicamente impossível
  (obra inteira em 60 s) ganhou o relógio que a sustenta.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `reservedTrees`/`harvestRate`/`pitchRate`/`pitchTrade` uma
  vez só no save, `setOf`/`mapOf` reusados na UI (códice,
  toast, planta de embarque, nomes dos animais, painel da
  obra) e tradutor `tt = t.bind(null, locale)` nos painéis de
  ordens, planta, obra, viagem, diário e remapeamento.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 296.311 ->
  296.259 B (-52 líquidos já com a régua dentro). Teto de
  1.850.000 B não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **306/306 verdes** (teste novo em `game.test.ts`:
  em 60 s, 2 árvores e 9 de betume cabem cada um sozinho mas
  não juntos — estoque capa abaixo de 3; obra inteira pronta
  nos mesmos 60 s perde a base; com outro minuto, floresta,
  estoque e obra ficam inteiros).

## Agente 3 (equipe de 4) — betume parado também custou coleta + enxugamento

- Resíduo fechado: na carga do save, o trabalho aplicado já
  descontava a coleta do betume gasto na obra, mas o betume
  parado em estoque, carga do jogador e carga dos ajudantes
  saía da fonte inteira das mãos que a floresta não gastou —
  o mesmo segundo erguia a obra e coletava o betume do
  estoque. Agora, em `save.ts`, a fonte de betume do
  inventário capa nas mãos que floresta e trabalho aplicado
  não gastaram (líquido de escambo/ajuda); o inventário
  absorve o excesso primeiro, como na contabilidade da
  fonte, então betume inventado não derruba obra legítima.
  Nenhuma regra do fluxo legítimo mudou; duas fixtures
  fisicamente impossíveis (obra pronta + estoque cheio sem
  relógio para os dois) ganharam o relógio que as sustenta.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  tradutor do idioma uma vez só em `i18n.ts` (`translator`,
  reusado por oito painéis/casca) e papéis ARIA `STATUS`/
  `ALERT` uma vez só em `PanelShell.tsx`. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 296.259 -> 296.201 B (-58
  líquidos já com a régua dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **306/306 verdes** (asserções novas em
  `game.test.ts`: em 60 s, árvore + berço pronto + 6 de
  betume no estoque não cabem nas mesmas mãos — o estoque
  capa abaixo de 5 e o berço fica; com outro minuto, tudo
  fica inteiro).

## Agente 3 (equipe de 4) — ajuda do vizinho também custou alimento + enxugamento

- Resíduo fechado: na carga do save, o ganho da ajuda do
  vizinho (20 madeira + 4 betume) entrava na fonte de material
  só com o evento visto, a oferta respondida e o gatilho de
  55% cruzado sem ela — mas o custo dela em alimento
  (`foodCostDays`, cobrado por `respondToHelpOffer`) não saía
  de lugar nenhum: provisão no teto do relógio mais o ganho da
  ajuda contava os mesmos dias duas vezes, como já acontecia
  com a troca do carro. Agora, em `save.ts`, o ganho só entra
  na fonte se a provisão guardada (atual ou a do selo) mais o
  custo da ajuda cabem no teto de provisão do relógio
  sequencial. Recusar a oferta com a provisão no teto não
  perde nada (o ganho nunca entrou) e nenhuma regra do fluxo
  legítimo mudou; uma fixture fisicamente impossível (ajuda
  aceita sem relógio para reunir o custo) ganhou os 38 s que
  a sustentam.
- Enxugamento compensatório, sem cortar conteúdo/regra: o
  tier de transporte da família na carga mora uma vez só em
  variável local (`familyTier`, sincronizada ao objeto depois
  dos rebaixamentos), em vez de `logistics.transportTier`
  repetido em cada conferência. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 296.201 -> 296.122 B (-79 líquidos já com a
  régua dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo (vermelho transitório era
  edição paralela no `vite.config.ts`, fora da lane); suíte
  da lane `src/game` + `src/ui` **306/306 verdes** (asserções
  novas em `society.test.ts`: provisão de 2 dias no teto de
  38 s derruba a madeira da ajuda do estoque; com 76 s,
  provisão e ajuda ficam inteiras).

## Agente 3 (equipe de 4) — ajuda e troca do carro no mesmo teto + enxugamento

- Resíduo fechado: na carga do save, o custo em alimento da
  ajuda do vizinho (2 dias) e o da troca do carro de bois
  (12 dias) eram conferidos cada um sozinho contra o teto de
  provisão do relógio sequencial — provisão a 12 dias do teto
  pagava os dois com os mesmos dias, e o ganho da ajuda e o
  carro trocado coexistiam sem o material da construção ser
  cobrado. Agora, em `save.ts`, se o ganho da ajuda entrou na
  fonte, o custo dela sai do mesmo teto na conferência da
  troca do carro; sem caber os dois, só resta o carro
  construído e o material dele é cobrado da fonte. Save
  legítimo com os dois pagou os dois e cabe inteiro; nenhuma
  regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: a
  provisão guardada (maior entre atual e a do selo) mora uma
  vez só em `foodHeld`, reusada nas duas conferências de
  custo em alimento. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 296.122 -> 296.115 B (-7 líquidos já com a
  régua dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **306/306 verdes** (asserções novas em
  `game.test.ts`: provisão a 12 dias do teto com ajuda aceita
  cobra o material do carro construído, estoque 29 em vez de
  53; com 38 s a mais de reunião, os dois custos cabem e a
  troca volta a explicar o carro, estoque 53).

## Agente 3 (equipe de 4) — reunir o custo da ajuda sai das mãos + enxugamento

- Resíduo fechado: na carga do save, o custo em alimento da
  ajuda do vizinho já era conferido contra o teto de provisão
  do relógio sequencial, mas o tempo de reunir esse alimento
  não saía das mãos do jogador — os mesmos segundos reuniam a
  provisão que pagou a ajuda e derrubavam árvore, coletavam
  betume ou erguiam módulo. Agora, em `save.ts`, quando o
  ganho da ajuda entra na fonte, o tempo de reunir a provisão
  guardada mais o custo dela (líquido do escambo) desconta do
  orçamento de mãos e a obra realoca: floresta, betume e
  trabalho saem do restante. Recusar a oferta não paga nada
  (o ganho nunca entrou na fonte) e ajuda paga com alimento
  do escambo não desconta reunião que não houve. Nenhuma
  regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `map`/`filter`/`find` uma vez só em `rows.ts` (mesmo padrão
  de `setOf`/`mapOf`), reusados nos receptores simples da
  lane; tempo de reunir provisão uma vez só em
  `gatherSeconds`, realocação da obra uma vez só em
  `reallocate` e `treeCount`/`helpCost` em alias. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 296.115 -> 295.952 B
  (-163 líquidos já com a régua dentro). Teto de 1.850.000 B
  não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **306/306 verdes** (asserções novas em
  `society.test.ts`: em 38 s reunindo os 2 dias da ajuda, o
  betume parado capa abaixo de 9,1 em vez dos 9,79 que as
  mãos sem o desconto coletariam; com o dobro do relógio, o
  estoque inteiro fica).

## Agente 3 (equipe de 4) — custo extra do carro sai das mãos + enxugamento

- Resíduo fechado: na carga do save, o carro de bois só pagava
  o mínimo já no relógio sequencial (trenó + troca de 600 s).
  Trocado, reunir os 12 dias da troca além da provisão guardada
  (e do custo da ajuda, quando ela entrou na fonte) não saía
  das mãos do jogador; construído — quando a troca não cabe no
  teto de provisão — os 300 s a mais da construção sobre a
  troca também não, nem do teto de provisão. Agora, em
  `save.ts`, esse custo extra desconta do orçamento de mãos
  (floresta, betume e trabalho realocam do restante, mesma
  régua da ajuda) e, no caminho construído, a provisão guardada
  capa no que o relógio reuniu fora a construção. Quando os
  dois caminhos cabem, vale o custo menor da troca: save
  legítimo construído não perde nada e nenhuma regra do fluxo
  legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `some`/`every`/`reduce`/`push`/`join`/`slice`/`sort` uma vez
  só em `rows.ts` (mesmo padrão de `map`/`filter`/`find`),
  reusados nos receptores simples e compostos da lane; tempo
  sequencial extra uma vez só em `spendHands`, reusado por
  ajuda e carro. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 295.952 -> 295.935 B (-17 líquidos já com a
  régua dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **306/306 verdes** (asserções novas em
  `game.test.ts`: em 3.600 s reunindo os 12 dias da troca, o
  betume parado capa abaixo de 502 e com os 228 s de reunião
  a mais fica inteiro; carro construído com provisão no teto
  capa em 2.250/19 dias, não mais 2.550/19).

## Agente 3 (equipe de 4) — construção do carro dentro do relógio sequencial + enxugamento

- Resíduo fechado: na carga do save, os 300 s a mais da
  construção do carro de bois sobre a troca já saíam das mãos
  e do teto de provisão, mas não do relógio sequencial do
  jogador — sociedade, equipamento, condução, reunião de
  alimento e construção podiam somar além do relógio da obra,
  com carro e embarque inteiros nos mesmos segundos. Agora, em
  `save.ts`, o excesso da construção derruba o embarque do fim
  da fila que o relógio não pagou (o carro fica, como no
  equipamento mínimo); só sem embarque para absorver o excesso
  é que o carro não foi construído neste relógio e volta ao
  trenó pago, sem zerar a provisão reunida nem cobrar o
  material dele. Nenhuma regra do fluxo legítimo mudou; a
  fixture da viagem que assumia o mínimo da troca sem pagar a
  construção passou a pedir os 1.350 s do equipamento.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  campos repetidos do `cfg` desestruturados uma vez só no save
  (madeira por árvore, troca, custos do carro, derrubada,
  prazo e condução), custo de condução por grupo guardado na
  filtragem do embarque, custo/ganho da ajuda na fonte uma vez
  só (`helpPaid`/`helpPitch`) e teto de provisão do carro já
  com piso zero uma vez só. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 295.935 -> 295.924 B (-11 líquidos já com a
  régua dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **306/306 verdes** (asserções novas em
  `game.test.ts`: em 1.150 s o carro construído volta ao trenó
  com a provisão em 100/19 e estoque 33, vermelho confirmado
  antes da correção; em 1.350 s a construção cabe exata, carro
  fica, provisão zera e estoque cai a 9).

## Agente 3 (equipe de 4) — viagem de carro também ocupou mãos + enxugamento

- Resíduo fechado: na carga do save, as viagens do carro só
  disputavam a janela do relógio depois da aquisição e fora dos
  desatolamentos — as mãos do ajudante que conduziu cada viagem
  não saíam do orçamento de mãos, então o mesmo segundo erguia
  a arca inteira e fazia 174 viagens de carro. Agora, em
  `save.ts`, cada viagem custa `tripHandSeconds` de mãos na
  estação mais rápida (duração × eficiência do condutor), fora
  as que floresta, betume já gasto na obra (líquido de
  escambo/ajuda) e trabalho aplicado gastaram; o betume parado
  capa no que sobra depois das viagens que ficaram, absorvendo
  o excesso primeiro. Save legítimo não perde viagem nem
  betume: a soma dos custos mínimos nunca passa das mãos
  livres. Atolamento desfeito já saía do relógio sequencial;
  se as viagens caírem aqui, o contador dele capa junto.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `max0` uma vez só em `rows.ts` reusado nos receptores da lane
  e conversões globais uma vez só (`num`/`str`/`int36`, mesmo
  padrão de `finite`/`stringify`). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 295.924 -> 295.908 B (-16 líquidos já com a
  régua dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **307/307 verdes** (teste novo em `game.test.ts`:
  arca inteira pronta em 16.000 s capa as viagens em 60, não
  nas 174 da janela sozinha, e o betume parado em ~1,29; com
  20.000 s, as 220 viagens da janela e o betume coletado pelas
  mãos restantes ficam inteiros).

## Agente 3 (equipe de 4) — condição das rondas diurnas não cai na carga + enxugamento

- Resíduo fechado: o teto de condição na carga do save só
  somava +0,2 por dia jogável fechado (a vigília), mas cada
  ronda sem doença rende +0,2 (`performInsideRound`; com
  doença, −0,5) — as três rondas diurnas do dia do selo, com
  todas as classes atendidas, levam a condição legítima de 80
  a 80,6 e a carga cortava de volta a 80 (até ~12 pontos ao
  longo do ano dentro). Agora, em `save.ts`, o teto soma
  +0,2 por ronda concluída já saneada; condição inventada
  continua capando na mesma régua (100 com 3 rondas capa em
  80,6) e nenhuma regra do fluxo legítimo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: o
  campo mais curto (`roundsCompleted` no lugar de
  `playableDaysCompleted`) já paga a régua. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 295.908 -> 295.902 B (-6
  líquidos já com a régua dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **307/307 verdes** (asserções novas em
  `voyage.test.ts`: 80,6 com 3 rondas fica inteiro — vermelho
  confirmado antes da correção, caía a 80 — e 100 com as
  mesmas rondas capa em 80,6).

## Agente 3 (equipe de 4) — reunir alimento no relógio comum + enxugamento

- Resíduo fechado: `gatherFood` era a única ação cronometrada fora
  do relógio comum da obra — cobrava o tempo direto em
  `elapsedSeconds`, com estação e derrota refeitas à mão, sem
  processar os ajudantes nem disparar pressão do prazo e eventos
  da sociedade. Quem reunia alimento congelava a família inteira
  e cruzava fração do prazo sem aviso até a próxima ação; a carga
  do save, porém, já contava as mãos dos ajudantes nesse
  intervalo. Agora, em `voyage.ts`, reunir anda por
  `advanceTime` (exportado de `actions.ts`), como coletar, pregar,
  trocar e adquirir transporte: ajudantes trabalham em paralelo,
  pressão/sociedade/estação disparam na hora e a derrota por
  prazo vem da mesma régua, com o alimento reunido registrado no
  estado. `VoyageResult.events` passa a carregar também os
  eventos do relógio comum. Nenhuma regra do fluxo legítimo
  mudou; duração e efeito da estação são os mesmos.
- Enxugamento compensatório, sem cortar conteúdo/regra: estação
  e derrota manuais saíram de `gatherFood` (o relógio comum já as
  faz uma vez só). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 295.902 -> 295.657 B (-245 líquidos já com a
  régua dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **308/308 verdes** (teste novo em `voyage.test.ts`:
  reunir 30 dias cruzando metade do prazo avisa a pressão na
  hora, o ajudante coletando derruba e deposita madeira no mesmo
  intervalo e fração da obra cruzada dispara evento da sociedade
  e a oferta de ajuda — vermelho confirmado antes da correção,
  `pressureWarned` vazio).

## Agente 3 (equipe de 4) — marco da viagem no caminho jogável + enxugamento

- Resíduo fechado: `marco_viagem` só nascia em `advanceVoyage`
  (passagem narrada da simulação); o caminho jogável — vigília que
  fecha o dia representativo e narra a passagem em
  `performInsideRound` — cruzava os quarenta dias, o repouso, os
  cumes, a cobertura removida e a terra seca sem evento de marco,
  então cue de áudio de marco (`audioCuesForEvents`) e recibo da
  ronda nunca viam o marco. Agora `milestoneEvents(before, after)`
  em `year-inside.ts` é a régua única dos marcos cruzados, usada
  pela vigília e por `advanceVoyage` — inclusive na passagem que
  derrota por fome, em que o marco vem antes do evento de derrota
  (antes `advanceVoyage` retornava sem emitir o marco). Nenhuma
  regra, dia ou consumo mudou; só o evento real passou a existir
  nos dois caminhos, uma vez por marco cruzado.
- Recibo da ronda localiza o marco pelo id estável do núcleo
  (`insideMarco.*`, PT/EN com referência), grupo novo no fim da
  tabela i18n para não deslocar os índices EN.
- Enxugamento compensatório, sem cortar conteúdo/regra: a régua
  de marcos mora uma vez só (`milestoneEvents`) e o laço duplicado
  de `advanceVoyage` saiu. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 295.657 -> 296.486 B (+829 líquidos: os rótulos
  PT/EN dos seis marcos são conteúdo novo do recibo; a margem sob
  o teto de 1.850.000 B segue folgada — confirmação no build
  assentado com coordenação/QA). Teto não subido.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **310/310 verdes** (testes novos em
  `year-inside.test.ts`: dias jogáveis cruzando o dia 40 emitem
  `rainEnds` uma vez só; passagem narrada que derrota no marco
  emite `marco_viagem` antes de `derrota`; recibo cobre os 12
  tipos de evento com a linha do marco PT/EN em
  `insideRounds.test.ts`).

## Agente 3 (equipe de 4) — pavimento por piso, não por etapa + enxugamento

- Resíduo fechado: conquista e estatística de pavimento liam a
  etapa agregada — a etapa 4 junta piso médio + superior (os dois
  só emitiam juntos, no fim dela) e a etapa 3 mistura quadros com
  o piso inferior. Agora `floorsDone` em `integration.ts` é a
  régua única por piso (`floor_lower/middle/upper`, via
  `MODULE_KINDS[2..4]`): `pavimento_inferior/intermediario/
  superior` emitem quando o próprio piso fecha,
  `pavimentos_concluidos` conta pisos prontos (0–3) e a
  `faixa_de_luz` lê piso superior pronto + cobertura começando,
  como o comentário já declarava. Nenhum id, regra de obra ou
  limiar mudou; só o momento da emissão/stat ficou o do piso.
- Enxugamento compensatório, sem cortar conteúdo/regra: régua de
  kinds uma vez só (`kindsDone`, reusada nas conquistas de casco/
  cobertura/betume), marco da viagem -> conquista em tabela,
  `voyage`/contagem de embarcados uma vez só nas estatísticas,
  `filter/reduce` de `rows.ts` e id `interior` uma vez só
  (`INTERIOR` do núcleo na cena/camada de ambiente). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 296.486 -> 296.477 B
  (-9 líquidos já com a correção dentro). Teto de 1.850.000 B
  não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **311/311 verdes** (teste novo em
  `stock-achievements.test.ts`: só o piso médio pronto emite
  `pavimento_intermediario` sem o superior — vermelho confirmado
  antes da correção —, quadros sozinhos não são pavimento, stat
  conta 1/2/3 pisos e faixa de luz exige piso superior +
  cobertura).

## Agente 3 (equipe de 4) — config atravessa o snapshot + enxugamento

- Resíduo fechado: `objectiveSnapshot` recebia a config (estoque e
  logística liam dela), mas o prazo restante saía de um padrão
  embutido de 24 h e o beat 9 (última chamada) comparava o estoque
  com o mínimo de selagem do padrão — config própria (prazo ou
  mínimo diferentes) era ignorada nos dois lugares, e o áudio do
  snapshot herdava o beat errado. Agora, em `integration.ts`, sem
  prazo explícito o restante sai de `config.deadlineSeconds` (o
  parâmetro explícito segue valendo, compatibilidade do contrato) e
  `beatOf(state, catalog, config)` usa `config.minFoodDaysToSeal`,
  com o snapshot repassando a config. Nenhuma regra do fluxo
  legítimo mudou; com a config padrão os valores são os mesmos.
- Enxugamento compensatório, sem cortar conteúdo/regra: em
  `beatOf`, a viagem é um bloco só (sem repetir `v &&` por marco) e
  a contagem de embarcados mora uma vez só (`embarked`). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 296.477 -> 296.471 B (-6 líquidos já
  com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **312/312 verdes** (teste novo em
  `stock-achievements.test.ts`: config com prazo de 7.200 s e
  mínimo de 90 dias — restante sai da config, prazo explícito
  segue valendo, beat 9 fecha com 90 dias só com a config e o
  áudio do snapshot acompanha; vermelho confirmado antes da
  correção, restante 82.800 em vez de 3.600).

## Agente 3 (equipe de 4) — painel de estoque lê o snapshot + enxugamento

- Resíduo fechado: `summarizeStock` recebia o `objectiveSnapshot`
  (que já traz `stock.minFoodDaysToSeal`, `missingToSealDays` e
  `foodReadyToSeal` da config usada no snapshot), mas relia o mínimo
  do `defaultConfig` embutido e recalculava falta/prontidão — com
  config própria (mínimo diferente), o painel mostrava 180 e a
  falta/prontidão do padrão, divergindo do contrato e da recusa de
  selagem. Agora, em `src/ui/stock-panel.ts`, mínimo, falta e
  prontidão vêm de `objective.stock` (snapshot deste mesmo estado;
  `stock` só é null na viagem/fim, casos que o guarda já devolve
  null). Nenhuma regra do fluxo legítimo mudou; com a config padrão
  os valores são os mesmos.
- Enxugamento compensatório, sem cortar conteúdo/regra: fallbacks
  do `stock` removidos pela garantia acima, estoque/carga/estação
  em alias uma vez só e minutos de reunir alimento em `/6`
  (segundos -> minutos com uma casa). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 296.471 -> 296.465 B (-6 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **313/313 verdes** (teste novo em
  `stock-panel.test.ts`: snapshot com mínimo de 90 dias — painel
  mostra 90, falta 48 com 42 dias e pronto aos 90; vermelho
  confirmado antes da correção, mínimo 180).

## Agente 3 (equipe de 4) — objetivo da viagem segue corvo -> pomba

- Resíduo fechado: depois de abrir a challon, o objetivo vigente
  voltava para "águas baixam/cuidar" e não dizia o próximo passo
  real da sequência das aves (Gn 8:6-12), embora a cena cobre
  abertura -> corvo -> pomba com sete dias entre envios e o HUD já
  mostre as linhas de corvo/pomba/espera. Agora `nextObjectiveRef`
  (`src/game/state.ts`) tem dois ids novos: `viagemCorvo` (janela
  aberta, corvo não enviado) e `viagemEnviarPomba` (corvo enviado,
  ainda resta envio da pomba; a espera aparece na linha da pomba do
  HUD). O texto de `viagemAbertura` deixou de prometer o corvo, e
  `viagemFolha` só pede outro envio se ainda resta envio (folha no
  terceiro envio não espera um quarto). PT no núcleo, EN na posição
  correspondente do `EN_VALUES` (paridade travada em teste, 24 ids
  `objectiveText.*`).
- Enxugamento compensatório, sem cortar conteúdo/regra: texto do
  `objectiveSnapshot` derivado do `ref` já calculado (sem
  recomputar fase/objetivo via `nextObjective`); beat da ponte
  reaproveitado de `objective.audio.beat`; rótulos duplicados fora
  do snapshot (`transportLabel`/`season.label` — a UI nomeia tier e
  estação pelo id via i18n, fonte única PT/EN); `INSIDE_TASKS` só
  com ids e mapa PT de rótulos de tarefa removido do núcleo
  (duplicava `inside.task.*` do i18n; sem consumidor em `src`).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 296.465 -> 296.273 B
  (-192 líquidos já com os dois textos novos dentro). Teto de
  1.850.000 B não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **314/314 verdes** (teste novo em `voyage.test.ts`:
  abertura -> corvo -> pomba -> folha -> folha sem envio restante;
  vermelho confirmado antes, objetivo `viagemBaixam` com a janela
  aberta).

## Agente 3 (equipe de 4) — objetivo de sair com a terra seca

- Resíduo fechado: com a superfície seca (dia 314, Gn 8:13) sair já
  era a passagem cabível do núcleo (`exitArk`: pomba não voltou OU
  dia >= 314) e da ponte (`passageSnapshot`), mas o objetivo vigente
  seguia pedindo abrir a challon/enviar corvo/pomba a quem pulou a
  sequência das aves. Agora `nextObjectiveRef` (`src/game/state.ts`)
  devolve `viagemPomba` também no dia 314, na mesma régua de
  `exitArk`; o texto do id (estável, sem id novo nem deslocamento dos
  índices EN) passou a dizer só o fato comum aos dois caminhos —
  "A terra está seca. Sair da arca (Gn 8:13-16)" / EN idem — pois o
  HUD da viagem já declara o resultado da pomba. Nenhuma regra, dia
  ou condição de saída mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: os textos
  PT/EN mais curtos pagam a condição nova. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 296.273 -> 296.264 B (-9 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação no
  build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **314/314 verdes** (asserção nova em `voyage.test.ts`: dia 314 sem
  challon/aves pede sair; vermelho confirmado antes, objetivo
  `viagemAbertura`).

## Agente 3 (equipe de 4) — minutos de reunir alimento pela config do snapshot

- Resíduo fechado: mínimo, falta e prontidão do painel de estoque já
  vinham de `objective.stock`, mas os minutos estimados de reunir
  alimento ainda liam `defaultConfig.foodSecondsPerDayProvision` —
  com config própria, o painel prometia um tempo e o núcleo
  (`gatherFood`) cobrava outro. Agora o `StockSnapshot` expõe
  `gatherSeconds` (segundos por dia de provisão da config usada no
  snapshot; estação segue vindo de `objective.logistics`) e
  `summarizeStock` lê dele, sem importar o padrão embutido.
  Nenhuma regra do fluxo legítimo mudou; com a config padrão os
  minutos são os mesmos.
- Enxugamento compensatório, sem cortar conteúdo/regra: guarda
  "antes de selar e em curso" virou régua única `preVoyage`
  (`src/game/state.ts`), reusada no snapshot de estoque, nos
  painéis de estoque/obra, no snapshot de transporte da ponte e na
  recusa de `gatherFood`; mínimo/efeito da estação em linha no
  painel. Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 296.264 -> 296.230 B
  (-34 líquidos já com o campo novo dentro). Teto de 1.850.000 B
  não subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo (uma passada intermediária caiu em
  edição paralela em `src/arca/merge-geometries.ts`, fora da lane,
  e assentou limpa na re-tentada); suíte da lane `src/game` + `src/ui`
  **315/315 verdes** (teste novo em `stock-panel.test.ts`: config
  com 60 s/dia e estações desligadas — lotes de 10/30 dias marcam
  10/30 min; vermelho confirmado antes, 3,3/10).

## Agente 3 (equipe de 4) — espera da pomba só com envio restante

- Resíduo fechado: o HUD da viagem mostrava "esperar N dias antes do
  próximo envio" também depois do terceiro envio que voltou e depois
  da saída — promessa de um envio que o núcleo recusa (`sendDove`:
  até 3 envios, dentro da arca e em curso, Gn 8:8-12). Agora
  `voyageProps` (`src/ui/gameplayBridge.ts`) só declara
  `doveWaitingDays` com envio restante cabível nessa régua; fora
  disso o rótulo fica só no histórico dos envios. Nenhuma regra, dia
  ou espera entre envios mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: marco da
  terra seca e soma do material faltante do módulo em foco uma vez
  só na ponte (`DRY_SURFACE`/`missingOf`), espera zerada virando
  `undefined` por `||`. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  296.230 -> 296.190 B (-40 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **315/315 verdes** (asserções novas em `gameplayBridge.test.ts`:
  terceiro envio que voltou e pós-saída sem espera declarada;
  vermelho confirmado antes, espera de 7 dias após o 3º envio).

## Agente 3 (equipe de 4) — ronda só quando cumprível; ajuda só em curso

- Resíduo fechado: o HUD da viagem oferecia cumprir ronda também na
  derrota dentro da arca e com a terra seca (dia 370, Gn 8:14) — os
  dois casos que `performInsideRound` recusa (ano dentro fora de
  curso / terra seca). Agora o resumo das rondas declara
  `canPerform` (`src/ui/insideRounds.ts`), calculado na ponte na
  mesma régua do núcleo (jogo em curso e dia < terra seca); fora
  disso a página não passa o handler e o HUD fica só leitura das
  classes/família, como já fazia sem handler. Na mesma régua, a
  oferta de ajuda do vizinho só aparece com o jogo em curso —
  `respondToHelpOffer` exige o canteiro em curso (`ensureYard`) e
  na derrota o snapshot prometia resposta recusada. Nenhuma regra,
  dia ou capacidade de ronda mudou; a ração segue a régua própria
  (cabível até a saída, inclusive com a terra seca).
- Enxugamento compensatório, sem cortar conteúdo/regra: campos
  quentes do snapshot desestruturados uma vez só na página
  (`beat`/`voyage`/`inside`/`passage`), dia/atenção da lira e do
  aviso de cuidado reusando o `essentialState`, e o jogo em curso
  uma vez só na ponte (`playing`, reusado por ronda, ajuda e
  escambo). Entrada isolada `ArcaPage` (esbuild bundle+minify, cena
  e libs externas, mesmo método antes/depois): 296.190 -> 296.170 B
  (-20 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo (uma passada intermediária caiu em
  edição paralela em `vite.config.ts`, fora da lane, e assentou
  limpa na re-tentada); suíte da lane `src/game` + `src/ui`
  **317/317 verdes** (testes novos em `gameplayBridge.test.ts`:
  ronda cumprível no dia 277, só leitura no dia 370 e na derrota;
  oferta de ajuda some na derrota — vermelhos confirmados antes).

## Agente 3 (equipe de 4) — selar nasce com o ano dentro da dificuldade

- Resíduo fechado: `sealArk` criava a viagem com o config recebido —
  na ponte, o padrão embutido, que carrega os 14 dias jogáveis do
  modo história. Partida no modo padrão selava com o ano dentro do
  modo história, mas a carga do save re-deriva os dias pela
  dificuldade (20 no padrão, decisão aprovada): o ano mudava de
  comprimento ao recarregar o slot. Agora `sealArk`
  (`src/game/actions.ts`) cria a viagem com
  `configForDifficulty(state.difficulty, ctx.config)`, a mesma régua
  da carga do save e da simulação. Nenhuma regra, dia ou capacidade
  mudou; no modo história os valores são os mesmos.
- Enxugamento compensatório, sem cortar conteúdo/regra: config e
  prazo uma vez só em `advanceTime` (`cfg`/`deadline`). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 296.170 -> 296.139 B (-31 líquidos já
  com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **318/318 verdes** (teste novo em `voyage.test.ts`: selar no modo
  padrão planeja 20 dias jogáveis e no história 14 — vermelho
  confirmado antes, 14 no padrão).

## Agente 3 (equipe de 4) — objetivo da derrota diz a causa real

- Resíduo fechado: derrota por fome dentro da arca (modo padrão,
  condição zerada na viagem) caía na fase `prazo_esgotado` do
  contrato e o objetivo vigente dizia "O prazo da obra se esgotou" —
  a tela de derrota já distinguia a causa, o HUD/objetivo não. Agora
  `nextObjectiveRef` (`src/game/state.ts`) devolve o id novo `fome`
  ("A provisão acabou." / EN na posição pareada do `EN_VALUES`, sem
  deslocar índices) quando a derrota é com viagem e condição zerada;
  derrota por prazo segue `prazoEsgotado`. Fase e id de fase do
  contrato não mudaram; nenhuma regra, dia ou condição mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: causa da
  derrota uma vez só — o snapshot da ponte lê `objective.textId` em
  vez de re-derivar viagem/condição; tradutor do idioma uma vez só
  na página (`tt = translator(locale)`, como nos painéis) e campos
  quentes do snapshot desestruturados uma vez só. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 296.139 -> 296.132 B (-7 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação no
  build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **318/318 verdes** (asserções novas em `endgame.test.ts`: derrota
  por fome com objetivo de provisão PT/EN sem "prazo", derrota por
  prazo segue prazo — vermelho confirmado antes, "O prazo da obra se
  esgotou"; paridade de ids do objetivo 24 -> 25 em
  `i18n.test.ts`).

## Agente 3 (equipe de 4) — aves na ordem do relato: corvo antes da pomba

- Resíduo fechado: o objetivo vigente e a cena já seguiam a
  sequência abertura -> corvo -> pomba (Gn 8:6-12), mas o núcleo
  aceitava enviar a pomba sem o corvo (e o corvo depois da pomba), e
  a carga do save mantinha envio da pomba anterior ao corvo —
  folha/sem-retorno podiam nascer de envio fora da ordem do relato.
  Agora `sendDove` recusa sem corvo enviado e `sendRaven` recusa
  depois de envio da pomba (`src/game/voyage.ts`, mesma régua do
  objetivo), e a carga (`src/game/save.ts`) só mantém envio da
  pomba do dia do corvo em diante; folha/sem-retorno derivam só do
  que ficou. Nenhuma regra, dia ou espera entre envios mudou; o
  fluxo legítimo (corvo e pomba no mesmo dia, como a simulação)
  segue igual.
- Enxugamento compensatório, sem cortar conteúdo/regra: tradutor
  do idioma uma vez só nos painéis de conquistas, estoque, códice,
  HUD de embarque e escolha de save (`tt = translator(locale)`,
  como nos demais painéis); challon+viagem numa régua só
  (`insideWindow`), cuidado da passagem uma vez só e retorno único
  em `gatherFood`. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  296.132 -> 296.121 B (-11 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **319/319 verdes** (teste novo em `voyage.test.ts`: pomba sem
  corvo e corvo depois da pomba recusados, envio anterior ao corvo
  cai na carga e o posterior fica, sem corvo caem todos —
  vermelho confirmado antes, pomba enviada sem corvo).

## Agente 3 (equipe de 4) — HUD de embarque só antes de selar

- Resíduo fechado: o resumo de embarque da ponte
  (`gameplayUiSnapshot`, `src/ui/gameplayBridge.ts`) era relevante
  com qualquer grupo embarcado, então o HUD de embarque seguia na
  tela durante a viagem e depois da saída dizendo "todos a bordo"
  com os grupos já soltos (Gn 8:15-19) — o detalhe do objetivo já
  escondia obra/embarque/prazo depois de selar, o HUD não. Agora a
  relevância exige `preVoyage(state)` (antes do selamento, em
  curso), mantendo interior/embarque e grupo embarcado antes da
  obra fechar. Nenhuma regra, quantidade ou fase mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: oferta de
  ajuda na mesma régua `preVoyage` (era `playing && !voyage` à mão);
  tradutor do idioma uma vez só no painel de fim/créditos e no
  HUD/menu de pausa da casca (`tt = translator(locale)`); rótulos
  de ordem/fase do ajudante pela fábrica `labelFn` já existente.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 296.121 -> 296.065 B
  (-56 líquidos já com a correção dentro). Teto de 1.850.000 B
  não subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **320/320 verdes** (teste novo em `gameplayBridge.test.ts`:
  embarque visível antes de selar, nulo na viagem e depois da
  saída — vermelho confirmado antes, resumo presente na viagem).

## Agente 3 (equipe de 4) — objetivo da ronda localizado no HUD da viagem

- Resíduo fechado: a ponte passava ao HUD da viagem o objetivo da
  ronda do núcleo (`objective.inside.objetivo`, frase PT) e ele tinha
  precedência sobre a leitura localizada do próprio HUD
  (`insideObjective`, PT/EN) — em EN o cabeçalho da viagem vazava
  português ("Ronda do entardecer: água, ração e sinais em dia.").
  Agora a ponte não declara objetivo da ronda e a prop saiu do
  `VoyageHud`: dentro, vale `insideObjective` no idioma da casca;
  fora do ano dentro, a tarefa da ronda localizada. Nenhuma regra,
  sinal ou capacidade mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: a própria
  remoção paga a correção (prop, parâmetro e campo do snapshot
  fora). Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 296.065 -> 296.016 B
  (-49 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **320/320 verdes** (asserção nova em `gameplayBridge.test.ts`:
  snapshot da viagem sem campo `objective` — vermelho confirmado
  antes, frase PT presente).

## Agente 3 (equipe de 4) — nome relacional da família localizado no HUD da viagem

- Resíduo fechado: a lista de descanso da família e a próxima
  vigília do HUD da viagem exibiam o nome PT do contrato
  ("Esposa de Noé", "Mulher de Sem") também na casca em EN. Agora
  o resumo das rondas carrega só o id (`nextVigilId`, família sem
  campo de nome) e a casca nomeia pelo id estável
  (`familyName.*`, PT/EN em paridade, filhos dedupados por índice
  para `name.shem/ham/japheth`): Noah, Noah's wife, Shem, Ham,
  Japheth e as noras relacionais em EN; PT idêntico ao de antes.
  Nenhuma regra, sinal ou capacidade mudou; nome de Jubileus segue
  só no painel de ordens, etiquetado R.
- Enxugamento compensatório, sem cortar conteúdo/regra: default
  de locale mora uma vez só em `t`/`translator`/`formatNumber`/
  `formatSavedAt` (painéis e rótulos só repassam `locale?`);
  `or0` em `rows.ts` para o `?? 0` repetido do núcleo/ponte;
  cadeias map/filter/sort/slice/join pelos aliases da lane;
  nomes/contagem/título/quantidade uma vez só nos painéis da
  obra, viagem e planta. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método
  antes/depois): 296.016 -> 296.004 B (-12 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` +
  `src/ui` **321/321 verdes** (teste novo em
  `insideRounds.test.ts`: os oito nomes relacionais em EN e PT —
  vermelho confirmado antes, `familyNameLabel` inexistente e
  resumo ainda com nome PT).

## Agente 3 (equipe de 4) — planta da arca depois da saída

- Resíduo fechado: a planta por pavimento seguia dizendo "a bordo"
  depois da saída — totais 162/162 grupos e 1.092 unidades a bordo,
  células e grupos sem recinto com status de embarcado — com os
  grupos já soltos (Gn 8:15-19), o mesmo falso que o HUD de embarque
  tinha antes de sumir ao selar. Agora `summarizeArkPlan`
  (`src/ui/arkPlan.ts`) lê `voyage.exited`: grupo embarcado vira
  status "saiu" na célula e na lista sem recinto, e a bordo/pronto
  para vir zeram nos totais e por pavimento. A planta segue
  disponível em qualquer fase, como memória de onde cada grupo
  esteve; na viagem, nada muda. Rótulo PT/EN no grupo do fim do
  i18n (`planExit.status`: "saíram da arca" / "gone out of the
  ark"), cor própria na planta/legenda e no contraste alto.
  Nenhuma regra, quantidade ou fase mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: campos
  quentes uma vez só na planta (módulo/placement/entry
  desestruturados, comparador de ordenação único) e no painel
  (`decks`/`unanchored`/`deckId`/`cellCount`, itens das listas
  desestruturados, `tt` no lugar de `t(locale, ...)` e import morto
  fora). Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e
  libs externas, mesmo método antes/depois): 296.004 -> 296.002 B
  (-2 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **322/322 verdes** (teste novo em `arkPlan.test.ts`: na viagem
  162/1.092 a bordo, depois da saída 0 a bordo/pronto e toda célula
  e grupo sem recinto "saiu", PT/EN — vermelho confirmado antes,
  162 a bordo pós-saída).

## Agente 3 (equipe de 4) — painel da viagem depois da saída

- Resíduo fechado: depois da saída (Gn 8:15-19), o painel da viagem
  — superfície do altar/oferta/aliança — seguia mostrando fase de
  espera final, ronda atual/por vir, tarefa nos cochos, provisão,
  ração com nota no presente, energia da família e o aviso de
  cumprir a ronda, como se o ano dentro ainda estivesse em curso
  (o resumo das rondas já sumia, `inside` nulo). Agora a ponte
  declara `exited` nas props da viagem e o HUD, depois da saída,
  mostra só data interna, histórico do corvo/pomba e a passagem
  vigente; a página também não passa mais o aviso da ronda. Nenhuma
  regra, dia ou passagem mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: campos
  quentes de `settings` uma vez só na página
  (`constructionMode`/`captionsMode`/`quality`/`volume`/
  `audioVolumes`), linhas das aves/energia explícitas no HUD,
  estado da ronda por índice único (classe + rótulo), capacidade
  da ronda uma vez só e export morto `roundTask` fora (o objetivo
  da ronda já vinha localizado de `insideObjective`). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 296.002 -> 295.974 B (-28 líquidos
  já com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **322/322 verdes** (asserções novas em `gameplayBridge.test.ts`:
  `exited` ausente na viagem, `true` depois da saída com `inside`
  nulo — vermelho confirmado antes, `exited` indefinido).

## Agente 3 (equipe de 4) — objetivo de entrada sem atribuir a porta ao jogador

- Resíduo fechado: com todos os grupos dentro, o objetivo vigente
  (`embarquePronto`) dizia "armazenar alimento e fechar a porta da
  arca" / EN "store food and close the ark door" — atribuindo ao
  jogador o fechamento que o relato dá a Deus (Gn 7:16) e que o
  painel de estoque já declarava certo ("a família entra e Deus
  fecha a porta"). Agora o objetivo diz "completar a provisão e
  entrar na arca" / EN "finish the stores and go in", na mesma
  posição da tabela EN (sem deslocar índices); o comentário de
  `sealArk` segue a mesma régua. Nenhuma regra, condição de
  entrada ou passagem mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: os textos
  novos são mais curtos nos dois idiomas e pagam a correção.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 295.974 -> 295.965 B
  (-9 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **322/322 verdes** (asserções novas em `game.test.ts` e
  `i18n.test.ts`: objetivo de entrada PT/EN sem "fechar a porta"/
  "close" — vermelho confirmado antes pelo texto antigo).

## Agente 3 (equipe de 4) — HUD da viagem em leitura sem promessa de ronda

- Resíduo fechado: na derrota dentro da arca e com a terra seca
  (dia 370, Gn 8:14), o HUD da viagem já era só leitura das rondas
  (`canPerform` falso, tarefas desabilitadas), mas seguia mandando
  "Distribua as prioridades desta ronda", a nota da página prometia
  que "cumprir a ronda executa as prioridades e salva no slot" e o
  texto de leitura dizia que cumprir exigia "o estado da viagem
  ligado" — o estado estava ligado; quem recusa é a régua de
  `performInsideRound`. Agora o convite a distribuir só aparece com
  `onPerformRound`, a nota da página só com `inside.canPerform`
  (saída idem, `inside` nulo) e o texto de leitura PT/EN é neutro
  ("Prioridades em leitura nesta tela."). Nenhuma regra, dia,
  capacidade ou passagem mudou; na viagem em curso, nada muda.
- Enxugamento compensatório, sem cortar conteúdo/regra: os textos
  de leitura PT/EN mais curtos pagam as duas condições novas.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 295.965 -> 295.867 B
  (-98 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: `tsc -b` global limpo; suíte da lane `src/game` + `src/ui`
  **323/323 verdes** (teste novo em `panel-shell.test.ts`: HUD em
  leitura sem convite a distribuir e sem a frase do estado
  desligado, PT/EN; com ronda cumprível o convite segue —
  vermelho confirmado antes).

## Agente 3 (equipe de 4) — porta selada também sem modo construção

- Resíduo fechado: `hudAffordances` oferecia porta e aviários sempre
  fora do modo construção — num save já selado (ou derrotado) com a
  opção dev desligada, o prompt prometia abrir a porta que Deus
  fechou (Gn 7:16) e o chip teletransportava para fora da arca
  selada; a folha salva aberta ainda aparecia aberta na cena. Agora
  viagem e derrota não oferecem nenhuma das duas em nenhum modo, e a
  página mostra a folha fechada sem affordance. Exploração da arca
  finalizada e epílogo (arca visitável) seguem como antes; nenhuma
  regra, fase ou passagem mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: affordances
  desestruturadas uma vez só, handler de créditos único (4 usos) e
  `playing` definido junto da tela e reusado nas comparações.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 295.867 -> 295.846 B
  (-21 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (viagem e
  derrota sem modo construção sem porta/aviários, epílogo com —
  vermelho confirmado antes, porta/aviários verdadeiros na viagem);
  suíte da lane `src/game` + `src/ui` **323/323 verdes** e
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — aviários salvos não teleportam na viagem

- Resíduo fechado: a affordance de aviários já sumia na viagem e na
  derrota, mas a página passava o valor salvo `birds` cru à cena e ao
  HUD — save selado com aviários ligados teleportava o jogador para
  dentro dos aviários (a cena posiciona o corpo lá) sem chip para
  voltar à entrada. Agora cena e HUD recebem `shownBirds`
  (affordance vigente e valor salvo), na mesma régua da folha da
  porta; o valor salvo volta a valer no epílogo, arca visitável.
  Nenhuma regra, fase ou passagem mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: HUD jogável
  e modo livre vigente uma vez só (objetivo e detalhe na mesma
  régua) e classe de acessibilidade inline, sem array/filter/join.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 295.846 -> 295.828 B
  (-18 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (página sem
  `birds={birds}`, cena e HUD com `birds={shownBirds}` — vermelho
  confirmado antes, dois usos do valor cru); suíte da lane
  `src/game` + `src/ui` **323/323 verdes**.

## Agente 3 (equipe de 4) — próxima vigília só com ano dentro em curso

- Resíduo fechado: na derrota dentro da arca e com a terra seca
  (dia 370, Gn 8:14), o HUD da viagem já era só leitura das rondas
  (`canPerform` falso, tarefas desabilitadas, sem convite a
  distribuir), mas seguia nomeando a "Próxima vigília" — futuro que
  o núcleo não cumpre, pois `performInsideRound` recusa nos dois
  casos. Agora `summarizeInside` em `src/ui/insideRounds.ts` só
  declara `nextVigilId` com ronda cumprível; fora disso o resumo
  fica na leitura das classes/família. Nenhuma regra, dia,
  capacidade ou passagem mudou; na viagem em curso, nada muda.
- Enxugamento compensatório, sem cortar conteúdo/regra: o conjunto
  de estados de descanso virou leitura direta da lista
  (`has<string>([RESTED, TIRED, EXHAUSTED], …)`), sem constante nem
  `Set` próprios. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  295.828 -> 295.820 B (-8 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (vigília
  presente na viagem em curso, nula na terra seca e na derrota —
  vermelho confirmado antes, `nextVigilId: "noe"` na terra seca);
  suíte da lane `src/game` + `src/ui` **323/323 verdes** e
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — porta do HUD sincroniza o núcleo

- Resíduo fechado: abrir/fechar a porta pelo HUD/tecla E fora do
  tick da cena só animava a folha local e gravava `doorOpen` no
  envelope do slot; `state.doorOpen` do núcleo seguia fechado, então
  a conquista `porta_aberta` e o bloqueador de embarque "porta
  fechada" liam a porta errada. Agora `applyDoorOpen` na ponte chama
  `setDoorOpen` do núcleo e a página adota o estado sincronizado sem
  `adoptGameplay` (que dispensaria o modo livre/reabriria o fim no
  epílogo); recusa do núcleo — porta ainda não construída na
  exploração ou viagem selada (quem fechou foi Deus, Gn 7:16) —
  devolve o estado intacto e sem erro na tela, só a folha anima.
  Nenhuma regra, fase ou passagem mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: as
  primeiras 244 linhas de `MODULE_ROWS` (seções longitudinais) são
  geradas do padrão exato do manifesto em `catalog-data.ts`
  (codificação v4; `MODULE_ROWS` reconstruído idêntico linha a linha
  e o decodificado segue cobrado contra os JSONs-fonte), e a
  variável morta `helpInSource` saiu do saneamento do save.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 295.820 -> 293.807 B
  (-2.013 líquidos já com a correção dentro; a correção sozinha
  custava +468 B). Teto de 1.850.000 B não subido — confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (abrir sincroniza e
  deriva `porta_aberta`, fechar sincroniza, sem porta construída e
  na viagem selada o estado volta intacto — vermelho confirmado
  antes, `applyDoorOpen is not a function`); `catalog.test.ts`
  verde com os 379 módulos idênticos aos JSONs-fonte; suíte da lane
  `src/game` + `src/ui` **324/324 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — coleta do Noé só com espaço e árvore

- Resíduo fechado: no painel da obra, depositar/entregar/trabalhar
  já desabilitavam quando o núcleo recusaria, mas coletar madeira e
  betume seguiam clicáveis com a carga cheia (`carga_cheia` de
  `harvestTree`/`collectPitch`) e coletar madeira sem árvores de pé
  (`sem_arvores`) — o botão prometia a ação e só o clique devolvia
  a recusa. Agora `WorkPanel.tsx` desabilita as duas coletas com
  `carrying >= capacity` (a capacidade sazonal de madeira nunca
  passa da base, então nada cabível é bloqueado) e a madeira sem
  árvores; depositar segue cabível com a carga cheia. Nenhuma
  regra, capacidade ou tempo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: campos de
  etapa e de módulo em foco desestruturados uma vez só nos mapas do
  painel (`stageCount` recebe `done`/`total`) e coleta lida pelos
  dois primeiros itens de `PLAYER_WORK_ACTIONS`. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 293.807 -> 293.783 B (-24 líquidos já com
  a correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `work-panel.test.ts` renderizando o painel
  (carga cheia desabilita as duas coletas e mantém depositar; sem
  árvores desabilita só a madeira; com espaço e árvores, as duas
  cabíveis — vermelho confirmado antes, botão de madeira sem
  `disabled`); suíte da lane `src/game` + `src/ui` **325/325
  verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — sociedade/transporte só prometem o que cabe

- Resíduo fechado: no painel de ordens, aceitar a ajuda do vizinho,
  trocar no escambo e adquirir transporte seguiam clicáveis quando o
  núcleo recusaria — aceitar sem os 2 dias de provisão
  (`respondToHelpOffer`), trocar sem o que entregar já no preço da
  estação (`tradeWithNeighbor`) e trenó/carro antes do desbloqueio
  da obra ou sem madeira/betume/alimento do custo
  (`ensureTransportUnlocked`/estoque). Agora o snapshot da ponte
  declara `canAccept`/`can` na mesma régua do núcleo e o painel
  desabilita essas ações, mantendo custo/desbloqueio visíveis;
  recusar a ajuda segue sempre cabível. Nenhuma regra, custo,
  desbloqueio ou tempo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: recintos
  j/k 01–14 e a sequência de pré-requisitos da última linha de
  `MODULE_ROWS` gerados do padrão exato do manifesto em
  `catalog-data.ts` (linhas reconstruídas idênticas, conferidas por
  diff antes/depois e pelo `catalog.test.ts` contra os
  JSONs-fonte), parte do custo de transporte uma vez só no painel e
  estoque/alimento desestruturados uma vez só no snapshot. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 303.787 -> 303.530 B (-257 líquidos
  já com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (aceitar sem
  provisão, troca sem estoque e trenó travado/sem estoque nascem
  `can` falso; cabíveis, verdadeiro — vermelho confirmado antes) e
  teste novo em `panel-shell.test.ts` renderizando o painel
  (aceitar/trocar/trenó desabilitados, recusar cabível); suíte da
  lane `src/game` + `src/ui` **326/326 verdes** e `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — entregar só com estoque do que falta

- Resíduo fechado: no painel da obra, "entregar" habilitava sempre
  que o módulo em foco faltava material, mesmo sem estoque do
  recurso que falta — `deliverMaterial` recusava
  (`estoque_insuficiente`) e o botão prometia a recusa (jogo novo:
  `deliver: "BERCO_00"` com estoque zerado). Agora a ponte declara
  `deliver` só para módulo em foco que pode receber agora (falta
  algo e o estoque tem desse algo) e a entrega mira o primeiro
  módulo que de fato recebe; sem nenhum, a recusa localizada do
  núcleo segue declarada na chamada direta. Nenhuma regra, receita
  ou tempo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: recintos
  h/i (16+16) de `MODULE_ROWS` gerados do padrão exato do manifesto
  em `catalog-data.ts` (âncora/grupo sobem a cada linha; só os
  pré-requisitos variam — linhas reconstruídas idênticas, cobradas
  pelo `catalog.test.ts` contra os JSONs-fonte). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 293.520 -> 293.302 B (-218 líquidos já com
  a correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (sem estoque
  `deliver` nulo — vermelho confirmado antes; com estoque, cabível
  e entrega pelo núcleo); suíte da lane `src/game` + `src/ui`
  **326/326 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — coletar madeira só até a capacidade da estação

- Resíduo fechado: nas primeiras chuvas (estação inicial) a madeira
  úmida derruba a capacidade de coleta do Noé para 19
  (`harvestTree`: `floor(20 × 0,95)`), mas o painel da obra só
  desabilitava "Coletar madeira" na base 20 — com 19 carregando o
  botão prometia a recusa `carga_cheia`. Agora o snapshot da ponte
  declara `woodCapacity` na mesma régua do núcleo (efeito da estação
  do snapshot de logística) e o painel desabilita a madeira nela;
  betume segue cabível até a base (`collectPitch`). Nenhuma regra,
  capacidade ou tempo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: recintos
  j/k 21–40 de `MODULE_ROWS` gerados do padrão exato do manifesto
  em `catalog-data.ts` (deltas sobem com pausa a cada seis linhas,
  par extra idem, âncora/grupo sequenciais — `MODULE_ROWS`
  reconstruído idêntico linha a linha ao anterior, conferido por
  diff, e `catalog.test.ts` cobra o decodificado contra os
  JSONs-fonte). Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena e libs externas, mesmo método antes/depois):
  293.308 -> 292.810 B (-498 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts`
  (`woodCapacity: 19` no jogo novo) e `work-panel.test.ts`
  (renderizando: 19 carregando desabilita a madeira e mantém o
  betume — vermelho confirmado antes nos dois); suíte da lane
  `src/game` + `src/ui` **326/326 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — beat alcançado não regride ao gastar alimento

- Resíduo fechado: os beats 7 (estoque) e 9 (última chamada)
  derivavam só de `foodDays`, que escambo, ajuda do vizinho e carro
  por troca gastam — aceitar ajuda com a provisão exatamente no
  mínimo de selagem regredia o beat 9 para 8, e trocar todo o
  alimento regredia o 7 para 1: a página do diário "desescrevia",
  verbetes do beat 7 relockavam na derivação e a stat
  `beats_concluidos` caía. Agora as três ações que gastam provisão
  registram o beat de alimento vigente em `state.maxBeat` antes de
  cobrar (`recordFoodBeat`, mesma régua de `beatOf`), `beatOf` lê o
  máximo entre derivado e registrado (teto 9) e a carga do save só
  aceita 7/9 com gasto de alimento que o explique (escambo do
  agricultor, ajuda respondida ou carro; 9 exige todos embarcados)
  — contador forjado não abre página nem stat. Nenhuma regra,
  custo ou definição de beat mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: recintos
  f/g, h/i e j/k 15–20 de `MODULE_ROWS` gerados por `pairRows`
  (dois grupos descendentes de pré-requisitos por linha), rampas
  c/d por `desc36` e prefixo dos bits das âncoras codificado em
  1 dígito — `MODULE_ROWS` e `ANCHOR_VALUES` reconstruídos
  idênticos (hash conferido antes/depois; `catalog.test.ts` cobra
  o decodificado contra os JSONs-fonte). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 292.810 -> 292.742 B (-68 líquidos já com
  a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: testes novos em `stock-achievements.test.ts` (ajuda no
  mínimo mantém beat 9 e stat 8; escambo de todo o alimento
  mantém beat 7 — vermelho confirmado antes nos dois; `maxBeat`
  forjado sem gasto não abre beat); suíte da lane `src/game` +
  `src/ui` **329/329 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — conquista alcançada não desabre ao gastar/fechar

- Resíduo fechado: `estoque_para_um_ano` e `porta_aberta` derivavam
  só do estado vigente — alcançar 370 dias de provisão e depois
  gastar alimento (ajuda do vizinho, escambo, carro por troca)
  fazia a conquista sumir da derivação, e abrir a porta e fechar de
  novo antes de selar idem: marco alcançado "desabria" no painel e
  na ponte. Agora o pico de provisão mora em `state.maxFoodDays`
  (registrado ao reunir alimento, receber do escambo e antes de
  cada gasto, pela mesma régua do beat de alimento) e a porta já
  aberta em `state.doorOpened` (qualquer transição real de
  `setDoorOpen`); `achievementUnlocks` lê o máximo entre vigente,
  selo e pico. A carga do save capa o pico pelo teto de provisão
  reconstruído mais o alimento que o escambo já entregou, a ajuda
  respondida e o custo do carro por troca, e só aceita
  `doorOpened` com o módulo da porta concluído — pico/flag
  forjados no save não abrem conquista. Nenhuma regra, custo ou
  definição de conquista mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: grupos PT
  de `i18n.ts` viraram linhas "chave|valor" separadas por "~"
  (mesmo formato do `EN_VALUES`; "#N" segue valor idêntico já
  declarado, objetivo/estação seguem vindo das tabelas do núcleo e
  `ShellStringKey` deriva do tipo `PtGroups`, que some no bundle)
  — `SHELL_STRINGS` reconstruído idêntico (hash SHA-256 do JSON
  conferido antes/depois, 603 chaves nos dois idiomas). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 292.742 -> 291.912 B (-830 líquidos
  já com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: testes novos em `stock-achievements.test.ts` (estoque do
  ano não desabre ao aceitar ajuda; porta aberta não desabre ao
  fechar de novo — vermelho confirmado antes nos dois; pico/flag
  forjados no save não abrem conquista e pico legítimo sobrevive
  ao serialize/deserialize); suíte da lane `src/game` + `src/ui`
  **332/332 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — estatística da ponte não regride ao trocar de slot

- Resíduo de integração fechado: as estatísticas enviadas à ponte
  desktop derivam do slot vigente, e o desktop grava `setStat` sem
  máximo — jogar num slot adiantado e abrir um slot novo na mesma
  sessão regredia o valor gravado na Steam. Agora
  `pushAchievementsToDesktop` guarda o pico já enviado por
  estatística na sessão (`statsSent` em `ArcaPage`, persistente
  entre trocas de slot): valor menor ou igual ao pico não é
  reenviado, e falha da ponte restaura o pico anterior para repetir
  no próximo push. Ressalva honesta: a guarda é da sessão; entre
  sessões, quem precisa aplicar máximo é o desktop (lane do
  Agente 4/coordenação) — nada de `desktop/**` foi tocado aqui.
  Nenhuma regra, definição de estatística ou conquista mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: sufixos de
  recusa repetidos do `i18n.ts` viraram marcadores no fim do valor
  (§/¶/†, expandidos na reconstrução PT/EN; `i18n.test.ts` trava
  os textos). Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena e libs externas, mesmo método antes/depois): 291.912 ->
  291.835 B (-77 líquidos já com a correção dentro; a correção
  sozinha custava +137 B). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (120 -> 0 -> 120
  envia só o primeiro 120; falha ao enviar 121 repete no push
  seguinte — vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **333/333 verdes** e `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — dias de obra param no selamento

- Resíduo fechado: `dias_de_obra` derivava do relógio vigente
  (`elapsedSeconds / 3600`), o mesmo relógio que o tick da cena segue
  avançando dentro da arca selada e no epílogo — a estatística era
  idêntica a `tempo_de_jogo_min / 60` e crescia sem obra nenhuma.
  Agora `sealArk` registra o relógio em `voyage.elapsedAtSeal` e
  `statsSnapshot` lê dele; `tempo_de_jogo_min` segue do relógio
  vigente. A carga do save capa o registro pelo relógio da partida
  (forjado acima dele não infla a estatística) e save antigo sem o
  campo congela no relógio da carga. Nenhuma regra ou definição de
  estatística mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra:
  `ANIMAL_ROWS` virou trechos "code:id,id,..." separados por "~"
  (mesmo code para ids seguidos; reconstrução dos 162 grupos
  idêntica, cobrada por `catalog.test.ts` contra os JSONs-fonte) e
  o teto do registro na carga reusa o alias `elapsed`. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 291.835 -> 291.820 B (-15 líquidos já
  com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `stock-achievements.test.ts` (selar com
  40.000 s e avançar o relógio 7.200 s na viagem mantém
  `dias_de_obra` em 11 com `tempo_de_jogo_min` em 786; registro
  sobrevive à carga e forjado capa no relógio — vermelho confirmado
  antes, 13 em vez de 11); suíte da lane `src/game` + `src/ui`
  **334/334 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — ração só com ronda cumprível

- Resíduo fechado: na terra seca (dia 370, Gn 8:14) a ronda já era
  só leitura (`canPerform` falso, tarefas desabilitadas, sem próxima
  vigília), mas o seletor de ração seguia editável na página
  (`inside && !defeat`) — sem ronda por vir não há consumo, e editar
  a ração prometia efeito no estoque que o núcleo não cumpre. Agora
  o handler da ração segue a mesma régua da ronda e da nota da
  página (`inside.canPerform`, que também cobre a derrota e some
  depois da saída); fora dela o seletor vira só leitura. Nenhuma
  regra, dia, capacidade ou passagem mudou; na viagem em curso,
  nada muda.
- Enxugamento compensatório, sem cortar conteúdo/regra: a régua
  `inside?.canPerform` (nota, ração e ronda) virou `canPerform` uma
  vez só na página. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  291.820 -> 291.813 B (-7 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (página passa
  o handler da ração só com `canPerform`, sem o guarda antigo —
  vermelho confirmado antes); suíte da lane `src/game` + `src/ui`
  **334/334 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — painel sem dado fecha sozinho

- Resíduo fechado: entrar na arca pelo painel de estoque zerava o
  resumo de estoque, mas o painel seguia aberto no estado — como o
  render exige o resumo, o jogo ficava pausado com painel invisível
  sobre a pausa, sem botão visível (só Esc/B fechava). O mesmo valia
  para derrota reunindo alimento (estoque) ou trabalhando (obra):
  o resumo some e a tela de derrota nunca abria atrás do painel
  invisível. Agora `panelDataGone` (PanelShell) declara o painel
  cujo dado acabou (estoque/obra/viagem) e a página fecha esse
  painel sozinha; painel com dado e painéis de leitura (códice,
  diário, planta, conquistas, créditos, configurações, ordens) não
  fecham por esta régua. Nenhuma regra, passagem ou resumo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: inputs
  rotulados (checkbox/range/busca) e botões da casca (menu/
  remapeamento) viraram helpers únicos no PanelShell, com os mesmos
  atributos (só a ordem de `disabled`/`aria-label` no botão de
  remapeamento trocou); abrir painel repetido título/pausa e
  `closePanel` reusados na página. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 291.813 -> 291.812 B (-1 líquido já com a correção
  dentro). Teto de 1.850.000 B não subido — confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (`panelDataGone` fecha
  estoque/obra/viagem sem dado, não fecha com dado nem painel de
  leitura, nem sem painel); suíte da lane `src/game` + `src/ui`
  **335/335 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — entregar mira além do foco do painel

- Resíduo fechado: o alvo de entrega do Noé saía só dos 10 módulos
  em foco do painel da obra (erguendo > pronto > recebendo >
  fantasma). Com 10 módulos prontos ocupando o foco, o botão
  "entregar" desabilitava e a ação recusava como material completo,
  mesmo havendo módulo recebendo material fora da lista e estoque
  para ele. Agora `summarizeWork` declara, na mesma ordem do foco
  mas sem o corte de 10, o primeiro módulo que recebe agora
  (`deliver`, falta algo e o estoque tem desse algo) e o primeiro
  aguardando material (`awaiting`, motivo da recusa sem estoque);
  snapshot e `applyPlayerWork` leem daí. Nenhuma regra, receita ou
  ordem de prioridade mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: a busca
  antiga limitada ao foco saiu da ponte, trabalhar mira o primeiro
  do foco (erguendo/pronto vêm antes de recebendo/fantasma; sem
  trabalhável, ele declara a recusa), disponível lê a tabela de
  prioridade e os acessos a `missing` desestruturam nos laços.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 291.812 -> 291.807 B
  (-5 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (10 berços prontos
  no foco, estoque de 4 madeiras: entrega mira `BERCO_10` e conclui
  — vermelho confirmado antes, alvo nulo); suíte da lane
  `src/game` + `src/ui` **336/336 verdes** e `tsc -b` global limpo
  (primeira corrida pegou edição paralela em `vite.config.ts`,
  lane do Agente 1; re-corrida assentada limpa).

## Agente 3 (equipe de 4) — recibo/recusa de painel não vaza de partida

- Resíduo fechado: erro/recibo dos painéis (ordens, estoque, obra,
  ronda/passagem da viagem) são texto já localizado guardado na
  página e nunca eram limpos em carga externa — trocar de slot,
  novo jogo ou continuar abria a partida nova com a recusa/recibo
  da anterior, e trocar o idioma mantinha o texto no idioma velho.
  Agora `clearFeedback` limpa os seis feedbacks na carga externa
  (`adoptGameplay` com `externalLoad`: slot, novo jogo, continuar,
  versão de save promovida) e na troca de idioma
  (`changeSettings`). Nenhuma regra, passagem ou resumo mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: handlers
  com recibo (reunir alimento, cumprir ronda) viraram
  `bridgeReceipt` único e o `bridge` sem recibo passou a ser a
  mesma régua com recibo vazio; baselines de áudio da carga externa
  zeram em laço. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  291.807 -> 291.792 B (-15 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (página limpa os
  seis feedbacks e chama a limpeza na carga externa e na troca de
  idioma — vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **337/337 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — porta/aviários acompanham o save adotado

- Resíduo fechado: trocar de slot no título e importar a versão de
  save escolhida adotavam o gameplay, mas porta/aviários seguiam os
  do save anterior — a cena atrás do título mostrava a porta errada
  e o próximo autosave gravava o valor velho no save importado. A
  abertura também nascia com porta fechada/aviários desligados,
  ignorando o save ativo. Agora `adoptSave` adota gameplay +
  porta/aviários numa régua só (versão escolhida, continuar e troca
  de slot; continuar já sincronizava) e o estado inicial nasce do
  save ativo. Nenhuma regra, passagem ou formato de save mudou.
- Enxugamento compensatório, sem cortar conteúdo/regra: os três
  caminhos de adoção repetiam carregar envelope + sincronizar
  porta/aviários e viraram `adoptSave` único; o save ativo inicial
  virou `initialSave` reusado por gameplay/porta/aviários. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 291.792 -> 291.781 B (-11 líquidos já
  com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (página adota
  porta/aviários nos três caminhos e nasce do save ativo —
  vermelho confirmado antes); suíte da lane `src/game` + `src/ui`
  **338/338 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — remapear vale ao fechar as configurações

- Resíduo fechado: a página lia os bindings efetivos só ao entrar
  no título/jogo — remapear nas configurações abertas do título ou
  da pausa e fechar o painel mantinha rodapé do título,
  voltar/pausar e botões de menu no binding velho até trocar de
  tela (na pausa, nem a troca acontecia sem retomar). Agora a
  leitura recarrega ao trocar de tela ou de painel, também na
  pausa. Nenhuma regra, binding ou formato mudou.
- Enxugamento compensatório, sem cortar conteúdo: dispensar o
  toast do códice (abrir e dispensar) virou `dismissToast` único.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 291.781 -> 291.762 B
  (-19 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **339/339 verdes** e
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — legenda/chamada/lira não vazam de partida

- Resíduo fechado: a limpeza de feedback da carga externa só cobria
  recibo/recusa de painel — legenda essencial, selo da lira/chamada
  e o cue de gesto da partida anterior seguiam vivos ao trocar de
  slot/novo jogo/continuar (continuar em segundos mostrava a legenda
  do evento anterior no jogo novo, e o avatar gesticulava a chamada
  velha). Agora `clearFeedback` também limpa `soundCaptions`, selos
  da lira/chamada e `sceneCalloutCue`; os três estados moram junto
  das legendas p/ a limpeza alcançá-los. Nenhuma regra, cue ou
  formato mudou; chamada com painel aberto segue gesticulando ao
  voltar (só a carga externa/troca de idioma limpa).
- Enxugamento compensatório, sem cortar conteúdo: leitura do estado
  mais recente do tick virou `latestGameplay` único (6 leituras) e
  carregamento concluído virou `loaded` (4 usos). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 291.762 -> 291.757 B (-5 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **340/340 verdes** e
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — pausa do toast não vaza p/ o próximo verbete

- Resíduo fechado: mouse/foco sobre o toast de verbete novo pausa o
  auto-dismiss (`held` boolean do componente). Dispensar pelo
  botão/teclado com o mouse ainda em cima some com o elemento sem
  mouseleave/blur: o boolean ficava preso e o próximo toast — que
  nasce sob o mouse parado, sem mouseenter novo — nunca sumia
  sozinho. Agora a pausa mora no id do verbete da frente
  (`heldId === currentId` em `CodexToast.tsx`); verbete novo só
  pausa com mouse/foco novo de verdade. Nenhuma regra, fila ou
  tempo de auto-dismiss mudou.
- Enxugamento compensatório, sem cortar conteúdo: verbete da frente
  uma vez só (`first` p/ id, pausa e render, sem `len(queue)`) e
  segurar/soltar num `hold` único. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 291.757 -> 291.744 B (-13 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `journalVoyageToast.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **341/341 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — pausar durante a lira não prende o selo

- Resíduo fechado: o timer que apaga o selo da lira morava no
  cleanup do efeito `[lyreMomentKey, screen]`. Pausar no meio do
  fragmento mudava a tela, o cleanup cancelava o timer e, ao
  retomar, o efeito via o mesmo momento e retornava sem rearmar —
  o selo de quem toca ficava preso na tela até a próxima lira rara
  ou carga externa. Agora o timer mora em ref, mesma régua da
  legenda da chamada, e a pausa não o cancela. Nenhuma regra,
  declaração ou duração mudou.
- Enxugamento compensatório, sem cortar conteúdo: armar o timer do
  selo (lira e chamada) virou `armSeal` único. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 291.744 -> 291.725 B (-19 líquidos já com
  a correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **342/342 verdes** e
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — ponte de controles serializada, recusa no idioma

- Resíduo fechado: as chamadas à ponte desktop de controles
  (ler/remapear/restaurar/câmera em `inputSettings.ts`) corriam em
  paralelo. Remapear e fechar as configurações em seguida faz a
  página reler os bindings ao fechar o painel — a leitura podia
  voltar com a vista anterior à gravação ainda pendente e nada relia
  depois: voltar/pausar/menu seguiam no binding velho jogando.
  Slider de câmera idem: respostas fora de ordem revertiam o valor
  arrastado. Agora toda chamada da ponte entra numa fila serializada
  única (`bridgeQueue`): leitura depois de gravação espera a
  gravação, e gravações aplicam na ordem em que foram pedidas.
  Colateral na mesma régua: a recusa de remapeamento (conflito/
  reservado) não recebia o idioma da página e saía em PT mesmo em
  EN; agora `bindingReasonLabel` recebe o `locale`.
- Enxugamento compensatório, sem cortar conteúdo: as quatro
  chamadas da ponte viraram `bridgeCall` único (método + sufixos de
  chave `remap.*`), rótulo de binding efetivo num lugar só
  (prompt/HUD/rodapé), pares voltar/pausar codificados
  `conjunto:ação` e `str` único no parse do binding. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 291.725 -> 291.710 B (-15 líquidos já
  com as correções dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: 2 testes novos em `inputSettings.test.ts` (vermelho
  confirmado antes nos dois: leitura disparava durante a gravação
  pendente; recusa em EN saía em PT); suíte da lane `src/game` +
  `src/ui` **344/344 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — falha da ponte de conquistas repete sozinha

- Resíduo fechado: conquista/stat cuja chamada à ponte desktop
  falhava só repetia no próximo push, e a página só empurra quando
  a assinatura (conquistas+stats) muda — jogador parado ou pausado
  não gera push novo, então a conquista ficava por enviar até algo
  mudar no estado. Agora a falha agenda a própria repetição em
  `pushAchievementsToDesktop` (5 s, teto de 3 tentativas, só o item
  que falhou; pico mais novo já enviado cobre stat antiga, e
  conquista já marcada não repete). Método ausente na ponte não
  marca mais como enviado, e lançamento síncrono da ponte conta
  como a mesma falha da rejeição. Nenhuma regra ou definição mudou.
- Enxugamento compensatório, sem cortar conteúdo: `translator`
  ganhou prefixo opcional tipado (`translator(locale, "codex.")`
  guarda só o sufixo de cada chave, tipo fechado na união) e os
  painéis de prefixo dominante (conquistas, planta, códice,
  embarque, remapeamento, diário, escolha de save, estoque,
  viagem, obra, título e configurações) passaram a guardar só o
  sufixo — mesma string final. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 291.710 -> 291.173 B (-537 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: sem push novo, nenhuma repetição); suíte da
  lane `src/game` + `src/ui` **345/345 verdes** e `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — gesto no menu não desfaz suspensão do áudio

- Resíduo fechado: o listener de gesto da página chama `unlock()` em
  todo pointerdown/keydown, e o motor retomava o contexto sempre —
  clicar/teclar no título ou no menu de pausa acordava o som que a
  pausa tinha suspendido (resto de lira/chamada agendado voltava a
  soar na pausa; no título, o contexto nascia rodando). Agora o motor
  guarda a intenção de suspensão: `suspend()` registra mesmo antes
  de o contexto existir, `unlock()` cria o grafo mas não acorda com
  suspensão vigente (master em zero, contexto suspenso) e mexer no
  slider de volume suspenso não levanta o master. Só `resume()`
  (entrar/retomar) acorda. Nenhuma regra, bus ou duração mudou.
- Enxugamento compensatório, sem cortar conteúdo: acordar
  (unlock/resume) virou `wake` único, `runningBus` lê o getter
  `running`, o ramo imediato morto de `applyAmbience` (só era chamado
  com crossfade) saiu, a fonte de ruído do ambiente reusa
  `noiseSource` e envelope/rampa guardam o parâmetro uma vez só.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 291.173 -> 291.157 B
  (-16 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `audioEngine.test.ts` (vermelho confirmado
  antes: gesto no título/pausa voltava o contexto a "running");
  suíte da lane `src/game` + `src/ui` **346/346 verdes** e
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — jogador só de controle não fica mudo

- Resíduo fechado: o AudioContext só nascia no gesto de unlock da
  página (pointerdown/keydown). Quem joga só no controle/Deck não
  dispara nenhum dos dois — confirmar no menu é clique sintético da
  navegação por gamepad — e entrar no jogo chamava `resume()`, que
  era no-op sem contexto: partida inteira muda, só legenda. Agora
  `resume()` limpa a intenção de suspensão e chama `unlock()`, que
  cria o grafo se ele ainda não existe e acorda; na web sem ativação
  do usuário o contexto nasce suspenso e o primeiro gesto acorda,
  como antes. Nenhuma regra, bus ou duração mudou.
- Enxugamento compensatório, sem cortar conteúdo: `resume()` virou
  limpar a flag + `unlock()` (o ramo contexto-existente já era o
  mesmo acordar) e `wake()`, que ficou com um chamador só, entrou
  inline no unlock. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  291.157 -> 291.127 B (-30 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `audioEngine.test.ts` (vermelho confirmado
  antes: resume sem gesto não criava contexto); suíte da lane
  `src/game` + `src/ui` **347/347 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — sair da página fecha o motor de áudio

- Resíduo fechado: `dispose()` existia no motor mas ninguém chamava —
  sair de /arca (voltar ao laboratório) deixava o AudioContext aberto
  e os loops de ambiente tocando na outra rota, sem dono para
  suspender. Agora o cleanup do efeito de unlock em `ArcaPage.tsx`
  chama `audioEngine.current?.dispose()` no unmount; na remontagem
  (StrictMode) resume/setAmbience recriam o grafo, pois volumes e cena
  de ambiente seguem registrados no motor. Nenhuma regra, bus ou
  duração mudou.
- Enxugamento compensatório, sem cortar conteúdo: `engine()` virou
  expressão única (`??=` devolve o motor), a rampa do master no
  unlock saiu dos dois ramos para uma chamada só e o guard redundante
  de `rampMaster` (chamadores já garantem contexto/master) saiu.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 291.127 -> 291.107 B
  (-20 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido — confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: página sem dispose); suíte da lane `src/game` + `src/ui`
  **348/348 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — captura de mouse sem menu de contexto

- Resíduo fechado: clique direito/meio são bindings válidos
  (`MouseRight`/`MouseMiddle`), mas o `mousedown` da captura no
  painel de remapeamento não chamava `preventDefault` — remapear
  para o clique direito abria o menu de contexto do navegador por
  cima do painel e o clique do meio disparava autoscroll. Agora a
  captura previne o padrão e segura o `contextmenu` enquanto dura.
  Nenhum binding, validação ou formato mudou.
- Enxugamento compensatório, sem cortar conteúdo: desfecho da ponte
  (vista/erro) num `applyOutcome` único, flag de captura uma vez só,
  nome da ação uma vez por linha e tabelas da câmera guardando só a
  chave (rótulo é `remap.<chave>`, via tradutor com prefixo; o
  tradutor sem prefixo saiu do painel). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 291.107 -> 290.965 B (-142 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `inputSettings.test.ts` (vermelho confirmado
  antes: captura sem `preventDefault`/`contextmenu`); suíte da lane
  `src/game` + `src/ui` **349/349 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — slot vazio selecionado persiste

- Resíduo fechado: selecionar um slot ainda vazio no título gravava
  `activeSlotId`, mas `parseSaveSlots` só aceitava ativo com save
  presente — reabrir voltava sozinho para o primeiro slot com save,
  e um novo jogo nasceria no slot errado. Agora slot ativo vazio
  válido (`slot-1`..`slot-3`) é seleção legítima e persiste; só id
  fora desse conjunto cai no primeiro save, como antes. Nenhum
  formato, slot ou regra mudou.
- Enxugamento compensatório, sem cortar conteúdo: a validade do
  ativo é conferida no laço que já varre os três índices (o
  `some(...)` sobre os saves saiu, com o import). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 290.965 -> 290.931 B (-34 líquidos já com
  a correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: asserções novas em `gameState.test.ts` (vermelho confirmado
  antes: reabrir voltava para `slot-1` em vez de manter o `slot-3`
  vazio selecionado); suíte da lane `src/game` + `src/ui`
  **349/349 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — erro de loading não fecha a tela

- Resíduo fechado: item que falha dá `itemError` + `itemEnd`, então
  quando os demais GLBs terminam o `DefaultLoadingManager` dispara
  `onLoad` mesmo com erro — e o tracker marcava `done`/100%. A página
  escondia a tela de loading e, com ela, o botão "tentar de novo":
  título sobre a cena quebrada, sem retry alcançável (nem no
  controle). Agora `onLoad` com `errorUrl` não fecha: a tela fica,
  com o erro nomeado e o retry focável. Nenhum progresso, item ou
  regra mudou.
- Enxugamento compensatório, sem cortar conteúdo: callbacks
  anteriores viraram spread do manager e `onStart`/`onProgress`
  (mesmo corpo) viraram um `item` único. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena e libs externas, mesmo método
  antes/depois): 290.931 -> 290.854 B (-77 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `loading.test.ts` (vermelho confirmado antes:
  `done: true` depois do erro); suíte da lane `src/game` + `src/ui`
  **350/350 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — voltar ao título desliga o autosave

- Resíduo fechado: `enteredGame` ligava ao continuar/novo jogo e
  nunca desligava. De volta ao título (pausa/fim/derrota), selecionar
  um slot vazio adotava porta/aviários dele e o efeito de autosave
  gravava um save novo no slot só pela seleção — slot vazio deixava
  de ser vazio sem o jogador começar partida nele. Agora `goTitle`
  grava o progresso (`flushConstruction`) e desliga a guarda;
  continuar/novo jogo religam ao entrar, como antes. Nenhum formato,
  slot ou regra mudou.
- Enxugamento compensatório, sem cortar conteúdo: `catch` que só
  reafirmava `imported = false` saiu, `!!len(...)` em condição virou
  `len(...)`, guardas de cue essencial/aves/lira/atenção e de
  painel-sem-dado/autosave/Start do controle viraram condição única
  ou expressão equivalente. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  290.854 -> 290.849 B (-5 líquidos já com a correção dentro). Teto
  de 1.850.000 B não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: `goTitle` sem desligar `enteredGame`); suíte da lane
  `src/game` + `src/ui` **351/351 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — menu/captura seguem o controle standard

- Resíduo fechado: a cena já preferia o gamepad `standard` (volante/
  manche conectado antes não rouba os controles), mas a navegação de
  menu e a captura de remapeamento liam o primeiro dispositivo
  conectado — com um periférico sem esse mapping na frente, o menu
  ouvia os eixos/botões dele e apertar o controle de verdade na
  captura nunca virava binding. Agora `pickGamepad` em
  `src/ui/gamepad.ts` é a régua única (standard vence; sem standard,
  o primeiro conectado) e os dois pontos leem dela. Nenhum binding,
  botão ou regra mudou.
- Enxugamento compensatório, sem cortar conteúdo: esquerda/direita
  do menu viraram um ramo só, o aviso input/change do range virou
  laço, eixos desestruturam e `NO_INPUT` não é mais copiado onde
  ninguém muta. Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena e libs externas, mesmo método antes/depois): 290.849 ->
  290.843 B (-6 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `gamepad.test.ts` (vermelho confirmado antes:
  `pickGamepad` inexistente); suíte da lane `src/game` + `src/ui`
  **352/352 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — voltar no remapeamento volta um nível

- Resíduo fechado: o remapeamento é um nível dentro das
  configurações (o botão Voltar dele retorna ao painel), mas o
  estado morava no `SettingsPanel` — Esc/B (voltar efetivo,
  `goBack` da página) não o enxergava e fechava as configurações
  inteiras, pulando o nível. Agora `remapOpen` mora na `ArcaPage`:
  `goBack` fecha o remapeamento antes do painel e `closePanel`
  reseta, p/ a próxima abertura nascer nas configurações. Nenhum
  binding, painel ou regra mudou.
- Enxugamento compensatório, sem cortar conteúdo: campo das
  configurações num `patch` único (checkbox/range/select/bus geral),
  rótulo `settings.<nome>` é o próprio tradutor com prefixo, notas
  das configurações num `noteSpan` único e abertura dos cinco
  painéis repetidos título/pausa via `map(openPanel)`. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 290.843 -> 290.776 B (-67 líquidos já
  com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: `goBack` sem enxergar `remapOpen`); suíte da lane
  `src/game` + `src/ui` **353/353 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — voltar cancela confirmação antes do nível pai

- Resíduo fechado: confirmar novo jogo (título) e confirmar versão
  de save são níveis com botão Voltar próprio, mas o estado morava
  nos componentes — Esc/B no título era no-op com a confirmação
  aberta e na escolha de save dispensava o painel inteiro, inclusive
  ocupado resolvendo, quando os botões estão desabilitados. O estado
  sobe p/ a página, como o remapeamento: `goBack` cancela a
  confirmação antes do nível pai e, ocupado, não dispensa a escolha;
  entrar no jogo e resolver/dispensar resetam. Nenhuma regra, slot
  ou formato mudou.
- Enxugamento compensatório, sem cortar conteúdo: título do
  PanelShell sem prefixo é o próprio rótulo (códice/diário não
  declaram os dois), ranges das configurações num helper só, par
  tt/tp dos painéis num `translators` único e locale/fechar da
  página num spread só. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  290.776 -> 290.769 B (-7 líquidos já com a correção dentro). Teto
  de 1.850.000 B não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: `goBack` sem enxergar as confirmações); suíte da lane
  `src/game` + `src/ui` **354/354 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — detalhe do códice segue a lista filtrada

- Resíduo fechado: o detalhe do códice derivava de todas as
  entradas, não da lista visível — abrir um verbete e buscar/filtrar
  outra coisa tirava o verbete da lista (nenhum item ativo), mas o
  detalhe dele seguia aberto ao lado, leitura órfã sem caminho na
  lista. Como no diário, o selecionado sai da lista filtrada; limpar
  a busca traz o detalhe de volta, sem perder a seleção. Nenhum
  verbete, desbloqueio ou regra mudou.
- Enxugamento compensatório, sem cortar conteúdo: detalhe em
  ternário único (sem repetir `selected &&` por ramo) e
  `selectedUnlocked` como `selected && unlocked.has(...)`. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena e libs externas,
  mesmo método antes/depois): 290.769 -> 290.754 B (-15 líquidos já
  com a correção dentro). Teto de 1.850.000 B não subido —
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: detalhe derivando de `entries`); suíte da lane `src/game` +
  `src/ui` **355/355 verdes** e `tsc -b` global limpo na re-corrida
  assentada (a primeira pegou edição paralela em outra lane).

## Agente 3 (equipe de 4) — voltar fecha o painel visível antes da escolha de save

- Resíduo fechado: a inspeção de conflito de save chega assíncrona
  na abertura — abrir um painel antes dela voltar deixava a escolha
  de versão renderizada atrás do painel (DOM anterior, mesma
  camada). O `goBack` tratava a escolha antes do painel: Esc/B
  dispensava o que estava escondido, ou era no-op com a escolha
  escondida ocupada resolvendo, e o painel visível seguia aberto.
  Agora o painel fecha primeiro; a escolha (ocupado/confirmação/
  dispensa) é o nível seguinte, na mesma régua de antes. Nenhuma
  regra, slot ou formato mudou.
- Enxugamento compensatório, sem cortar conteúdo: o ramo próprio
  dos créditos no `goBack` saiu — painel aberto já fecha pelo ramo
  geral (a tela de fim nem abre com painel aberto). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 290.754 -> 290.743 B (-11 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: painel fechando depois da escolha ocupada); suíte da lane
  `src/game` + `src/ui` **356/356 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — erro/aviso da escolha de save seguem o idioma vigente

- Resíduo fechado: erro/aviso da escolha de versão de save eram
  texto já localizado guardado na página — a inspeção de conflito
  chega assíncrona e pode nascer atrás das configurações; trocar o
  idioma ali e fechar o painel mostrava a escolha no idioma
  anterior, enquanto o resto do painel deriva do locale no render.
  Como o selo da lira/chamada, o estado guarda a chave
  (`ShellStringKey`) e o texto nasce no render, no idioma vigente;
  `loadSaveInspections` devolve a chave do erro, sem locale.
  Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório, sem cortar conteúdo: setters guardam
  a chave (sem `tt(...)` em cada um), `locale` saiu das chamadas de
  inspeção e das dependências da resolução; o render localiza uma
  vez por campo. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena e libs externas, mesmo método antes/depois):
  290.743 -> 290.735 B (-8 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: estado guardando texto localizado) e expectativa do erro
  de inspeção atualizada p/ a chave em
  `saveChoiceAchievements.test.ts`; suíte da lane `src/game` +
  `src/ui` **357/357 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — Esc cancela renomear slot sem gravar

- Resíduo fechado: renomear slot grava no blur e Enter só tira o
  foco. Esc não tinha ramo próprio: caía no voltar da página (no
  título, no-op ou cancelar a confirmação de novo jogo atrás) e o
  rascunho seguia vivo — o blur seguinte gravava o nome que o
  jogador tentou cancelar. Esc restaura o nome salvo no campo,
  tira o foco e não sobe p/ o voltar da página; o blur lê o valor
  restaurado, então nada muda no save. Nenhum slot, nome ou
  formato mudou.
- Enxugamento compensatório, sem cortar conteúdo: classe
  condicional dos painéis/HUD num `cls` único no PanelShell
  (categoria/verbete, slot, aba da planta, tarefa da ronda,
  conquista, legenda, objetivo, cartão e casca da página, DOM
  idêntico), abridores repetidos título/pausa num `menuOpeners`
  só e o sufixo ". Nada foi alterado." do remapeamento PT no
  marcador ¶ que o EN já usava (texto reconstruído idêntico).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena e libs
  externas, mesmo método antes/depois): 290.735 -> 290.709 B
  (-26 líquidos já com a correção dentro). Teto de 1.850.000 B
  não subido — confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: sem ramo de Escape no renomear); suíte da
  lane `src/game` + `src/ui` **358/358 verdes** e `tsc -b`
  global limpo.

## Agente 3 (equipe de 4) — captura de teclado/mouse expira como a de gamepad

- Resíduo fechado: a captura de remapeamento por gamepad expirava
  em 10 s sem apertar nada, mas a de teclado/mouse não tinha saída
  sem gravar — quem joga só no controle/Deck e abria a captura de
  teclado ficava preso (navegação por gamepad suspensa durante a
  captura, Esc inexistente e clicar em Voltar virava binding
  MouseLeft). Agora as duas capturas compartilham o mesmo prazo
  (`CAPTURE_MS`) e expirar cancela sem aplicar nada; Esc/clique/
  tecla seguem como antes. Nenhum binding, validação ou formato
  mudou.
- Enxugamento compensatório, sem cortar conteúdo: `finishCapture`
  sem async (chamadores perdem o `void`), desfecho da ponte num
  `settle` único (desvincular/restaurar/câmera), `startCapture` por
  argumentos, Esc do teclado num ternário só e dispositivo da
  captura lido uma vez (`captureDevice`). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena e libs externas, mesmo
  método antes/depois): 290.709 -> 290.669 B (-40 líquidos já com
  a correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `inputSettings.test.ts` (vermelho confirmado
  antes: captura de teclado sem `setTimeout`); suíte da lane
  `src/game` + `src/ui` **359/359 verdes** e `tsc -b` global limpo.

## Agente 3 (equipe de 4) — dificuldade do novo jogo sobrevive a painel do título

- Resíduo fechado: confirmar novo jogo mora na página
  (`confirmingNew`), mas a dificuldade escolhida morava no
  `TitleScreen`. Abrir configurações/códice/diário do título
  desmonta a tela; ao fechar o painel, a confirmação voltava aberta
  com o modo resetado p/ história — confirmar criava o jogo no modo
  errado, sem aviso. A escolha mora junto da confirmação, na
  página; entrar no jogo (continuar/novo jogo/retomar) volta ao
  padrão história aprovado. Nenhum modo, slot ou regra mudou.
- Enxugamento compensatório, sem cortar conteúdo: tabela dos
  ajudantes (`HELPER_DISPLAY`) pelo `rowMap` compartilhado e recusa
  da ronda/passagem da viagem num `insideError` único (DOM
  idêntico). Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena e libs externas, mesmo método antes/depois):
  290.669 -> 290.662 B (-7 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido — confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: dificuldade como estado local do título); suíte da lane
  `src/game` + `src/ui` **360/360 verdes** e `tsc -b` global limpo
  na re-corrida assentada (a primeira pegou edição paralela em
  outra lane).

## Agente 3 (equipe de 4) — legenda/selo de ação de painel aparecem na pausa

- Resíduo fechado: ação da ponte (ordem/estoque/obra/ronda/
  passagem) só existe em painel aberto a partir da pausa. A
  chamada de confirmação/esforço/trabalho e a legenda essencial
  (ex.: selagem ao entrar pelo painel de estoque) nasciam com a
  tela pausada, mas selo da lira/chamada e legendas essenciais só
  renderizavam jogando — o timer expirava dentro do painel e o
  evento nunca aparecia (o som já era recusado pelo motor
  suspenso; só o gesto sobrevivia p/ a volta). Agora selo e
  legendas renderizam fora do título, também na pausa, acima do
  painel; o som segue suspenso na pausa, como o ambiente, e o
  gesto segue valendo ao voltar. Nenhuma regra, cue ou duração
  mudou.
- Enxugamento compensatório sem cortar conteúdo: pausar num
  `pauseGame` único (guarda do Deck foco/controle, voltar e botão
  do HUD) e `notTitle` reusado no modo construção. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena/libs externas, mesmo
  método antes/depois): 290.662 -> 290.654 B (-8 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido; confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: selo/legenda com gate só jogando); suíte da
  lane `src/game` + `src/ui` **361/361 verdes**; `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — toast do códice não vaza p/ outra partida

- Resíduo fechado: a fila de toast de verbete novo é feedback da
  partida vigente, mas a carga externa não a limpava — desbloquear,
  voltar ao título e trocar de slot/começar outra partida mantinha
  o toast enfileirado p/ aparecer no jogo novo (e abrir o códice
  dele). `adoptGameplay` com carga externa limpa a fila, junto da
  limpeza de feedback; trocar o idioma não limpa, pois o toast
  renderiza no idioma vigente. A fila mora junto das legendas/selos.
  Nenhum verbete, desbloqueio ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: nomes dos painéis
  numa lista só (`PanelShell`), slot ativo desestruturado uma vez só
  e cadências de sincronia/persistência em atribuição encadeada.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 290.654 -> 290.634 B
  (-20 líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: carga externa sem limpar a fila); suíte da lane
  `src/game` + `src/ui` **362/362 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — ordens fecham sozinhas ao derrotar

- Resíduo fechado: escambo/transporte do painel de ordens avançam o
  relógio — no modo padrão, a ação pode estourar o prazo e derrotar
  com o painel aberto. Estoque/obra já fechavam sozinhos (dado null
  no mapa do fechamento automático); ordens não tinham dado no mapa,
  então o painel seguia aberto oferecendo ajuda/ordens que o núcleo
  já recusa, com a derrota escondida atrás dele. A disponibilidade
  das ordens (`ordersAvailable`, mesma régua do item da pausa: sem
  viagem, sem derrota, campanha não concluída) entra no mapa e o
  painel fecha sozinho; nenhuma regra, ordem ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: disponibilidade
  das ordens numa constante só (item da pausa + fechamento), legenda
  essencial ligada numa constante só (`showCaptions`: som, chamada e
  render), nome do ajudante uma vez só nas ordens e classe
  `game-hud-label` numa constante da casca (`HUD_LABEL`, DOM
  idêntico). Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena/libs externas, mesmo método antes/depois): 290.634 ->
  290.626 B (-8 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: ordens fora do mapa de fechamento); suíte da lane
  `src/game` + `src/ui` **363/363 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — confirmar do controle clica no botão focado

- Resíduo fechado: jogando sem painel, a página passa
  `onConfirmInGame` (no-op p/ não duplicar o Interact da cena) e o
  confirmar do gamepad chamava ele antes de olhar o foco. Fim de
  arco/derrota nascem exatamente jogando sem painel, com botão
  focado (`autoFocus`) — o A não escolhia modo livre/créditos/
  título; idem botão do HUD/toast focado pelo d-pad. Agora botão/
  link focado de propósito clica primeiro; input/select só foca
  (teclado virtual do Deck); sem alvo focável, o confirmar segue
  p/ o gameplay (Interact, sem duplicar) ou entra no primeiro
  focável do menu. Nenhum binding, regra ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: subir/descer do
  d-pad num ramo só, leitura do gamepad sem variável intermediária,
  foco seguinte e ajuste de range sem constantes intermediárias e
  guarda input/select numa negação só. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena/libs externas, mesmo método
  antes/depois): 290.626 -> 290.619 B (-7 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido — confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `gamepad.test.ts` (vermelho confirmado
  antes: confirmar chamava `onConfirmInGame` antes do clique);
  suíte da lane `src/game` + `src/ui` **364/364 verdes**; `tsc -b`
  global limpo.

## Agente 3 (equipe de 4) — ação que encerra a campanha fecha o painel

- Resíduo fechado: a aliança (passagem) e a derrota por fome (ronda)
  nascem dentro do painel da viagem, cujo dado não some no fim —
  `voyage` segue existindo como histórico, então o fechamento
  automático por dado não disparava e o painel ficava aberto, só
  leitura, com a tela de fim/derrota escondida atrás dele
  (`panelOpen` a bloqueia). Estoque/obra/ordens já fechavam ao
  encerrar; agora a ação da ponte que tira o jogo de "em andamento"
  (`status !== PLAYING`) fecha o painel vigente. É a transição que
  fecha — reabrir a viagem depois como histórico (modo livre) segue
  valendo. Nenhuma regra, passagem ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: pausa, HUD e tela
  de fim só usam chaves de um prefixo cada (`pause.`/`hud.`/`end.`),
  então o tradutor leva o prefixo e as chaves guardam só o sufixo
  (texto e DOM idênticos). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  290.619 -> 290.598 B (-21 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: ponte sem fechar o painel ao encerrar); suíte da lane
  `src/game` + `src/ui` **365/365 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — dispensar aviso de controle pelo gamepad

- Resíduo fechado: o aviso de controle desconectado sobrevive à
  retomada até reconectar ou o jogador dispensar, mas o botão de
  dispensar mora fora do HUD/painéis (`.controller-warning`, na
  página) e não estava nos escopos focáveis da navegação por
  gamepad — o d-pad nunca o alcançava e quem segue só no controle
  não dispensava o aviso. O escopo entra no `FOCUSABLE_SELECTOR`;
  nenhum aviso, pausa ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: contagem dos
  focáveis uma vez só no `moveFocus`, alvo do confirmar sem guarda
  repetida, input/select pelo `tagName` e ações do repeater num
  `forEach` só. Entrada isolada `ArcaPage` (esbuild bundle+minify,
  cena/libs externas, mesmo método antes/depois): 290.598 ->
  290.577 B (-21 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: escopo novo travado em `gamepad.test.ts` (vermelho
  confirmado antes: seletor sem `.controller-warning button`);
  suíte da lane `src/game` + `src/ui` **365/365 verdes**; `tsc -b`
  global limpo.

## Agente 3 (equipe de 4) — aviso de controle fora de trás do overlay

- Resíduo fechado: o aviso de controle desconectado renderizava só
  por `playing` — com a escolha de save (painel assíncrono sobre o
  gameplay) ou a tela de fim/derrota abertas, ele nascia atrás do
  overlay (borrado, sem clique), mas o botão de dispensar seguia
  no seletor focável do gamepad e o d-pad focava o que não se via.
  Agora segue a régua do HUD/toast (`hudOpen`: jogando, sem painel
  nem fim); o aviso sobrevive ao overlay e volta ao fechar, até
  reconectar ou o jogador dispensar. Nenhum aviso, pausa ou regra
  mudou.
- Enxugamento compensatório sem cortar conteúdo: motivo da pausa
  automática num ternário só (null fora dele, texto idêntico).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 290.577 -> 290.560 B
  (-17 líquidos já com a correção dentro). Teto de 1.850.000 B
  não subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: aviso só por `playing`); suíte da lane
  `src/game` + `src/ui` **366/366 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — escolha de save fora de trás de painel/loading

- Resíduo fechado: a inspeção de conflito de save chega assíncrona e
  pode voltar com um painel já aberto ou ainda no loading (z-index
  acima do overlay). A escolha renderizava atrás dos dois — borrada,
  sem clique — mas os botões seguiam no seletor focável do gamepad
  (`.game-overlay`), e o d-pad focava/confirmava o que não se via,
  inclusive promover uma versão por trás do painel. Agora só
  renderiza com o loading concluído e sem painel por cima
  (`loaded && !panel && saveChoiceOpen`); o estado
  (confirmação/ocupado/erro/aviso) mora na página, então ela volta
  ao fechar o painel, como o aviso de controle. Nenhuma regra,
  slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: dia/atenção do
  estado essencial desestruturados uma vez só (chave essencial,
  lira e aviso de atenção leem os locais). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena/libs externas, mesmo
  método antes/depois): 290.560 -> 290.519 B (-41 líquidos já com
  a correção dentro). Teto de 1.850.000 B não subido; confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho confirmado
  antes: escolha só por `saveChoiceOpen`); suíte da lane
  `src/game` + `src/ui` **367/367 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — toast do códice fora da tela de título

- Resíduo fechado: desbloquear um verbete, pausar e voltar ao
  título mantinha o toast da partida sobre o menu (renderizava só
  por loaded/sem painel/sem fim): o timer expirava no título e os
  botões competiam com o menu no seletor focável do gamepad. Agora
  segue a régua das legendas (`notTitle`); a fila mora na página e
  o toast volta ao continuar, com o timer parado enquanto
  desmontado. Nenhum verbete, desbloqueio ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: inicializadores
  preguiçosos do `useState` sem wrapper (`loadSettings`/
  `loadSaveSlots` direto, mesma semântica) e título pela negação
  do `notTitle` já calculado. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  290.519 -> 290.506 B (-13 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: toast sem `notTitle`); suíte da lane
  `src/game` + `src/ui` **368/368 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — toast do códice fora do menu de pausa

- Resíduo fechado: desbloquear um verbete e pausar mantinha o
  toast da partida sobre o menu de pausa (renderizava fora do
  título, sem painel/sem fim): o timer expirava na pausa e os
  botões competiam com o menu no seletor focável do gamepad.
  Agora segue a régua do HUD/aviso de controle (`hudOpen`:
  jogando, sem painel nem fim); a fila mora na página e o toast
  volta ao retomar, com o timer parado enquanto desmontado.
  Nenhum verbete, desbloqueio ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: a condição do
  toast reusa o `hudOpen` já calculado em vez de repetir
  título/painel/fim. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  290.506 -> 290.497 B (-9 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste atualizado em `gameplayBridge.test.ts` (vermelho
  confirmado antes: toast sem `hudOpen`); suíte da lane
  `src/game` + `src/ui` **368/368 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — confirmação de versão foca o voltar

- Resíduo fechado: a confirmação em dois passos da escolha de
  versão de save nascia com o foco (`autoFocus`) no botão que
  promove a versão — Enter segurado (o repeat clica de novo) ou
  A apertado duas vezes no controle promovia sem ler o aviso, e
  os dois passos viravam um. Agora o foco nasce no Voltar
  (padrão seguro, como Esc/B já fazia); promover exige mover o
  foco de propósito. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: data/tamanho
  do candidato inline na linha do cabeçalho, sem constantes
  intermediárias. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  290.497 -> 290.489 B (-8 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: foco no promover); suíte da lane
  `src/game` + `src/ui` **369/369 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — confirmação de novo jogo foca o voltar

- Resíduo fechado: abrir a confirmação de novo jogo desmonta o
  botão "Novo jogo" focado e o foco caía no corpo — teclado e
  controle perdiam o lugar e o primeiro focável ao reentrar era o
  Continuar, não a confirmação aberta, que sobrescreve o slot.
  Como na escolha de versão de save, o foco nasce no Voltar
  (padrão seguro, como Esc/B); confirmar exige mover o foco de
  propósito. Nenhum modo, slot ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: chaves
  `difficulty.*` do título num tradutor com prefixo uma vez só e
  bus de áudio desestruturado no map das configurações, DOM e
  texto idênticos. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, cena/libs externas, mesmo método antes/depois):
  290.489 -> 290.486 B (-3 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: confirmação sem foco no voltar); suíte da
  lane `src/game` + `src/ui` **370/370 verdes**; `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — título nasce com foco na ação primária

- Resíduo fechado: pausa (retomar), fim/derrota e erro de loading
  já nasciam com `autoFocus` no primário; o título era a exceção —
  foco no corpo e o primeiro focável do d-pad/Tab era o slot 1,
  então baixo+A trocava de slot (adotando outro save) em vez de
  continuar. Com save, o foco nasce no Continuar (fora da
  confirmação, cujo Voltar já foca); sem save, no Novo jogo — que
  também recebe o foco de volta ao cancelar a confirmação (Voltar
  ou Esc/B), em vez de o foco cair no corpo na remontagem.
  Nenhum modo, slot ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: tradutor com
  prefixo `orders.` no painel de ordens e no rótulo de carga,
  número formatado uma vez só no estoque, rótulo de status e aba
  de pavimento desestruturados na planta, percentual/rótulo uma
  vez só no loading, `persistRef` no padrão dos outros refs da
  página e estado do tick lido uma vez só na porta. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena/libs externas,
  mesmo método antes/depois): 290.486 -> 290.477 B (-9 líquidos
  já com a correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: título sem foco primário); suíte da lane
  `src/game` + `src/ui` **371/371 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — escolha de save nasce no decidir depois

- Resíduo fechado: a inspeção de conflito chega assíncrona e
  desmonta título/pausa/HUD — a escolha de versão nascia sem
  foco e o primeiro d-pad/Tab caía no candidato (promover
  versão), não no padrão seguro. Agora o foco nasce no
  "decidir depois" (fora da confirmação, cujo Voltar já foca
  ao remontar atrás de painel); cancelar a confirmação
  devolve o foco ao candidato escolhido, em vez de cair no
  corpo na remontagem. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: tradutores
  com prefixo uma vez só no toast do códice (`codexToast.`),
  no loading (`loading.`), na viagem (`voyage.`) e nas
  seções de sociedade/transporte das ordens (`helpOffer.`/
  `trade.`/`transport.`), texto e DOM idênticos. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 290.477 -> 290.442 B
  (-35 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: escolha sem foco no decidir depois);
  suíte da lane `src/game` + `src/ui` **372/372 verdes**;
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — fechar o remapeamento devolve o foco ao Controles

- Resíduo fechado: o remapeamento é nível dentro das
  configurações — abrir desmonta o botão Controles focado e
  fechar remontava as configurações com o foco no Voltar
  (autoFocus da casca); quem navega só no controle perdia o
  lugar e um A a mais fechava as configurações. Como no
  título/escolha de save, abrir arma o retorno (`returned`,
  estado nas configurações, que não desmontam): Controles
  recebe o foco de volta ao fechar e o Voltar só foca na
  abertura inicial das configurações. Nenhum binding,
  validação ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo:
  `translators` aceita vários prefixos (chave inteira + um
  tradutor por prefixo, tipo fechado por prefixo) e ordens
  (ajuda/escambo/transporte), viagem, título/dificuldade,
  derrota e créditos leem os seus numa chamada só; as linhas
  teclado/gamepad do remapeamento viraram tabela por
  dispositivo, mesma ordem e DOM (presença do teclado é
  string não vazia; a do gamepad aceita botão 0). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 290.442 -> 290.293 B
  (-149 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: fechar o remapeamento sem devolver o
  foco ao Controles); suíte da lane `src/game` + `src/ui`
  **373/373 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — fechar painel devolve o foco ao item do título/pausa

- Resíduo fechado: abrir painel do título/pausa desmonta o menu
  focado e fechar remontava com o foco no Continuar/Retomar
  (autoFocus do primário) — quem navega só no controle perdia o
  lugar e um A a mais continuava/retomava. Como no
  remapeamento, abrir arma o retorno na página (`returnedPanel`,
  o menu desmonta): o item que abriu recebe o foco de volta e o
  primário (Continuar/Novo jogo/Retomar) só foca sem retorno; na
  confirmação de novo jogo quem foca segue sendo o Voltar dela.
  Entrar no jogo, modo livre e voltar ao título limpam o
  retorno. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo:
  Configurações entra na tabela de itens opcionais do
  título/pausa (mesma ordem e DOM, sem nota); select das
  configurações sem handler repetido (o rótulo é a chave do
  campo); rótulo do fim de arco uma vez só; selos T/E/I do
  diário em tabela, DOM idêntico. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena/libs externas, mesmo método
  antes/depois): 290.293 -> 290.245 B (-48 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: fechar painel sem devolver o foco ao
  item); suíte da lane `src/game` + `src/ui` **374/374
  verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — retorno a item que sumiu e créditos do fim devolvem o foco

- Resíduo fechado: painel que fecha sozinho por dado acabado
  (entrar na arca pelo estoque zera o estoque) devolvia o foco
  a um item que já não está no menu da pausa — e o Retomar não
  focava por haver retorno: foco nenhum para quem navega só no
  controle. O primário (Continuar/Novo jogo/Retomar) só cede o
  foco se o item do retorno ainda existe no menu
  (`returnedPresent`). Idem créditos abertos da tela de fim de
  arco/derrota: fechar remontava no primário (modo livre/
  título); agora devolve ao item Créditos, e retorno de outro
  painel (estoque/viagem da passagem) não rouba o primário.
  Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: prefixo do
  `translator`/`translators` sem ponto final (o ponto nasce uma
  vez só no i18n e o nome do painel, já constante, serve de
  prefixo); itens opcionais do título/pausa em handlers/nomes
  zipados com nota por índice (notas são contíguas), sem flag
  por item; itens do fim/derrota em tabela única na casca da
  tela de fim, com aria/título derivados do tipo. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 290.245 -> 290.155 B
  (-90 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: retorno sem conferir presença e créditos
  do fim sem devolver o foco); suíte da lane `src/game` +
  `src/ui` **375/375 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — fechar a viagem devolve o foco ao item da pausa

- Resíduo fechado: o item da viagem na pausa chamava-se
  `voyageHud` (chave do rótulo), mas o painel aberto é
  `voyage` — o retorno de foco nunca casava e fechar a viagem
  remontava a pausa com o foco no Retomar, não no item que
  abriu; um A a mais retomava. Nome do item = nome do painel
  (`PANEL_VOYAGE`), como os demais da pausa, e as chaves do
  rótulo/nota acompanham (`pause.voyage`/`pause.voyageNote`,
  PT/EN na mesma posição). Nenhum texto, regra ou formato
  mudou.
- Enxugamento compensatório sem cortar conteúdo: a própria
  correção encurta (constante já embarcada no lugar do literal
  e chaves sem o sufixo `Hud`). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena/libs externas, mesmo método
  antes/depois): 290.155 -> 290.140 B (-15 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: item da viagem sem casar com o painel);
  suíte da lane `src/game` + `src/ui` **376/376 verdes**;
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — retorno de foco é de uso único

- Resíduo fechado: o retorno de foco só vale p/ a remontagem
  imediata do menu que abriu o painel, mas ficava guardado
  depois dela — abrir o códice pelo toast jogando e fechar
  deixava "codex" guardado e a pausa seguinte nascia com o
  foco no Códice, não no Retomar (um A a mais reabria o
  códice); no título, fechar um painel e cancelar a
  confirmação de novo jogo perdia o foco, pois o retorno
  velho suprimia o autoFocus do Novo jogo sem item
  remontando p/ receber. Sem painel aberto (menu já remontou
  e recebeu o foco na montagem, antes do efeito), o retorno
  limpa. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: abridores
  título/pausa/fim/toast num objeto só, lido direto pelo
  códice/créditos; `document.hidden` no lugar da comparação
  de `visibilityState` (flush e guarda de pausa); timer do
  selo sem guarda; booleanos de porta/aviários/módulo com
  `!!`; `or0`/`filter` já embarcados no lugar de `?? 0`/
  `.filter` repetidos (embarcados, atenção, capacidade da
  ronda, planta e contagem de controles). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena/libs externas,
  mesmo método antes/depois): 290.140 -> 290.100 B
  (-40 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: retorno guardado sem limpar); suíte da
  lane `src/game` + `src/ui` **377/377 verdes**; `tsc -b`
  global limpo.

## Agente 3 (equipe de 4) — trocar de slot não rouba o foco do slot

- Resíduo fechado: os slots seguem visíveis com a confirmação
  de novo jogo aberta e clicar num deles a cancela — o botão
  Novo jogo remontava com o retorno armado (ou sem save no
  slot novo) e o autoFocus roubava o foco do slot
  recém-selecionado; um A a mais reabria a confirmação em vez
  de seguir no slot. O retorno nasce armado só sem save (foco
  inicial no Novo jogo) e trocar de slot desarma: quem mantém
  o foco é o slot clicado; cancelar pelo Voltar/Esc segue
  devolvendo o foco ao Novo jogo. Nenhum modo, slot ou regra
  mudou.
- Enxugamento compensatório sem cortar conteúdo:
  `aria-current` da lista de leitura no mesmo molde do
  VoyageHud (`condição || undefined`, DOM idêntico). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 290.100 -> 290.098 B
  (-2 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (vermelho
  confirmado antes: retorno sem nascer armado sem save e sem
  desarmar ao trocar de slot); suíte da lane `src/game` +
  `src/ui` **378/378 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — célula da planta focável sem mouse

- Resíduo fechado: a marca do recinto na planta era rect SVG só
  com onClick — quem joga só no controle/teclado passava pelas
  abas de pavimento e pelo Voltar, mas nunca selecionava uma
  célula p/ ver grupo/estado. A marca vira botão focável
  (tabIndex, role, aria-label do mesmo texto do title, Enter/
  Espaço seleciona, foco visível no CSS) e entra no seletor da
  navegação por gamepad; o filtro de visibilidade troca
  offsetParent (rect SVG não tem) por getClientRects. Nenhum
  recinto, posição ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: escopos
  voyage-hud saem do seletor focável (o HUD da viagem só
  renderiza dentro do painel, game-overlay já cobre botão/
  select dele) e as três seções de lista da planta
  (unplaced/unpositioned/unanchored) passam por um helper só,
  título/nota derivando do nome e contagem dos itens. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, cena/libs externas,
  mesmo método antes/depois): 290.098 -> 290.045 B
  (-53 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `gamepad.test.ts` (vermelho confirmado
  antes: seletor sem a célula); suíte da lane `src/game` +
  `src/ui` **379/379 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — célula da planta visível p/ leitor de tela

- Resíduo fechado: a célula da planta já era focável sem mouse,
  mas o SVG que a contém tinha role="img" — descendentes de img
  viram presentacionais e o botão da célula (aria-label com
  grupo/status) sumia p/ leitor de tela. O SVG vira role="group"
  com o mesmo aria-label do pavimento; nenhum recinto, posição
  ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: selecionar a
  célula (clique e Enter/Espaço) num handler só, altura da marca
  derivada da largura sem constante intermediária e pavimento
  inicial direto no useState. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, cena/libs externas, mesmo método
  antes/depois): 290.045 -> 290.043 B (-2 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido; confirmação
  no build assentado com coordenação/QA.
- Prova: asserção nova em `gamepad.test.ts` (vermelho confirmado
  antes: SVG sem role="group", com role="img"); suíte da lane
  `src/game` + `src/ui` **379/379 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — célula selecionada da planta p/ leitor de tela

- Resíduo fechado: a célula da planta já era focável e visível
  p/ leitor de tela, mas a seleção era só classe visual
  (`selected`) — quem usa leitor de tela não sabia qual recinto
  está selecionado. A marca ganha `aria-pressed={selected}`,
  com a comparação uma vez só p/ classe e atributo. Nenhum
  recinto, posição ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: as três
  seções de lista da planta (unplaced/unpositioned/unanchored)
  passam inline pelo helper `section`, sem a casca do
  componente `PlanListSection` no JS embarcado (DOM idêntico).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, cena/libs
  externas, mesmo método antes/depois): 290.043 -> 289.970 B
  (-73 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: asserção nova em `gamepad.test.ts` (vermelho confirmado
  antes: célula sem `aria-pressed`); suíte da lane `src/game` +
  `src/ui` **379/379 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — abas da planta sem papel tab falso

- Resíduo fechado: as abas de pavimento da planta se
  anunciavam como tablist/tab, mas não há tabpanel nem
  navegação por setas — o leitor de tela recebia uma estrutura
  que não existe. Viram alternância (group + aria-pressed),
  como as categorias do códice. Nenhum pavimento, recinto ou
  regra mudou.
- Enxugamento compensatório sem cortar conteúdo: a própria
  correção encurta (sai o role="tab" de cada aba e
  aria-selected vira aria-pressed). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, cena/libs externas,
  mesmo método antes/depois): 289.970 -> 289.956 B
  (-14 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: asserções novas em `gamepad.test.ts` (vermelho
  confirmado antes: tablist/tab presentes); suíte da lane
  `src/game` + `src/ui` **379/379 verdes**; `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — aria-label genérico ganha papel

- Resíduo fechado: a legenda das camadas do códice era
  `<p aria-label>` e a marca alcançada/não alcançada da
  conquista era `<span aria-label>` — aria-label em elemento
  genérico sem papel é ignorado pelo leitor de tela, então
  nenhum dos dois era dito (o ✓/· ficava sem significado).
  A legenda vira `role="group"` (como as abas da planta e as
  categorias) e a marca, `role="img"` com o mesmo rótulo.
  Nenhum verbete, conquista ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: `reached`
  desestruturado uma vez só na linha da conquista, momento/
  camada pelo `join`/`filter`/`isSet` já embarcados e o
  `split` da camada do códice pelo helper de `rows`. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, formato ESM,
  cena/libs externas, mesmo método antes/depois):
  286.905 -> 286.885 B (-20 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `gamepad.test.ts` (vermelho confirmado
  antes: legenda sem `role="group"`, marca sem `role="img"`);
  suíte da lane `src/game` + `src/ui` **380/380 verdes**;
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — painel é diálogo modal, Tab circula dentro

- Resíduo fechado: o overlay dos painéis cobre a tela e pausa o
  jogo, mas era só uma `<section>` rotulada — o leitor de tela
  não sabia que é modal e o Tab do último focável escapava
  para o HUD/título atrás do overlay (o gamepad já era
  escopado, o teclado não). A casca (`PanelShell`, todos os
  painéis + pausa + fim de arco + escolha de save) vira
  `role="dialog"` + `aria-modal="true"` e, nas bordas, o Tab
  circula dentro do painel pelo mesmo `FOCUSABLE_SELECTOR` do
  gamepad (célula da planta inclusa, via `getClientRects`); no
  meio, segue o navegador. A captura de remapeamento para a
  propagação antes (Tab vira binding), então a armadilha não
  rouba a tecla dela. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: estados
  anuláveis/flags dos painéis e da página num `useNull`/
  `useFlag` só na casca, `aria-live="polite"` redundante sai
  de quem já é `role="status"` (toast, legendas, selo),
  barra da obra vira decorativa (`aria-hidden`: a contagem ao
  lado já é dita), `type="button"` sem formulário sai da
  viagem e `.map/.filter/.join` nativos restantes passam
  pelos helpers de `rows` já importados. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.936 -> 289.922 B
  (-14 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes: overlay sem `role="dialog"`); suíte da
  lane `src/game` + `src/ui` **381/381 verdes**; `tsc -b`
  global limpo.

## Agente 3 (equipe de 4) — armadilha de Tab com foco perdido

- Resíduo fechado: a armadilha de Tab do diálogo modal morava
  no `onKeyDown` da section — foco perdido para o corpo
  (clique no texto do painel, botão que desabilitou focado)
  não disparava o handler e o Tab caía no HUD/título atrás
  do overlay. A armadilha mora no documento
  (`listen(document, KEYDOWN)` na casca, todos os painéis +
  pausa + fim de arco + escolha de save) e foco fora da
  lista de focáveis entra pela borda certa (Tab no primeiro,
  Shift+Tab no último); no meio, segue o navegador. A
  captura de remapeamento para a propagação na captura
  (Tab vira binding), então a armadilha não rouba a tecla
  dela. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo:
  desestruturação de embarque/categoria/lista/botão da
  casca, conquistas, estoque, legendas, viagem, escolha de
  save, planta, créditos, códice/diário e trabalho do Noé
  (DOM idêntico), sufixos de ronda/ração na forma compacta
  que o `suffixKeys` já aceita, valor do bus de áudio uma
  vez só, imports/const não usados fora (códice, toast,
  remapeamento, escolha de save, título, ano dentro),
  separador " · " como padrão do `join` + constante `DOT`
  no JSX e `KEYDOWN` uma vez só nos listeners. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, formato ESM,
  cena/libs externas, mesmo método antes/depois):
  289.922 -> 289.864 B (-58 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts`
  (vermelho confirmado antes: armadilha só na section, sem
  `current < 0`); suíte da lane `src/game` + `src/ui`
  **381/381 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — live region sem controle dentro

- Resíduo fechado: `role=status`/`alert` é live region, mas
  três contêineres com controle dentro o carregavam — o HUD
  da viagem (select de ração, botões de ronda/passagem e
  live regions aninhadas de recibo/erro/seleção), o toast de
  verbete novo (abrir/dispensar) e o aviso de controle
  desconectado (dispensar). A cada mudança, o leitor de tela
  anunciava o bloco inteiro, controles inclusos. O papel
  mora agora só no texto: cabeçalho da viagem
  (fase/data/ronda/objetivo) anuncia, o contêiner vira
  `group` rotulado; no toast, o rótulo do verbete anuncia e
  a referência segue legível ao navegar; no aviso, só a
  frase é alerta. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: o literal
  `"group"` dos cinco `role="group"` existentes (legenda do
  códice, categorias, abas e SVG da planta, slots do título)
  vira a constante `GROUP` da casca, como `STATUS`/`ALERT`
  (DOM renderizado idêntico). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, formato ESM, cena/libs externas,
  mesmo método antes/depois): 289.864 -> 289.855 B
  (-9 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes: viagem/toast com `role="status"` no
  contêiner); suíte da lane `src/game` + `src/ui`
  **382/382 verdes**; `tsc -b` global limpo na re-corrida
  assentada (a primeira pegou edição paralela da lane de
  cena em `lean-color-equivalence.test.ts`).

## Agente 3 (equipe de 4) — live region do HUD só na linha que muda

- Resíduo fechado: o banner de objetivo e o HUD de embarque
  carregavam `role=status` no contêiner inteiro — o detalhe do
  objetivo (obra %, embarque, provisão, prazo) muda com o
  relógio e a lista de embarque por pavimento mudava a cada
  grupo, então o leitor de tela relia o bloco inteiro a cada
  mudança. O papel mora agora só na linha: o objetivo no
  banner (detalhe fora da live region) e o total de grupos/
  unidades no embarque (contêiner vira `group` rotulado, lista
  legível ao navegar). E as legendas de som e o selo da
  lira/chamada nasciam já preenchidos (retorno nulo sem
  legenda; selo só com fonte) — live region que nasce
  preenchida não é anunciada. As duas regiões ficam montadas
  vazias (contêiner vazio não desenha nada; fundo mora na
  linha) e a legenda que chega anuncia. Nenhuma regra, slot
  ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: o retorno
  nulo e o `len` das legendas saem, a condição do selo
  encurta para `notTitle` e o `GROUP` do embarque é a
  constante da casca. Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo
  método antes/depois): 289.855 -> 289.837 B (-18 líquidos
  já com a correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes: objetivo/embarque com `role="status"` no
  contêiner e legenda vazia sem região); suíte da lane
  `src/game` + `src/ui` **383/383 verdes**; `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — detalhe de leitura anuncia só o título

- Resíduo fechado: o detalhe do códice e do diário carregava
  `aria-live="polite"` no `<article>` inteiro — selecionar um
  verbete/página fazia o leitor de tela reler referência, selos
  de camada e corpo inteiro a cada troca. Quem anuncia agora é
  só o título do detalhe (`DetailTitle`: `h3` com aria-live, sem
  papel que apague o heading — navegação por títulos intacta);
  o corpo segue legível ao navegar. Nenhum verbete, página ou
  regra mudou.
- Enxugamento compensatório sem cortar conteúdo: a classe do
  selo de camada (`codex-seal codex-seal-<camada>`, repetida no
  códice, no diário e nas ordens) vira o helper `sealCls` da
  casca (DOM renderizado idêntico). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, formato ESM, cena/libs externas,
  mesmo método antes/depois): 289.837 -> 289.795 B (-42
  líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes: artigo com aria-live e título sem anúncio);
  suíte da lane `src/game` + `src/ui` **384/384 verdes**;
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — feedback anuncia: região montada vazia

- Resíduo fechado: recibo/erro de ação dentro do painel já
  aberto nascia como live region já preenchida
  (`{receipt && <p role=status>}`, `{error && <MenuWarning>}`,
  recibo da ronda, aviso da pausa, captura do remapeamento) —
  região que nasce preenchida não é anunciada, como nas
  legendas de som. O componente `Feedback` da casca (padrão:
  classe do aviso dos menus + `alert`) fica montado vazio em
  estoque, viagem (erro da ronda/passagem e recibo), obra,
  escolha de save, remapeamento e pausa; vazia, a região sai
  do fluxo via `:empty` no CSS (sem caixa, margem nem gap de
  grid) e o texto que chega anuncia. `MenuWarning` aposentado
  (o aviso de novo jogo usa o mesmo `Feedback`). Nenhuma regra,
  slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: o `role`
  morto do `textComponent` sai e o extra padrão do `cls` vira
  `"<base>-active"` (o caso repetido em categoria/verbete/
  tarefa/slot, DOM idêntico). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, formato ESM, cena/libs externas,
  mesmo método antes/depois): 289.795 -> 289.728 B (-67
  líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes: recibo/erro nascendo preenchidos); suíte
  da lane `src/game` + `src/ui` **385/385 verdes**; `tsc -b`
  global limpo.

## Agente 3 (equipe de 4) — aviso da confirmação de save anuncia

- Resíduo fechado: o aviso da confirmação da escolha de save
  (nada é apagado) nascia já preenchido dentro do ramo
  `confirming` (`<p role=alert>`) — live region que nasce
  preenchida não é anunciada e o foco vai direto ao Voltar,
  então quem usa leitor de tela confirmava sem ouvir o aviso.
  Como os demais feedbacks, a região (`Feedback`, classe
  `save-choice-confirm-text`) fica montada vazia por candidato,
  fora do fluxo via `:empty`, e o texto que chega anuncia.
  Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: `aria-label`
  fora das legendas de som (`role=status` não aceita nome; quem
  anuncia é o texto da legenda) com a chave i18n órfã
  `captions.aria` removida de PT/tipo/EN e as referências
  posicionais `#N` acima do índice removido decrementadas;
  intro de conquistas (texto estático nascido preenchido) sem
  live region; desestruturações e `tp` único no painel de save.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, formato
  ESM, cena/libs externas, mesmo método antes/depois):
  289.728 -> 289.690 B (-38 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **386/386 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — aviso de sobrescrever save no novo jogo anuncia

- Resíduo fechado: o aviso do novo jogo (sobrescreve o slot)
  nascia já preenchido dentro do ramo `confirmingNew` do
  título — live region que nasce preenchida não é anunciada e
  o foco vai direto ao Voltar, então quem usa leitor de tela
  confirmava sem ouvir o aviso. Como os demais feedbacks, a
  região (`Feedback`, classe `game-menu-warning`) fica montada
  vazia no menu do título, fora do fluxo via `:empty`, e o
  texto que chega anuncia. Nenhuma regra, slot ou formato
  mudou.
- Enxugamento compensatório sem cortar conteúdo: `aria-modal`
  e os dois `aria-hidden` sem a string `"true"` (booleano JSX,
  DOM idêntico). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo método
  antes/depois): 289.690 -> 289.681 B (-9 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes: título sem a região vazia); suíte da lane
  `src/game` + `src/ui` **387/387 verdes**; `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — toast de verbete novo anuncia

- Resíduo fechado: sem verbete na fila o toast retornava null
  e, ao chegar o primeiro, a live region do rótulo nascia já
  com o texto — região que nasce preenchida não é anunciada,
  como nos feedbacks. Contêiner e rótulo ficam montados vazios
  em `CodexToast.tsx` (caixa fora do fluxo via `:has` no CSS,
  sem botão focável nem área de clique/hover) e o rótulo que
  chega anuncia; referência e botões só com verbete. Nenhuma
  regra, fila ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: `detach` do
  loading restaura os quatro callbacks num laço só, chave da
  categoria sem `?? ""`, `clearTimeout(null)` direto, chave do
  próximo embarque numa chamada só e legenda de som sem
  retorno nulo (DOM idêntico). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, formato ESM, cena/libs externas,
  mesmo método antes/depois): 289.681 -> 289.661 B (-20
  líquidos já com a correção dentro). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts`; suíte da lane
  `src/game` + `src/ui` **388/388 verdes**; `tsc -b` global
  limpo na re-corrida assentada (a primeira pegou edição
  paralela da lane de cena no `vite.config.ts`).

## Agente 3 (equipe de 4) — alerta de controle desconectado anuncia

- Resíduo fechado: o aviso de controle desconectado só
  renderizava com `hudOpen && warning` — ao desconectar, a live
  region do alerta nascia já com o texto, e região que nasce
  preenchida não é anunciada pelo leitor de tela, como nos
  feedbacks. Contêiner e alerta ficam montados vazios em
  `ArcaPage.tsx` (caixa recortada da vista via `:has` no CSS
  enquanto não há botão, sem sair da árvore de acessibilidade) e
  o texto que chega anuncia; o botão de dispensar segue só com o
  HUD aberto, sem focável atrás de overlay. Nenhuma regra, slot
  ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: seletor focável
  e filtro de focáveis pelos helpers `map`/`join`/`split`/`filter`
  de `rows` (seletor idêntico), fragmentos da lira e candidatos
  da escolha de save pelo `map`/`filter` já embarcados. Entrada
  isolada `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.661 -> 289.654 B
  (-7 líquidos já com a correção dentro). Teto de 1.850.000 B
  não subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **389/389 verdes**;
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — loading não tagarela o percentual

- Resíduo fechado: o rótulo da tela de carregamento carregava
  `role=status` com contagem e percentual ("3 de 10 arquivos ·
  30%") — a live region anunciava cada item carregado ao leitor
  de tela. Quem expõe o progresso é a barra (`progressbar` +
  `aria-valuenow`, rótulo no `aria-label`), sob demanda; o
  rótulo visual vira texto comum em `GameShell.tsx` e o erro
  segue com retry focado. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: a própria
  correção encurta (role e import `STATUS` fora) e
  `aria-valuemin`/`aria-valuemax` redundantes (defaults 0/100 do
  progressbar) saem da barra. Entrada isolada `ArcaPage`
  (esbuild bundle+minify, formato ESM, cena/libs externas, mesmo
  método antes/depois): 289.654 -> 289.608 B (-46 líquidos já
  com a correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **390/390 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — erro de cena anuncia

- Resíduo fechado: o `SceneError` trocava a cena por
  `<p role=alert>` já com o texto — live region que nasce
  preenchida não é anunciada, como nos feedbacks, e quem usa
  leitor de tela ficava sem saber que a cena caiu. O alerta
  (`Feedback`) fica montado vazio ao lado da cena em
  `ArcaPage.tsx`, fora do fluxo via `:empty`, e o texto que
  chega anuncia; a cena segue fora do DOM após a falha.
  Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: próximo do
  embarque num `<p>` só (texto pelo ternário), título de seção
  do ano dentro e título de foco da obra uma vez só,
  `location.reload` sem `window.` e `newSave(undefined, …)`
  pelo default já existente (DOM idêntico). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.608 -> 289.508 B
  (-100 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **391/391 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — busca sem resultado anuncia

- Resíduo fechado: a mensagem de lista vazia do códice/diário
  só montava quando a busca zerava os itens e sem live region
  — quem usa leitor de tela digitava e não sabia que nada
  restou. A região (`role=status`) fica montada vazia junto da
  lista em `PanelShell.tsx` (`EntryList`), fora do fluxo via
  `:empty` no CSS, e o texto que chega anuncia. Nenhum
  verbete, página ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo:
  desestruturação dos campos do `summary` do painel de estoque
  (DOM idêntico). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo método
  antes/depois): 289.508 -> 289.500 B (-8 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **392/392 verdes**; `tsc -b` global limpo na re-corrida
  assentada (a primeira pegou edição paralela da lane de cena).

## Agente 3 (equipe de 4) — remapeamento devolve o foco

- Resíduo fechado: abrir a captura de remapeamento desabilita
  o botão focado (o foco cai no corpo) e desvincular/resetar
  uma ação desmonta o botão clicado — ao terminar, nada
  devolvia o foco e quem joga no controle/teclado recomeçava
  a navegação do zero. O alvo fica guardado
  (`InputRemapPanel.tsx`) e o botão do vínculo remonta com
  `autoFocus` quando a captura acaba ou o desvínculo/reset
  desmonta o clicado (a chave muda só nesse momento, então
  re-render seguinte não rouba o foco de novo); reset de
  conjunto/todos mantém o botão clicado montado. Nenhum
  binding, regra ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: helpers
  únicos de captura (`swallow`/`on`/`cancel`), alvo da captura
  uma vez só, notas de ponte/carregando num ternário, guardas
  da vista fundidas, desfecho desestruturado, `menuButton`
  por spread e categoria desestruturada na casca, classe do
  `RemapButton` por template, código do i18n sem texto
  tocado (`value[0]`, `isStr`, `has(LOCALES, …)`,
  `toLocaleString`, `+date`), classe do estoque por
  template, `{stage}` na obra, carga desestruturada nas
  ordens e `mapOf()` na página/ponte (DOM idêntico). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, formato ESM,
  cena/libs externas, mesmo método antes/depois):
  289.500 -> 289.495 B (-5 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes) e asserção de expiração atualizada ao
  helper `cancel` em `inputSettings.test.ts`; suíte da lane
  `src/game` + `src/ui` **393/393 verdes**; `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — nota fora do label das configurações

- Resíduo fechado: a nota longa morava dentro do `<label>` do
  select de idioma e do range de sensibilidade — o nome
  acessível do controle era rótulo + nota inteira, relida a
  cada foco pelo leitor de tela. A nota segue visível, fora do
  label, como a do checkbox (`PanelShell.tsx` no range,
  `GameShell.tsx` no select); regra CSS morta do label fora e
  foco visível também nas abas da planta e no dispensar do
  aviso de controle. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: rótulo de
  categoria do códice, data/ato do diário, linha corvo/pomba
  da viagem e nota/título de seção da planta uma vez só (DOM
  idêntico). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo método
  antes/depois): 289.495 -> 289.486 B (-9 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **394/394 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — selo da camada do nome anuncia a explicação

- Resíduo fechado: o selo da camada do nome no painel de ordens
  era só a letra (R/T) com a explicação no `title` — hover que
  teclado, controle e leitor de tela não alcançam, então a
  etiqueta de tradição (nome de Jubileus) e a de texto sumiam
  p/ quem não usa mouse. O selo ganha `role="img"` +
  `aria-label` com a mesma explicação do `title`
  (`OrdersPanel.tsx`, como a marca de conquista); nenhuma
  camada, nome ou regra mudou.
- Enxugamento compensatório sem cortar conteúdo: `title`
  redundante fora do selo do códice (o texto já traz letra +
  rótulo), nota do verbete e linha momento/camada das
  conquistas com `&&` no lugar de ternário, seção da planta
  com `!!len &&` e prévia de legenda com `expiresAt: Infinity`
  (DOM idêntico). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo método
  antes/depois): 289.486 -> 289.473 B (-13 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **395/395 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — nota das configurações vira descrição do controle

- Resíduo fechado: a nota longa das configurações saiu do
  `<label>` (não entra no nome acessível), mas sem associação
  ela também não era descrição — quem usa leitor de tela
  focava idioma/sensibilidade/legendas/modo dev e nunca ouvia
  a nota. O controle aponta p/ a nota via `aria-describedby`
  e a nota ganha `id` da própria chave (`GameShell.tsx`,
  `PanelShell.tsx`); nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: aria-label
  duplicado fora da section das rondas (mesmo texto do h3) e
  do nav do fim de arco (mesmo rótulo do diálogo), constantes
  de uso único inline, classes repetidas uma vez só na casca
  e ternários encurtados (DOM idêntico, salvo os aria
  duplicados). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo método
  antes/depois): 289.473 -> 289.461 B (-12 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **395/395 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — erro de carregamento anuncia

- Resíduo fechado: o rótulo de progresso saiu da live region
  p/ não anunciar cada item carregado, mas a falha ficou
  silenciosa — quem usa leitor de tela só ouvia o retry focado,
  sem o motivo. O alerta (`Feedback`) fica montado vazio na
  tela de carregamento e o texto que chega anuncia; com erro,
  ele é a linha do rótulo, sem duplicar o texto
  (`GameShell.tsx`). Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: handler de
  campo das configurações uma vez só (`patcher`), chave do
  tradutor condicional no lugar de ternário de chamadas
  (conquistas, estoque, carga do ajudante), nome do próximo
  grupo inline no embarque, `aria-current` pelo índice já
  calculado, ternários que viram `&&`/`??` (etapa, visual,
  tipo, alvo, chaves de ronda/aves) e nome do ajudante sem
  ternário (DOM idêntico). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo método
  antes/depois): 289.461 -> 289.452 B (-9 líquidos já com a
  correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **396/396 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — movimento reduzido do sistema vale na casca

- Resíduo fechado: a preferência `prefers-reduced-motion` do
  sistema só desligava a transição da barra de carregamento —
  o toast do códice seguia deslizando (`codex-toast-in`) p/
  quem pediu menos movimento no SO sem ligar a opção nas
  configurações do jogo. A media query agora desliga
  transição/animação da casca inteira (`.app-shell *`), como a
  opção do jogo (`styles.css`); regra redundante das legendas
  fora. Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo:
  `aria-pressed` da lista de leitura e `cardClass` da casca sem
  ternário p/ `undefined` (DOM idêntico). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.452 -> 289.440 B
  (-12 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **397/397 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — cores forçadas do sistema não apagam a seleção

- Resíduo fechado: em `forced-colors` (alto contraste do
  Windows) o navegador troca os fundos e apaga as sombras —
  seleção marcada só por fundo/sombra (slot, categoria,
  tarefa, ronda atual, conquista alcançada) e o
  preenchimento das barras de carregamento/obra sumiam. A
  media query marca seleção com contorno `Highlight` e
  preenchimento/célula da planta com `Highlight` — cor do
  sistema, preservada, sem forçar a paleta do jogo
  (`styles.css`). Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo:
  `genesisRef(locale, "")` já devolve "Gn "/"Gen " com o
  espaço, então o `trim()` + espaço do template saiu das
  duas trocas de referência da viagem (texto idêntico).
  Entrada isolada `ArcaPage` (esbuild bundle+minify, formato
  ESM, cena/libs externas, mesmo método antes/depois):
  289.440 -> 289.414 B (-26 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **398/398 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — controles nativos escuros como a casca

- Resíduo fechado: a casca é escura, mas sem `color-scheme`
  o navegador desenhava lista do select, scrollbar dos
  painéis e checkbox/range no esquema claro do sistema —
  bloco claro sobre a UI escura. `:root` declara
  `color-scheme: dark` (`styles.css`). Nenhuma regra, slot
  ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: ref
  anulável repetida (`useRef<X | null>(null)` ×10 na página
  e no remapeamento) vira `useNullRef` da casca, como
  `useNull`/`useFlag` (DOM idêntico). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.414 -> 289.390 B
  (-24 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **399/399 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — lista rotulada sem marcador mantém a semântica

- Resíduo fechado: `.codex-list` (verbetes do códice/páginas do
  diário) e `.voyage-rounds` (rondas do dia) são
  `list-style: none` — no Safari/VoiceOver isso apaga a
  semântica de lista, e o `aria-label` do `<ul>` e a contagem
  de itens sumiam p/ quem usa leitor de tela. As duas listas
  ganham `role="list"` (`PanelShell.tsx`, `VoyageHud.tsx`),
  que devolve a semântica sem voltar o marcador visual.
  Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: classes
  repetidas uma vez só (`orders-row`/`orders-who` nas ordens,
  `codex-legend` no códice, `endgame-body` no fim de arco),
  selo de camada em template único, `aria-current` e
  comparações com zero na forma curta (`!stateIndex`,
  `!inside.attention`, `!(wood || pitch)`, `!index`,
  `!carrying`, `!previous`), largura da barra da obra sem
  ternário p/ zero e `selectedOpen` do diário com `&&`
  (DOM idêntico). Entrada isolada `ArcaPage` (esbuild
  bundle+minify, formato ESM, cena/libs externas, mesmo
  método antes/depois): 289.390 -> 289.380 B (-10 líquidos
  já com a correção dentro). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (vermelho
  confirmado antes) e asserção da legenda atualizada à
  constante `LEGEND` em `gamepad.test.ts`; suíte da lane
  `src/game` + `src/ui` **400/400 verdes**; `tsc -b` global
  limpo.

## Agente 3 (equipe de 4) — demais listas sem marcador mantêm a semântica

- Resíduo fechado: as outras listas `list-style: none`
  (embarque por pavimento, ordens, estoque, etapas/foco da
  obra, planta/legenda, conquistas/estatísticas, candidatos
  da escolha de save e cuidado/família da viagem) perdiam a
  contagem de itens no Safari/VoiceOver do mesmo jeito que
  códice/rondas. Todas passam pelo novo `List` da casca
  (`PanelShell.tsx`, `role="list"` uma vez só, DOM idêntico
  fora o papel); recibo da viagem e resumo do save mantêm o
  marcador visível e o `<ul>` cru. Nenhuma regra, slot ou
  formato mudou.
- Enxugamento compensatório sem cortar conteúdo: o próprio
  `List` centraliza as 13 listas sem marcador (códice/diário
  e rondas inclusos) e a classe entra pela prop curta `c`.
  Entrada isolada `ArcaPage` (esbuild bundle+minify, formato
  ESM, cena/libs externas, mesmo método antes/depois):
  289.380 -> 289.319 B (-61 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **400/400 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — slider anuncia o valor na unidade do rótulo

- Resíduo fechado: os ranges das configurações/remapeamento
  não tinham `aria-valuetext` — o leitor de tela anunciava o
  número cru do range ("0.75", "1") onde o rótulo diz 75%
  (buses de áudio, escala de fonte/legenda) e 1.00×
  (sensibilidade). O `SettingsRange` da casca
  (`PanelShell.tsx`) deriva o `aria-valuetext` do próprio
  rótulo ("75%", "1.00×", zona morta idem), sem chave nova.
  Nenhuma regra, slot ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: constantes
  de uso único da casca inlineadas (`game-menu-note`,
  `game-settings-check`), `detail`/`note` aceitando `false`
  (ternário `? … : undefined` vira `&&` na página),
  comparações com zero na forma curta onde o contrato é
  ≥ 0 (carga do ajudante, pavimento pronto da planta,
  módulos disponíveis da obra) e `KIND_KEYS` da planta via
  `suffixKeys` (DOM idêntico). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, formato ESM, cena/libs externas,
  mesmo método antes/depois): 289.319 -> 289.315 B
  (-4 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts` (vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **400/400 verdes**; `tsc -b` global limpo na re-corrida
  assentada (a primeira pegou edição paralela da lane de
  cena no `vite.config.ts`).

## Agente 3 (equipe de 4) — decimal da sensibilidade no idioma da casca

- Resíduo fechado: sensibilidade e zona morta usavam
  `toFixed(2)`, que sempre usa ponto decimal — em PT-BR o
  painel dizia "Sensibilidade da câmera: 1.00×" (e o
  `aria-valuetext` idem) ao lado de "DPR até 1,25"/"1,5" com
  vírgula, e o mesmo valia nos sliders de câmera do
  remapeamento (mouse/controle/zona morta). O número exibido
  agora passa pelo `formatNumber` do idioma com duas casas
  fixas (quarto parâmetro novo, opcional): PT-BR "1,00×" e
  zona morta "0,10"; EN segue "1.00×"/"0.10". Nenhum
  `.toFixed(` resta nos dois painéis; regra, faixa e passo
  dos sliders intactos.
- Enxugamento compensatório sem cortar conteúdo:
  `QUALITY_KEYS` via `suffixKeys`, guardas curtas
  (`panelDataGone`, captura do remapeamento) e concatenações
  equivalentes no lugar de templates de uma variável só
  (prefixos de chave da casca/menus, `cls`/`sealCls`,
  largura do carregamento). Entrada isolada `ArcaPage`
  (esbuild bundle+minify, formato ESM, cena/libs externas,
  mesmo método antes/depois): 289.315 -> 289.281 B
  (-34 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts` (vermelho
  confirmado antes: "1.00×" em PT-BR) e em `i18n.test.ts`
  (casas fixas PT/EN); suíte da lane `src/game` + `src/ui`
  **401/401 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — recibo da ronda mantém a lista

- Resíduo fechado: o recibo da ronda era `<ul role=status>` — o
  papel de live region apagava a semântica de lista (li órfão,
  sem contagem de itens p/ leitor de tela), mesmo com marcador
  visível. Live region fora, lista dentro (`div role=status` +
  `List` da casca): anuncia as linhas que chegam e mantém a
  contagem. Nenhuma regra, ronda ou formato mudou.
- Enxugamento compensatório sem cortar conteúdo: callbacks
  opcionais do HUD/gamepad aceitando `false` (ternário
  `? fn : undefined` vira `&&`, DOM idêntico), `localeIndex`
  e capacidade da ronda com `+bool` e `panelDataGone` sem
  ternário. Entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas, mesmo método antes/depois):
  289.281 -> 289.277 B (-4 líquidos já com a correção dentro).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: asserção nova em `panel-shell.test.ts` (vermelho
  confirmado antes: `<ul class="inside-receipt" role="status">`);
  suíte da lane `src/game` + `src/ui` **401/401 verdes**;
  `tsc -b` global limpo.

## Agente 3 (equipe de 4) — estado dito uma vez só

- Resíduo fechado: a marca ✓/· da conquista tinha `role="img"`
  com `aria-label` "alcançada/ainda não alcançada", mas a nota
  à direita da mesma linha já diz "alcançada"/"a caminho" em
  texto — o leitor de tela ouvia o estado duas vezes por
  conquista. Marca vira decorativa (`aria-hidden`, como a
  amostra de cor da planta) e a chave i18n órfã
  `achievements.notReached` saiu de PT/EN/tipo (nenhum `#N`
  acima do índice removido). Idem na ronda atual: `aria-current`
  no `<li>` + estado "atual" em texto anunciava "atual" em
  dobro; sai o `aria-current`, ficam classe visual e texto. O
  `aria-current` do botão da página atual do diário (e o
  seletor CSS) segue, é uso legítimo. Nenhuma regra mudou.
- Enxugamento compensatório sem cortar conteúdo: a própria
  correção enxuga (atributos e chave removidos). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, formato ESM,
  cena/libs externas, mesmo método antes/depois):
  289.277 -> 289.162 B (-115 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserção nova em `panel-shell.test.ts` (vermelho
  confirmado antes: marca com `role="img"` + `aria-label`
  duplicado) e asserção antiga de `gamepad.test.ts`
  atualizada; suíte da lane `src/game` + `src/ui` **402/402
  verdes**; `tsc -p tsconfig.app.json` limpo. `tsc -b` global
  vermelho só em `vite.config.ts:4729` (TS2802, lane do
  Agente 1, edição paralela) — sinalizado à coordenação.

## Agente 3 (equipe de 4) — abas da planta com nome próprio

- Resíduo fechado: o grupo dos botões de pavimento da planta
  reusava o `aria-label` do diálogo ("Planta da arca por
  pavimento") — ao tabular até as abas, o leitor de tela
  repetia o nome do painel inteiro em vez de dizer o que o
  grupo escolhe. Grupo ganha nome próprio ("Pavimento mostrado
  na planta" / "Deck shown on the plan", chave nova `planDeck`
  no fim do i18n, sem deslocar `#N`), como as categorias do
  códice e os atos do diário; o nome do diálogo segue uma vez
  só. Nenhuma regra mudou.
- Enxugamento compensatório sem cortar conteúdo: helpers
  `idx`/`replace`/`flatMap`/`upper` em `src/game/rows.ts`
  (`.indexOf`/`.replace`/`.flatMap`/`.toUpperCase` uma vez só,
  usos da lane trocados, comportamento idêntico). Entrada
  isolada `ArcaPage` (esbuild bundle+minify, formato ESM,
  cena/libs externas, mesmo método antes/depois):
  289.162 -> 289.143 B (-19 líquidos já com a correção
  dentro). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserção nova em `panel-shell.test.ts` (vermelho
  confirmado antes: grupo com o nome do diálogo; PT e EN,
  diálogo uma vez só); suíte da lane `src/game` + `src/ui`
  **403/403 verdes**; `tsc -p tsconfig.app.json` limpo na
  medição da rodada (depois, edição paralela do Agente 1 em
  `lean-cube-render-target.test.ts` deixou o typecheck global
  vermelho fora desta lane — sinalizado à coordenação).

## Agente 3 (equipe de 4) — grupos de escolha com nome

- Resíduo fechado: os botões de dificuldade do novo jogo
  (História/Padrão) e os de prioridade da ronda eram
  alternância sem grupo nomeado — ao tabular, o leitor de
  tela ouvia só o botão, sem dizer o que o grupo escolhe.
  Dificuldade ganha `role="group"` com o nome que já existia
  ("Modo de jogo" / "Game mode"); prioridades ganham grupo
  próprio ("Prioridades da ronda" / "Round priorities",
  chave nova `insideTasks` no fim do i18n, sem deslocar
  `#N`). No sentido inverso, o contêiner do HUD da viagem
  repetia o nome do diálogo que já o contém ("Estado da
  viagem") e vira `div` simples: o diálogo anuncia uma vez
  só, e `status` no contêiner anunciaria os controles junto.
  Nenhuma regra mudou.
- Enxugamento compensatório sem cortar conteúdo:
  desestruturação de campos só de leitura lidos várias vezes
  (objetivo/estado/viagem/config na ponte, fila do embarque,
  tipo do evento da ronda, verbete do códice) e alias de
  config em `harvestTree`/`acquireOxCart`. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.143 -> 289.108 B
  (-35 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` ("grupos de
  escolha têm nome; o da viagem não repete o diálogo",
  vermelho confirmado antes; PT e EN); suíte da lane
  `src/game` + `src/ui` **404/404 verdes**; `tsc -b` global
  limpo. Resíduo registrado: a chave `voyage.aria` ficou
  órfã (o nome vive em `page.voyageAria`/`voyageTitle`);
  removê-la desloca os índices `#N` e fica para rodada
  própria com prova de i18n.

## Agente 3 (equipe de 4) — chave i18n órfã removida

- Resíduo fechado: a chave `voyage.aria` ("Estado da
  viagem" / "Voyage state"), órfã desde que o contêiner do
  HUD da viagem virou `div` simples, saiu do PT, do EN e do
  tipo `PtGroups`; o nome do diálogo segue em
  `page.voyageAria`/`voyageTitle`. A remoção desloca os
  índices `#N` seguintes: só dois apontavam para depois dela
  (`#156` -> `#155`, `voyage.roundShort.vigil`; `#327` ->
  `#326`, `plan.embark.aboard`), ajustados no PT e no EN.
  Prova de índices por snapshot de `SHELL_STRINGS`
  antes/depois: 603 -> 602 chaves nos dois idiomas, só
  `voyage.aria` removida, nenhum outro texto resolvido
  mudou. Nenhuma regra mudou.
- Enxugamento: a própria remoção enxuga. Entrada isolada
  `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.108 -> 289.073 B
  (-35 líquidos). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `i18n.test.ts` ("chave órfã
  voyage.aria fora; índices #N deslocados resolvem igual",
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **405/405 verdes**; `tsc -b` global limpo.

## Agente 3 (equipe de 4) — lista rolável de conquistas focável

- Resíduo fechado: a lista de conquistas rola (max-height +
  overflow) mas não tinha nenhum focável dentro — quem navega
  só no teclado não alcançava as conquistas abaixo da dobra
  (o cartão rola, a lista interna não). A `List` da casca
  ganha a prop `scroll` (tabIndex 0) e a lista de conquistas
  passa nome próprio ("Conquistas"/"Achievements", o título
  do painel uma vez só); a de estatísticas, que não rola,
  segue sem parada de Tab. Foco visível só no contorno, sem
  pintar a área inteira como botão. Nenhuma regra mudou.
- Enxugamento compensatório sem cortar conteúdo: título do
  painel uma vez só (h2 + nome da lista), referência das
  fases da viagem sem o "Gn " repetido, `VISUAL_KEYS` da
  planta via `suffixKeys`, campos do total do embarque
  desestruturados e rótulos do painel da obra fechando no
  locale (tipo/ajudantes/material faltante). Entrada isolada
  `ArcaPage` (esbuild bundle+minify, formato ESM, cena/libs
  externas, mesmo método antes/depois): 289.073 -> 289.062 B
  (-11 líquidos já com a correção dentro). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` ("lista rolável
  de conquistas recebe foco de teclado", vermelho confirmado
  antes; PT e EN, estatísticas sem tabindex, foco no CSS);
  suíte da lane `src/game` + `src/ui` **406/406 verdes**;
  `tsc -b` global limpo.

## Agente 3 — objetivo segue a cena; lista de conquistas na navegação

- Resíduo fechado: fora do modo construção a cena mostra a
  arca finalizada e não executa a obra, mas o HUD (e o painel
  de ordens) recebia o objetivo da partida ("Preparar o
  canteiro… Obra 0% · embarque 0%") como se a construção
  estivesse em curso, e o HUD de embarque podia aparecer sem
  embarque acontecendo. Objetivo exibido agora segue a cena
  (`objectiveForMode` na casca): modo ligado, objetivo real da
  partida com detalhe e embarque; desligado, "Explore a arca
  finalizada…" sem detalhe de obra nem HUD de embarque. Modo
  livre segue com objetivo próprio. Nenhuma regra mudou.
- Resíduo fechado: a lista rolável de conquistas ganhou
  tabIndex na rodada anterior, mas ficou fora do
  `FOCUSABLE_SELECTOR` — a armadilha de Tab da casca e o
  d-pad circulavam só entre botões e nunca alcançavam a
  lista. Ela entra no seletor; cima/baixo no controle rolam
  a lista focada e só saem na borda, esquerda/direita saem
  direto.
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas) 289.335 B na medição da
  rodada (inclui edição paralela das outras lanes desde a
  medição anterior de 289.062 B); teto de 1.850.000 B não
  subido, confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` ("fora do modo
  construção o objetivo é explorar a arca finalizada",
  vermelho confirmado antes; PT e EN) e o teste já existente
  em `gamepad.test.ts` ("lista rolável de conquistas entra
  na navegação") assentado verde; suíte da lane `src/game` +
  `src/ui` **408/408 verdes**. `tsc -p tsconfig.app.json`
  sem erro nos arquivos da lane; vermelho restante só em
  `vite.config.ts` (lane do Agente 1, edição paralela).

## Agente 3 — painéis de ação da pausa só no modo construção

- Resíduo fechado: fora do modo construção a cena mostra a
  arca finalizada e não avança a partida, mas a pausa ainda
  oferecia Ordens/Estoque/Obra/Viagem e as ações executavam
  no núcleo sem a cena acompanhar (mesma incoerência do
  objetivo/HUD fechada na rodada anterior). Os quatro são os
  únicos painéis que passam por `panelIf` na página; a guarda
  do modo mora nele (`constructionMode && available`) e os
  itens somem do menu fora do modo. Planta, códice, diário,
  conquistas e configurações seguem acessíveis. Nenhuma regra
  mudou; ligar o modo devolve os quatro.
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas) 289.338 B; a guarda custa
  ~22 B e a compensação tentada (nota de ordens direta)
  piorou a medição e foi revertida — custo declarado, teto
  de 1.850.000 B não subido.
- Prova: teste novo em `panel-shell.test.ts` ("painéis de
  ação da pausa só existem no modo construção", vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **409/409 verdes**. `tsc -p tsconfig.app.json` sem erro nos
  arquivos da lane; vermelho restante só em `vite.config.ts`
  (lane do Agente 1, edição paralela).

## Agente 3 — diálogo nomeado pelo próprio título

- Resíduo fechado: nos painéis em que o nome do diálogo e o
  h2 diziam o mesmo texto (configurações, ordens, estoque,
  obra, créditos, códice, diário), o leitor de tela anunciava
  o nome do painel e relia o título igual em seguida. Nome
  igual ao título vira `aria-labelledby` apontando p/ o
  próprio h2 (`id="panel-title"`) na casca — nome acessível
  idêntico, sem duplicar. Nome diferente do título (planta,
  pausa, escolha de save, fim/derrota, conquistas) segue no
  `aria-label`. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas) 289.408 B na medição da
  rodada (inclui edição paralela das outras lanes desde a
  medição anterior de 289.338 B); teto de 1.850.000 B não
  subido, confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` ("diálogo com
  nome igual ao título aponta p/ o próprio h2", vermelho
  confirmado antes; PT e EN, planta segue com aria-label);
  suíte da lane `src/game` + `src/ui` **410/410 verdes**.
  `tsc -p tsconfig.app.json` sem erro nos arquivos da lane;
  vermelho restante só em `vite.config.ts` (lane do Agente 1).

## Agente 3 — ambiente sonoro segue a cena exibida

- Resíduo fechado: fora do modo construção a cena mostra a
  arca finalizada no vale, mas o ambiente contínuo ainda
  derivava só do beat salvo — save na viagem tocava interior
  e save no epílogo tocava pouso sobre a arca finalizada.
  `ambienceSceneForBeat` recebe o modo: construção segue
  vale → interior → pouso pelo beat; fora dele, vale. O
  efeito da página depende também de `constructionMode`,
  então ligar/desligar o modo troca o ambiente na hora.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas, mesmo método antes/depois)
  289.408 -> 289.406 B (-2 líquidos já com a correção:
  parâmetro do modo sem padrão e faixas em ternário). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: asserções novas em `audioEngine.test.ts` (beat de
  viagem e de epílogo fora do modo = vale, vermelho
  confirmado antes: interior); suíte da lane `src/game` +
  `src/ui` **410/410 verdes**. Typecheck sem erro nos
  arquivos da lane; vermelho restante só em `vite.config.ts`
  (lane do Agente 1, edição paralela).

## Agente 3 — planta segue a arca finalizada fora do modo construção

- Resíduo fechado: fora do modo construção a cena mostra a
  arca finalizada com todos os grupos nos recintos, mas a
  Planta lia o momento salvo da história — save novo dizia
  "0 de 162 grupos a bordo" e cada recinto "ainda não
  concluído" sobre a arca pronta. `summarizeArkPlan` recebe
  `finished` (via `gameplayUiSnapshot(state, locale,
  constructionMode)`, ligado na página): fora do modo, todos
  a bordo, visual sólido, nenhum pronto para vir; com o modo,
  o estado real da história, inclusive "saíram" depois da
  saída. Nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas, mesmo método antes/depois)
  289.406 -> 289.450 B (+44 líquidos já com compensação:
  visual exibido uma vez só e pronto-para-vir no else do a
  bordo). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `arkPlan.test.ts` (planta finalizada
  162/162 a bordo e snapshot nos dois modos, vermelho
  confirmado antes: 0 a bordo); suíte da lane `src/game` +
  `src/ui` **411/411 verdes**. Typecheck sem erro nos
  arquivos da lane; vermelho restante só em `vite.config.ts`
  (lane do Agente 1, edição paralela).

## Agente 3 — fim/derrota só onde a história roda

- Resíduo fechado: fora do modo construção — o padrão que o
  dono joga — a cena mostra a arca finalizada p/ explorar,
  mas save derrotado ou selado ainda abria a tela de
  derrota/fim sobre ela ao entrar: derrota sem saída p/
  explorar (só título/créditos) e fim forçando a escolha do
  modo livre, com HUD escondido e cena pausada atrás.
  `shouldShowEnding`/`shouldShowDefeat` recebem
  `constructionMode` (ligado na página via `endInput`): fora
  do modo, nenhuma das duas interrompe; ligar o modo devolve
  o fechamento daquele save. Objetivo do modo livre idem
  (`inFreeMode` exige o modo): fora dele vale explorar a
  finalizada. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas, mesmo método antes/depois)
  289.450 -> 289.492 B (+42 líquidos; desestruturação da
  guarda tentada como compensação piorou p/ 289.509 B e foi
  revertida — custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: asserções novas em `endgame.test.ts` (fim e derrota
  fora do modo = não mostra, vermelho confirmado antes: 2
  falhas); suíte da lane `src/game` + `src/ui` **411/411
  verdes**. Typecheck sem erro nos arquivos da lane;
  vermelho restante só em `vite.config.ts` (lane do Agente
  1, edição paralela).

## Agente 3 — porta/aviários da finalizada fora do modo construção

- Resíduo fechado: fora do modo construção — o padrão que o
  dono joga — a cena mostra a arca finalizada no vale e o
  objetivo manda explorá-la (planta 162/162 a bordo, fim/
  derrota sem interromper), mas save selado na viagem ou
  derrotado ainda trancava a porta e escondia o atalho aos
  aviários: os 162 dentro, sem como entrar. `hudAffordances`
  em `gameplayBridge.ts` agora só aplica a régua da fase com
  o modo ligado; fora dele, porta e aviários sempre existem
  (folha é animação da cena, o núcleo segue recusando
  sincronizar fora da régua dele, e religar o modo devolve a
  porta selada de Gn 7:16). Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas, mesmo método antes/depois)
  289.492 -> 289.496 B (+4 líquidos; retorno direto dos dois
  `true` custava +22 B e foi trocado pela guarda no `open`).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: asserções de `gameplayBridge.test.ts` invertidas p/
  viagem/derrota fora do modo = porta+aviários (vermelho
  confirmado antes: os dois `false`); suíte da lane
  `src/game` + `src/ui` **411/411 verdes**. Typecheck sem
  erro nos arquivos da lane; vermelho restante só em
  `vite.config.ts` (lane do Agente 1, edição paralela).

## Agente 3 — porta da exploração não avança a história

- Resíduo fechado: fora do modo construção — o padrão que o
  dono joga — a folha da porta já abria na finalizada, mas o
  toggle ainda sincronizava o núcleo quando a porta do save
  estava construída e fora da viagem: explorar gravava
  `doorOpen`/`doorOpened` no estado da história e destrancava
  a conquista `porta_aberta` sem a história rodar (a nota da
  rodada anterior dizia que o núcleo recusava fora da régua
  dele — não recusava). `applyDoorOpen` em
  `gameplayBridge.ts` recebe `constructionMode` (ligado na
  página): fora do modo devolve o estado intacto e a folha é
  só animação; com o modo, sincroniza como antes, inclusive
  recusa na viagem selada (Gn 7:16). Nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify,
  formato ESM, cena/libs externas, mesmo método antes/depois)
  289.496 -> 289.506 B (+10 líquidos; guarda em ternário sem
  parâmetro padrão). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (porta
  construída fora do modo = estado intacto e sem
  `porta_aberta`, vermelho confirmado antes:
  `doorOpened: true`); suíte da lane `src/game` + `src/ui`
  **411/411 verdes**. Typecheck sem erro nos arquivos da
  lane; vermelho restante só em `vite.config.ts` (lane do
  Agente 1, edição paralela).

## Agente 3 — folha da exploração não vaza p/ a construção

- Resíduo fechado: explorar a arca finalizada grava a folha da
  porta no save sem sincronizar o núcleo (rodada anterior); ao
  religar o modo construção — ou continuar/abrir com ele ligado
  salvo — a folha nascia da posição da exploração sobre o núcleo
  divergente: porta visivelmente aberta com embarque bloqueado
  atrás dela, e o toggle seguinte "fechava" o que o núcleo já lia
  fechado (idem fechada sobre núcleo aberto). `doorLeafOpen` em
  `gameplayBridge.ts`: com o modo, a folha nasce do núcleo; fora
  dele, vale a folha salva da exploração. Ligado na abertura, na
  adoção de save e na troca do modo em `ArcaPage.tsx`. Nenhuma
  regra mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 289.506 ->
  289.602 B (+96 líquidos já com compensação: `latestGameplay()`
  uma vez só no bloco da troca de modo). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: asserções novas em `gameplayBridge.test.ts` (folha
  aberta salva + núcleo fechado com o modo = fechada, e o inverso;
  vermelho confirmado antes: `doorLeafOpen` inexistente) e
  literais antigos da adoção/abertura atualizados p/ a nova régua;
  suíte da lane `src/game` + `src/ui` **411/411 verdes**.
  Typecheck sem erro nos arquivos da lane; vermelho restante só
  em `vite.config.ts` (lane do Agente 1, edição paralela).

## Agente 3 — códice declara o modo como o diário

- Resíduo fechado: fora do modo construção — o padrão que o dono
  joga — a cena mostra a arca finalizada sem avançar a história,
  mas o verbete bloqueado do códice mandava "avance na história
  até o momento N" sem declarar que a exploração não avança nada
  (o diário já declarava; o códice, não). `CodexPanel` recebe
  `note` como o `JournalPanel`, ligado em `ArcaPage.tsx` pelo
  `modeNote` (agora também `codex`): fora do modo, verbetes pelo
  momento da história sem avanço sozinho; com o modo, a cena
  avança o tempo do slot ativo. Chaves novas `codexMode.note`/
  `noteConstruction` em grupo no fim do i18n (PT/EN, sem deslocar
  índices). Nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 289.602 ->
  290.112 B (+510 líquidos, quase tudo o texto honesto PT/EN da
  nota já encurtado; sem duplicação aproveitável no bundle p/
  compensar). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `codex.test.ts` (nota PT/EN nos dois
  modos + ligação painel/página, vermelho confirmado antes:
  chave inexistente); suíte da lane `src/game` + `src/ui`
  **412/412 verdes**. Typecheck sem erro nos arquivos da lane;
  vermelho restante só em `vite.config.ts` (lane do Agente 1,
  edição paralela).

## Agente 3 — conquistas declaram o modo como códice/diário

- Resíduo fechado: fora do modo construção — o padrão que o dono
  joga — a cena mostra a arca finalizada sem avançar a história,
  mas a conquista não alcançada dizia "a caminho" sem declarar
  que a exploração não avança nada (diário e códice já
  declaravam; conquistas, não). `AchievementsPanel` recebe
  `note` como códice/diário, ligado em `ArcaPage.tsx` pelo
  `modeNote` (agora também `achievements`, com a régua
  generalizada: ordens/diário em `page.*Note`, códice/conquistas
  em `*Mode.note`): fora do modo, marcos pelo momento da
  história sem avanço sozinho; com o modo, a cena avança o tempo
  do slot ativo. Chaves novas `achievementsMode.note`/
  `noteConstruction` em grupo no fim do i18n (PT/EN, sem deslocar
  índices), com o texto da nota unificado ao do códice e entrando
  por índice (#602/#603) em vez de repetido. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.112 ->
  290.207 B (+95 líquidos já com a compensação por índice; sem
  ela, +500). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (nota PT/EN nos
  dois modos + ligação painel/página, vermelho confirmado
  antes: chave inexistente); suíte da lane `src/game` + `src/ui`
  **413/413 verdes**. Typecheck sem erro nos arquivos da lane;
  vermelho restante só em `vite.config.ts` (lane do Agente 1,
  edição paralela).

## Agente 3 — planta declara o modo como códice/diário/conquistas

- Resíduo fechado: fora do modo construção — o padrão que o dono
  joga — a planta mostra a arca finalizada com 162/162 a bordo,
  mas o diário do mesmo save pode estar no momento 1: sem nota de
  modo, a planta parecia dizer que a história já embarcou todo
  mundo. `ArkPlanPanel` recebe `note` como códice/diário/
  conquistas, ligado em `ArcaPage.tsx` pelo `modeNote` (agora
  também `plan`): fora do modo, arca finalizada explorável sem
  avançar a história; com o modo, segue o momento da história.
  Chaves novas `planMode.note`/`noteConstruction` em grupo no fim
  do i18n (PT/EN, sem deslocar índices), construção por índice
  (#603, texto do códice). Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.207 ->
  290.465 B (+258 líquidos já com a compensação por índice; sem
  ela, +467). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `arkPlan.test.ts` (nota PT/EN nos dois
  modos + ligação painel/página, vermelho confirmado antes:
  chave inexistente); suíte da lane `src/game` + `src/ui`
  **414/414 verdes**. Typecheck sem erro nos arquivos da lane;
  vermelho restante só em `vite.config.ts` (lane do Agente 1,
  edição paralela).

## Agente 3 — créditos roláveis alcançáveis no controle

- Resíduo fechado: Créditos é texto longo sem nenhum focável
  dentro — só o Voltar, no fim do cartão rolável. Quem joga no
  controle (Deck) abria já no fim (autoFocus rola p/ o Voltar)
  e o d-pad circulava no único botão: o topo era inalcançável
  (a lista de conquistas já tinha a correção; créditos, não).
  Conteúdo virou região rolável focável (`section.credits-scroll`,
  tabIndex + nome do painel, PT/EN) em `EndgamePanel.tsx`,
  entrou no `FOCUSABLE_SELECTOR` (Tab da casca e d-pad alcançam;
  cima/baixo rolam nela e só saem na borda, `scrollFocused`
  genérico) e ganhou CSS de rolagem/foco visível em
  `styles.css`. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.465 ->
  290.589 B (+124 líquidos já com a compensação de `section`
  dispensar `role="region"`). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (região PT/EN +
  CSS + seletor, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **415/415 verdes**. Typecheck sem erro
  nos arquivos da lane; vermelho restante só em
  `vite.config.ts` (lane do Agente 1, edição paralela).

## Agente 3 — detalhe do códice/diário rolável no controle

- Resíduo fechado: o detalhe do códice/diário é texto longo sem
  focável dentro, ao lado da lista rolável — no controle (Deck) o
  d-pad circulava pelos verbetes/páginas e saltava p/ o Voltar no
  fim do cartão, e o meio do verbete longo era inalcançável
  (conquistas/créditos já tinham a região focável; o detalhe,
  não). Novo `Detail` compartilhado em `PanelShell.tsx` (artigo
  focável com o nome do painel, PT/EN), ligado em
  `CodexPanel.tsx`/`JournalPanel.tsx`; entrou no
  `FOCUSABLE_SELECTOR` (Tab da casca e d-pad alcançam; cima/baixo
  rolam nele e só saem na borda, `scrollFocused` genérico) e
  ganhou rolagem na mesma altura da lista + foco visível em
  `styles.css` (regra de foco fundida com conquistas/créditos).
  Nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.589 ->
  290.717 B (+128 líquidos já com título uma vez só nos dois
  painéis; variante de classe por concatenação mediu +1 e foi
  revertida). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (região PT/EN nos
  dois painéis + CSS + seletor, vermelho confirmado antes);
  suíte da lane `src/game` + `src/ui` **416/416 verdes**.
  Typecheck sem erro nos arquivos da lane; vermelho restante só
  em `vite.config.ts` (lane do Agente 1, edição paralela).

## Agente 3 — resumo da obra rolável no controle

- Resíduo fechado: etapas + módulos em foco do painel da obra são
  texto longo sem focável dentro; os únicos botões (trabalho do
  Noé e Voltar) moram no fim do cartão rolável — no controle
  (Deck) abria já no fim (autoFocus rola p/ o Voltar) e o d-pad
  circulava pelos botões de baixo, com nota, total e etapas
  inalcançáveis (créditos/detalhe já tinham a região focável; a
  obra, não). Resumo virou região rolável focável
  (`section.work-scroll`, tabIndex + nome do painel, PT/EN) em
  `WorkPanel.tsx`, entrou no `FOCUSABLE_SELECTOR` (Tab da casca e
  d-pad alcançam; cima/baixo rolam nela e só saem na borda,
  `scrollFocused` genérico) e ganhou CSS de rolagem/foco visível
  em `styles.css` (regra de foco fundida com
  conquistas/créditos/detalhe). Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.717 ->
  290.815 B (+98 líquidos já com a compensação de inlinar o
  `stageCount` de uso único). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (região PT/EN +
  CSS + seletor, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **417/417 verdes**. Typecheck sem erro
  nos arquivos da lane; vermelho restante só em
  `vite.config.ts` (lane do Agente 1, edição paralela).

## Agente 3 — listas da planta roláveis no controle

- Resíduo fechado: as listas da planta (sem recinto dedicado/sem
  posição/sem âncora) são texto longo sem focável dentro, entre as
  células e o Voltar no fim do cartão rolável — no controle (Deck)
  o foco saltava do Voltar p/ as células e o meio da lista era
  inalcançável (obra/créditos/detalhe já tinham a região focável;
  a planta, não). Lista virou rolável focável (`plan-scroll`,
  tabIndex + título da seção, PT/EN) em `ArkPlanPanel.tsx`,
  entrou no `FOCUSABLE_SELECTOR` (Tab da casca e d-pad alcançam;
  cima/baixo rolam nela e só saem na borda, `scrollFocused`
  genérico) e ganhou CSS de rolagem/foco visível em `styles.css`
  (regra de foco fundida com conquistas/créditos/detalhe/obra).
  Nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.815 ->
  290.887 B (+72 líquidos já com a compensação do título da seção
  uma vez só p/ h3 e nome da lista). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (lista PT/EN + CSS +
  seletor, vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **418/418 verdes**. Typecheck sem erro nos arquivos da
  lane; vermelho restante só em `vite.config.ts` (lane do Agente
  1, edição paralela).

## Agente 3 — seções das ordens são títulos; lista da família tem nome

- Resíduo fechado: escambo e transporte no painel de ordens
  nasciam como nota em parágrafo (`game-card-note`) e a lista
  dos sete ajudantes não tinha nome — navegar por títulos/listas
  no leitor de tela saltava as duas seções e a lista principal
  do painel (configurações/remapeamento/conquistas já nomeiam
  seções com h3 e listas com `aria-label`). Títulos viraram
  `SettingsSubtitle` (h3) em `OrdersPanel.tsx` e a lista ganhou
  `label` com o título do painel, PT/EN. Nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.887 ->
  290.904 B (+17 líquidos; alias do subtítulo mediu igual e foi
  revertido). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (h3 PT/EN +
  lista nomeada, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **419/419 verdes**; `tsc -p
  tsconfig.app.json` sem erro.

## Agente 3 — listas restantes têm nome

- Resíduo fechado: ordens/conquistas/planta já nomeavam a lista
  principal; as demais (estatísticas, legenda da planta,
  pavimentos do embarque, linhas do estoque, etapas/foco da
  obra, cuidado/família do ano dentro e candidatos da escolha
  de save) eram lista sem nome — navegar por listas no leitor
  de tela caía nelas sem dizer o que são. Nome é o título da
  seção/painel que já existe, PT/EN, em `AchievementsPanel.tsx`,
  `ArkPlanPanel.tsx`, `EmbarkHud.tsx`, `StockPanel.tsx`,
  `WorkPanel.tsx`, `VoyageHud.tsx` e `SaveChoicePanel.tsx`;
  recibo da ronda segue sem nome (live region anunciada, não
  lista de navegação). Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 290.904 ->
  291.052 B (+148 líquidos já com a compensação de títulos uma
  vez só p/ h3/selo e nome da lista). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (listas nomeadas
  PT/EN + guarda de fonte sem `List` sem nome fora o recibo,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **420/420 verdes**; `tsc -p tsconfig.app.json` sem
  erro.

## Agente 3 — resumo do candidato de save tem nome

- Resíduo fechado: a rodada das listas nomeadas cobriu a lista
  de candidatos da escolha de save, mas o resumo de slots de
  cada candidato era `<ul>` cru, fora do `List` da casca — a
  guarda de fonte só enxergava `<List ...>` e ele passou:
  navegar por listas no leitor de tela caía num resumo sem
  dizer de qual versão ele é. Resumo agora passa pelo `List`
  com nome = origem do candidato (a que já encabeça o cartão,
  uma vez só), PT/EN, em `SaveChoicePanel.tsx`; guarda estendida
  p/ reprovar `<ul className=` cru nos painéis. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 291.052 ->
  291.054 B (+2 líquidos já com a compensação da origem uma
  vez só; origem repetida inline mediu 291.056 B e foi
  revertida). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts` (resumo
  nomeado PT/EN + guarda sem `<ul>` cru, vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **420/420
  verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — seções restantes são títulos

- Resíduo fechado: áudio/acessibilidade/desenvolvimento nas
  configurações e escambo/transporte nas ordens já eram h3, mas
  o grupo inicial das configurações (idioma/qualidade/
  sensibilidade) não tinha título, o botão de controles morava
  sob "Desenvolvimento" e, nas ordens, a ajuda do vizinho era
  só um `<strong>` e a lista principal dos sete ajudantes não
  tinha título — navegar por headings no leitor de tela saltava
  essas seções e controles parecia opção de desenvolvimento.
  "Geral" (PT/EN, grupo novo no fim do i18n p/ não deslocar os
  índices de dedup; PT por índice do bus geral) encabeça o
  grupo inicial e controles subiu para ele; ajuda vira h3 na
  própria linha (`heading` no `OrdersRow`, margem de seção
  zerada no CSS) e "Os sete ajudantes" encabeça a lista.
  Nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 291.054 ->
  291.230 B (+176 líquidos já com a compensação do título de
  seção uma vez só nas ordens e do dedup do "Geral"; título da
  linha como ReactNode mediu 291.242 B e foi revertido). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (h3 PT/EN +
  ordem controles antes de áudio/desenvolvimento, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **421/421 verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — ações repetidas têm nome próprio

- Resíduo fechado: "Trocar" por vizinho no escambo,
  "Continuar/Confirmar esta versão" por candidato na escolha de
  save e "Restaurar conjunto"/"padrão" por conjunto/linha no
  remapeamento eram botões idênticos no nome acessível — navegar
  por botões no leitor de tela não dizia qual vizinho, versão ou
  vínculo cada um executa, o contexto morava só no texto ao lado.
  Nome agora carrega o alvo (vizinho + corpo da troca; origem +
  data/tamanho da versão; conjunto/ação do remapeamento), com o
  rótulo visível na frente. `MenuItem` ganhou `ariaLabel` (a casca
  já sabia). Nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 291.230 ->
  291.443 B (+213 líquidos já com a compensação de vizinho/corpo
  e origem/data/rótulos uma vez só). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (escambo e save
  renderizados PT/EN + guarda de fonte do remapeamento, vermelho
  confirmado antes); guardas de foco da escolha de save em
  `gameplayBridge.test.ts` atualizadas p/ o novo markup; suíte da
  lane `src/game` + `src/ui` **422/422 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — listas nomeadas pela seção

- Resíduo fechado: a lista dos sete ajudantes e a de candidatos
  da escolha de save já tinham nome, mas era o título do painel
  ("Ordens da família"/"Versões salvas") — o mesmo do diálogo/h2,
  e na escolha repetido por slot: navegar por listas no leitor
  de tela não dizia em qual seção/slot a lista está, e o h3 ao
  lado dizia outra coisa. Nome agora é a seção (h3 "Os sete
  ajudantes"; h3 do slot + arquivo, únicos por slot), com
  título/arquivo uma vez só. Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 291.443 ->
  291.442 B (−1 líquido já com a compensação do `join` da
  escolha de save; template com travessão mediu 291.451 B e foi
  revertido). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (ajudantes e
  candidatos PT/EN, vermelho confirmado antes); asserções
  antigas do nome do painel atualizadas; suíte da lane
  `src/game` + `src/ui` **423/423 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — detalhe rolável nomeado pelo verbete/página

- Resíduo fechado: a região rolável do detalhe do códice/diário
  tinha o nome do painel ("Códice"/"Diário da família") — o
  mesmo do diálogo/h2: focar a região no controle/leitor de
  tela não dizia qual verbete/página está aberta, o título
  morava só no h3 de dentro. Nome agora é o título aberto
  (`detailTitle` em `CodexPanel.tsx`/`JournalPanel.tsx`, o
  mesmo texto do h3); bloqueado segue "???"/página ainda não
  escrita, sem spoiler, e sem seleção fica o nome do painel.
  Nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 291.442 ->
  291.466 B (+24 líquidos já com a compensação do título uma
  vez só no nome da região e no h3; ternário invertido mediu o
  mesmo e foi revertido). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (diário renderizado
  PT/EN + guarda de fonte dos dois painéis, vermelho confirmado
  antes); asserções antigas do nome do painel atualizadas;
  suíte da lane `src/game` + `src/ui` **424/424 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — listas e regiões restantes nomeadas pela seção

- Resíduo fechado: conquistas, etapas da obra, linhas do
  estoque, texto dos créditos e pavimentos do embarque ainda
  tinham o nome do painel/HUD — o mesmo do diálogo/h2 ou do
  selo ao lado — e o recibo da ronda não tinha nome nenhum:
  navegar por listas/regiões no leitor de tela não dizia em
  qual seção estava (ordens, escolha de save e detalhe do
  códice/diário já tinham sido corrigidos). Nome agora é a
  seção (grupo `listName` no fim do i18n, PT/EN; etapas da
  obra ganham o h3 que faltava, nomeando a lista). Nenhuma
  regra mudou; animais não tocados (pausados por ordem do
  dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 291.466 ->
  291.945 B (+479 líquidos já com os nomes encurtados sem
  perder a seção; nomes longos mediram 292.066 B e foram
  revertidos — o custo é as 14 strings PT/EN novas). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (sete nomes
  renderizados PT/EN, vermelho confirmado antes); asserções
  antigas do nome do painel atualizadas; suíte da lane
  `src/game` + `src/ui` **425/425 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — nota que explica o controle é a descrição dele

- Resíduo fechado: a consequência do nível de ração, o custo/
  minutos/liberação de cada opção de transporte, o custo da
  oferta de ajuda e o relato de cada passagem (entrar/sair/
  altar/oferta/aliança) moravam só no texto ao lado do
  controle: focar no leitor de tela dizia o rótulo sem o
  porquê — e o transporte/aceitar desabilitados, sem o que
  falta p/ liberar. Nota vira `aria-describedby` do controle
  (como as notas das configurações), com id na nota
  (`ration-note`, `transport-<opção>`, `help-offer`,
  `passage-<id>`); `MenuItem` ganhou a prop. O Recusar não
  carrega o custo da ajuda e o escambo segue com o corpo no
  nome do botão, sem duplicar. Nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 291.945 ->
  292.149 B (+204 líquidos; o custo é os atributos/id novos,
  sem string nova de i18n). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (ração PT/EN,
  transporte, passagem e ajuda renderizados, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **426/426 verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — estado do ajudante é a descrição da ordem dele

- Resíduo fechado: a nota de cada ajudante (função E, fase,
  carga e alvo) morava só no texto ao lado do seletor de
  ordem: focar a ordem no leitor de tela dizia "Ordem de X"
  sem o estado de quem recebe a ordem — era o único select
  da casca sem descrição (ração e configurações já apontam
  p/ a nota). Nota vira `aria-describedby` do seletor, com
  id único por ajudante (`helper-<id>` em `OrdersPanel.tsx`).
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.149 ->
  292.189 B (+40 líquidos já com o id uma vez só; repetir
  `"helper-" + helper.id` nos dois atributos mediu 292.198 B
  e foi revertido). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (ordens
  renderizadas PT/EN, id único por ajudante, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **427/427 verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — nota do item de menu é descrição, não nome

- Resíduo fechado: a nota do `MenuItem` (modo de jogo no título,
  "salvo em", descrição do painel na pausa, decide depois no
  save) morava dentro do botão sem marcação e virava parte do
  nome acessível — focar dizia "História sem derrota por prazo
  ou fome…" como nome do botão, e comando de voz pelo rótulo
  visível não casava. Nota agora é descrição: oculta do nome
  (`aria-hidden`) e apontada pelo `aria-describedby` do botão,
  com id único (`useId` em `PanelShell.tsx`), fundindo com
  descrição externa quando houver; visual idêntico, item sem
  nota sem atributo novo. Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.189 ->
  292.310 B (+121 líquidos já com a compensação da fusão por
  concatenação; `filter(Boolean).join` mediu 292.338 B e foi
  revertido). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (duas notas com
  ids únicos, item sem nota intacto, vermelho confirmado
  antes); asserções antigas do DOM do item atualizadas;
  suíte da lane `src/game` + `src/ui` **428/428 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — nota de verbete e de slot é descrição, não nome

- Resíduo fechado: a nota do verbete/página (categoria, novo,
  trancado, data — `EntryList` em `PanelShell.tsx`, códice e
  diário) e a do slot de save (vazio/salvo em — título em
  `GameShell.tsx`) moravam dentro do botão sem marcação e
  viravam parte do nome acessível, resíduo da rodada do
  `MenuItem`: focar dizia o título com a nota colada como nome
  e comando de voz pelo rótulo visível não casava. Nota agora
  é descrição (`aria-describedby` p/ a nota oculta do nome,
  id único por item/slot), visual idêntico. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.310 ->
  292.406 B (+96 líquidos já com o id do slot uma vez só;
  id do verbete em const de bloco mediu 292.421 B e foi
  revertido). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (verbetes e
  slots do título renderizados, ids únicos, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **429/429 verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — corpo do escambo é descrição, não nome

- Resíduo fechado: o botão de escambo carregava o corpo da
  oferta (entrega, restam, minutos) dentro do `aria-label` —
  focar dizia "Trocar — Ferreiro: Entregar 8 madeira…" como
  nome do botão, relido inteiro a cada foco, e o rótulo
  visível ("Trocar") não casava com comando de voz. Era o
  outlier: ajuda, transporte, ração e ordem do ajudante já
  punham o detalhe na descrição. Nome agora é ação + vizinho
  ("Trocar — Ferreiro"); a nota ao lado ganha id único por
  oferta (`trade-<id>` em `OrdersPanel.tsx`) e vira o
  `aria-describedby` do botão, inclusive desabilitado sem o
  que entregar. Visual idêntico, nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.406 ->
  292.435 B (+29 líquidos já com o id uma vez só; repetir
  `"trade-" + offer.id` nos dois atributos mediu 292.475 B e
  foi revertido). Teto de 1.850.000 B não subido; confirmação
  no build assentado com coordenação/QA.
- Prova: asserções atualizadas em `panel-shell.test.ts`
  (escambo renderizado PT/EN, ids únicos por oferta, corpo
  fora do nome, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **429/429 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — contagem da ronda é a descrição das prioridades

- Resíduo fechado: as prioridades do ano dentro desabilitam
  por lotação (capacidade da família) ou leitura, e o
  Cumprir desabilita sem escolha, mas a contagem
  "X de N prioridades escolhidas" e o aviso de leitura
  moravam só no texto ao lado: focar no leitor de tela dizia
  o rótulo sem o porquê — resíduo da rodada das notas que
  explicam o controle. Contagem/aviso ganham id
  (`inside-selected`/`inside-readonly` em `VoyageHud.tsx`,
  um só dos dois montado) e viram `aria-describedby` das
  nove prioridades e do Cumprir. Visual idêntico, nenhuma
  regra mudou; animais não tocados (pausados por ordem do
  dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.435 ->
  292.528 B (+93 líquidos já com o id uma vez só; repetir os
  literais nos quatro atributos mediu 292.571 B e foi
  revertido). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts` (ronda
  cumprível e em leitura renderizadas, vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **429/429
  verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — carga do Noé é a descrição das ações

- Resíduo fechado: coletar madeira/betume, depositar, entregar
  e trabalhar desabilitam por carga cheia, sem árvore de pé,
  nada carregando ou sem frente — e a nota com carga/estoque/
  árvores morava só no texto acima dos botões: focar no leitor
  de tela dizia o rótulo sem o porquê, resíduo da rodada das
  notas que explicam o controle. Nota ganha id
  (`player-work` em `WorkPanel.tsx`) e vira `aria-describedby`
  das cinco ações. Visual idêntico, nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.528 ->
  292.570 B (+42 líquidos já com o id uma vez só; repetir o
  literal nos dois atributos mediu 292.575 B e foi revertido).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (painel da obra
  com trabalho do Noé renderizado PT/EN, cinco descrições,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **430/430 verdes**; `tsc -p tsconfig.app.json`
  sem erro.

## Agente 3 — aviso da confirmação de save é a descrição do Confirmar

- Resíduo fechado: o aviso da confirmação de versão (versão
  atual fotografada, outras cópias em backup, nada apagado)
  morava só no texto acima dos botões: focar o Confirmar no
  leitor de tela dizia "Confirmar esta versão: …" sem o que a
  confirmação faz com as outras cópias — resíduo das notas que
  explicam a ação. Aviso ganha id único por candidato
  (`confirm-<slot>:<id>` em `SaveChoicePanel.tsx`, `Feedback`
  aceita `id`) e vira `aria-describedby` do Confirmar; a live
  region montada vazia segue anunciando quando o texto chega.
  Visual idêntico, nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.570 ->
  292.609 B (+39 líquidos já com a compensação do `Feedback`
  por spread; id explícito mediu 292.622 B e foi revertido).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: asserções novas em `panel-shell.test.ts` (escolha de
  save confirmando renderizada PT/EN, vermelho confirmado
  antes) e guardas de fonte atualizadas; suíte da lane
  `src/game` + `src/ui` **430/430 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — aviso do novo jogo é a descrição do Confirmar

- Resíduo fechado: o aviso da confirmação de novo jogo (começar
  de novo apaga o progresso do slot, outros slots intactos)
  morava só na live region acima dos botões: focar o Confirmar
  no leitor de tela dizia "Confirmar novo jogo" sem o que a
  confirmação apaga — resíduo das notas que explicam a ação,
  como na confirmação de versão da escolha de save. Aviso ganha
  id (`new-game-warning` em `GameShell.tsx`, uma vez só) e vira
  `aria-describedby` do Confirmar; a live region montada vazia
  segue anunciando quando o texto chega. Visual idêntico,
  nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.609 ->
  292.657 B (+48 líquidos já com o id uma vez só; repetir o
  literal nos dois atributos mediu 292.666 B e foi revertido).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (título confirmando
  com slot ocupado renderizado PT/EN, vermelho confirmado
  antes) e guardas de fonte atualizadas; suíte da lane
  `src/game` + `src/ui` **431/431 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — nota do slot da pausa é a descrição do salvar

- Resíduo fechado: a nota do slot ativo (nome e data do último
  save) morava só no texto sob o menu da pausa: focar "Salvar e
  voltar ao título" no leitor de tela dizia o verbo sem onde
  salva — resíduo das notas que explicam a ação. Nota ganha id
  (`pause-slot` em `GameShell.tsx`, uma vez só) e vira
  `aria-describedby` do item; sem save, sem nota nem descrição
  pendurada. Visual idêntico, nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.657 ->
  292.704 B (+47 líquidos já com o id uma vez só; repetir o
  literal nos dois atributos mediu 292.711 B e foi revertido).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (pausa com e sem
  save renderizada PT/EN, vermelho confirmado antes); suíte da
  lane `src/game` + `src/ui` **432/432 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — estado da provisão é a descrição do reunir

- Resíduo fechado: o estado da provisão (faltam N dias para o
  mínimo de selagem, ou mínimo alcançado com obra/embarque
  como condições próprias) morava só no texto acima das
  ações do Estoque: focar "Reunir alimento: +30 dias" no
  leitor de tela dizia o ganho sem quanto falta — resíduo
  das notas que explicam a ação. Linha ganha id
  (`stock-food` em `StockPanel.tsx`, uma vez só) e vira
  `aria-describedby` das opções de reunir. Visual idêntico,
  nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.704 ->
  292.745 B (+41 líquidos já com o id uma vez só; repetir o
  literal nos dois atributos mediu 292.752 B e foi revertido).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (estoque com
  opções de reunir renderizado PT/EN, vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **433/433
  verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — nota do carro atolado é descrição do desatolar

- Resíduo fechado: a nota do atolamento (minutos e "não perde
  material") morava solta na coluna das notas do transporte:
  focar "Desatolar o carro" no leitor de tela dizia só
  custo/minutos/liberação da nota da opção, sem a garantia de
  não perder material — resíduo das notas que explicam a ação.
  Nota ganha id (`transport-stuck` em `OrdersPanel.tsx`) e
  entra no `aria-describedby` das opções enquanto atolado; sem
  atolamento, sem id nem descrição pendurada. Visual idêntico,
  nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.745 ->
  292.794 B (+49 líquidos já com a checagem de atolamento uma
  vez só; repetir `isSet(transport.stuckMinutes)` nos dois
  lugares mediu 292.805 B e foi revertido). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (transporte
  atolado e não atolado renderizado PT/EN, vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **434/434
  verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — contagem do pavimento é a descrição da aba da planta

- Resíduo fechado: a contagem por pavimento (a bordo/total ·
  prontos para vir) morava só na linha do pavimento já
  selecionado: focar a aba de outro pavimento no leitor de tela
  dizia só o nome e o pressionado, sem quantos grupos estão
  nele — resíduo das notas que explicam a ação. Contagem de
  cada pavimento vira descrição da aba dele (`plan-deck-<n>` em
  `ArkPlanPanel.tsx`, texto só p/ leitor via `.plan-deck-count`
  em `styles.css`, reaproveitando a regra do rótulo de ordem);
  linha visível do selecionado segue como está, e as duas usam
  a mesma `deckLine`. Visual idêntico, nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.794 ->
  292.948 B (+154 líquidos já com id e `deckLine` uma vez só;
  repetir o literal do id nos dois atributos mediu 292.957 B e
  foi revertido). Teto de 1.850.000 B não subido; confirmação
  no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (planta renderizada
  PT/EN, vermelho confirmado antes); suíte da lane `src/game`
  + `src/ui` **435/435 verdes**; `tsc -p tsconfig.app.json`
  sem erro.

## Agente 3 — verbete do toast é a descrição dos botões dele

- Resíduo fechado: o título do verbete novo e a referência
  moravam só no texto acima dos botões do toast: focar "Abrir
  códice" no leitor de tela dizia o verbo sem qual verbete abre
  — resíduo das notas que explicam a ação. Rótulo e referência
  ganham id (`codex-toast-label`/`codex-toast-reference` em
  `CodexToast.tsx`) e viram `aria-describedby` de abrir e
  dispensar; sem verbete, sem botão nem descrição pendurada.
  Visual idêntico, nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.948 ->
  292.977 B (+29 líquidos já com prefixo de classes/ids uma vez
  só; repetir os literais nos dois botões mediu 293.120 B e foi
  revertido). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (toast com e sem
  verbete renderizado PT/EN, vermelho confirmado antes) e
  guardas de fonte atualizadas; suíte da lane `src/game` +
  `src/ui` **436/436 verdes**; `tsc -p tsconfig.app.json`
  sem erro.

## Agente 3 — contexto do fim/derrota é a descrição do item primário

- Resíduo fechado: corpo e nota das telas de fim (resumo da
  partida) e derrota (regra do modo padrão) moravam só no texto
  acima do menu: o foco inicial cai no item primário e o leitor
  de tela dizia só o verbo, sem o que a tela significa — resíduo
  das notas que explicam a ação. Corpo ganha o próprio id da
  classe (`endgame-body`) e a nota id uma vez só (`endgame-note`
  em `EndgamePanel.tsx`); os dois viram `aria-describedby` só do
  item primário (a nota própria dele segue somada), créditos e
  título não releem o contexto a cada foco. Visual idêntico,
  nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 292.977 ->
  293.039 B (+62 líquidos já com o id da nota uma vez só;
  repetir o literal nos dois atributos mediu 293.045 B e foi
  revertido). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (fim e derrota
  renderizados PT/EN, vermelho confirmado antes; créditos sem
  id nem descrição pendurada); suíte da lane `src/game` +
  `src/ui` **437/437 verdes**; `tsc -p tsconfig.app.json` sem
  erro.

## Agente 3 — prévia da legenda anuncia ao abrir

- Resíduo fechado: a prévia da legenda de som nas configurações
  montava já preenchida ao clicar (`SoundCaptions` role=status +
  nota dentro do ramo condicional): live region que nasce com o
  texto não anuncia, como nos feedbacks/toast — apertar "Prévia
  da legenda" dizia só o pressed, sem a legenda de exemplo nem
  que não é um som tocando agora. Região sempre montada vazia
  (caixa fora do fluxo via `:has` no CSS) recebe a linha ao
  abrir e anuncia; a nota aberta vira `aria-describedby` do
  botão, sem descrição pendurada com a prévia fechada. Visual
  idêntico aberto e fechado, nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.039 ->
  293.039 B (neutro: id da nota uma vez só em `previewNote`
  compensou o ternário e a região sempre montada). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (configurações
  renderizadas PT/EN com a região vazia montada, vermelho
  confirmado antes; guardas de fonte/CSS); suíte da lane
  `src/game` + `src/ui` **438/438 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — captura de remapeamento desabilita o painel inteiro

- Resíduo fechado: na captura de remapeamento os botões de
  vínculo/reset desabilitavam, mas sliders/checks da câmera e o
  Voltar seguiam clicáveis — clique durante a captura de teclado
  virava binding MouseLeft e ainda acionava o controle clicado
  (ou fechava o painel no meio da captura). Câmera recebe
  `disabled={capturing}` (`SettingsRange`/`SettingsCheck` ganham
  o tipo) e a casca ganha `backDisabled`, ligado no painel.
  Nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.039 ->
  293.102 B (+63 líquidos; espalhar `{...off}` nos sete usos
  mediu 293.105 B e foi revertido — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (range/check/Voltar
  desabilitados renderizados, vermelho confirmado antes no
  Voltar; guardas de fonte do painel); suíte da lane `src/game`
  + `src/ui` **439/439 verdes**; `tsc -p tsconfig.app.json`
  sem erro.

## Agente 3 — nome do detalhe é o próprio h3

- Resíduo fechado: com verbete/página aberto, o detalhe rolável
  do códice/diário tinha `aria-label` com o mesmo texto do h3 de
  dentro: focar a região e navegar p/ dentro anunciava o título
  duas vezes seguidas — resíduo do nome do painel igual ao h2, já
  fechado na casca. `DetailTitle` ganha id (`detail-title`, uma
  vez só em `PanelShell.tsx`) e a região aponta p/ ele
  (`aria-labelledby`) quando há seleção; sem verbete aberto (sem
  h3), o nome segue sendo o do painel, sem descrição pendurada.
  Busca do diário sem página mostra o vazio no detalhe em vez de
  caixa focável em branco. Visual idêntico com seleção, nenhuma
  regra mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.102 ->
  293.218 B (+116 líquidos já com o id uma vez só e sem prop
  extra de título; a variante com prop mediu 293.240 B e foi
  revertida — custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (diário renderizado
  PT/EN com nome via h3, códice sem seleção mantendo o nome do
  painel, vermelho confirmado antes; guardas de fonte dos dois
  painéis e asserções antigas do detalhe atualizadas); suíte da
  lane `src/game` + `src/ui` **440/440 verdes**;
  `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — prompt da porta anuncia ao chegar perto

- Resíduo fechado: o botão de interagir só montava ao chegar
  perto da porta — botão que nasce não anuncia, e quem usa
  leitor de tela andando pelo vale não ouvia a ação aparecer
  nem a porta abrir/fechar ao apertar a tecla. Região de status
  só p/ leitor (`.hud-door-status`, mesma regra visualmente
  oculta da contagem da Planta), sempre montada vazia no HUD,
  recebe o mesmo texto do botão (`E Abrir/Fechar a porta`, tecla
  efetiva inclusa) e anuncia a chegada e a troca; longe da
  porta ou sem ação oferecida (selada), volta a vazia. Visual
  idêntico, nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.218 ->
  293.306 B (+88 líquidos já com o prompt uma vez só; a
  variante com a condição dentro do prompt mediu 293.314 B e
  foi revertida — custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (HUD renderizado
  PT/EN longe/perto/aberta/sem ação, vermelho confirmado
  antes; guarda de CSS); suíte da lane `src/game` + `src/ui`
  **441/441 verdes**; `tsc -p tsconfig.app.json` sem erro.

## Agente 3 — recusa das ordens anuncia e não apaga a nota de modo

- Resíduo fechado: a recusa do painel de ordens (ordem, ajuda,
  escambo ou transporte recusados pelo núcleo) chegava pela prop
  `note` e virava nota estática no rodapé — único painel de ação
  sem `Feedback`: clicar e ser recusado não dizia nada ao leitor
  de tela (foco segue no botão/seletor), como estoque/obra/viagem
  já anunciavam. E a nota de modo sumia enquanto o erro durava
  (`orderError ?? modeNote`). Erro ganha prop própria (`error` em
  `OrdersPanel.tsx`) e live region montada vazia no mesmo lugar
  visual; a página passa nota e erro separados. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.306 ->
  293.350 B (+44 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (ordens renderizadas
  PT/EN sem/com recusa, nota coexistindo, vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **442/442 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — sucesso do trabalho do Noé anuncia pela nota de carga

- Resíduo fechado: no painel da obra, coletar/depositar/
  entregar/trabalhar que dava certo só mudava a nota de carga
  (carga/estoque/árvores) em silêncio — a recusa já anunciava
  pelo alerta, o sucesso não dizia nada ao leitor de tela,
  como o recibo do estoque já anunciava. A nota (que já era a
  descrição das cinco ações) vira `role=status` via `Feedback`
  com a mesma classe/id em `WorkPanel.tsx`; visual idêntico,
  nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.350 ->
  293.371 B (+21 líquidos; literais de classe/papel no lugar
  das constantes mediu 293.391 B e foi revertido — custo
  declarado). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserção da nota de carga em `panel-shell.test.ts`
  fortalecida (PT/EN, vermelho confirmado antes); suíte da
  lane `src/game` + `src/ui` **442/442 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — consequência da ração anuncia ao trocar o nível

- Resíduo fechado: no painel da viagem, trocar o nível da ração
  no seletor só mudava a nota de consequência (estoque estica/
  desce mais rápido) em silêncio — a nota já era a descrição do
  seletor, mas descrição só é lida ao focar: o leitor de tela
  dizia o nível novo sem o efeito, como a nota de carga da obra
  antes de virar status. A nota ganha `role=status` em
  `VoyageHud.tsx`; montada preenchida não anuncia ao abrir, a
  troca anuncia. Visual idêntico, nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.371 ->
  293.379 B (+8 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: asserção da nota da ração em `panel-shell.test.ts`
  fortalecida (PT/EN, vermelho confirmado antes); suíte da
  lane `src/game` + `src/ui` **442/442 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — contagem da busca anuncia ao filtrar

- Resíduo fechado: buscar/filtrar no códice e no diário só
  mudava a lista em silêncio p/ quem usa leitor de tela — a
  região de status da lista anunciava o vazio, mas com
  resultado não dizia quantos verbetes/páginas restaram sem
  navegar item a item. A mesma região agora carrega a contagem
  (`entry-list-count`, só p/ leitor, mesma regra visualmente
  oculta da contagem da Planta) e troca o texto a cada filtro;
  zerou, a mensagem visível de nenhum resultado assume o
  lugar. Chaves `entryList.one/many` PT/EN em grupo no fim do
  i18n (sem deslocar os índices de dedup); os dois painéis
  passam o idioma p/ a lista. Visual idêntico, nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.379 ->
  293.554 B (+175 líquidos já com o tradutor de prefixo no
  lugar da chave inteira, que mediu 293.560 B e foi revertido
  — custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (contagem 1/2/3
  PT/EN, vazio visível, idioma nos dois painéis, vermelho
  confirmado antes; asserção antiga do status vazio e guarda
  de CSS atualizadas); suíte da lane `src/game` + `src/ui`
  **443/443 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — próximo do embarque e gargalo anunciam ao trocar

- Resíduo fechado: no HUD de embarque, o total anunciava a
  contagem, mas quem é o próximo da fila e o que falta preparar
  (recinto/rampa/porta) mudava em silêncio a cada grupo —
  justamente a informação acionável da fase p/ quem usa leitor
  de tela. A linha do próximo (sempre montada) vira `role=status`
  e o gargalo entra nela como span em bloco; nascendo como `<p>`
  condicional, ele não anunciava. Lista por pavimento segue fora
  da live region; visual idêntico, nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.554 ->
  293.557 B (+3 líquidos já com o prefixo de classes uma vez só;
  sem ele mediu 293.565 B — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (embarque
  renderizado PT/EN com/sem gargalo, guarda de CSS, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **444/444 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — restam do escambo anuncia ao trocar

- Resíduo fechado: no painel de ordens, trocar com o vizinho só
  mudava o "restam N" da nota do escambo em silêncio — a nota já
  era a descrição do botão, mas descrição só é lida ao focar: o
  foco segue no "Trocar" (e cai quando ele desabilita na última
  troca) e o leitor de tela não ouvia quantas trocas restam,
  como a nota da ração antes de virar status. A nota ganha
  `role=status` (`OrdersPanel.tsx`; `textComponent` em
  `PanelShell.tsx` repassa o papel); montada preenchida não
  anuncia ao abrir, a troca anuncia. Visual idêntico, nenhuma
  regra mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.557 ->
  293.565 B (+8 líquidos já com o repasse por spread; papel
  nomeado no componente mediu 293.579 B e foi revertido — custo
  declarado). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: asserções da nota do escambo em `panel-shell.test.ts`
  fortalecidas (PT/EN, vermelho confirmado antes); suíte da
  lane `src/game` + `src/ui` **444/444 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — faltam da provisão anuncia ao reunir

- Resíduo fechado: no painel de estoque, reunir alimento só
  mudava o "faltam N dias" da linha da provisão em silêncio —
  a linha já era a descrição das opções, mas descrição só é
  lida ao focar: o recibo anuncia o ganho e o total guardado,
  não quanto falta nem o cruzamento p/ o mínimo alcançado,
  como a nota do escambo antes de virar status. A linha ganha
  `role=status` em `StockPanel.tsx`; montada preenchida não
  anuncia ao abrir, a reunião anuncia. Visual idêntico,
  nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.565 ->
  293.573 B (+8 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: asserção da linha da provisão em `panel-shell.test.ts`
  fortalecida (PT/EN, vermelho confirmado antes); suíte da
  lane `src/game` + `src/ui` **444/444 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — sucesso da ajuda/transporte anuncia recibo

- Resíduo fechado: no painel de ordens, aceitar/recusar a
  ajuda fazia a seção sumir (o foco caía) e adquirir/desatolar
  o transporte só mudava a linha vigente — sem recibo, só a
  recusa anunciava ao leitor de tela, como estoque/viagem já
  anunciavam o sucesso. Recibo localizado (`ordersReceipt`
  PT/EN no fim do i18n, sem deslocar índices de dedup) em
  live region montada vazia no `OrdersPanel.tsx`, ligado na
  `ArcaPage.tsx` pelo `bridgeReceipt` (ajuda/transporte);
  escambo/ordem limpam o recibo anterior p/ não ficar
  confirmação velha, e carga externa/troca de idioma limpam
  junto do resto do feedback. Nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.573 ->
  293.966 B (+393 líquidos já com frases curtas, helper
  `bridgeOrder` p/ os dois handlers e chave da ajuda montada
  uma vez só; frases longas mediram 294.059 B e foram
  revertidas — custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (recibo
  vazio/preenchido, strings PT/EN, guardas de fiação da
  página, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **445/445 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — atalho dos viveiros anuncia a troca

- Resíduo fechado: o atalho aos viveiros teleporta e só
  trocava o texto do botão focado ("Ir aos viveiros" ↔
  "Voltar à entrada") — nome que muda no elemento focado
  não é anunciado, e quem usa leitor de tela não ouvia que
  chegou nem qual é a volta, como a porta antes do status.
  Região só p/ leitor sempre montada no HUD recebe o mesmo
  rótulo do botão e anuncia a troca; sem atalho oferecido
  na fase, volta a vazia. A classe oculta da porta virou
  `hud-sr-status`, uma vez só p/ os dois status. Visual
  idêntico, nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 293.966 ->
  294.027 B (+61 líquidos já com rótulo e classe uma vez só;
  classe própria do atalho mediu 294.042 B e foi revertida —
  custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (HUD PT/EN
  ida/volta/sem atalho, vermelho confirmado antes; guardas
  da classe renomeada atualizadas); suíte da lane
  `src/game` + `src/ui` **446/446 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — renomear o slot anuncia o nome salvo

- Resíduo fechado: renomear o slot no título só mudava o valor
  do campo e o nome do botão do slot em silêncio — e nome
  vazio/aparado vira o padrão ("Slot N") sem dizer: quem usa
  leitor de tela saía do campo sem saber o que ficou salvo.
  Região só p/ leitor (`hud-sr-status`), sempre montada vazia
  junto do campo em `GameShell.tsx`, recebe o recibo
  (`slotReceipt.saved` PT/EN no fim do i18n, sem deslocar
  índices de dedup) com o nome efetivo — `sanitizeSlotName`,
  a mesma régua do `renameSlot`; digitar e trocar de slot
  limpam p/ a próxima saída anunciar de novo, mesmo repetindo
  o nome. Visual idêntico, nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 294.027 ->
  294.291 B (+264 líquidos; frase curta "Nome salvo" mediu
  294.278 B e foi revertida pela clareza — custo declarado).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (título com save
  PT/EN, região vazia montada, strings e guardas de fiação,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **447/447 verdes**; `tsc -p tsconfig.app.json` sem
  erro; scratch limpo.

## Agente 3 — troca de pavimento na Planta anuncia a contagem

- Resíduo fechado: trocar de pavimento na Planta só mudava a
  contagem da linha do selecionado em silêncio — a aba focada
  anuncia nome/pressionado, mas a descrição dela (a contagem,
  rodada anterior) só é lida ao focar, e o foco não sai da aba
  ao trocar. A linha visível ganha `role=status` em
  `ArkPlanPanel.tsx`; montada preenchida não anuncia ao abrir,
  a troca anuncia. Visual idêntico, nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 294.291 ->
  294.299 B (+8 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: asserção nova no teste da Planta em
  `panel-shell.test.ts` (linha do selecionado PT/EN, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **447/447 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — trabalhar na obra anuncia recibo

- Resíduo fechado: no painel da obra, coletar/depositar/entregar
  mudam carga/estoque/árvores e a nota status anuncia, mas
  trabalhar só avança o percentual/conclusão do módulo em foco e
  a nota fica igual — sucesso silencioso p/ quem usa leitor de
  tela (e o botão desabilita ao concluir a frente). Recibo
  localizado PT/EN (`workReceipt.applied` no fim do i18n, sem
  deslocar índices de dedup) em live region montada vazia no
  `WorkPanel.tsx`, ligado na `ArcaPage.tsx` pelo `bridgeReceipt`:
  módulo em foco de antes, percentual de depois (saiu do foco =
  concluiu, 100%) e módulos prontos/total — texto muda a cada
  aplicação (300 s num módulo de até 900 s), então repete o
  anúncio. Outra ação e recusa limpam o recibo; carga externa e
  troca de idioma limpam junto do resto do feedback. Visual
  idêntico fora o recibo, nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 294.299 ->
  294.855 B (+556 líquidos já com foco do resumo vigente e
  frases curtas; a variante com resumo recalculado de antes e
  frases longas mediu 294.908 B e foi revertida — custo
  declarado). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (recibo
  vazio/preenchido, strings PT/EN, guardas de fiação, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **448/448 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — passagem na viagem anuncia recibo

- Resíduo fechado: erguer o altar/oferecer o holocausto só
  trocava o rótulo do botão focado para a passagem seguinte
  (nome que muda no foco não é anunciado) e sair desmontava a
  seção das rondas — sucesso silencioso para quem usa leitor de
  tela; só a recusa anunciava. Recibo localizado PT/EN
  (`passageReceipt.sair/altar/oferta` no fim do i18n, sem
  deslocar índices de dedup) em live region montada vazia no
  `VoyageHud.tsx`, fora da seção das rondas (dentro, ela sumia
  junto ao sair), ligado na `ArcaPage.tsx` pelo `bridgeReceipt`;
  aliança segue sem recibo (fecha para a tela de fim) e carga
  externa/troca de idioma limpam junto do resto do feedback.
  Visual idêntico fora o recibo, nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 294.855 ->
  295.313 B (+458 líquidos já com frases curtas; a variante com
  recibo da aliança mediu 295.363 B e foi revertida — custo
  declarado). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (recibo
  vazio/preenchido, strings PT/EN, guardas de fiação, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **449/449 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — entrar na arca anuncia recibo

- Resíduo fechado: entrar pelo painel de estoque zera o resumo
  (viagem) e o painel fecha sozinho — o foco caía, o HUD
  remontava já preenchido (status que nasce com texto não
  anuncia) e a selagem, passagem central (Gn 7:16), era a única
  sem recibo; sair/altar/oferta já anunciavam. Recibo
  localizado PT/EN (`passageReceipt.entrar` no fim do grupo, sem
  deslocar índices de dedup) em região só p/ leitor sempre
  montada na página (`hud-sr-status` em `ArcaPage.tsx`, fora de
  painel/HUD), ligado pelo `bridgeReceipt`; passagem seguinte
  aposenta o recibo e carga externa/troca de idioma limpam
  junto do resto do feedback. Visual idêntico, nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 295.313 ->
  295.583 B (+270 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (strings PT/EN e
  guardas de fiação, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **450/450 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — restaurar controles anuncia recibo

- Resíduo fechado: restaurar um conjunto ou todos os controles
  no remapeamento mantinha o botão clicado focado e só apagava
  as marcas "remapeado" em silêncio — desfazer vários vínculos
  de uma vez não dizia nada ao leitor de tela; só a recusa
  anunciava pelo alerta. Recibo localizado PT/EN
  (`remapReceipt.set/all` no fim do i18n, sem deslocar índices
  de dedup) em live region montada vazia no fim do
  `InputRemapPanel.tsx`, preenchido só no desfecho sem erro;
  limpa antes da ponte (repetir o mesmo reset anuncia de novo)
  e outra ação/captura aposenta o recibo. Reset de uma ação
  segue sem recibo: o foco já volta ao vínculo com o rótulo
  novo, anunciar os dois duplicaria. Visual idêntico fora o
  recibo, nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 295.583 ->
  295.990 B (+407 líquidos já com desfecho único; a variante
  com chave montada por concatenação mediu 295.984 B e foi
  revertida pela clareza — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (recibo vazio
  renderizado PT/EN, strings, guardas de fiação e CSS,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **451/451 verdes**; `tsc -p tsconfig.app.json` sem
  erro; scratch limpo.

## Agente 3 — abrir códice pelo toast seleciona o verbete

- Resíduo fechado: "Abrir códice" do toast de verbete novo
  abria o painel sem selecionar nada — o botão promete o
  verbete (a descrição diz qual), mas o jogador tinha de
  procurá-lo entre os 51 na lista/busca, e ele seguia marcado
  "novo". A página entrega o id da frente da fila
  (`initialEntryId` em `CodexPanel.tsx`, seleção inicial do
  estado) e marca lido como clicar na lista
  (`markCodexEntryRead` num lugar só); fechar o painel
  aposenta o id, então reabrir pelo menu não pré-seleciona o
  verbete velho. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 295.990 ->
  296.106 B (+116 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (painel com/sem
  id inicial renderizado, guardas de fiação da página,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **452/452 verdes**; `tsc -p tsconfig.app.json` sem
  erro; scratch limpo.

## Agente 3 — diário abre na página mais recente

- Resíduo fechado: o diário abria sempre na primeira página
  (`results[0]`): no meio/fim da história, quem abre quer a
  página nova e tinha de procurá-la na lista. Nasce na mais
  recente escrita (entradas em ordem de beat, seleção inicial
  em `JournalPanel.tsx`); sem página escrita, o fallback de
  antes segue. E a lista de verbetes/páginas rola até o item
  ativo ao abrir (`scrollActiveOnce` em `PanelShell.tsx`, uma
  vez por lista, só ela rola) — sem isso o verbete do toast/a
  página nova ficavam abaixo da dobra, detalhe aberto sem o
  item à vista; clique/filtro não arrancam a rolagem de quem
  lê. Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 296.106 ->
  296.308 B (+202 líquidos já com ref no botão ativo; a
  variante com ref/efeito na lista mediu 296.315 B e foi
  revertida — custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (diário beat
  19/10 PT/EN nasce na última escrita, guardas de fiação,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **453/453 verdes**; `tsc -p tsconfig.app.json` sem
  erro; scratch limpo.

## Agente 3 — falha de gravação do save avisa

- Resíduo fechado: gravar o save nunca lançava e ninguém
  ficava sabendo — cota cheia/modo privado recusava o
  localStorage em silêncio, o autosave e o "Salvar e voltar
  ao título" pareciam salvar e o progresso se perdia ao
  fechar. `writeStored` agora entrega o desfecho a quem
  pediu (`onResult`, sem storage também é não-gravou) e a
  página guarda a última gravação (`noteSaveWrite` em
  autosave, novo jogo, selecionar/renomear slot e escolha
  de versão): o aviso localizado PT/EN (`saveWrite.failed`
  no fim do i18n, sem deslocar índices de dedup) aparece no
  título junto dos slots (região montada vazia, anuncia ao
  chegar) e na pausa somado ao motivo, e some sozinho
  quando uma gravação volta a passar. O jogo segue na
  sessão sem travar; nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 296.308 ->
  296.811 B (+503 líquidos já com aviso uma vez só p/ título
  e pausa e strings enxutadas; a primeira versão mediu
  296.930 B e foi revertida — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: testes novos em `gameState.test.ts` (storage que
  recusa reporta false, sucesso true, sem storage false) e
  `panel-shell.test.ts` (título com/sem aviso PT/EN, strings,
  guardas de fiação/CSS, vermelho confirmado antes); suíte
  da lane `src/game` + `src/ui` **455/455 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — falha de gravação de ajustes/códice avisa

- Resíduo fechado: só o save reportava a gravação recusada —
  mudar idioma, qualidade ou volume parecia gravar e voltava
  ao padrão ao fechar, e o perfil do códice recusado fazia o
  verbete voltar a "novo" (toast repetindo a cada abertura),
  tudo em silêncio. `storeSettings`/`storeCodexProfile`
  entregam o desfecho como o save (`onResult`) e a página
  guarda as falhas por tipo (save/ajustes/códice): o aviso
  localizado PT/EN cobre progresso, ajustes e códice, aparece
  também nas configurações (onde o ajuste é feito, região
  montada vazia) e cada gravação só aposenta a própria
  falha — autosave que volta a passar não esconde ajuste que
  nunca gravou. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 296.811 ->
  296.926 B (+115 líquidos; nomear o callback do códice
  mediu 296.931 B e foi revertido — custo declarado). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: testes novos em `gameState.test.ts`/`codex.test.ts`
  (ajustes e perfil recusados reportam false) e
  `panel-shell.test.ts` (configurações com/sem aviso,
  strings PT/EN, guardas de fiação, vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **456/456
  verdes**; `tsc -p tsconfig.app.json` sem erro; scratch
  limpo.

## Agente 3 — entrar na partida anuncia o objetivo

- Resíduo fechado: novo jogo/continuar desmontavam o título
  focado e o HUD remontava já preenchido — status que nasce
  com texto não anuncia e o foco caía: quem usa leitor de
  tela entrava na partida sem ouvir o objetivo; idem
  fim→modo livre. A região do recibo de entrar na arca virou
  recibo de transição, sempre montada também no título
  (vazia): começar/continuar anunciam o objetivo da partida
  que entra (snapshot do estado adotado, mesma régua do
  objetivo exibido), modo livre anuncia o objetivo dele e
  voltar ao título aposenta o recibo p/ reentrar com o mesmo
  objetivo anunciar de novo. Selagem segue na mesma região;
  carga externa/troca de idioma limpam junto do feedback.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 296.926 ->
  297.045 B (+119 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (strings PT/EN
  do objetivo/modo livre, guardas de fiação da página,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **457/457 verdes**; `tsc -p tsconfig.app.json`
  sem erro; scratch limpo.

## Agente 3 — conquista alcançada avisa no jogo

- Resíduo fechado: conquista desbloqueava em silêncio no jogo —
  só a ponte Steam e o painel sabiam; na web, nada avisava o
  marco (o verbete novo do códice já tinha toast). Fila pura em
  `achievements.ts` (`newlyReachedAchievements`/
  `enqueueAchievementToasts`/`achievementToastLabel`, nome do
  catálogo web PT/EN ou das definições desktop) e toast em
  `AchievementsPanel.tsx` na mesma régua do de verbete (região
  montada vazia anuncia, sem roubar foco, some sozinho, pausa
  com mouse/foco — hold/timer extraídos p/ `useHeldToast` em
  `CodexToast.tsx`, um lugar só p/ os dois; sobe acima do toast
  de verbete só quando os dois esperam juntos). A primeira
  leitura é linha de base (`previousAchievements`, reseta na
  carga externa junto das baselines de áudio): continuar save,
  explorar a finalizada ou trocar de slot não inunda a fila com
  o que já estava alcançado, e a fila limpa com a de verbete.
  Strings `achievementToast.*` PT/EN em grupo no fim do i18n,
  sem deslocar índices de dedup. Nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 297.045 ->
  298.641 B (+1.596 líquidos já com hold/timer compartilhados e
  dispensar uma vez só — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (linha de base,
  fila sem duplicar, rótulo PT/EN, toast vazio/preenchido,
  guardas de fiação/CSS, vermelho confirmado antes); suíte da
  lane `src/game` + `src/ui` **459/459 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — carro atolado avisa no HUD

- Resíduo fechado: o carro de bois atola no tick da cena
  (`carro_atolado` em helpers.ts) e a cena não mostra o carro —
  o transporte parava em silêncio e só o painel de ordens,
  aberto por acaso, dizia o motivo (nota do transporte). O HUD
  agora carrega o aviso enquanto atolado (`cartStuck` no `Hud`
  em `GameShell.tsx`, ligado na página pelo
  `snapshot.transport.stuckMinutes` e só no modo construção —
  explorando a finalizada, o estado salvo não atola nada na
  cena): região sempre montada (só p/ leitor vazia) recebe o
  selo visível e anuncia a chegada a quem usa leitor de tela;
  desatolou nas ordens, volta a vazia e o selo some. Selo
  próprio (`.game-hud-notice`), sem sumir no estreito como a
  dica de controles, e no contraste alto. Strings
  `cartStuck.notice` PT/EN em grupo no fim do i18n, sem
  deslocar índices de dedup. Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 298.641 ->
  298.934 B (+293 líquidos já com frases curtas; a primeira
  redação mediu 298.949 B e foi encurtada — custo declarado).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (HUD com/sem
  atolamento renderizado PT/EN, guardas de fiação/CSS,
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **460/460 verdes**; `tsc -p tsconfig.app.json`
  sem erro; scratch limpo.

## Agente 3 — oferta de ajuda avisa no HUD

- Resíduo fechado: a oferta de ajuda do vizinho nasce no tick
  da sociedade (`pendingHelpOffer`) e só o painel de ordens,
  aberto por acaso, a mostrava — ajuda acionável chegava em
  silêncio, como o carro atolado. O HUD agora carrega o aviso
  enquanto a oferta espera resposta (`helpOffer` no `Hud` em
  `GameShell.tsx`, ligado na página pelo `snapshot.helpOffer`
  e só no modo construção — explorando a finalizada, a oferta
  salva não espera resposta na cena): região sempre montada
  (só p/ leitor vazia) recebe o selo visível e anuncia a
  chegada; respondeu nas ordens, volta a vazia e o selo some.
  Selo do tick extraído p/ `tickNotice`, um lugar só p/ carro
  atolado e oferta. Strings `helpNotice.notice` PT/EN em
  grupo no fim do i18n, sem deslocar índices de dedup.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 298.934 ->
  299.158 B (+224 líquidos já com selo compartilhado e frases
  curtas; a primeira redação mediu 299.175 B e foi encurtada
  — custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (HUD com/sem
  oferta renderizado PT/EN, guarda de fiação, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **461/461 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — última hora do prazo lê em minutos

- Resíduo fechado: o detalhe do objetivo lia o prazo da obra
  em `floor(horas)` — na última hora do modo padrão, 30 min
  restantes liam "prazo da obra: 0 h de jogo" justamente na
  reta final da derrota por prazo, quando a leitura mais
  importa. Abaixo de uma hora a leitura vira minutos (mínimo
  1 min no último minuto parcial), com a unidade no valor e
  uma string só PT/EN em `objectiveText.detailDeadline`
  (`gameplayBridge.ts`/`i18n.ts`, sem chave nova nem deslocar
  índices de dedup); acima de uma hora, horas como antes.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 299.158 ->
  299.187 B (+29 líquidos já com a unidade no valor; grupo
  i18n novo mediu 299.322 B e foi revertido — custo
  declarado). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `gameplayBridge.test.ts` (30 min PT/EN,
  último minuto = 1 min, 24 h intacto, vermelho confirmado
  antes com "0 h"); suíte da lane `src/game` + `src/ui`
  **462/462 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — última hora do prazo avisa no HUD

- Resíduo fechado: a última hora do prazo da obra nasce no
  tick da cena e o detalhe do objetivo (fora da live region)
  era a única leitura — quem usa leitor de tela não ouvia a
  reta final da derrota por prazo chegar, como o carro
  atolado e a oferta de ajuda. O snapshot da ponte ganha
  `deadlineSoon` (padrão, antes de selar, <1 h; história,
  viagem, epílogo e derrota fora) e o HUD carrega o selo
  enquanto ela dura (`deadlineSoon` no `Hud` em
  `GameShell.tsx`, ligado na página só no modo construção —
  explorando a finalizada o prazo salvo não corre na cena):
  região sempre montada (só p/ leitor vazia) recebe o selo
  visível e anuncia a chegada. Strings `deadlineNotice.notice`
  PT/EN em grupo no fim do i18n, sem deslocar índices de
  dedup. Nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 299.187 ->
  299.456 B (+269 líquidos já com selo curto — o detalhe do
  objetivo já mostra os minutos; a primeira redação mediu
  299.549 B e foi encurtada — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: testes novos em `gameplayBridge.test.ts` (sinal só
  na última hora do padrão antes de selar) e
  `panel-shell.test.ts` (HUD com/sem aviso renderizado PT/EN,
  guarda de fiação, vermelho confirmado antes nos dois);
  suíte da lane `src/game` + `src/ui` **464/464 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — provisão crítica avisa no HUD

- Resíduo fechado: a provisão cruza p/ crítica/vazia no tick
  da viagem e o sinal só vivia no painel da viagem, aberto por
  acaso — a reta final da derrota por fome chegava em
  silêncio, como a última hora do prazo. O snapshot da ponte
  ganha `foodCritical` (jogo em curso, viagem não saída, antes
  da terra seca, mesma régua `provisionSignal` do painel:
  crítica <15 dias ou vazia; antes de selar é estoque a
  reunir, não pressão da viagem) e o HUD carrega o selo
  enquanto ela dura (`foodCritical` no `Hud` em
  `GameShell.tsx`, ligado na página só no modo construção —
  explorando a finalizada a provisão salva não corre na
  cena): região sempre montada (só p/ leitor vazia) recebe o
  selo visível e anuncia a chegada; a ração, no HUD da
  viagem, é a decisão cabível. Strings `foodNotice.notice`
  PT/EN em grupo no fim do i18n, sem deslocar índices de
  dedup. Nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 299.456 ->
  299.757 B (+301 líquidos já com a régua `provisionSignal`
  reusada; limiar solto `foodDays < 15` mediu 299.733 B e foi
  revertido p/ não duplicar a régua — custo declarado). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: testes novos em `gameplayBridge.test.ts` (sinal só
  na viagem antes da terra seca) e `panel-shell.test.ts`
  (HUD com/sem aviso renderizado PT/EN, guarda de fiação,
  vermelho confirmado antes nos dois); suíte da lane
  `src/game` + `src/ui` **466/466 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — cuidado urgente avisa no HUD

- Resíduo fechado: o sinal urgente de cuidado (doença/
  quarentena) nasce no tick da viagem e só vivia no painel da
  viagem, aberto por acaso — a classe adoecia em silêncio,
  como a provisão crítica. O snapshot da ponte ganha
  `careUrgent` (ronda cumprível e classe mais urgente em tom
  `urgente`, mesma régua do painel; atenção rotineira não
  avisa, terra seca/saída/derrota encerram) e o HUD carrega o
  selo enquanto ele dura (`careUrgent` no `Hud` em
  `GameShell.tsx`, ligado na página só no modo construção —
  explorando a finalizada o sinal salvo não corre na cena):
  região sempre montada (só p/ leitor vazia) recebe o selo
  visível e anuncia a chegada; as rondas são a decisão
  cabível. Strings `careNotice.notice` PT/EN em grupo no fim
  do i18n, sem deslocar índices de dedup. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 299.757 ->
  300.024 B (+267 líquidos já com o resumo das rondas uma vez
  só p/ painel e selo — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: testes novos em `gameplayBridge.test.ts` (sinal só
  no urgente com ronda cumprível) e `panel-shell.test.ts`
  (HUD com/sem aviso renderizado PT/EN, guarda de fiação,
  vermelho confirmado antes nos dois); suíte da lane
  `src/game` + `src/ui` **468/468 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — família exausta avisa no HUD

- Resíduo fechado: a exaustão nasce na vigília/ronda e cobra a
  capacidade da ronda seguinte, mas o descanso só vivia no
  painel da viagem, aberto por acaso — a família exauria em
  silêncio, como o cuidado urgente. O snapshot da ponte ganha
  `familyExhausted` (ronda cumprível e alguém `exausto` no
  resumo das rondas, mesma régua do painel; cansaço rotineiro
  não avisa, terra seca/saída/derrota encerram) e o HUD
  carrega o selo enquanto ele dura (`familyExhausted` no
  `Hud` em `GameShell.tsx`, ligado na página só no modo
  construção — explorando a finalizada o sinal salvo não corre
  na cena): região sempre montada (só p/ leitor vazia) recebe
  o selo visível e anuncia a chegada; refeição e descanso são
  a decisão cabível. Strings `restNotice.notice` PT/EN em
  grupo no fim do i18n, sem deslocar índices de dedup.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 300.024 ->
  300.316 B (+292 líquidos já com o descanso do resumo das
  rondas reusado — custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: testes novos em `gameplayBridge.test.ts` (sinal só
  no exausto com ronda cumprível) e `panel-shell.test.ts`
  (HUD com/sem aviso PT/EN, guarda de fiação, vermelho
  confirmado antes nos dois); suíte da lane `src/game` +
  `src/ui` **470/470 verdes**; `tsc -p tsconfig.app.json` sem
  erro; scratch limpo.

## Agente 3 — compostagem atrasada avisa no HUD

- Resíduo fechado: a compostagem atrasa no tick da viagem
  (limpeza fora das prioridades) e o estado só vivia no painel
  da viagem, aberto por acaso — o resíduo acumulava em
  silêncio, como a família exausta. O snapshot da ponte ganha
  `compostLate` (ronda cumprível e compostagem atrasada ou
  pedindo substrato seco, mesma régua do painel pela chave do
  resumo das rondas; em dia não avisa, terra seca/saída/derrota
  encerram) e o HUD carrega o selo enquanto ele dura
  (`compostLate` no `Hud` em `GameShell.tsx`, ligado na página
  só no modo construção — explorando a finalizada o sinal salvo
  não corre na cena): região sempre montada (só p/ leitor
  vazia) recebe o selo visível e anuncia a chegada; limpeza e
  substrato são a decisão cabível. Strings
  `compostNotice.notice` PT/EN em grupo no fim do i18n, sem
  deslocar índices de dedup. Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 300.316 ->
  300.609 B (+293 líquidos já com a chave do resumo das rondas
  reusada — custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: testes novos em `gameplayBridge.test.ts` (sinal só no
  atrasado/seco com ronda cumprível) e `panel-shell.test.ts`
  (HUD com/sem aviso PT/EN, guarda de fiação, vermelho
  confirmado antes nos dois); suíte da lane `src/game` +
  `src/ui` **472/472 verdes**; `tsc -p tsconfig.app.json` sem
  erro; scratch limpo.

## Agente 3 — ração dos carnívoros baixa avisa no HUD

- Resíduo fechado: a ração dos carnívoros cruza p/
  baixa/esgotada no tick da viagem e o estado só vivia no
  painel da viagem, aberto por acaso — o estoque caía em
  silêncio, como a compostagem atrasada. O snapshot da ponte
  ganha `carnivoreLow` (ronda cumprível e ração baixa ou
  esgotada, mesma régua do painel pela chave do resumo das
  rondas; suficiente não avisa, terra seca/saída/derrota
  encerram) e o HUD carrega o selo enquanto ele dura
  (`carnivoreLow` no `Hud` em `GameShell.tsx`, ligado na
  página só no modo construção — explorando a finalizada o
  sinal salvo não corre na cena): região sempre montada (só
  p/ leitor vazia) recebe o selo visível e anuncia a
  chegada; a ração é a decisão cabível. Strings
  `carnivoreNotice.notice` PT/EN em grupo no fim do i18n,
  sem deslocar índices de dedup. Nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 300.609 ->
  300.925 B (+316 líquidos já com a chave do resumo das
  rondas reusada — custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: testes novos em `gameplayBridge.test.ts` (sinal só
  no baixo/esgotado com ronda cumprível) e
  `panel-shell.test.ts` (HUD com/sem aviso renderizado PT/EN,
  guarda de fiação, vermelho confirmado antes nos dois);
  suíte da lane `src/game` + `src/ui` **474/474 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — passagem pronta avisa no HUD

- Resíduo fechado: a próxima passagem do arco (entrar/sair/
  altar/oferta/aliança) fica cabível no tick — terra seca,
  pomba que não volta, provisão/embarque prontos — e a ação
  só vivia no painel de estoque/viagem, aberto por acaso: o
  arco esperava em silêncio, como a ração dos carnívoros. O
  HUD carrega o selo enquanto ela espera (`passageReady` no
  `Hud` em `GameShell.tsx`, ligado na página só no modo
  construção pelo `passage` da ponte — explorando a
  finalizada a passagem salva não corre na cena): região
  sempre montada (só p/ leitor vazia) recebe o selo visível
  e anuncia a chegada. Strings `passageNotice.notice` PT/EN
  em grupo no fim do i18n, sem deslocar índices de dedup.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 300.925 ->
  301.122 B (+197 líquidos — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (HUD com/sem
  aviso renderizado PT/EN, guarda de fiação, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **475/475 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — selos do HUD quebram linha

- Resíduo fechado: os avisos do tick foram somando (carro,
  ajuda, prazo, provisão, cuidado, família, compostagem,
  carnívoros, passagem) e a barra inferior do HUD era flex
  sem quebra — vários selos longos ao mesmo tempo (na viagem,
  seis) espremiam o texto em pílulas altas ou estouravam a
  largura da janela/Deck. A barra agora quebra linha e
  empilha p/ cima (`.game-hud-bottom` em `styles.css`), o
  selo tem teto de largura `min(420px, calc(100vw - 36px))`
  e o atalho aos aviários segue à direita pelo
  `margin-left: auto` do chip, sem `space-between` espalhar
  as linhas quebradas pelas bordas. Nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 301.122 ->
  301.122 B — neutro, só CSS. Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (nove selos
  simultâneos renderizados e guardas de CSS, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **476/476 verdes**; `tsc -p tsconfig.app.json` sem erro
  (um vermelho transitório era edição paralela do Agente 1 e
  assentou); scratch limpo.

## Agente 3 — selo do HUD abre o painel da decisão

- Resíduo fechado: os selos do tick dizem onde resolver
  ("desatole nas Ordens", "ajuste a ração no HUD da viagem",
  "veja na pausa"), mas eram texto morto — resolver pedia
  pausar e caçar o painel no menu da pausa. Com `onNotice`
  o selo vira botão dentro da mesma live region
  (`tickNotice` em `GameShell.tsx`): anuncia a chegada como
  antes e abre o painel da decisão dele — carro/ajuda nas
  ordens, prazo na obra, provisão/cuidado/família/
  compostagem/carnívoros na viagem, passagem de entrada no
  estoque e as demais na viagem (`passagePanel` pela
  página). Abridores de ação uma vez só na página
  (`ordersOpener`/`voyageOpener`/`stockOpener`/
  `workOpener` via `panelIf`): item da pausa e selo reusam
  a mesma régua (só modo construção, só com dado real);
  painel aberto pausa a cena e fechar volta ao jogo, como
  o códice do toast. Sem `onNotice`, selo de leitura com o
  DOM de antes. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 301.122 ->
  301.430 B (+308 líquidos já com abridores reusados e a
  variante por chave de selo, que mediu 301.558 B, revertida
  — custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (selo-botão
  dentro da live region PT/EN, sem onNotice o DOM antigo,
  guardas de fiação/CSS, vermelho confirmado antes);
  guardas antigas dos abridores atualizadas p/ a definição
  uma vez só; suíte da lane `src/game` + `src/ui`
  **477/477 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — foco volta ao selo do HUD que abriu o painel

- Resíduo fechado: abrir o painel pelo selo do tick (ou pelo
  toast de códice/conquista) desmonta o HUD e o botão focado;
  fechar remontava o HUD sem autoFocus e o foco caía no
  corpo — teclado/leitor de tela perdia o lugar, como o menu
  que abria painel antes do `returnedPanel`. A página guarda
  a chave do selo que abriu (`returnedNotice`, "toast" p/
  códice/conquista) e o HUD devolve o foco a ele se ainda
  espera; resolvido dentro do painel (desatolou, respondeu),
  o foco cai no botão de pausa em vez de sumir. Selos numa
  lista só no `Hud` (render e retorno leem a mesma régua);
  retorno limpa junto do de uso único e ao retomar. Nenhuma
  regra mudou; animais não tocados (pausados por ordem do
  dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 301.430 ->
  301.650 B (+220 líquidos já com os selos em lista única —
  custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (selo vigente
  com autoFocus, resolvido cai na pausa, guardas de fiação,
  vermelho confirmado antes); guardas antigas do abridor e
  da limpeza do retorno atualizadas; suíte da lane
  `src/game` + `src/ui` **478/478 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — dispensar toast/aviso devolve o foco à pausa

- Resíduo fechado: dispensar o último toast (verbete/
  conquista) ou o aviso de controle desconectado com o botão
  focado desmontava o focado e o foco caía no corpo —
  teclado/leitor de tela perdia o lugar, como ao fechar
  painel aberto pelo selo. O dispensar manual arma o mesmo
  retorno do toast (`setReturnedNotice("toast")` em
  `ArcaPage.tsx`, só no último da fila — com próximo, o
  botão é reusado e o foco fica nele) e o HUD, já montado,
  foca a pausa por efeito e consome o retorno
  (`onNoticeReturn`), p/ dispensar de novo repetir; selo
  vigente segue no autoFocus dele, sem consumir. O timer de
  auto-dismiss chama `onDismiss` sem o arg manual e não
  rouba o foco de quem só está jogando. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 301.650 ->
  301.879 B (+229 líquidos; helper único de armar o retorno
  mediu 301.881 B e foi revertido — custo declarado). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (manual no
  último arma o retorno nos dois toasts e no aviso de
  controle, timer sem arg, efeito consome, vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **479/479 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — ação que some/desabilita no painel devolve o foco

- Resíduo fechado: aceitar/recusar a ajuda desmontava a
  seção, a última troca desabilitava o botão, cumprir a
  ronda desabilitava o Cumprir — o focado sumia/desabilitava
  e o foco caía no corpo dentro do modal; teclado/leitor de
  tela perdia o lugar, só o recibo anunciava. A casca
  (`PanelShell.tsx`) guarda o último focado do overlay
  (`focusin`) e, se ele sumiu/desabilitou com o foco no
  corpo, resgata p/ o último focável (o Voltar) sem rolar a
  vista (`preventScroll`); tudo desabilitado (captura de
  remapeamento, save ocupado) espera e devolve ao
  reabilitar. Clique no texto (foco no corpo, focado antigo
  válido) não rouba o foco de volta. A lista de focáveis é
  uma vez só p/ armadilha de Tab e resgate. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 301.879 ->
  302.223 B (+344 líquidos já com focáveis uma vez só e
  helper de foco; a primeira versão mediu 302.358 B e foi
  enxugada — custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (guardas da
  casca, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **480/480 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — botão focado do HUD que desmonta devolve o foco à pausa

- Resíduo fechado: o botão da porta só existe perto dela —
  focado no Tab e andando p/ longe (WASD com o botão focado),
  ele desmontava e o foco caía no corpo; idem selo do tick
  que resolve e chip dos aviários quando a fase deixa de
  oferecê-lo. Teclado/leitor de tela perdia o lugar, como a
  ação que some no painel antes do resgate da casca. O HUD
  guarda o último focado dele (`hudLastFocusRef`, `onFocus`
  na raiz) e, se ele sumiu com o foco no corpo, foca a pausa
  (o próprio foco atualiza o guardado); clique na cena (foco
  no corpo, botão ainda montado) não rouba o foco de volta.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 302.223 ->
  302.375 B (+152 líquidos já sem limpar a ref à mão — focar
  a pausa atualiza o guardado pelo `onFocus`; a primeira
  versão mediu 302.395 B e foi enxugada — custo declarado).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (guardas do
  resgate, vermelho confirmado antes); suíte da lane
  `src/game` + `src/ui` **481/481 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — reconectar com o dispensar focado devolve o foco à pausa

- Resíduo fechado: o dispensar do aviso de controle mora fora
  do HUD (a região do alerta sobrevive ao overlay), então o
  resgate do HUD não o alcançava: focado no Tab/d-pad e o
  controle reconectando, o botão desmontava e o foco caía no
  corpo — teclado/leitor de tela perdia o lugar, como no
  dispensar manual antes do retorno. A página guarda o foco
  do botão (`warningDismissFocused`) e, o aviso sumindo com o
  HUD aberto e o foco já no corpo, arma o mesmo retorno à
  pausa (`setReturnedNotice("toast")`); atrás de painel/pausa
  o guardado limpa (o foco é do menu, e reconectar ao retomar
  não rouba o foco de quem joga) e Tab p/ outro botão limpa
  via `onBlur`. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 302.375 ->
  302.586 B (+211 líquidos; handler único de foco mediu
  302.589 B e foi revertido — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `panel-shell.test.ts` (guardas do
  guardado/efeito/handlers, vermelho confirmado antes);
  suíte da lane `src/game` + `src/ui` **482/482 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — Ordens/Códice/Ajuda abrem painel pelos bindings

- Resíduo fechado: as ações Orders/Codex/Help eram declaradas
  e remapeáveis no desktop (O/C/H, d-pad ↑/↓/View), mas nada
  consumia — apertar não fazia nada, e remapear era promessa
  vazia. Agora jogando sem painel/endgame elas abrem Ordens,
  Códice e Planta (Ajuda é "Mapa / ajuda": o mapa é a Planta)
  pelos bindings efetivos (`gameplayPanelKeyboardAction`/
  `gameplayPanelGamepadButtons` em `inputSettings.ts`; sem
  ponte valem os padrões, desvinculado nunca volta ao padrão
  falso). Ordens pela mesma régua do item da pausa (só modo
  construção com dado); códice/planta sempre, como na pausa.
  Teclado não dispara digitando em campo nem com Ctrl/Cmd/Alt;
  no gamepad o painel vence a direção do mesmo botão (d-pad
  ↑/↓) só no aperto que abriu — recusado, a direção navega o
  HUD como antes, e segurar repete a direção p/ navegar o
  painel aberto. Fechar devolve o foco à pausa do HUD.
  Nenhuma regra mudou; animais não tocados (pausados por
  ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 302.586 ->
  303.337 B (+751 líquidos; parse das linhas uma vez só mediu
  303.347 B e foi revertido — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: testes novos em `inputSettings.test.ts` (padrões,
  remapeado, desvinculado, guardas de fiação; vermelho
  confirmado antes) e `gamepad.test.ts` (botões efetivos,
  borda única); suíte da lane `src/game` + `src/ui`
  **484/484 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — Build/ToggleView abrem painel; atalho alterna

- Resíduo fechado: Build (X/clique) e ToggleView (Y/V) eram
  declaradas e remapeáveis no desktop, mas nada consumia, como
  Ordens/Códice/Ajuda antes. Agora Build abre a Obra pela mesma
  régua do item da pausa (só construção com dado; clique não é
  código de tecla, no teclado só vale remapeado) e ToggleView
  alterna a vista da Planta. Apertar o atalho de novo fecha o
  próprio painel (todos os cinco); outro painel aberto recusa,
  sem roubar a navegação dele — no gamepad a direção do mesmo
  botão segue navegando. Prev/NextCategory seguem sem mecânica:
  não há peça/categoria de construção p/ ciclar. Nenhuma regra
  mudou; animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois) 303.337 ->
  303.479 B (+142 líquidos; painéis do gamepad em lista única
  mediu 303.557 B na versão repetida — custo declarado). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: testes estendidos em `inputSettings.test.ts`
  (padrões, remapeado, desvinculado, fiação; vermelho
  confirmado antes) e `gamepad.test.ts` (X/Y nos padrões);
  suíte da lane `src/game` + `src/ui` **484/484 verdes**,
  focados reverdes após o enxugamento;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — Prev/NextCategory ciclam a categoria do painel

- Resíduo fechado: Prev/NextCategory (LB/RB; roda no teclado)
  eram as últimas ações declaradas e remapeáveis sem consumo.
  Agora ciclam a categoria que existe no painel aberto — filtro
  do códice/diário e pavimento da planta (grupo `.category-cycle`
  com aria-pressed) — pelos bindings efetivos
  (`categoryKeyboardAction`/`categoryGamepadButtons` em
  `inputSettings.ts`, mesmo helper dos painéis); roda não é
  código de tecla, no teclado só vale remapeado, e vale também
  painel aberto pela pausa. O foco vai p/ a categoria nova
  (controle/leitor ouve onde caiu); sem categoria na tela, nada
  acontece — não há peça de construção p/ ciclar, e nenhuma
  regra mudou. Animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois nesta rodada)
  300.181 -> 300.880 B (+699 líquidos já com helper único de
  tecla/botões p/ painéis e categoria; primeira versão mediu
  300.984 B — custo declarado). Teto de 1.850.000 B não subido;
  confirmação no build assentado com coordenação/QA.
- Prova: testes novos em `inputSettings.test.ts` (padrões
  LB/RB, remapeado, desvinculado, fiação; vermelho confirmado
  antes) e `gamepad.test.ts` (LB/RB só na borda); guarda antiga
  das abas da planta atualizada p/ a classe nova; suíte da lane
  `src/game` + `src/ui` **485/485 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — Direções do menu pelos bindings efetivos

- Resíduo fechado: MenuUp/Down/Left/Right (setas/d-pad) eram
  declaradas e remapeáveis no desktop, mas a navegação lia o
  d-pad fixo (12–15) e seta no teclado não navegava menu
  nenhum — remapear era promessa vazia e desvincular não
  desligava. Agora os dois dispositivos leem os bindings
  efetivos (`menuDirectionKeyboardAction`/
  `menuDirectionGamepadButtons` em `inputSettings.ts`, mesmo
  helper dos painéis/categoria); sem ponte valem setas/d-pad,
  desvinculado nunca volta ao padrão falso e o analógico
  esquerdo (não remapeável) segue navegando. No teclado a
  direção navega título/pausa/painel/fim como o d-pad
  (`navigateMenu` único em `useGamepadNavigation.ts`: rola a
  região focada, ajusta range/select, senão anda o foco),
  repetindo ao segurar; jogando sem painel a seta segue
  movendo o Noé, e em campo editável a seta é do campo
  (caret/range/select). Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois nesta rodada)
  304.178 -> 304.562 B (+384 líquidos já com direção do
  gamepad e `navigateMenu` enxugados — custo declarado).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: testes novos em `inputSettings.test.ts` (padrões,
  remapeado, desvinculado, fiação; vermelho confirmado antes)
  e `gamepad.test.ts` (d-pad antigo não navega, analógico
  fica); suíte da lane `src/game` + `src/ui` **487/487
  verdes**; `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — Confirmar do menu pelo binding efetivo

- Resíduo fechado: MenuConfirm (Enter/A) era a última ação de
  menu declarada e remapeável sem consumo no teclado — só o
  Enter nativo do botão focado confirmava, então remapear não
  confirmava nada e desvincular não desligava. Agora
  `menuConfirmKeyboardAction` em `inputSettings.ts` lê o
  binding efetivo (sem ponte vale Enter; desvinculada nunca
  volta ao padrão falso) e a página confirma em título/pausa/
  painel/fim pelo mesmo `confirmMenu` do gamepad em
  `useGamepadNavigation.ts` (botão/link focado clica, input/
  select só foca, sem alvo entra no primeiro focável), uma
  vez só: o `preventDefault` mata o clique nativo do
  Enter/Espaço inclusive no repeat, e Enter remapeado/
  desvinculado não confirma pelo nativo. Jogando sem painel
  nada muda (Interact da cena, Enter nativo no HUD) e em
  campo editável a tecla é do campo. Nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois nesta rodada)
  304.562 -> 304.757 B (+195 líquidos já com o confirmar
  único teclado/gamepad enxugado — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `inputSettings.test.ts` (padrão,
  remapeado, desvinculado, fiação; vermelho confirmado
  antes); guarda antiga do confirmar em `gamepad.test.ts`
  atualizada p/ a função única; suíte da lane `src/game` +
  `src/ui` **488/488 verdes**; `tsc -p tsconfig.app.json`
  sem erro; scratch limpo.

## Agente 3 — Voltar/pausar no gamepad pelos dois conjuntos

- Resíduo fechado: no teclado voltar/pausar já liam os dois
  conjuntos (Gameplay Cancel/Pause e Menu MenuBack/MenuPause),
  mas no gamepad `menuGamepadButtons` lia só o Menu — remapear
  Cancel/Pause no controle não fazia nada, desvincular
  MenuBack/MenuPause desligava voltar/pausar no controle mesmo
  com Cancel/Pause ligados, e o HUD anunciava o botão de Pause
  (Gameplay) que não pausava. Agora voltar/pausar devolvem os
  botões dos dois conjuntos (deduplicados; desvincular um não
  desliga o outro) e `pressed` em `gamepad.ts` dispara em
  qualquer botão ligado da lista. Nenhuma regra mudou; animais
  não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois nesta rodada)
  304.757 -> 304.810 B (+53 líquidos — custo declarado). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: testes estendidos em `inputSettings.test.ts` (dois
  conjuntos, desvinculado de um não desliga o outro; vermelho
  confirmado antes) e `gamepad.test.ts` (lista dispara em
  qualquer botão ligado); suíte da lane `src/game` + `src/ui`
  **488/488 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — Confirmar de UI toca no bus Interface

- Resíduo fechado: o evento `ui-confirmar` existia no catálogo
  do núcleo e o slider Interface nas configurações, mas nada
  tocava no bus `ui` — o slider controlava silêncio, mesma
  classe das ações declaradas sem consumo. Agora
  `playUiConfirm` em `audioEngine.ts` toca um toque curto de
  madeira no bus `ui` e a página o dispara no clique de
  botão/link (mouse, Enter nativo e o clique programático do
  confirmar de menu/gamepad pelo mesmo evento, uma vez só).
  É som do menu, não do mundo: no título/pausa, com o motor
  suspenso, acorda só para o toque e volta a suspender; som
  essencial segue recusado na suspensão, inclusive durante
  esse acordar breve. Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois nesta rodada)
  304.810 -> 305.291 B (+481 líquidos já reusando o
  `suspend` existente p/ voltar a suspender — custo
  declarado). Teto de 1.850.000 B não subido; confirmação no
  build assentado com coordenação/QA.
- Prova: teste novo em `audioEngine.test.ts` (bus ui,
  título suspenso acorda e volta a suspender, essencial
  recusado; vermelho confirmado antes) e guarda de fiação em
  `panel-shell.test.ts`; suíte da lane `src/game` + `src/ui`
  **490/490 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — Porta do jogador toca no bus Trabalho

- Resíduo fechado: o evento `porta-madeira` existia no catálogo
  do núcleo e o slider Trabalho nas configurações, mas nada
  tocava no bus `trabalho` — o slider controlava silêncio, mesma
  classe do confirmar de UI da rodada anterior. Agora
  `playDoor` em `audioEngine.ts` toca rangido de madeira + peso
  da folha no bus `trabalho` (abrindo sobe, fechando assenta),
  disparado só no gesto real do jogador (`toggleDoor` na
  página: E/HUD); carregar/trocar de slot só posiciona a folha,
  sem som. É som do mundo, não do menu: título/pausa recusam
  sem acordar. Nunca é a selagem (Gn 7:16), que segue evento
  do núcleo. Nenhuma regra mudou; animais não tocados
  (pausados por ordem do dono).
- Ressalva: cues condicionais de obra/transporte
  (`trabalho-madeira`, `trabalho-betume-forja`,
  `transporte-carga`) seguem sem som — soar exige fonte
  visível declarada na cena, contrato ainda não ligado.
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois nesta rodada)
  305.291 -> 305.631 B (+340 líquidos; variante em tupla mediu
  305.635 B e foi revertida — custo declarado). Teto de
  1.850.000 B não subido; confirmação no build assentado com
  coordenação/QA.
- Prova: teste novo em `audioEngine.test.ts` (bus trabalho,
  abrir/fechar, suspenso recusa; vermelho confirmado antes) e
  guarda de fiação em `panel-shell.test.ts`; suíte da lane
  `src/game` + `src/ui` **491/491 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — Fogo do altar toca no ambiente contínuo

- Resíduo fechado: o loop `altar-fogo` existia no catálogo do
  núcleo (beat 17, bus ambiente), mas a cena sonora do pouso só
  tinha rio/mata — o fogo visível na cena do altar era mudo e o
  slider Ambiente não o alcançava, mesma classe dos buses sem
  som. Agora o beat 17 (altar erguido, antes da oferta no 18)
  é cena sonora própria `altar` em `audioSettings.ts`, com
  camada `altar-fogo` de crepitar em ruído filtrado no bus
  ambiente em `audioEngine.ts`, só nesse beat; rio/mata do
  pouso seguem, e na oferta/aliança (18–19) volta o pouso sem
  repetir o fogo como sistema. Nota de áudio das configurações
  declara o fogo PT/EN. Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois)
  305.631 -> 305.741 B (+110 líquidos já com o nível do altar
  herdando o pouso nas demais camadas — custo declarado). Teto
  de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: testes estendidos em `audioEngine.test.ts` (beat 17
  altar, 18–19 pouso, fogo só no altar; vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **491/491
  verdes**; `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — Chuva e vento da baixa tocam no ambiente contínuo

- Resíduo fechado: os loops essenciais `chuva-casco` (beats
  10–11) e `vento-baixa` (12–14) existiam no catálogo do núcleo,
  mas só soavam no one-shot do marco (selagem, 40/223 dias) — o
  ambiente contínuo da viagem era o interior genérico do beat 10
  ao 15, sem chuva nem vento, e o slider Ambiente não os
  alcançava como fundo, mesma classe do fogo do altar. Agora
  beats 10–11 são cena sonora `chuva` e 12–14 cena `baixa` em
  `audioSettings.ts`, com camadas `chuva-casco`/`vento-baixa` de
  ruído filtrado no bus ambiente em `audioEngine.ts`, só nessas
  cenas; madeira e animais do interior seguem nas duas
  (animais-dentro 10–15) e o interior genérico fica sozinho no
  beat 15. Legenda essencial dos marcos segue como estava —
  fundo não é informação nova. Nota de áudio das configurações
  declara chuva/vento PT/EN. Nenhuma regra mudou; animais não
  tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois)
  305.741 -> 305.979 B (+238 líquidos; variante em tabela de
  cenas mediu 305.990 B e foi revertida — custo declarado).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: testes estendidos em `audioEngine.test.ts` (cenas por
  beat, camadas só na própria cena, interior herdado, rio fora;
  vermelho confirmado antes); suíte da lane `src/game` +
  `src/ui` **491/491 verdes**; `tsc -p tsconfig.app.json` sem
  erro; scratch limpo.

## Agente 3 — Mundo voltando toca no ambiente contínuo

- Resíduo fechado: o loop `arco-mundo` existia no catálogo do
  núcleo (beats 18–19, bus ambiente), mas a oferta/aliança e o
  modo livre soavam o pouso genérico do beat 16 — o mundo
  voltando era mudo como camada própria, mesma classe do fogo
  do altar e da chuva/vento. Agora beats 18–19 são cena sonora
  `arco` em `audioSettings.ts`, com camada `arco-mundo` de vento
  aberto/aves em ruído filtrado no bus ambiente em
  `audioEngine.ts`, só nesses beats; rio/mata do pouso seguem e
  o fogo do altar não vaza para a aliança. Sem acorde de
  recompensa: o sinal é visual e dado (Gn 9:8–17), o som é só o
  mundo voltando em nível de fundo. Nota de áudio das
  configurações declara o arco PT/EN. Nenhuma regra mudou;
  animais não tocados (pausados por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois)
  305.979 -> 306.122 B (+143 líquidos; variante em tabela de
  cenas mediu 306.124 B e níveis esparsos quebraram o typecheck
  — revertidas, custo declarado). Teto de 1.850.000 B não
  subido; confirmação no build assentado com coordenação/QA.
- Prova: testes estendidos em `audioEngine.test.ts` (cena por
  beat, camada só no arco, pouso herdado, fogo fora; vermelho
  confirmado antes); suíte da lane `src/game` + `src/ui`
  **491/491 verdes**; `tsc -p tsconfig.app.json` sem erro;
  scratch limpo.

## Agente 3 — Águas em deriva tocam no ambiente contínuo

- Resíduo fechado: o loop `aguas-deriva` existia no catálogo do
  núcleo (beats 11–12, bus ambiente), mas só soava no one-shot do
  marco (águas prevalecendo) — a deriva contínua era muda como
  camada própria, mesma classe do fogo do altar, da chuva/vento
  e do arco. Como chuva-casco (10–11), deriva (11–12) e
  vento-baixa (12–14) se sobrepõem, os beats 11–12 ganharam cena
  sonora de deriva de cada lado (`chuva-deriva`/`baixa-deriva`
  em `audioSettings.ts`, tabela de beats 10–14), com camada
  `aguas-deriva` de ruído grave filtrado no bus ambiente em
  `audioEngine.ts`, só nessas cenas: sob a chuva no 11, sob o
  vento no 12, sem vazar para o 10 nem para o 13–14; madeira e
  animais do interior seguem nas duas (animais-dentro 10–15).
  Nota de áudio das configurações declara a deriva PT/EN.
  Nenhuma regra mudou; animais não tocados (pausados por ordem
  do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois)
  306.122 -> 306.319 B (+197 líquidos já com a tabela de beats e
  os níveis herdando chuva/vento/interior — custo declarado).
  Teto de 1.850.000 B não subido; confirmação no build assentado
  com coordenação/QA.
- Prova: testes estendidos em `audioEngine.test.ts` (cena por
  beat 10–14, camada só nas cenas de deriva, chuva/vento sem
  vazar de lado, interior herdado; vermelho confirmado antes);
  suíte da lane `src/game` + `src/ui` **491/491 verdes**;
  `tsc -p tsconfig.app.json` sem erro; scratch limpo.

## Agente 3 — Terra seca toca no ambiente contínuo

- Resíduo fechado: o loop `saida-terra` existia no catálogo do
  núcleo (beats 15–16, bus ambiente), mas só soava no one-shot do
  marco — a cobertura removida (15, terra secando vista de
  dentro, Gn 8:13) soava o interior genérico e a saída (16) o
  pouso genérico, mesma classe do fogo do altar, da chuva/vento,
  do arco e da deriva. Agora o beat 15 é cena sonora `saida` em
  `audioSettings.ts`, com camada `saida-terra` de ar aberto em
  ruído filtrado no bus ambiente em `audioEngine.ts`, só nos
  beats 15–16: por dentro no 15, sob madeira/animais do interior
  herdados e sem rio/mata; fora no 16, sob rio/mata do pouso e
  sem interior. Altar/arco declaram 0 para não herdar o pouso
  como sistema. Nota de áudio das configurações declara a terra
  seca PT/EN. Nenhuma regra mudou; animais não tocados (pausados
  por ordem do dono).
- JS: entrada isolada `ArcaPage` (esbuild bundle+minify, ESM,
  cena/libs externas, mesmo método antes/depois)
  306.319 -> 306.458 B (+139 líquidos — custo declarado).
  Teto de 1.850.000 B não subido; confirmação no build
  assentado com coordenação/QA.
- Prova: testes estendidos em `audioEngine.test.ts` (cena do
  beat 15, camada só em saida/pouso, interior herdado no 15,
  rio fora, altar/arco sem vazamento; vermelho confirmado
  antes); suíte da lane `src/game` + `src/ui` **491/491
  verdes**; `tsc -p tsconfig.app.json` sem erro; scratch limpo.
