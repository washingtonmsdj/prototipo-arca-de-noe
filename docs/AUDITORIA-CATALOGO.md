# Auditoria do catálogo de animais do Space contra a base bíblica

> Frente 9 (base bíblica), rodada 19 — 2026-12-15.
> Objeto auditado: `~/workspace/goals/arca-de-no-jog-vel-para-steam/hidden_files/catalogo-animais.json`
> (162 grupos, gerado em 2026-12-15), consumido pelo Space de catalogação.
> Régua: `docs/BASE-BIBLICA.md` (§2.4, §2.7, §2.8, §4), `docs/CODICE.md`
> (verbetes `animais-limpos`, `animais-sete-pares`, `animais-idade`,
> `animais-alimento`), `docs/ANO-DENTRO.md` (§3), `docs/GLOSSARIO.md` (§4),
> `docs/MUNDO.md` (§4–§5) e as decisões do dono registradas (idade dos
> animais; Parte I de `docs/DECISOES.md`).
> Esta auditoria **não editou o JSON nem código** — lista divergências para o
> agente do Space e para a frente de animais corrigirem na fonte.
> Resolução das divergências A de critério (A1, A2, A3, A6):
> `docs/RESOLUCAO-CRITERIOS-CATALOGO.md` (rodada 20).
> **Atualização de decisão (dono, 2026-12-15): resoluções aprovadas.**
> Os totais decididos passam a **162 grupos, 1.092 unidades, 17
> limpos terrestres, 64 grupos de sete pares e 98 de um par**. Os
> números 1.080/16/63/99 abaixo são o estado auditado na rodada 19,
> preservado como histórico e ainda pendente de migração nas fontes.
> Altar (pergunta 16) e semântica final do total (pergunta 17)
> seguem abertos.

## Veredito em uma frase

O catálogo está **estruturalmente são e honesto nas ressalvas do `meta`** —
totais, regra de pares e marcação de dieta derivada conferem —, mas tem
**uma divergência de classificação provavelmente errada (ocapis), uma lacuna
de classificação (limpo/não limpo dentro das aves), seis desalinhamentos de
idade/envelope e uma operacionalização de idade mais pobre que a recomendação
por classe da base**; o resto é etiqueta, terminologia e proveniência.

## O que confere (não mexer)

Conferido por script sobre os 162 grupos:

- **Totais**: 162 grupos, 1.080 indivíduos; 63 grupos de sete pares
  (16 limpos + 47 aves) e 99 de um par — exatamente a regra adotada em
  BASE-BIBLICA §2.4. Quantidade, machos, fêmeas e pares fecham em todos os
  grupos (14 = 7+7; 2 = 1+1).
- **Ratitas como aves**: avestruzes, emas e casuares estão em `ave`/sete
  pares, não em `puro` — a correção da divergência antiga (16+47) está
  refletida no JSON.
- **Casos clássicos de Levítico 11 corretos como um par**: porcos e javalis
  (casco fendido sem ruminação), camelos, coelhos, lebres e hiraxes
  (ruminação aparente sem casco fendido), cavalos/asnos/zebras (casco
  solto), morcegos (um par, como "demais").
- **Os 16 limpos** são todos ruminantes de casco fendido e herbívoros —
  nenhum carnívoro ou onívoro entrou como limpo.
- **Nenhum peixe embarcado**: não há grupo aquático; `piscívoro` aparece só
  como dieta de 4 aves. Conforme §2.4 ("não embarcar peixe em tanque").
- **Dieta marcada como derivada em 162/162 grupos** (`dieta.fonte` idêntica
  e explícita) e ressalva correspondente no `meta`. É o comportamento certo;
  os problemas de dieta abaixo são de exibição e de tensão narrativa, não de
  marcação na fonte.
- **Idade com decisão e camada em 162/162** (`idade_embarque.decisao_dono`,
  `criterio`, `camada`): a escolha do dono está registrada e o vazio do
  texto está declarado, como manda §2.8.
- **`meta.ressalvas`** declara reconstrução editorial, Levítico retroativo,
  dieta derivada, idade como vazio e prioridade como sugestão — alinhado às
  camadas T/I/R/E.

## Divergências

Severidade: **A** = corrigir antes de o Space virar referência de modelagem;
**B** = corrigir na próxima regeneração do JSON/exibição.

### A1. Ocapis classificado como não limpo/um par — provavelmente errado

