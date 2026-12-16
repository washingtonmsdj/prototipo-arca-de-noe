import { clamp, wrapAngle } from "./player-math"
/**
 * Deslocamento curto por waypoints declarados (rodada 6, frente 2).
 *
 * Para vizinhos e ajudantes irem e voltarem entre pontos conhecidos —
 * buscar água, voltar para casa ao entardecer, ir ao estoque ou ao
 * módulo — sem virar sistema de multidão nem pathfinding: quem chama
 * declara os pontos (a cena conhece o canteiro), e este utilitário só
 * anda entre eles com velocidade crível, virada suave e pausa no
 * destino (encher o pote, descarregar, conversar na porta).
 *
 * Núcleo puro, sem Three.js e sem alocação por frame: o estado é um
 * objeto mutável criado uma vez e avançado com stepMover(state, dt).
 * Desde a rodada 7 os componentes de personagem aceitam o mover por
 * prop (`mover` em FamilyHelperVisual/NeighborVisual): eles mesmos
 * avançam o estado no useFrame (respeitando `paused`) e leem
 * position/yaw/speed/distanceTravelled ao vivo — passada derivada da
 * distância, sincronizada ao chão. Quem passa um mover a um
 * componente NÃO deve avançá-lo também pelo hook de
 * player-movement.tsx (passo dobrado); o hook fica para movers sem
 * avatar (carroça, câmera de visita etc.).
 *
 * Exclusões simples: retângulos no plano XZ que o trajeto de passagem
 * não atravessa (casco e rampa por padrão). Se um segmento cruza um
 * retângulo com os dois extremos fora, buildRoute insere o desvio pelo
 * lado mais curto. Destino declarado DENTRO de uma exclusão é
 * intencional (estoque junto ao casco, base da rampa) e não é desviado:
 * exclusão é para trânsito, não para chegada.
 */

export type Vec3 = readonly [number, number, number]
export type AgeBand = "jovem" | "adulto" | "idoso"
export type LoadBand = "sem-carga" | "leve" | "pesada"
export type RouteMode = "uma-vez" | "pingpong" | "circuito"

export interface Waypoint {
  position: Vec3
  /** Pausa ao chegar (s): encher pote, descarregar, bater na porta. */
  dwell?: number
}

export interface ExclusionRect {
  label: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

/**
 * Casco (135 × 22,5 m centrado na origem, margem de ombro) e corredor
 * da rampa/porta (x ≈ -55, z > 11): figurante de passagem não atravessa
 * nem sobe a rampa sem ser chamado.
 */
export const ARK_EXCLUSIONS: readonly ExclusionRect[] = [
  { label: "casco", minX: -69, maxX: 69, minZ: -13, maxZ: 13 },
  { label: "rampa", minX: -62, maxX: -48, minZ: 11, maxZ: 34 },
]

const BASE_SPEED: Record<AgeBand, number> = {
  jovem: 1.5, adulto: 1.35, idoso: 1.05,
}
const LOAD_FACTOR: Record<LoadBand, number> = {
  "sem-carga": 1, leve: .92, pesada: .78,
}
const TURN_RATE: Record<AgeBand, number> = {
  jovem: 2.6, adulto: 2.2, idoso: 1.6,
}

/** Velocidade de cruzeiro crível (m/s) por idade e carga. */
export function cruiseSpeed(age: AgeBand = "adulto", load: LoadBand = "sem-carga"): number {
  return BASE_SPEED[age] * LOAD_FACTOR[load]
}

const distXZ = (a: Vec3, b: Vec3) => Math.hypot(b[0] - a[0], b[2] - a[2])

function insideRect(p: Vec3, r: ExclusionRect, margin = 0): boolean {
  return p[0] > r.minX - margin && p[0] < r.maxX + margin
    && p[2] > r.minZ - margin && p[2] < r.maxZ + margin
}

/** Segmento XZ cruza o interior do retângulo? (método das lajes) */
function segmentCrossesRect(a: Vec3, b: Vec3, r: ExclusionRect, margin: number): boolean {
  const minX = r.minX - margin, maxX = r.maxX + margin
  const minZ = r.minZ - margin, maxZ = r.maxZ + margin
  const dx = b[0] - a[0], dz = b[2] - a[2]
  let t0 = 0, t1 = 1
  for (const [p, d, lo, hi] of [[a[0], dx, minX, maxX], [a[2], dz, minZ, maxZ]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p <= lo || p >= hi) return false
    } else {
      let ta = (lo - p) / d, tb = (hi - p) / d
      if (ta > tb) [ta, tb] = [tb, ta]
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb)
      if (t0 >= t1) return false
    }
  }
  return true
}

