import { expect, test } from '@playwright/test'
import { entrar, mailNuevo } from './ayudantes'

test('invitar, unirse, regenerar el link y sacar a alguien', async ({ page, browser }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Bariloche')
  await page.getByLabel('Destino').fill('Bariloche')
  await page.getByLabel('Desde').fill('2027-07-10')
  await page.getByLabel('Hasta').fill('2027-07-20')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/([0-9a-f-]{36})\/pagos$/)
  const viajeId = /viajes\/([0-9a-f-]{36})/.exec(page.url())![1]

  await page.goto(`/viajes/${viajeId}/integrantes`)
  const link = (await page.locator('.code').innerText()).trim()
  expect(link).toMatch(/\/invitacion\/[0-9a-f-]{36}$/)

  const ctxB = await browser.newContext()
  const b = await ctxB.newPage()
  await b.goto(link)
  await expect(b).toHaveURL(/\/login\?next=/)
  await entrar(b, mailNuevo(), new URL(link).pathname)
  await expect(b).toHaveURL(new RegExp(`/viajes/${viajeId}/pagos$`))
  await b.goto(link) // unirse dos veces no duplica
  await b.goto(`/viajes/${viajeId}/integrantes`)
  await expect(b.getByText('(vos)')).toHaveCount(1)
  await b.getByLabel('Tu nombre en este viaje').fill('Beto')
  await b.getByRole('button', { name: 'Guardá' }).click()
  await expect(b.getByLabel('Tu nombre en este viaje')).toHaveValue('Beto')

  await page.reload()
  await expect(page.getByText('Beto', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Generá un link nuevo' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Generá un link nuevo' }).click()
  await expect(page.locator('.code')).not.toHaveText(link)

  const ctxB2 = await browser.newContext()
  const b2 = await ctxB2.newPage()
  await entrar(b2, mailNuevo(), new URL(link).pathname)
  await expect(b2).toHaveURL(/\/\?invitacion=invalida$/)

  await page.getByRole('button', { name: 'Sacá del viaje' }).click()
  await expect(page.getByRole('dialog', { name: /¿Sacamos a Beto del viaje\?/ })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Sacá del viaje' }).click()
  await expect(page.getByText('Beto', { exact: true })).toHaveCount(0)
  expect((await b.goto(`/viajes/${viajeId}/pagos`))?.status()).toBe(404)
})
