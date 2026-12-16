# Resolução no papel das divergências A de critério do catálogo

> Frente 9 (base bíblica), rodada 20 — 2026-12-15.
> Objeto: divergências **A1** (ocapis), **A2** (aves em Levítico 11),
> **A3** (gafanhotos/invertebrados) e **A6** (colônias/hermafroditas) de
> `docs/AUDITORIA-CATALOGO.md`.
> **Decisão do dono (2026-12-15): resoluções aprovadas.** A1 (ocapis
> limpo/sete pares), A2 (segundo eixo levítico das aves, sem mudar
> embarque), A3 (gafanhotos/grilos limpos levíticos mantendo um par) e
> A6 (colônias como unidade fundadora; hermafroditas sem 1+1) valem
> como decisão de design. Totais decididos: **162 grupos, 1.092
> unidades, 17 limpos terrestres, 64 grupos de sete pares e 98 de um
> par**. Este documento não edita JSON, Space nem código: aplicação
> nas fontes é das frentes donas. Em seguida o dono aprovou também
> **16A** (altar de 38 grupos, só limpas presumidas) e **17A**
> (total como 1.092 unidades de planejamento), em 2026-12-15.

## Regra-mestra decidida: dois eixos, sem misturar

O catálogo deve separar explicitamente:

1. **`classe_embarque`** — quantidade pela regra adotada de Gênesis:
   sete pares dos limpos terrestres e das aves, um par dos demais
   (Gn 7:2–3, leitura “sete pares” já adotada; camada T para a regra,
   I para enquadrar grupos modernos).
2. **`status_levitico_aplicado`** — `limpo`, `nao_limpo` ou `incerto`,
   aplicando Levítico 11 / Deuteronômio 14 retroativamente aos grupos
   modernos (camada I; identificação de nomes antigos pode ser incerta).

Os dois eixos coincidem nos mamíferos terrestres limpos. **Não coincidem**
necessariamente nas aves (todas embarcam sete pares, mas nem toda ave é limpa
para o altar) nem nos “que se arrastam” com exceção alimentar (gafanhotos).
Misturar os eixos num campo só foi a raiz de A2 e A3; aplicar o critério
terrestre de forma inconsistente foi a raiz de A1.

Totais decididos de referência: **162 grupos, 1.092 unidades; 64
grupos de sete pares (17 limpos terrestres + 47 aves); 98 grupos de
um par.** Código, planejador, JSON e Space ainda precisam aplicar a
mudança; até lá, 1.080/16/63/99 é o estado antigo a migrar, não a
referência de design.

---

## A1. Ocapis — decidido: limpo terrestre, sete pares

### Critério

Para mamífero terrestre, o sinal aplicado é conjuntivo: **casco totalmente
fendido + ruminação** (Lv 11:3; Dt 14:6). O ocapi é girafídeo, ruminante e de
casco fendido — o mesmo enquadramento que já coloca `girafas` entre os limpos.
Não há critério zoológico ou textual conhecido que sustente girafa limpa e
ocapi não limpo dentro da regra que o projeto adotou. Manter ocapi como não
limpo só seria defensável se o projeto abandonasse o critério dos sinais e
adotasse outra regra declarada (por exemplo, só animais nomeados/conhecidos no
horizonte antigo) — mas essa regra derrubaria também vários dos 16 limpos
atuais (bisões, iaques, gnus, kudu etc.) e não é a regra vigente.

**Decisão registrada (dono, 2026-12-15):** `ocapis` =
`status_levitico_aplicado: limpo`, com `criterio: "casco fendido +
ruminação (Lv 11:3 aplicado; I)"`, e **sete pares** pela regra de
embarque adotada. A camada continua I no enquadramento do grupo
moderno; a aprovação fecha o design, não transforma a classificação
em afirmação textual.

### Impacto aprovado

| Total | Hoje | Com ocapis sete pares |
|---|---:|---:|
| Grupos | 162 | 162 |
| Unidades | 1.080 | **1.092** (+12) |
| Limpos terrestres | 16 | **17** |
| Grupos de sete pares | 63 | **64** |
| Grupos de um par | 99 | **98** |
| Aves sete pares | 47 | 47 |

