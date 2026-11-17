import { expect, test, type Page } from '@playwright/test'
import { entrar, mailNuevo, nuevoViaje, ponerFecha } from './ayudantes'

/** Viaje del 4 al 18 de sep con el Riu Miami Beach reservado (14 al 18), su voucher y una imagen, y un plan el mar 14.
 *  Deja el reloj el 14/9 a las 10:00 de Miami. Devuelve los pathname del viaje, del detalle y de los dos adjuntos. */
async function viajeConRiu(page: Page) {
  await entrar(page, mailNuevo())
  const viaje = new URL(await nuevoViaje(page)).pathname

  await page.goto(`${viaje}/reservas/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Riu Miami Beach')
  await page.getByLabel('Ya está reservada').check()
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByLabel('Código de reserva').fill('PRUEBA5')
  await ponerFecha(page, 'Check-in', '2027-09-14')
  await ponerFecha(page, 'Checkout', '2027-09-18')
  await ponerFecha(page, 'Hora de check-in (opcional)', '1400')
  await ponerFecha(page, 'Hora de checkout (opcional)', '1000')
  await page.getByText('Más datos (opcional)').click()
  await page.getByLabel('Dirección').fill('3101 Collins Ave')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Riu Miami Beach' })).toBeVisible()
  const reserva = new URL(page.url()).pathname

  await page.getByLabel('Subí un voucher o QR').setInputFiles('e2e/fixtures/voucher.pdf')
  await expect(page.getByRole('link', { name: 'voucher.pdf' })).toBeVisible()
  await page.getByLabel('Subí un voucher o QR').setInputFiles('e2e/fixtures/portada.png')
  await expect(page.getByRole('link', { name: 'portada.png' })).toBeVisible()
  const pdf = (await page.getByRole('link', { name: 'voucher.pdf' }).getAttribute('href'))!
  const png = (await page.getByRole('link', { name: 'portada.png' }).getAttribute('href'))!

  await page.goto(`${viaje}/dias`)
  await page.getByRole('button', { name: 'Agregá un plan el mar 14 de sep' }).click()
  await page.keyboard.type('Viaje a Miami')
  await page.keyboard.press('Enter')
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await page.keyboard.press('Escape')

  // install antes de setFixedTime: si no, Playwright lleva performance.timeOrigin a la fecha falsa y toda página parece una copia vieja (esCopia)
  await page.clock.install()
  await page.clock.setFixedTime(new Date('2027-09-14T10:00:00-04:00'))
  return { viaje, reserva, pdf, png }
}

test('Hoy, Días, el detalle y un adjunto se abren sin conexión', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  // context.route y no page.route: el pedido del archivo puede salir del service worker
  await context.route(`**${v.png}/archivo`, (r) => r.abort()) // un adjunto que no baja (Review Focus 4)
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado') // que guarde ya, sin esperar 10 minutos
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText(/^Guardado en este dispositivo: hoy a las/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Este archivo necesita conexión')).toHaveCount(1)
  await expect(page.getByText('Guardado en este dispositivo: se abre sin conexión')).toBeVisible()
  await context.unrouteAll()
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Martes 14 de septiembre')).toBeVisible()
  await expect(page.getByText('PRUEBA5').first()).toBeVisible() // va dos veces: a mano y en Esta noche
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await expect(page.getByText('El mapa necesita conexión').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ajustes' })).toBeHidden()
  await page.getByRole('navigation', { name: 'Secciones del viaje' }).getByRole('link', { name: 'Días' }).click() // navegación suave (Review Focus 3)
  await expect(page).toHaveURL(`${v.viaje}/dias`)
  await expect(page.getByText('Viaje a Miami')).toBeVisible()
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Agregá un plan/ })).toHaveCount(0)
  await page.getByText('Viaje a Miami').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto(v.reserva)
  await expect(page.getByRole('heading', { name: 'Riu Miami Beach' })).toBeVisible()
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Editá la reserva' })).toBeHidden()
  await expect(page.getByLabel('Subí un voucher o QR')).not.toBeVisible()
  await page.getByRole('link', { name: 'voucher.pdf' }).click()
  await expect(page.locator('iframe[title="voucher.pdf"]')).toBeVisible()
  expect(await page.evaluate((u) => fetch(u).then((r) => r.status), `${v.pdf}/archivo`)).toBe(200)
  await page.goto(`${v.viaje}/pagos`)
  await expect(page.getByRole('heading', { name: 'Esto necesita conexión' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Hoy' })).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Creá un viaje' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Salí de tu cuenta' })).toBeHidden()
})

test('si se corta la conexión con Hoy abierto, el aviso aparece y se va sin recargar', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText('Martes 14 de septiembre')).toBeVisible()
  await expect(page.getByText('Sin conexión.')).toHaveCount(0)
  await context.setOffline(true)
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Sin conexión.')).toHaveCount(0)
})

test('si se corta la conexión escribiendo un plan, lo escrito no se pierde', async ({ page, context }) => {
  await entrar(page, mailNuevo())
  const viaje = new URL(await nuevoViaje(page)).pathname
  await page.goto(`${viaje}/dias`)
  await page.getByRole('button', { name: 'Agregá un plan el mar 14 de sep' }).click()
  const campo = page.getByLabel('Nuevo plan, mar 14 de sep')
  await campo.fill('Viaje a Miami')
  await context.setOffline(true)
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await expect(campo).toBeHidden()
  await context.setOffline(false)
  await expect(campo).toBeVisible()
  await expect(campo).toHaveValue('Viaje a Miami')
})

test('una copia abierta sin conexión se pone al día sola cuando vuelve la red', async ({ page, context }) => {
  await entrar(page, mailNuevo())
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado')
  await page.goto('/')
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), 'talon-guardado'), { timeout: 30_000 }).not.toBeNull()
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()
  // el teléfono 30 s adelantado: lo guardado (armado antes de ahora) es una copia (esCopia), y lo que se arme desde ahora no
  await page.clock.install({ time: Date.now() + 30_000 })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Salí de tu cuenta' })).toBeHidden()
  await context.setOffline(false)
  await expect(page.getByText('Sin conexión.')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Salí de tu cuenta' })).toBeVisible()
})

test('con señal que no contesta, tocar una pestaña abre la copia en un tiempo acotado', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado')
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText(/^Guardado en este dispositivo: hoy a las/)).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()

  // lie-fi: los pedidos RSC nunca contestan (el handler no llama a nada) y lo demás no llega
  await context.route('**/*', (r) => (r.request().headers()['rsc'] === '1' ? undefined : r.abort('internetdisconnected')))
  await page.getByRole('navigation', { name: 'Secciones del viaje' }).getByRole('link', { name: 'Días' }).click()
  await expect(page).toHaveURL(`${v.viaje}/dias`, { timeout: 15_000 })
  await expect(page.getByText('Viaje a Miami')).toBeVisible({ timeout: 15_000 })
})

test('si una página no se pudo guardar, no dice que está guardado', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  await context.route(`**${v.viaje}/dias`, (r) => r.abort())
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado')
  await page.goto(`${v.viaje}/hoy`)
  // los archivos son lo último de la lista: cuando aparece esto, el guardado terminó
  await expect(page.getByText('Guardado en este dispositivo: se abre sin conexión')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Todavía no se guardó en este dispositivo.')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('talon-guardado'))).toBeNull()
})

test('un guardado incompleto no se repite en cada pestaña', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  await context.route(`**${v.viaje}/dias`, (r) => r.abort())
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado')
  let pedidos = 0
  page.on('request', (r) => { if (new URL(r.url()).pathname === '/api/guardar') pedidos++ })
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText('Guardado en este dispositivo: se abre sin conexión')).toBeVisible({ timeout: 30_000 })
  const barra = page.getByRole('navigation', { name: 'Secciones del viaje' })
  await barra.getByRole('link', { name: 'Días' }).click()
  await expect(page).toHaveURL(`${v.viaje}/dias`)
  await barra.getByRole('link', { name: 'Hoy' }).click()
  await expect(page).toHaveURL(`${v.viaje}/hoy`)
  await page.waitForTimeout(1500) // un pedido de más sale apenas cambia la ruta
  expect(pedidos).toBe(1)
})

test('Salí de tu cuenta borra lo guardado', async ({ page }) => {
  const v = await viajeConRiu(page)
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado')
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText(/^Guardado en este dispositivo: hoy a las/)).toBeVisible({ timeout: 30_000 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Salí de tu cuenta' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate(async () => (await (await caches.open('talon-viaje')).keys()).length)).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('talon-guardado'))).toBeNull()
})

test('anotar sin conexión: Gastos de hoy, Por subir y se sube al volver', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  await page.evaluate((k) => localStorage.removeItem(k), 'talon-guardado')
  await page.goto(`${v.viaje}/hoy`)
  await expect(page.getByText(/^Guardado en este dispositivo: hoy a las/)).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Los gastos que anotes se suben cuando abras Talón con señal.')).toBeVisible()
  await expect(page.getByText('Todavía no anotaron gastos hoy.')).toBeVisible()
  await page.getByRole('button', { name: 'Anotá un gasto' }).click()
  const hoja = page.getByRole('dialog')
  await hoja.getByLabel('Qué fue').fill('Top Golf')
  await hoja.getByLabel('Monto').fill('120')
  await hoja.getByRole('radio', { name: 'Salidas' }).check()
  await hoja.getByRole('button', { name: 'Anotá y seguí' }).click()
  await expect(hoja.getByRole('status')).toHaveText('Anotado: Top Golf, USD 120,00.')
  await ponerFecha(page, 'Día', '2027-09-13')
  await hoja.getByLabel('Qué fue').fill('The Cheesecake Factory')
  await hoja.getByLabel('Monto').fill('90')
  await hoja.getByRole('radio', { name: 'Comida' }).check()
  await hoja.getByRole('button', { name: 'Anotá el gasto' }).click()
  await expect(page.getByText('Se sube cuando abras Talón con señal.')).toBeVisible() // la cinta

  const verTodo = async () => {
    await expect(page.locator('.dia-gasto')).toContainText('USD 120,00')
    await expect(page.getByRole('button', { name: /Top Golf/ })).toContainText('Se sube cuando abras Talón con señal')
    await expect(page.getByRole('region', { name: 'Por subir' })).toContainText('lun 13 de sep · The Cheesecake Factory')
  }
  await verTodo()
  await page.reload()
  await verTodo()

  await page.getByRole('region', { name: 'Por subir' }).getByRole('button').click()
  await expect(hoja.getByLabel('Qué fue')).toHaveValue('The Cheesecake Factory')
  await hoja.getByRole('button', { name: 'Cancelar' }).click()
  await expect(hoja).toBeHidden()

  await context.setOffline(false)
  await expect(page.getByText('Se sube cuando abras Talón con señal')).toHaveCount(0, { timeout: 30_000 })
  await expect(page.getByRole('region', { name: 'Por subir' })).toHaveCount(0)
  await page.goto(`${v.viaje}/pagos`)
  await expect(page.getByRole('button', { name: /Top Golf/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /The Cheesecake Factory/ })).toBeVisible()

  // pasadas las 23 hs de Miami, Buenos Aires ya está en el día siguiente: el Día arranca en la fecha del teléfono
  await page.clock.setFixedTime(new Date('2027-09-14T23:30:00-04:00'))
  await page.goto(`${v.viaje}/hoy`)
  await page.getByRole('button', { name: 'Anotá un gasto' }).click()
  await expect(hoja.getByRole('group', { name: 'Día' })).toContainText(/14.*09.*2027/)
})

test('con señal floja, lo que se sube después de Anotá y seguí no cierra la hoja', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  await page.goto(`${v.viaje}/hoy`)
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()
  // los pedidos RSC nunca contestan: el service worker los corta a los 4 s y un refresh terminaría en una recarga entera
  await context.route('**/*', (r) => (r.request().headers()['rsc'] === '1' ? undefined : r.continue()))
  await page.getByRole('button', { name: 'Anotá un gasto' }).click()
  const hoja = page.getByRole('dialog')
  await hoja.getByLabel('Qué fue').fill('Top Golf')
  await hoja.getByLabel('Monto').fill('120')
  await hoja.getByRole('radio', { name: 'Salidas' }).check()
  const subida = page.waitForResponse((r) => r.url().includes('/rest/v1/gastos_viaje') && r.request().method() === 'POST')
  await hoja.getByRole('button', { name: 'Anotá y seguí' }).click()
  expect((await subida).ok()).toBe(true)
  await hoja.getByLabel('Qué fue').fill('The Cheesecake Factory')
  await expect(page.locator('.hoy-gastos li:not(.prog)', { hasText: 'Top Golf' })).toHaveCount(1) // ya se ve subido
  await page.waitForTimeout(6000) // más que el tope del service worker
  await expect(hoja.getByLabel('Qué fue')).toHaveValue('The Cheesecake Factory')
})

test('un gasto con foto va a Gastos de hoy con el ícono, y al eliminarlo el foco vuelve a Anotá un gasto', async ({ page }) => {
  const v = await viajeConRiu(page)
  await page.goto(`${v.viaje}/hoy`)
  await page.getByRole('button', { name: 'Anotá un gasto' }).click()
  const hoja = page.getByRole('dialog')
  await hoja.getByLabel('Qué fue').fill('Top Golf')
  await hoja.getByLabel('Monto').fill('120')
  await hoja.getByRole('radio', { name: 'Salidas' }).check()
  await hoja.getByLabel('Sumá la foto del ticket').setInputFiles('e2e/fixtures/portada.png')
  await hoja.getByRole('button', { name: 'Anotá el gasto' }).click()
  const subido = page.getByRole('region', { name: 'Gastos de hoy' }).locator('li:not(.prog)', { hasText: 'Top Golf' })
  await expect(subido.getByRole('img', { name: 'con foto del ticket' })).toBeVisible()
  await page.getByRole('button', { name: /Top Golf/ }).click()
  await hoja.getByRole('button', { name: 'Eliminá el gasto' }).click()
  await expect(page.getByRole('button', { name: /Top Golf/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Anotá un gasto' })).toBeFocused()
})

test('el equipaje se lee sin conexión, al día, se abre y no se puede cambiar', async ({ page, context }) => {
  const v = await viajeConRiu(page)
  const valija = `${v.viaje}/valija`
  await page.goto(valija)
  // el viaje ya guardado y el service worker atendiendo: desde acá no corre otro guardado del viaje (menos de 10 minutos)
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), 'talon-guardado'), { timeout: 30_000 }).not.toBeNull()
  await page.evaluate(() => navigator.serviceWorker.ready)
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload()

  const abrirValija = () => page.locator('details.seccion summary').filter({ has: page.getByText('Valija', { exact: true }) }).click()
  await abrirValija()
  const campo = page.getByRole('textbox', { name: 'Agregá algo para llevar en Valija' })
  await campo.fill('Lentes')
  await campo.press('Enter')
  await campo.fill('Pasaporte')
  await campo.press('Enter')
  await page.getByRole('checkbox', { name: 'Lentes' }).check()
  // la copia para usar sin señal se pone al día con cada cambio, sin esperar el próximo guardado del viaje
  const tildadosEnLaCopia = () => page.evaluate(async (u) => {
    const r = await (await caches.open('talon-viaje')).match(u, { ignoreVary: true })
    return r ? ((await r.text()).match(/checked=""/g) ?? []).length : -1
  }, valija)
  await expect.poll(tildadosEnLaCopia, { timeout: 10_000 }).toBe(1)

  await context.setOffline(true)
  await page.goto(`${v.viaje}/hoy`)
  await page.getByRole('link', { name: 'Tu equipaje' }).click()
  await expect(page).toHaveURL(valija)
  await expect(page.getByText('Sin conexión.')).toBeVisible()
  // las secciones se abren sin señal: lo cerrado ya estaba en la copia
  await abrirValija()
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toBeDisabled()
  await expect(page.getByRole('checkbox', { name: 'Pasaporte' })).not.toBeChecked()
  await expect(page.getByRole('textbox', { name: 'Texto de Pasaporte' })).toBeDisabled()
  await expect(page.getByRole('textbox', { name: 'Agregá algo para llevar en Valija' })).toBeHidden()
  await expect(page.getByRole('button', { name: /^Borrar / })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Sumar equipaje' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Cambiar el nombre de Valija' })).toHaveCount(0)
})
