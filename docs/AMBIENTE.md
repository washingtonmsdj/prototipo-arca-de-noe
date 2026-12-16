# Ambiente do canteiro (frente 5 — mundo/canteiro/ambiente)

Componente de ambiente pronto para plugar na cena `/arca` (rodadas 1–10;
o ambiente já foi integrado pela frente 1 em estado neutro, o canteiro
vivo, o interior vivo, o cenário do pouso e a vida visual ainda não).
Arquivos:

- `src/arca/environment-config.ts` — bounds, exclusões, scatter determinístico,
  paleta de hora do dia e orçamento. Puro, sem Three.js, testável.
- `src/arca/environment-scene.tsx` — `<ArcaEnvironment />`: céu, névoa, luz,
  anel de mata distante, colinas e continuação do rio.
- `src/arca/environment-canteiro-config.ts` — layout puro do canteiro vivo
  (andaime, estoques, forja, poço, aldeia, caminhos) e orçamento medido.
- `src/arca/environment-canteiro.tsx` — `<ArcaCanteiroVivo />` instanciado
  por tipo de peça, pronto para plugar.
- `src/arca/environment-interior-config.ts` — layout puro do interior vivo
  (luz da tsohar, feixes/poeira, lamparinas, estoque, tanques, compostagem).
- `src/arca/environment-interior.tsx` — `<ArcaInteriorVivo />` instanciado.
- `src/arca/environment-pouso-config.ts` — layout puro do cenário do pouso
  (terra alta lavada, leito da arca, altar, acampamento, plantio, rebanho).
- `src/arca/environment-pouso.tsx` — `<ArcaPouso />`: terreno deslocado com
  cor por vértice + peças instanciadas, pronto para plugar.
- `src/arca/environment-config.test.ts` — 22 testes (exclusão, determinismo,
  orçamento, paleta, sol, clima, águas, epílogo).
- `src/arca/environment-canteiro.test.ts` — 6 testes (exclusão casco/rampa,
  determinismo, orçamento, andaime e estoques por progresso).
- `src/arca/environment-interior.test.ts` — 6 testes (fases, corredor livre,
  orçamento, estoque/água/compostagem ao longo do ano).
- `src/arca/environment-pouso.test.ts` — 6 testes (ordem das fases,
  determinismo, casco livre, orçamento, altar/plantio/rebanho, terreno).
- `src/arca/environment-life-config.ts` — layout puro da vida visual
  (fontes de fumaça por fase, pássaros distantes, insetos/poeira).
- `src/arca/environment-life.tsx` — `<ArcaVidaVisual />` animado no
  shader (pontos + instanciado), pronto para plugar.
- `src/arca/environment-life.test.ts` — 5 testes (neutro, fontes por
  fase, determinismo/fora do casco, hora/chuva, orçamento).

## O que já existia (e por isso não foi duplicado)

Bounds medidos nos GLBs de runtime em 2026-12-15:

| Asset | Bounds | Conteúdo relevante |
|---|---|---|
| `terreno-canteiro-v2.glb` | x ±210, z ±161, y −3,7…32 | 380 árvores (`TREE_*`), 44 rochas, rio `Agua_Corrente_Blocagem` em x 137–165, y −2,5…−1,5; pátio de trabalho em y ≈ −0,3, z até ~82 |
| `arca-exterior-runtime-v1.glb` | 300 × 50 × 30 côvados (135 × 22,5 × 13,5 m no côvado adotado de 0,45 m; faixa de interpretação 135–156 m) | porta/rampa em x ≈ −55, z > 11 |

Ou seja: **dentro** do canteiro já há mata, rocha e água. O que faltava era
fechar o horizonte além da borda do GLB (hoje a cena termina em fundo chapado
`#aab5a1`) e dar hora do dia coerente. É só isso que este componente faz.

O mundo procedural de `src/world/` é o laboratório de 44 m — importar
`forestInstances`/`seeded` de `src/world/terrain.ts` arrastaria a geração
inteira dele para o chunk da arca. Em vez disso, o componente reusa:

- o **padrão** de instancing de `src/world/GeneratedEnvironment.tsx`
  (tronco + copa em `InstancedMesh`, mata clara/escura), na escala do canteiro;
- o **RNG** do projeto direto da fonte (`vendor/pilgrimage/lib/game/rng`),
  mesma que `terrain.ts` usa — scatter determinístico por seed, sem
  `Math.random`.

## O que o componente entrega

- **Céu/hora do dia**: esfera com shader de gradiente + disco do sol, sem
  textura. `timeOfDay` (0–24, padrão 10h) e `animateHoursPerSecond` opcional
  para o relógio andar; mutação via refs, sem re-render por frame.
- **Névoa e luz coerentes**: céu, névoa, sol, hemisfério, ambiente e cor do
  chão saem da mesma paleta interpolada (`paletteAt`), 7 quadros-chave
  (amanhecer → meio-dia → entardecer → noite). Às **10h a paleta reproduz a
  iluminação atual da `ArcaScene`** (névoa `#aab5a1` 190–620, sol 2,3,
  hemisfério `#fff0d9/#73604b` 1,1, ambiente 1,05, sombra 2048/±240 m) —
  plugar não muda o visual padrão, só adiciona o entorno.
- **Vegetação instanciada**: anel de mata fora do terreno (elipse 400×335 m),
  árvores de 8–15 m, com exclusões declaradas em `CANTEIRO_BOUNDS`:
  terreno+14 m de margem, arca+rampa+pátio (x −125…85, z −45…95) e corredor
  do rio (x 128–174). Teste garante que nenhuma instância invade.
- **Água**: o rio do GLB continua para além do terreno (mesmo corredor
  x 128–174, superfície y −1,6, até z ±430) com shader de fluxo simples.
  Dentro do canteiro, quem manda continua sendo o `Agua_Corrente_Blocagem`.
- **Horizonte**: disco de chão (r 720 m, y −3,9, abaixo do ponto mais baixo
  do GLB) + colinas instanciadas a 400–600 m, tingidos pela paleta e
  dissolvidos na névoa.

Tudo com `userData.noCollision`, para a `SceneCollision` ignorar.

## Orçamento medido

Por construção (contagens × triângulos das geometrias declaradas), travado
por teste em `environmentBudget()`:

| Qualidade | Árvores | Rochas | Colinas | Draw calls | Triângulos |
|---|---|---|---|---|---|
| baixa | 320 | 48 | 16 | 7 | 15.904 |
| media | 620 | 84 | 22 | 7 | 29.908 |
| alta (padrão) | 900 | 120 | 28 | 7 | 43.032 |

7 draw calls = céu, chão, rio, troncos, copas, rochas, colinas. Nenhum projeta
sombra: o anel fica fora da câmera de sombra atual (±240 m), projetar seria
custo sem pixel — só recebe. Para referência, o exterior da arca sozinho tem
~1,0 M de triângulos e 1.127 meshes; o ambiente inteiro custa ~4% disso em
triângulos e 7 calls. Alvo Steam/desktop: folgado em qualquer GPU integrada
recente; a qualidade baixa existe para a demo web.

## Como plugar na ArcaScene (próxima rodada, fora desta lane)

Em `src/arca/ArcaScene.tsx`, substituir o `<ArcaLighting />` pelo ambiente —
**não** somar os dois, senão duplica luz/névoa e o contrato de sombra
estática:

```tsx
import { ArcaEnvironment } from "./environment-scene"

// dentro de ArcaScene, no lugar de <ArcaLighting />:
<ArcaEnvironment timeOfDay={10} quality="alta" />
```

Notas de integração:

- O componente já assume o contrato atual de sombra (`autoUpdate=false`,
  `needsUpdate` sob demanda; com relógio animado, atualiza quando o sol anda
  > 0,01h) e restaura `scene.fog`/`autoUpdate` ao desmontar.
- Câmera: céu r 900 m e chão r 720 m cabem no `far` atual (1500 no
  `NoePlayer`, 2000 no `ArcaPage`). Se um dia o `far` cair, reduzir junto.
- Expor `timeOfDay` no painel da `ArcaPage` (slider 5,5–21h) é o passo de UX
  natural; o padrão 10h mantém o visual conhecido.
- Prova visual pendente: screenshot antes/depois no PC do dono (a VM de
  análise não tem GPU; render por software não é prova de visual nem de FPS).

## Clima (rodada 2): chuva se aproximando

Direção do dono (2026-12-15): seguir a base bíblica e aprofundar o que
fica em aberto nela, sem lore inventada (ver `docs/BASE-BIBLICA.md`, da
frente 9). Neste sistema, a separação é:

- **Texto**: o relato afirma chuva sobre a terra no dilúvio (Gn 7) — é
  dessa pressão narrativa que o clima nasce: o céu fechando sobre o
  canteiro enquanto a arca ainda está em terra seca.
- **Inferência visual**: nuvens se juntando, vento levantando, névoa
  fechando e as primeiras gotas são a tradução visual de "a chuva se
  aproxima" — fenômenos comuns, sem fantasia genérica (nada de céu
  roxo, raios mágicos ou presságios inventados).
- **Fora do escopo/especulação** (rodada 2): o clima sozinho não retratava
  o dilúvio em si nem decidia cronologia. As águas subindo entraram na
  rodada 3 (abaixo), ainda sem decidir cronologia — quem controla quando
  a chuva e as águas vêm é o gameplay, via props.

Só o tempo fechando sobre o canteiro, controlado por prop:

```tsx
<ArcaEnvironment timeOfDay={10} rainIntensity={0.6} />
// vento sem chuva: windIntensity={0.8}; sem a prop, o vento nasce da chuva
```

- **`rainIntensity` 0–1, padrão 0 = rodada 1**: paleta devolvida intacta
  (mesma referência, travado por teste), nuvens/chuva nem são desenhadas,
  copas paradas. Combinável com qualquer `timeOfDay`: `paletteWithRain`
  escurece céu/névoa para cinza-azulado, fecha a névoa (far −68% em chuva 1,
  piso de 190 m para a arca de 300 côvados — 135 m no côvado adotado
  de 0,45 m, faixa 135–156 m — nunca sumir), enfraquece o sol (−72%)
  e tinge o chão de molhado.
