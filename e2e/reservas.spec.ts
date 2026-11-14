import { expect, type Locator, type Page, test } from '@playwright/test'
import { entrar, mailNuevo, nuevoViaje, ponerFecha } from './ayudantes'

test('alta y edición de reservas', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/) // crear un viaje abre su Resumen
  const base = `${page.url()}/reservas`

  await page.goto(`${base}/nueva`)
  await page.getByRole('link', { name: 'Alojamiento' }).click()
  await page.getByLabel('Nombre').fill('Hotel RIU')
  await page.getByLabel('Ya está reservada').check()
  await page.getByLabel('Precio', { exact: true }).fill('920,23')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByLabel('Código de reserva').fill('RZ51902')
  await ponerFecha(page, 'Check-in', '2027-09-14')
  await ponerFecha(page, 'Checkout', '2027-09-18')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  await expect(page.getByText('14 al 18 de sep')).toBeVisible()
  await expect(page.locator('.code')).toHaveText('RZ51902')
  await expect(page).toHaveTitle('Hotel RIU · Orlando + Miami · Talón')

  const detalle = page.url()
  await page.locator('a.volver', { hasText: 'Reservas' }).click()
  await expect(page).toHaveURL(base)
  await page.goBack()
  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await page.getByLabel('Código de reserva').fill('NOSEGUARDA')
  await page.getByRole('link', { name: 'Cancelar' }).click()
  await expect(page).toHaveURL(detalle)
  await expect(page.locator('.code')).toHaveText('RZ51902')

  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await page.getByLabel('Código de reserva').fill('NUEVO77')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.locator('.code')).toHaveText('NUEVO77')

  await page.goto(`${base}/nueva`)
  await page.getByRole('link', { name: 'Paquete' }).click()
  await page.getByLabel('Nombre').fill('Disney')
  await page.getByRole('button', { name: 'Agregá algo incluido' }).click()
  await page.getByLabel('Tipo').selectOption('excursion')
  await page.getByLabel('Nombre').nth(1).fill('Cena show')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Disney' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Cena show' })).toBeVisible()
  await page.getByRole('link', { name: 'Cena show' }).click()
  await expect(page.getByRole('heading', { name: 'Cena show' })).toBeVisible()
  await expect(page.locator('.stub')).toHaveCount(0) // una incluida no tiene talón

  // error en la segunda fila con una vacía antes: el error cae en la fila correcta y conserva sus valores
  await page.goto(`${base}/nueva?tipo=paquete`)
  await page.getByLabel('Nombre').fill('Universal')
  await page.getByRole('button', { name: 'Agregá algo incluido' }).click()
  await page.getByRole('button', { name: 'Agregá algo incluido' }).click()
  const filas = page.locator('fieldset.panel')
  await filas.nth(1).getByLabel('Tipo').selectOption('alojamiento')
  await filas.nth(1).getByLabel('Nombre').fill('Surfside Inn')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(filas).toHaveCount(1) // la fila vacía se descarta
  await expect(filas.getByRole('alert')).toHaveText('Poné la ciudad: con ella se arma el itinerario.')
  await expect(filas.getByLabel('Nombre')).toHaveValue('Surfside Inn')
})

