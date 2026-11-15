import { expect, test, type Page } from '@playwright/test'
import { borrarAnio, entrar, mailNuevo, nuevoViaje, ponerFecha } from './ayudantes'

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
  await page.getByLabel('Precio', { exact: true }).fill('920,23')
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
  await expect(riu.getByText('de USD 920,23')).toHaveCount(0) // sin pagos, el talón no repite el total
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

  // editar el de 300 a 400 (queda entre los anteriores, pero en la compu se ven todos los pagos)
  await expect(riu.locator('button.pay')).toHaveCount(2)
  await expect(riu.getByRole('button', { name: 'Ver el pago anterior' })).toBeHidden()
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
  await expect(excursion).toContainText('Agregá la fecha límite')
  await excursion.getByRole('link', { name: 'Excursión' }).click()
  await expect(limite).not.toHaveText(/\d/)

  // con pagos, la moneda del gasto es de solo lectura (Ruling 17)
  await page.goto(pagos)
  await riu.getByRole('link', { name: 'Hotel RIU' }).click()
  await expect(page.getByLabel('Qué es')).toHaveValue('Hotel RIU')
  await expect(page.getByText('Tiene pagos cargados: no se puede cambiar la moneda.')).toBeVisible()
  await expect(page.locator('select[name=moneda]')).toHaveCount(0)
})

/** Un viaje con un gasto sin reserva; devuelve la URL de Pagos. */
async function viajeConGasto(page: Page, concepto: string, total: string): Promise<string> {
  await entrar(page, mailNuevo())
  const pagos = `${await nuevoViaje(page)}/pagos`
  await page.goto(`${pagos}/gasto/nuevo`)
  await page.getByLabel('Qué es').fill(concepto)
  await page.getByLabel('Total').fill(total)
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(pagos)
  return pagos
}

test('un extra con concepto suma al total', async ({ page }) => {
  await viajeConGasto(page, 'Vuelos', '3.200')
  const compra = page.locator('article', { hasText: 'Vuelos' })
  const hoja = page.getByRole('dialog')
  await compra.getByRole('button', { name: 'Cargá un pago' }).click()
  await hoja.getByLabel('Monto').fill('100')
  await hoja.getByLabel('Qué pagás (opcional)').fill('Equipaje')
  await hoja.getByLabel('Moneda').selectOption('ARS')
  await expect(hoja.getByLabel('Es un extra')).toHaveCount(0) // un extra va en la moneda de la compra
  await hoja.getByLabel('Moneda').selectOption('USD')
  await hoja.getByLabel('Es un extra').check()
  await expect(hoja.getByText('Suma USD 100,00 al total: la compra pasa a USD 3.300,00.')).toBeVisible()
  await hoja.getByRole('button', { name: 'Cargá el pago' }).click()
  await expect(compra).toContainText('USD 3.200,00 + Equipaje USD 100,00')
  await expect(compra.locator('button.pay')).toContainText('USD 100,00 · Equipaje (extra)')
  await expect(compra.locator('.stub')).toContainText('USD 3.200,00') // falta: 3.300 - 100
  await expect(page.getByRole('region', { name: 'Total en USD' })).toContainText('USD 3.300,00')
})

test('un cobro programado no cuenta hasta su fecha', async ({ page }) => {
  await viajeConGasto(page, 'Sunny Isles Beach', '594,75')
  const compra = page.locator('article', { hasText: 'Sunny Isles Beach' })
  const hoja = page.getByRole('dialog')
  await compra.getByRole('button', { name: 'Cargá un pago' }).click()
  await hoja.getByLabel('Monto').fill('594,75')
  await expect(hoja.getByLabel('Se cobra solo en esa fecha')).toHaveCount(0) // la fecha es hoy
  await ponerFecha(page, 'Fecha', '2027-08-22', { exact: true })
  await hoja.getByLabel('Se cobra solo en esa fecha').check()
  await expect(hoja.getByText('Queda programado: cuenta como pagado el dom 22 de ago.')).toBeVisible()
  await hoja.getByRole('button', { name: 'Cargá el pago' }).click()
  await expect(compra.getByText('Se cobra solo el dom 22 de ago: USD 594,75')).toBeVisible()
  await expect(compra.locator('.stub')).toContainText('USD 594,75') // sigue faltando
  await expect(page.getByText('Próximo cobro automático: Sunny Isles Beach, USD 594,75 el dom 22 de ago.')).toBeVisible()
  // el servidor decide qué es "hoy": para que llegue su fecha se la adelanta al pasado
  await compra.locator('li.prog button.pay').click()
  await ponerFecha(page, 'Fecha', '2026-11-01', { exact: true })
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(compra.getByText('Se cobró solo el 1 de nov')).toBeVisible()
  await expect(compra.getByText(/Se cobra solo el/)).toHaveCount(0)
  await expect(compra.locator('.stub')).not.toContainText('Falta')
})

