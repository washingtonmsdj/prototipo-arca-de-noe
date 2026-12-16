/**
 * Helpers numéricos compartilhados das camadas de ambiente (Agente 1).
 * Antes cada config carregava a própria cópia idêntica de
 * wrapHour/gauss/smoothstep01; aqui é a fonte única, com a mesma
 * matemática de sempre — nenhuma camada muda, só o JS embarcado
 * encolhe. O fallback de hora inválida continua por camada.
 */

export const clamp01 = (v: number) =>
  Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0))

/**
 * Delta visual com teto (Agente 1): voltar de suspensão (Deck), aba
 * oculta ou engasgo entrega um delta enorme num frame só — sem teto,
 * hora animada, lama, nuvens, voo da pomba/corvo e fogo pulavam de
 * uma vez, enquanto o resto da cena já capava em 0,05 s. Mesmo teto
 * dos relógios visuais vizinhos; delta inválido/negativo vira 0 e o
 * excedente é descartado, não acumulado.
 */
export const environmentFrameDelta = (delta: number) =>
  Number.isFinite(delta) && delta > 0 ? Math.min(delta, 0.05) : 0

export const wrapHour = (hour: number, fallback = 10) =>
  Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : fallback

export const gauss = (hour: number, peak: number, width: number) =>
  Math.exp(-(((hour - peak) / width) ** 2))

export const smoothstep01 = (edge0: number, edge1: number, x: number) => {
  // Guarda de denominador das trilhas (Agente 1): marca gerada pode
  // nascer com reveal > 1 e edge1 capado em 1 — sem o piso, a fração
  // invertia e a marca aparecia inteira em vez de nunca entrar. Nas
  // demais camadas edge1 - edge0 ≥ 0,3 e nada muda.
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/**
 * Quaternions [x, y, z, w] das peças instanciadas (Agente 1):
 * canteiro e pouso carregavam cópias idênticas destes helpers;
 * aqui é a fonte única, mesma matemática — layout nenhum muda.
 * IDENTITY é compartilhado e nunca mutado (só leitura/default).
 */
export type Quat = [number, number, number, number]

export const IDENTITY: Quat = [0, 0, 0, 1]

export function quatAxisAngle(
  axis: [number, number, number],
  angle: number,
): Quat {
  const s = Math.sin(angle / 2)
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]
}

export function quatMultiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a
  const [bx, by, bz, bw] = b
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ]
}

export const quatY = (angle: number) => quatAxisAngle([0, 1, 0], angle)

/** Quaternion que leva o eixo Y (eixo do cilindro) à direção dada. */
export function quatFromUpTo(dir: [number, number, number]): Quat {
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1
  const d: [number, number, number] = [dir[0] / len, dir[1] / len, dir[2] / len]
  if (d[1] > 0.9999) return IDENTITY
  if (d[1] < -0.9999) return quatAxisAngle([1, 0, 0], Math.PI)
  const axis: [number, number, number] = [d[2], 0, -d[0]] // up × d
  const axisLen = Math.hypot(axis[0], axis[2]) || 1
  return quatAxisAngle(
    [axis[0] / axisLen, 0, axis[2] / axisLen],
    Math.acos(Math.max(-1, Math.min(1, d[1]))),
  )
}
