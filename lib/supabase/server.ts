import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { FilaIntegrante } from '@/lib/integrantes'
import { nombreDeCuenta } from '@/lib/nombre'
import type { Database } from './tipos'

export const crearClienteServidor = cache(async (): Promise<SupabaseClient<Database>> => {
  const cookieStore = await cookies()
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(toSet) {
          try {
            for (const { name, value, options } of toSet) cookieStore.set(name, value, options)
          } catch {
            // Server Component: cookies de solo lectura; el proxy refresca la sesión.
          }
        },
      },
    },
  )
})

// Lecturas compartidas entre layout, generateMetadata y página: una sola consulta por request.
export const viajeDe = cache(async (viajeId: string) =>
  (await crearClienteServidor()).from('viajes').select('*').eq('id', viajeId).maybeSingle())
export const reservaDe = cache(async (viajeId: string, reservaId: string) =>
  (await crearClienteServidor()).from('reservas').select('*').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle())

export const usuarioActual = cache(async (): Promise<{ id: string; email: string | null; nombre: string | null } | null> => {
  const supabase = await crearClienteServidor()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return null
  return { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : null, nombre: nombreDeCuenta(claims.user_metadata) }
})

// Todos mis viajes (RLS ya deja afuera los que dejé) con su gente, en una sola consulta. yo = id de mi fila.
export const misViajesConIntegrantes = cache(async (): Promise<
  { yo: string; viaje: { id: string; nombre: string; inicio: string; fin: string }; integrantes: FilaIntegrante[] }[]
> => {
  const uid = (await usuarioActual())?.id
  if (!uid) return []
  const { data, error } = await (await crearClienteServidor())
    .from('integrantes')
    .select('id, viajes(id, nombre, inicio, fin, integrantes(id, nombre, rol, creado_en, usuario_id, se_fue_en))')
    .eq('usuario_id', uid)
  if (error) throw error
  return (data ?? []).flatMap((f) => {
    const { integrantes, ...viaje } = f.viajes ?? {}
    return f.viajes ? [{ yo: f.id, viaje: viaje as { id: string; nombre: string; inicio: string; fin: string }, integrantes: integrantes ?? [] }] : []
  })
})