- **Nuvens procedurais**: puffs icosaédricos achatados instanciados
  (90/140/200 por qualidade), aglomerados determinísticos a 150–235 m,
  base escura, derivando com o vento. A cobertura satura em chuva ≈ 0,63 —
  a nuvem chega antes da chuva cheia.
- **Vento nas copas**: balanço injetado no vertex shader do material
  existente das copas (`onBeforeCompile`, fase pela posição da instância,
  base fixa/topo balança) — **0 draw calls novos**. Amplitude máxima
  ≈ 0,2 m no topo em vento 1.
- **Chuva instanciada**: riscos billboard em shader (1.500/3.000/5.000
  gotas), queda com wrap e inclinação pelo vento, cilindro r=120 m sobre
  arca/canteiro. Com a câmera dentro da arca (|x|<67, |z|<11,5, y<13,5) a
  chuva some — não chove sob o teto. Limitação conhecida: de fora, gotas
  atrás da arca são ocluídas pelo depth normalmente; não há respingo no
  chão nem som (fora do escopo).

Orçamento com clima (`environmentWeatherBudget`, travado por teste):

| Qualidade | Chuva 0 | Chuva 1 (draw calls) | Chuva 1 (triângulos) |
|---|---|---|---|
| baixa | 7 calls / 15.904 tris | 9 | 20.704 |
| media | 7 calls / 29.908 tris | 9 | 38.708 |
| alta (padrão) | 7 calls / 43.032 tris | 9 | 57.032 |

Os +2 calls são nuvens e chuva; contagens ativas escalam com a
intensidade (`InstancedMesh.count`), então chuva 0,5 custa metade das
gotas. Nenhum projeta sombra. Prova visual/FPS continua pendente do PC
do dono, igual à rodada 1 — em especial conferir o balanço das copas e
a opacidade das nuvens contra o céu de cada hora.

## Águas do relato (rodada 3)

Alinhado a `docs/BASE-BIBLICA.md` §1.4: em Gn 7:11 a água vem de **duas
direções** — de cima ("janelas dos céus", o `rainIntensity` da rodada 2) e
de baixo ("fontes do grande abismo", o `floodLevel` desta rodada). Os 40
dias de chuva ficam dentro dos 150 de águas prevalecentes (Gn 7:12/7:24);
a cronologia é do núcleo de gameplay (frente 4), aqui é só tradução
visual de nível para cota. O nível 1 **não** é a cota literal de 15
côvados acima dos montes (Gn 7:20): é "águas prevalecem ao redor do
casco" — flutuar a arca é decisão de gameplay/integração.

```tsx
<ArcaEnvironment timeOfDay={10} rainIntensity={0.8} floodLevel={0.45} />
```

- **`floodLevel` 0–1, padrão 0 = rodadas 1–2**: orçamento devolvido
  idêntico ao de clima (travado por teste), nada de lâmina/poças/
  detritos/lama desenhado, rio na cota e largura originais.
- **Estágios** (`floodStage`): `seco` → `rio-subindo` (<0,28, cota sai de
  −1,6 m em direção à margem) → `transbordando` (<0,5, rio avança para
  oeste com a margem leste fixa, borda oeste chega a x≈27 em nível 1,
  correnteza e espuma crescem) → `lamina-no-canteiro` (<0,82, superfície
  contínua sobre o pátio) → `aguas-prevalecem` (cota 5,6 m em nível 1).
- **Poças** instanciadas no pátio aparecem cedo e saturam em ≈0,45, fora
  do casco e do corredor da rampa (teste de exclusão). A lâmina tem
  recorte do casco no shader — a arca é selada, água não entra; e a chuva
  já sumia com a câmera dentro (rodada 2).
- **Detritos** (tábuas/troncos instanciados, deriva em +z com wrap e
  balanço no shader) só depois do transbordo (>0,3), nascendo no
  corredor do rio e nas planícies leste/oeste — x fixo fora da faixa do
  casco, então nada atravessa a arca.
- **Recuo com lama**: a cena guarda o pico já visto; quando o nível cai
  abaixo dele, `mudFactor` liga manchas de lama/margem molhada
  instanciadas e escurece o chão distante. Sem água nova, o pico decai
  (~3 min) e a lama seca de volta ao padrão. Vento que faz as águas
  baixarem (Gn 8:1) é o `windIntensity` já existente, combinável.

Orçamento com águas (`environmentFloodBudget`, travado por teste): +4
draw calls (lâmina, poças, detritos, lama), nenhum projeta sombra.

| Qualidade | Águas 0 | Nível 1 (draw calls) | Nível 1 (triângulos, sem chuva) |
|---|---|---|---|
| baixa | 7 calls / 15.904 tris | 11 | 18.496 |
| media | 7 calls / 29.908 tris | 11 | 33.620 |
| alta (padrão) | 7 calls / 43.032 tris | 11 | 47.864 |

Com chuva 1 junto, somam os +2 calls do clima (13 no total na alta,
61.864 tris). Prova visual/FPS segue pendente do PC do dono: conferir
cota contra o berço/rampa, recorte do casco e leitura da lama no recuo.


## Epílogo visual (rodada 4): arco, pós-chuva, terra secando, ave

Na ordem de Gn 8–9: vento e águas baixando (8:1), corvo e pomba de sete
em sete dias (8:6–12), terra seca à vista (8:13–14) e o arco nas nuvens
como sinal da aliança (9:8–17). Tudo por props, padrão neutro travado
por teste; quem encadeia os beats é o gameplay. O arco é dado, não
conquistado (`docs/BASE-BIBLICA.md` §1.5) — intensidade é apresentação,
não recompensa farmável.

```tsx
<ArcaEnvironment
  timeOfDay={17.5}
  rainbowIntensity={0.9}
  clearingIntensity={1}
  dryingIntensity={0.7}
  birdState="volta-com-ramo"
  birdKind="pomba"
/>
```

- **`rainbowIntensity` 0–1, padrão 0 = nenhum arco desenhado**: anel com
  shader de espectro (vermelho por fora, violeta por dentro) + arco
  secundário fraco de cores invertidas, **1 draw call**, 192 tris. Fica
  de frente para a câmera com o centro afastado na direção oposta, base
  dissolvendo no horizonte e o pé ocluído pelas colinas. Não é o arco
  físico a 42° do ponto antissolar — é leitura visual do sinal; com
  `clearingIntensity` o sol baixo aproxima a cena da condição real.
- **`clearingIntensity` 0–1, padrão 0 = paleta intacta** (mesma
  referência): luz pós-chuva — névoa abrindo (far +75%, near +90% em 1),
  céu lavado de azul, sol mais quente/presente e **elevação descendo**
  para o dourado sem mudar o azimute da hora (sol já baixo não sobe).
  Combinável com hora e chuva; o epílogo normalmente roda com chuva 0.
- **`dryingIntensity` 0–1, padrão 0 = neutro**: terra secando e
  verdejando após o recuo — chão sai do marrom de lama para terra seca
  e verde novo (`groundColorDrying`), lama clareia e apaga, poças
  somem, copas e colinas tingem de verde novo. **0 draw calls** (só
  paleta/material). Combinável com o `floodLevel` caindo e a lama da
  rodada 3: recuo → lama → secagem → verde.
- **`birdState`/`birdKind`**: voo simples da pomba/corvo controlado por
  estado — `"ausente"` (padrão, nada desenhado), `"sai"`, `"volta"`,
  `"volta-com-ramo"` (ramo de oliveira no bico, Gn 8:11) e
  `"nao-volta"` (some no horizonte). Trajetória pura e testável em
  `birdPoseAt` (curva abertura→horizonte, 14 s, ease nas pontas, pouso
  na abertura com asas paradas); o componente exportado
  `ArcaBirdFlight` só percorre a curva uma vez por mudança de estado.
  O ponto da abertura é leitura visual — o texto não fixa a janela
  (`docs/BASE-BIBLICA.md` §2). Teto de **6 draw calls** e ~250 tris
  (corpo, cabeça, 2 asas, cauda, ramo), plumagem branca ou preta.

Orçamento do epílogo (`environmentEpilogueBudget`, travado por teste):
arco 0 + ave ausente devolve exatamente o orçamento das rodadas 1–3.

| Qualidade | Neutro | Arco + ave (draw calls) | Arco + ave (triângulos) |
|---|---|---|---|
| baixa | 7 calls / 15.904 tris | 14 | 16.346 |
| media | 7 calls / 29.908 tris | 14 | 30.350 |
| alta (padrão) | 7 calls / 43.032 tris | 14 | 43.474 |

Prova visual segue pendente do PC do dono: leitura do arco contra o céu
de cada hora, tamanho da ave na abertura e o verde novo sem saturar.


## Canteiro vivo (rodada 5)

Componente separado, pronto para plugar e **ainda não integrado** na
`ArcaScene` (arquivo de outra frente). Vestuário do canteiro e da aldeia
a partir de `docs/OFICIOS.md` e `docs/MUNDO.md`: o texto nomeia materiais
e ofícios (gofer/betume Gn 6:14, estoque Gn 6:21, tendas/forja Gn 4:20–22
— camada T); cada objeto concreto é repertório do Crescente Fértil como
inferência declarada (I). Nada da lista de proibições de OFICIOS §13.

```tsx
import { ArcaCanteiroVivo } from "./environment-canteiro"

<ArcaCanteiroVivo workProgress={0.55} quality="alta" />
```

- **Andaimes de varas amarradas** nos dois costados (sul sem invadir a
  rampa/porta): postes, pisos de prancha, guarda-corpo, escoras, escadas
  de mão com degraus amarrados e nós de corda visíveis. Sem guindaste,
  roldana composta ou andaime metálico (OFICIOS §5).
- **Pátio de trabalho**: tábuas secando com espaçadores, pilha de troncos,
  cavaletes de desdobro e serragem no chão; **betume** em potes escuros
  com caldeirão aquecido sobre fogo baixo em tripé, longe da madeira seca;
  **estoque de alimento** em tulha elevada com jarros selados com barro,
  sacos e fardos de feno — sem vinho e sem carne antes do dilúvio
  (Gn 9:3,20).
- **Forja simples de bronze**: fornalha baixa de barro, fole de couro,
  bigorna-bloco de pedra com peça de bronze, jarro de têmpera, monte de
  carvão vegetal (OFICIOS §7). **Poço** de pedra com travessa, corda,
  balde e cocho.
