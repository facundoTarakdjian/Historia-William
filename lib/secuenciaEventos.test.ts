// Tests para generarSecuenciaEventos.
// Ejecutar con: npx tsx lib/secuenciaEventos.test.ts
//
// Cubre:
//   1. La suma de puntos de cada equipo iguala exactamente el marcador final.
//   2. Nunca hay conversión sin un try previo del mismo equipo.
//   3. Los minutos están en orden ascendente (no decreciente).

import assert from 'node:assert/strict'
import { generarSecuenciaEventos } from './secuenciaEventos'
import type { ResultadoPartido, PuestoAsignado } from './tipos'

// ─── Fixtures ────────────────────────────────────────────────────────────────

const PLANTEL_LOCAL: PuestoAsignado[] = [
  { slot: 11, jugadorId: 'j1', nombre: 'García', anio: 2013, rating: 80, capsAcum: 20, camada: 1988, slotsElegibles: [11], aniosTemporadas: [2013] },
  { slot: 14, jugadorId: 'j2', nombre: 'Rodríguez', anio: 2013, rating: 78, capsAcum: 15, camada: 1990, slotsElegibles: [14], aniosTemporadas: [2013] },
  { slot: 15, jugadorId: 'j3', nombre: 'Martínez', anio: 2013, rating: 82, capsAcum: 30, camada: 1986, slotsElegibles: [15], aniosTemporadas: [2013] },
  { slot: 12, jugadorId: 'j4', nombre: 'López', anio: 2013, rating: 76, capsAcum: 10, camada: 1992, slotsElegibles: [12], aniosTemporadas: [2013] },
  { slot: 13, jugadorId: 'j5', nombre: 'Fernández', anio: 2013, rating: 75, capsAcum: 8, camada: 1993, slotsElegibles: [13], aniosTemporadas: [2013] },
  { slot: 1,  jugadorId: 'j6', nombre: 'Pérez', anio: 2013, rating: 70, capsAcum: 40, camada: 1984, slotsElegibles: [1], aniosTemporadas: [2013] },
  { slot: 8,  jugadorId: 'j7', nombre: 'Suárez', anio: 2013, rating: 79, capsAcum: 22, camada: 1989, slotsElegibles: [8], aniosTemporadas: [2013] },
]

function mkResultado(
  triesL: number, convL: number, penL: number,
  triesV: number, convV: number, penV: number
): ResultadoPartido {
  return {
    idLocal: 'liceo-naval',
    idVisitante: 'hindu',
    puntosLocal:     triesL * 5 + convL * 2 + penL * 3,
    puntosVisitante: triesV * 5 + convV * 2 + penV * 3,
    triesLocal: triesL, conversionesLocal: convL, penalesLocal: penL,
    triesVisitante: triesV, conversionesVisitante: convV, penalesVisitante: penV,
  }
}

// ─── Test 1: suma de puntos = marcador final ──────────────────────────────────

function testSumaPuntos() {
  const casos: ResultadoPartido[] = [
    mkResultado(3, 2, 2, 1, 1, 4),  // partido estándar
    mkResultado(0, 0, 0, 0, 0, 0),  // 0-0
    mkResultado(5, 4, 1, 2, 1, 3),  // muchos tries
    mkResultado(0, 0, 5, 0, 0, 3),  // solo penales
  ]

  for (const r of casos) {
    const eventos = generarSecuenciaEventos(r, PLANTEL_LOCAL, 'Hindú', 'SEED01')
    const sumaLocal = eventos
      .filter(e => e.equipo === 'local')
      .reduce((acc, e) => acc + e.puntos, 0)
    const sumaVis = eventos
      .filter(e => e.equipo === 'visitante')
      .reduce((acc, e) => acc + e.puntos, 0)

    assert.equal(
      sumaLocal, r.puntosLocal,
      `Local: esperado ${r.puntosLocal}, obtenido ${sumaLocal} (tries=${r.triesLocal} conv=${r.conversionesLocal} pen=${r.penalesLocal})`
    )
    assert.equal(
      sumaVis, r.puntosVisitante,
      `Visitante: esperado ${r.puntosVisitante}, obtenido ${sumaVis}`
    )

    // El último evento debe reflejar el marcador final
    if (eventos.length > 0) {
      const ultimo = eventos[eventos.length - 1]
      assert.equal(ultimo.marcadorLocal, r.puntosLocal, 'Marcador local acumulado incorrecto al final')
      assert.equal(ultimo.marcadorVisitante, r.puntosVisitante, 'Marcador visitante acumulado incorrecto al final')
    }
  }

  console.log('✓ Test 1: suma de puntos coincide con marcador final')
}

