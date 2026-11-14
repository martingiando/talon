import { expect, test, type Page } from '@playwright/test'
import { entrar, mailNuevo, nuevoViaje, ponerFecha } from './ayudantes'

// "hoy" es la fecha del reloj del dispositivo: durante el viaje, la hora de Orlando
test.use({ timezoneId: 'America/New_York' })

const HOTEL = 'Universal Endless Summer Resort - Surfside Inn and Suites'
const ENTRADA = 'Universal Studios + Island of Adventure'

/** Viaje del 4 al 18 de sep con el hotel de Universal (10 al 14) y sus entradas (12 y 13), con el plan del dom 12 vinculado. */
async function viajeConUniversal(page: Page) {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)

  await page.goto(`${viaje}/reservas/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill(HOTEL)
  await page.getByLabel('Ya está reservada').check()
  await page.getByLabel('Ciudad').fill('Orlando')
  await ponerFecha(page, 'Check-in', '2027-09-10')
  await ponerFecha(page, 'Checkout', '2027-09-14')
  await ponerFecha(page, 'Hora de check-in (opcional)', '1500')
  await ponerFecha(page, 'Hora de checkout (opcional)', '1100')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: HOTEL })).toBeVisible()

  await page.goto(`${viaje}/reservas/nueva`)
  await page.getByRole('link', { name: 'Entradas a parque' }).click()
  await page.getByLabel('Nombre').fill(ENTRADA)
  await page.getByLabel('Ya está reservada').check()
  await ponerFecha(page, 'Desde', '2027-09-12')
  await ponerFecha(page, 'Hasta', '2027-09-13')
  await page.getByLabel('Código de reserva').fill('PRUEBA4')
  await page.getByText('Más datos (opcional)').click()
  await page.getByLabel('Titulares').fill('Caro y Dani')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: ENTRADA })).toBeVisible()

  await page.goto(`${viaje}/dias`)
  await page.getByRole('button', { name: 'Agregá un plan el dom 12 de sep' }).click()
  await page.keyboard.type('Universal Studios')
  await page.keyboard.press('Enter')
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  const hoja = page.getByRole('dialog', { name: 'Editá el plan' })
  await page.locator('#d-2027-09-12').getByRole('row', { name: 'Universal Studios', exact: true }).click()
  await hoja.getByLabel('De qué reserva es (opcional)').selectOption({ label: `${ENTRADA} (Entradas a parque)` })
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.getByRole('row', { name: `Universal Studios · entrada ${ENTRADA}`, exact: true })).toBeVisible()
  // install antes de setFixedTime: si no, Playwright lleva performance.timeOrigin a la fecha falsa y Hoy se toma por una copia vieja
  await page.clock.install()
  return viaje
}

test('durante el viaje la pestaña dice Hoy y Hoy muestra lo del día', async ({ page }) => {
  const viaje = await viajeConUniversal(page)
  await page.clock.setFixedTime(new Date('2027-09-12T10:00:00-04:00'))
  await page.goto(viaje)
  const pestanas = page.getByRole('navigation', { name: 'Secciones del viaje' })
  await expect(pestanas.getByRole('link', { name: 'Hoy' })).toHaveAttribute('href', `${new URL(viaje).pathname}/hoy`)
  await pestanas.getByRole('link', { name: 'Hoy' }).click()
  await expect(page.getByText('Domingo 12 de septiembre')).toBeVisible()
  await expect(page.getByText('Orlando · día 9 de 15')).toBeVisible()
  await expect(page.getByText('Universal Studios', { exact: true })).toBeVisible()
  await expect(page.getByText('entrada Universal Studios + Island of Adventure')).toBeVisible()
  await expect(page.getByText('PRUEBA4')).toBeVisible()
  await expect(page.getByText('A nombre de Caro y Dani')).toBeVisible()
  await expect(page.getByRole('link', { name: /Universal Studios, Orlando/ })).toHaveAttribute('href', /query=Universal%20Studios%2C%20Orlando/)
  await expect(page.getByRole('heading', { name: 'Esta noche' })).toBeVisible()
  await expect(page.getByText('Universal Endless Summer Resort - Surfside Inn and Suites').last()).toBeVisible()
  await expect(pestanas.getByRole('link', { name: 'Hoy' })).toHaveAttribute('aria-current', 'page')
})

test('antes del viaje dice Resumen, y Hoy avisa cuándo empieza', async ({ page }) => {
  const viaje = await viajeConUniversal(page)
  await page.clock.setFixedTime(new Date('2027-09-01T10:00:00-04:00'))
  await page.goto(viaje)
  await expect(page.getByRole('navigation', { name: 'Secciones del viaje' }).getByRole('link', { name: 'Resumen' })).toBeVisible()
  await page.goto(`${viaje}/hoy`)
  await expect(page.getByText('El viaje empieza el sáb 4 de sep')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver el resumen del viaje' })).toHaveAttribute('href', new URL(viaje).pathname)
})

test('si la app vuelve otro día, Hoy cambia de día sin recargar', async ({ page }) => {
  const viaje = await viajeConUniversal(page)
  await page.clock.setFixedTime(new Date('2027-09-12T23:50:00-04:00'))
  await page.goto(`${viaje}/hoy`)
  await expect(page.getByText('Domingo 12 de septiembre')).toBeVisible()
  await page.clock.setFixedTime(new Date('2027-09-13T08:00:00-04:00'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('Lunes 13 de septiembre')).toBeVisible()
})
