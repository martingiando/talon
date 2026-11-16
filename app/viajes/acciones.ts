'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { leerViaje } from '@/lib/viajes'

export type EstadoViaje = { ok: false; errores: Record<string, string>; valores?: Record<string, string> } | null

const valoresDe = (form: FormData) =>
  Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>

export async function crearViaje(_prev: EstadoViaje, form: FormData): Promise<EstadoViaje> {
  const r = leerViaje(form)
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  const supabase = await crearClienteServidor()
  const id = crypto.randomUUID()
  // sin .select(): el trigger que crea al organizador corre después del insert
  const { error } = await supabase.from('viajes').insert({ id, ...r.fila })
  if (error) return { ok: false, errores: { general: 'No pudimos crear el viaje. Probá de nuevo.' }, valores: valoresDe(form) }
  redirect(`/viajes/${id}`)
}

export async function editarViaje(viajeId: string, _prev: EstadoViaje, form: FormData): Promise<EstadoViaje> {
  const r = leerViaje(form)
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from('viajes').update(r.fila).eq('id', viajeId)
  if (error) return { ok: false, errores: { general: 'No pudimos guardar los cambios. Probá de nuevo.' }, valores: valoresDe(form) }
  revalidatePath('/', 'layout') // el nombre vive en la barra del layout
  redirect(`/viajes/${viajeId}`)
}

export async function borrarViaje(viajeId: string): Promise<EstadoViaje> {
  const supabase = await crearClienteServidor()
  const usuario = await usuarioActual()
  const { data: viaje } = await supabase.from('viajes').select('creado_por, portada_ruta').eq('id', viajeId).maybeSingle()
  const error = { ok: false as const, errores: { general: 'Solo quien organiza el viaje puede eliminarlo.' } }
  if (!viaje || viaje.creado_por !== usuario?.id) return error
  // Storage antes del delete: al borrar el viaje se van sus integrantes y RLS ya no deja tocar los objetos
  const { data: adj } = await supabase.from('adjuntos').select('ruta').eq('viaje_id', viajeId)
  // RLS que niega un remove devuelve error null y menos entradas: se compara la cantidad
  const falla = { ok: false as const, errores: { general: 'No pudimos eliminar los archivos del viaje. Probá de nuevo.' } }
  for (const [bucket, rutas] of [['adjuntos', (adj ?? []).map((x) => x.ruta)], ['portadas', viaje.portada_ruta ? [viaje.portada_ruta] : []]] as const) {
    if (!rutas.length) continue
    const r = await supabase.storage.from(bucket).remove([...rutas])
    if (r.error || r.data.length !== rutas.length) return falla
  }
  const { error: e, count } = await supabase.from('viajes').delete({ count: 'exact' }).eq('id', viajeId)
  if (e || !count) return error
  redirect('/')
}

export async function ponerPortada(viajeId: string, ruta: string): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor()
  const { data: antes } = await supabase.from('viajes').select('portada_ruta').eq('id', viajeId).maybeSingle()
  const { error, count } = ruta.startsWith(`${viajeId}/`)
    ? await supabase.from('viajes').update({ portada_ruta: ruta }, { count: 'exact' }).eq('id', viajeId)
    : { error: true, count: 0 }
  if (error || !count) return { error: 'No pudimos guardar la portada. Probá de nuevo.' }
  if (antes?.portada_ruta) {
    const r = await supabase.storage.from('portadas').remove([antes.portada_ruta])
    if (r.error) console.error('portada anterior no borrada', r.error)
  }
  revalidatePath('/', 'layout')
  return {}
}

export async function quitarPortada(viajeId: string): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor()
  const { data: antes } = await supabase.from('viajes').select('portada_ruta').eq('id', viajeId).maybeSingle()
  const { error, count } = await supabase.from('viajes').update({ portada_ruta: null }, { count: 'exact' }).eq('id', viajeId)
  if (error || !count) return { error: 'No pudimos quitar la portada. Probá de nuevo.' }
  if (antes?.portada_ruta) {
    const r = await supabase.storage.from('portadas').remove([antes.portada_ruta])
    if (r.error || !r.data.length) console.error('portada anterior sin borrar de Storage', r.error)
  }
  revalidatePath('/', 'layout')
  return {}
}
