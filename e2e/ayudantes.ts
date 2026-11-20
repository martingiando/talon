import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { CAMPO_VISITA, CLAVE_VISITA, PASOS } from '../lib/visita'

const MAILPIT = 'http://127.0.0.1:55324'

/** Cada contexto arranca con la visita guiada vista: si no, su velo taparía la pantalla en todos los tests.
 *  Va en la config, y browser.newContext la hereda. Los tests de la visita la vacían con fijarVistos. */
export const SIN_VISITA = {
  cookies: [],
  origins: ['http://localhost:3000', 'http://localhost:3100'].map((origin) => ({
    origin,
    localStorage: [{ name: CLAVE_VISITA, value: JSON.stringify(PASOS.map((p) => p.id)) }],
  })),
}

/** Lo que ya vio de la visita, en este dispositivo y en la cuenta; null es nada. Hay que recargar o navegar para que cuente. */
export async function fijarVistos(page: Page, email: string, ids: string[] | null): Promise<void> {
  const v = ids && JSON.stringify(ids)
  psql(`update auth.users set raw_user_meta_data = raw_user_meta_data ${v ? `|| jsonb_build_object('${CAMPO_VISITA}', '${v}'::jsonb)` : `- '${CAMPO_VISITA}'`} where email = '${email}'`)
  await page.evaluate(([k, v]) => (v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v)), [CLAVE_VISITA, v] as const)
}

/** Lo que la cuenta guarda: lo visto de la visita y el nombre general. */
export function enLaCuenta(email: string): { visita?: string[]; full_name?: string } {
  return JSON.parse(psql(`select raw_user_meta_data from auth.users where email = '${email}'`))
}

