# Códice — verbetes dentro do jogo

Rodada 3 (frente 9, base bíblica). Conteúdo pronto para a interface: cada
verbete tem identificador estável, categoria, camada de certeza
(**T** texto, **I** inferência, **R** tradição, **E** especulação/mecânica
de jogo — ver [BASE-BIBLICA.md](BASE-BIBLICA.md)), referência e um texto
curto em português, parafraseado, sem copiar tradução protegida em volume.
Os beats são os 19 de [NARRATIVA.md](NARRATIVA.md) §3.

## Decisões adotadas

O dono aprovou em 2026-12-15 as 10 recomendações de NARRATIVA §5. Este
códice segue essas decisões:

1. Mulheres com nomes de Jubileus, etiquetados **R** (verbetes `personagem-*`).
2. Jogo termina no arco; vinha só como verbete de epílogo, sem gameplay.
3. Filhos de Deus/nefilins aparecem como mistério com três leituras.
4. Pregação jogável sem contador de conversão.
5. Vizinhos figurantes com troca simples.
6. Português contemporâneo sóbrio.
7. Gênesis como espinha; referências cruzadas etiquetadas.
8. Pressão leve no ano, sem morte de grupo inteiro.
9. Arco + modo livre declarado E.
10. Modo história sem derrota como padrão; desafio com prazo opcional.
11. Idade dos animais (decisão do dono, 2026-12-15): adultos jovens na
    maioria, juvenis nos grandes — idade é vazio do texto, escolha
    etiquetada I/E (BASE-BIBLICA §2.8, verbete `animais-idade`).
12. As 5 de urgência alta (decisão do dono, 2026-12-15, DECISOES
    Parte I): vale contido com três trajetos; segundo cenário do
    pouso enxuto; compostagem selada (alçapão só R no códice); ração
    dos carnívoros abstrata fora de cena; ano jogável de 14 dias no
    modo história / 20 no padrão. Continuam I/E etiquetadas — decisão
    de design não vira afirmação do texto.

## Como a UI deve mostrar

- Título do verbete + selo de camada com legenda fixa: **T** "o texto
  afirma", **I** "reconstrução fundamentada", **R** "tradição posterior",
  **E** "criação do jogo". Verbete misto mostra o selo de cada parágrafo
  quando as camadas diferirem (campo `camada` por bloco, abaixo).
- Referência sempre visível (ex.: "Gênesis 6:14"). Nunca exibir paráfrase
  entre aspas como se fosse citação.
- Verbete bloqueado aparece na lista como "???" com a dica de desbloqueio
  ("Avance até a primeira madeira"), sem spoiler do conteúdo.
- Busca e categorias: Construção, Animais, Pessoas, Mundo, Tempo, Fé e
  aliança, Jogo. Verbete novo ganha marcador até ser aberto.

## Regras de desbloqueio

1. **Por beat, não por grind**: verbete abre quando o beat correspondente
   é alcançado pela primeira vez; nenhum verbete exige repetir tarefa,
   coletar item escondido ou 100% de nada.
2. **Conhecimento do personagem**: nada abre antes de Noé poder saber —
   Ararate só depois do repouso, aliança só no arco. O códice não é
   spoiler do futuro.
3. **Persistência**: desbloqueio é do perfil, não do save; começar jogo
   novo não rebloqueia. No modo história e no desafio, as regras são as
   mesmas.
4. **Retroativo**: save antigo ao atualizar o jogo desbloqueia tudo até o
   beat atual, sem exigir replay.
5. **Sem punição**: perder o prazo (modo desafio) não apaga verbetes.
6. Verbete de tradição (**R**) pode abrir junto do beat do tema, mas o
   selo R aparece antes do texto, nunca escondido no fim.

## Índice

