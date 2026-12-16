import { clamp, clamp01, smooth as smoothstep } from "./player-math"
/**
 * Gestos de trabalho do Noé (rodada 10, frente 2).
 *
 * Núcleo puro e sem Three.js: a cena/núcleo de gameplay informa, por
 * props, a ação atual; este módulo devolve uma pose escalar em
 * coordenadas locais do avatar (metros, origem nos pés, +z à frente)
 * que `player-noe-avatar.tsx` mistura sobre a pose de andar/repouso.
 *
 * Ações do núcleo cobertas: coletar madeira (machado), carregar
 * feixe/pote, trabalhar módulo (martelo + mão que firma a peça),
 * entregar a carga e alimentar (cesto numa mão, outra serve). O
 * cajado some como cajado conforme a tarefa: vira cabo do
 * machado/martelo, o próprio feixe ou a alça do pote; ao alimentar,
 * fica apoiado ao lado enquanto o pomo vira o cesto. Nenhuma peça
 * nova entra na cena — são os mesmos dois meshes de sempre, logo
 * nenhum draw call novo.
 *
 * Sincronia: sem `progress`, a fase do ciclo avança pelo relógio
 * interno (ritmo por ação × intensidade); com `progress` (fase
 * normalizada 0..1 fornecida pelo núcleo), a pose segue o valor
 * exato — cíclica nas ações repetidas, envelope único ao entregar.
 * Tarefas paradas (coletar, trabalhar, entregar, alimentar) perdem
 * peso se o jogador andar: gesto de trabalho não desliza pelo chão.
 * Carregar é compatível com andar/correr e convive com a passada.
 *
 * Zero alocação por frame: estado mutado no lugar, entrada é objeto
 * reutilizável do chamador, nenhuma lista/objeto nasce no passo.
 */

/** Ação de trabalho do Noé, espelho das ações do núcleo (src/game). */
export type NoeWorkAction =
  | "ocioso"
  | "coletar_madeira"
  | "carregar_feixe"
  | "carregar_pote"
  | "trabalhar_modulo"
  | "entregar"
  | "alimentar"

/** Recurso em mãos; decide feixe × pote ao entregar. */
export type NoeWorkResource = "madeira" | "betume" | "alimento" | null

export interface NoeWorkInput {
  action: NoeWorkAction
  resource?: NoeWorkResource
  /**
   * Fase normalizada da ação (0..1) quando o núcleo a fornece.
   * null/ausente = relógio interno do gesto.
   */
  progress?: number | null
  /** Amplitude/ritmo do gesto, 0,25..1,5; padrão 1. */
  intensity?: number
}

/** O que os meshes do cajado/pomo estão representando agora. */
export type NoeWorkPropKind =
  | "cajado" | "machado" | "feixe" | "pote" | "martelo" | "cesto"

/** Destino do cajado: na mão, some (vira ferramenta/carga) ou apoiado. */
export type NoeStaffMode = "mao" | "some" | "apoiado"

export interface NoeWorkState {
  /** Peso total do gesto de trabalho, 0..1 (crossfade entre ações). */
  weight: number
  /** Fase do ciclo atual, 0..1. */
  phase: number
  /** Inclinação do tronco para a tarefa (rad). */
  lean: number
  /** Abaixamento do corpo (m). */
  crouch: number
  /** Cabeça para baixo (rad) e desvio lateral (rad). */
  headPitch: number
  headYaw: number
  leftElbowX: number; leftElbowY: number; leftElbowZ: number
  leftWristX: number; leftWristY: number; leftWristZ: number
  rightElbowX: number; rightElbowY: number; rightElbowZ: number
  rightWristX: number; rightWristY: number; rightWristZ: number
  /** Segmento do mesh do cajado reaproveitado (cabo/feixe/alça/apoio). */
  propAX: number; propAY: number; propAZ: number
  propBX: number; propBY: number; propBZ: number
  /** Escala radial do segmento (feixe é grosso; alça é fina). */
  propRadiusScale: number
  /** Pomo reaproveitado: cabeça da ferramenta, carga ou cesto. */
  knobX: number; knobY: number; knobZ: number
  knobScaleX: number; knobScaleY: number; knobScaleZ: number
  propKind: NoeWorkPropKind
  staffMode: NoeStaffMode
  // Pesos por ação (crossfade) e memória de troca — internos, mas
  // expostos p/ teste e depuração sem alocar nada.
  wColetar: number; wFeixe: number; wPote: number
  wTrabalhar: number; wEntregar: number; wAlimentar: number
  lastAction: NoeWorkAction
  deliverAge: number
}