/**
 * Insere desvios onde o trajeto de passagem cruza uma exclusão.
 * Cada desvio contorna um lado do retângulo (dois cantos com margem);
 * vale o lado de menor caminho total. Roda uma vez na criação da rota,
 * nunca por frame.
 */
export function buildRoute(
  waypoints: readonly Waypoint[],
  exclusions: readonly ExclusionRect[] = ARK_EXCLUSIONS,
  margin = 1.4,
): Waypoint[] {
  const route: Waypoint[] = waypoints.map((w) => ({ ...w }))
  for (const rect of exclusions) {
    for (let i = 0; i + 1 < route.length; i++) {
      const a = route[i].position, b = route[i + 1].position
      if (insideRect(a, rect) || insideRect(b, rect)) continue // chegada intencional
      if (!segmentCrossesRect(a, b, rect, margin)) continue
      const y = (a[1] + b[1]) / 2
      const sides: Vec3[][] = [
        [[rect.minX - margin, y, rect.minZ - margin], [rect.maxX + margin, y, rect.minZ - margin]],
        [[rect.minX - margin, y, rect.maxZ + margin], [rect.maxX + margin, y, rect.maxZ + margin]],
        [[rect.minX - margin, y, rect.minZ - margin], [rect.minX - margin, y, rect.maxZ + margin]],
        [[rect.maxX + margin, y, rect.minZ - margin], [rect.maxX + margin, y, rect.maxZ + margin]],
      ]
      let best: Vec3[] | null = null
      let bestLength = Infinity
      for (const corners of sides) {
        for (const ordered of [corners, [corners[1], corners[0]]]) {
          const length = distXZ(a, ordered[0]) + distXZ(ordered[0], ordered[1]) + distXZ(ordered[1], b)
          if (length < bestLength) { bestLength = length; best = ordered }
        }
      }
      if (best) {
        route.splice(i + 1, 0, ...best.map((position) => ({ position })))
        i += best.length
      }
    }
  }
  return route
}

export interface MoverConfig {
  /** Pontos declarados; o primeiro é o ponto de partida. */
  waypoints: readonly Waypoint[]
  age?: AgeBand
  /** Carga padrão; legLoads sobrescreve por trecho. */
  load?: LoadBand
  /**
   * Carga do trecho que TERMINA no waypoint de mesmo índice
   * (buscar água: ida sem-carga, volta pesada). Índices sem valor
   * usam `load`.
   */
  legLoads?: readonly (LoadBand | undefined)[]
  mode?: RouteMode
  exclusions?: readonly ExclusionRect[]
  /** Yaw inicial (rad); padrão: direção do primeiro trecho. */
  yaw?: number
}

export interface MoverState {
  /** Posição atual mutável [x, y, z] — leia, não substitua. */
  position: [number, number, number]
  yaw: number
  /** Velocidade real atual (m/s), p/ sincronizar a passada. */
  speed: number
  moving: boolean
  /** Chegou a um waypoint neste frame (evento de um frame). */
  arrived: boolean
  /** Índice do waypoint alvo atual. */
  targetIndex: number
  /** Distância total percorrida (m), p/ fase da passada. */
  distanceTravelled: number
  done: boolean
  // Internos (não mexer de fora):
  route: Waypoint[]
  legLoads: readonly (LoadBand | undefined)[]
  age: AgeBand
  load: LoadBand
  mode: RouteMode
  direction: 1 | -1
  dwellLeft: number
}

