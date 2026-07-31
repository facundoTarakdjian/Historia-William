'use client'

// draft/page.tsx
// Orquesta las 15 rondas del draft con useReducer.
//
// Layout mobile-first (< lg):
//   - Header sticky compacto: rating en vivo + chips BASE/QUÍ/EXP + N/15 + rerolls.
//   - Área principal scrollable: sorteo / lista de jugadores / elección de slot.
//   - Bottom-sheet expandible: cancha (peek = N/15) → cancha completa + lista
//     de puestos con botón "Quitar" por jugador.
//
// Layout desktop (lg+):
//   - Tres columnas: Cancha | Panel central | Scorecard (igual que antes).

import { useReducer, useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { EstadoDraft, MetricasEquipo, PuestoAsignado, Slot } from '@/lib/tipos'
import { crearSeed, seedToNumber } from '@/lib/rng'
import { sortearAnio, plantelDelAnio, asignar, getJugadorById } from '@/lib/draft'
import { construirMapaCamadas, colorParaCamadaEnMapa } from '@/lib/camada'
import { calcularMetricas, deltaParaJugador, DeltaMetricas } from '@/lib/equipo'
import Cancha from '@/components/Cancha'
import PlantelAnio from '@/components/PlantelAnio'
import Scorecard from '@/components/Scorecard'
import SorteoAnio from '@/components/SorteoAnio'
import { useCampana } from '@/components/CampanaProvider'

// ─── Estado inicial ──────────────────────────────────────────────────────────

function estadoInicial(seed: string): EstadoDraft {
  return {
    seed,
    rngState: seedToNumber(seed),
    ronda: 1,
    rerolls: 3,
    anioActual: null,
    asignaciones: [],
    elegidosIds: [],
    fase: 'inicio',
    jugadorPendienteId: null,
    jugadorPendienteAnio: null,
    slotsPendientes: [],
  }
}

// ─── Reducer ─────────────────────────────────────────────────────────────────

type Action =
  | { type: 'INICIAR_RONDA' }
  | { type: 'SORTEO_COMPLETADO' }
  | { type: 'REROLL' }
  | { type: 'ELEGIR_JUGADOR'; jugadorId: string; anio: number }
  | { type: 'ASIGNAR_SLOT'; slot: Slot }
  | { type: 'QUITAR_JUGADOR'; slot: Slot }
  | { type: 'REINICIAR'; seed: string }

function reducer(state: EstadoDraft, action: Action): EstadoDraft {
  switch (action.type) {

    case 'INICIAR_RONDA': {
      if (state.fase !== 'inicio') return state
      const [anio, nuevoRng] = sortearAnio(state.rngState, state.asignaciones, state.elegidosIds)
      return { ...state, rngState: nuevoRng, anioActual: anio, fase: 'sorteando' }
    }

    case 'SORTEO_COMPLETADO': {
      if (state.fase !== 'sorteando') return state
      return { ...state, fase: 'eligiendo' }
    }

    case 'REROLL': {
      if (state.fase !== 'eligiendo' || state.rerolls <= 0) return state
      const [anio, nuevoRng] = sortearAnio(state.rngState, state.asignaciones, state.elegidosIds)
      return {
        ...state,
        rngState: nuevoRng,
        anioActual: anio,
        fase: 'sorteando',
        rerolls: state.rerolls - 1,
      }
    }

    case 'ELEGIR_JUGADOR': {
      if (state.fase !== 'eligiendo') return state
      const { jugadorId, anio } = action
      if (state.elegidosIds.includes(jugadorId)) return state

      const jugador = getJugadorById(jugadorId)
      if (!jugador) return state

      const ocupados = new Set(state.asignaciones.map(a => a.slot))
      const slotsDisponibles = (jugador.slotsElegibles as Slot[]).filter(s => !ocupados.has(s))
      if (slotsDisponibles.length === 0) return state

      if (slotsDisponibles.length === 1) {
        return completarAsignacion(state, jugadorId, anio, slotsDisponibles[0])
      }

      return {
        ...state,
        fase: 'asignando',
        jugadorPendienteId: jugadorId,
        jugadorPendienteAnio: anio,
        slotsPendientes: slotsDisponibles,
      }
    }

    case 'ASIGNAR_SLOT': {
      if (
        state.fase !== 'asignando' ||
        state.jugadorPendienteId === null ||
        state.jugadorPendienteAnio === null
      ) return state
      return completarAsignacion(
        state,
        state.jugadorPendienteId,
        state.jugadorPendienteAnio,
        action.slot
      )
    }

    case 'QUITAR_JUGADOR': {
      const asignacion = state.asignaciones.find(a => a.slot === action.slot)
      if (!asignacion) return state
      const nuevas    = state.asignaciones.filter(a => a.slot !== action.slot)
      const nuevosIds = state.elegidosIds.filter(id => id !== asignacion.jugadorId)
      return {
        ...state,
        asignaciones: nuevas,
        elegidosIds: nuevosIds,
        ronda: nuevas.length + 1,
        anioActual: null,
        fase: 'inicio',
        jugadorPendienteId: null,
        jugadorPendienteAnio: null,
        slotsPendientes: [],
      }
    }

    case 'REINICIAR': {
      return estadoInicial(action.seed)
    }

    default:
      return state
  }
}

// ─── Helper: completar asignación ────────────────────────────────────────────

function completarAsignacion(
  state: EstadoDraft,
  jugadorId: string,
  anio: number,
  slot: Slot
): EstadoDraft {
  const jugador = getJugadorById(jugadorId)
  if (!jugador) return state

  const nuevas = asignar(state.asignaciones, jugador, anio, slot)
  if (!nuevas) return state

  const nuevosIds = [...state.elegidosIds, jugadorId]
  const completo  = nuevas.length === 15

  return {
    ...state,
    asignaciones: nuevas,
    elegidosIds: nuevosIds,
    ronda: completo ? state.ronda : state.ronda + 1,
    anioActual: completo ? state.anioActual : null,
    fase: completo ? 'completo' : 'inicio',
    jugadorPendienteId: null,
    jugadorPendienteAnio: null,
    slotsPendientes: [],
  }
}

// ─── Componente ──────────────────────────────────────────────────────────────

export default function DraftPage() {
  const [state, dispatch] = useReducer(reducer, undefined, () => estadoInicial(crearSeed()))
  const [sheetOpen, setSheetOpen] = useState(false)
  const metricas = calcularMetricas(state.asignaciones)
  const mapadeCamadas = construirMapaCamadas(state.asignaciones.map(a => a.camada))

  const handleSorteoCompletado = useCallback(() => dispatch({ type: 'SORTEO_COMPLETADO' }), [])
  const handleElegirJugador    = useCallback((id: string, anio: number) => dispatch({ type: 'ELEGIR_JUGADOR', jugadorId: id, anio }), [])
  const handleSlotClick        = useCallback((slot: Slot) => dispatch({ type: 'ASIGNAR_SLOT', slot }), [])
  const handleReiniciar        = useCallback(() => dispatch({ type: 'REINICIAR', seed: crearSeed() }), [])
  const handleIniciarRonda     = useCallback(() => dispatch({ type: 'INICIAR_RONDA' }), [])
  const handleReroll           = useCallback(() => dispatch({ type: 'REROLL' }), [])
  const handleQuitarJugador    = useCallback((slot: Slot) => {
    dispatch({ type: 'QUITAR_JUGADOR', slot })
    setSheetOpen(false)
  }, [])

  const deltaFor = useCallback((je: Parameters<typeof deltaParaJugador>[1]) => {
    if (state.anioActual === null) return null
    return deltaParaJugador(state.asignaciones, je, metricas, state.anioActual)
  }, [state.asignaciones, state.anioActual, metricas])

  const plantelActual =
    state.anioActual !== null && (state.fase === 'eligiendo' || state.fase === 'asignando' || state.fase === 'sorteando')
      ? plantelDelAnio(state.anioActual, state.asignaciones, state.elegidosIds)
      : []

  const slotsElegibles = state.fase === 'asignando' ? state.slotsPendientes : []
  const n = state.asignaciones.length

  // Quitar solo durante fases pasivas (no mid-sorteo ni mid-asignación)
  const canQuitar = state.fase === 'inicio' || state.fase === 'eligiendo'

  if (state.fase === 'completo') {
    return <XVConfirmado state={state} metricas={metricas} onReiniciar={handleReiniciar} />
  }

  return (
    <div className="min-h-dvh flex flex-col overflow-hidden">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <HeaderDraft
        metricas={metricas}
        ronda={state.ronda}
        n={n}
        rerolls={state.rerolls}
        seed={state.seed}
      />

      {/* ── Desktop: 3 columnas ────────────────────────────────────────── */}
      <div className="hidden lg:flex flex-1 min-h-0 overflow-hidden">
        <aside
          className="w-[260px] xl:w-[300px] shrink-0 overflow-y-auto p-3"
          style={{ borderRight: '1px solid var(--linea)' }}
        >
          <Cancha
            asignaciones={state.asignaciones}
            mapadeCamadas={mapadeCamadas}
            slotsElegibles={slotsElegibles}
            onSlotClick={state.fase === 'asignando' ? handleSlotClick : undefined}
          />
        </aside>

        <main className="flex-1 min-h-0 flex flex-col overflow-y-auto">
          <PanelCentral
            state={state}
            plantelActual={plantelActual}
            mapadeCamadas={mapadeCamadas}
            onSorteoCompletado={handleSorteoCompletado}
            onElegirJugador={handleElegirJugador}
            onIniciarRonda={handleIniciarRonda}
            onReroll={handleReroll}
            onAsignarSlot={handleSlotClick}
            deltaFor={deltaFor}
          />
        </main>

        <aside
          className="w-[220px] xl:w-[260px] shrink-0 overflow-y-auto py-3"
          style={{ borderLeft: '1px solid var(--linea)' }}
        >
          <Scorecard asignaciones={state.asignaciones} mapadeCamadas={mapadeCamadas} metricas={metricas} />
        </aside>
      </div>

      {/* ── Mobile: columna única + bottom-sheet ───────────────────────── */}
      <div className="lg:hidden flex-1 min-h-0 overflow-y-auto" style={{ paddingBottom: '68px' }}>
        <PanelCentral
          state={state}
          plantelActual={plantelActual}
          mapadeCamadas={mapadeCamadas}
          onSorteoCompletado={handleSorteoCompletado}
          onElegirJugador={handleElegirJugador}
          onIniciarRonda={handleIniciarRonda}
          onReroll={handleReroll}
          onAsignarSlot={handleSlotClick}
          deltaFor={deltaFor}
        />
      </div>

      {/* Bottom-sheet (mobile only) */}
      <div className="lg:hidden">
        <BottomSheet
          isOpen={sheetOpen}
          onToggle={() => setSheetOpen(v => !v)}
          n={n}
          asignaciones={state.asignaciones}
          mapadeCamadas={mapadeCamadas}
          slotsElegibles={slotsElegibles}
          canQuitar={canQuitar}
          onSlotClick={state.fase === 'asignando' ? handleSlotClick : undefined}
          onQuitarJugador={handleQuitarJugador}
        />
      </div>
    </div>
  )
}

// ─── Header compacto (sticky) ────────────────────────────────────────────────

function HeaderDraft({
  metricas, ronda, n, rerolls, seed,
}: {
  metricas: MetricasEquipo
  ronda: number
  n: number
  rerolls: number
  seed: string
}) {
  const hasPlayers = n > 0

  return (
    <header
      className="shrink-0 sticky top-0 z-30"
      style={{ background: 'var(--casco)', borderBottom: '1px solid var(--linea)' }}
    >
      {/* Fila 1: logo | rating+contador (mobile) / logo+ronda+seed+rerolls (desktop) */}
      <div className="flex items-center justify-between px-4 py-2.5">
        <Link
          href="/"
          className="font-inter font-semibold text-sm hover:text-bronce-claro transition-colors"
          style={{ color: '#EDE9E1' }}
        >
          Historia<span style={{ color: '#B08D57' }}>·</span>William
        </Link>

        {/* Desktop: ronda + seed + rerolls */}
        <div className="hidden lg:flex items-center gap-4">
          <span className="font-mono text-xs text-acero">
            RONDA{' '}
            <span style={{ color: '#C9A46A' }}>{Math.min(ronda, 15)}</span>
            /15
          </span>
          <span className="font-mono text-[10px] text-acero opacity-40">{seed}</span>
          <RerollDots rerolls={rerolls} />
        </div>

        {/* Mobile: rating + N/15 */}
        <div className="flex lg:hidden items-center gap-3">
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-[10px] text-acero">RTG</span>
            <span style={{ fontFamily: 'var(--font-archivo)', fontWeight: 800, fontSize: 20, color: '#EDE9E1' }}>
              {hasPlayers ? metricas.ratingEquipo.toFixed(1) : '—'}
            </span>
          </div>
          <div
            className="flex items-baseline gap-0.5 px-2 py-0.5 rounded"
            style={{ background: 'rgba(176,141,87,0.1)', border: '1px solid rgba(176,141,87,0.2)' }}
          >
            <span style={{ fontFamily: 'var(--font-archivo)', fontWeight: 700, fontSize: 16, color: '#C9A46A' }}>{n}</span>
            <span className="font-mono text-xs text-acero">/15</span>
          </div>
        </div>
      </div>

      {/* Fila 2 mobile only: chips de métricas + rerolls */}
      <div className="lg:hidden flex items-center gap-2 px-4 pb-2.5 overflow-x-auto">
        <MetricaChip label="BASE"  value={hasPlayers ? metricas.base.toFixed(1) : '—'} />
        <MetricaChip
          label="QUÍM"
          value={n >= 2 ? `+${metricas.bonusQuimica.toFixed(2)}` : '—'}
          sub="/8"
          inactive={n < 2}
        />
        <MetricaChip
          label="EXP"
          value={n >= 1 ? `+${metricas.bonusExperiencia.toFixed(2)}` : '—'}
          sub="/4"
          inactive={n < 1}
        />

        {/* Rerolls + ronda */}
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <span className="font-mono text-[9px] text-acero opacity-50">R{Math.min(ronda, 15)}</span>
          <RerollDots rerolls={rerolls} small />
        </div>
      </div>
    </header>
  )
}

function MetricaChip({
  label, value, sub, inactive = false,
}: { label: string; value: string; sub?: string; inactive?: boolean }) {
  return (
    <div
      className="flex items-baseline gap-1 px-2 py-1 rounded shrink-0"
      style={{
        background: 'rgba(176,141,87,0.06)',
        border: '1px solid rgba(176,141,87,0.15)',
        opacity: inactive ? 0.4 : 1,
        transition: 'opacity 0.3s',
      }}
    >
      <span className="font-mono text-[9px] text-acero">{label}</span>
      <span className="font-mono text-[11px]" style={{ color: '#C9A46A' }}>{value}</span>
      {sub && <span className="font-mono text-[9px] text-acero">{sub}</span>}
    </div>
  )
}

function RerollDots({ rerolls, small = false }: { rerolls: number; small?: boolean }) {
  const size = small ? 6 : 8
  return (
    <div className="flex items-center gap-1">
      {[...Array(3)].map((_, i) => (
        <div
          key={i}
          aria-hidden="true"
          style={{
            width: size, height: size,
            borderRadius: '50%',
            background: i < rerolls ? '#C9A46A' : 'rgba(140,153,166,0.2)',
            transition: 'background 0.2s',
          }}
        />
      ))}
      {!small && <span className="font-mono text-[10px] text-acero ml-1">rerolls</span>}
    </div>
  )
}

// ─── Bottom Sheet ─────────────────────────────────────────────────────────────

const ETIQUETAS_SHORT: Record<number, string> = {
  1: 'PI', 2: 'H', 3: 'PD', 4: '4°', 5: '5°',
  6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: '11', 12: '12', 13: '13', 14: '14', 15: 'FB',
}

interface BottomSheetProps {
  isOpen: boolean
  onToggle: () => void
  n: number
  asignaciones: PuestoAsignado[]
  mapadeCamadas: Map<number, string>
  slotsElegibles: Slot[]
  canQuitar: boolean
  onSlotClick?: (slot: Slot) => void
  onQuitarJugador: (slot: Slot) => void
}

function BottomSheet({
  isOpen, onToggle, n, asignaciones, mapadeCamadas,
  slotsElegibles, canQuitar, onSlotClick, onQuitarJugador,
}: BottomSheetProps) {
  const PEEK = 60

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40"
          style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(2px)' }}
          onClick={onToggle}
        />
      )}

      {/* Sheet */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 flex flex-col"
        style={{
          background: '#091E35',
          borderTop: '1.5px solid rgba(176,141,87,0.22)',
          borderRadius: '14px 14px 0 0',
          maxHeight: '86dvh',
          transform: isOpen ? 'translateY(0)' : `translateY(calc(100% - ${PEEK}px))`,
          transition: 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)',
          boxShadow: isOpen ? '0 -8px 40px rgba(0,0,0,0.4)' : '0 -2px 10px rgba(0,0,0,0.2)',
        }}
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen || undefined}
        aria-label="Cancha y dotación"
      >
        {/* Peek / handle */}
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center w-full px-4 shrink-0 focus-visible:outline-none"
          style={{ height: PEEK }}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Cerrar cancha' : 'Ver cancha y dotación'}
        >
          {/* Grabber */}
          <div
            aria-hidden="true"
            style={{ width: 36, height: 4, borderRadius: 2, background: 'rgba(176,141,87,0.25)', flexShrink: 0 }}
          />

          {/* Label */}
          <span
            className="font-mono text-sm mx-auto"
            style={{ color: n > 0 ? '#C9A46A' : '#8C99A6' }}
          >
            {n}/15 en cancha
          </span>

          {/* Arrow */}
          <span
            aria-hidden="true"
            style={{
              color: '#8C99A6',
              fontSize: 10,
              transform: isOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.3s',
              flexShrink: 0,
            }}
          >
            ▲
          </span>
        </button>

        {/* Expanded content */}
        <div
          className="flex-1 overflow-y-auto"
          style={{ display: isOpen ? 'block' : 'none' }}
          aria-hidden={!isOpen}
        >
          {/* Cancha compacta centrada */}
          <div
            style={{ maxWidth: 300, margin: '0 auto', padding: '4px 12px 16px' }}
          >
            <Cancha
              asignaciones={asignaciones}
              mapadeCamadas={mapadeCamadas}
              slotsElegibles={slotsElegibles}
              onSlotClick={onSlotClick}
            />
          </div>

          {/* Separador */}
          <div style={{ height: 1, background: 'rgba(237,233,225,0.07)', margin: '0 16px 12px' }} />

          {/* Lista de puestos */}
          <p
            className="font-mono text-[9px] tracking-[0.25em] uppercase px-4 pb-2"
            style={{ color: '#8C99A6' }}
          >
            Dotación {canQuitar && n > 0 ? '· toque ✕ para quitar' : ''}
          </p>

          <SheetSlotList
            asignaciones={asignaciones}
            mapadeCamadas={mapadeCamadas}
            canQuitar={canQuitar}
            onQuitar={onQuitarJugador}
          />

          <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 20px)' }} />
        </div>
      </div>
    </>
  )
}

