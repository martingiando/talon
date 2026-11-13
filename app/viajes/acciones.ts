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
  const { error, count } = await supabase.from('viajes').delete({ count: 'exact' }).eq('id', viajeId)
  if (error || !count) return { ok: false, errores: { general: 'Solo quien organiza el viaje puede borrarlo.' } }
  redirect('/')
}
