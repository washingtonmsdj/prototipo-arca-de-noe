// Conquistas e estatísticas Steam — mapa dos 19 beats + códice (rodada 8).
// Fonte narrativa: docs/NARRATIVA.md §3 (beats) e docs/CODICE.md
// (verbetes). SEM App ID inventado: quando a conta Steamworks existir,
// criar no portal exatamente estes IDs (API Name), com nome/descrição
// PT-BR e EN abaixo e os ícones de desktop/steam-icons/ (placeholder
// gerado por scripts/make-achievement-icons.cjs; arte final substitui).
// Fora da Steam tudo é no-op (ver steam.cjs); na demo, recusado
// (lib/edition.cjs).
//
// Regras desta lista (travadas por tests/achievements.test.cjs):
// - Conquista é marco único da história/obra, nunca contador
//   farmável ("colete N", "repita X"): decisão do jogador muda
//   custo/ordem/tom, não o desfecho (NARRATIVA, regras dos beats).
// - O arco/aliança (beat 18) NÃO é conquista: é dado, não
//   conquistado (Gn 9:8-17; NARRATIVA beat 18). Beat 19 (epílogo e
//   modo livre, decisão do dono: v1 termina no arco) também não:
//   pós-história declarado E não vira troféu de 100%.
// - Quem fecha a porta é Deus (Gn 7:16): a conquista do beat 10
//   diz isso, não premia o jogador por "trancar".
// - Cada item declara a camada de certeza (T texto, I inferência,
//   R tradição, E especulação de jogo — docs/BASE-BIBLICA.md) e,
//   quando cita o relato, a referência vai na descrição.
// - Beats >= 10 são ocultos (spoiler do ano dentro e da saída).
// - Códice: desbloqueio é por beat, nunca por grind (CODICE.md);
//   as conquistas de leitura usam progresso sobre a estatística
//   verbetes_codice_lidos, sem exigir reler nem colecionar.

const BEATS = [
  { beat: 1, act: "I", title: "Prólogo: a terra cheia de violência", layer: "T/I/E" },
  { beat: 2, act: "I", title: "O chamado", layer: "T" },
  { beat: 3, act: "II", title: "Primeira madeira", layer: "T/I" },
  { beat: 4, act: "II", title: "Casco e compartimentos", layer: "T" },
  { beat: 5, act: "II", title: "Pavimentos, faixa de luz e cobertura", layer: "T/I" },
  { beat: 6, act: "II", title: "Vedação e porta", layer: "T" },
  { beat: 7, act: "II", title: "Estoque", layer: "T/E" },
  { beat: 8, act: "III", title: "Eles vêm", layer: "T/I" },
  { beat: 9, act: "III", title: "Última chamada", layer: "T/E" },
  { beat: 10, act: "III", title: "A porta fechada por Deus", layer: "T" },
  { beat: 11, act: "IV", title: "Chuva de quarenta dias", layer: "T" },
  { beat: 12, act: "IV", title: "Águas prevalecem e repouso", layer: "T" },
  { beat: 13, act: "IV", title: "Espera e vento", layer: "T/E" },
  { beat: 14, act: "IV", title: "Corvo e pomba", layer: "T" },
  { beat: 15, act: "IV", title: "Cobertura removida e terra seca", layer: "T" },
  { beat: 16, act: "V", title: "Saída", layer: "T" },
  { beat: 17, act: "V", title: "Altar", layer: "T" },
  { beat: 18, act: "V", title: "Bênção e aliança", layer: "T",
    noAchievement: "O arco é sinal dado, não troféu: nenhuma conquista no beat 18 (Gn 9:8-17)." },
  { beat: 19, act: "V", title: "Epílogo e modo livre", layer: "E",
    noAchievement: "Epílogo/modo livre é pós-história declarado E (decisão do dono); sem conquista." },
];

