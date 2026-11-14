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

/** Corta el próximo POST de una Server Action y después deja pasar todo. Con `llega`, el pedido llega
 *  al servidor (el plan se guarda) y lo que se pierde es la respuesta. */
async function cortarProxima(page: Page, llega = false) {
  const cortar = async (route: Route) => {
    if (route.request().method() !== 'POST' || !route.request().headers()['next-action']) return route.continue()
    if (llega) await route.fetch()
    await route.abort()
    await page.unroute('**/*', cortar)
  }
  await page.route('**/*', cortar)
}

/** Carga un plan con la carga rápida de ese día ('vie 10 de sep') y cierra el campo. */
async function agregarPlan(page: Page, dia: string, texto: string) {
  await page.getByRole('button', { name: `Agregá un plan el ${dia}` }).click()
  await page.keyboard.type(texto)
  await page.keyboard.press('Enter')
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await page.keyboard.press('Escape')
}

test('carga rápida: tres renglones seguidos quedan guardados una sola vez', async ({ page }) => {
  await viajeNuevo(page, true)
  await expect(page).toHaveTitle('Días · Orlando + Miami · Talón')
  const d14 = page.locator('#d-2027-09-14')
  await expect(d14).toContainText('15:00')
  await expect(d14).toContainText('Check-in Hotel RIU')
  await expect(d14).toContainText('Miami')
  // el nombre de la fila es todo lo que se ve, con el aviso oculto de que sale de una reserva
  await expect(d14.getByRole('row', { name: '15:00 Check-in Hotel RIU (de una reserva)', exact: true })).toBeVisible()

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
  await expect(filas.and(page.getByRole('row', { name: '09:30 Desayuno', exact: true }))).toHaveCount(1)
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

  // salir con texto deja el campo abierto con ese texto; salir con el campo vacío lo cierra
  await page.getByRole('button', { name: 'Agregá un plan el vie 17 de sep' }).click()
  const campo17 = page.getByRole('textbox', { name: 'Nuevo plan, vie 17 de sep' })
  await page.keyboard.type('Museo')
  await page.keyboard.press('Tab')
  await expect(campo17).not.toBeFocused()
  await expect(campo17).toHaveValue('Museo')
  await campo17.fill('')
  await page.keyboard.press('Tab')
  await expect(campo17).toHaveCount(0)
  await expect(page.locator('#d-2027-09-17')).toContainText('Día libre')

  // un evento lleva a su reserva
  await d14.getByRole('row', { name: /Check-in Hotel RIU/ }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
})

test('si falla el guardado, el renglón queda con Reintentá', async ({ page }) => {
  await viajeNuevo(page)
  await cortarProxima(page)
  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.keyboard.type('Cena')
  await page.keyboard.press('Enter')
  const dia = page.getByRole('grid', { name: 'sáb 4 de sep' })
  await expect(dia.getByRole('row', { name: 'No se guardó: Cena', exact: true })).toBeVisible()
  await dia.getByRole('button', { name: 'Reintentá' }).click()
  // el botón desaparece: el foco queda en la fila, que pasa a pendiente y después a guardada
  const cena = dia.getByRole('row', { name: 'Cena', exact: true })
  await expect(cena).toBeFocused()
  await expect(dia.getByRole('row')).toHaveText(['Cena'])
  await expect(dia.locator('[aria-busy]')).toHaveCount(0)
  await expect(cena).toBeFocused()

  // Sacalo quita el renglón que no se guardó y el foco va al pie del día
  await cortarProxima(page)
  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.keyboard.type('Playa')
  await page.keyboard.press('Enter')
  await expect(dia.getByRole('row', { name: 'No se guardó: Playa', exact: true })).toBeVisible()
  await dia.getByRole('button', { name: 'Sacalo' }).click()
  await expect(dia.getByRole('row')).toHaveText(['Cena'])
  await expect(page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' })).toBeFocused()

  await page.reload()
  await expect(dia.getByRole('row')).toHaveText(['Cena'])
})

test('si se guardó pero no volvió la respuesta, Reintentá no lo duplica', async ({ page }) => {
  await viajeNuevo(page)
  await cortarProxima(page, true)
  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.keyboard.type('Museo')
  await page.keyboard.press('Enter')
  const dia = page.getByRole('grid', { name: 'sáb 4 de sep' })
  await expect(dia.getByRole('row', { name: 'No se guardó: Museo', exact: true })).toBeVisible()

  // el primer intento sí llegó: otra pestaña ya lo ve guardado
  const otra = await page.context().newPage()
  await otra.goto(page.url())
  await expect(otra.getByRole('grid', { name: 'sáb 4 de sep' }).getByRole('row')).toHaveText(['Museo'])
  await otra.close()

  // Reintentá manda el mismo id: el 23505 cuenta como guardado
  await dia.getByRole('button', { name: 'Reintentá' }).click()
  await expect(dia.getByRole('row')).toHaveText(['Museo'])
  await expect(dia.locator('[aria-busy]')).toHaveCount(0)
  await page.reload()
  await expect(dia.getByRole('row')).toHaveText(['Museo'])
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

test('la hoja edita, vincula, mueve y borra con deshacer', async ({ page }) => {
  const viaje = await viajeNuevo(page)
  await page.goto(`${viaje}/reservas/nueva`)
  await page.getByRole('link', { name: 'Entradas a parque' }).click()
  await page.getByLabel('Nombre').fill('Disney')
  await page.getByLabel('Ya está reservada').check()
  await ponerFecha(page, 'Desde', '2027-09-06')
  await ponerFecha(page, 'Hasta', '2027-09-10')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Disney' })).toBeVisible()
  await page.goto(`${viaje}/dias`)
  for (const [dia, texto] of [['mar 7', 'Magic Kingdom'], ['jue 9', 'Hollywood Studios']]) {
    await page.getByRole('button', { name: `Agregá un plan el ${dia} de sep` }).click()
    await page.keyboard.type(texto)
    await page.keyboard.press('Enter')
    await expect(page.locator('[aria-busy]')).toHaveCount(0)
    await page.keyboard.press('Escape')
  }
  const d7 = page.locator('#d-2027-09-07')
  const d9 = page.locator('#d-2027-09-09')

  await d7.getByRole('row', { name: 'Magic Kingdom', exact: true }).click()
  const hoja = page.getByRole('dialog', { name: 'Editá el plan' })
  await expect(hoja).toBeVisible()
  await hoja.getByLabel('De qué reserva es (opcional)').selectOption({ label: 'Disney (Entradas a parque)' })
  await hoja.getByRole('group', { name: 'Hora (opcional)' }).getByRole('spinbutton').first().click()
  await page.keyboard.type('0900')
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(hoja).toBeHidden()
  await expect(page.getByRole('status')).toHaveText('Plan guardado: Magic Kingdom.')
  await expect(d7.getByRole('row', { name: '09:00 Magic Kingdom · entrada Disney', exact: true })).toBeVisible()
  await expect(d7.getByRole('row', { name: '09:00 Magic Kingdom · entrada Disney', exact: true })).toBeFocused()

  await d9.getByRole('row', { name: 'Hollywood Studios', exact: true }).click()
  await hoja.getByLabel('De qué reserva es (opcional)').selectOption({ label: 'Disney (Entradas a parque)' })
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(d7.getByRole('row', { name: '09:00 Magic Kingdom · entrada Disney, día 1', exact: true })).toBeVisible()
  await expect(d9.getByRole('row', { name: 'Hollywood Studios · entrada Disney, día 2', exact: true })).toBeVisible()

  // mover al 8: el día elegido cambia
  await d9.getByRole('row', { name: /Hollywood Studios/ }).click()
  await ponerFecha(page, 'Día', '2027-09-08')
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  const d8 = page.locator('#d-2027-09-08')
  const fila = d8.getByRole('row', { name: 'Hollywood Studios · entrada Disney, día 2', exact: true })
  await expect(fila).toBeVisible()
  await expect(fila).toBeFocused()

  // borrar y deshacer
  await fila.click()
  await hoja.getByRole('button', { name: 'Borrá el plan' }).click()
  await expect(page.getByRole('status')).toHaveText('Plan borrado: Hollywood Studios.Deshacer')
  await expect(d8.getByRole('row', { name: /Hollywood/ })).toHaveCount(0)
  await expect(d8.getByRole('button', { name: 'Agregá un plan el mié 8 de sep' })).toBeFocused()
  await page.getByRole('status').getByRole('button', { name: 'Deshacer' }).click()
  await expect(d8.getByRole('row', { name: 'Hollywood Studios · entrada Disney, día 2', exact: true })).toBeVisible()

  // Escape cierra sin guardar y el foco vuelve a la fila
  await d8.getByRole('row', { name: /Hollywood/ }).click()
  await hoja.getByLabel('Lugar (opcional)').fill('no se guarda')
  await page.keyboard.press('Escape')
  await expect(hoja).toBeHidden()
  await expect(d8.getByRole('row', { name: 'Hollywood Studios · entrada Disney, día 2', exact: true })).toBeFocused()
})

test('planes fuera de las fechas', async ({ page }) => {
  const viaje = await viajeNuevo(page)
  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.keyboard.type('Vuelo de vuelta')
  await page.keyboard.press('Enter')
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  // el plan va al 18 desde la hoja
  await page.getByRole('row', { name: 'Vuelo de vuelta', exact: true }).click()
  await ponerFecha(page, 'Día', '2027-09-18')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.locator('#d-2027-09-18')).toContainText('Vuelo de vuelta')

  await page.goto(`${viaje}/editar`)
  await ponerFecha(page, 'Hasta', '2027-09-16')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page).not.toHaveURL(/\/editar/) // esperar a que se guarde antes de salir
  await page.goto(`${viaje}/dias`)
  await expect(page.getByRole('heading', { name: 'Fuera de las fechas del viaje' })).toBeVisible()
  const fuera = page.locator('#d-2027-09-18')
  await expect(fuera).toContainText('Vuelo de vuelta')

  await fuera.getByRole('row', { name: 'Vuelo de vuelta', exact: true }).click()
  await ponerFecha(page, 'Día', '2027-09-16')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.getByRole('heading', { name: 'Fuera de las fechas del viaje' })).toHaveCount(0)
  await expect(page.locator('#d-2027-09-16')).toContainText('Vuelo de vuelta')

  // borrar desde "Fuera de las fechas" (no hay "Agregá un plan"): el foco no cae en <body>
  await page.locator('#d-2027-09-16').getByRole('row', { name: 'Vuelo de vuelta', exact: true }).click()
  await ponerFecha(page, 'Día', '2027-09-18')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await fuera.getByRole('row', { name: 'Vuelo de vuelta', exact: true }).click()
  await page.getByRole('button', { name: 'Borrá el plan' }).click()
  await expect(page.getByRole('heading', { name: 'Fuera de las fechas del viaje' })).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeFocused()
})

test('si falla Deshacer se avisa, y el select pone primero las reservas del día', async ({ page }) => {
  const viaje = await viajeNuevo(page)
  for (const [nombre, desde, hasta] of [['Epcot', '2027-09-01', '2027-09-02'], ['Disney', '2027-09-06', '2027-09-10']]) {
    await page.goto(`${viaje}/reservas/nueva`)
    await page.getByRole('link', { name: 'Entradas a parque' }).click()
    await page.getByLabel('Nombre').fill(nombre)
    await page.getByLabel('Ya está reservada').check()
    await ponerFecha(page, 'Desde', desde)
    await ponerFecha(page, 'Hasta', hasta)
    await page.getByRole('button', { name: 'Guardá la reserva' }).click()
    await expect(page.getByRole('heading', { name: nombre })).toBeVisible()
  }
  await page.goto(`${viaje}/dias`)
  await page.getByRole('button', { name: 'Agregá un plan el mar 7 de sep' }).click()
  await page.keyboard.type('Parque')
  await page.keyboard.press('Enter')
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await page.getByRole('row', { name: 'Parque', exact: true }).click()
  const hoja = page.getByRole('dialog', { name: 'Editá el plan' })
  // el 7 lo cubre Disney: va primero aunque Epcot empiece antes
  await expect(hoja.getByLabel('De qué reserva es (opcional)').locator('option')).toHaveText(['Ninguna', 'Disney (Entradas a parque)', 'Epcot (Entradas a parque)'])

  await hoja.getByRole('button', { name: 'Borrá el plan' }).click()
  await expect(page.getByRole('status')).toContainText('Plan borrado: Parque.')
  await cortarProxima(page)
  await page.getByRole('status').getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('status')).toContainText('No pudimos deshacerlo. Probá de nuevo.')
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true)
})

