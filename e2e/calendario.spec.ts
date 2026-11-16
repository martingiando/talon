import { expect, test, type Page } from '@playwright/test'
import { borrarAnio, entrar, mailNuevo, nuevoViaje, ponerFecha } from './ayudantes'

test('el rango del viaje se elige en el calendario y las fechas sobreviven a los errores', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.goto('/viajes/nuevo')
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  const desde = page.getByRole('group', { name: 'Desde' })
  const hasta = page.getByRole('group', { name: 'Hasta' })
  const rango = page.locator('fieldset', { has: desde })
  const calendario = page.getByRole('button', { name: 'Elegí en el calendario Desde y Hasta', exact: true })
  const mes = page.getByRole('dialog').getByRole('heading')
  const crear = page.getByRole('button', { name: 'Creá el viaje' })

  // sin fechas, cada "Poné la fecha." queda atado a su extremo y se distingue del otro
  await crear.click()
  await expect(rango.getByRole('alert')).toHaveText(['Desde: Poné la fecha.', 'Hasta: Poné la fecha.'])
  await expect(desde).toHaveAccessibleDescription('Poné la fecha.')
  await expect(hasta).toHaveAccessibleDescription('Poné la fecha.')

  // un viaje nuevo abre el calendario en el mes de hoy (el de la compu, igual que el navegador)
  await calendario.click()
  const hoy = new Date()
  const meses = (2027 - hoy.getFullYear()) * 12 + 8 - hoy.getMonth() // hasta septiembre de 2027; negativo si ya pasó
  for (let i = 0; i < Math.abs(meses); i++) {
    await page.getByRole('button', { name: meses > 0 ? 'Mes siguiente' : 'Mes anterior' }).click()
  }
  await expect(mes).toHaveText('septiembre de 2027')
  await page.getByRole('button', { name: / 4 de septiembre de 2027/ }).click()
  await page.getByRole('button', { name: / 18 de septiembre de 2027/ }).click()
  await expect(desde).toHaveText('04/09/2027')
  await expect(hasta).toHaveText('18/09/2027')

  // Hasta arranca donde quedó Desde
  await calendario.click()
  await expect(mes).toHaveText('septiembre de 2027')
  await page.keyboard.press('Escape')

  // un error del servidor no se lleva las fechas
  await page.getByLabel('Nombre').fill('')
  await crear.click()
  await expect(page.getByText('Poné un nombre.')).toBeVisible()
  await expect(desde).toHaveText('04/09/2027')
  await expect(hasta).toHaveText('18/09/2027')

  // Hasta antes que Desde, escrito a mano: el error del servidor va junto a Hasta
  await ponerFecha(page, 'Hasta', '2027-09-01')
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await crear.click()
  await expect(rango.getByRole('alert')).toHaveText('Hasta: El viaje no puede terminar antes de empezar.')
  await expect(hasta).toHaveAccessibleDescription(/El viaje no puede terminar antes de empezar\./)
  await expect(hasta).toHaveAttribute('data-invalid', 'true')

  await ponerFecha(page, 'Hasta', '2027-09-18')
  await crear.click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/)
  await expect(page.getByText('4 al 18 de septiembre de 2027')).toBeVisible()
})

// React Aria separa fecha y hora con una coma y marcas bidi invisibles

async function viajeNuevo(page: Page) {
  await entrar(page, mailNuevo())
  await page.goto('/viajes/nuevo')
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/)
  return `${page.url()}/reservas`
}

