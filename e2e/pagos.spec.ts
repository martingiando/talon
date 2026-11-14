import { expect, test } from '@playwright/test'
import { borrarAnio, entrar, mailNuevo, ponerFecha } from './ayudantes'

test('compras, totales y costo agregado a una reserva', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/) // crear un viaje abre su Resumen
  const pagos = `${page.url()}/pagos`
  const base = pagos.replace(/\/pagos$/, '/reservas')

  await page.goto(`${base}/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Hotel RIU')
  await page.getByLabel('Ya está reservada').check()
  await page.getByLabel('Precio').fill('920,23')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()

  // el detalle es el pase en grande: talón, hoja de pago en el lugar y confirmación al pasarla a opción
  const talon = page.locator('.stub')
  await expect(talon).toContainText('Falta')
  await expect(talon).toContainText('USD 920,23')
  await page.getByRole('button', { name: 'Cargá un pago' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Pasala a opción' }).click()
  await expect(page.getByRole('dialog')).toContainText('Su gasto de USD 920,23 se borra de Pagos.')
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto(`${base}/nueva?tipo=transporte`)
  await page.getByLabel('Medio').selectOption({ index: 1 })
  await page.getByLabel('Nombre (opcional: sale de los tramos)').fill('Vuelo ida')
  await page.getByLabel('Ya está reservada').check()
  await page.getByLabel('Sale de', { exact: true }).fill('Buenos Aires')
  await page.getByLabel('Llega a', { exact: true }).fill('Miami')
  await ponerFecha(page, 'Día de salida', '2027-09-04')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Vuelo ida' })).toBeVisible()
  await expect(page.locator('.stub')).toHaveCount(0) // reservada sin gasto: sin talón

  await page.goto(pagos)
  const riu = page.locator('article', { hasText: 'Hotel RIU' })
  await expect(riu.getByText('Falta', { exact: true })).toBeVisible()
  await expect(riu.getByText('USD 920,23').first()).toBeVisible()
  await expect(riu.getByText('de USD 920,23')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Total en USD' })).toContainText('USD 920,23')
  await expect(page.getByText('Sin costo cargado (1)')).toBeVisible()

  await page.getByText('Sin costo cargado (1)').click()
  await page.getByRole('link', { name: 'Agregá el costo' }).click()
  await expect(page.getByLabel('Qué es')).toHaveValue('Vuelo ida')
  await page.getByLabel('Total').fill('1.200')
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(pagos)
  await expect(page.locator('article', { hasText: 'Vuelo ida' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Total en USD' })).toContainText('USD 2.120,23')
  await expect(page.getByText('Sin costo cargado')).toHaveCount(0)

  // un gasto en pesos suma un segundo pase, cada uno con su rótulo
  await page.goto(`${pagos}/gasto/nuevo`)
  await page.getByLabel('Qué es').fill('Taxi')
  await page.getByLabel('Total').fill('5.000')
  await page.getByLabel('Moneda').selectOption('ARS')
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(pagos)
  await expect(page.getByRole('region', { name: 'Total en USD' }).getByText('En dólares')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Total en ARS' }).getByText('En pesos')).toBeVisible()

  // a 390px los talones no se salen con montos largos en pesos
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${pagos}/gasto/nuevo`)
  await page.getByLabel('Qué es').fill('Seguro de viaje')
  await page.getByLabel('Total').fill('185.000')
  await page.getByLabel('Moneda').selectOption('ARS')
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(pagos)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  for (const t of await page.locator('.pass:has(.stub)').all()) {
    const [c, s] = await Promise.all([t.boundingBox(), t.locator('.stub').boundingBox()])
    expect(s!.x + s!.width).toBeLessThanOrEqual(c!.x + c!.width + 0.5)
  }
  const desborda = await page.locator('.stub').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('.amt')].some((a) => a.getBoundingClientRect().right > e.getBoundingClientRect().right)).length)
  expect(desborda).toBe(0)
  // el porcentaje y el monto del total van en líneas separadas
  const pct = page.getByRole('region', { name: 'Total en ARS' }).locator('.stub .amt > span')
  expect((await pct.nth(0).boundingBox())!.y).toBeLessThan((await pct.nth(1).boundingBox())!.y)
  await page.setViewportSize({ width: 1280, height: 800 })

  // cargar un pago, deshacerlo, y que un doble toque no lo duplique
  const stub = riu.locator('.stub')
  const hoja = page.getByRole('dialog')
  const cargar300 = async (doble = false) => {
    await riu.getByRole('button', { name: 'Cargá un pago' }).click()
    await hoja.getByLabel('Monto').fill('300')
    await expect(hoja.getByText('Cargás USD 300,00. Después de este pago faltan USD 620,23.')).toBeVisible()
    const cargar = hoja.getByRole('button', { name: 'Cargá el pago' })
    await (doble ? cargar.dblclick() : cargar.click())
  }
  await cargar300()
  await expect(stub).toContainText('USD 620,23')
  await expect(page.getByRole('status')).toContainText('Pago cargado en Hotel RIU: USD 300,00.')
  const totalUsd = page.getByRole('region', { name: 'Total en USD' })
  await expect(totalUsd).toContainText('14% USD 300,00')
  await page.getByRole('status').getByRole('button', { name: 'Deshacer' }).click()
  await expect(stub).toContainText('USD 920,23')
  await expect(totalUsd).toContainText('0% USD 0,00') // el % no queda pegado tras deshacer
  await expect(riu.getByText('Todavía no hay pagos.')).toBeVisible()

  // dos envíos del mismo formulario (mismo id de pago): el segundo choca con 23505 y se toma como guardado
  const envios: number[] = []
  page.on('response', (r) => { if (r.request().headers()['next-action'] && r.request().method() === 'POST') envios.push(r.status()) })
  await riu.getByRole('button', { name: 'Cargá un pago' }).click()
  await hoja.getByLabel('Monto').fill('300')
  await hoja.locator('form').evaluate((f: HTMLFormElement) => { f.requestSubmit(); f.requestSubmit() })
  await expect(stub).toContainText('USD 620,23')
  await expect.poll(() => envios.filter((s) => s === 200).length).toBeGreaterThanOrEqual(2)
  await expect(stub).toContainText('USD 620,23')
  await page.reload()
  await expect(riu.locator('button.pay')).toHaveCount(1)
  await expect(stub).toContainText('USD 620,23')

  // un pago en pesos sin equivalencia no cambia el talón
  await riu.getByRole('button', { name: 'Cargá un pago' }).click()
  await hoja.getByLabel('Monto').fill('1.400.000')
  await hoja.getByLabel('Moneda').selectOption('ARS')
  await hoja.getByLabel('Todavía no lo sé').check()
  await hoja.getByRole('button', { name: 'Cargá el pago' }).click()
  await expect(riu.getByText('sin equivalencia: no resta todavía')).toBeVisible()
  await expect(stub).toContainText('USD 620,23')

  // editar el de 300 a 400
  await riu.getByRole('button', { name: /USD 300,00/ }).click()
  await expect(hoja.getByRole('heading', { name: /Editá el pago/ })).toBeVisible()
  await hoja.getByLabel('Monto').fill('400')
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(stub).toContainText('USD 520,23')

  // borrar el de pesos y restaurarlo
  await riu.getByRole('button', { name: /ARS 1\.400\.000,00/ }).click()
  await hoja.getByRole('button', { name: 'Borrá el pago' }).click()
  await expect(riu.locator('button.pay')).toHaveCount(1)
  await expect(page.getByRole('status')).toContainText('Pago borrado de Hotel RIU: ARS 1.400.000,00.')
  await page.getByRole('status').getByRole('button', { name: 'Deshacer' }).click()
  await expect(riu.locator('button.pay')).toHaveCount(2)

  // la fecha del pago: el calendario abre dentro de la hoja modal (a 390), y editarla guarda la nueva
  await page.setViewportSize({ width: 390, height: 844 })
  await riu.getByRole('button', { name: 'Cargá un pago' }).click()
  await hoja.getByLabel('Monto').fill('10')
  const calendarioEntero = async () => {
    const [g, h] = await Promise.all([page.locator('dialog.sheet[open] .cal').boundingBox(), page.locator('dialog.sheet[open]').boundingBox()])
    return !!g && !!h && g.y >= h.y - 1 && g.y + g.height <= Math.min(h.y + h.height, 844) + 1 && g.x >= h.x - 1 && g.x + g.width <= h.x + h.width + 1
  }
  await ponerFecha(page, 'Fecha', '2026-10-01', { exact: true })
  await hoja.getByRole('button', { name: 'Elegí en el calendario' }).click()
  await expect(hoja.getByRole('grid')).toBeVisible()
  // el calendario entero queda dentro de lo que se ve de la hoja
  await expect.poll(calendarioEntero).toBe(true)
  await page.keyboard.press('Escape')
  await expect(hoja.getByRole('grid')).toHaveCount(0)
  await expect(page.locator('dialog.sheet[open]')).toHaveAttribute('open', '')
  await expect(hoja.getByRole('button', { name: 'Elegí en el calendario' })).toBeFocused()
  // sin movimiento no hay transiciones: el calendario también se trae a la vista
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('dialog.sheet[open]').evaluate((d) => { d.scrollTop = 0 })
  await hoja.getByRole('button', { name: 'Elegí en el calendario' }).click()
  await expect(hoja.getByRole('grid')).toBeVisible()
  await expect.poll(calendarioEntero).toBe(true)
  await page.keyboard.press('Escape')
  await expect(hoja.getByRole('grid')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await hoja.getByRole('button', { name: 'Cargá el pago' }).click()
  await expect(riu.locator('button.pay', { hasText: '1 oct 2026' })).toBeVisible()
  await riu.locator('button.pay', { hasText: '1 oct 2026' }).click()
  await expect(hoja.getByRole('group', { name: 'Fecha', exact: true })).toContainText('01/10/2026')
  await ponerFecha(page, 'Fecha', '2026-10-05', { exact: true })
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(riu.locator('button.pay', { hasText: '5 oct 2026' })).toBeVisible()
  await expect(riu.locator('button.pay', { hasText: '1 oct 2026' })).toHaveCount(0)

  // la fecha límite del gasto, con el campo de Talón
  await page.goto(`${pagos}/gasto/nuevo`)
  await page.getByLabel('Qué es').fill('Excursión')
  await page.getByLabel('Total').fill('80')
  await ponerFecha(page, 'Fecha límite de pago (opcional)', '2027-08-05')
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(pagos)
  const excursion = page.locator('article', { hasText: 'Excursión' })
  await expect(excursion).toContainText('Vence el jue 5 de ago')
  // con el año borrado se guarda sin fecha límite, no con la última fecha completa (año 2)
  await excursion.getByRole('link', { name: 'Excursión' }).click()
  const limite = page.getByRole('group', { name: 'Fecha límite de pago (opcional)' })
  await borrarAnio(limite)
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page).toHaveURL(pagos)
  await expect(excursion).toContainText('Sin fecha límite cargada')
  await excursion.getByRole('link', { name: 'Excursión' }).click()
  await expect(limite).not.toHaveText(/\d/)

  // con pagos, la moneda del gasto es de solo lectura (Ruling 17)
  await page.goto(pagos)
  await riu.getByRole('link', { name: 'Hotel RIU' }).click()
  await expect(page.getByLabel('Qué es')).toHaveValue('Hotel RIU')
  await expect(page.getByText('Tiene pagos cargados: no se puede cambiar la moneda.')).toBeVisible()
  await expect(page.locator('select[name=moneda]')).toHaveCount(0)
})
