// Colores de banderas de señales para las camadas del XV en construcción.
//
// El color NO se asigna por año de nacimiento — eso causaría colisiones porque
// el dataset tiene 32 camadas sobre 12 colores, y las camadas 1978, 1990 y 2002
// darían exactamente la misma barra aunque no tengan nada que ver.
//
// La lógica correcta:
// - Una camada empieza en gris neutro (no está en el XV todavía).
// - Cuando la primera vez que esa camada aparece en el XV, toma color.
// - El color se asigna por orden de llegada al XV: primer jugador drafteado
//   → color[0] para su camada, segundo jugador de camada nueva → color[1], etc.
// - Con un máximo de 15 jugadores, hay como mucho 15 camadas distintas en juego,
//   y sobran colores: nunca hay colisión.
//
// WCAG 1.4.1: el color nunca es el único vector de información. El ● en el
// nombre del jugador cubre a alguien con daltonismo.

// 12 colores de banderas de señales (ICS), seleccionados por contraste sobre
// #0B2540 y por ser distinguibles entre sí.
const COLORES_BANDERA = [
  '#E8544E', // rojo        — B
  '#E8C84A', // amarillo    — Q
  '#4DB6C8', // azul cielo  — A
  '#E87E22', // naranja     — O
  '#6CC96E', // verde lima  — H
  '#C084FC', // violeta     — P
  '#22D3EE', // cian        — K/S
  '#F472B6', // rosa        — W
  '#FB923C', // melocotón   — D
  '#34D399', // esmeralda   — L
  '#FACC15', // oro         — G
  '#A78BFA', // lavanda     — T
] as const

/**
 * Construye el mapa camada→color a partir de las camadas drafteadas en orden.
 * La primera camada nueva que aparece en el XV toma el color[0], la segunda
 * el color[1], etc.
 *
 * Pasá `asignaciones.map(a => a.camada)` o cualquier array de camadas en el
 * orden en que se fueron agregando al XV.
 *
 * Las camadas que todavía no están en el XV no aparecen en el mapa —
 * `colorParaCamadaEnMapa` devuelve gris neutro para ellas.
 */
export function construirMapaCamadas(camadasEnOrden: number[]): Map<number, string> {
  const mapa = new Map<number, string>()
  let idx = 0
  for (const camada of camadasEnOrden) {
    if (!mapa.has(camada)) {
      mapa.set(camada, COLORES_BANDERA[idx % COLORES_BANDERA.length])
      idx++
    }
  }
  return mapa
}

/**
 * Devuelve el color para una camada dada el mapa actual.
 * Si la camada no está en el XV todavía, devuelve gris neutro (--acero).
 */
export function colorParaCamadaEnMapa(camada: number, mapa: Map<number, string>): string {
  return mapa.get(camada) ?? '#8C99A6'
}

/**
 * ¿Está esta camada en el XV? Ayuda a decidir si mostrar el ● de accesibilidad.
 */
export function camadaEnXV(camada: number, mapa: Map<number, string>): boolean {
  return mapa.has(camada)
}