test('alojamiento con hora de check-in y de checkout', async ({ page }) => {
  await entrar(page, mailNuevo())
  await nuevoViaje(page)
  await page.goto(`${page.url()}/reservas/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Airbnb Sunny Isles Beach')
  await page.getByLabel('Ciudad').fill('Miami')
  await ponerFecha(page, 'Check-in', '2027-09-04')
  await ponerFecha(page, 'Checkout', '2027-09-06')
  await ponerFecha(page, 'Hora de check-in (opcional)', '1500')
  await ponerFecha(page, 'Hora de checkout (opcional)', '1100')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Airbnb Sunny Isles Beach' })).toBeVisible()
  await expect(page.getByText('Check-in el sáb 4 de sep a las 15:00')).toBeVisible()
  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await expect(page.getByRole('group', { name: 'Hora de checkout (opcional)' })).toContainText('11')
})

test('comparar opciones, reservar una y volver atrás', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/) // crear un viaje abre su Resumen
  const base = `${page.url()}/reservas`

  const detalles: Record<string, string> = {}
  for (const [nombre, precio] of [['Agencia A', '312'], ['Agencia B', '268'], ['Agencia C', '405']]) {
    await page.goto(`${base}/nueva`)
    await page.getByRole('link', { name: 'Alquiler de auto' }).click()
    await page.getByLabel('Nombre').fill(nombre)
    await page.getByLabel('Es una opción').check()
    await page.getByLabel('Grupo de opciones').fill('Auto Orlando → Miami')
    await page.getByLabel('Precio', { exact: true }).fill(precio)
    await page.getByRole('button', { name: 'Guardá la reserva' }).click()
    await expect(page.getByRole('heading', { name: nombre })).toBeVisible()
    await expect(page.locator('.tag')).toHaveText('Opción')
    detalles[nombre] = page.url()
  }

  await page.goto(base)
  await expect(page.locator('.cmp thead th')).toHaveCount(3)
  await expect(page.locator('.cmp td', { hasText: 'la más barata' })).toContainText('USD 268,00')
  await page.getByRole('button', { name: 'Reservá Agencia B' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reservá', exact: true }).click() // con precio pregunta cómo se paga

  await expect(page.getByRole('heading', { name: 'Alquiler de auto', level: 2 })).toBeVisible()
  const pase = page.getByRole('article', { name: 'Agencia B' })
  await expect(pase).toContainText('Falta')
  await expect(pase).toContainText('USD 268,00')
  await expect(page.getByText('Otras opciones de Auto Orlando → Miami')).toBeVisible()

  // abierta directo, una descartada dice su estado con palabras
  await page.goto(detalles['Agencia A'])
  await expect(page.locator('.tag')).toHaveText('Descartada')
  await expect(page.getByRole('heading', { name: 'Agencia A' })).toHaveClass(/struck/)
  await page.goto(base)

  await page.getByText('Otras opciones de Auto Orlando → Miami').click()
  await expect(page.getByRole('button', { name: 'Volver a opción' })).toHaveCount(2)
  await page.getByRole('button', { name: 'Volver a opción' }).first().click()
  await expect(page.getByRole('button', { name: 'Volver a opción' })).toHaveCount(1)
  await expect(page.locator('.cmp')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reservá', exact: true })).toBeVisible()
})

test('en el celular el formulario no scrollea de costado y una reserva nueva arranca reservada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Celu')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/) // crear un viaje abre su Resumen
  const base = `${page.url()}/reservas`

  for (const tipo of ['alojamiento', 'transporte']) {
    await page.goto(`${base}/nueva?tipo=${tipo}`)
    await expect(page.getByLabel('Ya está reservada')).toBeChecked()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
  await page.goto(`${base}/nueva?tipo=alojamiento&grupo=Hoteles`)
  await expect(page.getByLabel('Es una opción')).toBeChecked()

  await page.goto(`${base}/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Hotel Celu')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('la lista dice el medio y "Agregá otra opción" de una opción suelta arranca como opción', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Medios')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/)
  const base = `${page.url()}/reservas`

  await page.goto(`${base}/nueva?tipo=transporte`)
  await page.getByLabel('Medio').selectOption('avion')
  await page.getByLabel('Sale de', { exact: true }).fill('Buenos Aires')
  await page.getByLabel('Llega a', { exact: true }).fill('Orlando')
  await ponerFecha(page, 'Día de salida', '2027-09-04')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: /Buenos Aires/ })).toBeVisible()
  await page.goto(base)
  await expect(page.locator('article.res .mute.sm').first()).toContainText('Avión')

  await page.goto(`${base}/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Hotel Solo')
  await page.getByLabel('Es una opción').check()
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel Solo' })).toBeVisible()
  await page.goto(base)
  await page.getByRole('link', { name: 'Agregá otra opción' }).click()
  await expect(page.getByLabel('Es una opción')).toBeChecked()
})

test('vuelo de ida y vuelta', async ({ page }) => {
  await entrar(page, mailNuevo())
  await nuevoViaje(page)
  const viaje = page.url()
  await page.goto(`${viaje}/reservas/nueva?tipo=transporte`)
  await page.getByLabel('Medio').selectOption('avion')
  await page.getByLabel('Empresa').fill('Aerolineas Argentinas')
  await page.getByLabel('Código de reserva').fill('PRUEBA1')
  const ida = page.getByRole('group', { name: 'Ida', exact: true })
  const escribir = async (en: Locator, etiqueta: string, texto: string) => { // el mismo rótulo está en la ida y en la vuelta
    await en.getByRole('group', { name: etiqueta }).locator('[data-type]:not([data-type=literal])').first().click()
    await page.keyboard.type(texto)
  }
  await ida.getByLabel('Sale de', { exact: true }).fill('Buenos Aires')
  await ida.getByLabel('Llega a', { exact: true }).fill('Miami')
  await escribir(ida, 'Día de salida', '04092027')
  await escribir(ida, 'Hora de salida (opcional)', '0810')
  await escribir(ida, 'Hora de llegada (opcional)', '1540')
  await ida.getByLabel('Número de vuelo o servicio (opcional)').fill('AR1304')
  await page.getByLabel('Ida y vuelta').check()
  const vuelta = page.getByRole('group', { name: 'Vuelta', exact: true })
  await expect(vuelta.getByLabel('Sale de')).toHaveValue('Miami') // la vuelta arranca con la ida al revés
  await expect(vuelta.getByLabel('Llega a')).toHaveValue('Buenos Aires')
  await escribir(vuelta, 'Día de salida', '18092027')
  await escribir(vuelta, 'Hora de salida (opcional)', '1700')
  await vuelta.getByLabel('Número de vuelo o servicio (opcional)').fill('AR1303')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Buenos Aires ⇄ Miami' })).toBeVisible()

  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await expect(page.getByLabel('Ida y vuelta')).toBeChecked()
  await expect(page.getByRole('group', { name: 'Vuelta', exact: true }).getByLabel('Número de vuelo o servicio (opcional)')).toHaveValue('AR1303')

  await page.goto(`${viaje}/dias`)
  await expect(page.getByText('Salida a Miami')).toBeVisible()
  await expect(page.getByText('Salida a Buenos Aires')).toBeVisible()
})

/** Un viaje de Orlando + Miami y la URL base de sus reservas y de sus pagos. */
async function viajeConReservas(page: Page) {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  return { reservas: `${viaje}/reservas`, pagos: `${viaje}/pagos` }
}

test('alojamiento ya pago', async ({ page }) => {
  const { reservas, pagos } = await viajeConReservas(page)
  await page.goto(`${reservas}/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Hotel RIU')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByLabel('Precio', { exact: true }).fill('920,23')
  await page.getByLabel('Ya está pago').check()
  await expect(page.getByRole('group', { name: 'Fecha del pago' })).toBeVisible()
  await expect(page.getByLabel('Vos')).toBeChecked()
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  await page.goto(pagos)
  await expect(page.getByRole('article', { name: 'Hotel RIU' })).toContainText('Pago completo')
  await expect(page.getByRole('link', { name: 'Agregá la fecha límite' })).toHaveCount(0)
})