Custos a acompanhar na mesma mudança: recinto `PLAN-ocapis` hoje tem
7,56 m² úteis para 2 indivíduos adultos jovens (envelope 2,1 × 0,72 × 1,5 m);
14 não cabem por simples troca de número — planejador precisa redimensionar/
realocar, gameplay precisa atualizar catálogo, simulação, holocausto (+1 grupo
limpo no altar, conforme a pergunta 16) e testes que travam
16/63/99/1.080. Idade permanece adulto jovem pela decisão do dono;
não vira juvenil só por entrar nos limpos.

### Alternativa descartada

Manter 1 par/1.080 com exceção etiquetada foi descartado pela
aprovação. Não deve ser reintroduzido como provisório silencioso na
migração do catálogo.

---

## A2. Aves de Levítico 11 — subcampo novo, embarque não muda; altar muda

### Critério

Gn 7:3 manda sete pares **das aves**, sem restringir às limpas. Logo, status
levítico de ave **não altera quantidade de embarque**: as 47 continuam com 14.
O que falta é o segundo eixo, porque Gn 8:20 fala em holocausto “de toda ave
limpa” e o Space precisa responder quais são limpas/não limpas.

Lv 11:13–19 e Dt 14:12–18 dão uma **lista negativa** de aves proibidas, sem
teste anatômico como o dos mamíferos terrestres; o não nomeado é permitido
na lógica da lista. Porém vários nomes hebraicos são de identificação moderna
incerta, e o catálogo contém fauna fora do horizonte geográfico do texto.
Por isso o subcampo recomendado tem três valores, todos camada I:

- **`nao_limpo_provavel`** — grupo corresponde, com identificação razoável ou
  analogia forte “segundo o seu tipo”, a nome da lista proibida.
- **`limpo_presumido`** — grupo do Velho Mundo/horizonte plausível, não
  nomeado na lista; pombos e rolinhas têm apoio positivo adicional pelo uso
  sacrificial posterior.
- **`incerto`** — identificação do termo hebraico disputada, ou grupo fora do
  horizonte (Américas/Oceania/África austral) onde o silêncio da lista não é
  evidência suficiente para presumir.

Dieta não é critério: martim-pescador piscívoro não vira não limpo por comer
peixe, e flamingo de brejo não vira não limpo por analogia ecológica solta.
A lista manda; ecologia só ajuda a identificar nome, não cria proibição nova.

### Classificação recomendada das 47 aves

**Não limpo provável — 12 grupos:**
`aguias`, `abutres`, `corvos`, `gralhas`, `avestruzes`, `poupas`,
`corujas_pequenas`, `pelicanos`, `cegonhas`, `garcas`, `cormoroes`,
`falcoes_pequenos`.

Notas de fronteira: `avestruzes` e `pelicanos` dependem de identificações
tradicionais disputadas (*bat hayya‘ănâ* também lido como coruja; *qā‘at*
também lido como coruja-do-deserto) — ficam “provável”, nunca fato.
`gralhas` entra por analogia corvídea a “corvo segundo o seu tipo”, com
confiança menor que `corvos`. `cormoroes` segue a identificação comum de
*šālāk*. Morcego, que fecha a lista antiga, já está corretamente fora das
aves no catálogo, como mamífero de um par.

**Limpo presumido — 21 grupos:**
`pombos`, `rolinhas`, `galinhas`, `perdizes`, `pavoes`, `patos`, `marrecos`,
`pica_paus`, `andorinhoes`, `pardais`, `canarios`, `grous`, `codornas`,
`faisoes`, `gansos`, `martins_pescadores`, `andorinhas`, `cotovias`,
`tentilhoes`, `pintassilgos`, `flamingos`.

**Incerto — 14 grupos:**
`emas`, `casuares` (ratitas fora do horizonte; analogia com avestruz não é
critério da lista), `araras`, `cacatuas`, `perus`, `papagaios`, `periquitos`,
`tucanos`, `beija_flores`, `pinguins`, `kiwis`, `turacos` (fora do horizonte
ou grupo moderno largo demais), `cucos` (*šaḥap* já foi lido como cuco e como
gaivota), `cisnes` (*tinšemet* já foi lido como cisne e como coruja).

Conferência: 12 + 21 + 14 = **47**.

### Impacto nos totais

- **Embarque:** nenhum por A2. Continuam 47 aves × 14 = 658 unidades;
  com A1 aprovado, os totais gerais são 1.092 unidades e 64 grupos de
  sete pares.
