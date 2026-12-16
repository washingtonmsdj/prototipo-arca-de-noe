// Diário da família: a interface da espera (docs/ANO-DENTRO.md §8 e
// docs/NARRATIVA.md §3). Uma entrada curta por beat, com a data interna
// quando o texto a dá e a referência que ancora o beat.
//
// Camadas: o fato de cada beat é T (com referência); a voz do diário —
// quem registra, o que se viu pela faixa de luz, o cansaço do dia — é
// criação do jogo (E) sobre reconstrução (I), e a interface diz isso.
// Nenhuma fala é colocada na boca de Deus como citação, e não existe
// barra de fé, pontos de oração ou moral em número (ANO-DENTRO §8/§11):
// a espera aparece em cena e em registro, nunca em medidor.
//
// Texto provisório etiquetado: gerado a partir de NARRATIVA/ANO-DENTRO;
// corrigir nos docs da frente 9 e regenerar aqui, como no códice.

import { isEn, referenceLabel, t, type Locale } from "./i18n"
import { filterBySearch, uniqueValues } from "./record"
import { len, filter, map, idx } from "../game/rows"

export interface JournalEntry {
  id: string
  /** Beat de NARRATIVA §3 (1..19) em que a entrada é escrita. */
  beat: number
  act: string
  /** Data interna do relato ou marca da fase; nunca data a.C. */
  dateLabel: string
  title: string
  /** Registro parafraseado, voz da família (E); sem citação inventada. */
  body: string
  /** Âncora no texto (T) do beat. */
  reference: string
}

// Enxugar o JS sem cortar conteúdo: entradas em tuplas
// [ato, data interna, título, registro, referência sem o prefixo
// "Gênesis "]; beat é a posição (1..19), o id deriva dele
// (diario-beat-NN) e JOURNAL_ENTRIES reconstrói objetos idênticos.
const JOURNAL_ACTS = "Ato I — O mundo e o chamado~Ato II — A obra~Ato III — Os animais e a entrada~Ato IV — O ano dentro~Ato V — Saída, altar e aliança".split("~")