test('en el celu se ve el último pago y Ver los anteriores; en la compu, todos', async ({ page }) => {
  await viajeConGasto(page, 'Parques', '500')
  await page.setViewportSize({ width: 390, height: 844 })
  const compra = page.locator('article', { hasText: 'Parques' })
  const hoja = page.getByRole('dialog')
  for (const monto of ['10', '20', '30']) {
    await compra.getByRole('button', { name: 'Cargá un pago' }).click()
    await hoja.getByLabel('Monto').fill(monto)
    await hoja.getByRole('button', { name: 'Cargá el pago' }).click()
    await expect(hoja).toHaveCount(0)
  }
  const pagos = compra.locator('button.pay:visible')
  await expect(pagos).toHaveCount(1)
  await expect(pagos).toContainText('USD 30,00')
  const ver = compra.getByRole('button', { name: 'Ver los 2 pagos anteriores' })
  await expect(ver).toHaveAttribute('aria-expanded', 'false')
  await ver.click()
  await expect(compra.getByRole('button', { name: 'Ocultá los pagos anteriores' })).toHaveAttribute('aria-expanded', 'true')
  await expect(pagos).toHaveCount(3)
  await expect(pagos.nth(1)).toContainText('USD 20,00')
  await expect(pagos.nth(2)).toContainText('USD 10,00')
  await page.reload()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(pagos).toHaveCount(3)
  await expect(compra.getByRole('button', { name: 'Ver los 2 pagos anteriores' })).toBeHidden()
})

test('la nota de totales separa las reservas sin precio y la fecha límite es un enlace', async ({ page }) => {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  await page.goto(`${viaje}/reservas/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Hotel RIU')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByLabel('Precio', { exact: true }).fill('920,23')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  await page.goto(`${viaje}/reservas/nueva?tipo=excursion`)
  await page.getByLabel('Nombre').fill('Express Pass')
  await page.getByLabel('Todavía no tiene precio').check()
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Express Pass' })).toBeVisible()
  await page.goto(`${viaje}/pagos`)
  await expect(page.getByText('No incluye la reserva que todavía no tiene precio.')).toBeVisible()
  await page.goto(viaje)
  await expect(page.getByText('No incluye la reserva que todavía no tiene precio.')).toBeVisible()
  await page.goto(`${viaje}/pagos`)
  await page.getByRole('link', { name: 'Agregá la fecha límite' }).click()
  await expect(page).toHaveURL(/\/pagos\/gasto\/[0-9a-f-]{36}$/)
})

test('anotar, editar y borrar un gasto del viaje', async ({ page }) => {
  await viajeConGasto(page, 'Vuelos', '3.200')
  const falta = page.getByRole('region', { name: 'Total en USD' })
  await expect(falta).toContainText('USD 3.200,00')
  await expect(page.getByText('Todavía no anotaron gastos del viaje.')).toBeVisible()

  const hoja = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Anotá un gasto del día' }).click()
  await hoja.getByLabel('Qué fue').fill('Top Golf')
  await hoja.getByLabel('Monto').fill('120')
  await ponerFecha(page, 'Día', '2027-09-11')
  await hoja.getByRole('radio', { name: 'Salidas' }).check()
  await hoja.getByRole('button', { name: 'Anotá el gasto' }).click()
  await expect(page.getByText('Gasto anotado: Top Golf, USD 120,00.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Anotá un gasto del día' })).toBeFocused() // el botón del hueco ya no está
  const fila = page.getByRole('button', { name: /Top Golf · USD 120,00 · Vos/ })
  await expect(fila).toBeVisible()
  await expect(page.getByText('Gastaron USD 120,00 en el viaje')).toBeVisible()
  await expect(page.getByText('Salidas USD 120,00')).toBeVisible()
  await expect(falta).toContainText('USD 3.200,00') // no cambia lo que falta pagar

  await fila.click()
  await hoja.getByLabel('Monto').fill('150')
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.getByText('Gastaron USD 150,00 en el viaje')).toBeVisible()

  await page.getByRole('button', { name: /Top Golf/ }).click()
  await hoja.getByRole('button', { name: 'Borrá el gasto' }).click()
  await expect(page.getByText('Todavía no anotaron gastos del viaje.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Anotá un gasto del día' })).toBeFocused()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByText('Gastaron USD 150,00 en el viaje')).toBeVisible()
  await expect(falta).toContainText('USD 3.200,00')
})
