'use server'

import { revalidatePath } from 'next/cache'
import { UUID } from '@/lib/dias/leer'
import { crearClienteServidor } from '@/lib/supabase/server'
import { limpiarNombre, limpiarTexto } from '@/lib/valija'

type Resultado = { ok: true } | { ok: false; error: string }

const GUARDAR = 'No pudimos guardar. Probá de nuevo.'
const NO_ESTA = 'Eso ya no está en tu valija.'
const SIN_SECCION = 'Esa sección ya no está.'
const mal = (error: string): Resultado => ({ ok: false, error })
const listo = (viajeId: string): Resultado => {
  revalidatePath(`/viajes/${viajeId}/valija`)
  return { ok: true }
}
/** Lo que se tocó ya no está (se borró desde otro teléfono): se avisa y la pantalla se pone al día. */
const yaNoEsta = (viajeId: string, error: string): Resultado => {
  revalidatePath(`/viajes/${viajeId}/valija`)
  return mal(error)
}

// La RLS deja tocar solo lo propio: lo ajeno no da error, da 0 filas.
export async function agregarCosa(viajeId: string, c: { id: string; integranteId: string; seccionId: string; texto: string }): Promise<Resultado> {
  const texto = limpiarTexto(c.texto)
  if (!UUID.test(c.id) || !UUID.test(c.integranteId) || !UUID.test(c.seccionId) || !texto) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from('valija')
    .insert({ id: c.id, viaje_id: viajeId, integrante_id: c.integranteId, seccion_id: c.seccionId, texto })
  // 23505: el mismo id otra vez (un reintento cuya primera vez sí llegó). Ya está guardado.
  if (error?.code === '23503') return yaNoEsta(viajeId, NO_ESTA) // la sección se borró
  if (error && error.code !== '23505') return mal(GUARDAR)
  return listo(viajeId)
}

async function cambiar(viajeId: string, id: string, cambio: { hecho: boolean } | { texto: string }): Promise<Resultado> {
  if (!UUID.test(id)) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase.from('valija').update(cambio, { count: 'exact' }).eq('id', id).eq('viaje_id', viajeId)
  if (error) return mal(GUARDAR)
  return count ? listo(viajeId) : yaNoEsta(viajeId, NO_ESTA)
}

export async function tildarCosa(viajeId: string, id: string, hecho: boolean): Promise<Resultado> {
  return cambiar(viajeId, id, { hecho: hecho === true })
}

export async function editarCosa(viajeId: string, id: string, texto: string): Promise<Resultado> {
  const t = limpiarTexto(texto)
  return t ? cambiar(viajeId, id, { texto: t }) : mal(GUARDAR)
}

export async function borrarCosa(viajeId: string, id: string): Promise<Resultado> {
  if (!UUID.test(id)) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  // 0 filas también está bien: ya no estaba
  const { error } = await supabase.from('valija').delete().eq('id', id).eq('viaje_id', viajeId)
  return error ? mal(GUARDAR) : listo(viajeId)
}

export async function sumarSeccion(viajeId: string, s: { id: string; integranteId: string; nombre: string }): Promise<Resultado> {
  const nombre = limpiarNombre(s.nombre)
  if (!UUID.test(s.id) || !UUID.test(s.integranteId) || !nombre) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from('equipaje').insert({ id: s.id, viaje_id: viajeId, integrante_id: s.integranteId, nombre })
  if (error && error.code !== '23505') return mal(GUARDAR)
  return listo(viajeId)
}

export async function renombrarSeccion(viajeId: string, id: string, nombre: string): Promise<Resultado> {
  const n = limpiarNombre(nombre)
  if (!UUID.test(id) || !n) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase.from('equipaje').update({ nombre: n }, { count: 'exact' }).eq('id', id).eq('viaje_id', viajeId)
  if (error) return mal(GUARDAR)
  return count ? listo(viajeId) : yaNoEsta(viajeId, SIN_SECCION)
}

export async function borrarSeccion(viajeId: string, id: string): Promise<Resultado> {
  if (!UUID.test(id)) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  // sus cosas se van con ella (on delete cascade); 0 filas también está bien
  const { error } = await supabase.from('equipaje').delete().eq('id', id).eq('viaje_id', viajeId)
  return error ? mal(GUARDAR) : listo(viajeId)
}
