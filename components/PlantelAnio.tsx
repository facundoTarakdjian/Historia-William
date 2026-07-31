'use client'

// PlantelAnio.tsx
// Panel con el plantel del año sorteado.
//
// Barra de camada: gris neutro si esa camada no está en el XV todavía.
//                  toma color cuando la camada ya está drafteada.
// El ● en el nombre es el requisito de accesibilidad (WCAG 1.4.1):
//   no se puede codificar información solo con color.
//
// Si se provee deltaFor, cada fila muestra badges +QUÍM / +EXP cuando el
// jugador aporta en esa métrica. Tocar la fila abre un preview con deltas
// exactos y botón "Agregar →" que confirma la elección.

import { useState } from 'react'
import { JugadorEnAnio } from '@/lib/tipos'
import { colorParaCamadaEnMapa, camadaEnXV } from '@/lib/camada'
import { DeltaMetricas } from '@/lib/equipo'

interface Props {
  plantel: JugadorEnAnio[]
  anio: number
  mapadeCamadas: Map<number, string>
  onElegir: (jugadorId: string, anio: number) => void
  deltaFor?: (je: JugadorEnAnio) => DeltaMetricas | null
}

function motivoNoElegible(je: JugadorEnAnio): string {
  if (je.yaElegido) return 'Ya está en tu equipo'
  if (je.slotsLibresElegibles.length === 0) return 'No queda puesto libre para su posición'
  return ''
}

function labelPosicion(posiciones: string[]): string {
  const map: Record<string, string> = {
    PILAR_IZQ: 'PI',
    PILAR_DER: 'PD',
    HOOKER:    'H',
    SEGUNDA:   '2L',
    ALA:       'ALA',
    OCTAVO:    '8',
    MEDIO:     '9',
    APERTURA:  '10',
    WING:      'WING',
    CENTRO:    'CTR',
    FULLBACK:  '15',
  }
  return posiciones.map(p => map[p] ?? p).join('/')
}

