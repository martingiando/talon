'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hoyISO } from '@/lib/fechas'
import { leerCobro } from '@/lib/reservas/cobro'
import { leerReserva } from '@/lib/reservas/leer'
import { crearClienteServidor } from '@/lib/supabase/server'
import type { EstadoReserva, TipoReserva } from '@/lib/supabase/filas'

export type EstadoReservaForm = { ok: false; errores: Record<string, string>; valores?: Record<string, string> } | null

const msgReservar = (e: { message: string }, otro: string) =>
  e.message.includes('ya_tiene_pagos') ? 'Esta reserva ya tiene pagos. Mirá en Pagos.' : otro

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
  // reservada y con precio: "cómo se paga" se guarda junto con la reserva (todo o nada)
  const conCobro = fila.estado === 'reservada' && !!fila.precio_cents && !incluidaEn
  const c = conCobro ? leerCobro(form, tipo, hoyISO()) : null
  if (c && !c.ok) return { ...c, valores: valoresDe(form) }
  const cobro = c?.ok && !(c.fila.forma === 'yo' && !c.fila.fecha_limite) ? c.fila : null
  const { error } = await supabase.from('reservas').insert({ id, viaje_id: viajeId, incluida_en: incluidaEn, ...fila, ...(cobro && { estado: 'opcion' as const }) })
  if (error) console.error('crearReserva', error)
  if (!error && cobro) {
    const { error: e } = await supabase.rpc('reservar', { p_reserva: id, p_cobro: cobro })
    if (e) {
      console.error('reservar al crear', e)
      await supabase.from('reservas').delete().eq('id', id)
      return { ok: false, errores: { general: msgReservar(e, 'No pudimos guardar la reserva. Probá de nuevo.') }, valores: valoresDe(form) }
    }
  }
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
    supabase.from('reservas').select('incluida_en, tipo, estado, precio_cents, sin_precio').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle(),
  ])
  if (!viaje || !actual) return { ok: false, errores: { general: 'No encontramos la reserva.' } }
  const r = leerReserva(actual.tipo, form, { monedaViaje: viaje.moneda, incluida: !!actual.incluida_en })
  if (!r.ok) return { ...r, valores: valoresDe(form) }
  // el tipo viene de la base, no del cliente; el estado y las incluidas no se tocan desde acá
  const { incluidas: _i, estado: _e, tipo: _t, ...fila } = r.fila
  // reservada, guardada sin precio y ahora con precio: el precio entra por `reservar`, junto con "cómo se paga"
  const conCobro = actual.estado === 'reservada' && !actual.incluida_en && (actual.sin_precio || actual.precio_cents === null) && !!fila.precio_cents
  const c = conCobro ? leerCobro(form, actual.tipo, hoyISO()) : null
  if (c && !c.ok) return { ...c, valores: valoresDe(form) }
  const { precio_cents, moneda, ...resto } = fila
  const { error, count } = await supabase.from('reservas').update(c ? resto : fila, { count: 'exact' }).eq('id', reservaId).eq('viaje_id', viajeId)
  if (error) console.error('editarReserva', error)
  if (error || !count) return { ok: false, errores: { general: 'No pudimos guardar los cambios. Probá de nuevo.' }, valores: valoresDe(form) }
  if (c?.ok) {
    const { error: e } = await supabase.rpc('reservar', { p_reserva: reservaId, p_cobro: c.fila, p_precio_cents: precio_cents!, p_moneda: moneda! })
    // 23505: el mismo pago_id ya se guardó en un intento anterior
    if (e && e.code !== '23505') {
      console.error('reservar al editar', e)
      return { ok: false, errores: { general: msgReservar(e, 'Guardamos los cambios, pero no el precio. Probá de nuevo.') }, valores: valoresDe(form) }
    }
  }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  redirect(`/viajes/${viajeId}/reservas/${reservaId}`)
}

export type RespuestaEstado = { aviso?: string; error?: string } | null

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>

/** Aviso de las reservas que dejan "reservada" con pagos: su gasto sigue en Pagos. */
async function avisoDeSalen(
  supabase: Cliente, viajeId: string, reservaId: string, estado: EstadoReserva, r: { estado: EstadoReserva; grupo: string | null },
): Promise<{ aviso?: string } | { error: string }> {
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
  if (!salen?.length) return {}
  const { data: gs, error: e2 } = await supabase.from('gastos').select('reserva_id, pagos(id)').in('reserva_id', salen.map((s) => s.id))
  if (e2) return falla
  const conPagos = new Set((gs ?? []).filter((g) => g.pagos.length).map((g) => g.reserva_id))
  return { aviso: salen.filter((s) => conPagos.has(s.id)).map((s) => `${s.titulo} tenía pagos: su gasto sigue en Pagos.`).join(' ') || undefined }
}

