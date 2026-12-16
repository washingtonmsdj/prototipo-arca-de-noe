# Glossário PT/EN — termos que a localização não pode quebrar

Rodada 11 (frente 9, base bíblica). Este documento é a referência única de
termos para traduzir o jogo de PT-BR para inglês: o que cada termo significa,
qual é a forma aprovada em cada idioma, qual camada de certeza ele carrega e
o que nunca pode virar na tradução. Ele **não** traduz o códice nem nenhum
texto longo — é a régua que a tradução futura (inventário e ordem em
[STEAM.md](STEAM.md), seção de localização) vai seguir.

Precedência em conflito: decisão registrada do dono >
[BASE-BIBLICA.md](BASE-BIBLICA.md) §1–§5 > este glossário >
[VOZES.md](VOZES.md) §7 (registro e processo) > preferência do tradutor.
O glossário mínimo de VOZES §7.2 fica incorporado e expandido aqui; em
divergência de termo, vale este documento.

Variante de inglês adotada: **en-US** (ortografia e convenções da página da
loja; "neighbor", "organize"). Trocar de variante depois é decisão do dono,
não do tradutor, e exige varredura completa.

## 1. Regras que valem para qualquer string

1. **A camada nunca muda na tradução.** Um texto I em PT continua I em EN,
   com a mesma força de ressalva. Traduzir "provavelmente uma conífera
   resinosa" como "a resinous conifer" quebra o jogo, não só o estilo.
2. **Paráfrase nunca vira citação.** Nada de aspas de versículo, nada de
   importar frase de uma tradução bíblica publicada (NIV, KJV, ARA etc.)
   para dentro do jogo. Referência se cita ("Genesis 6:14"); texto se
   parafraseia com palavras nossas, nos dois idiomas.
3. **Termo hebraico fica, com glosa.** *Tevah*, *gofer*, *tsohar*, *qinnim*,
   *min* não são traduzidos por equivalente que apague o vazio; ganham uma
   glosa curta na primeira menção de cada superfície (códice, página,
   conquista) e depois andam sozinhos.
4. **Nome de tradição anda etiquetado.** Emzara e as noras são R em qualquer
   idioma, sempre com a etiqueta visível no perfil/códice. A tradução não
   pode "promover" nome R a nome bíblico nem esconder a etiqueta por falta
   de espaço — se faltar espaço, usa-se o título relacional (T).
5. **Número do texto não vira número nosso.** 300 × 50 × 30 côvados, sete
   pares, 40 dias, 150 dias, ano 600/601 são T e se traduzem literalmente.
   Conversão (metros, dias de jogo, custos) é I/E e precisa continuar
   marcada como tal em EN.
6. **Registro contemporâneo sóbrio nos dois idiomas** (VOZES §7.1): sem
   arcaísmo falso ("thou", "behold", "eis que"), sem gíria moderna, sem
   linguagem de tutorial na fala dos personagens.
7. **Deus não ganha fala nova em inglês.** Objetivo parafraseado continua
   soando como objetivo de jogo, nunca como versículo novo (BASE-BIBLICA
   §5.8, VOZES §7).

## 2. Selos de camada (strings de interface)

As letras **T / I / R / E não se localizam** — são as mesmas nos dois
idiomas, para o selo ser reconhecível em screenshot, conquista e suporte.
Só a legenda traduz:

| Selo | Legenda PT (aprovada) | Legenda EN (aprovada) | Nunca |
|---|---|---|---|
| **T** | o texto afirma | stated in the text | "biblical fact" / "fato bíblico" (promete historicidade) |
| **I** | reconstrução fundamentada | grounded reconstruction | "probably true" / "quase certo" |
| **R** | tradição posterior | later tradition | "legend" solto sem fonte / "lenda" |
| **E** | criação do jogo | created for the game | "fiction" / "ficção" (o jogo inteiro não é ficção declarada) |

Frases de apoio aprovadas, para códice, diário e página:

| PT | EN |
|---|---|
| Gênesis não nomeia… | Genesis does not name… |
| O texto não diz… | The text does not say… |
| É um vazio do texto. | The text leaves this open. |
| Leitura adotada pelo projeto | The reading this game adopts |
| Reconstrução do jogo, não lista bíblica | A reconstruction by the game, not a biblical list |
| Nome dado pelo Livro dos Jubileus | A name given by the Book of Jubilees |
| Provavelmente… | Probably… (manter sempre; nunca apagar) |