// icon: motivo geométrico do placeholder + matiz (0-360). A arte
// final troca os PNGs sem tocar nos IDs.
const ACHIEVEMENTS = [
  // Ato I — mundo e chamado
  { id: "mundo_antes_das_aguas", beat: 1, layer: "E", event: "beat:1:concluido",
    name: "O mundo antes das águas", nameEn: "The world before the waters",
    description: "Ande pela aldeia e pelo canteiro no prólogo.",
    descriptionEn: "Walk the village and the building yard in the prologue.",
    icon: { motif: "village", hue: 95 } },
  { id: "o_chamado", beat: 2, layer: "T", event: "beat:2:concluido",
    name: "Trezentos por cinquenta por trinta", nameEn: "Three hundred by fifty by thirty",
    description: "Receba a ordem e veja a medida da obra marcada no chão (Gn 6:14-16).",
    descriptionEn: "Receive the charge and see the measure of the work marked on the ground (Gen 6:14-16).",
    icon: { motif: "measure", hue: 40 } },

  // Ato II — a obra
  { id: "primeira_tabua", beat: 3, layer: "T/I", event: "construcao:primeira-peca",
    name: "A primeira tábua", nameEn: "The first plank",
    description: "Coloque a primeira peça de madeira de gofer (Gn 6:14).",
    descriptionEn: "Place the first piece of gopher wood (Gen 6:14).",
    icon: { motif: "plank", hue: 32 } },
  { id: "casco_e_compartimentos", beat: 4, layer: "T", event: "construcao:casco-compartimentos",
    name: "Ninhos na caixa", nameEn: "Nests in the box",
    description: "Erga o casco e os compartimentos da arca (Gn 6:14).",
    descriptionEn: "Raise the hull and the compartments of the ark (Gen 6:14).",
    icon: { motif: "hull", hue: 28 } },
  { id: "pavimento_inferior", beat: 5, layer: "T", event: "construcao:pavimento:1",
    name: "Chão firme", nameEn: "Firm ground",
    description: "Conclua o pavimento inferior, um dos três (Gn 6:16).",
    descriptionEn: "Finish the lower deck, one of the three (Gen 6:16).",
    icon: { motif: "deck1", hue: 30 } },
  { id: "pavimento_intermediario", beat: 5, layer: "T", event: "construcao:pavimento:2",
    name: "Subindo", nameEn: "Going up",
    description: "Conclua o pavimento intermediário (Gn 6:16).",
    descriptionEn: "Finish the middle deck (Gen 6:16).",
    icon: { motif: "deck2", hue: 34 } },
  { id: "pavimento_superior", beat: 5, layer: "T", event: "construcao:pavimento:3",
    name: "Quase no céu", nameEn: "Almost to the sky",
    description: "Conclua o pavimento superior (Gn 6:16).",
    descriptionEn: "Finish the upper deck (Gen 6:16).",
    icon: { motif: "deck3", hue: 38 } },
  { id: "faixa_de_luz", beat: 5, layer: "T/I", event: "construcao:tsohar",
    name: "A faixa de luz", nameEn: "The band of light",
    description: "Abra a abertura sob a cobertura e veja a luz entrar (Gn 6:16).",
    descriptionEn: "Open the opening under the roof and see the light come in (Gen 6:16).",
    icon: { motif: "light", hue: 48 } },
  { id: "cobertura_fechada", beat: 5, layer: "T", event: "construcao:cobertura",
    name: "Telhado sobre a cabeça", nameEn: "A roof overhead",
    description: "Feche a cobertura da arca (Gn 6:16).",
    descriptionEn: "Close the roof of the ark (Gen 6:16).",
    icon: { motif: "roof", hue: 26 } },
  { id: "betume_dentro_e_fora", beat: 6, layer: "T", event: "construcao:vedacao",
    name: "Por dentro e por fora", nameEn: "Inside and out",
    description: "Vede a arca com betume por dentro e por fora (Gn 6:14).",
    descriptionEn: "Seal the ark with pitch inside and out (Gen 6:14).",
    icon: { motif: "seal", hue: 20 } },
  { id: "porta_aberta", beat: 6, layer: "T", event: "porta:abrir",
    name: "A porta lateral", nameEn: "The side door",
    description: "Abra a porta lateral única da arca pela primeira vez (Gn 6:16).",
    descriptionEn: "Open the ark's single side door for the first time (Gen 6:16).",
    icon: { motif: "door", hue: 36 } },
  { id: "arca_completa", beat: 6, layer: "T", event: "construcao:completa",
    name: "Trezentos côvados", nameEn: "Three hundred cubits",
    description: "Conclua a arca inteira: 300 × 50 × 30 côvados (Gn 6:15).",
    descriptionEn: "Finish the whole ark: 300 × 50 × 30 cubits (Gen 6:15).",
    icon: { motif: "ark", hue: 33 } },
  { id: "estoque_para_um_ano", beat: 7, layer: "T/E", event: "estoque:meta",
    name: "Alimento para um ano", nameEn: "Food for a year",
    description: "Armazene alimento para a família e para os animais (Gn 6:21).",
    descriptionEn: "Store food for the family and for the animals (Gen 6:21).",
    icon: { motif: "jar", hue: 44 } },

  // Ato III — os animais e a entrada (eles vêm; sem caça, Gn 6:20)
  { id: "primeiro_par", beat: 8, layer: "T", event: "embarque:primeiro-par",
    name: "De dois em dois", nameEn: "Two by two",
    description: "Receba o primeiro par que vem à arca (Gn 6:20).",
    descriptionEn: "Receive the first pair that comes to the ark (Gen 6:20).",
    icon: { motif: "pair", hue: 80 } },
  { id: "grandes_mamiferos", beat: 8, layer: "I", event: "embarque:classe:grandes-mamiferos",
    name: "Peso pesado", nameEn: "Heavyweights",
    description: "Aloje todos os grandes mamíferos no pavimento inferior.",
    descriptionEn: "House all the large mammals on the lower deck.",
    icon: { motif: "elephant", hue: 210 } },
  { id: "viveiros_cheios", beat: 8, layer: "I", event: "embarque:classe:aves",
    name: "Céu dentro de casa", nameEn: "Sky indoors",
    description: "Preencha os viveiros de aves do pavimento superior.",
    descriptionEn: "Fill the bird aviaries on the upper deck.",
    icon: { motif: "bird", hue: 195 } },
  { id: "pequenos_alojados", beat: 8, layer: "I", event: "embarque:classe:pequenos",
    name: "Cada um no seu canto", nameEn: "Each in its corner",
    description: "Aloje pequenos mamíferos, terrários e insetários.",
    descriptionEn: "House the small mammals, terrariums and insectaries.",
    icon: { motif: "mouse", hue: 120 } },
  { id: "todos_os_grupos", beat: 8, layer: "E", event: "embarque:todos-grupos",
    name: "162 grupos", nameEn: "162 groups",
    description: "Aloje todos os 162 grupos do planejamento do jogo (reconstrução, não lista do texto).",
    descriptionEn: "House all 162 groups from the game's planning (a reconstruction, not a list from the text).",
    icon: { motif: "groups", hue: 150 } },
  { id: "mil_e_oitenta", beat: 8, layer: "E", event: "embarque:todos-individuos",
    name: "1.092 unidades", nameEn: "1,092 units",
    description: "Embarque as 1.092 unidades de planejamento do jogo (reconstrução, não contagem do texto).",
    descriptionEn: "Bring aboard the game's 1,092 planning units (a reconstruction, not a count from the text).",
    icon: { motif: "lives", hue: 160 } },
  { id: "oito_pessoas", beat: 9, layer: "T", event: "embarque:familia",
    name: "Oito pessoas", nameEn: "Eight people",
    description: "Noé, a esposa, os três filhos e as três noras entram na arca (Gn 7:13).",
    descriptionEn: "Noah, his wife, his three sons and his three daughters-in-law enter the ark (Gen 7:13).",
    icon: { motif: "family", hue: 25 } },
  { id: "porta_fechada", beat: 10, layer: "T", hidden: true, event: "beat:10:concluido",
    name: "E fechou-se a porta", nameEn: "And the door was shut",
    description: "Todos a bordo — e a porta se fecha por fora (Gn 7:16).",
    descriptionEn: "Everyone aboard — and the door is shut from outside (Gen 7:16).",
    icon: { motif: "door-shut", hue: 220 } },

  // Ato IV — o ano dentro (ocultas: spoiler)
  { id: "primeiro_dia_chuva", beat: 11, layer: "T", hidden: true, event: "diluvio:dia-1",
    name: "Começou a chover", nameEn: "The rain began",
    description: "Passe o primeiro dia das águas dentro da arca (Gn 7:11-12).",
    descriptionEn: "Spend the first day of the waters inside the ark (Gen 7:11-12).",
    icon: { motif: "rain", hue: 205 } },
  { id: "quarenta_dias", beat: 11, layer: "T", hidden: true, event: "diluvio:dia-40",
    name: "Quarenta dias", nameEn: "Forty days",
    description: "Cuide da família e dos animais até o fim da chuva (Gn 7:12).",
    descriptionEn: "Care for the family and the animals until the rain ends (Gen 7:12).",
    icon: { motif: "rain40", hue: 200 } },
  { id: "repouso_nos_montes", beat: 12, layer: "T/I", hidden: true, event: "beat:12:concluido",
    name: "Repouso nos montes", nameEn: "Rest on the mountains",
    description: "A arca repousa nos montes de Ararate (Gn 8:4).",
    descriptionEn: "The ark rests on the mountains of Ararat (Gen 8:4).",
    icon: { motif: "mountain", hue: 190 } },
  { id: "primeiros_cumes", beat: 13, layer: "T", hidden: true, event: "beat:13:concluido",
    name: "Os primeiros cumes", nameEn: "The first peaks",
    description: "Veja os topos dos montes aparecerem pela faixa de luz (Gn 8:5).",
    descriptionEn: "See the mountain tops appear through the band of light (Gen 8:5).",
    icon: { motif: "peaks", hue: 185 } },
  { id: "ramo_de_oliveira", beat: 14, layer: "T", hidden: true, event: "beat:14:ramo",
    name: "Um ramo de oliveira", nameEn: "An olive branch",
    description: "A pomba volta com um ramo de oliveira no bico (Gn 8:11).",
    descriptionEn: "The dove returns with an olive branch in its beak (Gen 8:11).",
    icon: { motif: "olive", hue: 110 } },
  { id: "cobertura_removida", beat: 15, layer: "T", hidden: true, event: "beat:15:concluido",
    name: "Luz plena outra vez", nameEn: "Full light again",
    description: "Remova a cobertura e veja a terra secando (Gn 8:13).",
    descriptionEn: "Remove the covering and see the ground drying (Gen 8:13).",
    icon: { motif: "sun", hue: 50 } },

  // Ato V — saída e altar (aliança/arco sem conquista, ver BEATS)
  { id: "terra_seca", beat: 16, layer: "T", hidden: true, event: "beat:16:concluido",
    name: "Terra seca", nameEn: "Dry ground",
    description: "Saia da arca e solte os animais sobre a terra seca (Gn 8:17-19).",
    descriptionEn: "Leave the ark and release the animals onto dry ground (Gen 8:17-19).",
    icon: { motif: "release", hue: 90 } },
  { id: "o_altar", beat: 17, layer: "T", hidden: true, event: "beat:17:concluido",
    name: "O altar", nameEn: "The altar",
    description: "Levante o altar em terra firme (Gn 8:20).",
    descriptionEn: "Build the altar on firm ground (Gen 8:20).",
    icon: { motif: "altar", hue: 15 } },

  // Códice (docs/CODICE.md): leitura, sem grind; progresso por stat.
  { id: "codice_primeiro_verbete", beat: null, layer: "E", event: "codice:primeiro",
    name: "Primeiro verbete", nameEn: "First entry",
    description: "Leia o primeiro verbete do códice: texto, inferência, tradição e jogo, etiquetados.",
    descriptionEn: "Read the first codex entry: text, inference, tradition and game, each labeled.",
    icon: { motif: "book", hue: 265 } },
  { id: "codice_todas_as_categorias", beat: null, layer: "E", event: "codice:categorias",
    name: "Todas as prateleiras", nameEn: "Every shelf",
    description: "Leia ao menos um verbete de cada categoria do códice.",
    descriptionEn: "Read at least one entry from every codex category.",
    icon: { motif: "shelves", hue: 275 } },
  { id: "codice_completo", beat: null, layer: "E", event: "codice:completo",
    name: "Códice completo", nameEn: "Complete codex",
    description: "Leia todos os verbetes do códice.",
    descriptionEn: "Read every codex entry.",
    progress: { stat: "verbetes_codice_lidos", total: 51 },
    icon: { motif: "book-full", hue: 285 } },
];