export async function cambiarEstado(
  viajeId: string, reservaId: string, estado: EstadoReserva, _prev: RespuestaEstado,
): Promise<RespuestaEstado> {
  const supabase = await crearClienteServidor()
  const { data: r } = await supabase.from('reservas').select('estado, grupo').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle()
  if (!r) return { error: 'No encontramos la reserva.' }
  const salen = await avisoDeSalen(supabase, viajeId, reservaId, estado, r)
  if ('error' in salen) return salen
  const aviso = salen.aviso
  const { error, count } = await supabase.from('reservas').update({ estado }, { count: 'exact' }).eq('id', reservaId).eq('viaje_id', viajeId)
  if (error || !count) return { error: 'No pudimos cambiar el estado. Probá de nuevo.' }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  return aviso ? { aviso } : null
}

/** "Ya la reservé" en una opción con precio: el cobro y el cambio de estado se guardan juntos. */
export async function reservarConCobro(
  viajeId: string, reservaId: string, _prev: RespuestaEstado, form: FormData,
): Promise<RespuestaEstado> {
  const supabase = await crearClienteServidor()
  const { data: r } = await supabase.from('reservas').select('estado, grupo, tipo').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle()
  if (!r) return { error: 'No encontramos la reserva.' }
  const c = leerCobro(form, r.tipo, hoyISO())
  if (!c.ok) return { error: Object.values(c.errores)[0] }
  const salen = await avisoDeSalen(supabase, viajeId, reservaId, 'reservada', r)
  if ('error' in salen) return salen
  const { error } = await supabase.rpc('reservar', { p_reserva: reservaId, p_cobro: c.fila })
  // 23505: el mismo pago_id ya se guardó en un intento anterior
  if (error && error.code !== '23505') {
    console.error('reservarConCobro', error)
    return { error: msgReservar(error, 'No pudimos marcarla como reservada. Probá de nuevo.') }
  }
  revalidatePath(`/viajes/${viajeId}`, 'layout')
  return salen.aviso ? { aviso: salen.aviso } : null
}

export async function borrarReserva(viajeId: string, reservaId: string): Promise<EstadoReservaForm> {
  const supabase = await crearClienteServidor()
  // las rutas se juntan antes: el delete borra las filas de adjuntos en cascada
  const { data: inc } = await supabase.from('reservas').select('id').eq('incluida_en', reservaId)
  const { data: adj } = await supabase.from('adjuntos').select('ruta').in('reserva_id', [reservaId, ...(inc ?? []).map((i) => i.id)])
  const { error, count } = await supabase.from('reservas').delete({ count: 'exact' }).eq('id', reservaId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, errores: { general: 'No pudimos eliminar la reserva. Probá de nuevo.' } }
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
    // el nombre del archivo lo elige el teléfono: se recorta al tope de la base en vez de rechazar la subida
    ? await supabase.from('adjuntos').insert({ viaje_id: viajeId, reserva_id: reservaId, ruta: a.ruta, nombre: a.nombre.slice(0, 200), tipo_mime: a.tipo_mime })
    : { error: true }
  if (error) return { error: 'No pudimos guardar el archivo. Probá de nuevo.' }
  revalidatePath(`/viajes/${viajeId}/reservas/${reservaId}`)
  return {}
}

export async function borrarAdjunto(viajeId: string, adjuntoId: string): Promise<{ error?: string }> {
  const supabase = await crearClienteServidor()
  const { data } = await supabase.from('adjuntos').delete().eq('id', adjuntoId).eq('viaje_id', viajeId).select('ruta, reserva_id').maybeSingle()
  if (!data) return { error: 'No pudimos eliminar el archivo. Probá de nuevo.' }
  const rm = await supabase.storage.from('adjuntos').remove([data.ruta])
  if (rm.error || !rm.data.length) console.error('adjunto sin borrar de Storage', rm.error)
  revalidatePath(`/viajes/${viajeId}/reservas/${data.reserva_id}`)
  return {}
}