test('se cobra solo', async ({ page }) => {
  const { reservas, pagos } = await viajeConReservas(page)
  await page.goto(`${reservas}/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Sunny Isles Beach')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByLabel('Precio', { exact: true }).fill('594,75')
  await page.getByLabel('Se cobra solo').check()
  await ponerFecha(page, 'Fecha del cobro', '2027-08-22')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Sunny Isles Beach' })).toBeVisible()
  await page.goto(pagos)
  await expect(page.getByText('Se cobra solo el dom 22 de ago: USD 594,75')).toBeVisible()
  await expect(page.getByText(/Vence/)).toHaveCount(0)
})

test('fecha límite al crear', async ({ page }) => {
  const { reservas, pagos } = await viajeConReservas(page)
  await page.goto(`${reservas}/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Hotel RIU')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByLabel('Precio', { exact: true }).fill('920,23')
  await expect(page.getByLabel('Lo pago yo')).toBeChecked()
  await ponerFecha(page, 'Fecha límite de pago (opcional)', '2027-08-02')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  await page.goto(pagos)
  await expect(page.getByText(/Vence el lun 2 de ago/).first()).toBeVisible()
})

test('reservar una opción con precio pregunta cómo se paga', async ({ page }) => {
  const { reservas, pagos } = await viajeConReservas(page)
  for (const [nombre, precio] of [['Excursión con precio', '100'], ['Excursión sin precio', '']]) {
    await page.goto(`${reservas}/nueva?tipo=excursion&estado=opcion`)
    await page.getByLabel('Nombre').fill(nombre)
    if (precio) await page.getByLabel('Precio', { exact: true }).fill(precio)
    else await page.getByLabel('Todavía no tiene precio').check()
    await page.getByRole('button', { name: 'Guardá la reserva' }).click()
    await expect(page.getByRole('heading', { name: nombre })).toBeVisible()
  }
  await page.goto(reservas)
  await page.getByRole('region', { name: 'Excursión sin precio' }).getByRole('button', { name: 'Reservá' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('article', { name: 'Excursión sin precio' })).toContainText('Todavía sin precio')

  await page.getByRole('region', { name: 'Excursión con precio' }).getByRole('button', { name: 'Reservá' }).click()
  const hoja = page.getByRole('dialog', { name: 'Reservá Excursión con precio' })
  await expect(hoja).toBeVisible()
  await expect(hoja.getByText('Cuesta USD 100,00.')).toBeVisible()
  await expect(hoja.getByLabel('Lo pago yo')).toBeFocused()
  await hoja.getByLabel('Ya está pago').check()
  await hoja.getByRole('button', { name: 'Reservá', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto(pagos)
  await expect(page.getByRole('article', { name: 'Excursión con precio' })).toContainText('Pago completo')
})

test('todavía no tiene precio', async ({ page }) => {
  const { reservas } = await viajeConReservas(page)
  await page.goto(`${reservas}/nueva?tipo=excursion`)
  await page.getByLabel('Nombre').fill('Express Pass')
  await page.getByLabel('Todavía no tiene precio').check()
  await expect(page.getByLabel('Precio', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Cómo se paga')).toHaveCount(0)
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Express Pass' })).toBeVisible()
  await page.goto(reservas)
  await expect(page.getByRole('article', { name: 'Express Pass' })).toContainText('Todavía sin precio')
  await page.getByRole('link', { name: 'Express Pass' }).click()
  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await page.getByLabel('Todavía no tiene precio').uncheck()
  await page.getByLabel('Precio', { exact: true }).fill('50')
  await expect(page.getByText('Cómo se paga')).toBeVisible()
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.getByText('Falta')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Agregá la fecha límite' })).toBeVisible() // un solo enlace al gasto
  await expect(page.getByRole('link', { name: 'Editá el gasto' })).toHaveCount(0)
})

test('una descartada no pregunta cómo se paga y una opción con gasto reserva sin hoja', async ({ page }) => {
  const { reservas } = await viajeConReservas(page)
  await page.goto(`${reservas}/nueva?tipo=excursion&estado=opcion`)
  await page.getByLabel('Nombre').fill('Tour')
  await page.getByLabel('Precio', { exact: true }).fill('100')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await page.getByRole('button', { name: 'Descartá' }).click()
  await expect(page.locator('.tag')).toHaveText('Descartada')
  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await expect(page.getByLabel('Precio', { exact: true })).toHaveValue('100')
  await expect(page.getByText('Cómo se paga')).toHaveCount(0)

  await page.goto(`${reservas}/nueva?tipo=excursion`)
  await page.getByLabel('Nombre').fill('Visita')
  await page.getByLabel('Precio', { exact: true }).fill('80')
  await page.getByLabel('Ya está pago').check()
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Visita' })).toBeVisible()
  await page.getByRole('button', { name: 'Pasala a opción' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Pasala a opción' }).click()
  await expect(page.locator('.tag')).toHaveText('Opción')
  await page.getByRole('button', { name: 'Reservá', exact: true }).click()
  await expect(page.locator('.tag')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
