// Painel de conquistas/estatísticas (rodada 6, frente 6): leitura do
// contrato de gameplay (achievementUnlocks/statsSnapshot via
// gameplayUiSnapshot) com definições do desktop quando a ponte
// existe (steamDefinitions, desktop/steam/achievements.cjs).
//
// Honestidade: na web não há Steam — o painel mostra marcos
// derivados do estado da partida, sem fingir desbloqueio na conta.
// Conquista oculta ainda não alcançada aparece como "???", sem
// spoiler; estatística sem valor no contrato aparece como "—",
// nunca zero inventado. O arco (beat 18) não é conquista: é dado.

import { isPlainRecord as isRecord, arrayOrEmpty, nonEmptyStringOr, numberOr, stringOr } from "./record"
import { ACHIEVEMENT_IDS } from "../game/integration"
import { isEn, t, type Locale } from "./i18n"
import { entries, filter, finite, setOf, split, isTrue, isStr, len, map, push, replace, flatMap, upper } from "../game/rows"

export interface AchievementDefinition {
  id: string
  name: string
  description: string
  beat: number | null
  layer: string | null
  hidden: boolean
}

export interface StatDefinition {
  id: string
  name: string
}

export interface AchievementRow extends AchievementDefinition {
  /** Derivada do estado atual pelo contrato (não é leitura da conta Steam). */
  reached: boolean
}

export interface StatRow extends StatDefinition {
  value: number | null
}

/**
 * Catálogo dos IDs que o contrato deriva hoje
 * (src/game/integration.ts ACHIEVEMENT_IDS, na mesma ordem, + as 3 do
 * códice do perfil de leitura; Agente 3 completou os 32 + as 10 stats
 * para a web não mostrar ID cru nem stat em "—" para sempre).
 * No desktop, as
 * definições completas (32 conquistas/10 estatísticas) vêm da ponte
 * e substituem este catálogo; aqui só o necessário para a web ler
 * os próprios marcos sem depender do Electron.
 */
// Rodada 21 (enxugar o JS): catálogos em tuplas — conquistas
// [id, nome, descrição, beat, camada] e estatísticas [id, nome]; os
// exports abaixo reconstroem os objetos. Agente 3: camada "TI" é
// T/I, minúscula é oculta e "§6:14" no fim da descrição é "(Gn 6:14)".
// Linhas "nome|descrição|beat|camada" separadas por "~"; o id
// deriva de ACHIEVEMENT_IDS (mesma ordem) + os 3 do códice no fim
// (enxugar JS, margem fina): mesmos objetos reconstruídos abaixo.
const FALLBACK_ACHIEVEMENT_ROWS = split("O mundo antes das águas|Caminhe pelo vale antes da obra começar.|1|I~O chamado|A obra sai do papel: material entregue ou trabalho aplicado§6:14|2|TI~A primeira tábua|Coloque a primeira peça de madeira de gofer§6:14|3|TI~Casco e compartimentos|Feche base, quadros, laterais e extremidades do casco§6:14|5|TI~Chão firme|Conclua o pavimento inferior, um dos três§6:16|5|T~Subindo|Conclua o pavimento intermediário§6:16|5|T~Quase no céu|Conclua o pavimento superior§6:16|5|T~A faixa de luz|A tsohar sob a cobertura começa a fechar§6:16|5|TI~Telhado sobre a cabeça|Feche a cobertura da arca§6:16|5|T~Betume por dentro e por fora|Sele com betume todos os módulos que pedem betume§6:14|6|T~A porta lateral|Abra a porta lateral única da arca pela primeira vez§6:16|6|T~Trezentos côvados|Conclua a arca inteira: 300 × 50 × 30 côvados§6:15|6|T~Alimento para o ano|Armazene provisão para o ano inteiro antes de selar§6:21|7|TI~De dois em dois|Receba o primeiro par que vem à arca§6:20|8|T~Peso pesado|Aloje todos os grandes mamíferos no pavimento inferior.|8|I~Céu dentro de casa|Preencha os viveiros de aves do pavimento superior.|8|I~Cada um no seu canto|Aloje pequenos mamíferos, terrários e insetários.|8|I~162 grupos|Aloje todos os 162 grupos do planejamento do jogo (reconstrução, não lista do texto).|8|E~1.092 vidas|Embarque as 1.092 unidades de planejamento do jogo (reconstrução, não lista do texto).|8|E~Oito pessoas|Noé, a esposa, os três filhos e as três noras entram§7:13|9|t~E fechou-se a porta|Todos a bordo — e a porta se fecha por fora§7:16|10|t~Começou a chover|Passe o primeiro dia das águas dentro da arca§7:11-12|11|t~Quarenta dias|A chuva dos quarenta dias termina§7:12|11|t~Repouso nos montes|A arca repousa e as águas começam a baixar§8:4|12|t~Os primeiros cumes|Os cumes dos montes aparecem§8:5|13|t~O ramo de oliveira|A pomba volta com uma folha de oliveira§8:11|14|t~A cobertura removida|Noé remove a cobertura e vê a terra enxuta§8:13|15|t~Terra seca|Os oito e os animais saem da arca§8:16-19|16|t~O altar|Noé levanta um altar com animais limpos§8:20|17|t~Primeiro verbete|Leia o primeiro verbete do códice: texto, inferência, tradição e jogo, etiquetados.|0|E~Todas as prateleiras|Leia ao menos um verbete de cada categoria do códice.|0|E~Códice completo|Leia todos os verbetes do códice.|0|E", "~")