test('borrar un solo segmento de la hora deja el plan sin hora', async ({ page }) => {
  await viajeNuevo(page)
  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.keyboard.type('9:00 Desayuno')
  await page.keyboard.press('Enter')
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await page.getByRole('row', { name: '09:00 Desayuno', exact: true }).click()
  const hoja = page.getByRole('dialog', { name: 'Editá el plan' })
  await hoja.getByRole('group', { name: 'Hora (opcional)' }).getByRole('spinbutton').first().click()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await hoja.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(hoja).toBeHidden()
  await expect(page.getByRole('row', { name: 'Desayuno', exact: true })).toBeVisible()
})

test('arrastrar con el mouse', async ({ page }) => {
  await viajeNuevo(page)
  await agregarPlan(page, 'vie 10 de sep', 'Shopping')
  await agregarPlan(page, 'sáb 11 de sep', 'Outlet')
  await agregarPlan(page, 'sáb 11 de sep', 'Cena')
  const d10 = page.locator('#d-2027-09-10')
  const d11 = page.locator('#d-2027-09-11')
  const shopping = (dia: typeof d10) => dia.getByRole('row', { name: 'Shopping', exact: true })
  const abajo = { x: 20, y: 38 } // mitad de abajo de la fila de 44px: cae después de ella

  // al otro día, entre Outlet y Cena
  await shopping(d10).dragTo(d11.getByRole('row', { name: 'Outlet', exact: true }), { targetPosition: abajo })
  await expect(d11.getByRole('row')).toHaveText(['Outlet', 'Shopping', 'Cena'])
  await expect(d10.getByRole('row', { name: 'Shopping' })).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('Plan movido al sáb 11 de sep.Deshacer')
  await expect(page.getByRole('dialog', { name: 'Editá el plan' })).toBeHidden() // arrastrar no abre la hoja
  await expect(shopping(d11)).toBeFocused()

  await page.getByRole('status').getByRole('button', { name: 'Deshacer' }).click()
  await expect(shopping(d10)).toBeVisible()
  await expect(d11.getByRole('row')).toHaveText(['Outlet', 'Cena'])
  await expect(shopping(d10)).toBeFocused()

  // si no se guarda, vuelve a su lugar y se avisa
  await cortarProxima(page)
  await shopping(d10).dragTo(d11.getByRole('grid'))
  await expect(page.getByRole('status')).toHaveText('No pudimos mover el plan. Probá de nuevo.')
  await expect(shopping(d10)).toBeVisible()
  await expect(d11.getByRole('row')).toHaveText(['Outlet', 'Cena'])
  await expect(shopping(d10)).toBeFocused()

  // dentro del día se reordena, sin aviso de día
  await d11.getByRole('row', { name: 'Cena', exact: true }).dragTo(d11.getByRole('row', { name: 'Outlet', exact: true }), { targetPosition: { x: 20, y: 6 } })
  await expect(d11.getByRole('row')).toHaveText(['Cena', 'Outlet'])
  await page.reload()
  await expect(d11.getByRole('row')).toHaveText(['Cena', 'Outlet'])
  await expect(d10.getByRole('row')).toHaveText(['Shopping'])

  // si el reordenamiento no se guarda, el plan vuelve y el foco sigue en él
  await cortarProxima(page)
  await d11.getByRole('row', { name: 'Outlet', exact: true }).dragTo(d11.getByRole('row', { name: 'Cena', exact: true }), { targetPosition: { x: 20, y: 6 } })
  await expect(page.getByRole('status')).toHaveText('No pudimos mover el plan. Probá de nuevo.')
  await expect(d11.getByRole('row')).toHaveText(['Cena', 'Outlet'])
  await expect(d11.getByRole('row', { name: 'Outlet', exact: true })).toBeFocused()
})

