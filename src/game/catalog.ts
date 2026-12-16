import { num, int36, floor, fromEntries, setOf, mapOf, split, len, map, slice, or0, replace, flatMap, upper } from "./rows"
import {
  ANCHOR_VALUES,
  ANIMAL_ROWS,
  MODULE_ID_PREFIXES,
  MODULE_KINDS,
  MODULE_ROWS,
  MODULE_STAGE_BY_KIND,
} from "./catalog-data"

// Catálogo de gameplay derivado dos conceitos existentes, sem lore nova:
// - 379 módulos de `concepts/arca/modulos-construcao-v1.json`
//   (stage/kind/requires; ver concepts/arca/construcao-modular-v1.md).
// - 162 grupos de animais de `concepts/arca/dimensoes-animais-jogo-v1.json`.
// O manifesto deixa `materials: null` / `recipe_status: not_balanced` de
// propósito ("receitas e tempos não foram inventados"). As receitas abaixo
// são, portanto, o balanceamento inicial desta frente: madeira de gofer e
// betume são os dois materiais citados em Gênesis 6:14 e nos briefs; os
// números são placeholders ajustáveis, não medidas históricas.

export type ResourceId = "madeira" | "betume"
/** Os dois materiais da obra (enxugar JS): literal uma vez só. */
export const WOOD = "madeira" as const
export const PITCH = "betume" as const
/** Alimento do escambo (enxugar JS): literal uma vez só, como WOOD. */
export const FOOD = "alimento" as const
export const RESOURCES: readonly ResourceId[] = [WOOD, PITCH]
/** Recursos zerados (enxugar JS): objeto novo uma vez só. */
export const zeroResources = (): Record<ResourceId, number> => ({
  [WOOD]: 0,
  [PITCH]: 0,
})
export type Recipe = Partial<Record<ResourceId, number>>

export type Vec3 = readonly [number, number, number]

export interface ModuleDef {
  id: string
  /** Etapa 1..6 do brief de construção modular. */
  stage: number
  kind: string
  requires: string[]
  recipe: Recipe
  /** Segundos de trabalho (tempo de jogo) para erguer, com materiais entregues. */
  workSeconds: number
  /** Grupo de animais dono do recinto, quando o módulo é um recinto. */
  animalKey?: string
  /**
   * Âncora do manifesto, em metros e coordenadas Blender (Z para cima).
   * Nos módulos estruturais ela marca sobretudo a seção longitudinal
   * (x; y/z zerados); nos recintos é posição real. A cena NÃO deve usar
   * isto como transform final do GLB: ver `modulePlacement` em
   * scene-contract.ts, que declara a precisão de cada âncora.
   */
  anchor?: Vec3
}

/**
 * Classe do grupo segundo a leitura adotada de Gn 7:2-3 (sete pares dos
 * limpos e das aves, um casal dos demais; ver concepts/arca/brief-astra.md).
 * O id interno "puro" é legado de API; texto visível usa "limpo"
 * (glossário, vigia Y5). [texto] a distinção limpo/ave/casal; [inferência] classificar os grupos
 * modernos do catálogo por quantidade+postura — Levítico 11 é posterior à
 * narrativa e a equivalência taxonômica não é demonstrada.
 */
export type AnimalClass = "puro" | "ave" | "casal"

export interface AnimalGroupDef {
  id: string
  name: string
  animalClass: AnimalClass
  /** Pavimento 1 (inferior), 2 (intermediário) ou 3 (superior). */
  deck: number
  /** Unidades de planejamento embarcadas (não necessariamente indivíduos). */
  quantity: number
  /**
   * Status levítico aplicado aprovado pelo dono em 2026-12-15 para os
   * grupos resolvidos no catálogo. Ausente = ainda não resolvido aqui;
   * não inferir pureza/impureza do restante a partir deste campo.
   */
  leviticalStatusApplied?:
    | "limpo"
    | "limpo_presumido"
    | "nao_limpo_provavel"
    | "incerto"
  /**
   * Unidade reprodutiva de planejamento. Colônias eussociais embarcam
   * como uma colônia fundadora; `quantity` continua contando unidades de
   * planejamento para o total aprovado de 1.092, não operárias literais.
   */
  unitKind: "individuo" | "colonia_fundadora"
  /** Módulo-recinto do manifesto, quando existe um dedicado ao grupo. */
  enclosureModuleId?: string
}

