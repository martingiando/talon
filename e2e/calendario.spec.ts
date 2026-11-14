import { expect, test, type Page } from '@playwright/test'
import { entrar, mailNuevo, ponerFecha } from './ayudantes'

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
  for (let i = (2027 - hoy.getFullYear()) * 12 + 8 - hoy.getMonth(); i > 0; i--) {
    await page.getByRole('button', { name: 'Mes siguiente' }).click()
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
const conHora = (fecha: string, hora: string) => new RegExp(`^${fecha}\\D+${hora}\\D*$`)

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

test('editar una reserva con solo Desde conserva esa fecha y deja Hasta vacío', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=excursion`)
  await page.getByLabel('Nombre').fill('Everglades')
  await page.getByLabel('Ciudad').fill('Miami')
  await ponerFecha(page, 'Encuentro', '2027-09-16T09:00')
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
  await expect(page.getByRole('group', { name: 'Encuentro' })).toHaveText(conHora('16/09/2027', '09:00'))
  await expect(page.getByRole('group', { name: 'Hasta' })).not.toHaveText(/\d{2}\/\d{2}\/\d{4}/)
})

test('el calendario de rango de una reserva conserva la hora y deja el foco en la hora de Desde', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=alojamiento`)
  const desde = page.getByRole('group', { name: 'Desde' })
  const hasta = page.getByRole('group', { name: 'Hasta' })
  const calendario = page.getByRole('button', { name: 'Elegí en el calendario Desde y Hasta', exact: true })
  const mes = page.getByRole('dialog').getByRole('heading')

  // reserva vacía: abre en el mes del viaje
  await calendario.click()
  await expect(mes).toHaveText('septiembre de 2027')
  await page.keyboard.press('Escape')

  await ponerFecha(page, 'Desde', '2027-09-15T15:00')
  await calendario.click()
  await page.getByRole('button', { name: / 15 de septiembre de 2027/ }).click()
  await page.getByRole('button', { name: / 18 de septiembre de 2027/ }).click()
  await expect(desde).toHaveText(conHora('15/09/2027', '15:00'))
  await expect(hasta).toHaveText(conHora('18/09/2027', '00:00'))
  await expect(desde.getByRole('spinbutton', { name: /hora/i })).toBeFocused()
})

test('un tramo se arma con su calendario de rango', async ({ page }) => {
  const base = await viajeNuevo(page)
  await page.goto(`${base}/nueva?tipo=transporte`)
  await page.getByRole('button', { name: 'Agregá otro tramo' }).click()
  const tramo = page.locator('fieldset.panel').first()
  await tramo.getByLabel('Origen').fill('Buenos Aires')
  await tramo.getByLabel('Destino').fill('Orlando')
  await tramo.getByRole('button', { name: 'Elegí en el calendario Sale y Llega' }).click()
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('septiembre de 2027')
  await page.getByRole('button', { name: / 4 de septiembre de 2027/ }).click()
  await page.getByRole('button', { name: / 5 de septiembre de 2027/ }).click()
  await expect(tramo.getByRole('group', { name: 'Sale' })).toHaveText(conHora('04/09/2027', '00:00'))
  await expect(tramo.getByRole('group', { name: 'Llega' })).toHaveText(conHora('05/09/2027', '00:00'))
})