- **Aldeia ao fundo** (z ≈ 95–130, visível mas não colada, MUNDO §2.2):
  casas de barro de pátio com telhado plano de vigas e junco, porta baixa
  e janela sem vidro; tendas de pelo de cabra com cordas; curral de cerca
  de galhos, eira com monte de grão, varal de lã/linho e fumaça de forno
  e forja como sinais de vida. Sem monumental, telha ou rua calçada.
- **Caminhos batidos** nos três trajetos de MUNDO §2.3: aldeia ↔ canteiro
  (termina ao sul da rampa), canteiro ↔ rio e canteiro ↔ mata.
- **`workProgress` 0–1 é o relógio visual da obra**: o andaime cresce em
  cobertura e níveis (1→3 pisos) e é desmontado por trechos no
  acabamento; a madeira do pátio diminui, o alimento armazenado cresce
  rumo ao embarque e o betume tem pico na calafetagem. A aldeia não muda.
  Quem decide o progresso é o gameplay; aqui é só apresentação.

Orçamento medido (`canteiroBudget`, travado por teste): um `InstancedMesh`
por tipo de peça — varas, tábuas/barro, jarros, cones, caminhos, fogo e
fumaça = **7 draw calls** (4 no shadow pass, pois o canteiro está dentro
da câmera de sombra). Tudo `noCollision`.

| Qualidade | Progresso 0 | Progresso 0,55 (peças/tris) | Progresso 1 |
|---|---|---|---|
| baixa | 476 / 11.392 | 811 / 20.818 | 519 / 14.884 |
| media | 575 / 14.004 | 907 / 24.256 | 609 / 18.266 |
| alta (padrão) | 686 / 16.784 | 1.009 / 27.400 | 702 / 21.676 |

Limites honestos: o layout assume pátio/aldeia em y ≈ −0,3 (cota medida
do GLB no pátio); a cota do terreno sob a aldeia (z > 90) e a leitura
visual de andaime/aldeia precisam de conferência no PC do dono na
integração — a VM não tem GPU. Fogo e fumaça são os únicos elementos
animados (pulso de emissivo/opacidade, sem alocação por frame).

## Interior vivo (rodada 6)

Componente separado, pronto para plugar e **ainda não integrado** na
`ArcaScene` (arquivo de outra frente). O ano dentro como cenário
instanciado, a partir de `docs/ANO-DENTRO.md`: três pavimentos,
*tsohar*, porta fechada e alimento armazenado são T (Gn 6:15–21;
7:16); lamparina, captação/tanque, cama seca e compostagem selada são
I declarado; quantidades e ritmos são E. Nada de pedra luminosa,
alçapão de refugo ou anacronismo (OFICIOS §13).

```tsx
import { ArcaInteriorVivo } from "./environment-interior"

<ArcaInteriorVivo phase="aguas" timeOfDay={10} quality="alta" />
```

- **Luz da tsohar por pavimento e hora** (`interiorState(phase,
  timeOfDay)`, puro e testado): superior claro, intermediário em
  penumbra, inferior quase escuro (às 10h na deriva: 0,78 / 0,35 /
  0,12). Chuva é cinzenta o dia todo; cobertura removida (Gn 8:13) é o
  momento mais claro do ano. Três luzes pontuais de pavimento carregam
  o gradiente — dentro nunca é "dia de laboratório".
- **Feixes com poeira**: com sol direto, feixes inclinados da faixa ao
  piso do superior (eco fraco no intermediário) e poeira suspensa
  derivando dentro deles; somem à noite e quase somem na chuva. A
  inclinação atravessa o dia com a hora.
- **Lamparinas de óleo** em suporte de barro ao longo do corredor,
  longe da cama seca: acendem à noite, na penumbra e na chuva
  (chama tremulando, sem alocação por frame).
- **Tulhas e jarros de estoque** nas bordas do corredor dos três
  pavimentos, selados com barro: os jarros visíveis **esvaziam ao
  longo das fases** (estoque 0,94 na chuva → 0,17 na espera) — o ano se
  lê no mundo, sem barra de dias restantes.
- **Tanques de água por pavimento** revestidos de betume, com
  canaleta de captação descendo da faixa, baldes ao lado e cocho ao
  longo do corredor; o nível baixa de 1,0 (captação na chuva) a 0,42.
- **Cama seca e compostagem selada**: montes de palha/serragem nas
  extremidades e três baias de compostagem no inferior com tampa,
  cobertura de substrato e selo de betume, enchendo de 0,12 a 0,95 ao
  longo do ano (ANO-DENTRO §6; a porta fechada por Deus veda descarte
  pela lateral). Canto da família no superior leste: esteiras, mantos
  e mesa baixa.

Geometria medida do repo: pisos em y ≈ 0,65 / 4,85 / 9,05, módulos a
partir de |z| = 4,46. As peças moram nas bordas do corredor
(|z| ≈ 3,4–4,2) e nas extremidades, com a passagem |z| < 2,6 livre —
travado por teste. Na integração, conferir contra baias/áreas de
serviço e decidir se as luzes de pavimento substituem algum fill da
cena; intensidade em unidades físicas precisa de conferência visual
no PC (VM sem GPU).

Orçamento medido (`interiorBudget`, travado por teste): um
`InstancedMesh` por tipo de peça — tábuas, jarros, varas/canaletas,
cama, chama, feixe, poeira e água = **até 8 draw calls** (4 no shadow
pass; à noite caem feixe/poeira e são 6) + 3 luzes pontuais. Tudo
`noCollision`.

| Qualidade | Chuva 10h | Deriva 10h (peças/tris) | Deriva 22h | Espera 10h |
|---|---|---|---|---|
| baixa | 399 / 9.688 | 502 / 9.020 | 337 / 8.320 | 415 / 6.212 |
| media | 760 / 19.864 | 930 / 17.304 | 598 / 15.880 | 693 / 9.456 |
| alta (padrão) | 900 / 23.704 | 1.243 / 21.836 | 706 / 19.552 | 934 / 11.540 |

## Cenário do pouso (rodada 7)

Segundo cenário, separado do vale da obra como o texto separa construção
e repouso (`docs/MUNDO.md` §8, `docs/DEPOIS-DA-SAIDA.md`). "Montes de
Ararate" é região (Gn 8:4 — T), não pico: planalto alto genérico,
cristas largas no horizonte com neve só longe, **sem cone reconhecível,
placa, coordenada, relíquia, ruína para saquear ou fóssil**. A arca em
si é o GLB existente; o cenário traz o leito de repouso e exporta
`ARK_REST` (posição + inclinação leve) para a integração posicionar o
modelo sobre os apoios, junto do ambiente exterior (céu/hora/arco).

```tsx
import { ArcaPouso } from "./environment-pouso"
import { ARK_REST } from "./environment-pouso-config"

<ArcaPouso phase="altar" quality="alta" />
// GLB do exterior em ARK_REST.position / ARK_REST.rotation
```

- **Terra alta lavada**: malha de terreno deslocada (`pousoGroundY`:
  planalto firme sob o casco, vale ao sul, encosta ao norte) com cor por
  vértice por fase (`pousoGroundColor`): lama e terra lavada na saída,
  verdejando em manchas até o modo livre. Placas de lama, poças que
  somem, pedra exposta, troncos encalhados, capim pioneiro, zimbro
  rasteiro, córrego de degelo a leste e a oliveira brotando na encosta
  abrigada (o ramo de Gn 8:11).
- **Arca repousada**: apoios de pedra e tronco sob o casco inclinado,
  rampa de terra e pedra descendo da porta, troncos encostados pelo
  recuo. Nada de cenário atravessa a pegada do casco (travado por teste).
- **Fases na ordem do texto** (Gn 8:17–20), por prop `phase`:
  - `saida` — rebanho ainda perto da rampa saindo por levas, rastros de
    descida e dispersão, acampamento mínimo (2 tendas), altar ainda não
    levantado (só o lugar limpo e pedras soltas), plantio zero;
  - `altar` — altar de pedras do lugar construído em camadas
    irregulares, com fogo e fumaça sóbrios (sem gore), acampamento
    crescendo, primeiros sulcos e brotos;
  - `modo-livre` — altar mantido com cinza e lenha ao lado, **sem
    repetir sacrifício**; tendas e uma casa de barro de pátio (sem
    fundar cidade), varal, curral de cerca de galhos, plantio verde
    cercado com mudas de oliveira/figueira (**sem vinha na v1**),
    rebanho pastando com crias. A arca continua marco, não desmontada.
- **Rebanho solto como cenário**: ovelhas/cabras de corpo, cabeça e
  pernas instanciados, pastando de cabeça baixa ou alerta; dispersão se
  lê por rastros e presença decrescente, sem radar nem coleção
  (DEPOIS §3). Animais de verdade são lane da frente 3.

Orçamento medido (`pousoBudget`, travado por teste): 7 tipos instanciados
+ terreno = **8 draw calls** (4 no shadow pass), tudo `noCollision`.

| Qualidade | Saída (peças/tris) | Altar | Modo livre |
|---|---|---|---|
| baixa | 459 / 12.516 | 567 / 15.124 | 934 / 24.758 |
| media | 624 / 18.560 | 726 / 21.272 | 1.114 / 31.606 |
| alta (padrão) | 751 / 25.060 | 860 / 28.100 | 1.304 / 39.958 |

Limites honestos: sem prova visual/FPS (VM sem GPU) — conferir no PC a
leitura da inclinação contra o GLB, a rampa de terra encostando na porta
e o verde sem saturar. A colisão do terreno novo é decisão de integração
(o cenário é visual, `noCollision`); idem trocar o terreno do canteiro
por este ao mudar de beat.

## Estações do vale (rodada 8)

O ano de duas estações de `docs/MUNDO.md` §6 como prop visual, sem
integrar na `ArcaScene` (a integração só passa a prop; o padrão não
muda nada). Gn 8:22 (T) promete a alternância; a forma concreta —
primeiras chuvas, inverno frio e chuvoso, primavera curta e verde,
verão quente e seco — é o regime do repertório (I). A divisão
rabínica em seis estações é R e fica no códice, não na cena. Estação
não é presságio: inverno chuvoso é inverno, nunca "o dilúvio está
chegando" (MUNDO §6.2).

