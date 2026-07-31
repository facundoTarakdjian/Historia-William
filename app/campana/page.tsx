'use client'

// campana/page.tsx — Flujo mobile-first, fecha por fecha.
//
// Máquina de estados local:
//   'pre'       → pantalla previa: fixture + botón "Jugar"
//   'revelando' → animación de eventos de scoring
//   'post'      → resumen del partido + resto de la fecha + tabla
//   'completa'  → temporada terminada (tabla final + playoffs)
//
// fechaRevelada (del contexto) = cuántas fechas ya se revelaron (0–13).

import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useCampana } from '@/components/CampanaProvider'
import RevealPartido from '@/components/RevealPartido'
import PantallaPlayoffs from '@/components/PantallaPlayoffs'
import { TarjetaCampana, compartirTarjeta } from '@/components/TarjetaCampana'
import { generarSecuenciaEventos } from '@/lib/secuenciaEventos'
import { restoFecha } from '@/lib/restoFecha'
import rivalesData from '@/data/rivales.json'
import type { FilaTabla, PartidoLiceo, PuestoAsignado, ResultadoPartido, MetricasEquipo } from '@/lib/tipos'

// ─── Lookups estáticos ───────────────────────────────────────────────────────

const LICEO_ID     = 'liceo-naval'
const LICEO_NOMBRE = 'William'
const LICEO_CORTO  = 'LIC'

const teamNombre = new Map<string, string>([[LICEO_ID, 'Liceo Naval']])
const teamCorto  = new Map<string, string>([[LICEO_ID, LICEO_CORTO]])

for (const r of rivalesData.rivales) {
  teamNombre.set(r.id, r.nombre)
  teamCorto.set(r.id,  r.corto)
}

// ─── Tipos ───────────────────────────────────────────────────────────────────

type Fase = 'pre' | 'revelando' | 'post' | 'playoffs' | 'completa'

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

// ─── Página ──────────────────────────────────────────────────────────────────