`ocapis` está `classe_projeto: "casal"`, `limpo_ou_nao: "nao_limpo"`. O ocapi
é girafídeo ruminante de casco fendido — pelo mesmo critério que põe
`girafas` nos 16 limpos, ele deveria ser **limpo/sete pares**, ou a exceção
precisa de justificativa escrita no grupo. Do jeito que está, a mesma família
aparece dos dois lados da distinção sem explicação, e o Space vai ensinar a
contradição. Se corrigir, os totais mudam (17 limpos, 64 grupos de sete
pares, 98 pares, 1.092 indivíduos) e gameplay/planejador precisam acompanhar
— decisão da frente de animais + gameplay, não só do Space.

### A2. Aves sem status limpo/não limpo — lacuna, não erro de quantidade

Nas 47 aves, `limpo_ou_nao` vale `"ave"` para todas: o catálogo não diz
quais aves seriam limpas ou não limpas na lista aplicada de Levítico 11.
A **quantidade está certa** (Gn 7:3 manda sete pares das aves sem distinguir),
mas o altar é "de toda ave limpa" (Gn 8:20) e o dono pediu o Space justamente
para ver "quais são impuros, limpos" — hoje o filtro não responde isso para
ave nenhuma. Grupos que a lista de Levítico 11:13–19 nomeia como não limpos
(identificação moderna incerta, camada I) incluem, entre os do catálogo:
`aguias`, `abutres`, `corvos` (e provavelmente `gralhas`), `avestruzes`,
`poupas`, `corujas_pequenas`, `pelicanos`, `cegonhas`, `garcas`,
`cormoroes` e `falcoes_pequenos`. Correção sugerida: subcampo
`limpo_levitico_aplicado: "limpo" | "nao_limpo" | "incerto"` com camada I,
**sem mudar quantidade** — sete pares continua valendo para todas as aves.

### A3. Invertebrados todos "não limpos" — exceção dos gafanhotos ignorada

Os 19 invertebrados/aracnídeos estão `nao_limpo`/um par em bloco. Levítico
11:21–22 permite expressamente alguns "que se arrastam" com pernas de salto
— os gafanhotos e afins. `gafanhotos` (e, por leitura comum, `grilos`) são
candidatos a limpos na lista aplicada, ou no mínimo a `"incerto"` com nota.
Mais fundo: aplicar limpo/não limpo em bloco a anfíbios (5) e invertebrados
(19) força categorias de Levítico sobre grupos que Gn 6–7 resume em "os que
se arrastam" — a ficha deveria dizer que aí a classificação é enquadramento
nosso (I/E), não leitura direta. Quantidade (um par) pode ficar; a etiqueta
é que mente por excesso de certeza.

### A4. Idade × envelope: 6 desalinhados, e o `meta` conta errado

`alinhado_com_catalogo: false` em **6 grupos**, não nos "12 vs. 16" que a
ressalva do `meta` sugere:

- **5 juvenis pela decisão, envelope adulto**: `tapires`, `cavalos`, `asnos`,
  `zebras`, `camelos` — decisão "juvenil", mas `base_do_envelope:
  adulto_representativo` e estágio `adult`. Se a modelagem usar o envelope,
  modela adulto onde a decisão manda juvenil.
- **1 inverso**: `crocodilianos` — decisão "adulto jovem", envelope
  `jovem_independente_proporcional`/estágio `juvenile_independent`.

Além disso, 149 envelopes são `adulto_representativo` contra 146 decisões
"adulto jovem": envelope de adulto pleno não é dimensão de adulto jovem.
Para a maioria a diferença é pequena e declarada na ressalva, mas a ficha do
Space não pode apresentar envelope como "tamanho na idade de embarque" sem
essa nota grupo a grupo. Correção: regenerar envelopes dos 5, decidir
crocodilianos, e corrigir a ressalva do `meta` para o número real (6).

### A5. Idade binária × recomendação por classe da base (§2.8)

O catálogo operacionaliza a decisão do dono como binário — `juvenil` só para
`large_mammal` (16), `adulto jovem` para todo o resto (146). A tabela de
§2.8 recomenda mais nuance, e o catálogo a apaga:

| Classe (§2.8) | Recomendado | No catálogo |
|---|---|---|
| Carnívoros e feras | subadultos independentes | adulto jovem (10 mamíferos carnívoros; ursos/hienas onívoros idem) |
| Répteis | juvenis/subadultos | adulto jovem (15/15) |
| Primatas | subadultos | adulto jovem (5/5: gorilas, chimpanzés, babuínos, macacos, lêmures) |
| Ratitas | juvenis | adulto jovem (avestruzes, emas, casuares) |
| Insetos/invertebrados | adultos reprodutores (e a colônia) | adulto jovem (19/19) |
| Rebanho limpo grande | jovens adultos ~1 ano | juvenil (bovinos, búfalos, bisões, iaques, alces, renas, cervos) |