export interface GameCatalog {
  modules: ModuleDef[]
  animalGroups: AnimalGroupDef[]
  /** Árvores do canteiro (terreno-v2.md: 190 árvores identificadas). */
  treeCount: number
}

// Balanceamento inicial por tipo de módulo. Seções longitudinais têm até 5 m
// (construcao-modular-v1.md); recintos são menores que painéis do casco.
// Betume só entra onde há vedação do casco/porta (revestimento por dentro e
// por fora, brief-astra.md) — berços temporários não são vedados.
// Linhas "madeira|betume|segundos" na ordem de MODULE_KINDS
// (enxugar JS): betume 0 = ausente da receita, como antes.
const RECIPE_BY_KIND: Record<string, { recipe: Recipe; workSeconds: number }> =
  fromEntries(
    "6|1|300~3|0|150~8|1|240~8|0|240~8|0|240~10|2|300~12|3|420~10|2|300~8|1|240~20|0|900~8|0|300~4|0|120"
      .split("~")
      .map((row, index) => {
        const [madeira, betume, workSeconds] = split(row, "|")
        return [
          MODULE_KINDS[index],
          {
            recipe: {
              madeira: +madeira,
              ...(+betume ? { betume: +betume } : null),
            },
            workSeconds: +workSeconds,
          },
        ]
      }),
  )

/** Aves ratitas de postura ereta no catálogo de dimensões. */
const RATITE_IDS = setOf(["avestruzes", "emas"])

/**
 * Resoluções do catálogo aprovadas pelo dono em 2026-12-15
 * (docs/RESOLUCAO-CRITERIOS-CATALOGO.md):
 * - ocapis: limpo terrestre, sete pares (2 -> 14; total 1.080 -> 1.092,
 *   limpos terrestres 16 -> 17, sete pares 63 -> 64, um par 99 -> 98).
 * - 16A aprovado: altar só com 17 limpos terrestres + 21 aves limpas
 *   presumidas = 38 grupos; aves nao_limpo_provavel/incertas embarcam
 *   sete pares, mas não são oferecidas nem rotuladas além da camada I.
 * - 17A aprovado: total declarado = 1.092 unidades de planejamento.
 * - gafanhotos/grilos: limpos levíticos aplicados (Lv 11:21-22), mas
 *   embarque continua um par; pureza levítica não vira sete pares.
 * - formigas/abelhas/cupins: colônia fundadora como unidade reprodutiva.
 * O JSON de dimensões é de outra lane; a resolução entra como override
 * declarado do núcleo até a fonte ser regenerada.
 */
const CLEAN_LEVITICAL_IDS = setOf(["ocapis", "gafanhotos", "grilos"])
/** Aves limpas presumidas (Lv 11/Dt 14, lista negativa) — camada I. */
const PRESUMED_CLEAN_BIRD_IDS = setOf(split("pombos rolinhas galinhas perdizes pavoes patos marrecos pica_paus andorinhoes pardais canarios grous codornas faisoes gansos martins_pescadores andorinhas cotovias tentilhoes pintassilgos flamingos", " "))
const PROBABLY_UNCLEAN_BIRD_IDS = setOf(split("aguias abutres corvos gralhas avestruzes poupas corujas_pequenas pelicanos cegonhas garcas cormoroes falcoes_pequenos", " "))
const UNCERTAIN_BIRD_IDS = setOf(split("emas casuares araras cacatuas perus papagaios periquitos tucanos beija_flores pinguins kiwis turacos cucos cisnes", " "))

function leviticalStatusOf(id: string): AnimalGroupDef["leviticalStatusApplied"] {
  if (CLEAN_LEVITICAL_IDS.has(id)) return "limpo"
  if (PRESUMED_CLEAN_BIRD_IDS.has(id)) return "limpo_presumido"
  if (PROBABLY_UNCLEAN_BIRD_IDS.has(id)) return "nao_limpo_provavel"
  if (UNCERTAIN_BIRD_IDS.has(id)) return "incerto"
  return undefined
}

/**
 * Elegibilidade do altar (Gn 8:20; decisão 16A): limpos terrestres
 * (classe puro, inclui ocapis) + aves limpas presumidas = 38 grupos.
 * Gafanhotos/grilos são limpos levíticos, mas grupo de um par e fora do
 * holocausto de animais/aves; aves incertas/não limpas prováveis também
 * não são oferecidas.
 */