// ─── Test 2: nunca hay conversión sin try previo ─────────────────────────────

function testConversionSinTry() {
  const resultado = mkResultado(4, 3, 2, 3, 2, 1)
  const eventos = generarSecuenciaEventos(resultado, PLANTEL_LOCAL, 'Newman', 'SEED02')

  let triesLocalAcum = 0
  let triesVisAcum = 0
  let convsLocalAcum = 0
  let convsVisAcum = 0

  for (const e of eventos) {
    if (e.tipo === 'conversion') {
      if (e.equipo === 'local') {
        // Debe haber al menos una conversión menos que tries hasta ahora
        assert.ok(
          convsLocalAcum < triesLocalAcum,
          `Conversión local en min ${e.minuto} sin try previo suficiente (tries=${triesLocalAcum} convs=${convsLocalAcum})`
        )
        convsLocalAcum++
      } else {
        assert.ok(
          convsVisAcum < triesVisAcum,
          `Conversión visitante en min ${e.minuto} sin try previo suficiente`
        )
        convsVisAcum++
      }
    } else if (e.tipo === 'try') {
      if (e.equipo === 'local') triesLocalAcum++
      else triesVisAcum++
    }
  }

  // Verificar que el total de conversiones coincide
  assert.equal(convsLocalAcum, resultado.conversionesLocal, 'Cantidad de conversiones local no coincide')
  assert.equal(convsVisAcum, resultado.conversionesVisitante, 'Cantidad de conversiones visitante no coincide')

  console.log('✓ Test 2: nunca hay conversión sin try previo del mismo equipo')
}

// ─── Test 3: minutos en orden ascendente ─────────────────────────────────────

function testMinutosOrdenados() {
  // Partido con muchos eventos para estresar el ordenamiento
  const resultado = mkResultado(5, 4, 3, 4, 3, 2)
  const eventos = generarSecuenciaEventos(resultado, PLANTEL_LOCAL, 'C.U.B.A.', 'SEED03')

  for (let i = 1; i < eventos.length; i++) {
    assert.ok(
      eventos[i].minuto >= eventos[i - 1].minuto,
      `Minutos fuera de orden: evento[${i - 1}]=${eventos[i - 1].minuto} > evento[${i}]=${eventos[i].minuto}`
    )
  }

  // Todos los minutos en [1, 80]
  for (const e of eventos) {
    assert.ok(e.minuto >= 1 && e.minuto <= 80,
      `Minuto fuera de rango [1,80]: ${e.minuto}`)
  }

  // Reproducibilidad: mismo seed → misma secuencia
  const eventos2 = generarSecuenciaEventos(resultado, PLANTEL_LOCAL, 'C.U.B.A.', 'SEED03')
  assert.deepEqual(eventos, eventos2, 'Mismo seed debe producir misma secuencia')

  // Seed diferente → secuencia distinta (con alta probabilidad)
  const eventos3 = generarSecuenciaEventos(resultado, PLANTEL_LOCAL, 'C.U.B.A.', 'SEED99')
  const mismosMinutos = eventos.every((e, i) => e.minuto === eventos3[i]?.minuto)
  assert.ok(!mismosMinutos, 'Seeds distintos deberían producir minutos distintos')

  console.log('✓ Test 3: minutos ordenados, en rango [1,80] y reproducibles con seed')
}

// ─── Runner ──────────────────────────────────────────────────────────────────

try {
  testSumaPuntos()
  testConversionSinTry()
  testMinutosOrdenados()
  console.log('\n✅ Todos los tests pasaron.')
} catch (err) {
  console.error('\n❌ Test fallido:', err)
  process.exit(1)
}
