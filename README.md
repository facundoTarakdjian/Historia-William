# Historia-William · Club Liceo Naval

Draft interactivo del XV histórico del William. Fase 1: el draft jugable.

## Cómo correrlo

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Para compilar y verificar que no hay errores de TypeScript:

```bash
npm run build
```

## Regenerar el plantel de jugadores

Los jugadores actuales son ficticios. Para generar un plantel nuevo:

```bash
node scripts/generar-jugadores.mjs
```

El script es determinístico: el mismo `SEED` (primera línea del script) produce
el mismo resultado. Cambiar el `SEED` da un plantel completamente distinto.

Cuando estén los datos reales del club: editar `data/jugadores.json` directamente
o desde un CSV. El contrato del JSON no cambia — el juego sigue funcionando.

## Deploy en Vercel

Sin variables de entorno. Importar el repo directamente.

```bash
git init && git add . && git commit -m "Historia-William fase 1"
# crear repo en GitHub, luego importar en vercel.com
```

## Estructura

```
app/
  page.tsx          Portada
  draft/page.tsx    Las 15 rondas del draft (useReducer)
components/
  Cancha.tsx        15 puestos sobre plano náutico, formación real
  PlantelAnio.tsx   Lista de jugadores del año sorteado
  Scorecard.tsx     Panel XV en construcción + métricas en vivo
  SorteoAnio.tsx    Animación del contador 2000→año
lib/
  tipos.ts          Tipos del dominio (Jugador, Slot, PuestoAsignado, etc.)
  rng.ts            mulberry32 determinístico, seed de 6 chars alfanuméricos
  draft.ts          Sorteo de año, elegibilidad, asignación (lógica pura)
  equipo.ts         Base, química, experiencia + CONSTANTES exportadas
  camada.ts         Mapeo camada → color de bandera de señales
data/
  jugadores.json    175 jugadores, 2000-2026 (ficticios)
  rivales.json      13 rivales Top 14 URBA 2013
docs/
  ESPECIFICACION.md Fuente de verdad del diseño del juego
scripts/
  generar-jugadores.mjs  Generador del plantel ficticio
```