export default function CampanaPage() {
  const {
    estado, campana, isHydrated,
    modoRapido, setModoRapido,
    avanzarFecha, reiniciar,
  } = useCampana()
  const router = useRouter()

  // Fase local (no persiste: refresh vuelve a 'post' de la última fecha revelada)
  const [fase, setFase] = useState<Fase>('pre')

  // Redirigir si no hay XV
  useEffect(() => {
    if (isHydrated && !estado) router.replace('/draft')
  }, [isHydrated, estado, router])

  // Fase inicial derivada de fechaRevelada
  useEffect(() => {
    if (!estado || !campana) return
    if (estado.fechaRevelada >= 13) {
      setFase(campana.clasificado ? 'playoffs' : 'completa')
    } else if (estado.fechaRevelada > 0) {
      setFase('post')
    } else {
      setFase('pre')
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps — solo al montar

  if (!estado || !campana) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <span className="font-mono text-sm text-acero">Cargando…</span>
      </div>
    )
  }

  const { fechaRevelada, asignaciones, seed } = estado
  const todasReveladas = fechaRevelada >= 13

  // Índices y datos del partido en curso
  const idxProximo = fechaRevelada          // índice de la próxima a revelar (0-based)
  const idxActual  = fechaRevelada - 1      // índice de la última revelada

  const partidoProximo = campana.partidosLiceo[idxProximo]  // para 'pre' y 'revelando'
  const partidoActual  = campana.partidosLiceo[idxActual]   // para 'post'

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleJugar = useCallback(() => {
    if (modoRapido) {
      avanzarFecha()
      setFase('post')
    } else {
      setFase('revelando')
    }
  }, [modoRapido, avanzarFecha])

  const handleRevealComplete = useCallback(() => {
    avanzarFecha()
    setFase('post')
  }, [avanzarFecha])

  const handleSiguienteFecha = useCallback(() => {
    if (fechaRevelada >= 13) {
      // Si clasificó, ir directo a playoffs; si no, a la vista de tabla
      setFase(campana?.clasificado ? 'playoffs' : 'completa')
    } else {
      setFase('pre')
    }
  }, [fechaRevelada, campana?.clasificado])

  // ── Render según fase ──────────────────────────────────────────────────────

  return (
    <div className="min-h-dvh flex flex-col" style={{ maxWidth: 480, margin: '0 auto' }}>
      {/* Header persistente */}
      <header
        className="flex items-center justify-between px-4 py-3 shrink-0"
        style={{ borderBottom: `1px solid ${C.linea}` }}
      >
        <Link
          href="/"
          className="font-inter font-semibold text-sm hover:text-bronce-claro transition-colors"
          style={{ color: C.hueso }}
        >
          Historia<span style={{ color: C.bronce }}>·</span>William
        </Link>
        <span className="font-mono text-[10px] tracking-[0.2em]" style={{ color: C.acero }}>
          CAMPAÑA 2013
        </span>
        <span className="font-mono text-[9px] opacity-30" style={{ color: C.acero }}>
          {seed}
        </span>
      </header>

      {/* Contenido por fase */}
      <div className="flex-1 flex flex-col min-h-0">
        {fase === 'pre' && partidoProximo && (
          <PantallaPrePartido
            partido={partidoProximo}
            fechaNum={idxProximo + 1}
            modoRapido={modoRapido}
            onModoRapidoChange={setModoRapido}
            onJugar={handleJugar}
          />
        )}

        {fase === 'revelando' && partidoProximo && (
          <PantallaReveal
            partido={partidoProximo}
            plantel={asignaciones}
            seed={seed}
            onComplete={handleRevealComplete}
            modoRapido={modoRapido}
          />
        )}

        {fase === 'post' && partidoActual && (
          <PantallaPost
            partido={partidoActual}
            fechaNum={idxActual + 1}
            seed={seed}
            tablaActual={campana.tablasPorFecha[idxActual]}
            tablaAnterior={idxActual > 0 ? campana.tablasPorFecha[idxActual - 1] : null}
            todasReveladas={todasReveladas}
            onSiguiente={handleSiguienteFecha}
          />
        )}

        {fase === 'playoffs' && campana.clasificado && campana.playoffs && (
          <PantallaPlayoffs
            playoffs={campana.playoffs}
            tabla={campana.tabla}
            posicionLiceo={campana.posicionLiceo}
            plantel={asignaciones}
            seed={seed}
            modoRapido={modoRapido}
            metricas={estado.metricas}
            onVerTablaFinal={() => setFase('completa')}
            onReinicio={reiniciar}
          />
        )}

        {fase === 'completa' && (
          <PantallaCompleta
            tabla={campana.tabla}
            posicionLiceo={campana.posicionLiceo}
            clasificado={campana.clasificado}
            metricas={estado.metricas}
            plantel={asignaciones}
            onReinicio={reiniciar}
            onIrPlayoffs={campana.clasificado ? () => setFase('playoffs') : undefined}
          />
        )}
      </div>
    </div>
  )
}

// ─── Pantalla PRE-PARTIDO ─────────────────────────────────────────────────────

function PantallaPrePartido({
  partido,
  fechaNum,
  modoRapido,
  onModoRapidoChange,
  onJugar,
}: {
  partido: PartidoLiceo
  fechaNum: number
  modoRapido: boolean
  onModoRapidoChange: (v: boolean) => void
  onJugar: () => void
}) {
  const rivalNombre = teamNombre.get(partido.rivalId) ?? partido.rivalId
  const condicion   = partido.esLocal ? 'LOCAL' : 'VISITANTE'

  const ganamos = partido.resultado.puntosLocal > partido.resultado.puntosVisitante

  return (
    <div className="flex flex-col flex-1 px-4 py-6 gap-6">
      {/* Etiqueta de fecha */}
      <div className="text-center">
        <span className="font-mono text-[10px] tracking-widest uppercase" style={{ color: C.acero }}>
          Fecha {fechaNum} de 13
        </span>
      </div>

      {/* Tarjeta del partido */}
      <div
        className="rounded-2xl p-6 flex flex-col gap-5"
        style={{
          background: C.panel,
          border: `1px solid rgba(176,141,87,0.25)`,
        }}
      >
        {/* Condición */}
        <div className="flex justify-center">
          <span
            className="font-mono text-[10px] tracking-widest px-3 py-1 rounded-full"
            style={{
              background: 'rgba(176,141,87,0.12)',
              border: `1px solid rgba(176,141,87,0.3)`,
              color: C.bronceClaor,
            }}
          >
            {condicion}
          </span>
        </div>

        {/* Equipos */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col items-center flex-1 gap-1">
            <span
              className="font-archivo text-4xl font-bold"
              style={{ color: C.bronceClaor }}
            >
              {LICEO_CORTO}
            </span>
            <span className="font-inter text-xs text-center" style={{ color: C.acero }}>
              William
            </span>
          </div>

          <span className="font-mono text-2xl" style={{ color: 'rgba(140,153,166,0.3)' }}>
            vs
          </span>

          <div className="flex flex-col items-center flex-1 gap-1">
            <span
              className="font-archivo text-4xl font-bold"
              style={{ color: C.hueso }}
            >
              {teamCorto.get(partido.rivalId) ?? '???'}
            </span>
            <span className="font-inter text-xs text-center" style={{ color: C.acero }}>
              {rivalNombre}
            </span>
          </div>
        </div>
      </div>

      {/* Toggle modo rápido */}
      <button
        type="button"
        onClick={() => onModoRapidoChange(!modoRapido)}
        className="flex items-center gap-3 py-3 px-4 rounded-xl w-full transition-colors active:opacity-70"
        style={{
          background: modoRapido ? 'rgba(176,141,87,0.08)' : 'transparent',
          border: `1px solid ${modoRapido ? 'rgba(176,141,87,0.3)' : C.linea}`,
        }}
      >
        {/* Pill toggle */}
        <div
          className="relative shrink-0"
          style={{ width: 40, height: 22 }}
        >
          <div
            className="absolute inset-0 rounded-full transition-colors"
            style={{ background: modoRapido ? 'rgba(176,141,87,0.6)' : 'rgba(140,153,166,0.2)' }}
          />
          <div
            className="absolute top-[3px] rounded-full transition-transform"
            style={{
              width: 16, height: 16,
              background: modoRapido ? C.bronceClaor : C.acero,
              left: 3,
              transform: modoRapido ? 'translateX(18px)' : 'translateX(0)',
            }}
          />
        </div>
        <div className="flex flex-col items-start gap-0.5">
          <span className="font-inter text-sm font-semibold" style={{ color: C.hueso }}>
            Modo rápido
          </span>
          <span className="font-mono text-[10px]" style={{ color: C.acero }}>
            Resultado instantáneo, sin animación
          </span>
        </div>
      </button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Botón Jugar */}
      <button
        type="button"
        onClick={onJugar}
        className="w-full py-5 rounded-2xl font-inter text-lg font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
        style={{
          background: 'linear-gradient(135deg, #0D2D4A 0%, #123454 100%)',
          border: `2px solid rgba(176,141,87,0.6)`,
          color: C.hueso,
        }}
      >
        {modoRapido ? 'Ver resultado →' : 'Jugar ▶'}
      </button>

      {/* Safe area iOS */}
      <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }} />
    </div>
  )
}

