import { createStore, del, getMany, keys, set, type UseStore } from 'idb-keyval'
import type { Pendiente } from '@/lib/gastosViaje'
import { CLAVE_REGISTRO, type Registro } from '@/lib/sinConexion'

export const EVENTO_COLA = 'talon-gastos'

// al primer uso y no al importar: el módulo también se carga en el servidor y en los tests, sin IndexedDB
let almacen: UseStore | null = null
const tienda = () => (almacen ??= createStore('talon', 'gastos'))
const avisar = () => window.dispatchEvent(new Event(EVENTO_COLA))

export async function guardarPendiente(p: Pendiente): Promise<void> {
  await set(p.id, p, tienda())
  avisar()
}

export async function leerPendientes(): Promise<Pendiente[]> {
  const ids = await keys<string>(tienda())
  return (await getMany<Pendiente>(ids, tienda())).filter((p): p is Pendiente => !!p)
}

export async function quitarPendiente(id: string): Promise<void> {
  await del(id, tienda())
  avisar()
}

export async function borrarPendientesDe(usuarioId: string): Promise<void> {
  for (const p of await leerPendientes()) if (p.usuarioId === usuarioId) await del(p.id, tienda())
  avisar()
}

type Fila = Pendiente['fila'] & { viaje_id: string }
export type ApiSubida = {
  subirFoto(ruta: string, foto: Blob): Promise<{ error: { statusCode?: string; message: string } | null }>
  insertar(fila: Fila & { creado_en: string }): Promise<{ error: { code?: string; message: string } | null }>
  actualizar(fila: Fila): Promise<{ error: { code?: string; message: string } | null }>
}
type ErrorSubida = { code?: string; statusCode?: string; message: string }

/** Por qué la base no va a aceptar nunca este gasto. null: es pasajero (sin red, sesión por renovar) y se reintenta. */
export function motivoDe(e: ErrorSubida): string | null {
  if (e.code === '42501' || e.statusCode === '403') return 'Ya no tenés permiso en este viaje.'
  if (e.code === '23503') return 'Quien pagó ya no está en el viaje.'
  if (e.code === '23514' || e.code === '22P02') return 'Algún dato no es válido. Revisalo.'
  if (e.statusCode === '413') return 'La foto es muy pesada.'
  return null
}

export type Resultado = { tipo: 'subido' } | { tipo: 'reintentar' } | { tipo: 'rechazado'; motivo: string }
const falla = (e: ErrorSubida): Resultado => { const motivo = motivoDe(e); return motivo ? { tipo: 'rechazado', motivo } : { tipo: 'reintentar' } }

/** Foto, después la fila. Se puede repetir sin romper nada: lo que ya está subido cuenta como hecho. */
export async function subirUno(p: Pendiente, api: ApiSubida): Promise<Resultado> {
  const { ticket_ruta } = p.fila
  if (p.foto && ticket_ruta) {
    const { error } = await api.subirFoto(ticket_ruta, p.foto)
    if (error && error.statusCode !== '409' && !/already exists/i.test(error.message)) return falla(error)
  }
  const fila = { ...p.fila, viaje_id: p.viajeId }
  // la hora en que se anotó y no la de subida: lo anotado a la mañana sin señal no pasa al final de su día
  let { error } = await api.insertar({ ...fila, creado_en: new Date(p.creadoEn).toISOString() })
  if (error?.code === '23505') ({ error } = await api.actualizar(fila))
  return error ? falla(error) : { tipo: 'subido' }
}

/** Ids de lo ya subido que la copia completa más nueva ya trae: ahí la cola deja de hacer falta. */
export function limpiarSubidos(ps: Pendiente[], copiaEn: number | null): string[] {
  return ps.filter((p) => p.subidoEn !== null && copiaEn !== null && copiaEn > p.subidoEn).map((p) => p.id)
}

/** Cada pedido con tope de 20 s: con una rayita de señal colgaría el candado (y con él editar o deshacer) hasta que iOS corte, al minuto.
 *  Cortarlo es seguro: el reintento repite pasos que ya cuentan como hechos (409, 23505). */
export function conTope(api: ApiSubida): ApiSubida {
  const tope = <R>(pedido: Promise<R>): Promise<R | { error: { message: string } }> => {
    let reloj: ReturnType<typeof setTimeout> | undefined
    const agotado = new Promise<{ error: { message: string } }>((ok) => { reloj = setTimeout(ok, 20_000, { error: { message: 'tiempo agotado' } }) })
    return Promise.race([pedido, agotado]).finally(() => clearTimeout(reloj))
  }
  return {
    subirFoto: (ruta, foto) => tope(api.subirFoto(ruta, foto)),
    insertar: (fila) => tope(api.insertar(fila)),
    actualizar: (fila) => tope(api.actualizar(fila)),
  }
}