Lexema de ressalva: "vazio" = **gap / silence in the text** ou "leaves
open", nunca "void". "Leitura" = **reading**, nunca "interpretation" quando
o PT quer dizer uma das leituras sérias registradas — "interpretation"
sugere opinião livre.

## 3. Termos centrais da construção

| PT aprovado | EN aprovado | Hebraico / camada | Glosa e uso | Nunca |
|---|---|---|---|---|
| arca | ark | *tevah* (T) | Nome comum do jogo e da estrutura. O códice explica *tevah* | ship, boat, vessel de navegação; "navio", "barco" |
| *tevah* | *tevah* | תֵּבָה (T) | Manter transliteração, itálico. Glosa: "caixa que preserva" / "a box that preserves". Mesma palavra do cesto de Moisés | traduzir por "ark" apagando o termo; "chest" |
| madeira de gofer | gopher wood | *'atsei-gofer* (T o nome; I a espécie) | Recurso do jogo. Glosa EN obrigatória na 1ª menção do códice: não é o animal "gopher" (toupeira-dos-prados) | cypress/cedar/pine como fato; "madeira de cipreste" na interface |
| betume | bitumen (códice/UI); pitch (fala de trabalho) | *kofer* (T) | Vedação por dentro e por fora. "Pitch" só onde o contexto de trabalho deixar claro | tar, asphalt (asfalto moderno), "piche" como nome do recurso na UI |
| côvado | cubit | *'ammah* (T a medida; I a conversão) | 300 × 50 × 30 côvados / cubits. Metros sempre como faixa I (135–156 m) | feet/yards como medida do texto; metro sem ressalva |
| faixa de luz | light opening | *tsohar* (T o termo; I a forma) | Abertura contínua sob a cobertura (leitura adotada, BASE-BIBLICA §2.2) | window / janela única; skylight de vidro; "claraboia" |
| *tsohar* | *tsohar* | צֹהַר (T) | Manter transliteração no códice; na fala, "faixa de luz" / "light opening" | traduzir e perder o termo; afirmar forma certa |
| abertura (Gn 8:6) | opening | *challon* (T) | Trecho móvel por onde saem corvo e pomba; palavra diferente de *tsohar* | misturar com a faixa de luz como se fosse o mesmo termo |
| compartimentos | compartments | *qinnim*, "ninhos/células" (T) | Divisões internas da arca | rooms / quartos, cabins / cabines |
| porta lateral | side door | (T) | Uma só, na lateral. Quem fecha por fora é Deus (Gn 7:16) | gate de castelo, hatch de navio como nome principal |
| três pavimentos | three decks | (T) | Pavimento inferior/segundo/terceiro = lower/second/third deck. "Deck" é andar interno, não convés | floors de prédio moderno na fala; "andares" está ok em PT coloquial do códice |
| cobertura | covering / roof | (T/I) | O que Noé remove em Gn 8:13; inclinação baixa é I | telhado de telha; "roof" sem problema se não virar casa |
| casco | hull | (I, termo nosso) | Estrutura externa; não implica navegação | proa/poppa como partes nomeadas (não existem no texto) |
| calafetar | to seal with bitumen / to caulk | (T a ordem; I a técnica) | Duas passadas: por dentro e por fora | waterproofing moderno; "impermeabilizar" na fala |
| andaime de varas amarradas | lashed-pole scaffold | (I) | Sem guindaste, sem roldana composta (OFICIOS) | crane, pulley system; "guindaste" |
| enxó | adze | (I) | Ferramenta de desbaste; plaina é anacronismo | plane / plaina |
| cavilha | wooden peg | (I) | Encaixe de madeira; "dowel" só em texto técnico de doc, não na fala | nail/screw de metal como padrão; prego/parafuso |
| canteiro | building site / work yard | (E, lugar do jogo) | Onde a arca é construída; aldeia fica a uma caminhada | shipyard / estaleiro (é navio de novo) |
| mata de gofer | gopher-wood stand / forest | (I) | Coníferas resinosas altas; espécie não afirmada | cypress forest como fato |
| afloramento de betume | bitumen seep | (I) | Fonte natural do betume | mine / mina industrial |

## 4. Animais: pureza, tipos e pares

