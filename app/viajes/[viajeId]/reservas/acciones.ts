'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { leerReserva } from '@/lib/reservas/leer'
import { crearClienteServidor } from '@/lib/supabase/server'
import type { TipoReserva } from '@/lib/supabase/filas'

export type EstadoReservaForm = { ok: false; errores: Record<string, string>; valores?: Record<string, string> } | null

const valoresDe = (form: FormData) =>
  Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>

export async function crearReserva(
  viajeId: string, tipo: TipoReserva, incluidaEn: string | null, _prev: EstadoReservaForm, form: FormData,
): Promise<EstadoReservaForm> {
  const supabase = await crearClienteServidor()
  const { data: viaje } = await supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle()
  if (!viaje) return { ok: false, errores: { general: 'No encontramos el viaje.' } }
  const r = leerReserva(tipo, form, { monedaViaje: viaje.moneda, incluida: !!incluidaEn })
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  const { incluidas, ...fila } = r.fila
  const id = crypto.randomUUID()
  const { error } = await supabase.from('reservas').insert({ id, viaje_id: viajeId, incluida_en: incluidaEn, ...fila })
  if (error) return { ok: false, errores: { general: 'No pudimos guardar la reserva. Probá de nuevo.' }, valores: valoresDe(form) }
  if (incluidas?.length) {
    // shortcut: no es atómico; si falla el segundo insert queda el paquete solo y se muestra el error
    const { error: e2 } = await supabase.from('reservas')
      .insert(incluidas.map((i) => ({ ...i, id: crypto.randomUUID(), viaje_id: viajeId, incluida_en: id })))
    if (e2) return { ok: false, errores: { general: 'Se guardó el paquete pero no lo que incluye. Abrilo y agregalo de nuevo.' }, valores: valoresDe(form) }
  }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/reservas/${id}`)
}

export async function editarReserva(
  viajeId: string, reservaId: string, tipo: TipoReserva, _prev: EstadoReservaForm, form: FormData,
): Promise<EstadoReservaForm> {
  const supabase = await crearClienteServidor()
  const [{ data: viaje }, { data: actual }] = await Promise.all([
    supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle(),
    supabase.from('reservas').select('incluida_en').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle(),
  ])
  if (!viaje || !actual) return { ok: false, errores: { general: 'No encontramos la reserva.' } }
  const r = leerReserva(tipo, form, { monedaViaje: viaje.moneda, incluida: !!actual.incluida_en })
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  // el estado y las incluidas no se tocan desde acá
  const { incluidas: _i, estado: _e, ...fila } = r.fila
  const { error, count } = await supabase.from('reservas').update(fila, { count: 'exact' }).eq('id', reservaId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, errores: { general: 'No pudimos guardar los cambios. Probá de nuevo.' }, valores: valoresDe(form) }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/reservas/${reservaId}`)
}