export function createNoeWorkState(): NoeWorkState {
  return {
    weight: 0, phase: 0, lean: 0, crouch: 0, headPitch: 0, headYaw: 0,
    leftElbowX: .3, leftElbowY: 1.05, leftElbowZ: 0,
    leftWristX: .3, leftWristY: .75, leftWristZ: .04,
    rightElbowX: -.3, rightElbowY: 1.05, rightElbowZ: 0,
    rightWristX: -.3, rightWristY: .75, rightWristZ: .04,
    propAX: -.36, propAY: 0, propAZ: .14,
    propBX: -.3, propBY: 1.58, propBZ: .05,
    propRadiusScale: 1,
    knobX: -.3, knobY: 1.58, knobZ: .05,
    knobScaleX: .045, knobScaleY: .055, knobScaleZ: .045,
    propKind: "cajado", staffMode: "mao",
    wColetar: 0, wFeixe: 0, wPote: 0,
    wTrabalhar: 0, wEntregar: 0, wAlimentar: 0,
    lastAction: "ocioso", deliverAge: 0,
  }
}


/** Ritmo do ciclo interno por ação (Hz), antes da intensidade. */
export function noeWorkCycleHz(action: NoeWorkAction): number {
  switch (action) {
    case "coletar_madeira": return .85
    case "trabalhar_modulo": return 1.15
    case "alimentar": return .7
    case "entregar": return .55
    default: return 0
  }
}

/**
 * Compatibilidade com deslocamento: carregar anda junto; tarefa
 * parada some se o jogador se mover (sem deslizar o gesto).
 */
export function noeWorkSpeedFactor(action: NoeWorkAction, speed: number): number {
  if (action === "ocioso" || action === "carregar_feixe"
    || action === "carregar_pote") return action === "ocioso" ? 0 : 1
  return 1 - smoothstep((Math.max(0, speed) - .25) / .75)
}

/**
 * Avança o gesto um frame, mutando `state` (zero alocação).
 * `dt <= 0` (pausa) congela tudo e não consome troca de ação.
 * `speed` é a velocidade real do jogador (m/s), p/ a regra acima.
 */
