// Nome exibido do grupo de animais (Agente 3): o núcleo guarda o nome
// PT do catálogo (derivado do id); com EN escolhido, o HUD de embarque
// e a planta da arca mostravam esse nome PT no meio da casca traduzida.
// EN abaixo segue a ordem de defaultCatalog.animalGroups (a mesma das
// linhas de catalog-data.ts), como o catálogo web de conquistas;
// entrada vazia = nome idêntico nos dois idiomas, cai no nome PT.
// Grupo fora do catálogo (id desconhecido) também cai no nome PT —
// nunca inventa tradução. Régua: docs/GLOSSARIO.md (raven/dove).
import { defaultCatalog } from "../game"
import { mapOf, map } from "../game/rows"
import { isEn, type Locale } from "./i18n"

const ANIMAL_NAMES_EN =
  "Elephants|Rhinoceroses|Hippopotamuses|Tapirs|Horses|Donkeys||Camels|Cattle|Buffalo|Bison|Yaks|Giraffes|Moose|Reindeer|Deer|Sheep|Goats|Ibexes|Gazelles|Oryxes|Impalas|Kudus|Wildebeest|Gorillas|Chimpanzees|Lions|Tigers|Leopards|Jaguars|Pumas|Cheetahs|Brown bears|Black bears|Wolves|Foxes|Hyenas|Jackals|Pigs|Wild boars|Kangaroos|Wombats|Capybaras|Anteaters|Ostriches|Rheas|Baboons|Monkeys|Doves|Ravens|Chickens|Partridges|Peafowl|Ducks|Teals|Macaws|Cockatoos|Woodpeckers|Hoopoes|Swifts|Sparrows|Canaries|Eagles|Storks|Pelicans|Cranes|Cuckoos|Small owls|Rabbits|Hyraxes|Marmots|Porcupines|Guinea pigs|Gerbils|Rats|Moles|Badgers|Mongooses|Tortoises||Tegus|Chameleons|Skinks|Pythons|Vipers|Crocodilians|Toads|Salamanders|Ground doves|Jackdaws|Quails|Pheasants|Turkeys|Geese|Parrots|Parakeets|Toucans|Kingfishers|Swallows|Larks|Finches|Goldfinches|Vultures|Herons|Cormorants|Flamingos|Hummingbirds|Small falcons|Hares|Squirrels|Beavers|Chinchillas||Mice|Shrews|Hedgehogs|Ferrets|Bats|Semi-aquatic turtles|Monitor lizards||Geckos|Boas|Non-venomous snakes|Cobras|Frogs|Tree frogs|Caecilians|Sloths|Armadillos||Koalas|Lemurs|Otters|Meerkats|Okapis||Aardvarks|Penguins||Cassowaries|Swans||Ants|Bees|Wasps|Termites|Beetles|Butterflies|Moths|Grasshoppers|Crickets|Praying mantises|Stick insects|Cockroaches|Spiders|Scorpions|Centipedes|Millipedes|Land snails|Slugs|Earthworms".split(
    "|",
  )

const EN_BY_ID = mapOf<string, string>(
  map(defaultCatalog.animalGroups, (group, index) => [
    group.id,
    ANIMAL_NAMES_EN[index],
  ]),
)

/** Nome do grupo no idioma da casca; PT e desconhecido = nome do núcleo. */
export function animalGroupName(
  groupId: string | null,
  ptName: string,
  locale?: Locale,
): string {
  if (!isEn(locale) || !groupId) return ptName
  return EN_BY_ID.get(groupId) || ptName
}

const PT_BY_ID = mapOf<string, string>(
  map(defaultCatalog.animalGroups, group => [group.id, group.name]),
)

/**
 * Nome de exibição a partir só do id (grupo em observação das rondas:
 * o snapshot nomeia o id, e o jogador via o slug cru). Id fora do
 * catálogo volta como veio, sem inventar nome.
 */
export function animalGroupDisplayName(
  groupId: string,
  locale?: Locale,
): string {
  return animalGroupName(groupId, PT_BY_ID.get(groupId) ?? groupId, locale)
}