// ─── Pantalla REVEAL ─────────────────────────────────────────────────────────

function PantallaReveal({
  partido,
  plantel,
  seed,
  onComplete,
  modoRapido,
}: {
  partido: PartidoLiceo
  plantel: PuestoAsignado[]
  seed: string
  onComplete: () => void
  modoRapido: boolean
}) {
  const { resultado, esLocal, rivalId, fecha } = partido
  const rivalCorto = teamCorto.get(rivalId) ?? rivalId.toUpperCase()

  const ptsLiceoFinal = esLocal ? resultado.puntosLocal    : resultado.puntosVisitante
  const ptsRivalFinal = esLocal ? resultado.puntosVisitante : resultado.puntosLocal
  const rivalNombre   = teamNombre.get(rivalId) ?? rivalId

  const eventos = useMemo(
    () =>
      generarSecuenciaEventos(
        resultado,
        plantel,
        rivalNombre,
        `${seed}:reveal:${fecha}`
      ),
    [resultado, plantel, rivalNombre, seed, fecha]
  )

  return (
    <RevealPartido
      nombreLocal={LICEO_NOMBRE}
      nombreRival={rivalCorto}
      liceoEsLocal={esLocal}
      eventos={eventos}
      puntosFinalesLiceo={ptsLiceoFinal}
      puntosFinalesRival={ptsRivalFinal}
      modoRapido={modoRapido}
      onComplete={onComplete}
    />
  )
}

