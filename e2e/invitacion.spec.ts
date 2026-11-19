import { expect, test, type Locator } from '@playwright/test'
import { entrar, fila, mailNuevo, nuevoViaje, ponerFecha, SIN_VISITA } from './ayudantes'

/** Si `a` viene antes que `b` en el DOM. */
async function antes(a: Locator, b: Locator): Promise<boolean> {
  return a.evaluate((x, y) => !!(x.compareDocumentPosition(y!) & Node.DOCUMENT_POSITION_FOLLOWING), await b.elementHandle())
}

test('invitar, unirse, regenerar el link y sacar a alguien', async ({ page, browser }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await entrar(page, mailNuevo())
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill('Bariloche')
  await page.getByLabel('Destino').fill('Bariloche')
  await ponerFecha(page, 'Desde', '2027-07-10')
  await ponerFecha(page, 'Hasta', '2027-07-20')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await expect(page).toHaveURL(/\/viajes\/([0-9a-f-]{36})$/)
  const viajeId = /viajes\/([0-9a-f-]{36})/.exec(page.url())![1]

  await page.goto(`/viajes/${viajeId}/integrantes`)
  const pase = page.getByRole('heading', { name: 'Sumá a quien viaja con vos' })
  const viajan = page.getByRole('heading', { name: 'Viajan', exact: true })
  expect(await antes(pase, viajan)).toBe(true) // solo en el viaje: primero el pase

  const campo = page.getByLabel('Link de invitación')
  await expect(campo).not.toBeEditable()
  await expect(campo).toHaveValue(/^(localhost|127\.0\.0\.1):3000\/invitacion\/[0-9a-f-]{36}$/) // se ve sin https://
  await page.getByRole('button', { name: 'Copiá el link' }).click()
  await expect(page.getByRole('button', { name: 'Copiado' })).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toMatch(/^https?:\/\//) // el que se copia va completo
  expect(link.replace(/^https?:\/\//, '')).toBe(await campo.inputValue())

  await page.getByText('Cambiá tu nombre en este viaje').click()
  await expect(page.getByLabel('Tu nombre en este viaje')).toBeFocused()
  // Cancelar también saca el error: al volver a abrir no aparece uno viejo
  await page.getByLabel('Tu nombre en este viaje').fill('')
  await page.getByRole('button', { name: 'Guardá' }).click()
  await expect(page.locator('form').getByRole('alert')).toHaveText('Poné tu nombre.')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByText('Cambiá tu nombre en este viaje').click()
  await expect(page.getByLabel('Tu nombre en este viaje')).toHaveValue('Caro')
  await expect(page.locator('form').getByRole('alert')).toHaveCount(0)
  await page.getByLabel('Tu nombre en este viaje').fill('Chiari')
  await page.getByRole('button', { name: 'Guardá' }).click()
  await expect(page.getByLabel('Tu nombre en este viaje')).toBeHidden() // guardó y se plegó
  await expect(fila(page, 'Chiari')).toContainText('vos · organiza')

  const ctxB = await browser.newContext({ storageState: SIN_VISITA })
  const b = await ctxB.newPage()
  await b.goto(link)
  await expect(b).toHaveURL(/\/login\?next=/)
  await entrar(b, mailNuevo(), new URL(link).pathname, 'Dani')
  await expect(b.getByRole('heading', { name: 'Te invitaron a un viaje' })).toBeVisible()
  await expect(b.getByText('Bariloche', { exact: true })).toBeVisible()
  // abrir el link no te suma: hace falta tocar el botón
  expect((await b.goto(`/viajes/${viajeId}`))?.status()).toBe(404)
  await b.goto(link)
  await b.getByRole('button', { name: 'Unirme al viaje' }).click()
  await expect(b).toHaveURL(new RegExp(`/viajes/${viajeId}$`))
  await b.goto(link) // ya integrante: va directo al viaje
  await expect(b).toHaveURL(new RegExp(`/viajes/${viajeId}$`))
  await b.goto(`/viajes/${viajeId}/integrantes`)
  await expect(b.getByRole('region', { name: 'Viajan', exact: true }).getByRole('listitem')).toHaveCount(2)
  await expect(fila(b, 'Dani')).toContainText('vos') // se sumó con su nombre general
  await expect(fila(b, 'Dani')).not.toContainText('organiza')
  await expect(fila(b, 'Chiari')).toContainText('organiza')
  await expect(b.getByRole('heading', { name: 'Sumá a quien viaja con vos' })).toHaveCount(0) // quien no organiza no invita
  await expect(b.getByLabel('Link de invitación')).toHaveCount(0)
  await b.getByText('Cambiá tu nombre en este viaje').click()
  await b.getByLabel('Tu nombre en este viaje').fill('Beto')
  await b.getByRole('button', { name: 'Guardá' }).click()
  await expect(fila(b, 'Beto')).toContainText('vos')

  await page.reload()
  await expect(page.getByText('Beto', { exact: true })).toBeVisible()
  expect(await antes(viajan, pase)).toBe(true) // con dos, primero quienes viajan
  await expect(fila(page, 'Beto').getByRole('button', { name: 'Eliminá del viaje' })).toBeVisible()
  await expect(fila(page, 'Chiari').getByRole('button', { name: 'Eliminá del viaje' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Generá un link nuevo' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Generá un link nuevo' }).click()
  await expect(campo).not.toHaveValue(link.replace(/^https?:\/\//, ''))
  const link2 = await campo.inputValue()

  const ctxB2 = await browser.newContext({ storageState: SIN_VISITA })
  const b2 = await ctxB2.newPage()
  await entrar(b2, mailNuevo(), new URL(link).pathname)
  await expect(b2).toHaveURL(/\/\?invitacion=invalida$/)

  await fila(page, 'Beto').getByRole('button', { name: 'Eliminá del viaje' }).click()
  await expect(page.getByRole('dialog', { name: /¿Eliminamos a Beto del viaje\?/ })).toContainText('El link para invitar va a cambiar.')
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminá del viaje' }).click()
  await expect(page.getByText('Beto', { exact: true })).toHaveCount(0)
  expect((await b.goto(`/viajes/${viajeId}/pagos`))?.status()).toBe(404)
  // a quien sacaron no le sirve el link que tenía
  await expect(campo).not.toHaveValue(link2)
  await b.goto(new URL(`http://${link2}`).pathname)
  await expect(b).toHaveURL(/\/\?invitacion=invalida$/)
})

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('el nombre en este viaje se guarda y queda en la fila', async ({ page, browser }) => {
    const conJs = await browser.newContext({ storageState: SIN_VISITA, javaScriptEnabled: true }) // el login y el alta del viaje van con JavaScript
    const p = await conJs.newPage()
    await entrar(p, mailNuevo())
    const viaje = await nuevoViaje(p)
    await page.context().addCookies(await conJs.cookies())
    await conJs.close()

    await page.goto(`${viaje}/integrantes`)
    await page.getByText('Cambiá tu nombre en este viaje').click() // el <details> abre sin JavaScript
    await page.getByLabel('Tu nombre en este viaje').fill('Chiari')
    await page.getByRole('button', { name: 'Guardá' }).click()
    await expect(fila(page, 'Chiari')).toContainText('vos · organiza')
    await expect(page.getByLabel('Tu nombre en este viaje')).toBeHidden() // la respuesta vuelve con el campo plegado
  })
})