```tsx
<ArcaEnvironment season="inverno-chuvoso" seasonIntensity={0.8} />
<ArcaCanteiroVivo season="inverno-chuvoso" seasonIntensity={0.8} />
```

- **Contrato puro** (`environment-config.ts`): `ValleySeason`
  (`"neutra" | "primeiras-chuvas" | "inverno-chuvoso" | "primavera" |
  "verao-seco"`), `seasonVisualState(season, intensity)` com umidade,
  verde, seca, rio (cota/largura/correnteza/espuma), tingimentos,
  escalas de névoa/sol e lama/poeira do canteiro;
  `paletteWithSeason` e `sunPositionWithSeason` compõem com a hora;
  `valleySeasonAt(yearPhase)` mapeia a fração do ano do gameplay
  (ano começa nas primeiras chuvas) para a estação, combinando com o
  efeito mecânico leve decidido da frente 4 (pergunta 6 aprovada
  pelo dono) sem acoplar os módulos.
  Quem decide a virada e o efeito no trabalho é o gameplay; aqui é
  só apresentação.
- **Padrão neutro travado**: `season="neutra"` ou
  `seasonIntensity={0}` é identidade exata com as rodadas 1–7 —
  mesma referência de paleta, mesma posição do sol, mesmo orçamento.
  A intensidade interpola a virada sem salto.
- **Rio lê a estação** (MUNDO §3): cheio, largo e turvo no fim do
  inverno (+0,75 m, largura ×1,32, correnteza/espuma altas), claro
  baixando na primavera, baixo com pedras expostas no verão seco
  (−0,45 m, ×0,78). Com `floodLevel` subindo, a estação some do rio
  proporcionalmente e em flood 1 as águas do relato mandam sozinhas;
  a ordem de paleta hora → estação → chuva garante que a tempestade
  nunca vira "inverno forte".
- **Mata, colinas e céu**: copas e colinas tingem por material
  (verde curto e intenso na primavera, capim dourado no verão, mata
  lavada no inverno); névoa fecha no inverno e abre no verão; sol
  baixo no inverno e alto no verão sobre o mesmo azimute da hora.
- **Canteiro**: a mesma prop em `<ArcaCanteiroVivo />` escurece
  caminhos e barro com lama/umidade no inverno e cobre caminhos e
  madeira de poeira clara no verão, por tingimento de material que
  multiplica a cor de cada instância (caminho sente mais, jarro
  menos). Neutra = branco exato.

Orçamento medido (`environmentSeasonBudget`, travado por teste):
paleta + tingimento + transform do rio = **+0 draw calls e +0 tris**
sobre o orçamento do epílogo, em qualquer estação/intensidade e
qualidade. Sem prova visual/FPS (VM sem GPU): conferir no PC a
leitura do rio baixo do verão contra as margens do GLB e o tingimento
das copas sem saturar.

## Céu noturno e crepúsculos (rodada 9)

A noite completa a hora do dia existente, sem integrar na
`ArcaScene` (a integração só passa as props; o padrão das 10h não
muda nada). É o céu de uma noite sem poluição luminosa sobre o vale
— apresentação, sem presságio nem leitura astrológica.

```tsx
<ArcaEnvironment timeOfDay={22.5} moonPhase={0.5} />
<ArcaEnvironment timeOfDay={18.6} /> // entardecer
<ArcaEnvironment timeOfDay={0} nightSkyIntensity={0} /> // desliga
```

- **Contrato puro** (`environment-config.ts`): `darknessAt(hour)`
  (noite fechada 21h–4h30, amanhecer clareando até ~6h50,
  entardecer escurecendo desde ~17h50), `twilightAt(hour)` com
  pico no nascer (~6h15) e no pôr (~18h35), `nightSkyStateAt(hour,
  intensity, rain, moonPhase)` com visibilidades de estrelas, Via
  Láctea e lua, cores de brilho de horizonte e posição/fase da
  lua; `moonPositionAt`/`moonIlluminationAt` (nova acompanha o sol
  e some, cheia nasce ao pôr do sol e cruza alta à meia-noite);
  `scatterStars` determinístico e `activeStars` por visibilidade.
  A paleta ganhou quadros de noite fechada (0h), pré-amanhecer
  (4h48), nascer (6h18), pôr (18h36) e anoitecer (20h); o quadro
  das 10h segue intocado.
- **Padrão neutro travado**: de dia — inclui o padrão das 10h —
  escuridão e visibilidades são 0 exatos, nada é desenhado e o
  orçamento é o das rodadas 1–8. `nightSkyIntensity={0}` desliga
  estrelas, Via Láctea, lua e brilho de crepúsculo em qualquer
  hora, sem tocar paleta nem luz.
- **Estrelas**: pontos instanciados por atributo (900/1.600/2.400
  por qualidade) numa esfera de 860 m dentro do domo, ordenadas da
  mais brilhante para a mais fraca — no crepúsculo só as fortes
  aparecem — com cintilar suave e nascimento junto ao horizonte.
  **+1 draw call, 0 triângulos**, só quando visíveis.
- **Via Láctea discreta, lua e crepúsculo no shader do domo**
  (0 draw calls): faixa inclinada com estrutura suave, sem virar
  nebulosa; disco lunar com terminador pela fase, mares suaves,
  lado escuro com luz da Terra fraca e halo; brilho quente de
  horizonte no azimute do sol e rosa-azulado fraco no lado oposto
  (cinturão de Vênus) no amanhecer e no entardecer.
- **Luar**: na noite fechada a luz direcional vira luar — posição
  e cor da lua, intensidade pela fase — com transição suave pelo
  crepúsculo. Com intensidade 0 ou de dia, é o sol de sempre.
- **Chuva fecha o céu**: com chuva cheia as estrelas e a Via
  Láctea somem sob as nuvens e a lua vira clarão difuso; lua cheia
  clareia o céu e lava as estrelas fracas, como no céu real.

Orçamento medido (`environmentNightSkyBudget`, travado por teste):
de dia ou desligado, idêntico ao das estações; à noite limpa,
**+1 draw call e +0 tris** sobre ele, em qualquer qualidade.
Sem prova visual/FPS (VM sem GPU): conferir no PC a densidade das
estrelas sem virar ruído, o tamanho do disco lunar, a Via Láctea
discreta de verdade e o brilho do entardecer contra as colinas.

## Vida visual barata (rodada 10)

Fumaça, pássaros distantes e insetos/poeira como camada de
apresentação, sem integrar na `ArcaScene` e sem virar fauna,
gameplay ou sinal narrativo. Pássaro distante é vida do vale (I);
o corvo e a pomba dos beats seguem no `ArcaBirdFlight`, sem
duplicação.

```tsx
<ArcaVidaVisual phase="obra" intensity={1} timeOfDay={10} />
<ArcaVidaVisual phase="altar" intensity={1} rainIntensity={0} />
// padrão: intensity={0} = nada desenhado, 0 draw calls
```

- **Padrão neutro travado**: `intensity={0}` (o padrão) devolve
  fatores/contagens 0 exatos e orçamento 0 em qualquer fase e
  hora — plugar sem passar a prop não muda as rodadas 1–9.
- **Fumaça por fase** (`smokeSourcesFor`), nas mesmas coordenadas
  das fogueiras já desenhadas: na obra, casas da aldeia (4/6/8 por
  qualidade, força variando por casa) + forja de bronze e
  caldeirão de betume como colunas escuras e fortes; no pouso,
  fogueira doméstica do acampamento sempre e altar **só** na fase
  `altar` — na saída ele ainda não existe e no modo livre é cinza
  e memória, sem repetir o sacrifício. Coluna em pontos com shader:
  nasce, sobe expandindo, deriva com `windIntensity` e dissolve;
  chuva só afina, noite escurece sem apagar.
- **Pássaros distantes**: silhuetas instanciadas de 3 triângulos
  (duas asas + corpo) em órbitas elípticas largas sobre rio, mata,
  aldeia/encostas ou córrego/plantio, bater de asas com planeio no
  vertex shader e dissolução na distância. Diurnos: crepúsculo
  ainda tem voo de recolha, noite fechada e chuva cheia recolhem.
- **Insetos/poeira**: pontos perto do trabalho (estoque, forja,
  betume, pátio, aldeia, poço; acampamento, clareira e plantio no
  pouso), voo curto errático + deriva no vento, fora da pegada do
  casco (travado por teste). Saída é lama e tem pouca vida
  suspensa; modo livre é o vale povoado de novo. Chuva zera,
  noite zera.
- **Contrato puro** (`environment-life-config.ts`):
  `buildLifeLayout` determinístico por seed com partículas
  intercaladas entre fontes/zonas (contagem ativa parcial não
  apaga uma fonte inteira), `lifeVisualState` com fatores por
  fase/hora/chuva e `environmentLifeBudget`. A cena só avança um
  relógio por frame (`paused` congela), zero alocação e nenhum
  re-render; delta limitado para hitch não teleportar a camada.

Orçamento medido (`environmentLifeBudget`, travado por teste): no
máximo **3 draw calls** (fumaça em pontos, pássaros instanciados,
poeira em pontos), **0 no shadow pass** e triângulos só dos
pássaros (3 por silhueta). Dia limpo em qualidade alta: 340
baforadas de fumaça na obra, 48 pássaros (144 tris) e 900 pontos
de poeira/insetos; baixa: 96/18/240. À noite só a fumaça desenha
(1 draw call). Sem prova visual/FPS (VM sem GPU): conferir no PC
a densidade da fumaça contra os blobs estáticos existentes (na
integração, talvez aposentar os blobs onde a coluna animada
assume), o tamanho dos pássaros contra as colinas e a poeira sem
virar ruído na lente.

## Rio vivo e vegetação ao vento (rodada 11)

Camada opt-in sobre o rio e o anel de mata existentes, sem integrar
na `ArcaScene` (a integração só passa a prop). O rio do vale
(`docs/MUNDO.md` §3) ganha leitura de água corrente sem virar causa
do dilúvio; a vegetação ganha movimento de vento/estação sem virar
sistema de fauna ou gameplay.

