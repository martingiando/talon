'use server'

import { headers } from 'next/headers'
import { destinoSeguro } from '@/lib/destino'
import { crearClienteServidor } from '@/lib/supabase/server'

type Estado = { enviado: boolean; error?: string }

export async function pedirLink(_prev: Estado, form: FormData): Promise<Estado> {
  const email = String(form.get('email') ?? '').trim()
  if (!email) return { enviado: false, error: 'Escribí tu mail.' }
  const origin = (await headers()).get('origin')
  const next = destinoSeguro(String(form.get('next') ?? ''))
  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}` },
  })
  return error ? { enviado: false, error: error.message } : { enviado: true }
}
