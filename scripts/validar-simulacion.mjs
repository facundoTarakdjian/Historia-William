/**
 * validar-simulacion.mjs
 * Corre 200 campañas con ratingLiceo = 86 y reporta el porcentaje de Top 4.
 * Objetivo: ~48%.
 *
 * Ejecutar: node scripts/validar-simulacion.mjs
 *
 * La lógica de simulación está inline (copia fiel de lib/simulacion.ts)
 * para poder correr sin compilar TypeScript.
 */

import { createRequire } from 'module'
import { fileURLToPath } from 'url'
import path from 'path'

const require = createRequire(import.meta.url)
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rivalesData = require(path.join(__dirname, '../data/rivales.json'))

const LICEO_ID = 'liceo-naval'
const RIVALES      = rivalesData.rivales
const FIXTURE_LICEO = rivalesData.fixture.fechas

// ─── RNG ────────────────────────────────────────────────────────────────────

function step(state) {
  const s = (state + 0x6D2B79F5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return [value, s]
}

function fnv1a(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h ^ str.charCodeAt(i), 16777619)) >>> 0
  }
  return h
}

function rngDePartido(token) {
  let state = fnv1a(token)
  return () => {
    const [val, next] = step(state)
    state = next
    return val
  }
}

// ─── Distribuciones ──────────────────────────────────────────────────────────

function poisson(fn, lambda) {
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1.0
  do { k++; p *= fn() } while (p > L)
  return k - 1
}

function binomial(fn, n, p) {
  let k = 0
  for (let i = 0; i < n; i++) { if (fn() < p) k++ }
  return k
}

// ─── Partido ─────────────────────────────────────────────────────────────────

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)) }

function simularConDiff(fn, idLocal, idVisitante, diff) {
  const lambdaL  = clamp(2.2 + diff * 0.10, 0.2, 9)
  const trL  = poisson(fn, lambdaL)
  const coL  = binomial(fn, trL, 0.68)
  const peL  = poisson(fn, 2.0)
  const ptL  = trL * 5 + coL * 2 + peL * 3

  const lambdaV  = clamp(2.2 + (-diff) * 0.10, 0.2, 9)
  const trV  = poisson(fn, lambdaV)
  const coV  = binomial(fn, trV, 0.68)
  const peV  = poisson(fn, 2.0)
  const ptV  = trV * 5 + coV * 2 + peV * 3

  return { idLocal, idVisitante, puntosLocal: ptL, puntosVisitante: ptV, triesLocal: trL, triesVisitante: trV }
}

function ganadorPartido(r) {
  return r.puntosLocal >= r.puntosVisitante ? r.idLocal : r.idVisitante
}

// ─── Tabla ───────────────────────────────────────────────────────────────────

function filaVacia(id) {
  return { equipoId: id, pj: 0, pg: 0, pe: 0, pp: 0, pf: 0, pc: 0, diff: 0, triesFavor: 0, bonusOfensivo: 0, puntos: 0 }
}

function actualizarTabla(tabla, r) {
  const loc = tabla.get(r.idLocal)
  const vis = tabla.get(r.idVisitante)
  loc.pj++; vis.pj++
  loc.pf += r.puntosLocal; loc.pc += r.puntosVisitante
  vis.pf += r.puntosVisitante; vis.pc += r.puntosLocal
  loc.diff += (r.puntosLocal - r.puntosVisitante)
  vis.diff += (r.puntosVisitante - r.puntosLocal)
  loc.triesFavor += r.triesLocal
  vis.triesFavor += r.triesVisitante
  if (r.puntosLocal > r.puntosVisitante) { loc.pg++; loc.puntos += 4; vis.pp++ }
  else if (r.puntosLocal === r.puntosVisitante) { loc.pe++; loc.puntos += 2; vis.pe++; vis.puntos += 2 }
  else { vis.pg++; vis.puntos += 4; loc.pp++ }
  if (r.triesLocal >= 4)     { loc.bonusOfensivo++; loc.puntos++ }
  if (r.triesVisitante >= 4) { vis.bonusOfensivo++; vis.puntos++ }
}

