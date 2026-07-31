import Link from 'next/link'

// Portada — concepto "registro de tripulación"
// 2013 marcado como el año que hace existir el juego.

export default function Portada() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16 gap-12">
      {/* Encabezado institucional */}
      <header className="flex flex-col items-center gap-3 text-center">
        <p
          className="font-mono text-xs tracking-[0.35em] uppercase"
          style={{ color: '#8C99A6' }}
        >
          Club Liceo Naval · URBA
        </p>
        <h1
          style={{
            fontFamily: 'var(--font-archivo)',
            fontWeight: 700,
            fontSize: 'clamp(2.5rem, 8vw, 4.5rem)',
            color: '#EDE9E1',
            letterSpacing: '-0.02em',
            lineHeight: 1,
          }}
        >
          Historia<span style={{ color: '#B08D57' }}>·</span>William
        </h1>
        <p className="font-inter text-acero text-sm max-w-xs text-center leading-relaxed">
          Armá el mejor XV histórico del William.
          <br />
          Después jugá la temporada{' '}
          <span className="font-mono" style={{ color: '#C9A46A' }}>2013</span>.
        </p>
      </header>

      {/* Línea separadora */}
      <div
        className="w-24"
        style={{ height: 1, background: 'rgba(176,141,87,0.35)' }}
        aria-hidden="true"
      />

      {/* Detalle del torneo */}
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="font-mono text-xs text-acero tracking-widest">TOP 14 URBA · 2013</p>
        <p className="font-inter text-xs text-acero opacity-60">
          El único año en que el William llegó hasta ahí.
        </p>
      </div>

      {/* CTA */}
      <Link
        href="/draft"
        className="group relative inline-flex items-center gap-3 px-8 py-4 rounded font-inter font-semibold text-sm tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronce-claro"
        style={{
          background: '#0D2D4A',
          color: '#EDE9E1',
          border: '1px solid rgba(176,141,87,0.4)',
        }}
        onMouseEnter={undefined}
      >
        <span>Comenzar el draft</span>
        <span
          className="font-mono text-xs"
          style={{ color: '#C9A46A' }}
        >
          15 rondas →
        </span>
        {/* Hover overlay via CSS en globals no funciona en Next RSC, usar style */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded pointer-events-none transition-opacity duration-200"
          style={{ background: 'rgba(176,141,87,0.06)' }}
        />
      </Link>

      {/* Footer */}
      <footer className="mt-auto pt-8">
        <p className="font-mono text-[10px] text-acero opacity-40 text-center tracking-widest">
          DATOS FICTICIOS · FASE 1
        </p>
      </footer>
    </main>
  )
}
