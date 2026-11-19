'use server'

import { revalidatePath } from 'next/cache'
import { leerNombre } from '@/lib/nombre'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'

export type Estado = { ok: false; errores: Record<string, string> } | null

export async function regenerarLink(viajeId: string): Promise<Estado> {
  const supabase = await crearClienteServidor()
  // el token nuevo lo genera la base: nadie puede elegir uno a mano
  const { error } = await supabase.rpc('regenerar_link', { p_viaje: viajeId })
  if (error) return { ok: false, errores: { general: 'Solo quien organiza el viaje puede cambiar el link.' } }
  revalidatePath(`/viajes/${viajeId}/integrantes`)
  return null
}

export async function sacarIntegrante(viajeId: string, integranteId: string): Promise<Estado> {
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase.from('integrantes').delete({ count: 'exact' }).eq('id', integranteId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, errores: { general: 'No pudimos eliminar a esta persona del viaje.' } }
  revalidatePath(`/viajes/${viajeId}/integrantes`)
  return null
}

export async function cambiarMiNombre(viajeId: string, _prev: Estado, form: FormData): Promise<Estado> {
  const r = leerNombre(form) // vacío o de más de 60 (el tope de la base)
  if ('error' in r) return { ok: false, errores: { nombre: r.error } }
  const { nombre } = r
  const supabase = await crearClienteServidor()
  const usuario = await usuarioActual()
  const { error, count } = await supabase
    .from('integrantes').update({ nombre }, { count: 'exact' }).eq('viaje_id', viajeId).eq('usuario_id', usuario?.id ?? '')
  if (error || !count) return { ok: false, errores: { general: 'No pudimos guardar tu nombre. Probá de nuevo.' } }
  revalidatePath(`/viajes/${viajeId}/integrantes`)
  return null
}
