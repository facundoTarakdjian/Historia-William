// Generador de secuencia de eventos de scoring para un partido ya resuelto.
//
// Función pura: dado el ResultadoPartido (ya calculado) y los planteles,
// produce la narración minuto a minuto que SUMA EXACTAMENTE ese marcador.
// No recalcula ni modifica el resultado; solo lo descompone en eventos.
//
// Reproducible con seed opcional (misma seed → misma secuencia).

import type { ResultadoPartido, PuestoAsignado } from './tipos'
import { step } from './rng'

// ─── Tipos públicos ──────────────────────────────────────────────────────────

export type TipoEvento = 'try' | 'conversion' | 'penal' | 'drop'

export interface EventoScoring {
  minuto: number
  equipo: 'local' | 'visitante'
  tipo: TipoEvento
  puntos: number
  marcadorLocal: number
  marcadorVisitante: number
  texto: string
}

// ─── Pesos de try por slot ───────────────────────────────────────────────────
// Wings (11,14), centros (12,13) y fullback (15) son los más probables.
// Pilares (1,3) los más raros. El resto escalonado.

const PESO_TRY_SLOT: Readonly<Record<number, number>> = {
  1: 1,  // pilar izq
  2: 2,  // hooker
  3: 1,  // pilar der
  4: 2,  // segunda línea
  5: 2,  // segunda línea
  6: 5,  // ala
  7: 5,  // ala
  8: 6,  // octavo
  9: 3,  // medio scrum
  10: 4, // apertura
  11: 12, // wing
  12: 9,  // centro
  13: 9,  // centro
  14: 12, // wing
  15: 10, // fullback
}

// ─── RNG interno ─────────────────────────────────────────────────────────────

/** FNV-1a 32-bit: convierte cualquier string en uint32 para seed de mulberry32. */
function fnv1a(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h ^ str.charCodeAt(i), 16777619)) >>> 0
  }
  return h
}