// Estatísticas: contadores de acompanhamento, não placar farmável.
// Nenhuma conquista depende de repetir ação; a única com progresso
// é a leitura do códice (verbetes desbloqueiam por beat).
const STATS = [
  { id: "dias_de_obra", name: "Dias de obra", nameEn: "Days of building", type: "int" },
  { id: "pecas_colocadas", name: "Peças de madeira colocadas", nameEn: "Wooden pieces placed", type: "int" },
  { id: "pavimentos_concluidos", name: "Pavimentos concluídos", nameEn: "Decks finished", type: "int" },
  { id: "grupos_alojados", name: "Grupos de animais alojados", nameEn: "Animal groups housed", type: "int" },
  { id: "animais_embarcados", name: "Animais embarcados", nameEn: "Animals brought aboard", type: "int" },
  { id: "grupos_soltos", name: "Grupos soltos na saída", nameEn: "Groups released at the exit", type: "int" },
  { id: "dias_dentro_da_arca", name: "Dias dentro da arca", nameEn: "Days inside the ark", type: "int" },
  { id: "beats_concluidos", name: "Beats da história concluídos", nameEn: "Story beats completed", type: "int" },
  { id: "verbetes_codice_lidos", name: "Verbetes do códice lidos", nameEn: "Codex entries read", type: "int" },
  { id: "tempo_de_jogo_min", name: "Tempo de jogo (minutos)", nameEn: "Play time (minutes)", type: "int" },
];