```tsx
<ArcaEnvironment livingIntensity={1} season="primavera" />
<ArcaEnvironment livingIntensity={0.6} windIntensity={0.35} />
// padrão: livingIntensity={0} = rodadas 1–10 intactas
```

- **Padrão neutro travado**: `livingIntensity={0}` devolve fatores
  0 no estado puro (`livingEnvironmentState`), o fragment shader do
  rio cai no ramo exato das rodadas 1–10, rajada/tremor são 0 e os
  troncos seguem estáticos. Orçamento idêntico em qualquer
  qualidade (`environmentLivingBudget`).
- **Correnteza e ondulação**: estrias alongadas no sentido do rio
  em duas escalas, velocidade por estação/chuva/flood — inverno
  rápido, verão lento, águas do relato mandando quando sobem.
  Normal analítica de duas ondas alimenta o reflexo sem textura,
  render target ou geometria nova.
- **Reflexo simples**: Fresnel mistura a cor do céu da paleta atual
  (topo/horizonte) e um brilho especular do sol na direção da cena.
  Água turva de inverno/chuva/flood reflete menos; verão baixo e
  claro reflete mais. Não é espelho de cena nem promessa de PBR.
- **Margem**: água rasa clareia nas bordas, faixa molhada escurece
  a margem e uma linha de espuma acompanha os dois lados com leve
  respiro da corrente. A largura/cota sazonais e o transbordo
  continuam sendo os das rodadas 3/8.
- **Vegetação**: rajadas viajando pelo anel de mata (onda de fase
  pela posição da instância), tremor fino de copa e flexão pequena
  dos troncos, tudo nos vertex shaders instanciados existentes.
  Sem prop de vento, brisa ambiente + estação movem a mata
  (inverno > primavera > verão); primavera é a copa mais flexível,
  verão seco o mais rígido. `windIntensity={0}` explícito é
  calmaria respeitada.

Orçamento medido (`environmentLivingBudget`, travado por teste):
**+0 draw calls, +0 triângulos, +0 shadow calls** em qualquer
qualidade/intensidade — o custo novo é ALU de shader nos pixels do
rio e nos vértices instanciados da mata. Sem prova visual/FPS (VM
sem GPU): conferir no PC o reflexo contra o céu, a espuma de margem
contra as margens do GLB e a rajada sem a mata virar gelatina.

Nota de gate (cobrança QA): o teste pesado do canteiro
(`environment-canteiro.test.ts`) agregou as violações por regra em
vez de chamar `expect()` por peça — mesmas peças, mesmas regras e
mesma tolerância de quaternion, sem timeout declarado.

## Trilhas, pegadas e desgaste do pátio (rodada 12)

Camada opt-in de decalques no chão do canteiro e da aldeia, sem
integrar na `ArcaScene` (a integração só passa as props). O chão
conta a obra: caminho batido nasce estreito e claro e alarga com o
uso, pegada acumula em densidade e cada zona de trabalho desgasta
no seu relógio.

```tsx
<ArcaTrilhasDoCanteiro intensity={1} workProgress={progresso} />
<ArcaTrilhasDoCanteiro intensity={0.8} workProgress={0.9} rainIntensity={0.4} />
// padrão: intensity={0} = rodadas 1–11 intactas
```

- **Padrão neutro travado**: `intensity={0}` devolve alfa 0 em toda
  marca e orçamento 0 (`environmentGroundMarksBudget`), em qualquer
  progresso ou chuva. A contagem alocada não depende do progresso:
  `workProgress` modula alfa e largura no vertex shader com a mesma
  fórmula pura de `markGrowthAt`, sem realocar geometria, sem
  relógio e sem trabalho de CPU por frame.
- **Trilhas**: 12 rotas entre as estações reais do canteiro vivo —
  rua da aldeia, aldeia ↔ canteiro, estoque → pé da rampa, madeira
  e betume → costado, forja ↔ madeira, poço ↔ aldeia/estoque, mata
  → pátio, rio → aldeia e os dois costados ao longo do andaime.
  Nenhuma cruza casco ou rampa (travado por teste); a do estoque
  termina no pé da rampa, pronta para o embarque. A rua da aldeia e
  os caminhos do poço/rio já existem antes da obra (`baseFactor`
  alto — a aldeia é anterior ao chamado); os do pátio nascem com o
  trabalho. Sulcos paralelos marcam o arrasto de troncos vindos da
  mata: tronco arrastado, sem roda nem calçamento.
- **Pegadas**: passo alternado esquerda/direita ao longo das rotas,
  com revelação espalhada — a densidade acumula conforme a obra
  anda (alta: 194 visíveis no progresso 0, 1.081 no fim), deslocada
  para antes do chamado nas rotas preexistentes. Anéis de pegadas
  em volta de poço, forja, betume, estoque, cavaletes e pé da
  rampa, com rumo variado de quem trabalha parado e entrega carga.
  Planta e calcanhar como duas elipses, sem sola de calçado moderno.
- **Desgaste do pátio por zona**: terra pisada no pátio sul e no pé
  do andaime (desbota no acabamento, quando o andaime desmonta),
  serragem no pátio de madeira (some quando a madeira vira casco),
  mancha escura de betume com pico na calafetagem, cinza na forja,
  lama no poço, frente do estoque, pé da rampa pisando forte só no
  fim rumo ao embarque; eira e curral já desgastados antes da obra.
- **Chuva**: chão molhado escurece e realça trilha, sulco e pegada
  (lama lê mais); desgaste seco quase não muda. Não é as águas do
  relato da rodada 3, é só o chão da obra molhado.

Orçamento medido (`environmentGroundMarksBudget`, travado por
teste): **1 draw call, 0 no shadow pass**, 2 tris por marca — todas
as camadas são instâncias do mesmo quad decalque. Alta: 1.650
marcas (341 segmentos de trilha, 1.091 pegadas, 144 manchas, 74
sulcos; 3.300 tris); média: 1.342; baixa: 1.033. Qualidade escala
densidade de pegadas e manchas, não as rotas. Sem prova visual/FPS
(VM sem GPU): conferir no PC a leitura das trilhas contra os discos
de caminho da rodada 5 (a integração pode aposentar os discos onde
a trilha assume), o tamanho da pegada contra o pé do Noé e o
desgaste sem virar mancha de tinta.

## Atmosfera do interior: condensação, goteiras e cheiro (rodada 13)

Camada opt-in sobre o interior vivo da rodada 6, sem integrar na
`ArcaScene` (a integração só passa a prop). O ano dentro ganha umidade
e cheiro legíveis no mundo, sem medidor novo.

```tsx
<ArcaInteriorVivo phase={fase} timeOfDay={hora} atmosphereIntensity={1} />
// padrão: atmosphereIntensity={0} = interior das rodadas 1–12 intacto
```

- **Padrão neutro travado**: `atmosphereIntensity={0}` devolve o
  layout anterior idêntico peça a peça (a camada é gerada por último,
  com RNG próprio, e só acrescenta) e o mesmo orçamento, em qualquer
  fase/hora. Contrato puro `interiorAtmosphereState(phase, timeOfDay,
  intensity)` em `environment-interior-config.ts`.
- **Condensação e goteiras leves**: gotículas no teto dos três
  pavimentos e escorrendo pela parede das baias, fios finos de goteira
  nas bordas do corredor com poça rasa encostada na baia — nunca sobre
  a passagem da ronda (`|z| < 2,6` livre, travado por teste). Pico na
  fase `chuva`, resíduo na deriva, secando até sumir quando a
  cobertura sai (`cobertura`/`espera` = 0); noite fria condensa um
  pouco mais que o meio-dia. É umidade do ar de dentro condensando,
  **não** vazamento do casco calafetado (Gn 6:14) — camada I/E
  declarada, o texto não descreve goteira.
- **Cheiro visual de feno/estoque**: volutas quentes translúcidas
  subindo das tulhas e dos montes de feno/cama seca das extremidades,
  derivando em ciclo curto. O cheiro de estoque acompanha o estoque
  que esvazia ao longo das fases (Gn 6:21) e a cor envelhece de grão
  dourado para tom gasto; o de feno persiste o ano todo e passa a
  dominar no fim. Cobertura removida ventila os dois (Gn 8:13).

Orçamento medido (`interiorBudget(..., atmosphereIntensity)`,
travado por teste): **+2 draw calls no máximo** (`gota`/`vapor`
instanciados, 0 no shadow pass), e só com a camada ligada. Na chuva
às 10h: alta 8 → 10 draw calls, 23.704 → 27.472 tris (+3.768; 300
gotas/fios, 92 volutas); média +2.504 tris; baixa +1.416 tris. Na
`espera` a goteira some e restam 22 volutas de feno. Sem prova
visual/FPS (VM sem GPU): conferir no PC se a condensação lê como
umidade e não como vazamento, e se a voluta de cheiro fica discreta
contra os feixes da tsohar.

## Sombras de nuvem e luz do amanhecer (rodada 14)

Camada opt-in de luz sobre o vale, sem integrar na `ArcaScene`
(a integração só passa as props). O céu ganha presença no chão e
a manhã de trabalho ganha volume, sem medidor nem presságio.

```tsx
<ArcaLuzDoVale intensity={1} timeOfDay={hora} rainIntensity={chuva} />
<ArcaLuzDoVale intensity={1} timeOfDay={6.6} windIntensity={0.4} />
// padrão: intensity={0} = rodadas 1–13 intactas
```

- **Padrão neutro travado**: `intensity={0}` devolve forças 0 e
  orçamento 0 em qualquer hora/chuva/vento
  (`environmentValleyLightBudget`); camada sem força na hora
  (feixe ao meio-dia, sombra à noite) nem é desenhada. Contrato
  puro `valleyLightState` em `environment-luz-config.ts`.
- **Sombras de nuvem viajando**: manchas macias de contorno
  irregular derivando pelo piso do vale na direção do vento, com
  wrap num domínio maior que o terreno (±300 × ±230 m) e nascimento/
  morte macios na borda — sem salto. Dia comum de céu parcialmente
  nublado, **não** presságio de tempestade: chuva cheia achata o
  contraste (céu fechado não projeta mancha, restam ~18%), noite
  apaga e o crepúsculo enfraquece. Vento explícito 0 quase para a
  deriva; sem prop, brisa mínima mantém a sombra viajando em dia
  limpo. É decalque no piso do vale/canteiro (como poças e
  trilhas): não escurece casco nem personagens — sombra de verdade
  sobre tudo está fora deste orçamento e fica registrada como
  limite, não fingida.
