'use client'

// FilaPartido.tsx
// Fila expandible de un partido de Liceo en la campaña.
// Collapsed: fecha · rival · condición · marcador (o "—" si no revelado).
// Expanded: desglose tries / conversiones / penales por equipo.

import { useState } from 'react'
import type { PartidoLiceo } from '@/lib/tipos'

interface Props {
  partido: PartidoLiceo
  rivalCorto: string
  rivalNombre: string
  revelado: boolean
}

export default function FilaPartido({ partido, rivalCorto, rivalNombre, revelado }: Props) {
  const [expandido, setExpandido] = useState(false)
  const { resultado, fecha, esLocal } = partido

  // Perspectiva de Liceo
  const ptsLiceo  = esLocal ? resultado.puntosLocal    : resultado.puntosVisitante
  const ptsRival  = esLocal ? resultado.puntosVisitante : resultado.puntosLocal
  const trLiceo   = esLocal ? resultado.triesLocal      : resultado.triesVisitante
  const trRival   = esLocal ? resultado.triesVisitante  : resultado.triesLocal
  const conLiceo  = esLocal ? resultado.conversionesLocal    : resultado.conversionesVisitante
  const conRival  = esLocal ? resultado.conversionesVisitante : resultado.conversionesLocal
  const penLiceo  = esLocal ? resultado.penalesLocal    : resultado.penalesVisitante
  const penRival  = esLocal ? resultado.penalesVisitante : resultado.penalesLocal

  const ganamos = revelado && ptsLiceo > ptsRival
  const empate  = revelado && ptsLiceo === ptsRival

  const colorMarcador = ganamos ? '#6CC96E' : empate ? '#C9A46A' : '#E8544E'

  return (
    <div style={{ borderBottom: '1px solid rgba(237,233,225,0.05)' }}>
      {/* ── Fila principal ──────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => { if (revelado) setExpandido(v => !v) }}
        className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors"
        style={{
          background: expandido ? 'rgba(13,45,74,0.5)' : 'transparent',
          cursor: revelado ? 'pointer' : 'default',
        }}
        disabled={!revelado}
        aria-expanded={revelado ? expandido : undefined}
        aria-label={`Fecha ${fecha} vs ${rivalNombre}${revelado ? ` — ${ptsLiceo} a ${ptsRival}` : ', pendiente'}`}
      >
        {/* Fecha */}
        <span className="font-mono text-[10px] w-5 shrink-0" style={{ color: '#8C99A6' }}>
          F{fecha}
        </span>

        {/* Rival */}
        <span className="font-inter text-sm text-hueso flex-1 truncate min-w-0">
          {rivalNombre}
        </span>

        {/* Condición */}
        <span
          className="font-mono text-[9px] shrink-0"
          style={{ color: '#8C99A6' }}
        >
          {esLocal ? 'LOC' : 'VIS'}
        </span>

        {/* Marcador */}
        {revelado ? (
          <span className="font-mono text-sm shrink-0 w-14 text-right" style={{ color: colorMarcador }}>
            {ptsLiceo}–{ptsRival}
          </span>
        ) : (
          <span className="font-mono text-sm shrink-0 w-14 text-right" style={{ color: 'rgba(140,153,166,0.3)' }}>
            —
          </span>
        )}

        {/* Chevron */}
        {revelado && (
          <span
            className="font-mono text-[9px] shrink-0 w-3 text-center"
            style={{ color: '#8C99A6', opacity: 0.5, transition: 'transform 0.2s', transform: expandido ? 'rotate(180deg)' : 'none' }}
            aria-hidden="true"
          >
            ▾
          </span>
        )}
      </button>

      {/* ── Detalle expandido ────────────────────────────────────────────── */}
      {expandido && revelado && (
        <div
          className="px-4 py-3"
          style={{ background: 'rgba(10,32,56,0.6)', borderTop: '1px solid rgba(237,233,225,0.05)' }}
        >
          {/* Cabecera de columnas */}
          <div
            className="grid font-mono text-[10px] mb-2"
            style={{ gridTemplateColumns: '1fr 48px 1fr', color: '#8C99A6' }}
          >
            <span className="text-right" style={{ color: '#C9A46A', fontWeight: 700 }}>LIC</span>
            <span className="text-center opacity-50">vs</span>
            <span style={{ color: '#EDE9E1' }}>{rivalCorto}</span>
          </div>

          {[
            { label: 'tries',  lic: trLiceo,  riv: trRival  },
            { label: 'conv',   lic: conLiceo, riv: conRival },
            { label: 'pen',    lic: penLiceo, riv: penRival  },
            { label: 'puntos', lic: ptsLiceo, riv: ptsRival,
              licColor: colorMarcador, rivColor: colorMarcador === '#6CC96E' ? '#E8544E' : colorMarcador === '#E8544E' ? '#6CC96E' : '#C9A46A' },
          ].map(({ label, lic, riv, licColor, rivColor }) => (
            <div
              key={label}
              className="grid font-mono text-xs"
              style={{ gridTemplateColumns: '1fr 48px 1fr', marginBottom: 3 }}
            >
              <span className="text-right" style={{ color: licColor ?? '#EDE9E1' }}>{lic}</span>
              <span className="text-center text-[9px]" style={{ color: '#8C99A6', opacity: 0.5 }}>{label}</span>
              <span style={{ color: rivColor ?? '#8C99A6' }}>{riv}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
