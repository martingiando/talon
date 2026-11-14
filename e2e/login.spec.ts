import { expect, test } from '@playwright/test'
import { codigoDelMail, entrar, linkDelMail, mailNuevo } from './ayudantes'

test('un mail nuevo entra y termina en /', async ({ page }) => {
  await page.goto('/login')
  await expect(page).toHaveTitle('Entrá · Talón')
  await entrar(page, mailNuevo())
  await expect(page).toHaveURL(/\/$/)
  await expect(page).toHaveTitle('Mis viajes · Talón')
  await expect(page.getByRole('button', { name: 'Salí' })).toBeVisible()
})

test('el link abierto en otro contexto deja la sesión ahí', async ({ page, browser }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el link' }).click()
  await page.getByText('Listo. Revisá tu mail').waitFor()
  const link = await linkDelMail(email)

  const otro = await browser.newContext({ baseURL: 'http://localhost:3000' })
  const pagina = await otro.newPage()
  await pagina.goto(link)
  await expect(pagina).toHaveURL(/\/$/)
  await expect(pagina.getByRole('button', { name: 'Salí' })).toBeVisible()
  await otro.close()
})

test('sin sesión va a /viajes/nuevo, pasa por /login y vuelve', async ({ page }) => {
  await page.goto('/viajes/nuevo')
  await expect(page).toHaveURL(/\/login\?next=%2Fviajes%2Fnuevo$/)
  await entrar(page, mailNuevo(), '/viajes/nuevo')
  expect(new URL(page.url()).pathname).toBe('/viajes/nuevo')
})

test('Salí vuelve a /login y / ya no deja pasar', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('button', { name: 'Salí' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
})

test('con el código del mail entra y va al next', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login?next=%2Fviajes%2Fnuevo')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el link' }).click()
  await page.getByLabel('Código del mail').fill(await codigoDelMail(email))
  await page.getByRole('button', { name: 'Entrá con el código' }).click()
  await expect(page).toHaveURL(/\/viajes\/nuevo$/)
})

test('un código equivocado dice que no anda', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el link' }).click()
  const c = await codigoDelMail(email)
  await page.getByLabel('Código del mail').fill(c.slice(0, 5) + ((Number(c[5]) + 1) % 10))
  await page.getByRole('button', { name: 'Entrá con el código' }).click()
  await expect(page.locator('form').getByRole('alert')).toHaveText('Ese código no anda. Pedí otro link.')
})
