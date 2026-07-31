/**
 * Generador de plantel histórico ficticio de Liceo Naval (2000-2026)
 * para Historia-William.
 *
 * Determinístico: mismo SEED => mismo dataset. Cambiá SEED para regenerar todo.
 * Salida: data/jugadores.json
 *
 * Cuando tengas los jugadores reales, este script se descarta y jugadores.json
 * se edita/carga a mano (o desde un CSV). El contrato del JSON no cambia.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED = 20130609; // 09/06/2013: Liceo 13 - San Albano 11, el ascenso al Top 14
const ANIO_INICIAL = 2000;
const ANIO_FINAL = 2026;

/* ---------- RNG determinístico (mulberry32) ---------- */
let _s = SEED;
const rnd = () => {
  _s |= 0; _s = (_s + 0x6d2b79f5) | 0;
  let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const ri = (min, max) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;

/* ---------- Nombres ---------- */
const NOMBRES = [
  'Agustín','Alejo','Andrés','Bautista','Benjamín','Bruno','Camilo','Cristóbal','Damián','Diego',
  'Emiliano','Facundo','Federico','Felipe','Francisco','Gastón','Gerónimo','Gonzalo','Guido','Guillermo',
  'Hernán','Ignacio','Iñaki','Javier','Joaquín','Juan Cruz','Juan Manuel','Juan Pablo','Julián','Lautaro',
  'Lisandro','Lucas','Luciano','Manuel','Marcos','Mariano','Martín','Mateo','Matías','Maximiliano',
  'Nicolás','Pablo','Pedro','Ramiro','Rodrigo','Santiago','Sebastián','Segundo','Simón','Tomás',
  'Valentín','Vicente','Franco','Ezequiel','Leandro','Rafael','Álvaro','Bernardo','Cayetano','Dante'
];
const APELLIDOS = [
  'Alvarado','Anchorena','Aramburu','Arrieta','Ballester','Baraldo','Bengoechea','Bermúdez','Bianchi','Bordagaray',
  'Cáceres','Calvo','Cambiaso','Carballo','Casares','Cavallo','Cordero','Correa','Costanzo','Crespo',
  'De la Serna','Del Campo','Demarchi','Dominguez','Echeverría','Elizalde','Escobar','Fernández Lobbe','Ferrari','Figueroa',
  'Frías','Gallardo','Gardella','Giménez','Gorostiaga','Guastavino','Hernández','Ibarra','Iturbe','Jaureguiberry',
  'Kelly','Lanusse','Larrea','Leguizamón','Lombardi','Madero','Maldonado','Mansilla','Marchetti','Mendiburu',
  'Molina','Montenegro','Mosquera','Nájera','Nogueira','Obarrio','Olivera','Ordóñez','Otamendi','Paladino',
  'Pardo','Pastore','Peralta','Pereyra','Pizarro','Quesada','Quiroga','Ramallo','Recalde','Renzi',
  'Rivarola','Roccatagliata','Rodríguez Ares','Roldán','Sagasti','Salvatierra','Sánchez Elía','Santillán','Sarmiento','Seoane',
  'Sosa Ibarra','Tagliaferro','Tessi','Torino','Ugarte','Uriburu','Valdés','Vallejos','Vandenberg','Vázquez',
  'Vera Barros','Videla','Villanueva','Zabala','Zapiola','Zubizarreta','Aguerre','Belaustegui','Cerviño','Dupuy'
];
const usados = new Set();
const nombreUnico = () => {
  for (let i = 0; i < 500; i++) {
    const n = `${pick(NOMBRES)} ${pick(APELLIDOS)}`;
    if (!usados.has(n)) { usados.add(n); return n; }
  }
  return `${pick(NOMBRES)} ${pick(APELLIDOS)} ${ri(2, 9)}`;
};

/* ---------- Posiciones ---------- */
// Las 11 posiciones "reales" del rugby. Los slots de la cancha son 15.
const POS = {
  PILAR_IZQ: { label: 'Pilar izquierdo', slots: [1] },
  HOOKER:    { label: 'Hooker',          slots: [2] },
  PILAR_DER: { label: 'Pilar derecho',   slots: [3] },
  SEGUNDA:   { label: 'Segunda línea',   slots: [4, 5] },
  ALA:       { label: 'Ala',             slots: [6, 7] },
  OCTAVO:    { label: 'Octavo',          slots: [8] },
  MEDIO:     { label: 'Medio scrum',     slots: [9] },
  APERTURA:  { label: 'Apertura',        slots: [10] },
  WING:      { label: 'Wing',            slots: [11, 14] },
  CENTRO:    { label: 'Centro',          slots: [12, 13] },
  FULLBACK:  { label: 'Fullback',        slots: [15] },
};

// Segundas posiciones plausibles: [posBase, [candidatas], probabilidad]
const VERSATILIDAD = {
  PILAR_IZQ: [['PILAR_DER', 0.20]],
  PILAR_DER: [['PILAR_IZQ', 0.20]],
  HOOKER:    [],
  SEGUNDA:   [['ALA', 0.18], ['OCTAVO', 0.10]],
  ALA:       [['OCTAVO', 0.35], ['SEGUNDA', 0.12]],
  OCTAVO:    [['ALA', 0.45]],
  MEDIO:     [['APERTURA', 0.15]],
  APERTURA:  [['CENTRO', 0.30], ['FULLBACK', 0.15]],
  CENTRO:    [['WING', 0.25], ['APERTURA', 0.15]],
  WING:      [['FULLBACK', 0.35], ['CENTRO', 0.20]],
  FULLBACK:  [['WING', 0.45], ['APERTURA', 0.12]],
};

// Cuántos jugadores GARANTIZADOS por año en cada posición (= linajes paralelos).
// Esto asegura que cualquier año sorteado siempre pueda cubrir cualquier slot.
const LINAJES = {
  PILAR_IZQ: 2, HOOKER: 2, PILAR_DER: 2, SEGUNDA: 3, ALA: 3, OCTAVO: 2,
  MEDIO: 2, APERTURA: 2, CENTRO: 3, WING: 3, FULLBACK: 2,
};

/* ---------- Curva de rating ---------- */
// Distribución sesgada a la baja: muchos 70-84, algunos 85-91, pocos cracks 92+.
const peakRating = () => {
  const r = Math.pow(rnd(), 3.0);        // sesgo fuerte hacia abajo
  return Math.round(68 + r * 31);        // 68..99, ~10% llega a 90+
};

// Años de gloria del club: el ascenso (2012) y la temporada histórica en Top 14 (2013)
const BONUS_ANIO = { 2011: 1, 2012: 2, 2013: 4, 2014: 1 };

const clamp = (v) => Math.max(65, Math.min(99, Math.round(v)));

function arcoCarrera(peak, largo) {
  // El pico cae entre el 45% y el 70% de la carrera.
  const idxPeak = Math.max(1, Math.round(largo * (0.45 + rnd() * 0.25)));
  const debutGap = ri(4, 9);   // cuánto por debajo del pico debuta
  const finalGap = ri(2, 7);   // cuánto por debajo del pico se retira
  const out = [];
  for (let i = 0; i < largo; i++) {
    let v;
    if (i <= idxPeak) {
      const t = idxPeak === 0 ? 1 : i / idxPeak;
      v = peak - debutGap * (1 - Math.pow(t, 0.85));
    } else {
      const t = (i - idxPeak) / Math.max(1, largo - 1 - idxPeak);
      v = peak - finalGap * Math.pow(t, 1.3);
    }
    v += (rnd() - 0.5) * 2.2; // ruido temporada a temporada
    out.push(v);
  }
  return out;
}

/* ---------- Generación ---------- */
const jugadores = [];
let idSeq = 1;

function crearJugador(pos, inicioReal, largo) {
  const finReal = inicioReal + largo - 1;
  if (finReal < ANIO_INICIAL) return null;

  const anioDesde = Math.max(ANIO_INICIAL, inicioReal);
  const anioHasta = Math.min(ANIO_FINAL, finReal);
  const largoReal = anioHasta - anioDesde + 1;
  if (largoReal <= 0) return null;

  const offset = anioDesde - inicioReal; // temporadas jugadas antes de 2000

  const posiciones = [pos];
  for (const [alt, p] of VERSATILIDAD[pos] || []) {
    if (chance(p) && !posiciones.includes(alt)) posiciones.push(alt);
  }

  const peak = peakRating();
  const arco = arcoCarrera(peak, largo); // arco sobre la carrera COMPLETA

  const temporadas = [];
  for (let i = 0; i < largoReal; i++) {
    const anio = anioDesde + i;
    // ~6% de temporadas perdidas (lesión, no jugó, se fue afuera)
    if (largoReal > 3 && i > 0 && i < largoReal - 1 && chance(0.06)) continue;
    temporadas.push({ anio, rating: clamp(arco[offset + i] + (BONUS_ANIO[anio] || 0)) });
  }
  if (!temporadas.length) return null;

  const slotsElegibles = [...new Set(posiciones.flatMap((p) => POS[p].slots))].sort((a, b) => a - b);

  // Camada = año de nacimiento. Debuta en primera entre los 19 y los 22.
  const edadDebut = ri(19, 22);
  const camada = inicioReal - edadDebut;

  // Partidos en primera antes de 2000 (no visibles como temporadas, pero cuentan)
  const capsPrevios = offset > 0 ? offset * ri(8, 16) : 0;

  const j = {
    id: `LN-${String(idSeq++).padStart(3, '0')}`,
    nombre: nombreUnico(),
    camada,
    posiciones,
    slotsElegibles,
    debut: temporadas[0].anio,
    debutReal: inicioReal,
    ultima: temporadas[temporadas.length - 1].anio,
    peak: Math.max(...temporadas.map((t) => t.rating)),
    capsPrevios,
    temporadas,
  };
  jugadores.push(j);
  return j;
}

// 1) Linajes garantizados: cadenas encadenadas que cubren 2000-2026 sin huecos.
for (const [pos, cantidad] of Object.entries(LINAJES)) {
  for (let l = 0; l < cantidad; l++) {
    // Arranca antes de 2000 para que haya veteranos ya establecidos en el año 1
    let anio = ANIO_INICIAL - ri(0, 6);
    while (anio <= ANIO_FINAL) {
      const largo = ri(5, 10);
      crearJugador(pos, anio, largo);
      anio += largo;
    }
  }
}

// 2) Jugadores extra para dar profundidad y variedad al plantel de cada año.
const EXTRAS = 55;
const POS_KEYS = Object.keys(POS);
for (let i = 0; i < EXTRAS; i++) {
  const pos = pick(POS_KEYS);
  const desde = ri(ANIO_INICIAL, ANIO_FINAL - 2);
  crearJugador(pos, desde, ri(3, 8));
}

// 3) Pase de reparación: si algún año queda con menos de 2 elegibles para un slot,
//    se agregan suplentes de relleno hasta cubrirlo.
const SLOT_A_POS = {};
for (const [k, v] of Object.entries(POS)) for (const s of v.slots) SLOT_A_POS[s] = k;

function elegiblesEn(anio, slot) {
  return jugadores.filter(
    (j) => j.slotsElegibles.includes(slot) && j.temporadas.some((t) => t.anio === anio)
  ).length;
}

for (let intento = 0; intento < 6; intento++) {
  let reparados = 0;
  for (let a = ANIO_INICIAL; a <= ANIO_FINAL; a++) {
    for (let slot = 1; slot <= 15; slot++) {
      while (elegiblesEn(a, slot) < 2) {
        const desde = Math.max(ANIO_INICIAL, a - ri(0, 2));
        crearJugador(SLOT_A_POS[slot], desde, ri(3, 6));
        reparados++;
      }
    }
  }
  if (!reparados) break;
}

/* ---------- Índice por año + numeración de camiseta ---------- */
const porAnio = {};
for (let a = ANIO_INICIAL; a <= ANIO_FINAL; a++) porAnio[a] = [];
for (const j of jugadores) {
  for (const t of j.temporadas) porAnio[t.anio].push({ j, rating: t.rating });
}

for (let a = ANIO_INICIAL; a <= ANIO_FINAL; a++) {
  const plantel = porAnio[a].sort((x, y) => y.rating - x.rating);
  const tomados = new Set();
  let reserva = 16;
  for (const { j, rating } of plantel) {
    let numero = null;
    for (const s of j.slotsElegibles) {
      if (!tomados.has(s)) { numero = s; tomados.add(s); break; }
    }
    if (numero === null) numero = reserva++;
    const temp = j.temporadas.find((t) => t.anio === a);
    temp.numero = numero;
    temp.titular = numero <= 15;
  }
}

/* ---------- Caps en primera (acumulados año a año) ---------- */
// Se recorre cronológicamente: cada temporada suma partidos según si fue titular
// o suplente, y `capsAcum` guarda el total de partidos en primera que el jugador
// tenía AL TERMINAR ese año. Elegirlo en 2004 no es lo mismo que elegirlo en 2011.
for (const j of jugadores) {
  let acum = j.capsPrevios;
  j.temporadas.sort((a, b) => a.anio - b.anio);
  for (let i = 0; i < j.temporadas.length; i++) {
    const t = j.temporadas[i];
    let partidos = t.titular ? ri(11, 18) : ri(3, 11);
    if (i === 0 && j.capsPrevios === 0) partidos = Math.round(partidos * 0.6); // año de debut
    t.caps = partidos;
    acum += partidos;
    t.capsAcum = acum;
  }
  j.capsTotales = acum;
}

/* ---------- Validación: todo año debe poder cubrir los 15 slots ---------- */
const errores = [];
for (let a = ANIO_INICIAL; a <= ANIO_FINAL; a++) {
  for (let slot = 1; slot <= 15; slot++) {
    const n = porAnio[a].filter(({ j }) => j.slotsElegibles.includes(slot)).length;
    if (n < 2) errores.push(`Año ${a}, slot ${slot}: solo ${n} jugador(es) elegible(s)`);
  }
}

/* ---------- Salida ---------- */
jugadores.sort((a, b) => a.debut - b.debut || a.nombre.localeCompare(b.nombre));

const salida = {
  club: 'Liceo Naval',
  apodo: 'William',
  generadoCon: { seed: SEED, script: 'scripts/generar-jugadores.mjs' },
  aviso: 'DATOS FICTICIOS. Nombres y ratings inventados para prototipar. Reemplazar por el plantel real antes de publicar.',
  rangoAnios: [ANIO_INICIAL, ANIO_FINAL],
  posiciones: Object.fromEntries(Object.entries(POS).map(([k, v]) => [k, v])),
  jugadores,
};

const out = path.join(__dirname, '..', 'data', 'jugadores.json');
fs.writeFileSync(out, JSON.stringify(salida, null, 2), 'utf8');

/* ---------- Reporte ---------- */
const ratings = jugadores.flatMap((j) => j.temporadas.map((t) => t.rating));
const caps = jugadores.map((j) => j.capsTotales);
const camadas = {};
for (const j of jugadores) camadas[j.camada] = (camadas[j.camada] || 0) + 1;
const camadasNum = Object.values(camadas);
console.log(`Jugadores generados: ${jugadores.length}`);
console.log(`Temporadas-jugador: ${ratings.length}`);
console.log(`Plantel por año: min ${Math.min(...Object.values(porAnio).map((v) => v.length))}, max ${Math.max(...Object.values(porAnio).map((v) => v.length))}`);
console.log(`Rating min/max: ${Math.min(...ratings)} / ${Math.max(...ratings)}`);
console.log(`Jugadores con pico 90+: ${jugadores.filter((j) => j.peak >= 90).length}`);
console.log(`Jugadores multiposición: ${jugadores.filter((j) => j.posiciones.length > 1).length}`);
console.log(`Caps en primera min/mediana/max: ${Math.min(...caps)} / ${caps.slice().sort((a, b) => a - b)[Math.floor(caps.length / 2)]} / ${Math.max(...caps)}`);
console.log(`Camadas distintas: ${camadasNum.length} (${Math.min(...Object.keys(camadas).map(Number))}-${Math.max(...Object.keys(camadas).map(Number))}), promedio ${(jugadores.length / camadasNum.length).toFixed(1)} jugadores por camada`);
console.log(`Camada más numerosa: ${Math.max(...camadasNum)} jugadores`);
console.log(errores.length ? `⚠ HUECOS:\n${errores.join('\n')}` : '✔ Todos los años cubren los 15 slots con al menos 2 opciones');
