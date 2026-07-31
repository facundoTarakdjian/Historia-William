'use client'

// PantallaPlayoffs.tsx
// Vista full-screen de playoffs. Máquina de estados:
//
//   bracket  →  pre-semi1  →  reveal-semi1  ─┐
//            └──────────────────────────────┘ (vuelta al bracket con semi1 jugada)
//   bracket  →  pre-semi2  →  reveal-semi2  ─┐
//            └──────────────────────────────┘ (vuelta al bracket con semi2 jugada)
//   bracket  →  pre-final  →  reveal-final  →  campeon
//
// En modoRapido: los pasos pre-* y reveal-* se saltan; el bracket se actualiza
// directamente al tocar "Jugar".

import { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'
import RevealPartido from './RevealPartido'
import { TarjetaCampana, compartirTarjeta } from './TarjetaCampana'
import { generarSecuenciaEventos } from '@/lib/secuenciaEventos'
import rivalesData from '@/data/rivales.json'
import type {
  PlayoffsResultado,
  PuestoAsignado,
  FilaTabla,
  ResultadoPartido,
  MetricasEquipo,
} from '@/lib/tipos'

// ─── Lookups ─────────────────────────────────────────────────────────────────

const LICEO_ID     = 'liceo-naval'
const LICEO_CORTO  = 'LIC'
const LICEO_NOMBRE = 'Liceo Naval'

const teamNombre = new Map<string, string>([[LICEO_ID, LICEO_NOMBRE]])
const teamCorto  = new Map<string, string>([[LICEO_ID, LICEO_CORTO]])
for (const r of rivalesData.rivales) {
  teamNombre.set(r.id, r.nombre)
  teamCorto.set(r.id,  r.corto)
}

// ─── Colores ─────────────────────────────────────────────────────────────────

const C = {
  bronce:      '#B08D57',
  bronceClaor: '#C9A46A',
  verde:       '#6CC96E',
  rojo:        '#E8544E',
  acero:       '#8C99A6',
  hueso:       '#EDE9E1',
  panel:       '#0D2D4A',
  linea:       'rgba(237,233,225,0.10)',
} as const

// ─── Tipos ───────────────────────────────────────────────────────────────────

type Llave = 'semi1' | 'semi2' | 'final'
type EtapaPlayoffs = 'bracket' | `pre-${Llave}` | `reveal-${Llave}` | 'campeon'

// ─── Helper: ganador de un partido ───────────────────────────────────────────

function ganadorDe(r: ResultadoPartido, idLocal: string, idVisitante: string): string {
  return r.puntosLocal >= r.puntosVisitante ? idLocal : idVisitante
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface Props {
  playoffs: PlayoffsResultado
  tabla: FilaTabla[]
  posicionLiceo: number
  plantel: PuestoAsignado[]
  seed: string
  modoRapido: boolean
  metricas: MetricasEquipo
  /** Ir a la vista de tabla final / acciones post-campaña. */
  onVerTablaFinal: () => void
  /** Reiniciar campaña. */
  onReinicio: () => void
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function PantallaPlayoffs({
  playoffs,
  tabla,
  posicionLiceo,
  plantel,
  seed,
  modoRapido,
  metricas,
  onVerTablaFinal,
  onReinicio,
}: Props) {
  const [etapa, setEtapa] = useState<EtapaPlayoffs>('bracket')
  const [semi1Jugada, setSemi1Jugada] = useState(false)
  const [semi2Jugada, setSemi2Jugada] = useState(false)

  // Derived
  const top4 = tabla.slice(0, 4).map(f => f.equipoId)
  const posicion = useCallback((id: string) => top4.indexOf(id) + 1, [top4])

  const ganadorSemi1 = ganadorDe(playoffs.semi1.resultado, playoffs.semi1.idLocal, playoffs.semi1.idVisitante)
  const ganadorSemi2 = ganadorDe(playoffs.semi2.resultado, playoffs.semi2.idLocal, playoffs.semi2.idVisitante)
  const campeonId    = playoffs.campeonId

  // ── Handlers ───────────────────────────────────────────────────────────────

  const jugarLlave = useCallback((llave: Llave) => {
    if (modoRapido) {
      if (llave === 'semi1') { setSemi1Jugada(true); return }
      if (llave === 'semi2') { setSemi2Jugada(true); return }
      if (llave === 'final') { setEtapa('campeon'); return }
    }
    setEtapa(`pre-${llave}`)
  }, [modoRapido])

  const handleRevealComplete = useCallback((llave: Llave) => {
    if (llave === 'semi1') { setSemi1Jugada(true); setEtapa('bracket') }
    else if (llave === 'semi2') { setSemi2Jugada(true); setEtapa('bracket') }
    else { setEtapa('campeon') }
  }, [])

  // ── Determinar llave activa en el bracket ─────────────────────────────────

  const llaveActiva: Llave | null =
    !semi1Jugada ? 'semi1' :
    !semi2Jugada ? 'semi2' :
    etapa !== 'campeon' ? 'final' :
    null

  // ── Router de vistas ──────────────────────────────────────────────────────

  if (etapa === 'campeon') {
    return (
      <VistaCampeon
        campeonId={campeonId}
        playoffs={playoffs}
        posicionLiceo={posicionLiceo}
        tabla={tabla}
        plantel={plantel}
        metricas={metricas}
        onVerTablaFinal={onVerTablaFinal}
        onReinicio={onReinicio}
      />
    )
  }

  if (etapa === 'pre-semi1') {
    return (
      <VistaPreLlave
        llave="semi1"
        idLocal={playoffs.semi1.idLocal}
        idVisitante={playoffs.semi1.idVisitante}
        pos1={posicion(playoffs.semi1.idLocal)}
        pos2={posicion(playoffs.semi1.idVisitante)}
        modoRapido={modoRapido}
        onJugar={() => setEtapa('reveal-semi1')}
        onSaltar={() => { setSemi1Jugada(true); setEtapa('bracket') }}
      />
    )
  }

  if (etapa === 'pre-semi2') {
    return (
      <VistaPreLlave
        llave="semi2"
        idLocal={playoffs.semi2.idLocal}
        idVisitante={playoffs.semi2.idVisitante}
        pos1={posicion(playoffs.semi2.idLocal)}
        pos2={posicion(playoffs.semi2.idVisitante)}
        modoRapido={modoRapido}
        onJugar={() => setEtapa('reveal-semi2')}
        onSaltar={() => { setSemi2Jugada(true); setEtapa('bracket') }}
      />
    )
  }

  if (etapa === 'pre-final') {
    return (
      <VistaPreLlave
        llave="final"
        idLocal={playoffs.final.idLocal}
        idVisitante={playoffs.final.idVisitante}
        pos1={posicion(playoffs.final.idLocal)}
        pos2={posicion(playoffs.final.idVisitante)}
        modoRapido={modoRapido}
        onJugar={() => setEtapa('reveal-final')}
        onSaltar={() => setEtapa('campeon')}
      />
    )
  }

  if (etapa === 'reveal-semi1') {
    return (
      <VistaRevealLlave
        llave="semi1"
        partido={playoffs.semi1}
        plantel={plantel}
        seed={seed}
        modoRapido={modoRapido}
        onComplete={() => handleRevealComplete('semi1')}
      />
    )
  }

  if (etapa === 'reveal-semi2') {
    return (
      <VistaRevealLlave
        llave="semi2"
        partido={playoffs.semi2}
        plantel={plantel}
        seed={seed}
        modoRapido={modoRapido}
        onComplete={() => handleRevealComplete('semi2')}
      />
    )
  }

  if (etapa === 'reveal-final') {
    return (
      <VistaRevealLlave
        llave="final"
        partido={playoffs.final}
        plantel={plantel}
        seed={seed}
        modoRapido={modoRapido}
        onComplete={() => handleRevealComplete('final')}
      />
    )
  }

  // ── Vista bracket (default) ───────────────────────────────────────────────

  return (
    <VistaBracket
      playoffs={playoffs}
      semi1Jugada={semi1Jugada}
      semi2Jugada={semi2Jugada}
      ganadorSemi1={ganadorSemi1}
      ganadorSemi2={ganadorSemi2}
      posicion={posicion}
      llaveActiva={llaveActiva}
      onJugar={jugarLlave}
    />
  )
}

// ─── VISTA BRACKET ────────────────────────────────────────────────────────────

function VistaBracket({
  playoffs,
  semi1Jugada,
  semi2Jugada,
  ganadorSemi1,
  ganadorSemi2,
  posicion,
  llaveActiva,
  onJugar,
}: {
  playoffs: PlayoffsResultado
  semi1Jugada: boolean
  semi2Jugada: boolean
  ganadorSemi1: string
  ganadorSemi2: string
  posicion: (id: string) => number
  llaveActiva: Llave | null
  onJugar: (llave: Llave) => void
}) {
  const finalLocal = playoffs.final.idLocal
  const finalVis   = playoffs.final.idVisitante

  const labelBtn = !semi1Jugada ? 'Jugar Semifinal 1 ▶'
    : !semi2Jugada ? 'Jugar Semifinal 2 ▶'
    : 'Jugar la Final ▶'

  const handleBtn = () => {
    if (!semi1Jugada) onJugar('semi1')
    else if (!semi2Jugada) onJugar('semi2')
    else onJugar('final')
  }

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      <div className="px-4 py-6 flex flex-col gap-5">

        {/* Cabecera */}
        <div className="text-center">
          <p className="font-mono text-[9px] tracking-[0.3em] uppercase mb-1" style={{ color: C.acero }}>
            Top 14 URBA 2013
          </p>
          <p
            className="font-archivo"
            style={{ fontSize: 28, fontWeight: 800, color: C.bronceClaor, letterSpacing: '-0.5px' }}
          >
            PLAYOFFS
          </p>
        </div>

        {/* Semi 1 */}
        <LlaveCard
          label="SEMIFINAL 1"
          sublabel={`${posicion(playoffs.semi1.idLocal)}° vs ${posicion(playoffs.semi1.idVisitante)}°`}
          idLocal={playoffs.semi1.idLocal}
          idVisitante={playoffs.semi1.idVisitante}
          pos1={posicion(playoffs.semi1.idLocal)}
          pos2={posicion(playoffs.semi1.idVisitante)}
          estado={semi1Jugada ? 'jugado' : llaveActiva === 'semi1' ? 'activo' : 'pendiente'}
          resultado={semi1Jugada ? playoffs.semi1.resultado : undefined}
          ganadorId={semi1Jugada ? ganadorSemi1 : undefined}
        />

        {/* Conector visual */}
        <Conector mostrarGanador={semi1Jugada ? ganadorSemi1 : null} />

        {/* Semi 2 */}
        <LlaveCard
          label="SEMIFINAL 2"
          sublabel={`${posicion(playoffs.semi2.idLocal)}° vs ${posicion(playoffs.semi2.idVisitante)}°`}
          idLocal={playoffs.semi2.idLocal}
          idVisitante={playoffs.semi2.idVisitante}
          pos1={posicion(playoffs.semi2.idLocal)}
          pos2={posicion(playoffs.semi2.idVisitante)}
          estado={semi2Jugada ? 'jugado' : semi1Jugada && llaveActiva === 'semi2' ? 'activo' : 'pendiente'}
          resultado={semi2Jugada ? playoffs.semi2.resultado : undefined}
          ganadorId={semi2Jugada ? ganadorSemi2 : undefined}
        />

        {/* Conector visual */}
        <Conector mostrarGanador={semi2Jugada ? ganadorSemi2 : null} />

        {/* Final */}
        <LlaveCard
          label="FINAL"
          sublabel=""
          idLocal={semi1Jugada ? finalLocal : null}
          idVisitante={semi2Jugada ? finalVis   : null}
          placeholderLocal={!semi1Jugada ? `Ganador S1` : undefined}
          placeholderVis={!semi2Jugada ? `Ganador S2` : undefined}
          pos1={posicion(finalLocal)}
          pos2={posicion(finalVis)}
          estado={
            llaveActiva === 'final' && semi1Jugada && semi2Jugada ? 'activo' :
            llaveActiva === null ? 'jugado' :
            'pendiente'
          }
          resultado={llaveActiva === null ? playoffs.final.resultado : undefined}
          ganadorId={llaveActiva === null ? playoffs.campeonId : undefined}
          esFinal
        />

      </div>

      {/* Botón acción */}
      <div className="px-4 pb-8 mt-auto">
        {llaveActiva !== null && (
          <button
            type="button"
            onClick={handleBtn}
            className="w-full py-5 rounded-2xl font-inter text-lg font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
            style={{
              background: llaveActiva === 'final'
                ? 'linear-gradient(135deg, rgba(176,141,87,0.2) 0%, rgba(176,141,87,0.08) 100%)'
                : 'linear-gradient(135deg, #0D2D4A 0%, #123454 100%)',
              border: `2px solid ${llaveActiva === 'final' ? C.bronce : 'rgba(176,141,87,0.5)'}`,
              color: C.hueso,
            }}
          >
            {labelBtn}
          </button>
        )}
      </div>
      <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 16px)' }} />
    </div>
  )
}

// ─── Conector entre llaves ────────────────────────────────────────────────────

function Conector({ mostrarGanador }: { mostrarGanador: string | null }) {
  return (
    <div className="flex flex-col items-center gap-1 py-1" aria-hidden="true">
      <div style={{ width: 1, height: 16, background: 'rgba(176,141,87,0.2)' }} />
      {mostrarGanador && (
        <span className="font-mono text-[9px] tracking-wider" style={{ color: C.bronceClaor }}>
          {teamCorto.get(mostrarGanador) ?? '???'} avanza
        </span>
      )}
      <div style={{ width: 1, height: 16, background: 'rgba(176,141,87,0.2)' }} />
    </div>
  )
}

// ─── Card de llave en el bracket ─────────────────────────────────────────────

function LlaveCard({
  label,
  sublabel,
  idLocal,
  idVisitante,
  placeholderLocal,
  placeholderVis,
  pos1,
  pos2,
  estado,
  resultado,
  ganadorId,
  esFinal = false,
}: {
  label: string
  sublabel: string
  idLocal: string | null
  idVisitante: string | null
  placeholderLocal?: string
  placeholderVis?: string
  pos1: number
  pos2: number
  estado: 'pendiente' | 'activo' | 'jugado'
  resultado?: ResultadoPartido
  ganadorId?: string
  esFinal?: boolean
}) {
  const esActivo  = estado === 'activo'
  const esJugado  = estado === 'jugado'
  const esPend    = estado === 'pendiente'

  const borderColor = esActivo ? C.bronce : esJugado ? 'rgba(176,141,87,0.2)' : 'rgba(237,233,225,0.06)'
  const bgCard      = esActivo ? 'rgba(176,141,87,0.05)' : 'transparent'

  const rows = [
    {
      id: idLocal,
      placeholder: placeholderLocal,
      pos: pos1,
      pts: resultado?.puntosLocal,
      esGanador: ganadorId === idLocal,
    },
    {
      id: idVisitante,
      placeholder: placeholderVis,
      pos: pos2,
      pts: resultado?.puntosVisitante,
      esGanador: ganadorId === idVisitante,
    },
  ]

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        border: `${esActivo ? 1.5 : 1}px solid ${borderColor}`,
        background: bgCard,
        boxShadow: esActivo ? `0 0 24px rgba(176,141,87,0.12)` : 'none',
      }}
    >
      {/* Cabecera */}
      <div
        className="flex items-center justify-between px-4 py-2.5"
        style={{
          background: esActivo
            ? 'rgba(176,141,87,0.10)'
            : esJugado
            ? 'rgba(176,141,87,0.04)'
            : 'rgba(13,45,74,0.6)',
          borderBottom: `1px solid ${borderColor}`,
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="font-mono text-[10px] tracking-widest font-bold"
            style={{ color: esActivo ? C.bronceClaor : esJugado ? C.bronceClaor : C.acero }}
          >
            {label}
          </span>
          {sublabel && (
            <span className="font-mono text-[9px]" style={{ color: 'rgba(140,153,166,0.5)' }}>
              {sublabel}
            </span>
          )}
        </div>

        {/* Badge estado */}
        {esActivo && (
          <span
            className="font-mono text-[8px] tracking-widest px-2 py-0.5 rounded-full"
            style={{
              background: 'rgba(176,141,87,0.2)',
              border: `1px solid rgba(176,141,87,0.4)`,
              color: C.bronceClaor,
            }}
          >
            ▶ EN JUEGO
          </span>
        )}
        {esJugado && (
          <span className="font-mono text-[10px]" style={{ color: C.verde }}>✓</span>
        )}
        {esPend && (
          <span className="font-mono text-[9px]" style={{ color: 'rgba(140,153,166,0.3)' }}>
            pendiente
          </span>
        )}
      </div>

      {/* Filas de equipos */}
      {rows.map((row, i) => {
        const esLiceo   = row.id === LICEO_ID
        const esPerdedor = esJugado && !row.esGanador
        const colorNombre = esLiceo
          ? C.bronceClaor
          : row.esGanador
          ? C.hueso
          : esPend || esActivo
          ? C.hueso
          : C.acero

        return (
          <div
            key={i}
            className="flex items-center gap-3 px-4 py-4"
            style={{
              borderBottom: i === 0 ? `1px solid ${borderColor}` : 'none',
              opacity: esPerdedor ? 0.35 : 1,
              background: row.esGanador && esJugado
                ? (esLiceo ? 'rgba(176,141,87,0.06)' : 'rgba(108,201,110,0.04)')
                : 'transparent',
              transition: 'opacity 0.4s',
            }}
          >
            {/* Posición de fase regular */}
            <span
              className="font-mono text-xs w-5 shrink-0 text-center"
              style={{ color: C.acero }}
            >
              {row.pos}°
            </span>

            {/* Nombre */}
            <div className="flex-1 min-w-0">
              <span
                className="font-inter font-semibold text-sm truncate block"
                style={{ color: colorNombre }}
              >
                {row.id
                  ? teamNombre.get(row.id) ?? row.id
                  : row.placeholder ?? '???'}
                {esLiceo && (
                  <span className="font-mono text-[9px] ml-1.5" style={{ color: C.bronce, opacity: 0.7 }}>
                    ★
                  </span>
                )}
              </span>
              <span className="font-mono text-[9px]" style={{ color: C.acero }}>
                {row.id ? teamCorto.get(row.id) ?? '' : ''}
              </span>
            </div>

            {/* Marcador */}
            {esJugado && row.pts !== undefined ? (
              <span
                className="font-archivo font-bold shrink-0"
                style={{
                  fontSize: 32,
                  lineHeight: 1,
                  color: row.esGanador ? C.hueso : C.acero,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {row.pts}
              </span>
            ) : (
              <span
                className="font-mono text-xl shrink-0"
                style={{ color: esActivo ? 'rgba(176,141,87,0.3)' : 'rgba(140,153,166,0.15)' }}
              >
                —
              </span>
            )}

            {/* Flecha ganador */}
            {row.esGanador && esJugado && (
              <span className="font-mono text-xs shrink-0" style={{ color: C.verde }}>
                ▸
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── VISTA PRE-LLAVE ──────────────────────────────────────────────────────────

function VistaPreLlave({
  llave,
  idLocal,
  idVisitante,
  pos1,
  pos2,
  modoRapido,
  onJugar,
  onSaltar,
}: {
  llave: Llave
  idLocal: string
  idVisitante: string
  pos1: number
  pos2: number
  modoRapido: boolean
  onJugar: () => void
  onSaltar: () => void
}) {
  const esFinal    = llave === 'final'
  const labelLlave = llave === 'semi1' ? 'SEMIFINAL 1' : llave === 'semi2' ? 'SEMIFINAL 2' : 'FINAL'
  const sublabel   = esFinal ? `${pos1}° vs ${pos2}°` : `${pos1}° vs ${pos2}° · fase regular`
  const liceoEnPartido = idLocal === LICEO_ID || idVisitante === LICEO_ID

  return (
    <div className="flex flex-col flex-1 px-4 py-6 gap-6">
      {/* Etiqueta */}
      <div className="text-center flex flex-col gap-2">
        <span
          className="font-mono text-[9px] tracking-[0.3em] uppercase"
          style={{ color: C.acero }}
        >
          Top 14 URBA 2013
        </span>
        <span
          className="font-archivo"
          style={{
            fontSize: esFinal ? 40 : 32,
            fontWeight: 800,
            color: C.bronceClaor,
            letterSpacing: '-0.5px',
          }}
        >
          {labelLlave}
        </span>
        <span className="font-mono text-[10px]" style={{ color: C.acero }}>
          {sublabel}
        </span>
      </div>

      {/* Tarjeta de partido */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{
          border: `${esFinal ? 2 : 1.5}px solid rgba(176,141,87,${esFinal ? '0.5' : '0.3'})`,
          background: 'rgba(13,45,74,0.6)',
          boxShadow: esFinal ? '0 0 48px rgba(176,141,87,0.1)' : 'none',
        }}
      >
        {/* Equipo local */}
        <EquipoRow id={idLocal} pos={pos1} esTop esFinal={esFinal} />
        <div style={{ height: 1, background: 'rgba(176,141,87,0.15)' }} />
        {/* Equipo visitante */}
        <EquipoRow id={idVisitante} pos={pos2} esFinal={esFinal} />
      </div>

      {/* Subtítulo de tensión para la final */}
      {esFinal && (
        <div className="text-center">
          <p className="font-inter text-sm" style={{ color: C.acero }}>
            {liceoEnPartido
              ? '¡William en la gran final! Todo o nada.'
              : 'La gran final del torneo.'}
          </p>
        </div>
      )}

      <div className="flex-1" />

      {/* Botones */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onJugar}
          className="w-full py-5 rounded-2xl font-inter text-lg font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
          style={{
            background: esFinal
              ? 'linear-gradient(135deg, rgba(176,141,87,0.2) 0%, rgba(176,141,87,0.08) 100%)'
              : 'linear-gradient(135deg, #0D2D4A 0%, #123454 100%)',
            border: `2px solid ${esFinal ? C.bronce : 'rgba(176,141,87,0.5)'}`,
            color: C.hueso,
          }}
        >
          {modoRapido ? 'Ver resultado →' : `Jugar ▶`}
        </button>

        {!modoRapido && (
          <button
            type="button"
            onClick={onSaltar}
            className="w-full py-3 rounded-xl font-inter text-sm transition-all active:opacity-70"
            style={{ border: `1px solid ${C.linea}`, color: C.acero }}
          >
            Saltar — ver resultado directo
          </button>
        )}
      </div>

      <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }} />
    </div>
  )
}

function EquipoRow({
  id,
  pos,
  esTop = false,
  esFinal = false,
}: {
  id: string
  pos: number
  esTop?: boolean
  esFinal?: boolean
}) {
  const esLiceo = id === LICEO_ID
  return (
    <div
      className="flex items-center gap-4 px-6 py-5"
      style={{ background: esLiceo ? 'rgba(176,141,87,0.06)' : 'transparent' }}
    >
      <span className="font-mono text-sm" style={{ color: C.acero }}>{pos}°</span>
      <div className="flex flex-col flex-1 min-w-0">
        <span
          className="font-inter font-bold truncate"
          style={{
            fontSize: esFinal ? 20 : 18,
            color: esLiceo ? C.bronceClaor : C.hueso,
          }}
        >
          {teamNombre.get(id) ?? id}
          {esLiceo && <span style={{ fontSize: 12, marginLeft: 6, color: C.bronce }}> ★</span>}
        </span>
        <span className="font-mono text-[10px] mt-0.5" style={{ color: C.acero }}>
          {teamCorto.get(id) ?? id.toUpperCase()}
        </span>
      </div>
    </div>
  )
}

// ─── VISTA REVEAL LLAVE ───────────────────────────────────────────────────────

function VistaRevealLlave({
  llave,
  partido,
  plantel,
  seed,
  modoRapido,
  onComplete,
}: {
  llave: Llave
  partido: { idLocal: string; idVisitante: string; resultado: ResultadoPartido }
  plantel: PuestoAsignado[]
  seed: string
  modoRapido: boolean
  onComplete: () => void
}) {
  const esFinal       = llave === 'final'
  const liceoEsLocal  = partido.idLocal === LICEO_ID
  const liceoEnPartido = liceoEsLocal || partido.idVisitante === LICEO_ID

  // Usar el plantel de William solo si William es el equipo LOCAL del ResultadoPartido
  const plantelLocal  = liceoEsLocal ? plantel : []
  const rivalNombre   = teamNombre.get(partido.idVisitante) ?? partido.idVisitante

  const etiqueta = llave === 'semi1' ? 'SEMIFINAL 1'
    : llave === 'semi2' ? 'SEMIFINAL 2'
    : 'FINAL'

  // Delays: se incrementan en últimos 10 min para tensión
  const msBase    = esFinal ? 1400 : 1300
  const msFinales = esFinal ? 3500 : 2400

  // Para el texto del botón de conclusión
  const textoContinuar = esFinal ? 'Ver al campeón →' : 'Volver al bracket →'

  const eventos = useMemo(
    () =>
      generarSecuenciaEventos(
        partido.resultado,
        plantelLocal,
        rivalNombre,
        `${seed}:playoffs:${llave}`
      ),
    [partido.resultado, plantelLocal, rivalNombre, seed, llave]
  )

  return (
    <RevealPartido
      nombreLocal={teamCorto.get(partido.idLocal) ?? LICEO_CORTO}
      nombreRival={teamCorto.get(partido.idVisitante) ?? '???'}
      liceoEsLocal={liceoEsLocal || !liceoEnPartido}
      eventos={eventos}
      puntosFinalesLiceo={partido.resultado.puntosLocal}
      puntosFinalesRival={partido.resultado.puntosVisitante}
      modoRapido={modoRapido}
      onComplete={onComplete}
      etiqueta={etiqueta}
      textoContinuar={textoContinuar}
      msBase={msBase}
      msFinales={msFinales}
    />
  )
}

// ─── Confetti (solo cuando Liceo es campeón) ──────────────────────────────────

const CONFETTI_COLORS = [C.bronce, C.bronceClaor, C.verde, '#5CB8E4', C.hueso, C.rojo]

function Confetti() {
  const [particles, setParticles] = useState<Array<{
    id: number; left: string; color: string
    delay: string; duration: string; size: number; round: boolean
  }>>([])

  useEffect(() => {
    setParticles(
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${Math.round(2 + Math.random() * 94)}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: `${(i * 0.09).toFixed(2)}s`,
        duration: `${(2.4 + Math.random() * 1.8).toFixed(2)}s`,
        size: 4 + (i % 5),
        round: i % 3 === 0,
      }))
    )
  }, [])

  if (particles.length === 0) return null

  return (
    <>
      <style>{`
        @keyframes wfall {
          0%   { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          85%  { opacity: 0.9; }
          100% { transform: translateY(100vh) rotate(600deg); opacity: 0; }
        }
      `}</style>
      <div
        aria-hidden="true"
        style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}
      >
        {particles.map(p => (
          <div
            key={p.id}
            style={{
              position: 'absolute', top: 0, left: p.left,
              width: p.size, height: p.size,
              background: p.color,
              borderRadius: p.round ? '50%' : 2,
              animation: `wfall ${p.duration} ${p.delay} ease-in both`,
            }}
          />
        ))}
      </div>
    </>
  )
}

// ─── VISTA CAMPEÓN ────────────────────────────────────────────────────────────

function VistaCampeon({
  campeonId,
  playoffs,
  posicionLiceo,
  tabla,
  plantel,
  metricas,
  onVerTablaFinal,
  onReinicio,
}: {
  campeonId: string
  playoffs: PlayoffsResultado
  posicionLiceo: number
  tabla: FilaTabla[]
  plantel: PuestoAsignado[]
  metricas: MetricasEquipo
  onVerTablaFinal: () => void
  onReinicio: () => void
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [sharing, setSharing] = useState(false)

  const esLiceo       = campeonId === LICEO_ID
  const campeonNombre = teamNombre.get(campeonId) ?? campeonId

  // Posición en playoffs
  const liceoEnFinal  = playoffs.final.idLocal === LICEO_ID || playoffs.final.idVisitante === LICEO_ID
  const posPlayoffs   = esLiceo ? 1 : liceoEnFinal ? 2 : (posicionLiceo <= 2 ? 3 : 4)
  const condicionLabel =
    esLiceo ? 'CAMPEÓN' :
    liceoEnFinal ? 'FINALISTA' :
    'SEMIFINALISTA'

  // Stats de Liceo de la fase regular
  const filaLiceo = tabla.find(f => f.equipoId === LICEO_ID)
  const pg = filaLiceo?.pg ?? 0
  const pe = filaLiceo?.pe ?? 0
  const pp = filaLiceo?.pp ?? 0
  const diff = filaLiceo?.diff ?? 0

  // MVP = jugador con mayor rating
  const mvp = plantel.length > 0
    ? [...plantel].sort((a, b) => b.rating - a.rating)[0]
    : null

  const { resultado: rFinal, idLocal: fLocal, idVisitante: fVis } = playoffs.final

  async function handleCompartir() {
    if (!cardRef.current || sharing) return
    setSharing(true)
    try {
      await compartirTarjeta(cardRef.current)
    } finally {
      setSharing(false)
    }
  }

  // TODO Fase 3: submitRating(metricas.ratingEquipo, seed)

  return (
    <div className="flex-1 flex flex-col overflow-y-auto relative">
      {/* Confetti solo si campeón */}
      {esLiceo && <Confetti />}

      <div className="relative flex flex-col flex-1" style={{ zIndex: 1 }}>

        {/* ── Encabezado ────────────────────────────────────────────────── */}
        <div className="flex flex-col items-center pt-10 pb-6 px-6 gap-4 text-center">
          <div
            className="flex items-center justify-center rounded-full"
            style={{
              width: 88, height: 88,
              background: esLiceo ? 'rgba(176,141,87,0.15)' : 'rgba(13,45,74,0.8)',
              border: `2px solid ${esLiceo ? C.bronce : 'rgba(237,233,225,0.08)'}`,
              fontSize: 44,
            }}
          >
            {esLiceo ? '🏆' : posPlayoffs === 2 ? '🥈' : '🏅'}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] tracking-[0.3em] uppercase" style={{ color: C.acero }}>
              {condicionLabel} — Top 14 URBA 2013
            </span>
            <span
              className="font-archivo"
              style={{
                fontSize: esLiceo ? 36 : 30,
                fontWeight: 800,
                lineHeight: 1.1,
                color: esLiceo ? C.bronceClaor : C.hueso,
                letterSpacing: '-0.5px',
              }}
            >
              {esLiceo ? '¡Historia, William!' : campeonNombre}
            </span>
            {!esLiceo && (
              <span className="font-inter text-sm" style={{ color: C.acero }}>
                {posPlayoffs === 2
                  ? 'William llegó a la final. Gran campaña.'
                  : `William quedó en semifinales. ${posicionLiceo}° en la fase regular.`}
              </span>
            )}
          </div>
        </div>

        {/* ── Tarjeta compartible ───────────────────────────────────────── */}
        <div className="px-4">
          <TarjetaCampana
            ref={cardRef}
            condicionLabel={condicionLabel}
            esCampeon={esLiceo}
            rating={metricas.ratingEquipo}
            pg={pg}
            pe={pe}
            pp={pp}
            diff={diff}
            mvpNombre={mvp?.nombre}
          />
        </div>

        {/* Botón compartir */}
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={handleCompartir}
            disabled={sharing}
            className="w-full py-3.5 rounded-xl font-inter text-sm font-semibold transition-all active:opacity-70 disabled:opacity-50"
            style={{
              background: 'rgba(176,141,87,0.08)',
              border: `1px solid rgba(176,141,87,0.35)`,
              color: C.bronceClaor,
            }}
          >
            {sharing ? 'Generando imagen…' : 'Compartir campaña ↗'}
          </button>
        </div>

        {/* ── Resultado de la final ─────────────────────────────────────── */}
        <div className="px-4 pt-4">
          <div
            className="rounded-2xl px-5 py-4"
            style={{ background: 'rgba(13,45,74,0.6)', border: `1px solid rgba(176,141,87,0.15)` }}
          >
            <p className="font-mono text-[9px] tracking-widest uppercase mb-3" style={{ color: C.acero }}>
              Final
            </p>
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col items-center gap-1 flex-1">
                <span className="font-mono text-[10px]" style={{ color: fLocal === LICEO_ID ? C.bronceClaor : C.acero }}>
                  {teamCorto.get(fLocal) ?? fLocal}
                </span>
                <span
                  className="font-archivo font-bold"
                  style={{ fontSize: 36, lineHeight: 1, color: campeonId === fLocal ? C.hueso : C.acero, fontVariantNumeric: 'tabular-nums' }}
                >
                  {rFinal.puntosLocal}
                </span>
              </div>
              <span className="font-mono text-base" style={{ color: 'rgba(140,153,166,0.3)' }}>–</span>
              <div className="flex flex-col items-center gap-1 flex-1">
                <span className="font-mono text-[10px]" style={{ color: fVis === LICEO_ID ? C.bronceClaor : C.acero }}>
                  {teamCorto.get(fVis) ?? fVis}
                </span>
                <span
                  className="font-archivo font-bold"
                  style={{ fontSize: 36, lineHeight: 1, color: campeonId === fVis ? C.hueso : C.acero, fontVariantNumeric: 'tabular-nums' }}
                >
                  {rFinal.puntosVisitante}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-8" />

        {/* ── Acciones ──────────────────────────────────────────────────── */}
        <div className="px-4 pb-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={onVerTablaFinal}
            className="w-full py-4 rounded-2xl font-inter text-base font-bold transition-all active:scale-[0.98] focus-visible:outline-none"
            style={{
              background: 'linear-gradient(135deg, #0D2D4A 0%, #123454 100%)',
              border: `2px solid rgba(176,141,87,0.4)`,
              color: C.hueso,
            }}
          >
            Ver tabla final →
          </button>
          <button
            type="button"
            onClick={onReinicio}
            className="w-full py-3.5 rounded-xl font-inter text-sm transition-all active:opacity-70"
            style={{ border: `1px solid ${C.linea}`, color: C.acero }}
          >
            Nuevo draft
          </button>
        </div>
        <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 16px)' }} />
      </div>
    </div>
  )
}