// ─── Pantalla POST-PARTIDO ───────────────────────────────────────────────────

function PantallaPost({
  partido,
  fechaNum,
  seed,
  tablaActual,
  tablaAnterior,
  todasReveladas,
  onSiguiente,
}: {
  partido: PartidoLiceo
  fechaNum: number
  seed: string
  tablaActual: FilaTabla[]
  tablaAnterior: FilaTabla[] | null
  todasReveladas: boolean
  onSiguiente: () => void
}) {
  const { resultado, esLocal, rivalId } = partido
  const rivalNombre = teamNombre.get(rivalId)  ?? rivalId
  const rivalCorto  = teamCorto.get(rivalId)   ?? rivalId.toUpperCase()

  const ptsLiceo = esLocal ? resultado.puntosLocal    : resultado.puntosVisitante
  const ptsRival = esLocal ? resultado.puntosVisitante : resultado.puntosLocal
  const ganamos  = ptsLiceo > ptsRival
  const empate   = ptsLiceo === ptsRival
  const colorRes = ganamos ? C.verde : empate ? C.bronceClaor : C.rojo
  const labelRes = ganamos ? 'VICTORIA' : empate ? 'EMPATE' : 'DERROTA'

  // Posición actual de Liceo
  const posActual   = tablaActual.findIndex(f => f.equipoId === LICEO_ID) + 1
  const posAnterior = tablaAnterior
    ? tablaAnterior.findIndex(f => f.equipoId === LICEO_ID) + 1
    : null
  const movimiento = posAnterior !== null ? posAnterior - posActual : 0 // positivo = subió

  // Resto de la fecha (3 partidos inter-rival relevantes)
  const resto = useMemo(
    () => restoFecha(seed, fechaNum, tablaActual, posActual),
    [seed, fechaNum, tablaActual, posActual]
  )

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      <div className="px-4 py-5 flex flex-col gap-6 pb-8">

        {/* ── Resultado propio ─────────────────────────────────────────────── */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{ border: `1px solid ${colorRes}30` }}
        >
          {/* Cabecera */}
          <div
            className="flex items-center justify-between px-4 py-2.5"
            style={{ background: `${colorRes}10`, borderBottom: `1px solid ${colorRes}20` }}
          >
            <span className="font-mono text-[10px] tracking-widest" style={{ color: C.acero }}>
              FECHA {fechaNum} · {esLocal ? 'LOCAL' : 'VISITANTE'}
            </span>
            <span
              className="font-mono text-[10px] font-bold tracking-widest"
              style={{ color: colorRes }}
            >
              {labelRes}
            </span>
          </div>

          {/* Marcador */}
          <div className="px-5 py-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1 flex-1">
                <span className="font-mono text-[10px]" style={{ color: C.bronceClaor }}>
                  {LICEO_NOMBRE}
                </span>
                <span
                  className="font-archivo"
                  style={{ fontSize: 52, fontWeight: 800, lineHeight: 1, color: colorRes }}
                >
                  {ptsLiceo}
                </span>
              </div>

              <span className="font-mono text-xl" style={{ color: 'rgba(140,153,166,0.3)' }}>
                –
              </span>

              <div className="flex flex-col gap-1 flex-1 items-end">
                <span className="font-mono text-[10px]" style={{ color: C.acero }}>
                  {rivalCorto}
                </span>
                <span
                  className="font-archivo text-right"
                  style={{ fontSize: 52, fontWeight: 800, lineHeight: 1, color: C.hueso }}
                >
                  {ptsRival}
                </span>
              </div>
            </div>

            {/* Desglose */}
            <div
              className="mt-4 pt-3 grid gap-1.5"
              style={{ borderTop: `1px solid ${C.linea}` }}
            >
              {[
                { label: 'tries',  lic: esLocal ? resultado.triesLocal : resultado.triesVisitante,
                                   riv: esLocal ? resultado.triesVisitante : resultado.triesLocal },
                { label: 'conv',   lic: esLocal ? resultado.conversionesLocal : resultado.conversionesVisitante,
                                   riv: esLocal ? resultado.conversionesVisitante : resultado.conversionesLocal },
                { label: 'pen',    lic: esLocal ? resultado.penalesLocal : resultado.penalesVisitante,
                                   riv: esLocal ? resultado.penalesVisitante : resultado.penalesLocal },
              ].map(({ label, lic, riv }) => (
                <div
                  key={label}
                  className="grid font-mono text-xs"
                  style={{ gridTemplateColumns: '1fr 40px 1fr' }}
                >
                  <span style={{ color: C.bronceClaor, fontWeight: 600 }}>{lic}</span>
                  <span className="text-center text-[9px]" style={{ color: 'rgba(140,153,166,0.4)' }}>
                    {label}
                  </span>
                  <span style={{ color: C.acero }}>{riv}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Resto de la fecha ─────────────────────────────────────────────── */}
        <section>
          <p className="font-mono text-[10px] tracking-widest uppercase mb-3" style={{ color: C.acero }}>
            Resto de la fecha
          </p>
          <div className="flex flex-col gap-1.5">
            {resto.map((r, i) => {
              const ganoLocal = r.puntosLocal > r.puntosVisitante
              return (
                <div
                  key={i}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg"
                  style={{
                    background: r.esRelevante
                      ? 'rgba(13,45,74,0.7)'
                      : 'rgba(13,45,74,0.3)',
                    border: r.esRelevante ? `1px solid ${C.linea}` : 'none',
                  }}
                >
                  {/* Local */}
                  <span
                    className="font-mono text-xs w-9 shrink-0"
                    style={{ color: ganoLocal ? C.hueso : C.acero }}
                  >
                    {r.cortoLocal}
                  </span>
                  <span
                    className="font-mono text-xs font-bold"
                    style={{ color: ganoLocal ? C.hueso : C.acero }}
                  >
                    {r.puntosLocal}
                  </span>

                  <span className="font-mono text-[9px] flex-1 text-center" style={{ color: 'rgba(140,153,166,0.3)' }}>
                    –
                  </span>

                  <span
                    className="font-mono text-xs font-bold"
                    style={{ color: !ganoLocal ? C.hueso : C.acero }}
                  >
                    {r.puntosVisitante}
                  </span>
                  <span
                    className="font-mono text-xs w-9 shrink-0 text-right"
                    style={{ color: !ganoLocal ? C.hueso : C.acero }}
                  >
                    {r.cortoVisitante}
                  </span>

                  {/* Badges */}
                  <div className="flex gap-1 ml-1 shrink-0">
                    {r.esSorpresa && (
                      <span
                        className="font-mono text-[8px] px-1.5 py-0.5 rounded"
                        style={{ background: 'rgba(232,84,78,0.15)', color: C.rojo, border: `1px solid rgba(232,84,78,0.3)` }}
                      >
                        ⚡
                      </span>
                    )}
                    {r.esRelevante && !r.esSorpresa && (
                      <span
                        className="font-mono text-[8px] px-1.5 py-0.5 rounded"
                        style={{ background: 'rgba(176,141,87,0.1)', color: C.bronceClaor, border: `1px solid rgba(176,141,87,0.2)` }}
                      >
                        👀
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* ── Tabla compacta ────────────────────────────────────────────────── */}
        <TablaCompacta
          tabla={tablaActual}
          posActual={posActual}
          movimiento={movimiento}
          fechaNum={fechaNum}
        />

        {/* ── Botón siguiente ───────────────────────────────────────────────── */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onSiguiente}
            className="w-full py-5 rounded-2xl font-inter text-base font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2"
            style={{
              background: todasReveladas
                ? 'linear-gradient(135deg, rgba(176,141,87,0.15) 0%, rgba(176,141,87,0.08) 100%)'
                : 'linear-gradient(135deg, #0D2D4A 0%, #123454 100%)',
              border: `2px solid rgba(176,141,87,0.5)`,
              color: C.hueso,
            }}
          >
            {todasReveladas ? 'Ver temporada completa →' : 'Siguiente fecha →'}
          </button>
        </div>

      </div>
      {/* Safe area iOS */}
      <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 16px)' }} />
    </div>
  )
}

// ─── Tabla compacta ───────────────────────────────────────────────────────────

function TablaCompacta({
  tabla,
  posActual,
  movimiento,
  fechaNum,
}: {
  tabla: FilaTabla[]
  posActual: number
  movimiento: number
  fechaNum: number
}) {
  // Mostrar máximo 7 filas centradas en Liceo (3 arriba, 3 abajo si existen)
  const liceoIdx = tabla.findIndex(f => f.equipoId === LICEO_ID)
  const startIdx = Math.max(0, Math.min(liceoIdx - 3, tabla.length - 7))
  const endIdx   = Math.min(tabla.length, startIdx + 7)
  const filas    = tabla.slice(startIdx, endIdx)
  const showTop  = startIdx > 0
  const showBot  = endIdx < tabla.length

  const flechaMovimiento = movimiento > 0 ? `↑${movimiento}` : movimiento < 0 ? `↓${Math.abs(movimiento)}` : '='
  const colorMovimiento  = movimiento > 0 ? C.verde : movimiento < 0 ? C.rojo : C.acero

  return (
    <section>
      {/* Cabecera */}
      <div className="flex items-baseline justify-between mb-3">
        <p className="font-mono text-[10px] tracking-widest uppercase" style={{ color: C.acero }}>
          Tabla · Fecha {fechaNum}
        </p>
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold" style={{ color: colorMovimiento }}>
            {flechaMovimiento}
          </span>
          <span className="font-mono text-[10px]" style={{ color: C.bronceClaor }}>
            {posActual}° lugar
          </span>
        </div>
      </div>

      <div
        className="rounded-xl overflow-hidden"
        style={{ border: `1px solid ${C.linea}` }}
      >
        {/* Cabecera de columnas */}
        <div
          className="grid px-3 py-2 font-mono text-[9px]"
          style={{
            gridTemplateColumns: '20px 1fr 18px 18px 18px 30px',
            background: '#0D2D4A',
            borderBottom: `1px solid ${C.linea}`,
            color: C.acero,
          }}
        >
          {['#', 'EQ', 'PG', 'PP', 'DIF', 'PTS'].map(h => (
            <span key={h}>{h}</span>
          ))}
        </div>

        {/* Elipsis superior */}
        {showTop && (
          <div className="px-3 py-1.5 font-mono text-[9px] text-center" style={{ color: 'rgba(140,153,166,0.3)' }}>
            ···
          </div>
        )}

        {filas.map((fila, i) => {
          const pos     = startIdx + i + 1
          const esLiceo = fila.equipoId === LICEO_ID
          const esTop4  = pos <= 4

          return (
            <div key={fila.equipoId}>
              {/* Línea de corte */}
              {pos === 5 && (
                <div
                  aria-hidden="true"
                  style={{ height: 1, borderBottom: `1px dashed rgba(201,164,106,0.25)` }}
                />
              )}
              <div
                className="grid items-center px-3 py-2.5 font-mono text-xs"
                style={{
                  gridTemplateColumns: '20px 1fr 18px 18px 30px 30px',
                  background: esLiceo
                    ? 'rgba(176,141,87,0.09)'
                    : 'transparent',
                  borderBottom: `1px solid rgba(237,233,225,0.03)`,
                }}
              >
                <span style={{ color: esTop4 ? C.bronceClaor : C.acero }}>{pos}</span>

                <span
                  className="font-inter text-[11px] truncate"
                  style={{ color: esLiceo ? C.bronceClaor : esTop4 ? C.hueso : C.acero, fontWeight: esLiceo ? 700 : 400 }}
                >
                  {teamCorto.get(fila.equipoId) ?? fila.equipoId}
                  {esLiceo && <span style={{ opacity: 0.6 }}> ★</span>}
                </span>

                <span style={{ color: esLiceo ? C.bronceClaor : C.acero }}>{fila.pg}</span>
                <span style={{ color: C.acero }}>{fila.pp}</span>

                <span style={{
                  color: fila.diff > 0 ? C.verde : fila.diff < 0 ? C.rojo : C.acero,
                }}>
                  {fila.diff > 0 ? '+' : ''}{fila.diff}
                </span>

                <span style={{
                  color: esLiceo ? C.bronceClaor : esTop4 ? C.hueso : C.acero,
                  fontWeight: esLiceo ? 700 : 400,
                }}>
                  {fila.puntos}
                </span>
              </div>
            </div>
          )
        })}

        {/* Elipsis inferior */}
        {showBot && (
          <div className="px-3 py-1.5 font-mono text-[9px] text-center" style={{ color: 'rgba(140,153,166,0.3)' }}>
            ···
          </div>
        )}
      </div>
    </section>
  )
}

// ─── Pantalla COMPLETA ────────────────────────────────────────────────────────

function PantallaCompleta({
  tabla,
  posicionLiceo,
  clasificado,
  metricas,
  plantel,
  onReinicio,
  onIrPlayoffs,
}: {
  tabla: FilaTabla[]
  posicionLiceo: number
  clasificado: boolean
  metricas: MetricasEquipo
  plantel: PuestoAsignado[]
  onReinicio: () => void
  onIrPlayoffs?: () => void
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [sharing, setSharing] = useState(false)

  const filaLiceo = tabla.find(f => f.equipoId === LICEO_ID)
  const pg = filaLiceo?.pg ?? 0
  const pe = filaLiceo?.pe ?? 0
  const pp = filaLiceo?.pp ?? 0
  const diff = filaLiceo?.diff ?? 0

  const mvp = plantel.length > 0
    ? [...plantel].sort((a, b) => b.rating - a.rating)[0]
    : null

  // Label según posición final
  const condicionLabel = clasificado ? 'CLASIFICADO' : `${posicionLiceo}° LUGAR`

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
    <div className="flex-1 overflow-y-auto">
      <div className="px-4 py-6 flex flex-col gap-6">

        {/* Banner resultado */}
        <div
          className="rounded-2xl px-5 py-5 text-center"
          style={{
            background: clasificado ? 'rgba(176,141,87,0.08)' : 'rgba(13,45,74,0.5)',
            border: `1px solid ${clasificado ? 'rgba(176,141,87,0.3)' : C.linea}`,
          }}
        >
          <p className="font-mono text-[10px] tracking-widest uppercase mb-2" style={{ color: C.acero }}>
            Fase regular · Temporada 2013
          </p>
          <p
            className="font-archivo"
            style={{ fontSize: 56, fontWeight: 800, lineHeight: 1, color: clasificado ? C.bronceClaor : C.hueso }}
          >
            {posicionLiceo}°
          </p>
          <p className="font-inter text-sm mt-2" style={{ color: C.acero }}>
            {clasificado ? '¡Clasificaste a los playoffs!' : 'Fuera del Top 4. Temporada finalizada.'}
          </p>
        </div>

        {/* CTA playoffs */}
        {clasificado && onIrPlayoffs && (
          <button
            type="button"
            onClick={onIrPlayoffs}
            className="w-full py-5 rounded-2xl font-inter text-lg font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
            style={{
              background: 'linear-gradient(135deg, rgba(176,141,87,0.18) 0%, rgba(176,141,87,0.06) 100%)',
              border: `2px solid ${C.bronce}`,
              color: C.hueso,
            }}
          >
            Ir a los Playoffs →
          </button>
        )}

        {/* Tarjeta compartible */}
        <div>
          <p className="font-mono text-[10px] tracking-widest uppercase mb-3" style={{ color: C.acero }}>
            Resumen de campaña
          </p>
          <TarjetaCampana
            ref={cardRef}
            condicionLabel={condicionLabel}
            esCampeon={false}
            rating={metricas.ratingEquipo}
            pg={pg}
            pe={pe}
            pp={pp}
            diff={diff}
            mvpNombre={mvp?.nombre}
          />
          <button
            type="button"
            onClick={handleCompartir}
            disabled={sharing}
            className="w-full mt-3 py-3.5 rounded-xl font-inter text-sm font-semibold transition-all active:opacity-70 disabled:opacity-50"
            style={{
              background: 'rgba(176,141,87,0.06)',
              border: `1px solid rgba(176,141,87,0.25)`,
              color: C.bronceClaor,
            }}
          >
            {sharing ? 'Generando imagen…' : 'Compartir campaña ↗'}
          </button>
        </div>

        {/* Tabla final completa */}
        <section>
          <p className="font-mono text-[10px] tracking-widest uppercase mb-3" style={{ color: C.acero }}>
            Tabla final · Top 14 URBA 2013
          </p>
          <TablaFinal tabla={tabla} posicionLiceo={posicionLiceo} />
        </section>

        {/* Acciones */}
        <div className="flex flex-col gap-3 pt-2">
          <Link
            href="/draft"
            className="block w-full py-4 rounded-2xl font-inter text-base font-bold text-center transition-all active:scale-[0.98] focus-visible:outline-none"
            style={{
              background: 'linear-gradient(135deg, #0D2D4A 0%, #123454 100%)',
              border: `2px solid rgba(176,141,87,0.5)`,
              color: C.hueso,
            }}
          >
            Volver al draft
          </Link>
          <button
            type="button"
            onClick={onReinicio}
            className="w-full py-3.5 rounded-xl font-inter text-sm transition-all active:opacity-70 focus-visible:outline-none"
            style={{
              border: `1px solid rgba(140,153,166,0.2)`,
              color: C.acero,
            }}
          >
            Nuevo draft
          </button>
        </div>
      </div>
      <div style={{ paddingBottom: 'env(safe-area-inset-bottom, 16px)' }} />
    </div>
  )
}

// ─── Tabla final completa ─────────────────────────────────────────────────────

function TablaFinal({ tabla, posicionLiceo }: { tabla: FilaTabla[]; posicionLiceo: number }) {
  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ border: `1px solid ${C.linea}` }}
    >
      <div
        className="grid px-3 py-2 font-mono text-[9px]"
        style={{
          gridTemplateColumns: '20px 1fr 22px 22px 22px 42px 30px',
          background: C.panel,
          borderBottom: `1px solid ${C.linea}`,
          color: C.acero,
        }}
      >
        {['#', 'EQUIPO', 'PJ', 'PG', 'PP', 'DIF', 'PTS'].map(h => (
          <span key={h}>{h}</span>
        ))}
      </div>

      {tabla.map((fila, idx) => {
        const pos     = idx + 1
        const esLiceo = fila.equipoId === LICEO_ID
        const esTop4  = pos <= 4

        return (
          <div key={fila.equipoId}>
            {pos === 5 && (
              <div
                aria-hidden="true"
                style={{ height: 1, borderBottom: `1px dashed rgba(201,164,106,0.3)` }}
              />
            )}
            <div
              className="grid items-center px-3 py-[7px] font-mono text-xs"
              style={{
                gridTemplateColumns: '20px 1fr 22px 22px 22px 42px 30px',
                background: esLiceo ? 'rgba(176,141,87,0.08)' : 'transparent',
                borderBottom: `1px solid rgba(237,233,225,0.03)`,
              }}
            >
              <span style={{ color: esTop4 ? C.bronceClaor : C.acero }}>{pos}</span>
              <span
                className="font-inter text-[11px] truncate"
                style={{ color: esLiceo ? C.bronceClaor : esTop4 ? C.hueso : C.acero, fontWeight: esLiceo ? 700 : 400 }}
              >
                {teamCorto.get(fila.equipoId) ?? fila.equipoId}
                {esLiceo && <span style={{ opacity: 0.6 }}> ★</span>}
              </span>
              <span style={{ color: C.acero }}>{fila.pj}</span>
              <span style={{ color: esLiceo ? C.bronceClaor : C.acero }}>{fila.pg}</span>
              <span style={{ color: C.acero }}>{fila.pp}</span>
              <span style={{ color: fila.diff > 0 ? C.verde : fila.diff < 0 ? C.rojo : C.acero }}>
                {fila.diff > 0 ? '+' : ''}{fila.diff}
              </span>
              <span style={{ color: esLiceo ? C.bronceClaor : esTop4 ? C.hueso : C.acero, fontWeight: esLiceo ? 700 : 400 }}>
                {fila.puntos}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