| ID | Verbete | Categoria | Beat |
|---|---|---|---|
| `construcao-tevah` | Tevah: uma caixa que preserva | Construção | 2 |
| `construcao-gofer` | Madeira de gofer | Construção | 3 |
| `construcao-betume` | Betume por dentro e por fora | Construção | 6 |
| `construcao-covado` | O côvado e as medidas da arca | Construção | 2 |
| `construcao-compartimentos` | Compartimentos: os "ninhos" | Construção | 4 |
| `construcao-tsohar` | Tsohar: a faixa de luz | Construção | 5 |
| `construcao-porta` | A porta lateral | Construção | 6 |
| `construcao-pavimentos` | Três pavimentos | Construção | 5 |
| `animais-tipos` | "Segundo o seu tipo" | Animais | 8 |
| `animais-limpos` | Limpos e não limpos | Animais | 8 |
| `animais-sete-pares` | Sete pares, um par | Animais | 8 |
| `animais-vinda` | Eles vêm a Noé | Animais | 8 |
| `animais-idade` | Adultos ou jovens? | Animais | 8 |
| `animais-alimento` | O estoque de alimento | Animais | 7 |
| `animais-corvo-pomba` | O corvo e a pomba | Animais | 14 |
| `animais-medo` | Medo e distância | Animais | 18 |
| `animais-dispersao` | Eles se espalham | Animais | 19 |
| `mundo-sociedade` | O mundo antes das águas | Mundo | 1 |
| `mundo-oficios` | Tendas, lira, flauta e forja | Mundo | 1 |
| `oficios-carpintaria` | Enxó, cavilha e corda | Mundo | 3 |
| `oficios-forja` | Bronze na mão, ferro raro | Mundo | 1 |
| `oficios-estoque` | Grão, azeite e jarro selado | Mundo | 7 |
| `oficios-casa-e-roupa` | Tenda, barro, lã e linho | Mundo | 1 |
| `mundo-longevidade` | Vidas de séculos | Mundo | 1 |
| `mundo-filhos-de-deus` | Filhos de Deus e nefilins | Mundo | 1 |
| `mundo-pregacao` | Um pregador sem convertidos | Mundo | 4 |
| `mundo-aguas` | Águas de baixo e de cima | Mundo | 11 |
| `mundo-ararate` | Montes de Ararate | Mundo | 12 |
| `mundo-vale-e-aldeia` | O vale e a aldeia | Mundo | 1 |
| `mundo-rio` | O rio do vale | Mundo | 1 |
| `mundo-mata-de-gofer` | A mata alta | Mundo | 3 |
| `mundo-estacoes` | Semeadura, colheita, frio e calor | Mundo | 3 |
| `tempo-cronologia` | A cronologia do ano | Tempo | 10 |
| `tempo-quarenta-dias` | Quarenta dias de chuva | Tempo | 11 |
| `tempo-espera` | O ano da espera | Tempo | 13 |
| `alianca-altar` | O altar em terra seca | Fé e aliança | 17 |
| `alianca-bencao` | Bênção e vida | Fé e aliança | 18 |
| `alianca-dieta-e-sangue` | Alimento e limite | Fé e aliança | 18 |
| `alianca-arco` | A aliança e o arco | Fé e aliança | 18 |
| `mundo-dispersao` | Famílias, línguas e terras | Fé e aliança | 19 |
| `alianca-vinha` | Epílogo: a vinha | Fé e aliança | 19 |
| `personagem-noe` | Noé | Pessoas | 2 |
| `personagem-emzara` | Esposa de Noé (Emzara) | Pessoas | 2 |
| `personagem-sem` | Sem | Pessoas | 3 |
| `personagem-sedeqetelebab` | Esposa de Sem (Sedeqetelebab) | Pessoas | 3 |
| `personagem-cam` | Cam | Pessoas | 3 |
| `personagem-naeltamauk` | Esposa de Cam (Naeltamauk) | Pessoas | 3 |
| `personagem-jafe` | Jafé | Pessoas | 3 |
| `personagem-adataneses` | Esposa de Jafé (Adataneses) | Pessoas | 3 |
| `jogo-reconstrucao` | O que este jogo reconstrói | Jogo | 1 |
| `jogo-modo-livre` | Depois do arco | Jogo | 19 |

---

## Construção

### `construcao-tevah` — Tevah: uma caixa que preserva

- **Camada:** T · **Referência:** Gênesis 6:14; Êxodo 2:3,5 · **Beat:** 2
- **Texto:** A palavra hebraica para a arca é *tevah* — a mesma do cesto em
  que o bebê Moisés foi posto no rio. Não é a palavra comum para navio.
  Por isso ela não tem mastro, vela, leme nem remos: não foi feita para
  navegar até um destino, e sim para flutuar e preservar vida enquanto as
  águas passam. Quem conduz a travessia não é o timoneiro; não há
  timoneiro.

### `construcao-gofer` — Madeira de gofer

- **Camada:** T (o nome e a ordem) + I (o que seria) · **Referência:**
  Gênesis 6:14 · **Beat:** 3
- **Texto [T]:** A ordem é construir com madeira de gofer. A palavra só
  aparece aqui em toda a Bíblia, e ninguém sabe ao certo que árvore é.
- **Texto [I]:** As leituras mais sérias apontam uma conífera resinosa —
  cipreste ou cedro são os candidatos clássicos —, madeira que resiste à
  água e ao apodrecimento. Neste jogo, o gofer é a árvore alta e reta da
  floresta do canteiro: reconstrução nossa, não identificação certa.

### `construcao-betume` — Betume por dentro e por fora

- **Camada:** T + I · **Referência:** Gênesis 6:14; cf. 11:3 · **Beat:** 6
- **Texto [T]:** A arca deve ser vedada com betume por dentro e por fora —
  duas passadas, não uma. É o que transforma madeira em casco.
- **Texto [I]:** Afloramentos naturais de betume existiam na antiga
  Mesopotâmia e o material era usado como argamassa. Onde Noé conseguiu o
  dele, o texto não conta; a coleta no canteiro é reconstrução do jogo.

### `construcao-covado` — O côvado e as medidas da arca

- **Camada:** T + I · **Referência:** Gênesis 6:15 · **Beat:** 2
- **Texto [T]:** Trezentos côvados de comprimento, cinquenta de largura,
  trinta de altura. A proporção é de seis para um — longa e estável como
  uma barcaça de deriva.
- **Texto [I]:** O côvado era medido do cotovelo à ponta dos dedos, cerca
  de 45 centímetros; um côvado longo antigo chegaria a 52. Neste jogo
  usamos 45: a arca tem 135 metros de comprimento, 22,5 de largura e 13,5
  de altura. Com o côvado longo, passaria de 150 metros. O texto dá a
  medida; a conversão é nossa.

### `construcao-compartimentos` — Compartimentos: os "ninhos"

