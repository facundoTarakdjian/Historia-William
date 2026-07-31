// Motor de simulación de la campaña.
// Determinístico: mismo seed + mismo rating → misma campaña siempre.
// 91 partidos totales: 13 de Liceo (fixture real) + 78 inter-rival (round-robin).
//
// Por-partido: FNV-1a(seed + idLocal + idVisitante) → mulberry32 → Poisson/Binomial.
// Los 78 inter-rivales se distribuyen 6 por cada una de las 13 fechas de Liceo,
// lo que permite capturar snapshots de tabla intermedios.

import rivalesData from '@/data/rivales.json'
import type {
  ResultadoPartido,
  PartidoLiceo,
  FilaTabla,
  ResultadoCampana,
  PlayoffsResultado,
} from './tipos'
import { step } from './rng'

// ─── Constantes ─────────────────────────────────────────────────────────────

const LICEO_ID = 'liceo-naval'

const RIVALES = rivalesData.rivales as Array<{
  id: string
  nombre: string
  corto: string
  rating: number
}>

const FIXTURE_LICEO = rivalesData.fixture.fechas as Array<{
  fecha: number
  rival: string
  condicion: string
}>

// ─── Utilidades ──────────────────────────────────────────────────────────────

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

/**
 * FNV-1a 32-bit.
 * Convierte un string en un uint32 determinístico para seed de partido.
 */
function fnv1a(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h ^ str.charCodeAt(i), 16777619)) >>> 0
  }
  return h
}

/** Closure de RNG para un token de partido específico. */
function rngDePartido(token: string): () => number {
  let state = fnv1a(token)
  return () => {
    const [val, next] = step(state)
    state = next
    return val
  }
}

// ─── Distribuciones ──────────────────────────────────────────────────────────

function poisson(fn: () => number, lambda: number): number {
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1.0
  do {
    k++
    p *= fn()
  } while (p > L)
  return k - 1
}

function binomial(fn: () => number, n: number, p: number): number {
  let k = 0
  for (let i = 0; i < n; i++) {
    if (fn() < p) k++
  }
  return k
}

// ─── Simulación de partido ────────────────────────────────────────────────────

/**
 * Simula un partido dado el diff efectivo (ya incluye ventaja de local).
 */
function simularConDiff(
  fn: () => number,
  idLocal: string,
  idVisitante: string,
  diff: number
): ResultadoPartido {
  const lambdaLocal = clamp(2.2 + diff * 0.10, 0.2, 9)
  const triesLocal = poisson(fn, lambdaLocal)
  const conversionesLocal = binomial(fn, triesLocal, 0.68)
  const penalesLocal = poisson(fn, 2.0)
  const puntosLocal = triesLocal * 5 + conversionesLocal * 2 + penalesLocal * 3

  const lambdaVisitante = clamp(2.2 + (-diff) * 0.10, 0.2, 9)
  const triesVisitante = poisson(fn, lambdaVisitante)
  const conversionesVisitante = binomial(fn, triesVisitante, 0.68)
  const penalesVisitante = poisson(fn, 2.0)
  const puntosVisitante = triesVisitante * 5 + conversionesVisitante * 2 + penalesVisitante * 3

  return {
    idLocal, idVisitante,
    puntosLocal, puntosVisitante,
    triesLocal, triesVisitante,
    conversionesLocal, conversionesVisitante,
    penalesLocal, penalesVisitante,
  }
}

/**
 * Simula un partido inter-rival por ID de equipo.
 * Usa el mismo token que el motor principal, garantizando determinismo.
 */
export function simularPar(
  campaignSeed: string,
  idLocal: string,
  idVisitante: string,
  ratingLocal: number,
  ratingVisitante: number
): ResultadoPartido {
  const diff = ratingLocal - ratingVisitante + 2
  const fn = rngDePartido(`${campaignSeed}:${idLocal}:${idVisitante}`)
  return simularConDiff(fn, idLocal, idVisitante, diff)
}

function ganadorPartido(r: ResultadoPartido): string {
  return r.puntosLocal >= r.puntosVisitante ? r.idLocal : r.idVisitante
}

