'use client'

// CampanaProvider.tsx
// Contexto global de la campaña. Persiste el XV y el progreso en sessionStorage.
// La simulación se computa en memoria (determinística, no persiste).
// La preferencia modoRapido se guarda en localStorage (persiste entre sesiones).

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react'
import type { EstadoCampana, PuestoAsignado, MetricasEquipo, ResultadoCampana } from '@/lib/tipos'
import { simularCampana } from '@/lib/simulacion'

const STORAGE_KEY      = 'historia-william-campana'
const MODO_RAPIDO_KEY  = 'historia-william-modo-rapido'

// ─── Tipos del contexto ──────────────────────────────────────────────────────

interface CampanaContextType {
  /** Estado persistido: XV + seed + fechaRevelada. null antes de hidratar o si no hay XV. */
  estado: EstadoCampana | null
  /** Resultado de la simulación. Siempre derivable de estado. */
  campana: ResultadoCampana | null
  /** true después de intentar leer sessionStorage (incluso si no había datos). */
  isHydrated: boolean
  /** true = mostrar resultado instantáneo sin animación. Persiste entre sesiones. */
  modoRapido: boolean
  /** Guarda el XV y calcula la campaña. Navegar a /campana después. */
  setXV: (seed: string, asignaciones: PuestoAsignado[], metricas: MetricasEquipo) => void
  /** Revela la siguiente fecha de Liceo. */
  avanzarFecha: () => void
  /** Revela todas las fechas de golpe. */
  revelarTodo: () => void
  /** Borra el XV y la campaña. */
  reiniciar: () => void
  /** Cambia y persiste la preferencia de modo rápido. */
  setModoRapido: (v: boolean) => void
}

// ─── Contexto ────────────────────────────────────────────────────────────────

export const CampanaContext = createContext<CampanaContextType | null>(null)

export function useCampana(): CampanaContextType {
  const ctx = useContext(CampanaContext)
  if (!ctx) throw new Error('useCampana debe usarse dentro de CampanaProvider')
  return ctx
}

// ─── Provider ────────────────────────────────────────────────────────────────

export default function CampanaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado]       = useState<EstadoCampana | null>(null)
  const [campana, setCampana]     = useState<ResultadoCampana | null>(null)
  const [isHydrated, setIsHydrated] = useState(false)
  const [modoRapido, setModoRapidoState] = useState(false)

  // Leer sessionStorage y localStorage en el primer render (solo en cliente)
  useEffect(() => {
    // Preferencia de modo rápido
    try {
      if (localStorage.getItem(MODO_RAPIDO_KEY) === 'true') {
        setModoRapidoState(true)
      }
    } catch {}

    // Estado de campaña
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as EstadoCampana
        setEstado(parsed)
        setCampana(simularCampana(parsed.seed, parsed.metricas.ratingEquipo))
      }
    } catch {
      // Datos corruptos: ignorar
    }
    setIsHydrated(true)
  }, [])

  // Escribe en state + sessionStorage
  function persistir(e: EstadoCampana) {
    setEstado(e)
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(e))
    } catch {}
  }

  const setXV = useCallback(
    (seed: string, asignaciones: PuestoAsignado[], metricas: MetricasEquipo) => {
      const e: EstadoCampana = { seed, asignaciones, metricas, fechaRevelada: 0 }
      persistir(e)
      setCampana(simularCampana(seed, metricas.ratingEquipo))
    },
    []
  )

  const avanzarFecha = useCallback(() => {
    setEstado(prev => {
      if (!prev || prev.fechaRevelada >= 13) return prev
      const next = { ...prev, fechaRevelada: prev.fechaRevelada + 1 }
      try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])

  const revelarTodo = useCallback(() => {
    setEstado(prev => {
      if (!prev) return prev
      const next = { ...prev, fechaRevelada: 13 }
      try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])

  const reiniciar = useCallback(() => {
    setEstado(null)
    setCampana(null)
    try { sessionStorage.removeItem(STORAGE_KEY) } catch {}
  }, [])

  const setModoRapido = useCallback((v: boolean) => {
    setModoRapidoState(v)
    try { localStorage.setItem(MODO_RAPIDO_KEY, String(v)) } catch {}
  }, [])

  return (
    <CampanaContext.Provider
      value={{
        estado, campana, isHydrated,
        modoRapido, setModoRapido,
        setXV, avanzarFecha, revelarTodo, reiniciar,
      }}
    >
      {children}
    </CampanaContext.Provider>
  )
}