function mkRng(seed?: string): () => number {
  let state = seed !== undefined
    ? fnv1a(seed)
    : (Date.now() ^ (Date.now() >>> 16)) >>> 0
  return () => {
    const [val, next] = step(state)
    state = next
    return val
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function elegirPesado<T>(fn: () => number, items: readonly T[], pesos: readonly number[]): T {
  const total = pesos.reduce((a, b) => a + b, 0)
  let r = fn() * total
  for (let i = 0; i < items.length; i++) {
    r -= pesos[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

/** Fisher-Yates in-place shuffle usando el RNG determinístico. */
function shuffle<T>(fn: () => number, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(fn() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Genera n minutos en [1, 78] con clustering leve: ~28 % de probabilidad
 * de que el siguiente evento ocurra 2–9 minutos después del anterior
 * (imitando rachas de scoring). Ya devuelve el array ordenado.
 */
function generarMinutosBase(fn: () => number, n: number): number[] {
  if (n === 0) return []
  const minutos: number[] = []
  for (let i = 0; i < n; i++) {
    if (i > 0 && fn() < 0.28) {
      const delta = 2 + Math.floor(fn() * 8)
      minutos.push(Math.min(78, minutos[i - 1] + delta))
    } else {
      minutos.push(1 + Math.floor(fn() * 78))
    }
  }
  return minutos.sort((a, b) => a - b)
}

function elegirJugadorTry(fn: () => number, plantel: readonly PuestoAsignado[]): string {
  if (plantel.length === 0) return 'jugador'
  const pesos = plantel.map(p => PESO_TRY_SLOT[p.slot] ?? 1)
  return elegirPesado(fn, plantel, pesos).nombre
}

// ─── Tipos internos ──────────────────────────────────────────────────────────

interface UnidadScoring {
  equipo: 'local' | 'visitante'
  minBase: number
  tipo: 'try_conv' | 'try_solo' | 'penal' | 'drop'
  textoTry: string   // solo usado si es try_* (texto del try en sí)
  textoConv: string  // solo usado si es try_conv
  textoPts: string   // usado para penal / drop
}

// ─── Función principal ───────────────────────────────────────────────────────

/**
 * Genera la secuencia de eventos de scoring que reproduce EXACTAMENTE
 * el marcador de `resultado`.
 *
 * @param resultado      - Resultado ya calculado (tries/conversiones/penales por equipo).
 * @param plantelLocal   - XV de Liceo Naval (PuestoAsignado[]).
 * @param nombreClubVis  - Nombre del club visitante para los textos.
 * @param seed           - Seed opcional para reproducibilidad.
 * @returns              Eventos ordenados por minuto con marcador acumulativo.
 */
export function generarSecuenciaEventos(
  resultado: ResultadoPartido,
  plantelLocal: readonly PuestoAsignado[],
  nombreClubVis: string,
  seed?: string
): EventoScoring[] {
  const fn = mkRng(seed)

  // ── 1. Construir unidades de scoring ───────────────────────────────────────
  // Una "unidad" es un try (con/sin conversión), un penal o un drop.
  // Las conversiones NO son unidades independientes: quedan ligadas al try.

  const unidades: Omit<UnidadScoring, 'minBase'>[] = []

  // Local: tries
  for (let i = 0; i < resultado.triesLocal; i++) {
    const jugador = elegirJugadorTry(fn, plantelLocal)
    const tieneConv = i < resultado.conversionesLocal
    unidades.push({
      equipo: 'local',
      tipo: tieneConv ? 'try_conv' : 'try_solo',
      textoTry: `¡Try de ${jugador}! William apoya en el ingoal`,
      textoConv: `Conversión exitosa para William`,
      textoPts: '',
    })
  }

  // Local: penales y drops (mismos puntos; drops son raros ~10%)
  for (let i = 0; i < resultado.penalesLocal; i++) {
    const esDrop = fn() < 0.10
    unidades.push({
      equipo: 'local',
      tipo: esDrop ? 'drop' : 'penal',
      textoTry: '', textoConv: '',
      textoPts: esDrop
        ? `¡Drop de William! Tres puntos de cabeza fría`
        : `Penal para William. Tres puntos más`,
    })
  }

  // Visitante: tries
  for (let i = 0; i < resultado.triesVisitante; i++) {
    const tieneConv = i < resultado.conversionesVisitante
    unidades.push({
      equipo: 'visitante',
      tipo: tieneConv ? 'try_conv' : 'try_solo',
      textoTry: `Try de ${nombreClubVis}. Marca en el ingoal de William`,
      textoConv: `${nombreClubVis} convierte sin problemas`,
      textoPts: '',
    })
  }

  // Visitante: penales y drops
  for (let i = 0; i < resultado.penalesVisitante; i++) {
    const esDrop = fn() < 0.10
    unidades.push({
      equipo: 'visitante',
      tipo: esDrop ? 'drop' : 'penal',
      textoTry: '', textoConv: '',
      textoPts: esDrop
        ? `Drop de ${nombreClubVis}. Tres puntos para los visitantes`
        : `Penal para ${nombreClubVis}`,
    })
  }

  // ── 2. Asignar minutos con mezcla aleatoria ───────────────────────────────
  // Se generan N minutos base (uno por unidad) y se asignan aleatoriamente,
  // de modo que eventos de ambos equipos queden entrelazados.

  const minutosBase = generarMinutosBase(fn, unidades.length)
  const orden = shuffle(fn, Array.from({ length: unidades.length }, (_, i) => i))

  const conMinuto: UnidadScoring[] = unidades.map((u, i) => ({
    ...u,
    minBase: minutosBase[orden[i]],
  }))

  conMinuto.sort((a, b) => a.minBase - b.minBase)

  // ── 3. Expandir unidades a eventos con marcador acumulativo ───────────────
  // Se respeta que:
  //   - Los minutos deben ser estrictamente crecientes (usamos contador).
  //   - La conversión sigue al try en +2 min (sin sobrepasar el 80).
  //   - Nunca aparece una conversión sin su try previo.

  const eventos: EventoScoring[] = []
  let marcLocal = 0
  let marcVis = 0
  let ultimoMinuto = 0

  for (const u of conMinuto) {
    // Garantizar orden estricto
    const minEvento = Math.max(u.minBase, ultimoMinuto + 1)

    if (u.tipo === 'try_conv' || u.tipo === 'try_solo') {
      // Try
      const minTry = Math.min(minEvento, u.equipo === 'local' ? 78 : 78)
      if (u.equipo === 'local') marcLocal += 5; else marcVis += 5
      eventos.push({
        minuto: minTry,
        equipo: u.equipo,
        tipo: 'try',
        puntos: 5,
        marcadorLocal: marcLocal,
        marcadorVisitante: marcVis,
        texto: u.textoTry,
      })
      ultimoMinuto = minTry

      // Conversión
      if (u.tipo === 'try_conv') {
        const minConv = Math.min(80, minTry + 2)
        if (u.equipo === 'local') marcLocal += 2; else marcVis += 2
        eventos.push({
          minuto: minConv,
          equipo: u.equipo,
          tipo: 'conversion',
          puntos: 2,
          marcadorLocal: marcLocal,
          marcadorVisitante: marcVis,
          texto: u.textoConv,
        })
        ultimoMinuto = minConv
      }
    } else {
      // Penal o drop
      const minPts = Math.min(minEvento, 80)
      if (u.equipo === 'local') marcLocal += 3; else marcVis += 3
      eventos.push({
        minuto: minPts,
        equipo: u.equipo,
        tipo: u.tipo,
        puntos: 3,
        marcadorLocal: marcLocal,
        marcadorVisitante: marcVis,
        texto: u.textoPts,
      })
      ultimoMinuto = minPts
    }
  }

  return eventos
}
