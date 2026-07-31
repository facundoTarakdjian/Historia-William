'use client'

// SorteoAnio.tsx
// El momento de tensión del juego: un contador que barre 2000→año y frena.
//
// Cuando el año sorteado es 2013 — el único año en que el William jugó el Top 14 —
// el contador lo reconoce: cambia de color, aparece una leyenda, y se lleva
// todo el presupuesto de animación del proyecto.
//
// prefers-reduced-motion: salta directo al año final sin animación.
// El número final tiene role="status" y aria-live para screen readers.

import { useEffect, useRef, useState } from 'react'

interface Props {
  anio: number
  onCompleto: () => void
}

const ANIO_MIN  = 2000
const ANIO_MAX  = 2026
const DURACION_MS = 1800
const FPS         = 30

export default function SorteoAnio({ anio, onCompleto }: Props) {
  const [mostrado, setMostrado] = useState(ANIO_MIN)
  const [completado, setCompletado] = useState(false)
  const completadoRef = useRef(false)
  const startRef = useRef<number | null>(null)

  const es2013 = completado && anio === 2013

  useEffect(() => {
    setMostrado(ANIO_MIN)
    setCompletado(false)
    completadoRef.current = false
    startRef.current = null

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReduced) {
      setMostrado(anio)
      setCompletado(true)
      const t = setTimeout(() => {
        if (!completadoRef.current) {
          completadoRef.current = true
          onCompleto()
        }
      }, anio === 2013 ? 900 : 200)
      return () => clearTimeout(t)
    }

    const intervalo = setInterval(() => {
      if (startRef.current === null) startRef.current = Date.now()
      const elapsed = Date.now() - startRef.current
      const t = Math.min(elapsed / DURACION_MS, 1)

      // ease-out cúbico: rápido al principio, lento al final
      const eased = 1 - Math.pow(1 - t, 3)

      const convergencia = eased > 0.65
      const anioMostrar = convergencia
        ? Math.round(ANIO_MIN + (anio - ANIO_MIN) * Math.min((eased - 0.65) / 0.35, 1))
        : ANIO_MIN + Math.floor(Math.random() * (ANIO_MAX - ANIO_MIN + 1))

      setMostrado(anioMostrar)

      if (t >= 1) {
        clearInterval(intervalo)
        setMostrado(anio)
        setCompletado(true)

        // Si cayó en 2013: pausa más larga antes de mostrar el plantel
        // para que el usuario tenga tiempo de leer la marca.
        const pausa = anio === 2013 ? 1200 : 400

        setTimeout(() => {
          if (!completadoRef.current) {
            completadoRef.current = true
            onCompleto()
          }
        }, pausa)
      }
    }, 1000 / FPS)

    return () => clearInterval(intervalo)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anio])

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-12 select-none">
      <p className="text-acero text-sm font-inter tracking-[0.2em] uppercase">
        Año sorteado
      </p>

      {/* Número principal */}
      <div
        role="status"
        aria-live="polite"
        aria-label={completado ? `Año sorteado: ${anio}` : 'Sorteando año…'}
        className="relative flex flex-col items-center"
      >
        <span
          className="tabular-nums leading-none"
          style={{
            fontFamily: 'var(--font-archivo)',
            fontWeight: 700,
            fontSize: 'clamp(5rem, 20vw, 9rem)',
            letterSpacing: '-0.02em',
            // 2013 termina en bronce, resto en hueso
            color: es2013 ? '#B08D57' : completado ? '#C9A46A' : '#EDE9E1',
            // Glow cuando cae en 2013
            textShadow: es2013 ? '0 0 40px rgba(176,141,87,0.5)' : 'none',
            transition: 'color 0.4s ease, text-shadow 0.4s ease',
          }}
        >
          {mostrado}
        </span>

        {/* Marca 2013: aparece solo si el año es ese */}
        <div
          aria-hidden={!es2013}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            marginTop: 8,
            opacity: es2013 ? 1 : 0,
            transform: es2013 ? 'translateY(0)' : 'translateY(6px)',
            transition: 'opacity 0.5s ease 0.1s, transform 0.5s ease 0.1s',
            pointerEvents: 'none',
          }}
        >
          {/* Línea de bronce */}
          <div
            style={{
              width: 80,
              height: 1,
              background: 'linear-gradient(90deg, transparent, #B08D57, transparent)',
            }}
          />
          <span
            className="font-mono text-xs tracking-[0.3em] uppercase"
            style={{ color: '#B08D57' }}
          >
            El año del William
          </span>
          <span
            className="font-inter text-xs"
            style={{ color: '#8C99A6' }}
          >
            Top 14 URBA · la única vez
          </span>
        </div>

        {/* Referencia permanente cuando NO es 2013 */}
        {!es2013 && (
          <p
            aria-hidden="true"
            className="mt-3 text-acero text-xs font-mono tracking-widest"
            style={{ opacity: completado ? 0.5 : 0.3, transition: 'opacity 0.3s ease' }}
          >
            TOP 14 URBA · 2013
          </p>
        )}
      </div>
    </div>
  )
}
