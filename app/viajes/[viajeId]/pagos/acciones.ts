'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { errorMoneda, leerGasto } from '@/lib/pagos/leer'
import { crearClienteServidor } from '@/lib/supabase/server'

export type EstadoGastoForm = { ok: false; errores: Record<string, string>; valores?: Record<string, string> } | null

const valoresDe = (form: FormData) =>
  Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>

export async function crearGasto(
  viajeId: string, reservaId: string | null, _prev: EstadoGastoForm, form: FormData,
): Promise<EstadoGastoForm> {
  const supabase = await crearClienteServidor()
  const { data: viaje } = await supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle()
  if (!viaje) return { ok: false, errores: { general: 'No encontramos el viaje.' } }
  const r = leerGasto(form, viaje.moneda)
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  const { error } = await supabase.from('gastos').insert({ ...r.fila, viaje_id: viajeId, reserva_id: reservaId })
  if (error) {
    const general = error.code === '23505' ? 'Esa reserva ya tiene un gasto cargado.' : 'No pudimos guardar el gasto. Probá de nuevo.'
    return { ok: false, errores: { general }, valores: valoresDe(form) }
  }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/pagos`)
}

export async function editarGasto(
  viajeId: string, gastoId: string, _prev: EstadoGastoForm, form: FormData,
): Promise<EstadoGastoForm> {
  const supabase = await crearClienteServidor()
  const { data: viaje } = await supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle()
  if (!viaje) return { ok: false, errores: { general: 'No encontramos el viaje.' } }
  const r = leerGasto(form, viaje.moneda)
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  const { data: actual } = await supabase.from('gastos').select('moneda, pagos(id)').eq('id', gastoId).eq('viaje_id', viajeId).maybeSingle()
  if (!actual) return { ok: false, errores: { general: 'No encontramos el gasto.' }, valores: valoresDe(form) }
  const bloqueo = errorMoneda(actual.pagos.length > 0, actual.moneda, r.fila.moneda)
  if (bloqueo) return { ok: false, errores: { moneda: bloqueo }, valores: valoresDe(form) }
  const { error, count } = await supabase.from('gastos').update(r.fila, { count: 'exact' }).eq('id', gastoId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, errores: { general: 'No pudimos guardar los cambios. Probá de nuevo.' }, valores: valoresDe(form) }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/pagos`)
}

export async function borrarGasto(viajeId: string, gastoId: string): Promise<EstadoGastoForm> {
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase.from('gastos').delete({ count: 'exact' }).eq('id', gastoId).eq('viaje_id', viajeId)
  if (error?.code === '23503')
    return { ok: false, errores: { general: 'Tiene pagos cargados. Borralos primero si querés borrar el gasto.' } }
  if (error || !count) return { ok: false, errores: { general: 'No pudimos borrar el gasto. Probá de nuevo.' } }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/pagos`)
}