export const FALLBACK_ACHIEVEMENTS: AchievementDefinition[] =
  map(FALLBACK_ACHIEVEMENT_ROWS, (row, index) => {
    const [name, description, beat, layer] = split(row, "|")
    const id =
      ACHIEVEMENT_IDS[index] ??
      ["codice_primeiro_verbete", "codice_todas_as_categorias", "codice_completo"][
        index - len(ACHIEVEMENT_IDS)
      ]
    return {
    id,
    name,
    description: replace(description, /§(.+)$/, " (Gn $1)."),
    beat: +beat || null,
    layer: replace(upper(layer), "TI", "T/I"),
    hidden: layer !== upper(layer),
    }
  })

// EN do catálogo web, na mesma ordem das tuplas acima (Agente 3):
// painel com EN escolhido não mostra nome/descrição PT. Definições
// da ponte desktop passam como vêm — texto delas é da lane desktop.
// "§6:14" vira "(Gen 6:14)"; camada e ocultação não mudam.
const ACHIEVEMENT_EN = split("The world before the waters|Walk the valley before the work begins.~The call|The work leaves the page: material delivered or work applied§6:14~The first plank|Place the first piece of gopher wood§6:14~Hull and compartments|Close the base, frames, sides and ends of the hull§6:14~Firm ground|Complete the lower deck, one of the three§6:16~Going up|Complete the middle deck§6:16~Almost to the sky|Complete the upper deck§6:16~The band of light|The tsohar beneath the covering begins to close§6:16~Roof overhead|Close the covering of the ark§6:16~Bitumen inside and out|Seal with bitumen every module that calls for bitumen§6:14~The side door|Open the single side door of the ark for the first time§6:16~Three hundred cubits|Complete the whole ark: 300 × 50 × 30 cubits§6:15~Food for the year|Store provisions for the whole year before sealing§6:21~Two by two|Receive the first pair that comes to the ark§6:20~Heavyweight|House all the large mammals on the lower deck.~Sky indoors|Fill the bird aviaries on the upper deck.~Each in its corner|House small mammals, terrariums and insectaries.~162 groups|House all 162 groups in the game's planning (a reconstruction, not a list from the text).~1,092 lives|Bring aboard the game's 1,092 planning units (a reconstruction, not a list from the text).~Eight people|Noah, his wife, his three sons and his three daughters-in-law enter§7:13~And the door was shut|All aboard — and the door is shut from outside§7:16~The rain begins|Live through the first day of the waters inside the ark§7:11-12~Forty days|The forty days of rain come to an end§7:12~Rest on the mountains|The ark rests and the waters begin to recede§8:4~The first peaks|The tops of the mountains appear§8:5~The olive leaf|The dove returns with an olive leaf§8:11~The covering removed|Noah removes the covering and sees the dry ground§8:13~Dry ground|The eight and the animals leave the ark§8:16-19~The altar|Noah raises an altar with clean animals§8:20~First entry|Read the first codex entry: text, inference, tradition and game, each labeled.~Every shelf|Read at least one entry from every codex category.~Complete codex|Read every codex entry.", "~") // "nome|descrição"

const STAT_EN = split("Days of work~Wooden pieces placed~Decks completed~Animal groups housed~Animals brought aboard~Groups released at the exit~Days inside the ark~Story moments completed~Codex entries read~Play time (minutes)", "~")

export const FALLBACK_STATS: StatDefinition[] = map(split("dias_de_obra|Dias de obra~pecas_colocadas|Peças de madeira colocadas~pavimentos_concluidos|Pavimentos concluídos~grupos_alojados|Grupos de animais alojados~animais_embarcados|Animais embarcados~grupos_soltos|Grupos soltos na saída~dias_dentro_da_arca|Dias dentro da arca~beats_concluidos|Momentos da história concluídos~verbetes_codice_lidos|Verbetes do códice lidos~tempo_de_jogo_min|Tempo de jogo (minutos)", "~"), row => { const [id, name] = split(row, "|"); return { id, name } })