Não é desobediência à decisão do dono — "adultos jovens; juvenis nos
grandes" é o que ele decidiu. É que "grande" virou sinônimo de
`large_mammal` do planejador, excluindo crocodilianos, ratitas e grandes
carnívoros, e "adulto jovem" virou rótulo único para idades de manejo bem
diferentes. Correção: ou o catálogo ganha o terceiro rótulo `subadulto`
(etiquetado I/E) nas classes da tabela, ou a base é emendada para declarar o
binário como desenho final. Um dos dois — hoje os documentos e o dado contam
histórias diferentes.

### A6. "Um casal" onde não há casal: colônias e hermafroditas

`quantidade` declara 1 macho + 1 fêmea para todos os 99 pares, incluindo
`formigas`, `abelhas` e `cupins` (colônia não é um casal — §2.8 prevê "e a
colônia, onde houver") e `minhocas`, `caracois-terrestres` e `lesmas`
(hermafroditas: macho/fêmea 1+1 é biologicamente falso). O texto manda
"macho e fêmea" como regra do par (T); aplicá-la literalmente a esses grupos
é reconstrução nossa e deveria vir etiquetada como tal, com nota de colônia/
hermafroditismo na ficha. Para modelagem, colônia também muda o que se modela
(rainha + operárias, favo/cupinzeiro), não dois indivíduos.

### B1. Leitura "sete" × "sete pares" não registrada no JSON

A camada de classificação e as ressalvas do `meta` não mencionam a divergência
de Gn 7:2 ("sete de cada" × "sete pares") que §2.4 e o GLOSSARIO mandam
registrar, e que o códice já registra. Quem lê só o Space recebe 14 como
fato textual fechado. Correção: uma linha na ressalva do `meta` e na camada
("leitura adotada: sete pares; divergência registrada no códice").

### B2. Dieta: falta selo de camada e falta a tensão pré-dilúvio

A fonte derivada está marcada (conforme), mas:

- Não há campo `camada` na dieta. O Space precisa exibir selo visível
  "dieta derivada (I) — revisar" ao lado do valor, não escondido num texto
  de fonte. Hoje só 16/162 grupos têm `dieta.nota`; os outros 146 exibem um
  rótulo seco com cara de fato.
- Os rótulos `carnívoro` (26), `piscívoro` (4), `necrófago` (1) e
  `insetívoro` (22) descrevem dieta zoológica moderna. No relato, a dieta
  dada é vegetal (Gn 1:29–30) e carne só é liberada depois (Gn 9:3); como
  os carnívoros comeram no ano é vazio resolvido por ração abstrata aprovada
  (ANO-DENTRO §3.3, DECISOES pergunta 4). O `meta` não registra essa tensão:
  sem nota, o Space ensina "leão carnívoro na arca" como se o texto dissesse.
  Correção: ressalva no `meta` + nota nos grupos carnívoros/piscívoros/
  necrófagos ligando à ração abstrata.
- Rótulos largos para revisar antes de virar mecânica (não afirmo erro, marco
  revisão): `avestruzes`/`emas`/`casuares` onívoros (predominância vegetal/
  frugívora), `cegonhas`/`garcas` carnívoros (rótulo guarda-chuva),
  `beija_flores`/`borboletas`/`mariposas` nectarívoros (fase adulta; lagarta
  é outra dieta), `formigas`/`vespas`/`besouros`/`baratas` onívoros (varia
  demais por espécie para um rótulo só), `abelhas` nectarívoras (pólen
  também é alimento), `flamingos` filtrador (ok, mas é o único do catálogo —
  conferir se o filtro do Space trata bem categoria unitária).

### B3. Terminologia fora do glossário

- Rótulo `não-limpo/demais — um casal`: o termo aprovado é **"não limpos"**
  (sem hífen, GLOSSARIO §4) e a barra mistura duas coisas — não limpo é
  categoria de Levítico; "demais" é o restante de Gn 7:2. Para aves não
  limpas (A2) e invertebrados (A3) a mistura confunde.
- `limpo (puro)`, `classe_projeto: "puro"` e `meta.totais.puros_limpos`: o
  termo do jogo é **limpos**; "puro" carrega pureza moral que o glossário
  evita (mesma razão de não usar "impuro"). Chave interna pode ficar; exibição
  deveria ser "limpo — sete pares".
- O objeto se chama `classificacao_biblica`, mas o conteúdo é classificação
  **do projeto** em camadas. Na exibição, "classificação (camadas T/I)" evita
  prometer que a Bíblia classificou ocapi e capivara.
- `referencia` cita só "Gn 7:2-3; docs/BASE-BIBLICA.md" — falta Levítico 11
  (e Dt 14, onde a lista de limpos é mais explícita) justamente onde a
  camada diz que a lista vem de lá.

### B4. Camada genérica idêntica nos 162 grupos

`classificacao_biblica.camada` é a mesma frase nos 162 grupos e
`idade_embarque.camada` idem. Como declaração geral está certa; como ficha,
não justifica grupo nenhum — não diz por que girafa é limpa e ocapi não (A1),
nem qual critério (casco fendido + ruminação) foi aplicado. Correção barata:
campo `criterio` por grupo nos limpos e nos casos de fronteira (camelo,
porco, lebre, hírax, ocapi, gafanhoto, morcego), nem que seja curto.

### B5. Forma de referência global/doméstica sem etiqueta por grupo

As formas de referência são espécies modernas do mundo inteiro, incluindo
fauna das Américas e Oceania (`perus`, `capivaras`, `jaguares`, `emas`,
`tucanos`, `araras`, `cangurus`, `coalas`, `pinguins`, `kiwis`) e formas
domésticas recentes (`bovino doméstico`, `galinha doméstica`, `pato
doméstico`, `porquinhos_da_india`, `hamsters`, `gerbos`, `chinchilas`). Isso
é coerente com a reconstrução editorial declarada no `meta` e com MUNDO §4
("a arca recebe o mundo inteiro; o vale mostra o mundo comum") — **desde que
o Space não apresente o catálogo como fauna do vale nem como lista do
texto**. A ressalva existe no `meta`; falta garanti-la visível na ficha e
evitar que `forma_referencia` seja lida como "espécie do tipo (*min*)" —
*min* não é espécie lineana (§2.4, GLOSSARIO §4).

### B6. Lugar na arca apresentado sem camada

`lugar_na_arca` (pavimento, lado, módulo, recinto, bounds) vem sem campo de
camada. Distribuição por pavimento é engenharia nossa (I/E, §2.7), não dado
do texto — o Space deveria etiquetar. Há ainda uma divergência documento ×
planejador: §2.7 descreve "aves em cima perto da faixa de luz" como desenho
atual, mas 7 aves estão no pavimento 2 (`avestruzes`, `emas`, `pinguins`,
`kiwis`, `casuares`, `cisnes`, `turacos`) e só 40 no 3. Ou o planejador tem
razão (aves grandes embaixo) e a base precisa de emenda, ou é resíduo de
layout. Não é erro bíblico; é coerência interna a resolver entre frente de
animais e base.

### B7. Camada da idade subetiquetada e critério de "grande" estreito

`idade_embarque.camada` diz "escolha de design etiquetada como inferência" —
o códice e o glossário etiquetam **I/E** (inferência + especulação de jogo/
decisão do dono). Alinhar para I/E. E o `criterio` declara "grande =
`large_mammal`" com honestidade, mas esse recorte do planejador exclui
crocodilianos e ratitas, que qualquer leitor chamaria de grandes — registrar
no Space que o recorte é operacional, não zoológico (ver A5).

### B8. Proveniência fraca para sincronia

O JSON traz `gerado_em` (data) e lista de fontes, mas sem versão de schema,
sem hash/commit das fontes e sem campo de versão do catálogo. Quando o
planejador ou o catálogo do jogo mudarem, o Space não tem como saber se está
velho — o mesmo problema que SINCRONIA-CODICE.md documentou para o códice.
Correção: `meta.versao_schema`, `meta.fontes` com revisão, e regra de
regeneração na mesma onda em que a fonte mudar.

## Para quem corrige o quê

| Item | Dono sugerido |
|---|---|
| A1 ocapis (e totais, se mudar) | frente de animais + gameplay |
| A2 subcampo limpo nas aves | frente de animais (dado) + Space (filtro) |
| A3 gafanhotos/invertebrados | frente de animais |
| A4 envelopes × idade (6) + ressalva do `meta` | frente de animais/planejador |
| A5 rótulo subadulto × binário | decisão de desenho: animais + base bíblica |
| A6 colônias/hermafroditas | frente de animais |
| B1, B2, B3, B4, B7 (etiquetas e termos) | regeneração do JSON + exibição no Space |
| B5, B6 (etiqueta de reconstrução/lugar) | Space (exibição) + base (emenda §2.7 se for o caso) |
| B8 proveniência/versão | agente do Space + quem regenera o JSON |

Nada aqui pede mudar a regra de pares, os totais de sete pares/um par ou a
decisão de idade do dono — pede que o dado e a exibição contem a mesma
história que a base bíblica já conta, com a camada visível onde o texto
silencia.