export function createMover(config: MoverConfig): MoverState {
  const route = buildRoute(config.waypoints, config.exclusions)
  const start = route[0]?.position ?? [0, 0, 0]
  const next = route[1]?.position
  return {
    position: [start[0], start[1], start[2]],
    yaw: config.yaw ?? (next ? Math.atan2(next[0] - start[0], next[2] - start[2]) : 0),
    speed: 0,
    moving: false,
    arrived: false,
    targetIndex: route.length > 1 ? 1 : 0,
    distanceTravelled: 0,
    done: route.length < 2,
    route,
    legLoads: config.legLoads ?? [],
    age: config.age ?? "adulto",
    load: config.load ?? "sem-carga",
    mode: config.mode ?? "pingpong",
    direction: 1,
    dwellLeft: 0,
  }
}

function advanceTarget(state: MoverState): void {
  const last = state.route.length - 1
  if (state.mode === "circuito") {
    state.targetIndex = (state.targetIndex + 1) % state.route.length
    return
  }
  if (state.mode === "uma-vez") {
    if (state.targetIndex >= last) { state.done = true; return }
    state.targetIndex++
    return
  }
  // pingpong
  if (state.targetIndex >= last) state.direction = -1
  else if (state.targetIndex <= 0) state.direction = 1
  state.targetIndex += state.direction
}

/**
 * Avança o deslocamento em dt segundos. Acelera/freia com suavidade,
 * desacelera chegando ao destino ou a uma curva fechada, vira com taxa
 * limitada por idade e pausa o dwell declarado em cada ponto.
 */
export function stepMover(state: MoverState, dt: number): MoverState {
  state.arrived = false
  if (state.done || dt <= 0) { state.moving = false; state.speed = 0; return state }
  const step = Math.min(dt, .1)

  if (state.dwellLeft > 0) {
    state.dwellLeft -= step
    state.speed = Math.max(0, state.speed - 1.8 * step)
    state.moving = false
    if (state.dwellLeft <= 0 && !state.done) advanceTarget(state)
    return state
  }

  const target = state.route[state.targetIndex]
  const dx = target.position[0] - state.position[0]
  const dy = target.position[1] - state.position[1]
  const dz = target.position[2] - state.position[2]
  const dist = Math.hypot(dx, dz)

  if (dist < .05) {
    state.position[0] = target.position[0]
    state.position[1] = target.position[1]
    state.position[2] = target.position[2]
    state.arrived = true
    state.speed = 0
    state.moving = false
    state.dwellLeft = target.dwell ?? 0
    if (state.dwellLeft <= 0) advanceTarget(state)
    return state
  }

  // Velocidade desejada: cruzeiro por idade/carga do trecho, freando
  // perto de destino com pausa ou do fim da rota.
  const load = state.legLoads[state.targetIndex] ?? state.load
  let desired = cruiseSpeed(state.age, load)
  const isFinal = state.mode === "uma-vez" && state.targetIndex === state.route.length - 1
  if (isFinal || (target.dwell ?? 0) > 0) {
    desired *= clamp(dist / 2.2, .28, 1)
  }
  const accel = desired > state.speed ? 1.1 : 1.8
  state.speed += clamp(desired - state.speed, -accel * step, accel * step)

  // Virada suave em direção ao alvo; anda menos enquanto está de costas.
  const heading = Math.atan2(dx, dz)
  const turn = clamp(wrapAngle(heading - state.yaw),
    -TURN_RATE[state.age] * step, TURN_RATE[state.age] * step)
  state.yaw = wrapAngle(state.yaw + turn)
  const alignment = clamp(Math.cos(wrapAngle(heading - state.yaw)), .15, 1)

  const travel = Math.min(dist, state.speed * alignment * step)
  state.position[0] += (dx / dist) * travel
  state.position[2] += (dz / dist) * travel
  state.position[1] += dy * (travel / dist)
  state.distanceTravelled += travel
  state.moving = travel > 0
  return state
}