- **Camada:** T + I · **Referência:** Gênesis 6:14 · **Beat:** 4
- **Texto [T]:** Por dentro, a arca é dividida em compartimentos. A palavra
  hebraica, *qinnim*, significa literalmente "ninhos" ou "células".
- **Texto [I]:** Como esses espaços se distribuíam, o texto não detalha.
  Os recintos, corredores e módulos que você constrói aqui são a nossa
  reconstrução de engenharia para caber todos os grupos com acesso,
  alimento e limpeza possíveis.

### `construcao-tsohar` — Tsohar: a faixa de luz

- **Camada:** T + I (+ R) · **Referência:** Gênesis 6:16; 8:6 · **Beat:** 5
- **Texto [T]:** A ordem manda fazer uma abertura de luz, o *tsohar*,
  terminada a um côvado por cima. A palavra vem de "brilhar" — não é a
  palavra comum para janela.
- **Texto [I]:** A leitura mais aceita é uma faixa contínua de abertura
  sob a cobertura, protegida pelo beiral, deixando luz entrar e o ar
  circular pelos três pavimentos. É o que você constrói aqui. Uma janela
  única, como nos desenhos infantis, não iluminaria nem ventilaria um ano
  de animais.
- **Texto [R]:** Tradições antigas imaginaram uma pedra luminosa ou
  claraboia de cristal no lugar da abertura. É tradição posterior, não
  está no texto.

### `construcao-porta` — A porta lateral

- **Camada:** T · **Referência:** Gênesis 6:16; 7:16 · **Beat:** 6
- **Texto:** Uma só porta, na lateral da arca, com a rampa de acesso. E há
  um detalhe que muda tudo: quando a família e os animais entram, quem
  fecha a porta por fora é Deus. Noé não se tranca lá dentro — ele é
  guardado. Por isso, neste jogo, selar a porta não é um botão seu.

### `construcao-pavimentos` — Três pavimentos

- **Camada:** T + I · **Referência:** Gênesis 6:16 · **Beat:** 5
- **Texto [T]:** Inferior, segundo e terceiro: três pavimentos empilhados
  dentro dos trinta côvados de altura.
- **Texto [I]:** Quem fica em cada andar, o texto não diz. Aqui os animais
  grandes ficam embaixo, pelo peso; as aves, em cima, perto da faixa de
  luz. É decisão de engenharia nossa — sensata, mas nossa.

## Animais

### `animais-tipos` — "Segundo o seu tipo"

- **Camada:** T + I/E · **Referência:** Gênesis 6:19–20; 7:14 · **Beat:** 8
- **Texto [T]:** Os animais entram "segundo o seu tipo" — a palavra
  hebraica *min* é uma categoria de observação antiga: o que se reconhece
  como o mesmo tipo de criatura. Não é a espécie da biologia moderna.
- **Texto [I/E]:** O texto não traz a lista. Os 162 grupos deste jogo são
  a nossa reconstrução para representar a diversidade que o texto resume
  em poucas palavras: aves, gado, feras e os que se arrastam. Nenhum
  número aqui é "o número da Bíblia".

### `animais-limpos` — Limpos e não limpos

- **Camada:** T · **Referência:** Gênesis 7:2; cf. 4:4 e Levítico 11 ·
  **Beat:** 8
- **Texto:** Séculos antes da lei de Moisés, a distinção entre animal limpo
  e não limpo já aparece — e Noé já a conhecia. Os limpos são os que podem
  ser oferecidos em sacrifício, como Abel já fazia. Guarde isso: é por
  causa dessa distinção que alguns animais entram em maior número, e é
  com eles que a história termina em altar. Quais grupos modernos deste
  jogo caem de cada lado é reconstrução nossa, aplicando a lista
  posterior de Levítico 11 com a camada indicada na ficha de cada grupo.

### `animais-sete-pares` — Sete pares, um par

- **Camada:** T (leitura adotada) + I/E · **Referência:** Gênesis 7:2–3 ·
  **Beat:** 8
- **Texto [T]:** De cada animal limpo e de cada ave, sete pares, macho e
  fêmea. Dos não limpos, um par. Os pares a mais não são sobra: sustentam o
  sacrifício ao fim da viagem sem extinguir o tipo. Algumas traduções leem
  "sete" em vez de "sete pares"; este jogo segue a leitura dos pares,
  que é a da maioria das traduções modernas.
- **Texto [I/E]:** No catálogo decidido deste jogo são 64 grupos de
  sete pares — 17 limpos terrestres e 47 aves — e 98 grupos de um par,
  somando 1.092 unidades. É a nossa reconstrução dos grupos, não uma
  lista que o texto forneça.

### `animais-vinda` — Eles vêm a Noé

- **Camada:** T + I · **Referência:** Gênesis 6:20; 7:8–9,15–16 · **Beat:** 8
- **Texto [T]:** O texto não manda Noé caçar, capturar ou colecionar. Os
  animais vêm a ele e entram dois a dois. O trabalho humano é preparar o
  lugar; a chegada não é conquista de caçador.
- **Texto [I]:** Por isso, aqui, cada grupo chega quando o recinto dele
  está pronto. O desafio é construir e cuidar — não colecionar espécies
  pelo mapa. Animais das águas não são mencionados: não há peixes em
  tanque nesta arca.

