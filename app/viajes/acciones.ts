'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { crearClienteServidor } from '@/lib/supabase/server'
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
  const error = { ok: false as const, errores: { general: 'Solo quien organiza el viaje puede eliminarlo.' } }
  const falla = { ok: false as const, errores: { general: 'No pudimos eliminar los archivos del viaje. Probá de nuevo.' } }
  // lo que hay en Storage bajo la carpeta del viaje (la base solo se lo da a quien organiza), no lo que dice la tabla
  // adjuntos: así una fila sin archivo no traba, y no quedan tickets ni portadas viejas
  const archivos = () => supabase.rpc('archivos_de_viaje', { p_viaje: viajeId })
  const { data, error: noOrganiza } = await archivos()
  if (noOrganiza) return error
  // Storage antes del delete: al borrar el viaje se van sus integrantes y RLS ya no deja tocar los objetos
  for (const bucket of ['adjuntos', 'portadas'] as const) {
    const rutas = data.filter((a) => a.bucket === bucket).map((a) => a.nombre)
    for (let i = 0; i < rutas.length; i += 1000) await supabase.storage.from(bucket).remove(rutas.slice(i, i + 1000)) // Storage borra hasta 1.000 por pedido
  }
  // RLS que niega un remove no da error: se vuelve a preguntar qué quedó
  const quedan = await archivos()
  if (quedan.error || quedan.data.length) return falla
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
