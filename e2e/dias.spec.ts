import { expect, test, type Page, type Route } from '@playwright/test'
import { entrar, mailNuevo, nuevoViaje, ponerFecha } from './ayudantes'

/** Viaje nuevo del 4 al 18 de sep; con hotel, suma el Hotel RIU reservado en Miami del 14 al 18. */
async function viajeNuevo(page: Page, conHotel = false) {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  if (conHotel) {
    await page.goto(`${viaje}/reservas/nueva`)
    await page.getByRole('link', { name: 'Alojamiento' }).click()
    await page.getByLabel('Nombre').fill('Hotel RIU')
    await page.getByLabel('Ya está reservada').check()
    await page.getByLabel('Ciudad').fill('Miami')
    await ponerFecha(page, 'Desde', '2027-09-14T15:00')
    await ponerFecha(page, 'Hasta', '2027-09-18T11:00')
    await page.getByRole('button', { name: 'Guardá la reserva' }).click()
    await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  }
  await page.goto(`${viaje}/dias`)
  return viaje
}

test('carga rápida: tres renglones seguidos quedan guardados una sola vez', async ({ page }) => {
  await viajeNuevo(page, true)
  await expect(page).toHaveTitle('Días · Orlando + Miami · Talón')
  const d14 = page.locator('#d-2027-09-14')
  await expect(d14).toContainText('15:00')
  await expect(d14).toContainText('Check-in Hotel RIU')
  await expect(d14).toContainText('Miami')

  await page.getByRole('button', { name: 'Agregá un plan el mié 15 de sep' }).click()
  const campo = page.getByRole('textbox', { name: 'Nuevo plan, mié 15 de sep' })
  await expect(campo).toBeFocused()
  for (const renglon of ['10:00 Aventura Mall', 'Shopping', '9:30 Desayuno']) {
    await page.keyboard.type(renglon)
    await page.keyboard.press('Enter')
  }
  const filas = page.getByRole('grid', { name: 'mié 15 de sep' }).getByRole('row')
  await expect(filas).toHaveText(['09:30 Desayuno', '10:00 Aventura Mall', 'Shopping'])
  await expect(campo).toBeFocused()
  await expect(campo).toHaveValue('')
  await expect(page.locator('#d-2027-09-15 [aria-busy]')).toHaveCount(0) // los tres volvieron del servidor

  await page.reload()
  await expect(filas).toHaveText(['09:30 Desayuno', '10:00 Aventura Mall', 'Shopping'])
  await expect(page.locator('#d-2027-09-16')).toContainText('Día libre')

  // lo que no se puede guardar se avisa en el campo, sin mandarlo; Escape cierra y descarta
  await page.getByRole('button', { name: 'Agregá un plan el jue 16 de sep' }).click()
  await page.keyboard.press('Enter')
  await expect(page.locator('#d-2027-09-16').getByRole('alert')).toHaveText('Escribí qué van a hacer.')
  await page.keyboard.type('Playa')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('textbox', { name: 'Nuevo plan, jue 16 de sep' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Agregá un plan el jue 16 de sep' })).toBeFocused()
  await expect(page.locator('#d-2027-09-16')).toContainText('Día libre')

  // un evento lleva a su reserva
  await d14.getByRole('row', { name: /Check-in Hotel RIU/ }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
})

test('si falla el guardado, el renglón queda con Reintentá', async ({ page }) => {
  await viajeNuevo(page)
  // corta el próximo POST de una Server Action y después deja pasar todo
  const cortar = async (route: Route) => {
    if (route.request().method() !== 'POST' || !route.request().headers()['next-action']) return route.continue()
    await route.abort()
    await page.unroute('**/*', cortar)
  }
  await page.route('**/*', cortar)

  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.keyboard.type('Cena')
  await page.keyboard.press('Enter')
  const dia = page.getByRole('grid', { name: 'sáb 4 de sep' })
  await expect(dia.getByText('No se guardó: Cena')).toBeVisible()
  await dia.getByRole('button', { name: 'Reintentá' }).click()
  await expect(dia.getByRole('row')).toHaveText(['Cena'])
  await expect(dia.locator('[aria-busy]')).toHaveCount(0)
  await page.reload()
  await expect(dia.getByRole('row')).toHaveText(['Cena'])
})

test('sin scroll horizontal', async ({ page }) => {
  await viajeNuevo(page)
  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.getByRole('textbox', { name: 'Nuevo plan, sáb 4 de sep' }).fill('x'.repeat(120))
  await page.keyboard.press('Enter')
  await expect(page.locator('#d-2027-09-04 [aria-busy]')).toHaveCount(0)
  await expect(page.locator('#d-2027-09-04')).toContainText('x'.repeat(120))

  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `a ${width}px`).toBeLessThanOrEqual(width)
  }
  // a 1280 la grilla arranca el lunes: el sábado 4 cae en la sexta columna, a la derecha del encabezado
  const primero = page.locator('#d-2027-09-04')
  expect(await primero.evaluate((e) => getComputedStyle(e).gridColumnStart)).toBe('6')
  const col = await primero.evaluate((e) => {
    const grilla = e.parentElement!.getBoundingClientRect()
    return Math.round(((e.getBoundingClientRect().left - grilla.left) / grilla.width) * 7) + 1
  })
  expect(col).toBe(6)
})

test('pestañas', async ({ page }) => {
  await viajeNuevo(page)
  const pestanas = page.getByRole('navigation', { name: 'Secciones del viaje' })
  await expect(pestanas.getByRole('link', { name: 'Días' })).toHaveAttribute('aria-current', 'page')
  await expect(pestanas.getByRole('link', { name: 'Resumen' })).not.toHaveAttribute('aria-current', 'page')
  await expect(pestanas.getByRole('link')).toHaveText(['Resumen', 'Días', 'Reservas', 'Pagos'])

  // en el celu entran las cuatro, cada una de 44px o más
  await page.setViewportSize({ width: 390, height: 844 })
  const cajas = await pestanas.getByRole('link').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect().toJSON() as DOMRect))
  for (const [i, c] of cajas.entries()) {
    expect(c.height).toBeGreaterThanOrEqual(44)
    expect(c.left).toBeGreaterThanOrEqual(0)
    expect(c.right).toBeLessThanOrEqual(390)
    if (i) expect(c.left).toBeGreaterThanOrEqual(cajas[i - 1].right)
  }
})