test('un plan con hora cambia de día, pero en su día lo ordena la hora', async ({ page }) => {
  await viajeNuevo(page)
  await agregarPlan(page, 'vie 10 de sep', '10:00 Shopping')
  await agregarPlan(page, 'vie 10 de sep', 'Cena')
  const d10 = page.locator('#d-2027-09-10')
  const d11 = page.locator('#d-2027-09-11')
  const acciones: string[] = []
  page.on('request', (r) => { if (r.method() === 'POST' && r.headers()['next-action']) acciones.push(r.url()) })

  await d10.getByRole('row', { name: '10:00 Shopping', exact: true }).dragTo(d10.getByRole('row', { name: 'Cena', exact: true }), { targetPosition: { x: 20, y: 38 } })
  await expect(d10.getByRole('row')).toHaveText(['10:00 Shopping', 'Cena'])
  await expect(page.getByRole('status')).toHaveCount(0)

  await d10.getByRole('row', { name: '10:00 Shopping', exact: true }).dragTo(d11.getByRole('grid'))
  await expect(page.getByRole('status')).toHaveText('Plan movido al sáb 11 de sep.Deshacer')
  await expect(d11.getByRole('row')).toHaveText(['10:00 Shopping'])
  expect(acciones).toHaveLength(1) // soltarlo en su propio día no llamó al servidor
})