- **Altar:** **16A aprovada pelo dono (2026-12-15)** — só limpas
  presumidas. Cenários que foram comparados, com A1:
  - só limpo presumido: 17 limpos terrestres + 21 aves = **38 grupos**;
  - limpo presumido + incerto: 17 + 35 = **52 grupos**;
  - todas as aves: 17 + 47 = **64 grupos**, estado que a simulação
    alcançará ao aplicar A1 se nenhuma regra de altar mudar.

**Decisão:** altar só com `limpo`/`limpo_presumido` (38 grupos);
`incerto` não é oferecido nem chamado de não limpo (16A).

---

## A3. Gafanhotos e invertebrados — exceção real, sem cascata automática

### Critério

Lv 11:20–23 proíbe em regra os “que se arrastam” alados, mas abre exceção
expressa para os que têm pernas articuladas de salto; Lv 11:22 nomeia quatro
termos tradicionalmente lidos como gafanhoto/locusta, locusta devastadora,
grilo e gafanhoto-de-campo (identificação fina incerta, família do salto
clara). Portanto `gafanhotos` e `grilos` **não devem** continuar rotulados
simplesmente “não limpos” no eixo levítico.

Ao mesmo tempo, a exceção é **alimentar** (Lv 11) e posterior; a quantidade
de embarque dos “que se arrastam” em Gênesis não recebe a cláusula de sete
pares dada aos limpos terrestres (Gn 7:2) e às aves (Gn 7:3). A leitura de
escopo recomendada é: sete pares = limpos terrestres + aves; demais
categorias, inclusive invertebrado com exceção alimentar posterior, embarcam
um par/unidade reprodutiva. Isso evita transformar cada exceção de Levítico
em multiplicação retroativa sem texto de Gênesis que a peça.

### Recomendação

- `gafanhotos`: `status_levitico_aplicado: limpo` (I; exceção de Lv 11:21–22),
  `classe_embarque: um par`.
- `grilos`: `status_levitico_aplicado: limpo` (I; leitura comum de um dos
  quatro termos), `classe_embarque: um par`. Se a frente de animais quiser
  máxima cautela filológica, `incerto` com nota é aceitável; “não limpo” seco,
  não.
- Demais invertebrados/aracnídeos (17 grupos) e anfíbios (5): trocar o rótulo
  seco por `nao_limpo` apenas onde Lv 11 realmente enquadra a categoria
  (“que se arrastam” alados/terrestres), sempre com nota de que aplicar a
  categoria a grupo moderno é I/E. Onde o enquadramento for forçado demais,
  `incerto` é mais honesto que certeza em bloco.
- Nenhum inseto entra no altar: exceção alimentar não é oferta sacrificial.

### Impacto nos totais

- **Decidido:** nenhum impacto adicional de A3. Com A1, continuam
  162 grupos, 1.092 unidades, 64 sete pares e 98 um par; A3 muda só
  etiquetas de 2 grupos (e notas dos demais).
- **Alternativa de coerência máxima** (se o dono mandar que todo limpo
  levítico embarque sete pares): só `gafanhotos` viraria +12 indivíduos
  (64 sete pares, 98 um par, 1.092); `gafanhotos` + `grilos` virariam +24
  (65 sete pares, 97 um par, 1.104). Não recomendo: estende Gn 7:2 além do
  escopo que o próprio texto delimita e cria precedente para reabrir outras
  categorias por analogia.

**Decisão registrada:** vale a recomendação — etiqueta levítica
corrigida, embarque de um par mantido. A alternativa de coerência
máxima não foi aprovada.

---

## A6. Colônias e hermafroditas — unidade reprodutiva, não “casal” falso

### Critério

“Macho e fêmea” (T) é a regra do par para os animais em geral; aplicá-la como
1 macho + 1 fêmea literais a colônia eussocial e a hermafrodita simultâneo é
reconstrução nossa biologicamente falsa. A base já previa “adultos
reprodutores (e a colônia, onde houver)” para insetos/invertebrados
(BASE-BIBLICA §2.8). O campo de quantidade precisa dizer **o que a unidade
contada é**, em vez de fingir censo de organismos.

### Recomendação por grupo

- **`formigas`, `abelhas`:** 1 **colônia fundadora** — rainha fecundada +
  operárias (e estrutura do ninho/favo para modelagem). Não há “macho” a
  bordo como par permanente; macho é fase de voo nupcial. Sexos: não aplicar
  1+1.
- **`cupins`:** 1 **colônia fundadora** — rei + rainha + operárias/soldados.
  Aqui há par reprodutor permanente, mas a unidade que atravessa o ano é a
  colônia, não o casal isolado.