### `animais-idade` — Adultos ou jovens?

- **Camada:** T + I/E · **Referência:** Gênesis 6:19; 7:2–3 · **Beat:** 8
- **Texto [T]:** A ordem diz "macho e fêmea" — e só. Não diz adultos,
  não diz filhotes. O par entra para conservar a descendência viva, o
  que pede animais que venham a se reproduzir, não necessariamente
  adultos no dia do embarque.
- **Texto [I/E]:** Neste jogo, a maioria entra como adulto jovem; os
  grandes — elefante, girafa, hipopótamo — entram juvenis, já
  desmamados e comendo sozinhos, e crescem durante o ano dentro. Filhote
  de leite ou ninhego, sem a mãe, não atravessaria o ano; adulto pleno
  de elefante não caberia no recinto nem no estoque. É reconstrução
  nossa, declarada: o texto guarda silêncio, e nós mostramos a escolha
  em vez de escondê-la.

### `animais-alimento` — O estoque de alimento

- **Camada:** T + E · **Referência:** Gênesis 6:21 · **Beat:** 7
- **Texto [T]:** Noé deve armazenar de todo alimento que se come, para a
  família e para os animais. Um ano de bocas, calculado antes da primeira
  gota.
- **Texto [E]:** Quantidades e cardápio o texto não dá. Grãos, feno,
  sementes e frutas deste jogo são reconstrução — coerente com um mundo em
  que a carne só é liberada como alimento depois do dilúvio.

### `animais-corvo-pomba` — O corvo e a pomba

- **Camada:** T · **Referência:** Gênesis 8:6–12 · **Beat:** 14
- **Texto:** Primeiro o corvo, que vai e volta sem trazer resposta. Depois
  a pomba, três vezes, de sete em sete dias: volta sem nada; volta com um
  ramo de oliveira no bico — o primeiro verde depois de um ano de água; e
  na terceira não volta mais. Noé não apressa o sinal: espera os sete
  dias, cada vez. Neste jogo também não há atalho: a paciência é a
  mecânica.

### `animais-medo` — Medo e distância

- **Camada:** T + E · **Referência:** Gênesis 9:2 · **Beat:** 18
- **Texto [T]:** Depois da saída, medo e pavor dos seres humanos recaem
  sobre os animais, e eles são entregues nas mãos humanas. A relação
  muda: não é mais só cuidado dentro da arca; há distância, fuga e
  limite.
- **Texto [E]:** Neste jogo, animal selvagem observa, recua e foge;
  rebanho conhecido tolera a família, mas ainda se assusta. Domínio
  não vira captura, montaria, caça ou troféu. A aliança também alcança
  as criaturas.

### `animais-dispersao` — Eles se espalham

- **Camada:** T + I/E · **Referência:** Gênesis 8:17–19 · **Beat:** 19
- **Texto [T]:** Os animais saem por grupos para se espalhar pela
  terra, frutificar e multiplicar-se. A arca não é destino final; é
  preservação para a vida continuar fora dela.
- **Texto [I/E]:** Aves vão longe, animais ariscos procuram cobertura,
  rebanho limpo fica perto do cuidado. Adultos jovens e juvenis dos
  grandes amadurecem em ritmos diferentes: o mundo não volta cheio de
  uma vez.

## Mundo

### `mundo-sociedade` — O mundo antes das águas

- **Camada:** T + I · **Referência:** Gênesis 6:1–13; Mateus 24:38 ·
  **Beat:** 1
- **Texto [T]:** A humanidade se multiplica, e com ela a corrupção: a terra
  está cheia de violência. Noé é apresentado como a exceção — justo e
  íntegro na sua geração, alguém que andava com Deus. E a vida comum segue
  até o fim: comer, beber, casar, sem perceber o que vem.
- **Texto [I]:** Aldeias, mercado e caminho entre povoados são a nossa
  reconstrução desse mundo. Não há vilão nesta história: o conflito é a
  violência de todos, a indiferença da maioria e o tempo que passa.

### `mundo-oficios` — Tendas, lira, flauta e forja

- **Camada:** T · **Referência:** Gênesis 4:17–22 · **Beat:** 1
- **Texto:** Antes do dilúvio já há cidade, pastores que moram em tendas
  com seus rebanhos, músicos de lira e flauta e um forjador de bronze e
  ferro. É esse o nível de técnica do mundo de Noé: ofícios com mestres e
  tradição — e nenhuma máquina. As ferramentas da obra são de bronze e
  ferro, como as da forja que você vê na aldeia.

### `oficios-carpintaria` — Enxó, cavilha e corda

- **Camada:** I · **Referência:** Gênesis 6:14 · **Beat:** 3
- **Texto:** O texto manda fazer a arca de madeira e vedá-la com
  betume, mas não diz com que ferramentas. Reconstruímos o fazer com
  o repertório do antigo Oriente: machado para derrubar, serra que
  corta no puxão, enxó para desbastar a tábua, arco de broca para
  furar, encaixe travado por cavilha de madeira e amarração de corda
  de linho e pelo de cabra. Nas frestas, fibra socada e betume quente
  por cima — por dentro e por fora, como foi ordenado.

### `oficios-forja` — Bronze na mão, ferro raro

