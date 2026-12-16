// Dados compactos do catálogo (rodada 10; codificação v3 do Agente 3):
// só os campos que o núcleo consome dos JSONs de conceito. Importar os
// JSONs inteiros embarcava também campos editoriais que o gameplay nunca
// lê (materials/recipe_status dos 379 módulos; referências/fontes dos
// 162 grupos). Os JSONs seguem a fonte editorial fora da lane:
// `catalog.test.ts` deriva o catálogo esperado deles e cobra igualdade
// campo a campo com `buildCatalog()` — se a fonte mudar, o teste
// reprova até este arquivo ser regenerado (mesma derivação, sem mudar
// regra nem valor decodificado).
//
// Codificação v4 (números em base 36, 1 caractere = 0-35; separador
// só onde o campo varia — enxugar JS, mesmos valores decodificados):
// Módulos: idEnc(3, espaço à direita)kindEnc|requiresDeltas|
//   anchorRefsCSV[|animalIdx]
//   idEnc: 1º caractere = índice em MODULE_ID_PREFIXES; o resto é o
//     sufixo numérico do id (vazio nos ids sem número). Ex.: prefixo
//     "BERCO_" + "00".
//   kindEnc: índice em MODULE_KINDS; a etapa (stage) deriva de
//     MODULE_STAGE_BY_KIND. Exceção: kind "access" tem etapas variadas,
//     então vem "kind.stage" (ex.: "0.4").
//   requiresDeltas: para cada pré-requisito, distância (índice desta
//     linha − índice do pré-requisito) em base 36, 2 caracteres por
//     distância, sem separador.
//   animalIdx: índice do grupo em ANIMAL_ROWS (só recintos têm;
//     ausente nos demais).
//   anchorRefsCSV: 1 referência = âncora [x,0,0]; 3 = [x,y,z] (Blender,
//     Z para cima). Cada referência é índice em ANCHOR_VALUES, que
//     guarda os valores exatos da fonte como bits float32 em base 36
//     (arredondar mudaria a âncora; os bits não mudam valor nenhum).
// Animais: trechos "code:id,id,..." separados por "~" (mesmo code
// p/ ids seguidos; id pode trazer "|name")
//   name ausente = derivado do id ("_" vira "-" e capitaliza a 1ª
//     letra); preenchido só nos 4 nomes com acento que a derivação
//     não produz.
//   code: (deck-1)*4 + (quantity=14 ? 2 : 0) + (postura pousada ? 1 : 0).
//     `pousado` resume /pousado/ da postura, único uso que o núcleo faz
//     dela (classe ave em catalog.ts, junto das ratitas).

import { int36, replace, flatMap, split } from "./rows"
export const MODULE_KINDS = "access enclosure floor_lower floor_middle floor_upper hull_base hull_end hull_side roof storage_accommodation structural_frame temporary_support".split(" ")

export const MODULE_ID_PREFIXES = "BERCO_ BASE_ FRAME_ PISO_INF_ PISO_MED_ PISO_SUP_ LATERAL_BB_ LATERAL_BE_ TELHADO_ EXTREMIDADE_- EXTREMIDADE_ ENTRADA RAMPA_INF_MED RAMPA_MED_SUP PORTA RECINTO_INF-BB- RECINTO_INF-BE- RECINTO_MED-BB- RECINTO_MED-BE- RECINTO_SUP-BB- RECINTO_SUP-BE- DEPOSITOS_ALOJAMENTOS".split(" ")

export const MODULE_STAGE_BY_KIND = "063442555631"