// Ligação real hoje (conferida por teste contra
// src/game/integration.ts e a UI): "nucleo" = derivada do estado
// por achievementUnlocks/statsSnapshot e já empurrada à ponte pela
// UI; "codice" = perfil de leitura da UI (fora do save) — as 3
// conquistas derivadas em src/ui/codex.ts (codexAchievementIds) e
// a stat verbetes_codice_lidos alimentada em ArcaPage a partir de
// codexProfile.readIds.length, ambas empurradas à ponte junto das
// do núcleo; "pendente" = definida e com ícone, mas ainda não
// emitida — NÃO afirmar na loja que já desbloqueia.
const CORE_ACHIEVEMENT_IDS = new Set([
  // Rodada 24: núcleo ligou as 14 que estavam pendentes; restam fora
  // só as 3 do códice (perfil de leitura da UI).
  "mundo_antes_das_aguas", "o_chamado", "primeira_tabua",
  "casco_e_compartimentos", "pavimento_inferior",
  "pavimento_intermediario", "pavimento_superior", "faixa_de_luz",
  "cobertura_fechada", "betume_dentro_e_fora", "porta_aberta",
  "arca_completa", "estoque_para_um_ano", "primeiro_par",
  "grandes_mamiferos", "viveiros_cheios", "pequenos_alojados",
  "todos_os_grupos", "mil_e_oitenta", "oito_pessoas",
  "porta_fechada", "primeiro_dia_chuva", "quarenta_dias",
  "repouso_nos_montes", "primeiros_cumes", "ramo_de_oliveira",
  "cobertura_removida", "terra_seca", "o_altar",
]);
const CODEX_ACHIEVEMENT_IDS = new Set([
  "codice_primeiro_verbete", "codice_todas_as_categorias", "codice_completo",
]);
const CORE_STAT_IDS = new Set([
  "dias_de_obra", "pecas_colocadas", "pavimentos_concluidos",
  "grupos_alojados", "animais_embarcados", "grupos_soltos",
  "dias_dentro_da_arca", "beats_concluidos", "tempo_de_jogo_min",
]);
const CODEX_STAT_IDS = new Set(["verbetes_codice_lidos"]);
for (const a of ACHIEVEMENTS)
  a.wiring = CORE_ACHIEVEMENT_IDS.has(a.id) ? "nucleo"
    : CODEX_ACHIEVEMENT_IDS.has(a.id) ? "codice" : "pendente";
