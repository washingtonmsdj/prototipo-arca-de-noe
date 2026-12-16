/**
 * Helpers numéricos compartilhados da lane de personagens (rodada 26).
 * Antes cada módulo puro carregava a própria cópia idêntica de
 * clamp/clamp01/lerp/smooth e do amortecimento exponencial do peso;
 * aqui é a fonte única, com a mesma matemática de sempre — nenhum
 * gesto muda, só o JS embarcado encolhe.
 */

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v))

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Smoothstep clássico sobre a faixa 0..1 (entrada travada). */
export const smooth = (v: number) => {
  const x = clamp01(v)
  return x * x * (3 - 2 * x)
}

export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** Amortecimento exponencial independente de frame rate. */
export const damp = (v: number, target: number, rate: number, dt: number) =>
  v + (target - v) * (1 - Math.exp(-dt * rate))

/** Como `damp`, mas assenta no alvo ao chegar a menos de 0,001. */
export const dampSnap = (v: number, target: number, rate: number, dt: number) => {
  const next = damp(v, target, rate, dt)
  return Math.abs(target - next) < .001 ? target : next
}

/** Fase 0..1 de um ciclo de `period` segundos (tempo negativo incluso). */
export const cyclePhase = (time: number, period: number) =>
  ((time / period) % 1 + 1) % 1

/**
 * Ciclo de gesto com repouso longo: sobe suave até `rise`, segura
 * até `hold`, desce suave até `fallEnd` e descansa o resto do
 * período. 0 = repouso, 1 = gesto cheio.
 */
export const gestureCycle = (
  time: number, period: number, rise: number, hold: number, fallEnd: number,
) => {
  const p = cyclePhase(time, period)
  if (p < rise) return smooth(p / rise)
  if (p < hold) return 1
  if (p < fallEnd) return 1 - smooth((p - hold) / (fallEnd - hold))
  return 0
}
