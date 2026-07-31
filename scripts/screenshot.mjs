// Toma una captura del draft con 8 jugadores asignados.
// Detecta el puerto en uso automáticamente (3000 o 3002).

import { chromium } from 'playwright'
import http from 'http'

async function detectarPuerto() {
  for (const puerto of [3000, 3001, 3002, 3003]) {
    const ok = await new Promise(resolve => {
      const req = http.get(`http://localhost:${puerto}`, r => resolve(r.statusCode < 500))
      req.on('error', () => resolve(false))
      req.setTimeout(1000, () => { req.destroy(); resolve(false) })
    })
    if (ok) return puerto
  }
  throw new Error('Servidor no encontrado en 3000-3003')
}

const TIMEOUT_SELECTOR = 15000
const ESPERA_ANIMACION = 3000

async function main() {
  const puerto = await detectarPuerto()
  const BASE = `http://localhost:${puerto}`
  console.log(`Servidor en ${BASE}`)

  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage()
  await page.setViewportSize({ width: 1400, height: 900 })

  await page.goto(BASE + '/draft', { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForTimeout(1500)

  for (let ronda = 0; ronda < 8; ronda++) {
    await page.waitForSelector('button:has-text("Sortear año")', { timeout: TIMEOUT_SELECTOR })
    await page.click('button:has-text("Sortear año")')
    await page.waitForTimeout(ESPERA_ANIMACION)

    // Elegir el primer jugador elegible del plantel
    const jugadores = page.locator('button[aria-label^="Elegir a"]')
    const count = await jugadores.count()
    if (count > 0) {
      await jugadores.first().click()
      await page.waitForTimeout(500)
    }

    // Si hay selector de slot (jugador polivalente), elegir el primero
    const slots = page.locator('button[aria-label^="Asignar al puesto"]')
    if (await slots.count() > 0) {
      await slots.first().click()
      await page.waitForTimeout(300)
    }

    console.log(`Ronda ${ronda + 1} completada.`)
  }

  await page.waitForTimeout(800)
  await page.screenshot({ path: 'scripts/draft-8jugadores.png', fullPage: false })
  console.log('Captura: scripts/draft-8jugadores.png')

  await browser.close()
}

main().catch(err => { console.error(err.message); process.exit(1) })
