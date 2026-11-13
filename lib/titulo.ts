import type { Metadata } from 'next'
import { crearClienteServidor } from '@/lib/supabase/server'

/** "{pantalla} · {viaje}"; el layout raíz agrega "· Talón". */
export async function tituloViaje(viajeId: string, pantalla: string): Promise<Metadata> {
  const supabase = await crearClienteServidor()
  const { data } = await supabase.from('viajes').select('nombre').eq('id', viajeId).maybeSingle()
  return { title: data ? `${pantalla} · ${data.nombre}` : pantalla }
}
