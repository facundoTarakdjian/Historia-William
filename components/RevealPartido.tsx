'use client'

// RevealPartido.tsx
// Animación de revelado de eventos de scoring de un partido.
//
// - Auto-play: un evento cada `msBase`ms (default 1200).
// - En los minutos finales (≥ 70): usa `msFinales` para más tensión.
// - Tap en la zona central: avanzar un evento.
// - "Saltar": revelar todo al instante.
// - Si modoRapido=true: muestra todos los eventos de inmediato.
// - Al terminar: aparece botón `textoContinuar`.

import { useEffect, useRef, useState, useCallback } from 'react'
import type { EventoScoring } from '@/lib/secuenciaEventos'

// ─── Colores del sistema ──────────────────────────────────────────────────────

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

export interface RevealPartidoProps {
  /** Nombre corto del equipo izquierdo (local en el ResultadoPartido). */
  nombreLocal: string
  /** Nombre corto del equipo derecho (visitante en el ResultadoPartido). */
  nombreRival: string
  /** ¿Es "el equipo del usuario" el equipo local del ResultadoPartido?
   *  Determina qué eventos se colorean en verde vs gris. */
  liceoEsLocal: boolean
  /** Eventos ya calculados por generarSecuenciaEventos. */
  eventos: EventoScoring[]
  /** Marcador final del lado izquierdo (local). */
  puntosFinalesLiceo: number
  /** Marcador final del lado derecho (visitante). */
  puntosFinalesRival: number
  /** Si true: muestra todo al instante, sin auto-play. */
  modoRapido: boolean
  /** Callback cuando el reveal termina y el usuario toca el botón final. */
  onComplete: () => void
  // ── Opcionales para playoffs ──────────────────────────────────────────────
  /** Etiqueta superior: "SEMIFINAL 1", "FINAL", etc. */
  etiqueta?: string
  /** Texto del botón de conclusión. Default: "Ver resumen →" */
  textoContinuar?: string
  /** Delay base entre eventos en ms. Default: 1200. */
  msBase?: number
  /** Delay para eventos en minuto ≥ 70. Default: igual a msBase. */
  msFinales?: number
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ptsIzq(e: EventoScoring, liceoEsLocal: boolean): number {
  return liceoEsLocal ? e.marcadorLocal : e.marcadorVisitante
}
function ptsDer(e: EventoScoring, liceoEsLocal: boolean): number {
  return liceoEsLocal ? e.marcadorVisitante : e.marcadorLocal
}
function esDeIzq(e: EventoScoring, liceoEsLocal: boolean): boolean {
  return liceoEsLocal ? e.equipo === 'local' : e.equipo === 'visitante'
}
function colorEvento(tipo: EventoScoring['tipo']): string {
  if (tipo === 'try') return C.verde
  if (tipo === 'conversion') return '#5CB8E4'
  return C.bronceClaor
}
function labelEvento(tipo: EventoScoring['tipo']): string {
  if (tipo === 'try') return 'TRY'
  if (tipo === 'conversion') return 'CONV'
  if (tipo === 'drop') return 'DROP'
  return 'PEN'
}
function colorResultado(ptsL: number, ptsR: number): string {
  if (ptsL > ptsR) return C.verde
  if (ptsL < ptsR) return C.rojo
  return C.bronceClaor
}

// ─── Componente ──────────────────────────────────────────────────────────────

export default function RevealPartido({
  nombreLocal,
  nombreRival,
  liceoEsLocal,
  eventos,
  puntosFinalesLiceo,
  puntosFinalesRival,
  modoRapido,
  onComplete,
  etiqueta,
  textoContinuar = 'Ver resumen →',
  msBase = 1200,
  msFinales,
}: RevealPartidoProps) {
  const total = eventos.length
  const [visible, setVisible] = useState(modoRapido ? total : 0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const done = visible >= total

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  // Auto-play con delay variable según minuto del evento actual
  useEffect(() => {
    if (modoRapido || done) return
    const eventoActual = visible > 0 ? eventos[visible - 1] : null
    const esMinutoFinal = eventoActual ? eventoActual.minuto >= 70 : false
    const delay = esMinutoFinal ? (msFinales ?? msBase) : msBase
    timerRef.current = setTimeout(() => {
      setVisible(v => Math.min(v + 1, total))
    }, delay)
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [visible, done, modoRapido, total, msBase, msFinales, eventos])

  const avanzar = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setVisible(v => Math.min(v + 1, total))
  }, [total])

  const saltar = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation()
    if (timerRef.current) clearTimeout(timerRef.current)
    setVisible(total)
  }, [total])

  // Marcador running
  const eventoActual = visible > 0 ? eventos[visible - 1] : null
  const marcIzqActual = eventoActual ? ptsIzq(eventoActual, liceoEsLocal) : 0
  const marcDerActual = eventoActual ? ptsDer(eventoActual, liceoEsLocal) : 0
  const minActual = eventoActual?.minuto ?? 0

  const marcIzqFinal = done ? puntosFinalesLiceo : marcIzqActual
  const marcDerFinal = done ? puntosFinalesRival  : marcDerActual

  const colorMarcIzq = colorResultado(
    done ? puntosFinalesLiceo : marcIzqActual,
    done ? puntosFinalesRival  : marcDerActual,
  )

  const eventosVisibles = eventos.slice(0, visible).slice(-4).reverse()

  return (
    <div
      className="flex flex-col min-h-0 flex-1 select-none"
      style={{ background: 'var(--casco)' }}
    >
      {/* ── Barra superior ──────────────────────────────────────────────── */}
      <div
        className="flex items-center justify-between px-4 py-2 shrink-0"
        style={{ borderBottom: `1px solid ${C.linea}` }}
      >
        {/* Etiqueta + minuto */}
        <div className="flex items-center gap-2">
          {etiqueta && (
            <span
              className="font-mono text-[9px] tracking-widest px-2 py-0.5 rounded"
              style={{
                background: 'rgba(176,141,87,0.12)',
                border: `1px solid rgba(176,141,87,0.3)`,
                color: C.bronceClaor,
              }}
            >
              {etiqueta}
            </span>
          )}
          <span className="font-mono text-sm" style={{ color: C.acero }}>
            {done ? 'Final' : visible === 0 ? '0\'' : `${minActual}\'`}
          </span>
        </div>

        {!done && (
          <button
            type="button"
            onClick={saltar}
            className="font-mono text-xs px-3 py-1.5 rounded transition-colors active:opacity-70"
            style={{ color: C.acero, border: `1px solid rgba(140,153,166,0.25)` }}
          >
            Saltar
          </button>
        )}
      </div>

      {/* ── Zona táctil ─────────────────────────────────────────────────── */}
      <div
        className="flex-1 flex flex-col min-h-0 cursor-pointer"
        onClick={done ? undefined : avanzar}
        role={done ? undefined : 'button'}
        aria-label={done ? undefined : 'Avanzar evento'}
      >
        {/* Marcador grande */}
        <div className="px-6 pt-8 pb-5 shrink-0">
          <div
            className="flex justify-between font-mono text-[11px] mb-1"
            style={{ color: C.acero }}
          >
            <span style={{ color: C.bronceClaor, fontWeight: 700 }}>{nombreLocal}</span>
            <span>{nombreRival}</span>
          </div>

          <div className="flex items-center justify-between">
            <span
              className="font-archivo"
              style={{
                fontSize: 72, fontWeight: 800, lineHeight: 1,
                color: colorMarcIzq,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-2px',
              }}
            >
              {marcIzqFinal}
            </span>
            <span className="font-mono text-2xl" style={{ color: 'rgba(140,153,166,0.4)' }}>–</span>
            <span
              className="font-archivo text-right"
              style={{
                fontSize: 72, fontWeight: 800, lineHeight: 1,
                color: done ? colorResultado(puntosFinalesRival, puntosFinalesLiceo) : C.hueso,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-2px',
              }}
            >
              {marcDerFinal}
            </span>
          </div>
        </div>

        {/* Feed de eventos */}
        <div
          className="flex-1 flex flex-col justify-end px-4 pb-4 gap-2 min-h-0 overflow-hidden"
          style={{ borderTop: `1px solid ${C.linea}` }}
        >
          {visible === 0 && (
            <p
              className="font-mono text-xs text-center py-6"
              style={{ color: 'rgba(140,153,166,0.4)' }}
            >
              Toque para comenzar
            </p>
          )}

          {eventosVisibles.map((e, idx) => {
            const esDeLiceo = esDeIzq(e, liceoEsLocal)
            const isLatest  = idx === 0
            return (
              <div
                key={`${e.minuto}-${e.tipo}-${idx}`}
                className="flex items-center gap-3 rounded px-3 py-2.5"
                style={{
                  background: isLatest
                    ? (esDeLiceo ? 'rgba(108,201,110,0.08)' : 'rgba(237,233,225,0.04)')
                    : 'transparent',
                  border: isLatest
                    ? `1px solid ${esDeLiceo ? 'rgba(108,201,110,0.2)' : C.linea}`
                    : 'none',
                  opacity: isLatest ? 1 : 0.45,
                  transition: 'opacity 0.3s',
                }}
              >
                <span className="font-mono text-[10px] w-6 shrink-0" style={{ color: C.acero }}>
                  {e.minuto}′
                </span>
                <span
                  className="font-mono text-[9px] shrink-0 px-1 py-0.5 rounded"
                  style={{
                    color: colorEvento(e.tipo),
                    border: `1px solid ${colorEvento(e.tipo)}40`,
                    background: `${colorEvento(e.tipo)}10`,
                  }}
                >
                  {labelEvento(e.tipo)}
                </span>
                <span
                  className="font-inter text-xs flex-1 min-w-0 truncate"
                  style={{ color: esDeLiceo ? C.hueso : C.acero }}
                >
                  {e.texto}
                </span>
                <span
                  className="font-mono text-xs shrink-0"
                  style={{ color: esDeLiceo ? C.verde : C.rojo }}
                >
                  {esDeLiceo ? `+${e.puntos}` : `-${e.puntos}`}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Botón al terminar */}
      {done && (
        <div className="px-4 pb-6 pt-4 shrink-0" style={{ borderTop: `1px solid ${C.linea}` }}>
          <button
            type="button"
            onClick={onComplete}
            className="w-full py-4 rounded-xl font-inter text-base font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
            style={{
              background: '#0D2D4A',
              border: `1.5px solid rgba(176,141,87,0.5)`,
              color: C.hueso,
            }}
          >
            {textoContinuar}
          </button>
        </div>
      )}

      {!done && visible > 0 && visible < total && (
        <p
          className="text-center font-mono text-[9px] pb-3 shrink-0"
          style={{ color: 'rgba(140,153,166,0.3)' }}
        >
          Toque para avanzar
        </p>
      )}
    </div>
  )
}