- **Feixes do amanhecer**: luz volumétrica simples — lâminas
  aditivas ancoradas sobre o canteiro, eixo alinhado à direção real
  do sol da cena (`sunPositionAt`), largura encarando a câmera
  (billboard em volta do eixo) e dissolução ao olhar ao longo do
  feixe. Pico ~6h50, zero prático depois das 9h e no entardecer
  (que já tem o brilho de horizonte da rodada 9); chuva apaga.
  Poeira/umidade atravessa a luz em deriva lenta no fragmento.
- **Neblina baixa**: bancos rasos sobre pátio, rio e baixadas
  (nunca dentro do casco), antecedendo o feixe (pico ~6h10) e se
  dissipando com o sol subindo; chuva leve alimenta, cheia apaga.
  Camada I/E de apresentação: o texto não descreve o amanhecer da
  obra.

Orçamento medido (`environmentValleyLightBudget`, travado por
teste): **máx. 3 draw calls** (manchas/feixes/neblina instanciados,
0 no shadow pass), 2 tris por instância. Alta no amanhecer (6h36):
32 manchas + 24 feixes + 26 bancos = 164 tris; meio-dia só as
32 manchas (1 draw call, 64 tris); noite fechada 0. Baixa:
14/10/12. CPU só avança um relógio por frame, `paused` congela.
Sem prova visual/FPS (VM sem GPU): conferir no PC o alfa da mancha
sobre o pátio (não virar nuvem de tinta), o feixe contra o costado
da arca ao amanhecer e a neblina sem lavar o canteiro.

## Entardecer: sombras longas e lamparinas (rodada 15)

Camada opt-in de fim de dia sobre o canteiro e a aldeia, sem
integrar na `ArcaScene` (a integração só passa as props). O dia de
obra termina em leitura visual: o pátio escurece em faixas longas
e a aldeia acende uma a uma.

```tsx
<ArcaEntardecer intensity={1} timeOfDay={hora} rainIntensity={chuva} />
// padrão: intensity={0} = rodadas 1–14 intactas
```

- **Padrão neutro travado**: `intensity={0}` devolve forças 0 e
  orçamento 0 em qualquer hora/chuva
  (`environmentSunsetBudget`); camada sem força na hora (sombra ao
  meio-dia, lamparina de manhã) nem é desenhada. Contrato puro
  `sunsetState` em `environment-entardecer-config.ts`.
- **Sombras longas declaradas**: decalques alongados no piso a
  partir dos volumes que já existem (casco de 13,5 m, tulha, forja,
  casas e tendas da aldeia nas posições do canteiro vivo),
  esticados na direção oposta ao sol real da cena
  (`sunPositionAt`), com comprimento derivado da elevação do sol e
  **teto declarado de 4,5× a altura** do volume — com o sol no
  horizonte a sombra geométrica iria ao infinito e viraria mancha;
  o teto mantém a leitura de fim de tarde sem lavar o pátio. Pico
  ~17h50, chuva cheia apaga (céu fechado não projeta sombra).
  Como nas sombras de nuvem da rodada 14, é decalque no piso: não
  escurece personagens nem substitui o shadow map da cena — limite
  registrado, não fingido.
- **Lamparinas da aldeia acendendo**: luz quente em nicho/porta
  das casas (2 por casa na alta) e boca das tendas, a 1,25–1,9 m
  do chão, cada uma com seu horário de acender dentro da janela
  17h50–19h30 — a aldeia acende **uma a uma**, nunca em bloco
  (travado por teste), fica acesa na noite e apaga em rampa no
  amanhecer. Halo aditivo com tremulação de chama de óleo e poça
  de luz no chão. Lamparina de óleo abrigada (camada I): sem
  vidro, sem poste, sem fileira de tochas; chuva amortece ~25%,
  não apaga.

Orçamento medido (`environmentSunsetBudget`, travado por teste):
**máx. 3 draw calls** (sombras/halos/poças instanciados, 0 no
shadow pass), 2 tris por instância. Alta no pôr do sol (18h24):
18 volumes + 23 lamparinas = 128 tris; noite fechada só as
lamparinas (2 draw calls, 92 tris); meio-dia 0. Baixa: 10 volumes
+ 7 lamparinas. CPU só avança um relógio por frame, `paused`
congela a tremulação. Sem prova visual/FPS (VM sem GPU): conferir
no PC o alfa da sombra do casco sobre o pátio (não virar faixa de
tinta), o acender escalonado visto do canteiro e a poça de luz sem
estourar contra a parede de barro.

## Interior sonoro e vigília (rodada 16)

Camada opt-in sobre o interior vivo, sem integrar na `ArcaScene`
(a integração só passa as props). A noite dentro é escura e sonora:
o som dos animais vira leitura visual nos recintos e uma lamparina
baixa faz a ronda de vigília.

```tsx
<ArcaVigiliaInterior intensity={1} phase={fase} timeOfDay={hora} />
// padrão: intensity={0} = rodadas 1–15 intactas
```

- **Padrão neutro travado**: `intensity={0}` devolve forças 0 e
  orçamento 0 em qualquer fase/hora (`interiorVigilBudget`); camada
  sem força na hora (lamparina ao meio-dia) nem é desenhada.
  Contrato puro `interiorVigilState` em
  `environment-vigilia-config.ts`.
- **Movimento dos recintos por classe de cuidado** (ANO-DENTRO §3):
  frentes instanciadas encostadas na linha dos recintos
  (`|z| ≈ 4,38`, passagem da ronda livre) com ritmo e amplitude
  próprios — grandes herbívoros lentos e pesados no inferior,
  farfalhar do rebanho, carnívoros e pequenos mamíferos ativos à
  noite, aves com coro ao amanhecer no superior, répteis raros e
  invertebrados em cintilação leve. Rajadas lentas por recinto:
  mexe, para e mexe de novo, sem vibrar como motor. Chuva inquieta
  mais; a deriva assenta sem apagar ninguém — sinal antes de
  número, sem barra sobre a baia. Não duplica os animais de outra
  frente nem afirma o recinto real de nenhum grupo.
- **Som visual**: ondulações baixas e translúcidas saindo das
  frentes mais ativas, ponderadas pelo peso sonoro de cada classe —
  ar/poeira deslocados pelo barulho, sem nota musical nem ícone.
- **Luz de vigília**: uma única lamparina de óleo baixa percorrendo
  o corredor à noite (~19h–5h), descendo do superior ao inferior em
  trechos longos, com halo quente tremulante e 1 luz pontual de
  distância curta. De dia descansa apagada no canto da família.
  Óleo finito e chama longe de cama seca seguem as regras do
  interior (ANO-DENTRO §4); nada de pedra luminosa.

Orçamento medido (`interiorVigilBudget`, travado por teste):
**máx. 3 draw calls** (frentes/ondulações/halo instanciados, 0 no
shadow pass) + 1 luz pontual só à noite, 2 tris por instância.
Alta na chuva às 22h: 98 frentes + 98 ondulações + halo = 394 tris;
meio-dia sem lamparina; qualidade escala contagem (42/70/98), não
draw calls. CPU só avança um relógio por frame, `paused` congela.
Sem prova visual/FPS (VM sem GPU): conferir no PC se a frente lê
como recinto mexendo (não painel aceso), a discrição das
ondulações no escuro e a lamparina sem transformar a noite em dia
de laboratório.

## Vale pós-saída: dispersão e trilhas novas (rodada 17)

Camada opt-in sobre o cenário do pouso, sem integrar na
`ArcaScene` (a integração só passa as props). Depois da saída, o
vale conta a dispersão sem radar: levas partindo e rastros no chão
(DEPOIS-DA-SAIDA §3).

```tsx
<ArcaDispersaoPosSaida intensity={1} phase={fase} progress={dispersao} />
// padrão: intensity={0} = rodadas 1–16 intactas
```

- **Padrão neutro travado**: `intensity={0}` devolve forças 0 e
  orçamento 0 em qualquer fase/progresso (`dispersalBudget`).
  Contrato puro `dispersalState` em
  `environment-dispersao-config.ts`; progresso padrão deriva da
  fase (saída 0,22, altar 0,58, modo livre 1) se a integração não
  passar o seu.
- **Saída por levas** (§3.2.1): silhuetas distantes instanciadas
  partem do pé da rampa na ordem do documento — aves primeiro,
  ganhando altura rumo ao vale; pequenos para a cobertura a
  sudoeste; répteis para a margem do córrego; grandes herbívoros
  para o vale aberto ao sul; carnívoros por último, para a encosta
  norte, longe e sem espetáculo. O rebanho limpo é a exceção
  doméstica (I): desce cedo para o curral a leste e fica, sem
  afirmar que todo limpo virou gado no mesmo dia. Não duplica os
  animais da frente deles nem o corvo/pomba dos beats.
- **Presença decrescente** (§3.2.3): conforme o progresso avança,
  os grupos selvagens ficam raros e distantes (resíduo de 6–20%
  por classe, carnívoros os mais raros); o rebanho permanece.
  Ver um grupo partir e não voltar, sem grind de encontros nem
  completar espécies. Sem predação encenada (§3.3).
- **Trilhas novas** (§3.2.2): marcas instanciadas ao longo das
  rotas — trilha de capim pisado, pegada na lama (almofada e
  dedos, sem sola moderna), pena caída onde a ave passou e ninho
  vazio na cobertura. A marca nasce quando a leva passa por
  aquele ponto (`reveal`) e desbota conforme a terra seca por
  fase: lama da saída guarda rastro, modo livre guarda memória.
  Nenhuma marca dentro do casco, sobre a rampa, na clareira do
  altar ou no plantio cercado — travado por teste.

Orçamento medido (`dispersalBudget`, travado por teste): **máx. 2
draw calls** (silhuetas + marcas instanciadas, 0 no shadow pass),
2 tris por instância. Alta: 78 silhuetas + 440 marcas = 1.036
tris; baixa: 36 + 180. Qualidade escala contagem, não draw calls.
CPU só avança um relógio por frame, `paused` congela as levas.
Sem prova visual/FPS (VM sem GPU): conferir no PC se a silhueta
distante lê como animal partindo (não ponto flutuante), a pena e
o ninho sem virar colecionável e o desbotar da trilha contra a
lama/verde do pouso.

