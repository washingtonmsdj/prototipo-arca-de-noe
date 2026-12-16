"use strict"

// Proposta de enquadramento da tela de título (rodada 15, frente Steam).
//
// Problema provado: a captura real do título
// (desktop/press-kit/screenshots/01-titulo.png, 1920x1080) mostra menu
// sobre campo e mata — a arca não aparece atrás do título. A câmera do
// gameplay nasce no spawn da rampa (posição [-55, 9, 26], alvo
// [-55, 6.1, 18], fov 55), colada na porta: projetando a caixa da arca
// (135 x 22,5 x 13,5 m centrada na origem, porta/rampa em x=-55, z>11)
// ela estoura a tela (x de -0,24 a 7,78 em fração de tela) e o que sobra
// visível é o entorno, não o casco.
//
// Proposta para a integração (frentes cena/UI): enquanto o título está
// aberto, câmera própria de título — três quartos a partir do sudoeste,
// vendo a lateral sul inteira, a porta/rampa e a extremidade oeste — e
// transição suave para a câmera de gameplay ao entrar na partida. O menu
// ocupa a faixa esquerda (~21% de largura nos botões, título até ~27%);
// a arca fica nos dois terços direitos, com a porta fora de trás do menu.
//
// Números conferidos por projeção da caixa envolvente (ver teste):
//   16:9  arca x 0,27–0,85 · y 0,33–0,65 · porta x 0,42–0,57
//   16:10 arca x 0,25–0,89 (Steam Deck 1280x800)
//   21:9  arca x 0,33–0,77
// (y em fração de tela a partir da base; casco no terço central, céu
// acima para o título respirar e canteiro abaixo.)
//
// Isto é proposta com matemática, não prova visual: confirmar no PC do
// dono (GPU real) o que entra de canteiro/aldeia no quadro, o gradiente
// de leitura do menu sobre o casco e a transição título -> spawn.

const ARK_BOUNDS = Object.freeze({
  // Metros, centrada na origem (environment-config: 135 x 22,5 x 13,5).
  min: Object.freeze([-67.5, 0, -11.25]),
  max: Object.freeze([67.5, 13.5, 11.25]),
  door: Object.freeze([-55, 4.5, 11.25]),
  rampFoot: Object.freeze([-55, 0, 40]),
})

const TITLE_CAMERA = Object.freeze({
  position: Object.freeze([-110, 32, 95]),
  target: Object.freeze([-32, 6, 0]),
  fov: 42,
  near: 0.5,
  far: 1500,
  // Deriva lenta opcional enquanto o título está aberto (parallax sutil);
  // desligar com "reduzir movimento" da acessibilidade.
  drift: Object.freeze({ amplitudeMeters: 3, periodSeconds: 40, axis: "x" }),
  transition: Object.freeze({
    to: "camera-de-gameplay-no-spawn",
    seconds: 2.5,
    easing: "ease-in-out",
    note: "interpolar posição/alvo/fov (42 -> 55); pular com qualquer tecla de confirmar",
  }),
})

// Fração esquerda da tela reservada ao menu na captura atual.
const MENU_SAFE_LEFT = 0.24

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}
function normalize(v) {
  const n = Math.hypot(v[0], v[1], v[2])
  return [v[0] / n, v[1] / n, v[2] / n]
}
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

// Projeta um ponto do mundo para fração de tela (x: 0 esquerda,
// y: 0 base). Retorna null atrás da câmera.
function project(point, camera, aspect) {
  const forward = normalize(sub(camera.target, camera.position))
  const right = normalize(cross(forward, [0, 1, 0]))
  const up = cross(right, forward)
  const d = sub(point, camera.position)
  const cz = dot(d, forward)
  if (cz <= 0) return null
  const tanHalf = Math.tan((camera.fov * Math.PI) / 360)
  return {
    x: dot(d, right) / cz / (tanHalf * aspect) / 2 + 0.5,
    y: dot(d, up) / cz / tanHalf / 2 + 0.5,
  }
}

function arkScreenBounds(aspect, camera = TITLE_CAMERA) {
  const corners = []
  for (const x of [ARK_BOUNDS.min[0], ARK_BOUNDS.max[0]]) {
    for (const y of [ARK_BOUNDS.min[1], ARK_BOUNDS.max[1]]) {
      for (const z of [ARK_BOUNDS.min[2], ARK_BOUNDS.max[2]]) {
        corners.push(project([x, y, z], camera, aspect))
      }
    }
  }
  if (corners.some((p) => p === null)) return null
  return {
    minX: Math.min(...corners.map((p) => p.x)),
    maxX: Math.max(...corners.map((p) => p.x)),
    minY: Math.min(...corners.map((p) => p.y)),
    maxY: Math.max(...corners.map((p) => p.y)),
    door: project(ARK_BOUNDS.door, camera, aspect),
    rampFoot: project(ARK_BOUNDS.rampFoot, camera, aspect),
  }
}

// Critérios do enquadramento, para a integração conferir sem chute:
// arca inteira dentro da tela, porta fora da faixa do menu, casco no
// terço vertical central (nem colado no topo nem afundado).
function titleFramingCheck(aspect) {
  const b = arkScreenBounds(aspect)
  if (!b) return { ok: false, reason: "arca atrás da câmera", bounds: null }
  const checks = {
    arkInsideScreen: b.minX >= 0.02 && b.maxX <= 0.98,
    doorClearOfMenu: b.door.x > MENU_SAFE_LEFT + 0.1 && b.door.x < 0.75,
    hullVerticallyCentered: b.minY >= 0.2 && b.maxY <= 0.8,
    arkDominant: b.maxX - b.minX >= 0.4,
  }
  return { ok: Object.values(checks).every(Boolean), checks, bounds: b }
}

module.exports = {
  ARK_BOUNDS,
  TITLE_CAMERA,
  MENU_SAFE_LEFT,
  project,
  arkScreenBounds,
  titleFramingCheck,
}