// Âncoras: cada valor é o float32 exato da fonte, guardado como bits
// em base 36 sem separador (o decimal longo do float32 embarcava
// ~1,6 KB; os bits decodificam para o mesmo número, sem arredondar).
// O prefixo de 2 caracteres dos bits só tem 4 valores (0i/1h/0h/00):
// código de 1 dígito por valor + sufixo de 5 (enxugar JS, mesmos bits).
const ANCHOR_CODES = "01022321120110011111111111000000000012000000000011111111111111110001111111111111200000000000010111001112000011111112000000001111111122000000"
const ANCHOR_SUFFIXES = "1x7f1j2nyl0imz1xc0mriscx200000xircwgkrm5kp3l2y0qml252liyvu2ot6r5s92jgggbt34y6juoxeghswmd4wvu9s0v26f4ua328rmkg0q2dq8o6ygwl2l1cg2scg2ik1s5mxhc7icqoamq68bq22oci5fkda8sge2c5ceufi8fmiv4htpsdz9ost90ajq9i9tfa0934ai8ctb07mibdp2rbmopmbvocgc4nzacdnm5wfcaow1am8vn8xsv979cuv5kwuh3wgu3280tksu8ssphcs0m4gr8irkqgfeopoc1sow8owlp24gcbxts4dzb46yosg7qs5cyklj4xsi68x0etcw8bggvg83kuo4qotw1dssenswquh34paadcmmrr4j75s0b2znksiyo00n4sg42qrk6q9ds8ag3k9umtcbc0e8c43r4cw740doagwegdtsf8h6og0kjkz1gcgghfcwvj18gpfwn4jtmv419lvk69ekgve8x4s2srmm5ag2mgvai5hxpaa62ubceau3e2ymcw3sgsv2n4lu1ht4s7goyq0iuvmtqhmgji57ti99838k5u72kcv907vmat879bt2qgcgak7d3iepdqq8gvv388uhztit2e2rrju9fq1ag4nx4z9kw1cmfw8qnlzr3bz5oap2xtwk5yxj88owi4bn227cup3sdop70"
const anchorView = new DataView(new ArrayBuffer(4))
export const ANCHOR_VALUES: readonly number[] = [...ANCHOR_CODES].map(
  (code, i) => {
    anchorView.setUint32(
      0,
      [18, 53, 17, 0][+code] * 36 ** 5 +
        int36(ANCHOR_SUFFIXES.slice(i * 5, i * 5 + 5)),
    )
    return anchorView.getFloat32(0)
  },
)

// Primeiras 244 linhas (seções longitudinais) são geradas do padrão
// exato do manifesto — sufixo 00–26, kind/requires constantes por
// bloco e a mesma sequência de âncoras — em vez de embarcar a tabela
// repetida (codificação v4, enxugar JS). As restantes também geram
// do padrão (pairRows/enclosureRows/tailRows); MODULE_ROWS
// reconstruído é idêntico, linha
// a linha, ao da codificação v3 (catalog.test.ts cobra o decodificado
// contra os JSONs-fonte).
const SECTION_ANCHORS = "bfghijkclmnop56qrsdtuvwxyze"
const pad2 = (n: number) => `${n}`.padStart(2, "0")
const enc36 = (n: number) => n.toString(36).padStart(2, "0")
const sectionRows = <T>(length: number, row: (i: number) => T) =>
  Array.from({ length }, (_, i) => row(i))
// Recintos j/k 01-14 e a sequência de pré-requisitos da última linha
// seguem o padrão exato do manifesto (enxugar JS): requires sobe a
// cada duas linhas, âncora/grupo sobem a cada linha.
const enclosureRows = (prefix: string, req: number, y: number, animal: number) =>
  sectionRows(14, i =>
    `${prefix}${pad2(i + 1)}1|${enc36(req + (i >> 1))}${enc36(req - 81 + (i >> 1))}|${enc36(48 + i)},${y},0|${enc36(animal + i)}`,
  )
// Recintos j/k 21-40: deltas de pré-requisito sobem a cada linha
// (par extra a cada seis), âncora x sobe a cada duas, y alterna e
// grupo sobe a cada linha (enxugar JS, mesmo padrão exato).
const tailRows = (prefix: string, first: number, second: number, y: number, animal: number) =>
  sectionRows(20, i => {
    const extra = i % 6 > 3
    const step = i - (i / 6 | 0)
    const req = (base: number) =>
      enc36(base + step) + (extra ? enc36(base + step - 1) : "")
    return `${prefix}${21 + i}1|${req(first)}${req(second)}|${enc36(38 + (i >> 1))},${(y + (i & 1)).toString(36)},0|${enc36(animal + i)}`
  })
const desc36 = (start: number, count: number) =>
  sectionRows(count, i => enc36(start - i)).join("")
// Recintos f/g/h/i e j/k 15–20: pré-requisitos são dois grupos
// descendentes de mesmo comprimento (inícios em pares base 36 +
// comprimento por linha); âncora/grupo sobem a cada linha (enxugar
// JS, mesmo padrão exato do manifesto, linhas idênticas).
const pairRows = (prefix: string, starts: string, lens: string, anchors: string[], y: number, z: number, animal: number, first: number) =>
  [...lens].map((len, i) => {
    const start = starts.slice(i * 4, i * 4 + 4)
    return `${prefix}${pad2(first + i)}1|${desc36(int36(start.slice(0, 2)), +len)}${desc36(int36(start.slice(2)), +len)}|${anchors[i]},${y},${z}|${replace(enc36(animal + i), /^0/, "")}`
  })