export function psql(sql: string): string {
  return execFileSync('docker', ['exec', 'supabase_db_TravelApp', 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', sql]).toString().trim()
}

export function mailNuevo(): string {
  return `p${Date.now()}${Math.random().toString(36).slice(2, 8)}@talon.test`
}

/** Espera el mail en Mailpit y devuelve el HTML del último. */
export async function htmlDelMail(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const busqueda = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
    const { messages } = (await busqueda.json()) as { messages: { ID: string }[] }
    if (messages?.length) return ((await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string }).HTML
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`No llegó el mail a ${email}`)
}

/** El token falso que acepta la clave secreta de prueba de Cloudflare (la del config.toml local). */
export const TOKEN_PRUEBA = 'XXXX.DUMMY.TOKEN.XXXX'

/** La URL y la clave pública del Supabase local, de .env.local (nunca se imprimen). */
function supabaseLocal(): { url: string; clave: string } {
  const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
  return { url: env.NEXT_PUBLIC_SUPABASE_URL, clave: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY }
}
export const urlSupabase = (): string => supabaseLocal().url

/** POST directo a Supabase Auth, sin pasar por la app: como lo haría alguien de afuera. */
export function gotrue(ruta: string, cuerpo: unknown): Promise<Response> {
  const { url, clave } = supabaseLocal()
  return fetch(`${url}/auth/v1${ruta}`, { method: 'POST', headers: { apikey: clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
}

/** Espera el mail en Mailpit y devuelve el código de 6 dígitos, el que va en negrita.
 *  Con `distintoDe`, espera un código nuevo: para un segundo login con el mismo mail. */
export async function codigoDelMail(email: string, distintoDe?: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const busqueda = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
    const { messages } = (await busqueda.json()) as { messages: { ID: string }[] }
    if (messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string; Text: string }
      const codigo = /<b>(\d{6})<\/b>/.exec(msg.HTML)?.[1]
      if (codigo && codigo !== distintoDe) return codigo
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`No llegó el mail a ${email}`)
}

/** Escribe una fecha ISO en un campo de fecha de React Aria: los dígitos van en el orden de es-AR
 *  (día, mes, año y, si hay, hora y minutos). '2027-09-04T08:10' se escribe 040920270810. */
export async function ponerFecha(page: Page, etiqueta: string, valor: string, opciones: { exact?: boolean } = {}): Promise<void> {
  const [anio, mes, dia, hora, min] = valor.split(/\D/)
  await page.getByRole('group', { name: etiqueta, exact: opciones.exact }).locator('[data-type]:not([data-type=literal])').first().click() // en iOS el rol es textbox
  await page.keyboard.type([dia, mes, anio, hora, min].filter(Boolean).join(''))
}

/** Borra el año de un campo de fecha con Backspace (quedan "aaaa") y sale del campo con Tab. */
export async function borrarAnio(campo: Locator): Promise<void> {
  await campo.getByRole('spinbutton', { name: /año/i }).click()
  for (let i = 0; i < 4; i++) await campo.page().keyboard.press('Backspace')
  // Tab pasa antes por los segmentos que siguen (hora, minutos) y por el botón del calendario
  while (await campo.evaluate((c) => c.contains(document.activeElement))) await campo.page().keyboard.press('Tab')
}

/** Pide el código desde /login, lo escribe y pone el nombre general (un mail nuevo no lo tiene). */
export async function entrar(page: Page, email: string, next?: string, nombre = 'Caro'): Promise<void> {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : '/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el código' }).click()
  await page.getByText('Te mandamos un código a').waitFor()
  await page.getByLabel('El código que te llega').fill(await codigoDelMail(email)) // con 6 números entra solo
  await page.waitForURL(/\/nombre\?/)
  await page.getByLabel('Tu nombre').fill(nombre)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.waitForURL((u) => u.pathname !== '/nombre')
}

/** Alta de un viaje desde la home (ya con sesión). Devuelve la URL del viaje. */
export async function nuevoViaje(page: Page, o: { nombre?: string; desde?: string; hasta?: string } = {}): Promise<string> {
  await page.goto('/')
  await page.getByRole('link', { name: 'Creá un viaje' }).first().click()
  await page.getByLabel('Nombre').fill(o.nombre ?? 'Orlando + Miami')
  await page.getByLabel('Destino').fill('Orlando')
  await ponerFecha(page, 'Desde', o.desde ?? '2027-09-04')
  await ponerFecha(page, 'Hasta', o.hasta ?? '2027-09-18')
  await page.getByRole('button', { name: 'Creá el viaje' }).click()
  await page.waitForURL(/\/viajes\/[0-9a-f-]{36}$/)
  return page.url()
}

/** Cuántos archivos hay en el bucket de adjuntos bajo un prefijo ("<viaje>/"). */
export function objetosEnStorage(prefijo: string): number {
  if (!/^[0-9a-f-]+\/$/.test(prefijo)) throw new Error(`Prefijo inválido: ${prefijo}`)
  const sql = `select count(*) from storage.objects where bucket_id='adjuntos' and name like '${prefijo}%'`
  return Number(psql(sql))
}

/** Una fila en adjuntos cuyo archivo no está en Storage (#10): antes trababa el borrado del viaje. */
export function adjuntoSinArchivo(viajeId: string, reservaId: string): void {
  if (![viajeId, reservaId].every((x) => /^[0-9a-f-]{36}$/.test(x))) throw new Error('Id inválido')
  psql(`insert into public.adjuntos (viaje_id, reserva_id, ruta, nombre, tipo_mime) values ('${viajeId}', '${reservaId}', '${viajeId}/${reservaId}/fantasma.pdf', 'fantasma.pdf', 'application/pdf')`)
}

/** La fila de alguien en "Viajan" (Integrantes): su nombre y, en tinta suave, "vos", "organiza" o "vos · organiza". */
export function fila(page: Page, nombre: string): Locator {
  return page.getByRole('region', { name: 'Viajan', exact: true }).getByRole('listitem').filter({ has: page.getByText(nombre, { exact: true }) })
}

/** Si la cuenta con ese mail sigue en auth.users. */
export function cuentaExiste(email: string): boolean {
  if (!/^p\d+[0-9a-z]+@talon\.test$/.test(email)) throw new Error(`Mail inválido: ${email}`)
  return Number(psql(`select count(*) from auth.users where email = '${email}'`)) > 0
}
