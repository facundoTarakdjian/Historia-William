import type { Metadata } from 'next'
import { Archivo, Inter } from 'next/font/google'
import { JetBrains_Mono } from 'next/font/google'
import CampanaProvider from '@/components/CampanaProvider'
import './globals.css'

// Archivo: expanded + bold para números de camiseta, marcadores, contador del sorteo.
// Expandida (no condensada): los números de casco de un buque son anchos y en bloque.
// Usamos weight: 'variable' para poder usar el eje wdth (ancho).
const archivo = Archivo({
  subsets: ['latin'],
  weight: 'variable',
  axes: ['wdth'],    // eje de ancho: requerido para corte expandido
  variable: '--font-archivo',
  display: 'swap',
})

// Inter: cuerpo, etiquetas, apellidos.
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

// JetBrains Mono: datos crudos — ratings, caps, camadas, seeds.
// Que se lean como registros de bitácora, no como texto corriente.
const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Historia-William · Club Liceo Naval',
  description:
    'Armá el mejor XV histórico del Liceo Naval y jugá la temporada 2013 del Top 14 URBA.',
  robots: 'noindex',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${archivo.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <body className="font-inter bg-casco text-hueso min-h-screen">
        <CampanaProvider>
          {children}
        </CampanaProvider>
      </body>
    </html>
  )
}
