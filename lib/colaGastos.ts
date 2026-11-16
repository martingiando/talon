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
  insertar(fila: Fila): Promise<{ error: { code?: string; message: string } | null }>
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

type Resultado = { tipo: 'subido' } | { tipo: 'reintentar' } | { tipo: 'rechazado'; motivo: string }
const falla = (e: ErrorSubida): Resultado => { const motivo = motivoDe(e); return motivo ? { tipo: 'rechazado', motivo } : { tipo: 'reintentar' } }

/** Foto, después la fila. Se puede repetir sin romper nada: lo que ya está subido cuenta como hecho. */
export async function subirUno(p: Pendiente, api: ApiSubida): Promise<Resultado> {
  const { ticket_ruta } = p.fila
  if (p.foto && ticket_ruta) {
    const { error } = await api.subirFoto(ticket_ruta, p.foto)
    if (error && error.statusCode !== '409' && !/already exists/i.test(error.message)) return falla(error)
  }
  const fila = { ...p.fila, viaje_id: p.viajeId }
  let { error } = await api.insertar(fila)
  if (error?.code === '23505') ({ error } = await api.actualizar(fila))
  return error ? falla(error) : { tipo: 'subido' }
}

/** Ids de lo ya subido que la copia completa más nueva ya trae: ahí la cola deja de hacer falta. */
export function limpiarSubidos(ps: Pendiente[], copiaEn: number | null): string[] {
  return ps.filter((p) => p.subidoEn !== null && copiaEn !== null && copiaEn > p.subidoEn).map((p) => p.id)
}

async function apiReal(): Promise<ApiSubida> {
  const { crearClienteNavegador } = await import('@/lib/supabase/client')
  const supabase = crearClienteNavegador()
  return {
    subirFoto: async (ruta, foto) => ({ error: (await supabase.storage.from('adjuntos').upload(ruta, foto, { contentType: foto.type })).error as ErrorSubida | null }),
    insertar: async (fila) => ({ error: (await supabase.from('gastos_viaje').insert(fila)).error }),
    actualizar: async (fila) => ({ error: (await supabase.from('gastos_viaje').update(fila).eq('id', fila.id)).error }),
  }
}

const registro = (): Registro | null => {
  try { return JSON.parse(localStorage.getItem(CLAVE_REGISTRO) ?? 'null') } catch { return null }
}

async function vuelta(usuarioId: string): Promise<boolean> {
  const api = await apiReal()
  const todos = await leerPendientes()
  let subio = false
  const porSubir = todos.filter((p) => p.usuarioId === usuarioId && p.subidoEn === null && p.error === null)
    .sort((a, b) => a.creadoEn - b.creadoEn)
  for (const p of porSubir) {
    const r = await subirUno(p, api)
    if (r.tipo === 'reintentar') break
    await guardarPendiente(r.tipo === 'subido' ? { ...p, foto: null, subidoEn: Date.now() } : { ...p, error: r.motivo })
    subio ||= r.tipo === 'subido'
  }
  for (const id of limpiarSubidos(await leerPendientes(), registro()?.en ?? null)) await quitarPendiente(id)
  return subio
}

let enMarcha: Promise<boolean> | null = null

/** Sube lo que espera en la cola. Una sola vuelta a la vez, también entre pestañas. true si subió al menos uno. */
export async function subirPendientes(usuarioId: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return (await navigator.locks.request('talon-subir-gastos', { ifAvailable: true }, async (lock) => (lock ? vuelta(usuarioId) : false))) as boolean
  }
  // shortcut: sin navigator.locks solo se frena dentro de la pestaña; en iOS viejo dos pestañas podrían repetir un intento, que es inofensivo (23505/409)
  if (enMarcha) return false
  enMarcha = vuelta(usuarioId).finally(() => { enMarcha = null })
  return enMarcha
}
