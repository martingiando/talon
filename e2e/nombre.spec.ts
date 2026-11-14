import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { codigoDelMail, entrar, mailNuevo, nuevoViaje } from './ayudantes'

test('un mail nuevo pone su nombre una vez y sigue a donde iba', async ({ page }) => {
  const email = mailNuevo()
  await page.goto('/login?next=%2Fviajes%2Fnuevo')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await page.getByLabel('El código que te llega').fill(await codigoDelMail(email))
  await expect(page).toHaveURL(/\/nombre\?next=%2Fviajes%2Fnuevo$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Cómo te llamás?')
  await page.getByLabel('Tu nombre').fill('   ')
  await page.getByRole('button', { name: 'Seguí' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Poné tu nombre.')
  await page.getByLabel('Tu nombre').fill('Caro')
  await page.getByRole('button', { name: 'Seguí' }).click()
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
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3000' }) // sesión nueva: el JWT sale sin nombre
  const otra = await ctx.newPage()
  await otra.goto('/login')
  await otra.getByLabel('Tu mail').fill(email)
  const viejo = await codigoDelMail(email) // el del primer login
  await otra.getByRole('button', { name: 'Mandame el código' }).click()
  await otra.getByLabel('El código que te llega').fill(await codigoDelMail(email, viejo))
  await expect(otra).toHaveURL(/\/nombre/)
  await otra.getByLabel('Tu nombre').fill('Chiara')
  await otra.getByRole('button', { name: 'Seguí' }).click()
  await otra.waitForURL((u) => u.pathname !== '/nombre')
  await otra.goto(`${new URL(viaje).pathname}/integrantes`)
  await expect(otra.getByText('Chiara (vos)')).toBeVisible()
  await ctx.close()
})

test('con una invitación y el código, pone el nombre y queda en el viaje', async ({ page, browser }) => {
  await entrar(page, mailNuevo())
  const viajeId = new URL(await nuevoViaje(page)).pathname.split('/')[2]
  await page.goto(`/viajes/${viajeId}/integrantes`)
  const link = new URL((await page.locator('.link-code').innerText()).trim()).pathname
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3000' })
  const b = await ctx.newPage()
  await b.goto(link)
  const email = mailNuevo()
  await b.getByLabel('Tu mail').fill(email)
  await b.getByRole('button', { name: 'Mandame el código' }).click()
  await b.getByLabel('El código que te llega').fill(await codigoDelMail(email))
  await expect(b).toHaveURL(/\/nombre\?next=%2Finvitacion%2F/)
  await b.getByLabel('Tu nombre').fill('Dani')
  await b.getByRole('button', { name: 'Seguí' }).click()
  await expect(b).toHaveURL(new RegExp(`/viajes/${viajeId}$`))
  await b.goto(`/viajes/${viajeId}/integrantes`)
  await expect(b.getByText('Dani (vos)')).toBeVisible()
  await ctx.close()
})