- **Camada:** T + I · **Referência:** Gênesis 4:22 · **Beat:** 1
- **Texto [T]:** Tubalcaim é lembrado como quem forjava todo
  instrumento de bronze e de ferro — a metalurgia já é ofício nomeado
  antes do dilúvio, ao lado do pastoreio e da música.
- **Texto [I]:** No nosso canteiro, o bronze é o metal de todo dia:
  machado, enxó, formão e serra, fundidos em molde, martelados,
  afiados na pedra e reciclados quando quebram. O ferro é raro e
  precioso, poucas peças herdadas e cuidadas. Nada de indústria:
  uma forja de carvão, um fole de couro e um ferreiro.

### `oficios-estoque` — Grão, azeite e jarro selado

- **Camada:** T + I · **Referência:** Gênesis 6:21; 9:3,20 · **Beat:** 7
- **Texto [T]:** Noé deve armazenar de todo alimento que se come,
  para a família e para os animais. Antes do dilúvio, o alimento do
  homem é o que a terra dá; a carne só é liberada depois, e a
  primeira vinha também é depois das águas.
- **Texto [I]:** Por isso o estoque aqui é grão, lentilha, figo e
  tâmara secos, azeite, mel e sal — guardados em jarros grandes
  selados com barro, tulhas elevadas e cestos, longe da umidade e
  das pragas. Sem adega, sem carne salgada: o cardápio segue o texto.

### `oficios-casa-e-roupa` — Tenda, barro, lã e linho

- **Camada:** T + I · **Referência:** Gênesis 4:17,20; 3:21 · **Beat:** 1
- **Texto [T]:** No mesmo mundo há uma cidade e pastores que moram em
  tendas com seus rebanhos. A roupa aparece cedo na história como
  cuidado: túnicas de pele feitas para o primeiro casal.
- **Texto [I]:** Vestimos esse mundo com o que ele tinha: lã como
  tecido comum, linho como tecido fino, pelo de cabra para tenda e
  manto grosso, couro para sandália e cinto. As casas são de barro
  com pátio e telhado plano de vigas e junco. Sem algodão, sem seda,
  sem botão — isso tudo vem muito depois.

### `mundo-longevidade` — Vidas de séculos

- **Camada:** T + I · **Referência:** Gênesis 5; 7:6; 9:28–29 · **Beat:** 1
- **Texto [T]:** As genealogias dão séculos de vida: Matusalém, 969 anos;
  Noé tem 600 quando as águas vêm e vive mais 350 depois. Gerações se
  sobrepõem por muito tempo — um ancião pode ter ouvido histórias de quem
  viu Enoque.
- **Texto [I]:** Fazendo as contas da genealogia, Matusalém morre no ano
  do dilúvio e Lameque, pai de Noé, cinco anos antes. Os anciãos se vão
  justo na reta final da obra. Longevidade aqui não é superpoder: Noé é
  um velho vigoroso que trabalha, não um jovem de barba postiça.

### `mundo-filhos-de-deus` — Filhos de Deus e nefilins

- **Camada:** T + I (leituras) · **Referência:** Gênesis 6:1–4 · **Beat:** 1
- **Texto [T]:** O texto diz que os "filhos de Deus" tomaram esposas entre
  as "filhas dos homens", e que havia nefilins na terra — "valentes da
  antiguidade, homens de renome". Não explica quem eram.
- **Texto [I]:** Três leituras atravessam os séculos: anjos caídos; a
  linhagem de Sete casando com a de Caim; ou reis e tiranos poderosos
  tomando esposas à força — o que combina com a violência que enche a
  terra logo em seguida. Este jogo não escolhe uma: os personagens falam
  disso com temor, e o mistério fica mistério. Nefilim aqui não é raça,
  inimigo nem chefe de fase.

### `mundo-pregacao` — Um pregador sem convertidos

- **Camada:** T + E · **Referência:** 2 Pedro 2:5; 1 Pedro 3:20 ·
  **Beat:** 4
- **Texto [T]:** A tradição bíblica posterior chama Noé de pregador da
  justiça e fala da paciência de Deus esperando enquanto a arca se
  preparava. O que ele dizia e como reagiam, não foi registrado.
- **Texto [E]:** Aqui, advertir os vizinhos custa tempo de obra — esse é o
  preço honesto. Não há contador de convertidos: o texto fecha a arca com
  oito pessoas, e este jogo não promete salvar quem o texto não salva. O
  que a pregação muda é o peso das despedidas.

### `mundo-aguas` — Águas de baixo e de cima

- **Camada:** T · **Referência:** Gênesis 7:11; 8:1–2 · **Beat:** 11
- **Texto:** As águas vêm de duas direções: as fontes do grande abismo se
  rompem embaixo, e as comportas dos céus se abrem em cima. Não é só
  chuva forte: é a criação se desfazendo, as águas de cima e de baixo se
  juntando de novo. E cessam dos dois lados, enquanto um vento faz as
  águas baixarem. A arca deriva sem leme — ninguém a conduz.

### `mundo-ararate` — Montes de Ararate

- **Camada:** T + I/R · **Referência:** Gênesis 8:4 · **Beat:** 12
- **Texto [T]:** A arca repousa sobre os montes de Ararate — montes, no
  plural: uma região, não um pico com nome.
