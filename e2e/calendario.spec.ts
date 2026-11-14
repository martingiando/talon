import { expect, test } from '@playwright/test'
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
