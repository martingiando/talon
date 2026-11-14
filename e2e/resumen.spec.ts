import { expect, test } from '@playwright/test'
import { entrar, mailNuevo, ponerFecha } from './ayudantes'

test('el viaje abre en el Resumen: vacío con frases, después lo que falta pagar por moneda', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/)
  const viaje = page.url()

  const pestanas = page.getByRole('navigation', { name: 'Secciones del viaje' })
  await expect(pestanas.getByRole('link', { name: 'Resumen' })).toHaveAttribute('aria-current', 'page')
  await expect(pestanas.getByRole('link', { name: 'Pagos' })).not.toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toHaveCount(1)
  await expect(page.getByText('Todavía no cargaron reservas. Agregá la primera.')).toBeVisible()
  await expect(page.locator('.stub')).toHaveCount(0) // sin plata, sin talón

  await page.goto(`${viaje}/pagos/gasto/nuevo`)
  await page.getByLabel('Qué es').fill('Hotel RIU')
  await page.getByLabel('Total').fill('920,23')
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(`${viaje}/pagos`)
  await page.goto(`${viaje}/pagos/gasto/nuevo`)
  await page.getByLabel('Qué es').fill('Seguro de viaje')
  await page.getByLabel('Total').fill('1.400.000')
  await page.getByLabel('Moneda').selectOption('ARS')
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(`${viaje}/pagos`)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(viaje)
  await expect(pestanas.getByRole('link', { name: 'Pagos' })).not.toHaveAttribute('aria-current', 'page')
  await expect(page.getByText('Les falta pagar USD 920,23 de USD 920,23 cargados.')).toBeVisible()
  await expect(page.getByText('Les falta pagar ARS 1.400.000,00 de ARS 1.400.000,00 cargados.')).toBeVisible()
  await expect(page.locator('.stub')).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('link', { name: 'Cargá un pago' }).click()
  await expect(page).toHaveURL(`${viaje}/pagos`)
  await expect(pestanas.getByRole('link', { name: 'Resumen' })).not.toHaveAttribute('aria-current', 'page')
})
