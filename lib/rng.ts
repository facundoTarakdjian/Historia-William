// RNG determinístico: mulberry32
// Implementado en dos formas:
//   1. `step(state)` — función pura, para usar en el reducer de React
//   2. `rng(seed)` — closure con estado, para uso fuera del reducer
//
// El seed de campaña es un código de 6 caracteres alfanuméricos tipo "3E9SQ8".

/**
 * Un paso de mulberry32.
 * Devuelve [valor en [0,1), nuevo estado del PRNG].
 * Sin efectos secundarios: seguro de usar en reducers.
 */
export function step(state: number): [number, number] {
  // La operación | 0 al final del primer paso es la que mantiene el estado
  // dentro de un int32 con signo, como hace la spec original de mulberry32.
  const s = (state + 0x6D2B79F5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return [value, s]
}

/**
 * Convierte un seed de 6 chars alfanuméricos a un número uint32.
 * 'A'–'Z' = 10–35, '0'–'9' = 0–9 (base 36).
 */
export function seedToNumber(seed: string): number {
  let n = 0
  for (const ch of seed.toUpperCase()) {
    n = ((n * 36) + parseInt(ch, 36)) >>> 0
  }
  return n
}

/**
 * Genera un código de seed aleatorio de 6 chars alfanuméricos.
 * Usa Math.random() — solo para crear semillas nuevas, no para el juego.
 */
export function crearSeed(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  return Array.from({ length: 6 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('')
}

/** Closure-based RNG para contextos fuera del reducer. */
export function rng(seed: string): () => number {
  let state = seedToNumber(seed)
  return () => {
    const [val, next] = step(state)
    state = next
    return val
  }
}

/** Entero uniforme en [min, max] (inclusive). */
export function entero(fn: () => number, min: number, max: number): number {
  return min + Math.floor(fn() * (max - min + 1))
}

/** Elige un elemento aleatorio de un array no vacío. */
export function elegir<T>(fn: () => number, array: readonly T[]): T {
  return array[entero(fn, 0, array.length - 1)]
}

/** Distribución de Poisson (método de Knuth). */
export function poisson(fn: () => number, lambda: number): number {
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1.0
  do {
    k++
    p *= fn()
  } while (p > L)
  return k - 1
}

/** Distribución binomial por suma de Bernoulli. */
export function binomial(fn: () => number, n: number, p: number): number {
  let k = 0
  for (let i = 0; i < n; i++) {
    if (fn() < p) k++
  }
  return k
}
