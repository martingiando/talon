import { expect, test, type Page, type Route } from '@playwright/test'
import { entrar, mailNuevo, nuevoViaje } from './ayudantes'

const esAccion = (r: { method(): string; headers(): Record<string, string> }) => r.method() === 'POST' && !!r.headers()['next-action']

/** Cuenta las respuestas de las Server Actions: las acciones van en fila, así que esperar "la próxima" puede agarrar la de antes. */
function contarAcciones(page: Page) {
  let n = 0
  page.on('response', (r) => { if (esAccion(r.request())) n++ })
  return (total: number) => expect.poll(() => n).toBe(total)
}

test('la valija: agregar, tildar, editar y borrar', async ({ page }) => {
  await entrar(page, mailNuevo())
  await nuevoViaje(page)
  const hasta = contarAcciones(page)
  await page.getByRole('link', { name: 'Tu valija' }).click()
  await expect(page.getByRole('heading', { name: 'Valija' })).toBeVisible()
  await expect(page.getByText('Solo la ves vos.')).toBeVisible()
  const vacia = page.getByText('Anotá lo que tenés que llevar y tildalo cuando lo guardes.')
  await expect(vacia).toBeVisible()

  // dos Enter seguidos, sin esperar: quedan los dos, en orden, y el campo sigue listo
  const campo = page.getByRole('textbox', { name: 'Agregá algo para llevar' })
  await campo.fill('Lentes')
  await campo.press('Enter')
  await campo.fill('Cámara de fotos')
  await campo.press('Enter')
  await expect(campo).toHaveValue('')
  await expect(campo).toBeFocused()
  await expect(page.getByRole('checkbox')).toHaveCount(2)
  expect(await page.getByRole('checkbox').evaluateAll((cs) => cs.map((c) => c.getAttribute('aria-label')))).toEqual(['Lentes', 'Cámara de fotos'])
  await expect(page.getByText('Te faltan 2 de 2')).toBeVisible()
  await hasta(2)
  await expect(vacia).toBeHidden()

  await page.getByRole('checkbox', { name: 'Lentes' }).check()
  await hasta(3)
  await expect(page.getByText('Te falta 1 de 2')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toBeChecked()

  const texto = page.getByRole('textbox', { name: 'Texto de Cámara de fotos' })
  await texto.fill('Cámara y cargador')
  await texto.press('Enter')
  await hasta(4)
  await page.reload()
  const editado = page.getByRole('textbox', { name: 'Texto de Cámara y cargador' })
  await expect(editado).toHaveValue('Cámara y cargador')
  // vacío no se guarda, y Escape vuelve al anterior
  await editado.fill('')
  await editado.blur()
  await expect(editado).toHaveValue('Cámara y cargador')
  await editado.fill('Otra cosa')
  await editado.press('Escape')
  await expect(editado).toHaveValue('Cámara y cargador')

  await page.getByRole('checkbox', { name: 'Cámara y cargador' }).check()
  await hasta(5)
  await expect(page.getByText('Está todo')).toBeVisible()

  await page.getByRole('button', { name: 'Borrar Lentes' }).click()
  // el foco no se pierde: pasa al renglón que sigue
  await expect(page.getByRole('checkbox', { name: 'Cámara y cargador' })).toBeFocused()
  await hasta(6)
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toHaveCount(0)
  await expect(page.getByRole('checkbox')).toHaveCount(1)
  // sin renglón que siga, al campo para agregar
  await page.getByRole('button', { name: 'Borrar Cámara y cargador' }).click()
  await expect(campo).toBeFocused()
  await hasta(7)
})

test('si falla al agregar, lo escrito vuelve al campo', async ({ page }) => {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  await page.goto(`${viaje}/valija`)
  const cortar = async (route: Route) => (esAccion(route.request()) ? route.abort() : route.continue())
  await page.route('**/*', cortar)
  const campo = page.getByRole('textbox', { name: 'Agregá algo para llevar' })
  await campo.fill('Protector solar')
  await campo.press('Enter')
  await expect(page.getByText('No pudimos guardar. Probá de nuevo.')).toBeVisible()
  await expect(campo).toHaveValue('Protector solar')
  await expect(page.getByRole('checkbox')).toHaveCount(0)
})

test('lo que se borró desde otro teléfono se va de la pantalla al tocarlo', async ({ page, context }) => {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  await page.goto(`${viaje}/valija`)
  const hasta = contarAcciones(page)
  const campo = page.getByRole('textbox', { name: 'Agregá algo para llevar' })
  await campo.fill('Lentes')
  await campo.press('Enter')
  await hasta(1)
  // el otro teléfono de la misma persona: misma sesión
  const otro = await context.newPage()
  const hastaOtro = contarAcciones(otro)
  await otro.goto(`${viaje}/valija`)
  await otro.getByRole('button', { name: 'Borrar Lentes' }).click()
  await hastaOtro(1)

  await page.getByRole('checkbox', { name: 'Lentes' }).check()
  await expect(page.getByText('Eso ya no está en tu valija.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toHaveCount(0)
})
