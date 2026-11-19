import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './tipos'

let cliente: SupabaseClient<Database> | null = null

export function crearClienteNavegador(): SupabaseClient<Database> {
  cliente ??= createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    // se entra solo con el código: una sesión que llega en la URL (un link armado por otro) no se toma
    { auth: { detectSessionInUrl: false } },
  )
  return cliente
}