/** Comprimento total da rota já com desvios (m). */
export function routeLength(route: readonly Waypoint[]): number {
  let total = 0
  for (let i = 0; i + 1 < route.length; i++) {
    total += distXZ(route[i].position, route[i + 1].position)
  }
  return total
}

export type ErrandKind = "buscar-agua" | "voltar-casa" | "estoque" | "modulo"

/** Pausa padrão no destino de cada tarefa (s). */
export const ERRAND_DWELL: Record<ErrandKind, number> = {
  "buscar-agua": 7, // encher o pote
  "voltar-casa": 0, // chega e fica (mode uma-vez)
  estoque: 4, // descarregar/pegar
  modulo: 5, // entregar e ajeitar
}

/**
 * Monta a configuração de uma tarefa curta ida-e-volta com a carga
 * certa em cada trecho: água volta pesada, estoque/módulo vai pesado
 * e volta leve/sem, casa é só ida ao entardecer.
 */
export function errandConfig(options: {
  kind: ErrandKind
  from: Vec3
  to: Vec3
  via?: readonly Vec3[]
  age?: AgeBand
  dwell?: number
}): MoverConfig {
  const { kind, from, to, via = [], age } = options
  const dwell = options.dwell ?? ERRAND_DWELL[kind]
  const waypoints: Waypoint[] = [
    { position: from },
    ...via.map((position) => ({ position })),
    { position: to, dwell },
  ]
  const legLoads: (LoadBand | undefined)[] = []
  // Todos os trechos de ida (índices 1..fim); a volta usa o padrão.
  for (let i = 1; i < waypoints.length; i++) {
    if (kind === "buscar-agua") legLoads[i] = "sem-carga"
    if (kind === "estoque" || kind === "modulo") legLoads[i] = "pesada"
  }
  return {
    waypoints,
    age,
    // Trechos de volta (pingpong) usam a carga padrão:
    load: kind === "buscar-agua" ? "pesada" : kind === "estoque" ? "leve" : "sem-carga",
    legLoads,
    mode: kind === "voltar-casa" ? "uma-vez" : "pingpong",
  }
}

/**
 * Avança vários movers de uma vez. Pausado não toca em nada: posição,
 * velocidade e distância ficam congeladas, e como a fase da passada é
 * derivada da distância (abaixo), o corpo congela junto — sem patinar
 * nem completar o passo durante a pausa.
 */
export function stepMovers(
  states: readonly MoverState[], dt: number, paused = false,
): void {
  if (paused) return
  for (let i = 0; i < states.length; i++) stepMover(states[i], dt)
}

/**
 * --- Passada sincronizada ao chão (rodada 7) ---
 *
 * A fase do ciclo de andar NÃO é integrada por tempo: ela é derivada
 * da distância que o mover realmente percorreu. Assim o pé plantado
 * anda para trás exatamente na velocidade do corpo (sem patinar),
 * acelerar/frear/virar/dwell/pausa refletem na passada sem nenhum
 * estado extra, e dois figurantes com a mesma distância têm a mesma
 * fase (o offset por pessoa dessincroniza).
 */

/** Fração do ciclo com o pé plantado (apoio), igual ao gait do laboratório. */
export const GAIT_STANCE_FRACTION = .6

/**
 * Distância de um ciclo completo de passada (m) para um alcance de pé
 * `reach` (meia passada): no apoio o pé recua 2×reach em relação ao
 * corpo enquanto o corpo avança a fração de apoio do ciclo.
 */
export function strideLength(reach: number): number {
  return 2 * reach / GAIT_STANCE_FRACTION
}

/** Fase do ciclo 0..1 a partir da distância percorrida (+ offset pessoal). */
export function gaitPhase(
  distanceTravelled: number, cycleLength: number, offset = 0,
): number {
  const p = distanceTravelled / Math.max(.05, cycleLength) + offset
  return p - Math.floor(p)
}