const MID_ANCHORS = "1q,1r,6,1s,1t,1u".split(",")
const GENERATED_MODULE_ROWS = [
  ...sectionRows(27, i => [
    `0${pad2(i)}b||${SECTION_ANCHORS[i]}`,
    `1${pad2(i)}5|01|${SECTION_ANCHORS[i]}`,
  ]).flat(),
  ...sectionRows(28, i =>
    `2${pad2(i)}a|${i === 0 ? "1h" : i === 27 ? "0s" : enc36(55 - i) + enc36(53 - i)}|${i === 0 ? "b" : i === 27 ? "e" : enc36(66 + i)}`,
  ),
  ...flatMap(split("32|0s0r 43|1j1i0r 54|2a290r 67|3130 77|3s3r 88|4j4i29", " "), 
    spec => sectionRows(27, i =>
      `${spec[0]}${pad2(i)}${spec[1]}|${spec.slice(3)}|${SECTION_ANCHORS[i]}`,
    ),
  ),
]

export const MODULE_ROWS = [...GENERATED_MODULE_ROWS, `91 6|5a|2l
a1 6|4k|2m
b  0.2|6p|5
c  0.4|${desc36(162, 9)}${desc36(135, 9)}|5
d  0.4|${desc36(124, 8)}${desc36(97, 8)}|5
e  0.5|2c|5`,
  ...pairRows("f", "4l0u4j0s4i0r4g0p4g0p4f0o4f0o4e0n", "43423233", "2n,c,2o,2p,5,2q,2r,d".split(","), 10, 4, 0, 1),
  ...pairRows("g", "4t124r104p0y4n0w4m0v4j0s4i0r4h0q", "44435333", sectionRows(8, i => enc36(100 + i)), 11, 4, 8, 1),
  ...pairRows("h", "4a1a4a1a49194919491948184818471747174616461645154515451546164616", "2322323232322122", sectionRows(16, i => enc36(108 + i)), 1, 3, 16, 1),
  ...pairRows("i", "4q1q4p1p4p1p4o1o4p1p4o1o4o1o4o1o4o1o4o1o4o1o4o1o4o1o4n1n4m1m4m1m", "3231322222223322", sectionRows(16, i => enc36(124 + i)), 2, 3, 32, 1),
  ...enclosureRows("j", 159, 1, 48),
  ...pairRows("j", "4m2d4l2c4l2c4k2b4k2b4k2b", "323221", MID_ANCHORS, 1, 0, 62, 15),
  ...tailRows("j", 164, 83, 7, 68),
  ...enclosureRows("k", 199, 2, 88),
  ...pairRows("k", "5q3h5p3g5p3g5o3f5o3f5o3f", "323221", MID_ANCHORS, 2, 0, 102, 15),
  ...tailRows("k", 204, 123, 9, 108), `l  9|${desc36(296, 81)}|5`].join("\n")

export const ANIMAL_ROWS = "0elefantes,rinocerontes,hipopotamos,tapires,cavalos,asnos,zebras,camelos~2bovinos,bufalos,bisoes,iaques,girafas,alces,renas,cervos~6ovelhas,cabras,ibex,gazelas,orix,impala,kudu,gnus~4gorilas,chimpanzes,leoes,tigres,leopardos,jaguares,pumas,guepardos,ursos_pardos,ursos_negros,lobos,raposas,hienas,chacais,porcos,javalis,cangurus,vombates,capivaras,tamanduas~6avestruzes,emas~4babuinos,macacos~bpombos,corvos,galinhas,perdizes,pavoes,patos,marrecos,araras,cacatuas,pica_paus,poupas,andorinhoes,pardais,canarios,aguias,cegonhas,pelicanos,grous,cucos,corujas_pequenas~8coelhos,hiraxes,marmotas,porcos_espinhos,porquinhos_da_india,gerbos,ratos,toupeiras,texugos,mangustos,jabutis,iguanas,teius,camaleoes,escincos,pitons,viboras,crocodilianos,sapos,salamandras~brolinhas,gralhas,codornas,faisoes,perus,gansos,papagaios,periquitos,tucanos,martins_pescadores,andorinhas,cotovias,tentilhoes,pintassilgos,abutres,garcas,cormoroes,flamingos,beija_flores,falcoes_pequenos~8lebres,esquilos,castores,chinchilas,hamsters,camundongos,musaranhos,ouricos,furoes~9morcegos~8tartarugas_semiaquaticas,varanos,agamas,lagartixas,jiboias,cobras_nao_peconhentas,najas,ras,pererecas,cecilias~4preguicas|Preguiças,tatus,pandas,coalas,lemures|Lêmures,lontras,suricatos,ocapis,pangolins,porcos-formigueiros~7pinguins,kiwis,casuares,cisnes,turacos~8formigas,abelhas,vespas,cupins,besouros,borboletas,mariposas,gafanhotos,grilos,louva-a-deus,bichos-pau,baratas,aranhas,escorpioes|Escorpiões,centopeias,piolhos-de-cobra,caracois-terrestres|Caracóis terrestres,lesmas,minhocas"