export function stepNoeWork(
  state: NoeWorkState, input: NoeWorkInput, dt: number, speed = 0,
): NoeWorkState {
  if (dt <= 0) return state
  const step = Math.min(dt, .05)
  const action = input.action
  const intensity = clamp(
    Number.isFinite(input.intensity) ? input.intensity! : 1, .25, 1.5)
  const progress = input.progress !== null && input.progress !== undefined
    && Number.isFinite(input.progress) ? input.progress : null

  if (action !== state.lastAction) {
    state.lastAction = action
    state.phase = 0
    state.deliverAge = 0
  }
  // Fase: núcleo manda quando fornece progress; senão relógio interno.
  if (progress !== null) {
    state.phase = action === "entregar"
      ? clamp01(progress)
      : ((progress % 1) + 1) % 1
  } else if (action !== "ocioso") {
    state.phase = (state.phase
      + step * noeWorkCycleHz(action) * intensity) % 1
    if (action === "entregar") state.deliverAge += step * intensity
  }

  // Crossfade de pesos: ação alvo sobe, as outras descem.
  const target = noeWorkSpeedFactor(action, speed)
  const k = 1 - Math.exp(-step * 8)
  const toward = (w: number, on: boolean) =>
    w + ((on ? target : 0) - w) * k
  state.wColetar = toward(state.wColetar, action === "coletar_madeira")
  state.wFeixe = toward(state.wFeixe, action === "carregar_feixe")
  state.wPote = toward(state.wPote, action === "carregar_pote")
  state.wTrabalhar = toward(state.wTrabalhar, action === "trabalhar_modulo")
  state.wEntregar = toward(state.wEntregar, action === "entregar")
  state.wAlimentar = toward(state.wAlimentar, action === "alimentar")
  const total = state.wColetar + state.wFeixe + state.wPote
    + state.wTrabalhar + state.wEntregar + state.wAlimentar
  state.weight = clamp01(total)

  if (state.weight < .001) {
    state.propKind = "cajado"
    state.staffMode = "mao"
    return state
  }

  // Pose ponderada das ações ativas. Cada bloco escreve escalares
  // locais; nada é alocado. Coordenadas locais do avatar (m).
  const phase = state.phase
  const ang = phase * Math.PI * 2
  const sin = Math.sin(ang)
  const amp = intensity
  let lean = 0, crouch = 0, headPitch = 0, headYaw = 0
  let lEx = 0, lEy = 0, lEz = 0, lWx = 0, lWy = 0, lWz = 0
  let rEx = 0, rEy = 0, rEz = 0, rWx = 0, rWy = 0, rWz = 0
  let pAx = 0, pAy = 0, pAz = 0, pBx = 0, pBy = 0, pBz = 0, radius = 0
  let kX = 0, kY = 0, kZ = 0, kSx = 0, kSy = 0, kSz = 0
  const add = (w: number) => w / Math.max(total, .0001)

  if (state.wColetar > .001) {
    // Machado: ergue acima do ombro e desce no tronco à frente.
    const w = add(state.wColetar)
    const raise = smoothstep((sin + 1) / 2)
    const strike = 1 - raise
    lean += w * (.18 + strike * .24 * amp)
    crouch += w * strike * .07 * amp
    headPitch += w * (.22 + strike * .18)
    const wy = 1.02 + raise * .42 * amp
    const wz = .30 + strike * .24
    lEx += w * .36; lEy += w * 1.08; lEz += w * .16
    lWx += w * .10; lWy += w * (wy - .08); lWz += w * (wz - .06)
    rEx += w * -.38; rEy += w * 1.10; rEz += w * .14
    rWx += w * -.14; rWy += w * wy; rWz += w * wz
    // Cabo do machado sai das mãos; pomo é a cabeça, no fim do golpe.
    pAx += w * -.12; pAy += w * (wy + .04); pAz += w * (wz - .04)
    pBx += w * -.16; pBy += w * (wy + .34 - strike * .52 * amp)
    pBz += w * (wz + .30)
    radius += w * 1.15
    kX += w * -.16; kY += w * (wy + .34 - strike * .52 * amp)
    kZ += w * (wz + .32)
    kSx += w * .13; kSy += w * .09; kSz += w * .045
  }
  if (state.wFeixe > .001) {
    // Feixe de madeira abraçado à frente do peito, duas mãos.
    const w = add(state.wFeixe)
    lean += w * .10
    crouch += w * .015
    headPitch += w * .10
    lEx += w * .36; lEy += w * 1.02; lEz += w * .12
    lWx += w * .17; lWy += w * 1.00; lWz += w * .37
    rEx += w * -.36; rEy += w * 1.02; rEz += w * .12
    rWx += w * -.17; rWy += w * 1.00; rWz += w * .37
    pAx += w * -.36; pAy += w * 1.09; pAz += w * .39
    pBx += w * .36; pBy += w * 1.09; pBz += w * .39
    radius += w * 3.1
    kX += w * 0; kY += w * 1.09; kZ += w * .39
    kSx += w * .20; kSy += w * .14; kSz += w * .16
  }
  if (state.wPote > .001) {
    // Pote de betume pela alça, duas mãos, sem balançar a carga.
    const w = add(state.wPote)
    lean += w * .08
    crouch += w * .01
    headPitch += w * .14
    lEx += w * .34; lEy += w * 1.04; lEz += w * .10
    lWx += w * .15; lWy += w * 1.02; lWz += w * .34
    rEx += w * -.34; rEy += w * 1.04; rEz += w * .10
    rWx += w * -.15; rWy += w * 1.02; rWz += w * .34
    pAx += w * -.17; pAy += w * 1.10; pAz += w * .34
    pBx += w * .17; pBy += w * 1.10; pBz += w * .34
    radius += w * .65
    kX += w * 0; kY += w * .93; kZ += w * .35
    kSx += w * .165; kSy += w * .185; kSz += w * .165
  }
  if (state.wTrabalhar > .001) {
    // Martelo na direita; esquerda firma a peça do módulo.
    const w = add(state.wTrabalhar)
    const raise = smoothstep((sin + 1) / 2)
    const strike = 1 - raise
    lean += w * (.24 + strike * .10 * amp)
    crouch += w * .035
    headPitch += w * .34
    headYaw += w * -.08
    lEx += w * .34; lEy += w * 1.02; lEz += w * .18
    lWx += w * .19; lWy += w * .94; lWz += w * .46
    const wy = .98 + raise * .30 * amp
    const wz = .40 + strike * .10
    rEx += w * -.36; rEy += w * 1.06; rEz += w * .16
    rWx += w * -.15; rWy += w * wy; rWz += w * wz
    pAx += w * -.15; pAy += w * wy; pAz += w * wz
    pBx += w * -.17; pBy += w * (wy + .22 - strike * .30 * amp)
    pBz += w * (wz + .24)
    radius += w * 1.05
    kX += w * -.17; kY += w * (wy + .22 - strike * .30 * amp)
    kZ += w * (wz + .26)
    kSx += w * .10; kSy += w * .075; kSz += w * .075
  }
  if (state.wEntregar > .001) {
    // Entregar: estende e abaixa a carga até pousar; envelope único
    // com progress, ou vai-e-vem suave pelo relógio interno.
    const w = add(state.wEntregar)
    const e = progress !== null
      ? smoothstep(state.phase)
      : smoothstep((Math.sin(state.deliverAge * Math.PI * 1.1 - Math.PI / 2) + 1) / 2)
    const pot = input.resource === "betume"
    lean += w * (.12 + e * .26 * amp)
    crouch += w * e * .10 * amp
    headPitch += w * (.18 + e * .16)
    const wy = 1.00 - e * .30
    const wz = .36 + e * .30
    lEx += w * .35; lEy += w * (1.03 - e * .12); lEz += w * .14
    lWx += w * .16; lWy += w * wy; lWz += w * wz
    rEx += w * -.35; rEy += w * (1.03 - e * .12); rEz += w * .14
    rWx += w * -.16; rWy += w * wy; rWz += w * wz
    const cy = (pot ? .95 : 1.07) - e * .34
    const cz = .38 + e * .32
    pAx += w * -.34; pAy += w * (cy + (pot ? .16 : 0)); pAz += w * cz
    pBx += w * .34; pBy += w * (cy + (pot ? .16 : 0)); pBz += w * cz
    radius += w * (pot ? .65 : 3.1)
    kX += w * 0; kY += w * cy; kZ += w * cz
    kSx += w * (pot ? .165 : .20)
    kSy += w * (pot ? .185 : .14)
    kSz += w * (pot ? .165 : .16)
  }
  if (state.wAlimentar > .001) {
    // Alimentar: cesto na esquerda, direita pega e espalha à frente.
    // Cajado apoiado ao lado (segmento vertical), pomo vira o cesto.
    const w = add(state.wAlimentar)
    const scoop = smoothstep((sin + 1) / 2)
    lean += w * (.16 + scoop * .06)
    crouch += w * .02
    headPitch += w * .30
    headYaw += w * .10
    lEx += w * .34; lEy += w * 1.04; lEz += w * .12
    lWx += w * .18; lWy += w * 1.00; lWz += w * .34
    rEx += w * -.34; rEy += w * 1.04; rEz += w * .14
    rWx += w * (-.02 + scoop * -.10)
    rWy += w * (1.00 + scoop * .10 * amp)
    rWz += w * (.36 + scoop * .26)
    pAx += w * -.44; pAy += w * 0; pAz += w * .10
    pBx += w * -.38; pBy += w * 1.46; pBz += w * .03
    radius += w * 1
    kX += w * .13; kY += w * .94; kZ += w * .36
    kSx += w * .18; kSy += w * .12; kSz += w * .16
  }

  state.lean = lean; state.crouch = crouch
  state.headPitch = headPitch; state.headYaw = headYaw
  state.leftElbowX = lEx; state.leftElbowY = lEy; state.leftElbowZ = lEz
  state.leftWristX = lWx; state.leftWristY = lWy; state.leftWristZ = lWz
  state.rightElbowX = rEx; state.rightElbowY = rEy; state.rightElbowZ = rEz
  state.rightWristX = rWx; state.rightWristY = rWy; state.rightWristZ = rWz
  state.propAX = pAx; state.propAY = pAy; state.propAZ = pAz
  state.propBX = pBx; state.propBY = pBy; state.propBZ = pBz
  state.propRadiusScale = radius
  state.knobX = kX; state.knobY = kY; state.knobZ = kZ
  state.knobScaleX = kSx; state.knobScaleY = kSy; state.knobScaleZ = kSz

  // Prop dominante p/ leitura da cena e do relatório.
  let best = state.wColetar
  state.propKind = "machado"
  if (state.wFeixe > best) { best = state.wFeixe; state.propKind = "feixe" }
  if (state.wPote > best) { best = state.wPote; state.propKind = "pote" }
  if (state.wTrabalhar > best) { best = state.wTrabalhar; state.propKind = "martelo" }
  if (state.wEntregar > best) {
    best = state.wEntregar
    state.propKind = input.resource === "betume" ? "pote" : "feixe"
  }
  if (state.wAlimentar > best) { best = state.wAlimentar; state.propKind = "cesto" }
  state.staffMode = state.propKind === "cesto" ? "apoiado" : "some"
  return state
}
