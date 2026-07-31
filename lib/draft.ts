// Lógica pura del draft. Sin React, sin efectos secundarios.
// Toda función que necesita RNG recibe y devuelve el estado del RNG (número),
// para que el reducer pueda usarlas sin closures mutables.

import jugadoresData from '@/data/jugadores.json'
import { Jugador, Slot, PuestoAsignado, JugadorEnAnio, TODOS_SLOTS } from './tipos'
import { step } from './rng'

// ─── Dataset ────────────────────────────────────────────────────────────────

// Cast tipado: el JSON cumple el contrato de Jugador[]
const JUGADORES: Jugador[] = jugadoresData.jugadores as Jugador[]

const ANIO_MIN = 2000
const ANIO_MAX = 2026

// ─── Helpers internos ───────────────────────────────────────────────────────

function slotsLibres(asignaciones: PuestoAsignado[]): Set<Slot> {
  const ocupados = new Set(asignaciones.map(a => a.slot))
  return new Set(TODOS_SLOTS.filter(s => !ocupados.has(s)))
}

// ─── Plantel del año ────────────────────────────────────────────────────────

/**
 * Devuelve todos los jugadores disponibles para un año dado,
 * ordenados por rating DESC.
 * Incluye la temporada del año y calcula qué slots quedan libres y elegibles.
 */
export function plantelDelAnio(
  anio: number,
  asignaciones: PuestoAsignado[],
  elegidosIds: string[]
): JugadorEnAnio[] {
  const libres = slotsLibres(asignaciones)
  const elegidosSet = new Set(elegidosIds)

  return JUGADORES
    .filter(j => j.temporadas.some(t => t.anio === anio))
    .map(j => {
      const temporada = j.temporadas.find(t => t.anio === anio)!
      const yaElegido = elegidosSet.has(j.id)
      const slotsLibresElegibles = yaElegido
        ? []
        : (j.slotsElegibles as Slot[]).filter(s => libres.has(s))
      return { jugador: j, temporada, slotsLibresElegibles, yaElegido }
    })
    .sort((a, b) => b.temporada.rating - a.temporada.rating)
}

// ─── Elegibilidad puntual ────────────────────────────────────────────────────

/**
 * ¿Puede elegirse este jugador dado el estado actual?
 * false si ya fue elegido (por id) o si no le queda ningún slot libre elegible.
 */
export function puedeElegirse(
  jugador: Jugador,
  asignaciones: PuestoAsignado[],
  elegidosIds: string[]
): boolean {
  if (elegidosIds.includes(jugador.id)) return false
  const libres = slotsLibres(asignaciones)
  return (jugador.slotsElegibles as Slot[]).some(s => libres.has(s))
}

// ─── Sorteo de año ──────────────────────────────────────────────────────────

/**
 * Sortea un año entre 2000 y 2026.
 * Si el año sorteado no tiene ningún jugador elegible para los puestos libres,
 * re-sortea automáticamente SIN gastar reroll (solo avanza el RNG).
 *
 * Devuelve [año sorteado, nuevo estado del RNG].
 * Los años SE PUEDEN REPETIR — no se lleva lista.
 */
export function sortearAnio(
  rngState: number,
  asignaciones: PuestoAsignado[],
  elegidosIds: string[]
): [number, number] {
  let state = rngState
  const rango = ANIO_MAX - ANIO_MIN + 1 // 27 años posibles

  for (;;) {
    const [val, next] = step(state)
    state = next
    const anio = ANIO_MIN + Math.floor(val * rango)

    // Validar: ¿existe al menos un jugador elegible para algún slot libre?
    const plantel = plantelDelAnio(anio, asignaciones, elegidosIds)
    const hayElegible = plantel.some(je => je.slotsLibresElegibles.length > 0)
    if (hayElegible) return [anio, state]
    // Si no hay elegibles, re-sortear sin gastar reroll (continúa el loop)
  }
}

// ─── Asignación ─────────────────────────────────────────────────────────────

/**
 * Valida y devuelve un nuevo array de asignaciones (inmutable).
 * Guarda el año de la elección, porque rating y capsAcum son los de ESE año.
 *
 * Devuelve null si la asignación es inválida (no lanza):
 * - El jugador no tiene temporada en ese año
 * - El slot ya está ocupado
 * - El slot no es elegible para este jugador
 */
export function asignar(
  asignaciones: PuestoAsignado[],
  jugador: Jugador,
  anio: number,
  slot: Slot
): PuestoAsignado[] | null {
  const temporada = jugador.temporadas.find(t => t.anio === anio)
  if (!temporada) return null
  if (asignaciones.some(a => a.slot === slot)) return null
  if (!(jugador.slotsElegibles as Slot[]).includes(slot)) return null

  const nueva: PuestoAsignado = {
    slot,
    jugadorId: jugador.id,
    anio,
    rating: temporada.rating,
    capsAcum: temporada.capsAcum,
    nombre: jugador.nombre,
    camada: jugador.camada,
    slotsElegibles: jugador.slotsElegibles as Slot[],
    aniosTemporadas: jugador.temporadas.map(t => t.anio),
  }

  return [...asignaciones, nueva]
}

// ─── Lookup ─────────────────────────────────────────────────────────────────

export function getJugadorById(id: string): Jugador | undefined {
  return JUGADORES.find(j => j.id === id)
}

export function todasLasCamadas(): number[] {
  return [...new Set(JUGADORES.map(j => j.camada))].sort((a, b) => a - b)
}
