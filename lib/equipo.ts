// Métricas del XV: base, química y experiencia.
// Calculables sobre un XV parcial con lecturas proporcionadas al avance:
// el medidor distingue estrategia buena de mala desde la ronda 1, no recién
// desde la ronda 11.
//
// Las constantes van en CONSTANTES exportado y comentado:
// son las perillas de balance del juego, se tocan seguido.

import { PuestoAsignado, MetricasEquipo, JugadorEnAnio, Slot } from './tipos'

/**
 * Constantes de calibración. Ajustadas sobre 400 drafts simulados por estrategia.
 * Ver tabla en ESPECIFICACION.md § 4.1
 *
 * Los valores de QUIMICA_MIN_RAW, QUIMICA_RANGO, EXP_MIN_CAPS y EXP_RANGO
 * están calibrados para un XV completo (15 jugadores, 105 pares).
 * Para XVs parciales se escalan por fracción de pares/jugadores presentes
 * — ver comentarios en calcularMetricas.
 */
export const CONSTANTES = {
  // ── Base ──────────────────────────────────────────────────────────────────
  // Ponderación forwards (1-8) vs backs (9-15) en el rating base
  PESO_FORWARDS: 0.55,
  PESO_BACKS:    0.45,

  // ── Química ───────────────────────────────────────────────────────────────
  // Puntos por par por compartir camada (año de nacimiento)
  QUIMICA_CAMADA:    3,
  // Puntos por par por haber compartido al menos una temporada en primera
  QUIMICA_TEMPORADA: 1,
  // Umbral mínimo de quimicaRaw para que haya bonus positivo — valor para 15 jugadores (105 pares).
  // En XV parcial se escala: umbral_efectivo = QUIMICA_MIN_RAW * (pares / 105)
  QUIMICA_MIN_RAW: 45,
  // Rango de raw desde el mínimo para llegar al 100% del bonus — valor para 15 jugadores.
  // En XV parcial se escala: rango_efectivo = QUIMICA_RANGO * (pares / 105)
  QUIMICA_RANGO:   60,
  // Total de pares en un XV completo (C(15,2) = 105). Denominador del factor de escala.
  QUIMICA_PARES_XV: 105,
  // Bonus máximo que puede aportar la química al rating del equipo
  QUIMICA_BONUS_MAX: 8,

  // ── Experiencia ───────────────────────────────────────────────────────────
  // Umbral mínimo de capsXV para bonus positivo — valor para 15 jugadores.
  // En XV parcial se escala: umbral_efectivo = EXP_MIN_CAPS * (n / 15)
  EXP_MIN_CAPS:    450,
  // Rango desde el mínimo para llegar al 100% — valor para 15 jugadores.
  // En XV parcial se escala: rango_efectivo = EXP_RANGO * (n / 15)
  EXP_RANGO:       450,
  // Jugadores en un XV completo. Denominador del factor de escala.
  EXP_JUGADORES_XV: 15,
  // Bonus máximo que puede aportar la experiencia
  EXP_BONUS_MAX:   4,
} as const

// Slots de forwards y backs (inmutables)
const SLOTS_FORWARDS = new Set([1, 2, 3, 4, 5, 6, 7, 8])
const SLOTS_BACKS    = new Set([9, 10, 11, 12, 13, 14, 15])

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

/**
 * Calcula las tres métricas del XV.
 * Acepta un XV parcial (0..15 jugadores).
 *
 * Química y experiencia escalan sus umbrales por la fracción de pares/jugadores
 * presentes respecto al XV completo. Así el medidor es significativo desde la
 * primera elección: distingue estrategia buena de mala en todas las etapas,
 * y en n=15 produce exactamente el mismo resultado que las fórmulas originales.
 *
 * Con n < 2 no hay pares posibles: química reporta 0 y se marca como inactiva
 * (quimicaRaw = 0, quimicaPct = 0). Con n = 0 lo mismo para experiencia.
 */