- **Texto [I/R]:** Ararate é o reino de Urartu, terras altas ao redor do
  lago de Vã, no atual leste da Turquia e Armênia. O monte hoje chamado
  Ararate recebeu o nome depois; outras tradições antigas apontaram outros
  lugares. Aqui você pousa numa região montanhosa — sem placa de "foi
  exatamente aqui" e sem relíquia para colecionar.

### `mundo-vale-e-aldeia` — O vale e a aldeia

- **Camada:** T + I · **Referência:** Gênesis 4:2,17,20–22 · **Beat:** 1
- **Texto [T]:** O mundo de Noé já tem campo cultivado, rebanho, tendas,
  uma cidade fundada, lira, flauta e forja de bronze e ferro. Não é um
  mundo vazio esperando a arca: é uma sociedade funcionando.
- **Texto [I]:** Este jogo põe a obra num terraço seco sobre um vale
  cultivado, com a aldeia a uma caminhada e a mata nas encostas. O texto
  não diz onde a arca foi construída — o vale é reconstrução nossa, sem
  mapa moderno e sem placa de lugar exato. A cidade de Gênesis 4 fica
  longe, só mencionada: aqui manda a aldeia de ofícios.

### `mundo-rio` — O rio do vale

- **Camada:** I · **Referência:** — (vazio de Gênesis 6–7) · **Beat:** 1
- **Texto:** Gênesis não põe rio nenhum junto à obra. O rio deste jogo é
  reconstrução: água para gente e bicho, junco e argila na margem,
  cheio e turvo no inverno, baixo e claro no verão seco. Ele ensina a
  estação a quem mora no vale. Mas atenção: quando as águas vêm, não é
  "o rio que transbordou muito" — o texto fala de águas de baixo e de
  cima ao mesmo tempo. O rio sobe junto; ele não é a causa.

### `mundo-mata-de-gofer` — A mata alta

- **Camada:** T + I · **Referência:** Gênesis 6:14 · **Beat:** 3
- **Texto [T]:** A ordem é construir com madeira de gofer e vedar com
  betume por dentro e por fora. Gofer é palavra que só aparece aqui —
  ninguém sabe ao certo que árvore era.
- **Texto [I]:** Aqui ela cresce nas encostas, alta, reta e resinosa,
  como um cipreste ou cedro antigo — leitura provável, não certeza.
  Carvalho e terebinto ocupam a encosta seca; salgueiro e junco, a
  margem do rio. Conforme a obra avança, as clareiras avançam: a mata
  conta o tamanho da arca.

### `mundo-estacoes` — Semeadura, colheita, frio e calor

- **Camada:** T + I/R · **Referência:** Gênesis 8:22 · **Beat:** 3
- **Texto [T]:** Depois das águas, a promessa é de ritmo restaurado:
  semeadura e colheita, frio e calor, verão e inverno, dia e noite não
  cessarão. É a garantia de que o mundo volta a ter estações legíveis.
- **Texto [I/R]:** Neste vale o ano tem inverno chuvoso e verão seco:
  semeia-se no outono, colhe-se cevada e trigo na primavera, a azeitona
  vem no outono seguinte. Leituras antigas dividiram o versículo em seis
  estações de dois meses — tradição bonita, registrada aqui como
  tradição, não como calendário do texto.

## Tempo

### `tempo-cronologia` — A cronologia do ano

- **Camada:** T · **Referência:** Gênesis 7:6,11; 8:4–5,13–14 · **Beat:** 10
- **Texto:** O texto data tudo pela vida de Noé. Entrada e começo das
  águas: ano 600, mês 2, dia 17. Repouso nos montes: mês 7, dia 17. Topos
  visíveis: mês 10, dia 1. Cobertura removida: ano 601, mês 1, dia 1.
  Ordem de sair: mês 2, dia 27. Pouco mais de um ano dentro da arca —
  cerca de 370 dias. Este jogo comprime o tempo, mas mantém os marcos na
  mesma ordem e proporção.

### `tempo-quarenta-dias` — Quarenta dias de chuva

- **Camada:** T · **Referência:** Gênesis 7:12,17,24; 8:3 · **Beat:** 11
- **Texto:** A chuva dura quarenta dias e quarenta noites — mas as águas
  prevalecem por cento e cinquenta dias, subindo quinze côvados acima dos
  montes. Os quarenta são a fase mais intensa dentro dos cento e
  cinquenta, não o dilúvio inteiro. Quem resume a história a "quarenta
  dias" perde quase um ano de espera.

### `tempo-espera` — O ano da espera

- **Camada:** T + E · **Referência:** Gênesis 8:1–14 · **Beat:** 13
- **Texto [T]:** Depois do repouso, meses de nada além de água, vento e
  baixa lenta. Noé espera a terra secar e, mesmo vendo terra seca, espera
  a ordem de sair.
- **Texto [E]:** A rotina de cuidado deste jogo — alimentar, dar água,
  limpar, acalmar — é a nossa forma de jogar essa espera. O texto não a
  descreve dia a dia; descreve o essencial: eles estavam guardados, e
  precisavam continuar vivos até a porta abrir.

## Fé e aliança

### `alianca-altar` — O altar em terra seca

- **Camada:** T · **Referência:** Gênesis 8:20 · **Beat:** 17
- **Texto:** O primeiro ato de Noé em terra seca não é construir casa nem
  plantar: é levantar um altar e oferecer holocausto de animais limpos e
  aves limpas. É para isso que havia pares a mais. A gratidão vem antes
  da reconstrução — e neste jogo, sacrifício não é sistema de recompensa:
  é um ato único, sóbrio, no fim da travessia.

