// Tipos del dominio derivados del contrato de jugadores.json
// Ningún campo `any`. Actualizar si el JSON cambia estructura.

export type Slot = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15

export const TODOS_SLOTS: Slot[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

export interface TemporadaJugador {
  anio: number
  rating: number
  numero: number
  titular: boolean
  caps: number
  capsAcum: number
}

export interface Jugador {
  id: string
  nombre: string
  camada: number
  posiciones: string[]
  slotsElegibles: Slot[]
  debut: number
  debutReal: number
  ultima: number
  peak: number
  capsPrevios: number
  capsTotales: number
  temporadas: TemporadaJugador[]
}

// Proyección de un jugador en el contexto de un año sorteado
export interface JugadorEnAnio {
  jugador: Jugador
  temporada: TemporadaJugador
  // Slots donde puede ir dado lo que queda libre en el XV
  slotsLibresElegibles: Slot[]
  // Si ya está en el XV (bloqueado por id)
  yaElegido: boolean
}

// Un puesto del XV ya asignado. Guarda los datos del año en que fue elegido,
// porque rating y caps son del año sorteado, no del pico ni del total.
export interface PuestoAsignado {
  slot: Slot
  jugadorId: string
  anio: number           // año del sorteo
  rating: number         // rating de ese año
  capsAcum: number       // caps acumulados al final de ese año
  nombre: string         // apellido + nombre del jugador (cacheado para display)
  camada: number         // año de nacimiento (cacheado para química visual)
  slotsElegibles: Slot[] // slots elegibles del jugador (cacheados para química)
  aniosTemporadas: number[] // años en que jugó en primera (cacheado para química)
}

// Métricas del XV, calculables sobre un XV parcial
export interface MetricasEquipo {
  base: number
  promedioForwards: number
  promedioBacks: number
  quimicaRaw: number
  quimicaPct: number
  bonusQuimica: number
  capsXV: number
  experienciaPct: number
  bonusExperiencia: number
  ratingEquipo: number
  jugadoresEnXV: number
}

// ─── Campaña ──────────────────────────────────────────────────────────────────

export interface ResultadoPartido {
  idLocal: string
  idVisitante: string
  puntosLocal: number
  puntosVisitante: number
  triesLocal: number
  triesVisitante: number
  conversionesLocal: number
  conversionesVisitante: number
  penalesLocal: number
  penalesVisitante: number
}

export interface PartidoLiceo {
  fecha: number
  rivalId: string
  esLocal: boolean
  resultado: ResultadoPartido
}

export interface FilaTabla {
  equipoId: string
  pj: number
  pg: number
  pe: number
  pp: number
  pf: number
  pc: number
  diff: number
  triesFavor: number
  bonusOfensivo: number
  puntos: number
}

export interface PartidoPlayoff {
  idLocal: string
  idVisitante: string
  resultado: ResultadoPartido
}

export interface PlayoffsResultado {
  semi1: PartidoPlayoff
  semi2: PartidoPlayoff
  final: PartidoPlayoff
  campeonId: string
}

export interface ResultadoCampana {
  partidosLiceo: PartidoLiceo[]
  tabla: FilaTabla[]
  posicionLiceo: number
  clasificado: boolean
  playoffs?: PlayoffsResultado
  /** Snapshot de la tabla completa después de cada fecha de Liceo (índice 0 = después de fecha 1). */
  tablasPorFecha: FilaTabla[][]
}

export interface EstadoCampana {
  seed: string
  asignaciones: PuestoAsignado[]
  metricas: MetricasEquipo
  fechaRevelada: number  // 0..13
}

// ─── Draft ────────────────────────────────────────────────────────────────────

// Estado del draft, serializable (sin Set ni Map para el reducer)
export type FaseDraft =
  | 'inicio'       // esperando que el usuario arranque la ronda
  | 'sorteando'    // animación del contador corriendo
  | 'eligiendo'    // plantel del año visible, el usuario elige
  | 'asignando'    // el jugador elegido sirve para >1 slot libre, pidiendo cuál
  | 'completo'     // XV completo

export interface EstadoDraft {
  seed: string
  rngState: number
  ronda: number          // 1..15
  rerolls: number        // 0..3 restantes
  anioActual: number | null
  asignaciones: PuestoAsignado[]
  elegidosIds: string[]  // IDs bloqueados (no Set, para serializar)
  fase: FaseDraft
  // Solo válidos en fase 'asignando'
  jugadorPendienteId: string | null
  jugadorPendienteAnio: number | null
  slotsPendientes: Slot[]
}