## Título: vale ao amanhecer do chamado (rodada 18)

Camada opt-in para a tela de título sentar sobre a cena viva, sem
integrar na `ArcaScene` (a integração/UI só passa as props: liga
`intensity` no título, desliga ao entrar no jogo).

```tsx
<ArcaTituloAmanhecer intensity={1} timeOfDay={6.25} />
// padrão: intensity={0} = rodadas 1–17 intactas, câmera intocada
```

- **Padrão neutro travado**: `intensity={0}` devolve forças 0 e
  orçamento 0 em qualquer hora (`environmentTitleBudget`) e o
  componente nem toca na câmera. Contratos puros `titleDawnState`
  e `titleCameraAt` em `environment-titulo-config.ts`.
- **Câmera proposta**: dolly lento ao sudoeste do canteiro (raio
  ~178 m, altura ~27 m, fov ~40), casco em diagonal, aldeia em
  primeiro plano e rio fechando à direita. Caminho periódico de
  64 s — loop sem emenda por construção, velocidade limitada e
  travada por teste (passo de 1 s < 4 m). `intensity` entre 0 e 1
  interpola da pose de entrada capturada até a pose do título, de
  modo que o fade da UI vira a chegada; desligar ou desmontar
  restaura posição, orientação e fov originais. `motionScale={0}`
  congela no enquadramento central exato (reduzir movimento);
  `paused` congela o relógio.
- **Vale do amanhecer**: névoa baixa instanciada sobre o corredor
  do rio e o vale sul, derivando devagar e pegando o brilho do
  horizonte na borda leste; poeira dourada suspensa no pátio e
  sobre a aldeia no raio rasante. Pico às ~6h15–6h35, some com o
  sol alto e na noite fechada; chuva apaga a primeira luz e afina
  a névoa.
- **A medida no chão** (beat 2, apresentação E): estacas a cada
  15 m e corda com barriga leve marcando os 300 côvados (135 m no
  côvado adotado de 0,45 m; faixa de interpretação 135–156 m) paralelos ao
  casco no pátio sul, livre da rampa — "a medida da obra marcada
  no chão" antes da primeira madeira, sem fingir o retângulo do
  berço nem afirmar que a corda ficou lá durante a obra. Segue a
  intensidade, não a hora: é o sinal do chamado no título.

Orçamento medido (`environmentTitleBudget`, travado por teste):
**máx. 3 draw calls** (névoa/poeira/medida instanciadas, 0 no
shadow pass; a câmera não desenha nada), 2 tris por instância.
Alta ao amanhecer: 40 faixas + 360 grãos + 19 peças da medida =
838 tris; ao meio-dia só a medida desenha (1 call). Qualidade
escala contagem, não draw calls nem a medida. CPU só avança um
relógio por frame. Sem prova visual/FPS (VM sem GPU): conferir no
PC o enquadramento contra o menu do título (respiro para logo e
botões), a névoa sem virar parede, a corda legível a ~180 m e a
restauração da câmera ao entrar no jogo.

## Vale em dia de mercado/escambo (rodada 19)

Camada opt-in sobre a aldeia do canteiro vivo, sem integrar na
`ArcaScene` (a integração/gameplay decide o dia e passa as props).
A sociedade troca em espécie na rua aberta entre o poço e as
casas/tendas (MUNDO §2.2–2.3, vizinhos com troca simples): cenário
da troca, sem duplicar os vizinhos da frente de personagens e sem
afirmar preço nem calendário de feira.

```tsx
<ArcaMercadoEscambo intensity={1} timeOfDay={9.5} season={estacao} />
// padrão: intensity={0} = rodadas 1–18 intactas
```

- **Padrão neutro travado**: `intensity={0}` devolve forças 0 e
  orçamento 0 em qualquer hora/estação/chuva (`marketBudget`).
  Contrato puro `marketDayState` em
  `environment-mercado-config.ts`. À noite o escambo desmonta e
  nada desenha — rua de aldeia, não praça permanente.
- **Relógio do dia**: bancas montam entre 6h e 8h (do centro da rua
  para as pontas), movimento com pico na manhã (~9h45), sesta no
  calor do meio-dia, retomada menor à tarde e desmontagem entre
  17h30 e 19h30. Chuva esvazia a rua e apaga a poeira sem
  desmontar a banca de uma vez (o toldo cobre a mercadoria).
- **Estação**: primavera de colheita enche a rua e a mercadoria
  (`goodsLevel` no topo), inverno chuvoso esvazia, verão seco
  empoeira a rua pisada. Intensidade de estação 0 volta ao neutro.
- **Rua de escambo**: duas fileiras de bancas frente a frente
  (z ≈ 84 e 90,5; rua em z ≈ 87), fora de casco, rampa, eira,
  curral, poço e casas/tendas — travado por teste. Cada banca:
  postes e travessas de vara, toldo inclinado de pelo de
  cabra/linho balançando com o vento, esteira de junco e
  mercadoria do ofício — montes de grão com medida de madeira,
  jarros de óleo, fardos e panos pendurados de lã/linho, caixas e
  peças de bronze, cestos de fibra, olaria. Pesos de pedra e
  medida acompanham grão/bronze: **troca em espécie medida, sem
  moeda**; nada de templo/ídolo, guarda, vinho ou carne
  (MUNDO §2.2, OFICIOS §13), travado por teste.
- **Correção de comentário (mesma rodada)**: toda menção a
  "135 m" na lane passou a citar os 300 côvados com o côvado
  adotado de 0,45 m e a faixa de interpretação 135–156 m
  (BASE-BIBLICA §2.3, GLOSSARIO) — metro sem ressalva não é
  medida do texto. Geometria inalterada.

Orçamento medido (`marketBudget`, travado por teste): **máx. 4
draw calls** instanciados (sólidos, montes, jarros/cestos,
tecido/poeira), **3 no shadow pass**. Pico da manhã em alta:
16 bancas, 440 peças = 7.748 tris; média 12 bancas/312 peças =
6.316 tris; baixa 8/194 = 4.904 tris. Qualidade escala contagem,
não draw calls. CPU só avança um relógio por frame, `paused`
congela toldos e poeira. Sem prova visual/FPS (VM sem GPU):
conferir no PC a rua contra casas/tendas e o poço, toldo sem
virar placa, poeira sem virar névoa e a desmontagem ao
entardecer sem bancas flutuando.

## Interior em limpeza profunda e vale em colheita (rodada 20)

Dois cenários opt-in num contrato só
(`environment-limpeza-colheita-config.ts` +
`environment-limpeza-colheita.tsx`), ainda **não integrados** na
`ArcaScene`. Padrão neutro travado nos dois: `intensity={0}` (o
padrão) devolve forças 0 e orçamento 0 em qualquer
fase/hora/estação — plugar sem a prop não muda as rodadas 1–19.

- **Limpeza profunda** (`<ArcaInteriorLimpezaProfunda />`): a ronda
  do meio-dia é a da limpeza pesada e troca de substrato por
  rodízio de baias (ANO-DENTRO §2.1/§6). Estações de trabalho nas
  bordas do corredor dos três pavimentos (|z| ≈ 3,3–4,2, passagem
  central |z| < 2,6 livre, travado por teste): antes da passagem
  da ronda, monte de substrato velho e cesto **fechado** de resíduo
  a caminho da compostagem selada; depois, cama seca nova e
  esteira arejando; sempre à mão, fardo de palha, pá de madeira,
  balde de água e pano. `cleaningProgress` avança a ronda do
  inferior ao superior: ar renova, cheiro cai e a poeira de palha
  assenta ao terminar. Trabalho tem pico no meio-dia e para à
  noite (vigília), com as estações montadas. Props são os do
  documento — nada de vassoura moderna ou resíduo exposto.
- **Colheita** (`<ArcaValeColheita />`): primavera é colheita de
  cevada e depois trigo (MUNDO §6). Campo a oeste da eira
  (x −120…−86, z 68…92), fora de casco/rampa, eira, curral, poço,
  casas e tendas — travado por teste. Espigas em pé balançando no
  shader, fileiras cortadas virando restolho e feixes amarrados
  conforme `harvestProgress` (sul para o norte), cestos de espigas
  na cabeceira leste rumo à eira, sombra de esteira com jarros de
  água para a sesta e pedras de limite nos cantos. Estação manda:
  inverno chuvoso não desenha nada, primeiras chuvas é semeadura
  quase vazia, verão seco é restolho e poeira. Chuva para o
  trabalho e apaga a poeira de debulha sem derrubar o campo. Sem
  foice de ferro como item comum, vinho ou carne no campo.

Orçamentos medidos (`deepCleaningBudget`/`harvestBudget`,
travados por teste): **máx. 4 draw calls** instanciados cada
(sólidos, montes, cestos/jarros, tecido/poeira), **3 no shadow
pass**. Limpeza ao meio-dia com metade da ronda feita: alta 24
estações, 326 peças = 3.604 tris; média 18/227 = 2.668; baixa
12/138 = 1.752. Colheita de manhã na primavera, 45% cortada:
alta 10 fileiras, 667 peças = 2.666 tris; média 8/378 = 1.782;
baixa 6/194 = 1.152. Qualidade escala contagem, não draw calls.
CPU só avança um relógio por frame, `paused` congela poeira e
balanço. Sem prova visual/FPS (VM sem GPU): conferir no PC as
estações contra as baias sem fechar o corredor, a poeira de palha
sem virar névoa, o campo contra mata/tendas e a espiga sem virar
placa balançando.

## Vale em semeadura e interior em dia de estoque/ração (rodada 21)

Dois cenários opt-in num contrato só
(`environment-semeadura-estoque-config.ts` +
`environment-semeadura-estoque.tsx`), ainda **não integrados** na
`ArcaScene`. Padrão neutro travado nos dois: `intensity={0}` (o
padrão) devolve forças 0 e orçamento 0 em qualquer
fase/hora/estação — plugar sem a prop não muda as rodadas 1–20.

