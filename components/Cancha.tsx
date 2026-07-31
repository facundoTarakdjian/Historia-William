'use client'

// Cancha.tsx
// Los 15 puestos sobre un campo de rugby, dibujado como plano de relevamiento náutico.
//
// Disposición vertical (forwards arriba, backs abajo):
//   Fila 1: 1  2  3     primera línea
//   Fila 2:  4  5       segundas
//   Fila 3: 6  8  7     tercera (N°8 al centro, alas a los lados)
//   Fila 4:    9        medio scrum
//   Fila 5:    10       apertura
//   Fila 6:  12 13      centros
//   Fila 7: 11    14    wings
//   Fila 8:    15       fullback

import { PuestoAsignado, Slot } from '@/lib/tipos'
import { colorParaCamadaEnMapa } from '@/lib/camada'

interface PuestoConfig {
  slot: Slot
  label: string
  col: number   // columna 1..5
  fila: number  // fila 1..8
}

const PUESTOS: PuestoConfig[] = [
  { slot: 1,  label: 'PI',  col: 1, fila: 1 },
  { slot: 2,  label: 'H',   col: 3, fila: 1 },
  { slot: 3,  label: 'PD',  col: 5, fila: 1 },
  { slot: 4,  label: '4',   col: 2, fila: 2 },
  { slot: 5,  label: '5',   col: 4, fila: 2 },
  { slot: 6,  label: '6',   col: 1, fila: 3 },
  { slot: 8,  label: '8',   col: 3, fila: 3 },
  { slot: 7,  label: '7',   col: 5, fila: 3 },
  { slot: 9,  label: '9',   col: 3, fila: 4 },
  { slot: 10, label: '10',  col: 3, fila: 5 },
  { slot: 12, label: '12',  col: 2, fila: 6 },
  { slot: 13, label: '13',  col: 4, fila: 6 },
  { slot: 11, label: '11',  col: 1, fila: 7 },
  { slot: 14, label: '14',  col: 5, fila: 7 },
  { slot: 15, label: '15',  col: 3, fila: 8 },
]

const FILAS = 8
const COLS  = 5

function apellido(nombre: string): string {
  return nombre.split(' ').slice(-1)[0]
}

interface Props {
  asignaciones: PuestoAsignado[]
  mapadeCamadas: Map<number, string>  // camada → color; gris si no está en el mapa
  slotsElegibles?: Slot[]
  onSlotClick?: (slot: Slot) => void
}

export default function Cancha({ asignaciones, mapadeCamadas, slotsElegibles = [], onSlotClick }: Props) {
  const asignMap = new Map(asignaciones.map(a => [a.slot, a]))

  return (
    <div
      role="img"
      aria-label="Campo de juego con los 15 puestos"
      className="relative w-full rounded-lg overflow-hidden"
      style={{
        background: '#0A2038',
        backgroundImage: `
          repeating-linear-gradient(
            0deg,
            transparent,
            transparent calc(12.5% - 0.5px),
            rgba(201,164,106,0.22) calc(12.5% - 0.5px),
            rgba(201,164,106,0.22) 12.5%
          )
        `,
      }}
    >
      {/* Línea de mitad de cancha — punteada */}
      <div
        aria-hidden="true"
        className="absolute left-4 right-4 pointer-events-none"
        style={{
          top: `${(4 / FILAS) * 100}%`,
          borderTop: '0.5px dashed rgba(201,164,106,0.35)',
        }}
      />

      {/* Grid de puestos */}
      <div
        className="relative"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gridTemplateRows: `repeat(${FILAS}, 1fr)`,
          aspectRatio: '3/4',
          padding: '8px',
          gap: 0,
        }}
      >
        {PUESTOS.map(({ slot, label, col, fila }) => {
          const asignado = asignMap.get(slot)
          const esElegible = slotsElegibles.includes(slot)
          const clickeable = esElegible && onSlotClick != null

          return (
            <div
              key={slot}
              style={{
                gridColumn: col,
                gridRow: fila,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <PuestoCirculo
                slot={slot}
                label={label}
                asignado={asignado}
                mapadeCamadas={mapadeCamadas}
                esElegible={esElegible}
                clickeable={clickeable}
                onClick={clickeable ? () => onSlotClick(slot) : undefined}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Círculo de puesto ───────────────────────────────────────────────────────

interface CirculoProps {
  slot: Slot
  label: string
  asignado: PuestoAsignado | undefined
  mapadeCamadas: Map<number, string>
  esElegible: boolean
  clickeable: boolean
  onClick?: () => void
}

function PuestoCirculo({ slot, label, asignado, mapadeCamadas, esElegible, clickeable, onClick }: CirculoProps) {
  // Color de camada: solo si la camada está en el mapa (alguien ya la drafteó)
  const camadaColor = asignado ? colorParaCamadaEnMapa(asignado.camada, mapadeCamadas) : null

  const baseStyle: React.CSSProperties = {
    width: 52,
    height: 52,
    borderRadius: '50%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    cursor: clickeable ? 'pointer' : 'default',
    transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
    border: asignado
      ? `1.5px solid #B08D57`
      : esElegible
        ? `1.5px solid #C9A46A`
        : `1.5px dashed rgba(176,141,87,0.55)`,
    background: asignado ? '#123454' : 'transparent',
    boxShadow: esElegible && !asignado ? '0 0 0 3px rgba(201,164,106,0.25)' : 'none',
    outline: 'none',
  }

  const inner = asignado ? (
    <>
      {/* Barra de camada: gris neutro si la camada solo tiene este jugador,
          color si hay más de uno de esa camada en el XV */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: -6,
          top: '15%',
          width: 3,
          height: '70%',
          borderRadius: 2,
          background: camadaColor ?? '#8C99A6',
          // Glow solo cuando el color está activo (camada en el mapa)
          boxShadow: camadaColor !== '#8C99A6' && camadaColor !== null
            ? `0 0 5px ${camadaColor}99`
            : 'none',
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
        }}
      />
      <span
        style={{
          fontFamily: 'var(--font-archivo)',
          fontWeight: 700,
          fontSize: 13,
          lineHeight: 1,
          color: '#EDE9E1',
          letterSpacing: '-0.01em',
        }}
      >
        {slot}
      </span>
      <span
        style={{
          fontFamily: 'var(--font-inter)',
          fontSize: 9,
          lineHeight: 1.1,
          color: '#8C99A6',
          marginTop: 2,
          maxWidth: 44,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          textAlign: 'center',
        }}
      >
        {apellido(asignado.nombre)}
      </span>
    </>
  ) : (
    <span
      style={{
        fontFamily: 'var(--font-archivo)',
        fontWeight: 700,
        fontSize: 12,
        color: esElegible ? '#C9A46A' : 'rgba(176,141,87,0.55)',
      }}
    >
      {label}
    </span>
  )

  if (clickeable) {
    return (
      <button
        type="button"
        aria-label={`Asignar al puesto ${slot}`}
        onClick={onClick}
        style={baseStyle}
        className="focus-visible:ring-2 focus-visible:ring-bronce-claro"
        onMouseEnter={e => {
          ;(e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 0 4px rgba(201,164,106,0.4)'
        }}
        onMouseLeave={e => {
          ;(e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 0 3px rgba(201,164,106,0.25)'
        }}
      >
        {inner}
      </button>
    )
  }

  return (
    <div
      aria-label={asignado ? `Puesto ${slot}: ${asignado.nombre}` : `Puesto ${slot} libre`}
      style={baseStyle}
    >
      {inner}
    </div>
  )
}