// Linhas "ato|data|título|registro|referência" separadas por "~"
// (enxugar JS, margem fina): mesmos objetos reconstruídos abaixo.
const JOURNAL_ROWS = "0|antes da obra|A aldeia segue a sua vida|Forja, lira, água do poço, gente comprando e vendendo. Uma briga no caminho e todos fingiram não ver. Os mais velhos ainda lembram de outro tempo; os mais novos já não estranham nada.|4:20–22; 6:11–13~0|o chamado|A medida marcada no chão|Trezentos côvados de comprimento, cinquenta de largura, trinta de altura. Marcamos a medida no canteiro e a família inteira ficou em silêncio olhando o tamanho daquilo. Madeira de gofer, betume por dentro e por fora, três pavimentos, uma porta só.|6:14–21~1|primeiras tábuas|A primeira madeira|A resina do gofer gruda nas mãos e o cheiro fica na roupa. Uma tábua de casco pesa mais do que dois homens imaginavam. Dividimos o trabalho: corte, transporte e preparo, cada um com a sua parte.|6:14~1|casco erguendo|Compartimentos|A caixa já toma o canteiro e os vizinhos param para olhar, depois voltam para a vida deles. As células internas vão se fechando uma a uma. Falar com quem passa custa o tempo da obra; calar também custa alguma coisa.|6:14–16~1|cobertura posta|Luz pela faixa|Fechamos os pavimentos e a cobertura, e a luz entrou pela faixa sob o telhado pela primeira vez. Por dentro, deixou de ser canteiro: virou lugar. Grandes embaixo, aves em cima, assim decidimos os recintos.|6:16~1|vedação|Betume por dentro e por fora|Duas passadas, como foi ordenado: por dentro e por fora. O betume quente queima se descuidar e o cheiro não sai do cabelo. A porta lateral está instalada, com a rampa. Por fora, pronta; por dentro, ainda vazia e silenciosa.|6:14,16~1|estoque|A conta de um ano de bocas|Grão, forragem, fruta seca, azeite, mel e sal em jarro selado. Cada compartimento que enche é uma pergunta: chega para todos, por quanto tempo? Guardamos também semente, para depois.|6:21~2|eles vêm|Dois a dois, subindo a rampa|Não fomos buscar nenhum: vieram. Grupo após grupo, aves para o pavimento de cima, os grandes para o de baixo. Sete pares dos limpos e das aves, um par dos demais. O trabalho foi preparar recinto por recinto e não atrapalhar.|6:19–20; 7:2–3,8–9,15–16~2|última chamada|Entramos os oito|Ronda final, últimos animais, e a família entrou. Ao longe a aldeia seguia comendo, bebendo e casando, como em qualquer dia. Olhar para trás ou não olhar: cada um fez do seu jeito.|7:13; Mateus 24:38~2|ano 600, mês 2, dia 17|A porta se fechou por fora|Não fomos nós. A luz da porta foi sumindo e a madeira assentou com um som que ninguém aqui vai esquecer. Ficamos os oito em silêncio, ouvindo os animais se acomodarem no escuro novo.|7:11,16~3|chuva de quarenta dias|Água de cima e de baixo|Quarenta dias de chuva e o casco rangendo com o balanço. Pela faixa de luz, só água e céu fechado. A rotina nasceu sob pressão: água nos cochos, ração, limpeza, acalmar quem se assusta com o barulho. O trabalho virou o nosso relógio.|7:11–12,17~3|ano 600, mês 7, dia 17|O balanço parou|As águas prevaleceram por meses e nós derivamos sem rumo nem referência. Hoje o movimento mudou: a arca repousou. Nada mudou por fora — continua só água pela faixa — mas o silêncio novo diz que assentamos em algum monte.|7:19–24; 8:4~3|ano 600, mês 10, dia 1|Topos de montes|Um vento passou e as águas começaram a baixar. Hoje, pela faixa de luz, apareceram os primeiros topos. A família cansada olhou sem dizer nada por um tempo. Ainda não é saída; é referência. Continuamos as rondas sem afrouxar.|8:1–5~3|as aves, de sete em sete dias|O ramo de oliveira|O corvo foi e voltou. A pomba voltou sem nada; esperamos sete dias. Voltou outra vez, e no bico trazia uma folha de oliveira — o primeiro verde depois de meses de madeira, água e cheiro de recinto. Esperamos mais sete dias, e ela não voltou.|8:6–12~3|ano 601, mês 1, dia 1|Cobertura removida|Tiramos a cobertura e a luz plena entrou pela primeira vez em um ano. A terra está secando à vista, e mesmo assim esperamos a ordem de sair. Ver a terra e ainda esperar: esse é o último teste, e ele se faz sem atropelar.|8:13–17~4|ano 601, mês 2, dia 27|Saímos|A porta se abriu e descemos a rampa para a terra seca. Soltamos os animais grupo por grupo, como entraram. O mundo lavado e vazio, montes ao redor. Terra firme debaixo dos pés outra vez.|8:14–19~4|primeiro altar|Holocausto dos limpos|Erguemos um altar e oferecemos dos animais limpos e das aves limpas — para isso os pares a mais vieram conosco e foram guardados o ano inteiro. A família inteira em terra firme, pela primeira vez.|8:20~4|aliança|O arco nas nuvens|Bênção para frutificar, cuidado com a vida e o sangue, e uma aliança com toda criatura. Nas nuvens, o arco. Não foi conquistado nem merecido pela nossa rotina: foi dado. Registramos para os que vierem depois saberem o que vimos.|9:1–17~4|epílogo|O que fica por contar|Daqui em diante a história se espalha pelas famílias da terra. O diário da arca se fecha; o resto é vida comum outra vez — plantar, construir, lembrar. Que quem ler saiba distinguir o que foi visto do que foi imaginado depois.|9:18–19; 10".split("~")