test('editar una reserva con solo Encuentro conserva esa fecha y esa hora, y deja Hasta vacío', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=excursion`)
  await page.getByLabel('Nombre').fill('Everglades')
  await page.getByLabel('Ciudad').fill('Miami')
  await ponerFecha(page, 'Encuentro', '2027-09-16')
  await ponerFecha(page, 'Hora de encuentro (opcional)', '0900')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Everglades' })).toBeVisible()
  const cuerpo = page.locator('main')
  await expect(cuerpo).toContainText('16 de sep')
  const antes = await cuerpo.innerText()

  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.getByRole('heading', { name: 'Everglades' })).toBeVisible()
  expect(await cuerpo.innerText()).toBe(antes)

  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await expect(page.getByRole('group', { name: 'Encuentro', exact: true })).toHaveText(/^16\/09\/2027$/)
  await expect(page.getByRole('group', { name: 'Hora de encuentro (opcional)' })).toHaveText(/09\D+00/)
  await expect(page.getByRole('group', { name: 'Hasta' })).not.toHaveText(/\d{2}\/\d{2}\/\d{4}/)
})

test('borrar el año de Check-in guarda la reserva sin esa fecha, no con el año 2', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=alojamiento`)
  await page.getByLabel('Nombre').fill('Hotel RIU')
  await page.getByLabel('Ciudad').fill('Miami')
  await ponerFecha(page, 'Check-in', '2027-09-16')
  await ponerFecha(page, 'Checkout', '2027-09-18')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  await expect(page.locator('main')).toContainText('16 al 18 de sep')

  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  const desde = page.getByRole('group', { name: 'Check-in', exact: true })
  await borrarAnio(desde)
  // al salir, el campo no muestra una fecha que no se va a guardar
  await expect(desde).not.toHaveText(/\d/)
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('16 al 18 de sep')

  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await expect(desde).not.toHaveText(/\d/)
  await expect(page.getByRole('group', { name: 'Checkout', exact: true })).toHaveText(/^18\/09\/2027$/)
})

test('Encuentro escrito sin hora se guarda sin hora', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=excursion`)
  await page.getByLabel('Nombre').fill('Everglades')
  await page.getByLabel('Ciudad').fill('Miami')
  await ponerFecha(page, 'Encuentro', '2027-09-16')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Everglades' })).toBeVisible()
  await expect(page.locator('main')).toContainText('16 de sep')

  await page.getByRole('link', { name: 'Editá la reserva' }).click()
  await expect(page.getByRole('group', { name: 'Encuentro', exact: true })).toHaveText(/^16\/09\/2027$/)
  await expect(page.getByRole('group', { name: 'Hora de encuentro (opcional)' })).not.toHaveText(/\d/)
})

test('en una reserva, los días fuera del viaje se ven apagados y se eligen igual; con solo Checkout abre en su mes', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=alojamiento`)
  const calendario = page.getByRole('button', { name: 'Elegí en el calendario Check-in y Checkout', exact: true })
  const mes = page.getByRole('dialog').getByRole('heading')

  // el viaje va del 4 al 18 de septiembre
  await calendario.click()
  await expect(mes).toHaveText('septiembre de 2027')
  const dia25 = page.getByRole('button', { name: / 25 de septiembre de 2027/ })
  await expect(page.getByRole('button', { name: / 10 de septiembre de 2027/ })).toHaveAttribute('data-viaje', 'dentro')
  await expect(dia25).toHaveAttribute('data-viaje', 'fuera')
  await dia25.click()
  await page.getByRole('button', { name: / 26 de septiembre de 2027/ }).click()
  await expect(page.getByRole('group', { name: 'Check-in', exact: true })).toHaveText(/^25\/09\/2027$/)
  await expect(page.getByRole('group', { name: 'Checkout', exact: true })).toHaveText(/^26\/09\/2027$/)

  // con solo Checkout, abre en el mes de Checkout
  await page.goto(`${base}/nueva?tipo=alojamiento`)
  await ponerFecha(page, 'Checkout', '2027-10-02')
  await calendario.click()
  await expect(mes).toHaveText('octubre de 2027')
})

