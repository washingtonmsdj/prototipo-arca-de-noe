import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { animalPlacements } from "./enclosureLayout"

/** Round 74 slimming: the 0.6/0.8 literals repeated ~300 times each. */
const Z6 = 0.6
const Z8 = 0.8
/** Round 76 slimming: the 0.3 literal repeated ~1,000 times. */
const Z3 = 0.3
/** Round 77 slimming: the 0.2 literal repeated ~860 times. */
const Z2 = 0.2
/** Round 78 slimming: the 0.1 literal repeated ~900 times. */
const Z1 = 0.1
/** Round 79 slimming: the 0.4 literal repeated ~370 times. */
const Z4 = 0.4
/** Round 80 slimming: the 0.5 literal repeated ~510 times. */
const Z5 = 0.5
/** Round 81 slimming: the 0.7 literal repeated ~250 times. */
const Z7 = 0.7
/** Round 82 slimming: the 0.11 literal repeated ~230 times. */
const Z11 = 0.11
/** Round 83 slimming: the 0.17/0.27/0.52/0.72 literals repeated ~100 times each. */
const Z17 = 0.17
const Z27 = 0.27
const Z52 = 0.52
const Z72 = 0.72
/** Round 84 slimming: the 0.62/0.43/0.25/0.92/0.78/0.58 literals repeated ~100 times each. */
const Z62 = 0.62
const Z43 = 0.43
const Z25 = 0.25
const Z92 = 0.92
const Z78 = 0.78
const Z58 = 0.58
/** Round 85 slimming: the 0.19/0.47/0.37/0.56/0.33/0.88 literals repeated ~120 times each. */
const Z19 = 0.19
const Z47 = 0.47
const Z37 = 0.37
const Z56 = 0.56
const Z33 = 0.33
const Z88 = 0.88
/** Revision 86 slimming: the 0.68/0.96/0.66/0.29/0.54/0.82 literals repeated ~60-80 times each. */
const Z68 = 0.68
const Z96 = 0.96
const Z66 = 0.66
const Z29 = 0.29
const Z54 = 0.54
const Z82 = 0.82
/** Revision 87 slimming: the 0.94/0.31/0.41/0.39/0.84/0.75 literals repeated ~80-110 times each. */
const Z94 = 0.94
const Z31 = 0.31
const Z41 = 0.41
const Z39 = 0.39
const Z84 = 0.84
const Z75 = 0.75

/** Revision 88 slimming: the 0.98/0.86/0.01/0.21/0.64/0.97/0.49/0.74/0.23/0.76 literals repeated ~40-80 times each. */
const Z98 = 0.98
const Z86 = 0.86
const Z01 = 0.01
const Z21 = 0.21
const Z64 = 0.64
const Z97 = 0.97
const Z49 = 0.49
const Z74 = 0.74
const Z23 = 0.23
const Z76 = 0.76


/** Revision 89 slimming: the 1.05/1.08/1.35/1.18/1.12/1.25/1.45/1.02/1.28/1.15/0.035 literals repeated ~25-90 times each. */
const U105 = 1.05
const U108 = 1.08
const U135 = 1.35
const U118 = 1.18
const U112 = 1.12
const U125 = 1.25
const U145 = 1.45
const U102 = 1.02
const U128 = 1.28
const U115 = 1.15
const Z035 = 0.035
/** Revision 90 slimming: the 1.3/1.1/1.2/1.5/1.04/0.42/1.14/1.06/1.16/1.55/1.6/1.22/1.32/1.4/1.42/1.24/0.38 literals repeated ~20-120 times each. */
const U13 = 1.3
const U11 = 1.1
const U12 = 1.2
const U15 = 1.5
const U104 = 1.04
const Z42 = 0.42
const U114 = 1.14
const U106 = 1.06
const U116 = 1.16
const U155 = 1.55
const U16 = 1.6
const U122 = 1.22
const U132 = 1.32
const U14 = 1.4
const U142 = 1.42
const U124 = 1.24
const Z38 = 0.38
/** Revision 91 slimming: the 0.045/0.015/0.385/0.335/0.105/0.014/0.115/0.345/0.025/0.415/0.395/0.012/0.095/0.375/0.145/0.325/0.022/0.365/0.013/0.125/0.155 literals repeated ~12-24 times each. */
const Z045 = 0.045
const Z015 = 0.015
const Z385 = 0.385
const Z335 = 0.335
const Z105 = 0.105
const Z014 = 0.014
const Z115 = 0.115
const Z345 = 0.345
const Z025 = 0.025
const Z415 = 0.415
const Z395 = 0.395
const Z012 = 0.012
const Z095 = 0.095
const Z375 = 0.375
const Z145 = 0.145
const Z325 = 0.325
const Z022 = 0.022
const Z365 = 0.365
const Z013 = 0.013
const Z125 = 0.125
const Z155 = 0.155

/** Revision 92 slimming: the 1.65/1.38/1.26/1.75/0.055/0.135/1.85/0.315/0.99/0.245/0.452/0.305/1.03/1.7/1.9 literals repeated ~8-23 times each. */
const U17 = 1.7
const U19 = 1.9
const U165 = 1.65
const U138 = 1.38
const U126 = 1.26
const U175 = 1.75
const Z055 = 0.055
const Z135 = 0.135
const U185 = 1.85
const Z315 = 0.315
const Z99 = 0.99
const Z245 = 0.245
const Z452 = 0.452
const Z305 = 0.305
const U103 = 1.03

/** Revision 98 slimming: 0.46 hoisted so the coat/size tables use it too. */
const Z46 = 0.46
/** Revision 95 slimming: remaining repeated numeric literals. */
const Z495 = 0.495
const Z285 = 0.285
const Z038 = 0.038
const Z185 = 0.185
const Z355 = 0.355
const Z295 = 0.295
const Z466 = 0.466
const Z255 = 0.255
const Z235 = 0.235
const Z448 = 0.448
const Z008 = 0.008
const Z066 = 0.066
const Z225 = 0.225
const Z275 = 0.275
const U134 = 1.34
const U195 = 1.95
const Z69 = 0.69
const U158 = 1.58

export type AnimalPlacement = (typeof animalPlacements)[number]

export type AnimalSilhouetteClass =
  // "quadrupede" retired in round 36: chacais/raposas were its last
  // groups and now carry own models; every herd/large/medium mammal
  // group is modelled or subclassed.
  // "ave" retired in round 29: beija_flores were its last group and
  // now carry an own model; every bird group is modelled.
  // "reptil" retired in round 52: pererecas were its last group and
  // now carry an own model; every terrarium/micro-terrarium group is
  // modelled.
  // "pequeno-mamifero" retired in round 53: musaranhos were its last
  // group and now carry an own model; every small mammal is modelled.
  // "inseto" retired in round 58: cupins/grilos/baratas were its last
  // groups and now carry own models; every catalogue group is modelled.
  // Round 2 subclasses, where the generic silhouette lied most. Each is a
  // housing read keyed by the catalogue's own animalKey, never a claim
  // about biblical kinds (min) — see docs/BASE-BIBLICA.md.
  // "pescoco-longo" retired in round 43: ocapis were its only group.
  // "ratita" retired in round 21: casuares were its only group after
  // avestruzes (round 19) and emas (round 20) and now carry an own model.
  // "tromba"/"chifre" retired in round 13: elefantes/rinocerontes were
  // their only groups and now carry own models (below).
  // "casco"/"serpente" retired in round 47: jabutis/tartarugas and
  // cecilias were their last groups and now carry own models.
  // "primata" retired in round 45: macacos/lemures were its last groups.
  | "canguru"
  | "morcego"
  // Round 3 subclasses: antlers vs paired horns (the clean herd read),
  // long beak/neck/legs waders, and single-hoof equids with a mane.
  // "chifres" retired in round 24 and "bico-longo" in round 29:
  // gazelas/impala and garcas were their only groups and now carry
  // own models (below).
  // "solipede" retired in round 14: asnos/zebras were its only groups
  // after cavalos (round 13) and now carry own models (below).
  // Round 5: first own procedural models for high-priority catalogue
  // groups whose generic silhouette lied most (see ANIMAL_MODELING_STATUS).
  | "hipopotamo"
  | "camelo"
  | "pavao"
  // Round 6: next own models by the same selection (catalogue score, then
  // generic silhouette): tapires were plain "quadrupede" (score 6), cisnes
  // and perus plain "ave" (score 5, seven pairs, >=1 m envelope).
  | "tapir"
  | "cisne"
  | "peru"
  // Round 7: next own models — girafas and bisoes at catalogue score 6
  // (seven pairs, >=1 m, class silhouette shared with unlike groups),
  // abutres at score 5 (plain "ave", seven pairs, 1 m envelope).
  | "girafa"
  | "bisao"
  | "abutre"
  // Round 8: next own models — alces, bovinos and bufalos at catalogue
  // score 6 (seven pairs, >=1 m, class silhouette shared with unlike
  // groups: palmate antlers vs branching, dewlap vs swept-back horns).
  | "alce"
  | "bovino"
  | "bufalo"
  // Round 9: last score-6 groups — iaques, renas and cervos (seven pairs,
  // >=1 m). Renas/cervos were the only "galhada" groups, so that generic
  // class retires with them; iaques leave the horned-herd read.
  | "iaque"
  | "rena"
  | "cervo"
  // Round 10: first score-4 groups — aguias, cormoroes and gansos (seven
  // pairs, largest remaining generic-"ave" envelopes). Hooked raptor beak
  // and talons, kinked neck and long wedge tail, and heavy goose body with
  // a thick upright neck are reads the generic bird does not carry.
  | "aguia"
  | "cormorao"
  | "ganso"
  // Round 11: next score-4 groups — araras, faisoes and pinguins (seven
  // pairs, largest remaining generic-"ave" envelopes). Massive hooked
  // parrot bill and long graduated tail, pheasant's long barred tail and
  // neck ring, and the penguin's upright torpedo with flippers are reads
  // the generic bird does not carry.
  | "arara"
  | "faisao"
  | "pinguim"
  // Round 12: next score-4 groups — tucanos, patos and galinhas (seven
  // pairs, largest remaining generic-"ave" envelopes; galinhas tie kiwis
  // on envelope volume and come first in the catalogue). The toucan's
  // oversized bill and pale throat, the duck's flat spatula bill and
  // upturned tail, and the hen's comb, wattles and upright tail fan are
  // reads the generic bird does not carry.
  | "tucano"
  | "pato"
  | "galinha"
  // Round 13: coordination turned to the large score-4 groups —
  // elefantes, rinocerontes and cavalos (one pair each, the largest
  // envelopes in the catalogue). Elefantes/rinocerontes were the only
  // "tromba"/"chifre" groups, so those generic classes retire with them;
  // cavalos leave the generic solipede read asnos/zebras keep.
  | "elefante"
  | "rinoceronte"
  | "cavalo"
  // Round 14: zebras and asnos (one pair each, the last generic
  // "solipede" groups — that class retires with them) and kiwis (seven
  // pairs, plain "ave" until now: a flightless pear body with no visible
  // wings or tail and a long probing bill is not a generic bird read).
  | "zebra"
  | "asno"
  | "kiwi"
  // Round 15: next score-4 groups — falcoes_pequenos, cacatuas and
  // corvos (seven pairs, largest remaining generic-"ave" envelopes).
  // Pointed folded wings and malar stripes, an erectile crest over a
  // massive curved bill, and a heavy all-black body with throat hackles
  // and a wedge tail are reads the generic bird does not carry.
  | "falcao"
  | "cacatua"
  | "corvo"
  // Round 16: next score-4 groups — papagaios, turacos and gralhas
  // (seven pairs, largest remaining generic-"ave" envelopes). A stocky
  // medium parrot with a short squared tail (not the macaw's long tail
  // or the cockatoo's crest), a crested turaco with a short thick bill
  // and long tail, and a compact jackdaw with a grey nape and pale eye
  // (not the raven's heavy wedge tail) are reads the generic bird does
  // not carry.
  | "papagaio"
  | "turaco"
  | "gralha"
  // Round 17: next score-4 groups — marrecos, perdizes and pombos
  // (seven pairs, largest remaining generic-"ave" envelopes). A compact
  // dabbling duck with an eye stripe and pointed tail (not the domestic
  // duck's heavier body), a plump ground partridge with barred flanks
  // and a short down-held tail (no comb, no upright fan), and a rock
  // pigeon's small head, pale cere, neck sheen and two dark wing bars
  // are reads the generic bird does not carry.
  | "marreco"
  | "perdiz"
  | "pombo"
  // Round 18: next score-4 groups — cucos, corujas_pequenas and
  // rolinhas (seven pairs, largest remaining generic-"ave" envelopes).
  // A slender cuckoo with long pointed wings and a long graduated tail,
  // a small owl's forward facial disc and talons, and a slim dove's
  // long wedge tail with pale tips are reads the generic bird does not
  // carry.
  | "cuco"
  | "coruja-pequena"
  | "rolinha"
  // Round 19: coordination-selected own models — gnus, avestruzes and
  // ovelhas. The diagnostic signal is deliberately exaggerated at
  // envelope scale: sloping forequarters, curved horns, mane and beard;
  // tiny head on a very long bare neck over a huge body, with two toes;
  // and a scalloped wool cloud around a narrow dark face.
  | "gnu"
  | "avestruz"
  | "ovelha"
  // Round 20: next coordination-selected own models — kudu, emas and
  // cabras. Exaggerated diagnostic signals inside the envelope: spiral
  // horns and huge ears; a feathered neck and three toes (not the
  // ostrich's bare neck/two toes); and swept-back horns, beard and an
  // upright tail (not the sheep's wool cloud).
  | "kudu"
  | "ema"
  | "cabra"
  // Round 21: pelicanos, grous and casuares. Exaggerated diagnostic
  // signals inside the envelope: huge bill with a hanging pouch; tall
  // straight neck, dagger bill and drooping bustle; and a tall casque
  // over a bare neck with wattles and a dagger inner toe.
  | "pelicano"
  | "grou"
  | "casuar"
  // Round 22 (Agente 2, equipe de 4): leoes, tigres and ursos_pardos.
  // Exaggerated diagnostic signals inside the envelope: a huge dark mane
  // framing the lion's face; the tiger's sleek striped body, cheek ruffs
  // and thick tail; and the brown bear's shoulder hump, dished face,
  // small round ears, short tail and plantigrade feet with claws.
  | "leao"
  | "tigre"
  | "urso-pardo"
  // Round 23 (Agente 2, equipe de 4): orix, ibex and flamingos.
  // Exaggerated diagnostic signals inside the envelope: near-vertical
  // rapier horns and a dark face mask; huge ridged scimitar horns over a
  // stocky mountain-goat body; and an S-neck ending in a sharply bent
  // bill over stilt legs with a reversed-looking ankle joint.
  | "orix"
  | "ibex"
  | "flamingo"
  // Round 24 (Agente 2, equipe de 4): impala, gazelas and cegonhas.
  // Exaggerated diagnostic signals inside the envelope: lyre-shaped
  // ridged horns and black thigh stripes; slim ringed horns, face
  // stripes and a dark flank band; and a long straight bill over a
  // white body with black flight feathers and stilt legs.
  | "impala"
  | "gazela"
  | "cegonha"
  // Round 25 (Agente 2, equipe de 4): pica_paus, poupas and codornas —
  // the largest remaining catalogue-priority "alta" (score 4, seven
  // pairs) generic-"ave" envelopes. Exaggerated diagnostic signals
  // inside the envelope: a trunk-clinging diagonal body braced by a
  // stiff wedge tail under a chisel bill; a fan crest over a long
  // downcurved bill with black-and-white barred wings; and a round
  // ground body with streaked mantle, barred flanks and almost no tail.
  | "pica-pau"
  | "poupa"
  | "codorna"
  // Round 26 (Agente 2, equipe de 4): martins_pescadores, periquitos
  // and andorinhoes — the next catalogue-priority "alta" (score 4,
  // seven pairs) generic-"ave" envelopes. Exaggerated diagnostic
  // signals inside the envelope: a huge head and dagger bill over a
  // stocky body with almost no tail; a small parakeet's hooked bill,
  // cere and cheek spots over a very long pointed tail; and a swift's
  // torpedo body, scythe folded wings, forked tail and tiny bill.
  | "martim-pescador"
  | "periquito"
  | "andorinhao"
  // Round 27 (Agente 2, equipe de 4): cotovias, andorinhas and pardais —
  // the next catalogue-priority "alta" (score 4, seven pairs)
  // generic-"ave" envelopes. Exaggerated diagnostic signals inside the
  // envelope: a streaked ground lark with a short erectile crest and a
  // very long straight hind claw; a swallow's deeply forked tail with
  // long streamers over cream underparts (not the swift's short fork);
  // and a chunky sparrow's huge conical seed bill and black bib.
  | "cotovia"
  | "andorinha"
  | "pardal"
  // Round 28 (Agente 2, equipe de 4): tentilhoes, canarios and
  // pintassilgos — the next catalogue-priority "alta" (score 4, seven
  // pairs) generic-"ave" envelopes. Exaggerated diagnostic signals
  // inside the envelope: double white wing bars and white tail edges
  // under a slate cap; a plain yellow-green body with a deeply forked
  // tail; and a huge face mask with black wings carrying one broad
  // pale bar over a long pointed bill.
  | "tentilhao"
  | "canario"
  | "pintassilgo"
  // Round 29 (Agente 2, equipe de 4): beija_flores, garcas and
  // ursos_negros. Beija_flores close the catalogue-priority "alta"
  // queue; garcas/ursos_negros open "média" (score 3), garcas first
  // for seven pairs and ursos_negros as the largest remaining
  // one-pair envelope. Exaggerated diagnostic signals inside the
  // envelope: needle bill and raised blurred wings over a tiny
  // hovering body; a folded S-neck, dagger bill and crest plumes
  // (not the stork's straight neck); and a straight-backed black
  // bear with tall ears and a long pale muzzle (not the brown
  // bear's shoulder hump). "bico-longo" and "ave" retire.
  | "beija-flor"
  | "garca"
  | "urso-negro"
  // Round 30 (Agente 2, equipe de 4): tamanduas, crocodilianos and
  // jaguares — next catalogue-priority "média" (score 3) groups by
  // largest remaining envelope length. Exaggerated diagnostic signals
  // inside the envelope: tubular snout, diagonal shoulder band and a
  // huge bushy tail; flattened armoured body, raised eyes/nostrils,
  // dorsal scutes and a tapering tail; and a stocky rosetted jaguar
  // with an oversized head and short thick tail (not the tiger).
  | "tamandua"
  | "crocodiliano"
  | "jaguar"
  // Round 31 (Agente 2, equipe de 4): leopardos, pumas and hienas — next
  // catalogue-priority "média" (score 3) groups by largest remaining
  // envelope length. Exaggerated diagnostic signals inside the envelope:
  // slender rosetted leopard with a very long tail curled up at the tip
  // (not the stocky jaguar's short tail); plain tawny puma with a small
  // round head, long hind legs and a thick dark-tipped tail; and a
  // spotted hyena's sloping back, huge head/neck, rounded ears and mane
  // ridge over shorter hind legs.
  | "leopardo"
  | "puma"
  | "hiena"
  // Round 32 (Agente 2, equipe de 4): javalis, pandas and guepardos —
  // next catalogue-priority "média" (score 3) groups by largest
  // remaining envelope length. Exaggerated diagnostic signals inside
  // the envelope: sloping massive forequarters, wedge head, snout disc
  // and upcurved tusks under a bristle mane; round white head/body with
  // black ears, eye patches, shoulder band and legs; and a slim deep-
  // chested cheetah with a tiny round head, tear marks, long legs and
  // a long tail (not the stockier spotted jaguar/leopard).
  | "javali"
  | "panda"
  | "guepardo"
  // Round 33 (Agente 2, equipe de 4): porcos, lobos and
  // porcos-formigueiros — next catalogue-priority "média" (score 3)
  // groups by largest remaining envelope length. Exaggerated diagnostic
  // signals inside the envelope: barrel body, huge floppy ears, snout
  // disc and curled tail (not the tusked sloping javali); deep chest,
  // cheek ruff, erect ears and bushy straight tail; and arched back,
  // tubular snout with a disc, huge long ears and thick tapering tail
  // (not the anteater's bushy tail and shoulder band).
  | "porco"
  | "lobo"
  | "porco-formigueiro"
  // Round 34 (Agente 2, equipe de 4): capivaras, iguanas and varanos —
  // next catalogue-priority "média" (score 3) groups by largest
  // remaining envelope length, ties broken by envelope volume.
  // Exaggerated diagnostic signals inside the envelope: huge barrel
  // rodent with a blunt square muzzle and no visible tail; dorsal
  // spine crest, throat dewlap and a very long banded tail; and a
  // muscular monitor with a forked tongue, beaded scales and a
  // laterally compressed tail (no crest or dewlap).
  | "capivara"
  | "iguana"
  | "varano"
  // Round 35 (Agente 2, equipe de 4): teius, vombates and pangolins —
  // the last catalogue-priority "média" (score 3) groups, by largest
  // remaining envelope length, ties broken by envelope volume.
  // Exaggerated diagnostic signals inside the envelope: heavy jowls,
  // beaded banded scales and a very long tapering tail (no crest or
  // dewlap); a tailless barrel marsupial with a huge rump, tiny ears
  // and digging claws; and an arched body armoured in overlapping
  // scale rows over a thick tapering tail.
  | "teiu"
  | "vombate"
  | "pangolim"
  // Round 36 (Agente 2, equipe de 4): lontras, chacais and raposas —
  // next catalogue-priority "média" groups by score, then largest
  // remaining envelope length. Exaggerated diagnostic signals inside
  // the envelope: a long low otter body with a thick tapering tail,
  // blunt muzzle and webbed feet; a black-backed jackal's dark saddle,
  // tall pointed ears and narrow muzzle on long legs; and a red fox's
  // huge triangular ears, pointed muzzle, dark stockings and enormous
  // brush tail with a pale tip.
  | "lontra"
  | "chacal"
  | "raposa"
  // Round 37 (Agente 2, equipe de 4): preguicas, coalas and castores —
  // next catalogue-priority "média" (score 2) groups by largest
  // remaining envelope volume. Exaggerated diagnostic signals inside
  // the envelope: a shaggy upright sloth with very long forelimbs and
  // huge curved claws under a pale masked face; a stocky koala with
  // enormous fluffy round ears and a huge oval nose; and a low beaver
  // with a broad flat paddle tail, blunt head and orange incisors.
  | "preguica"
  | "coala"
  | "castor"
  // Round 38 (Agente 2, equipe de 4): texugos, tatus and
  // porcos_espinhos — next catalogue-priority "média" (score 2) groups
  // by largest remaining envelope length. Exaggerated diagnostic
  // signals inside the envelope: white head split by two black stripes
  // over a grey back and black belly; domed banded armour shell with a
  // pointed head, tall ears and long tapering tail; and a round body
  // armoured in alternating dark/pale quills over a small blunt head.
  | "texugo"
  | "tatu"
  | "porco-espinho"
  // Round 39 (Agente 2, equipe de 4): lebres, marmotas and mangustos —
  // next catalogue-priority "média" (score 2) groups by largest
  // remaining envelope length. Exaggerated diagnostic signals inside
  // the envelope: very long black-tipped ears over huge hind feet and
  // a white tail; an upright pear-shaped sentinel body with cheek
  // pouches, incisors and forepaws held at the chest; and a long low
  // grizzled body with a pointed snout, eye stripe and bushy tail
  // carried arched up.
  | "lebre"
  | "marmota"
  | "mangusto"
  // Round 40 (Agente 2, equipe de 4): coelhos, hiraxes and furoes —
  // next catalogue-priority "média" (score 2) groups by largest
  // remaining envelope length, ties broken by envelope volume.
  // Exaggerated diagnostic signals inside the envelope: a round
  // rabbit body with shorter ears without black tips and a white
  // tail underside (not the hare); a tailless stocky hyrax with a
  // blunt muzzle, padded feet and a pale dorsal-gland patch; and a
  // long low ferret tube with a dark eye mask, pale muzzle and a
  // bushy dark-tipped tail carried up.
  | "coelho"
  | "hirax"
  | "furao"
  // Round 41 (Agente 2, equipe de 4): suricatos, camaleoes and
  // esquilos — next "média" (score 2) groups. Diagnostic signals:
  // upright sentinel with dark eye patches and tail tripod; casque,
  // turret eyes, dorsal crest and curled tail; sitting squirrel with
  // ear tufts, incisors and a huge S-curved bushy tail.
  | "suricato"
  | "camaleao"
  | "esquilo"
  // Round 42 (Agente 2, equipe de 4): toupeiras, escincos and ouricos —
  // the last catalogue-priority "média" (score 2) groups. Diagnostic
  // signals: huge spade forefeet and a pointed snout with no external
  // ears; a glossy elongated skink on tiny legs with longitudinal
  // stripes and a long tapering tail; and a round spine dome over a
  // pointed face with a pale crown parting.
  | "toupeira"
  | "escinco"
  | "ourico"
  // Round 43 (Agente 2, equipe de 4): ocapis, cangurus and gorilas.
  // Diagnostic signals: striped rump/legs under a dark velvet body and
  // huge ears; pouch, tiny forearms, massive thighs, long hind feet and
  // tail tripod; and knuckle-walking bulk with sagittal crest, brow
  // ridge and no tail. "pescoco-longo" retires; "canguru" stops being a
  // shared class (cangurus were its only group).
  | "ocapi"
  | "gorila"
  // Round 44 (Agente 2): chimpanzes/babuinos (last "baixa" score 1) and
  // pitons (largest remaining score-0 envelope). Signals: huge ears, pale
  // muzzle and long knuckle arms, no tail; dog muzzle, mane cape and
  // kinked arched tail; heavy stacked coils, triangular head, blotches.
  | "chimpanze"
  | "babuino"
  | "piton"
  // Round 45 (Agente 2): macacos, jiboias and lemures. Signals: curled
  // tail and pale round face; saddle blotches and dark eye stripe on
  // low coils; pointed muzzle, eye patches and a ringed arched tail.
  | "macaco"
  | "jiboia"
  | "lemure"
  // Round 46 (Agente 2): viboras, cobras_nao_peconhentas and najas —
  // largest remaining score-0 envelopes. Signals: stout zigzag viper,
  // slender round-headed striped snake, and raised cobra hood.
  | "vibora"
  | "cobra"
  | "naja"
  // Round 47 (Agente 2): jabutis, tartarugas_semiaquaticas and cecilias —
  // largest remaining envelopes. Signals: high scuted dome, column legs;
  // flat streamlined shell, long neck, webbed feet; annulated limbless
  // S-body with tentacle pits (no coil stack, no hood).
  | "jabuti"
  | "tartaruga-semiaquatica"
  | "cecilia"
  // Round 48 (Agente 2): chinchilas, porquinhos_da_india and agamas —
  // largest remaining envelopes. Signals: huge round ears and bushy
  // curled tail; tailless patchy barrel with blunt face; spiny crest,
  // throat dewlap and rough scales over a triangular head.
  | "chinchila"
  | "porquinho-da-india"
  | "agama"
  // Round 49 (Agente 2): ratos, morcegos and sapos — largest remaining
  // envelopes. Signals: naked scaly tail as long as the body, round
  // ears and whiskers; folded wing membranes with finger struts,
  // nose-leaf and huge ears ("morcego" stops being a shared class,
  // morcegos were its only group); squat warty toad with parotoid
  // glands, tympanum discs and folded hind thighs, no tail.
  | "rato"
  | "sapo"
  // Round 50 (Agente 2): hamsters, lagartixas and ras — largest
  // remaining envelopes by volume. Signals: stuffed cheek pouches and
  // a tail stub; huge lidless eyes and adhesive toe pads; smooth skin,
  // dorsolateral folds and long webbed hind feet (not the toad).
  | "hamster"
  | "lagartixa"
  | "ra"
  // Round 51 (Agente 2): gerbos, salamandras and camundongos — largest
  // remaining envelopes by volume. Signals: huge hind feet and a dark
  // tail tuft; long tail, costal grooves and smooth spotted skin (not
  // the frog/toad); huge round ears and a thin scaly tail.
  | "gerbo"
  | "salamandra"
  | "camundongo"
  // Round 52 (Agente 2): escorpioes, aranhas and pererecas — largest
  // remaining envelopes by volume. Signals: huge pedipalp claws and a
  // segmented tail arched over the back ending in a stinger (not the
  // generic insect's wings/antennae); two-part body on eight long
  // arched legs with an eye cluster and spinnerets; and huge adhesive
  // toe discs under bulging eyes (not the frog's webbed feet).
  | "escorpiao"
  | "aranha"
  | "perereca"
  // Round 53 (Agente 2): bichos-pau, musaranhos and borboletas —
  // largest remaining envelopes by volume. Signals: a segmented twig
  // body on six very long jointed legs with thread antennae (no
  // wings); a velvety shrew with a long mobile pointed snout, tiny
  // eyes and ears tucked in the fur (not the mouse's huge ears); and
  // four broad open wings with eyespots under clubbed antennae.
  | "bicho-pau"
  | "musaranho"
  | "borboleta"
  // Round 54 (Agente 2): louva-a-deus, mariposas and
  // caracois-terrestres — largest remaining envelopes by volume.
  // Signals: triangular head with huge compound eyes over a long
  // upright prothorax and spined raptorial forelegs folded in
  // prayer; stout fuzzy moth body under tent-folded wings with
  // feathery antennae (not the butterfly's clubs/open wings); and a
  // spiral shell over a flat creeping foot with two tall eyestalks.
  | "louva-a-deus"
  | "mariposa"
  | "caracol"
  // Round 55 (Agente 2): gafanhotos, centopeias and lesmas — largest
  // remaining envelopes by volume. Signals: huge folded jumping femur
  // with a long spined tibia under roof-folded tegmina and short
  // antennae; a flattened many-segmented trunk with one leg pair per
  // segment, forcipules and trailing ultimate legs (no wings); and a
  // shell-less slug with a mantle saddle, breathing pore and keel
  // (not the snail's spiral shell).
  | "gafanhoto"
  | "centopeia"
  | "lesma"
  // Round 56 (Agente 2): piolhos-de-cobra, besouros and minhocas —
  // largest remaining envelopes by volume. Signals: a cylindrical
  // many-ringed trunk on two leg pairs per ring with short antennae
  // (not the centipede's flattened trunk/forcipules); a domed oval
  // split down the middle into grooved elytra under a pronotum shield
  // with lamellate antennae; and a soft annulated tube with a pale
  // clitellum saddle and setae, no legs/eyes/antennae at all.
  | "piolho-de-cobra"
  | "besouro"
  | "minhoca"
  // Round 57 (Agente 2): formigas, abelhas and vespas — next largest
  // remaining envelopes by volume. Signals: elbowed antennae and a
  // two-node petiole waist before a banded gaster, no wings; a fuzzy
  // robust thorax, banded abdomen, pale wings and pollen baskets; and
  // a sleek smooth body on a thread waist, pointed banded gaster,
  // folded wings and long dangling legs (not the fuzzy bee).
  | "formiga"
  | "abelha"
  | "vespa"
  // Round 58 (Agente 2): cupins, grilos and baratas — the last three
  // blocagem groups, closing 162/162 own procedural models. Signals: a
  // pale soft termite with straight bead antennae and no narrow waist
  // (not the ant); a dark cricket with antennae longer than the body,
  // flat tegmina and long cerci (not the grasshopper's short antennae);
  // and a flattened cockroach under a semicircular pronotum shield
  // hiding the head, with long antennae and segmented cerci.
  | "cupim"
  | "grilo"
  | "barata"

// ANIMAL_SILHOUETTE_CLASSES is derived from BUILDERS at the end of this
// file (round 42 JS slimming): the class names were listed three times
// (union type, this array and the builder record) and two of those lists
// shipped. The union is erased at compile time; the array now comes from
// the builder record's keys, in the same order.

// Round 58 retired the last shared body-plan class ("inseto"): every
// class is now an own procedural model for exactly one catalogue group,
// so the blockout table states "modelo-proprio" for all 162 rows without
// referencing ANIMAL_MODELING_STATUS, whose catalogue fichas
// (round/priority/features) are Space metadata and must not ship in the
// game JS (round 42 slimming). The test suite locks the table against
// the ficha record, so a future unmodelled group fails there first.

/**
 * Catalogue groups whose body plan the generic class misreads: every
 * group carries an own model (round 58), so this is the explicit
 * fail-closed list of modelled animalKeys — an unlisted group still
 * throws in silhouetteClassFor, never silently misread. The class
 * name is the key singularised per hyphen segment (oes->ao, ais->al,
 * ois->ol, ins->im, -ores/-ares/-ires/-izes/-uzes/-xes drop the -es,
 * a trailing -s drops), which held for 158 of the 162 groups; the
 * four exceptions below state their class verbatim. Round and
 * diagnostic features per group live in ANIMAL_MODELING_STATUS.
 * (Round 79 JS slimming: the key->class record repeated both names
 * 162 times in the shipped JS; the key list plus derivation keeps
 * the same mapping, locked by the test suite, for ~1.4 KB less.)
 */
const SUBCLASS_EXCEPTIONS: Readonly<Record<string, AnimalSilhouetteClass>> = {
  "louva-a-deus": "louva-a-deus",
  "caracois-terrestres": "caracol",
  cobras_nao_peconhentas: "cobra",
  falcoes_pequenos: "falcao",
}

const SUBCLASS_KEYS = new Set(
  ("ocapis elefantes rinocerontes jabutis tartarugas_semiaquaticas gorilas chimpanzes babuinos "
    + "macacos lemures cangurus morcegos ratos sapos hamsters lagartixas ras gerbos salamandras "
    + "camundongos escorpioes aranhas pererecas bichos-pau musaranhos borboletas mariposas gafanhotos "
    + "centopeias lesmas piolhos-de-cobra besouros minhocas formigas abelhas vespas cupins grilos "
    + "baratas pitons viboras jiboias najas cecilias chinchilas porquinhos_da_india agamas gazelas "
    + "impala cegonhas pica_paus poupas codornas martins_pescadores periquitos andorinhoes cotovias "
    + "andorinhas pardais tentilhoes canarios pintassilgos beija_flores garcas ursos_negros tamanduas "
    + "crocodilianos jaguares leopardos pumas hienas javalis pandas guepardos porcos lobos "
    + "porcos-formigueiros capivaras iguanas varanos teius vombates pangolins lontras chacais raposas "
    + "preguicas coalas castores texugos tatus porcos_espinhos lebres marmotas mangustos coelhos "
    + "hiraxes furoes suricatos camaleoes esquilos toupeiras escincos ouricos orix ibex flamingos "
    + "cavalos asnos zebras kiwis cacatuas corvos papagaios turacos gralhas marrecos perdizes pombos "
    + "cucos corujas_pequenas rolinhas gnus avestruzes ovelhas kudu emas cabras pelicanos grous "
    + "casuares leoes tigres ursos_pardos hipopotamos camelos pavoes tapires cisnes perus girafas "
    + "bisoes abutres alces bovinos bufalos iaques renas cervos aguias cormoroes gansos araras faisoes "
    + "pinguins tucanos patos galinhas").split(" "),
)

function subclassFor(animalKey: string): AnimalSilhouetteClass | undefined {
  const exception = SUBCLASS_EXCEPTIONS[animalKey]
  if (exception) return exception
  if (!SUBCLASS_KEYS.has(animalKey)) return undefined
  return animalKey
    .replaceAll("_", "-")
    .split("-")
    .map(segment =>
      segment.endsWith("oes")
        ? `${segment.slice(0, -3)}ao`
        : segment.endsWith("ais")
          ? `${segment.slice(0, -3)}al`
          : segment.endsWith("ois")
            ? `${segment.slice(0, -3)}ol`
            : segment.endsWith("ins")
              ? `${segment.slice(0, -3)}im`
              : /(ores|ares|ires|izes|uzes|xes)$/.test(segment)
                ? segment.slice(0, -2)
                : segment.endsWith("s")
                  ? segment.slice(0, -1)
                  : segment,
    )
    .join("-") as AnimalSilhouetteClass
}

/**
 * Modelling status per catalogue group, for the animal-catalogue Space to
 * reflect without scraping comments. Owner plan (2026-12-15): every group
 * first exists as visible blockout ("blocagem" — low-poly silhouette
 * exactly inside the final envelope in metres, populating the game), and
 * definitive modelling comes later without changing any measure. Only
 * groups listed here have evolved past blockout to an own procedural model
 * ("modelo-proprio"); every other group is blockout. An own model is a
 * dedicated geometry in this file, still instanced and still inside the
 * planner's exact envelope — not a sculpted/GLB asset and not a species
 * claim beyond the catalogue's reference form.
 *
 * Definitive modelling (rounds 59-112, Agente 2) is the final own
 * procedural geometry for a group: smoother main masses plus secondary
 * anatomy (joints, face, feet/toes, folds and surface reads) inside the
 * same envelope, collision, pen and quantity — still one instanced mesh
 * per group, still no external asset. Batches by catalogue priority
 * (score 6, largest envelopes): camelos, hipopotamos and girafas
 * (round 59), bisoes, bufalos and iaques (round 60), then alces,
 * bovinos and tapires (round 61), then renas, cervos and pavoes
 * (round 62), then elefantes, rinocerontes and cavalos (round 63,
 * the three largest remaining envelopes in the catalogue), then
 * cisnes, perus and abutres (round 64, the next catalogue-priority
 * birds), then zebras, asnos and aguias (round 65, the largest
 * remaining score-4 envelopes), then gansos, cormoroes and pinguins
 * (round 66, the next catalogue-priority water birds), then faisoes,
 * araras and tucanos (round 67, the largest remaining score-4
 * envelopes), then galinhas, kiwis and patos (round 68), then
 * falcoes_pequenos, cacatuas and corvos (round 69, the next
 * score-4 birds), then papagaios, turacos and gralhas (round 70,
 * the next score-4 birds), then marrecos, perdizes and pombos
 * (round 71, the next score-4 birds), then cucos, corujas_pequenas
 * and rolinhas (round 72, the next score-4 birds), then pica_paus,
 * poupas and codornas (round 73, the next score-4 birds), then
 * martins_pescadores, periquitos and andorinhoes (round 74, the
 * next score-4 birds), then cotovias, andorinhas and pardais
 * (round 75, the next score-4 birds), then tentilhoes, canarios
 * and pintassilgos (round 76, the next score-4 birds), then
 * beija_flores, garcas and ursos_negros (round 77, closing the
 * score-4 birds and opening the score-3 queue), then tamanduas,
 * crocodilianos and jaguares (round 78, the next score-3 groups),
 * then leopardos, pumas and hienas (round 79, the next score-3
 * carnivores), then javalis, pandas and guepardos (round 80, the
 * next score-3 mammals), then porcos, lobos and
 * porcos-formigueiros (round 81, the next score-3 groups), then
 * capivaras, iguanas and varanos (round 82, the next score-3 groups),
 * then teius, vombates and pangolins (round 83, closing the score-3
 * queue), then lontras, chacais and raposas (round 84, the next
 * score-2 groups), then preguicas, coalas and castores (round 85,
 * the next score-2 groups), then texugos, tatus and
 * porcos_espinhos (round 86, the next score-2 groups), then
 * lebres, marmotas and mangustos (round 87, the next score-2 groups),
 * then coelhos, hiraxes and furoes (round 88, the next score-2 groups),
 * then suricatos, camaleoes and esquilos (round 89, the next score-2
 * groups), then toupeiras, escincos and ouricos (round 90, closing
 * the score-2 queue), then gnus, avestruzes and ovelhas (round 91,
 * the next alta-priority groups), then kudu, emas and cabras
 * (round 92, the next alta-priority groups), then pelicanos, grous
 * and casuares (round 93, the next alta-priority groups), then
 * leoes, tigres and ursos_pardos (round 94, the next alta-priority
 * groups), then cegonhas, flamingos and gazelas (round 95, the next
 * alta-priority groups), then orix, ibex and impala (round 96, the
 * last alta-priority groups), then ocapis, cangurus and gorilas
 * (round 97, the largest remaining baixa-priority envelopes), then
 * chimpanzes, babuinos and pitons (round 98, the next
 * baixa-priority envelopes), then macacos, jiboias and lemures
 * (round 99, the next baixa-priority envelopes), then viboras,
 * cobras_nao_peconhentas and najas (round 100, the next
 * baixa-priority envelopes), then jabutis,
 * tartarugas_semiaquaticas and cecilias (round 101, the next
 * baixa-priority envelopes), then chinchilas, porquinhos_da_india
 * and agamas (round 102, the next baixa-priority envelopes), then
 * ratos, morcegos and sapos (round 103, the next baixa-priority
 * envelopes), then hamsters, lagartixas and ras (round 104, the
 * next baixa-priority envelopes), then gerbos, salamandras and
 * camundongos (round 105), then escorpioes, aranhas and pererecas
 * (round 106), then bichos-pau, musaranhos and borboletas (round
 * 107, the next baixa-priority envelopes), then louva-a-deus,
 * mariposas and caracois-terrestres (round 108, the next
 * baixa-priority envelopes), then gafanhotos, centopeias and
 * lesmas (round 109, the next baixa-priority envelopes), then
 * piolhos-de-cobra, besouros and minhocas (round 110, the next
 * baixa-priority envelopes), then formigas, abelhas and vespas
 * (round 111, the next baixa-priority envelopes), then cupins,
 * grilos and baratas (round 112, closing 162/162 definitive).
 */
export interface AnimalModelingStatus {
  status: "modelo-proprio" | "blocagem" | "modelagem-definitiva"
  silhouetteClass: AnimalSilhouetteClass
  /** Wave round that delivered the own model; null for class silhouettes. */
  round: number | null
  /** Catalogue modelling priority that selected the group, when applicable. */
  catalogPriority: "alta" | "média" | "baixa" | null
  /** Defining features modelled, for the catalogue ficha. */
  features: readonly string[]
  /** Wave round that delivered definitive modelling, when applicable. */
  definitiveRound?: number
}

/** Groups whose definitive own model has landed (rounds 59-112 batches). */
export const ANIMAL_DEFINITIVE_MODEL_KEYS: readonly string[] =
  // Round 98 JS slimming: the key list as one split string, like
  // SUBCLASS_KEYS, instead of 120 quoted array entries.
  ("camelos hipopotamos girafas bisoes bufalos iaques alces bovinos tapires renas cervos pavoes "
    + "elefantes rinocerontes cavalos cisnes perus abutres zebras asnos aguias gansos cormoroes "
    + "pinguins faisoes araras tucanos galinhas kiwis patos falcoes_pequenos cacatuas corvos papagaios "
    + "turacos gralhas marrecos perdizes pombos cucos corujas_pequenas rolinhas pica_paus poupas "
    + "codornas martins_pescadores periquitos andorinhoes cotovias andorinhas pardais tentilhoes "
    + "canarios pintassilgos beija_flores garcas ursos_negros tamanduas crocodilianos jaguares "
    + "leopardos pumas hienas javalis pandas guepardos porcos lobos porcos-formigueiros capivaras "
    + "iguanas varanos teius vombates pangolins lontras chacais raposas preguicas coalas castores "
    + "texugos tatus porcos_espinhos lebres marmotas mangustos coelhos hiraxes furoes suricatos "
    + "camaleoes esquilos toupeiras escincos ouricos gnus avestruzes ovelhas kudu emas cabras pelicanos "
    + "grous casuares leoes tigres ursos_pardos cegonhas flamingos gazelas orix ibex impala ocapis "
    + "cangurus gorilas chimpanzes babuinos pitons macacos jiboias lemures viboras "
    + "cobras_nao_peconhentas najas jabutis tartarugas_semiaquaticas cecilias chinchilas "
    + "porquinhos_da_india agamas ratos morcegos sapos hamsters lagartixas ras gerbos "
    + "salamandras camundongos escorpioes aranhas pererecas bichos-pau musaranhos borboletas "
    + "louva-a-deus mariposas caracois-terrestres gafanhotos centopeias lesmas piolhos-de-cobra "
    + "besouros minhocas formigas abelhas vespas cupins grilos baratas").split(" ")

export const ANIMAL_MODELING_STATUS: Readonly<
  Record<string, Omit<AnimalModelingStatus, "silhouetteClass">>
> = {
  hipopotamos: {
    status: "modelagem-definitiva",
    round: 5,
    catalogPriority: "alta",
    definitiveRound: 59,
    features: [
      "corpo-barril baixo e largo",
      "focinho quadrado largo com narinas elevadas",
      "olhos e orelhas pequenos no topo da cabeça",
      "pernas curtas em coluna com pés largos",
      "rabo curto e pele lisa sombreada",
      "definitivo (rodada 59): sobrancelhas, narinas com fenda, linha da boca, dobras de pescoço/papada, músculos de ombro/quadril, articulações e quatro dedos com unhas por pé",
    ],
  },
  camelos: {
    status: "modelagem-definitiva",
    round: 5,
    catalogPriority: "alta",
    definitiveRound: 59,
    features: [
      "duas corcovas (forma de referência: camelo-bactriano)",
      "pescoço longo em U com crina curta",
      "cabeça alongada com focinho dividido",
      "pernas longas com joelhos e pés acolchoados de dois dedos",
      "pelagem de inverno mais escura no pescoço e nas corcovas",
      "definitivo (rodada 59): lábio superior dividido, narinas em fenda, mandíbula, crina das corcovas, pescoço segmentado, calos de joelho/peito e dois dedos com unha e almofada por pé",
    ],
  },
  pavoes: {
    status: "modelagem-definitiva",
    round: 5,
    catalogPriority: "alta",
    definitiveRound: 62,
    features: [
      "pescoço longo ereto e crista em leque",
      "cauda longa arrastando atrás, dentro do envelope",
      "olhos da cauda como padrão de pelagem (manchas)",
      "asas dobradas e pernas finas",
      "definitivo (rodada 62): trem em fileiras de penas com ocelos de centro escuro, coberturas e primárias em camadas, listras claras nas bochechas, bico superior/inferior com narinas, crista em cinco hastes com pontas em espátula, dedos e esporão",
    ],
  },
  tapires: {
    status: "modelagem-definitiva",
    round: 6,
    catalogPriority: "alta",
    definitiveRound: 61,
    features: [
      "tromba curta móvel sobre a boca",
      "dorso arqueado com crina curta no pescoço",
      "corpo robusto de garupa arredondada",
      "orelhas ovais e olhos pequenos",
      "pernas curtas com dedos largos",
      "definitivo (rodada 61): tromba segmentada com narinas na ponta, boca e queixo, crina em fios, orelhas com borda clara, dobras de pele, músculos de ombro/quadril, articulações e dedos com unha (quatro à frente, três atrás)",
    ],
  },
  cisnes: {
    status: "modelagem-definitiva",
    round: 6,
    catalogPriority: "alta",
    definitiveRound: 64,
    features: [
      "pescoço longo em S (forma de referência: cisne-mudo)",
      "bico com botão na base",
      "corpo oval baixo com asas dobradas elevadas no dorso",
      "cauda curta apontada e pés palmados",
      "plumagem branca lisa",
      "definitivo (rodada 64): coberturas e primárias em camadas, cauda em penas, fileiras de escamas de pena no pescoço, loros escuros do olho ao bico, bico superior/inferior com narinas e unha, articulação e pés palmados com três dedos e dedo traseiro",
    ],
  },
  perus: {
    status: "modelagem-definitiva",
    round: 6,
    catalogPriority: "alta",
    definitiveRound: 64,
    features: [
      "leque de cauda ereto atrás do corpo",
      "cabeça e pescoço nus com moco e barbela",
      "barba de penas no peito",
      "asas caídas ao lado do corpo",
      "corpo volumoso e pernas fortes",
      "definitivo (rodada 64): leque em nove penas com faixa clara na ponta e haste escura, coberturas e primárias em camadas, carúnculas no pescoço nu, anel claro no olho, bico superior/inferior com narinas, moco segmentado, barbela, barba em fios, coxas emplumadas, dedos e esporão",
    ],
  },
  girafas: {
    status: "modelagem-definitiva",
    round: 7,
    catalogPriority: "alta",
    definitiveRound: 59,
    features: [
      "pescoço longo inclinado com crina curta no dorso do pescoço",
      "ossicones com ponta arredondada e orelhas laterais",
      "dorso inclinado, cernelha alta e garupa baixa",
      "pernas longas e finas com casco fendido",
      "rabo fino com tufo escuro e pelagem em malhas",
      "definitivo (rodada 59): ossicones com haste e botão, focinho com narinas e boca, crina segmentada, articulações de joelho/jarrete, meias claras e casco fendido detalhado",
    ],
  },
  bisoes: {
    status: "modelagem-definitiva",
    round: 7,
    catalogPriority: "alta",
    definitiveRound: 60,
    features: [
      "corcova sobre os ombros e dianteira maciça (forma de referência: bisão-americano)",
      "capa de pelo mais escura na dianteira e barba no queixo",
      "cabeça baixa com focinho largo e testa lanosa",
      "chifres curtos curvos para cima",
      "traseira menor que a dianteira e rabo com tufo",
      "definitivo (rodada 60): franja da capa e do peito, topete lanoso, narinas em fenda, linha da boca, barba em fios, chifre com base e anéis, músculos de ombro/quadril, articulações, esporões e casco fendido detalhado",
    ],
  },
  abutres: {
    status: "modelagem-definitiva",
    round: 7,
    catalogPriority: "alta",
    definitiveRound: 64,
    features: [
      "cabeça nua afundada em colar de penas claras",
      "bico forte com ponta em gancho",
      "ombros arqueados e asas dobradas longas",
      "cauda curta em cunha",
      "pernas emplumadas e garras",
      "definitivo (rodada 64): colar em penas separadas, sobrancelha, cera, bico superior com gancho e inferior com narinas, dobras de pele na garganta, coberturas/painel/primárias em camadas, cauda em penas, coxas emplumadas e três dedos com garras mais dedo traseiro",
    ],
  },
  alces: {
    status: "modelagem-definitiva",
    round: 8,
    catalogPriority: "alta",
    definitiveRound: 61,
    features: [
      "galhada larga em palma com pontas na borda superior",
      "cara longa com focinho caído e barba de pele sob a garganta",
      "cernelha alta e pernas longas e finas",
      "casco fendido",
      "definitivo (rodada 61): palma com painel e pontas em fileira sobre pedículo, narinas em fenda, linha da boca, mandíbula, barba em fios, músculos de ombro/quadril, articulações, esporões e casco fendido detalhado",
    ],
  },
  bovinos: {
    status: "modelagem-definitiva",
    round: 8,
    catalogPriority: "alta",
    definitiveRound: 61,
    features: [
      "testa larga e focinho largo (forma de referência: bovino doméstico)",
      "barbela pendente sob o pescoço",
      "chifres laterais curtos em crescente e orelhas abertas",
      "corpo largo de rebanho e casco fendido",
      "rabo fino com tufo",
      "definitivo (rodada 61): chifre com anéis e base, topete entre os chifres, narinas em fenda, linha da boca, mandíbula, barbela em fios, painéis de costela, músculos de ombro/quadril, articulações, esporões e casco fendido detalhado",
    ],
  },
  bufalos: {
    status: "modelagem-definitiva",
    round: 8,
    catalogPriority: "alta",
    definitiveRound: 60,
    features: [
      "chifres enormes varridos para trás em crescente (forma de referência: búfalo-asiático)",
      "cabeça longa e baixa com orelhas caídas",
      "corpo maciço de pele escura e pelo ralo",
      "casco fendido largo",
      "rabo com tufo",
      "definitivo (rodada 60): chifre com anéis e base larga, narinas largas em fenda, linha da boca, mandíbula, dobras de pescoço, painéis de costela, músculos de ombro/quadril, articulações, esporões e casco fendido detalhado",
    ],
  },
  iaques: {
    status: "modelagem-definitiva",
    round: 9,
    catalogPriority: "alta",
    definitiveRound: 60,
    features: [
      "saia de pelo longo pendente quase até o chão",
      "corcova sobre os ombros e cabeça baixa",
      "chifres que saem para os lados e curvam para cima e para dentro",
      "focinho largo e orelhas pequenas sob os chifres",
      "rabo espesso de pelo e casco fendido",
      "definitivo (rodada 60): saia em fios pendentes, topete entre os chifres, narinas em fenda, linha da boca, chifre com anéis, franja de garganta e das pernas, articulações, esporões e casco fendido detalhado",
    ],
  },
  renas: {
    status: "modelagem-definitiva",
    round: 9,
    catalogPriority: "alta",
    definitiveRound: 62,
    features: [
      "galhada complexa com ponta frontal sobre a testa (ambos os sexos)",
      "pescoço grosso com juba clara",
      "focinho rombudo e corpo robusto de pernas curtas",
      "casco fendido largo, aberto para neve e lama",
      "rabo curto claro",
      "definitivo (rodada 62): galhada sobre pedículo com palma frontal achatada, pontas bez e superiores, juba da garganta em fios, narinas em fenda, linha da boca, mandíbula, músculos de ombro/quadril, articulações, esporões, tufos de boleto e casco fendido detalhado",
    ],
  },
  cervos: {
    status: "modelagem-definitiva",
    round: 9,
    catalogPriority: "alta",
    definitiveRound: 62,
    features: [
      "galhada ramificada varrida para trás",
      "pescoço ereto e corpo esguio de pernas finas",
      "mancha clara na garupa e rabo curto",
      "focinho estreito e orelhas grandes",
      "casco fendido",
      "definitivo (rodada 62): galhada sobre pedículo com pontas frontal, bez e de coroa, juba curta da garganta em fios, narinas em fenda, linha da boca, mandíbula, músculos de ombro/quadril, articulações, esporões e casco fendido detalhado",
    ],
  },
  aguias: {
    status: "modelagem-definitiva",
    round: 10,
    catalogPriority: "alta",
    definitiveRound: 65,
    features: [
      "cabeça emplumada com sobrancelha marcada sobre os olhos",
      "bico forte em gancho com cera clara na base",
      "ombros largos e asas dobradas longas",
      "cauda em leque curto",
      "pernas emplumadas e garras curvas",
      "definitivo (rodada 65): fileiras de penas no peito, penas pontudas do pescoço, sobrancelha, cera, bico superior com gancho e inferior com narinas, coberturas/painel/primárias em camadas, cauda em leque de penas, coxas emplumadas e três dedos com garras longas mais dedo traseiro",
    ],
  },
  cormoroes: {
    status: "modelagem-definitiva",
    round: 10,
    catalogPriority: "alta",
    definitiveRound: 66,
    features: [
      "pescoço longo com dobra em S fechado",
      "bico fino e comprido com ponta em gancho",
      "mancha clara na garganta",
      "corpo esguio e baixo, asas rentes ao corpo",
      "cauda longa em cunha e pés palmados recuados",
      "definitivo (rodada 66): fileiras de penas no peito, crista curta, bolsa gular, anel claro no olho, bico superior/inferior com sulco de narina e gancho, coberturas/painel/primárias em camadas, cauda rígida em penas e pés totipalmados de quatro dedos recuados",
    ],
  },
  gansos: {
    status: "modelagem-definitiva",
    round: 10,
    catalogPriority: "alta",
    definitiveRound: 66,
    features: [
      "corpo pesado de pastagem e peito largo",
      "pescoço grosso ereto, mais curto que o do cisne",
      "bico triangular forte",
      "asas dobradas com barras claras",
      "cauda curta e pés palmados",
      "definitivo (rodada 66): fileiras de penas no peito e escamas de pena no pescoço, sulco da bochecha, bico triangular superior/inferior com narinas e unha, coberturas com barras claras/painel/primárias em camadas, cauda em penas e pés palmados de três dedos mais dedo traseiro",
    ],
  },
  araras: {
    status: "modelagem-definitiva",
    round: 11,
    catalogPriority: "alta",
    definitiveRound: 67,
    features: [
      "bico enorme em gancho com mandíbula inferior curta",
      "face nua clara ao redor dos olhos",
      "cauda longa graduada descendo atrás do corpo",
      "asas dobradas longas e peito ereto de papagaio",
      "pés zigodáctilos, dois dedos para frente e dois para trás",
      "definitivo (rodada 67): fileiras de penas no peito, coberturas/painel/primárias em camadas, cauda graduada em penas com faixas, face nua com linhas de penas, anel claro no olho, cera e narinas, bico superior com crista e gancho, inferior e linha da boca, pés zigodáctilos com garras",
    ],
  },
  faisoes: {
    status: "modelagem-definitiva",
    round: 11,
    catalogPriority: "alta",
    definitiveRound: 67,
    features: [
      "cauda muito longa e barrada, rente ao chão",
      "anel claro no pescoço e tufos de penas nas orelhas",
      "bochecha nua e bico curto e forte",
      "corpo de ave de chão com asas dobradas curtas",
      "pernas fortes com esporão",
      "definitivo (rodada 67): fileiras de penas no peito, coberturas com faixa clara/painel/primárias em camadas, cauda longa em penas com faixas alternadas, anel claro e escamas de pena no pescoço, tufos de orelha em fios, bochecha nua, anel no olho, bico superior/inferior com narinas e linha da boca, pernas com anéis de escama, esporão e dedos com garras",
    ],
  },
  pinguins: {
    status: "modelagem-definitiva",
    round: 11,
    catalogPriority: "alta",
    definitiveRound: 66,
    features: [
      "corpo ereto em torpedo, apoiado sobre os pés e a cauda",
      "nadadeiras rígidas ao lado do corpo",
      "barriga branca contra o dorso escuro",
      "cabeça fundida ao tronco com bico pontudo",
      "pés palmados voltados para frente",
      "definitivo (rodada 66): fileiras de escamas de pena na barriga branca, faixa branca sobre o olho varrida para trás, bochecha/garganta claras, bico superior/inferior com sulco de narina, nadadeiras com borda de ataque/fileiras de coberturas/ponta, cauda rígida em penas e pés de quatro dedos com garras",
    ],
  },
  tucanos: {
    status: "modelagem-definitiva",
    round: 12,
    catalogPriority: "alta",
    definitiveRound: 67,
    features: [
      "bico enorme e profundo, quase do tamanho do corpo, com ponta levemente curva para baixo",
      "garganta e peito claros contra o corpo escuro",
      "cauda média e quadrada atrás das asas dobradas",
      "pés zigodáctilos, dois dedos para frente e dois para trás",
      "definitivo (rodada 67): fileiras de penas na garganta clara, coberturas/painel/primárias em camadas, cauda quadrada em penas com coberturas inferiores claras, faixa escura na base do bico, anel no olho, bico superior com crista e ponta curva, inferior, linha da boca longa e serrilhas, pés zigodáctilos com garras",
    ],
  },
  patos: {
    status: "modelagem-definitiva",
    round: 12,
    catalogPriority: "alta",
    definitiveRound: 68,
    features: [
      "bico achatado em espátula, largo e arredondado na ponta",
      "corpo oval horizontal de ave aquática, peito largo",
      "barra clara do espelho nas asas dobradas",
      "cauda curta virada para cima",
      "pés palmados sob o centro do corpo",
      "definitivo (rodada 71): fileiras de penas no peito, coberturas com espelho claro entre barras escuras/painel/primárias em camadas, cauda curta pontuda levemente erguida em penas sem pena enrolada, faixa escura pelo olho sob linha clara, escamas de pena no pescoço, bico achatado curto superior/inferior com narinas, linha da boca com lamelas e unha arredondada, pés palmados de três dedos mais dedo traseiro",
    ],
  },
  galinhas: {
    status: "modelagem-definitiva",
    round: 12,
    catalogPriority: "alta",
    definitiveRound: 68,
    features: [
      "crista e barbelas (forma de referência: galinha doméstica)",
      "bico curto e pontudo de ave de chão",
      "cauda ereta em leque atrás do corpo",
      "pescoço com penas de gola e corpo roliço horizontal",
      "pernas escamosas com três dedos para frente e um para trás",
      "definitivo (rodada 68): fileiras de penas no peito e escamas de pena no pescoço, coberturas com faixa clara/painel/primárias em camadas, leque de cauda ereto em penas, crista em cinco lóbulos, barbelas, lóbulo da orelha claro, anel no olho, bico superior/inferior com narinas e linha da boca, pernas com anéis de escama, esporão e dedos com garras",
    ],
  },
  elefantes: {
    status: "modelagem-definitiva",
    round: 13,
    catalogPriority: "alta",
    definitiveRound: 63,
    features: [
      "corpo maciço com dorso alto e garupa arredondada",
      "cabeça alta com testa em cúpula e orelhas grandes abertas",
      "tromba segmentada descendo na frente, ponta curvada para trás",
      "presas curvas ao lado da boca",
      "pernas em coluna com unhas nos pés e rabo fino com tufo",
      "definitivo (rodada 63): tromba com anéis e dedo na ponta, presas com base e curva, sobrancelha/pálpebra, borda dobrada das orelhas, boca/queixo, músculos de ombro/quadril, dobras de pele, rugas nas pernas e unhas (quatro à frente, três atrás)",
    ],
  },
  rinocerontes: {
    status: "modelagem-definitiva",
    round: 13,
    catalogPriority: "alta",
    definitiveRound: 63,
    features: [
      "corpo em barril com corcova nos ombros e dobras de pele",
      "cabeça longa e baixa com lábio quadrado",
      "dois chifres nasais curvados para trás",
      "orelhas tubulares eretas",
      "pernas em coluna com três dedos e rabo com tufo",
      "definitivo (rodada 63): chifres com base e anéis, narinas em fenda, boca/lábio e mandíbula, sobrancelha, orelhas com interior e franja, dobras de pescoço/flanco, músculos de ombro/quadril, articulações e três dedos com unha por pé",
    ],
  },
  cavalos: {
    status: "modelagem-definitiva",
    round: 13,
    catalogPriority: "alta",
    definitiveRound: 63,
    features: [
      "pescoço arqueado com crina caída para um lado e topete",
      "cabeça refinada com mandíbula marcada e narinas abertas",
      "peito musculoso e garupa arredondada",
      "pernas esguias com boleto e casco único",
      "rabo longo e cheio a partir da garupa",
      "definitivo (rodada 63): crina em mechas caídas e topete em fios, narinas em vírgula, boca/queixo e mandíbula, sobrancelha, orelhas com interior, músculos de peito/ombro/quadril, costelas, articulações, castanhas, boleto e casco único com banda coronária",
    ],
  },
  zebras: {
    status: "modelagem-definitiva",
    round: 14,
    catalogPriority: "alta",
    definitiveRound: 65,
    features: [
      "corpo robusto de pescoço curto e grosso, cabeça grande",
      "crina ereta curta em faixa sobre o pescoço, listrada como o corpo",
      "focinho escuro e orelhas arredondadas",
      "listras do corpo pela pelagem (padrão listras)",
      "rabo fino com tufo escuro e casco único",
      "definitivo (rodada 65): narinas em vírgula, linha da boca, mandíbula, orelhas arredondadas com interior claro e ponta escura, crina ereta em segmentos alternados, músculos de ombro/quadril, articulações, castanhas, boleto e casco único com banda coronária",
    ],
  },
  asnos: {
    status: "modelagem-definitiva",
    round: 14,
    catalogPriority: "alta",
    definitiveRound: 65,
    features: [
      "orelhas muito longas, a leitura que separa o asno dos outros equídeos",
      "cabeça carregada baixa, focinho e barriga claros",
      "faixa dorsal escura com cruz sobre as espáduas",
      "crina curta ereta e rabo fino com tufo",
      "pernas finas com casco único pequeno",
      "definitivo (rodada 65): faixa dorsal segmentada e cruz sobre as espáduas descendo aos flancos, narinas em vírgula, linha da boca, mandíbula, anel claro no olho, orelhas longas com interior claro e borda escura, crina em segmentos, músculos de ombro/quadril, articulações, castanhas, boleto e casco único com banda coronária",
    ],
  },
  kiwis: {
    status: "modelagem-definitiva",
    round: 14,
    catalogPriority: "alta",
    definitiveRound: 68,
    features: [
      "corpo em pera inclinado, sem asas nem cauda visíveis",
      "cabeça pequena e baixa com bico muito longo e fino, curvado para baixo",
      "narinas na ponta do bico, de ave que fareja o chão",
      "plumagem solta com aspeto de pelo",
      "pernas fortes com três dedos e garras",
      "definitivo (rodada 68): fileiras de fios de plumagem solta nos flancos e no dorso sem leitura de asa, olhos pequenos com anel, aberturas de ouvido, cerdas sensoriais na base do bico, bico longo em três segmentos afunilando com sulco e narinas na ponta, coxas emplumadas, pernas com anéis de escama sem esporão e três dedos com garras mais dedo traseiro pequeno",
    ],
  },
  falcoes_pequenos: {
    status: "modelagem-definitiva",
    round: 15,
    catalogPriority: "alta",
    definitiveRound: 69,
    features: [
      "corpo esguio e ereto de ave de rapina pequena",
      "asas dobradas longas e pontudas, pontas cruzando sobre a cauda",
      "faixas malares escuras nas bochechas e cera clara na base do bico",
      "bico curto em gancho com dente lateral",
      "cauda longa e barrada, pernas nuas e garras curvas",
      "definitivo (rodada 69): fileiras de penas e barramento fino no peito claro, coberturas/painel/primárias em camadas com pontas cruzando sobre a cauda, cauda longa em penas com faixas alternadas, escamas de pena no pescoço, capuz escuro, faixa malar, sobrancelha, anel no olho, cera com tubérculo central da narina, bico superior em gancho com dente lateral, inferior e linha da boca, coxas emplumadas e garras sem esporão",
    ],
  },
  cacatuas: {
    status: "modelagem-definitiva",
    round: 15,
    catalogPriority: "alta",
    definitiveRound: 69,
    features: [
      "crista erétil em leque sobre a cabeça",
      "bico maciço e muito curvado de papagaio",
      "mancha clara na bochecha e plumagem branca sóbria",
      "cauda curta e quadrada, contra a cauda longa da arara",
      "pés zigodáctilos, dois dedos para frente e dois para trás",
      "definitivo (rodada 69): fileiras de penas no peito, coberturas/painel/primárias em camadas, cauda curta quadrada em penas com coberturas inferiores claras, escamas de pena no pescoço, mancha clara na bochecha, anel no olho, crista erétil em leque de sete penas, bico maciço com crista e gancho, mandíbula inferior, linha da boca e pés zigodáctilos com garras",
    ],
  },
  corvos: {
    status: "modelagem-definitiva",
    round: 15,
    catalogPriority: "alta",
    definitiveRound: 69,
    features: [
      "corpo pesado todo preto (forma de referência: corvo-comum)",
      "bico maciço e profundo, levemente arqueado",
      "penas eriçadas da garganta pendentes sob o bico",
      "cauda em cunha, mais larga no meio que na ponta",
      "asas dobradas longas e pernas fortes com garras",
      "definitivo (rodada 69): fileiras de penas no peito, coberturas/painel/primárias em camadas, cauda em cunha de penas com as centrais mais longas, escamas de pena no pescoço, penas eriçadas da garganta em tufos pontudos, penas da coroa varridas para trás, sobrancelha, anel no olho, cerdas nasais sobre a base do bico, bico maciço com cume arqueado, mandíbula inferior, linha da boca longa, coxas emplumadas e garras sem esporão",
    ],
  },
  papagaios: {
    status: "modelagem-definitiva",
    round: 16,
    catalogPriority: "alta",
    definitiveRound: 70,
    features: [
      "corpo roliço e ereto de papagaio de porte médio",
      "bico forte e curvo, menor que o da arara, com mandíbula inferior curta",
      "anel claro ao redor dos olhos, sem face nua nem crista",
      "cauda curta e quadrada, contra a cauda longa da arara",
      "pés zigodáctilos, dois dedos para frente e dois para trás",
      "definitivo (rodada 70): fileiras de penas no peito, coberturas/painel/primárias em camadas, cauda curta quadrada em penas com coberturas inferiores claras, escamas de pena no pescoço, fileiras de penas na coroa, bochecha, anel claro grande no olho, sobrancelha, cera com narinas, bico superior com crista e gancho, inferior e linha da boca, coxas emplumadas e pés zigodáctilos com garras",
    ],
  },
  turacos: {
    status: "modelagem-definitiva",
    round: 16,
    catalogPriority: "alta",
    definitiveRound: 70,
    features: [
      "crista arredondada sobre a cabeça, de pontas claras",
      "bico curto e grosso, sem gancho de papagaio",
      "cauda longa descendo atrás do corpo",
      "asas dobradas com painel mais escuro",
      "pés semi-zigodáctilos, dedo externo reversível",
      "definitivo (rodada 70): fileiras de penas no peito, coberturas/painel escuro/primárias em camadas, cauda longa em penas com faixa escura perto da ponta, escamas de pena no pescoço, linhas claras acima e abaixo do olho, anel no olho, crista arredondada em sete penas de pontas claras, bico curto e grosso com crista, narinas, mandíbula inferior e linha da boca, coxas emplumadas e pés semi-zigodáctilos com dedo externo reversível",
    ],
  },
  gralhas: {
    status: "modelagem-definitiva",
    round: 16,
    catalogPriority: "alta",
    definitiveRound: 70,
    features: [
      "corpo compacto de corvídeo pequeno (forma de referência: gralha-de-nuca-cinzenta)",
      "nuca e lados do pescoço cinzentos sob a coroa preta",
      "olho claro e bico curto e robusto",
      "cauda quadrada, contra a cauda em cunha do corvo",
      "asas dobradas longas e pernas fortes com garras",
      "definitivo (rodada 70): fileiras de penas no peito, coberturas/painel/primárias em camadas, cauda quadrada em penas de comprimento parelho com coberturas inferiores, capuz cinzento da nuca em fileiras de penas sob a coroa preta, escamas de pena no pescoço, sobrancelha, olho claro com pupila, bico curto e robusto com cume arqueado, mandíbula inferior, linha da boca longa, cerdas nasais, coxas emplumadas e garras sem esporão",
    ],
  },
  marrecos: {
    status: "modelagem-definitiva",
    round: 17,
    catalogPriority: "alta",
    definitiveRound: 71,
    features: [
      "corpo compacto e horizontal de pato de superfície, menor que o pato doméstico",
      "cabeça redonda com faixa escura pelo olho e bico curto achatado",
      "espelho claro na asa dobrada",
      "cauda curta e pontuda, levemente erguida",
      "pés palmados sob o centro do corpo",
      "definitivo (rodada 68): fileiras de penas no peito, coberturas com espelho claro/painel/primárias em camadas, cauda curta virada para cima em penas com pena enrolada, anel claro no olho, bico achatado superior/inferior com narinas, linha da boca com lamelas e unha arredondada, pés palmados de três dedos mais dedo traseiro",
    ],
  },
  perdizes: {
    status: "modelagem-definitiva",
    round: 17,
    catalogPriority: "alta",
    definitiveRound: 71,
    features: [
      "corpo roliço em pera de ave de chão, sem crista nem barbela",
      "cabeça pequena com bico curto e curvo para baixo",
      "flancos barrados sob as asas curtas dobradas",
      "cauda curta segurada para baixo, contra o leque ereto da galinha",
      "pernas fortes de ave corredora com três dedos para frente",
      "definitivo (rodada 71): fileiras de penas no peito, coberturas/painel/primárias em camadas sobre flancos barrados, cauda curta para baixo em penas com coberturas inferiores claras, garganta clara, anel no olho e sobrancelha, escamas de pena no pescoço, bico curto curvo para baixo superior/inferior com linha da boca, coxas emplumadas e pernas com anéis de escama sem esporão",
    ],
  },
  pombos: {
    status: "modelagem-definitiva",
    round: 17,
    catalogPriority: "alta",
    definitiveRound: 71,
    features: [
      "corpo roliço com peito largo e cabeça pequena (forma de referência: pombo-da-rocha)",
      "bico curto com cera clara na base",
      "brilho do pescoço lido pelo sombreamento sobre a plumagem cinza-azulada",
      "duas barras escuras nas asas dobradas",
      "cauda longa e quadrada e pés avermelhados pelo sombreamento",
      "definitivo (rodada 71): fileiras de penas no peito, coberturas/painel/primárias em camadas com duas barras escuras nas asas, cauda quadrada em penas com faixa escura na ponta e coberturas inferiores, escamas iridescentes no pescoço pelo sombreamento, anel claro no olho, cera clara em dois lóbulos, bico curto superior/inferior com linha da boca, coxas emplumadas e pés avermelhados sem esporão",
    ],
  },
  cucos: {
    status: "modelagem-definitiva",
    round: 18,
    catalogPriority: "alta",
    definitiveRound: 72,
    features: [
      "corpo esguio e horizontal de cuco-comum, forma de referência do catálogo",
      "asas dobradas longas e pontudas sobre o dorso",
      "cauda longa e graduada com manchas claras",
      "partes inferiores claras com barras escuras pelo sombreamento",
      "bico fino levemente curvo e pés zigodáctilos",
      "definitivo (rodada 72): fileiras de penas no peito e barras escuras nas partes inferiores claras, asas longas pontudas em coberturas/painel/primárias com pontas varrendo para a cauda, cauda longa graduada em penas com manchas claras e coberturas inferiores, escamas de pena no pescoço, anel claro no olho e sobrancelha, bico fino levemente curvo superior/inferior com linha da boca, coxas emplumadas e pés zigodáctilos com garras",
    ],
  },
  corujas_pequenas: {
    status: "modelagem-definitiva",
    round: 18,
    catalogPriority: "alta",
    definitiveRound: 72,
    features: [
      "corpo compacto e ereto de coruja de pequeno porte",
      "disco facial largo voltado para frente, sem tufos de orelha",
      "olhos frontais grandes e bico curto e curvo no centro do disco",
      "asas dobradas arredondadas e cauda curta",
      "pernas emplumadas com garras curvas",
      "definitivo (rodada 72): fileiras de penas no peito com manchas claras, asas arredondadas em coberturas/painel/primárias com manchas claras nas coberturas, cauda curta quadrada em penas com faixa escura na ponta, disco facial pálido com aro escuro, sobrancelha em V clara, olhos frontais grandes com pupila, manchas na coroa, bico curto em gancho superior/inferior com linha da boca, coxas/pernas emplumadas com anéis e garras curvas",
    ],
  },
  rolinhas: {
    status: "modelagem-definitiva",
    round: 18,
    catalogPriority: "alta",
    definitiveRound: 72,
    features: [
      "corpo esguio de rolinha, mais leve que o pombo-da-rocha",
      "cabeça pequena e mancha lateral do pescoço pelo sombreamento",
      "asas dobradas com desenho escamoso pelo sombreamento",
      "cauda longa em cunha com pontas claras",
      "bico curto e fino e pés avermelhados pelo sombreamento",
      "definitivo (rodada 72): fileiras de penas no peito, asas em coberturas/painel/primárias com desenho escamoso de bordas claras, cauda longa em cunha em penas com pontas claras e coberturas inferiores, escamas de pena no pescoço, mancha lateral escura do pescoço com pontos claros, anel claro no olho e sobrancelha, cera na base do bico curto fino superior/inferior com linha da boca, coxas emplumadas e pés avermelhados sem esporão",
    ],
  },
  gnus: {
    status: "modelagem-definitiva",
    round: 19,
    catalogPriority: "alta",
    definitiveRound: 91,
    features: [
      "dianteira maciça com corcova nos ombros e dorso inclinado para a traseira menor (forma de referência: gnu-azul)",
      "chifres curvos para fora, para baixo e para cima, com base larga na testa",
      "cara longa e escura, crina ereta e barba sob a garganta",
      "listras verticais no flanco pela pelagem",
      "pernas finas, cauda longa com tufo e casco fendido",
      "definitivo (rodada 91): massas suaves, músculos de ombro/quadril, listras verticais no flanco pelo sombreamento, crina ereta em mechas com franja, sobrancelhas e olhos com anel, focinho/mandíbula/linha da boca/narinas, barba em mechas, chifres com base e anéis de crescimento, orelhas com interior claro, cauda com tufo em mechas e pernas definitivas de rebanho com articulações, esporões e casco fendido",
    ],
  },
  avestruzes: {
    status: "modelagem-definitiva",
    round: 19,
    catalogPriority: "alta",
    definitiveRound: 91,
    features: [
      "corpo enorme e horizontal com asas caídas e plumas claras nas pontas (forma de referência: avestruz-comum)",
      "pescoço nu muito longo e cabeça pequena, sinal diagnóstico exagerado",
      "bico achatado e olhos grandes nas laterais da cabeça",
      "cauda de plumas claras atrás do corpo",
      "pernas nuas longas e pés de apenas dois dedos, o maior com garra",
      "definitivo (rodada 91): massas suaves, asas caídas em coberturas/painel/primárias com faixa e pontas claras de pluma, cauda em leque de plumas claras, fileiras de penas no peito, pescoço nu com anéis de dobra de pele, cabeça pequena com bico achatado superior/inferior, linha da boca, narinas, olhos enormes com anel claro e cílios, coxas emplumadas, pernas nuas com articulação e escamas e pés de apenas dois dedos, o maior com garra e sulco de unha",
    ],
  },
  ovelhas: {
    status: "modelagem-definitiva",
    round: 19,
    catalogPriority: "alta",
    definitiveRound: 91,
    features: [
      "nuvem de lã exagerada com gomos no dorso e nos flancos (forma de referência: ovelha doméstica)",
      "cara estreita e escura sob o topete de lã",
      "orelhas longas e caídas ao lado da cara",
      "pernas finas e escuras com casco fendido",
      "cauda lanosa curta atrás do corpo",
      "definitivo (rodada 91): massas suaves sob nuvem de lã em gomos alternados no dorso e nos flancos com pontas pendentes, lã do peito com franja, cara estreita escura com olhos de anel claro, focinho/mandíbula/linha da boca/narinas, topete de lã em gomos, orelhas longas caídas com interior claro, cauda lanosa em mechas e pernas finas escuras com articulações, esporões e casco fendido",
    ],
  },
  kudu: {
    status: "modelagem-definitiva",
    round: 20,
    catalogPriority: "alta",
    definitiveRound: 92,
    features: [
      "chifres em espiral exagerados em segmentos torcidos (forma de referência: kudu-maior)",
      "orelhas enormes abertas ao lado da cabeça estreita",
      "listras verticais claras no flanco pela pelagem e marcas claras nas pernas",
      "franja sob a garganta e pescoço e cernelha marcados",
      "pernas longas e finas, cauda com tufo e casco fendido",
      "definitivo (rodada 92): massas suaves, crista dorsal em fileiras, músculos de ombro/quadril, listras verticais claras no flanco pelo sombreamento, franja da garganta em mechas, divisa clara entre os olhos e bochechas claras, sobrancelhas e olhos com anel, focinho/mandíbula/linha da boca/narinas, orelhas enormes com interior claro, chifres em espiral com base e anéis de crescimento, cauda com tufo em mechas e pernas definitivas de rebanho com marcas claras, articulações, esporões e casco fendido",
    ],
  },
  emas: {
    status: "modelagem-definitiva",
    round: 20,
    catalogPriority: "alta",
    definitiveRound: 92,
    features: [
      "corpo felpudo cinza-acastanhado com penas caídas e asas pequenas quase escondidas",
      "pescoço longo emplumado em S, contra o pescoço nu do avestruz",
      "cabeça pequena com bico achatado",
      "sem leque de cauda de plumas claras",
      "pernas longas e pés de três dedos com garras",
      "definitivo (rodada 92): massas suaves, dorso felpudo em fileiras, asas pequenas em coberturas/painel/primárias quase escondidas nos flancos com saia de penas caídas em mechas, tufo traseiro escuro sem leque claro, fileiras de penas no peito, pescoço em S emplumado com fileiras de penas, cabeça pequena com bico achatado superior/inferior, linha da boca, narinas e olhos com anel claro, coxas emplumadas, pernas nuas com articulação e escamas e pés de três dedos com garras e sulco de unha",
    ],
  },
  cabras: {
    status: "modelagem-definitiva",
    round: 20,
    catalogPriority: "alta",
    definitiveRound: 92,
    features: [
      "chifres varridos para trás em cimitarra (forma de referência: cabra doméstica)",
      "barba longa exagerada sob o queixo e olhos com pupila horizontal pelo sombreamento",
      "orelhas horizontais ao lado da cara estreita",
      "pelagem áspera com saia no flanco, contra a nuvem de lã da ovelha",
      "cauda curta ereta, pernas finas e casco fendido",
      "definitivo (rodada 92): massas suaves, crista dorsal áspera em fileiras, músculos de ombro/quadril, saia de pelo áspero nos flancos em mechas pendentes, mechas nas bochechas, sobrancelhas e olhos de pupila horizontal com anel claro, focinho/mandíbula/linha da boca/narinas, barba longa em mechas, orelhas horizontais com interior claro, chifres em cimitarra varridos para trás com base e anéis de crescimento, cauda curta ereta em mechas e pernas definitivas de rebanho com articulações, esporões e casco fendido",
    ],
  },
  pelicanos: {
    status: "modelagem-definitiva",
    round: 21,
    catalogPriority: "alta",
    definitiveRound: 93,
    features: [
      "bico enorme exagerado com bolsa pendurada sob a mandíbula (forma de referência: pelicano de grande porte)",
      "pescoço grosso recolhido em S contra o corpo pesado",
      "asas dobradas longas sobre o dorso e cauda curta",
      "pernas curtas e pés palmados com os quatro dedos unidos",
      "plumagem clara com dorso sombreado pela pelagem",
      "definitivo (rodada 93): massas suaves, asas dobradas em coberturas/painel/primárias com faixa clara e saia de primárias, fileiras no dorso e peito, cauda quadrada em penas com coberturas inferiores claras, pescoço grosso em S com fileiras de escamas de pena, crista desgrenhada, olhos com anel sob sobrancelha e loro nu, bico enorme com cume, sulcos de narina, unha em gancho, trilhos da mandíbula inferior e bolsa pendurada exagerada com fileiras de dobra, coxas emplumadas e pés palmados com os quatro dedos unidos",
    ],
  },
  grous: {
    status: "modelagem-definitiva",
    round: 21,
    catalogPriority: "alta",
    definitiveRound: 93,
    features: [
      "pescoço longo e reto com cabeça pequena e coroa avermelhada pelo sombreamento (forma de referência: grou de grande porte)",
      "bico longo em adaga, reto e pontudo",
      "tufo de penas caídas atrás do corpo, como uma cauda falsa exagerada",
      "corpo esguio com asas dobradas e cauda verdadeira curta escondida",
      "pernas muito longas e pés de três dedos dianteiros",
      "definitivo (rodada 93): massas suaves, asas dobradas em coberturas/painel/primárias com faixa escura e saia de primárias, fileiras no dorso e peito, tufo traseiro de terciárias caídas em cones de pluma com franja, pescoço longo e reto escuro com fileiras de escamas de pena, coroa avermelhada e bochechas claras pelo sombreamento, olhos com anel e loro escuro, bico em adaga superior/inferior com cume, sulcos de narina e linha da boca, coxas emplumadas, pernas nuas muito longas com articulação e anéis de escama e pés de três dedos dianteiros com garras e dedo traseiro pequeno",
    ],
  },
  casuares: {
    status: "modelagem-definitiva",
    round: 21,
    catalogPriority: "alta",
    definitiveRound: 93,
    features: [
      "capacete ósseo alto exagerado sobre a cabeça (forma de referência: casuar-do-sul)",
      "pescoço nu sombreado com duas barbelas penduradas",
      "corpo pesado de penas pretas com aspecto de pelo e asas minúsculas escondidas",
      "sem cauda visível atrás do corpo",
      "pernas poderosas de três dedos, o interno com garra em adaga exagerada",
      "definitivo (rodada 93): massas suaves sob penas pretas com aspecto de pelo em fileiras no dorso, faixa e mechas nos flancos, massa traseira sem cauda visível com franja, asas vestigiais minúsculas com espinhos de ráquis nus, fileiras no peito, pescoço nu claro com anéis de dobra de pele e duas barbelas penduradas com ponta, bochechas nuas, olhos com anel sob sobrancelha, capacete ósseo alto em leque com fileiras de crista, bico curto e robusto superior/inferior com sulcos de narina e linha da boca, coxas poderosas, pernas nuas com articulação e escamas e pés de três dedos com garra em adaga exagerada no dedo interno",
    ],
  },
  leoes: {
    status: "modelagem-definitiva",
    round: 22,
    catalogPriority: "alta",
    definitiveRound: 94,
    features: [
      "juba enorme e escura emoldurando a cara, sinal diagnóstico exagerado (forma de referência: leão)",
      "focinho quadrado, queixo claro e orelhas arredondadas dentro da juba pelo sombreamento",
      "corpo musculoso de peito largo e garupa mais estreita",
      "patas grandes com dedos e garras recolhidas pelo sombreamento",
      "cauda longa e fina com tufo escuro na ponta",
      "definitivo (rodada 94): massas suaves, juba escura enorme em camadas com painéis laterais, mechas e franja no peito emoldurando a cara, testa, olhos com anel, orelhas arredondadas espiando da juba, bochechas, almofadas de vibrissas, focinho quadrado com narinas, linha da boca e queixo claro, fileiras no dorso, cauda longa e fina com tufo escuro e mechas, pernas em coluna com articulações, patas enormes, fileiras de dedos e garras curtas",
    ],
  },
  tigres: {
    status: "modelagem-definitiva",
    round: 22,
    catalogPriority: "alta",
    definitiveRound: 94,
    features: [
      "corpo longo e musculoso com listras pela pelagem (forma de referência: tigre)",
      "bochechas claras emoldurando a cara, sem juba",
      "cabeça larga com focinho curto, orelhas arredondadas e olhos frontais",
      "patas enormes com dedos marcados",
      "cauda grossa e longa com anéis pelo sombreamento",
      "definitivo (rodada 94): massas suaves, pescoço grosso, bochechas claras enormes em painéis e mechas emoldurando a cara sem juba, cabeça larga com testa, olhos com anel, orelhas arredondadas de interior claro, almofadas de vibrissas, focinho curto com narinas, linha da boca e queixo claro, fileiras no dorso, cauda grossa em segmentos com anéis escuros e mechas claras na ponta, pernas musculosas com articulações, patas enormes, fileiras de dedos e garras curtas",
    ],
  },
  ursos_pardos: {
    status: "modelagem-definitiva",
    round: 22,
    catalogPriority: "alta",
    definitiveRound: 94,
    features: [
      "corcova muscular sobre os ombros, sinal diagnóstico exagerado (forma de referência: urso-pardo)",
      "cara côncava com focinho longo e claro e orelhas pequenas e redondas",
      "corpo maciço e peludo, mais alto na dianteira que na garupa",
      "pés plantígrados longos com garras dianteiras exageradas",
      "cauda muito curta escondida na garupa",
      "definitivo (rodada 94): massas suaves, corcova muscular sobre os ombros mais alta que a garupa, fileiras de pelo grisalho na corcova e no dorso inclinado, saia e mechas nos flancos, músculos de ombro e quadril, dobra de pescoço, cara côncava com testa, sobrancelhas, olhos com anel, orelhas pequenas e redondas de interior claro, focinho claro com narinas, linha da boca e queixo, cauda muito curta escondida na garupa, pernas em coluna com articulações, pés plantígrados longos, fileiras de dedos e garras dianteiras longas e grossas de escavar",
    ],
  },
  orix: {
    status: "modelagem-definitiva",
    round: 23,
    catalogPriority: "alta",
    definitiveRound: 96,
    features: [
      "chifres longos e retos em rapieira, quase verticais, sinal diagnóstico exagerado (forma de referência: órix/gemsbok)",
      "máscara escura na cara clara, com faixa pelo focinho e olhos pelo sombreamento",
      "corpo pálido e robusto com dorso reto e pescoço grosso",
      "marcas escuras nas pernas e casco fendido",
      "cauda longa com tufo escuro na ponta",
      "definitivo (rodada 96): massas suaves, fileiras de pelo no dorso, músculos de ombro/quadril, faixa escura nos flancos com fileiras claras abaixo, pescoço grosso com crina curta escura e fileiras de pelo, máscara escura segmentada (faixa da testa, manchas nos olhos e banda do focinho) sobre bochechas claras, anel no olho sob sobrancelha, focinho com narinas e linha da boca, orelhas largas de interior claro, chifres em rapieira quase verticais com base e anéis, cauda longa com tufo escuro em fios, articulações, meias escuras e casco fendido detalhado",
    ],
  },
  ibex: {
    status: "modelagem-definitiva",
    round: 23,
    catalogPriority: "alta",
    definitiveRound: 96,
    features: [
      "chifres enormes em cimitarra com nervuras transversais, sinal diagnóstico exagerado (forma de referência: íbex-alpino)",
      "corpo compacto e musculoso de cabra de montanha, com barba curta",
      "cara estreita, orelhas pequenas e olhos com pupila horizontal pelo sombreamento",
      "pernas fortes e escuras com casco fendido",
      "cauda curta atrás do corpo",
      "definitivo (rodada 96): massas suaves, crista de pelo áspero no dorso com fileiras, músculos de ombro/quadril, saia de pelo nos flancos em mechas pendentes, pescoço grosso com mechas nas bochechas, cara estreita com pupila horizontal em anel claro sob sobrancelha, focinho com narinas e linha da boca, barba curta em fios, orelhas pequenas de interior claro, chifres enormes em cimitarra de três segmentos com base e nervuras transversais exageradas, cauda curta escura em fios, articulações, pernas escuras e casco fendido detalhado — sem a barba longa nem a cauda ereta da cabra",
    ],
  },
  flamingos: {
    status: "modelagem-definitiva",
    round: 23,
    catalogPriority: "alta",
    definitiveRound: 95,
    features: [
      "pescoço longo em S e bico bruscamente dobrado para baixo, sinal diagnóstico exagerado (forma de referência: flamingo)",
      "corpo horizontal rosado com asas dobradas e penas de voo escuras pelo sombreamento",
      "cauda curta atrás do corpo",
      "pernas em palafita muito longas, com articulação do tornozelo marcada",
      "pés palmados de três dedos dianteiros",
      "definitivo (rodada 95): massas suaves, coberturas/painel/primárias em camadas com penas de voo escuras, cauda quadrada em penas, fileiras de penas no peito/flancos/dorso, pescoço em S segmentado com escamas de pena, loro claro, anel no olho, bico dobrado com base clara profunda, sulco de narina, linha da boca e ponta escura para baixo, pernas em palafita com articulação marcada, anéis de escama e pés palmados de três dedos com garras mais dedo traseiro",
    ],
  },
  impala: {
    status: "modelagem-definitiva",
    round: 24,
    catalogPriority: "alta",
    definitiveRound: 96,
    features: [
      "chifres em lira com nervuras, sinal diagnóstico exagerado (forma de referência: impala)",
      "corpo esguio de antílope saltador, pescoço fino e orelhas grandes",
      "listras escuras nas coxas e na garupa pelo sombreamento, ventre claro",
      "anéis claros ao redor dos olhos e focinho estreito pelo sombreamento",
      "pernas finas e longas com casco fendido e cauda curta",
      "definitivo (rodada 96): massas suaves, fileiras de pelo no dorso, músculos de ombro/quadril, listras escuras verticais nas coxas e na garupa com fileiras claras nos flancos, pescoço fino com garganta clara e fileiras de pelo, anéis claros grandes ao redor dos olhos sob sobrancelha, bochechas claras, focinho com narinas e linha da boca, orelhas grandes de interior claro, chifres em lira de três segmentos divergentes com base e nervuras, cauda curta clara com faixa escura e tufo em fios, articulações, faixas claras nas pernas e casco fendido detalhado — sem a faixa de flanco nem as listras faciais da gazela",
    ],
  },
  gazelas: {
    status: "modelagem-definitiva",
    round: 24,
    catalogPriority: "alta",
    definitiveRound: 95,
    features: [
      "chifres finos, anelados e levemente curvados para trás, sinal diagnóstico exagerado (forma de referência: gazela de porte médio)",
      "faixa escura no flanco e garupa clara pelo sombreamento",
      "listras faciais do olho ao focinho pelo sombreamento",
      "corpo leve e esguio, pescoço fino e orelhas grandes",
      "pernas finas com casco fendido e cauda curta de ponta escura",
      "definitivo (rodada 95): massas suaves, fileiras de pelo no dorso, músculos de ombro/quadril, faixa escura nos flancos com fileiras claras abaixo, pescoço fino com garganta clara e fileiras de pelo, listras faciais, bochechas claras, anel no olho sob sobrancelha, focinho com narinas e linha da boca, orelhas grandes de interior claro, chifres finos anelados inclinados para trás com base e anéis, cauda curta com tufo escuro em fios, articulações, faixas claras nas pernas e casco fendido detalhado",
    ],
  },
  cegonhas: {
    status: "modelagem-definitiva",
    round: 24,
    catalogPriority: "alta",
    definitiveRound: 95,
    features: [
      "bico longo, reto e pontudo, sinal diagnóstico exagerado (forma de referência: cegonha-branca)",
      "corpo branco com penas de voo pretas nas asas dobradas pelo sombreamento",
      "pescoço longo levemente em S e cabeça pequena",
      "cauda curta atrás do corpo",
      "pernas em palafita muito longas com pés de três dedos dianteiros",
      "definitivo (rodada 95): massas suaves, coberturas/painel/primárias em camadas com penas de voo pretas em três faixas, cauda quadrada em penas, fileiras de penas no peito/flancos/dorso, pescoço longo em S raso com escamas de pena, loro escuro, anel no olho, bico reto em adaga superior/inferior com cume, sulcos de narina e linha da boca, pernas em palafita com articulação marcada, anéis de escama e pés de três dedos espalmados com garras mais dedo traseiro",
    ],
  },
  pica_paus: {
    status: "modelagem-definitiva",
    round: 25,
    catalogPriority: "alta",
    definitiveRound: 73,
    features: [
      "postura diagonal de quem se apoia num tronco, sinal diagnóstico exagerado (forma de referência: pica-pau de porte médio)",
      "cauda rígida em cunha servindo de escora atrás do corpo",
      "bico reto em formão e nuca marcada pelo sombreamento",
      "asas dobradas barradas pelo sombreamento",
      "pés zigodáctilos, dois dedos para frente e dois para trás",
      "definitivo (rodada 73): fileiras de penas no peito, asas ao longo da diagonal em coberturas/painel/primárias com barras claras, cauda rígida em cunha em penas com faixa clara e coberturas inferiores, escamas de pena no pescoço, nuca escura, bochecha clara, faixa malar escura, anel claro no olho, bico em formão superior com crista/inferior com linha da boca e pés zigodáctilos com garras",
    ],
  },
  poupas: {
    status: "modelagem-definitiva",
    round: 25,
    catalogPriority: "alta",
    definitiveRound: 73,
    features: [
      "leque de crista exagerado sobre a cabeça (forma de referência: poupa-eurasiática)",
      "bico longo, fino e curvado para baixo",
      "asas e cauda com barras claras e escuras pelo sombreamento",
      "corpo arenoso com pescoço curto e cabeça pequena",
      "pernas curtas de ave que procura alimento no chão",
      "definitivo (rodada 73): fileiras de penas no peito, asas em coberturas/painel/primárias com barras claras largas, cauda quadrada em penas escura com faixa clara e coberturas inferiores, escamas de pena no pescoço, faixa escura no olho e anel claro, crista em leque de sete penas com faixa clara e ponta escura, bico longo fino curvado para baixo superior/inferior com linha da boca e pés sem esporão",
    ],
  },
  codornas: {
    status: "modelagem-definitiva",
    round: 25,
    catalogPriority: "alta",
    definitiveRound: 73,
    features: [
      "corpo redondo e baixo de ave de chão, sinal diagnóstico exagerado (forma de referência: codorna)",
      "manto riscado e flancos barrados pelo sombreamento",
      "cabeça pequena e baixa com bico curto e grosso",
      "cauda curtíssima, quase escondida atrás do corpo",
      "pernas fortes de ave corredora com três dedos para frente",
      "definitivo (rodada 73): fileiras de penas no peito, riscos claros no manto, asas curtas em coberturas/painel/primárias sobre flancos barrados, cauda curtíssima em penas com coberturas inferiores, escamas de pena no pescoço, faixa clara na coroa e sobre o olho, garganta e faixa da bochecha escuras, anel claro no olho, bico curto e grosso superior/inferior com linha da boca e pés corredores sem esporão",
    ],
  },
  martins_pescadores: {
    status: "modelagem-definitiva",
    round: 26,
    catalogPriority: "alta",
    definitiveRound: 74,
    features: [
      "cabeça enorme exagerada sobre o corpo roliço e compacto (forma de referência: martim-pescador)",
      "bico longo em adaga, reto e pontudo, sinal diagnóstico exagerado",
      "peito e bochechas claros pelo sombreamento contra o dorso azul-esverdeado sóbrio",
      "asas dobradas curtas e arredondadas com pintas claras pelo sombreamento",
      "cauda curtíssima e pernas muito curtas com pés sindáctilos",
      "definitivo (rodada 74): fileiras de penas no peito claro, asas curtas em coberturas/painel/primárias com pintas claras, cauda curtíssima em penas com coberturas inferiores, escamas de pena no pescoço, coroa barrada, bochecha quente e mancha branca no pescoço, anel claro no olho, bico em adaga superior/inferior com cume, narinas e linha da boca e pés sindáctilos com dedos fundidos na base",
    ],
  },
  periquitos: {
    status: "modelagem-definitiva",
    round: 26,
    catalogPriority: "alta",
    definitiveRound: 74,
    features: [
      "bico curto e curvo em gancho com cera clara na base (forma de referência: periquito)",
      "manchas nas bochechas e garganta pelo sombreamento",
      "cauda muito longa, fina e pontuda descendo atrás do corpo, sinal diagnóstico exagerado",
      "asas dobradas longas e pontudas com barras pelo sombreamento",
      "corpo esguio e ereto de papagaio pequeno, pés zigodáctilos",
      "definitivo (rodada 74): fileiras de penas no peito, asas longas em coberturas/painel/primárias com barras, cauda muito longa graduada em penas com coberturas inferiores, escamas de pena no pescoço, coroa/nuca barradas, manchas na bochecha e na garganta, anel claro no olho, cera clara com narinas, bico em gancho superior/inferior com linha da boca e pés zigodáctilos",
    ],
  },
  andorinhoes: {
    status: "modelagem-definitiva",
    round: 26,
    catalogPriority: "alta",
    definitiveRound: 74,
    features: [
      "corpo em torpedo aerodinâmico com cabeça fundida ao tronco (forma de referência: andorinhão de porte médio)",
      "asas dobradas muito longas e estreitas em foice, cruzando sobre a cauda, sinal diagnóstico exagerado",
      "cauda curta e bifurcada, com entalhe central",
      "bico minúsculo com abertura larga pelo sombreamento e garganta clara",
      "pernas curtíssimas e pés com todos os dedos voltados para frente",
      "definitivo (rodada 74): fileiras de penas no peito, asas em foice em coberturas/painel/primárias com pontas cruzando sobre a cauda, cauda bifurcada em penas com entalhe central e coberturas inferiores, escamas de pena no pescoço, coroa achatada, garganta clara, anel claro no olho, bico minúsculo superior/inferior com narinas sobre abertura larga e pés pamprodáctilos com todos os dedos para frente",
    ],
  },
  cotovias: {
    status: "modelagem-definitiva",
    round: 27,
    catalogPriority: "alta",
    definitiveRound: 75,
    features: [
      "crista curta erétil sobre a cabeça, sinal diagnóstico exagerado (forma de referência: cotovia)",
      "garra posterior muito longa e reta nos pés de ave de chão",
      "manto e peito riscados pelo sombreamento, sobrancelha clara",
      "asas dobradas longas e pontudas e cauda com bordas externas claras",
      "bico fino e reto de ave que procura alimento no chão",
      "definitivo (rodada 75): fileiras de penas no peito riscado, riscos escuros no manto, asas longas em coberturas/painel/primárias com barra clara, cauda quadrada em penas com bordas externas claras e coberturas inferiores, escamas de pena no pescoço, crista erétil em cinco penas, sobrancelha clara, faixa na bochecha, anel claro no olho, bico fino superior/inferior com narinas e linha da boca, coxas emplumadas e pés de chão com garra posterior muito longa e reta",
    ],
  },
  andorinhas: {
    status: "modelagem-definitiva",
    round: 27,
    catalogPriority: "alta",
    definitiveRound: 75,
    features: [
      "cauda profundamente bifurcada com filetes longos, sinal diagnóstico exagerado (forma de referência: andorinha)",
      "partes inferiores claras pelo sombreamento contra o dorso escuro azulado sóbrio",
      "garganta marcada pelo sombreamento e bico minúsculo",
      "asas dobradas longas e pontudas, sem a foice do andorinhão",
      "pernas curtas de ave quase sempre em voo",
      "definitivo (rodada 75): fileiras de penas no peito claro, asas longas pontudas em coberturas/painel/primárias sem a foice do andorinhão, cauda profundamente bifurcada em penas com filetes longos, manchas claras e coberturas inferiores, escamas de pena no pescoço, capuz escuro, garganta castanha, faixa escura no peito, anel claro no olho, bico minúsculo superior/inferior com narinas sobre abertura larga e pés curtos de poleiro",
    ],
  },
  pardais: {
    status: "modelagem-definitiva",
    round: 27,
    catalogPriority: "alta",
    definitiveRound: 75,
    features: [
      "bico cônico enorme de comedor de sementes, sinal diagnóstico exagerado (forma de referência: pardal-doméstico)",
      "babador preto na garganta e no peito pelo sombreamento",
      "coroa cinzenta e nuca castanha pelo sombreamento sobre a cabeça grande",
      "barra clara nas asas dobradas pelo sombreamento",
      "corpo roliço e cauda curta e quadrada",
      "definitivo (rodada 75): fileiras de penas no peito, asas em coberturas/painel/primárias com barra clara e riscos escuros, cauda curta quadrada em penas com coberturas inferiores, escamas de pena no pescoço, coroa cinzenta, nuca e faixa no olho castanhas, bochecha clara, anel claro no olho, babador preto em fileiras de penas, bico cônico enorme superior/inferior com cume, narinas e linha da boca, coxas emplumadas e pés curtos de salto",
    ],
  },
  tentilhoes: {
    status: "modelagem-definitiva",
    round: 28,
    catalogPriority: "alta",
    definitiveRound: 76,
    features: [
      "duas barras brancas largas nas asas dobradas, sinal diagnóstico exagerado (forma de referência: tentilhão)",
      "bordas externas brancas da cauda bifurcada pelo sombreamento",
      "capuz e nuca azul-ardósia e peito rosado pelo sombreamento",
      "bico cônico robusto de comedor de sementes, menor que o do pardal",
      "corpo esguio de ave de poleiro, sem babador",
      "definitivo (rodada 76): fileiras de penas no peito rosado, asas em coberturas/painel/primárias com duas barras brancas largas e riscos escuros, cauda bifurcada em penas com bordas externas brancas e coberturas inferiores, escamas de pena no pescoço, capuz e nuca azul-ardósia, bochecha rosada, anel claro no olho, bico cônico robusto superior/inferior com cume, narinas e linha da boca, coxas emplumadas e pés curtos de poleiro"
    ],
  },
  canarios: {
    status: "modelagem-definitiva",
    round: 28,
    catalogPriority: "alta",
    definitiveRound: 76,
    features: [
      "corpo amarelo-esverdeado liso e sóbrio, sinal diagnóstico exagerado (forma de referência: canário)",
      "cauda profundamente bifurcada com entalhe central",
      "dorso levemente riscado pelo sombreamento, peito liso claro",
      "bico cônico curto e pontudo",
      "asas dobradas longas alcançando a base da cauda",
      "definitivo (rodada 76): fileiras de penas no peito liso claro, dorso riscado, asas longas em coberturas/painel/primárias sem barra alcançando a base da cauda, cauda profundamente bifurcada em penas com entalhe central largo e coberturas inferiores, escamas de pena no pescoço, cabeça lisa amarelo-esverdeada com riscos na coroa, anel claro no olho, bico cônico curto e pontudo superior/inferior com cume, narinas e linha da boca, coxas emplumadas e pés curtos de poleiro"
    ],
  },
  pintassilgos: {
    status: "modelagem-definitiva",
    round: 28,
    catalogPriority: "alta",
    definitiveRound: 76,
    features: [
      "máscara facial enorme e escura pelo sombreamento, sinal diagnóstico exagerado (forma de referência: pintassilgo)",
      "asas dobradas quase pretas com uma barra larga clara pelo sombreamento",
      "cabeça com bochechas claras e nuca escura pelo sombreamento",
      "bico cônico longo e pontudo de comedor de sementes de cardo",
      "cauda bifurcada com manchas claras nas pontas pelo sombreamento",
      "definitivo (rodada 76): fileiras de penas no peito claro, asas quase pretas em coberturas/painel/primárias com uma barra larga clara, cauda bifurcada escura em penas com manchas claras nas pontas e coberturas inferiores, escamas de pena no pescoço, máscara facial enorme e escura, bochechas claras, coroa e nuca escuras, anel claro no olho, bico cônico longo e pontudo superior/inferior com cume, narinas e linha da boca, coxas emplumadas e pés curtos de poleiro"
    ],
  },
  beija_flores: {
    status: "modelagem-definitiva",
    round: 29,
    catalogPriority: "alta",
    definitiveRound: 77,
    features: [
      "bico-agulha enorme e reto, sinal diagnóstico exagerado (forma de referência: beija-flor)",
      "asas levantadas e borradas acima do corpo minúsculo em postura de voo parado",
      "garganta escura iridescente pelo sombreamento sobre o peito claro",
      "cauda bifurcada e pés curtíssimos quase escondidos",
      "corpo verde sóbrio inclinado, sem pose de ave de poleiro",
      "definitivo (rodada 77): fileiras de penas no peito claro, gorja escura em fileiras de escamas, asas levantadas em coberturas/painel/primárias com fileiras de coberturas, cauda bifurcada em penas com manchas claras nas pontas e coberturas inferiores, escamas de pena no pescoço, coroa, anel claro no olho, bico-agulha superior/inferior com cume, narinas e linha da boca e pés curtíssimos com dedos e dedo traseiro",
    ],
  },
  garcas: {
    status: "modelagem-definitiva",
    round: 29,
    catalogPriority: "média",
    definitiveRound: 77,
    features: [
      "pescoço dobrado em S recolhido, sinal diagnóstico exagerado (forma de referência: garça de grande porte)",
      "bico-punhal longo e reto e plumas da nuca para trás",
      "faixa escura do olho e ombro escuro pelo sombreamento",
      "asas dobradas cinzentas sobre o corpo claro",
      "pernas longas de ave que vadeia, com dedos abertos",
      "definitivo (rodada 77): fileiras de penas no peito com plumas longas pendentes, asas cinzentas em coberturas/painel/primárias com barra escura no ombro, cauda curta quadrada em penas com coberturas inferiores, pescoço em S em três segmentos com escamas de pena, coroa e faixa do olho escuras, loro claro, anel claro no olho, plumas da nuca, bico-punhal superior/inferior com cume, sulcos de narina e linha da boca, coxas emplumadas, tornozelo marcado, anéis de escama e dedos longos abertos com garras e dedo traseiro",
    ],
  },
  ursos_negros: {
    status: "modelagem-definitiva",
    round: 29,
    catalogPriority: "média",
    definitiveRound: 77,
    features: [
      "dorso reto sem corcova de ombro, sinal diagnóstico exagerado (forma de referência: urso-negro-americano)",
      "orelhas altas e redondas e focinho longo e claro pelo sombreamento",
      "pelagem quase preta e sóbria, patas plantígradas com garras",
      "cabeça menor em perfil reto, sem a face escavada do urso-pardo",
      "rabo curtíssimo escondido na garupa",
      "definitivo (rodada 77): fileiras de pelo de guarda no dorso reto, saia felpuda nos flancos, músculos de ombro/quadril, dobra de pescoço, testa, sobrancelha, anel claro no olho, orelhas altas e redondas com interior claro e tufo, focinho longo e claro com mandíbula superior/inferior, nariz, narinas e linha da boca, articulações de pulso/tornozelo, patas plantígradas com fileiras de dedos e garras curvas de escalar",
    ],
  },
  tamanduas: {
    status: "modelagem-definitiva",
    round: 30,
    catalogPriority: "média",
    definitiveRound: 78,
    features: [
      "focinho tubular enorme e fino, sinal diagnóstico exagerado (forma de referência: tamanduá-bandeira)",
      "faixa diagonal escura do ombro pelo sombreamento",
      "cauda enorme e felpuda em leque, mais alta que o dorso",
      "patas dianteiras fortes com garras curvas de escavar",
      "cabeça pequena, olhos e orelhas discretos, sem dentes aparentes",
      "definitivo (rodada 78): focinho tubular segmentado com anéis, narinas na ponta e boca mínima, faixa diagonal escura com bordas claras nos dois flancos, fileiras de pelo de guarda no dorso arqueado, saia felpuda, orelhas redondas com interior claro, olho com anel, cauda em leque em camadas com fios na borda, músculos de ombro/quadril, articulações, dedos e garras curvas de escavar maiores à frente",
    ],
  },
  crocodilianos: {
    status: "modelagem-definitiva",
    round: 30,
    catalogPriority: "média",
    definitiveRound: 78,
    features: [
      "corpo achatado e couraçado com fileiras de escudos dorsais, sinal diagnóstico exagerado (forma de referência: crocodiliano jovem independente)",
      "olhos e narinas elevados sobre o focinho longo",
      "mandíbula larga com dentes claros pelo sombreamento",
      "cauda longa e afunilada com crista dorsal",
      "patas curtas espalhadas e dedos abertos",
      "definitivo (rodada 78): couraça dorsal em duas fileiras de escudos mais fileira lateral, escamas em fileiras nos flancos e no focinho, torres dos olhos com sobrancelha e anel, narinas elevadas com fenda, mandíbula superior/inferior com músculos da dobradiça, dentes superiores e inferiores alternados ao longo da boca fechada, cauda afunilada com faixas e crista, patas espalhadas com dedos e garras",
    ],
  },
  jaguares: {
    status: "modelagem-definitiva",
    round: 30,
    catalogPriority: "média",
    definitiveRound: 78,
    features: [
      "cabeça e mandíbula enormes num corpo atarracado e musculoso, sinal diagnóstico exagerado (forma de referência: onça-pintada)",
      "rosetas pelo padrão de manchas da pelagem",
      "cauda curta e grossa, sem o comprimento da do tigre",
      "orelhas redondas com mancha clara atrás pelo sombreamento",
      "patas dianteiras muito fortes e focinho largo",
      "definitivo (rodada 78): cabeça e mandíbula enormes com testa, sobrancelha, anel no olho, orelhas redondas com interior e mancha clara atrás, focinho largo com almofadas de bigode, nariz com narinas, boca e queixo claros, bochechas felpudas, garganta clara, fileiras de pelo no dorso, cauda curta e grossa em segmentos com faixas escuras, músculos de ombro/quadril, articulações, dedos e garras curtas nas patas enormes",
    ],
  },
  leopardos: {
    status: "modelagem-definitiva",
    round: 31,
    catalogPriority: "média",
    definitiveRound: 79,
    features: [
      "cauda muito longa com ponta enrolada para cima, sinal diagnóstico exagerado (forma de referência: leopardo)",
      "corpo esguio e cabeça menor que a da onça-pintada, sem o tronco atarracado",
      "rosetas pelo padrão de manchas da pelagem e ventre claro pelo sombreamento",
      "orelhas redondas com dorso escuro pelo sombreamento",
      "pernas longas e patas fortes de felino que sobe em árvores",
      "definitivo (rodada 79): cabeça menor que a da onça com testa, sobrancelha, anel no olho, orelhas redondas de dorso escuro e interior claro, focinho claro com almofadas de bigode, nariz com narinas, boca e queixo claros, bochechas felpudas, garganta clara, fileiras de pelo no dorso, cauda muito longa em segmentos com faixas escuras e ponta clara enrolada para cima, músculos de ombro/quadril, articulações, dedos e garras curtas nas patas de escalador",
    ],
  },
  pumas: {
    status: "modelagem-definitiva",
    round: 31,
    catalogPriority: "média",
    definitiveRound: 79,
    features: [
      "pelagem lisa castanho-avermelhada sem manchas, sinal diagnóstico exagerado (forma de referência: puma)",
      "cabeça pequena e redonda com focinho claro pelo sombreamento",
      "cauda longa e grossa com ponta escura pelo sombreamento",
      "pernas traseiras longas e garupa musculosa de saltador",
      "orelhas arredondadas com dorso escuro pelo sombreamento",
      "definitivo (rodada 79): cabeça pequena e redonda com testa, sobrancelha, anel no olho e linhas escuras de lágrima, orelhas arredondadas de dorso escuro e interior claro, focinho claro com almofadas de bigode, nariz com narinas, boca e queixo claros, bochechas felpudas, garganta clara, fileiras de pelo no dorso, garupa musculosa alta, cauda longa e grossa em segmentos com ponta escura, músculos de ombro/quadril, articulações, dedos e garras curtas",
    ],
  },
  hienas: {
    status: "modelagem-definitiva",
    round: 31,
    catalogPriority: "média",
    definitiveRound: 79,
    features: [
      "dorso inclinado, ombros altos e traseira baixa, sinal diagnóstico exagerado (forma de referência: hiena-manchada)",
      "cabeça e pescoço enormes com mandíbula forte e focinho rombudo",
      "orelhas grandes e redondas e crista de pelo ao longo do pescoço e do dorso",
      "manchas pelo padrão da pelagem e pernas dianteiras mais longas que as traseiras",
      "cauda curta e escura, sem a cauda longa dos felinos",
      "definitivo (rodada 79): dorso inclinado com ombros altos e traseira baixa, crista de pelo em fios ao longo do pescoço e do dorso, cabeça e pescoço enormes com testa, sobrancelha, anel no olho, orelhas grandes e redondas com interior claro, focinho rombudo com almofadas de bigode, nariz com narinas, boca e mandíbula forte, bochechas felpudas, cauda curta e escura em segmentos com tufo, músculos de ombro/quadril, articulações, dedos e garras curtas, pernas dianteiras mais longas que as traseiras",
    ],
  },
  javalis: {
    status: "modelagem-definitiva",
    round: 32,
    catalogPriority: "média",
    definitiveRound: 80,
    features: [
      "dianteira maciça e inclinada para a garupa menor, sinal diagnóstico exagerado (forma de referência: javali)",
      "cabeça longa em cunha com disco do focinho e presas claras curvadas para cima",
      "crista de cerdas ao longo do pescoço e do dorso e orelhas eretas",
      "pelagem áspera escura com sombreamento e ventre mais claro",
      "pernas curtas com cascos fendidos e cauda fina com tufo",
      "definitivo (rodada 80): dianteira maciça inclinada para a garupa menor, crista de cerdas em fios pelo pescoço e dorso, saia de pelo áspero nos flancos, cabeça longa em cunha com sobrancelha e olho pequeno, orelhas eretas com interior claro, disco do focinho em anéis com narinas, linha da boca, mandíbula pesada, presas claras curvadas para cima com amoladores menores, cauda fina em segmentos com tufo escuro, músculos, articulações, esporões e cascos fendidos"
    ],
  },
  pandas: {
    status: "modelagem-definitiva",
    round: 32,
    catalogPriority: "média",
    definitiveRound: 80,
    features: [
      "cabeça e corpo redondos brancos com orelhas pretas, sinal diagnóstico exagerado (forma de referência: panda-gigante)",
      "manchas oculares pretas inclinadas e focinho curto",
      "faixa preta dos ombros descendo pelas pernas dianteiras",
      "pernas traseiras e patas pretas plantígradas com garras claras",
      "cauda muito curta e corpo atarracado, sem a silhueta de urso pardo/negro",
      "definitivo (rodada 80): cabeça e corpo redondos brancos com fileiras de pelo no dorso, orelhas pretas redondas, manchas oculares pretas inclinadas com o olho dentro, focinho curto com nariz e narinas, linha da boca e queixo, faixa preta dos ombros descendo pelas pernas dianteiras, painéis pretos no quadril, cauda branca curtíssima e patas pretas plantígradas com dedos e garras claras"
    ],
  },
  guepardos: {
    status: "modelagem-definitiva",
    round: 32,
    catalogPriority: "média",
    definitiveRound: 80,
    features: [
      "corpo esguio de peito profundo e cintura estreita, sinal diagnóstico exagerado (forma de referência: guepardo)",
      "cabeça pequena e redonda com linhas de lágrima pretas do olho à boca",
      "manchas sólidas pelo padrão da pelagem e ventre claro pelo sombreamento",
      "pernas muito longas e finas com patas de garras semirretráteis",
      "cauda longa com anéis escuros e ponta clara pelo sombreamento",
      "definitivo (rodada 80): corpo esguio de peito profundo e cintura estreita, fileiras de pelo no dorso, cabeça pequena e redonda com sobrancelha, anel no olho e linhas de lágrima pretas do olho à boca, orelhas pequenas de dorso escuro e interior claro, focinho claro com almofadas de bigode, nariz com narinas, boca e queixo claros, cauda longa em segmentos com anéis escuros e ponta clara, músculos de ombro/quadril, pernas muito longas e finas, dedos e garras visíveis semirretráteis"
    ],
  },
  porcos: {
    status: "modelagem-definitiva",
    round: 33,
    catalogPriority: "média",
    definitiveRound: 81,
    features: [
      "corpo-barril largo e dorso arredondado, sinal diagnóstico exagerado (forma de referência: porco doméstico)",
      "orelhas enormes e caídas sobre as bochechas, sem crista de cerdas nem presas do javali",
      "focinho com disco largo e narinas escuras pelo sombreamento",
      "cauda fina enrolada em espiral na garupa",
      "pernas curtas com cascos fendidos e ventre baixo",
      "definitivo (rodada 81): corpo-barril de massas suaves com fileiras de cerdas ralas no dorso, dobras de pele no pescoço/ombro, bochechas pesadas, sobrancelha sobre olho com anel claro, orelhas enormes caídas com interior claro e ponta dobrada, disco do focinho em anéis com narinas e linha da boca, mandíbula e queixo, cauda em espiral segmentada, músculos/articulações nas pernas curtas e cascos fendidos com unhas laterais",
    ],
  },
  lobos: {
    status: "modelagem-definitiva",
    round: 33,
    catalogPriority: "média",
    definitiveRound: 81,
    features: [
      "peito profundo, cintura estreita e pernas longas, sinal diagnóstico exagerado (forma de referência: lobo-cinzento)",
      "gola de pelo nas bochechas e orelhas eretas e arredondadas",
      "focinho longo e largo com nariz escuro pelo sombreamento",
      "cauda grossa e reta pendente, sem enrolar sobre o dorso",
      "pelagem cinzenta sóbria com dorso mais escuro pelo sombreamento",
      "definitivo (rodada 81): peito profundo e cintura estreita de massas suaves, fileiras de pelo no dorso, gola de pelo nas bochechas em mechas, sobrancelha e olho com anel claro, orelhas eretas arredondadas com interior claro, focinho largo com almofadas de bigode, nariz com narinas, boca e queixo claros, cauda grossa reta segmentada com ponta escura, músculos de ombro/quadril, pernas longas, dedos e garras",
    ],
  },
  "porcos-formigueiros": {
    status: "modelagem-definitiva",
    round: 33,
    catalogPriority: "média",
    definitiveRound: 81,
    features: [
      "dorso fortemente arqueado e garupa alta, sinal diagnóstico exagerado (forma de referência: porco-formigueiro)",
      "focinho tubular longo terminado em disco, sem a faixa do ombro do tamanduá",
      "orelhas enormes e longas, muito maiores que as do tamanduá",
      "cauda grossa e afunilada encostando no chão, sem leque felpudo",
      "patas dianteiras fortes com garras largas de escavar",
      "definitivo (rodada 81): dorso fortemente arqueado de massas suaves com cerdas ralas e dobras de pele, garupa alta e músculos de ombro/quadril, cabeça longa afunilando em focinho tubular segmentado com disco, narinas e linha da boca, sobrancelha sobre olho pequeno com anel claro, orelhas enormes e longas com interior claro, cauda grossa afunilada segmentada até o chão e patas fortes com dedos e garras largas de escavar à frente",
    ],
  },
  capivaras: {
    status: "modelagem-definitiva",
    round: 34,
    catalogPriority: "média",
    definitiveRound: 82,
    features: [
      "corpo-barril enorme de roedor sem cauda visível, sinal diagnóstico exagerado (forma de referência: capivara)",
      "focinho rombudo e quadrado com narinas, olhos e orelhas pequenos no alto da cabeça",
      "pernas curtas com pés largos parcialmente palmados",
      "pelagem castanha áspera com dorso mais escuro pelo sombreamento",
      "garupa arredondada fechando o envelope, sem a cauda dos outros roedores",
      "definitivo (rodada 82): massas suaves de barril com fileiras de pelo áspero no dorso, músculos de ombro/quadril e dobras de pele nos flancos, garupa sem cauda em fileiras de pelo, cabeça maciça no nível do dorso com testa, bochechas, sobrancelha e olho com anel claro, orelhas redondas com interior claro, focinho quadrado com almofadas de bigode, narinas altas, incisivos claros, boca, mandíbula e queixo, pernas curtas com articulações, pés largos com membrana entre os dedos, fileira de dedos e unhas rombudas",
    ],
  },
  iguanas: {
    status: "modelagem-definitiva",
    round: 34,
    catalogPriority: "média",
    definitiveRound: 82,
    features: [
      "crista de espinhos dorsais exagerada ao longo do dorso (forma de referência: iguana-verde)",
      "papada grande pendente sob a garganta e escama redonda grande na bochecha",
      "cauda muito longa, comprimida lateralmente e com faixas escuras pelo padrão listras",
      "cabeça curta e alta com focinho rombudo",
      "patas espalmadas com dedos longos e garras curvas",
      "definitivo (rodada 82): massas suaves com fileiras de escamas nos flancos, crista dorsal de espinhos sobre crista-base até a cauda, cabeça curta e alta com sobrancelha e olho com anel claro, escama redonda grande da bochecha, tímpano, narinas, focinho rombudo, boca e mandíbula, papada grande pendente com borda segmentada, cauda comprimida em segmentos com faixas e espinhos dorsais, patas espalmadas com coxa, articulação, quatro dedos longos e garras curvas",
    ],
  },
  varanos: {
    status: "modelagem-definitiva",
    round: 34,
    catalogPriority: "média",
    definitiveRound: 82,
    features: [
      "língua bifurcada projetada do focinho, sinal diagnóstico exagerado (forma de referência: varano de porte médio/grande)",
      "pescoço e cabeça longos e musculosos, sem crista dorsal nem papada da iguana",
      "cauda longa e musculosa comprimida lateralmente com quilha dorsal",
      "escamas em contas pelo padrão de manchas da pelagem",
      "patas fortes espalmadas com dedos longos e garras",
      "definitivo (rodada 82): massas suaves com fileiras de escamas em contas nos flancos e quilha de espinhos baixos no dorso, pescoço longo e musculoso em anéis com bolsa de garganta, cabeça alongada com sobrancelha e olho com anel claro, abertura do ouvido, narinas em fenda, focinho afunilado, boca e mandíbula, língua bifurcada projetada, cauda comprimida em segmentos com faixas e quilha dorsal, patas fortes espalmadas com coxa, articulação, quatro dedos longos e garras — sem crista nem papada da iguana",
    ],
  },
  teius: {
    status: "modelagem-definitiva",
    round: 35,
    catalogPriority: "média",
    definitiveRound: 83,
    features: [
      "bochechas pesadas e cabeça triangular larga, sinal diagnóstico exagerado (forma de referência: teiú de grande porte)",
      "escamas em contas com faixas claras pelo padrão listras, sem crista nem papada da iguana",
      "língua bifurcada projetada do focinho rombudo",
      "cauda muito longa e afilada ocupando metade do envelope",
      "patas espalmadas com dedos longos e garras curvas",
      "definitivo (rodada 83): massas suaves com fileiras de escamas em contas nos flancos e faixas claras no dorso, cabeça triangular larga com sobrancelha e olho com anel claro, abertura do ouvido, bochechas pesadas e papada de garganta, narinas, focinho rombudo, boca e mandíbula, língua bifurcada projetada, cauda muito longa em segmentos com faixas, patas espalmadas com coxa, articulação, quatro dedos longos e garras — sem crista nem papada da iguana e sem o pescoço longo do varano",
    ],
  },
  vombates: {
    status: "modelagem-definitiva",
    round: 35,
    catalogPriority: "média",
    definitiveRound: 83,
    features: [
      "corpo-barril baixo sem cauda visível e garupa enorme, sinal diagnóstico exagerado (forma de referência: vombate-comum)",
      "cabeça larga e achatada com focinho rombudo e nariz grande",
      "orelhas pequenas e redondas, olhos pequenos",
      "pernas curtas e fortes com garras de escavação",
      "pelagem grossa castanho-acinzentada com dorso mais escuro",
      "definitivo (rodada 83): massas suaves de barril baixo com fileiras de pelo grosso no dorso, músculos de ombro/quadril, dobras de pele e garupa enorme sem cauda em fileiras de pelo, cabeça larga e achatada com testa, sobrancelha e olho com anel claro, orelhas pequenas redondas com interior claro, focinho rombudo com almofadas de bigode, nariz grande com narinas, incisivos claros, boca, mandíbula e queixo, pernas curtas fortes com articulações, pés largos, fileira de dedos e garras de escavação",
    ],
  },
  pangolins: {
    status: "modelagem-definitiva",
    round: 35,
    catalogPriority: "média",
    definitiveRound: 83,
    features: [
      "dorso arqueado coberto de fileiras de escamas sobrepostas exageradas (forma de referência: pangolim de porte médio)",
      "cabeça pequena e cônica sem orelhas visíveis, focinho estreito",
      "cauda longa e grossa também escamada, afilando até a ponta",
      "pernas curtas com garras dianteiras grandes de escavação",
      "escamas castanho-oliva com sombreamento por fileira",
      "definitivo (rodada 83): massas suaves sob armadura de fileiras de escamas sobrepostas no dorso, flancos, pescoço e cauda, com bordas e sombreamento por fileira, cabeça pequena cônica com sobrancelha e olho com anel claro, dobra de orelha, narinas, focinho estreito, boca e mandíbula, cauda longa grossa em segmentos escamados, pernas curtas com articulações, pés largos, fileira de dedos e garras dianteiras enormes de escavação",
    ],
  },
  lontras: {
    status: "modelagem-definitiva",
    round: 36,
    catalogPriority: "média",
    definitiveRound: 84,
    features: [
      "corpo longo e baixo, sinal diagnóstico exagerado (forma de referência: lontra de porte médio)",
      "cauda grossa e afilada ocupando um terço do envelope",
      "cabeça achatada com focinho rombudo, nariz largo e almofadas de vibrissas",
      "orelhas pequenas e redondas, olhos altos",
      "pernas curtas com pés largos e membranosos",
      "definitivo (rodada 84): massas suaves com fileiras de pelo molhado no dorso, cabeça achatada com sobrancelha, olho com anel claro, orelhas pequenas com interior claro, almofadas e fios de vibrissas, focinho rombudo com nariz largo, narinas, boca, mandíbula e queixo, cauda grossa em segmentos anelados, pernas curtas com articulações, pés largos membranosos com fileira de dedos e garras",
    ],
  },
  chacais: {
    status: "modelagem-definitiva",
    round: 36,
    catalogPriority: "média",
    definitiveRound: 84,
    features: [
      "sela escura sobre o dorso, sinal diagnóstico exagerado (forma de referência: chacal-de-dorso-negro)",
      "orelhas altas e pontudas com interior claro",
      "focinho estreito e pontudo, bochechas claras",
      "pernas longas e finas, peito estreito",
      "cauda peluda caída com ponta escura",
      "definitivo (rodada 84): massas suaves sob sela negra com fileiras escuras e borda em fios sobre os flancos, orelhas altas pontudas com interior claro, bochechas claras em fios, sobrancelha, olho com anel claro, focinho estreito pontudo com almofadas de vibrissas, narinas, boca, mandíbula e queixo, cauda peluda em segmentos com ponta escura, pernas longas com articulações, patas estreitas com fileira de dedos e garras",
    ],
  },
  raposas: {
    status: "modelagem-definitiva",
    round: 36,
    catalogPriority: "média",
    definitiveRound: 84,
    features: [
      "cauda enorme em escova com ponta clara, sinal diagnóstico exagerado (forma de referência: raposa-vermelha)",
      "orelhas triangulares muito grandes com pontas escuras",
      "focinho longo e pontudo, bochechas e peito claros",
      "pernas finas com meias escuras",
      "pelagem avermelhada sóbria com dorso mais escuro",
      "definitivo (rodada 84): massas suaves com fileiras de pelo no dorso, orelhas triangulares enormes com ponta escura e interior claro, bochechas e peito claros em fios, sobrancelha, olho com anel claro, focinho longo pontudo com almofadas de vibrissas, narinas, boca, mandíbula e queixo, cauda enorme em escova com segmentos anelados e ponta clara, pernas finas com meias escuras, articulações, patas estreitas com fileira de dedos e garras",
    ],
  },
  preguicas: {
    status: "modelagem-definitiva",
    round: 37,
    catalogPriority: "média",
    definitiveRound: 85,
    features: [
      "braços dianteiros muito longos com garras curvas enormes, sinal diagnóstico exagerado (forma de referência: preguiça de porte médio)",
      "corpo em pera ereto e peludo, sem cauda visível",
      "cabeça pequena e redonda com face clara e faixa escura nos olhos",
      "focinho curto e rombudo, orelhas escondidas na pelagem",
      "pernas traseiras curtas com garras de apoio",
      "definitivo (rodada 85): massas suaves com manto felpudo, fileiras de pelo no dorso/peito e fios nos flancos e ombros, disco facial claro com faixas escuras nos olhos, sobrancelha, olho com anel claro, narinas, boca e queixo, braços dianteiros articulados (ombro, cotovelo, pulso) com três garras curvas enormes e pernas traseiras com fileira de dedos e garras",
    ],
  },
  coalas: {
    status: "modelagem-definitiva",
    round: 37,
    catalogPriority: "média",
    definitiveRound: 85,
    features: [
      "orelhas redondas enormes e felpudas, sinal diagnóstico exagerado (forma de referência: coala)",
      "nariz oval muito grande e escuro no centro da face",
      "cabeça grande e redonda, olhos pequenos",
      "corpo robusto sentado, sem cauda visível",
      "braços fortes com garras curvas e pés largos de apoio",
      "definitivo (rodada 85): massas suaves com fileiras de pelo no dorso e peito claro em fileiras, orelhas enormes com borda escura, felpa clara e tufo na borda, nariz oval enorme com ponte, brilho e narinas em fenda, sobrancelha, olho com anel claro, boca e queixo, braços de escalada articulados (ombro, cotovelo, pulso) com fileira de dedos e garras curvas e pés largos com dedos e garras",
    ],
  },
  castores: {
    status: "modelagem-definitiva",
    round: 37,
    catalogPriority: "média",
    definitiveRound: 85,
    features: [
      "cauda larga, plana e escamada em remo, sinal diagnóstico exagerado (forma de referência: castor)",
      "corpo baixo e robusto com garupa grande",
      "cabeça rombuda com focinho curto e incisivos alaranjados",
      "orelhas pequenas e redondas, olhos altos",
      "pés traseiros largos e membranosos, patas dianteiras pequenas",
      "definitivo (rodada 85): massas suaves com fileiras de pelo áspero no dorso, músculos de flanco e dobras de pele, focinho quadrado com incisivos alaranjados, almofadas de vibrissas com fios, sobrancelha, olho com anel claro, orelhas pequenas com interior claro, cauda em remo larga e plana com grade de faixas escamadas, pernas curtas com membrana, fileira de dedos e garras",
    ],
  },
  texugos: {
    status: "modelagem-definitiva",
    round: 38,
    catalogPriority: "média",
    definitiveRound: 86,
    features: [
      "cabeça branca cortada por duas faixas pretas dos olhos às orelhas, sinal diagnóstico exagerado (forma de referência: texugo-europeu)",
      "dorso cinzento largo e baixo sobre ventre e pernas pretos",
      "focinho alongado com nariz escuro e orelhas pequenas de ponta clara",
      "patas curtas e fortes com garras de escavação",
      "cauda curta e clara",
      "definitivo (rodada 86): massas suaves com dorso cinzento em fileiras de pelo áspero e fios nos flancos sobre ventre e pernas pretos, cabeça branca em cunha cortada por duas faixas pretas segmentadas do nariz às orelhas, sobrancelha, olho com anel claro dentro da faixa, orelhas pequenas com ponta clara e interior claro, almofadas e fios de vibrissas, focinho alongado com nariz escuro, narinas, boca, mandíbula e queixo, cauda curta clara em fios, pernas curtas e fortes com articulações, patas largas com fileira de dedos e garras de escavação longas nas dianteiras",
    ],
  },
  tatus: {
    status: "modelagem-definitiva",
    round: 38,
    catalogPriority: "média",
    definitiveRound: 86,
    features: [
      "carapaça alta em cúpula com faixas transversais móveis, sinal diagnóstico exagerado (forma de referência: tatu de porte médio)",
      "escudos rígidos nos ombros e na garupa com escamas em contas",
      "cabeça pontuda e achatada com orelhas altas",
      "cauda longa e afilada com anéis",
      "pernas curtas com garras fortes de escavação",
      "definitivo (rodada 86): massas suaves sob carapaça alta em cúpula com escudos rígidos de ombros e garupa em escamas de contas, quatro faixas transversais móveis com sulcos escuros descendo pelos flancos e saia da carapaça, placa cefálica, sobrancelha, olho com anel claro, orelhas altas com interior claro, bochechas, almofadas e fios de vibrissas, focinho pontudo achatado com narinas, boca e mandíbula, cauda longa afilada em segmentos anelados, pernas curtas com articulações, patas largas com fileira de dedos e garras de escavação",
    ],
  },
  porcos_espinhos: {
    status: "modelagem-definitiva",
    round: 38,
    catalogPriority: "média",
    definitiveRound: 86,
    features: [
      "corpo redondo coberto de espinhos longos alternados escuros e claros, sinal diagnóstico exagerado (forma de referência: porco-espinho de grande porte)",
      "crista de espinhos sobre a cabeça pequena e rombuda",
      "focinho curto com vibrissas e olhos pequenos",
      "pernas curtas escondidas sob a saia de espinhos",
      "cauda curta quase invisível sob os espinhos traseiros",
      "definitivo (rodada 86): massas suaves sob manto de espinhos longos alternados escuros e claros em fileiras sobre o dorso, flancos e traseira, crista de espinhos sobre a cabeça pequena e rombuda, olho com anel claro, orelhas pequenas com interior claro, bochechas, almofadas e fios de vibrissas, focinho curto com nariz escuro, narinas, boca, mandíbula e queixo, cauda curta escondida sob os espinhos traseiros, pernas curtas sob a saia de espinhos com patas largas, fileira de dedos e garras",
    ],
  },
  lebres: {
    status: "modelagem-definitiva",
    round: 39,
    catalogPriority: "média",
    definitiveRound: 87,
    features: [
      "orelhas muito longas com ponta preta, sinal diagnóstico exagerado (forma de referência: lebre)",
      "coxas e pés traseiros enormes, patas dianteiras finas",
      "cabeça alongada com focinho curto e olhos laterais grandes",
      "cauda curta branca com dorso escuro",
      "pelagem mosqueada de dorso mais escuro e ventre claro",
      "definitivo (rodada 87): massas suaves com fileiras de pelo áspero no dorso, coxas enormes com jarrete e pés traseiros longos com sulcos de dedos e garras, patas dianteiras finas com pulso, fileira de dedos e garras, orelhas muito longas com interior claro e ponta preta, sobrancelha, olho lateral grande com anel claro, almofadas e fios de vibrissas, focinho curto com nariz, narinas, boca, mandíbula, queixo e incisivos, cauda curta branca de dorso escuro em fios",
    ],
  },
  marmotas: {
    status: "modelagem-definitiva",
    round: 39,
    catalogPriority: "média",
    definitiveRound: 87,
    features: [
      "corpo em pera ereto de sentinela, sinal diagnóstico exagerado (forma de referência: marmota)",
      "bochechas grandes com bolsas, focinho curto e incisivos visíveis",
      "patas dianteiras pequenas juntas ao peito",
      "orelhas minúsculas e redondas, olhos altos com sobrancelha clara",
      "pés traseiros largos espalmados e cauda curta peluda de ponta escura",
      "definitivo (rodada 87): massas suaves em pera ereta de sentinela com ventre claro em fileiras, fios nos flancos e nas bochechas, bolsas nas bochechas, sobrancelha clara, olho alto com anel claro, orelhas minúsculas redondas com interior claro e tufo, almofadas e fios de vibrissas, focinho curto com nariz, narinas, boca, mandíbula, queixo e incisivos, patas dianteiras juntas ao peito com mãos e garras de escavação, coxas, pés traseiros largos espalmados com sulcos de dedos e garras, cauda curta peluda de ponta escura em fios",
    ],
  },
  mangustos: {
    status: "modelagem-definitiva",
    round: 39,
    catalogPriority: "média",
    definitiveRound: 87,
    features: [
      "corpo longo e baixo com cauda peluda arqueada para cima, sinal diagnóstico exagerado (forma de referência: mangusto de porte médio)",
      "focinho pontudo com nariz escuro e faixa escura nos olhos",
      "orelhas pequenas e redondas baixas na cabeça",
      "pelagem salpicada com faixas claras e escuras no dorso e na cauda",
      "pernas curtas com garras de escavação",
      "definitivo (rodada 87): massas suaves longas e baixas com faixas salpicadas claras e escuras no dorso, fios nas bochechas e nos flancos, faixa escura segmentada nos olhos, sobrancelha, olho com anel claro, orelhas pequenas redondas baixas com interior claro, almofadas e fios de vibrissas, focinho pontudo com nariz escuro, narinas, boca, mandíbula e queixo, cauda peluda arqueada para cima em segmentos bandados com fios e ponta escura, pernas curtas com músculos, articulações, patas largas, fileira de dedos e garras de escavação",
    ],
  },
  coelhos: {
    status: "modelagem-definitiva",
    round: 40,
    catalogPriority: "média",
    definitiveRound: 88,
    features: [
      "corpo redondo e compacto com orelhas mais curtas sem ponta preta, sinal diagnóstico exagerado (forma de referência: coelho-europeu)",
      "coxas fortes e pés traseiros longos, patas dianteiras curtas",
      "cabeça arredondada com focinho curto, bochechas claras e olhos laterais grandes",
      "cauda curta com a parte de baixo branca bem visível",
      "pelagem cinzento-acastanhada de dorso mais escuro e ventre branco",
      "definitivo (rodada 88): massas suaves redondas e compactas com fileiras de pelo no dorso, coxas fortes com jarrete e pés traseiros longos com sulcos de dedos e garras, patas dianteiras curtas com pulso, fileira de dedos e garras, orelhas mais curtas e lisas com interior claro e ponta só um pouco mais escura, sem ponta preta, sobrancelha, olho lateral grande com anel claro, almofadas e fios de vibrissas, focinho curto com nariz, narinas, boca, mandíbula, queixo e incisivos, cauda curta de parte de baixo branca bem visível em fios",
    ],
  },
  hiraxes: {
    status: "modelagem-definitiva",
    round: 40,
    catalogPriority: "média",
    definitiveRound: 88,
    features: [
      "corpo-barril atarracado sem cauda visível, sinal diagnóstico exagerado (forma de referência: hírax-das-rochas)",
      "mancha clara da glândula dorsal no meio do dorso",
      "focinho rombudo com vibrissas longas e orelhas pequenas e redondas",
      "pernas curtas e grossas com pés acolchoados e unhas em casco",
      "pelagem salpicada de dorso mais escuro e ventre claro",
      "definitivo (rodada 88): massas suaves em barril atarracado sem cauda com traseira plana em fileiras, fileiras de pelo salpicado no dorso e fios nos flancos e nas bochechas, mancha clara da glândula dorsal com centro escuro no meio do dorso, sobrancelha, olho com anel claro, orelhas pequenas redondas com interior claro, almofadas e fios de vibrissas longas, focinho rombudo com nariz, narinas, boca, mandíbula, queixo e incisivos, pernas curtas e grossas com músculos, articulações, pés acolchoados, fileira de dedos e unhas curtas",
    ],
  },
  furoes: {
    status: "modelagem-definitiva",
    round: 40,
    catalogPriority: "média",
    definitiveRound: 88,
    features: [
      "corpo-tubo longo e baixo com máscara escura nos olhos, sinal diagnóstico exagerado (forma de referência: furão)",
      "focinho e bochechas claros contra a faixa escura da máscara",
      "orelhas pequenas e redondas de borda clara",
      "cauda peluda levantada com ponta escura",
      "pernas muito curtas sob o corpo alongado e dorso arqueado",
      "definitivo (rodada 88): massas suaves em tubo longo e baixo com dorso arqueado em fileiras de pelo, fios nas bochechas e nos flancos, máscara escura segmentada nos olhos contra focinho e bochechas claros, sobrancelha, olho com anel claro dentro da máscara, orelhas pequenas redondas de borda clara e interior escuro, almofadas e fios de vibrissas, focinho claro com nariz, narinas, boca, mandíbula e queixo, cauda peluda arqueada para cima em segmentos bandados com fios e ponta escura, pernas muito curtas com músculos, articulações, patas largas, fileira de dedos e garras",
    ],
  },
  suricatos: {
    status: "modelagem-definitiva",
    round: 41,
    catalogPriority: "média",
    definitiveRound: 89,
    features: [
      "postura ereta de sentinela com ventre claro e patas dianteiras juntas ao peito, sinal diagnóstico exagerado (forma de referência: suricato)",
      "manchas escuras grandes ao redor dos olhos e orelhas pequenas em crescente",
      "faixas escuras no dorso sobre pelagem arenosa",
      "cauda fina longa apoiada atrás como tripé, de ponta escura",
      "definitivo (rodada 89): massas suaves em sentinela ereta e esguia com ventre e peito claros em fileiras, faixas escuras segmentadas no dorso e fios nos flancos e nas bochechas, manchas escuras grandes ao redor dos olhos com sobrancelha clara e olho com anel, orelhas pequenas em crescente escuro, almofadas e fios de vibrissas, focinho curto com nariz, narinas, boca, mandíbula e queixo, patas dianteiras juntas ao peito com garras longas de escavação, coxas com músculos, pés traseiros longos espalmados com fileira de dedos e garras, cauda-tripé fina em segmentos com ponta escura",
    ],
  },
  camaleoes: {
    status: "modelagem-definitiva",
    round: 41,
    catalogPriority: "média",
    definitiveRound: 89,
    features: [
      "cauda enrolada em espiral e corpo lateralmente comprimido, sinal diagnóstico exagerado (forma de referência: camaleão de porte médio)",
      "casco alto na cabeça e crista dorsal serrilhada",
      "olhos em torreta lateral com pupila na ponta",
      "pés de pinça para agarrar e faixa clara lateral",
      "definitivo (rodada 89): massas suaves em corpo lateralmente comprimido com fileiras de escamas nos flancos, faixa clara lateral e manchas claras, crista dorsal serrilhada e crista gular sob a garganta, casco alto com cristas laterais, olhos em torreta com anel claro e pupila na ponta, focinho com narinas, boca, mandíbula e queixo, pernas com coxa e canela, pés de pinça com grupos de dedos opostos e garras, cauda enrolada em espiral segmentada com faixas e escamas",
    ],
  },
  esquilos: {
    status: "modelagem-definitiva",
    round: 41,
    catalogPriority: "média",
    definitiveRound: 89,
    features: [
      "cauda enorme e peluda em curva S atrás do corpo sentado, sinal diagnóstico exagerado (forma de referência: esquilo)",
      "orelhas com pincéis de pelo e olhos laterais grandes",
      "incisivos visíveis e patas dianteiras segurando alimento junto ao peito",
      "coxas fortes e pés traseiros longos espalmados",
      "definitivo (rodada 89): massas suaves em corpo sentado com ventre e peito claros em fileiras, fios nas bochechas e nos flancos, orelhas com pincéis de pelo e interior claro, sobrancelha e olhos laterais grandes com anel claro, almofadas e fios de vibrissas, focinho com nariz, narinas, boca, mandíbula, queixo e incisivos, patas dianteiras segurando alimento junto ao peito, coxas fortes com músculos, pés traseiros longos espalmados com fileira de dedos e garras, cauda enorme em curva S com fileiras e fios de pelo e ponta clara",
    ],
  },
  toupeiras: {
    status: "modelagem-definitiva",
    round: 42,
    catalogPriority: "média",
    definitiveRound: 90,
    features: [
      "patas dianteiras enormes em pá viradas para fora, com garras, sinal diagnóstico exagerado (forma de referência: toupeira)",
      "corpo cilíndrico de veludo escuro sem orelhas externas",
      "focinho pontudo rosado com olhos minúsculos",
      "cauda curta e patas traseiras pequenas",
      "definitivo (rodada 90): massas suaves cilíndricas de veludo escuro com fileiras de pelo no dorso e fios nos flancos e nas bochechas, sem orelhas externas, olhos minúsculos, almofadas e fios de vibrissas, focinho pontudo rosado com nariz, narinas, boca, mandíbula e queixo, patas dianteiras enormes em pá viradas para fora com sulcos de dedos e cinco garras de escavação, músculos de ombro e quadril, coxas, pés traseiros com sulcos e garras, cauda curta segmentada em fios",
    ],
  },
  escincos: {
    status: "modelagem-definitiva",
    round: 42,
    catalogPriority: "média",
    definitiveRound: 90,
    features: [
      "corpo alongado e brilhante sobre pernas minúsculas, sinal diagnóstico exagerado (forma de referência: escinco)",
      "faixas longitudinais claras no dorso e nos flancos",
      "cauda longa e afilada, cabeça pequena com abertura do ouvido visível",
      "escamas lisas e patas com dedos finos",
      "definitivo (rodada 90): massas suaves alongadas e baixas com fileiras de escamas lisas nos flancos e no ventre, faixa longitudinal clara segmentada no dorso e duas nos flancos separadas por faixa escura, sobrancelha, olho com anel claro e pálpebra, abertura do ouvido com borda clara, painéis de escamas nas bochechas, focinho com narinas, boca, mandíbula e queixo, pernas minúsculas com coxa, canela, pé espalmado, quatro dedos finos e garras, cauda longa afilada segmentada com faixa clara no topo",
    ],
  },
  ouricos: {
    status: "modelagem-definitiva",
    round: 42,
    catalogPriority: "média",
    definitiveRound: 90,
    features: [
      "cúpula redonda de espinhos escuros e claros sobre o corpo, sinal diagnóstico exagerado (forma de referência: ouriço)",
      "rosto pontudo sem espinhos, com olhos e orelhas pequenos",
      "risca clara no topo da cabeça entre os espinhos",
      "pernas curtas e sem cauda visível",
      "definitivo (rodada 90): massas suaves sob cúpula redonda de espinhos alternados escuros e claros em fileiras no dorso e nos flancos, saia de pelo claro em fios sob a cúpula, risca clara no topo da cabeça entre os espinhos, orelhas pequenas redondas com interior claro, sobrancelha e olho com anel claro, almofadas e fios de vibrissas, rosto pontudo sem espinhos com nariz, narinas, boca, mandíbula e queixo, pernas curtas com coxas, pés com sulcos de dedos e garras dianteiras, sem cauda visível",
    ],
  },
  ocapis: {
    status: "modelagem-definitiva",
    round: 43,
    catalogPriority: "baixa",
    definitiveRound: 97,
    features: [
      "garupa e pernas com faixas claras sobre corpo escuro aveludado, sinal diagnóstico exagerado (forma de referência: ocapi)",
      "orelhas enormes e rosto claro com focinho escuro",
      "pescoço moderado de girrafídeo, sem ossicones como afirmação de sexo",
      "pernas esguias com casco fendido e cauda fina com tufo",
      "definitivo (rodada 97): massas suaves, fileiras no dorso, músculos de ombro/quadril, painel claro da garupa com faixas escuras segmentadas, faixas claras nas pernas sobre meias escuras, pescoço de girrafídeo com mancha da garganta e fileiras de dobras, rosto claro com bochechas claras, sobrancelhas e olhos com anel, focinho escuro/mandíbula/linha da boca/narinas, orelhas enormes com interior claro, cauda fina com tufo em mechas e pernas definitivas de rebanho com articulações, esporões e casco fendido, sem ossicones como afirmação de sexo",
    ],
  },
  cangurus: {
    status: "modelagem-definitiva",
    round: 43,
    catalogPriority: "baixa",
    definitiveRound: 97,
    features: [
      "bolsa ventral visível e antebraços minúsculos, sinal diagnóstico exagerado (forma de referência: canguru-vermelho)",
      "coxas enormes, pés traseiros muito longos e cauda grossa em tripé",
      "orelhas longas, focinho estreito e peito claro",
      "definitivo (rodada 97): massas suaves eretas, fileiras no dorso e mechas nos flancos, bolsa ventral com painel claro, borda levantada e abertura escura, antebraços minúsculos ao peito com dedos e garras, sobrancelhas e olhos com anel, bochechas claras, focinho/mandíbula/linha da boca/narinas, orelhas muito longas com interior claro, coxas enormes, canelas articuladas, pés traseiros muito longos com sulcos de dedos e garras e cauda grossa segmentada em tripé",
    ],
  },
  gorilas: {
    status: "modelagem-definitiva",
    round: 43,
    catalogPriority: "baixa",
    definitiveRound: 97,
    features: [
      "massa de apoio nos nós dos dedos, sem cauda, sinal diagnóstico exagerado (forma de referência: gorila-ocidental)",
      "crista sagital, sobrancelha pesada e focinho largo",
      "braços muito longos e grossos, pernas traseiras curtas",
      "manto dorsal claro como sinal de leitura do grupo",
      "definitivo (rodada 97): massas suaves de apoio nos nós dos dedos, manto dorsal claro com fileiras de pelo e mechas nos flancos, costeletas, placas peitorais, crista sagital, sobrancelha pesada e olhos com anel, orelhas pequenas com interior claro, nariz largo com narinas, focinho/mandíbula/queixo/linha da boca, braços muito longos e grossos com articulações, mão de nós com sulcos de dedos e dedos curvados, pernas traseiras curtas dobradas com pés longos e fileira de dedos, sem cauda",
    ],
  },
  chimpanzes: {
    status: "modelagem-definitiva",
    round: 44,
    catalogPriority: "baixa",
    definitiveRound: 98,
    features: [
      "orelhas enormes e focinho claro saliente, sinal diagnóstico exagerado (forma de referência: chimpanzé)",
      "braços muito longos apoiados nos nós dos dedos, sem cauda",
      "sobrancelha pesada sobre olhos frontais e mandíbula clara",
      "tronco inclinado com ombros altos e garupa arredondada",
      "definitivo (rodada 98): massas suaves inclinadas, fileiras no dorso e mechas nos flancos/costeletas, placas peitorais, sobrancelha pesada e olhos com anel, orelhas enormes claras com interior e borda, bochechas claras, nariz com narinas, focinho claro saliente/mandíbula/queixo/linha da boca, braços muito longos e esguios com articulações, mão de nós com sulcos de dedos e dedos curvados, pernas traseiras curtas dobradas com pés longos e fileira de dedos, sem cauda nem crista/manto do gorila",
    ],
  },
  babuinos: {
    status: "modelagem-definitiva",
    round: 44,
    catalogPriority: "baixa",
    definitiveRound: 98,
    features: [
      "focinho longo de cão e juba em manto nos ombros, sinal diagnóstico exagerado (forma de referência: babuíno-oliva)",
      "cauda arqueada com dobra, subindo da garupa e caindo atrás",
      "bochechas com costeletas claras e sobrancelha marcada",
      "membros quadrúpedes de solo e calosidades claras na garupa",
      "definitivo (rodada 98): massas suaves quadrúpedes, juba em manto nos ombros com fileiras/mechas e costeletas claras, sobrancelha e olhos com anel, orelhas pequenas, focinho longo de cão com ponte, almofadas de vibrissas, nariz/narinas, mandíbula/queixo/linha da boca, músculos de ombro/quadril, pernas de solo com articulações, pés longos com sulcos de dedos e garras, calosidades claras na garupa e cauda arqueada com dobra e faixas, sem apoio nos nós nem orelhas enormes do chimpanzé",
    ],
  },
  pitons: {
    status: "modelagem-definitiva",
    round: 44,
    catalogPriority: "baixa",
    definitiveRound: 98,
    features: [
      "espirais pesadas empilhadas com manchas grandes, sinal diagnóstico exagerado (forma de referência: píton de porte médio em repouso)",
      "cabeça triangular achatada apoiada sobre a espiral, sem capuz erguido",
      "olhos laterais e fossetas termossensíveis junto à boca",
      "ponta da cauda afilada saindo da espiral",
      "definitivo (rodada 98): massas suaves de espirais pesadas empilhadas com segmentos de bobina, fileiras de escamas nos flancos, manchas grandes modeladas nos flancos/dorso sobre a pelagem em manchas, pescoço e garganta clara, cabeça triangular achatada com sobrancelhas e olhos com anel, fossetas termossensíveis em fileira junto à boca, narinas, mandíbula/queixo/linha da boca, língua bifurcada curta e ponta da cauda afilada saindo da espiral, sem capuz erguido nem selas/faixa no olho da jiboia",
    ],
  },
  macacos: {
    status: "modelagem-definitiva",
    round: 45,
    catalogPriority: "baixa",
    definitiveRound: 99,
    features: [
      "cauda longa enrolada sobre o dorso, sinal diagnóstico exagerado (forma de referência: macaco de porte pequeno/médio)",
      "rosto redondo claro com bolsas nas bochechas e orelhas laterais",
      "braços longos apoiados no chão e pés preênseis",
      "tronco inclinado de quadrúpede arborícola, sem focinho de cão nem juba",
      "definitivo (rodada 99): massas suaves inclinadas, fileiras no dorso e mechas nos flancos/costeletas, músculos de ombro/quadril, sobrancelha e olhos com anel, orelhas laterais com interior claro, rosto redondo claro com bolsas nas bochechas, almofadas de vibrissas, focinho/mandíbula/queixo/linha da boca/narinas, pernas esguias de quadrúpede com articulações, pés longos com sulcos de dedos e garras e cauda longa em segmentos com faixas enrolada para a frente sobre o dorso, sem focinho de cão, juba, apoio nos nós nem cauda anelada/focinho pontudo do lêmure",
    ],
  },
  jiboias: {
    status: "modelagem-definitiva",
    round: 45,
    catalogPriority: "baixa",
    definitiveRound: 99,
    features: [
      "espirais baixas e largas com selas dorsais escuras, sinal diagnóstico exagerado (forma de referência: jiboia em repouso)",
      "cabeça triangular com faixa escura atravessando o olho",
      "fossetas termossensíveis junto à boca e mandíbula clara",
      "ponta da cauda afilada saindo da espiral, sem capuz erguido",
      "definitivo (rodada 99): massas suaves de espirais baixas e largas com segmentos de bobina, fileiras de escamas nos flancos, selas dorsais escuras modeladas sobre a pelagem em manchas e manchas nos flancos, pescoço e garganta clara, cabeça triangular achatada com sobrancelhas e olhos com anel, faixa escura atravessando o olho, fossetas termossensíveis em fileira junto à boca, narinas, mandíbula/queixo/linha da boca, língua bifurcada curta e ponta da cauda afilada saindo da espiral, sem capuz erguido nem espirais pesadas empilhadas da píton",
    ],
  },
  lemures: {
    status: "modelagem-definitiva",
    round: 45,
    catalogPriority: "baixa",
    definitiveRound: 99,
    features: [
      "cauda muito longa anelada arqueada sobre o dorso, sinal diagnóstico exagerado (forma de referência: lêmure de porte médio)",
      "focinho pontudo de raposa, rosto claro e manchas escuras nos olhos",
      "orelhas triangulares e olhos frontais grandes",
      "membros esguios com pés traseiros longos",
      "definitivo (rodada 99): massas suaves esguias, fileiras no dorso e mechas nos flancos, costeletas claras, músculos de ombro/quadril, sobrancelha e olhos com anel dentro de manchas escuras, orelhas triangulares com interior claro, rosto claro, focinho pontudo de raposa com nariz/narinas, mandíbula/queixo/linha da boca, almofadas de vibrissas, pernas esguias com articulações e pés traseiros muito longos com sulcos de dedos e garras e cauda muito longa em segmentos com faixas alternadas escuras/claras arqueada sobre o dorso, sem bolsas nas bochechas nem cauda enrolada do macaco",
    ],
  },
  viboras: {
    status: "modelagem-definitiva",
    round: 46,
    catalogPriority: "baixa",
    definitiveRound: 100,
    features: [
      "corpo atarracado em espiral baixa com zigue-zague dorsal escuro, sinal diagnóstico exagerado (forma de referência: víbora em repouso)",
      "cabeça triangular larga com sobrancelhas marcadas e pescoço estreito",
      "olhos laterais com pupila vertical e focinho curto",
      "cauda curta afilada saindo da espiral, sem capuz erguido",
      "definitivo (rodada 100): massas suaves de espirais atarracadas empilhadas com segmentos de bobina, fileiras de escamas nos flancos, zigue-zague dorsal escuro modelado e manchas nos flancos sobre a pelagem em listras, pescoço estreito e garganta clara, cabeça triangular achatada com sobrancelhas pesadas e olhos com anel e pupila vertical, faixa escura atrás do olho, fossetas em fileira junto à boca, narinas, mandíbula/queixo/linha da boca, língua bifurcada curta e cauda curta afilada saindo da espiral, sem capuz erguido nem cabeça redonda da cobra não peçonhenta",
    ],
  },
  cobras_nao_peconhentas: {
    status: "modelagem-definitiva",
    round: 46,
    catalogPriority: "baixa",
    definitiveRound: 100,
    features: [
      "corpo esguio em voltas largas com listras longitudinais, sinal diagnóstico exagerado (forma de referência: cobra não peçonhenta em repouso)",
      "cabeça arredondada pouco distinta do pescoço, sem triângulo nem capuz",
      "olhos redondos grandes e focinho rombudo",
      "cauda longa e fina saindo da espiral",
      "definitivo (rodada 100): massas suaves de voltas largas e esguias com segmentos de bobina, fileiras de escamas nos flancos, listras longitudinais modeladas seguindo as voltas sobre a pelagem em listras, pescoço esguio e garganta clara, cabeça redonda pouco distinta do pescoço com sobrancelhas e olhos redondos grandes com anel e pupila redonda, bochechas claras e escamas labiais, narinas, mandíbula/queixo/linha da boca, língua bifurcada curta e cauda longa e fina em segmentos afilados saindo da espiral, sem triângulo, pupila vertical nem capuz erguido da víbora/naja",
    ],
  },
  najas: {
    status: "modelagem-definitiva",
    round: 46,
    catalogPriority: "baixa",
    definitiveRound: 100,
    features: [
      "capuz largo erguido atrás da cabeça, sinal diagnóstico exagerado (forma de referência: naja em postura de alerta contida)",
      "parte anterior do corpo levantada sobre espiral baixa",
      "garganta clara com faixas escuras e marca clara no capuz",
      "cabeça pequena arredondada e cauda afilada na base",
      "definitivo (rodada 100): massas suaves de espiral baixa com segmentos de bobina, fileiras de escamas nos flancos e faixas escuras modeladas, parte anterior levantada com capuz largo achatado de painel interno claro, bordas segmentadas e nervuras, garganta clara com faixas escuras e marca clara em óculos modelada nas costas do capuz, cabeça pequena redonda com sobrancelhas e olhos com anel, bochechas claras e escamas labiais, narinas, mandíbula/queixo/linha da boca, língua bifurcada curta e cauda afilada na base da espiral, sem cabeça triangular nem pupila vertical da víbora",
    ],
  },
  jabutis: {
    status: "modelagem-definitiva",
    round: 47,
    catalogPriority: "baixa",
    definitiveRound: 101,
    features: [
      "carapaça alta em cúpula com escudos salientes de centro claro, sinal diagnóstico exagerado (forma de referência: jabuti/tartaruga terrestre de porte médio)",
      "borda marginal larga e plastrão claro sob o casco",
      "pernas traseiras colunares com unhas e dianteiras escamosas",
      "cabeça em pescoço curto com bico córneo e cauda curta",
      "definitivo (rodada 101): massas suaves da cúpula alta com escudos vertebrais e costais salientes de centro claro, sulcos transversais, marginais segmentados ao redor da borda, plastrão claro com costuras, pescoço curto com dobras, cabeça com sobrancelhas e olhos com anel, bico córneo com narinas, mandíbula/queixo/linha da boca, pernas colunares com coxa, articulação, fileiras de escamas, dedos e unhas claras e cauda curta, sem casco achatado, pescoço longo nem pés palmados da tartaruga-semiaquática",
    ],
  },
  tartarugas_semiaquaticas: {
    status: "modelagem-definitiva",
    round: 47,
    catalogPriority: "baixa",
    definitiveRound: 101,
    features: [
      "casco oval achatado e hidrodinâmico com quilha baixa, sinal diagnóstico exagerado (forma de referência: tartaruga semiaquática de porte médio)",
      "pescoço longo com faixa clara e cabeça pontuda",
      "pés palmados espalmados com garras, sem pernas colunares",
      "cauda pontuda mais longa que a do jabuti",
      "definitivo (rodada 101): massas suaves do casco oval achatado com quilha central segmentada, escudos vertebrais e costais lisos com sulcos, marginais segmentados, plastrão claro com costuras, pescoço longo erguido com faixa clara lateral e dobras, cabeça pontuda com sobrancelhas e olhos com anel, bico com narinas, mandíbula/queixo/linha da boca, pernas espalmadas com coxa, articulação, fileiras de escamas, painel palmado, quatro dedos unidos com garras e cauda pontuda mais longa, sem cúpula alta nem pernas colunares do jabuti",
    ],
  },
  cecilias: {
    status: "modelagem-definitiva",
    round: 47,
    catalogPriority: "baixa",
    definitiveRound: 101,
    features: [
      "corpo cilíndrico anelado em curva S, sem membros, sinal diagnóstico exagerado (forma de referência: cecília)",
      "cabeça rombuda com fossetas tentaculares junto à boca e olhos minúsculos",
      "anéis claros regulares ao longo do corpo liso",
      "extremidade traseira arredondada, sem cauda distinta nem capuz",
      "definitivo (rodada 101): massas suaves segmentadas seguindo a curva S com anéis claros regulares e sulcos entre os segmentos, dorso e ventre sombreados em fileiras, cabeça rombuda com crânio achatado, fossetas tentaculares claras junto à boca, olhos minúsculos com anel, narinas, mandíbula/queixo/linha da boca e extremidade traseira arredondada com anel terminal, sem membros, escamas, capuz nem cauda distinta das cobras",
    ],
  },
  chinchilas: {
    status: "modelagem-definitiva",
    round: 48,
    catalogPriority: "baixa",
    definitiveRound: 102,
    features: [
      "orelhas redondas enormes e cauda espessa enrolada para cima, sinal diagnóstico exagerado (forma de referência: chinchila)",
      "corpo denso e arredondado de pelagem cinzenta, ventre claro",
      "focinho rombudo com bigodes longos e olhos laterais grandes",
      "coxas traseiras fortes e pés traseiros longos",
      "definitivo (rodada 102): massas suaves do corpo denso com fileiras de pelo no dorso e nos flancos, ventre claro, cabeça redonda com sobrancelhas e olhos laterais com anel, almofadas de bigodes com bigodes longos, mandíbula/queixo/linha da boca e incisivos claros, orelhas redondas enormes com interior claro, borda e dobra, pernas dianteiras finas com patas e sulcos de dedos, coxas fortes e pés traseiros muito longos com sulcos e garras e cauda espessa enrolada para cima com faixas claras e fios, sem corpo-barril sem cauda nem roseta do porquinho-da-índia",
    ],
  },
  porquinhos_da_india: {
    status: "modelagem-definitiva",
    round: 48,
    catalogPriority: "baixa",
    definitiveRound: 102,
    features: [
      "corpo-barril sem cauda visível, sinal diagnóstico exagerado (forma de referência: porquinho-da-índia)",
      "cabeça rombuda de focinho quadrado, orelhas pequenas e bigodes",
      "manchas grandes e roseta de pelo no dorso",
      "pernas curtas com pés pequenos",
      "definitivo (rodada 102): massas suaves do corpo-barril com manchas grandes modeladas nos flancos, roseta dorsal com fios irradiando do centro e crista atrás, cabeça rombuda com sobrancelhas e olhos com anel, orelhas pequenas dobradas com interior claro, almofadas de bigodes com bigodes longos, focinho quadrado com mandíbula/queixo/linha da boca e incisivos claros, traseira plana sem cauda visível e pernas curtas com coxas, articulações, patas e sulcos de dedos com garras, sem orelhas enormes nem cauda enrolada da chinchila",
    ],
  },
  agamas: {
    status: "modelagem-definitiva",
    round: 48,
    catalogPriority: "baixa",
    definitiveRound: 102,
    features: [
      "crista dorsal espinhosa e papo sob a garganta, sinal diagnóstico exagerado (forma de referência: agama)",
      "cabeça triangular larga com sobrancelhas marcadas",
      "escamas ásperas em fileiras laterais e cauda longa curvada",
      "pernas abertas com dedos longos",
      "definitivo (rodada 102): massas suaves do corpo robusto com crista dorsal espinhosa e crista nucal, tubérculos dorsais e fileiras de escamas ásperas nos flancos, cabeça triangular larga com sobrancelhas pesadas e olhos com anel, tímpano redondo, espinhos nas bochechas, focinho rombudo com narinas, mandíbula e linha da boca, papo sob a garganta com dobras e fios, pernas abertas com coxas, articulações e dedos longos com garras e cauda longa curvada para o lado, segmentada e bandada com espinhos dorsais, sem corpo liso nem crista de vela da iguana",
    ],
  },
  ratos: {
    status: "modelagem-definitiva",
    round: 49,
    catalogPriority: "baixa",
    definitiveRound: 103,
    features: [
      "cauda nua escamosa tão longa quanto o corpo, sinal diagnóstico exagerado (forma de referência: rato-marrom)",
      "focinho pontudo com bigodes longos e orelhas redondas",
      "corpo arqueado de ventre claro e olhos laterais",
      "pés traseiros longos e dedos dianteiros curtos",
      "definitivo (rodada 103): massas suaves do corpo arqueado com fileiras de pelo no dorso e nos flancos, ventre claro, cabeça com sobrancelhas e olhos laterais com anel, almofadas de bigodes com bigodes longos até a borda do envelope, focinho pontudo com narinas, mandíbula/queixo/linha da boca e incisivos claros, orelhas redondas grandes com interior claro, borda e dobra, pernas dianteiras finas com patas e sulcos de dedos, coxas fortes e pés traseiros longos com sulcos e garras e cauda nua escamosa segmentada com anéis curvada para o lado, sem bolsas nas bochechas nem cauda quase invisível do hamster",
    ],
  },
  morcegos: {
    status: "modelagem-definitiva",
    round: 49,
    catalogPriority: "baixa",
    definitiveRound: 103,
    features: [
      "asas dobradas com membranas e hastes de dedos, sinal diagnóstico exagerado (forma de referência: morcego de porte médio)",
      "folha nasal, orelhas grandes com interior claro e olhos frontais",
      "garras de polegar nos ombros e membrana caudal",
      "pés de garra agarrados na base do envelope",
      "definitivo (rodada 103): massas suaves do corpo ereto empoleirado com ventre claro e fileiras de pelo no peito, cabeça com sobrancelhas e olhos frontais com anel, folha nasal em painel com crista, focinho com narinas, mandíbula/linha da boca e dentes pequenos, orelhas grandes com interior claro, trago e borda, asas dobradas em membranas em camadas com painéis, hastes de dedos, osso do braço e garras de polegar nos ombros, membrana caudal com dobras e ponta da cauda, pernas curtas e pés agarrados com dedos e garras, sem penas nem bico das aves",
    ],
  },
  sapos: {
    status: "modelagem-definitiva",
    round: 49,
    catalogPriority: "baixa",
    definitiveRound: 103,
    features: [
      "corpo achatado e verrugoso sem cauda, sinal diagnóstico exagerado (forma de referência: sapo de grande porte)",
      "glândulas parotoides e discos de tímpano atrás dos olhos",
      "olhos salientes no topo da cabeça e boca larga",
      "coxas traseiras enormes dobradas e dedos longos",
      "definitivo (rodada 103): massas suaves do corpo achatado com verrugas modeladas no dorso, pregas dorsolaterais claras, dobras nos flancos, ventre e garganta claros com dobras, cabeça larga com sobrancelhas, olhos salientes em torreta com pálpebras, anel e pupila horizontal, glândulas parotoides com poros, discos de tímpano com borda, narinas, boca larga e mandíbula, pernas dianteiras com punhos e quatro dedos, coxas traseiras enormes dobradas com músculos, canelas, pés longos e dedos, sem cauda, pele lisa nem pregas dorsolaterais da rã",
    ],
  },
  hamsters: {
    status: "modelagem-definitiva",
    round: 50,
    catalogPriority: "baixa",
    definitiveRound: 104,
    features: [
      "bolsas das bochechas estufadas para os lados, sinal diagnóstico exagerado (forma de referência: hamster)",
      "corpo redondo dourado de ventre claro e dorso mais escuro",
      "orelhas redondas pequenas, olhos laterais e incisivos claros",
      "cauda quase invisível e pés curtos, sem a cauda longa do rato",
      "definitivo (rodada 104): massas suaves do corpo redondo com fileiras de pelo no dorso e nos flancos, ventre claro e faixa dorsal escura, bolsas das bochechas enormes estufadas para os lados com dobras, cabeça redonda com sobrancelhas e olhos laterais com anel, almofadas de bigodes com bigodes longos, focinho rombudo com mandíbula/queixo/linha da boca, narinas e incisivos claros, orelhas redondas pequenas com interior claro, borda e dobra, pernas dianteiras finas com patas e sulcos de dedos, coxas fortes e pés traseiros curtos com sulcos e garras e cauda quase invisível, sem cauda nua escamosa nem focinho pontudo do rato",
    ],
  },
  lagartixas: {
    status: "modelagem-definitiva",
    round: 50,
    catalogPriority: "baixa",
    definitiveRound: 104,
    features: [
      "olhos enormes sem pálpebras com pupila vertical, sinal diagnóstico exagerado (forma de referência: lagartixa)",
      "dedos abertos com almofadas adesivas largas",
      "pele granulosa com fileiras de tubérculos no dorso",
      "cauda afilada curvada para o lado, com faixas",
      "definitivo (rodada 104): massas suaves do corpo achatado com fileiras de tubérculos granulosos no dorso e fileiras de escamas nos flancos, ventre claro e franja na garganta, cabeça larga com olhos enormes sem pálpebras, pupila vertical, anel e sobrancelha, abertura do ouvido, focinho rombudo com narinas, mandíbula e linha da boca, pernas abertas com coxas, articulações, painéis largos de almofadas adesivas e quatro dedos longos com garras por pé e cauda afilada curvada para o lado, segmentada e com faixas, sem crista espinhosa, papo nem escamas ásperas do agama",
    ],
  },
  ras: {
    status: "modelagem-definitiva",
    round: 50,
    catalogPriority: "baixa",
    definitiveRound: 104,
    features: [
      "coxas traseiras enormes e pés longos com membrana, sinal diagnóstico exagerado (forma de referência: rã de grande porte)",
      "pele lisa sem verrugas nem glândulas parotoides, diferente do sapo",
      "pregas dorsolaterais claras ao longo do dorso",
      "olhos salientes no topo da cabeça e tímpano redondo atrás do olho",
      "definitivo (rodada 104): massas suaves do corpo esguio e liso com pregas dorsolaterais claras, dobras nos flancos, manchas dorsais, ventre e garganta claros com dobras, cabeça larga com sobrancelhas, olhos salientes em torreta com pálpebras, anel e pupila horizontal, discos de tímpano redondos com borda, narinas, boca larga e mandíbula, pernas dianteiras finas com punhos e quatro dedos, coxas traseiras enormes dobradas com músculos e canelas, pés longos com painel de membrana entre cinco dedos, sem verrugas, glândulas parotoides nem discos adesivos da perereca",
    ],
  },
  gerbos: {
    status: "modelagem-definitiva",
    round: 51,
    catalogPriority: "baixa",
    definitiveRound: 105,
    features: [
      "patas e pés traseiros enormes de saltador, sinal diagnóstico exagerado (forma de referência: gerbil-mongol)",
      "cauda longa peluda com tufo escuro na ponta, diferente da cauda nua do rato",
      "olhos grandes e escuros, orelhas redondas e ventre claro",
      "focinho curto com bigodes e incisivos claros, sem bolsas nas bochechas",
      "definitivo (rodada 105): massas suaves do corpo arenoso com fileiras de pelo no dorso e nos flancos e ventre claro, cabeça redonda com sobrancelhas, olhos enormes escuros salientes com anel, almofadas de bigodes com bigodes longos, focinho curto rombudo com mandíbula/queixo/linha da boca, narinas e incisivos claros, orelhas redondas com interior claro, borda e dobra, pernas dianteiras finas com patas e sulcos de dedos, coxas enormes de saltador e pés traseiros muito longos com sulcos e garras e cauda longa peluda curvada para cima com faixas e tufo escuro na ponta, sem bolsas nas bochechas do hamster nem cauda nua escamosa do rato/camundongo",
    ],
  },
  salamandras: {
    status: "modelagem-definitiva",
    round: 51,
    catalogPriority: "baixa",
    definitiveRound: 105,
    features: [
      "cauda longa afilada e sulcos costais no tronco, sinal diagnóstico exagerado (forma de referência: salamandra de porte médio)",
      "pele lisa e úmida com manchas claras, sem verrugas nem escamas",
      "cabeça rombuda com olhos salientes e pálpebras, diferente da rã e do sapo",
      "pernas curtas abertas com dedos longos",
      "definitivo (rodada 105): massas suaves do tronco liso e úmido com sulcos costais modelados no dorso e nos flancos, manchas claras dorsais, dobras nos flancos, ventre e garganta claros, cabeça rombuda com sobrancelhas, olhos salientes em torreta com pálpebras, anel e pupila, glândulas nas bochechas, narinas, boca larga e mandíbula, pernas curtas abertas com dedos longos (quatro à frente, cinco atrás) e cauda longa afilada curvada para o lado com crista baixa e faixas, sem verrugas/parotoides do sapo, escamas da lagartixa nem membrana da rã",
    ],
  },
  camundongos: {
    status: "modelagem-definitiva",
    round: 51,
    catalogPriority: "baixa",
    definitiveRound: 105,
    features: [
      "orelhas redondas enormes para o corpo, sinal diagnóstico exagerado (forma de referência: camundongo)",
      "focinho pontudo com bigodes longos e olhos grandes laterais",
      "cauda fina escamosa tão longa quanto o corpo, sem tufo",
      "ventre claro e pés traseiros pequenos, sem as patas de saltador do gerbo",
      "definitivo (rodada 105): massas suaves do corpo pequeno e esguio com fileiras de pelo no dorso e nos flancos e ventre claro, cabeça com sobrancelhas e olhos laterais com anel, orelhas redondas enormes para o corpo com interior claro, borda e dobra, almofadas de bigodes com bigodes longos, focinho pontudo com narinas, linha da boca, mandíbula, queixo e incisivos claros, pernas dianteiras finas com patas e sulcos de dedos, pés traseiros pequenos com sulcos e garras e cauda fina escamosa com anéis curvada atrás, sem pés de saltador nem tufo escuro do gerbo",
    ],
  },
  escorpioes: {
    status: "modelagem-definitiva",
    round: 52,
    catalogPriority: "baixa",
    definitiveRound: 106,
    features: [
      "pinças enormes dos pedipalpos à frente, sinal diagnóstico exagerado (forma de referência: escorpião de grande porte)",
      "cauda segmentada arqueada sobre o dorso, terminando em ferrão",
      "corpo achatado segmentado com olhos medianos no cefalotórax",
      "oito pernas de marcha, sem asas nem antenas do inseto genérico",
          "definitivo (rodada 106): mesossoma achatado com placas tergais, faixas, crista mediana e espiráculos, ventre claro com pentes, carapaça com sulcos e olhos medianos/laterais, quelíceras com dedos, pedipalpos enormes com palma cristas/cerdas e dedos com dentes, oito pernas articuladas com faixas claras e garra, metassoma de cinco segmentos arqueado com quilhas, télson e ferrão curvo, sem asas nem antenas",
    ],
  },
  aranhas: {
    status: "modelagem-definitiva",
    round: 52,
    catalogPriority: "baixa",
    definitiveRound: 106,
    features: [
      "oito pernas longas arqueadas com joelhos altos, sinal diagnóstico exagerado (forma de referência: aranha de grande porte)",
      "corpo em duas partes: abdômen redondo grande e cefalotórax menor",
      "aglomerado de olhos e pedipalpos à frente, quelíceras para baixo",
      "fiandeiras na ponta do abdômen, sem asas nem antenas",
          "definitivo (rodada 106): abdômen redondo com marca dorsal clara, chevrons, cerdas nos flancos, ventre claro e fiandeiras segmentadas, pedicelo estreito, cefalotórax com sulco e estrias, oito olhos em duas fileiras, quelíceras com presas e dentes, pedipalpos com bulbo e oito pernas longas arqueadas com joelhos altos, faixas claras e garra, sem asas nem antenas",
    ],
  },
  pererecas: {
    status: "modelagem-definitiva",
    round: 52,
    catalogPriority: "baixa",
    definitiveRound: 106,
    features: [
      "discos adesivos enormes nas pontas dos dedos, sinal diagnóstico exagerado (forma de referência: perereca)",
      "olhos grandes salientes no topo da cabeça e pele lisa",
      "pernas traseiras longas dobradas ao lado do corpo, sem membrana entre os dedos",
      "ventre claro e faixa lateral clara, diferente da rã e do sapo",
          "definitivo (rodada 106): corpo esguio e liso com faixa lateral clara, dobras, manchas dorsais, ventre/garganta claros, cabeça larga com olhos enormes em torreta, pálpebras e pupila horizontal, tímpanos com borda, boca larga, pernas dianteiras finas, coxas traseiras longas dobradas, pés sem membrana e discos adesivos enormes e claros em todos os dedos, sem verrugas nem parotoides",
    ],
  },
  "bichos-pau": {
    status: "modelagem-definitiva",
    round: 53,
    catalogPriority: "baixa",
    definitiveRound: 107,
    features: [
      "corpo segmentado em forma de graveto, sinal diagnóstico exagerado (forma de referência: bicho-pau de grande porte)",
      "seis pernas muito longas e articuladas, as dianteiras estendidas para a frente",
      "antenas finas e longas sobre a cabeça pequena, sem asas do inseto genérico",
      "abdômen afilado com cercos na ponta",
          "definitivo (rodada 107): abdômen de graveto segmentado com faixas escuras, crista dorsal, faixa lateral clara, espinhos nos flancos e cercos, três segmentos de tórax com botões de asa, cabeça com olhos compostos, palpos e antenas longas segmentadas, seis pernas muito longas articuladas com joelhos, faixas, espinhos, tarsos e garras, sem asas nem patas raptoriais",
    ],
  },
  musaranhos: {
    status: "modelagem-definitiva",
    round: 53,
    catalogPriority: "baixa",
    definitiveRound: 107,
    features: [
      "focinho longo, pontudo e móvel com bigodes, sinal diagnóstico exagerado (forma de referência: musaranho)",
      "olhos minúsculos e orelhas pequenas escondidas no pelo, diferente das orelhas enormes do camundongo",
      "corpo aveludado baixo sobre pernas curtas",
      "cauda fina de comprimento médio, sem tufo nem anéis",
          "definitivo (rodada 107): corpo aveludado baixo com fileiras de pelo no dorso/flancos e ventre claro, olhos minúsculos com anel, orelhas pequenas escondidas no pelo com interior claro, focinho longo pontudo e móvel com nariz, narinas, boca, mandíbula e bigodes longos, dentes pontudos, pernas curtas com pés de cinco dedos, sulcos e garras, cauda fina segmentada com faixas, sem tufo nem anéis",
    ],
  },
  borboletas: {
    status: "modelagem-definitiva",
    round: 53,
    catalogPriority: "baixa",
    definitiveRound: 107,
    features: [
      "quatro asas largas abertas em V suave, sinal diagnóstico exagerado (forma de referência: borboleta de grande porte)",
      "olhos compostos grandes e antenas terminadas em clava",
      "manchas e ocelos nas asas, com nervuras modeladas",
      "corpo fino segmentado e seis pernas de apoio",
          "definitivo (rodada 107): abdômen segmentado com faixas escuras, tórax felpudo, olhos compostos enormes, palpos, probóscide enrolada e antenas segmentadas terminadas em clava, quatro asas largas abertas em V com margens escuras, manchas claras, ocelos com anel e centro escuro, nervuras radiantes e franja recortada, seis pernas articuladas, sem asas em tenda nem antenas plumosas",
    ],
  },
  "louva-a-deus": {
    status: "modelagem-definitiva",
    round: 54,
    catalogPriority: "baixa",
    definitiveRound: 108,
    features: [
      "patas dianteiras raptoriais dobradas em oração, com espinhos, sinal diagnóstico exagerado (forma de referência: louva-a-deus de grande porte)",
      "cabeça triangular móvel com olhos compostos enormes e três ocelos",
      "protórax longo e ereto, diferente do corpo de graveto do bicho-pau",
      "asas dobradas sobre o abdômen segmentado e quatro pernas de marcha",
      "definitivo (rodada 108): abdômen segmentado com faixas, faixa lateral clara, espinhos e cercos, asas dobradas com borda escura, nervuras e franja, protórax longo ereto com bandas e quilha ventral, cabeça triangular com olhos compostos enormes, pseudopupilas, três ocelos, peças bucais, palpos e antenas segmentadas, patas raptoriais em oração com coxa longa, fêmur espesso com sulco, tíbia dobrada contra ele, espinhos, tarso em gancho e garra, quatro pernas de marcha articuladas, sem corpo de graveto nem seis pernas do bicho-pau",
    ],
  },
  mariposas: {
    status: "modelagem-definitiva",
    round: 54,
    catalogPriority: "baixa",
    definitiveRound: 108,
    features: [
      "antenas plumosas em pena, sinal diagnóstico exagerado (forma de referência: mariposa de grande porte), sem a clava da borboleta",
      "corpo robusto e peludo, com tórax felpudo",
      "asas dobradas em tenda sobre o dorso em repouso, diferente das asas abertas da borboleta",
      "olhos compostos grandes e palpos curtos à frente da cabeça",
      "definitivo (rodada 108): abdômen espesso segmentado com faixas, tórax felpudo com crista e fileiras de pelo nos flancos, olhos compostos enormes com pseudopupilas, palpos curtos, probóscide enrolada e antenas plumosas com barbas sem clava, asas dobradas em tenda com faixas transversais, ocelo com anel e centro escuro, nervuras, manchas claras e franja recortada, seis pernas articuladas, sem asas abertas em V nem antenas em clava da borboleta",
    ],
  },
  "caracois-terrestres": {
    status: "modelagem-definitiva",
    round: 54,
    catalogPriority: "baixa",
    definitiveRound: 108,
    features: [
      "concha em espiral com voltas e linhas de crescimento, sinal diagnóstico exagerado (forma de referência: caracol terrestre de grande porte)",
      "dois tentáculos oculares altos com olhos nas pontas e dois tentáculos curtos",
      "pé largo e achatado de rastejar, com franja e cauda pontuda",
      "manto e abertura da concha sobre o corpo mole, sem pernas nem asas",
      "definitivo (rodada 108): pé largo de rastejar com sola clara, franja recortada e ondas pedais, corpo mole com manto em colar e poro respiratório, concha em espiral com voltas concêntricas até o ápice, linhas de crescimento, faixas espirais e manchas, abertura escura com lábio claro, cabeça com boca e mandíbula, tentáculos oculares altos segmentados com olhos nas pontas, tentáculos curtos e dobras no pescoço, sem pernas, asas nem manto em sela da lesma",
    ],
  },
  gafanhotos: {
    status: "modelagem-definitiva",
    round: 55,
    catalogPriority: "baixa",
    definitiveRound: 109,
    features: [
      "fêmur traseiro enorme dobrado em Z, com tíbia longa e espinhosa, sinal diagnóstico exagerado (forma de referência: gafanhoto de grande porte)",
      "pronoto em sela sobre o tórax e cabeça vertical com olhos compostos grandes",
      "asas anteriores coriáceas dobradas em telhado sobre o abdômen segmentado",
      "antenas curtas, diferente das antenas longas do grilo, e aparelho bucal mastigador",
      "definitivo (rodada 109): abdômen segmentado com faixas, faixa lateral clara, cercos e ovipositor, tégminas em telhado com borda escura, nervuras e leque da asa posterior dobrado, pronoto em sela com crista mediana, lobos laterais e sulcos, cabeça vertical com olhos compostos enormes, pseudopupilas, três ocelos, mandíbulas, palpos e antenas curtas segmentadas, fêmur traseiro enorme com bandas em chevron e sulco, tíbia longa espinhosa dobrada sob ele com tarso e garras, quatro pernas de marcha articuladas, sem antenas longas nem tégminas planas do grilo",
    ],
  },
  centopeias: {
    status: "modelagem-definitiva",
    round: 55,
    catalogPriority: "baixa",
    definitiveRound: 109,
    features: [
      "tronco achatado de muitos segmentos, cada um com um par de pernas, sinal diagnóstico exagerado (forma de referência: centopeia de grande porte)",
      "forcípulas curvadas sob a cabeça, sem asas nem élitros do inseto genérico",
      "antenas longas e segmentadas à frente da cabeça achatada",
      "último par de pernas longo, arrastado para trás como cauda",
      "definitivo (rodada 109): tronco achatado de dez segmentos com placas tergais, sulco mediano, esternitos claros e espiráculos nos flancos, um par de pernas articuladas por segmento com garra, cabeça achatada com aglomerados de ocelos, peças bucais e antenas longas segmentadas, forcípulas curvadas com base inchada e garra de veneno sob a cabeça, último par de pernas espesso arrastado para trás, sem asas nem tronco cilíndrico de dois pares por anel do piolho-de-cobra",
    ],
  },
  lesmas: {
    status: "modelagem-definitiva",
    round: 55,
    catalogPriority: "baixa",
    definitiveRound: 109,
    features: [
      "corpo mole sem concha, com manto em sela sobre o dorso, sinal diagnóstico exagerado (forma de referência: lesma de grande porte), diferente do caracol",
      "poro respiratório visível no lado do manto e quilha dorsal até a cauda pontuda",
      "dois tentáculos oculares altos com olhos nas pontas e dois tentáculos curtos",
      "pé largo e achatado de rastejar, com franja e sola clara",
      "definitivo (rodada 109): pé largo de rastejar com sola clara, franja recortada e ondas pedais, corpo mole com tubérculos enrugados nos flancos, linhas de sulco e manchas dorsais, manto em sela com manchas granulares e um único poro respiratório no lado direito, quilha dorsal até a cauda pontuda, cabeça com boca e mandíbula, tentáculos oculares altos segmentados com olhos nas pontas e tentáculos curtos, sem pernas, asas nem concha em espiral do caracol",
    ],
  },
  "piolhos-de-cobra": {
    status: "modelagem-definitiva",
    round: 56,
    catalogPriority: "baixa",
    definitiveRound: 110,
    features: [
      "tronco cilíndrico de muitos anéis, cada um com dois pares de pernas curtas, sinal diagnóstico exagerado (forma de referência: diplópode de grande porte), diferente do tronco achatado da centopeia",
      "cabeça arredondada com antenas curtas e olhos simples, sem forcípulas",
      "poros defensivos (ozoporos) marcados nas laterais dos anéis",
      "extremidade traseira arredondada, sem último par de pernas em cauda",
      "definitivo (rodada 110): tronco cilíndrico de dez anéis lisos com sulcos escuros entre eles, placas dorsais com crista mediana, quilhas laterais e ozoporos em fileira nos flancos, esternito claro sob o tronco, cabeça arredondada com aglomerados de ocelos, peças bucais e antenas curtas segmentadas em clava, dois pares de pernas articuladas curtas por anel com pé no chão, extremidade traseira arredondada com telson, sem forcípulas nem tronco achatado da centopeia",
    ],
  },
  besouros: {
    status: "modelagem-definitiva",
    round: 56,
    catalogPriority: "baixa",
    definitiveRound: 110,
    features: [
      "élitros em cúpula oval divididos pela sutura central, com sulcos longitudinais, sinal diagnóstico exagerado (forma de referência: besouro de grande porte)",
      "pronoto em escudo sobre o tórax e escutelo triangular entre os élitros",
      "antenas com lamelas em leque e mandíbulas curtas à frente da cabeça recolhida",
      "seis pernas articuladas sob o corpo, sem asas abertas em repouso",
      "definitivo (rodada 110): élitros em cúpula oval divididos pela sutura central com sulcos longitudinais, fileiras de pontuações, ombros e borda traseira, escutelo triangular e pigídio, pronoto em escudo com sulco e bordas laterais, cabeça recolhida com olhos compostos e pseudopupilas, mandíbulas dentadas, palpos e antenas lameladas em leque, segmentos ventrais e seis pernas articuladas com joelhos, faixas, espinhos, tarsos e garras, sem asas abertas em repouso",
    ],
  },
  minhocas: {
    status: "modelagem-definitiva",
    round: 56,
    catalogPriority: "baixa",
    definitiveRound: 110,
    features: [
      "corpo mole cilíndrico de muitos anéis (metâmeros), sinal diagnóstico exagerado (forma de referência: minhoca de grande porte), sem pernas, olhos nem antenas",
      "clitelo em sela mais espesso e claro no terço dianteiro",
      "prostômio pontudo à frente e extremidade traseira afilada",
      "cerdas curtas sob os anéis e vaso dorsal marcado sobre o dorso",
      "definitivo (rodada 110): corpo mole cilíndrico de dezesseis anéis com sulcos entre os metâmeros, clitelo espesso e claro em sela no terço dianteiro com manchas glandulares e cristas, prostômio pontudo sobre a boca com lábio, vaso dorsal marcado sobre o dorso, poros dorsais, cerdas curtas em fileiras ventrais e laterais sob os anéis e extremidade traseira afilada e achatada, sem pernas, olhos nem antenas",
    ],
  },
  formigas: {
    status: "modelagem-definitiva",
    round: 57,
    catalogPriority: "baixa",
    definitiveRound: 111,
    features: [
      "cintura estreita de dois nós (pecíolo e pós-pecíolo) entre tórax e gáster, sinal diagnóstico exagerado (forma de referência: formiga operária de grande porte)",
      "antenas geniculadas com escapo longo e clava segmentada, sem asas",
      "cabeça grande com mandíbulas triangulares dentadas e olhos compostos",
      "gáster oval com faixas de segmentos e seis pernas articuladas",
      "definitivo (rodada 111): gáster oval de quatro segmentos inchando com faixas escuras, faixa dorsal, manchas nos flancos e ventre claro, pecíolo de dois nós elevados com cristas, mesossoma alongado de pronoto/mesonoto/propódeo com quilha dorsal e espinhos propodeais, cabeça grande com bochechas, clípeo, mandíbulas triangulares dentadas, palpos, olhos compostos com pseudopupilas e três ocelos, antenas geniculadas de escapo longo e funículo segmentado e seis pernas articuladas com joelhos, faixas, espinhos, tarsos e garras, sem asas",
    ],
  },
  abelhas: {
    status: "modelagem-definitiva",
    round: 57,
    catalogPriority: "baixa",
    definitiveRound: 111,
    features: [
      "tórax robusto e felpudo com abdômen listrado de faixas escuras, sinal diagnóstico exagerado (forma de referência: abelha melífera)",
      "asas membranosas claras sobre o dorso, com nervuras modeladas",
      "olhos compostos grandes, antenas geniculadas curtas e língua curta",
      "cestinhas de pólen claras nas pernas traseiras e ferrão curto",
      "definitivo (rodada 111): abdômen listrado de três segmentos inchando com manchas dorsais, ventre claro e ferrão curto, tórax robusto e felpudo com fileiras de tufo claro sobre o músculo de voo, escutelo e pescoço, asas anterior e posterior claras sobre o dorso com nervuras e margens escuras, cabeça grande com olhos compostos e pseudopupilas, três ocelos, clípeo, língua curta, mandíbulas e palpos, antenas geniculadas, cestinhas de pólen cheias com borda nas pernas traseiras e seis pernas articuladas, sem a cintura de fio nem o corpo liso da vespa",
    ],
  },
  vespas: {
    status: "modelagem-definitiva",
    round: 57,
    catalogPriority: "baixa",
    definitiveRound: 111,
    features: [
      "cintura de fio (pecíolo fino) e gáster pontudo com faixas bem marcadas, sinal diagnóstico exagerado (forma de referência: vespa social), diferente do corpo felpudo da abelha",
      "corpo liso e brilhante, sem felpo, com cabeça larga e olhos reniformes",
      "asas dobradas longitudinalmente sobre o dorso e antenas com pontas curvadas",
      "pernas longas penduradas sob o corpo e ferrão na ponta do gáster",
      "definitivo (rodada 111): gáster pontudo de quatro segmentos inchando com faixas bem marcadas, manchas dorsais, ventre claro e ferrão atrás do pecíolo de fio com nó de crista, tórax liso e esguio de pronoto/mesonoto com marca clara no escutelo e placas laterais, asas dobradas longitudinalmente sobre o dorso com nervuras ao longo da dobra, cabeça larga com olhos reniformes e pseudopupilas, três ocelos, clípeo claro, mandíbulas dentadas e palpos, antenas de funículo curvado para baixo e seis pernas longas articuladas penduradas sob o corpo, sem o felpo da abelha nem o pecíolo de dois nós da formiga",
    ],
  },
  cupins: {
    status: "modelagem-definitiva",
    round: 58,
    catalogPriority: "baixa",
    definitiveRound: 112,
    features: [
      "corpo mole e claro sem cintura estreita entre tórax e abdômen, sinal diagnóstico exagerado (forma de referência: cupim), diferente da formiga de pecíolo de dois nós",
      "antenas retas moniliformes (em contas), sem o cotovelo da antena da formiga, e sem asas",
      "cabeça grande com mandíbulas fortes e olhos pequenos",
      "abdômen oval segmentado, cercos curtos e seis pernas curtas",
      "definitivo (rodada 112): abdômen mole de quatro segmentos inchando com faixas escuras, placas tergais, espiráculos, faixa dorsal, ventre claro e cercos curtos, tórax largo de pronoto/mesonoto/metatórax ligado ao abdômen sem cintura de pecíolo, cabeça grande com bochechas, clípeo, poro da fontanela, olhos compostos pequenos com pseudopupilas, soquetes antenais, mandíbulas dentadas e palpos, antenas retas moniliformes em contas e seis pernas articuladas curtas, sem asas nem o cotovelo da formiga",
    ],
  },
  grilos: {
    status: "modelagem-definitiva",
    round: 58,
    catalogPriority: "baixa",
    definitiveRound: 112,
    features: [
      "antenas finas mais longas que o corpo, sinal diagnóstico exagerado (forma de referência: grilo), diferente das antenas curtas do gafanhoto",
      "tégminas planas sobre o dorso e cercos longos atrás do abdômen",
      "fêmur traseiro de salto dobrado ao lado do corpo, com tímpano marcado na tíbia dianteira",
      "cabeça redonda com olhos compostos grandes e aparelho bucal mastigador",
      "definitivo (rodada 112): abdômen segmentado sob tégminas planas com nervuras longitudinais e transversais, margens escuras, espelho sonoro claro e crista de lima, ponta do leque da asa posterior, cercos longos e ovipositor em agulha, pronoto em sela sobre tórax profundo, cabeça redonda com olhos compostos grandes e pseudopupilas, três ocelos, clípeo, mandíbulas dentadas e palpos, antenas em fio mais longas que o corpo, fêmures traseiros enormes com bandas em chevron e sulco, tíbias longas espinhosas dobradas sob eles e quatro pernas de marcha com tímpano claro na tíbia dianteira, sem as antenas curtas nem as tégminas em telhado do gafanhoto",
    ],
  },
  baratas: {
    status: "modelagem-definitiva",
    round: 58,
    catalogPriority: "baixa",
    definitiveRound: 112,
    features: [
      "corpo oval achatado sob pronoto em escudo semicircular que cobre a cabeça, sinal diagnóstico exagerado (forma de referência: barata de grande porte)",
      "antenas longas e finas à frente, com olhos compostos nas laterais da cabeça recolhida",
      "tégminas coriáceas com sutura central e nervuras sobre o abdômen",
      "cercos segmentados atrás e pernas espinhosas sob o corpo achatado",
      "definitivo (rodada 112): corpo oval achatado com abdômen segmentado, fileiras de tergitos, espiráculos e ventre claro, tégminas coriáceas com sutura central, nervuras longitudinais e transversais, margens escuras e faixas laterais claras, pronoto em escudo semicircular com borda clara, disco escuro e manchas cobrindo a cabeça recolhida, olhos compostos reniformes com pseudopupilas, fenestras claras, clípeo, mandíbulas dentadas e palpos, antenas longas em fio, cercos segmentados, placas coxais grandes e achatadas e seis pernas articuladas espinhosas espalhadas sob o corpo, sem os élitros em cúpula divididos do besouro",
    ],
  },
}

export function animalModelingStatusFor(
  placement: AnimalPlacement,
): AnimalModelingStatus {
  const own = ANIMAL_MODELING_STATUS[placement.animalKey]
  return {
    status: own?.status ?? "blocagem",
    silhouetteClass: silhouetteClassFor(placement),
    round: own?.round ?? null,
    catalogPriority: own?.catalogPriority ?? null,
    features: own?.features ?? [],
    definitiveRound: own?.definitiveRound,
  }
}

/**
 * Blockout dimensions table for the catalogue Space: one row per group
 * (162), with the final envelope in metres every blockout/own model must
 * fill exactly — definitive modelling later inherits these measures
 * unchanged. Derived from the planner's placements, never re-typed here.
 */
export interface AnimalBlockoutDimensions {
  animalKey: string
  animal: string
  quantity: number
  /** Final envelope [length, height, width] in metres. */
  dimensionsM: Vec3
  silhouetteClass: AnimalSilhouetteClass
  modelingStatus: "blocagem" | "modelo-proprio" | "modelagem-definitiva"
  enclosure: string
  module: string
  dimensionBasis: string
}

export const ANIMAL_BLOCKOUT_DIMENSIONS: readonly AnimalBlockoutDimensions[] =
  (() => {
    const byKey = new Map<string, AnimalPlacement[]>()
    for (const placement of animalPlacements) {
      const group = byKey.get(placement.animalKey) ?? []
      group.push(placement)
      byKey.set(placement.animalKey, group)
    }
    return [...byKey.values()].map(group => {
      const first = group[0]
      return {
        animalKey: first.animalKey,
        animal: first.animal,
        quantity: group.length,
        dimensionsM: first.dimensions,
        silhouetteClass: silhouetteClassFor(first),
        // Round 58: all 162 groups carry an own model; round 59 starts
        // definitive modelling. The ficha record stays Space/test
        // metadata, tree-shaken out of the shipped JS.
        modelingStatus: ANIMAL_DEFINITIVE_MODEL_KEYS.includes(first.animalKey)
          ? ("modelagem-definitiva" as const)
          : ("modelo-proprio" as const),
        enclosure: first.enclosure,
        module: first.module,
        dimensionBasis: first.dimensionBasis,
      }
    })
  })()

/**
 * Housing class is the planner's own taxonomy, so the silhouette follows the
 * same grouping that sized the pen instead of inventing a second catalogue;
 * the round-2 subclasses above only split out body plans the generic read
 * misrepresented (long neck, trunk, horn, shell, primate, kangaroo, bat,
 * legless coil).
 *
 * Biblical alignment (owner direction, 2026-12-15; see docs/BASE-BIBLICA.md):
 * quantities are the planner's, not this lane's — clean animals and birds at
 * seven pairs, the rest one pair (Gn 7:2-3), which the catalogue encodes as
 * 64 groups of 14 and 98 groups of 2 — 1,092 planning units, after the
 * owner-approved catalogue resolutions (2026-12-15,
 * docs/RESOLUCAO-CRITERIOS-CATALOGO.md) moved ocapis to clean / seven pairs
 * and the planner resized their pen on deck 2 (outside this lane:
 * enclosureLayout/plannedEnclosures). Grasshoppers/crickets as Levitically clean
 * keeping one pair, and the birds' Levitical substatus, change no quantity
 * or silhouette here. What counts as a "kind" (min) and the
 * clean/unclean boundary stay open questions for that document; a silhouette
 * class is a housing read, never a claim about biblical taxonomy.
 *
 * Age is likewise a void in the text: Gn 6:19-20 and 7:2-3 speak of pairs
 * and kinds, never of adults or young (see docs/BASE-BIBLICA.md). The
 * envelope each silhouette fills is the project's own calibration, recorded
 * per group as dimensionBasis in the catalogue — today mostly
 * "adulto_representativo", with the twelve largest groups sized as
 * "jovem_independente_proporcional". Proportions drawn inside the envelope
 * therefore assert neither adult nor juvenile; this lane does not rescale
 * anything on its own. Owner decision (2026-12-15): young adults for most
 * groups, juveniles for the large ones — close to the current calibration,
 * but any resizing to match it exactly belongs to the catalogue/planner
 * dimensions, and these silhouettes follow automatically.
 */
export function silhouetteClassFor(placement: AnimalPlacement): AnimalSilhouetteClass {
  const subclass = subclassFor(placement.animalKey)
  if (subclass) return subclass
  switch (placement.housingClass) {
    case "large_bird":
    case "small_bird":
      // Every bird group carries an own model (round 29 retired the
      // generic "ave" class); an unlisted bird is a catalogue change
      // this lane must model, never silently misread as a quadruped.
      throw new Error(`Ave sem modelo próprio: ${placement.animalKey}`)
    case "small_mammal":
    case "small_cage":
      // Every small mammal carries an own model (round 53 retired the
      // generic "pequeno-mamifero" class); an unlisted one is a
      // catalogue change this lane must model, never silently misread.
      throw new Error(`Pequeno mamífero sem modelo próprio: ${placement.animalKey}`)
    case "terrarium":
    case "micro_terrarium":
      // Every terrarium/micro-terrarium group carries an own model
      // (round 52 retired the generic "reptil" class); an unlisted one
      // is a catalogue change this lane must model, never silently
      // misread as an insect or small mammal.
      throw new Error(`Réptil/anfíbio sem modelo próprio: ${placement.animalKey}`)
    case "insectarium":
      // Every insectarium group carries an own model (round 58 retired
      // the generic "inseto" class); an unlisted one is a catalogue
      // change this lane must model, never silently misread.
      throw new Error(`Inseto sem modelo próprio: ${placement.animalKey}`)
    default:
      // Every herd/large/medium mammal carries an own model or a
      // body-plan subclass (round 36 retired the generic "quadrupede"
      // class); an unlisted one is a catalogue change this lane must
      // model, never silently misread.
      throw new Error(`Mamífero sem modelo próprio: ${placement.animalKey}`)
  }
}

/** Partition only: every placement object is passed through untouched. */
export function groupAnimalPlacements(
  placements: readonly AnimalPlacement[] = animalPlacements,
): Record<AnimalSilhouetteClass, AnimalPlacement[]> {
  const groups = {} as Record<AnimalSilhouetteClass, AnimalPlacement[]>
  for (const kind of ANIMAL_SILHOUETTE_CLASSES) groups[kind] = []
  for (const placement of placements) groups[silhouetteClassFor(placement)].push(placement)
  return groups
}

// ---------------------------------------------------------------------------
// Round 4: visible growth of the juveniles during the year inside, and a
// sober per-group coat (colour + pattern) inside the same instanced mesh.
//
// Growth: the planner's envelope is the EXIT size. A juvenile group boards
// smaller inside that envelope and grows to fill it exactly at progress 1,
// feet anchored to the pen floor, never exceeding the envelope on any axis.
// userData.individuals (collision) stays the planner's placements verbatim,
// so the collision envelope is the exit envelope from day one — conservative
// and unchanged. Non-juvenile groups (young adults, per the owner's
// 2026-12-15 decision) do not scale at all. Progress is per group: a single
// number for every juvenile group, or a record keyed by animalKey.
// ---------------------------------------------------------------------------

export type AnimalGrowthProgress = number | Readonly<Record<string, number>>

/** Shared face offsets (revision 43 slimming): the long literals
 *  repeated across builders; part() only reads them. */
const Z04 = 0.04
const Z08 = 0.08
const Z06 = 0.06
const Z16 = 0.16
const Z12 = 0.12
const Z465 = 0.465
const Z475 = 0.475
const Z455 = 0.455
const Z485 = 0.485
const N65 = 0.065
const N75 = 0.075
const Z435 = 0.435
const Z445 = 0.445
const N16 = 0.016
const N28 = 0.028
const N18 = 0.018
const Z405 = 0.405
const N85 = 0.085
const N32 = 0.032
const Z425 = 0.425
const Z18 = 0.18
const Z14 = 0.14
const Z24 = 0.24
const Z34 = 0.34
const Z36 = 0.36
const Z28 = 0.28
const Z32 = 0.32
const Z44 = 0.44
/** Round 57 slimming: 0.45 repeated ~480 times in the builders. */
const Z45 = 0.45
/** Shared side offset (revision 56 slimming): the 0.26 offset
 *  repeated across builders; part() only reads it. */
const Z26 = 0.26
/** Round 58 slimming: 0.02 repeated ~620 times in the builders. */
const Z02 = 0.02
/** Round 59 slimming: 0.05 repeated ~540 times in the builders. */
const Z05 = 0.05
/** Round 60 slimming: 0.07 repeated ~500 times in the builders. */
const Z07 = 0.07
const Z09 = 0.09
/** Round 62 slimming: 0.22 repeated ~540 times in the builders. */
const Z22 = 0.22
/** Round 63 slimming: 0.35 repeated ~410 times in the builders. */
const Z35 = 0.35
/** Round 65 slimming: 0.15 repeated ~340 times in the builders. */
const Z15 = 0.15
/** Round 67 slimming: the 0.03 literal repeated ~290 times. */
const Z03 = 0.03
/** Round 69 slimming: the 0.13 literal repeated ~300 times. */
const Z13 = 0.13
/** Round 70 slimming: the 0.85 literal repeated ~270 times. */
const Z85 = 0.85
/** Round 71 slimming: the 0.48 literal repeated ~200 times. */
const Z48 = 0.48
/** Round 72 slimming: the 0.55 literal repeated ~250 times. */
const Z55 = 0.55
/** Round 73 slimming: the 0.9 literal repeated ~430 times. */
const Z9 = 0.9
/** Round 75 slimming: the 0.95 literal repeated ~200 times. */
const Z95 = 0.95
/** Round 81 slimming: the 0.65 literal repeated ~110 times. */
const Z65 = 0.65
/** Revision 93 slimming: thirteen single-use Vec3 constants inlined
 *  at their only call site and two unused ones dropped; geometry
 *  hash of every class unchanged by the slimming alone. */
/** Boarding size as a fraction of the exit envelope, per juvenile group. */
const VEC39_30: Vec3 = [-Z5, 0, Z5]
const VEC39_31: Vec3 = [Z18, Z12, Z28]
const VEC39_32: Vec3 = [-Z3, -Z16, 0]
const VEC39_33: Vec3 = [Z18, Z1, Z26]
const VEC39_35: Vec3 = [Z12, -Z08, 0]
const VEC39_36: Vec3 = [Z24, Z32, Z24]
const VEC39_37: Vec3 = [Z12, Z07, Z16]
const VEC39_38: Vec3 = [Z11, Z14, Z09]
const VEC39_39: Vec3 = [Z06, Z4, Z06]
const VEC39_40: Vec3 = [-Z2, -Z27, -Z42]
const VEC39_41: Vec3 = [-Z1, -Z18, 0]
const VEC39_42: Vec3 = [Z31, Z12, 0]
const VEC39_43: Vec3 = [Z38, Z37, 0]
const VEC39_44: Vec3 = [Z16, Z05, Z24]
const VEC39_45: Vec3 = [-Z05, -Z44, 0]
const VEC39_46: Vec3 = [Z82, Z12, Z88]
const VEC39_47: Vec3 = [-Z42, -Z3, 0]
const VEC39_48: Vec3 = [Z14, Z16, Z14]
const VEC39_49: Vec3 = [-Z06, Z04, 0]
const VEC39_51: Vec3 = [Z1, Z16, Z09]
const VEC39_52: Vec3 = [Z17, -Z14, 0]
const VEC39_53: Vec3 = [-Z3, -Z32, 0]
const VEC39_54: Vec3 = [Z04, Z06, Z1]
const VEC39_55: Vec3 = [Z16, Z22, Z12]
const VEC39_56: Vec3 = [Z44, Z34, 0]
const VEC39_57: Vec3 = [Z4, Z2, 0]
const VEC39_58: Vec3 = [Z14, Z2, Z16]
const VEC39_59: Vec3 = [-Z06, -Z32, 0]
const VEC39_60: Vec3 = [Z12, Z18, 0]
const VEC39_61: Vec3 = [Z2, Z18, Z22]
const VEC39_62: Vec3 = [Z1, Z72, Z08]
const VEC39_64: Vec3 = [-Z24, -Z08, Z08]
const VEC39_65: Vec3 = [Z08, Z16, Z08]
const VEC39_66: Vec3 = [-Z4, -Z14, 0]
const VEC39_67: Vec3 = [-Z34, -Z3, 0]
const VEC39_68: Vec3 = [-Z1, -Z16, 0]
const VEC39_69: Vec3 = [Z02, Z3, 0]
const VEC39_0: Vec3 = [Z02, -Z12, 0]
const VEC39_1: Vec3 = [Z3, -Z12, 0]
const VEC39_2: Vec3 = [Z13, Z15, 0]
const VEC39_3: Vec3 = [Z78, Z8, Z85]
const VEC39_4: Vec3 = [Z09, Z34, Z5]
const VEC39_5: Vec3 = [Z07, Z3, Z42]
const VEC39_6: Vec3 = [Z58, Z22, Z42]
const VEC39_7: Vec3 = [Z08, Z28, Z44]
const VEC39_8: Vec3 = [Z08, Z22, Z5]
const VEC39_9: Vec3 = [Z07, Z3, Z36]
const VEC39_10: Vec3 = [Z08, Z3, Z46]
const VEC39_11: Vec3 = [Z22, Z24, Z4]
const VEC39_12: Vec3 = [Z07, Z24, Z34]
const VEC39_13: Vec3 = [0.0, Z05, Z52]
const VEC39_14: Vec3 = [Z08, Z24, Z44]
const VEC39_15: Vec3 = [Z08, Z28, Z42]
const VEC39_17: Vec3 = [Z24, Z3, Z42]
const VEC39_18: Vec3 = [Z17, Z3, Z16]
const VEC39_19: Vec3 = [Z1, Z035, Z11]
const VEC39_20: Vec3 = [Z05, Z1, Z08]
const VEC39_21: Vec3 = [Z15, Z07, Z2]
const VEC39_22: Vec3 = [Z08, Z14, Z08]
const VEC39_23: Vec3 = [Z24, Z34, Z3]
const VEC39_24: Vec3 = [-Z42, Z16, 0]
const VEC39_25: Vec3 = [Z14, Z12, Z16]
const VEC39_26: Vec3 = [Z02, Z07, Z1]
const VEC39_27: Vec3 = [Z04, Z42, Z6]
const VEC39_28: Vec3 = [Z08, Z22, Z08]
const VEC39_29: Vec3 = [Z18, Z05, Z07]
const SIZE_263042: Vec3 = [Z26, Z3, Z42]
const POS_NEG006NEG0020: Vec3 = [-Z06, -Z02, 0]
const POS_NEG01NEG0220: Vec3 = [-Z1, -Z22, 0]
const SIZE_6814: Vec3 = [Z06, Z08, Z14]
const SIZE_696: Vec3 = [Z06, Z09, Z06]
const SIZE_6266: Vec3 = [Z06, Z26, Z06]
const SIZE_746: Vec3 = [Z07, Z04, Z06]
const SIZE_756: Vec3 = [Z07, Z05, Z06]
const SIZE_7512: Vec3 = [Z07, Z05, Z12]
const SIZE_765: Vec3 = [Z07, Z06, Z05]
const SIZE_768: Vec3 = [Z07, Z06, Z08]
const SIZE_776: Vec3 = [Z07, Z07, Z06]
const SIZE_788: Vec3 = [Z07, Z08, Z08]
const SIZE_796: Vec3 = [Z07, Z09, Z06]
const SIZE_7145: Vec3 = [Z07, Z14, Z05]
const SIZE_7167: Vec3 = [Z07, Z16, Z07]
const SIZE_7224: Vec3 = [Z07, Z22, Z04]
const SIZE_7247: Vec3 = [Z07, Z24, Z07]
const SIZE_834: Vec3 = [Z08, Z03, Z04]
const SIZE_8422: Vec3 = [Z08, Z04, Z22]
const SIZE_855: Vec3 = [Z08, Z05, Z05]
const SIZE_856: Vec3 = [Z08, Z05, Z06]
const SIZE_8511: Vec3 = [Z08, Z05, Z11]
const SIZE_8524: Vec3 = [Z08, Z05, Z24]
const POS_NEG036NEG0040: Vec3 = [-Z36, -Z04, 0]
const POS_NEG03820: Vec3 = [-Z38, Z02, 0]
const POS_4120: Vec3 = [Z4, Z12, 0]
const SIZE_445: Vec3 = [Z04, Z04, Z05]
const SIZE_458: Vec3 = [Z04, Z05, Z08]
const SIZE_4518: Vec3 = [Z04, Z05, Z18]
const SIZE_495: Vec3 = [Z04, Z09, Z05]
const SIZE_4183: Vec3 = [Z04, Z18, Z03]
const SIZE_544: Vec3 = [Z05, Z04, Z04]
const SIZE_546: Vec3 = [Z05, Z04, Z06]
const SIZE_5416: Vec3 = [Z05, Z04, Z16]
const SIZE_584: Vec3 = [Z05, Z08, Z04]
const SIZE_5813: Vec3 = [Z05, Z08, Z13]
const SIZE_595: Vec3 = [Z05, Z09, Z05]
const SIZE_5135: Vec3 = [Z05, Z13, Z05]
const SIZE_5146: Vec3 = [Z05, Z14, Z06]
const SIZE_5149: Vec3 = [Z05, Z14, Z09]
const SIZE_5167: Vec3 = [Z05, Z16, Z07]
const SIZE_5285: Vec3 = [Z05, Z28, Z05]
const SIZE_647: Vec3 = [Z06, Z04, Z07]
const SIZE_654: Vec3 = [Z06, Z05, Z04]
const SIZE_668: Vec3 = [Z06, Z06, Z08]
const SIZE_686: Vec3 = [Z06, Z08, Z06]
const POS_NEG034NEG0040: Vec3 = [-Z34, -Z04, 0]
const POS_28120: Vec3 = [Z28, Z12, 0]
const POS_2820: Vec3 = [Z28, Z2, 0]
const SIZE_8254: Vec3 = [Z08, Z025, Z04]
const SIZE_9223: Vec3 = [Z09, Z022, Z03]
const SIZE_9253: Vec3 = [Z09, Z025, Z03]
const SIZE_111814: Vec3 = [Z11, N18, Z14]
const SIZE_12325: Vec3 = [Z12, Z03, Z025]
const SIZE_13138: Vec3 = [Z13, Z013, Z08]
const SIZE_16253: Vec3 = [Z16, Z025, Z03]
const SIZE_16456: Vec3 = [Z16, Z045, Z06]
const SIZE_165528: Vec3 = [Z16, Z055, Z28]
const SIZE_56356: Vec3 = [Z56, Z035, Z06]
const POS_NEG0475NEG0320: Vec3 = [-Z475, -Z32, 0]
const SIZE_1216: Vec3 = [Z01, Z02, Z16]
const SIZE_2213: Vec3 = [Z02, Z02, Z13]
const SIZE_255: Vec3 = [Z02, Z05, Z05]
const SIZE_257: Vec3 = [Z02, Z05, Z07]
const SIZE_3162: Vec3 = [Z03, N16, Z2]
const SIZE_338: Vec3 = [Z03, Z03, Z08]
const SIZE_353: Vec3 = [Z03, Z05, Z03]
const SIZE_383: Vec3 = [Z03, Z08, Z03]
const POS_NEG03680: Vec3 = [-Z36, Z08, 0]
const POS_24140: Vec3 = [Z24, Z14, 0]
const POS_NEG047NEG03444: Vec3 = [-Z47, -Z34, Z44]
const SIZE_42255: Vec3 = [Z04, Z022, Z055]
const SIZE_71825: Vec3 = [Z07, N18, Z025]
const SIZE_363545: Vec3 = [Z36, Z035, Z045]
const SIZE_2455: Vec3 = [Z02, Z045, Z05]
const SIZE_25324: Vec3 = [Z025, Z03, Z24]
const SIZE_25334: Vec3 = [Z025, Z03, Z34]
const SIZE_3225: Vec3 = [Z03, Z02, Z025]
const SIZE_3257: Vec3 = [Z03, Z025, Z07]
const SIZE_3365: Vec3 = [Z03, Z03, N65]
const SIZE_3575: Vec3 = [Z035, Z07, Z05]
const SIZE_35712: Vec3 = [Z035, Z07, Z12]
const SIZE_35135: Vec3 = [Z035, Z1, Z035]
const SIZE_4645: Vec3 = [Z04, Z06, Z045]
const SIZE_5455: Vec3 = [Z05, Z045, Z05]
const SIZE_55524: Vec3 = [Z05, Z055, Z24]
const SIZE_5855: Vec3 = [Z05, Z08, Z055]
const SIZE_6956: Vec3 = [Z06, Z095, Z06]
const SIZE_71622: Vec3 = [Z07, N16, Z22]
const SIZE_7235: Vec3 = [Z07, Z02, Z035]
const SIZE_7257: Vec3 = [Z07, Z025, Z07]
const POS_NEG24N2400: Vec3 = [-Z24, -Z24, 0]
const POS_101600: Vec3 = [Z1, Z16, 0]
const ROT_Z_105: Vec3 = [0, 0, U105]
const ROT_Z_260: Vec3 = [0, 0, 2.6]
const SIZE_CUBE_035: Vec3 = [Z035, Z035, Z035]
const SIZE_03603604: Vec3 = [0.036, 0.036, Z04]
const SIZE_04511045: Vec3 = [Z045, Z11, Z045]
const SIZE_02035035: Vec3 = [Z02, Z035, Z035]
const SIZE_03045045: Vec3 = [Z03, Z045, Z045]
const SIZE_04508045: Vec3 = [Z045, Z08, Z045]
const SIZE_03511035: Vec3 = [Z035, Z11, Z035]
const SIZE_05045045: Vec3 = [Z05, Z045, Z045]
const SIZE_58025035: Vec3 = [Z58, Z025, Z035]
const SIZE_04501502: Vec3 = [Z045, Z015, Z02]
const SIZE_03203203: Vec3 = [N32, N32, Z03]
const SIZE_04504503: Vec3 = [Z045, Z045, Z03]
const SIZE_243620: Vec3 = [Z24, Z36, Z2]
const SIZE_203216: Vec3 = [Z2, Z32, Z16]
const SIZE_183016: Vec3 = [Z18, Z3, Z16]
const SIZE_111609: Vec3 = [Z11, Z16, Z09]
const SIZE_101809: Vec3 = [Z1, Z18, Z09]
const SIZE_101611: Vec3 = [Z1, Z16, Z11]
const SIZE_101607: Vec3 = [Z1, Z16, Z07]
const SIZE_101216: Vec3 = [Z1, Z12, Z16]
const SIZE_100818: Vec3 = [Z1, Z08, Z18]
const SIZE_092809: Vec3 = [Z09, Z28, Z09]
const SIZE_082046: Vec3 = [Z08, Z2, Z46]
const SIZE_808286: Vec3 = [Z8, Z82, Z86]
const HSL_082446: Vec3 = [Z08, Z24, Z46]
const SIZE_303242: Vec3 = [Z3, Z32, Z42]
const POS_NEG061400: Vec3 = [-Z06, -Z14, 0]
const POS_485130: Vec3 = [Z485, Z13, 0]
const POS_455425: Vec3 = [Z455, Z425, 0]
const SIZE_222620: Vec3 = [Z22, Z26, Z2]
const SIZE_121020: Vec3 = [Z12, Z1, Z2]
const SIZE_100730: Vec3 = [Z1, Z07, Z3]
const SIZE_0903510: Vec3 = [Z09, Z035, Z1]
const SIZE_080518: Vec3 = [Z08, Z05, Z18]
const JUVENILE_BOARDING_SCALE: Readonly<Record<string, Vec3>> = {
  elefantes: SIZE_808286,
  rinocerontes: [Z82, Z84, Z88],
  hipopotamos: [Z84, Z86, Z9],
  bovinos: VEC39_3,
  bufalos: SIZE_808286,
  bisoes: SIZE_808286,
  iaques: SIZE_808286,
  // The neck is most of the height growth: height starts lowest here.
  girafas: [Z78, Z68, Z85],
  alces: [Z76, Z78, Z84],
  renas: SIZE_808286,
  cervos: VEC39_3,
  // Length is the growth axis for a crocodilian.
  crocodilianos: [Z7, Z75, Z8],
}


export function isJuvenilePlacement(placement: AnimalPlacement): boolean {
  return placement.dimensionBasis.startsWith("jovem")
}

export function growthProgressForGroup(
  progress: AnimalGrowthProgress,
  animalKey: string,
): number {
  const raw = typeof progress === "number" ? progress : (progress[animalKey] ?? 1)
  if (!Number.isFinite(raw)) return 1
  return Math.min(1, Math.max(0, raw))
}

/**
 * Visual scale factor per axis at a growth progress: boarding fraction at
 * 0, exactly 1 (the exit envelope) at 1, smoothstep in between so the year
 * reads as slow growth, not a linear inflate. Always within (0, 1].
 */
export function animalGrowthScale(
  placement: AnimalPlacement,
  progress: AnimalGrowthProgress,
): Vec3 {
  if (!isJuvenilePlacement(placement)) return [1, 1, 1]
  const p = growthProgressForGroup(progress, placement.animalKey)
  const eased = p * p * (3 - 2 * p)
  const start = JUVENILE_BOARDING_SCALE[placement.animalKey] ?? [Z82, Z8, Z86]
  return start.map(axis => axis + (1 - axis) * eased) as unknown as Vec3
}

/**
 * Instance transform at a growth progress: dimensions shrink inside the
 * exit envelope and the centre drops so the feet stay on the pen floor.
 * At progress 1 (and for every non-juvenile) this is the planner's
 * position/dimensions verbatim.
 */
export function grownPlacementTransform(
  placement: AnimalPlacement,
  progress: AnimalGrowthProgress,
): { position: Vec3; scale: Vec3 } {
  const factor = animalGrowthScale(placement, progress)
  const scale = placement.dimensions.map((dim, i) => dim * factor[i]) as unknown as Vec3
  const floorY = placement.position[1] - placement.dimensions[1] / 2
  return {
    position: [placement.position[0], floorY + scale[1] / 2, placement.position[2]],
    scale,
  }
}

// ---------------------------------------------------------------------------
// Coat: one sober base colour + one pattern per catalogue group, carried by
// instanceColor and an instanced aCoat attribute — same mesh, no new draw
// call. The palette is earthy and desaturated; explicit patterns only where
// the catalogue's own group name carries the marking (zebras, girafas,
// tigres...), everything else is a deterministic per-group variation, never
// a species claim beyond the catalogue label.
// ---------------------------------------------------------------------------

export type AnimalCoatPattern = "liso" | "listras" | "manchas" | "malhas" | "dorso"

export const ANIMAL_COAT_PATTERN_INDEX: Readonly<Record<AnimalCoatPattern, number>> = {
  liso: 0,
  listras: 1,
  manchas: 2,
  malhas: 3,
  dorso: 4,
}

export interface AnimalCoat {
  /** HSL base colour, sober: saturation capped, lightness mid-range. */
  hsl: Vec3
  pattern: AnimalCoatPattern
  /** Deterministic per-group seed in [0, 1) for the pattern phase. */
  seed: number
  /** Pattern contrast, 0..~0.55; most groups stay under 0.25. */
  strength: number
}

// Round 58: every group carries an explicit COAT_OVERRIDES entry below,
// so the per-class palette families and the hashed fallback coat were
// dead JS and are gone; an unlisted group is a catalogue change this
// lane must coat deliberately, never silently recoloured.

/**
 * Markings the catalogue group name itself carries; representative, sober.
 * Tuple form [hsl, pattern index (ANIMAL_COAT_PATTERN_INDEX), strength]:
 * the object form repeated three keys 135 times in the shipped JS, the
 * tuple keeps the same coats for ~3.7 KB less minified (round 49).
 */
const COAT_OVERRIDES: Readonly<
  Record<string, readonly [Vec3, number, number]>
> = {
  zebras: [[Z09, Z08, Z72], 1, Z55],
  girafas: [[Z09, Z36, Z54], 3, Z32],
  ocapis: [[Z06, Z34, Z3], 4, Z18],
  tigres: [[Z07, Z42, Z48], 1, Z38],
  leopardos: [[Z09, Z36, Z52], 2, Z34],
  jaguares: [VEC39_4, 2, Z34],
  guepardos: [[Z1, Z36, Z54], 2, Z3],
  hienas: [[Z09, Z24, Z5], 2, Z26],
  pandas: [[Z08, Z06, Z7], 3, Z42],
  corvos: [[Z62, Z1, Z26], 0, 0],
  cisnes: [[Z1, Z08, Z78], 0, 0],
  flamingos: [[Z98, Z32, Z62], 4, Z18],
  leoes: [VEC39_4, 4, Z16],
  elefantes: [[0.0, Z04, Z48], 4, Z12],
  rinocerontes: [[0.0, Z05, Z46], 4, Z12],
  hipopotamos: [[Z95, Z1, Z42], 4, Z14],
  camelos: [[Z09, Z32, Z52], 4, Z18],
  // Train eyespots read through the spots pattern; teal kept sober.
  pavoes: [[Z52, Z38, Z42], 2, Z34],
  tapires: [[Z07, Z22, Z36], 4, Z16],
  // cisnes already carry the plain white coat above.
  // Bronze/dark domestic turkey; quiet mottling, never display colours.
  perus: [[Z06, Z28, Z34], 2, Z22],
  // girafas already carry the patchwork coat above.
  // Dark cape over the forequarters reads as countershading at this scale.
  bisoes: [[Z06, Z3, Z36], 4, Z2],
  // Sober brown-grey; the pale ruff and bare head read through shade.
  abutres: [[Z07, Z12, Z38], 4, Z16],
  // Dark brown moose, paler legs read through shade; sober domestic
  // cattle brown; near-black water buffalo with quiet countershading.
  alces: [[Z07, Z26, Z36], 4, Z18],
  bovinos: [[Z08, Z28, Z46], 2, Z16],
  bufalos: [[Z06, Z12, Z34], 4, Z14],
  // Dark shaggy yak; grey-brown reindeer with pale neck read through
  // shade; reddish-brown deer, pale rump through shade.
  iaques: [[Z06, Z2, Z32], 4, Z16],
  renas: [[Z08, Z22, Z48], 4, Z18],
  cervos: [[Z08, Z3, Z44], 4, Z16],
  // Dark brown eagle; near-black cormorant with the pale throat read
  // through shade; grey goose with quiet barring (manchas at low strength).
  aguias: [[Z07, Z3, Z34], 4, Z18],
  cormoroes: [[Z62, Z1, Z28], 4, Z14],
  gansos: [[Z08, Z18, Z54], 2, Z14],
  // Sober scarlet macaw, darker back/wings through countershading;
  // copper pheasant with quiet barring; penguin countershading is the
  // white belly itself, so it carries the strongest dorso here.
  araras: [[Z01, Z42, Z4], 4, Z22],
  faisoes: [[Z05, Z4, Z42], 2, Z24],
  pinguins: [[Z58, Z12, Z42], 4, Z34],
  // Near-black toucan, pale throat and bill read through shade; sober
  // brown domestic duck with quiet mottling; reddish-brown hen, comb and
  // wattles read through shade on the mottled coat.
  tucanos: [[Z62, Z08, Z28], 4, Z2],
  patos: [HSL_082446, 2, Z14],
  galinhas: [[Z06, Z36, Z44], 2, Z2],
  // Bay horse; mane/tail read darker through shade. Elefantes and
  // rinocerontes keep their grey countershaded overrides above.
  cavalos: [VEC39_5, 4, Z16],
  // Zebras keep the strong listras override above. Grey donkey with
  // countershading (pale muzzle/belly and the dorsal cross read through
  // shade); brown kiwi, hair-like plumage as quiet mottling.
  asnos: [[Z08, Z1, Z56], 4, Z16],
  kiwis: [[Z07, Z26, Z4], 2, Z18],
  // Slate-blue falcon, barred underparts as quiet mottling; white
  // cockatoo plain (crest/cheek read through shade). Corvos keep the
  // near-black plain override above.
  falcoes_pequenos: [VEC39_6, 2, Z18],
  cacatuas: [[Z1, Z08, Z76], 0, 0],
  // Sober green medium parrot, darker back/wings through
  // countershading; green-blue turaco the same way (the red wing
  // panel reads through shade on the folded wing); near-black
  // jackdaw, grey nape read through shade on the head mass.
  papagaios: [[Z34, Z34, Z42], 4, Z18],
  turacos: [[Z38, Z3, Z4], 4, Z2],
  gralhas: [[Z62, Z08, Z3], 4, Z16],
  // Sober brown-grey teal, quiet mottling (eye stripe and speculum
  // read through shade); warm brown partridge, barred flanks as
  // mottling; blue-grey rock pigeon, countershaded, neck sheen and
  // wing bars read through shade.
  marrecos: [HSL_082446, 2, Z16],
  perdizes: [[Z07, Z3, Z46], 2, Z22],
  pombos: [[Z6, Z12, Z52], 4, Z16],
  // Blue-grey cuckoo with barred underparts as quiet striping; warm
  // brown small owl with mottled plumage; pinkish-brown dove with a
  // scaled wing read as quiet mottling.
  cucos: [[Z58, Z14, Z48], 1, Z18],
  corujas_pequenas: [VEC39_7, 2, Z24],
  rolinhas: [[Z04, Z22, Z54], 2, Z16],
  // Blue-grey wildebeest with vertical shoulder striping; dark ostrich
  // body with pale wing/tail plumes read through shade; off-white sheep
  // wool with quiet mottling, dark face and legs through shade.
  gnus: [[Z08, Z18, Z42], 1, Z26],
  avestruzes: [[Z06, Z08, Z3], 4, Z2],
  ovelhas: [[Z1, Z1, Z72], 2, Z14],
  // Grey-brown kudu with vertical flank stripes; shaggy brown-grey rhea
  // countershaded; sober domestic goat with quiet mottling, beard and
  // dark markings read through shade.
  kudu: [SIZE_082046, 1, Z3],
  emas: [[Z07, Z18, Z46], 4, Z18],
  cabras: [VEC39_8, 2, Z18],
  // Pale pelican with darker folded wings through countershading; grey
  // crane, red crown and black neck read through shade; near-black
  // cassowary, bare neck/wattles and casque read through shade.
  pelicanos: [[Z1, Z1, Z74], 4, Z22],
  grous: [[Z08, Z1, Z58], 4, Z18],
  casuares: [[Z62, Z08, Z27], 4, Z16],
  // Lion/tiger keep their named coats above (dorso/listras); sober brown
  // bear with countershading, pale muzzle and dark legs through shade.
  ursos_pardos: [VEC39_9, 4, Z18],
  // Pale oryx with dark mask/leg markings through shade; brown-grey ibex
  // with darker legs and beard. Flamingos keep their named pink coat above.
  orix: [[Z09, Z22, Z62], 4, Z14],
  ibex: [SIZE_082046, 4, Z18],
  // Reddish impala / sandy gazelle countershaded, thigh/flank markings
  // through shade; near-white stork, black flight feathers through shade.
  impala: [[Z07, Z34, Z5], 4, Z16],
  gazelas: [[Z08, Z3, Z54], 4, Z18],
  cegonhas: [[Z08, Z06, Z78], 4, Z22],
  // Olive woodpecker with quiet barring; sandy hoopoe, wing bars
  // through shade; warm streaked quail as mottling.
  pica_paus: [SIZE_263042, 1, Z2],
  poupas: [[Z07, Z38, Z55], 2, Z18],
  codornas: [[Z07, Z32, Z46], 2, Z24],
  // Sober teal kingfisher countershaded (warm breast/cheeks through
  // shade); green parakeet with quiet barring; sooty swift
  // countershaded, pale throat through shade.
  martins_pescadores: [[Z52, Z38, Z4], 4, Z22],
  periquitos: [[Z32, Z36, Z46], 2, Z2],
  andorinhoes: [[Z07, Z12, Z3], 4, Z18],
  // Streaked brown lark as mottling; dark blue swallow countershaded
  // (cream underparts through shade); brown sparrow with quiet mottling,
  // black bib and grey crown through shade.
  cotovias: [VEC39_10, 2, Z26],
  andorinhas: [[Z62, Z3, Z32], 4, Z24],
  pardais: [[Z07, Z28, Z44], 2, Z18],
  // Pink-brown chaffinch countershaded (slate cap and white bars through
  // shade); sober yellow-green canary with quiet back streaking; warm
  // goldfinch countershaded (mask and wing bar through shade).
  tentilhoes: [[Z04, Z3, Z5], 4, Z16],
  canarios: [[Z14, Z45, Z55], 2, Z12],
  pintassilgos: [[Z09, Z3, Z52], 4, Z18],
  // Sober emerald hummingbird countershaded (dark gorget through
  // shade); grey-blue heron countershaded (dark shoulder/eye stripe
  // through shade); near-black bear, pale muzzle through shade.
  beija_flores: [[Z38, Z34, Z36], 4, Z2],
  garcas: [[Z58, Z14, Z55], 4, Z18],
  ursos_negros: [[Z07, Z08, Z25], 4, Z12],
  // Grey-brown anteater countershaded (black shoulder band through
  // shade); olive crocodilian with quiet mottling; jaguares keep the
  // named rosette manchas override above.
  tamanduas: [[Z08, Z22, Z46], 4, Z18],
  crocodilianos: [VEC39_11, 2, Z26],
  // Leopard/hyena keep their named manchas overrides above; plain tawny
  // puma countershaded, pale muzzle/chest and dark tail tip through shade.
  pumas: [[Z07, Z32, Z5], 4, Z16],
  // Coarse dark boar with quiet mottling; pandas/guepardos keep their
  // named malhas/manchas overrides above, black-and-white markings and
  // tear marks through shade.
  javalis: [VEC39_12, 2, Z22],
  // Sober pink-brown domestic pig with quiet mottling; grey wolf with a
  // darker saddle through countershading; sparse pink-grey aardvark
  // with quiet mottling.
  porcos: [[Z02, Z28, Z58], 2, Z14],
  lobos: [[0.0, Z06, Z5], 4, Z22],
  "porcos-formigueiros": [[Z03, Z18, Z5], 2, Z16],
  // Coarse brown capybara countershaded; green iguana with dark tail
  // bands as listras; olive-brown monitor with beaded-scale mottling.
  capivaras: [[Z07, Z3, Z44], 4, Z18],
  iguanas: [[Z3, Z3, Z4], 1, Z3],
  varanos: [[Z1, Z26, Z4], 2, Z28],
  // Olive-black tegu with pale bands as listras; coarse grey-brown
  // wombat countershaded; olive-brown pangolin scales with quiet
  // mottling over the modelled scale rows.
  teius: [[Z16, Z26, Z4], 1, Z3],
  vombates: [[Z08, Z2, Z48], 4, Z18],
  pangolins: [[Z09, Z3, Z42], 2, Z22],
  // Dark brown otter countershaded, pale throat through shade;
  // sandy jackal with the black saddle as strong countershading;
  // sober red fox countershaded, white brush tip and dark stockings
  // through shade.
  lontras: [VEC39_9, 4, Z2],
  chacais: [[Z08, Z3, Z5], 4, Z34],
  raposas: [[Z05, Z42, Z46], 4, Z2],
  // Shaggy grey-brown sloth with quiet mottling, pale face through
  // shade; grey koala countershaded, pale ear fluff/chest through
  // shade; dark brown beaver countershaded, paddle tail through shade.
  preguicas: [HSL_082446, 2, Z2],
  coalas: [VEC39_13, 4, Z18],
  castores: [[Z07, Z32, Z36], 4, Z2],
  // Grey badger countershaded, white striped head and black belly
  // through shade; brown-grey armadillo shell with quiet mottling over
  // the modelled bands; dark brown porcupine with mottling under the
  // modelled dark/pale quills.
  texugos: [VEC39_13, 4, Z3],
  tatus: [VEC39_14, 2, Z22],
  porcos_espinhos: [[Z07, Z22, Z38], 2, Z28],
  // Agouti-grizzled hare with quiet mottling, black ear tips and white
  // tail through shade; brown marmot countershaded, pale belly/cheeks
  // through shade; grizzled mongoose with banded listras over the
  // modelled tail bands.
  lebres: [[Z08, Z3, Z48], 2, Z2],
  marmotas: [VEC39_7, 4, Z2],
  mangustos: [HSL_082446, 1, Z22],
  coelhos: [VEC39_8, 4, Z18],
  hiraxes: [HSL_082446, 2, Z2],
  furoes: [VEC39_5, 4, Z25],
  // Sandy meerkat with dark back bands; green chameleon mottling;
  // reddish squirrel countershaded under the bushy tail.
  suricatos: [[Z09, Z3, Z54], 1, Z24],
  camaleoes: [SIZE_303242, 2, Z3],
  esquilos: [[Z05, Z36, Z44], 4, Z2],
  // Near-black velvet mole countershaded, pink snout/spades through
  // shade; bronze-olive skink with longitudinal listras; brown hedgehog
  // with mottling under the modelled dark/pale spines.
  toupeiras: [[Z07, Z16, Z25], 4, Z12],
  escincos: [[Z11, Z32, Z42], 1, Z3],
  ouricos: [VEC39_15, 2, Z3],
  // Red kangaroo countershaded, pale pouch/chest through shade; near-black
  // gorilla countershaded, pale dorsal mantle through shade.
  cangurus: [[Z05, Z38, Z38], 4, Z2],
  gorilas: [[Z07, Z12, Z25], 4, Z16],
  // Near-black chimpanzee, pale muzzle/ears through shade; olive-grey
  // baboon countershaded; blotched python, strongest manchas here.
  chimpanzes: [[Z07, Z1, Z26], 4, Z14],
  babuinos: [[Z13, Z18, Z44], 4, Z2],
  pitons: [[Z1, Z36, Z38], 2, Z45],
  // Brown monkey countershaded; grey lemur countershaded, white face and
  // tail rings modelled; boa saddle manchas, slightly under the python.
  macacos: [[Z07, Z26, Z44], 4, Z18],
  lemures: [[0.0, Z05, Z55], 4, Z22],
  jiboias: [[Z08, Z32, Z42], 2, Z4],
  // Grey-brown viper zigzag; olive striped harmless snake; brown cobra
  // countershaded under the modelled pale throat/hood marks.
  viboras: [[Z09, Z18, Z46], 1, Z34],
  cobras_nao_peconhentas: [[Z22, Z3, Z42], 1, Z3],
  najas: [VEC39_15, 4, Z24],
  // Olive-brown tortoise scutes as manchas; olive aquatic turtle
  // countershaded; dark slate caecilian with annuli as listras.
  jabutis: [[Z11, Z3, Z42], 2, Z3],
  tartarugas_semiaquaticas: [[Z22, Z26, Z4], 4, Z2],
  cecilias: [[Z6, Z14, Z36], 1, Z28],
  // Round 48: blue-grey chinchilla countershaded; patchy guinea pig
  // malhas; olive agama mottling under modelled rough scales.
  chinchilas: [[Z62, Z1, Z52], 4, Z22],
  porquinhos_da_india: [[Z07, Z3, Z5], 3, Z34],
  agamas: [[Z16, Z28, Z42], 2, Z3],
  // Round 49: grey-brown rat countershaded; dark bat countershaded;
  // olive-brown toad mottling under the modelled warts.
  ratos: [[Z07, Z18, Z42], 4, Z2],
  morcegos: [[Z07, Z2, Z36], 4, Z18],
  sapos: [[Z24, Z3, Z4], 2, Z3],
  // Round 50: golden hamster patchy; grey-brown gecko mottling;
  // sober green frog countershaded under the pale folds.
  hamsters: [[Z09, Z38, Z52], 3, Z3],
  lagartixas: [[Z1, Z18, Z5], 2, Z3],
  ras: [SIZE_303242, 4, Z2],
  // Round 51: sandy gerbil countershaded, dark tail tuft through shade;
  // dark olive salamander with pale manchas; grey-brown mouse
  // countershaded under the huge ears.
  gerbos: [[Z09, Z34, Z56], 4, Z2],
  salamandras: [[Z2, Z26, Z34], 2, Z34],
  camundongos: [[Z07, Z2, Z46], 4, Z2],
  // Round 52: sandy scorpion countershaded under the modelled segments;
  // dark brown spider with quiet abdominal mottling; sober green tree
  // frog countershaded over the pale belly and toe discs.
  escorpioes: [[Z09, Z38, Z42], 4, Z2],
  aranhas: [VEC39_12, 2, Z3],
  pererecas: [[Z34, Z34, Z44], 4, Z22],
  // Round 53: olive-brown stick insect with segment listras; velvety
  // brown-grey shrew countershaded; sober orange-brown butterfly with
  // manchas under the modelled wing eyespots.
  "bichos-pau": [VEC39_17, 1, Z22],
  musaranhos: [[Z07, Z24, Z42], 4, Z2],
  borboletas: [[Z06, Z42, Z48], 2, Z3],
  // Round 54: sober green mantis countershaded; dusty brown-grey moth
  // mottling under the modelled wing bands; banded brown snail shell
  // as listras over the modelled whorls.
  "louva-a-deus": [[Z3, Z34, Z42], 4, Z2],
  mariposas: [SIZE_082046, 2, Z3],
  "caracois-terrestres": [VEC39_10, 1, Z32],
  // Round 55: olive grasshopper segment listras; reddish-brown
  // centipede segment listras; mottled grey-brown slug manchas.
  gafanhotos: [[Z24, Z34, Z42], 1, Z24],
  centopeias: [[Z05, Z38, Z4], 1, Z3],
  lesmas: [VEC39_14, 2, Z32],
  // Round 56: dark reddish-brown millipede ring listras; near-black
  // brown beetle countershaded under the grooved elytra; pink-brown
  // earthworm annulus listras under the pale clitellum.
  "piolhos-de-cobra": [[Z05, Z36, Z34], 1, Z3],
  besouros: [[Z07, Z24, Z3], 4, Z18],
  minhocas: [[Z02, Z32, Z46], 1, Z24],
  // Round 57: reddish-brown ant gaster bands; golden bee abdomen
  // bands; sober yellow wasp bands over the smooth pointed gaster.
  formigas: [[Z05, Z4, Z36], 1, Z26],
  abelhas: [[Z1, Z44, Z48], 1, Z4],
  vespas: [[Z13, Z44, Z5], 1, Z44],
  // Round 58: pale cream termite segment bands; dark brown cricket
  // bands; reddish-brown cockroach countershaded under the shield.
  cupins: [[Z1, Z32, Z66], 1, Z2],
  grilos: [[Z07, Z3, Z32], 1, Z3],
  baratas: [[Z05, Z42, Z38], 4, Z2],
}

function hashAnimalKey(key: string): number {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 4294967296
}

export function animalCoatFor(placement: AnimalPlacement): AnimalCoat {
  const override = COAT_OVERRIDES[placement.animalKey]
  if (!override) throw new Error(`Animal sem pelagem própria: ${placement.animalKey}`)
  const patterns = ["liso", "listras", "manchas", "malhas", "dorso"] as const
  return {
    hsl: override[0],
    pattern: patterns[override[1]],
    strength: override[2],
    seed: hashAnimalKey(placement.animalKey),
  }
}

/**
 * Shared silhouette material: idle sway in the vertex shader (aFlex, feet
 * anchored) and the per-group coat pattern in the fragment shader (aCoat:
 * pattern index, seed, strength). One material program for all one hundred and sixty-two
 * instanced meshes; patterns cost no extra draw call.
 */
export function createAnimalSilhouetteMaterial(
  idleUniform: { value: number },
): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: Z9, vertexColors: true })
  material.onBeforeCompile = shader => {
    shader.uniforms.uIdleTime = idleUniform
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        [
          "#include <common>",
          "attribute float aFlex;",
          "attribute vec4 aCoat;",
          "uniform float uIdleTime;",
          "varying vec4 vCoat;",
          "varying vec3 vAnimalLocal;",
        ].join("\n"),
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vCoat = aCoat;
        vAnimalLocal = position;
        #ifdef USE_INSTANCING
          float idlePhase = dot(instanceMatrix[3].xz, vec2(0.37, 0.73));
          float idleBreath = sin(uIdleTime * 1.7 + idlePhase * 6.2831);
          transformed.y += idleBreath * 0.012 * aFlex;
          transformed.x += sin(uIdleTime * 0.9 + idlePhase * 12.566) * 0.008 * aFlex;
        #endif`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        [
          "#include <common>",
          "varying vec4 vCoat;",
          "varying vec3 vAnimalLocal;",
        ].join("\n"),
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float coatPattern = vCoat.x;
          float coatSeed = vCoat.y;
          float coatStrength = vCoat.z;
          vec3 lp = vAnimalLocal;
          float coatShade = 1.0;
          if (coatPattern > 0.5 && coatPattern < 1.5) {
            // listras: dark bands across the body length
            float band = smoothstep(0.55, 0.9, 0.5 + 0.5 * sin((lp.x * 7.0 + coatSeed * 9.0) * 6.2831));
            coatShade = 1.0 - coatStrength * band;
          } else if (coatPattern > 1.5 && coatPattern < 2.5) {
            // manchas: soft spots from interfering waves in local space
            float n = sin(lp.x * 23.0 + coatSeed * 40.0) * sin(lp.y * 19.0 + lp.z * 17.0 + coatSeed * 23.0);
            coatShade = 1.0 - coatStrength * smoothstep(0.35, 0.85, n);
          } else if (coatPattern > 2.5 && coatPattern < 3.5) {
            // malhas: large patches, darker and lighter than the base
            float n = sin(lp.x * 9.0 + coatSeed * 31.0) * sin((lp.y + lp.z) * 8.0 + coatSeed * 17.0);
            coatShade = 1.0 - coatStrength * smoothstep(0.1, 0.8, n)
              + coatStrength * 0.35 * smoothstep(0.1, 0.8, -n);
          } else if (coatPattern > 3.5) {
            // dorso: darker back, lighter belly (countershading)
            coatShade = 1.0 - coatStrength * smoothstep(-0.1, 0.45, lp.y)
              + coatStrength * 0.35 * (1.0 - smoothstep(-0.45, 0.0, lp.y));
          }
          diffuseColor.rgb *= coatShade;
        }`,
      )
  }
  material.customProgramCacheKey = () => "animal-silhouette-idle-coat"
  return material
}

// ---------------------------------------------------------------------------
// Silhouette geometry, authored inside the unit cube [-.5,.5]^3.
//
// The instance matrix scales this cube by the calibrated envelope
// (length, height, width), so the silhouette can never exceed the envelope
// and no hidden scale factor is introduced. Each class touches all six faces
// of the cube (nose/beak +x, tail -x, feet -y, head/back +y, legs/wings ±z),
// which keeps geometry.boundingBox exactly the unit cube SceneCollision
// expands into the per-individual collision bounds.
// ---------------------------------------------------------------------------

type Vec3 = readonly [number, number, number]

/**
 * One authored part. Keys are single letters on purpose (round 50 JS
 * slimming): ~2,700 parts repeat them in the shipped bundle, and the
 * long names cost ~60 KB minified. p = position, s = scale,
 * r = rotation (Euler), h = shade (grayscale multiplier baked as
 * vertex colour; legs/beak darker, belly lighter), f = flex
 * (idle-animation weight: 0 anchored feet, 1 free head/tail/wings;
 * omitted f means 1 — round 85 slimming: 1,487 parts authored
 * `f: 1` against only 49 relying on the old 0.4 default, so the
 * default flipped and those 49 now spell `f: 0.4` out; geometry
 * hash of all 162 classes identical before/after).
 */
interface PartOptions {
  p: Vec3
  s: Vec3
  r?: Vec3
  h?: number
  f?: number
}

function part(geometry: BufferGeometry, options: PartOptions): BufferGeometry {
  const { p: position, s: scale, r: rotation = [0, 0, 0], h: shade = 1, f: flex = 1 } = options
  const source = geometry.index ? geometry.toNonIndexed() : geometry
  const matrix = new Matrix4().compose(
    new Vector3(...position),
    new Quaternion().setFromEuler(new Euler(...rotation)),
    new Vector3(...scale),
  )
  source.applyMatrix4(matrix)
  source.deleteAttribute("uv")
  const count = source.attributes.position.count
  const colors = new Float32Array(count * 3).fill(shade)
  source.setAttribute("color", new BufferAttribute(colors, 3))
  source.setAttribute("aFlex", new BufferAttribute(new Float32Array(count).fill(flex), 1))
  if (source !== geometry) geometry.dispose()
  return source
}

/**
 * Silhouette revisions 45-98: smooth whole-model reshape of the
 * groups in each round's five most convergent pairs. A power
 * curve per axis
 * (below 1 fuller, above 1 slimmer), width tapering with height and
 * with front/back, lateral taper with height and a head-up/down
 * slope anchored at the feet redistribute the authored masses —
 * baboon broad-shouldered with head low against the narrow upright
 * lemur, crane heavy and low against the lifted slim flamingo,
 * stocky reindeer against the slender high deer, domed wide
 * tortoise against the flat narrow slug, slim diagonal macaw
 * against the broad-chested falcon; revision 46 adds the broad
 * low goat against the slim high kudu, the slim jaguar against
 * the round broad panda and the low wide yak slab, and the
 * upright narrow cockatoo and steep diagonal woodpecker against
 * the broad low horizontal lark; revision 47 adds the broad low
 * woolly sheep against the front-high maned lion, the low rear-
 * heavy wombat slab against the narrow front-raised capybara,
 * the upright narrow small owl against the broad hunched
 * vulture, the stocky low leopard against the slim narrow
 * cheetah, and the broad low horizontal crow against the steep
 * narrow kingfisher; revision 48 adds the broad low
 * knuckle-walking gorilla against the narrow upright hyrax dome
 * and the long low rabbit, the slim tucked tiger against the
 * flat wide head-raised otter, the heavy-based diagonal kangaroo
 * against the slim upright meerkat column, and the massive
 * front-heavy head-low buffalo against the slim belly-raised
 * head-high gnu; revision 49 adds the low wide head-down yak
 * slab against the broad-shouldered front-raised gorilla, the
 * broad low horizontal teal against the narrow upright crested
 * hoopoe, the low rear-heavy wombat slab against the narrow
 * domed front-raised mole, the long flat narrow gecko against
 * the broad squat wide-fronted frog, and the round broad low
 * finch against the slim upright goldfinch; revision 50 adds
 * the massive low wide head-down brown bear against the narrow
 * upright baboon column, the narrow raised viper pile against
 * the low wide non-venomous snake slab, the long narrow
 * head-down anteater with rear-heavy tail against the arched
 * broad aardvark, the slim lion with top/front-wide mane
 * against the low wide head-down capybara slab, and the squat
 * wide tree frog against the narrow hanging sloth column;
 * revision 51 adds the wide domed head-down tortoise against
 * the slim raised-front non-venomous snake coil, the low
 * rear-heavy wombat slab against the slim front-raised
 * capybara and the narrow upright hedgehog dome, the narrow
 * head-down rear-wide pangolin against the broad top/front
 * aardvark, and the slim upright gerbil against the round
 * broad low chinchilla; revision 52 adds the broad squat
 * front-raised frog against the narrow head-down rear-wide
 * pangolin, the round broad low chinchilla against the narrow
 * steep front-raised tree frog, the broad low horizontal
 * pelican against the slim steep narrow swallow, the narrow
 * upright small owl against the slim diagonal wide-topped
 * folded-wing bat, and the round broad low tail-down sparrow
 * against the narrow upright steep head-high quail; revision 53
 * adds the narrow steep diagonal cuckoo against the broad low
 * horizontal jackdaw, the front-raised blunt capybara against
 * the broad low arched head-down aardvark, the slim upright
 * head-high zebra against the broad low front-heavy head-down
 * boar wedge, the slim narrow head-high gazelle against the
 * stockier broad low impala, and the narrow raised python
 * pyramid against the low wide boa slab; revision 54 adds
 * the bulky low wide front-heavy reindeer against the slim
 * upright head-high impala, the broad low horizontal raven
 * against the narrow steep upright jackdaw, the broad-
 * chested head-high wolf against the slim narrow head-down
 * jackal, the deep-bodied crested head-raised iguana against
 * the long flat low wide monitor, and the low broad
 * horizontal duck against the upright narrow long-necked
 * goose; revision 55 adds the broad low horizontal duck
 * against the slim steep head-high teal, the slim head-high
 * jaguar against the low wide head-down mongoose slab, the
 * slim lion with top/front-wide mane against the low wide
 * head-down capybara slab, the broad low knuckle-walking
 * gorilla against the slim steep diagonal sparrow, and the
 * massive front-heavy head-down rhinoceros against the
 * level head-high rear-wide bovine; revision 56 adds the
 * narrow front-raised blunt capybara against the low
 * rear-heavy wombat slab, the steep narrow upright parakeet
 * against the round broad low sparrow, the broad top-heavy
 * chinchilla against the massive front-heavy head-down
 * rhinoceros, and the same capybara against the narrow
 * arched head-down rear-wide pangolin; revision 57 adds the
 * slim steep front-raised hen against the broad low massive
 * front-wide turkey and the round broad low sparrow, the slim
 * narrow head-high gazelle against the stockier broad low
 * impala, the broad-shouldered head-down knuckle-walking
 * chimpanzee against the slim upright front-raised monkey,
 * and the slim narrow head-high horse against the bulky low
 * wide front-heavy reindeer; revision 58 adds the bulky low
 * wide head-down reindeer against the slim upright impala, the
 * slim steep hen against the round broad low partridge, the
 * level narrow head-high bovine against the round broad low
 * tail-down sparrow, the slim narrow head-high horse against
 * the stockier fuller-barrelled zebra, and the upright steep
 * narrow parrot against the broad hunched low vulture;
 * revision 59 adds the steep narrow diagonal head-high raven
 * against the broad low horizontal duck, the massive low wide
 * rear-wide brown bear against the slimmer front-heavy
 * head-down boar wedge, the stocky broad low leopard against
 * the slim narrow head-high puma, the broad low horizontal
 * big-headed kingfisher against the slim steep diagonal
 * swallow, and the broad low front-heavy oryx against the
 * slim narrow head-high okapi; revision 60 adds the massive
 * low wide head-down elephant and rhinoceros against the slim
 * steep diagonal head-down boar wedge, the round broad low
 * hamster against the slim steep front-raised shrew, the same
 * rhinoceros against the slim narrow head-high tiger, and the
 * broad low front-raised knuckle-walking gorilla against the
 * narrower hunched head-down vulture; revision 61 adds the
 * deep-bodied crested head-raised iguana against the long flat
 * low wide tegu, the slim narrow head-high tiger against the
 * stocky broad low jaguar, the massive low wide head-down
 * elephant against the front-heavy humped head-down bison, the
 * broad-chested head-high wolf against the slim narrow
 * head-down jackal, and the round broad low top-heavy
 * chinchilla against the narrow steep rear-domed snail;
 * revision 62 adds the broad-shouldered head-down baboon
 * against the slim upright steep head-high monkey, the broad
 * low horizontal pelican against the narrower hunched
 * head-down vulture, the low wide flat front-wide
 * crocodilian slab against the narrow steep domed cockroach,
 * the slim steep front-raised squirrel against the round
 * broad low top-heavy chinchilla, and the upright steep
 * narrow parrot against the broad low wide-chested falcon;
 * revision 63 adds the broad low woolly sheep against the
 * narrower broad-shouldered head-down baboon, the broad hunched
 * head-down vulture against the slim upright steep head-high
 * eagle, the massive front-heavy head-down rhinoceros against
 * the narrower arched head-down rear-wide aardvark, the narrow
 * steep rear-domed snail against the rounder broad low
 * hedgehog dome, and the round broad low parrot against the
 * slim steep diagonal head-high woodpecker; revision 64 adds
 * the round broad low front-wide-cheeked hamster against the
 * narrow steep rear-wide hedgehog, the slim steep head-high
 * reindeer against the round broad low woolly sheep, the broad
 * hunched head-down vulture against the slim steep upright
 * head-high falcon, the broad low front-maned lion against the
 * slim steep diagonal head-high wolf, and the slim steep
 * head-high tiger against the round broad low panda; revision 65
 * adds the broad hunched head-down vulture against the slim steep
 * narrow head-down kiwi, the slim steep head-high tiger against
 * the stockier level wolf, the massive broad low front-heavy
 * head-down rhinoceros against the slim steep narrow rear-wide
 * head-down boar wedge, the level broad low rear-wide buffalo
 * against the slim steep front-heavy humped head-down bison, and
 * the broad low flat head-down badger against the slim steep
 * narrow rear-domed armadillo; revision 66 adds the round broad
 * low front-wide-cheeked hamster against the level fuller panda,
 * the massive broad low head-down elephant against the level
 * narrower buffalo, the broad low woolly goat against the slim
 * steep head-high ibex, the slim steep upright long-necked goose
 * against the broad low horizontal cormorant, and the round broad
 * low tail-down sparrow against the slim steep front-raised
 * squirrel; revision 67 adds the slim steep upright sentinel
 * marmot against the round broad low panda, the round broad low
 * woolly sheep against the slim steep head-high goat, the broad
 * low horizontal duck against the slim steep diagonal head-high
 * sparrow, the massive broad low head-down tapir against the
 * slim steep front-raised hare, and the narrow steep upright
 * small owl against the broad low hanging sloth dome; revision 68 adds
 * the slim steep front-raised hamster against the round broad low
 * level panda, the broad low woolly goat against the slim steep
 * head-high ibex, the same ibex against the level fuller
 * front-heavy head-low kudu, the broad low horizontal hare against
 * the slim steep front-raised squirrel, and the same squirrel
 * against the round broad low rear-wide hedgehog dome; revision 69 adds
 * the slim steep front-raised rear-wide hedgehog against the massive
 * broad low front-wide panda, the massive broad low head-down capybara
 * against the slim steep front-raised narrow mole, the broad low
 * front-heavy head-down kingfisher against the slim steep narrow
 * head-down rear-wide lark, the wide-fronted head-low marmot against
 * the slim steep front-raised squirrel, and the slim steep diagonal
 * head-high sparrow against the broad rear-wide quail; revision 70 adds
 * the slim steep diagonal head-high sparrow against the broad low
 * horizontal rear-wide parakeet, the broad low horizontal raven
 * against the slim steep upright head-high jackdaw, the slim steep
 * narrow head-high buffalo against the massive broad low head-down
 * yak and the broad low front-maned lion, and the slim steep narrow
 * head-down rear-domed pangolin against the broad low arched
 * head-down aardvark; revision 71 adds the slim steep diagonal
 * head-high cuckoo against the broad low head-down jackdaw, the
 * slim steep head-high raven against the broad low rear-wide
 * parakeet and the broad low front-heavy kingfisher, the slim
 * steep upright head-high turkey against the massive broad low
 * head-down yak, and the slim steep narrow head-high buffalo
 * against the fuller front-wide head-down bison; revision 72 adds
 * the broad low horizontal rear-wide parakeet against the slim
 * steep front-raised squirrel, the broad low front-heavy hyena
 * against the slim steep diagonal head-high wolf, the slim steep
 * diagonal head-high eagle against the broad round low rear-wide
 * cockatoo, the massive broad low head-down yak against the long
 * narrow low front-wide jaguar, and the massive broad low
 * front-wide hippopotamus against the flat rear-wide head-low
 * beaver; revision 73 adds the slim steep head-high okapi
 * against the stocky broad low front-raised climbing ibex and
 * the massive broad low head-down front-wide buffalo, the broad
 * low horizontal duck against the front-heavy big-headed
 * steep head-high kingfisher, the slim diagonal front-lowered
 * parrot against the slim steep upright sentinel meerkat, and
 * the rear-heavy low head-down rear-wide wombat slab against
 * the level fuller front-wide badger; revision 74 adds the
 * slim steep head-high oryx against the broad low front-heavy
 * head-down kudu, the round broad low bee against the slim
 * steep narrow wasp, the massive broad low head-down tapir
 * against the slim steep front-raised hare, the massive broad
 * low head-down elephant against the diagonal front-raised
 * humped bison, and the broad low domed termite against the
 * slim steep diagonal jumping cricket; revision 75 adds the
 * broad front-raised shoulder-wide head-high knuckle-walking gorilla against
 * the round broad low bottom-wide front-wide chinchilla and the narrow steep
 * hanging sloth column, the slim steep narrow head-low skink
 * against the broad low rear-wide head-low beaver, the broad low
 * horizontal front-raised hare against the slim steep upright
 * head-high lemur, and the slim steep upright crested head-high
 * hoopoe against the broad low horizontal front-wide head-low
 * cuckoo; revision 76 adds the steep front-raised head-high
 * chinchilla against the broad low rear-wide hedgehog dome and
 * the massive broad low front-wide panda, the massive broad low
 * front-heavy head-down bison against the slim steep head-high
 * gnu, the broad low head-down reindeer against the slim steep
 * head-high oryx, and the same oryx against the broad low
 * broad-shouldered head-down baboon; revision 77 adds the
 * slim steep head-high climbing goat against the broad low
 * broad-shouldered baboon, the massive broad low front-heavy
 * head-down gnu against the slim steep head-high oryx, the
 * diagonal front-raised humped bison against the massive broad
 * low head-down elephant, the slim steep front-raised hedgehog
 * against the massive broad low front-wide panda, and the steep
 * front-raised chinchilla against the broad low rear-wide
 * head-low marmot; revision 78 adds the
 * broad front-heavy front-raised pig against the slim steep
 * head-high mouse, the slim steep head-high cheetah against the
 * broad low head-down jackal, the slim steep head-high ostrich
 * against the broad low horizontal rhea, the broad low domed
 * rear-wide tortoise against the slim steep front-raised
 * semi-aquatic turtle, and the broad low head-down rat against
 * the same slim mouse; revision 79 adds the broad low woolly
 * sheep against the slim level front-wide kudu, the slim steep
 * front-raised mole against the broad low arched chameleon
 * and the broad low domed armadillo, the slim steep
 * upright head-high pelican against the broad hunched low
 * vulture, and the flat wide crocodilian slab against the
 * slim steep diagonal head-low monitor; revision 80 adds the
 * broad low domed rear-wide armadillo against the slim steep
 * arched head-high chameleon, the level fuller head-low teal
 * against the slim steep diagonal head-high swallow, the round
 * broad bottom-wide front-raised chinchilla against the slim
 * steep diagonal jumping gerbil, the massive broad low
 * head-down yak against the slim steep upright sentinel
 * marmot, and the low rear-wide head-down wombat slab against
 * the slim steep diagonal head-raised skink; revision 81 adds
 * the slim steep upright sentinel marmot against the round
 * broad low front-wide-cheeked hamster, the broad low rear-wide
 * head-low beaver against the slim steep diagonal head-high
 * agama and the slim narrow rear-wide head-low viper, the low
 * level narrow cheetah against the steep broad-chested
 * head-high wolf, and the broad low domed rear-wide boa against
 * the slim steep front-raised non-venomous snake; revision 82
 * adds the slim steep diagonal head-high rat against the broad
 * narrower top-wide front-raised beaver, the round broad low
 * hamster against the massive broad low front-wide panda, the
 * same beaver against the same panda and against the narrow rear-wide
 * head-down wombat, and the slim steep narrow
 * front-raised head-high chinchilla against the same hamster;
 * revision 83 adds the massive broad low front-wide head-down
 * bison against the slim steep front-raised head-high gorilla,
 * the broad low rear-wide head-down guinea pig against the slim
 * steep narrow tail-raised scorpion and the slim steep
 * hood-front-wide head-high cobra, the broad low rear-wide
 * rabbit against the slim steep front-raised head-high hyrax,
 * and the round broad low hamster against the slim steep
 * narrow rear-domed head-down beetle; revision 84 adds the
 * fuller low level elephant against the slimmer broad
 * front-heavy head-down bison, the massive broad low
 * head-down yak against the steep front-raised head-high
 * jaguar, the fuller low front-raised anteater against the
 * slim steep diagonal head-down mongoose, the steep
 * front-raised head-high iguana against the broad low
 * head-down otter slab, and the slim steep diagonal
 * head-high canary against the level fuller turaco; revision 85
 * adds the massive broad front-heavy head-down bison against the
 * slim steep rear-wide aardvark, the fuller low broad head-down
 * tiger against the slim steep front-raised head-high jaguar, the
 * broad low rear-wide head-down goat against the slim steep
 * head-high oryx, the round low broad rear-wide head-down
 * partridge against the slim steep diagonal head-high pheasant,
 * and the slim steep head-high gazelle against the stocky broad
 * low front-wide head-down impala; revision 86 adds the
 * massive broad low front-wide head-down rhinoceros against the
 * narrow level rear-wide tiger and the broad low head-down
 * jackal, the round low broad rear-wide head-down partridge
 * against the slim steep diagonal rear-wide teal, the slim
 * front-raised head-high front-wide climbing goat against the
 * level rear-wide head-down baboon, and the slim steep
 * rear-wide head-high gazelle against the fuller head-down
 * oryx; revision 87 adds the extreme slim steep diagonal
 * rear-wide head-high jumping gerbil against the fuller
 * front-raised chinchilla, the steep narrow-top rear-wide
 * head-down anteater against the slim steep top-wide
 * head-high ferret and the level low narrow-top head-down
 * otter, the slim steep top/front-wide head-high jaguar
 * against the slim steep diagonal narrow-top rear-wide
 * head-high rat, and the slim steep narrow-top front-wide
 * pelican against the slim steep top/rear-wide head-high
 * turkey; revision 88 adds the broad low
 * head-down duck against the slim steep diagonal head-high
 * cuckoo, the broad low front-heavy head-down aardvark
 * against the slim steep narrow head-high snail, the flat
 * broad low front-wide tegu against the slim steep diagonal
 * head-high slug, the massive front-heavy head-down bison
 * against the fuller top-wide rear-wide yak, and the extreme
 * slim steep diagonal head-high skink against the broad low
 * rear-wide head-down beaver; revision 89 adds the broad low
 * domed rear-wide tortoise against the narrow low diagonal
 * rear-wide head-down armadillo, the broad low rear-wide
 * head-down guinea pig and the slim steep front-raised mole
 * against the narrow diagonal head-down beaver, the fuller low
 * top-narrow stork against the slim steep head-high
 * heron, and the round low broad rear-wide partridge against
 * the slim steep head-high swan; revision 90 adds the slim
 * steep diagonal rear-wide head-high cricket against the fuller
 * level sentinel marmot, the fuller low broad front-wide
 * head-down hamster against the extreme slim steep diagonal
 * rear-wide front-raised mole, the same marmot against the slim
 * steep upright rear-wide head-high lemur, the massive broad
 * low front-wide head-down reindeer against the slim steep
 * rear-wide head-high oryx, and the slim steep front-wide kudu
 * against the broad low front-wide head-down chimpanzee
 * against the broad low front-wide head-down chimpanzee;
 * revision 91 adds the broad low rear-wide head-down duck
 * against the slim steep rear-wide head-low vulture, the
 * broad front-wide raven against the extreme slim steep
 * long-necked head-high goose, the massive broad low
 * front-wide head-down knuckle-walking gorilla and the
 * plump front-wide head-high dove against the extreme slim
 * steep diagonal rear-wide squirrel, and the broad low
 * front-wide head-down donkey against the slim steep
 * top/front-wide level zebra; revision 92 adds the slim
 * steep wide-winged head-high butterfly against the broad
 * low narrow tent-winged head-down moth, the massive broad
 * low front-wide head-down tapir against the slim steep
 * narrow-top rear-wide head-down lion, the broad low
 * front-wide head-down cockatoo against the slim level
 * narrow-top front-wide parrot, the extreme slim steep
 * narrow head-down anteater against the flat broad low
 * front-wide tegu, and the extreme slim steep diagonal
 * rear-wide head-high swallow against the extreme low
 * broad rear-wide sparrow; revision 93 adds the extreme slim
 * steep narrow top/front-wide head-high jaguar against the
 * unchanged broad front-heavy front-raised pig anchor, the
 * broad low domed base-wide head-low tortoise against the
 * extreme slim steep top/front-wide head-high snail, the slim
 * steep rear-wide head-low hedgehog against the slim steep
 * top-wide head-high folded-wing bat, the flat broad low
 * base/front-wide head-down crocodilian slab against the slim
 * steep rear-wide head-high salamander (its first reshape),
 * and the slim low rear-wide teal against the slim steep
 * top-long head-high small falcon; revision 94 adds the
 * massive broad low front-wide head-down rhinoceros and the
 * broad low domed base-wide head-low tortoise against the
 * extreme slim diagonal top-wide rear-wide head-down
 * aardvark, the broad low front-wide head-down fox (its
 * first reshape) against the slim steep rear-wide head-high
 * wasp, the full steep top-wide front-wide head-down small
 * owl against the slim steep rear-wide head-low vulture,
 * and the massive broad low front-wide head-down
 * knuckle-walking gorilla against the full steep
 * front-wide head-down baboon; revision 95 keeps the round
 * broad low front-wide-cheeked hamster, the broad low
 * front-raised frog and the broad front-heavy front-raised
 * pig as anchors against the massive broad low top-wide
 * front-narrow head-high panda, adds the steep narrow-top
 * head-high python coil against the broad low flat wide
 * head-down cockroach, and the slim steep diagonal
 * head-high parakeet against the slim low flat rear-wide
 * head-down toucan (its first reshape); revision 96
 * rebalances hoopoe against cuckoo, rat against ferret,
 * mole against chameleon, quail against the squirrel
 * anchor, and horse against the okapi anchor; revision 97
 * rebalances hyrax against chinchilla and mole, otter against
 * the unchanged rat anchor, crocodilian against boa, and lark
 * against sloth; revision 98 rebalances elephant against
 * jackal, brown bear and hamster against shrew, sparrow
 * against gerbil, and gorilla against partridge
 * — then each axis
 * is renormalised
 * to the unit cube, so envelope, collision, pen and quantity are
 * untouched and every part stays connected to its neighbours.
 * Params: [px, py, pz, taperZ, slopeY, taperX, frontZ].
 */
function reshape(parts: BufferGeometry[], p: readonly number[]): BufferGeometry[] {
  const pw = (u: number, e: number) => Math.sign(u) * Z5 * Math.pow(Math.abs(2 * u), e)
  for (const geometry of parts) {
    const pos = geometry.attributes.position.array as Float32Array
    for (let i = 0; i < pos.length; i += 3) {
      let x = pw(pos[i], p[0])
      const y = pw(pos[i + 1], p[1])
      let z = pw(pos[i + 2], p[2])
      z *= (1 + p[3] * y) * (1 + p[6] * x)
      x *= 1 + p[5] * y
      pos[i] = x
      pos[i + 1] = y + p[4] * x * (y + Z5)
      pos[i + 2] = z
    }
  }
  for (let axis = 0; axis < 3; axis++) {
    let min = Infinity
    let max = -Infinity
    for (const geometry of parts) {
      const pos = geometry.attributes.position.array as Float32Array
      for (let i = axis; i < pos.length; i += 3) {
        if (pos[i] < min) min = pos[i]
        if (pos[i] > max) max = pos[i]
      }
    }
    for (const geometry of parts) {
      const pos = geometry.attributes.position.array as Float32Array
      for (let i = axis; i < pos.length; i += 3) {
        pos[i] = -Z5 + (pos[i] - min) / (max - min)
      }
    }
  }
  for (const geometry of parts) geometry.computeVertexNormals()
  return parts
}

/** Quarter turn (round 56 JS slimming): Q repeated ~200 times in the shipped builders. */
const Q = Math.PI / 2

/** Shared quarter-turn rotations (revision slimming): cone tips to
 *  +x / -x, repeated ~90 times; part() only reads the array. */
const ROT_TIP_X: Vec3 = [0, 0, -Q]
const ROT_TIP_NEG_X: Vec3 = [0, 0, Q]
/** Common z-tilts (revision 3 slimming): the same literal rotation
 *  arrays repeated ~190 times; part() only reads them. */
const ROT_Z_10: Vec3 = [0, 0, Z1]
const ROT_Z_12: Vec3 = [0, 0, Z12]
const ROT_Z_15: Vec3 = [0, 0, Z15]
const ROT_Z_18: Vec3 = [0, 0, Z18]
const ROT_Z_20: Vec3 = [0, 0, Z2]
const ROT_Z_25: Vec3 = [0, 0, Z25]
const ROT_Z_NEG_25: Vec3 = [0, 0, -Z25]
const ROT_Z_NEG_30: Vec3 = [0, 0, -Z3]
const ROT_Z_NEG_35: Vec3 = [0, 0, -Z35]
const ROT_Z_NEG_20: Vec3 = [0, 0, -Z2]
const ROT_Z_NEG_15: Vec3 = [0, 0, -Z15]
const ROT_Z_35: Vec3 = [0, 0, Z35]
const ROT_Z_22: Vec3 = [0, 0, Z22]
const ROT_Z_NEG_18: Vec3 = [0, 0, -Z18]
const ROT_Z_08: Vec3 = [0, 0, Z08]
const ROT_Z_NEG_10: Vec3 = [0, 0, -Z1]
const ROT_Z_NEG_12: Vec3 = [0, 0, -Z12]
const ROT_Z_30: Vec3 = [0, 0, Z3]
const ROT_Z_14: Vec3 = [0, 0, Z14]
const ROT_Z_50: Vec3 = [0, 0, Z5]
const ROT_Z_55: Vec3 = [0, 0, Z55]
const ROT_Z_16: Vec3 = [0, 0, Z16]
const ROT_Z_NEG_42: Vec3 = [0, 0, -Z42]
const ROT_Z_28: Vec3 = [0, 0, Z28]
const ROT_Z_NEG_38: Vec3 = [0, 0, -Z38]
const ROT_Z_NEG_28: Vec3 = [0, 0, -Z28]
const ROT_Z_45: Vec3 = [0, 0, Z45]
const ROT_Z_62: Vec3 = [0, 0, Z62]
const ROT_Z_NEG_40: Vec3 = [0, 0, -Z4]
const ROT_Z_NEG_50: Vec3 = [0, 0, -Z5]
const ROT_Z_04: Vec3 = [0, 0, Z04]
const ROT_Z_NEG_08: Vec3 = [0, 0, -Z08]
const ROT_Z_NEG_05: Vec3 = [0, 0, -Z05]
/** Quarter-turn tip rotations with a lean (revision 25 slimming):
 *  the same literal arrays repeated 38 times; part() only reads them. */
const ROT_TIP_X_20: Vec3 = [0, 0, -Q - Z2]
const ROT_TIP_X_25: Vec3 = [0, 0, -Q - Z25]
const ROT_TIP_X_P18: Vec3 = [0, 0, -Q + Z18]
const ROT_TIP_X_05: Vec3 = [0, 0, -Q - Z05]
const ROT_TIP_X_30: Vec3 = [0, 0, -Q - Z3]
const ROT_TIP_NEG_X_20: Vec3 = [0, 0, Q + Z2]
const ROT_TIP_X_P05: Vec3 = [0, 0, -Q + Z05]
/** More shared sizes/positions (revision 26 slimming). */
const SIZE_2314: Vec3 = [Z2, Z3, Z14]
const SIZE_03103: Vec3 = [Z03, Z1, Z03]
const SIZE_07207: Vec3 = [Z07, Z2, Z07]
const SIZE_070404: Vec3 = [Z07, Z04, Z04]
const SIZE_070407: Vec3 = [Z07, Z04, Z07]
const SIZE_070905: Vec3 = [Z07, Z09, Z05]
const SIZE_08083: Vec3 = [Z08, Z08, Z3]
const SIZE_030903: Vec3 = [Z03, Z09, Z03]
const SIZE_050706: Vec3 = [Z05, Z07, Z06]
const SIZE_080404: Vec3 = [Z08, Z04, Z04]
const SIZE_071407: Vec3 = [Z07, Z14, Z07]
const SIZE_070203: Vec3 = [Z07, Z02, Z03]
const SIZE_07105: Vec3 = [Z07, Z1, Z05]
const SIZE_050809: Vec3 = [Z05, Z08, Z09]
const POS_NEG100600: Vec3 = [-Z1, Z06, 0]
/** Row indices for three-step feather/scale rows, repeated ~40 times. */
const TRIO = [0, 1, 2]
/** Repeated part sizes (revision 6 slimming): nostril/mouth-line,
 *  eye-ring boxes and toe offsets authored with the same literal
 *  size arrays ~60 times; part() only reads them. */
const SIZE_050705: Vec3 = [Z05, Z07, Z05]
const SIZE_272022: Vec3 = [Z27, Z2, Z22]
const SIZE_222422: Vec3 = [Z22, Z24, Z22]
const SIZE_181420: Vec3 = [Z18, Z14, Z2]
const SIZE_160614: Vec3 = [Z16, Z06, Z14]
const SIZE_142008: Vec3 = [Z14, Z2, Z08]
const SIZE_120506: Vec3 = [Z12, Z05, Z06]
const SIZE_NOSTRIL: Vec3 = [Z04, Z015, Z02]
const SIZE_EYE_RING: Vec3 = [Z05, Z05, Z025]
const TOE_OFFSETS_06: Vec3 = [-Z06, 0, Z06]
const SIZE_EYE_DOT: Vec3 = [Z03, Z03, Z03]
const SIZE_CUBE_04: Vec3 = [Z04, Z04, Z04]
const SIZE_CUBE_05: Vec3 = [Z05, Z05, Z05]
const SIZE_DOT_032: Vec3 = [N32, N32, N32]
const SIZE_SLIT: Vec3 = [Z02, Z04, Z04]
const SIZE_040504: Vec3 = [Z04, Z05, Z04]
const SIZE_051205: Vec3 = [Z05, Z12, Z05]
const SIZE_041004: Vec3 = [Z04, Z1, Z04]
const SIZE_THIGH: Vec3 = [Z2, Z22, Z2]
const SIZE_CUBE_045: Vec3 = [Z045, Z045, Z045]
const SIZE_050805: Vec3 = [Z05, Z08, Z05]
const SIZE_EYE_055: Vec3 = [Z055, Z055, Z025]
const SIZE_03507035: Vec3 = [Z035, Z07, Z035]
/** More shared sizes (revision 16 slimming). */
const SIZE_260440: Vec3 = [Z26, Z04, Z4]
const SIZE_223832: Vec3 = [Z22, Z38, Z32]
const SIZE_220814: Vec3 = [Z22, Z08, Z14]
const SIZE_220507: Vec3 = [Z22, Z05, Z07]
const SIZE_201624: Vec3 = [Z2, Z16, Z24]
const SIZE_160732: Vec3 = [Z16, Z07, Z32]
const SIZE_131214: Vec3 = [Z13, Z12, Z14]
const SIZE_122414: Vec3 = [Z12, Z24, Z14]
const SIZE_200830: Vec3 = [Z2, Z08, Z3]
const SIZE_200824: Vec3 = [Z2, Z08, Z24]
const SIZE_120826: Vec3 = [Z12, Z08, Z26]
const SIZE_102026: Vec3 = [Z1, Z2, Z26]
/** More shared tilts/sizes (revision 9 slimming). */
const ROT_Z_NEG_45: Vec3 = [0, 0, -Z45]
const ROT_Z_NEG_14: Vec3 = [0, 0, -Z14]
const ROT_Z_NEG_06: Vec3 = [0, 0, -Z06]
const ROT_Z_NEG_32: Vec3 = [0, 0, -Z32]
const ROT_Z_32: Vec3 = [0, 0, Z32]
const ROT_Z_NEG_34: Vec3 = [0, 0, -Z34]
const ROT_Z_60: Vec3 = [0, 0, Z6]
const ROT_Z_NEG_55: Vec3 = [0, 0, -Z55]
const ROT_Z_65: Vec3 = [0, 0, Z65]
const SIZE_240506: Vec3 = [Z24, Z05, Z06]
const SIZE_040904: Vec3 = [Z04, Z09, Z04]
const SIZE_051005: Vec3 = [Z05, Z1, Z05]
const SIZE_03503503: Vec3 = [Z035, Z035, Z03]
const SIZE_0702508: Vec3 = [Z07, Z025, Z08]
const SIZE_045045025: Vec3 = [Z045, Z045, Z025]
const SIZE_0404025: Vec3 = [Z04, Z04, Z025]
const SIZE_200734: Vec3 = [Z2, Z07, Z34]
/** More shared tilts/sizes (revision 10 slimming). */
const ROT_TIP_DOWN: Vec3 = [0, 0, 2 * Q]
const SIZE_0203504: Vec3 = [Z02, Z035, Z04]
const SIZE_061206: Vec3 = [Z06, Z12, Z06]
const SIZE_280440: Vec3 = [Z28, Z04, Z4]
const SIZE_200507: Vec3 = [Z2, Z05, Z07]
const SIZE_182020: Vec3 = [Z18, Z2, Z2]
const SIZE_161026: Vec3 = [Z16, Z1, Z26]
const SIZE_03506035: Vec3 = [Z035, Z06, Z035]
const SIZE_051405: Vec3 = [Z05, Z14, Z05]
const SIZE_080608: Vec3 = [Z08, Z06, Z08]
const SIZE_090709: Vec3 = [Z09, Z07, Z09]
const SIZE_03508035: Vec3 = [Z035, Z08, Z035]
const SIZE_040804: Vec3 = [Z04, Z08, Z04]
const SIZE_070607: Vec3 = [Z07, Z06, Z07]
const SIZE_061606: Vec3 = [Z06, Z16, Z06]
/** Symmetric three-step offsets (revision 11 slimming): the same
 *  [-a, 0, a] literal rows repeated ~40 times; map() only reads them. */
const OFFSETS_04: Vec3 = [-Z04, 0, Z04]
const OFFSETS_05: Vec3 = [-Z05, 0, Z05]
const OFFSETS_07: Vec3 = [-Z07, 0, Z07]
const OFFSETS_09: Vec3 = [-Z09, 0, Z09]
const OFFSETS_10: Vec3 = [-Z1, 0, Z1]
const OFFSETS_12: Vec3 = [-Z12, 0, Z12]
const OFFSETS_45: Vec3 = [-Z45, 0, Z45]
/** Repeated part sizes (revision 14 slimming): same literals ~4x each. */
const SIZE_061008: Vec3 = [Z06, Z1, Z08]
const SIZE_040505: Vec3 = [Z04, Z05, Z05]
const SIZE_061006: Vec3 = [Z06, Z1, Z06]
const SIZE_04510045: Vec3 = [Z045, Z1, Z045]
const SIZE_030703: Vec3 = [Z03, Z07, Z03]
const SIZE_030404: Vec3 = [Z03, Z04, Z04]
/** Shared step (revision 40 slimming): the 0.035 part step repeated
 *  across builders; part() only reads it. */
const N35 = Z035
/** Shared side offsets (revision 41 slimming): the two most repeated
 *  mirrored z offsets across builders. */
/** Shared part steps (revision 42 slimming): the 0.045/0.055/0.025
 *  part steps repeated across builders; part() only reads them. */
const N45 = Z045
const N55 = Z055
const N25 = Z025
/** Shared rows/sizes (revision 15 slimming): flank/back row columns,
 *  four-step row indices and strand/muscle sizes repeated ~44 times;
 *  map() and part() only read them. */
const QUAD = [0, 1, 2, 3]
const XS_281204: Vec3 = [-Z28, -Z12, Z04]
const XS_22NEG34 = [Z22, -Z34]
const CLAWS_0505 = [Z05, Z05]
const POS_NEG082000: Vec3 = [-Z08, -Z2, 0]
const XS_NEG3015012 = [-Z3, -Z15, 0, Z12]
const XS_NEG2814012 = [-Z28, -Z14, 0, Z12]
const XS_30160212 = [-Z3, -Z16, -Z02, Z12]
const XS_32160014 = [-Z32, -Z16, 0.0, Z14]
const XS_34200608 = [-Z34, -Z2, -Z06, Z08]
const SIZE_102009: Vec3 = [Z1, Z2, Z09]
const SIZE_244416: Vec3 = [Z24, Z44, Z16]
/** Shared sizes/rows (revision 17 slimming): repeated part sizes and
 *  back-row columns; map() and part() only read them. */
const SIZE_101210: Vec3 = [Z1, Z12, Z1]
const XS_301500: Vec3 = [-Z3, -Z15, 0.0]
const XS_301206: Vec3 = [-Z3, -Z12, Z06]
const SIZE_091609: Vec3 = [Z09, Z16, Z09]
const SIZE_101012: Vec3 = [Z1, Z1, Z12]
const SIZE_102030: Vec3 = [Z1, Z2, Z3]
const SIZE_182612: Vec3 = [Z18, Z26, Z12]
/** Shared positions/sizes/rows (revision 18 slimming): repeated part
 *  positions, one cube size and four-step row columns; part() and
 *  map() only read them. */
const POS_300200: Vec3 = [Z3, Z02, 0]
const POS_160800: Vec3 = [Z16, -Z08, 0]
const POS_NEG080800: Vec3 = [-Z08, -Z08, 0]
const POS_241200: Vec3 = [Z24, Z12, 0]
const SIZE_202020: Vec3 = [Z2, Z2, Z2]
const XS_06020206 = [-Z06, -Z02, Z02, Z06]
const XS_32180410 = [-Z32, -Z18, -Z04, Z1]
const XS_30180606 = [-Z3, -Z18, -Z06, Z06]
/** Shared positions/sizes (revision 19 slimming): repeated part
 *  positions and sizes; part() only reads them. */
const POS_NEG023200: Vec3 = [-Z02, -Z32, 0]
const POS_003400: Vec3 = [0, -Z34, 0]
const POS_471600: Vec3 = [Z47, -Z16, 0]
const POS_NEG143000: Vec3 = [-Z14, Z3, 0]
const POS_NEG141400: Vec3 = [-Z14, Z14, 0]
const POS_NEG081800: Vec3 = [-Z08, -Z18, 0]
const POS_344000: Vec3 = [Z34, Z4, 0]
const POS_NEG361000: Vec3 = [-Z36, Z1, 0]
const POS_364400: Vec3 = [Z36, Z44, 0]
const POS_NEG061000: Vec3 = [-Z06, -Z1, 0]
const POS_NEG160800: Vec3 = [-Z16, Z08, 0]
const POS_251600: Vec3 = [Z25, Z16, 0]
const POS_NEG080200: Vec3 = [-Z08, -Z02, 0]
const SIZE_050506: Vec3 = [Z05, Z05, Z06]
const SIZE_08503085: Vec3 = [N85, Z03, N85]
const SIZE_03509035: Vec3 = [N35, Z09, N35]
const SIZE_121005: Vec3 = [Z12, Z1, Z05]
const SIZE_081808: Vec3 = [Z08, Z18, Z08]
const SIZE_080604: Vec3 = [Z08, Z06, Z04]
const SIZE_131313: Vec3 = [Z13, Z13, Z13]
const SIZE_091412: Vec3 = [Z09, Z14, Z12]
/** Shared positions/sizes/rows (revision 20 slimming): repeated part
 *  positions, sizes, one tilt and one row; part() and map() only
 *  read them. */
const POS_NEG121800: Vec3 = [-Z12, -Z18, 0]
const POS_NEG140000: Vec3 = [-Z14, 0.0, 0]
const POS_023400: Vec3 = [Z02, Z34, 0]
const SIZE_203018: Vec3 = [Z2, Z3, Z18]
const SIZE_CUBE_06: Vec3 = [Z06, Z06, Z06]
const SIZE_162616: Vec3 = [Z16, Z26, Z16]
const SIZE_141618: Vec3 = [Z14, Z16, Z18]
const SIZE_181430: Vec3 = [Z18, Z14, Z3]
const SIZE_062407: Vec3 = [Z06, Z24, Z07]
const SIZE_100810: Vec3 = [Z1, Z08, Z1]
const ROT_Z_40: Vec3 = [0, 0, Z4]
const XS_281400 = [-Z28, -Z14, 0]
/** Shared positions/rows (revision 21 slimming): repeated part
 *  positions and row columns; part() and map() only read them. */
const POS_NEG120200: Vec3 = [-Z12, -Z02, 0]
const XS_NEG301402 = [-Z3, -Z14, Z02]
const XS_NEG301010 = [-Z3, -Z1, Z1]
const XS_NEG241004 = [-Z24, -Z1, Z04]
const XS_NEG301602 = [-Z3, -Z16, -Z02]
const XS_NEG200804 = [-Z2, -Z08, Z04]
/** Shared positions/sizes (revision 27 slimming): repeated part
 *  positions and one size; part() and map() only read them. */
const POS_301000: Vec3 = [Z3, Z1, 0]
const POS_201400: Vec3 = [Z2, Z14, 0]
const POS_301600: Vec3 = [Z3, Z16, 0]
const POS_101200: Vec3 = [Z1, Z12, 0]
const POS_NEG101200: Vec3 = [-Z1, -Z12, 0]
const POS_NEG440200: Vec3 = [-Z44, Z02, 0]
const POS_14NEG1600: Vec3 = [Z14, -Z16, 0]
const XS_NEG241200: Vec3 = [-Z24, -Z12, 0]
const SIZE_071608: Vec3 = [Z07, Z16, Z08]
/** Shared positions/sizes (revision 28 slimming): repeated part
 *  positions and sizes; part() only reads them. */
const POS_NEG12P02: Vec3 = [-Z12, Z02, 0]
const POS_NEG04N16: Vec3 = [-Z04, -Z16, 0]
const POS_NEG04N30: Vec3 = [-Z04, -Z3, 0]
const POS_NEG34N24: Vec3 = [-Z34, -Z24, 0]
const POS_NEG08N32: Vec3 = [-Z08, -Z32, 0]
const POS_360800: Vec3 = [Z36, Z08, 0]
const SIZE_03501502: Vec3 = [N35, Z015, Z02]
const SIZE_010224: Vec3 = [Z01, Z02, Z24]
const SIZE_0605504: Vec3 = [Z06, N55, Z04]
const SIZE_050908: Vec3 = [Z05, Z09, Z08]
const SIZE_033406: Vec3 = [Z03, Z34, Z06]
const SIZE_06018025: Vec3 = [Z06, N18, N25]

/** Shared positions/sizes (revision 29 slimming): repeated part
 *  positions and sizes; part() only reads them. */
const POS_NEG160200: Vec3 = [-Z16, Z02, 0]
const SIZE_363646: Vec3 = [Z36, Z36, Z46]
const POS_NEG08N34: Vec3 = [-Z08, -Z34, 0]
const POS_NEG04N10: Vec3 = [-Z04, -Z1, 0]
const POS_281800: Vec3 = [Z28, Z18, 0]
const POS_NEG100800: Vec3 = [-Z1, Z08, 0]
const POS_334000: Vec3 = [Z33, Z4, 0]
const POS_NEG46N06: Vec3 = [-Z46, -Z06, 0]
const POS_NEG10N02: Vec3 = [-Z1, -Z02, 0]
const POS_303000: Vec3 = [Z3, Z3, 0]
const POS_423900: Vec3 = [Z42, Z39, 0]
const POS_NEG02N30: Vec3 = [-Z02, -Z3, 0]
const POS_NEG08N36: Vec3 = [-Z08, -Z36, 0]
const POS_284450: Vec3 = [Z28, Z445, 0]
const SIZE_071207: Vec3 = [Z07, Z12, Z07]

/** Shared positions/sizes (revision 30 slimming): repeated part
 *  positions and sizes; part() only reads them. */
const SIZE_040403: Vec3 = [Z04, Z04, Z03]
const POS_NEG36N26: Vec3 = [-Z36, -Z26, 0]
const POS_NEG101000: Vec3 = [-Z1, Z1, 0]
const SIZE_070907: Vec3 = [Z07, Z09, Z07]
const SIZE_03503502: Vec3 = [N35, N35, Z02]
const POS_423850: Vec3 = [Z42, Z385, 0]
const POS_202000: Vec3 = [Z2, Z2, 0]
const POS_302600: Vec3 = [Z3, Z26, 0]
const POS_414000: Vec3 = [Z41, Z4, 0]
const POS_374000: Vec3 = [Z37, Z4, 0]

/** Shared positions (revision 31 slimming): repeated part positions;
 *  part() only reads them. */
const POS_393000: Vec3 = [Z39, Z3, 0]
const POS_NEG18N0800: Vec3 = [-Z18, -Z08, 0]
const POS_NEG081200: Vec3 = [-Z08, Z12, 0]
const POS_271600: Vec3 = [Z27, Z16, 0]
const POS_364100: Vec3 = [Z36, Z41, 0]
const POS_NEG100000: Vec3 = [-Z1, 0, 0]
const POS_241800: Vec3 = [Z24, Z18, 0]
const POS_NEG060600: Vec3 = [-Z06, Z06, 0]
const POS_00N4400: Vec3 = [0, -Z44, 0]
const POS_NEG02N3600: Vec3 = [-Z02, -Z36, 0]
const POS_121000: Vec3 = [Z12, Z1, 0]
const POS_NEG140200: Vec3 = [-Z14, Z02, 0]
const POS_120600: Vec3 = [Z12, Z06, 0]
const POS_10N0600: Vec3 = [Z1, -Z06, 0]
const POS_NEG12N1000: Vec3 = [-Z12, -Z1, 0]
const SIZE_0354007: Vec3 = [N35, Z4, Z07]
const POS_NEG14N1200: Vec3 = [-Z14, -Z12, 0]
const SIZE_050303: Vec3 = [Z05, Z03, Z03]
const POS_33N0200: Vec3 = [Z33, -Z02, 0]
const POS_NEG180800: Vec3 = [-Z18, Z08, 0]
const SIZE_0801620: Vec3 = [Z08, N16, Z2]
const SIZE_052007: Vec3 = [Z05, Z2, Z07]
const XS_NEG321600: Vec3 = [-Z32, -Z16, 0.0]
const XS_NEG281008: Vec3 = [-Z28, -Z1, Z08]
const XS_NEG261202: Vec3 = [-Z26, -Z12, Z02]
/** Shared positions/rows (revision 37 slimming): repeated part
 *  positions and the coil-blotch rows shared by the snakes;
 *  part() and coilBlotches() only read them. */
const POS_NEG04N0600: Vec3 = [-Z04, -Z06, 0]
const POS_NEG082200: Vec3 = [-Z08, Z22, 0]
const POS_320800: Vec3 = [Z32, Z08, 0]
const POS_NEG04N3600: Vec3 = [-Z04, -Z36, 0]
const POS_222400: Vec3 = [Z22, Z24, 0]
const POS_362200: Vec3 = [Z36, Z22, 0]
const COIL_SPOTS = [
  [-Z33, -Z2, -Z38], [-Z04, -Z22, Z4], [Z25, -Z18, -Z37],
  [-Z3, Z02, Z33], [Z09, Z04, -Z33], [Z29, -Z02, Z31],
]
const ellipsoid = (o: PartOptions) => part(new SphereGeometry(Z5, 9, 7), o)
/** Smoother main masses for definitive models (round 59); same envelope. */
const ellipsoidFine = (o: PartOptions) => part(new SphereGeometry(Z5, 11, 8), o)
const limbFine = (o: PartOptions) => part(new CylinderGeometry(Z5, Z42, 1, 10), o)
const ellipsoidLow = (o: PartOptions) => part(new SphereGeometry(Z5, 7, 5), o)
const box = (o: PartOptions) => part(new BoxGeometry(1, 1, 1), o)
const cone = (o: PartOptions) => part(new ConeGeometry(Z5, 1, 7), o)
const limb = (o: PartOptions) => part(new CylinderGeometry(Z5, Z42, 1, 6), o)

/**
 * Mirrored pair of parts (round 53 JS slimming): `both(side =>`
 * repeated ~200 times in the shipped bundle; `both(side =>` carries the
 * same mirrored geometry for ~2 KB less minified.
 */
const both = <T>(make: (side: number) => T | T[]): T[] =>
  [-1, 1].flatMap(side => {
    const made = make(side)
    return Array.isArray(made) ? made : [made]
  })

/** Mirrored x-rotation (revision 96 slimming): the same
 *  [side * tilt, 0, 0] array repeated 51 times; part() only reads it. */
const rotX = (side: number, tilt: number): Vec3 => [side * tilt, 0, 0]

/** Jointed arthropod legs shared by the insect models and the scorpion. */
function insectLegs(xs: readonly number[], upperY: number, shade = Z7): BufferGeometry[] {
  return xs.flatMap(x =>
    both(side => [
      box({ p: [x, upperY, side * Z32], s: [Z07, Z36, Z07], r: rotX(side, Z9), h: shade, f: 0 }),
      box({ p: [x, -Z38, side * Z44], s: [Z06, Z24, Z12], h: Z65, f: 0 }),
    ]),
  )
}

/** Four legs whose outer faces reach z=±.5 and feet reach y=-.5. */
function legs(xFront: number, xBack: number, top: number, thickness: number, spread = Z42) {
  const height = top + Z5
  return [xFront, xBack].flatMap(x =>
    [-spread, spread].map(z =>
      limb({
        p: [x, -Z5 + height / 2, z],
        s: [thickness, height, 1 - 2 * spread],
        h: Z72,
        f: 0,
      }),
    ),
  )
}

/**
 * Hoof blocks at the foot of each leg (feet at y=-.5, outer face z=±.5).
 * Cloven: two toes with a visible split. Single: one solid block, darker.
 * Cheap read at envelope scale — no extra draw call, a few boxes per class.
 */
function hooves(xFront: number, xBack: number, cloven: boolean, spread = Z42) {
  return [xFront, xBack].flatMap(x =>
    [-spread, spread].flatMap(z => {
      const outer = Math.sign(z) * Z5
      if (!cloven) {
        return [
          box({
            p: [x + Z01, -Z46, z],
            s: [Z17, Z08, 2 * Math.abs(outer - z)],
            h: Z5,
            f: 0,
          }),
        ]
      }
      // Two toes side by side across z with a split between them, inside
      // the same footprint the leg already carries to z=±.5.
      return [-Z04, Z04].map(dz =>
        box({
          p: [x + Z01, -Z46, z + Math.sign(z) * dz],
          s: [Z16, Z08, N65],
          h: Z55,
          f: 0,
        }),
      )
    }),
  )
}

/**
 * Definitive herd legs (round 60): the v1 legs/cloven hooves plus upper
 * muscle, knee/hock and dewclaws, shared by the definitive
 * herd models so the secondary anatomy is authored once.
 */
function herdLegsFine(
  xFront: number,
  xBack: number,
  top: number,
  thickness: number,
  spread = Z42,
  cloven = true,
) {
  return [
    ...legs(xFront, xBack, top, thickness, spread),
    ...hooves(xFront, xBack, cloven, spread),
    ...[xFront, xBack].flatMap(x =>
      both(side => [
        ellipsoidLow({ p: [x, -Z14, side * spread], s: VEC39_18, h: Z95, f: Z08 }),
        box({ p: [x + (x > 0 ? Z05 : -Z05), -Z3, side * spread], s: SIZE_5813, h: Z78, f: 0 }),
        // dewclaws behind cloven hooves; fetlock tuft behind a single hoof
        box({
          p: [x - Z07, cloven ? -Z45 : -Z41, side * spread],
          s: [Z04, cloven ? Z05 : Z13, Z09],
          h: Z6,
          f: 0,
        }),
      ]),
    ),
  ]
}

/** Toe offsets across a paw (round 80 slimming). */
const TOES = [-Z09, -Z03, Z03, Z09]

/** Toenail row at a column foot (definitive elefante/rinoceronte, round 63). */
function toeRow(x: number, side: number, spread: number, offsets: readonly number[]) {
  return offsets.map(dz =>
    box({ p: [x, -Z47, side * spread + dz], s: [Z06, Z06, Z04], h: U12, f: 0 }),
  )
}

/**
 * Definitive mammal helpers (round 78 slimming): eye with pale ring,
 * round ears with pale inner ear and tuft, and column legs with
 * shoulder/hip muscle, wrist/ankle joint, paw, toe row and claws —
 * shared by the definitive tamandua/jaguar so the secondary anatomy
 * is authored once. Feet y=-.5, outer faces z=+-.5.
 */
function eyeFine(x: number, y: number, z: number) {
  return both(side => [
    box({ p: [x, y, side * z], s: SIZE_050506, h: U135 }),
    box({ p: [x + Z01, y, side * (z + Z02)], s: SIZE_03603604, h: Z24 }),
  ])
}

function roundEars(x: number, y: number, z: number, h: number, inner: number) {
  return both(side => [
    ellipsoidLow({ p: [x, y, side * z], s: [Z15, Z18, Z15], h }),
    box({ p: [x + Z04, y + Z01, side * z], s: SIZE_061008, h: inner }),
    cone({ p: [x - Z04, y + Z03, side * z], s: SIZE_051205, r: ROT_Z_50, h: h + Z08 }),
  ])
}

function pawsFine(fx: number, bx: number, w: number, claws: readonly number[], dark = 1) {
  return both(side =>
    [fx, bx].flatMap((x, i) => [
      box({ p: [x, -Z16, side * Z26], s: [w - Z02, Z24, Z16], r: ROT_Z_10, h: Z97 * dark, f: Z12 }),
      limbFine({ p: [x, -Z28, side * Z28], s: [w, Z44, Z14], h: Z8 * dark, f: 0 }),
      box({ p: [x, -Z42, side * Z36], s: [w - Z02, Z07, Z2], h: Z72 * dark, f: 0 }),
      box({ p: [x + Z01, -Z46, side * Z38], s: SIZE_200824, h: Z82 * dark, f: 0 }),
      ...toeRow(x + Z09, side, Z38, TOES),
      ...TOES.map(dz =>
        cone({ p: [x + Z13, -Z465, side * Z38 + dz], s: [Z04, claws[i], Z04], r: ROT_TIP_X_20, h: U145, f: 0 }),
      ),
    ]),
  )
}

/**
 * Definitive carnivore face (round 79 slimming): cheek ruff, brow,
 * whisker pads and nostrils plus the upper/lower muzzle, pale chin,
 * nose and mouth line — shared by the definitive leopardo/puma/hiena
 * so the secondary anatomy is authored once. Muzzle reaches x=.5;
 * `w` is the muzzle width (the hyena's blunt jaw is widest) and
 * `pale` shades the muzzle/chin (the puma's is palest).
 */
function muzzleFine(w: number, pale: number, dy = 0) {
  return [
    ...both(side => [
      box({ p: [Z25, Z04 + dy, side * Z22], s: [Z14, Z28, Z08], r: ROT_Z_15, h: pale - Z08 }),
      box({ p: [Z41, Z36 + dy, side * Z14], s: VEC39_19, h: U112 }),
      box({ p: [Z465, Z09 + dy, side * Z12], s: VEC39_20, h: pale + Z1 }),
      box({ p: [Z49, Z19 + dy, side * Z04], s: SIZE_0203504, h: Z18 }),
    ]),
    box({ p: [Z445, Z12 + dy, 0], s: [Z11, Z2, w], h: pale }),
    box({ p: [Z435, dy, 0], s: [Z13, Z12, w - Z02], h: pale + Z1 }),
    box({ p: [Z455, -N55 + dy, 0], s: [Z09, Z05, w - Z12], h: pale + Z2 }),
    box({ p: [Z485, Z19 + dy, 0], s: [Z03, Z06, Z14], h: Z4 }),
    box({ p: [Z46, Z03 + dy, 0], s: [Z08, N16, w - Z08], h: Z55 }),
  ]
}

/**
 * Definitive big-cat body (round 94 slimming): smooth main/chest/rump/
 * belly/back masses plus dorsal fur rows, shared by the definitive
 * leao and tigre; `w` is the body width, `belly` the pale belly shade.
 * Mane/cheek ruff and paws carry the outer faces z=+-.5.
 */
function catBody(w: number, belly: number, lift = 0, tuck = Z3) {
  return [
    ellipsoidFine({ p: [-Z1, Z05 + lift, 0], s: [Z66, Z56, w], f: Z35 }),
    ellipsoid({ p: [Z14, Z06 + lift, 0], s: [Z36, Z58, w - Z02], f: Z45 }),
    ellipsoid({ p: [-Z34, Z05 + lift, 0], s: [Z28, Z52, w - Z08], h: Z97, f: Z3 }),
    ellipsoid({ p: [-Z08, -Z18 + lift, 0], s: [Z58, tuck, w - Z12], h: belly, f: Z3 }),
    ellipsoidFine({ p: [-Z12, Z29 + lift, 0], s: [Z6, Z28, w - Z16], h: U104, f: Z45 }),
    ...backRows([-Z3, -Z15, 0], Z415 + lift),
  ]
}

/**
 * Definitive bear legs (round 94 slimming): column legs with wrist/
 * ankle joints, long plantigrade feet, toe rows and claws, shared by
 * the definitive urso-negro (migrated, geometry identical) and
 * urso-pardo, whose front claws are longer and thicker. Feet y=-.5,
 * outer faces z=+-.5.
 */
function bearLegs(frontClaw: number, hindClaw: number, h = Z8, clawW = Z038) {
  return both(side => [
    limbFine({ p: [Z2, -Z28, side * Z38], s: [Z17, Z44, Z16], h, f: 0 }),
    limbFine({ p: [-Z28, -Z28, side * Z38], s: [Z18, Z44, Z16], h, f: 0 }),
    box({ p: [Z2, -Z42, side * Z38], s: VEC39_21, h: h - Z08, f: 0 }),
    box({ p: [-Z28, -Z42, side * Z38], s: VEC39_21, h: h - Z08, f: 0 }),
    box({ p: [Z22, -Z46, side * Z38], s: [Z32, Z08, Z24], h: h - Z02, f: 0 }),
    box({ p: [-Z26, -Z46, side * Z38], s: [Z38, Z08, Z24], h: h - Z02, f: 0 }),
    ...toeRow(Z36, side, Z38, TOES),
    ...toeRow(-Z09, side, Z38, TOES),
    ...TOES.flatMap(dz => [
      cone({ p: [Z43, -Z465, side * Z38 + dz], s: [clawW, frontClaw, clawW], r: ROT_TIP_X_25, h: U15, f: 0 }),
      cone({ p: [-Z02, -Z465, side * Z38 + dz], s: [clawW, hindClaw, clawW], r: ROT_TIP_X_25, h: U15, f: 0 }),
    ]),
  ])
}

/**
 * Erect pointed ears with pale inner ear (round 84 slimming): shared
 * by the definitive lobo/chacal/raposa; ear tips reach y=.5.
 */
function erectEars(x: number, y: number, z: number, s: Vec3, h: number, inner: number) {
  return both(side => [
    cone({ p: [x, y, side * z], s, r: [side * Z2, 0, -Z12], h }),
    box({ p: [x + Z03, y, side * z], s: [Z05, s[1] / 2, s[2] / 2], h: inner }),
  ])
}

/** Cheek-ruff strands wrapping the neck (round 84 slimming): shared
 *  by the definitive lobo/chacal/raposa. */
function cheekStrands(x: number, y: number, z: number, h: number) {
  return both(side =>
    [0, 1, 2].map(i =>
      box({
        p: [x - i * Z08, y - i * Z03, side * z],
        s: [Z08, Z3 - i * Z04, Z09],
        r: [side * Z18, 0, Z22],
        h: h + i * Z05,
        f: Z85,
      }),
    ),
  )
}

/**
 * Shoulder/hip muscles over the legs (round 84 slimming): shared by
 * the definitive guepardo/lobo/chacal/raposa; the hip block is the
 * shoulder block grown by `d` and raised 0.02.
 */
function muscles(fx: number, bx: number, y: number, z: number, s: Vec3, tilt = Z16, d = Z03) {
  return both(side => [
    box({ p: [fx, y, side * z], s, r: [0, 0, tilt], h: Z97, f: Z12 }),
    box({ p: [bx, y + Z02, side * z], s: [s[0] + d, s[1] + d, s[2]], r: [0, 0, -tilt], h: Z97, f: Z12 }),
  ])
}

/**
 * Definitive carnivore head (round 84 slimming): smooth skull,
 * forehead slab and ringed eyes — shared by the definitive
 * guepardo/lobo/chacal/raposa so the head is authored once.
 */
function headFine(x: number, y: number, s: Vec3, foreH: number) {
  return [
    ellipsoidFine({ p: [x, y, 0], s }),
    box({ p: [x + Z01, y + Z15, 0], s: [s[0] - Z07, Z07, s[2] - Z14], r: ROT_Z_10, h: foreH }),
    ...eyeFine(x + N85, y + Z07, s[2] * Z31),
  ]
}

/**
 * Definitive snout disc (round 81 slimming): ringed disc reaching
 * x=.5, mouth line and nostrils — shared by the definitive javali,
 * porco and porco-formigueiro so the disc is authored once. `y` is
 * the disc centre, `w` scales its height/width.
 */
function snoutDisc(y: number, w = 1) {
  return [
    box({ p: [Z455, y, 0], s: [Z05, Z28 * w, Z38 * w], h: Z8 }),
    box({ p: [Z475, y, 0], s: [Z05, Z24 * w, Z34 * w], h: Z72 }),
    box({ p: [Z45, y - Z08, 0], s: [Z1, N16, Z26 * w], h: Z5 }),
    ...both(side =>
      box({ p: [Z49, y + Z02, side * Z09 * w], s: [Z02, Z07 * w, Z07 * w], h: Z3 }),
    ),
  ]
}

/** V1 paw blocks with toe strip (round 80 slimming). */
function paws(fx: number, bx: number, w: number, h: number, toeH: number, toeW = Z04, dx = w / 2) {
  return [fx, bx].flatMap(x =>
    both(side => [
      box({ p: [x, -Z46, side * Z38], s: [w, Z08, Z24], h, f: 0 }),
      box({ p: [x + dx, -Z47, side * Z38], s: [toeW, Z06, Z18], h: toeH, f: 0 }),
    ]),
  )
}

/** Dorsal fur rows along the back (round 80 slimming). */
function backRows(xs: readonly number[], y: number, h = U11) {
  return xs.map(x =>
    box({ p: [x, y, 0], s: SIZE_8422, r: ROT_Z_12, h, f: Z6 }),
  )
}

/** Barrel flank muscles and skin folds (round 82 slimming): shared by
 *  the definitive porco/capivara so the secondary anatomy is authored
 *  once; outer faces reach z=+-.5. */
function barrelFlanks() {
  return both(side => [
    box({ p: [Z16, -Z06, side * Z42], s: [Z2, Z26, Z1], r: ROT_Z_14, h: Z97, f: Z3 }),
    box({ p: [-Z32, -Z04, side * Z42], s: [Z22, Z28, Z1], r: ROT_Z_NEG_14, h: Z97, f: Z3 }),
    box({ p: [Z22, Z1, side * Z44], s: [Z05, Z4, Z08], r: ROT_Z_18, h: Z88, f: Z55 }),
    box({ p: [Z12, Z06, side * Z45], s: [Z04, Z36, Z07], r: ROT_Z_14, h: Z92, f: Z5 }),
  ])
}

/** Whisker pads with two strands sweeping back (round 86 slimming):
 *  shared by the definitive castor (migrated, geometry identical),
 *  texugo, tatu and porco-espinho. */
function whiskerPads(x: number, y: number, z: number, h: number) {
  return both(side => [
    box({ p: [x, y, side * z], s: [Z12, Z22, Z16], h }),
    ...[Z04, -Z03].map(dy =>
      box({ p: [x + Z04, y + dy, side * (z + Z12)], s: [Z07, Z012, Z2], r: rotX(side, Z55), h: U142 }),
    ),
  ])
}

/** Long whiskers reaching z=+-.5 (round 103 slimming): shared by
 *  the definitive chinchila/porquinho-da-india (migrated, geometry
 *  identical) and rato; `y` is the upper whisker height. */
function longWhiskers(y: number) {
  return both(side => [
    box({ p: [Z42, y, side * Z4], s: [Z03, Z015, Z2], h: U15 }),
    box({ p: [Z42, y - Z09, side * Z39], s: [Z03, Z015, Z18], r: rotX(side, Z3), h: U15 }),
  ])
}

/** Dark belly/skirt band wrapping both flanks to z=+-.5 (round 86
 *  slimming): shared by the definitive texugo, tatu and
 *  porco-espinho. */
function flankBand(x: number, y: number, w: number, hgt: number, h: number, zo = Z43) {
  return both(side =>
    ellipsoidLow({ p: [x, y, side * zo], s: [w, hgt, Z14], h, f: Z35 }),
  )
}

/** Definitive muzzle/jaw (round 87 slimming): upper muzzle, lower
 *  jaw, chin, mouth line, nose and nostrils reaching x=.5 — shared
 *  by the definitive texugo (migrated, geometry identical), lebre
 *  and marmota. `y` is the muzzle centre, `w` its width. */
function jawFine(y: number, w: number, h: number, nose: number) {
  return [
    box({ p: [Z44, y, 0], s: [Z12, Z3, w], h }),
    box({ p: [Z43, y - Z18, 0], s: [Z12, Z1, w - Z08], h: h - Z12 }),
    box({ p: [Z45, y - Z25, 0], s: [Z08, Z05, w - Z18], h: h + Z08 }),
    box({ p: [Z47, y - Z11, 0], s: [Z05, N16, w - Z12], h: Z5 }),
    box({ p: [Z485, y + Z08, 0], s: [Z03, Z14, w - Z14], h: nose }),
    ...both(side =>
      box({ p: [Z49, y + Z1, side * Z06], s: SIZE_255, h: Z15 }),
    ),
  ]
}

/** Pale incisor pair under the mouth line (round 87 slimming):
 *  shared by the definitive lebre/marmota. */
function incisors(y: number) {
  return both(side =>
    box({ p: [Z485, y, side * N45], s: [Z03, Z1, Z07], h: U145 }),
  )
}

/** Toe grooves and claws on broad flat feet (round 87 slimming;
 *  round 97 generalised to the canguru hind feet and gorila knuckles,
 *  defaults keep the lebre/marmota geometry identical). `x` is the
 *  groove line at the foot front. */
function toeClaws(x: number, claw: number, y = -Z47, z = Z38) {
  return both(side =>
    TOE_OFFSETS_06.flatMap(dz => [
      box({ p: [x, y, side * z + dz], s: SIZE_03506035, h: Z5, f: 0 }),
      cone({
        p: [x + N35, y + 0.005, side * z + dz],
        s: [N35, claw, N35],
        r: ROT_TIP_X_20,
        h: U125,
        f: 0,
      }),
    ]),
  )
}

/** Round rodent ears with pale inner ear, rim and fold (round 105
 *  slimming): shared by the definitive gerbo (small) and camundongo
 *  (huge for the body); ear tops/rim reach y=.5. */
function rodentEars(x: number, y: number, z: number, s: Vec3, inner: number) {
  return both(side => [
    ellipsoidLow({ p: [x, y, side * z], s, h: Z74 }),
    box({ p: [x + Z04, y, side * (z + Z11)], s: [s[0] - Z08, s[1] - Z08, Z12], h: inner }),
    box({ p: [x - Z06, Z44, side * (z + Z05)], s: SIZE_061206, h: Z55 }),
    box({ p: [x + Z08, y - Z08, side * (z + Z11)], s: VEC39_22, h: Z6 }),
  ])
}

/** Definitive small-rodent legs (round 102 slimming): slim foreleg
 *  with wrist, paw and toe grooves/claws, plus a thigh/shin/ankle
 *  hind leg ending in a flat foot of length `foot` with toe
 *  grooves/claws — shared by the definitive chinchila (very long
 *  hind foot) and porquinho-da-india (short feet). Feet y=-.5,
 *  outer faces z=+-.5. */
function rodentLegs(fx: number, bx: number, foot: number, h: number) {
  const footCx = bx + foot / 2 - Z04
  return [
    ...both(side => [
      limbFine({ p: [fx, -Z32, side * Z36], s: [Z13, Z34, Z16], h, f: 0 }),
      box({ p: [fx + Z01, -Z42, side * Z37], s: [Z13, Z07, Z18], h: h - Z08, f: 0 }),
      box({ p: [fx + Z05, -Z46, side * Z37], s: [Z26, Z08, Z22], h: h - Z04, f: 0 }),
      ellipsoidLow({ p: [bx, -Z26, side * Z35], s: [Z32, Z42, Z28], h: h + Z1, f: Z08 }),
      limbFine({ p: [bx + Z04, -Z38, side * Z37], s: [Z14, Z22, Z16], r: ROT_Z_NEG_20, h, f: 0 }),
      box({ p: [bx + Z06, -Z44, side * Z38], s: [Z14, Z07, Z18], h: h - Z08, f: 0 }),
      box({ p: [footCx, -Z46, side * Z38], s: [foot, Z08, Z24], h: h - Z04, f: 0 }),
      box({ p: [footCx, -Z425, side * Z38], s: [foot - Z1, Z03, Z16], h: h + Z08, f: 0 }),
    ]),
    ...both(side =>
      TOE_OFFSETS_06.map(dz =>
        box({ p: [fx + Z14, -Z47, side * Z37 + dz], s: SIZE_03506035, h: Z5, f: 0 }),
      ),
    ),
    ...toeClaws(footCx + foot / 2 - Z07, Z06),
  ]
}

/** Knuckle-walking ape limbs (round 98 slimming): very long arms
 *  with shoulder, wrist, knuckle hand, thumb and curled fingers,
 *  plus short bent hind legs with long feet and a toe row — shared
 *  by the definitive gorila (migrated, geometry identical at
 *  dx=0/w=1/h=1/z=.41) and the slimmer chimpanze. Knuckles/feet
 *  y=-.5, outer faces z=+-.5. */
function apeLimbs(dx: number, w: number, h: number, z: number, claw = Z05) {
  return [
    ...both(side => [
      ellipsoidLow({ p: [Z18 + dx, Z02 + dx, side * (z - Z03)], s: [Z24 * w, Z36, Z24 * w], h: Z96 * h, f: Z2 }),
      limbFine({ p: [Z21 + dx, -Z14 + dx, side * (z - Z01)], s: [Z19 * w, Z52 + 2 * dx, Z19 * w], h: Z88 * h, f: Z1 }),
      box({ p: [Z25 + dx, -Z34, side * z], s: [Z14 * w, Z09, Z16 * w], h: Z78 * h, f: Z05 }),
      limbFine({ p: [Z29 + dx, -Z36, side * z], s: [Z16 * w, Z22, Z16 * w], r: ROT_Z_NEG_15, h: Z84 * h, f: Z02 }),
      box({ p: [Z35 + dx, -Z46, side * z], s: [Z26 - (1 - w) * Z1, Z08, Z18 * w], h: Z6 * h, f: 0 }),
      box({ p: [Z27 + dx, -Z43, side * (z - Z08)], s: [Z14 * w, Z06, Z08 * w], r: ROT_Z_30, h: Z72 * h, f: 0 }),
    ]),
    ...toeClaws(Z43 + dx, claw, -Z47, z),
    ...both(side => [
      ellipsoidLow({ p: [-Z33 + dx, -Z24, side * (z - Z05)], s: [Z26 * w, Z4, Z28 * w], h: Z94 * h, f: Z08 }),
      limbFine({ p: [-Z3 + dx, -Z36, side * (z - Z03)], s: [Z16 * w, Z22, Z18 * w], r: ROT_Z_20, h: Z86 * h, f: 0 }),
      box({ p: [-Z24 + dx, -Z46, side * (z - Z03)], s: [Z38 - (1 - w) * Z1, Z08, Z24 * w], h: Z66 * h, f: 0 }),
      ...toeRow(-Z03 + dx, side, z - Z03, TOES),
    ]),
  ]
}

/** Ground-quadruped primate legs (round 99 slimming): thigh, shin,
 *  wrist/ankle, long foot with toe grooves and claws — shared by
 *  the definitive babuino (migrated, geometry identical at
 *  fx=.2/bx=-.3/z=.4/w=1/h=.94/foot=.28) and the slimmer macaco
 *  and lemure, whose hind feet run longer (`hind`). Feet y=-.5,
 *  outer faces z=+-.5. */
function primateLegs(
  fx: number,
  bx: number,
  z: number,
  w: number,
  h: number,
  foot: number,
  hind = 0,
) {
  return both(side =>
    [fx, bx].flatMap((x, i) => {
      const fl = foot + i * hind
      return [
        ellipsoidLow({ p: [x, -Z26, side * (z - Z03)], s: [Z2 * w, Z34, Z24 * w], h, f: Z06 }),
        limb({ p: [x + Z01, -Z38, side * (z - Z01)], s: [Z13 * w, Z24, Z15 * w], h: h - Z1, f: 0 }),
        box({ p: [x + Z02, -Z44, side * z], s: [Z13 * w, Z07, Z18 * w], h: h - Z18, f: 0 }),
        box({ p: [x + Z04, -Z46, side * z], s: [fl, Z08, Z2 * w], h: h - Z26, f: 0 }),
        ...TOE_OFFSETS_06.flatMap(dz => [
          box({ p: [x + Z02 + fl / 2, -Z47, side * z + dz], s: SIZE_03506035, h: Z5, f: 0 }),
          cone({ p: [x + N55 + fl / 2, -Z465, side * z + dz], s: SIZE_03507035, r: ROT_TIP_X_20, h: U125, f: 0 }),
        ]),
      ]
    }),
  )
}

/** Small round ears with pale/dark inner ear (round 88 slimming):
 *  shared by the definitive mangusto (migrated, same parts), hirax
 *  and furao. */
function smallEars(x: number, y: number, z: number, h: number, inner: number) {
  return both(side => [
    ellipsoidLow({ p: [x, y, side * z], s: [Z13, Z17, Z09], h }),
    box({ p: [x + Z03, y, side * z], s: SIZE_595, h: inner }),
  ])
}

/** Bushy tail arched up behind in banded segments with strands and
 *  a dark tip at the top/rear faces (round 88 slimming): shared by
 *  the definitive mangusto (migrated, geometry identical) and
 *  furao; `h` is the base shade. */
function archedTail(h: number) {
  return [
    ellipsoidLow({ p: POS_NEG03820, s: VEC39_23, h, f: Z9 }),
    ellipsoidLow({ p: [-0.399, Z24, 0], s: [Z16, Z4, Z26], r: ROT_Z_35, h: h - Z05, f: Z95 }),
    cone({ p: [-Z38, Z375, 0], s: [Z14, Z28, Z18], r: ROT_Z_50, h: h - Z35 }),
    box({ p: VEC39_24, s: [Z1, Z05, Z28], r: ROT_Z_35, h: h + Z35, f: Z95 }),
    box({ p: [-Z43, Z3, 0], s: SIZE_8524, r: ROT_Z_50, h: h + Z35 }),
    ...[-Z08, 0, Z08].flatMap(z => [
      box({ p: [-Z44, Z08, z], s: SIZE_051405, r: ROT_Z_35, h: h - Z17, f: Z92 }),
      box({ p: [-Z445, Z26, z], s: [N45, Z13, N45], r: ROT_Z_50, h: h - Z23, f: Z95 }),
    ]),
  ]
}

/** Forepaws held at the chest: forearm, hand and digging claws
 *  (round 89 slimming): shared by the definitive marmota (migrated,
 *  same parts), suricato and esquilo. */
function chestPaws(x: number, y: number, z: number, claw: number) {
  return both(side => [
    box({ p: [x, y, side * z], s: [Z15, Z3, Z15], r: ROT_Z_28, h: Z9, f: Z6 }),
    box({ p: [x + Z06, y - Z16, side * z], s: VEC39_25, h: U105, f: Z65 }),
    ...OFFSETS_05.map(dz =>
      cone({
        p: [x + Z1, y - Z24, side * z + dz],
        s: [N35, claw, N35],
        r: [0, 0, 2 * Q - Z3],
        h: U13,
        f: Z65,
      }),
    ),
  ])
}

/** Grizzled flank strand row wrapping the body (round 89 slimming):
 *  shared by the definitive marmota/hirax (migrated, same parts) and
 *  suricato. */
function flankStrands(xs: readonly number[], y: number, z: number, s: Vec3, h: number) {
  return both(side =>
    xs.map(x =>
      box({ p: [x, y, side * z], s, r: [side * Z15, 0, Z18], h, f: Z5 }),
    ),
  )
}

/** Pointed snout with nose, nostrils, mouth line, jaw and chin
 *  reaching x=.5 (round 90 slimming): shared by the definitive
 *  toupeira (pink, widest) and ourico. `y` is the snout centre,
 *  `h` its shade, `nose` the nose shade and `d` its diameter. */
function pointedSnout(y: number, h: number, nose: number, d: number) {
  return [
    cone({ p: [Z42, y, 0], s: [d, Z16, d], r: ROT_TIP_X, h }),
    box({ p: [Z49, y, 0], s: VEC39_26, h: nose }),
    ...both(side =>
      box({ p: [Z49, y + Z04, side * Z04], s: SIZE_SLIT, h: Z18 }),
    ),
    box({ p: [Z45, y - Z09, 0], s: [Z08, N16, Z15], h: Z55 }),
    box({ p: [Z4, y - Z13, 0], s: [Z14, Z1, Z28], h: h - Z25 }),
    box({ p: [Z44, y - Z19, 0], s: [Z08, Z05, Z17], h: h - Z15 }),
  ]
}

/** Brow ridge over the eye (round 83 slimming): shared by the
 *  definitive capivara/iguana/varano/teiu/vombate/pangolim. */
function brow(x: number, y: number, z: number, w = Z08, h = U108) {
  return both(side => box({ p: [x, y, side * z], s: [w, N35, w + Z01], h }))
}

/** Flat tailless rump cap with fur rows (round 83 slimming): shared by
 *  the definitive capivara/vombate, closing the rear face x=-.5. */
function rumpCap(y: number) {
  return [
    box({ p: [-Z48, y, 0], s: VEC39_27, h: Z96, f: Z3 }),
    ...[Z18, Z02, -Z14].map(dy =>
      box({ p: [-Z475, y + dy, 0], s: [Z05, Z05, Z5], h: Z84, f: Z35 }),
    ),
  ]
}

/** Blunt square muzzle (round 83 slimming): forehead, muzzle, jaw,
 *  chin, mouth line, whisker pads, nostrils and pale incisors shared
 *  by the definitive capivara/vombate; muzzle reaches x=.5. */
function bluntMuzzle(y: number, w: number, foreDy = Z26) {
  return [
    ...both(side => [
      box({ p: [Z46, y - Z08, side * Z17], s: [Z06, Z14, Z1], h: U11 }),
      box({ p: [Z49, y + Z1, side * Z09], s: [Z02, Z06, Z06], h: Z28 }),
      box({ p: [Z485, y - Z2, side * N45], s: [Z03, Z09, Z07], h: U145 }),
    ]),
    box({ p: [Z34, y + foreDy, 0], s: [Z22, Z1, w - Z04], r: ROT_Z_08, h: U102 }),
    box({ p: [Z44, y, 0], s: [Z12, Z34, w], h: Z94 }),
    box({ p: [Z43, y - Z22, 0], s: [Z14, Z14, w - Z06], h: U106 }),
    box({ p: [Z44, y - Z32, 0], s: [Z1, Z06, w - Z18], h: U116 }),
    box({ p: [Z465, y - Z145, 0], s: [Z07, N16, w - Z12], h: Z52 }),
  ]
}

/** Hanging fringe strands across z (round 91 slimming): shared by the
 *  definitive gnu beard, ovelha chest wool and avestruz plume tips. */
function fringe(x: number, y: number, sy: number, h: number, tilt = 0) {
  return OFFSETS_12.map(z =>
    box({ p: [x, y, z], s: [Z08, sy, Z09], r: [0, 0, tilt], h, f: Z9 }),
  )
}

/** Three hair strands across z (tail tufts/beards; round 63 slimming). */
function strands(x: number, y: number, sx: number, sy: number, h: number, sz = Z03) {
  return [-N35, 0, N35].map(z => box({ p: [x, y, z], s: [sx, sy, sz], h }))
}

/** Vertical flank stripes on both sides (round 92 slimming): shared by
 *  the definitive gnu (migrated, geometry identical) and kudu. */
function flankStripes(xs: readonly number[], y: number, sy: number, h: number) {
  return both(side =>
    xs.map(x =>
      box({ p: [x, y, side * Z47], s: [Z03, sy, Z05], r: ROT_Z_10, h, f: Z45 }),
    ),
  )
}

/** Long thin tail with tuft strands at x=-.5 (round 92 slimming):
 *  shared by the definitive gnu (migrated, geometry identical) and kudu. */
function tailTuft(y: number, h: number, tuft: number) {
  return [
    box({ p: [-Z46, y, 0], s: [Z08, Z52, Z09], h, f: Z85 }),
    ellipsoidLow({ p: [-Z45, y - Z24, 0], s: [Z1, Z18, Z14], h: tuft, f: Z9 }),
    ...strands(-Z48, y - Z32, Z04, Z12, tuft - Z04, N28),
  ]
}

/** Herd muzzle/jaw/mouth/nostrils reaching x=.5 (round 92 slimming):
 *  shared by the definitive ovelha (migrated, geometry identical),
 *  kudu and cabra. `y` is the muzzle centre, `w` its width. */
function herdMuzzle(y: number, w: number, h: number) {
  return [
    box({ p: [Z46, y, 0], s: [Z08, Z16, w], h }),
    box({ p: [Z45, y - Z1, 0], s: [Z08, Z07, w - Z04], h: h + Z08, f: Z9 }),
    box({ p: [Z485, y - N55, 0], s: [Z03, Z014, w - Z08], h: Z3, f: Z9 }),
    ...both(side =>
      box({ p: [Z485, y, side * w * Z25], s: [Z03, Z05, Z05], h: Z25 }),
    ),
  ]
}

/** Large herd ears with a pale inner face (round 96 slimming): shared
 *  by the definitive gazela/kudu (migrated, geometry identical) and
 *  the orix, ibex and impala. `y` is the ear centre, `s` the outer
 *  size, `inner` the inner-face size. */
function herdEars(y: number, s: Vec3, tilt: number, h: number, inner: readonly number[]) {
  return both(side => [
    ellipsoidLow({ p: [Z3, y, side * Z38], s, r: [side * tilt, 0, 0], h }),
    box({
      p: [Z32, y, side * Z445],
      s: [inner[0], inner[1], Z08],
      r: [side * tilt, 0, 0],
      h: U13,
    }),
  ])
}

/** Lower-leg marking band on all four legs (round 96 slimming):
 *  shared by the definitive gazela (migrated, geometry identical),
 *  orix and ibex dark stockings and the impala pale fetlocks. */
function legBands(y: number, sy: number, h: number) {
  return XS_22NEG34.flatMap(x =>
    both(side => box({ p: [x, y, side * Z42], s: [Z12, sy, Z16], h, f: 0 })),
  )
}

/** Coronet band + foreleg chestnut over a single hoof (round 65 slimming). */
function hoofBands(
  sx = Z16,
  sz = Z15,
  dx = -Z06,
  y = -Z24,
  z = Z38,
  cs: readonly number[] = [Z04, Z09, Z05],
) {
  return [Z24, -Z33].flatMap(x =>
    both(side => [
      box({ p: [x + Z01, -Z42, side * Z42], s: [sx, Z03, sz], h: Z85, f: 0 }),
      ...(x > 0
        ? [box({ p: [x + dx, y, side * z], s: [cs[0], cs[1], cs[2]], h: Z62, f: 0 })]
        : []),
    ]),
  )
}

/**
 * Webbed feet for the definitive water birds (round 66 slimming): short
 * leg with ankle joint, webbing panel at y=-.5 out to z=+-.5, fanned
 * toes and (except the totipalmate cormorant) a back toe. Shared by
 * cisne/ganso/cormorao so the secondary anatomy is authored once.
 */
function webbedFeet(legX: number, panelX: number, shade: number, toeShade: number, toes = 3) {
  const angles = toes === 4 ? [-Z6, -Z2, Z2, Z6] : OFFSETS_45
  return both(side => [
    limbFine({ p: [legX, -Z37, side * Z15], s: SIZE_6266, h: shade - Z02, f: 0 }),
    box({ p: [legX, -Z44, side * Z15], s: SIZE_080608, h: shade - Z07, f: 0 }),
    box({ p: [panelX, -Z48, side * Z3], s: SIZE_280440, h: shade, f: 0 }),
    ...angles.map(a =>
      box({
        p: [panelX + Z06, -Z475, side * Z28 + a * Z16],
        s: SIZE_220507,
        r: [0, -a * Z7, 0],
        h: toeShade,
        f: 0,
      }),
    ),
    ...(toes === 4
      ? []
      : [box({ p: [panelX - Z12, -Z475, side * Z24], s: SIZE_120506, h: toeShade, f: 0 })]),
  ])
}

/**
 * Definitive bird helpers (round 67 slimming): breast feather rows,
 * layered folded wings and perching/ground feet shared by the
 * definitive arara/faisao/tucano so the secondary anatomy is authored
 * once. Wings and feet reach z=+-.5, feet y=-.5.
 */
function breastRows(x: number, y: number, w: number, h: number, tilt = Z2) {
  return [0, 1, 2].map(i =>
    box({ p: [x - i * Z04, y - i * Z12, 0], s: [Z09, Z09, w - i * Z04], r: [0, 0, tilt], h, f: Z55 }),
  )
}

function foldedWingsFine(y: number, sy: number, tilt: number, h: number, bar?: number, zo = 0) {
  return both(side => [
    ellipsoidFine({ p: [-Z15, y, side * (Z36 - zo)], s: [Z54, sy, Z24], r: [side * -Z12, 0, tilt], h, f: Z65 }),
    box({ p: [-Z26, y - sy / 2 + Z09, side * (0.424 - zo)], s: [Z38, sy * Z52, Z1], r: [side * -Z12, 0, tilt], h: h - Z06, f: Z65 }),
    ...TRIO.map(i =>
      box({
        p: [Z03 - i * Z15, y + sy / 2 - Z08 - i * (sy / 4), side * (Z44 - zo)],
        s: [Z15, Z1, Z08],
        r: [side * -Z12, 0, tilt],
        h: i === 1 && bar !== undefined ? bar : h + Z08,
        f: Z65,
      }),
    ),
    box({ p: [-Z36, y - sy / 2 - Z02, side * (Z28 - zo)], s: SIZE_220814, r: [0, side * Z15, tilt], h: h - Z1, f: Z75 }),
  ])
}

/** Zygodactyl perching feet: two toes forward, two back, with claws. */
function zygodactylFeet(x: number, h: number) {
  return both(side => [
    limbFine({ p: [x, -Z39, side * Z14], s: VEC39_28, h, f: 0 }),
    box({ p: [x, -Z46, side * Z16], s: SIZE_090709, h: h - Z06, f: 0 }),
    box({ p: [x + Z04, -Z48, side * Z3], s: SIZE_280440, h, f: 0 }),
    ...[-Z35, Z35].flatMap(a => [
      box({ p: [x + Z1, -Z475, side * Z27 + a * Z14], s: SIZE_200507, r: [0, -a * Z6, 0], h: h - Z04, f: 0 }),
      cone({ p: [x + Z23, -Z47, side * Z27 + a * Z19], s: SIZE_041004, r: [0, -a * Z6, -Q], h: Z42, f: 0 }),
      box({ p: [x - Z06, -Z475, side * Z27 + a * Z14], s: VEC39_29, r: [0, a * Z6, 0], h: h - Z04, f: 0 }),
      cone({ p: [x - Z18, -Z47, side * Z27 + a * Z19], s: SIZE_041004, r: [0, a * Z6, Q], h: Z42, f: 0 }),
    ]),
  ])
}

/** Ground-bird feet: three toes forward, one back, rear spur (the
 *  spur-less talon of the definitive falcon/raven, round 69, reuses it). */
function groundFeetFine(x: number, h: number, spur = true) {
  return both(side => [
    limbFine({ p: [x, -Z38, side * Z15], s: SIZE_7247, h, f: 0 }),
    ...(spur
      ? [
          ...[-Z42, -Z34].map(y =>
            box({ p: [x, y, side * Z15], s: SIZE_08503085, h: h - Z1, f: 0 }),
          ),
          cone({ p: [x - Z07, -Z42, side * Z15], s: SIZE_35135, r: [0, 0, Q + Z3], h: Z5, f: 0 }),
        ]
      : [box({ p: [x, -Z46, side * Z15], s: SIZE_090709, h: h - Z08, f: 0 })]),
    box({ p: [x + Z06, -Z48, side * Z3], s: SIZE_280440, h, f: 0 }),
    ...VEC39_30.flatMap(a => [
      box({ p: [x + Z12, -Z475, side * Z28 + a * Z15], s: SIZE_200507, r: [0, -a * Z65, 0], h: h - Z04, f: 0 }),
      cone({ p: [x + Z25, -Z47, side * Z28 + a * Z2], s: SIZE_041004, r: [0, -a * Z65, -Q], h: Z45, f: 0 }),
    ]),
    box({ p: [x - Z08, -Z475, side * Z24], s: [Z13, Z05, Z06], h: h - Z04, f: 0 }),
    cone({ p: [x - Z16, -Z47, side * Z24], s: SIZE_03508035, r: ROT_TIP_NEG_X, h: Z45, f: 0 }),
  ])
}

/** Three forward toes with claws at y=-.5, outer toe to z=+-.5
 *  (round 93 slimming): shared by the definitive ema (migrated,
 *  geometry identical), grou and casuar; `dagger` lengthens the
 *  inner-toe claw (the cassowary's dagger). */
function threeToes(shade: number, claw = Z5, dagger = Z05) {
  return both(side => [
    box({ p: [Z12, -Z48, side * Z25], s: [Z32, Z04, Z16], h: shade, f: 0 }),
    box({ p: [Z08, -Z48, side * Z42], s: [Z26, Z04, Z16], h: shade, f: 0 }),
    box({ p: [Z1, -Z48, side * Z1], s: [Z28, Z04, Z12], h: shade, f: 0 }),
    box({ p: [Z18, -Z465, side * Z25], s: [Z14, N28, Z13], h: shade - Z08, f: 0 }),
    cone({ p: [Z31, -Z475, side * Z25], s: [N45, Z06, N45], r: ROT_TIP_X, h: claw, f: 0 }),
    cone({ p: [Z24, -Z475, side * Z42], s: SIZE_040504, r: ROT_TIP_X, h: claw, f: 0 }),
    cone({
      p: [Z245 + dagger / 2, -Z475, side * Z1],
      s: [Z04, dagger, Z04],
      r: ROT_TIP_X,
      h: claw,
      f: 0,
    }),
  ])
}

/** Neck feather-scale rows into the head (round 70 slimming): shared
 *  by the definitive falcon/cockatoo/raven and parrot/turaco/jackdaw. */
function neckRows(x: number, y: number, dx: number, w: number, h: number, tilt: number) {
  return [0, 1, 2].map(i =>
    box({ p: [x - i * dx, y + i * Z09, 0], s: [N35, N65, w], r: [0, 0, tilt], h, f: Z88 }),
  )
}

/** Short squared tail in layered feathers with pale undertail coverts
 *  (round 70 slimming): shared by cockatoo/parrot/jackdaw, tip x=-.5. */
function squaredTail(x: number, y: number, h: number, tilt: number) {
  return [
    box({ p: [x, y, 0], s: [Z22, Z08, Z34], r: [0, 0, tilt], h, f: Z9 }),
    ...[-Z12, -Z04, Z04, Z12].map(z =>
      box({ p: [x - Z07, y - Z08, z], s: [Z12, Z06, N75], r: [0, -z * Z4, tilt - Z15], h: h - Z04, f: Z9 }),
    ),
    ellipsoidLow({ p: [x + Z06, y - Z07, 0], s: VEC39_31, h: h + Z36, f: Z8 }),
  ]
}

/** Forked tail in layered feathers with pale undertail coverts
 *  (round 76 slimming): shared by the definitive finch/canary/
 *  goldfinch, lobe tips reaching x=-.5; `edge` shades the outer
 *  edges/tip spots and `spread` widens the fork (canary deepest). */
function forkedTailFine(h: number, edge: number, spread = 0, drop = 0) {
  return [
    box({ p: VEC39_32, s: SIZE_165528, r: ROT_Z_22, h, f: Z85 }),
    ...both(side => [
      box({ p: [-0.392, -0.205 - drop, side * (Z115 + spread)], s: [Z18, N45, Z12], r: [0, side * Z2, Z22], h: h - Z04, f: Z88 }),
      box({ p: [-Z465, -Z24 - drop, side * (0.175 + spread)], s: [Z07, Z04, Z08], h: edge, f: Z9 }),
      box({ p: [-Z4, -Z185, side * (Z14 + spread)], s: [Z07, Z02, Z05], r: [0, side * Z2, Z22], h: edge, f: Z88 }),
    ]),
    ellipsoidLow({ p: [-Z28, -Z23, 0], s: VEC39_33, h: h + Z55, f: Z8 }),
  ]
}

/** Shared definitive passerine body/breast rows and feathered thighs
 *  with perching feet (round 76 slimming): finch/canary/goldfinch
 *  author only their shades and tilt, geometry identical per bird. */
function passerineBody(
  breast: number, back: number, belly: number, tilt: number, rows: number,
  sx = 1, sy = 1, sz = 1,
) {
  return [
    ellipsoidFine({ p: [-Z06, -Z12, 0], s: [Z6 * sx, Z52 * sy, Z62 * sz], r: [0, 0, tilt], f: Z35 }),
    ellipsoidFine({ p: VEC39_35, s: [Z38 * sx, Z52 * sy, Z54 * sz], h: breast, f: Z5 }),
    ellipsoid({ p: [-Z14, Z06, 0], s: [Z46 * sx, Z3 * sy, Z58 * sz], r: [0, 0, tilt], h: back, f: Z45 }),
    ellipsoid({ p: POS_NEG04N30, s: [Z46 * sx, Z24 * sy, Z52 * sz], h: belly, f: Z3 }),
    ...breastRows(Z24, -Z14, Z34, rows, Z15),
  ]
}

function passerineFeet(thigh: number, foot: number) {
  return [
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z31, side * Z17], s: SIZE_THIGH, h: thigh, f: Z15 }),
    ),
    ...groundFeetFine(Z03, foot, false),
  ]
}

/** Flank scale rows in two staggered bands (round 82 slimming):
 *  shared by the definitive crocodiliano/iguana/varano. */
function scaleRows(xs: readonly number[], y: number, z: number, h: number) {
  return both(side =>
    xs.flatMap(x => [
      box({ p: [x, y, side * z], s: [Z1, Z16, Z08], h, f: Z4 }),
      box({ p: [x + Z05, y - Z16, side * z], s: [Z1, Z14, Z08], h: h + Z08, f: Z35 }),
    ]),
  )
}

/** Modelled dark blotches on stacked snake coils (round 98
 *  slimming): shared by the definitive piton and the jiboia
 *  (migrated, geometry identical). */
function coilBlotches(spots: readonly (readonly number[])[], s: Vec3, h: number, f = Z5) {
  return spots.map(([x, y, z]) => ellipsoidLow({ p: [x, y, z], s, h, f }))
}

/** Definitive splayed lizard legs (round 82): thigh muscle, shin,
 *  ankle, foot panel to z=+-.5/y=-.5 and four long toes with claws,
 *  shared by the definitive iguana/varano/teiu. */
function lizardLegsFine(fx: number, bx: number, h: number) {
  return both(side =>
    [fx, bx].flatMap(x => [
      ellipsoidLow({ p: [x, -Z3, side * Z35], s: VEC39_36, h: h + Z04, f: Z05 }),
      box({ p: [x + Z03, -Z42, side * Z4], s: [Z16, Z16, Z18], h, f: 0 }),
      box({ p: [x + Z05, -Z465, side * Z4], s: VEC39_37, h: h - Z04, f: 0 }),
      box({ p: [x + Z07, -Z48, side * Z4], s: [Z3, Z04, Z2], h: h + Z06, f: 0 }),
      ...XS_06020206.flatMap(dz => [
        box({ p: [x + Z16, -Z475, side * Z4 + dz], s: [Z12, Z05, Z04], h: h + Z02, f: 0 }),
        cone({ p: [x + Z24, -Z475, side * Z4 + dz], s: SIZE_03508035, r: ROT_TIP_X, h: Z45, f: 0 }),
      ]),
    ]),
  )
}

/** Forked tongue prongs reaching the front face (round 82 slimming):
 *  shared by the definitive varano/teiu. */
function forkedTongue(y: number, sx: number, sy: number) {
  return [
    box({ p: [Z46, y, 0], s: [Z06, Z04, Z08], h: Z4 }),
    ...both(side =>
      box({ p: [Z47, y, side * Z06], s: [sx, sy, sy], r: [0, side * -Z35, 0], h: Z35 }),
    ),
  ]
}

/** Definitive lizard tail/head (round 82 slimming): banded compressed
 *  tail segments with dorsal spines to x=-.5, and snout/mouth/jaw
 *  boxes to x=.5, shared by the definitive iguana/varano/teiu. */
function lizardTail(y: number, h: number, spines = true) {
  return [
    box({ p: [-Z29, y, 0], s: [Z23, Z31, Z35], h, f: Z8 }),
    box({ p: [-Z39, y - Z02, 0], s: [Z17, Z25, Z27], h: h + Z12, f: Z9 }),
    box({ p: [-Z46, y - Z04, 0], s: [Z08, Z17, Z19], h: h - Z08 }),
    box({ p: [-Z34, y - Z01, 0], s: [Z04, Z31, Z33], h: h - Z18, f: Z85 }),
    box({ p: [-Z43, y - Z03, 0], s: [Z04, Z24, Z25], h: h - Z18, f: Z9 }),
    ...(spines
      ? [-Z27, -Z35, -Z43].map(x =>
          cone({ p: [x, y + Z18, 0], s: [Z07, Z19, Z05], h: Z7, f: Z85 }),
        )
      : []),
  ]
}

function lizardSnout(y: number, w: number) {
  return [
    box({ p: [Z452, y, 0], s: [0.096, Z21, w], h: Z94 }),
    box({ p: [Z44, y - Z14, 0], s: [Z12, Z1, w - Z02], h: U108 }),
    box({ p: [Z46, y - Z08, 0], s: [Z08, N16, w - Z06], h: Z5 }),
  ]
}

/** Definitive wader body (round 95 slimming): smooth masses, layered
 *  folded wings, flank/back feather rows and breast rows shared by
 *  the definitive grou (migrated, same masses) and the new
 *  cegonha/flamingo; shades carry the species read. */
function waderBody(
  wing: number,
  bar: number,
  flank: number,
  back: number,
  breast: number,
  lift = 0,
  w = 1,
) {
  return [
    ellipsoidFine({ p: [-Z08, Z08 + lift, 0], s: [Z62, Z4, Z62 * w], f: Z35 }),
    ellipsoidFine({ p: [Z14, Z06 + lift, 0], s: [Z34, Z42, Z54 * w], h: U104, f: Z45 }),
    ellipsoid({ p: [-Z06, -Z08 + lift, 0], s: [Z54, Z24, Z54 * w], h: U108, f: Z3 }),
    ellipsoidLow({ p: [-Z34, Z14 + lift, 0], s: [Z28, Z3, Z5 * w], h: Z94, f: Z4 }),
    ...foldedWingsFine(Z08 + lift, Z32, Z12, wing, bar),
    ...flankStrands(XS_30160212, -Z14 + lift, Z44, VEC39_38, flank),
    ...backRows([-Z26, -Z12, Z02, Z16], Z28 + lift, back),
    ...breastRows(Z26, -Z04 + lift, Z34, breast, Z15),
  ]
}

/** Definitive stilt legs (round 95 slimming): feathered thighs, long
 *  bare segments, marked ankle, scale rings and splayed three-toed
 *  feet to z=+-.5/y=-.5, shared by the definitive garca (migrated),
 *  cegonha (separate toes) and flamingo (webbed panel, `web`). */
function stiltLegs(thigh: number, leg: number, web?: number) {
  return both(side => [
    ellipsoidLow({ p: [0, -Z1, side * Z17], s: [Z27, Z26, Z24], h: thigh, f: Z2 }),
    limbFine({ p: [Z01, -Z3, side * Z14], s: VEC39_39, h: leg, f: 0 }),
    box({ p: [Z01, -Z34, side * Z14], s: SIZE_090709, h: leg - Z08, f: 0 }),
    limbFine({ p: [Z01, -Z445, side * Z14], s: SIZE_04511045, h: leg, f: 0 }),
    ...VEC39_40.map(y =>
      box({ p: [N35, y, side * Z14], s: SIZE_3365, h: leg - Z08, f: 0 }),
    ),
    box({ p: [Z08, -Z48, side * Z3], s: [Z3, Z04, Z4], h: web ?? leg, f: 0 }),
    ...[-Z55, 0, Z55].flatMap(a => [
      box({
        p: [Z15, -Z475, side * Z28 + a * Z16],
        s: [Z24, N45, Z06],
        r: [0, -a * Z65, 0],
        h: web ?? leg - Z06,
        f: 0,
      }),
      cone({
        p: [Z29, -Z47, side * Z28 + a * Z22],
        s: SIZE_03509035,
        r: [0, -a * Z65, -Q],
        h: leg - Z2,
        f: 0,
      }),
    ]),
    box({ p: [-Z06, -Z475, side * Z24], s: SIZE_16456, h: leg - Z06, f: 0 }),
    cone({ p: [-Z16, -Z47, side * Z24], s: SIZE_383, r: ROT_TIP_NEG_X, h: leg - Z2, f: 0 }),
  ])
}

function ocapi(): BufferGeometry[] {
  // Definitive model (round 97): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, muzzle x=.5, tail x=-.5,
  // striped legs/ears z=+-.5 and hooves y=-.5. Dark velvet body over
  // pale striped rump and stockings, huge ears and a pale face; no
  // ossicones, so the silhouette makes no sex claim.
  return [
    ellipsoidFine({ p: POS_NEG12P02, s: [Z62, Z56, Z5], f: Z35 }),
    ellipsoidFine({ p: [Z08, Z1, 0], s: [Z38, Z54, Z52], h: Z98, f: Z42 }),
    ellipsoidFine({ p: [-Z36, Z03, 0], s: [Z28, Z54, Z6], h: U106, f: Z3 }),
    ellipsoidLow({ p: VEC39_41, s: [Z56, Z28, Z58], h: Z92, f: Z3 }),
    ...backRows(XS_NEG2814012, Z29, Z9),
    ...muscles(Z14, -Z32, -Z04, Z38, [Z2, Z38, Z16], Z14),
    // pale rump panel with dark bands and pale leg stripes over the
    // dark stockings: the okapi read, deliberately oversized
    ...both(side => [
      ellipsoidLow({ p: [-Z36, Z02, side * Z42], s: [Z28, Z44, Z16], h: 1.72, f: Z4 }),
      ...[-Z45, -Z38, -Z31, -Z24].map(x =>
        box({ p: [x, Z02, side * Z46], s: [N35, Z36, Z07], r: ROT_Z_12, h: Z5, f: Z4 }),
      ),
      ...[Z14, -Z34].flatMap(x =>
        [-Z24, -Z32, -Z4].map(y =>
          box({ p: [x, y, side * Z42], s: [Z115, Z038, Z16], h: U158, f: 0 }),
        ),
      ),
    ]),
    // moderate giraffid neck with throat patch and skin-fold rows
    limbFine({ p: [Z24, Z22, 0], s: [Z17, Z46, Z22], r: ROT_Z_NEG_42, f: Z85 }),
    box({ p: VEC39_42, s: [Z09, Z28, Z17], r: ROT_Z_NEG_30, h: U118, f: Z85 }),
    ...neckRows(Z27, Z16, -Z03, Z19, Z86, -Z42),
    // pale narrow face: forehead slab, pale cheeks, ringed eyes,
    // dark muzzle at x=.5
    ellipsoidFine({ p: VEC39_43, s: [Z2, Z26, Z2], h: U142 }),
    box({ p: [Z35, Z465, 0], s: VEC39_44, h: U11 }),
    ...both(side =>
      box({ p: [Z41, Z29, side * Z14], s: [Z1, Z13, Z05], h: U15 }),
    ),
    ...eyeFine(Z43, Z4, Z14),
    ...brow(Z42, Z455, Z145, Z07, Z95),
    ...herdMuzzle(Z28, Z2, Z52),
    // huge ears with pale inner face, tips at y=.5/z=+-.5
    ...herdEars(Z38, [Z15, Z18, Z18], Z3, Z82, [Z08, Z08]),
    // thin tail with dark tuft strands at the rear face
    ...tailTuft(-Z1, Z72, Z42),
    // slim definitive herd legs and cloven hooves at y=-.5
    ...herdLegsFine(Z14, -Z34, -Z16, Z11),
  ]
}

/** Definitive turtle scutes (round 101 slimming): raised vertebral /
 *  costal scute masses with an optional pale centre, shared by the
 *  definitive jabuti (high dome) and tartaruga-semiaquatica (flat
 *  shell). Rows are [x, y, z] centres on the shell surface. */
function shellScutes(
  rows: readonly (readonly number[])[],
  s: Vec3,
  h: number,
  centre = 0,
) {
  return rows.flatMap(([x, y, z]) => [
    ellipsoidLow({ p: [x, y, z], s, h, f: Z45 }),
    ...(centre
      ? [box({ p: [x, y + s[1] / 2 - Z02, z], s: [s[0] * Z45, Z05, s[2] * Z45], h: centre, f: Z45 })]
      : []),
  ])
}

/** Definitive turtle legs (round 101 slimming): thigh, column shin,
 *  scale rows and a foot with toes/claws, shared by the definitive
 *  jabuti (column legs, three pale-nailed toes) and the
 *  tartaruga-semiaquatica (`web`: splayed panel, four webbed toes
 *  with dark claws). Feet y=-.5, outer faces z=+-.5. */
function turtleLegs(fx: number, web = false) {
  return both(side =>
    [fx, -Z34].flatMap(x => [
      box({ p: [x, -Z3, side * Z34], s: [Z22, Z24, Z24], h: Z8, f: Z05 }),
      limbFine({ p: [x, -Z4, side * Z37], s: SIZE_202020, h: Z72, f: 0 }),
      ...[-Z34, -Z42].map(y =>
        box({ p: [x + Z02, y, side * Z46], s: [Z14, Z05, Z08], h: Z6, f: 0 }),
      ),
      box({
        p: [x + (web ? Z04 : Z02), -Z465, side * Z38],
        s: [web ? Z34 : Z24, Z07, Z24],
        h: Z78,
        f: 0,
      }),
      ...(web ? [-Z09, -Z03, Z03, Z09] : OFFSETS_07).flatMap(dz => [
        box({
          p: [x + (web ? Z2 : Z15), -Z475, side * Z38 + dz],
          s: [Z1, Z05, N45],
          h: Z84,
          f: 0,
        }),
        cone({
          p: [x + (web ? Z26 : Z21), -Z475, side * Z38 + dz],
          s: SIZE_040804,
          r: ROT_TIP_X,
          h: web ? Z5 : U13,
          f: 0,
        }),
      ]),
    ]),
  )
}

/** Definitive turtle neck/head (round 101 slimming): folded neck,
 *  blunt head, brow/ringed eyes, horny beak, nostrils and jaw,
 *  shared by the definitive jabuti (short neck, low head) and the
 *  tartaruga-semiaquatica (long raised neck with a pale side stripe,
 *  `stripe`). Beak reaches x=.5. */
function turtleHead(y: number, neck: number, stripe = false) {
  return [
    box({ p: [Z3, y - neck / 2, 0], s: [Z16, neck + Z24, Z24], r: ROT_Z_NEG_35, f: Z88 }),
    ...[0, 1].map(i =>
      box({
        p: [Z27 + i * Z05, y - neck + i * (neck / 2), 0],
        s: [Z2, N45, Z27],
        r: ROT_Z_NEG_35,
        h: Z78,
        f: Z88,
      }),
    ),
    ...(stripe
      ? both(side =>
          box({ p: [Z34, y - neck / 2, side * Z13], s: [Z06, neck + Z1, Z04], r: ROT_Z_NEG_35, h: U16, f: Z9 }),
        )
      : []),
    ellipsoid({ p: [Z42, y, 0], s: [Z16, Z24, Z28] }),
    box({ p: [Z4, y + Z11, 0], s: [Z14, Z04, Z22], h: Z92 }),
    ...eyeFine(Z45, y + Z05, Z13),
    ...brow(Z44, y + Z11, Z135, Z06, Z7),
    box({ p: [Z475, y - Z02, 0], s: [Z05, Z11, Z19], h: Z62 }),
    box({ p: [Z46, y - Z1, 0], s: [Z08, Z06, Z16], h: U112 }),
    box({ p: [Z475, y - N55, 0], s: [Z05, N16, Z15], h: Z42 }),
    ...both(side =>
      box({ p: [Z49, y + Z02, side * Z05], s: SIZE_02035035, h: Z2 }),
    ),
  ]
}

function jabuti(): BufferGeometry[] {
  // Definitive model (round 101): smoother masses and secondary
  // anatomy inside the same envelope — high domed carapace with
  // rim z=+-.5, crown y=.5, beak x=.5, tail x=-.5 and column feet
  // y=-.5. Raised scutes with pale centres and column legs are the
  // tortoise read against the flat-shelled tartaruga-semiaquatica.
  return [
    ellipsoid({ p: [-Z05, -Z34, 0], s: [Z88, Z3, Z96], h: Z85, f: Z25 }),
    box({ p: VEC39_45, s: VEC39_46, h: U125, f: Z2 }),
    // plastron seams under the pale underside
    ...[-Z32, -Z08, Z16].map(x =>
      box({ p: [x, -Z49, 0], s: [Z03, Z02, Z62], h: Z72, f: Z2 }),
    ),
    box({ p: [-Z05, -Z49, 0], s: [Z7, Z02, Z03], h: Z72, f: Z2 }),
    ellipsoidFine({ p: [-Z07, 0.0, 0], s: [Z6, Z64, Z88], h: Z95, f: Z35 }),
    ellipsoidLow({ p: [-Z07, Z3, 0], s: [Z38, Z4, Z56], h: U102, f: Z45 }),
    // raised vertebral scutes with pale centres along the crown
    ...shellScutes(
      [[-Z36, Z19, 0], [-Z2, Z25, 0], [-Z04, Z27, 0], [Z12, Z23, 0], [Z26, Z13, 0]],
      [Z17, Z16, Z42],
      Z55,
      U16,
    ),
    // costal scutes below them on both flanks
    ...shellScutes(
      [-Z3, -Z06, Z16].flatMap(x => both(side => [[x, Z02, side * Z36]])),
      SIZE_202020,
      Z78,
    ),
    // transverse grooves across the dome between the scute rows
    ...[-Z28, -Z12, Z04, Z19].map(x =>
      box({ p: [x, Z16, 0], s: [Z03, Z38, Z62], h: Z6, f: Z45 }),
    ),
    // segmented marginal scutes around the rim, out to z=+-.5
    ...[-Z38, -Z19, 0, Z19, Z34].flatMap(x =>
      both(side =>
        box({ p: [x, -Z22, side * Z4], s: [Z15, Z22, Z2], h: Z7, f: Z35 }),
      ),
    ),
    // short folded neck, blunt head and horny beak at x=.5
    ...turtleHead(-Z16, Z08),
    cone({ p: VEC39_47, s: VEC39_48, r: ROT_TIP_NEG_X, h: Z8, f: Z8 }),
    // columnar legs with scale rows, toes and pale nails
    ...turtleLegs(Z22),
  ]
}

function canguru(): BufferGeometry[] {
  // Definitive model (round 97): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, muzzle/hind toes x=.5,
  // tail x=-.5, thighs z=+-.5 and feet/tail tip y=-.5. Upright red
  // kangaroo: pouch, tiny forearms, massive thighs, long hind feet
  // and a thick tail tripod.
  return [
    ellipsoidFine({ p: VEC39_49, s: [Z48, Z82, Z5], r: ROT_Z_NEG_20, f: Z38 }),
    ellipsoidFine({ p: [-Z17, -Z2, 0], s: [Z48, Z54, Z84], h: Z98, f: Z32 }),
    ellipsoid({ p: [Z12, Z26, 0], s: [Z36, Z42, Z42], h: U112, f: Z48 }),
    ellipsoid({ p: [Z06, -Z1, 0], s: [Z36, Z5, Z4], h: U122, f: Z42 }),
    ...backRows(XS_NEG241200, Z4, Z92),
    ...flankStrands([-Z18, -Z04, Z1], Z08, Z3, VEC39_51, Z94),
    // pouch: pale panel, raised rim and dark opening slit
    ellipsoidLow({ p: VEC39_52, s: [Z2, Z4, Z32], h: U134, f: Z55 }),
    box({ p: [Z25, -Z02, 0], s: [Z06, Z07, Z3], r: ROT_Z_NEG_20, h: Z78, f: Z6 }),
    box({ p: [Z26, -Z08, 0], s: [Z04, Z16, Z2], r: ROT_Z_NEG_20, h: Z55, f: Z6 }),
    // tiny forearms held at the chest, with fingers and claws
    ...chestPaws(Z19, Z08, Z23, Z07),
    // narrow head: forehead slab, pale cheeks, ringed eyes, muzzle
    // with nostrils and mouth line at x=.5
    ellipsoidFine({ p: [Z3, Z37, 0], s: [Z28, Z24, Z24], h: U104 }),
    box({ p: [Z22, Z44, 0], s: [Z18, Z04, Z22], h: Z96 }),
    ...both(side => [
      box({ p: [Z33, Z3, side * Z13], s: SIZE_121005, h: U126 }),
      box({ p: [Z485, Z335, side * N45], s: SIZE_03045045, h: Z22 }),
    ]),
    ...eyeFine(Z34, Z39, Z135),
    ...brow(Z33, Z435, Z14, Z07, Z9),
    box({ p: [Z43, Z31, 0], s: [Z14, Z15, Z19], h: U112 }),
    box({ p: [Z44, Z21, 0], s: VEC39_37, h: U12 }),
    box({ p: [Z475, Z255, 0], s: [Z05, N16, Z13], h: Z5 }),
    box({ p: [Z49, Z335, 0], s: VEC39_26, h: Z35 }),
    // very long ears with pale inner face, tips at y=.5
    ...both(side => [
      ellipsoidLow({ p: [Z18, Z42, side * Z15], s: SIZE_111609, r: [side * Z12, 0, -Z12], h: Z88 }),
      box({ p: [Z2, Z42, side * Z17], s: [Z05, Z11, Z04], r: [side * Z12, 0, -Z12], h: U145 }),
      cone({ p: [Z16, Z46, side * Z16], s: [Z06, Z07, Z05], r: [side * Z15, 0, -Z15], h: Z8 }),
    ]),
    // massive thighs, jointed shins and very long hind feet with
    // toe grooves and claws at y=-.5/z=+-.5
    ...both(side => [
      ellipsoidFine({ p: [-Z15, -Z24, side * Z33], s: [Z5, Z52, Z34], h: Z96, f: Z18 }),
      box({ p: [-Z15, -Z3, side * Z44], s: [Z26, Z26, Z12], h: Z94, f: Z18 }),
      limbFine({ p: [Z03, -Z33, side * Z33], s: [Z12, Z26, Z15], r: ROT_Z_NEG_45, h: Z88, f: Z05 }),
      box({ p: [Z05, -Z43, side * Z32], s: [Z12, Z08, Z16], h: Z8, f: 0 }),
      box({ p: [Z17, -Z46, side * Z3], s: [Z66, Z08, Z24], h: Z84, f: 0 }),
      box({ p: [Z2, -Z425, side * Z3], s: [Z5, Z03, Z14], h: Z96, f: 0 }),
    ]),
    ...toeClaws(Z42, Z07, -Z47, Z3),
    // thick segmented tail tapering to the tripod tip at x=-.5/y=-.5
    ellipsoidLow({ p: VEC39_53, s: [Z32, Z24, Z26], r: ROT_Z_25, h: Z9, f: Z55 }),
    box({ p: [-Z4, -Z42, 0], s: [Z16, Z13, Z2], r: ROT_Z_15, h: Z84, f: Z6 }),
    box({ p: [-Z48, -Z47, 0], s: VEC39_54, h: Z66, f: Z65 }),
    ...[[-Z36, -Z36], [-Z42, -Z4]].map(([x, y]) =>
      box({ p: [x, y, 0], s: [Z04, Z12, Z17], r: ROT_Z_22, h: Z72, f: Z6 }),
    ),
  ]
}

function morcego(): BufferGeometry[] {
  // Definitive model (round 103): smoother masses and secondary
  // anatomy inside the same envelope — erect perched body with pale
  // belly and chest fur rows, brow ridges and ringed frontal eyes,
  // nose-leaf panel with ridge, nostrils, jaw, mouth line and small
  // teeth, large ears with pale inner ear, tragus and rim, folded
  // wings in layered membranes with panels, finger struts, arm bone
  // and thumb claws, tail membrane with folds and tail tip, short
  // legs and gripping feet with toes and claws. No feathers or beak.
  return [
    ellipsoidFine({ p: POS_NEG04N0600, s: [Z52, Z8, Z54], f: Z4 }),
    ellipsoidFine({ p: [Z05, -Z18, 0], s: [Z4, Z54, Z44], h: U112, f: Z45 }),
    ellipsoid({ p: [Z08, Z12, 0], s: SIZE_363646, h: U105, f: Z5 }),
    ...[Z14, 0.0, -Z14].map(y =>
      box({ p: [Z24, y, 0], s: [Z05, Z05, Z3], h: Z9, f: Z55 }),
    ),
    ...both(side => [
      ellipsoidLow({ p: [Z08, Z16, side * Z3], s: [Z3, Z34, Z24], h: Z95, f: Z45 }),
      limbFine({ p: [Z12, -Z08, side * Z42], s: [Z1, Z5, Z12], r: ROT_Z_10, h: Z66, f: Z65 }),
    ]),
    // head with nose-leaf, ears and small teeth
    ellipsoidFine({ p: [Z16, Z32, 0], s: [Z38, Z34, Z4] }),
    box({ p: [Z16, Z46, 0], s: [Z22, Z06, Z3], h: Z95 }),
    ...eyeFine(Z3, Z36, Z17),
    ...brow(Z29, Z43, Z18),
    ...cheekStrands(Z08, Z18, Z24, Z92),
    cone({ p: [Z39, Z36, 0], s: VEC39_55, r: ROT_TIP_X, h: U12 }),
    box({ p: VEC39_56, s: [Z06, Z2, Z14], h: U13 }),
    box({ p: [Z48, Z36, 0], s: [Z04, Z16, Z04], h: Z7 }),
    box({ p: VEC39_57, s: [Z16, Z18, Z26], h: Z95 }),
    box({ p: [Z38, Z08, 0], s: [Z14, Z08, Z2], h: U108 }),
    box({ p: [Z46, Z14, 0], s: [Z06, N16, Z18], h: Z45 }),
    ...both(side => [
      box({ p: [Z47, Z26, side * Z05], s: SIZE_CUBE_04, h: Z2 }),
      cone({ p: [Z45, Z08, side * Z06], s: SIZE_040804, r: ROT_TIP_DOWN, h: U145 }),
      ellipsoidLow({ p: [Z06, Z4, side * Z2], s: VEC39_58, h: Z72 }),
      box({ p: [Z1, Z4, side * Z26], s: [Z06, Z14, Z08], h: U145 }),
      cone({ p: [Z12, Z34, side * Z24], s: SIZE_051205, h: Z6 }),
      box({ p: [0.0, Z46, side * Z22], s: SIZE_686, h: Z55 }),
    ]),
    // folded wings: layered membranes, panels, finger struts, thumb claws
    ...both(side => [
      ellipsoid({ p: [-Z08, -Z06, side * Z355], s: [Z64, Z76, Z28], r: [side * Z1, 0, Z08], h: Z76, f: Z7 }),
      ellipsoidLow({ p: [-Z16, -Z16, side * Z395], s: [Z5, Z56, Z2], r: [side * Z08, 0, Z1], h: Z7, f: Z7 }),
      box({ p: [-Z14, Z12, side * Z45], s: [Z44, Z34, Z1], h: Z82, f: Z7 }),
      box({ p: [-Z16, -Z14, side * Z46], s: [Z42, Z34, Z08], h: Z74, f: Z7 }),
      box({ p: [-Z12, -Z36, side * Z44], s: [Z4, Z24, Z12], h: Z8, f: Z7 }),
      ...[Z22, Z02, -Z18, -Z36].map((y, i) =>
        box({
          p: [-Z08, y, side * Z475],
          s: [Z56, N35, Z05],
          r: [0, 0, Z22 - i * Z13],
          h: Z58,
          f: Z7,
        }),
      ),
      box({ p: [Z14, -Z02, side * Z46], s: [Z05, Z62, Z08], r: ROT_Z_12, h: Z62, f: Z65 }),
      cone({ p: [Z2, Z24, side * Z42], s: SIZE_081808, r: [side * Z3, 0, -Z3], h: Z5, f: Z8 }),
      ...XS_301206.map(x =>
        box({ p: [x, -Z44, side * Z4], s: [Z14, Z1, Z16], h: Z68, f: Z7 }),
      ),
    ]),
    // tail membrane with folds and tail tip at x=-.5
    box({ p: [-Z38, -Z34, 0], s: [Z24, Z28, Z44], h: Z76, f: Z7 }),
    box({ p: [-Z4, -Z2, 0], s: [Z04, Z4, Z36], h: Z62, f: Z7 }),
    box({ p: [-Z32, -Z3, 0], s: [Z04, Z3, Z4], h: Z68, f: Z7 }),
    cone({ p: [-Z44, -Z44, 0], s: SIZE_101210, r: ROT_TIP_NEG_X, h: Z65, f: Z8 }),
    // short legs and gripping feet at y=-.5
    ...both(side => [
      limbFine({ p: [Z02, -Z38, side * Z18], s: SIZE_122414, h: Z8, f: 0 }),
      box({ p: [Z06, -Z46, side * Z18], s: [Z3, Z08, Z22], h: Z68, f: 0 }),
      ...[-N75, -N25, N25, N75].flatMap(dz => [
        box({ p: [Z22, -Z47, side * Z18 + dz], s: SIZE_080604, h: Z5, f: 0 }),
        cone({
          p: [Z28, -Z47, side * Z18 + dz],
          s: SIZE_03507035,
          r: ROT_TIP_X_20,
          h: U125,
          f: 0,
        }),
      ]),
    ]),
  ]
}

function tartarugaSemiaquatica(): BufferGeometry[] {
  // Definitive model (round 101): smoother masses and secondary
  // anatomy inside the same envelope — flat streamlined shell with
  // rim z=+-.5, segmented keel y=.5, beak x=.5, pointed tail
  // x=-.5 and webbed feet y=-.5. Long striped neck and splayed
  // webbed feet are the aquatic read against the domed jabuti.
  return [
    ellipsoid({ p: VEC39_59, s: [Z9, Z36, 1], h: Z88, f: Z25 }),
    box({ p: [-Z06, -Z44, 0], s: VEC39_46, h: U13, f: Z2 }),
    ...[-Z3, -Z06, Z18].map(x =>
      box({ p: [x, -Z49, 0], s: [Z03, Z02, Z68], h: Z76, f: Z2 }),
    ),
    box({ p: [-Z06, -Z49, 0], s: [Z66, Z02, Z03], h: Z76, f: Z2 }),
    ellipsoidFine({ p: POS_NEG081800, s: [Z84, Z34, Z96], h: Z96, f: Z35 }),
    ellipsoid({ p: POS_NEG101200, s: [Z6, Z24, Z74], h: U102, f: Z45 }),
    // low segmented central keel carrying the top of the envelope
    ...[-Z32, -Z16, 0, Z16].map(x =>
      box({ p: [x, Z3, 0], s: [Z1, Z4, Z07], h: Z6, f: Z5 }),
    ),
    // smooth vertebral and costal scutes with pale centres
    ...shellScutes(
      [[-Z28, Z18, 0], POS_NEG082200, VEC39_60],
      SIZE_181430,
      Z66,
      U145,
    ),
    ...shellScutes(
      [-Z28, -Z02, Z2].flatMap(x => both(side => [[x, 0.0, side * Z38]])),
      VEC39_61,
      Z82,
    ),
    // smooth seams across the flat shell
    ...[-Z18, Z02].map(x =>
      box({ p: [x, Z12, 0], s: [N35, Z24, Z62], h: Z62, f: Z45 }),
    ),
    // segmented marginals around the rim, out to z=+-.5
    ...[-Z38, -Z19, 0, Z19, Z34].flatMap(x =>
      both(side =>
        box({ p: [x, -Z26, side * Z46], s: [Z15, Z16, Z08], h: Z72, f: Z35 }),
      ),
    ),
    // long raised neck with a pale side stripe, pointed head
    ...turtleHead(Z12, Z34, true),
    cone({ p: [-Z41, -Z34, 0], s: [Z12, Z18, Z12], r: ROT_TIP_NEG_X, h: Z8, f: Z8 }),
    // splayed legs ending in webbed four-toed feet with claws
    ...turtleLegs(Z2, true),
  ]
}

function cecilia(): BufferGeometry[] {
  // Definitive model (round 101): smoother segmented masses and
  // secondary anatomy inside the same envelope — annulated limbless
  // S-body with head x=.5, rounded rear x=-.5, body y=+-.5 and
  // curve z=+-.5. Pale annuli, tentacle pits and tiny ringed eyes
  // are the caecilian read; no limbs, scales, hood or tail.
  const points: readonly (readonly [number, number])[] = [
    [-Z4, Z18], [-Z3, Z28], [-Z2, Z22], [-Z1, Z02], [0, -Z18],
    [Z1, -Z28], [Z2, -Z22], [Z3, -Z02], [Z4, Z18],
  ]
  return [
    // smooth body segments following the S, alternating shade
    ...points.map(([x, z], i) =>
      ellipsoid({
        p: [x, 0, z],
        s: [Z17, i === 0 || i === points.length - 1 ? Z62 : Z72, Z3],
        h: i % 2 ? Z94 : U102,
        f: Z6,
      }),
    ),
    // pale annuli between the segments, with a dark groove behind
    ...coilBlotches(
      points.slice(0, -1).map(([x, z], i) => [x + Z05, 0, (z + points[i + 1][1]) / 2]),
      [N35, Z7, Z32],
      U155,
      Z6,
    ),
    ...points.slice(0, -1).map(([x, z], i) =>
      box({
        p: [x + Z02, 0, (z + points[i + 1][1]) / 2],
        s: [Z02, Z64, Z3],
        h: Z62,
        f: Z6,
      }),
    ),
    // dorsal and ventral shading rows along the curve
    ...points.map(([x, z]) =>
      box({ p: [x, Z43, z], s: [Z05, Z14, Z14], h: Z72, f: Z6 }),
    ),
    ...points.map(([x, z]) =>
      box({ p: [x, -Z43, z], s: [Z05, Z14, Z16], h: U13, f: Z55 }),
    ),
    // lateral-line rows along both flanks of the curve
    ...both(side =>
      points.map(([x, z]) =>
        box({ p: [x, 0, z + side * Z19], s: [Z09, Z18, Z04], h: Z8, f: Z6 }),
      ),
    ),
    // blunt head: flattened skull, mouth, jaw and chin at x=.5
    ellipsoidLow({ p: [Z42, Z04, Z18], s: [Z16, Z46, Z3], h: U106 }),
    box({ p: [Z42, Z34, Z18], s: [Z14, Z06, Z3], h: Z9 }),
    box({ p: [Z49, -Z08, Z18], s: [Z02, Z06, Z2], h: Z2 }),
    box({ p: [Z46, -Z16, Z18], s: [Z08, Z07, Z24], h: U118 }),
    box({ p: [Z44, -Z24, Z18], s: [Z1, Z06, Z18], h: U128 }),
    ...both(side => [
      // pale tentacle pit beside the mouth, tiny ringed eye above
      box({ p: [Z47, Z08, Z18 + side * Z12], s: SIZE_040505, h: U16 }),
      box({ p: [Z44, Z24, Z18 + side * Z13], s: SIZE_CUBE_045, h: U135 }),
      box({ p: [Z45, Z24, Z18 + side * Z14], s: SIZE_EYE_DOT, h: Z1 }),
      box({ p: [Z49, Z16, Z18 + side * Z06], s: SIZE_02035035, h: Z2 }),
    ]),
    // rounded rear with a terminal annulus, closing x=-.5
    ellipsoidLow({ p: [-Z44, 0, Z18], s: [Z12, Z58, Z28], h: Z85, f: Z7 }),
    box({ p: [-Z48, 0, Z18], s: [Z04, Z46, Z24], h: U15, f: Z7 }),
    // annulus bands at the curve extremes carry z to +-0.5
    box({ p: [-Z3, 0, Z46], s: VEC39_62, h: U155, f: Z6 }),
    box({ p: [Z1, 0, -Z46], s: VEC39_62, h: U155, f: Z6 }),
  ]
}


function chinchila(): BufferGeometry[] {
  // Definitive model (round 102): smoother masses and secondary
  // anatomy inside the same envelope — blunt muzzle/whiskers x=.5,
  // bushy curled tail x=-.5, huge round ears y=.5, flanks/whiskers
  // z=+-.5 and long hind feet y=-.5. Dense grey fur rows, pale
  // belly and the upright curled tail are the chinchilla read
  // against the tailless porquinho-da-india.
  return [
    ellipsoidFine({ p: [-Z1, Z04, 0], s: [Z34, Z88, Z48], f: Z35 }),
    ellipsoid({ p: [-Z32, Z06, 0], s: [Z22, Z88, Z48], h: Z97, f: Z3 }),
    ellipsoid({ p: [-Z1, Z32, 0], s: [Z28, Z36, Z54], h: U105, f: Z45 }),
    ellipsoidLow({ p: [-Z06, -Z34, 0], s: [Z46, Z28, Z44], h: U13, f: Z3 }),
    ellipsoidLow({ p: [Z12, -Z02, 0], s: [Z3, Z62, Z58], h: U115, f: Z45 }),
    ...backRows([-Z34, -Z22, -Z1, Z02], Z46, Z92),
    ...flankStrands(XS_30160212, Z06, Z28, SIZE_102009, Z9),
    ...flankStrands(VEC39_64, -Z16, Z29, SIZE_091609, U108),
    ...cheekStrands(Z18, Z1, Z26, Z95),
    // round head: forehead slab, ringed lateral eyes, brow ridges,
    // whisker pads with long whiskers to z=+-.5, blunt jaw and
    // pale incisors at x=.5
    ellipsoidFine({ p: [Z3, Z2, 0], s: [Z28, Z56, Z52] }),
    box({ p: [Z3, Z4, 0], s: [Z24, Z08, Z36], h: U102 }),
    ...eyeFine(Z4, Z24, Z18),
    ...brow(Z39, Z31, Z19, Z07, Z85),
    ...whiskerPads(Z38, Z04, Z2, U115),
    ...longWhiskers(Z1),
    ...both(side => [
      // huge round ears with pale inner face, rim and fold, y=.5
      ellipsoidLow({ p: [Z14, Z38, side * Z38], s: [Z2, Z24, Z24], h: Z7 }),
      box({ p: [Z2, Z36, side * Z44], s: [Z12, Z2, Z12], h: U145 }),
      box({ p: [Z1, Z44, side * Z34], s: SIZE_061206, h: Z55 }),
      box({ p: [Z24, Z28, side * Z42], s: VEC39_65, h: Z6 }),
    ]),
    ...jawFine(0.0, Z28, U112, Z45),
    ...incisors(-Z14),
    // slim forelegs and very long hind feet with toe grooves/claws
    ...rodentLegs(Z26, -Z26, Z58, Z85),
    // bushy tail curled up behind the rump, banded, tip at y=.5
    ellipsoidLow({ p: VEC39_66, s: [Z2, Z4, Z26], h: Z8, f: Z9 }),
    ellipsoid({ p: [-Z36, Z16, 0], s: [Z28, Z56, Z24], h: Z72, f: Z95 }),
    ellipsoidLow({ p: [-Z32, Z38, 0], s: [Z24, Z24, Z2], h: Z6 }),
    box({ p: POS_NEG440200, s: [Z08, Z06, Z28], h: U13, f: Z92 }),
    box({ p: [-Z42, Z26, 0], s: [Z08, Z06, Z26], h: U125, f: Z95 }),
    ...fringe(-Z46, Z14, Z22, Z55),
  ]
}

function porquinhoDaIndia(): BufferGeometry[] {
  // Definitive model (round 102): smoother masses and secondary
  // anatomy inside the same envelope — square muzzle/whiskers
  // x=.5, flat tailless rump x=-.5, dorsal rosette y=.5, flank
  // patches/whiskers z=+-.5 and short feet y=-.5. Big modelled
  // coat patches and the rosette are the guinea-pig read against
  // the grey curled-tail chinchila.
  return [
    ellipsoidFine({ p: POS_NEG08N34, s: [Z84, Z28, 1.0], f: Z35 }),
    ellipsoid({ p: VEC39_67, s: [Z32, Z4, 1.0], h: Z97, f: Z3 }),
    ellipsoidLow({ p: [-Z04, -Z42, 0], s: [Z68, Z16, Z94], h: U122, f: Z3 }),
    ellipsoid({ p: VEC39_68, s: [Z62, Z18, Z96], h: U102, f: Z45 }),
    ellipsoidLow({ p: [Z16, -Z28, 0], s: [Z4, Z34, Z9], h: U112, f: Z45 }),
    // dorsal rosette carrying the top of the envelope, with hair
    // strands radiating from its centre and a second crest behind
    ellipsoidLow({ p: VEC39_69, s: [Z12, Z4, Z14], h: Z75, f: Z6 }),
    ellipsoidLow({ p: [-Z27, Z16, 0], s: [Z32, Z3, Z46], h: U118, f: Z55 }),
    ...[0, 1, 2, 3, 4, 5].map(i =>
      box({
        p: [Z02 + Math.cos(i * U105) * Z11, Z44, Math.sin(i * U105) * Z11],
        s: [Z14, Z08, Z06],
        r: [0, -i * U105, Z25],
        h: i % 2 ? Z62 : U125,
        f: Z65,
      }),
    ),
    // big modelled coat patches on both flanks, out to z=+-.5
    ...both(side => [
      ellipsoidLow({ p: [-Z14, -Z06, side * Z44], s: [Z4, Z38, Z12], h: Z5, f: Z45 }),
      box({ p: [Z28, Z02, side * Z38], s: [Z24, Z28, Z16], h: U135, f: Z9 }),
      box({ p: [-Z36, -Z2, side * Z43], s: [Z24, Z3, Z12], h: U13, f: Z4 }),
    ]),
    ...flankStrands(XS_281204, -Z24, Z44, [Z09, Z15, Z09], Z88),
    // blunt head: forehead slab, ringed eyes, brow ridges, small
    // folded ears, whisker pads with long whiskers to z=+-.5,
    // square jaw and pale incisors at x=.5
    ellipsoidFine({ p: [Z3, -Z28, 0], s: [Z38, Z3, Z96] }),
    box({ p: POS_300200, s: [Z24, Z08, Z6], h: U102 }),
    ...eyeFine(Z4, Z02, Z32),
    ...brow(Z39, Z09, Z33, Z07, Z85),
    ...smallEars(Z18, Z2, Z32, Z7, U14),
    ...longWhiskers(-Z04),
    ...both(side =>
      box({ p: [Z22, Z14, side * Z36], s: [Z1, Z14, Z06], r: rotX(side, Z4), h: Z6 }),
    ),
    ...whiskerPads(Z38, -Z2, Z28, U11),
    ...jawFine(-Z22, Z42, U108, Z4),
    ...incisors(-Z36),
    // flat tailless rump cap closing the rear face
    ...rumpCap(-Z08),
    // short legs and feet with toe grooves/claws
    ...rodentLegs(Z26, -Z3, Z3, Z8),
  ]
}

function agama(): BufferGeometry[] {
  // Definitive model (round 102): smoother masses and secondary
  // anatomy inside the same envelope — blunt snout x=.5, curved
  // banded tail x=-.5/z=.5, spiny dorsal crest y=.5, scale rows
  // and splayed feet z=+-.5, gular pouch and feet y=-.5. The
  // crest, triangular head and throat pouch are the agama read
  // against the smooth iguana/varano.
  return [
    ellipsoid({ p: [-Z02, -Z26, 0], s: [Z74, Z36, Z92], f: Z3 }),
    ellipsoid({ p: POS_NEG04N10, s: [Z6, Z32, Z76], h: Z95, f: Z4 }),
    ellipsoidLow({ p: POS_003400, s: [Z6, Z3, Z66], h: U125, f: Z3 }),
    ellipsoid({ p: [Z2, -Z26, 0], s: [Z36, Z36, Z72], h: U105, f: Z45 }),
    // spiny dorsal crest carrying the top of the envelope, with a
    // smaller nuchal crest behind the head
    ...[-Z36, -Z24, -Z12, 0, Z12, Z24].map(x =>
      cone({ p: [x, Z3, 0], s: [Z09, Z4, Z05], h: Z6, f: Z6 }),
    ),
    ...both(side =>
      cone({ p: [Z3, Z22, side * Z1], s: [Z1, Z3, Z07], r: [side * Z25, 0, -Z15], h: Z62, f: Z65 }),
    ),
    // rough dorsal tubercles and staggered flank scale rows
    ...[-Z3, -Z15, 0, Z15].flatMap(x =>
      both(side =>
        box({ p: [x, Z18, side * Z2], s: [Z09, Z14, Z1], h: Z68, f: Z5 }),
      ),
    ),
    ...scaleRows([-Z3, -Z14, Z02, Z18], -Z14, Z44, Z72),
    ...both(side =>
      box({ p: [Z16, -Z22, side * Z42], s: [Z05, Z3, Z1], r: ROT_Z_15, h: Z7, f: Z45 }),
    ),
    // triangular head: smooth skull, heavy brow ridges, ringed
    // eyes, round tympanum, cheek spines, blunt snout with
    // nostrils and mouth line at x=.5
    ellipsoid({ p: [Z3, -Z16, 0], s: [Z34, Z3, Z66] }),
    box({ p: [Z3, Z08, 0], s: [Z24, Z07, Z4], h: Z9 }),
    ...both(side => [
      box({ p: [Z38, Z04, side * Z2], s: [Z18, Z09, Z18], h: Z65 }),
      ellipsoidLow({ p: [Z2, -Z08, side * Z28], s: [Z13, Z19, Z08], h: Z55 }),
      cone({ p: [Z22, -Z2, side * Z3], s: SIZE_7167, r: [side * Z9, 0, Z3], h: Z6 }),
      box({ p: [Z49, -Z1, side * Z08], s: SIZE_SLIT, h: Z2 }),
    ]),
    ...eyeFine(Z42, -Z02, Z24),
    ...lizardSnout(-Z18, Z38),
    box({ p: [Z4, -Z32, 0], s: [Z18, Z1, Z34], h: U11 }),
    // gular pouch under the throat, folded, reaching y=-.5
    ellipsoidLow({ p: [Z3, -Z36, 0], s: [Z26, Z28, Z3], h: U14, f: Z85 }),
    box({ p: [Z36, -Z34, 0], s: [Z05, Z26, Z24], h: U115, f: Z88 }),
    box({ p: [Z27, -Z36, 0], s: [Z05, Z24, Z22], h: U122, f: Z88 }),
    ...fringe(Z4, -Z38, Z22, U125),
    // splayed legs with long toes and claws
    ...lizardLegsFine(Z22, -Z28, Z78),
    // long tail curving out to the side, segmented and banded
    // with dorsal spines, closing x=-.5/z=.5
    ellipsoidLow({ p: [-Z36, -Z28, Z1], s: [Z26, Z22, Z3], h: Z88, f: Z8 }),
    ellipsoidLow({ p: [-0.414, -Z3, Z26], s: [Z18, Z18, Z28], h: Z8, f: Z9 }),
    box({ p: [-Z46, -Z32, Z4], s: [Z08, Z14, Z2], h: Z66 }),
    box({ p: [-Z4, -Z29, Z18], s: [Z05, Z2, Z26], r: [0, Z5, 0], h: Z62, f: Z85 }),
    box({ p: [-Z43, -Z31, Z33], s: [Z05, Z16, Z2], r: [0, Z5, 0], h: Z6, f: Z9 }),
    ...[[-Z36, Z1], [-Z42, Z26]].map(([x, z]) =>
      cone({ p: [x, -Z14, z], s: [Z08, Z18, Z06], h: Z62, f: Z85 }),
    ),
  ]
}

function rato(): BufferGeometry[] {
  // Definitive model (round 103): smoother masses and secondary
  // anatomy inside the same envelope — arched body with dorsal and
  // flank fur rows and pale belly, brow ridges and ringed lateral
  // eyes, whisker pads with long whiskers to the envelope edge,
  // pointed snout with nostrils, jaw, chin, mouth line and pale
  // incisors, large round ears with pale inner ear, rim and fold,
  // slim forelegs and strong thighs with long hind feet, toe grooves
  // and claws, and the naked scaly segmented tail with rings curving
  // to the side. No cheek pouches or near-invisible hamster tail.
  return [
    ellipsoidFine({ p: [-Z12, -Z16, 0], s: [Z7, Z42, Z44], f: Z35 }),
    ellipsoidLow({ p: [-Z34, -Z14, 0], s: [Z3, Z5, Z48], h: Z97, f: Z3 }),
    ellipsoid({ p: POS_NEG140200, s: [Z54, Z3, Z4], h: U104, f: Z45 }),
    ellipsoidLow({ p: POS_NEG08N32, s: [Z52, Z24, Z42], h: U128, f: Z3 }),
    ellipsoid({ p: [Z14, -Z18, 0], s: [Z36, Z38, Z4], h: U112, f: Z45 }),
    ...backRows(XS_301500, Z2),
    ...flankStrands(XS_32160014, -Z14, Z28, SIZE_102009, Z9),
    ...flankStrands(XS_281204, -Z3, Z29, SIZE_101809, Z94),
    ...cheekStrands(Z16, -Z12, Z24, Z95),
    // head with pointed snout, incisors and round ears
    ellipsoidFine({ p: [Z28, -Z04, 0], s: [Z38, Z36, Z36] }),
    box({ p: POS_28120, s: [Z24, Z08, Z34], h: U102 }),
    ...eyeFine(Z38, Z02, Z2),
    ...brow(Z37, Z09, Z21),
    ...whiskerPads(Z36, -Z16, Z16, U112),
    ...longWhiskers(-Z12),
    ...pointedSnout(-Z18, U108, Z4, Z26),
    ...incisors(-Z32),
    ...both(side => [
      ellipsoidLow({ p: [Z12, Z3, side * Z24], s: [Z16, Z4, Z18], h: Z72 }),
      box({ p: [Z16, Z3, side * Z31], s: [Z1, Z26, Z1], h: 1.48 }),
      box({ p: [Z06, Z44, side * Z27], s: SIZE_061206, h: Z55 }),
      box({ p: [Z2, Z14, side * Z32], s: VEC39_65, h: Z6 }),
    ]),
    ...rodentLegs(Z24, -Z28, Z5, Z82),
    // naked scaly tail: segments with rings curving to x=-.5, z=.5
    ellipsoidLow({ p: [-Z42, -Z18, Z1], s: [Z16, Z15, Z26], h: U13, f: Z9 }),
    ellipsoidLow({ p: [-Z44, -Z08, Z26], s: [Z12, Z13, Z3], h: U126, f: Z9 }),
    ellipsoidLow({ p: [-Z45, Z02, Z38], s: [Z1, Z11, Z24], h: U132, f: Z95 }),
    ellipsoidLow({ p: [-Z46, Z1, Z42], s: [Z08, Z09, Z16], h: U138, f: Z95 }),
    ...[[-Z43, -Z13, Z18], [-Z45, -Z03, Z32], [-Z46, Z06, Z4]].map(([x, y, z]) =>
      box({ p: [x, y, z], s: [Z08, Z16, Z05], h: Z85, f: Z9 }),
    ),
  ]
}

function sapo(): BufferGeometry[] {
  // Definitive model (round 103): smoother masses and secondary
  // anatomy inside the same envelope — flattened warty body with
  // modelled dorsal warts, pale dorsolateral ridges, flank folds,
  // pale belly and throat with folds, wide head with brow ridges,
  // bulging eyes in turrets with eyelids, ring and horizontal pupil,
  // parotoid glands with pores, tympanum discs with rims, nostrils,
  // wide mouth and jaw, forelegs with wrists and four toes, huge
  // folded hind thighs with muscles, shanks, long hind feet and
  // toes. No tail, smooth skin or frog dorsolateral folds.
  return [
    ellipsoidFine({ p: POS_NEG08N34, s: [Z84, Z3, 1], f: Z3 }),
    ellipsoid({ p: [-Z14, -Z3, 0], s: [Z66, Z16, Z94], h: Z95, f: Z4 }),
    box({ p: [-Z02, -Z44, 0], s: [Z66, Z12, Z84], h: U13, f: Z2 }),
    ellipsoidLow({ p: [Z22, -Z3, 0], s: [Z4, Z32, Z56], h: U125, f: Z5 }),
    ellipsoid({ p: [Z18, -Z26, 0], s: [Z44, Z26, Z82], h: U102, f: Z45 }),
    ...[[-Z32, Z12, Z14], [-Z18, Z18, -Z1], [-Z04, Z16, Z16],
      [-Z26, Z06, -Z24], [-Z1, Z02, Z28], [Z02, Z08, -Z2]].map(([x, y, z]) =>
      ellipsoidLow({ p: [x, y, z], s: SIZE_131313, h: Z68, f: Z5 }),
    ),
    ...both(side => [
      box({ p: [-Z08, Z14, side * Z34], s: [Z58, Z09, Z09], h: U135, f: Z5 }),
      box({ p: [-Z18, -Z12, side * Z43], s: [Z3, Z3, Z1], r: [side * Z12, 0, Z1], h: Z88, f: Z35 }),
      box({ p: [Z08, -Z18, side * Z42], s: [Z24, Z26, Z12], r: [side * Z12, 0, -Z08], h: Z92, f: Z35 }),
    ]),
    // wide head with eye turrets, parotoids and tympanums
    ellipsoidFine({ p: [Z3, -Z26, 0], s: [Z4, Z2, Z98] }),
    box({ p: POS_281800, s: [Z26, Z07, Z5], h: Z92 }),
    ...eyeFine(Z38, Z34, Z3),
    ...brow(Z36, Z42, Z28, Z12, Z7),
    ...both(side => [
      ellipsoidLow({ p: [Z28, Z3, side * Z25], s: [Z22, Z4, Z24], h: Z78 }),
      box({ p: [Z28, Z44, side * Z25], s: [Z2, Z07, Z22], h: Z66 }),
      box({ p: [Z42, Z34, side * Z3], s: SIZE_5416, h: Z08 }),
      ellipsoidLow({ p: [-Z04, Z3, side * Z33], s: [Z46, Z4, Z34], h: Z72, f: Z8 }),
      ...[-Z12, -Z02, Z08].map(dx =>
        box({ p: [dx, Z36, side * Z47], s: SIZE_CUBE_05, h: Z45, f: Z8 }),
      ),
      ellipsoidLow({ p: [Z14, Z02, side * Z42], s: [Z2, Z3, Z16], h: Z62, f: Z8 }),
      box({ p: [Z14, Z19, side * Z46], s: SIZE_240506, h: Z5, f: Z8 }),
      box({ p: [Z14, -Z15, side * Z46], s: SIZE_240506, h: Z5, f: Z8 }),
      box({ p: [Z47, Z02, side * Z12], s: SIZE_CUBE_04, h: Z2 }),
    ]),
    box({ p: POS_471600, s: [Z06, Z05, Z56], h: Z35 }),
    box({ p: [Z4, -Z26, 0], s: [Z16, Z1, Z5], h: U112 }),
    ...fringe(Z36, -Z36, Z2, U115),
    // forelegs with wrists, feet and four toes
    ...both(side => [
      limbFine({ p: [Z28, -Z34, side * Z36], s: [Z14, Z32, Z18], h: Z85, f: 0 }),
      box({ p: [Z3, -Z44, side * Z38], s: [Z14, Z07, Z2], h: Z78, f: 0 }),
      box({ p: [Z38, -Z46, side * Z38], s: [Z24, Z08, Z24], h: Z8, f: 0 }),
      ...TOES.map(dz =>
        box({ p: [Z46, -Z47, side * Z38 + dz], s: SIZE_080604, h: Z55, f: 0 }),
      ),
      // huge folded hind thigh, shank, long foot and toes
      ellipsoid({ p: [-Z3, -Z32, side * Z34], s: [Z4, Z36, Z32], h: Z92, f: Z2 }),
      box({ p: [-Z36, -Z18, side * Z44], s: [Z28, Z3, Z12], h: Z88, f: Z2 }),
      box({ p: [-Z02, -Z42, side * Z42], s: [Z46, Z16, Z16], h: Z85, f: 0 }),
      box({ p: [Z26, -Z46, side * Z4], s: [Z4, Z08, Z2], h: Z8, f: 0 }),
      ...[-N75, -N25, N25, N75].map(dz =>
        box({ p: [Z44, -Z47, side * Z4 + dz], s: [Z12, Z06, N35], h: Z55, f: 0 }),
      ),
    ]),
  ]
}


function hamster(): BufferGeometry[] {
  // Definitive model (round 104): smoother masses and secondary
  // anatomy inside the same envelope — round body with dorsal and
  // flank fur rows, pale belly and dorsal stripe, huge stuffed cheek
  // pouches bulging to z=+-.5 with folds, round head with brow
  // ridges and ringed lateral eyes, whisker pads with long whiskers,
  // blunt muzzle with jaw, chin, mouth line, nostrils and pale
  // incisors, small round ears with pale inner ear, rim and fold,
  // slim forelegs and strong thighs with short hind feet, toe
  // grooves and claws, and the barely-there tail stub. No naked
  // scaly tail or pointed snout of the rat.
  return [
    ellipsoidFine({ p: [-Z16, -Z03, 0], s: [Z52, Z76, Z34], f: Z35 }),
    ellipsoidLow({ p: POS_NEG03820, s: [Z24, Z78, Z36], h: Z97, f: Z3 }),
    ellipsoid({ p: [-Z16, Z28, 0], s: [Z42, Z22, Z3], h: Z86, f: Z45 }),
    ellipsoidLow({ p: [-Z1, -Z42, 0], s: [Z58, Z16, Z48], h: U13, f: Z3 }),
    ellipsoid({ p: [Z1, -Z02, 0], s: [Z36, Z62, Z32], h: U11, f: Z45 }),
    box({ p: [-Z18, Z2, 0], s: [Z5, Z06, Z16], h: Z62, f: Z55 }),
    ...backRows(XS_301500, Z31, Z95),
    ...flankStrands(XS_32160014, Z04, Z28, SIZE_102009, Z92),
    ...flankStrands(XS_281204, -Z2, Z29, SIZE_101809, Z96),
    ...cheekStrands(Z1, -Z02, Z3, 1.0),
    // round head with stuffed cheek pouches and small round ears
    ellipsoidFine({ p: POS_281800, s: [Z38, Z46, Z3] }),
    box({ p: POS_2820, s: [Z26, Z07, Z4], h: Z94 }),
    ...eyeFine(Z39, Z26, Z24),
    ...brow(Z38, Z33, Z25),
    ...both(side => [
      ellipsoidLow({ p: [Z24, -Z28, side * Z34], s: [Z44, Z34, Z16], h: U116, f: Z95 }),
      box({ p: [Z18, -Z02, side * Z44], s: [Z06, Z3, Z07], r: [side * Z15, 0, Z2], h: Z9, f: Z9 }),
      ellipsoidLow({ p: [Z16, Z4, side * Z19], s: [Z16, Z2, Z16], h: Z74 }),
      box({ p: [Z18, Z39, side * Z25], s: SIZE_102009, h: U145 }),
      box({ p: [Z08, Z44, side * Z22], s: SIZE_061206, h: Z55 }),
    ]),
    ...whiskerPads(Z38, -Z06, Z24, U114),
    ...longWhiskers(-Z02),
    ...jawFine(-Z08, Z42, U108, Z42),
    ...incisors(-Z26),
    ...rodentLegs(Z24, -Z28, Z34, Z84),
    // barely-there tail stub closing the rear face
    ellipsoidLow({ p: [-Z47, Z04, 0], s: [Z06, Z18, Z18], h: U124, f: Z9 }),
  ]
}

function lagartixa(): BufferGeometry[] {
  // Definitive model (round 104): smoother masses and secondary
  // anatomy inside the same envelope — flattened body with granular
  // dorsal tubercle rows and flank scale rows, pale belly and throat
  // fringe, wide head with huge lidless eyes, vertical pupils, eye
  // rings and brow ridges, ear openings, blunt snout with nostrils,
  // mouth line and jaw, splayed legs with thigh muscles, ankles,
  // wide adhesive toe-pad panels and four long toes with claws per
  // foot, and the tapering banded tail curling out to the side. No
  // spiny crest, dewlap or rough keeled scales of the agama.
  return [
    ellipsoidFine({ p: [-Z08, -Z27, 0], s: [Z72, Z36, Z9], f: Z3 }),
    ellipsoidLow({ p: POS_NEG34N24, s: [Z3, Z34, Z8], h: Z95, f: Z3 }),
    ellipsoid({ p: [-Z1, -Z14, 0], s: [Z56, Z34, Z74], h: Z96, f: Z4 }),
    box({ p: [-Z04, -Z45, 0], s: [Z62, Z1, Z64], h: U13, f: Z2 }),
    ...[-Z32, -Z16, 0, Z14].flatMap(x =>
      both(side =>
        box({ p: [x, Z16, side * Z18], s: VEC39_28, h: Z68, f: Z55 }),
      ),
    ),
    ...scaleRows([-Z3, -Z14, Z02, Z18], -Z08, Z42, Z78),
    ...both(side => [
      box({ p: [-Z2, -Z3, side * Z44], s: [Z34, Z14, Z1], r: [side * Z12, 0, Z08], h: Z9, f: Z35 }),
      box({ p: [Z1, -Z32, side * Z44], s: [Z26, Z14, Z1], r: [side * Z12, 0, -Z08], h: Z94, f: Z35 }),
    ]),
    // wide head with huge lidless eyes and vertical pupils
    ellipsoidFine({ p: [Z3, -Z18, 0], s: [Z38, Z34, Z8] }),
    box({ p: POS_301000, s: [Z24, Z07, Z46], h: Z9 }),
    ...both(side => [
      ellipsoidLow({ p: [Z32, Z14, side * Z34], s: [Z24, Z72, Z3], h: Z88 }),
      box({ p: [Z43, Z2, side * Z39], s: [Z04, Z26, Z05], h: Z1 }),
      box({ p: [Z3, Z44, side * Z3], s: [Z22, Z12, Z32], h: U135 }),
      box({ p: [Z2, Z36, side * Z42], s: SIZE_160614, h: Z72 }),
      box({ p: [Z1, -Z06, side * Z4], s: SIZE_091412, h: Z45 }),
      box({ p: [Z48, -Z14, side * Z14], s: SIZE_445, h: Z25 }),
    ]),
    ...lizardSnout(-Z24, Z5),
    ...fringe(Z34, -Z4, Z16, U118),
    ...lizardLegsFine(Z2, -Z28, Z86),
    // wide adhesive toe-pad panels under every foot
    ...both(side =>
      [Z27, -Z21].map(x =>
        box({ p: [x, -Z485, side * Z4], s: [Z34, Z03, Z2], h: U122, f: 0 }),
      ),
    ),
    // tapering banded tail curling out to x=-.5, z=.5
    ellipsoidLow({ p: [-Z38, -Z28, Z14], s: [Z24, Z26, Z32], h: Z92, f: Z8 }),
    ellipsoidLow({ p: [-Z44, -Z32, Z32], s: [Z12, Z18, Z3], h: Z84, f: Z9 }),
    box({ p: POS_NEG047NEG03444, s: [Z06, Z12, Z12], h: Z72, f: Z95 }),
    ...[[-Z4, -Z26, Z24], [-Z45, -Z3, Z38]].map(([x, y, z]) =>
      box({ p: [x, y, z], s: [Z05, Z22, Z05], h: Z55, f: Z85 }),
    ),
  ]
}

function ra(): BufferGeometry[] {
  // Definitive model (round 104): smoother masses and secondary
  // anatomy inside the same envelope — sleek smooth body with pale
  // dorsolateral folds, flank folds, dorsal spots, pale belly and
  // throat with folds, wide head with brow ridges, bulging eyes in
  // turrets with eyelids, ring and horizontal pupil, round tympanum
  // discs with rims, nostrils, wide mouth and jaw, slim forelegs
  // with wrists and four toes, huge folded hind thighs with muscles
  // and calves, shanks, long hind feet with webbing panels between
  // five toes. No warts, parotoid glands or adhesive discs.
  return [
    ellipsoidFine({ p: [-Z16, -Z16, 0], s: [Z6, Z42, Z94], f: Z3 }),
    ellipsoidLow({ p: [-Z39, -Z1, 0], s: [Z22, Z46, Z9], h: Z94, f: Z3 }),
    ellipsoid({ p: POS_NEG180800, s: [Z46, Z24, Z6], h: Z96, f: Z4 }),
    box({ p: [-Z06, -Z45, 0], s: [Z7, Z1, Z96], h: U135, f: Z2 }),
    ellipsoid({ p: [Z12, -Z14, 0], s: [Z4, Z42, Z94], h: U108, f: Z45 }),
    ellipsoidLow({ p: [Z22, -Z38, 0], s: [Z42, Z24, Z52], h: U128, f: Z5 }),
    ...[[-Z3, Z14, Z12], [-Z14, Z18, -Z14], [0.0, Z16, Z16]].map(([x, y, z]) =>
      ellipsoidLow({ p: [x, y, z], s: [Z14, Z12, Z14], h: Z74, f: Z5 }),
    ),
    ...both(side => [
      box({ p: [-Z06, Z1, side * Z36], s: [Z56, Z08, Z08], h: U142, f: Z5 }),
      box({ p: [-Z16, -Z14, side * Z43], s: [Z3, Z24, Z1], r: [side * Z12, 0, Z08], h: Z9, f: Z35 }),
    ]),
    ...flankStrands(XS_281204, -Z2, Z36, VEC39_51, Z94),
    // wide head with eye turrets and tympanum discs
    ellipsoidFine({ p: [Z3, -Z1, 0], s: [Z36, Z32, Z92] }),
    box({ p: [Z29, Z02, 0], s: [Z28, Z07, Z72], h: Z92 }),
    ...eyeFine(Z39, Z2, Z36),
    ...brow(Z37, Z3, Z34, Z12, Z78),
    ...both(side => [
      ellipsoidLow({ p: [Z29, Z2, side * Z34], s: [Z22, Z56, Z32], h: Z82 }),
      box({ p: [Z29, Z46, side * Z34], s: [Z2, Z08, Z32], h: Z7 }),
      box({ p: [Z43, Z22, side * Z38], s: SIZE_5416, h: Z08 }),
      ellipsoidLow({ p: [Z08, Z06, side * Z42], s: SIZE_203216, h: Z68, f: Z8 }),
      box({ p: [Z08, Z24, side * Z46], s: SIZE_240506, h: Z52, f: Z8 }),
      box({ p: [Z08, -Z12, side * Z46], s: SIZE_240506, h: Z52, f: Z8 }),
      box({ p: [Z48, Z04, side * Z12], s: SIZE_CUBE_04, h: Z2 }),
    ]),
    box({ p: POS_471600, s: [Z06, Z05, Z58], h: Z35 }),
    box({ p: [Z41, -Z26, 0], s: [Z16, Z1, Z52], h: U114 }),
    ...fringe(Z37, -Z37, Z18, U118),
    // slim forelegs with wrists, feet and four toes
    ...both(side => [
      limbFine({ p: [Z3, -Z34, side * Z38], s: [Z11, Z32, Z16], h: Z88, f: 0 }),
      box({ p: [Z31, -Z44, side * Z38], s: [Z13, Z07, Z19], h: Z8, f: 0 }),
      box({ p: [Z38, -Z46, side * Z38], s: [Z24, Z08, Z23], h: Z84, f: 0 }),
      ...TOES.map(dz =>
        box({ p: [Z46, -Z47, side * Z38 + dz], s: SIZE_080604, h: Z58, f: 0 }),
      ),
      // huge folded hind thigh, calf, shank, webbed foot, five toes
      ellipsoid({ p: [-Z33, -Z14, side * Z38], s: [Z32, Z56, Z24], h: Z92, f: Z2 }),
      box({ p: [-Z38, -Z16, side * Z44], s: [Z24, Z32, Z12], h: Z88, f: Z2 }),
      ellipsoidLow({ p: [-Z08, -Z3, side * Z4], s: [Z36, Z3, Z2], h: Z86, f: Z05 }),
      box({ p: [Z02, -Z43, side * Z42], s: [Z44, Z14, Z16], h: Z86, f: 0 }),
      box({ p: [Z3, -Z46, side * Z4], s: [Z36, Z08, Z2], h: Z9, f: 0 }),
      box({ p: [Z42, -Z475, side * Z4], s: [Z16, Z05, Z2], h: U105, f: 0 }),
      ...[-Z08, -Z04, 0, Z04, Z08].map(dz =>
        box({ p: [Z46, -Z47, side * Z4 + dz], s: [Z08, Z06, Z03], h: Z6, f: 0 }),
      ),
    ]),
  ]
}

function gerbo(): BufferGeometry[] {
  // Definitive model (round 105): smoother masses and secondary
  // anatomy inside the same envelope — sandy body with dorsal and
  // flank fur rows and pale belly, round head with brow ridges,
  // huge dark bulging eyes with rings, whisker pads with long
  // whiskers, short blunt snout with jaw, chin, mouth line,
  // nostrils and pale incisors, round ears with pale inner ear,
  // rim and fold, tiny forelegs against huge hopping thighs with
  // very long hind feet, toe grooves and claws, and the long furry
  // tail curving up to the dark tuft. No cheek pouches of the
  // hamster or naked scaly tail of the rat/mouse.
  return [
    ellipsoidFine({ p: POS_NEG160800, s: [Z44, Z84, Z34], f: Z35 }),
    ellipsoidLow({ p: [-Z36, Z04, 0], s: [Z26, Z92, Z36], h: Z97, f: Z3 }),
    ellipsoid({ p: [-Z14, Z34, 0], s: [Z42, Z32, Z3], h: Z94, f: Z45 }),
    ellipsoidLow({ p: POS_NEG01NEG0220, s: [Z38, Z2, Z32], h: U132, f: Z3 }),
    ellipsoid({ p: [Z13, -Z14, 0], s: [Z3, Z4, Z3], h: U11, f: Z45 }),
    ...backRows(XS_301500, Z44),
    ...flankStrands(XS_32160014, Z02, Z3, SIZE_102009, Z92),
    ...cheekStrands(Z14, 0.0, Z26, Z98),
    // round head with huge dark eyes and round ears
    ellipsoidFine({ p: [Z26, Z24, 0], s: [Z36, Z52, Z3] }),
    ...both(side =>
      ellipsoidLow({ p: [Z35, Z22, side * Z2], s: SIZE_2314, h: Z3 }),
    ),
    ...eyeFine(Z39, Z24, Z22),
    ...brow(Z37, Z35, Z21),
    ...rodentEars(Z12, Z34, Z2, [Z14, Z2, Z18], U145),
    ...whiskerPads(Z38, -Z04, Z16, U112),
    ...longWhiskers(0.0),
    ...jawFine(-Z06, Z4, U11, Z38),
    ...incisors(-Z24),
    ...rodentLegs(Z26, -Z34, Z76, Z86),
    // long furry tail curving up to the dark tuft at x=-.5, y=.5
    ellipsoidLow({ p: [-Z4, -Z1, Z12], s: SIZE_201624, h: Z98, f: Z9 }),
    ellipsoidLow({ p: [-Z44, Z02, Z22], s: [Z12, Z14, Z24], h: Z94, f: Z9 }),
    ellipsoidLow({ p: [-Z45, Z2, Z26], s: [Z1, Z44, Z2], h: Z42, f: Z95 }),
    ...[[-Z42, -Z04, Z18], [-Z45, Z08, Z24]].map(([x, y, z]) =>
      box({ p: [x, y, z], s: [Z07, Z15, Z06], h: Z8, f: Z9 }),
    ),
    box({ p: [-Z47, Z42, Z26], s: [Z06, Z16, Z14], h: Z38, f: Z95 }),
  ]
}

function salamandra(): BufferGeometry[] {
  // Definitive model (round 105): smoother masses and secondary
  // anatomy inside the same envelope — smooth moist trunk with
  // costal grooves across the back and flanks, pale dorsal spots,
  // flank folds, pale belly and throat, blunt head with brow
  // ridges, bulging lidded eyes in turrets with ring and pupil,
  // cheek glands, nostrils, wide mouth and jaw, short splayed
  // legs with long toes (four in front, five behind) and the long
  // tapering tail curving out with a low fin ridge and bands. No
  // warts or parotoids of the toad, scales of the lizard or webbed
  // feet of the frog.
  return [
    ellipsoidFine({ p: [-Z04, -Z22, 0], s: [Z66, Z4, Z44], f: Z3 }),
    ellipsoidLow({ p: [-Z32, -Z24, 0], s: [Z3, Z4, Z42], h: Z95, f: Z3 }),
    ellipsoid({ p: [-Z06, -Z08, 0], s: [Z54, Z34, Z4], h: Z96, f: Z4 }),
    box({ p: [-Z02, -Z45, 0], s: [Z62, Z1, Z46], h: U128, f: Z2 }),
    ellipsoid({ p: [Z18, -Z2, 0], s: [Z38, Z38, Z42], h: U104, f: Z45 }),
    ellipsoidLow({ p: [Z24, -Z34, 0], s: [Z38, Z3, Z56], h: U126, f: Z5 }),
    // costal grooves across the trunk: the diagnostic signal
    ...[-Z26, -Z14, -Z02, Z1].map(x =>
      box({ p: [x, -Z06, 0], s: [Z04, Z26, Z42], h: Z62, f: Z45 }),
    ),
    ...both(side =>
      [-Z26, -Z14, -Z02, Z1].map(x =>
        box({ p: [x, -Z26, side * Z3], s: [Z04, Z3, Z1], h: Z66, f: Z4 }),
      ),
    ),
    // pale spots over the smooth skin
    ...[[-Z2, Z22, Z14], [-Z02, Z26, -Z12], [Z08, Z2, Z18], [-Z3, Z16, -Z16]].map(([x, y, z]) =>
      ellipsoidLow({ p: [x, y, z], s: SIZE_131214, h: U15, f: Z5 }),
    ),
    ...both(side => [
      box({ p: [-Z18, -Z36, side * Z3], s: [Z3, Z16, Z1], r: [side * Z12, 0, Z08], h: Z9, f: Z35 }),
      box({ p: [Z08, -Z38, side * Z3], s: [Z24, Z16, Z1], r: [side * Z12, 0, -Z08], h: Z94, f: Z35 }),
    ]),
    // blunt head with lidded eye turrets and cheek glands
    ellipsoidFine({ p: [Z29, -Z16, 0], s: [Z4, Z38, Z42] }),
    ...eyeFine(Z39, Z16, Z2),
    ...brow(Z37, Z26, Z19, Z12, Z78),
    ...both(side => [
      ellipsoidLow({ p: [Z29, Z2, side * Z18], s: [Z2, Z52, Z2], h: Z7 }),
      box({ p: [Z29, Z46, side * Z18], s: SIZE_200824, h: Z58 }),
      box({ p: [Z43, Z16, side * Z21], s: [Z05, Z05, Z14], h: Z1 }),
      ellipsoidLow({ p: [Z1, -Z18, side * Z26], s: [Z26, Z3, Z2], h: Z82, f: Z8 }),
      ...[Z04, Z16].map(x =>
        box({ p: [x, Z1, side * Z47], s: SIZE_CUBE_05, h: Z5, f: Z8 }),
      ),
      box({ p: [Z48, -Z1, side * Z12], s: SIZE_445, h: Z22 }),
    ]),
    box({ p: [Z47, -Z3, 0], s: [Z06, Z05, Z4], h: Z35 }),
    box({ p: [Z41, -Z38, 0], s: [Z16, Z1, Z36], h: U112 }),
    ...fringe(Z36, -Z38, Z14, U118),
    // short splayed legs: four long toes in front, five behind
    ...both(side => [
      limbFine({ p: [Z24, -Z34, side * Z3], s: [Z14, Z3, Z18], h: Z86, f: 0 }),
      box({ p: [Z3, -Z46, side * Z31], s: [Z26, Z08, Z2], h: Z92, f: 0 }),
      ...TOES.map(dz =>
        box({ p: [Z45, -Z47, side * Z31 + dz], s: [Z1, Z06, Z04], h: Z6, f: 0 }),
      ),
      ellipsoidLow({ p: [-Z28, -Z32, side * Z29], s: [Z34, Z34, Z22], h: Z92, f: Z1 }),
      limbFine({ p: [-Z24, -Z38, side * Z32], s: [Z15, Z24, Z18], h: Z86, f: 0 }),
      box({ p: [-Z12, -Z46, side * Z34], s: [Z3, Z08, Z16], h: Z92, f: 0 }),
      ...[-Z06, -Z03, 0, Z03, Z06].map(dz =>
        box({ p: [Z05, -Z47, side * Z34 + dz], s: [Z1, Z06, Z03], h: Z6, f: 0 }),
      ),
    ]),
    // long tapering tail curving out to x=-.5, z=.5, low fin ridge
    ellipsoidLow({ p: [-Z38, -Z26, Z14], s: [Z24, Z34, Z34], h: Z94, f: Z8 }),
    ellipsoidLow({ p: [-Z44, -Z3, Z32], s: [Z12, Z26, Z3], h: Z9, f: Z9 }),
    box({ p: POS_NEG047NEG03444, s: [Z06, Z16, Z12], h: Z82, f: Z95 }),
    ...[[-Z4, -Z06, Z18], [-Z45, -Z14, Z34]].map(([x, y, z]) =>
      box({ p: [x, y, z], s: [Z1, Z16, Z05], h: Z66, f: Z85 }),
    ),
  ]
}

function camundongo(): BufferGeometry[] {
  // Definitive model (round 105): smoother masses and secondary
  // anatomy inside the same envelope — small sleek body with dorsal
  // and flank fur rows and pale belly, head with brow ridges and
  // ringed lateral eyes, huge round ears with pale inner ear, rim
  // and fold, whisker pads with long whiskers, pointed snout with
  // nostrils, mouth line, jaw, chin and pale incisors, slim
  // forelegs and small hind feet with toe grooves and claws, and
  // the thin scaly ringed tail curving out behind. No hopping
  // hind feet or dark tail tuft of the gerbil.
  return [
    ellipsoidFine({ p: [-Z14, -Z18, 0], s: [Z68, Z3, Z56], f: Z35 }),
    ellipsoidLow({ p: [-Z34, -Z14, 0], s: [Z32, Z48, Z62], h: Z97, f: Z3 }),
    ellipsoid({ p: POS_NEG140200, s: [Z52, Z22, Z48], h: Z96, f: Z45 }),
    ellipsoidLow({ p: [-Z08, -Z28, 0], s: [Z52, Z24, Z56], h: U13, f: Z3 }),
    ellipsoid({ p: POS_14NEG1600, s: [Z36, Z34, Z52], h: U11, f: Z45 }),
    ...backRows(XS_301500, Z18),
    ...flankStrands(XS_32160014, -Z02, 0.439, SIZE_102009, Z92),
    ...flankStrands(XS_281204, -Z24, Z44, SIZE_101809, Z96),
    ...cheekStrands(Z14, -Z1, Z38, Z98),
    // head with huge round ears and pointed snout
    ellipsoidFine({ p: [Z28, -Z1, 0], s: [Z38, Z34, Z46] }),
    ...eyeFine(Z39, Z04, Z27),
    ...brow(Z38, Z11, Z28),
    ...rodentEars(Z14, Z3, Z32, [Z36, Z4, Z3], U15),
    ...whiskerPads(Z37, -Z07, Z18, U112),
    ...longWhiskers(-Z01),
    ...pointedSnout(-Z07, U11, Z38, Z26),
    ...incisors(-Z22),
    ...rodentLegs(Z24, -Z3, Z38, Z84),
    // thin scaly ringed tail curving out to x=-.5, z=.5, no tuft
    ellipsoidLow({ p: [-Z42, -Z18, Z14], s: [Z16, Z13, Z28], h: U128, f: Z9 }),
    ellipsoidLow({ p: [-Z45, -Z08, Z3], s: [Z1, Z11, Z28], h: U124, f: Z9 }),
    ellipsoidLow({ p: [-Z46, Z02, Z42], s: [Z08, Z09, Z16], h: U132, f: Z95 }),
    ...[[-Z44, -Z13, Z22], [-Z46, -Z03, Z36]].map(([x, y, z]) =>
      box({ p: [x, y, z], s: SIZE_7145, h: Z82, f: Z9 }),
    ),
    box({ p: [-Z47, Z02, Z42], s: SIZE_6814, h: U13, f: Z95 }),
  ]
}

/**
 * Eight jointed arthropod legs (round 106 slimming): coxa, rising
 * femur, knee with cap, long tibia with a pale band, tarsus and
 * claw — shared by the definitive escorpiao (low knees) and aranha
 * (high knees) so the secondary anatomy is authored once. Feet
 * y=-.5, outer faces z=+-.5; `pairs` is [attach, knee, foot] x.
 */
function arthropodLegs(
  pairs: readonly (readonly [number, number, number])[],
  kneeY: number,
  h: number,
) {
  return both(side =>
    pairs.flatMap(([attach, knee, foot]) => [
      box({ p: [attach, -Z24, side * Z31], s: [Z11, Z15, Z17], h: h + Z05, f: 0 }),
      box({
        p: [(attach + knee) / 2, (kneeY - Z18) / 2, side * Z35],
        s: [Z05, kneeY + Z24, Z05],
        r: [side * -Z28, 0, (attach - knee) * U12],
        h,
        f: Z15,
      }),
      box({ p: [knee, kneeY, side * Z42], s: [Z1, Z13, Z16], h: h - Z08, f: Z2 }),
      box({ p: [knee, kneeY + Z11, side * Z42], s: [Z05, Z06, Z07], h: h + Z18, f: Z2 }),
      box({
        p: [(knee + foot) / 2, (kneeY - Z44) / 2, side * Z44],
        s: [Z04, kneeY + Z44, Z04],
        r: [side * Z06, 0, (knee - foot) * Z9],
        h: h - Z04,
        f: 0,
      }),
      box({ p: [(knee + foot) / 2, -Z18, side * Z46], s: SIZE_070607, h: U135, f: 0 }),
      box({ p: [foot, -Z465, side * Z44], s: [Z14, Z07, Z11], h: h - Z12, f: 0 }),
      cone({
        p: [foot + Math.sign(foot) * Z08, -Z47, side * Z44],
        s: SIZE_03507035,
        r: [0, 0, -Math.sign(foot) * (Q + Z2)],
        h: Z45,
        f: 0,
      }),
    ]),
  )
}

function escorpiao(): BufferGeometry[] {
  // Definitive model (round 106): smoother masses and secondary
  // anatomy inside the same envelope — flat mesosoma with tergite
  // plates, segment bands and a median ridge, spiracles on the
  // flanks, pale belly with pectine combs, carapace with grooves,
  // median and lateral eyes under a crest, chelicerae with fingers,
  // huge pedipalps with coxa, femur, patella, ridged palm with
  // setae, fixed and movable fingers with teeth, eight jointed
  // legs, and the five-segment metasoma arched over the back with
  // keels, telson vesicle and a forward-curving stinger. Claw and
  // chelicera tips x=.5, rear x=-.5, tail y=.5, palms/feet z=+-.5
  // and belly/feet y=-.5. No wings or antennae.
  const tail: readonly (readonly [number, number])[] = [
    [-Z4, -Z04], [-Z42, Z14], [-Z34, Z3], [-Z19, Z39], [-Z01, Z42],
  ]
  return [
    ellipsoidLow({ p: POS_NEG121800, s: [Z62, Z42, Z66], f: Z3 }),
    box({ p: [-Z38, -Z2, 0], s: [Z24, Z36, Z56], h: Z96, f: Z3 }),
    box({ p: POS_NEG140000, s: [Z54, Z3, Z6], h: Z97, f: Z4 }),
    box({ p: VEC39_45, s: [Z66, Z12, Z56], h: U12, f: Z2 }),
    // tergite plates, dark segment bands and the median ridge
    ...[-Z32, -Z2, -Z08, Z04].map((x, i) =>
      box({ p: [x, Z02, 0], s: [Z13, Z2, Z62], h: i % 2 ? Z94 : U104, f: Z45 }),
    ),
    ...[-Z26, -Z14, -Z02].map(x =>
      box({ p: [x, 0.0, 0], s: [N35, Z3, Z68], h: Z58, f: Z45 }),
    ),
    ...[-Z26, -Z1, Z04].map(x =>
      box({ p: [x, Z13, 0], s: [Z06, Z06, Z1], h: Z55, f: Z5 }),
    ),
    ...both(side => [
      box({ p: [-Z14, -Z28, side * Z36], s: [Z5, Z14, Z08], h: Z9, f: Z35 }),
      ...[-Z24, -Z08].map(x =>
        box({ p: [x, -Z3, side * Z41], s: [Z05, Z05, Z04], h: Z4, f: Z35 }),
      ),
      // pectine comb under the belly, teeth in a row
      box({ p: [Z05, -Z45, side * Z17], s: [Z26, Z06, Z09], h: U132, f: Z2 }),
      ...[-Z02, Z06, Z14].map(x =>
        box({ p: [x, -Z47, side * Z24], s: [Z04, Z06, Z05], h: U118, f: Z2 }),
      ),
    ]),
    // carapace with grooves, median crest and eye rows
    ellipsoidLow({ p: [Z18, -Z14, 0], s: [Z36, Z4, Z62] }),
    box({ p: [Z2, Z04, 0], s: [Z34, Z1, Z56], h: Z92, f: Z5 }),
    ...both(side => [
      box({ p: [Z16, Z08, side * Z16], s: [Z26, Z04, Z05], r: [0, side * Z3, 0], h: Z62, f: Z5 }),
      box({ p: [Z24, Z12, side * Z07], s: SIZE_CUBE_06, h: Z08 }),
      ...[Z2, Z26, Z32].map(z =>
        box({ p: [Z32, Z02, side * z], s: [N45, Z05, N45], h: Z08 }),
      ),
      // chelicera with two small fingers to x=.5
      cone({ p: [Z4, -Z22, side * Z09], s: [Z16, Z09, Z09], r: ROT_TIP_X, h: Z6, f: Z9 }),
      box({ p: [Z46, -Z17, side * Z09], s: SIZE_855, h: Z5, f: Z9 }),
      box({ p: [Z45, -Z27, side * Z09], s: [Z1, N45, Z05], h: Z5, f: Z9 }),
      // huge pedipalp: coxa, femur, patella and ridged palm
      box({ p: [Z24, -Z3, side * Z3], s: [Z22, Z22, Z24], h: Z88, f: Z5 }),
      box({ p: [Z3, -Z18, side * Z38], s: [Z28, Z13, Z14], r: [0, side * -Z35, 0], h: Z85, f: Z7 }),
      box({ p: [Z38, -Z06, side * Z34], s: [Z2, Z26, Z26], h: Z9, f: Z8 }),
      box({ p: [Z34, -Z02, side * Z32], s: [Z26, Z36, Z34], h: Z97, f: Z9 }),
      box({ p: [Z3, Z13, side * Z32], s: SIZE_200507, h: Z68, f: Z9 }),
      box({ p: [Z28, -Z02, side * Z47], s: [Z18, Z2, Z05], h: Z78, f: Z9 }),
      ...[Z24, Z34].map(x =>
        box({ p: [x, Z08, side * Z44], s: SIZE_03103, r: rotX(side, Z3), h: U13, f: Z95 }),
      ),
      // fixed finger to x=.5, movable finger and teeth between
      box({ p: [Z46, Z06, side * Z38], s: [Z08, Z09, Z2], h: Z7, f: Z95 }),
      box({ p: [Z42, -Z14, side * Z26], s: SIZE_100818, r: [0, side * Z25, 0], h: Z72, f: Z95 }),
      ...[Z33, Z41].map(z =>
        box({ p: [Z47, -Z03, side * z], s: SIZE_654, h: Z5, f: Z95 }),
      ),
    ]),
    box({ p: [Z24, Z17, 0], s: [Z12, Z05, Z26], h: Z7, f: Z6 }),
    // eight walking legs, low knees
    ...arthropodLegs(
      [[Z16, Z22, Z28], VEC39_54, [-Z08, -Z1, -Z14], [-Z2, -Z26, -Z34]],
      -Z04,
      Z74,
    ),
    // five-segment metasoma arched over the back, keels on each
    ...tail.flatMap(([x, y], i) => [
      ellipsoidLow({ p: [x, y, 0], s: [Z16, Z16, Z17], h: i % 2 ? Z9 : U102, f: Z9 }),
      box({ p: [x, y + (i < 3 ? Z07 : Z03), 0], s: SIZE_856, h: Z58, f: Z9 }),
      ...both(side =>
        box({ p: [x, y, side * Z09], s: [Z07, Z09, Z04], h: Z66, f: Z9 }),
      ),
    ]),
    // telson vesicle with ridges and the forward-curving stinger
    box({ p: [Z13, Z39, 0], s: [Z16, Z18, Z15], h: Z82, f: Z95 }),
    ...both(side =>
      box({ p: [Z12, Z44, side * Z06], s: [Z12, Z05, Z05], h: Z6, f: Z95 }),
    ),
    cone({ p: [Z2, Z29, 0], s: [Z07, Z26, Z07], r: [0, 0, -2.73], h: Z42, f: Z95 }),
  ]
}

function aranha(): BufferGeometry[] {
  // Definitive model (round 106): smoother masses and secondary
  // anatomy inside the same envelope — round abdomen with a pale
  // dorsal mark, chevrons, setae rows on the flanks, pale belly
  // and segmented spinnerets, narrow pedicel, cephalothorax with
  // median groove and radial striae, eight eyes in two rows under
  // a crest, chelicerae with curved fangs and a tooth row,
  // segmented pedipalps with a bulb, and eight long arched legs
  // with high capped knees, pale bands, tarsi and claws.
  // Pedipalps x=.5, abdomen x=-.5, knees y=.5, feet z=+-.5 and
  // y=-.5. No wings or antennae.
  return [
    ellipsoidFine({ p: [-Z24, -Z04, 0], s: [Z52, Z66, Z66], f: Z4 }),
    ellipsoidLow({ p: [-Z42, -Z16, 0], s: [Z16, Z44, Z48], h: Z95, f: Z4 }),
    ellipsoid({ p: [-Z26, Z14, 0], s: [Z42, Z4, Z56], h: Z97, f: Z45 }),
    ellipsoidLow({ p: [-Z28, Z26, 0], s: [Z34, Z16, Z36], h: U145, f: Z5 }),
    box({ p: [-Z24, -Z42, 0], s: [Z42, Z16, Z46], h: U115, f: Z3 }),
    // chevron bands over the dorsal mark
    ...[-Z38, -Z28, -Z18].map(x =>
      box({ p: [x, Z3, 0], s: [Z04, Z1, Z34], h: Z62, f: Z5 }),
    ),
    ...flankStrands([-Z4, -Z28, -Z16], -Z06, Z36, [Z09, Z22, Z09], Z9),
    ...flankStrands([-Z34, -Z22], -Z26, Z34, [Z09, Z18, Z09], Z96),
    // segmented spinnerets at the rear tip
    ...both(side => [
      cone({ p: [-Z44, -Z26, side * Z09], s: [Z09, Z12, Z09], r: ROT_TIP_NEG_X, h: Z7, f: Z8 }),
      box({ p: [-Z47, -Z26, side * Z09], s: [Z06, Z07, Z07], h: Z58, f: Z8 }),
      box({ p: [-Z45, -Z36, side * Z05], s: [Z08, Z06, Z06], h: Z64, f: Z8 }),
    ]),
    // narrow pedicel and cephalothorax with groove and striae
    box({ p: [0.0, -Z16, 0], s: [Z14, Z2, Z22], h: Z8, f: Z55 }),
    ellipsoidFine({ p: VEC39_35, s: [Z38, Z46, Z54], h: Z92, f: Z6 }),
    box({ p: POS_101200, s: [Z28, Z06, Z08], h: Z6, f: Z6 }),
    ...both(side =>
      [Z02, Z12, Z22].map(x =>
        box({ p: [x, Z04, side * Z24], s: SIZE_5146, r: [side * Z35, 0, Z2], h: Z7, f: Z6 }),
      ),
    ),
    box({ p: [Z32, -Z08, 0], s: [Z16, Z34, Z38], h: Z86, f: Z9 }),
    // eight eyes in two rows under a crest
    box({ p: [Z38, Z1, 0], s: [Z08, Z05, Z36], h: Z66, f: Z9 }),
    ...[-Z13, -N45, N45, Z13].flatMap(z => [
      box({ p: [Z41, Z04, z], s: [Z04, Z06, N55], h: Z08 }),
      box({ p: [Z4, -Z05, z * U115], s: SIZE_040505, h: Z14 }),
    ]),
    ...both(side => [
      // chelicera with curved fang and tooth row
      ellipsoidLow({ p: [Z36, -Z24, side * Z1], s: SIZE_162616, h: Z78, f: Z9 }),
      cone({ p: [Z4, -Z38, side * Z1], s: SIZE_07207, r: [0, 0, 2.85], h: Z42, f: Z9 }),
      ...[-Z3, -Z36].map(y =>
        box({ p: [Z43, y, side * Z1], s: SIZE_CUBE_04, h: U125, f: Z9 }),
      ),
      // segmented pedipalp with a bulb tip reaching x=.5
      box({ p: [Z34, -Z3, side * Z2], s: [Z2, Z09, Z09], r: [0, side * -Z25, Z25], h: Z74, f: Z85 }),
      box({ p: [Z42, -Z34, side * Z24], s: [Z12, Z08, Z08], r: [0, side * -Z2, Z1], h: Z68, f: Z9 }),
      ellipsoidLow({ p: [Z45, -Z37, side * Z26], s: [Z1, Z14, Z12], h: Z6, f: Z95 }),
      box({ p: [Z47, -Z3, side * Z26], s: SIZE_668, h: Z5, f: Z95 }),
    ]),
    // eight long arched legs, high knees to y=.5
    ...arthropodLegs(
      [[Z18, Z28, Z38], [Z06, Z1, Z14], [-Z06, -Z1, -Z16], [-Z18, -Z28, -Z38]],
      Z36,
      Z78,
    ),
  ]
}

/** Long toes ending in huge pale adhesive discs (round 106
 *  slimming): fore and hind feet of the definitive perereca. */
function toeDiscs(side: number, z: number, x: number, w: number, h: number, dzs: readonly number[]) {
  return dzs.flatMap(dz => [
    box({ p: [x, -Z46, side * z + dz], s: [w, Z05, N35], h, f: 0 }),
    cone({ p: [Z45, -Z43, side * z + dz], s: [Z1, Z09, Z08], h: U158, f: 0 }),
  ])
}

function perereca(): BufferGeometry[] {
  // Definitive model (round 106): smoother masses and secondary
  // anatomy inside the same envelope — slim smooth body with a
  // pale lateral stripe, flank folds, dorsal spots, pale belly
  // and throat with folds, wide flat head with brow ridges, huge
  // bulging eyes in turrets with eyelids, ring and horizontal
  // pupil, round tympanum discs with rims, nostrils, wide mouth
  // and jaw, slim forelegs with wrists and four long toes, long
  // folded hind thighs with muscles and calves, long unwebbed
  // hind feet and huge pale adhesive discs on every toe tip.
  // Toe discs x=.5, thighs x=-.5, eyes y=.5, tympanum/thighs
  // z=+-.5 and belly/feet y=-.5. No warts, parotoid glands or
  // the frog's webbing.
  return [
    ellipsoidFine({ p: [-Z14, Z12, 0], s: [Z38, Z86, Z26], r: ROT_Z_55, f: Z3 }),
    ellipsoidLow({ p: [-Z4, -Z16, 0], s: [Z2, Z4, Z28], h: Z95, f: Z3 }),
    ellipsoid({ p: [-Z08, Z26, 0], s: [Z34, Z42, Z26], r: ROT_Z_40, h: Z97, f: Z4 }),
    box({ p: [Z04, -Z18, 0], s: [Z36, Z08, Z28], h: U138, f: Z2 }),
    ellipsoid({ p: [Z18, Z02, 0], s: [Z3, Z52, Z28], h: U11, f: Z45 }),
    ellipsoidLow({ p: [Z26, -Z14, 0], s: [Z28, Z22, Z28], h: U13, f: Z5 }),
    ...[[-Z3, Z22, Z12], [-Z14, Z27, -Z14], [0.0, Z24, Z16]].map(([x, y, z]) =>
      box({ p: [x, y, z], s: [Z13, Z11, Z13], h: Z76, f: Z5 }),
    ),
    ...both(side => [
      // pale lateral stripe along the flank, out to z=+-.5
      box({ p: [-Z02, Z1, side * Z45], s: [Z42, Z08, Z1], r: ROT_Z_40, h: 1.52, f: Z45 }),
      box({ p: [-Z16, -Z18, side * Z43], s: [Z3, Z22, Z1], r: [side * Z12, 0, Z08], h: Z92, f: Z35 }),
    ]),
    ...flankStrands(XS_281204, -Z24, 0.439, [Z1, Z15, Z09], Z96),
    // wide flat head with huge eye turrets and tympanum discs
    ellipsoidFine({ p: [Z3, Z22, 0], s: [Z32, Z5, Z28] }),
    box({ p: [Z29, Z24, 0], s: [Z26, Z07, Z42], h: Z94 }),
    ...eyeFine(Z39, Z36, Z32),
    ...brow(Z37, Z44, Z3, Z12, Z8),
    ...both(side => [
      ellipsoidLow({ p: [Z28, Z34, side * Z24], s: [Z22, Z32, Z24], h: Z74 }),
      box({ p: [Z28, Z46, side * Z27], s: [Z22, Z08, Z26], h: Z62 }),
      box({ p: [Z43, Z36, side * Z32], s: [Z05, N45, Z17], h: Z08 }),
      ellipsoidLow({ p: [Z06, Z06, side * Z42], s: SIZE_203216, h: Z66, f: Z8 }),
      box({ p: [Z06, Z24, side * Z46], s: SIZE_240506, h: Z5, f: Z8 }),
      box({ p: [Z06, -Z12, side * Z46], s: SIZE_240506, h: Z5, f: Z8 }),
      box({ p: [Z48, Z05, side * Z13], s: SIZE_CUBE_04, h: Z2 }),
    ]),
    box({ p: [Z47, -Z08, 0], s: [Z06, Z05, Z44], h: Z35 }),
    box({ p: [Z41, -Z18, 0], s: [Z16, Z1, Z4], h: U116 }),
    ...fringe(Z37, -Z36, Z17, U12),
    // slim forelegs and long folded hind legs, discs on every toe
    ...both(side => [
      limbFine({ p: [Z29, -Z22, side * Z36], s: [Z08, Z56, Z11], h: Z9, f: 0 }),
      box({ p: [Z3, -Z44, side * Z38], s: [Z12, Z07, Z18], h: Z82, f: 0 }),
      box({ p: [Z37, -Z46, side * Z36], s: [Z22, Z08, Z2], h: Z86, f: 0 }),
      ellipsoid({ p: [-Z34, -Z1, side * Z38], s: [Z26, Z72, Z24], h: Z94, f: Z2 }),
      box({ p: [-Z44, -Z22, side * Z36], s: [Z12, Z4, Z28], h: Z94, f: Z2 }),
      ellipsoidLow({ p: [-Z06, -Z37, side * Z4], s: [Z38, Z22, Z2], h: Z88, f: Z05 }),
      box({ p: [Z04, -Z43, side * Z42], s: [Z46, Z14, Z16], h: Z88, f: 0 }),
      box({ p: [Z31, -Z46, side * Z4], s: [Z34, Z08, Z18], h: Z92, f: 0 }),
      // long toes ending in huge pale adhesive discs: the signal
      ...toeDiscs(side, Z36, Z43, Z12, Z9, [-Z07, -0.023, 0.023, Z07]),
      ...toeDiscs(side, Z4, Z44, Z1, Z92, XS_06020206),
    ]),
  ]
}

/** Six jointed insect legs (round 107 slimming): coxa, rising femur,
 *  capped knee, long tibia with a pale band and spine, tarsus and
 *  claw — shared by the definitive bicho-pau (high knees, twig body
 *  held clear of the ground) and borboleta (low knees under the
 *  thorax). Feet y=-.5, outer faces z=+-.5; `pairs` is
 *  [attach, knee, foot] x and `attachY` the coxa height. */
function insectLegsFine(
  pairs: readonly (readonly [number, number, number])[],
  attachY: number,
  kneeY: number,
  h: number,
) {
  return both(side =>
    pairs.flatMap(([attach, knee, foot]) => [
      box({ p: [attach, attachY, side * Z15], s: [Z09, Z13, Z15], h: h + Z05, f: Z3 }),
      box({
        p: [(attach + knee) / 2, (attachY + kneeY) / 2, side * Z24],
        s: [N45, kneeY - attachY + Z34, N45],
        r: [side * Z62, 0, (attach - knee) * U11],
        h,
        f: Z2,
      }),
      box({ p: [knee, kneeY, side * Z38], s: [Z08, Z11, Z13], h: h - Z08, f: Z25 }),
      box({ p: [knee, kneeY + Z09, side * Z38], s: [N45, Z05, Z06], h: h + Z18, f: Z25 }),
      box({
        p: [(knee + foot) / 2, (kneeY - Z44) / 2, side * Z43],
        s: [N35, kneeY + Z52, N35],
        r: [side * Z1, 0, (knee - foot) * Z9],
        h: h - Z04,
        f: 0,
      }),
      box({ p: [(knee + foot) / 2, -Z16, side * Z45], s: [Z06, N55, Z06], h: U132, f: 0 }),
      cone({
        p: [(knee + foot) / 2, -Z28, side * Z46],
        s: SIZE_383,
        r: rotX(side, Z7),
        h: Z5,
        f: 0,
      }),
      box({ p: [foot, -Z465, side * Z44], s: [Z14, Z07, Z11], h: h - Z12, f: 0 }),
      cone({
        p: [foot + Math.sign(foot || 1) * Z08, -Z47, side * Z44],
        s: SIZE_03507035,
        r: [0, 0, -Math.sign(foot || 1) * (Q + Z2)],
        h: Z45,
        f: 0,
      }),
    ]),
  )
}

function bichoPau(): BufferGeometry[] {
  // Definitive model (round 107): smoother masses and secondary
  // anatomy inside the same envelope — segmented twig abdomen with
  // dark segment bands, dorsal ridge, pale lateral stripe, flank
  // spines and cerci, three thorax segments with small wing buds,
  // head with compound eyes, palps, mouthparts and long segmented
  // thread antennae, and six very long jointed legs with capped
  // knees, banded tibiae, spines, tarsi and claws. Antenna tips
  // x/y/z=.5, cerci x=-.5 and feet y=-.5. No wings, raptorial
  // forelegs or upright prothorax of the mantis.
  return [
    ellipsoid({ p: POS_NEG140000, s: [Z72, Z19, Z19], f: Z5 }),
    ...[-Z4, -Z28, -Z16, -Z04, Z08].map((x, i) =>
      ellipsoidLow({
        p: [x, Z02 + i * Z012, 0],
        s: [Z17, Z16 - (i < 2 ? Z02 : 0), Z16],
        h: i % 2 ? Z92 : U104,
        f: Z55,
      }),
    ),
    ...[-Z34, -Z22, -Z1, Z02].map(x =>
      box({ p: [x, N45, 0], s: [Z03, Z16, Z16], h: Z58, f: Z55 }),
    ),
    ...[-Z36, -Z2, -Z04, Z12].map(x =>
      box({ p: [x, Z1, 0], s: [Z09, Z05, Z05], h: Z62, f: Z6 }),
    ),
    ...both(side => [
      box({ p: [-Z14, 0.0, side * N75], s: [Z62, N35, Z04], h: U128, f: Z55 }),
      ...XS_NEG301402.flatMap(x => [
        box({ p: [x, -Z05, side * Z07], s: SIZE_584, h: Z7, f: Z55 }),
        cone({
          p: [x, Z08, side * Z09],
          s: SIZE_040904,
          r: [side * Z8, 0, Z3],
          h: Z55,
          f: Z6,
        }),
      ]),
      cone({
        p: [-Z45, -Z04, side * Z05],
        s: SIZE_051005,
        r: [0, 0, Q + Z25],
        h: Z66,
        f: Z9,
      }),
    ]),
    ...XS_NEG321600.map(x =>
      cone({ p: [x, Z13, 0], s: SIZE_041004, r: ROT_Z_35, h: Z52, f: Z65 }),
    ),
    ...both(side =>
      ellipsoidLow({ p: [-Z14, -Z04, side * Z06], s: [Z58, Z12, Z1], h: Z96, f: Z5 }),
    ),
    // three thorax segments with small wing buds on the rear pair
    ellipsoidLow({ p: [Z2, Z08, 0], s: [Z24, Z18, Z18], f: Z65 }),
    ellipsoidLow({ p: POS_301000, s: SIZE_182020, h: Z96, f: Z7 }),
    ellipsoidLow({ p: POS_120600, s: [Z18, Z16, Z16], h: Z94, f: Z6 }),
    ...both(side =>
      box({
        p: [Z16, Z14, side * Z09],
        s: [Z24, Z04, Z08],
        r: [side * Z2, 0, Z1],
        h: Z78,
        f: Z75,
      }),
    ),
    // head with compound eyes, palps and mouthparts
    ellipsoidFine({ p: [Z4, Z14, 0], s: [Z2, Z24, Z24] }),
    box({ p: [Z4, Z26, 0], s: [Z14, Z05, Z18], h: Z9 }),
    ...compoundEyes(Z43, Z18, Z1, [Z11, Z17, Z1]),
    box({ p: [Z48, Z06, 0], s: [Z04, Z08, Z12], h: Z66 }),
    ...both(side => [
      box({ p: [Z47, Z18, side * Z12], s: [Z04, Z06, Z04], h: Z08 }),
      cone({
        p: [Z44, Z02, side * Z06],
        s: SIZE_051005,
        r: ROT_TIP_X_30,
        h: Z6,
        f: Z9,
      }),
      box({ p: [Z45, Z08, side * Z05], s: SIZE_856, h: Z7, f: Z9 }),
      // long segmented thread antenna sweeping to the corner
      box({
        p: [Z42, Z3, side * Z16],
        s: [N25, Z28, N25],
        r: [side * Z55, 0, -Z3],
        h: Z5,
      }),
      box({
        p: [Z45, Z38, side * Z32],
        s: [Z02, Z26, Z02],
        r: [side * Z75, 0, -Z2],
        h: Z48,
      }),
      box({ p: [Z48, Z47, side * Z465], s: [Z04, Z06, Z07], h: Z45 }),
      ...[Z34, Z4].map(y =>
        box({ p: [Z44, y, side * (Z24 + (y - Z34) * U16)], s: SIZE_EYE_DOT, h: Z72 }),
      ),
    ]),
    // six very long jointed legs, high capped knees
    ...insectLegsFine(
      [[Z3, Z38, Z38], [Z05, Z06, Z02], [-Z22, -Z3, -Z38]],
      Z02,
      Z3,
      Z8,
    ),
  ]
}

function musaranho(): BufferGeometry[] {
  // Definitive model (round 107): smoother masses and secondary
  // anatomy inside the same envelope — velvety low body with
  // dorsal and flank fur rows, pale belly and cheek strands, head
  // with minute ringed eyes, small ears tucked in the fur with
  // pale inner ear, long mobile pointed snout with nose, nostrils,
  // mouth line, jaw and chin, whisker pads with long whiskers,
  // small pointed teeth, short legs with five-toed feet, toe
  // grooves and claws, and the thin medium tail curving out in
  // segments with bands, no tuft or rings. Nose x=.5, tail x=-.5,
  // ears y=.5, whiskers/tail z=.5 and belly/feet y=-.5. No huge
  // ears or scaly ringed tail of the mouse.
  return [
    ellipsoidFine({ p: [-Z14, Z08, 0], s: [Z56, Z74, Z32], f: Z35 }),
    ellipsoidLow({ p: POS_NEG03680, s: [Z28, Z72, Z34], h: Z97, f: Z4 }),
    ellipsoid({ p: [-Z14, Z26, 0], s: [Z46, Z3, Z28], h: Z94, f: Z45 }),
    ellipsoidLow({ p: [-Z08, -Z24, 0], s: [Z5, Z16, Z3], h: U13, f: Z3 }),
    ellipsoid({ p: [Z1, 0.0, 0], s: [Z34, Z44, Z28], h: U108, f: Z45 }),
    ...backRows(XS_301500, Z4),
    ...flankStrands(XS_32160014, Z06, Z26, SIZE_102009, Z92),
    ...flankStrands(XS_281204, -Z18, Z27, [Z1, Z17, Z09], Z98),
    ...cheekStrands(Z12, Z02, Z24, Z98),
    // head with minute eyes and small tucked ears
    ellipsoidFine({ p: [Z27, -Z16, 0], s: [Z36, Z32, Z22] }),
    box({ p: [Z27, Z18, 0], s: [Z26, Z08, Z24], r: ROT_Z_08, h: Z94 }),
    ...eyeFine(Z37, Z08, Z13),
    ...brow(Z36, Z14, Z14, Z07, Z86),
    ...smallEars(Z12, Z4, Z18, Z8, U135),
    ...both(side => box({ p: [Z1, Z47, side * Z18], s: [Z08, Z06, Z07], h: Z72 })),
    ...whiskerPads(Z34, -Z08, Z11, U105),
    ...longWhiskers(-Z01),
    ...pointedSnout(-Z1, U108, U15, Z22),
    ...both(side =>
      cone({
        p: [Z46, -Z16, side * Z04],
        s: SIZE_03509035,
        r: [0, 0, 2 * Q - Z2],
        h: U14,
      }),
    ),
    ...rodentLegs(Z22, -Z3, Z3, Z85),
    // thin medium tail curving out in segments, bands, no tuft
    ellipsoidLow({ p: [-Z4, -Z12, Z12], s: [Z2, Z14, Z26], h: U105, f: Z9 }),
    ellipsoidLow({ p: [-Z44, -Z02, Z28], s: [Z12, Z11, Z28], h: U102, f: Z9 }),
    ellipsoidLow({ p: [-Z46, Z08, Z4], s: [Z08, Z09, Z18], h: U108, f: Z95 }),
    ...[[-Z42, -Z07, Z2], [-Z45, Z03, Z34]].map(([x, y, z]) =>
      box({ p: [x, y, z], s: [Z06, Z13, Z05], h: Z8, f: Z9 }),
    ),
    box({ p: [-Z47, Z1, Z44], s: [Z06, Z07, Z12], f: Z95 }),
  ]
}

function borboleta(): BufferGeometry[] {
  // Definitive model (round 107): smoother masses and secondary
  // anatomy inside the same envelope — segmented abdomen with
  // dark bands tapering behind a fuzzy thorax, head with huge
  // compound eyes, palps, curled proboscis and clubbed antennae
  // with segmented stalks, four broad wings open in a shallow V
  // with dark margins, pale spots, ringed eyespots with dark
  // centres, radiating veins and scalloped rear fringe, and six
  // slender jointed legs. Antenna clubs x/y=.5, abdomen x=-.5,
  // wing edges z=+-.5 and feet y=-.5. No tent-folded wings or
  // feathery antennae of the moth.
  return [
    ...segmentedAbdomen([-Z38, -Z26, -Z14, -Z02], -Z1, Z02, SIZE_202020, Z015, Z6),
    ...abdomenBands([-Z32, -Z2, -Z08], [Z03, Z2, Z2], Z58),
    cone({ p: [-Z44, -Z12, 0], s: [Z1, Z12, Z12], r: ROT_TIP_NEG_X, h: Z85, f: Z8 }),
    // fuzzy thorax and head
    ellipsoidFine({ p: [Z08, -Z02, 0], s: [Z34, Z42, Z38], f: Z7 }),
    box({ p: [Z02, -Z38, 0], s: [Z3, Z24, Z22], h: U112, f: Z4 }),
    ellipsoidFine({ p: [Z3, Z08, 0], s: [Z26, Z36, Z4] }),
    ...compoundEyes(Z36, Z14, Z17, SIZE_162616),
    // curled proboscis and palps under the head
    cone({ p: [Z42, -Z12, 0], s: SIZE_091609, r: ROT_Z_260, h: Z55 }),
    ...both(side => [
      box({ p: [Z44, Z16, side * Z2], s: SIZE_050805, h: Z08 }),
      cone({
        p: [Z44, -Z06, side * Z1],
        s: SIZE_061206,
        r: ROT_TIP_X_25,
        h: Z62,
        f: Z9,
      }),
      // clubbed antenna: segmented stalk, swollen tip at the corner
      box({
        p: [Z38, Z3, side * Z18],
        s: [Z03, Z42, Z03],
        r: [side * Z55, 0, -Z35],
        h: Z6,
      }),
      ...[Z3, Z38].map(y =>
        box({ p: [Z4 + (y - Z3) * Z5, y, side * (Z2 + (y - Z3) * U12)], s: SIZE_CUBE_045, h: Z78 }),
      ),
      ellipsoidLow({ p: [Z45, Z45, side * Z3], s: SIZE_101012, h: Z5 }),
      // broad forewing swept forward, hindwing swept back, in a V
      ellipsoidLow({
        p: [Z08, Z2, side * Z22],
        s: [Z6, Z12, Z44],
        r: [side * -Z55, side * Z38, 0],
        h: U105,
        f: Z95,
      }),
      ellipsoidLow({
        p: [-Z22, Z08, side * Z23],
        s: [Z44, Z1, Z42],
        r: [side * -Z45, side * -Z3, 0],
        h: Z98,
        f: Z9,
      }),
      box({
        p: [Z1, Z24, side * Z2],
        s: [Z44, Z04, Z3],
        r: [side * -Z55, side * Z38, 0],
        h: U116,
        f: Z95,
      }),
      // dark wing margins and pale spots along them
      box({
        p: [Z18, Z28, side * Z4],
        s: [Z36, Z05, Z08],
        r: [0, side * Z35, 0],
        h: Z5,
        f: Z95,
      }),
      box({ p: [-Z3, Z06, side * Z46], s: [Z32, Z05, Z08], h: Z5, f: Z9 }),
      ...[Z3, Z14, -Z02].map(x =>
        box({ p: [x, Z31, side * Z41], s: SIZE_746, h: U145, f: Z95 }),
      ),
      ...[-Z38, -Z22].map(x =>
        box({ p: [x, Z02, side * Z47], s: SIZE_746, h: U142, f: Z9 }),
      ),
      // ringed eyespots with dark centres on both wing pairs
      box({
        p: [Z16, Z3, side * Z32],
        s: [Z15, Z05, Z15],
        r: [0, side * Z38, 0],
        h: U132,
        f: Z95,
      }),
      box({
        p: [Z16, Z325, side * Z32],
        s: [N75, Z04, N75],
        r: [0, side * Z38, 0],
        h: Z42,
        f: Z95,
      }),
      box({
        p: [-Z26, Z16, side * Z32],
        s: [Z14, Z05, Z14],
        r: [0, side * -Z3, 0],
        h: U13,
        f: Z9,
      }),
      box({
        p: [-Z26, Z185, side * Z32],
        s: [N65, Z04, N65],
        r: [0, side * -Z3, 0],
        h: Z42,
        f: Z9,
      }),
      // veins radiating from the thorax across both wings
      ...[Z34, Z16, -Z02, -Z2, -Z36].map(x =>
        box({
          p: [x, Z24 - Math.abs(x) * Z12, side * Z3],
          s: SIZE_25334,
          r: [0, side * (x > 0 ? Z45 : -Z35), 0],
          h: Z6,
          f: Z92,
        }),
      ),
      // scalloped fringe along the rear wing edge
      ...[-Z4, -Z26].map(x =>
        box({ p: [x, Z02, side * Z44], s: [Z08, Z04, Z1], h: Z72, f: Z9 }),
      ),
    ]),
    // six slender jointed legs, low knees under the thorax
    ...insectLegsFine(
      [[Z18, Z24, Z3], [Z02, Z04, Z06], [-Z14, -Z18, -Z24]],
      -Z2,
      -Z04,
      Z68,
    ),
  ]
}

/** Segmented insect abdomen (round 108 slimming): alternating-shade
 *  ellipsoid segments tapering or swelling toward the thorax —
 *  shared by the definitive borboleta (migrated, geometry
 *  identical), louva-a-deus and mariposa. */
function segmentedAbdomen(
  xs: readonly number[],
  y: number,
  dy: number,
  s: Vec3,
  shrink: number,
  f: number,
) {
  return xs.map((x, i) =>
    ellipsoidLow({
      p: [x, y + i * dy, 0],
      s: [s[0], s[1] - i * shrink, s[2] - i * shrink],
      h: i % 2 ? Z9 : U102,
      f,
    }),
  )
}

function louvaADeus(): BufferGeometry[] {
  // Definitive model (round 108): smoother masses and secondary
  // anatomy inside the same envelope — segmented abdomen sloping
  // down behind folded wings with dark edge, veins and fringe,
  // long upright prothorax with segment bands and ventral keel,
  // triangular head with huge compound eyes, pseudopupils, three
  // ocelli, mouthparts, palps and segmented thread antennae, the
  // raptorial forelegs folded in prayer (long coxa, thick femur
  // with groove, tibia folded back against it, spined inner faces,
  // hooked tarsus and claw) and four jointed walking legs.
  // Mouth/antenna/spine tips x=.5, cerci/wing tips x=-.5,
  // eyes/antennae y=.5, eyes z=+-.5 and feet y=-.5. No twig body
  // or six walking legs of the stick insect.
  return [
    ...segmentedAbdomen([-Z38, -Z27, -Z16, -Z05], -Z17, Z05, [Z2, Z2, Z22], -Z012, Z55),
    ...abdomenBands([-Z325, -0.215, -Z105], [Z03, Z2, Z22], Z58, -Z095),
    cone({ p: [-Z44, -Z2, 0], s: [Z1, Z12, Z12], r: ROT_TIP_NEG_X, h: Z85, f: Z8 }),
    ...both(side => [
      box({ p: [-Z2, -Z1, side * Z11], s: [Z5, N35, Z04], h: U128, f: Z55 }),
      ...[-Z3, -Z16].map(x =>
        cone({ p: [x, -Z04, side * Z12], s: SIZE_040904, r: [side * Z8, 0, Z3], h: Z55, f: Z6 }),
      ),
      cone({ p: [-Z455, -Z24, side * Z06], s: [Z06, Z09, Z05], r: [0, 0, Q + Z25], h: Z66, f: Z9 }),
      // folded forewing and hindwing over the abdomen
      ellipsoidLow({ p: [-Z18, Z02, side * Z15], s: [Z64, Z1, Z3], r: [side * Z15, side * -Z06, Z1], h: U112, f: Z85 }),
      ellipsoidLow({ p: [-Z24, -Z06, side * Z17], s: [Z48, Z08, Z28], r: [side * Z25, 0, Z08], h: Z98, f: Z85 }),
      box({ p: [-Z18, Z07, side * Z29], s: [Z56, Z04, Z05], r: ROT_Z_10, h: Z6, f: Z85 }),
      ...[-Z38, -Z24, -Z1, Z04].map(x =>
        box({ p: [x, Z06, side * Z2], s: SIZE_25324, h: Z7, f: Z85 }),
      ),
      ...[-Z4].map(x =>
        box({ p: [x, -Z02, side * Z26], s: [Z07, Z04, Z12], h: Z75, f: Z85 }),
      ),
    ]),
    // thorax and long upright prothorax carrying the head high
    ellipsoidLow({ p: [Z04, 0.0, 0], s: [Z28, Z32, Z32], f: Z6 }),
    ellipsoidFine({ p: [Z18, Z18, 0], s: [Z2, Z52, Z2], r: ROT_Z_NEG_35, h: Z95, f: Z8 }),
    ...[Z02, Z16, Z3].map(y =>
      box({ p: [Z18 - (y - Z16) * Z35, y, 0], s: [Z16, N35, Z18], r: ROT_Z_NEG_35, h: Z7, f: Z8 }),
    ),
    box({ p: POS_241200, s: [Z05, Z4, Z06], r: ROT_Z_NEG_35, h: U125, f: Z8 }),
    // triangular head, pointed chin and mouthparts
    ellipsoidFine({ p: [Z36, Z34, 0], s: SIZE_263042 }),
    cone({ p: [Z42, Z22, 0], s: [Z16, Z2, Z24], r: ROT_TIP_DOWN, h: Z9 }),
    ...compoundEyes(Z34, Z38, Z3, VEC39_11),
    ...TOE_OFFSETS_06.map(z =>
      box({ p: [Z44, Z46, z], s: SIZE_040504, h: U15 }),
    ),
    box({ p: [Z47, Z26, 0], s: SIZE_6814, h: Z55 }),
    ...both(side => [
      box({ p: [Z34, Z38, side * Z475], s: [Z08, Z12, Z05], h: Z08 }),
      cone({ p: [Z45, Z2, side * Z07], s: SIZE_051005, r: ROT_TIP_X_30, h: Z6, f: Z9 }),
      box({ p: [Z45, Z3, side * Z1], s: SIZE_070404, h: Z7, f: Z9 }),
      // segmented thread antenna sweeping up and out
      box({ p: [Z4, Z42, side * Z2], s: [N25, Z14, N25], r: [side * Z6, 0, -Z45], h: Z5 }),
      ...[Z42, Z46].map(y =>
        box({ p: [y, y, side * (Z26 + (y - Z42) * 2)], s: SIZE_CUBE_035, h: Z72 }),
      ),
      box({ p: [Z46, Z48, side * Z34], s: SIZE_546, h: Z5 }),
      // raptorial foreleg in prayer: coxa down, femur up with
      // groove, tibia folded back, spines, hooked tarsus and claw
      box({ p: [Z26, -Z06, side * Z2], s: [Z07, Z4, Z07], r: [side * Z2, 0, Z22], h: Z85, f: Z7 }),
      ellipsoidLow({ p: [Z37, Z04, side * Z29], s: [Z13, Z46, Z11], r: ROT_Z_NEG_15, h: Z98, f: Z85 }),
      box({ p: [Z43, Z04, side * Z29], s: [Z03, Z36, Z05], r: ROT_Z_NEG_15, h: Z55, f: Z9 }),
      box({ p: [Z445, Z02, side * Z29], s: [Z05, Z4, Z05], r: ROT_Z_10, h: Z78, f: Z9 }),
      ...[-Z12, -Z02, Z08, Z18].map(y =>
        cone({ p: [Z46, y, side * Z29], s: SIZE_04508045, r: ROT_TIP_X, h: Z45, f: Z9 }),
      ),
      cone({ p: [Z42, Z28, side * Z29], s: SIZE_051205, r: ROT_Z_260, h: Z5, f: Z95 }),
      cone({ p: [Z46, Z32, side * Z29], s: SIZE_03508035, r: [0, 0, -2.2], h: Z4, f: Z95 }),
    ]),
    // four walking legs only: the front pair is the raptorial one
    ...insectLegsFine([[Z02, Z08, Z1], [-Z2, -Z28, -Z36]], -Z12, -Z02, Z8),
  ]
}

function mariposa(): BufferGeometry[] {
  // Definitive model (round 108): smoother masses and secondary
  // anatomy inside the same envelope — thick segmented abdomen
  // under tent-folded wings with transverse bands, ringed eyespot,
  // veins, pale spots and scalloped fringe, furry thorax with
  // crest, back and flank fur rows, head with huge compound eyes,
  // pseudopupils, short palps, curled proboscis and feathery
  // antennae (shaft with barbs, no club), and six jointed legs.
  // Palp/antenna tips x=.5, abdomen x=-.5, antennae y=.5, tent
  // wings z=+-.5 and belly/feet y=-.5. No open V wings or
  // clubbed antennae of the butterfly.
  return [
    ...segmentedAbdomen([-Z38, -Z27, -Z16, -Z05], -Z16, Z02, [Z2, Z26, Z26], -Z02, Z55),
    ...abdomenBands([-Z325, -0.215, -Z105], [Z03, Z28, Z28], Z58, -Z13),
    cone({ p: [-Z43, -Z17, 0], s: [Z1, Z14, Z16], r: ROT_TIP_NEG_X, h: Z9, f: Z8 }),
    // furry thorax with crest and fur rows, pale belly closing y=-.5
    ellipsoidFine({ p: [Z08, -Z02, 0], s: [Z36, Z48, Z46], f: Z7 }),
    ellipsoidLow({ p: [Z06, Z2, 0], s: [Z3, Z2, Z36], h: U118, f: Z8 }),
    ...flankStrands([-Z02, Z12], -Z08, Z24, [Z09, Z22, Z08], U105),
    box({ p: [Z08, -Z36, 0], s: [Z3, Z28, Z3], h: U112, f: Z4 }),
    // head with compound eyes, palps and curled proboscis
    ellipsoidFine({ p: POS_320800, s: [Z26, Z36, Z42] }),
    ...compoundEyes(Z38, Z14, Z2, [Z16, Z28, Z2]),
    cone({ p: [Z42, -Z14, 0], s: VEC39_22, r: ROT_Z_260, h: Z55 }),
    ...both(side => [
      box({ p: [Z44, Z14, side * Z24], s: SIZE_595, h: Z08 }),
      cone({ p: [Z425, -Z04, side * Z1], s: [Z08, Z14, Z07], r: ROT_TIP_X_20, h: Z8, f: Z9 }),
      // feathery antenna: central shaft with barbs, no club
      box({ p: [Z4, Z32, side * Z22], s: [Z03, Z3, Z03], r: [side * Z55, 0, -Z4], h: Z55 }),
      ...[0, 1, 2, 3, 4].map(i =>
        box({
          p: [Z33 + i * N28, Z22 + i * N55, side * (Z15 + i * Z05)],
          s: [Z14 - i * Z015, Z022, Z022],
          r: [0, side * -Z5, Z5],
          h: Z7,
        }),
      ),
      box({ p: [Z475, Z48, side * Z4], s: SIZE_546, h: Z5 }),
      // forewing folded tent-like down the side, hindwing beneath,
      // furry shoulder where the wings attach
      ellipsoidLow({ p: [-Z08, Z04, side * Z27], s: [Z68, Z13, Z46], r: [side * Z6, side * Z1, Z08], h: U105, f: Z9 }),
      ellipsoidLow({ p: [-Z26, -Z12, side * Z29], s: [Z46, Z11, Z42], r: [side * Z5, side * -Z08, Z05], h: Z95, f: Z85 }),
      ellipsoidLow({ p: [Z16, Z14, side * Z24], s: [Z24, Z16, Z24], r: rotX(side, Z5), h: U115, f: Z9 }),
      // transverse bands, ringed eyespot, veins, spots and fringe
      ...XS_NEG321600.map(x =>
        box({ p: [x, Z08, side * Z4], s: [Z05, Z05, Z2], r: rotX(side, Z6), h: Z55, f: Z9 }),
      ),
      box({ p: [Z02, Z16, side * Z38], s: [Z14, Z05, Z14], r: rotX(side, Z6), h: U135, f: Z9 }),
      box({ p: [Z02, Z19, side * Z4], s: SIZE_070407, r: rotX(side, Z6), h: Z42, f: Z9 }),
      ...XS_NEG281008.map(x =>
        box({ p: [x, Z02, side * Z38], s: [N25, Z03, Z22], r: rotX(side, Z6), h: Z62, f: Z9 }),
      ),
      ...[-Z18].map(x =>
        box({ p: [x, Z14, side * Z44], s: SIZE_647, h: U14, f: Z9 }),
      ),
      ...[-Z42, -Z28].map(x =>
        box({ p: [x, -Z16, side * Z42], s: [Z07, Z09, Z14], h: Z75, f: Z85 }),
      ),
    ]),
    ...insectLegsFine(
      [[Z2, Z26, Z32], [Z02, Z04, Z06], [-Z16, -Z24, -Z3]],
      -Z2,
      -Z06,
      Z72,
    ),
  ]
}


/**
 * Creeping foot shared by the definitive snail (round 108, migrated
 * with the same parts) and slug (round 109): broad foot, pale sole,
 * pointed tail, pedal waves and the fringed scalloped edge closing
 * z=+-.5 and y=-.5.
 */
function creepingFoot() {
  return [
    ellipsoidFine({ p: POS_NEG04N3600, s: [Z92, Z28, Z88], f: Z3 }),
    box({ p: [-Z02, -Z46, 0], s: [Z92, Z08, Z8], h: U13, f: Z2 }),
    cone({ p: [-Z41, -Z38, 0], s: [Z12, Z18, Z34], r: ROT_TIP_NEG_X, h: Z95, f: Z6 }),
    ...XS_NEG301010.map(x =>
      box({ p: [x, -Z3, 0], s: [Z06, Z08, Z7], h: Z9, f: Z3 }),
    ),
    ...both(side => [
      box({ p: [-Z02, -Z42, side * Z46], s: [Z84, Z1, Z08], h: Z85, f: Z25 }),
      ...[-Z36, -Z2, -Z04, Z12, Z28].map(x =>
        box({ p: [x, -Z44, side * Z47], s: [Z08, Z07, Z06], h: Z7, f: Z2 }),
      ),
    ]),
  ]
}

/**
 * Eyestalks shared by the definitive snail (round 108, migrated with
 * the same parts) and slug (round 109): neck folds, tall segmented
 * stalk with eye bulb and highlight, short lower tentacle.
 */
function eyestalks() {
  return both(side => [
    ...[Z22, Z3].map(x =>
      box({ p: [x, -Z12, side * Z24], s: [N35, Z3, Z08], r: ROT_Z_15, h: Z9, f: Z7 }),
    ),
    box({ p: [Z37, Z16, side * Z17], s: [Z06, Z54, Z06], r: [side * Z16, 0, -Z2], h: U112 }),
    ...[0.0, Z16, Z32].map(y =>
      box({
        p: [Z37 + (y - Z16) * Z2, y, side * (Z17 + (y - Z16) * Z16)],
        s: [N75, N35, N75],
        h: Z85,
      }),
    ),
    ellipsoidLow({ p: [Z44, Z45, side * Z24], s: [Z12, Z1, Z12], h: Z12 }),
    box({ p: [Z48, Z48, side * Z27], s: SIZE_EYE_DOT, h: U16 }),
    cone({ p: [Z42, -Z2, side * Z15], s: SIZE_061606, r: [side * -Z3, 0, -Q - Z2], h: U112, f: Z95 }),
  ])
}

/**
 * Jointed antennae shared by the definitive grasshopper (short,
 * round 109) and centipede (long): shaft, segment beads climbing
 * up-forward-out and a tip knob at the envelope corner.
 */
function jointedAntennae(x: number, y: number, z: number, len: number, beads: number) {
  return both(side => [
    box({ p: [x, y, side * z], s: [Z03, len, Z03], r: [side * Z45, 0, -Z35], h: Z55 }),
    ...Array.from({ length: beads }, (_, i) =>
      box({
        p: [x + Z03 + i * N35, y + len / 2 - Z04 + i * N45, side * (z + Z04 + i * N45)],
        s: SIZE_CUBE_04,
        h: Z72,
      }),
    ),
    box({
      p: [
        Math.min(Z47, x + Z03 + beads * N35),
        Math.min(Z47, y + len / 2 - Z04 + beads * N45),
        side * (z + Z04 + beads * N45),
      ],
      s: SIZE_CUBE_06,
      h: Z55,
    }),
  ])
}

function caracol(): BufferGeometry[] {
  // Definitive model (round 108): smoother masses and secondary
  // anatomy inside the same envelope — broad creeping foot with
  // pale sole, fringed scalloped edge and pedal waves, soft body
  // column with mantle collar and breathing pore, spiral shell
  // with concentric whorls shrinking to the apex, growth lines,
  // spiral bands and spots, dark aperture with pale lip, head
  // with mouth and jaw, tall segmented eyestalks with eye bulbs
  // and highlights, short lower tentacles and neck folds.
  // Mouth x=.5, tail/shell x=-.5, shell crown/eyestalks y=.5,
  // foot fringe/whorls z=+-.5 and sole y=-.5. No legs or wings,
  // and no shell-less saddle mantle of the slug.
  return [
    ...creepingFoot(),
    // soft body column and mantle collar at the shell base
    ellipsoidFine({ p: [Z06, -Z18, 0], s: [Z64, Z42, Z64], h: U108, f: Z45 }),
    ellipsoidLow({ p: [0.0, -Z02, 0], s: [Z58, Z3, Z74], h: U12, f: Z55 }),
    box({ p: [Z2, 0.0, Z38], s: SIZE_796, h: Z3, f: Z6 }),
    // spiral shell: main whorl, apex, dark aperture and pale lip
    ellipsoidFine({ p: [-Z16, Z12, 0], s: [Z68, Z76, Z76], h: Z95, f: Z5 }),
    ellipsoidLow({ p: [-Z34, Z32, 0], s: [Z3, Z36, Z52], h: U105, f: Z55 }),
    ellipsoidLow({ p: POS_10N0600, s: [Z28, Z44, Z58], h: Z45, f: Z6 }),
    ellipsoidLow({ p: POS_160800, s: [Z18, Z38, Z5], h: U13, f: Z6 }),
    ...both(side => [
      box({ p: [Z12, -Z06, side * Z34], s: [Z3, Z16, Z1], r: [side * Z3, 0, Z2], h: U128, f: Z55 }),
      ellipsoidLow({ p: [Z02, Z06, side * Z3], s: [Z4, Z24, Z2], h: U105, f: Z55 }),
      // concentric whorls shrinking toward the apex
      ellipsoidLow({ p: [-Z18, Z14, side * Z36], s: [Z52, Z6, Z14], h: Z82, f: Z55 }),
      ellipsoidLow({ p: [-Z24, Z22, side * Z42], s: [Z36, Z42, Z12], h: U112, f: Z55 }),
      ellipsoidLow({ p: [-Z3, Z3, side * Z46], s: [Z22, Z26, Z08], h: Z78, f: Z6 }),
      ellipsoidLow({ p: [-Z34, Z36, side * Z47], s: [Z12, Z14, Z06], h: U12, f: Z6 }),
      // growth lines, spiral bands and shell spots
      ...[-Z42, -Z32, -Z22, -Z12, -Z02, Z08].map(x =>
        box({ p: [x, Z12, side * Z42], s: [N25, Z52, Z06], r: ROT_Z_25, h: Z6, f: Z55 }),
      ),
      box({ p: [-Z16, Z3, side * Z4], s: [Z5, Z06, Z07], r: ROT_Z_NEG_18, h: Z55, f: Z55 }),
      box({ p: [-Z14, -Z04, side * Z4], s: [Z52, Z06, Z07], r: ROT_Z_12, h: Z55, f: Z55 }),
      ...XS_NEG301602.map(x =>
        box({ p: [x, Z18, side * Z44], s: SIZE_776, h: U13, f: Z55 }),
      ),
    ]),
    ...eyestalks(),
    // head with mouth and jaw at the front of the foot
    ellipsoidFine({ p: [Z34, -Z22, 0], s: [Z3, Z38, Z46], h: U11, f: Z95 }),
    box({ p: [Z48, -Z3, 0], s: SIZE_4518, h: Z4 }),
    box({ p: [Z44, -Z38, 0], s: [Z1, Z06, Z24], h: Z9, f: Z9 }),
  ]
}

function gafanhoto(): BufferGeometry[] {
  // Definitive model (round 109): smoother masses and secondary
  // anatomy inside the same envelope — segmented abdomen with
  // bands, lateral stripe, cerci and ovipositor under roof-folded
  // tegmina with dark edge, veins and a folded hindwing fan,
  // saddle pronotum with median ridge, side lobes and grooves,
  // vertical head with huge compound eyes, pseudopupils, three
  // ocelli, chewing mandibles, palps and short jointed antennae,
  // the enormous jumping femur with chevron bands and groove, the
  // long spined tibia folded back under it to a clawed tarsus, and
  // four jointed walking legs. Mouth/antenna tips x=.5,
  // abdomen/wing tips x=-.5, antennae/pronotum ridge y=.5, femora
  // z=+-.5 and feet y=-.5. No long antennae or flat tegmina of
  // the cricket.
  return [
    ...segmentedAbdomen([-Z4, -Z29, -Z18, -Z07], -Z12, Z02, [Z2, Z3, Z34], -Z02, Z55),
    ...abdomenBands([-Z345, -Z235, -Z125], [Z03, Z32, Z36], Z58, -Z09),
    cone({ p: [-Z44, -Z2, 0], s: [Z1, Z12, Z14], r: ROT_TIP_NEG_X, h: Z8, f: Z85 }),
    ...both(side => [
      box({ p: [-Z22, -Z08, side * Z17], s: [Z44, N35, Z04], h: U13, f: Z55 }),
      cone({ p: [-Z44, -Z1, side * Z08], s: SIZE_070905, r: ROT_TIP_NEG_X_20, h: Z62, f: Z9 }),
      // leathery tegmen folded roof-like, hindwing fan beneath it
      ellipsoidLow({ p: [-Z17, Z12, side * Z17], s: [Z66, Z16, Z32], r: [side * Z35, side * -Z05, Z08], h: U11, f: Z85 }),
      box({ p: [-Z26, Z02, side * Z2], s: [Z44, Z07, Z28], r: [side * Z45, 0, Z06], h: Z96, f: Z85 }),
      box({ p: [-Z18, Z18, side * Z31], s: [Z58, Z04, Z05], r: ROT_Z_08, h: Z58, f: Z85 }),
      ...[-Z38, -Z26, -Z14, -Z02].map(x =>
        box({ p: [x, Z14, side * Z23], s: SIZE_25324, r: rotX(side, Z35), h: Z68, f: Z85 }),
      ),
      ...[-Z3].map(x =>
        box({ p: [x, Z2, side * Z26], s: [Z07, N35, Z1], h: U138, f: Z85 }),
      ),
      // enormous folded hind femur: chevron bands, groove, knee
      ellipsoidLow({ p: [-Z08, Z02, side * Z33], s: [Z64, Z38, Z3], r: ROT_Z_16, h: U104, f: Z5 }),
      box({ p: [-Z08, Z2, side * Z36], s: [Z56, Z05, Z08], r: ROT_Z_16, h: U13, f: Z55 }),
      box({ p: [Z2, Z22, side * Z37], s: [Z15, Z24, Z22], h: Z78, f: Z6 }),
      ...[-Z28, -Z14, 0.0, Z12].map(x =>
        box({ p: [x, Z03, side * Z46], s: [Z05, Z3, Z08], r: ROT_Z_35, h: Z52, f: Z5 }),
      ),
      box({ p: [-Z08, -Z14, side * Z42], s: [Z52, Z04, Z05], r: ROT_Z_16, h: Z6, f: Z5 }),
      // long thin tibia folded back under the femur, spined,
      // ending in a segmented tarsus with claws on the ground
      box({ p: [-Z12, -Z3, side * Z4], s: [Z68, Z07, Z07], r: [0, 0, Z05], h: Z7, f: Z3 }),
      ...[-Z36, -Z22, -Z08, Z06, Z18].map(x =>
        cone({ p: [x, -Z2, side * Z4], s: SIZE_03511035, r: rotX(side, Z3), h: Z42, f: Z3 }),
      ),
      box({ p: [-Z44, -Z42, side * Z4], s: [Z12, Z06, Z1], h: Z62, f: Z1 }),
      box({ p: [-Z42, -Z47, side * Z4], s: SIZE_160614, h: Z58, f: 0 }),
      cone({ p: [-Z46, -Z47, side * Z4], s: SIZE_3575, r: ROT_TIP_NEG_X_20, h: Z42, f: 0 }),
    ]),
    // deep thorax, saddle pronotum with ridge, lobes and grooves
    ellipsoid({ p: POS_10N0600, s: [Z36, Z52, Z46], f: Z6 }),
    box({ p: [Z08, -Z37, 0], s: [Z3, Z24, Z34], h: U114, f: Z4 }),
    ellipsoidLow({ p: [Z16, Z22, 0], s: [Z36, Z34, Z54], r: ROT_Z_NEG_12, h: Z97, f: Z75 }),
    box({ p: [Z14, Z4, 0], s: [Z36, Z12, Z12], r: ROT_Z_NEG_12, h: Z72, f: Z8 }),
    ...[Z02, Z14, Z26].map(x =>
      box({ p: [x, Z3, 0], s: [Z03, Z22, Z44], r: ROT_Z_NEG_12, h: Z62, f: Z75 }),
    ),
    ...both(side => [
      box({ p: [Z16, Z08, side * Z27], s: [Z3, Z28, Z14], h: U112, f: Z7 }),
      box({ p: [Z16, -Z04, side * Z32], s: [Z28, Z04, Z05], h: Z6, f: Z7 }),
    ]),
    // vertical head: compound eyes, ocelli, mandibles and palps
    ellipsoid({ p: [Z35, Z04, 0], s: [Z26, Z56, Z44] }),
    box({ p: [Z45, -Z14, 0], s: [Z1, Z28, Z3], h: Z92 }),
    box({ p: [Z475, -Z3, 0], s: [Z05, Z07, Z2], h: Z38 }),
    ...compoundEyes(Z37, Z2, Z21, [Z17, Z34, Z18]),
    ...OFFSETS_07.map(z =>
      box({ p: [Z45, Z34, z], s: SIZE_040504, h: U15 }),
    ),
    ...both(side => [
      box({ p: [Z42, Z2, side * Z27], s: [Z06, Z14, Z06], h: Z08 }),
      cone({ p: [Z43, -Z24, side * Z09], s: [Z07, Z13, Z07], r: ROT_TIP_X_25, h: Z5, f: Z95 }),
      box({ p: [Z45, -Z08, side * Z14], s: SIZE_070404, r: [0, side * -Z3, -Z3], h: Z68, f: Z95 }),
      box({ p: [Z475, -Z14, side * Z19], s: [Z05, Z04, Z05], h: Z55, f: Z95 }),
    ]),
    ...jointedAntennae(Z4, Z34, Z13, Z26, 1),
    // front and mid walking legs only: the hind pair jumps
    ...insectLegsFine([[Z26, Z32, Z36], [Z06, Z02, -Z04]], -Z18, -Z08, Z78),
  ]
}

function centopeia(): BufferGeometry[] {
  // Definitive model (round 109): smoother masses and secondary
  // anatomy inside the same envelope — flattened trunk of ten
  // plated segments with tergite plates, median groove, pale
  // sternites and flank spiracles, one jointed leg pair per
  // segment ending in a claw, flattened head with ocelli clusters,
  // mouthparts and long jointed antennae, curved forcipules with
  // venom claws folded under the head and thick ultimate legs
  // trailing behind. Antenna/forcipule tips x=.5, ultimate legs
  // x=-.5, antennae y=.5, feet z=+-.5 and y=-.5. No wings, and no
  // cylindrical two-leg-pairs-per-ring trunk of the millipede.
  const segments = Array.from({ length: 10 }, (_, i) => -Z36 + i * 0.072)
  return [
    box({ p: [-Z04, -Z4, 0], s: [Z8, Z18, Z4], h: U116, f: Z3 }),
    ...segments.flatMap((x, i) => [
      box({ p: [x, -Z06, 0], s: [Z08, Z4, Z4 + i * Z014], h: i % 2 ? Z92 : U106, f: Z45 }),
      box({ p: [x, Z15, 0], s: [0.062, Z12, Z36 + i * Z012], h: i % 2 ? U11 : Z8, f: Z5 }),
      box({ p: [x, Z22, 0], s: [Z05, Z05, Z1], h: Z55, f: Z5 }),
      ...both(side => [
        box({ p: [x, -Z02, side * (Z21 + i * 0.007)], s: SIZE_3575, h: Z35, f: Z45 }),
        // one jointed leg per segment: femur, tibia, tarsus, claw
        box({ p: [x - Z02, -Z28, side * Z34], s: [Z05, Z34, Z06], r: [side * Z75, 0, -Z2], h: Z82, f: Z15 }),
        box({ p: [x - Z05, -Z4, side * Z44], s: [N35, Z14, Z04], r: [side * Z35, 0, -Z3], h: Z72, f: 0 }),
        box({ p: [x - Z07, -Z47, side * Z45], s: [Z13, Z06, Z1], h: Z6, f: 0 }),
        cone({ p: [x - N85, -Z47, side * Z45], s: [Z03, Z07, Z04], r: ROT_TIP_NEG_X_20, h: Z42, f: 0 }),
      ]),
    ]),
    // flattened head with ocelli clusters and mouthparts
    ellipsoidFine({ p: [Z37, -Z04, 0], s: [Z24, Z46, Z56], f: Z9 }),
    box({ p: [Z46, -Z2, 0], s: [Z08, Z16, Z26], h: Z85 }),
    ...both(side => [
      ...[Z06, Z15, Z24].map(z =>
        box({ p: [Z45, Z08, side * z], s: [N45, Z06, N55], h: Z08 }),
      ),
      box({ p: [Z44, -Z14, side * Z16], s: SIZE_855, r: [0, side * -Z35, -Z25], h: Z65, f: Z95 }),
      // forcipule: swollen base, two segments and venom claw
      ellipsoidLow({ p: [Z33, -Z3, side * Z17], s: [Z2, Z18, Z18], h: Z92, f: Z9 }),
      box({ p: [Z41, -Z34, side * Z22], s: [Z14, Z07, Z07], r: [0, side * -Z35, -Z3], h: Z72, f: Z95 }),
      box({ p: [Z44, -Z4, side * Z28], s: [Z08, Z06, Z06], r: [0, side * -Z3, Z4], h: Z6, f: Z95 }),
      cone({ p: [Z44, -Z43, side * Z3], s: [Z05, Z11, Z05], r: [0, 0, 2.7], h: Z4 }),
      // ultimate leg trailing behind, thicker than the rest
      box({ p: [-Z4, -Z14, side * Z16], s: [Z16, Z07, Z07], r: [0, side * Z5, Z25], h: Z84, f: Z85 }),
      box({ p: [-Z448, -Z05, side * Z3], s: [Z08, Z06, Z2], r: [side * Z3, 0, Z3], h: Z74, f: Z9 }),
      cone({ p: [-Z44, Z04, side * Z42], s: [Z04, Z12, Z05], r: [side * Z6, 0, Z5], h: Z55, f: Z9 }),
      box({ p: [-Z38, -Z2, side * Z1], s: [Z1, Z06, Z06], r: [0, side * Z4, Z2], h: Z9, f: Z8 }),
    ]),
    ...jointedAntennae(Z38, Z18, Z2, Z44, 3),
  ]
}

function lesma(): BufferGeometry[] {
  // Definitive model (round 109): smoother masses and secondary
  // anatomy inside the same envelope — broad creeping foot with
  // pale sole, fringed scalloped edge and pedal waves, soft body
  // with wrinkled flank tubercles, groove lines and dorsal spots,
  // mantle saddle with granular spots and a single breathing pore
  // on the right side, dorsal keel ridge running to the pointed
  // tail, head with mouth and jaw, tall segmented eyestalks with
  // eye bulbs and short lower tentacles. Mouth x=.5, tail x=-.5,
  // eyestalks/mantle y=.5, foot fringe z=+-.5 and sole y=-.5. No
  // spiral shell of the snail.
  return [
    ...creepingFoot(),
    // soft body rising to the mantle, tapering to the tail
    ellipsoidFine({ p: [-Z08, -Z16, 0], s: [Z78, Z5, Z68], h: U102, f: Z45 }),
    ellipsoidLow({ p: [-Z2, Z02, 0], s: [Z56, Z42, Z58], h: Z96, f: Z5 }),
    cone({ p: [-Z42, -Z2, 0], s: [Z14, Z16, Z3], r: ROT_TIP_NEG_X, h: Z92, f: Z65 }),
    // mantle saddle over the front body, granular crown
    ellipsoid({ p: POS_101200, s: [Z44, Z54, Z66], h: U11, f: Z6 }),
    ellipsoidLow({ p: [Z1, Z32, 0], s: [Z32, Z24, Z46], h: U12, f: Z65 }),
    ellipsoidLow({ p: [Z1, Z42, 0], s: [Z28, Z14, Z36], h: U128, f: Z65 }),
    // dorsal keel ridge and segment grooves back to the tail
    ...[-Z4, -Z3, -Z2, -Z1].map((x, i) =>
      box({ p: [x, Z16 + i * Z05, 0], s: [Z09, Z16, Z06], r: ROT_Z_30, h: Z68, f: Z6 }),
    ),
    ...[-Z34, -Z22, -Z1, Z02].map(x =>
      box({ p: [x, Z06, 0], s: [Z03, Z3, Z52], r: ROT_Z_15, h: Z78, f: Z5 }),
    ),
    ...both(side => [
      // wrinkled flank tubercles and groove line
      ...[-Z34, -Z2, -Z06].map(x =>
        ellipsoidLow({ p: [x, -Z1, side * Z3], s: [Z13, Z16, Z13], h: Z86, f: Z45 }),
      ),
      box({ p: [-Z18, -Z22, side * Z33], s: [Z52, Z04, Z05], h: Z66, f: Z45 }),
      // mantle granular spots and dorsal spots
      ...[0.0, Z18].map(x =>
        ellipsoidLow({ p: [x, Z2, side * Z28], s: [Z14, Z14, Z12], h: Z88, f: Z6 }),
      ),
      ...[-Z28, -Z14].map(x =>
        box({ p: [x, Z14, side * Z24], s: SIZE_080608, h: U134, f: Z55 }),
      ),
      ellipsoidLow({ p: [Z09, Z34, side * Z2], s: [Z12, Z1, Z1], h: Z95, f: Z65 }),
      ellipsoidLow({ p: [Z3, -Z18, side * Z22], s: [Z16, Z2, Z14], h: U116, f: Z85 }),
    ]),
    // single breathing pore (pneumostome) on the right mantle
    ellipsoidLow({ p: [Z19, Z1, Z3], s: [Z16, Z18, Z12], h: U138, f: Z65 }),
    box({ p: [Z19, Z1, Z36], s: [Z08, Z1, Z06], h: Z22, f: Z65 }),
    ...eyestalks(),
    // head with mouth and jaw at the front of the foot
    ellipsoidFine({ p: [Z34, -Z22, 0], s: [Z3, Z38, Z46], h: U112, f: Z95 }),
    box({ p: [Z48, -Z3, 0], s: SIZE_4518, h: Z38 }),
    box({ p: [Z44, -Z38, 0], s: [Z1, Z06, Z24], h: Z92, f: Z9 }),
  ]
}

/**
 * Annulated trunk shared by the definitive millipede and earthworm
 * (round 110 slimming): smooth ring cylinders along x with a darker
 * groove cylinder between consecutive rings; diameter, height,
 * sway and shade are per-ring reads of each animal.
 */
function annulatedTrunk(
  count: number,
  x0: number,
  dx: number,
  y: (i: number) => number,
  d: (i: number) => number,
  z: (i: number) => number,
  h: (i: number) => number,
  f: number,
) {
  return Array.from({ length: count }, (_, i) => [
    limbFine({
      p: [x0 + i * dx, y(i), z(i)],
      s: [d(i), dx * U118, d(i)],
      r: ROT_TIP_NEG_X,
      h: h(i),
      f,
    }),
    ...(i < count - 1
      ? [
          limb({
            p: [x0 + (i + Z5) * dx, y(i), z(i)],
            s: [d(i) * Z92, dx * Z3, d(i) * Z92],
            r: ROT_TIP_NEG_X,
            h: Z58,
            f,
          }),
        ]
      : []),
  ]).flat()
}

function piolhoDeCobra(): BufferGeometry[] {
  // Definitive model (round 110): smoother masses and secondary
  // anatomy inside the same envelope — cylindrical trunk of ten
  // smooth rings with dark grooves between them, dorsal plates
  // under a median crest, flank keels with a row of ozopores, a
  // pale sternite under the trunk, rounded head with ocelli
  // clusters, mouthparts and short jointed clubbed antennae, two
  // short jointed leg pairs per ring ending in feet on the
  // ground, and a rounded rear with telson. Antenna/mouth tips
  // x=.5, rear x=-.5, ring crown y=.5, feet z=+-.5 and y=-.5.
  // No forcipules or flattened trunk of the centipede.
  const rings = Array.from({ length: 10 }, (_, i) => -Z36 + i * 0.071)
  return [
    ...annulatedTrunk(
      10,
      -Z36,
      0.071,
      () => Z08,
      i => Z84 - Math.abs(i - 4.5) * Z012,
      () => 0,
      i => (i % 2 ? Z9 : U106),
      Z45,
    ),
    // dorsal plates and median crest closing the crown to y=.5
    ...rings.map(x => box({ p: [x, Z42, 0], s: [Z05, Z12, Z34], h: Z8, f: Z5 })),
    box({ p: [-Z04, Z47, 0], s: [Z72, Z06, Z08], h: Z66, f: Z5 }),
    // pale sternite under the trunk, rounded rear cap and telson
    box({ p: POS_NEG04N3600, s: [Z72, Z14, Z36], h: U12, f: Z3 }),
    ellipsoidLow({ p: [-Z43, Z06, 0], s: [Z14, Z72, Z68], h: Z95, f: Z6 }),
    box({ p: [-Z475, Z06, 0], s: [Z05, Z3, Z3], h: Z82, f: Z6 }),
    cone({ p: [-Z44, -Z24, 0], s: SIZE_101216, r: ROT_TIP_NEG_X, h: Z78, f: Z65 }),
    // domed head with ocelli clusters and short mouthparts
    ellipsoid({ p: [Z38, Z06, 0], s: [Z24, Z72, Z7], f: Z9 }),
    box({ p: POS_471600, s: [Z06, Z12, Z24], h: Z6 }),
    box({ p: VEC39_56, s: [Z08, Z06, Z3], h: Z78 }),
    ...both(side => [
      ...[Z1, Z2].map(z =>
        box({ p: [Z46, Z18, side * z], s: [Z04, Z07, Z06], h: Z08 }),
      ),
      cone({ p: [Z44, -Z24, side * Z09], s: [Z06, Z11, Z06], r: ROT_TIP_X_25, h: Z55, f: Z95 }),
      // flank keel and one ozopore per ring along it
      box({ p: [-Z04, Z14, side * Z39], s: [Z7, Z05, Z06], h: Z68, f: Z45 }),
      ...rings.map(x =>
        box({ p: [x, Z14, side * Z41], s: [N35, Z08, Z05], h: Z32, f: Z45 }),
      ),
      // two short jointed leg pairs per ring: angled femur and a
      // tibia/foot reaching the ground at the envelope corner
      ...rings.flatMap(x =>
        [-Z02, Z02].flatMap(dx => [
          box({
            p: [x + dx, -Z24, side * Z38],
            s: [Z03, Z32, Z07],
            r: rotX(side, Z55),
            h: Z62,
            f: Z1,
          }),
          box({ p: [x + dx, -Z4, side * Z47], s: [N35, Z2, Z06], h: Z5, f: 0 }),
        ]),
      ),
    ]),
    ...jointedAntennae(Z4, Z3, Z18, Z24, 0),
  ]
}

function besouro(): BufferGeometry[] {
  // Definitive model (round 110): smoother masses and secondary
  // anatomy inside the same envelope — domed oval elytra split by
  // the centre suture with longitudinal grooves, puncture rows,
  // shoulder knobs and rear rim, triangular scutellum and
  // pygidium, pronotum shield with groove and side rims, tucked
  // head with compound eyes and pseudopupils, toothed mandibles,
  // palps and lamellate fan antennae, ventral segments and six
  // jointed legs with capped knees, bands, spines, tarsi and
  // claws. Antenna/mandible tips x=.5, elytra rear x=-.5, suture
  // ridge y=.5, feet z=+-.5 and y=-.5. Wings shut at rest.
  return [
    // oval body mass under the shell, segmented pale belly below
    ellipsoidLow({ p: POS_NEG12N1000, s: [Z76, Z68, Z66], f: Z35 }),
    ...XS_301206.map(x =>
      box({ p: [x, -Z42, 0], s: [Z14, Z12, Z5], h: U118, f: Z25 }),
    ),
    // elytra halves meeting at the centre suture
    ...both(side => [
      ellipsoidFine({ p: [-Z17, Z16, side * Z16], s: [Z66, Z68, Z4], h: Z96, f: Z5 }),
      // longitudinal grooves running the length of each elytron
      ...[Z1, Z22, Z34, Z44].map(z =>
        box({ p: [-Z17, Z44 - z * Z35, side * z], s: [Z4, N35, Z03], h: Z52, f: Z55 }),
      ),
      // puncture rows between the grooves
      ...[Z16, Z28].flatMap(z =>
        [-Z34, -Z18, -Z02].map(x =>
          box({ p: [x, Z47 - z * Z35, side * z], s: [Z05, N35, N45], h: Z42, f: Z55 }),
        ),
      ),
      // shoulder knob, side rim and rear rim of the shell
      ellipsoidLow({ p: [Z08, Z18, side * Z27], s: SIZE_162616, h: Z85, f: Z55 }),
      box({ p: [-Z17, -Z06, side * Z35], s: [Z48, Z06, Z07], h: Z62, f: Z5 }),
      box({ p: [-Z44, -Z04, side * Z2], s: [Z08, Z26, Z3], h: Z8, f: Z5 }),
      ...[-Z3, -Z06].map(x =>
        box({ p: [x, Z4, side * Z3], s: SIZE_070407, h: U13, f: Z55 }),
      ),
    ]),
    // centre suture ridge to the envelope top, rear tip and pygidium
    box({ p: [-Z17, Z47, 0], s: [Z52, Z06, N35], h: Z42, f: Z55 }),
    cone({ p: [-Z42, Z02, 0], s: [Z3, Z16, Z4], r: ROT_TIP_NEG_X, h: Z85, f: Z55 }),
    ellipsoidLow({ p: [-Z42, -Z22, 0], s: [Z14, Z3, Z44], h: U105, f: Z5 }),
    // pronotum shield with groove and side rims, scutellum behind it
    ellipsoid({ p: [Z26, Z06, 0], s: [Z36, Z66, Z62], h: U104, f: Z7 }),
    box({ p: [Z26, Z38, 0], s: [Z2, Z06, Z34], h: Z78, f: Z75 }),
    box({ p: [Z14, Z3, 0], s: [Z03, Z14, Z5], h: Z66, f: Z7 }),
    cone({ p: [Z1, Z36, 0], s: [Z16, Z1, Z2], r: ROT_TIP_NEG_X, h: U132, f: Z7 }),
    ...both(side => [
      box({ p: [Z26, Z02, side * Z32], s: [Z28, Z3, Z08], h: Z88, f: Z65 }),
      box({ p: [Z28, Z32, side * Z22], s: [Z08, Z05, Z08], h: U128, f: Z7 }),
    ]),
    // tucked head, compound eyes, toothed mandibles and palps
    ellipsoidLow({ p: [Z42, -Z06, 0], s: [Z16, Z42, Z38] }),
    box({ p: POS_471600, s: [Z06, Z1, Z2], h: Z55 }),
    ...compoundEyes(Z43, Z08, Z2, [Z09, Z18, Z12]),
    ...both(side => [
      box({ p: [Z45, Z08, side * Z25], s: SIZE_050805, h: Z08 }),
      cone({ p: [Z44, -Z2, side * Z1], s: [Z08, Z13, Z07], r: [0, side * -Z4, -Q], h: Z48 }),
      ...[-Z24, -Z16].map(y =>
        box({ p: [Z465, y, side * Z13], s: SIZE_CUBE_045, h: Z4 }),
      ),
      box({ p: [Z45, -Z08, side * Z16], s: SIZE_070404, r: [0, side * -Z3, -Z3], h: Z68, f: Z95 }),
      // lamellate antenna: stalk ending in a fan of five plates
      box({ p: [Z4, Z24, side * Z18], s: [Z03, Z32, Z03], r: [side * Z4, 0, -Z35], h: Z55 }),
      ...[-Z5, -Z25, 0, Z25, Z5].map(tilt =>
        box({
          p: [Z45, Z4, side * Z29],
          s: SIZE_5149,
          r: [side * tilt, 0, -Z25],
          h: Z75,
        }),
      ),
    ]),
    // six jointed legs, low knees under the shell
    ...insectLegsFine(
      [[Z26, Z32, Z36], [Z04, Z02, -Z02], [-Z2, -Z28, -Z36]],
      -Z2,
      -Z06,
      Z66,
    ),
  ]
}

function minhoca(): BufferGeometry[] {
  // Definitive model (round 110): smoother masses and secondary
  // anatomy inside the same envelope — soft cylindrical body of
  // sixteen rings with grooves between the metameres, thick pale
  // clitellum saddle over the front third with glandular spots
  // and ridges, pointed prostomium over a lipped mouth, dorsal
  // blood-vessel line and dorsal pores, short setae in ventral
  // and lateral rows under the rings, and a tapered flattened
  // tail. Prostomium x=.5, tail x=-.5, clitellum y/z=+-.5 and
  // belly/setae y=-.5. No legs, eyes or antennae at all.
  const rings = Array.from({ length: 16 }, (_, i) => -Z4 + i * 0.052)
  const clitellum = (i: number) => i >= 10 && i <= 13
  const sway = (i: number) => (clitellum(i) ? 0 : Math.sin(i * Z85) * Z03)
  return [
    ...annulatedTrunk(
      16,
      -Z4,
      0.052,
      i => (clitellum(i) ? Z02 : -Z08 + sway(i) * U17),
      i => (clitellum(i) ? Z8 : Z64 - Math.abs(i - 7.5) * Z01),
      sway,
      i => (clitellum(i) ? 1.62 : i % 2 ? Z92 : U105),
      Z5,
    ),
    // clitellum ridges and glandular spots on the saddle
    box({ p: [Z2, Z46, 0], s: [Z22, Z08, Z3], h: U145, f: Z55 }),
    box({ p: [Z2, -Z46, 0], s: [Z22, Z08, Z3], h: U14, f: Z4 }),
    ...both(side =>
      [Z14, Z2, Z26].map(x =>
        box({ p: [x, Z18, side * Z465], s: [Z05, Z1, Z07], h: U13, f: Z55 }),
      ),
    ),
    // pointed prostomium over the lipped mouth, head groove
    cone({ p: [Z435, -Z02, 0], s: [Z22, Z13, Z26], r: ROT_TIP_X, h: U112 }),
    box({ p: [Z42, Z12, 0], s: [Z03, Z1, Z3], h: Z72 }),
    box({ p: [Z46, -Z18, 0], s: [Z08, Z06, Z18], h: Z45 }),
    box({ p: [Z43, -Z26, 0], s: [Z12, Z05, Z24], h: Z95, f: Z9 }),
    ellipsoidLow({ p: [Z36, -Z04, 0], s: [Z14, Z54, Z5], f: Z85 }),
    // tapered, flattened tail tip
    cone({ p: [-Z44, -Z05, sway(0)], s: [Z28, Z12, Z32], r: ROT_TIP_NEG_X, h: Z95, f: Z8 }),
    box({ p: [-Z46, -Z16, sway(0)], s: SIZE_08083, h: U105, f: Z75 }),
    // dorsal blood-vessel line over the annuli, broken at the
    // clitellum, with dorsal pores between the rear rings
    ...rings.flatMap((x, i) =>
      clitellum(i)
        ? []
        : [box({ p: [x, Z3, sway(i)], s: [N45, Z07, Z05], h: Z52, f: Z55 })],
    ),
    ...XS_NEG321600.map(x =>
      box({ p: [x, Z42, 0], s: [Z05, Z05, Z08], h: Z38, f: Z55 }),
    ),
    // pale belly line and flank lines along the tube
    box({ p: [-Z05, -Z46, 0], s: [Z7, Z07, Z26], h: U122, f: Z3 }),
    ...both(side =>
      box({ p: [-Z08, -Z12, side * Z32], s: [Z66, Z04, Z05], h: Z74, f: Z45 }),
    ),
    // short setae: ventral row under every ring, lateral row on
    // alternate rings, anchoring the belly to y=-.5
    ...both(side => [
      ...rings.map((x, i) =>
        cone({
          p: [x, -Z445, sway(i) + side * Z2],
          s: SIZE_35135,
          r: rotX(side, Z45),
          h: U135,
          f: Z1,
        }),
      ),
      ...rings.flatMap((x, i) =>
        i % 2
          ? []
          : [
              cone({
                p: [x, -Z3, sway(i) + side * Z33],
                s: SIZE_030903,
                r: rotX(side, Z9),
                h: U13,
                f: Z15,
              }),
            ],
      ),
      ...XS_NEG301402.map(x =>
        box({ p: [x, Z08, side * Z34], s: SIZE_686, h: U128, f: Z5 }),
      ),
      // genital pore spots just behind the clitellum
      box({ p: [Z06, -Z2, side * Z35], s: SIZE_050706, h: Z5, f: Z6 }),
    ]),
  ]
}

/** Dark abdomen bands as slabs across the gaster (round 57, shared). */
const abdomenBands = (xs: readonly number[], s: Vec3, h: number, y = 0) =>
  xs.map(x => box({ p: [x, y, 0], s, h, f: Z55 }))

/** Paired compound eyes on the head sides (round 57, shared). */
const compoundEyes = (x: number, y: number, z: number, s: Vec3) =>
  both(side => ellipsoidLow({ p: [x, y, side * z], s, h: Z12 }))

/** Elbowed hymenopteran antennae (round 111 slimming): long scape,
 *  elbow knob, four funicule segments and a swollen tip closing the
 *  envelope top — shared by the definitive formiga/abelha/vespa,
 *  `drop` curling the funicule down (vespa) or level (formiga). */
function elbowedAntennae(
  x: number,
  y: number,
  z: number,
  step: number,
  drop: number,
  tipX: number,
) {
  return both(side => [
    box({ p: [x, y, side * z], s: [Z03, Z3, Z03], r: [side * Z3, 0, -Z3], h: Z55 }),
    box({ p: [x + Z03, y + Z15, side * (z + Z05)], s: [Z07, Z07, Z07], h: Z68 }),
    ...QUAD.map(i =>
      box({
        p: [x + Z05 + i * step, y + Z19 - i * drop, side * (z + Z08 + i * N35)],
        s: SIZE_544,
        r: [0, side * -Z3, -Z1 + i * drop * 2],
        h: Z62,
      }),
    ),
    box({ p: [tipX, Z45, side * (z + Z2)], s: SIZE_061006, h: Z5 }),
  ])
}

/** Three ocelli in a triangle on the crown (round 111 slimming). */
const ocelli = (x: number, y: number) =>
  TOE_OFFSETS_06.map(z => box({ p: [x, y, z], s: SIZE_040504, h: Z15 }))

function formiga(): BufferGeometry[] {
  // Definitive model (round 111): smoother masses and secondary
  // anatomy inside the same envelope — oval gaster of four swelling
  // segments with dark bands, dorsal stripe, flank spots and pale
  // belly, thread stalk with the two raised petiole nodes and their
  // crests, elongated mesosoma of pronotum/mesonotum/propodeum with
  // dorsal ridge and propodeal spines, big head with cheeks,
  // clypeus, toothed triangular mandibles, palps, compound eyes
  // with pseudopupils and three ocelli, elbowed antennae with long
  // scape and segmented funicule, and six jointed legs. Mandible
  // teeth x=.5, gaster tip x=-.5, antenna tips y=.5, flank spots
  // z=+-.5 and feet y=-.5. No wings at all.
  return [
    // segmented oval gaster closing the rear
    ...segmentedAbdomen([-Z38, -Z29, -Z2, -Z11], 0, 0, [Z19, Z44, Z4], -Z03, Z55),
    ...abdomenBands([-Z335, -Z245, -Z155], [Z03, Z54, Z5], Z5),
    cone({ p: [-Z43, 0, 0], s: [Z12, Z14, Z18], r: ROT_TIP_NEG_X, h: Z72, f: Z65 }),
    box({ p: [-Z465, -Z1, 0], s: [Z05, Z08, Z12], h: Z5, f: Z7 }),
    box({ p: [-Z25, Z27, 0], s: [Z34, Z05, Z07], h: Z62, f: Z55 }),
    box({ p: [-Z25, -Z26, 0], s: [Z32, Z06, Z24], h: U118, f: Z45 }),
    ...both(side =>
      [-Z34, -Z24, -Z14].map(x =>
        box({ p: [x, Z06, side * Z455], s: [Z06, Z12, Z09], h: U125, f: Z55 }),
      ),
    ),
    // petiole stalk with its two raised crested nodes: the ant waist
    box({ p: [-Z04, -Z04, 0], s: [Z16, Z08, Z09], h: Z66, f: Z6 }),
    ellipsoidLow({ p: [-Z06, Z07, 0], s: [Z1, Z24, Z15], h: Z85, f: Z6 }),
    ellipsoidLow({ p: [Z04, Z04, 0], s: [Z11, Z19, Z17], h: Z9, f: Z65 }),
    box({ p: [-Z06, Z2, 0], s: [Z07, Z05, Z1], h: Z6, f: Z65 }),
    box({ p: [Z04, Z145, 0], s: SIZE_8511, h: Z64, f: Z68 }),
    // elongated mesosoma: pronotum and propodeum over the main mass
    ellipsoidFine({ p: [Z17, Z02, 0], s: [Z3, Z38, Z36], h: Z95, f: Z7 }),
    ellipsoidLow({ p: [Z24, Z1, 0], s: [Z2, Z28, Z32], h: U104, f: Z72 }),
    ellipsoidLow({ p: [Z08, Z06, 0], s: [Z18, Z3, Z3], h: Z88, f: Z68 }),
    box({ p: [Z17, Z22, 0], s: [Z26, Z05, Z09], h: Z68, f: Z75 }),
    box({ p: [Z3, -Z14, 0], s: [Z08, Z14, Z18], h: Z8, f: Z7 }),
    ...both(side => [
      box({ p: [Z2, Z02, side * Z19], s: [Z2, Z2, Z07], h: Z82, f: Z68 }),
      box({ p: [Z1, -Z12, side * Z17], s: [Z14, Z14, Z07], h: Z76, f: Z62 }),
      cone({ p: [Z02, Z2, side * Z1], s: SIZE_051205, r: [side * Z5, 0, Z7], h: Z58, f: Z75 }),
    ]),
    // big head, cheeks, clypeus, toothed mandibles and palps
    ellipsoidFine({ p: [Z38, Z1, 0], s: [Z24, Z42, Z44] }),
    ...compoundEyes(Z4, Z18, Z2, [Z1, Z17, Z09]),
    box({ p: [Z46, Z02, 0], s: [Z06, Z14, Z18], h: Z78 }),
    ...ocelli(Z42, Z32),
    ...both(side => [
      box({ p: [Z4, -Z06, side * Z2], s: SIZE_142008, h: Z9 }),
      box({ p: [Z45, Z18, side * Z24], s: SIZE_050705, h: Z08 }),
      cone({ p: [Z435, -Z12, side * Z13], s: [Z1, Z13, Z09], r: [0, side * -Z35, -Q], h: Z48 }),
      ...[-Z17, -Z09].map(y =>
        box({ p: [Z475, y, side * Z1], s: SIZE_05045045, h: Z4 }),
      ),
      box({ p: [Z44, -Z22, side * Z07], s: SIZE_080404, r: [0, side * -Z3, -Z3], h: Z66 }),
    ]),
    ...elbowedAntennae(Z35, Z24, Z1, Z02, Z01, Z46),
    ...insectLegsFine(
      [[Z26, Z32, Z34], [Z14, Z14, Z16], [Z02, -Z06, -Z14]],
      -Z14,
      Z02,
      Z6,
    ),
  ]
}

function abelha(): BufferGeometry[] {
  // Definitive model (round 111): smoother masses and secondary
  // anatomy inside the same envelope — banded abdomen of three
  // swelling segments with dorsal spots, pale belly and short
  // sting, robust fuzzy thorax with pale tuft rows over the flight
  // muscle, scutellum and neck, fore- and hindwings over the back
  // with veins and dark margins, big head with compound eyes and
  // pseudopupils, three ocelli, clypeus, short tongue, mandibles
  // and palps, elbowed antennae, pollen baskets packed on the hind
  // legs and six jointed legs. Tongue x=.5, sting x=-.5, antenna
  // tips y=.5, wing spots z=+-.5 and feet y=-.5. Never the smooth
  // thread-waisted wasp.
  return [
    // banded segmented abdomen with a short sting at the rear tip
    ...segmentedAbdomen([-Z36, -Z24, -Z12], -Z02, 0, [Z22, Z5, Z48], -Z04, Z5),
    ...abdomenBands([-Z3, -Z18], [Z05, Z6, Z56], Z42, -Z02),
    cone({ p: [-Z46, -Z02, 0], s: [Z12, Z08, Z12], r: ROT_TIP_NEG_X, h: Z48, f: Z6 }),
    box({ p: [-Z24, -Z3, 0], s: [Z34, Z07, Z28], h: U12, f: Z42 }),
    ...both(side =>
      [-Z32, -Z2].map(x =>
        box({ p: [x, Z14, side * Z27], s: [Z07, Z1, Z08], h: U13, f: Z52 }),
      ),
    ),
    // robust fuzzy thorax: pale tufts over the flight muscle mass
    ellipsoid({ p: [Z1, Z04, 0], s: [Z36, Z56, Z54], h: U105, f: Z7 }),
    ellipsoidLow({ p: [Z1, Z33, 0], s: [Z26, Z2, Z3], h: U132, f: Z8 }),
    ...backRows([-Z02, Z1, Z22], Z3, U128),
    ...flankStrands([0.0, Z16], Z12, Z28, [Z1, Z18, Z08], U122),
    box({ p: [-Z04, Z24, 0], s: [Z12, Z08, Z24], h: Z72, f: Z75 }),
    box({ p: [Z27, -Z1, 0], s: [Z08, Z16, Z2], h: Z86, f: Z7 }),
    // head, big compound eyes, ocelli, tongue, mandibles and palps
    ellipsoid({ p: POS_360800, s: [Z26, Z44, Z46] }),
    ...compoundEyes(Z38, Z16, Z21, [Z12, Z27, Z1]),
    box({ p: [Z46, 0.0, 0], s: [Z06, Z16, Z18], h: Z82 }),
    cone({ p: [Z455, -Z16, 0], s: [Z12, Z09, Z1], r: ROT_TIP_X, h: Z55 }),
    ...ocelli(Z4, Z31),
    ...both(side => [
      box({ p: [Z38, -Z08, side * Z21], s: SIZE_142008, h: Z94 }),
      box({ p: [Z44, Z16, side * Z26], s: SIZE_050805, h: Z08 }),
      box({ p: [Z46, -Z08, side * Z13], s: SIZE_768, h: Z5 }),
      box({ p: [Z43, -Z2, side * Z08], s: SIZE_080404, r: [0, side * -Z3, -Z3], h: Z68 }),
      // pale fore- and hindwing over the back, veins and dark margin
      ellipsoidLow({ p: [-Z06, Z34, side * Z29], s: [Z62, Z09, Z36], r: [side * Z42, 0, Z1], h: U155, f: Z95 }),
      ellipsoidLow({ p: [-Z18, Z26, side * Z27], s: [Z44, Z07, Z28], r: [side * Z5, 0, Z08], h: U142, f: Z92 }),
      ...[Z14, -Z06, -Z26].map(x =>
        box({ p: [x, Z4, side * Z36], s: SIZE_16253, r: [side * Z42, 0, Z1], h: Z88, f: Z95 }),
      ),
      box({ p: [-Z08, Z3, side * Z44], s: [Z5, Z04, Z07], r: [side * Z42, 0, Z1], h: Z7, f: Z95 }),
      box({ p: [Z12, Z38, side * Z46], s: [Z09, Z05, Z08], h: U16, f: Z95 }),
      // pollen basket packed on the hind leg, rim over the load
      ellipsoidLow({ p: [-Z04, -Z33, side * Z35], s: [Z18, Z2, Z16], h: U17, f: 0 }),
      box({ p: [-Z04, -Z22, side * Z37], s: [Z14, Z05, Z12], h: Z8, f: 0 }),
    ]),
    ...elbowedAntennae(Z34, Z24, Z1, N25, Z015, Z46),
    ...insectLegsFine(
      [[Z24, Z3, Z36], [Z1, Z08, Z1], [-Z04, -Z14, -Z24]],
      -Z16,
      -Z02,
      Z55,
    ),
  ]
}

function vespa(): BufferGeometry[] {
  // Definitive model (round 111): smoother masses and secondary
  // anatomy inside the same envelope — pointed banded gaster of
  // four swelling segments with dorsal spots, pale belly and sting
  // behind a thread petiole with crested node, smooth sleek thorax
  // of pronotum/mesonotum with pale scutellum mark and side plates,
  // wings folded lengthwise over the back with veins along the
  // fold, wide head with kidney compound eyes and pseudopupils,
  // three ocelli, pale clypeus, toothed mandibles and palps,
  // antennae with the funicule curled down, and six long jointed
  // legs dangling below the body. Mandible teeth x=.5, sting
  // x=-.5, antenna tips y=.5, wing spots z=+-.5 and feet y=-.5.
  // Never the bee's fuzz or the ant's two-node waist.
  return [
    // pointed banded segmented gaster behind the thread petiole
    ...segmentedAbdomen([-Z37, -Z28, -Z19, -Z1], 0, 0, [Z18, Z38, Z36], -N25, Z55),
    ...abdomenBands([-Z325, -Z235, -Z145], [Z04, Z47, Z45], Z34),
    cone({ p: [-Z45, 0, 0], s: [Z14, Z1, Z14], r: ROT_TIP_NEG_X, h: Z55, f: Z62 }),
    box({ p: POS_NEG24N2400, s: [Z3, Z06, Z22], h: U122, f: Z45 }),
    ...both(side =>
      [-Z3, -Z19].map(x =>
        box({ p: [x, Z12, side * Z23], s: [Z06, Z09, Z07], h: U145, f: Z55 }),
      ),
    ),
    box({ p: [-Z03, -Z02, 0], s: [Z14, Z06, Z06], h: Z58, f: Z6 }),
    ellipsoidLow({ p: [Z01, Z03, 0], s: [Z09, Z16, Z13], h: Z82, f: Z65 }),
    box({ p: [Z01, Z12, 0], s: [Z07, Z04, Z09], h: Z62, f: Z68 }),
    // smooth sleek thorax with pale scutellum mark, no fuzz
    ellipsoid({ p: [Z13, Z05, 0], s: [Z32, Z47, Z45], h: Z9, f: Z7 }),
    ellipsoidLow({ p: POS_201400, s: [Z2, Z3, Z36], f: Z72 }),
    ellipsoidLow({ p: [Z05, Z1, 0], s: [Z16, Z32, Z34], h: Z84, f: Z68 }),
    box({ p: [0.0, Z28, 0], s: [Z13, Z06, Z22], h: U145, f: Z75 }),
    box({ p: [Z14, Z29, 0], s: [Z2, Z05, Z08], h: Z66, f: Z75 }),
    box({ p: [Z28, -Z12, 0], s: [Z08, Z15, Z18], h: Z82, f: Z7 }),
    ...both(side => [
      box({ p: [Z16, Z02, side * Z23], s: [Z2, Z22, Z06], h: Z8, f: Z68 }),
      box({ p: [Z22, Z24, side * Z16], s: [Z09, Z05, Z09], h: U14, f: Z75 }),
    ]),
    // wide head, kidney eyes, ocelli, pale clypeus and mandibles
    ellipsoid({ p: [Z37, Z1, 0], s: [Z24, Z43, Z5] }),
    ...compoundEyes(Z38, Z18, Z21, [Z12, Z29, Z1]),
    box({ p: [Z46, -Z02, 0], s: [Z07, Z19, Z2], h: U16 }),
    ...ocelli(Z4, Z33),
    ...both(side => [
      box({ p: [Z38, -Z08, side * Z22], s: SIZE_142008, h: Z92 }),
      box({ p: [Z44, Z18, side * Z26], s: SIZE_050805, h: Z08 }),
      cone({ p: [Z435, -Z16, side * Z13], s: [Z1, Z11, Z09], r: [0, side * -Z35, -Q], h: Z48 }),
      ...[-Z2, -Z13].map(y =>
        box({ p: [Z475, y, side * Z1], s: SIZE_05045045, h: Z4 }),
      ),
      box({ p: [Z43, -Z25, side * Z07], s: SIZE_080404, r: [0, side * -Z3, -Z3], h: Z66 }),
      // wing folded lengthwise over the back, veins along the fold
      ellipsoidLow({ p: [-Z08, Z31, side * Z25], s: [Z7, Z07, Z22], r: [side * Z52, 0, Z08], h: U145, f: Z95 }),
      ellipsoidLow({ p: [-Z18, Z24, side * Z24], s: [Z48, Z06, Z18], r: [side * Z58, 0, Z06], h: U132, f: Z92 }),
      ...[Z12, -Z08, -Z28].map(x =>
        box({ p: [x, Z36, side * Z3], s: SIZE_16253, r: [side * Z52, 0, Z08], h: Z85, f: Z95 }),
      ),
      box({ p: [-Z08, Z27, side * Z35], s: SIZE_56356, r: [side * Z52, 0, Z08], h: Z68, f: Z95 }),
      box({ p: [Z14, Z36, side * Z46], s: [Z09, Z05, Z08], h: U155, f: Z95 }),
    ]),
    ...elbowedAntennae(Z35, Z25, Z11, Z02, Z03, Z47),
    // long legs dangling below the body, feet at the envelope floor
    ...insectLegsFine(
      [[Z25, Z33, Z35], [Z11, Z1, Z12], [-Z03, -Z16, -Z28]],
      -Z18,
      -Z08,
      Z55,
    ),
  ]
}

/** Straight bead/thread antennae (round 112 slimming): shaft, bead
 *  segments climbing up-forward-out and a tip bead closing y=.5 —
 *  shared by the definitive cupim (short moniliform, no elbow of
 *  the ant), grilo and barata (long thread). */
function threadAntennae(
  x: number,
  y: number,
  z: number,
  len: number,
  beads: number,
  spread: number,
) {
  return both(side => [
    box({ p: [x, y, side * z], s: [N25, len, N25], r: [side * spread, 0, -Z18], h: Z58 }),
    ...Array.from({ length: beads }, (_, i) =>
      box({
        p: [
          x + Z02 + i * N18,
          y + len / 2 - Z05 + (i / Math.max(1, beads - 1)) * (Z42 - (y + len / 2 - Z05)),
          side * (z + N35 + i * Z04),
        ],
        s: SIZE_CUBE_045,
        r: [side * Z4, 0, -Z2],
        h: Z72,
      }),
    ),
    box({
      p: [x + Z02 + beads * N18, Z465, side * (z + N35 + beads * Z04)],
      s: SIZE_050705,
      h: Z55,
    }),
  ])
}

/** Segmented cerci trailing behind the abdomen (round 112
 *  slimming): tapering segments stepping back and out — shared by
 *  the definitive cupim (short), grilo (long) and barata. */
function cerciPair(x: number, y: number, z: number, segs: number, step: number) {
  return both(side =>
    Array.from({ length: segs }, (_, i) =>
      box({
        p: [x - i * step, y - i * Z012, side * (z + i * Z03)],
        s: [step + Z03, N45 - i * 0.006, N45 - i * 0.006],
        r: [0, side * -Z18, Z08],
        h: Z6,
        f: Z85,
      }),
    ),
  )
}

/** Chewing mouthparts (round 112 slimming): toothed mandibles
 *  closing x=.5 and two-segment palps — shared by the definitive
 *  cupim, grilo and barata. */
function mouthparts(x: number, y: number, z: number) {
  return both(side => [
    cone({ p: [x, y, side * z], s: [Z1, Z12, Z08], r: [0, side * -Z35, -Q], h: Z5 }),
    ...[-N55, Z015].map(dy =>
      box({ p: [x + N45, y + dy, side * (z - Z03)], s: SIZE_544, h: Z42 }),
    ),
    box({
      p: [x - Z01, y - Z1, side * (z - Z05)],
      s: [Z08, N35, N35],
      r: [0, side * -Z3, -Z3],
      h: Z68,
      f: Z95,
    }),
    box({ p: [x + Z02, y - Z13, side * (z - Z07)], s: SIZE_CUBE_045, h: Z75, f: Z95 }),
  ])
}

function cupim(): BufferGeometry[] {
  // Definitive model (round 112): smoother masses and secondary
  // anatomy inside the same envelope — pale soft segmented abdomen
  // of four swelling segments with dark bands, tergite plates,
  // spiracles, dorsal stripe, pale belly and short cerci, broad
  // thorax of pronotum/mesonotum/metathorax joined to the abdomen
  // with no petiole waist, big head with cheeks, clypeus,
  // fontanelle pore, small compound eyes with pseudopupils,
  // antennal sockets, toothed mandibles and palps, straight
  // moniliform bead antennae and six short jointed legs. Mandible
  // teeth x=.5, abdomen/cerci x=-.5, antenna tips y=.5, flank
  // spots z=+-.5 and feet y=-.5. No narrow waist, elbowed
  // antennae or wings — never the ant read.
  return [
    // segmented oval abdomen closing the rear, no waist before it
    ...segmentedAbdomen([-Z38, -Z29, -Z2, -Z11], -Z02, 0, [Z19, Z52, Z58], -Z03, Z55),
    ...abdomenBands([-Z335, -Z245, -Z155], [Z03, Z62, Z68], Z8, -Z02),
    cone({ p: [-Z43, -Z04, 0], s: [Z12, Z14, Z2], r: ROT_TIP_NEG_X, h: Z9, f: Z65 }),
    box({ p: [-Z25, Z28, 0], s: [Z34, Z05, Z08], h: Z72, f: Z55 }),
    box({ p: [-Z25, -Z3, 0], s: [Z32, Z06, Z28], h: U13, f: Z45 }),
    ...both(side => [
      ...[-Z34, -Z24, -Z14].map(x =>
        box({ p: [x, Z04, side * Z455], s: [Z06, Z14, Z09], h: U135, f: Z55 }),
      ),
      ...[-Z32, -Z23, -Z14].map(x =>
        box({ p: [x, -Z14, side * Z36], s: SIZE_040505, h: Z45, f: Z55 }),
      ),
      box({ p: [-Z24, Z3, side * Z18], s: [Z2, Z04, Z05], h: U12, f: Z7 }),
    ]),
    // broad thorax: pronotum saddle over meso/metathorax masses
    ellipsoidFine({ p: [Z08, 0.0, 0], s: [Z34, Z46, Z5], h: U102, f: Z65 }),
    ellipsoidLow({ p: [Z16, Z14, 0], s: [Z24, Z3, Z44], h: U112, f: Z7 }),
    ellipsoidLow({ p: [0.0, Z08, 0], s: [Z2, Z34, Z42], h: Z95, f: Z65 }),
    box({ p: [Z1, Z26, 0], s: [Z3, Z05, Z12], h: Z8, f: Z72 }),
    box({ p: [Z24, -Z16, 0], s: [Z08, Z16, Z22], h: Z92, f: Z7 }),
    ...both(side => [
      box({ p: [Z14, 0.0, side * Z26], s: [Z24, Z24, Z07], h: Z94, f: Z65 }),
      box({ p: [Z02, -Z14, side * Z24], s: [Z16, Z16, Z07], h: Z88, f: Z6 }),
      box({ p: [Z2, Z22, side * Z18], s: [Z09, Z05, Z09], h: U125, f: Z72 }),
    ]),
    // big head, cheeks, clypeus, fontanelle and small eyes
    ellipsoidFine({ p: POS_360800, s: [Z26, Z52, Z56] }),
    ...compoundEyes(Z4, Z18, Z26, [Z08, Z13, Z08]),
    box({ p: [Z46, -Z02, 0], s: [Z06, Z16, Z2], h: U118 }),
    box({ p: [Z42, Z3, 0], s: [Z06, Z05, Z07], h: Z35 }),
    box({ p: [Z38, Z34, 0], s: [Z14, Z04, Z06], h: Z78 }),
    ...both(side => [
      box({ p: [Z36, -Z08, side * Z25], s: [Z16, Z22, Z08], h: U105 }),
      box({ p: [Z43, Z18, side * Z3], s: [N45, Z06, Z04], h: Z1 }),
      box({ p: [Z38, Z28, side * Z14], s: SIZE_070607, h: Z7 }),
    ]),
    ...mouthparts(Z43, -Z14, Z13),
    ...threadAntennae(Z36, Z3, Z12, Z3, 4, Z35),
    ...cerciPair(-Z375, -Z16, Z1, 2, Z07),
    ...insectLegsFine(
      [[Z24, Z3, Z34], SIZE_101012, [-Z04, -Z12, -Z22]],
      -Z16,
      -Z04,
      Z78,
    ),
  ]
}

function grilo(): BufferGeometry[] {
  // Definitive model (round 112): smoother masses and secondary
  // anatomy inside the same envelope — segmented abdomen under
  // flat tegmina with longitudinal/cross veins, dark margins, pale
  // sound mirror and file ridge, hindwing fan tip, long cerci and
  // needle ovipositor, pronotum saddle over a deep thorax, round
  // head with big compound eyes, pseudopupils, three ocelli,
  // clypeus, toothed mandibles and palps, thread antennae longer
  // than the body, huge chevron-banded jumping femora with groove,
  // long spined tibiae folded below, and four walking legs with a
  // pale tympanum on the front tibia. Mandible teeth x=.5,
  // cerci/ovipositor x=-.5, antenna tips y=.5, femora/tympana
  // z=+-.5 and feet y=-.5. Never the grasshopper's short antennae
  // or roof-folded tegmina.
  return [
    // segmented abdomen under the flat tegmina
    ...segmentedAbdomen([-Z36, -Z26, -Z16, -Z06], -Z1, 0, [Z19, Z42, Z48], -Z02, Z55),
    ...abdomenBands([-Z31, -Z21, -Z11], [Z03, Z5, Z56], Z58, -Z1),
    cone({ p: [-Z33, -Z16, 0], s: [Z05, Z34, Z05], r: ROT_TIP_NEG_X, h: Z62, f: Z8 }),
    ...both(side => [
      // flat tegmen, veins, dark margin, mirror and file ridge
      ellipsoidLow({ p: [-Z14, Z14, side * Z17], s: [Z7, Z15, Z34], r: [side * Z22, 0, Z04], h: U11, f: Z85 }),
      ...SIZE_102030.map(z =>
        box({ p: [-Z16, Z21, side * z], s: SIZE_58025035, r: ROT_Z_04, h: Z55, f: Z85 }),
      ),
      box({ p: [-Z15, Z19, side * Z2], s: [N25, Z03, Z26], r: rotX(side, Z22), h: Z68, f: Z85 }),
      box({ p: [-Z14, Z1, side * Z36], s: [Z62, Z04, Z07], r: ROT_Z_04, h: Z5, f: Z85 }),
      box({ p: [-Z02, Z2, side * Z16], s: [Z2, Z06, Z2], h: U145, f: Z85 }),
      box({ p: [Z08, Z16, side * Z28], s: [Z14, N35, Z05], h: Z45, f: Z85 }),
      // jumping femur with chevron bands and groove, knee cap
      ellipsoidLow({ p: [-Z04, 0.0, side * Z33], s: [Z58, Z32, Z32], r: [0, side * Z05, Z1], h: U104, f: Z5 }),
      ...[-Z22, -Z08, Z06].map(x =>
        box({ p: [x, Z02, side * Z45], s: [N45, Z26, Z09], r: ROT_Z_30, h: Z5, f: Z5 }),
      ),
      box({ p: [-Z04, Z14, side * Z42], s: [Z44, Z04, Z06], r: ROT_Z_10, h: Z62, f: Z5 }),
      // long spined tibia folded below the femur, tarsus and claw
      box({ p: [-Z12, -Z34, side * Z43], s: [Z62, N55, N55], h: Z66, f: Z25 }),
      ...[-Z32, -Z2, -Z08, Z04].map(x =>
        cone({ p: [x, -Z28, side * Z45], s: SIZE_030903, r: [side * Z6, 0, Z4], h: Z5, f: Z25 }),
      ),
      box({ p: [-Z42, -Z44, side * Z44], s: [Z15, Z1, Z11], h: Z6, f: 0 }),
      cone({ p: [-Z46, -Z47, side * Z44], s: SIZE_03507035, r: ROT_TIP_NEG_X_20, h: Z45, f: 0 }),
      // pale tympanum with rim on the front tibia
      box({ p: [Z28, -Z3, side * Z44], s: SIZE_091412, h: U155, f: 0 }),
      box({ p: [Z28, -Z3, side * Z48], s: SIZE_584, h: Z7, f: 0 }),
    ]),
    // hindwing fan tip peeking past the tegmina
    box({ p: [-Z4, Z08, 0], s: SIZE_200830, h: U14, f: Z9 }),
    // deep thorax, pronotum saddle with side lobes, neck
    ellipsoid({ p: [Z16, -Z02, 0], s: [Z32, Z5, Z5], f: Z65 }),
    ellipsoidLow({ p: [Z18, Z18, 0], s: [Z3, Z24, Z56], h: Z88, f: Z72 }),
    box({ p: [Z18, Z28, 0], s: [Z24, Z05, Z36], h: Z7, f: Z75 }),
    box({ p: [Z3, -Z18, 0], s: [Z08, Z16, Z2], h: Z8, f: Z7 }),
    // round head, big compound eyes, ocelli and clypeus
    ellipsoid({ p: [Z38, Z06, 0], s: [Z24, Z48, Z48] }),
    ...compoundEyes(Z4, Z16, Z21, [Z1, Z22, Z09]),
    box({ p: [Z46, -Z08, 0], s: [Z06, Z16, Z2], h: Z78 }),
    ...ocelli(Z42, Z3),
    ...both(side => [
      box({ p: [Z44, Z16, side * Z26], s: SIZE_050805, h: Z08 }),
    ]),
    ...mouthparts(Z43, -Z2, Z12),
    ...threadAntennae(Z34, Z28, Z1, Z34, 5, Z5),
    ...cerciPair(-0.288, -Z22, Z14, 4, N55),
    ...insectLegsFine(
      [[Z3, Z34, Z36], [Z14, Z16, Z18]],
      -Z18,
      -Z06,
      Z62,
    ),
  ]
}

function barata(): BufferGeometry[] {
  // Definitive model (round 112): smoother masses and secondary
  // anatomy inside the same envelope — flat oval body with
  // segmented abdomen, tergite rows, spiracles and pale underside,
  // leathery tegmina with central suture, longitudinal/cross
  // veins, dark margins and pale lateral stripes, semicircular
  // pronotum shield with pale rim, dark disc and blotches hiding
  // the tucked head, kidney compound eyes with pseudopupils, pale
  // fenestrae, clypeus, toothed mandibles and palps, long thread
  // antennae, segmented cerci, large flat coxal plates and six
  // spiny sprawling jointed legs. Shield/mandible teeth x=.5,
  // body/cerci x=-.5, antenna tips y=.5, tegmina/legs z=+-.5 and
  // feet y=-.5. Never the beetle's domed split elytra.
  return [
    // flat oval body and segmented abdomen, pale underside
    ellipsoid({ p: [-Z08, -Z16, 0], s: [Z84, Z42, Z92], f: Z4 }),
    box({ p: POS_NEG08N32, s: [Z78, Z24, Z8], h: U114, f: Z35 }),
    ...abdomenBands([-Z3, -Z18], [Z03, Z4, Z88], Z62, -Z14),
    ...both(side => [
      // leathery tegmen, veins, dark margin and pale stripe
      ellipsoidLow({ p: [-Z14, -Z02, side * Z24], s: [Z72, Z22, Z48], r: [side * Z18, 0, Z04], h: U106, f: Z7 }),
      ...[Z12, Z24, Z36].map(z =>
        box({ p: [-Z16, Z07, side * z], s: SIZE_58025035, r: ROT_Z_04, h: Z6, f: Z7 }),
      ),
      ...[-Z31, -Z03].map(x =>
        box({ p: [x, Z05, side * Z26], s: SIZE_25334, r: rotX(side, Z18), h: Z72, f: Z7 }),
      ),
      box({ p: [-Z14, -Z06, side * Z46], s: [Z6, Z05, Z08], r: ROT_Z_04, h: Z52, f: Z7 }),
      box({ p: [-Z14, Z02, side * Z44], s: SIZE_56356, r: ROT_Z_04, h: U145, f: Z7 }),
      // tergite row and spiracles along the flank
      ...[-Z3, -Z06].map(x =>
        box({ p: [x, -Z2, side * Z42], s: [Z07, Z1, Z08], h: Z9, f: Z45 }),
      ),
      ...[-Z3, -Z18, -Z06].map(x =>
        box({ p: [x, -Z28, side * Z44], s: SIZE_040505, h: Z45, f: Z45 }),
      ),
      // large flat coxal plates under the body, femur spines
      ...[Z26, Z06, -Z16].map(x =>
        box({ p: [x, -Z34, side * Z3], s: [Z16, Z08, Z24], h: Z82, f: Z25 }),
      ),
      ...[Z28, Z08, -Z16].map(x =>
        cone({ p: [x, -Z3, side * Z45], s: SIZE_03103, r: rotX(side, Z7), h: Z48, f: 0 }),
      ),
    ]),
    // central suture ridge between the tegmina
    box({ p: [-Z16, Z09, 0], s: [Z64, Z05, Z05], h: Z55, f: Z7 }),
    // semicircular pronotum shield: pale rim, dark disc, blotches
    ellipsoidFine({ p: POS_300200, s: [Z4, Z36, Z86], h: Z98, f: Z8 }),
    ellipsoidLow({ p: [Z34, Z1, 0], s: [Z3, Z18, Z72], h: U138, f: Z85 }),
    ellipsoidLow({ p: [Z3, Z15, 0], s: [Z26, Z13, Z52], h: Z6, f: Z85 }),
    box({ p: [Z3, Z22, 0], s: [Z2, Z04, Z08], h: Z75, f: Z85 }),
    ...both(side =>
      box({ p: [Z32, Z16, side * Z2], s: [Z1, Z05, Z12], h: Z42, f: Z85 }),
    ),
    // tucked head under the shield, kidney eyes and fenestrae
    ellipsoidLow({ p: [Z42, -Z22, 0], s: [Z16, Z3, Z38], h: Z88 }),
    ...compoundEyes(Z44, -Z14, Z17, SIZE_071608),
    box({ p: [Z47, -Z28, 0], s: [Z05, Z1, Z16], h: Z72 }),
    ...both(side => [
      box({ p: [Z46, -Z14, side * Z22], s: [N45, Z07, Z04], h: Z1 }),
      box({ p: [Z44, -Z02, side * Z14], s: SIZE_050506, h: U15 }),
      box({ p: [Z4, -Z3, side * Z16], s: [Z1, Z12, Z07], h: Z95 }),
    ]),
    ...mouthparts(Z43, -Z34, Z11),
    ...threadAntennae(Z36, Z22, Z14, Z44, 5, Z45),
    ...cerciPair(-Z33, -Z24, Z15, 3, Z06),
    ...insectLegsFine(
      [[Z3, Z34, Z36], [Z08, Z08, Z1], [-Z16, -Z28, -Z38]],
      -Z28,
      -Z16,
      Z6,
    ),
  ]
}

// ---------------------------------------------------------------------------
// Round 5: first own procedural models. Selected from the catalogue's
// high-priority groups where the generic silhouette lied most: hipopotamos
// and camelos were plain "quadrupede" (score 6: large, generic, >=1 m),
// pavoes plain "ave" (seven pairs, 1.5 m envelope, train/crest missing).
// Same contract as every class: authored in the unit cube, touching all
// six faces, one instanced mesh each — 24 draws for the 1,092 after round 6
// (tapires plain "quadrupede" at score 6; cisnes/perus plain "ave" at
// score 5), still noise against the scene. Round 7 adds girafas/bisoes
// (score 6, seven pairs) and abutres (score 5): 27 draws. Round 8 adds
// alces/bovinos/bufalos (score 6, seven pairs): 30 draws. Round 9 adds
// iaques/renas/cervos (the last score-6 groups) and retires the generic
// "galhada" class renas/cervos alone kept alive: 32 draws. Round 10 adds
// aguias/cormoroes/gansos (first score-4 groups: seven pairs, largest
// remaining generic-"ave" envelopes): 35 draws. Round 11 adds
// araras/faisoes/pinguins (score 4, seven pairs, next largest remaining
// generic-"ave" envelopes): 38 draws. Round 12 adds tucanos/patos/
// galinhas (score 4, seven pairs, next largest remaining generic-"ave"
// envelopes): 41 draws. Round 13 turns to the large score-4 groups
// elefantes/rinocerontes/cavalos (one pair each): tromba/chifre retire
// with their only groups and cavalos leave solipede to asnos/zebras, so
// three own models net +1 — 42 draws. Round 14 adds zebras/asnos (the
// last generic "solipede" groups, so that class retires) and kiwis
// (plain "ave"): net +2 — 44 draws. Round 15 adds
// falcoes_pequenos/cacatuas/corvos (score 4, seven pairs, next largest
// remaining generic-"ave" envelopes): 47 draws. Round 16 adds
// papagaios/turacos/gralhas (score 4, seven pairs, next largest
// remaining generic-"ave" envelopes): 50 draws. Round 17 adds
// marrecos/perdizes/pombos (score 4, seven pairs, next largest
// remaining generic-"ave" envelopes): 53 draws. Round 18 adds
// cucos/corujas_pequenas/rolinhas (score 4, seven pairs, next largest
// remaining generic-"ave" envelopes): 56 draws. Round 19 adds the
// coordination-selected gnus/avestruzes/ovelhas own models: 59 draws,
// with the diagnostic signal exaggerated inside the same envelope.
// Round 20 adds kudu/emas/cabras on the same terms: 62 draws. Round 21
// adds pelicanos/grous/casuares and retires the generic "ratita" class
// casuares alone kept alive: net +2 — 64 draws. Round 22 adds
// leoes/tigres/ursos_pardos: 67 draws. Round 23 adds orix/ibex/
// flamingos: 70 draws. Round 24 adds impala/gazelas/cegonhas and
// retires the generic "chifres" class impala/gazelas alone kept alive:
// net +2 — 72 draws. Round 25 adds pica_paus/poupas/codornas (score 4,
// seven pairs, largest remaining generic-"ave" envelopes): 75 draws.
// Round 26 adds martins_pescadores/periquitos/andorinhoes on the same
// terms: 78 draws. Round 27 adds cotovias/andorinhas/pardais on the
// same terms: 81 draws. Round 28 adds tentilhoes/canarios/pintassilgos
// on the same terms: 84 draws. Round 29 adds beija_flores (the last
// "alta" group) and garcas/ursos_negros (first "média", score 3) and
// retires the generic "bico-longo" class garcas alone kept alive and
// the generic "ave" class beija_flores alone kept alive: net +1 —
// 85 draws, and every bird group now carries an own model. Round 30
// adds tamanduas/crocodilianos/jaguares (next "média", score 3, by
// largest remaining envelope length): 88 draws. Round 31 adds
// leopardos/pumas/hienas on the same terms: 91 draws. Round 32 adds
// javalis/pandas/guepardos on the same terms: 94 draws. Round 33 adds
// porcos/lobos/porcos-formigueiros on the same terms: 97 draws. Round 34
// adds capivaras/iguanas/varanos on the same terms (envelope-length tie
// broken by volume): 100 draws. Round 35 adds teius/vombates/pangolins:
// 103 draws. Round 36 adds lontras/chacais/raposas (next "média" by
// score, then envelope length) and retire the generic "quadrupede"
// class chacais/raposas alone kept alive: net +2 — 105 draws. Round 37
// adds preguicas/coalas/castores (next "média", score 2, by largest
// remaining envelope volume): 108 draws. Round 38 adds
// texugos/tatus/porcos_espinhos (next "média", score 2, by largest
// remaining envelope length): 111 draws. Round 39 adds
// lebres/marmotas/mangustos on the same terms: 114 draws. Round 40
// adds coelhos/hiraxes/furoes on the same terms: 117 draws. Round 41
// adds suricatos/camaleoes/esquilos on the same terms: 120 draws.
// Round 45 adds macacos/jiboias/lemures and retires generic "primata"
// (macacos/lemures were its last groups): net +2 — 129 draws.
// Round 47 adds jabutis/tartarugas_semiaquaticas/cecilias (largest
// remaining envelopes) and retires generic "casco"/"serpente": net +1
// — 133 draws. Round 48 adds chinchilas/porquinhos_da_india/agamas
// (largest remaining envelopes): 136 draws. Status is registered in
// ANIMAL_MODELING_STATUS above for the catalogue Space.
// ---------------------------------------------------------------------------

function hipopotamo(): BufferGeometry[] {
  // Definitive model (round 59): smoother main masses and secondary
  // anatomy inside the same envelope — back/ears y=.5, muzzle x=.5,
  // tail x=-.5, flanks/feet z=+-.5, feet y=-.5.
  return [
    ellipsoidFine({ p: [-Z14, -Z24, 0], s: [Z72, Z42, 1.0], f: Z3 }),
    ellipsoidFine({ p: VEC39_0, s: [Z42, Z24, Z78], f: Z35 }),
    ellipsoid({ p: [-Z12, -Z28, 0], s: [Z66, Z3, Z94], h: U108, f: Z3 }),
    // shoulder and hip muscle masses standing proud of the flanks
    ...both(side => [
      ellipsoidLow({ p: [Z08, -Z12, side * Z39], s: [Z34, Z44, Z22], h: Z96, f: Z32 }),
      ellipsoidLow({ p: [-Z34, -Z1, side * Z39], s: [Z3, Z46, Z22], h: Z96, f: Z3 }),
      // flank skin folds behind the shoulder and before the hip
      box({ p: [-Z02, -Z08, side * Z45], s: SIZE_0354007, r: ROT_Z_12, h: Z78, f: Z35 }),
      box({ p: [-Z24, -Z08, side * Z45], s: [N35, Z38, Z07], r: ROT_Z_NEG_10, h: Z78, f: Z33 }),
    ]),
    // massive head carried low, squared muzzle reaching x=.5
    ellipsoid({ p: VEC39_1, s: [Z36, Z34, Z94], f: Z7 }),
    box({ p: [Z42, -Z12, 0], s: [Z16, Z26, Z8], h: Z94, f: Z85 }),
    box({ p: [Z4, -Z26, 0], s: [Z18, Z12, Z56], h: U105, f: Z85 }),
    // mouth line and chin crease across the muzzle front
    box({ p: [Z49, -Z13, 0], s: [Z02, N25, Z4], h: Z5, f: Z9 }),
    box({ p: [Z48, -Z27, 0], s: [Z03, Z02, Z34], h: Z72, f: Z9 }),
    // neck/dewlap folds and jowls where head meets body
    box({ p: [Z14, -Z14, 0], s: [Z1, Z5, Z7], h: Z86, f: Z55 }),
    box({ p: [Z2, -Z18, 0], s: [Z09, Z42, Z62], h: Z9, f: Z6 }),
    ...both(side => [
      box({ p: [Z3, -Z14, side * Z28], s: [Z24, Z3, Z16], h: Z98, f: Z75 }),
      // raised nostril bumps with a dark slit, brow ridge over the eye,
      // small ear with a paler inner face — the surface-swimming read
      ellipsoid({ p: [Z44, Z18, side * Z16], s: [Z12, Z14, Z16], h: Z85 }),
      box({ p: [Z485, Z2, side * Z16], s: [Z03, N25, Z09], r: rotX(side, Z4), h: Z35 }),
      box({ p: [Z34, Z2, side * Z2], s: [Z12, Z07, Z14], h: Z8 }),
      ellipsoid({ p: [Z34, Z16, side * Z2], s: [Z08, Z09, Z1], h: Z4 }),
      ellipsoid({ p: [Z24, Z28, side * Z24], s: [Z09, Z44, Z11], h: Z85 }),
      box({ p: [Z25, Z38, side * Z29], s: [Z06, Z13, Z04], h: U125 }),
      // lower canine tusk peeking at the muzzle corner
      cone({ p: [Z46, -Z14, side * Z2], s: SIZE_071407, h: U13, f: Z9 }),
    ]),
    // short tail with separate strands reaching x=-.5
    box({ p: [-Z46, 0.0, 0], s: [Z08, Z34, Z1], h: Z8 }),
    ...OFFSETS_04.map(z =>
      box({ p: [-Z48, -Z1, z], s: SIZE_4183, h: Z62 }),
    ),
    // short column legs, knee/hock bumps and four toes with nails
    ...legs(Z22, -Z34, -Z18, Z13, Z4),
    ...XS_22NEG34.flatMap(x =>
      both(side => [
        ellipsoidLow({ p: [x + (x > 0 ? Z05 : -Z05), -Z3, side * Z4], s: SIZE_141618, h: Z82, f: 0 }),
        box({ p: [x + Z04, -Z47, side * Z4], s: [Z12, Z06, Z2], h: Z66, f: 0 }),
        ...[-Z066, -Z022, Z022, Z066].map(dz =>
          box({ p: [x + Z11, -Z47, side * Z4 + dz], s: [Z07, N55, 0.036], h: U115, f: 0 }),
        ),
      ]),
    ),
  ]
}

function camelo(): BufferGeometry[] {
  // Definitive model (round 59): smoother masses and secondary anatomy
  // inside the same envelope — hump crests/head y=.5, muzzle x=.5,
  // tail x=-.5, feet z=+-.5 and y=-.5.
  return [
    ellipsoidFine({ p: POS_NEG100800, s: [Z66, Z5, Z46], f: Z35 }),
    ellipsoidFine({ p: [Z18, Z1, 0], s: [Z34, Z48, Z42], f: Z45 }),
    ellipsoidFine({ p: POS_NEG080800, s: [Z56, Z26, Z4], h: U11, f: Z3 }),
    // rib/flank panels and shoulder/hip muscles on both sides
    ...both(side => [
      ellipsoidLow({ p: [-Z12, Z04, side * Z21], s: [Z42, Z38, Z09], h: Z94, f: Z34 }),
      ellipsoidLow({ p: [Z16, -Z02, side * Z21], s: [Z24, Z42, Z09], h: Z96, f: Z4 }),
      ellipsoidLow({ p: [-Z36, 0, side * Z21], s: [Z22, Z4, Z09], h: Z96, f: Z32 }),
    ]),
    // two humps (Bactrian, the catalogue reference form) with a dip
    // between, darker winter hair crests reaching y=.5
    ellipsoid({ p: [-Z28, Z32, 0], s: [Z28, Z36, Z24], h: Z94, f: Z45 }),
    ellipsoid({ p: [Z02, Z32, 0], s: [Z28, Z36, Z24], h: Z94, f: Z45 }),
    ...[-Z28, Z02].flatMap(x =>
      OFFSETS_07.map(dx =>
        cone({ p: [x + dx, Z47, 0], s: [Z07, Z06, Z12], h: Z62, f: Z55 }),
      ),
    ),
    // U-shaped neck in two smoother segments, throat mane in tufts,
    // chest callus where the folded legs bear weight at rest
    limbFine({ p: [Z26, Z14, 0], s: [Z14, Z54, Z15], r: ROT_Z_NEG_32, f: Z8 }),
    limbFine({ p: [Z36, Z3, 0], s: [Z12, Z36, Z13], r: ROT_Z_22, f: Z9 }),
    ...QUAD.map(i =>
      box({
        p: [Z24 + i * N35, Z02 + i * Z1, 0],
        s: [Z06, Z13, Z09],
        r: ROT_Z_NEG_28,
        h: Z66,
        f: Z85,
      }),
    ),
    box({ p: [Z24, -Z16, 0], s: SIZE_181430, h: Z78, f: Z5 }),
    // long head: jaw, split upper lip and nostril slits at x=.5,
    // brow/lash line over each eye, small ears with pale inners
    ellipsoid({ p: [Z4, Z42, 0], s: [Z19, Z16, Z15] }),
    box({ p: [Z42, Z35, 0], s: [Z16, Z1, Z18], h: U105 }),
    box({ p: [Z46, Z38, 0], s: [Z08, Z12, Z16], h: Z9 }),
    ...both(side => [
      box({ p: [Z49, Z4, side * Z04], s: [Z02, Z07, Z06], h: Z72 }),
      box({ p: [Z485, Z44, side * N55], s: [Z03, Z02, Z05], r: rotX(side, Z5), h: Z4 }),
      box({ p: [Z43, Z455, side * Z105], s: SIZE_070203, h: Z45 }),
      box({ p: [Z43, Z435, side * Z11], s: [Z04, N35, N25], h: Z18 }),
      cone({ p: [Z34, Z47, side * Z1], s: SIZE_070607, h: Z85 }),
      box({ p: [Z35, Z465, side * Z12], s: [Z04, N45, Z03], h: U13 }),
    ]),
    // tail with separate tuft strands reaching x=-.5
    box({ p: [-Z47, -Z05, 0], s: [N45, Z5, Z08], h: Z78 }),
    box({ p: [-Z45, -Z32, 0], s: SIZE_101611, h: Z68 }),
    ...strands(-Z48, -Z38, Z04, Z16, Z58, N28),
    // long legs: upper muscle, knee/hock callus, fetlock and a padded
    // two-toed foot with a nail on each toe, out to z=+-.5
    ...legs(Z18, -Z34, -Z04, N75),
    ...[Z18, -Z34].flatMap(x =>
      both(side => [
        ellipsoidLow({ p: [x, -Z12, side * Z42], s: [Z16, Z3, Z15], h: Z94, f: Z1 }),
        box({ p: [x + (x > 0 ? N55 : -N55), -Z28, side * Z42], s: [Z05, Z09, Z12], h: Z7, f: 0 }),
        box({ p: [x, -Z4, side * Z42], s: [Z1, Z09, Z14], h: Z86, f: 0 }),
        ...[-Z04, Z04].flatMap(dz => [
          box({ p: [x + Z03, -Z465, side * Z42 + dz], s: [Z11, Z07, Z07], h: Z72, f: 0 }),
          box({ p: [x + Z09, -Z455, side * Z42 + dz], s: [N35, N45, N45], h: Z5, f: 0 }),
        ]),
      ]),
    ),
  ]
}

function pavao(): BufferGeometry[] {
  // Definitive model (round 62): smoother masses and secondary anatomy
  // inside the same envelope — crest y=.5, beak x=.5, train x=-.5,
  // wings z=+-.5 and feet y=-.5. The train carries the length, so the
  // body sits forward and the eye spots read along the trailing feathers.
  return [
    // trailing train in layered feather rows, tips fanning at x=-.5
    ellipsoidFine({ p: [-Z3, -Z3, 0], s: [Z4, Z24, Z52], h: Z9, f: Z6 }),
    ...TRIO.flatMap(row =>
      [-Z28, -Z14, 0, Z14, Z28].map(z =>
        box({
          p: [-Z395 + row * Z1, -Z36 + row * Z05, z * (1 - row * Z18)],
          s: [Z17, Z05, Z13],
          r: [0, -z * Z7, Z06],
          h: Z86 + row * Z05,
          f: Z7,
        }),
      ),
    ),
    // eye spots: pale ocellus with a dark centre along the train
    ...[-Z24, -Z12, 0, Z12, Z24].flatMap(z => [
      ellipsoidLow({ p: [-Z4, -Z27, z], s: [Z1, Z05, Z09], h: U128, f: Z7 }),
      box({ p: [-Z4, -Z24, z], s: [Z05, Z03, N45], h: Z32, f: Z7 }),
    ]),
    // tail coverts rising where the train meets the body
    ellipsoidFine({ p: POS_NEG14N1200, s: [Z36, Z34, Z44], f: Z55 }),
    // compact body and upright breast
    ellipsoidFine({ p: [Z08, -Z08, 0], s: [Z48, Z5, Z52], f: Z4 }),
    ellipsoidFine({ p: [Z22, Z02, 0], s: [Z32, Z52, Z44], h: U108, f: Z55 }),
    // folded wings to z=+-.5 with covert rows and primary tips
    // crossing over the train base; browner read via shade
    ...both(side => [
      ellipsoid({ p: [0, -Z06, side * Z36], s: [Z44, Z34, Z28], h: Z78, f: Z65 }),
      ...TRIO.map(i =>
        box({
          p: [-Z1 + i * Z11, Z03 - i * Z07, side * Z43],
          s: [Z15, Z13, Z1],
          r: [side * Z15, 0, Z15],
          h: Z84,
          f: Z65,
        }),
      ),
      box({
        p: [-Z26, -Z18, side * Z41],
        s: [Z3, Z1, Z12],
        r: [0, side * -Z2, Z1],
        h: Z7,
        f: Z7,
      }),
    ]),
    // long erect neck with throat feather strands, small head, pale
    // cheek stripes above and below the eye, beak tip reaching x=.5
    limbFine({ p: [Z3, Z2, 0], s: [Z12, Z44, Z16], r: ROT_Z_NEG_18, f: Z9 }),
    box({ p: [Z34, Z12, 0], s: [Z06, Z24, Z1], r: ROT_Z_NEG_18, h: U114, f: Z9 }),
    ellipsoidFine({ p: [Z36, Z38, 0], s: [Z2, Z14, Z2] }),
    ...both(side => [
      box({ p: [Z38, Z425, side * Z095], s: SIZE_9253, h: U15 }),
      box({ p: [Z38, Z34, side * Z095], s: SIZE_9253, h: U15 }),
      box({ p: [Z4, Z385, side * Z1], s: SIZE_03503503, h: Z15 }),
      box({ p: [Z44, Z375, side * Z03], s: [Z03, Z02, Z02], h: Z35 }),
    ]),
    cone({ p: [Z46, Z36, 0], s: [Z08, Z08, Z08], r: ROT_TIP_X, h: Z55 }),
    cone({ p: [Z45, Z325, 0], s: SIZE_756, r: ROT_TIP_X, h: Z5 }),
    // crest fan: five separate stems with spatula tips reaching y=.5
    ...[-Z1, -Z05, 0, Z05, Z1].flatMap(z => [
      box({ p: [Z34, Z455, z], s: [N25, Z07, N25], r: [z * U14, 0, 0], h: Z85 }),
      ellipsoidLow({ p: [Z34, Z48, z * U115], s: SIZE_070407, h: U118 }),
    ]),
    // thin legs with three forward toes, a back toe and a spur,
    // feet at y=-.5
    ...both(side => [
      limbFine({ p: [Z1, -Z36, side * Z13], s: SIZE_5285, h: Z6, f: 0 }),
      ...OFFSETS_45.map(a =>
        box({
          p: [Z16, -Z48, side * Z34 + a * Z18],
          s: [Z22, Z04, Z07],
          r: [0, -a * Z7, 0],
          h: Z6,
          f: 0,
        }),
      ),
      box({ p: [Z02, -Z48, side * Z3], s: [Z12, Z04, Z06], h: Z6, f: 0 }),
      cone({ p: [Z05, -Z42, side * Z16], s: SIZE_040904, r: ROT_TIP_NEG_X, h: Z45, f: 0 }),
    ]),
  ]
}

function tapir(): BufferGeometry[] {
  // Definitive model (round 61): smoother masses and secondary anatomy
  // inside the same envelope — arched back/ears y=.5, proboscis x=.5,
  // stub tail x=-.5, flanks/toes z=+-.5 and feet y=-.5.
  return [
    ellipsoidFine({ p: POS_NEG100600, s: [Z74, Z56, Z68], f: Z3 }),
    ellipsoidFine({ p: [-Z04, Z2, 0], s: [Z56, Z38, Z62], f: Z35 }),
    ellipsoidFine({ p: [-Z32, Z08, 0], s: [Z36, Z52, Z64], f: Z3 }),
    ellipsoid({ p: POS_NEG061400, s: [Z62, Z3, Z6], h: U108, f: Z3 }),
    ellipsoidFine({ p: [Z18, Z08, 0], s: [Z38, Z52, Z64], f: Z45 }),
    // shoulder/hip muscles and flank skin folds over the barrel
    ...both(side => [
      ellipsoidLow({ p: [Z18, -Z06, side * Z42], s: [Z26, Z48, Z16], h: Z94, f: Z4 }),
      ellipsoidLow({ p: [-Z34, -Z04, side * Z42], s: [Z24, Z46, Z16], h: Z94, f: Z32 }),
      box({ p: [-Z02, Z02, side * Z45], s: [N35, Z44, Z07], r: ROT_Z_10, h: Z8, f: Z34 }),
      box({ p: [Z26, Z06, side * Z4], s: [Z03, Z4, Z06], r: ROT_Z_NEG_15, h: Z82, f: Z5 }),
    ]),
    // short mane along the neck crest, broken into separate strands
    box({ p: [Z14, Z35, 0], s: [Z36, Z16, Z08], r: ROT_Z_NEG_18, h: Z65, f: Z7 }),
    ...[Z02, Z12, Z22].map(x =>
      box({ p: [x, Z42, 0], s: SIZE_07105, r: ROT_Z_NEG_25, h: Z55, f: Z8 }),
    ),
    // wedge head sloping down to the short proboscis — the read that
    // separates a tapir from the generic quadruped; jaw and chin below
    box({ p: POS_281800, s: [Z26, Z38, Z36], r: ROT_Z_NEG_35, f: Z8 }),
    ellipsoidFine({ p: [Z37, Z22, 0], s: [Z24, Z32, Z32], f: Z9 }),
    box({ p: [Z38, -Z04, 0], s: [Z16, Z12, Z3], h: Z98, f: Z95 }),
    // proboscis in segments with ring folds, nostrils at the tip and
    // the mouth line under it, tip reaching x=.5
    limbFine({ p: [Z43, Z02, 0], s: [Z09, Z34, Z19], r: ROT_Z_12, h: Z92 }),
    ...[Z1, Z02, -Z06].map(y =>
      box({ p: [Z445 - (Z1 - y) * Z12, y, 0], s: [Z1, N28, Z2], h: Z78 }),
    ),
    box({ p: [Z45, -Z16, 0], s: [Z1, Z16, Z2], h: Z9 }),
    box({ p: [Z495, -Z2, 0], s: SIZE_1216, h: Z45 }),
    // oval ears with pale rims reaching y=.5, brow ridge and small
    // dark eyes, nostril slits on the proboscis tip
    ...both(side => [
      ellipsoidLow({ p: [Z24, Z43, side * Z26], s: [Z09, Z14, Z07], h: Z8 }),
      box({ p: [Z24, Z475, side * Z26], s: [Z07, Z05, Z05], h: U15 }),
      box({ p: [Z4, Z33, side * Z19], s: SIZE_0702508, h: Z62 }),
      box({ p: [Z4, Z28, side * Z19], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z49, -Z13, side * N55], s: [Z02, Z03, Z05], h: Z35 }),
    ]),
    // stub tail reaching x=-.5
    box({ p: [-Z46, Z14, 0], s: [Z08, Z3, Z1], h: Z8 }),
    ellipsoidLow({ p: POS_NEG440200, s: [Z09, Z14, Z11], h: Z68 }),
    // short legs: upper muscle, knee/hock, and nailed toes — four on
    // the fore feet, three on the hind, the tapir's own count
    ...legs(Z22, -Z34, -Z14, Z12, Z34),
    ...XS_22NEG34.flatMap(x =>
      both(side => [
        ellipsoidLow({ p: [x, -Z2, side * Z4], s: VEC39_18, h: Z94, f: Z08 }),
        box({ p: [x + (x > 0 ? Z05 : -Z05), -Z34, side * Z4], s: SIZE_5813, h: Z78, f: 0 }),
        ...(x > 0 ? [-N75, -N25, N25, N75] : TOE_OFFSETS_06).map(dz =>
          box({ p: [x + Z05, -Z465, side * Z4 + dz], s: [Z13, Z07, N45], h: Z55, f: 0 }),
        ),
      ]),
    ),
  ]
}

function cisne(): BufferGeometry[] {
  // Definitive model (round 64): smoother masses and secondary anatomy
  // inside the same envelope — crown/knob y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. The neck, not the body, carries
  // the height (mute-swan read).
  return [
    // low oval body, upright breast and paler belly
    ellipsoidFine({ p: [-Z16, -Z06, 0], s: [Z6, Z62, Z68], f: Z35 }),
    ellipsoidFine({ p: [Z1, -Z08, 0], s: [Z4, Z56, Z6], h: U105, f: Z5 }),
    ellipsoid({ p: POS_NEG08N34, s: [Z52, Z3, Z56], h: U108, f: Z3 }),
    // folded wings raised over the back to z=+-.5, covert rows stepping
    // down the flank and primary tips crossing over the tail base
    ...both(side => [
      ellipsoidFine({
        p: [-Z2, Z16, side * Z38],
        s: [Z52, Z44, Z24],
        r: [side * -Z14, 0, Z16],
        h: Z94,
        f: Z65,
      }),
      ...TRIO.map(i =>
        box({
          p: [-Z02 - i * Z13, Z1 - i * Z06, side * Z435],
          s: [Z18, Z12, Z09],
          r: [side * -Z12, 0, Z14],
          h: Z98,
          f: Z65,
        }),
      ),
      box({
        p: [-Z335, -Z08, side * Z3],
        s: [Z24, Z09, Z16],
        r: [0, side * Z18, Z22],
        h: Z9,
        f: Z75,
      }),
    ]),
    // short pointed tail in layered feathers, tip reaching x=-.5
    cone({ p: [-Z4, Z06, 0], s: [Z18, Z2, Z22], r: ROT_TIP_NEG_X, h: Z94, f: Z85 }),
    ...OFFSETS_12.map(z =>
      box({ p: [-Z395, -Z1, z], s: [Z18, Z06, Z1], r: [0, -z, Z3], h: Z96, f: Z85 }),
    ),
    // S-curved neck in three smoother segments — up from the breast,
    // back, then forward into the head — with feather-scale rows
    // stepping down the front of the curve
    limbFine({ p: [Z24, Z1, 0], s: [Z17, Z46, Z18], r: ROT_Z_NEG_30, f: Z85 }),
    limbFine({ p: [Z34, Z26, 0], s: [Z15, Z42, Z16], r: [0, 0, Z26], f: Z95 }),
    limbFine({ p: [Z29, Z36, 0], s: [Z14, Z22, Z17], r: ROT_Z_NEG_30 }),
    ...QUAD.map(i =>
      box({
        p: [Z325 - i * Z012, Z02 + i * Z09, 0],
        s: [Z04, Z06, Z11],
        r: [0, 0, i < 2 ? -Z3 : Z26],
        h: U106,
        f: Z9,
      }),
    ),
    // small head, crown at y=.5: cheek, dark lore running from eye to
    // bill, basal knob, upper/lower bill with nostril slits and a
    // darker nail, tip reaching x=.5 (orange reads through shade)
    ellipsoidFine({ p: [Z36, Z435, 0], s: [Z22, Z13, Z15] }),
    ellipsoidLow({ p: POS_334000, s: [Z16, Z1, Z17], h: U104 }),
    ellipsoidLow({ p: [Z42, Z47, 0], s: SIZE_768, h: Z35 }),
    cone({ p: POS_455425, s: [Z08, Z09, Z11], r: ROT_TIP_X, h: Z65 }),
    cone({ p: [Z45, Z395, 0], s: SIZE_050809, r: ROT_TIP_X, h: Z55 }),
    box({ p: [Z49, Z42, 0], s: SIZE_257, h: Z4 }),
    ...both(side => [
      box({ p: [Z41, Z45, side * N85], s: [Z09, Z03, N25], h: Z3 }),
      box({ p: [Z4, Z45, side * Z09], s: [N35, N35, N25], h: Z12 }),
      box({ p: [Z455, Z44, side * Z04], s: SIZE_NOSTRIL, h: Z35 }),
    ]),
    // short legs set back, webbed feet at y=-.5 out to z=+-.5
    ...webbedFeet(Z02, Z08, Z62, Z55),
  ]
}

function peru(): BufferGeometry[] {
  // Definitive model (round 64): smoother masses and secondary anatomy
  // inside the same envelope — fan/crown y=.5, bill x=.5, fan back
  // x=-.5, fan/wings/feet z=+-.5 and feet y=-.5.
  // Upright tail fan: flattened feathers radiating in the y/z plane
  // behind the body, each with a pale tip band and a darker shaft.
  const fan = [-Z72, -Z54, -Z36, -Z18, 0, Z18, Z36, Z54, Z72].flatMap(angle => {
    const cy = Z14 + Z08 * Math.cos(angle)
    const cz = Z42 * Math.sin(angle)
    return [
      box({ p: [-Z465, cy, cz], s: [Z07, Z48, Z16], r: [angle, 0, 0], h: Z86, f: Z8 }),
      box({
        p: [-Z465, cy + Z18 * Math.cos(angle), cz + Z18 * Math.sin(angle)],
        s: [Z07, Z1, Z17],
        r: [angle, 0, 0],
        h: U122,
        f: Z8,
      }),
      box({ p: [-Z465, cy, cz], s: [Z07, Z44, N35], r: [angle, 0, 0], h: Z62, f: Z8 }),
    ]
  })
  return [
    ...fan,
    // covert rows where the fan meets the body
    ellipsoidLow({ p: [-Z3, -Z02, 0], s: [Z26, Z38, Z46], h: Z92, f: Z55 }),
    ...[-Z2, 0, Z2].map(z =>
      box({ p: [-Z36, Z08, z], s: VEC39_58, r: [z * U12, 0, Z2], h: Z98, f: Z7 }),
    ),
    // bulky body, upright breast and paler belly
    ellipsoidFine({ p: VEC39_0, s: [Z58, Z54, Z68], f: Z4 }),
    ellipsoidFine({ p: [Z22, -Z04, 0], s: [Z36, Z56, Z56], h: U105, f: Z55 }),
    ellipsoid({ p: [Z02, -Z32, 0], s: [Z5, Z28, Z58], h: U108, f: Z3 }),
    // wings drooping along the sides to z=+-.5, covert rows stepping
    // down the flank and primary tips sweeping back and down
    ...both(side => [
      ellipsoidFine({
        p: [-Z02, -Z2, side * Z37],
        s: [Z5, Z44, Z24],
        r: [side * -Z22, 0, Z12],
        h: Z82,
        f: Z65,
      }),
      ...TRIO.map(i =>
        box({
          p: [Z1 - i * Z13, -Z08 - i * Z08, side * Z44],
          s: [Z17, Z13, Z08],
          r: [side * -Z18, 0, Z14],
          h: Z9,
          f: Z65,
        }),
      ),
      box({
        p: [-Z26, -Z3, side * Z38],
        s: [Z24, Z09, Z14],
        r: [0, side * Z15, Z28],
        h: Z74,
        f: Z7,
      }),
    ]),
    // bare neck and head (shade read), crown at y=.5: caruncle bumps
    // down the neck sides, eye with pale ring, upper/lower bill with
    // nostril slits, tip reaching x=.5
    limbFine({ p: [Z3, Z18, 0], s: [Z12, Z48, Z16], r: [0, 0, -Z16], h: Z78, f: Z9 }),
    ellipsoid({ p: [Z38, Z42, 0], s: [Z2, Z16, Z2], h: Z82 }),
    cone({ p: POS_455425, s: [Z08, Z09, Z1], r: ROT_TIP_X, h: Z55 }),
    cone({ p: [Z45, Z39, 0], s: [Z05, Z08, Z08], r: ROT_TIP_X, h: Z5 }),
    ...both(side => [
      box({ p: [Z4, Z44, side * Z095], s: SIZE_045045025, h: Z15 }),
      box({ p: [Z4, Z475, side * Z09], s: [Z07, Z02, N25], h: U11 }),
      box({ p: [Z45, Z44, side * N35], s: SIZE_03501502, h: Z3 }),
      ...[Z06, Z16, Z26].map(y =>
        ellipsoidLow({ p: [Z32 - y * Z15, y, side * N85], s: SIZE_070905, h: Z62, f: Z95 }),
      ),
    ]),
    // snood in hanging segments over the bill, wattle under the chin
    // and the breast beard in separate strands — the domestic-turkey
    // read, in shade only (no display colours)
    ...[Z38, Z3, Z22].map(y =>
      box({ p: [Z435, y, 0], s: SIZE_495, h: Z5 }),
    ),
    ellipsoidLow({ p: [Z35, Z26, 0], s: SIZE_122414, h: Z55 }),
    ...strands(Z27, -Z22, Z05, Z3, Z42, N35),
    // strong legs with feathered thighs, three forward toes, a back
    // toe and a spur, feet at y=-.5 out to z=+-.5
    ...both(side => [
      ellipsoidLow({ p: [Z06, -Z3, side * Z2], s: [Z24, Z3, Z24], h: Z9, f: Z15 }),
      limbFine({ p: [Z08, -Z38, side * Z14], s: [Z06, Z24, Z06], h: Z6, f: 0 }),
      box({ p: [Z14, -Z48, side * Z3], s: SIZE_260440, h: Z62, f: 0 }),
      ...OFFSETS_45.map(a =>
        box({
          p: [Z18, -Z475, side * Z28 + a * Z16],
          s: SIZE_220507,
          r: [0, -a * Z7, 0],
          h: Z55,
          f: 0,
        }),
      ),
      box({ p: [0.0, -Z475, side * Z24], s: SIZE_120506, h: Z55, f: 0 }),
      cone({ p: [Z03, -Z42, side * Z16], s: SIZE_040904, r: ROT_TIP_NEG_X, h: Z45, f: 0 }),
    ]),
  ]
}

function girafa(): BufferGeometry[] {
  // Definitive model (round 59): smoother masses and secondary anatomy
  // inside the same envelope — ossicone knobs y=.5, muzzle x=.5,
  // tail x=-.5, hooves z=+-.5 and y=-.5.
  return [
    // sloping back: high withers, low rump, belly lighter
    ellipsoidFine({ p: [-Z14, 0, 0], s: [Z64, Z38, Z64], f: Z35 }),
    ellipsoidFine({ p: POS_120600, s: [Z36, Z42, Z58], f: Z45 }),
    ellipsoid({ p: POS_NEG034NEG0040, s: [Z3, Z34, Z58], f: Z3 }),
    ellipsoid({ p: [-Z12, -Z12, 0], s: [Z52, Z24, Z52], h: U112, f: Z3 }),
    // shoulder/hip muscles and chest between the forelegs
    ...both(side => [
      ellipsoidLow({ p: [Z12, -Z04, side * Z27], s: [Z26, Z4, Z14], h: Z96, f: Z38 }),
      ellipsoidLow({ p: [-Z34, -Z06, side * Z27], s: [Z24, Z36, Z14], h: Z96, f: Z32 }),
    ]),
    box({ p: [Z16, -Z16, 0], s: [Z22, Z2, Z36], h: U105, f: Z42 }),
    // long steep neck, smoother, with a segmented dark mane of tufts
    limbFine({ p: [Z24, Z24, 0], s: [Z16, Z48, Z2], r: ROT_Z_NEG_50, f: Z9 }),
    ...[0, 1, 2, 3, 4].map(i =>
      box({
        p: [Z08 + i * N45, Z13 + i * N75, 0],
        s: [N55, Z11, N55],
        r: ROT_Z_NEG_50,
        h: Z58,
        f: Z9,
      }),
    ),
    // small head: jaw, muzzle with nostrils and mouth at x=.5,
    // lash line over each eye, ears with pale inners
    ellipsoid({ p: [Z38, Z43, 0], s: [Z24, Z14, Z24] }),
    box({ p: [Z42, Z38, 0], s: [Z16, Z08, Z18], h: U108 }),
    box({ p: [Z45, Z4, 0], s: [Z1, Z1, Z16], h: Z9 }),
    box({ p: [Z49, Z375, 0], s: [Z02, N18, Z11], h: Z55 }),
    ...both(side => [
      box({ p: [Z485, Z42, side * Z05], s: [Z03, N25, N45], h: Z42 }),
      box({ p: [Z43, Z465, side * Z11], s: [Z06, N18, Z03], h: Z45 }),
      box({ p: [Z43, Z45, side * Z115], s: SIZE_0404025, h: Z18 }),
      ellipsoid({ p: [Z3, Z43, side * Z19], s: [Z09, Z06, Z14], h: Z85 }),
      box({ p: [Z31, Z43, side * Z24], s: [Z06, Z04, Z05], h: U13 }),
      // ossicone stalk with a knobbed tip reaching y=.5
      limbFine({ p: [Z33, Z465, side * Z08], s: [N45, Z07, N45], h: Z72 }),
      box({ p: [Z33, Z475, side * Z08], s: [Z07, Z05, Z07], h: Z6 }),
    ]),
    // thin tail with separate tuft strands, reaching x=-.5
    box({ p: [-Z46, -Z1, 0], s: [Z08, Z4, Z08], h: Z85 }),
    box({ p: [-Z45, -Z34, 0], s: [Z1, Z14, Z11], h: Z6 }),
    ...[-Z03, 0, Z03].map(z =>
      box({ p: [-Z48, -Z4, z], s: [Z04, Z14, 0.026], h: Z52 }),
    ),
    // long legs: upper muscle, knee/hock, pale stockings, fetlock,
    // dewclaws and the detailed cloven hoof (clean herd read)
    ...legs(Z14, -Z34, -Z1, Z09),
    ...hooves(Z14, -Z34, true),
    ...[Z14, -Z34].flatMap(x =>
      both(side => [
        ellipsoidLow({ p: [x, -Z16, side * Z42], s: [Z15, Z26, Z15], h: Z95, f: Z08 }),
        box({ p: [x + (x > 0 ? Z05 : -Z05), -Z29, side * Z42], s: [N45, Z08, Z12], h: Z78, f: 0 }),
        box({ p: [x, -Z37, side * Z47], s: [Z1, Z22, Z06], h: U135, f: 0 }),
        box({ p: [x - Z02, -Z43, side * Z42], s: [Z09, Z07, Z13], h: U11, f: 0 }),
        box({ p: [x - Z07, -Z45, side * Z42], s: SIZE_458, h: Z6, f: 0 }),
      ]),
    ),
  ]
}

function bisao(): BufferGeometry[] {
  // Definitive model (round 60): smoother masses and secondary anatomy
  // inside the same envelope — hump y=.5, muzzle x=.5, tail x=-.5,
  // cape/hooves z=+-.5 and feet y=-.5. Massive forequarters under the
  // shoulder hump; hindquarters visibly smaller (American bison read).
  return [
    ellipsoidFine({ p: [Z12, -Z02, 0], s: [Z56, Z6, Z96], f: Z35 }),
    ellipsoidFine({ p: POS_023400, s: [Z44, Z32, Z76], h: Z9, f: Z4 }),
    // darker cape over the forequarters, lighter belly behind it
    ellipsoidFine({ p: [Z2, -Z12, 0], s: [Z48, Z72, 1.0], h: Z82, f: Z45 }),
    ellipsoidFine({ p: [-Z3, Z06, 0], s: [Z36, Z3, Z44], f: Z3 }),
    ellipsoidLow({ p: [-Z24, -Z1, 0], s: [Z34, Z16, Z4], h: U108, f: Z3 }),
    // shoulder/hip muscles and the cape's hanging fringe where the dark
    // forequarter hair ends against the paler hindquarters
    ...both(side => [
      ellipsoidLow({ p: [Z14, -Z04, side * Z4], s: [Z3, Z52, Z18], h: Z78, f: Z4 }),
      ellipsoidLow({ p: [-Z34, Z04, side * Z28], s: [Z2, Z3, Z3], h: Z96, f: Z32 }),
      ...[Z14, -Z02, -Z18].map(y =>
        box({ p: [-Z05, y, side * Z45], s: [Z06, Z13, Z08], h: Z68, f: Z5 }),
      ),
    ]),
    // chest fringe hanging between the forelegs
    ...OFFSETS_12.map(z =>
      box({ p: [Z3, -Z32, z], s: [Z1, Z3, Z09], h: Z66, f: Z7 }),
    ),
    // head carried low: woolly forelock tufts, jaw, muzzle reaching
    // x=.5 with nostril slits and mouth line, beard in separate strands
    ellipsoid({ p: [Z36, -Z2, 0], s: [Z28, Z34, Z58], f: Z8 }),
    ellipsoid({ p: POS_301600, s: [Z3, Z3, Z52], h: Z8, f: Z85 }),
    ...OFFSETS_10.map(z =>
      cone({ p: [Z34, Z3, z], s: [Z12, Z12, Z11], h: Z68, f: Z95 }),
    ),
    box({ p: [Z42, -Z3, 0], s: [Z14, Z12, Z34], h: Z95, f: Z9 }),
    box({ p: [Z45, -Z24, 0], s: SIZE_102030, h: Z85, f: Z9 }),
    box({ p: [Z495, -Z31, 0], s: SIZE_010224, h: Z45, f: Z95 }),
    ...OFFSETS_05.map(z =>
      box({ p: [Z4, -Z39, z], s: SIZE_7224, h: Z58, f: Z95 }),
    ),
    // short horns curving out then up, with a boss and growth rings;
    // brow ridge, eye and ear with a paler inner face below them
    ...both(side => [
      box({ p: [Z3, Z1, side * Z27], s: VEC39_48, r: [side * Z4, 0, Z1], h: Z72 }),
      cone({ p: [Z3, Z12, side * Z3], s: [Z09, Z34, Z09], r: [side * Z9, 0, Z2], h: Z65 }),
      cone({ p: [Z28, Z24, side * Z42], s: SIZE_07207, r: [side * Z35, 0, Z15], h: Z65 }),
      box({ p: [Z295, Z16, side * Z37], s: [Z1, N35, Z1], r: [side * Z7, 0, Z18], h: Z5 }),
      box({ p: [Z29, Z21, side * Z42], s: SIZE_08503085, r: [side * Z5, 0, Z16], h: Z5 }),
      box({ p: [Z44, -Z01, side * Z18], s: SIZE_0702508, h: Z55 }),
      box({ p: [Z44, -Z06, side * Z18], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z485, -Z2, side * Z09], s: SIZE_3257, r: rotX(side, Z5), h: Z35 }),
      ellipsoidLow({ p: [Z28, Z02, side * Z3], s: [Z1, Z09, Z14], h: Z85 }),
      box({ p: [Z29, Z02, side * Z36], s: SIZE_0605504, h: U125 }),
    ]),
    // thin tail with separate tuft strands, reaching x=-.5
    box({ p: POS_NEG46N06, s: [Z08, Z44, Z08], h: Z8 }),
    ellipsoidLow({ p: [-Z44, -Z32, 0], s: [Z1, Z16, Z12], h: Z6 }),
    ...strands(-Z48, -Z4, Z04, Z14, Z52, N28),
    // shaggy foreleg pantaloons over the definitive herd legs
    ...both(side =>
      box({ p: [Z2, -Z3, side * Z42], s: [Z16, Z34, Z14], h: Z7, f: Z1 }),
    ),
    ...herdLegsFine(Z2, -Z34, -Z18, Z13, Z4),
  ]
}

function abutre(): BufferGeometry[] {
  // Definitive model (round 64): smoother masses and secondary anatomy
  // inside the same envelope — crown/ruff y=.5, beak hook x=.5, tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Hunched perched body with
  // arched shoulders; the bare head sinks into the pale ruff.
  return [
    ellipsoidFine({ p: POS_NEG081800, s: [Z74, Z44, Z98], r: ROT_Z_30, f: Z35 }),
    ellipsoidFine({ p: [Z12, -Z2, 0], s: [Z42, Z38, Z9], h: U105, f: Z5 }),
    ellipsoidFine({ p: [-Z18, -Z02, 0], s: [Z48, Z3, Z94], h: Z9, f: Z45 }),
    ellipsoid({ p: [-Z04, -Z38, 0], s: [Z6, Z2, Z88], h: U108, f: Z3 }),
    // pale ruff of separate feathers ringing the neck, top at y=.5
    ellipsoid({ p: [Z2, Z26, 0], s: [Z32, Z3, Z64], h: U115, f: Z8 }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => {
      const a = (i / 8) * Math.PI * 2
      return box({
        p: [Z2, Z305 + Z14 * Math.cos(a), Z19 * Math.sin(a)],
        s: [Z07, Z11, Z07],
        r: [a, 0, 0],
        h: U122,
        f: Z85,
      })
    }),
    // bare head (pale shade read), crown at y=.5: brow ridge over the
    // eye, cere, strong upper beak with hooked tip reaching x=.5,
    // lower beak, nostril slits and throat skin folds
    ellipsoidFine({ p: [Z34, Z36, 0], s: [Z24, Z2, Z36], h: U12 }),
    ellipsoidLow({ p: [Z31, Z32, 0], s: SIZE_181420, h: U112 }),
    cone({ p: [Z44, Z405, 0], s: [Z11, Z12, Z1], r: ROT_TIP_X, h: Z5 }),
    cone({ p: [Z47, Z33, 0], s: SIZE_061006, r: ROT_TIP_DOWN, h: Z45 }),
    cone({ p: [Z435, Z345, 0], s: SIZE_050908, r: ROT_TIP_X, h: Z55 }),
    box({ p: [Z42, Z45, 0], s: [Z08, Z05, Z12], h: Z85 }),
    ...both(side => [
      box({ p: [Z4, Z465, side * Z1], s: SIZE_8254, h: Z95 }),
      box({ p: [Z4, Z43, side * Z11], s: SIZE_0404025, h: Z15 }),
      box({ p: [Z45, Z44, side * Z04], s: SIZE_NOSTRIL, h: Z3 }),
      box({ p: [Z3, Z26, side * Z08], s: [Z06, Z1, Z04], r: ROT_Z_20 }),
    ]),
    // long folded wings reaching z=+-.5, darker than the body: covert
    // rows stepping down the flank, flat wing panel and primary
    // feathers sweeping back over the tail
    ...both(side => [
      ellipsoidFine({
        p: [-Z14, Z02, side * Z36],
        s: [Z56, Z5, Z24],
        r: [side * -Z15, 0, Z25],
        h: Z82,
        f: Z65,
      }),
      box({ p: [-Z2, -Z08, side * Z46], s: [Z4, Z3, Z08], h: Z84, f: Z65 }),
      ...TRIO.map(i =>
        box({
          p: [Z02 - i * Z14, Z12 - i * Z09, side * Z45],
          s: [Z18, Z14, Z07],
          r: [side * -Z12, 0, Z22],
          h: Z88,
          f: Z65,
        }),
      ),
      ...TRIO.map(i =>
        box({
          p: [-Z3 - i * Z03, -Z2 - i * Z03, side * (Z34 - i * Z07)],
          s: [Z22, Z07, Z11],
          r: [0, side * Z12, Z3],
          h: Z74,
          f: Z75,
        }),
      ),
    ]),
    // short wedge tail in layered feathers reaching x=-.5
    box({ p: [-Z405, -Z24, 0], s: [Z14, Z1, Z36], r: ROT_Z_35, h: Z85, f: Z85 }),
    ...OFFSETS_12.map(z =>
      box({ p: [-Z435, -Z3, z], s: [Z1, Z06, Z11], r: [0, -z, Z15], h: Z8, f: Z85 }),
    ),
    // feathered legs and taloned feet at y=-.5 out to z=+-.5: three
    // forward toes with curved talons and a back toe — the scavenger
    // grip, blunter than a hunting raptor's
    ...both(side => [
      ellipsoidLow({ p: [Z04, -Z3, side * Z2], s: [Z26, Z3, Z26], h: Z92, f: Z15 }),
      limbFine({ p: [Z06, -Z39, side * Z14], s: [Z09, Z22, Z09], h: Z9, f: 0 }),
      box({ p: [Z12, -Z48, side * Z3], s: SIZE_280440, h: Z62, f: 0 }),
      ...OFFSETS_45.flatMap(a => [
        box({
          p: [Z16, -Z475, side * Z28 + a * Z16],
          s: SIZE_200507,
          r: [0, -a * Z7, 0],
          h: Z58,
          f: 0,
        }),
        cone({
          p: [Z28, -Z47, side * Z28 + a * Z22],
          s: [N45, Z09, N45],
          r: [0, -a * Z7, -Q],
          h: Z42,
          f: 0,
        }),
      ]),
      box({ p: [-Z02, -Z475, side * Z24], s: SIZE_120506, h: Z58, f: 0 }),
      cone({ p: [-Z09, -Z47, side * Z24], s: SIZE_040804, r: ROT_TIP_NEG_X, h: Z42, f: 0 }),
    ]),
  ]
}

function alce(): BufferGeometry[] {
  // Definitive model (round 61): smoother masses and secondary anatomy
  // inside the same envelope — antler tines y=.5, muzzle x=.5, tail
  // x=-.5, palms/hooves z=+-.5 and feet y=-.5. Body carried high on
  // long legs, withers above the rump line.
  return [
    ellipsoidFine({ p: [-Z1, Z16, 0], s: [Z68, Z4, Z46], f: Z35 }),
    ellipsoidFine({ p: [Z14, Z2, 0], s: [Z38, Z46, Z44], f: Z45 }),
    ellipsoidFine({ p: [-Z34, Z14, 0], s: [Z3, Z4, Z44], f: Z3 }),
    ellipsoid({ p: [-Z08, Z02, 0], s: [Z54, Z2, Z38], h: U11, f: Z3 }),
    // shoulder/hip muscles and a flank fold under the high withers
    ...both(side => [
      ellipsoidLow({ p: [Z16, Z02, side * Z27], s: [Z24, Z42, Z14], h: Z95, f: Z4 }),
      ellipsoidLow({ p: [-Z36, Z02, side * Z26], s: [Z22, Z4, Z14], h: Z95, f: Z32 }),
      box({ p: [-Z04, Z04, side * Z32], s: [Z03, Z36, Z06], r: ROT_Z_10, h: Z84, f: Z34 }),
    ]),
    // short thick neck into a long drooping face; jaw under the muzzle,
    // which reaches x=.5 with nostril slits and a mouth line
    box({ p: POS_2820, s: [Z2, Z36, Z34], r: ROT_Z_NEG_40, f: Z85 }),
    ellipsoidFine({ p: [Z38, Z3, 0], s: [Z22, Z26, Z22] }),
    box({ p: [0.418, Z16, 0], s: [Z12, Z24, Z24], r: ROT_Z_18, h: Z92 }),
    box({ p: [Z4, Z02, 0], s: [Z13, Z1, Z2], h: Z98, f: Z95 }),
    box({ p: [Z475, Z08, 0], s: [Z04, Z02, Z18], h: Z45 }),
    // bell: the flap of skin hanging under the throat — moose only,
    // in separate strands
    box({ p: [Z34, -Z02, 0], s: [Z07, Z3, Z1], h: Z7 }),
    ...strands(Z34, -Z2, Z05, Z12, Z6),
    // palmate antlers: flat palms spread sideways (not branching beams)
    // on short pedicles, panel read on each palm, tines in a row along
    // the upper edge reaching y=.5; brow, eye and ear below the palms
    ...both(side => [
      ellipsoidLow({ p: [Z3, Z38, side * Z13], s: SIZE_101210, h: Z72 }),
      box({
        p: [Z24, Z35, side * Z27],
        s: [Z26, Z16, Z3],
        r: [side * Z2, side * -Z2, Z15],
        h: Z95,
      }),
      box({
        p: [Z24, Z36, side * Z3],
        s: [Z2, Z11, Z24],
        r: [side * Z2, side * -Z2, Z15],
        h: U112,
      }),
      ...[
        [Z35, Z44, Z13, Z1],
        [Z32, Z45, Z18, 0],
        [Z28, Z45, Z25, Z2],
        [Z24, Z45, Z32, Z35],
        [Z2, Z44, Z38, Z5],
        [Z16, Z43, Z41, Z6],
      ].map(([x, y, z, tilt]) =>
        cone({
          p: [x, y, side * z],
          s: [N55, Z1, N55],
          r: [side * tilt, 0, tilt * Z3],
          h: Z78,
        }),
      ),
      box({ p: [Z42, Z37, side * Z13], s: SIZE_0702508, h: Z6 }),
      box({ p: [Z42, Z32, side * Z13], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z47, Z14, side * Z08], s: [Z03, Z03, Z07], r: rotX(side, Z5), h: Z35 }),
      ellipsoidLow({
        p: [Z3, Z3, side * Z22],
        s: SIZE_100818,
        h: Z85,
      }),
      box({ p: [Z3, Z3, side * Z29], s: SIZE_0605504, h: U125 }),
    ]),
    // barely-there tail reaching x=-.5
    box({ p: [-Z46, Z12, 0], s: [Z08, Z24, Z09], h: Z8 }),
    ellipsoidLow({ p: [-Z45, Z02, 0], s: [Z08, Z12, Z1], h: Z68 }),
    // long thin legs with the definitive herd anatomy
    ...herdLegsFine(Z2, -Z34, -Z08, Z09),
  ]
}

function bovino(): BufferGeometry[] {
  // Definitive model (round 61): smoother masses and secondary anatomy
  // inside the same envelope — back/horn tips y=.5, muzzle x=.5, tail
  // x=-.5, ears/hooves z=+-.5 and feet y=-.5. Broad herd body.
  return [
    ellipsoidFine({ p: [-Z12, -Z16, 0], s: [Z74, Z4, Z96], f: Z3 }),
    ellipsoidFine({ p: [Z16, -Z14, 0], s: [Z4, Z38, Z9], h: Z96, f: Z4 }),
    ellipsoidFine({ p: [-Z34, -Z16, 0], s: [Z32, Z36, Z92], f: Z3 }),
    ellipsoid({ p: [-Z1, -Z3, 0], s: [Z6, Z24, Z86], h: U11, f: Z3 }),
    // rib/flank panels, shoulder/hip muscles and a flank skin fold
    ...both(side => [
      ellipsoidLow({ p: [-Z14, Z06, side * Z3], s: [Z38, Z38, Z1], h: Z96, f: Z32 }),
      ellipsoidLow({ p: [Z16, Z04, side * Z28], s: [Z26, Z46, Z16], h: Z94, f: Z38 }),
      ellipsoidLow({ p: [-Z36, Z06, side * Z27], s: [Z22, Z44, Z16], h: Z96, f: Z32 }),
      box({ p: [-Z02, Z04, side * Z35], s: SIZE_0354007, r: ROT_Z_10, h: Z82, f: Z34 }),
    ]),
    // neck folds and the dewlap hanging under the neck in separate
    // strands — the domestic-cattle read
    box({ p: [Z24, Z08, 0], s: [Z09, Z5, Z46], h: Z9, f: Z6 }),
    box({ p: [Z3, -Z16, 0], s: [Z16, Z44, Z1], r: ROT_Z_12, h: Z88, f: Z85 }),
    ...OFFSETS_05.map(z =>
      box({ p: [Z31, -Z42, z], s: [Z1, Z16, Z04], h: Z76, f: Z9 }),
    ),
    // broad forehead with a forelock between the horns, jaw, and wide
    // muzzle reaching x=.5 with nostril slits and a mouth line
    box({ p: POS_301600, s: [Z24, Z4, Z38], r: ROT_Z_NEG_30, f: Z85 }),
    ellipsoidFine({ p: [Z38, Z24, 0], s: [Z24, Z28, Z56] }),
    ...OFFSETS_09.map(z =>
      box({ p: [Z36, Z43, z], s: [Z12, Z09, Z09], r: ROT_Z_NEG_20, h: Z78 }),
    ),
    box({ p: [Z42, 0.0, 0], s: [Z14, Z12, Z22], h: Z98, f: Z95 }),
    box({ p: [Z45, Z14, 0], s: [Z1, Z22, Z26], h: Z9 }),
    box({ p: [Z495, Z07, 0], s: [Z01, Z02, Z22], h: Z45 }),
    // short lateral horns in a crescent with a boss and growth rings;
    // brow, eye and ears spread below them to z=+-.5, paler inners
    ...both(side => [
      box({ p: [Z34, Z34, side * Z24], s: [Z14, Z14, Z14], r: [side * Z4, 0, Z1], h: Z66 }),
      cone({
        p: [Z34, Z36, side * Z3],
        s: [Z1, Z34, Z1],
        r: [side * U105, 0, Z1],
        h: Z75,
      }),
      cone({
        p: [Z33, Z44, side * Z42],
        s: SIZE_071407,
        r: [side * Z55, 0, Z1],
        h: Z75,
      }),
      box({ p: [Z335, Z39, side * Z37], s: [Z11, N35, Z11], r: [side * Z85, 0, Z1], h: Z55 }),
      box({ p: [Z33, Z43, side * Z42], s: [Z09, Z03, Z09], r: [side * Z65, 0, Z1], h: Z55 }),
      box({ p: [Z44, Z33, side * Z2], s: SIZE_0702508, h: Z62 }),
      box({ p: [Z44, Z28, side * Z2], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z485, Z13, side * Z1], s: SIZE_338, r: rotX(side, Z5), h: Z35 }),
      ellipsoidLow({
        p: [Z32, Z28, side * Z36],
        s: SIZE_120826,
        r: rotX(side, Z25),
        h: Z88,
      }),
      box({ p: [Z32, Z27, side * Z45], s: [Z08, N55, Z05], r: rotX(side, Z25), h: U125 }),
    ]),
    // thin tail with tuft in separate strands, reaching x=-.5
    box({ p: [-Z46, -Z04, 0], s: [Z08, Z5, Z08], h: Z8 }),
    ellipsoidLow({ p: [-Z44, -Z34, 0], s: SIZE_101611, h: Z65 }),
    ...strands(-Z47, -Z44, Z05, Z12, Z56),
    ...herdLegsFine(Z22, -Z34, -Z08, Z09, Z42),
  ]
}

function bufalo(): BufferGeometry[] {
  // Definitive model (round 60): smoother masses and secondary anatomy
  // inside the same envelope — back/horn tips y=.5, muzzle x=.5, tail
  // x=-.5, horns/hooves z=+-.5 and feet y=-.5. Sparse-hair dark read.
  return [
    ellipsoidFine({ p: [-Z11, Z09, 0], s: [Z76, Z54, Z8], h: Z94, f: Z3 }),
    ellipsoidFine({ p: [Z14, Z13, 0], s: [Z42, Z5, Z72], h: Z92, f: Z4 }),
    ellipsoidFine({ p: POS_NEG361000, s: [Z28, Z48, Z7], h: Z94, f: Z3 }),
    ellipsoid({ p: POS_NEG12N1000, s: [Z6, Z16, Z6], h: U106, f: Z3 }),
    // rib/flank panels, shoulder/hip muscles and a flank skin fold
    ...both(side => [
      ellipsoidLow({ p: [-Z14, Z06, side * Z37], s: [Z38, Z34, Z1], h: Z9, f: Z32 }),
      ellipsoidLow({ p: [Z16, Z02, side * Z35], s: [Z26, Z44, Z16], h: Z9, f: Z38 }),
      ellipsoidLow({ p: [-Z36, Z04, side * Z33], s: [Z22, Z42, Z16], h: Z92, f: Z32 }),
      box({ p: [-Z02, Z08, side * Z39], s: SIZE_0354007, r: ROT_Z_10, h: Z76, f: Z34 }),
    ]),
    // neck folds and a small dewlap under the throat
    box({ p: [Z24, Z04, 0], s: [Z09, Z5, Z52], h: Z84, f: Z6 }),
    box({ p: [Z29, -Z04, 0], s: [Z08, Z48, Z54], h: Z88, f: Z65 }),
    box({ p: [Z28, -Z2, 0], s: [Z12, Z22, Z14], r: ROT_Z_15, h: Z86, f: Z8 }),
    // long head carried low: jaw, muzzle reaching x=.5 with wide
    // nostril slits and mouth line, brow ridge over each eye
    box({ p: [Z3, -Z1, 0], s: [Z24, Z4, Z42], r: ROT_Z_NEG_38, f: Z85 }),
    ellipsoidFine({ p: [Z38, -Z04, 0], s: [Z24, Z32, Z4] }),
    box({ p: [Z42, -Z26, 0], s: [Z14, Z12, Z3], h: Z98, f: Z95 }),
    box({ p: [Z45, -Z14, 0], s: SIZE_102030, h: Z9 }),
    box({ p: [Z495, -Z22, 0], s: SIZE_010224, h: Z45 }),
    // huge horns swept back in a crescent along the neck, tips rising
    // at the back — the water-buffalo read; growth rings along the
    // sweep, wide boss, drooping ears with paler inners under the bases
    ...both(side => [
      ellipsoidLow({ p: [Z32, Z28, side * Z24], s: [Z16, Z15, Z18], h: Z62 }),
      cone({ p: [Z32, Z3, side * Z28], s: [Z13, Z36, Z13], r: [side * U125, 0, Z35], h: Z68 }),
      box({ p: [Z14, Z28, side * Z41], s: [Z3, Z1, Z12], r: [0, side * Z18, Z1], h: Z68 }),
      cone({ p: [-Z04, Z395, side * Z415], s: [Z09, Z24, Z09], r: [side * Z3, 0, Z45], h: Z68 }),
      ...[Z24, Z12, 0].map(x =>
        box({ p: [x, Z31, side * Z42], s: [Z03, Z11, Z11], r: [0, side * Z18, Z1], h: Z52 }),
      ),
      box({ p: [Z43, Z19, side * Z2], s: SIZE_0702508, h: Z6 }),
      box({ p: [Z43, Z14, side * Z2], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z485, -Z01, side * Z12], s: SIZE_338, r: rotX(side, Z5), h: Z35 }),
      ellipsoidLow({ p: [Z3, Z1, side * Z38], s: [Z12, Z16, Z24], r: rotX(side, Z5), h: Z88 }),
      box({ p: [Z3, Z07, side * Z44], s: [Z08, Z1, Z05], r: rotX(side, Z5), h: U125 }),
    ]),
    // tail with separate tuft strands, reaching x=-.5
    box({ p: POS_NEG46N06, s: [Z08, Z48, Z08], h: Z8 }),
    ellipsoidLow({ p: [-Z44, -Z34, 0], s: SIZE_101611, h: Z62 }),
    ...strands(-Z48, -Z42, Z04, Z14, Z54, N28),
    ...herdLegsFine(Z22, -Z36, -Z12, Z17, Z36),
  ]
}


function iaque(): BufferGeometry[] {
  // Definitive model (round 60): smoother masses and secondary anatomy
  // inside the same envelope — hump y=.5, muzzle x=.5, tail x=-.5,
  // skirt/hooves z=+-.5 and feet y=-.5. The long skirt of hair hangs
  // almost to the ground, hiding the upper legs — the yak read.
  return [
    ellipsoidFine({ p: [-Z16, -Z26, 0], s: [Z68, Z36, 1.0], h: Z94, f: Z3 }),
    ellipsoidFine({ p: [Z1, -Z02, 0], s: [Z44, Z28, Z8], h: Z92, f: Z4 }),
    ellipsoidFine({ p: [-Z37, -Z26, 0], s: [Z26, Z32, 1.0], h: Z94, f: Z3 }),
    // skirt: darker hanging hair around the belly, hem near the hooves,
    // broken into separate strands along both sides and the rear
    ellipsoid({ p: [-Z1, -Z34, -Z4], s: [Z76, Z32, Z2], h: Z76, f: Z35 }),
    ellipsoid({ p: [-Z1, -Z34, Z4], s: [Z76, Z32, Z2], h: Z76, f: Z35 }),
    box({ p: VEC39_47, s: [Z16, Z4, Z84], h: Z78, f: Z35 }),
    ...both(side =>
      [-Z34, -Z18, -Z02, Z14].map(x =>
        box({ p: [x, -Z42, side * Z46], s: [Z09, Z16, Z08], h: Z64, f: Z45 }),
      ),
    ),
    ...[-Z18, 0, Z18].map(z =>
      box({ p: [-Z46, -Z42, z], s: [Z08, Z16, Z1], h: Z64, f: Z45 }),
    ),
    // shoulder/hip muscles standing proud above the skirt line
    ...both(side => [
      ellipsoidLow({ p: [Z16, Z02, side * Z36], s: [Z26, Z48, Z16], h: Z9, f: Z38 }),
      box({ p: [-Z36, Z04, side * Z37], s: [Z19, Z38, Z14], r: ROT_Z_18, h: Z9, f: Z32 }),
    ]),
    // throat fringe hanging under the neck
    ...OFFSETS_10.map(z =>
      box({ p: [Z28, -Z3, z], s: [Z1, Z28, Z09], h: Z68, f: Z75 }),
    ),
    // head carried low: forelock tufts between the horns, jaw, broad
    // muzzle reaching x=.5 with nostril slits and mouth line
    box({ p: POS_300200, s: [Z24, Z44, Z46], r: ROT_Z_NEG_35, h: Z95, f: Z85 }),
    ellipsoidFine({ p: [Z38, -Z12, 0], s: [Z24, Z3, Z8] }),
    box({ p: [Z34, Z26, 0], s: [Z2, Z16, Z36], h: Z72 }),
    ...OFFSETS_10.map(z =>
      box({ p: [Z36, Z33, z], s: [Z11, Z08, Z1], r: ROT_Z_NEG_20, h: Z62 }),
    ),
    box({ p: [Z42, -Z14, 0], s: [Z14, Z12, Z32], h: Z95, f: Z95 }),
    box({ p: [Z45, -Z12, 0], s: [Z1, Z26, Z56], h: Z88 }),
    box({ p: [Z495, -Z11, 0], s: SIZE_010224, h: Z45 }),
    // horns out sideways then curving up and in, with growth rings;
    // brow ridge, eye and small ear with paler inner under the bases
    ...both(side => [
      box({ p: [Z32, Z2, side * Z26], s: [Z15, Z15, Z15], r: [side * Z4, 0, Z1], h: Z6 }),
      cone({ p: [Z32, Z22, side * Z3], s: [Z12, Z36, Z12], r: [side * U12, 0, Z1], h: Z66 }),
      cone({ p: [Z32, Z38, side * Z42], s: [Z09, Z26, Z09], r: [side * Z45, 0, Z1], h: Z66 }),
      box({ p: [Z32, Z27, side * Z39], s: [Z13, N35, Z13], r: [side * Z9, 0, Z1], h: Z5 }),
      box({ p: [Z32, Z34, side * Z44], s: [Z11, Z03, Z11], r: [side * Z65, 0, Z1], h: Z5 }),
      box({ p: [Z44, Z19, side * Z19], s: SIZE_0702508, h: Z58 }),
      box({ p: [Z44, Z14, side * Z19], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z485, 0, side * Z1], s: SIZE_3257, r: rotX(side, Z5), h: Z35 }),
      ellipsoidLow({ p: [Z3, Z1, side * Z34], s: SIZE_121020, h: Z85 }),
      box({ p: [Z3, Z1, side * Z42], s: SIZE_765, h: U125 }),
    ]),
    // bushy tail of long hair in separate strands, reaching x=-.5
    ellipsoid({ p: [-Z44, -Z08, 0], s: [Z12, Z52, Z18], h: Z66 }),
    ...OFFSETS_05.map(z =>
      box({ p: [-Z47, -Z38, z], s: [Z06, Z24, Z04], h: Z56 }),
    ),
    // hair fringe above the hooves over the definitive herd legs
    ...XS_22NEG34.flatMap(x =>
      both(side =>
        box({ p: [x, -Z36, side * Z44], s: [Z15, Z2, Z12], h: Z68, f: Z1 }),
      ),
    ),
    ...herdLegsFine(Z22, -Z34, -Z2, Z14, Z41),
  ]
}

function rena(): BufferGeometry[] {
  // Definitive model (round 62): smoother masses and secondary anatomy
  // inside the same envelope — antler tines y=.5, muzzle x=.5, tail
  // x=-.5, antlers/hooves z=+-.5 and feet y=-.5. Stocky body on
  // shorter legs than the deer, pale throat mane.
  return [
    ellipsoidFine({ p: [-Z1, Z04, 0], s: [Z74, Z46, Z64], f: Z35 }),
    ellipsoidFine({ p: [Z15, Z02, 0], s: [Z4, Z48, Z6], f: Z45 }),
    ellipsoidFine({ p: [-Z34, Z02, 0], s: [Z32, Z44, Z62], f: Z3 }),
    ellipsoidLow({ p: [-Z08, -Z1, 0], s: [Z6, Z22, Z56], h: U112, f: Z3 }),
    // shoulder/hip muscles and a flank fold
    ...both(side => [
      ellipsoidLow({ p: [Z16, -Z04, side * Z3], s: [Z24, Z42, Z14], h: Z95, f: Z4 }),
      ellipsoidLow({ p: [-Z36, -Z02, side * Z29], s: [Z22, Z42, Z14], h: Z95, f: Z32 }),
      box({ p: [-Z02, -Z02, side * Z36], s: [Z03, Z38, Z06], r: ROT_Z_10, h: Z84, f: Z34 }),
    ]),
    // thick neck; pale mane in separate strands down the throat
    box({ p: [Z27, Z14, 0], s: [Z26, Z36, Z42], r: ROT_Z_NEG_45, h: U108, f: Z85 }),
    ...TRIO.map(i =>
      box({
        p: [Z21 + i * Z04, 0.0 + i * Z1, 0],
        s: [Z07, Z17, Z2],
        r: ROT_Z_NEG_40,
        h: U124,
        f: Z9,
      }),
    ),
    // blunt head: jaw, muzzle reaching x=.5 with nostril slits and a
    // mouth line; brow ridge, eye and ear with paler inner
    ellipsoidFine({ p: [Z37, Z28, 0], s: [Z26, Z24, Z36] }),
    box({ p: [Z42, Z19, 0], s: [Z14, Z1, Z22], h: U102, f: Z95 }),
    box({ p: [Z45, Z21, 0], s: [Z1, Z15, Z34], h: Z95 }),
    box({ p: [Z495, Z19, 0], s: SIZE_1216, h: Z45 }),
    ...both(side => [
      box({ p: [Z43, Z365, side * Z13], s: SIZE_7257, h: Z62 }),
      box({ p: [Z43, Z33, side * Z14], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z49, Z27, side * Z06], s: [Z02, Z03, Z06], r: rotX(side, Z5), h: Z35 }),
      ellipsoidLow({ p: [Z32, Z32, side * Z22], s: SIZE_100818, h: Z88 }),
      box({ p: [Z32, Z32, side * Z29], s: SIZE_654, h: U13 }),
    ]),
    // complex antlers (both sexes in reindeer — a body-plan read) on
    // pedicles: main beam curving up and forward, brow tine with a
    // flattened palm over the face, bez tine and upper tines reaching
    // y=.5 and z=+-.5
    ...both(side => [
      ellipsoidLow({ p: [Z33, Z4, side * Z12], s: [Z09, Z09, Z09], h: Z72 }),
      box({ p: [Z28, Z39, side * Z16], s: [Z06, Z22, Z06], r: [side * Z7, 0, -Z2], h: Z82 }),
      box({ p: [Z3, Z425, side * Z3], s: [Z05, Z16, Z05], r: [side * Z9, 0, -Z45], h: Z82 }),
      cone({ p: [Z4, Z38, side * Z12], s: SIZE_061606, r: [side * Z25, 0, -1.0], h: Z82 }),
      box({ p: [Z43, Z33, side * Z1], s: [Z08, Z11, Z05], r: ROT_Z_NEG_30, h: Z86 }),
      cone({ p: [Z38, Z44, side * Z18], s: SIZE_04510045, r: [side * Z3, 0, -Z5], h: Z82 }),
      cone({ p: [Z36, Z45, side * Z24], s: SIZE_051005, r: [side * Z3, 0, -Z2], h: Z82 }),
      cone({ p: [Z28, Z45, side * Z34], s: SIZE_04510045, r: rotX(side, Z5), h: Z82 }),
      cone({ p: [Z24, Z44, side * Z4], s: SIZE_051205, r: [side * Z6, 0, Z1], h: Z82 }),
    ]),
    // short pale tail in strands, reaching x=-.5
    box({ p: [-Z45, Z1, 0], s: [Z1, Z26, Z14], h: U115 }),
    ...OFFSETS_04.map(z =>
      box({ p: [-Z46, -Z06, z], s: [Z07, Z14, N35], h: U105 }),
    ),
    // wide snow hooves over the definitive herd legs, fetlock tufts
    ...herdLegsFine(Z22, -Z32, -Z16, Z16),
    ...[Z22, -Z32].flatMap(x =>
      both(side => box({ p: [x - Z06, -Z38, side * Z42], s: [Z06, Z16, Z1], h: Z9, f: 0 })),
    ),
  ]
}

function cervo(): BufferGeometry[] {
  // Definitive model (round 62): smoother masses and secondary anatomy
  // inside the same envelope — antler tines y=.5, muzzle x=.5, tail
  // x=-.5, antlers/hooves z=+-.5 and feet y=-.5. Slender body, pale
  // rump patch and branching antlers swept back.
  return [
    ellipsoidFine({ p: POS_NEG100600, s: [Z66, Z42, Z52], f: Z35 }),
    ellipsoidFine({ p: [Z15, Z1, 0], s: [Z34, Z44, Z46], f: Z45 }),
    ellipsoidFine({ p: [-Z32, Z1, 0], s: [Z3, Z42, Z5], f: Z3 }),
    ellipsoidLow({ p: POS_NEG080800, s: [Z54, Z24, Z42], h: U112, f: Z3 }),
    // pale rump patch — the deer read from behind
    ellipsoidLow({ p: [-Z4, Z12, 0], s: [Z2, Z36, Z46], h: U122, f: Z35 }),
    // shoulder/hip muscles and a flank fold
    ...both(side => [
      ellipsoidLow({ p: [Z16, 0.0, side * Z26], s: [Z22, Z4, Z13], h: Z95, f: Z4 }),
      ellipsoidLow({ p: [-Z34, Z02, side * Z25], s: [Z2, Z4, Z13], h: Z95, f: Z32 }),
      box({ p: [-Z02, Z02, side * Z31], s: SIZE_033406, r: ROT_Z_10, h: Z84, f: Z34 }),
    ]),
    // upright neck with a short throat mane in strands
    box({ p: [Z28, Z28, 0], s: [Z16, Z4, Z24], r: ROT_Z_NEG_45, f: Z85 }),
    ...TRIO.map(i =>
      box({
        p: [Z24 + i * N35, Z08 + i * Z09, 0],
        s: [Z06, Z14, Z14],
        r: ROT_Z_NEG_40,
        h: Z82,
        f: Z9,
      }),
    ),
    // narrow head: jaw, muzzle reaching x=.5 with nostril slits and a
    // mouth line; brow ridge, eye and large ear with paler inner
    ellipsoidFine({ p: [Z38, Z38, 0], s: [Z22, Z2, Z24] }),
    box({ p: [Z42, Z26, 0], s: [Z14, Z09, Z18], h: U102, f: Z95 }),
    box({ p: [Z45, Z31, 0], s: [Z1, Z12, Z18], h: Z9 }),
    box({ p: [Z495, Z27, 0], s: [Z01, Z02, Z12], h: Z45 }),
    ...both(side => [
      box({ p: [Z43, Z425, side * Z11], s: [Z07, N25, Z06], h: Z62 }),
      box({ p: [Z43, Z39, side * Z12], s: SIZE_CUBE_05, h: Z15 }),
      box({ p: [Z49, Z335, side * Z05], s: [Z02, N25, Z05], r: rotX(side, Z5), h: Z35 }),
      ellipsoidLow({
        p: [Z31, Z37, side * Z24],
        s: [Z1, Z09, Z2],
        r: rotX(side, Z35),
        h: Z88,
      }),
      box({ p: [Z31, Z37, side * Z32], s: SIZE_0605504, r: rotX(side, Z35), h: U13 }),
    ]),
    // branching antlers swept back on pedicles: beams rise out to
    // y=.5 / z=+-.5 with brow, bez and crown tines along them
    ...both(side => [
      ellipsoidLow({ p: [Z32, Z44, side * Z1], s: [Z08, Z08, Z08], h: Z7 }),
      box({ p: [Z27, 0.402, side * Z17], s: [Z06, Z2, Z06], r: [side * Z8, 0, Z3], h: Z78 }),
      box({ p: [Z21, 0.436, side * Z32], s: SIZE_051405, r: [side * 1.0, 0, Z55], h: Z78 }),
      cone({ p: [Z33, Z45, side * Z13], s: SIZE_061006, r: [side * Z3, 0, -Z25], h: Z78 }),
      cone({ p: [Z27, Z45, side * Z2], s: SIZE_04510045, r: [side * Z4, 0, Z1], h: Z78 }),
      cone({ p: [Z24, Z45, side * Z26], s: SIZE_051005, r: [side * Z45, 0, Z35], h: Z78 }),
      cone({ p: [Z2, Z44, side * Z34], s: SIZE_04510045, r: [side * Z55, 0, Z4], h: Z78 }),
      cone({ p: [Z17, Z43, side * Z41], s: SIZE_051205, r: [side * Z6, 0, Z45], h: Z78 }),
    ]),
    // short tail over the pale rump in strands, reaching x=-.5
    box({ p: [-Z46, Z16, 0], s: [Z08, Z28, Z1], h: Z85 }),
    ...strands(-Z465, 0.0, Z06, Z12, U11),
    // slender legs with the definitive herd anatomy
    ...herdLegsFine(Z22, -Z32, -Z1, Z08),
  ]
}

function aguia(): BufferGeometry[] {
  // Definitive model (round 65): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, beak hook x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Upright perched raptor with broad
  // shoulders and a deep breast, against the vulture's hunched bare head.
  return [
    ellipsoidFine({ p: POS_NEG10N02, s: [Z54, Z84, Z3], r: ROT_Z_18, f: Z35 }),
    ellipsoidFine({ p: [Z14, Z02, 0], s: [Z34, Z8, Z26], h: U105, f: Z5 }),
    ellipsoidFine({ p: [-Z16, Z18, 0], s: [Z42, Z36, Z36], h: Z92, f: Z45 }),
    ellipsoid({ p: POS_NEG04N30, s: [Z44, Z18, Z26], h: U108, f: Z3 }),
    // breast feather rows stepping down the front
    ...TRIO.map(i =>
      box({ p: [Z26 - i * Z05, Z02 - i * Z13, 0], s: [Z12, Z1, Z34 - i * Z04], r: ROT_Z_25, h: U11, f: Z55 }),
    ),
    // thick feathered neck with pointed hackle feathers on both sides
    ellipsoid({ p: POS_222400, s: [Z28, Z44, Z26], r: ROT_Z_NEG_30, f: Z85 }),
    ...both(side =>
      [0, 1, 2].map(i =>
        box({
          p: [Z2 - i * Z04, Z3 - i * Z1, side * Z18],
          s: [Z09, Z14, Z05],
          r: [side * Z25, 0, Z3],
          h: Z9,
          f: Z85,
        }),
      ),
    ),
    // feathered head, crown at y=.5: fierce brow ridge over each eye,
    // pale cere, strong upper beak with hooked tip reaching x=.5,
    // lower beak, nostril slits and a feathered throat
    ellipsoidFine({ p: [Z33, Z39, 0], s: [Z26, Z22, Z18] }),
    ellipsoidLow({ p: POS_303000, s: SIZE_201624, h: Z96 }),
    ellipsoid({ p: POS_423900, s: [Z1, Z1, Z14], h: U13 }),
    cone({ p: [Z44, Z38, 0], s: [Z11, Z12, Z11], r: ROT_TIP_X, h: Z55 }),
    cone({ p: [Z47, Z31, 0], s: SIZE_061006, r: ROT_TIP_DOWN, h: Z5 }),
    cone({ p: [Z435, Z325, 0], s: SIZE_050908, r: ROT_TIP_X, h: Z62 }),
    ...both(side => [
      box({ p: [Z4, Z45, side * Z11], s: [Z14, Z05, Z1], r: ROT_Z_NEG_25, h: Z8 }),
      box({ p: [Z43, Z4, side * Z12], s: SIZE_0404025, h: Z15 }),
      box({ p: [Z45, Z42, side * N45], s: SIZE_NOSTRIL, h: Z35 }),
      box({ p: [Z31, Z24, side * Z1], s: [Z07, Z12, Z05], r: ROT_Z_25, h: Z94 }),
    ]),
    // long folded wings reaching z=+-.5: covert rows stepping down the
    // flank, flat wing panel and primaries sweeping back over the tail
    ...both(side => [
      ellipsoidFine({
        p: [-Z16, Z06, side * Z3],
        s: [Z58, Z54, Z16],
        r: [side * -Z14, 0, Z24],
        h: Z84,
        f: Z65,
      }),
      box({ p: [-Z24, -Z02, side * Z3], s: [Z46, Z36, Z08], h: Z8, f: Z65 }),
      ...TRIO.map(i =>
        box({
          p: [Z04 - i * Z15, Z16 - i * Z1, side * Z35],
          s: [Z16, Z11, Z06],
          r: [side * -Z12, 0, Z24],
          h: Z9,
          f: Z65,
        }),
      ),
      ...TRIO.map(i =>
        box({
          p: [-Z32 - i * Z03, -Z2 - i * Z03, side * (Z32 - i * Z07)],
          s: [Z2, Z07, Z11],
          r: [0, side * Z12, Z3],
          h: Z74,
          f: Z75,
        }),
      ),
    ]),
    // short fan tail in layered feathers reaching x=-.5
    box({ p: [-Z4, -Z32, 0], s: [Z16, Z09, Z5], r: ROT_Z_32, h: Z88, f: Z85 }),
    ...[-Z14, -Z05, Z05, Z14].map(z =>
      box({ p: [-0.447, -Z32, z], s: [Z09, Z06, Z09], r: [0, -z * Z5, Z12], h: Z82, f: Z85 }),
    ),
    // feathered legs (pale trousers) and taloned feet at y=-.5 out to
    // z=+-.5: three forward toes with long curved talons and a back
    // toe — the hunting grip, sharper than the vulture's
    ...both(side => [
      ellipsoidLow({ p: [Z05, -Z3, side * Z2], s: [Z26, Z3, Z26], h: Z95, f: Z15 }),
      limbFine({ p: [Z05, -Z39, side * Z14], s: [Z1, Z22, Z1], h: Z98, f: 0 }),
      box({ p: [Z11, -Z48, side * Z3], s: SIZE_260440, h: U115, f: 0 }),
      ...OFFSETS_45.flatMap(a => [
        box({
          p: [Z15, -Z475, side * Z28 + a * Z16],
          s: SIZE_200507,
          r: [0, -a * Z7, 0],
          h: U11,
          f: 0,
        }),
        cone({
          p: [Z29, -Z47, side * Z28 + a * Z22],
          s: SIZE_04511045,
          r: [0, -a * Z7, -Q],
          h: Z4,
          f: 0,
        }),
      ]),
      box({ p: [-Z03, -Z475, side * Z24], s: SIZE_120506, h: U11, f: 0 }),
      cone({ p: [-Z11, -Z47, side * Z24], s: SIZE_041004, r: ROT_TIP_NEG_X, h: Z4, f: 0 }),
    ]),
  ]
}

function cormorao(): BufferGeometry[] {
  // Definitive model (round 66): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill hook x=.5, stiff tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Sleek swimmer carried low
  // and horizontal, against the goose's heavy grazing body.
  return [
    ellipsoidFine({ p: [-Z16, -Z24, 0], s: [Z62, Z36, Z46], f: Z35 }),
    ellipsoidFine({ p: [Z08, -Z2, 0], s: [Z38, Z38, Z42], h: U104, f: Z5 }),
    ellipsoid({ p: [-Z12, -Z38, 0], s: [Z5, Z2, Z4], h: U108, f: Z3 }),
    // breast feather rows stepping down the front
    ...TRIO.map(i =>
      box({ p: [Z22 - i * Z04, -Z12 - i * Z11, 0], s: [Z1, Z09, Z24 - i * Z04], r: ROT_Z_20, h: U11, f: Z55 }),
    ),
    // wings folded tight to z=+-.5: covert rows stepping down the
    // flank, flat panel and primary tips sweeping over the tail base
    ...both(side => [
      ellipsoidFine({
        p: [-Z18, -Z12, side * Z4],
        s: [Z56, Z3, Z2],
        r: [side * -Z1, 0, Z12],
        h: Z86,
        f: Z65,
      }),
      box({ p: [-Z26, -Z22, side * Z46], s: [Z42, Z18, Z08], h: Z8, f: Z65 }),
      ...TRIO.map(i =>
        box({
          p: [0.0 - i * Z14, -Z04 - i * Z07, side * Z45],
          s: [Z17, Z11, Z08],
          r: [side * -Z1, 0, Z12],
          h: Z92,
          f: Z65,
        }),
      ),
      box({
        p: [-Z36, -Z26, side * Z24],
        s: SIZE_220814,
        r: [0, side * Z15, Z18],
        h: Z76,
        f: Z75,
      }),
    ]),
    // long stiff wedge tail in layered feathers, tip reaching x=-.5 —
    // the cormorant's rudder, longer than the goose's or swan's
    cone({ p: [-Z38, -Z3, 0], s: [Z18, Z2, Z26], r: ROT_TIP_NEG_X, h: Z9, f: Z85 }),
    ...[-Z11, 0, Z11].map(z =>
      box({ p: [-0.418, -Z34, z], s: [Z15, Z06, Z08], r: [0, -z, Z08], h: Z94, f: Z85 }),
    ),
    // kinked neck in three smoother segments — up from the breast, a
    // tight S-bend, then forward — with feather-scale rows down the
    // front; bill held tilted up, the classic pose
    limbFine({ p: [Z2, 0.0, 0], s: [Z1, Z44, Z13], r: ROT_Z_NEG_34, f: Z85 }),
    limbFine({ p: [Z29, Z22, 0], s: [Z09, Z36, Z11], r: ROT_Z_30, f: Z95 }),
    limbFine({ p: [Z26, Z34, 0], s: [Z08, Z24, Z1], r: ROT_Z_NEG_42 }),
    ...QUAD.map(i =>
      box({
        p: [Z3 - i * Z008, -Z02 + i * Z1, 0],
        s: [N35, Z06, Z1],
        r: [0, 0, i < 2 ? -Z34 : Z3],
        h: U106,
        f: Z9,
      }),
    ),
    // small head, crown at y=.5: slight crest, pale throat patch and
    // gular pouch under the bill, eye with pale ring, long slender
    // upper/lower bill tilted up with nostril groove and hooked tip
    // reaching x=.5
    ellipsoidFine({ p: [Z34, Z44, 0], s: [Z2, Z12, Z16] }),
    cone({ p: [Z26, Z45, 0], s: SIZE_788, r: ROT_Z_60, h: Z9 }),
    ellipsoidLow({ p: [Z35, Z35, 0], s: SIZE_131313, h: U135 }),
    ellipsoidLow({ p: VEC39_43, s: SIZE_101012, h: U12 }),
    cone({ p: [Z43, Z445, 0], s: [Z06, Z14, Z07], r: ROT_TIP_X_P18, h: Z6 }),
    cone({ p: [Z425, Z42, 0], s: [Z04, Z13, Z05], r: ROT_TIP_X_P18, h: Z55 }),
    cone({ p: [Z48, Z445, 0], s: [N35, Z06, Z04], r: ROT_TIP_DOWN, h: Z5 }),
    ...both(side => [
      box({ p: [Z39, Z46, side * Z095], s: SIZE_0404025, h: Z15 }),
      box({ p: [Z39, Z485, side * Z09], s: SIZE_06018025, h: U125 }),
      box({ p: [Z45, Z455, side * N32], s: [Z07, Z014, N18], r: ROT_Z_18, h: Z35 }),
    ]),
    // short legs set far back, totipalmate webbed feet (four toes, no
    // back toe) at y=-.5 out to z=+-.5
    ...webbedFeet(-Z12, -Z04, Z62, Z55, 4),
  ]
}

function ganso(): BufferGeometry[] {
  // Definitive model (round 66): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Heavy grazing body with a thick
  // upright neck, straighter and stouter than the swan's S.
  return [
    ellipsoidFine({ p: POS_NEG121800, s: [Z7, Z48, Z52], f: Z35 }),
    ellipsoidFine({ p: [Z15, -Z12, 0], s: [Z4, Z52, Z46], h: U106, f: Z5 }),
    ellipsoid({ p: [-Z1, -Z36, 0], s: VEC39_6, h: U114, f: Z3 }),
    // breast feather rows stepping down the front
    ...TRIO.map(i =>
      box({ p: [Z29 - i * Z04, Z04 - i * Z12, 0], s: [Z11, Z1, Z44 - i * Z04], r: ROT_Z_20, h: U112, f: Z55 }),
    ),
    // folded wings to z=+-.5: covert rows with the pale wing bars
    // (shade read), flat panel and primary tips over the tail base
    ...both(side => [
      ellipsoidFine({
        p: [-Z16, -Z06, side * Z31],
        s: [Z6, Z38, Z2],
        r: [side * -Z11, 0, Z14],
        h: Z88,
        f: Z65,
      }),
      box({ p: [-Z24, -Z14, side * Z46], s: [Z4, Z24, Z08], h: Z82, f: Z65 }),
      ...TRIO.map(i =>
        box({
          p: [Z02 - i * Z14, Z06 - i * Z08, side * Z45],
          s: [Z17, Z11, Z08],
          r: [side * -Z11, 0, Z14],
          h: i === 1 ? U118 : Z94,
          f: Z65,
        }),
      ),
      box({
        p: [-Z34, -Z18, side * Z28],
        s: SIZE_220814,
        r: [0, side * Z15, Z2],
        h: Z78,
        f: Z75,
      }),
    ]),
    // short tail in layered feathers, tip reaching x=-.5
    cone({ p: [-Z4, -Z08, 0], s: [Z18, Z2, Z38], r: ROT_TIP_NEG_X, h: Z92, f: Z85 }),
    ...OFFSETS_12.map(z =>
      box({ p: [-Z39, -Z14, z], s: [Z16, Z06, Z11], r: [0, -z, Z35], h: Z96, f: Z85 }),
    ),
    // thick upright neck in two smoother segments with feather-scale
    // rows down the front
    limbFine({ p: [Z25, Z08, 0], s: [Z18, Z48, Z15], r: [0, 0, -Z22], f: Z85 }),
    limbFine({ p: [Z32, Z3, 0], s: [Z15, Z36, Z12], r: ROT_Z_NEG_12, f: Z95 }),
    ...QUAD.map(i =>
      box({
        p: [Z34 + i * Z012, Z02 + i * Z1, 0],
        s: [Z04, N65, Z15],
        r: [0, 0, i < 2 ? -Z22 : -Z12],
        h: U108,
        f: Z9,
      }),
    ),
    // head, crown at y=.5: cheek, strong triangular upper/lower bill
    // with nostril slits and a paler nail, tip reaching x=.5 (orange
    // bill/legs read through shade on the grey coat)
    ellipsoidFine({ p: [Z36, Z435, 0], s: [Z22, Z13, Z18] }),
    ellipsoidLow({ p: POS_334000, s: [Z16, Z1, Z22], h: U105 }),
    cone({ p: [Z445, Z42, 0], s: [Z1, Z11, Z13], r: ROT_TIP_X, h: Z7 }),
    cone({ p: [Z44, Z385, 0], s: [Z07, Z1, Z11], r: ROT_TIP_X, h: Z62 }),
    box({ p: [Z49, Z405, 0], s: [Z02, Z05, Z08], h: Z5 }),
    ...both(side => [
      box({ p: [Z4, Z46, side * Z095], s: SIZE_0404025, h: Z15 }),
      box({ p: [Z4, Z485, side * Z09], s: [N65, N18, N25], h: Z8 }),
      box({ p: [Z445, Z44, side * N45], s: SIZE_04501502, h: Z4 }),
      box({ p: [Z36, Z41, side * Z1], s: [Z08, N25, Z02], r: ROT_Z_NEG_30, h: Z85 }),
    ]),
    // legs under the body's centre, webbed feet at y=-.5 out to z=+-.5
    ...webbedFeet(Z06, Z12, Z72, Z64),
  ]
}


function arara(): BufferGeometry[] {
  // Definitive model (round 67): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill hook x=.5, tail tip
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Upright perched parrot,
  // breast forward, long graduated tail down behind the feet.
  return [
    ellipsoidFine({ p: POS_NEG04N0600, s: [Z42, Z78, Z28], r: ROT_Z_30, f: Z35 }),
    ellipsoidFine({ p: [Z13, Z02, 0], s: [Z36, Z62, Z26], r: ROT_Z_20, h: U105, f: Z5 }),
    ellipsoidFine({ p: [-Z15, Z17, 0], s: [Z4, Z42, Z3], h: Z86, f: Z45 }),
    ellipsoid({ p: [-Z02, -Z32, 0], s: [Z4, Z22, Z24], h: U11, f: Z3 }),
    ...breastRows(Z26, Z08, Z22, U112, Z28),
    // long folded wings in covert/panel/primary layers, tips crossing
    // toward the tail
    ...foldedWingsFine(0.0, Z64, Z32, Z8),
    // long graduated tail in layered feathers with barring bands,
    // narrowing to the tip at x=-.5 — longer and straighter than any
    // other bird tail here
    box({ p: [-Z3, -Z22, 0], s: [Z32, Z08, Z12], r: ROT_Z_55, h: Z82, f: Z9 }),
    ...OFFSETS_07.map(z =>
      box({ p: [-Z38, -Z34, z], s: [Z2, Z07, Z07], r: [0, -z * Z6, Z55], h: Z78, f: Z9 }),
    ),
    ...TRIO.map(i =>
      box({
        p: [-Z33 - i * N55, -Z27 - i * N75, 0],
        s: [Z05, Z1, Z19 - i * N35],
        r: ROT_Z_55,
        h: i % 2 ? U105 : Z62,
        f: Z9,
      }),
    ),
    box({ p: [-Z46, -Z46, 0], s: [Z08, Z08, Z12], h: Z74, f: Z9 }),
    // thick neck with feather-scale rows rising into the head
    limbFine({ p: [Z2, Z25, 0], s: [Z15, Z4, Z14], r: ROT_Z_NEG_35, f: Z85 }),
    ...TRIO.map(i =>
      box({ p: [Z24 - i * N25, Z14 + i * Z09, 0], s: [N35, Z07, Z13], r: ROT_Z_NEG_35, h: U108, f: Z88 }),
    ),
    // head, crown at y=.5: nape feathers, bare pale face patch with
    // fine feather lines, eye with pale ring, cere and nostril at the
    // bill base
    ellipsoidFine({ p: [Z26, Z4, 0], s: [Z25, Z2, Z16] }),
    cone({ p: [Z17, Z44, 0], s: [Z11, Z09, Z09], r: ROT_Z_55, h: Z86 }),
    ellipsoidLow({ p: [Z33, Z32, 0], s: [Z17, Z15, Z2], h: U118 }),
    ...both(side => [
      ellipsoidLow({ p: [Z32, Z39, side * Z125], s: [Z17, Z17, Z07], h: U138 }),
      ...[0, 1].map(i =>
        box({ p: [Z31, Z35 + i * Z07, side * Z155], s: [Z1, N18, Z02], r: ROT_Z_NEG_30, h: Z95 }),
      ),
      box({ p: [Z36, Z43, side * Z145], s: [N65, N65, N25], h: U15 }),
      box({ p: [Z36, Z43, side * Z15], s: SIZE_040403, h: Z15 }),
      box({ p: [Z4, Z45, side * N55], s: [Z05, Z02, N25], h: Z4 }),
    ]),
    // massive hooked bill: deep upper mandible with ridge and cere
    // reaching x=.5, hook curving down past the short lower mandible,
    // mouth line between — a seed-cracker, not a tearing beak
    ellipsoidFine({ p: [Z4, Z37, 0], s: [Z19, Z2, Z12], h: Z78 }),
    box({ p: [Z42, Z45, 0], s: [Z13, Z05, Z07], r: ROT_Z_NEG_25, h: Z66 }),
    cone({ p: [Z465, Z26, 0], s: [Z07, Z17, N75], r: ROT_TIP_DOWN, h: Z62 }),
    box({ p: [Z4, Z245, 0], s: [Z15, Z07, Z13], h: Z58 }),
    cone({ p: [Z45, Z225, 0], s: SIZE_050809, r: ROT_TIP_X, h: Z54 }),
    box({ p: [Z44, Z285, 0], s: SIZE_111814, h: Z38 }),
    // short legs, zygodactyl feet at y=-.5 out to z=+-.5
    ...zygodactylFeet(Z02, Z6),
  ]
}

function faisao(): BufferGeometry[] {
  // Definitive model (round 67): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, barred tail tip
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Ground bird carried level;
  // the cock's plumage is the body-plan read, not a sex claim.
  return [
    ellipsoidFine({ p: [-Z09, -Z02, 0], s: [Z62, Z34, Z3], r: ROT_Z_55, f: Z35 }),
    ellipsoidFine({ p: [Z17, Z06, 0], s: [Z4, Z46, Z28], h: U105, f: Z5 }),
    ellipsoidFine({ p: [-Z19, Z12, 0], s: [Z48, Z26, Z3], h: Z9, f: Z45 }),
    ellipsoid({ p: POS_NEG08N36, s: [Z52, Z22, Z36], h: U11, f: Z3 }),
    ...breastRows(Z3, -Z02, Z36, U112, Z18),
    // short folded wings in covert/panel/primary layers with the pale
    // bar across the coverts (shade read)
    ...foldedWingsFine(-Z06, Z38, Z16, Z86, U118),
    // very long barred tail trailing low in layered feathers, barring
    // bands alternating shade down to the tip at x=-.5
    box({ p: POS_NEG36N26, s: [Z26, Z05, Z09], r: ROT_Z_35, h: Z8, f: Z9 }),
    ...[-N55, 0, N55].map(z =>
      box({ p: [-0.414, -Z3, z], s: [Z16, N55, N55], r: [0, -z * Z6, Z35], h: Z84, f: Z9 }),
    ),
    ...QUAD.map(i =>
      box({
        p: [-Z34 - i * Z04, -Z2 - i * N55, 0],
        s: [N45, N85, Z16 - i * Z022],
        r: ROT_Z_35,
        h: i % 2 ? U112 : Z6,
        f: Z9,
      }),
    ),
    box({ p: [-Z455, -Z385, 0], s: [Z07, Z05, Z09], r: ROT_Z_35, h: Z8, f: Z9 }),
    // dark neck with feather-scale rows, pale ring at its base
    limbFine({ p: [Z28, Z13, 0], s: [Z13, Z48, Z12], r: ROT_Z_NEG_25, h: Z8, f: Z85 }),
    ellipsoidLow({ p: [Z26, Z1, 0], s: [Z2, Z12, Z24], r: ROT_Z_NEG_25, h: U142, f: Z85 }),
    ...TRIO.map(i =>
      box({ p: [Z32 + i * Z015, Z08 + i * Z1, 0], s: [N35, Z07, Z11], r: ROT_Z_NEG_25, h: Z94, f: Z88 }),
    ),
    // head, crown at y=.5: ear tufts swept back in strands, bare cheek
    // patch (red reads through shade), eye with ring, brow ridge
    ellipsoidFine({ p: POS_344000, s: [Z25, Z2, Z17], h: Z8 }),
    ellipsoidLow({ p: [Z36, Z34, 0], s: [Z17, Z13, Z19], h: Z92 }),
    ...both(side => [
      cone({ p: [Z25, Z44, side * Z07], s: [Z05, Z1, Z04], r: [side * Z25, 0, Z75], h: Z8 }),
      cone({ p: [Z26, Z42, side * Z1], s: [Z04, Z08, N35], r: [side * Z4, 0, Z9], h: Z74 }),
      ellipsoidLow({ p: [Z39, Z38, side * Z105], s: [Z13, Z13, Z05], h: U13 }),
      box({ p: [Z42, Z435, side * Z105], s: SIZE_070203, r: ROT_Z_NEG_20, h: Z62 }),
      box({ p: [Z42, Z415, side * Z11], s: SIZE_EYE_055, h: U145 }),
      box({ p: [Z42, Z415, side * Z115], s: SIZE_03503503, h: Z15 }),
      box({ p: [Z455, Z405, side * Z04], s: SIZE_NOSTRIL, h: Z38 }),
    ]),
    // short strong upper/lower bill with mouth line, tip reaching x=.5
    cone({ p: [Z45, Z385, 0], s: [Z09, Z1, Z09], r: ROT_TIP_X, h: Z66 }),
    cone({ p: [Z445, Z35, 0], s: [Z06, Z08, Z07], r: ROT_TIP_X, h: Z58 }),
    box({ p: [Z45, 0.368, 0], s: [Z09, N16, Z08], h: Z4 }),
    // strong ground legs with scale rings and a rear spur, feet at
    // y=-.5 out to z=+-.5: three toes forward, one back, with claws
    ...groundFeetFine(Z02, Z66),
  ]
}

function pinguim(): BufferGeometry[] {
  // Definitive model (round 66): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail wedge x=-.5,
  // flippers/feet z=+-.5 and feet y=-.5. Upright torpedo with no neck,
  // weight over the feet and the stiff tail behind.
  return [
    ellipsoidFine({ p: [-Z02, -Z04, 0], s: [Z58, Z8, Z72], r: ROT_Z_08, h: Z8, f: Z3 }),
    ellipsoidFine({ p: POS_NEG160200, s: [Z4, Z7, Z62], h: Z6, f: Z35 }),
    // white belly on the front of the trunk (shade read on the dark
    // countershaded coat), with scale rows stepping down it
    ellipsoidFine({ p: POS_160800, s: [Z34, Z68, Z52], h: U16, f: Z35 }),
    ...QUAD.map(i =>
      box({
        p: [Z3 - i * Z015, Z14 - i * Z15, 0],
        s: [Z05, Z09, Z34 - i * Z03],
        r: ROT_Z_08,
        h: 1.72,
        f: Z45,
      }),
    ),
    // stiff flippers flat against the sides to z=+-.5, tips sweeping
    // back and down — never folded wings: leading edge, covert rows
    // along the blade and a pointed tip
    ...both(side => [
      box({ p: [-Z1, -Z02, side * Z44], s: [Z2, Z6, Z12], r: ROT_Z_25, h: Z55, f: Z7 }),
      box({ p: [-Z02, Z08, side * Z45], s: [Z07, Z42, Z1], r: ROT_Z_25, h: Z68, f: Z7 }),
      ...TRIO.map(i =>
        box({
          p: [-Z08 - i * Z05, Z12 - i * Z16, side * Z46],
          s: [Z13, Z1, Z07],
          r: ROT_Z_25,
          h: Z62,
          f: Z72,
        }),
      ),
      cone({ p: [-Z2, -Z38, side * Z44], s: [Z11, Z2, Z1], r: [0, 0, 2 * Q - Z3], h: Z5, f: Z75 }),
    ]),
    // tail wedge propping the body in layered stiff feathers, tip
    // reaching x=-.5
    box({ p: [-Z39, -Z36, 0], s: [Z18, Z1, Z3], r: ROT_Z_NEG_25, h: Z85, f: Z6 }),
    ...OFFSETS_10.map(z =>
      box({ p: [-Z42, -Z42, z], s: [Z14, Z07, Z09], r: [0, -z, -Z1], h: Z8, f: Z6 }),
    ),
    // head fused to the trunk, crown at y=.5: pale cheek/throat, white
    // brow stripe sweeping back over each eye, long pointed upper/lower
    // bill with nostril groove, tip reaching x=.5
    ellipsoidFine({ p: [Z1, Z41, 0], s: [Z34, Z18, Z34], h: Z65 }),
    ellipsoidLow({ p: [Z2, Z34, 0], s: SIZE_201624, h: U15 }),
    cone({ p: [Z37, Z41, 0], s: [Z07, Z26, Z09], r: [0, 0, -Q + Z15], h: Z6 }),
    cone({ p: [Z36, Z375, 0], s: [Z05, Z22, Z07], r: [0, 0, -Q + Z15], h: Z55 }),
    box({ p: POS_284450, s: [Z1, Z03, Z05], r: ROT_Z_15, h: Z5 }),
    ...both(side => [
      ellipsoidLow({ p: [Z16, Z4, side * Z15], s: [Z16, Z12, Z07], h: U155 }),
      box({ p: [Z24, Z45, side * Z155], s: SIZE_040403, h: Z12 }),
      box({ p: [Z16, Z465, side * Z14], s: [Z18, Z03, N45], r: ROT_Z_NEG_18, h: U17 }),
      box({ p: [Z38, Z43, side * Z038], s: [Z1, Z014, N18], r: ROT_Z_15, h: Z35 }),
    ]),
    // short legs hidden under the belly, webbed feet forward at y=-.5
    // out to z=+-.5: four fanned toes with claws
    ...both(side => [
      limbFine({ p: [Z08, -Z43, side * Z15], s: [Z09, Z14, Z09], h: Z68, f: 0 }),
      box({ p: [Z18, -Z48, side * Z3], s: [Z36, Z04, Z4], h: Z72, f: 0 }),
      ...[-Z6, -Z2, Z2, Z6].flatMap(a => [
        box({
          p: [Z24, -Z475, side * Z28 + a * Z16],
          s: [Z26, Z05, Z06],
          r: [0, -a * Z7, 0],
          h: Z64,
          f: 0,
        }),
        cone({
          p: [Z39, -Z47, side * Z28 + a * Z2],
          s: SIZE_041004,
          r: [0, -a * Z7, -Q],
          h: Z42,
          f: 0,
        }),
      ]),
    ]),
  ]
}

function tucano(): BufferGeometry[] {
  // Definitive model (round 67): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, squared tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Compact perched body; the
  // bill, not the body, takes the front third of the envelope.
  return [
    ellipsoidFine({ p: [-Z13, -Z02, 0], s: [Z58, Z62, Z44], r: ROT_Z_25, f: Z35 }),
    ellipsoidFine({ p: [-Z19, Z12, 0], s: [Z46, Z42, Z42], h: Z86, f: Z45 }),
    ellipsoid({ p: [-Z1, -Z24, 0], s: [Z44, Z22, Z36], h: Z98, f: Z3 }),
    // pale throat and breast against the dark body (shade read), with
    // feather rows stepping down it
    ellipsoidFine({ p: [Z07, Z02, 0], s: [Z32, Z54, Z36], r: ROT_Z_20, h: U19, f: Z5 }),
    ...breastRows(Z2, Z1, Z3, 2.0, Z25),
    // folded wings in covert/panel/primary layers
    ...foldedWingsFine(Z08, Z46, Z3, Z8),
    // medium squared tail in layered feathers reaching x=-.5, pale
    // undertail coverts at its base (shade read)
    box({ p: [-Z37, -Z24, 0], s: [Z22, Z09, Z22], r: ROT_Z_35, h: Z86, f: Z9 }),
    ...[-Z12, -Z04, Z04, Z12].map(z =>
      box({ p: [-Z43, -Z32, z], s: [Z12, Z07, N75], r: [0, -z * Z4, Z2], h: Z8, f: Z9 }),
    ),
    ellipsoidLow({ p: VEC39_53, s: [Z18, Z12, Z26], h: U155, f: Z8 }),
    // short thick neck with feather-scale rows into the head
    limbFine({ p: [Z09, Z23, 0], s: [Z19, Z36, Z25], r: ROT_Z_NEG_30, f: Z85 }),
    ...TRIO.map(i =>
      box({ p: [Z17 - i * Z02, Z14 + i * Z09, 0], s: [Z04, Z07, Z15], r: ROT_Z_NEG_30, h: U185, f: Z88 }),
    ),
    // head, crown at y=.5: crown feathers, pale eye patch, eye with
    // ring, dark band where the bill meets the face
    ellipsoidFine({ p: [Z15, Z38, 0], s: [Z27, Z24, Z22] }),
    cone({ p: [Z06, Z45, 0], s: [Z1, Z08, Z08], r: ROT_Z_60, h: Z88 }),
    ellipsoidLow({ p: [Z2, Z31, 0], s: [Z18, Z16, Z22], h: U17 }),
    box({ p: [Z27, Z35, 0], s: [Z04, Z24, Z2], r: ROT_Z_12, h: Z6 }),
    ...both(side => [
      ellipsoidLow({ p: [Z19, Z39, side * Z13], s: [Z15, Z15, Z06], h: U145 }),
      box({ p: [Z23, Z42, side * Z15], s: [Z06, Z06, N25], h: U16 }),
      box({ p: [Z23, Z42, side * Z155], s: [Z038, Z038, Z03], h: Z15 }),
      box({ p: [Z28, Z43, side * Z07], s: [N45, Z02, N25], h: Z4 }),
    ]),
    // the oversized bill: deep long upper mandible with ridge reaching
    // x=.5, tip curving down, shorter lower mandible, long mouth line
    // and serrations along the cutting edge (bright bill reads through
    // shade on the near-black coat)
    ellipsoidFine({ p: [Z34, Z32, 0], s: [Z33, Z29, Z14], h: U16 }),
    box({ p: POS_364400, s: [Z24, Z05, Z08], r: ROT_Z_NEG_18, h: U145 }),
    cone({ p: [Z475, Z22, 0], s: [Z05, Z15, Z07], r: ROT_TIP_DOWN, h: U14 }),
    ellipsoidLow({ p: [Z32, Z18, 0], s: [Z3, Z1, Z16], h: U135 }),
    cone({ p: [Z45, Z17, 0], s: [N45, Z09, Z08], r: ROT_TIP_X, h: U128 }),
    box({ p: [0.379, Z225, 0], s: [Z24, N18, Z17], r: ROT_Z_NEG_08, h: Z55 }),
    ...TRIO.map(i =>
      box({ p: [Z36 + i * N55, Z2 - i * Z012, 0], s: [Z03, N45, Z15], r: ROT_Z_NEG_15, h: U12 }),
    ),
    // short legs, zygodactyl feet at y=-.5 out to z=+-.5
    ...zygodactylFeet(-Z02, Z6),
  ]
}

function pato(): BufferGeometry[] {
  // Definitive model (round 68): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill nail x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Horizontal dabbling duck, breast
  // carried level against the goose's upright neck.
  return [
    ellipsoidFine({ p: [-Z1, -Z26, 0], s: [Z8, Z3, Z7], f: Z35 }),
    ellipsoidFine({ p: [Z14, -Z18, 0], s: [Z38, Z32, Z64], h: U108, f: Z5 }),
    ellipsoid({ p: [-Z1, -Z24, 0], s: [Z62, Z28, Z54], h: U115, f: Z3 }),
    ...breastRows(Z3, -Z02, Z36, U114, Z15),
    // folded wings in covert/panel/primary layers, the pale speculum
    // bar across the coverts (shade read)
    ...foldedWingsFine(Z02, Z36, Z18, Z88, U132),
    // short tail cocked upward in layered feathers, tip reaching x=-.5
    box({ p: [-Z4, -Z04, 0], s: [Z18, Z07, Z5], r: [0, 0, -Z8], h: Z92, f: Z85 }),
    ...[-Z14, 0, Z14].map(z =>
      box({ p: [-Z44, Z06, z], s: [Z1, Z05, Z11], r: [0, -z * Z6, -Z65], h: Z86, f: Z85 }),
    ),
    cone({ p: POS_NEG03680, s: SIZE_051405, r: [0, 0, Z9], h: Z7, f: Z9 }),
    // short neck with feather-scale rows rising into the round head,
    // crown at y=.5; darker head read through shade
    limbFine({ p: [Z26, Z02, 0], s: [Z11, Z4, Z13], r: ROT_Z_NEG_35, h: Z86, f: Z85 }),
    ...TRIO.map(i =>
      box({ p: [Z31 + i * Z01, 0.0 + i * Z1, 0], s: SIZE_35712, r: ROT_Z_NEG_20, h: Z98, f: Z88 }),
    ),
    ellipsoidFine({ p: [Z35, Z38, 0], s: [Z2, Z24, Z2], h: Z78 }),
    ellipsoidLow({ p: [Z31, Z31, 0], s: SIZE_181420, h: Z84 }),
    ...both(side => [
      box({ p: [Z4, Z42, side * Z115], s: SIZE_EYE_055, h: U115 }),
      box({ p: [Z4, Z42, side * Z12], s: SIZE_03503503, h: Z15 }),
      box({ p: [Z4, Z465, side * Z11], s: SIZE_06018025, h: Z62 }),
      box({ p: [Z43, Z375, side * Z07], s: [Z05, Z015, Z02], h: Z45 }),
    ]),
    // flat spatula bill: wide upper mandible, thinner lower, mouth
    // line with lamellae ticks and a rounded nail at x=.5 (pale bill
    // reads through shade)
    ellipsoidFine({ p: [Z4, Z345, 0], s: [Z17, Z09, Z34], h: U12 }),
    ellipsoidLow({ p: [Z41, Z3, 0], s: [Z15, Z05, Z24], h: U108 }),
    box({ p: [Z44, 0.322, 0], s: [Z11, N16, Z26], h: Z55 }),
    ...TRIO.map(i =>
      box({ p: [Z42 + i * Z03, 0.312, 0], s: [Z014, Z03, Z24], h: Z7 }),
    ),
    box({ p: [Z485, Z335, 0], s: [Z03, Z05, Z16], h: Z95 }),
    // legs under the body's centre, webbed feet at y=-.5 out to z=+-.5
    ...webbedFeet(Z02, Z08, Z7, Z58),
  ]
}

function galinha(): BufferGeometry[] {
  // Definitive model (round 68): smoother masses and secondary anatomy
  // inside the same envelope — comb y=.5, bill x=.5, tail fan x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Plump ground bird carried level;
  // comb and wattles are the body-plan read, not a sex claim.
  return [
    ellipsoidFine({ p: POS_NEG061400, s: [Z6, Z56, 1.0], r: ROT_Z_15, f: Z35 }),
    ellipsoidFine({ p: [Z18, -Z16, 0], s: [Z36, Z54, Z92], h: U106, f: Z5 }),
    ellipsoid({ p: POS_NEG140000, s: [Z46, Z36, Z88], h: Z92, f: Z45 }),
    ellipsoid({ p: VEC39_59, s: [Z5, Z26, Z78], h: U11, f: Z3 }),
    ...breastRows(Z3, -Z04, Z34, U114, Z15),
    // short folded wings in covert/panel/primary layers with the pale
    // bar across the coverts (shade read)
    ...foldedWingsFine(-Z06, Z36, Z16, Z86, U116),
    // upright tail fan in layered feathers behind the body, tip
    // reaching x=-.5 — held up, against the pheasant's trailing tail
    box({ p: [-Z36, Z14, 0], s: [Z3, Z07, Z8], r: [0, 0, -Z95], h: Z85, f: Z9 }),
    ...[-Z21, -Z105, 0, Z105, Z21].map(z =>
      box({
        p: [-Z42, Z24, z],
        s: [Z16, Z05, N55],
        r: [0, -z * Z8, -Z8],
        h: z === 0 ? Z78 : Z88,
        f: Z9,
      }),
    ),
    ellipsoidLow({ p: [-Z3, Z04, 0], s: [Z2, Z16, Z3], h: Z95, f: Z8 }),
    // hackled neck with feather-scale rows rising into the head
    limbFine({ p: [Z28, Z14, 0], s: [Z15, Z42, Z26], r: ROT_Z_NEG_25, h: Z9, f: Z85 }),
    ...TRIO.map(i =>
      box({ p: [Z33 + i * Z012, Z06 + i * Z1, 0], s: SIZE_35712, r: ROT_Z_NEG_25, h: U102, f: Z88 }),
    ),
    ellipsoid({ p: [Z36, Z32, 0], s: [Z22, Z22, Z44] }),
    ellipsoidLow({ p: [Z33, Z3, 0], s: [Z16, Z13, Z18], h: U105 }),
    // comb in five lobes along the crown reaching y=.5, wattles under
    // the bill and a pale earlobe (red reads through shade)
    ...[0, 1, 2, 3, 4].map(i =>
      cone({
        p: [Z29 + i * N35, Z465 - Math.abs(i - 2) * 0.004, 0],
        s: [N45, Z07 - Math.abs(i - 2) * Z008, Z04],
        h: U135,
      }),
    ),
    box({ p: POS_364400, s: [Z17, N35, Z04], h: U128 }),
    ...both(side => [
      ellipsoidLow({ p: [Z42, Z23, side * N55], s: [Z07, Z15, Z05], h: U13 }),
      ellipsoidLow({ p: [Z34, Z32, side * Z1], s: [Z08, Z09, Z04], h: U125 }),
      box({ p: [Z42, Z4, side * Z1], s: SIZE_EYE_RING, h: U12 }),
      box({ p: [Z42, Z4, side * Z105], s: SIZE_03203203, h: Z15 }),
      box({ p: [Z42, Z44, side * Z095], s: [N55, N18, N25], h: Z7 }),
      box({ p: [Z45, Z37, side * N35], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // short pointed upper/lower bill with mouth line, tip at x=.5
    cone({ p: [Z455, Z355, 0], s: [Z08, Z09, Z08], r: ROT_TIP_X, h: Z68 }),
    cone({ p: [Z45, Z325, 0], s: [N55, Z07, N65], r: ROT_TIP_X, h: Z6 }),
    box({ p: [Z45, 0.342, 0], s: [Z08, Z015, Z07], h: Z42 }),
    // scaly ground legs with scale rings and rear spur, feet at
    // y=-.5 out to z=+-.5: three toes forward, one back, with claws
    ...groundFeetFine(Z02, Z7),
  ]
}

function elefante(): BufferGeometry[] {
  // Definitive model (round 63): smoother masses and secondary anatomy
  // inside the same envelope — back/forehead y=.5, trunk x=.5, rump
  // x=-.5, ears/feet z=+-.5 and feet y=-.5.
  return [
    ellipsoidFine({ p: [-Z15, Z18, 0], s: [Z7, Z64, Z62], f: Z3 }),
    ellipsoid({ p: [-Z16, Z3, 0], s: [Z56, Z4, Z58], f: Z32 }),
    ellipsoid({ p: [Z08, Z2, 0], s: [Z38, Z56, Z58], f: Z38 }),
    ellipsoid({ p: [-Z38, Z16, 0], s: [Z24, Z54, Z56], f: Z3 }),
    ellipsoid({ p: POS_NEG120200, s: [Z56, Z28, Z52], h: U108, f: Z3 }),
    // shoulder/hip muscles and flank skin folds on both sides
    ...both(side => [
      ellipsoidLow({ p: [Z1, Z02, side * Z35], s: [Z3, Z48, Z2], h: Z96, f: Z34 }),
      ellipsoidLow({ p: [-Z36, Z04, side * Z35], s: [Z26, Z5, Z2], h: Z96, f: Z32 }),
      box({ p: [-Z04, Z04, side * Z43], s: [N35, Z52, Z08], r: ROT_Z_10, h: Z8, f: Z34 }),
      box({ p: [-Z26, Z04, side * Z43], s: [N35, Z5, Z08], r: ROT_Z_NEG_08, h: Z8, f: Z32 }),
    ]),
    // high head, domed forehead and temple hollows
    ellipsoid({ p: [Z31, Z22, 0], s: [Z34, Z52, Z5], f: Z7 }),
    ellipsoid({ p: [Z28, Z38, 0], s: [Z3, Z24, Z44], f: Z8 }),
    // big ears flaring to z=+-.5: folded rim, paler inner face, veins
    ...both(side => [
      ellipsoid({ p: [Z16, Z14, side * Z38], s: [Z36, Z62, Z24], h: Z88, f: Z9 }),
      box({ p: [Z2, Z12, side * Z46], s: [Z26, Z44, Z08], h: U112, f: Z9 }),
      box({ p: [Z03, Z16, side * Z47], s: [Z05, Z5, Z06], r: ROT_Z_12, h: Z72, f: Z9 }),
      box({ p: [Z18, -Z12, side * Z47], s: [Z3, Z05, Z06], h: Z72, f: Z9 }),
      box({ p: [Z22, Z14, side * Z48], s: [Z04, Z36, Z04], r: ROT_Z_NEG_20, h: Z85, f: Z9 }),
      // brow ridge, eyelid and eye; cheek and jaw muscle
      box({ p: [Z41, Z31, side * Z2], s: SIZE_8511, h: Z78 }),
      box({ p: [Z42, Z26, side * Z2], s: SIZE_CUBE_045, h: Z18 }),
      ellipsoidLow({ p: [Z34, -Z02, side * Z24], s: [Z2, Z28, Z14], h: Z97, f: Z85 }),
    ]),
    // segmented trunk at x=.5 with wrinkle rings, tip curling back
    // to a two-fingered point under the chin
    box({ p: [Z44, Z08, 0], s: [Z12, Z5, Z18], h: Z94 }),
    box({ p: [Z445, -Z22, 0], s: [Z11, Z34, Z15], h: Z94 }),
    box({ p: [Z42, -Z4, 0], s: [Z16, Z12, Z13], h: Z96 }),
    box({ p: [Z37, -Z44, 0], s: [Z1, Z08, Z11], h: Z96 }),
    ...[Z24, Z1, -Z04, -Z18, -Z3].map(y =>
      box({ p: [Z485, y, 0], s: [Z03, N25, Z14], h: Z72 }),
    ),
    cone({ p: [Z35, -Z4, 0], s: SIZE_071207, r: [0, 0, Z7], h: Z9 }),
    // mouth line, chin and tusks with a base swelling and curved tip
    box({ p: [Z4, -Z16, 0], s: [Z16, Z14, Z3], h: Z95, f: Z9 }),
    box({ p: [Z46, -Z2, 0], s: [Z04, N25, Z22], h: Z55, f: Z9 }),
    ...both(side => [
      ellipsoidLow({ p: [Z38, -Z06, side * Z17], s: [Z12, Z14, Z12], h: Z92, f: Z9 }),
      cone({ p: [Z41, -Z09, side * Z17], s: SIZE_081808, r: [0, 0, -U195], h: U135, f: Z9 }),
    ]),
    // thin tail in strands with a dark tuft, reaching x=-.5
    box({ p: [-Z46, -Z02, 0], s: [Z08, Z56, Z07], h: Z78 }),
    ...strands(-Z47, -Z36, Z05, Z2, Z58),
    // column legs with wrinkle bands; toenails four in front, three
    // behind (African reference form), feet out to z=+-.5
    ...legs(Z14, -Z34, -Z14, Z21, Z4),
    ...[Z14, -Z34].flatMap(x =>
      both(side => [
        ...[-Z3, -Z4].map(y =>
          box({ p: [x, y, side * Z4], s: [Z2, Z03, Z19], h: Z8, f: 0 }),
        ),
        ...toeRow(
          x + Z1,
          side,
          Z4,
          x > 0 ? [-Z066, -Z022, Z022, Z066] : [-N45, 0, N45],
        ),
      ]),
    ),
  ]
}

function rinoceronte(): BufferGeometry[] {
  // Definitive model (round 63): smoother masses and secondary anatomy
  // inside the same envelope — shoulder hump y=.5, muzzle x=.5, rump
  // x=-.5, flanks/feet z=+-.5 and feet y=-.5.
  return [
    ellipsoidFine({ p: [-Z09, -Z08, 0], s: [Z82, Z72, Z98], f: Z3 }),
    ellipsoid({ p: [Z06, Z12, 0], s: [Z44, Z56, Z84], h: Z95, f: Z4 }),
    ellipsoid({ p: [-Z38, 0.0, 0], s: [Z24, Z6, Z88], f: Z3 }),
    ellipsoid({ p: POS_NEG121800, s: [Z62, Z26, Z8], h: U108, f: Z3 }),
    // armour-like skin-fold rings standing proud of the flanks, with a
    // darker crease line on each fold
    ellipsoid({ p: [0.0, 0.0, 0], s: [Z12, Z84, Z96], h: Z88, f: Z35 }),
    ellipsoid({ p: [-Z28, Z02, 0], s: [Z1, Z78, Z92], h: Z9, f: Z32 }),
    ...both(side => [
      ellipsoidLow({ p: [Z12, -Z04, side * Z36], s: [Z3, Z5, Z18], h: Z96, f: Z34 }),
      ellipsoidLow({ p: [-Z36, -Z02, side * Z36], s: [Z24, Z52, Z18], h: Z96, f: Z32 }),
      box({ p: [0.0, Z02, side * Z45], s: [Z03, Z56, Z07], h: Z68, f: Z35 }),
      box({ p: [-Z28, Z04, side * Z43], s: [Z03, Z52, Z07], h: Z7, f: Z32 }),
      box({ p: [-Z14, -Z3, side * Z4], s: [Z4, N35, Z08], h: Z76, f: Z3 }),
    ]),
    // long low head: square muzzle and lip at x=.5, nostril slits,
    // mouth line, jaw and cheek muscle, brow over each eye
    ellipsoid({ p: [Z33, -Z2, 0], s: [Z34, Z36, Z42], f: Z8 }),
    box({ p: [Z45, -Z24, 0], s: [Z1, Z24, Z36], h: Z92, f: Z9 }),
    box({ p: [Z46, -Z26, 0], s: SIZE_08083, h: U105, f: Z9 }),
    box({ p: [Z42, -Z3, 0], s: [Z14, Z1, Z26], h: Z98, f: Z85 }),
    box({ p: [Z49, -Z2, 0], s: [Z02, N25, Z28], h: Z5, f: Z9 }),
    ...both(side => [
      box({ p: [Z485, -Z06, side * Z1], s: [Z03, Z03, Z09], r: rotX(side, Z5), h: Z38 }),
      ellipsoidLow({ p: [Z34, -Z16, side * Z2], s: [Z2, Z24, Z13], h: Z97, f: Z85 }),
      box({ p: [Z39, Z11, side * Z21], s: [Z1, Z05, Z11], h: Z76 }),
      box({ p: [Z4, Z06, side * Z21], s: SIZE_CUBE_045, h: Z18 }),
      // neck fold where head meets shoulder
      box({ p: [Z2, -Z06, side * Z3], s: [Z05, Z44, Z12], r: ROT_Z_15, h: Z8, f: Z6 }),
    ]),
    // two nasal horns curving back, each on a broad base with growth
    // rings; the front horn nearly reaches y=.5
    ellipsoidLow({ p: POS_4120, s: [Z16, Z14, Z18], h: Z9 }),
    cone({ p: [Z39, Z26, 0], s: [Z17, Z42, Z17], r: ROT_Z_12, h: U118 }),
    ellipsoidLow({ p: POS_2820, s: [Z13, Z12, Z15], h: Z9 }),
    cone({ p: [Z27, Z3, 0], s: [Z13, Z32, Z13], r: ROT_Z_25, h: U112 }),
    ...[[Z4, Z2], [Z39, Z3], [Z275, Z27]].map(([x, y]) =>
      box({ p: [x, y, 0], s: [Z13, N25, Z13], r: ROT_Z_15, h: Z85 }),
    ),
    // tubular ears tilted outward: pale inner face and fringed rim
    ...both(side => [
      cone({ p: [Z18, Z36, side * Z2], s: [Z09, Z2, Z09], r: [side * Z35, 0, Z1], h: Z85 }),
      box({ p: [Z19, Z37, side * Z24], s: [Z05, Z13, Z03], r: [side * Z35, 0, Z1], h: U13 }),
      cone({ p: [Z16, Z465, side * Z23], s: SIZE_050705, r: [side * Z35, 0, Z1], h: Z66 }),
    ]),
    // short tail in strands with tuft, reaching x=-.5
    box({ p: [-Z46, 0.0, 0], s: [Z08, Z48, Z08], h: Z78 }),
    ...strands(-Z47, -Z32, Z05, Z18, Z58),
    // column legs: knee/hock bumps, wrinkle band and three toes with
    // nails at each foot, out to z=+-.5
    ...legs(Z18, -Z35, -Z16, Z18, Z41),
    ...[Z18, -Z35].flatMap(x =>
      both(side => [
        ellipsoidLow({ p: [x + (x > 0 ? Z05 : -Z05), -Z3, side * Z41], s: [Z14, Z16, Z17], h: Z84, f: 0 }),
        box({ p: [x, -Z4, side * Z41], s: [Z17, Z03, Z17], h: Z8, f: 0 }),
        ...toeRow(x + Z09, side, Z41, [-N55, 0, N55]),
      ]),
    ),
  ]
}

function cavalo(): BufferGeometry[] {
  // Definitive model (round 63): smoother masses and secondary anatomy
  // inside the same envelope — ears y=.5, muzzle x=.5, tail x=-.5,
  // legs z=+-.5 and hooves y=-.5.
  return [
    ellipsoidFine({ p: POS_NEG101000, s: [Z7, Z42, Z54], f: Z35 }),
    ellipsoid({ p: [Z14, Z2, 0], s: [Z34, Z4, Z48], f: Z42 }),
    ellipsoid({ p: [Z18, Z06, 0], s: [Z34, Z46, Z5], f: Z45 }),
    ellipsoid({ p: [-Z35, Z12, 0], s: [Z3, Z46, Z56], f: Z3 }),
    ellipsoid({ p: [-Z06, -Z06, 0], s: [Z58, Z24, Z46], h: U11, f: Z3 }),
    // chest, shoulder and hip muscles, rib panel and flank crease
    ...both(side => [
      ellipsoidLow({ p: [Z24, -Z06, side * Z26], s: [Z24, Z4, Z16], h: Z97, f: Z42 }),
      ellipsoidLow({ p: [-Z38, Z02, side * Z3], s: SIZE_244416, h: Z97, f: Z32 }),
      ellipsoidLow({ p: [-Z08, Z04, side * Z3], s: [Z44, Z36, Z1], h: Z95, f: Z34 }),
      box({ p: [-Z28, -Z02, side * Z34], s: SIZE_033406, r: ROT_Z_NEG_15, h: Z8, f: Z32 }),
    ]),
    // arched neck with crest and throatlatch into a refined head;
    // muzzle reaches x=.5
    box({ p: [Z24, Z26, 0], s: [Z16, Z46, Z18], r: [0, 0, -1.0], f: Z85 }),
    box({ p: [Z21, Z2, 0], s: [Z12, Z44, Z15], r: [0, 0, -1.0], h: U106, f: Z82 }),
    ellipsoid({ p: [Z38, Z4, 0], s: SIZE_202020 }),
    ellipsoid({ p: [Z35, Z28, 0], s: VEC39_61, h: Z96 }),
    box({ p: [Z46, Z32, 0], s: [Z08, Z13, Z17], h: Z92 }),
    // mouth line and chin groove across the muzzle front
    box({ p: [Z49, Z28, 0], s: SIZE_2213, h: Z5 }),
    box({ p: [Z48, Z245, 0], s: [Z03, Z02, Z1], h: Z72 }),
    ...both(side => [
      // comma-shaped nostril, brow and eye, cheek/jaw muscle
      box({ p: [Z48, Z35, side * N55], s: SIZE_4645, r: rotX(side, Z6), h: Z35 }),
      box({ p: [Z42, Z445, side * Z11], s: SIZE_834, h: Z78 }),
      box({ p: [Z43, Z42, side * Z11], s: SIZE_CUBE_04, h: Z16 }),
      ellipsoidLow({ p: [Z34, Z27, side * Z1], s: [Z16, Z16, Z09], h: Z98 }),
      // upright ear reaching y=.5 with a paler inner face
      cone({ p: [Z33, Z455, side * Z09], s: SIZE_070907, h: Z82 }),
      box({ p: [Z34, Z45, side * Z115], s: [Z04, Z06, Z025], h: U13 }),
    ]),
    // forelock in strands between the ears and a mane falling to one
    // side of the crest in separate locks — the domestic-horse read
    // against the upright ridge asnos/zebras keep
    ...OFFSETS_04.map(z =>
      box({ p: [Z35, Z44, z], s: [Z1, Z09, N35], r: ROT_Z_NEG_35, h: Z52 }),
    ),
    ...QUAD.map(i =>
      box({
        p: [Z24 - i * Z09, Z33 - i * N35, Z1],
        s: [Z09, Z24 - i * Z02, Z05],
        r: ROT_Z_NEG_50,
        h: i % 2 ? Z6 : Z52,
        f: Z9,
      }),
    ),
    // long full tail in strands from the dock, reaching x=-.5
    ellipsoid({ p: [-Z42, Z24, 0], s: VEC39_55, h: Z6 }),
    ...OFFSETS_04.map(z =>
      box({ p: [-Z45, -Z12, z], s: [Z09, Z56, Z04], h: Z58 }),
    ),
    box({ p: [-Z455, -Z42, 0], s: [Z09, Z14, Z1], h: Z55 }),
    // slender legs with knee/hock, fetlock tufts and a single hoof
    // with a coronet band; chestnuts on the inner forelegs
    ...herdLegsFine(Z24, -Z33, -Z02, Z08, Z42, false),
    ...hoofBands(),
  ]
}

function zebra(): BufferGeometry[] {
  // Definitive model (round 65): smoother masses and secondary anatomy
  // inside the same envelope — ears y=.5, dark muzzle x=.5, rump/tail
  // x=-.5, legs z=+-.5 and hooves y=-.5. Stocky equid, shorter and
  // heavier than the horse; the stripes are the coat pattern (listras)
  // and the geometry carries the body plan under them.
  return [
    ellipsoidFine({ p: [-Z1, Z03, 0], s: [Z62, Z74, Z54], f: Z35 }),
    ellipsoid({ p: [Z16, Z03, 0], s: [Z3, Z7, Z5], f: Z45 }),
    ellipsoid({ p: [-Z35, Z03, 0], s: [Z24, Z7, Z52], f: Z3 }),
    ellipsoid({ p: [-Z06, -Z13, 0], s: [Z52, Z12, Z38], h: U112, f: Z3 }),
    // chest, shoulder and hip muscles, rib panel and flank crease
    ...both(side => [
      ellipsoidLow({ p: [Z24, -Z02, side * Z22], s: [Z22, Z44, Z12], h: Z97, f: Z42 }),
      ellipsoidLow({ p: [-Z38, Z05, side * Z24], s: [Z22, Z48, Z12], h: Z97, f: Z32 }),
      ellipsoidLow({ p: [-Z08, Z07, side * Z24], s: [Z4, Z4, Z08], h: Z95, f: Z34 }),
      box({ p: [-Z28, Z01, side * Z27], s: [Z03, Z36, Z05], r: ROT_Z_NEG_15, h: Z8, f: Z32 }),
    ]),
    // short thick neck carried more level than the horse's arch, with
    // a dewlap fold, into a big head; dark muzzle reaches x=.5
    box({ p: [0.265, Z06, 0], s: [Z26, Z42, Z19], r: [0, 0, -Z62], f: Z85 }),
    box({ p: [Z3, -Z04, 0], s: [Z12, Z32, Z16], r: ROT_Z_NEG_50, h: Z88, f: Z82 }),
    ellipsoidFine({ p: [Z37, Z19, 0], s: [Z24, Z36, Z19] }),
    ellipsoid({ p: [Z34, Z15, 0], s: [Z2, Z18, Z24], h: Z96 }),
    box({ p: [Z455, Z13, 0], s: [Z09, Z16, Z15], h: Z5 }),
    // mouth line and chin groove across the dark muzzle front
    box({ p: [Z49, Z16, 0], s: SIZE_2213, h: Z28 }),
    box({ p: [Z48, Z125, 0], s: [Z03, Z02, Z1], h: Z38 }),
    ...both(side => [
      // comma-shaped nostril, brow and eye, cheek/jaw muscle
      box({ p: [Z48, Z23, side * N55], s: SIZE_4645, r: rotX(side, Z6), h: Z22 }),
      box({ p: [Z42, Z335, side * Z12], s: SIZE_834, h: Z78 }),
      box({ p: [Z43, Z31, side * Z12], s: SIZE_0404025, h: Z15 }),
      ellipsoidLow({ p: [Z34, Z15, side * Z11], s: [Z16, Z16, Z09], h: Z98 }),
      // rounded ear reaching y=.5 with a paler inner face and dark tip
      ellipsoid({ p: [Z31, Z45, side * Z07], s: [Z08, Z1, Z05], h: Z85 }),
      box({ p: [Z32, Z45, side * Z09], s: [Z04, Z06, Z02], h: U13 }),
      box({ p: [Z31, Z49, side * Z07], s: [Z05, Z02, Z04], h: Z45 }),
    ]),
    // upright striped mane: a short erect ridge along the crest in
    // alternating dark/pale segments, against the horse's falling mane
    ...[0, 1, 2, 3, 4].map(i =>
      box({
        p: [Z24 - i * Z09, Z365 - i * N35, 0],
        s: [Z11, Z24 - i * N16, Z08],
        r: ROT_Z_NEG_35,
        h: i % 2 ? U105 : Z45,
        f: Z9 - i * Z03,
      }),
    ),
    // thin tail in strands with a dark tuft, reaching x=-.5 — never
    // the horse's long flowing tail
    box({ p: [-Z46, Z05, 0], s: [Z08, Z44, Z08], h: Z7 }),
    ...strands(-Z45, -Z24, Z1, Z2, Z45, N35),
    // sturdy legs with knee/hock, fetlock tufts and a single hoof
    // with a coronet band; chestnuts on the inner forelegs
    ...herdLegsFine(Z24, -Z33, -Z14, Z14, Z42, false),
    ...hoofBands(),
  ]
}

function asno(): BufferGeometry[] {
  // Definitive model (round 65): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, pale muzzle x=.5,
  // rump/tail x=-.5, legs z=+-.5 and hooves y=-.5. Small equid; the
  // dark dorsal stripe and shoulder cross stand proud of the back.
  return [
    ellipsoidFine({ p: POS_NEG080200, s: [Z76, Z38, Z7], f: Z35 }),
    ellipsoid({ p: [Z18, -Z03, 0], s: [Z38, Z42, Z68], f: Z45 }),
    ellipsoid({ p: [-Z34, -Z02, 0], s: [Z32, Z42, Z72], f: Z3 }),
    ellipsoid({ p: POS_NEG061000, s: [Z62, Z2, Z62], h: U118, f: Z3 }),
    // dorsal stripe in segments and the shoulder cross, thin shade
    // boxes proud of the back and flanks
    ...TRIO.map(i =>
      box({ p: [-Z28 + i * Z2, Z26, 0], s: [Z19, Z04, Z07], h: Z55, f: Z35 }),
    ),
    box({ p: [Z14, Z24, 0], s: [Z09, Z05, Z52], h: Z55, f: Z45 }),
    ...both(side =>
      box({ p: [Z14, Z12, side * Z31], s: SIZE_7224, r: rotX(side, Z15), h: Z6, f: Z42 }),
    ),
    // chest, shoulder and hip muscles, rib panel and flank crease
    ...both(side => [
      ellipsoidLow({ p: [Z24, -Z12, side * Z31], s: [Z22, Z34, Z14], h: Z97, f: Z42 }),
      ellipsoidLow({ p: [-Z38, -Z05, side * Z34], s: [Z22, Z38, Z14], h: Z97, f: Z32 }),
      ellipsoidLow({ p: [-Z08, -Z03, side * Z34], s: [Z44, Z3, Z09], h: Z95, f: Z34 }),
      box({ p: [-Z28, -Z04, side * Z33], s: [Z03, Z32, Z06], r: ROT_Z_NEG_15, h: Z8, f: Z32 }),
    ]),
    // neck carried low and level, with a throat fold, into the head;
    // pale muzzle reaches x=.5 and reads through shade
    box({ p: [Z28, Z09, 0], s: [Z17, Z38, Z3], r: ROT_Z_NEG_38, f: Z85 }),
    box({ p: [Z31, Z08, 0], s: [Z09, Z3, Z11], r: ROT_Z_NEG_38, h: Z9, f: Z82 }),
    ellipsoidFine({ p: [Z39, Z17, 0], s: [Z22, Z2, Z3] }),
    ellipsoid({ p: [Z35, Z18, 0], s: [Z2, Z17, Z22], h: Z98 }),
    box({ p: [Z455, Z19, 0], s: [Z09, Z13, Z26], h: U125 }),
    // mouth line and chin groove across the pale muzzle front
    box({ p: [Z49, Z185, 0], s: [Z02, Z02, Z12], h: Z55 }),
    box({ p: [Z48, Z15, 0], s: [Z03, Z02, Z09], h: Z75 }),
    ...both(side => [
      // comma-shaped nostril, pale eye ring, brow and eye, cheek/jaw
      box({ p: [Z48, Z255, side * Z05], s: [Z04, N55, Z04], r: rotX(side, Z6), h: Z45 }),
      box({ p: [Z44, Z335, side * Z12], s: [Z07, Z07, N25], h: U128 }),
      box({ p: [Z45, Z33, side * Z125], s: SIZE_03503502, h: Z15 }),
      ellipsoidLow({ p: [Z35, Z18, side * Z1], s: [Z15, Z15, Z09], h: Z98 }),
      // the very long ear — the donkey read against horse and zebra —
      // tilted slightly out, tip reaching y=.5, pale inner face with a
      // dark rim strand
      ellipsoid({ p: [Z29, Z29, side * Z33], s: [Z1, Z44, Z07], r: [side * Z5, 0, Z1], h: Z88 }),
      box({ p: [Z31, Z33, side * Z38], s: [Z05, Z32, N25], r: [side * Z5, 0, Z1], h: U12 }),
      box({ p: [Z27, Z345, side * Z4], s: [Z03, Z34, Z02], r: [side * Z5, 0, Z1], h: Z55 }),
    ]),
    // short upright mane in segments, thinner than the zebra's ridge
    ...TRIO.map(i =>
      box({
        p: [Z22 - i * Z13, Z285 - i * N28, 0],
        s: [Z14, Z08 - i * Z01, Z04],
        r: ROT_Z_NEG_38,
        h: Z55,
        f: Z9 - i * Z05,
      }),
    ),
    // thin tail in strands with a dark tuft, reaching x=-.5
    box({ p: [-Z465, Z02, 0], s: [Z07, Z42, Z07], h: Z75 }),
    ...strands(-Z45, -Z26, Z09, Z18, Z5, N32),
    // fine legs with knee/hock, fetlock tufts and a small single hoof
    // with a coronet band; chestnuts on the inner forelegs
    ...herdLegsFine(Z24, -Z33, -Z12, Z07, Z42, false),
    ...hoofBands(Z15, Z14, -Z05, -Z26, Z39, [N35, Z08, N45]),
  ]
}

function kiwi(): BufferGeometry[] {
  // Definitive model (round 68): smoother masses and secondary anatomy
  // inside the same envelope — back y=.5, bill tip x=.5, rear x=-.5,
  // shaggy sides/feet z=+-.5 and feet y=-.5. Pear-shaped flightless
  // body tilted nose-down, no visible wings or tail.
  return [
    ellipsoidFine({ p: POS_NEG10N02, s: [Z66, Z78, Z78], r: ROT_Z_30, f: Z35 }),
    ellipsoidFine({ p: [-Z2, Z16, 0], s: [Z5, Z68, Z68], h: Z94, f: Z4 }),
    ellipsoidFine({ p: POS_NEG03820, s: [Z24, Z5, Z56], h: Z9, f: Z45 }),
    ellipsoid({ p: [Z02, -Z22, 0], s: [Z52, Z44, Z66], h: U11, f: Z35 }),
    // shaggy hair-like plumage: strand rows down both flanks to z=+-.5
    // and over the back, no folded-wing read at all
    ...both(side => [
      ellipsoidFine({ p: [-Z14, -Z06, side * Z36], s: [Z52, Z56, Z24], r: [side * -Z1, 0, Z3], h: Z88, f: Z55 }),
      ...QUAD.map(i =>
        box({
          p: [-Z32 + i * Z14, Z1 - i * Z09, side * Z44],
          s: [Z09, Z3, Z06],
          r: [side * -Z15, 0, Z35],
          h: i % 2 ? Z8 : Z96,
          f: Z6,
        }),
      ),
    ]),
    ...TRIO.map(i =>
      box({ p: [-Z3 + i * Z15, Z34 - i * Z06, 0], s: [Z1, Z22, Z3], r: ROT_Z_40, h: Z86, f: Z55 }),
    ),
    // small head carried low at the front, merging into the breast:
    // tiny dark eyes, ear openings and whisker bristles at the bill base
    ellipsoidFine({ p: [Z24, Z02, 0], s: [Z3, Z36, Z4], f: Z9 }),
    ellipsoidLow({ p: [Z3, Z12, 0], s: [Z2, Z2, Z28], h: Z96 }),
    ...both(side => [
      box({ p: [Z36, Z12, side * Z13], s: SIZE_045045025, h: U105 }),
      box({ p: [Z36, Z12, side * Z135], s: SIZE_EYE_DOT, h: Z15 }),
      box({ p: [Z28, Z04, side * Z17], s: [Z05, Z07, Z03], h: Z6 }),
      ...TRIO.map(i =>
        box({
          p: [Z39, Z03 - i * N35, side * (Z13 + i * Z03)],
          s: [Z13, N16, N16],
          r: [side * (Z35 + i * Z25), 0, -Z35],
          h: Z55,
        }),
      ),
    ]),
    // the long thin probing bill in three tapering segments curving
    // down to the tip at x=.5 near the ground, nostrils at the tip —
    // a ground-sniffing bill, read through shade
    limbFine({ p: [Z395, -Z06, 0], s: SIZE_5285, r: ROT_Z_NEG_55, h: Z74 }),
    limbFine({ p: [Z44, -Z24, 0], s: [Z04, Z2, Z04], r: ROT_Z_NEG_42, h: Z72 }),
    cone({ p: [Z465, -Z35, 0], s: SIZE_03511035, r: ROT_Z_NEG_35, h: Z66 }),
    box({ p: [0.486, -Z385, 0], s: [0.024, Z04, N45], h: Z45 }),
    box({ p: [Z41, -Z16, 0], s: [Z03, Z26, Z02], r: ROT_Z_NEG_50, h: Z5 }),
    // feathered thighs, strong scaly legs with scale rings (no spur),
    // feet at y=-.5 out to z=+-.5: three forward toes with claws and
    // a small hind toe
    ...both(side => [
      ellipsoidLow({ p: [0.0, -Z3, side * Z2], s: [Z2, Z26, Z22], h: Z92, f: Z15 }),
      limbFine({ p: [Z02, -Z4, side * Z16], s: [Z08, Z2, Z08], h: Z78, f: 0 }),
      ...[-Z44, -Z37].map(y =>
        box({ p: [Z02, y, side * Z16], s: [Z095, N28, Z095], h: Z68, f: 0 }),
      ),
      box({ p: [Z1, -Z48, side * Z3], s: [Z32, Z04, Z4], h: Z78, f: 0 }),
      ...VEC39_30.flatMap(a => [
        box({ p: [Z16, -Z475, side * Z28 + a * Z15], s: SIZE_220507, r: [0, -a * Z65, 0], h: Z72, f: 0 }),
        cone({ p: [Z3, -Z47, side * Z28 + a * Z2], s: SIZE_041004, r: [0, -a * Z65, -Q], h: Z45, f: 0 }),
      ]),
      box({ p: [-Z04, -Z475, side * Z24], s: [Z1, Z05, Z06], h: Z72, f: 0 }),
    ]),
  ]
}

function falcao(): BufferGeometry[] {
  // Definitive model (round 69): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill hook x=.5, barred tail
  // tip x=-.5, wings/feet z=+-.5 and feet y=-.5. Sleek upright small
  // falcon, narrower than the eagle, wingtips crossing over the tail.
  return [
    ellipsoidFine({ p: [-Z04, 0.0, 0], s: [Z4, Z8, Z18], r: ROT_Z_55, f: Z35 }),
    ellipsoidFine({ p: [Z12, Z04, 0], s: [Z27, Z68, Z17], h: U118, f: Z5 }),
    ellipsoidFine({ p: [-Z14, Z18, 0], s: [Z33, Z34, Z2], h: Z88, f: Z45 }),
    ellipsoid({ p: POS_NEG02N30, s: [Z33, Z15, Z26], h: U122, f: Z3 }),
    ...breastRows(Z24, Z04, Z24, U124, Z22),
    // fine barring ticks across the pale breast (shade read)
    ...TRIO.flatMap(i =>
      OFFSETS_09.map(z =>
        box({ p: [Z27 - i * N45, -Z02 - i * Z12, z], s: [Z05, N28, Z07], r: ROT_Z_28, h: Z72, f: Z55 }),
      ),
    ),
    // long pointed folded wings in covert/panel/primary layers, the
    // primary tips sweeping in and crossing over the tail base
    ...foldedWingsFine(0.0, Z54, Z55, Z82),
    ...both(side =>
      box({ p: [-Z37, -Z3, side * Z14], s: [Z2, Z06, Z12], r: [0, side * Z32, Z42], h: Z7, f: Z78 }),
    ),
    // long tail in layered feathers with alternating barring bands,
    // tip reaching x=-.5
    box({ p: [-Z34, -Z34, 0], s: [Z24, Z07, Z09], r: ROT_Z_55, h: Z86, f: Z9 }),
    ...TOES.map(z =>
      box({ p: [-Z41, -Z4, z], s: [Z14, N55, Z05], r: [0, -z * Z5, Z55], h: Z9, f: Z9 }),
    ),
    ...TRIO.map(i =>
      box({
        p: [-Z36 - i * N45, -Z31 - i * N45, 0],
        s: [Z04, Z08, Z19 - i * Z02],
        r: ROT_Z_45,
        h: i % 2 ? U112 : Z62,
        f: Z9,
      }),
    ),
    box({ p: [-Z465, -Z435, 0], s: SIZE_7512, h: Z8, f: Z9 }),
    // short neck with feather-scale rows into the rounded head, crown
    // at y=.5: dark cap, pale cheek, malar stripe dropping from each
    // eye, brow ridge and eye ring — the small-falcon face
    limbFine({ p: [Z2, Z18, 0], s: [Z15, Z36, Z24], r: ROT_Z_NEG_30, f: Z85 }),
    ...neckRows(Z25, Z1, Z02, Z12, U11, -Z3),
    ellipsoidFine({ p: [Z3, Z37, 0], s: [Z22, Z26, Z12] }),
    ellipsoidLow({ p: POS_284450, s: [Z24, Z11, Z22], h: Z62 }),
    ellipsoidLow({ p: [Z33, Z3, 0], s: [Z16, Z15, Z16], h: U12 }),
    ...both(side => [
      box({ p: [Z38, Z315, side * Z12], s: [Z05, Z13, Z04], r: ROT_Z_22, h: Z52 }),
      box({ p: [Z4, Z455, side * Z105], s: SIZE_8254, r: ROT_Z_NEG_20, h: Z68 }),
      box({ p: [Z41, Z415, side * Z115], s: SIZE_EYE_055, h: U13 }),
      box({ p: [Z41, Z415, side * Z12], s: SIZE_03503503, h: Z15 }),
      box({ p: [Z445, Z4, side * N45], s: [Z04, N16, Z02], h: Z42 }),
    ]),
    // pale cere with the falcon's central nostril tubercle, short
    // hooked upper bill with its lateral tooth reaching x=.5, lower
    // bill and mouth line
    ellipsoidLow({ p: POS_423850, s: [Z1, Z1, Z13], h: U138 }),
    box({ p: [Z455, Z405, 0], s: [N35, N35, Z04], h: Z9 }),
    cone({ p: [Z455, Z37, 0], s: [Z09, Z09, Z09], r: ROT_TIP_X, h: Z55 }),
    cone({ p: [Z475, Z315, 0], s: SIZE_04508045, r: ROT_TIP_DOWN, h: Z5 }),
    ...both(side =>
      cone({ p: [Z455, Z33, side * N45], s: [Z03, N55, Z03], r: ROT_TIP_DOWN, h: Z5 }),
    ),
    cone({ p: [Z445, Z325, 0], s: [Z05, Z08, Z07], r: ROT_TIP_X, h: Z62 }),
    // feathered thighs, bare pale legs, taloned feet at y=-.5 out to
    // z=+-.5: three toes forward, one back, no spur
    ...both(side =>
      ellipsoidLow({ p: [Z02, -Z3, side * Z2], s: SIZE_222620, h: Z96, f: Z15 }),
    ),
    ...groundFeetFine(Z04, U118, false),
  ]
}

function cacatua(): BufferGeometry[] {
  // Definitive model (round 69): smoother masses and secondary anatomy
  // inside the same envelope — crest tips y=.5, bill hook x=.5, short
  // squared tail x=-.5, wings/feet z=+-.5 and feet y=-.5. Stocky
  // upright parrot on the plain white coat, against the macaw's length.
  return [
    ellipsoidFine({ p: POS_NEG04N16, s: [Z5, Z52, Z52], r: ROT_Z_22, f: Z35 }),
    ellipsoidFine({ p: [Z15, -Z1, 0], s: [Z36, Z46, Z5], h: U104, f: Z5 }),
    ellipsoidFine({ p: [-Z14, Z1, 0], s: [Z4, Z3, Z44], h: Z94, f: Z45 }),
    ellipsoid({ p: POS_NEG023200, s: [Z4, Z16, Z36], h: U108, f: Z3 }),
    ...breastRows(Z26, Z04, Z34, U11, Z28),
    // folded wings in covert/panel/primary layers, tips ending above
    // the short tail
    ...foldedWingsFine(Z02, Z38, Z28, Z9),
    // short squared tail in layered feathers reaching x=-.5, pale
    // undertail coverts at its base (shade read)
    ...squaredTail(-0.367, -Z28, Z94, Z18),
    // thick neck with feather-scale rows into the head; pale cheek
    // patch, eye ring and brow on each side
    limbFine({ p: POS_202000, s: [Z2, Z4, Z3], r: ROT_Z_NEG_32, f: Z85 }),
    ...neckRows(Z24, Z08, N25, Z13, U108, -Z32),
    ellipsoidFine({ p: [Z27, Z36, 0], s: [Z26, Z26, Z3] }),
    ellipsoidLow({ p: POS_302600, s: [Z18, Z15, Z21], h: U106 }),
    ...both(side => [
      ellipsoidLow({ p: [Z32, Z32, side * Z125], s: [Z15, Z15, Z07], h: U122 }),
      box({ p: [Z37, Z37, side * Z13], s: SIZE_EYE_055, h: U135 }),
      box({ p: [Z37, Z37, side * Z135], s: SIZE_03503503, h: Z2 }),
      box({ p: [Z37, Z415, side * Z12], s: SIZE_7235, h: Z85 }),
      box({ p: [Z42, Z39, side * Z05], s: [N45, N18, N25], h: Z42 }),
    ]),
    // the erectile crest raised in a fan of seven feathers over
    // the crown, tips reaching y=.5 (pale yellow reads
    // through shade on the white coat)
    box({ p: [Z27, Z42, 0], s: [Z3, Z05, Z44], h: U118 }),
    ...[-3, -2, -1, 0, 1, 2, 3].map(i =>
      box({
        p: [Z27 + i * 0.047, 0.429 - Math.abs(i) * Z01, 0],
        s: [Z07, Z14 - Math.abs(i) * Z008, Z54],
        r: [0, 0, -i * Z2],
        h: U102 - Math.abs(i) * Z02,
      }),
    ),
    // massive strongly curved bill: deep upper mandible with ridge
    // reaching x=.5, hook dropping past the short lower mandible,
    // mouth line between (grey bill reads through shade)
    ellipsoidFine({ p: [Z39, Z31, 0], s: [Z2, Z22, Z18], h: Z62 }),
    box({ p: POS_414000, s: [Z13, N45, Z07], r: ROT_Z_NEG_25, h: Z54 }),
    cone({ p: [Z46, Z19, 0], s: [N75, Z17, Z08], r: ROT_TIP_DOWN, h: Z55 }),
    box({ p: VEC39_57, s: [Z14, Z08, Z13], h: Z5 }),
    cone({ p: [Z45, Z185, 0], s: SIZE_050809, r: ROT_TIP_X, h: Z46 }),
    box({ p: [Z43, Z245, 0], s: SIZE_111814, h: Z36 }),
    // short legs, zygodactyl feet at y=-.5 out to z=+-.5
    ...zygodactylFeet(Z02, Z66),
  ]
}

function corvo(): BufferGeometry[] {
  // Definitive model (round 69): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, wedge tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Heavy all-black body
  // carried level; shade alone separates the feather masses.
  return [
    ellipsoidFine({ p: [-Z09, -Z18, 0], s: [Z78, Z34, Z6], r: ROT_Z_18, h: Z92, f: Z35 }),
    ellipsoidFine({ p: [Z13, -Z14, 0], s: [Z4, Z4, Z54], h: U102, f: Z5 }),
    ellipsoidFine({ p: [-Z18, -Z04, 0], s: [Z5, Z22, Z56], h: Z82, f: Z45 }),
    ellipsoid({ p: POS_NEG04N3600, s: [Z54, Z16, Z5], h: U106, f: Z3 }),
    ...breastRows(Z26, Z02, Z34, U108, Z22),
    // long folded wings in covert/panel/primary layers, tips meeting
    // over the tail
    ...foldedWingsFine(-Z08, Z3, Z24, Z78, undefined, Z1),
    // wedge tail in layered feathers: centre feathers longest, tip
    // reaching x=-.5 — the raven read against a squared crow tail
    box({ p: [-Z34, -Z22, 0], s: [Z28, Z06, Z28], r: ROT_Z_18, h: Z85, f: Z9 }),
    ...[-Z13, -N65, 0, N65, Z13].map(z =>
      box({
        p: [-Z42 + Math.abs(z) * Z35, -Z31 + Math.abs(z) * Z3, z],
        s: [Z14, N55, Z06],
        r: [0, -z * Z6, Z35],
        h: Z82,
        f: Z9,
      }),
    ),
    box({ p: [-Z452, -Z35, 0], s: [Z08, N55, Z17], r: ROT_Z_20, h: Z78, f: Z9 }),
    // thick neck with feather-scale rows into the head, crown at
    // y=.5; shaggy throat hackles hanging in pointed tufts under the
    // bill, crown feathers swept back
    limbFine({ p: [Z21, Z06, 0], s: [Z16, Z4, Z3], r: ROT_Z_NEG_28, h: Z95, f: Z85 }),
    ...neckRows(Z25, Z06, Z02, Z13, U102, -Z28),
    ellipsoidFine({ p: [Z31, Z37, 0], s: [Z27, Z26, Z34] }),
    ellipsoidLow({ p: [Z31, Z29, 0], s: [Z18, Z15, Z21], h: Z96 }),
    cone({ p: [Z19, Z45, 0], s: [Z09, Z09, Z1], r: [0, 0, Z7], h: Z85 }),
    ...[-Z09, -N45, 0, N45, Z09].map(z =>
      cone({
        p: [Z35 - Math.abs(z) * Z3, Z15 + Math.abs(z) * Z25, z],
        s: [Z06, Z19 - Math.abs(z) * Z5, N55],
        r: [0, 0, 2 * Q - Z2],
        h: Z78,
        f: Z95,
      }),
    ),
    ...both(side => [
      box({ p: [Z4, Z465, side * Z105], s: [Z09, N25, Z04], r: ROT_Z_NEG_18, h: Z7 }),
      box({ p: [Z41, Z42, side * Z115], s: SIZE_EYE_055, h: Z55 }),
      box({ p: [Z41, Z42, side * Z12], s: SIZE_03503503, h: Z18 }),
    ]),
    // massive deep bill: arched culmen ridge, upper mandible reaching
    // x=.5, shorter lower mandible, long mouth line and nasal
    // bristles over the base (shade read on the black coat)
    ellipsoidFine({ p: [Z4, Z36, 0], s: [Z18, Z16, Z15], h: Z68 }),
    box({ p: [Z41, Z435, 0], s: [Z15, Z04, Z07], r: ROT_Z_NEG_18, h: Z6 }),
    cone({ p: [Z45, Z335, 0], s: [Z09, Z1, Z1], r: ROT_TIP_X_P18, h: Z6 }),
    box({ p: [Z4, Z29, 0], s: [Z16, Z06, Z12], h: Z64 }),
    cone({ p: [Z455, Z285, 0], s: [N45, Z08, Z08], r: [0, 0, -Q + Z1], h: Z58 }),
    box({ p: [Z42, Z315, 0], s: [Z14, N16, Z13], r: ROT_Z_NEG_10, h: Z42 }),
    ...OFFSETS_05.map(z =>
      box({ p: [Z4, Z42, z], s: [Z11, Z03, N35], r: ROT_Z_NEG_35, h: Z8 }),
    ),
    // feathered thighs, strong dark legs, clawed feet at y=-.5 out
    // to z=+-.5: three toes forward, one back, no spur
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z3, side * Z16], s: [Z24, Z26, Z2], h: Z9, f: Z15 }),
    ),
    ...groundFeetFine(Z04, Z68, false),
  ]
}

function papagaio(): BufferGeometry[] {
  // Definitive model (round 70): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill hook x=.5, short
  // squared tail x=-.5, wings/feet z=+-.5 and feet y=-.5. Stocky
  // upright medium parrot, no crest and no bare face patch, against
  // the macaw's length and the cockatoo's crest.
  return [
    ellipsoidFine({ p: [-Z02, Z04, 0], s: [Z44, Z68, Z72], r: ROT_Z_50, f: Z35 }),
    ellipsoidFine({ p: [Z16, Z02, 0], s: [Z34, Z58, Z66], h: U108, f: Z5 }),
    ellipsoidFine({ p: [-Z14, Z12, 0], s: [Z38, Z36, Z84], h: Z88, f: Z45 }),
    ellipsoidLow({ p: [-Z02, -Z34, 0], s: [Z4, Z22, Z72], h: U114, f: Z3 }),
    ...breastRows(Z27, 0.0, Z6, U114, Z28),
    // folded wings in covert/panel/primary layers, tips ending above
    // the short tail
    ...foldedWingsFine(-Z04, Z38, Z3, Z84),
    // short squared tail in layered feathers — the medium-parrot read
    // against the macaw's long graduated tail
    ...squaredTail(-Z36, -Z34, Z9, Z7),
    // thick neck with feather-scale rows into the large head; crown
    // feather rows, cheek, brow and the pale eye ring around each eye
    limb({ p: [Z19, Z16, 0], s: [Z2, Z34, Z38], r: ROT_Z_NEG_30, f: Z85 }),
    ...neckRows(Z25, Z07, Z02, Z16, U112, -Z3),
    ellipsoidFine({ p: [Z29, Z36, 0], s: [Z3, Z28, Z46] }),
    ...TRIO.map(i =>
      box({ p: [Z21 + i * Z07, Z47 - i * Z012, 0], s: [Z06, Z05, Z17], r: ROT_Z_NEG_15, h: Z92 }),
    ),
    ...both(side => [
      ellipsoidLow({ p: [Z32, Z3, side * Z12], s: [Z14, Z14, Z07], h: U112 }),
      ellipsoidLow({ p: [Z36, Z4, side * Z13], s: [Z11, Z11, Z07], h: 2.0 }),
      box({ p: [Z39, Z41, side * Z14], s: SIZE_CUBE_04, h: Z2 }),
      box({ p: [Z37, Z465, side * Z12], s: SIZE_7235, h: Z8 }),
      box({ p: [Z45, Z41, side * Z04], s: SIZE_3225, h: Z5 }),
    ]),
    // strong curved bill, smaller than the macaw's: pale cere, deep
    // upper mandible with ridge reaching x=.5, hook dropping past the
    // short lower mandible and mouth line (pale horn reads through
    // shade on the green coat)
    ellipsoidLow({ p: POS_423900, s: [Z09, Z08, Z12], h: U145 }),
    ellipsoid({ p: [Z4, Z29, 0], s: [0.208, Z2, Z28], h: U13 }),
    box({ p: POS_423850, s: [Z12, Z04, Z07], r: ROT_Z_NEG_25, h: U118 }),
    cone({ p: [Z46, Z19, 0], s: [Z07, Z16, N75], r: ROT_TIP_DOWN, h: U12 }),
    box({ p: [Z4, Z21, 0], s: [Z13, Z08, Z12], h: Z72 }),
    cone({ p: [Z445, Z2, 0], s: [N45, Z07, Z08], r: ROT_TIP_X, h: Z66 }),
    box({ p: [Z43, Z255, 0], s: [Z1, N18, Z13], h: Z55 }),
    // feathered thighs, short legs, zygodactyl feet at y=-.5
    ...both(side =>
      ellipsoidLow({ p: [0.0, -Z34, side * Z3], s: [Z22, Z22, Z34], h: Z95, f: Z15 }),
    ),
    ...zygodactylFeet(Z02, Z72),
  ]
}

function turaco(): BufferGeometry[] {
  // Definitive model (round 70): smoother masses and secondary anatomy
  // inside the same envelope — crest tips y=.5, bill tip x=.5, long
  // tail x=-.5, wings/feet z=+-.5 and feet y=-.5. Upright turaco on
  // the green-blue coat; the red flight panel reads through shade,
  // hidden at rest as it is on the bird.
  return [
    ellipsoidFine({ p: [0, Z08, 0], s: [Z38, Z84, Z34], r: ROT_Z_55, f: Z35 }),
    ellipsoidFine({ p: [Z15, Z12, 0], s: [Z32, Z68, Z32], h: U11, f: Z5 }),
    ellipsoidFine({ p: [-Z16, Z2, 0], s: [Z36, Z42, Z36], h: Z86, f: Z45 }),
    ellipsoidLow({ p: [-Z04, -Z24, 0], s: [Z4, Z16, Z32], h: U118, f: Z3 }),
    ...breastRows(Z27, Z06, Z32, U116, Z32),
    // folded wings in covert/panel/primary layers, the darker panel
    // low on each wing
    ...foldedWingsFine(Z18, Z24, Z3, Z84, Z62),
    // long tail in layered feathers with a dark band near the tip,
    // descending behind the body to x=-.5 — the turaco read against
    // the parrots' short tails
    box({ p: [-Z33, -Z16, 0], s: [Z24, Z08, Z2], r: ROT_Z_55, h: Z82, f: Z9 }),
    ...TOES.map(z =>
      box({ p: [-Z415, -Z32, z], s: [Z15, Z06, Z09], r: [0, -z * Z5, Z45], h: Z78, f: Z9 }),
    ),
    box({ p: [-Z448, -Z36, 0], s: [Z05, Z06, Z38], r: ROT_Z_45, h: Z6, f: Z9 }),
    box({ p: [-Z466, -Z4, 0], s: [Z06, Z06, Z36], h: Z74, f: Z9 }),
    // neck with feather-scale rows into the small head; white lines
    // above and below each eye, eye ring and pale throat
    limb({ p: POS_202000, s: [Z15, Z34, Z19], r: ROT_Z_NEG_30, f: Z85 }),
    ...neckRows(Z25, Z08, Z02, Z12, U112, -Z3),
    ellipsoidFine({ p: [Z3, Z36, 0], s: [Z24, Z24, Z2] }),
    ellipsoidLow({ p: [Z33, Z28, 0], s: [Z16, Z14, Z2], h: U108 }),
    ...both(side => [
      box({ p: [Z37, Z42, side * Z115], s: SIZE_9223, h: U19 }),
      box({ p: [Z37, Z345, side * Z115], s: SIZE_9223, h: U19 }),
      box({ p: [Z38, Z385, side * Z12], s: SIZE_EYE_RING, h: U16 }),
      box({ p: [Z38, Z385, side * Z125], s: SIZE_03203203, h: Z18 }),
      box({ p: [Z45, Z36, side * Z04], s: [N35, N18, N25], h: Z45 }),
    ]),
    // rounded crest fanned in seven pale-tipped feathers over the
    // crown, tips reaching y=.5 — softer and rounder than the
    // cockatoo's fan
    box({ p: [Z27, Z44, 0], s: [Z38, Z04, Z12], h: U11 }),
    ...[-3, -2, -1, 0, 1, 2, 3].flatMap(i => [
      box({
        p: [Z27 + i * N55, Z45 - Math.abs(i) * Z008, 0],
        s: [Z06, Z1 - Math.abs(i) * 0.006, Z12],
        r: [0, 0, -i * Z18],
        h: U115,
      }),
      box({
        p: [
          Z27 + i * Z05 + Math.sin(i * Z18) * N35,
          Z485 - Math.abs(i) * Z008,
          0,
        ],
        s: [N55, Z03, Z14],
        r: [0, 0, -i * Z18],
        h: U175,
      }),
    ]),
    // short thick bill with ridge, nostrils, lower mandible and mouth
    // line, tip reaching x=.5 — no parrot hook
    ellipsoidFine({ p: [Z42, Z33, 0], s: [Z15, Z13, Z13], h: Z9 }),
    box({ p: [Z43, Z39, 0], s: [Z11, N35, Z06], r: ROT_Z_NEG_20, h: Z8 }),
    cone({ p: [Z455, Z32, 0], s: SIZE_070907, r: [0, 0, -Q + Z25], h: Z82 }),
    box({ p: [Z41, Z27, 0], s: [Z13, Z05, Z1], h: Z78 }),
    box({ p: [Z43, Z295, 0], s: [Z11, N16, Z11], h: Z5 }),
    // feathered thighs, semi-zygodactyl feet at y=-.5: three toes
    // forward, one back and the reversible outer toe angled beside it
    ...both(side => [
      ellipsoidLow({ p: [Z01, -Z32, side * Z18], s: [Z2, Z22, Z22], h: Z94, f: Z15 }),
      box({ p: [-Z02, -Z475, side * Z42], s: SIZE_16456, r: [0, side * Z7, 0], h: Z62, f: 0 }),
    ]),
    ...groundFeetFine(Z03, Z66, false),
  ]
}

function gralha(): BufferGeometry[] {
  // Definitive model (round 70): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, squared tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Compact jackdaw carried
  // level, grey nape hood under the black cap, against the raven's
  // heavy wedge tail and throat hackles.
  return [
    ellipsoidFine({ p: [-Z08, -Z12, 0], s: [Z84, Z22, Z34], r: ROT_Z_08, h: Z94, f: Z35 }),
    ellipsoidFine({ p: POS_14NEG1600, s: [Z4, Z26, Z3], h: U104, f: Z5 }),
    ellipsoid({ p: [-Z18, -Z02, 0], s: [Z54, Z18, Z32], h: Z84, f: Z45 }),
    ellipsoidLow({ p: [-Z06, -Z28, 0], s: [Z58, Z14, Z3], h: U11, f: Z3 }),
    ...breastRows(Z26, Z02, Z34, U11, Z24),
    // long folded wings in covert/panel/primary layers, tips meeting
    // over the tail
    ...foldedWingsFine(-Z04, Z24, Z05, Z8),
    // squared tail in layered feathers of even length — the jackdaw
    // read against the raven's wedge
    ...squaredTail(-Z365, -Z22, Z86, Z08),
    // grey nape hood behind and below the black cap, in feather rows,
    // over the neck's scale rows; pale eye in the dark face
    ellipsoid({ p: POS_202000, s: [Z27, Z37, Z22], r: ROT_Z_NEG_28, h: U135, f: Z85 }),
    ellipsoidLow({ p: [Z19, Z35, 0], s: [Z2, Z27, Z24], h: U155 }),
    ...TRIO.map(i =>
      box({ p: [Z16 - i * Z03, Z28 + i * Z07, 0], s: [Z05, Z06, Z24 - i * Z03], r: ROT_Z_30, h: U145, f: Z95 }),
    ),
    limb({ p: [Z2, Z18, 0], s: [Z17, Z36, Z22], r: ROT_Z_NEG_28, h: U11, f: Z85 }),
    ...neckRows(Z25, Z06, Z02, Z13, U118, -Z28),
    ellipsoidFine({ p: [Z3, Z38, 0], s: [Z24, Z22, Z22] }),
    ellipsoidLow({ p: POS_284450, s: [Z24, Z11, Z2], h: Z72 }),
    ellipsoidLow({ p: [Z33, Z31, 0], s: [Z16, Z13, Z2], h: Z95 }),
    ...both(side => [
      box({ p: [Z4, Z465, side * Z105], s: [Z08, Z022, Z04], r: ROT_Z_NEG_18, h: Z62 }),
      box({ p: [Z4, Z42, side * Z115], s: SIZE_EYE_055, h: Z6 }),
      box({ p: [Z4, Z42, side * Z12], s: SIZE_04504503, h: U19 }),
      box({ p: [Z41, Z42, side * Z125], s: [Z02, Z02, Z03], h: Z15 }),
    ]),
    // short stout bill with arched ridge, lower mandible, long mouth
    // line and nasal bristles, tip reaching x=.5 — much smaller than
    // the raven's massive bill
    ellipsoid({ p: [Z415, Z36, 0], s: [Z18, Z14, Z13], h: Z66 }),
    box({ p: [Z42, Z425, 0], s: [Z13, N35, Z06], r: ROT_Z_NEG_18, h: Z58 }),
    cone({ p: [Z455, Z335, 0], s: SIZE_788, r: [0, 0, -Q + Z15], h: Z58 }),
    box({ p: [Z4, Z295, 0], s: [Z14, Z05, Z1], h: Z62 }),
    box({ p: [Z42, Z32, 0], s: [Z13, N16, Z11], r: ROT_Z_NEG_10, h: Z42 }),
    ...OFFSETS_04.map(z =>
      box({ p: [Z4, Z405, z], s: [Z1, N28, Z03], r: ROT_Z_NEG_35, h: Z78 }),
    ),
    // feathered thighs, strong dark legs, clawed feet at y=-.5 out
    // to z=+-.5: three toes forward, one back, no spur
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z3, side * Z19], s: SIZE_222422, h: Z9, f: Z15 }),
    ),
    ...groundFeetFine(Z04, Z68, false),
  ]
}

function marreco(): BufferGeometry[] {
  // Definitive model (round 71): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill nail x=.5, pointed tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Compact dabbling duck,
  // shorter and rounder than the domestic duck, dark eye stripe and
  // pale speculum as the read; no curled drake feather.
  return [
    ellipsoidFine({ p: POS_NEG061400, s: [Z52, Z48, Z88], r: ROT_Z_18, f: Z35 }),
    ellipsoidFine({ p: [Z14, -Z14, 0], s: [Z3, Z46, Z82], h: U108, f: Z5 }),
    ellipsoid({ p: [-Z08, -Z3, 0], s: [Z4, Z16, Z64], h: U116, f: Z3 }),
    ellipsoidLow({ p: POS_NEG160200, s: [Z36, Z24, Z68], h: Z9, f: Z45 }),
    ...breastRows(Z28, -Z08, Z44, U116, Z15),
    // folded wings in covert/speculum/primary layers, the pale
    // speculum bordered by dark bars fore and aft (shade read)
    ...foldedWingsFine(Z02, Z4, Z2, Z88, U138),
    ...both(side => [
      box({ p: [-Z05, -Z12, side * Z45], s: [Z05, Z16, Z08], r: ROT_Z_14, h: Z5, f: Z65 }),
      box({ p: [-Z28, -Z16, side * Z45], s: [Z05, Z14, Z08], r: ROT_Z_14, h: Z5, f: Z65 }),
    ]),
    // short pointed tail held slightly up in layered feathers, tip
    // reaching x=-.5 — narrower than the domestic duck's cocked fan
    box({ p: [-Z39, -Z02, 0], s: [Z2, Z07, Z18], r: ROT_Z_NEG_55, h: Z92, f: Z85 }),
    ...OFFSETS_05.map(z =>
      box({ p: [-0.437, -Z02, z], s: [Z11, Z05, Z06], r: [0, -z * Z6, -Z55], h: Z86, f: Z85 }),
    ),
    cone({ p: [-Z445, 0.0, 0], s: [Z07, Z1, Z07], r: [0, 0, Q - Z55], h: Z8, f: Z9 }),
    ellipsoidLow({ p: [-Z32, -Z1, 0], s: SIZE_181430, h: U12, f: Z8 }),
    // short neck with feather-scale rows into the round head, crown
    // at y=.5; dark eye stripe running back from the bill under a
    // pale brow line (shade read)
    limbFine({ p: [Z24, Z09, 0], s: [Z16, Z4, Z2], r: ROT_Z_NEG_10, h: Z9, f: Z85 }),
    ...neckRows(Z27, -Z02, -Z01, Z12, U102, -Z2),
    ellipsoidFine({ p: [Z32, Z375, 0], s: [Z3, Z25, Z4], h: Z86 }),
    ellipsoidLow({ p: POS_303000, s: SIZE_181420, h: Z94 }),
    ...both(side => [
      box({ p: [Z33, Z4, side * Z125], s: [Z22, N45, Z03], r: ROT_Z_NEG_06, h: Z42 }),
      box({ p: [Z32, Z45, side * Z12], s: [Z18, Z02, N25], r: ROT_Z_NEG_06, h: U135 }),
      box({ p: [Z4, Z41, side * Z115], s: SIZE_EYE_RING, h: U115 }),
      box({ p: [Z41, Z41, side * Z12], s: SIZE_EYE_DOT, h: Z15 }),
      box({ p: [Z43, Z355, side * Z06], s: SIZE_04501502, h: Z45 }),
    ]),
    // short flat dabbling bill, narrower than the domestic duck's:
    // upper/lower mandibles, mouth line with lamellae ticks and a
    // rounded nail at x=.5 (pale bill reads through shade)
    ellipsoidFine({ p: [Z41, Z335, 0], s: [Z16, N85, Z32], h: U12 }),
    ellipsoidLow({ p: [Z42, Z295, 0], s: [Z14, Z05, Z21], h: U108 }),
    box({ p: [Z445, Z315, 0], s: [Z1, N16, Z22], h: Z55 }),
    ...TRIO.map(i =>
      box({ p: [Z43 + i * N25, Z305, 0], s: [Z013, N28, Z2], h: Z7 }),
    ),
    box({ p: [0.486, 0.328, 0], s: [N28, 0.048, Z14], h: Z95 }),
    // legs under the body's centre, webbed feet at y=-.5 out to z=+-.5
    ...webbedFeet(0.0, Z06, Z72, Z56),
  ]
}

function perdiz(): BufferGeometry[] {
  // Definitive model (round 71): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, down-held
  // tail x=-.5, wings/feet z=+-.5 and feet y=-.5. Plump pear-shaped
  // ground bird; no comb, no wattles — not the hen read.
  return [
    ellipsoidFine({ p: [-Z14, -Z2, 0], s: [Z58, Z36, 1], r: ROT_Z_35, f: Z35 }),
    ellipsoidFine({ p: [Z16, -Z18, 0], s: [Z28, Z34, Z84], h: U108, f: Z5 }),
    ellipsoid({ p: XS_NEG241200, s: [Z42, Z16, Z86], h: Z92, f: Z45 }),
    ellipsoid({ p: POS_NEG08N36, s: [Z5, Z14, Z82], h: U114, f: Z3 }),
    ...breastRows(Z3, -Z08, Z38, U116, Z2),
    // short folded wings in covert/panel/primary layers over the
    // barred flanks: chestnut bars low on each side (shade read)
    ...foldedWingsFine(-Z08, Z28, Z45, Z88),
    ...both(side =>
      [-Z02, -Z14, -Z26].map(x =>
        box({ p: [x, -Z2, side * Z45], s: [Z06, Z18, Z08], r: ROT_Z_10, h: Z58, f: Z6 }),
      ),
    ),
    // short tail held down behind the body in layered feathers with
    // pale undertail coverts, tip reaching x=-.5 — against the hen's
    // upright fan and the pheasant's long trail
    box({ p: [-Z4, -Z36, 0], s: [Z2, Z06, Z26], r: [0, 0, 1], h: Z86, f: Z9 }),
    ...OFFSETS_09.map(z =>
      box({ p: [-0.432, -Z3, z], s: [Z12, N55, N85], r: [0, -z * Z5, Z6], h: Z8, f: Z9 }),
    ),
    box({ p: [-0.467, -Z34, 0], s: [0.064, Z06, Z24], h: Z74, f: Z9 }),
    ellipsoidLow({ p: VEC39_67, s: [Z18, Z13, Z28], h: U124, f: Z8 }),
    // short neck with feather-scale rows into the small head, crown
    // at y=.5; pale throat patch and warm face read through shade,
    // eye ring and brow over the eye
    limbFine({ p: POS_28120, s: [Z15, Z44, Z19], r: ROT_Z_NEG_30, h: Z96, f: Z85 }),
    ...neckRows(Z31, 0, -Z01, Z11, U108, -Z3),
    ellipsoidFine({ p: POS_374000, s: [Z21, Z2, Z21] }),
    ellipsoidLow({ p: POS_393000, s: [Z11, Z14, Z13], h: U132 }),
    ellipsoidLow({ p: [Z34, Z33, 0], s: VEC39_25, h: U112 }),
    ...both(side => [
      box({ p: [Z42, Z43, side * Z105], s: SIZE_EYE_RING, h: U13 }),
      box({ p: [Z425, Z43, side * Z11], s: SIZE_EYE_DOT, h: Z15 }),
      box({ p: [Z41, 0.472, side * Z1], s: SIZE_71825, r: ROT_Z_NEG_12, h: Z72 }),
      box({ p: [Z44, Z385, side * Z04], s: SIZE_NOSTRIL, h: Z42 }),
    ]),
    // short bill curving down: upper mandible hooked over the lower,
    // mouth line between, tip reaching x=.5
    cone({ p: [Z452, Z365, 0], s: [N75, Z1, N75], r: [0, 0, -Q + Z32], h: Z68 }),
    cone({ p: [Z445, Z325, 0], s: [N55, N75, N65], r: ROT_TIP_X_P18, h: Z6 }),
    box({ p: [Z44, Z345, 0], s: [Z1, Z015, Z07], r: ROT_Z_NEG_18, h: Z42 }),
    ellipsoidLow({ p: [Z41, Z39, 0], s: [Z1, Z07, Z09], h: Z78 }),
    // feathered thighs and strong running legs with scale rings,
    // feet at y=-.5 out to z=+-.5: three toes forward, one back,
    // no spur
    ...both(side => [
      ellipsoidLow({ p: [Z02, -Z3, side * Z19], s: [Z22, Z22, Z22], h: Z94, f: Z15 }),
      ...[-Z4, -Z45].map(y =>
        box({ p: [Z02, y, side * Z15], s: [N85, N28, N85], h: Z62, f: 0 }),
      ),
    ]),
    ...groundFeetFine(Z02, Z74, false),
  ]
}

function pombo(): BufferGeometry[] {
  // Definitive model (round 71): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, squared tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Plump rock-pigeon body,
  // deep breast and small head on a thick neck; the two dark wing
  // bars are the signature read.
  return [
    ellipsoidFine({ p: POS_NEG01NEG0220, s: [Z74, Z26, 1.0], r: ROT_Z_04, h: Z94, f: Z35 }),
    ellipsoidFine({ p: [Z16, -Z24, 0], s: [Z34, Z32, Z94], h: U104, f: Z5 }),
    ellipsoid({ p: [-Z2, -Z16, 0], s: [Z5, Z14, Z96], h: Z9, f: Z45 }),
    ellipsoid({ p: POS_NEG08N32, s: [Z56, Z12, Z86], h: U11, f: Z3 }),
    ...breastRows(Z28, -Z1, Z36, U112, Z08),
    // long folded wings in covert/panel/primary layers with the two
    // dark wing bars across each (shade read)
    ...foldedWingsFine(-Z22, Z18, 0.0, Z92),
    ...both(side =>
      [-Z14, -Z28].map(x =>
        box({
          p: [x, -Z14 + (x + Z14) * Z2, side * Z455],
          s: SIZE_062407,
          r: ROT_Z_22,
          h: Z5,
          f: Z65,
        }),
      ),
    ),
    // long squared tail in layered feathers with a dark tip band
    // reaching x=-.5 and pale undertail coverts
    ...squaredTail(-Z36, -Z2, Z94, 0.0),
    box({ p: [-Z466, -Z26, 0], s: [0.068, Z07, Z64], h: Z56, f: Z9 }),
    // thick neck with iridescent scale rows (shade read) into the
    // small round head, crown at y=.5; pale eye ring over the eye
    ellipsoid({ p: [Z23, Z04, 0], s: [Z34, Z56, Z3], r: ROT_Z_NEG_18, h: Z74, f: Z85 }),
    ...neckRows(Z29, Z04, Z01, Z12, Z62, -Z18),
    ellipsoidFine({ p: [Z33, Z4, 0], s: [Z18, Z2, Z2], h: Z82 }),
    ellipsoidLow({ p: [Z32, Z32, 0], s: [Z16, Z13, Z18], h: Z9 }),
    ...both(side => [
      box({ p: [Z4, Z43, side * Z105], s: SIZE_EYE_055, h: U145 }),
      box({ p: [Z41, Z43, side * Z11], s: SIZE_EYE_DOT, h: Z15 }),
      box({ p: [Z4, 0.472, side * Z1], s: SIZE_06018025, r: ROT_Z_NEG_10, h: Z62 }),
      box({ p: [Z44, Z4, side * N35], s: SIZE_NOSTRIL, h: Z45 }),
    ]),
    // short bill with the pale cere in two lobes at its base, upper
    // mandible over the lower with the mouth line between, tip x=.5
    ...both(side =>
      ellipsoidLow({ p: [Z43, Z405, side * N35], s: [Z08, Z07, N55], h: 2.0 }),
    ),
    cone({ p: [Z46, Z375, 0], s: [N65, Z08, N65], r: ROT_TIP_X_P18, h: Z62 }),
    cone({ p: [Z452, Z34, 0], s: [Z05, N65, Z06], r: [0, 0, -Q + Z1], h: Z58 }),
    box({ p: [Z445, 0.358, 0], s: [Z09, Z014, N65], r: ROT_Z_NEG_12, h: Z4 }),
    // feathered thighs and short legs, red feet read through shade,
    // at y=-.5 out to z=+-.5: three toes forward, one back
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z3, side * Z18], s: SIZE_THIGH, h: Z92, f: Z15 }),
    ),
    ...groundFeetFine(Z03, U125, false),
  ]
}

function cuco(): BufferGeometry[] {
  // Definitive model (round 72): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, graduated
  // tail x=-.5, wings/feet z=+-.5 and feet y=-.5. Slender horizontal
  // cuckoo, long pointed folded wings and barred pale underparts; the
  // hawk-like read is posture and barring, not a raptor bill or talons.
  return [
    ellipsoidFine({ p: POS_NEG061400, s: [Z68, Z28, Z36], r: ROT_Z_04, f: Z35 }),
    ellipsoidFine({ p: POS_160800, s: [Z32, Z34, Z36], h: U108, f: Z5 }),
    ellipsoid({ p: [-Z16, 0, 0], s: [Z46, Z2, Z36], h: Z88, f: Z45 }),
    ellipsoid({ p: [-Z04, -Z26, 0], s: [Z52, Z16, Z34], h: U128, f: Z3 }),
    ...breastRows(Z26, 0.0, Z34, U124, Z12),
    // dark bars across the pale belly/flanks (shade read)
    ...[Z08, -Z02, -Z12].map(x =>
      box({ p: [x, -Z25, 0], s: [N35, Z11, Z4], h: Z58, f: Z35 }),
    ),
    // long pointed folded wings in covert/panel/primary layers, tips
    // sweeping back toward the tail
    ...foldedWingsFine(-Z06, Z24, Z04, Z84),
    ...both(side =>
      cone({ p: [-Z375, -Z1, side * Z42], s: SIZE_122414, r: [0, 0, Q - Z25], h: Z74, f: Z7 }),
    ),
    // long graduated tail in layered feathers with pale spots and
    // pale undertail coverts, tip reaching x=-.5
    box({ p: POS_NEG036NEG0040, s: [Z24, N55, Z26], r: ROT_Z_04, h: Z86, f: Z9 }),
    ...OFFSETS_10.map(z =>
      box({ p: [-Z43, -Z07, z], s: [Z12, Z05, Z09], r: [0, -z * Z5, Z04], h: Z8, f: Z9 }),
    ),
    box({ p: [-Z465, -Z09, 0], s: [Z07, Z05, Z22], h: Z82, f: Z9 }),
    ...both(side =>
      box({ p: [-Z44, -Z18, side * Z07], s: SIZE_050706, h: U135, f: Z9 }),
    ),
    ellipsoidLow({ p: [-Z32, -Z2, 0], s: VEC39_31, h: U13, f: Z8 }),
    // short neck with feather-scale rows into the small head, crown
    // at y=.5; pale/yellow eye ring read through shade, brow over it
    limbFine({ p: POS_251600, s: [Z16, Z34, Z2], r: ROT_Z_NEG_25, h: Z92, f: Z85 }),
    ...neckRows(Z27, Z08, Z01, Z15, Z82, -Z25),
    ellipsoidFine({ p: [Z34, Z375, 0], s: [Z24, Z25, Z24], h: Z9 }),
    ellipsoidLow({ p: [Z31, Z31, 0], s: [Z16, Z14, Z19], h: U105 }),
    ...both(side => [
      box({ p: [Z4, Z42, side * Z105], s: SIZE_EYE_RING, h: U135 }),
      box({ p: [Z41, Z42, side * Z11], s: SIZE_EYE_DOT, h: Z18 }),
      box({ p: [Z39, Z465, side * Z1], s: [Z08, N18, N25], r: ROT_Z_NEG_10, h: Z66 }),
      box({ p: [Z435, Z385, side * N35], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // slim slightly downcurved bill: upper/lower mandibles with the
    // mouth line between, tip reaching x=.5
    cone({ p: [Z452, Z345, 0], s: SIZE_6956, r: [0, 0, -Q + Z3], h: Z58 }),
    cone({ p: [Z445, Z315, 0], s: [N45, N75, Z05], r: ROT_TIP_X_P18, h: Z66 }),
    box({ p: [Z44, 0.332, 0], s: [Z1, Z014, Z06], r: ROT_Z_NEG_20, h: Z4 }),
    // feathered thighs, short legs, zygodactyl feet at y=-.5 out to
    // z=+-.5: two toes forward, two back, small claws
    ...both(side =>
      ellipsoidLow({ p: [Z02, -Z3, side * Z17], s: SIZE_THIGH, h: U105, f: Z15 }),
    ),
    ...zygodactylFeet(Z02, Z72),
  ]
}

function corujaPequena(): BufferGeometry[] {
  // Definitive model (round 72): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, short tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Compact upright small owl
  // with no ear tufts; the forward facial disc and frontal eyes are the
  // read, not a side-eyed perched bird.
  return [
    ellipsoidFine({ p: [-Z05, -Z12, 0], s: [Z56, Z64, Z82], f: Z35 }),
    ellipsoid({ p: [Z13, -Z1, 0], s: [Z36, Z54, Z7], h: U108, f: Z5 }),
    ellipsoid({ p: [-Z16, Z04, 0], s: [Z42, Z4, Z76], h: Z9, f: Z45 }),
    ellipsoid({ p: POS_NEG023200, s: [Z46, Z22, Z66], h: U118, f: Z3 }),
    ...breastRows(Z27, -Z08, Z46, U114, Z1),
    // pale spots low on the breast/flanks (shade read)
    ...both(side =>
      [-Z16, -Z26].map(y =>
        box({ p: [Z16, y, side * Z27], s: [Z06, Z05, Z05], h: U135, f: Z45 }),
      ),
    ),
    // rounded folded wings in covert/panel/primary layers with pale
    // spots on the coverts, over the flanks
    ...foldedWingsFine(-Z02, Z5, Z18, Z86),
    ...both(side =>
      [[-Z02, Z08], [-Z16, -Z02], [-Z28, -Z12]].map(([x, y]) =>
        box({ p: [x, y, side * Z465], s: SIZE_756, h: U13, f: Z65 }),
      ),
    ),
    // short squared tail in layered feathers with a dark tip band
    // reaching x=-.5 and pale undertail coverts
    ...squaredTail(-Z36, -Z24, Z88, Z3),
    box({ p: [-Z466, -Z31, 0], s: [0.068, Z06, Z3], h: Z66, f: Z9 }),
    // broad head merging into the shoulders, crown at y=.5, no ear
    // tufts; darker disc rim around the pale facial disc facing +x
    ellipsoidFine({ p: [Z17, Z29, 0], s: [Z44, Z42, Z74], h: Z94 }),
    ellipsoid({ p: [Z34, Z29, 0], s: [Z24, Z38, Z64], h: Z72 }),
    ellipsoid({ p: [Z39, Z29, 0], s: [Z18, Z32, Z54], h: U132 }),
    // crown speckles and the pale brow V over the frontal eyes
    ...OFFSETS_12.map(z =>
      box({ p: [Z24, Z485, z], s: [Z08, Z03, Z07], h: U13 }),
    ),
    ...both(side => [
      box({ p: [Z43, Z44, side * Z11], s: [Z08, N45, Z18], r: rotX(side, -Z35), h: U142 }),
      box({ p: [0.462, Z36, side * Z13], s: [N55, Z09, Z09], h: U13 }),
      box({ p: [Z48, Z36, side * Z13], s: [N35, N55, N55], h: Z16 }),
      box({ p: [Z45, Z305, side * Z13], s: [Z05, N25, Z1], h: Z78 }),
    ]),
    // short hooked bill at the centre of the disc: upper mandible
    // hooked over the lower, mouth line between, tip reaching x=.5
    cone({ p: [0.454, Z235, 0], s: [Z07, N85, Z07], r: [0, 0, -Q + Z45], h: Z55 }),
    cone({ p: [Z445, 0.205, 0], s: [Z05, N65, N55], r: [0, 0, -Q + Z25], h: Z62 }),
    box({ p: [Z44, 0.222, 0], s: [Z09, Z014, Z06], r: ROT_Z_NEG_30, h: Z4 }),
    ellipsoidLow({ p: [Z42, Z285, 0], s: [Z1, Z07, Z09], h: Z78 }),
    // feathered thighs/legs with scale rows and curved talons at
    // y=-.5 out to z=+-.5
    ...both(side => [
      ellipsoidLow({ p: [Z04, -Z32, side * Z18], s: SIZE_222422, h: U105, f: Z15 }),
      ...[-Z4, -Z45].map(y =>
        box({ p: [Z04, y, side * Z15], s: [Z09, N28, Z09], h: Z92, f: 0 }),
      ),
    ]),
    ...groundFeetFine(Z04, Z8, false),
  ]
}

function rolinha(): BufferGeometry[] {
  // Definitive model (round 72): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill tip x=.5, long wedge
  // tail x=-.5, wings/feet z=+-.5 and feet y=-.5. Slim dove, lighter
  // and narrower than the rock pigeon, with a scaled wing pattern and
  // a dark side-neck patch — not the pigeon's two dark wing bars.
  return [
    ellipsoidFine({ p: [-Z06, 0.0, 0], s: [Z52, Z56, Z2], r: [0, 0, Z78], f: Z35 }),
    ellipsoidFine({ p: [Z14, Z06, 0], s: [Z26, Z52, Z2], h: U11, f: Z5 }),
    ellipsoid({ p: POS_NEG160800, s: [Z36, Z3, Z22], r: ROT_Z_62, h: Z9, f: Z45 }),
    ellipsoid({ p: POS_NEG04N16, s: [Z38, Z2, Z2], h: U116, f: Z3 }),
    ...breastRows(Z23, Z04, Z14, U116, Z38),
    // folded wings in covert/panel/primary layers with the scaled
    // pattern as pale-edged rows on each wing (shade read)
    ...foldedWingsFine(Z06, Z42, Z62, Z9, undefined, Z18),
    ...both(side =>
      [[-Z08, Z1], [-Z2, Z02], [-Z3, -Z06]].map(([x, y]) =>
        box({ p: [x, y, side * Z29], s: [Z09, N35, Z07], r: ROT_Z_22, h: U128, f: Z65 }),
      ),
    ),
    // long wedge tail in layered feathers, centre feathers longest,
    // pale tips reaching x=-.5 and pale undertail coverts
    box({ p: [-Z34, -Z26, 0], s: [Z32, Z04, Z1], r: [0, 0, Z78], h: Z94, f: Z9 }),
    ...OFFSETS_10.map(z =>
      box({
        p: [-Z43 + Math.abs(z) * Z25, -Z37, z],
        s: [Z12, Z05, N85],
        r: [0, -z * Z5, Z45],
        h: Z86,
        f: Z9,
      }),
    ),
    box({ p: [-Z465, -Z4, 0], s: [Z07, N45, Z09], h: U138, f: Z9 }),
    ellipsoidLow({ p: [-Z32, -Z24, 0], s: [Z18, Z12, Z26], h: U128, f: Z8 }),
    // slim neck with feather-scale rows and the dark side patch with
    // pale spots, into the small round head, crown at y=.5
    ellipsoid({ p: [Z23, Z22, 0], s: [Z18, Z42, Z16], r: ROT_Z_NEG_25, h: U104, f: Z85 }),
    ...neckRows(Z27, Z08, Z01, Z14, Z92, -Z3),
    ...both(side => [
      box({ p: [Z27, Z22, side * Z14], s: [Z1, Z12, N25], h: Z5, f: Z9 }),
      box({ p: [Z25, Z24, side * Z15], s: SIZE_03503502, h: U135, f: Z9 }),
      box({ p: [Z29, Z2, side * Z15], s: SIZE_03503502, h: U135, f: Z9 }),
    ]),
    ellipsoidFine({ p: POS_344000, s: [Z18, Z2, Z14], h: Z96 }),
    ellipsoidLow({ p: [Z31, Z32, 0], s: [Z15, Z13, Z17], h: U108 }),
    ...both(side => [
      box({ p: [Z395, Z425, side * Z1], s: SIZE_045045025, h: U13 }),
      box({ p: [Z405, Z425, side * Z105], s: [N28, N28, N28], h: Z18 }),
      box({ p: [Z39, Z465, side * Z095], s: SIZE_71825, r: ROT_Z_NEG_10, h: Z7 }),
      ellipsoidLow({ p: [Z425, Z385, side * N32], s: SIZE_765, h: U17 }),
    ]),
    // short slim bill: upper/lower mandibles with the mouth line
    // between and a small cere at the base, tip reaching x=.5
    cone({ p: [0.458, Z36, 0], s: [N55, N85, N55], r: [0, 0, -Q + Z2], h: Z58 }),
    cone({ p: [Z452, Z33, 0], s: [0.042, N65, N45], r: [0, 0, -Q + Z12], h: Z66 }),
    box({ p: [Z445, Z345, 0], s: [Z09, Z014, N55], r: ROT_Z_NEG_14, h: Z4 }),
    // feathered thighs and short legs, reddish feet read through
    // shade, at y=-.5 out to z=+-.5: three toes forward, one back
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z3, side * Z1], s: [Z17, Z2, Z12], h: U108, f: Z15 }),
    ),
    ...groundFeetFine(Z03, U122, false),
  ]
}

function gnu(): BufferGeometry[] {
  // Definitive model (round 91): smoother masses and secondary anatomy
  // inside the same envelope — hump y=.5, muzzle x=.5, rump/tail x=-.5,
  // flank stripes/hooves z=+-.5 and feet y=-.5. Massive forequarters
  // sloping to smaller hindquarters (blue wildebeest read).
  return [
    ellipsoidFine({ p: [Z1, Z14, 0], s: [Z56, Z54, Z46], f: Z35 }),
    ellipsoidFine({ p: [Z12, Z36, 0], s: [Z44, Z28, Z4], h: Z92, f: Z4 }),
    ellipsoidFine({ p: [-Z2, -Z06, 0], s: [Z5, Z28, Z38], f: Z3 }),
    ellipsoidFine({ p: [-Z38, -Z08, 0], s: [Z24, Z22, Z32], h: Z96, f: Z3 }),
    ellipsoidLow({ p: [Z04, -Z02, 0], s: [Z48, Z14, Z4], h: U108, f: Z3 }),
    // shoulder/hip muscles and vertical flank stripes in shade over
    // the listras coat, outer faces at z=+-.5
    ...muscles(Z18, -Z3, -Z04, Z34, SIZE_244416, Z14),
    ...flankStripes([Z14, Z02, -Z1, -Z22], Z02, Z34, Z78),
    // upright black mane over the sloping neck in separate strands,
    // fringe hanging at its lower edge
    box({ p: [Z13, Z3, 0], s: [Z36, Z24, Z1], r: ROT_Z_NEG_42, h: Z38, f: Z75 }),
    ...[0, 1, 2, 3, 4, 5].map(i =>
      cone({
        p: [Z27 - i * N65, Z42 - i * N28, 0],
        s: [Z08, Z16, Z08],
        r: ROT_Z_NEG_42,
        h: Z32 + (i % 2) * Z08,
        f: Z9,
      }),
    ),
    ...fringe(Z2, Z02, Z24, Z42, -Z3),
    // thick neck into the long dark face: forehead slab, ringed eyes
    // under brow ridges, muzzle/jaw/mouth line and nostrils at x=.5
    box({ p: [Z29, Z16, 0], s: [Z24, Z44, Z3], r: ROT_Z_NEG_35, h: Z82, f: Z8 }),
    ellipsoidFine({ p: [Z39, -Z08, 0], s: [Z22, Z42, Z3], h: Z62 }),
    box({ p: [Z34, Z29, 0], s: [Z2, Z12, Z36], h: Z55 }),
    ...eyeFine(Z43, Z24, Z155),
    ...both(side =>
      box({ p: [Z42, Z3, side * Z16], s: [Z09, Z03, Z1], h: Z45 }),
    ),
    box({ p: [Z45, 0.0, 0], s: SIZE_102030, h: Z5 }),
    box({ p: [Z44, -Z12, 0], s: [Z1, Z08, Z24], h: Z58, f: Z9 }),
    box({ p: [Z485, -Z06, 0], s: SIZE_3162, h: Z35, f: Z9 }),
    ...both(side =>
      box({ p: [Z485, Z04, side * Z08], s: [Z03, Z06, Z06], h: Z28 }),
    ),
    // beard hanging from the throat in separate strands
    box({ p: [Z38, -Z14, 0], s: [Z12, Z2, Z16], h: Z45, f: Z9 }),
    ...fringe(Z38, -Z28, Z2, Z4),
    // horns sweeping out and down then tipping up, with boss and
    // growth rings; ears with pale inner face below them
    ...both(side => [
      box({ p: [Z33, Z3, side * Z28], s: [Z13, Z13, Z16], r: rotX(side, Z5), h: Z5 }),
      limb({ p: [Z34, Z3, side * Z35], s: [Z11, Z26, Z11], r: rotX(side, U115), h: Z58 }),
      cone({ p: [Z34, Z37, side * Z42], s: [Z1, Z22, Z1], r: rotX(side, Z35), h: Z58 }),
      box({ p: [Z335, Z27, side * Z39], s: [Z1, N35, Z1], r: [side * 1.0, 0, 0], h: Z45 }),
      box({ p: [Z34, Z33, side * Z435], s: SIZE_08503085, r: rotX(side, Z6), h: Z45 }),
      ellipsoidLow({ p: [Z28, Z22, side * Z34], s: SIZE_121020, r: rotX(side, Z4), h: Z78 }),
      box({ p: [Z3, Z22, side * Z42], s: SIZE_668, h: U12 }),
    ]),
    // long thin tail with separate tuft strands at the rear face
    ...tailTuft(-Z12, Z5, Z42),
    ...herdLegsFine(Z24, -Z34, -Z16, Z11, Z36),
  ]
}

function avestruz(): BufferGeometry[] {
  // Definitive model (round 91): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, beak x=.5, rump/tail x=-.5,
  // wings/toes z=+-.5 and feet y=-.5. Huge horizontal body on long
  // bare legs, tiny head atop a very long bare neck (common ostrich).
  return [
    ellipsoidFine({ p: POS_NEG081200, s: [Z68, Z42, Z72], f: Z35 }),
    ellipsoidFine({ p: [Z16, Z08, 0], s: [Z36, Z42, Z58], h: Z96, f: Z5 }),
    ellipsoidFine({ p: [-Z36, Z16, 0], s: [Z28, Z36, Z58], h: Z94, f: Z35 }),
    ellipsoidLow({ p: POS_NEG04N10, s: [Z56, Z24, Z56], h: U105, f: Z3 }),
    // drooping folded wings in layered feathers with a pale bar and
    // pale plume tips hanging below them
    ...foldedWingsFine(Z04, Z4, Z25, Z82, U13),
    ...both(side => [
      box({ p: [-Z36, -Z14, side * Z45], s: [Z2, Z14, Z1], r: ROT_Z_25, h: U132, f: Z8 }),
      box({ p: [-Z24, -Z18, side * Z45], s: [Z16, Z12, Z1], r: ROT_Z_20, h: U126, f: Z8 }),
    ]),
    ...fringe(-Z34, -Z2, Z16, U134, Z2),
    // pale tail plume fanning behind the rump in separate feathers
    ellipsoidLow({ p: [-Z38, Z3, 0], s: [Z24, Z24, Z5], h: U132, f: Z85 }),
    ...[-Z16, -Z08, 0, Z08, Z16].map(z =>
      box({ p: [-Z42, Z36, z], s: SIZE_101607, r: [0, -z * Z8, Z35], h: U138, f: Z9 }),
    ),
    // feather collar where the bare neck leaves the body, breast rows
    box({ p: [Z24, Z16, 0], s: [Z16, Z16, Z26], h: Z85, f: Z7 }),
    ...breastRows(Z26, Z06, Z34, Z9, Z3),
    // very long bare neck, lighter than the body, with skin-fold rings
    limbFine({ p: [Z3, Z29, 0], s: [Z11, Z38, Z13], r: ROT_Z_NEG_12, h: U145, f: Z95 }),
    ...TRIO.map(i =>
      box({
        p: [Z255 + i * N28, Z2 + i * Z09, 0],
        s: [Z13, N25, Z15],
        r: ROT_Z_NEG_18,
        h: U132,
        f: Z95,
      }),
    ),
    // tiny head, crown at y=.5: flat upper/lower beak with mouth line
    // and nostrils at x=.5, huge lateral eyes with lash tufts
    ellipsoidFine({ p: POS_364400, s: [Z22, Z12, Z18], h: U138 }),
    ellipsoidLow({ p: POS_334000, s: [Z16, Z1, Z16], h: U13 }),
    box({ p: POS_455425, s: [Z09, N45, Z16], h: Z75 }),
    box({ p: [Z45, Z395, 0], s: [Z1, Z03, Z14], h: Z85 }),
    box({ p: [Z47, Z41, 0], s: [Z06, Z012, Z12], h: Z5 }),
    ...both(side => [
      box({ p: [Z44, Z44, side * Z05], s: [Z04, Z02, Z03], h: Z45 }),
      box({ p: [Z4, Z455, side * N85], s: [N55, N55, Z04], h: U142 }),
      box({ p: [Z41, Z455, side * Z1], s: SIZE_040403, h: Z2 }),
      cone({ p: [Z39, Z475, side * Z08], s: SIZE_040504, r: [side * Z4, 0, -Z3], h: Z9 }),
    ]),
    cone({ p: [Z32, Z48, 0], s: [Z08, Z04, Z08], h: Z8 }),
    // feathered thighs, then long bare lower legs with ankle joint
    // and scale rows down the front
    ...both(side => [
      ellipsoidFine({ p: [Z02, -Z18, side * Z2], s: [Z28, Z34, Z26], h: Z9, f: Z2 }),
      limbFine({ p: [Z04, -Z35, side * Z18], s: [N75, Z28, N75], h: U13, f: 0 }),
      box({ p: [Z04, -Z28, side * Z18], s: [Z11, Z09, Z11], h: U115, f: 0 }),
      ...[-Z34, -Z4, -Z46].map(y =>
        box({ p: [N75, y, side * Z18], s: [Z03, N35, Z07], h: U118, f: 0 }),
      ),
      // only two toes per foot: one large inner toe with claw and
      // nail groove, one much smaller outer toe reaching z=+-.5
      box({ p: [Z12, -Z48, side * Z28], s: [Z34, Z04, Z24], h: U125, f: 0 }),
      box({ p: [Z2, -Z465, side * Z28], s: [Z16, Z03, Z16], h: U116, f: 0 }),
      box({ p: [Z08, -Z48, side * Z43], s: [Z26, Z04, Z14], h: U12, f: 0 }),
      cone({ p: [Z32, -Z475, side * Z28], s: SIZE_050705, r: ROT_TIP_X, h: Z7, f: 0 }),
      box({ p: [Z26, -Z46, side * Z28], s: [Z03, Z04, Z05], h: Z6, f: 0 }),
    ]),
  ]
}

function ovelha(): BufferGeometry[] {
  // Definitive model (round 91): smoother masses and secondary anatomy
  // inside the same envelope — wool locks y=.5 and z=+-.5, face x=.5,
  // rump/tail x=-.5 and feet y=-.5. A scalloped wool cloud swallowing
  // the body against a narrow dark face (domestic sheep read).
  return [
    ellipsoidFine({ p: POS_NEG101000, s: [Z68, Z58, Z78], f: Z35 }),
    ellipsoid({ p: [Z12, Z16, 0], s: [Z42, Z58, Z74], h: U102, f: Z4 }),
    ellipsoid({ p: POS_NEG03680, s: [Z28, Z52, Z72], h: Z98, f: Z35 }),
    ellipsoidLow({ p: POS_NEG081800, s: [Z62, Z34, Z68], h: Z94, f: Z3 }),
    // wool locks in alternating shade along the back and both flanks
    // with pendent tips, so the cloud reads as locks, not a barrel
    ...[-Z34, -Z14, Z06].map((x, i) =>
      ellipsoidLow({ p: [x, Z39, 0], s: [Z24, Z22, Z52], h: i % 2 ? Z92 : U108, f: Z55 }),
    ),
    ...XS_301206.flatMap(x =>
      both(side => [
        ellipsoidLow({ p: [x, Z2, side * 0.444], s: [Z2, Z24, Z12], h: U104, f: Z5 }),
        ellipsoidLow({ p: [x + Z04, -Z04, side * 0.444], s: [Z2, Z26, Z12], h: Z94, f: Z5 }),
      ]),
    ),
    // chest wool spilling forward under the neck, fringe at its hem
    box({ p: [Z24, -Z08, 0], s: [Z24, Z36, Z46], h: U102, f: Z5 }),
    ...fringe(Z3, -Z3, Z18, Z96),
    // short neck buried in wool, then the narrow dark face: ringed
    // pale eyes, muzzle/jaw/mouth line and nostrils at x=.5
    box({ p: [Z27, Z14, 0], s: [Z24, Z42, Z42], r: ROT_Z_NEG_25, h: Z98, f: Z8 }),
    ellipsoid({ p: [Z39, Z2, 0], s: [Z22, Z34, Z3], h: Z48 }),
    ellipsoidLow({ p: POS_360800, s: [Z18, Z2, Z24], h: Z54, f: Z85 }),
    ...eyeFine(Z44, Z25, Z14),
    ...herdMuzzle(Z1, Z2, Z42),
    // wool topknot in locks over the forehead, crown at y=.5
    ellipsoidLow({ p: POS_344000, s: [Z24, Z2, Z34], h: U11, f: Z6 }),
    ...both(side => [
      ellipsoidLow({ p: [Z28, Z43, side * Z12], s: SIZE_181420, h: Z96, f: Z6 }),
      cone({ p: [Z4, Z42, side * Z08], s: SIZE_071207, r: ROT_Z_NEG_40, h: U104, f: Z7 }),
    ]),
    // long drooping dark ears beside the face with pale inner face,
    // tips inside z=+-.5
    ...both(side => [
      ellipsoidLow({
        p: [Z29, Z2, side * Z3],
        s: [Z12, Z28, Z22],
        r: [side * Z5, 0, Z1],
        h: Z5,
      }),
      box({ p: [Z32, Z18, side * Z38], s: [Z06, Z16, Z1], r: rotX(side, Z5), h: Z78 }),
    ]),
    // short woolly tail in locks at the rear face
    box({ p: [-Z46, -Z1, 0], s: [Z08, Z38, Z24], h: Z96, f: Z9 }),
    ...strands(-Z47, -Z32, Z05, Z16, Z9, Z05),
    // thin dark legs under the wool cloud: knee/hock joints and
    // dewclaws over cloven hooves at y=-.5
    ...XS_22NEG34.flatMap(x =>
      both(side => [
        limbFine({ p: [x, -Z34, side * Z3], s: [Z09, Z32, Z09], h: Z48, f: 0 }),
        box({ p: [x + (x > 0 ? Z04 : -Z04), -Z32, side * Z3], s: [Z05, Z07, Z1], h: Z56, f: 0 }),
        box({ p: [x - Z06, -Z44, side * Z3], s: SIZE_458, h: Z4, f: 0 }),
      ]),
    ),
    ...hooves(Z22, -Z34, true, Z3),
  ]
}

function kudu(): BufferGeometry[] {
  // Definitive model (round 92): smoother masses and secondary anatomy
  // inside the same envelope — hump/horns y=.5, muzzle x=.5, rump/tail
  // x=-.5, ears/hooves z=+-.5 and feet y=-.5. Spiral horns and huge
  // ears over a narrow head (greater kudu read).
  return [
    ellipsoidFine({ p: POS_NEG100800, s: [Z68, Z52, Z54], f: Z35 }),
    ellipsoidFine({ p: [Z12, Z25, 0], s: [Z4, Z5, Z5], h: Z96, f: Z4 }),
    ellipsoidFine({ p: [-Z36, Z06, 0], s: [Z28, Z46, Z48], f: Z3 }),
    ellipsoidLow({ p: POS_NEG061400, s: [Z6, Z22, Z46], h: U108, f: Z3 }),
    // dorsal crest hair along the back, shoulder/hip muscles and pale
    // vertical flank stripes over the listras coat, faces at z=+-.5
    box({ p: [-Z08, Z32, 0], s: [Z58, Z1, Z26], r: ROT_Z_08, h: Z78, f: Z55 }),
    ...backRows(XS_30160212, Z38, Z7),
    ...muscles(Z18, -Z3, -Z04, Z4, SIZE_244416, Z14),
    ...flankStripes([Z1, -Z02, -Z14, -Z26], Z02, Z4, U132),
    // upright neck into the narrow head; throat fringe in strands
    box({ p: POS_271600, s: [Z2, Z48, Z36], r: ROT_Z_NEG_40, f: Z8 }),
    box({ p: [Z34, -Z04, 0], s: [Z1, Z28, Z12], h: Z58, f: Z9 }),
    ...fringe(Z34, -Z24, Z16, Z5),
    // narrow head: forehead slab, pale chevron between the eyes, pale
    // cheek patches, ringed eyes under brows, muzzle at x=.5
    ellipsoidFine({ p: [Z39, Z29, 0], s: [Z22, Z3, Z24] }),
    box({ p: [Z35, Z4, 0], s: [Z18, Z1, Z3], h: Z9 }),
    box({ p: [Z46, Z34, 0], s: [Z05, Z04, Z18], h: U135 }),
    ...both(side =>
      box({ p: [Z4, Z17, side * Z15], s: [Z12, Z14, Z06], h: U115 }),
    ),
    ...eyeFine(Z44, Z29, Z145),
    ...brow(Z43, Z345, Z15, Z07, Z8),
    ...herdMuzzle(Z17, Z22, Z82),
    // huge ears with pale inner face, tips inside z=+-.5
    ...herdEars(Z3, [Z2, Z14, Z22], Z45, U108, [Z1, Z08]),
    // three-segment spiral horns, deliberately oversized, with boss
    // and growth rings at the joints
    ...both(side => [
      box({ p: [Z31, Z37, side * Z13], s: [Z12, Z1, Z12], h: Z55 }),
      limb({
        p: [Z31, Z385, side * Z13],
        s: [Z11, Z2, Z11],
        r: [side * Z25, 0, Z3],
        h: Z62,
      }),
      cone({
        p: [Z24, Z43, side * Z2],
        s: [Z1, Z16, Z1],
        r: [side * Z65, 0, Z65],
        h: Z62,
      }),
      cone({
        p: [Z17, Z42, side * Z27],
        s: SIZE_061606,
        r: [side * Z2, 0, U115],
        h: Z62,
      }),
      box({ p: [Z27, Z42, side * Z17], s: [Z09, Z03, Z09], r: [side * Z4, 0, Z5], h: Z48 }),
      box({ p: [Z2, Z435, side * Z24], s: SIZE_7257, r: [side * Z4, 0, Z9], h: Z48 }),
    ]),
    // tail with a dark tuft at the rear face
    ...tailTuft(-Z12, Z72, Z45),
    // long slim definitive herd legs, pale lower-leg markings in two
    // bands and cloven hooves at y=-.5
    ...herdLegsFine(Z22, -Z34, -Z14, Z1),
    ...XS_22NEG34.flatMap(x =>
      both(side => [
        box({ p: [x, -Z34, side * Z42], s: [Z13, Z08, Z16], h: U125, f: 0 }),
        box({ p: [x, -Z2, side * Z42], s: [Z12, Z05, Z15], h: U118, f: 0 }),
      ]),
    ),
  ]
}

function ema(): BufferGeometry[] {
  // Definitive model (round 92): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, rear x=-.5,
  // wings/toes z=+-.5 and feet y=-.5. Shaggy drooping plumage and a
  // feathered S-neck, three toes — not the ostrich (greater rhea read).
  return [
    ellipsoidFine({ p: [-Z1, Z14, 0], s: [Z6, Z34, Z46], f: Z35 }),
    ellipsoidFine({ p: [Z16, Z12, 0], s: [Z3, Z34, Z38], h: Z97, f: Z5 }),
    ellipsoidFine({ p: [-Z36, Z14, 0], s: SIZE_263042, h: Z94, f: Z35 }),
    ellipsoidLow({ p: [-Z04, -Z02, 0], s: [Z48, Z14, Z38], h: U105, f: Z3 }),
    // shaggy scallops along the back in alternating shade
    ellipsoidLow({ p: [-Z08, Z3, 0], s: [Z54, Z12, Z34], h: Z95, f: Z55 }),
    ...backRows(VEC39_64, Z36, Z9),
    // tiny folded wings almost hidden in the shaggy flanks, layered
    // feathers hanging below them, outer faces at z=+-.5
    ...foldedWingsFine(-Z02, Z26, Z12, Z84),
    ...flankStrands(XS_32180410, -Z24, Z44, SIZE_111609, Z9),
    // no pale tail plume: only a small dark rear feather tuft
    box({ p: [-Z46, Z18, 0], s: [Z08, Z18, Z34], h: Z82, f: Z85 }),
    ...fringe(-Z44, Z04, Z14, Z78, Z15),
    // feather collar and breast rows where the neck leaves the body
    box({ p: POS_241200, s: [Z16, Z18, Z28], h: Z88, f: Z7 }),
    ...breastRows(Z26, Z02, Z34, Z92, Z3),
    // feathered S-neck in two segments, same coat shade as the body,
    // with feather rows down its front — against the ostrich bare neck
    limbFine({ p: [Z25, Z22, 0], s: [Z09, Z36, Z1], r: ROT_Z_NEG_25, h: Z95, f: Z9 }),
    limbFine({ p: [Z32, 0.362, 0], s: [N75, Z26, N85], r: ROT_Z_18, h: Z98, f: Z95 }),
    ...neckRows(Z33, Z2, -Z03, Z17, Z86, -Z15),
    // small head, crown at y=.5: flat upper/lower bill with mouth
    // line and nostrils at x=.5, ringed lateral eyes
    ellipsoidFine({ p: [Z38, Z455, 0], s: [Z2, Z09, Z16] }),
    ellipsoidLow({ p: [Z35, Z43, 0], s: [Z16, Z08, Z15], h: Z94 }),
    box({ p: [Z46, Z445, 0], s: [Z08, Z04, Z14], h: Z68 }),
    box({ p: [Z455, Z42, 0], s: [Z09, N25, Z12], h: Z78 }),
    box({ p: [Z47, 0.432, 0], s: [Z06, Z012, Z11], h: Z48 }),
    ...both(side => [
      box({ p: [Z44, Z455, side * N45], s: [N35, N18, N28], h: Z42 }),
      box({ p: [Z41, Z465, side * N75], s: [N45, N45, N35], h: U13 }),
      box({ p: [Z42, Z465, side * Z09], s: [N35, N35, N28], h: Z22 }),
    ]),
    cone({ p: [Z33, Z485, 0], s: [Z07, Z03, Z07], h: Z85 }),
    // feathered thighs, then bare lower legs with ankle joint and
    // scale rows down the front
    ...both(side => [
      ellipsoidFine({ p: [0, -Z12, side * Z17], s: [Z24, Z3, Z2], h: Z9, f: Z2 }),
      limbFine({ p: [Z02, -Z36, side * Z17], s: SIZE_6266, h: Z72, f: 0 }),
      box({ p: [Z02, -Z3, side * Z17], s: SIZE_100810, h: Z66, f: 0 }),
      ...[-Z37, -Z43].map(y =>
        box({ p: [N55, y, side * Z17], s: [N28, N32, N65], h: Z64, f: 0 }),
      ),
    ]),
    // three toes per foot, deliberately oversized, each with claw
    // and nail groove; outer toe reaching z=+-.5
    ...threeToes(Z72),
  ]
}

function cabra(): BufferGeometry[] {
  // Definitive model (round 92): smoother masses and secondary anatomy
  // inside the same envelope — horns/tail y=.5, face x=.5, rump x=-.5,
  // skirt/hooves z=+-.5 and feet y=-.5. Swept-back scimitar horns, a
  // long beard and an upright tail over a coarse-haired body — not
  // the sheep wool cloud (domestic goat read).
  return [
    ellipsoidFine({ p: [-Z08, Z16, 0], s: [Z62, Z52, Z32], f: Z35 }),
    ellipsoidFine({ p: [Z14, Z18, 0], s: [Z4, Z58, Z32], h: Z97, f: Z4 }),
    ellipsoidFine({ p: [-Z37, Z12, 0], s: [Z26, Z54, Z38], f: Z3 }),
    ellipsoidLow({ p: VEC39_49, s: [Z6, Z18, Z34], h: U106, f: Z3 }),
    // coarse dorsal hair ridge and shoulder/hip muscles
    box({ p: [-Z08, Z35, 0], s: [Z62, Z12, Z34], h: Z86, f: Z55 }),
    ...backRows(XS_32180410, Z42, Z78),
    ...muscles(Z18, -Z32, -Z04, Z4, SIZE_244416, Z14),
    // coarse flank skirt in hanging strands, outer faces at z=+-.5
    ...both(side =>
      ellipsoidLow({
        p: [-Z12, -Z08, side * Z46],
        s: [Z62, Z28, Z08],
        h: Z94,
        f: Z5,
      }),
    ),
    ...flankStrands(XS_34200608, -Z26, Z445, [Z11, Z18, Z08], Z88),
    // neck into the narrow face, cheek strands wrapping it
    box({ p: POS_271600, s: [Z22, Z44, Z38], r: ROT_Z_NEG_35, f: Z8 }),
    ...cheekStrands(Z3, Z08, Z2, Z86),
    // narrow face: forehead slab, horizontal-pupil eyes with pale
    // ring, muzzle/jaw/mouth line and nostrils at x=.5
    ellipsoidFine({ p: POS_393000, s: [Z22, Z32, Z26] }),
    box({ p: [Z35, Z38, 0], s: [Z18, Z1, Z36], h: Z9 }),
    ...both(side => [
      box({ p: [Z44, Z3, side * Z15], s: SIZE_5455, h: U13 }),
      box({ p: [Z45, Z3, side * 0.165], s: SIZE_42255, h: Z22 }),
    ]),
    ...brow(Z43, Z35, Z15, Z07, Z82),
    ...herdMuzzle(Z18, Z22, Z84),
    // long beard under the chin in separate strands — oversized
    box({ p: [Z42, 0, 0], s: [Z08, Z3, Z1], h: Z52, f: Z9 }),
    ...fringe(Z42, -Z2, Z18, Z46),
    // horizontal ears with pale inner face, tips inside z=+-.5
    ...both(side => [
      ellipsoidLow({
        p: [Z3, Z28, side * Z35],
        s: SIZE_200830,
        h: Z92,
      }),
      box({ p: [Z32, Z28, side * Z44], s: [Z1, N45, Z1], h: U122 }),
    ]),
    // three-segment horns sweeping back in a scimitar, with boss and
    // growth rings at the joints, tips inside y=.5
    ...both(side => [
      box({ p: [Z33, Z38, side * Z12], s: [Z11, Z09, Z11], h: Z55 }),
      cone({
        p: [Z32, Z4, side * Z12],
        s: [Z11, Z2, Z11],
        r: ROT_Z_55,
        h: Z62,
      }),
      cone({
        p: [Z22, Z43, side * Z14],
        s: [Z09, Z18, Z09],
        r: [0, 0, 1.0],
        h: Z62,
      }),
      cone({
        p: [Z13, Z41, side * Z15],
        s: SIZE_7167,
        r: [0, 0, U135],
        h: Z62,
      }),
      box({ p: [Z27, Z44, side * Z13], s: [Z08, N28, Z08], r: [0, 0, Z8], h: Z48 }),
      box({ p: [Z18, Z44, side * Z145], s: [N65, 0.024, N65], r: [0, 0, U115], h: Z48 }),
    ]),
    // short upright tail in strands at the rear face, tip y=.5
    box({ p: [-Z45, Z28, 0], s: [Z08, Z4, Z12], h: Z78, f: Z9 }),
    ellipsoidLow({ p: [-Z45, Z42, 0], s: [Z1, Z16, Z14], h: Z7 }),
    ...strands(-Z47, Z36, Z04, Z2, Z62, Z04),
    // slim definitive herd legs with joints, dewclaws and cloven
    // hooves at y=-.5
    ...herdLegsFine(Z22, -Z34, -Z16, Z11),
  ]
}

function pelicano(): BufferGeometry[] {
  // Definitive model (round 93): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Huge bill with a hanging pouch
  // over a heavy body, neck tucked in an S (large pelican read).
  return [
    ellipsoidFine({ p: POS_NEG140200, s: [Z68, Z52, Z72], f: Z35 }),
    ellipsoidFine({ p: [Z12, -Z02, 0], s: [Z4, Z5, Z62], h: U105, f: Z45 }),
    ellipsoid({ p: [-Z08, -Z22, 0], s: [Z58, Z28, Z6], h: U11, f: Z3 }),
    ellipsoidLow({ p: POS_NEG361000, s: [Z28, Z36, Z58], h: Z96, f: Z35 }),
    // long folded wings in covert/panel/primary layers, darker than
    // the pale body with a pale bar, primary tips over the tail base
    ...foldedWingsFine(Z02, Z34, Z16, Z78, U125),
    ...flankStrands(XS_34200608, -Z22, Z44, VEC39_38, Z68),
    ...backRows(XS_30160212, Z29, Z9),
    // short squared tail in layered feathers with pale undertail coverts
    ...squaredTail(-0.364, Z12, Z85, Z18),
    // breast feather rows where the tucked neck leaves the body
    ...breastRows(Z27, -Z08, Z36, U112, Z25),
    // thick neck tucked back in an S in two smoother segments, with
    // feather-scale rows down its front
    limbFine({ p: POS_201400, s: [Z18, Z42, Z24], r: ROT_Z_NEG_30, f: Z85 }),
    limbFine({ p: [Z27, Z33, 0], s: [Z15, Z26, Z2], r: ROT_Z_25, f: Z95 }),
    ...neckRows(Z3, Z08, -Z02, Z17, U11, -Z25),
    // head carried over the breast, crown at y=.5: shaggy crest,
    // ringed eyes under brows and bare lore running into the bill
    ellipsoidFine({ p: [Z3, Z42, 0], s: [Z26, Z16, Z24] }),
    ellipsoidLow({ p: [Z25, Z38, 0], s: [Z2, Z14, Z2], h: U104 }),
    cone({ p: [Z19, Z47, 0], s: [Z12, Z06, Z14], r: ROT_Z_50, h: Z92 }),
    ...eyeFine(Z36, Z44, Z105),
    ...brow(Z35, Z475, Z105, Z06, Z95),
    ...both(side =>
      box({ p: [Z4, Z43, side * Z09], s: [Z08, Z05, Z04], h: U13 }),
    ),
    // the enormous bill: straight upper mandible with culmen ridge,
    // nostril grooves and a hooked nail at the tip, x=.5
    box({ p: [Z42, Z4, 0], s: [Z16, N55, Z12], h: Z62 }),
    box({ p: [Z42, 0.432, 0], s: [Z15, Z02, Z05], h: Z78 }),
    ...both(side =>
      box({ p: [Z43, Z415, side * N45], s: [Z12, Z014, N25], h: Z45 }),
    ),
    cone({ p: [Z475, Z365, 0], s: SIZE_050908, r: ROT_TIP_DOWN, h: Z55 }),
    box({ p: [Z485, Z405, 0], s: [Z03, Z04, Z09], h: Z48 }),
    // thin lower-mandible rails framing the pouch, mouth line above it
    ...both(side => [
      box({ p: [Z4, Z345, side * N75], s: [Z2, N28, Z03], h: Z75 }),
      box({ p: [Z42, 0.372, side * Z07], s: [Z16, Z012, Z02], h: Z5 }),
    ]),
    // the hanging pouch itself, deliberately oversized and pale, with
    // fold rows wrapping it and a throat mass below
    ellipsoid({ p: POS_362200, s: [Z28, Z32, Z2], h: U118 }),
    ellipsoidLow({ p: [Z3, Z09, 0], s: [Z2, Z18, Z17], h: U112, f: Z95 }),
    ...[Z28, Z2, Z12].map(y =>
      box({ p: [Z38, y, 0], s: [Z16, N25, Z19], r: ROT_Z_NEG_15, h: U102, f: Z95 }),
    ),
    // feathered thighs, then short legs and totipalmate webbed feet
    // with all four toes joined, outer edge z=+-.5, feet y=-.5
    ...both(side =>
      ellipsoidLow({ p: [Z02, -Z3, side * Z2], s: [Z26, Z26, Z26], h: Z95, f: Z2 }),
    ),
    ...webbedFeet(Z02, Z08, Z72, Z64, 4),
  ]
}

function grou(): BufferGeometry[] {
  // Definitive model (round 93): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, bustle x=-.5,
  // wings/toes z=+-.5 and feet y=-.5. Tall straight neck with a dagger
  // bill and a drooping bustle of tertial plumes (large crane read).
  return [
    ...waderBody(Z88, Z58, Z8, Z95, U11, Z05, U106),
    // the bustle: drooping tertial plume masses and separate plume
    // cones hanging behind and below the rear, tips inside x=-.5
    ellipsoidLow({ p: [-Z39, Z02, 0], s: [Z2, Z48, Z5], h: Z72, f: Z9 }),
    ...[-Z16, -Z08, 0, Z08, Z16].map(z =>
      cone({ p: [-Z45, -Z16, z], s: [Z1, Z56, Z12], r: ROT_TIP_DOWN, h: Z66, f: Z95 }),
    ),
    ...fringe(-Z42, -Z34, Z14, Z6, Z1),
    // long straight neck, dark against the grey body, with
    // feather-scale rows down its front — not the heron S-neck
    limbFine({ p: [Z26, Z26, 0], s: [Z09, Z46, Z12], r: ROT_Z_NEG_06, h: Z55, f: Z9 }),
    ...neckRows(Z3, Z14, -Z01, Z1, Z72, -Z06),
    // small head, crown at y=.5: red crown patch and pale cheeks
    // through shade, ringed eyes and a dark lore into the bill
    ellipsoidFine({ p: [Z34, Z45, 0], s: [Z2, Z1, Z16], h: Z62 }),
    ellipsoidLow({ p: [Z31, Z425, 0], s: [Z16, Z08, Z15], h: Z7 }),
    box({ p: [Z32, Z49, 0], s: [Z14, Z02, Z11], h: U145 }),
    ...both(side => [
      box({ p: [Z32, Z45, side * N75], s: [Z12, Z05, Z03], h: U13 }),
      box({ p: [Z4, Z455, side * Z06], s: SIZE_050303, h: Z35 }),
    ]),
    ...eyeFine(Z38, Z46, Z07),
    // dagger bill: upper/lower mandibles with culmen ridge, nostril
    // grooves and mouth line, tip reaching x=.5
    cone({ p: [Z44, Z445, 0], s: SIZE_071207, r: ROT_TIP_X_05, h: Z48 }),
    cone({ p: [Z435, Z42, 0], s: [N45, Z11, Z05], r: [0, 0, -Q + Z02], h: Z6 }),
    box({ p: [Z435, 0.433, 0], s: [Z12, Z013, N45], h: Z4 }),
    box({ p: [Z435, 0.462, 0], s: [Z09, N18, Z03], r: ROT_Z_NEG_08, h: Z7 }),
    ...both(side =>
      box({ p: [Z43, Z452, side * N32], s: [Z07, Z013, N18], h: Z35 }),
    ),
    // feathered thighs, very long bare legs with a marked ankle joint
    // and scale rings down the front
    ...both(side => [
      ellipsoidLow({ p: [0, -Z1, side * Z2], s: [Z27, Z26, Z26], h: Z92, f: Z2 }),
      limbFine({ p: [Z01, -Z3, side * Z17], s: VEC39_39, h: Z6, f: 0 }),
      box({ p: [Z01, -Z34, side * Z17], s: SIZE_090709, h: Z52, f: 0 }),
      ...VEC39_40.map(y =>
        box({ p: [N35, y, side * Z17], s: SIZE_3365, h: Z52, f: 0 }),
      ),
      // small back toe behind the three forward toes
      box({ p: [-Z08, -Z48, side * Z19], s: [Z14, Z04, Z09], h: Z6, f: 0 }),
      cone({ p: [-Z17, -Z475, side * Z19], s: SIZE_03507035, r: ROT_TIP_NEG_X, h: Z45, f: 0 }),
    ]),
    ...threeToes(Z6, Z45),
  ]
}

function casuar(): BufferGeometry[] {
  // Definitive model (round 93): smoother masses and secondary anatomy
  // inside the same envelope — casque y=.5, bill x=.5, rear x=-.5,
  // flanks/toes z=+-.5 and feet y=-.5. Tall casque over a bare neck
  // with wattles, hair-like black body, no tail (southern cassowary).
  return [
    ellipsoidFine({ p: [-Z1, -Z14, 0], s: [Z78, Z56, 1.0], f: Z35 }),
    ellipsoidFine({ p: [Z14, -Z18, 0], s: [Z4, Z5, Z96], h: Z97, f: Z45 }),
    ellipsoid({ p: [-Z36, -Z14, 0], s: [Z28, Z52, Z98], h: Z95, f: Z3 }),
    ellipsoidLow({ p: [-Z06, -Z38, 0], s: [Z68, Z24, Z98], h: Z9, f: Z3 }),
    // hair-like feather rows along the back and a shaggy skirt of
    // strands wrapping both flanks to z=+-.5
    ...backRows(XS_34200608, Z16, Z82),
    ...flankBand(-Z1, -Z2, Z7, Z3, Z92),
    ...flankStrands([-Z36, -Z22, -Z08, Z06], -Z28, Z44, [Z11, Z18, Z08], Z84),
    ...flankStrands(XS_30160212, Z02, Z44, SIZE_101607, Z9),
    // rear feather mass at the back face — no visible tail
    box({ p: [-Z47, -Z02, 0], s: [Z06, Z34, Z6], h: Z9, f: Z4 }),
    ...fringe(-Z455, -Z14, Z16, Z8),
    // tiny vestigial wings almost hidden in the flanks, with bare
    // quill spines sticking out of them
    ...both(side => [
      box({ p: [-Z18, Z04, side * Z46], s: [Z36, Z16, Z07], h: Z8, f: Z65 }),
      ...[-Z28, -Z18, -Z08].map(x =>
        cone({
          p: [x, Z02, side * Z44],
          s: SIZE_03103,
          r: [side * U12, 0, Z3],
          h: Z55,
          f: Z8,
        }),
      ),
    ]),
    // feather collar and breast rows where the bare neck leaves the body
    box({ p: [Z24, Z08, 0], s: [Z16, Z2, Z3], h: Z88, f: Z7 }),
    ...breastRows(Z27, -Z04, Z34, Z95, Z3),
    // bare neck, bright against the black body through shade, with
    // skin-fold rings and two hanging wattles under the throat
    limbFine({ p: [Z27, Z18, 0], s: [Z13, Z48, Z16], r: [0, 0, -Z22], h: U185, f: Z9 }),
    ...TRIO.map(i =>
      box({
        p: [Z22 + i * N35, Z12 + i * Z1, 0],
        s: [Z15, N25, Z19],
        r: ROT_Z_NEG_25,
        h: U16,
        f: Z92,
      }),
    ),
    ...both(side => [
      ellipsoidLow({ p: [Z3, Z17, side * Z09], s: [Z09, Z26, Z07], h: 2.05, f: Z95 }),
      cone({ p: [Z3, Z02, side * Z09], s: [Z06, Z1, Z05], r: ROT_TIP_DOWN, h: U19, f: Z95 }),
    ]),
    // head with bare cheek patches and ringed eyes under brows
    ellipsoidFine({ p: POS_364100, s: [Z22, Z14, Z18], h: U165 }),
    ellipsoidLow({ p: [Z32, Z38, 0], s: [Z16, Z1, Z16], h: U15 }),
    ...both(side =>
      box({ p: [Z37, Z4, side * N85], s: [Z1, Z07, Z03], h: U195 }),
    ),
    ...eyeFine(Z41, Z43, Z08),
    ...brow(Z4, Z465, Z08, N55, U13),
    // the tall casque: a thin finned helmet with ridge rows carrying
    // the crown to y=.5, deliberately oversized
    cone({ p: [Z34, Z45, 0], s: [Z2, Z1, Z08], h: U14 }),
    box({ p: [Z33, Z455, 0], s: [Z18, Z09, N55], h: U13 }),
    box({ p: [Z31, 0.468, 0], s: [Z12, Z03, N45], r: ROT_Z_25, h: Z92 }),
    ...[Z27, Z33, Z39].map(x =>
      box({ p: [x, Z47, 0], s: [N35, Z05, Z06], r: ROT_Z_20, h: Z85 }),
    ),
    // short stout bill: upper/lower mandibles with nostril grooves
    // and mouth line, tip reaching x=.5
    cone({ p: [Z455, Z395, 0], s: SIZE_070907, r: [0, 0, -Q - Z15], h: Z52 }),
    cone({ p: [Z45, Z365, 0], s: SIZE_5855, r: ROT_TIP_X_05, h: Z62 }),
    box({ p: [Z45, 0.382, 0], s: [Z1, Z013, Z05], h: Z42 }),
    ...both(side =>
      box({ p: [Z44, Z41, side * N32], s: [Z06, Z015, Z02], h: Z38 }),
    ),
    // powerful feathered thighs and bare lower legs with a marked
    // ankle joint and scale rows down the front
    ...both(side => [
      ellipsoid({ p: [0, -Z28, side * Z3], s: [Z34, Z3, Z4], h: Z92, f: Z2 }),
      limbFine({ p: [Z02, -Z38, side * Z18], s: [Z11, Z24, Z11], h: Z7, f: 0 }),
      box({ p: [Z02, -Z33, side * Z18], s: [Z11, Z08, Z11], h: Z62, f: 0 }),
      ...[-Z4, -Z45].map(y =>
        box({ p: [Z06, y, side * Z18], s: [N32, 0.034, N75], h: Z64, f: 0 }),
      ),
    ]),
    // three toes, the inner one carrying the oversized dagger claw
    ...threeToes(Z7, Z45, Z16),
  ]
}

function leao(): BufferGeometry[] {
  // Definitive model (round 94): smoother masses and secondary anatomy
  // inside the same envelope — mane y=.5/z=+-.5, muzzle x=.5, tail
  // tuft x=-.5, paws y=-.5. Tawny lion (dorso coat) under a huge dark
  // layered mane framing the face, square muzzle, pale chin and a
  // long thin tail with a dark tuft — not the striped tiger. One
  // silhouette for the group, not a sex claim.
  return [
    ...catBody(Z54, U118, Z02, Z14),
    // the mane: dark mass carrying the top and outer faces, side
    // panels to z=+-.5, strand layers and a hanging chest fringe
    ellipsoid({ p: POS_24140, s: [Z44, Z7, 1.0], h: Z42, f: Z85 }),
    ...both(side =>
      ellipsoidLow({ p: [Z22, Z1, side * Z43], s: [Z36, Z72, Z14], h: Z38, f: Z9 }),
    ),
    ...cheekStrands(Z38, Z06, Z4, Z44),
    ...fringe(Z27, -Z2, Z3, Z4, Z15),
    // face inside the mane: forehead, ringed eyes, ears peeking out
    ellipsoid({ p: [Z36, Z26, 0], s: [Z26, Z4, Z36] }),
    box({ p: [Z37, Z39, 0], s: [Z18, Z08, Z34], r: ROT_Z_10, h: U105 }),
    ...eyeFine(Z44, Z33, Z15),
    ...both(side =>
      ellipsoidLow({ p: [Z33, Z415, side * Z27], s: [Z14, Z17, Z13], h: Z58 }),
    ),
    ...muzzleFine(Z3, U118, -Z02),
    // long thin tail hanging behind, dark tuft at the rear face
    ...tailTuft(Z02, Z92, Z4),
    // thick column legs, huge paws, toe rows, short claws
    ...pawsFine(Z2, -Z3, Z2, CLAWS_0505),
  ]
}

function tigre(): BufferGeometry[] {
  // Definitive model (round 94): smoother masses and secondary anatomy
  // inside the same envelope — ears y=.5, muzzle x=.5, tail x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Long muscular tiger (listras
  // coat) with pale cheek ruffs in strands instead of a mane, broad
  // head, whisker pads and a thick ringed tail — not the lion.
  return [
    ...catBody(Z66, U126, -Z08, Z3),
    // thick neck into the broad head, pale cheek ruffs framing it
    box({ p: [Z23, Z04, 0], s: [Z19, Z36, Z64], r: ROT_Z_NEG_25, f: Z8 }),
    ...both(side =>
      ellipsoidLow({ p: [Z3, 0.0, side * Z31], s: [Z18, Z38, Z16], h: U132, f: Z85 }),
    ),
    ellipsoidFine({ p: [Z36, Z18, 0], s: [Z25, Z32, Z54] }),
    box({ p: [Z37, Z32, 0], s: SIZE_160732, r: ROT_Z_10, h: U105 }),
    ...eyeFine(Z45, Z2, Z2),
    ...smallEars(Z34, Z415, Z16, Z62, U135),
    ...muzzleFine(Z24, U122, -Z1),
    // long thin tail hanging behind in segments, dark rings, pale strands
    box({ p: [-Z44, Z14, Z04], s: [Z08, Z36, Z09], h: Z96 }),
    box({ p: [-Z455, -Z16, Z04], s: [Z07, Z32, Z08] }),
    box({ p: [-Z45, -Z4, Z04], s: [Z07, Z2, Z08], h: Z92 }),
    ...[-Z04, -Z28].map(y =>
      box({ p: [-Z45, y, Z06], s: [Z09, Z05, Z11], h: Z45 }),
    ),
    ...strands(-Z46, -Z42, Z07, Z12, U125, Z04),
    // muscular column legs, huge paws, toe rows, short claws
    ...pawsFine(Z2, -Z3, Z2, [Z06, Z06]),
  ]
}

function ursoPardo(): BufferGeometry[] {
  // Definitive model (round 94): smoother masses and secondary anatomy
  // inside the same envelope — shoulder hump y=.5, muzzle x=.5, rump
  // x=-.5, feet y=-.5 and outer faces z=+-.5. Massive brown bear with
  // a muscular shoulder hump above a lower rump, grizzled guard-hair
  // rows, dished face with a pale muzzle, small round ears, almost no
  // tail and plantigrade feet with long front digging claws — not the
  // straight-backed urso-negro.
  return [
    ellipsoidFine({ p: [-Z14, -Z08, 0], s: [Z66, Z5, Z94], f: Z35 }),
    ellipsoid({ p: [-Z36, -Z18, 0], s: [Z28, Z38, Z8], h: Z96, f: Z3 }),
    ellipsoid({ p: [-Z06, -Z2, 0], s: [Z58, Z26, Z8], h: Z9, f: Z3 }),
    // the shoulder hump, highest point of the body, sloping to the rump
    ellipsoidFine({ p: [Z17, Z31, 0], s: [Z34, Z38, Z8], h: U106, f: Z45 }),
    ellipsoidLow({ p: [-Z02, Z3, 0], s: [Z42, Z2, Z58], r: ROT_Z_18, h: U11, f: Z5 }),
    // grizzled guard-hair rows over the hump and sloping back
    ...[-Z34, -Z18, -Z02, Z14].map((x, i) =>
      box({ p: [x, Z32 + i * N45, 0], s: SIZE_8422, r: ROT_Z_12, h: U122, f: Z6 }),
    ),
    ...flankBand(-Z1, -Z16, Z62, Z36, Z88),
    ...flankStrands(XS_NEG281008, -Z28, Z44, [Z07, Z18, Z08], Z8),
    ...muscles(Z19, -Z3, -Z12, Z38, SIZE_243620, Z1, Z04),
    // neck fold into the broad head, dished profile to the pale muzzle
    box({ p: POS_251600, s: [Z09, Z42, Z58], r: ROT_Z_20, h: Z88, f: Z8 }),
    ellipsoidFine({ p: [Z35, Z07, 0], s: [Z28, Z36, Z46] }),
    box({ p: [Z33, Z27, 0], s: [Z19, Z08, Z32], r: ROT_Z_12, h: U104 }),
    ...brow(Z42, Z24, Z13, Z09, U114),
    ...eyeFine(Z43, Z19, Z14),
    ...smallEars(Z3, Z26, Z18, Z72, U13),
    // pale muzzle: upper/lower jaw, chin, nose, nostrils, mouth line
    box({ p: [Z44, Z06, 0], s: [Z12, Z2, Z3], h: U134 }),
    box({ p: [Z43, -Z06, 0], s: [Z12, Z1, Z26], h: U12 }),
    box({ p: [Z45, -Z13, 0], s: SIZE_080518, h: U13 }),
    box({ p: POS_485130, s: [Z03, Z08, Z15], h: Z3 }),
    box({ p: [Z46, -0.005, 0], s: [Z08, N16, Z22], h: Z52 }),
    ...both(side =>
      box({ p: [Z49, Z13, side * N45], s: [Z02, Z04, N45], h: Z16 }),
    ),
    // very short tail hidden in the rump at the rear face
    ellipsoidLow({ p: [-Z44, Z1, 0], s: [Z12, Z18, Z2], h: Z86, f: Z8 }),
    // column legs, plantigrade feet, long front digging claws
    ...bearLegs(Z14, Z09, Z78, Z05),
  ]
}

function orix(): BufferGeometry[] {
  // Definitive model (round 96): smoother masses and secondary anatomy
  // inside the same envelope — horn tips y=.5, muzzle x=.5, tail x=-.5,
  // ears/hooves z=+-.5 and feet y=-.5. Near-vertical rapier horns and
  // a dark face mask over a pale robust body (gemsbok read). One
  // silhouette for the group, not a sex claim.
  return [
    ellipsoidFine({ p: POS_NEG10N02, s: [Z68, Z38, Z92], f: Z35 }),
    ellipsoidFine({ p: POS_121000, s: [Z4, Z42, Z86], h: Z98, f: Z42 }),
    ellipsoidFine({ p: [-Z36, -Z06, 0], s: [Z28, Z38, Z84], h: U108, f: Z3 }),
    ellipsoidLow({ p: POS_NEG061400, s: [Z6, Z2, Z7], h: U118, f: Z3 }),
    // dorsal hair rows, shoulder/hip muscles and the dark flank band
    // wrapping both flanks to z=+-.5, pale rows below it
    ...backRows(XS_NEG2814012, Z2, Z94),
    ...muscles(Z18, -Z3, -Z04, Z4, [Z26, Z44, Z18], Z14),
    ...flankBand(-Z08, -Z04, Z52, Z11, Z46),
    ...flankStrands(XS_NEG241004, -Z16, Z42, SIZE_101210, U116),
    // thick upright neck with a short dark mane along its back and
    // hair rows down its front, into the long pale face
    box({ p: POS_28120, s: [Z22, Z42, Z48], r: ROT_Z_NEG_25, f: Z8 }),
    box({ p: [Z2, Z24, 0], s: [Z07, Z34, Z1], r: ROT_Z_NEG_34, h: Z5, f: Z85 }),
    ...neckRows(Z32, Z02, -N35, Z22, U11, -Z34),
    // long face: forehead slab, segmented dark mask (forehead stripe,
    // eye patches, muzzle band) over pale cheeks, ringed eyes under
    // dark brows, muzzle at x=.5
    ellipsoidFine({ p: POS_4120, s: [Z2, Z26, Z56], h: U108 }),
    box({ p: [Z35, Z31, 0], s: [Z18, Z09, Z56], h: Z98 }),
    box({ p: [Z44, Z24, 0], s: [Z07, Z2, Z1], h: Z3 }),
    ...both(side => [
      box({ p: [Z43, Z2, side * Z145], s: [Z06, Z18, Z05], r: ROT_Z_15, h: Z3 }),
      box({ p: [Z4, Z12, side * Z145], s: [Z1, Z1, Z05], h: U124 }),
    ]),
    ...eyeFine(Z44, Z27, Z14),
    ...brow(Z43, Z325, Z145, Z07, Z42),
    ...herdMuzzle(Z12, Z22, Z48),
    // broad ears with pale inner face, tips inside z=+-.5
    ...herdEars(Z24, [Z19, Z11, Z22], Z4, 1.0, [Z095, Z07]),
    // rapier horns, deliberately oversized and near-vertical, with
    // boss and growth rings, tips at y=.5
    ...both(side => [
      box({ p: [Z31, Z35, side * Z06], s: [Z1, Z08, Z08], h: Z52 }),
      limb({
        p: [Z3, Z385, side * Z06],
        s: [Z06, Z21, Z06],
        r: [side * Z08, 0, Z12],
        h: Z5,
      }),
      cone({
        p: [0.283, Z455, side * N65],
        s: SIZE_040904,
        r: [side * Z08, 0, Z12],
        h: Z5,
      }),
      box({ p: [Z31, Z385, side * Z06], s: [Z07, Z03, Z09], r: ROT_Z_12, h: Z36 }),
      box({ p: [0.298, Z43, side * 0.062], s: [Z06, N28, Z08], r: ROT_Z_12, h: Z36 }),
    ]),
    // long tail with a dark tuft at the rear face
    ...tailTuft(-Z08, Z88, Z36),
    // slim definitive herd legs, dark stockings and upper front-leg
    // patches, cloven hooves at y=-.5
    ...herdLegsFine(Z22, -Z34, -Z14, Z14),
    ...legBands(-Z33, Z15, Z42),
    ...both(side =>
      box({ p: [Z22, -Z17, side * Z42], s: [Z13, Z13, Z16], h: Z46, f: 0 }),
    ),
  ]
}

function ibex(): BufferGeometry[] {
  // Definitive model (round 96): smoother masses and secondary anatomy
  // inside the same envelope — horns y=.5, face x=.5, tail x=-.5,
  // skirt/hooves z=+-.5 and feet y=-.5. Huge ridged scimitar horns
  // over a stocky mountain-goat body with a short beard — not the
  // domestic cabra (long beard, upright tail). One silhouette for
  // the group, not a sex claim.
  return [
    ellipsoidFine({ p: [-Z04, Z08, 0], s: [Z56, Z52, Z54], f: Z35 }),
    ellipsoidFine({ p: [Z16, Z14, 0], s: [Z36, Z48, Z52], h: Z97, f: Z42 }),
    ellipsoidFine({ p: [-Z4, Z18, 0], s: [Z2, Z4, Z52], f: Z3 }),
    ellipsoidLow({ p: POS_NEG006NEG0020, s: [Z58, Z12, Z48], h: U11, f: Z3 }),
    // coarse dorsal hair ridge and shoulder/hip muscles
    box({ p: [-Z08, Z38, 0], s: [Z48, Z12, Z4], h: Z84, f: Z55 }),
    ...backRows(XS_32180410, Z34, Z74),
    ...muscles(Z18, -Z32, -Z1, Z42, [Z26, Z46, Z16], Z14),
    // coarse flank skirt in hanging strands, outer faces at z=+-.5
    ...both(side =>
      ellipsoidLow({
        p: [-Z12, -Z1, side * Z42],
        s: [Z6, Z3, Z08],
        h: Z92,
        f: Z5,
      }),
    ),
    ...flankStrands(XS_34200608, -Z35, Z445, [Z11, Z17, Z08], Z84),
    // short thick neck into the narrow face, cheek strands wrapping it
    box({ p: [Z27, Z08, 0], s: [Z28, Z46, Z4], r: [0, 0, -Z36], f: Z8 }),
    ...cheekStrands(Z3, -Z04, Z27, Z84),
    // narrow face: forehead slab, horizontal-pupil eyes with pale
    // ring, muzzle/jaw/mouth line and nostrils at x=.5
    ellipsoidFine({ p: [Z39, Z18, 0], s: [Z22, Z32, Z46] }),
    box({ p: [Z35, Z29, 0], s: [Z18, Z1, Z5], h: Z9 }),
    ...both(side => [
      box({ p: [Z44, Z18, side * Z21], s: SIZE_5455, h: U13 }),
      box({ p: [Z45, Z18, side * Z225], s: SIZE_42255, h: Z22 }),
    ]),
    ...brow(Z43, Z23, Z21, Z07, Z8),
    ...herdMuzzle(Z15, Z22, Z8),
    // short beard under the chin in separate strands
    box({ p: [Z42, -Z1, 0], s: [Z07, Z18, Z12], h: Z5, f: Z9 }),
    ...fringe(Z42, -Z23, Z12, Z46),
    // small ears with pale inner face, tips inside z=+-.5
    ...herdEars(Z25, [Z17, Z09, Z22], Z35, Z94, [N85, Z06]),
    // three-segment scimitar horns, deliberately oversized and
    // thicker than the cabra's, with boss and transverse ridges
    // across the curve, tips inside y=.5
    ...both(side => [
      box({ p: [Z32, Z3, side * Z18], s: [Z15, Z12, Z15], h: Z54 }),
      cone({
        p: [Z3, Z38, side * Z18],
        s: [Z18, Z24, Z18],
        r: ROT_Z_55,
        h: Z54,
      }),
      cone({
        p: [Z18, 0.446, side * Z19],
        s: [Z14, Z2, Z14],
        r: ROT_Z_105,
        h: Z54,
      }),
      cone({
        p: [Z03, Z41, side * Z2],
        s: [Z11, Z18, Z11],
        r: [0, 0, U145],
        h: Z54,
      }),
      box({ p: [Z28, Z425, side * Z18], s: [Z06, 0.034, Z2], r: ROT_Z_55, h: Z36 }),
      box({ p: [Z19, Z466, side * Z19], s: [N55, N32, Z18], r: ROT_Z_105, h: Z36 }),
      box({ p: [Z1, Z445, side * 0.195], s: [Z05, Z03, Z16], r: [0, 0, U13], h: Z36 }),
      box({ p: [Z02, Z42, side * Z2], s: [N45, N28, Z14], r: [0, 0, U145], h: Z36 }),
    ]),
    // short dark tail hanging at the rear face, in strands
    box({ p: [-Z46, Z02, 0], s: [Z08, Z34, Z16], h: Z66, f: Z9 }),
    ellipsoidLow({ p: [-Z45, -Z08, 0], s: [Z1, Z14, Z13], h: Z55, f: Z9 }),
    ...strands(-Z48, -Z16, Z04, Z12, Z5, Z04),
    // strong definitive herd legs, dark lower legs and cloven
    // hooves at y=-.5
    ...herdLegsFine(Z22, -Z34, -Z24, Z19),
    ...legBands(-Z35, Z13, Z5),
  ]
}

function flamingo(): BufferGeometry[] {
  // Definitive model (round 95): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bent bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. S-neck ending in a sharply bent
  // bill over stilt legs with a reversed-looking ankle joint.
  return [
    ...waderBody(Z92, Z42, Z86, U102, U116, Z08, Z72),
    // dark flight feathers at the rear of each folded wing
    ...both(side => [
      box({ p: [-Z34, Z12, side * Z4], s: [Z24, Z12, Z2], r: ROT_Z_10, h: Z34, f: Z7 }),
      box({ p: [-Z43, Z1, side * Z4], s: [Z14, Z1, Z2], h: Z28, f: Z8 }),
    ]),
    // short squared tail in layered feathers, pale undertail coverts
    ...squaredTail(-0.364, Z2, Z9, Z18),
    // the S-neck in three tapered segments with feather-scale rows
    // along its front — deeper than the stork's shallow S
    limbFine({ p: [Z24, Z26, 0], s: [Z09, Z32, Z1], r: ROT_Z_NEG_30, f: Z88 }),
    limbFine({ p: [Z26, Z38, 0], s: [Z08, Z2, Z09], r: ROT_Z_35, f: Z92 }),
    limb({ p: [Z31, Z405, 0], s: [Z09, Z16, Z11], r: ROT_Z_NEG_55, f: Z95 }),
    ...[[Z27, Z14], [Z28, Z26], [Z24, Z36], [Z29, Z44]].map(([x, y]) =>
      box({ p: [x, y, 0], s: [N35, Z07, Z14], r: ROT_Z_NEG_25, h: U114, f: Z88 }),
    ),
    // small head, crown at y=.5: pale lore, ringed eyes
    ellipsoid({ p: [Z36, Z465, 0], s: [Z2, Z07, Z15] }),
    ellipsoidLow({ p: [Z33, Z44, 0], s: SIZE_160614, h: Z94 }),
    ...both(side =>
      box({ p: [Z41, Z465, side * N65], s: SIZE_050303, h: U13 }),
    ),
    ...eyeFine(Z39, Z47, N65),
    // the bent bill: pale deep base forward with nostril groove and
    // mouth line, then the dark tip sharply down to x=.5
    box({ p: [0.436, Z455, 0], s: [Z12, Z06, Z09], r: ROT_Z_NEG_15, h: U118 }),
    box({ p: [Z435, Z425, 0], s: [Z11, N35, Z08], r: ROT_Z_NEG_20, h: U108 }),
    box({ p: [0.444, Z44, 0], s: [Z11, Z013, Z05], r: ROT_Z_NEG_18, h: Z55 }),
    ...both(side =>
      box({ p: [Z44, Z465, side * Z04], s: [Z08, Z013, N18], r: ROT_Z_NEG_15, h: Z6 }),
    ),
    cone({ p: [Z455, Z38, 0], s: [N55, Z13, N65], r: [0, 0, 2 * Q - Z25], h: Z3 }),
    box({ p: [Z465, Z42, 0], s: [Z05, Z05, Z07], h: Z42 }),
    // stilt legs with webbed three-toed feet
    ...stiltLegs(Z95, Z72, Z78),
  ]
}


function impala(): BufferGeometry[] {
  // Definitive model (round 96): smoother masses and secondary anatomy
  // inside the same envelope — horn tips y=.5, muzzle x=.5, tail x=-.5,
  // ears/hooves z=+-.5 and feet y=-.5. Lyre-shaped ridged horns, black
  // thigh stripes and pale eye rings on a slender jumper — not the
  // gazela (flank band, face stripes). One silhouette for the group,
  // not a sex claim.
  return [
    ellipsoidFine({ p: POS_NEG100600, s: [Z68, Z44, Z56], f: Z35 }),
    ellipsoidFine({ p: [Z13, Z1, 0], s: [Z38, Z5, Z52], h: Z98, f: Z42 }),
    ellipsoidFine({ p: [-Z37, Z08, 0], s: [Z26, Z44, Z5], h: U11, f: Z3 }),
    ellipsoidLow({ p: POS_NEG061000, s: [Z58, Z18, Z46], h: U126, f: Z3 }),
    // dorsal hair rows, shoulder/hip muscles, pale flank rows and
    // the black thigh/rump stripes, deliberately oversized
    ...backRows(XS_NEG2814012, Z3, Z94),
    ...muscles(Z17, -Z31, -Z02, Z32, [Z19, Z36, Z12], Z14),
    ...flankStrands([-Z12, Z02], -Z14, Z42, SIZE_101210, U118),
    ...both(side => [
      box({ p: [-Z4, -Z02, side * Z36], s: [Z05, Z32, Z09], r: ROT_Z_20, h: Z4, f: Z35 }),
      box({ p: [-Z29, -Z05, side * Z37], s: [N45, Z28, Z09], r: ROT_Z_12, h: Z46, f: Z35 }),
    ]),
    // slim upright neck with a pale throat patch into the narrow head
    box({ p: POS_271600, s: [Z16, Z46, Z26], r: ROT_Z_NEG_38, f: Z8 }),
    box({ p: POS_33N0200, s: [Z09, Z26, Z16], r: ROT_Z_NEG_20, h: U128, f: Z85 }),
    ...neckRows(Z3, Z08, -N35, Z2, U11, -Z38),
    // narrow head: forehead slab, large pale eye rings, pale cheeks,
    // muzzle at x=.5
    ellipsoidFine({ p: [Z39, Z26, 0], s: [Z22, Z28, Z26], h: U105 }),
    box({ p: [Z35, Z365, 0], s: [Z17, Z09, Z3], h: Z96 }),
    ...both(side => [
      ellipsoidLow({ p: [Z43, Z27, side * Z145], s: [Z09, Z14, Z07], h: 1.36 }),
      box({ p: [Z4, Z15, side * Z145], s: [Z1, Z11, Z05], h: U122 }),
    ]),
    ...eyeFine(Z44, Z28, Z145),
    ...brow(Z43, Z335, Z15, Z07, Z85),
    ...herdMuzzle(Z15, Z2, Z92),
    // large ears with pale inner face, tips inside z=+-.5
    ...herdEars(Z28, [Z19, Z12, Z22], Z42, 1.0, [Z095, Z07]),
    // lyre horns in three diverging segments, deliberately
    // oversized, with boss and ridges across the curve, tips at y=.5
    ...both(side => [
      box({ p: [Z32, Z36, side * Z13], s: SIZE_100810, h: Z52 }),
      cone({
        p: [Z32, Z37, side * Z15],
        s: [N75, Z27, N75],
        r: [side * Z22, 0, Z25],
        h: Z5,
      }),
      cone({
        p: [Z26, Z425, side * Z24],
        s: [Z06, Z2, Z06],
        r: [side * Z4, 0, Z75],
        h: Z5,
      }),
      cone({
        p: [Z17, Z45, side * Z31],
        s: [N45, Z16, N45],
        r: [side * Z3, 0, U115],
        h: Z5,
      }),
      box({ p: [Z305, Z42, side * Z18], s: [N45, N32, Z09], r: ROT_Z_35, h: Z36 }),
      box({ p: [Z245, Z445, side * Z26], s: [Z04, Z03, Z08], r: [0, 0, Z8], h: Z36 }),
      box({ p: [Z19, Z466, side * Z3], s: [N35, 0.026, Z07], r: ROT_Z_105, h: Z36 }),
    ]),
    // short pale tail with a dark centre stripe and tuft at the
    // rear face
    box({ p: [-Z46, Z1, 0], s: [Z08, Z2, Z07], h: U116, f: Z9 }),
    box({ p: [-0.488, Z08, 0], s: [0.024, Z18, Z04], h: Z4, f: Z9 }),
    ellipsoidLow({ p: [-Z45, -Z04, 0], s: [Z1, Z13, Z1], h: Z38, f: Z92 }),
    ...strands(-Z48, -Z13, Z04, Z1, Z34, N28),
    // slim definitive herd legs, pale fetlock bands and cloven
    // hooves at y=-.5
    ...herdLegsFine(Z22, -Z34, -Z14, Z07),
    ...legBands(-Z36, Z06, U122),
  ]
}

function gazela(): BufferGeometry[] {
  // Definitive model (round 95): smoother masses and secondary anatomy
  // inside the same envelope — horn tips y=.5, muzzle x=.5, tail x=-.5,
  // ears/hooves z=+-.5 and feet y=-.5. Slim ringed horns tilted back,
  // a dark flank band and face stripes on a light body. One
  // silhouette for the group, not a sex claim.
  return [
    ellipsoidFine({ p: [-Z1, Z11, 0], s: [Z64, Z42, Z48], f: Z35 }),
    ellipsoidFine({ p: VEC39_2, s: [Z34, Z46, Z44], h: Z98, f: Z42 }),
    ellipsoidFine({ p: [-Z37, Z11, 0], s: [Z24, Z4, Z44], h: U112, f: Z3 }),
    ellipsoidLow({ p: [-Z06, -Z04, 0], s: [Z54, Z16, Z4], h: U124, f: Z3 }),
    // dorsal hair rows, shoulder/hip muscles and the dark flank band
    // wrapping both flanks to z=+-.5, pale rump behind it
    ...backRows(XS_NEG2814012, Z34, Z92),
    ...muscles(Z16, -Z3, Z02, Z3, [Z18, Z34, Z12], Z14),
    ...flankBand(-Z1, 0.0, Z48, Z13, Z5),
    ...flankStrands(XS_NEG241004, -Z06, Z34, SIZE_101210, U118),
    // slim upright neck with a pale throat patch into the narrow head
    box({ p: [Z27, Z2, 0], s: [Z15, Z44, Z22], r: ROT_Z_NEG_38, f: Z8 }),
    box({ p: POS_33N0200, s: [Z09, Z26, Z16], r: ROT_Z_NEG_20, h: U128, f: Z85 }),
    ...neckRows(Z3, Z08, -N35, Z2, U11, -Z38),
    // narrow head: forehead slab, face stripes from eye to muzzle,
    // ringed eyes under brows, muzzle at x=.5
    ellipsoidFine({ p: POS_393000, s: [Z2, Z26, Z22], h: U106 }),
    box({ p: [Z35, Z41, 0], s: [Z16, Z08, Z26], h: Z96 }),
    ...both(side => [
      box({ p: [Z43, Z25, side * Z1], s: [Z06, Z2, N45], r: ROT_Z_28, h: Z4 }),
      box({ p: [Z4, Z22, side * Z105], s: [Z1, Z12, Z05], h: U124 }),
    ]),
    ...eyeFine(Z44, Z34, Z1),
    ...brow(Z43, Z39, Z1, Z07, Z85),
    ...herdMuzzle(Z15, Z2, Z9),
    // large ears with pale inner face, tips inside z=+-.5
    ...herdEars(Z29, [Z18, Z12, Z22], Z4, Z98, [Z09, Z07]),
    // slim ringed horns tilted back in two segments, boss and growth
    // rings across the curve, tips at y=.5
    ...both(side => [
      box({ p: [Z31, Z36, side * Z09], s: SIZE_100810, h: Z5 }),
      limb({
        p: [Z29, Z41, side * Z1],
        s: [N55, Z17, N55],
        r: [side * Z18, 0, Z35],
        h: Z48,
      }),
      cone({
        p: [Z235, Z448, side * Z13],
        s: [Z04, Z12, Z04],
        r: [side * Z25, 0, Z55],
        h: Z48,
      }),
      box({ p: [Z315, Z39, side * Z095], s: [Z05, Z04, Z09], r: ROT_Z_35, h: Z34 }),
      box({ p: [Z28, Z435, side * Z11], s: [N45, N35, Z08], r: ROT_Z_45, h: Z34 }),
      box({ p: [Z25, Z47, side * Z125], s: [Z04, Z03, Z07], r: ROT_Z_55, h: Z34 }),
    ]),
    // short tail with a dark tuft at the rear face
    box({ p: [-Z46, Z14, 0], s: [Z08, Z26, Z07], h: U108, f: Z9 }),
    ellipsoidLow({ p: [-Z45, -Z02, 0], s: [Z1, Z14, Z1], h: Z38, f: Z92 }),
    ...strands(-Z48, -Z12, Z04, Z1, Z34, N28),
    // very slim definitive herd legs, pale lower-leg bands and
    // cloven hooves at y=-.5
    ...herdLegsFine(Z22, -Z34, -Z06, Z06),
    ...legBands(-Z33, Z07, U126),
  ]
}

function cegonha(): BufferGeometry[] {
  // Definitive model (round 95): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Long straight bill over a white
  // body with black flight feathers, on stilt legs (white stork read,
  // not the heron's folded S-neck).
  return [
    ...waderBody(Z98, Z3, U104, U11, U12, -Z04, Z92),
    // black flight feathers layered at the rear of each folded wing
    ...both(side => [
      box({ p: [-Z3, Z06, side * Z45], s: [Z32, Z12, Z08], r: ROT_Z_18, h: Z3, f: Z7 }),
      box({ p: [-Z4, 0, side * Z45], s: [Z18, Z14, Z08], r: ROT_Z_15, h: Z24, f: Z78 }),
      box({ p: [-Z45, -Z04, side * Z4], s: SIZE_101216, h: Z2, f: Z85 }),
    ]),
    // short squared tail in layered feathers, pale undertail coverts
    ...squaredTail(-0.362, Z08, Z96, Z35),
    // long neck in a deep S with feather-scale rows down its front
    limbFine({ p: [Z21, Z22, 0], s: [Z12, Z36, Z14], r: ROT_Z_NEG_38, f: Z9 }),
    limbFine({ p: [Z27, Z37, 0], s: [Z1, Z24, Z12], r: ROT_Z_50, f: Z95 }),
    ...neckRows(Z27, Z16, -Z04, Z12, U116, -Z38),
    // small head, crown at y=.5: dark lore into the bill, ringed eyes
    ellipsoid({ p: [Z31, Z465, 0], s: [Z22, Z07, Z15] }),
    ellipsoidLow({ p: [Z28, Z44, 0], s: SIZE_160614, h: Z96 }),
    ...both(side =>
      box({ p: [Z36, Z455, side * Z06], s: SIZE_050303, h: Z35 }),
    ),
    ...eyeFine(Z34, Z47, N65),
    // the straight dagger bill: upper/lower mandibles with culmen
    // ridge, nostril grooves and mouth line, tip reaching x=.5
    // (red reads through shade)
    cone({ p: [Z39, Z41, 0], s: [N65, Z24, N75], r: [0, 0, -Q - Z5], h: Z45 }),
    cone({ p: [Z39, Z395, 0], s: [N45, Z2, Z05], r: [0, 0, -Q - Z42], h: Z55 }),
    box({ p: [Z395, Z41, 0], s: [Z17, Z013, N45], r: [0, 0, -Z46], h: Z38 }),
    box({ p: [Z39, Z44, 0], s: [Z14, N18, Z03], r: [0, 0, -Z44], h: Z62 }),
    ...both(side =>
      box({ p: [Z39, Z43, side * 0.033], s: [Z12, Z013, N18], r: [0, 0, -Z46], h: Z32 }),
    ),
    // stilt legs with separate splayed three-toed feet
    ...stiltLegs(Z98, Z62),
  ]
}

function picaPau(): BufferGeometry[] {
  // Definitive model (round 73): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, chisel bill x=.5, stiff tail
  // brace x=-.5/y=-.5 and wings/feet z=+-.5. Diagonal trunk-clinging
  // body propped on the wedge tail; the red nape and pale cheek read
  // through shade, not a perched horizontal bird.
  return [
    ellipsoidFine({ p: POS_NEG006NEG0020, s: [Z62, Z46, Z74], r: ROT_Z_65, f: Z35 }),
    ellipsoidFine({ p: POS_121000, s: [Z36, Z44, Z66], h: U112, f: Z5 }),
    ellipsoid({ p: [-Z16, -Z14, 0], s: [Z42, Z34, Z68], r: ROT_Z_65, h: Z9, f: Z45 }),
    ellipsoid({ p: [Z02, -Z18, 0], s: [Z44, Z26, Z6], r: ROT_Z_65, h: U13, f: Z3 }),
    ...breastRows(Z22, Z02, Z4, U13, Z65),
    // folded wings along the diagonal in covert/panel/primary layers
    // with pale bars across each (shade read)
    ...foldedWingsFine(-Z02, Z36, Z6, Z84),
    ...both(side =>
      [[-Z02, Z08], [-Z14, -Z02], [-Z26, -Z12]].map(([x, y]) =>
        box({ p: [x, y, side * Z465], s: [Z16, N45, Z07], r: ROT_Z_60, h: U15, f: Z65 }),
      ),
    ),
    // stiff wedge tail in layered feathers, the prop against the
    // trunk, tip at the rear-bottom corner with pale undertail coverts
    box({ p: [-Z3, -Z27, 0], s: [Z34, Z07, Z38], r: ROT_Z_62, h: Z72, f: Z55 }),
    ...OFFSETS_09.map(z =>
      box({ p: [-Z415, -Z38, z], s: [Z16, N55, N85], r: [0, -z * Z4, Z62], h: Z66, f: Z55 }),
    ),
    box({ p: [-Z465, -Z44, 0], s: [Z07, Z12, Z24], h: Z6, f: Z5 }),
    box({ p: [-Z4, -Z34, 0], s: [Z16, Z06, Z26], r: ROT_Z_62, h: U128, f: Z55 }),
    ellipsoidLow({ p: POS_NEG24N2400, s: [Z2, Z14, Z3], h: U124, f: Z7 }),
    // short neck with feather-scale rows into the head, crown at
    // y=.5; dark-red nape, pale cheek and dark malar through shade
    limbFine({ p: POS_222400, s: [Z18, Z3, Z24], r: ROT_Z_NEG_35, h: U105, f: Z85 }),
    ...neckRows(Z24, Z16, Z02, Z17, Z9, -Z35),
    ellipsoidFine({ p: [Z29, Z365, 0], s: [Z27, Z27, Z36] }),
    ellipsoidLow({ p: [Z26, Z31, 0], s: [Z18, Z16, Z2], h: U118 }),
    box({ p: [Z19, Z43, 0], s: [Z16, Z09, Z18], r: ROT_Z_30, h: Z42 }),
    ...both(side => [
      box({ p: [Z33, Z34, side * Z12], s: [Z13, Z11, N25], h: U155 }),
      box({ p: [Z37, Z27, side * Z11], s: [Z13, N45, Z03], r: ROT_Z_NEG_45, h: Z32 }),
      box({ p: [Z35, Z42, side * Z115], s: SIZE_EYE_RING, h: U135 }),
      box({ p: [Z36, Z42, side * Z12], s: SIZE_DOT_032, h: Z16 }),
      box({ p: [Z34, Z465, side * Z105], s: [Z09, N18, N25], r: ROT_Z_NEG_10, h: Z6 }),
      box({ p: [Z425, Z405, side * N35], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // straight chisel bill: ridged upper mandible over the lower with
    // the mouth line between, tip reaching x=.5
    cone({ p: [Z455, Z385, 0], s: [N75, Z09, N75], r: ROT_TIP_X, h: Z52 }),
    cone({ p: [Z448, Z345, 0], s: [Z06, N75, N65], r: [0, 0, -Q + Z08], h: Z62 }),
    box({ p: [Z44, Z365, 0], s: [Z11, Z014, Z07], r: ROT_Z_NEG_05, h: Z38 }),
    box({ p: [Z42, Z415, 0], s: [Z1, N25, N45], r: ROT_Z_NEG_05, h: Z72 }),
    // feathered thighs and zygodactyl gripping feet at y=-.5 out to
    // z=+-.5: two toes forward, two back, small claws
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z3, side * Z17], s: SIZE_THIGH, h: U11, f: Z15 }),
    ),
    ...zygodactylFeet(Z03, Z62),
  ]
}

function poupa(): BufferGeometry[] {
  // Definitive model (round 73): smoother masses and secondary anatomy
  // inside the same envelope — crest tips y=.5, downcurved bill x=.5,
  // barred tail x=-.5, wings/feet z=+-.5 and feet y=-.5. Sandy hoopoe
  // with the fan crest raised; the black-and-white wing bars and tail
  // band read through shade.
  return [
    ellipsoidFine({ p: POS_NEG100000, s: [Z64, Z4, Z44], r: ROT_Z_08, f: Z35 }),
    ellipsoidFine({ p: [Z14, Z02, 0], s: [Z34, Z4, Z42], h: U108, f: Z5 }),
    ellipsoid({ p: [-Z16, Z12, 0], s: [Z44, Z24, Z42], h: Z92, f: Z45 }),
    ellipsoid({ p: POS_NEG04N16, s: [Z48, Z18, Z4], h: U116, f: Z3 }),
    ...breastRows(Z24, -Z04, Z32, U12, Z18),
    // folded wings in covert/panel/primary layers with broad pale
    // bars across each dark wing (shade read)
    ...foldedWingsFine(-Z02, Z4, Z22, Z64),
    ...both(side =>
      [[Z02, Z02], [-Z14, -Z02], [-Z29, -Z07]].map(([x, y]) =>
        box({ p: [x, y, side * Z465], s: [N65, Z3, Z07], r: ROT_Z_22, h: 1.68, f: Z65 }),
      ),
    ),
    // long squared tail in layered feathers, dark with one pale band
    // and a dark tip reaching x=-.5, pale undertail coverts
    ...squaredTail(-Z36, -Z08, Z46, Z12),
    box({ p: [-Z43, -Z19, 0], s: [Z06, Z09, Z32], r: ROT_Z_25, h: U165, f: Z9 }),
    box({ p: [-Z466, -Z22, 0], s: [0.068, Z07, Z3], h: Z4, f: Z9 }),
    // short neck with feather-scale rows into the small head; dark
    // eye stripe and pale eye ring through shade
    ellipsoid({ p: [Z25, Z14, 0], s: [Z2, Z34, Z27], r: ROT_Z_NEG_25, h: U102, f: Z85 }),
    ...neckRows(Z27, Z07, Z01, Z15, Z92, -Z25),
    ellipsoidFine({ p: [Z33, Z335, 0], s: [Z23, Z23, Z23] }),
    ellipsoidLow({ p: [Z31, Z29, 0], s: [Z16, Z15, Z19], h: U11 }),
    ...both(side => [
      box({ p: [Z37, Z365, side * Z105], s: [Z11, N35, N25], r: ROT_Z_NEG_10, h: Z3 }),
      box({ p: [Z385, Z36, side * Z11], s: SIZE_045045025, h: U13 }),
      box({ p: [Z395, Z36, side * Z115], s: SIZE_EYE_DOT, h: Z16 }),
      box({ p: [Z415, Z335, side * Z03], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // the raised fan crest: seven feathers, each sandy with a pale
    // subterminal band and a black tip, centre tip reaching y=.5
    ...[-Z75, -Z5, -Z25, 0, Z25, Z5, Z75].flatMap(tilt => [
      box({ p: [Z3 + tilt * Z11, Z43 - Math.abs(tilt) * Z02, 0], s: SIZE_5146, r: [0, 0, tilt], h: U116 }),
      box({ p: [Z3 + tilt * Z16, 0.462 - Math.abs(tilt) * Z022, 0], s: [N55, N35, N65], r: [0, 0, tilt], h: U155 }),
      box({ p: [Z3 + tilt * Z185, 0.478 - Math.abs(tilt) * Z03, 0], s: SIZE_647, r: [0, 0, tilt], h: Z32 }),
    ]),
    // long thin downcurved bill: upper mandible over the lower with
    // the mouth line between, tip reaching x=.5
    cone({ p: [0.437, Z3, 0], s: [N55, Z13, N55], r: [0, 0, -Q - Z35], h: Z48 }),
    cone({ p: [0.433, Z275, 0], s: [Z04, Z115, N45], r: ROT_TIP_X_30, h: Z58 }),
    box({ p: [Z42, Z29, 0], s: [Z13, Z013, Z05], r: ROT_Z_NEG_32, h: Z38 }),
    box({ p: [Z4, Z325, 0], s: [Z09, Z03, Z05], r: ROT_Z_NEG_25, h: Z66 }),
    // feathered thighs and short ground legs without a spur, feet at
    // y=-.5 out to z=+-.5: three toes forward, one back
    ...both(side =>
      box({ p: [Z03, -Z31, side * Z17], s: [Z18, Z2, Z18], h: U106, f: Z15 }),
    ),
    ...groundFeetFine(Z03, Z66, false),
  ]
}

function codorna(): BufferGeometry[] {
  // Definitive model (round 73): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tiny tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Round low ground quail with a
  // streaked mantle and barred flanks; almost no tail, against the
  // partridge's longer down-held tail and the hen's upright fan.
  return [
    ellipsoidFine({ p: [-Z08, -Z26, 0], s: [Z62, Z4, Z94], r: [0, 0, -Z04], f: Z35 }),
    ellipsoidFine({ p: [Z12, -Z24, 0], s: [Z36, Z36, Z8], h: U11, f: Z5 }),
    ellipsoid({ p: POS_NEG18N0800, s: [Z46, Z22, Z84], h: Z9, f: Z45 }),
    ellipsoid({ p: [-Z04, -Z4, 0], s: [Z54, Z2, Z84], h: U116, f: Z3 }),
    ...breastRows(Z24, -Z2, Z4, U122, Z02),
    // pale streaks along the mantle (shade read)
    ...[-Z18, -Z09, 0, Z09, Z18].map(z =>
      box({ p: [-Z16, Z1, z], s: [Z34, N35, N45], r: ROT_Z_04, h: U142, f: Z5 }),
    ),
    // short folded wings in covert/panel/primary layers over the
    // barred flanks (shade read)
    ...foldedWingsFine(-Z2, Z22, -Z04, Z88),
    ...both(side =>
      [[0, -Z26, U145], [-Z13, -Z28, Z58], [-Z26, -Z3, U14]].map(([x, y, h]) =>
        box({ p: [x, y, side * Z465], s: [Z06, Z16, Z07], h, f: Z6 }),
      ),
    ),
    // tiny tail held down in layered feathers, tip reaching x=-.5,
    // pale undertail coverts
    box({ p: [-Z42, -Z24, 0], s: [Z12, Z05, Z24], r: ROT_Z_12, h: Z84, f: Z85 }),
    ...OFFSETS_09.map(z =>
      box({ p: [-Z45, -Z3, z], s: [Z08, N45, Z07], r: [0, -z * Z4, Z32], h: Z78, f: Z85 }),
    ),
    box({ p: POS_NEG0475NEG0320, s: [Z05, N55, Z22], h: Z72, f: Z85 }),
    ellipsoidLow({ p: POS_NEG34N24, s: SIZE_161026, h: U13, f: Z8 }),
    // short neck with feather-scale rows into the small low head,
    // crown at y=.5; pale brow and crown stripes, dark throat and
    // cheek stripe through shade
    limbFine({ p: [Z22, Z08, 0], s: [Z32, Z34, Z46], r: ROT_Z_NEG_08, h: Z98, f: Z85 }),
    ...neckRows(Z27, -Z02, Z01, Z16, Z9, -Z12),
    ellipsoidFine({ p: [Z28, Z24, 0], s: [Z36, Z42, Z52] }),
    ellipsoidLow({ p: POS_362200, s: [Z15, Z16, Z17], h: Z58 }),
    box({ p: [Z3, 0.453, 0], s: [Z22, Z05, Z14], r: ROT_Z_20, h: U145 }),
    ...both(side => [
      box({ p: [Z37, Z375, side * Z11], s: [Z15, N32, Z03], r: ROT_Z_NEG_12, h: U16 }),
      box({ p: [Z41, Z34, side * Z105], s: SIZE_045045025, h: U13 }),
      box({ p: [Z42, Z34, side * Z11], s: SIZE_EYE_DOT, h: Z18 }),
      box({ p: [Z36, Z3, side * Z115], s: SIZE_12325, r: ROT_Z_NEG_15, h: Z5 }),
      box({ p: [Z44, Z305, side * N32], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // short stout bill curving down: upper mandible over the lower
    // with the mouth line between, tip reaching x=.5
    cone({ p: [0.456, Z275, 0], s: [N65, N85, N65], r: ROT_TIP_X_20, h: Z55 }),
    cone({ p: [Z45, Z245, 0], s: [Z05, Z07, N55], r: [0, 0, -Q - Z12], h: Z64 }),
    box({ p: [Z445, Z26, 0], s: [Z1, Z013, Z06], r: [0, 0, -Z16], h: Z4 }),
    // feathered thighs and strong running legs without a spur, feet
    // at y=-.5 out to z=+-.5: three toes forward, one back
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z38, side * Z2], s: [Z22, Z18, Z26], h: U108, f: Z15 }),
    ),
    ...groundFeetFine(Z03, Z74, false),
  ]
}

function martimPescador(): BufferGeometry[] {
  // Definitive model (round 74): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, dagger bill x=.5, stub tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Stocky kingfisher with a
  // huge head and almost no tail; warm cheek, white neck patch and
  // spotted folded wings read through shade.
  return [
    ellipsoidFine({ p: POS_NEG081800, s: [Z62, Z4, Z7], r: ROT_Z_10, f: Z35 }),
    ellipsoidFine({ p: [Z14, -Z08, 0], s: [Z34, Z46, Z6], h: U126, f: Z5 }),
    ellipsoid({ p: [-Z16, -Z14, 0], s: [Z46, Z2, Z62], r: ROT_Z_10, h: Z88, f: Z45 }),
    ellipsoid({ p: [-Z04, -Z34, 0], s: [Z48, Z16, Z58], h: U118, f: Z3 }),
    ...breastRows(Z24, -Z04, Z32, U135, Z22),
    // short rounded folded wings in covert/panel/primary layers with
    // pale spots across each (shade read)
    ...foldedWingsFine(-Z04, Z3, Z1, Z78, undefined, Z1),
    ...both(side =>
      [[-Z02, Z06], [-Z15, -Z02], [-Z28, -Z1]].map(([x, y]) =>
        box({ p: [x, y, side * Z37], s: SIZE_070607, r: ROT_Z_22, h: U15, f: Z65 }),
      ),
    ),
    // stub tail in layered feathers, tip reaching x=-.5, pale
    // undertail coverts — against the parakeet's long tail
    box({ p: [-Z42, -Z12, 0], s: [Z14, Z05, Z22], r: ROT_Z_30, h: Z72, f: Z85 }),
    ...OFFSETS_09.map(z =>
      box({ p: [-0.443, -Z16, z], s: [Z1, Z05, Z09], r: [0, -z * Z4, Z3], h: Z66, f: Z85 }),
    ),
    box({ p: [-Z475, -Z18, 0], s: SIZE_55524, h: Z62, f: Z85 }),
    ellipsoidLow({ p: [-Z33, -Z25, 0], s: SIZE_161026, h: U128, f: Z8 }),
    // thick neck with feather-scale rows into the huge head, crown at
    // y=.5; barred crown, warm cheek and white neck patch through shade
    limbFine({ p: POS_201400, s: VEC39_23, r: ROT_Z_NEG_30, h: U102, f: Z85 }),
    ...neckRows(Z22, Z04, Z01, Z19, Z85, -Z3),
    ellipsoidFine({ p: [Z25, Z34, 0], s: [Z36, Z32, Z46] }),
    ellipsoidLow({ p: [Z29, Z22, 0], s: [Z2, Z18, Z26], h: U135 }),
    ...[0, 1].map(i =>
      box({ p: [Z19 + i * Z09, Z465 - i * Z015, 0], s: [Z06, Z04, Z2], r: ROT_Z_20, h: Z68 }),
    ),
    ...both(side => [
      box({ p: [Z28, Z29, side * Z2], s: [Z15, Z11, Z03], h: U142 }),
      box({ p: [Z16, Z25, side * Z21], s: [Z1, Z09, Z03], h: U16 }),
      box({ p: [Z32, Z39, side * Z19], s: SIZE_EYE_RING, h: U13 }),
      box({ p: [Z33, Z39, side * Z2], s: SIZE_DOT_032, h: Z16 }),
      box({ p: [Z34, Z36, side * Z15], s: SIZE_12325, r: ROT_Z_NEG_10, h: Z35 }),
      box({ p: [Z4, Z375, side * Z04], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // straight dagger bill: ridged upper mandible over the lower with
    // the mouth line between, tip reaching x=.5
    cone({ p: [Z405, Z345, 0], s: [Z07, Z19, Z07], r: ROT_TIP_X, h: Z42 }),
    cone({ p: [Z4, Z305, 0], s: [Z055, Z19, Z055], r: [0, 0, -Q + Z06], h: Z55 }),
    box({ p: [Z41, Z325, 0], s: [Z17, Z014, Z07], h: Z35 }),
    box({ p: [Z4, Z385, 0], s: [Z14, N25, N45], h: Z6 }),
    // feathered thighs and very short legs with syndactyl feet (the
    // forward toes fused at the base) at y=-.5 out to z=+-.5
    ...both(side => [
      ellipsoidLow({ p: [Z02, -Z32, side * Z17], s: SIZE_182020, h: U108, f: Z15 }),
      limbFine({ p: [Z02, -Z42, side * Z14], s: SIZE_061606, h: Z6, f: 0 }),
      box({ p: [Z02, -Z46, side * Z15], s: SIZE_080608, h: Z54, f: 0 }),
      box({ p: [Z08, -Z48, side * Z3], s: SIZE_260440, h: Z6, f: 0 }),
      ...[-Z35, 0, Z35].flatMap(a => [
        box({ p: [Z16, -Z475, side * Z28 + a * Z14], s: VEC39_29, r: [0, -a * Z6, 0], h: Z55, f: 0 }),
        cone({ p: [Z27, -Z47, side * Z28 + a * Z18], s: SIZE_03508035, r: [0, -a * Z6, -Q], h: Z45, f: 0 }),
      ]),
      box({ p: [-Z02, -Z475, side * Z24], s: [Z1, Z05, Z06], h: Z55, f: 0 }),
      cone({ p: [-Z09, -Z47, side * Z24], s: [N32, Z07, N32], r: ROT_TIP_NEG_X, h: Z45, f: 0 }),
    ]),
  ]
}

function periquito(): BufferGeometry[] {
  // Definitive model (round 74): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, long tail tip
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Slender upright small
  // parrot; barred nape/wings, cheek and throat spots and the pale
  // cere read through shade, against the stocky papagaio.
  return [
    ellipsoidFine({ p: [-Z04, -Z14, 0], s: [Z46, Z46, Z54], r: ROT_Z_45, f: Z35 }),
    ellipsoid({ p: [Z13, -Z12, 0], s: [Z32, Z42, Z54], h: U11, f: Z5 }),
    ellipsoid({ p: [-Z15, -Z02, 0], s: [Z38, Z26, Z54], h: Z88, f: Z45 }),
    ellipsoidLow({ p: [-Z04, -Z34, 0], s: [Z4, Z18, Z58], h: U116, f: Z3 }),
    ...breastRows(Z24, Z02, Z24, U116, Z32),
    // long pointed folded wings in covert/panel/primary layers with
    // dark bars across each (shade read)
    ...foldedWingsFine(-Z16, Z34, Z32, Z84),
    ...both(side =>
      [[Z02, Z02, Z55], [-Z13, -Z08, U135], [-Z27, -Z17, Z58]].map(([x, y, h]) =>
        box({ p: [x, y, side * Z465], s: [Z06, Z22, Z07], r: ROT_Z_32, h, f: Z65 }),
      ),
    ),
    // very long graduated tail in layered feathers descending behind
    // the body, tip reaching x=-.5, pale undertail coverts
    box({ p: [-Z3, -Z34, 0], s: [Z38, Z04, Z05], r: ROT_Z_55, h: Z8, f: Z9 }),
    ...both(side =>
      box({ p: [-Z34, -Z37, side * Z03], s: [Z3, N35, Z04], r: [0, side * -Z08, Z55], h: Z72, f: Z9 }),
    ),
    box({ p: [-Z36, -Z39, 0], s: [Z28, Z04, Z04], r: ROT_Z_55, h: Z66, f: Z9 }),
    box({ p: [-Z465, -Z46, 0], s: [Z07, Z06, Z06], h: Z6, f: Z9 }),
    ellipsoidLow({ p: [-Z22, -Z3, 0], s: [Z2, Z12, Z26], h: U125, f: Z8 }),
    // short neck with feather-scale rows into the small round head,
    // crown at y=.5; barred crown/nape, cheek and throat spots and
    // the pale eye ring through shade
    limb({ p: [Z19, Z16, 0], s: [Z16, Z36, Z24], r: ROT_Z_NEG_30, h: U105, f: Z85 }),
    ...neckRows(Z23, Z05, Z02, Z15, Z95, -Z3),
    ellipsoidFine({ p: [Z29, Z3, 0], s: [Z28, Z28, Z4] }),
    ...TRIO.map(i =>
      box({ p: [Z2 + i * Z06, 0.474 - i * Z01, 0], s: [Z05, N45, Z16], r: ROT_Z_NEG_15, h: Z7 }),
    ),
    ...both(side => [
      ellipsoidLow({ p: [Z3, Z29, side * Z125], s: [Z11, Z11, Z06], h: Z5 }),
      box({ p: [Z36, Z22, side * Z09], s: SIZE_04504503, h: Z45 }),
      ellipsoidLow({ p: [Z35, Z41, side * Z13], s: [Z09, Z09, Z05], h: U15 }),
      box({ p: [Z36, Z41, side * Z14], s: SIZE_CUBE_035, h: Z18 }),
      box({ p: [Z34, Z46, side * Z12], s: SIZE_070203, h: Z75 }),
      box({ p: [Z43, Z42, side * N35], s: SIZE_3225, h: Z5 }),
    ]),
    // hooked bill with pale cere: deep upper mandible reaching x=.5,
    // hook dropping past the short lower mandible and mouth line
    ellipsoidLow({ p: POS_414000, s: [Z1, Z09, Z13], h: U145 }),
    ellipsoid({ p: [Z41, Z32, 0], s: [0.192, Z18, Z16], h: U125 }),
    box({ p: POS_423900, s: [Z11, N35, Z07], r: ROT_Z_NEG_25, h: U11 }),
    cone({ p: [Z455, Z23, 0], s: [Z06, Z14, N65], r: ROT_TIP_DOWN, h: U115 }),
    box({ p: [Z4, Z24, 0], s: [Z12, Z07, Z11], h: Z8 }),
    cone({ p: [Z445, Z235, 0], s: [Z04, Z07, Z07], r: ROT_TIP_X, h: Z75 }),
    box({ p: [Z425, Z275, 0], s: [Z1, N16, Z12], h: Z55 }),
    // feathered thighs and zygodactyl feet at y=-.5 out to z=+-.5:
    // two toes forward, two back, small claws
    ...both(side =>
      ellipsoidLow({ p: [0.0, -Z32, side * Z17], s: SIZE_182020, h: Z95, f: Z15 }),
    ),
    ...zygodactylFeet(Z02, Z66),
  ]
}

function andorinhao(): BufferGeometry[] {
  // Definitive model (round 74): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, tiny bill x=.5, forked tail
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Torpedo swift with scythe
  // folded wings crossing over the tail and a wide gape under the tiny
  // bill; pale throat reads through shade, against the andorinha.
  return [
    ellipsoidFine({ p: [-Z08, -Z17, 0], s: [Z72, Z3, Z34], r: ROT_Z_04, f: Z35 }),
    ellipsoidFine({ p: [Z14, -Z15, 0], s: [Z36, Z3, Z32], h: U106, f: Z5 }),
    ellipsoid({ p: [-Z16, -Z04, 0], s: [Z54, Z18, Z34], h: Z9, f: Z45 }),
    ellipsoid({ p: POS_NEG02N30, s: [Z56, Z16, Z3], h: U112, f: Z3 }),
    ...breastRows(Z26, -Z1, Z26, U118, Z12),
    // long narrow scythe wings folded along the body in
    // covert/panel/primary layers, pointed tips crossing behind it
    // over the tail — the swift read no generic bird carries
    ...foldedWingsFine(-Z06, Z24, Z08, Z72),
    ...both(side => [
      cone({ p: [-0.374, -Z02, side * Z44], s: [Z12, Z24, Z12], r: [0, 0, Q - Z25], h: Z64, f: Z7 }),
      box({ p: [-Z08, 0.0, side * Z465], s: [Z34, Z04, Z07], r: ROT_Z_12, h: U125, f: Z65 }),
    ]),
    // short forked tail in layered feathers with a central notch,
    // tips reaching x=-.5, pale undertail coverts
    box({ p: [-Z32, -Z08, 0], s: [Z18, Z06, Z3], r: ROT_Z_18, h: Z78, f: Z85 }),
    ...both(side => [
      box({ p: [-0.398, -Z14, side * Z14], s: [Z16, Z05, Z16], r: [0, side * Z25, Z2], h: Z7, f: Z85 }),
      box({ p: [-0.459, -Z17, side * Z16], s: [N55, N45, Z11], r: [0, side * Z15, Z2], h: Z64, f: Z85 }),
    ]),
    ellipsoidLow({ p: [-Z34, -Z18, 0], s: SIZE_161026, h: U12, f: Z8 }),
    // head fused to the trunk with feather-scale rows, crown at y=.5;
    // flattened crown, pale throat and the wide gape through shade
    limbFine({ p: [Z23, Z08, 0], s: [Z18, Z3, Z24], r: ROT_Z_NEG_30, h: Z95, f: Z85 }),
    ...neckRows(Z26, Z06, Z01, Z17, Z8, -Z3),
    ellipsoidFine({ p: [Z31, Z24, 0], s: [Z26, Z24, Z18] }),
    ellipsoidLow({ p: [Z34, Z12, 0], s: [Z18, Z18, Z2], h: U15 }),
    box({ p: [Z28, 0.416, 0], s: [Z13, Z15, Z14], r: ROT_Z_15, h: Z75 }),
    ...both(side => [
      box({ p: [Z37, Z33, side * Z125], s: SIZE_EYE_RING, h: U125 }),
      box({ p: [Z38, Z33, side * Z135], s: SIZE_DOT_032, h: Z16 }),
      box({ p: [Z36, Z435, side * Z135], s: [Z09, Z02, N25], r: ROT_Z_NEG_10, h: Z6 }),
      box({ p: [Z4, Z27, side * Z13], s: [Z16, N25, N25], r: ROT_Z_NEG_08, h: Z4 }),
      box({ p: [Z43, Z345, side * Z03], s: SIZE_03501502, h: Z4 }),
    ]),
    // tiny bill over the wide gape: upper/lower mandibles with the
    // mouth line between, tip reaching x=.5
    cone({ p: [Z46, Z26, 0], s: [Z07, Z08, Z07], r: ROT_TIP_X, h: Z45 }),
    cone({ p: [Z455, Z225, 0], s: [N55, Z07, Z06], r: [0, 0, -Q + Z1], h: Z55 }),
    box({ p: [Z43, Z3, 0], s: SIZE_13138, h: Z38 }),
    // feathered thighs and very short legs with pamprodactyl feet
    // (all four toes forward) at y=-.5 out to z=+-.5
    ...both(side => [
      ellipsoidLow({ p: [Z04, -Z3, side * Z17], s: SIZE_182020, h: Z95, f: Z15 }),
      limbFine({ p: [Z06, -Z42, side * Z14], s: [N55, Z16, N55], h: Z58, f: 0 }),
      box({ p: [Z06, -Z46, side * Z15], s: SIZE_080608, h: Z52, f: 0 }),
      box({ p: [Z12, -Z48, side * Z3], s: SIZE_280440, h: Z58, f: 0 }),
      ...[-Z55, -Z18, Z18, Z55].flatMap(a => [
        box({ p: [Z2, -Z475, side * Z28 + a * Z15], s: [Z18, Z05, N65], r: [0, -a * Z6, 0], h: Z54, f: 0 }),
        cone({ p: [Z31, -Z47, side * Z28 + a * Z19], s: [N32, Z08, N32], r: [0, -a * Z6, -Q], h: Z44, f: 0 }),
      ]),
    ]),
  ]
}

function cotovia(): BufferGeometry[] {
  // Definitive model (round 75): smoother masses and secondary anatomy
  // inside the same envelope — crest y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Streaked ground lark with a
  // short erectile crest, pale supercilium and the exaggerated very
  // long straight hind claw; streaks read through shade.
  return [
    ellipsoidFine({ p: [-Z04, -Z08, 0], s: [Z56, Z52, Z66], r: ROT_Z_18, f: Z35 }),
    ellipsoidFine({ p: [Z12, Z02, 0], s: [Z34, Z5, Z62], h: U114, f: Z5 }),
    ellipsoid({ p: [-Z14, Z02, 0], s: [Z44, Z26, Z6], r: ROT_Z_18, h: Z9, f: Z45 }),
    ellipsoid({ p: [-Z02, -Z26, 0], s: [Z44, Z2, Z56], h: U118, f: Z3 }),
    ...breastRows(Z25, -Z06, Z4, U12, Z18),
    // dark streaks along the mantle and down the breast (shade read)
    ...[-Z18, -Z09, 0, Z09, Z18].map(z =>
      box({ p: [-Z16, Z16, z], s: SIZE_363545, r: ROT_Z_20, h: Z52, f: Z5 }),
    ),
    ...[-Z12, -Z04, Z04, Z12].map(z =>
      box({ p: [Z25, -Z16, z], s: [Z04, Z2, Z04], r: ROT_Z_18, h: Z58, f: Z55 }),
    ),
    // long pointed folded wings in covert/panel/primary layers with a
    // pale bar across each (shade read)
    ...foldedWingsFine(-Z04, Z34, Z18, Z86, U135),
    // squared tail in layered feathers with pale outer edges, tip
    // reaching x=-.5, pale undertail coverts
    box({ p: [-Z4, -Z26, 0], s: VEC39_44, r: ROT_Z_50, h: Z78, f: Z85 }),
    ...OFFSETS_09.map(z =>
      box({ p: [-Z44, -Z32, z], s: [Z1, Z05, Z08], r: [0, -z * Z4, Z45], h: Z72, f: Z85 }),
    ),
    box({ p: [-Z475, -Z35, 0], s: SIZE_55524, h: Z7, f: Z85 }),
    ...both(side =>
      box({ p: [-Z44, -Z31, side * Z2], s: [Z11, Z04, Z05], r: ROT_Z_50, h: U16, f: Z85 }),
    ),
    ellipsoidLow({ p: [-Z33, -Z32, 0], s: SIZE_161026, h: U128, f: Z8 }),
    // short neck with feather-scale rows into the streaked head; pale
    // supercilium, cheek stripe and eye ring through shade
    limbFine({ p: POS_241200, s: [Z2, Z36, Z28], r: ROT_Z_NEG_30, h: U102, f: Z85 }),
    ...neckRows(Z26, Z02, Z01, Z17, Z92, -Z3),
    ellipsoidFine({ p: [Z31, Z33, 0], s: [Z27, Z27, Z46] }),
    ...TRIO.map(i =>
      box({ p: [Z24 + i * Z07, Z45 - i * Z012, 0], s: [Z05, Z04, Z17], r: ROT_Z_15, h: Z58 }),
    ),
    ...both(side => [
      box({ p: [Z33, Z395, side * Z135], s: [Z17, N35, Z03], r: ROT_Z_NEG_10, h: U16 }),
      box({ p: [Z37, Z355, side * Z13], s: SIZE_EYE_RING, h: U13 }),
      box({ p: [Z38, Z355, side * Z14], s: SIZE_DOT_032, h: Z18 }),
      box({ p: [Z32, Z3, side * Z135], s: [Z13, Z03, N25], r: ROT_Z_NEG_18, h: Z55 }),
      box({ p: [Z435, Z345, side * N32], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // the short erectile crest: five raised feathers reaching y=.5,
    // far smaller than the hoopoe's fan
    ...[-Z4, -Z2, 0, Z2, Z4].map(tilt =>
      box({ p: [Z28 + tilt * Z07, Z45, 0], s: [N45, N85, Z2], r: [0, 0, tilt], h: Z72 }),
    ),
    // slim straight bill: upper mandible over the lower with the
    // mouth line between, tip reaching x=.5
    cone({ p: [Z452, Z315, 0], s: SIZE_6956, r: [0, 0, -Q - Z1], h: Z5 }),
    cone({ p: [Z448, Z285, 0], s: [N45, Z08, Z05], r: ROT_TIP_X_05, h: Z6 }),
    box({ p: [Z44, Z3, 0], s: [Z11, Z013, N55], r: ROT_Z_NEG_08, h: Z38 }),
    // feathered thighs and ground feet at y=-.5 out to z=+-.5, plus
    // the exaggerated very long straight hind claw behind each foot
    ...both(side => [
      ellipsoidLow({ p: [Z03, -Z3, side * Z17], s: SIZE_THIGH, h: U105, f: Z15 }),
      cone({ p: [-Z1, -Z475, side * Z24], s: [Z03, Z24, Z03], r: ROT_TIP_NEG_X, h: Z42, f: 0 }),
    ]),
    ...groundFeetFine(Z03, Z68, false),
  ]
}

function andorinha(): BufferGeometry[] {
  // Definitive model (round 75): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, streamer tips
  // x=-.5, wings/feet z=+-.5 and feet y=-.5. Barn swallow with a
  // deeply forked tail and long streamers over cream underparts,
  // chestnut throat and dark breast band through shade — against the
  // swift's short shallow fork and scythe wings.
  return [
    ellipsoidFine({ p: [-Z04, Z02, 0], s: [Z5, Z56, Z66], r: [0, 0, Z42], f: Z35 }),
    ellipsoidFine({ p: [Z13, Z04, 0], s: [Z34, Z54, Z62], h: U15, f: Z5 }),
    ellipsoid({ p: POS_NEG141400, s: [Z4, Z28, Z54], r: ROT_Z_35, h: Z82, f: Z45 }),
    ellipsoid({ p: [-Z02, -Z18, 0], s: [Z4, Z22, Z52], h: U155, f: Z3 }),
    ...breastRows(Z26, -Z06, Z32, U158, Z15),
    // long pointed folded wings in covert/panel/primary layers with
    // pointed tips reaching past the tail base — swept, but never the
    // swift's scythe crossing over the tail
    ...foldedWingsFine(0.0, Z3, Z16, Z72),
    ...both(side => [
      box({ p: [-Z38, -Z09, side * Z42], s: [Z2, N45, Z12], r: [0, side * Z12, Z2], h: Z62, f: Z75 }),
      box({ p: [-Z06, Z1, side * Z465], s: [Z32, N35, Z07], r: ROT_Z_16, h: U125, f: Z65 }),
    ]),
    // the deeply forked tail in layered feathers: two long streamers
    // with pale spots and a wide notch, tips reaching x=-.5, pale
    // undertail coverts
    box({ p: [-Z3, -Z12, 0], s: SIZE_165528, r: ROT_Z_20, h: Z76, f: Z85 }),
    ...both(side => [
      box({ p: [-Z37, -Z17, side * Z13], s: [Z18, N45, Z11], r: [0, side * Z28, Z2], h: Z68, f: Z88 }),
      box({ p: [-Z435, -Z21, side * Z21], s: [Z11, Z038, N65], r: [0, side * Z28, Z2], h: Z62, f: Z9 }),
      box({ p: [-0.478, -Z26, side * Z3], s: [0.044, N32, Z05], h: Z58, f: Z9 }),
      box({ p: [-Z39, -Z155, side * Z16], s: [Z06, Z02, N45], r: [0, side * Z28, Z2], h: U165, f: Z88 }),
    ]),
    ellipsoidLow({ p: [-Z28, -Z2, 0], s: VEC39_33, h: U145, f: Z8 }),
    // short neck with feather-scale rows into the round head, crown at
    // y=.5; dark cap, chestnut throat, dark breast band and eye ring
    // through shade
    limbFine({ p: POS_241200, s: [Z2, Z36, Z34], r: ROT_Z_NEG_30, h: U135, f: Z85 }),
    ...neckRows(Z26, Z02, Z01, Z17, Z85, -Z3),
    ellipsoidFine({ p: [Z3, Z35, 0], s: [Z3, Z3, Z48] }),
    box({ p: [Z27, Z46, 0], s: [Z16, N45, Z2], r: ROT_Z_18, h: Z72 }),
    ellipsoidLow({ p: [Z36, Z18, 0], s: [Z16, Z18, Z2], h: Z55 }),
    box({ p: POS_300200, s: SIZE_100730, r: ROT_Z_25, h: Z5, f: Z7 }),
    ...both(side => [
      box({ p: [Z36, Z39, side * Z14], s: SIZE_EYE_RING, h: U13 }),
      box({ p: [Z37, Z39, side * Z15], s: SIZE_DOT_032, h: Z18 }),
      box({ p: [Z34, Z44, side * Z135], s: [Z11, N25, N25], r: ROT_Z_NEG_12, h: Z6 }),
      box({ p: [Z42, Z345, side * Z03], s: SIZE_03501502, h: Z4 }),
    ]),
    // tiny bill over a wide gape: upper/lower mandibles with the
    // mouth line between, tip reaching x=.5
    cone({ p: [Z455, Z31, 0], s: SIZE_696, r: ROT_TIP_X, h: Z42 }),
    cone({ p: [Z45, Z28, 0], s: SIZE_5855, r: [0, 0, -Q + Z08], h: Z52 }),
    box({ p: [Z43, Z295, 0], s: SIZE_13138, h: Z38 }),
    // feathered thighs and short perching feet at y=-.5 out to z=+-.5
    ...both(side =>
      ellipsoidLow({ p: [Z04, -Z3, side * Z17], s: SIZE_182020, h: U125, f: Z15 }),
    ),
    ...groundFeetFine(Z04, Z6, false),
  ]
}

function pardal(): BufferGeometry[] {
  // Definitive model (round 75): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Chunky house sparrow with a
  // huge conical seed bill, black bib, grey crown and chestnut nape
  // through shade, pale wing bar on the folded wings.
  return [
    ellipsoidFine({ p: POS_NEG101200, s: [Z48, Z6, 1.0], r: ROT_Z_30, f: Z35 }),
    ellipsoidFine({ p: [Z08, -Z16, 0], s: [Z34, Z52, Z94], h: U116, f: Z5 }),
    ellipsoid({ p: [-Z2, -Z06, 0], s: [Z38, Z26, Z9], r: ROT_Z_30, h: Z9, f: Z45 }),
    ellipsoid({ p: POS_NEG02N3600, s: [Z42, Z2, Z88], h: U12, f: Z3 }),
    ...breastRows(Z24, -Z14, Z26, U122, Z15),
    // folded wings in covert/panel/primary layers carrying the pale
    // wing bar, dark streaks across each (shade read)
    ...foldedWingsFine(-Z12, Z48, Z34, Z84, U17),
    ...both(side =>
      [[-Z02, Z02], [-Z16, -Z05], [-Z29, -Z12]].map(([x, y]) =>
        box({ p: [x, y, side * Z465], s: [N55, Z18, Z07], r: ROT_Z_18, h: Z55, f: Z65 }),
      ),
    ),
    // short squared tail in layered feathers, tip reaching x=-.5,
    // pale undertail coverts
    ...squaredTail(-Z34, -Z34, Z8, Z55),
    box({ p: [-Z475, -Z4, 0], s: [Z05, N55, Z46], h: Z74, f: Z85 }),
    // short neck with feather-scale rows into the big head, crown at
    // y=.5; grey crown, chestnut nape and eye stripe, pale cheek and
    // eye ring through shade
    limbFine({ p: [Z22, Z14, 0], s: [Z2, Z38, Z38], r: ROT_Z_NEG_30, h: U105, f: Z85 }),
    ...neckRows(Z25, Z02, Z01, Z18, Z9, -Z3),
    ellipsoidFine({ p: [Z27, Z28, 0], s: [Z3, Z4, Z74] }),
    box({ p: [Z27, 0.468, 0], s: [Z18, N45, Z24], r: ROT_Z_10, h: U145 }),
    box({ p: [Z17, Z385, 0], s: [Z1, Z18, Z2], r: ROT_Z_35, h: Z62 }),
    ...both(side => [
      box({ p: [Z26, Z42, side * Z15], s: [Z16, N45, Z03], r: ROT_Z_08, h: Z62 }),
      box({ p: [Z33, Z29, side * Z12], s: [Z14, Z12, Z03], h: U14 }),
      box({ p: [Z36, Z38, side * Z13], s: SIZE_EYE_RING, h: U13 }),
      box({ p: [Z37, Z38, side * Z14], s: SIZE_DOT_032, h: Z18 }),
      box({ p: [Z42, Z375, side * Z04], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // the black bib down the throat and upper breast in layered
    // feather rows (shade read)
    ellipsoidLow({ p: POS_320800, s: [Z18, Z3, Z18], h: Z3, f: Z8 }),
    ...TRIO.map(i =>
      box({ p: [Z3 - i * Z03, -Z04 - i * Z1, 0], s: [Z1, Z09, Z17 - i * Z03], r: ROT_Z_20, h: Z34 + i * Z05, f: Z65 }),
    ),
    // the huge conical seed bill: deep upper mandible with culmen
    // ridge over the lower, mouth line between, tip reaching x=.5
    cone({ p: [Z435, Z3, 0], s: SIZE_131313, r: [0, 0, -Q - Z08], h: Z5 }),
    cone({ p: [Z43, Z24, 0], s: [Z1, Z11, Z11], r: ROT_TIP_X_P05, h: Z6 }),
    box({ p: [Z425, Z3, 0], s: [Z14, Z014, Z11], r: ROT_Z_NEG_05, h: Z38 }),
    box({ p: POS_423850, s: [Z12, Z03, Z05], r: ROT_Z_NEG_15, h: Z68 }),
    // feathered thighs and short hopping feet at y=-.5 out to z=+-.5
    ...both(side =>
      ellipsoidLow({ p: [Z03, -Z31, side * Z17], s: SIZE_THIGH, h: U102, f: Z15 }),
    ),
    ...groundFeetFine(Z03, Z68, false),
  ]
}

function tentilhao(): BufferGeometry[] {
  // Definitive model (round 76): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Chaffinch with a slate-blue cap
  // and nape over a pink face/breast, chestnut back, olive rump, two
  // broad white wing bars and white outer tail edges through shade.
  return [
    ...passerineBody(U122, Z78, U124, Z04, U128, U11, Z52, Z44),
    box({ p: [-Z3, Z02, 0], s: [Z16, Z1, Z34], r: ROT_Z_18, h: U105, f: Z6 }),
    // folded wings in covert/panel/primary layers carrying the two
    // exaggerated broad white bars, dark streaks across each
    ...foldedWingsFine(-Z18, Z18, -Z14, Z62, U19),
    ...both(side => [
      box({ p: [-Z18, -Z03, side * Z465], s: [Z08, Z2, Z07], r: ROT_Z_18, h: U185, f: Z65 }),
      box({ p: [-Z3, -Z1, side * Z465], s: SIZE_5167, r: ROT_Z_18, h: Z45, f: Z65 }),
    ]),
    // forked tail in layered feathers with white outer edges
    ...forkedTailFine(Z66, U19, -Z06, Z02),
    // short neck with feather-scale rows into the head, crown at
    // y=.5; slate cap/nape, pink cheek and eye ring through shade
    limbFine({ p: POS_241800, s: [Z2, Z44, Z24], r: ROT_Z_NEG_30, h: U112, f: Z85 }),
    ...neckRows(Z25, Z02, Z01, Z18, Z8, -Z3),
    ellipsoidFine({ p: [Z34, Z37, 0], s: [Z2, Z24, Z13] }),
    box({ p: [Z3, 0.468, 0], s: [Z16, Z04, Z14], r: ROT_Z_10, h: Z55 }),
    box({ p: [Z17, Z38, 0], s: SIZE_102026, r: ROT_Z_35, h: Z58 }),
    ...both(side => [
      box({ p: [Z33, Z28, side * Z155], s: [Z14, Z13, Z03], h: U13 }),
      box({ p: [Z37, Z4, side * Z15], s: SIZE_EYE_RING, h: U135 }),
      box({ p: [Z38, Z4, side * Z16], s: SIZE_DOT_032, h: Z18 }),
      box({ p: [Z42, Z375, side * Z04], s: SIZE_NOSTRIL, h: Z4 }),
    ]),
    // stout conical seed bill, smaller than the sparrow's: upper/
    // lower mandibles with culmen ridge and mouth line, tip x=.5
    cone({ p: [Z445, Z33, 0], s: [Z13, Z11, Z12], r: ROT_TIP_X_05, h: Z62 }),
    cone({ p: [Z445, Z28, 0], s: [Z08, Z09, N85], r: ROT_TIP_X_P05, h: Z68 }),
    box({ p: [Z435, Z305, 0], s: [Z12, Z014, Z1], r: ROT_Z_NEG_05, h: Z45 }),
    box({ p: [Z43, Z38, 0], s: [Z1, Z03, N45], r: ROT_Z_NEG_15, h: Z78 }),
    // feathered thighs and short perching feet at y=-.5 out to z=+-.5
    ...passerineFeet(U11, Z66),
  ]
}

function canario(): BufferGeometry[] {
  // Definitive model (round 76): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Plain yellow-green canary with
  // a streaked back, plain pale breast, long folded wings with no
  // wing bar and a deeply forked tail, through shade.
  return [
    ...passerineBody(U118, Z92, U122, U108, U124, Z42, 1.56, Z54),
    // quiet dark streaks on the back through shade, breast stays plain
    ...[-Z14, -Z05, Z05, Z14].map(z =>
      box({ p: [-Z16, Z13, z], s: SIZE_363545, r: ROT_Z_20, h: Z62, f: Z5 }),
    ),
    // long folded wings in covert/panel/primary layers reaching the
    // tail base, no wing bar, fine streaks across each
    ...foldedWingsFine(Z14, Z16, Z72, Z88),
    ...both(side =>
      [[-Z04, 0.0], [-Z18, -Z07], [-Z31, -Z14]].map(([x, y]) =>
        box({ p: [x, y, side * Z465], s: [N45, Z15, Z07], r: ROT_Z_20, h: Z66, f: Z65 }),
      ),
    ),
    // the deeply forked tail in layered feathers, wide central notch
    ...forkedTailFine(Z8, Z72, Z24, Z19),
    // short neck with feather-scale rows into the plain round head,
    // crown at y=.5; crown streaks and pale eye ring through shade
    limbFine({ p: [Z22, Z12, 0], s: SIZE_223832, r: ROT_Z_NEG_30, h: U108, f: Z85 }),
    ...neckRows(Z25, Z02, Z01, Z18, Z92, -Z3),
    ellipsoidFine({ p: [Z32, Z4, 0], s: [Z18, Z2, Z13] }),
    ...OFFSETS_07.map(z =>
      box({ p: [Z28, Z465, z], s: [Z16, Z04, N35], r: ROT_Z_10, h: Z7 }),
    ),
    ...both(side => [
      box({ p: [Z35, Z36, side * Z155], s: [Z1, Z1, Z03], h: U12 }),
      box({ p: [Z37, Z4, side * Z15], s: SIZE_EYE_RING, h: U155 }),
      box({ p: [Z38, Z4, side * Z16], s: SIZE_DOT_032, h: Z18 }),
      box({ p: [Z42, Z375, side * N35], s: SIZE_NOSTRIL, h: Z45 }),
    ]),
    // short pointed conical bill: upper/lower mandibles with culmen
    // ridge and mouth line between, tip reaching x=.5
    cone({ p: [Z46, Z335, 0], s: [N55, Z08, N55], r: ROT_TIP_X_05, h: Z7 }),
    cone({ p: [Z45, Z285, 0], s: [Z06, Z08, N65], r: ROT_TIP_X_P05, h: Z76 }),
    box({ p: [Z44, Z305, 0], s: [Z11, Z014, Z09], r: ROT_Z_NEG_05, h: Z5 }),
    box({ p: [Z435, Z37, 0], s: [Z09, N28, Z04], r: ROT_Z_NEG_15, h: Z85 }),
    // feathered thighs and short perching feet at y=-.5 out to z=+-.5
    ...passerineFeet(U108, Z72),
  ]
}

function pintassilgo(): BufferGeometry[] {
  // Definitive model (round 76): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Goldfinch with a huge dark face
  // mask, pale cheeks, dark crown/nape, near-black folded wings with
  // one broad pale bar and a long pointed bill, through shade.
  return [
    ...passerineBody(U124, Z94, U126, Z18, U13, Z58, 1.44, Z58),
    // near-black folded wings in covert/panel/primary layers with
    // the one exaggerated broad pale bar across each
    ...foldedWingsFine(-Z12, Z32, Z3, Z34, U195),
    ...both(side => [
      box({ p: [-Z1, -Z08, side * Z465], s: [Z13, Z14, Z07], r: ROT_Z_18, h: U195, f: Z65 }),
      box({ p: [-Z3, -Z1, side * Z465], s: SIZE_5167, r: ROT_Z_18, h: Z24, f: Z65 }),
    ]),
    // forked dark tail in layered feathers with pale tip spots
    ...forkedTailFine(Z36, 1.8, -Z03, Z12),
    // short neck with feather-scale rows into the head, crown at
    // y=.5; pale cheeks, dark crown/nape and eye ring through shade
    limbFine({ p: [Z22, Z12, 0], s: SIZE_223832, r: ROT_Z_NEG_30, h: U114, f: Z85 }),
    ...neckRows(Z25, Z02, Z01, Z18, Z7, -Z3),
    ellipsoidFine({ p: [Z27, Z29, 0], s: [Z26, Z42, Z3] }),
    box({ p: [Z26, Z465, 0], s: [Z18, Z04, Z3], r: ROT_Z_10, h: Z34 }),
    box({ p: [Z17, Z38, 0], s: SIZE_102026, r: ROT_Z_35, h: Z34 }),
    ...both(side => [
      box({ p: [Z3, Z32, side * Z1], s: [Z15, Z17, Z03], h: U17 }),
      box({ p: [Z37, Z42, side * Z1], s: SIZE_EYE_RING, h: U16 }),
      box({ p: [Z38, Z42, side * Z11], s: SIZE_DOT_032, h: Z16 }),
      box({ p: [Z42, Z36, side * N35], s: SIZE_NOSTRIL, h: Z35 }),
    ]),
    // the huge dark face mask around the bill base through shade
    ellipsoidLow({ p: [Z37, Z28, 0], s: [Z18, Z3, Z3], h: Z28 }),
    // long pointed conical bill for thistle seeds: upper/lower
    // mandibles with culmen ridge and mouth line, tip reaching x=.5
    cone({ p: [Z435, Z315, 0], s: SIZE_5135, r: ROT_TIP_X_05, h: U125 }),
    cone({ p: [Z445, Z27, 0], s: [N55, Z09, Z06], r: ROT_TIP_X_P05, h: U11 }),
    box({ p: [Z435, Z29, 0], s: [Z12, Z014, N85], r: ROT_Z_NEG_05, h: Z6 }),
    box({ p: [Z43, Z365, 0], s: [Z1, N28, Z04], r: ROT_Z_NEG_15, h: U135 }),
    // feathered thighs and short perching feet at y=-.5 out to z=+-.5
    ...passerineFeet(U114, Z66),
  ]
}

function beijaFlor(): BufferGeometry[] {
  // Definitive model (round 77): smoother masses and secondary anatomy
  // inside the same envelope — wing tips/crown y=.5, bill x=.5, tail
  // x=-.5, wings/feet z=+-.5 and tiny feet y=-.5. Hovering hummingbird
  // with raised layered wings, dark gorget scale rows over a pale
  // breast and a needle bill, through shade.
  return [
    ellipsoidFine({ p: [-Z08, -Z04, 0], s: [Z52, Z4, Z48], r: ROT_Z_45, f: Z35 }),
    ellipsoidFine({ p: [Z08, -Z04, 0], s: [Z36, Z46, Z44], h: U12, f: Z5 }),
    ellipsoid({ p: POS_NEG160800, s: [Z4, Z26, Z44], r: ROT_Z_45, h: Z82, f: Z45 }),
    ellipsoid({ p: [-Z06, -Z24, 0], s: [Z4, Z24, Z42], h: U124, f: Z3 }),
    ...breastRows(Z18, -Z12, Z3, U13, Z35),
    // dark gorget in overlapping scale rows over the pale breast
    ...TRIO.map(i =>
      box({ p: [Z2 - i * N35, Z1 - i * Z09, 0], s: [Z07, Z08, Z3 - i * Z05], r: ROT_Z_NEG_35, h: Z36 + i * Z06, f: Z8 }),
    ),
    // raised wings in covert/panel/primary layers, tips at y=.5/z=+-.5
    ...both(side => [
      ellipsoidFine({ p: [-Z04, Z16, side * Z3], s: [Z46, Z32, Z24], r: [side * -Z5, 0, Z25], h: U124, f: Z9 }),
      box({ p: [-Z12, Z24, side * Z38], s: [Z36, Z16, Z1], r: [side * -Z5, 0, Z3], h: U118, f: Z92 }),
      ellipsoidLow({ p: [-Z18, Z34, side * Z36], s: [Z38, Z22, Z16], r: [side * -Z45, 0, Z3], h: U132, f: Z95 }),
      ...TRIO.map(i =>
        box({
          p: [-Z02 - i * Z09, Z3 + i * N45, side * (Z4 + i * Z01)],
          s: [Z2, N45, Z09],
          r: [side * -Z55, 0, Z45],
          h: i === 1 ? Z72 : U128,
          f: Z95,
        }),
      ),
      ...[0, 1].map(i =>
        box({ p: [Z02 - i * Z12, Z14 + i * Z1, side * Z43], s: [Z12, Z07, Z06], r: [side * -Z5, 0, Z28], h: U142, f: Z9 }),
      ),
    ]),
    // forked tail in layered feathers with pale tip spots
    ...forkedTailFine(Z62, U13, Z02),
    // short neck with feather-scale rows into the head, crown at y=.5
    limbFine({ p: [Z18, Z14, 0], s: [Z2, Z34, Z3], r: ROT_Z_NEG_35, h: Z62, f: Z85 }),
    ...neckRows(Z2, Z06, Z01, Z22, Z48, -Z35),
    ellipsoidFine({ p: [Z25, Z32, 0], s: [Z28, Z34, Z3] }),
    box({ p: [Z23, Z465, 0], s: [Z18, Z05, Z2], r: ROT_Z_10, h: Z66 }),
    ...both(side => [
      box({ p: [Z3, Z3, side * Z145], s: [Z12, Z1, Z03], h: U128 }),
      box({ p: [Z32, Z38, side * Z14], s: SIZE_045045025, h: U15 }),
      box({ p: [Z33, Z38, side * Z15], s: SIZE_DOT_032, h: Z16 }),
      box({ p: [Z36, Z335, side * Z03], s: [Z05, Z014, N18], h: Z35 }),
    ]),
    // the exaggerated needle bill: upper/lower mandibles with culmen
    // ridge and mouth line between, tip reaching x=.5
    cone({ p: [Z4, Z325, 0], s: [Z05, Z2, Z05], r: [0, 0, -Q - Z03], h: Z3 }),
    cone({ p: [Z395, Z295, 0], s: [Z04, Z19, Z04], r: [0, 0, -Q + Z03], h: Z42 }),
    box({ p: [Z4, Z31, 0], s: [Z18, Z012, N28], h: Z5 }),
    box({ p: [Z38, Z35, 0], s: [Z12, Z02, Z03], r: ROT_Z_NEG_06, h: Z55 }),
    // almost-hidden tiny legs and feet at y=-.5 out to z=+-.5
    ...both(side => [
      ellipsoidLow({ p: [Z02, -Z34, side * Z12], s: [Z16, Z18, Z16], h: U105, f: Z15 }),
      limbFine({ p: [Z02, -Z43, side * Z12], s: [N35, Z14, N35], h: Z45, f: 0 }),
      box({ p: [Z05, -Z48, side * Z3], s: [Z14, Z04, Z4], h: Z45, f: 0 }),
      ...[-Z4, 0, Z4].map(a =>
        box({ p: [Z09, -Z475, side * Z28 + a * Z14], s: [Z14, Z04, Z05], r: [0, -a * Z6, 0], h: Z4, f: 0 }),
      ),
      box({ p: [-Z02, -Z475, side * Z24], s: [Z1, Z04, Z05], h: Z4, f: 0 }),
    ]),
  ]
}

function garca(): BufferGeometry[] {
  // Definitive model (round 77): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, bill x=.5, tail x=-.5,
  // wings/feet z=+-.5 and feet y=-.5. Heron with the neck folded back
  // in an S (not the stork's straight neck), dagger bill, crest plumes
  // and long wading legs, through shade.
  return [
    ellipsoidFine({ p: [-Z14, -Z02, 0], s: [Z66, Z36, Z72], r: ROT_Z_10, f: Z35 }),
    ellipsoidFine({ p: [Z08, -Z04, 0], s: [Z38, Z4, Z66], h: U114, f: Z45 }),
    ellipsoid({ p: POS_NEG160800, s: [Z54, Z22, Z68], r: ROT_Z_10, h: Z84, f: Z45 }),
    ellipsoid({ p: POS_NEG081800, s: [Z56, Z22, Z7], h: U118, f: Z3 }),
    ...breastRows(Z24, -Z12, Z42, U122, Z1),
    // long loose breast plumes hanging over the folded neck base
    ...strands(Z26, -Z28, Z03, Z24, U128),
    // folded grey wings in covert/panel/primary layers, dark shoulder bar
    ...foldedWingsFine(-Z02, Z3, Z14, Z8, Z44),
    ...both(side =>
      [[-Z02, Z12], [-Z2, Z03]].map(([x, y]) =>
        box({ p: [x, y, side * Z465], s: SIZE_071407, r: ROT_Z_14, h: Z6, f: Z65 }),
      ),
    ),
    // short squared tail in layered feathers with pale undertail coverts
    ...squaredTail(-0.364, 0.0, Z84, Z22),
    // the folded S-neck in three tapered segments with feather-scale
    // rows along its front — the heron read against the stork
    limbFine({ p: [Z18, Z08, 0], s: [Z2, Z36, Z3], r: ROT_Z_NEG_35, h: U108, f: Z85 }),
    limbFine({ p: [Z14, Z26, 0], s: [Z18, Z32, Z28], r: ROT_Z_55, h: U104, f: Z9 }),
    limbFine({ p: [Z24, Z34, 0], s: [Z16, Z2, Z24], r: [0, 0, -Z85], h: U102, f: Z95 }),
    ...[[Z27, Z12], [Z24, Z24], [Z18, Z34], [Z24, Z42]].map(([x, y]) =>
      box({ p: [x, y, 0], s: [N35, Z07, Z15], r: ROT_Z_NEG_30, h: U12, f: Z88 }),
    ),
    // head with dark crown/eye stripe and crest plumes, crown at y=.5
    ellipsoidFine({ p: [Z33, Z38, 0], s: [Z28, Z16, Z26] }),
    box({ p: [Z3, 0.438, 0], s: [Z18, Z11, Z13], r: [0, 0, Z06], h: Z4 }),
    ...both(side => [
      box({ p: [Z35, Z45, side * N85], s: [Z12, N28, Z015], h: Z28 }),
      box({ p: [Z36, Z465, side * Z08], s: [N45, N45, Z02], h: U145 }),
      box({ p: [Z37, Z465, side * Z09], s: [N32, N32, Z02], h: Z16 }),
      box({ p: [Z41, Z44, side * Z04], s: [Z06, Z03, Z02], h: U135 }),
      cone({ p: [Z17, Z44, side * N45], s: [Z022, Z22, Z022], r: [0, 0, U115], h: Z34 }),
      cone({ p: [Z19, Z42, side * Z06], s: [N18, Z16, N18], r: [0, 0, U135], h: Z42 }),
    ]),
    // the straight dagger bill: upper/lower mandibles with culmen
    // ridge, nostril grooves and mouth line, tip reaching x=.5
    cone({ p: [Z425, Z43, 0], s: [Z07, Z15, Z07], r: [0, 0, -Q - Z04], h: Z6 }),
    cone({ p: [Z42, Z405, 0], s: [Z04, Z14, N45], r: [0, 0, -Q + Z02], h: Z72 }),
    box({ p: [Z42, 0.418, 0], s: [Z14, Z014, Z05], h: Z48 }),
    box({ p: [Z42, Z455, 0], s: [Z11, Z02, N35], r: ROT_Z_NEG_08, h: Z85 }),
    // stilt legs with splayed three-toed feet (round 95 helper)
    ...stiltLegs(Z98, Z58),
  ]
}

function ursoNegro(): BufferGeometry[] {
  // Definitive model (round 77): smoother masses and secondary anatomy
  // inside the same envelope — level back/ears y=.5, muzzle x=.5, rump
  // x=-.5, feet y=-.5 and outer faces z=+-.5. Straight-backed black
  // bear (no shoulder hump) with tall round ears, a long pale muzzle
  // and plantigrade feet with curved climbing claws, through shade.
  return [
    ellipsoidFine({ p: POS_NEG100800, s: [Z72, Z46, Z56], f: Z35 }),
    ellipsoid({ p: [-Z34, Z08, 0], s: [Z32, Z5, Z58], h: Z96, f: Z3 }),
    ellipsoid({ p: POS_NEG080800, s: [Z6, Z2, Z5], h: Z9, f: Z3 }),
    // the level back, highest along the whole spine — no hump
    ellipsoidFine({ p: [-Z1, Z39, 0], s: [Z72, Z22, Z44], h: U105, f: Z45 }),
    ellipsoid({ p: [Z16, Z18, 0], s: [Z36, Z44, Z54], h: U102, f: Z45 }),
    // guard-hair ridge rows along the level back and shaggy flank skirt
    ...[-Z36, -Z2, -Z04, Z12].map(x =>
      box({ p: [x, Z455, 0], s: SIZE_100730, r: ROT_Z_15, h: U112, f: Z6 }),
    ),
    ...both(side => [
      box({ p: [-Z12, -Z16, side * Z45], s: [Z58, Z34, Z1], h: Z86, f: Z5 }),
      ...XS_301206.map(x =>
        box({ p: [x, -Z3, side * Z46], s: [Z07, Z18, Z08], r: ROT_Z_12, h: Z78, f: Z55 }),
      ),
      // shoulder and hip muscles over the column legs
      ellipsoidLow({ p: [Z18, -Z12, side * Z38], s: SIZE_243620, h: Z97, f: Z12 }),
      ellipsoidLow({ p: [-Z3, -Z1, side * Z38], s: [Z28, Z38, Z2], h: Z97, f: Z12 }),
    ]),
    // neck fold into the smaller head in a straight profile
    box({ p: [Z24, Z2, 0], s: [Z08, Z42, Z56], r: ROT_Z_20, h: Z88, f: Z8 }),
    ellipsoidFine({ p: [Z33, Z24, 0], s: [Z25, Z34, Z42] }),
    box({ p: [Z3, Z36, 0], s: [Z18, Z08, Z34], r: ROT_Z_12, h: U106 }),
    ...both(side => [
      // cheek ruff in fur strands and brow over the eye ring
      box({ p: [Z26, Z08, side * Z22], s: [Z16, Z26, Z08], r: ROT_Z_15, h: Z9 }),
      box({ p: [Z4, Z32, side * Z13], s: SIZE_0903510, h: U118 }),
      box({ p: [Z42, Z27, side * Z16], s: SIZE_050506, h: U135 }),
      box({ p: [Z43, Z27, side * Z18], s: SIZE_03603604, h: Z24 }),
      // tall round ears with pale inner ear, tips at y=.5
      ellipsoidLow({ p: [Z24, Z41, side * Z2], s: [Z16, Z18, Z15], h: Z82 }),
      box({ p: [Z29, Z42, side * Z2], s: SIZE_061008, h: U15 }),
      cone({ p: [Z2, Z44, side * Z2], s: SIZE_051205, r: ROT_Z_50, h: Z9 }),
    ]),
    // the long pale muzzle: upper/lower jaw, nose, nostrils, mouth line
    box({ p: [Z43, Z14, 0], s: [Z14, Z15, Z24], h: U155 }),
    box({ p: [Z42, -Z01, 0], s: [Z13, Z08, Z2], h: U138 }),
    box({ p: [Z485, Z19, 0], s: [Z03, Z07, Z13], h: Z32 }),
    box({ p: [Z44, N35, 0], s: [Z12, N16, Z2], h: Z55 }),
    ...both(side =>
      box({ p: [Z49, Z15, side * Z04], s: SIZE_0203504, h: Z18 }),
    ),
    // very short tail hidden in the rump at the rear face
    ellipsoidLow({ p: [-Z44, Z12, 0], s: [Z12, Z18, Z18], h: Z86, f: Z8 }),
    // column legs with wrist/ankle joints, plantigrade feet, toe rows
    // and curved climbing claws, feet at y=-.5 out to z=+-.5
    ...bearLegs(Z11, Z11),
  ]
}

function tamandua(): BufferGeometry[] {
  // Definitive model (round 78): smoother masses and secondary anatomy
  // inside the same envelope — snout x=.5, tail plume x=-.5/y=.5, feet
  // y=-.5 and outer faces z=+-.5. Giant anteater: segmented toothless
  // tube, dark diagonal shoulder band with pale borders, guard-hair
  // rows over the arched back and a layered bushy tail plume.
  return [
    ellipsoidFine({ p: POS_NEG080200, s: [Z62, Z52, Z72], f: Z35 }),
    ellipsoid({ p: [Z14, 0, 0], s: [Z34, Z5, Z68], f: Z45 }),
    box({ p: [-Z06, -Z18, 0], s: [Z56, Z3, Z62], h: U112, f: Z3 }),
    ellipsoidFine({ p: [-Z1, Z22, 0], s: [Z56, Z3, Z58], h: U103, f: Z45 }),
    // guard-hair ridge rows along the arched back
    ...XS_NEG301402.map(x =>
      box({ p: [x, Z36, 0], s: SIZE_100730, r: ROT_Z_18, h: U112, f: Z6 }),
    ),
    ...both(side => [
      // shaggy flank skirt with hanging strands
      ...[-Z24, -Z02].map(x =>
        box({ p: [x, -Z28, side * Z46], s: SIZE_071608, r: ROT_Z_12, h: Z8, f: Z55 }),
      ),
      // the diagnostic diagonal band, pale borders on both edges
      box({ p: [Z06, Z02, side * Z38], s: [Z07, Z34, Z08], r: [0, 0, -Z48], h: Z34, f: Z5 }),
      ...[-1, 1].map(t =>
        box({
          p: [Z06 + t * 0.067, Z02 - t * N35, side * Z385],
          s: [Z03, Z3, Z09],
          r: [0, 0, -Z48],
          h: U138,
          f: Z5,
        }),
      ),
      // cheek flowing into the small head
      box({ p: [Z2, Z02, side * Z19], s: SIZE_142008, h: Z9 }),
    ]),
    box({ p: [Z18, Z1, 0], s: [Z12, Z34, Z44], r: ROT_Z_NEG_30, h: Z92, f: Z8 }),
    ellipsoidFine({ p: POS_24140, s: [Z24, Z34, Z4] }),
    box({ p: [Z26, Z28, 0], s: [Z16, Z07, Z3], r: ROT_Z_15, h: U105 }),
    ...eyeFine(Z3, Z2, Z17),
    ...roundEars(Z17, Z34, Z18, Z78, U135),
    // the long toothless tube in two tapering segments with rings,
    // nostrils and the tiny mouth at the tip
    cone({ p: [Z34, Z04, 0], s: [Z24, Z28, Z24], r: ROT_TIP_X, h: Z96 }),
    cone({ p: [Z42, Z03, 0], s: [Z16, Z16, Z16], r: ROT_TIP_X, h: Z9 }),
    ...[Z38, Z45].map(x =>
      box({ p: [x, N35, 0], s: [N25, Z15, Z15], h: Z78 }),
    ),
    box({ p: [Z485, Z03, 0], s: [Z03, Z09, Z11], h: Z45 }),
    ...both(side =>
      box({ p: [Z49, N45, side * N35], s: [Z02, Z03, N35], h: Z18 }),
    ),
    box({ p: [Z47, -Z015, 0], s: [Z05, Z014, Z07], h: Z5 }),
    // enormous bushy tail: layered plume, flank panels, rear strands
    ellipsoid({ p: [-Z38, Z08, 0], s: [Z24, Z84, Z38], h: Z9 }),
    ellipsoid({ p: [-Z34, -Z08, 0], s: [Z3, Z52, Z34], h: U108 }),
    ellipsoidLow({ p: [-Z36, Z3, 0], s: [Z2, Z36, Z3], h: Z8 }),
    box({ p: [-Z4, Z4, 0], s: SIZE_121020, r: ROT_Z_30, h: Z75 }),
    ...both(side => [
      box({ p: [-Z395, Z05, side * Z2], s: [Z16, Z62, Z08], r: ROT_Z_08, h: Z82 }),
      ...[-Z22, 0, Z22].map(y =>
        box({ p: [-Z43, y, side * Z21], s: SIZE_101607, r: ROT_Z_25, h: Z7 }),
      ),
    ]),
    ...[-Z24, 0, Z24].flatMap(y => strands(-Z455, y, Z09, Z24, Z68, Z05)),
    // strong forelegs with long digging claws, slimmer hind claws
    ...pawsFine(Z16, -Z28, Z17, [Z16, Z09]),
  ]
}

function crocodiliano(): BufferGeometry[] {
  // Definitive model (round 78): smoother masses and secondary anatomy
  // inside the same envelope — snout x=.5, tail x=-.5, dorsal scutes
  // y=.5, belly/feet y=-.5 and outer faces z=+-.5. Flattened armoured
  // crocodilian with raised eye turrets/nostrils, interlocking teeth
  // along the closed jaw and a banded tapering tail with a crest.
  return [
    ellipsoidFine({ p: [-Z08, -Z3, 0], s: [Z68, Z38, Z92], f: Z3 }),
    box({ p: POS_NEG080200, s: [Z62, Z24, Z8], h: Z94, f: Z35 }),
    ellipsoid({ p: [-Z06, -Z4, 0], s: [Z62, Z2, Z72], h: U128, f: Z25 }),
    ellipsoid({ p: [-Z12, 0, 0], s: [Z56, Z18, Z68], h: U102, f: Z4 }),
    // flank scale rows in two staggered bands
    ...scaleRows(XS_32180410, -Z16, Z46, Z82),
    // two rows of tall dorsal scutes plus a lower lateral row
    ...XS_34200608.flatMap(x =>
      both(side =>
        cone({ p: [x, Z32, side * Z16], s: [Z11, Z36, Z11], h: Z64, f: Z55 }),
      ),
    ),
    ...[-Z27, -Z13, Z01].flatMap(x =>
      both(side =>
        cone({ p: [x, Z22, side * Z3], s: [Z09, Z24, Z09], h: Z72, f: Z5 }),
      ),
    ),
    box({ p: [Z2, -Z08, 0], s: [Z1, Z34, Z56], r: ROT_Z_15, h: Z86, f: Z8 }),
    // broad head, long snout, closed upper/lower jaw with hinge muscle
    ellipsoidFine({ p: VEC39_1, s: [Z36, Z34, Z52], f: Z9 }),
    box({ p: [Z42, -Z2, 0], s: [Z16, Z18, Z36], h: Z96 }),
    box({ p: [Z4, -Z38, 0], s: [Z2, Z12, Z42], h: U118, f: Z9 }),
    box({ p: [Z46, -Z34, 0], s: SIZE_08083, h: U125, f: Z9 }),
    ...[Z34, Z42].map(x =>
      box({ p: [x, -Z095, 0], s: [Z07, Z05, Z24], h: Z8 }),
    ),
    ...both(side => [
      ellipsoidLow({ p: [Z22, -Z28, side * Z24], s: [Z18, Z22, Z16], h: Z88, f: Z9 }),
      // raised eye turret with brow ridge; nostril bump with slit
      ellipsoidLow({ p: [Z26, Z08, side * Z18], s: SIZE_162616, h: Z9 }),
      box({ p: [Z28, Z18, side * Z18], s: [Z12, Z05, Z14], h: Z72 }),
      ellipsoidLow({ p: [Z44, -Z08, side * Z11], s: [Z12, Z12, Z12], h: Z88 }),
      box({ p: [Z49, -Z06, side * Z11], s: [Z02, Z03, Z04], h: Z2 }),
    ]),
    ...eyeFine(Z3, Z14, Z24),
    // pale teeth alternating along both closed jaw lines
    ...[Z3, Z37, Z44].flatMap(x =>
      both(side =>
        cone({ p: [x, -Z34, side * Z2], s: [N35, Z12, N35], r: ROT_TIP_DOWN, h: U155, f: Z9 }),
      ),
    ),
    ...[Z335, Z405, Z465].flatMap(x =>
      both(side =>
        cone({ p: [x, -Z36, side * Z17], s: SIZE_030903, h: U15, f: Z9 }),
      ),
    ),
    // muscular tapering tail with bands and a dorsal crest
    box({ p: POS_NEG34N24, s: [Z3, Z34, Z46], h: Z92, f: Z8 }),
    cone({ p: [-Z4, -Z28, 0], s: [Z3, Z2, Z3], r: ROT_TIP_NEG_X, h: Z88 }),
    box({ p: POS_NEG36N26, s: [Z05, Z3, Z34], h: Z78, f: Z85 }),
    box({ p: [-Z44, -Z27, 0], s: [Z05, Z24, Z24], h: Z78, f: Z9 }),
    ...[-Z3, -Z38, -Z45].map((x, i) =>
      cone({ p: [x, Z02 - i * Z02, 0], s: [Z09, Z28 - i * Z04, Z07], h: Z66, f: Z8 }),
    ),
    // short splayed legs, foot panels and clawed toes at the side faces
    ...[Z2, -Z3].flatMap(x =>
      both(side => [
        box({ p: [x, -Z34, side * Z38], s: [Z2, Z28, Z24], h: Z78, f: 0 }),
        box({ p: [x + Z02, -Z47, side * Z42], s: [Z26, Z06, Z16], h: U105, f: 0 }),
        ...OFFSETS_05.flatMap(dz => [
          box({ p: [x + Z16, -Z475, side * Z42 + dz], s: [Z08, Z05, N45], h: U115, f: 0 }),
          cone({ p: [x + Z22, -Z475, side * Z42 + dz], s: SIZE_030703, r: ROT_TIP_X, h: Z5, f: 0 }),
        ]),
      ]),
    ),
  ]
}

function jaguar(): BufferGeometry[] {
  // Definitive model (round 78): smoother masses and secondary anatomy
  // inside the same envelope — crown/ears y=.5, muzzle x=.5, tail
  // x=-.5, paws y=-.5 and outer faces z=+-.5. Stocky rosetted jaguar
  // (manchas coat) with an oversized head and jaws, whisker pads,
  // cheek ruffs and a short thick banded tail — not the tiger.
  return [
    ellipsoidFine({ p: [-Z1, -Z2, 0], s: [Z64, Z46, 1.0], f: Z35 }),
    ellipsoid({ p: [Z13, -Z16, 0], s: [Z36, Z44, Z94], f: Z45 }),
    ellipsoid({ p: [-Z34, -Z18, 0], s: [Z28, Z38, Z9], h: Z97, f: Z3 }),
    ellipsoid({ p: POS_NEG08N34, s: [Z56, Z28, Z84], h: U124, f: Z3 }),
    ellipsoidFine({ p: POS_NEG12P02, s: [Z58, Z16, Z84], h: U104, f: Z45 }),
    ...backRows([-Z32, -Z16, 0, Z14], Z12),
    ...both(side => [
      // cheek ruff and brow over the eye ring
      box({ p: [Z23, -Z02, side * Z28], s: [Z14, Z34, Z1], r: ROT_Z_15, h: U112 }),
      box({ p: [Z42, Z22, side * Z17], s: VEC39_19, h: U115 }),
      // whisker pad on the wide muzzle
      box({ p: [Z47, Z04, side * Z15], s: VEC39_20, h: U13 }),
      box({ p: [Z49, Z16, side * N45], s: SIZE_0203504, h: Z18 }),
    ]),
    // thick neck, pale throat and the huge broad head
    box({ p: [Z21, -Z02, 0], s: [Z2, Z3, Z68], r: ROT_Z_NEG_25, f: Z8 }),
    ellipsoidLow({ p: [Z27, -Z12, 0], s: [Z2, Z3, Z42], h: U13, f: Z85 }),
    ellipsoidFine({ p: [Z32, -Z02, 0], s: [Z36, Z76, Z88] }),
    box({ p: [Z33, Z28, 0], s: [Z2, Z08, Z4], r: ROT_Z_10, h: U105 }),
    ...eyeFine(Z44, Z16, Z18),
    ...roundEars(Z22, Z41, Z22, Z7, U145),
    // wide muzzle, heavy jaw, nose, mouth line and pale chin
    box({ p: [Z44, -Z08, 0], s: [Z12, Z26, Z62], h: U118 }),
    box({ p: [Z43, -Z08, 0], s: [Z14, Z14, Z36], h: U13 }),
    box({ p: [Z46, -Z14, 0], s: [Z08, Z06, Z2], h: U14 }),
    box({ p: [Z485, Z16, 0], s: [Z03, Z07, Z16], h: Z42 }),
    box({ p: [Z46, -Z015, 0], s: [Z08, N16, Z28], h: Z55 }),
    // short thick tail in segments with dark bands, tip at x=-.5
    ellipsoidLow({ p: [-Z4, Z1, 0], s: [Z16, Z24, Z26], h: Z95 }),
    box({ p: [-Z4, Z02, 0], s: [Z13, Z24, Z22], r: ROT_Z_15, h: Z96 }),
    box({ p: [-Z44, -Z16, 0], s: [Z1, Z16, Z22], r: ROT_Z_NEG_10, h: Z9 }),
    ...[-Z02, -Z18].map(y =>
      box({ p: [-Z45, y, 0], s: [Z1, Z05, Z21], h: Z5 }),
    ),
    // column forelegs, powerful hindquarters and huge paws
    ...pawsFine(Z2, -Z3, Z21, [Z07, Z07]),
  ]
}

function leopardo(): BufferGeometry[] {
  // Definitive model (round 79): smoother masses and secondary anatomy
  // inside the same envelope — ears y=.5, muzzle x=.5, tail x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Slender rosetted leopard
  // (manchas coat) with a smaller head than the jaguar's, whisker
  // pads, cheek ruffs and a very long tail hanging behind with dark
  // bands and the pale tip curled up.
  return [
    ellipsoidFine({ p: POS_NEG101000, s: [Z62, Z42, Z38], f: Z35 }),
    ellipsoid({ p: VEC39_2, s: [Z32, Z48, Z4], f: Z45 }),
    ellipsoid({ p: [-Z34, Z13, 0], s: [Z26, Z44, Z38], h: Z97, f: Z3 }),
    ellipsoid({ p: [-Z08, 0.0, 0], s: [Z52, Z12, Z32], h: U128, f: Z3 }),
    ellipsoidFine({ p: [-Z12, Z34, 0], s: [Z56, Z22, Z34], h: U104, f: Z45 }),
    ...backRows([-Z3, -Z15, 0, Z13], Z405),
    // neck into the smaller, narrower head, pale throat
    box({ p: POS_222400, s: [Z17, Z32, Z3], r: ROT_Z_NEG_28, f: Z8 }),
    ellipsoidLow({ p: [Z27, 0.0, 0], s: [Z17, Z22, Z28], h: U13, f: Z85 }),
    ellipsoidFine({ p: [Z35, Z31, 0], s: [Z22, Z34, Z28] }),
    box({ p: [Z35, Z4, 0], s: [Z18, Z08, Z32], r: ROT_Z_10, h: U105 }),
    ...eyeFine(Z43, Z32, Z15),
    ...roundEars(Z24, Z41, Z2, Z62, U14),
    ...muzzleFine(Z3, U12),
    // very long tail in segments beside the hind leg, dark bands and
    // the pale underside of the tip curled up at the rear face
    box({ p: [-Z42, Z14, Z3], s: SIZE_092809, h: Z96 }),
    box({ p: [-Z45, -Z1, Z32], s: [Z08, Z26, Z08], h: U102 }),
    box({ p: [-Z45, -Z32, Z32], s: SIZE_091609, h: U11 }),
    box({ p: [-Z39, -Z08, Z32], s: [Z06, Z26, Z08], r: [0, 0, -Z65], h: U135 }),
    ...[-Z02, -Z24].map(y =>
      box({ p: [-Z45, y, Z32], s: [Z09, N45, Z1], h: Z5 }),
    ),
    // long legs, strong climbing paws with toe rows and short claws
    ...pawsFine(Z19, -Z3, Z14, [Z06, Z06]),
  ]
}

function puma(): BufferGeometry[] {
  // Definitive model (round 79): smoother masses and secondary anatomy
  // inside the same envelope — ears y=.5, muzzle x=.5, tail x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Plain tawny puma (dorso coat,
  // no rosettes) with a small round head, dark tear lines, pale
  // muzzle/chin, high muscular hindquarters on long hind legs and a
  // long thick tail with a dark tip.
  return [
    ellipsoidFine({ p: [-Z1, Z14, 0], s: [Z66, Z42, Z48], f: Z35 }),
    ellipsoid({ p: VEC39_2, s: [Z33, Z44, Z44], f: Z45 }),
    // muscular hindquarters carried high for the leap
    ellipsoid({ p: [-Z32, Z17, 0], s: [Z3, Z46, Z46], h: Z98, f: Z3 }),
    ellipsoid({ p: [-Z07, 0.0, 0], s: [Z56, Z12, Z38], h: U124, f: Z3 }),
    ellipsoidFine({ p: [-Z12, Z28, 0], s: [Z54, Z12, Z5], h: U103, f: Z45 }),
    ...backRows([-Z3, -Z15, 0, Z13], Z25, U108),
    ...both(side =>
      // hip muscle over the long hind leg
      ellipsoidLow({ p: [-Z3, -Z12, side * Z3], s: SIZE_243620, h: Z97, f: Z12 }),
    ),
    // neck into the small round head, pale throat
    box({ p: [Z22, Z14, 0], s: [Z19, Z3, Z42], r: ROT_Z_NEG_30, f: Z8 }),
    ellipsoidLow({ p: [Z27, -Z01, 0], s: [Z18, Z23, Z3], h: U132, f: Z85 }),
    ellipsoidFine({ p: [Z35, Z27, 0], s: [Z24, Z34, Z32] }),
    box({ p: POS_364100, s: [Z17, Z07, Z3], r: ROT_Z_10, h: U105 }),
    ...eyeFine(Z435, Z33, Z145),
    ...roundEars(Z25, Z41, Z15, Z55, U13),
    ...muzzleFine(Z28, U128),
    // dark tear lines from the eyes down the pale muzzle
    ...both(side =>
      box({ p: [Z455, Z24, side * Z13], s: [Z04, Z15, N35], h: Z55 }),
    ),
    // long thick tail hanging low in segments, dark tip at the rear
    box({ p: [-Z42, Z12, -Z16], s: [Z1, Z3, Z12], h: Z96 }),
    box({ p: [-Z45, -Z14, -Z16], s: [Z1, Z26, Z12], h: Z92 }),
    box({ p: [-Z45, -Z34, -Z16], s: [Z1, Z18, Z12], h: Z4 }),
    // slimmer forelegs, long hind legs with toe rows and short claws
    ...pawsFine(Z19, -Z3, Z16, [Z06, Z06]),
  ]
}

function hiena(): BufferGeometry[] {
  // Definitive model (round 79): smoother masses and secondary anatomy
  // inside the same envelope — shoulders/ears y=.5, muzzle x=.5, tail
  // x=-.5, paws y=-.5 and outer faces z=+-.5. Spotted hyena (manchas
  // coat) with a sloping back (high shoulders, low rump), mane ridge
  // in strands down the neck and back, huge head and neck, blunt
  // muzzle with a heavy jaw, big rounded ears and a short dark tail.
  return [
    ellipsoidFine({ p: POS_NEG14N1200, s: [Z58, Z4, Z56], r: ROT_Z_28, f: Z35 }),
    // massive forequarters, the highest part of the body
    ellipsoidFine({ p: [Z1, Z14, 0], s: [Z4, Z72, Z66], f: Z45 }),
    ellipsoid({ p: POS_NEG36N26, s: [Z24, Z3, Z46], h: Z97, f: Z3 }),
    ellipsoid({ p: [-Z1, -Z28, 0], s: [Z48, Z18, Z46], h: U114, f: Z3 }),
    // mane ridge in strands running down the sloping neck and back
    ...[Z16, Z02, -Z12, -Z26].map((x, i) =>
      box({
        p: [x, Z41 - i * Z09, 0],
        s: [Z12, Z12, Z14],
        r: ROT_Z_35,
        h: Z64 + i * Z03,
        f: Z7,
      }),
    ),
    ...strands(Z2, Z42, Z08, Z16, Z6, Z05),
    ...both(side => [
      // shoulder muscle over the long foreleg, smaller hip behind
      ellipsoidLow({ p: [Z2, -Z04, side * Z34], s: [Z26, Z42, Z2], h: Z97, f: Z12 }),
      ellipsoidLow({ p: [-Z32, -Z22, side * Z38], s: [Z18, Z26, Z2], h: Z95, f: Z12 }),
    ]),
    // thick neck into the huge head, darker throat
    box({ p: POS_251600, s: [Z24, Z46, Z52], r: ROT_Z_NEG_25, f: Z8 }),
    ellipsoidLow({ p: [Z29, -Z06, 0], s: [Z2, Z28, Z4], h: Z85, f: Z85 }),
    ellipsoidFine({ p: [Z35, Z2, 0], s: [Z3, Z5, Z54] }),
    box({ p: [Z35, Z42, 0], s: [Z2, Z07, Z36], r: ROT_Z_10, h: U102 }),
    ...eyeFine(Z44, Z31, Z21),
    ...roundEars(Z25, Z41, Z28, Z6, U13),
    ...muzzleFine(Z36, Z88),
    // short dark tail in segments tucked against the low rump
    box({ p: [-Z45, -Z18, 0], s: [Z09, Z22, Z12], h: Z5 }),
    box({ p: [-Z45, -Z34, 0], s: SIZE_091412, h: Z42 }),
    ...strands(-Z46, -Z36, Z08, Z14, Z38, Z04),
    // long column forelegs, shorter hind legs, toe rows and claws
    ...pawsFine(Z2, -Z31, Z2, [Z06, Z06]),
  ]
}

function javali(): BufferGeometry[] {
  // Definitive model (round 80): smoother masses and secondary anatomy
  // inside the same envelope — mane/ears y=.5, snout x=.5, tail x=-.5,
  // hooves y=-.5 and outer faces z=+-.5. Massive sloping forequarters
  // over a smaller rump, bristle mane in strands down the neck and
  // back, long wedge head with a ringed snout disc, nostrils, mouth,
  // heavy jaw and upcurved pale tusks (manchas coat) — not the pig.
  return [
    ellipsoidFine({ p: [-Z12, 0.0, 0], s: [Z62, Z5, Z68], r: ROT_Z_22, f: Z35 }),
    ellipsoidFine({ p: POS_101600, s: [Z4, Z66, Z72], f: Z45 }),
    ellipsoid({ p: [-Z35, -Z14, 0], s: [Z25, Z4, Z56], h: Z97, f: Z3 }),
    ellipsoid({ p: POS_NEG081800, s: [Z52, Z2, Z56], h: U118, f: Z3 }),
    ellipsoid({ p: POS_NEG143000, s: [Z56, Z22, Z52], h: U104, f: Z45 }),
    // bristle mane in strands running down the sloping neck and back
    ...[Z14, 0, -Z14, -Z28].map((x, i) =>
      box({
        p: [x, Z42 - i * Z06, 0],
        s: [Z11, Z13, Z13],
        r: ROT_Z_30,
        h: Z6 + i * Z03,
        f: Z7,
      }),
    ),
    ...strands(Z18, Z42, Z08, Z16, Z58, Z05),
    ...both(side => [
      // coarse flank skirt with hanging guard-hair strands
      box({ p: [-Z1, -Z14, side * Z46], s: [Z48, Z18, Z08], r: ROT_Z_08, h: Z86, f: Z5 }),
      ...XS_NEG281008.map(x =>
        box({ p: [x, -Z3, side * Z46], s: SIZE_071608, r: ROT_Z_12, h: Z76, f: Z55 }),
      ),
      // cheek flowing into the wedge head, brow over the small eye
      box({ p: [Z26, -Z02, side * Z26], s: [Z18, Z3, Z08], r: ROT_Z_20, h: Z9 }),
      box({ p: [Z42, Z24, side * Z2], s: SIZE_0903510, h: U112 }),
      // erect pointed ear with pale inner ear, tip at y=.5
      cone({ p: [Z24, Z39, side * Z24], s: [Z13, Z2, Z1], r: [side * Z25, 0, -Z15], h: Z7 }),
      box({ p: [Z27, Z4, side * Z24], s: SIZE_051005, h: U13 }),
      // upcurved pale lower tusk with the smaller upper whetter
      cone({ p: [Z415, -Z06, side * Z31], s: [Z08, Z26, Z08], r: [side * Z35, 0, -Z3], h: U155 }),
      cone({ p: [Z44, -Z14, side * Z27], s: SIZE_5135, r: [side * Z3, 0, -Z5], h: U145 }),
    ]),
    // long wedge head carried low, heavy jaw and chin
    ellipsoidFine({ p: [Z32, Z04, 0], s: [Z34, Z44, Z48], r: ROT_Z_22 }),
    box({ p: [Z3, Z27, 0], s: [Z2, Z08, Z38], r: ROT_Z_18, h: U105 }),
    ...eyeFine(Z42, Z18, Z2),
    box({ p: [Z405, -Z08, 0], s: [Z14, Z26, Z42], r: ROT_Z_18, h: Z92 }),
    box({ p: [Z42, -Z24, 0], s: [Z16, Z12, Z36], h: U108 }),
    box({ p: [Z44, -Z29, 0], s: [Z1, Z05, Z24], h: U116 }),
    // ringed snout disc reaching x=.5, nostrils and mouth line
    ...snoutDisc(-Z12),
    // thin tail in segments with a dark tuft at the rear face
    box({ p: [-Z46, Z06, 0], s: [Z08, Z34, Z08], h: Z72 }),
    box({ p: [-Z455, -Z18, 0], s: SIZE_07207, h: Z66 }),
    ellipsoidLow({ p: [-Z45, -Z33, 0], s: [Z1, Z2, Z11], h: Z52 }),
    ...strands(-Z46, -Z42, Z07, Z12, Z46, Z04),
    // short legs with muscle, joints, dewclaws and cloven hooves
    ...herdLegsFine(Z18, -Z32, -Z2, Z12),
  ]
}

function panda(): BufferGeometry[] {
  // Definitive model (round 80): smoother masses and secondary anatomy
  // inside the same envelope — ears y=.5, muzzle x=.5, tail x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Round white head and body
  // (malhas coat) with black ears, slanted eye patches, shoulder band
  // running down the forelegs and black plantigrade paws — not a
  // brown/black bear.
  return [
    ellipsoidFine({ p: [-Z13, -Z28, 0], s: [Z72, Z42, 1.0], f: Z35 }),
    ellipsoid({ p: [Z08, -Z26, 0], s: [Z38, Z4, 1.0], f: Z45 }),
    ellipsoid({ p: [-Z37, -Z18, 0], s: [Z26, Z42, Z96], h: Z99, f: Z3 }),
    ellipsoid({ p: POS_NEG08N34, s: [Z62, Z22, Z94], h: U104, f: Z3 }),
    ellipsoidFine({ p: [-Z18, Z06, 0], s: [Z56, Z22, Z9], h: U105, f: Z45 }),
    // guard-hair rows over the white back
    ...backRows([-Z32, -Z17, -Z02], Z19, U112),
    // black shoulder band wrapping the forequarters
    ellipsoid({ p: [Z16, -Z02, 0], s: [Z18, Z56, Z98], h: Z24, f: Z55 }),
    ...both(side => [
      // band panel running down the foreleg, black hip panel behind
      box({ p: [Z17, -Z18, side * Z45], s: [Z16, Z34, Z1], r: ROT_Z_10, h: Z26, f: Z4 }),
      box({ p: [-Z32, -Z18, side * Z45], s: [Z2, Z32, Z1], r: ROT_Z_NEG_10, h: Z3, f: Z35 }),
      // white cheek flowing into the huge round head
      box({ p: [Z26, Z06, side * Z28], s: [Z16, Z3, Z08], h: U102 }),
      // slanted black eye patch with the eye inside it
      box({ p: [Z44, Z3, side * Z17], s: [Z05, Z18, Z13], r: [side * Z45, 0, -Z35], h: Z18 }),
      box({ p: [Z475, Z31, side * Z16], s: SIZE_03045045, h: Z8 }),
      box({ p: [Z485, Z31, side * Z16], s: [Z02, Z03, Z03], h: Z22 }),
    ]),
    // neck fold into the huge round white head
    box({ p: POS_241800, s: [Z08, Z44, Z6], r: ROT_Z_18, h: Z94, f: Z8 }),
    ellipsoidFine({ p: POS_320800, s: [Z32, Z5, Z98], h: U108 }),
    box({ p: [Z32, Z4, 0], s: [Z2, Z08, Z4], r: ROT_Z_10, h: U112 }),
    ...roundEars(Z23, Z41, Z3, Z2, Z48),
    // short muzzle, dark nose with nostrils, mouth line and chin
    box({ p: [Z455, Z06, 0], s: [Z09, Z2, Z3], h: U102 }),
    box({ p: [Z44, -Z06, 0], s: [Z11, Z09, Z26], h: Z96 }),
    box({ p: [Z45, -Z12, 0], s: SIZE_080518, h: U106 }),
    box({ p: POS_485130, s: [Z03, Z08, Z16], h: Z22 }),
    box({ p: [Z46, 0.005, 0], s: SIZE_0801620, h: Z5 }),
    ...both(side =>
      box({ p: [Z49, Z13, side * N45], s: SIZE_0203504, h: Z14 }),
    ),
    // very short white tail stub at the rear face
    ellipsoidLow({ p: [-Z46, Z08, 0], s: [Z08, Z16, Z18], h: U106 }),
    ...strands(-Z475, Z02, Z05, Z12, 1.0, Z04),
    // black plantigrade legs, broad paws, toe rows and pale claws
    ...pawsFine(Z17, -Z31, Z24, [Z08, Z08], Z3),
  ]
}

function guepardo(): BufferGeometry[] {
  // Definitive model (round 80): smoother masses and secondary anatomy
  // inside the same envelope — ears y=.5, muzzle x=.5, tail x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Slim deep-chested cheetah
  // (manchas coat, solid spots) with a tucked waist, tiny round head,
  // black tear marks from eye to mouth, very long thin legs with
  // visible semi-retractile claws and a long ringed tail with a pale
  // tip — not the stockier rosetted jaguar/leopard.
  return [
    ellipsoidFine({ p: [-Z1, Z2, 0], s: [Z6, Z32, Z42], f: Z35 }),
    // deep chest carried forward, waist tucked behind it
    ellipsoidFine({ p: [Z13, Z14, 0], s: [Z34, Z44, Z46], f: Z45 }),
    ellipsoid({ p: [-Z32, Z22, 0], s: [Z28, Z32, Z4], h: Z98, f: Z3 }),
    ellipsoid({ p: POS_NEG060600, s: [Z46, Z12, Z34], h: U13, f: Z3 }),
    ellipsoidFine({ p: POS_NEG143000, s: [Z56, Z16, Z36], h: U104, f: Z45 }),
    ...backRows(XS_NEG3015012, Z385),
    // shoulder/hip muscles over the very long thin legs, tear marks
    ...muscles(Z18, -Z3, -Z08, Z27, [Z17, Z3, Z11], Z18, Z04),
    ...both(side =>
      box({ p: [Z46, Z26, side * Z125], s: [Z04, Z18, N35], r: ROT_Z_15, h: Z2 }),
    ),
    // short neck into the tiny round head, pale throat
    box({ p: POS_241800, s: [Z15, Z3, Z3], r: ROT_Z_NEG_30, f: Z8 }),
    ellipsoidLow({ p: [Z28, 0, 0], s: [Z18, Z24, Z32], h: U13, f: Z85 }),
    ...headFine(Z35, Z24, [Z22, Z32, Z36], U105),
    ...roundEars(Z26, Z41, Z15, Z58, U135),
    ...muzzleFine(Z22, U128, -Z03),
    // long tail hanging behind in segments, dark rings, pale tip
    box({ p: [-Z45, Z16, Z1], s: [Z1, Z3, Z08], h: Z97 }),
    box({ p: [-Z46, -Z1, Z1], s: [Z08, Z26, Z07] }),
    box({ p: [-Z41, -Z36, Z1], s: [Z12, Z16, Z08], h: U138 }),
    ...[Z02, -Z22].map(y =>
      box({ p: [-Z46, y, Z1], s: [Z08, Z05, Z09], h: Z45 }),
    ),
    ...strands(-Z46, -Z4, Z07, Z12, U13, Z04),
    // very long thin legs, small paws, toe rows, visible claws
    ...pawsFine(Z19, -Z3, Z11, [Z1, Z1]),
  ]
}

function porco(): BufferGeometry[] {
  // Definitive model (round 81): smoother masses and secondary anatomy
  // inside the same envelope — back/ears y=.5, snout x=.5, rump/tail
  // x=-.5, hooves y=-.5 and outer faces z=+-.5. Wide barrel body with
  // sparse bristle rows, skin folds, heavy jowls, huge floppy ears and
  // a curled spiral tail (manchas coat) — no mane or tusks, so it
  // never reads as the javali.
  return [
    ellipsoidFine({ p: [-Z14, -Z08, 0], s: [Z72, Z44, Z88], f: Z35 }),
    ellipsoidFine({ p: [Z04, -Z04, 0], s: [Z36, Z48, Z86], f: Z45 }),
    ellipsoid({ p: [-Z37, -Z04, 0], s: [Z26, Z48, Z8], h: Z98, f: Z3 }),
    ellipsoid({ p: [-Z08, -Z35, 0], s: [Z56, Z3, Z76], h: U11, f: Z3 }),
    ellipsoidFine({ p: [-Z12, Z16, 0], s: [Z6, Z16, Z7], h: U102, f: Z45 }),
    // sparse bristle rows along the rounded back
    ...backRows(XS_NEG3015012, Z42, Z78),
    ...barrelFlanks(),
    ...both(side => [
      // heavy jowl flowing into the broad head, brow over the eye
      ellipsoidLow({ p: [Z3, -Z16, side * Z22], s: [Z26, Z32, Z28], h: U104 }),
      box({ p: [Z42, Z06, side * Z22], s: SIZE_0903510, h: U108 }),
      // huge floppy ear folding over the cheek, pale inner, folded tip
      ellipsoidFine({
        p: [Z2, Z37, side * Z36],
        s: [Z3, Z36, Z14],
        r: [side * Z85, 0, -Z35],
        h: Z9,
      }),
      box({ p: [Z24, Z3, side * Z42], s: [Z16, Z2, Z05], r: [side * Z5, 0, -Z3], h: U128 }),
      box({ p: [Z13, Z16, side * Z44], s: [Z12, Z1, Z06], r: [side * Z4, 0, -Z5], h: Z82 }),
    ]),
    // broad head carried level with the barrel, forehead and jaw
    ellipsoidFine({ p: VEC39_1, s: [Z34, Z42, Z68] }),
    box({ p: [Z32, Z1, 0], s: [Z22, Z08, Z42], r: ROT_Z_12, h: U104 }),
    ...eyeFine(Z43, 0.0, Z22),
    box({ p: [Z405, -Z16, 0], s: [Z15, Z22, Z44], r: ROT_Z_14, h: Z96 }),
    box({ p: [Z42, -Z29, 0], s: [Z14, Z07, Z3], h: U11 }),
    // ringed snout disc reaching x=.5, nostrils and mouth line
    ...snoutDisc(-Z02, U115),
    // curled spiral tail in segments at the rear face, small tuft
    box({ p: [-Z475, Z16, Z08], s: SIZE_052007, h: Z8 }),
    box({ p: [-Z42, Z27, Z08], s: [Z15, Z05, Z07], h: Z8 }),
    box({ p: [-Z375, Z21, Z08], s: [Z05, Z14, Z07], h: Z86 }),
    box({ p: [-Z405, Z16, Z08], s: [Z1, Z04, Z06], h: Z92 }),
    box({ p: [-Z43, Z2, Z08], s: [Z04, Z08, Z05], h: Z98 }),
    ...strands(-Z46, Z08, Z06, Z12, Z72, Z04),
    // short legs with muscle, joints, dewclaws and cloven hooves
    ...herdLegsFine(Z18, -Z32, -Z2, Z16),
  ]
}

function lobo(): BufferGeometry[] {
  // Definitive model (round 81): smoother masses and secondary anatomy
  // inside the same envelope — ears/ruff y=.5, nose x=.5, tail x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Deep chest and tucked waist on
  // long legs, cheek ruff in strands, erect rounded ears, broad muzzle
  // and a bushy straight hanging tail (dorso coat) — not a fox/jackal.
  return [
    ellipsoidFine({ p: [-Z08, Z08, 0], s: [Z66, Z5, Z6], f: Z35 }),
    ellipsoidFine({ p: [Z13, Z08, 0], s: [Z34, Z5, Z62], f: Z45 }),
    ellipsoid({ p: [-Z32, Z14, 0], s: [Z26, Z42, Z56], h: Z98, f: Z3 }),
    ellipsoid({ p: [-Z06, -Z08, 0], s: [Z48, Z16, Z5], h: U12, f: Z3 }),
    ellipsoidFine({ p: POS_NEG143000, s: [Z6, Z16, Z54], h: Z92, f: Z45 }),
    ...backRows(XS_NEG3015012, Z4, Z82),
    ...muscles(Z18, -Z3, Z06, Z26, [Z18, Z28, Z12]),
    // cheek ruff in hanging strands; erect rounded ears, tips y=.5
    ...cheekStrands(Z3, Z16, Z26, Z88),
    ...erectEars(Z29, Z38, Z2, [Z19, Z24, Z18], Z72, U13),
    // thick neck and ruff crown into the broad head, pale throat
    ellipsoid({ p: [Z25, Z22, 0], s: [Z22, Z42, Z5], h: Z92, f: Z8 }),
    ellipsoidLow({ p: [Z27, -Z02, 0], s: [Z18, Z26, Z34], h: U124, f: Z85 }),
    ...headFine(Z35, Z29, [Z23, Z36, Z3], Z96),
    ...muzzleFine(Z28, U105),
    // bushy straight tail hanging in segments, dark tip at x=-.5
    box({ p: [-Z37, Z16, Z08], s: [Z16, Z4, Z44], r: ROT_Z_16, h: Z94 }),
    box({ p: [-Z395, -Z14, Z08], s: [Z16, Z36, Z42], r: ROT_Z_10, h: Z86 }),
    ellipsoidLow({ p: [-Z43, -Z36, Z08], s: [Z14, Z26, Z38], h: Z58 }),
    ...strands(-Z45, -Z43, Z07, Z12, Z5, Z05),
    // long legs, broad paws, toe rows and claws
    ...pawsFine(Z19, -Z3, Z12, [Z07, Z07]),
  ]
}

function porcoFormigueiro(): BufferGeometry[] {
  // Definitive model (round 81): smoother masses and secondary anatomy
  // inside the same envelope — arch/ears y=.5, snout x=.5, rump/tail
  // x=-.5, feet y=-.5 and outer faces z=+-.5. Strongly arched back over
  // high hindquarters, long tubular segmented snout ending in a disc,
  // huge long ears and a thick tapering tail resting toward the ground
  // (manchas coat) — no shoulder band or bushy fan, never the tamandua.
  return [
    ellipsoidFine({ p: POS_NEG12P02, s: [Z64, Z56, Z88], f: Z35 }),
    ellipsoidFine({ p: [-Z18, Z22, 0], s: [Z54, Z52, Z8], h: Z97, f: Z45 }),
    ellipsoid({ p: POS_NEG036NEG0040, s: [Z28, Z52, Z8], h: Z99, f: Z3 }),
    ellipsoid({ p: POS_NEG082000, s: [Z54, Z3, Z64], h: U108, f: Z3 }),
    ellipsoidFine({ p: [Z08, Z06, 0], s: [Z34, Z5, Z82], f: Z45 }),
    // sparse bristle rows over the arch, skin folds at the neck
    ...backRows([-Z32, -Z18, -Z04, Z08], Z44, Z8),
    ...both(side => [
      // shoulder/hip muscles and a flank skin-fold panel
      box({ p: [Z14, -Z08, side * Z37], s: [Z2, Z28, Z12], r: ROT_Z_14, h: Z97, f: Z3 }),
      box({ p: [-Z32, -Z06, side * Z37], s: [Z22, Z3, Z12], r: ROT_Z_NEG_14, h: Z97, f: Z3 }),
      box({ p: [Z2, Z08, side * Z39], s: [Z05, Z38, Z08], r: ROT_Z_20, h: Z9, f: Z55 }),
      // brow over the small eye, cheek flowing into the long head
      box({ p: [Z4, Z18, side * Z18], s: [Z08, Z03, Z09], h: U106 }),
      box({ p: [Z24, -Z04, side * Z24], s: [Z16, Z26, Z08], r: ROT_Z_18, h: Z96 }),
      // huge long ear with pale inner ear, tip at y=.5
      ellipsoidFine({
        p: [Z17, Z3, side * Z24],
        s: [Z13, Z42, Z1],
        r: [side * Z35, 0, -Z1],
        h: Z88,
      }),
      box({ p: [Z2, Z34, side * Z26], s: [Z05, Z2, Z05], r: [side * Z3, 0, -Z1], h: U13 }),
    ]),
    // long low head narrowing into the tubular segmented snout
    ellipsoidFine({ p: [Z29, -Z06, 0], s: [Z34, Z34, Z54], r: ROT_Z_14 }),
    box({ p: [Z3, Z14, 0], s: SIZE_200734, r: ROT_Z_14, h: U102 }),
    ...eyeFine(Z4, Z1, Z18),
    box({ p: [Z39, -Z1, 0], s: [Z16, Z24, Z34], r: ROT_Z_16, h: Z98 }),
    box({ p: [Z425, -Z2, 0], s: [Z13, Z1, Z28], h: U106 }),
    // snout rings stepping down to the disc at x=.5
    box({ p: [Z43, -Z14, 0], s: [Z05, Z26, Z32], h: Z92 }),
    ...snoutDisc(-Z16, Z9),
    // thick tapering tail in segments sloping to the rear face
    box({ p: [-Z365, -Z08, Z08], s: [Z16, Z36, Z22], r: ROT_Z_32, h: Z95 }),
    box({ p: [-0.403, -Z3, Z08], s: [Z14, Z3, Z18], r: ROT_Z_18, h: Z9 }),
    ellipsoidLow({ p: [-Z45, -Z43, Z08], s: [Z1, Z14, Z14], h: Z84 }),
    ...strands(-Z46, -Z46, Z06, Z08, Z78, Z04),
    // strong legs, broad feet, toe rows and wide digging claws in front
    ...pawsFine(Z17, -Z29, Z15, [Z14, Z06]),
  ]
}

function capivara(): BufferGeometry[] {
  // Definitive model (round 82): smoother masses and secondary anatomy
  // inside the same envelope — back/ears y=.5, muzzle x=.5, tailless
  // rump x=-.5, feet y=-.5 and outer faces z=+-.5. Huge barrel rodent
  // with coarse fur rows, blunt square muzzle, eyes/ears/nostrils high
  // on the head and broad partly webbed feet (dorso coat) — no tail,
  // so it never reads as the other rodents.
  return [
    ellipsoidFine({ p: [-Z12, Z02, 0], s: [Z66, Z52, Z8], f: Z35 }),
    ellipsoidFine({ p: [Z08, Z04, 0], s: [Z38, Z48, Z76], f: Z45 }),
    ellipsoid({ p: [-Z37, 0.0, 0], s: [Z26, Z44, Z74], h: Z98, f: Z3 }),
    ellipsoid({ p: [-Z1, -Z28, 0], s: [Z56, Z36, Z84], h: U108, f: Z3 }),
    ellipsoidFine({ p: [-Z2, Z36, 0], s: [Z4, Z24, Z5], h: Z96, f: Z45 }),
    // coarse fur rows along the rounded back, flank muscles and folds
    ...backRows([-Z34, -Z22, -Z1], Z475, Z82),
    ...barrelFlanks(),
    // flat tailless rump cap with fur rows closing the rear face
    ...rumpCap(Z04),
    ...brow(Z42, Z29, Z2, Z09, U106),
    ...both(side =>
      // cheek on the muzzle
      box({ p: [Z28, -Z12, side * Z3], s: SIZE_2314, r: ROT_Z_12, h: U102 }),
    ),
    // massive blunt head level with the back, forehead and square muzzle
    ellipsoidFine({ p: [Z3, Z18, 0], s: [Z34, Z42, Z46] }),
    ...eyeFine(Z43, Z22, Z22),
    ...roundEars(Z24, Z34, Z2, Z8, U122),
    ...bluntMuzzle(-Z06, Z48),
    // short legs, broad feet with webbing, toe rows and blunt nails
    ...pawsFine(Z18, -Z3, Z17, CLAWS_0505),
    ...[Z18, -Z3].flatMap(x =>
      both(side =>
        box({ p: [x + Z06, -Z485, side * Z38], s: [Z2, Z03, Z22], h: Z74, f: 0 }),
      ),
    ),
  ]
}

function iguana(): BufferGeometry[] {
  // Definitive model (round 82): smoother masses and secondary anatomy
  // inside the same envelope — crest y=.5, snout x=.5, tail tip x=-.5,
  // dewlap/feet y=-.5 and outer faces z=+-.5. Green iguana (listras
  // coat) with a tall dorsal spine crest, huge throat dewlap, round
  // cheek scale and a long banded compressed tail.
  return [
    ellipsoidFine({ p: [-Z02, -Z1, 0], s: [Z56, Z6, Z54], f: Z35 }),
    ellipsoidFine({ p: [Z18, -Z06, 0], s: [Z32, Z56, Z5], h: Z98, f: Z45 }),
    ellipsoid({ p: POS_NEG18N0800, s: [Z3, Z52, Z48], h: Z99, f: Z3 }),
    ellipsoidLow({ p: [Z02, -Z3, 0], s: [Z48, Z3, Z44], h: U116, f: Z3 }),
    ...scaleRows([Z14, Z02, -Z1, -Z2], -Z12, Z29, Z84),
    // dorsal spine crest on its base ridge, tips at the top face
    box({ p: [Z02, Z16, 0], s: [Z62, Z08, Z08], h: Z8, f: Z6 }),
    ...[Z28, Z2, Z12, Z04, -Z04, -Z12, -Z2].map(x =>
      cone({ p: [x, Z3, 0], s: [Z08, Z4, N45], h: Z7, f: Z7 }),
    ),
    ...brow(Z42, Z22, Z17),
    ...both(side => [
      // round subtympanic cheek scale, tympanum and nostril
      ellipsoidLow({ p: [Z33, -Z02, side * Z19], s: [Z17, Z26, Z08], h: U124 }),
      box({ p: [Z28, Z08, side * Z25], s: [Z08, Z12, Z05], h: Z78 }),
      box({ p: [Z485, Z05, side * Z1], s: SIZE_030404, h: Z25 }),
    ]),
    // short tall head, blunt snout, mouth line and jaw
    ellipsoidFine({ p: [Z36, Z06, 0], s: [Z26, Z44, Z34] }),
    ...lizardSnout(0, Z26),
    ...eyeFine(Z44, Z14, Z19),
    // huge dewlap hanging to the floor face, segmented front edge
    ellipsoid({ p: [Z31, -Z27, 0], s: [Z2, Z46, Z09], h: U122 }),
    ...[-Z16, -Z28, -Z4].map(y =>
      box({ p: [Z42, y, 0], s: SIZE_495, h: U105 }),
    ),
    // long compressed tail in banded segments with dorsal spines
    ...lizardTail(-Z18, Z9),
    // splayed legs, four long toes and curved claws
    ...lizardLegsFine(Z2, -Z1, Z84),
  ]
}

function varano(): BufferGeometry[] {
  // Definitive model (round 82): smoother masses and secondary anatomy
  // inside the same envelope — back keel y=.5, tongue tips x=.5, tail
  // tip x=-.5, feet y=-.5 and outer faces z=+-.5. Long muscular neck
  // and head with a forked tongue, beaded scales (manchas coat) and a
  // compressed tail with a dorsal keel; no crest or dewlap, so it
  // never reads as the iguana.
  return [
    ellipsoidFine({ p: [-Z04, -Z18, 0], s: [Z6, Z44, Z94], f: Z35 }),
    ellipsoidFine({ p: POS_NEG060600, s: [Z56, Z4, Z82], h: Z98, f: Z45 }),
    ellipsoid({ p: [Z16, -Z14, 0], s: [Z3, Z4, Z84], h: Z99, f: Z4 }),
    ellipsoid({ p: POS_NEG023200, s: [Z52, Z28, Z82], h: U114, f: Z3 }),
    ...scaleRows([Z12, 0, -Z12, -Z22], -Z12, Z45, Z86),
    // low dorsal keel spines along the back, tips at the top face
    ...XS_NEG200804.map(x =>
      cone({ p: [x, Z36, 0], s: [Z08, Z28, Z06], h: Z72, f: Z6 }),
    ),
    // long muscular neck in rings with a throat pouch
    box({ p: [Z24, Z02, 0], s: [Z05, Z36, Z42], r: ROT_Z_NEG_20, h: Z9, f: Z85 }),
    box({ p: [Z29, Z06, 0], s: [Z05, Z32, Z38], r: ROT_Z_NEG_20, h: Z96, f: Z9 }),
    ellipsoidLow({ p: [Z28, -Z12, 0], s: [Z2, Z24, Z34], h: U11, f: Z9 }),
    ...brow(Z41, Z2, Z18),
    ...both(side => [
      // ear opening, cheek and nostril slit
      box({ p: [Z27, Z12, side * Z23], s: SIZE_07105, h: Z45 }),
      box({ p: [Z3, -Z02, side * Z22], s: [Z14, Z2, Z07], r: ROT_Z_15, h: U102 }),
      box({ p: [Z485, Z14, side * Z08], s: [Z03, Z03, Z05], h: Z22 }),
    ]),
    // elongated head, tapered snout, mouth line and jaw
    ellipsoidFine({ p: [Z36, Z04, 0], s: [Z26, Z28, Z5] }),
    ...lizardSnout(-Z02, Z38),
    ...eyeFine(Z43, Z12, Z2),
    // forked tongue: base and two thin prongs to the front face
    ...forkedTongue(-Z04, N45, Z04),
    // long compressed tail in banded segments with a dorsal keel
    ...lizardTail(-Z16, Z92),
    // powerful splayed legs, four long toes and claws
    ...lizardLegsFine(Z18, -Z18, Z86),
  ]
}

function teiu(): BufferGeometry[] {
  // Definitive model (round 83): smoother masses and secondary anatomy
  // inside the same envelope — back y=.5, snout x=.5, tail tip x=-.5,
  // feet y=-.5 and outer faces z=+-.5. Heavy jowls under a broad
  // triangular head, beaded banded scales (listras coat) and a forked
  // tongue; no crest/dewlap (iguana) and no long neck (varano).
  return [
    ellipsoidFine({ p: [Z08, -Z12, 0], s: [Z56, Z56, Z82], f: Z35 }),
    ellipsoidFine({ p: POS_101600, s: [Z52, Z68, Z74], h: Z96, f: Z45 }),
    ellipsoid({ p: [Z22, -Z1, 0], s: [Z3, Z5, Z74], h: Z98, f: Z4 }),
    ellipsoid({ p: [-Z08, -Z12, 0], s: [Z28, Z48, Z74], h: Z99, f: Z3 }),
    ellipsoidLow({ p: [Z08, -Z32, 0], s: [Z48, Z28, Z66], h: U116, f: Z3 }),
    ...scaleRows([Z18, Z06, -Z06, -Z16], -Z14, Z44, Z84),
    // pale dorsal bands across the beaded back
    ...[Z16, Z02, -Z12].map(x =>
      box({ p: [x, Z42, 0], s: [Z05, Z06, Z52], h: U128, f: Z55 }),
    ),
    ...brow(Z42, Z16, Z19),
    ...both(side => [
      // ear opening, cheek, heavy jowl and nostril
      box({ p: [Z28, Z02, side * Z27], s: SIZE_07105, h: Z45 }),
      ellipsoidLow({ p: [Z32, -Z06, side * Z26], s: [Z18, Z26, Z1], h: U104 }),
      ellipsoidLow({ p: [Z3, -Z28, side * Z27], s: [Z24, Z3, Z16], h: U112 }),
      box({ p: [Z485, Z02, side * Z1], s: SIZE_030404, h: Z24 }),
    ]),
    // broad triangular head, blunt snout, mouth line and jaw
    ellipsoidFine({ p: [Z36, 0, 0], s: [Z26, Z42, Z56] }),
    ...lizardSnout(-Z06, Z4),
    ...eyeFine(Z43, Z08, Z21),
    // throat pouch under the jowls and forked tongue to the front face
    ellipsoidLow({ p: [Z28, -Z3, 0], s: [Z22, Z24, Z36], h: U114, f: Z95 }),
    ...forkedTongue(-Z12, Z04, N45),
    // very long tapering tail in banded segments
    ...lizardTail(-Z2, Z9, false),
    // splayed legs, four long toes and curved claws
    ...lizardLegsFine(Z2, -Z04, Z84),
  ]
}

function vombate(): BufferGeometry[] {
  // Definitive model (round 83): smoother masses and secondary anatomy
  // inside the same envelope — back/ears y=.5, nose x=.5, tailless
  // rump x=-.5, feet y=-.5 and outer faces z=+-.5. Low barrel
  // marsupial with a huge rump, broad flattened head, blunt muzzle,
  // tiny round ears and digging claws (dorso coat).
  return [
    ellipsoidFine({ p: [-Z17, -Z1, 0], s: [Z64, Z5, 1.0], r: ROT_Z_NEG_12, f: Z35 }),
    ellipsoidFine({ p: [Z06, -Z18, 0], s: [Z42, Z36, 1.0], h: Z98, f: Z45 }),
    ellipsoid({ p: [-Z37, -Z1, 0], s: [Z26, Z52, 1.0], h: Z98, f: Z3 }),
    ellipsoidLow({ p: [-Z12, -Z37, 0], s: [Z58, Z26, Z98], h: U108, f: Z3 }),
    ellipsoidFine({ p: [-Z2, Z32, 0], s: [Z52, Z36, Z34], h: Z96, f: Z45 }),
    // coarse fur rows along the back, flank muscles and skin folds
    ...backRows([-Z32, -Z17, -Z02, Z12], Z4, Z82),
    ...barrelFlanks(),
    // flat tailless rump cap with fur rows closing the rear face
    ...rumpCap(-Z08),
    ...brow(Z41, Z02, Z34, Z09, U104),
    ...both(side =>
      // cheek on the muzzle
      ellipsoidLow({ p: [Z28, -Z14, side * Z38], s: [Z2, Z28, Z24], h: U102 }),
    ),
    // broad flattened head carried low, forehead and blunt muzzle
    ellipsoidFine({ p: [Z3, -Z14, 0], s: [Z36, Z34, Z96] }),
    ...eyeFine(Z42, -Z02, Z3),
    ...roundEars(Z22, Z34, Z34, Z8, U122),
    ...bluntMuzzle(-Z12, Z62, Z3),
    // large leathery nose over the muzzle
    box({ p: [Z48, -Z06, 0], s: [Z04, Z18, Z44], h: Z55 }),
    // short strong legs, broad feet, toe rows and digging claws
    ...pawsFine(Z19, -Z3, Z2, [Z1, Z06]),
  ]
}

function pangolim(): BufferGeometry[] {
  // Definitive model (round 83): smoother masses and secondary anatomy
  // inside the same envelope — scale tips y=.5, snout x=.5, tail tip
  // x=-.5, feet y=-.5 and outer faces z=+-.5. Arched body armoured in
  // overlapping scale plates over the back, flanks, neck and tail,
  // small conical head with no visible ears and huge fore claws
  // (manchas coat over the modelled armour).
  const plates = (xs: readonly number[], top: number, f: number, zs = [-Z36, -Z18, 0, Z18, Z36], k = 1) =>
    xs.flatMap((x, row) =>
      zs.map((z, col) =>
        box({
          p: [x, top - Math.abs(z) * Z5, z],
          s: [Z13 * k, Z22 * k, Z16 * k],
          r: [z * U11, 0, Z5],
          h: (row + col) % 2 === 0 ? Z78 : U102,
          f,
        }),
      ),
    )
  return [
    ellipsoidFine({ p: [0, 0, 0], s: [Z64, Z76, Z96], f: Z35 }),
    ellipsoid({ p: POS_160800, s: [Z3, Z54, Z84], h: Z98, f: Z4 }),
    ellipsoidLow({ p: [Z02, -Z34, 0], s: [Z54, Z26, Z78], h: U114, f: Z3 }),
    // overlapping armour: seven rows over the arched back and flanks,
    // a skirt row at each side and smaller plates over the neck
    ...plates([Z27, Z18, Z09, 0, -Z09, -Z18, -Z26], 0.372, Z55),
    ...plates([Z2, Z08, -Z04, -Z16], -Z02, Z45, [-Z4, Z4], Z75),
    ...plates([Z33, Z27], Z3, Z75, [-Z16, 0, Z16]),
    ...brow(Z42, Z06, Z17, Z07, U104),
    ...both(side => [
      // ear fold, cheek and nostril on the conical head
      box({ p: [Z3, -Z02, side * Z23], s: [Z06, Z1, Z05], h: Z7 }),
      box({ p: [Z34, -Z16, side * Z2], s: [Z14, Z18, Z07], r: ROT_Z_15, h: U102 }),
      box({ p: [Z485, -Z12, side * Z06], s: [Z03, N35, Z04], h: Z24 }),
    ]),
    // small conical head, narrow snout, mouth line and jaw, no ears
    ellipsoidFine({ p: [Z36, -Z16, 0], s: [Z24, Z32, Z36] }),
    cone({ p: [Z44, -Z18, 0], s: [Z16, Z12, Z28], r: ROT_TIP_X, h: Z9 }),
    box({ p: [Z44, -Z26, 0], s: [Z1, Z08, Z24], h: U106 }),
    box({ p: [Z46, -Z21, 0], s: SIZE_0801620, h: Z5 }),
    ...eyeFine(Z43, -Z02, Z19),
    // long thick tail in tapering segments under its own scale plates
    box({ p: [-Z32, -Z2, 0], s: [Z18, Z4, Z58], h: Z88, f: Z8 }),
    box({ p: [-Z41, -Z26, 0], s: [Z12, Z3, Z44], f: Z9 }),
    box({ p: POS_NEG0475NEG0320, s: [Z05, Z18, Z28], h: Z82 }),
    ...plates([-Z29, -Z36, -Z42], Z02, Z85, [-Z18, 0, Z18], Z7),
    // short legs, broad feet, toe rows and huge fore digging claws
    ...pawsFine(Z2, -Z16, Z16, [Z13, Z06]),
  ]
}

function lontra(): BufferGeometry[] {
  // Definitive model (round 84): smoother masses and secondary anatomy
  // inside the same envelope — ears/back y=.5, nose x=.5, tail tip
  // x=-.5, feet y=-.5 and outer faces z=+-.5. Very long low body with
  // wet-fur rows, flattened head, blunt muzzle with whisker pads and
  // whiskers, tiny round ears, a thick tapering tail in ringed
  // segments and short legs with broad webbed feet (dorso coat).
  return [
    ellipsoidFine({ p: [-Z02, -Z02, 0], s: [Z62, Z56, Z62], f: Z35 }),
    ellipsoidFine({ p: [Z16, -Z04, 0], s: [Z32, Z52, Z58], f: Z45 }),
    ellipsoid({ p: [-Z2, -Z04, 0], s: [Z3, Z54, Z58], h: Z98, f: Z3 }),
    ellipsoid({ p: [0, -Z28, 0], s: [Z54, Z26, Z5], h: U118, f: Z3 }),
    ellipsoidLow({ p: [-Z04, Z2, 0], s: [Z54, Z3, Z52], h: Z94, f: Z45 }),
    // wet-fur rows along the back, shoulder/hip muscles on short legs
    ...backRows([-Z24, -Z1, Z04, Z16], Z32, Z86),
    ...both(side => [
      box({ p: [Z2, -Z14, side * Z29], s: SIZE_182612, r: ROT_Z_12, h: Z97, f: Z12 }),
      box({ p: [-Z2, -Z14, side * Z29], s: [Z2, Z28, Z12], r: ROT_Z_NEG_12, h: Z97, f: Z12 }),
      // tiny round ear with pale inner ear, top at y=.5
      ellipsoidLow({ p: [Z27, Z4, side * Z24], s: [Z14, Z2, Z12], h: Z78 }),
      box({ p: [Z3, Z4, side * Z24], s: [Z05, Z1, Z07], h: U125 }),
      // whisker pad with two whisker strands sweeping back
      ellipsoidLow({ p: [Z43, -Z02, side * Z26], s: [Z12, Z2, Z18], h: U124 }),
      ...[Z02, -Z05].map(y =>
        box({ p: [Z46, y, side * Z36], s: [Z07, Z012, Z18], r: rotX(side, Z55), h: U142 }),
      ),
      box({ p: [Z49, Z13, side * Z07], s: SIZE_2455, h: Z16 }),
    ]),
    // flattened head, forehead, pale throat, brow and ringed eyes
    ellipsoidFine({ p: [Z35, Z18, 0], s: [Z26, Z42, Z48] }),
    box({ p: [Z36, Z36, 0], s: [Z18, Z07, Z32], r: ROT_Z_08, h: U104 }),
    box({ p: [Z3, -Z1, 0], s: [Z18, Z24, Z3], r: ROT_Z_12, h: U13, f: Z85 }),
    ...brow(Z42, Z3, Z19),
    ...eyeFine(Z43, Z24, Z19),
    // blunt muzzle: upper/lower jaw, chin, broad nose, mouth line
    box({ p: [Z45, Z1, 0], s: [Z1, Z24, Z34], h: U106 }),
    box({ p: [Z44, -Z06, 0], s: [Z11, Z12, Z3], h: U114 }),
    box({ p: [Z45, -Z18, 0], s: SIZE_8524, h: U128 }),
    box({ p: POS_485130, s: [Z03, Z1, Z24], h: Z3 }),
    box({ p: [Z46, -N35, 0], s: [Z08, N16, Z3], h: Z52 }),
    // thick muscular tail in tapering ringed segments to x=-.5
    box({ p: [-Z3, -Z08, 0], s: [Z2, Z36, Z36], h: Z92, f: Z75 }),
    box({ p: [-Z345, -Z12, 0], s: [Z03, Z32, Z34], h: Z74, f: Z85 }),
    box({ p: VEC39_66, s: [Z13, Z28, Z3], h: Z86, f: Z9 }),
    box({ p: [-Z43, -Z18, 0], s: [Z03, Z24, Z26], h: Z68, f: Z95 }),
    cone({ p: [-Z465, -Z2, 0], s: [Z16, Z07, Z2], r: ROT_TIP_NEG_X, h: Z7 }),
    ...strands(-Z465, -Z27, Z07, Z1, Z62, Z05),
    // short legs, broad webbed feet: toe rows, claws, web panels
    ...pawsFine(Z22, -Z18, Z17, [Z04, Z04], Z92),
    ...[Z22, -Z18].flatMap(x =>
      both(side => box({ p: [x + Z05, -Z475, side * Z38], s: [Z16, Z03, Z22], h: Z66, f: 0 })),
    ),
  ]
}

function chacal(): BufferGeometry[] {
  // Definitive model (round 84): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, nose x=.5, tail x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Slim jackal under a black
  // saddle blanket with dark fur rows, tall pointed ears, pale cheeks,
  // narrow pointed muzzle and a bushy hanging tail with a dark tip
  // (dorso coat, strong) — slimmer and longer-legged than the lobo.
  return [
    ellipsoidFine({ p: POS_NEG082200, s: [Z58, Z34, Z42], f: Z35 }),
    ellipsoidFine({ p: [Z13, Z18, 0], s: [Z3, Z42, Z44], f: Z45 }),
    ellipsoid({ p: [-Z31, Z24, 0], s: [Z26, Z32, Z4], h: Z98, f: Z3 }),
    ellipsoid({ p: POS_NEG060600, s: [Z48, Z15, Z36], h: U12, f: Z3 }),
    // black saddle blanket over back and flanks, dark rows on top
    ellipsoidLow({ p: [-Z12, Z36, 0], s: [Z58, Z24, Z44], h: Z4, f: Z45 }),
    ...backRows([-Z3, -Z15, 0, Z1], Z44, Z34),
    ...muscles(Z18, -Z3, -Z05, Z33, SIZE_182612),
    ...both(side => [
      // saddle edge dropping over the flank in dark strands
      ...[-Z24, -Z08, Z06].map(x =>
        box({ p: [x, Z18, side * Z35], s: SIZE_7247, r: [side * Z15, 0, Z1], h: Z46, f: Z5 }),
      ),
    ]),
    // pale cheek ruff; tall pointed ears with pale inner ear
    ...cheekStrands(Z28, Z1, Z32, 1.0),
    ...erectEars(Z3, 0.354, Z18, [Z13, Z3, Z1], Z66, U132),
    // slim neck, pale throat and head with forehead
    ellipsoidLow({ p: [Z25, Z26, 0], s: [Z22, Z4, Z44], h: Z94, f: Z8 }),
    ellipsoidLow({ p: [Z27, -Z02, 0], s: [Z18, Z26, Z34], h: U126, f: Z85 }),
    ...headFine(Z35, Z27, [Z24, Z38, Z44], Z98),
    // narrow pointed muzzle: shared carnivore face plus tapered tip
    ...muzzleFine(Z22, U112, Z06),
    cone({ p: [Z455, Z17, 0], s: [Z13, Z09, Z18], r: ROT_TIP_X, h: U105 }),
    // bushy hanging tail in segments, dark tip at x=-.5
    box({ p: [-Z4, Z12, Z1], s: [Z13, Z34, Z17], r: ROT_Z_14, h: Z9 }),
    box({ p: [-Z43, -Z12, Z1], s: [Z11, Z3, Z16], r: ROT_Z_08, h: Z78 }),
    ellipsoidLow({ p: [-Z445, -Z33, Z1], s: [Z11, Z24, Z15], h: Z42 }),
    ...strands(-Z465, -Z42, Z07, Z12, Z36, Z05),
    // long thin legs, narrow paws, toe rows and claws
    ...pawsFine(Z19, -Z3, Z12, CLAWS_0505, Z9),
  ]
}

function raposa(): BufferGeometry[] {
  // Definitive model (round 84): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, nose x=.5, brush x=-.5,
  // paws y=-.5 and outer faces z=+-.5. Slim red fox with an enormous
  // brush tail in ringed segments ending in a pale tip, huge
  // triangular ears with dark tips, pale cheek ruff and chest, long
  // pointed muzzle and dark stockings on thin legs (dorso coat).
  return [
    ellipsoidFine({ p: [0, 0.0, 0], s: [Z48, Z42, Z6], f: Z35 }),
    ellipsoidFine({ p: [Z16, -Z02, 0], s: [Z3, Z46, Z6], f: Z45 }),
    ellipsoid({ p: [-Z18, Z02, 0], s: [Z24, Z4, Z54], h: Z98, f: Z3 }),
    ellipsoid({ p: [0, -Z14, 0], s: [Z42, Z22, Z5], h: U13, f: Z3 }),
    ellipsoid({ p: [-Z02, Z2, 0], s: [Z42, Z18, Z5], h: Z92, f: Z45 }),
    ...backRows([-Z18, -Z05, Z08], Z36, Z84),
    ...muscles(Z18, -Z16, -Z04, Z33, SIZE_182612, Z16, Z02),
    ...both(side => [
      // dark tip over the huge triangular ear
      cone({ p: [Z315, Z43, side * Z14], s: [Z09, Z14, Z06], r: [side * Z15, 0, -Z1], h: Z36 }),
    ]),
    // pale cheek ruff; huge triangular ears with pale inner ear
    ...cheekStrands(Z3, Z08, Z22, U122),
    ...erectEars(Z32, Z35, Z13, [Z16, Z3, Z08], Z74, U134),
    // slim neck, pale chest and head with forehead
    box({ p: [Z27, Z2, 0], s: [Z17, Z4, Z3], r: ROT_Z_NEG_25, h: Z96, f: Z8 }),
    ellipsoidLow({ p: [Z29, -Z04, 0], s: [Z18, Z28, Z34], h: U142, f: Z85 }),
    ...headFine(Z37, Z18, [Z21, Z34, Z42], Z94),
    // long pointed muzzle: shared carnivore face plus tapered tip
    ...muzzleFine(Z2, U128, Z04),
    cone({ p: [Z455, Z15, 0], s: [Z13, Z09, Z16], r: ROT_TIP_X, h: U112 }),
    // enormous brush tail in ringed segments, pale tip at x=-.5
    ellipsoidLow({ p: [-Z28, -Z02, 0], s: [Z2, Z5, Z36], r: ROT_Z_22, h: Z92, f: Z9 }),
    box({ p: [-Z345, -Z06, 0], s: [Z04, Z42, Z34], r: ROT_Z_18, h: Z8, f: Z95 }),
    ellipsoidLow({ p: [-Z39, -Z18, 0], s: [Z17, Z44, Z34], r: ROT_Z_16, h: Z98 }),
    box({ p: [-Z43, -Z24, 0], s: [Z04, Z34, Z3], r: ROT_Z_10, h: U118 }),
    ellipsoidLow({ p: [-Z45, -Z3, 0], s: [Z1, Z32, Z17], h: 1.48 }),
    ...strands(-Z465, -Z42, Z07, Z12, U14, Z06),
    // thin legs with dark stockings, narrow paws, toe rows, claws
    ...pawsFine(Z2, -Z16, Z12, CLAWS_0505, Z5),
  ]
}

function preguica(): BufferGeometry[] {
  // Definitive model (round 85): smoother masses and secondary anatomy
  // inside the same envelope — crown y=.5, muzzle x=.5, rump x=-.5,
  // feet y=-.5 and arms z=+-.5. Shaggy upright pear body with fur
  // rows/strands, tiny round head with a pale face disc cut by dark
  // eye stripes, very long forelimbs ending in three huge curved
  // claws and short hind legs; no visible tail (manchas coat).
  return [
    ellipsoidFine({ p: POS_NEG120200, s: [Z5, Z82, Z5], f: Z35 }),
    ellipsoidFine({ p: [Z06, -Z08, 0], s: [Z34, Z7, Z46], h: Z98, f: Z45 }),
    ellipsoid({ p: VEC39_32, s: [Z34, Z6, Z48], h: Z96, f: Z3 }),
    box({ p: [-Z47, -Z18, 0], s: [Z06, Z4, Z34], h: Z9, f: Z3 }),
    ellipsoidLow({ p: [0, -Z3, 0], s: [Z4, Z4, Z44], h: U114, f: Z3 }),
    // shaggy mantle over the shoulders, fur rows down the back and
    // long strands wrapping the flanks and chest
    ...both(side =>
      ellipsoidLow({ p: [-Z18, Z26, side * Z18], s: [Z4, Z36, Z22], h: Z82, f: Z45 }),
    ),
    ...backRows([-Z34, -Z22, -Z1], Z42, Z8),
    ...[Z24, Z06, -Z12, -Z3].map(y =>
      box({ p: [-Z44, y, 0], s: [Z08, Z12, Z3], r: ROT_Z_18, h: Z84, f: Z4 }),
    ),
    ...cheekStrands(-Z05, -Z05, Z3, Z9),
    ...breastRows(Z22, -Z05, Z26, U108, Z15),
    ...neckRows(Z18, Z18, Z05, Z34, Z9, Z2),
    ...both(side => [
      // cheek under the pale face disc
      ellipsoidLow({ p: [Z3, Z2, side * Z2], s: [Z18, Z24, Z12], h: U11 }),
      // dark eye stripe slanting over the pale face, nostril slit
      box({ p: [Z435, Z37, side * Z12], s: [Z04, Z13, Z06], r: [side * -Z45, 0, -Z25], h: Z32 }),
      box({ p: [Z49, Z29, side * Z04], s: SIZE_0203504, h: Z18 }),
      // shaggy strands over the shoulder mantle
      ...TRIO.map(i =>
        box({
          p: [-Z3 + i * Z1, Z34 - i * Z05, side * Z34],
          s: [Z08, Z24, Z09],
          r: [side * Z2, 0, Z3],
          h: Z86 + i * Z05,
          f: Z6,
        }),
      ),
    ]),
    // tiny round head, forehead, pale face disc and blunt muzzle
    ellipsoidFine({ p: [Z24, Z34, 0], s: [Z3, Z3, Z36] }),
    box({ p: [Z26, Z46, 0], s: SIZE_200830, h: Z95 }),
    ellipsoidLow({ p: [Z38, Z32, 0], s: [Z18, Z28, Z3], h: U142 }),
    box({ p: [Z465, Z24, 0], s: [Z07, Z14, Z22], h: U118 }),
    box({ p: [Z49, Z29, 0], s: [Z02, Z07, Z14], h: Z35 }),
    box({ p: [Z475, Z185, 0], s: [Z05, N16, Z16], h: Z55 }),
    box({ p: [Z44, Z15, 0], s: [Z1, Z06, Z2], h: U13 }),
    ...brow(Z42, Z42, Z11, Z07, U11),
    ...eyeFine(Z44, Z36, Z11),
    // very long forelimbs: shoulder muscle, upper arm, elbow,
    // forearm, wrist and three huge curved claws hooking forward
    ...both(side => [
      box({ p: [Z14, Z18, side * Z38], s: SIZE_203018, r: ROT_Z_NEG_15, h: Z95, f: Z2 }),
      limbFine({ p: [Z18, 0, side * Z42], s: [Z16, Z72, Z16], r: ROT_Z_NEG_14, h: Z9, f: Z55 }),
      ...[Z12, -Z08].map(y =>
        box({ p: [Z2, y, side * Z43], s: [Z12, Z1, Z09], r: [side * Z12, 0, Z2], h: Z84, f: Z5 }),
      ),
      box({ p: [Z26, -Z32, side * Z43], s: SIZE_131214, h: Z84, f: Z3 }),
      limbFine({ p: [Z31, -Z35, side * Z435], s: [Z13, Z24, Z13], r: ROT_Z_NEG_45, h: Z86, f: Z2 }),
      box({ p: [Z4, -Z46, side * Z42], s: [Z14, Z08, Z16], h: Z8, f: 0 }),
      ...OFFSETS_05.map(dz =>
        cone({ p: [Z42, -Z44, side * Z42 + dz], s: [Z13, Z16, Z04], r: [0, 0, -Q - Z5], h: U135, f: 0 }),
      ),
    ]),
    // short hind legs tucked under the rump: thigh, shin, broad
    // foot, toe row and three curved claws
    ...both(side => [
      ellipsoidLow({ p: [-Z22, -Z34, side * Z3], s: [Z38, Z32, Z24], h: Z92, f: Z15 }),
      box({ p: [-Z02, -Z42, side * Z38], s: [Z24, Z16, Z2], h: Z88, f: 0 }),
      box({ p: [Z08, -Z46, side * Z38], s: [Z36, Z08, Z24], h: Z82, f: 0 }),
      ...toeRow(Z24, side, Z38, TOE_OFFSETS_06),
      ...TOE_OFFSETS_06.map(dz =>
        cone({ p: [Z3, -Z45, side * Z38 + dz], s: [Z1, Z12, Z04], r: [0, 0, -Q - Z4], h: U13, f: 0 }),
      ),
    ]),
  ]
}

function coala(): BufferGeometry[] {
  // Definitive model (round 85): smoother masses and secondary anatomy
  // inside the same envelope — ear tops y=.5, nose x=.5, rump x=-.5,
  // feet y=-.5 and ears/feet z=+-.5. Stocky seated marsupial with
  // enormous fluffy round ears, a huge dark oval nose, pale chest
  // rows and strong climbing arms; no visible tail (dorso coat).
  return [
    ellipsoidFine({ p: [-Z12, -Z26, 0], s: [Z6, Z48, Z42], f: Z35 }),
    ellipsoidFine({ p: [Z06, -Z26, 0], s: [Z4, Z48, Z44], h: Z98, f: Z45 }),
    ellipsoid({ p: [-Z32, -Z32, 0], s: SIZE_363646, h: Z96, f: Z3 }),
    box({ p: [-Z47, -Z3, 0], s: [Z06, Z32, Z42], h: Z92, f: Z3 }),
    ellipsoidLow({ p: [Z02, -Z34, 0], s: [Z44, Z32, Z48], h: U13, f: Z3 }),
    // fur rows along the rounded back and pale chest rows
    ...backRows(XS_NEG301602, Z08, Z86),
    ...breastRows(Z24, -Z12, Z34, 1.36, Z15),
    ...both(side => [
      // cheek beside the muzzle
      ellipsoidLow({ p: [Z28, Z06, side * Z28], s: [Z2, Z28, Z14], h: U108 }),
      // nostril slit in the huge oval nose
      box({ p: [Z49, Z2, side * Z05], s: [Z02, Z08, Z04], h: Z15 }),
      // enormous fluffy ear: dark rim, pale fluff and a rim tuft
      ellipsoid({ p: [Z08, Z34, side * Z36], s: [Z3, Z32, Z28], h: Z78 }),
      ellipsoidLow({ p: [Z16, Z34, side * Z4], s: SIZE_222620, h: U15 }),
      ellipsoidLow({ p: [Z2, Z32, side * Z42], s: [Z16, Z2, Z16], h: U128 }),
      cone({ p: [Z02, Z44, side * Z42], s: [Z08, Z12, Z08], r: [side * Z4, 0, Z3], h: U135 }),
    ]),
    // big round head, forehead, muzzle, chin and mouth line
    ellipsoidFine({ p: [Z2, Z26, 0], s: [Z44, Z48, Z66] }),
    box({ p: [Z24, Z42, 0], s: [Z24, Z08, Z36], h: Z96 }),
    ellipsoidLow({ p: [Z34, Z1, 0], s: [Z26, Z32, Z46], h: U116 }),
    box({ p: [Z42, -Z04, 0], s: SIZE_120826, h: U13 }),
    box({ p: [Z465, Z02, 0], s: [Z07, N16, Z2], h: Z55 }),
    // huge oval nose dominating the face, bridge and shine
    ellipsoidLow({ p: [Z43, Z26, 0], s: [Z14, Z34, Z24], h: Z28 }),
    box({ p: [Z4, Z4, 0], s: SIZE_101216, h: Z4 }),
    box({ p: [Z485, Z34, 0], s: [Z03, Z1, Z1], h: Z5 }),
    ...brow(Z38, Z36, Z2, Z08, Z9),
    ...eyeFine(Z4, Z28, Z2),
    // strong climbing arms: shoulder, upper arm, elbow, forearm,
    // paw, toe row and three curved claws
    ...both(side => [
      box({ p: [Z12, -Z02, side * Z26], s: SIZE_203018, r: ROT_Z_NEG_12, h: Z94, f: Z2 }),
      limbFine({ p: [Z16, -Z2, side * Z3], s: [Z16, Z5, Z15], r: ROT_Z_NEG_20, h: Z88, f: Z3 }),
      box({ p: [Z24, -Z38, side * Z38], s: SIZE_131214, h: Z82, f: Z1 }),
      limbFine({ p: [Z29, -Z38, side * Z38], s: [Z13, Z2, Z14], r: ROT_Z_NEG_40, h: Z85, f: Z1 }),
      box({ p: [Z36, -Z46, side * Z36], s: [Z2, Z08, Z2], h: Z8, f: 0 }),
      ...toeRow(Z44, side, Z36, TOE_OFFSETS_06),
      ...TOE_OFFSETS_06.map(dz =>
        cone({ p: [Z465, -Z455, side * Z36 + dz], s: [Z09, Z07, N35], r: [0, 0, -Q - Z35], h: Z35, f: 0 }),
      ),
    ]),
    // seated hind legs: thigh, shin, broad splayed foot, toe row
    // and four claws
    ...both(side => [
      ellipsoidLow({ p: [-Z18, -Z36, side * Z36], s: [Z44, Z28, Z28], h: Z92, f: Z15 }),
      box({ p: [Z02, -Z42, side * Z4], s: [Z26, Z16, Z2], h: Z88, f: 0 }),
      box({ p: [Z16, -Z46, side * Z38], s: [Z4, Z08, Z24], h: Z84, f: 0 }),
      ...toeRow(Z34, side, Z38, TOES),
      ...TOES.map(dz =>
        cone({ p: [Z4, -Z455, side * Z38 + dz], s: [Z08, Z06, N35], r: ROT_TIP_X_30, h: Z4, f: 0 }),
      ),
    ]),
  ]
}

function castor(): BufferGeometry[] {
  // Definitive model (round 85): smoother masses and secondary anatomy
  // inside the same envelope — back/ears y=.5, teeth x=.5, paddle
  // tip x=-.5, feet/paddle y=-.5 and outer faces z=+-.5. Low barrel
  // rodent with coarse fur rows, blunt square muzzle with orange
  // incisors, whisker pads, tiny round ears, broad webbed hind feet
  // and a broad flat scaly paddle tail (dorso coat).
  return [
    ellipsoidFine({ p: [0, -Z22, 0], s: [Z66, Z44, 1], f: Z35 }),
    ellipsoidFine({ p: [-Z08, 0.0, 0], s: [Z58, Z24, Z74], h: Z96, f: Z45 }),
    ellipsoid({ p: [-Z24, -Z24, 0], s: [Z34, Z4, Z96], h: Z97, f: Z3 }),
    ellipsoidLow({ p: [Z02, -Z36, 0], s: [Z56, Z26, Z8], h: U114, f: Z3 }),
    // coarse fur rows along the back, flank muscles and skin folds
    ...backRows([-Z26, -Z12, Z02, Z14], Z14, Z8),
    ...flankStrands(XS_NEG261202, -Z02, Z34, [Z1, Z26, Z08], Z92),
    ...whiskerPads(Z42, 0, Z2, U12),
    ...both(side => [
      // cheek on the muzzle
      box({ p: [Z3, -Z02, side * Z24], s: SIZE_2314, r: ROT_Z_12, h: U104 }),
      // tiny round ear with pale inner ear, top at y=.5
      ellipsoidLow({ p: [Z24, Z41, side * Z22], s: [Z12, Z18, Z1], h: Z72 }),
      box({ p: [Z27, Z41, side * Z22], s: [Z05, Z09, Z06], h: U12 }),
      // orange incisor below the muzzle (pale-warm shade read)
      box({ p: [Z475, -Z18, side * N55], s: SIZE_5149, h: U155 }),
    ]),
    // blunt head, forehead, brow, ringed eyes and square muzzle
    ellipsoidFine({ p: [Z32, -Z04, 0], s: [Z33, Z38, Z72] }),
    box({ p: [Z34, Z28, 0], s: [Z22, Z1, Z44] }),
    ...brow(Z42, Z28, Z2, Z08, U102),
    ...eyeFine(Z44, Z2, Z2),
    ...bluntMuzzle(-Z02, Z44),
    // broad flat paddle tail trailing on the floor: muscular base,
    // paddle and a grid of scale bands over the top
    ellipsoidLow({ p: [-Z28, -Z24, 0], s: [Z24, Z3, Z5], h: Z9, f: Z5 }),
    box({ p: [-Z34, -Z4, 0], s: [Z32, Z2, Z96], h: Z58, f: Z65 }),
    ellipsoidLow({ p: [-Z42, -Z4, 0], s: [Z16, Z2, 1], h: Z52, f: Z8 }),
    ...[-Z26, -Z33, -Z4, -Z46].map(x =>
      box({ p: [x, -Z285, 0], s: [N25, Z03, Z9], h: Z38, f: Z7 }),
    ),
    ...[-Z18, 0, Z18].map(z =>
      box({ p: [-Z36, -Z28, z], s: [Z24, N25, Z03], h: Z44, f: Z7 }),
    ),
    // short legs, broad feet with webbing, toe rows and claws;
    // the hind feet carry an extra broad webbed panel
    ...pawsFine(Z22, -Z14, Z17, [Z04, Z05]),
    ...[Z22, -Z14].flatMap(x =>
      both(side =>
        box({ p: [x + Z06, -Z485, side * Z38], s: [Z2, Z03, Z22], h: Z7, f: 0 }),
      ),
    ),
    ...both(side =>
      box({ p: [-Z06, -Z47, side * Z38], s: [Z3, Z06, Z24], h: Z78, f: 0 }),
    ),
  ]
}

function texugo(): BufferGeometry[] {
  // Definitive model (round 86): smoother masses and secondary anatomy
  // inside the same envelope — back/ear tips y=.5, nose x=.5, tail
  // x=-.5, paws y=-.5 and flank band z=+-.5. Low broad badger with a
  // grizzled grey back in coarse fur rows over a black belly and legs,
  // a white wedge head split by two segmented black stripes running
  // nose to ears, small pale-tipped ears, whisker pads, a short pale
  // tail and long fore digging claws (dorso coat).
  return [
    ellipsoidFine({ p: POS_NEG120200, s: [Z58, Z52, Z46], r: ROT_Z_18, f: Z35 }),
    ellipsoidFine({ p: [-Z02, Z4, 0], s: [Z4, Z2, Z44], r: ROT_Z_10, h: U106, f: Z45 }),
    ellipsoid({ p: POS_NEG36N26, s: [Z26, Z3, Z46], h: Z98, f: Z3 }),
    ellipsoidLow({ p: [Z12, Z36, 0], s: [Z3, Z24, Z44], h: U102, f: Z45 }),
    ellipsoidLow({ p: [-Z06, -Z3, 0], s: [Z56, Z22, Z46], h: Z32, f: Z3 }),
    ellipsoidLow({ p: [Z2, -Z24, 0], s: VEC39_17, h: Z4, f: Z5 }),
    // black flank band under the grey back, coarse fur rows along
    // the back and grizzled strands wrapping the flanks
    ...flankBand(-Z08, -Z14, Z54, Z44, Z36),
    ...backRows([-Z28, -Z16, -Z04, Z08], Z47, Z9),
    ...cheekStrands(Z02, -Z04, Z28, Z95),
    ...whiskerPads(Z42, -Z06, Z17, U135),
    ...both(side => [
      // the two black head stripes in segments, nose to ears
      box({ p: [Z45, 0.0, side * Z17], s: SIZE_796, r: [side * Z3, 0, -Z2], h: Z18 }),
      box({ p: [Z38, Z08, side * Z22], s: [Z14, Z1, Z06], r: [side * Z35, 0, -Z35], h: Z18 }),
      box({ p: [Z29, Z16, side * Z24], s: [Z12, Z1, Z06], r: [side * Z3, 0, -Z4], h: Z18 }),
      // small dark ear with pale tip and inner ear, tip at y=.5
      ellipsoidLow({ p: [Z24, Z38, side * Z22], s: [Z13, Z2, Z1], h: Z35 }),
      box({ p: [Z24, Z47, side * Z22], s: [Z09, Z06, Z07], h: U15 }),
      box({ p: [Z27, Z38, side * Z22], s: [Z05, Z1, Z06], h: U12 }),
    ]),
    // white wedge head, forehead, brow and ringed eyes in the stripes
    ellipsoidFine({ p: [Z34, -Z02, 0], s: [Z31, Z44, Z28], h: U145 }),
    box({ p: [Z34, Z18, 0], s: [Z22, Z08, Z36], h: U15 }),
    ...brow(Z4, Z08, Z15, Z08, U15),
    ...eyeFine(Z42, -Z02, Z15),
    // long muzzle: upper/lower jaw, chin, mouth line, dark nose
    ...jawFine(0, Z38, U142, Z25),
    // short pale tail in strands reaching the rear face
    ellipsoidLow({ p: [-0.428, -Z08, 0], s: [Z12, Z32, Z24], r: ROT_Z_25, h: U13, f: Z9 }),
    ...strands(-Z465, -Z2, Z06, Z14, U135),
    // short powerful black legs, broad paws, toe rows and long
    // fore digging claws
    ...pawsFine(Z2, -Z3, Z17, [Z14, Z07], Z45),
  ]
}

function tatu(): BufferGeometry[] {
  // Definitive model (round 86): smoother masses and secondary anatomy
  // inside the same envelope — shell crown/ear tips y=.5, nose x=.5,
  // tail x=-.5, feet y=-.5 and shell skirt z=+-.5. High domed armour
  // shell with rigid shoulder/rump shields in beaded scutes and four
  // movable transverse bands with dark grooves wrapping the flanks,
  // a pointed flattened head with a scute cap and tall ears, whisker
  // pads, a long ringed tapering tail and digging claws (listras coat).
  return [
    ellipsoidFine({ p: [-Z08, -Z06, 0], s: [Z66, Z6, Z6], f: Z3 }),
    ellipsoidFine({ p: [-Z1, Z24, 0], s: [Z5, Z44, Z4], h: U105, f: Z35 }),
    ellipsoid({ p: [-Z06, Z36, 0], s: [Z44, Z28, Z32], h: U118, f: Z3 }),
    // rigid shoulder and rump shields, skirt reaching both faces
    ellipsoidLow({ p: [Z15, -Z14, 0], s: [Z28, Z44, Z66], h: Z92, f: Z35 }),
    ellipsoidLow({ p: [-Z3, -Z14, 0], s: [Z28, Z44, Z66], h: Z92, f: Z3 }),
    ...flankBand(-Z08, -Z28, Z6, Z26, Z76),
    // movable transverse bands over the dome and down the flanks,
    // dark grooves between them
    ...[-Z2, -Z11, -Z02, Z07].flatMap(x => [
      box({ p: [x, Z38, 0], s: [N55, Z2, Z38], h: U112, f: Z35 }),
      box({ p: [x + N45, Z36, 0], s: [Z02, Z19, Z4], h: Z5, f: Z35 }),
      ...both(side =>
        box({ p: [x, Z08, side * Z28], s: [N55, Z3, Z12], r: rotX(side, Z25), h: U105, f: Z35 }),
      ),
    ]),
    // beaded scutes in rows over the rigid shields
    ...[Z15, -Z3].flatMap(x =>
      [-Z15, -Z05, Z05, Z15].map(z =>
        box({ p: [x, Z42 - Math.abs(z) * Z35, z], s: [Z11, Z07, Z11], r: [z * U12, 0, 0], h: Z82, f: Z35 }),
      ),
    ),
    ...whiskerPads(Z4, -Z14, Z2, U12),
    ...both(side => [
      // cheek under the head plate, nostril in the pointed snout
      ellipsoidLow({ p: [Z28, -Z12, side * Z2], s: SIZE_182612, h: U11 }),
      box({ p: [Z49, -Z05, side * Z05], s: SIZE_SLIT, h: Z2 }),
      // tall ear with pale inner ear, tip at y=.5
      cone({ p: [Z27, Z33, side * Z16], s: [Z12, Z34, Z1], r: [side * Z18, 0, -Z12], h: Z9 }),
      cone({ p: [Z29, Z32, side * Z16], s: [Z06, Z24, Z05], r: [side * Z18, 0, -Z12], h: U13 }),
    ]),
    // pointed flattened head, scute cap, brow and ringed eyes
    ellipsoidFine({ p: [Z33, -Z1, 0], s: [Z26, Z34, Z34], h: U106 }),
    box({ p: [Z34, Z18, 0], s: SIZE_200734, h: Z9 }),
    ...brow(Z39, Z17, Z19, Z07, Z95),
    ...eyeFine(Z4, Z08, Z19),
    // pointed snout, jaw, mouth line and nose at x=.5
    cone({ p: [Z42, -Z08, 0], s: [Z12, Z16, Z3], r: ROT_TIP_X }),
    box({ p: [Z42, -Z2, 0], s: SIZE_120826, h: U112 }),
    box({ p: [Z46, -Z15, 0], s: SIZE_71622, h: Z5 }),
    box({ p: [Z49, -Z08, 0], s: [Z02, Z1, Z18], h: Z45 }),
    // long ringed tapering tail trailing to the rear face
    cone({ p: [-Z4, -Z26, 0], s: SIZE_202020, r: [0, 0, Q + Z18], h: Z88, f: Z9 }),
    ...[-Z33, -Z38, -Z43].map((x, i) =>
      box({ p: [x, -Z22 - i * Z04, 0], s: [Z04, Z18 - i * Z03, Z18 - i * Z03], h: Z95, f: Z9 }),
    ),
    ...[-Z355, -Z405].map((x, i) =>
      box({ p: [x, -Z24 - i * Z04, 0], s: [Z02, Z16 - i * Z03, Z16 - i * Z03], h: Z55, f: Z9 }),
    ),
    // short legs, broad paws, toe rows and digging claws
    ...pawsFine(Z18, -Z28, Z16, [Z13, Z06], Z85),
  ]
}

function porcoEspinho(): BufferGeometry[] {
  // Definitive model (round 86): smoother masses and secondary anatomy
  // inside the same envelope — quill tips y=.5, nose x=.5, rear quills
  // x=-.5, feet y=-.5 and quill skirt z=+-.5. Round body armoured in
  // long alternating dark/pale quills in rows over the dome, flanks
  // and rear, a quill crest over a small blunt head, whisker pads, a
  // short tail hidden under the rear quills and short legs under the
  // skirt (listras coat).
  const quills: BufferGeometry[] = []
  const rows: Array<[number, number, number]> = [
    // [x, centre y, back tilt]
    [-Z36, -Z1, Z85],
    [-Z27, 0.0, Z68],
    [-Z17, Z1, Z5],
    [-Z06, Z18, Z32],
    [Z05, 0.348, Z14],
    [Z15, Z18, -Z02],
  ]
  rows.forEach(([x, y, tilt], row) => {
    ;[-Z32, -Z16, 0, Z16, Z32].forEach((z, col) => {
      quills.push(
        cone({
          p: [x, y - Math.abs(z) * Z42, z],
          s: [Z09, Z3, Z09],
          r: [z * U19, 0, tilt],
          h: (row + col) % 2 === 0 ? Z32 : U142,
          f: Z75,
        }),
      )
    })
  })
  return [
    ellipsoidFine({ p: [-Z08, Z02, 0], s: [Z64, Z6, Z68], f: Z35 }),
    ellipsoid({ p: [-Z26, Z08, 0], s: [Z44, Z48, Z66], h: Z95, f: Z4 }),
    ellipsoidLow({ p: VEC39_41, s: [Z56, Z12, Z62], h: U112, f: Z3 }),
    ellipsoidLow({ p: [-Z42, -Z02, 0], s: [Z16, Z4, Z54], h: Z5, f: Z5 }),
    // dark skirt band under the quills reaching both side faces
    ...flankBand(-Z12, -Z12, Z52, Z24, Z52),
    ...quills,
    // flank quills fanning out over the skirt, alternating shades
    ...both(side =>
      XS_30180606.map((x, i) =>
        cone({
          p: [x, -Z08, side * Z34],
          s: SIZE_092809,
          r: [side * 1.0, 0, Z35],
          h: i % 2 === 0 ? U142 : Z32,
          f: Z7,
        }),
      ),
    ),
    // rear quills fanning back over the hidden tail
    ...[-Z24, -Z12, 0, Z12, Z24].map((z, i) =>
      cone({
        p: [-Z37, Z04, z],
        s: SIZE_092809,
        r: [z * U12, 0, Z95],
        h: i % 2 === 0 ? Z32 : U142,
        f: Z8,
      }),
    ),
    // quill crest over the small blunt head
    ...[-Z18, -Z09, 0, Z09, Z18].map((z, i) =>
      cone({
        p: [Z22, Z28, z],
        s: [N75, Z36, N75],
        r: [z * U16, 0, Z42],
        h: i % 2 === 0 ? U142 : Z32,
        f: Z85,
      }),
    ),
    ...whiskerPads(Z4, -Z22, Z22, U125),
    ...both(side => [
      // cheek beside the muzzle, nostril in the dark nose
      ellipsoidLow({ p: [Z3, -Z24, side * Z26], s: [Z18, Z24, Z12], h: U118 }),
      box({ p: [Z49, -Z07, side * Z05], s: SIZE_SLIT, h: Z18 }),
      // small ear with pale inner ear under the crest
      ellipsoidLow({ p: [Z25, Z1, side * Z25], s: SIZE_111609, h: Z75 }),
      box({ p: [Z28, Z1, side * Z25], s: SIZE_050805, h: U125 }),
    ]),
    // small blunt head, forehead and ringed eyes
    ellipsoidFine({ p: [Z32, -Z24, 0], s: [Z32, Z34, Z42], h: U11 }),
    box({ p: [Z34, Z14, 0], s: SIZE_200734, h: U105 }),
    ...eyeFine(Z41, Z02, Z2),
    // short muzzle: upper/lower jaw, chin, mouth line and dark nose
    box({ p: [Z44, -Z2, 0], s: [Z12, Z26, Z28], h: U106 }),
    box({ p: [Z42, -Z32, 0], s: [Z12, Z09, Z28], h: U118 }),
    box({ p: [Z47, -Z24, 0], s: [Z05, N16, Z24], h: Z5 }),
    box({ p: [Z485, -Z1, 0], s: [Z03, Z13, Z24], h: Z35 }),
    // short tail stub hidden under the rear quills
    cone({ p: [-Z42, -Z34, 0], s: [Z09, Z14, Z09], r: [0, 0, Q + Z3], h: Z6, f: Z8 }),
    // short legs under the skirt, broad paws, toe rows and claws
    ...legs(Z18, -Z28, -Z26, Z14),
    ...paws(Z18, -Z28, Z26, Z6, U12),
    ...[Z18, -Z28].flatMap(x =>
      both(side => [
        ...toeRow(x + Z11, side, Z38, TOE_OFFSETS_06),
        ...TOE_OFFSETS_06.map(dz =>
          cone({ p: [x + Z16, -Z465, side * Z38 + dz], s: SIZE_040904, r: ROT_TIP_X_25, h: U13, f: 0 }),
        ),
      ]),
    ),
  ]
}

/** Lagomorph legs (silhouette revision slimming): enormous hind
 *  thigh, hock and long hind foot, thin foreleg and forefoot, shared
 *  by lebre (long and lean) and coelho (round and short); the row is
 *  thigh p/s/z, hock p, hind-foot x/length, foreleg p/s, wrist y and
 *  forefoot x/length. Feet y=-.5, outer faces z=+-.5. */
function lagomorphLegs(hare: boolean) {
  const [tx, ty, tsx, tsy, tsz, tz, hx, hy, fx, fsx, ex, ey, esx, esy, wy, gx, gsx] = hare
    ? [-Z3, -Z12, Z4, Z62, Z26, Z36, -Z08, -Z34, -Z18, Z6, Z25, -Z28, Z09, Z44, -Z42, Z31, Z3]
    : [-Z28, -Z2, Z44, Z52, Z32, Z34, -Z13, -Z38, -Z22, Z46, Z23, -Z34, Z13, Z32, -Z44, Z29, Z24]
  return both(side => [
    ellipsoidFine({ p: [tx, ty, side * tz], s: [tsx, tsy, tsz], h: Z96, f: Z3 }),
    box({ p: [hx, hy, side * Z38], s: [Z17, Z15, Z2], h: Z88, f: 0 }),
    box({ p: [fx, -Z46, side * Z38], s: [fsx, Z08, Z24], h: Z92, f: 0 }),
    limbFine({ p: [ex, ey, side * Z3], s: [esx, esy, Z12], h: Z85, f: 0 }),
    box({ p: [ex, wy, side * Z34], s: [Z12, Z08, Z18], h: 0.81, f: 0 }),
    box({ p: [gx, -Z46, side * Z38], s: [gsx, Z08, Z24], h: 0.89, f: 0 }),
  ])
}

function lebre(): BufferGeometry[] {
  // Definitive model (round 87): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, nose x=.5, tail x=-.5,
  // feet y=-.5 and thighs/feet z=+-.5. Grizzled hare with coarse fur
  // rows over the back, enormous hind thighs with hocks and long hind
  // feet, thin forelegs, very long ears with pale inner faces and
  // black tips, big lateral ringed eyes, whisker pads, incisors and a
  // short white tail with a dark top (manchas coat; not the rabbit's
  // shorter plain ears and round body).
  return [
    ellipsoidFine({ p: [-Z09, Z06, 0], s: [Z64, Z6, Z6], f: Z35 }),
    ellipsoidFine({ p: [-Z13, Z24, 0], s: [Z5, Z24, Z52], h: Z92, f: Z45 }),
    ellipsoidLow({ p: [-Z02, -Z16, 0], s: [Z48, Z22, Z5], h: U118, f: Z3 }),
    ellipsoidLow({ p: [Z15, Z02, 0], s: [Z3, Z44, Z46], h: U104, f: Z45 }),
    // coarse fur rows along the back, whisker pads on the muzzle
    ...backRows([-Z28, -Z16, -Z04, Z08], Z37, Z82),
    ...whiskerPads(Z42, -Z12, Z16, U128),
    ...lagomorphLegs(true),
    ...both(side => [
      // very long ear held near-vertical, pale inner face, black tip
      ellipsoid({ p: [Z24, Z25, side * Z12], s: [Z1, Z5, Z07], r: ROT_Z_08, h: Z9 }),
      ellipsoidLow({ p: [Z25, Z25, side * Z15], s: [Z05, Z38, Z03], r: ROT_Z_08, h: U132 }),
      ellipsoidLow({ p: [Z22, Z44, side * Z12], s: [Z09, Z12, Z07], r: ROT_Z_08, h: Z22 }),
    ]),
    // elongated head, forehead, brow and big lateral ringed eyes
    ellipsoidFine({ p: [Z35, Z08, 0], s: [Z28, Z4, Z42] }),
    box({ p: [Z36, Z25, 0], s: SIZE_200734, h: Z96 }),
    ...brow(Z42, Z21, Z18, Z07, U118),
    ...eyeFine(Z43, Z14, Z19),
    // short muzzle, jaw, chin, mouth line, nose and incisors
    ...jawFine(-Z02, Z3, U112, Z35),
    ...incisors(-Z19),
    // short white tail with a dark top, in strands at the rear face
    ellipsoidLow({ p: [-Z44, 0, 0], s: [Z12, Z3, Z32], h: U138, f: Z9 }),
    ellipsoidLow({ p: [-Z45, Z11, 0], s: [Z1, Z13, Z24], h: Z28, f: Z9 }),
    ...strands(-Z47, -Z08, Z05, Z16, U142),
    // toe grooves and claws on the hind and fore feet
    ...toeClaws(Z1, Z09),
    ...toeClaws(Z43, Z07),
  ]
}

function marmota(): BufferGeometry[] {
  // Definitive model (round 87): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, nose x=.5, tail x=-.5,
  // base/feet y=-.5 and flanks/feet z=+-.5. Upright pear-shaped
  // sentinel with a pale breast in rows, grizzled flank strands,
  // cheek pouches, tiny round ears, whisker pads, incisors, forepaws
  // held at the chest with digging claws, broad splayed hind feet and
  // a short bushy dark-tipped tail (dorso coat).
  return [
    ellipsoidFine({ p: [-Z1, 0.0, 0], s: [Z38, Z96, Z38], f: Z35 }),
    ellipsoidFine({ p: [-Z16, Z2, 0], s: [Z32, Z44, Z34], h: Z92, f: Z4 }),
    ellipsoidLow({ p: [-Z1, -Z38, 0], s: [Z44, Z24, Z44], h: Z97, f: Z3 }),
    ellipsoidLow({ p: [Z12, -Z04, 0], s: [Z26, Z66, Z32], h: U122, f: Z35 }),
    // flank band, fur rows over the back, pale breast rows, cheek
    // strands, shoulder/hip muscles and whisker pads
    ...flankBand(-Z08, -Z34, Z5, Z24, Z94),
    ...backRows([-Z3, -Z2, -Z1], Z44, Z84),
    ...breastRows(Z28, -Z14, Z26, U13, Z1),
    ...muscles(Z16, -Z26, -Z2, Z28, SIZE_183016),
    ...whiskerPads(Z42, Z06, Z2, U122),
    // small forepaws held at the chest with digging claws
    ...chestPaws(Z32, -Z06, Z17, Z09),
    // grizzled flank strands wrapping the pear body
    ...flankStrands(XS_NEG241004, -Z14, Z27, SIZE_062407, Z88),
    ...both(side => [
      // cheek pouch, cheek fur, tiny round ear with pale inner ear
      // and tuft, tip at y=.5
      ellipsoidLow({ p: [Z34, Z08, side * Z22], s: [Z18, Z26, Z14], h: U118 }),
      box({ p: [Z22, 0.0, side * Z36], s: [Z08, Z28, Z08], r: [side * Z2, 0, Z25], h: U105, f: Z7 }),
      box({ p: [Z14, -Z06, side * Z4], s: [Z08, Z3, Z08], r: [side * Z2, 0, Z3], h: Z98, f: Z65 }),
      ellipsoidLow({ p: [Z2, Z44, side * Z18], s: [Z12, Z12, Z1], h: Z72 }),
      box({ p: [Z23, Z44, side * Z18], s: SIZE_050706, h: U125 }),
      cone({ p: [Z16, Z45, side * Z18], s: SIZE_040804, r: ROT_Z_50, h: Z6 }),
      // thigh and broad splayed hind foot
      ellipsoidLow({ p: [-Z18, -Z36, side * Z26], s: [Z38, Z28, Z18], h: Z95, f: Z25 }),
      box({ p: [Z16, -Z46, side * Z38], s: [Z46, Z08, Z24], h: Z88, f: 0 }),
    ]),
    // head, forehead, pale brow and high ringed eyes
    ellipsoidFine({ p: POS_303000, s: [Z3, Z34, Z26] }),
    box({ p: [Z31, Z42, 0], s: [Z2, Z07, Z3], h: Z94 }),
    ...brow(Z4, Z38, Z17, Z08, U128),
    ...eyeFine(Z41, Z32, Z17),
    // short muzzle, jaw, chin, mouth line, nose and incisors
    ...jawFine(Z1, Z42, U114, Z3),
    ...incisors(-Z01),
    // short bushy tail trailing behind, dark tip in strands
    ellipsoidLow({ p: [-Z42, -Z34, 0], s: [Z16, Z26, Z36], h: Z72, f: Z85 }),
    ellipsoidLow({ p: [-Z46, -Z3, 0], s: [Z08, Z2, Z28], h: Z38, f: Z9 }),
    ...strands(-Z47, -Z4, Z05, Z12, Z5),
    // toe grooves and claws on the splayed hind feet
    ...toeClaws(Z38, Z08),
  ]
}

function mangusto(): BufferGeometry[] {
  // Definitive model (round 87): smoother masses and secondary anatomy
  // inside the same envelope — tail tip y=.5, nose x=.5, tail x=-.5,
  // paws y=-.5 and flank band/paws z=+-.5. Long low grizzled mongoose
  // with alternating pale/dark bands over the back, cheek/flank
  // strands, a segmented dark eye stripe, small low round ears,
  // whisker pads, a pointed snout and a bushy banded tail carried
  // arched up in segments with a dark tip (listras coat).
  return [
    ellipsoidFine({ p: POS_NEG082000, s: [Z74, Z44, Z94], f: Z35 }),
    ellipsoidFine({ p: [-Z1, -Z04, 0], s: [Z62, Z26, Z88], h: Z9, f: Z4 }),
    ellipsoidLow({ p: POS_NEG023200, s: [Z62, Z34, Z9], h: U116, f: Z3 }),
    ellipsoidLow({ p: [Z16, -Z2, 0], s: [Z32, Z4, Z82], f: Z45 }),
    // flank band, grizzle bands across the back, cheek strands,
    // shoulder/hip muscles and whisker pads
    ...flankBand(-Z1, -Z28, Z58, Z34, Z94),
    ...XS_30180606.map((x, i) =>
      box({ p: [x, Z02, 0], s: [N45, Z12, Z84], h: i % 2 === 0 ? Z7 : U12, f: Z4 }),
    ),
    ...cheekStrands(Z12, -Z06, Z34, 1),
    ...muscles(Z22, -Z28, -Z22, Z34, [Z17, Z28, Z16], Z14, Z02),
    ...whiskerPads(Z4, -Z14, Z18, U122),
    ...both(side => [
      // cheek, segmented dark eye stripe and small low round ear
      // with pale inner ear
      ellipsoidLow({ p: [Z3, -Z12, side * Z21], s: [Z18, Z26, Z14], h: U122 }),
      box({ p: [Z34, Z1, side * Z2], s: [Z16, Z07, Z06], r: ROT_Z_NEG_12, h: Z32 }),
      box({ p: [Z24, Z13, side * Z2], s: [Z12, Z06, Z06], r: ROT_Z_10, h: Z38 }),
      // nostril in the dark nose
      box({ p: [Z49, -Z01, side * Z05], s: SIZE_SLIT, h: Z15 }),
    ]),
    ...smallEars(Z24, Z2, Z18, Z78, U128),
    // head, brow and ringed eyes inside the stripe
    ellipsoidFine({ p: [Z33, -Z04, 0], s: [Z28, Z34, Z62] }),
    ...brow(Z4, Z16, Z18, Z07, Z85),
    ...eyeFine(Z41, Z09, Z19),
    // pointed snout, jaw, chin, mouth line and dark nose
    cone({ p: [Z41, -Z05, 0], s: [Z24, Z18, Z3], r: ROT_TIP_X, h: U108 }),
    box({ p: [Z42, -Z18, 0], s: [Z14, Z09, Z26], h: U118 }),
    box({ p: [Z45, -Z24, 0], s: SIZE_080518, h: U13 }),
    box({ p: [Z46, -Z13, 0], s: SIZE_71622, h: Z5 }),
    box({ p: [Z485, -Z03, 0], s: [Z03, Z1, Z16], h: Z28 }),
    // bushy tail arched up behind in banded segments with strands
    // and a dark tip at the top/rear faces
    ...archedTail(Z85),
    // short legs, broad paws, toe rows and digging claws
    ...pawsFine(Z22, -Z28, Z15, [Z12, Z06], Z82),
  ]
}

function coelho(): BufferGeometry[] {
  // Definitive model (round 88): smoother masses and secondary anatomy
  // inside the same envelope — ear tips y=.5, nose x=.5, tail x=-.5,
  // feet y=-.5 and thighs/feet z=+-.5. Round compact rabbit with fur
  // rows over the back, strong thighs with hocks and long hind feet,
  // short forelegs, shorter plain ears with pale inner faces and no
  // black tips, big lateral ringed eyes, whisker pads, incisors and a
  // short tail with a bright white underside (dorso coat; not the
  // hare's longer black-tipped ears and elongated head).
  return [
    ellipsoidFine({ p: POS_NEG14N1200, s: [Z64, Z52, Z5], f: Z35 }),
    ellipsoidFine({ p: POS_NEG180800, s: [Z44, Z2, Z42], h: Z92, f: Z45 }),
    ellipsoidLow({ p: POS_NEG023200, s: [Z5, Z18, Z46], h: U12, f: Z3 }),
    ellipsoidLow({ p: [Z14, -Z12, 0], s: [Z28, Z38, Z38], h: U105, f: Z45 }),
    // fur rows along the back, whisker pads on the muzzle
    ...backRows(XS_30180606, Z2, Z84),
    ...whiskerPads(Z42, -Z18, Z18, U13),
    ...lagomorphLegs(false),
    ...both(side => [
      // plain ear laid back over the back, pale inner face, darker tip
      ellipsoid({ p: [Z26, Z28, side * Z1], s: [Z09, Z44, Z06], r: ROT_Z_10, h: Z94 }),
      ellipsoidLow({ p: [Z28, Z27, side * Z13], s: [N45, Z34, Z03], r: ROT_Z_10, h: U132 }),
      ellipsoidLow({ p: [Z24, Z46, side * Z1], s: [Z07, Z08, N55], r: ROT_Z_10, h: Z78 }),
    ]),
    // round head, forehead, brow and big lateral ringed eyes
    ellipsoidFine({ p: POS_33N0200, s: [Z3, Z36, Z32] }),
    box({ p: [Z33, Z13, 0], s: SIZE_200734, h: Z96 }),
    ...brow(Z41, Z08, Z2, Z07, U118),
    ...eyeFine(Z42, 0.0, Z21),
    // short muzzle, jaw, chin, mouth line, nose and incisors
    ...jawFine(-Z12, Z36, U114, Z4),
    ...incisors(-Z29),
    // short tail: bright white underside under a darker top, in
    // strands at the rear face
    ellipsoidLow({ p: [-Z44, -Z08, 0], s: [Z12, Z3, Z32], h: U142, f: Z9 }),
    ellipsoidLow({ p: [-Z45, Z04, 0], s: [Z1, Z13, Z24], h: Z6, f: Z9 }),
    ...strands(-Z47, -Z16, Z05, Z16, U145),
    // toe grooves and claws on the hind and fore feet
    ...toeClaws(-Z01, Z08),
    ...toeClaws(Z39, Z06),
  ]
}

function hirax(): BufferGeometry[] {
  // Definitive model (round 88): smoother masses and secondary anatomy
  // inside the same envelope — dorsal gland y=.5, nose x=.5, rump
  // x=-.5, feet y=-.5 and flank band/paws z=+-.5. Stocky tailless
  // hyrax barrel with grizzled fur rows, flank strands, the pale
  // dorsal-gland patch with a darker centre mid-back, small round
  // ears, ringed eyes, whisker pads with long whiskers, a blunt
  // muzzle with incisors and short thick legs on padded feet with
  // toe rows and short nails (manchas coat; no tail, not the
  // marmot's upright sentinel pose).
  return [
    ellipsoidFine({ p: VEC39_68, s: [Z8, Z54, Z48], f: Z35 }),
    ellipsoidFine({ p: [-Z16, Z02, 0], s: [Z66, Z22, Z44], h: Z94, f: Z4 }),
    ellipsoidLow({ p: [-Z02, -Z24, 0], s: [Z64, Z18, Z42], h: U114, f: Z3 }),
    ellipsoidLow({ p: VEC39_52, s: [Z32, Z44, Z44], h: U102, f: Z45 }),
    // flat tailless rump, flank band, fur rows clear of the gland,
    // cheek strands, shoulder/hip muscles and whisker pads
    ...rumpCap(-Z06),
    ...flankBand(-Z08, -Z24, Z6, Z36, Z95),
    ...backRows([-Z32, -Z2, Z04], Z22, Z85),
    ...cheekStrands(Z1, -Z08, Z36, Z95),
    ...muscles(Z22, -Z3, -Z2, Z34, SIZE_183016),
    ...whiskerPads(Z42, -Z16, Z18, U124),
    // pale dorsal-gland patch with a darker centre, on the back
    ellipsoidLow({ p: [-Z08, Z18, 0], s: [Z3, Z12, Z36], h: U138, f: Z5 }),
    ellipsoidLow({ p: POS_NEG081200, s: SIZE_160732, h: Z62, f: Z5 }),
    // grizzled flank strands wrapping the barrel
    ...flankStrands(XS_281400, -Z14, Z445, [Z06, Z26, Z07], Z88),
    ...both(side => [
      // long whiskers sweeping out from the pads
      ...[-Z06, -Z14].map(y =>
        box({ p: [Z4, y, side * Z34], s: [Z18, Z015, Z015], r: [0, side * -Z7, 0], h: U142 }),
      ),
    ]),
    ...smallEars(Z22, Z415, Z28, Z78, U128),
    // blunt head, forehead, brow and ringed eyes
    ellipsoidFine({ p: [Z31, Z1, 0], s: [Z36, Z52, Z42] }),
    box({ p: [Z31, Z26, 0], s: [Z24, Z12, Z42], h: Z96 }),
    ...brow(Z42, Z18, Z26, Z08, U12),
    ...eyeFine(Z43, Z1, Z28),
    // blunt muzzle, jaw, chin, mouth line, nose and incisors
    ...jawFine(-Z06, Z4, U108, Z32),
    ...incisors(-Z23),
    // short thick legs, padded feet, toe rows and short nails
    ...pawsFine(Z22, -Z3, Z17, CLAWS_0505, Z9),
  ]
}

function furao(): BufferGeometry[] {
  // Definitive model (round 88): smoother masses and secondary anatomy
  // inside the same envelope — tail tip y=.5, nose x=.5, tail x=-.5,
  // paws y=-.5 and flank band/paws z=+-.5. Long low ferret tube with
  // an arched back in fur rows, cheek/flank strands, a segmented dark
  // eye mask over a pale muzzle, small round pale-edged ears,
  // whisker pads and a bushy banded tail carried arched up with a
  // dark tip (dorso coat; not the mongoose's grizzled bands and
  // pointed snout).
  return [
    ellipsoidFine({ p: POS_NEG120200, s: [Z72, Z58, Z46], f: Z35 }),
    ellipsoidFine({ p: [-Z16, Z16, 0], s: [Z58, Z36, Z42], h: Z88, f: Z4 }),
    ellipsoidLow({ p: [-Z04, -Z18, 0], s: [Z54, Z2, Z4], h: U118, f: Z3 }),
    ellipsoidLow({ p: [Z16, -Z04, 0], s: [Z3, Z5, Z42], h: U104, f: Z45 }),
    // flank band, fur rows over the arched back, cheek strands,
    // shoulder/hip muscles and whisker pads
    ...flankBand(-Z12, -Z14, Z62, Z3, Z92),
    ...backRows([-Z32, -Z2, -Z08, Z04], Z2, Z78),
    ...cheekStrands(Z1, -Z1, Z32, U105),
    ...muscles(Z24, -Z3, -Z26, Z32, [Z15, Z24, Z15], Z14, Z02),
    ...whiskerPads(Z42, -Z14, Z17, U132),
    ...smallEars(Z2, Z3, Z18, U118, Z5),
    // segmented dark eye mask wrapping the head sides
    box({ p: [Z37, Z14, 0], s: [Z18, Z16, Z5], r: ROT_Z_NEG_10, h: Z3 }),
    ...both(side => [
      box({ p: [Z3, Z16, side * Z22], s: [Z14, Z12, Z08], r: ROT_Z_15, h: Z34 }),
      box({ p: [Z42, Z12, side * Z22], s: [Z1, Z1, Z08], h: Z28 }),
    ]),
    // head, forehead, brow and ringed eyes inside the mask
    ellipsoidFine({ p: VEC39_42, s: [Z3, Z5, Z34] }),
    box({ p: POS_302600, s: SIZE_200734, h: Z92 }),
    ...brow(Z41, Z24, Z19, Z07, U115),
    ...eyeFine(Z42, Z14, Z2),
    // pale muzzle, jaw, chin, mouth line and nose
    ...jawFine(-Z08, Z32, U13, Z5),
    // bushy tail arched up behind in banded segments with strands
    // and a dark tip at the top/rear faces
    ...archedTail(Z8),
    // very short legs, broad paws, toe rows and claws
    ...pawsFine(Z24, -Z3, Z13, [Z07, Z06], Z85),
  ]
}

function suricato(): BufferGeometry[] {
  // Definitive model (round 89): smoother masses and secondary anatomy
  // inside the same envelope — head y=.5, nose x=.5, tail tip x=-.5,
  // feet y=-.5 and flank band/feet z=+-.5. Slim upright sentinel with
  // a pale belly and breast in rows, segmented dark back bands, flank
  // and cheek strands, large dark eye patches, small dark crescent
  // ears, whisker pads, forepaws at the chest with long digging claws,
  // long splayed hind feet and a thin tripod tail with a dark tip
  // (listras coat; slimmer and longer-tailed than the marmot).
  return [
    ellipsoidFine({ p: [-Z08, -Z06, 0], s: [Z4, Z88, Z5], f: Z35 }),
    ellipsoidFine({ p: POS_NEG141400, s: [Z34, Z62, Z44], h: Z92, f: Z4 }),
    ellipsoidLow({ p: [-Z06, -Z36, 0], s: [Z48, Z26, Z58], h: Z97, f: Z3 }),
    ellipsoidLow({ p: [Z08, -Z12, 0], s: [Z28, Z7, Z4], h: U124, f: Z35 }),
    ellipsoidLow({ p: [Z08, Z02, 0], s: [Z34, Z46, Z42], h: U11, f: Z4 }),
    ellipsoidLow({ p: VEC39_60, s: [Z32, Z36, Z36], h: Z96, f: Z5 }),
    // flank band, dark back bands, pale breast rows, cheek strands,
    // shoulder/hip muscles, whisker pads and chest forepaws
    ...flankBand(-Z06, -Z28, Z44, Z34, Z94, Z32),
    ...[-Z18, -Z09, 0.0, Z09].map(x =>
      box({ p: [x, Z18, 0], s: [Z04, Z24, Z38], h: Z6, f: Z35 }),
    ),
    ...breastRows(Z24, -Z16, Z28, U132, Z1),
    ...cheekStrands(Z08, Z08, Z22, Z95),
    ...muscles(Z14, -Z24, -Z2, Z24, [Z16, Z28, Z15]),
    ...whiskerPads(Z42, Z24, Z16, U12),
    ...chestPaws(Z26, -Z08, Z15, Z12),
    // grizzled flank strands in two rows wrapping the slim body
    ...flankStrands(XS_NEG200804, -Z16, Z3, SIZE_062407, Z88),
    ...flankStrands([-Z18, -Z06, Z06], Z02, Z28, SIZE_052007, Z92),
    ...smallEars(Z16, Z4, Z2, Z55, Z35),
    ...both(side => [
      // large dark eye patch around the ringed eye
      box({ p: [Z36, Z4, side * Z16], s: [Z14, Z14, Z08], h: Z32 }),
      // thigh and long splayed hind foot
      ellipsoidLow({ p: [-Z16, -Z32, side * Z27], s: [Z36, Z34, Z2], h: Z95, f: Z25 }),
      box({ p: [Z08, -Z46, side * Z38], s: [Z4, Z08, Z24], h: Z86, f: 0 }),
    ]),
    // head, forehead, pale brow and ringed eyes in the patches
    ellipsoidFine({ p: [Z28, Z34, 0], s: [Z3, Z3, Z36] }),
    box({ p: [Z27, Z47, 0], s: [Z2, Z06, Z26], h: Z94 }),
    ...brow(Z38, Z47, Z18, Z07, U12),
    ...eyeFine(Z4, Z37, Z2),
    // short muzzle, jaw, chin, mouth line and nose
    ...jawFine(Z3, Z32, U116, Z3),
    // thin tripod tail trailing behind in segments, dark tip
    box({ p: [-Z34, -Z32, 0], s: [Z3, Z09, Z12], r: ROT_Z_50, h: Z85, f: Z8 }),
    ellipsoidLow({ p: [-Z36, -Z36, 0], s: [Z18, Z14, Z16], h: Z8, f: Z85 }),
    ellipsoidLow({ p: [-Z44, -Z42, 0], s: [Z12, Z12, Z14], h: Z7, f: Z85 }),
    box({ p: [-Z475, -Z44, 0], s: [Z05, Z1, Z12], h: Z35, f: Z9 }),
    ...strands(-Z47, -Z36, Z04, Z1, Z45),
    // toe grooves and claws on the splayed hind feet
    ...toeClaws(Z3, Z07),
  ]
}

function camaleao(): BufferGeometry[] {
  // Definitive model (round 89): smoother masses and secondary anatomy
  // inside the same envelope — crest/casque y=.5, snout x=.5, curled
  // tail x=-.5, feet y=-.5 and flanks/eye turrets/feet z=+-.5.
  // Laterally compressed body with flank scale rows, a pale lateral
  // stripe and spots, serrated dorsal crest, gular crest, high casque
  // with side ridges, turret eyes with a pale ring and pupil, grip
  // feet with opposing fused toe groups and a segmented tail curled
  // into a spiral (manchas coat).
  return [
    ellipsoidFine({ p: [-Z04, Z04, 0], s: [Z7, Z66, Z56], f: Z35 }),
    ellipsoidFine({ p: [-Z12, Z2, 0], s: [Z52, Z44, Z48], h: Z92, f: Z4 }),
    ellipsoidLow({ p: [Z06, -Z22, 0], s: [Z48, Z32, Z44], h: U116, f: Z35 }),
    ellipsoidLow({ p: [Z16, Z02, 0], s: [Z3, Z44, Z42], h: Z95, f: Z5 }),
    // flank band, flank scale rows and belly scale rows
    ...flankBand(-Z04, -Z04, Z6, Z5, Z96),
    ...scaleRows([-Z28, -Z16, -Z04, Z08, Z2], Z14, Z44, Z85),
    ...XS_NEG200804.map(x =>
      box({ p: [x, -Z34, 0], s: [Z09, Z08, Z3], h: U105, f: Z4 }),
    ),
    // serrated dorsal crest and gular crest under the throat
    ...[-Z34, -Z25, -Z16, -Z07, Z02, Z11, Z2].map(x =>
      cone({ p: [x, Z42, 0], s: [Z08, Z16, Z06], h: Z68, f: Z55 }),
    ),
    ...[Z22, Z3].map(x =>
      cone({ p: [x, -Z34, 0], s: SIZE_7145, r: ROT_TIP_DOWN, h: Z75, f: Z6 }),
    ),
    ...both(side => [
      // pale lateral stripe and flank spots over the scale rows
      box({ p: [-Z02, Z02, side * Z46], s: [Z56, Z07, Z08], h: U135, f: Z35 }),
      ...[-Z18, Z06].map(x =>
        box({ p: [x, -Z12, side * Z45], s: [Z1, Z1, Z1], h: U13, f: Z35 }),
      ),
      // casque side ridge and cheek scale panel
      box({ p: [Z26, Z3, side * Z16], s: [Z2, Z16, Z06], h: Z8 }),
      box({ p: [Z2, Z02, side * Z24], s: [Z16, Z2, Z06], h: Z9 }),
      // turret eye: cone turret, pale ring and pupil at the tip
      cone({ p: [Z36, Z2, side * Z32], s: [Z22, Z3, Z22], r: rotX(side, Q), h: Z9 }),
      box({ p: [Z36, Z2, side * Z42], s: [Z12, Z12, Z06], h: U125 }),
      box({ p: [Z36, Z2, side * Z47], s: SIZE_776, h: Z15 }),
      // nostril over the snout
      box({ p: [Z49, Z12, side * Z07], s: SIZE_SLIT, h: Z2 }),
      // grip legs: thigh, shin, foot pad and opposing toe groups
      ...[Z18, -Z24].flatMap(x => [
        ellipsoidLow({ p: [x, -Z32, side * Z34], s: [Z22, Z3, Z24], h: Z9, f: Z1 }),
        box({ p: [x + Z02, -Z42, side * Z38], s: SIZE_141618, h: Z82, f: 0 }),
        box({ p: [x + Z03, -Z465, side * Z38], s: [Z26, Z07, Z24], h: Z74, f: 0 }),
        box({ p: [x + Z12, -Z47, side * Z32], s: [Z12, Z06, Z12], h: Z8, f: 0 }),
        box({ p: [x - Z08, -Z47, side * Z44], s: [Z12, Z06, Z12], h: Z76, f: 0 }),
        cone({ p: [x + Z17, -Z475, side * Z32], s: SIZE_030703, r: ROT_TIP_X, h: Z45, f: 0 }),
        cone({ p: [x - Z13, -Z475, side * Z44], s: SIZE_030703, r: ROT_TIP_NEG_X, h: Z45, f: 0 }),
      ]),
    ]),
    // casque head block and high casque cone
    box({ p: [Z3, Z14, 0], s: [Z3, Z44, Z4], f: Z9 }),
    cone({ p: [Z24, Z38, 0], s: [Z26, Z24, Z3], h: Z88 }),
    // snout, jaw and mouth line
    ...lizardSnout(Z06, Z3),
    // tail curled into a segmented spiral with bands and scales
    ellipsoidLow({ p: [-Z32, -Z04, Z14], s: SIZE_222620, h: Z92, f: Z7 }),
    ellipsoidLow({ p: [-Z4, Z06, Z16], s: [Z16, Z18, Z18], h: Z88, f: Z85 }),
    ellipsoidLow({ p: [-Z46, -Z08, Z16], s: [Z08, Z3, Z16], h: Z84, f: Z9 }),
    ellipsoidLow({ p: [-Z4, -Z22, Z16], s: [Z16, Z14, Z16], h: Z88, f: Z9 }),
    ellipsoidLow({ p: [-Z28, -Z14, Z16], s: [Z12, Z2, Z16], h: Z92, f: Z95 }),
    ellipsoidLow({ p: [-Z39, -Z08, Z18], s: SIZE_101012, h: Z55 }),
    ...[[-Z36, Z02], [-Z44, -Z16], [-Z32, -Z2]].map(([x, y]) =>
      box({ p: [x, y, Z16], s: [Z05, Z16, Z18], h: Z68, f: Z9 }),
    ),
    ...[[-Z3, Z08], [-Z42, Z12], [-Z46, -Z02], [-Z36, -Z26]].map(([x, y]) =>
      box({ p: [x, y, Z22], s: SIZE_CUBE_06, h: U115, f: Z9 }),
    ),
  ]
}

function esquilo(): BufferGeometry[] {
  // Definitive model (round 89): smoother masses and secondary anatomy
  // inside the same envelope — tail/ears y=.5, nose x=.5, tail x=-.5,
  // feet y=-.5 and tail/thighs z=+-.5. Sitting body with a pale belly
  // and breast in rows, cheek and flank strands, ear tufts, large
  // lateral ringed eyes, whisker pads, incisors, forepaws holding food
  // at the chest, strong thighs, long splayed hind feet and a huge
  // S-curved bushy tail in strand rows with a pale tip (dorso coat).
  return [
    // huge S-curved tail: main mass, upper curve, pale tip, back
    // panel, flank masses and strand rows
    ellipsoidFine({ p: POS_NEG361000, s: [Z28, Z8, Z76], h: Z94, f: Z75 }),
    ellipsoidLow({ p: [-Z26, Z3, 0], s: [Z36, Z4, Z8], h: U102, f: Z85 }),
    ellipsoidLow({ p: [-Z18, Z43, 0], s: [Z28, Z14, Z5], h: U118, f: Z95 }),
    box({ p: [-Z47, Z02, 0], s: [Z06, Z44, Z32], h: Z96, f: Z8 }),
    ...strands(-Z47, Z36, Z05, Z12, U125),
    ...both(side => [
      ellipsoidLow({ p: [-Z32, Z02, side * Z42], s: [Z3, Z6, Z16], h: Z98, f: Z75 }),
      ...[Z32, Z12, -Z08, -Z28].map(y =>
        box({ p: [-Z42, y, side * Z34], s: [Z08, Z14, Z06], r: [side * Z2, 0, Z3], h: U11, f: Z85 }),
      ),
    ]),
    ellipsoidFine({ p: [Z06, -Z2, 0], s: [Z52, Z52, Z82], f: Z35 }),
    ellipsoidLow({ p: [Z16, -Z24, 0], s: [Z36, Z44, Z56], h: U124, f: Z4 }),
    ellipsoidLow({ p: POS_NEG02N3600, s: [Z6, Z26, Z9], h: Z97, f: Z3 }),
    // flank band, fur rows over the back, pale breast rows, cheek
    // strands, shoulder/hip muscles, whisker pads and chest forepaws
    ...flankBand(0, -Z28, Z5, Z36, Z94),
    ...backRows([-Z16, -Z06, Z04], Z02, Z85),
    ...breastRows(Z28, -Z2, Z38, U132, Z1),
    ...cheekStrands(Z12, -Z02, Z32, 1.0),
    ...muscles(Z16, -Z2, -Z2, Z34, SIZE_183016),
    ...whiskerPads(Z42, -Z04, Z17, U12),
    ...chestPaws(Z3, -Z12, Z16, Z06),
    // food held between the forepaws
    ellipsoidLow({ p: [Z42, -Z24, 0], s: [Z14, Z18, Z18], h: Z62, f: Z7 }),
    ...both(side => [
      // tufted ear with pale inner ear, tip at y=.5
      cone({ p: [Z2, Z34, side * Z17], s: [Z15, Z12, Z11], h: Z9 }),
      box({ p: [Z23, Z33, side * Z17], s: SIZE_050705, h: U125 }),
      box({ p: [Z2, Z41, side * Z17], s: SIZE_CUBE_04, h: Z5 }),
      // large lateral eye over the ringed eye
      box({ p: [Z4, Z1, side * Z24], s: SIZE_070905, h: Z18 }),
      // strong thigh and long splayed hind foot
      ellipsoidLow({ p: [-Z04, -Z3, side * Z38], s: [Z46, Z4, Z24], h: Z95, f: Z25 }),
      box({ p: [Z16, -Z46, side * Z38], s: [Z56, Z08, Z24], h: Z86, f: 0 }),
    ]),
    // head, forehead, brow and ringed eyes
    ellipsoidFine({ p: [Z3, Z08, 0], s: [Z38, Z34, Z5] }),
    box({ p: [Z29, Z22, 0], s: [Z2, Z06, Z34], h: Z94 }),
    ...brow(Z4, Z2, Z2, Z08, U115),
    ...eyeFine(Z42, Z12, Z21),
    // muzzle, jaw, chin, mouth line, nose and incisors
    ...jawFine(0, Z34, U116, Z32),
    ...incisors(-Z16),
    // toe grooves and claws on the splayed hind feet
    ...toeClaws(Z42, Z07),
  ]
}


function toupeira(): BufferGeometry[] {
  // Definitive model (round 90): smoother masses and secondary anatomy
  // inside the same envelope — back y=.5, snout x=.5, tail x=-.5,
  // feet y=-.5 and flank band/feet z=+-.5. Cylindrical velvet body
  // with dorsal fur rows and flank/cheek strands, no external ears,
  // minute eyes, whisker pads, a pointed pink snout, huge spade
  // forefeet turned out with toe grooves and five digging claws,
  // shoulder/hip muscles, hind feet with grooves/claws and a short
  // segmented tail in strands (dorso coat).
  return [
    ellipsoidFine({ p: [-Z14, -Z1, 0], s: [Z62, Z68, Z74], f: Z3 }),
    ellipsoidLow({ p: [-Z18, Z3, 0], s: [Z4, Z4, Z4], h: Z94, f: Z35 }),
    ellipsoidLow({ p: POS_NEG08N36, s: [Z5, Z24, Z7], h: U114, f: Z3 }),
    ellipsoidLow({ p: [-Z43, -Z12, 0], s: [Z14, Z52, Z68], h: Z96, f: Z4 }),
    ellipsoidFine({ p: [Z12, -Z06, 0], s: [Z3, Z46, Z64], f: Z5 }),
    // flank band, dorsal fur rows, flank/cheek strands, shoulder/hip
    // muscles, whisker pads and pale breast rows
    ...flankBand(-Z08, -Z28, Z5, Z3, Z94),
    ...backRows(XS_30180606, Z44, Z9),
    ...flankStrands([-Z28, -Z16, -Z04, Z08], Z02, Z36, [Z06, Z26, Z07], Z9),
    ...flankStrands(XS_NEG241200, Z2, Z34, SIZE_052007, Z94),
    ...cheekStrands(Z14, Z02, Z3, Z95),
    ...muscles(Z18, -Z3, -Z14, Z3, SIZE_203216),
    ...whiskerPads(Z4, -Z02, Z16, U17),
    ...breastRows(Z3, -Z18, Z36, U12, Z1),
    ...both(side => [
      // minute eye, barely a bead, with a pale speck
      box({ p: [Z4, Z02, side * Z26], s: SIZE_CUBE_04, h: Z15 }),
      box({ p: [Z415, Z04, side * Z27], s: [Z02, Z02, Z02], h: U13 }),
      // huge spade forefoot turned out: upper arm, broad palm, toe
      // grooves and five digging claws forward
      ellipsoidLow({ p: [Z18, -Z14, side * Z36], s: [Z26, Z4, Z2], r: [side * Z15, 0, -Z1], h: U135, f: Z2 }),
      ellipsoidLow({ p: [Z24, -Z29, side * Z39], s: [Z36, Z38, Z2], r: [side * Z2, 0, -Z15], h: U175, f: Z1 }),
      ...XS_06020206.map(dz =>
        box({ p: [Z38, -Z32, side * Z38 + dz], s: SIZE_4183, h: U12, f: 0 }),
      ),
      ...[-Z06, -Z03, 0, Z03, Z06].map(dz =>
        cone({ p: [Z42, -Z42, side * Z38 + dz], s: SIZE_051405, r: ROT_TIP_X_20, h: U19, f: 0 }),
      ),
      // thigh and hind foot
      ellipsoidLow({ p: [-Z3, -Z3, side * Z36], s: [Z34, Z36, Z24], h: Z95, f: Z15 }),
      box({ p: [-Z28, -Z46, side * Z38], s: [Z4, Z08, Z24], h: U105, f: 0 }),
    ]),
    // head, forehead and pointed pink snout; no external ears
    ellipsoidFine({ p: [Z31, -Z1, 0], s: [Z32, Z32, Z54] }),
    box({ p: [Z3, 0.0, 0], s: SIZE_200830, h: Z92 }),
    ...pointedSnout(-Z04, U19, U16, Z25),
    // short segmented tail in strands
    ellipsoidLow({ p: [-Z44, -Z18, 0], s: [Z12, Z3, Z14], h: Z85, f: Z9 }),
    box({ p: POS_NEG46N06, s: SIZE_061008, h: Z95, f: Z9 }),
    box({ p: [-Z46, -Z3, 0], s: SIZE_061008, h: Z9, f: Z9 }),
    ...strands(-Z47, -Z18, Z05, Z12, U11),
    // toe grooves and claws on the hind feet
    ...toeClaws(-Z09, Z09),
  ]
}

function escinco(): BufferGeometry[] {
  // Definitive model (round 90): smoother masses and secondary anatomy
  // inside the same envelope — raised back y=.5, snout x=.5, tail
  // x=-.5, feet y=-.5 and flank band/feet z=+-.5. Glossy elongated
  // low body with smooth flank/belly scale rows, a segmented pale
  // longitudinal stripe on the back and two on each flank split by a
  // dark band, brow, ringed eye with eyelid, ear opening with a pale
  // rim, cheek scale panels, tiny legs with four fine toes and claws
  // and a long tapering segmented tail (listras coat; tiny legs and
  // longitudinal stripes, not the iguana's crest/dewlap).
  return [
    ellipsoidFine({ p: [-Z02, -Z2, 0], s: [Z72, Z52, Z54], f: Z35 }),
    ellipsoidLow({ p: [-Z08, Z08, 0], s: [Z6, Z52, Z44], h: U106, f: Z4 }),
    box({ p: [-Z04, -Z44, 0], s: [Z66, Z12, Z44], h: U118, f: Z3 }),
    ellipsoidLow({ p: [Z2, -Z14, 0], s: [Z3, Z38, Z4], h: Z96, f: Z5 }),
    // flank band, flank scale rows, belly scale rows and throat rows
    ...flankBand(-Z04, -Z28, Z6, Z36, Z96, Z33),
    ...scaleRows([-Z28, -Z16, -Z04, Z08, Z2], Z06, Z31, Z9),
    ...XS_NEG200804.map(x =>
      box({ p: [x, -Z36, 0], s: [Z09, Z08, Z26], h: U108, f: Z35 }),
    ),
    ...breastRows(Z34, -Z2, Z24, U125, Z1),
    // segmented pale dorsal stripe under a pale crown line
    ...[-Z3, -Z18, -Z06, Z06, Z18].map(x =>
      box({ p: [x, Z36, 0], s: [Z09, Z12, Z14], h: U145, f: Z45 }),
    ),
    box({ p: [-Z06, Z44, 0], s: [Z4, Z12, Z1], h: U15, f: Z5 }),
    ...both(side => [
      // two pale longitudinal flank stripes split by a dark band
      box({ p: [-Z08, 0.0, side * Z33], s: [Z5, Z08, Z1], h: U145, f: Z4 }),
      box({ p: [-Z08, -Z1, side * Z34], s: [Z46, Z05, Z08], h: Z55, f: Z4 }),
      box({ p: [-Z08, -Z2, side * Z34], s: [Z44, Z06, Z08], h: U135, f: Z4 }),
      // eyelid over the ringed eye, ear opening and cheek scales
      box({ p: [Z4, Z1, side * Z26], s: [Z09, Z04, Z06], h: Z8 }),
      box({ p: [Z22, -Z02, side * Z27], s: [Z07, Z11, Z04], h: Z35 }),
      box({ p: [Z22, Z05, side * Z27], s: [Z09, Z03, Z05], h: U11 }),
      box({ p: [Z26, -Z14, side * Z24], s: [Z14, Z16, Z05], h: Z95 }),
      box({ p: [Z49, -Z02, side * Z07], s: SIZE_SLIT, h: Z2 }),
      // tiny legs: thigh, shin, splayed foot, four fine toes, claws
      ...[Z22, -Z28].flatMap(x => [
        ellipsoidLow({ p: [x, -Z34, side * Z3], s: [Z2, Z28, Z18], h: Z9, f: 0 }),
        box({ p: [x + Z02, -Z44, side * Z36], s: [Z12, Z12, Z16], h: Z82, f: 0 }),
        box({ p: [x + Z05, -Z475, side * Z4], s: [Z24, Z05, Z2], h: Z74, f: 0 }),
        ...XS_06020206.flatMap(dz => [
          box({ p: [x + Z15, -Z475, side * Z4 + dz], s: [Z1, Z05, N35], h: Z8, f: 0 }),
          cone({ p: [x + Z21, -Z475, side * Z4 + dz], s: SIZE_030703, r: ROT_TIP_X, h: Z45, f: 0 }),
        ]),
      ]),
    ]),
    // head, brow, ringed eyes and snout
    ellipsoidFine({ p: [Z32, -Z12, 0], s: [Z34, Z38, Z4] }),
    ...brow(Z4, Z06, Z16, Z07, U11),
    ...eyeFine(Z4, -Z04, Z19),
    ...lizardSnout(-Z16, Z28),
    // long tapering segmented tail with a pale top stripe
    ...lizardTail(-Z2, Z94, false),
    ellipsoidLow({ p: [-Z36, -Z34, 0], s: [Z26, Z2, Z24], h: U11, f: Z75 }),
    ...[-Z32, -Z4].map(x =>
      box({ p: [x, -Z02, 0], s: [Z08, Z06, Z1], h: U14, f: Z85 }),
    ),
  ]
}

function ourico(): BufferGeometry[] {
  // Definitive model (round 90): smoother masses and secondary anatomy
  // inside the same envelope — dome/spines y=.5, snout x=.5, rump
  // x=-.5, feet y=-.5 and skirt/feet z=+-.5. Round spine dome of
  // alternating dark/pale spines in dorsal and flank rows over a pale
  // fur skirt in strands, pale crown parting between the spines,
  // small round ears, brow, ringed eyes, whisker pads, cheek strands,
  // a pointed spineless face and short legs with toe grooves and
  // fore claws; no visible tail (manchas coat; spine dome, not the
  // porcupine's quill mantle over a blunt head).
  return [
    ellipsoidFine({ p: [-Z22, Z04, 0], s: [Z54, Z92, Z56], f: Z3 }),
    ellipsoidLow({ p: [-Z28, Z26, 0], s: [Z42, Z48, Z46], h: Z92, f: Z35 }),
    ellipsoidLow({ p: [-Z43, 0.0, 0], s: [Z14, Z8, Z48], h: Z88, f: Z4 }),
    ellipsoidLow({ p: [-Z08, -Z4, 0], s: [Z6, Z2, Z76], h: U115, f: Z3 }),
    // alternating dark/pale spines in dorsal rows over the dome
    ...[-Z36, -Z26, -Z16, -Z06, Z04, Z14].flatMap((x, i) =>
      [-Z3, -Z15, 0, Z15, Z3].map((z, j) =>
        cone({
          p: [x - Z06, Z395 - Math.abs(z) * Z5 - Math.max(0, x - Z02) * Z5, z * Z85],
          s: [Z09, Z2, Z09],
          r: [z * U12, 0, Z35],
          h: (i + j) % 2 ? U15 : Z45,
          f: Z55,
        }),
      ),
    ),
    // skirt band, pale fur skirt strands, cheek strands, whisker pads
    ...flankBand(-Z1, -Z32, Z62, Z34, Z9),
    ...flankStrands([-Z3, -Z18, -Z06, Z06, Z18], -Z28, Z42, SIZE_062407, U105),
    ...cheekStrands(Z12, -Z06, Z28, U11),
    ...whiskerPads(Z4, -Z08, Z15, U13),
    ...smallEars(Z2, Z2, Z2, 1.0, U13),
    ...both(side => [
      // flank spine row over the skirt
      ...XS_30160212.map((x, i) =>
        cone({
          p: [x, Z08, side * Z42],
          s: SIZE_091609,
          r: [side * U115, 0, Z3],
          h: i % 2 ? U145 : Z5,
          f: Z5,
        }),
      ),
      // short legs: thigh, foot, toe grooves and fore claws
      ...[Z18, -Z3].flatMap((x, i) => [
        ellipsoidLow({ p: [x, -Z32, side * Z36], s: VEC39_36, f: Z1 }),
        box({ p: [x + Z02, -Z46, side * Z38], s: [Z3, Z08, Z24], h: U105, f: 0 }),
        ...TOE_OFFSETS_06.flatMap(dz => [
          box({ p: [x + Z15, -Z47, side * Z38 + dz], s: SIZE_03506035, h: Z6, f: 0 }),
          ...(i === 0
            ? [cone({ p: [x + Z19, -Z465, side * Z38 + dz], s: SIZE_03509035, r: ROT_TIP_X_20, h: U125, f: 0 })]
            : []),
        ]),
      ]),
    ]),
    // head, forehead, pale crown parting, brow, ringed eyes and the
    // pointed spineless face
    ellipsoidFine({ p: [Z3, -Z24, 0], s: [Z32, Z32, Z28], h: U118 }),
    box({ p: [Z26, Z12, 0], s: [Z2, Z07, Z28], h: U11 }),
    box({ p: [Z14, Z3, 0], s: [Z24, Z1, Z07], r: ROT_Z_20, h: U155, f: Z8 }),
    box({ p: [0.0, Z42, 0], s: [Z2, Z08, Z06], r: ROT_Z_15, h: U15, f: Z8 }),
    ...brow(Z4, Z14, Z17, Z07, U125),
    ...eyeFine(Z4, Z04, Z19),
    ...pointedSnout(-Z1, U125, Z35, Z2),
  ]
}

function gorila(): BufferGeometry[] {
  // Definitive model (round 97): smoother masses and secondary anatomy
  // inside the same envelope — sagittal crest y=.5, muzzle x=.5, rump
  // x=-.5, arms/legs z=+-.5 and knuckles/feet y=-.5. Knuckle-walking
  // bulk with a pale dorsal mantle and no tail.
  return [
    ellipsoidFine({ p: [-Z08, -Z02, 0], s: [Z78, Z52, Z68], r: ROT_Z_20, f: Z38 }),
    ellipsoidFine({ p: [Z16, Z04, 0], s: [Z4, Z5, Z72], h: Z98, f: Z48 }),
    ellipsoidFine({ p: [-Z35, -Z36, 0], s: [Z3, Z28, Z68], h: U104, f: Z32 }),
    ellipsoidLow({ p: POS_NEG02N3600, s: [Z54, Z24, Z66], h: U108, f: Z32 }),
    // pale silverback mantle over the back, with fur rows and flank
    // strands wrapping to z=+-.5
    ellipsoidLow({ p: [-Z18, Z14, 0], s: [Z5, Z2, Z62], h: U158, f: Z5 }),
    box({ p: [-Z18, Z2, 0], s: [Z34, Z05, Z46], h: U142, f: Z55 }),
    ...backRows([-Z32, -Z18, -Z04], Z22, U13),
    ...flankStrands(XS_NEG301602, 0, Z36, [Z11, Z22, Z1], U134),
    ...cheekStrands(Z08, -Z02, Z33, Z86),
    ...rumpCap(-Z04),
    // pectoral slabs on the huge chest
    ...both(side =>
      box({ p: [Z3, -Z08, side * Z2], s: [Z14, Z3, Z3], r: ROT_Z_12, h: Z92, f: Z5 }),
    ),
    // head: sagittal crest to y=.5, heavy brow, ringed eyes, wide
    // nose with nostrils, muzzle/jaw/chin and mouth line at x=.5
    ellipsoidFine({ p: [Z35, Z02, 0], s: [Z27, Z3, Z36], h: U102 }),
    box({ p: [Z32, Z28, 0], s: [Z16, Z36, Z1], r: ROT_Z_20, h: Z78 }),
    box({ p: [Z26, Z46, 0], s: [Z16, Z04, Z08], r: ROT_Z_25, h: Z7 }),
    ...brow(Z45, Z12, Z13, Z1, Z62),
    ...eyeFine(Z46, Z06, Z12),
    ...smallEars(Z27, Z08, Z24, Z85, U125),
    box({ p: [Z46, -Z02, 0], s: [Z08, Z09, Z3], h: Z58 }),
    ...both(side =>
      box({ p: [Z49, -Z02, side * Z08], s: SIZE_257, h: Z2 }),
    ),
    box({ p: [Z44, -Z12, 0], s: [Z12, Z16, Z32], h: U135 }),
    box({ p: [Z42, -Z22, 0], s: [Z16, Z1, Z27], h: Z94 }),
    box({ p: [Z44, -Z28, 0], s: [Z1, Z05, Z18], h: U104 }),
    box({ p: [Z48, -Z17, 0], s: [Z04, N16, Z22], h: Z42 }),
    // very long thick arms and short bent hind legs, shared with
    // the chimpanze through apeLimbs (geometry identical)
    ...apeLimbs(0, U116, 1, Z39),
  ]
}

function chimpanze(): BufferGeometry[] {
  // Definitive model (round 98): smoother masses and secondary
  // anatomy inside the same envelope — head/ears y=.5, muzzle x=.5,
  // rump x=-.5, ears/arms z=+-.5 and knuckles/feet y=-.5.
  // Knuckle-walking bulk slimmer than the gorila, huge pale ears,
  // pale salient muzzle and no tail, sagittal crest or dorsal mantle.
  return [
    ellipsoidFine({ p: POS_NEG101200, s: [Z7, Z38, Z54], r: ROT_Z_18, f: Z38 }),
    ellipsoid({ p: [Z12, -Z04, 0], s: [Z42, Z38, Z56], h: Z98, f: Z48 }),
    ellipsoid({ p: [-Z36, -Z06, 0], s: [Z28, Z44, Z56], h: U104, f: Z32 }),
    ellipsoidLow({ p: [-Z04, -Z14, 0], s: [Z52, Z28, Z56], h: U112, f: Z32 }),
    ellipsoidLow({ p: [-Z18, Z18, 0], s: [Z46, Z2, Z54], h: Z94, f: Z5 }),
    ...backRows(XS_NEG301602, Z37, U102),
    ...flankStrands(XS_281400, Z12, Z43, [Z1, Z24, Z1], Z9),
    ...cheekStrands(Z06, Z12, Z4, Z82),
    ...rumpCap(-Z02),
    ellipsoidLow({ p: [Z24, Z28, 0], s: [Z24, Z3, Z5], h: Z94, f: Z55 }),
    ...both(side => [
      box({ p: [Z2, Z22, side * Z36], s: [Z18, Z24, Z14], r: ROT_Z_20, h: Z9, f: Z4 }),
      cone({ p: [Z24, Z43, side * Z4], s: [Z08, Z07, Z1], r: [side * Z3, 0, Z4], h: U12 }),
    ]),
    // pectoral slabs on the high shoulders
    ...both(side =>
      box({ p: [Z3, Z1, side * Z2], s: [Z13, Z28, Z28], r: ROT_Z_12, h: Z9, f: Z5 }),
    ),
    // head: heavy brow, ringed eyes, huge pale ears to y/z=.5,
    // nose with nostrils and pale salient muzzle/jaw/chin at x=.5
    ellipsoidFine({ p: [Z34, Z3, 0], s: [Z28, Z34, Z46] }),
    box({ p: POS_364400, s: SIZE_160732, r: ROT_Z_15, h: Z72 }),
    ...brow(Z45, Z4, Z13, Z09, Z6),
    ...eyeFine(Z455, Z345, Z12),
    ...both(side => [
      ellipsoidLow({ p: [Z27, Z36, side * Z4], s: [Z18, Z28, Z2], h: U145 }),
      box({ p: [Z3, Z36, side * Z46], s: SIZE_081808, h: U17 }),
      box({ p: [Z27, Z48, side * Z4], s: [Z14, Z04, Z16], h: U125 }),
      box({ p: [Z38, Z22, side * Z2], s: [Z12, Z2, Z1], h: U135 }),
      box({ p: [Z49, Z27, side * Z06], s: [Z02, N45, Z06], h: Z2 }),
    ]),
    box({ p: [Z46, Z27, 0], s: [Z08, Z08, Z22], h: Z75 }),
    box({ p: [Z44, Z16, 0], s: [Z12, Z18, Z3], h: U165 }),
    box({ p: [Z42, Z04, 0], s: SIZE_161026, h: U135 }),
    box({ p: [Z44, -N25, 0], s: [Z1, Z05, Z18], h: U145 }),
    box({ p: [Z485, Z095, 0], s: SIZE_3162, h: Z45 }),
    // very long slim arms and short bent hind legs, shared with
    // the gorila through apeLimbs
    ...apeLimbs(Z015, Z76, Z92, Z35, Z04),
  ]
}
function babuino(): BufferGeometry[] {
  // Definitive model (round 98): smoother masses and secondary
  // anatomy inside the same envelope — mane crest y=.5, dog muzzle
  // x=.5, rump/callosity x=-.5, mane cape/feet z=+-.5 and feet
  // y=-.5. Ground quadruped with a shoulder mane cape, pale cheek
  // ruffs and callosities and a kinked arched tail; no knuckle
  // walking and no huge ears (not the chimpanze).
  return [
    ellipsoidFine({ p: [-Z12, -Z06, 0], s: [Z66, Z44, Z72], f: Z35 }),
    ellipsoid({ p: [Z12, 0.0, 0], s: [Z42, Z56, Z92], h: Z98, f: Z48 }),
    ellipsoid({ p: [-Z35, -Z16, 0], s: [Z28, Z4, Z72], h: U103, f: Z32 }),
    ellipsoidLow({ p: [-Z04, -Z24, 0], s: [Z5, Z24, Z64], h: U112, f: Z3 }),
    ellipsoidLow({ p: VEC39_69, s: [Z44, Z28, Z68], h: Z92, f: Z55 }),
    ...backRows([-Z28, -Z14], Z43, U105),
    ...flankStrands(XS_NEG241004, Z08, Z425, [Z1, Z3, Z1], Z95),
    ...cheekStrands(Z14, Z16, Z4, U125),
    box({ p: [-Z48, -Z02, 0], s: VEC39_27, h: Z96, f: Z3 }),
    ...both(side => [
      // mane cape wrapping the shoulders to z=+-.5
      ellipsoidLow({ p: [Z06, Z02, side * Z42], s: [Z38, Z62, Z16], h: Z9, f: Z6 }),
      // pale rump callosities at x=-.5
      ellipsoidLow({ p: [-Z44, -Z08, side * Z17], s: [Z12, Z26, Z22], h: U16, f: Z4 }),
    ]),
    ...muscles(Z2, -Z3, -Z12, Z4, [Z16, Z3, Z16], Z14),
    // ground-quadruped legs, shared with the macaco/lemure through
    // primateLegs (geometry identical)
    ...primateLegs(Z2, -Z3, Z4, 1, Z94, Z28),
    // head: mane crest to y=.5, brow, ringed eyes, small ears,
    // pale cheeks and the long dog muzzle at x=.5
    ellipsoidFine({ p: [Z33, Z22, 0], s: [Z27, Z34, Z48] }),
    box({ p: [Z28, Z475, 0], s: [Z2, Z05, Z2], h: Z85 }),
    ...brow(Z44, Z4, Z12, Z09, Z62),
    ...eyeFine(Z445, Z345, Z115),
    ...smallEars(Z27, Z4, Z22, Z85, U12),
    ...both(side => [
      box({ p: [Z36, Z24, side * Z19], s: [Z14, Z22, Z08], h: U13 }),
      box({ p: [Z49, Z27, side * Z05], s: SIZE_255, h: Z15 }),
    ]),
    box({ p: [Z42, Z34, 0], s: [Z16, Z07, Z18], h: Z68 }),
    box({ p: [Z43, Z23, 0], s: [Z14, Z2, Z26], h: Z78 }),
    box({ p: [Z485, Z27, 0], s: [Z03, Z09, Z16], h: Z35 }),
    box({ p: [Z42, Z1, 0], s: [Z16, Z09, Z22], h: Z9 }),
    box({ p: [Z44, N35, 0], s: [Z1, Z05, Z15] }),
    box({ p: [Z47, Z15, 0], s: [Z05, N16, Z18], h: Z45 }),
    ...whiskerPads(Z42, Z2, Z16, U105),
    // kinked tail: rises from the rump, bands, then drops behind
    ellipsoidLow({ p: VEC39_24, s: [Z16, Z3, Z13], h: Z85, f: Z9 }),
    box({ p: [-0.428, Z34, 0], s: [Z08, Z26, Z09], r: ROT_Z_25, h: Z85 }),
    box({ p: [-Z445, Z26, 0], s: SIZE_7512, r: ROT_Z_25, h: U125, f: Z9 }),
    cone({ p: POS_NEG440200, s: [Z12, Z28, Z1], r: ROT_TIP_DOWN, h: Z8 }),
  ]
}
function piton(): BufferGeometry[] {
  // Definitive model (round 98): smoother masses and secondary
  // anatomy inside the same envelope — heavy stacked coils carrying
  // x/z=+-.5 and y=-.5, dorsal blotch crest y=.5, triangular head
  // resting on the coil reaching x=.5, no raised hood. Segmented
  // coil masses, flank scale rows and modelled blotches over the
  // manchas coat; heat-sensing pits in a row along the upper lip.
  return [
    ellipsoidFine({ p: POS_003400, s: [Z88, Z32, Z78], f: Z3 }),
    box({ p: POS_00N4400, s: [Z84, Z12, Z72], h: Z95, f: Z25 }),
    ellipsoid({ p: POS_NEG04N16, s: [Z76, Z26, Z56], h: Z97, f: Z45 }),
    ellipsoid({ p: [-Z12, Z06, 0], s: [Z52, Z26, Z44], h: U104, f: Z6 }),
    ellipsoidLow({ p: [-Z14, Z24, 0], s: [Z4, Z26, Z36], h: U102, f: Z7 }),
    // segmented coil masses wrapping the lower and middle coils
    ...both(side => [
      ellipsoidLow({ p: [-Z365, -Z28, side * Z405], s: [Z28, Z2, Z2], h: 0.93, f: Z35 }),
      ellipsoidLow({ p: [0, -Z3, side * Z405], s: [Z32, Z2, Z2], h: Z98, f: Z35 }),
      ellipsoidLow({ p: [Z34, -Z28, side * Z405], s: [Z28, Z2, Z2], h: 0.93, f: Z35 }),
      ellipsoidLow({ p: [-Z32, -Z1, side * Z34], s: [Z28, Z16, Z18], h: Z96, f: Z5 }),
      ellipsoidLow({ p: [Z14, -Z08, side * Z36], s: [Z3, Z16, Z16], f: Z5 }),
    ]),
    ...scaleRows(XS_NEG301010, -Z06, Z38, Z9),
    ...scaleRows([-Z24, -Z06], Z12, Z28, Z94),
    // dark blotches modelled on the coils, over the manchas coat
    ...coilBlotches(
      [[-Z32, -Z2, -Z3], [-Z05, -Z22, Z32], [Z24, -Z18, -Z29], [-Z3, Z02, Z26], [Z08, Z06, -Z26], [Z28, 0.0, Z24]],
      [Z24, Z14, Z18],
      Z55,
    ),
    ...coilBlotches(
      [[-Z2, Z3, Z12], [Z02, Z3, -Z14]],
      [Z26, Z1, Z22],
      Z58,
      Z7,
    ),
    // dorsal blotch row and wide flat crest reaching y=.5
    ...XS_NEG301402.map(x =>
      box({ p: [x, Z4, 0], s: [Z14, Z08, Z26], h: Z5, f: Z7 }),
    ),
    box({ p: [-Z14, Z46, 0], s: [Z34, Z08, Z34], h: Z55, f: Z7 }),
    // neck, pale throat and flattened triangular head resting
    // forward on the coil, nose/jaw/tongue reaching x=.5
    ellipsoidLow({ p: [Z24, Z08, 0], s: [Z26, Z34, Z42], r: ROT_Z_NEG_30, f: Z9 }),
    box({ p: [Z3, Z06, 0], s: [Z16, Z26, Z3], r: ROT_Z_NEG_25, h: U115, f: Z85 }),
    ellipsoidFine({ p: [Z36, Z2, 0], s: [Z26, Z18, Z44], h: Z9 }),
    cone({ p: [Z4, Z2, 0], s: [Z18, Z2, Z4], r: ROT_TIP_X, h: Z82 }),
    box({ p: [Z4, Z11, 0], s: [Z2, Z08, Z38], h: U12 }),
    box({ p: [Z43, Z13, 0], s: [Z14, Z06, Z24], h: U128 }),
    box({ p: [Z46, Z155, 0], s: [Z08, N16, Z44], h: Z45 }),
    ...brow(Z42, Z29, Z2, Z08, Z6),
    ...eyeFine(Z43, Z24, Z24),
    ...both(side => [
      // heat-sensing pits in a row along the upper lip, nostril
      box({ p: [Z4, Z16, side * Z24], s: SIZE_CUBE_04, h: Z3 }),
      box({ p: [Z45, Z16, side * Z2], s: SIZE_CUBE_04, h: Z3 }),
      box({ p: [Z485, Z25, side * Z09], s: SIZE_030404, h: Z3 }),
      box({ p: [Z49, Z3, side * Z06], s: SIZE_SLIT, h: Z2 }),
    ]),
    ...forkedTongue(Z22, Z05, N25),
    // tapering tail segment and tip leaving the coil
    ellipsoidLow({ p: [-Z385, -Z24, Z395], s: [Z24, Z16, Z22], h: Z92, f: Z7 }),
    cone({ p: [-Z42, -Z18, Z34], s: [Z16, Z14, Z13], r: [0, Z4, Q], h: Z85, f: Z8 }),
  ]
}
function macaco(): BufferGeometry[] {
  // Definitive model (round 99): smoother masses and secondary
  // anatomy inside the same envelope — curled tail x=-.5/y=.5, pale
  // round face x=.5, ears/muscles z=+-.5 and feet y=-.5. Arboreal
  // quadruped with cheek pouches and a tail curled forward over the
  // back; no dog muzzle, mane cape or knuckle walking (not the
  // babuino/chimpanze) and no ringed tail or pointed muzzle (not
  // the lemure).
  return [
    ellipsoidFine({ p: POS_NEG100000, s: [Z64, Z48, Z56], r: ROT_Z_14, f: Z38 }),
    ellipsoid({ p: [Z12, Z08, 0], s: [Z38, Z46, Z58], h: Z98, f: Z48 }),
    ellipsoid({ p: [-Z36, -Z08, 0], s: [Z28, Z46, Z6], h: U103, f: Z32 }),
    ellipsoidLow({ p: [-Z04, -Z2, 0], s: [Z5, Z3, Z5], h: U114, f: Z3 }),
    ellipsoidLow({ p: [-Z16, Z26, 0], s: [Z46, Z22, Z52], h: Z94, f: Z5 }),
    ...backRows(XS_281400, Z42, U104),
    ...flankStrands(XS_NEG261202, Z06, Z42, [Z1, Z26, Z1], Z92),
    ...cheekStrands(Z12, Z14, Z38, U105),
    ...muscles(Z2, -Z28, -Z1, Z42, [Z16, Z3, Z16], Z14),
    ellipsoidLow({ p: [Z24, Z26, 0], s: [Z22, Z28, Z48], h: Z96, f: Z55 }),
    // slim ground-quadruped legs, shared through primateLegs
    ...primateLegs(Z22, -Z28, Z4, Z72, Z9, Z3),
    // head: brow, ringed eyes, lateral ears to z=+-.5, pale round
    // face with cheek pouches and muzzle/jaw/chin at x=.5
    ellipsoidFine({ p: [Z34, Z36, 0], s: [Z26, Z28, Z34] }),
    box({ p: [Z36, Z46, 0], s: [Z16, Z06, Z3], r: ROT_Z_12, h: Z78 }),
    ...brow(Z45, Z44, Z12, Z09, Z66),
    ...eyeFine(Z455, Z39, Z115),
    ...both(side => [
      ellipsoidLow({ p: [Z28, Z4, side * Z38], s: [Z14, Z2, Z24], h: U115 }),
      box({ p: [Z32, Z4, side * Z46], s: [Z07, Z12, Z08], h: U15 }),
      ellipsoidLow({ p: [Z38, Z24, side * Z19], s: [Z16, Z2, Z14], h: U135 }),
      box({ p: [Z49, Z32, side * Z05], s: SIZE_2455, h: Z2 }),
    ]),
    box({ p: [Z45, Z34, 0], s: [Z1, Z24, Z3], h: U155 }),
    box({ p: [Z44, Z2, 0], s: [Z12, Z14, Z24], h: U135 }),
    box({ p: [Z42, Z1, 0], s: [Z14, Z09, Z2], h: U115 }),
    box({ p: [Z44, Z04, 0], s: [Z09, Z05, Z15], h: U125 }),
    box({ p: [Z48, Z145, 0], s: [Z04, N16, Z18], h: Z5 }),
    ...whiskerPads(Z42, Z22, Z17, U13),
    // tail rising behind and curling forward over the back, with
    // banded segments and a pale tip reaching y=.5
    ...[[-Z47, Z02, Z06, Z28, 0, Z85], [-Z43, Z2, Z07, Z32, Z18, Z95],
      [-Z38, Z36, Z08, Z26, -Z5, Z85], [-Z24, Z435, Z26, Z09, Z1, U105],
      [-Z1, 0.372, Z08, Z24, Z5, Z9]].map(([x, y, sx, sy, rz, shade]) =>
      box({ p: [x, y, 0], s: [sx, sy, Z09], r: [0, 0, rz], h: shade, f: Z95 }),
    ),
    box({ p: [-Z42, Z3, 0], s: [Z1, Z05, Z12], r: ROT_Z_NEG_30, h: U13 }),
    box({ p: [-Z24, Z47, 0], s: [Z2, Z06, Z1], h: U12 }),
    ellipsoidLow({ p: [-Z05, Z3, 0], s: [Z12, Z14, Z09], h: U13 }),
  ]
}

function jiboia(): BufferGeometry[] {
  // Definitive model (round 99): smoother masses and secondary
  // anatomy inside the same envelope — low wide coils carrying
  // x/z=+-.5 and y=-.5, dark dorsal saddle crest y=.5, triangular
  // head resting forward on the coil reaching x=.5, no raised
  // hood. Segmented coil masses, flank scale rows and modelled
  // saddles/blotches over the manchas coat; the dark stripe
  // through the eye is the boa read against the piton.
  return [
    ellipsoidFine({ p: [0, -Z4, 0], s: [1, Z2, 1], f: Z3 }),
    box({ p: [0, -Z46, 0], s: [1, Z08, 1], h: Z95, f: Z25 }),
    ellipsoid({ p: [0, -Z32, 0], s: [Z9, Z22, 1.0], h: Z96, f: Z45 }),
    ellipsoid({ p: [-Z18, -Z2, 0], s: [Z6, Z18, Z86], h: U103, f: Z6 }),
    ellipsoidLow({ p: [-Z18, -Z08, 0], s: [Z46, Z18, Z72], f: Z7 }),
    // segmented coil masses wrapping the lower and middle coils
    ...both(side => [
      ellipsoidLow({ p: [-Z35, -Z28, side * Z37], s: SIZE_272022, h: Z92, f: Z35 }),
      ellipsoidLow({ p: [0, -Z3, side * Z41], s: [Z32, Z2, Z17], h: Z97, f: Z35 }),
      ellipsoidLow({ p: [Z35, -Z28, side * Z37], s: SIZE_272022, h: Z92, f: Z35 }),
      ellipsoidLow({ p: [-Z3, -Z04, side * Z32], s: [Z24, Z2, Z18], h: Z95, f: Z5 }),
      ellipsoidLow({ p: [Z1, -Z02, side * Z34], s: [Z26, Z2, Z16], h: Z99, f: Z5 }),
    ]),
    ...scaleRows(XS_NEG301010, 0, Z4, Z88),
    ...scaleRows([-Z24, -Z06], Z12, Z32, Z92),
    // dark saddles modelled across the top coil, narrow crest to y=.5
    ...XS_301206.map(x =>
      box({ p: [x, Z04, 0], s: [Z12, Z08, Z62], h: Z48, f: Z7 }),
    ),
    box({ p: [-Z18, Z26, 0], s: [Z14, Z46, Z12], r: [0, 0, Z5], h: Z72, f: Z7 }),
    ...coilBlotches(
      COIL_SPOTS,
      [Z23, Z13, Z17],
      Z54,
    ),
    // neck, pale throat and flattened triangular head resting
    // forward on the coil, nose/jaw/tongue reaching x=.5
    ellipsoidLow({ p: [Z2, -Z04, 0], s: [Z24, Z3, Z46], r: ROT_Z_NEG_30, f: Z9 }),
    box({ p: [Z27, -Z04, 0], s: [Z16, Z26, Z36], r: ROT_Z_NEG_25, h: U115, f: Z85 }),
    ellipsoidFine({ p: [Z37, 0.0, 0], s: [Z24, Z16, Z78], h: Z9 }),
    cone({ p: [Z41, -Z02, 0], s: [Z16, Z16, Z48], r: ROT_TIP_X, h: Z82 }),
    box({ p: [Z41, Z12, 0], s: [Z18, Z08, Z34], h: U12 }),
    box({ p: [Z43, Z04, 0], s: [Z14, Z06, Z36], h: U128 }),
    box({ p: [Z46, Z14, 0], s: [Z08, N16, Z3], h: Z45 }),
    ...brow(Z43, Z18, Z24, Z08, Z6),
    ...eyeFine(Z44, Z14, Z24),
    ...both(side => [
      // dark stripe through the eye, heat-sensing pits in a row
      // along the upper lip and the nostril
      box({ p: [Z41, Z22, side * Z22], s: [Z17, Z05, Z05], r: [0, side * Z25, 0], h: Z22 }),
      box({ p: [Z4, Z14, side * Z24], s: SIZE_CUBE_04, h: Z3 }),
      box({ p: [Z45, Z14, side * Z2], s: SIZE_CUBE_04, h: Z3 }),
      box({ p: [Z485, Z16, side * Z16], s: SIZE_030404, h: Z3 }),
      box({ p: [Z49, Z2, side * Z1], s: SIZE_SLIT, h: Z2 }),
    ]),
    ...forkedTongue(Z04, Z05, N25),
    // tapering tail segment and tip leaving the coil
    ellipsoidLow({ p: [-Z37, -Z24, Z35], s: [Z23, Z16, Z23], h: Z9, f: Z7 }),
    cone({ p: [-Z43, -Z18, Z3], s: [Z15, Z14, Z13], r: [0, Z4, Q], h: Z84, f: Z8 }),
  ]
}

function lemure(): BufferGeometry[] {
  // Definitive model (round 99): smoother masses and secondary
  // anatomy inside the same envelope — ringed tail x=-.5/y=.5,
  // pointed muzzle x=.5, ears/muscles z=+-.5 and feet y=-.5. Slim
  // quadruped with a fox-like pointed muzzle, dark eye patches,
  // pale cheek ruff and a very long ringed tail arched over the
  // back; no cheek pouches or curled tail (not the macaco).
  return [
    ellipsoidFine({ p: POS_NEG100000, s: [Z68, Z5, Z64], r: ROT_Z_14, f: Z38 }),
    ellipsoid({ p: [Z14, Z08, 0], s: [Z38, Z48, Z62], h: Z98, f: Z48 }),
    ellipsoid({ p: POS_NEG034NEG0040, s: [Z3, Z48, Z68], h: U103, f: Z32 }),
    ellipsoidLow({ p: [-Z02, -Z2, 0], s: [Z5, Z3, Z56], h: U116, f: Z3 }),
    ellipsoidLow({ p: [-Z14, Z24, 0], s: [Z46, Z24, Z58], h: Z94, f: Z5 }),
    ...backRows(XS_281400, Z35, U106),
    ...flankStrands(XS_NEG261202, 0, Z4, [Z1, Z24, Z1], Z94),
    ...cheekStrands(Z14, Z12, Z36, U145),
    ...muscles(Z2, -Z28, -Z14, Z42, [Z15, Z28, Z16], Z14),
    ellipsoidLow({ p: [Z24, Z2, 0], s: [Z2, Z26, Z44], h: Z96, f: Z55 }),
    // slim legs with long hind feet, shared through primateLegs
    ...primateLegs(Z2, -Z28, Z4, Z8, Z88, Z26, Z14),
    // head: brow, ringed eyes inside dark patches, triangular
    // ears to y=.5 and the pointed muzzle at x=.5
    ellipsoidFine({ p: [Z34, Z3, 0], s: [Z27, Z3, Z38] }),
    box({ p: [Z36, Z42, 0], s: [Z15, Z06, Z28], r: ROT_Z_12, h: Z85 }),
    ...brow(Z44, Z38, Z11, Z08, Z7),
    ...both(side => [
      cone({ p: [Z27, Z42, side * Z2], s: [Z14, Z16, Z12], r: [side * Z2, 0, -Z1], h: Z95 }),
      box({ p: [Z31, Z42, side * Z2], s: SIZE_696, h: U145 }),
      box({ p: [Z43, Z33, side * Z13], s: [Z1, Z14, Z1], h: Z3 }),
      ellipsoidLow({ p: [Z36, Z16, side * Z18], s: [Z15, Z18, Z13], h: U14 }),
    ]),
    ...eyeFine(Z445, Z335, Z115),
    box({ p: [Z42, Z26, 0], s: SIZE_102026, h: U16 }),
    ...pointedSnout(Z18, U145, Z28, Z22),
    ...whiskerPads(Z4, Z14, Z16, U135),
    // ringed tail arched over the back, alternating dark/pale
    // bands with strand rows and a pale tip
    ...[[-Z44, Z06, Z12, Z36, 0, Z45], [-Z405, Z3, Z08, Z3, -Z35, U155],
      [-Z27, Z435, Z26, Z09, Z08, Z45], [-Z11, Z42, Z2, Z09, Z32, U155],
      [-Z01, Z33, Z09, Z24, Z45, Z45]].map(([x, y, sx, sy, rz, shade]) =>
      box({ p: [x, y, 0], s: [sx, sy, Z1], r: [0, 0, rz], h: shade, f: Z95 }),
    ),
    box({ p: [-Z435, Z18, 0], s: [Z09, Z05, Z13], r: ROT_Z_NEG_20, h: U155 }),
    ellipsoidLow({ p: [Z05, Z24, 0], s: [Z12, Z15, Z09], h: U155 }),
  ]
}

/** Definitive stacked coils (round 100 slimming): segmented coil
 *  masses and flank scale rows shared by the definitive
 *  vibora/cobra/naja, replacing the v1 serpentCoil; heads, dorsal
 *  markings and tails carry each read. Base carries x/z=+-.5 and
 *  y=-.5; `top` is the upper coil crest the markings sit on. */
function coilFine(top: number, shade = 1, rows = 2, w = 1): BufferGeometry[] {
  return [
    ellipsoidFine({ p: POS_003400, s: [1, Z32, 1], h: shade, f: Z3 }),
    box({ p: POS_00N4400, s: [1, Z12, 1], h: shade * Z95, f: Z25 }),
    ellipsoid({ p: [-Z05, -Z13, 0], s: [Z86, Z3, Z88 * w], h: shade * Z97, f: Z45 }),
    ellipsoid({ p: [-Z12, top - Z24, 0], s: [Z62, Z28, Z66 * w], h: shade * U103, f: Z6 }),
    ellipsoidLow({ p: [-Z1, top - Z1, 0], s: [Z5, Z3, Z54 * w], h: shade, f: Z7 }),
    // segmented coil masses wrapping the lower and middle coils
    ...both(side => [
      ellipsoidLow({ p: [-Z35, -Z28, side * Z37 * w], s: [Z27, Z2, Z22 * w], h: shade * Z92, f: Z35 }),
      ellipsoidLow({ p: [0, -Z3, side * Z41 * w], s: [Z32, Z2, Z17 * w], h: shade * Z97, f: Z35 }),
      ellipsoidLow({ p: [Z35, -Z28, side * Z37 * w], s: [Z27, Z2, Z22 * w], h: shade * Z92, f: Z35 }),
      ellipsoidLow({ p: [-Z31, -Z08, side * Z35 * w], s: [Z26, Z18, Z2 * w], h: shade * Z95, f: Z5 }),
      ellipsoidLow({ p: [Z13, -Z06, side * Z37 * w], s: [Z28, Z18, Z17 * w], h: shade * Z99, f: Z5 }),
    ]),
    ...scaleRows(XS_NEG301010, -Z02, Z43 * w, shade * Z88),
    ...(rows > 1 ? scaleRows([-Z24, -Z06], top - Z14, Z29 * w, shade * Z92) : []),
  ]
}

/** Definitive snake jaw/chin/mouth/nostrils (round 100 slimming):
 *  shared by the vibora/cobra/naja heads; nose reaches x=.5. */
function snakeJaw(y: number, w: number) {
  return [
    box({ p: [Z4, y, 0], s: [Z2, Z09, w], h: U12 }),
    box({ p: [Z43, y - Z07, 0], s: [Z14, Z06, w - Z08], h: U128 }),
    box({ p: [Z46, y + N45, 0], s: [Z08, N16, w - Z04], h: Z45 }),
    ...both(side =>
      box({ p: [Z49, y + Z09, side * Z06], s: SIZE_SLIT, h: Z2 }),
    ),
  ]
}

function vibora(): BufferGeometry[] {
  // Definitive model (round 100): smoother masses and secondary
  // anatomy inside the same envelope — stocky stacked coils
  // carrying x/z=+-.5 and y=-.5, modelled dorsal zigzag crest
  // y=.5, broad triangular head on a narrow neck reaching x=.5,
  // no raised hood. Heavy brow ridges over vertical pupils and a
  // short blunt snout are the viper read against the cobra/naja.
  return [
    ...coilFine(Z44, 1, 2, Z52),
    // dark dorsal zigzag modelled across the stacked coil, with
    // pale-edged blotches on the flanks over the listras coat
    ...[-Z34, -Z18, -Z02, Z14].map((x, i) =>
      box({ p: [x, Z35 + (i % 2) * Z05, (i % 2 ? -1 : 1) * Z16], s: [Z17, Z15, Z18], r: [0, (i % 2 ? 1 : -1) * Z55, 0], h: Z4, f: Z65 }),
    ),
    box({ p: [-Z1, Z47, 0], s: [Z26, Z06, Z14], h: Z46, f: Z7 }),
    ...coilBlotches(
      COIL_SPOTS,
      [Z22, Z13, Z17],
      Z52,
    ),
    // narrow neck and pale throat under the broad head
    ellipsoidLow({ p: POS_24140, s: [Z2, Z44, Z2], r: ROT_Z_NEG_30, f: Z9 }),
    box({ p: [Z29, Z05, 0], s: [Z15, Z3, Z22], r: ROT_Z_NEG_25, h: U115, f: Z85 }),
    // flattened triangular head, heavy brow ridges, ringed eyes
    // with vertical pupils and the short blunt snout at x=.5
    ellipsoidFine({ p: [Z36, Z4, 0], s: [Z26, Z16, Z84], h: Z88 }),
    cone({ p: [Z4, Z37, 0], s: [Z18, Z18, Z52], r: ROT_TIP_X, h: Z8 }),
    ...snakeJaw(Z24, Z36),
    ...brow(Z42, Z435, Z16, Z1, Z52),
    ...eyeFine(Z43, Z38, Z19),
    ...both(side => [
      // vertical pupil slit, dark stripe behind the eye and the
      // heat-sensing pit row along the upper lip
      box({ p: [Z445, Z38, side * 0.215], s: [Z02, Z07, Z02], h: Z08 }),
      box({ p: [Z33, Z32, side * Z22], s: [Z16, Z05, Z05], r: [0, side * Z4, 0], h: Z38 }),
      box({ p: [Z42, Z29, side * Z16], s: SIZE_CUBE_04, h: Z3 }),
      box({ p: [Z47, Z29, side * Z13], s: SIZE_CUBE_04, h: Z3 }),
    ]),
    ...forkedTongue(Z27, Z05, N25),
    // short tapering tail segment and tip leaving the coil
    ellipsoidLow({ p: [-Z37, -Z26, Z35], s: [Z23, Z15, Z23], h: Z9, f: Z7 }),
    cone({ p: [-Z44, -Z2, Z3], s: [Z13, Z12, Z11], r: [0, Z4, Q], h: Z82, f: Z8 }),
  ]
}

function cobra(): BufferGeometry[] {
  // Definitive model (round 100): smoother masses and secondary
  // anatomy inside the same envelope — slender wide loops carrying
  // x/z=+-.5 and y=-.5, modelled longitudinal stripes, round head
  // barely wider than the neck with crown y=.5 and nose x=.5, no
  // triangle and no hood. Big round eyes and a long thin tail are
  // the harmless-snake read against the vibora/naja.
  return [
    ...coilFine(Z34, U103, 2, Z5),
    // longitudinal stripes modelled following the visible coil
    // bands, over the listras coat
    ...[-Z28, 0, Z28].map(z =>
      box({ p: [-Z1, Z24, z * Z5], s: [Z46, Z05, Z06], h: Z52, f: Z6 }),
    ),
    ...[-Z37, Z37].map(z =>
      box({ p: [-Z04, -Z12, z * Z72], s: [Z64, Z06, Z06], h: Z55, f: Z45 }),
    ),
    ...[-Z2, Z2].map(z =>
      box({ p: [-Z12, Z32, z * Z5], s: [Z38, N45, Z05], h: Z58, f: Z65 }),
    ),
    box({ p: [-Z12, Z4, 0], s: [Z34, Z05, Z07], h: Z6, f: Z7 }),
    // slim neck rising to the round head, pale throat
    ellipsoidLow({ p: POS_251600, s: [Z2, Z48, Z24], r: ROT_Z_NEG_28, f: Z9 }),
    box({ p: [Z3, Z07, 0], s: [Z14, Z32, Z19], r: ROT_Z_NEG_25, h: U118, f: Z85 }),
    // round head barely wider than the neck, blunt snout, jaw and
    // big round ringed eyes; crown y=.5, nose x=.5
    ellipsoidFine({ p: POS_374000, s: [Z23, Z2, Z22] }),
    ellipsoidLow({ p: [Z44, Z37, 0], s: [Z12, Z14, Z22], h: U108 }),
    ...snakeJaw(Z3, Z26),
    ...brow(Z42, Z47, Z11, Z07, Z85),
    ...eyeFine(Z435, Z43, Z13),
    ...both(side => [
      // round pupil, pale cheek and labial scale row
      box({ p: [Z45, Z43, side * Z155], s: SIZE_353, h: Z1 }),
      box({ p: [Z36, Z33, side * Z14], s: SIZE_121005, h: U13 }),
      box({ p: [Z4, Z34, side * Z13], s: SIZE_040504, h: Z7 }),
      box({ p: [Z46, Z34, side * Z11], s: SIZE_040504, h: Z7 }),
    ]),
    ...forkedTongue(Z33, Z05, N25),
    // long thin tail leaving the opposite side of the coil, in
    // tapering banded segments
    ellipsoidLow({ p: [-Z36, -Z3, -Z35], s: [Z24, Z13, Z2], h: Z94, f: Z7 }),
    box({ p: [-Z41, -Z3, -Z4], s: [Z14, Z08, Z1], r: [0, -Z4, 0], h: Z6, f: Z8 }),
    cone({ p: [-Z42, -Z28, -Z36], s: [Z15, Z08, Z08], r: [0, -Z5, Q], h: Z78, f: Z85 }),
  ]
}

function naja(): BufferGeometry[] {
  // Definitive model (round 100): smoother masses and secondary
  // anatomy inside the same envelope — low coils carrying
  // x/z=+-.5 and y=-.5, raised forebody and broad flattened hood
  // carrying z=+-.5 and y=.5, small round head in front of the
  // hood reaching x=.5. Pale banded throat and the spectacle-like
  // hood mark are the cobra read against the vibora/cobra.
  return [
    ...coilFine(Z08, Z98, 1),
    // dark bands modelled across the low coil
    ...coilBlotches(
      COIL_SPOTS.slice(0, 3),
      [Z2, Z12, Z16],
      Z55,
    ),
    // raised forebody, broad flattened hood with a pale inner
    // panel, rim segments and rib rows down the front
    box({ p: [Z16, Z06, 0], s: [Z2, Z76, Z28], r: ROT_Z_NEG_18, f: Z9 }),
    ellipsoid({ p: [Z13, Z18, 0], s: [Z18, Z64, 1], h: Z9, f: Z95 }),
    ellipsoidLow({ p: [Z2, Z16, 0], s: [Z1, Z52, Z72], h: U138, f: Z95 }),
    ...both(side => [
      ellipsoidLow({ p: [Z15, Z02, side * Z42], s: [Z14, Z28, Z15], h: Z86, f: Z95 }),
      box({ p: [Z16, Z405, side * Z3], s: [Z12, Z1, Z24], r: rotX(side, Z4), h: Z82, f: Z95 }),
    ]),
    // pale throat with dark bands across the front of the hood
    ...[-Z08, Z06, Z2].map(y =>
      box({ p: [Z255, y, 0], s: [Z04, N55, Z44], h: Z48, f: Z95 }),
    ),
    ...[-Z01, Z13, Z26].map(y =>
      box({ p: [Z25, y, 0], s: [Z04, Z04, Z4], h: U15, f: Z95 }),
    ),
    // pale spectacle-like hood mark on the back, modelled rather
    // than claimed exact
    ellipsoidLow({ p: [Z03, Z34, 0], s: [Z08, Z26, Z36], h: 1.68, f: Z95 }),
    ellipsoidLow({ p: POS_023400, s: [Z07, Z14, Z19], h: Z48, f: Z95 }),
    // small round head in front of the hood, blunt snout, jaw and
    // ringed eyes; crown y=.5, nose x=.5
    ellipsoidFine({ p: POS_364100, s: [Z26, Z18, Z3] }),
    ellipsoidLow({ p: [Z44, Z38, 0], s: [Z12, Z13, Z21], h: U108 }),
    ...snakeJaw(Z31, Z26),
    ...brow(Z42, Z475, Z11, Z07, Z72),
    ...eyeFine(Z435, Z44, Z13),
    ...both(side => [
      box({ p: [Z45, Z44, side * Z155], s: SIZE_353, h: Z1 }),
      box({ p: [Z36, Z34, side * Z14], s: SIZE_121005, h: U125 }),
      box({ p: [Z42, Z35, side * Z13], s: SIZE_040504, h: Z62 }),
    ]),
    ...forkedTongue(Z34, Z05, N25),
    // tapering tail segment and tip at the base of the coil
    ellipsoidLow({ p: [-Z37, -Z28, Z35], s: [Z23, Z14, Z22], h: Z9, f: Z7 }),
    cone({ p: [-Z44, -Z22, Z3], s: [Z13, Z11, Z11], r: [0, Z4, Q], h: Z82, f: Z8 }),
  ]
}

const BUILDERS: Record<AnimalSilhouetteClass, () => BufferGeometry[]> = {
  ocapi: () => reshape(ocapi(), [U145, Z95, 1.41, Z35, Z6, Z5, -Z05]),
  jabuti: () => reshape(jabuti(), [Z28, 2, Z18, -U135, -Z9, -Z75, Z65]),
  canguru: () => reshape(canguru(), [Z9, Z95, Z85, -Z45, -Z2, -Z3, -Z3]),
  morcego: () => reshape(morcego(), [U165, Z84, Z85, Z8, Z1, Z9, Z07]),
  "tartaruga-semiaquatica": () => reshape(tartarugaSemiaquatica(), [U165, Z65, 1.8, Z7, Z7, Z5, -Z45]),
  cecilia,
  chinchila: () => reshape(chinchila(), [U135, 1.76, 1.87, Z35, Z1, 0, -Z45]),
  "porquinho-da-india": () => reshape(porquinhoDaIndia(), [Z55, U126, Z28, -Z46, -Z85, -Z14, -Z54]),
  agama: () => reshape(agama(), [U15, Z72, U19, Z6, Z65, Z45, -Z4]),
  rato: () => reshape(rato(), [2.01, 1.11, U142, -Z96, Z04, Z09, Z28]),
  sapo,
  hamster: () => reshape(hamster(), [Z7, 2.2, Z27, -Z58, -Z99, Z15, Z45]),
  lagartixa: () => reshape(lagartixa(), [Z8, U12, U11, Z09, Z25, Z08, -Z05]),
  ra: () => reshape(ra(), [Z82, U105, Z58, -Z8, Z25, -Z5, Z5]),
  gerbo: () => reshape(gerbo(), [2.1, Z74, 2.4, -Z6, Z7, U138, -1]),
  salamandra: () => reshape(salamandra(), [U135, Z72, U165, Z55, Z65, Z45, -Z55]),
  camundongo: () => reshape(camundongo(), [U15, Z7, U16, Z6, Z6, Z45, -Z35]),
  escorpiao: () => reshape(escorpiao(), [1.33, Z95, U165, Z95, -0.79, Z55, Z65]),
  aranha,
  perereca: () => reshape(perereca(), [U12, Z85, U13, Z35, Z3, Z3, -Z2]),
  "bicho-pau": bichoPau,
  musaranho: () => reshape(musaranho(), [2, 2.4, Z72, Z42, Z3, Z3, -Z21]),
  borboleta: () => reshape(borboleta(), [U16, Z6, Z4, Z85, Z85, Z85, Z65]),
  "louva-a-deus": louvaADeus,
  mariposa: () => reshape(mariposa(), [Z45, U175, U185, -Z9, -Z8, -Z55, -Z75]),
  caracol: () => reshape(caracol(), [2.3, Z38, 2.4, Z9, U125, Z85, U11]),
  gafanhoto,
  centopeia,
  lesma: () => reshape(lesma(), [U185, Z55, 2.1, Z85, Z95, Z65, -Z65]),
  "piolho-de-cobra": piolhoDeCobra,
  besouro: () => reshape(besouro(), [U165, Z95, 1.61, Z95, -Z95, Z55, -Z68]),
  minhoca,
  formiga,
  abelha: () => reshape(abelha(), [Z6, U135, Z5, -Z7, -Z3, -Z3, Z4]),
  vespa: () => reshape(vespa(), [U165, Z65, U175, Z65, Z55, Z5, -Z55]),
  cupim: () => reshape(cupim(), [Z6, U135, Z5, -Z7, -Z4, -Z3, Z4]),
  grilo: () => reshape(grilo(), [U19, Z8, 1.98, 0.89, U12, 1, -Z69]),
  barata: () => reshape(barata(), [Z5, 1.8, Z4, -Z8, -Z6, -Z5, Z6]),
  hipopotamo: () => reshape(hipopotamo(), [Z46, U16, Z3, -Z96, Z11, -Z15, Z7]),
  camelo,
  pavao,
  tapir: () => reshape(tapir(), [Z35, U175, Z28, -U105, -Z85, -Z6, Z85]),
  cisne: () => reshape(cisne(), [U19, Z85, 1.66, Z4, Z95, Z8, -Z9]),
  peru: () => reshape(peru(), [U15, Z68, U165, Z7, Z65, Z5, -Z45]),
  girafa,
  bisao: () => reshape(bisao(), [Z65, U165, Z35, -Z85, -Z95, -Z65, Z95]),
  abutre: () => reshape(abutre(), [U165, Z65, U185, Z75, -Z75, Z65, -Z75]),
  alce,
  bovino: () => reshape(bovino(), [Z98, U106, U114, Z52, Z37, Z02, -Z03]),
  bufalo: () => reshape(bufalo(), [Z5, U16, Z7, -Z5, -Z25, -Z5, Z41]),
  iaque: () => reshape(iaque(), [Z85, Z75, Z75, Z75, Z25, Z75, -Z75]),
  rena: () => reshape(rena(), [Z3, U175, Z32, -0.71, -Z62, -0.59, Z92]),
  cervo: () => reshape(cervo(), [U114, 1.11, U118, Z24, Z08, Z15, -Z1]),
  aguia: () => reshape(aguia(), [1.64, Z76, 1.76, Z34, Z75, Z65, -Z2]),
  cormorao: () => reshape(cormorao(), [Z68, U128, Z52, -Z75, -Z38, -Z32, Z38]),
  ganso: () => reshape(ganso(), [U175, Z58, U19, Z85, U105, Z65, -Z65]),
  arara: () => reshape(arara(), [U11, Z97, U12, -Z25, Z15, Z15, 0]),
  faisao: () => reshape(faisao(), [U15, Z75, U16, Z6, Z7, Z5, -Z4]),
  pinguim,
  tucano: () => reshape(tucano(), [U14, 1.8, U13, -Z7, -Z8, -Z6, -Z7]),
  pato: () => reshape(pato(), [Z5, U165, Z5, -Z95, -Z85, -Z4, -Z65]),
  galinha: () => reshape(galinha(), [U132, Z78, U132, Z58, Z1, Z38, Z04]),
  elefante: () => reshape(elefante(), [Z25, U195, Z86, -U128, -U105, -Z41, Z75]),
  rinoceronte: () => reshape(rinoceronte(), [Z35, U175, Z35, -U115, -Z85, -Z45, Z95]),
  cavalo: () => reshape(cavalo(), [Z65, 1.49, 0.71, Z37, -Z11, Z52, -Z07]),
  zebra: () => reshape(zebra(), [U145, Z82, U155, Z85, Z35, Z75, Z35]),
  asno: () => reshape(asno(), [Z55, U155, Z5, -Z85, -Z8, -Z4, Z55]),
  kiwi: () => reshape(kiwi(), [U135, Z8, U15, Z5, -Z5, Z35, -Z3]),
  falcao: () => reshape(falcao(), [U155, Z56, U185, Z55, Z45, U11, -Z11]),
  cacatua: () => reshape(cacatua(), [Z45, U165, Z4, -Z9, -Z85, -Z55, Z85]),
  corvo: () => reshape(corvo(), [Z72, U135, Z72, -Z35, Z25, -Z25, Z95]),
  papagaio: () => reshape(papagaio(), [U165, Z65, U185, -Z85, Z25, Z85, Z85]),
  turaco: () => reshape(turaco(), [1.57, 1, Z99, Z01, -Z24, Z35, -Z01]),
  gralha: () => reshape(gralha(), [Z8, U115, Z65, -Z5, -Z25, -Z2, Z25]),
  marreco: () => reshape(marreco(), [U135, U135, U14, Z55, Z25, Z4, -Z88]),
  perdiz: () => reshape(perdiz(), [Z56, 2.4, Z84, -U125, Z52, -Z3, -Z97]),
  pombo: () => reshape(pombo(), [Z65, U125, Z65, -Z5, Z55, Z35, Z85]),
  cuco: () => reshape(cuco(), [U106, 0.91, 1.31, -Z12, -Z3, Z8, -Z1]),
    "coruja-pequena": () => reshape(corujaPequena(), [Z3, Z45, Z28, Z85, -Z85, Z75, Z85]),

  rolinha,
  gnu: () => reshape(gnu(), [Z55, U145, Z45, -Z75, -Z45, -Z35, Z7]),
  avestruz: () => reshape(avestruz(), [U15, Z7, U16, Z6, Z6, Z45, -Z35]),
  ovelha: () => reshape(ovelha(), [Z45, U165, Z28, -U115, -Z55, -Z5, Z8]),
  kudu: () => reshape(kudu(), [1.44, 0.79, 1.79, 0.73, Z32, Z23, Z48]),
  ema: () => reshape(ema(), [Z6, U14, Z5, -Z7, -Z5, -Z35, Z6]),
  cabra: () => reshape(cabra(), [U13, Z85, U14, Z35, Z85, Z65, Z45]),
  pelicano: () => reshape(pelicano(), [U135, Z78, U15, -Z95, Z3, -Z6, Z85]),
  grou: () => reshape(grou(), [Z92, Z96, Z86, -Z22, -Z06, -Z12, 0]),
  casuar,
  leao: () => reshape(leao(), [U165, Z85, U185, -Z85, -Z65, Z85, -Z85]),
  tigre: () => reshape(tigre(), [U125, Z95, U135, Z25, Z25, Z65, -Z65]),
  "urso-pardo": () => reshape(ursoPardo(), [Z86, U185, Z86, -U138, -Z013, -Z58, -Z35]),
  orix: () => reshape(orix(), [U15, Z95, 1.51, Z9, Z55, Z6, -Z38]),
  ibex: () => reshape(ibex(), [Z69, U135, 0.63, -Z46, Z15, -Z19, Z05]),
  flamingo: () => reshape(flamingo(), [U114, U108, U12, Z28, Z08, Z15, 0]),
  impala: () => reshape(impala(), [Z65, U14, Z55, -Z8, -Z4, -Z4, Z6]),
  gazela: () => reshape(gazela(), [U165, Z65, U175, Z75, Z55, Z45, -Z55]),
  cegonha: () => reshape(cegonha(), [Z8, U185, 0.79, -1.23, -Z25, -Z47, Z31]),
  "pica-pau": () => reshape(picaPau(), [U135, Z8, U15, Z5, Z45, Z4, -Z3]),
  poupa: () => reshape(poupa(), [U15, U122, 1.96, 0.77, Z86, Z86, -0.77]),
  codorna: () => reshape(codorna(), [Z42, Z6, 1.76, Z07, 0.83, -0.83, -0.81]),
    "martim-pescador": () => reshape(martimPescador(), [U105, U105, Z55, Z5, Z6, Z35, 0.57]),

  periquito: () => reshape(periquito(), [U16, Z65, U16, Z7, Z85, Z6, -Z6]),
  andorinhao,
  cotovia: () => reshape(cotovia(), [2.32, 1.67, 2.2, U112, -Z45, Z02, -U12]),
  andorinha: () => reshape(andorinha(), [U19, Z55, 2.1, Z95, Z95, Z9, -Z75]),
  pardal: () => reshape(pardal(), [Z74, U138, Z24, -Z47, U13, -U135, -Z95]),
  tentilhao: () => reshape(tentilhao(), [0.83, Z85, Z66, Z02, -Z02, -Z24, 0]),
  canario: () => reshape(canario(), [Z88, 1.43, 1.41, -Z36, Z65, 0, -Z34]),
  pintassilgo: () => reshape(pintassilgo(), [1.23, U104, U135, Z5, Z08, Z12, Z09]),
  "beija-flor": beijaFlor,
  garca: () => reshape(garca(), [U165, Z65, U165, Z55, Z65, Z6, -Z4]),
  "urso-negro": ursoNegro,
  tamandua: () => reshape(tamandua(), [U165, Z45, 2.3, 1, -Z95, 1, -Z95]),
  crocodiliano: () => reshape(crocodiliano(), [Z32, 1.81, Z34, Z06, 0.91, -U12, 1.13]),
  jaguar: () => reshape(jaguar(), [U175, Z65, 2.1, U125, U12, Z75, Z85]),
  leopardo: () => reshape(leopardo(), [Z78, U115, Z58, -Z55, -Z2, -Z2, Z25]),
  puma: () => reshape(puma(), [U118, Z9, U13, Z25, Z18, Z15, -Z15]),
  hiena: () => reshape(hiena(), [Z95, U15, 0.79, -0.83, Z12, -Z4, Z28]),
  javali: () => reshape(javali(), [U155, Z7, U175, -Z6, -U13, Z45, -Z4]),
  panda: () => reshape(panda(), [Z28, U195, Z15, Z9, Z9, Z9, -Z9]),
  guepardo: () => reshape(guepardo(), [Z75, U135, U17, -Z5, -Z2, Z55, -Z6]),
  porco: () => reshape(porco(), [Z65, U125, Z55, -Z35, Z45, -Z2, Z85]),
  lobo: () => reshape(lobo(), [U135, Z8, Z7, Z55, Z8, -Z4, Z5]),
  "porco-formigueiro": () => reshape(porcoFormigueiro(), [2.02, Z99, Z52, 1.01, -1.21, U13, -0.61]),
  capivara: () => reshape(capivara(), [Z55, U15, Z56, Z02, -Z7, Z2, -Z08]),
  iguana: () => reshape(iguana(), [Z98, U114, Z78, Z85, Z86, Z72, Z35]),
  varano: () => reshape(varano(), [U16, Z75, U175, Z55, -Z7, Z45, -Z55]),
  teiu: () => reshape(teiu(), [Z25, 2.3, Z18, -1.1, -Z85, -Z65, Z95]),
  vombate: () => reshape(vombate(), [Z7, U17, U14, Z5, -U11, -Z42, -U12]),
  pangolim: () => reshape(pangolim(), [U15, Z7, U19, Z7, -Z8, Z45, -Z8]),
  lontra: () => reshape(lontra(), [Z39, U138, U125, -0.57, -Z07, -Z58, Z27]),
  chacal: () => reshape(chacal(), [Z54, U175, Z45, -Z58, -Z04, -Z5, Z95]),
  raposa: () => reshape(raposa(), [Z35, U19, Z3, -U105, -Z9, -Z65, Z9]),
  preguica: () => reshape(preguica(), [1.37, Z4, U125, Z35, -Z1, Z33, -Z52]),
  coala,
  castor: () => reshape(castor(), [U17, Z85, 1, Z5, -Z76, -Z5, -Z02]),
  texugo: () => reshape(texugo(), [Z95, U14, Z6, -Z15, Z06, -Z3, Z35]),
  tatu: () => reshape(tatu(), [U17, U16, Z97, Z34, -Z95, Z65, -Z72]),
  "porco-espinho": porcoEspinho,
  lebre: () => reshape(lebre(), [Z8, U13, Z65, -Z65, Z45, -Z35, -Z35]),
  marmota: () => reshape(marmota(), [1.31, Z86, U126, Z19, Z3, -Z01, -Z3]),
  mangusto: () => reshape(mangusto(), [Z86, 1.44, Z95, -Z78, -Z75, Z45, Z69]),
  coelho: () => reshape(coelho(), [Z78, U165, 0.77, -Z95, Z06, -Z2, -Z6]),
  hirax: () => reshape(hirax(), [Z44, 2.26, 0.93, 0.87, U13, Z86, Z13]),
  furao: () => reshape(furao(), [Z65, U122, U11, -Z19, Z7, -Z26, Z32]),
  suricato: () => reshape(suricato(), [U165, Z69, 1.8, Z35, Z6, Z2, -Z05]),
  camaleao: () => reshape(camaleao(), [1.74, 1.17, 1.37, -Z12, -Z05, Z58, -Z78]),
  esquilo: () => reshape(esquilo(), [1.63, Z58, 2.06, -Z72, Z96, Z69, -Z86]),
  toupeira: () => reshape(toupeira(), [1.92, Z69, U102, Z74, Z26, 1.19, -Z12]),
  escinco: () => reshape(escinco(), [2.1, Z45, 2.2, U115, U11, Z85, -Z85]),
  ourico: () => reshape(ourico(), [U145, Z72, U145, Z15, -Z15, Z45, -Z9]),
  gorila: () => reshape(gorila(), [Z39, U185, Z315, -U11, -U118, -Z56, Z96]),
  chimpanze: () => reshape(chimpanze(), [Z5, U15, Z38, -Z5, -Z7, -Z65, Z6]),
  babuino: () => reshape(babuino(), [Z34, Z41, Z52, -Z21, -1.07, U126, 1.06]),
  piton: () => reshape(piton(), [U15, Z6, U17, Z8, Z7, Z7, -Z5]),
  macaco: () => reshape(macaco(), [U13, Z88, U145, Z4, Z3, Z3, -Z2]),
  jiboia: () => reshape(jiboia(), [Z25, 2.03, U125, -U13, -U12, U13, U13]),
  lemure: () => reshape(lemure(), [1.93, 0.67, 2.02, U104, 1.18, 1, -Z52]),
  vibora: () => reshape(vibora(), [U145, Z75, U17, Z5, -Z65, Z4, Z55]),
  cobra: () => reshape(cobra(), [U15, Z72, U19, Z65, Z65, Z45, -Z4]),
  naja: () => reshape(naja(), [U114, Z84, U128, U105, 1, Z55, 0.57]),
}

/** Every silhouette class, in builder order (see note at the union type). */
export const ANIMAL_SILHOUETTE_CLASSES: readonly AnimalSilhouetteClass[] =
  Object.keys(BUILDERS) as AnimalSilhouetteClass[]

const cache = new Map<AnimalSilhouetteClass, BufferGeometry>()

/** One merged geometry per class, shared by every instance of that class. */
export function animalSilhouetteGeometry(kind: AnimalSilhouetteClass): BufferGeometry {
  const cached = cache.get(kind)
  if (cached) return cached
  const parts = BUILDERS[kind]()
  const geometry = mergeGeometries(parts)
  parts.forEach(partGeometry => partGeometry.dispose())
  if (!geometry) throw new Error(`Silhueta animal não pôde ser fundida: ${kind}`)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  cache.set(kind, geometry)
  return geometry
}