export default function PlantelAnio({ plantel, anio, mapadeCamadas, onElegir, deltaFor }: Props) {
  const [previewId, setPreviewId] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-1">
      {/* Cabecera */}
      <div
        className="grid items-center px-2 pb-1 mb-1 border-b border-linea"
        style={{ gridTemplateColumns: '20px 1fr 32px 52px 44px 36px' }}
      >
        <span className="text-acero font-mono text-[10px]">#</span>
        <span className="text-acero font-inter text-[10px]">JUGADOR</span>
        <span className="text-acero font-mono text-[10px] text-right">POS</span>
        <span className="text-acero font-mono text-[10px] text-right">CAMADA</span>
        <span className="text-acero font-mono text-[10px] text-right">CAPS</span>
        <span className="text-acero font-mono text-[10px] text-right">RTG</span>
      </div>

      <div className="flex flex-col gap-0.5">
        {plantel.map(je => {
          const elegible = !je.yaElegido && je.slotsLibresElegibles.length > 0
          const motivo   = elegible ? '' : motivoNoElegible(je)
          const enXV     = camadaEnXV(je.jugador.camada, mapadeCamadas)
          const color    = colorParaCamadaEnMapa(je.jugador.camada, mapadeCamadas)
          const delta    = elegible && deltaFor ? deltaFor(je) : null
          const isPreview = previewId === je.jugador.id

          return (
            <div key={je.jugador.id}>
              <FilaJugador
                je={je}
                anio={anio}
                elegible={elegible}
                motivo={motivo}
                enXV={enXV}
                color={color}
                delta={delta}
                isPreview={isPreview}
                onElegir={onElegir}
                onTogglePreview={
                  deltaFor && elegible
                    ? () => setPreviewId(v => v === je.jugador.id ? null : je.jugador.id)
                    : undefined
                }
              />
              {isPreview && delta && (
                <PreviewPanel
                  delta={delta}
                  apellido={je.jugador.nombre.split(' ').slice(-1)[0]}
                  onElegir={() => { onElegir(je.jugador.id, anio); setPreviewId(null) }}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Fila individual ─────────────────────────────────────────────────────────

interface FilaProps {
  je: JugadorEnAnio
  anio: number
  elegible: boolean
  motivo: string
  enXV: boolean
  color: string
  delta: DeltaMetricas | null
  isPreview: boolean
  onElegir: (id: string, anio: number) => void
  onTogglePreview?: () => void
}

function FilaJugador({ je, anio, elegible, motivo, enXV, color, delta, isPreview, onElegir, onTogglePreview }: FilaProps) {
  const { jugador, temporada } = je

  const rowStyle: React.CSSProperties = {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '20px 1fr 32px 52px 44px 36px',
    alignItems: 'center',
    padding: '5px 8px',
    borderRadius: isPreview ? '4px 4px 0 0' : 4,
    cursor: elegible ? 'pointer' : 'default',
    opacity: elegible ? 1 : 0.4,
    background: isPreview ? 'rgba(176,141,87,0.08)' : 'transparent',
    border: isPreview
      ? '1px solid rgba(176,141,87,0.25)'
      : '1px solid transparent',
    borderBottom: isPreview ? '1px solid transparent' : undefined,
    transition: 'background 0.1s ease, border-color 0.1s ease',
    outline: 'none',
  }

  const inner = (
    <>
      {/* Barra de camada */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          top: '10%',
          width: 3,
          height: '80%',
          borderRadius: 2,
          background: color,
          boxShadow: enXV && elegible ? `0 0 6px ${color}` : 'none',
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
          opacity: elegible ? 1 : 0.4,
        }}
      />

      {/* N° de camiseta */}
      <span className="font-mono text-xs" style={{ color: elegible ? '#C9A46A' : '#8C99A6' }}>
        {temporada.numero}
      </span>

      {/* Nombre + ● + badges delta */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
        <span
          className="font-inter text-sm truncate"
          style={{ color: elegible ? '#EDE9E1' : '#8C99A6', flex: 1, minWidth: 0 }}
        >
          {jugador.nombre}
          {enXV && elegible && (
            <span
              aria-label="Comparte camada con un jugador ya en tu XV"
              style={{
                marginLeft: 5,
                color,
                fontSize: 7,
                verticalAlign: 'super',
                transition: 'color 0.3s ease',
              }}
            >
              ●
            </span>
          )}
        </span>
        {delta && delta.deltaQuimica > 0.02 && (
          <span style={{
            fontFamily: 'monospace', fontSize: 9, fontWeight: 700,
            color: '#4DB6C8', background: 'rgba(77,182,200,0.12)',
            borderRadius: 3, padding: '1px 4px', flexShrink: 0, letterSpacing: '0.02em',
          }}>
            +QUÍM
          </span>
        )}
        {delta && delta.deltaExp > 0.02 && (
          <span style={{
            fontFamily: 'monospace', fontSize: 9, fontWeight: 700,
            color: '#6CC96E', background: 'rgba(108,201,110,0.12)',
            borderRadius: 3, padding: '1px 4px', flexShrink: 0, letterSpacing: '0.02em',
          }}>
            +EXP
          </span>
        )}
      </div>

      {/* Posición */}
      <span className="font-mono text-[10px] text-right" style={{ color: '#8C99A6' }}>
        {labelPosicion(jugador.posiciones)}
      </span>

      {/* Camada */}
      <span className="font-mono text-xs text-right" style={{ color: elegible ? '#C9A46A' : '#8C99A6' }}>
        {jugador.camada}
      </span>

      {/* Caps */}
      <span className="font-mono text-xs text-right" style={{ color: elegible ? '#C9A46A' : '#8C99A6' }}>
        {temporada.capsAcum}
      </span>

      {/* Rating */}
      <span
        className="font-mono text-xs text-right font-bold"
        style={{ color: elegible ? '#EDE9E1' : '#8C99A6' }}
      >
        {temporada.rating}
      </span>
    </>
  )

  if (!elegible) {
    return (
      <div
        title={motivo}
        aria-label={`${jugador.nombre} — no elegible: ${motivo}`}
        style={rowStyle}
      >
        {inner}
      </div>
    )
  }

  return (
    <button
      type="button"
      aria-label={
        onTogglePreview
          ? `${isPreview ? 'Cerrar preview de' : 'Ver delta de'} ${jugador.nombre}, rating ${temporada.rating}`
          : `Elegir a ${jugador.nombre}, rating ${temporada.rating}`
      }
      onClick={() => onTogglePreview ? onTogglePreview() : onElegir(jugador.id, anio)}
      style={rowStyle}
      className="focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-bronce-claro"
      onMouseEnter={e => {
        if (isPreview) return
        const el = e.currentTarget as HTMLElement
        el.style.background = 'rgba(176,141,87,0.08)'
        el.style.borderColor = 'rgba(176,141,87,0.25)'
      }}
      onMouseLeave={e => {
        if (isPreview) return
        const el = e.currentTarget as HTMLElement
        el.style.background = 'transparent'
        el.style.borderColor = 'transparent'
      }}
    >
      {inner}
    </button>
  )
}

// ─── Preview con deltas exactos ───────────────────────────────────────────────

function PreviewPanel({
  delta,
  apellido,
  onElegir,
}: {
  delta: DeltaMetricas
  apellido: string
  onElegir: () => void
}) {
  const sign = (n: number) => (n >= 0 ? '+' : '') + n.toFixed(2)

  return (
    <div
      style={{
        background: 'rgba(9,22,41,0.97)',
        border: '1px solid rgba(176,141,87,0.25)',
        borderTop: 'none',
        borderRadius: '0 0 6px 6px',
        padding: '8px 10px 10px',
        marginBottom: 4,
      }}
    >
      {/* Fila de deltas */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <DeltaCol label="Δ RTG"  value={sign(delta.deltaRating)}  color={delta.deltaRating  >= 0 ? '#C9A46A' : '#E8544E'} />
        <div style={{ width: 1, background: 'rgba(237,233,225,0.07)', flexShrink: 0 }} />
        <DeltaCol label="Δ BASE" value={sign(delta.deltaBase)}    color="#8C99A6" />
        <div style={{ width: 1, background: 'rgba(237,233,225,0.07)', flexShrink: 0 }} />
        <DeltaCol label="Δ QUÍM" value={sign(delta.deltaQuimica)} color="#4DB6C8" sub="/8" />
        <div style={{ width: 1, background: 'rgba(237,233,225,0.07)', flexShrink: 0 }} />
        <DeltaCol label="Δ EXP"  value={sign(delta.deltaExp)}     color="#6CC96E" sub="/4" />
      </div>

      {/* Botón confirmar */}
      <button
        type="button"
        onClick={onElegir}
        className="w-full active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-bronce-claro"
        style={{
          background: 'rgba(176,141,87,0.15)',
          border: '1px solid rgba(176,141,87,0.4)',
          borderRadius: 6,
          padding: '7px 12px',
          fontFamily: "'Inter', sans-serif",
          fontWeight: 600,
          fontSize: 13,
          color: '#EDE9E1',
          cursor: 'pointer',
        }}
      >
        Agregar a {apellido} →
      </button>
    </div>
  )
}

function DeltaCol({
  label, value, color, sub,
}: {
  label: string; value: string; color: string; sub?: string
}) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
      <span style={{ fontFamily: 'monospace', fontSize: 8, letterSpacing: '0.12em', color: '#8C99A6', textTransform: 'uppercase' }}>
        {label}
      </span>
      <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700, color, lineHeight: 1 }}>
        {value}
        {sub && <span style={{ fontSize: 9, color: '#8C99A6', fontWeight: 400 }}>{sub}</span>}
      </span>
    </div>
  )
}