export function calcularMetricas(asignaciones: PuestoAsignado[]): MetricasEquipo {
  const n = asignaciones.length

  // ── Base ──────────────────────────────────────────────────────────────────
  const forwards = asignaciones.filter(a => SLOTS_FORWARDS.has(a.slot))
  const backs    = asignaciones.filter(a => SLOTS_BACKS.has(a.slot))

  const promedioForwards = forwards.length > 0
    ? forwards.reduce((s, a) => s + a.rating, 0) / forwards.length
    : 0
  const promedioBacks = backs.length > 0
    ? backs.reduce((s, a) => s + a.rating, 0) / backs.length
    : 0

  const base =
    promedioForwards * CONSTANTES.PESO_FORWARDS +
    promedioBacks    * CONSTANTES.PESO_BACKS

  // ── Química ───────────────────────────────────────────────────────────────
  // C(n,2) pares efectivos. Con n < 2, no hay pares → química inactiva.
  const pares = n >= 2 ? (n * (n - 1)) / 2 : 0

  let quimicaRaw = 0
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = asignaciones[i]
      const b = asignaciones[j]

      if (a.camada === b.camada) {
        quimicaRaw += CONSTANTES.QUIMICA_CAMADA
      }

      const compartieron = a.aniosTemporadas.some(y => b.aniosTemporadas.includes(y))
      if (compartieron) {
        quimicaRaw += CONSTANTES.QUIMICA_TEMPORADA
      }
    }
  }

  // Escalar umbrales por fracción de pares presentes respecto a los 105 del XV completo.
  // Con n=15: factor=1 → fórmula idéntica a la original.
  // Con n<2: factor=0 → división por cero evitada; reportamos 0.
  const factorPares = pares / CONSTANTES.QUIMICA_PARES_XV
  const quimicaPct = pares < 1 ? 0 : clamp(
    (quimicaRaw - CONSTANTES.QUIMICA_MIN_RAW * factorPares) /
    (CONSTANTES.QUIMICA_RANGO * factorPares),
    0, 1
  )
  const bonusQuimica = quimicaPct * CONSTANTES.QUIMICA_BONUS_MAX

  // ── Experiencia ───────────────────────────────────────────────────────────
  const capsXV = asignaciones.reduce((s, a) => s + a.capsAcum, 0)

  // Escalar umbrales por fracción de jugadores presentes respecto a los 15 del XV completo.
  // Con n=15: factor=1 → fórmula idéntica a la original.
  // Con n=0: factor=0 → división por cero evitada; reportamos 0.
  const factorJugadores = n / CONSTANTES.EXP_JUGADORES_XV
  const experienciaPct = n < 1 ? 0 : clamp(
    (capsXV - CONSTANTES.EXP_MIN_CAPS * factorJugadores) /
    (CONSTANTES.EXP_RANGO * factorJugadores),
    0, 1
  )
  const bonusExperiencia = experienciaPct * CONSTANTES.EXP_BONUS_MAX

  // ── Total ─────────────────────────────────────────────────────────────────
  const ratingEquipo = base + bonusQuimica + bonusExperiencia

  return {
    base,
    promedioForwards,
    promedioBacks,
    quimicaRaw,
    quimicaPct,
    bonusQuimica,
    capsXV,
    experienciaPct,
    bonusExperiencia,
    ratingEquipo,
    jugadoresEnXV: n,
  }
}

// ─── Delta para un jugador candidato ─────────────────────────────────────────

export interface DeltaMetricas {
  deltaRating:  number
  deltaBase:    number
  deltaQuimica: number
  deltaExp:     number
  slotUsado:    Slot
}

/**
 * Calcula el delta de métricas que produciría añadir `je` al plantel actual.
 * Usa el primer slot libre elegible como proxy del slot asignado.
 * Devuelve null si el jugador ya fue elegido o no tiene slots disponibles.
 *
 * El resultado coincide exactamente con el recálculo real porque usa la misma
 * función calcularMetricas con la misma construcción de PuestoAsignado que asignar().
 */
export function deltaParaJugador(
  asignaciones: PuestoAsignado[],
  je: JugadorEnAnio,
  metricasActuales: MetricasEquipo,
  anio: number
): DeltaMetricas | null {
  if (je.yaElegido || je.slotsLibresElegibles.length === 0) return null

  const slot = je.slotsLibresElegibles[0]
  const hyp: PuestoAsignado = {
    slot,
    jugadorId:       je.jugador.id,
    anio,
    rating:          je.temporada.rating,
    capsAcum:        je.temporada.capsAcum,
    nombre:          je.jugador.nombre,
    camada:          je.jugador.camada,
    slotsElegibles:  je.jugador.slotsElegibles,
    aniosTemporadas: je.jugador.temporadas.map(t => t.anio),
  }

  const con = calcularMetricas([...asignaciones, hyp])
  return {
    deltaRating:  con.ratingEquipo     - metricasActuales.ratingEquipo,
    deltaBase:    con.base             - metricasActuales.base,
    deltaQuimica: con.bonusQuimica     - metricasActuales.bonusQuimica,
    deltaExp:     con.bonusExperiencia - metricasActuales.bonusExperiencia,
    slotUsado: slot,
  }
}
