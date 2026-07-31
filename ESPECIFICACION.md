# Historia-William — Especificación v0.2

Juego web para el Club Liceo Naval. El jugador arma un XV histórico eligiendo un
jugador por vez de temporadas sorteadas al azar (2000–2026), y después juega la
temporada 2013 del Top 14 de la URBA con ese equipo.

Inspirado en la mecánica de 7a0.org, adaptada a rugby y a un solo club.

**Cambios respecto de v0.1:** el sorteo ahora repite años; cada jugador tiene
camada de nacimiento; la química se calcula por camada + años compartidos; y se
agrega experiencia, medida en caps en primera.

---

## 1. Loop del juego

```
PORTADA
  └─> DRAFT  (15 rondas)
        ├─ se sortea un año   → se despliega el plantel de ese año
        ├─ elegís UN jugador  → se asigna a un puesto libre elegible
        └─ repetir hasta llenar los 15 puestos
  └─> CONFIRMAR XV  (formación completa + rating + química + experiencia)
  └─> CAMPAÑA  (13 fechas del Top 14 2013, uno contra cada rival)
        └─ si terminás entre los 4 primeros → semifinal → final
  └─> CARTA FINAL  (resultado + seed compartible)
```

---

## 2. Reglas del draft

**Sorteo de año**
- 15 rondas, un año por ronda, sorteado entre 2000 y 2026.
- **Los años se pueden repetir.** Que te salga 2013 tres veces es parte del
  juego: te deja armar bloque de una misma temporada, que es justamente lo que
  premia la química.
- 3 rerolls por campaña ("otro año"). Consumen uno del contador.
- Si el año sorteado no tiene ningún jugador elegible para los puestos que
  quedan libres, se re-sortea automáticamente **sin gastar reroll**.

**Elección de jugador**
- Ves el plantel completo de ese año ordenado por rating, con puesto, número,
  camada y caps acumulados hasta ese año.
- Los jugadores que no entran en ningún puesto libre se muestran deshabilitados.
- Si el elegido sirve para más de un puesto libre, se le pregunta a cuál va.
- Un jugador **no se puede repetir**: se bloquea por `id`, aunque aparezca en
  otro año con otro rating.
- El rating y los caps que cuentan son **los del año sorteado**, no los del pico
  ni los del total de carrera. Elegir a un tipo en 2004 no es lo mismo que
  elegirlo en 2011.

**Puestos y elegibilidad**

| Puesto | N° | Etiqueta | Elegible también para |
|---|---|---|---|
| Pilar izquierdo | 1 | `PILAR_IZQ` | — |
| Hooker | 2 | `HOOKER` | — |
| Pilar derecho | 3 | `PILAR_DER` | — |
| Segunda línea | 4 y 5 | `SEGUNDA` | ambos puestos |
| Ala | 6 y 7 | `ALA` | ambos puestos + 8 si es `ALA/OCTAVO` |
| Octavo | 8 | `OCTAVO` | 6 y 7 si es `OCTAVO/ALA` |
| Medio scrum | 9 | `MEDIO` | — |
| Apertura | 10 | `APERTURA` | — |
| Wing | 11 y 14 | `WING` | ambos puestos |
| Centro | 12 y 13 | `CENTRO` | ambos puestos |
| Fullback | 15 | `FULLBACK` | — |

La elegibilidad ya viene resuelta en el dato: cada jugador trae
`slotsElegibles: number[]` con los números de camiseta que puede ocupar.
El front nunca interpreta posiciones, solo compara números.

---

## 3. Modelo de datos

### `data/jugadores.json`

```jsonc
{
  "club": "Liceo Naval",
  "rangoAnios": [2000, 2026],
  "jugadores": [
    {
      "id": "LN-042",
      "nombre": "Bernardo Anchorena",
      "camada": 1988,                  // año de nacimiento
      "posiciones": ["WING"],
      "slotsElegibles": [11, 14],      // números de camiseta permitidos
      "debut": 2009,                   // primera temporada visible (>= 2000)
      "debutReal": 2009,               // puede ser < 2000 para los veteranos
      "ultima": 2014,
      "peak": 99,                      // mejor rating de su carrera
      "capsPrevios": 0,                // partidos en primera antes de 2000
      "capsTotales": 96,               // partidos en primera en toda su carrera
      "temporadas": [
        {
          "anio": 2013,
          "rating": 99,
          "numero": 11,                // camiseta de ese año (16+ = suplente)
          "titular": true,
          "caps": 16,                  // partidos jugados ESE año
          "capsAcum": 79               // total acumulado al terminar ese año
        }
      ]
    }
  ]
}
```

Notas del dataset actual (175 jugadores, 968 temporadas-jugador):
- `rating` va de **65 a 99** y evoluciona año a año siguiendo una curva de
  carrera. Solo 14 jugadores llegan a 90+, los cracks son raros.
- `camada` va de 1975 a 2006. Hay **32 camadas**, promedio 5,5 jugadores por
  camada, la más numerosa tiene 13. Eso es lo que hace que la química se pueda
  buscar de verdad.