### `alianca-bencao` — Bênção e vida

- **Camada:** T · **Referência:** Gênesis 9:1–7 · **Beat:** 18
- **Texto:** Ao sair, a família recebe a bênção antiga: frutificar e
  encher a terra. A carne é liberada como alimento, com um limite — o
  sangue, que é a vida, não se come. E a vida humana é declarada
  intocável, porque o ser humano carrega a imagem de Deus. O mundo novo
  começa com bênção e com limite, ao mesmo tempo.

### `alianca-dieta-e-sangue` — Alimento e limite

- **Camada:** T + I/E · **Referência:** Gênesis 1:29; 9:3–6;
  Levítico 17:11,14 · **Beat:** 18
- **Texto [T]:** Depois da saída, todo ser vivo que se move é dado
  como alimento, como antes a vegetação. Mas carne com sua vida, isto
  é, com o sangue, não deve ser comida. A vida humana também é
  protegida, porque o ser humano carrega a imagem de Deus.
- **Texto [I/E]:** Se já se comia carne antes é debatido; a permissão
  explícita vem aqui. Neste jogo ela é registrada, não virada em caça
  ou abate jogável: permissão não é obrigação nem sistema central.

### `alianca-arco` — A aliança e o arco

- **Camada:** T · **Referência:** Gênesis 9:8–17 · **Beat:** 18
- **Texto:** Deus faz aliança não só com Noé, mas com toda criatura viva:
  nunca mais as águas destruirão a terra. O sinal é o arco nas nuvens —
  dado, não conquistado; promessa, não troféu. Quando você o vê no fim
  deste jogo, ele não é prêmio por desempenho. É a palavra de que a
  história não termina em água.

### `alianca-vinha` — Epílogo: a vinha

- **Camada:** T · **Referência:** Gênesis 9:20–27 · **Beat:** 19
- **Texto:** Depois da aliança, o texto não esconde a queda: Noé planta
  uma vinha, embriaga-se e é visto nu por Cam, que conta aos irmãos; Sem e
  Jafé o cobrem andando de costas. A maldição recai sobre Canaã, filho de
  Cam — não sobre Cam. Séculos de uso racista dessa passagem não têm base
  no texto e não têm lugar aqui. Este jogo termina no arco; o episódio
  fica registrado neste verbete, sem virar brincadeira nem fase.

### `mundo-dispersao` — Famílias, línguas e terras

- **Camada:** T + I · **Referência:** Gênesis 9:18–19; 10:1–32 ·
  **Beat:** 19
- **Texto [T]:** Sem, Cam e Jafé saem da arca, têm descendentes e
  deles a terra volta a ser povoada. Gênesis 10 organiza famílias,
  línguas, terras e nações a partir dos três filhos.
- **Texto [I]:** Os nomes misturam pessoa, povo, cidade e região, e
  nem toda identificação posterior é certa. Neste jogo isso é
  horizonte de gerações, não mapa moderno, facção, raça ou fase de
  fundar nações.

## Pessoas

### `personagem-noe` — Noé

- **Camada:** T (+ E no temperamento) · **Referência:** Gênesis 5:29;
  6:8–9,22; 7:5; 8:20; Hebreus 11:7 · **Beat:** 2
- **Texto [T]:** Filho de Lameque, que o nomeou esperando alívio do
  trabalho sobre a terra amaldiçoada. Justo e íntegro na sua geração,
  andava com Deus e achou graça. Avisado de coisas ainda não vistas,
  construiu — e obedeceu em tudo, do primeiro corte de madeira ao altar.
  Tem 600 anos quando as águas vêm.
- **Texto [E]:** O jeito dele no dia a dia — falas, humor, cansaço — é
  reconstrução nossa. A força dele aqui não é de herói de ação: é
  constância.

### `personagem-emzara` — Esposa de Noé

- **Camada:** T + R · **Referência:** Gênesis 6:18; 7:13; Jubileus 4:33 ·
  **Beat:** 2
- **Texto [T]:** Ela entra na arca e sai da arca. Gênesis não lhe dá nome,
  idade nem fala — e mesmo assim, sem ela não há família guardada.
- **Texto [R]:** O Livro dos Jubileus, escrito séculos depois, a chama
  Emzara; outra tradição a identifica com Naamá, irmã do forjador
  Tubalcaim. Usamos Emzara neste jogo com esta etiqueta: nome de tradição,
  não do texto. [E] Aqui ela guarda o estoque e a casa — quem sabe o que
  há, o que falta e quem está exausto.

### `personagem-sem` — Sem

- **Camada:** T + I · **Referência:** Gênesis 9:23,26; 10:22; 11:10 ·
  **Beat:** 3
- **Texto [T]:** Filho de Noé, pai de Elão, Assur, Arfaxade, Lude e Arã.
  Com Jafé, cobre a nudez do pai andando de costas, sem olhar. Recebe a
  bênção do pai e vive 600 anos.
- **Texto [I]:** Tem cerca de 98 anos quando entra na arca — homem adulto
  e casado, não rapaz. [E] Aqui ele é o filho da ordem: medidas, andaimes
  e a ronda dos pavimentos.

