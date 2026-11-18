import { expect, test, type Page } from '@playwright/test'
import { CLAVE_VISITA, PASOS } from '../lib/visita'
import { codigoDelMail, enLaCuenta, entrar, fijarVistos, mailNuevo, nuevoViaje } from './ayudantes'

const globo = (page: Page) => page.getByRole('alertdialog')
const guardado = (page: Page) => page.evaluate((k) => localStorage.getItem(k), CLAVE_VISITA)
const TODOS = JSON.stringify(PASOS.map((p) => p.id))

test('la primera vez recorre los cinco pasos y después no vuelve a salir', async ({ page }) => {
  const email = mailNuevo()
  await entrar(page, email)
  await nuevoViaje(page)
  await fijarVistos(page, email, null)
  await page.reload()
  for (const [i, paso] of PASOS.entries()) {
    const g = page.getByRole('alertdialog', { name: paso.titulo })
    await expect(g).toBeVisible()
    await expect(g).toBeInViewport({ ratio: 1 })
    await expect(g).toContainText(`${i + 1} de 5`)
    await expect(g).toContainText(paso.texto)
    await expect(page.locator(paso.objetivo)).toBeInViewport({ ratio: 1 })
    if (i === 0) await expect(g.getByRole('button', { name: 'Atrás' })).toHaveCount(0)
    await g.getByRole('button', { name: i === PASOS.length - 1 ? 'Listo' : 'Siguiente' }).click()
  }
  await expect(globo(page)).toHaveCount(0)
  expect(await guardado(page)).toBe('["reserva","dias","reservas","pagos","equipaje"]')

  await page.reload()
  await expect(page.getByRole('link', { name: 'Agregá una reserva' })).toBeVisible()
  await page.waitForTimeout(1500) // que no salga es esperar a que no salga
  await expect(globo(page)).toHaveCount(0)
})

test('los pasos de la barra no mueven la página', async ({ page }) => {
  const email = mailNuevo()
  await entrar(page, email)
  await nuevoViaje(page)
  await page.setViewportSize({ width: 1280, height: 400 }) // así "Agregá una reserva" queda abajo y el paso 1 tiene que bajar
  await fijarVistos(page, email, null)
  await page.reload()
  await expect(page.getByRole('alertdialog', { name: 'Empezá por acá' })).toBeVisible()
  await page.waitForTimeout(500) // que termine el scroll del paso 1
  const abajo = await page.evaluate(() => scrollY)
  expect(abajo).toBeGreaterThan(0)
  for (const titulo of ['Días', 'Reservas', 'Pagos', 'Tu equipaje']) {
    await page.getByRole('alertdialog').getByRole('button', { name: /Siguiente|Listo/ }).click()
    await expect(page.getByRole('alertdialog', { name: titulo })).toBeVisible()
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => scrollY)).toBe(abajo)
  }
})

