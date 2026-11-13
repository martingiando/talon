import { expect, test } from '@playwright/test'
import { diasEntre, hoyISO } from '../lib/fechas'
import { entrar, mailNuevo } from './ayudantes'

test('crear, editar y borrar un viaje', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await page.getByLabel('Desde').fill('2027-09-04')
  await page.getByLabel('Hasta').fill('2027-09-18')
  await page.getByLabel('Moneda').selectOption('USD')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}\/pagos$/)

  await page.goto('/')
  const pase = page.getByRole('link', { name: /Orlando \+ Miami/ })
  await expect(page.getByRole('heading', { name: 'Próximos' })).toBeVisible()
  await expect(pase).toContainText(`Faltan ${diasEntre(hoyISO(), '2027-09-04')} días`)

  await pase.click()
  await page.getByRole('link', { name: 'Orlando + Miami' }).click()
  await page.getByLabel('Nombre').fill('Orlando y Miami')
  await page.getByRole('button', { name: 'Guardá los cambios' }).click()
  await expect(page.getByRole('link', { name: 'Orlando y Miami' })).toBeVisible()

  await page.getByRole('link', { name: 'Orlando y Miami' }).click()
  await page.getByRole('button', { name: 'Borrá el viaje' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Borrá el viaje' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Orlando y Miami')).toHaveCount(0)
})