| PT aprovado | EN aprovado | Camada | Nota que a tradução não pode quebrar |
|---|---|---|---|
| limpos | clean | T a distinção; I a lista aplicada | A lista de quais grupos são limpos vem de Levítico 11 aplicada retroativamente — inferência declarada |
| não limpos | not clean | idem | **Não** usar "unclean" como termo do jogo nem "impuro/impure": carrega sujeira moral que o relato não põe. "Unclean" só aparece se um dia citarmos uma tradução, o que a regra 2 evita |
| segundo o seu tipo | according to its kind | T (*min*) | *Min* não é espécie lineana nem "tipo criado" de literatura moderna |
| tipo | kind | T/I | Nunca "species" / "espécie" como se o texto classificasse assim; "espécie" só em texto zoológico nosso, fora da afirmação textual |
| sete pares | seven pairs | T, leitura adotada | Divergência "sete indivíduos" registrada no códice nos dois idiomas (§2.4) |
| um par / casal | one pair | T | "Casal" em PT é ok na fala; na UI de contagem, "um par" |
| macho e fêmea | male and female | T | Idade é vazio: adultos jovens/juvenis nos grandes é decisão do dono, I/E etiquetada |
| gado | livestock | T | Animais domésticos de rebanho |
| feras / animais do campo | wild animals | T | Sem "beasts" de fantasia |
| aves | birds | T | Sete pares de cada ave (Gn 7:3) |
| répteis / animais que se arrastam | creeping things / reptiles | T/I | "Creeping things" no códice (eco do texto); nome de classe no jogo pode ser "répteis/reptiles" como leitura de alojamento |
| recinto | enclosure | E (planejador) | Lugar de cada grupo; distribuição por pavimento é I |
| baia | stall | E | Para grandes herbívoros; não é "stable" de presépio |
| viveiro | aviary | E | Aves perto da faixa de luz |
| grupo | group | E (162 grupos) | Reconstrução do jogo; nunca "162 tipos bíblicos" / "162 biblical kinds" |
| estoque de alimento | stored food | T a ordem; E a conta | Na fala, nunca "inventory"; na UI técnica, "estoque/stock" está ok |
| ronda | round | E | Cuidado por pavimento/classe; nunca "patrol" / patrulha |
| holocausto | burnt offering | T | Sobriedade total; sem "sacrifice" como sistema, sem recompensa |
| altar | altar | T | Primeiro ato ao sair (Gn 8:20) |

Dieta e classe de silhueta (carnívoro/herbívoro/onívoro, quadrúpede,
ratita etc.) são leitura de alojamento e de cuidado (I/E), não afirmação
sobre *min*: traduzem como termo comum (carnivore, herbivore, omnivore)
sem selo T e sem virar classificação bíblica na placa do recinto.

## 5. Dilúvio, espera e aliança

| PT aprovado | EN aprovado | Camada | Nunca |
|---|---|---|---|
| dilúvio | the flood | T | "The Flood" maiúsculo está ok como nome do evento; sem data a.C. em nenhum idioma |
| fontes do grande abismo | springs of the great deep | T (Gn 7:11) | ocean vents, "fontes oceânicas" como ciência |
| janelas/comportas dos céus | floodgates of the heavens | T (Gn 7:11) | confundir com a faixa de luz da arca |
| águas prevalecem | the waters prevailed | T (Gn 7:24) | nível como barra de progresso sem ressalva |
| repouso / a arca repousou | the ark came to rest | T (Gn 8:4) | "pousou no pico" / landed on the peak |
| montes de Ararate | mountains of Ararat | T (plural) | Mount Ararat como pico certo; Ağrı Dağı como fato |
| Ararate (região) | Ararat (region) | T/I | Urartu é o nome histórico da região (I); Qardu/Judi e Lubar são R, só no códice etiquetado |
| corvo / pomba | raven / dove | T | "Crow" não: o texto diz corvo, EN é raven |
| ramo de oliveira | olive leaf / olive branch | T (Gn 8:11) | símbolo genérico de paz sem o fato; recompensa |
| cobertura removida | the covering removed | T (Gn 8:13) | — |
| bênção | blessing | T (Gn 9:1) | buff/bônus de jogo |
| aliança | covenant | T (Gn 9:8–17) | contract / contrato comercial; "pacto" está ok em PT |
| arco nas nuvens | bow in the clouds | T | "Rainbow reward"; arco-íris em PT coloquial está ok fora do verbete |
| sinal | sign | T | achievement unlock como sentido do arco |
| vinha | vineyard | T (Gn 9:20) | gameplay na v1; piada de embriaguez |
| pregador da justiça | preacher of righteousness | T (2Pe 2:5) | contador de convertidos em qualquer idioma |
| justo e íntegro | righteous and blameless | T (Gn 6:9) | "perfeito/santo" como superpoder |
| andava com Deus | walked with God | T | — |
| achou graça | found favor | T (Gn 6:8) | "grace points" |
| filhos de Deus | sons of God | T o termo; leituras em aberto | resolver a identidade na tradução |
| nefilins | Nephilim | T o termo; I/R as leituras | giants como raça/inimigo; "gigantes" como fato fechado |
| violência / corrupção | violence / corruption | T (Gn 6:11–13); *hamas* no códice | vilão nomeado que o texto não nomeia |
| longevidade | long life / longevity | T os números | piada com 600 anos; superpoder |
| modo história | story mode | E | Padrão, sem derrota |
| modo desafio | challenge mode | E | Com prazo; derrota neutra, sem teologia de castigo |
| modo livre | free mode | E | Depois do arco; declarado criação do jogo |
| códice | codex | E | Verbetes = entries; nunca "wiki" |
| diário da família | family journal | E sobre T | Sem cronista oficial inventado; sem medidor de fé |
| objetivo | objective | E | Paráfrase soa como objetivo, não versículo |
| conquista | achievement | E | Marco único; nada farmável; arco sem conquista |