// ─── Playoff ─────────────────────────────────────────────────────────────────

function simularPlayoff(token, idLocal, idVisitante, ratingLocal, ratingVisitante) {
  let diff = ratingLocal - ratingVisitante + 2
  for (let intento = 0; intento < 10; intento++) {
    const fn = rngDePartido(`${token}:${intento}`)
    const r = simularConDiff(fn, idLocal, idVisitante, diff)
    if (r.puntosLocal !== r.puntosVisitante) return r
    diff = (diff === 0 ? 1 : diff) * 1.5
  }
  const fn = rngDePartido(`${token}:fallback`)
  const r = simularConDiff(fn, idLocal, idVisitante, diff)
  return r.puntosLocal !== r.puntosVisitante ? r : { ...r, puntosLocal: r.puntosLocal + 5 }
}

// ─── Simulación completa ─────────────────────────────────────────────────────

function simularCampana(campaignSeed, ratingLiceo) {
  const ratings = new Map([[LICEO_ID, ratingLiceo]])
  for (const r of RIVALES) ratings.set(r.id, r.rating)

  const tablaMap = new Map()
  tablaMap.set(LICEO_ID, filaVacia(LICEO_ID))
  for (const r of RIVALES) tablaMap.set(r.id, filaVacia(r.id))

  // Partidos de Liceo (13)
  for (const f of FIXTURE_LICEO) {
    const esLocal = f.condicion === 'local'
    const idLocal = esLocal ? LICEO_ID : f.rival
    const idVisitante = esLocal ? f.rival : LICEO_ID
    const diff = ratings.get(idLocal) - ratings.get(idVisitante) + 2
    const fn = rngDePartido(`${campaignSeed}:${idLocal}:${idVisitante}`)
    actualizarTabla(tablaMap, simularConDiff(fn, idLocal, idVisitante, diff))
  }

  // Partidos inter-rival (78) — fixture balanceado
  for (let i = 0; i < RIVALES.length; i++) {
    for (let j = i + 1; j < RIVALES.length; j++) {
      const [idLocal, idVisitante] = (i + j) % 2 === 0
        ? [RIVALES[i].id, RIVALES[j].id]
        : [RIVALES[j].id, RIVALES[i].id]
      const diff = ratings.get(idLocal) - ratings.get(idVisitante) + 2
      const fn = rngDePartido(`${campaignSeed}:${idLocal}:${idVisitante}`)
      actualizarTabla(tablaMap, simularConDiff(fn, idLocal, idVisitante, diff))
    }
  }

  const tabla = [...tablaMap.values()].sort((a, b) => {
    if (b.puntos !== a.puntos) return b.puntos - a.puntos
    if (b.diff !== a.diff) return b.diff - a.diff
    return b.pf - a.pf
  })

  const posicionLiceo = tabla.findIndex(f => f.equipoId === LICEO_ID) + 1
  return { tabla, posicionLiceo, clasificado: posicionLiceo <= 4 }
}

// ─── Validación ──────────────────────────────────────────────────────────────

const N = 200
const RATING = 86

let top4 = 0
const posiciones = new Array(14).fill(0)

for (let i = 0; i < N; i++) {
  // Seed único por campaña (base-36)
  const seed = i.toString(36).toUpperCase().padStart(6, '0')
  const { posicionLiceo, clasificado } = simularCampana(seed, RATING)
  if (clasificado) top4++
  posiciones[posicionLiceo - 1]++
}

console.log(`\nValidación: ${N} campañas con ratingLiceo = ${RATING}`)
console.log(`─────────────────────────────────────`)
console.log(`Top 4: ${top4}/${N} = ${(top4 / N * 100).toFixed(1)}%  (objetivo: ~48%)`)
console.log(`\nDistribución de posiciones finales:`)
posiciones.forEach((count, idx) => {
  if (count > 0) {
    const bar = '█'.repeat(Math.round(count / N * 40))
    console.log(`  ${String(idx + 1).padStart(2)}°: ${String(count).padStart(3)} ${bar}`)
  }
})