/** Quanto do andar entra na postura (0 parado, 1 andando cheio). */
export function gaitBlend(speed: number): number {
  return clamp(speed / 1.1, 0, 1)
}

export interface FootCycle {
  /** Z do tornozelo em relação ao quadril (m, +frente). */
  z: number
  /** Altura do tornozelo (m). */
  y: number
  planted: boolean
}

/**
 * Alvo do pé num ciclo de passada, escrito em `out` (zero alocação).
 * Mesma matemática do walkFoot do laboratório: no apoio o pé recua
 * linearmente na velocidade do chão; no balanço avança com easing e
 * tangente casada nas pontas, levantando no meio.
 */
export function footCycle(
  phase: number, right: boolean, reach: number, lift: number, out: FootCycle,
): FootCycle {
  const stance = GAIT_STANCE_FRACTION
  let p = phase + (right ? .5 : 0)
  p -= Math.floor(p)
  if (p < stance) {
    out.z = reach * (1 - 2 * p / stance)
    out.y = 0
    out.planted = true
    return out
  }
  const u = (p - stance) / (1 - stance)
  const eased = u * u * (3 - 2 * u)
  const tangent = 2 * reach / stance * (1 - stance)
  out.z = reach * (2 * eased - 1) - tangent * u * (1 - u) * (1 - 2 * u)
  const s = Math.sin(u * Math.PI)
  out.y = lift * s * s
  out.planted = false
  return out
}

export interface LegSolutionOut {
  kneeY: number
  kneeZ: number
  footY: number
  footZ: number
}

/**
 * IK de duas juntas no plano YZ (joelho para a frente), escrito em
 * `out` — versão sem alocação do solveTwoBoneLeg para o loop de
 * frame dos personagens instanciados.
 */
export function solveLegInto(
  hipY: number, hipZ: number, footY: number, footZ: number,
  upper: number, lower: number, out: LegSolutionOut,
): LegSolutionOut {
  const dy = footY - hipY
  const dz = footZ - hipZ
  const raw = Math.hypot(dy, dz)
  const minReach = Math.abs(upper - lower) + 1e-4
  const maxReach = upper + lower - 1e-4
  const distance = clamp(raw, minReach, maxReach)
  const ny = raw > 1e-6 ? dy / raw : -1
  const nz = raw > 1e-6 ? dz / raw : 0
  out.footY = hipY + ny * distance
  out.footZ = hipZ + nz * distance
  const a = (upper * upper - lower * lower + distance * distance) / (2 * distance)
  const h = Math.sqrt(Math.max(0, upper * upper - a * a))
  const baseY = hipY + ny * a
  const baseZ = hipZ + nz * a
  // Joelho para a frente: candidato de maior Z.
  const az = baseZ + ny * h
  const bz = baseZ - ny * h
  if (az >= bz) { out.kneeY = baseY - nz * h; out.kneeZ = az }
  else { out.kneeY = baseY + nz * h; out.kneeZ = bz }
  return out
}

/**
 * Orçamento do utilitário: zero draw calls (quem desenha é o
 * componente do personagem), estado fixo por figurante e custo por
 * frame de algumas dezenas de operações — 20 figurantes andando é
 * ruído perto de um único draw call da arca.
 */
export function movementBudget(count: number) {
  return {
    movers: count,
    drawCalls: 0,
    approxStateBytes: count * 15 * 8,
    approxOpsPerFrame: count * 60,
  }
}

/**
 * Candidatos de passo do jogador p/ deslizar ao longo da parede
 * (Agente 1): passo cheio primeiro; se a colisão barrar, a
 * componente maior do eixo, depois a menor — encostar em diagonal
 * numa parede não trava mais o Noé, ele escorrega pela tangente.
 * Escreve em `out` (3 pares dx/dz) e devolve quantos valem, sem
 * alocação por frame. Componente ~0 não vira candidato.
 */
