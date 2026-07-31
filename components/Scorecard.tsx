'use client'

// Scorecard.tsx
// Panel lateral: 15 puestos ocupados, contador X/15, y las tres métricas en vivo.
// Registro de bitácora — todo en mono, sin decoración innecesaria.
//
// La barra de camada aquí también usa el mapadeCamadas:
// gris hasta que la camada tiene al menos un compañero en el XV.

import { PuestoAsignado, MetricasEquipo } from '@/lib/tipos'
import { colorParaCamadaEnMapa } from '@/lib/camada'

const ETIQUETAS_SLOT: Record<number, string> = {
  1:  'Pilar izq',
  2:  'Hooker',
  3:  'Pilar der',
  4:  'Segunda',
  5:  'Segunda',
  6:  'Ala',
  7:  'Ala',
  8:  'Octavo',
  9:  'Medio',
  10: 'Apertura',
  11: 'Wing',
  12: 'Centro',
  13: 'Centro',
  14: 'Wing',
  15: 'Fullback',
}

interface Props {
  asignaciones: PuestoAsignado[]
  mapadeCamadas: Map<number, string>
  metricas: MetricasEquipo
}

function barra(pct: number, color: string) {
  return (
    <div
      className="h-1 rounded-full overflow-hidden"
      style={{ background: 'rgba(237,233,225,0.08)', width: '100%' }}
    >
      <div
        style={{
          width: `${Math.round(pct * 100)}%`,
          height: '100%',
          background: color,
          borderRadius: 'inherit',
          transition: 'width 0.4s ease',
        }}
      />
    </div>
  )
}

export default function Scorecard({ asignaciones, mapadeCamadas, metricas }: Props) {
  const n = asignaciones.length
  const asignMap = new Map(asignaciones.map(a => [a.slot, a]))

  return (
    <div className="flex flex-col gap-0 text-hueso">
      {/* ── Contador ─────────────────────────────────────────────────── */}
      <div className="flex items-baseline gap-2 px-3 pb-3 border-b border-linea">
        <span
          style={{ fontFamily: 'var(--font-archivo)', fontWeight: 700, fontSize: 32, color: '#C9A46A' }}
        >
          {n}
        </span>
        <span className="text-acero font-mono text-sm">/15</span>
        <span className="ml-auto text-acero font-inter text-xs">DOTACIÓN</span>
      </div>

      {/* ── Lista de puestos ─────────────────────────────────────────── */}
      <div className="flex flex-col gap-0 py-2">
        {Array.from({ length: 15 }, (_, i) => (i + 1) as 1).map(slot => {
          const a = asignMap.get(slot)
          // La barra toma el color del mapa; si la camada no está en el mapa → gris
          const color = a ? colorParaCamadaEnMapa(a.camada, mapadeCamadas) : null

          return (
            <div
              key={slot}
              className="flex items-center gap-2 px-3 py-[3px]"
              style={{ borderBottom: '1px solid rgba(237,233,225,0.05)' }}
            >
              {/* Barra de camada */}
              <div
                aria-hidden="true"
                style={{
                  width: 3,
                  height: 18,
                  borderRadius: 2,
                  flexShrink: 0,
                  background: color ?? 'rgba(140,153,166,0.2)',
                  // Glow solo si el color está activo (no el gris de "no en mapa")
                  boxShadow: color && color !== '#8C99A6' ? `0 0 4px ${color}66` : 'none',
                  transition: 'background 0.3s ease, box-shadow 0.3s ease',
                }}
              />

              {/* Número */}
              <span
                className="font-mono text-[10px] w-4 text-right shrink-0"
                style={{ color: '#8C99A6' }}
              >
                {slot}
              </span>

              {/* Etiqueta de posición */}
              <span className="font-inter text-[10px] text-acero w-16 shrink-0 truncate">
                {ETIQUETAS_SLOT[slot]}
              </span>

              {a ? (
                <>
                  <span className="font-inter text-xs text-hueso truncate flex-1">
                    {a.nombre.split(' ').slice(-1)[0]}
                  </span>
                  <span className="font-mono text-[10px] text-acero shrink-0">{a.anio}</span>
                  <span className="font-mono text-xs text-bronce-claro shrink-0 w-6 text-right">
                    {a.rating}
                  </span>
                </>
              ) : (
                <span className="font-inter text-xs text-acero opacity-30 flex-1">—</span>
              )}
            </div>
          )
        })}
      </div>

      {/* ── Métricas ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 px-3 pt-3 border-t border-linea">
        {/* Rating total */}
        <div className="flex items-baseline justify-between">
          <span className="font-inter text-xs text-acero uppercase tracking-widest">Rating</span>
          <span
            style={{ fontFamily: 'var(--font-archivo)', fontWeight: 700, fontSize: 22, color: '#EDE9E1' }}
          >
            {metricas.ratingEquipo.toFixed(1)}
          </span>
        </div>

        {/* Base */}
        <MetricaBloque
          label="BASE"
          valor={metricas.base.toFixed(1)}
          detalle={
            n > 0
              ? `F ${metricas.promedioForwards.toFixed(1)} · B ${metricas.promedioBacks.toFixed(1)}`
              : ''
          }
          pct={null}
          barraColor=""
        />

        {/* Química — inactiva con n < 2 (no hay pares) */}
        <MetricaBloque
          label="QUÍMICA"
          valor={n >= 2 ? `+${metricas.bonusQuimica.toFixed(2)}` : '—'}
          detalle={n >= 2 ? `raw ${metricas.quimicaRaw} · ${Math.round(metricas.quimicaPct * 100)}%` : 'necesitás 2+ jugadores'}
          pct={n >= 2 ? metricas.quimicaPct : null}
          barraColor="#4DB6C8"
          maxLabel={n >= 2 ? '/8' : undefined}
          inactiva={n < 2}
        />

        {/* Experiencia — inactiva con n = 0 */}
        <MetricaBloque
          label="EXPERIENCIA"
          valor={n >= 1 ? `+${metricas.bonusExperiencia.toFixed(2)}` : '—'}
          detalle={n >= 1 ? `${metricas.capsXV} caps · ${Math.round(metricas.experienciaPct * 100)}%` : ''}
          pct={n >= 1 ? metricas.experienciaPct : null}
          barraColor="#6CC96E"
          maxLabel={n >= 1 ? '/4' : undefined}
          inactiva={n < 1}
        />
      </div>
    </div>
  )
}

// ─── Bloque de métrica ───────────────────────────────────────────────────────

interface MetricaBloqueProps {
  label: string
  valor: string
  detalle: string
  pct: number | null
  barraColor: string
  maxLabel?: string
  inactiva?: boolean
}

function MetricaBloque({ label, valor, detalle, pct, barraColor, maxLabel, inactiva }: MetricaBloqueProps) {
  return (
    <div className="flex flex-col gap-1" style={{ opacity: inactiva ? 0.35 : 1, transition: 'opacity 0.3s ease' }}>
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[10px] tracking-widest text-acero">{label}</span>
        <span className="font-mono text-sm" style={{ color: inactiva ? '#8C99A6' : '#C9A46A' }}>
          {valor}
          {maxLabel && <span className="text-acero text-[10px]">{maxLabel}</span>}
        </span>
      </div>
      {pct !== null && barra(pct, barraColor)}
      {detalle && (
        <span className="font-mono text-[9px] text-acero opacity-60">{detalle}</span>
      )}
    </div>
  )
}
