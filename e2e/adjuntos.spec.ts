import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { adjuntoSinArchivo, entrar, mailNuevo, objetosEnStorage, ponerFecha } from './ayudantes'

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
  expect(href).toMatch(/\/viajes\/[0-9a-f-]{36}\/adjuntos\/[0-9a-f-]{36}$/)
  const idViaje = viaje.split('/').pop()!
  expect(objetosEnStorage(`${idViaje}/`)).toBe(1)
  // el archivo sale con la sesión, no con una URL firmada
  const conSesion = await page.request.get(href + '/archivo')
  expect(conSesion.status()).toBe(200)
  expect(conSesion.headers()['content-type']).toContain('application/pdf')
  expect((await request.get(href + '/archivo')).headers()['content-type'] ?? '').not.toContain('application/pdf')
  // si el navegador ya lo tiene, 304 sin bajarlo; sin sesión el ETag no abre nada
  const etag = { 'If-None-Match': conSesion.headers()['etag'] }
  expect((await page.request.get(href + '/archivo', { headers: etag })).status()).toBe(304)
  expect((await request.get(href + '/archivo', { headers: etag })).status()).not.toBe(304)
  await page.getByRole('link', { name: 'voucher.pdf' }).click()
  await expect(page).toHaveURL(href)
  await expect(page.getByRole('link', { name: 'Hotel RIU' })).toBeVisible()
  await expect(page.locator('iframe[title="voucher.pdf"]')).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'Eliminá voucher.pdf' }).click()
  await expect(page.getByRole('link', { name: 'voucher.pdf' })).toHaveCount(0)
  expect(objetosEnStorage(`${idViaje}/`)).toBe(0)

  // una imagen se ve con <img>
  await page.getByLabel('Subí un voucher o QR').setInputFiles('e2e/fixtures/portada.png')
  await page.getByRole('link', { name: 'portada.png' }).click()
  await expect(page.getByRole('img', { name: 'portada.png' })).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'Eliminá portada.png' }).click()
  await expect(page.getByRole('link', { name: 'portada.png' })).toHaveCount(0)

  await page.goto(`${viaje}/editar`)
  await page.getByLabel('Subí una portada').setInputFiles('e2e/fixtures/portada.png')
  await expect(page.getByRole('img', { name: 'Portada del viaje' })).toBeVisible()
  const portada = (await page.getByRole('img', { name: 'Portada del viaje' }).getAttribute('src'))!
  expect((await request.get(portada)).status()).toBe(200)

  // una foto grande se achica antes de subir: este PNG de ruido pesa más que los 5 MB del bucket y entra igual
  const grande = await page.evaluate(async () => {
    const lienzo = Object.assign(document.createElement('canvas'), { width: 2000, height: 1000 })
    const ctx = lienzo.getContext('2d')!
    const pixeles = ctx.createImageData(2000, 1000)
    for (let i = 0; i < pixeles.data.length; i++) pixeles.data[i] = i % 4 === 3 ? 255 : Math.random() * 256
    ctx.putImageData(pixeles, 0, 0)
    const png = await new Promise<Blob>((listo) => lienzo.toBlob((b) => listo(b!), 'image/png'))
    return new Promise<string>((listo) => { const f = new FileReader(); f.onload = () => listo((f.result as string).split(',')[1]); f.readAsDataURL(png) })
  })
  expect(Buffer.from(grande, 'base64').length).toBeGreaterThan(5 * 1024 * 1024)
  await page.getByLabel('Subí una portada').setInputFiles({ name: 'grande.png', mimeType: 'image/png', buffer: Buffer.from(grande, 'base64') })
  await expect(page.getByRole('img', { name: 'Portada del viaje' })).not.toHaveAttribute('src', portada)
  await expect.poll(() => page.getByRole('img', { name: 'Portada del viaje' }).evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(1600)
  await page.goto('/')
  await expect(page.locator('a.pass img')).toBeVisible()

  await page.goto(reserva)
  await subir(page)
  expect(objetosEnStorage(`${idViaje}/`)).toBe(1) // la portada vive en otro bucket
  // un voucher con foto también se achica
  await page.getByLabel('Subí un voucher o QR').setInputFiles({ name: 'grande.png', mimeType: 'image/png', buffer: Buffer.from(grande, 'base64') })
  await expect(page.getByRole('link', { name: 'grande.jpg' })).toBeVisible()
  await page.getByRole('button', { name: 'Eliminá la reserva', exact: true }).click()
  await page.getByRole('button', { name: 'Eliminá', exact: true }).last().click()
  await expect(page).toHaveURL(/\/reservas$/)
  expect(objetosEnStorage(`${idViaje}/`)).toBe(0)

  // Ruling 14: borrar el viaje limpia Storage antes de perder los permisos
  await page.goto(reserva.replace(/\/reservas\/.*/, '/reservas/nueva'))
  await page.getByRole('link', { name: 'Alojamiento' }).click()
  await page.getByLabel('Nombre').fill('Otro')
  await page.getByLabel('Ciudad').fill('Miami')
  await page.getByRole('button', { name: 'Guardá la reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Otro' })).toBeVisible()
  await subir(page)
  expect(objetosEnStorage(`${idViaje}/`)).toBe(1)
  adjuntoSinArchivo(idViaje, page.url().split('/').pop()!) // #10: una fila sin su archivo no traba el borrado
  await page.goto(`${viaje}/editar`)
  await page.getByRole('button', { name: 'Eliminá el viaje', exact: true }).click()
  await page.getByRole('button', { name: 'Eliminá el viaje', exact: true }).last().click()
  await expect(page).toHaveURL('/')
  expect(objetosEnStorage(`${idViaje}/`)).toBe(0)
  expect((await request.get(portada)).status()).not.toBe(200)
})

test('un voucher con un nombre de archivo larguísimo se guarda igual', async ({ page }) => {
  await viajeConReserva(page)
  await page.getByLabel('Subí un voucher o QR').setInputFiles({ name: 'a'.repeat(210) + '.pdf', mimeType: 'application/pdf', buffer: readFileSync(PDF) })
  await expect(page.getByRole('link', { name: /^a{100,}/ })).toBeVisible()
})