Cronologia: datas internas se traduzem como o texto as dá — "ano 600, mês
2, dia 17" / "year 600, month 2, day 17" — nunca convertidas para data
a.C. nem para calendário moderno. "40 dias de chuva dentro dos 150 de
águas" mantém a relação nos dois idiomas; traduzir como dois dilúvios
separados é erro de conteúdo, não de estilo.

## 6. Nomes próprios e pronúncia

Pronúncia é guia de produção (E), não afirmação sobre como o nome soava na
época. Grafia de nome de tradição não muda entre telas nem entre idiomas
sem registro aqui.

### Os oito

| PT | EN | Camada | Título relacional (T) PT / EN | Pronúncia PT · EN |
|---|---|---|---|---|
| Noé | Noah | T | — | no-É · NOH-uh |
| Emzara | Emzara | R (Jubileus) | esposa de Noé / Noah's wife | em-ZA-ra · em-ZAH-ruh |
| Sem | Shem | T | filho de Noé / Noah's son | SÉM · SHEM |
| Sedeqetelebab | Sedeqetelebab | R (Jubileus) | esposa de Sem / Shem's wife | se-de-que-te-le-BAB · seh-deh-keh-teh-leh-BAHB |
| Cam | Ham | T | filho de Noé / Noah's son | CÃ · HAM |
| Naeltamauk | Naeltamauk | R (Jubileus) | esposa de Cam / Ham's wife | na-el-ta-MAUK · nah-el-tah-MOWK |
| Jafé | Japheth | T | filho de Noé / Noah's son | ja-FÉ · JAY-feth |
| Adataneses | Adataneses | R (Jubileus) | esposa de Jafé / Japheth's wife | a-da-ta-NE-ses · ah-dah-tah-NEH-sehs |

Regras: perfil e códice mostram nome R **com** etiqueta e título
relacional; HUD pode encurtar por espaço, mas a forma completa continua no
perfil. Cam nunca é vilão em nenhum idioma; a maldição de Gn 9:25 é sobre
Canaã (EN: Canaan), e nenhum uso racista posterior entra no jogo nem na
tradução. Ordem de nascimento dos três filhos é disputada no texto
(Gn 10:21) — a tradução não pode fixar "o mais velho" onde o PT não fixa.

### Outros nomes que aparecem