for (const s of STATS)
  s.wiring = CORE_STAT_IDS.has(s.id) ? "nucleo"
    : CODEX_STAT_IDS.has(s.id) ? "codice" : "pendente";

// Ícones: conjunto provisório FINAL declarado (rodada 17) — serve
// p/ portal/teste com App ID de prova; arte definitiva substitui
// os PNGs mantendo IDs/nomes. Manifesto com hash em
// desktop/steam-icons/manifest.json (gerador --check).
const ICON_STATUS = {
  status: "provisorio-final-declarado",
  size: 64,
  variants: ["cor (desbloqueada)", "cinza (bloqueada)"],
  generator: "desktop/scripts/make-achievement-icons.cjs",
  manifest: "desktop/steam-icons/manifest.json",
};

const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
const STAT_IDS = new Set(STATS.map((s) => s.id));

// Mapa beat -> conquistas (beats 18/19 vazios de propósito).
function achievementsByBeat() {
  const map = new Map(BEATS.map((b) => [b.beat, []]));
  for (const a of ACHIEVEMENTS) if (a.beat != null) map.get(a.beat).push(a.id);
  return map;
}

module.exports = {
  BEATS, ACHIEVEMENTS, STATS, ACHIEVEMENT_IDS, STAT_IDS, achievementsByBeat,
  CORE_ACHIEVEMENT_IDS, CODEX_ACHIEVEMENT_IDS, CORE_STAT_IDS, CODEX_STAT_IDS, ICON_STATUS,
};
