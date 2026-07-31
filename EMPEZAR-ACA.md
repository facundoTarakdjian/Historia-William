# EMPEZAR ACÁ

Cinco archivos, tres pasos.

---

## Paso 1 — Descargá los archivos

Bajate los 5 archivos que te dejé y armá esta estructura **adentro de la carpeta
donde ya tenés abierto Claude Code**. Las carpetas `data/`, `docs/` y `scripts/`
las creás vos.

```
tu-carpeta/                          ← la que ya abriste con Claude Code
├─ EMPEZAR-ACA.md                    ← este archivo (opcional, es solo para vos)
├─ data/
│  ├─ jugadores.json                 ← 175 jugadores ficticios, 2000-2026
│  └─ rivales.json                   ← los 13 rivales del Top 14 URBA 2013
├─ docs/
│  ├─ ESPECIFICACION.md              ← el documento que va a leer Claude Code
│  └─ PROMPT-CLAUDE-CODE.md          ← el texto que le vas a pegar
└─ scripts/
   └─ generar-jugadores.mjs          ← regenera jugadores.json si querés otro plantel
```

Importante: **no le pegues la especificación a Claude Code.** Tiene que existir
como archivo en el repo, para que la lea con sus propias herramientas y la
consulte cuando la necesite. Lo único que le pegás es el prompt.

---

## Paso 2 — Pegale el prompt a Claude Code

Abrí `docs/PROMPT-CLAUDE-CODE.md`, copiá **todo el contenido** y pegalo en la
terminal de Claude Code. Ese texto ya le dice que arranque leyendo
`docs/ESPECIFICACION.md`.

Va a hacer solo la **Fase 1: el draft jugable**. La simulación de partidos queda
para la sesión siguiente, así en esta te queda algo andando en Vercel.

Ojo con una cosa: el prompt le pide que **antes de escribir CSS te proponga la
paleta y las tipografías y espere tu OK**. No lo saltees, es el momento de meter
los colores reales del club.

---

## Paso 3 — Deploy

Cuando `npm run build` pase limpio:

```bash
git init && git add . && git commit -m "Historia-William fase 1"
gh repo create historia-william --private --source=. --push
```

Y desde Vercel, importás el repo. No hace falta ninguna variable de entorno.

---

## Regenerar el plantel

Los jugadores son inventados. Si no te gustan los nombres o querés otro reparto
de ratings:

```bash
node scripts/generar-jugadores.mjs
```

Es determinístico: mismo `SEED` (arriba de todo del script), mismo resultado.
Cambiá el `SEED` y te da un plantel histórico completamente distinto.

El script valida solo que **todos los años puedan cubrir los 15 puestos** con al
menos dos opciones, así que nunca te vas a quedar trabado en un draft.

Cuando tengas los jugadores reales del club: se descarta el script y se edita
`jugadores.json` a mano o desde un CSV. El contrato del JSON no cambia, así que
el juego sigue funcionando igual.

---

## Lo que hay que definir con vos

1. Colores y escudo oficiales del club.
2. ¿Ranking del club guardado en Supabase, o cada uno comparte su seed y listo?
3. ¿Sumamos banco de suplentes (16-23) más adelante, o el XV es todo?
4. ¿Química y experiencia se muestran durante el draft o recién al confirmar?