test('el calendario de rango de una reserva abre en el mes del viaje y elige las fechas', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=alojamiento`)
  const desde = page.getByRole('group', { name: 'Check-in', exact: true })
  const hasta = page.getByRole('group', { name: 'Checkout', exact: true })
  const calendario = page.getByRole('button', { name: 'Elegí en el calendario Check-in y Checkout', exact: true })
  const mes = page.getByRole('dialog').getByRole('heading')

  // reserva vacía: abre en el mes del viaje
  await calendario.click()
  await expect(mes).toHaveText('septiembre de 2027')
  await page.keyboard.press('Escape')

  await calendario.click()
  await page.getByRole('button', { name: / 15 de septiembre de 2027/ }).click()
  await page.getByRole('button', { name: / 18 de septiembre de 2027/ }).click()
  await expect(desde).toHaveText(/^15\/09\/2027$/)
  await expect(hasta).toHaveText(/^18\/09\/2027$/)
})

test('una parte de un paquete se arma con su calendario de rango', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=paquete`)
  await page.getByRole('button', { name: 'Agregá algo incluido' }).click()
  await page.getByRole('button', { name: 'Agregá algo incluido' }).click()
  // cada fila se llama por su número: los botones de calendario de cada parte no se confunden
  await expect(page.getByRole('group', { name: 'Parte 2' }).getByRole('button', { name: 'Elegí en el calendario Desde y Hasta' })).toBeVisible()
  await page.getByRole('button', { name: 'Eliminá la parte 2' }).click()
  const parte = page.getByRole('group', { name: 'Parte 1' })
  await parte.getByRole('button', { name: 'Elegí en el calendario Desde y Hasta' }).click()
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('septiembre de 2027')
  await page.getByRole('button', { name: / 4 de septiembre de 2027/ }).click()
  await page.getByRole('button', { name: / 5 de septiembre de 2027/ }).click()
  await expect(parte.getByRole('group', { name: 'Desde' })).toHaveText('04/09/2027')
  await expect(parte.getByRole('group', { name: 'Hasta' })).toHaveText('05/09/2027')
})

// En la compu la hoja está centrada: el calendario no puede caer corrido ni llevarse el contenido de la hoja.
for (const [ancho, alto] of [[1280, 800], [390, 844]]) {
  test(`a ${ancho}px el calendario de la hoja de pago abre pegado a su campo`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto })
    await entrar(page, mailNuevo())
    const pagos = `${await nuevoViaje(page)}/pagos`
    await page.goto(pagos)
    await page.getByRole('link', { name: 'Agregá algo por pagar' }).click()
    await page.getByLabel('Qué es').fill('Hotel RIU')
    await page.getByLabel('Total').fill('920,23')
    await page.getByRole('button', { name: 'Guardá el gasto' }).click()
    await expect(page).toHaveURL(pagos)
    await page.locator('article', { hasText: 'Hotel RIU' }).getByRole('button', { name: 'Cargá un pago' }).click()
    const dialog = page.getByRole('dialog')
    const titulo = dialog.getByRole('heading').first()
    await expect(titulo).toBeInViewport()
    await page.locator('dialog.sheet[open]').evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished))) // la hoja sube al abrirse
    const antes = (await titulo.boundingBox())!

    await dialog.getByRole('button', { name: 'Elegí en el calendario' }).click()
    await expect(dialog.getByRole('grid')).toBeVisible()
    const cal = (await dialog.locator('.cal').boundingBox())!
    const campo = (await dialog.getByRole('group', { name: 'Fecha', exact: true }).boundingBox())!
    // debajo o arriba del campo, a 16px o menos, y empezando donde empieza el campo
    const hueco = cal.y >= campo.y ? cal.y - (campo.y + campo.height) : campo.y - (cal.y + cal.height)
    expect(hueco).toBeGreaterThanOrEqual(-1)
    expect(hueco).toBeLessThanOrEqual(16)
    expect(Math.abs(cal.x - campo.x)).toBeLessThanOrEqual(16)
    expect(cal.x).toBeGreaterThanOrEqual(0)
    expect(cal.y).toBeGreaterThanOrEqual(0)
    expect(cal.x + cal.width).toBeLessThanOrEqual(ancho + 1) // +1: medio píxel de redondeo
    expect(cal.y + cal.height).toBeLessThanOrEqual(alto + 1)
    // la hoja no se vacía: el título se sigue viendo y se movió a lo sumo lo que mide el calendario
    await expect(titulo).toBeInViewport()
    expect(Math.abs((await titulo.boundingBox())!.y - antes.y)).toBeLessThanOrEqual(cal.height)

    // y se usa: toBeVisible no mira la opacidad ni el recorte con que React Aria esconde un popover sin ubicar
    // la fecha del pago arranca en hoy y el calendario abre en su mes: el mes sale del campo, no del reloj de Node
    const fecha = dialog.getByRole('group', { name: 'Fecha', exact: true })
    const mesAnio = /\d{2}(\/\d{2}\/\d{4})/.exec((await fecha.textContent()) ?? '')![1]
    await dialog.getByRole('button', { name: / 1 de / }).click()
    await expect(fecha).toHaveText(`01${mesAnio}`)
  })
}