- **Semeadura** (`<ArcaValeSemeadura />`): cereais semeados nas
  primeiras chuvas e colhidos na primavera (MUNDO §6) — mesmo
  talhão a oeste da eira da colheita (x −120…−86, z 68…92), outro
  momento do ano. Sulcos abertos na terra escura úmida, fileiras
  semeadas com sulco coberto e brotos verdes esparsos conforme
  `sowingProgress` (sul para o norte), cestos de sementes com
  medida na cabeceira leste, montes de terra revolvida, arado de
  madeira (ard) em repouso sem junta, jarros de água e pedras de
  limite. Estação manda: primavera (colheita) e verão seco (terra
  dura) não desenham nada; inverno chuvoso mantém broto com pouco
  trabalho. Garoa não para a semeadura — é o ponto das primeiras
  chuvas —, chuva forte para e apaga a poeira; terra úmida quase
  não levanta poeira.
- **Estoque/ração** (`<ArcaInteriorEstoqueRacao />`): alimento
  armazenado dentro (Gn 6:21) servido nas rondas de
  amanhecer/entardecer com preparo no meio-dia (ANO-DENTRO §2.1).
  Estações nas bordas do corredor dos três pavimentos
  (|z| ≈ 3,3–4,2, passagem central |z| < 2,6 livre, travado por
  teste): jarros selados de reserva com limiar escalonado que
  somem um a um conforme `stockLevel` cai, cesto de ração cheio
  com monte da classe do pavimento (feno embaixo, grão no meio,
  semente/fruta seca em cima) antes da passagem da ronda e cesto
  vazio depois, esteira de preparo, medida de madeira, balde de
  água e fardo de feno. Ração dos carnívoros segue a decisão do
  dono: estoque abstrato fora de cena — só cesto fechado e selado
  no pavimento inferior, sem conteúdo mostrado nem origem
  afirmada. À noite as estações ficam montadas sem trabalho
  (vigília) e a poeira de grão some.

Orçamentos medidos (`sowingBudget`/`stockRationBudget`, travados
por teste): **máx. 4 draw calls** instanciados cada (sólidos,
montes, cestos/jarros, tecido/poeira), **3 no shadow pass**.
Semeadura de manhã nas primeiras chuvas, metade semeada: alta 10
fileiras, 545 peças = 2.138 tris; média 8/333 = 1.542; baixa
6/184 = 1.072. Estoque no amanhecer, metade servida e reserva em
0,65: alta 24 estações, 300 peças = 5.232 tris; média 18/215 =
3.904; baixa 12/135 = 2.586. Qualidade escala contagem, não draw
calls. CPU só avança um relógio por frame, `paused` congela
poeira e balanço. Sem prova visual/FPS (VM sem GPU): conferir no
PC o sulco contra o chão sem virar faixa pintada, broto esparso
sem tapete verde, arado legível na cabeceira, jarros de reserva
sumindo com o estoque e o cesto selado sem virar destaque.

## Ambiente unificado por estado (rodada 22)

As camadas das rodadas 1–21 ganharam um ponto único de integração,
sem mudar nenhuma delas: `<ArcaAmbienteUnificado />`
(`environment-unificado.tsx`) + contrato puro
`environment-unificado-config.ts`. O gameplay declara o estado macro
(`titulo` | `obra` | `embarque` | `viagem` | `pouso`, com `pousoPhase`
separando saída/altar/modo livre) e o plano liga só as camadas daquele
estado: título = base + amanhecer + vida + luz; obra = canteiro,
trilhas, vida, luz, entardecer, mercado e campo (colheita/semeadura
seguem gated pela estação dentro da própria camada); embarque perde
mercado e campo; viagem = base + interior + vigília + limpeza +
estoque, sem vale da obra; pouso = base + pouso + dispersão + vida +
luz + entardecer, e o modo livre devolve colheita/semeadura ao campo
sem mercado. `layersOff` desliga camadas individuais (painel dev),
nunca liga fora do estado.

**Padrão neutro travado:** `intensity = 0` (o padrão) = nenhuma camada
montada, nem a base, e orçamento 0 em qualquer estado/hora/estação —
plugar sem a prop não muda as rodadas 1–21. A intensidade mestra
multiplica as camadas com fade próprio; as binárias (base, canteiro,
interior, pouso — sem prop de intensidade nas rodadas originais)
montam/desmontam com `intensity > 0`, sem fade inventado: transição
suave é fade da UI/cena, declarado.

Orçamento total medido (`unifiedEnvironmentBudget`, soma dos
orçamentos das camadas ligadas com os mesmos parâmetros que o
componente passa, travado por teste): uso típico às 10h na qualidade
alta — título 12 draw calls/43.278 tris; obra (primavera) 27/84.354;
embarque 19/73.940; viagem 27/76.272; pouso (saída) 21/69.270; modo
livre com arco 26/87.092. Pior caso forçado (chuva + arco + ave +
estrelas juntos) 41 draw calls, 13 no shadow pass — teto travado por
teste. Qualidade escala triângulos dentro de cada camada, nunca o
número de camadas. Sem prova visual/FPS (VM sem GPU): conferir no PC
a troca de estado sem pop das camadas binárias e o custo real do
estado obra/viagem com tudo ligado.

## Qualidade adaptativa por FPS declarado (rodada 23)

`<ArcaAmbienteAdaptativo />` (`environment-adaptativo.tsx`) envolve o
ambiente unificado com um controlador puro
(`environment-adaptativo-config.ts`) que ajusta a qualidade pelo FPS
**declarado** pela integração — esta lane não mede FPS nem lê
relógio: quem integra declara a média da janela de amostragem
(~2 Hz, com a duração da amostra) e o controlador decide com
histerese temporal. Degraus a partir do teto escolhido pelo jogador:
teto → um degrau abaixo → baixa → baixa + alívio das camadas
decorativas sem luz (vida, luz, entardecer, trilhas — a vigília
carrega a luz pontual da lamparina e desmontá-la recompilaria todo
material standard com o FPS baixo). Conteúdo do
estado (canteiro, mercado, campo, interior, limpeza, estoque, pouso,
dispersão) nunca é cortado por FPS, e a qualidade nunca passa do
teto. Descer exige queda sustentada (2 s abaixo de 92% do alvo;
0,75 s abaixo de 55%), subir exige 10 s de folga a ≥ 98% do alvo, e
há 4 s de pausa entre trocas — FPS oscilando não faz a qualidade
oscilar junto (travado por teste). Amostra inválida (FPS ≤ 0, NaN —
pausa, aba oculta, medidor sem leitura) não muda nada: ausência de
FPS não é FPS baixo.

**Padrão neutro travado:** sem `adaptiveEnabled`, renderiza
exatamente o `<ArcaAmbienteUnificado />` da rodada 22 na qualidade
pedida, e o orçamento é idêntico ao do teto (mesma referência, sem
alívio). Ligado mas ainda no teto, idem.

Orçamento medido (`adaptiveEnvironmentBudget`, soma das camadas do
unificado já com qualidade/alívio decididos, travado por teste):
obra na primavera às 10h, teto alta — nível 0: 27 draw calls/84.354
tris; média: 27/65.080; baixa: 27/44.926; baixa + alívio: 22/42.778
(−49% de triângulos contra o teto). Viagem: 27/76.272 → 27/55.516 →
27/30.236 → 27/30.236 (na viagem nenhuma camada do alívio está
ligada e a vigília fica pela luz; o interior fica). Qualidade escala triângulos dentro de cada camada;
só o alívio do fundo reduz draw calls, e só de decoração. Sem prova
visual/FPS (VM sem GPU): conferir no PC a descida de degrau sem pop
perceptível, a subida sem oscilação e o alvo certo para o monitor
(60 × 30 no Deck).

## Rodada 24 — enxugamento de JS sem cortar camada

Medição com esbuild (`--bundle --splitting --minify`, externos
`three`/`react`/`@react-three/fiber`, entradas reais da cena:
`environment-scene`, `-canteiro`, `-interior`, `-pouso`,
`-unificado`): **215.713 B → 207.108 B (−8.605 B, −4,0%)**;
gzip −9 do conjunto: 63.931 B → 62.115 B (−1.816 B). Nenhuma
camada de lore cortada: a economia veio de boilerplate repetido
extraído para `src/arca/environment-shared.tsx` — `useDisposable`,
`instancedQuad(count, flat)`, `useLayerClock` (delta limitado a
0,05 s, `paused` congela), `useJarPoints`, `PartInstances`
(canteiro/interior/pouso) e `PieceLayer` (limpeza-colheita,
semeadura-estoque, mercado, com nomes de mesh preservados).
Shaders GLSL não foram minificados na fonte (legibilidade) nem
unificados onde a semântica por `kind` difere. Ressalva honesta:
a economia é modesta porque o grosso do bundle é shader e
configuração de layout, que é conteúdo; enxugar mais exigiria
cortar camada ou comprimir shader, o que esta rodada não fez.
Prova: suíte da lane 155/155 verdes e `tsc -b` sem erro na lane
(erro restante em `src/game/catalog.ts` é de frente paralela).
Sem prova visual/FPS (VM sem GPU).

## Próxima tarefa sugerida

Integrar `<ArcaAmbienteAdaptativo />` (ou o unificado, se o
adaptativo ficar desligado por padrão) na `ArcaScene`, declarando o
FPS médio do loop de render em ~2 Hz,
ligando `workProgress`, `phase`,
`timeOfDay`, `season`, `moonPhase`, `intensity`, `livingIntensity`,
`atmosphereIntensity`, a intensidade da luz do vale, a do entardecer
a da vigília, o progresso da dispersão, o fade do título, o dia
de escambo, o progresso da ronda de limpeza, o da colheita, o da
semeadura, o da ronda de ração e o nível do estoque
ao núcleo de gameplay
e ao ambiente exterior, junto com sliders de hora, estação, chuva,
águas, epílogo, céu noturno, vida visual e rio vivo no
painel, com screenshot antes/depois e medição de FPS no PC.
Na integração, o gameplay decide quando a arca flutua em relação à cota
(`floodSurfaceY`) e quando o beat troca o vale da obra pelo pouso
(`ARK_REST`). Depois disso, a evolução natural é substituir as 380
árvores individuais do GLB do terreno por instancing (mesmo padrão
daqui) — isso é lane do asset/terreno, não deste componente.