- `capsTotales` va de 4 a 128, mediana 55.
- Cada año tiene entre 27 y 42 jugadores disponibles, y **todos los años pueden
  cubrir los 15 puestos con al menos 2 opciones**.
- **Los datos son ficticios.** Se regeneran con
  `node scripts/generar-jugadores.mjs`. Cuando estén los reales se descarta el
  script y se edita el JSON; el contrato no cambia.

### `data/rivales.json`
Los 13 rivales del Top 14 URBA 2013 con `rating` calibrado sobre la tabla real
del torneo, el fixture de 13 fechas, el formato de playoffs y la puntuación.

---

## 4. Motor de simulación

Todo determinístico a partir de un **seed de campaña** (código de 6 caracteres,
tipo `3E9SQ8`). Mismo seed + mismo XV = misma campaña. Sirve para que dos del
club comparen equipos sobre exactamente el mismo torneo.

### 4.1 Rating del equipo

Tres componentes: base, química y experiencia.

**Base**

```
forwards = promedio rating puestos 1..8
backs    = promedio rating puestos 9..15
base     = forwards * 0.55 + backs * 0.45
```

**Química** — se recorren los 105 pares posibles del XV:

```
por cada par (A, B):
  +3 si A.camada === B.camada            // se criaron juntos
  +1 si compartieron al menos una temporada en primera
     (existe un año presente en las temporadas de ambos)
  → máximo 4 puntos por par

quimicaRaw   = suma de los 105 pares
quimicaPct   = clamp((quimicaRaw - 45) / 60, 0, 1)
bonusQuimica = quimicaPct * 8                        // 0 a +8
```

**Experiencia** — caps en primera, tomando `capsAcum` del año en que elegiste a
cada jugador:

```
capsXV            = suma de capsAcum de los 15
experienciaPct    = clamp((capsXV - 450) / 450, 0, 1)
bonusExperiencia  = experienciaPct * 4               // 0 a +4
```

**Total**

```
ratingEquipo = base + bonusQuimica + bonusExperiencia
```

Las constantes están calibradas sobre 400 drafts simulados por estrategia:

| Estrategia del draft | base | +química | +experiencia | **rating final** |
|---|---|---|---|---|
| Elegir al azar | 72,4 | +1,6 | +1,0 | **74,8** |
| Siempre el de mayor rating | 86,7 | +0,6 | +2,9 | **90,0** |
| Priorizar camadas | 79,0 | +6,4 | +2,6 | **88,2** |

O sea: el rating puro sigue siendo la estrategia fuerte, pero química y
experiencia valen hasta 12 puntos juntas, así que la jugada óptima es mixta —
buscar cracks sin desarmar el bloque. Un draft descuidado termina en 75, que es
más o menos el Liceo real de 2013.

### 4.2 Partido

```
diff = ratingEquipo - ratingRival + (esLocal ? 2 : 0)

triesEsperados(x) = clamp(2.2 + x * 0.10, 0.2, 9)
tries             = Poisson(triesEsperados(diff))
conversiones      = Binomial(tries, 0.68)
penales           = Poisson(2.0)
puntos            = tries*5 + conversiones*2 + penales*3
```

Se corre dos veces, con `diff` y con `-diff`. Da marcadores realistas
(diff 0 → ~20-20; diff +10 → ~26-15; diff -15 → ~8-30).

### 4.3 Tabla

4 puntos por victoria, 2 por empate, 0 por derrota. Bonus ofensivo (+1) con 4 o
más tries. **Sin bonus defensivo** — en URBA 2013 no existía.

Desempate: puntos → diferencia de tantos → tantos a favor.

Los otros 13 equipos también juegan entre sí (78 partidos en total), simulados
con la misma función usando sus ratings. Así la tabla es real y entrar al top 4
significa algo.

### 4.4 Playoffs
Top 4 → semis (1 vs 4, 2 vs 3) → final. Empate en playoffs: se vuelve a simular
con `diff` amplificado ×1,5 hasta que haya ganador ("tiempo suplementario").

---

## 5. Estructura de carpetas

```
historia-william/
├─ app/
│  ├─ page.tsx                 portada
│  ├─ draft/page.tsx           las 15 rondas
│  ├─ campana/page.tsx         13 fechas + tabla + playoffs
│  └─ carta/[seed]/page.tsx    resultado compartible
├─ components/
│  ├─ Cancha.tsx               los 15 círculos sobre el campo
│  ├─ PlantelAnio.tsx          lista de jugadores del año sorteado
│  ├─ Scorecard.tsx            panel lateral 0/15 + química + experiencia
│  ├─ SorteoAnio.tsx           animación del sorteo
│  └─ FilaPartido.tsx          resultado desplegable
├─ lib/
│  ├─ tipos.ts                 tipos TS del dominio
│  ├─ rng.ts                   mulberry32 + Poisson + Binomial
│  ├─ draft.ts                 sorteo, elegibilidad, asignación
│  ├─ equipo.ts                base, química, experiencia
│  ├─ simulacion.ts            partido, tabla, playoffs
│  └─ estado.ts                store del juego
├─ data/
│  ├─ jugadores.json
│  └─ rivales.json
└─ scripts/
   └─ generar-jugadores.mjs
```

