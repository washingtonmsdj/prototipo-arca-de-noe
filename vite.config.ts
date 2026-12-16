import { readFileSync, readdirSync } from "node:fs"
import { defineConfig, configDefaults } from "vitest/config"
import { parseAst } from "vite"
import react from "@vitejs/plugin-react"
import type { Plugin } from "vite"

/**
 * Enxugamento do JS embarcado (Agente 1): os shaders da cena vivem em
 * template literals marcados `/* glsl *\/` e o minificador não toca
 * dentro de string — comentários e indentação do GLSL embarcavam
 * inteiros (~57 KB de shader, ~13 KB só de comentário/espaço). Este
 * transform remove comentários `//`, espaço de borda e espaço ao
 * redor de pontuação, e encurta literais (`0.5`→`.5`, `1.0`→`1.`).
 * Diretivas `#` ficam intactas na própria linha (o resolvedor de
 * `#include` do three exige `#include <...>` com espaço) e as
 * interpolações `${...}` do template não são tocadas. Segmento com
 * `- -`/`+ +` cai no modo conservador (só trim), para nunca fundir
 * dois sinais num `++`/`--`. GLSL daqui não tem string com `//`.
 * Fonte continua legível/comentado; só a saída encolhe, sem cortar
 * efeito nenhum.
 */
/**
 * Identificadores GLSL nossos encurtados só na saída: varyings (o par
 * vertex/fragment recebe o mesmo mapa, então continua casando) e
 * locais frequentes declarados no próprio template. Uniforms e
 * attributes NÃO entram — são nomes que o JS escreve
 * (`uniforms.uTime`, `setAttribute("aParams", …)`). Alvos de 2
 * letras auditados como livres nos shaders de src/arca; nome novo
 * fora da tabela só fica longo, nunca quebra.
 */
const GLSL_RENAMES: Record<string, string> = {
  // Rodada seguinte (Agente 1, enxugamento compensatório): os
  // quatro nomes mais frequentes dos shaders (vUv 142×, vAlpha e
  // alpha 76× cada, local 68×) ganham alvo de 1 letra — j/l/o/q
  // são as últimas minúsculas livres nos 66 templates GLSL de
  // src/arca (marcados + snippets de injeção; auditoria por
  // script, inclusive interpolações) e não são alias de macro
  // (minúsculas de macro são n/a/k; maiúsculas estão todas
  // ocupadas por macro, e o renome roda antes da macro, então
  // alvo maiúsculo seria reescrito por ela). Varying renomeia
  // igual no vertex e no fragmento, como antes.
  vUv: "j", vAlpha: "l", vSeed: "v2", vDist: "v3", vKind: "v4",
  vColor: "v5", vWorld: "v6", vWoodPos: "v7", vWoodNormal: "v8",
  vTone: "v9", vPos: "va", vSpeed: "vb", vDir: "vc", vWarmth: "vd",
  vShade: "ve", vCycle: "vf", vFade: "vg", vActivity: "vh",
  vRhythm: "vi", vFlicker: "vj", vPresence: "vk", vFlight: "vl",
  vShift: "vm", vAnimalLocal: "vn", vCoat: "vo",
  alpha: "o", fogFade: "ff", world: "wo", center: "ce",
  across: "ac", along: "ag", streak: "st", wobble: "wb",
  edge: "eg", local: "q", halo: "ha", moonLocal: "ml",
  origin: "og", params: "pa", color: "co",
  shape: "sh", kind: "ki", tint: "ti", cycle: "cq", tone: "tn",
  angle: "an", seed: "sd", travel: "tr", sway: "sw", ellipse: "el",
  core: "cr", woodW: "ww", woodHash: "wh", viewDir: "vw",
  toCamera: "tc", swayAmount: "sa", lampLit: "ll", igniteHour: "ih",
  weave: "wv", lit: "lt", tip: "tp", stripe: "sr",
  // Rodada seguinte (Agente 1): locais/funções nossos que ainda
  // embarcavam longos (ambiente e madeira) — alvos auditados
  // livres em todos os templates GLSL
  // de src/arca, nenhum é uniform/attribute/varying.
  curve: "cv", rotated: "rt", knotCell: "kc", blotch: "bl",
  growth: "gr", moonDir: "md", horizon: "hz", current: "cu",
  glint: "gt", bankDistance: "bd", speed: "sp", right: "ri",
  windPhase: "wp", flutter: "fl", woodPos4: "w4", woodNor: "wn",
  gWoodRoughDelta: "gd", gWoodFine: "gf", gWoodPlank: "gp",
  footprint: "fp", woodPlankTint: "wt", plankWidth: "pw",
  plank: "pk", woodBitumenTint: "bt", woodFbm: "wf",
  // Rodada seguinte (Agente 1): locais restantes de pelagem, céu,
  // águas e vento — alvos auditados livres em todos os templates
  // GLSL de src/arca e distintos dos alvos acima.
  coatPattern: "cp", coatStrength: "ct", coatSeed: "cs",
  coatShade: "ch", idlePhase: "ip", horizonBand: "hb",
  galacticDist: "ga", galacticNormal: "gn", moonCos: "mc",
  moonRight: "mr", moonSurface: "ms", reflectDir: "rd",
  sunAmount: "su", mainBand: "mb", secondBand: "sb",
  windHeight: "hg", livingSway: "ls", flatDir: "fd",
  flatSun: "fs", skyReflection: "sk", currentFoam: "cf",
  foamLineCenter: "fm", bankFoam: "bf", shallowColor: "sc",
  windSway: "ws", gustWave: "gw", gustFactor: "gf",
  travelled: "tv", flicker: "fk",
  // Rodada seguinte (Agente 1): locais restantes de céu/águas/
  // ambiente — alvos auditados livres em todos os templates GLSL
  // de src/arca e distintos dos alvos acima. Uniforms/attributes
  // (uTime, aCenter…) e builtins (length, distance) ficam fora:
  // o JS escreve os primeiros e o GLSL chama os segundos.
  aboveHorizon: "aa", spectrum: "ab", azimuth: "ad",
  shallow: "ae", forward: "af", fresnel: "ah", secondT: "ai",
  entered: "aj", camDist: "ak", falloff: "am", strands: "ao",
  drifted: "ap", hour: "aq", born: "ar", taper: "as",
  stalks: "at", widthScale: "au", knotCenter: "av",
  fineStreak: "aw", wrapInto: "ax", ground: "ay", width: "az",
  perp: "ba", order: "bb", offAt: "bc", mainT: "be",
  waveA: "bg", waveB: "bh", waveC: "bi", maria: "bj",
  moonUp: "bk", moonR2: "bm", foam: "bn", radius: "bo",
  soft: "bp", body: "bq", dust: "br", pollen: "bs",
  minV: "bt", maxV: "bu", facing: "bv",
  // Rodada seguinte (Agente 1): últimos locais/funções nossos com
  // 4+ letras ainda longos nos templates GLSL de src/arca (auditoria
  // por script: só declaração local/parâmetro/função nossa; fora
  // builtins, uniforms, attributes, varyings e variáveis dos chunks
  // do three — normal/roughnessFactor/objectNormal ficam longos de
  // propósito, o snippet injetado precisa casar com o chunk).
  // Alvos livres em todos os templates e distintos dos acima.
  band: "bw", span: "bx", axis: "bz", scale: "ca", grain: "cb",
  dist: "cc", flat: "cd", wave: "cg", flap: "ci", drift: "cj",
  structure: "ck", disc: "cl", twinkle: "cm", flow: "cn",
  woodNoise: "cw", lines: "cz", knot: "da", seam: "db",
  woodN: "dc", rise: "dd", grow: "de", light: "df", dark: "dg",
  glide: "dh", growthAt: "di", fade: "dj", ends: "dk", worn: "dl",
  ball: "dm", heel: "dn", value: "dp", edgeFade: "dq", side: "dr",
  burst: "ds", slats: "dt", rails: "du", ring: "dv", radii: "dw",
  head: "dx", wingL: "dy", wingR: "dz", legA: "ea", legB: "eb",
  toes: "ec", shaft: "ed", barbs: "ee", freeEdge: "ef",
  clods: "eh", idleBreath: "ei",
  // Rodada seguinte (Agente 1, enxugamento compensatório): locais
  // de 3 letras que restavam nos shaders completos (col 23×, dir
  // 18×, wet 5× — declaração local em environment-scene/trilhas,
  // nenhum uniform/attribute/varying; o `wet` de JS não é tocado,
  // o renome só roda dentro do template GLSL). Alvos auditados
  // livres em todos os templates e distintos dos acima.
  col: "c0", dir: "d0", wet: "w0",
  // Rodada seguinte (Agente 1, enxugamento compensatório): locais
  // de 2 letras que restavam — `mv` (56×, modelView em todo vertex
  // de ambiente) e o par cos/sin `cx/sx/cy/sy` (9× cada, rotação
  // em mercado/limpeza/semeadura). Alvo de 1 letra auditado livre
  // em todos os templates GLSL marcados de src/arca (o `m` solto
  // em environment-luz é comentário, removido antes) e distinto
  // dos aliases de macro abaixo; renome direto dispensa #define.
  mv: "m", cx: "b", sx: "e", cy: "f", sy: "g",
  // Rodada seguinte (Agente 1): névoa das águas — varying de
  // profundidade e a função de mistura, nos três shaders de água.
  // Alvos livres em todos os templates GLSL de src/arca.
  vFogDepth: "vp", sceneFog: "sf",
}
const GLSL_RENAME_RE = new RegExp(
  `(?<![\\w.])(${Object.keys(GLSL_RENAMES).join("|")})\\b`,
  "g",
)

/**
 * Palavras-chave/builtins GLSL encurtados por macro só na saída
 * (Agente 1, enxugamento compensatório): `float`/`varying`/
 * `smoothstep` etc. embarcavam longos em centenas de ocorrências e
 * o minificador não toca dentro da string do shader. Só shader
 * COMPLETO nosso recebe macro (template com `void main`, sem
 * `#include` e sem interpolação de identificador — snippet
 * injetado em shader do three, como a madeira, fica fora: a macro
 * persistiria no código do three depois do snippet). O plugin só
 * emite a macro onde o ganho líquido do template paga o `#define`
 * e o alias não existe como identificador naquele template;
 * template novo sem ganho fica como está, nunca quebra. A macro
 * nasce depois do prefixo do three (que já definiu
 * varying/attribute p/ WebGL2) e a revarredura do pré-processador
 * resolve `V`→`varying`→`in`. Fonte/dev/testes legíveis.
 */
const GLSL_KEYWORD_MACROS: Record<string, string> = {
  float: "F", varying: "V", uniform: "U", attribute: "A",
  smoothstep: "S", normalize: "N", length: "L", clamp: "C",
  vec2: "e2", vec3: "e3", vec4: "e4", gl_FragColor: "G",
  gl_Position: "P", projectionMatrix: "pM", modelViewMatrix: "mM",
  position: "po", normalMatrix: "nM", cameraPosition: "cP",
  distance: "D", fract: "R",
  // Rodada seguinte (Agente 1): builtins restantes frequentes nos
  // shaders completos nossos (sin 87×, abs/discard/mix/cos/max
  // 19–27×). Mesma régua acima: macro só onde o ganho líquido do
  // template paga o #define e o alias não existe como identificador
  // naquele template; snippet injetado no three segue fora.
  sin: "B", cos: "E", mix: "H", abs: "I", discard: "J",
  max: "K", pow: "O", dot: "Q", instanceMatrix: "iM",
  // Rodada seguinte (Agente 1, enxugamento compensatório): a
  // assinatura de todo shader completo (`void main`, 56× cada) e
  // o fluxo restante (else 18×, return) embarcavam longos; macro
  // de palavra-chave é a mesma régua das acima — só entra onde o
  // ganho paga o #define (sozinha ou na união do módulo) e o
  // alias não é identificador do template. Aliases auditados
  // livres em todos os templates GLSL de src/arca; snippet
  // injetado no three segue fora (sem void main próprio).
  void: "W", main: "Y", else: "Z", return: "T",
  // Rodada seguinte (Agente 1, enxugamento compensatório): o
  // restante frequente dos shaders completos — `if` (40×) e o
  // atributo `uv` do three (38×, a macro nasce depois do prefixo
  // que declara o atributo e só reescreve o uso no corpo;
  // declaração local `vec2 uv` expande igual), mais
  // viewMatrix/gl_PointSize/gl_PointCoord/min/atan/cross. Mesma
  // régua: macro só onde o ganho paga o #define (sozinha ou na
  // união do módulo — hoje viewMatrix paga em environment-scene;
  // if/uv ficam barrados pela régua por módulo, sem custo, p/
  // quando o uso por módulo crescer) e o alias não é
  // identificador do template (X/M são as últimas maiúsculas
  // livres; n/a/k livres nos templates e fora das outras tabelas
  // deste arquivo). Snippet injetado no three segue fora (sem
  // void main próprio).
  if: "X", uv: "M", viewMatrix: "vM",
  gl_PointSize: "gS", gl_PointCoord: "gC",
  min: "n", atan: "a", cross: "k",
}

function glslKeywordMacros(body: string): {
  macros: Record<string, string>
  idents: Set<string>
  counts: Map<string, number>
  eligible: boolean
} {
  const empty = {
    macros: {} as Record<string, string>,
    idents: new Set<string>(),
    counts: new Map<string, number>(),
    eligible: false,
  }
  if (!body.includes("void main") || body.includes("#include")) return empty
  // Interpolação de identificador injeta GLSL que o plugin não vê:
  // alias poderia colidir com nome de lá. Numérica é segura.
  if (/\$\{[A-Za-z_]/.test(body)) return empty
  const clean = body
    .replace(/\$\{[^}]*\}/g, "")
    .replace(/\/\/[^\n]*/g, "")
  const idents = new Set(clean.match(/\b[A-Za-z_]\w*\b/g) ?? [])
  const macros: Record<string, string> = {}
  const counts = new Map<string, number>()
  for (const [word, alias] of Object.entries(GLSL_KEYWORD_MACROS)) {
    if (idents.has(alias)) continue
    const count = clean.match(new RegExp(`\\b${word}\\b`, "g"))?.length ?? 0
    counts.set(word, count)
    const gain = count * (word.length - alias.length)
      - `#define ${alias} ${word}\n`.length
    // Ganho líquido positivo já paga o #define: o limiar antigo
    // (>8) deixava ~200 B de macros pequenas fora sem motivo.
    if (gain > 0) macros[word] = alias
  }
  return { macros, idents, counts, eligible: true }
}

function compactGlslSegment(
  segment: string,
  macros: Record<string, string> = {},
): string {
  const macroNames = Object.keys(macros)
  const macroRe = macroNames.length > 0
    ? new RegExp(`\\b(${macroNames.join("|")})\\b`, "g")
    : null
  const lines = segment
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, "").trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      if (line.startsWith("#")) return line
      const renamed = line.replace(
        GLSL_RENAME_RE,
        (name) => GLSL_RENAMES[name],
      )
      return macroRe
        ? renamed.replace(macroRe, (name) => macros[name])
        : renamed
    })
  if (/-\s+-|\+\s+\+/.test(segment)) return lines.join("\n")
  let out = ""
  for (const line of lines) {
    if (line.startsWith("#")) {
      // Diretiva precisa começar a linha: sem o \n antes, ela cola no
      // código anterior (`...; #ifdef`) e o shader não compila.
      if (out && !out.endsWith("\n")) out += "\n"
      out += `${line}\n`
      continue
    }
    const compacted = line
      .replace(/\s*([=+\-*/<>!&|?:;,(){}.\[\]])\s*/g, "$1")
      .replace(/(\b\d+\.\d*?)0+(?![\d.])/g, "$1")
      .replace(/(\d)\.0(?![\d])/g, "$1.")
      .replace(/(?<![\d.])0\.(\d)/g, ".$1")
    // Junção de linhas sem espaço gratuito (Agente 1): cada linha
    // pagava um espaço no fim (~1.400 linhas de shader), mas quase
    // toda linha termina em `;`/`}`/`)`, que já separa o token
    // seguinte. Espaço só onde colaria palavra/número/ponto com
    // palavra/número/ponto (`return` + `x`, `1.` + `5`) ou fundiria
    // dois operadores num só (`+` + `+`, `/` + `/` viraria
    // comentário). Borda com interpolação segue tratada fora.
    if (out && !out.endsWith("\n")) {
      const prev = out[out.length - 1]
      const next = compacted[0]
      const wordy = /[\w$.]/
      const operator = /[+\-*/<>=!&|%]/
      if (
        (wordy.test(prev) && wordy.test(next))
        || (operator.test(prev) && operator.test(next))
      ) out += " "
    }
    out += compacted
  }
  return out.trimEnd()
}

/**
 * Prefixo de macros GLSL compartilhado por módulo (Agente 1,
 * enxugamento compensatório): cada shader completo carregava o
 * próprio bloco de `#define` (~50–150 B) e os módulos de ambiente
 * têm 2–9 shaders com blocos quase iguais — o mesmo cabeçalho
 * embarcava dezenas de vezes no chunk. Agora a união dos defines
 * do módulo mora numa constante só e cada shader vira
 * `__arcaGlslDefines + \`...\`` (binding que o minificador encurta
 * p/ 1–2 letras). Macro definida e não usada é inofensiva; o que
 * não pode é alias colidir com identificador de algum shader que
 * recebe o prefixo — esses saem da união, mas onde o alias é
 * seguro a macro entra como #define extra do próprio shader
 * (depois do prefixo), em vez de a palavra voltar longa em todos.
 * Só compartilha com 2+ shaders e ganho líquido > 24 B já
 * cobrando declaração, concatenação e defines extras; fora da régua, cada
 * shader fica com o bloco próprio, como antes. Snippet de injeção
 * (sem marcação/void main) nunca recebe prefixo.
 */
function compactGlsl(): Plugin {
  return {
    name: "arca-compact-glsl",
    // Prefixo global de macros (Agente 1, enxugamento
    // compensatório): o prefixo compartilhado era por módulo, mas
    // os 11 módulos de ambiente embarcavam blocos de #define
    // quase iguais (13 cópias de F/V/S/A…, ~2,3 KB nos chunks).
    // Agora a tabela inteira mora num módulo virtual só, gerado
    // da própria GLSL_KEYWORD_MACROS (fonte única, sem deriva), e
    // cada módulo que já compartilhava importa o mesmo prefixo —
    // com ele já pago, toda macro da tabela vale em todo shader
    // participante (if/uv/else/return…, antes barradas pela régua
    // por módulo). Auditoria por script: nenhum alias da tabela é
    // identificador em nenhum dos 54 shaders elegíveis de
    // src/arca; mesmo assim o transform confere por módulo e,
    // se um alias colidir num shader participante, volta ao
    // prefixo local de antes, sem quebrar. Snippet de injeção
    // segue fora (sem void main próprio).
    resolveId(id) {
      if (id === "virtual:arca-glsl-defines") return "\0arca-glsl-defines"
    },
    load(id) {
      if (id !== "\0arca-glsl-defines") return
      const defines = Object.entries(GLSL_KEYWORD_MACROS)
        .map(([word, alias]) => `#define ${alias} ${word}\n`)
        .join("")
      return `export const d=${JSON.stringify(defines)}`
    },
    transform(code, id) {
      if (!id.includes("/src/arca/")) return
      type Template = {
        start: number
        end: number
        match: string
        marker: string | undefined
        body: string
        macros: Record<string, string>
        idents: Set<string>
        counts: Map<string, number>
        eligible: boolean
      }
      const templates: Template[] = []
      const templateRe = /(\/\* glsl \*\/)?(\s*)`([^`]*)`/g
      let found: RegExpExecArray | null
      while ((found = templateRe.exec(code)) !== null) {
        const [match, marker, , body] = found
        const info = marker
          ? glslKeywordMacros(body)
          : {
              macros: {} as Record<string, string>,
              idents: new Set<string>(),
              counts: new Map<string, number>(),
              eligible: false,
            }
        templates.push({
          start: found.index,
          end: found.index + match.length,
          match,
          marker,
          body,
          ...info,
        })
      }
      const defineOf = (word: string, alias: string) =>
        `#define ${alias} ${word}\n`
      const definesOf = (macros: Record<string, string>) =>
        Object.entries(macros)
          .map(([word, alias]) => defineOf(word, alias))
          .join("")
      // União segura: alias que é identificador em qualquer shader
      // participante fica fora (a macro reescreveria o nome dele).
      // Participante é todo shader completo elegível, mesmo sem
      // macro própria: o vertex curto (projectionMatrix/gl_Position
      // uma vez cada) nunca pagava o #define sozinho e ficava fora
      // do prefixo, embarcando as palavras longas; com o prefixo já
      // pago pelos fragmentos do módulo, a expansão abaixo lhe dá
      // as macros de graça. Quem seguir sem macro nenhuma depois
      // da expansão não recebe o prefixo (não paga a concatenação).
      let participating = templates.filter((t) => t.eligible)
      let union: Record<string, string> = {}
      for (;;) {
        union = {}
        for (const t of participating) {
          for (const [word, alias] of Object.entries(t.macros)) {
            if (participating.every((o) => !o.idents.has(alias))) {
              union[word] = alias
            }
          }
        }
        const kept = participating.filter((t) =>
          Object.keys(t.macros).length === 0
          || Object.keys(t.macros).some((word) => word in union),
        )
        if (kept.length === participating.length) break
        participating = kept
      }
      const before = participating.reduce(
        (sum, t) => sum + definesOf(t.macros).length,
        0,
      )
      // Com o prefixo compartilhado, a régua muda: macro da união
      // já está paga, então ela vale em todo shader participante
      // (antes, shader onde ela sozinha não pagava o #define
      // mantinha a palavra longa mesmo com o define no prefixo);
      // e palavra fora da união entra se o ganho somado dos
      // participantes paga o define único. Alias precisa ser
      // seguro em todos os participantes, como na união acima.
      let appliedGain = 0
      const expanded: [Template, string][] = []
      for (const [word, alias] of Object.entries(GLSL_KEYWORD_MACROS)) {
        if (participating.some((t) => t.idents.has(alias))) continue
        const total = participating.reduce(
          (sum, t) => sum + (t.counts.get(word) ?? 0),
          0,
        )
        if (total === 0) continue
        if (!(word in union)) {
          const net = total * (word.length - alias.length)
            - defineOf(word, alias).length
          if (net <= 0) continue
          union[word] = alias
        }
        for (const t of participating) {
          const count = t.counts.get(word) ?? 0
          if (count > 0 && !(word in t.macros)) {
            t.macros[word] = alias
            expanded.push([t, word])
            appliedGain += count * (word.length - alias.length)
          }
        }
      }
      // Macro fora da união (alias colide em outro shader do
      // módulo) não precisa voltar longa aqui: onde o alias é
      // seguro, ela entra como #define extra do próprio shader,
      // depois do prefixo compartilhado. Cada macro já passou na
      // régua individual (ganho > custo do #define), então o
      // extra sempre sai mais barato que a palavra longa de volta.
      const restricted = new Map<Template, Record<string, string>>()
      const extraDefines = new Map<Template, string>()
      let extraCost = 0
      // Só recebe o prefixo quem tem macro p/ aplicar (própria ou
      // da expansão); elegível sem nenhuma fica como estava.
      const sharing = participating.filter(
        (t) => Object.keys(t.macros).length > 0,
      )
      for (const t of sharing) {
        const extra: Record<string, string> = {}
        for (const [word, alias] of Object.entries(t.macros)) {
          if (!(word in union)) extra[word] = alias
        }
        // Corpo compacta com todas as macros do shader (união +
        // extra); só o bloco de defines é que se divide.
        restricted.set(t, t.macros)
        const defines = definesOf(extra)
        extraDefines.set(t, defines)
        extraCost += defines.length
      }
      const gain = before
        + appliedGain
        - definesOf(union).length
        - 12
        - sharing.length * 3
        - extraCost
      const share = sharing.length >= 2
        && gain > 24
        && !code.includes("__arcaGlslDefines")
      // Sem compartilhar, cada shader paga o próprio #define e a
      // expansão (pensada p/ prefixo já pago) poderia pesar:
      // desfaz e volta ao comportamento anterior.
      if (!share) {
        for (const [t, word] of expanded) delete t.macros[word]
      }
      // Prefixo global: só se nenhum alias da tabela for
      // identificador de shader participante (a macro reescreveria
      // o nome dele). Seguro, todo participante recebe a tabela
      // inteira e nenhum #define extra; inseguro, prefixo local.
      // Módulo pequeno fora da régua de compartilhar (mercado/
      // limpeza/semeadura, 2 shaders) também entra quando o ganho
      // estimado — defines próprios que somem + palavra longa que
      // vira macro, menos a concatenação por shader — paga com
      // folga a importação do prefixo no chunk.
      const aliasSafe = participating.length > 0
        && participating.every((t) =>
          Object.values(GLSL_KEYWORD_MACROS).every(
            (alias) => !t.idents.has(alias),
          ),
        )
      let useGlobal = aliasSafe && share
      if (aliasSafe && !share) {
        let estimate = -3 * participating.length
        for (const t of participating) {
          estimate += definesOf(t.macros).length
          for (const [word, alias] of Object.entries(GLSL_KEYWORD_MACROS)) {
            if (!(word in t.macros)) {
              estimate += (t.counts.get(word) ?? 0)
                * (word.length - alias.length)
            }
          }
        }
        useGlobal = estimate > 80
      }
      if (useGlobal) {
        for (const t of participating) {
          restricted.set(t, GLSL_KEYWORD_MACROS)
          extraDefines.set(t, "")
        }
      }
      let out = ""
      let last = 0
      for (const t of templates) {
        out += code.slice(last, t.start)
        last = t.end
        // Sem marcação, só template de injeção de shader entra
        // (onBeforeCompile com #include + GLSL): string comum do
        // jogo nunca é reescrita.
        const shaderLike = t.body.includes("#include <")
          && /(?:float|vec[234]|diffuseColor|transformed)\b/.test(t.body)
        if (!t.marker && !shaderLike) {
          out += t.match
          continue
        }
        const shared = (share || useGlobal) && restricted.has(t)
        const macros = shared ? restricted.get(t)! : t.macros
        const defines = shared
          ? extraDefines.get(t) ?? ""
          : definesOf(macros)
        const compacted = t.body
          .split(/(\$\{[^}]*\})/g)
          .map((part) => {
            if (part.startsWith("${")) return part
            const segment = compactGlslSegment(part, macros)
            // Borda com interpolação: `return ${x}` não pode virar
            // `return17.5` — mantém um espaço se a borda é palavra.
            const lead = /^\s/.test(part) && /^[\w]/.test(segment) ? " " : ""
            const trail = /\s$/.test(part) && /[\w]$/.test(segment) ? " " : ""
            return `${lead}${segment}${trail}`
          })
          .join("")
        // Borda do template inteiro: declaração injetada por
        // concatenação (wood-material) precisa do \n final, senão
        // cola no `#define` seguinte do shader do three.
        const head = t.body.startsWith("\n") && !compacted.startsWith("\n") ? "\n" : ""
        const tail = t.body.endsWith("\n") && !compacted.endsWith("\n") ? "\n" : ""
        out += `${shared ? "__arcaGlslDefines+" : ""}`
          + `\`${defines}${head}${compacted}${tail}\``
      }
      out += code.slice(last)
      if (useGlobal) {
        out = "import {d as __arcaGlslDefines} "
          + `from "virtual:arca-glsl-defines";\n${out}`
      } else if (share) {
        out = `const __arcaGlslDefines=\`${definesOf(union)}\`;\n${out}`
      }
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Args esparsos do instancedMesh só na saída (Agente 1,
 * enxugamento compensatório): `args={[undefined, undefined, N]}`
 * são 42 ocorrências na lane e embarcavam `void 0,void 0` (~11 B
 * cada) só p/ dizer "sem geometria/material, N instâncias". O
 * array esparso `[,,N]` tem o mesmo length (3), lê `undefined`
 * nos buracos e espalha `[undefined, undefined, N]` no
 * construtor — conferido no R3F instalado: ele faz
 * `new target(...args)`, reconstrói por mudança de `length` e
 * compara por índice com `.some` (buraco não compara, e
 * undefined × undefined nunca reconstruiria mesmo). Contagem
 * continua no índice 2, então mudança de N reconstrói igual.
 * ArcaPage/AnimalBlocks/animal-silhouettes são lanes vizinhas e
 * ficam fora. Fonte/dev/testes legíveis (apply:"build").
 */
function sparseInstancedArgs(): Plugin {
  return {
    name: "arca-sparse-instanced-args",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (
        !id.includes("/src/arca/") || id.includes(".test.")
        || id.endsWith("/ArcaPage.tsx")
        || id.endsWith("/AnimalBlocks.tsx")
        || id.endsWith("/animal-silhouettes.ts")
      ) return
      const out = code.replace(
        /args=\{\[undefined,\s*undefined,/g,
        "args={[,,",
      )
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * GLSL do vendor compactado só na saída (Agente 1, enxugamento
 * compensatório): o compactGlsl cobre os shaders nossos, mas os
 * chunks do three embarcavam com indentação, linhas em branco e
 * espaço ao redor de pontuação inteiros (~81 KB de string de
 * shader no three-vendor, o minificador não toca dentro de
 * string). Aqui só entra string de aspas duplas do pacote three
 * com cara de GLSL (quebra de linha + diretiva/uniform/varying/
 * void main/gl_) — auditoria no three.module.js instalado: as
 * 130 strings assim são todas chunk/ShaderLib, sem aspas, sem
 * comentário de bloco e sem interpolação. A compactação é a
 * mesma régua do compactGlslSegment (comentário // fora, trim,
 * espaço ao redor de pontuação fora, literal encurtado, diretiva
 * na própria linha p/ o resolvedor de #include, segmento com
 * `- -`/`+ +` no modo conservador), SEM renome nem macro: chunk
 * do three declara nome que outro chunk usa, então identificador
 * nenhum muda. String fora da régua (/*, aspas, ${) fica como
 * está, nunca quebra. Fonte/dev/testes intactos
 * (apply:"build"); nenhum efeito cortado.
 */
function compactVendorGlslString(shader: string): string {
  const lines = shader
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, "").trim())
    .filter((line) => line.length > 0)
  if (/-\s+-|\+\s+\+/.test(shader)) return lines.join("\n")
  let out = ""
  for (const line of lines) {
    if (line.startsWith("#")) {
      if (out && !out.endsWith("\n")) out += "\n"
      out += `${line.replace(/[ \t]+/g, " ")}\n`
      continue
    }
    const compacted = line
      .replace(/\s+/g, " ")
      .replace(/\s*([=+\-*/<>!&|?:;,(){}.\[\]])\s*/g, "$1")
      // `return .5` não vira `return.5`: tokeniza igual, mas o
      // espaço é a leitura óbvia e mantém a compactação idempotente.
      .replace(/([A-Za-z_]\w*)\.(\d)/g, "$1 .$2")
      .replace(/(\b\d+\.\d*?)0+(?![\d.])/g, "$1")
      .replace(/(\d)\.0(?![\d])/g, "$1.")
      .replace(/(?<![\d.])0\.(\d)/g, ".$1")
    if (out && !out.endsWith("\n")) {
      const prev = out[out.length - 1]
      const next = compacted[0]
      const wordy = /[\w$.]/
      const operator = /[+\-*/<>=!&|%]/
      if (
        (wordy.test(prev) && wordy.test(next))
        || (operator.test(prev) && operator.test(next))
      ) out += " "
    }
    out += compacted
  }
  return out.trimEnd()
}

function compactVendorGlsl(): Plugin {
  return {
    name: "arca-compact-vendor-glsl",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (
        !id.includes("/node_modules/three/")
        || !/\.m?js(?:\?|$)/.test(id)
      ) return
      const stringRe = /"([^"\\]*(?:\\.[^"\\]*)*)"/g
      let out = ""
      let last = 0
      let changed = false
      let found: RegExpExecArray | null
      while ((found = stringRe.exec(code)) !== null) {
        let value: unknown
        try {
          value = JSON.parse(found[0])
        } catch {
          continue
        }
        if (
          typeof value !== "string"
          || !value.includes("\n")
          || !/#include|#ifdef|#ifndef|uniform |varying |void main|gl_Position|gl_FragColor/
            .test(value)
          || value.includes("/*")
          || value.includes('"')
          || value.includes("'")
          || value.includes("${")
        ) continue
        const compacted = compactVendorGlslString(value)
        if (compacted.length >= value.length) continue
        out += code.slice(last, found.index)
        out += JSON.stringify(compacted)
        last = found.index + found[0].length
        changed = true
      }
      if (!changed) return
      out += code.slice(last)
      return { code: out, map: null }
    },
  }
}

/**
 * Shaders de material que o jogo nunca usa fora da saída (Agente 1,
 * enxugamento compensatório): a cena e o laboratório só criam
 * MeshStandard/Basic/Lambert/Depth/ShaderMaterial (auditoria por
 * grep em src/**), fundo é só cor/fog (sem textura de fundo/cubo/
 * equiretangular) e nenhuma PointLight projeta sombra (sem
 * MeshDistanceMaterial). Mesmo assim o three-vendor embarcava as
 * strings inteiras de phong/toon/matcap/normal/points/dashed/
 * sprite/shadow/background/cube/equirect/distanceRGBA e dos
 * subchunks que só eles incluem (lights_phong_*, lights_toon_*,
 * gradientmap, map_particle_*, shadowmask) — ~25 KB de GLSL morto
 * que o tree-shaking não alcança, porque o objeto ShaderChunk
 * referencia todas as strings. Aqui a entrada do ShaderChunk vira
 * "" e a constante da string, sem referência, sai no tree-shaking;
 * a chave continua existindo (o resolvedor de #include e o
 * encurtador de nomes vizinho seguem casando) e o ShaderLib
 * correspondente passa a apontar p/ shader vazio — material que
 * nunca é criado nunca compila. tonemapping_pars/colorspace_pars
 * ficam: o prefixo do WebGLProgram lê direto do ShaderChunk.
 * Fail-closed: se qualquer material/fundo da lista aparecer em
 * src/** (classe, elemento JSX ou mapeamento de fundo), a build
 * aborta em vez de embarcar shader vazio p/ material vivo.
 * Fonte/dev/testes legíveis; nenhum efeito cortado.
 *
 * Segunda leva (Agente 1): subchunks de recurso que nenhum material
 * vivo liga — transmissão/iridescência/clearcoat (só
 * MeshPhysicalMaterial, já barrado pela guarda), envmap (sem
 * envMap/scene.environment/PMREM; o loader GLB recusa textura),
 * mapas além do `map` das placas (ao/light/emissive/bump/normal/
 * displacement/roughness/metalness/specular), alphaHash, batching,
 * skinning, morph targets (loader recusa skin/morph), log depth e
 * dithering. Cada um desses chunks é inteiro guardado pelo
 * `#ifdef` do recurso (conferido no three instalado), então com o
 * recurso desligado o driver já recebia o chunk vazio depois do
 * pré-processador — esvaziar na saída não muda shader compilado
 * nenhum. Ficam de fora os chunks com linha viva fora da guarda
 * (roughnessmap/metalnessmap/specularmap_fragment declaram o fator
 * usado depois; só os *_pars saem) e os de clipping/alphaMap, que
 * o bake do laboratório copia do material de origem
 * (pilgrimage/bake/depth.ts) — guarda por palavra abortaria no
 * código atual e a cópia pode passar a carregar valor um dia.
 * A guarda nova aborta se o recurso aparecer em src/**.
 *
 * Terceira leva (Agente 1): os mesmos recursos mortos também
 * moram em blocos guardados dentro dos chunks vivos — o shader
 * physical do MeshStandardMaterial carrega clearcoat/sheen/
 * iridescência/transmissão/anisotropia/IOR inteiros atrás de
 * `#ifdef`, os chunks de luz carregam spot/rect-area/light-probe
 * e sombra de point/spot (só a direcional projeta sombra; point
 * é lamparina sem castShadow) e os de UV carregam um bloco por
 * mapa que ninguém liga. Com o define nunca emitido, o driver já
 * recebia esses blocos vazios depois do pré-processador; tirar o
 * bloco da string na saída não muda shader compilado nenhum.
 * A régua é conservadora: só cai bloco cuja condição é
 * comprovadamente falsa — `#ifdef` de define morto, ou `#if`
 * sem `||` com termo morto (conjunção), ou contagem de luz
 * spot/rect/sombra-de-point sempre zero. Condição com `||` fica
 * (worldpos_vertex vive por USE_SHADOWMAP), `#else` de bloco
 * morto vira o ramo vivo sem diretiva e `#elif` depois de ramo
 * morto vira `#if`. A guarda aborta se spot/rect-area/light-probe
 * ou o recurso aparecer em src/**.
 */
const UNUSED_SHADER_CHUNKS = [
  "gradientmap_pars_fragment", "lights_toon_fragment",
  "lights_toon_pars_fragment", "lights_phong_fragment",
  "lights_phong_pars_fragment", "map_particle_fragment",
  "map_particle_pars_fragment", "shadowmask_pars_fragment",
  "background_vert", "background_frag", "backgroundCube_vert",
  "backgroundCube_frag", "cube_vert", "cube_frag",
  "distanceRGBA_vert", "distanceRGBA_frag", "equirect_vert",
  "equirect_frag", "linedashed_vert", "linedashed_frag",
  "meshmatcap_vert", "meshmatcap_frag", "meshnormal_vert",
  "meshnormal_frag", "meshphong_vert", "meshphong_frag",
  "meshtoon_vert", "meshtoon_frag", "points_vert", "points_frag",
  "shadow_vert", "shadow_frag", "sprite_vert", "sprite_frag",
  // Recurso nunca ligado (segunda leva, ver comentário acima):
  "transmission_pars_fragment", "transmission_fragment",
  "iridescence_fragment", "iridescence_pars_fragment",
  "clearcoat_pars_fragment", "clearcoat_normal_fragment_begin",
  "clearcoat_normal_fragment_maps", "cube_uv_reflection_fragment",
  "envmap_common_pars_fragment", "envmap_pars_fragment",
  "envmap_pars_vertex", "envmap_vertex", "envmap_fragment",
  "envmap_physical_pars_fragment", "lights_fragment_maps",
  "alphahash_pars_fragment", "alphahash_fragment",
  "batching_pars_vertex", "batching_vertex",
  "bumpmap_pars_fragment", "normalmap_pars_fragment",
  "normal_fragment_maps", "aomap_fragment", "aomap_pars_fragment",
  "lightmap_pars_fragment", "emissivemap_fragment",
  "emissivemap_pars_fragment", "displacementmap_pars_vertex",
  "displacementmap_vertex", "roughnessmap_pars_fragment",
  "metalnessmap_pars_fragment", "specularmap_pars_fragment",
  "morphtarget_pars_vertex", "morphtarget_vertex",
  "morphnormal_vertex", "morphcolor_vertex", "morphinstance_vertex",
  "skinning_pars_vertex", "skinning_vertex", "skinnormal_vertex",
  "skinbase_vertex", "logdepthbuf_pars_fragment",
  "logdepthbuf_fragment", "logdepthbuf_pars_vertex",
  "logdepthbuf_vertex", "dithering_pars_fragment",
  "dithering_fragment",
]
// Exceção `texture.anisotropy` (Agente 1): anisotropia de TEXTURA
// (atlas das placas, EnclosureSigns) é amostragem, não o recurso
// físico de material dado como morto — as guardas abaixo e as de
// leanProgramParameters/leanSetProgramResidue só perdoam essa
// forma exata; `material.anisotropy`, prop JSX ou opção de
// construtor seguem abortando a build. Pela mesma razão
// `anisotropy`/`getMaxAnisotropy` saíram de THREE_INTERNAL_FIELDS:
// nome lido pelo src não pode ser renomeado só no three.
const UNUSED_SHADER_GUARD =
  /\b(MeshPhongMaterial|MeshToonMaterial|MeshMatcapMaterial|MeshNormalMaterial|MeshPhysicalMaterial|MeshDistanceMaterial|PointsMaterial|LineDashedMaterial|SpriteMaterial|ShadowMaterial|meshPhongMaterial|meshToonMaterial|meshMatcapMaterial|meshNormalMaterial|meshPhysicalMaterial|meshDistanceMaterial|pointsMaterial|lineDashedMaterial|spriteMaterial|shadowMaterial|CubeTexture|EquirectangularReflectionMapping|EquirectangularRefractionMapping|CubeReflectionMapping|CubeRefractionMapping|backgroundBlurriness|backgroundIntensity|backgroundRotation|envMap|envMapIntensity|environmentIntensity|PMREMGenerator|lightMap|aoMap|emissiveMap|bumpMap|normalMap|displacementMap|roughnessMap|metalnessMap|specularMap|alphaHash|BatchedMesh|SkinnedMesh|Skeleton|skinIndex|skinWeight|morphTargetInfluences|logarithmicDepthBuffer|dithering|SpotLight|spotLight|RectAreaLight|rectAreaLight|LightProbe|lightProbe|alphaToCoverage|FogExp2|VideoTexture|reversedDepthBuffer|specularColorMap|specularIntensityMap)\b|scene\.environment\b|(?<!texture\.)\b(transmission|iridescence|clearcoat|anisotropy|sheen|specularIntensity|specularColor|dispersion|ior)\s*[=:]|morphAttributes\s*\.\s*position\s*=|<sprite[\s>]|pointLight[^>]{0,300}castShadow/
// Defines que o three nunca emite p/ os materiais/luzes do jogo
// (terceira leva, ver comentário acima): bloco guardado por um
// deles já chegava vazio ao driver.
const DEAD_SHADER_DEFINES = new Set([
  "USE_CLEARCOAT", "USE_CLEARCOATMAP", "USE_CLEARCOAT_NORMALMAP",
  "USE_CLEARCOAT_ROUGHNESSMAP", "USE_IRIDESCENCE",
  "USE_IRIDESCENCEMAP", "USE_IRIDESCENCE_THICKNESSMAP", "USE_SHEEN",
  "USE_SHEEN_COLORMAP", "USE_SHEEN_ROUGHNESSMAP", "USE_TRANSMISSION",
  "USE_TRANSMISSIONMAP", "USE_THICKNESSMAP", "USE_ANISOTROPY",
  "USE_ANISOTROPYMAP", "USE_SPECULAR_COLORMAP",
  "USE_SPECULAR_INTENSITYMAP", "USE_DISPERSION", "IOR",
  "USE_LIGHT_PROBES", "USE_ENVMAP", "ENVMAP_TYPE_CUBE",
  "ENVMAP_TYPE_CUBE_UV", "ENVMAP_MODE_REFLECTION",
  "ENVMAP_BLENDING_MULTIPLY", "ENV_WORLDPOS", "USE_LIGHTMAP",
  "USE_AOMAP", "USE_BUMPMAP", "USE_NORMALMAP",
  "USE_NORMALMAP_TANGENTSPACE", "USE_NORMALMAP_OBJECTSPACE",
  "USE_EMISSIVEMAP", "USE_ROUGHNESSMAP", "USE_METALNESSMAP",
  "USE_SPECULARMAP", "USE_DISPLACEMENTMAP", "USE_BATCHING",
  "USE_BATCHING_COLOR", "USE_ALPHAHASH", "ALPHA_TO_COVERAGE",
  "FOG_EXP2", "DECODE_VIDEO_TEXTURE", "DECODE_VIDEO_TEXTURE_EMISSIVE",
  "USE_REVERSED_DEPTH_BUFFER", "USE_TANGENT", "USE_SKINNING",
  "USE_MORPHTARGETS", "USE_MORPHNORMALS", "USE_MORPHCOLORS",
  "USE_INSTANCING_MORPH", "USE_LOGARITHMIC_DEPTH_BUFFER",
  "USE_GRADIENTMAP", "USE_MATCAP", "USE_POINTS_UV",
  "USE_SIZEATTENUATION", "PHYSICAL", "DITHERING",
])
const DEAD_LIGHT_COUNT =
  /\bNUM_(?:SPOT_LIGHTS|RECT_AREA_LIGHTS|POINT_LIGHT_SHADOWS|SPOT_LIGHT_SHADOWS(?:_WITH_MAPS)?|SPOT_LIGHT_MAPS|SPOT_LIGHT_COORDS)\b/
function deadShaderCondition(directive: string): boolean {
  const ifdef = directive.match(/^#ifdef (\w+)$/)
  if (ifdef) return DEAD_SHADER_DEFINES.has(ifdef[1])
  if (!directive.startsWith("#if") || directive.includes("||")) {
    return false
  }
  if (DEAD_LIGHT_COUNT.test(directive)) return true
  const definedRe = /defined ?\( ?(\w+) ?\)/g
  let m: RegExpExecArray | null
  while ((m = definedRe.exec(directive))) {
    if (DEAD_SHADER_DEFINES.has(m[1])) return true
  }
  return false
}
// Tira os blocos mortos de uma string GLSL (linhas já separadas).
// Ramo vivo de #else/#elif depois de ramo morto perde a diretiva;
// condição com || nunca é dada como morta.
function stripDeadShaderBlocks(body: string): [string, number] {
  const out: string[] = []
  let stripped = 0
  type Frame = {
    keep: boolean
    chainDead: boolean
    alwaysTaken: boolean
    emitted: boolean
  }
  const stack: Frame[] = []
  const parentKeep = () => stack.every((f) => f.keep)
  for (const line of body.split("\\n")) {
    const directive = line.replace(/^(?:\\t| )*/, "")
    const head = directive.match(/^#(ifdef|ifndef|if|elif|else|endif)\b/)
    if (!head) {
      if (parentKeep()) out.push(line)
      continue
    }
    const kind = head[1]
    if (kind === "ifdef" || kind === "if" || kind === "ifndef") {
      const parent = parentKeep()
      const ifndefDead =
        kind === "ifndef"
        && DEAD_SHADER_DEFINES.has(directive.slice(8).trim())
      if (kind !== "ifndef" && deadShaderCondition(directive)) {
        stripped++
        stack.push({
          keep: false, chainDead: true, alwaysTaken: false,
          emitted: false,
        })
      } else if (ifndefDead) {
        stripped++
        stack.push({
          keep: true, chainDead: false, alwaysTaken: true,
          emitted: false,
        })
      } else {
        if (parent) out.push(line)
        stack.push({
          keep: true, chainDead: false, alwaysTaken: false,
          emitted: parent,
        })
      }
      continue
    }
    const frame = stack[stack.length - 1]
    if (!frame) {
      throw new Error(
        "arca-drop-unused-shader-chunks: diretiva GLSL sem bloco",
      )
    }
    const parent = stack.slice(0, -1).every((f) => f.keep)
    if (kind === "elif") {
      if (frame.alwaysTaken) {
        frame.keep = false
      } else if (frame.chainDead) {
        if (deadShaderCondition(`#if${directive.slice(5)}`)) {
          stripped++
          frame.keep = false
        } else {
          if (parent) out.push(line.replace("#elif", "#if"))
          frame.keep = true
          frame.chainDead = false
          frame.emitted = parent
        }
      } else {
        if (parent) out.push(line)
        frame.keep = true
      }
    } else if (kind === "else") {
      if (frame.alwaysTaken) {
        frame.keep = false
      } else if (frame.chainDead) {
        frame.keep = true
        frame.chainDead = false
        frame.alwaysTaken = true
      } else {
        if (parent) out.push(line)
        frame.keep = true
      }
    } else {
      // endif
      stack.pop()
      if (frame.emitted && parent) out.push(line)
    }
  }
  if (stack.length) {
    throw new Error(
      "arca-drop-unused-shader-chunks: bloco GLSL sem #endif",
    )
  }
  return [out.join("\\n"), stripped]
}
let unusedShaderGuardDone = false
function dropUnusedShaderChunks(): Plugin {
  return {
    name: "arca-drop-unused-shader-chunks",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!unusedShaderGuardDone) {
        unusedShaderGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(UNUSED_SHADER_GUARD)
          if (hit) {
            throw new Error(
              `arca-drop-unused-shader-chunks: "${hit[0]}" em src/${name} usa shader dado como morto — revisar a lista`,
            )
          }
        }
      }
      const block = code.match(/const ShaderChunk = \{([\s\S]*?)\n\};/)
      if (!block) {
        throw new Error(
          "arca-drop-unused-shader-chunks: bloco ShaderChunk não reconhecido",
        )
      }
      let dropped = 0
      const dropRe = new RegExp(
        `^\\t(${UNUSED_SHADER_CHUNKS.join("|")}): [\\w$]+(,?)$`,
        "gm",
      )
      const emptied = block[1].replace(
        dropRe,
        (_whole, name: string, comma: string) => {
          dropped++
          return `\t${name}: ""${comma}`
        },
      )
      if (dropped !== UNUSED_SHADER_CHUNKS.length) {
        throw new Error(
          `arca-drop-unused-shader-chunks: ${dropped}/${UNUSED_SHADER_CHUNKS.length} chunks esvaziados`,
        )
      }
      // Terceira leva: blocos guardados mortos dentro das strings
      // GLSL (só literais com diretiva; o resto do módulo não muda).
      let strippedBlocks = 0
      const stripped = code
        .replace(block[1], emptied)
        .replace(/"([^"\\\n]|\\.)*"/g, (literal) => {
          if (!/#(?:ifdef|ifndef|if[ (])/.test(literal)) return literal
          const [body, count] = stripDeadShaderBlocks(
            literal.slice(1, -1),
          )
          strippedBlocks += count
          return `"${body}"`
        })
      if (strippedBlocks < 100) {
        throw new Error(
          `arca-drop-unused-shader-chunks: só ${strippedBlocks} blocos mortos cortados — revisar a régua`,
        )
      }
      return { code: stripped, map: null }
    },
  }
}

/**
 * WebXR fora da saída (Agente 1, enxugamento compensatório): o
 * jogo é desktop/Steam e vitrine web, sem VR/AR — nada em src/**
 * lê `renderer.xr`, pede sessão ou usa controlador XR (guarda
 * abaixo aborta a build se isso mudar). Mesmo assim o
 * WebGLRenderer instancia o WebXRManager inteiro (~1.080 linhas:
 * sessão, controladores, depth sensing, câmera XR), o que retém
 * também WebXRDepthSensing/WebXRController/ArrayCamera no
 * three-vendor. O substituto mantém só a superfície que o
 * próprio renderer e o R3F leem sem sessão: `enabled`/
 * `isPresenting` falsos (os ramos XR do render/setSize nunca
 * entram), `cameraAutoUpdate`, eventos (sessionstart/end nunca
 * disparam), `setAnimationLoop`/`dispose` inertes (o loop normal
 * é o WebGLAnimation do renderer) e as consultas que o fundo e
 * o render fazem fora de sessão (`getEnvironmentBlendMode`
 * undefined, `hasDepthSensing` falso — mesmos retornos do
 * manager real sem sessão). Fonte/dev/testes legíveis; nenhum
 * conteúdo do jogo cortado.
 */
let leanXrGuardDone = false
function leanWebXRManager(): Plugin {
  return {
    name: "arca-lean-webxr-manager",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanXrGuardDone) {
        leanXrGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\bWebXR\b|XRSession|navigator\.xr|\.xr\b|getController(?:Grip)?\b|setSession\b/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-webxr-manager: "${hit[0]}" em src/${name} usa XR — revisar o stub`,
            )
          }
        }
      }
      const start = code.indexOf(
        "class WebXRManager extends EventDispatcher {",
      )
      const endMarker = "\n}\n\nconst _e1 ="
      const end = start < 0 ? -1 : code.indexOf(endMarker, start)
      if (start < 0 || end < 0) {
        throw new Error(
          "arca-lean-webxr-manager: WebXRManager não reconhecido — revisar a régua",
        )
      }
      const stub = [
        "class WebXRManager extends EventDispatcher {",
        "constructor() {",
        "super();",
        "this.cameraAutoUpdate = true;",
        "this.enabled = false;",
        "this.isPresenting = false;",
        "}",
        "getSession() { return null; }",
        "getEnvironmentBlendMode() {}",
        "hasDepthSensing() { return false; }",
        "getDepthSensingMesh() { return null; }",
        "getCamera() { return null; }",
        "updateCamera() {}",
        "setAnimationLoop() {}",
        "dispose() {}",
        "}",
      ].join("\n")
      return {
        code: code.slice(0, start) + stub + code.slice(end + 2),
        map: null,
      }
    },
  }
}

/**
 * Mapa de ambiente fora da saída (Agente 1, enxugamento
 * compensatório): nenhuma cena liga `envMap`, `scene.environment`
 * ou fundo de textura cube/equirect — o fundo é cor/fog e o
 * loader GLB próprio recusa textura (guarda abaixo aborta a
 * build se isso mudar). Mesmo assim o WebGLRenderer instancia
 * WebGLCubeMaps/WebGLCubeUVMaps, e o segundo retém o
 * PMREMGenerator inteiro (~550 linhas + shaders de blur) só p/
 * converter equirect/cube em CubeUV quando um mapa desses
 * aparece. Sem mapa, o `get` dos dois já é identidade
 * (`return texture`, inclusive null/undefined) — o substituto
 * mantém exatamente esse retorno e o `dispose` inerte que o
 * renderer chama, e o PMREM sem referência sai no tree-shaking.
 * Fonte/dev/testes legíveis; nenhum conteúdo do jogo cortado.
 */
let leanEnvGuardDone = false
function leanEnvMaps(): Plugin {
  return {
    name: "arca-lean-env-maps",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanEnvGuardDone) {
        leanEnvGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\benvMap\b|PMREM|CubeTexture|Equirectangular|CubeUV|CubeReflection|CubeRefraction|CubeCamera|WebGLCubeRenderTarget|backgroundBlurriness|environmentIntensity|scene\.environment|attach=["']environment["']|<Environment[\s>]/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-env-maps: "${hit[0]}" em src/${name} usa mapa de ambiente — revisar o stub`,
            )
          }
        }
      }
      let out = code
      for (const [startMarker, endMarker] of [
        ["function WebGLCubeMaps( renderer ) {", "\nconst LOD_MIN = 4;"],
        ["function WebGLCubeUVMaps( renderer ) {", "\nfunction WebGLExtensions( gl ) {"],
      ] as const) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-env-maps: ${startMarker} não reconhecido — revisar a régua`,
          )
        }
        const name = startMarker.slice("function ".length, startMarker.indexOf("("))
        const stub = [
          `function ${name}() {`,
          "return { get: ( texture ) => texture, dispose: () => {} };",
          "}",
          "",
        ].join("\n")
        out = out.slice(0, start) + stub + out.slice(end + 1)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Subsistemas mortos do renderer fora da saída (Agente 1,
 * enxugamento compensatório): três peças que o WebGLRenderer
 * instancia sempre, mas que nenhum caminho do jogo alcança —
 * (1) WebGLBackground de textura/cubo: o fundo é só cor
 * (`<color attach="background">` no laboratório) ou nulo (cena da
 * arca, céu é malha própria); os meshes de plano/caixa do fundo
 * de textura nunca nascem, e os shaders background/backgroundCube
 * já saem vazios pelo dropUnusedShaderChunks. O substituto mantém
 * exatamente o ramo cor/nulo do original (clear color/alpha,
 * forceClear na cor, blend XR) e addToRenderList/dispose inertes.
 * (2) WebGLMorphtargets: nenhum morph target existe — o loader GLB
 * próprio recusa `targets`, as geometrias procedurais não criam
 * morphAttributes e o merge só copia o que já existir (nada); o
 * renderer só chama update com morphAttributes presente.
 * (3) WebGLUniformsGroups (UBO): nenhum ShaderMaterial do jogo
 * declara uniformsGroups (lista vazia por padrão no three), então
 * update/bind nunca são chamados; só o dispose do renderer.
 * Guarda fail-closed aborta a build se fundo de textura, morph ou
 * UBO aparecer em src/**. Fonte/dev/testes legíveis; nenhum
 * conteúdo cortado.
 */
/**
 * Clipping fora da saída (Agente 1, enxugamento
 * compensatório): nenhum plano de corte existe — o renderer
 * da cena nasce com `clippingPlanes = []` e
 * `localClippingEnabled = false`, e o bake do laboratório
 * liga `localClippingEnabled = true` mas nenhum material
 * recebe planos (o único `clippingPlanes` em src/** é a
 * cópia `source.clippingPlanes` do material de profundidade
 * do bake, sempre o `null` padrão; guarda abaixo aborta a
 * build se plano, `clipShadows` ou `clipIntersection`
 * próprio aparecer). Sem planos, o WebGLClipping inteiro
 * (~165 linhas: projeção de planos p/ espaço de vista,
 * estado global/local, uniform) só fazia zerar
 * numPlanes/numIntersection e manter `uniform.value = null`
 * — o substituto mantém exatamente isso, inclusive o
 * `init` que devolve true no frame seguinte ao desligar
 * (régua do original), p/ beginShadows/setGlobalState/
 * setState inertes serem o mesmo caminho vivo. Fonte/dev/
 * testes legíveis; nenhum conteúdo cortado.
 */
let leanClipGuardDone = false
function leanClipping(): Plugin {
  return {
    name: "arca-lean-clipping",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanClipGuardDone) {
        leanClipGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /clippingPlanes\s*[:=](?!\s*source\.clippingPlanes\b)|clipIntersection\s*[:=](?!\s*source\.clipIntersection\b)|\bclipShadows\b|\.clippingPlanes\s*\.\s*(?:push|splice|unshift)\b/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-clipping: "${hit[0]}" em src/${name} usa plano de corte — revisar o stub`,
            )
          }
        }
      }
      const startMarker = "function WebGLClipping( properties ) {"
      const endMarker = "\nfunction WebGLCubeMaps( renderer ) {"
      const start = code.indexOf(startMarker)
      const end = start < 0 ? -1 : code.indexOf(endMarker, start)
      if (start < 0 || end < 0) {
        throw new Error(
          "arca-lean-clipping: WebGLClipping não reconhecido — revisar a régua",
        )
      }
      const stub = [
        "function WebGLClipping() {",
        "let wasEnabled = false;",
        "this.uniform = { value: null, needsUpdate: false };",
        "this.numPlanes = 0;",
        "this.numIntersection = 0;",
        "this.init = function ( planes, enableLocalClipping ) {",
        "const enabled = planes.length !== 0 || enableLocalClipping || wasEnabled;",
        "wasEnabled = planes.length !== 0 || enableLocalClipping;",
        "return enabled;",
        "};",
        "this.beginShadows = function () {};",
        "this.endShadows = function () {};",
        "this.setGlobalState = function () {};",
        "this.setState = function () {};",
        "}",
        "",
      ].join("\n")
      return {
        code: code.slice(0, start) + stub + code.slice(end + 1),
        map: null,
      }
    },
  }
}

let leanSubGuardDone = false
function leanRendererSubsystems(): Plugin {
  return {
    name: "arca-lean-renderer-subsystems",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanSubGuardDone) {
        leanSubGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\bUniformsGroup\b|\buniformsGroups\s*[.=]|\bmorphTargetInfluences\b|\bmorphAttributes\s*\.\s*(?:position|normal|color)\s*=|backgroundBlurriness|backgroundIntensity|backgroundRotation|scene\.background\s*=/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-renderer-subsystems: "${hit[0]}" em src/${name} usa subsistema dado como morto — revisar o stub`,
            )
          }
          for (const line of text.split("\n")) {
            if (
              /attach=["']background["']/.test(line)
              && !/<color\b/.test(line)
            ) {
              throw new Error(
                `arca-lean-renderer-subsystems: fundo que não é cor em src/${name} — revisar o stub`,
              )
            }
          }
        }
      }
      let out = code
      const stubs: Array<[string, string, string]> = [
        [
          "function WebGLBackground( renderer, cubemaps, cubeuvmaps, state, objects, alpha, premultipliedAlpha ) {",
          "\nfunction WebGLBindingStates( gl, attributes ) {",
          [
            "function WebGLBackground( renderer, cubemaps, cubeuvmaps, state, objects, alpha, premultipliedAlpha ) {",
            "const clearColor = new Color( 0x000000 );",
            "let clearAlpha = alpha === true ? 0 : 1;",
            "function setClear( color, alpha ) {",
            "color.getRGB( _rgb, getUnlitUniformColorSpace( renderer ) );",
            "state.buffers.color.setClear( _rgb.r, _rgb.g, _rgb.b, alpha, premultipliedAlpha );",
            "}",
            "return {",
            "getClearColor: () => clearColor,",
            "setClearColor: ( color, alpha = 1 ) => {",
            "clearColor.set( color ); clearAlpha = alpha;",
            "setClear( clearColor, clearAlpha );",
            "},",
            "getClearAlpha: () => clearAlpha,",
            "setClearAlpha: ( alpha ) => {",
            "clearAlpha = alpha; setClear( clearColor, clearAlpha );",
            "},",
            "render: ( scene ) => {",
            "let forceClear = false;",
            "const background = scene.isScene === true ? scene.background : null;",
            "if ( background === null ) setClear( clearColor, clearAlpha );",
            "else if ( background && background.isColor ) {",
            "setClear( background, 1 ); forceClear = true;",
            "}",
            "const blend = renderer.xr.getEnvironmentBlendMode();",
            "if ( blend === 'additive' ) state.buffers.color.setClear( 0, 0, 0, 1, premultipliedAlpha );",
            "else if ( blend === 'alpha-blend' ) state.buffers.color.setClear( 0, 0, 0, 0, premultipliedAlpha );",
            "if ( renderer.autoClear || forceClear ) {",
            "state.buffers.depth.setTest( true );",
            "state.buffers.depth.setMask( true );",
            "state.buffers.color.setMask( true );",
            "renderer.clear( renderer.autoClearColor, renderer.autoClearDepth, renderer.autoClearStencil );",
            "}",
            "},",
            "addToRenderList: () => {},",
            "dispose: () => {}",
            "};",
            "}",
            "",
          ].join("\n"),
        ],
        [
          "function WebGLMorphtargets( gl, capabilities, textures ) {",
          "\nfunction WebGLObjects( gl, geometries, attributes, info ) {",
          "function WebGLMorphtargets() { return { update: () => {} }; }\n",
        ],
        [
          "function WebGLUniformsGroups( gl, info, capabilities, state ) {",
          "\n/**\n * This renderer uses WebGL 2 to display scenes.",
          "function WebGLUniformsGroups() {\nreturn { bind: () => {}, update: () => {}, dispose: () => {} };\n}\n",
        ],
      ]
      for (const [startMarker, endMarker, stub] of stubs) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-renderer-subsystems: ${startMarker} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end + 1)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Formatos de textura mortos fora da saída (Agente 1,
 * enxugamento compensatório): toda textura/render target vivo
 * é RGBA + UnsignedByte (CanvasTexture das placas, TextureLoader
 * do laboratório, render targets de sombra/bake) ou depth
 * (emptyShadowTexture DepthFormat/UnsignedIntType) — ninguém em
 * src/** cria textura comprimida/Data, nem muda format/type/
 * internalFormat (guarda abaixo aborta a build se isso mudar).
 * Mas o WebGLUtils.convert embarcava a tabela inteira de
 * formatos comprimidos (S3TC/PVRTC/ETC/ASTC/BPTC/RGTC) e de
 * tipos/formatos mortos, e o getInternalFormat os ramos
 * RED/RG/integer/RGB/float/half/packed + EXT_color_buffer_float.
 * Os substitutos fazem as mesmas chamadas p/ o caminho vivo
 * (RGBA8/SRGB8_ALPHA8 pela transferência, depth/depth-stencil,
 * fallback gl[p] e aviso de internalFormat inexistente
 * intactos). Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanTexFmtGuardDone = false
function leanTextureFormats(): Plugin {
  return {
    name: "arca-lean-texture-formats",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanTexFmtGuardDone) {
        leanTexFmtGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\b(CompressedTexture|DataTexture|Data3DTexture|DataArrayTexture|FramebufferTexture|VideoTexture|CubeTexture|RedFormat|RedIntegerFormat|RGFormat|RGIntegerFormat|RGBFormat|RGBIntegerFormat|RGBAIntegerFormat|AlphaFormat|LuminanceFormat|FloatType|HalfFloatType|ByteType|ShortType|UnsignedShortType|IntType|UnsignedShort4444Type|UnsignedShort5551Type|UnsignedInt5999Type|UnsignedInt101111Type|internalFormat)\b|_S3TC_|_PVRTC_|_ETC1_|_ETC2_|_ASTC_|_BPTC_|_RGTC|format\s*=\s*\{|\.format\s*=/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-texture-formats: "${hit[0]}" em src/${name} usa formato dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cuts: Array<[string, string, string]> = [
        [
          "\tfunction getInternalFormat(",
          "\n\tfunction getInternalDepthFormat(",
          [
            "\tfunction getInternalFormat( internalFormatName, glFormat, glType, colorSpace, forceLinearTransfer = false ) {",
            "",
            "\t\tif ( internalFormatName !== null ) {",
            "",
            "\t\t\tif ( _gl[ internalFormatName ] !== undefined ) return _gl[ internalFormatName ];",
            "",
            "\t\t\tconsole.warn( 'THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format \\'' + internalFormatName + '\\'' );",
            "",
            "\t\t}",
            "",
            "\t\tif ( glFormat === _gl.RGBA && glType === _gl.UNSIGNED_BYTE ) {",
            "",
            "\t\t\tconst transfer = forceLinearTransfer ? LinearTransfer : ColorManagement.getTransfer( colorSpace );",
            "",
            "\t\t\treturn ( transfer === SRGBTransfer ) ? _gl.SRGB8_ALPHA8 : _gl.RGBA8;",
            "",
            "\t\t}",
            "",
            "\t\treturn glFormat;",
            "",
            "\t}",
            "",
          ].join("\n"),
        ],
        [
          "\tfunction convert( p, colorSpace = NoColorSpace ) {",
          "\n\treturn { convert: convert };",
          [
            "\tfunction convert( p ) {",
            "",
            "\t\tif ( p === UnsignedByteType ) return gl.UNSIGNED_BYTE;",
            "\t\tif ( p === UnsignedIntType ) return gl.UNSIGNED_INT;",
            "\t\tif ( p === UnsignedInt248Type ) return gl.UNSIGNED_INT_24_8;",
            "\t\tif ( p === RGBAFormat ) return gl.RGBA;",
            "\t\tif ( p === DepthFormat ) return gl.DEPTH_COMPONENT;",
            "\t\tif ( p === DepthStencilFormat ) return gl.DEPTH_STENCIL;",
            "",
            "\t\treturn ( gl[ p ] !== undefined ) ? gl[ p ] : null;",
            "",
            "\t}",
            "",
          ].join("\n"),
        ],
      ]
      for (const [startMarker, endMarker, stub] of cuts) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-texture-formats: ${startMarker.trim()} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end)
      }
      if (/COMPRESSED_/.test(out)) {
        throw new Error(
          "arca-lean-texture-formats: resíduo de formato comprimido — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Uploads de textura mortos fora da saída (Agente 1,
 * enxugamento compensatório): a única textura de imagem do jogo
 * é o CanvasTexture 2D das placas dos recintos (e o TextureLoader
 * 2D do laboratório); o resto é render target/depth texture de
 * sombra, que ficam. Nenhum caminho cria textura comprimida
 * (KTX/ASTC/ETC), Data/DataArray/Data3D, framebuffer, vídeo,
 * externa ou cubo — o loader GLB próprio recusa textura e os
 * mapas de ambiente já saíram pelo leanEnvMaps — mas o
 * WebGLTextures embarcava os ramos de upload de todos eles
 * (~640 linhas: compressed 2D/array com layerUpdates, array/3D,
 * framebuffer, cubo inteiro e o update de vídeo). Os substitutos
 * mantêm o bind de array/3D/cubo (placeholder vazio de uniform
 * continua ligando na unidade certa, sem upload) e o ramo 2D
 * regular + depth intactos. Guarda fail-closed aborta a build
 * se qualquer tipo morto ou sampler cube/3D/array aparecer em
 * src/**. Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanTexGuardDone = false
function leanTextureUploads(): Plugin {
  return {
    name: "arca-lean-texture-uploads",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanTexGuardDone) {
        leanTexGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\bCompressedTexture\b|\bDataTexture\b|\bData3DTexture\b|\bDataArrayTexture\b|\bFramebufferTexture\b|\bVideoTexture\b|\bExternalTexture\b|\bCubeTexture\b|samplerCube|sampler3D|sampler2DArray|isampler|usampler|\blayerUpdates\b|WebGLCubeRenderTarget/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-texture-uploads: "${hit[0]}" em src/${name} usa upload dado como morto — revisar o stub`,
            )
          }
        }
      }
      let out = code
      const cuts: Array<[string, string, string]> = [
        [
          "\tfunction setTexture2DArray( texture, slot ) {",
          "\n\tconst wrappingToGL = {",
          [
            "\tfunction setTexture2DArray( texture, slot ) {",
            "\t\tstate.bindTexture( _gl.TEXTURE_2D_ARRAY, properties.get( texture ).__webglTexture, _gl.TEXTURE0 + slot );",
            "\t}",
            "",
            "\tfunction setTexture3D( texture, slot ) {",
            "\t\tstate.bindTexture( _gl.TEXTURE_3D, properties.get( texture ).__webglTexture, _gl.TEXTURE0 + slot );",
            "\t}",
            "",
            "\tfunction setTextureCube( texture, slot ) {",
            "\t\tstate.bindTexture( _gl.TEXTURE_CUBE_MAP, properties.get( texture ).__webglTexture, _gl.TEXTURE0 + slot );",
            "\t}",
            "",
          ].join("\n"),
        ],
        [
          "\t\t\t} else if ( texture.isDataTexture ) {",
          "\t\t\t} else {\n\n\t\t\t\t// regular Texture",
          "\t\t\t} else {\n\n\t\t\t\t// regular Texture",
        ],
        [
          // Agente 1: o fim do corte é o comentário de render
          // targets — o marcador antigo (Depth Texture) ficava
          // depois de setupFrameBufferTexture/
          // setupRenderBufferStorage e apagava as duas funções
          // com as chamadas vivas no setupRenderTarget
          // (sombra/bake quebrariam na build de produção).
          "\tfunction uploadCubeTexture( textureProperties, texture, slot ) {",
          "\n\t// Render targets\n",
          "",
        ],
        [
          "\tfunction updateVideoTexture( texture ) {",
          "\n\tfunction verifyColorSpace",
          "",
        ],
      ]
      for (const [startMarker, endMarker, stub] of cuts) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-texture-uploads: ${startMarker.trim()} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end)
      }
      const videoCall = "\t\tif ( texture.isVideoTexture ) updateVideoTexture( texture );\n"
      if (!out.includes(videoCall)) {
        throw new Error(
          "arca-lean-texture-uploads: chamada de updateVideoTexture não reconhecida — revisar a régua",
        )
      }
      out = out.replace(videoCall, "")
      return { code: out, map: null }
    },
  }
}

/**
 * Luzes e sombra mortas fora da saída (Agente 1, enxugamento
 * compensatório): cena e laboratório só criam ambient, hemisphere,
 * directional (única que projeta sombra) e point sem castShadow
 * (lamparina do interior/vigília), e o Canvas só liga sombra como
 * booleano — PCFSoft ou desligada. Mas o three-vendor embarcava
 * setup/setupView de spot/rect-area/light-probe, os caches de
 * uniform dessas luzes e da sombra de point, o LTC do rect-area e
 * o passe VSM inteiro (shaders de blur, materiais, triângulo
 * fullscreen, VSMPass, material de distância p/ sombra de point).
 * Os contadores/estado de spot/rect/probe/point-shadow ficam
 * (zerados, como já estavam em runtime) p/ os consumidores de
 * parâmetros não mudarem; só os ramos que nunca executam saem.
 * Guarda fail-closed aborta a build se spot/rect/probe, VSM/basic,
 * sombra em pointLight ou material de distância aparecer em
 * src/**. Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanLightsGuardDone = false
function leanLightsShadow(): Plugin {
  return {
    name: "arca-lean-lights-shadow",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanLightsGuardDone) {
        leanLightsGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\bSpotLight\b|\bspotLight\b|\bRectAreaLight\b|\brectAreaLight\b|\bLightProbe\b|\blightProbe\b|\bVSMShadowMap\b|\bBasicShadowMap\b|\bcustomDistanceMaterial\b|\bblurSamples\b|shadows\s*=\s*\{?\s*["'](?:basic|percentage|variance)["']|<pointLight\b[^>]*\bcastShadow\b|(?:pointLight|vigilLight)\w*(?:\.current)?\.castShadow/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-lights-shadow: "${hit[0]}" em src/${name} usa luz/sombra dada como morta — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cuts: Array<[string, string, string]> = [
        // UniformsCache: casos spot e rect-area.
        ["\t\t\t\tcase 'SpotLight':", "\t\t\t\tcase 'PointLight':", ""],
        [
          "\t\t\t\tcase 'RectAreaLight':",
          "\n\t\t\t}\n\n\t\t\tlights[ light.id ] = uniforms;",
          "",
        ],
        // ShadowUniformsCache: casos spot e point (só directional projeta).
        ["\t\t\t\tcase 'SpotLight':", "\n\t\t\t\t// TODO (abelnation)", ""],
        // WebGLLights.setup: probe, spot+rect e sombra de point.
        [
          "\t\t\t} else if ( light.isLightProbe ) {",
          "\t\t\t} else if ( light.isDirectionalLight ) {",
          "",
        ],
        [
          "\t\t\t} else if ( light.isSpotLight ) {",
          "\t\t\t} else if ( light.isPointLight ) {",
          "",
        ],
        [
          "\t\t\t\tuniforms.decay = light.decay;\n\n\t\t\t\tif ( light.castShadow ) {",
          "\t\t\t\tstate.point[ pointLength ] = uniforms;",
          "\t\t\t\tuniforms.decay = light.decay;\n\n",
        ],
        ["\n\t\tif ( rectAreaLength > 0 ) {", "\n\t\tstate.ambient[ 0 ] = r;", ""],
        // WebGLLights.setupView: spot+rect (o que restou dos dois).
        [
          "\t\t\t} else if ( light.isSpotLight ) {",
          "\t\t\t} else if ( light.isPointLight ) {",
          "",
        ],
        // WebGLShadowMap: shaders/materiais do blur VSM e o passe.
        ["const vertex = \"void main()", "\nfunction WebGLShadowMap(", ""],
        [
          "\tconst shadowMaterialVertical = new ShaderMaterial( {",
          "\n\tconst scope = this;",
          "",
        ],
        [
          "\n\t\t// check for shadow map type changes\n",
          "\n\t\t// render depth map\n",
          "",
        ],
        ["\n\t\t\t// do blur pass for VSM\n", "\n\t\t\tshadow.needsUpdate = false;", ""],
        ["\n\tfunction VSMPass( shadow, camera ) {", "\n\tfunction getDepthMaterial(", ""],
        [
          "\n\t\tif ( type === VSMShadowMap ) {",
          "\n\t\tresult.alphaMap = material.alphaMap;",
          "\n\t\tresult.side = ( material.shadowSide !== null ) ? material.shadowSide : shadowSide[ material.side ];\n",
        ],
        [
          "\n\t\tif ( light.isPointLight === true && result.isMeshDistanceMaterial === true ) {",
          "\n\t\treturn result;",
          "",
        ],
      ]
      for (const [startMarker, endMarker, stub] of cuts) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-lights-shadow: ${startMarker.trim()} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end)
      }
      const swaps: Array<[string, string]> = [
        [
          "\tconst vector3 = new Vector3();\n\tconst matrix4 = new Matrix4();\n\tconst matrix42 = new Matrix4();\n",
          "\tconst vector3 = new Vector3();\n",
        ],
        ["\t\t_distanceMaterial = new MeshDistanceMaterial(),\n", ""],
        ["\tthis.type = PCFShadowMap;\n\tlet _previousType = this.type;\n", "\tthis.type = PCFShadowMap;\n"],
        [
          "if ( shadow.map === null || toVSM === true || fromVSM === true ) {",
          "if ( shadow.map === null ) {",
        ],
        [
          "const pars = ( this.type !== VSMShadowMap ) ? { minFilter: NearestFilter, magFilter: NearestFilter } : {};",
          "const pars = { minFilter: NearestFilter, magFilter: NearestFilter };",
        ],
        ["\n\t\t_previousType = this.type;\n", "\n"],
        [
          "const customMaterial = ( light.isPointLight === true ) ? object.customDistanceMaterial : object.customDepthMaterial;",
          "const customMaterial = object.customDepthMaterial;",
        ],
        [
          "result = ( light.isPointLight === true ) ? _distanceMaterial : _depthMaterial;",
          "result = _depthMaterial;",
        ],
        [
          "( object.castShadow || ( object.receiveShadow && type === VSMShadowMap ) )",
          "object.castShadow",
        ],
      ]
      for (const [from, to] of swaps) {
        if (!out.includes(from)) {
          throw new Error(
            `arca-lean-lights-shadow: ${from.trim()} não reconhecido — revisar a régua`,
          )
        }
        out = out.replace(from, to)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Stencil e blending morto fora da saída (Agente 1, enxugamento
 * compensatório): nenhum material da cena/laboratório liga
 * stencilWrite (padrão false), alphaToCoverage ou
 * premultipliedAlpha, e os únicos modos de blending usados são
 * Normal (transparência), Additive (camadas de luz/ambiente) e
 * NoBlending (opaco, ramo interno do setMaterial) — mas o
 * WebGLState embarcava o StencilBuffer inteiro (~120 linhas), o
 * ramo stencil do setMaterial, as tabelas equationToGL/
 * factorToGL e os ramos premultiplied/subtractive/multiply/
 * custom do setBlending. Sem ninguém ligar STENCIL_TEST nem
 * mudar máscara/função/operação/clear, o estado GL inicial já é
 * exatamente o que o buffer real manteria (teste desligado,
 * máscara cheia, clear 0 — o clear() do renderer segue limpando
 * o bit de stencil com esses valores, e o reset() do estado
 * segue reafirmando máscara/função/operação/clear direto no GL);
 * o substituto mantém a superfície (buffers.stencil com os
 * mesmos métodos, inertes). O setBlending enxuto faz as mesmas
 * chamadas GL, na mesma ordem e com o mesmo rastreamento, p/
 * No/Normal/Additive sem premultipliedAlpha. Guarda fail-closed
 * aborta a build se stencil, alphaToCoverage,
 * premultipliedAlpha ou blending morto aparecer em src/**.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanStencilGuardDone = false
function leanStencilBlending(): Plugin {
  return {
    name: "arca-lean-stencil-blending",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanStencilGuardDone) {
        leanStencilGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          // Exceção `stencil: false` (Agente 1): atributo de
          // contexto DESLIGANDO o buffer (scene-canvas) é o oposto
          // de usar o recurso — o construtor do renderer segue
          // lendo parameters.stencil e o stub inerte + clear do
          // bit são no-op sem o buffer. Qualquer outra forma
          // (stencilWrite, stencil: true, …) segue abortando.
          const hit = readFileSync(new URL(name, srcDir), "utf8")
            .replace(/\bstencil:\s*false\b/g, "")
            .match(
              /\bstencil\w*|\balphaToCoverage\b|\bpremultipliedAlpha\b|\bSubtractiveBlending\b|\bMultiplyBlending\b|\bCustomBlending\b|\bblendEquation\w*|\bblendSrc\w*|\bblendDst\w*|\bblendColor\b|\bblendAlpha\b/,
            )
          if (hit) {
            throw new Error(
              `arca-lean-stencil-blending: "${hit[0]}" em src/${name} usa stencil/blending dado como morto — revisar o stub`,
            )
          }
        }
      }
      let out = code
      const cuts: Array<[string, string, string]> = [
        [
          "\tfunction StencilBuffer() {",
          "\n\t//\n\n\tconst colorBuffer",
          [
            "\tfunction StencilBuffer() {",
            "\t\treturn {",
            "\t\t\tsetTest: () => {},",
            "\t\t\tsetMask: () => {},",
            "\t\t\tsetFunc: () => {},",
            "\t\t\tsetOp: () => {},",
            "\t\t\tsetLocked: () => {},",
            "\t\t\tsetClear: () => {},",
            "\t\t\treset: () => {}",
            "\t\t};",
            "\t}",
            "",
          ].join("\n"),
        ],
        [
          "\tconst equationToGL = {",
          "\n\tfunction setMaterial( material, frontFaceCW ) {",
          [
            "\tfunction setBlending( blending ) {",
            "\t\tif ( blending === NoBlending ) {",
            "\t\t\tif ( currentBlendingEnabled === true ) {",
            "\t\t\t\tdisable( gl.BLEND );",
            "\t\t\t\tcurrentBlendingEnabled = false;",
            "\t\t\t}",
            "\t\t\treturn;",
            "\t\t}",
            "\t\tif ( currentBlendingEnabled === false ) {",
            "\t\t\tenable( gl.BLEND );",
            "\t\t\tcurrentBlendingEnabled = true;",
            "\t\t}",
            "\t\tif ( blending !== currentBlending ) {",
            "\t\t\tif ( currentBlendEquation !== AddEquation || currentBlendEquationAlpha !== AddEquation ) {",
            "\t\t\t\tgl.blendEquation( gl.FUNC_ADD );",
            "\t\t\t\tcurrentBlendEquation = AddEquation;",
            "\t\t\t\tcurrentBlendEquationAlpha = AddEquation;",
            "\t\t\t}",
            "\t\t\tif ( blending === NormalBlending ) {",
            "\t\t\t\tgl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA );",
            "\t\t\t} else if ( blending === AdditiveBlending ) {",
            "\t\t\t\tgl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE );",
            "\t\t\t} else {",
            "\t\t\t\tconsole.error( 'THREE.WebGLState: Invalid blending: ', blending );",
            "\t\t\t}",
            "\t\t\tcurrentBlendSrc = null;",
            "\t\t\tcurrentBlendDst = null;",
            "\t\t\tcurrentBlendSrcAlpha = null;",
            "\t\t\tcurrentBlendDstAlpha = null;",
            "\t\t\tcurrentBlendColor.set( 0, 0, 0 );",
            "\t\t\tcurrentBlendAlpha = 0;",
            "\t\t\tcurrentBlending = blending;",
            "\t\t}",
            "\t}",
            "",
          ].join("\n"),
        ],
      ]
      for (const [startMarker, endMarker, stub] of cuts) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-stencil-blending: ${startMarker.trim()} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end + 1)
      }
      const swaps: Array<[string, string]> = [
        [
          [
            "\t\t( material.blending === NormalBlending && material.transparent === false )",
            "\t\t\t? setBlending( NoBlending )",
            "\t\t\t: setBlending( material.blending, material.blendEquation, material.blendSrc, material.blendDst, material.blendEquationAlpha, material.blendSrcAlpha, material.blendDstAlpha, material.blendColor, material.blendAlpha, material.premultipliedAlpha );",
          ].join("\n"),
          [
            "\t\tsetBlending( material.blending === NormalBlending && material.transparent === false",
            "\t\t\t? NoBlending : material.blending );",
          ].join("\n"),
        ],
        [
          [
            "",
            "\t\tconst stencilWrite = material.stencilWrite;",
            "\t\tstencilBuffer.setTest( stencilWrite );",
            "\t\tif ( stencilWrite ) {",
            "",
            "\t\t\tstencilBuffer.setMask( material.stencilWriteMask );",
            "\t\t\tstencilBuffer.setFunc( material.stencilFunc, material.stencilRef, material.stencilFuncMask );",
            "\t\t\tstencilBuffer.setOp( material.stencilFail, material.stencilZFail, material.stencilZPass );",
            "",
            "\t\t}",
            "",
          ].join("\n"),
          "",
        ],
        [
          [
            "",
            "\t\tmaterial.alphaToCoverage === true",
            "\t\t\t? enable( gl.SAMPLE_ALPHA_TO_COVERAGE )",
            "\t\t\t: disable( gl.SAMPLE_ALPHA_TO_COVERAGE );",
            "",
          ].join("\n"),
          "",
        ],
        ["\t\tgl.disable( gl.SAMPLE_ALPHA_TO_COVERAGE );\n", ""],
      ]
      for (const [from, to] of swaps) {
        if (!out.includes(from)) {
          throw new Error(
            `arca-lean-stencil-blending: ${from.trim().slice(0, 60)} não reconhecido — revisar a régua`,
          )
        }
        out = out.replace(from, to)
      }
      if (/equationToGL|factorToGL|SAMPLE_ALPHA_TO_COVERAGE/.test(out)) {
        throw new Error(
          "arca-lean-stencil-blending: resíduo de blending morto — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Buffers de cor/profundidade enxutos na saída (Agente 1,
 * enxugamento compensatório): nenhum material da cena/
 * laboratório muda depthFunc (padrão LessEqualDepth em todos,
 * inclusive os de sombra) nem colorWrite (padrão true), e o
 * renderer nunca nasce com reversedDepthBuffer (parâmetro já
 * dado como morto pela guarda do leanProgramParameters) — mas
 * o WebGLState embarcava a tabela reversedFuncs, o
 * setReversed com EXT_clip_control e o switch inteiro de
 * depthFunc (8 casos) do DepthBuffer, além do ColorBuffer com
 * dois Vector4 só p/ comparar o clear. Os substitutos fazem
 * as mesmas chamadas GL, na mesma ordem e com o mesmo
 * rastreamento, p/ o único depthFunc vivo: setFunc emite
 * LEQUAL uma vez por mudança (o reset() segue pondo LESS
 * direto no GL e zerando o rastreio, então o próximo setFunc
 * reemite), getReversed é sempre false (os ramos reversed do
 * renderer/sombra/câmera nunca ligam, como hoje) e o clear de
 * cor compara escalares, com o ramo premultipliedAlpha do
 * clear intacto. Guarda fail-closed aborta a build se
 * depthFunc/colorWrite/reversedDepth/ObjectLoader/
 * MaterialLoader aparecer em src/** (loader genérico leria
 * depthFunc/colorWrite de JSON). Fonte/dev/testes legíveis;
 * nenhum conteúdo cortado.
 */
let leanDepthColorGuardDone = false
function leanDepthColorBuffers(): Plugin {
  return {
    name: "arca-lean-depth-color-buffers",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanDepthColorGuardDone) {
        leanDepthColorGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(
            /\b(depthFunc|colorWrite|reversedDepthBuffer|reversedDepth|ObjectLoader|MaterialLoader)\b/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-depth-color-buffers: "${hit[0]}" em src/${name} usa buffer dado como morto — revisar o stub`,
            )
          }
        }
      }
      let out = code
      const cuts: Array<[string, string, string]> = [
        [
          "const reversedFuncs = {",
          "\nfunction WebGLState( gl, extensions ) {",
          "",
        ],
        [
          "\tfunction ColorBuffer() {",
          "\n\tfunction DepthBuffer() {",
          [
            "\tfunction ColorBuffer() {",
            "\t\tlet locked = false;",
            "\t\tlet currentColorMask = null;",
            "\t\tlet clearR = 0, clearG = 0, clearB = 0, clearA = 0;",
            "\t\treturn {",
            "\t\t\tsetMask: ( colorMask ) => {",
            "\t\t\t\tif ( currentColorMask !== colorMask && ! locked ) {",
            "\t\t\t\t\tgl.colorMask( colorMask, colorMask, colorMask, colorMask );",
            "\t\t\t\t\tcurrentColorMask = colorMask;",
            "\t\t\t\t}",
            "\t\t\t},",
            "\t\t\tsetLocked: ( lock ) => { locked = lock; },",
            "\t\t\tsetClear: ( r, g, b, a, premultipliedAlpha ) => {",
            "\t\t\t\tif ( premultipliedAlpha === true ) { r *= a; g *= a; b *= a; }",
            "\t\t\t\tif ( clearR !== r || clearG !== g || clearB !== b || clearA !== a ) {",
            "\t\t\t\t\tgl.clearColor( r, g, b, a );",
            "\t\t\t\t\tclearR = r; clearG = g; clearB = b; clearA = a;",
            "\t\t\t\t}",
            "\t\t\t},",
            "\t\t\treset: () => {",
            "\t\t\t\tlocked = false;",
            "\t\t\t\tcurrentColorMask = null;",
            "\t\t\t\tclearR = - 1; clearG = 0; clearB = 0; clearA = 0;",
            "\t\t\t}",
            "\t\t};",
            "\t}",
            "",
          ].join("\n"),
        ],
        [
          "\tfunction DepthBuffer() {",
          "\n\tfunction StencilBuffer() {",
          [
            "\tfunction DepthBuffer() {",
            "\t\tlet locked = false;",
            "\t\tlet currentDepthMask = null;",
            "\t\tlet currentDepthFunc = null;",
            "\t\tlet currentDepthClear = null;",
            "\t\treturn {",
            "\t\t\tsetReversed: () => {},",
            "\t\t\tgetReversed: () => false,",
            "\t\t\tsetTest: ( depthTest ) => {",
            "\t\t\t\tdepthTest ? enable( gl.DEPTH_TEST ) : disable( gl.DEPTH_TEST );",
            "\t\t\t},",
            "\t\t\tsetMask: ( depthMask ) => {",
            "\t\t\t\tif ( currentDepthMask !== depthMask && ! locked ) {",
            "\t\t\t\t\tgl.depthMask( depthMask );",
            "\t\t\t\t\tcurrentDepthMask = depthMask;",
            "\t\t\t\t}",
            "\t\t\t},",
            "\t\t\tsetFunc: ( depthFunc ) => {",
            "\t\t\t\tif ( currentDepthFunc !== depthFunc ) {",
            "\t\t\t\t\tgl.depthFunc( gl.LEQUAL );",
            "\t\t\t\t\tcurrentDepthFunc = depthFunc;",
            "\t\t\t\t}",
            "\t\t\t},",
            "\t\t\tsetLocked: ( lock ) => { locked = lock; },",
            "\t\t\tsetClear: ( depth ) => {",
            "\t\t\t\tif ( currentDepthClear !== depth ) {",
            "\t\t\t\t\tgl.clearDepth( depth );",
            "\t\t\t\t\tcurrentDepthClear = depth;",
            "\t\t\t\t}",
            "\t\t\t},",
            "\t\t\treset: () => {",
            "\t\t\t\tlocked = false;",
            "\t\t\t\tcurrentDepthMask = null;",
            "\t\t\t\tcurrentDepthFunc = null;",
            "\t\t\t\tcurrentDepthClear = null;",
            "\t\t\t}",
            "\t\t};",
            "\t}",
            "",
          ].join("\n"),
        ],
      ]
      for (const [startMarker, endMarker, stub] of cuts) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-depth-color-buffers: ${startMarker.trim()} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end + 1)
      }
      if (/reversedFuncs/.test(out)) {
        throw new Error(
          "arca-lean-depth-color-buffers: resíduo de reversedFuncs — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Setters de uniform mortos fora da saída (Agente 1, enxugamento
 * compensatório): nenhum shader vivo declara uniform mat2, ivec/
 * bvec/uvec, uint ou sampler 3D/cubo/array — os únicos ivec/usampler
 * do three moram nos chunks de morph/batching, já fora pelo
 * dropUnusedShaderChunks, e sampler cube/3D/array já é proibido em
 * src/** pela guarda do leanTextureUploads (env/cubo mortos pelo
 * leanEnvMaps) — mas o WebGLUniforms embarcava os setters singulares
 * e de array desses tipos, os cases deles nos dois switches e as
 * texturas vazias 3D/cubo/array que só eles ligavam. Ficam float/
 * vec/mat3/mat4, int/bool escalar (receiveShadow/isOrthographic) e
 * sampler 2D/shadow, que são os tipos que os programas vivos têm.
 * Guarda fail-closed aborta a build se tipo morto aparecer em
 * src/**; marcador não reconhecido ou resíduo aborta também.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanUniformGuardDone = false
function leanUniformSetters(): Plugin {
  return {
    name: "arca-lean-uniform-setters",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanUniformGuardDone) {
        leanUniformGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(
            /\b(ivec[234]|bvec[234]|uvec[234]|samplerCube|sampler3D|sampler2DArray|isampler\w*|usampler\w*)\b|uniform\s+(uint|mat2)\b/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-uniform-setters: "${hit[0]}" em src/${name} usa uniform dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cuts: Array<[string, string]> = [
        ["const emptyArrayTexture", "// --- Utilities ---"],
        ["const mat2array", "// Flattening for arrays"],
        ["function setValueM2( gl, v ) {", "function setValueM3( gl, v ) {"],
        ["function setValueV2i( gl, v ) {", "// Single texture (2D / Cube)"],
        [
          "function setValueT3D1( gl, v, textures ) {",
          "// Helper to pick the right setter for the singular case",
        ],
        [
          "\t\tcase 0x8b5a: return setValueM2; // _MAT2\n",
          "\t\tcase 0x8b5b: return setValueM3; // _MAT3\n",
        ],
        [
          "\t\tcase 0x8b53: case 0x8b57: return setValueV2i; // _VEC2\n",
          "\t\tcase 0x8b5e: // SAMPLER_2D\n",
        ],
        [
          "\n\t\tcase 0x8b5f: // SAMPLER_3D\n\t\tcase 0x8dcb: // INT_SAMPLER_3D\n\t\tcase 0x8dd3: // UNSIGNED_INT_SAMPLER_3D\n\t\t\treturn setValueT3D1;",
          "\n\t}\n\n}\n\n\n// Array of scalars",
        ],
        [
          "function setValueM2Array( gl, v ) {",
          "function setValueM3Array( gl, v ) {",
        ],
        ["function setValueV2iArray( gl, v ) {", "// Array of textures"],
        [
          "function setValueT3DArray( gl, v, textures ) {",
          "// Helper to pick the right setter for a pure",
        ],
        [
          "\t\tcase 0x8b5a: return setValueM2Array; // _MAT2\n",
          "\t\tcase 0x8b5b: return setValueM3Array; // _MAT3\n",
        ],
        [
          "\t\tcase 0x8b53: case 0x8b57: return setValueV2iArray; // _VEC2\n",
          "\t\tcase 0x8b5e: // SAMPLER_2D\n",
        ],
        [
          "\n\t\tcase 0x8b5f: // SAMPLER_3D\n\t\tcase 0x8dcb: // INT_SAMPLER_3D\n\t\tcase 0x8dd3: // UNSIGNED_INT_SAMPLER_3D\n\t\t\treturn setValueT3DArray;",
          "\n\t}\n\n}\n\n// --- Uniform Classes ---",
        ],
      ]
      for (const [startMarker, endMarker] of cuts) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-uniform-setters: ${startMarker.trim().slice(0, 60)} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + out.slice(end)
      }
      if (
        /setValue(M2|V[234]i|V[1234]ui|T3D|T6|T2DArray)|empty(Array|3d|Cube)Texture|mat2array/.test(
          out,
        )
      ) {
        throw new Error(
          "arca-lean-uniform-setters: resíduo de setter morto — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * ColorManagement só sRGB/linear na saída (Agente 1,
 * enxugamento compensatório): cena e laboratório só usam
 * SRGBColorSpace, LinearSRGBColorSpace e NoColorSpace
 * (textura das placas, GLB próprio, bake e atlas do
 * laboratório; o R3F põe outputColorSpace sRGB — linear só
 * com a prop `linear`, já barrada pelo leanToneMapping — e
 * `ColorManagement.enabled = !legacy`, sem `legacy` em
 * nenhum Canvas). São também os únicos dois espaços que o
 * three instalado define, com as mesmas primárias Rec709:
 * a conversão viva é só a transferência sRGB↔linear, a
 * matriz de codificação é a identidade e desenho/unpack são
 * sempre sRGB. Mesmo assim embarcavam createColorManagement
 * inteiro, as matrizes XYZ e a tabela de espaços. O
 * substituto mantém enabled/workingColorSpace e as mesmas
 * respostas p/ os três espaços vivos (convert idêntico,
 * primárias/transferência/luminância, matriz identidade,
 * drawingBuffer/unpack sRGB, deprecados com o mesmo aviso);
 * definir espaço novo vira erro nomeado em vez de conversão
 * silenciosamente errada. Guarda fail-closed aborta a build
 * se ColorManagement, espaço de cor fora dos três ou
 * `legacy` no Canvas aparecer em src/**. Fonte/dev/testes
 * legíveis; nenhum conteúdo cortado.
 */
let leanColorMgmtGuardDone = false
function leanColorManagement(): Plugin {
  const guard =
    /\bColorManagement\b|\b(?:DisplayP3|Rec2020|XYZ|ACEScg|ACES2065)\w*ColorSpace\b|colorSpace\s*[:=]\s*["']|<Canvas[^>]*\blegacy\b/
  return {
    name: "arca-lean-color-management",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      if (!leanColorMgmtGuardDone) {
        leanColorMgmtGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(guard)
          if (hit) {
            throw new Error(
              `arca-lean-color-management: "${hit[0]}" em src/${name} usa espaço de cor dado como morto — revisar o corte`,
            )
          }
        }
      }
      const startMarker = "const LINEAR_REC709_TO_XYZ"
      const endMarker =
        "const ColorManagement = /*@__PURE__*/ createColorManagement();"
      const start = code.indexOf(startMarker)
      const end = start < 0 ? -1 : code.indexOf(endMarker, start)
      if (start < 0 || end < 0) {
        throw new Error(
          "arca-lean-color-management: createColorManagement não reconhecido — revisar a régua",
        )
      }
      const stub = [
        "const _rec709Primaries = [ 0.640, 0.330, 0.300, 0.600, 0.150, 0.060 ];",
        "const ColorManagement = {",
        "enabled: true,",
        "workingColorSpace: LinearSRGBColorSpace,",
        "spaces: {",
        "[ LinearSRGBColorSpace ]: { primaries: _rec709Primaries, transfer: LinearTransfer },",
        "[ SRGBColorSpace ]: { primaries: _rec709Primaries, transfer: SRGBTransfer },",
        "},",
        "convert: function ( color, sourceColorSpace, targetColorSpace ) {",
        "if ( this.enabled === false || sourceColorSpace === targetColorSpace || ! sourceColorSpace || ! targetColorSpace ) return color;",
        "if ( sourceColorSpace === SRGBColorSpace ) {",
        "color.r = SRGBToLinear( color.r );",
        "color.g = SRGBToLinear( color.g );",
        "color.b = SRGBToLinear( color.b );",
        "}",
        "if ( targetColorSpace === SRGBColorSpace ) {",
        "color.r = LinearToSRGB( color.r );",
        "color.g = LinearToSRGB( color.g );",
        "color.b = LinearToSRGB( color.b );",
        "}",
        "return color;",
        "},",
        "workingToColorSpace: function ( color, targetColorSpace ) {",
        "return this.convert( color, this.workingColorSpace, targetColorSpace );",
        "},",
        "colorSpaceToWorking: function ( color, sourceColorSpace ) {",
        "return this.convert( color, sourceColorSpace, this.workingColorSpace );",
        "},",
        "getPrimaries: function () { return _rec709Primaries; },",
        "getTransfer: function ( colorSpace ) {",
        "return colorSpace === SRGBColorSpace ? SRGBTransfer : LinearTransfer;",
        "},",
        "getToneMappingMode: function () { return 'standard'; },",
        "getLuminanceCoefficients: function ( target ) {",
        "return target.fromArray( [ 0.2126, 0.7152, 0.0722 ] );",
        "},",
        "define: function () {",
        "throw new Error( 'THREE.ColorManagement: define() fora da saída enxuta — só sRGB/linear' );",
        "},",
        "_getMatrix: function ( targetMatrix ) { return targetMatrix.identity(); },",
        "_getDrawingBufferColorSpace: function () { return SRGBColorSpace; },",
        "_getUnpackColorSpace: function () { return SRGBColorSpace; },",
        "fromWorkingColorSpace: function ( color, targetColorSpace ) {",
        "warnOnce( 'THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace().' );",
        "return ColorManagement.workingToColorSpace( color, targetColorSpace );",
        "},",
        "toWorkingColorSpace: function ( color, sourceColorSpace ) {",
        "warnOnce( 'THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking().' );",
        "return ColorManagement.colorSpaceToWorking( color, sourceColorSpace );",
        "},",
        "};",
      ].join("\n")
      const out = code.slice(0, start) + stub + code.slice(end + endMarker.length)
      if (
        out.includes("createColorManagement")
        || out.includes("LINEAR_REC709_TO_XYZ")
        || out.includes("XYZ_TO_LINEAR_REC709")
      ) {
        throw new Error(
          "arca-lean-color-management: resíduo de espaço de cor morto — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Parser de cor CSS fora da saída (Agente 1, enxugamento
 * compensatório): toda cor em string do jogo e do laboratório é
 * hex (`#rgb`/`#rrggbb`, 829 literais auditados em src/**; os
 * únicos nomes CSS que aparecem são id de pelagem e a chave do
 * peru, nunca valor de cor, e o único `rgba(` é fundo CSS do
 * canvas). Mesmo assim o three-vendor embarcava a tabela inteira
 * de 148 nomes CSS (`_colorKeywords`, também exposta em
 * `Color.NAMES`) e os ramos rgb()/rgba()/hsl()/hsla() do
 * `Color.setStyle`. O substituto mantém o ramo hex idêntico
 * (3 e 6 dígitos, mesma conversão e mesmo aviso de hex inválido)
 * e trata o resto como o `setColorName` tratava nome
 * desconhecido: aviso e cor intacta. `Color.NAMES` vira objeto
 * vazio. Guarda fail-closed aborta a build se cor não-hex
 * aparecer em src/** (`color=`/`color:`/`new Color("`/`.set("`/
 * `args={["` sem `#`, ou `setStyle`/`setColorName`/`.NAMES`).
 * Fonte/dev/testes seguem com a Color inteira; nenhum conteúdo
 * cortado.
 */
let leanColorGuardDone = false
function leanColorStyle(): Plugin {
  const guard =
    /\b(setStyle|setColorName)\b|\.NAMES\b|\bcolor\s*[:=]\s*["'](?!#)|\bnew (?:THREE\.)?Color\(\s*["'](?!#)|\.set\(\s*["'](?!#)|args=\{\[\s*["'](?!#)/
  // Recorta do marcador até a chave que fecha o bloco (pulando
  // strings e comentários); marcador ausente/duplicado aborta.
  const cutBlock = (code: string, marker: string): [number, number] => {
    const start = code.indexOf(marker)
    if (start < 0 || code.indexOf(marker, start + 1) >= 0) {
      throw new Error(
        `arca-lean-color-style: marcador "${marker}" não reconhecido — revisar a régua`,
      )
    }
    let depth = 0
    for (let i = start; i < code.length; i++) {
      const ch = code[i]
      if (ch === "'" || ch === '"') {
        i++
        while (i < code.length && code[i] !== ch) {
          if (code[i] === "\\") i++
          i++
        }
      } else if (ch === "/" && code[i + 1] === "/") {
        while (i < code.length && code[i] !== "\n") i++
      } else if (ch === "/" && code[i + 1] === "*") {
        i = code.indexOf("*/", i + 2) + 1
      } else if (ch === "{") {
        depth++
      } else if (ch === "}") {
        depth--
        if (depth === 0) return [start, i + 1]
      }
    }
    throw new Error(
      `arca-lean-color-style: bloco "${marker}" sem fechamento — revisar a régua`,
    )
  }
  return {
    name: "arca-lean-color-style",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      if (!leanColorGuardDone) {
        leanColorGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(guard)
          if (hit) {
            throw new Error(
              `arca-lean-color-style: "${hit[0]}" em src/${name} usa cor não-hex — revisar a régua`,
            )
          }
        }
      }
      let out = code
      const swaps: Array<[string, string]> = [
        [
          "const _colorKeywords = {",
          "const _colorKeywords = {}",
        ],
        [
          "\tsetStyle( style, colorSpace = SRGBColorSpace ) {",
          "\tsetStyle( style, colorSpace = SRGBColorSpace ) {\n"
            + "\t\tconst m = /^\\#([A-Fa-f\\d]+)$/.exec( style );\n"
            + "\t\tif ( m ) {\n"
            + "\t\t\tconst hex = m[ 1 ];\n"
            + "\t\t\tif ( hex.length === 3 ) {\n"
            + "\t\t\t\treturn this.setRGB(\n"
            + "\t\t\t\t\tparseInt( hex.charAt( 0 ), 16 ) / 15,\n"
            + "\t\t\t\t\tparseInt( hex.charAt( 1 ), 16 ) / 15,\n"
            + "\t\t\t\t\tparseInt( hex.charAt( 2 ), 16 ) / 15,\n"
            + "\t\t\t\t\tcolorSpace\n"
            + "\t\t\t\t);\n"
            + "\t\t\t} else if ( hex.length === 6 ) {\n"
            + "\t\t\t\treturn this.setHex( parseInt( hex, 16 ), colorSpace );\n"
            + "\t\t\t} else {\n"
            + "\t\t\t\tconsole.warn( 'THREE.Color: Invalid hex color ' + style );\n"
            + "\t\t\t}\n"
            + "\t\t} else if ( style && style.length > 0 ) {\n"
            + "\t\t\tconsole.warn( 'THREE.Color: Unknown color ' + style );\n"
            + "\t\t}\n"
            + "\t\treturn this;\n"
            + "\t}",
        ],
        [
          "\tsetColorName( style, colorSpace = SRGBColorSpace ) {",
          "\tsetColorName( style, colorSpace = SRGBColorSpace ) {\n"
            + "\t\tconsole.warn( 'THREE.Color: Unknown color ' + style );\n"
            + "\t\treturn this;\n"
            + "\t}",
        ],
      ]
      for (const [marker, lean] of swaps) {
        const [start, end] = cutBlock(out, marker)
        out = out.slice(0, start) + lean + out.slice(end)
      }
      if (/'aliceblue':|_colorKeywords\[|Unknown color model/.test(out)) {
        throw new Error(
          "arca-lean-color-style: resíduo do parser CSS — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Passe de transmissão fora da saída (Agente 1, enxugamento
 * compensatório): nenhum material vivo é físico nem liga
 * `transmission` (guardas do leanMaterialUniforms e do
 * leanProgramParameters já abortam a build se isso aparecer em
 * src/**), então a lista `transmissive` nasce sempre vazia e o
 * renderTransmissionPass — render target multisample próprio,
 * re-render dos opacos, passe de costas p/ DoubleSide — nunca
 * roda, mas embarcava inteiro no three-vendor junto da
 * plumbaria da lista (push/unshift/sort/return, chamadas no
 * render e no renderScene e o estado do render target).
 * Material sem `transmission` já caía em opaque/transparent
 * pela mesma régua; a ordem de desenho não muda. A propriedade
 * pública `renderer.transmissionResolutionScale` fica (superfície
 * da API, sem leitor depois do corte). Guarda fail-closed
 * própria aborta a build se transmissão aparecer em src/**;
 * marcador não reconhecido ou resíduo aborta também.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanTransmissionGuardDone = false
function leanTransmissionPass(): Plugin {
  return {
    name: "arca-lean-transmission-pass",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanTransmissionGuardDone) {
        leanTransmissionGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(
            /\b(transmission|MeshPhysicalMaterial|meshPhysicalMaterial|transmissionResolutionScale)\b/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-transmission-pass: "${hit[0]}" em src/${name} usa transmissão dada como morta — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const replacements: Array<[string, string]> = [
        ["\tconst transmissive = [];\n", ""],
        ["\t\ttransmissive.length = 0;\n", ""],
        [
          "\t\tif ( material.transmission > 0.0 ) {\n\n\t\t\ttransmissive.push( renderItem );\n\n\t\t} else if ( material.transparent === true ) {",
          "\t\tif ( material.transparent === true ) {",
        ],
        [
          "\t\tif ( material.transmission > 0.0 ) {\n\n\t\t\ttransmissive.unshift( renderItem );\n\n\t\t} else if ( material.transparent === true ) {",
          "\t\tif ( material.transparent === true ) {",
        ],
        [
          "\t\tif ( transmissive.length > 1 ) transmissive.sort( customTransparentSort || reversePainterSortStable );\n",
          "",
        ],
        ["\t\ttransmissive: transmissive,\n", ""],
        [
          "\t\tlights: lights,\n\n\t\ttransmissionRenderTarget: {}\n",
          "\t\tlights: lights\n",
        ],
        [
          "\t\t\tconst opaqueObjects = currentRenderList.opaque;\n\t\t\tconst transmissiveObjects = currentRenderList.transmissive;\n\n\t\t\tcurrentRenderState.setupLights();",
          "\t\t\tcurrentRenderState.setupLights();",
        ],
        [
          "\t\t\t\tif ( transmissiveObjects.length > 0 ) {\n\n\t\t\t\t\tfor ( let i = 0, l = cameras.length; i < l; i ++ ) {\n\n\t\t\t\t\t\tconst camera2 = cameras[ i ];\n\n\t\t\t\t\t\trenderTransmissionPass( opaqueObjects, transmissiveObjects, scene, camera2 );\n\n\t\t\t\t\t}\n\n\t\t\t\t}\n\n",
          "",
        ],
        [
          "\t\t\t\tif ( transmissiveObjects.length > 0 ) renderTransmissionPass( opaqueObjects, transmissiveObjects, scene, camera );\n\n",
          "",
        ],
        ["\t\t\tconst transmissiveObjects = currentRenderList.transmissive;\n", ""],
        [
          "\t\t\tif ( transmissiveObjects.length > 0 ) renderObjects( transmissiveObjects, scene, camera );\n",
          "",
        ],
        [
          ", currentRenderState.state.transmissionRenderTarget[ camera.id ]",
          "",
        ],
        [
          "function refreshMaterialUniforms( uniforms, material, pixelRatio, height, transmissionRenderTarget )",
          "function refreshMaterialUniforms( uniforms, material, pixelRatio, height )",
        ],
      ]
      for (const [exact, replacement] of replacements) {
        const first = out.indexOf(exact)
        if (first < 0 || out.indexOf(exact, first + 1) >= 0) {
          throw new Error(
            `arca-lean-transmission-pass: ${exact.trim().slice(0, 60)} não reconhecido uma vez só — revisar a régua`,
          )
        }
        out = out.slice(0, first) + replacement + out.slice(first + exact.length)
      }
      const fnStart = out.indexOf("\t\tfunction renderTransmissionPass(")
      const fnEnd =
        fnStart < 0 ? -1 : out.indexOf("\n\t\tfunction renderObjects(", fnStart)
      if (fnStart < 0 || fnEnd < 0) {
        throw new Error(
          "arca-lean-transmission-pass: renderTransmissionPass não reconhecido — revisar a régua",
        )
      }
      out = out.slice(0, fnStart) + out.slice(fnEnd + 1)
      if (/transmissive|renderTransmissionPass|transmissionRenderTarget/.test(out)) {
        throw new Error(
          "arca-lean-transmission-pass: resíduo de transmissão — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Render target sem MSAA na saída (Agente 1, enxugamento
 * compensatório): nenhum render target vivo pede samples —
 * sombra nasce sem pars de samples, o bake do laboratório
 * cria o alvo 1x1 sem samples e o padrão do three é 0; os
 * únicos samples>0 internos eram o XR (stub do
 * leanWebXRManager) e o passe de transmissão (fora pelo
 * leanTransmissionPass, antes nesta cadeia). Mas o
 * WebGLTextures embarcava o caminho multisample inteiro:
 * framebuffer/renderbuffers MSAA, resolve por blit com
 * invalidação Oculus, extensão
 * WEBGL_multisampled_render_to_texture pedida no init e os
 * ramos multisample de setupFrameBufferTexture/
 * setupRenderBufferStorage/setupDepthTexture/
 * setupRenderTarget/setRenderTarget/dispose. Com samples=0
 * todos esses ramos já eram inalcançáveis e
 * updateMultisampleRenderTarget já era no-op; o enxuto faz
 * as mesmas chamadas GL no caminho vivo e
 * useMultisampledRTT segue false. Guarda fail-closed
 * aborta a build se samples numérico/.samples= aparecer em
 * src/**; marcador não reconhecido ou resíduo aborta
 * também. Fonte/dev/testes legíveis; nenhum conteúdo
 * cortado (antialias do canvas é do framebuffer padrão,
 * não de render target, e fica).
 */
let leanSamplesGuardDone = false
function leanRenderTargetSamples(): Plugin {
  return {
    name: "arca-lean-render-target-samples",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanSamplesGuardDone) {
        leanSamplesGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(
            /\.samples\s*=|\bsamples\s*:\s*\d|\buseMultisampledRTT\b|\bupdateMultisampleRenderTarget\b|WEBGL_multisampled/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-render-target-samples: "${hit[0]}" em src/${name} pede MSAA de render target dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cutSpan = (
        startMarker: string,
        endMarker: string,
        replacement: string,
      ) => {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-render-target-samples: ${startMarker.trim().slice(0, 60)} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + replacement + out.slice(end)
      }
      // setupRenderBufferStorage sem o ramo multisample (o
      // isMultisample=true só vinha do bloco MSAA cortado
      // abaixo; os chamadores vivos passam false).
      cutSpan(
        "\tfunction setupRenderBufferStorage( renderbuffer, renderTarget, isMultisample ) {",
        "\n\t// Setup resources for a Depth Texture",
        [
          "\tfunction setupRenderBufferStorage( renderbuffer, renderTarget ) {",
          "",
          "\t\t_gl.bindRenderbuffer( _gl.RENDERBUFFER, renderbuffer );",
          "",
          "\t\tif ( renderTarget.depthBuffer ) {",
          "",
          "\t\t\tconst depthTexture = renderTarget.depthTexture;",
          "\t\t\tconst depthType = depthTexture && depthTexture.isDepthTexture ? depthTexture.type : null;",
          "\t\t\tconst glInternalFormat = getInternalDepthFormat( renderTarget.stencilBuffer, depthType );",
          "\t\t\tconst glAttachmentType = renderTarget.stencilBuffer ? _gl.DEPTH_STENCIL_ATTACHMENT : _gl.DEPTH_ATTACHMENT;",
          "",
          "\t\t\t_gl.renderbufferStorage( _gl.RENDERBUFFER, glInternalFormat, renderTarget.width, renderTarget.height );",
          "",
          "\t\t\t_gl.framebufferRenderbuffer( _gl.FRAMEBUFFER, glAttachmentType, _gl.RENDERBUFFER, renderbuffer );",
          "",
          "\t\t} else {",
          "",
          "\t\t\tconst textures = renderTarget.textures;",
          "",
          "\t\t\tfor ( let i = 0; i < textures.length; i ++ ) {",
          "",
          "\t\t\t\tconst texture = textures[ i ];",
          "",
          "\t\t\t\tconst glFormat = utils.convert( texture.format, texture.colorSpace );",
          "\t\t\t\tconst glType = utils.convert( texture.type );",
          "\t\t\t\tconst glInternalFormat = getInternalFormat( texture.internalFormat, glFormat, glType, texture.colorSpace );",
          "",
          "\t\t\t\t_gl.renderbufferStorage( _gl.RENDERBUFFER, glInternalFormat, renderTarget.width, renderTarget.height );",
          "",
          "\t\t\t}",
          "",
          "\t\t}",
          "",
          "\t\t_gl.bindRenderbuffer( _gl.RENDERBUFFER, null );",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      // Bloco que criava framebuffer/renderbuffers MSAA.
      cutSpan(
        "\t\t\tif ( ( renderTarget.samples > 0 ) && useMultisampledRTT( renderTarget ) === false ) {",
        "\n\t\t}\n\n\t\t// Setup color buffer",
        "",
      )
      // Resolve MSAA (no-op com samples=0) + helpers dele.
      cutSpan(
        "\tconst invalidationArrayRead = [];",
        "\n\tfunction verifyColorSpace",
        [
          "\tfunction updateMultisampleRenderTarget() {}",
          "",
          "\tfunction useMultisampledRTT() {",
          "",
          "\t\treturn false;",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      const replacements: Array<[string, string]> = [
        [
          "\tconst multisampledRTTExt = extensions.has( 'WEBGL_multisampled_render_to_texture' ) ? extensions.get( 'WEBGL_multisampled_render_to_texture' ) : null;\n\tconst supportsInvalidateFramebuffer = typeof navigator === 'undefined' ? false : /OculusBrowser/g.test( navigator.userAgent );\n",
          "",
        ],
        ["\t\t\tgetExtension( 'WEBGL_multisampled_render_to_texture' );\n", ""],
        [
          "\t\t\tif ( renderTargetProperties.__webglMultisampledFramebuffer ) _gl.deleteFramebuffer( renderTargetProperties.__webglMultisampledFramebuffer );\n\n\t\t\tif ( renderTargetProperties.__webglColorRenderbuffer ) {\n\n\t\t\t\tfor ( let i = 0; i < renderTargetProperties.__webglColorRenderbuffer.length; i ++ ) {\n\n\t\t\t\t\tif ( renderTargetProperties.__webglColorRenderbuffer[ i ] ) _gl.deleteRenderbuffer( renderTargetProperties.__webglColorRenderbuffer[ i ] );\n\n\t\t\t\t}\n\n\t\t\t}\n\n\t\t\tif ( renderTargetProperties.__webglDepthRenderbuffer ) _gl.deleteRenderbuffer( renderTargetProperties.__webglDepthRenderbuffer );\n",
          "",
        ],
        [
          "\t\tif ( useMultisampledRTT( renderTarget ) ) {\n\n\t\t\tmultisampledRTTExt.framebufferTexture2DMultisampleEXT( _gl.FRAMEBUFFER, attachment, textureTarget, textureProperties.__webglTexture, 0, getRenderTargetSamples( renderTarget ) );\n\n\t\t} else if ( textureTarget === ",
          "\t\tif ( textureTarget === ",
        ],
        ["\t\tconst samples = getRenderTargetSamples( renderTarget );\n", ""],
        [
          "\t\t\tif ( useMultisampledRTT( renderTarget ) ) {\n\n\t\t\t\tmultisampledRTTExt.framebufferTexture2DMultisampleEXT( _gl.FRAMEBUFFER, _gl.DEPTH_ATTACHMENT, _gl.TEXTURE_2D, webglDepthTexture, 0, samples );\n\n\t\t\t} else {\n\n\t\t\t\t_gl.framebufferTexture2D( _gl.FRAMEBUFFER, _gl.DEPTH_ATTACHMENT, _gl.TEXTURE_2D, webglDepthTexture, 0 );\n\n\t\t\t}",
          "\t\t\t_gl.framebufferTexture2D( _gl.FRAMEBUFFER, _gl.DEPTH_ATTACHMENT, _gl.TEXTURE_2D, webglDepthTexture, 0 );",
        ],
        [
          "\t\t\tif ( useMultisampledRTT( renderTarget ) ) {\n\n\t\t\t\tmultisampledRTTExt.framebufferTexture2DMultisampleEXT( _gl.FRAMEBUFFER, _gl.DEPTH_STENCIL_ATTACHMENT, _gl.TEXTURE_2D, webglDepthTexture, 0, samples );\n\n\t\t\t} else {\n\n\t\t\t\t_gl.framebufferTexture2D( _gl.FRAMEBUFFER, _gl.DEPTH_STENCIL_ATTACHMENT, _gl.TEXTURE_2D, webglDepthTexture, 0 );\n\n\t\t\t}",
          "\t\t\t_gl.framebufferTexture2D( _gl.FRAMEBUFFER, _gl.DEPTH_STENCIL_ATTACHMENT, _gl.TEXTURE_2D, webglDepthTexture, 0 );",
        ],
        [
          "setupRenderBufferStorage( renderTargetProperties.__webglDepthbuffer[ i ], renderTarget, false )",
          "setupRenderBufferStorage( renderTargetProperties.__webglDepthbuffer[ i ], renderTarget )",
        ],
        [
          "setupRenderBufferStorage( renderTargetProperties.__webglDepthbuffer, renderTarget, false )",
          "setupRenderBufferStorage( renderTargetProperties.__webglDepthbuffer, renderTarget )",
        ],
        [
          "\t\t\t\t} else if ( ( renderTarget.samples > 0 ) && textures.useMultisampledRTT( renderTarget ) === false ) {\n\n\t\t\t\t\tframebuffer = properties.get( renderTarget ).__webglMultisampledFramebuffer;\n",
          "",
        ],
      ]
      for (const [exact, replacement] of replacements) {
        const first = out.indexOf(exact)
        if (first < 0 || out.indexOf(exact, first + 1) >= 0) {
          throw new Error(
            `arca-lean-render-target-samples: ${exact.trim().slice(0, 60)} não reconhecido uma vez só — revisar a régua`,
          )
        }
        out = out.slice(0, first) + replacement + out.slice(first + exact.length)
      }
      if (
        /multisampledRTTExt|renderbufferStorageMultisample|framebufferTexture2DMultisampleEXT|__webglMultisampledFramebuffer|__webglColorRenderbuffer|__webglDepthRenderbuffer|getRenderTargetSamples|WEBGL_multisampled_render_to_texture|supportsInvalidateFramebuffer|invalidateFramebuffer/.test(
          out,
        )
      ) {
        throw new Error(
          "arca-lean-render-target-samples: resíduo de MSAA de render target — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Render target só 2D na saída (Agente 1, enxugamento
 * compensatório): os únicos render targets vivos são o da
 * sombra (interno do WebGLShadowMap) e o 1x1 do bake do
 * laboratório — ambos WebGLRenderTarget 2D comum, sem
 * mipmaps fornecidos, e setRenderTarget só é chamado com
 * um argumento em src/** (sombra restaura o alvo anterior).
 * Cube/3D/array render target não existe (envMap já saiu
 * pelo leanEnvMaps, upload cube/3D/array pelo
 * leanTextureUploads) e ninguém renderiza p/ face de cubo
 * nem nível de mipmap, mas embarcavam: ramos isCube/
 * isRenderTarget3D de setupRenderTarget/
 * setupDepthRenderbuffer/deallocateRenderTarget/
 * setRenderTarget/readRenderTargetPixels, framebuffers por
 * face/nível, scratch framebuffer de mipmap,
 * getActiveCubeFace/getActiveMipmapLevel e o estado
 * _currentActive*. Os substitutos fazem as mesmas
 * chamadas GL no caminho 2D vivo (MRT de uma textura e
 * drawBuffers ficam); chamador interno que lia a face/
 * nível ativos (sombra, PMREM morto) lê 0, que é o único
 * valor que o estado já tinha. Guarda fail-closed aborta
 * a build se cube/3D/array render target, face/nível
 * ativo ou .mipmaps= aparecer em src/**; marcador não
 * reconhecido ou resíduo aborta também. Fonte/dev/testes
 * legíveis; nenhum conteúdo cortado.
 */
let leanCubeRtGuardDone = false
function leanCubeRenderTarget(): Plugin {
  return {
    name: "arca-lean-cube-render-target",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanCubeRtGuardDone) {
        leanCubeRtGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(
            /WebGLCubeRenderTarget|WebGL3DRenderTarget|WebGLArrayRenderTarget|getActiveCubeFace|getActiveMipmapLevel|\bactiveCubeFace\b|\bactiveMipmapLevel\b|\.mipmaps\s*=|Data3DTexture|DataArrayTexture/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-cube-render-target: "${hit[0]}" em src/${name} usa render target dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cutSpan = (
        startMarker: string,
        endMarker: string,
        replacement: string,
      ) => {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-cube-render-target: ${startMarker.trim().slice(0, 60)} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + replacement + out.slice(end)
      }
      const replaceCount = (exact: string, replacement: string, count: number) => {
        const parts = out.split(exact)
        if (parts.length - 1 !== count) {
          throw new Error(
            `arca-lean-cube-render-target: ${exact.trim().slice(0, 60)} reconhecido ${parts.length - 1}x, esperado ${count}x — revisar a régua`,
          )
        }
        out = parts.join(replacement)
      }
      // Tipo do alvo de mipmap: só 2D existe.
      cutSpan(
        "\tfunction getTargetType( texture ) {",
        "\n\tfunction getInternalFormat(",
        [
          "\tfunction getTargetType() {",
          "",
          "\t\treturn _gl.TEXTURE_2D;",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      // Dispose do render target sem face/nível.
      cutSpan(
        "\tfunction deallocateRenderTarget( renderTarget ) {",
        "\n\t//\n\n\tlet textureUnits",
        [
          "\tfunction deallocateRenderTarget( renderTarget ) {",
          "",
          "\t\tconst renderTargetProperties = properties.get( renderTarget );",
          "",
          "\t\tif ( renderTarget.depthTexture ) {",
          "",
          "\t\t\trenderTarget.depthTexture.dispose();",
          "",
          "\t\t\tproperties.remove( renderTarget.depthTexture );",
          "",
          "\t\t}",
          "",
          "\t\t_gl.deleteFramebuffer( renderTargetProperties.__webglFramebuffer );",
          "",
          "\t\tif ( renderTargetProperties.__webglDepthbuffer ) _gl.deleteRenderbuffer( renderTargetProperties.__webglDepthbuffer );",
          "",
          "\t\tconst textures = renderTarget.textures;",
          "",
          "\t\tfor ( let i = 0, il = textures.length; i < il; i ++ ) {",
          "",
          "\t\t\tconst attachmentProperties = properties.get( textures[ i ] );",
          "",
          "\t\t\tif ( attachmentProperties.__webglTexture ) {",
          "",
          "\t\t\t\t_gl.deleteTexture( attachmentProperties.__webglTexture );",
          "",
          "\t\t\t\tinfo.memory.textures --;",
          "",
          "\t\t\t}",
          "",
          "\t\t\tproperties.remove( textures[ i ] );",
          "",
          "\t\t}",
          "",
          "\t\tproperties.remove( renderTarget );",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      // Depth texture nunca é de cubo.
      replaceCount(
        "\t\tconst isCube = ( renderTarget && renderTarget.isWebGLCubeRenderTarget );\n\t\tif ( isCube ) throw new Error( 'Depth Texture with cube render targets is not supported' );\n\n",
        "",
        1,
      )
      // Depth renderbuffer sem face/nível.
      cutSpan(
        "\tfunction setupDepthRenderbuffer( renderTarget ) {",
        "\n\t// rebind framebuffer with external textures",
        [
          "\tfunction setupDepthRenderbuffer( renderTarget ) {",
          "",
          "\t\tconst renderTargetProperties = properties.get( renderTarget );",
          "",
          "\t\t// if the bound depth texture has changed",
          "\t\tif ( renderTargetProperties.__boundDepthTexture !== renderTarget.depthTexture ) {",
          "",
          "\t\t\t// fire the dispose event to get rid of stored state associated with the previously bound depth buffer",
          "\t\t\tconst depthTexture = renderTarget.depthTexture;",
          "\t\t\tif ( renderTargetProperties.__depthDisposeCallback ) {",
          "",
          "\t\t\t\trenderTargetProperties.__depthDisposeCallback();",
          "",
          "\t\t\t}",
          "",
          "\t\t\t// set up dispose listeners to track when the currently attached buffer is implicitly unbound",
          "\t\t\tif ( depthTexture ) {",
          "",
          "\t\t\t\tconst disposeEvent = () => {",
          "",
          "\t\t\t\t\tdelete renderTargetProperties.__boundDepthTexture;",
          "\t\t\t\t\tdelete renderTargetProperties.__depthDisposeCallback;",
          "",
          "\t\t\t\t\tdepthTexture.removeEventListener( 'dispose', disposeEvent );",
          "",
          "\t\t\t\t};",
          "",
          "\t\t\t\tdepthTexture.addEventListener( 'dispose', disposeEvent );",
          "\t\t\t\trenderTargetProperties.__depthDisposeCallback = disposeEvent;",
          "",
          "\t\t\t}",
          "",
          "\t\t\trenderTargetProperties.__boundDepthTexture = depthTexture;",
          "",
          "\t\t}",
          "",
          "\t\tif ( renderTarget.depthTexture && ! renderTargetProperties.__autoAllocateDepthBuffer ) {",
          "",
          "\t\t\tsetupDepthTexture( renderTargetProperties.__webglFramebuffer, renderTarget );",
          "",
          "\t\t} else {",
          "",
          "\t\t\tstate.bindFramebuffer( _gl.FRAMEBUFFER, renderTargetProperties.__webglFramebuffer );",
          "",
          "\t\t\tif ( renderTargetProperties.__webglDepthbuffer === undefined ) {",
          "",
          "\t\t\t\trenderTargetProperties.__webglDepthbuffer = _gl.createRenderbuffer();",
          "\t\t\t\tsetupRenderBufferStorage( renderTargetProperties.__webglDepthbuffer, renderTarget );",
          "",
          "\t\t\t} else {",
          "",
          "\t\t\t\t// attach buffer if it's been created already",
          "\t\t\t\tconst glAttachmentType = renderTarget.stencilBuffer ? _gl.DEPTH_STENCIL_ATTACHMENT : _gl.DEPTH_ATTACHMENT;",
          "\t\t\t\tconst renderbuffer = renderTargetProperties.__webglDepthbuffer;",
          "\t\t\t\t_gl.bindRenderbuffer( _gl.RENDERBUFFER, renderbuffer );",
          "\t\t\t\t_gl.framebufferRenderbuffer( _gl.FRAMEBUFFER, glAttachmentType, _gl.RENDERBUFFER, renderbuffer );",
          "",
          "\t\t\t}",
          "",
          "\t\t}",
          "",
          "\t\tstate.bindFramebuffer( _gl.FRAMEBUFFER, null );",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      // Setup do render target: framebuffer único 2D (MRT fica).
      cutSpan(
        "\tfunction setupRenderTarget( renderTarget ) {",
        "\n\tfunction updateRenderTargetMipmap(",
        [
          "\tfunction setupRenderTarget( renderTarget ) {",
          "",
          "\t\tconst texture = renderTarget.texture;",
          "",
          "\t\tconst renderTargetProperties = properties.get( renderTarget );",
          "\t\tconst textureProperties = properties.get( texture );",
          "",
          "\t\trenderTarget.addEventListener( 'dispose', onRenderTargetDispose );",
          "",
          "\t\tconst textures = renderTarget.textures;",
          "",
          "\t\tconst isMultipleRenderTargets = ( textures.length > 1 );",
          "",
          "\t\tif ( ! isMultipleRenderTargets ) {",
          "",
          "\t\t\tif ( textureProperties.__webglTexture === undefined ) {",
          "",
          "\t\t\t\ttextureProperties.__webglTexture = _gl.createTexture();",
          "",
          "\t\t\t}",
          "",
          "\t\t\ttextureProperties.__version = texture.version;",
          "\t\t\tinfo.memory.textures ++;",
          "",
          "\t\t}",
          "",
          "\t\t// Setup framebuffer",
          "",
          "\t\trenderTargetProperties.__webglFramebuffer = _gl.createFramebuffer();",
          "",
          "\t\tif ( isMultipleRenderTargets ) {",
          "",
          "\t\t\tfor ( let i = 0, il = textures.length; i < il; i ++ ) {",
          "",
          "\t\t\t\tconst attachmentProperties = properties.get( textures[ i ] );",
          "",
          "\t\t\t\tif ( attachmentProperties.__webglTexture === undefined ) {",
          "",
          "\t\t\t\t\tattachmentProperties.__webglTexture = _gl.createTexture();",
          "\t\t\t\t\tinfo.memory.textures ++;",
          "",
          "\t\t\t\t}",
          "",
          "\t\t\t}",
          "",
          "\t\t}",
          "",
          "\t\t// Setup color buffer",
          "",
          "\t\tif ( isMultipleRenderTargets ) {",
          "",
          "\t\t\tfor ( let i = 0, il = textures.length; i < il; i ++ ) {",
          "",
          "\t\t\t\tconst attachment = textures[ i ];",
          "\t\t\t\tconst attachmentProperties = properties.get( attachment );",
          "",
          "\t\t\t\tstate.bindTexture( _gl.TEXTURE_2D, attachmentProperties.__webglTexture );",
          "\t\t\t\tsetTextureParameters( _gl.TEXTURE_2D, attachment );",
          "\t\t\t\tsetupFrameBufferTexture( renderTargetProperties.__webglFramebuffer, renderTarget, attachment, _gl.COLOR_ATTACHMENT0 + i, _gl.TEXTURE_2D, 0 );",
          "",
          "\t\t\t\tif ( textureNeedsGenerateMipmaps( attachment ) ) {",
          "",
          "\t\t\t\t\tgenerateMipmap( _gl.TEXTURE_2D );",
          "",
          "\t\t\t\t}",
          "",
          "\t\t\t}",
          "",
          "\t\t\tstate.unbindTexture();",
          "",
          "\t\t} else {",
          "",
          "\t\t\tstate.bindTexture( _gl.TEXTURE_2D, textureProperties.__webglTexture );",
          "\t\t\tsetTextureParameters( _gl.TEXTURE_2D, texture );",
          "\t\t\tsetupFrameBufferTexture( renderTargetProperties.__webglFramebuffer, renderTarget, texture, _gl.COLOR_ATTACHMENT0, _gl.TEXTURE_2D, 0 );",
          "",
          "\t\t\tif ( textureNeedsGenerateMipmaps( texture ) ) {",
          "",
          "\t\t\t\tgenerateMipmap( _gl.TEXTURE_2D );",
          "",
          "\t\t\t}",
          "",
          "\t\t\tstate.unbindTexture();",
          "",
          "\t\t}",
          "",
          "\t\t// Setup depth and stencil buffers",
          "",
          "\t\tif ( renderTarget.depthBuffer ) {",
          "",
          "\t\t\tsetupDepthRenderbuffer( renderTarget );",
          "",
          "\t\t}",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      // Estado de face/nível ativo não existe mais.
      replaceCount(
        "\t\tlet _currentActiveCubeFace = 0;\n\t\tlet _currentActiveMipmapLevel = 0;\n",
        "",
        1,
      )
      replaceCount(
        "if ( _currentRenderTarget !== null && _currentActiveMipmapLevel === 0 )",
        "if ( _currentRenderTarget !== null )",
        1,
      )
      // Sombra não salva/restaura face/nível (sempre 0).
      replaceCount(
        "\t\tconst activeCubeFace = renderer.getActiveCubeFace();\n\t\tconst activeMipmapLevel = renderer.getActiveMipmapLevel();\n",
        "",
        1,
      )
      replaceCount(
        "renderer.setRenderTarget( currentRenderTarget, activeCubeFace, activeMipmapLevel );",
        "renderer.setRenderTarget( currentRenderTarget );",
        1,
      )
      // PMREM (morto, tree-shaken) lia o mesmo 0.
      replaceCount("this._renderer.getActiveCubeFace()", "0", 2)
      replaceCount("this._renderer.getActiveMipmapLevel()", "0", 2)
      // Getters de face/nível fora.
      cutSpan(
        "\t\t/**\n\t\t * Returns the active cube face.",
        "\t\t/**\n\t\t * Returns the active render target.",
        "",
      )
      // setRenderTarget sem face/nível/scratch.
      cutSpan(
        "\t\tconst _scratchFrameBuffer = _gl.createFramebuffer();",
        "\n\t\t/**\n\t\t * Reads the pixel data",
        [
          "\t\tthis.setRenderTarget = function ( renderTarget ) {",
          "",
          "\t\t\t_currentRenderTarget = renderTarget;",
          "",
          "\t\t\tlet useDefaultFramebuffer = true;",
          "\t\t\tlet framebuffer = null;",
          "",
          "\t\t\tif ( renderTarget ) {",
          "",
          "\t\t\t\tconst renderTargetProperties = properties.get( renderTarget );",
          "",
          "\t\t\t\tif ( renderTargetProperties.__useDefaultFramebuffer !== undefined ) {",
          "",
          "\t\t\t\t\t// We need to make sure to rebind the framebuffer.",
          "\t\t\t\t\tstate.bindFramebuffer( _gl.FRAMEBUFFER, null );",
          "\t\t\t\t\tuseDefaultFramebuffer = false;",
          "",
          "\t\t\t\t} else if ( renderTargetProperties.__webglFramebuffer === undefined ) {",
          "",
          "\t\t\t\t\ttextures.setupRenderTarget( renderTarget );",
          "",
          "\t\t\t\t} else if ( renderTargetProperties.__hasExternalTextures ) {",
          "",
          "\t\t\t\t\t// Color and depth texture must be rebound in order for the swapchain to update.",
          "\t\t\t\t\ttextures.rebindTextures( renderTarget, properties.get( renderTarget.texture ).__webglTexture, properties.get( renderTarget.depthTexture ).__webglTexture );",
          "",
          "\t\t\t\t} else if ( renderTarget.depthBuffer ) {",
          "",
          "\t\t\t\t\t// check if the depth texture is already bound to the frame buffer and that it's been initialized",
          "\t\t\t\t\tconst depthTexture = renderTarget.depthTexture;",
          "\t\t\t\t\tif ( renderTargetProperties.__boundDepthTexture !== depthTexture ) {",
          "",
          "\t\t\t\t\t\t// check if the depth texture is compatible",
          "\t\t\t\t\t\tif (",
          "\t\t\t\t\t\t\tdepthTexture !== null &&",
          "\t\t\t\t\t\t\tproperties.has( depthTexture ) &&",
          "\t\t\t\t\t\t\t( renderTarget.width !== depthTexture.image.width || renderTarget.height !== depthTexture.image.height )",
          "\t\t\t\t\t\t) {",
          "",
          "\t\t\t\t\t\t\tthrow new Error( 'WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.' );",
          "",
          "\t\t\t\t\t\t}",
          "",
          "\t\t\t\t\t\t// Swap the depth buffer to the currently attached one",
          "\t\t\t\t\t\ttextures.setupDepthRenderbuffer( renderTarget );",
          "",
          "\t\t\t\t\t}",
          "",
          "\t\t\t\t}",
          "",
          "\t\t\t\tframebuffer = properties.get( renderTarget ).__webglFramebuffer;",
          "",
          "\t\t\t\t_currentViewport.copy( renderTarget.viewport );",
          "\t\t\t\t_currentScissor.copy( renderTarget.scissor );",
          "\t\t\t\t_currentScissorTest = renderTarget.scissorTest;",
          "",
          "\t\t\t} else {",
          "",
          "\t\t\t\t_currentViewport.copy( _viewport ).multiplyScalar( _pixelRatio ).floor();",
          "\t\t\t\t_currentScissor.copy( _scissor ).multiplyScalar( _pixelRatio ).floor();",
          "\t\t\t\t_currentScissorTest = _scissorTest;",
          "",
          "\t\t\t}",
          "",
          "\t\t\tconst framebufferBound = state.bindFramebuffer( _gl.FRAMEBUFFER, framebuffer );",
          "",
          "\t\t\tif ( framebufferBound && useDefaultFramebuffer ) {",
          "",
          "\t\t\t\tstate.drawBuffers( renderTarget, framebuffer );",
          "",
          "\t\t\t}",
          "",
          "\t\t\tstate.viewport( _currentViewport );",
          "\t\t\tstate.scissor( _currentScissor );",
          "\t\t\tstate.setScissorTest( _currentScissorTest );",
          "",
          "\t\t\t_currentMaterialId = -1; // reset current material to ensure correct uniform bindings",
          "",
          "\t\t};",
          "",
        ].join("\n"),
      )
      // Leitura de pixels sem face de cubo (sync + async morto).
      replaceCount(
        "\n\t\t\tif ( renderTarget.isWebGLCubeRenderTarget && activeCubeFaceIndex !== undefined ) {\n\n\t\t\t\tframebuffer = framebuffer[ activeCubeFaceIndex ];\n\n\t\t\t}\n",
        "\n",
        2,
      )
      // resetState sem face/nível.
      replaceCount(
        "\t\t\t_currentActiveCubeFace = 0;\n\t\t\t_currentActiveMipmapLevel = 0;\n",
        "",
        1,
      )
      if (
        /isWebGLCubeRenderTarget|isWebGL3DRenderTarget|isWebGLArrayRenderTarget|getActiveCubeFace|getActiveMipmapLevel|_scratchFrameBuffer|_currentActive|\bactiveCubeFace\b|\bactiveMipmapLevel\b/.test(
          out,
        )
      ) {
        throw new Error(
          "arca-lean-cube-render-target: resíduo de render target cube/3D/array — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Uniforms de material morto fora da saída (Agente 1, enxugamento
 * compensatório): cena e laboratório só criam MeshStandard/Basic/
 * Lambert/Depth/ShaderMaterial (mapa só o `map` das placas e o
 * alphaMap copiado pelo bake do laboratório), mas o WebGLMaterials
 * embarcava o refresh inteiro de phong/toon/matcap/normal/
 * distância/linha/pontos/sprite/sombra/físico (transmissão,
 * clearcoat, sheen, iridescência…) e, dentro do refresh comum/
 * standard, os ramos de bump/normal/displacement/emissive/
 * specular/env/light/ao/roughness/metalness map que nenhum
 * material vivo liga — os shaders desses recursos já saíram pelo
 * dropUnusedShaderChunks, faltava o lado JS que os alimentava.
 * Guarda fail-closed aborta a build se material/mapa morto
 * aparecer em src/**. Fonte/dev/testes legíveis; nenhum conteúdo
 * cortado.
 */
let leanMatGuardDone = false
function leanMaterialUniforms(): Plugin {
  return {
    name: "arca-lean-material-uniforms",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanMatGuardDone) {
        leanMatGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\b(MeshPhongMaterial|MeshToonMaterial|MeshMatcapMaterial|MeshNormalMaterial|MeshPhysicalMaterial|MeshDistanceMaterial|PointsMaterial|LineBasicMaterial|LineDashedMaterial|SpriteMaterial|ShadowMaterial|meshPhongMaterial|meshToonMaterial|meshMatcapMaterial|meshNormalMaterial|meshPhysicalMaterial|meshDistanceMaterial|pointsMaterial|lineBasicMaterial|lineDashedMaterial|spriteMaterial|shadowMaterial|lineSegments|lineLoop|gradientMap|matcap|dashSize|bumpMap|normalMap|displacementMap|emissiveMap|specularMap|lightMap|aoMap|envMap|roughnessMap|metalnessMap)\b|<sprite[\s>]/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-material-uniforms: "${hit[0]}" em src/${name} usa material/mapa dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cuts: Array<[string, string, string]> = [
        // refreshMaterialUniforms: ramos toon e phong.
        [
          "\t\t} else if ( material.isMeshToonMaterial ) {",
          "\t\t} else if ( material.isMeshStandardMaterial ) {",
          "",
        ],
        // Físico dentro do standard + matcap/distância/normal/
        // linha/pontos/sprite/sombra; depth (vivo) fica no stub.
        [
          "\n\t\t\tif ( material.isMeshPhysicalMaterial ) {",
          "\t\t} else if ( material.isShaderMaterial ) {",
          "\n\t\t} else if ( material.isMeshDepthMaterial ) {\n\n" +
            "\t\t\trefreshUniformsCommon( uniforms, material );\n\n",
        ],
        // refreshUniformsCommon: bump/normal/displacement/
        // emissive/specular map (map e alphaMap ficam).
        [
          "\t\tif ( material.bumpMap ) {",
          "\t\tif ( material.alphaTest > 0 ) {",
          "",
        ],
        // Env/light/ao map no fim do refresh comum.
        [
          "\t\tconst materialProperties = properties.get( material );",
          "\n\t}\n\n\tfunction refreshUniformsLine",
          "",
        ],
        // refreshUniformsStandard: metalness/roughness/env map.
        [
          "\t\tif ( material.metalnessMap ) {",
          "\t\tuniforms.roughness.value = material.roughness;",
          "",
        ],
        [
          "\t\tif ( material.roughnessMap ) {",
          "\n\t}\n\n\tfunction refreshUniformsPhysical",
          "",
        ],
        // Funções de refresh dos materiais mortos.
        [
          "\tfunction refreshUniformsLine(",
          "\tfunction refreshUniformsStandard(",
          "",
        ],
        [
          "\tfunction refreshUniformsPhysical(",
          "\treturn {\n\t\trefreshFogUniforms",
          "",
        ],
      ]
      // Cortes ancorados dentro do WebGLMaterials: marcadores como
      // `materialProperties` também existem antes, no renderer.
      const region = out.indexOf("function WebGLMaterials(")
      if (region < 0) {
        throw new Error(
          "arca-lean-material-uniforms: WebGLMaterials não reconhecido — revisar a régua",
        )
      }
      for (const [startMarker, endMarker, stub] of cuts) {
        const start = out.indexOf(startMarker, region)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-material-uniforms: ${startMarker.trim()} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Parâmetros de programa mortos fora da saída (Agente 1,
 * enxugamento compensatório): os shaders/uniforms de envmap,
 * matcap, mapas além de map/alphaMap, físico (clearcoat/sheen/
 * iridescência/transmissão/anisotropia/dispersão), gradiente,
 * alphaHash, batching, skinning, morph, vídeo, extensões de
 * clip/multi-draw, FogExp2, log/reversed depth, alphaToCoverage,
 * dithering, premultipliedAlpha, sizeAttenuation e light probe já
 * saíram nas levas anteriores, mas o WebGLPrograms seguia
 * calculando HAS_* e montando ~70 campos de `parameters` p/ eles,
 * o WebGLProgram seguia com ~90 linhas de prefixo testando esses
 * campos (sempre falsos: nenhum material/cena vivo liga o
 * recurso) e a chave de cache seguia empurrando/testando os
 * mesmos campos. Campo ausente lê `undefined` — o mesmo falso de
 * antes — então prefixo, shader compilado e chave (p/ os campos
 * vivos) não mudam; a única linha mista (USE_COLOR com
 * batchingColor) perde só o termo morto. As funções geradoras de
 * define de envmap/cubeUV/extensão, sem chamador, saem junto.
 * Guarda fail-closed aborta a build se o recurso aparecer em
 * src/** ou se sobrar referência a campo morto na região.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanParamsGuardDone = false
function leanProgramParameters(): Plugin {
  const dead = [
    "extensionClipCullDistance", "extensionMultiDraw", "batching",
    "batchingColor", "instancingMorph", "envMap", "envMapMode",
    "envMapCubeUVHeight", "lightMap", "aoMap", "bumpMap",
    "normalMap", "normalMapObjectSpace", "normalMapTangentSpace",
    "displacementMap", "emissiveMap", "anisotropy", "anisotropyMap",
    "clearcoat", "clearcoatMap", "clearcoatRoughnessMap",
    "clearcoatNormalMap", "dispersion", "iridescence",
    "iridescenceMap", "iridescenceThicknessMap", "specularMap",
    "specularColorMap", "specularIntensityMap", "roughnessMap",
    "metalnessMap", "alphaHash", "transmission", "transmissionMap",
    "thicknessMap", "sheen", "sheenColorMap", "sheenRoughnessMap",
    "matcap", "gradientMap", "skinning", "morphTargets",
    "morphNormals", "morphColors", "morphTargetsCount",
    "morphTextureStride", "morphAttributeCount", "vertexTangents",
    "decodeVideoTexture", "decodeVideoTextureEmissive", "fogExp2",
    "sizeAttenuation", "logarithmicDepthBuffer",
    "reversedDepthBuffer", "alphaToCoverage", "dithering",
    "premultipliedAlpha", "combine", "numLightProbes",
  ]
  const deadAll = [
    ...dead,
    ...dead.filter((d) => d.endsWith("Map")).map((d) => `${d}Uv`),
  ]
  const deadRe = new RegExp(`parameters\\.(${deadAll.join("|")})\\b`)
  return {
    name: "arca-lean-program-parameters",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanParamsGuardDone) {
        leanParamsGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\b(envMap|matcap|gradientMap|alphaHash|BatchedMesh|SkinnedMesh|VideoTexture|FogExp2|alphaToCoverage|dithering|premultipliedAlpha|sizeAttenuation|logarithmicDepthBuffer|reversedDepthBuffer|clearcoat|iridescence|dispersion|transmission|thicknessMap|specularMap|specularColorMap|specularIntensityMap|sheenColor|sheenRoughness|bumpMap|normalMap|displacementMap|emissiveMap|lightMap|aoMap|roughnessMap|metalnessMap|morphTexture|morphTargets|morphNormals|clipCullDistance|multiDraw|LightProbe)\b|(?<!texture\.)\banisotropy\b|scene\.environment/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-program-parameters: "${hit[0]}" em src/${name} usa recurso dado como morto — revisar o corte`,
            )
          }
        }
      }
      const start = code.indexOf("function generateVertexExtensions(")
      const end = code.indexOf("\nfunction WebGLProperties()", start)
      if (start < 0 || end < 0) {
        throw new Error(
          "arca-lean-program-parameters: região WebGLProgram(s) não reconhecida — revisar a régua",
        )
      }
      let region = code.slice(start, end)
      // Funções geradoras sem chamador depois do corte.
      for (const fn of [
        "generateVertexExtensions",
        "generateEnvMapTypeDefine",
        "generateEnvMapModeDefine",
        "generateEnvMapBlendingDefine",
        "generateCubeUVSize",
      ]) {
        const fnStart = region.indexOf(`function ${fn}(`)
        const fnEnd = region.indexOf("\nfunction ", fnStart + 1)
        if (fnStart < 0 || fnEnd < 0) {
          throw new Error(
            `arca-lean-program-parameters: ${fn} não reconhecido — revisar a régua`,
          )
        }
        region = region.slice(0, fnStart) + region.slice(fnEnd + 1)
      }
      // Linha mista viva/morta: USE_COLOR fica sem batchingColor.
      const mixed = " || parameters.batchingColor"
      if (!region.includes(mixed)) {
        throw new Error(
          "arca-lean-program-parameters: linha USE_COLOR não reconhecida — revisar a régua",
        )
      }
      region = region.replace(mixed, "")
      const lines = region.split("\n")
      const kept: string[] = []
      let removed = 0
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()
        // Par da chave de cache: if (parameters.morto) + enable.
        if (
          /^if \( parameters\.\w+ \)$/.test(trimmed) &&
          deadRe.test(trimmed)
        ) {
          i++ // linha do _programLayers.enable(...)
          removed += 2
          continue
        }
        if (
          deadRe.test(line) ||
          new RegExp(`^\\t{3}(${deadAll.join("|")}):`).test(line) ||
          /^\s*(const|let) (environment|envMap|envMapCubeUVHeight|envMapTypeDefine|envMapModeDefine|envMapBlendingDefine|envMapCubeUVSize|customVertexExtensions|IS_BATCHEDMESH|morphAttribute|morphTargetsCount|morphTextureStride)\b/.test(
            line,
          ) ||
          /^\s*if \( geometry\.morphAttributes\./.test(line) ||
          /^\s*const HAS_(?!MAP\b|ALPHAMAP\b|ALPHATEST\b)\w+ =/.test(line) ||
          trimmed === "customVertexExtensions," ||
          /^envMapCubeUVSize \?/.test(trimmed)
        ) {
          removed++
          continue
        }
        kept.push(line)
      }
      region = kept.join("\n")
      if (removed < 180 || deadRe.test(region)) {
        throw new Error(
          `arca-lean-program-parameters: corte suspeito (${removed} linhas, resíduo=${deadRe.test(region)}) — revisar a régua`,
        )
      }
      return { code: code.slice(0, start) + region + code.slice(end), map: null }
    },
  }
}

/**
 * Wireframe fora da saída (Agente 1, enxugamento
 * compensatório): nenhum material da cena nem do laboratório
 * liga `wireframe` (auditado: a palavra não aparece em
 * src/**; o loader GLB próprio só cria standard/basic e o
 * catálogo do scene-canvas não passa a prop), mas o
 * three-vendor embarcava o caminho inteiro — o atributo de
 * índices de arestas do WebGLGeometries
 * (update/getWireframeAttribute + WeakMap + ramo do dispose),
 * o ramo do renderBufferDirect que trocava índice/modo p/
 * LINES com rangeFactor, o nível stateMap[wireframe] dos
 * binding states (getBindingState, campo do estado e os três
 * loops de release/dispose), a cópia p/ o material de sombra
 * (result.wireframe/wireframeLinewidth), o
 * `&& material.wireframe === false` do flatShading nos
 * parâmetros e o setLineWidth do WebGLState com a detecção
 * de versão do GL que só ele usava (o outro chamador era o
 * ramo Line do modo GL, que o leanObjectKinds tira logo
 * depois na lista de plugins; o gl.lineWidth( 1 ) do reset
 * sai junto — ninguém mais muda a largura, ela fica no
 * padrão 1). Com wireframe sempre false, binding state é um
 * só por geometria+programa, índice/modo/drawRange são os de
 * antes e flatShading idem. Guarda fail-closed aborta a
 * build se `wireframe` aparecer em src/**; marcador não
 * reconhecido ou resíduo aborta também. Fonte/dev/testes
 * legíveis; nenhum conteúdo cortado.
 */
let leanWireframeGuardDone = false
function leanWireframe(): Plugin {
  return {
    name: "arca-lean-wireframe",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanWireframeGuardDone) {
        leanWireframeGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(
            /\bwireframe\w*\b/i,
          )
          if (hit) {
            throw new Error(
              `arca-lean-wireframe: "${hit[0]}" em src/${name} usa wireframe dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cut = (startMarker: string, endMarker: string, stub = "") => {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-wireframe: ${startMarker.trim().slice(0, 60)} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end)
      }
      const swap = (from: string, to: string) => {
        const first = out.indexOf(from)
        if (first < 0 || out.indexOf(from, first + 1) >= 0) {
          throw new Error(
            `arca-lean-wireframe: ${from.trim().slice(0, 60)} não reconhecido uma vez só — revisar a régua`,
          )
        }
        out = out.slice(0, first) + to + out.slice(first + from.length)
      }
      // Binding states: um estado só por geometria+programa.
      cut(
        "\tfunction getBindingState( geometry, program, material ) {",
        "\n\tfunction createBindingState( vao ) {",
        [
          "\tfunction getBindingState( geometry, program ) {",
          "",
          "\t\tlet programMap = bindingStates[ geometry.id ];",
          "",
          "\t\tif ( programMap === undefined ) {",
          "",
          "\t\t\tprogramMap = {};",
          "\t\t\tbindingStates[ geometry.id ] = programMap;",
          "",
          "\t\t}",
          "",
          "\t\tlet state = programMap[ program.id ];",
          "",
          "\t\tif ( state === undefined ) {",
          "",
          "\t\t\tstate = createBindingState( createVertexArrayObject() );",
          "\t\t\tprogramMap[ program.id ] = state;",
          "",
          "\t\t}",
          "",
          "\t\treturn state;",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      swap("\t\t\tprogram: null,\n\t\t\twireframe: false,\n", "\t\t\tprogram: null,\n")
      cut(
        "\tfunction dispose() {\n\n\t\treset();",
        "\n\tfunction releaseStatesOfGeometry( geometry ) {",
        [
          "\tfunction dispose() {",
          "",
          "\t\treset();",
          "",
          "\t\tfor ( const geometryId in bindingStates ) {",
          "",
          "\t\t\tconst programMap = bindingStates[ geometryId ];",
          "",
          "\t\t\tfor ( const programId in programMap ) {",
          "",
          "\t\t\t\tdeleteVertexArrayObject( programMap[ programId ].object );",
          "",
          "\t\t\t\tdelete programMap[ programId ];",
          "",
          "\t\t\t}",
          "",
          "\t\t\tdelete bindingStates[ geometryId ];",
          "",
          "\t\t}",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      cut(
        "\tfunction releaseStatesOfGeometry( geometry ) {",
        "\n\tfunction releaseStatesOfProgram( program ) {",
        [
          "\tfunction releaseStatesOfGeometry( geometry ) {",
          "",
          "\t\tif ( bindingStates[ geometry.id ] === undefined ) return;",
          "",
          "\t\tconst programMap = bindingStates[ geometry.id ];",
          "",
          "\t\tfor ( const programId in programMap ) {",
          "",
          "\t\t\tdeleteVertexArrayObject( programMap[ programId ].object );",
          "",
          "\t\t\tdelete programMap[ programId ];",
          "",
          "\t\t}",
          "",
          "\t\tdelete bindingStates[ geometry.id ];",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      cut(
        "\tfunction releaseStatesOfProgram( program ) {",
        "\n\tfunction reset() {",
        [
          "\tfunction releaseStatesOfProgram( program ) {",
          "",
          "\t\tfor ( const geometryId in bindingStates ) {",
          "",
          "\t\t\tconst programMap = bindingStates[ geometryId ];",
          "",
          "\t\t\tif ( programMap[ program.id ] === undefined ) continue;",
          "",
          "\t\t\tdeleteVertexArrayObject( programMap[ program.id ].object );",
          "",
          "\t\t\tdelete programMap[ program.id ];",
          "",
          "\t\t}",
          "",
          "\t}",
          "",
        ].join("\n"),
      )
      swap("\t\tdefaultState.wireframe = false;\n", "")
      // Geometrias: atributo de arestas fora.
      swap(
        "\tconst geometries = {};\n\tconst wireframeAttributes = new WeakMap();\n",
        "\tconst geometries = {};\n",
      )
      cut(
        "\n\t\tconst attribute = wireframeAttributes.get( geometry );",
        "\n\t\tbindingStates.releaseStatesOfGeometry( geometry );",
        "\n",
      )
      cut(
        "\tfunction updateWireframeAttribute( geometry ) {",
        "\n\treturn {\n\n\t\tget: get,",
      )
      swap(
        "\t\tupdate: update,\n\n\t\tgetWireframeAttribute: getWireframeAttribute\n",
        "\t\tupdate: update\n",
      )
      // Parâmetros e material de sombra sem a cópia morta.
      swap(
        "flatShading: ( material.flatShading === true && material.wireframe === false ),",
        "flatShading: ( material.flatShading === true ),",
      )
      swap("\t\tresult.wireframe = material.wireframe;\n", "")
      swap("\t\tresult.wireframeLinewidth = material.wireframeLinewidth;\n", "")
      // Estado: setLineWidth e a detecção de versão que só ele usava.
      swap("\tlet currentLineWidth = null;\n\n", "")
      cut(
        "\tlet lineWidthAvailable = false;\n",
        "\n\tlet currentTextureSlot = null;",
      )
      cut(
        "\tfunction setLineWidth( width ) {",
        "\n\tfunction setPolygonOffset( polygonOffset, factor, units ) {",
      )
      swap("\tgl.lineWidth( 1 );\n\n", "")
      swap("\t\tcurrentLineWidth = null;\n\n", "")
      swap("\t\tsetLineWidth: setLineWidth,\n", "")
      // Desenho: índice, drawRange e modo sempre os de triângulos.
      cut(
        "\t\t\tlet index = geometry.index;\n\t\t\tlet rangeFactor = 1;",
        "\n\t\t\tif ( index !== null ) {",
        [
          "\t\t\tconst index = geometry.index;",
          "",
          "\t\t\tconst drawRange = geometry.drawRange;",
          "\t\t\tconst position = geometry.attributes.position;",
          "",
          "\t\t\tlet drawStart = drawRange.start;",
          "\t\t\tlet drawEnd = drawRange.start + drawRange.count;",
          "",
          "\t\t\tif ( group !== null ) {",
          "",
          "\t\t\t\tdrawStart = Math.max( drawStart, group.start );",
          "\t\t\t\tdrawEnd = Math.min( drawEnd, group.start + group.count );",
          "",
          "\t\t\t}",
          "",
        ].join("\n"),
      )
      cut(
        "\t\t\tif ( object.isMesh ) {\n\n\t\t\t\tif ( material.wireframe === true ) {",
        "\n\t\t\t} else if ( object.isLine ) {",
        "\t\t\tif ( object.isMesh ) {\n\n\t\t\t\trenderer.setMode( _gl.TRIANGLES );\n",
      )
      if (
        /wireframe(?!Geometry)|getWireframeAttribute|updateWireframeAttribute|lineWidthAvailable|currentLineWidth|rangeFactor/i.test(
          out,
        )
      ) {
        throw new Error(
          "arca-lean-wireframe: resíduo de wireframe — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Tipos de objeto mortos fora da saída (Agente 1, enxugamento
 * compensatório): cena e laboratório só põem Mesh/InstancedMesh/
 * Points (estrelas/camadas com ShaderMaterial próprio), Group,
 * luzes e câmera na cena — nenhum Sprite, Line/LineSegments/
 * LineLoop, LOD ou BatchedMesh (auditado: sem classe, material
 * nem elemento JSX desses tipos em src/**, e o catálogo do
 * scene-canvas não os tem). As classes já saíam por tree-shaking,
 * mas o renderer embarcava os ramos delas: projeção de sprite
 * (com Frustum.intersectsSprite e o centro padrão) e de LOD,
 * modo GL de line/sprite, desenho multiDraw do BatchedMesh (os
 * quatro métodos renderMultiDraw* dos buffer renderers, os
 * uniforms batching* e as checagens de troca de programa), o
 * uniform `center` de SpriteMaterial, os shaderIDs de
 * line/dashed/sprite, o ramo BatchedMesh do Object3D.toJSON e
 * os params Line/LOD/Sprite do Raycaster. Mesh/Points seguem
 * pelo mesmo caminho de antes; material de line/sprite já não
 * tinha refresh (leanMaterialUniforms) nem shader
 * (leanShaderLib) e parâmetro batching já não existia
 * (leanProgramParameters). Guarda fail-closed aborta a build se
 * classe/material/elemento morto aparecer em src/**; marcador
 * não reconhecido ou resíduo aborta também. Fonte/dev/testes
 * legíveis; nenhum conteúdo cortado.
 */
let leanKindsGuardDone = false
function leanObjectKinds(): Plugin {
  const guard =
    /\b(SpriteMaterial|LineSegments|LineLoop|LineBasicMaterial|LineDashedMaterial|BatchedMesh)\b|<(sprite|lineSegments|lineLoop|batchedMesh|lOD)[\s>]|import\s*\{[^}]*\b(Sprite|Line|LOD)\b[^}]*\}\s*from\s*["']three["']/
  return {
    name: "arca-lean-object-kinds",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      const isModule = id.includes("/node_modules/three/build/three.module.js")
      const isCore = id.includes("/node_modules/three/build/three.core.js")
      if (!isModule && !isCore) return
      if (!leanKindsGuardDone) {
        leanKindsGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(guard)
          if (hit) {
            throw new Error(
              `arca-lean-object-kinds: "${hit[0]}" em src/${name} usa tipo de objeto dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cut = (startMarker: string, endMarker: string, stub = "") => {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-object-kinds: ${startMarker.trim().slice(0, 60)} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end)
      }
      const swap = (from: string, to: string) => {
        const first = out.indexOf(from)
        if (first < 0 || out.indexOf(from, first + 1) >= 0) {
          throw new Error(
            `arca-lean-object-kinds: ${from.trim().slice(0, 60)} não reconhecido uma vez só — revisar a régua`,
          )
        }
        out = out.slice(0, first) + to + out.slice(first + from.length)
      }
      if (isCore) {
        swap("const _defaultSpriteCenter = /*@__PURE__*/ new Vector2( 0.5, 0.5 );\n", "")
        // Frustum e FrustumArray têm o mesmo intersectsSprite.
        for (let i = 0; i < 2; i++) {
          cut(
            "\n\t/**\n\t * Returns `true` if the given sprite",
            "\n\t/**\n\t * Returns `true` if the given bounding sphere",
          )
        }
        cut("\n\t\tif ( this.isBatchedMesh ) {", "\n\t\t//\n\n\t\tfunction serialize(")
        swap(
          "} else if ( this.isMesh || this.isLine || this.isPoints ) {",
          "} else if ( this.isMesh || this.isPoints ) {",
        )
        swap(
          "\t\tthis.params = {\n\t\t\tMesh: {},\n\t\t\tLine: { threshold: 1 },\n\t\t\tLOD: {},\n\t\t\tPoints: { threshold: 1 },\n\t\t\tSprite: {}\n\t\t};",
          "\t\tthis.params = {\n\t\t\tMesh: {},\n\t\t\tPoints: { threshold: 1 }\n\t\t};",
        )
        if (/intersectsSprite|_defaultSpriteCenter|object\.type = 'BatchedMesh'/.test(out)) {
          throw new Error(
            "arca-lean-object-kinds: resíduo de tipo morto no three.core — revisar a régua",
          )
        }
        return { code: out, map: null }
      }
      // shaderIDs de line/dashed/sprite (sem material vivo).
      swap("\t\tLineBasicMaterial: 'basic',\n\t\tLineDashedMaterial: 'dashed',\n", "")
      swap(
        "\t\tShadowMaterial: 'shadow',\n\t\tSpriteMaterial: 'sprite'\n",
        "\t\tShadowMaterial: 'shadow'\n",
      )
      // Sombra: só mesh/points projetam.
      swap(
        "if ( visible && ( object.isMesh || object.isLine || object.isPoints ) ) {",
        "if ( visible && ( object.isMesh || object.isPoints ) ) {",
      )
      // Modo GL: line/sprite fora, points fica.
      cut(
        "\t\t\t} else if ( object.isLine ) {",
        "\n\t\t\tif ( object.isBatchedMesh ) {",
        "\t\t\t} else if ( object.isPoints ) {\n\n\t\t\t\trenderer.setMode( _gl.POINTS );\n\n\t\t\t}\n",
      )
      // Desenho: multiDraw do BatchedMesh fora, instanced fica.
      cut(
        "\t\t\tif ( object.isBatchedMesh ) {",
        "\t\t\t} else if ( geometry.isInstancedBufferGeometry ) {",
        "\t\t\tif ( object.isInstancedMesh ) {\n\n\t\t\t\trenderer.renderInstances( drawStart, drawCount, object.count );\n\n",
      )
      // compile(): traverse só mesh/points.
      swap(
        "if ( ! ( object.isMesh || object.isPoints || object.isLine || object.isSprite ) ) {",
        "if ( ! ( object.isMesh || object.isPoints ) ) {",
      )
      // projectObject: LOD e sprite fora, mesh/points ficam.
      // O corte LOD→mesh apagava junto o ramo isLight
      // (pushLight/pushShadow) e a cena renderizava preta sem
      // erro de console — smoke visual real em 2026-12-16.
      // Cortar cada ramo morto separadamente preserva as luzes.
      cut(
        "\t\t\t\t} else if ( object.isLOD ) {",
        "\t\t\t\t} else if ( object.isLight ) {",
      )
      cut(
        "\t\t\t\t} else if ( object.isSprite ) {",
        "\t\t\t\t} else if ( object.isMesh || object.isLine || object.isPoints ) {",
      )
      swap(
        "\t\t\t\t} else if ( object.isMesh || object.isLine || object.isPoints ) {",
        "\t\t\t\t} else if ( object.isMesh || object.isPoints ) {",
      )
      // Propriedades batching (parâmetro já morto) e checagens.
      swap("\t\t\tmaterialProperties.batching = parameters.batching;\n", "")
      swap("\t\t\tmaterialProperties.batchingColor = parameters.batchingColor;\n", "")
      cut(
        "\t\t\t\t} else if ( object.isBatchedMesh && materialProperties.batching === false ) {",
        "\t\t\t\t} else if ( object.isInstancedMesh && materialProperties.instancing === false ) {",
      )
      cut(
        "\n\t\t\tif ( object.isBatchedMesh ) {",
        "\n\t\t\tconst morphAttributes = geometry.morphAttributes;",
        "\n",
      )
      cut(
        "\n\t\t\tif ( material.isSpriteMaterial ) {",
        "\n\t\t\t// common matrices",
        "\n",
      )
      // Métodos multiDraw dos dois buffer renderers + atribuições.
      for (const fn of ["renderMultiDrawInstances", "renderMultiDraw"]) {
        let count = 0
        while (out.includes(`\tfunction ${fn}(`)) {
          cut(`\tfunction ${fn}(`, "\n\t//\n")
          count++
        }
        if (count !== 2) {
          throw new Error(
            `arca-lean-object-kinds: ${fn} esperado 2×, achei ${count} — revisar a régua`,
          )
        }
        const assign = `\tthis.${fn} = ${fn};\n`
        if (out.split(assign).length !== 3) {
          throw new Error(
            `arca-lean-object-kinds: atribuição de ${fn} não reconhecida — revisar a régua`,
          )
        }
        out = out.split(assign).join("")
      }
      // extensions só servia ao multiDraw nos buffer renderers.
      swap(
        "function WebGLBufferRenderer( gl, extensions, info ) {",
        "function WebGLBufferRenderer( gl, info ) {",
      )
      swap(
        "function WebGLIndexedBufferRenderer( gl, extensions, info ) {",
        "function WebGLIndexedBufferRenderer( gl, info ) {",
      )
      swap(
        "bufferRenderer = new WebGLBufferRenderer( _gl, extensions, info );",
        "bufferRenderer = new WebGLBufferRenderer( _gl, info );",
      )
      swap(
        "indexedBufferRenderer = new WebGLIndexedBufferRenderer( _gl, extensions, info );",
        "indexedBufferRenderer = new WebGLIndexedBufferRenderer( _gl, info );",
      )
      if (
        /object\.is(Sprite|Line|LOD)\b|object\.isBatchedMesh(?!\s*===)|renderMultiDraw|_multiDraw|'batchingTexture'|intersectsSprite/.test(
          out,
        )
      ) {
        throw new Error(
          "arca-lean-object-kinds: resíduo de tipo morto no three.module — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Resíduo de skinning/morph/envMap/tangentes no setProgram fora
 * da saída (Agente 1, enxugamento compensatório): os parâmetros
 * desses recursos já não existem (leanProgramParameters), o
 * subsistema morph já é stub inerte (leanRendererSubsystems), o
 * envMap já é identidade (leanEnvMaps) e nenhum objeto vivo é
 * SkinnedMesh — o loader GLB próprio recusa skin/morph, o
 * catálogo do scene-canvas não tem skinned nem material gouraud
 * e nenhum material liga normalMap/anisotropy (vertexTangents
 * sempre falso). Mas o renderer embarcava os ramos inteiros:
 * skeleton.update() no WebGLObjects, uniforms bindMatrix/
 * boneTexture, a chamada morphtargets.update, as checagens de
 * troca de programa e as atribuições materialProperties.* dos
 * campos mortos, o envMap/environment do getProgram/setProgram
 * e os blocos gouraud/environmentIntensity. Campo ausente lê
 * undefined — o mesmo falso de antes — então programa, chave de
 * cache e uniforms vivos não mudam; sem chamador, a instância
 * morphtargets e o stub dela saem junto. Guarda fail-closed
 * aborta a build se o recurso aparecer em src/**; marcador não
 * reconhecido ou resíduo aborta também. Fonte/dev/testes
 * legíveis; nenhum conteúdo cortado.
 */
let leanSetProgramGuardDone = false
function leanSetProgramResidue(): Plugin {
  const guard =
    /\b(SkinnedMesh|MeshGouraudMaterial|boneTexture|envMap|normalMap|morphTargetInfluences)\b|(?<!texture\.)\banisotropy\b|scene\.environment|morphAttributes\s*\.\s*(?:position|normal|color)\s*=/
  return {
    name: "arca-lean-set-program-residue",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanSetProgramGuardDone) {
        leanSetProgramGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(guard)
          if (hit) {
            throw new Error(
              `arca-lean-set-program-residue: "${hit[0]}" em src/${name} usa recurso dado como morto — revisar o corte`,
            )
          }
        }
      }
      let out = code
      const cut = (startMarker: string, endMarker: string, stub = "") => {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-set-program-residue: ${startMarker.trim().slice(0, 60)} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + stub + out.slice(end)
      }
      const swap = (from: string, to: string) => {
        const first = out.indexOf(from)
        if (first < 0 || out.indexOf(from, first + 1) >= 0) {
          throw new Error(
            `arca-lean-set-program-residue: ${from.trim().slice(0, 60)} não reconhecido uma vez só — revisar a régua`,
          )
        }
        out = out.slice(0, first) + to + out.slice(first + from.length)
      }
      // WebGLObjects: skeleton.update() de objeto que nunca existe.
      cut("\n\t\tif ( object.isSkinnedMesh ) {", "\n\t\treturn buffergeometry;", "\n")
      // getProgram: environment/envMap mortos, fog fica.
      swap(
        "\t\t\tmaterialProperties.environment = material.isMeshStandardMaterial ? scene.environment : null;\n"
          + "\t\t\tmaterialProperties.fog = scene.fog;\n"
          + "\t\t\tmaterialProperties.envMap = ( material.isMeshStandardMaterial ? cubeuvmaps : cubemaps ).get( material.envMap || materialProperties.environment );\n"
          + "\t\t\tmaterialProperties.envMapRotation = ( materialProperties.environment !== null && material.envMap === null ) ? scene.environmentRotation : material.envMapRotation;\n",
        "\t\t\tmaterialProperties.fog = scene.fog;\n",
      )
      // updateCommonMaterialProperties: campos mortos fora.
      for (const field of [
        "instancingMorph", "skinning", "morphTargets", "morphNormals",
        "morphColors", "morphTargetsCount", "vertexTangents",
      ]) {
        swap(`\t\t\tmaterialProperties.${field} = parameters.${field};\n`, "")
      }
      // setProgram: consts mortas fora (fog/colorSpace/vertexAlphas ficam).
      for (const line of [
        "\t\t\tconst environment = material.isMeshStandardMaterial ? scene.environment : null;\n",
        "\t\t\tconst envMap = ( material.isMeshStandardMaterial ? cubeuvmaps : cubemaps ).get( material.envMap || environment );\n",
        "\t\t\tconst vertexTangents = !! geometry.attributes.tangent && ( !! material.normalMap || material.anisotropy > 0 );\n",
        "\t\t\tconst morphTargets = !! geometry.morphAttributes.position;\n",
        "\t\t\tconst morphNormals = !! geometry.morphAttributes.normal;\n",
        "\t\t\tconst morphColors = !! geometry.morphAttributes.color;\n",
        "\t\t\tconst morphAttribute = geometry.morphAttributes.position || geometry.morphAttributes.normal || geometry.morphAttributes.color;\n",
        "\t\t\tconst morphTargetsCount = ( morphAttribute !== undefined ) ? morphAttribute.length : 0;\n",
      ]) {
        swap(line, "")
      }
      // Checagens de troca de programa dos recursos mortos.
      cut(
        "\t\t\t\t} else if ( object.isSkinnedMesh && materialProperties.skinning === false ) {",
        "\t\t\t\t} else if ( object.isInstancedMesh && materialProperties.instancingColor === true",
      )
      cut(
        "\t\t\t\t} else if ( object.isInstancedMesh && materialProperties.instancingMorph === true",
        "\t\t\t\t} else if ( material.fog === true",
      )
      cut(
        "\t\t\t\t} else if ( materialProperties.vertexTangents !== vertexTangents ) {",
        "\t\t\t\t} else if ( materialProperties.toneMapping !== toneMapping ) {",
      )
      cut(
        "\t\t\t\t} else if ( materialProperties.morphTargetsCount !== morphTargetsCount ) {",
        "\n\t\t\t\t}\n\n\t\t\t} else {",
      )
      // Uniforms de skinning + update morph (stub inerte) fora.
      cut(
        "\n\t\t\t// skinning and morph target uniforms",
        "\n\t\t\tif ( refreshMaterial || materialProperties.receiveShadow",
        "\n",
      )
      // Gouraud/envMapIntensity: material/cena mortos.
      cut(
        "\n\t\t\t// https://github.com/mrdoob/three.js/pull/24467",
        "\n\t\t\tif ( refreshMaterial ) {",
        "\n",
      )
      // Sem chamador, a instância morphtargets sai (o stub do
      // leanRendererSubsystems fica sem referência e o
      // tree-shaking o remove).
      swap(
        "let background, morphtargets, bufferRenderer, indexedBufferRenderer;",
        "let background, bufferRenderer, indexedBufferRenderer;",
      )
      swap("\t\t\tmorphtargets = new WebGLMorphtargets( _gl, capabilities, textures );\n", "")
      if (
        /isSkinnedMesh|morphtargets\.update|materialProperties\.(skinning|morph|instancingMorph|vertexTangents|envMap)|isMeshGouraudMaterial|environmentIntensity/.test(
          out,
        )
      ) {
        throw new Error(
          "arca-lean-set-program-residue: resíduo de recurso morto no three.module — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Métodos mortos do WebGLRenderer fora da saída (Agente 1,
 * enxugamento compensatório): o leanDeadMethods só cobre o
 * three.core.js — o WebGLRenderer mora no three.module.js e
 * embarcava inteiro, inclusive métodos que nenhum caminho do
 * jogo alcança: cópia de textura/framebuffer, leitura assíncrona
 * de render target (a síncrona fica: o bake do laboratório lê
 * pixels com ela), compile/compileAsync (pré-compilar shader;
 * o único chamador interno é o PMREMGenerator, já morto pelo
 * leanEnvMaps e fora no tree-shaking), tesoura (scissor),
 * ordenação customizada da render list, tamanho do drawing
 * buffer direto, initTexture/initRenderTarget, resetState,
 * forceContextRestore (o forceContextLoss fica: laboratório e
 * R3F usam), clearColor/clearDepth/clearStencil avulsos (o
 * clear inteiro fica), setRenderTargetTextures/Framebuffer
 * (único chamador era o WebXRManager, já stub pelo
 * leanWebXRManager antes nesta cadeia) e os getters/setter
 * getContextAttributes/getSize/getViewport/setClearAlpha
 * (getSize só era chamado pelo WebXRManager stub; o
 * getCurrentViewport que o R3F usa e o getClearAlpha do bake
 * ficam). Auditoria: nenhum
 * acesso a membro em src/** (cena + laboratório), nenhum no
 * R3F instalado e nenhum chamador interno vivo no módulo —
 * as três guardas abaixo abortam a build se isso mudar.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanRendererGuardDone = false
function leanRendererMethods(): Plugin {
  const dead = [
    "forceContextRestore", "getDrawingBufferSize",
    "setDrawingBufferSize", "getScissor", "setScissor",
    "getScissorTest", "setScissorTest", "setOpaqueSort",
    "setTransparentSort", "clearColor", "clearDepth",
    "clearStencil", "compile", "compileAsync",
    "readRenderTargetPixelsAsync", "copyFramebufferToTexture",
    "copyTextureToTexture", "setRenderTargetTextures",
    "setRenderTargetFramebuffer", "initRenderTarget",
    "initTexture", "resetState", "getContextAttributes",
    "getSize", "getViewport", "setClearAlpha",
  ]
  return {
    name: "arca-lean-renderer-methods",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanRendererGuardDone) {
        leanRendererGuardDone = true
        // Uso real é acesso a membro, string ou desestruturação;
        // palavra solta em prosa/GLSL não aborta (mesma régua do
        // leanDeadMethods).
        const pattern = new RegExp(
          `(?:\\.|["']|\\{\\s*)(${dead.join("|")})\\b`,
        )
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(pattern)
          if (hit) {
            throw new Error(
              `arca-lean-renderer-methods: "${hit[1]}" em src/${name} usa método do renderer dado como morto — tirar da tabela`,
            )
          }
        }
      }
      const ast: any = parseAst(code)
      const edits: Array<{ start: number; end: number }> = []
      const found = new Set<string>()
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (
          n.type === "ClassDeclaration"
          && n.id?.name === "WebGLRenderer"
        ) {
          for (const el of n.body.body) {
            if (el.type !== "MethodDefinition" || el.kind !== "constructor") {
              continue
            }
            for (const stmt of el.value.body.body) {
              const expr = stmt.type === "ExpressionStatement"
                ? stmt.expression
                : null
              const left = expr?.type === "AssignmentExpression"
                ? expr.left
                : null
              if (
                left?.type === "MemberExpression"
                && left.object?.type === "ThisExpression"
                && !left.computed
                && dead.includes(left.property?.name)
              ) {
                edits.push({ start: stmt.start, end: stmt.end })
                found.add(left.property.name)
              }
            }
          }
        }
        for (const key of Object.keys(n)) {
          if (key !== "start" && key !== "end") visit(n[key])
        }
      }
      visit(ast)
      if (found.size !== dead.length) {
        const missing = dead.filter((name) => !found.has(name))
        throw new Error(
          `arca-lean-renderer-methods: ${missing.join(",")} não reconhecido no WebGLRenderer — revisar a régua`,
        )
      }
      // Chamador interno vivo aborta: só valem os que moram no
      // PMREMGenerator (morto pelo leanEnvMaps), no WebXRManager
      // (stub do leanWebXRManager) ou dentro de método morto
      // (compileAsync chamando compile).
      const spans: Array<[number, number]> = edits.map(
        (edit) => [edit.start, edit.end],
      )
      for (const [startMarker, endMarker] of [
        ["class PMREMGenerator", "\nfunction WebGLCubeUVMaps"],
        ["class WebXRManager", "const _e1 ="],
      ] as const) {
        const start = code.indexOf(startMarker)
        const end = start < 0 ? -1 : code.indexOf(endMarker, start)
        if (start >= 0 && end > start) spans.push([start, end])
      }
      const caller = new RegExp(
        `\\b(?:renderer|_this|this)(?:\\._renderer)?\\.(${dead.join("|")})\\s*\\(`,
        "g",
      )
      let hit: RegExpExecArray | null
      while ((hit = caller.exec(code)) !== null) {
        const at = hit.index
        if (!spans.some(([start, end]) => at >= start && at < end)) {
          throw new Error(
            `arca-lean-renderer-methods: chamador interno vivo de "${hit[1]}" no three.module — revisar a régua`,
          )
        }
      }
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + out.slice(edit.end)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Sombra só PCFSoft no chunk (Agente 1, enxugamento
 * compensatório): o Canvas só liga sombra como booleano
 * (cena: qualidade; laboratório: ligado) e o R3F traduz
 * `true` p/ PCFSoftShadowMap — desligada, nenhum define de
 * tipo é emitido; os renderers de bake nascem com sombra
 * desligada. E só a directional projeta (leanLightsShadow já
 * tirou setup/cache/passe de spot/point/VSM do lado JS). Mas
 * o shadowmap_pars_fragment embarcava os quatro ramos do
 * getShadow (PCF de 17 taps, PCFSoft, VSM e basic), as
 * funções texture2DDistribution/VSMShadow e o par
 * cubeToUV/getPointShadow inteiro — que o pré-processador
 * descartava em todo programa compilado e nenhum chamador
 * vivo alcança (as chamadas de point/spot moram sob
 * NUM_*_LIGHT_SHADOWS > 0, já cortadas pelo
 * dropUnusedShaderChunks). Fica só o trecho vivo, recortado
 * da própria string do three instalado (structs guardados +
 * texture2DCompare + getShadow com o ramo PCFSoft
 * desempacotado, byte a byte); o seletor de tipo vira
 * PCF_SOFT direto (com sombra desligada o define nem é
 * emitido). Guarda fail-closed aborta a build se tipo de
 * sombra morto, shadowMap.type ou shadows em string/objeto
 * aparecer em src/**; marcador não reconhecido ou resíduo
 * aborta também. Fonte/dev/testes legíveis; nenhum conteúdo
 * cortado.
 */
let leanShadowGuardDone = false
function leanShadowChunk(): Plugin {
  const guard =
    /\b(?:PCF|Basic|VSM)ShadowMap\b|shadowMap\.type|shadows\s*=\s*\{\s*\{|shadows\s*=\s*\{[A-Za-z_$][\w$]*\}|shadows\s*=\s*["'](?!soft["'])/
  return {
    name: "arca-lean-shadow-chunk",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanShadowGuardDone) {
        leanShadowGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(guard)
          if (hit) {
            throw new Error(
              `arca-lean-shadow-chunk: "${hit[0]}" em src/${name} usa sombra dada como morta — revisar o corte`,
            )
          }
        }
      }
      const line = code.match(
        /^var shadowmap_pars_fragment = "(.*)";$/m,
      )
      if (!line) {
        throw new Error(
          "arca-lean-shadow-chunk: shadowmap_pars_fragment não reconhecido — revisar a régua",
        )
      }
      const body = line[1]
      const headEnd = body.indexOf("\\tvec2 texture2DDistribution")
      const shadowStart = body.indexOf("\\tfloat getShadow(")
      const pcfStart = body.indexOf(
        "\\t\\t#if defined( SHADOWMAP_TYPE_PCF )",
      )
      const softMarker = "\\t\\t#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\\n"
      const softStart = body.indexOf(softMarker)
      const vsmStart = body.indexOf(
        "\\t\\t#elif defined( SHADOWMAP_TYPE_VSM )",
      )
      const tailStart = body.indexOf(
        "\\t\\t}\\n\\t\\treturn mix( 1.0, shadow, shadowIntensity );",
      )
      const cubeStart = body.indexOf("\\tvec2 cubeToUV(")
      if (
        headEnd < 0 || shadowStart < 0 || pcfStart < 0
        || softStart < 0 || vsmStart < 0 || tailStart < 0
        || cubeStart < 0
      ) {
        throw new Error(
          "arca-lean-shadow-chunk: trechos do pars não reconhecidos — revisar a régua",
        )
      }
      const leanBody =
        body.slice(0, headEnd)
        + body.slice(shadowStart, pcfStart)
        + body.slice(softStart + softMarker.length, vsmStart)
        + body.slice(tailStart, cubeStart)
        + "#endif"
      let out = code.replace(
        line[0],
        `var shadowmap_pars_fragment = "${leanBody}";`,
      )
      const fnStart = out.indexOf("function generateShadowMapTypeDefine(")
      const fnEnd = out.indexOf("\nfunction ", fnStart + 1)
      if (fnStart < 0 || fnEnd < 0) {
        throw new Error(
          "arca-lean-shadow-chunk: generateShadowMapTypeDefine não reconhecido — revisar a régua",
        )
      }
      out = out.slice(0, fnStart)
        + "function generateShadowMapTypeDefine( parameters ) {\n"
        + "\treturn 'SHADOWMAP_TYPE_PCF_SOFT';\n"
        + "}\n"
        + out.slice(fnEnd + 1)
      if (
        /VSMShadow|cubeToUV|getPointShadow|texture2DDistribution|SHADOWMAP_TYPE_(?:PCF|VSM|BASIC)\b|1\.0 \/ 17\.0/.test(leanBody)
        || out.includes("SHADOWMAP_TYPE_BASIC")
      ) {
        throw new Error(
          "arca-lean-shadow-chunk: resíduo de sombra morta — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Tonemapping só ACES na saída (Agente 1, enxugamento
 * compensatório): ninguém em src/** muda `toneMapping` nem usa
 * as props `flat`/`linear` do Canvas — o R3F põe
 * ACESFilmicToneMapping no renderer da cena e do laboratório
 * (e os renderers de bake do laboratório nascem
 * NoToneMapping, que nem inclui o pars). Mas o
 * tonemapping_pars_fragment embarcava as sete funções
 * (Linear/Reinhard/Cineon/ACES/AgX/Neutral/Custom, com as
 * matrizes Rec2020 do AgX) e o getToneMappingFunction, o
 * switch inteiro. Fica só o trecho vivo, recortado da própria
 * string do three instalado (saturate + uniform +
 * RRTAndODTFit + ACESFilmicToneMapping, byte a byte); o
 * seletor vira ACES direto, com o mesmo aviso p/ valor fora
 * do contrato. Guarda fail-closed aborta a build se
 * toneMapping/flat/linear aparecer em src/**; marcador não
 * reconhecido ou resíduo aborta também. Fonte/dev/testes
 * legíveis; nenhum conteúdo cortado.
 */
let leanToneGuardDone = false
function leanToneMapping(): Plugin {
  const guard =
    /\btoneMapping\b|\b(?:Linear|Reinhard|Cineon|AgX|Neutral|Custom)ToneMapping\b|<Canvas[^>]*\b(?:flat|linear)\b/
  return {
    name: "arca-lean-tone-mapping",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanToneGuardDone) {
        leanToneGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(guard)
          if (hit) {
            throw new Error(
              `arca-lean-tone-mapping: "${hit[0]}" em src/${name} muda o tonemapping dado como morto — revisar o corte`,
            )
          }
        }
      }
      const line = code.match(
        /^var tonemapping_pars_fragment = "(.*)";$/m,
      )
      if (!line) {
        throw new Error(
          "arca-lean-tone-mapping: tonemapping_pars_fragment não reconhecido — revisar a régua",
        )
      }
      const body = line[1]
      const prefixEnd = body.indexOf("vec3 LinearToneMapping")
      const acesStart = body.indexOf("vec3 RRTAndODTFit")
      const acesEnd = body.indexOf("const mat3 LINEAR_REC2020")
      if (prefixEnd < 0 || acesStart < 0 || acesEnd < 0) {
        throw new Error(
          "arca-lean-tone-mapping: trechos do pars não reconhecidos — revisar a régua",
        )
      }
      const leanBody =
        body.slice(0, prefixEnd)
        + body.slice(acesStart, acesEnd).replace(/\\n$/, "")
      let out = code.replace(
        line[0],
        `var tonemapping_pars_fragment = "${leanBody}";`,
      )
      const fnStart = out.indexOf("function getToneMappingFunction(")
      const fnEnd = out.indexOf("\nconst _v0", fnStart)
      if (fnStart < 0 || fnEnd < 0) {
        throw new Error(
          "arca-lean-tone-mapping: getToneMappingFunction não reconhecido — revisar a régua",
        )
      }
      out = out.slice(0, fnStart)
        + "function getToneMappingFunction( functionName, toneMapping ) {\n"
        + "\tif ( toneMapping !== ACESFilmicToneMapping ) console.warn( 'THREE.WebGLProgram: Unsupported toneMapping:', toneMapping );\n"
        + "\treturn 'vec3 ' + functionName + '( vec3 color ) { return ACESFilmicToneMapping( color ); }';\n"
        + "}\n"
        + out.slice(fnEnd + 1)
      // Resíduo só no pars/seletor: import/export das constantes
      // segue no módulo e sai no tree-shaking do vendor.
      if (
        /LinearToneMapping|Reinhard|Cineon|AgX|Neutral|Custom|agxDefaultContrastApprox|LINEAR_REC2020/.test(leanBody)
        || out.includes("case ReinhardToneMapping:")
      ) {
        throw new Error(
          "arca-lean-tone-mapping: resíduo de tonemapping morto — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * ShaderLib/UniformsLib mortos fora da saída (Agente 1,
 * enxugamento compensatório): cena e laboratório só criam
 * MeshStandard/Basic/Lambert/Depth/ShaderMaterial e fundo só
 * cor (guardas do leanMaterialUniforms/leanRendererSubsystems;
 * o `<points>` das estrelas/camadas usa ShaderMaterial
 * próprio, não PointsMaterial),
 * mas o ShaderLib embarcava as entradas inteiras de phong/
 * toon/matcap/points/dashed/normal/sprite/background/
 * backgroundCube/cube/equirect/distanceRGBA/shadow — que
 * nenhum shaderID vivo alcança (standard/basic/lambert/depth/
 * physical são os únicos) e cujo único outro leitor, o
 * WebGLBackground, já é stub —, os ~45 uniforms só-físicos do
 * ShaderLib.physical (clearcoat/sheen/iridescência/transmissão/
 * anisotropia/specular…: o standard lê o shader 'physical' sem
 * os defines PHYSICAL/IOR/USE_SPECULAR e o refresh físico já
 * saiu, então nenhum deles é lido nem sobe p/ a GPU) e os
 * grupos do UniformsLib dos mapas mortos (specular/env/ao/
 * light/bump/normal/displacement/emissive/metalness/roughness/
 * gradient/points/sprite), referenciados só pelas entradas
 * mortas e, nas vivas, por linhas que o refresh enxuto já não
 * lê. Ficam common/fog/lights e as entradas basic/lambert/
 * standard/depth/physical, com os mesmos uniforms vivos
 * (diffuse/opacity/map/alphaMap/alphaTest, emissive, roughness,
 * metalness, fog e luzes). Guarda fail-closed aborta a build
 * se material/mapa/fundo morto aparecer em src/** ou se sobrar
 * referência a grupo morto na região. Fonte/dev/testes
 * legíveis; nenhum conteúdo cortado.
 */
let leanShaderLibGuardDone = false
function leanShaderLib(): Plugin {
  const deadGroups = [
    "specularmap", "envmap", "aomap", "lightmap", "bumpmap",
    "normalmap", "displacementmap", "emissivemap",
    "metalnessmap", "roughnessmap", "gradientmap", "points",
    "sprite",
  ]
  return {
    name: "arca-lean-shader-lib",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.module.js")) return
      if (!leanShaderLibGuardDone) {
        leanShaderLibGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\b(MeshPhongMaterial|MeshToonMaterial|MeshMatcapMaterial|MeshNormalMaterial|MeshPhysicalMaterial|MeshDistanceMaterial|PointsMaterial|LineBasicMaterial|LineDashedMaterial|SpriteMaterial|ShadowMaterial|meshPhongMaterial|meshToonMaterial|meshMatcapMaterial|meshNormalMaterial|meshPhysicalMaterial|meshDistanceMaterial|pointsMaterial|lineBasicMaterial|lineDashedMaterial|spriteMaterial|shadowMaterial|specularMap|envMap|aoMap|lightMap|bumpMap|normalMap|displacementMap|emissiveMap|metalnessMap|roughnessMap|gradientMap|matcap|dashSize|envMapIntensity)\b|<(sprite|lineSegments|lineLoop)[\s>]|scene\.background\s*=/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-shader-lib: "${hit[0]}" em src/${name} usa shader/mapa dado como morto — revisar o corte`,
            )
          }
          for (const line of text.split("\n")) {
            if (
              /attach=["']background["']/.test(line)
              && !/<color\b/.test(line)
            ) {
              throw new Error(
                `arca-lean-shader-lib: fundo que não é cor em src/${name} — revisar o corte`,
              )
            }
          }
        }
      }
      const regionStart = code.indexOf("const UniformsLib = {")
      const regionEnd = code.indexOf("\nconst _rgb", regionStart)
      if (regionStart < 0 || regionEnd < 0) {
        throw new Error(
          "arca-lean-shader-lib: região UniformsLib/ShaderLib não reconhecida — revisar a régua",
        )
      }
      let region = code.slice(regionStart, regionEnd)
      const cuts: Array<[string, string, string]> = [
        // Grupos de mapa morto do UniformsLib (contíguos).
        ["\n\tspecularmap: {", "\n\tfog: {", ""],
        ["\n\tpoints: {", "\n};\n\nconst ShaderLib", ""],
        // Entradas mortas do ShaderLib.
        ["\n\tphong: {", "\n\tstandard: {", ""],
        ["\n\ttoon: {", "\n\tdepth: {", ""],
        ["\n\tnormal: {", "\n};\n\nShaderLib.physical", ""],
      ]
      for (const [startMarker, endMarker, stub] of cuts) {
        const start = region.indexOf(startMarker)
        const end = start < 0 ? -1 : region.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-shader-lib: ${startMarker.trim()} não reconhecido — revisar a régua`,
          )
        }
        region = region.slice(0, start) + stub + region.slice(end)
      }
      // Referências aos grupos mortos nas entradas vivas e o
      // envMapIntensity (refresh só com envMap, que é morto).
      let refs = 0
      region = region.replace(
        new RegExp(
          `\\t+UniformsLib\\.(${deadGroups.join("|")}),?\\n`,
          "g",
        ),
        () => {
          refs++
          return ""
        },
      )
      const envIntensity = "\t\t\t\tenvMapIntensity: { value: 1 }\n"
      if (!region.includes(envIntensity) || refs < 15) {
        throw new Error(
          `arca-lean-shader-lib: corte suspeito (${refs} referências) — revisar a régua`,
        )
      }
      region = region.replace(envIntensity, "")
      // Uniforms só-físicos fora: physical = standard enxuto.
      const physStart = region.indexOf("ShaderLib.physical = {")
      if (physStart < 0) {
        throw new Error(
          "arca-lean-shader-lib: ShaderLib.physical não reconhecido — revisar a régua",
        )
      }
      region = region.slice(0, physStart) + [
        "ShaderLib.physical = {",
        "\tuniforms: mergeUniforms( [ ShaderLib.standard.uniforms ] ),",
        "\tvertexShader: ShaderChunk.meshphysical_vert,",
        "\tfragmentShader: ShaderChunk.meshphysical_frag",
        "};",
        "",
      ].join("\n")
      if (
        new RegExp(`UniformsLib\\.(${deadGroups.join("|")})\\b`).test(region)
        || /\b(clearcoat|sheenColor|iridescence|transmission|dashSize|gradientMap|tCube|tEquirect)\b/.test(region)
      ) {
        throw new Error(
          "arca-lean-shader-lib: resíduo de shader morto na região — revisar a régua",
        )
      }
      return {
        code: code.slice(0, regionStart) + region + code.slice(regionEnd),
        map: null,
      }
    },
  }
}

/**
 * Métodos mortos das classes vivas do three fora da saída
 * (Agente 1, enxugamento compensatório): o tree-shaking tira
 * classe inteira sem importador, mas método de classe viva
 * embarca mesmo sem nenhum chamador — Vector4/Color/Object3D/
 * BufferAttribute e afins carregavam ~99 métodos (~20 KB de
 * fonte) que ninguém chama — segunda leva (Agente 1): a
 * cadeia dos já removidos, método cujo único chamador no
 * three era outro método morto da tabela (projectOnVector
 * só via projectOnPlane, setFromSphericalCoords só via
 * setFromSpherical, computeTangents/setXYZW sem chamador
 * nenhum…) — terceira leva (Agente 1): a cadeia seguinte,
 * só o que de fato embarca no three-vendor (distanceToPlane
 * só via intersectPlane, absarc só via arc, setX/hasAttribute
 * só via BatchedMesh/computeTangents, que não embarcam ou já
 * saíram, sRGBToLinear/setFromCenterAndSize sem chamador) —
 * quinta leva (Agente 1): a cadeia seguinte auditada por AST
 * com definição conferida no three-vendor embarcado (nome ou
 * código renomeado): ShapePath.bezierCurveTo/quadraticCurveTo
 * sem chamador nenhum no three (core+module), no src nem nos
 * vendors, e Path.bezierCurveTo/quadraticCurveTo só via os
 * dois do ShapePath — os quatro saem juntos — sexta leva
 * (Agente 1): auditoria por AST + sourcemap do three-vendor
 * embarcado, só método com definição presente na saída e
 * nenhum chamador vivo embarcado: Quaternion.slerpFlat (só
 * animação, que não embarca), Matrix4.transpose/setPosition
 * (transpose do Matrix3 fica: getNormalMatrix chama),
 * Object3D.rotateY e BufferGeometry.rotateY (único chamador
 * no three é HemisphereLightHelper, que não embarca; rotateX/
 * rotateZ ficam, o src usa) — sétima leva (Agente 1): a cadeia
 * seguinte auditada por AST sobre core+module, src e vendors,
 * com definição conferida no three-vendor embarcado:
 * Matrix4.makeRotationY, cujo único chamador no three era
 * BufferGeometry.rotateY (sexta leva); o resto da cadeia é
 * classe que não embarca (animação, BatchedMesh, áudio) —
 * oitava leva (Agente 1): auditoria por AST de chamadores
 * (core+module, src e vendors R3F/its-fine/zustand/
 * suspend-react) com definição conferida no three-vendor
 * embarcado e nenhum chamador vivo embarcado:
 * Object3D.attach (sem chamador; o attach do R3F é função/
 * prop própria) e translateX/translateZ (só XR/PlaneHelper,
 * que não embarcam; translateY já saíra), addScalar de
 * Vector2/3/4/Color (só expandByScalar, já morto, e o
 * transformVertex do Sprite.raycast), setLength de
 * Vector2/Vector4 (o do Vector3 fica: Sphere.union chama),
 * Vector3.setFromMatrixScale e Triangle.getInterpolation
 * (só Sprite.raycast/animação; Sprite não embarca),
 * addUpdateRange de Texture/BufferAttribute/InterleavedBuffer
 * (só BatchedMesh), Layers.enableAll (disableAll fica:
 * getProgramCacheKeyBooleans chama) e Loader.loadAsync/abort
 * + FileLoader/ImageBitmapLoader.abort (só ObjectLoader/
 * deserializeImage, que não embarcam) — nona leva (Agente 1):
 * definição preservada no three-vendor embarcado e nenhum
 * chamador em chunk nenhum (conferido nome a nome no build
 * base): Ray.distanceSqToSegment (só o raycast da Line, que
 * não embarca), Quaternion.multiplyQuaternionsFlat (só
 * animação), Matrix4.copyPosition (só o fundo em cubo, já
 * fora pelo leanRendererSubsystems/leanEnvMaps),
 * clearLayerUpdates de DataArrayTexture/CompressedArrayTexture
 * (upload de array já fora pelo leanTextureUploads) e
 * BufferGeometry.getIndex (só BatchedMesh/EdgesGeometry, que
 * não embarcam) — décima leva (Agente 1): mesma régua,
 * definição no three-vendor embarcado e nenhum chamador em
 * chunk nenhum nem no src: Ray.closestPointToPoint (único
 * chamador no three é o testPoint do raycast de Points, fora
 * pelo leanMorphResidue), Triangle.closestPointToPoint (sem
 * chamador nenhum no three core+module; o getBarycoord que a
 * colisão usa fica) e o setter Texture.needsPMREMUpdate
 * (único chamador é CubeCamera, que não embarca — env map já
 * fora pelo leanEnvMaps; pmremVersion fica zerado, como hoje,
 * e o renderer segue comparando igual) — décima primeira leva
 * (Agente 1): Color.setColorName, já stub inerte do
 * leanColorStyle (nome CSS fora, guarda dele aborta a build se
 * aparecer em src/**) e sem nenhum chamador em chunk nenhum;
 * o setStyle enxuto segue avisando nome desconhecido igual.
 * Nem o próprio
 * three (core+module,
 * sem `.nome` nem nome entre aspas — acesso dinâmico por
 * string conferido), nem src/** (palavra nenhuma: leitura,
 * prop JSX e chave de opção são palavra no src), nem os
 * outros vendors embarcados (R3F/its-fine/zustand/
 * suspend-react conferidos na auditoria). Auditoria por AST
 * sobre o three instalado; a tabela é classe→métodos e a
 * remoção é por AST (MethodDefinition exato, JSDoc órfão sai
 * no minificador). Guarda fail-closed: nome que aparecer em
 * src/** aborta a build (tirar da tabela), e método da
 * tabela não encontrado na classe também aborta —
 * upgrade do three ou método renomeado não passa em silêncio.
 * Ressalva: API pública do three na saída fica sem esses
 * métodos; quem consome é o jogo (GLB é o loader próprio,
 * sem loader genérico que chame método por nome) e o dev/
 * testes seguem com o three inteiro (apply:"build").
 * Nenhum conteúdo do jogo cortado; fonte legível.
 */
let leanDeadGuardDone = false
function leanDeadMethods(): Plugin {
  const dead: Record<string, string[]> = {
    Vector4: ["divide", "setAxisAngleFromRotationMatrix", "setAxisAngleFromQuaternion", "clampScalar", "roundToZero", "clampLength", "subScalar", "setX", "setZ", "setW", "manhattanLength", "addScalar", "setLength"],
    Texture: ["transformUv", "addUpdateRange", "needsPMREMUpdate"],
    SphericalHarmonics3: ["getAt"],
    InstancedMesh: ["setMorphAt", "getMorphAt", "getColorAt"],
    Plane: ["intersectLine", "intersectsLine", "projectPoint", "distanceToSphere", "setFromNormalAndCoplanarPoint", "setFromCoplanarPoints"],
    Color: ["getStyle", "lerpHSL", "lerpColors", "addColors", "setFromVector3", "convertSRGBToLinear", "convertLinearToSRGB", "copySRGBToLinear", "copyLinearToSRGB", "addScalar", "setColorName"],
    Vector3: ["divide", "reflect", "randomDirection", "clampScalar", "clampLength", "roundToZero", "projectOnPlane", "manhattanDistanceTo", "multiplyVectors", "setFromCylindrical", "setFromSpherical", "setFromColor", "subScalar", "setZ", "angleTo", "manhattanLength", "projectOnVector", "setFromSphericalCoords", "setFromCylindricalCoords", "setFromMatrix3Column", "setX", "addScalar", "setFromMatrixScale"],
    PerspectiveCamera: ["setFocalLength", "getViewSize", "getFocalLength", "clearViewOffset", "getEffectiveFOV", "setViewOffset", "getViewBounds", "getFilmHeight"],
    InterleavedBuffer: ["copyAt", "onUpload", "addUpdateRange"],
    Sphere: ["getBoundingBox"],
    Object3D: ["rotateOnWorldAxis", "getWorldQuaternion", "getWorldScale", "setRotationFromMatrix", "setRotationFromAxisAngle", "setRotationFromQuaternion", "setRotationFromEuler", "translateY", "getObjectById", "getObjectsByProperty", "traverseAncestors", "rotateY", "attach", "translateX", "translateZ"],
    Raycaster: ["setFromXRController", "intersectObjects", "intersectObject"],
    Matrix3: ["transposeIntoArray", "extractBasis", "rotate", "makeRotation"],
    Vector2: ["divide", "rotateAround", "clampLength", "clampScalar", "roundToZero", "manhattanDistanceTo", "subScalar", "setX", "angleTo", "manhattanLength", "addScalar", "setLength"],
    BufferAttribute: ["copyAt", "setX", "setZ", "setW", "onUpload", "copyArray", "setXYZW", "addUpdateRange"],
    Triangle: ["setFromAttributeAndIndices", "setFromPointsAndIndices", "getArea", "getMidpoint", "getPlane", "isFrontFacing", "getInterpolation", "closestPointToPoint"],
    Box3: ["intersect", "containsBox", "setFromArray", "setFromCenterAndSize", "expandByVector", "expandByScalar"],
    Matrix4: ["setFromMatrix3", "makeBasis", "extractBasis", "makeShear", "transpose", "setPosition", "makeRotationY", "copyPosition"],
    Quaternion: ["rotateTowards", "angleTo", "slerpFlat", "multiplyQuaternionsFlat"],
    InterleavedBufferAttribute: ["setX", "setZ", "setW", "setXYZW"],
    Float16BufferAttribute: ["setX", "setZ", "setW", "setXYZW"],
    Ray: ["intersectPlane", "distanceToPlane", "distanceSqToSegment", "closestPointToPoint"],
    Box2: ["intersect", "containsBox", "setFromCenterAndSize", "expandByVector", "expandByScalar"],
    Euler: ["reorder", "setFromVector3"],
    OrthographicCamera: ["clearViewOffset", "setViewOffset"],
    Loader: ["setResourcePath", "loadAsync", "abort"],
    Spherical: ["setFromVector3", "makeSafe", "setFromCartesianCoords"],
    Cylindrical: ["setFromVector3", "setFromCartesianCoords"],
    Layers: ["isEnabled", "toggle", "enableAll"],
    BufferGeometry: ["setIndirect", "getIndirect", "clearGroups", "computeTangents", "hasAttribute", "rotateY", "getIndex"],
    Curve: ["updateArcLengths"],
    CurvePath: ["updateArcLengths"],
    Path: ["splineThru", "arc", "absarc", "ellipse", "absellipse", "bezierCurveTo", "quadraticCurveTo"],
    ShapePath: ["bezierCurveTo", "quadraticCurveTo"],
    DataArrayTexture: ["addLayerUpdate", "clearLayerUpdates"],
    CompressedArrayTexture: ["addLayerUpdate", "clearLayerUpdates"],
    Line3: ["distanceSq"],
    FileLoader: ["setMimeType", "abort"],
    ImageUtils: ["sRGBToLinear"],
    ImageBitmapLoader: ["abort"],
  }
  const expected = Object.values(dead).reduce((a, v) => a + v.length, 0)
  return {
    name: "arca-lean-dead-methods",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      if (!leanDeadGuardDone) {
        leanDeadGuardDone = true
        const names = Array.from(new Set(Object.values(dead).flat()))
        // Agente 1 (4ª leva): nome genérico (rotate/toggle/divide/
        // ellipse/reflect/intersect) aparece em src como prosa,
        // variável e GLSL sem ser uso do método — a guarda por
        // palavra abortava falso positivo. Uso real é acesso a
        // membro, string ou desestruturação; qualquer um aborta.
        const pattern = new RegExp(
          `(?:\\.|["']|\\{\\s*)(${names.join("|")})\\b`,
        )
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(pattern)
          if (hit) {
            throw new Error(
              `arca-lean-dead-methods: "${hit[1]}" em src/${name} usa método dado como morto — tirar da tabela`,
            )
          }
        }
      }
      const ast: any = parseAst(code)
      const edits: Array<{ start: number; end: number }> = []
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (n.type === "ClassDeclaration" && n.id && dead[n.id.name]) {
          const wanted = new Set(dead[n.id.name])
          const found = new Set<string>()
          for (const el of n.body.body) {
            if (
              el.type === "MethodDefinition"
              // Setter morto também sai (Texture.needsPMREMUpdate,
              // décima leva); getter não entra na tabela.
              && (el.kind === "method" || el.kind === "set")
              && !el.computed
              && el.key?.type === "Identifier"
              && wanted.has(el.key.name)
            ) {
              // Nome pode ter par estático+instância (Triangle.
              // isFrontFacing): os dois saem, senão o que fica
              // chama o que saiu.
              edits.push({ start: el.start, end: el.end })
              found.add(el.key.name)
            }
          }
          if (found.size !== wanted.size) {
            const missing = Array.from(wanted).filter((w) => !found.has(w))
            throw new Error(
              `arca-lean-dead-methods: ${n.id.name}.${missing.join(",")} não reconhecido — revisar a régua`,
            )
          }
        }
        for (const key of Object.keys(n)) {
          if (key !== "start" && key !== "end") visit(n[key])
        }
      }
      visit(ast)
      if (edits.length < expected) {
        throw new Error(
          `arca-lean-dead-methods: corte suspeito (${edits.length}/${expected} métodos) — revisar a régua`,
        )
      }
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + out.slice(edit.end)
      }
      return { code: out, map: null }
    },
  }
}


/**
 * Serialização JSON do three fora da saída (Agente 1,
 * enxugamento compensatório): nenhuma superfície viva chama
 * `toJSON`/`fromJSON` — cena e laboratório não usam
 * ObjectLoader/MaterialLoader/BufferGeometryLoader (GLB é o
 * loader próprio), o save do jogo é estado puro do núcleo e
 * os `JSON.stringify` de src/** são sobre dado plano
 * (beats, edições, settings), nunca objeto do three. Mas os
 * 83 métodos `toJSON`/`fromJSON` das classes retidas
 * embarcavam inteiros no three-vendor (método de classe não
 * sai por tree-shaking), e os únicos chamadores internos
 * moram dentro dos próprios métodos ou nos loaders JSON já
 * fora da saída. A remoção é por AST (MethodDefinition exato,
 * instância e estático, em qualquer classe do three.core) e
 * roda depois das geometrias/curvas enxutas, p/ os
 * `toJSON`/`fromJSON` dos substitutos saírem junto. Guarda
 * fail-closed aborta a build se `toJSON`/`fromJSON` aparecer
 * em src/** fora de teste, se o corte ficar abaixo do
 * esperado ou se sobrar chamador fora dos métodos removidos
 * e dos loaders. Ressalva declarada: `JSON.stringify` de
 * objeto do three na saída passa a serializar os campos
 * crus, sem o formato do three — nenhum caminho vivo faz
 * isso, e a guarda barra a entrada de um. Fonte/dev/testes
 * seguem com o three inteiro (apply:"build"); nenhum
 * conteúdo do jogo cortado.
 */
let leanJsonGuardDone = false
function leanJsonSerialization(): Plugin {
  return {
    name: "arca-lean-json-serialization",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      if (!leanJsonGuardDone) {
        leanJsonGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8")
            .match(/(?:\.|["']|\{\s*)(toJSON|fromJSON)\b/)
          if (hit) {
            throw new Error(
              `arca-lean-json-serialization: "${hit[1]}" em src/${name} usa serialização JSON do three dada como morta — revisar a régua`,
            )
          }
        }
      }
      const ast: any = parseAst(code)
      const edits: Array<{ start: number; end: number }> = []
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        // Helpers de serialização fora de classe (Extrude/
        // ShapeGeometry): só os `toJSON` removidos chamam.
        if (
          n.type === "FunctionDeclaration"
          && /^toJSON(\$\d+)?$/.test(n.id?.name ?? "")
        ) {
          edits.push({ start: n.start, end: n.end })
        }
        if (n.type === "ClassDeclaration" && n.id) {
          for (const el of n.body.body) {
            if (
              el.type === "MethodDefinition"
              && el.kind === "method"
              && !el.computed
              && el.key?.type === "Identifier"
              && (el.key.name === "toJSON" || el.key.name === "fromJSON")
            ) {
              edits.push({ start: el.start, end: el.end })
            }
          }
        }
        for (const key of Object.keys(n)) {
          if (key !== "start" && key !== "end") visit(n[key])
        }
      }
      visit(ast)
      if (edits.length < 60) {
        throw new Error(
          `arca-lean-json-serialization: corte suspeito (${edits.length} métodos) — revisar a régua`,
        )
      }
      // Chamador interno vivo aborta: só valem os que moram
      // dentro dos métodos removidos ou nos loaders JSON
      // (ObjectLoader/BufferGeometryLoader, fora da saída).
      const spans: Array<[number, number]> = edits.map(
        (edit) => [edit.start, edit.end],
      )
      for (const [startMarker, endMarker] of [
        ["class BufferGeometryLoader", "\nclass ObjectLoader"],
        ["class ObjectLoader", "\nclass ImageBitmapLoader"],
      ] as const) {
        const start = code.indexOf(startMarker)
        const end = start < 0 ? -1 : code.indexOf(endMarker, start)
        if (start >= 0 && end > start) spans.push([start, end])
      }
      const caller = /\.(toJSON|fromJSON)\s*\(/g
      let hit: RegExpExecArray | null
      while ((hit = caller.exec(code)) !== null) {
        const at = hit.index
        if (!spans.some(([start, end]) => at >= start && at < end)) {
          throw new Error(
            `arca-lean-json-serialization: chamador interno vivo de "${hit[1]}" no three.core — revisar a régua`,
          )
        }
      }
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + out.slice(edit.end)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Resíduo de morph + raycast de Points fora da saída (Agente 1,
 * enxugamento compensatório): morph target não existe no jogo
 * nem no laboratório — o loader GLB próprio recusa `targets`,
 * nenhuma geometria procedural cria morphAttributes (guardas do
 * leanRendererSubsystems/dropUnusedShaderChunks já abortam a
 * build se isso aparecer) e o merge só copia o que já existir
 * (nada). Mas o resíduo embarcava inteiro no three-vendor:
 * updateMorphTargets de Mesh/Points (chamado no construtor, só
 * lia Object.keys de {}), o ramo morph de getVertexPosition
 * (raycast da colisão, 3+ vezes/frame), os ramos morph de
 * computeBoundingBox/Sphere, os loops morph de copy/toNonIndexed
 * da BufferGeometry, as cópias de morphTargetInfluences/
 * Dictionary/morphTexture nos copy de Mesh/InstancedMesh e o
 * raycast inteiro de Points + helper testPoint — ninguém
 * raycasta Points: a colisão (SceneCollision) só registra Mesh/
 * InstancedMesh, o sistema de pointer events do R3F nasce
 * desligado (scene-canvas) e nenhum Canvas passa `events`.
 * Substitutos mantêm a superfície e o caminho vivo idênticos:
 * updateMorphTargets/raycast de Points inertes (dictionary/
 * influences seguem undefined, como hoje), getVertexPosition só
 * o fromBufferAttribute que já era o resultado sem morph, e os
 * campos morphAttributes={}/morphTargetsRelative=false/
 * morphTexture=null ficam (merge e renderer leem). Guarda
 * fail-closed aborta a build se morph, params.Points ou
 * `events` em Canvas aparecer em src/**; marcador não
 * reconhecido aborta também. Fonte/dev/testes legíveis; nenhum
 * conteúdo cortado.
 */
let leanMorphGuardDone = false
function leanMorphResidue(): Plugin {
  return {
    name: "arca-lean-morph-residue",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      if (!leanMorphGuardDone) {
        leanMorphGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\bmorphTargetInfluences\b|\bmorphTargetDictionary\b|\bupdateMorphTargets\b|morphAttributes\s*\.\s*(?:position|normal|color)\s*=|params\s*\.\s*Points\b|<Canvas[^>]*\bevents\s*=/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-morph-residue: "${hit[0]}" em src/${name} usa morph/raycast de Points dado como morto — revisar a régua`,
            )
          }
        }
      }
      const ast: any = parseAst(code)
      const edits: Array<{ start: number; end: number; text: string }> = []
      const found = new Set<string>()
      const slice = (node: any) => code.slice(node.start, node.end)
      const visit = (node: unknown, cls: string, method: string): void => {
        if (Array.isArray(node)) {
          node.forEach((child) => visit(child, cls, method))
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (n.type === "FunctionDeclaration" && n.id?.name === "testPoint") {
          edits.push({ start: n.start, end: n.end, text: "" })
          found.add("testPoint")
          return
        }
        if (
          n.type === "VariableDeclaration"
          && n.declarations?.length === 1
          && ["_morphA", "_tempA", "_boxMorphTargets"].includes(
            n.declarations[0].id?.name,
          )
        ) {
          edits.push({ start: n.start, end: n.end, text: "" })
          found.add(n.declarations[0].id.name)
          return
        }
        if (n.type === "ClassDeclaration" && n.id) {
          for (const el of n.body.body) {
            if (
              el.type !== "MethodDefinition"
              || el.kind !== "method"
              || el.computed
              || el.key?.type !== "Identifier"
            ) continue
            const key = `${n.id.name}.${el.key.name}`
            if (
              key === "Mesh.updateMorphTargets"
              || key === "Points.updateMorphTargets"
              || key === "Points.raycast"
            ) {
              edits.push({
                start: el.start,
                end: el.end,
                text: `${el.key.name}() {}`,
              })
              found.add(key)
              continue
            }
            if (key === "Mesh.getVertexPosition") {
              edits.push({
                start: el.start,
                end: el.end,
                text: "getVertexPosition(index, target) {"
                  + "return target.fromBufferAttribute("
                  + "this.geometry.attributes.position, index)}",
              })
              found.add(key)
              continue
            }
            visit(el.value, n.id.name, el.key.name)
          }
          return
        }
        if (cls === "BufferGeometry") {
          if (
            n.type === "VariableDeclaration"
            && n.declarations?.length === 1
            && ["morphAttributesPosition", "morphAttributes"].includes(
              n.declarations[0].id?.name,
            )
          ) {
            edits.push({ start: n.start, end: n.end, text: "" })
            found.add(`BufferGeometry.${method}:decl`)
            return
          }
          if (
            n.type === "IfStatement"
            && n.test?.type === "Identifier"
            && n.test.name === "morphAttributesPosition"
          ) {
            edits.push({ start: n.start, end: n.end, text: "" })
            found.add(`BufferGeometry.${method}:if`)
            return
          }
          if (
            n.type === "ForInStatement"
            && n.right?.type === "Identifier"
            && n.right.name === "morphAttributes"
          ) {
            edits.push({ start: n.start, end: n.end, text: "" })
            found.add(`BufferGeometry.${method}:for`)
            return
          }
          if (
            n.type === "ExpressionStatement"
            && slice(n).includes("morphTargetsRelative =")
          ) {
            edits.push({ start: n.start, end: n.end, text: "" })
            found.add(`BufferGeometry.${method}:relative`)
            return
          }
        }
        if (
          (cls === "Mesh" || cls === "InstancedMesh")
          && method === "copy"
          && n.type === "IfStatement"
          && /morphTargetInfluences|morphTargetDictionary|morphTexture/
            .test(slice(n.test))
        ) {
          edits.push({ start: n.start, end: n.end, text: "" })
          found.add(`${cls}.copy:morph`)
          return
        }
        for (const key of Object.keys(n)) {
          if (key !== "start" && key !== "end") visit(n[key], cls, method)
        }
      }
      visit(ast, "", "")
      const expected = [
        "Mesh.updateMorphTargets",
        "Points.updateMorphTargets",
        "Points.raycast",
        "Mesh.getVertexPosition",
        "testPoint",
        "_morphA",
        "_tempA",
        "_boxMorphTargets",
        "BufferGeometry.computeBoundingBox:decl",
        "BufferGeometry.computeBoundingBox:if",
        "BufferGeometry.computeBoundingSphere:decl",
        "BufferGeometry.computeBoundingSphere:if",
        "BufferGeometry.toNonIndexed:decl",
        "BufferGeometry.toNonIndexed:for",
        "BufferGeometry.toNonIndexed:relative",
        "BufferGeometry.copy:decl",
        "BufferGeometry.copy:for",
        "BufferGeometry.copy:relative",
        "Mesh.copy:morph",
        "InstancedMesh.copy:morph",
      ]
      const missing = expected.filter((key) => !found.has(key))
      if (missing.length > 0) {
        throw new Error(
          `arca-lean-morph-residue: ${missing.join(",")} não reconhecido — revisar a régua`,
        )
      }
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * PointsMaterial e resíduo de fog exponencial fora da saída
 * (Agente 1, enxugamento compensatório): os únicos `<points>`
 * da cena (estrelas e camadas do ambiente) sempre recebem
 * ShaderMaterial próprio como filho, e PointsMaterial já é
 * barrado em src/** pelas guardas do leanMaterialUniforms/
 * leanShaderLib — mas o construtor de Points criava um
 * PointsMaterial padrão, o que retinha a classe inteira no
 * three-vendor mesmo ela sendo trocada antes do primeiro
 * frame. O padrão vira null (a guarda abaixo exige filho
 * material em todo `<points>` e barra `new Points(` sem
 * material declarado) e a classe sai por tree-shaking. No
 * módulo saem junto as entradas mortas do mapa shaderIDs
 * (distance/normal/phong/toon/physical/matcap/points/shadow:
 * nenhum material vivo tem esses tipos; ficam depth/basic/
 * lambert/standard) e o resíduo do FogExp2 que as levas
 * anteriores deixaram — o uniform fogDensity do UniformsLib
 * e o ramo isFogExp2 do refreshFogUniforms (a cena só usa
 * Fog linear, o shader já é só linear pelo
 * dropUnusedShaderChunks e o parâmetro fogExp2 já saiu pelo
 * leanProgramParameters). Guarda fail-closed aborta a build
 * se PointsMaterial/FogExp2 aparecer em src/**, se algum
 * `<points>` ficar sem filho material ou se marcador/resíduo
 * não for reconhecido. Fonte/dev/testes legíveis; nenhum
 * conteúdo cortado.
 */
let leanPointsGuardDone = false
function leanPointsMaterial(): Plugin {
  return {
    name: "arca-lean-points-material",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      const isCore = id.includes("/node_modules/three/build/three.core.js")
      const isModule = id.includes("/node_modules/three/build/three.module.js")
      if (!isCore && !isModule) return
      if (!leanPointsGuardDone) {
        leanPointsGuardDone = true
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const text = readFileSync(new URL(name, srcDir), "utf8")
          const hit = text.match(
            /\b(PointsMaterial|pointsMaterial|FogExp2)\b|new Points\s*\(/,
          )
          if (hit) {
            throw new Error(
              `arca-lean-points-material: "${hit[0]}" em src/${name} usa material/fog dado como morto — revisar o corte`,
            )
          }
          const pointsRe = /<points[\s>]/g
          let m: RegExpExecArray | null
          while ((m = pointsRe.exec(text)) !== null) {
            const window = text.slice(m.index, m.index + 900)
            if (!/shaderMaterial|\{material\}/.test(window)) {
              throw new Error(
                `arca-lean-points-material: <points> sem filho material em src/${name} — o padrão null não vale, revisar a régua`,
              )
            }
          }
        }
      }
      let out = code
      const swap = (from: string, to: string) => {
        const first = out.indexOf(from)
        if (first < 0 || out.indexOf(from, first + 1) >= 0) {
          throw new Error(
            `arca-lean-points-material: ${from.trim().slice(0, 60)} não reconhecido uma vez só — revisar a régua`,
          )
        }
        out = out.slice(0, first) + to + out.slice(first + from.length)
      }
      if (isCore) {
        swap(
          "constructor( geometry = new BufferGeometry(), material = new PointsMaterial() )",
          "constructor( geometry = new BufferGeometry(), material = null )",
        )
        if (/new PointsMaterial\s*\(/.test(out)) {
          throw new Error(
            "arca-lean-points-material: resíduo de PointsMaterial no three.core — revisar a régua",
          )
        }
        return { code: out, map: null }
      }
      // Mapa shaderIDs: só os tipos de material vivos ficam
      // (line/dashed/sprite já saíram pelo leanObjectKinds,
      // antes nesta cadeia).
      for (const line of [
        "\t\tMeshDistanceMaterial: 'distanceRGBA',\n",
        "\t\tMeshNormalMaterial: 'normal',\n",
        "\t\tMeshPhongMaterial: 'phong',\n",
        "\t\tMeshToonMaterial: 'toon',\n",
        "\t\tMeshPhysicalMaterial: 'physical',\n",
        "\t\tMeshMatcapMaterial: 'matcap',\n",
        "\t\tPointsMaterial: 'points',\n",
        "\t\tShadowMaterial: 'shadow'\n",
      ]) {
        swap(line, "")
      }
      // Fog exponencial: uniform e ramo do refresh fora; o
      // Fog linear (near/far/color) fica idêntico.
      swap("\t\tfogDensity: { value: 0.00025 },\n", "")
      swap(
        "\t\t} else if ( fog.isFogExp2 ) {\n\n"
          + "\t\t\tuniforms.fogDensity.value = fog.density;\n\n"
          + "\t\t}\n",
        "\t\t}\n",
      )
      if (
        /'distanceRGBA'|PointsMaterial: 'points'|fogDensity: \{ value|uniforms\.fogDensity/.test(
          out,
        )
      ) {
        throw new Error(
          "arca-lean-points-material: resíduo de material/fog morto no three.module — revisar a régua",
        )
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Torno (lathe) e toro enxutos na saída (Agente 1, enxugamento
 * compensatório): as classes do three embarcam inteiras no
 * three-vendor pelos jarros/potes instanciados das camadas de
 * ambiente, pelo cinto do Noé e pelos chapéus/túnicas/anel do
 * laboratório (vendor) — e não saem por tree-shaking porque os
 * dois lados usam. Os substitutos abaixo são as mesmas
 * geometrias com o miolo compacto:
 * mesmos vértices, normais (inclusive a última, que a classe
 * reaproveita sem normalizar), uvs e índices p/ qualquer perfil,
 * segmentos, phiStart/phiLength — e mesmo `type`, `parameters`,
 * `copy` e `fromJSON`. Só o texto da classe encolhe (JSDoc e
 * variáveis temporárias fora); fonte/dev/testes seguem com a
 * classe inteira do three. Marcador não reconhecido aborta a
 * build em vez de embarcar torno quebrado.
 */
/**
 * MathUtils só com o que a cena/laboratório chamam (Agente 1,
 * enxugamento compensatório): src/** só usa clamp/lerp/degToRad
 * (auditoria nome a nome, inclusive THREE.MathUtils do
 * laboratório) e nenhum chamador interno do three acessa o
 * objeto — os usos internos são funções soltas (generateUUID,
 * denormalize, euclideanModulo), que ficam. Mas o objeto
 * retinha as 21 propriedades mortas e, com elas, as funções
 * que só ele referenciava (mapLinear, pingpong, randFloat,
 * seededRandom, setQuaternionFromProperEuler etc.) no
 * three-vendor. A declaração vira só as três vivas, conferida
 * por AST contra o conjunto exato esperado; as funções mortas
 * saem por tree-shaking e as de uso interno seguem definidas.
 * Guarda fail-closed aborta a build se MathUtils.<morta>,
 * acesso por string ou desestruturação aparecer em src/**.
 * Ressalva declarada: MathUtils.<morta> na saída é undefined —
 * nenhum caminho vivo lê, e a guarda barra a entrada de um.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let leanMathUtilsGuardDone = false
function leanMathUtils(): Plugin {
  const live = ["clamp", "lerp", "degToRad"]
  const dead = [
    "DEG2RAD", "RAD2DEG", "generateUUID", "euclideanModulo",
    "mapLinear", "inverseLerp", "damp", "pingpong", "smoothstep",
    "smootherstep", "randInt", "randFloat", "randFloatSpread",
    "seededRandom", "radToDeg", "isPowerOfTwo", "ceilPowerOfTwo",
    "floorPowerOfTwo", "setQuaternionFromProperEuler",
    "denormalize", "normalize",
  ]
  return {
    name: "arca-lean-math-utils",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      if (!leanMathUtilsGuardDone) {
        leanMathUtilsGuardDone = true
        const names = dead.join("|")
        const pattern = new RegExp(
          `MathUtils\\s*(?:\\.\\s*(?:${names})\\b|\\[\\s*["'](?:${names})["'])`
          + `|\\{[^}]*\\b(?:${names})\\b[^}]*\\}\\s*=\\s*(?:THREE\\.)?MathUtils\\b`,
        )
        const srcDir = new URL("./src/", import.meta.url)
        for (const entry of readdirSync(srcDir, { recursive: true })) {
          const name = String(entry)
          if (!/\.[tj]sx?$/.test(name) || /\.test\./.test(name)) continue
          const hit = readFileSync(new URL(name, srcDir), "utf8").match(pattern)
          if (hit) {
            throw new Error(
              `arca-lean-math-utils: "${hit[0]}" em src/${name} usa MathUtils dado como morto — tirar da tabela`,
            )
          }
        }
      }
      const ast: any = parseAst(code)
      let decl: any = null
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (
          n.type === "VariableDeclaration"
          && n.declarations?.length === 1
          && n.declarations[0].id?.name === "MathUtils"
          && n.declarations[0].init?.type === "ObjectExpression"
        ) {
          if (decl) {
            throw new Error(
              "arca-lean-math-utils: MathUtils declarado duas vezes — revisar a régua",
            )
          }
          decl = n
        }
        for (const key of Object.keys(n)) {
          if (key !== "start" && key !== "end") visit(n[key])
        }
      }
      visit(ast)
      if (!decl) {
        throw new Error(
          "arca-lean-math-utils: declaração do MathUtils não reconhecida — revisar a régua",
        )
      }
      const props = decl.declarations[0].init.properties.map((p: any) => {
        if (
          p.type !== "Property" || p.computed
          || p.key?.type !== "Identifier"
          || p.value?.type !== "Identifier"
          || p.value.name !== p.key.name
        ) {
          throw new Error(
            "arca-lean-math-utils: propriedade do MathUtils fora do molde — revisar a régua",
          )
        }
        return p.key.name as string
      })
      const expected = [...live, ...dead].sort()
      if (JSON.stringify([...props].sort()) !== JSON.stringify(expected)) {
        throw new Error(
          `arca-lean-math-utils: MathUtils com [${props.join(",")}] fora do esperado — revisar a régua`,
        )
      }
      const out = code.slice(0, decl.start)
        + `const MathUtils = { ${live.map((n) => `${n}: ${n}`).join(", ")} };`
        + code.slice(decl.end)
      return { code: out, map: null }
    },
  }
}

function leanLatheTorusGeometry(): Plugin {
  return {
    name: "arca-lean-lathe-torus-geometry",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      const start = code.indexOf("class LatheGeometry extends BufferGeometry {")
      const endMarker =
        "\n}\n\n/**\n * A geometry class for representing an octahedron."
      const end = start < 0 ? -1 : code.indexOf(endMarker, start)
      if (start < 0 || end < 0) {
        throw new Error(
          "arca-lean-lathe-torus-geometry: LatheGeometry não reconhecido — revisar a régua",
        )
      }
      const lean = [
        "class LatheGeometry extends BufferGeometry {",
        "constructor(points=[new Vector2(0,-.5),new Vector2(.5,0),new Vector2(0,.5)],segments=12,phiStart=0,phiLength=Math.PI*2){",
        "super();this.type='LatheGeometry';",
        "this.parameters={points,segments,phiStart,phiLength};",
        "segments=Math.floor(segments);phiLength=clamp(phiLength,0,Math.PI*2);",
        "const n=points.length,idx=[],pos=[],uv=[],nor=[],init=[];",
        "let px=0,py=0;",
        "for(let j=0;j<n;j++){",
        "if(j===n-1){init.push(px,py,0);break}",
        "const dx=points[j+1].x-points[j].x,dy=points[j+1].y-points[j].y;",
        "if(j===0){px=dy;py=-dx;const l=Math.sqrt(px*px+py*py)||1;init.push(px/l,py/l,0)}",
        "else{const sx=dy+px,sy=-dx+py,l=Math.sqrt(sx*sx+sy*sy)||1;init.push(sx/l,sy/l,0);px=dy;py=-dx}}",
        "for(let i=0;i<=segments;i++){",
        "const phi=phiStart+i*(1/segments)*phiLength,sin=Math.sin(phi),cos=Math.cos(phi);",
        "for(let j=0;j<n;j++){",
        "pos.push(points[j].x*sin,points[j].y,points[j].x*cos);",
        "uv.push(i/segments,j/(n-1));",
        "nor.push(init[3*j]*sin,init[3*j+1],init[3*j]*cos)}}",
        "for(let i=0;i<segments;i++)for(let j=0;j<n-1;j++){",
        "const b=j+i*n;idx.push(b,b+n,b+1,b+n+1,b+1,b+n)}",
        "this.setIndex(idx);",
        "this.setAttribute('position',new Float32BufferAttribute(pos,3));",
        "this.setAttribute('uv',new Float32BufferAttribute(uv,2));",
        "this.setAttribute('normal',new Float32BufferAttribute(nor,3))}",
        "copy(source){super.copy(source);this.parameters=Object.assign({},source.parameters);return this}",
        "static fromJSON(data){return new LatheGeometry(data.points,data.segments,data.phiStart,data.phiLength)}",
        "}",
      ].join("\n")
      let out = code.slice(0, start) + lean + code.slice(end + 2)
      const torusStart = out.indexOf("class TorusGeometry extends BufferGeometry {")
      const torusEndMarker =
        "\n}\n\n/**\n * Creates a torus knot"
      const torusEnd = torusStart < 0 ? -1 : out.indexOf(torusEndMarker, torusStart)
      if (torusStart < 0 || torusEnd < 0) {
        throw new Error(
          "arca-lean-lathe-torus-geometry: TorusGeometry não reconhecido — revisar a régua",
        )
      }
      const leanTorus = [
        "class TorusGeometry extends BufferGeometry {",
        "constructor(radius=1,tube=.4,radialSegments=12,tubularSegments=48,arc=Math.PI*2){",
        "super();this.type='TorusGeometry';",
        "this.parameters={radius,tube,radialSegments,tubularSegments,arc};",
        "radialSegments=Math.floor(radialSegments);tubularSegments=Math.floor(tubularSegments);",
        "const idx=[],pos=[],nor=[],uv=[];",
        "for(let j=0;j<=radialSegments;j++)for(let i=0;i<=tubularSegments;i++){",
        "const u=i/tubularSegments*arc,v=j/radialSegments*Math.PI*2,",
        "x=(radius+tube*Math.cos(v))*Math.cos(u),",
        "y=(radius+tube*Math.cos(v))*Math.sin(u),z=tube*Math.sin(v),",
        "nx=x-radius*Math.cos(u),ny=y-radius*Math.sin(u),",
        "l=Math.sqrt(nx*nx+ny*ny+z*z)||1;",
        "pos.push(x,y,z);nor.push(nx/l,ny/l,z/l);uv.push(i/tubularSegments,j/radialSegments)}",
        "for(let j=1;j<=radialSegments;j++)for(let i=1;i<=tubularSegments;i++){",
        "const a=(tubularSegments+1)*j+i-1,b=(tubularSegments+1)*(j-1)+i-1,",
        "c=(tubularSegments+1)*(j-1)+i,d=(tubularSegments+1)*j+i;",
        "idx.push(a,b,d,b,c,d)}",
        "this.setIndex(idx);",
        "this.setAttribute('position',new Float32BufferAttribute(pos,3));",
        "this.setAttribute('normal',new Float32BufferAttribute(nor,3));",
        "this.setAttribute('uv',new Float32BufferAttribute(uv,2))}",
        "copy(source){super.copy(source);this.parameters=Object.assign({},source.parameters);return this}",
        "static fromJSON(data){return new TorusGeometry(data.radius,data.tube,data.radialSegments,data.tubularSegments,data.arc)}",
        "}",
      ].join("\n")
      out = out.slice(0, torusStart) + leanTorus + out.slice(torusEnd + 2)
      return { code: out, map: null }
    },
  }
}

/**
 * Poliedro enxuto na saída (Agente 1, enxugamento compensatório):
 * tetra/octa/icosaedro (poeira/gota, marcador, pedras/nuvens/
 * fumaça) herdam do `PolyhedronGeometry`, que embarcava inteiro
 * no three-vendor. O substituto é a mesma geometria com o miolo
 * compacto: mesma subdivisão (ordem das faces e lerp), mesmo
 * raio (normalizar e multiplicar, nessa ordem), mesmos UVs
 * (azimute/inclinação, correção de polo e de costura) e normais
 * (planas no detalhe 0, suaves acima) p/ qualquer vértice/índice,
 * raio e detalhe — e mesmo `type`, `parameters`, `copy` e
 * `fromJSON` (inclusive o `data.details` da classe original).
 * Fonte/dev/testes seguem com a classe inteira; marcador não
 * reconhecido aborta a build em vez de embarcar poliedro quebrado.
 */
function leanPolyhedronGeometry(): Plugin {
  return {
    name: "arca-lean-polyhedron-geometry",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      const start = code.indexOf("class PolyhedronGeometry extends BufferGeometry {")
      const endMarker =
        "\n}\n\n/**\n * A geometry class for representing a dodecahedron."
      const end = start < 0 ? -1 : code.indexOf(endMarker, start)
      if (start < 0 || end < 0) {
        throw new Error(
          "arca-lean-polyhedron-geometry: PolyhedronGeometry não reconhecido — revisar a régua",
        )
      }
      const lean = [
        "class PolyhedronGeometry extends BufferGeometry {",
        "constructor(vertices=[],indices=[],radius=1,detail=0){",
        "super();this.type='PolyhedronGeometry';",
        "this.parameters={vertices,indices,radius,detail};",
        "const pos=[],uv=[],cols=detail+1,",
        "lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],",
        "push=v=>pos.push(v[0],v[1],v[2]);",
        "for(let i=0;i<indices.length;i+=3){",
        "const f=[0,1,2].map(k=>{const s=indices[i+k]*3;return[vertices[s],vertices[s+1],vertices[s+2]]}),v=[];",
        "for(let a=0;a<=cols;a++){v[a]=[];",
        "const aj=lerp(f[0],f[2],a/cols),bj=lerp(f[1],f[2],a/cols),rows=cols-a;",
        "for(let j=0;j<=rows;j++)v[a][j]=j===0&&a===cols?aj:lerp(aj,bj,j/rows)}",
        "for(let a=0;a<cols;a++)for(let j=0;j<2*(cols-a)-1;j++){const k=Math.floor(j/2);",
        "if(j%2===0){push(v[a][k+1]);push(v[a+1][k]);push(v[a][k])}",
        "else{push(v[a][k+1]);push(v[a+1][k+1]);push(v[a+1][k])}}}",
        "for(let i=0;i<pos.length;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2],",
        "s=1/(Math.sqrt(x*x+y*y+z*z)||1);",
        "pos[i]=x*s*radius;pos[i+1]=y*s*radius;pos[i+2]=z*s*radius}",
        "const azi=(x,z)=>Math.atan2(z,-x);",
        "for(let i=0;i<pos.length;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2];",
        "uv.push(azi(x,z)/2/Math.PI+.5,1-(Math.atan2(-y,Math.sqrt(x*x+z*z))/Math.PI+.5))}",
        "for(let i=0,j=0;i<pos.length;i+=9,j+=6){",
        "const a=azi((pos[i]+pos[i+3]+pos[i+6])*(1/3),(pos[i+2]+pos[i+5]+pos[i+8])*(1/3));",
        "for(let k=0;k<3;k++){const s=j+2*k;",
        "if(a<0&&uv[s]===1)uv[s]-=1;",
        "if(pos[i+3*k]===0&&pos[i+3*k+2]===0)uv[s]=a/2/Math.PI+.5}}",
        "for(let i=0;i<uv.length;i+=6){const x=[uv[i],uv[i+2],uv[i+4]];",
        "if(Math.max(...x)>.9&&Math.min(...x)<.1)",
        "for(let k=0;k<3;k++)if(x[k]<.2)uv[i+2*k]+=1}",
        "this.setAttribute('position',new Float32BufferAttribute(pos,3));",
        "this.setAttribute('normal',new Float32BufferAttribute(pos.slice(),3));",
        "this.setAttribute('uv',new Float32BufferAttribute(uv,2));",
        "if(detail===0)this.computeVertexNormals();else this.normalizeNormals()}",
        "copy(source){super.copy(source);this.parameters=Object.assign({},source.parameters);return this}",
        "static fromJSON(data){return new PolyhedronGeometry(data.vertices,data.indices,data.radius,data.details)}",
        "}",
      ].join("\n")
      return { code: code.slice(0, start) + lean + code.slice(end + 2), map: null }
    },
  }
}

/**
 * Geometrias primitivas enxutas na saída (Agente 1, enxugamento
 * compensatório): caixa/esfera/cilindro/cone/cápsula/plano/círculo
 * são as geometrias mais usadas da cena e do laboratório e
 * embarcavam inteiras no three-vendor. Os substitutos são as
 * mesmas geometrias com o miolo compacto: mesmos vértices,
 * normais (mesma normalização), uvs, índices e grupos (caixa e
 * cilindro, inclusive tampas) p/ qualquer parâmetro — e mesmo
 * `type`, `parameters`, `copy` e `fromJSON`. Fonte/dev/testes
 * seguem com as classes inteiras; marcador não reconhecido aborta
 * a build em vez de embarcar primitiva quebrada.
 */
function leanPrimitiveGeometries(): Plugin {
  const tail = (name: string, args: string) => [
    "this.setIndex(idx);",
    "this.setAttribute('position',new Float32BufferAttribute(pos,3));",
    "this.setAttribute('normal',new Float32BufferAttribute(nor,3));",
    "this.setAttribute('uv',new Float32BufferAttribute(uv,2))}",
    "copy(source){super.copy(source);this.parameters=Object.assign({},source.parameters);return this}",
    `static fromJSON(data){return new ${name}(${args})}`,
    "}",
  ]
  const classes: Array<[string, string, string[]]> = [
    [
      "class BoxGeometry extends BufferGeometry {",
      "\n}\n\n// Uniform Utilities",
      [
        "class BoxGeometry extends BufferGeometry {",
        "constructor(width=1,height=1,depth=1,widthSegments=1,heightSegments=1,depthSegments=1){",
        "super();this.type='BoxGeometry';",
        "this.parameters={width,height,depth,widthSegments,heightSegments,depthSegments};",
        "widthSegments=Math.floor(widthSegments);heightSegments=Math.floor(heightSegments);depthSegments=Math.floor(depthSegments);",
        "const idx=[],pos=[],nor=[],uv=[];let nv=0,gs=0;",
        "[[2,1,0,-1,-1,depth,height,width,depthSegments,heightSegments],",
        "[2,1,0,1,-1,depth,height,-width,depthSegments,heightSegments],",
        "[0,2,1,1,1,width,depth,height,widthSegments,depthSegments],",
        "[0,2,1,1,-1,width,depth,-height,widthSegments,depthSegments],",
        "[0,1,2,1,-1,width,height,depth,widthSegments,heightSegments],",
        "[0,1,2,-1,-1,width,height,-depth,widthSegments,heightSegments]]",
        ".forEach((f,mi)=>{const[u,v,w,ud,vd,wd,ht,dp,gx,gy]=f,sw=wd/gx,sh=ht/gy;",
        "for(let iy=0;iy<=gy;iy++)for(let ix=0;ix<=gx;ix++){",
        "const p=[0,0,0],n=[0,0,0];",
        "p[u]=(ix*sw-wd/2)*ud;p[v]=(iy*sh-ht/2)*vd;p[w]=dp/2;n[w]=dp>0?1:-1;",
        "pos.push(...p);nor.push(...n);uv.push(ix/gx,1-iy/gy)}",
        "let gc=0;",
        "for(let iy=0;iy<gy;iy++)for(let ix=0;ix<gx;ix++){",
        "const a=nv+ix+(gx+1)*iy,b=nv+ix+(gx+1)*(iy+1);",
        "idx.push(a,b,a+1,b,b+1,a+1);gc+=6}",
        "this.addGroup(gs,gc,mi);gs+=gc;nv+=(gx+1)*(gy+1)});",
        ...tail("BoxGeometry", "data.width,data.height,data.depth,data.widthSegments,data.heightSegments,data.depthSegments"),
      ],
    ],
    [
      "class CapsuleGeometry extends BufferGeometry {",
      "\n}\n\n/**\n * A simple shape of Euclidean geometry.",
      [
        "class CapsuleGeometry extends BufferGeometry {",
        "constructor(radius=1,height=1,capSegments=4,radialSegments=8,heightSegments=1){",
        "super();this.type='CapsuleGeometry';",
        "this.parameters={radius,height,capSegments,radialSegments,heightSegments};",
        "height=Math.max(0,height);capSegments=Math.max(1,Math.floor(capSegments));",
        "radialSegments=Math.max(3,Math.floor(radialSegments));heightSegments=Math.max(1,Math.floor(heightSegments));",
        "const idx=[],pos=[],nor=[],uv=[],hh=height/2,cap=Math.PI/2*radius,",
        "total=2*cap+height,nv=capSegments*2+heightSegments,W=radialSegments+1;",
        "for(let iy=0;iy<=nv;iy++){let arc=0,py=0,pr=0,ny=0;",
        "if(iy<=capSegments){const p=iy/capSegments,a=p*Math.PI/2;",
        "py=-hh-radius*Math.cos(a);pr=radius*Math.sin(a);ny=-radius*Math.cos(a);arc=p*cap}",
        "else if(iy<=capSegments+heightSegments){const p=(iy-capSegments)/heightSegments;",
        "py=-hh+p*height;pr=radius;arc=cap+p*height}",
        "else{const p=(iy-capSegments-heightSegments)/capSegments,a=p*Math.PI/2;",
        "py=hh+radius*Math.sin(a);pr=radius*Math.cos(a);ny=radius*Math.sin(a);arc=cap+height+p*cap}",
        "const v=Math.max(0,Math.min(1,arc/total));let uo=0;",
        "if(iy===0)uo=.5/radialSegments;else if(iy===nv)uo=-.5/radialSegments;",
        "for(let ix=0;ix<=radialSegments;ix++){const u=ix/radialSegments,th=u*Math.PI*2,",
        "x=-pr*Math.cos(th),z=pr*Math.sin(th),l=Math.sqrt(x*x+ny*ny+z*z)||1;",
        "pos.push(x,py,z);nor.push(x/l,ny/l,z/l);uv.push(u+uo,v)}",
        "if(iy>0){const prev=(iy-1)*W;",
        "for(let ix=0;ix<radialSegments;ix++){const i1=prev+ix,i3=iy*W+ix;",
        "idx.push(i1,i1+1,i3,i1+1,i3+1,i3)}}}",
        ...tail("CapsuleGeometry", "data.radius,data.height,data.capSegments,data.radialSegments,data.heightSegments"),
      ],
    ],
    [
      "class CircleGeometry extends BufferGeometry {",
      "\n}\n\n/**\n * A geometry class for representing a cylinder.",
      [
        "class CircleGeometry extends BufferGeometry {",
        "constructor(radius=1,segments=32,thetaStart=0,thetaLength=Math.PI*2){",
        "super();this.type='CircleGeometry';",
        "this.parameters={radius,segments,thetaStart,thetaLength};",
        "segments=Math.max(3,segments);",
        "const idx=[],pos=[0,0,0],nor=[0,0,1],uv=[.5,.5];",
        "for(let s=0;s<=segments;s++){const th=thetaStart+s/segments*thetaLength,",
        "x=radius*Math.cos(th),y=radius*Math.sin(th);",
        "pos.push(x,y,0);nor.push(0,0,1);uv.push((x/radius+1)/2,(y/radius+1)/2)}",
        "for(let i=1;i<=segments;i++)idx.push(i,i+1,0);",
        ...tail("CircleGeometry", "data.radius,data.segments,data.thetaStart,data.thetaLength"),
      ],
    ],
    [
      "class CylinderGeometry extends BufferGeometry {",
      "\n}\n\n/**\n * A geometry class for representing a cone.",
      [
        "class CylinderGeometry extends BufferGeometry {",
        "constructor(radiusTop=1,radiusBottom=1,height=1,radialSegments=32,heightSegments=1,openEnded=false,thetaStart=0,thetaLength=Math.PI*2){",
        "super();this.type='CylinderGeometry';",
        "this.parameters={radiusTop,radiusBottom,height,radialSegments,heightSegments,openEnded,thetaStart,thetaLength};",
        "radialSegments=Math.floor(radialSegments);heightSegments=Math.floor(heightSegments);",
        "const idx=[],pos=[],nor=[],uv=[],hh=height/2,slope=(radiusBottom-radiusTop)/height;",
        "let index=0,gs=0,gc=0;",
        "for(let y=0;y<=heightSegments;y++){const v=y/heightSegments,r=v*(radiusBottom-radiusTop)+radiusTop;",
        "for(let x=0;x<=radialSegments;x++){const u=x/radialSegments,th=u*thetaLength+thetaStart,",
        "s=Math.sin(th),c=Math.cos(th),l=Math.sqrt(s*s+slope*slope+c*c)||1;",
        "pos.push(r*s,-v*height+hh,r*c);nor.push(s/l,slope/l,c/l);uv.push(u,1-v);index++}}",
        "const W=radialSegments+1;",
        "for(let x=0;x<radialSegments;x++)for(let y=0;y<heightSegments;y++){",
        "const a=y*W+x,b=(y+1)*W+x;",
        "if(radiusTop>0||y!==0){idx.push(a,b,a+1);gc+=3}",
        "if(radiusBottom>0||y!==heightSegments-1){idx.push(b,b+1,a+1);gc+=3}}",
        "this.addGroup(gs,gc,0);gs+=gc;",
        "const cap=top=>{const cs=index,r=top?radiusTop:radiusBottom,sign=top?1:-1;let g=0;",
        "for(let x=1;x<=radialSegments;x++){pos.push(0,hh*sign,0);nor.push(0,sign,0);uv.push(.5,.5);index++}",
        "const ce=index;",
        "for(let x=0;x<=radialSegments;x++){const th=x/radialSegments*thetaLength+thetaStart,",
        "c=Math.cos(th),s=Math.sin(th);",
        "pos.push(r*s,hh*sign,r*c);nor.push(0,sign,0);uv.push(c*.5+.5,s*.5*sign+.5);index++}",
        "for(let x=0;x<radialSegments;x++){const cc=cs+x,i=ce+x;",
        "if(top)idx.push(i,i+1,cc);else idx.push(i+1,i,cc);g+=3}",
        "this.addGroup(gs,g,top?1:2);gs+=g};",
        "if(openEnded===false){if(radiusTop>0)cap(true);if(radiusBottom>0)cap(false)}",
        ...tail("CylinderGeometry", "data.radiusTop,data.radiusBottom,data.height,data.radialSegments,data.heightSegments,data.openEnded,data.thetaStart,data.thetaLength"),
      ],
    ],
    [
      "class ConeGeometry extends CylinderGeometry {",
      "\n}\n\n/**\n * A polyhedron is a solid",
      [
        "class ConeGeometry extends CylinderGeometry {",
        "constructor(radius=1,height=1,radialSegments=32,heightSegments=1,openEnded=false,thetaStart=0,thetaLength=Math.PI*2){",
        "super(0,radius,height,radialSegments,heightSegments,openEnded,thetaStart,thetaLength);",
        "this.type='ConeGeometry';",
        "this.parameters={radius,height,radialSegments,heightSegments,openEnded,thetaStart,thetaLength}}",
        "static fromJSON(data){return new ConeGeometry(data.radius,data.height,data.radialSegments,data.heightSegments,data.openEnded,data.thetaStart,data.thetaLength)}",
        "}",
      ],
    ],
    [
      "class PlaneGeometry extends BufferGeometry {",
      "\n}\n\n/**\n * A class for generating a two-dimensional ring geometry.",
      [
        "class PlaneGeometry extends BufferGeometry {",
        "constructor(width=1,height=1,widthSegments=1,heightSegments=1){",
        "super();this.type='PlaneGeometry';",
        "this.parameters={width,height,widthSegments,heightSegments};",
        "const gx=Math.floor(widthSegments),gy=Math.floor(heightSegments),idx=[],pos=[],nor=[],uv=[];",
        "for(let iy=0;iy<=gy;iy++)for(let ix=0;ix<=gx;ix++){",
        "pos.push(ix*(width/gx)-width/2,-(iy*(height/gy)-height/2),0);",
        "nor.push(0,0,1);uv.push(ix/gx,1-iy/gy)}",
        "for(let iy=0;iy<gy;iy++)for(let ix=0;ix<gx;ix++){",
        "const a=ix+(gx+1)*iy,b=ix+(gx+1)*(iy+1);idx.push(a,b,a+1,b,b+1,a+1)}",
        ...tail("PlaneGeometry", "data.width,data.height,data.widthSegments,data.heightSegments"),
      ],
    ],
    [
      "class SphereGeometry extends BufferGeometry {",
      "\n}\n\n/**\n * A geometry class for representing an tetrahedron.",
      [
        "class SphereGeometry extends BufferGeometry {",
        "constructor(radius=1,widthSegments=32,heightSegments=16,phiStart=0,phiLength=Math.PI*2,thetaStart=0,thetaLength=Math.PI){",
        "super();this.type='SphereGeometry';",
        "this.parameters={radius,widthSegments,heightSegments,phiStart,phiLength,thetaStart,thetaLength};",
        "widthSegments=Math.max(3,Math.floor(widthSegments));heightSegments=Math.max(2,Math.floor(heightSegments));",
        "const thetaEnd=Math.min(thetaStart+thetaLength,Math.PI),idx=[],pos=[],nor=[],uv=[];",
        "for(let iy=0;iy<=heightSegments;iy++){const v=iy/heightSegments;let uo=0;",
        "if(iy===0&&thetaStart===0)uo=.5/widthSegments;",
        "else if(iy===heightSegments&&thetaEnd===Math.PI)uo=-.5/widthSegments;",
        "for(let ix=0;ix<=widthSegments;ix++){const u=ix/widthSegments,",
        "x=-radius*Math.cos(phiStart+u*phiLength)*Math.sin(thetaStart+v*thetaLength),",
        "y=radius*Math.cos(thetaStart+v*thetaLength),",
        "z=radius*Math.sin(phiStart+u*phiLength)*Math.sin(thetaStart+v*thetaLength),",
        "l=Math.sqrt(x*x+y*y+z*z)||1;",
        "pos.push(x,y,z);nor.push(x/l,y/l,z/l);uv.push(u+uo,1-v)}}",
        "const W=widthSegments+1;",
        "for(let iy=0;iy<heightSegments;iy++)for(let ix=0;ix<widthSegments;ix++){",
        "const a=iy*W+ix+1,b=a-1,c=b+W,d=a+W;",
        "if(iy!==0||thetaStart>0)idx.push(a,b,d);",
        "if(iy!==heightSegments-1||thetaEnd<Math.PI)idx.push(b,c,d)}",
        ...tail("SphereGeometry", "data.radius,data.widthSegments,data.heightSegments,data.phiStart,data.phiLength,data.thetaStart,data.thetaLength"),
      ],
    ],
  ]
  return {
    name: "arca-lean-primitive-geometries",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      let out = code
      for (const [startMarker, endMarker, lean] of classes) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-primitive-geometries: ${startMarker} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + lean.join("\n") + out.slice(end + 2)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Tubo e forma plana enxutos na saída (Agente 1, enxugamento
 * compensatório): TubeGeometry/ShapeGeometry embarcavam inteiros
 * no three-vendor (retidos pelo laboratório e pelo mapa de
 * geometrias) mesmo sem uso direto na cena da arca. Os
 * substitutos são as mesmas geometrias com o miolo compacto:
 * mesmos vértices, normais (mesma normalização), uvs, índices e
 * grupos p/ qualquer caminho/forma — e mesmo `type`,
 * `parameters`, `copy`, `toJSON` e `fromJSON` (inclusive os
 * frames expostos do tubo e o helper `toJSON` de formas, que
 * continua o original). Fonte/dev/testes seguem com as classes
 * inteiras; marcador não reconhecido aborta a build.
 */
function leanTubeShapeGeometries(): Plugin {
  const classes: Array<[string, string, string[]]> = [
    [
      "class ShapeGeometry extends BufferGeometry {",
      "\n}\n\nfunction toJSON( shapes, data ) {",
      [
        "class ShapeGeometry extends BufferGeometry {",
        "constructor(shapes=new Shape([new Vector2(0,.5),new Vector2(-.5,-.5),new Vector2(.5,-.5)]),curveSegments=12){",
        "super();this.type='ShapeGeometry';this.parameters={shapes,curveSegments};",
        "const idx=[],pos=[],nor=[],uv=[];let gs=0,gc=0;",
        "const add=shape=>{const off=pos.length/3,pts=shape.extractPoints(curveSegments),holes=pts.holes;",
        "let v=pts.shape;",
        "if(!ShapeUtils.isClockWise(v))v=v.reverse();",
        "for(let i=0;i<holes.length;i++)if(ShapeUtils.isClockWise(holes[i]))holes[i]=holes[i].reverse();",
        "const faces=ShapeUtils.triangulateShape(v,holes);",
        "for(const h of holes)v=v.concat(h);",
        "for(const p of v){pos.push(p.x,p.y,0);nor.push(0,0,1);uv.push(p.x,p.y)}",
        "for(const f of faces){idx.push(f[0]+off,f[1]+off,f[2]+off);gc+=3}};",
        "if(Array.isArray(shapes))shapes.forEach((s,i)=>{add(s);this.addGroup(gs,gc,i);gs+=gc;gc=0});",
        "else add(shapes);",
        "this.setIndex(idx);",
        "this.setAttribute('position',new Float32BufferAttribute(pos,3));",
        "this.setAttribute('normal',new Float32BufferAttribute(nor,3));",
        "this.setAttribute('uv',new Float32BufferAttribute(uv,2))}",
        "copy(source){super.copy(source);this.parameters=Object.assign({},source.parameters);return this}",
        "toJSON(){const data=super.toJSON();return toJSON(this.parameters.shapes,data)}",
        "static fromJSON(data,shapes){return new ShapeGeometry(data.shapes.map(j=>shapes[j]),data.curveSegments)}",
        "}",
      ],
    ],
    [
      "class TubeGeometry extends BufferGeometry {",
      "\n}\n\n/**\n * Can be used as a helper object to visualize a geometry as a wireframe.",
      [
        "class TubeGeometry extends BufferGeometry {",
        "constructor(path=new QuadraticBezierCurve3(new Vector3(-1,-1,0),new Vector3(-1,1,0),new Vector3(1,1,0)),tubularSegments=64,radius=1,radialSegments=8,closed=false){",
        "super();this.type='TubeGeometry';",
        "this.parameters={path,tubularSegments,radius,radialSegments,closed};",
        "const frames=path.computeFrenetFrames(tubularSegments,closed);",
        "this.tangents=frames.tangents;this.normals=frames.normals;this.binormals=frames.binormals;",
        "const pos=[],nor=[],uv=[],idx=[];let P=new Vector3();",
        "const seg=i=>{P=path.getPointAt(i/tubularSegments,P);",
        "const N=frames.normals[i],B=frames.binormals[i];",
        "for(let j=0;j<=radialSegments;j++){const v=j/radialSegments*Math.PI*2,",
        "sin=Math.sin(v),cos=-Math.cos(v);",
        "let nx=cos*N.x+sin*B.x,ny=cos*N.y+sin*B.y,nz=cos*N.z+sin*B.z;",
        "const s=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);nx*=s;ny*=s;nz*=s;",
        "nor.push(nx,ny,nz);pos.push(P.x+radius*nx,P.y+radius*ny,P.z+radius*nz)}};",
        "for(let i=0;i<tubularSegments;i++)seg(i);",
        "seg(closed?0:tubularSegments);",
        "for(let i=0;i<=tubularSegments;i++)for(let j=0;j<=radialSegments;j++)",
        "uv.push(i/tubularSegments,j/radialSegments);",
        "for(let j=1;j<=tubularSegments;j++)for(let i=1;i<=radialSegments;i++){",
        "const a=(radialSegments+1)*(j-1)+(i-1),b=(radialSegments+1)*j+(i-1),",
        "c=(radialSegments+1)*j+i,d=(radialSegments+1)*(j-1)+i;",
        "idx.push(a,b,d,b,c,d)}",
        "this.setIndex(idx);",
        "this.setAttribute('position',new Float32BufferAttribute(pos,3));",
        "this.setAttribute('normal',new Float32BufferAttribute(nor,3));",
        "this.setAttribute('uv',new Float32BufferAttribute(uv,2))}",
        "copy(source){super.copy(source);this.parameters=Object.assign({},source.parameters);return this}",
        "toJSON(){const data=super.toJSON();data.path=this.parameters.path.toJSON();return data}",
        "static fromJSON(data){return new TubeGeometry(new Curves[data.path.type]().fromJSON(data.path),data.tubularSegments,data.radius,data.radialSegments,data.closed)}",
        "}",
      ],
    ],
  ]
  return {
    name: "arca-lean-tube-shape-geometries",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      let out = code
      for (const [startMarker, endMarker, lean] of classes) {
        const start = out.indexOf(startMarker)
        const end = start < 0 ? -1 : out.indexOf(endMarker, start)
        if (start < 0 || end < 0) {
          throw new Error(
            `arca-lean-tube-shape-geometries: ${startMarker} não reconhecido — revisar a régua`,
          )
        }
        out = out.slice(0, start) + lean.join("\n") + out.slice(end + 2)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * ExtrudeGeometry enxuta na saída (Agente 1, enxugamento
 * compensatório): a classe embarca inteira no three-vendor pela
 * pena extrudada do rig de ave do laboratório
 * (pilgrimage/wildlife/bird-rig) e é a maior das geometrias que
 * sobraram — o substituto é a mesma geometria com o miolo
 * compacto: mesmos vértices, normais (computeVertexNormals sobre
 * os mesmos vértices), uvs, grupos (tampa 0, laterais 1) e mesma
 * ordem de placeholder (bevel de trás, anéis, bevel da frente)
 * p/ qualquer forma/furo, curveSegments, steps, depth, bevel
 * (thickness/size/offset/segments), extrudePath e UVGenerator —
 * e mesmo `type`, `parameters`, `copy`, `toJSON` (helper
 * `toJSON$1` original) e `fromJSON`. O ramo extrudeByPath das
 * laterais do bevel da frente da classe original é inalcançável
 * (path desliga o bevel e a salvaguarda zera bevelSegments) e
 * não entra; todo o resto é a mesma fórmula, na mesma ordem.
 * Marcador não reconhecido aborta a build; fonte/dev/testes
 * seguem com a classe inteira. Nenhum conteúdo cortado.
 * Equivalência travada em lean-extrude-equivalence.test.ts.
 */
function leanExtrudeGeometry(): Plugin {
  const lean = [
    "class ExtrudeGeometry extends BufferGeometry {",
    "constructor(shapes=new Shape([new Vector2(.5,.5),new Vector2(-.5,.5),new Vector2(-.5,-.5),new Vector2(.5,-.5)]),options={}){",
    "super();this.type='ExtrudeGeometry';this.parameters={shapes,options};",
    "const scope=this,verticesArray=[],uvArray=[];",
    "for(const shape of Array.isArray(shapes)?shapes:[shapes])addShape(shape);",
    "this.setAttribute('position',new Float32BufferAttribute(verticesArray,3));",
    "this.setAttribute('uv',new Float32BufferAttribute(uvArray,2));",
    "this.computeVertexNormals();",
    "function addShape(shape){",
    "const placeholder=[];",
    "let {curveSegments=12,steps=1,depth=1,bevelEnabled=true,bevelThickness=.2,bevelSize=bevelThickness-.1,bevelOffset=0,bevelSegments=3,extrudePath,UVGenerator:uvgen=WorldUVGenerator}=options;",
    "let extrudePts,splineTube,binormal,normal,position2;",
    "const extrudeByPath=!!extrudePath;",
    "if(extrudePath){extrudePts=extrudePath.getSpacedPoints(steps);bevelEnabled=false;",
    "splineTube=extrudePath.computeFrenetFrames(steps,false);",
    "binormal=new Vector3();normal=new Vector3();position2=new Vector3()}",
    "if(!bevelEnabled)bevelSegments=bevelThickness=bevelSize=bevelOffset=0;",
    "const shapePoints=shape.extractPoints(curveSegments);",
    "let vertices=shapePoints.shape;const holes=shapePoints.holes;",
    "if(!ShapeUtils.isClockWise(vertices)){vertices=vertices.reverse();",
    "for(let h=0;h<holes.length;h++)if(ShapeUtils.isClockWise(holes[h]))holes[h]=holes[h].reverse()}",
    "function mergeOverlappingPoints(points){",
    "let prevPos=points[0];",
    "for(let i=1;i<=points.length;i++){",
    "const currentIndex=i%points.length,currentPos=points[currentIndex];",
    "const dx=currentPos.x-prevPos.x,dy=currentPos.y-prevPos.y;",
    "const s=Math.max(Math.abs(currentPos.x),Math.abs(currentPos.y),Math.abs(prevPos.x),Math.abs(prevPos.y));",
    "if(dx*dx+dy*dy<=1e-10*1e-10*s*s){points.splice(currentIndex,1);i--;continue}",
    "prevPos=currentPos}}",
    "mergeOverlappingPoints(vertices);holes.forEach(mergeOverlappingPoints);",
    "const contour=vertices;",
    "for(const ahole of holes)vertices=vertices.concat(ahole);",
    "const scalePt2=(pt,vec,size)=>{if(!vec)console.error('THREE.ExtrudeGeometry: vec does not exist');",
    "return pt.clone().addScaledVector(vec,size)};",
    "const vlen=vertices.length;",
    "function getBevelVec(inPt,inPrev,inNext){",
    "const v_prev_x=inPt.x-inPrev.x,v_prev_y=inPt.y-inPrev.y,",
    "v_next_x=inNext.x-inPt.x,v_next_y=inNext.y-inPt.y;",
    "const v_prev_lensq=v_prev_x*v_prev_x+v_prev_y*v_prev_y;",
    "const collinear0=v_prev_x*v_next_y-v_prev_y*v_next_x;",
    "let v_trans_x,v_trans_y,shrink_by;",
    "if(Math.abs(collinear0)>Number.EPSILON){",
    "const v_prev_len=Math.sqrt(v_prev_lensq),",
    "v_next_len=Math.sqrt(v_next_x*v_next_x+v_next_y*v_next_y);",
    "const ptPrevShift_x=inPrev.x-v_prev_y/v_prev_len,ptPrevShift_y=inPrev.y+v_prev_x/v_prev_len;",
    "const ptNextShift_x=inNext.x-v_next_y/v_next_len,ptNextShift_y=inNext.y+v_next_x/v_next_len;",
    "const sf=((ptNextShift_x-ptPrevShift_x)*v_next_y-(ptNextShift_y-ptPrevShift_y)*v_next_x)/",
    "(v_prev_x*v_next_y-v_prev_y*v_next_x);",
    "v_trans_x=ptPrevShift_x+v_prev_x*sf-inPt.x;",
    "v_trans_y=ptPrevShift_y+v_prev_y*sf-inPt.y;",
    "const v_trans_lensq=v_trans_x*v_trans_x+v_trans_y*v_trans_y;",
    "if(v_trans_lensq<=2)return new Vector2(v_trans_x,v_trans_y);",
    "shrink_by=Math.sqrt(v_trans_lensq/2);",
    "}else{",
    "const direction_eq=Math.abs(v_prev_x)>Number.EPSILON",
    "?Math.abs(v_next_x)>Number.EPSILON&&Math.sign(v_prev_x)===Math.sign(v_next_x)",
    ":Math.sign(v_prev_y)===Math.sign(v_next_y);",
    "if(direction_eq){v_trans_x=-v_prev_y;v_trans_y=v_prev_x;shrink_by=Math.sqrt(v_prev_lensq)}",
    "else{v_trans_x=v_prev_x;v_trans_y=v_prev_y;shrink_by=Math.sqrt(v_prev_lensq/2)}}",
    "return new Vector2(v_trans_x/shrink_by,v_trans_y/shrink_by)}",
    "const movements=pts=>pts.map((p,i)=>getBevelVec(p,",
    "pts[(i+pts.length-1)%pts.length],pts[(i+1)%pts.length]));",
    "const contourMovements=movements(contour),holesMovements=holes.map(movements);",
    "const verticesMovements=contourMovements.concat(...holesMovements);",
    "const v=(x,y,z)=>placeholder.push(x,y,z);",
    "const bevelPts=(pts,movs,bs,z,out)=>{for(let i=0;i<pts.length;i++){",
    "const vert=scalePt2(pts[i],movs[i],bs);v(vert.x,vert.y,z);if(out)out.push(vert)}};",
    "let faces;",
    "if(bevelSegments===0)faces=ShapeUtils.triangulateShape(contour,holes);",
    "else{const contracted=[],expanded=[];",
    "for(let b=0;b<bevelSegments;b++){",
    "const t=b/bevelSegments,z=bevelThickness*Math.cos(t*Math.PI/2),",
    "bs=bevelSize*Math.sin(t*Math.PI/2)+bevelOffset;",
    "bevelPts(contour,contourMovements,bs,-z,t===0?contracted:null);",
    "holes.forEach((ahole,h)=>{const one=[];",
    "bevelPts(ahole,holesMovements[h],bs,-z,t===0?one:null);",
    "if(t===0)expanded.push(one)})}",
    "faces=ShapeUtils.triangulateShape(contracted,expanded)}",
    "const flen=faces.length,bs=bevelSize+bevelOffset;",
    "for(let s=0;s<=steps;s++)for(let i=0;i<vlen;i++){",
    "const vert=bevelEnabled?scalePt2(vertices[i],verticesMovements[i],bs):vertices[i];",
    "if(!extrudeByPath)v(vert.x,vert.y,s===0?0:depth/steps*s);",
    "else{normal.copy(splineTube.normals[s]).multiplyScalar(vert.x);",
    "binormal.copy(splineTube.binormals[s]).multiplyScalar(vert.y);",
    "position2.copy(extrudePts[s]).add(normal).add(binormal);",
    "v(position2.x,position2.y,position2.z)}}",
    "for(let b=bevelSegments-1;b>=0;b--){",
    "const t=b/bevelSegments,z=bevelThickness*Math.cos(t*Math.PI/2),",
    "bs2=bevelSize*Math.sin(t*Math.PI/2)+bevelOffset;",
    "bevelPts(contour,contourMovements,bs2,depth+z,null);",
    "holes.forEach((ahole,h)=>bevelPts(ahole,holesMovements[h],bs2,depth+z,null))}",
    "const addVertex=index=>verticesArray.push(",
    "placeholder[index*3],placeholder[index*3+1],placeholder[index*3+2]);",
    "const addUV=vector2=>uvArray.push(vector2.x,vector2.y);",
    "function f3(a,b,c){addVertex(a);addVertex(b);addVertex(c);",
    "const nextIndex=verticesArray.length/3;",
    "const uvs=uvgen.generateTopUV(scope,verticesArray,nextIndex-3,nextIndex-2,nextIndex-1);",
    "addUV(uvs[0]);addUV(uvs[1]);addUV(uvs[2])}",
    "function f4(a,b,c,d){addVertex(a);addVertex(b);addVertex(d);",
    "addVertex(b);addVertex(c);addVertex(d);",
    "const nextIndex=verticesArray.length/3;",
    "const uvs=uvgen.generateSideWallUV(scope,verticesArray,",
    "nextIndex-6,nextIndex-3,nextIndex-2,nextIndex-1);",
    "addUV(uvs[0]);addUV(uvs[1]);addUV(uvs[3]);",
    "addUV(uvs[1]);addUV(uvs[2]);addUV(uvs[3])}",
    "let start=verticesArray.length/3;",
    "if(bevelEnabled){",
    "for(let i=0;i<flen;i++){const face=faces[i];f3(face[2],face[1],face[0])}",
    "const offset=vlen*(steps+bevelSegments*2);",
    "for(let i=0;i<flen;i++){const face=faces[i];",
    "f3(face[0]+offset,face[1]+offset,face[2]+offset)}",
    "}else{",
    "for(let i=0;i<flen;i++){const face=faces[i];f3(face[2],face[1],face[0])}",
    "for(let i=0;i<flen;i++){const face=faces[i];",
    "f3(face[0]+vlen*steps,face[1]+vlen*steps,face[2]+vlen*steps)}}",
    "scope.addGroup(start,verticesArray.length/3-start,0);",
    "start=verticesArray.length/3;",
    "const sidewalls=(pts,off)=>{",
    "for(let i=pts.length-1;i>=0;i--){",
    "let k=i-1;if(k<0)k=pts.length-1;",
    "for(let s=0,sl=steps+bevelSegments*2;s<sl;s++){",
    "const slen1=vlen*s,slen2=vlen*(s+1);",
    "f4(off+i+slen1,off+k+slen1,off+k+slen2,off+i+slen2)}}};",
    "let layeroffset=0;",
    "sidewalls(contour,layeroffset);layeroffset+=contour.length;",
    "for(const ahole of holes){sidewalls(ahole,layeroffset);layeroffset+=ahole.length}",
    "scope.addGroup(start,verticesArray.length/3-start,1);",
    "}}",
    "copy(source){super.copy(source);",
    "this.parameters=Object.assign({},source.parameters);return this}",
    "toJSON(){const data=super.toJSON();",
    "return toJSON$1(this.parameters.shapes,this.parameters.options,data)}",
    "static fromJSON(data,shapes){",
    "const geometryShapes=data.shapes.map(j=>shapes[j]);",
    "const extrudePath=data.options.extrudePath;",
    "if(extrudePath!==undefined)",
    "data.options.extrudePath=new Curves[extrudePath.type]().fromJSON(extrudePath);",
    "return new ExtrudeGeometry(geometryShapes,data.options)}",
    "}",
  ]
  return {
    name: "arca-lean-extrude-geometry",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      const startMarker = "class ExtrudeGeometry extends BufferGeometry {"
      const endMarker = "\n}\n\nconst WorldUVGenerator = {"
      const start = code.indexOf(startMarker)
      const end = start < 0 ? -1 : code.indexOf(endMarker, start)
      if (start < 0 || end < 0) {
        throw new Error(
          `arca-lean-extrude-geometry: ${startMarker} não reconhecido — revisar a régua`,
        )
      }
      return {
        code: code.slice(0, start) + lean.join("\n") + code.slice(end + 2),
        map: null,
      }
    },
  }
}

/**
 * Curve base + Ellipse/Arc/CatmullRom enxutas na saída (Agente 1,
 * enxugamento compensatório): as classes embarcavam inteiras no
 * three-vendor (Path/Shape do laboratório e da pena extrudada,
 * Tube/Extrude chamando getPointAt/getSpacedPoints/
 * computeFrenetFrames, absarc/absellipse criando Ellipse/Arc).
 * Os substitutos são as mesmas classes com o miolo compacto:
 * mesmos pontos/comprimentos/tangentes/frames (mesma ordem de
 * operações, cache de arcLengths, busca binária e normalização
 * de ângulo idênticos), mesmo `type`, flags, `copy`, `clone`,
 * `toJSON` e `fromJSON`. `updateArcLengths` entra no substituto
 * e sai pelo leanDeadMethods, como já saía da classe original.
 * Marcador não reconhecido aborta a build; fonte/dev/testes
 * seguem com as classes inteiras. Nenhum conteúdo cortado.
 */
function leanCurve(): Plugin {
  const lean = [
    "class Curve {",
    "constructor(){this.type='Curve';this.arcLengthDivisions=200;",
    "this.needsUpdate=false;this.cacheArcLengths=null}",
    "getPoint(){console.warn('THREE.Curve: .getPoint() not implemented.')}",
    "getPointAt(u,t){return this.getPoint(this.getUtoTmapping(u),t)}",
    "getPoints(d=5){const p=[];for(let i=0;i<=d;i++)",
    "p.push(this.getPoint(i/d));return p}",
    "getSpacedPoints(d=5){const p=[];for(let i=0;i<=d;i++)",
    "p.push(this.getPointAt(i/d));return p}",
    "getLength(){const l=this.getLengths();return l[l.length-1]}",
    "getLengths(d=this.arcLengthDivisions){",
    "if(this.cacheArcLengths&&this.cacheArcLengths.length===d+1",
    "&&!this.needsUpdate)return this.cacheArcLengths;",
    "this.needsUpdate=false;const c=[0];let last=this.getPoint(0),sum=0;",
    "for(let p=1;p<=d;p++){const cur=this.getPoint(p/d);",
    "sum+=cur.distanceTo(last);c.push(sum);last=cur}",
    "this.cacheArcLengths=c;return c}",
    "updateArcLengths(){this.needsUpdate=true;this.getLengths()}",
    "getUtoTmapping(u,distance=null){const a=this.getLengths(),il=a.length,",
    "target=distance?distance:u*a[il-1];let low=0,high=il-1,i;",
    "while(low<=high){i=Math.floor(low+(high-low)/2);",
    "const cmp=a[i]-target;",
    "if(cmp<0)low=i+1;else if(cmp>0)high=i-1;else{high=i;break}}",
    "i=high;if(a[i]===target)return i/(il-1);const before=a[i];",
    "return(i+(target-before)/(a[i+1]-before))/(il-1)}",
    "getTangent(t,target){let t1=t-.0001,t2=t+.0001;",
    "if(t1<0)t1=0;if(t2>1)t2=1;",
    "const p1=this.getPoint(t1),p2=this.getPoint(t2),",
    "tan=target||(p1.isVector2?new Vector2():new Vector3());",
    "tan.copy(p2).sub(p1).normalize();return tan}",
    "getTangentAt(u,t){return this.getTangent(this.getUtoTmapping(u),t)}",
    "computeFrenetFrames(segments,closed=false){",
    "const normal=new Vector3(),tangents=[],normals=[],binormals=[],",
    "vec=new Vector3(),mat=new Matrix4();",
    "for(let i=0;i<=segments;i++)",
    "tangents[i]=this.getTangentAt(i/segments,new Vector3());",
    "normals[0]=new Vector3();binormals[0]=new Vector3();",
    "let min=Number.MAX_VALUE;",
    "const tx=Math.abs(tangents[0].x),ty=Math.abs(tangents[0].y),",
    "tz=Math.abs(tangents[0].z);",
    "if(tx<=min){min=tx;normal.set(1,0,0)}",
    "if(ty<=min){min=ty;normal.set(0,1,0)}",
    "if(tz<=min)normal.set(0,0,1);",
    "vec.crossVectors(tangents[0],normal).normalize();",
    "normals[0].crossVectors(tangents[0],vec);",
    "binormals[0].crossVectors(tangents[0],normals[0]);",
    "for(let i=1;i<=segments;i++){",
    "normals[i]=normals[i-1].clone();binormals[i]=binormals[i-1].clone();",
    "vec.crossVectors(tangents[i-1],tangents[i]);",
    "if(vec.length()>Number.EPSILON){vec.normalize();",
    "const theta=Math.acos(clamp(tangents[i-1].dot(tangents[i]),-1,1));",
    "normals[i].applyMatrix4(mat.makeRotationAxis(vec,theta))}",
    "binormals[i].crossVectors(tangents[i],normals[i])}",
    "if(closed===true){",
    "let theta=Math.acos(clamp(normals[0].dot(normals[segments]),-1,1));",
    "theta/=segments;",
    "if(tangents[0].dot(vec.crossVectors(normals[0],normals[segments]))>0)",
    "theta=-theta;",
    "for(let i=1;i<=segments;i++){",
    "normals[i].applyMatrix4(mat.makeRotationAxis(tangents[i],theta*i));",
    "binormals[i].crossVectors(tangents[i],normals[i])}}",
    "return{tangents,normals,binormals}}",
    "clone(){return new this.constructor().copy(this)}",
    "copy(source){this.arcLengthDivisions=source.arcLengthDivisions;",
    "return this}",
    "toJSON(){return{metadata:{version:4.7,type:'Curve',",
    "generator:'Curve.toJSON'},",
    "arcLengthDivisions:this.arcLengthDivisions,type:this.type}}",
    "fromJSON(json){this.arcLengthDivisions=json.arcLengthDivisions;",
    "return this}",
    "}",
  ]
  const leanEllipse = [
    "class EllipseCurve extends Curve {",
    "constructor(aX=0,aY=0,xRadius=1,yRadius=1,aStartAngle=0,",
    "aEndAngle=Math.PI*2,aClockwise=false,aRotation=0){super();",
    "this.isEllipseCurve=true;this.type='EllipseCurve';",
    "this.aX=aX;this.aY=aY;this.xRadius=xRadius;this.yRadius=yRadius;",
    "this.aStartAngle=aStartAngle;this.aEndAngle=aEndAngle;",
    "this.aClockwise=aClockwise;this.aRotation=aRotation}",
    "getPoint(t,point=new Vector2()){const twoPi=Math.PI*2;",
    "let delta=this.aEndAngle-this.aStartAngle;",
    "const same=Math.abs(delta)<Number.EPSILON;",
    "while(delta<0)delta+=twoPi;",
    "while(delta>twoPi)delta-=twoPi;",
    "if(delta<Number.EPSILON)delta=same?0:twoPi;",
    "if(this.aClockwise===true&&!same)",
    "delta=delta===twoPi?-twoPi:delta-twoPi;",
    "const angle=this.aStartAngle+t*delta;",
    "let x=this.aX+this.xRadius*Math.cos(angle),",
    "y=this.aY+this.yRadius*Math.sin(angle);",
    "if(this.aRotation!==0){const cos=Math.cos(this.aRotation),",
    "sin=Math.sin(this.aRotation),tx=x-this.aX,ty=y-this.aY;",
    "x=tx*cos-ty*sin+this.aX;y=tx*sin+ty*cos+this.aY}",
    "return point.set(x,y)}",
    "copy(s){super.copy(s);this.aX=s.aX;this.aY=s.aY;",
    "this.xRadius=s.xRadius;this.yRadius=s.yRadius;",
    "this.aStartAngle=s.aStartAngle;this.aEndAngle=s.aEndAngle;",
    "this.aClockwise=s.aClockwise;this.aRotation=s.aRotation;return this}",
    "toJSON(){const d=super.toJSON();d.aX=this.aX;d.aY=this.aY;",
    "d.xRadius=this.xRadius;d.yRadius=this.yRadius;",
    "d.aStartAngle=this.aStartAngle;d.aEndAngle=this.aEndAngle;",
    "d.aClockwise=this.aClockwise;d.aRotation=this.aRotation;return d}",
    "fromJSON(j){super.fromJSON(j);this.aX=j.aX;this.aY=j.aY;",
    "this.xRadius=j.xRadius;this.yRadius=j.yRadius;",
    "this.aStartAngle=j.aStartAngle;this.aEndAngle=j.aEndAngle;",
    "this.aClockwise=j.aClockwise;this.aRotation=j.aRotation;return this}",
    "}",
    "class ArcCurve extends EllipseCurve {",
    "constructor(aX,aY,aRadius,aStartAngle,aEndAngle,aClockwise){",
    "super(aX,aY,aRadius,aRadius,aStartAngle,aEndAngle,aClockwise);",
    "this.isArcCurve=true;this.type='ArcCurve'}",
    "}",
  ]
  const leanCatmull = [
    "class CatmullRomCurve3 extends Curve {",
    "constructor(points=[],closed=false,curveType='centripetal',tension=.5){",
    "super();this.isCatmullRomCurve3=true;this.type='CatmullRomCurve3';",
    "this.points=points;this.closed=closed;this.curveType=curveType;",
    "this.tension=tension}",
    "getPoint(t,point=new Vector3()){const points=this.points,",
    "l=points.length,p=(l-(this.closed?0:1))*t;",
    "let int=Math.floor(p),w=p-int;",
    "if(this.closed)int+=int>0?0:(Math.floor(Math.abs(int)/l)+1)*l;",
    "else if(w===0&&int===l-1){int=l-2;w=1}",
    "let p0,p3;",
    "if(this.closed||int>0)p0=points[(int-1)%l];",
    "else{tmp.subVectors(points[0],points[1]).add(points[0]);p0=tmp}",
    "const p1=points[int%l],p2=points[(int+1)%l];",
    "if(this.closed||int+2<l)p3=points[(int+2)%l];",
    "else{tmp.subVectors(points[l-1],points[l-2]).add(points[l-1]);p3=tmp}",
    "if(this.curveType==='centripetal'||this.curveType==='chordal'){",
    "const pow=this.curveType==='chordal'?.5:.25;",
    "let dt0=Math.pow(p0.distanceToSquared(p1),pow),",
    "dt1=Math.pow(p1.distanceToSquared(p2),pow),",
    "dt2=Math.pow(p2.distanceToSquared(p3),pow);",
    "if(dt1<1e-4)dt1=1;if(dt0<1e-4)dt0=dt1;if(dt2<1e-4)dt2=dt1;",
    "px.initNonuniformCatmullRom(p0.x,p1.x,p2.x,p3.x,dt0,dt1,dt2);",
    "py.initNonuniformCatmullRom(p0.y,p1.y,p2.y,p3.y,dt0,dt1,dt2);",
    "pz.initNonuniformCatmullRom(p0.z,p1.z,p2.z,p3.z,dt0,dt1,dt2)}",
    "else if(this.curveType==='catmullrom'){",
    "px.initCatmullRom(p0.x,p1.x,p2.x,p3.x,this.tension);",
    "py.initCatmullRom(p0.y,p1.y,p2.y,p3.y,this.tension);",
    "pz.initCatmullRom(p0.z,p1.z,p2.z,p3.z,this.tension)}",
    "point.set(px.calc(w),py.calc(w),pz.calc(w));return point}",
    "copy(s){super.copy(s);this.points=s.points.map(p=>p.clone());",
    "this.closed=s.closed;this.curveType=s.curveType;",
    "this.tension=s.tension;return this}",
    "toJSON(){const d=super.toJSON();",
    "d.points=this.points.map(p=>p.toArray());d.closed=this.closed;",
    "d.curveType=this.curveType;d.tension=this.tension;return d}",
    "fromJSON(j){super.fromJSON(j);",
    "this.points=j.points.map(p=>new Vector3().fromArray(p));",
    "this.closed=j.closed;this.curveType=j.curveType;",
    "this.tension=j.tension;return this}",
    "}",
  ]
  return {
    name: "arca-lean-curve",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/node_modules/three/build/three.core.js")) return
      const startMarker = "class Curve {"
      const endMarker = "\n}\n\n/**\n * A curve representing an ellipse."
      const start = code.indexOf(startMarker)
      const end = start < 0 ? -1 : code.indexOf(endMarker, start)
      if (start < 0 || end < 0) {
        throw new Error(
          `arca-lean-curve: ${startMarker} não reconhecido — revisar a régua`,
        )
      }
      let out = code.slice(0, start) + lean.join("\n") + code.slice(end + 2)
      const eStart = out.indexOf("class EllipseCurve extends Curve {")
      const eEndMarker = "\n}\n\nfunction CubicPoly() {"
      const eEnd = eStart < 0 ? -1 : out.indexOf(eEndMarker, eStart)
      if (eStart < 0 || eEnd < 0) {
        throw new Error(
          "arca-lean-curve: EllipseCurve/ArcCurve não reconhecido — revisar a régua",
        )
      }
      out = out.slice(0, eStart) + leanEllipse.join("\n") + out.slice(eEnd + 2)
      const cStart = out.indexOf("class CatmullRomCurve3 extends Curve {")
      const cEndMarker = "\n}\n\n// Bezier Curves formulas"
      const cEnd = cStart < 0 ? -1 : out.indexOf(cEndMarker, cStart)
      if (cStart < 0 || cEnd < 0) {
        throw new Error(
          "arca-lean-curve: CatmullRomCurve3 não reconhecido — revisar a régua",
        )
      }
      out = out.slice(0, cStart) + leanCatmull.join("\n") + out.slice(cEnd + 2)
      return { code: out, map: null }
    },
  }
}

/**
 * Nomes dos chunks de shader do three encurtados só na saída
 * (Agente 1, enxugamento compensatório): cada `#include <...>` dos
 * shaders do three embarcava o nome inteiro do chunk
 * (`clipping_planes_pars_fragment` 12×, `begin_vertex` 15×… —
 * ~13 KB só de nome) e as 136 chaves do `ShaderChunk` idem. O nome
 * é só chave de lookup interno: o resolvedor do three troca
 * `#include <nome>` por `ShaderChunk[nome]`, então renomear chave,
 * include e acesso direto (`ShaderChunk.meshbasic_vert`,
 * `ShaderChunk['tonemapping_pars_fragment']`) pelo mesmo código
 * curto não muda shader nenhum. O mapa deriva do próprio
 * three.module.js instalado (chaves do bloco `ShaderChunk`,
 * código de 1 letra p/ os 26 mais incluídos, 2 letras p/ o resto):
 * upgrade do three regenera o mapa, e include fora do mapa ou
 * chave não renomeada aborta a build em vez de quebrar em runtime.
 * Nosso código entra na mesma régua — template de injeção e a
 * string do `.replace("#include <begin_vertex>", …)` renomeiam
 * juntos, casando com o shader já renomeado que vem do material.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
let shaderChunkCodes: Map<string, string> | null = null
function shaderChunkCodeMap(): Map<string, string> {
  if (shaderChunkCodes) return shaderChunkCodes
  const three = readFileSync(
    new URL("./node_modules/three/build/three.module.js", import.meta.url),
    "utf8",
  )
  const block = three.match(/const ShaderChunk = \{([\s\S]*?)\n\};/)
  const keys: string[] = []
  if (block) {
    block[1].replace(/^\t(\w+):/gm, (_whole, name: string) => {
      keys.push(name)
      return _whole
    })
  }
  if (keys.length < 50) {
    throw new Error(
      `arca-shorten-shader-chunk-names: bloco ShaderChunk não reconhecido (${keys.length} chaves)`,
    )
  }
  const freq = new Map(keys.map((k) => [k, 0]))
  const bump = (name: string) => {
    if (freq.has(name)) freq.set(name, freq.get(name)! + 1)
  }
  three.replace(/#include <(\w+)>/g, (_whole, name: string) => {
    bump(name)
    return _whole
  })
  three.replace(
    /ShaderChunk(?:\.(\w+)|\[ '(\w+)' \])/g,
    (_whole, dotted: string | undefined, bracketed: string | undefined) => {
      bump(dotted ?? bracketed!)
      return _whole
    },
  )
  const ranked = [...keys].sort(
    (a, b) => freq.get(b)! - freq.get(a)! || a.localeCompare(b),
  )
  const codes = new Map<string, string>()
  const tail = "0123456789abcdefghijklmnopqrstuvwxyz"
  ranked.forEach((name, i) => {
    codes.set(
      name,
      i < 26
        ? "abcdefghijklmnopqrstuvwxyz"[i]
        : "abcdefghijklmnopqrstuvwxyz"[Math.floor((i - 26) / 36)]
          + tail[(i - 26) % 36],
    )
  })
  shaderChunkCodes = codes
  return codes
}
function shortenShaderChunkNames(): Plugin {
  return {
    name: "arca-shorten-shader-chunk-names",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!/\.[tj]sx?(?:\?|$)/.test(id) || /\.test\./.test(id)) return
      if (!code.includes("#include <") && !code.includes("ShaderChunk")) {
        return
      }
      const codes = shaderChunkCodeMap()
      let out = code.replace(/#include <(\w+)>/g, (whole, name: string) => {
        const short = codes.get(name)
        if (!short) {
          throw new Error(
            `arca-shorten-shader-chunk-names: #include <${name}> fora do ShaderChunk do three (${id})`,
          )
        }
        return `#include <${short}>`
      })
      out = out.replace(
        /ShaderChunk(?:\.(\w+)|\[ '(\w+)' \])/g,
        (whole, dotted: string | undefined, bracketed: string | undefined) => {
          const short = codes.get(dotted ?? bracketed!)
          return short ? `ShaderChunk.${short}` : whole
        },
      )
      if (id.includes("/node_modules/three/")) {
        // Só as chaves dentro do bloco ShaderChunk — `nome: nome,`
        // fora dele é outro objeto e fica como está.
        // O bloco mora no three.module.js; o three.core.js só
        // acessa/inclui (já renomeado acima) e não tem chave p/ trocar.
        const block = out.match(/const ShaderChunk = \{([\s\S]*?)\n\};/)
        if (!block) return { code: out, map: null }
        let renamed = 0
        const renamedBlock = block[1].replace(
          /^\t(\w+):/gm,
          (whole, name: string) => {
            const short = codes.get(name)
            if (!short) return whole
            renamed++
            return `\t${short}:`
          },
        )
        if (renamed !== codes.size) {
          throw new Error(
            `arca-shorten-shader-chunk-names: ${renamed}/${codes.size} chaves do ShaderChunk renomeadas`,
          )
        }
        out = out.replace(block[1], renamedBlock)
      }
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Marcador de include de shader encurtado só na saída (Agente 1,
 * enxugamento compensatório): depois de encurtar o nome do chunk,
 * cada include ainda embarcava o marcador inteiro — `#include <xx>`
 * 733× no embarcado (715 no three-vendor, 18 nos nossos snippets e
 * nas strings do `.replace(...)` que casa com eles), ~5,8 KB só de
 * marcador, e o minificador não toca dentro de string. O marcador é
 * só sintaxe do resolvedor do three (`includePattern` +
 * `resolveIncludes`, que troca a linha pelo conteúdo do
 * `ShaderChunk` antes de o GLSL chegar ao driver): trocar
 * `#include <xx>` por `#<xx>` em toda string e a regex do resolvedor
 * pelo mesmo marcador não muda shader nenhum — o que o driver compila
 * é idêntico, e include sem chave continua abortando pelo mesmo
 * `throw` (mensagem ajustada ao marcador novo). Roda por último na
 * cadeia `pre`, depois de quem procura `#include <` p/ reconhecer
 * snippet/string GLSL (compactGlsl, compactVendorGlsl,
 * shortenVendorGlslNames) — antes disso o marcador longo é o sinal.
 * Fail-closed: regex do resolvedor não reconhecida no three ou
 * `#include <` residual em qualquer módulo aborta a build em vez de
 * descasar em runtime. Fonte/dev/testes legíveis; nenhum conteúdo
 * cortado.
 */
function shortenIncludeMarker(): Plugin {
  return {
    name: "arca-shorten-include-marker",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!/\.[tj]sx?(?:\?|$)/.test(id) || /\.test\./.test(id)) return
      if (!code.includes("#include")) return
      let out = code
      if (id.includes("/node_modules/three/") && out.includes("includePattern")) {
        const pattern = "/^[ \\t]*#include +<([\\w\\d./]+)>/gm"
        if (!out.includes(pattern)) {
          throw new Error(
            "arca-shorten-include-marker: includePattern do three não reconhecido",
          )
        }
        out = out
          .replace(pattern, "/^[ \\t]*#<([\\w\\d./]+)>/gm")
          .replace(
            "'Can not resolve #include <' + include + '>'",
            "'Can not resolve #<' + include + '>'",
          )
      }
      out = out.replace(/#include <(\w+)>/g, "#<$1>")
      if (out.includes("#include <")) {
        throw new Error(
          `arca-shorten-include-marker: #include residual em ${id}`,
        )
      }
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Identificadores internos dos shaders do three encurtados só na
 * saída (Agente 1, enxugamento compensatório): depois de compactar
 * o GLSL do vendor e encurtar os nomes dos chunks, os nomes internos
 * dos shaders embarcavam longos em centenas de ocorrências
 * (`material` 167×, `diffuseColor` 66×, `reflectedLight` 54×,
 * `geometryClearcoatNormal` 23×… — ~20 KB no three-vendor, e o
 * minificador não toca dentro de string). O mapa deriva do próprio
 * three.module.js instalado: só entra identificador que vive
 * inteiramente dentro das strings GLSL do pacote (local, parâmetro,
 * função, tipo/struct local e varying do three) com ganho >= 12 B
 * (Agente 1: a régua de 40 B deixava fora nomes como
 * roughnessFactor/plane/radiance/vTangent, que somam KB no chunk;
 * 12 B ainda paga o código com folga e o pool de códigos abaixo
 * cobre a fila maior sem colisão).
 * Fora, por construção: uniform e campo de struct-uniform (o JS
 * escreve pelo nome), attribute do prefixo do WebGLProgram
 * (position/normal/uv/instanceColor/skinIndex…), define e nome
 * gerado em JS (linearToOutputTexel/toneMapping/Transfer*ETF,
 * unroll_loop_* do #pragma), builtin/palavra-chave GLSL, nome de
 * chunk (já encurtado pelo plugin vizinho) e qualquer nome das
 * tabelas deste arquivo (renomes/macro/uniform nosso/elemento/flag)
 * ou declarado como uniform/attribute/varying/setAttribute no src.
 * O renome roda só dentro de string com cara de GLSL — no three, as
 * strings de aspas duplas dos chunks/ShaderLib; no src, template
 * literal de arquivo com onBeforeCompile/marca /* glsl *\/, p/ o
 * snippet injetado (diffuseColor da madeira/pelagem, transformed/
 * objectNormal do vento, roughnessFactor, fragCoordZ do bake)
 * casar com o chunk já renomeado. Código de 2 caracteres
 * (letra+dígito, depois letra+letra quando o primeiro pool acaba)
 * auditado livre nos shaders do three e nos tokens do src — token
 * de 2 caracteres já usado em qualquer um dos dois (local nosso,
 * swizzle, PI do prefixo, uv/in das tabelas) nunca vira código;
 * upgrade
 * do three regenera o mapa e, se faltar código livre ou string
 * GLSL sumir, a build aborta em vez de quebrar em runtime.
 * Fonte/dev/testes legíveis; nenhum efeito cortado.
 */
const VENDOR_GLSL_RE = /#include|#ifdef|#ifndef|#define|#if |uniform |varying |void main|gl_|vec[234] |float |struct |Material material;/
function isVendorGlslString(value: string): boolean {
  return value.includes("#include")
    || (value.includes(";") && VENDOR_GLSL_RE.test(value))
}
let vendorGlslNames: Map<string, string> | null = null
let vendorGlslNameRe: RegExp | null = null
function vendorGlslNameMap(): Map<string, string> {
  if (vendorGlslNames) return vendorGlslNames
  const three = readFileSync(
    new URL("./node_modules/three/build/three.module.js", import.meta.url),
    "utf8",
  )
  const strings: string[] = []
  const stringRe = /"([^"\\]*(?:\\.[^"\\]*)*)"/g
  let found: RegExpExecArray | null
  while ((found = stringRe.exec(three)) !== null) {
    let value: unknown
    try {
      value = JSON.parse(found[0])
    } catch {
      continue
    }
    if (typeof value === "string" && isVendorGlslString(value)) {
      strings.push(value)
    }
  }
  if (strings.length < 100) {
    throw new Error(
      `arca-shorten-vendor-glsl-names: só ${strings.length} strings GLSL no three`,
    )
  }
  const excluded = new Set<string>([
    // Builtins/palavras-chave GLSL e diretivas.
    ...("void float int uint bool vec2 vec3 vec4 ivec2 ivec3 ivec4 "
      + "uvec2 uvec3 uvec4 mat2 mat3 mat4 sampler2D samplerCube "
      + "sampler3D sampler2DArray usampler2D true false if else elif "
      + "for while do return break continue discard struct const "
      + "uniform varying attribute in out inout precision highp "
      + "mediump lowp invariant flat smooth layout defined include "
      + "ifdef ifndef endif define undef pragma extension version "
      + "texture2D textureCube texture textureProj textureLod "
      + "textureGrad texelFetch textureSize normalize length distance "
      + "dot cross reflect refract pow exp log exp2 log2 sqrt "
      + "inversesqrt abs sign floor ceil fract mod min max clamp mix "
      + "step smoothstep sin cos tan asin acos atan sinh cosh tanh "
      + "radians degrees dFdx dFdy fwidth lessThan lessThanEqual "
      + "greaterThan greaterThanEqual equal notEqual any all not "
      + "isinf isnan floatBitsToInt floatBitsToUint intBitsToFloat "
      + "transpose outerProduct determinant inverse matrixCompMult "
      // Builtins que faltavam: modf virou aY no packing e o shader
      // standard não compilava (smoke real 2026-12-16).
      + "trunc round roundEven modf asinh acosh atanh faceforward "
      + "textureQueryLod textureOffset texelFetchOffset "
      + "textureProjOffset textureLodOffset textureProjLod "
      + "textureProjLodOffset textureGradOffset textureProjGrad "
      + "textureProjGradOffset textureGather textureGatherOffset "
      + "textureGatherOffsets packUnorm2x16 packUnorm4x8 "
      + "packSnorm4x8 unpackUnorm2x16 unpackUnorm4x8 "
      + "unpackSnorm4x8 packHalf2x16 unpackHalf2x16")
      .split(" "),
    // Prefixo do WebGLProgram e nome gerado/montado em JS.
    ...("modelMatrix modelViewMatrix projectionMatrix viewMatrix "
      + "normalMatrix cameraPosition isOrthographic "
      + "toneMappingExposure instanceMatrix instanceColor bindMatrix "
      + "bindMatrixInverse morphTexture position normal uv uv1 uv2 "
      + "uv3 tangent color skinIndex skinWeight linearToOutputTexel "
      + "toneMapping LinearTransferOETF sRGBTransferOETF "
      + "LinearTransferEOTF sRGBTransferEOTF unroll_loop_start "
      // getToneMappingFunction monta a chamada em JS
      // (`return ACESFilmicToneMapping(color)`), fora das strings
      // GLSL renomeadas: renomear a definição quebrava o shader.
      + "LinearToneMapping ReinhardToneMapping CineonToneMapping "
      + "ACESFilmicToneMapping AgXToneMapping NeutralToneMapping "
      + "CustomToneMapping "
      + "unroll_loop_end pc_fragColor PI").split(" "),
  ])
  // Uniform, define, attribute e campo de struct-uniform do three:
  // o JS escreve/lê pelo nome, então nunca renomeia.
  const structFields = new Map<string, Set<string>>()
  const uniformTypes = new Set<string>()
  // Sem for-of sobre matchAll/Set/Map: o target do projeto do
  // vite.config é baixo e o tsc acusa TS2802.
  const eachMatch = (
    text: string,
    re: RegExp,
    fn: (m: RegExpExecArray) => void,
  ) => {
    let m: RegExpExecArray | null
    while ((m = re.exec(text)) !== null) fn(m)
  }
  for (const shader of strings) {
    eachMatch(
      shader,
      /uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?(\w+)\s+(\w+)\s*(?:\[[^\]]*\])?\s*;/g,
      (m) => {
        uniformTypes.add(m[1])
        excluded.add(m[2])
      },
    )
    eachMatch(shader, /struct\s+(\w+)\s*\{([^}]*)\}/g, (m) => {
      const fields = new Set<string>()
      eachMatch(m[2], /\w+\s+(\w+)\s*;/g, (f) => fields.add(f[1]))
      structFields.set(m[1], fields)
    })
    eachMatch(shader, /#define\s+(\w+)/g, (m) => excluded.add(m[1]))
    eachMatch(
      shader,
      /attribute\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+(\w+)\s*;/g,
      (m) => excluded.add(m[1]),
    )
  }
  uniformTypes.forEach((type) => {
    const fields = structFields.get(type)
    if (fields) fields.forEach((field) => excluded.add(field))
  })
  // Nome de chunk já tem plugin próprio; tabela deste arquivo idem.
  shaderChunkCodeMap().forEach((_code, name) => excluded.add(name))
  for (const table of [
    GLSL_RENAMES, GLSL_KEYWORD_MACROS, SHADER_NAME_RENAMES,
    SCENE_ELEMENT_ALIASES, USERDATA_FLAG_RENAMES,
  ]) {
    for (const [name, alias] of Object.entries(table)) {
      excluded.add(name)
      excluded.add(alias)
    }
  }
  // Src: código livre não pode ser token de 2 caracteres já usado
  // (letra+dígito ou letra+letra — local de snippet nosso, swizzle
  // ou identificador JS interpolado), e nome declarado como
  // uniform/attribute/varying/setAttribute nosso nunca entra (o JS
  // escreve pelo nome).
  const usedCodes = new Set<string>()
  const srcRoot = new URL("./src/", import.meta.url)
  const walk = (dir: URL) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = new URL(
        entry.name + (entry.isDirectory() ? "/" : ""),
        dir,
      )
      if (entry.isDirectory()) walk(child)
      else if (/\.[tj]sx?$/.test(entry.name) && !entry.name.includes(".test.")) {
        const code = readFileSync(child, "utf8")
        eachMatch(code, /\b[a-zA-Z][a-zA-Z0-9]\b/g, (m) => usedCodes.add(m[0]))
        eachMatch(
          code,
          /(?:uniform|attribute|varying)\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+(\w+)/g,
          (m) => excluded.add(m[1]),
        )
        eachMatch(
          code,
          /(?:setAttribute|getAttribute)\(\s*["'](\w+)["']/g,
          (m) => excluded.add(m[1]),
        )
        eachMatch(code, /uniforms\.(\w+)/g, (m) => excluded.add(m[1]))
      }
    }
  }
  walk(srcRoot)
  const counts = new Map<string, number>()
  for (const shader of strings) {
    eachMatch(shader, /[A-Za-z_][A-Za-z0-9_]*/g, (m) => {
      counts.set(m[0], (counts.get(m[0]) ?? 0) + 1)
      if (m[0].length === 2) usedCodes.add(m[0])
    })
  }
  const ranked = Array.from(counts.entries())
    .filter(([name, count]) =>
      name.length >= 4
      && count * (name.length - 2) >= 12
      && !excluded.has(name)
      && !/^[A-Z][A-Z0-9_]*$/.test(name)
      && !name.startsWith("gl_"))
    .sort((a, b) =>
      b[1] * (b[0].length - 2) - a[1] * (a[0].length - 2)
      || a[0].localeCompare(b[0]))
  const codes: string[] = []
  const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
  for (const letter of letters) {
    for (const digit of "0123456789") {
      const code = letter + digit
      if (!usedCodes.has(code) && !excluded.has(code)) codes.push(code)
    }
  }
  // Pool letra+letra (Agente 1): com a régua de 12 B a fila passa
  // do pool letra+dígito; código novo só entra auditado livre nos
  // shaders do three, nos tokens do src e nas tabelas (excluded
  // cobre uv/in/PI e os aliases das outras tabelas).
  for (const first of letters) {
    for (const second of letters) {
      const code = first + second
      if (!usedCodes.has(code) && !excluded.has(code)) codes.push(code)
    }
  }
  if (codes.length < ranked.length) {
    throw new Error(
      `arca-shorten-vendor-glsl-names: ${codes.length} códigos livres p/ ${ranked.length} nomes`,
    )
  }
  vendorGlslNames = new Map(ranked.map(([name], i) => [name, codes[i]]))
  vendorGlslNameRe = new RegExp(
    `\\b(${ranked.map(([name]) => name).join("|")})\\b`,
    "g",
  )
  return vendorGlslNames
}
function shortenVendorGlslNames(): Plugin {
  const rename = (shader: string): string => {
    const names = vendorGlslNameMap()
    return shader.replace(
      vendorGlslNameRe!,
      (name) => names.get(name) ?? name,
    )
  }
  return {
    name: "arca-shorten-vendor-glsl-names",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (
        id.includes("/node_modules/three/")
        && /\.m?js(?:\?|$)/.test(id)
      ) {
        let out = ""
        let last = 0
        let changed = false
        const stringRe = /"([^"\\]*(?:\\.[^"\\]*)*)"/g
        let found: RegExpExecArray | null
        while ((found = stringRe.exec(code)) !== null) {
          let value: unknown
          try {
            value = JSON.parse(found[0])
          } catch {
            continue
          }
          if (typeof value !== "string" || !isVendorGlslString(value)) {
            continue
          }
          const renamed = rename(value)
          if (renamed === value) continue
          out += code.slice(last, found.index)
          out += JSON.stringify(renamed)
          last = found.index + found[0].length
          changed = true
        }
        if (!changed) return
        return { code: out + code.slice(last), map: null }
      }
      if (
        !id.includes("/src/")
        || !/\.[tj]sx?(?:\?|$)/.test(id)
        || /\.test\./.test(id)
        || !(
          // onBeforeCompile já virou acesso computado nos plugins
          // anteriores em src/arca; o #include do snippet é o
          // sinal que sobra (animal-silhouettes não tem marcação).
          code.includes("onBeforeCompile")
          || code.includes("/* glsl */")
          || code.includes("void main")
          || code.includes("#include <")
        )
      ) return
      // Snippet GLSL em string comum (não template) não é reescrito:
      // se um dia aparecer com nome renomeado, a build acusa em vez
      // de o snippet deixar de casar com o chunk em runtime.
      const names = vendorGlslNameMap()
      const quotedRe = /"([^"\\\n]*)"|'([^'\\\n]*)'/g
      let quoted: RegExpExecArray | null
      while ((quoted = quotedRe.exec(code)) !== null) {
        const value = quoted[1] ?? quoted[2]
        if (!isVendorGlslString(value)) continue
        for (const word of value.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []) {
          if (names.has(word)) {
            throw new Error(
              `arca-shorten-vendor-glsl-names: snippet GLSL em string comum com ${word} (${id}) — usar template literal`,
            )
          }
        }
      }
      // Template literal: renomeia só os trechos literais (a
      // interpolação é JS e fica intacta), e só se o template tem
      // cara de GLSL.
      let out = ""
      let i = 0
      let changed = false
      while (i < code.length) {
        if (code[i] !== "`") {
          out += code[i]
          i++
          continue
        }
        const segments: Array<[number, number]> = []
        let segStart = i + 1
        let j = i + 1
        let closed = false
        while (j < code.length) {
          if (code[j] === "\\") {
            j += 2
            continue
          }
          if (code[j] === "`") {
            segments.push([segStart, j])
            closed = true
            break
          }
          if (code[j] === "$" && code[j + 1] === "{") {
            segments.push([segStart, j])
            let depth = 1
            j += 2
            while (j < code.length && depth > 0) {
              if (code[j] === "{") depth++
              else if (code[j] === "}") depth--
              else if (code[j] === '"' || code[j] === "'" || code[j] === "`") {
                const quote = code[j]
                j++
                while (j < code.length && code[j] !== quote) {
                  if (code[j] === "\\") j++
                  j++
                }
              }
              j++
            }
            segStart = j
            continue
          }
          j++
        }
        if (!closed) {
          out += code.slice(i)
          i = code.length
          break
        }
        const literal = segments
          .map(([from, to]) => code.slice(from, to))
          .join("")
        if (!isVendorGlslString(literal)) {
          out += code.slice(i, j + 1)
          i = j + 1
          continue
        }
        let cursor = i
        for (const [from, to] of segments) {
          out += code.slice(cursor, from)
          const segment = code.slice(from, to)
          const renamed = rename(segment)
          if (renamed !== segment) changed = true
          out += renamed
          cursor = to
        }
        out += code.slice(cursor, j + 1)
        i = j + 1
      }
      return changed ? { code: out, map: null } : undefined
    },
  }
}

/**
 * JSON de conceito compacto só na saída (Agente 1): os dois JSON de
 * concepts/arca embarcavam inteiros (~98 KB de string JSON.parse),
 * incluindo proveniência de escala que o runtime nunca lê — ela
 * continua na fonte e nos testes (plugin é apply:"build", vitest e
 * dev leem o JSON integral). Na build, cada arquivo vira linhas
 * delimitadas (~12 KB) e o decoder reconstrói exatamente os campos
 * que os consumidores leem (enclosureLayout/plannedEnclosures/
 * EnclosureSigns). Forma inesperada = fallback p/ o JSON normal,
 * nunca dado inventado: staging não-nulo, machos/fêmeas fora de
 * quantity/2 ou módulo cujo deck/lado não derive do id abortam a
 * compactação daquele arquivo.
 */
function compactConceptJson(): Plugin {
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v)
  return {
    name: "arca-compact-concept-json",
    apply: "build",
    enforce: "pre",
    // Módulo virtual sem ".json": senão o plugin JSON do Vite tenta
    // parsear o decoder como JSON. Só na build; dev/teste importam
    // o arquivo real integral.
    resolveId(source) {
      if (source.endsWith("concepts/arca/dimensoes-animais-jogo-v1.json")) {
        return "\0arca-compact-animals"
      }
      if (source.endsWith("concepts/arca/modulos-alojamento-base-v1.json")) {
        return "\0arca-compact-modules"
      }
    },
    load(id) {
      const isAnimals = id === "\0arca-compact-animals"
      const isModules = id === "\0arca-compact-modules"
      if (!isAnimals && !isModules) return
      const path = new URL(
        isAnimals
          ? "./concepts/arca/dimensoes-animais-jogo-v1.json"
          : "./concepts/arca/modulos-alojamento-base-v1.json",
        import.meta.url,
      ).pathname
      let data: any
      try {
        data = JSON.parse(readFileSync(path, "utf8"))
      } catch {
        return
      }
      const fallback = () => `export default ${JSON.stringify(data)}`
      if (isAnimals) {
        const animals = data?.animals
        if (!Array.isArray(animals) || !num(data.total_groups)
          || !num(data.total_individuals)) return fallback()
        const postures: string[] = []
        const bases: string[] = []
        const lines: string[] = []
        for (const a of animals) {
          const d = a?.dimensions_m
          if (typeof a?.id !== "string" || typeof a?.name !== "string"
            || a.id.includes("|") || a.name.includes("|") || !a.name
            || !num(a.deck) || !num(a.quantity)
            || a.males !== a.quantity / 2 || a.females !== a.males
            || a.staging_position_m !== null
            || !num(d?.length) || !num(d?.width) || !num(d?.height)
            || typeof a.posture !== "string"
            || typeof a.dimension_basis !== "string") return fallback()
          if (!postures.includes(a.posture)) postures.push(a.posture)
          if (!bases.includes(a.dimension_basis)) bases.push(a.dimension_basis)
          // Nome derivável do id (maiúscula inicial, "_"→"-": 158/162
          // hoje) não embarca; o decoder reconstrói e só nome que
          // difere (acento/espaço) viaja explícito. Igualdade exata
          // conferida aqui — divergiu, viaja o nome, nunca chute.
          const derived = a.id[0].toUpperCase()
            + a.id.slice(1).replace(/_/g, "-")
          lines.push([
            a.id, derived === a.name ? "" : a.name, a.deck, a.quantity,
            d.length, d.width, d.height,
            postures.indexOf(a.posture), bases.indexOf(a.dimension_basis),
          ].join("|"))
        }
        return `
const P=${JSON.stringify(postures)},B=${JSON.stringify(bases)}
export default {
  total_groups:${data.total_groups},
  total_individuals:${data.total_individuals},
  animals:${JSON.stringify(lines.join("\n"))}.split("\\n").map((l)=>{
    const f=l.split("|"),q=+f[3]
    return {id:f[0],name:f[1]||f[0][0].toUpperCase()+f[0].slice(1).replace(/_/g,"-"),deck:+f[2],quantity:q,males:q/2,females:q/2,
      dimensions_m:{length:+f[4],width:+f[5],height:+f[6]},
      staging_position_m:null,posture:P[+f[7]],dimension_basis:B[+f[8]]}
  }),
}`
      }
      const modules = data?.modules
      if (!Array.isArray(modules)) return fallback()
      const deckOf: Record<string, number> = { INF: 1, MED: 2, SUP: 3 }
      const lines: string[] = []
      // y só varia por pavimento (1–2 pares min/max por deck) e z
      // por pavimento+lado (1–3 pares): tabelas geradas dos dados
      // e linha só com id, x min/max e os dois índices — as
      // coordenadas repetidas (9.05×80, ±4.46×94…) saem das 128
      // linhas. Só entra se linhas+tabelas ficarem menores que a
      // forma cheia; variante demais (índice ≥10) idem forma cheia.
      const yPairs: Record<string, number[][]> = {}
      const zPairs: Record<string, number[][]> = {}
      const pairIndex = (
        table: Record<string, number[][]>, key: string, pair: number[],
      ) => {
        const list = table[key] ?? (table[key] = [])
        const at = list.findIndex((p) => p[0] === pair[0] && p[1] === pair[1])
        return at >= 0 ? at : list.push(pair) - 1
      }
      const short: string[] = []
      for (const m of modules) {
        const min = m?.bounds_m?.min
        const max = m?.bounds_m?.max
        if (typeof m?.id !== "string" || m.id.includes("|")
          || deckOf[m.id.slice(0, 3)] !== m.deck
          || (m.id.includes("-BE-") ? 1 : -1) !== m.side
          || !Array.isArray(min) || !Array.isArray(max)
          || min.length !== 3 || max.length !== 3
          || ![...min, ...max].every(num)) return fallback()
        lines.push(`${m.id}|${min.join(",")}|${max.join(",")}`)
        const y = pairIndex(yPairs, String(m.deck), [min[1], max[1]])
        const z = pairIndex(zPairs, `${m.deck}|${m.side}`, [min[2], max[2]])
        short.push(`${m.id}|${min[0]},${max[0]}|${y}${z}`)
      }
      const tables = JSON.stringify(yPairs) + JSON.stringify(zPairs)
      if (short.join("\n").length + tables.length < lines.join("\n").length
        && Object.values(yPairs).every((l) => l.length < 10)
        && Object.values(zPairs).every((l) => l.length < 10)) {
        return `
const Y=${JSON.stringify(yPairs)},Z=${JSON.stringify(zPairs)}
export default {modules:${JSON.stringify(short.join("\n"))}.split("\\n").map((l)=>{
  const f=l.split("|"),deck={INF:1,MED:2,SUP:3}[f[0].slice(0,3)],
    side=f[0].includes("-BE-")?1:-1,x=f[1].split(",").map(Number),
    y=Y[deck][+f[2][0]],z=Z[deck+"|"+side][+f[2][1]]
  return {id:f[0],deck,side,
    bounds_m:{min:[x[0],y[0],z[0]],max:[x[1],y[1],z[1]]}}
})}`
      }
      return `
export default {modules:${JSON.stringify(lines.join("\n"))}.split("\\n").map((l)=>{
  const f=l.split("|")
  return {id:f[0],deck:{INF:1,MED:2,SUP:3}[f[0].slice(0,3)],
    side:f[0].includes("-BE-")?1:-1,
    bounds_m:{min:f[1].split(",").map(Number),max:f[2].split(",").map(Number)}}
})}`
    },
  }
}

/**
 * Canvas enxuto (Agente 1): o Canvas padrão do R3F faz extend(THREE)
 * e retém o three inteiro no bundle. Redireciona o import do pacote
 * para src/arca/scene-canvas.tsx, que re-exporta a API real e troca
 * só o Canvas por um com catálogo das classes que a cena usa — o
 * resto do three volta a ser tree-shakeável. O próprio shim importa
 * o pacote real (exceção pelo importer).
 */
function leanCanvas(): Plugin {
  const shim = new URL("./src/arca/scene-canvas.tsx", import.meta.url).pathname
  return {
    name: "arca-lean-canvas",
    enforce: "pre",
    resolveId(source, importer) {
      if (source !== "@react-three/fiber") return
      if (importer?.includes("scene-canvas")) return
      return shim
    },
  }
}

/**
 * Merge de geometrias enxuto (Agente 1, enxugamento compensatório):
 * o único uso do BufferGeometryUtils do three no projeto inteiro é
 * mergeGeometries (join visual, feições, silhuetas dos animais e o
 * laboratório), mas o módulo retém mergeVertices/deinterleave/
 * tangentes MikkTSpace no vendor. Redireciona o import do pacote
 * para src/arca/merge-geometries.ts, mesma semântica só do merge
 * (equivalência provada em merge-geometries.test.ts contra o
 * utilitário real); fonte das outras lanes não muda. Import novo
 * de outro utilitário do pacote quebra na build (export ausente),
 * nunca em silêncio — aí o shim ganha o export ou o redirect sai.
 */
function leanMergeGeometries(): Plugin {
  const shim = new URL(
    "./src/arca/merge-geometries.ts", import.meta.url,
  ).pathname
  return {
    name: "arca-lean-merge-geometries",
    enforce: "pre",
    resolveId(source) {
      if (source !== "three/examples/jsm/utils/BufferGeometryUtils.js") return
      return shim
    },
  }
}

/**
 * Metadados de catálogo fora do JS embarcado (Agente 1, sincronia de
 * orçamento com o Agente 2): ANIMAL_MODELING_STATUS (ficha por grupo:
 * rodada/prioridade/features) e ANIMAL_BLOCKOUT_DIMENSIONS são lidos
 * só por teste e pelo Space do catálogo, a partir da FONTE — nenhum
 * código de runtime os lê. Mas o import dinâmico por namespace da
 * cena retém todos os exports do chunk, e a ficha embarcava inteira
 * (~45 KB e crescendo a cada rodada de animais). Na build, os dois
 * inicializadores viram vazios; fonte, testes e Space intactos
 * (plugin apply:"build"). Formato inesperado = no-op, nunca quebra:
 * se um dia o runtime passar a ler a ficha, este plugin sai e o
 * orçamento é renegociado — não é corte de conteúdo do jogo.
 */
function stripCatalogueMetadata(): Plugin {
  // Fim do bloco balanceado que abre em `open` (string/comentário
  // cientes); -1 se não fechar.
  const blockEnd = (code: string, open: number): number => {
    const pairs: Record<string, string> = { "{": "}", "(": ")" }
    const stack = [pairs[code[open]]]
    let i = open + 1
    while (i < code.length && stack.length > 0) {
      const ch = code[i]
      const next = code[i + 1]
      if (ch === '"' || ch === "'" || ch === "`") {
        i++
        while (i < code.length && code[i] !== ch) {
          if (code[i] === "\\") i++
          i++
        }
      } else if (ch === "/" && next === "/") {
        while (i < code.length && code[i] !== "\n") i++
        continue
      } else if (ch === "/" && next === "*") {
        i += 2
        while (i < code.length && !(code[i] === "*" && code[i + 1] === "/")) i++
        i++
      } else if (pairs[ch]) {
        stack.push(pairs[ch])
      } else if (ch === stack[stack.length - 1]) {
        stack.pop()
        if (stack.length === 0) return i
      }
      i++
    }
    return -1
  }
  const emptyInitializer = (
    code: string,
    marker: string,
    empty: string,
  ): string => {
    const decl = code.indexOf(marker)
    if (decl < 0) return code
    const eq = code.indexOf("=", decl)
    if (eq < 0) return code
    let open = eq + 1
    while (open < code.length && /\s/.test(code[open])) open++
    if (code[open] !== "{" && code[open] !== "(") return code
    const end = blockEnd(code, open)
    if (end < 0) return code
    // IIFE: consome também a chamada `()` final.
    let tail = end + 1
    if (code[open] === "(" && code.slice(tail, tail + 2) === "()") tail += 2
    return code.slice(0, open) + empty + code.slice(tail)
  }
  return {
    name: "arca-strip-catalogue-metadata",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.endsWith("/src/arca/animal-silhouettes.ts")) return
      let out = emptyInitializer(
        code,
        "export const ANIMAL_MODELING_STATUS",
        "{}",
      )
      out = emptyInitializer(
        out,
        "export const ANIMAL_BLOCKOUT_DIMENSIONS",
        "[]",
      )
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Nomes de uniform/atributo encurtados só na saída (Agente 1, margem
 * fina do teto de JS): o minificador não renomeia propriedade nem
 * string, então `uniforms.uTime`/`setAttribute("aCenter", …)` e a
 * declaração GLSL embarcavam longos em ~850 ocorrências (~3,5 KB).
 * Na build, cada nome da tabela vira `uNN`/`aNN` em TODOS os arquivos
 * de src/arca ao mesmo tempo — JS, string de setAttribute e GLSL
 * continuam casando porque o mapa é um só. Fonte, dev e testes leem
 * os nomes legíveis (apply:"build"); nome novo fora da tabela só
 * fica longo, nunca quebra. Auditoria: nenhum alvo `uNN`/`aNN` existe
 * como identificador em src/arca, nenhum nome é montado dinamicamente
 * (`u${…}`/`"u"+…`) nem lido fora de src/arca; `uY`/`aP`/`aX` já têm
 * 2 letras e ficam fora.
 */
// Remapeamento de alvos (Agente 1, enxugamento compensatório):
// uniforms/attributes embarcavam com alvo de 3 letras (u00/a00) em
// 839 ocorrências em src/arca; agora o alvo tem 2 letras (U*/u* p/
// uniform, A* p/ attribute), ~1 B a menos por ocorrência. Auditoria
// por script: nenhum alvo é token em src/arca (JS, GLSL ou string —
// aP/aX/uv/Um/uY, que já existem, ficaram fora), nenhum é chave ou
// alvo citado nas outras tabelas deste arquivo (campos internos,
// GLSL, macros, elementos R3F, flags de userData) e nenhum é nome
// builtin do three/WebGL. Escrita (objeto de uniforms, setAttribute)
// e leitura (declaração no GLSL) renomeiam juntas em src/arca, como
// antes; fonte/dev/testes seguem com os nomes legíveis.
const SHADER_NAME_RENAMES: Record<string, string> = {
  uTime: "Ua", uColor: "Ub", uStrength: "Uc", uOpacity: "Ud",
  uWind: "Ue", uPixelRatio: "Uf", uProgress: "Ug", uIntensity: "Uh",
  uBrightness: "Ui", uFlutter: "Uj", uDomain: "Uk", uSway: "Ul",
  uSunDir: "Un", uFoam: "Uo", uCurrent: "Up", uSunColor: "Uq",
  uLevel: "Ur", uHour: "Us", uDust: "Ut", uDarkness: "Uu",
  uWindTime: "Uv", uRain: "Uw", uDrift: "Ux", uDirection: "Uy",
  uVisibility: "Uz", uTwilight: "U0", uSurfaceY: "U1", uRipple: "U2",
  uMoonVisibility: "U3", uMoonPhase: "U4", uLiving: "U5", uLife: "U6",
  uGust: "U7", uFoamAmount: "U8", uFlow: "U9", uWoodLocal: "uA",
  uWindStrength: "uB", uWetMargin: "uC", uTop: "uD", uSunGlint: "uE",
  uSunDirection: "uF", uSkyTop: "uG", uSkyHorizon: "uH", uReflection: "uI",
  uOppositeGlow: "uJ", uMoonDir: "uK", uMilkyWay: "uL", uLengthFactor: "uM",
  uIdleTime: "uN", uHorizonGlow: "uO", uHorizon: "uP", uGlowColor: "uQ",
  uGlow: "uR", uFreshness: "uS", uDriftDirection: "uT", uCordColor: "uU",
  uBankFoam: "uV", uWoodBetume: "uW", uWindLife: "uX", uWindGust: "uZ",
  uWindFlutter: "UA", uStakeColor: "UB", aSize: "Aa", aCenter: "Ab",
  aSeed: "Ac", aPosition: "Ad", aColor: "Ae", aTone: "Af",
  aOrbit: "Ag", aRotationY: "Ah", aRadius: "Ai", aKind: "Aj",
  aStrength: "Ak", aShape: "Al", aCoat: "Am", aBird: "Ap",
  aFlex: "Aq", aPhase: "Au", aHeading: "Av", aAnchor: "Aw",
  aWarmth: "Ax", aStart: "Ay", aSide: "Az", aEnd: "A0",
  aControl: "A2", aBrightness: "A3", aAlpha: "A4",
}
const SHADER_NAME_RE = new RegExp(
  `\\b(${Object.keys(SHADER_NAME_RENAMES)
    .sort((a, b) => b.length - a.length)
    .join("|")})\\b`,
  "g",
)

function shortenShaderNames(): Plugin {
  return {
    name: "arca-shorten-shader-names",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      const out = code.replace(
        SHADER_NAME_RE,
        (name) => SHADER_NAME_RENAMES[name],
      )
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Nomes de elemento R3F encurtados só na saída (Agente 1, margem
 * fina do teto de JS): cada `<meshStandardMaterial>` da cena compila
 * p/ a string "meshStandardMaterial" no JS embarcado, e são ~230
 * elementos intrínsecos em src/arca (~2,3 KB só de nome de tag que o
 * minificador não pode renomear). Na build, a tag vira alias curto
 * (`<a1>`) e o catálogo do scene-canvas ganha a entrada alias
 * (`A1: MeshStandardMaterial`) — o R3F resolve o tipo por
 * `catalogue[toPascalCase(type)]`, então alias e nome longo apontam
 * p/ a mesma classe e attach/geometria/material seguem idênticos.
 * Os nomes longos continuam no catálogo (laboratório fora de
 * src/arca usa as tags legíveis e não é reescrito) e na fonte/dev/
 * testes (apply:"build"); tag nova fora da tabela só fica longa,
 * nunca quebra. Auditoria: nenhuma string de runtime em src/arca
 * contém `<tag` (só um comentário), e nenhum alias colide com
 * elemento DOM/SVG ou tag existente da cena.
 */
const SCENE_ELEMENT_ALIASES: Record<string, string> = {
  meshStandardMaterial: "a1", meshBasicMaterial: "a2",
  instancedMesh: "a3", boxGeometry: "a4", sphereGeometry: "a5",
  cylinderGeometry: "a6", planeGeometry: "a7", circleGeometry: "a8",
  coneGeometry: "a9", latheGeometry: "b1", icosahedronGeometry: "b2",
  capsuleGeometry: "b3", torusGeometry: "b4", tetrahedronGeometry: "b5",
  octahedronGeometry: "b7", ambientLight: "b8",
  group: "b9", mesh: "c1",
  // Rodada seguinte (Agente 1): elementos que faltavam na tabela —
  // shaderMaterial é o maior (26 usos em src/arca). `primitive`
  // fica fora de propósito: o R3F o reconhece pelo nome literal.
  shaderMaterial: "c2", points: "c3", pointLight: "c4",
  hemisphereLight: "c5", directionalLight: "c6",
}
const SCENE_ELEMENT_RE = new RegExp(
  `<(/?)(${Object.keys(SCENE_ELEMENT_ALIASES)
    .sort((a, b) => b.length - a.length)
    .join("|")})(?=[\\s/>])`,
  "g",
)

function shortenSceneElementNames(): Plugin {
  const catalogueAliases = Object.entries(SCENE_ELEMENT_ALIASES)
    .map(([tag, alias]) => {
      const cls = tag.charAt(0).toUpperCase() + tag.slice(1)
      const key = alias.charAt(0).toUpperCase() + alias.slice(1)
      return `${key}: ${cls},`
    })
    .join(" ")
  return {
    name: "arca-shorten-scene-elements",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      let out = code
      if (id.endsWith("/src/arca/scene-canvas.tsx")) {
        // Alias entra junto dos nomes longos: laboratório e cena
        // compartilham o mesmo catálogo na build.
        out = out.replace(
          "export const SCENE_CATALOGUE = {",
          `export const SCENE_CATALOGUE = { ${catalogueAliases}`,
        )
      }
      if (id.endsWith(".tsx")) {
        out = out.replace(
          SCENE_ELEMENT_RE,
          (_match, slash: string, tag: string) =>
            `<${slash}${SCENE_ELEMENT_ALIASES[tag]}`,
        )
      }
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Flags próprias de userData encurtadas só na saída (Agente 1, margem
 * fina do teto de JS): `userData={{ noCollision: true }}` e a leitura
 * `object.userData.noCollision` embarcavam o nome longo em ~85
 * ocorrências (~0,8 KB) que o minificador não renomeia (propriedade).
 * As seis flags são contrato interno de src/arca — auditoria: nenhum
 * uso fora de src/arca, nenhuma string/dynamic access com o nome,
 * nenhum shorthand/destructuring, e os GLBs de runtime não trazem
 * essas chaves em extras (o loader não as injeta). Na build, todos
 * os arquivos de src/arca renomeiam juntos, então escrita e leitura
 * continuam casando; fonte, dev e testes leem os nomes legíveis
 * (apply:"build"). Flag nova fora da tabela só fica longa, nunca
 * quebra. Alvos com dígito não existem como identificador em
 * src/arca, então não colidem com variável local.
 */
const USERDATA_FLAG_RENAMES: Record<string, string> = {
  noCollision: "n0", dynamicCollision: "d0", colliderOnly: "c0",
  colliderBoxes: "b0", walkable: "w0", individuals: "i0",
}
const USERDATA_FLAG_RE = new RegExp(
  `\\b(${Object.keys(USERDATA_FLAG_RENAMES)
    .sort((a, b) => b.length - a.length)
    .join("|")})\\b`,
  "g",
)

function shortenUserDataFlags(): Plugin {
  return {
    name: "arca-shorten-userdata-flags",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      const out = code.replace(
        USERDATA_FLAG_RE,
        (name) => USERDATA_FLAG_RENAMES[name],
      )
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Campos internos de pose/orçamento/ambiente encurtados só na saída
 * (Agente 1, margem fina do teto de JS): objetos de pose dos
 * personagens, orçamento de draw calls e paleta do ambiente são
 * contrato interno de src/arca, mas o minificador não renomeia
 * propriedade — `pose.leftElbowX`, `budget.shadowDrawCalls` etc.
 * embarcavam longos em ~900 ocorrências (~8 KB). Na build, todos os
 * arquivos de src/arca renomeiam juntos (inclusive as listas de
 * chaves em string de player-neighbor-tools, que casam com a
 * propriedade renomeada), então escrita, leitura e acesso dinâmico
 * por chave continuam casando; fonte, dev e testes leem os nomes
 * legíveis (apply:"build"). Auditoria: nenhum nome é lido fora de
 * src/arca, nenhum é prop de R3F/DOM nem campo de objeto vindo de
 * fora (headPitch/headScale ficam fora de propósito: cruzam com
 * src/humans), nenhum é persistido em save. Campo novo fora da
 * tabela só fica longo, nunca quebra. Alvos `pNN` não existem como
 * identificador em src/arca.
 */
const INTERNAL_FIELD_RENAMES: Record<string, string> = {
  torsoPitch: "hm", drawCalls: "_c", shadowDrawCalls: "_e",
  rainIntensity: "hk", curlRight: "h1", curlLeft: "h2",
  baseFactor: "hw", breathBob: "h8",
  rightHandX: "ie", rightHandY: "ic", rightHandZ: "ib",
  leftHandX: "il", leftHandY: "ij", leftHandZ: "ii",
  rightElbowX: "ht", rightElbowY: "hq", rightElbowZ: "hs",
  leftElbowX: "hv", leftElbowY: "hr", leftElbowZ: "hu",
  mouthOpen: "h4", browRaise: "h6", headYaw: "je",
  mouthCurve: "iz", timeOfDay: "hp", stepAside: "jb",
  browAngle: "i9", sunIntensity: "ji", toolFade: "kg",
  propScaleX: "ix", propScaleY: "iw", propScaleZ: "iv",
  toolRadius: "iu", toolAX: "i6", toolAY: "h3", toolAZ: "ig",
  toolBX: "i5", toolBY: "ia", toolBZ: "i4",
  propX: "jc", propY: "iy", propZ: "i2",
  // Rodada seguinte (Agente 1): paleta/estado do ambiente, pose e
  // orçamento adaptativo — mesma auditoria da tabela acima (só
  // src/arca, nenhum fora, nenhum persistido, nenhum prop de
  // R3F/DOM; a união de chaves em string de player-build renomeia
  // junto e continua casando com a propriedade).
  seasonIntensity: "jj", windIntensity: "iq", floodLevel: "mq",
  workProgress: "ph", skyHorizon: "jg", bobScale: "ka",
  armSwingScale: "kd", hemisphereIntensity: "jo",
  hemisphereSky: "jy", ambientIntensity: "ke",
  hemisphereGround: "kt", dawnShafts: "ni", fadeStart: "lb",
  fadeAmount: "lc", workWeight: "_g", clearingIntensity: "ow",
  condensation: "lf", sampleSeconds: "mz", limbThickness: "lu",
  declaredFps: "nh", targetFps: "mj", dispersalClass: "zd",
  cleaningProgress: "p8", rainbowIntensity: "nt",
  nightSkyIntensity: "yo", cloudShadows: "t5", hullComplete: "te",
  stockLevel: "np", bundleScaleX: "l8", bundleScaleY: "l7",
  bundleScaleZ: "l6", harvestProgress: "p1", sowingProgress: "pl",
  rationProgress: "pp", shoulderDrop: "kr", headForward: "jk",
  stillness: "kh",
  // Rodada seguinte (Agente 1): paleta (skyTop/fogNear/fogFar),
  // trilhas (reveal), pose social/despedida (retreat/stepBack/
  // routine/restCue/socialInput), figurino (skirtLength/headCover/
  // fabric), feixe/prop (bundle*/propRot*), corvo/pomba (birdState),
  // caixa de colisão (rotationY), cor de canteiro (varaEscura) e
  // tabela do gate de beats (criterion) — mesma auditoria: só
  // src/arca, nenhum lido fora, nenhum persistido, nenhum prop de
  // R3F/DOM; as chaves em string de player-neighbor-tools
  // (propRotX/propRotZ) renomeiam junto e continuam casando.
  reveal: "hn", skyTop: "jf", fogNear: "jp", fogFar: "jq",
  retreat: "kw", stepBack: "kj", rotationY: "kk", routine: "ks",
  varaEscura: "jv", restCue: "kx", socialInput: "ku",
  skirtLength: "lk", headCover: "lw", bundleX: "l5",
  bundleY: "l4", bundleZ: "l3", bundleRotX: "mf",
  propRotX: "pq", propRotZ: "nb", birdState: "pb",
  criterion: "_j", fabric: "mt",
  // Rodada seguinte (Agente 1): peso de blend das poses (weight,
  // o mais frequente que restava), postura/figurino, paleta
  // (ground), peças de evento (pieces), estação do ambiente
  // (season — objeto nasce em construction-play e só é lido em
  // src/arca) e campos de cor/estado das camadas. Mesma auditoria:
  // nenhum lido fora de src/arca como contrato (ocorrências fora
  // são objetos/texto alheios), nenhum persistido, nenhum prop de
  // R3F/DOM; a chave em string "stoop" da união de player-build
  // renomeia junto e continua casando com a propriedade.
  stoop: "i7", ground: "hf", pieces: "i3",
  season: "hl", torsoDepth: "nk", restPose: "ln",
  doorSealed: "mw", layerColor: "od", hemColor: "oe",
  strapColor: "nn", sandalColor: "nr", headCoverColor: "qs",
  dryingIntensity: "oo", pousoPhase: "nw", birdKind: "pc",
  footTraffic: "ng", workProp: "pg", headShake: "oh",
  handRight: "oi", lyreListenInput: "oc", domesticInput: "oq",
  scarf: "lm", headBow: "ma", handDir: "me", turnAway: "mi",
  // Rodada seguinte (Agente 1, enxugamento compensatório): orçamento
  // do ambiente (triangles/stations/activity/byKind), recintos
  // (housing_class/corridorWidth/ocupação/área/aspecto/wallHeight —
  // objetos nascem e morrem em src/arca; bounds_m/dimensions_m ficam
  // fora porque o decoder do JSON de conceito emite essas chaves),
  // pose (handSpread/handY/handZ/rightWristY/leftWristY/handTip —
  // as chaves em string de player-neighbor-tools renomeiam junto),
  // paleta/camadas (skyTint/groundTint/hillTint/riverFlow/riverFoam/
  // sunIntensityScale/sunElevationScale/moonPhase/mistBanks/
  // fieldLevel/wetness), figurino/props (cuffColor/beltColor/
  // beardColor/shadowColor/lampColor/goodsColor/barroClaro/
  // tabuaEscura/propKind/itemSize/breadScale/carryProp) e estado
  // interno (targetIndex/departure/pointers/fronts/purpose/
  // doorWeight/restAnim/gazeWeight/socialTime/nocturnality/
  // soundWeight/rhythmHz/silhouetteHeight/groundDisc/amplitude/
  // smoothedFps/minSide). Mesma auditoria das rodadas acima: nenhum
  // lido fora de src/arca como contrato, nenhum persistido, nenhum
  // prop de R3F/DOM (moonPhase é prop de componente próprio da
  // cena, definição e uso renomeiam juntos).
  triangles: "_d", stations: "zu", housing_class: "lv",
  activity: "mg", handSpread: "xb", corridorWidth: "p7",
  targetIndex: "nm", mistBanks: "rn", departure: "p6",
  pairOccupancy: "pr", groupOccupancy: "p2", minPairArea: "ps",
  minGroupArea: "pt", maxPairAspect: "pu", maxGroupAspect: "pv",
  wallHeight: "pi", skyTint: "pn", cuffColor: "q1",
  pointers: "jm", restAnim: "qi", breadScale: "q7",
  wetness: "p9", gazeWeight: "qw", socialTime: "rg",
  carryProp: "q3", lampColor: "rp", nocturnality: "qn",
  soundWeight: "qd", rhythmHz: "rl", silhouetteHeight: "qh",
  goodsColor: "qv", rightWristY: "rk", leftWristY: "ro",
  riverFlow: "rj", riverFoam: "rh", groundTint: "ru",
  hillTint: "rq", sunIntensityScale: "rc",
  sunElevationScale: "sj", moonPhase: "s8", beardColor: "r2",
  handTip: "qt", groundDisc: "om",
  barroClaro: "q9", tabuaEscura: "qb", propKind: "rm",
  beltColor: "uc", shadowColor: "sn", amplitude: "ue",
  fieldLevel: "xk", smoothedFps: "pm", byKind: "_b",
  minSide: "ob", fronts: "u9", purpose: "sv",
  doorWeight: "tq", handY: "rs", handZ: "rr",
  // Rodada seguinte (Agente 1, enxugamento compensatório): olhar das
  // poses (gaze), proporções/figurino do design criado em src/arca
  // (lowerArm/upperArm/upperLeg/lowerLeg/torsoLength/shoulderWidth/
  // elbow/beard/hair/tunic — hipWidth fica fora: o gait de src/humans
  // lê design.hipWidth; skin fica fora: def.skin é nó do JSON GLB),
  // tipos de peça/cor das camadas (mist/tabua/trilha/jarro/barro/
  // pedra/bundle/parts — as chaves em string renomeiam junto e
  // continuam casando), estado interno (action/offset/layers/
  // progress) e campos longos do ambiente/pose (coverRemovalProgress
  // … dispersalProgress). Mesma auditoria das rodadas acima: nenhum
  // lido fora de src/arca como contrato (farewellTone/embarkedGroups/
  // visual/animalKey/exited/stage/posture/quality/enabled/input
  // ficam fora de propósito — cruzam com núcleo/UI/save/JSON/DOM),
  // nenhum persistido, nenhum prop de R3F/DOM (progress é prop de
  // componente próprio, definição e uso renomeiam juntos).
  gaze: "io", lowerArm: "jh", upperArm: "jl", upperLeg: "jt",
  lowerLeg: "ju", torsoLength: "kf", shoulderWidth: "kv",
  elbow: "mu", beard: "ko", hair: "i8", tunic: "kp",
  mist: "ne", tabua: "ja", trilha: "kq", jarro: "i1",
  barro: "kb", pedra: "ky", action: "mx",
  progress: "le", parts: "jn",
  coverRemovalProgress: "vv", riverLevelOffset: "ss",
  riverWidthScale: "sq", canteiroWetness: "t6",
  canteiroDust: "t7", plantingFactor: "s1", driftDirection: "xo",
  lampBrightness: "u3", shoulderDropExtra: "yk",
  distanceToPlayer: "xp", interiorAtmosphere: "_2",
  voyagePhase: "uh", distanceTravelled: "_u", domesticAnim: "ry",
  fogNearScale: "th", finalPresence: "vp",
  atmosphereIntensity: "wc",
  // silhouettes fica fora: a renomeação atingiria o caminho
  // "./animal-silhouettes" e quebraria o import na build.
  trailFreshness: "zp", dispersalProgress: "_3",
  // Rodada seguinte (Agente 1, enxugamento compensatório): campos
  // internos restantes de entrada/pose/ambiente/cena auditados um a
  // um — nenhum lido fora de src/arca como contrato (props
  // cameraSettings/inputBindings/onGameStateChange/onHelpers/
  // onHullState/onGrowth/constructionSpeed/constructionAutoOrders/
  // adaptiveEnvironment/adaptiveTargetFps só circulam entre
  // ArcaPage/ArcaScene/NoePlayer, todos em src/arca; App.tsx só
  // passa doorOpen/paused, que ficam fora), nenhum persistido em
  // save, nenhum prop de R3F/DOM. As chaves em string de
  // player-neighbor-tools (rightWristX/leftWristZ/propBobWeight/
  // leftArmWeight/rightArmWeight) e o Pick<TitleOptions,
  // "motionScale"> renomeiam junto e continuam casando com a
  // propriedade. Fora de propósito: intensity/quality/status/phase/
  // paused (contrato three/UI/núcleo), doveSendDays/windowOpen/
  // moduleId/animalKey/farewellTone/headPitch/headScale/hipWidth
  // (núcleo/UI/humans), gamepadSensitivity/mouseSensitivity/
  // invertMouseY/invertGamepadY/deadzone (settings UI/desktop),
  // bounds_m/dimensions_m/module_id/animal_key (JSON), calloutCue
  // (função importada homônima na ArcaPage) e silhouetteClass
  // (metadado de catálogo já fora do embarcado).
  centerCameraGamepadButton: "xu", interactGamepadButton: "w8", interactKeyboard: "u5",
  runGamepadButton: "wm", runKeyboard: "ul", fogFarScale: "tj",
  canopyColor: "vz", crownTint: "t3", horizonGlow: "u6",
  cloudShadow: "zh", greenness: "u7", motionScale: "uu",
  vigilLight: "uj", mudFactor: "ut", layersOff: "yu",
  longShadows: "yt", activeBirds: "_s", dryness: "vt",
  ripples: "ym", fatigue: "xl", altarFire: "c_",
  dawnMist: "zf", sunDirection: "zr", oppositeGlow: "l_",
  darkness: "xq", getPlayerPosition: "xf", cameraSettings: "t8",
  inputBindings: "qr", floorsDone: "xi", cooldownSeconds: "zg",
  hipHeightScale: "yx", headPitchExtra: "yy", stepLiftScale: "yg",
  offeringSmoke: "_v", shadowLengthFactor: "z0", sealingProgress: "z4",
  livingIntensity: "w3", interactPressed: "yw", waitUntilDay: "x9",
  doveSendings: "d_", greenFactor: "yz", propBobWeight: "uq",
  moveMagnitude: "_p", leftArmWeight: "uw", rightArmWeight: "wq",
  prevCenterCamera: "z6", centerCameraPressed: "e_", declaredFpsSampleId: "_4",
  orderToken: "s2", lastOrderToken: "f_", hasOrderToken: "m_",
  strideScale: "ye", measureLine: "yr", seatedTarget: "yl",
  milkyWayVisibility: "n_", starVisibility: "zv", moonVisibility: "g_",
  interiorPhase: "yv", ageBand: "uf", activeSmoke: "_w",
  activeMotes: "_y", stoopExtra: "yf", stallsOpen: "zw",
  hideValley: "w9", goldenDust: "za", sitHeadPitch: "yj",
  housingClass: "_i", glancePeriod: "h_", usedDepth: "r8",
  vigilPosition: "o_", focusDistance: "xh", canopyFlutter: "p_",
  smallBirdSignal: "q_", shadowDirection: "z3", propRadiusScale: "r_",
  shedLayers: "_z", bowlScaleX: "x4", reaction: "un",
  stockRemaining: "$s", servedFraction: "$f", torsoRoll: "ya",
  dwellLeft: "vr", careClass: "zi", prevInteract: "z5",
  moonPosition: "w1", birdProgress: "s_", belowSeconds: "zk",
  tiltX: "pj", bustle: "ub", swayPhase: "yd",
  glanceDepth: "t_", crossRadius: "i_", turnRate: "wd",
  maxLevel: "_5", gestureTime: "u_", flexibility: "_6",
  animalRotated: "_0", casters: "_m", wetMargin: "v_",
  turnScale: "w_", socialCue: "lj", shakeRate: "wj",
  grainSway: "xd", gazeScale: "xg", flapPhase: "xj",
  doorPivot: "qy", twinklePhase: "zn", soilMoisture: "zy",
  angularSpeed: "_7", aboveSeconds: "rb", sitPitch: "qf",
  sitFootZ: "qg", hayScent: "tf", onNearDoor: "s4",
  onInteract: "s5", lastAction: "w5", knobScaleX: "w7",
  goodsLevel: "_8", birdAction: "x5", placements: "qk",
  jarSegments: "kl", jarProfile: "kn", rainDrops: "qj",
  cloudPuffs: "q2", calloutInput: "l2", embarkInput: "l1",
  exitInput: "l0", lyreInput: "lr", rightWristX: "mm",
  rightWristZ: "mk", leftWristX: "mp", leftWristZ: "mo",
  armRaise: "pd", station: "_a", objectiveId: "qm",
  traditionName: "r9", dimensionBasis: "_o", constructionSpeed: "_n",
  onGameStateChange: "s6", onHelpers: "z9", onHullState: "z8",
  onGrowth: "_q", constructionAutoOrders: "_9", adaptiveEnvironment: "_t",
  adaptiveTargetFps: "a_", wTrabalhar: "lh", wColetar: "mh",
  // Rodada seguinte (Agente 1, enxugamento compensatório): campos e
  // tipos de peça internos restantes auditados um a um — recintos
  // (depth, nasce em plannedEnclosures), figurino (layer), dispersão
  // (control/endHeight/flight), interior (drips/compost/poeira/
  // palha/vapor), vida (motes/strength), trilhas (pegada/sulco/
  // marks), pose do Noé/família (blend/shoulder/
  // wrist/direction/torso/skirt/theta/velocity/accel/stance/vigil/
  // phrase/ackAge/seated/cooldown/smallBird), ambiente (ceiling/
  // heading/river/neutra/tecido/esteira/monte/lamps/measure/goods/
  // threshold/debris/junco/fumaca/mudPatches/puddles/stars/houses/
  // tents/level) e cena (certainty/destKey/doorBuilt/complete).
  // Mesma auditoria das rodadas acima: nenhum lido fora de src/arca
  // como contrato, nenhum persistido, nenhum prop de R3F/DOM; os
  // tipos de peça/cor (poeira/pegada/sulco/tecido/esteira/monte/
  // fumaca/palha/vapor/junco) e a estação "neutra" nascem e são
  // consumidos só em src/arca, então a string renomeia junto e
  // continua casando. Fora de propósito: solido/cesto/feixe (valores
  // do núcleo: module.visual/helper.tool), revealFraction/foodDays/
  // stock/birds (contrato do núcleo/save), order (helper.order do
  // núcleo + rotation.order do three), media/baixa (qualidade da
  // UI) e stride/cadence (campos do HumanDesign lidos por
  // src/humans/gait fora de src/arca — renomear quebraria a
  // passada). Alvos tNN não existem como identificador em src/arca.
  layer: "kz", control: "ot", endHeight: "vq",
  drips: "p5", compost: "ov", motes: "s7", pegada: "mn",
  blend: "nj", ceiling: "r1", heading: "p0", river: "ns",
  certainty: "r0", neutra: "jw", tecido: "sg", esteira: "p4",
  monte: "nd", lamps: "u2", marks: "_f", flight: "rw",
  measure: "_h", goods: "u8", threshold: "yb", debris: "ze",
  junco: "s9", fumaca: "p3", mudPatches: "yp", puddles: "yn",
  stars: "yh", houses: "_r", tents: "zq", palha: "wx",
  vapor: "r7", destKey: "b_", doorBuilt: "zc", complete: "vy",
  smallBird: "yi", velocity: "qa", phrase: "us", ackAge: "ug",
  seated: "wl", cooldown: "vx", accel: "x7", stance: "rf",
  shoulder: "nq", wrist: "pf",
  strength: "qc", vigil: "li", torso: "my",
  skirt: "qe", level: "nf", sulco: "sl",
  poeira: "nc",
  // Rodada seguinte (Agente 1, enxugamento compensatório): campos
  // internos restantes auditados um a um — família (displayName),
  // trabalho (wAlimentar/wEntregar/deliverAge), órbita própria
  // (onPointerEnd/pinchDistance/thetaDelta/phiDelta/panOffset/
  // minDistance/maxDistance/minPolarAngle/maxPolarAngle/enablePan/
  // enableRotate/enableDamping/dampingFactor/deferInputUpdate —
  // definição e usos só em src/arca), ambiente (dust/igniteHour/
  // smokePerSource/lampsPerHouse/lampsPerTent/jarroClaro/campFactor/
  // terraPisada/barroEscuro/caminhoClaro/tabuaClara/stockScent/
  // timeSeconds/speedFactor/dawnColor/capimNovo/sproutSway/desgaste/
  // madeiraEscura/trilhaAldeia/amarracao/herdSpread/gotaEscura/
  // driftSpeed e cores de paleta), recintos (wall_height_m/
  // gate_center_m/module_id/usedWidth — objetos nascem em
  // plannedEnclosures e só são lidos em src/arca; bounds_m/
  // dimensions_m seguem fora, o decoder do JSON emite essas
  // chaves), pose (calloutAnim/freeInput/bowlScaleY/bowlScaleZ/
  // workWrist/workElbow/pushWrist/pushElbow/handNormal/staffTop/
  // carryColorKey/domesticPose/calloutPose/fingerPose/embarkAnim/
  // glanceSide/stillScale/shakePhase/knobScaleY/preachingInput/
  // lyreListenAnim), cena (growthProgress/doorReveal/publishKey/
  // waypoints/zoomLog/assumedOpen/originArr/handBase/colorMode/
  // clothKind/boxOnGround/cabraEscura) e limites próprios
  // (minX/maxX/minZ/maxZ/halfLength). Mesma auditoria das rodadas
  // acima: nenhum lido fora de src/arca como contrato, nenhum
  // persistido, nenhum prop de R3F/DOM, nenhum importado de fora;
  // as strings internas ("desgaste" como tipo de marca, "colorMode"
  // no Omit) renomeiam junto e continuam casando. Fora de
  // propósito: userData/instanceColor/instanceMatrix/setColorAt/
  // computeBoundingBox/emissiveIntensity/shadowMap/blending/
  // setFromObject/setFromEuler/setDrawRange (API do three),
  // pointerId (PointerEvent), baseColorFactor/emissiveFactor
  // (chaves do glTF), tool (helper do núcleo) e diameter (só
  // parâmetro local, o minificador já renomeia). Alvos tNN não
  // existem como identificador em src/arca.
  displayName: "vu", wAlimentar: "r6", onPointerEnd: "s3",
  dust: "hj", wall_height_m: "x8", pinchDistance: "ur",
  madeiraEscura: "w2", gate_center_m: "zb", igniteHour: "td",
  calloutAnim: "wa", smokePerSource: "zz", growthProgress: "_l",
  wEntregar: "r5", freeInput: "rv", lampsPerHouse: "j_",
  thetaDelta: "sf", jarroClaro: "u4", campFactor: "xv",
  bowlScaleZ: "xw", bowlScaleY: "xx", workWrist: "r3",
  workElbow: "r4", usedWidth: "uk", terraPisada: "we",
  barroEscuro: "zl", lampsPerTent: "k_", caminhoClaro: "zj",
  preachingInput: "z7", lyreListenAnim: "x_", pushWrist: "uo",
  module_id: "yq", handNormal: "xc", staffTop: "sm",
  maxPolarAngle: "ys", carryColorKey: "_1", minX: "h5",
  trilhaAldeia: "zo", pushElbow: "wr", domesticPose: "y_",
  clothKind: "xt", amarracao: "x6", tabuaClara: "yc",
  stockScent: "zt", publishKey: "wu", phiDelta: "lq",
  maxX: "fy", halfLength: "qu", doorReveal: "tt",
  deliverAge: "tw", zoomLog: "lg", timeSeconds: "_k",
  speedFactor: "zx", minDistance: "qo", calloutPose: "t9",
  cabraEscura: "ua", boxOnGround: "q8", assumedOpen: "ud",
  waypoints: "zm", panOffset: "nx", originArr: "ql",
  handBase: "oj", dawnColor: "t2", colorMode: "t4",
  capimNovo: "q4", minZ: "hh", stillScale: "wg",
  sproutSway: "wi", shakePhase: "wk", desgaste: "tu",
  maxDistance: "qp", minPolarAngle: "z_", enablePan: "qx",
  enableRotate: "xm", enableDamping: "xn",
  dampingFactor: "xr", maxZ: "ho", knobScaleY: "w6",
  herdSpread: "xa", gotaEscura: "tg", glanceSide: "xe",
  fingerPose: "tk", embarkAnim: "tl", driftSpeed: "tm",
  deferInputUpdate: "q0",
  // Rodada seguinte (Agente 1, enxugamento compensatório): estado
  // interno do gamepad (prevRun/cameraX/cameraY/moveX/moveY —
  // definição e usos só em player-input/NoePlayer; moveX também é
  // parâmetro local de player-movement, renomeia junto sem mudar
  // contrato). Auditoria: nenhuma string com esses nomes em
  // src/arca, nenhum lido fora, nenhum persistido. `center` fica
  // fora de propósito: é valor de CSS ("center") em strings da
  // cena e a renomeação atingiria a string.
  prevRun: "s0", cameraX: "q6", cameraY: "q5",
  moveX: "oa", moveY: "n9",
  // Rodada seguinte (Agente 1, enxugamento compensatório): tipos de
  // peça/cor das camadas (cone/vara/feno — as strings de kind/prop e
  // as chaves de COLORS nascem e são consumidas só em src/arca, então
  // renomeiam junto e continuam casando; coneGeometry não casa o \b),
  // métodos dos builders de ambiente (pole/post), layout dos
  // recintos (columns/rows/rotated/access — objetos nascem em
  // plannedEnclosures e só são lidos em src/arca; nenhuma string
  // "access" na cena, o kind homônimo do núcleo não passa por aqui),
  // ajudante/vizinho (mover/trade — prop e campo só circulam entre
  // ArcaScene/construction-play/avatares), interior (water/lamp),
  // mercado (stall/openOrder) e pose (lean, campo do stepNoeWork).
  // Mesma auditoria das rodadas acima: nenhum lido fora de src/arca
  // como contrato (fora só prosa: "mover"/"vara" em texto de UI,
  // "cone" em comentário do pilgrimage), nenhum persistido, nenhum
  // prop de R3F/DOM (role fica fora: é atributo ARIA na ArcaPage;
  // foot/idle ficam fora: cruzam com src/animals e src/humans;
  // alpha fica fora: o GLSL já encurta p/ "al" no compactGlsl).
  // Alvos yN/kN de 2 letras não existem como identificador em
  // src/arca (auditado) — tNN já tem 4 e não enxugaria nome de 4.
  mover: "y1", vara: "y2", feno: "y3", pole: "y4",
  post: "y5", columns: "y6", rows: "y7", trade: "y9", water: "k0", stall: "k1", rotated: "k2",
  lean: "k3", lamp: "k4", openOrder: "k5",
  // Rodada seguinte (Agente 1, enxugamento compensatório): campos/
  // métodos internos restantes auditados um a um no bundle — scratch
  // de instância/pose (dummy/pitch/staffTip/midpoint/forward/grip/
  // knee/propA/propB/skirtX/skirtVx/skirtZ/skirtVz/doorYaw/distAcc/
  // maxLife), dedos (along/spread/drop), guardas da rampa
  // (span), limites do canteiro (groundY), builders de ambiente
  // (smoke/jitter — método e campo homônimo da vida renomeiam
  // juntos), mover (route/moving — MoverState nasce e morre em
  // src/arca), gesto/peças-guia (active), paleta (frame), colisão/
  // recintos (candidates), gamepad (zoom/running — estado próprio
  // de player-input, lido só no NoePlayer), trabalho (wPote/
  // wFeixe) e doméstico (breadX/breadY/breadZ). Mesma auditoria das
  // rodadas acima: nenhum lido fora de src/arca como contrato
  // (ocorrências fora são objetos alheios: midpoint/knee/drop do
  // lab, running do motor de áudio), nenhum persistido, nenhum
  // prop de R3F/DOM, nenhuma string com o nome; os locais GLSL
  // along/span/forward renomeiam junto no template e continuam
  // casando. Fora de propósito: speed (shorthand no objeto de
  // opções do sceneTick do núcleo — renomear quebraria o tick),
  // origin (Ray.origin do three), connected (Gamepad.connected),
  // cross (builtin GLSL), placement/quantity/stage (núcleo/UI),
  // betume/madeira/cesto/linho (valores do núcleo) e
  // hipHeight/ankleHeight/legOffset/thighLength/shinLength
  // (design de src/humans) e life (atingiria o caminho
  // "./environment-life" e quebraria o import, como silhouettes).
  // Alvos k6–k9/jN/mN/nN/oN de 2 letras
  // não existem como identificador em src/arca (auditado).
  dummy: "k6", pitch: "k7", smoke: "k8", jitter: "k9",
  route: "j0", staffTip: "j1", midpoint: "j3",
  forward: "j4", candidates: "j5", active: "j6", moving: "j7",
  wPote: "j9", wFeixe: "m0", propA: "m1",
  propB: "m2", breadX: "m3", breadY: "m4", breadZ: "m5",
  skirtX: "m6", skirtVx: "m7", skirtZ: "m8", skirtVz: "m9",
  along: "n1", drop: "n2", span: "n3",
  groundY: "n5", maxLife: "n8",
  grip: "o0", doorYaw: "o1", distAcc: "o2",
  // Rodada seguinte (Agente 1, enxugamento compensatório): campos
  // internos restantes auditados um a um no bundle — seed (pelagem/
  // vida/trilhas/luz/social: definição e leitura só em src/arca,
  // inclusive a prop JSX entre camadas do ambiente; o seed de
  // src/humans é parâmetro posicional, fora daqui), hour (quadros
  // da paleta do dia, nascem e morrem em environment-config/scene),
  // alpha (opacidade das marcas/camadas e local GLSL dos shaders
  // próprios — declaração e usos renomeiam juntos no template),
  // prop (peça do modo livre/saída e tipo de peça dos vizinhos: as
  // strings "prop" renomeiam junto e continuam casando), sway
  // (pose social/descanso; o sway de src/animals é objeto alheio,
  // fora de src/arca), frames (amostrador de FPS da construção),
  // head (tipo de peça dos avatares: strings e chaves PER_* renomeiam
  // juntas; nenhum document.head na cena) e move (scratch do
  // NoePlayer). Mesma auditoria das rodadas acima: nenhum lido fora
  // de src/arca como contrato, nenhum persistido, nenhum prop de
  // R3F/DOM. Fora de propósito: rest (helper.rest do núcleo/save),
  // target (orbit.target próprio, mas event.target é DOM) e cache
  // (só parâmetro local, o minificador já renomeia). Alvos o3–o9/x0
  // não existem como identificador em src/arca (auditado).
  seed: "o3", hour: "o4", prop: "o6", sway: "o7",
  frames: "o8", head: "o9", move: "x0",
  // Rodada seguinte (Agente 1, enxugamento compensatório): valores
  // internos de estado/pose/recinto auditados um a um — nenhum
  // (cue/ferramenta/figurino desligado), provado (gate de beats),
  // ausente (ave), depois (peça da ronda), caminho/fogo (tipo de
  // peça do canteiro), observar/conversar/ignorar (rotina do
  // vizinho), despedir/guiar/acalmar (papel de saída/embarque),
  // oracao (momento doméstico), machado/martelo (ferramenta da
  // família), aldeao/anciao (ofício/idade do vizinho), adulto
  // (faixa etária do ajudante), service_spine/frontage (modo de
  // encaixe dos recintos) e as classes de alojamento
  // (large_mammal…insectarium, chaves de animalPlanning). Mesma
  // auditoria das rodadas acima: nenhum valor é lido fora de
  // src/arca (zero ocorrência entre aspas fora), nenhum é
  // persistido, nenhum aparece dentro de frase/hífen em string da
  // cena (a renomeação não toca prosa nem caminho de import) e
  // nenhum é classe CSS. Fora de propósito: sempre (prosa da ficha
  // do catálogo em animal-silhouettes), estoque/antes/saida/faixa/
  // aguas/pomba/titulo/limpeza/cobertura/trilhas (frase, hífen ou
  // import com a palavra), refeicao/musico/corvo/altar/espera/
  // chuva (valor do núcleo/UI) e jovem/idoso (prosa). Alvos aN/bN/
  // cN de 2 letras não existem como identificador em src/arca
  // (auditado) nem colidem com os alvos anteriores.
  nenhum: "a0", provado: "a1", ausente: "a2", depois: "a3",
  caminho: "a4", observar: "a5", conversar: "a6", ignorar: "a7",
  despedir: "a8", guiar: "a9", acalmar: "b0", oracao: "b1",
  machado: "b2", martelo: "b3", aldeao: "b4", anciao: "b5",
  adulto: "b6", fogo: "b7", service_spine: "b8", frontage: "b9",
  large_mammal: "c0", herd_mammal: "c1", medium_mammal: "c2",
  large_bird: "c3", small_bird: "c4", small_mammal: "c5",
  small_cage: "c6", terrarium: "c7", micro_terrarium: "c8",
  insectarium: "c9",
  // Rodada seguinte (Agente 1, enxugamento compensatório): valores
  // internos restantes auditados um a um — estágio de peça (sempre),
  // estações do vale (primeiras-chuvas/inverno-chuvoso/verao-seco;
  // primavera fica fora: é valor do núcleo, Season de src/game),
  // classes de dispersão/vigília (rebanho-limpo/grandes-herbivoros/
  // pequenos-mamiferos/repteis-margem/repteis-anfibios/
  // pequenos-cobertura; carnivoros fica fora: classe do ano dentro
  // do núcleo), fase do interior (cobertura — a alternância casa o
  // nome mais longo primeiro, então pequenos-cobertura não é
  // atingido por dentro), carga do ajudante (sem-carga), poeiras e
  // medida do mercado, volta da ave (volta-com-ramo/nao-volta),
  // postura de descanso (descansando/sentado-vigilia), rota
  // (uma-vez/voltar-casa), tarefas/figurino (buscar-agua/
  // pelo-de-cabra/adulta-jovem/la-linho), peças do canteiro/
  // interior (balde-agua/jarro-agua/pedra-limite/cestos-fibra/
  // caixa-fardo/pano-pendurado/cesto-residuo/espiga-em-pe/
  // sombra-esteira/sulco-aberto/sulco-coberto/jarro-selado-reserva/
  // rio-subindo), rosto (olho-esq/olho-dir/sobrancelha-esq/
  // sobrancelha-dir), ave da challon (abrir-challon/enviar-corvo/
  // enviar-pomba/ave-pequena), chama da lamparina e layout dos
  // recintos (pen.layout; os layout locais renomeiam junto, sem
  // contrato). Mesma auditoria das rodadas acima: zero ocorrência
  // como valor fora de src/arca (sempre/cobertura/chama/layout fora
  // só em prosa/comentário), nenhum persistido, nenhum em caminho
  // de import nem classe CSS; sempre em prosa só na ficha do
  // catálogo, que o stripCatalogueMetadata já removeu antes deste
  // transform. Fora de propósito: embarcar-animais (objectiveId do
  // núcleo, vem na string empacotada de integration.ts), modo-livre
  // e despedida (dentro da prosa do criterion do gate de beats),
  // em-pe (dentro de espiga-em-pe) e contract (caminho
  // "../game/scene-contract"). Alvos dN/eN/fN/gN de 2 letras não
  // existem como identificador em src/arca (auditado).
  sempre: "d1", "primeiras-chuvas": "d2", "inverno-chuvoso": "d3",
  "verao-seco": "d4", "rebanho-limpo": "d5",
  "grandes-herbivoros": "d6", "pequenos-mamiferos": "d7",
  "repteis-margem": "d8", "repteis-anfibios": "d9",
  "pequenos-cobertura": "e0", cobertura: "e1", "sem-carga": "e5",
  "poeira-palha": "e6", "poeira-debulha": "e7", "poeira-terra": "e8",
  "poeira-grao": "e9", "poeira-rua": "ej", "medida-peso": "ek",
  "volta-com-ramo": "en", "nao-volta": "eo", descansando: "ep",
  "sentado-vigilia": "eq", "uma-vez": "er", "voltar-casa": "et",
  "buscar-agua": "eu", "pelo-de-cabra": "ev", "adulta-jovem": "ew",
  "la-linho": "f0", "balde-agua": "f1", "jarro-agua": "f2",
  "pedra-limite": "f3", "olho-esq": "f4", "olho-dir": "f5",
  "sobrancelha-esq": "f6", "sobrancelha-dir": "f7",
  "abrir-challon": "f8", "enviar-corvo": "f9", "enviar-pomba": "fa",
  "ave-pequena": "fb", "cestos-fibra": "fc", "caixa-fardo": "fe",
  "pano-pendurado": "fh", "cesto-residuo": "fi", "espiga-em-pe": "fj",
  "sombra-esteira": "fn", "sulco-aberto": "fo", "sulco-coberto": "fq",
  "jarro-selado-reserva": "fr", "rio-subindo": "ft", chama: "fu",
  // Rodada seguinte (Agente 1, enxugamento compensatório): valores
  // internos restantes auditados um a um — ferramenta/carga da
  // família e dos vizinhos (feixe/pote/cajado/odre/saco/nenhuma),
  // camada do ambiente (trilhas/titulo; o import
  // "./environment-titulo" não renomeia, a guarda de caminho barra
  // nome colado em "-"), figurino (lenco/xale/manto/pano), peça do
  // interior/mercado/dispersão (cama/oleo/olaria/pena/ninho),
  // rosto (nariz), papel de embarque/saída (abrir_caminho/
  // dar_distancia/trazer_pedra/arrumar_lenha/reverencia), borda do
  // recinto (min_x/max_x/min_z/max_z — nascem em plannedEnclosures
  // e só são lidas em src/arca), propósito/tipo de água (agua; os
  // valores hifenizados buscar-agua/balde-agua/jarro-agua não são
  // atingidos pela guarda), faixa etária (idoso; idoso-vigoroso
  // idem) e banda/recado do movimento (leve/modulo). Mesma
  // auditoria das rodadas acima: zero ocorrência entre aspas fora
  // de src/arca, nenhum persistido em save, nenhum em classe CSS
  // nem caminho de import; as chaves homônimas (COLORS.feixe,
  // PURPOSE_HUE.agua, layers.titulo, bandas de idade) renomeiam
  // junto e continuam casando. Fora de propósito: despedida/escuta
  // (prosa do criterion do gate de beats), estoque (valor do
  // recado, mas também palavra de prosa/contrato em toda a cena) e
  // pesada (tom da despedida do núcleo). Alvos gN/ga–gu de 2
  // letras não existem como identificador em src/arca (auditado)
  // nem colidem com os alvos anteriores.
  feixe: "g0", pote: "g1", trilhas: "g2", lenco: "g3",
  xale: "g4", cama: "g5", saco: "g6", nariz: "g7", oleo: "g8",
  pena: "g9", ninho: "ga", abrir_caminho: "gb",
  dar_distancia: "gc", trazer_pedra: "gd", arrumar_lenha: "ge",
  reverencia: "gf", titulo: "gg", min_x: "gh", max_x: "gi",
  min_z: "gj", max_z: "gk", agua: "gl", idoso: "gm",
  olaria: "gn", cajado: "go", manto: "gp", pano: "gq",
  odre: "gr", nenhuma: "gs", leve: "gt", modulo: "gu",
  // Rodada seguinte (Agente 1, enxugamento compensatório): props
  // do ShaderLayer (environment-shared) — vertex/fragment são
  // contrato só dentro de src/arca (quem passa é camada da cena,
  // quem lê é o próprio ShaderLayer; nenhum uso fora de src/arca,
  // nenhuma string com o nome, e nos templates GLSL as palavras
  // só aparecem em comentário). Embarcavam inteiras em ~38
  // ocorrências (prop JSX compilada + desestruturação/tipo);
  // vertexShader/fragmentShader não são atingidos (fronteira de
  // palavra). Alvos gv/gw livres em src/arca (auditado).
  vertex: "gv", fragment: "gw",
  // Rodada seguinte (Agente 1, enxugamento compensatório):
  // campos internos restantes que embarcavam longos — prop/
  // orçamento dos vizinhos (neighbors, escrita e leitura só em
  // src/arca), campo privado da colisão (hits), ciclo do pé
  // (planted/foot; as chaves em string "foot" de paint/setPart
  // renomeiam junto e continuam casando), tom da camada de
  // vida e variável local de GLSL
  // (tone, renomeia junto dentro do shader), porte da família
  // (build; o caminho "./player-build" não renomeia, a guarda
  // de caminho barra nome colado em "-") e tabela de tipos de
  // componente do glb-loader (array/bytes, chave e leitura no
  // mesmo módulo; `typeof component.array` renomeia junto).
  // Mesma auditoria das rodadas acima: nenhum é campo de objeto
  // vindo de fora de src/arca, nenhum persistido em save,
  // nenhum em classe CSS nem caminho de import; fora de
  // propósito: posture (animal.posture vem do planejamento),
  // esposa/aves (valor que cruza com UI/núcleo), skin (design
  // de src/humans) e scene/next/events/groupId (contrato do
  // núcleo/UI). Alvos gz/h0/h7–hd de 2 letras não existem como
  // identificador em src/arca (auditado; gx/gy/hx/hy/hz existem
  // como variável local e ficam fora).
  neighbors: "gz", hits: "h0", planted: "h7",
  tone: "h9", bytes: "hd",
  // Rodada seguinte (Agente 1, enxugamento compensatório): tool
  // (peça instanciada da família/vizinhos e override da cena; as
  // chaves em string "tool" de paint/setPart e das listas de
  // peças renomeiam junto e continuam casando). Mesma auditoria
  // das rodadas acima: zero ocorrências fora de src/arca, nenhum
  // persistido em save, nenhum prop de R3F/DOM, nenhuma classe
  // CSS nem caminho de import. Alvo he de 2 letras não existe
  // como identificador em src/arca nem como alvo anterior.
  tool: "he",
  // Remapeamento de alvos (Agente 1, enxugamento compensatório):
  // 456 alvos de 3–4 letras desta tabela (p00/q01/s100…) viraram
  // alvos livres de 2 letras, priorizados pela frequência na
  // saída embarcada (~6,2 KB estimados; os 64 menos frequentes
  // ficaram longos por falta de alvo livre). Alvo novo auditado
  // por script: não é identificador/token em src/arca (inclui
  // palavras dentro de strings/GLSL), não é chave nem alvo desta
  // tabela, não é string de 2 letras citada neste arquivo (alvos
  // de shader/userData) e não é palavra reservada. As faixas de
  // alvo citadas nos comentários das rodadas acima descrevem a
  // atribuição original e foram superadas por este remapeamento;
  // as chaves e a auditoria de cada rodada seguem valendo.
  // Rodada seguinte (Agente 1): os 63 alvos longos restantes
  // ganharam alvos de 2 letras com `_` (`_a`…`_9`, `a_`…`z_`),
  // que a auditoria anterior não considerava — `_` é `\w`, então
  // os plugins seguintes tratam o alvo como identificador comum.
  // Mesmo critério: nenhum existe como token em src/ inteiro
  // (só `_x`, fora da lista), nenhum é chave/alvo desta tabela
  // nem string citada neste arquivo. 61 remapeados por
  // frequência; stockRemaining/servedFraction (3 ocorrências
  // cada) ficaram longos por falta de alvo livre com `_`.
  // Rodada seguinte (Agente 1, enxugamento compensatório): a
  // faixa `$a`…`$z` também é alvo livre — `$` é identificador
  // válido em JS (propriedade e valor) e nenhum `$<letra>` existe
  // como token em src/ nem como string citada neste arquivo.
  // stockRemaining/servedFraction fecharam em `$s`/`$f` acima e
  // entraram três nomes internos que faltavam, mesma auditoria
  // das rodadas acima (zero contrato fora de src/arca — fora só
  // prosa de códice, que este plugin não toca; nenhum persistido
  // em save, nenhum prop de R3F/DOM, nenhuma classe CSS):
  // dispersao (id da camada do ambiente unificado; o caminho
  // environment-dispersao não renomeia pela guarda de `-`),
  // gota (kind/cor do interior; gotaEscura não renomeia pela
  // guarda de palavra) e rotZ (campo de pose facial/família).
  // cesto ficou fora de propósito: aparece em prosa embarcada
  // do criterion de beat em construction-play.
  dispersao: "$d", gota: "$g", rotZ: "$r",
}
// Guarda de caminho (Agente 1): nome colado em `/` ou `-` não
// renomeia — é segmento de import ("../game/rows", que o renome
// rows→y7 quebrava) ou pedaço de valor hifenizado maior
// (em-pe dentro de espiga-em-pe). Exceção: fechamento JSX
// (</span>) renomeia junto da abertura, senão a tag não casa.
// Valor/campo inteiro continua renomeando: aspas, ponto, espaço
// e chave não são barrados.
const INTERNAL_FIELD_RE = new RegExp(
  `(?:(?<![\\w/-])|(?<=</))(${Object.keys(INTERNAL_FIELD_RENAMES)
    .sort((a, b) => b.length - a.length)
    .join("|")})(?![\\w-])`,
  "g",
)

function shortenInternalFields(): Plugin {
  // Nome que também é campo de objeto do three (this.X em
  // node_modules/three/src) nunca entra na tabela: o renome só
  // vale em src/arca e o acesso .nome num objeto do three
  // (BufferAttribute.array etc.) descasa da definição — foi o
  // erro "reading constructor" em produção (2026-12-16).
  const campoDoThree = new Set(
    ("weight itemSize bundle offset layers depth direction theta "
      + "cone access frame zoom running alpha layout build array "
      + "name type count length position rotation scale visible "
      + "material geometry attributes index normal color uv "
      // spread/knee/foot: parâmetro/local e campo de objeto
      // definido fora de src/arca (solveTwoBoneLeg em
      // src/animals/ik.ts devolve {knee, foot}); o renome só
      // roda em src/arca e a guarda de hífen ainda poupava
      // `-spread`, gerando ReferenceError/undefined em runtime
      // (smoke real 2026-12-16).
      + "spread knee foot").split(" "),
  )
  for (const name of Object.keys(INTERNAL_FIELD_RENAMES)) {
    if (campoDoThree.has(name)) {
      throw new Error(
        `arca-shorten-internal-fields: ${name} também é campo `
        + "de objeto do three — tirar da tabela",
      )
    }
  }
  return {
    name: "arca-shorten-internal-fields",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      const out = code.replace(
        INTERNAL_FIELD_RE,
        (name) => INTERNAL_FIELD_RENAMES[name],
      )
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Hooks do React desestruturados só na saída (Agente 1): o React é
 * CJS, então o import nomeado vira acesso a propriedade do namespace
 * em cada chamada (`u.useRef`, `u.useMemo` — centenas de ocorrências
 * nos chunks da cena) e o minificador não encurta nome de
 * propriedade. Desestruturar uma vez por módulo no lugar do import
 * deixa o nome longo só na desestruturação e cada chamada vira o
 * binding local curto. Só `from "react"` de src/arca (nunca
 * react-dom/jsx-runtime); especificador `type` sai (é só tipo) e
 * `x as y` vira `x:y`. A desestruturação fica onde o import estava,
 * antes de qualquer uso do módulo; fonte/dev/testes legíveis.
 */
function destructureReactImports(): Plugin {
  return {
    name: "arca-destructure-react-imports",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      const out = code.replace(
        /import\s*\{([^}]*)\}\s*from\s*"react"/g,
        (_match, specifiers: string) => {
          const names = specifiers
            .split(",")
            .map((part) => part.trim())
            .filter((part) => part && !part.startsWith("type "))
            .map((part) => part.replace(/\s+as\s+/, ":"))
          if (names.length === 0) return ""
          return "import * as __arcaReact from \"react\"\n"
            + `const {${names.join(",")}}=__arcaReact`
        },
      )
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Globais frequentes com alias só na saída (Agente 1): `Math.` são
 * ~1.100 ocorrências em src/arca e o minificador não encurta nome
 * de global nem de propriedade — cada uma embarca os 5 caracteres.
 * Um `const __arcaMath = Math` por módulo (binding que o
 * minificador renomeia p/ 1–2 letras) troca cada ocorrência por
 * `a.` e economiza ~3 B por uso. Só entra onde o ganho paga a
 * declaração com folga (ocorrências × (nome−1) > 24); módulo com
 * pouco uso fica como está. Auditoria: nenhuma string/template de
 * src/arca contém `Math.`/`Object.`/`Number.` como texto (GLSL
 * incluso), nenhum módulo declara/importa parâmetro com esses
 * nomes, e o alias `__arcaMath`/`__arcaObject`/`__arcaNumber` não
 * existe na fonte — sem colisão com local nenhum. `Math` solto
 * (sem ponto) não é tocado. Fonte/dev/testes legíveis.
 *
 * Construtor global frequente entra na mesma régua (Agente 1):
 * `new Float32Array(` são 87 ocorrências em src/arca, 12 caracteres
 * cada, e o minificador não encurta nome de global. Só o uso como
 * construtor renomeia (`new __arcaFloat32Array(`); uso como tipo
 * (2 anotações em environment-shared) e como valor solto
 * (glb-loader) ficam — nenhuma string/template contém o nome como
 * texto e o alias não existe na fonte. Só entra módulo onde o
 * ganho paga a declaração com folga (usos × (nome−2) > 32, ou
 * seja 4+ usos); módulo com 1–3 usos fica como está.
 */
const GLOBAL_ALIASES = ["Math", "Object", "Number"] as const
const CONSTRUCTOR_ALIASES = ["Float32Array"] as const

function aliasFrequentGlobals(): Plugin {
  return {
    name: "arca-alias-frequent-globals",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      let out = code
      const declarations: string[] = []
      for (const name of GLOBAL_ALIASES) {
        const pattern = new RegExp(`(?<![\\w$.])${name}\\.`, "g")
        const uses = out.match(pattern)?.length ?? 0
        if (uses * (name.length - 1) <= 24) continue
        const alias = `__arca${name}`
        out = out.replace(pattern, `${alias}.`)
        declarations.push(`const ${alias}=${name}`)
      }
      for (const name of CONSTRUCTOR_ALIASES) {
        const pattern = new RegExp(`(?<![\\w$.])new ${name}\\(`, "g")
        const uses = out.match(pattern)?.length ?? 0
        if (uses * (name.length - 2) <= 32) continue
        const alias = `__arca${name}`
        out = out.replace(pattern, `new ${alias}(`)
        declarations.push(`const ${alias}=${name}`)
      }
      if (declarations.length === 0) return
      return { code: `${declarations.join(";")};\n${out}`, map: null }
    },
  }
}

/**
 * Métodos estáticos desestruturados só na saída (Agente 1): mesmo
 * raciocínio dos hooks do React — `Math.sin`/`Number.isFinite` são
 * ~1.200 ocorrências em src/arca e nem o alias de global encurta o
 * nome do método (`a.isFinite` segue 10 caracteres). Desestruturar
 * uma vez por módulo (`const {sin:__arcaMathSin}=Math`) deixa o
 * nome longo só na declaração e cada uso vira o binding local, que
 * o minificador renomeia p/ 1–2 letras. Só entra método cujo ganho
 * paga a própria declaração (usos × economia > nome + 3) e módulo
 * cujo ganho líquido passa de 4 B (a fórmula já cobra binding de
 * 2 caracteres por uso e a declaração inteira; módulo pequeno
 * costuma minificar o binding p/ 1) — método de uso único e módulo
 * com pouco uso ficam como estão (o alias de global cobre o resto).
 * Auditoria: nenhuma string/template de src/arca contém
 * `Math.`/`Object.`/`Number.`/`Array.` como texto (GLSL incluso;
 * as ocorrências em template são interpolação, código de verdade),
 * nenhum `?.Math.` nem `Math .` espaçado, uso solto é tipo
 * (`Array<...>`) ou chamada (`Number(x)`), que o padrão
 * `Nome.método` não toca, e os bindings `__arca<Global><Método>`
 * não existem na fonte. Métodos estáticos não dependem de `this`.
 * Fonte/dev/testes legíveis; nenhum conteúdo cortado.
 */
const STATIC_GLOBALS = ["Math", "Object", "Number", "Array"] as const

function destructureStaticGlobals(): Plugin {
  return {
    name: "arca-destructure-static-globals",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      let out = code
      const declarations: string[] = []
      for (const name of STATIC_GLOBALS) {
        const pattern = new RegExp(
          `(?<![\\w$.])${name}\\.([A-Za-z]+)`, "g",
        )
        const uses = new Map<string, number>()
        let match: RegExpExecArray | null
        while ((match = pattern.exec(out)) !== null) {
          uses.set(match[1], (uses.get(match[1]) ?? 0) + 1)
        }
        // Forma atual embarcada: alias de global (`a.sin`) p/
        // Math/Object/Number só quando o aliasFrequentGlobals
        // realmente entra no módulo (mesma régua dele: usos ×
        // (nome−1) > 24); sem alias, o nome inteiro embarca
        // (`Number.isFinite`, 15 caracteres) e a economia da
        // desestruturação é maior — a régua antiga cobrava o
        // alias sempre e deixava 17 módulos pequenos de fora
        // (Number.isFinite ×3 em 7 deles). Array nunca tem alias.
        // Binding desestruturado custa ~2 caracteres por uso.
        let totalUses = 0
        uses.forEach((count) => { totalUses += count })
        const aliasApplies =
          (GLOBAL_ALIASES as readonly string[]).includes(name) &&
          totalUses * (name.length - 1) > 24
        const prefix = aliasApplies ? 2 : name.length + 1
        const selected: Array<[string, number]> = []
        uses.forEach((count, method) => {
          if (count * (prefix + method.length - 2) > method.length + 3) {
            selected.push([method, count])
          }
        })
        const gain = selected.reduce(
          (sum, [method, count]) =>
            sum + count * (prefix + method.length - 2) - method.length - 3,
          -13,
        )
        if (selected.length === 0 || gain <= 4) continue
        const bindings = selected.map(([method]) => {
          const alias = `__arca${name}${method[0].toUpperCase()}${method.slice(1)}`
          out = out.replace(
            new RegExp(`(?<![\\w$.])${name}\\.${method}(?![\\w$])`, "g"),
            alias,
          )
          return `${method}:${alias}`
        })
        declarations.push(`const {${bindings.join(",")}}=${name}`)
      }
      if (declarations.length === 0) return
      return { code: `${declarations.join(";")};\n${out}`, map: null }
    },
  }
}

/**
 * Acesso computado a propriedade frequente só na saída (Agente 1,
 * enxugamento compensatório): `.current` são ~700 ocorrências em
 * src/arca (refs do React), `.position`/`.length` centenas, e o
 * minificador não encurta nome de propriedade — cada uso embarca o
 * nome inteiro. Uma constante por módulo (`const __arcaPropCurrent=
 * "current"`, binding que o minificador renomeia p/ 1–2 letras)
 * troca cada `.current` por `[a]` e economiza ~4 B por uso; a chave
 * continua sendo a string exata, então API do three/DOM/React e
 * contrato do núcleo (state.voyage, placement.animalKey,
 * design.headPitch de src/humans, bounds_m/dimensions_m do JSON)
 * casam sem renomear chave nenhuma — é o que destrava justamente os
 * nomes que as tabelas de renomeação não podiam tocar. Método
 * chamado via computado mantém o `this` do receptor. Só entra nome
 * da tabela auditada cujo ganho no módulo paga a declaração com
 * folga (usos × (nome−3) > nome+14, cobrando binding de 2 letras;
 * limiar menor foi medido e pesou: usos em comentário/tipo inflam a
 * contagem e a declaração não se paga); módulo com pouco uso fica
 * como está.
 * Auditoria: nenhum `.nome` da
 * tabela aparece em texto de string/template/GLSL de src/arca (só
 * interpolação, que é código), nenhum em regex, nenhum em posição
 * de tipo (React.RefObject fica fora de propósito), spread
 * `...nome` não casa (o ponto anterior barra) e `?.nome` vira
 * `?.[a]`. Fonte/dev/testes legíveis (apply:"build"); nome novo
 * fora da tabela só fica longo, nunca quebra.
 */
const COMPUTED_PROPERTY_NAMES = [
  "current", "position", "flatMap", "length", "needsUpdate",
  "removeEventListener", "rotation", "instanceColor",
  "addEventListener", "computeBoundingSphere", "computeBoundingBox",
  "multiplyScalar", "value", "instanceMatrix", "headPitch",
  "addScaledVector", "visible", "intensity", "animalKey",
  "setMatrixAt", "setColorAt", "updateMatrix", "lerp", "quaternion",
  "voyage", "shadowMap", "dimensions_m", "modules", "userData",
  "target", "forEach", "embarkedGroups", "phase", "bounds_m",
  "width", "scale", "color", "count", "normalize", "setAttribute",
  "pointerId", "preventDefault",
  // Rodada seguinte (Agente 1): contratos que a renomeação de chave
  // não podia tocar e aqui casam pela string exata — contexto do
  // núcleo (defaultContext), tom da despedida (farewellTone),
  // sensibilidades do settings (gamepad/mouseSensitivity), dias da
  // pomba (doveSendDays), fatores do glTF (baseColor/emissiveFactor),
  // modo de construção/legendas/saída (constructionMode/
  // soundCaptions/exited) e métodos restantes (round/isFinite/
  // toFixed/dispose/updateProjectionMatrix). Mesma auditoria:
  // nenhum `.nome` em texto de string/template/GLSL nem em posição
  // de tipo; thighLength/hipWidth/headScale ficam fora porque o
  // acesso é por desestruturação, não por ponto.
  "defaultContext", "farewellTone", "gamepadSensitivity",
  "mouseSensitivity", "doveSendDays", "origin", "toFixed", "round",
  "isFinite", "baseColorFactor", "emissiveFactor",
  "constructionMode", "soundCaptions", "exited", "children",
  "uniforms", "frustumCulled", "receiveShadow", "camera", "matrix",
  "state", "dispose", "updateProjectionMatrix",
  // Rodada seguinte (Agente 1, enxugamento compensatório): métodos
  // de array/string (push/filter/slice/reduce/split/join/replace/
  // then), Vector3 (copy/clone), Math restante nos módulos pequenos
  // onde a desestruturação estática não entrou (hypot/floor/atan2),
  // cena (material/geometry/traverse/opacity/mesh/center/radius/
  // visual/enabled/quality/idle/tool) e campos de contrato que a
  // renomeação de chave não podia tocar (role/beat/kind/name/deck/
  // mode/skin/speed/stage/index/height/foot/side/size/keys/time/
  // done/code/clear) — aqui casam pela string exata. Mesma
  // auditoria: nenhum `.nome` em texto de string/template/GLSL
  // (conferido por script nos templates /* glsl */ e nos literais),
  // nenhum em posição de tipo; o limiar por módulo segue barrando
  // nome de pouco uso, que fica longo e nunca quebra.
  "push", "copy", "role", "beat", "kind", "name", "filter", "size",
  "side", "keys", "slice", "deck", "mode", "skin", "speed", "time",
  "stage", "join", "index", "height", "reduce", "foot", "center",
  "split", "clamp", "radius", "visual", "enabled", "mesh", "idle",
  "tool", "material", "quality", "replace", "geometry", "traverse",
  "opacity", "hypot", "floor", "atan2", "then", "done", "code",
  "clone", "clear",
  // Rodada seguinte (Agente 1, enxugamento compensatório): nomes
  // restantes com ganho por módulo sob a régua acima — three/DOM
  // (getObjectByName/setFromObject/setFromUnitVectors/vertexShader/
  // fragmentShader/customProgramCacheKey/onBeforeCompile/
  // emissiveIntensity/updateMatrixWorld/matrixWorld/setDrawRange/
  // applyMatrix4/boundingSphere/castShadow/distanceTo/
  // setPointerCapture/getGamepads/connected/fromEntries/isArray/
  // includes/startsWith/endsWith/getAttribute/byteOffset/byteLength/
  // getUint32/fromArray/setScalar) e contratos internos/do núcleo
  // (constructionSnapshot/dimensions/activeSlotId/deadzone/dynamic/
  // framesSinceScan/rootChildCount/invertGamepadY/invertMouseY/
  // instanceId/extensions/extras/moduleId/gamepadButton/
  // ravenSentDay/dragId/status/inside/buttons/placement/resource/
  // carrying/windowOpen/sensitivity/footprint/headScale/
  // pendingResource/revealFraction/targetModuleId/animalDistance/
  // instanceCount) — casam pela string exata. Mesma auditoria:
  // nenhum `.nome` em texto de string/template/GLSL (conferido por
  // script nos templates e literais; interpolação é código e
  // renomeia junto) nem em posição de tipo — animalSilhouetteGeometry/
  // grownPlacementTransform/silhouetteClassFor ficam fora de
  // propósito: o acesso é `typeof import(...).nome`, tipo, e o
  // computado quebraria a sintaxe. RefObject idem (tipo).
  "getObjectByName", "constructionSnapshot", "dimensions",
  "activeSlotId", "deadzone", "dynamic", "framesSinceScan",
  "rootChildCount", "invertGamepadY", "boundingSphere",
  "instanceId", "extensions", "byteOffset", "byteLength", "extras",
  "setFromObject", "moduleId", "gamepadButton", "endsWith",
  "setScalar", "invertMouseY", "getAttribute", "ravenSentDay",
  "getUint32", "fromArray", "dragId", "includes", "startsWith",
  "isArray", "status", "inside", "buttons", "placement",
  "resource", "carrying", "windowOpen", "castShadow", "distanceTo",
  "setPointerCapture", "getGamepads", "sensitivity", "connected",
  "footprint", "fromEntries", "setFromUnitVectors", "vertexShader",
  "fragmentShader", "customProgramCacheKey", "onBeforeCompile",
  "emissiveIntensity", "updateMatrixWorld", "matrixWorld",
  "headScale", "setDrawRange", "applyMatrix4", "pendingResource",
  "revealFraction", "targetModuleId", "animalDistance",
  "instanceCount",
  // Rodada seguinte (Agente 1, enxugamento compensatório):
  // quantity — contrato do catálogo/recintos que a renomeação de
  // chave não podia tocar, aqui casa pela string exata; só em
  // interpolação, nunca em texto de string/template/GLSL. O resto
  // do levantamento desta rodada (embarkInput/phiDelta/trade/
  // pole etc.) já renomeia na tabela de campos internos acima
  // (alvos sNNN/tNNN/yN) — duplicar aqui seria entrada morta.
  // RefObject e animalSilhouetteGeometry/grownPlacementTransform
  // seguem fora (posição de tipo); dynamicCollision já renomeia
  // na tabela de flags de userData.
  "quantity",
  // Rodada seguinte (Agente 1, enxugamento compensatório):
  // métodos de 3 letras que ainda embarcavam inteiros nos chunks
  // da cena — set (Vector3/Map/Set, 285 usos na saída), min/max/
  // sin/cos/abs/exp (Math restante onde a desestruturação
  // estática não entrou), map/add/get/has (array/Map/Set) e cue
  // (contrato da chamada, casa pela string exata), mais ceil/
  // sqrt. Economia de 1 B por uso nos de 3 letras (`.set` →
  // `[a]`), então o limiar por módulo só deixa entrar onde o uso
  // paga a declaração (hoje só o set do environment-scene,
  // 41 usos — ver a régua de 3 letras no transform); o resto
  // fica longo, sem custo, p/ quando o uso num módulo crescer.
  // Auditoria por AST (typescript)
  // em src/arca: nenhum `.nome` desses dentro de string/template
  // (texto, não interpolação), nenhum em regex, nenhum em
  // posição de tipo (TypeQuery/QualifiedName), nenhum label;
  // método via computado mantém o `this` do receptor.
  "set", "map", "add", "get", "has", "min", "max", "sin",
  "cos", "abs", "exp", "cue", "ceil", "sqrt",
] as const

function computedPropertyAccess(): Plugin {
  return {
    name: "arca-computed-property-access",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      let out = code
      const imports: string[] = []
      for (const name of COMPUTED_PROPERTY_NAMES) {
        const pattern = new RegExp(
          `(?<!\\.)(\\?)?\\.${name}(?![\\w$])`, "g",
        )
        const uses = out.match(pattern)?.length ?? 0
        // Constante compartilhada (Agente 1, enxugamento
        // compensatório): a declaração era por módulo
        // (`const a="length"` repetido em 16 módulos, idem
        // current/position/…), e o limiar tinha de cobrar a
        // declaração inteira em cada módulo — nome de pouco uso
        // por módulo (length/forEach/push espalhados) ficava
        // longo mesmo somando centenas de usos na lane. Agora a
        // string mora uma vez só no módulo virtual
        // (sharedPropNames, mesmo molde do prefixo GLSL) e o
        // módulo só importa o binding; o custo por chunk é o
        // especificador de import, amortizado entre os módulos
        // do chunk. Limiar novo: ganho no pior caso (binding de
        // 2 letras, nome−3 por uso) acima de 4 B. Nome de 3
        // letras (set/min/max/…) segue o caso limite — economia
        // de 1 B por uso com binding de 1 letra e zero com 2 —
        // e só entra com 10+ usos no módulo, onde o ganho
        // esperado paga o especificador.
        if (name.length <= 3 ? uses < 10 : uses * (name.length - 3) <= 4) continue
        const alias = `__arcaProp${name[0].toUpperCase()}${name.slice(1)}`
        out = out.replace(
          pattern,
          (_match, optional: string | undefined) =>
            optional ? `?.[${alias}]` : `[${alias}]`,
        )
        imports.push(alias)
      }
      if (imports.length === 0) return
      return {
        code: `import {${imports.join(",")}} from "virtual:arca-prop-names";\n${out}`,
        map: null,
      }
    },
  }
}

/**
 * Nomes de propriedade/chave compartilhados (Agente 1,
 * enxugamento compensatório): módulo virtual com a união das
 * tabelas do acesso computado e da chave computada — cada nome
 * embarca uma vez só como string, em vez de uma declaração por
 * módulo que usa. Export não importado por ninguém é
 * tree-shaken; nome novo nas tabelas entra aqui sozinho (fonte
 * única, sem deriva). Só a build importa daqui (os plugins são
 * apply:"build"); fonte/dev/testes não conhecem o módulo.
 */
function sharedPropNames(): Plugin {
  return {
    name: "arca-shared-prop-names",
    apply: "build",
    resolveId(id) {
      if (id === "virtual:arca-prop-names") return "\0arca-prop-names"
    },
    load(id) {
      if (id !== "\0arca-prop-names") return
      const names = Array.from(new Set([
        ...COMPUTED_PROPERTY_NAMES, ...COMPUTED_KEY_NAMES,
      ]))
      return "export const " + names.map(
        (name) =>
          `__arcaProp${name[0].toUpperCase()}${name.slice(1)}="${name}"`,
      ).join(",")
    },
  }
}

/**
 * Chave de objeto computada só na saída (Agente 1, enxugamento
 * compensatório): o acesso computado acima encurta `.position`,
 * mas a chave `position:` — prop JSX compilada
 * (`jsx("mesh",{position:…})`), uniforms (`{value:…}`), opções de
 * material (`roughness:`/`depthWrite:`) — embarcava o nome inteiro
 * em centenas de ocorrências, e o minificador não renomeia chave.
 * Uma constante por módulo (`const __arcaPropPosition="position"`,
 * binding que o minificador renomeia p/ 1–2 letras) troca cada
 * `position:` por `[a]:`; a chave continua sendo a string exata,
 * então R3F/three/núcleo leem o mesmo nome. Roda `post`, depois do
 * react(): enxerga o JS já sem tipos e com JSX compilado (conferido
 * por probe: `jsx(` presente, `: number` ausente), então posição de
 * tipo nunca é atingida. Só nome da tabela auditada cujo ganho no
 * módulo paga a declaração: `nome:` tem nome+1, `[a]:` tem 4 —
 * economia exata de nome−3 por uso com binding de 1 letra, nome−4
 * com 2 letras (módulo grande). A régua anterior só cobrava o
 * pior caso (nome−4): chave de 4 letras
 * (name/args/size/deck/side/tool/kind/beat) nunca entrava, mesmo
 * com dezenas de usos no módulo (~370 ocorrências embarcando
 * inteiras). União medida em builds pareadas: entra pela régua
 * antiga ou pela exata com folga de 6 B sobre a declaração
 * (exata sem folga: +119 B; folga 3: −80 B; folga 6: −119 B;
 * folga 12: −96 B).
 * Valor shorthand-elegível (`{position: position}`) não renomeia:
 * o minificador o encurta p/ `{position}`, mais curto que a chave
 * computada. Auditoria por AST (typescript) em src/arca: nenhum
 * `[{,]nome:` dentro de string/template/texto JSX/regex, nenhum
 * label com nome da tabela, alias `__arcaProp*` inexistente na
 * fonte; em JS compilado, `[{,]nome:` só é chave de objeto ou de
 * desestruturação, e a forma computada vale nas duas com a mesma
 * semântica (alias é const sem efeito colateral). Fonte/dev/testes
 * legíveis (apply:"build"); nome novo fora da tabela só fica
 * longo, nunca quebra.
 */
const COMPUTED_KEY_NAMES = [
  "position", "rotation", "scale", "color", "roughness",
  "intensity", "userData", "depthWrite", "renderOrder",
  "vertexShader", "fragmentShader", "frustumCulled",
  "receiveShadow", "castShadow", "transparent", "uniforms",
  "geometry", "opacity", "value", "state", "quality", "phase",
  "width", "height", "radius", "center", "count", "label",
  "paused", "children", "className", "locale", "moduleId",
  "visible", "length", "enabled", "blending",
  "emissiveIntensity", "flatShading", "depthTest", "alphaTest",
  // Rodada seguinte (Agente 1, enxugamento compensatório): chaves
  // restantes medidas na saída — material (vertexColors/metalness),
  // pose/design (quaternion/bodyPitch/cadence/stride/hipWidth/
  // design/points), contrato que a renomeação de chave não podia
  // tocar e aqui casa pela string exata (headPitch/headScale/
  // farewellTone/gamepadSensitivity/mouseSensitivity/resource/
  // madeira/primavera/pronto_para_trabalhar/neighborId) e props de
  // componente próprio (fallback/adaptiveEnabled/calloutCue/
  // materialRef/altarBuilt/onCredits/confirmacao/trabalho). Mesma
  // auditoria por AST: nenhum `[{,]nome:` em string/template/texto
  // JSX/regex de src/arca, nenhum label com nome da tabela; o
  // limiar por módulo segue barrando nome de pouco uso no módulo
  // (metalness/quaternion/calloutCue/materialRef podem não entrar
  // em módulo nenhum hoje — ficam na tabela p/ quando o uso
  // crescer, sem custo enquanto não entram).
  "vertexColors", "metalness", "quaternion", "fallback",
  "adaptiveEnabled", "calloutCue", "materialRef", "bodyPitch",
  "cadence", "stride", "hipWidth", "points", "design",
  "altarBuilt", "onCredits", "confirmacao", "trabalho",
  "headPitch", "headScale", "farewellTone", "neighborId",
  "resource", "madeira", "primavera", "gamepadSensitivity",
  "mouseSensitivity", "pronto_para_trabalhar",
  // Rodada seguinte (Agente 1, enxugamento compensatório): chaves
  // curtas de 4–5 letras que ainda embarcavam inteiras — name/args
  // das props JSX da cena (137/107 ocorrências na saída) e
  // size/deck/side/tool/kind das tabelas de config das camadas.
  // Economia de 1 B por uso, então o limiar por módulo só deixa
  // entrar onde o uso paga a declaração (name em environment-scene/
  // ArcaScene/trilhas-config, args nos chunks de cena/personagens,
  // size/deck nas configs); módulo com pouco uso fica como está.
  // Mesma auditoria por AST: nenhum `[{,]nome:` em string/
  // template/texto JSX/regex de src/arca, nenhum label com nome
  // da tabela.
  "name", "args", "size", "deck", "side", "tool", "kind",
  // beat: tabela dos 19 beats em construction-play (20 usos num
  // módulo só); mesma auditoria — nenhum `[{,]beat:` em string/
  // template/texto JSX/regex de src/arca, nenhum label; as
  // ocorrências `beat: number` são tipo e somem antes do post.
  "beat",
  // Rodada seguinte (Agente 1, enxugamento compensatório):
  // children — a chave que o JSX compilado gera p/ filho de
  // elemento (~31 ocorrências nos chunks da cena, mas espalhadas
  // por módulo: nenhum módulo passa do limiar hoje, fica na
  // tabela p/ quando o uso num módulo crescer, sem custo
  // enquanto não entra); a chave continua sendo a string exata
  // que o React lê, e a desestruturação `{children}` do
  // componente não é tocada (sem `:`). dispose —
  // prop do R3F (`dispose={null}`, 7 usos em ArcaScene); as
  // ocorrências `dispose: () => void` são tipo e somem antes do
  // post. Mesma auditoria: nenhum `[{,]children:`/`[{,]dispose:`
  // em string/template/texto JSX/regex de src/arca, nenhum
  // label; o limiar por módulo barra módulo com pouco uso.
  "children", "dispose",
  // Rodada seguinte (Agente 1, enxugamento compensatório):
  // chaves restantes medidas na saída — qualidade das camadas
  // (baixa/media/alta, tabelas por qualidade em vários módulos
  // de ambiente; a chave continua sendo a string exata que a
  // qualidade da UI produz), paleta/interior (dark/light/stock)
  // e tabela de dispersão/ajudante (end/group). Mesma auditoria
  // por AST: nenhum `[{,]nome:` em string/template/texto JSX/
  // regex de src/arca, nenhum label com nome da tabela; o
  // limiar por módulo barra módulo com pouco uso, que fica
  // longo e nunca quebra.
  "baixa", "media", "alta", "dark", "light", "stock", "end",
  "group",
  // Rodada seguinte (Agente 1, enxugamento compensatório):
  // status — chave da tabela dos 19 beats em construction-play
  // (19 usos num módulo só; o acesso `.status` já estava na
  // tabela de propriedades, faltava a chave); visual/speed/
  // camera/quantity/carrying já têm alias declarado pelo acesso
  // computado nos módulos onde a chave aparece, então a chave
  // reusa sem declaração nova; esposa é chave restante medida
  // na saída (valor que cruza com UI/núcleo, aqui casa pela
  // string exata). Mesma auditoria por AST: nenhum
  // `[{,]nome:` em string/template/texto JSX/regex de
  // src/arca, nenhum label com nome da tabela; o limiar por
  // módulo barra módulo com pouco uso.
  "status", "visual", "speed", "camera", "quantity",
  "carrying", "esposa",
] as const

function computedObjectKeys(): Plugin {
  return {
    name: "arca-computed-object-keys",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      let out = code
      const imports: string[] = []
      for (const name of COMPUTED_KEY_NAMES) {
        const pattern = new RegExp(
          `([{,])(\\s*)${name}(\\s*):(?!\\s*${name}\\s*[,}=])`,
          "g",
        )
        const uses = out.match(pattern)?.length ?? 0
        // Alias unificado e compartilhado com o acesso computado
        // (Agente 1, enxugamento compensatório): a string mora
        // uma vez só no módulo virtual (sharedPropNames); o
        // acesso roda `pre` e já importa o binding quando usa o
        // nome — aqui, `post`, presença do alias no código é o
        // import dele (alias não existe na fonte), e a chave
        // reusa sem custo: basta 1 uso de nome com 5+ letras
        // (economia de nome−4 por uso mesmo com binding de 2
        // letras). Sem import prévio, este plugin importa do
        // mesmo módulo virtual e o limiar cobra só o
        // especificador amortizado no chunk: ganho no pior caso
        // (nome−4 por uso) acima de 4 B; chave de 4 letras
        // (name/args/…) economiza 1 B por uso com binding de 1
        // letra e zero com 2, então segue a régua antiga dela
        // (só módulo com uso bastante). Import prependido aqui
        // não tem TDZ: chave computada só aparece no código do
        // módulo, nunca no import.
        const alias = `__arcaProp${name[0].toUpperCase()}${name.slice(1)}`
        const declared = out.includes(alias)
        if (declared) {
          if (uses === 0 || name.length < 5) continue
        } else if (name.length <= 4
          ? uses * (name.length - 4) <= name.length + 6 && uses * (name.length - 3) <= name.length + 12
          : uses * (name.length - 4) <= 4) continue
        out = out.replace(
          pattern,
          (_match, open: string, before: string, after: string) =>
            `${open}${before}[${alias}]${after}:`,
        )
        if (!declared) imports.push(alias)
      }
      if (imports.length === 0) return
      return {
        code: `import {${imports.join(",")}} from "virtual:arca-prop-names";\n${out}`,
        map: null,
      }
    },
  }
}

/**
 * Acesso/chave computados também em src/game e src/ui (Agente 1,
 * enxugamento compensatório): os dois transforms acima só cobrem
 * src/arca, e o núcleo/UI embarcavam `.modules`/`.voyage`/
 * `.length` e chaves `className:`/`locale:` inteiros em cada uso
 * no chunk da ArcaPage. Estender o regex seria inseguro aqui —
 * auditoria por AST (typescript) achou 52 `.nome` da tabela fora
 * de acesso real em game/ui: string de i18n ("work.kind.access",
 * "plan.quantity"), template (`orders.role.${role}`), comentário
 * e posição de tipo (`typeof h.phase`/`h.carrying`, que o
 * computado quebraria). Então este roda `post`, depois do
 * react() (tipos/JSX já saíram), e só substitui nó real da AST
 * (parseAst do próprio Vite/Rollup, sem dependência nova):
 * MemberExpression não-computado vira `[alias]`/`?.[alias]` e
 * Property init não-shorthand (objeto ou desestruturação) vira
 * `[alias]:` — string/template/comentário nunca é nó desses.
 * `super.nome` fica fora; shorthand fica (minificador encurta
 * mais); get/set/método ficam. Alias e tabelas são os mesmos
 * dos transforms de src/arca (módulo virtual compartilhado) e
 * as réguas de limiar por módulo são as mesmas; nome que entra
 * por uma categoria arrasta a outra quando ela também economiza
 * (chave de 5+ letras / acesso de 4+), pois o import já pagou.
 * Alias é const pura: ordem de avaliação e `this` intactos.
 * Parse que falhar devolve o módulo como está (só fica longo).
 * Fonte/dev/testes legíveis (apply:"build"); laboratório
 * (pilgrimage/world/humans) fora — não embarca.
 */
function computedAccessGameUi(): Plugin {
  const propNames = new Set<string>(COMPUTED_PROPERTY_NAMES)
  const keyNames = new Set<string>(COMPUTED_KEY_NAMES)
  return {
    name: "arca-computed-access-game-ui",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (
        !(id.includes("/src/game/") || id.includes("/src/ui/"))
        || id.includes(".test.")
      ) return
      let ast: unknown
      try {
        ast = parseAst(code)
      } catch {
        return
      }
      type Edit = { start: number; end: number; text: string }
      const byName = new Map<string, { access: Edit[]; key: Edit[] }>()
      const bucket = (name: string) => {
        let entry = byName.get(name)
        if (!entry) {
          entry = { access: [], key: [] }
          byName.set(name, entry)
        }
        return entry
      }
      const aliasOf = (name: string) =>
        `__arcaProp${name[0].toUpperCase()}${name.slice(1)}`
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (
          n.type === "MemberExpression" && !n.computed
          && n.object?.type !== "Super"
          && n.property?.type === "Identifier"
          && propNames.has(n.property.name)
        ) {
          let i = n.property.start - 1
          while (i >= 0 && /\s/.test(code[i])) i--
          if (code[i] === ".") {
            const optional = Boolean(n.optional) && code[i - 1] === "?"
            bucket(n.property.name).access.push({
              start: optional ? i - 1 : i,
              end: n.property.end,
              text: optional
                ? `?.[${aliasOf(n.property.name)}]`
                : `[${aliasOf(n.property.name)}]`,
            })
          }
        } else if (
          n.type === "Property" && !n.computed && !n.shorthand
          && n.kind === "init"
          && n.key?.type === "Identifier" && keyNames.has(n.key.name)
        ) {
          bucket(n.key.name).key.push({
            start: n.key.start,
            end: n.key.end,
            text: `[${aliasOf(n.key.name)}]`,
          })
        }
        for (const value of Object.values(n)) visit(value)
      }
      visit(ast)
      const edits: Edit[] = []
      const imports: string[] = []
      byName.forEach((entry, name) => {
        const accessQualifies = entry.access.length > 0 && (
          name.length <= 3
            ? entry.access.length >= 10
            : entry.access.length * (name.length - 3) > 4
        )
        const keyQualifies = entry.key.length > 0 && (
          name.length <= 4
            ? entry.key.length * (name.length - 4) > name.length + 6
              || entry.key.length * (name.length - 3) > name.length + 12
            : entry.key.length * (name.length - 4) > 4
        )
        if (!accessQualifies && !keyQualifies) return
        if (accessQualifies || name.length >= 4) edits.push(...entry.access)
        if (keyQualifies || name.length >= 5) edits.push(...entry.key)
        const alias = aliasOf(name)
        if (!code.includes(alias)) imports.push(alias)
      })
      if (edits.length === 0) return
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
      }
      if (imports.length > 0) {
        out = `import {${imports.join(",")}} from "virtual:arca-prop-names";\n${out}`
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Defaults do three removidos só na saída (Agente 1, enxugamento
 * compensatório): a fonte declara o valor explícito
 * (`roughness={1}`, `args={[1, 1, 1]}`), mas é o padrão do
 * construtor — MeshStandardMaterial nasce roughness 1/metalness 0,
 * BoxGeometry/PlaneGeometry/IcosahedronGeometry nascem
 * 1×1×1/1×1/raio 1 detalhe 0 (conferido na lib instalada) — então
 * a prop embarca bytes sem mudar material nem geometria. Roda
 * antes do shortenSceneElementNames (tag ainda legível) e só em
 * src/arca fora de teste; fonte/dev/testes intactos. O scanner
 * acha o fim da tag respeitando chaves e strings (ref com arrow,
 * ternário em prop). `roughness={1}` depois de spread fica: ali
 * ele sobrescreve o spread (std .96 → 1) e não é redundante.
 * `new BoxGeometry(1, 1, 1)` imperativo vira `new BoxGeometry()`.
 * Valor novo fora destas formas só fica longo, nunca quebra.
 */
function stripRedundantDefaults(): Plugin {
  const geometryArgs: Record<string, RegExp> = {
    boxGeometry: /\s+args=\{\[1,\s*1,\s*1\]\}/,
    planeGeometry: /\s+args=\{\[1,\s*1\]\}/,
    icosahedronGeometry: /\s+args=\{\[1,\s*0\]\}/,
  }
  return {
    name: "arca-strip-redundant-defaults",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/src/arca/") || id.includes(".test.")) return
      let out = code.replace(
        /\bnew BoxGeometry\(1,\s*1,\s*1\)/g,
        "new BoxGeometry()",
      )
      if (id.endsWith(".tsx")) {
        const tagRe =
          /<(meshStandardMaterial|boxGeometry|planeGeometry|icosahedronGeometry)(?=[\s/>])/g
        let result = ""
        let last = 0
        let match: RegExpExecArray | null
        while ((match = tagRe.exec(out)) !== null) {
          let i = tagRe.lastIndex
          let depth = 0
          let quote = ""
          while (i < out.length) {
            const ch = out[i]
            if (quote) {
              if (ch === "\\") i++
              else if (ch === quote) quote = ""
            } else if (ch === '"' || ch === "'" || ch === "`") {
              quote = ch
            } else if (ch === "{") depth++
            else if (ch === "}") depth--
            else if (ch === ">" && depth === 0) break
            i++
          }
          if (i >= out.length) break
          const original = out.slice(match.index, i + 1)
          let tag = original
          if (match[1] === "meshStandardMaterial") {
            for (const prop of [/\s+roughness=\{1\}/, /\s+metalness=\{0\}/]) {
              const found = tag.match(prop)
              if (found && !tag.slice(0, found.index).includes("{...")) {
                tag = tag.replace(prop, "")
              }
            }
          } else {
            tag = tag.replace(geometryArgs[match[1]], "")
          }
          if (tag !== original) {
            result += out.slice(last, match.index) + tag
            last = i + 1
          }
          tagRe.lastIndex = i + 1
        }
        out = result + out.slice(last)
      }
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Nome de depuração da cena encurtado só na saída (Agente 1,
 * enxugamento compensatório): `name="Ambiente_Troncos_Distantes"`
 * em group/mesh/instancedMesh/points/pointLight é rótulo p/
 * inspecionar a cena em dev — nenhum código lê esses nomes (só
 * `Noe_Player` e `Animais_Referencia_Internos` são buscados por
 * `getObjectByName`, e ficam intactos; o da porta vem do GLB).
 * Na build o valor vira código curto único por módulo (`n0`,
 * `n1`…), mantendo o objeto nomeado sem embarcar ~1,7 KB de
 * rótulo. Scanner de tag igual ao de cima (respeita chaves e
 * strings), só nas tags three que carregam nome hoje e fora de
 * ArcaPage/AnimalBlocks (lanes vizinhas). Fonte/dev/testes
 * legíveis; nome novo fora destas tags só fica longo.
 */
function shortenSceneDebugNames(): Plugin {
  const preserved = new Set(["Noe_Player", "Animais_Referencia_Internos"])
  return {
    name: "arca-shorten-scene-debug-names",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (
        !id.includes("/src/arca/") || !id.endsWith(".tsx")
        || id.includes(".test.") || id.endsWith("/ArcaPage.tsx")
        || id.endsWith("/AnimalBlocks.tsx")
      ) return
      const tagRe = /<(group|mesh|instancedMesh|points|pointLight)(?=[\s/>])/g
      let result = ""
      let last = 0
      let counter = 0
      let match: RegExpExecArray | null
      while ((match = tagRe.exec(code)) !== null) {
        let i = tagRe.lastIndex
        let depth = 0
        let quote = ""
        while (i < code.length) {
          const ch = code[i]
          if (quote) {
            if (ch === "\\") i++
            else if (ch === quote) quote = ""
          } else if (ch === '"' || ch === "'" || ch === "`") {
            quote = ch
          } else if (ch === "{") depth++
          else if (ch === "}") depth--
          else if (ch === ">" && depth === 0) break
          i++
        }
        if (i >= code.length) break
        const original = code.slice(match.index, i + 1)
        const tag = original.replace(
          /\sname="([^"]+)"/,
          (whole, value: string) =>
            preserved.has(value) ? whole : ` name="n${counter++}"`,
        )
        if (tag !== original) {
          result += code.slice(last, match.index) + tag
          last = i + 1
        }
        tagRe.lastIndex = i + 1
      }
      const out = result + code.slice(last)
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Literal de string repetido deduplicado só na saída (Agente 1,
 * enxugamento compensatório): valores do núcleo/UI que a renomeação
 * interna não pode tocar (`"solido"`, `"trabalhar"`, `"ocioso"`,
 * camadas do ambiente, cores) embarcavam inteiros em cada uso e o
 * minificador não deduplica string. Roda `post`, depois do react():
 * enxerga JS sem tipos e com JSX compilado, então posição de tipo
 * nunca é atingida. Um scanner próprio só coleta literal em posição
 * de código — texto de template, comentário e regex ficam fora —
 * e só valor de id/cor (`[A-Za-z0-9_#-]{2,40}`, sem espaço, barra
 * nem ponto: caminho de import nunca entra). O piso de 2 letras
 * (Agente 1) cobre os códigos curtos que as renomeações internas
 * geram (`"a1"`, `"t14"`, `"n0"` embarcavam inteiros em cada uso);
 * a mesma régua de ganho abaixo barra módulo com pouco uso, e a
 * auditoria segue: nenhum `import`/`export {"nome" as …}` em
 * src/arca, posição de tipo já saiu no `post`. Fora também: `case`
 * (seguido de `:` depois de `case`), método de nome entre aspas
 * (`{ "nome"() {} }`) e fonte/nome de import/export (depois de
 * `from`/`import`/`as`). Chave de objeto/desestruturação entre
 * aspas entra (Agente 1): `"mulher-sem":` embarcava inteiro mesmo
 * com o valor já deduplicado no mesmo módulo — vira `[a]:`, a
 * chave continua sendo a string exata. Só é chave com `{`/`,`
 * antes e `:` depois: ternário (`cond ? "a" : "b"`, `?` antes) e
 * `case "a":` nunca entram, e em JS compilado `{`/`,` + string +
 * `:` só é chave (posição de tipo já saiu no `post`). O que sobra
 * é valor: uma constante por módulo guarda a string exata e cada
 * uso vira o binding curto, então comparação com o núcleo
 * continua casando. Só entra valor cujo ganho no módulo paga a
 * declaração (valor economiza o comprimento, chave economiza
 * comprimento−2, cobrando binding de 2 letras: usosValor ×
 * comprimento + usosChave × (comprimento−2) − (comprimento + 8)
 * ≥ 0; medido em builds pareadas com a mesma fonte: folga 6
 * rendeu −33 B na lane, folga 3 rendeu −149 B e sem folga
 * −227 B — a fórmula já cobra o pior caso de binding, então a
 * folga extra só barrava ganho real); valor novo fora da régua
 * só fica longo, nunca quebra.
 * Agente 1 (enxugamento compensatório): o dedupe passou a cobrir
 * todo o `src/` (game/UI/ArcaPage/AnimalBlocks/animal-silhouettes
 * incluídos, sem tocar a fonte das lanes vizinhas — é transform só
 * de build e a constante guarda a string exata): as tags do JSX
 * compilado da UI (`"div"`/`"span"`/`"aria-label"`, centenas de
 * usos no chunk da ArcaPage) e os ids do núcleo embarcavam
 * inteiros em cada uso. Guardas novas p/ o escopo maior:
 * especificador de `import("…")` nunca entra (o Rollup precisa
 * ler o literal p/ resolver o chunk), método de nome entre aspas
 * depois de `get`/`set`/`async`/`*` fica fora e string seguida de
 * `as` (nome de import/export) também. Substituição em passada
 * única, p/ o módulo grande dos animais não custar O(n²).
 * Fonte/dev/testes legíveis (apply:"build").
 */
function dedupeRepeatedStrings(): Plugin {
  return {
    name: "arca-dedupe-repeated-strings",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (!id.includes("/src/") || id.includes(".test.")) return
      type Token = {
        start: number; end: number; value: string; key?: boolean
      }
      const tokens: Token[] = []
      // Pilha de contextos: template literal e interpolação `${}`
      // (com a profundidade de chaves dela). Fora de interpolação,
      // texto de template não é código e nunca é coletado.
      const stack: { template: boolean; braces: number }[] = []
      let prevSig = ""
      let prevWord = ""
      let i = 0
      const regexAllowed = () =>
        prevSig === ""
        || "(,=:[!&|?{};+-*%<>^~".includes(prevSig)
        || [
          "return", "typeof", "case", "delete", "void", "in", "of",
          "new", "instanceof", "yield", "await", "else", "do",
        ].includes(prevWord)
      while (i < code.length) {
        const top = stack[stack.length - 1]
        const ch = code[i]
        if (top?.template) {
          if (ch === "\\") i += 2
          else if (ch === "`") { stack.pop(); prevSig = "`"; prevWord = ""; i++ }
          else if (ch === "$" && code[i + 1] === "{") {
            stack.push({ template: false, braces: 0 })
            prevSig = "{"; prevWord = ""; i += 2
          } else i++
          continue
        }
        if (ch === "/" && code[i + 1] === "/") {
          const end = code.indexOf("\n", i)
          i = end === -1 ? code.length : end
          continue
        }
        if (ch === "/" && code[i + 1] === "*") {
          const end = code.indexOf("*/", i + 2)
          i = end === -1 ? code.length : end + 2
          continue
        }
        if (ch === "`") {
          stack.push({ template: true, braces: 0 })
          i++
          continue
        }
        if (ch === "'" || ch === '"') {
          let j = i + 1
          while (j < code.length && code[j] !== ch) {
            if (code[j] === "\\") j++
            j++
          }
          const value = code.slice(i + 1, j)
          if (ch === '"' && /^[A-Za-z0-9_#-]{2,40}$/.test(value)) {
            let k = j + 1
            while (k < code.length && /\s/.test(code[k])) k++
            const next = code[k] ?? ""
            const methodName = next === "("
              && (["{", ",", ";", "}", "*"].includes(prevSig)
                || ["get", "set", "async"].includes(prevWord))
            // Especificador de import dinâmico: o Rollup lê o
            // literal p/ resolver o chunk — alias quebraria a
            // resolução. Nome de import/export vem seguido de
            // `as` e também fica fora.
            const importSpecifier = /\bimport\s*\(\s*$/
              .test(code.slice(Math.max(0, i - 16), i))
            const nextWord = /^[A-Za-z_$][\w$]*/
              .exec(code.slice(k))?.[0]
            // Chave entre aspas: `{`/`,` antes e `:` depois.
            // Ternário tem `?` antes e `case` tem a palavra antes
            // — nenhum dos dois entra como chave.
            const key = next === ":"
              && ["{", ","].includes(prevSig)
            if (
              (next !== ":" || key) && !methodName
              && !importSpecifier && nextWord !== "as"
              && !["from", "import", "as", "case"].includes(prevWord)
            ) {
              tokens.push({ start: i, end: j + 1, value, key })
            }
          }
          prevSig = ch; prevWord = ""; i = j + 1
          continue
        }
        if (ch === "/" && regexAllowed()) {
          let j = i + 1
          let inClass = false
          while (j < code.length && code[j] !== "\n") {
            if (code[j] === "\\") j++
            else if (code[j] === "[") inClass = true
            else if (code[j] === "]") inClass = false
            else if (code[j] === "/" && !inClass) break
            j++
          }
          prevSig = "/"; prevWord = ""; i = j + 1
          continue
        }
        if (/[A-Za-z_$]/.test(ch)) {
          let j = i + 1
          while (j < code.length && /[\w$]/.test(code[j])) j++
          prevWord = code.slice(i, j)
          prevSig = "w"; i = j
          continue
        }
        if (/\d/.test(ch)) {
          let j = i + 1
          while (j < code.length && /[\w.]/.test(code[j])) j++
          prevSig = "0"; prevWord = ""; i = j
          continue
        }
        if (!/\s/.test(ch)) {
          if (top && !top.template) {
            if (ch === "{") top.braces++
            else if (ch === "}") {
              if (top.braces === 0) stack.pop()
              else top.braces--
            }
          }
          prevSig = ch; prevWord = ""
        }
        i++
      }
      const counts = new Map<string, { value: number; key: number }>()
      for (const token of tokens) {
        const count = counts.get(token.value) ?? { value: 0, key: 0 }
        if (token.key) count.key++
        else count.value++
        counts.set(token.value, count)
      }
      const aliases = new Map<string, string>()
      counts.forEach((uses, value) => {
        const gain = uses.value * value.length
          + uses.key * (value.length - 2)
          - (value.length + 8)
        if (gain >= 0) {
          aliases.set(value, `__arcaStr${aliases.size}`)
        }
      })
      if (aliases.size === 0) return
      // Passada única (mesmo motivo do dedupe de números).
      const parts: string[] = []
      let cursor = 0
      for (const token of tokens) {
        const alias = aliases.get(token.value)
        if (!alias) continue
        parts.push(
          code.slice(cursor, token.start),
          token.key ? `[${alias}]` : alias,
        )
        cursor = token.end
      }
      parts.push(code.slice(cursor))
      const out = parts.join("")
      const declarations: string[] = []
      aliases.forEach((alias, value) => {
        declarations.push(`${alias}="${value}"`)
      })
      return {
        code: `const ${declarations.join(",")};\n${out}`, map: null,
      }
    },
  }
}

/**
 * Strings repetidas do vendor deduplicadas só na saída (Agente 1,
 * enxugamento compensatório): o dedupe acima cobre o `src/`, mas os
 * chunks vendor (three/R3F/react) repetem o mesmo literal de valor
 * dezenas de vezes (`"function"` nos typeof do R3F/react,
 * `"position"`/`"normal"` nos atributos do three) e o minificador
 * não deduplica literal. Aqui só entra string em posição de VALOR,
 * achada por AST (parseAst do próprio Vite, mesmo molde do
 * computedAccessGameUi): especificador de import/export, chave não
 * computada, nome de método/campo, diretiva e atributo JSX ficam
 * fora por construção — o scanner de texto do dedupe do src não é
 * seguro o bastante p/ código de terceiro (método `static "x"()`
 * viraria outro nome). Alias de string é carga de constante, sem o
 * custo de acesso computado `obj[alias]` (medido ~3× mais lento em
 * laço quente no V8 — por isso o acesso computado NÃO se estende
 * ao vendor, apesar dos bytes). Uma constante por módulo guarda o
 * valor exato; só entra literal cujo ganho paga a declaração com
 * folga de 8 B já cobrando alias de 2 letras. Parse falhou ou
 * alias já existe no módulo = no-op, nunca quebra. Fonte/dev/
 * testes intactos (apply:"build"); a licença do vendor não muda
 * (comentários MIT seguem na saída).
 * Agente 1 (enxugamento compensatório): a mesma passada AST
 * aliasa os literais comuns do vendor — `null`/`true`/`false`
 * (nó Literal) e `undefined`/`Infinity`/`NaN` (identificador
 * global), que o alias de literais do `src/` não cobre e o
 * minificador repete inteiros milhares de vezes (`null` 4 B por
 * uso, `undefined` vira `void 0`). Só entra uso em posição de
 * valor: chave não computada, propriedade, shorthand, rótulo,
 * import/export, ligação (declaração/parâmetro/catch) e alvo de
 * atribuição/`delete` ficam fora; se o módulo declara, importa
 * ou atribui qualquer um desses nomes em qualquer escopo, o
 * nome inteiro fica fora do módulo (sombreamento conservador),
 * e módulo com `with` não recebe alias de literal. A constante
 * guarda o valor exato (`void 0` p/ undefined), então identidade,
 * `typeof` e comparação não mudam; limiar por nome já cobra a
 * declaração com folga.
 * Agente 1 (enxugamento compensatório): a mesma passada AST
 * desestrutura método/constante estática de global frequente do
 * vendor (`Math.max` 580× só no chunk three, `Object.keys`,
 * `Symbol.iterator` no R3F/react) — o destructureStaticGlobals
 * cobre só `src/arca` e o minificador não encurta `Math.max`
 * (8 B por uso contra binding de 1–2 letras). Só entra par
 * global.método da tabela auditada de estáticos que não dependem
 * de `this` (Promise fica fora: `Promise.resolve` exige o
 * construtor como `this`; `Array.from`/`of` entram porque, sem
 * `this` construtor, a spec cai no Array comum, que é o resultado
 * de chamá-los como `Array.from` — e `Array.from.call(Sub,…)`
 * segue funcionando, o alias é a mesma função). Constante
 * (`Math.PI`, `Symbol.iterator`, `Number.EPSILON`) copia o valor
 * exato. Acesso opcional (`Math?.max`), atribuição, `delete` e
 * update sobre o membro ficam fora; módulo que declara, importa
 * ou atribui o nome do global em qualquer escopo perde o global
 * inteiro (mesmo sombreamento conservador dos literais), e módulo
 * com `with` de verdade (WithStatement na AST — o teste textual
 * dos literais barra o three.core inteiro por um comentário
 * "with (…)", e aqui isso custaria os 528 `Math.` do módulo)
 * não recebe. Limiar por método cobra a declaração com a mesma
 * folga de 8 B das strings.
 * Agente 1 (enxugamento compensatório): a mesma passada aliasa
 * também o número repetido do vendor (`536870912` 20× no
 * react-dom, `255`/`0.5` no three — o dedupe de números cobre
 * só o `src/`) e a string de valor com espaço/`:`/`/` que a
 * régua antiga deixava longa (URL de namespace do react-dom,
 * `"THREE.WebGLState:"`). Número só em posição de valor (chave
 * não computada fora), constante com a forma exata mais curta
 * que relê o mesmo double, limiar cobrando alias de 2 letras e
 * folga de 8 B; string segue sem aspas/barra invertida/crase/
 * `{`/`}`/`;` (GLSL e template fora) e argumento de `require()`
 * fica fora (o bundler precisa ler o literal p/ resolver).
 */
const VENDOR_STATIC_GLOBALS: Record<string, readonly string[]> = {
  Math: [
    "abs", "acos", "acosh", "asin", "asinh", "atan", "atan2",
    "atanh", "cbrt", "ceil", "clz32", "cos", "cosh", "exp",
    "expm1", "floor", "fround", "hypot", "imul", "log", "log10",
    "log1p", "log2", "max", "min", "pow", "random", "round",
    "sign", "sin", "sinh", "sqrt", "tan", "tanh", "trunc",
    "PI", "E", "LN2", "LN10", "LOG2E", "LOG10E", "SQRT1_2",
    "SQRT2",
  ],
  Object: [
    "assign", "create", "defineProperties", "defineProperty",
    "entries", "freeze", "fromEntries",
    "getOwnPropertyDescriptor", "getOwnPropertyDescriptors",
    "getOwnPropertyNames", "getOwnPropertySymbols",
    "getPrototypeOf", "hasOwn", "is", "isExtensible",
    "isFrozen", "isSealed", "keys", "preventExtensions", "seal",
    "setPrototypeOf", "values",
  ],
  Array: ["from", "isArray", "of"],
  Number: [
    "isFinite", "isInteger", "isNaN", "isSafeInteger",
    "parseFloat", "parseInt", "EPSILON", "MAX_SAFE_INTEGER",
    "MAX_VALUE", "MIN_SAFE_INTEGER", "MIN_VALUE", "NaN",
    "NEGATIVE_INFINITY", "POSITIVE_INFINITY",
  ],
  String: ["fromCharCode", "fromCodePoint"],
  JSON: ["parse", "stringify"],
  Reflect: [
    "apply", "construct", "defineProperty", "deleteProperty",
    "get", "getOwnPropertyDescriptor", "getPrototypeOf", "has",
    "isExtensible", "ownKeys", "preventExtensions", "set",
    "setPrototypeOf",
  ],
  Symbol: [
    "asyncDispose", "asyncIterator", "dispose", "for",
    "hasInstance", "isConcatSpreadable", "iterator", "keyFor",
    "match", "matchAll", "replace", "search", "species",
    "split", "toPrimitive", "toStringTag", "unscopables",
  ],
  Date: ["now", "parse", "UTC"],
  BigInt: ["asIntN", "asUintN"],
}
function dedupeVendorStrings(): Plugin {
  return {
    name: "arca-dedupe-vendor-strings",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (
        !id.includes("/node_modules/")
        || !/\.(?:m?js|cjs)(?:\?|$)/.test(id)
        || code.includes("__arcaStrV")
        || code.includes("__arcaLitV")
        || code.includes("__arcaStaticV")
        || code.includes("__arcaNumV")
      ) return
      type Token = { start: number; end: number }
      const byValue = new Map<string, Token[]>()
      // Literais comuns do vendor (ver comentário acima): economia
      // por uso já no comprimento minificado (`true`→`!0`,
      // `undefined`→`void 0`) menos o alias de 1 letra que o
      // minificador dá a binding usado dezenas de vezes.
      const literalSpecs: Record<
        string, { decl: string; saving: number; minUses: number }
      > = {
        null: { decl: "null", saving: 3, minUses: 7 },
        true: { decl: "true", saving: 1, minUses: 40 },
        false: { decl: "false", saving: 1, minUses: 40 },
        undefined: { decl: "void 0", saving: 5, minUses: 4 },
        Infinity: { decl: "Infinity", saving: 7, minUses: 3 },
        NaN: { decl: "NaN", saving: 2, minUses: 8 },
      }
      const literalTokens = new Map<string, Token[]>()
      // Números repetidos do vendor (ver comentário acima):
      // chave é o valor, tokens do literal inteiro.
      const numberTokens = new Map<number, Token[]>()
      // Estáticos de global do vendor (ver comentário acima):
      // chave "Math.max", tokens do membro inteiro.
      const staticTokens = new Map<string, Token[]>()
      const shadowed = new Set<string>()
      const allowLiterals = !/\bwith\s*\(/.test(code)
      let hasWith = false
      // Só nome em posição de ligação/alvo sombreia: coletar todo
      // identificador do padrão/alvo barrava o three.core inteiro
      // (`arr[Math.floor(i)] = …` e default `= Math.PI` punham
      // "Math" no conjunto sem ligar nome nenhum). Membro como
      // alvo (`Math.max = …`) sombreia o objeto, que é mutação
      // do global; expressão computada/default não liga nada.
      const collectNames = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(collectNames)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (n.type === "Identifier") shadowed.add(n.name)
        else if (n.type === "MemberExpression") {
          if (n.object?.type === "Identifier") {
            shadowed.add(n.object.name)
          }
        } else if (n.type === "ObjectPattern") {
          for (const prop of n.properties ?? []) {
            collectNames(
              prop.type === "RestElement" ? prop.argument : prop.value,
            )
          }
        } else if (n.type === "ArrayPattern") {
          collectNames(n.elements)
        } else if (n.type === "RestElement") {
          collectNames(n.argument)
        } else if (n.type === "AssignmentPattern") {
          collectNames(n.left)
        }
      }
      const visit = (node: unknown, parent: any): void => {
        if (Array.isArray(node)) {
          node.forEach((child) => visit(child, parent))
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (n.type === "WithStatement") hasWith = true
        // Sombreamento conservador dos literais: qualquer ligação
        // ou atribuição com um dos nomes, em qualquer escopo,
        // tira o nome inteiro do módulo.
        if (n.type === "VariableDeclarator") collectNames(n.id)
        else if ([
          "FunctionDeclaration", "FunctionExpression",
          "ArrowFunctionExpression",
        ].includes(n.type)) {
          collectNames(n.id)
          collectNames(n.params)
        } else if ([
          "ClassDeclaration", "ClassExpression",
        ].includes(n.type)) collectNames(n.id)
        else if ([
          "ImportSpecifier", "ImportDefaultSpecifier",
          "ImportNamespaceSpecifier",
        ].includes(n.type)) collectNames(n.local)
        else if (n.type === "CatchClause") collectNames(n.param)
        else if (n.type === "AssignmentExpression") {
          collectNames(n.left)
        } else if (n.type === "UpdateExpression") {
          collectNames(n.argument)
        }
        const literalKey = !allowLiterals
          ? undefined
          : n.type === "Literal"
            && (n.value === null || typeof n.value === "boolean")
            ? String(n.value)
            : n.type === "Identifier"
              && ["undefined", "Infinity", "NaN"].includes(n.name)
              ? n.name as string
              : undefined
        if (literalKey) {
          const p = parent as Record<string, any> | null
          const excluded = p && (
            (p.key === n && !p.computed)
            || (p.property === n && !p.computed
              && p.type === "MemberExpression")
            || p.imported === n || p.exported === n
            || p.local === n || p.label === n
            || (p.type === "Property" && p.shorthand)
            || (p.type === "VariableDeclarator" && p.id === n)
            || (p.type === "CatchClause" && p.param === n)
            || (p.type === "AssignmentExpression" && p.left === n)
            || (p.type === "UpdateExpression" && p.argument === n)
            || (p.type === "UnaryExpression"
              && p.operator === "delete")
            || p.type === "MetaProperty"
          )
          if (!excluded) {
            const tokens = literalTokens.get(literalKey) ?? []
            tokens.push({ start: n.start, end: n.end })
            literalTokens.set(literalKey, tokens)
          }
        }
        if (
          n.type === "MemberExpression"
          && !n.computed && !n.optional
          && n.object?.type === "Identifier"
          && n.property?.type === "Identifier"
          // hasOwn: `constructor.nome` lia o Object herdado do
          // protótipo da tabela e o ?.includes estourava — o
          // catch virava no-op do módulo inteiro (react-dom
          // embarcava sem alias nenhum).
          && Object.prototype.hasOwnProperty.call(
            VENDOR_STATIC_GLOBALS, n.object.name,
          )
          && VENDOR_STATIC_GLOBALS[n.object.name]
            .includes(n.property.name)
        ) {
          const p = parent as Record<string, any> | null
          const excluded = p && (
            (p.type === "AssignmentExpression" && p.left === n)
            || (p.type === "UpdateExpression" && p.argument === n)
            || (p.type === "UnaryExpression"
              && p.operator === "delete")
          )
          if (!excluded) {
            const key = `${n.object.name}.${n.property.name}`
            const tokens = staticTokens.get(key) ?? []
            tokens.push({ start: n.start, end: n.end })
            staticTokens.set(key, tokens)
          }
        }
        if (
          n.type === "Literal" && typeof n.value === "number"
          && Number.isFinite(n.value)
        ) {
          const p = parent as Record<string, any> | null
          const excluded = p && (
            (p.key === n && !p.computed && [
              "Property", "MethodDefinition", "PropertyDefinition",
            ].includes(p.type))
            || p.imported === n || p.exported === n
          )
          if (!excluded) {
            const tokens = numberTokens.get(n.value) ?? []
            tokens.push({ start: n.start, end: n.end })
            numberTokens.set(n.value, tokens)
          }
        }
        if (
          n.type === "Literal" && typeof n.value === "string"
          && /^[A-Za-z0-9_.#\- :\/()[\],=+<>!?%&*';@|~^$]{2,80}$/
            .test(n.value)
        ) {
          const p = parent as Record<string, any> | null
          const excluded = p && (
            (p.source === n && [
              "ImportDeclaration", "ExportAllDeclaration",
              "ExportNamedDeclaration", "ImportExpression",
            ].includes(p.type))
            || p.imported === n || p.exported === n
            || (p.key === n && !p.computed && [
              "Property", "MethodDefinition", "PropertyDefinition",
            ].includes(p.type))
            || (p.type === "ExpressionStatement" && p.directive)
            || p.type === "JSXAttribute"
            || (p.type === "CallExpression"
              && p.callee?.type === "Identifier"
              && p.callee.name === "require"
              && p.arguments?.[0] === n)
          )
          if (!excluded) {
            const tokens = byValue.get(n.value) ?? []
            tokens.push({ start: n.start, end: n.end })
            byValue.set(n.value, tokens)
          }
        }
        for (const value of Object.values(n)) visit(value, n)
      }
      try {
        visit(parseAst(code), null)
      } catch {
        return
      }
      const aliases = new Map<string, string>()
      byValue.forEach((tokens, value) => {
        const gain = tokens.length * value.length - (value.length + 8)
        if (gain > 8) aliases.set(value, `__arcaStrV${aliases.size}`)
      })
      const literalAliases = new Map<string, string>()
      literalTokens.forEach((tokens, key) => {
        const spec = literalSpecs[key]
        const gain = tokens.length * spec.saving
          - (spec.decl.length + 8)
        if (
          !shadowed.has(key) && tokens.length >= spec.minUses
          && gain > 8
        ) {
          literalAliases.set(key, `__arcaLitV${literalAliases.size}`)
        }
      })
      const staticAliases = new Map<string, string>()
      staticTokens.forEach((tokens, key) => {
        const [global, method] = key.split(".")
        // Economia por uso: "Math.max" (8) vira binding de até
        // 2 letras; declaração cobra método + alias + pontuação.
        const gain = tokens.length
          * (global.length + 1 + method.length - 2)
          - (method.length + 4)
        if (!hasWith && !shadowed.has(global) && gain > 8) {
          staticAliases.set(
            key, `__arcaStaticV${staticAliases.size}`,
          )
        }
      })
      // Forma exata mais curta do número (a que o minificador
      // embarcaria): decimal, sem o zero inicial, exponencial ou
      // hex — só vale a que relê o mesmo double.
      const shortestNumber = (value: number): string => {
        const forms = [String(value)]
        if (value > 0 && value < 1) forms.push(String(value).slice(1))
        forms.push(
          value.toExponential().replace("e+", "e").replace(".0e", "e"),
        )
        if (Number.isInteger(value) && value >= 0) {
          forms.push(`0x${value.toString(16)}`)
        }
        return forms
          .filter((form) => Number(form) === value)
          .sort((a, b) => a.length - b.length)[0]
      }
      const numberAliases = new Map<number, string>()
      numberTokens.forEach((tokens, value) => {
        const length = shortestNumber(value).length
        const gain = tokens.length * (length - 2) - (length + 8)
        if (length >= 3 && gain > 8) {
          numberAliases.set(value, `__arcaNumV${numberAliases.size}`)
        }
      })
      if (
        aliases.size === 0 && literalAliases.size === 0
        && staticAliases.size === 0 && numberAliases.size === 0
      ) return
      const edits: (Token & { text: string })[] = []
      const pushEdits = (tokens: Token[], alias: string) => {
        for (const token of tokens) {
          // Vendor já vem minificado: `"x"in obj`/`typeof"x"` usam
          // a aspa como separador — alias colado no operador
          // (`__arcaStrV1in`) quebraria a sintaxe. Espaço só onde
          // o vizinho é letra/dígito/`_`/`$`.
          const before = code[token.start - 1] ?? ""
          const after = code[token.end] ?? ""
          edits.push({
            ...token,
            text: (/[\w$]/.test(before) ? " " : "") + alias
              + (/[\w$]/.test(after) ? " " : ""),
          })
        }
      }
      aliases.forEach((alias, value) => {
        pushEdits(byValue.get(value)!, alias)
      })
      literalAliases.forEach((alias, key) => {
        pushEdits(literalTokens.get(key)!, alias)
      })
      staticAliases.forEach((alias, key) => {
        pushEdits(staticTokens.get(key)!, alias)
      })
      numberAliases.forEach((alias, value) => {
        pushEdits(numberTokens.get(value)!, alias)
      })
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
      }
      const declarations: string[] = []
      aliases.forEach((alias, value) => {
        declarations.push(`${alias}=${JSON.stringify(value)}`)
      })
      literalAliases.forEach((alias, key) => {
        declarations.push(`${alias}=${literalSpecs[key].decl}`)
      })
      numberAliases.forEach((alias, value) => {
        declarations.push(`${alias}=${shortestNumber(value)}`)
      })
      const staticByGlobal = new Map<string, string[]>()
      staticAliases.forEach((alias, key) => {
        const [global, method] = key.split(".")
        const bindings = staticByGlobal.get(global) ?? []
        bindings.push(`${method}:${alias}`)
        staticByGlobal.set(global, bindings)
      })
      const staticDeclarations: string[] = []
      staticByGlobal.forEach((bindings, global) => {
        staticDeclarations.push(
          `const {${bindings.join(",")}}=${global}`,
        )
      })
      const head = [
        ...(declarations.length
          ? [`const ${declarations.join(",")}`] : []),
        ...staticDeclarations,
      ]
      return {
        code: `${head.join(";")};\n${out}`, map: null,
      }
    },
  }
}

/**
 * Números repetidos deduplicados só na saída (Agente 1,
 * enxugamento compensatório): as tabelas de config do ambiente
 * repetem o mesmo literal dezenas de vezes no módulo (`0.55` 24×
 * no pouso e no canteiro, a semente `20250805` 9× no config) e o
 * minificador não deduplica literal numérico — cada uso embarca
 * o número inteiro. Mesmo molde do dedupe de strings: roda
 * `post`, scanner só coleta literal em posição de código (texto
 * de template/GLSL, string, comentário e regex fora), chave
 * numérica de objeto (`{162:…}`) não entra (alias ali seria nome
 * de chave, não valor) e uma constante por módulo guarda o valor
 * exato. Só entra número cujo ganho paga a declaração com folga
 * já cobrando o comprimento minificado (`0.55`→`.55`); número
 * novo fora da régua só fica longo, nunca quebra. Folga de 8 B
 * medida nos dois sentidos em builds pareadas (Agente 1):
 * zerar a folga junto de afrouxar os literais comuns pesou
 * +608 B e dobrar a folga junto de apertar os literais pesou
 * +241 B — a régua atual fica.
 * Agente 1 (enxugamento compensatório): o dedupe cobre todo o
 * `src/` (game/UI/ArcaPage/AnimalBlocks incluídos, sem tocar a
 * fonte das lanes vizinhas); nome de método numérico
 * (`{ 123() {} }`, `get 123() {}`) fica fora, ali o número é
 * nome, não valor.
 * animal-silhouettes entra (Agente 1, enxugamento
 * compensatório): é o módulo com mais literal repetido do
 * projeto (`0.08` 1.095× na fonte; ~26 KB estimados no chunk)
 * e o scanner já é seguro nele — .ts sem JSX, template/GLSL
 * fora da coleta, sem eval, chave de objeto fora e a constante
 * guarda o valor exato, sem tocar a fonte da lane vizinha
 * (mesmo molde dos outros plugins de saída que já o
 * transformam). P/ o arquivo de 828 KB não travar a build, a
 * janela do regex é limitada e a substituição é em passada
 * única. Fonte/dev/testes legíveis (apply:"build").
 */
function dedupeRepeatedNumbers(): Plugin {
  return {
    name: "arca-dedupe-repeated-numbers",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (
        !id.includes("/src/") || id.includes(".test.")
        || code.includes("__arcaNum")
      ) return
      type Token = { start: number; end: number; value: string }
      const tokens: Token[] = []
      const stack: { template: boolean; braces: number }[] = []
      let prevSig = ""
      let prevWord = ""
      let i = 0
      const regexAllowed = () =>
        prevSig === ""
        || "(,=:[!&|?{};+-*%<>^~".includes(prevSig)
        || [
          "return", "typeof", "case", "delete", "void", "in", "of",
          "new", "instanceof", "yield", "await", "else", "do",
        ].includes(prevWord)
      while (i < code.length) {
        const top = stack[stack.length - 1]
        const ch = code[i]
        if (top?.template) {
          if (ch === "\\") i += 2
          else if (ch === "`") { stack.pop(); prevSig = "`"; prevWord = ""; i++ }
          else if (ch === "$" && code[i + 1] === "{") {
            stack.push({ template: false, braces: 0 })
            prevSig = "{"; prevWord = ""; i += 2
          } else i++
          continue
        }
        if (ch === "/" && code[i + 1] === "/") {
          const end = code.indexOf("\n", i)
          i = end === -1 ? code.length : end
          continue
        }
        if (ch === "/" && code[i + 1] === "*") {
          const end = code.indexOf("*/", i + 2)
          i = end === -1 ? code.length : end + 2
          continue
        }
        if (ch === "`") {
          stack.push({ template: true, braces: 0 })
          i++
          continue
        }
        if (ch === "'" || ch === '"') {
          let j = i + 1
          while (j < code.length && code[j] !== ch) {
            if (code[j] === "\\") j++
            j++
          }
          prevSig = ch; prevWord = ""; i = j + 1
          continue
        }
        if (ch === "/" && regexAllowed()) {
          let j = i + 1
          let inClass = false
          while (j < code.length && code[j] !== "\n") {
            if (code[j] === "\\") j++
            else if (code[j] === "[") inClass = true
            else if (code[j] === "]") inClass = false
            else if (code[j] === "/" && !inClass) break
            j++
          }
          prevSig = "/"; prevWord = ""; i = j + 1
          continue
        }
        if (/[A-Za-z_$]/.test(ch)) {
          let j = i + 1
          while (j < code.length && /[\w$]/.test(code[j])) j++
          prevWord = code.slice(i, j)
          prevSig = "w"; i = j
          continue
        }
        if (/\d/.test(ch)) {
          // Janela limitada: slice(i) inteiro por número é
          // O(n²) num módulo de 828 KB. Literal mais longo que
          // a janela não entra (match encostado no fim da
          // janela é recusado), só fica longo.
          const window = code.slice(i, i + 32)
          const found = /^(\d+\.\d+|\d{3,})(?![\w$.])/.exec(window)
          const match = found
            && (found[1].length < window.length
              || i + 32 >= code.length)
            ? found
            : null
          let j = i + 1
          while (j < code.length && /[\w.]/.test(code[j])) j++
          if (match && prevSig !== ".") {
            let k = i + match[1].length
            while (k < code.length && /\s/.test(code[k])) k++
            const objectKey = code[k] === ":"
              && ["{", ","].includes(prevSig)
            const methodName = code[k] === "("
              && (["{", ",", ";", "}", "*"].includes(prevSig)
                || ["get", "set", "async"].includes(prevWord))
            if (!objectKey && !methodName) {
              tokens.push({
                start: i, end: i + match[1].length, value: match[1],
              })
            }
          }
          prevSig = "0"; prevWord = ""; i = j
          continue
        }
        if (!/\s/.test(ch)) {
          if (top && !top.template) {
            if (ch === "{") top.braces++
            else if (ch === "}") {
              if (top.braces === 0) stack.pop()
              else top.braces--
            }
          }
          prevSig = ch; prevWord = ""
        }
        i++
      }
      const counts = new Map<string, number>()
      for (const token of tokens) {
        counts.set(token.value, (counts.get(token.value) ?? 0) + 1)
      }
      const minified = (value: string) =>
        value.startsWith("0.") ? value.slice(1) : value
      const aliases = new Map<string, string>()
      counts.forEach((uses, value) => {
        const length = minified(value).length
        if (uses * (length - 1) - (length + 4) >= 8) {
          aliases.set(value, `__arcaNum${aliases.size}`)
        }
      })
      if (aliases.size === 0) return
      // Passada única: slice+concat por token substituído é
      // O(n²) no módulo grande dos animais (~15 mil trocas).
      const parts: string[] = []
      let cursor = 0
      for (const token of tokens) {
        const alias = aliases.get(token.value)
        if (!alias) continue
        parts.push(code.slice(cursor, token.start), alias)
        cursor = token.end
      }
      parts.push(code.slice(cursor))
      const out = parts.join("")
      const declarations: string[] = []
      aliases.forEach((alias, value) => {
        declarations.push(`${alias}=${minified(value)}`)
      })
      return {
        code: `const ${declarations.join(",")};\n${out}`, map: null,
      }
    },
  }
}

/**
 * Literais comuns aliasados só na saída (Agente 1, enxugamento
 * compensatório): `null` embarca inteiro em cada uso (centenas de
 * ocorrências em src/arca — retorno vazio de componente, ref
 * inicial, estado ausente) e o minificador não o aliasa; idem
 * `Infinity` (8 letras) e o `void 0` que o compilador gera p/
 * `undefined`. Uma constante por módulo guarda o valor exato e
 * cada uso vira o binding curto — comparação, `typeof` e JSX
 * `{null}` leem o mesmo valor. Mesmo molde dos dedupes: roda
 * `post`, depois do react() (JS sem tipos), scanner só coleta em
 * posição de código (texto de template/GLSL, string, comentário
 * e regex fora); membro `.null`/`.Infinity` e chave `{null:…}`
 * não entram (ali o nome é propriedade, não valor). `Infinity`
 * não é sombreado em src/arca (conferido por grep: nenhuma
 * declaração/parâmetro com esse nome). Só entra literal cujo uso
 * no módulo paga a declaração com folga já cobrando binding de
 * 2 letras (null 8+, Infinity 4+, void 0 5+); módulo com pouco
 * uso fica como está. Agente 1 (enxugamento compensatório): o
 * alias cobre todo o `src/` (game/UI/ArcaPage/AnimalBlocks/
 * animal-silhouettes incluídos, sem tocar a fonte das lanes
 * vizinhas; `Infinity` não é sombreado em src/, conferido por
 * grep) e nome de método (`{ null() {} }`, `get null() {}`) fica
 * fora, ali o nome é propriedade. Fonte/dev/testes legíveis
 * (apply:"build"); forma nova fora da régua só fica longa.
 */
function aliasCommonLiterals(): Plugin {
  const specs = [
    { key: "null", alias: "__arcaNull", decl: "null", minUses: 8 },
    { key: "Infinity", alias: "__arcaInf", decl: "Infinity", minUses: 4 },
    { key: "void0", alias: "__arcaUndef", decl: "void 0", minUses: 5 },
  ] as const
  return {
    name: "arca-alias-common-literals",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (
        !id.includes("/src/") || id.includes(".test.")
        || code.includes("__arcaNull")
      ) return
      type LiteralKey = (typeof specs)[number]["key"]
      type Token = { start: number; end: number; key: LiteralKey }
      const tokens: Token[] = []
      const stack: { template: boolean; braces: number }[] = []
      let prevSig = ""
      let prevWord = ""
      let i = 0
      const regexAllowed = () =>
        prevSig === ""
        || "(,=:[!&|?{};+-*%<>^~".includes(prevSig)
        || [
          "return", "typeof", "case", "delete", "void", "in", "of",
          "new", "instanceof", "yield", "await", "else", "do",
        ].includes(prevWord)
      while (i < code.length) {
        const top = stack[stack.length - 1]
        const ch = code[i]
        if (top?.template) {
          if (ch === "\\") i += 2
          else if (ch === "`") { stack.pop(); prevSig = "`"; prevWord = ""; i++ }
          else if (ch === "$" && code[i + 1] === "{") {
            stack.push({ template: false, braces: 0 })
            prevSig = "{"; prevWord = ""; i += 2
          } else i++
          continue
        }
        if (ch === "/" && code[i + 1] === "/") {
          const end = code.indexOf("\n", i)
          i = end === -1 ? code.length : end
          continue
        }
        if (ch === "/" && code[i + 1] === "*") {
          const end = code.indexOf("*/", i + 2)
          i = end === -1 ? code.length : end + 2
          continue
        }
        if (ch === "`") {
          stack.push({ template: true, braces: 0 })
          i++
          continue
        }
        if (ch === "'" || ch === '"') {
          let j = i + 1
          while (j < code.length && code[j] !== ch) {
            if (code[j] === "\\") j++
            j++
          }
          prevSig = ch; prevWord = ""; i = j + 1
          continue
        }
        if (ch === "/" && regexAllowed()) {
          let j = i + 1
          let inClass = false
          while (j < code.length && code[j] !== "\n") {
            if (code[j] === "\\") j++
            else if (code[j] === "[") inClass = true
            else if (code[j] === "]") inClass = false
            else if (code[j] === "/" && !inClass) break
            j++
          }
          prevSig = "/"; prevWord = ""; i = j + 1
          continue
        }
        if (/[A-Za-z_$]/.test(ch)) {
          let j = i + 1
          while (j < code.length && /[\w$]/.test(code[j])) j++
          const word = code.slice(i, j)
          let k = j
          while (k < code.length && /\s/.test(code[k])) k++
          const objectKey = code[k] === ":"
            && ["{", ","].includes(prevSig)
          const methodName = code[k] === "("
            && (["{", ",", ";", "}", "*"].includes(prevSig)
              || ["get", "set", "async"].includes(prevWord))
          if (prevSig !== "." && !objectKey && !methodName) {
            if (word === "null" || word === "Infinity") {
              tokens.push({ start: i, end: j, key: word })
            } else if (word === "void") {
              const match = /^\s+0(?![\w$.])/.exec(code.slice(j))
              if (match) {
                tokens.push({
                  start: i, end: j + match[0].length, key: "void0",
                })
                prevSig = "0"; prevWord = ""
                i = j + match[0].length
                continue
              }
            }
          }
          prevWord = word
          prevSig = "w"; i = j
          continue
        }
        if (/\d/.test(ch)) {
          let j = i + 1
          while (j < code.length && /[\w.]/.test(code[j])) j++
          prevSig = "0"; prevWord = ""; i = j
          continue
        }
        if (!/\s/.test(ch)) {
          if (top && !top.template) {
            if (ch === "{") top.braces++
            else if (ch === "}") {
              if (top.braces === 0) stack.pop()
              else top.braces--
            }
          }
          // `?.` conta como membro: o nome seguinte é propriedade.
          prevSig = ch === "." && prevSig === "?" ? "." : ch
          prevWord = ""
        }
        i++
      }
      const counts = new Map<string, number>()
      for (const token of tokens) {
        counts.set(token.key, (counts.get(token.key) ?? 0) + 1)
      }
      const active = specs.filter(
        (spec) => (counts.get(spec.key) ?? 0) >= spec.minUses,
      )
      if (active.length === 0) return
      const aliasOf = new Map(active.map((spec) => [spec.key, spec.alias]))
      const parts: string[] = []
      let cursor = 0
      for (const token of tokens) {
        const alias = aliasOf.get(token.key)
        if (!alias) continue
        parts.push(code.slice(cursor, token.start), alias)
        cursor = token.end
      }
      parts.push(code.slice(cursor))
      const out = parts.join("")
      const declarations = active.map(
        (spec) => `${spec.alias}=${spec.decl}`,
      )
      return {
        code: `const ${declarations.join(",")};\n${out}`, map: null,
      }
    },
  }
}

/**
 * Runtime JSX desestruturado só na saída (Agente 1, enxugamento
 * compensatório): mesmo raciocínio dos hooks do React — o
 * react/jsx-runtime é CJS, então o import nomeado que o plugin do
 * React gera (`import { jsx, jsxs } from "react/jsx-runtime"`,
 * forma conferida por probe na build) vira acesso a propriedade
 * do namespace em cada elemento (`d.jsx(`, ~340 ocorrências nos
 * chunks da cena) e o minificador não encurta nome de
 * propriedade. Roda `post`, depois do react(): troca o import
 * por namespace + desestruturação uma vez por módulo, deixando o
 * nome longo só na desestruturação e cada elemento como chamada
 * do binding local curto. Só entra módulo com uso bastante p/
 * pagar a declaração (6+ chamadas de jsx/jsxs, ~4 B
 * economizados por chamada; limiar 3 foi medido e pesou, a
 * declaração não se paga); módulo com pouco JSX fica como está.
 * Agente 1 (enxugamento compensatório): cobre todo o `src/`
 * (UI/ArcaPage incluídos, sem tocar a fonte das lanes vizinhas)
 * — eram ~412 chamadas `.jsx(`/`.jsxs(` só no chunk da ArcaPage.
 * Fonte/dev/testes legíveis (apply:"build"); forma de import
 * nova fora do padrão só fica longa, nunca quebra.
 */
function destructureJsxRuntime(): Plugin {
  return {
    name: "arca-destructure-jsx-runtime",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (!id.includes("/src/") || id.includes(".test.")) return
      const uses = code.match(/(?<![\w$.])jsxs?\(/g)?.length ?? 0
      if (uses < 6) return
      const out = code.replace(
        /import\s*\{([^}]*)\}\s*from\s*["']react\/jsx-runtime["']/g,
        (_match, specifiers: string) => {
          const names = specifiers
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean)
            .map((part) => part.replace(/\s+as\s+/, ":"))
          if (names.length === 0) return ""
          return "import * as __arcaJsxRuntime from \"react/jsx-runtime\"\n"
            + `const {${names.join(",")}}=__arcaJsxRuntime`
        },
      )
      return out === code ? undefined : { code: out, map: null }
    },
  }
}

/**
 * Enxugamento do JS embarcado (Agente 1): o helper de preload do
 * Vite (~1,2 KB no chunk de entrada) só adiantava dependências de
 * import dinâmico e disparava `vite:preloadError` — sem listener
 * no projeto, o erro era relançado, igual ao import puro. Com
 * `cssCodeSplit: false` o CSS é um arquivo só, já ligado no HTML,
 * então nenhum chunk lazy tem CSS próprio p/ preloar; e as deps JS
 * já saíam vazias via `resolveDependencies`. O stub mantém a
 * assinatura (`__vitePreload(fn, deps)`) chamando o import direto:
 * falha de carga continua rejeitando p/ quem chamou (lazy/error
 * boundary), nenhum conteúdo cortado. Se um dia entrar CSS só de
 * rota lazy, ele entra no CSS único do HTML (correto, só adianta
 * bytes) — rever este stub junto.
 */
/**
 * Campos internos do React encurtados só na saída (Agente 1,
 * enxugamento compensatório): o minificador não encurta nome de
 * propriedade, e os campos de fiber/hook/root do react-dom e do
 * reconciler do R3F embarcavam inteiros em cada acesso
 * (`memoizedState` 482× no embarcado, `stateNode` 310×, `sibling`
 * 211×, `alternate` 172×…). São campos só internos: quem cria e
 * quem lê é o próprio vendor (fiber, hook, updateQueue, root,
 * portal, suspense), nenhum objeto do src/DOM/three/save carrega
 * esses nomes — auditoria: nenhum `.nome` da tabela em src/
 * (a guarda abaixo aborta a build se um dia aparecer, em vez de
 * descasar em runtime) e nenhum nos chunks fora de
 * react/react-dom/@react-three/its-fine/suspend-react. O renome
 * é por AST e só em posição de propriedade (`.nome`, chave de
 * objeto e desestruturação); local, parâmetro e string com o
 * mesmo nome ficam intactos (a mensagem de erro que cita
 * "dependencies" não muda). Códigos `$a`–`$z`/`$A`–`$Z`
 * auditados livres como propriedade nesses pacotes, p/ nunca
 * colidir com campo vizinho do mesmo objeto. Ressalva honesta:
 * o React DevTools lê fiber pelos nomes originais — com a
 * extensão instalada o painel não enxerga a árvore na build de
 * produção; o jogo não depende dela (dev segue com nomes
 * inteiros, plugin é apply:"build"). Opções de createRoot que o
 * react-dom lê do objeto do usuário (identifierPrefix/formState/
 * onUncaughtError…) entram porque o src não passa nenhuma — a
 * guarda do src cobre o dia em que passar. Nenhum conteúdo
 * cortado; fonte/dev/testes legíveis.
 */
const REACT_INTERNAL_FIELDS = [
  "memoizedState", "stateNode", "memoizedProps", "alternate",
  "sibling", "updateQueue", "pendingProps", "containerInfo",
  "subtreeFlags", "childLanes", "dependencies", "baseState",
  "pendingLanes", "cancelPendingCommit", "dehydrated",
  "suspendedLanes", "lastRenderedReducer", "cachePool",
  "lastRenderedState", "callbackNode", "timeoutHandle",
  "callbackPriority", "deletions", "pingedLanes",
  "entangledLanes", "firstBaseUpdate", "lastBaseUpdate",
  "retryLane", "implementation", "firstContext", "entanglements",
  "refCleanup", "shellSuspendCounter", "onRecoverableError",
  "baseQueue", "identifierPrefix", "pooledCache",
  "onUncaughtError", "pendingChildren", "treeContext",
  "onCaughtError", "expirationTimes", "warmLanes",
  "hiddenUpdates", "expiredLanes", "pooledCacheLanes",
  "pingCache", "memoizedValue", "formState",
  "incompleteTransitions",
  // Segunda leva (Agente 1): mesma auditoria da primeira, régua
  // menor — campos de fiber (`flags`/`return`/`child`/`lanes`/
  // `elementType`, durações do profiler), contexto
  // (`_currentValue`/`_currentValue2`), hook (`hasEagerState`/
  // `eagerState`/`lastEffect`/`memoCache`), root (`baseLanes`/
  // `isDehydrated`/`_visibility`), tarefa do scheduler
  // (`callback`/`expirationTime`/`startTime`/`sortIndex` — o
  // scheduler entrou no alcance do plugin p/ definição e
  // leitura renomearem juntas), store do zustand
  // (`setState`/`subscribe`/`destroy` — idem, o
  // zustand entrou no alcance; `getState` saiu da tabela quando
  // o scene-canvas passou a ler o frameloop vigente da store p/
  // o configure não desfazer a pausa, e `setState` também é o método de
  // Component, definido no react e chamado só no vendor, sem
  // classe no src) e estado interno do R3F (`__r3f`/`internal`/
  // `interaction`/`capturedMap`). Só entra nome sem `.nome` em
  // src/ (a guarda abaixo aborta a build se aparecer) e sem o
  // nome entre aspas em posição de lookup no vendor — `$$typeof`
  // ficou fora de propósito: o its-fine testa `"$$typeof" in e`
  // por string e renomear só a propriedade descasaria a
  // checagem; `mode`/`displayName` idem, o src tem campo
  // próprio com esses nomes.
  "flags", "return", "child", "lanes",
  "elementType", "_currentValue", "_currentValue2", "hasEagerState",
  "eagerState", "baseLanes", "lastEffect", "isDehydrated",
  "refCount", "_visibility", "actualDuration", "actualStartTime",
  "treeBaseDuration", "selfBaseDuration", "memoCache", "__r3f",
  "internal", "interaction", "capturedMap",
  "setState", "subscribe", "destroy", "callback",
  "expirationTime", "startTime", "sortIndex",
] as const
let reactInternalGuardDone = false
function shortenReactInternals(): Plugin {
  const codes = new Map<string, string>()
  const letters =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
  REACT_INTERNAL_FIELDS.forEach((name, i) => {
    // $letra p/ a primeira leva; a segunda passou das 52 letras
    // e segue em $$letra, sem mudar código de quem já estava.
    codes.set(
      name,
      i < letters.length
        ? "$" + letters[i]
        : "$$" + letters[i - letters.length],
    )
  })
  return {
    name: "arca-shorten-react-internals",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (
        !/node_modules\/(?:react|react-dom|@react-three|its-fine|suspend-react|scheduler|zustand)\//.test(id)
        || !/\.(?:m?js|cjs)(?:\?|$)/.test(id)
      ) return
      if (!reactInternalGuardDone) {
        reactInternalGuardDone = true
        const pattern = new RegExp(
          `\\.(${REACT_INTERNAL_FIELDS.join("|")})\\b`,
        )
        const walk = (dir: URL) => {
          for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const child = new URL(
              entry.name + (entry.isDirectory() ? "/" : ""),
              dir,
            )
            if (entry.isDirectory()) walk(child)
            // Teste não embarca (roda no three inteiro do dev):
            // comentário/código de .test. não barra o renome,
            // mesma régua das guardas lean* acima.
            else if (
              /\.[tj]sx?$/.test(entry.name) && !/\.test\./.test(entry.name)
            ) {
              const found = readFileSync(child, "utf8").match(pattern)
              if (found) {
                throw new Error(
                  `arca-shorten-react-internals: src lê .${found[1]} `
                  + `(${entry.name}) — tirar o campo da tabela`,
                )
              }
            }
          }
        }
        walk(new URL("./src/", import.meta.url))
      }
      let ast: any
      try {
        ast = parseAst(code)
      } catch {
        return
      }
      const edits: Array<{ start: number; end: number; text: string }> = []
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (
          n.type === "MemberExpression" && !n.computed
          && n.property?.type === "Identifier"
          && codes.has(n.property.name)
        ) {
          edits.push({
            start: n.property.start,
            end: n.property.end,
            text: codes.get(n.property.name)!,
          })
        } else if (
          n.type === "Property" && !n.computed
          && n.key?.type === "Identifier" && codes.has(n.key.name)
        ) {
          edits.push({
            start: n.key.start,
            end: n.key.end,
            text: n.shorthand
              ? `${codes.get(n.key.name)}:${n.key.name}`
              : codes.get(n.key.name)!,
          })
        }
        for (const key of Object.keys(n)) {
          if (key !== "start" && key !== "end") visit(n[key])
        }
      }
      visit(ast)
      if (edits.length === 0) return
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
      }
      return { code: out, map: null }
    },
  }
}

/**
 * Campos internos do three encurtados só na saída (Agente 1,
 * enxugamento compensatório): mesma régua do renome do React —
 * o minificador não encurta nome de propriedade e os campos
 * internos do three embarcavam inteiros em cada acesso
 * (`fromBufferAttribute` 40×, `__webglFramebuffer` 40×,
 * `__webglTexture` 38×…). A tabela foi auditada nome a nome
 * contra o three instalado e o embarcado: só entra nome que
 * quem cria e quem lê é o próprio three (campo/método de classe,
 * objeto interno de parâmetros/cache/propriedades, flag `is*`,
 * prop de material/textura/cena que o src não passa), sem
 * ocorrência como palavra em src/ (a guarda abaixo aborta a
 * build se um dia aparecer — prop JSX, opção de construtor e
 * leitura `.nome` são palavra no src), sem `.nome` nos outros
 * chunks embarcados (react/R3F/src), sem o nome entre aspas no
 * fonte do three (acesso dinâmico por string) e sem ser nome
 * de uniform (chaves de ShaderLib/UniformsLib conferidas
 * importando o three) nem campo de struct de uniform de sombra
 * (`shadowIntensity`/`shadowMapSize`/`shadowRadius`/
 * `shadowNormalBias` casam com o GLSL e ficam fora). Fora por
 * construção: API externa (método/constante de WebGL, DOM e
 * pose XR `angularVelocity`/`linearVelocity`), `toJSON`/
 * `fromJSON` (JSON.stringify e loader genérico leem por
 * string) e atributo de contexto (`premultipliedAlpha` é chave
 * que o navegador lê). Ressalva: JSON de material/curva
 * externo com essas chaves não é lido pelo jogo (GLB é o
 * loader próprio) e o dev segue com nomes inteiros (plugin é
 * apply:"build"). Códigos `$a`–`$9`/`$$a`…: os `$letra` do
 * React vivem em fiber/hook/root, nenhum objeto é fiber e
 * objeto do three ao mesmo tempo. O renome é por AST e só em
 * posição de propriedade (`.nome`, chave de objeto/
 * desestruturação, método e campo de classe); local,
 * parâmetro e string com o mesmo nome ficam intactos.
 * Nenhum conteúdo cortado; fonte/dev/testes legíveis.
 */
const THREE_INTERNAL_FIELDS = [
  "fromBufferAttribute", "__webglFramebuffer", "__webglTexture", "setFromMatrixPosition",
  "_onChangeCallback", "isRenderTargetTexture", "wireframeLinewidth", "projectionMatrixInverse",
  "__webglMultisampledFramebuffer", "distanceToSquared", "currentPoint", "isMeshStandardMaterial",
  "__webglColorRenderbuffer", "__webglDepthbuffer", "isInstancedMesh", "workingColorSpace",
  "isWebGLCubeRenderTarget", "coordinateSystem", "wireframeLinejoin",
  "morphTargetDictionary", "_pingPongRenderTarget", "wireframe", "wireframeLinecap",
  "internalFormat", "alphaToCoverage", "expandByPoint", "isCompressedArrayTexture",
  "isDataArrayTexture", "unpackAlignment", "distanceToPoint", "_cubemapMaterial",
  "_equirectMaterial", "matrixWorldAutoUpdate", "mipmaps", "isData3DTexture",
  "resolveDepthBuffer", "renderBufferDirect", "arcLengthDivisions", "_renderer",
  "meshPerAttribute", "environmentIntensity", "numSpotLightShadowsWithMaps", "stencilBuffer",
  "_targetRay", "_maxInstanceCount", "logarithmicDepthBuffer", "isCompressedTexture",
  "sizeAttenuation", "compareFunction", "curves", "iridescenceThicknessRange",
  "constant", "premultiplyAlpha", "isShaderMaterial", "transformDirection",
  "polygonOffsetUnits", "blendEquationAlpha", "materialIndex", "normalMapType",
  "depthBuffer", "getActiveMipmapLevel", "updateMultisampleRenderTarget", "__version",
  "numClippingPlanes", "morphTargetsCount", "displacementmap", "numIntersection",
  "forceSinglePass", "workingToColorSpace", "isRawShaderMaterial", "environmentRotation",
  "allocateTextureUnit", "locationSize", "readRenderTargetPixelsAsync", "setComponents",
  "stencilWriteMask", "isXRRenderTarget", "isVideoTexture", "isWebGL3DRenderTarget",
  "isInstancedBufferGeometry", "__autoAllocateDepthBuffer", "usedTimes", "instancingColor",
  "stencilFuncMask", "glslVersion", "getUniforms", "getActiveCubeFace",
  "resolveStencilBuffer", "unbindTexture", "isCubeTexture", "isBatchedMesh",
  "transmissionRenderTarget", "updateRenderTargetMipmap", "__webglDepthRenderbuffer", "reversedDepthBuffer",
  "colorSpaceToWorking", "getPoint", "numLightProbes", "overrideMaterial",
  "setFromProjectionMatrix", "aStartAngle", "equals", "shadowSide",
  "updateRanges", "pmremVersion", "anisotropyRotation", "setFromBufferAttribute",
  "__depthDisposeCallback",
  // Segunda leva (Agente 1): mesma auditoria da primeira, régua de
  // ganho menor — nome sem palavra em src/, sem `.nome` nos outros
  // chunks, sem aspas no three (core+module), sem ser uniform nem
  // campo de struct de uniform (props de material que também são
  // nome de uniform GLSL — displacementMap, emissiveMap, normalMap
  // e afins — ficam fora: renomear `uniforms.nome` quebraria o
  // casamento com o nome que o programa expõe por introspecção) e
  // sem colidir com método do WebGL (stencilFunc/blendColor/
  // scissor são do gl e do material ao mesmo tempo: fora).
  "instancingMorph", "reversedDepth", "curveType",
  "blendSrcAlpha", "blendDstAlpha", "batchingColor", "isMeshLambertMaterial",
  "transmissionResolutionScale", "setTexture2DArray", "vertexTangents", "isInstancedBufferAttribute",
  "heightSegments", "groupOrder", "getTransfer", "currentProgram",
  "stencilZPass", "stencilZFail", "stencilWrite", "shadowMapEnabled",
  "setValues", "makeEmpty", "layerUpdates", "intersectsSphere",
  "drawRange", "divideScalar", "depthPacking", "decompose",
  "applyMatrix3", "aRotation", "_abortController", "iridescenceThicknessMapUv",
  "index0AttributeName", "_order", "__data", "__boundDepthTexture",
  "sourceTexture", "renderMultiDrawInstances", "isWebGLArrayRenderTarget", "isSkinnedMesh",
  "isDataTexture", "initNonuniformCatmullRom", "getInterpolatedAttribute", "_blurMaterial",
  "cacheArcLengths", "uniformsNeedUpdate", "aClockwise", "_lodPlanes",
  "stencilFail", "isVector2", "clipShadows", "clearcoatRoughnessMapUv",
  "autoClose", "alphaHash", "DEFAULT_MATRIX_WORLD_AUTO_UPDATE", "vertexAlphas",
  "specularIntensityMapUv", "setTextureCube", "setTexture2D", "radialSegments",
  "morphTargets", "maxTextureSize", "isPointLight", "isMeshDistanceMaterial",
  "isDepthTexture", "ignoreDepthValues", "getVertexPosition", "combine",
  "_colorsTexture", "normalMapTangentSpace", "__hasExternalTextures", "stencilRef",
  "linewidth", "dithering", "components", "colorWrite",
  "blendAlpha", "autoClear", "aEndAngle", "materialCache",
  "sortObjects", "setFromMatrix3Column", "setClear", "scissorTest",
  "normalMapObjectSpace", "extrudePath", "blurSamples", "renderInstances",
  "getNormalMatrix", "getHex", "abortController", "_getShaderStage",
  "sheenRoughnessMapUv", "numSpotLightShadows", "numClipIntersection", "isWebGLRenderTarget",
  "isPerspectiveCamera", "isMeshPhongMaterial", "isMeshBasicMaterial", "isGLBufferAttribute",
  "holes", "getObjectByProperty", "__bindingPointIndex", "tension",
  "setTexture3D", "morphNormals", "cacheLengths", "numPlanes",
  "isMatrix3", "filmGauge", "depthNear", "_cubeSize",
  "uniformsGroups", "specularColorMapUv", "setScissorTest", "setRenderTargetFramebuffer",
  "setGlobalState", "makeRotationFromQuaternion", "lightsStateVersion", "isMeshToonMaterial",
  "isDirectionalLight", "isArrayTexture", "filmOffset", "decodeVideoTextureEmissive",
  "addVectors", "_listeners", "__renderTarget", "__cacheKey",
  "DEFAULT_MATRIX_AUTO_UPDATE", "extensionClipCullDistance", "updateRenderState", "transmissionMapUv",
  "thetaLength", "setupRenderTarget", "setMode", "morphColors",
  "isHemisphereLight", "isExternalTexture", "distanceSqToPoint", "displacementMapUv",
  "directionalShadow", "_outputColorSpace", "_grip",
  // Terceira leva (Agente 1): mesma auditoria das anteriores, régua
  // de ganho menor (≥18 B no embarcado) — sem palavra em src/, sem
  // `.nome` nos outros chunks, sem aspas no three (core+module),
  // sem ser uniform (chaves de ShaderLib/UniformsLib) nem campo de
  // struct de uniform (`halfHeight` do rectAreaLight fica fora:
  // a chave JS casa com o struct GLSL por introspecção), sem
  // método/constante WebGL, sem API XR/DOM (`inputSource`,
  // `outputColorSpaceConfig`, `getBinding` fora) e sem
  // toJSON/fromJSON. `shaderType`/`shaderName`/`specularmap` e
  // afins são chave de objeto interno de parâmetros/UniformsLib:
  // definição e leitura renomeiam juntas, o valor que vira
  // #define não muda.
  "setFromAxisAngle", "_depthTexture", "setRenderTargetTextures", "__useDefaultFramebuffer",
  "triangulateShape", "onUploadCallback", "numSpotLightMaps", "iridescenceMapUv",
  "_multiDrawStarts", "_multiDrawCounts", "_compileMaterial", "updateCoordinateSystem",
  "setupDepthRenderbuffer", "perObjectFrustumCulled", "defaultAttributeValues", "customDistanceMaterial",
  "numDirectionalShadows", "makeRotationFromEuler", "rendererExtensionParallelShaderCompile", "traverseVisible",
  "translateOnAxis", "sheenColorMapUv", "renderMultiDraw", "makeTranslation",
  "makePerspective", "getCurveLengths", "extractRotation", "bytesPerElement",
  "anisotropyMapUv", "_multiDrawCount", "getPrimaries", "getBarycoord",
  "numPointLightShadows", "isFramebufferTexture", "__useRenderToTexture", "$$$$$d",
  "isVector4", "thetaStart", "shaderType", "shaderName",
  "thicknessMapUv", "setFromMatrix4", "roughnessMapUv", "metalnessMapUv",
  "initCatmullRom", "backgroundCube", "_viewportCount", "_reversedDepth",
  "multiplyQuaternions", "isMeshDepthMaterial", "fromEquirectangular", "customDepthMaterial",
  "computeFrenetFrames", "_multiDrawInstances", "__currentAnisotropy", "isPoints",
  "shaderCache", "needsLights", "isClockWise", "getReversed",
  "useMultisampledRTT", "updateMorphTargets", "numDirLightShadows", "isPointLightShadow",
  "envMapCubeUVHeight", "decodeVideoTexture", "_setTextureOptions", "widthSegments",
  "specularMapUv", "setFromPoints", "newAttributes", "emissiveMapUv",
  "curveSegments", "_frameExtents", "setFromQuaternion", "resetTextureUnits",
  "numRectAreaLights", "intersectTriangle", "directionalLength", "applyNormalMatrix",
  "binormals", "setFromNormalAndCoplanarPoint", "yRadius", "xRadius",
  "setMask", "skinning", "batching", "vertexUv3s",
  "vertexUv2s", "vertexUv1s", "fullHeight", "_alphaTest",
  "rotateOnAxis", "rectAreaLTC2", "rectAreaLTC1", "unpackColorSpace",
  "normalizeNormals", "makeRotationAxis", "makeOrthographic", "isSpriteMaterial",
  "isShadowMaterial", "isPointsMaterial", "intersectsObject", "autoClearStencil",
  "_matricesTexture", "_indirectTexture", "_allocateTargets", "setQuaternionFromProperEuler",
  "isInstancedInterleavedBuffer", "_getDrawingBufferColorSpace", "useDepthPacking", "tubularSegments",
  "setupLightsView", "numPointShadows", "isRectAreaLight", "intersectsPlane",
  "_cubeDirections", "fromEquirectangularTexture", "_getShaderCacheForMaterial", "mapPass",
  "specularmap", "pointShadow", "normalMapUv", "inputSource",
  "__webglInit", "rectArea", "lightmap", "itemError",
  "isMatrix4", "fullWidth", "_sizeLods", "updateMatrices",
  "rectAreaLength", "rebindTextures", "onBeforeShadow", "numSpotShadows",
  "numPointLights", "isEllipseCurve", "isAmbientLight", "getUtoTmapping",
  "expandByObject", "bevelThickness", "autoClearDepth", "autoClearColor",
  "setFromCylindricalCoords", "isFloat16BufferAttribute", "isDirectionalLightShadow", "getLuminanceCoefficients",
  "workingColorSpaceConfig", "setupFrameBufferTexture", "releaseStatesOfGeometry", "refreshMaterialUniforms",
  "isQuadraticBezierCurve3", "bumpmap", "_sigmas", "spotShadow",
  "resolveURL", "pushShadow", "lightMapUv", "getTangent",
  "getPointAt", "getLengths", "envMapMode", "alphaMapUv",
  "_viewports", "uploadTexture", "setClearAlpha", "onShaderError",
  "onAfterShadow", "onAfterRender", "numSpotLights", "numHemiLights",
  "isSplineCurve", "isArrayCamera", "getFilmHeight", "extractPoints",
  "clippingState", "bevelSegments", "attributesNum", "allowOverride",
  "supportsVertexTextures", "setFromSphericalCoords", "releaseStatesOfProgram", "isQuadraticBezierCurve",
  "isMeshPhysicalMaterial", "customFragmentShaderID",
  // Quarta leva (Agente 1): mesma auditoria das anteriores, régua
  // de ganho menor — sem palavra em src/ (a guarda abaixo aborta
  // se aparecer), sem `.nome` nos outros chunks embarcados, sem
  // aspas no three (core+module), sem ser uniform (chaves de
  // ShaderLib/UniformsLib) nem campo de struct de uniform
  // (`shadowIntensity`/`shadowRadius`/`penumbraCos`/`skyColor` e
  // afins ficam fora: a chave JS casa com o struct GLSL por
  // introspecção), sem método/constante WebGL
  // (`bindFramebuffer`, `pixelStorei`… fora), sem API externa
  // (`fixedFoveation`/`getViewport` do XRWebGLLayer,
  // `displayWidth`/`displayHeight` do ImageBitmap e `lastIndex`
  // do RegExp fora) e sem atributo de contexto
  // (`premultipliedAlpha` fora). `emissivemap`/`normalmap` e
  // afins são chave do UniformsLib (definição e leitura
  // renomeiam juntas; o uniform dentro, `emissiveMap`, não
  // muda); `lights` idem (UniformsLib, estado de luzes e
  // `material.lights`, sem palavra no src); `properties` é a
  // chave-template dos uniforms de luz e o
  // `renderer.properties` interno. Os códigos desta leva são
  // `$letra+dígito` (4 letras): o esquema `$` repetido já ia em
  // 8–9 letras na terceira leva e comeria o ganho; `$a0` e
  // afins foram auditados livres como propriedade no three,
  // nos outros chunks e no src.
  "shadowMapType", "onBeforeRender", "getEnvironmentBlendMode", "getWireframeAttribute",
  "setOptional", "customVertexShaderID", "getDepthSensingMesh", "releaseShaderCache",
  "refreshFogUniforms", "morphTextureStride", "extensionMultiDraw", "resetDefaultState",
  "attributeDivisors", "updateUBOMapping", "setPolygonOffset",
  "cameraAutoUpdate", "programs", "transmissive", "shadowsArray",
  "setLineWidth", "numDirLights", "hasDepthSensing", "getMaxPrecision",
  "getDepthTexture", "addToRenderList", "setupLights", "setViewport",
  "setReversed", "pointLength", "numSpotMaps", "maxTextures",
  "vertexTextures", "releaseProgram", "maxCubemapSize", "acquireProgram",
  "pushLight", "pointsUvs", "flipSided", "bumpMapUv",
  "autoReset", "lights", "spotLength", "setContext",
  "hemiLength", "setTest", "cameras", "updateCamera",
  "setFoveation", "beginShadows", "endShadows", "setLocked",
  "dataReady", "setMaterial", "setBlending", "fromCubemap",
  "maxSamples", "emissivemap", "normalmap", "roughnessmap",
  "metalnessmap", "gradientmap", "aomap", "properties",
  "clipCullDistance", "setFunc", "usage", "wrapR",
] as const
let threeInternalGuardDone = false
function shortenThreeInternals(): Plugin {
  // depthFunc é campo do Material E método do contexto WebGL
  // (gl.depthFunc): renomear a propriedade quebra a chamada no
  // objeto GL, que não é do three — foi o erro $$V em produção
  // (2026-12-16, navegador do dono). Nome que também é método
  // da API WebGL/DOM nunca entra na tabela; a guarda aborta.
  const apiExterna = new Set(
    ("depthFunc depthMask blendFunc blendEquation blendColor "
      + "colorMask stencilFunc stencilOp stencilMask clearColor "
      + "clearDepth clearStencil scissor viewport enable disable "
      + "cullFace frontFace polygonOffset pixelStorei bindTexture "
      + "bindBuffer bindFramebuffer bindRenderbuffer bindVertexArray "
      + "useProgram drawArrays drawElements texImage2D texParameteri "
      + "uniform1f uniform1i uniformMatrix4fv getUniformLocation "
      + "getAttribLocation createTexture createBuffer createProgram "
      + "deleteTexture deleteBuffer readPixels generateMipmap "
      + "activeTexture vertexAttribPointer enableVertexAttribArray "
      + "disableVertexAttribArray framebufferTexture2D renderbufferStorage "
      + "checkFramebufferStatus getParameter getExtension isEnabled "
      + "addEventListener removeEventListener appendChild setAttribute "
      + "getAttribute querySelector getContext width height").split(" "),
  )
  for (const name of THREE_INTERNAL_FIELDS) {
    if (apiExterna.has(name)) {
      throw new Error(
        `arca-shorten-three-internals: ${name} também é API `
        + "WebGL/DOM — tirar da tabela (renomear quebra o objeto externo)",
      )
    }
  }
  const codes = new Map<string, string>()
  const letters =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  THREE_INTERNAL_FIELDS.forEach((name, i) => {
    // $letra, depois $$letra e $$$letra (segunda leva passou de
    // 124 nomes); código de quem já estava não muda. A quarta
    // leva (a partir do nome 439) usa $letra+dígito: o esquema
    // de $ repetido já ia em 8–9 letras e comeria o ganho dos
    // nomes novos; $a0 e afins são livres como propriedade no
    // three, nos outros chunks e no src (auditado).
    const j = i - 438
    codes.set(
      name,
      j < 0
        ? "$".repeat(1 + Math.floor(i / letters.length))
          + letters[i % letters.length]
        : "$" + letters[j % 52] + Math.floor(j / 52),
    )
  })
  return {
    name: "arca-shorten-three-internals",
    apply: "build",
    enforce: "pre",
    transform(code, id) {
      if (
        !/node_modules\/three\//.test(id)
        || !/\.(?:m?js|cjs)(?:\?|$)/.test(id)
      ) return
      if (!threeInternalGuardDone) {
        threeInternalGuardDone = true
        const pattern = new RegExp(
          `\\b(${THREE_INTERNAL_FIELDS.join("|")})\\b`,
        )
        const walk = (dir: URL) => {
          for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const child = new URL(
              entry.name + (entry.isDirectory() ? "/" : ""),
              dir,
            )
            if (entry.isDirectory()) walk(child)
            // Teste não embarca (roda no three inteiro do dev):
            // comentário/código de .test. não barra o renome,
            // mesma régua das guardas lean* acima.
            else if (
              /\.[tj]sx?$/.test(entry.name) && !/\.test\./.test(entry.name)
            ) {
              const found = readFileSync(child, "utf8").match(pattern)
              if (found) {
                throw new Error(
                  `arca-shorten-three-internals: src usa ${found[1]} `
                  + `(${entry.name}) — tirar o campo da tabela`,
                )
              }
            }
          }
        }
        walk(new URL("./src/", import.meta.url))
      }
      let ast: any
      try {
        ast = parseAst(code)
      } catch {
        return
      }
      const edits: Array<{ start: number; end: number; text: string }> = []
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit)
          return
        }
        if (!node || typeof node !== "object") return
        const n = node as Record<string, any>
        if (
          n.type === "MemberExpression" && !n.computed
          && n.property?.type === "Identifier"
          && codes.has(n.property.name)
        ) {
          edits.push({
            start: n.property.start,
            end: n.property.end,
            text: codes.get(n.property.name)!,
          })
        } else if (
          (n.type === "Property"
            || n.type === "MethodDefinition"
            || n.type === "PropertyDefinition"
            || n.type === "ClassProperty")
          && !n.computed
          && n.key?.type === "Identifier" && codes.has(n.key.name)
        ) {
          edits.push({
            start: n.key.start,
            end: n.key.end,
            text: n.shorthand
              ? `${codes.get(n.key.name)}:${n.key.name}`
              : codes.get(n.key.name)!,
          })
        }
        for (const key of Object.keys(n)) {
          if (key !== "start" && key !== "end") visit(n[key])
        }
      }
      visit(ast)
      if (edits.length === 0) return
      edits.sort((a, b) => b.start - a.start)
      let out = code
      for (const edit of edits) {
        out = out.slice(0, edit.start) + edit.text + out.slice(edit.end)
      }
      return { code: out, map: null }
    },
  }
}

function leanPreloadHelper(): Plugin {
  return {
    name: "arca-lean-preload-helper",
    apply: "build",
    enforce: "pre",
    resolveId(id) {
      if (id.includes("vite/preload-helper")) {
        return "\0arca-preload-helper"
      }
    },
    load(id) {
      if (id === "\0arca-preload-helper") {
        return "export const __vitePreload = (fn) => fn()"
      }
    },
  }
}

// Interruptor de emergência (2026-12-16): a build enxugada
// quebrou em navegador real (depthFunc renomeado, array→hc,
// ACESFilmicToneMapping sem overload, spread indefinido) sem
// nenhum smoke de produção no gate pegar. Com
// ARCA_SEM_ENXUGAR=1 a build sai só com o plugin do React —
// JS maior, comportamento igual ao dev. Os plugins lean/
// shorten voltam em grupos pequenos, na ordem original, e só
// entram no padrão depois de smoke real da build de produção
// (Chromium headless/SwiftShader: /arca → Novo jogo →
// Confirmar → HUD, console com 0 erros). Para provar um
// conjunto cumulativo sem mexer no padrão:
// ARCA_GRUPOS_ENXUGAR=base,cena-a,... (ou "todos");
// ARCA_PLUGINS_DESLIGADOS=nome,... isola um plugin do grupo.
const SEM_ENXUGAR = process.env.ARCA_SEM_ENXUGAR === "1"
const GRUPOS_ENXUGAR_PADRAO: string[] = [
  // Todos aprovados cumulativamente no smoke real em
  // 2026-12-16, um grupo por vez nesta ordem, com HUD, console
  // limpo E cena visível (brilho do centro do screenshot — o
  // smoke só de console aprovava cena preta). Correções no
  // caminho: glsl só passou depois de excluir modf e as
  // funções de tone mapping geradas em JS do renome vendor;
  // campos-src só depois de tirar spread/knee/foot da tabela
  // de renome; renderer-d só depois de o corte LOD/sprite do
  // leanObjectKinds parar de apagar o ramo isLight
  // (pushLight), que deixava a cena preta sem erro.
  "base", "cena-a", "cena-b", "campos-src", "sintaxe-src",
  "renderer-a", "renderer-b", "renderer-c", "renderer-d",
  "renderer-e", "geometria-a", "geometria-b", "residuos",
  "glsl", "jsx-ui", "dedupe", "internos-react",
  "internos-three",
]
const PLUGINS_DESLIGADOS_PADRAO: string[] = [
  // Plugin aprovado no grupo, mas quebrado isoladamente, fica
  // aqui com o motivo registrado junto da entrada abaixo.
]
const PLUGINS_ENXUGAR: Array<[string, string, () => Plugin]> = [
  ["base", "leanPreloadHelper", leanPreloadHelper],
  ["base", "compactConceptJson", compactConceptJson],
  ["base", "stripCatalogueMetadata", stripCatalogueMetadata],
  ["base", "leanCanvas", leanCanvas],
  ["cena-a", "leanMergeGeometries", leanMergeGeometries],
  ["cena-a", "sparseInstancedArgs", sparseInstancedArgs],
  ["cena-a", "stripRedundantDefaults", stripRedundantDefaults],
  ["cena-a", "shortenSceneDebugNames", shortenSceneDebugNames],
  ["cena-b", "shortenShaderNames", shortenShaderNames],
  ["cena-b", "shortenSceneElementNames", shortenSceneElementNames],
  ["cena-b", "shortenUserDataFlags", shortenUserDataFlags],
  ["campos-src", "shortenInternalFields", shortenInternalFields],
  ["sintaxe-src", "destructureReactImports", destructureReactImports],
  ["sintaxe-src", "destructureStaticGlobals", destructureStaticGlobals],
  ["sintaxe-src", "aliasFrequentGlobals", aliasFrequentGlobals],
  ["sintaxe-src", "sharedPropNames", sharedPropNames],
  ["sintaxe-src", "computedPropertyAccess", computedPropertyAccess],
  ["renderer-a", "dropUnusedShaderChunks", dropUnusedShaderChunks],
  ["renderer-a", "leanWebXRManager", leanWebXRManager],
  ["renderer-a", "leanClipping", leanClipping],
  ["renderer-a", "leanEnvMaps", leanEnvMaps],
  ["renderer-a", "leanRendererSubsystems", leanRendererSubsystems],
  ["renderer-b", "leanTextureFormats", leanTextureFormats],
  ["renderer-b", "leanTextureUploads", leanTextureUploads],
  ["renderer-b", "leanLightsShadow", leanLightsShadow],
  ["renderer-b", "leanStencilBlending", leanStencilBlending],
  ["renderer-b", "leanDepthColorBuffers", leanDepthColorBuffers],
  ["renderer-c", "leanUniformSetters", leanUniformSetters],
  ["renderer-c", "leanColorManagement", leanColorManagement],
  ["renderer-c", "leanColorStyle", leanColorStyle],
  ["renderer-c", "leanMaterialUniforms", leanMaterialUniforms],
  ["renderer-c", "leanTransmissionPass", leanTransmissionPass],
  ["renderer-d", "leanRenderTargetSamples", leanRenderTargetSamples],
  ["renderer-d", "leanCubeRenderTarget", leanCubeRenderTarget],
  ["renderer-d", "leanProgramParameters", leanProgramParameters],
  ["renderer-d", "leanWireframe", leanWireframe],
  ["renderer-d", "leanObjectKinds", leanObjectKinds],
  ["renderer-e", "leanSetProgramResidue", leanSetProgramResidue],
  ["renderer-e", "leanRendererMethods", leanRendererMethods],
  ["renderer-e", "leanShadowChunk", leanShadowChunk],
  ["renderer-e", "leanToneMapping", leanToneMapping],
  ["renderer-e", "leanShaderLib", leanShaderLib],
  ["geometria-a", "leanDeadMethods", leanDeadMethods],
  ["geometria-a", "leanLatheTorusGeometry", leanLatheTorusGeometry],
  ["geometria-a", "leanPolyhedronGeometry", leanPolyhedronGeometry],
  ["geometria-a", "leanPrimitiveGeometries", leanPrimitiveGeometries],
  ["geometria-b", "leanTubeShapeGeometries", leanTubeShapeGeometries],
  ["geometria-b", "leanExtrudeGeometry", leanExtrudeGeometry],
  ["geometria-b", "leanCurve", leanCurve],
  ["geometria-b", "leanJsonSerialization", leanJsonSerialization],
  ["residuos", "leanMorphResidue", leanMorphResidue],
  ["residuos", "leanPointsMaterial", leanPointsMaterial],
  ["residuos", "leanMathUtils", leanMathUtils],
  ["glsl", "shortenShaderChunkNames", shortenShaderChunkNames],
  ["glsl", "shortenVendorGlslNames", shortenVendorGlslNames],
  ["glsl", "compactGlsl", compactGlsl],
  ["glsl", "compactVendorGlsl", compactVendorGlsl],
  ["glsl", "shortenIncludeMarker", shortenIncludeMarker],
  ["react", "react", () => react() as unknown as Plugin],
  ["jsx-ui", "destructureJsxRuntime", destructureJsxRuntime],
  ["jsx-ui", "computedAccessGameUi", computedAccessGameUi],
  ["jsx-ui", "computedObjectKeys", computedObjectKeys],
  ["dedupe", "dedupeRepeatedStrings", dedupeRepeatedStrings],
  ["dedupe", "dedupeRepeatedNumbers", dedupeRepeatedNumbers],
  ["dedupe", "aliasCommonLiterals", aliasCommonLiterals],
  ["dedupe", "dedupeVendorStrings", dedupeVendorStrings],
  ["internos-react", "shortenReactInternals", shortenReactInternals],
  ["internos-three", "shortenThreeInternals", shortenThreeInternals],
]
function pluginsEnxugar(): Plugin[] {
  if (SEM_ENXUGAR) return [react() as unknown as Plugin]
  const gruposConhecidos = new Set(PLUGINS_ENXUGAR.map(([grupo]) => grupo))
  const pedido = process.env.ARCA_GRUPOS_ENXUGAR
  const grupos = new Set(
    pedido === undefined
      ? GRUPOS_ENXUGAR_PADRAO
      : pedido === "todos"
        ? gruposConhecidos
        : pedido.split(",").map((grupo) => grupo.trim()).filter(Boolean),
  )
  grupos.add("react")
  grupos.forEach((grupo) => {
    if (!gruposConhecidos.has(grupo)) {
      throw new Error(`ARCA_GRUPOS_ENXUGAR: grupo desconhecido ${grupo}`)
    }
  })
  const desligados = new Set([
    ...PLUGINS_DESLIGADOS_PADRAO,
    ...(process.env.ARCA_PLUGINS_DESLIGADOS ?? "")
      .split(",").map((nome) => nome.trim()).filter(Boolean),
  ])
  const nomesConhecidos = new Set(PLUGINS_ENXUGAR.map(([, nome]) => nome))
  desligados.forEach((nome) => {
    if (!nomesConhecidos.has(nome)) {
      throw new Error(`ARCA_PLUGINS_DESLIGADOS: plugin desconhecido ${nome}`)
    }
  })
  return PLUGINS_ENXUGAR
    .filter(([grupo, nome]) => grupos.has(grupo) && !desligados.has(nome))
    .map(([, , criar]) => criar())
}

export default defineConfig({
  plugins: pluginsEnxugar(),
  server: { host: true },
  build: {
    // Enxugamento do JS embarcado (frente 1, rodada 13; teto QA de
    // 1.850.000 B estourado pelo crescimento de conteúdo das frentes).
    // Sem cortar conteúdo: só saída mais compacta e tree-shaking mais
    // agressivo onde a semântica é segura p/ as deps atuais (three/R3F/
    // react não dependem de getter com efeito colateral nem de global
    // desconhecido com efeito). Polyfill de modulepreload fora: o alvo
    // final é Electron/Steam (Chromium atual) e navegador sem suporte
    // só perde o preload, não a carga dos módulos.
    // Agente 1 (enxugamento compensatório): preload das dependências
    // de import dinâmico fora — a tabela __vite__mapDeps com o caminho
    // de todos os chunks embarcava em dois chunks (~1,5 KB com os
    // arrays de índices de cada chamada) só p/ adiantar em paralelo o
    // que o import() já busca; no alvo final (arquivo local no
    // Electron/Steam) o adiantamento não paga os bytes, e na vitrine
    // web custa no máximo uma ida a mais p/ as camadas lazy do modo
    // construção. O preload do HTML fica (vendors do boot); nenhum
    // conteúdo cortado. Agente 1: cssCodeSplit fora — o CSS já era
    // um arquivo só ligado no HTML, e a tabela residual
    // __vite__mapDeps só apontava p/ ele em cada import dinâmico;
    // junto do stub leanPreloadHelper, helper e tabela somem da
    // saída sem mudar o que carrega.
    cssCodeSplit: false,
    modulePreload: {
      polyfill: false,
      resolveDependencies: (_filename, deps, { hostType }) =>
        hostType === "html" ? deps : [],
    },
    rollupOptions: {
      // Agente 1: sem preservar assinatura de entrada dos chunks
      // lazy — export que nenhum importador lê (ficha do catálogo
      // em animal-silhouettes, tabelas só de teste/Space) sai do
      // JS embarcado em vez de embarcar por ser export. Fonte e
      // testes intactos; quem importa continua recebendo o que lê.
      preserveEntrySignatures: false,
      treeshake: {
        propertyReadSideEffects: false,
        unknownGlobalSideEffects: false,
      },
      output: {
        compact: true,
        // Agente 1 (enxugamento compensatório): import transitivo
        // hoistado só adianta fetch em paralelo — com o preload de
        // dependências já desligado (acima) e o alvo final em
        // arquivo local (Electron/Steam), cada chunk importava
        // chunks que só as dependências dele usam, pagando a
        // referência sem adiantar nada que o import() não busque;
        // na vitrine web custa no máximo uma ida a mais nas
        // camadas lazy. E o código que o próprio Rollup gera
        // (wrappers/exports entre chunks) sai em sintaxe moderna
        // (const/arrow/shorthand) em vez do padrão es5 — o
        // minificador não reescrevia `var`/`function` do wrapper.
        // Nenhum conteúdo cortado; fonte/dev/testes intactos.
        hoistTransitiveImports: false,
        // Agente 1 (enxugamento compensatório): chunk pequeno
        // compartilhado (environment-shared, player-social,
        // AnimalBlocks, voyage…) embarcava wrapper próprio de
        // import/export em cada referência; fundir abaixo de
        // 40 KB no chunk consumidor corta o wrapper sem misturar
        // fronteiras lazy grandes (camadas do ambiente unificado,
        // cena, animais seguem chunks próprios) nem o laboratório
        // (App-* inalterado, conferido por sourcemap). Medido em
        // builds pareadas: 27 → 16 chunks, embarcado −1.451 B;
        // 60 KB não rendeu mais que 40 KB. Nenhum conteúdo cortado.
        experimentalMinChunkSize: 40000,
        generatedCode: {
          constBindings: true,
          arrowFunctions: true,
          objectShorthand: true,
        },

        // Agente 1 (enxugamento compensatório): hash de arquivo de
        // 8 → 6 caracteres (mínimo do Rollup; 4 é recusado). O nome do chunk fica (contratos
        // App-*/ArcaPage-* do QA/prepare-dist intactos); o que
        // encurta é cada referência ao arquivo no JS embarcado
        // (imports estáticos/dinâmicos e a tabela __vite__mapDeps,
        // ~150 ocorrências × 2 B). 27 arquivos em 64^6 hashes:
        // colisão desprezível e, se houver, o Rollup acusa na
        // build em vez de sobrescrever em silêncio.
        entryFileNames: "assets/[name]-[hash:6].js",
        // Agente 1 (enxugamento compensatório): chunk lazy/
        // compartilhado sai só com o hash — o nome do módulo
        // (environment-unificado, animal-silhouettes…) embarcava
        // em cada referência (import dinâmico/estático e tabela
        // __vite__mapDeps) sem nenhum consumidor ler o nome.
        // App/ArcaPage são chunks lazy (não entries) e mantêm o
        // nome (contratos App-*/ArcaPage-* do QA/prepare-dist);
        // os vendors também (snapshot do orçamento desktop
        // nomeia three-vendor). Colisão de hash: o Rollup acusa
        // na build em vez de sobrescrever em silêncio.
        chunkFileNames: (chunk) =>
          ["App", "ArcaPage", "three-vendor", "r3f-vendor"].includes(chunk.name)
            ? "assets/[name]-[hash:6].js"
            : "assets/[hash:6].js",
        assetFileNames: "assets/[name]-[hash:6][extname]",
        // Vendor 3D fora do chunk da cena (cobrança QA rodada 6: maior
        // chunk 1.266.260 B > teto 1.050.000). Three/R3F mudam só com
        // upgrade de dependência: chunk próprio, cacheável na web e
        // arquivo local na Steam. Não reduz o JS total — só o maior
        // chunk e o custo de parse/cache por rota. Agente 1: three e
        // R3F em chunks separados (R3F importa three, nunca o
        // contrário — sem ciclo): maior chunk 727.235 → ~560.000 B,
        // abaixo da meta Steam de 600.000 B, total inalterado.
        manualChunks(id) {
          if (id.includes("node_modules/three/")) return "three-vendor"
          if (
            id.includes("node_modules/@react-three/")
            || id.includes("node_modules/its-fine/")
            || id.includes("node_modules/suspend-react/")
            || id.includes("node_modules/zustand/")
          ) {
            return "r3f-vendor"
          }
          return undefined
        },
      },
    },
  },
  test: {
    // desktop/tests são node:test (lane 7, rodam via `cd desktop && npm test`);
    // sem o exclude, o vitest raiz coleta os *.test.cjs e quebra a suíte.
    exclude: [...configDefaults.exclude, "desktop/**"],
    // Os testes lean-* transformam o three.core inteiro p/ provar
    // equivalência bit a bit: segundos cada um, e sob carga paralela
    // (outras frentes buildando/testando na mesma VM) 4 deles
    // estouraram o timeout padrão de 5 s sem nenhuma falha real
    // (2026-12-16). 30 s cobre a transformação com folga e ainda
    // reprova teste travado de verdade.
    testTimeout: 30_000,
  },
})