test('Saltar y Escape la cierran y la marcan como vista', async ({ page }) => {
  const email = mailNuevo()
  await entrar(page, email)
  await nuevoViaje(page)
  await fijarVistos(page, email, null)
  await page.reload()
  await globo(page).getByRole('button', { name: 'Saltar' }).click()
  await expect(globo(page)).toHaveCount(0)
  expect(await guardado(page)).toBe(TODOS)

  await fijarVistos(page, email, null)
  await page.reload()
  await globo(page).getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByRole('alertdialog', { name: 'Días' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(globo(page)).toHaveCount(0)
  expect(await guardado(page)).toBe(TODOS)
})

test('quien ya vio cuatro pasos ve solo el que falta', async ({ page }) => {
  const email = mailNuevo()
  await entrar(page, email)
  await nuevoViaje(page)
  await fijarVistos(page, email, ['reserva', 'dias', 'reservas', 'pagos'])
  await page.reload()
  const g = page.getByRole('alertdialog', { name: 'Tu equipaje' })
  await expect(g).toContainText('1 de 1')
  await expect(g.getByRole('button', { name: 'Listo' })).toBeVisible()
  await expect(g.getByRole('button', { name: 'Atrás' })).toHaveCount(0)
})

test('si se va a mitad de camino, sigue donde quedó', async ({ page }) => {
  const email = mailNuevo()
  await entrar(page, email)
  const url = await nuevoViaje(page)
  await fijarVistos(page, email, null)
  await page.reload()
  await expect(page.getByRole('alertdialog', { name: 'Empezá por acá' })).toBeVisible()
  await page.goto(`${url}/dias`)
  await page.goto(url)
  await expect(page.getByRole('alertdialog', { name: 'Días' })).toContainText('1 de 4')
})

test('durante el viaje sale en Hoy, sin el paso de la reserva', async ({ page }) => {
  const hoy = new Date()
  const enTres = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 3)
  const email = mailNuevo()
  await entrar(page, email)
  const url = await nuevoViaje(page, { desde: hoy.toLocaleDateString('sv-SE'), hasta: enTres.toLocaleDateString('sv-SE') })
  await fijarVistos(page, email, null)
  await page.goto(`${url}/hoy`)
  await expect(page.getByRole('alertdialog', { name: 'Días' })).toContainText('1 de 4')
})

test('lo visto queda en la cuenta: en otro dispositivo sale solo lo que falta', async ({ page, browser }) => {
  const email = mailNuevo()
  await entrar(page, email)
  const url = await nuevoViaje(page)
  await fijarVistos(page, email, null)
  await page.reload()
  for (const titulo of ['Empezá por acá', 'Días', 'Reservas']) {
    await page.getByRole('alertdialog', { name: titulo }).getByRole('button', { name: 'Siguiente' }).click()
  }
  await expect(page.getByRole('alertdialog', { name: 'Pagos' })).toBeVisible()
  await expect.poll(() => enLaCuenta(email).visita).toEqual(['reserva', 'dias', 'reservas', 'pagos'])
  expect(enLaCuenta(email).full_name).toBe('Caro') // guardar lo visto no pisa el nombre

  const viejo = await codigoDelMail(email)
  // otro dispositivo, sin nada guardado: sin esto hereda la copia de "todo visto" de la config
  const otro = await browser.newContext({ baseURL: 'http://localhost:3000', storageState: { cookies: [], origins: [] } })
  const p = await otro.newPage()
  await p.goto('/login')
  await p.getByLabel('Tu mail').fill(email)
  await p.getByRole('button', { name: 'Mandame el código' }).click()
  await p.getByLabel('El código que te llega').fill(await codigoDelMail(email, viejo))
  await p.waitForURL((u) => u.pathname !== '/login')
  await p.goto(url)
  await expect(p.getByRole('alertdialog', { name: 'Tu equipaje' })).toContainText('1 de 1')
  await otro.close()
})

test('Saltar en Hoy apaga también el paso del Resumen', async ({ page }) => {
  const hoy = new Date()
  const enTres = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 3)
  const email = mailNuevo()
  await entrar(page, email)
  const url = await nuevoViaje(page, { desde: hoy.toLocaleDateString('sv-SE'), hasta: enTres.toLocaleDateString('sv-SE') })
  await fijarVistos(page, email, null)
  await page.goto(`${url}/hoy`)
  await globo(page).getByRole('button', { name: 'Saltar' }).click()
  await expect(globo(page)).toHaveCount(0)
  await expect.poll(() => enLaCuenta(email).visita?.toSorted()).toEqual(PASOS.map((p) => p.id).toSorted()) // el orden no importa
  await page.goto(url)
  await expect(page.getByRole('link', { name: 'Agregá una reserva' })).toBeVisible()
  await page.waitForTimeout(1500) // que no salga es esperar a que no salga
  await expect(globo(page)).toHaveCount(0)
})
