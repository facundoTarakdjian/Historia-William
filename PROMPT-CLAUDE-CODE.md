Vamos a construir **Historia-William**, un juego web para el Club Liceo Naval (rugby, URBA).

Leé primero `docs/ESPECIFICACION.md` completo antes de escribir una sola línea. Ahí está el loop del juego, las reglas del draft, el modelo de datos y el motor de simulación.

En esta sesión hacemos **solo la Fase 1: el draft jugable**. No implementes la simulación de partidos ni la campaña todavía.

## Setup

- Next.js 15 con App Router, TypeScript estricto, Tailwind. Usá `create-next-app` en la raíz de este directorio (ya están las carpetas `data/`, `docs/` y `scripts/`, no las pises).
- Los datos ya están en `data/jugadores.json` y `data/rivales.json`. Importalos como módulos estáticos. Nada de fetch ni base de datos.
- Todo client-side. Tiene que deployar en Vercel sin variables de entorno.

## Qué construir

**1. `lib/tipos.ts`** — tipos del dominio derivados del JSON: `Jugador`, `TemporadaJugador`, `Slot` (1..15), `PuestoAsignado`, `EstadoDraft`. Sin `any` en ningún lado.

**2. `lib/rng.ts`** — RNG determinístico mulberry32 sembrado con un código de campaña de 6 caracteres alfanuméricos. Exportá `crearSeed()`, `rng(seed)` y helpers `entero(min,max)`, `elegir(array)`.

**3. `lib/draft.ts`** — lógica pura, sin React:
- `sortearAnio(estado)`: devuelve un año entre 2000 y 2026. **Los años SE PUEDEN REPETIR** — no lleves lista de años usados. Lo único que valida es que haya al menos un jugador elegible para algún puesto libre; si no, vuelve a sortear sin gastar reroll.
- `plantelDelAnio(anio)`: jugadores de ese año ordenados por rating desc, cada uno con `{ jugador, rating, numero, camada, capsAcum, slotsLibresElegibles }`.
- `puedeElegirse(jugador, estado)`: false si ya fue elegido (por `id`) o si no le queda ningún puesto libre elegible.
- `asignar(estado, jugadorId, anio, slot)`: valida y devuelve estado nuevo, inmutable. Guardá el año de la elección, porque el rating y los caps que valen son los de ESE año.

**4. `lib/equipo.ts`** — las tres métricas del XV, exactamente como están en la sección 4.1 de la especificación:
- `base` = promedio forwards (puestos 1-8) × 0,55 + promedio backs (9-15) × 0,45
- `quimica`: recorre los 105 pares del XV. Por cada par, +3 si comparten `camada`, +1 si compartieron al menos una temporada en primera (hay un año presente en las `temporadas` de ambos jugadores). Después `quimicaPct = clamp((raw - 45)/60, 0, 1)` y `bonusQuimica = quimicaPct * 8`.
- `experiencia`: suma de `capsAcum` de los 15, tomando el año en que fue elegido cada uno. `experienciaPct = clamp((caps - 450)/450, 0, 1)`, `bonusExperiencia = experienciaPct * 4`.
- `ratingEquipo = base + bonusQuimica + bonusExperiencia`

Las constantes (45, 60, 8, 450, 450, 4) van en un objeto `CONSTANTES` exportado y comentado, porque las voy a estar tocando. Estas funciones se pueden calcular sobre un XV parcial (durante el draft), así que manejá el caso de menos de 15 jugadores sin romper.

**5. `components/Cancha.tsx`** — los 15 puestos sobre un campo de rugby vertical, con la disposición real: primera línea 1-2-3 arriba, segundas 4-5 detrás, tercera 6-8-7, después el 9, el 10, los centros 12-13, los wings 11 y 14 abiertos y el 15 al fondo. Cada puesto es un círculo punteado si está vacío, y una ficha con número + apellido si está ocupado. Cuando estás por elegir un jugador, se resaltan los puestos donde puede ir. Responsive: en mobile la cancha arriba y el plantel abajo.

**6. `components/PlantelAnio.tsx`** — panel con el plantel del año sorteado. Cada fila: número, apellido, posición, camada, caps acumulados y rating. Los no elegibles en gris y no clickeables, con el motivo al pasar el mouse ("ya está en tu equipo" / "no queda puesto libre para su posición"). Si un jugador comparte camada con alguien que ya está en tu XV, marcalo visualmente — es la información clave para jugar bien.

**7. `components/Scorecard.tsx`** — panel lateral con los 15 puestos, quién ocupa cada uno, de qué año y su rating; el contador `X/15`; y las tres métricas en vivo: base (con forwards y backs separados), química y experiencia.

**8. `app/draft/page.tsx`** — orquestación: botón de sorteo, 3 rerolls, la ronda actual, y al llegar a 15/15 la pantalla de XV confirmado. Estado en `useReducer`, no zustand.

## Reglas que no se pueden romper

- Un jugador nunca se repite, aunque aparezca en varios años con distinto rating.
- Los años sí se repiten en el sorteo.
- El rating y los caps que cuentan son los del año sorteado, no el pico ni el total de carrera.
- La elegibilidad se resuelve **solo** con `slotsElegibles` del JSON. No interpretes strings de posición.

## Diseño

Seguí la sección 6 de la especificación. Antes de escribir CSS, escribime en 5 líneas la paleta y las tipografías que vas a usar y por qué, y esperá mi visto bueno. No quiero la estética genérica de fondo crema con serif y acento naranja — el mundo del que tirar es el naval: registro de tripulación, números estarcidos, cartas náuticas.

## Al terminar

- `npm run build` tiene que pasar limpio.
- Dejá un `README.md` corto con cómo correrlo y cómo regenerar los jugadores.
- Decime qué quedó fuera y qué asumiste.
