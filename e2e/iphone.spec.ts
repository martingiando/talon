import { expect, test, type Page } from '@playwright/test'
import { PASOS } from '../lib/visita'
import { entrar, fijarVistos, mailNuevo, nuevoViaje } from './ayudantes'

// Sin esto React Aria no entra en su camino de iOS (segmentos con role textbox y sin aria-valuenow).
// Se activa después de preparar el viaje: los ayudantes escriben fechas con segmentos spinbutton.
const comoIphone = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'iPhone' }))

test('tocar el día de una fecha lo deja escribir y no abre el calendario', async ({ page }) => {
  await entrar(page, mailNuevo())
  const pagos = `${await nuevoViaje(page)}/pagos`
  await comoIphone(page)
  await page.goto(`${pagos}/gasto/nuevo`)
  await page.getByLabel('Qué es').fill('Hotel RIU')
  await page.getByLabel('Total').fill('920,23')
  await page.getByRole('button', { name: 'Guardá el gasto' }).click()
  await expect(page).toHaveURL(pagos)
  await page.locator('article', { hasText: 'Hotel RIU' }).getByRole('button', { name: 'Cargá un pago' }).click()
  const hoja = page.getByRole('dialog')
  const dia = hoja.getByRole('group', { name: 'Fecha', exact: true }).locator('[data-type=day]')
  await dia.tap()
  await expect(hoja.locator('.cal')).toBeHidden()
  await page.keyboard.type('15')
  await expect(dia).toHaveText('15')
})

test('en la hoja del plan, una hora a medio escribir se manda vacía', async ({ page }) => {
  await entrar(page, mailNuevo())
  const dias = `${await nuevoViaje(page)}/dias`
  await comoIphone(page)
  await page.goto(dias)
  await page.getByRole('button', { name: 'Agregá un plan el sáb 4 de sep' }).click()
  await page.keyboard.type('Epcot')
  await page.keyboard.press('Enter')
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByRole('row', { name: 'Epcot', exact: true }).click()
  const hoja = page.getByRole('dialog', { name: 'Editá el plan' })
  const hora = hoja.getByRole('group', { name: 'Hora (opcional)' }).locator('[data-type=hour]')
  await hora.click()
  await page.keyboard.type('0900')
  await expect(hoja.locator('[name=hora]')).toHaveValue('09:00')
  // con un segmento vacío React Aria sigue mandando la última hora completa
  await hora.click()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(hoja.locator('[name=hora]')).toHaveValue('')
})

test('la visita en el celular: el globo y lo que señala entran en la pantalla', async ({ page }) => {
  const email = mailNuevo()
  await entrar(page, email)
  await nuevoViaje(page)
  await page.setViewportSize({ width: 390, height: 500 }) // "Agregá una reserva" queda abajo: el paso 1 tiene que bajar
  await fijarVistos(page, email, null)
  await page.reload()
  for (const [i, paso] of PASOS.entries()) {
    const g = page.getByRole('alertdialog', { name: paso.titulo })
    const objetivo = page.locator(paso.objetivo)
    await expect(g).toBeInViewport({ ratio: 1 })
    await expect(objetivo).toBeInViewport({ ratio: 1 })
    if (paso.id === 'reserva') {
      // la barra es sticky: toBeInViewport no ve lo que tapa, así que se compara dónde termina la barra
      await page.waitForTimeout(500)
      const barra = (await page.locator('.bar').boundingBox())!
      expect((await objetivo.boundingBox())!.y).toBeGreaterThanOrEqual(barra.y + barra.height)
    }
    await g.getByRole('button', { name: i === PASOS.length - 1 ? 'Listo' : 'Siguiente' }).click()
  }
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
})
