'use server'

import { revalidatePath } from 'next/cache'
import { esDia, esHora, leerPlan, UUID } from '@/lib/dias/leer'
import type { PlanRow } from '@/lib/supabase/filas'
import { crearClienteServidor } from '@/lib/supabase/server'

export type EstadoPlan = { ok: true; aviso: string } | { ok: false; error: string; errores?: Record<string, string> } | null
/** `noEsta`: el plan ya no existe (lo borró la otra persona); reintentar no sirve. */
type Resultado = { ok: true } | { ok: false; error: string; noEsta?: true }

const GUARDAR = 'No pudimos guardar el plan. Probá de nuevo.'
const NO_ESTA = 'Ese plan ya no está.'
// 23503: la FK compuesta (reserva_id, viaje_id) no acepta una reserva de otro viaje
const errorDe = (code: string | undefined) => (code === '23503' ? 'Elegí una reserva de este viaje.' : GUARDAR)
const titulo = (s: unknown) => (typeof s === 'string' ? s.trim() : '')
const valido = (p: { id: string; dia: string; hora: string | null; titulo: string; orden: number }) =>
  UUID.test(p.id) && esDia(p.dia) && (p.hora === null || esHora(p.hora)) && titulo(p.titulo).length >= 1 && titulo(p.titulo).length <= 200 && Number.isFinite(p.orden)
const listo = (viajeId: string) => revalidatePath(`/viajes/${viajeId}`, 'layout')

export async function crearPlan(viajeId: string, p: { id: string; dia: string; hora: string | null; titulo: string; orden: number }): Promise<Resultado> {
  if (!valido(p)) return { ok: false, error: GUARDAR }
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from('planes').insert({ id: p.id, viaje_id: viajeId, dia: p.dia, hora: p.hora, titulo: titulo(p.titulo), orden: p.orden })
  // 23505: el mismo id otra vez (un reintento cuya primera vez sí llegó). Ya está guardado.
  if (error && error.code !== '23505') return { ok: false, error: errorDe(error.code) }
  listo(viajeId)
  return { ok: true }
}

export async function editarPlan(viajeId: string, planId: string, _prev: EstadoPlan, form: FormData): Promise<EstadoPlan> {
  if (!UUID.test(planId)) return { ok: false, error: GUARDAR }
  const r = leerPlan(form)
  if (!r.ok) return { ok: false, error: Object.values(r.errores)[0], errores: r.errores }
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase.from('planes').update(r.fila, { count: 'exact' }).eq('id', planId).eq('viaje_id', viajeId)
  if (error) return { ok: false, error: errorDe(error.code) }
  // sin filas: lo borraron mientras tanto. Se revalida para que la fila se vaya de la pantalla.
  if (!count) { listo(viajeId); return { ok: false, error: NO_ESTA } }
  listo(viajeId)
  return { ok: true, aviso: `Plan guardado: ${r.fila.titulo}.` }
}

export async function moverPlan(viajeId: string, planId: string, dia: string, orden: number): Promise<Resultado> {
  if (!UUID.test(planId) || !esDia(dia) || !Number.isFinite(orden)) return { ok: false, error: GUARDAR }
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase.from('planes').update({ dia, orden }, { count: 'exact' }).eq('id', planId).eq('viaje_id', viajeId)
  if (error) return { ok: false, error: GUARDAR }
  if (!count) { listo(viajeId); return { ok: false, error: NO_ESTA, noEsta: true } }
  listo(viajeId)
  return { ok: true }
}

export async function borrarPlan(viajeId: string, planId: string): Promise<{ ok: true; plan: PlanRow; aviso: string } | { ok: false; error: string }> {
  const BORRAR = 'No pudimos eliminar el plan. Probá de nuevo.'
  if (!UUID.test(planId)) return { ok: false, error: BORRAR }
  const supabase = await crearClienteServidor()
  const { data: plan } = await supabase.from('planes').select('*').eq('id', planId).eq('viaje_id', viajeId).maybeSingle()
  if (!plan) return { ok: false, error: BORRAR }
  const { error, count } = await supabase.from('planes').delete({ count: 'exact' }).eq('id', planId).eq('viaje_id', viajeId)
  if (error || !count) return { ok: false, error: BORRAR }
  listo(viajeId)
  return { ok: true, plan, aviso: `Plan eliminado: ${plan.titulo}.` }
}

/** Recibe una fila entera del cliente: se copian solo los campos conocidos y viaje_id sale de la ruta. */
export async function restaurarPlan(viajeId: string, plan: PlanRow): Promise<Resultado> {
  const hora = plan.hora ? plan.hora.slice(0, 5) : null
  if (!valido({ ...plan, hora }) || (plan.reserva_id !== null && !UUID.test(plan.reserva_id))) return { ok: false, error: GUARDAR }
  const supabase = await crearClienteServidor()
  const fila = { id: plan.id, viaje_id: viajeId, dia: plan.dia, hora, titulo: titulo(plan.titulo), lugar: plan.lugar, notas: plan.notas, orden: plan.orden }
  let { error } = await supabase.from('planes').insert({ ...fila, reserva_id: plan.reserva_id })
  // 23503: mientras tanto se borró la reserva vinculada; vuelve sin vínculo, como lo habría dejado el on delete set null
  if (error?.code === '23503') ({ error } = await supabase.from('planes').insert({ ...fila, reserva_id: null }))
  if (error && error.code !== '23505') return { ok: false, error: GUARDAR }
  listo(viajeId)
  return { ok: true }
}
