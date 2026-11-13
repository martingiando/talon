'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { leerReserva } from '@/lib/reservas/leer'
import { crearClienteServidor } from '@/lib/supabase/server'
import type { EstadoReserva, TipoReserva } from '@/lib/supabase/filas'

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
  viajeId: string, reservaId: string, _tipo: TipoReserva, _prev: EstadoReservaForm, form: FormData,
): Promise<EstadoReservaForm> {
  const supabase = await crearClienteServidor()
  const [{ data: viaje }, { data: actual }] = await Promise.all([
    supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle(),
    supabase.from('reservas').select('incluida_en, tipo').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle(),
  ])
  if (!viaje || !actual) return { ok: false, errores: { general: 'No encontramos la reserva.' } }
  const r = leerReserva(actual.tipo, form, { monedaViaje: viaje.moneda, incluida: !!actual.incluida_en })
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  // el tipo viene de la base, no del cliente; el estado y las incluidas no se tocan desde acá
  const { incluidas: _i, estado: _e, tipo: _t, ...fila } = r.fila
  const { error, count } = await supabase.from('reservas').update(fila, { count: 'exact' }).eq('id', reservaId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, errores: { general: 'No pudimos guardar los cambios. Probá de nuevo.' }, valores: valoresDe(form) }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/reservas/${reservaId}`)
}

export type RespuestaEstado = { aviso?: string; error?: string } | null

export async function cambiarEstado(
  viajeId: string, reservaId: string, estado: EstadoReserva, _prev: RespuestaEstado,
): Promise<RespuestaEstado> {
  const supabase = await crearClienteServidor()
  const { data: r } = await supabase.from('reservas').select('estado, grupo').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle()
  if (!r) return { error: 'No encontramos la reserva.' }
  // reservas que van a dejar "reservada": esta, o las reservadas de su grupo si se reserva esta
  const { data: salen, error: e1 } = estado === 'reservada'
    ? r.grupo
      ? await supabase.from('reservas').select('id, titulo').eq('viaje_id', viajeId).eq('grupo', r.grupo).eq('estado', 'reservada').neq('id', reservaId)
      : { data: [], error: null }
    : r.estado === 'reservada'
      ? await supabase.from('reservas').select('id, titulo').eq('id', reservaId)
      : { data: [], error: null }
  const falla = { error: 'No pudimos cambiar el estado. Probá de nuevo.' }
  if (e1) return falla
  let aviso: string | undefined
  if (salen?.length) {
    const { data: gs, error: e2 } = await supabase.from('gastos').select('reserva_id, pagos(id)').in('reserva_id', salen.map((s) => s.id))
    if (e2) return falla
    const conPagos = new Set((gs ?? []).filter((g) => g.pagos.length).map((g) => g.reserva_id))
    aviso = salen.filter((s) => conPagos.has(s.id)).map((s) => `${s.titulo} tenía pagos: su gasto sigue en Pagos.`).join(' ') || undefined
  }
  const { error, count } = await supabase.from('reservas').update({ estado }, { count: 'exact' }).eq('id', reservaId).eq('viaje_id', viajeId)
  if (error || !count) return { error: 'No pudimos cambiar el estado. Probá de nuevo.' }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  return aviso ? { aviso } : null
}

export async function borrarReserva(viajeId: string, reservaId: string): Promise<EstadoReservaForm> {
  const supabase = await crearClienteServidor()
  // las rutas se juntan antes: el delete borra las filas de adjuntos en cascada
  const { data: inc } = await supabase.from('reservas').select('id').eq('incluida_en', reservaId)
  const { data: adj } = await supabase.from('adjuntos').select('ruta').in('reserva_id', [reservaId, ...(inc ?? []).map((i) => i.id)])
  const { error, count } = await supabase.from('reservas').delete({ count: 'exact' }).eq('id', reservaId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, errores: { general: 'No pudimos borrar la reserva. Probá de nuevo.' } }
  if (adj?.length) {
    const rm = await supabase.storage.from('adjuntos').remove(adj.map((a) => a.ruta))
    if (rm.error || rm.data.length !== adj.length) console.error('adjuntos sin borrar de Storage', rm.error)
  }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/reservas`)
}

/** "Pasala a opción" desde <Confirmar>: el mismo cambio, con el error como lo muestra el diálogo. */
export async function pasarAOpcion(viajeId: string, reservaId: string): Promise<EstadoReservaForm> {
  const r = await cambiarEstado(viajeId, reservaId, 'opcion', null)
  return r?.error ? { ok: false, errores: { general: r.error } } : null
}

const ESTADOS = ['opcion', 'reservada', 'descartada']

/** Versión para <form action>: funciona sin JS. */
export async function cambiarEstadoForm(prev: RespuestaEstado, form: FormData): Promise<RespuestaEstado> {
  const estado = String(form.get('estado'))
  if (!ESTADOS.includes(estado)) return { error: 'No pudimos cambiar el estado. Probá de nuevo.' }
  return cambiarEstado(String(form.get('viajeId')), String(form.get('reservaId')), estado as EstadoReserva, prev)
}

export async function registrarAdjunto(
  viajeId: string, reservaId: string, a: { ruta: string; nombre: string; tipo_mime: string },
): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor()
  const { error } = a.ruta.startsWith(`${viajeId}/${reservaId}/`)
    ? await supabase.from('adjuntos').insert({ viaje_id: viajeId, reserva_id: reservaId, ruta: a.ruta, nombre: a.nombre, tipo_mime: a.tipo_mime })
    : { error: true }
  if (error) return { error: 'No pudimos guardar el archivo. Probá de nuevo.' }
  revalidatePath(`/viajes/${viajeId}/reservas/${reservaId}`)
  return {}
}

export async function borrarAdjunto(viajeId: string, adjuntoId: string): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor()
  const { data } = await supabase.from('adjuntos').delete().eq('id', adjuntoId).eq('viaje_id', viajeId).select('ruta, reserva_id').maybeSingle()
  if (!data) return { error: 'No pudimos borrar el archivo. Probá de nuevo.' }
  const rm = await supabase.storage.from('adjuntos').remove([data.ruta])
  if (rm.error || !rm.data.length) console.error('adjunto sin borrar de Storage', rm.error)
  revalidatePath(`/viajes/${viajeId}/reservas/${data.reserva_id}`)
  return {}
}