/**
 * Normaliza steamDefinitions() do desktop sem confiar no formato.
 * Sem definições utilizáveis, devolve null e o painel usa o
 * catálogo mínimo da web.
 */
export function parseSteamDefinitions(raw: unknown): {
  achievements: AchievementDefinition[]
  stats: StatDefinition[]
} | null {
  if (!isRecord(raw)) return null
  const named = (item: unknown) =>
    isRecord(item) && isStr(item.id) && item.id
      ? {
          id: item.id,
          name: nonEmptyStringOr(item.name, item.id),
        }
      : null
  const achievements = flatMap(arrayOrEmpty(raw.achievements), item => {
    const base = named(item)
    if (!base || !isRecord(item)) return []
    return [{
      ...base,
      description: stringOr(item.description, ""),
      beat: numberOr(item.beat, null),
      layer: nonEmptyStringOr(item.layer, null),
      hidden: isTrue(item.hidden),
    }]
  })
  const stats = flatMap(arrayOrEmpty(raw.stats), item => {
    const base = named(item)
    return base ? [base] : []
  })
  if (!len(achievements) && !len(stats)) return null
  return { achievements, stats }
}

/**
 * Linhas do painel: definições (desktop ou catálogo mínimo) marcadas
 * pelo que o contrato deriva do estado. ID derivado sem definição
 * conhecida entra no fim com o próprio ID — marco real não some por
 * falta de texto, e texto não é inventado para ele.
 */
export function achievementRows(
  definitions: AchievementDefinition[] | null | undefined,
  reachedIds: readonly string[],
  locale?: Locale,
): AchievementRow[] {
  const reached = setOf(reachedIds)
  const fallback = !definitions?.length
  const catalog = fallback ? FALLBACK_ACHIEVEMENTS : definitions
  const rows = map(catalog, (definition, index) => {
    const en = fallback && isEn(locale)
      ? ACHIEVEMENT_EN[index]?.split("|")
      : undefined
    return {
      ...definition,
      ...(en
        ? { name: en[0], description: replace(en[1], /§(.+)$/, " (Gen $1).") }
        : null),
      reached: reached.has(definition.id),
    }
  })
  const known = setOf(map(rows, row => row.id))
  for (const id of reachedIds) {
    if (!known.has(id)) {
      push(rows, {
        id,
        name: id,
        description: isEn(locale)
          ? "Milestone derived from the state; its definition has not reached the interface yet."
          : "Marco derivado do estado; definição ainda não chegou à interface.",
        beat: null,
        layer: null,
        hidden: false,
        reached: true,
      })
    }
  }
  return rows
}

export function statRows(
  definitions: StatDefinition[] | null | undefined,
  values: Record<string, number>,
  locale?: Locale,
): StatRow[] {
  const fallback = !definitions?.length
  const catalog = fallback ? FALLBACK_STATS : definitions
  const rows = map(catalog, (definition, index) => ({
    ...definition,
    ...(fallback && isEn(locale) ? { name: STAT_EN[index] } : null),
    value: numberOr(values[definition.id], null),
  }))
  const known = setOf(map(rows, row => row.id))
  for (const [id, value] of entries(values)) {
    if (!known.has(id) && finite(value)) {
      push(rows, { id, name: id, value })
    }
  }
  return rows
}

/**
 * Marcos novos entre duas leituras do estado derivado. Primeira
 * leitura (previous null: abrir o jogo, continuar save, explorar a
 * finalizada, carga externa) é linha de base, não evento — sem
 * isto o toast inundaria com tudo que já estava alcançado.
 */
export function newlyReachedAchievements(
  previous: readonly string[] | null,
  reached: readonly string[],
): string[] {
  if (!previous) return []
  const known = setOf(previous)
  return filter(reached, id => {
    if (known.has(id)) return false
    known.add(id)
    return true
  })
}

/** Acrescenta marcos novos à fila do toast sem duplicar os que esperam. */
export function enqueueAchievementToasts(
  queue: readonly string[],
  newly: readonly string[],
): string[] {
  const known = setOf(queue)
  return [...queue, ...filter(newly, id => !known.has(id))]
}

/** Rótulo do toast de conquista no idioma pedido, nome incluído. */
export function achievementToastLabel(
  queue: readonly string[],
  definitions: AchievementDefinition[] | null | undefined,
  locale?: Locale,
): string {
  const [first] = queue
  if (!first) return ""
  const name = achievementRows(definitions, queue, locale)
    .find(row => row.id === first)?.name ?? first
  const rest = len(queue) - 1
  const extra = rest === 1
    ? t(locale, "achievementToast.extraOne")
    : rest > 1
      ? t(locale, "achievementToast.extraMany", { count: rest })
      : ""
  return t(locale, "achievementToast.reached", { name }) + extra
}