export function slideStepCandidates(
  moveX: number, moveZ: number, step: number,
  out: [number, number, number, number, number, number],
): number {
  const dx = moveX * step
  const dz = moveZ * step
  out[0] = dx; out[1] = dz
  let count = 1
  const majorX = Math.abs(dx) >= Math.abs(dz)
  // Eixo puro igual ao passo cheio (andar reto) não repete o raio.
  if (majorX ? Math.abs(dz) >= 1e-6 : Math.abs(dx) >= 1e-6) {
    out[count * 2] = majorX ? dx : 0
    out[count * 2 + 1] = majorX ? 0 : dz
    count++
  }
  if (majorX ? Math.abs(dx) >= 1e-6 && Math.abs(dz) >= 1e-6
    : Math.abs(dz) >= 1e-6 && Math.abs(dx) >= 1e-6) {
    out[count * 2] = majorX ? 0 : dx
    out[count * 2 + 1] = majorX ? dz : 0
    count++
  }
  return count
}

/**
 * Velocidade do jogador com freio de verdade (Agente 1): antes a
 * velocidade decaía suave, mas a posição só andava com tecla
 * segurada — soltar a tecla parava o corpo num frame enquanto a
 * animação ainda lia velocidade. Agora a última direção fica
 * guardada e o passo continua enquanto a velocidade freia
 * (taxa 12/s sem entrada: ~0,5 m p/ parar correndo, ~0,25 m
 * andando), com colisão/deslize valendo igual no freio. Pausa
 * zera na hora: retomar do menu nunca desliza sozinho.
 * `inputX/inputZ` já normalizados; magnitude 0 = sem entrada.
 * Devolve se há passo a aplicar neste frame. Sem alocação.
 */
export interface PlayerVelocityState {
  velocity: number
  dirX: number
  dirZ: number
}

export function stepPlayerVelocity(
  state: PlayerVelocityState,
  inputX: number, inputZ: number, magnitude: number,
  targetSpeed: number, dt: number, paused: boolean,
  airborne = false,
): boolean {
  if (paused || dt <= 0) {
    if (paused) state.velocity = 0
    return false
  }
  if (airborne) {
    // No ar não há chão p/ frear nem virar (Agente 1): antes soltar
    // a tecla no meio da queda freava a 12/s e trocar de direção
    // teleportava o embalo p/ o novo rumo em um frame. Agora o
    // embalo se conserva (arrasto leve de 0,15/s sem entrada) e a
    // entrada só curva a trajetória devagar (taxa 2,5/s na direção,
    // 1,5/s na velocidade) — dá p/ corrigir o pouso, não p/ voar.
    if (magnitude > 0) {
      const blend = 1 - Math.exp(-dt * 2.5)
      const x = state.dirX + (inputX - state.dirX) * blend
      const z = state.dirZ + (inputZ - state.dirZ) * blend
      const len = Math.hypot(x, z)
      if (len > .2) { state.dirX = x / len; state.dirZ = z / len }
      state.velocity += (targetSpeed - state.velocity) * (1 - Math.exp(-dt * 1.5))
    } else {
      state.velocity *= Math.exp(-dt * .15)
    }
  } else if (magnitude > 0) {
    state.dirX = inputX
    state.dirZ = inputZ
    state.velocity += (targetSpeed - state.velocity) * (1 - Math.exp(-dt * 8))
  } else {
    state.velocity *= Math.exp(-dt * 12)
    if (state.velocity < .01) state.velocity = 0
  }
  return state.velocity > 0 && (state.dirX !== 0 || state.dirZ !== 0)
}

