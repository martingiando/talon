import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { codigoDelMail, entrar, fila, mailNuevo, nuevoViaje, SIN_VISITA } from './ayudantes'

test('un mail nuevo pone su nombre una vez y sigue a donde iba', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login?next=%2Fviajes%2Fnuevo')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await page.getByLabel('El código que te llega').fill(await codigoDelMail(email))
  await expect(page).toHaveURL(/\/nombre\?next=%2Fviajes%2Fnuevo$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Cómo te llamás?')
  await page.getByLabel('Tu nombre').fill('   ')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Poné tu nombre.')
  await page.getByLabel('Tu nombre').fill('Caro')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL(/\/viajes\/nuevo$/)
  await page.goto('/') // ya no lo vuelve a pedir
  await expect(page).toHaveURL(/\/$/)
})

test('quien ya estaba adentro con el pedazo del mail lo cambia en sus viajes al poner el nombre', async ({ page, browser }) => {
  const email = mailNuevo()
  await entrar(page, email, undefined, 'Caro')
  const viaje = await nuevoViaje(page)
  // como Chiara: cuenta sin nombre y el viaje con lo de antes de la arroba
  const sql = (q: string) => execFileSync('docker', ['exec', 'supabase_db_TravelApp', 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', q])
  sql(`update auth.users set raw_user_meta_data = raw_user_meta_data - 'full_name' where email = '${email}'`)
  sql(`update public.integrantes set nombre = split_part('${email}', '@', 1) where usuario_id = (select id from auth.users where email = '${email}')`)
  const ctx = await browser.newContext({ storageState: SIN_VISITA, baseURL: 'http://localhost:3000' }) // sesión nueva: el JWT sale sin nombre
  const otra = await ctx.newPage()
  await otra.goto('/login')
  await otra.getByLabel('Tu mail').fill(email)
  const viejo = await codigoDelMail(email) // el del primer login
  await otra.getByRole('button', { name: 'Mandame el código' }).click()
  await otra.getByLabel('El código que te llega').fill(await codigoDelMail(email, viejo))
  await expect(otra).toHaveURL(/\/nombre/)
  await otra.getByLabel('Tu nombre').fill('Chiara')
  await otra.getByRole('button', { name: 'Guardar' }).click()
  await otra.waitForURL((u) => u.pathname !== '/nombre')
  await otra.goto(`${new URL(viaje).pathname}/integrantes`)
  await expect(fila(otra, 'Chiara')).toContainText('vos · organiza')
  await ctx.close()
})

test('con una invitación y el código, pone el nombre y queda en el viaje', async ({ page, browser }) => {
  await entrar(page, mailNuevo())
  const viajeId = new URL(await nuevoViaje(page)).pathname.split('/')[2]
  await page.goto(`/viajes/${viajeId}/integrantes`)
  const link = new URL(`http://${await page.getByLabel('Link de invitación').inputValue()}`).pathname // se ve sin http://
  const ctx = await browser.newContext({ storageState: SIN_VISITA, baseURL: 'http://localhost:3000' })
  const b = await ctx.newPage()
  await b.goto(link)
  const email = mailNuevo()
  await b.getByLabel('Tu mail').fill(email)
  await b.getByRole('button', { name: 'Mandame el código' }).click()
  await b.getByLabel('El código que te llega').fill(await codigoDelMail(email))
  await expect(b).toHaveURL(/\/nombre\?next=%2Finvitacion%2F/)
  await b.getByLabel('Tu nombre').fill('Dani')
  await b.getByRole('button', { name: 'Guardar' }).click()
  await b.getByRole('button', { name: 'Unirme al viaje' }).click()
  await expect(b).toHaveURL(new RegExp(`/viajes/${viajeId}$`))
  await b.goto(`/viajes/${viajeId}/integrantes`)
  await expect(fila(b, 'Dani')).toContainText('vos')
  await ctx.close()
})

test('el apodo de un viaje no lo pisa el nombre general', async ({ page }) => {
  await entrar(page, mailNuevo(), undefined, 'Caro')
  const familia = await nuevoViaje(page, { nombre: 'Con la familia' })
  const amigos = await nuevoViaje(page, { nombre: 'Con amigos' })
  await page.goto(`${amigos}/integrantes`)
  await page.getByText('Cambiá tu nombre en este viaje').click()
  await page.getByLabel('Tu nombre en este viaje').fill('Tincho')
  await expect(page.getByText('Solo cambia en este viaje.')).toBeVisible()
  await page.getByRole('button', { name: 'Guardá' }).click()
  await expect(fila(page, 'Tincho')).toContainText('vos · organiza')
  await page.goto('/')
  await expect(page.getByText('Entrás como Caro')).toBeVisible()
  await page.getByRole('link', { name: 'Cambiá tu nombre' }).click()
  await expect(page.getByLabel('Tu nombre')).toHaveValue('Caro')
  await expect(page.getByRole('link', { name: 'Dejalo como está' })).toHaveAttribute('href', '/')
  await page.getByLabel('Tu nombre').fill('Carolina')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Entrás como Carolina')).toBeVisible()
  await page.goto(`${familia}/integrantes`)
  await expect(fila(page, 'Carolina')).toContainText('vos · organiza')
  await page.goto(`${amigos}/integrantes`)
  await expect(fila(page, 'Tincho')).toContainText('vos · organiza')
})

test('un toque justo debajo de "Cambiá tu nombre" no te saca de la cuenta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await entrar(page, mailNuevo())
  await page.goto('/')
  const a = (await page.getByRole('link', { name: 'Cambiá tu nombre' }).boundingBox())!
  const s = (await page.getByRole('button', { name: 'Salí de tu cuenta' }).boundingBox())!
  const x = Math.max(a.x, s.x) + 2 // donde el link y "Salí" se superponen
  expect(x).toBeLessThan(Math.min(a.x + a.width, s.x + s.width))
  await page.mouse.click(x, s.y + 2)
  await expect(page).toHaveURL(/\/nombre\?next=%2F$/)
})

test('si otra sesión ya puso el nombre, el que se escribe acá igual llega a los viajes', async ({ page, browser }) => {
  const email = mailNuevo()
  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  const viejo = await codigoDelMail(email)
  await page.getByLabel('El código que te llega').fill(viejo)
  await expect(page).toHaveURL(/\/nombre/) // esta sesión queda con un JWT sin nombre
  const ctx = await browser.newContext({ storageState: SIN_VISITA, baseURL: 'http://localhost:3000' })
  const otra = await ctx.newPage()
  await entrarDeNuevo(otra, email, viejo)
  await otra.getByLabel('Tu nombre').fill('Chiara')
  await otra.getByRole('button', { name: 'Guardar' }).click()
  await otra.waitForURL((u) => u.pathname === '/')
  const viaje = await nuevoViaje(otra)
  await ctx.close()
  await page.getByLabel('Tu nombre').fill('Chiara M.')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.waitForURL((u) => u.pathname === '/')
  await page.goto(`${new URL(viaje).pathname}/integrantes`)
  await expect(fila(page, 'Chiara M.')).toContainText('vos · organiza')
})

async function entrarDeNuevo(p: import('@playwright/test').Page, email: string, viejo: string) {
  await p.goto('/login')
  await p.getByLabel('Tu mail').fill(email)
  await p.waitForTimeout(1100) // Supabase no manda otro código al mismo mail en el mismo segundo (max_frequency)
  await p.getByRole('button', { name: 'Mandame el código' }).click()
  await expect(p.getByText('Te mandamos un código a')).toBeVisible()
  await p.getByLabel('El código que te llega').fill(await codigoDelMail(email, viejo))
  await expect(p).toHaveURL(/\/nombre/)
}
