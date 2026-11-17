import { expect, test, type Page, type Route } from '@playwright/test'
import { entrar, mailNuevo, nuevoViaje } from './ayudantes'

const esAccion = (r: { method(): string; headers(): Record<string, string> }) => r.method() === 'POST' && !!r.headers()['next-action']

/** Cuenta las respuestas de las Server Actions: las acciones van en fila, así que esperar "la próxima" puede agarrar la de antes. */
function contarAcciones(page: Page) {
  let n = 0
  page.on('response', (r) => { if (esAccion(r.request())) n++ })
  return (total: number) => expect.poll(() => n).toBe(total)
}

/** La sección con ese nombre exacto: "Valija" no es "Valija 2". */
const seccion = (page: Page, nombre: string) =>
  page.locator('details.seccion').filter({ has: page.locator('summary').getByText(nombre, { exact: true }) })

async function abrir(page: Page, nombre: string) {
  const s = seccion(page, nombre)
  if ((await s.getAttribute('open')) === null) await s.locator('summary').click()
  await expect(s).toHaveAttribute('open', '')
}

test('el equipaje: las cuatro de entrada, agregar, tildar, editar y borrar', async ({ page }) => {
  await entrar(page, mailNuevo())
  await nuevoViaje(page)
  const hasta = contarAcciones(page)
  await page.getByRole('link', { name: 'Tu equipaje' }).click()
  await expect(page.getByRole('heading', { name: 'Organizá tu equipaje' })).toBeVisible()
  await expect(page.getByText('Solo lo ves vos.')).toBeVisible()
  // las cuatro de entrada, en orden y cerradas
  await expect(page.locator('details.seccion summary .nombre')).toHaveText(['Documentación', 'Bolso de mano', 'Carry on', 'Valija'])
  await expect(page.locator('details.seccion[open]')).toHaveCount(0)

  const valija = seccion(page, 'Valija')
  await abrir(page, 'Valija')
  await expect(valija.getByText('Anotá lo que va acá y tildalo cuando lo guardes.')).toBeVisible()

  // dos Enter seguidos, sin esperar: quedan los dos, en orden, y el campo sigue listo
  const campo = page.getByRole('textbox', { name: 'Agregá algo para llevar en Valija' })
  await campo.fill('Lentes')
  await campo.press('Enter')
  await campo.fill('Cámara de fotos')
  await campo.press('Enter')
  await expect(campo).toHaveValue('')
  await expect(campo).toBeFocused()
  await expect(valija.getByRole('checkbox')).toHaveCount(2)
  expect(await valija.getByRole('checkbox').evaluateAll((cs) => cs.map((c) => c.getAttribute('aria-label')))).toEqual(['Lentes', 'Cámara de fotos'])
  await expect(valija.locator('summary')).toContainText('Faltan 2 de 2')
  await expect(page.getByText('Te faltan 2 de 2', { exact: true })).toBeVisible()
  await hasta(2)

  await page.getByRole('checkbox', { name: 'Lentes' }).check()
  await hasta(3)
  await expect(valija.locator('summary')).toContainText('Falta 1 de 2')
  await expect(page.getByText('Te falta 1 de 2', { exact: true })).toBeVisible()
  // al volver, todo cerrado
  await page.reload()
  await expect(page.locator('details.seccion[open]')).toHaveCount(0)
  await abrir(page, 'Valija')
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toBeChecked()

  const texto = page.getByRole('textbox', { name: 'Texto de Cámara de fotos' })
  await texto.fill('Cámara y cargador')
  await texto.press('Enter')
  await hasta(4)
  await page.reload()
  await abrir(page, 'Valija')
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
  await expect(valija.locator('summary')).toContainText('Está todo')

  // abrir otra no cierra la que estaba abierta
  await abrir(page, 'Bolso de mano')
  const bolso = page.getByRole('textbox', { name: 'Agregá algo para llevar en Bolso de mano' })
  await bolso.fill('Auriculares')
  await bolso.press('Enter')
  await hasta(6)
  await expect(valija).toHaveAttribute('open', '')
  await expect(seccion(page, 'Bolso de mano').locator('summary')).toContainText('Falta 1 de 1')
  await expect(page.getByText('Te falta 1 de 3', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Borrar Lentes' }).click()
  // el foco no se pierde: pasa al renglón que sigue
  await expect(page.getByRole('checkbox', { name: 'Cámara y cargador' })).toBeFocused()
  await hasta(7)
  await page.reload()
  await abrir(page, 'Valija')
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toHaveCount(0)
  await expect(valija.getByRole('checkbox')).toHaveCount(1)
  // sin renglón que siga, al campo para agregar de esa sección
  await page.getByRole('button', { name: 'Borrar Cámara y cargador' }).click()
  await expect(campo).toBeFocused()
  await hasta(8)
})

test('sumar, renombrar y borrar equipaje', async ({ page }) => {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  await page.goto(`${viaje}/valija`)
  const hasta = contarAcciones(page)

  // cancelar no pierde el foco: vuelve al botón
  const sumar = page.getByRole('button', { name: 'Sumar equipaje' })
  await sumar.click()
  await page.getByRole('textbox', { name: 'Nombre del equipaje' }).press('Escape')
  await expect(sumar).toBeFocused()
  await sumar.click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(sumar).toBeFocused()

  await sumar.click()
  const nombre = page.getByRole('textbox', { name: 'Nombre del equipaje' })
  await nombre.fill('Bolso de ski')
  await nombre.press('Enter')
  const ski = seccion(page, 'Bolso de ski')
  await expect(ski).toHaveAttribute('open', '')
  await expect(page.locator('details.seccion summary .nombre').last()).toHaveText('Bolso de ski')
  const campoSki = page.getByRole('textbox', { name: 'Agregá algo para llevar en Bolso de ski' })
  await expect(campoSki).toBeFocused()
  // enseguida, sin esperar a que se guarde la sección
  await campoSki.fill('Antiparras')
  await campoSki.press('Enter')
  await hasta(2)
  await page.reload()
  await abrir(page, 'Bolso de ski')
  await expect(ski.getByRole('checkbox', { name: 'Antiparras' })).toHaveCount(1)

  await ski.getByRole('button', { name: 'Cambiar el nombre de Bolso de ski' }).click()
  const renombre = page.getByRole('textbox', { name: 'Nombre de Bolso de ski' })
  await expect(renombre).toHaveValue('Bolso de ski')
  await renombre.fill('Bolso de snowboard')
  await renombre.press('Enter')
  await hasta(3)
  const snow = seccion(page, 'Bolso de snowboard')
  await expect(snow).toHaveCount(1)
  // el foco vuelve al botón que abrió el campo
  await expect(snow.getByRole('button', { name: 'Cambiar el nombre de Bolso de snowboard' })).toBeFocused()
  await page.reload()
  await expect(snow).toHaveCount(1)
  // un nombre vacío no se guarda
  await abrir(page, 'Bolso de snowboard')
  await snow.getByRole('button', { name: 'Cambiar el nombre de Bolso de snowboard' }).click()
  await page.getByRole('textbox', { name: 'Nombre de Bolso de snowboard' }).fill('')
  await snow.getByRole('button', { name: 'Guardar' }).click()
  await expect(snow.locator('summary')).toBeVisible()
  await expect(snow.getByRole('button', { name: 'Cambiar el nombre de Bolso de snowboard' })).toBeFocused()
  // Cancelar, también
  await snow.getByRole('button', { name: 'Cambiar el nombre de Bolso de snowboard' }).click()
  await snow.getByRole('button', { name: 'Cancelar' }).click()
  await expect(snow.getByRole('button', { name: 'Cambiar el nombre de Bolso de snowboard' })).toBeFocused()

  // vacía: se borra sin preguntar, y el foco pasa a la que sigue
  await abrir(page, 'Carry on')
  await page.getByRole('button', { name: 'Borrar Carry on' }).click()
  await expect(seccion(page, 'Carry on')).toHaveCount(0)
  await expect(seccion(page, 'Valija').locator('summary')).toBeFocused()
  await hasta(4)

  // con cosas: pregunta antes
  await snow.getByRole('button', { name: 'Borrar Bolso de snowboard' }).click()
  const hoja = page.getByRole('dialog')
  await expect(hoja.getByText('¿Borrar Bolso de snowboard con la cosa que tiene?')).toBeVisible()
  await hoja.getByRole('button', { name: 'Borrar', exact: true }).click()
  await expect(snow).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Sumar equipaje' })).toBeFocused()
  await hasta(5)
  await page.reload()
  await expect(snow).toHaveCount(0)
})

test('si falla, lo escrito vuelve al campo', async ({ page }) => {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  await page.goto(`${viaje}/valija`)
  await abrir(page, 'Valija')
  const cortar = async (route: Route) => (esAccion(route.request()) ? route.abort() : route.continue())
  await page.route('**/*', cortar)
  const campo = page.getByRole('textbox', { name: 'Agregá algo para llevar en Valija' })
  await campo.fill('Protector solar')
  await campo.press('Enter')
  // el aviso va en la sección, al lado del campo: abajo de todo, con el teclado arriba, no se ve
  await expect(seccion(page, 'Valija').getByText('No pudimos guardar. Probá de nuevo.')).toBeVisible()
  await expect(campo).toHaveValue('Protector solar')
  await expect(page.getByRole('checkbox')).toHaveCount(0)

  await page.getByRole('button', { name: 'Sumar equipaje' }).click()
  const nombre = page.getByRole('textbox', { name: 'Nombre del equipaje' })
  await nombre.fill('Valija 2')
  await nombre.press('Enter')
  await expect(page.getByText('No pudimos guardar. Probá de nuevo.')).toBeVisible()
  await expect(nombre).toHaveValue('Valija 2')
  await expect(seccion(page, 'Valija 2')).toHaveCount(0)
})

test('lo que se borró desde otro teléfono se va de la pantalla al tocarlo', async ({ page, context }) => {
  await entrar(page, mailNuevo())
  const viaje = await nuevoViaje(page)
  await page.goto(`${viaje}/valija`)
  const hasta = contarAcciones(page)
  await abrir(page, 'Valija')
  const campo = page.getByRole('textbox', { name: 'Agregá algo para llevar en Valija' })
  await campo.fill('Lentes')
  await campo.press('Enter')
  await hasta(1)
  // el otro teléfono de la misma persona: misma sesión
  const otro = await context.newPage()
  const hastaOtro = contarAcciones(otro)
  await otro.goto(`${viaje}/valija`)
  await abrir(otro, 'Valija')
  await otro.getByRole('button', { name: 'Borrar Lentes' }).click()
  await hastaOtro(1)

  await page.getByRole('checkbox', { name: 'Lentes' }).check()
  await expect(page.getByText('Eso ya no está en tu valija.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Lentes' })).toHaveCount(0)

  // agregar en una sección que ya no está (cada aviso pone la pantalla al día: se borra recién ahora)
  await abrir(page, 'Documentación')
  await abrir(page, 'Carry on')
  await abrir(otro, 'Documentación')
  await otro.getByRole('button', { name: 'Borrar Documentación' }).click()
  await hastaOtro(2)
  const doc = page.getByRole('textbox', { name: 'Agregá algo para llevar en Documentación' })
  await doc.fill('Pasaporte')
  await doc.press('Enter')
  await expect(seccion(page, 'Documentación')).toHaveCount(0)
  await expect(page.getByText('Eso ya no está en tu valija.')).toBeVisible()

  // renombrar una sección que ya no está
  await abrir(otro, 'Carry on')
  await otro.getByRole('button', { name: 'Borrar Carry on' }).click()
  await hastaOtro(3)
  await abrir(page, 'Carry on')
  await page.getByRole('button', { name: 'Cambiar el nombre de Carry on' }).click()
  const renombre = page.getByRole('textbox', { name: 'Nombre de Carry on' })
  await renombre.fill('Mochila')
  await renombre.press('Enter')
  await expect(page.getByText('Esa sección ya no está.')).toBeVisible()
  await expect(seccion(page, 'Carry on')).toHaveCount(0)
  await expect(seccion(page, 'Mochila')).toHaveCount(0)
})