// ─── Tabla ───────────────────────────────────────────────────────────────────

function filaVacia(equipoId: string): FilaTabla {
  return {
    equipoId, pj: 0, pg: 0, pe: 0, pp: 0,
    pf: 0, pc: 0, diff: 0,
    triesFavor: 0, bonusOfensivo: 0, puntos: 0,
  }
}

function actualizarTabla(tabla: Map<string, FilaTabla>, r: ResultadoPartido): void {
  const loc = tabla.get(r.idLocal)!
  const vis = tabla.get(r.idVisitante)!

  loc.pj++; vis.pj++
  loc.pf += r.puntosLocal;     loc.pc += r.puntosVisitante
  vis.pf += r.puntosVisitante; vis.pc += r.puntosLocal
  loc.diff += (r.puntosLocal - r.puntosVisitante)
  vis.diff += (r.puntosVisitante - r.puntosLocal)
  loc.triesFavor += r.triesLocal
  vis.triesFavor += r.triesVisitante

  if (r.puntosLocal > r.puntosVisitante) {
    loc.pg++; loc.puntos += 4; vis.pp++
  } else if (r.puntosLocal === r.puntosVisitante) {
    loc.pe++; loc.puntos += 2; vis.pe++; vis.puntos += 2
  } else {
    vis.pg++; vis.puntos += 4; loc.pp++
  }

  if (r.triesLocal >= 4)     { loc.bonusOfensivo++; loc.puntos++ }
  if (r.triesVisitante >= 4) { vis.bonusOfensivo++; vis.puntos++ }
}

function sortarTabla(tablaMap: Map<string, FilaTabla>): FilaTabla[] {
  return [...tablaMap.values()].sort((a, b) => {
    if (b.puntos !== a.puntos) return b.puntos - a.puntos
    if (b.diff !== a.diff) return b.diff - a.diff
    return b.pf - a.pf
  })
}

// ─── Playoff ─────────────────────────────────────────────────────────────────

function simularPlayoff(
  token: string,
  idLocal: string,
  idVisitante: string,
  ratingLocal: number,
  ratingVisitante: number
): ResultadoPartido {
  let diff = ratingLocal - ratingVisitante + 2

  for (let intento = 0; intento < 10; intento++) {
    const fn = rngDePartido(`${token}:${intento}`)
    const r = simularConDiff(fn, idLocal, idVisitante, diff)
    if (r.puntosLocal !== r.puntosVisitante) return r
    diff = (diff === 0 ? 1 : diff) * 1.5
  }

  const fn = rngDePartido(`${token}:fallback`)
  const r = simularConDiff(fn, idLocal, idVisitante, diff)
  return r.puntosLocal !== r.puntosVisitante
    ? r
    : { ...r, puntosLocal: r.puntosLocal + 5 }
}

// ─── Distribución de inter-rivales por fecha ─────────────────────────────────

/**
 * Asigna los 78 pares inter-rival a las 13 fechas de Liceo (6 por fecha).
 * El par k-ésimo (en orden i×j) va a la fecha (k % 13) + 1.
 * Mismo orden que el loop principal → mismos resultados determinísticos.
 */
export function poresFecha(): Array<Array<{ i: number; j: number }>> {
  const buckets: Array<Array<{ i: number; j: number }>> = Array.from(
    { length: 13 },
    () => []
  )
  let k = 0
  for (let i = 0; i < RIVALES.length; i++) {
    for (let j = i + 1; j < RIVALES.length; j++) {
      buckets[k % 13].push({ i, j })
      k++
    }
  }
  return buckets
}

// ─── Simulación completa ─────────────────────────────────────────────────────

/**
 * Simula la campaña completa: 13 partidos de Liceo + 78 inter-rival.
 * Los inter-rivales se intercalan 6 por fecha para capturar snapshots de tabla.
 * Devuelve tabla ordenada, posición de Liceo, playoffs (si clasificó)
 * y snapshots de tabla por fecha.
 */
