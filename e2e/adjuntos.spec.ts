import { expect, test, type Page } from '@playwright/test'
import { entrar, mailNuevo, ponerFecha } from './ayudantes'

const PDF = 'e2e/fixtures/voucher.pdf'

async function viajeConReserva(page: Page) {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Orlando')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', '2027-09-04')
  await ponerFecha(page, 'Hasta', '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/[0-9a-f-]{36}$/) // crear un viaje abre su Resumen
  const viaje = page.url()
  await page.goto(`${viaje}/reservas/nueva`)
  await page.getByRole('link', { name: 'Alojamiento' }).click()
  await page.getByLabel('Nombre').fill('Hotel RIU')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Hotel RIU' })).toBeVisible()
  return { viaje, reserva: page.url() }
}

async function subir(page: Page) {
  await page.getByLabel('Subí un voucher o QR').setInputFiles(PDF)
  const enlace = page.getByRole('link', { name: 'voucher.pdf' })
  await expect(enlace).toBeVisible()
  return (await enlace.getAttribute('href'))!
}

test('adjuntos, portada y borrados limpian Storage', async ({ page, request }) => {
  const { viaje, reserva } = await viajeConReserva(page)

  const href = await subir(page)
  expect((await request.get(href)).status()).toBe(200)
  await page.getByRole('button', { name: 'Borrá voucher.pdf' }).click()
  await expect(page.getByRole('link', { name: 'voucher.pdf' })).toHaveCount(0)

  await page.goto(`${viaje}/editar`)
  await page.getByLabel('Subí una portada').setInputFiles('e2e/fixtures/portada.png')
  await expect(page.getByRole('img', { name: 'Portada del viaje' })).toBeVisible()
  const portada = (await page.getByRole('img', { name: 'Portada del viaje' }).getAttribute('src'))!
  expect((await request.get(portada)).status()).toBe(200)
  await page.goto('/')
  await expect(page.locator('a.pass img')).toBeVisible()

  await page.goto(reserva)
  const href2 = await subir(page)
  expect((await request.get(href2)).status()).toBe(200)
  await page.getByRole('button', { name: 'Borrá la reserva', exact: true }).click()
  await page.getByRole('button', { name: 'Borrá', exact: true }).last().click()
  await expect(page).toHaveURL(/\/reservas$/)
  expect((await request.get(href2)).status()).not.toBe(200)

  // Ruling 14: borrar el viaje limpia Storage antes de perder los permisos
  await page.goto(reserva.replace(/\/reservas\/.*/, '/reservas/nueva'))
  await page.getByRole('link', { name: 'Alojamiento' }).click()
  await page.getByLabel('Nombre').fill('Otro')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Otro' })).toBeVisible()
  const href3 = await subir(page)
  expect((await request.get(href3)).status()).toBe(200)
  await page.goto(`${viaje}/editar`)
  await page.getByRole('button', { name: 'Borrá el viaje', exact: true }).click()
  await page.getByRole('button', { name: 'Borrá el viaje', exact: true }).last().click()
  await expect(page).toHaveURL('/')
  expect((await request.get(href3)).status()).not.toBe(200)
  expect((await request.get(portada)).status()).not.toBe(200)
})
