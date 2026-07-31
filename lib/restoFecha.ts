// Genera los resultados del "resto de la fecha": los partidos inter-rival
// más relevantes de la misma jornada, para mostrar contexto al usuario.
//
// Usa el mismo seed determinístico que simularCampana, por lo que los
// resultados son idénticos a los del motor principal.

import rivalesData from '@/data/rivales.json'
import type { FilaTabla } from './tipos'
import { simularPar, poresFecha } from './simulacion'

const RIVALES = rivalesData.rivales as Array<{
  id: string
  nombre: string
  corto: string
  rating: number
}>

const ratingMap = new Map<string, number>()
for (const r of RIVALES) ratingMap.set(r.id, r.rating)

const nombreMap = new Map<string, string>()
const cortoMap  = new Map<string, string>()
for (const r of RIVALES) {
  nombreMap.set(r.id, r.nombre)
  cortoMap.set(r.id,  r.corto)
}

export interface ResultadoResto {
  idLocal: string
  idVisitante: string
  cortoLocal: string
  cortoVisitante: string
  puntosLocal: number
  puntosVisitante: number
  /** true si ganó el equipo con menor rating (sorpresa). */
  esSorpresa: boolean
  /** true si alguno de los dos equipos persigue a Liceo (≤ 3 pts debajo). */
  esRelevante: boolean
}

/**
 * Devuelve los 3 partidos inter-rival más interesantes de la fecha N.
 *
 * Criterios de selección (sobre los 6 pares de la fecha):
 *   1. Primero los que involucran equipos a ≤ 3 pts de Liceo en la tabla.
 *   2. Luego por rating combinado (los más "marquee").
 *
 * @param seed          - Seed de la campaña.
 * @param fechaNum      - Número de fecha (1-13).
 * @param tablaActual   - Tabla tras esta fecha (para detectar perseguidores).
 * @param posLiceo      - Posición de Liceo en la tabla.
 */
export function restoFecha(
  seed: string,
  fechaNum: number,
  tablaActual: FilaTabla[],
  posLiceo: number
): ResultadoResto[] {
  const buckets = poresFecha()
  const pares = buckets[fechaNum - 1]  // los 6 pares de esta fecha

  // Puntos de Liceo en la tabla actual
  const LICEO_ID = 'liceo-naval'
  const filaLiceo = tablaActual.find(f => f.equipoId === LICEO_ID)
  const ptsLiceo  = filaLiceo?.puntos ?? 0

  // Generar resultados para los 6 pares
  const resultados = pares.map(({ i, j }) => {
    const [idLocal, idVisitante] = (i + j) % 2 === 0
      ? [RIVALES[i].id, RIVALES[j].id]
      : [RIVALES[j].id, RIVALES[i].id]

    const ratingLocal = ratingMap.get(idLocal) ?? 70
    const ratingVisitante = ratingMap.get(idVisitante) ?? 70

    const r = simularPar(seed, idLocal, idVisitante, ratingLocal, ratingVisitante)

    const ganoLocal = r.puntosLocal > r.puntosVisitante
    const equipoGanador = ganoLocal ? idLocal : idVisitante
    const ratingGanador = ganoLocal ? ratingLocal : ratingVisitante
    const ratingPerdedor = ganoLocal ? ratingVisitante : ratingLocal
    const esSorpresa = ratingGanador < ratingPerdedor - 4

    // Relevante si alguno de los dos persigue a Liceo (están detrás y cerca)
    const filaA = tablaActual.find(f => f.equipoId === idLocal)
    const filaB = tablaActual.find(f => f.equipoId === idVisitante)
    const posA  = tablaActual.findIndex(f => f.equipoId === idLocal) + 1
    const posB  = tablaActual.findIndex(f => f.equipoId === idVisitante) + 1
    const ptsDiff = (pts: number) => ptsLiceo - pts
    const esRelevante = (
      (posA > posLiceo && filaA && ptsDiff(filaA.puntos) <= 3) ||
      (posB > posLiceo && filaB && ptsDiff(filaB.puntos) <= 3) ||
      (posA < posLiceo && posA <= posLiceo - 1) ||
      (posB < posLiceo && posB <= posLiceo - 1)
    )

    return {
      idLocal, idVisitante,
      cortoLocal:  cortoMap.get(idLocal)  ?? idLocal.toUpperCase(),
      cortoVisitante: cortoMap.get(idVisitante) ?? idVisitante.toUpperCase(),
      puntosLocal: r.puntosLocal,
      puntosVisitante: r.puntosVisitante,
      esSorpresa,
      esRelevante,
      // Para ordenar
      _ratingSum: ratingLocal + ratingVisitante,
      _posMin: Math.min(posA, posB),
    }
  })

  // Ordenar: relevantes primero → por posición mínima → por rating combinado
  resultados.sort((a, b) => {
    if (a.esRelevante !== b.esRelevante) return a.esRelevante ? -1 : 1
    if (a._posMin !== b._posMin) return a._posMin - b._posMin
    return b._ratingSum - a._ratingSum
  })

  return resultados.slice(0, 3).map(({ _ratingSum: _, _posMin: __, ...rest }) => rest)
}