export function simularCampana(campaignSeed: string, ratingLiceo: number): ResultadoCampana {
  // Mapa de ratings
  const ratings = new Map<string, number>([[LICEO_ID, ratingLiceo]])
  for (const r of RIVALES) ratings.set(r.id, r.rating)

  // Tabla inicial
  const tablaMap = new Map<string, FilaTabla>()
  tablaMap.set(LICEO_ID, filaVacia(LICEO_ID))
  for (const r of RIVALES) tablaMap.set(r.id, filaVacia(r.id))

  // Distribución de inter-rivales por fecha (6 por fecha)
  const rivalBuckets = poresFecha()

  // ── Simulación intercalada ────────────────────────────────────────────────
  const partidosLiceo: PartidoLiceo[] = []
  const tablasPorFecha: FilaTabla[][] = []

  for (const f of FIXTURE_LICEO) {
    // 1) Inter-rivales de esta fecha
    for (const { i, j } of rivalBuckets[f.fecha - 1]) {
      const [idLocal, idVisitante] = (i + j) % 2 === 0
        ? [RIVALES[i].id, RIVALES[j].id]
        : [RIVALES[j].id, RIVALES[i].id]
      const diff = ratings.get(idLocal)! - ratings.get(idVisitante)! + 2
      const fn = rngDePartido(`${campaignSeed}:${idLocal}:${idVisitante}`)
      actualizarTabla(tablaMap, simularConDiff(fn, idLocal, idVisitante, diff))
    }

    // 2) Partido de Liceo
    const esLocal = f.condicion === 'local'
    const idLocal = esLocal ? LICEO_ID : f.rival
    const idVisitante = esLocal ? f.rival : LICEO_ID
    const diff = ratings.get(idLocal)! - ratings.get(idVisitante)! + 2
    const fn = rngDePartido(`${campaignSeed}:${idLocal}:${idVisitante}`)
    const resultado = simularConDiff(fn, idLocal, idVisitante, diff)
    actualizarTabla(tablaMap, resultado)
    partidosLiceo.push({ fecha: f.fecha, rivalId: f.rival, esLocal, resultado })

    // 3) Snapshot de tabla tras esta fecha
    tablasPorFecha.push(sortarTabla(tablaMap))
  }

  // ── Tabla final + posición ─────────────────────────────────────────────────
  const tabla = sortarTabla(tablaMap)
  const posicionLiceo = tabla.findIndex(f => f.equipoId === LICEO_ID) + 1
  const clasificado = posicionLiceo <= 4

  if (!clasificado) {
    return { partidosLiceo, tabla, posicionLiceo, clasificado, tablasPorFecha }
  }

  // ── Playoffs ──────────────────────────────────────────────────────────────
  const top4 = tabla.slice(0, 4).map(f => f.equipoId)
  const [id1, id2, id3, id4] = top4

  const resSemi1 = simularPlayoff(
    `${campaignSeed}:semi1`, id1, id4,
    ratings.get(id1)!, ratings.get(id4)!
  )
  const resSemi2 = simularPlayoff(
    `${campaignSeed}:semi2`, id2, id3,
    ratings.get(id2)!, ratings.get(id3)!
  )

  const ganSemi1 = ganadorPartido(resSemi1)
  const ganSemi2 = ganadorPartido(resSemi2)

  const posGanSemi1 = top4.indexOf(ganSemi1)
  const posGanSemi2 = top4.indexOf(ganSemi2)
  const [finalLocal, finalVisitante] = posGanSemi1 < posGanSemi2
    ? [ganSemi1, ganSemi2]
    : [ganSemi2, ganSemi1]

  const resFinal = simularPlayoff(
    `${campaignSeed}:final`, finalLocal, finalVisitante,
    ratings.get(finalLocal)!, ratings.get(finalVisitante)!
  )

  const playoffs: PlayoffsResultado = {
    semi1: { idLocal: id1, idVisitante: id4, resultado: resSemi1 },
    semi2: { idLocal: id2, idVisitante: id3, resultado: resSemi2 },
    final: { idLocal: finalLocal, idVisitante: finalVisitante, resultado: resFinal },
    campeonId: ganadorPartido(resFinal),
  }

  return { partidosLiceo, tabla, posicionLiceo, clasificado, playoffs, tablasPorFecha }
}