- **`vespas`:** marcar condicional. Se a forma de referência for vespa social,
  mesma regra de colônia; se for solitária, um par. Hoje a forma é genérica
  demais para decidir — frente de animais fixa a forma ou etiqueta `incerto`.
- **`minhocas`, `caracois-terrestres`, `lesmas`:** **2 indivíduos
  hermafroditas** (função masculina e feminina no mesmo indivíduo, com troca
  recíproca típica). Quantidade continua 2; `machos: 1, femeas: 1` deve virar
  nulo/não-aplicável com nota, porque nenhum dos dois é “o macho” ou “a fêmea”.

Modelagem acompanha a biologia: colônia se modela como rainha + operárias +
favo/cupinzeiro/formigueiro em microterrário, não como dois insetos gigantes
de leitura. Envelope atual é de indivíduo de leitura visual; ficha deve dizer
isso para não virar escala da colônia.

### Impacto nos totais

Depende do que o número de capa significa — e isso precisa ser declarado:

- **Unidade biológica decidida:** colônia fundadora e hermafroditas
  sem 1+1, como acima. Com A1, o total numérico de referência passa a
  **1.092 unidades**.
- **Semântica decidida (17A, 2026-12-15):** declarar 1.092
  **unidades de planejamento** (colônia como unidade reprodutiva
  equivalente ao par) ou **1.089 unidades contadas** (3 colônias = 1
  cada; 1.088 se `vespas` social entrar). Grupos continuam 162 e as
  classes decididas são 64 sete pares / 98 um par.
- **Censo literal de organismos:** não usar. Colônia tem centenas a milhares
  de indivíduos e o total viraria número inventado, incomparável com os
  demais grupos.

**Decisão registrada:** 17A — 1.092 unidades de planejamento.
A correção biológica das fichas também está aprovada.

---

## Resumo da decisão

| Item | Resolução aprovada | Muda embarque? | Quem aplica / o que resta |
|---|---|---|---|
| A1 ocapis | **Decidido:** limpo terrestre, sete pares | **Sim:** 1.080→1.092; 16→17; 63→64; 99→98 | animais+gameplay+Space aplicam |
| A2 aves Lv 11 | **Decidido:** subcampo 12 não limpo provável / 21 limpo presumido / 14 incerto; altar 16A = 38 grupos | Não | gameplay aplica altar; animais+Space aplicam dado/filtro |
| A3 gafanhotos | **Decidido:** limpo levítico aplicado, um par de embarque | Não | animais+Space corrigem etiqueta |
| A6 colônias | **Decidido:** unidade reprodutiva/colônia; hermafroditas sem 1+1; 17A = unidades de planejamento | Total 1.092 unidades de planejamento | animais+Space corrigem ficha/modelagem e redação |

A aprovação não abandona a regra adotada de sete pares/um par, a
decisão de idade do dono ou os 162 grupos. Critério, etiqueta e total
decididos agora contam a mesma história; aplicação em código, JSON,
planejador e Space é etapa separada e precisa de recibo próprio.

## Fontes consultadas

- Texto e estrutura das listas: Lv 11:3, 11:13–23; Dt 14:4–6, 14:12–20;
  Gn 6:19–20; 7:2–3, 7:8–9; 8:20. Paráfrase, sem reprodução extensa.
- Aves não limpas: lista negativa sem teste anatômico e identificações
  hebraicas disputadas — BiblicalTraining Library, “Unclean Birds”:
  https://biblicaltraining.org/library/unclean-birds
- Exceção dos saltadores: Lv 11:21–22 nas traduções correntes (locusta,
  grilo, gafanhoto) — comparativo:
  https://classic.biblegateway.com/passage/?search=Lev.11.20-Lev.11.25&version=OJB;NIV;KJV
- Ocapi como girafídeo ruminante de casco fendido, ao lado da girafa:
  https://eol.org/pages/308387/articles e
  https://rabbikaganoff.com/tag/kosher-animals/
- Colônias eussociais (rainha/operárias; cupins com rei e rainha):
  https://www.lsuagcenter.com/profiles/lbenedict/articles/page1558637166771
- Hermafroditismo simultâneo em minhocas, caracóis e lesmas terrestres:
  https://sites.lsa.umich.edu/eeblog/2020/11/20/simultaneous-hermaphroditism/