async function apiReal(): Promise<ApiSubida> {
  const { crearClienteNavegador } = await import('@/lib/supabase/client')
  const supabase = crearClienteNavegador()
  return conTope({
    subirFoto: async (ruta, foto) => ({ error: (await supabase.storage.from('adjuntos').upload(ruta, foto, { contentType: foto.type })).error as ErrorSubida | null }),
    insertar: async (fila) => ({ error: (await supabase.from('gastos_viaje').insert(fila)).error }),
    actualizar: async (fila) => ({ error: (await supabase.from('gastos_viaje').update(fila).eq('id', fila.id)).error }),
  })
}

const registro = (): Registro | null => {
  try { return JSON.parse(localStorage.getItem(CLAVE_REGISTRO) ?? 'null') } catch { return null }
}

/** Qué escribir al volver de subir `subida`: null si no hay que tocar nada (la borraron o la editaron mientras subía). */
export function resultadoAGuardar(subida: Pendiente, guardada: Pendiente | undefined, r: Exclude<Resultado, { tipo: 'reintentar' }>): Pendiente | null {
  if (!guardada || JSON.stringify(guardada.fila) !== JSON.stringify(subida.fila)) return null
  return r.tipo === 'subido' ? { ...guardada, foto: null, subidoEn: Date.now() } : { ...guardada, error: r.motivo }
}

/** Lo que le toca subir a la cuenta abierta, del más viejo al más nuevo: sin lo de otras cuentas, lo ya subido, lo rechazado ni lo ya intentado. */
export function aSubir(ps: Pendiente[], usuarioId: string, intentados = new Set<string>()): Pendiente[] {
  return ps.filter((p) => p.usuarioId === usuarioId && p.subidoEn === null && p.error === null && !intentados.has(p.id))
    .sort((a, b) => a.creadoEn - b.creadoEn)
}

async function vuelta(usuarioId: string): Promise<boolean> {
  const api = await apiReal()
  const intentados = new Set<string>()
  let subio = false
  // se vuelve a leer la cola hasta que no aparezca nada nuevo: lo anotado durante la vuelta no se pierde
  for (;;) {
    const nuevos = aSubir(await leerPendientes(), usuarioId, intentados)
    if (!nuevos.length) break
    for (const p of nuevos) {
      intentados.add(p.id)
      const r = await subirUno(p, api)
      if (r.tipo === 'reintentar') return limpiar(subio)
      const nueva = resultadoAGuardar(p, (await leerPendientes()).find((x) => x.id === p.id), r)
      if (nueva) await guardarPendiente(nueva)
      subio ||= r.tipo === 'subido'
    }
  }
  return limpiar(subio)
}

async function limpiar(subio: boolean): Promise<boolean> {
  for (const id of limpiarSubidos(await leerPendientes(), registro()?.en ?? null)) await quitarPendiente(id)
  return subio
}

const NOMBRE_CANDADO = 'talon-subir-gastos'
let cadena: Promise<unknown> = Promise.resolve()
let ocupado = false

/** Espera el candado de la cola y corre `fn` a solas. Editar o borrar un gasto en cola va acá adentro. */
export function conCandado<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(NOMBRE_CANDADO, fn) as Promise<T>
  // sin navigator.locks se ordena solo dentro de la pestaña
  const r = cadena.then(async () => { ocupado = true; try { return await fn() } finally { ocupado = false } })
  cadena = r.catch(() => {})
  return r
}

/** Sube lo que espera en la cola. Una sola vuelta a la vez, también entre pestañas. true si subió al menos uno. */
export async function subirPendientes(usuarioId: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return (await navigator.locks.request(NOMBRE_CANDADO, { ifAvailable: true }, async (lock) => (lock ? vuelta(usuarioId) : false))) as boolean
  }
  // shortcut: sin navigator.locks solo se frena dentro de la pestaña; en iOS viejo dos pestañas podrían repetir un intento, que es inofensivo (23505/409)
  if (ocupado) return false
  return conCandado(() => vuelta(usuarioId))
}

export const avisoSinSubir = (n: number) =>
  `${n === 1 ? 'Tenés 1 gasto que todavía no se subió' : `Tenés ${n} gastos que todavía no se subieron`}. Esperá a tener buena señal y probá de nuevo.`

/** Antes de salir o borrar: espera la vuelta en marcha, sube lo pendiente (tope de 5 s) y devuelve lo que sigue sin subir de esa cuenta. */
export async function subirAntesDeSalir(usuarioId: string): Promise<Pendiente[]> {
  // primero espera la vuelta que ya esté en marcha (subirPendientes no espera: la saltea); si falla, igual se cuentan los que quedan
  const subir = async () => { await conCandado(async () => {}); return subirPendientes(usuarioId) }
  await Promise.race([subir().catch(() => false), new Promise((ok) => setTimeout(ok, 5000, false))])
  return (await leerPendientes()).filter((p) => p.usuarioId === usuarioId && p.subidoEn === null)
}