test('un plan fuera de las fechas se arrastra a un día del viaje', async ({ page }) => {
  const viaje = await viajeNuevo(page)
  await agregarPlan(page, 'sáb 18 de sep', 'Vuelo de vuelta')
  await page.goto(`${viaje}/editar`)
  await ponerFecha(page, 'Hasta', '2027-09-16')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page).not.toHaveURL(/\/editar/)
  await page.goto(`${viaje}/dias`)
  const seccion = page.getByRole('heading', { name: 'Fuera de las fechas del viaje' })
  const vuelo = (fecha: string) => page.locator(`#d-${fecha}`).getByRole('row', { name: 'Vuelo de vuelta', exact: true })

  await vuelo('2027-09-18').dragTo(page.locator('#d-2027-09-16').getByRole('grid'))
  await expect(seccion).toHaveCount(0)
  await expect(vuelo('2027-09-16')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Plan movido al jue 16 de sep.Deshacer')

  await page.getByRole('status').getByRole('button', { name: 'Deshacer' }).click()
  await expect(seccion).toBeVisible()
  await expect(vuelo('2027-09-18')).toBeFocused()
})

test('si Deshacer ya no encuentra el plan, se avisa y el foco no se pierde', async ({ page, context }) => {
  const viaje = await viajeNuevo(page)
  await agregarPlan(page, 'vie 10 de sep', 'Shopping')
  await page.locator('#d-2027-09-10').getByRole('row', { name: 'Shopping', exact: true }).dragTo(page.locator('#d-2027-09-11').getByRole('grid'))
  await expect(page.getByRole('status')).toHaveText('Plan movido al sáb 11 de sep.Deshacer')
  await page.getByRole('status').hover() // que el aviso no se vaya mientras tanto

  // mientras tanto, desde otra pestaña lo borran
  const otra = await context.newPage()
  await otra.goto(`${viaje}/dias`)
  const hoja = otra.getByRole('dialog', { name: 'Editá el plan' })
  await expect(async () => { // un click antes de que la página hidrate no abre nada
    await otra.getByRole('row', { name: 'Shopping', exact: true }).click({ timeout: 1000 })
    await expect(hoja).toBeVisible({ timeout: 1000 })
  }).toPass()
  await hoja.getByRole('button', { name: 'Borrá el plan' }).click()
  await expect(otra.getByRole('status')).toContainText('Plan borrado: Shopping.')

  await page.getByRole('status').getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('status')).toHaveText('No pudimos mover el plan. Probá de nuevo.')
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true)
})

