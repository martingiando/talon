'use server'

import { revalidatePath } from 'next/cache'
import { UUID } from '@/lib/dias/leer'
import { crearClienteServidor } from '@/lib/supabase/server'
import { limpiarTexto } from '@/lib/valija'

type Resultado = { ok: true } | { ok: false; error: string }

const GUARDAR = 'No pudimos guardar. Probá de nuevo.'
const NO_ESTA = 'Eso ya no está en tu valija.'
const mal = (error: string): Resultado => ({ ok: false, error })
const listo = (viajeId: string): Resultado => {
  revalidatePath(`/viajes/${viajeId}/valija`)
  return { ok: true }
}

// La RLS deja tocar solo lo propio: lo ajeno no da error, da 0 filas.
export async function agregarCosa(viajeId: string, c: { id: string; integranteId: string; texto: string }): Promise<Resultado> {
  const texto = limpiarTexto(c.texto)
  if (!UUID.test(c.id) || !UUID.test(c.integranteId) || !texto) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from('valija').insert({ id: c.id, viaje_id: viajeId, integrante_id: c.integranteId, texto })
  // 23505: el mismo id otra vez (un reintento cuya primera vez sí llegó). Ya está guardado.
  if (error && error.code !== '23505') return mal(GUARDAR)
  return listo(viajeId)
}

async function cambiar(viajeId: string, id: string, cambio: { hecho: boolean } | { texto: string }): Promise<Resultado> {
  if (!UUID.test(id)) return mal(GUARDAR)
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase.from('valija').update(cambio, { count: 'exact' }).eq('id', id).eq('viaje_id', viajeId)
  if (error) return mal(GUARDAR)
  if (!count) {
    revalidatePath(`/viajes/${viajeId}/valija`) // para que el renglón que ya no está se vaya de la pantalla
    return mal(NO_ESTA)
  }
  return listo(viajeId)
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