function SheetSlotList({
  asignaciones, mapadeCamadas, canQuitar, onQuitar,
}: {
  asignaciones: PuestoAsignado[]
  mapadeCamadas: Map<number, string>
  canQuitar: boolean
  onQuitar: (slot: Slot) => void
}) {
  const asignMap = new Map(asignaciones.map(a => [a.slot, a]))

  return (
    <div>
      {(Array.from({ length: 15 }, (_, i) => (i + 1) as Slot)).map(slot => {
        const a     = asignMap.get(slot)
        const color = a ? colorParaCamadaEnMapa(a.camada, mapadeCamadas) : null

        return (
          <div
            key={slot}
            className="flex items-center gap-2.5 px-4"
            style={{
              height: 44,
              borderBottom: '1px solid rgba(237,233,225,0.04)',
              background: a ? 'transparent' : 'transparent',
            }}
          >
            {/* Barra de camada */}
            <div
              aria-hidden="true"
              style={{ width: 3, height: 22, borderRadius: 2, flexShrink: 0, background: color ?? 'rgba(140,153,166,0.12)' }}
            />

            {/* Slot + posición */}
            <span className="font-mono text-[10px] text-acero w-5 text-right shrink-0">{slot}</span>
            <span className="font-inter text-[10px] text-acero w-6 shrink-0">{ETIQUETAS_SHORT[slot]}</span>

            {a ? (
              <>
                {/* Nombre (apellido) */}
                <span className="font-inter text-sm text-hueso truncate flex-1">
                  {a.nombre.split(' ').slice(-1)[0]}
                </span>
                {/* Año */}
                <span className="font-mono text-[10px] text-acero shrink-0">{a.anio}</span>
                {/* Rating */}
                <span
                  className="font-mono text-sm font-bold shrink-0 w-8 text-right"
                  style={{ color: '#C9A46A' }}
                >
                  {a.rating}
                </span>

                {/* Botón quitar */}
                {canQuitar ? (
                  <button
                    type="button"
                    onClick={() => onQuitar(slot)}
                    className="shrink-0 w-7 h-7 flex items-center justify-center rounded-full transition-colors active:scale-90 focus-visible:outline-none focus-visible:ring-1"
                    style={{
                      background: 'rgba(232,84,78,0.10)',
                      border: '1px solid rgba(232,84,78,0.22)',
                      flexShrink: 0,
                    }}
                    aria-label={`Quitar a ${a.nombre} del puesto ${slot}`}
                  >
                    <span className="font-mono text-xs" style={{ color: '#E8544E', lineHeight: 1 }}>✕</span>
                  </button>
                ) : (
                  <div style={{ width: 28, flexShrink: 0 }} />
                )}
              </>
            ) : (
              <span className="font-inter text-xs text-acero opacity-25 flex-1">—</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── Panel central ───────────────────────────────────────────────────────────

interface PanelProps {
  state: EstadoDraft
  plantelActual: ReturnType<typeof plantelDelAnio>
  mapadeCamadas: Map<number, string>
  onSorteoCompletado: () => void
  onElegirJugador: (id: string, anio: number) => void
  onIniciarRonda: () => void
  onReroll: () => void
  onAsignarSlot: (slot: Slot) => void
  deltaFor?: (je: Parameters<typeof deltaParaJugador>[1]) => DeltaMetricas | null
}

function PanelCentral({
  state, plantelActual, mapadeCamadas,
  onSorteoCompletado, onElegirJugador,
  onIniciarRonda, onReroll, onAsignarSlot,
  deltaFor,
}: PanelProps) {
  const { fase, anioActual, rerolls, slotsPendientes, jugadorPendienteId } = state

  if (fase === 'sorteando' && anioActual !== null) {
    return (
      <div className="flex flex-col min-h-[60svh] lg:flex-1 lg:min-h-0 justify-center">
        <SorteoAnio anio={anioActual} onCompleto={onSorteoCompletado} />
      </div>
    )
  }

  if (fase === 'inicio') {
    return (
      <div className="flex flex-col items-center justify-center gap-6 px-8 py-16 lg:flex-1 lg:py-8">
        <p className="font-mono text-xs text-acero tracking-widest uppercase">
          Ronda {state.ronda} de 15
        </p>
        <button
          type="button"
          onClick={onIniciarRonda}
          className="px-8 py-4 font-inter font-semibold text-sm tracking-wide rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro active:scale-95"
          style={{
            background: '#0D2D4A',
            color: '#EDE9E1',
            border: '1px solid rgba(176,141,87,0.4)',
          }}
        >
          Sortear año
        </button>
      </div>
    )
  }

  if (fase === 'eligiendo' && anioActual !== null) {
    return (
      <div className="flex flex-col">
        {/* Subheader del año */}
        <div
          className="flex items-center justify-between px-4 py-2.5 sticky top-0 z-10 shrink-0"
          style={{ borderBottom: '1px solid var(--linea)', background: 'var(--casco)' }}
        >
          <div className="flex items-baseline gap-2">
            <span style={{ fontFamily: 'var(--font-archivo)', fontWeight: 700, fontSize: 20, color: '#C9A46A' }}>
              {anioActual}
            </span>
            <span className="font-inter text-xs text-acero">
              — {plantelActual.length} jugadores
            </span>
          </div>

          <button
            type="button"
            onClick={onReroll}
            disabled={rerolls <= 0}
            className="flex items-center gap-2 px-3 py-1.5 rounded text-xs font-inter font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-bronce-claro disabled:opacity-30 disabled:cursor-not-allowed active:opacity-70"
            style={{
              background: 'rgba(176,141,87,0.1)',
              border: '1px solid rgba(176,141,87,0.25)',
              color: rerolls > 0 ? '#C9A46A' : '#8C99A6',
            }}
          >
            Otro año
            <span className="font-mono text-[10px] text-acero">({rerolls})</span>
          </button>
        </div>

        {/* Lista de jugadores */}
        <div className="px-4 py-2">
          <PlantelAnio
            plantel={plantelActual}
            anio={anioActual}
            mapadeCamadas={mapadeCamadas}
            onElegir={onElegirJugador}
            deltaFor={deltaFor}
          />
        </div>
      </div>
    )
  }

  if (fase === 'asignando' && jugadorPendienteId !== null) {
    const jugador = getJugadorById(jugadorPendienteId)
    return (
      <div className="flex flex-col items-center justify-center gap-6 px-8 py-16 text-center lg:flex-1 lg:py-8">
        <p className="font-mono text-xs text-acero tracking-widest uppercase">
          ¿En qué puesto va?
        </p>
        <p className="font-inter text-hueso text-lg font-semibold">
          {jugador?.nombre ?? jugadorPendienteId}
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          {slotsPendientes.map(slot => (
            <SlotButton key={slot} slot={slot} onClick={() => onAsignarSlot(slot)} />
          ))}
        </div>
        <p className="font-inter text-xs text-acero opacity-50 max-w-xs">
          También podés tocar el puesto directamente en la cancha ↓
        </p>
      </div>
    )
  }

  return null
}

// ─── Botón de slot ───────────────────────────────────────────────────────────

const ETIQUETAS_SLOT_LARGO: Record<number, string> = {
  1: 'Pilar izq', 2: 'Hooker', 3: 'Pilar der',
  4: 'Segunda',   5: 'Segunda',
  6: 'Ala',       7: 'Ala',    8: 'Octavo',
  9: 'Medio',     10: 'Apertura',
  11: 'Wing',     12: 'Centro', 13: 'Centro', 14: 'Wing',
  15: 'Fullback',
}

function SlotButton({ slot, onClick }: { slot: Slot; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1 px-5 py-3 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro active:scale-95"
      style={{ background: '#0D2D4A', border: '1.5px solid #B08D57', minWidth: 80 }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#123454' }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '#0D2D4A' }}
    >
      <span style={{ fontFamily: 'var(--font-archivo)', fontWeight: 700, fontSize: 20, color: '#EDE9E1' }}>
        {slot}
      </span>
      <span className="font-inter text-[10px] text-acero">{ETIQUETAS_SLOT_LARGO[slot]}</span>
    </button>
  )
}

// ─── XV Confirmado ───────────────────────────────────────────────────────────

const ETIQUETAS_XV: Record<number, string> = {
  1: 'PILAR IZQ', 2: 'HOOKER', 3: 'PILAR DER',
  4: 'SEGUNDA',   5: 'SEGUNDA',
  6: 'ALA',       7: 'ALA',    8: 'OCTAVO',
  9: 'MEDIO',     10: 'APERTURA',
  11: 'WING',     12: 'CENTRO', 13: 'CENTRO', 14: 'WING',
  15: 'FULLBACK',
}

function XVConfirmado({ state, metricas, onReiniciar }: {
  state: EstadoDraft
  metricas: MetricasEquipo
  onReiniciar: () => void
}) {
  const { setXV } = useCampana()
  const router = useRouter()
  const sorted = [...state.asignaciones].sort((a, b) => a.slot - b.slot)
  const mapadeCamadas = construirMapaCamadas(state.asignaciones.map(a => a.camada))

  const handleJugarCampana = () => {
    setXV(state.seed, state.asignaciones, metricas)
    router.push('/campana')
  }

  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-12 gap-8" style={{ maxWidth: 540, margin: '0 auto' }}>
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="font-mono text-xs text-acero tracking-[0.3em] uppercase">
          Rol de tripulación · 2013
        </p>
        <h2 style={{ fontFamily: 'var(--font-archivo)', fontWeight: 700, fontSize: 'clamp(2rem, 6vw, 3rem)', color: '#EDE9E1', letterSpacing: '-0.02em' }}>
          XV Confirmado
        </h2>
        <p className="font-mono text-lg" style={{ color: '#C9A46A' }}>
          {metricas.ratingEquipo.toFixed(1)}
        </p>
      </div>

      <div className="flex gap-8 flex-wrap justify-center">
        <Metrica label="BASE"       valor={metricas.base.toFixed(1)} />
        <Metrica label="QUÍMICA"    valor={`+${metricas.bonusQuimica.toFixed(2)}`} sub="/8" />
        <Metrica label="EXPERIENCIA" valor={`+${metricas.bonusExperiencia.toFixed(2)}`} sub="/4" />
      </div>

      <div className="w-full rounded-lg overflow-hidden" style={{ border: '1px solid var(--linea)' }}>
        <div
          className="grid px-4 py-2"
          style={{ gridTemplateColumns: '20px 32px 1fr 52px 44px 36px', background: '#0D2D4A', borderBottom: '1px solid var(--linea)' }}
        >
          {['#', 'POS', 'JUGADOR', 'CAMADA', 'CAPS', 'RTG'].map(h => (
            <span key={h} className="font-mono text-[10px] text-acero">{h}</span>
          ))}
        </div>

        {sorted.map(a => {
          const color = colorParaCamadaEnMapa(a.camada, mapadeCamadas)
          return (
            <div
              key={a.slot}
              className="grid items-center px-4 py-2.5 relative"
              style={{ gridTemplateColumns: '20px 32px 1fr 52px 44px 36px', borderBottom: '1px solid rgba(237,233,225,0.04)' }}
            >
              <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: '10%', width: 3, height: '80%', background: color, borderRadius: '0 2px 2px 0' }} />
              <span className="font-mono text-xs text-acero">{a.slot}</span>
              <span className="font-inter text-[10px] text-acero">{ETIQUETAS_XV[a.slot]}</span>
              <span className="font-inter text-sm text-hueso truncate">{a.nombre}</span>
              <span className="font-mono text-xs text-bronce-claro text-right">{a.camada}</span>
              <span className="font-mono text-xs text-bronce-claro text-right">{a.capsAcum}</span>
              <span className="font-mono text-sm text-hueso font-bold text-right">{a.rating}</span>
            </div>
          )
        })}
      </div>

      <p className="font-mono text-xs text-acero opacity-50">
        seed: <span className="text-bronce-claro opacity-100">{state.seed}</span>
      </p>

      <div className="flex gap-3 flex-wrap justify-center">
        <button
          type="button"
          onClick={onReiniciar}
          className="px-6 py-3 rounded font-inter font-semibold text-sm tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
          style={{ background: 'transparent', border: '1px solid rgba(176,141,87,0.35)', color: '#8C99A6' }}
        >
          Nuevo draft
        </button>
        <button
          type="button"
          onClick={handleJugarCampana}
          className="px-6 py-3 rounded font-inter font-semibold text-sm tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
          style={{ background: '#0D2D4A', border: '1px solid rgba(176,141,87,0.4)', color: '#EDE9E1' }}
        >
          Jugar campaña
        </button>
      </div>
    </div>
  )
}

function Metrica({ label, valor, sub }: { label: string; valor: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="font-mono text-[10px] text-acero tracking-widest">{label}</span>
      <span className="font-mono text-lg" style={{ color: '#C9A46A' }}>
        {valor}
        {sub && <span className="text-acero text-xs">{sub}</span>}
      </span>
    </div>
  )
}