test('arrastrar con el teclado', async ({ page }) => {
  await viajeNuevo(page)
  await agregarPlan(page, 'vie 10 de sep', 'Shopping')
  const agarre = page.getByRole('button', { name: 'Mové Shopping' })
  await agarre.focus()
  await page.keyboard.press('Enter')
  // la guía de React Aria: el arrastre arranca en la lista del plan (el foco pasa a dónde cae), Tab va a la
  // siguiente lista que lo acepta y Enter lo suelta
  await expect(agarre).not.toBeFocused()
  await expect(page.locator('#d-2027-09-10 :focus')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(page.locator('#d-2027-09-11 :focus')).toHaveCount(1)
  await page.keyboard.press('Enter')
  const fila = page.locator('#d-2027-09-11').getByRole('row', { name: 'Shopping', exact: true })
  await expect(fila).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Plan movido al sáb 11 de sep.Deshacer')

  await page.reload()
  await expect(fila).toBeVisible()
  await expect(page.locator('#d-2027-09-10').getByRole('row', { name: 'Shopping' })).toHaveCount(0)
})

test('un evento no se mueve', async ({ page }) => {
  await viajeNuevo(page, true)
  const checkin = page.locator('#d-2027-09-14').getByRole('row', { name: /Check-in Hotel RIU/ })
  await checkin.dragTo(page.getByRole('grid', { name: 'mié 15 de sep' }))
  await expect(page.locator('#d-2027-09-15')).toContainText('Día libre')
  await expect(checkin).toBeVisible()
  await expect(page).toHaveURL(/\/dias$/)
  await expect(page.getByRole('button', { name: /^Mové/ })).toHaveCount(0) // los eventos no tienen agarre
})

test.describe('en el celu', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('en el celu tocar un plan abre la hoja', async ({ page }) => {
    await viajeNuevo(page)
    await agregarPlan(page, 'sáb 4 de sep', 'Museo')
    const fila = page.getByRole('row', { name: 'Museo', exact: true })
    // el arrastre táctil es con pulsación larga: la fila deja scrollear
    expect(await fila.evaluate((e) => getComputedStyle(e).touchAction)).not.toBe('none')
    await fila.tap()
    await expect(page.getByRole('dialog', { name: 'Editá el plan' })).toBeVisible()
  })
})