### `personagem-sedeqetelebab` — Esposa de Sem

- **Camada:** T + R · **Referência:** Gênesis 7:13; Jubileus 7 · **Beat:** 3
- **Texto [T]:** Entra e sai da arca com o marido. Gênesis não a nomeia.
- **Texto [R]:** Jubileus a chama Sedeqetelebab e conta que, depois do
  dilúvio, Sem fundou uma cidade com o nome dela. Tradição, não Gênesis.
  [E] Aqui ela cuida dos animais pequenos e das aves do pavimento
  superior — e é quem nota primeiro a pomba voltando.

### `personagem-cam` — Cam

- **Camada:** T · **Referência:** Gênesis 9:22,25; 10:6 · **Beat:** 3
- **Texto [T]:** Filho de Noé, pai de Cuxe, Mizraim, Pute e Canaã. É ele
  quem vê o pai embriagado e conta aos irmãos — e a maldição do episódio
  recai sobre Canaã, não sobre Cam.
- **Texto [E]:** Aqui ele é a força da família: rampa, carga pesada,
  animais grandes do pavimento inferior. Cam não é o vilão desta
  história, e nada nele ou nos descendentes dele tem a ver com cor de
  pele ou servidão herdada — esse uso da passagem é abuso posterior, sem
  base no texto.

### `personagem-naeltamauk` — Esposa de Cam

- **Camada:** T + R · **Referência:** Gênesis 7:13; Jubileus 7 · **Beat:** 3
- **Texto [T]:** Entra e sai da arca com o marido. Gênesis não a nomeia.
- **Texto [R]:** Jubileus a chama Naeltamauk e diz que Cam fundou cidade
  com o nome dela. Tradição, não Gênesis. [E] Aqui ela sustenta o
  trabalho invisível — água, limpeza, substrato — que mantém mais de mil
  animais vivos por um ano. O jogo trata esse trabalho como o que ele é:
  indispensável.

### `personagem-jafe` — Jafé

- **Camada:** T + I · **Referência:** Gênesis 9:23,27; 10:2,21 · **Beat:** 3
- **Texto [T]:** Filho de Noé, pai de Gomer, Magogue, Madai, Javã e outros.
  Com Sem, cobre o pai sem olhar. Recebe a bênção de expansão e de habitar
  nas tendas de Sem.
- **Texto [I]:** Pode ser o filho mais velho — uma leitura de Gênesis
  10:21 — mas o texto não fecha a ordem de nascimento, e este jogo não a
  afirma. [E] Aqui ele é o construtor do casco: escolha do gofer, tábuas
  longas e a vedação de betume.

### `personagem-adataneses` — Esposa de Jafé

- **Camada:** T + R · **Referência:** Gênesis 7:13; Jubileus 7 · **Beat:** 3
- **Texto [T]:** Entra e sai da arca com o marido. Gênesis não a nomeia.
- **Texto [R]:** Jubileus a chama Adataneses e diz que Jafé fundou cidade
  com o nome dela. Tradição, não Gênesis. [E] Aqui ela guarda sementes e
  grãos — o estoque que alimenta a viagem e o futuro que se planta depois
  dela, enquanto todos os outros olham para a água.

## Jogo

### `jogo-reconstrucao` — O que este jogo reconstrói

- **Camada:** E (sobre T/I/R) · **Referência:** — · **Beat:** 1
- **Texto:** Este jogo segue o relato de Gênesis e aprofunda o que ele
  deixa em aberto — mas reconstruir não é inventar sem dizer. Cada verbete
  deste códice mostra a camada: o que o texto afirma, o que inferimos com
  fundamento, o que a tradição posterior acrescentou e o que é criação do
  jogo para poder jogar. Quando algo aqui parecer fato e não tiver selo
  de texto, desconfie — e confira o verbete.

### `jogo-modo-livre` — Depois do arco

- **Camada:** E · **Referência:** Gênesis 8:22; 9:1–17 · **Beat:** 19
- **Texto:** O modo livre é criação do jogo depois dos créditos, não
  um capítulo escondido de Gênesis. Ele deixa habitar o vale em
  estações restauradas: plantar, cuidar do rebanho, observar rastros
  e descansar. Sem cidade, caça, vinha jogável, Babel ou contador de
  população. A campanha termina no arco; o modo livre é permanência,
  não conquista.

---

## Notas para implementação (frentes 4 e 6)

- IDs acima são estáveis e são a chave de desbloqueio no perfil; renomear
  título não muda ID. Verbete novo entra com ID novo, nunca reciclado.
- Gatilho de desbloqueio = primeiro alcance do beat na campanha; beats
  são os de NARRATIVA §3. `jogo-reconstrucao` e os de mundo do beat 1
  nascem abertos ao iniciar a primeira campanha.
- Texto exibido é o campo **Texto** (com blocos por camada quando houver);
  camada, referência e beat são metadados de UI, não parte do texto.
- Comprimento-alvo: 60–110 palavras por verbete, legível em 1280×800
  (Steam Deck) sem rolagem longa; verbetes de personagem podem passar um
  pouco pelo bloco de tradição.
- Localização futura: traduzir a partir destes textos PT, mantendo IDs,
  camadas e referências; nomes próprios seguem a grafia da tradução de
  referência de cada idioma, sem mudar a camada.
