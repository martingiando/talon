// Viaje de prueba para probar Hoy en el iPhone: node scripts/prueba-hoy.mjs crear|borrar
// Copia el viaje real corrido para que hoy (fecha del dispositivo) caiga en el día 3. No toca el real.
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const REAL = '0a4bcd7e-6f0f-4a05-a567-55fe1ddcdc83'
const NOMBRE = 'Prueba Hoy'
const URL_APP = 'http://127.0.0.1:3000' // la red local se dio de baja: se abre en la compu

// Las claves se leen en memoria y nunca se imprimen.
const env = Object.fromEntries(
  execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8', shell: process.platform === 'win32' })
    .split(/\r?\n/)
    .map((l) => l.match(/^(\w+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
)
if (!env.API_URL || !env.SERVICE_ROLE_KEY || !env.ANON_KEY || !env.JWT_SECRET) throw new Error('supabase status no dio las claves')
const svc = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
// Los triggers de reservas corren con el rol de quien escribe, y service_role no entra al esquema privado:
// se escribe como el organizador del real (un JWT firmado en memoria), con las mismas reglas que la app.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const comoUsuario = (sub) => {
  const t = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1e3) + 600 })}`
  const jwt = `${t}.${createHmac('sha256', env.JWT_SECRET).update(t).digest('base64url')}`
  return createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } })
}
let db
const entrarComoOrganizador = async () => {
  db = comoUsuario(ok(await svc.from('viajes').select('creado_por').eq('id', REAL).single(), 'leer el organizador').creado_por)
}

const ok = ({ data, error }, que) => {
  if (error) throw new Error(`${que}: ${error.message}`)
  return data
}
const dia = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5
const correr = (s, d) => new Date((dia(s) + d) * 864e5).toISOString().slice(0, 10) + s.slice(10)
// Corre cualquier texto con forma YYYY-MM-DD… , también dentro de detalles.
const correrTodo = (v, d) =>
  typeof v === 'string' ? (/^\d{4}-\d{2}-\d{2}/.test(v) ? correr(v, d) : v)
  : Array.isArray(v) ? v.map((x) => correrTodo(x, d))
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, correrTodo(x, d)]))
  : v

const pruebas = async () =>
  ok(await db.from('viajes').select('id').eq('nombre', NOMBRE).neq('id', REAL), 'buscar viajes de prueba')

async function crear() {
  await entrarComoOrganizador()
  if ((await pruebas()).length) throw new Error('Ya existe: corré borrar primero')
  const real = ok(await db.from('viajes').select('*').eq('id', REAL).single(), 'leer el viaje real')
  const hoy = new Date()
  const hoyLocal = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`
  const d = dia(hoyLocal) - 2 - dia(real.inicio)

  // Sin .select(): el organizador recién existe después del trigger.
  const viaje = crypto.randomUUID()
  ok(
    await db.from('viajes').insert({
      id: viaje, nombre: NOMBRE, destino: real.destino, moneda: real.moneda, creado_por: real.creado_por,
      inicio: correr(real.inicio, d), fin: correr(real.fin, d),
    }), 'crear el viaje')
  if (viaje === REAL) throw new Error('id inesperado')

  // El trigger ya sumó al organizador: se le copia el nombre y se suman los demás.
  const ints = ok(await db.from('integrantes').select('usuario_id,nombre,rol').eq('viaje_id', REAL), 'leer integrantes')
  for (const i of ints) {
    const e = ok(await svc.from('integrantes').select('id').eq('viaje_id', viaje).eq('usuario_id', i.usuario_id), 'buscar integrante')
    if (e.length) ok(await svc.from('integrantes').update({ nombre: i.nombre }).eq('id', e[0].id), 'copiar nombre')
    else ok(await svc.from('integrantes').insert({ viaje_id: viaje, ...i }), 'sumar integrante')
  }

  const reales = ok(await db.from('reservas').select('*').eq('viaje_id', REAL), 'leer reservas')
  const ids = new Map(reales.map((r) => [r.id, crypto.randomUUID()]))
  // Sin incluida_en primero (las reservadas adelante), después las incluidas: el trigger les hereda el estado del paquete.
  const orden = [...reales].sort((a, b) =>
    (a.incluida_en ? 1 : 0) - (b.incluida_en ? 1 : 0) || (b.estado === 'reservada') - (a.estado === 'reservada'))
  for (const r of orden) {
    const { creado_en, ...resto } = r
    ok(await db.from('reservas').insert({
      ...resto, id: ids.get(r.id), viaje_id: viaje,
      incluida_en: r.incluida_en ? ids.get(r.incluida_en) : null,
      inicio: r.inicio && correr(r.inicio, d), fin: r.fin && correr(r.fin, d),
      detalles: correrTodo(r.detalles, d),
    }), `crear reserva ${r.titulo}`)
  }
  const nuevas = ok(await db.from('reservas').select('id,estado').eq('viaje_id', viaje), 'releer reservas')
  for (const r of reales) {
    if (nuevas.find((n) => n.id === ids.get(r.id))?.estado !== r.estado)
      throw new Error(`El estado de "${r.titulo}" no quedó igual al del real`)
  }

  for (const { id, creado_en, ...p } of ok(await db.from('planes').select('*').eq('viaje_id', REAL), 'leer planes'))
    ok(await db.from('planes').insert({
      ...p, viaje_id: viaje, dia: correr(p.dia, d), reserva_id: p.reserva_id && ids.get(p.reserva_id),
    }), `crear plan ${p.titulo}`)

  for (const a of ok(await db.from('adjuntos').select('*').eq('viaje_id', REAL), 'leer adjuntos')) {
    const reserva = ids.get(a.reserva_id)
    const id = crypto.randomUUID()
    const nueva = `${viaje}/${reserva}/${id}-${a.ruta.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`
    ok(await db.storage.from('adjuntos').copy(a.ruta, nueva), 'copiar el archivo')
    ok(await db.from('adjuntos').insert({ id, viaje_id: viaje, reserva_id: reserva, ruta: nueva, nombre: a.nombre, tipo_mime: a.tipo_mime }), 'crear adjunto')
  }
  console.log(`${URL_APP}/viajes/${viaje}/hoy`)
}

async function borrar() {
  await entrarComoOrganizador()
  for (const { id } of await pruebas()) {
    if (id === REAL) throw new Error('Nunca se borra el viaje real')
    const rutas = ok(await db.from('adjuntos').select('ruta').eq('viaje_id', id), 'leer adjuntos').map((a) => a.ruta)
    const ajena = rutas.find((r) => !r.startsWith(`${id}/`))
    if (ajena) throw new Error('Un adjunto de la prueba no es de la prueba: no se borra nada')
    if (rutas.length) ok(await db.storage.from('adjuntos').remove(rutas), 'borrar de Storage')
    ok(await db.from('viajes').delete().eq('id', id).neq('id', REAL), 'borrar el viaje')
    console.log(`Borrado ${id}`)
  }
}

const accion = { crear, borrar }[process.argv[2]]
if (!accion) throw new Error('Uso: node scripts/prueba-hoy.mjs crear|borrar')
await accion()