| PT | EN | Camada | Nota |
|---|---|---|---|
| Adão | Adam | T | — |
| Caim / Abel | Cain / Abel | T | — |
| Sete | Seth | T | Linhagem de Sete × linhagem de Caim (Gn 4–5) |
| Enoque | Enoch | T | — |
| Matusalém | Methuselah | T | Morre no ano do dilúvio pela conta da genealogia (I sobre números T) |
| Lameque | Lamech | T | Há dois: o de Gn 4 e o pai de Noé; a tradução mantém qual é qual |
| Jabal / Jubal / Tubalcaim | Jabal / Jubal / Tubal-cain | T | Tendas e rebanhos; lira e sopro; forja de bronze e ferro (Gn 4:20–22) |
| Naamá | Naamah | T o nome (Gn 4:22); R a identificação como esposa de Noé | Nunca apresentar como a esposa no jogo; o nome adotado é Emzara (R) |
| Canaã | Canaan | T | Ver regra do Cam acima |
| lira (*kinnor*) | lyre (*kinnor*) | T/I | Núcleo musical de Jubal; melodia é E |
| sopro (*ugav*) | pipe (*ugav*) | T/I | "Flauta" em PT coloquial; EN "pipe", não "flute" moderno como fato |
| Livro dos Jubileus | Book of Jubilees | R (fonte) | Fonte dos nomes das mulheres; citar como tradição |
| Gênesis / Êxodo / Levítico | Genesis / Exodus / Leviticus | — | Referência: PT "Gn 6:14", EN "Gen 6:14"; nunca misturar abreviatura de um idioma com texto do outro |
| Hebreus / Pedro / Ezequiel | Hebrews / Peter / Ezekiel | — | Referências cruzadas sempre etiquetadas como tal |

Nome do jogo em EN **não está decidido** (página usa o título atual;
"Noah's Ark" exige checagem de colisão de marca — PAGINA-STEAM.md).
Tradutor não inventa título: onde o PT diz o nome do jogo, o EN mantém o
título vigente até o dono decidir.

## 7. Armadilhas clássicas (falsos amigos de conteúdo)

| Se o PT diz… | Não traduzir como… | Porque |
|---|---|---|
| arca | ship / boat | *Tevah* não navega; sem mastro, leme, proa |
| faixa de luz | window | *Tsohar* não é a palavra comum de janela; forma é I |
| madeira de gofer | cypress wood | Espécie é vazio; cipreste é leitura, não fato |
| gopher wood (EN) | — sem glosa | Jogador EN pensa no animal; glosa obrigatória na 1ª menção |
| não limpos | unclean / impure | Termo do jogo é "not clean"; sujeira moral não está no relato |
| tipo | species | *Min* não é taxonomia moderna |
| sete pares | seven animals | Leitura adotada é pares; divergência registrada, não apagada |
| estoque | inventory (na fala) | Personagem não fala como menu |
| ronda | patrol | Cuidado, não vigilância militar |
| compartimentos | rooms | Não são quartos; são células/ninhos |
| pavimentos | floors (na fala) | "Decks" é o termo; andar interno, não prédio |
| holocausto | sacrifice (como sistema) | É ato de culto ao sair, não mecânica farmável |
| arco | rainbow reward | Sinal dado, não prêmio |
| aliança | contract | Não é acordo comercial |
| canteiro | shipyard | Não é estaleiro |
| vizinhos | villagers como NPC genérico está ok; "the wicked" não | Vizinho não é multidão má nem vilão |
| pregação | evangelism minigame / conversion | Sem contador, sem recrutamento; muda o tom |
| derrota (modo desafio) | punishment / castigo | Interface neutra: "a obra não ficou pronta" / "the work was not finished" |
| provavelmente | (apagar) | Ressalva é conteúdo; apagar promove I a T |

## 8. Busca do códice em EN (sinônimos, não exibição)

A busca pode aceitar termos que a exibição não usa, para o jogador achar o
verbete sem o jogo afirmar o termo errado. Sinônimo de busca ≠ termo
aprovado:

| Verbete | Busca EN aceita também |
|---|---|
| `construcao-tevah` | ark, box, vessel |
| `construcao-gofer` | cypress, cedar, pine, resinous wood |
| `construcao-tsohar` | window, skylight, light, ventilation |
| `construcao-covado` | cubit, meters, feet, size, dimensions |
| `animais-limpos` | clean, unclean, pure, impure |
| `animais-tipos` | kind, species, type |
| `animais-sete-pares` | seven pairs, seven, pairs |
| `mundo-ararate` | Ararat, Urartu, mountain, resting place |
| `alianca-arco` | rainbow, bow, covenant, sign |
| `personagem-emzara` | Noah's wife, Emzara, Naamah |

O mesmo vale em PT (buscar "janela" acha `construcao-tsohar`; buscar
"cipreste" acha `construcao-gofer`) sem a interface chamar a faixa de
janela nem a madeira de cipreste.