/**
 * Queda do jogador com gravidade (Agente 1): antes sair da borda
 * (rampa, pavimento, patamar) afundava a 9,8 m/s constantes desde o
 * primeiro frame — sem aceleração e sem pouso, o corpo descia como
 * elevador e colava no chão sem nenhum sinal. Agora rampa segue
 * colada no chão como sempre e degrau pequeno (≤0,4 m p/ baixo, até
 * o teto do raio de chão p/ cima) sobe/desce a no máximo 3,6 m/s em
 * vez de teleportar o corpo inteiro num frame — degrau de 0,3 m
 * assenta em ~5 frames, sem virar queda nem pose de ar; borda de
 * verdade vira queda que acelera do zero (18 m/s², terminal 12 m/s:
 * cair um pavimento de 4,2 m leva ~0,7 s) e o pouso reporta a
 * velocidade de impacto em `landed` só naquele frame (poeira/som
 * leem daí). Pausa congela no ar; sem chão no raio devolve os pés
 * intactos e zera `landed` — quem chama aplica o passo horizontal
 * igual, p/ o jogador andar de volta p/ cima do chão em vez de
 * travar flutuando sobre o vão.
 * Sem alocação: estado mutável reutilizado, devolve o novo Y dos pés.
 */
export interface PlayerFallState {
  fallSpeed: number
  airborne: boolean
  /** Velocidade de impacto (m/s) no frame do pouso; 0 nos demais. */
  landed: number
}

export function stepPlayerFall(
  state: PlayerFallState,
  feetY: number, groundY: number | null, dt: number, paused: boolean,
): number {
  state.landed = 0
  if (paused || dt <= 0 || groundY === null) return feetY
  const restY = groundY + .03
  if (!state.airborne && feetY - restY <= .4) {
    state.fallSpeed = 0
    // Degrau não teleporta: o Y persegue o chão a ≤3,6 m/s (rampa e
    // encosta movem menos que isso por frame e seguem coladas).
    return feetY + clamp(restY - feetY, -3.6 * dt, 3.6 * dt)
  }
  state.airborne = true
  state.fallSpeed = Math.min(12, state.fallSpeed + 18 * dt)
  const y = feetY - state.fallSpeed * dt
  if (y <= restY) {
    state.landed = state.fallSpeed
    state.airborne = false
    state.fallSpeed = 0
    return restY
  }
  return y
}

/**
 * Absorção do pouso no corpo (Agente 1): a queda já levantava
 * poeira, mas o Noé pousava rígido, como boneco colado no chão.
 * O impacto vira impulso numa mola amortecida cujo peso 0..1 o
 * avatar lê como agachamento (quadril desce, joelho dobra, tronco
 * inclina) e que assenta sozinho em ~0,5 s com um fio de overshoot.
 * Queda curta (≤2,5 m/s) não agacha — degrau não é pouso. Pausa
 * congela a mola; sem alocação, estado mutável reutilizado.
 */
export interface LandingAbsorbState {
  /** Peso do agachamento 0..1 lido pelo avatar. */
  crouch: number
  velocity: number
}

export function stepLandingAbsorb(
  state: LandingAbsorbState, landed: number, dt: number, paused: boolean,
): number {
  if (paused || dt <= 0) return state.crouch
  if (landed > 2.5) {
    state.velocity += Math.min(11, (landed - 2.5) * 1.5)
  }
  // Mola semi-implícita (ω≈9,5 rad/s, ζ≈0,63): dt do chamador é
  // capado em 0,05 s, estável sem subpassos.
  state.velocity += (-90 * state.crouch - 12 * state.velocity) * dt
  state.crouch = clamp(state.crouch + state.velocity * dt, 0, 1)
  if (state.crouch === 0 && state.velocity < 0) state.velocity = 0
  return state.crouch
}

/**
 * Peso 0..1 da pose de queda (Agente 1): a queda já tinha gravidade,
 * poeira e absorção, mas no ar o corpo seguia na passada como se
 * estivesse no chão. O peso nasce da velocidade de queda (degrau
 * ≤1,5 m/s não posa; ~6,5 m/s posa cheio), entra suave e sai rápido
 * no pouso p/ a mola de absorção assumir sem brigar. Pausa congela.
 */
export function airbornePoseWeight(
  current: number, airborne: boolean, fallSpeed: number,
  dt: number, paused: boolean,
): number {
  if (paused || dt <= 0) return current
  const target = airborne ? clamp((fallSpeed - 1.5) / 5, 0, 1) : 0
  const rate = target > current ? 10 : 14
  return current + (target - current) * (1 - Math.exp(-dt * rate))
}