export const JOURNAL_ENTRIES: JournalEntry[] = map(JOURNAL_ROWS, 
  (row, index) => {
    const [act, dateLabel, title, body, reference] = row.split("|")
    return {
    id: `diario-beat-${`${index + 1}`.padStart(2, "0")}`,
    beat: index + 1,
    act: JOURNAL_ACTS[+act],
    dateLabel,
    title,
    body,
    reference: `Gênesis ${reference}`,
    }
  },
)

/** Entrada aberta = beat já alcançado; o futuro é espera, sem spoiler. */
export function journalEntryUnlocked(entry: JournalEntry, reachedBeat: number): boolean {
  return entry.beat <= reachedBeat
}

export function unlockedJournalCount(reachedBeat: number): number {
  return len(filter(JOURNAL_ENTRIES, entry => journalEntryUnlocked(entry, reachedBeat)))
}

/** Dica sem spoiler para entrada ainda não escrita (casca localizada). */
export function journalLockedHint(
  entry: JournalEntry,
  locale?: Locale,
): string {
  return t(locale, "journal.lockedHint", { moment: entry.beat })
}

/**
 * Busca sem acento/caixa. Entrada bloqueada só é achável pelo ato e pela
 * dica — buscar pelo conteúdo não vaza o que ainda não aconteceu.
 */
export function searchJournal(
  query: string,
  act: string | null,
  reachedBeat: number,
  locale?: Locale,
): JournalEntry[] {
  return filterBySearch(JOURNAL_ENTRIES, query, act, entry => entry.act, entry =>
    journalEntryUnlocked(entry, reachedBeat)
      ? [entry.title, journalEntryTitle(entry, locale), entry.act, journalActLabel(entry.act, locale), entry.dateLabel, journalEntryDate(entry, locale), entry.reference, journalEntryReference(entry, locale), entry.body, journalEntryBody(entry, locale)]
      : [entry.act, journalActLabel(entry.act, locale), journalLockedHint(entry, locale)],
  )
}

export function journalActs(): string[] {
  return uniqueValues(map(JOURNAL_ENTRIES, entry => entry.act))
}

// Rótulos no idioma da casca: o valor interno segue o PT do catálogo
// (filtro/busca não mudam); só a exibição traduz. Título, data interna
// referência e corpo do registro têm EN, como o códice inteiro.
const JOURNAL_ACT_TITLES_EN = "The world and the call~The work~The animals and the entry~The year inside~Exit, altar, and covenant".split("~")