## 9. Guia curto de revisão para o tradutor

### O que o tradutor recebe (por lote)

Nenhuma string viaja sozinha. Cada lote chega com: ID estável, tela/beat,
falante e ouvinte (se fala), camada T/I/R/E, referência bíblica quando
houver, limite de caracteres (Deck 1280×800), variáveis e o que a linha
**não pode afirmar**. Lote sem camada ou sem contexto volta para a frente
dona do texto — traduzir no escuro é como I vira T.

### Ordem de trabalho

Segue o inventário de STEAM.md: extração de strings → casca jogável
(menus/HUD/ordens) → objetivos dos 19 beats + diário → códice por categoria
→ placas e nomes dos 162 grupos → shell/erros de save → QA. O códice é o
maior volume e o maior risco: traduz por categoria, com revisão de quem
mantém a base bíblica, verbete a verbete. Este glossário entra antes do
primeiro lote, não depois.

### Checklist por string (antes de entregar)

1. Camada igual à do PT, com a mesma força de ressalva ("provavelmente"
   continua lá).
2. Termo do glossário usado na forma aprovada; termo novo fora do
   glossário vira consulta, não invenção — e entra aqui depois de aprovado.
3. Nome R com etiqueta; título relacional onde o PT usa título.
4. Número, data interna e referência no formato EN, sem conversão
   escondida.
5. Nenhuma frase copiada de tradução bíblica publicada; nenhuma paráfrase
   entre aspas.
6. Registro sóbrio: sem arcaísmo, sem gíria, sem linguagem de tutorial na
   fala; personagem continua reconhecível pela atenção (quem conta,
   conta; quem observa animal, observa).
7. Variável, gênero, número e plural escritos por inteiro para cada caso;
   nada de montar frase colando fragmentos.
8. Comprimento dentro do limite, testado em pseudo-localização (+40%) e
   na tela real — revisão em jogo, não só em planilha.
9. Spoiler: texto bloqueado ("???" e dica) não vaza conteúdo em EN que o
   PT esconde, inclusive em nome de conquista e descrição de loja.
10. Página Steam, conquistas e press kit usam o mesmo glossário: EN não
    promete o que o PT registra como I/R/E.

### Exemplos de revisão (certo × errado)

- PT: "Madeira de gofer, provavelmente uma conífera resinosa."
  EN certo: "Gopher wood — probably a resinous conifer."
  EN errado: "Cypress wood." (promove I a T e apaga o termo)
- PT: "Emzara — nome dado pelo Livro dos Jubileus; Gênesis não a nomeia."
  EN certo: "Emzara — a name given by the Book of Jubilees; Genesis does
  not name her."
  EN errado: "Emzara, Noah's wife." (nome R vira fato, etiqueta some)
- PT (objetivo): "Prepare os compartimentos e vede o casco por dentro e
  por fora."
  EN certo: "Prepare the compartments and seal the hull inside and out."
  EN errado: "Build the rooms and waterproof the ship." (quartos, navio e
  impermeabilização moderna em uma frase só)

### Dúvida do tradutor

Dúvida de termo ou de camada não se resolve com dicionário bíblico
genérico: volta como consulta para a frente 9 com a string, o contexto e
duas opções. A resposta entra neste glossário (com data) para a próxima
ocorrência não virar nova dúvida. Dúvida de espaço/quebra é da frente 6;
de promessa em loja/conquista, da frente 7 — sempre sem quebrar as regras
da §1.

## 10. Manutenção deste glossário

- Termo novo só entra com: forma PT, forma EN, camada, nota de uso e, se
  houver, forma proibida. Sem camada, não entra.
- Mudança de forma aprovada exige varredura das strings já traduzidas e
  registro na tabela abaixo; nunca trocar só "daqui para frente".
- Contagem de referência ao fechar esta rodada: códice com 51 verbetes
  (CODICE.md), 19 beats (NARRATIVA.md §3), 162 grupos/1.092 unidades
  como reconstrução declarada. Se um documento de outra frente citar
  número diferente, o glossário não corrige o número — aponta a
  divergência para a frente dona.

| Data | Mudança | Motivo |
|---|---|---|
| 2026-12-15 | Criação (rodada 11): termos centrais, selos, nomes/pronúncia, armadilhas, busca e guia do tradutor | Localização EN precisa de régua única antes do primeiro lote; incorpora VOZES §7.2 |
