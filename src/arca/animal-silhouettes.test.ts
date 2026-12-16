import { describe, expect, it } from "vitest"
import { animalPlacements } from "./enclosureLayout"
import {
  ANIMAL_BLOCKOUT_DIMENSIONS,
  ANIMAL_DEFINITIVE_MODEL_KEYS,
  ANIMAL_MODELING_STATUS,
  ANIMAL_SILHOUETTE_CLASSES,
  animalModelingStatusFor,
  animalCoatFor,
  animalGrowthScale,
  animalSilhouetteGeometry,
  createAnimalSilhouetteMaterial,
  groupAnimalPlacements,
  grownPlacementTransform,
  isJuvenilePlacement,
  silhouetteClassFor,
} from "./animal-silhouettes"

describe("animal silhouettes", () => {
  it("partitions all 1,092 planning units exactly once, untouched", () => {
    const groups = groupAnimalPlacements()
    const grouped = ANIMAL_SILHOUETTE_CLASSES.flatMap(kind => groups[kind])

    expect(grouped).toHaveLength(1092)
    expect(new Set(grouped.map(placement => placement.id)).size).toBe(1092)
    // Same objects: position/dimensions/rotation are the planner's, verbatim.
    for (const placement of grouped) expect(animalPlacements).toContain(placement)
    for (const kind of ANIMAL_SILHOUETTE_CLASSES) {
      expect(groups[kind].length, kind).toBeGreaterThan(0)
    }
  })

  it("preserves the Gn 7:2-3 quantities: seven pairs or one pair per group", () => {
    const byGroup = new Map<string, typeof animalPlacements>()
    for (const placement of animalPlacements) {
      const group = byGroup.get(placement.animalKey) ?? []
      group.push(placement)
      byGroup.set(placement.animalKey, group)
    }
    expect(byGroup.size).toBe(162)
    let sevenPairs = 0
    for (const group of byGroup.values()) {
      // Clean animals and birds: 14 (7M/7F). The rest: 2 (1M/1F). No other
      // quantity may appear without a deliberate catalogue decision.
      expect([2, 14]).toContain(group.length)
      expect(group.filter(placement => placement.sex === "M")).toHaveLength(group.length / 2)
      if (group.length === 14) sevenPairs++
    }
    expect(sevenPairs).toBe(64)
    // Owner-approved catalogue resolutions (2026-12-15): ocapis are clean /
    // seven pairs, so 64 groups of 14 and 98 of 2 = 1,092 planning units.
    // The planner resized the ocapi pen on deck 2; packing review for this
    // lane: all 14 ocapis present, no AABB overlap inside any pen.
    expect(byGroup.get("ocapis")).toHaveLength(14)
    expect([...byGroup.values()].filter(group => group.length === 2)).toHaveLength(98)
    const byPen = new Map<string, typeof animalPlacements>()
    for (const placement of animalPlacements) {
      const pen = byPen.get(placement.enclosure) ?? []
      pen.push(placement)
      byPen.set(placement.enclosure, pen)
    }
    for (const [pen, placements] of byPen) {
      for (let i = 0; i < placements.length; i++) {
        for (let j = i + 1; j < placements.length; j++) {
          const a = placements[i]
          const b = placements[j]
          const ea = a.rotation ? [a.dimensions[2], a.dimensions[0]] : [a.dimensions[0], a.dimensions[2]]
          const eb = b.rotation ? [b.dimensions[2], b.dimensions[0]] : [b.dimensions[0], b.dimensions[2]]
          const overlap =
            Math.abs(a.position[0] - b.position[0]) < (ea[0] + eb[0]) / 2 - 1e-6 &&
            Math.abs(a.position[2] - b.position[2]) < (ea[1] + eb[1]) / 2 - 1e-6
          expect(overlap, `${pen}: ${a.id} x ${b.id}`).toBe(false)
        }
      }
    }
  })

  it("splits round-2/3 subclasses by catalogue key within the draw-call budget", () => {
    const groups = groupAnimalPlacements()
    // One instanced mesh per class in AnimalBlocks: 162 draws for all 1,092
    // (one hundred and sixty-two own procedural models from rounds 5-58,
    // one per catalogue group; merging any two would reintroduce
    // the lie these rounds remove). Round 9 retired the generic "galhada"
    // class renas/cervos alone kept alive; round 13 retired "tromba" and
    // "chifre" the same way, round 14 "solipede", round 21 "ratita",
    // round 24 "chifres", round 29 "bico-longo" and "ave"
    // (beija_flores were its last group; every bird is now modelled).
    // Round 30 adds tamanduas/crocodilianos/jaguares (next "média",
    // score 3, largest remaining envelope lengths); round 31 adds
    // leopardos/pumas/hienas on the same terms; round 32 adds
    // javalis/pandas/guepardos on the same terms; round 33 adds
    // porcos/lobos/porcos-formigueiros on the same terms; round 34 adds
    // capivaras/iguanas/varanos on the same terms; round 35 adds
    // teius/vombates/pangolins on the same terms; round 36 adds
    // lontras/chacais/raposas (next "média" by score, then envelope
    // length) and retires the generic "quadrupede" class chacais/
    // raposas alone kept alive. Round 37 adds preguicas/coalas/castores
    // (next "média", score 2, by largest remaining envelope volume).
    // Round 38 adds texugos/tatus/porcos_espinhos (next "média",
    // score 2, by largest remaining envelope length). Round 39 adds
    // lebres/marmotas/mangustos on the same terms. Round 40 adds
    // coelhos/hiraxes/furoes on the same terms. Round 41 adds
    // suricatos/camaleoes/esquilos on the same terms. Round 42 adds
    // toupeiras/escincos/ouricos, the last "média" (score 2) groups.
    // Round 43 adds ocapis/cangurus/gorilas ("baixa", score 1, large
    // envelopes), retiring "pescoco-longo" and the shared "canguru" read.
    // Round 44 adds chimpanzes/babuinos (last "baixa" score 1) and pitons
    // (largest remaining score-0 envelope). Round 45 adds
    // macacos/jiboias/lemures and retires generic "primata". Round 46 adds
    // viboras/cobras_nao_peconhentas/najas. Round 47 adds
    // jabutis/tartarugas_semiaquaticas/cecilias and retires generic
    // "casco"/"serpente". Round 48 adds chinchilas/porquinhos_da_india/
    // agamas (largest remaining envelopes). Round 49 adds
    // ratos/morcegos/sapos (largest remaining envelopes; morcego stops
    // being a shared class), net +2. Round 50 adds
    // hamsters/lagartixas/ras (largest remaining envelopes by volume).
    // Round 51 adds gerbos/salamandras/camundongos on the same terms.
    // Round 52 adds escorpioes/aranhas/pererecas on the same terms and
    // retires generic "reptil" (pererecas were its last group), net +2.
    // Round 53 adds bichos-pau/musaranhos/borboletas on the same terms
    // and retires generic "pequeno-mamifero" (musaranhos were its last
    // group), net +2. Round 54 adds louva-a-deus/mariposas/
    // caracois-terrestres on the same terms. Round 55 adds
    // gafanhotos/centopeias/lesmas on the same terms. Round 56 adds
    // piolhos-de-cobra/besouros/minhocas on the same terms. Round 57 adds
    // formigas/abelhas/vespas on the same terms. Round 58 adds
    // cupins/grilos/baratas, the last three blocagem groups, retiring
    // the generic "inseto" class they alone kept alive, net +2 — every
    // catalogue group now carries an own model. One hundred and
    // sixty-two draws is still noise against the scene.
    expect(ANIMAL_SILHOUETTE_CLASSES.length).toBeLessThanOrEqual(162)
    const expected: Record<string, number> = {
      ocapi: 14, // round 43 own model, seven pairs (clean)
      jabuti: 2, // round 47 own model, one pair
      "tartaruga-semiaquatica": 2, // round 47 own model, one pair
      cecilia: 2, // round 47 own model, one pair
      chinchila: 2, // round 48 own model, one pair
      "porquinho-da-india": 2, // round 48 own model, one pair
      agama: 2, // round 48 own model, one pair
      rato: 2, // round 49 own model, one pair
      sapo: 2, // round 49 own model, one pair
      hamster: 2, // round 50 own model, one pair
      lagartixa: 2, // round 50 own model, one pair
      ra: 2, // round 50 own model, one pair
      gerbo: 2, // round 51 own model, one pair
      salamandra: 2, // round 51 own model, one pair
      camundongo: 2, // round 51 own model, one pair
      escorpiao: 2, // round 52 own model, one pair
      aranha: 2, // round 52 own model, one pair
      perereca: 2, // round 52 own model, one pair
      "bicho-pau": 2, // round 53 own model, one pair
      musaranho: 2, // round 53 own model, one pair
      borboleta: 2, // round 53 own model, one pair
      "louva-a-deus": 2, // round 54 own model, one pair
      mariposa: 2, // round 54 own model, one pair
      caracol: 2, // round 54 own model, one pair
      gafanhoto: 2, // round 55 own model, one pair
      centopeia: 2, // round 55 own model, one pair
      lesma: 2, // round 55 own model, one pair
      "piolho-de-cobra": 2, // round 56 own model, one pair
      besouro: 2, // round 56 own model, one pair
      minhoca: 2, // round 56 own model, one pair
      formiga: 2, // round 57 own model, one pair (colony founding unit)
      abelha: 2, // round 57 own model, one pair (colony founding unit)
      vespa: 2, // round 57 own model, one pair
      cupim: 2, // round 58 own model, one pair (colony founding unit)
      grilo: 2, // round 58 own model, one pair
      barata: 2, // round 58 own model, one pair
      macaco: 2, // round 45 own model, one pair
      jiboia: 2, // round 45 own model, one pair
      lemure: 2, // round 45 own model, one pair
      canguru: 2, // round 43 own model, one pair
      gorila: 2, // round 43 own model, one pair
      chimpanze: 2, // round 44 own model, one pair
      babuino: 2, // round 44 own model, one pair
      piton: 2, // round 44 own model, one pair
      morcego: 2, // round 49 own model, one pair
      vibora: 2, // round 46 own model, one pair
      cobra: 2, // round 46 own model, one pair
      naja: 2, // round 46 own model, one pair
      hipopotamo: 2, // round 5 own model, one pair
      camelo: 2, // round 5 own model, one pair
      pavao: 14, // round 5 own model, seven pairs (bird)
      tapir: 2, // round 6 own model, one pair
      cisne: 14, // round 6 own model, seven pairs (bird)
      peru: 14, // round 6 own model, seven pairs (bird)
      girafa: 14, // round 7 own model, seven pairs (clean)
      bisao: 14, // round 7 own model, seven pairs (clean)
      abutre: 14, // round 7 own model, seven pairs (bird)
      alce: 14, // round 8 own model, seven pairs (clean)
      bovino: 14, // round 8 own model, seven pairs (clean)
      bufalo: 14, // round 8 own model, seven pairs (clean)
      iaque: 14, // round 9 own model, seven pairs (clean)
      rena: 14, // round 9 own model, seven pairs (clean)
      cervo: 14, // round 9 own model, seven pairs (clean)
      aguia: 14, // round 10 own model, seven pairs (bird)
      cormorao: 14, // round 10 own model, seven pairs (bird)
      ganso: 14, // round 10 own model, seven pairs (bird)
      arara: 14, // round 11 own model, seven pairs (bird)
      faisao: 14, // round 11 own model, seven pairs (bird)
      pinguim: 14, // round 11 own model, seven pairs (bird)
      tucano: 14, // round 12 own model, seven pairs (bird)
      pato: 14, // round 12 own model, seven pairs (bird)
      galinha: 14, // round 12 own model, seven pairs (bird)
      elefante: 2, // round 13 own model, one pair
      rinoceronte: 2, // round 13 own model, one pair
      cavalo: 2, // round 13 own model, one pair
      zebra: 2, // round 14 own model, one pair
      asno: 2, // round 14 own model, one pair
      kiwi: 14, // round 14 own model, seven pairs (bird)
      falcao: 14, // round 15 own model, seven pairs (bird)
      cacatua: 14, // round 15 own model, seven pairs (bird)
      corvo: 14, // round 15 own model, seven pairs (bird)
      papagaio: 14, // round 16 own model, seven pairs (bird)
      turaco: 14, // round 16 own model, seven pairs (bird)
      gralha: 14, // round 16 own model, seven pairs (bird)
      marreco: 14, // round 17 own model, seven pairs (bird)
      perdiz: 14, // round 17 own model, seven pairs (bird)
      pombo: 14, // round 17 own model, seven pairs (bird)
      cuco: 14, // round 18 own model, seven pairs (bird)
      "coruja-pequena": 14, // round 18 own model, seven pairs (bird)
      rolinha: 14, // round 18 own model, seven pairs (bird)
      gnu: 14, // round 19 own model, seven pairs (clean)
      avestruz: 14, // round 19 own model, seven pairs (bird)
      ovelha: 14, // round 19 own model, seven pairs (clean)
      kudu: 14, // round 20 own model, seven pairs (clean)
      ema: 14, // round 20 own model, seven pairs (bird)
      cabra: 14, // round 20 own model, seven pairs (clean)
      pelicano: 14, // round 21 own model, seven pairs (bird)
      grou: 14, // round 21 own model, seven pairs (bird)
      casuar: 14, // round 21 own model, seven pairs (bird)
      leao: 2, // round 22 own model, one pair
      tigre: 2, // round 22 own model, one pair
      "urso-pardo": 2, // round 22 own model, one pair
      orix: 14, // round 23 own model, seven pairs (clean)
      ibex: 14, // round 23 own model, seven pairs (clean)
      flamingo: 14, // round 23 own model, seven pairs (bird)
      impala: 14, // round 24 own model, seven pairs (clean)
      gazela: 14, // round 24 own model, seven pairs (clean)
      cegonha: 14, // round 24 own model, seven pairs (bird)
      "pica-pau": 14, // round 25 own model, seven pairs (bird)
      poupa: 14, // round 25 own model, seven pairs (bird)
      codorna: 14, // round 25 own model, seven pairs (bird)
      "martim-pescador": 14, // round 26 own model, seven pairs (bird)
      periquito: 14, // round 26 own model, seven pairs (bird)
      andorinhao: 14, // round 26 own model, seven pairs (bird)
      cotovia: 14, // round 27 own model, seven pairs (bird)
      andorinha: 14, // round 27 own model, seven pairs (bird)
      pardal: 14, // round 27 own model, seven pairs (bird)
      tentilhao: 14, // round 28 own model, seven pairs (bird)
      canario: 14, // round 28 own model, seven pairs (bird)
      pintassilgo: 14, // round 28 own model, seven pairs (bird)
      "beija-flor": 14, // round 29 own model, seven pairs (bird)
      garca: 14, // round 29 own model, seven pairs (bird)
      "urso-negro": 2, // round 29 own model, one pair
      tamandua: 2, // round 30 own model, one pair
      crocodiliano: 2, // round 30 own model, one pair
      jaguar: 2, // round 30 own model, one pair
      leopardo: 2, // round 31 own model, one pair
      puma: 2, // round 31 own model, one pair
      hiena: 2, // round 31 own model, one pair
      javali: 2, // round 32 own model, one pair
      panda: 2, // round 32 own model, one pair
      guepardo: 2, // round 32 own model, one pair
      porco: 2, // round 33 own model, one pair
      lobo: 2, // round 33 own model, one pair
      "porco-formigueiro": 2, // round 33 own model, one pair
      capivara: 2, // round 34 own model, one pair
      iguana: 2, // round 34 own model, one pair
      varano: 2, // round 34 own model, one pair
      teiu: 2, // round 35 own model, one pair
      vombate: 2, // round 35 own model, one pair
      pangolim: 2, // round 35 own model, one pair
      lontra: 2, // round 36 own model, one pair
      chacal: 2, // round 36 own model, one pair
      raposa: 2, // round 36 own model, one pair
      preguica: 2, // round 37 own model, one pair
      coala: 2, // round 37 own model, one pair
      castor: 2, // round 37 own model, one pair
      texugo: 2, // round 38 own model, one pair
      tatu: 2, // round 38 own model, one pair
      "porco-espinho": 2, // round 38 own model, one pair
      lebre: 2, // round 39 own model, one pair
      marmota: 2, // round 39 own model, one pair
      mangusto: 2, // round 39 own model, one pair
      coelho: 2, // round 40 own model, one pair
      hirax: 2, // round 40 own model, one pair
      furao: 2, // round 40 own model, one pair
      suricato: 2, // round 41 own model, one pair
      camaleao: 2, // round 41 own model, one pair
      esquilo: 2, // round 41 own model, one pair
      toupeira: 2, // round 42 own model, one pair
      escinco: 2, // round 42 own model, one pair
      ourico: 2, // round 42 own model, one pair
    }
    for (const [kind, count] of Object.entries(expected)) {
      expect(groups[kind as keyof typeof groups].length, kind).toBe(count)
    }
    const byKey = new Map(animalPlacements.map(p => [p.animalKey, p]))
    expect(silhouetteClassFor(byKey.get("girafas")!)).toBe("girafa")
    expect(silhouetteClassFor(byKey.get("ocapis")!)).toBe("ocapi")
    expect(silhouetteClassFor(byKey.get("avestruzes")!)).toBe("avestruz")
    expect(silhouetteClassFor(byKey.get("elefantes")!)).toBe("elefante")
    expect(silhouetteClassFor(byKey.get("rinocerontes")!)).toBe("rinoceronte")
    expect(silhouetteClassFor(byKey.get("jabutis")!)).toBe("jabuti")
    expect(silhouetteClassFor(byKey.get("tartarugas_semiaquaticas")!)).toBe("tartaruga-semiaquatica")
    expect(silhouetteClassFor(byKey.get("gorilas")!)).toBe("gorila")
    expect(silhouetteClassFor(byKey.get("cangurus")!)).toBe("canguru")
    expect(silhouetteClassFor(byKey.get("chimpanzes")!)).toBe("chimpanze")
    expect(silhouetteClassFor(byKey.get("babuinos")!)).toBe("babuino")
    expect(silhouetteClassFor(byKey.get("pitons")!)).toBe("piton")
    expect(silhouetteClassFor(byKey.get("macacos")!)).toBe("macaco")
    expect(silhouetteClassFor(byKey.get("jiboias")!)).toBe("jiboia")
    expect(silhouetteClassFor(byKey.get("lemures")!)).toBe("lemure")
    expect(silhouetteClassFor(byKey.get("morcegos")!)).toBe("morcego")
    expect(silhouetteClassFor(byKey.get("najas")!)).toBe("naja")
    expect(silhouetteClassFor(byKey.get("viboras")!)).toBe("vibora")
    expect(silhouetteClassFor(byKey.get("cobras_nao_peconhentas")!)).toBe("cobra")
    expect(silhouetteClassFor(byKey.get("cecilias")!)).toBe("cecilia")
    expect(silhouetteClassFor(byKey.get("chinchilas")!)).toBe("chinchila")
    expect(silhouetteClassFor(byKey.get("porquinhos_da_india")!)).toBe("porquinho-da-india")
    expect(silhouetteClassFor(byKey.get("agamas")!)).toBe("agama")
    expect(silhouetteClassFor(byKey.get("ratos")!)).toBe("rato")
    expect(silhouetteClassFor(byKey.get("sapos")!)).toBe("sapo")
    expect(silhouetteClassFor(byKey.get("hamsters")!)).toBe("hamster")
    expect(silhouetteClassFor(byKey.get("lagartixas")!)).toBe("lagartixa")
    expect(silhouetteClassFor(byKey.get("ras")!)).toBe("ra")
    expect(silhouetteClassFor(byKey.get("gerbos")!)).toBe("gerbo")
    expect(silhouetteClassFor(byKey.get("salamandras")!)).toBe("salamandra")
    expect(silhouetteClassFor(byKey.get("camundongos")!)).toBe("camundongo")
    expect(silhouetteClassFor(byKey.get("bichos-pau")!)).toBe("bicho-pau")
    expect(silhouetteClassFor(byKey.get("musaranhos")!)).toBe("musaranho")
    expect(silhouetteClassFor(byKey.get("borboletas")!)).toBe("borboleta")
    expect(silhouetteClassFor(byKey.get("iaques")!)).toBe("iaque")
    expect(silhouetteClassFor(byKey.get("renas")!)).toBe("rena")
    expect(silhouetteClassFor(byKey.get("cervos")!)).toBe("cervo")
    expect(silhouetteClassFor(byKey.get("alces")!)).toBe("alce")
    expect(silhouetteClassFor(byKey.get("bovinos")!)).toBe("bovino")
    expect(silhouetteClassFor(byKey.get("bufalos")!)).toBe("bufalo")
    expect(silhouetteClassFor(byKey.get("ovelhas")!)).toBe("ovelha")
    expect(silhouetteClassFor(byKey.get("cegonhas")!)).toBe("cegonha")
    expect(silhouetteClassFor(byKey.get("impala")!)).toBe("impala")
    expect(silhouetteClassFor(byKey.get("gazelas")!)).toBe("gazela")
    expect(silhouetteClassFor(byKey.get("pelicanos")!)).toBe("pelicano")
    expect(silhouetteClassFor(byKey.get("garcas")!)).toBe("garca")
    expect(silhouetteClassFor(byKey.get("cavalos")!)).toBe("cavalo")
    expect(silhouetteClassFor(byKey.get("hipopotamos")!)).toBe("hipopotamo")
    expect(silhouetteClassFor(byKey.get("camelos")!)).toBe("camelo")
    expect(silhouetteClassFor(byKey.get("pavoes")!)).toBe("pavao")
    expect(silhouetteClassFor(byKey.get("tapires")!)).toBe("tapir")
    expect(silhouetteClassFor(byKey.get("cisnes")!)).toBe("cisne")
    expect(silhouetteClassFor(byKey.get("perus")!)).toBe("peru")
    expect(silhouetteClassFor(byKey.get("bisoes")!)).toBe("bisao")
    expect(silhouetteClassFor(byKey.get("abutres")!)).toBe("abutre")
    expect(silhouetteClassFor(byKey.get("aguias")!)).toBe("aguia")
    expect(silhouetteClassFor(byKey.get("cormoroes")!)).toBe("cormorao")
    expect(silhouetteClassFor(byKey.get("gansos")!)).toBe("ganso")
    expect(silhouetteClassFor(byKey.get("araras")!)).toBe("arara")
    expect(silhouetteClassFor(byKey.get("faisoes")!)).toBe("faisao")
    expect(silhouetteClassFor(byKey.get("pinguins")!)).toBe("pinguim")
    expect(silhouetteClassFor(byKey.get("tucanos")!)).toBe("tucano")
    expect(silhouetteClassFor(byKey.get("patos")!)).toBe("pato")
    expect(silhouetteClassFor(byKey.get("galinhas")!)).toBe("galinha")
    expect(silhouetteClassFor(byKey.get("zebras")!)).toBe("zebra")
    expect(silhouetteClassFor(byKey.get("asnos")!)).toBe("asno")
    expect(silhouetteClassFor(byKey.get("kiwis")!)).toBe("kiwi")
    expect(silhouetteClassFor(byKey.get("falcoes_pequenos")!)).toBe("falcao")
    expect(silhouetteClassFor(byKey.get("cacatuas")!)).toBe("cacatua")
    expect(silhouetteClassFor(byKey.get("corvos")!)).toBe("corvo")
    expect(silhouetteClassFor(byKey.get("papagaios")!)).toBe("papagaio")
    expect(silhouetteClassFor(byKey.get("turacos")!)).toBe("turaco")
    expect(silhouetteClassFor(byKey.get("gralhas")!)).toBe("gralha")
    expect(silhouetteClassFor(byKey.get("marrecos")!)).toBe("marreco")
    expect(silhouetteClassFor(byKey.get("perdizes")!)).toBe("perdiz")
    expect(silhouetteClassFor(byKey.get("pombos")!)).toBe("pombo")
    expect(silhouetteClassFor(byKey.get("cucos")!)).toBe("cuco")
    expect(silhouetteClassFor(byKey.get("corujas_pequenas")!)).toBe("coruja-pequena")
    expect(silhouetteClassFor(byKey.get("rolinhas")!)).toBe("rolinha")
    expect(silhouetteClassFor(byKey.get("gnus")!)).toBe("gnu")
    expect(silhouetteClassFor(byKey.get("kudu")!)).toBe("kudu")
    expect(silhouetteClassFor(byKey.get("emas")!)).toBe("ema")
    expect(silhouetteClassFor(byKey.get("cabras")!)).toBe("cabra")
    expect(silhouetteClassFor(byKey.get("grous")!)).toBe("grou")
    expect(silhouetteClassFor(byKey.get("casuares")!)).toBe("casuar")
    expect(silhouetteClassFor(byKey.get("leoes")!)).toBe("leao")
    expect(silhouetteClassFor(byKey.get("tigres")!)).toBe("tigre")
    expect(silhouetteClassFor(byKey.get("ursos_pardos")!)).toBe("urso-pardo")
    expect(silhouetteClassFor(byKey.get("orix")!)).toBe("orix")
    expect(silhouetteClassFor(byKey.get("ibex")!)).toBe("ibex")
    expect(silhouetteClassFor(byKey.get("flamingos")!)).toBe("flamingo")
    // Unlisted groups keep the housing-class read.
    expect(silhouetteClassFor(byKey.get("javalis")!)).toBe("javali")
    expect(silhouetteClassFor(byKey.get("pica_paus")!)).toBe("pica-pau")
    expect(silhouetteClassFor(byKey.get("poupas")!)).toBe("poupa")
    expect(silhouetteClassFor(byKey.get("codornas")!)).toBe("codorna")
    expect(silhouetteClassFor(byKey.get("martins_pescadores")!)).toBe("martim-pescador")
    expect(silhouetteClassFor(byKey.get("periquitos")!)).toBe("periquito")
    expect(silhouetteClassFor(byKey.get("andorinhoes")!)).toBe("andorinhao")
    expect(silhouetteClassFor(byKey.get("cotovias")!)).toBe("cotovia")
    expect(silhouetteClassFor(byKey.get("andorinhas")!)).toBe("andorinha")
    expect(silhouetteClassFor(byKey.get("pardais")!)).toBe("pardal")
    expect(silhouetteClassFor(byKey.get("tentilhoes")!)).toBe("tentilhao")
    expect(silhouetteClassFor(byKey.get("canarios")!)).toBe("canario")
    expect(silhouetteClassFor(byKey.get("pintassilgos")!)).toBe("pintassilgo")
    expect(silhouetteClassFor(byKey.get("beija_flores")!)).toBe("beija-flor")
    expect(silhouetteClassFor(byKey.get("ursos_negros")!)).toBe("urso-negro")
    expect(silhouetteClassFor(byKey.get("porcos")!)).toBe("porco")
    expect(silhouetteClassFor(byKey.get("lobos")!)).toBe("lobo")
    expect(silhouetteClassFor(byKey.get("porcos-formigueiros")!)).toBe("porco-formigueiro")
    expect(silhouetteClassFor(byKey.get("capivaras")!)).toBe("capivara")
    expect(silhouetteClassFor(byKey.get("iguanas")!)).toBe("iguana")
    expect(silhouetteClassFor(byKey.get("varanos")!)).toBe("varano")
    expect(silhouetteClassFor(byKey.get("teius")!)).toBe("teiu")
    expect(silhouetteClassFor(byKey.get("vombates")!)).toBe("vombate")
    expect(silhouetteClassFor(byKey.get("pangolins")!)).toBe("pangolim")
    expect(silhouetteClassFor(byKey.get("lontras")!)).toBe("lontra")
    expect(silhouetteClassFor(byKey.get("chacais")!)).toBe("chacal")
    expect(silhouetteClassFor(byKey.get("raposas")!)).toBe("raposa")
    expect(silhouetteClassFor(byKey.get("preguicas")!)).toBe("preguica")
    expect(silhouetteClassFor(byKey.get("coalas")!)).toBe("coala")
    expect(silhouetteClassFor(byKey.get("castores")!)).toBe("castor")
    expect(silhouetteClassFor(byKey.get("texugos")!)).toBe("texugo")
    expect(silhouetteClassFor(byKey.get("tatus")!)).toBe("tatu")
    expect(silhouetteClassFor(byKey.get("porcos_espinhos")!)).toBe("porco-espinho")
    expect(silhouetteClassFor(byKey.get("lebres")!)).toBe("lebre")
    expect(silhouetteClassFor(byKey.get("marmotas")!)).toBe("marmota")
    expect(silhouetteClassFor(byKey.get("mangustos")!)).toBe("mangusto")
    expect(silhouetteClassFor(byKey.get("coelhos")!)).toBe("coelho")
    expect(silhouetteClassFor(byKey.get("hiraxes")!)).toBe("hirax")
    expect(silhouetteClassFor(byKey.get("furoes")!)).toBe("furao")
  })

  it("records the envelope as project calibration, not an age claim", () => {
    // The text does not say whether the animals boarded adult or young
    // (docs/BASE-BIBLICA.md). The catalogue's dimensionBasis is the project's
    // sizing choice; this test only makes that choice visible so a future
    // decision by the owner is a deliberate catalogue change, never a
    // silent rescale in the silhouette lane.
    const byBasis = new Map<string, number>()
    for (const placement of animalPlacements) {
      byBasis.set(placement.dimensionBasis, (byBasis.get(placement.dimensionBasis) ?? 0) + 1)
    }
    expect(byBasis.get("jovem_independente_proporcional")).toBe(120)
    const adult = [...byBasis.entries()]
      .filter(([basis]) => basis.startsWith("adulto_representativo"))
      .reduce((sum, [, count]) => sum + count, 0)
    expect(adult).toBe(972) // 1,092 - 120 juveniles; ocapis board as young adults
  })

  it("keeps every silhouette inside the unit envelope, touching all faces", () => {
    for (const kind of ANIMAL_SILHOUETTE_CLASSES) {
      const geometry = animalSilhouetteGeometry(kind)
      const bounds = geometry.boundingBox!
      // SceneCollision expands this box by the instance matrix, so it must
      // stay inside the old unit box (silhouette never escapes the calibrated
      // envelope) while touching every face within sphere tessellation error
      // (collision bounds preserved to <1% of the envelope).
      for (const value of bounds.min.toArray()) {
        expect(value, kind).toBeGreaterThanOrEqual(-0.5 - 1e-6)
        expect(value, kind).toBeLessThanOrEqual(-0.495)
      }
      for (const value of bounds.max.toArray()) {
        expect(value, kind).toBeLessThanOrEqual(0.5 + 1e-6)
        expect(value, kind).toBeGreaterThanOrEqual(0.495)
      }
      // Bounded merged geometry: one instanced draw per class stays cheap.
      // Definitive models (rounds 59-112) carry secondary anatomy under
      // a higher, still bounded vertex budget; v1 models keep 4,000.
      const definitive = [
        "hipopotamo",
        "camelo",
        "girafa",
        "bisao",
        "bufalo",
        "iaque",
        "alce",
        "bovino",
        "tapir",
        "rena",
        "cervo",
        "pavao",
        "elefante",
        "rinoceronte",
        "cavalo",
        "cisne",
        "peru",
        "abutre",
        "zebra",
        "asno",
        "aguia",
        "ganso",
        "cormorao",
        "pinguim",
        "faisao",
        "arara",
        "tucano",
        "galinha",
        "kiwi",
        "pato",
        "falcao",
        "cacatua",
        "corvo",
        "papagaio",
        "turaco",
        "gralha",
        "marreco",
        "perdiz",
        "pombo",
        "cuco",
        "coruja-pequena",
        "rolinha",
        "pica-pau",
        "poupa",
        "codorna",
        "martim-pescador",
        "periquito",
        "andorinhao",
        "cotovia",
        "andorinha",
        "pardal",
        "tentilhao",
        "canario",
        "pintassilgo",
        "beija-flor",
        "garca",
        "urso-negro",
        "tamandua",
        "crocodiliano",
        "jaguar",
        "leopardo",
        "puma",
        "hiena",
        "javali",
        "panda",
        "guepardo",
        "porco",
        "lobo",
        "porco-formigueiro",
        "capivara",
        "iguana",
        "varano",
        "teiu",
        "vombate",
        "pangolim",
        "lontra",
        "chacal",
        "raposa",
        "preguica",
        "coala",
        "castor",
        "texugo",
        "tatu",
        "porco-espinho",
        "lebre",
        "marmota",
        "mangusto",
        "coelho",
        "hirax",
        "furao",
        "suricato",
        "camaleao",
        "esquilo",
        "toupeira",
        "escinco",
        "ourico",
        "gnu",
        "avestruz",
        "ovelha",
        "kudu",
        "ema",
        "cabra",
        "pelicano",
        "grou",
        "casuar",
        "leao",
        "tigre",
        "urso-pardo",
        "cegonha",
        "flamingo",
        "gazela",
        "orix",
        "ibex",
        "impala",
        "ocapi",
        "canguru",
        "gorila",
        "chimpanze",
        "babuino",
        "piton",
        "macaco",
        "jiboia",
        "lemure",
        "vibora",
        "cobra",
        "naja",
        "jabuti",
        "tartaruga-semiaquatica",
        "cecilia",
        "chinchila",
        "porquinho-da-india",
        "agama",
        "rato",
        "morcego",
        "sapo",
        "hamster",
        "lagartixa",
        "ra",
        "gerbo",
        "salamandra",
        "camundongo",
        "escorpiao",
        "aranha",
        "perereca",
        "bicho-pau",
        "musaranho",
        "borboleta",
        "louva-a-deus",
        "mariposa",
        "caracol",
        "gafanhoto",
        "centopeia",
        "lesma",
        "piolho-de-cobra",
        "besouro",
        "minhoca",
        "formiga",
        "abelha",
        "vespa",
        "cupim",
        "grilo",
        "barata",
      ].includes(kind)
      expect(geometry.attributes.position.count, kind).toBeLessThan(
        definitive ? 7000 : 4000,
      )
      expect(geometry.attributes.aFlex, kind).toBeDefined()
      expect(geometry.attributes.color, kind).toBeDefined()
    }
  })
})