export function isAltarEligible(group: AnimalGroupDef): boolean {
  return (
    group.animalClass === "puro" ||
    (group.animalClass === "ave" &&
      group.leviticalStatusApplied === "limpo_presumido")
  )
}
const COLONY_FOUNDER_IDS = setOf(["formigas", "abelhas", "cupins"])
const QUANTITY_OVERRIDES: Record<string, number> = { ocapis: 14 }

const FALLBACK = { recipe: { madeira: 5 } as Recipe, workSeconds: 180 }

export function buildCatalog(): GameCatalog {
  // Linhas compactas v3 de catalog-data.ts (codificação no cabeçalho
  // lá): números em base 36, dicionários de prefixo/âncora, etapa
  // derivada do kind e `requires` como distância para trás na lista.
  // A ordem é a do manifesto; nenhum valor decodificado muda.
  const animalRows = flatMap(split(ANIMAL_ROWS, "~"), (seg) =>
    map(split(slice(seg, 1), ","), (line) => {
      const [id, name = ""] = split(line, "|")
      return [id, name, seg[0]]
    }),
  )
  const animalIds = map(animalRows, ([id]) => id)
  const rows = map(split(MODULE_ROWS, "\n"), (line) => split(line, "|"))
  const ids = map(rows, 
    ([head]) =>
      MODULE_ID_PREFIXES[int36(head[0])] + slice(head, 1, 3).trimEnd(),
  )
  const modules: ModuleDef[] = map(rows, 
    ([head, requires, anchorRefs, animalIdx], index) => {
      const kindEnc = slice(head, 3)
      const [kindIdxEnc, stageOverride] = split(kindEnc, ".")
      const kindIdx = int36(kindIdxEnc)
      const kind = MODULE_KINDS[kindIdx]
      const base = RECIPE_BY_KIND[kind] ?? FALLBACK
      const a = anchorRefs
        .split(",")
        .map((ref) => ANCHOR_VALUES[int36(ref)])
      return {
        id: ids[index],
        stage: stageOverride
          ? num(stageOverride)
          : +MODULE_STAGE_BY_KIND[kindIdx],
        kind,
        requires: requires
          ? requires.match(/../g)!.map((d) => ids[index - int36(d)])
          : [],
        recipe: { ...base.recipe },
        workSeconds: base.workSeconds,
        animalKey: animalIdx
          ? animalIds[int36(animalIdx)]
          : undefined,
        anchor: (len(a) === 1 ? [a[0], 0, 0] : [a[0], a[1], a[2]]) as Vec3,
      }
    },
  )

  const enclosureByAnimal = mapOf<string, string>()
  for (const m of modules) {
    if (m.kind === "enclosure" && m.animalKey) enclosureByAnimal.set(m.animalKey, m.id)
  }

  const animalGroups: AnimalGroupDef[] = map(animalRows, ([id, name, codeEnc]) => {
    const code = int36(codeEnc)
    const deck = floor(code / 4) + 1
    const rawQuantity = code & 2 ? 14 : 2
    const pousado = code & 1
    const quantity = QUANTITY_OVERRIDES[id] ?? rawQuantity
    return {
      id,
      // Nome vazio na linha = derivado do id (ver catalog-data.ts).
      name:
        name ||
        replace(id.replaceAll("_", "-"), /^./, (c) => upper(c)),
      // 14 unidades = sete pares. Ave: postura pousada OU ratita ereta
      // (avestruzes/emas). Com a resolução aprovada dos ocapis:
      // 17 limpos quadrúpedes + 47 aves = 64 grupos de sete pares e
      // 98 grupos de um par; total 1.092 unidades de planejamento.
      // [texto] sete pares limpos/aves (Gn 7:2-3); [inferência]
      // classificar os grupos modernos do catálogo.
      animalClass:
        quantity >= 14
          ? pousado || RATITE_IDS.has(id)
            ? "ave"
            : "puro"
          : "casal",
      deck,
      quantity,
      leviticalStatusApplied: leviticalStatusOf(id),
      unitKind: COLONY_FOUNDER_IDS.has(id)
        ? "colonia_fundadora"
        : "individuo",
      enclosureModuleId: enclosureByAnimal.get(id),
    }
  })

  return { modules, animalGroups, treeCount: 190 }
}

export const defaultCatalog: GameCatalog = buildCatalog()

export function totalRecipeCost(catalog: GameCatalog): Record<ResourceId, number> {
  const total = zeroResources()
  for (const m of catalog.modules) {
    for (const resource of RESOURCES) total[resource] += or0(m.recipe[resource])
  }
  return total
}
