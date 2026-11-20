import { expect, test } from '@playwright/test'
import { codigoDelMail, gotrue, mailNuevo, TOKEN_PRUEBA } from './ayudantes'

// #6 de la revisión de seguridad: alguien crea la cuenta con el mail de otra persona y una contraseña suya,
// antes de que esa persona entre por primera vez con su código.
test('una contraseña puesta antes de que el dueño del mail entre no sirve después', async ({ page }) => {
  const email = mailNuevo()
  const clave = 'clave-del-atacante-123'
  expect((await gotrue('/signup', { email, password: clave, gotrue_meta_security: { captcha_token: TOKEN_PRUEBA } })).ok).toBe(true)
  const delAtacante = await codigoDelMail(email) // el mail de confirmación le llega a la víctima

  await page.goto('/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await page.getByLabel('El código que te llega').fill(await codigoDelMail(email, delAtacante))
  await page.waitForURL(/\/nombre\?/)
  await page.getByLabel('Tu nombre').fill('Caro')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.waitForURL((u) => u.pathname !== '/nombre')

  // con el captcha: si no, el 400 sería por el captcha y no por la contraseña
  const r = await gotrue('/token?grant_type=password', { email, password: clave, gotrue_meta_security: { captcha_token: TOKEN_PRUEBA } })
  const cuerpo = (await r.json()) as { error_code?: string }
  expect(r.status, `respuesta con ${Object.keys(cuerpo).join(', ')}`).toBe(400) // un 200 trae la sesión: el atacante entró
  expect(cuerpo.error_code).toBe('invalid_credentials')
})