// "data interna|título|registro" na ordem dos beats (1..19), como JOURNAL_ROWS.
const JOURNAL_EN = "before the work|The village goes on with its life|Forge, lyre, water from the well, people buying and selling. A fight on the road, and everyone pretended not to see. The oldest still remember another time; the youngest no longer find anything strange.~the call|The measure marked on the ground|Three hundred cubits long, fifty wide, thirty high. We marked the measure out on the building site and the whole family stood in silence, looking at the size of it. Gopher wood, bitumen inside and out, three decks, one door only.~first planks|The first wood|The resin of the gopher wood sticks to our hands and the smell stays in our clothes. One hull plank weighs more than two men imagined. We divided the work: cutting, carrying, and preparing, each with his own part.~hull rising|Compartments|The box already fills the building site, and the neighbours stop to look, then go back to their lives. The inner compartments are closing one by one. Speaking with those who pass costs the work its time; keeping silent costs something too.~covering in place|Light through the band|We closed the decks and the covering, and light came in through the band under the roof for the first time. Inside, it stopped being a building site: it became a place. The large ones below, the birds above — so we decided the enclosures.~sealing|Bitumen inside and out|Two coats, as commanded: inside and out. Hot bitumen burns if you are careless, and the smell will not leave our hair. The side door is fitted, with the ramp. Outside, ready; inside, still empty and silent.~stores|Counting a year of mouths|Grain, fodder, dried fruit, oil, honey, and salt in sealed jars. Every compartment that fills is a question: will it reach everyone, and for how long? We stored seed as well, for afterwards.~they come|Two by two, up the ramp|We went to fetch none of them: they came. Group after group, birds to the upper deck, the large ones to the lower. Seven pairs of the clean animals and of the birds, one pair of the rest. Our work was to prepare enclosure by enclosure and not get in the way.~last call|The eight of us went in|Final round, the last animals, and the family went in. Far off, the village went on eating, drinking, and marrying, as on any day. To look back or not to look: each did it in his own way.~year 600, month 2, day 17|The door was shut from outside|It was not us. The light from the door faded and the wood settled with a sound no one here will forget. The eight of us stayed silent, listening to the animals settle in the new dark.~forty days of rain|Water from above and below|Forty days of rain, and the hull creaking with the rocking. Through the band of light, only water and a closed sky. The routine was born under pressure: water in the troughs, feed, cleaning, calming whoever is frightened by the noise. The work became our clock.~year 600, month 7, day 17|The rocking stopped|The waters prevailed for months and we drifted with no course and no landmark. Today the movement changed: the ark came to rest. Nothing changed outside — still only water through the band — but the new silence says we have settled on some mountain.~year 600, month 10, day 1|Mountaintops|A wind passed and the waters began to go down. Today, through the band of light, the first tops appeared. The tired family looked without saying anything for a while. It is not the exit yet; it is a landmark. We keep the rounds without slackening.~the birds, every seven days|The olive branch|The raven went out and came back. The dove returned with nothing; we waited seven days. It returned again, and in its beak it carried an olive leaf — the first green after months of wood, water, and the smell of enclosures. We waited seven more days, and it did not return.~year 601, month 1, day 1|Covering removed|We took off the covering and full light came in for the first time in a year. The land is drying in plain sight, and even so we wait for the word to go out. To see the land and still wait: that is the last test, and it is done without rushing.~year 601, month 2, day 27|We came out|The door opened and we went down the ramp onto dry land. We let the animals out group by group, as they had come in. The world washed and empty, mountains all around. Firm ground under our feet again.~first altar|Burnt offering of the clean animals|We raised an altar and offered from the clean animals and the clean birds — for this the extra pairs came with us and were kept the whole year. The whole family on firm ground, for the first time.~covenant|The bow in the clouds|Blessing to be fruitful, care for life and for blood, and a covenant with every creature. In the clouds, the bow. It was not conquered or earned by our routine: it was given. We record it so those who come after will know what we saw.~epilogue|What remains to be told|From here the story spreads through the families of the earth. The ark journal closes; the rest is ordinary life again — planting, building, remembering. May whoever reads know how to tell what was seen from what was imagined afterwards.".split("~")

function journalEn(entry: JournalEntry, locale?: Locale): string[] | null {
  const row = isEn(locale) ? JOURNAL_EN[entry.beat - 1] : undefined
  return row ? row.split("|") : null
}

// Campo da entrada no idioma: EN da linha [data|título|corpo] ou o PT.
function journalField(entry: JournalEntry, locale: Locale | undefined, index: number, pt: string): string {
  return journalEn(entry, locale)?.[index] ?? pt
}

export const journalEntryTitle = (entry: JournalEntry, locale?: Locale) =>
  journalField(entry, locale, 1, entry.title)
export const journalEntryDate = (entry: JournalEntry, locale?: Locale) =>
  journalField(entry, locale, 0, entry.dateLabel)
export const journalEntryBody = (entry: JournalEntry, locale?: Locale) =>
  journalField(entry, locale, 2, entry.body)

export function journalEntryReference(entry: JournalEntry, locale?: Locale): string {
  return referenceLabel(entry.reference, locale)
}

export function journalActLabel(act: string, locale?: Locale): string {
  const index = idx(JOURNAL_ACTS, act)
  return isEn(locale) && index >= 0
    ? `Act ${["I", "II", "III", "IV", "V"][index]} — ${JOURNAL_ACT_TITLES_EN[index]}`
    : act
}