describe("own procedural models (rounds 5-58)", () => {
  it("registers exactly the one hundred and sixty-two modelled groups for the catalogue Space", () => {
    expect(Object.keys(ANIMAL_MODELING_STATUS).sort()).toEqual([
      "abelhas",
      "abutres",
      "agamas",
      "aguias",
      "alces",
      "andorinhas",
      "andorinhoes",
      "aranhas",
      "araras",
      "asnos",
      "avestruzes",
      "babuinos",
      "baratas",
      "beija_flores",
      "besouros",
      "bichos-pau",
      "bisoes",
      "borboletas",
      "bovinos",
      "bufalos",
      "cabras",
      "cacatuas",
      "camaleoes",
      "camelos",
      "camundongos",
      "canarios",
      "cangurus",
      "capivaras",
      "caracois-terrestres",
      "castores",
      "casuares",
      "cavalos",
      "cecilias",
      "cegonhas",
      "centopeias",
      "cervos",
      "chacais",
      "chimpanzes",
      "chinchilas",
      "cisnes",
      "coalas",
      "cobras_nao_peconhentas",
      "codornas",
      "coelhos",
      "cormoroes",
      "corujas_pequenas",
      "corvos",
      "cotovias",
      "crocodilianos",
      "cucos",
      "cupins",
      "elefantes",
      "emas",
      "escincos",
      "escorpioes",
      "esquilos",
      "faisoes",
      "falcoes_pequenos",
      "flamingos",
      "formigas",
      "furoes",
      "gafanhotos",
      "galinhas",
      "gansos",
      "garcas",
      "gazelas",
      "gerbos",
      "girafas",
      "gnus",
      "gorilas",
      "gralhas",
      "grilos",
      "grous",
      "guepardos",
      "hamsters",
      "hienas",
      "hipopotamos",
      "hiraxes",
      "iaques",
      "ibex",
      "iguanas",
      "impala",
      "jabutis",
      "jaguares",
      "javalis",
      "jiboias",
      "kiwis",
      "kudu",
      "lagartixas",
      "lebres",
      "lemures",
      "leoes",
      "leopardos",
      "lesmas",
      "lobos",
      "lontras",
      "louva-a-deus",
      "macacos",
      "mangustos",
      "mariposas",
      "marmotas",
      "marrecos",
      "martins_pescadores",
      "minhocas",
      "morcegos",
      "musaranhos",
      "najas",
      "ocapis",
      "orix",
      "ouricos",
      "ovelhas",
      "pandas",
      "pangolins",
      "papagaios",
      "pardais",
      "patos",
      "pavoes",
      "pelicanos",
      "perdizes",
      "pererecas",
      "periquitos",
      "perus",
      "pica_paus",
      "pinguins",
      "pintassilgos",
      "piolhos-de-cobra",
      "pitons",
      "pombos",
      "porcos",
      "porcos-formigueiros",
      "porcos_espinhos",
      "porquinhos_da_india",
      "poupas",
      "preguicas",
      "pumas",
      "raposas",
      "ras",
      "ratos",
      "renas",
      "rinocerontes",
      "rolinhas",
      "salamandras",
      "sapos",
      "suricatos",
      "tamanduas",
      "tapires",
      "tartarugas_semiaquaticas",
      "tatus",
      "teius",
      "tentilhoes",
      "texugos",
      "tigres",
      "toupeiras",
      "tucanos",
      "turacos",
      "ursos_negros",
      "ursos_pardos",
      "varanos",
      "vespas",
      "viboras",
      "vombates",
      "zebras",
    ])
    const byKey = new Map(animalPlacements.map(p => [p.animalKey, p]))
    const expectedRound: Record<string, number> = {
      hipopotamos: 5,
      camelos: 5,
      pavoes: 5,
      tapires: 6,
      cisnes: 6,
      perus: 6,
      girafas: 7,
      bisoes: 7,
      abutres: 7,
      alces: 8,
      bovinos: 8,
      bufalos: 8,
      iaques: 9,
      renas: 9,
      cervos: 9,
      aguias: 10,
      cormoroes: 10,
      gansos: 10,
      araras: 11,
      faisoes: 11,
      pinguins: 11,
      tucanos: 12,
      patos: 12,
      galinhas: 12,
      elefantes: 13,
      rinocerontes: 13,
      cavalos: 13,
      zebras: 14,
      asnos: 14,
      kiwis: 14,
      falcoes_pequenos: 15,
      cacatuas: 15,
      corvos: 15,
      papagaios: 16,
      turacos: 16,
      gralhas: 16,
      marrecos: 17,
      perdizes: 17,
      pombos: 17,
      cucos: 18,
      corujas_pequenas: 18,
      rolinhas: 18,
      gnus: 19,
      avestruzes: 19,
      ovelhas: 19,
      kudu: 20,
      emas: 20,
      cabras: 20,
      pelicanos: 21,
      grous: 21,
      casuares: 21,
      leoes: 22,
      tigres: 22,
      ursos_pardos: 22,
      orix: 23,
      ibex: 23,
      flamingos: 23,
      impala: 24,
      gazelas: 24,
      cegonhas: 24,
      pica_paus: 25,
      poupas: 25,
      codornas: 25,
      martins_pescadores: 26,
      periquitos: 26,
      andorinhoes: 26,
      cotovias: 27,
      andorinhas: 27,
      pardais: 27,
      tentilhoes: 28,
      canarios: 28,
      pintassilgos: 28,
      beija_flores: 29,
      garcas: 29,
      ursos_negros: 29,
      tamanduas: 30,
      crocodilianos: 30,
      jaguares: 30,
      leopardos: 31,
      pumas: 31,
      hienas: 31,
      javalis: 32,
      pandas: 32,
      guepardos: 32,
      porcos: 33,
      lobos: 33,
      "porcos-formigueiros": 33,
      capivaras: 34,
      iguanas: 34,
      varanos: 34,
      teius: 35,
      vombates: 35,
      pangolins: 35,
      lontras: 36,
      chacais: 36,
      raposas: 36,
      preguicas: 37,
      coalas: 37,
      castores: 37,
      texugos: 38,
      tatus: 38,
      porcos_espinhos: 38,
      lebres: 39,
      marmotas: 39,
      mangustos: 39,
      coelhos: 40,
      hiraxes: 40,
      furoes: 40,
      suricatos: 41,
      camaleoes: 41,
      esquilos: 41,
      toupeiras: 42,
      escincos: 42,
      ouricos: 42,
      ocapis: 43,
      cangurus: 43,
      gorilas: 43,
      chimpanzes: 44,
      babuinos: 44,
      pitons: 44,
      macacos: 45,
      jiboias: 45,
      lemures: 45,
      viboras: 46,
      cobras_nao_peconhentas: 46,
      najas: 46,
      jabutis: 47,
      tartarugas_semiaquaticas: 47,
      cecilias: 47,
      chinchilas: 48,
      porquinhos_da_india: 48,
      agamas: 48,
      ratos: 49,
      morcegos: 49,
      sapos: 49,
      hamsters: 50,
      lagartixas: 50,
      ras: 50,
      gerbos: 51,
      salamandras: 51,
      camundongos: 51,
      escorpioes: 52,
      aranhas: 52,
      pererecas: 52,
      "bichos-pau": 53,
      musaranhos: 53,
      borboletas: 53,
      "louva-a-deus": 54,
      mariposas: 54,
      "caracois-terrestres": 54,
      gafanhotos: 55,
      centopeias: 55,
      lesmas: 55,
      "piolhos-de-cobra": 56,
      besouros: 56,
      minhocas: 56,
      formigas: 57,
      abelhas: 57,
      vespas: 57,
      cupins: 58,
      grilos: 58,
      baratas: 58,
    }
    // Rounds 5-28 selected catalogue-priority "alta" groups; round 29
    // closes that queue (beija_flores) and opens "média" (garcas for
    // seven pairs, then ursos_negros); round 30 continues "média"
    // (score 3) by largest remaining envelope length; round 31 continues
    // "média" on the same terms (leopardos/pumas/hienas), round 32 too
    // (javalis/pandas/guepardos), round 33 too
    // (porcos/lobos/porcos-formigueiros), round 34 too
    // (capivaras/iguanas/varanos, envelope-length tie broken by volume);
    // round 35 continues "média" (teius/vombates/pangolins, same
    // terms); round 36 continues "média" by score then envelope
    // length (lontras/chacais/raposas); round 37 continues "média"
    // (score 2) by largest remaining envelope volume
    // (preguicas/coalas/castores); round 38 continues "média"
    // (score 2) by largest remaining envelope length
    // (texugos/tatus/porcos_espinhos); round 39 continues "média"
    // (score 2) on the same terms (lebres/marmotas/mangustos); round
    // 40 continues "média" (score 2) on the same terms
    // (coelhos/hiraxes/furoes); round 41 continues "média" (score 2)
    // on the same terms (suricatos/camaleoes/esquilos); round 42 closes
    // "média" (score 2) with toupeiras/escincos/ouricos; round 43 opens
    // "baixa" (score 1) with ocapis/cangurus/gorilas; round 44 continues
    // "baixa" with chimpanzes/babuinos (score 1) and pitons (score 0);
    // round 45 continues "baixa" (score 0) with macacos/jiboias/lemures;
    // round 46 continues it with viboras/cobras_nao_peconhentas/najas;
    // round 47 continues it with jabutis/tartarugas_semiaquaticas/
    // cecilias, the largest remaining envelopes; round 48 continues it
    // with chinchilas/porquinhos_da_india/agamas, same terms; round 49
    // continues it with ratos/morcegos/sapos, same terms; round 50
    // continues it with hamsters/lagartixas/ras (largest remaining
    // envelope volumes); round 51 continues it with
    // gerbos/salamandras/camundongos, same terms; round 52 continues
    // it with escorpioes/aranhas/pererecas, same terms; round 53
    // continues it with bichos-pau/musaranhos/borboletas, same terms;
    // round 54 continues it with louva-a-deus/mariposas/
    // caracois-terrestres, same terms; round 55 continues it with
    // gafanhotos/centopeias/lesmas, same terms; round 56 continues it
    // with piolhos-de-cobra/besouros/minhocas, same terms; round 57
    // continues it with formigas/abelhas/vespas, same terms; round 58
    // closes the catalogue with cupins/grilos/baratas, the last three
    // blocagem groups (162/162 own models, 0 blocagem).
    const expectedPriority: Record<string, string> = {
      garcas: "média",
      ursos_negros: "média",
      tamanduas: "média",
      crocodilianos: "média",
      jaguares: "média",
      leopardos: "média",
      pumas: "média",
      hienas: "média",
      javalis: "média",
      pandas: "média",
      guepardos: "média",
      porcos: "média",
      lobos: "média",
      "porcos-formigueiros": "média",
      capivaras: "média",
      iguanas: "média",
      varanos: "média",
      teius: "média",
      vombates: "média",
      pangolins: "média",
      lontras: "média",
      chacais: "média",
      raposas: "média",
      preguicas: "média",
      coalas: "média",
      castores: "média",
      texugos: "média",
      tatus: "média",
      porcos_espinhos: "média",
      lebres: "média",
      marmotas: "média",
      mangustos: "média",
      coelhos: "média",
      hiraxes: "média",
      furoes: "média",
      suricatos: "média",
      camaleoes: "média",
      esquilos: "média",
      toupeiras: "média",
      escincos: "média",
      ouricos: "média",
      ocapis: "baixa",
      cangurus: "baixa",
      gorilas: "baixa",
      chimpanzes: "baixa",
      babuinos: "baixa",
      pitons: "baixa",
      macacos: "baixa",
      jiboias: "baixa",
      lemures: "baixa",
      viboras: "baixa",
      cobras_nao_peconhentas: "baixa",
      najas: "baixa",
      jabutis: "baixa",
      tartarugas_semiaquaticas: "baixa",
      cecilias: "baixa",
      chinchilas: "baixa",
      porquinhos_da_india: "baixa",
      agamas: "baixa",
      ratos: "baixa",
      morcegos: "baixa",
      sapos: "baixa",
      hamsters: "baixa",
      lagartixas: "baixa",
      ras: "baixa",
      gerbos: "baixa",
      salamandras: "baixa",
      camundongos: "baixa",
      escorpioes: "baixa",
      aranhas: "baixa",
      pererecas: "baixa",
      "bichos-pau": "baixa",
      musaranhos: "baixa",
      borboletas: "baixa",
      "louva-a-deus": "baixa",
      mariposas: "baixa",
      "caracois-terrestres": "baixa",
      gafanhotos: "baixa",
      centopeias: "baixa",
      lesmas: "baixa",
      "piolhos-de-cobra": "baixa",
      besouros: "baixa",
      minhocas: "baixa",
      formigas: "baixa",
      abelhas: "baixa",
      vespas: "baixa",
      cupins: "baixa",
      grilos: "baixa",
      baratas: "baixa",
    }
    for (const [key, round] of Object.entries(expectedRound)) {
      const status = animalModelingStatusFor(byKey.get(key)!)
      expect(status.status, key).toBe(
        ANIMAL_DEFINITIVE_MODEL_KEYS.includes(key)
          ? "modelagem-definitiva"
          : "modelo-proprio",
      )
      if (ANIMAL_DEFINITIVE_MODEL_KEYS.includes(key)) {
        expect(status.definitiveRound, key).toBe(
          ["camelos", "hipopotamos", "girafas"].includes(key)
            ? 59
            : ["bisoes", "bufalos", "iaques"].includes(key)
              ? 60
              : ["alces", "bovinos", "tapires"].includes(key)
                ? 61
                : ["renas", "cervos", "pavoes"].includes(key)
                  ? 62
                  : ["elefantes", "rinocerontes", "cavalos"].includes(key)
                    ? 63
                    : ["cisnes", "perus", "abutres"].includes(key)
                      ? 64
                      : ["zebras", "asnos", "aguias"].includes(key)
                        ? 65
                        : ["gansos", "cormoroes", "pinguins"].includes(key)
                          ? 66
                          : ["faisoes", "araras", "tucanos"].includes(key)
                            ? 67
                            : ["galinhas", "kiwis", "patos"].includes(key)
                              ? 68
                              : ["falcoes_pequenos", "cacatuas", "corvos"].includes(key)
                                ? 69
                                : ["papagaios", "turacos", "gralhas"].includes(key)
                                  ? 70
                                  : ["marrecos", "perdizes", "pombos"].includes(key)
                                    ? 71
                                    : ["cucos", "corujas_pequenas", "rolinhas"].includes(key)
                                      ? 72
                                      : ["pica_paus", "poupas", "codornas"].includes(key)
                                        ? 73
                                        : ["martins_pescadores", "periquitos", "andorinhoes"].includes(key)
                                          ? 74
                                          : ["cotovias", "andorinhas", "pardais"].includes(key)
                                            ? 75
                                            : ["tentilhoes", "canarios", "pintassilgos"].includes(key)
                                              ? 76
                                              : ["beija_flores", "garcas", "ursos_negros"].includes(key)
                                                ? 77
                                                : ["tamanduas", "crocodilianos", "jaguares"].includes(key)
                                                  ? 78
                                                  : ["leopardos", "pumas", "hienas"].includes(key)
                                                    ? 79
                                                    : ["javalis", "pandas", "guepardos"].includes(key)
                                                      ? 80
                                                      : ["porcos", "lobos", "porcos-formigueiros"].includes(key)
                                                        ? 81
                                                        : ["capivaras", "iguanas", "varanos"].includes(key)
                                                          ? 82
                                                          : ["teius", "vombates", "pangolins"].includes(key)
                                                            ? 83
                                                            : ["lontras", "chacais", "raposas"].includes(key)
                                                              ? 84
                                                              : ["preguicas", "coalas", "castores"].includes(key)
                                                                ? 85
                                                                : ["texugos", "tatus", "porcos_espinhos"].includes(key)
                                                                  ? 86
                                                                  : ["lebres", "marmotas", "mangustos"].includes(key)
                                                                    ? 87
                                                                    : ["coelhos", "hiraxes", "furoes"].includes(key)
                                                                      ? 88
                                                                      : ["suricatos", "camaleoes", "esquilos"].includes(key)
                                                                        ? 89
                                                                        : ["toupeiras", "escincos", "ouricos"].includes(key)
                                                                          ? 90
                                                                          : ["gnus", "avestruzes", "ovelhas"].includes(key)
                                                                            ? 91
                                                                            : ["kudu", "emas", "cabras"].includes(key)
                                                                              ? 92
                                                                              : ["pelicanos", "grous", "casuares"].includes(key)
                                                                                ? 93
                                                                                : ["leoes", "tigres", "ursos_pardos"].includes(key)
                                                                                  ? 94
                                                                                  : ["cegonhas", "flamingos", "gazelas"].includes(key)
                                                                                    ? 95
                                                                                    : ["orix", "ibex", "impala"].includes(key)
                                                                                      ? 96
                                                                                      : ["ocapis", "cangurus", "gorilas"].includes(key)
                                                                                        ? 97
                                                                                        : ["chimpanzes", "babuinos", "pitons"].includes(key)
                                                                                          ? 98
                                                                                          : ["macacos", "jiboias", "lemures"].includes(key)
                                                                                            ? 99
                                                                                            : ["viboras", "cobras_nao_peconhentas", "najas"].includes(key)
                                                                                              ? 100
                                                                                              : ["jabutis", "tartarugas_semiaquaticas", "cecilias"].includes(key)
                                                                                                ? 101
                                                                                                : ["chinchilas", "porquinhos_da_india", "agamas"].includes(key)
                                                                                                  ? 102
                                                                                                  : ["ratos", "morcegos", "sapos"].includes(key)
                                                                                                    ? 103
                                                                                                    : ["hamsters", "lagartixas", "ras"].includes(key)
                                                                                                                                              ? 104
                                                                                                                                              : ["gerbos", "salamandras", "camundongos"].includes(key)
                                                                                                                                                ? 105
                                                                                                                                                : ["escorpioes", "aranhas", "pererecas"].includes(key)
                                                                                                                                                  ? 106
                                                                                                                                                  : ["formigas", "abelhas", "vespas"].includes(key)
                                                                                    ? 111
                                                                                    : ["piolhos-de-cobra", "besouros", "minhocas"].includes(key)
                                                                                      ? 110
                                                                                    : ["gafanhotos", "centopeias", "lesmas"].includes(key)
                                                                                      ? 109
                                                                                    : ["louva-a-deus", "mariposas", "caracois-terrestres"].includes(key)
                                                                                      ? 108
                                                                                      : ["cupins", "grilos", "baratas"].includes(key)
                                                                                        ? 112
                                                                                        : 107,
        )
      }
      expect(status.round, key).toBe(round)
      expect(status.catalogPriority, key).toBe(expectedPriority[key] ?? "alta")
      expect(status.features.length, key).toBeGreaterThanOrEqual(3)
      expect(status.silhouetteClass, key).toBe(silhouetteClassFor(byKey.get(key)!))
    }
    // Round 58 closed the catalogue at own models v1; rounds 59-62
    // move the catalogue-priority batches (score 6, largest envelopes)
    // to definitive modelling: camelos, hipopotamos and girafas, then
    // bisoes, bufalos and iaques, then alces, bovinos and tapires,
    // then renas, cervos and pavoes; round 63 takes the three largest
    // remaining envelopes: elefantes, rinocerontes and cavalos; round
    // 64 takes the next catalogue-priority birds: cisnes, perus and
    // abutres; round 65 takes the largest remaining score-4 envelopes:
    // zebras, asnos and aguias; round 66 takes the next
    // catalogue-priority water birds: gansos, cormoroes and pinguins;
    // round 67 takes the largest remaining score-4 envelopes: faisoes,
    // araras and tucanos; round 68 takes galinhas, kiwis and patos;
    // round 69 takes the next score-4 birds: falcoes_pequenos,
    // cacatuas and corvos; round 70 takes papagaios, turacos and
    // gralhas; round 71 takes marrecos, perdizes and pombos; round
    // 72 takes cucos, corujas_pequenas and rolinhas; round 73 takes
    // pica_paus, poupas and codornas; round 74 takes
    // martins_pescadores, periquitos and andorinhoes; round 75 takes
    // cotovias, andorinhas and pardais; round 76 takes tentilhoes,
    // canarios and pintassilgos; round 77 takes beija_flores, garcas
    // and ursos_negros; round 78 takes tamanduas, crocodilianos and
    // jaguares; round 79 takes leopardos, pumas and hienas; round
    // 80 takes javalis, pandas and guepardos; round 81 takes
    // porcos, lobos and porcos-formigueiros; round 82 takes
    // capivaras, iguanas and varanos; round 83 takes teius, vombates
    // and pangolins; round 84 takes lontras, chacais and raposas;
    // round 85 takes preguicas, coalas and castores; round 86 takes
    // texugos, tatus and porcos_espinhos; round 87 takes lebres,
    // marmotas and mangustos; round 88 takes coelhos, hiraxes and
    // furoes; round 89 takes suricatos, camaleoes and esquilos;
    // round 90 takes toupeiras, escincos and ouricos;
    // round 91 takes gnus, avestruzes and ovelhas; round 92 takes
    // kudu, emas and cabras; round 93 takes pelicanos, grous and
    // casuares; round 94 takes leoes, tigres and ursos_pardos;
    // round 95 takes cegonhas, flamingos and gazelas; round 96
    // takes orix, ibex and impala; round 97 takes ocapis, cangurus
    // and gorilas; round 98 takes chimpanzes, babuinos and pitons;
    // round 99 takes macacos, jiboias and lemures; round 100 takes
    // viboras, cobras_nao_peconhentas and najas; round 101 takes
    // jabutis, tartarugas_semiaquaticas and cecilias; round 102
    // takes chinchilas, porquinhos_da_india and agamas; round 103
    // takes ratos, morcegos and sapos; round 104 takes hamsters,
    // lagartixas and ras; round 105 takes gerbos, salamandras and
    // camundongos; round 106 takes escorpioes, aranhas and
    // pererecas; round 107 takes bichos-pau, musaranhos and
    // borboletas; round 108 takes louva-a-deus, mariposas and
    // caracois-terrestres; round 109 takes gafanhotos, centopeias
    // and lesmas; round 110 takes piolhos-de-cobra, besouros and
    // minhocas; round 111 takes formigas, abelhas and vespas;
    // round 112 takes cupins, grilos and baratas, closing 162/162.
    expect([...ANIMAL_DEFINITIVE_MODEL_KEYS].sort()).toEqual([
      "abelhas",
      "abutres",
      "agamas",
      "aguias",
      "alces",
      "andorinhas",
      "andorinhoes",
      "aranhas",
      "araras",
      "asnos",
      "avestruzes",
      "babuinos",
      "baratas",
      "beija_flores",
      "besouros",
      "bichos-pau",
      "bisoes",
      "borboletas",
      "bovinos",
      "bufalos",
      "cabras",
      "cacatuas",
      "camaleoes",
      "camelos",
      "camundongos",
      "canarios",
      "cangurus",
      "capivaras",
      "caracois-terrestres",
      "castores",
      "casuares",
      "cavalos",
      "cecilias",
      "cegonhas",
      "centopeias",
      "cervos",
      "chacais",
      "chimpanzes",
      "chinchilas",
      "cisnes",
      "coalas",
      "cobras_nao_peconhentas",
      "codornas",
      "coelhos",
      "cormoroes",
      "corujas_pequenas",
      "corvos",
      "cotovias",
      "crocodilianos",
      "cucos",
      "cupins",
      "elefantes",
      "emas",
      "escincos",
      "escorpioes",
      "esquilos",
      "faisoes",
      "falcoes_pequenos",
      "flamingos",
      "formigas",
      "furoes",
      "gafanhotos",
      "galinhas",
      "gansos",
      "garcas",
      "gazelas",
      "gerbos",
      "girafas",
      "gnus",
      "gorilas",
      "gralhas",
      "grilos",
      "grous",
      "guepardos",
      "hamsters",
      "hienas",
      "hipopotamos",
      "hiraxes",
      "iaques",
      "ibex",
      "iguanas",
      "impala",
      "jabutis",
      "jaguares",
      "javalis",
      "jiboias",
      "kiwis",
      "kudu",
      "lagartixas",
      "lebres",
      "lemures",
      "leoes",
      "leopardos",
      "lesmas",
      "lobos",
      "lontras",
      "louva-a-deus",
      "macacos",
      "mangustos",
      "mariposas",
      "marmotas",
      "marrecos",
      "martins_pescadores",
      "minhocas",
      "morcegos",
      "musaranhos",
      "najas",
      "ocapis",
      "orix",
      "ouricos",
      "ovelhas",
      "pandas",
      "pangolins",
      "papagaios",
      "pardais",
      "patos",
      "pavoes",
      "pelicanos",
      "perdizes",
      "pererecas",
      "periquitos",
      "perus",
      "pica_paus",
      "pinguins",
      "pintassilgos",
      "piolhos-de-cobra",
      "pitons",
      "pombos",
      "porcos",
      "porcos-formigueiros",
      "porcos_espinhos",
      "porquinhos_da_india",
      "poupas",
      "preguicas",
      "pumas",
      "raposas",
      "ras",
      "ratos",
      "renas",
      "rinocerontes",
      "rolinhas",
      "salamandras",
      "sapos",
      "suricatos",
      "tamanduas",
      "tapires",
      "tartarugas_semiaquaticas",
      "tatus",
      "teius",
      "tentilhoes",
      "texugos",
      "tigres",
      "toupeiras",
      "tucanos",
      "turacos",
      "ursos_negros",
      "ursos_pardos",
      "varanos",
      "vespas",
      "viboras",
      "vombates",
      "zebras",
    ])
    for (const placement of byKey.values()) {
      expect(animalModelingStatusFor(placement).status).toBe(
        ANIMAL_DEFINITIVE_MODEL_KEYS.includes(placement.animalKey)
          ? "modelagem-definitiva"
          : "modelo-proprio",
      )
    }
  })

  it("keeps the modelled groups' quantities and coats", () => {
    const byKey = new Map<string, typeof animalPlacements>()
    for (const placement of animalPlacements) {
      const group = byKey.get(placement.animalKey) ?? []
      group.push(placement)
      byKey.set(placement.animalKey, group)
    }
    expect(byKey.get("hipopotamos")).toHaveLength(2)
    expect(byKey.get("camelos")).toHaveLength(2)
    expect(byKey.get("tapires")).toHaveLength(2)
    // Elefantes, rinocerontes, cavalos, zebras and asnos are not
    // clean/birds: one pair.
    expect(byKey.get("elefantes")).toHaveLength(2)
    expect(byKey.get("rinocerontes")).toHaveLength(2)
    expect(byKey.get("cavalos")).toHaveLength(2)
    expect(byKey.get("zebras")).toHaveLength(2)
    expect(byKey.get("asnos")).toHaveLength(2)
    // Lions, tigers and brown bears are not clean/birds: one pair.
    expect(byKey.get("leoes")).toHaveLength(2)
    expect(byKey.get("tigres")).toHaveLength(2)
    expect(byKey.get("ursos_pardos")).toHaveLength(2)
    // Peacocks, swans, turkeys, vultures, eagles, cormorants, geese,
    // macaws, pheasants, penguins, toucans, ducks, hens, kiwis, small
    // falcons, cockatoos and ravens are birds:
    // seven pairs each;
    // giraffes, bison, moose, cattle, buffalo, yaks, reindeer and deer
    // are clean: seven pairs.
    expect(byKey.get("pavoes")).toHaveLength(14)
    expect(byKey.get("cisnes")).toHaveLength(14)
    expect(byKey.get("perus")).toHaveLength(14)
    expect(byKey.get("girafas")).toHaveLength(14)
    expect(byKey.get("bisoes")).toHaveLength(14)
    expect(byKey.get("abutres")).toHaveLength(14)
    expect(byKey.get("alces")).toHaveLength(14)
    expect(byKey.get("bovinos")).toHaveLength(14)
    expect(byKey.get("bufalos")).toHaveLength(14)
    expect(byKey.get("iaques")).toHaveLength(14)
    expect(byKey.get("renas")).toHaveLength(14)
    expect(byKey.get("cervos")).toHaveLength(14)
    expect(byKey.get("aguias")).toHaveLength(14)
    expect(byKey.get("cormoroes")).toHaveLength(14)
    expect(byKey.get("gansos")).toHaveLength(14)
    expect(byKey.get("araras")).toHaveLength(14)
    expect(byKey.get("faisoes")).toHaveLength(14)
    expect(byKey.get("pinguins")).toHaveLength(14)
    expect(byKey.get("tucanos")).toHaveLength(14)
    expect(byKey.get("patos")).toHaveLength(14)
    expect(byKey.get("galinhas")).toHaveLength(14)
    expect(byKey.get("kiwis")).toHaveLength(14)
    expect(byKey.get("falcoes_pequenos")).toHaveLength(14)
    expect(byKey.get("cacatuas")).toHaveLength(14)
    expect(byKey.get("corvos")).toHaveLength(14)
    expect(byKey.get("papagaios")).toHaveLength(14)
    expect(byKey.get("turacos")).toHaveLength(14)
    expect(byKey.get("gralhas")).toHaveLength(14)
    expect(byKey.get("marrecos")).toHaveLength(14)
    expect(byKey.get("perdizes")).toHaveLength(14)
    expect(byKey.get("pombos")).toHaveLength(14)
    expect(byKey.get("cucos")).toHaveLength(14)
    expect(byKey.get("corujas_pequenas")).toHaveLength(14)
    expect(byKey.get("rolinhas")).toHaveLength(14)
    // Gnus and sheep are clean, ostriches are birds: seven pairs each.
    expect(byKey.get("gnus")).toHaveLength(14)
    expect(byKey.get("avestruzes")).toHaveLength(14)
    expect(byKey.get("ovelhas")).toHaveLength(14)
    // Kudu and goats are clean, rheas are birds: seven pairs each.
    expect(byKey.get("kudu")).toHaveLength(14)
    expect(byKey.get("emas")).toHaveLength(14)
    expect(byKey.get("cabras")).toHaveLength(14)
    const peacock = byKey.get("pavoes")![0]
    expect(animalCoatFor(peacock).pattern).toBe("manchas")
    // Mute swan: plain white coat; turkey: quiet mottling.
    expect(animalCoatFor(byKey.get("cisnes")![0]).pattern).toBe("liso")
    expect(animalCoatFor(byKey.get("cisnes")![0]).hsl[2]).toBeGreaterThan(0.7)
    expect(animalCoatFor(byKey.get("perus")![0]).pattern).toBe("manchas")
    // Giraffe patchwork; bison cape and vulture countershading stay sober.
    expect(animalCoatFor(byKey.get("girafas")![0]).pattern).toBe("malhas")
    expect(animalCoatFor(byKey.get("bisoes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("abutres")![0]).pattern).toBe("dorso")
    // Moose/buffalo countershading; domestic cattle quiet mottling.
    expect(animalCoatFor(byKey.get("alces")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("bovinos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("bufalos")![0]).pattern).toBe("dorso")
    // Yak/reindeer/deer countershading stays sober.
    expect(animalCoatFor(byKey.get("iaques")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("renas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("cervos")![0]).pattern).toBe("dorso")
    // Eagle/cormorant countershading; goose quiet barring.
    expect(animalCoatFor(byKey.get("aguias")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("cormoroes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("gansos")![0]).pattern).toBe("manchas")
    // Macaw/penguin countershading; pheasant quiet barring.
    expect(animalCoatFor(byKey.get("araras")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("faisoes")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pinguins")![0]).pattern).toBe("dorso")
    // Toucan countershading; duck/hen quiet mottling.
    expect(animalCoatFor(byKey.get("tucanos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("patos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("galinhas")![0]).pattern).toBe("manchas")
    // Grey countershading for elefantes/rinocerontes; bay cavalos.
    expect(animalCoatFor(byKey.get("elefantes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("rinocerontes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("cavalos")![0]).pattern).toBe("dorso")
    // Zebra stripes are the strongest pattern in the catalogue; grey
    // donkey countershading; kiwi hair-like plumage as quiet mottling.
    expect(animalCoatFor(byKey.get("zebras")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("zebras")![0]).strength).toBe(0.55)
    expect(animalCoatFor(byKey.get("asnos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("kiwis")![0]).pattern).toBe("manchas")
    // Slate falcon barred underparts; white cockatoo and near-black
    // raven plain.
    expect(animalCoatFor(byKey.get("falcoes_pequenos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("cacatuas")![0]).pattern).toBe("liso")
    expect(animalCoatFor(byKey.get("cacatuas")![0]).hsl[2]).toBeGreaterThan(0.7)
    expect(animalCoatFor(byKey.get("corvos")![0]).pattern).toBe("liso")
    expect(animalCoatFor(byKey.get("corvos")![0]).hsl[2]).toBeLessThan(0.3)
    // Sober green parrot and green-blue turaco, countershaded;
    // near-black jackdaw, grey nape through shade.
    expect(animalCoatFor(byKey.get("papagaios")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("turacos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("gralhas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("gralhas")![0]).hsl[2]).toBeLessThan(0.35)
    // Teal/partridge quiet mottling; blue-grey pigeon countershading.
    expect(animalCoatFor(byKey.get("marrecos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("perdizes")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pombos")![0]).pattern).toBe("dorso")
    // Cuckoo barred underparts as striping; small owl and dove quiet
    // mottling.
    expect(animalCoatFor(byKey.get("cucos")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("corujas_pequenas")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("rolinhas")![0]).pattern).toBe("manchas")
    // Wildebeest vertical striping; dark ostrich countershading; pale
    // sheep wool with quiet mottling.
    expect(animalCoatFor(byKey.get("gnus")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("avestruzes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("avestruzes")![0]).hsl[2]).toBeLessThan(0.35)
    expect(animalCoatFor(byKey.get("ovelhas")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("ovelhas")![0]).hsl[2]).toBeGreaterThan(0.65)
    // Kudu vertical striping; rhea countershading; goat quiet mottling.
    expect(animalCoatFor(byKey.get("kudu")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("emas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("cabras")![0]).pattern).toBe("manchas")
    // Lion countershading (mane through shade), tiger stripes, bear
    // countershading stay sober.
    expect(animalCoatFor(byKey.get("leoes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("tigres")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("ursos_pardos")![0]).pattern).toBe("dorso")
    // Oryx/ibex are clean and flamingos are birds: seven pairs each.
    expect(byKey.get("orix")).toHaveLength(14)
    expect(byKey.get("ibex")).toHaveLength(14)
    expect(byKey.get("flamingos")).toHaveLength(14)
    expect(animalCoatFor(byKey.get("orix")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("ibex")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("flamingos")![0]).pattern).toBe("dorso")
    // Round 25 birds are seven pairs each; barred/mottled coats stay sober.
    expect(byKey.get("pica_paus")).toHaveLength(14)
    expect(byKey.get("poupas")).toHaveLength(14)
    expect(byKey.get("codornas")).toHaveLength(14)
    expect(animalCoatFor(byKey.get("pica_paus")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("poupas")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("codornas")![0]).pattern).toBe("manchas")
    // Round 26 birds are seven pairs each; teal/green/sooty coats sober.
    expect(byKey.get("martins_pescadores")).toHaveLength(14)
    expect(byKey.get("periquitos")).toHaveLength(14)
    expect(byKey.get("andorinhoes")).toHaveLength(14)
    expect(animalCoatFor(byKey.get("martins_pescadores")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("periquitos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("andorinhoes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("andorinhoes")![0]).hsl[2]).toBeLessThan(0.35)
    // Round 27 birds are seven pairs each; streaked/dark/brown coats sober.
    expect(byKey.get("cotovias")).toHaveLength(14)
    expect(byKey.get("andorinhas")).toHaveLength(14)
    expect(byKey.get("pardais")).toHaveLength(14)
    expect(animalCoatFor(byKey.get("cotovias")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("andorinhas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("andorinhas")![0]).hsl[2]).toBeLessThan(0.35)
    expect(animalCoatFor(byKey.get("pardais")![0]).pattern).toBe("manchas")
    // Round 28 birds are seven pairs each; pink-brown/yellow/warm coats sober.
    expect(byKey.get("tentilhoes")).toHaveLength(14)
    expect(byKey.get("canarios")).toHaveLength(14)
    expect(byKey.get("pintassilgos")).toHaveLength(14)
    expect(animalCoatFor(byKey.get("tentilhoes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("canarios")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pintassilgos")![0]).pattern).toBe("dorso")
    // Round 29: beija_flores/garcas are seven pairs, ursos_negros one
    // pair; emerald/grey-blue/near-black coats sober.
    expect(byKey.get("beija_flores")).toHaveLength(14)
    expect(byKey.get("garcas")).toHaveLength(14)
    expect(byKey.get("ursos_negros")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("beija_flores")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("garcas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("ursos_negros")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("ursos_negros")![0]).hsl[2]).toBeLessThan(0.3)
    // Round 30: all one pair; anteater countershaded, crocodilian and
    // jaguar rosettes/mottling through manchas.
    expect(byKey.get("tamanduas")).toHaveLength(2)
    expect(byKey.get("crocodilianos")).toHaveLength(2)
    expect(byKey.get("jaguares")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("tamanduas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("crocodilianos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("jaguares")![0]).pattern).toBe("manchas")
    // Round 31: all one pair; leopard rosettes and hyena spots through
    // manchas, plain puma countershaded.
    expect(byKey.get("leopardos")).toHaveLength(2)
    expect(byKey.get("pumas")).toHaveLength(2)
    expect(byKey.get("hienas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("leopardos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pumas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("hienas")![0]).pattern).toBe("manchas")
    // Round 32: all one pair; coarse boar mottling, panda black-and-
    // white malhas and cheetah solid spots through manchas.
    expect(byKey.get("javalis")).toHaveLength(2)
    expect(byKey.get("pandas")).toHaveLength(2)
    expect(byKey.get("guepardos")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("javalis")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pandas")![0]).pattern).toBe("malhas")
    expect(animalCoatFor(byKey.get("guepardos")![0]).pattern).toBe("manchas")
    // Round 33: all one pair; pig/aardvark quiet mottling, wolf saddle
    // through countershading.
    expect(byKey.get("porcos")).toHaveLength(2)
    expect(byKey.get("lobos")).toHaveLength(2)
    expect(byKey.get("porcos-formigueiros")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("porcos")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("lobos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("porcos-formigueiros")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("capivaras")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("iguanas")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("varanos")![0]).pattern).toBe("manchas")
    // Round 35: all one pair; tegu pale bands as listras, wombat
    // countershading, pangolin scale mottling.
    expect(byKey.get("teius")).toHaveLength(2)
    expect(byKey.get("vombates")).toHaveLength(2)
    expect(byKey.get("pangolins")).toHaveLength(2)
    expect(byKey.get("lontras")).toHaveLength(2)
    expect(byKey.get("chacais")).toHaveLength(2)
    expect(byKey.get("raposas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("teius")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("vombates")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("pangolins")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("lontras")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("chacais")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("raposas")![0]).pattern).toBe("dorso")
    expect(byKey.get("preguicas")).toHaveLength(2)
    expect(byKey.get("coalas")).toHaveLength(2)
    expect(byKey.get("castores")).toHaveLength(2)
    expect(byKey.get("texugos")).toHaveLength(2)
    expect(byKey.get("tatus")).toHaveLength(2)
    expect(byKey.get("porcos_espinhos")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("preguicas")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("coalas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("castores")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("texugos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("tatus")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("porcos_espinhos")![0]).pattern).toBe("manchas")
    expect(byKey.get("lebres")).toHaveLength(2)
    expect(byKey.get("marmotas")).toHaveLength(2)
    expect(byKey.get("mangustos")).toHaveLength(2)
    expect(byKey.get("coelhos")).toHaveLength(2)
    expect(byKey.get("hiraxes")).toHaveLength(2)
    expect(byKey.get("furoes")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("lebres")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("marmotas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("mangustos")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("coelhos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("hiraxes")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("furoes")![0]).pattern).toBe("dorso")
    expect(byKey.get("suricatos")).toHaveLength(2)
    expect(byKey.get("camaleoes")).toHaveLength(2)
    expect(byKey.get("esquilos")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("suricatos")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("camaleoes")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("esquilos")![0]).pattern).toBe("dorso")
    // Round 42: all one pair; near-black mole countershaded, skink
    // longitudinal listras, hedgehog mottling under the spines.
    expect(byKey.get("toupeiras")).toHaveLength(2)
    expect(byKey.get("escincos")).toHaveLength(2)
    expect(byKey.get("ouricos")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("toupeiras")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("toupeiras")![0]).hsl[2]).toBeLessThan(0.35)
    expect(animalCoatFor(byKey.get("escincos")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("ouricos")![0]).pattern).toBe("manchas")
    // Round 43: ocapis seven pairs (clean), cangurus/gorilas one pair;
    // all countershaded; okapi stripes are modelled geometry.
    expect(byKey.get("ocapis")).toHaveLength(14)
    expect(byKey.get("cangurus")).toHaveLength(2)
    expect(byKey.get("gorilas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("ocapis")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("cangurus")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("gorilas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("gorilas")![0]).hsl[2]).toBeLessThan(0.35)
    // Round 44: all one pair; near-black chimpanzee countershaded,
    // olive baboon countershaded, python blotches as strong manchas.
    expect(byKey.get("chimpanzes")).toHaveLength(2)
    expect(byKey.get("babuinos")).toHaveLength(2)
    expect(byKey.get("pitons")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("chimpanzes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("chimpanzes")![0]).hsl[2]).toBeLessThan(0.35)
    expect(animalCoatFor(byKey.get("babuinos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("pitons")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pitons")![0]).strength).toBeGreaterThan(0.3)
    // Round 45: all one pair; monkey/lemur countershaded, boa saddle
    // manchas just under the python.
    expect(byKey.get("macacos")).toHaveLength(2)
    expect(byKey.get("jiboias")).toHaveLength(2)
    expect(byKey.get("lemures")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("macacos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("lemures")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("jiboias")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("jiboias")![0]).strength).toBeGreaterThan(0.3)
    // Round 46: all one pair; viper/harmless-snake listras, cobra dorso.
    expect(byKey.get("viboras")).toHaveLength(2)
    expect(byKey.get("cobras_nao_peconhentas")).toHaveLength(2)
    expect(byKey.get("najas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("viboras")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("cobras_nao_peconhentas")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("najas")![0]).pattern).toBe("dorso")
    // Round 47: all one pair; tortoise scute manchas, aquatic turtle
    // dorso, caecilian annuli listras.
    expect(byKey.get("jabutis")).toHaveLength(2)
    expect(byKey.get("tartarugas_semiaquaticas")).toHaveLength(2)
    expect(byKey.get("cecilias")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("jabutis")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("tartarugas_semiaquaticas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("cecilias")![0]).pattern).toBe("listras")
    // Round 48: all one pair; chinchilla dorso, guinea-pig malhas,
    // agama manchas.
    expect(byKey.get("chinchilas")).toHaveLength(2)
    expect(byKey.get("porquinhos_da_india")).toHaveLength(2)
    expect(byKey.get("agamas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("chinchilas")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("porquinhos_da_india")![0]).pattern).toBe("malhas")
    expect(animalCoatFor(byKey.get("agamas")![0]).pattern).toBe("manchas")
    // Round 49: all one pair; rat/bat dorso, toad manchas.
    expect(byKey.get("ratos")).toHaveLength(2)
    expect(byKey.get("morcegos")).toHaveLength(2)
    expect(byKey.get("sapos")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("ratos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("morcegos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("sapos")![0]).pattern).toBe("manchas")
    // Round 50: all one pair; hamster malhas, gecko manchas, frog dorso.
    expect(byKey.get("hamsters")).toHaveLength(2)
    expect(byKey.get("lagartixas")).toHaveLength(2)
    expect(byKey.get("ras")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("hamsters")![0]).pattern).toBe("malhas")
    expect(animalCoatFor(byKey.get("lagartixas")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("ras")![0]).pattern).toBe("dorso")
    // Round 51: all one pair; gerbil/mouse dorso, salamander manchas.
    expect(byKey.get("gerbos")).toHaveLength(2)
    expect(byKey.get("salamandras")).toHaveLength(2)
    expect(byKey.get("camundongos")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("gerbos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("salamandras")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("camundongos")![0]).pattern).toBe("dorso")
    // Round 52: all one pair; scorpion/tree-frog dorso, spider manchas.
    expect(byKey.get("escorpioes")).toHaveLength(2)
    expect(byKey.get("aranhas")).toHaveLength(2)
    expect(byKey.get("pererecas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("escorpioes")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("aranhas")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pererecas")![0]).pattern).toBe("dorso")
    // Round 53: all one pair; stick insect listras, shrew dorso,
    // butterfly manchas.
    expect(byKey.get("bichos-pau")).toHaveLength(2)
    expect(byKey.get("musaranhos")).toHaveLength(2)
    expect(byKey.get("borboletas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("bichos-pau")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("musaranhos")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("borboletas")![0]).pattern).toBe("manchas")
    // Round 54: all one pair; mantis dorso, moth manchas, snail listras.
    expect(byKey.get("louva-a-deus")).toHaveLength(2)
    expect(byKey.get("mariposas")).toHaveLength(2)
    expect(byKey.get("caracois-terrestres")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("louva-a-deus")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("mariposas")![0]).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("caracois-terrestres")![0]).pattern).toBe("listras")
    // Round 55: all one pair; grasshopper/centipede listras, slug manchas.
    expect(byKey.get("gafanhotos")).toHaveLength(2)
    expect(byKey.get("centopeias")).toHaveLength(2)
    expect(byKey.get("lesmas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("gafanhotos")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("centopeias")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("lesmas")![0]).pattern).toBe("manchas")
    // Round 56: all one pair; millipede/earthworm listras, beetle dorso.
    expect(byKey.get("piolhos-de-cobra")).toHaveLength(2)
    expect(byKey.get("besouros")).toHaveLength(2)
    expect(byKey.get("minhocas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("piolhos-de-cobra")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("besouros")![0]).pattern).toBe("dorso")
    expect(animalCoatFor(byKey.get("minhocas")![0]).pattern).toBe("listras")
    // Round 57: all one pair; ant/bee/wasp abdomen bands as listras.
    expect(byKey.get("formigas")).toHaveLength(2)
    expect(byKey.get("abelhas")).toHaveLength(2)
    expect(byKey.get("vespas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("formigas")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("abelhas")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("vespas")![0]).pattern).toBe("listras")
    // Round 58: all one pair; termite/cricket segment bands as listras,
    // cockroach countershaded (dorso) under the pronotum shield.
    expect(byKey.get("cupins")).toHaveLength(2)
    expect(byKey.get("grilos")).toHaveLength(2)
    expect(byKey.get("baratas")).toHaveLength(2)
    expect(animalCoatFor(byKey.get("cupins")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("grilos")![0]).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("baratas")![0]).pattern).toBe("dorso")
  })
})

describe("blockout for all 162 groups at final dimensions (owner plan)", () => {
  it("exports one dimensions row per group, summing to 1,092 units", () => {
    expect(ANIMAL_BLOCKOUT_DIMENSIONS).toHaveLength(162)
    expect(new Set(ANIMAL_BLOCKOUT_DIMENSIONS.map(row => row.animalKey)).size).toBe(162)
    expect(
      ANIMAL_BLOCKOUT_DIMENSIONS.reduce((sum, row) => sum + row.quantity, 0),
    ).toBe(1092)
    // All 162 groups evolved to own models (round 58); rounds 59-112
    // moved all one hundred and sixty-two to definitive modelling;
    // none is blockout or v1.
    expect(
      ANIMAL_BLOCKOUT_DIMENSIONS.filter(row => row.modelingStatus === "modelo-proprio"),
    ).toHaveLength(0)
    expect(
      ANIMAL_BLOCKOUT_DIMENSIONS.filter(
        row => row.modelingStatus === "modelagem-definitiva",
      ).map(row => row.animalKey).sort(),
    ).toEqual([
      "abelhas",
      "abutres",
      "agamas",
      "aguias",
      "alces",
      "andorinhas",
      "andorinhoes",
      "aranhas",
      "araras",
      "asnos",
      "avestruzes",
      "babuinos",
      "baratas",
      "beija_flores",
      "besouros",
      "bichos-pau",
      "bisoes",
      "borboletas",
      "bovinos",
      "bufalos",
      "cabras",
      "cacatuas",
      "camaleoes",
      "camelos",
      "camundongos",
      "canarios",
      "cangurus",
      "capivaras",
      "caracois-terrestres",
      "castores",
      "casuares",
      "cavalos",
      "cecilias",
      "cegonhas",
      "centopeias",
      "cervos",
      "chacais",
      "chimpanzes",
      "chinchilas",
      "cisnes",
      "coalas",
      "cobras_nao_peconhentas",
      "codornas",
      "coelhos",
      "cormoroes",
      "corujas_pequenas",
      "corvos",
      "cotovias",
      "crocodilianos",
      "cucos",
      "cupins",
      "elefantes",
      "emas",
      "escincos",
      "escorpioes",
      "esquilos",
      "faisoes",
      "falcoes_pequenos",
      "flamingos",
      "formigas",
      "furoes",
      "gafanhotos",
      "galinhas",
      "gansos",
      "garcas",
      "gazelas",
      "gerbos",
      "girafas",
      "gnus",
      "gorilas",
      "gralhas",
      "grilos",
      "grous",
      "guepardos",
      "hamsters",
      "hienas",
      "hipopotamos",
      "hiraxes",
      "iaques",
      "ibex",
      "iguanas",
      "impala",
      "jabutis",
      "jaguares",
      "javalis",
      "jiboias",
      "kiwis",
      "kudu",
      "lagartixas",
      "lebres",
      "lemures",
      "leoes",
      "leopardos",
      "lesmas",
      "lobos",
      "lontras",
      "louva-a-deus",
      "macacos",
      "mangustos",
      "mariposas",
      "marmotas",
      "marrecos",
      "martins_pescadores",
      "minhocas",
      "morcegos",
      "musaranhos",
      "najas",
      "ocapis",
      "orix",
      "ouricos",
      "ovelhas",
      "pandas",
      "pangolins",
      "papagaios",
      "pardais",
      "patos",
      "pavoes",
      "pelicanos",
      "perdizes",
      "pererecas",
      "periquitos",
      "perus",
      "pica_paus",
      "pinguins",
      "pintassilgos",
      "piolhos-de-cobra",
      "pitons",
      "pombos",
      "porcos",
      "porcos-formigueiros",
      "porcos_espinhos",
      "porquinhos_da_india",
      "poupas",
      "preguicas",
      "pumas",
      "raposas",
      "ras",
      "ratos",
      "renas",
      "rinocerontes",
      "rolinhas",
      "salamandras",
      "sapos",
      "suricatos",
      "tamanduas",
      "tapires",
      "tartarugas_semiaquaticas",
      "tatus",
      "teius",
      "tentilhoes",
      "texugos",
      "tigres",
      "toupeiras",
      "tucanos",
      "turacos",
      "ursos_negros",
      "ursos_pardos",
      "varanos",
      "vespas",
      "viboras",
      "vombates",
      "zebras",
    ])
    expect(
      ANIMAL_BLOCKOUT_DIMENSIONS.filter(row => row.modelingStatus === "blocagem"),
    ).toHaveLength(0)
  })

  it("locks every group's blockout to its final envelope in metres", () => {
    const byKey = new Map<string, typeof animalPlacements>()
    for (const placement of animalPlacements) {
      const group = byKey.get(placement.animalKey) ?? []
      group.push(placement)
      byKey.set(placement.animalKey, group)
    }
    for (const row of ANIMAL_BLOCKOUT_DIMENSIONS) {
      const group = byKey.get(row.animalKey)!
      expect(group, row.animalKey).toHaveLength(row.quantity)
      for (const axis of row.dimensionsM) expect(axis, row.animalKey).toBeGreaterThan(0)
      // Every individual of the group carries the table's envelope verbatim.
      for (const placement of group) {
        expect(placement.dimensions, row.animalKey).toEqual(row.dimensionsM)
        expect(silhouetteClassFor(placement), row.animalKey).toBe(row.silhouetteClass)
      }
      expect(animalModelingStatusFor(group[0]).status, row.animalKey).toBe(
        row.modelingStatus,
      )
      // The visible geometry fills the envelope: unit-cube bounds scaled by
      // dimensionsM reproduce the final metres on every axis (within the
      // <1% sphere-tessellation tolerance), never exceeding them — so
      // definitive modelling later inherits the measure unchanged.
      const bounds = animalSilhouetteGeometry(row.silhouetteClass).boundingBox!
      const size = bounds.max.clone().sub(bounds.min).toArray()
      size.forEach((fraction, axis) => {
        expect(fraction, `${row.animalKey} axis ${axis}`).toBeGreaterThanOrEqual(0.99)
        expect(fraction, `${row.animalKey} axis ${axis}`).toBeLessThanOrEqual(1 + 1e-6)
        expect(fraction * row.dimensionsM[axis], row.animalKey).toBeCloseTo(
          row.dimensionsM[axis],
          1,
        )
      })
    }
  })
})

describe("juvenile growth during the year inside (round 4)", () => {
  const juveniles = animalPlacements.filter(isJuvenilePlacement)
  const adults = animalPlacements.filter(p => !isJuvenilePlacement(p))

  it("boards the 120 juveniles smaller and exits at the exact envelope", () => {
    expect(juveniles).toHaveLength(120)
    // Aggregate violations instead of expect() per placement/axis: the
    // same checks over all 120 juveniles, but one assertion at the end —
    // per-item expect() overhead timed this suite out under wave load
    // (vigia AO3), with no assertion ever failing.
    const violations: string[] = []
    for (const placement of juveniles) {
      for (const factor of animalGrowthScale(placement, 0)) {
        if (!(factor > 0.6 && factor < 1)) {
          violations.push(`${placement.animalKey}: boarding factor ${factor}`)
        }
      }
      // Exit size is the planner's transform verbatim: the collision
      // envelope (userData.individuals) is never resized by growth.
      if (animalGrowthScale(placement, 1).some(factor => factor !== 1)) {
        violations.push(`${placement.animalKey}: exit growth scale not [1,1,1]`)
      }
      const exit = grownPlacementTransform(placement, 1)
      if (exit.position.some((value, i) => value !== placement.position[i])) {
        violations.push(`${placement.animalKey}: exit position moved`)
      }
      if (exit.scale.some((value, i) => value !== placement.dimensions[i])) {
        violations.push(`${placement.animalKey}: exit scale resized`)
      }
    }
    expect(violations).toEqual([])
  })

  it("never exceeds the exit envelope and keeps feet on the pen floor", () => {
    // Same sweep as before (120 juveniles x 21 progress steps x 3 axes),
    // violations aggregated: ~20k per-item expect() calls were the whole
    // cost and timed out at 5 s under load (vigia AO3).
    const violations: string[] = []
    for (const placement of juveniles) {
      const floorY = placement.position[1] - placement.dimensions[1] / 2
      let previous = [0, 0, 0]
      for (let step = 0; step <= 20; step++) {
        const progress = step / 20
        const { position, scale } = grownPlacementTransform(placement, progress)
        scale.forEach((axis, i) => {
          if (axis > placement.dimensions[i] + 1e-9) {
            violations.push(
              `${placement.animalKey} step ${step} axis ${i}: ${axis} exceeds envelope`,
            )
          }
          if (axis < previous[i] - 1e-9) {
            violations.push(
              `${placement.animalKey} step ${step} axis ${i}: shrank while growing`,
            )
          }
        })
        previous = [...scale]
        if (Math.abs(position[1] - scale[1] / 2 - floorY) > 5e-10) {
          violations.push(`${placement.animalKey} step ${step}: feet left the pen floor`)
        }
        if (position[0] !== placement.position[0] || position[2] !== placement.position[2]) {
          violations.push(`${placement.animalKey} step ${step}: centre drifted in plan`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it("leaves young-adult groups unscaled at any progress", () => {
    expect(adults).toHaveLength(972)
    const violations: string[] = []
    for (const placement of adults) {
      for (const progress of [0, 0.5, 1]) {
        if (animalGrowthScale(placement, progress).some(factor => factor !== 1)) {
          violations.push(`${placement.animalKey} at ${progress}: scaled`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it("takes progress per group and clamps out-of-range values", () => {
    const elephant = juveniles.find(p => p.animalKey === "elefantes")!
    const giraffe = juveniles.find(p => p.animalKey === "girafas")!
    const perGroup = { elefantes: 0, girafas: 1 }
    expect(animalGrowthScale(elephant, perGroup)[1]).toBeLessThan(1)
    expect(animalGrowthScale(giraffe, perGroup)).toEqual([1, 1, 1])
    // Giraffe height is the growth axis: lowest boarding fraction.
    expect(animalGrowthScale(giraffe, 0)[1]).toBeLessThan(animalGrowthScale(elephant, 0)[1])
    expect(animalGrowthScale(elephant, -3)).toEqual(animalGrowthScale(elephant, 0))
    expect(animalGrowthScale(elephant, 7)).toEqual([1, 1, 1])
    expect(animalGrowthScale(elephant, Number.NaN)).toEqual([1, 1, 1])
    // Groups absent from a record stay at exit size.
    expect(animalGrowthScale(elephant, {})).toEqual([1, 1, 1])
  })
})

describe("per-group coat inside the same instanced mesh (round 4)", () => {
  it("gives every group one deterministic, sober coat", () => {
    const byGroup = new Map<string, ReturnType<typeof animalCoatFor>[]>()
    for (const placement of animalPlacements) {
      const coats = byGroup.get(placement.animalKey) ?? []
      coats.push(animalCoatFor(placement))
      byGroup.set(placement.animalKey, coats)
    }
    expect(byGroup.size).toBe(162)
    const distinct = new Set<string>()
    for (const [key, coats] of byGroup) {
      for (const coat of coats) expect(coat, key).toEqual(coats[0])
      const [hue, saturation, lightness] = coats[0].hsl
      expect(hue, key).toBeGreaterThanOrEqual(0)
      expect(hue, key).toBeLessThan(1)
      // Sober: no rainbow saturation, no near-black/near-white base except
      // the named light coats (zebras/pandas/cisnes stay under 0.8).
      expect(saturation, key).toBeLessThanOrEqual(0.45)
      expect(lightness, key).toBeGreaterThanOrEqual(0.25)
      expect(lightness, key).toBeLessThanOrEqual(0.8)
      expect(coats[0].strength, key).toBeLessThanOrEqual(0.55)
      distinct.add(`${coats[0].hsl.join(",")}|${coats[0].pattern}`)
    }
    // Groups actually differ from each other; the coat is not one colour.
    expect(distinct.size).toBeGreaterThan(40)
  })

  it("uses explicit markings only where the group name carries them", () => {
    const byKey = new Map(animalPlacements.map(p => [p.animalKey, p]))
    expect(animalCoatFor(byKey.get("zebras")!).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("girafas")!).pattern).toBe("malhas")
    expect(animalCoatFor(byKey.get("tigres")!).pattern).toBe("listras")
    expect(animalCoatFor(byKey.get("leopardos")!).pattern).toBe("manchas")
    expect(animalCoatFor(byKey.get("pandas")!).pattern).toBe("malhas")
    const patterns = new Set(animalPlacements.map(p => animalCoatFor(p).pattern))
    expect(patterns).toEqual(new Set(["liso", "listras", "manchas", "malhas", "dorso"]))
  })

  it("shades the pattern in the shared material, no extra draw call", () => {
    const material = createAnimalSilhouetteMaterial({ value: 0 })
    const shader = {
      uniforms: {} as Record<string, unknown>,
      vertexShader: "#include <common>\n#include <begin_vertex>",
      fragmentShader: "#include <common>\n#include <color_fragment>",
    }
    material.onBeforeCompile(shader as never, null as never)
    expect(shader.vertexShader).toContain("attribute vec4 aCoat;")
    expect(shader.vertexShader).toContain("attribute float aFlex;")
    expect(shader.fragmentShader).toContain("vCoat")
    // The build GLSL compactor renames shader locals, so the coat-shade
    // variable name is not stable; the multiply itself is the contract.
    expect(shader.fragmentShader).toMatch(/diffuseColor\.rgb\s*\*=\s*\w+;/)
    expect(material.customProgramCacheKey()).toBe("animal-silhouette-idle-coat")
    material.dispose()
  })
})
