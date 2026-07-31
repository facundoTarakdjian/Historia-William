'use client'

// TarjetaCampana.tsx
// Tarjeta compartible de resultado de campaña.
// - Render inline como preview visual (el usuario la ve antes de compartir).
// - compartirTarjeta(el): captura el div como PNG y usa Web Share API o descarga.
// - Usa solo inline styles + fuentes del sistema para garantizar render en html-to-image.

import { forwardRef } from 'react'

// ─── Tipos ───────────────────────────────────────────────────────────────────

export interface TarjetaCampanaProps {
  /** "CAMPEÓN" | "FINALISTA" | "SEMIFINALISTA" | "TEMPORADA 2013" */
  condicionLabel: string
  esCampeon: boolean
  rating: number
  pg: number
  pe: number
  pp: number
  diff: number
  /** Jugador con mayor rating del plantel. Opcional. */
  mvpNombre?: string
}

// ─── Paleta interna ───────────────────────────────────────────────────────────
// (No usa variables CSS para que html-to-image la capture correctamente)

const T = {
  bClaor: '#C9A46A',
  bronce: '#B08D57',
  verde:  '#6CC96E',
  rojo:   '#E8544E',
  acero:  '#8C99A6',
  hueso:  '#EDE9E1',
  mono:   "'Courier New', Courier, monospace",
  bold:   "'Arial Black', 'Arial Bold', Arial, Helvetica, sans-serif",
} as const

// ─── Subcomponente: columna de stat ──────────────────────────────────────────

function StatCol({ label, value, color = T.hueso }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ flex: 1, textAlign: 'center' }}>
      <div style={{ fontFamily: T.mono, fontSize: 8, letterSpacing: '0.15em', color: T.acero, textTransform: 'uppercase', marginBottom: 5 }}>
        {label}
      </div>
      <div style={{ fontFamily: T.mono, fontSize: 15, fontWeight: 700, color, letterSpacing: '-0.2px' }}>
        {value}
      </div>
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────

export const TarjetaCampana = forwardRef<HTMLDivElement, TarjetaCampanaProps>(
  function TarjetaCampana({ condicionLabel, esCampeon, rating, pg, pe, pp, diff, mvpNombre }, ref) {
    const diffStr = diff >= 0 ? `+${diff}` : String(diff)

    return (
      <div
        ref={ref}
        style={{
          background: 'linear-gradient(160deg, #0D1F35 0%, #091629 65%, #040D18 100%)',
          border: `1.5px solid ${esCampeon ? 'rgba(176,141,87,0.45)' : 'rgba(140,153,166,0.12)'}`,
          borderRadius: 18,
          padding: '18px 18px 14px',
          boxShadow: esCampeon ? '0 0 40px rgba(176,141,87,0.10)' : 'none',
        }}
      >
        {/* Encabezado */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: T.mono, fontSize: 9, letterSpacing: '0.22em', color: T.acero, textTransform: 'uppercase' }}>
              Historia · William
            </div>
            <div style={{ fontFamily: T.mono, fontSize: 8, color: 'rgba(140,153,166,0.4)', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: 2 }}>
              Top 14 URBA 2013
            </div>
          </div>
          <div style={{
            fontFamily: T.mono,
            fontSize: 9,
            letterSpacing: '0.18em',
            color: esCampeon ? T.bClaor : T.acero,
            textTransform: 'uppercase',
            background: esCampeon ? 'rgba(176,141,87,0.15)' : 'rgba(140,153,166,0.07)',
            border: `1px solid ${esCampeon ? 'rgba(176,141,87,0.35)' : 'rgba(140,153,166,0.14)'}`,
            borderRadius: 6,
            padding: '3px 9px',
          }}>
            {condicionLabel}
          </div>
        </div>

        {/* Nombre del equipo */}
        <div style={{
          fontFamily: T.bold,
          fontSize: 20,
          fontWeight: 900,
          color: esCampeon ? T.bClaor : T.hueso,
          letterSpacing: '-0.3px',
          marginBottom: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          {esCampeon && <span style={{ fontSize: 17 }}>🏆</span>}
          Liceo Naval
        </div>

        {/* Stats */}
        <div style={{ display: 'flex', borderTop: '1px solid rgba(237,233,225,0.07)', paddingTop: 12 }}>
          <StatCol label="Rating"     value={rating.toFixed(1)} />
          <div style={{ width: 1, background: 'rgba(237,233,225,0.07)', margin: '0 4px' }} />
          <StatCol label="Récord"     value={`${pg}G ${pe}E ${pp}P`} />
          <div style={{ width: 1, background: 'rgba(237,233,225,0.07)', margin: '0 4px' }} />
          <StatCol label="Diferencia" value={diffStr} color={diff >= 0 ? T.verde : T.rojo} />
        </div>

        {/* MVP */}
        {mvpNombre && (
          <div style={{
            marginTop: 12,
            paddingTop: 10,
            borderTop: '1px solid rgba(237,233,225,0.05)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}>
            <span style={{ fontFamily: T.mono, fontSize: 8, letterSpacing: '0.2em', color: T.acero, textTransform: 'uppercase' }}>
              MVP
            </span>
            <div style={{ width: 1, height: 10, background: 'rgba(237,233,225,0.12)' }} />
            <span style={{ fontFamily: T.mono, fontSize: 11, color: T.hueso, fontWeight: 600 }}>
              {mvpNombre}
            </span>
          </div>
        )}

        {/* Marca de agua */}
        <div style={{ marginTop: 12, textAlign: 'right' }}>
          <span style={{ fontFamily: T.mono, fontSize: 7, color: 'rgba(140,153,166,0.22)', letterSpacing: '0.08em' }}>
            historia-william
          </span>
        </div>
      </div>
    )
  }
)

// ─── Utilidad: compartir o descargar ─────────────────────────────────────────

/**
 * Captura el elemento DOM como PNG (2× para retina) y lo comparte via
 * Web Share API si está disponible, o lo descarga como fallback.
 */
export async function compartirTarjeta(el: HTMLElement): Promise<void> {
  // Importación dinámica: html-to-image no entra en el bundle principal
  const { toPng } = await import('html-to-image')
  const dataUrl   = await toPng(el, { pixelRatio: 2, cacheBust: true })
  const res       = await fetch(dataUrl)
  const blob      = await res.blob()
  const file      = new File([blob], 'historia-william-2013.png', { type: 'image/png' })

  const canShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })

  if (canShare) {
    await navigator.share({ files: [file], title: 'Historia William — Campaña 2013' })
  } else {
    const url = URL.createObjectURL(blob)
    const a   = document.createElement('a')
    a.href     = url
    a.download = 'historia-william-2013.png'
    document.body.appendChild(a)
    a.click()
    setTimeout(() => { URL.revokeObjectURL(url); a.remove() }, 1500)
  }
}

// ─── Stub de leaderboard ──────────────────────────────────────────────────────
// TODO Fase 3: reemplazar con llamada real a /api/leaderboard.
// Llamar en VistaCampeon y PantallaCompleta al montar.
//
// export async function submitRating(rating: number, seed: string): Promise<void> {
//   await fetch('/api/leaderboard', {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({ rating, seed }),
//   })
// }