**Stack:** Next.js 15 (App Router) + TypeScript + Tailwind. Todo client-side,
los JSON se importan como módulos estáticos. Sin backend en la fase 1 — se
deploya en Vercel y anda.

---

## 6. Dirección visual (CERRADA)

No copiar la estética de 7a0 (crema + serif + naranja). El mundo del que se tira
es el naval: registro de tripulación, banderas de señales, números de casco,
cartas de relevamiento.

**Concepto rector:** el XV se presenta como un **rol de tripulación** — el
listado de una dotación embarcada, con número, apellido, camada y año de embarco.

### Tokens de color

| Token | Hex | Uso |
|---|---|---|
| `--casco` | `#0B2540` | fondo de página |
| `--panel` | `#0D2D4A` | superficie de paneles y fichas ocupadas |
| `--hueso` | `#EDE9E1` | texto principal |
| `--acero` | `#8C99A6` | texto secundario, etiquetas |
| `--bronce` | `#B08D57` | bordes, círculos de puesto, detalles |
| `--bronce-claro` | `#C9A46A` | **datos en mono** (ratings, caps, camada, seed) |
| `--bandera` | `#E8544E` | estado crítico (rerolls agotados, puesto sin opciones) |
| `--linea` | `rgba(237,233,225,0.10)` | hairlines que separan superficies |

Dos reglas que salieron de medir contraste sobre `--casco`:
- El bronce oscuro da 5,0:1 — sirve para números grandes y bordes, **no** para
  datos chicos. Todo lo que sea mono a 12-13px va en `--bronce-claro` (6,6:1).
- El rojo `#C1272D` daba 2,66:1 y era invisible. Reemplazado por `#E8544E` (4,3:1).
- Los niveles de superficie **no** se distinguen por azules casi iguales: se
  distinguen con `--linea`. Nada de `#0D2D4A` contra `#112E4F`.

### Tipografía

- **Archivo, corte expandido, peso 700** — números de camiseta, marcadores y el
  contador del sorteo. Expandida, no condensada: los números de casco de un
  buque son anchos y en bloque. Condensada lee a scoreboard deportivo genérico.
- **Inter** — cuerpo, etiquetas, apellidos.
- **JetBrains Mono** — datos crudos (rating, caps, camada, seed). Tienen que
  leerse como registro de bitácora, no como texto corriente.

### La cancha

**Sin verde.** Se dibuja como un plano de relevamiento: fondo `#0A2038`, líneas
de cal en `--bronce-claro` al 22% de opacidad y 0,5px, línea de mitad de cancha
punteada al 35%, marcas de coordenadas cortas en los bordes laterales. Un verde
oscuro saturado adentro de un azul oscuro saturado se convierte en un manchón, y
además es exactamente lo que hace 7a0.

- Puesto vacío: círculo punteado en bronce al 55%.
- Puesto ocupado: relleno `#123454`, borde bronce sólido 1,5px, número en hueso.
- Puesto elegible para el jugador que estás por poner: borde a full + halo.

### Camada

La camada necesita lenguaje visual propio: es lo que hace que el draft sea una
decisión y no una lista ordenada por rating. Cada camada toma un color de
**bandera de señales**, y aparece como una barra fina vertical al costado de la
ficha del jugador (en el plantel del año, en el scorecard y en la cancha).
Cuando se te arma el bloque lo tenés que ver antes de leer un número.

Es la única decoración que se justifica en toda la interfaz, porque codifica algo
verdadero. Si necesita leyenda para entenderse, no funcionó.

### Elemento firma

El sorteo del año: un contador que barre 2000→2026 y frena. Es el momento de
tensión del juego y se lleva todo el presupuesto de animación. El resto queda
quieto.

### Detalle del club

2013 marcado en toda la interfaz. Es el único año en que el William estuvo ahí,
y el juego entero existe para volver a jugarlo.

---

## 7. Fases

**Fase 1 — Draft jugable.** Tipos, RNG, carga de datos, cancha, sorteo de año,
elección de jugador, scorecard con química y experiencia en vivo, XV confirmado.
Deploy a Vercel.

**Fase 2 — Campaña.** Simulación de partido, tabla completa de 14 equipos,
13 fechas, playoffs, pantalla de resultado.

**Fase 3 — Compartir y pulir.** Seed en la URL, carta final descargable como
imagen, ranking del club en Supabase.

**Fase 4 — Datos reales.** Reemplazar el plantel ficticio por el histórico real.

---

## 8. Decisiones abiertas

1. Colores y escudo oficiales del club.
2. ¿Se guarda ranking del club (Supabase) o cada uno comparte su seed y listo?
3. ¿Sumamos banco de suplentes (16-23) más adelante o el XV es todo?
4. ¿Mostramos química y experiencia durante el draft (spoilea la estrategia,
   pero enseña a jugar) o recién al confirmar el XV?
