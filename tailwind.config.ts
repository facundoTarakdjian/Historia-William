import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        casco:       '#0B2540',
        panel:       '#0D2D4A',
        cancha:      '#0A2038',
        'panel-alt': '#123454',
        hueso:       '#EDE9E1',
        acero:       '#8C99A6',
        bronce:      '#B08D57',
        'bronce-claro': '#C9A46A',
        bandera:     '#E8544E',
        linea:       'rgba(237,233,225,0.10)',
      },
      fontFamily: {
        archivo: ['var(--font-archivo)', 'system-ui', 'sans-serif'],
        inter:   ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono:    ['var(--font-jetbrains)', 'monospace'],
      },
    },
  },
  plugins: [],
}

export default config
