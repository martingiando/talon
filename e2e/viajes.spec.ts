import { expect, test } from '@playwright/test'
import { diasEntre, hoyISO } from '../lib/fechas'
import { entrar, mailNuevo, ponerFecha } from './ayudantes'

test('Mis viajes sin viajes muestra el pase de bienvenida', async ({ page }) => {
  await entrar(page, mailNuevo())
  await expect(page.getByRole('heading', { name: /Armá tu primer viaje/ })).toContainText('Hola, Caro.')
  await expect(page.getByRole('list').getByRole('listitem')).toHaveText([/Creá el viaje/, /Sumá a quien viaja con vos/, /Cargá reservas y pagos/])
  await expect(page.getByText('¿Te invitaron a un viaje?')).toBeVisible()
  await page.getByRole('link', { name: 'Creá un viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/nuevo$/)
})

test('crear, editar y borrar un viaje', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByLabel('Moneda').selectOption('USD')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/) // crear un viaje abre su Resumen

  await page.goto('/')
  const pase = page.getByRole('link', { name: /Orlando \+ Miami/ })
  await expect(page.getByRole('heading', { name: 'Próximos' })).toBeVisible()
  await expect(pase).toContainText(`Faltan ${diasEntre(hoyISO(), '2027-09-04')} días`)

  await pase.click()
  await expect(page.locator('.bar').getByRole('link', { name: 'Ajustes', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Ajustes del viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}\/editar$/)
  await page.getByLabel('Nombre').fill('Orlando y Miami')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.locator('.trip')).toHaveText('Orlando y Miami')

  await page.getByRole('link', { name: 'Ajustes del viaje' }).click()
  await page.getByRole('button', { name: 'Eliminá el viaje' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminá el viaje' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Orlando y Miami')).toHaveCount(0)
})
