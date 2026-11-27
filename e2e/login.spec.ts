import { expect, test } from '@playwright/test'
import { createHash } from 'node:crypto'
import { codigoDelMail, entrar, gotrue, htmlDelMail, mailNuevo, SIN_VISITA, TOKEN_PRUEBA, urlSupabase } from './ayudantes'

test('un mail nuevo entra y termina en /', async ({ page }) => {
  await page.goto('/login')
  await expect(page).toHaveTitle('Entrá · Talón')
  await entrar(page, mailNuevo())
  await expect(page).toHaveURL(/\/$/)
  await expect(page).toHaveTitle('Mis viajes · Talón')
  await expect(page.getByRole('button', { name: 'Salí' })).toBeVisible()
})

test('el mail trae el código y ningún link', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  const html = await htmlDelMail(email)
  expect(html).not.toContain('href')
  expect(html).toContain('Vale 15 minutos.')
})

test('un link a /auth/v1/verify con otra cuenta no cambia la sesión abierta', async ({ page, browser }) => {
  const mailA = mailNuevo()
  await entrar(page, mailNuevo(), undefined, 'Beto')
  const otro = await browser.newContext({ storageState: SIN_VISITA, baseURL: 'http://localhost:3000' })
  await entrar(await otro.newPage(), mailA, undefined, 'Ana')
  await otro.close()
  const anterior = await codigoDelMail(mailA)

  // alguien de afuera pide un código para su cuenta (A) y arma el link a mano: GoTrue guarda sha224(mail + código)
  expect((await gotrue('/otp', { email: mailA, gotrue_meta_security: { captcha_token: TOKEN_PRUEBA } })).ok).toBe(true)
  const codigo = await codigoDelMail(mailA, anterior)
  const hash = createHash('sha224').update(mailA + codigo).digest('hex')
  await page.goto(`${urlSupabase()}/auth/v1/verify?token=${hash}&type=magiclink&redirect_to=${encodeURIComponent('http://localhost:3000/')}`)
  expect(page.url()).toContain('access_token=') // el link era válido: si no, el test no prueba nada

  await page.goto('/nombre')
  await expect(page.getByLabel('Tu nombre')).toHaveValue('Beto')
})

test('sin sesión va a /viajes/nuevo, pasa por /login y vuelve', async ({ page }) => {
  await page.goto('/viajes/nuevo')
  await expect(page).toHaveURL(/\/login\?next=%2Fviajes%2Fnuevo$/)
  await entrar(page, mailNuevo(), '/viajes/nuevo')
  expect(new URL(page.url()).pathname).toBe('/viajes/nuevo')
})

test('Salí vuelve a /login y / ya no muestra los viajes: muestra la portada', async ({ page }) => {
  await entrar(page, mailNuevo())
  await page.getByRole('button', { name: 'Salí' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Chau, planilla.' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Mis viajes' })).toHaveCount(0)
})

test('desde el mail de arriba de la portada se entra sin pasar por /login', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/')
  const arriba = page.locator('.mail-suelto')
  await expect(arriba.getByLabel('El código que te llega')).toBeHidden() // el código aparece recién al mandar el mail
  await arriba.getByLabel('Tu mail').fill(email)
  await arriba.getByRole('button', { name: 'Mandame el código' }).click()
  await expect(arriba.getByText('Te mandamos un código a')).toBeVisible()
  await arriba.getByLabel('El código que te llega').fill(await codigoDelMail(email))
  await expect(page).toHaveURL(/\/nombre\?next=%2F$/)
})

test('con el código del mail entra y va al next', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login?next=%2Fviajes%2Fnuevo')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await expect(page.getByLabel('El código que te llega')).toBeFocused()
  await page.getByLabel('El código que te llega').fill(await codigoDelMail(email)) // con 6 números entra solo
  await expect(page).toHaveURL(/\/nombre\?next=%2Fviajes%2Fnuevo$/) // un mail nuevo no tiene nombre
  await page.getByLabel('Tu nombre').fill('Caro')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL(/\/viajes\/nuevo$/)
})

test('un código equivocado dice que no anda', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  const c = await codigoDelMail(email)
  const campo = page.getByLabel('El código que te llega')
  await campo.fill(c.slice(0, 5) + ((Number(c[5]) + 1) % 10))
  // main: el anunciador de rutas de Next también es un alert
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Ese código no es o ya venció.')
  await expect(campo).toHaveValue('')
  await expect(campo).toBeFocused()
})

test('pegar "123 456" cuenta solo los números y Cambiá el mail vuelve al paso 1 con el mail escrito', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await expect(page.getByLabel('El código que te llega')).toBeDisabled()
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await page.getByText(`Te mandamos un código a ${email}`).waitFor()
  await page.getByLabel('El código que te llega').fill('12 34')
  await expect(page.getByLabel('El código que te llega')).toHaveValue('1234')
  await page.getByRole('button', { name: 'Cambiá el mail' }).click()
  await expect(page.getByLabel('Tu mail')).toHaveValue(email)
  await expect(page.getByLabel('Tu mail')).toBeFocused()
  await expect(page.getByLabel('El código que te llega')).toBeDisabled()
})

test('con una invitación, el pase lo dice', async ({ page }) => {
  await page.goto('/login?next=%2Finvitacion%2F00000000-0000-0000-0000-000000000000')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Te invitaron a un viaje')
})

test('reenviar dos veces seguidas manda códigos nuevos y el último entra', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  const c1 = await codigoDelMail(email)
  // cada token de Cloudflare sirve una vez: si el widget no se reinicia, el segundo reenvío falla
  await page.getByRole('button', { name: 'mandalo de nuevo' }).click()
  const c2 = await codigoDelMail(email, c1)
  await page.getByRole('button', { name: 'mandalo de nuevo' }).click()
  const c3 = await codigoDelMail(email, c2)
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)
  await page.getByLabel('El código que te llega').fill(c3)
  await expect(page).toHaveURL(/\/nombre\?/)
})

test('si el token de Cloudflare ya no está (venció y se renueva solo), el reenvío espera uno nuevo', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  const c1 = await codigoDelMail(email)
  await expect(page.getByRole('button', { name: 'mandalo de nuevo' })).toBeEnabled()
  type Cf = { turnstile: { getResponse(): string | undefined; reset(): void } }
  await page.waitForFunction(() => !!(window as unknown as Cf).turnstile.getResponse()) // ya tiene el token para el reenvío
  // como cuando el token vence a los 5 minutos: Cloudflare lo borra y pide otro, sin pasar por la librería.
  // Con señal floja eso tarda: Cloudflare demora 3 s, así el toque cae seguro en el hueco sin token
  await page.route('https://challenges.cloudflare.com/**', async (r) => { await new Promise((ok) => setTimeout(ok, 3000)); await r.continue() })
  await page.evaluate(() => (window as unknown as Cf).turnstile.reset())
  await page.getByRole('button', { name: 'mandalo de nuevo' }).click()
  await codigoDelMail(email, c1)
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)
})

test('si Cloudflare no carga, avisa y deja reintentar', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', (r) => r.abort())
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(mailNuevo())
  // igual le pregunta a Supabase: así apagar el captcha en el panel devuelve el login aunque Cloudflare no ande
  const pedido = page.waitForRequest((r) => r.url().includes('/auth/v1/otp'), { timeout: 25_000 })
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await pedido
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('No pudimos comprobar que no seas un robot. Probá de nuevo.', { timeout: 25_000 })
  await expect(page.getByRole('button', { name: 'Mandame el código' })).toBeEnabled()
})
