import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  SCENE_CATALOGUE, SCENE_CONTEXT_LOST_MESSAGE,
  canvasFrameloopForConfigure,
  nextCanvasSize, nextSceneContextState, sceneEventsDefault,
  sceneGlDefaults,
} from "./scene-canvas"

/**
 * O Canvas enxuto só registra no R3F as classes do three que a cena
 * usa como elemento JSX (para o resto ser tree-shaken). Este teste
 * varre src/** atrás de elementos intrínsecos do R3F e exige que
 * cada um esteja no catálogo — elemento novo sem entrar no catálogo
 * quebra aqui, não em runtime na tela do jogador.
 */

// Elementos DOM/SVG comuns e built-ins do R3F que não são classe three.
const NOT_THREE = new Set([
  "a", "article", "aside", "audio", "b", "blockquote", "br", "button",
  "canvas", "circle", "code", "dd", "details", "div", "dl", "dt", "em",
  "fieldset", "figcaption", "figure", "footer", "form", "g", "h1", "h2",
  "h3", "h4", "h5", "h6", "header", "hr", "i", "iframe", "img", "input",
  "label", "legend", "li", "line", "main", "nav", "ol", "option", "p",
  "path", "pre", "primitive", "progress", "rect", "section", "select",
  "small", "span", "strong", "summary", "svg", "table", "tbody", "td",
  "textarea", "th", "thead", "title", "tr", "ul", "video", "kbd",
  // Genéricos TS e GLSL que o regex confunde com elemento JSX.
  "common", "number", "readonly", "string", "typeof", "unknown",
])

// Comentário não é elemento: linha de comentário mencionando
// `<camelCase>` (lane UI) já quebrou a varredura como se fosse tag
// R3F fora do catálogo. Só linhas inteiras de comentário saem —
// código na mesma linha continua varrido.
function withoutCommentLines(source: string): string {
  return source
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n")
}

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return tsxFiles(path)
    return name.endsWith(".tsx") && !name.includes(".test.") ? [path] : []
  })
}

