'use server'

import { redirect } from 'next/navigation'
import { crearClienteServidor } from '@/lib/supabase/server'

// unirse va por POST: abrir el link (o que un sitio ajeno lo abra por vos) no te suma a ningún viaje
export async function unirme(token: string): Promise<void> {
  const supabase = await crearClienteServidor()
  const { data: viajeId, error } = await supabase.rpc('unirse_a_viaje', { p_token: token })
  redirect(error || !viajeId ? '/?invitacion=invalida' : `/viajes/${viajeId}`)
}