/**
 * Sombra de contato do Noé (Agente 1): o disco translúcido morava
 * preso aos pés dentro do grupo do avatar — na queda ele flutuava
 * junto no ar, em vez de ficar no solo marcando onde o corpo vai
 * pousar. Com a altura livre sobre o chão de baixo (`clearance`,
 * do mesmo raio que alimenta a queda), o disco desce p/ o solo,
 * espalha e clareia com a altura (difusão), sem shadow map novo.
 * No chão é exatamente a sombra de sempre (corrida encolhe/clareia);
 * altura inválida/negativa volta ao chão, nunca enterra o disco.
 * Escreve em `out` reutilizável: zero alocação por frame.
 */
export interface ContactShadowPose {
  /** Y local do disco (relativo aos pés). */
  y: number
  scale: number
  opacity: number
}

export function contactShadowPose(
  clearance: number, run: number, out: ContactShadowPose,
): ContactShadowPose {
  const h = Number.isFinite(clearance) ? Math.max(0, clearance) : 0
  const r = clamp(run, 0, 1)
  out.y = .012 - h
  out.scale = (1 - r * .18) * (1 + Math.min(h, 6) * .06)
  out.opacity = (.34 - r * .08) * Math.exp(-h * .35)
  return out
}

/**
 * Embalo que sobra no pouso (Agente 1): a queda já tinha
 * gravidade, pose, poeira e absorção no corpo, mas a velocidade
 * horizontal atravessava o pouso intacta — cair um pavimento
 * correndo e seguir a 6 m/s no frame seguinte, como se o chão
 * não tivesse cobrado nada. Agora o impacto sangra o passo:
 * degrau/queda curta (≤3,5 m/s, o mesmo limiar da poeira) não
 * freia; um pavimento (~8 m/s) deixa ~53% do embalo e o
 * terminal (12 m/s) ~32% — tropeço de um passo, nunca trava,
 * e a aceleração normal devolve a velocidade em ~0,3 s.
 */
export function landingSpeedFactor(landed: number): number {
  return 1 - clamp((landed - 3.5) / 6.5, 0, 1) * .68
}

/**
 * Inclinação cobra passo (Agente 1): o chão colado subia qualquer
 * encosta walkable na velocidade do plano — correr morro acima a
 * 6 m/s igual ao vale, e a rampa lia como esteira. `grade` é
 * subida/distância horizontal no rumo do passo (medido do corpo,
 * suavizado por stepSlopeGrade): até 0,25 (~14°, acima da rampa da
 * porta, ~0,23) nada muda; daí o alvo cai suave até 45% em grade 1
 * (45°) e satura — encosta íngreme sobe devagar, nunca trava nem
 * bloqueia acesso. Descida não acelera (o freio/queda já cuidam) e
 * grade inválido vale plano.
 */
export function slopeSpeedFactor(grade: number): number {
  if (!Number.isFinite(grade) || grade <= .25) return 1
  return 1 - clamp((grade - .25) / .75, 0, 1) * .55
}

/**
 * Grade medido do passo real (Agente 1): dy/distância horizontal do
 * frame, travado em ±1,5 (degrau de um frame não vira grade 8) e
 * suavizado a 6/s p/ o fator não oscilar a cada triângulo do
 * terreno. Sem passo, no ar ou pausado, decai p/ plano — pousar ou
 * retomar nunca herda a encosta anterior.
 */
export function stepSlopeGrade(
  current: number, dy: number, horizontal: number,
  dt: number, grounded: boolean,
): number {
  if (!(dt > 0)) return current
  const target = grounded && horizontal > .002 && Number.isFinite(dy)
    ? clamp(dy / horizontal, -1.5, 1.5)
    : 0
  const next = current + (target - current) * (1 - Math.exp(-dt * 6))
  return Math.abs(next) < .001 ? 0 : next
}