describe("scene-canvas catalogue", () => {
  it("covers every R3F intrinsic element used in src/**", () => {
    const catalogue = new Set(
      Object.keys(SCENE_CATALOGUE).map(
        (name) => name.charAt(0).toLowerCase() + name.slice(1),
      ),
    )
    const missing = new Map<string, string>()
    for (const file of tsxFiles(join(process.cwd(), "src"))) {
      const source = withoutCommentLines(readFileSync(file, "utf8"))
      for (const match of source.matchAll(/<([a-z][a-zA-Z0-9]*)(?=[\s/>])/g)) {
        const tag = match[1]
        if (!NOT_THREE.has(tag) && !catalogue.has(tag)) {
          missing.set(tag, file)
        }
      }
    }
    expect([...missing.entries()]).toEqual([])
  })

  it("keeps the catalogue lean (no whole-namespace extend)", () => {
    expect(Object.keys(SCENE_CATALOGUE).length).toBeLessThan(40)
  })

  it("pede GPU dedicada por padrão sem atropelar quem chama", () => {
    // stencil:false: nada na cena usa stencil (grep em src/**) e o
    // buffer DEPTH24_STENCIL8 padrão só gastava memória/banda no Deck.
    // alpha:false: domo do céu opaco cobre a tela; canvas transparente
    // só custava composição com a página a cada quadro.
    expect(sceneGlDefaults(undefined)).toEqual({
      antialias: true, powerPreference: "high-performance", stencil: false, alpha: false,
    })
    expect(sceneGlDefaults({ antialias: false })).toEqual({
      antialias: false, powerPreference: "high-performance", stencil: false, alpha: false,
    })
    expect(sceneGlDefaults({ stencil: true })).toEqual({
      antialias: true, powerPreference: "high-performance", stencil: true, alpha: false,
    })
    const ready = { domElement: {} } as never
    expect(sceneGlDefaults(ready)).toBe(ready)
  })

  it("malhas instanciadas reescritas por frame usam buffer dinâmico", () => {
    // Família, vizinhos, poeira do Noé, chegada dos animais e
    // fumaça da oferta reescrevem instanceMatrix todo frame; sem
    // DynamicDrawUsage o driver trata o buffer como estático e
    // pode realocar por upload. ArcaScene tem duas malhas assim
    // (chegada + fumaça): uma ocorrência só não cobre as duas.
    for (const file of [
      "player-family-avatars.tsx", "player-neighbors.tsx",
      "NoePlayer.tsx", "ArcaScene.tsx",
    ]) {
      const source = readFileSync(
        join(process.cwd(), "src/arca", file), "utf8")
      expect(source, file).toContain("instanceMatrix.setUsage")
      expect(source, file).toContain("DynamicDrawUsage")
    }
    const scene = readFileSync(
      join(process.cwd(), "src/arca", "ArcaScene.tsx"), "utf8")
    expect(scene.match(/instanceMatrix\.setUsage/g)?.length)
      .toBeGreaterThanOrEqual(2)
  })

  it("sem pointer events do R3F por padrão (ninguém usa handler de mesh)", () => {
    // Premissa do desligamento: nenhum .tsx da cena/laboratório
    // pendura onClick/onPointer* em elemento R3F (minúsculo que
    // não é DOM). Handler novo quebra aqui e pede `events`
    // explícito no Canvas, em vez de falhar calado na tela.
    const offenders: string[] = []
    for (const file of tsxFiles(join(process.cwd(), "src"))) {
      const source = withoutCommentLines(readFileSync(file, "utf8"))
      for (const match of source.matchAll(
        /<([a-z][a-zA-Z0-9]*)\b[^>]*\bon(?:Click|Pointer\w*|Wheel|ContextMenu)=/g,
      )) {
        if (!NOT_THREE.has(match[1])) offenders.push(`${file}:${match[1]}`)
      }
    }
    expect(offenders).toEqual([])
    expect(sceneEventsDefault(undefined)).toBeUndefined()
    const custom = (() => ({})) as never
    expect(sceneEventsDefault(custom)).toBe(custom)
  })

  it("contexto WebGL perdido avisa e some sozinho ao restaurar", () => {
    expect(nextSceneContextState("ok", "lost")).toBe("lost")
    expect(nextSceneContextState("lost", "lost")).toBe("lost")
    expect(nextSceneContextState("lost", "restored")).toBe("ok")
    // Restaurar sem ter perdido não inventa transição.
    expect(nextSceneContextState("ok", "restored")).toBe("ok")
    expect(SCENE_CONTEXT_LOST_MESSAGE).toContain("placa de vídeo")
  })

  it("container que só muda de lugar atualiza a origem do ponteiro", () => {
    const prev = { width: 800, height: 600, top: 0, left: 0 }
    // Nada mudou: mesmo objeto, sem re-render.
    expect(nextCanvasSize(prev, { ...prev })).toBe(prev)
    // Mesmo tamanho, origem nova (rolagem/layout): retângulo novo.
    expect(nextCanvasSize(prev, { ...prev, top: 40 }))
      .toEqual({ width: 800, height: 600, top: 40, left: 0 })
    expect(nextCanvasSize(prev, { ...prev, left: 12 }))
      .toEqual({ width: 800, height: 600, top: 0, left: 12 })
    expect(nextCanvasSize(prev, { ...prev, width: 801 }))
      .toEqual({ width: 801, height: 600, top: 0, left: 0 })
  })

  it("re-render da página não desfaz o frameloop que a cena ligou", () => {
    // O configure do R3F trata frameloop ausente como "always" e o
    // efeito do Canvas roda a cada render: sem guarda, qualquer
    // re-render da página pausada (tecla na busca do códice, slider
    // de câmera) religava o loop a 60 fps atrás do painel e a cena
    // tinha de voltar p/ demand — dois setFrameloop, relógio zerado
    // nas duas viradas, por render. Mesma régua do DPR: a prop só
    // entra no configure quando muda; sem mudança, o configure
    // recebe o valor vigente da store e não vira nada.
    // Estreia: prop ausente, sem vigente — default do R3F.
    expect(canvasFrameloopForConfigure(undefined, null, undefined))
      .toBeUndefined()
    // Cena pausou (demand vigente), prop segue ausente: preserva.
    expect(canvasFrameloopForConfigure(undefined, undefined, "demand"))
      .toBe("demand")
    // Jogando (always vigente), idem — sem virada à toa.
    expect(canvasFrameloopForConfigure(undefined, undefined, "always"))
      .toBe("always")
    // Prop declarada e igual à aplicada: vigente manda (cena pode
    // ter pausado por cima da declaração inicial).
    expect(canvasFrameloopForConfigure("always", "always", "demand"))
      .toBe("demand")
    // Prop mudou: declaração nova entra, mesmo contra o vigente.
    expect(canvasFrameloopForConfigure("never", undefined, "demand"))
      .toBe("never")
    expect(canvasFrameloopForConfigure(undefined, "never", "never"))
      .toBeUndefined()
    // Fiação: o Canvas guarda a prop aplicada, captura a store do
    // render p/ ler o vigente e passa o helper ao configure —
    // sem isso o helper é código morto e o flip volta.
    const source = readFileSync(
      join(process.cwd(), "src/arca", "scene-canvas.tsx"), "utf8")
    expect(source).toContain("appliedFrameloopRef")
    expect(source).toContain("storeRef.current = root.render(")
    expect(source).toContain(
      "const configureFrameloop = canvasFrameloopForConfigure(")
    expect(source).toContain("frameloop: configureFrameloop,")
  })
})
