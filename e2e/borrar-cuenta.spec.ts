import { expect, test } from '@playwright/test'
import { cuentaExiste, entrar, fila, mailNuevo, nuevoViaje, ponerFecha, psql, SIN_VISITA } from './ayudantes'

test('borrar la cuenta pasa el viaje compartido y borra el viaje solo', async ({ page, browser }) => {
  const a = mailNuevo()
  await entrar(page, a)
  const orlando = await nuevoViaje(page)
  const salta = await nuevoViaje(page, { nombre: 'Salta', desde: '2027-02-01', hasta: '2027-02-05' })
  const saltaId = /viajes\/([0-9a-f-]{36})/.exec(salta)![1]
  await page.goto(`${orlando}/integrantes`)
  const link = await page.getByLabel('Link de invitación').inputValue()

  const ctxB = await browser.newContext({ storageState: SIN_VISITA })
  const b = await ctxB.newPage()
  const mailB = mailNuevo()
  await entrar(b, mailB, /\/invitacion\/[0-9a-f-]{36}/.exec(link)![0], 'Dani')
  await b.getByRole('button', { name: 'Unirme al viaje' }).click()
  await expect(b).toHaveURL(orlando)

  await page.goto('/nombre')
  await page.getByRole('link', { name: 'Borrar mi cuenta' }).click()
  await expect(page).toHaveURL('/nombre/borrar')
  await expect(page.getByRole('heading', { name: 'Se borran, porque estás solo' })).toBeVisible()
  await expect(page.getByText('Salta', { exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Orlando + Miami' }).getByRole('radio', { name: 'Dani' })).toBeChecked()
  await expect(page.getByText('Lo que pagaste queda en cada viaje, con tu nombre.')).toBeVisible()
  await page.getByRole('button', { name: 'Borrar mi cuenta' }).click()
  await expect(page).toHaveURL(/\/login/)
  expect(cuentaExiste(a)).toBe(false)

  await b.goto(`${orlando}/integrantes`)
  await expect(fila(b, 'Dani')).toContainText('vos · organiza')
  expect(psql(`select count(*) from viajes where id = '${saltaId}'`)).toBe('0')
  await ctxB.close()
})

test('con un gasto sin subir no deja borrar', async ({ page, context }) => {
  const a = mailNuevo()
  await entrar(page, a)
  const viaje = await nuevoViaje(page)
  await context.route('**/rest/v1/gastos_viaje*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()))
  await page.goto(`${viaje}/pagos`)
  const hoja = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Anotá un gasto del día' }).click()
  await hoja.getByLabel('Qué fue').fill('Top Golf')
  await hoja.getByLabel('Monto').fill('120')
  await ponerFecha(page, 'Día', '2027-09-11')
  await hoja.getByRole('radio', { name: 'Salidas' }).check()
  await hoja.getByRole('button', { name: 'Anotá el gasto' }).click()
  await expect(page.getByText('Gasto anotado: Top Golf, USD 120,00.')).toBeVisible()

  await page.goto('/nombre/borrar')
  await page.getByRole('button', { name: 'Borrar mi cuenta' }).click()
  await expect(page.locator('main').getByRole('alert')).toHaveText('Tenés 1 gasto que todavía no se subió. Esperá a tener buena señal y probá de nuevo.')
  await expect(page).toHaveURL('/nombre/borrar')
  expect(cuentaExiste(a)).toBe(true)
})
