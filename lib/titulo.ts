import type { Metadata } from 'next'
import { viajeDe } from '@/lib/supabase/server'

/** "{pantalla} · {viaje}"; el layout raíz agrega "· Talón". */
export async function tituloViaje(viajeId: string, pantalla: string): Promise<Metadata> {
  const { data } = await viajeDe(viajeId)
  return { title: data ? `${pantalla} · ${data.nombre}` : pantalla }
}
