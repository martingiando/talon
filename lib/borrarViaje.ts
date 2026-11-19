import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/tipos'

export async function borrarViajeConArchivos(
  supabase: SupabaseClient<Database>,
  viajeId: string,
): Promise<'ok' | 'solo_organizador' | 'archivos'> {
  // lo que hay en Storage bajo la carpeta del viaje (la base solo se lo da a quien organiza), no lo que dice la tabla
  // adjuntos: así una fila sin archivo no traba, y no quedan tickets ni portadas viejas
  const archivos = () => supabase.rpc('archivos_de_viaje', { p_viaje: viajeId })
  const { data, error: noOrganiza } = await archivos()
  if (noOrganiza) return 'solo_organizador'
  // Storage antes del delete: al borrar el viaje se van sus integrantes y RLS ya no deja tocar los objetos
  for (const bucket of ['adjuntos', 'portadas'] as const) {
    const rutas = data.filter((a) => a.bucket === bucket).map((a) => a.nombre)
    for (let i = 0; i < rutas.length; i += 1000) await supabase.storage.from(bucket).remove(rutas.slice(i, i + 1000)) // Storage borra hasta 1.000 por pedido
  }
  // RLS que niega un remove no da error: se vuelve a preguntar qué quedó
  const quedan = await archivos()
  if (quedan.error || quedan.data.length) return 'archivos'
  const { error: e, count } = await supabase.from('viajes').delete({ count: 'exact' }).eq('id', viajeId)
  if (e || !count) return 'solo_organizador'
  return 'ok'
}
