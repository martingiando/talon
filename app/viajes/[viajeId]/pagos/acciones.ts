'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { activo } from '@/lib/integrantes'
import { leerGastoViaje } from '@/lib/gastosViaje'
import { leerPago } from '@/lib/pagos/hoja'
import { errorMoneda, leerGasto, puedeTenerGasto } from '@/lib/pagos/leer'
import { formatMonto } from '@/lib/plata'
import type { GastoViajeRow, PagoRow } from '@/lib/supabase/filas'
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
  if (reservaId) {
    const { data: res } = await supabase.from('reservas').select('estado, incluida_en').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle()
    if (!res || !puedeTenerGasto(res)) return { ok: false, errores: { general: 'Solo una reserva ya reservada y que no está incluida en un paquete puede tener gasto.' }, valores: valoresDe(form) }
  }
  // un gasto de una reserva siempre tiene total: se lee como si sin_precio no estuviera marcado
  if (reservaId) form.delete('sin_precio')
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
  const { data: actual } = await supabase.from('gastos').select('moneda, reserva_id, pagos(id)').eq('id', gastoId).eq('viaje_id', viajeId).maybeSingle()
  if (!actual) return { ok: false, errores: { general: 'No encontramos el gasto.' }, valores: valoresDe(form) }
  // un gasto de una reserva siempre tiene total: se lee como si sin_precio no estuviera marcado
  if (actual.reserva_id) form.delete('sin_precio')
  const r = leerGasto(form, viaje.moneda)
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  if (r.fila.total_cents === null && actual.pagos.length > 0)
    return { ok: false, errores: { sin_precio: 'Tiene pagos cargados: eliminalos primero o dejale el precio.' }, valores: valoresDe(form) }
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
    return { ok: false, errores: { general: 'Tiene pagos cargados. Eliminalos primero si querés eliminar el gasto.' } }
  if (error || !count) return { ok: false, errores: { general: 'No pudimos eliminar el gasto. Probá de nuevo.' } }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/pagos`)
}

// Los pagos no hacen revalidatePath: el cliente marca "recién cambiado" y después llama a router.refresh(),
// así el talón ve el valor viejo y el nuevo y puede animar.
export type EstadoPago = { ok: true; pagoId: string; aviso: string } | { ok: false; error: string } | null

const primero = (errores: Record<string, string>) => Object.values(errores)[0]

/** pagado_por tiene que ser de este viaje (la FK sola aceptaría un integrante de otro) y estar en el viaje, salvo que ya fuera quien figuraba. */
async function quienValido(supabase: Awaited<ReturnType<typeof crearClienteServidor>>, viajeId: string, quien: string | null, actual?: string | null) {
  if (!quien) return true
  const { data } = await supabase.from('integrantes').select('id, usuario_id, se_fue_en').eq('id', quien).eq('viaje_id', viajeId).maybeSingle()
  return !!data && (activo(data) || quien === actual)
}

export async function cargarPago(viajeId: string, gastoId: string, _prev: EstadoPago, form: FormData): Promise<EstadoPago> {
  const supabase = await crearClienteServidor()
  const { data: gasto } = await supabase.from('gastos').select('moneda, concepto, total_cents').eq('id', gastoId).eq('viaje_id', viajeId).maybeSingle()
  if (!gasto) return { ok: false, error: 'No encontramos la compra.' }
  if (gasto.total_cents === null) return { ok: false, error: 'Esta compra todavía no tiene precio.' }
  const r = leerPago(form, gasto.moneda)
  if (!r.ok) return { ok: false, error: primero(r.errores) }
  if (!(await quienValido(supabase, viajeId, r.fila.pagado_por))) return { ok: false, error: 'Elegí quién pagó de la lista.' }
  const { error } = await supabase.from('pagos').insert({ ...r.fila, gasto_id: gastoId, viaje_id: viajeId })
  // 23505: el mismo id otra vez (doble toque o reintento). Ya está guardado.
  if (error && error.code !== '23505') return { ok: false, error: 'No pudimos guardar el pago. Probá de nuevo.' }
  return { ok: true, pagoId: r.fila.id, aviso: `Pago cargado en ${gasto.concepto}: ${formatMonto(r.fila.monto_cents, r.fila.moneda)}.` }
}

export async function editarPago(viajeId: string, pagoId: string, _prev: EstadoPago, form: FormData): Promise<EstadoPago> {
  const supabase = await crearClienteServidor()
  const { data: actual } = await supabase.from('pagos').select('gasto_id, pagado_por').eq('id', pagoId).eq('viaje_id', viajeId).maybeSingle()
  if (!actual) return { ok: false, error: 'No encontramos el pago.' }
  const { data: gasto } = await supabase.from('gastos').select('moneda, concepto').eq('id', actual.gasto_id).eq('viaje_id', viajeId).maybeSingle()
  if (!gasto) return { ok: false, error: 'No encontramos la compra.' }
  const r = leerPago(form, gasto.moneda)
  if (!r.ok) return { ok: false, error: primero(r.errores) }
  if (!(await quienValido(supabase, viajeId, r.fila.pagado_por, actual.pagado_por))) return { ok: false, error: 'Elegí quién pagó de la lista.' }
  const { id: _id, ...campos } = r.fila
  const { error, count } = await supabase.from('pagos').update(campos, { count: 'exact' }).eq('id', pagoId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, error: 'No pudimos guardar los cambios. Probá de nuevo.' }
  return { ok: true, pagoId, aviso: `Pago editado en ${gasto.concepto}: ${formatMonto(r.fila.monto_cents, r.fila.moneda)}.` }
}

export async function borrarPago(viajeId: string, pagoId: string):
  Promise<{ ok: true; pago: PagoRow; aviso: string } | { ok: false; error: string }> {
  const supabase = await crearClienteServidor()
  const { data: pago } = await supabase.from('pagos').select('*, gastos(concepto)').eq('id', pagoId).eq('viaje_id', viajeId).maybeSingle()
  if (!pago) return { ok: false, error: 'No encontramos el pago.' }
  const { gastos, ...fila } = pago
  const { error, count } = await supabase.from('pagos').delete({ count: 'exact' }).eq('id', pagoId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, error: 'No pudimos eliminar el pago. Probá de nuevo.' }
  return { ok: true, pago: fila, aviso: `Pago eliminado de ${gastos?.concepto ?? 'la compra'}: ${formatMonto(fila.monto_cents, fila.moneda)}.` }
}

/** Recibe una fila entera del cliente: se copian solo los campos conocidos y viaje_id sale de la ruta. */
export async function restaurarPago(viajeId: string, pago: PagoRow): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await crearClienteServidor()
  if (!(await quienValido(supabase, viajeId, pago.pagado_por, pago.pagado_por))) return { ok: false, error: 'No pudimos restaurar el pago.' }
  // mientras estaba el Deshacer, alguien pudo pasar la compra a "Todavía no tiene precio"
  const { data: gasto } = await supabase.from('gastos').select('total_cents').eq('id', pago.gasto_id).eq('viaje_id', viajeId).maybeSingle()
  if (gasto?.total_cents === null) return { ok: false, error: 'Esta compra todavía no tiene precio.' }
  const { error } = await supabase.from('pagos').insert({
    id: pago.id, gasto_id: pago.gasto_id, viaje_id: viajeId, monto_cents: pago.monto_cents, moneda: pago.moneda,
    equivalente_cents: pago.equivalente_cents, fecha: pago.fecha, pagado_por: pago.pagado_por,
    concepto: pago.concepto, extra: pago.extra, programado: pago.programado,
  })
  if (error && error.code !== '23505') return { ok: false, error: 'No pudimos restaurar el pago. Probá de nuevo.' }
  return { ok: true }
}

// Gastos del viaje: lo que se gasta día a día. No tocan lo que falta pagar, así que no hay talón ni animación.
export type EstadoGastoViaje = { ok: true; gastoId: string; aviso: string } | { ok: false; error: string } | null

export async function editarGastoViaje(viajeId: string, gastoId: string, _prev: EstadoGastoViaje, form: FormData): Promise<EstadoGastoViaje> {
  const supabase = await crearClienteServidor()
  const { data: viaje } = await supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle()
  if (!viaje) return { ok: false, error: 'No encontramos el viaje.' }
  const r = leerGastoViaje(form, viaje.moneda)
  if (!r.ok) return { ok: false, error: primero(r.errores) }
  const { data: antes } = await supabase.from('gastos_viaje').select('ticket_ruta, pagado_por').eq('id', gastoId).eq('viaje_id', viajeId).maybeSingle()
  if (!(await quienValido(supabase, viajeId, r.fila.pagado_por, antes?.pagado_por))) return { ok: false, error: 'Elegí quién pagó de la lista.' }
  const { id: _id, ...campos } = r.fila
  // la foto: sin el campo no se toca; '' la saca; una ruta tiene que ser de este gasto
  const ruta = form.get('ticket_ruta')
  const cambiaFoto = typeof ruta === 'string'
  if (cambiaFoto && ruta !== '' && (!ruta.startsWith(`${viajeId}/gastos/${gastoId}/`) || ruta.includes('..')))
    return { ok: false, error: 'No pudimos guardar los cambios. Probá de nuevo.' }
  const { error, count } = await supabase.from('gastos_viaje').update(cambiaFoto ? { ...campos, ticket_ruta: ruta || null } : campos, { count: 'exact' }).eq('id', gastoId).eq('viaje_id', viajeId)
  if (error || !count) { if (error) console.error(error); return { ok: false, error: 'No pudimos guardar los cambios. Probá de nuevo.' } }
  if (cambiaFoto && antes?.ticket_ruta && antes.ticket_ruta !== (ruta || null)) await supabase.storage.from('adjuntos').remove([antes.ticket_ruta])
  return { ok: true, gastoId, aviso: `Gasto editado: ${r.fila.concepto}, ${formatMonto(r.fila.monto_cents, r.fila.moneda)}.` }
}

export async function borrarGastoViaje(viajeId: string, gastoId: string):
  Promise<{ ok: true; gasto: GastoViajeRow; aviso: string } | { ok: false; error: string }> {
  const supabase = await crearClienteServidor()
  const { data: gasto } = await supabase.from('gastos_viaje').select('*').eq('id', gastoId).eq('viaje_id', viajeId).maybeSingle()
  if (!gasto) return { ok: false, error: 'No encontramos el gasto.' }
  const { error, count } = await supabase.from('gastos_viaje').delete({ count: 'exact' }).eq('id', gastoId).eq('viaje_id', viajeId)
  if (error || !count) { if (error) console.error(error); return { ok: false, error: 'No pudimos eliminar el gasto. Probá de nuevo.' } }
  return { ok: true, gasto, aviso: `Gasto eliminado: ${gasto.concepto}, ${formatMonto(gasto.monto_cents, gasto.moneda)}.` }
}

/** Recibe una fila entera del cliente: se copian solo los campos conocidos y viaje_id sale de la ruta. */
export async function restaurarGastoViaje(viajeId: string, g: GastoViajeRow): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await crearClienteServidor()
  if (!(await quienValido(supabase, viajeId, g.pagado_por, g.pagado_por))) return { ok: false, error: 'No pudimos restaurar el gasto.' }
  const { error } = await supabase.from('gastos_viaje').insert({
    id: g.id, viaje_id: viajeId, dia: g.dia, concepto: g.concepto, monto_cents: g.monto_cents, moneda: g.moneda, pagado_por: g.pagado_por, categoria: g.categoria, ticket_ruta: g.ticket_ruta,
  })
  if (error && error.code !== '23505') { console.error(error); return { ok: false, error: 'No pudimos restaurar el gasto. Probá de nuevo.' } }
  return { ok: true }
}
