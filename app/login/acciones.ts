'use server'

import { headers } from 'next/headers'
import { destinoSeguro } from '@/lib/destino'
import { urlBase } from '@/lib/sitio'
import { crearClienteServidor } from '@/lib/supabase/server'

type Estado = { enviado: boolean; error?: string }

export async function pedirLink(_prev: Estado, form: FormData): Promise<Estado> {
  const email = String(form.get('email') ?? '').trim()
  if (!email) return { enviado: false, error: 'Escribí tu mail.' }
  const base = urlBase(await headers())
  const next = destinoSeguro(String(form.get('next') ?? ''))
  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${base}/auth/confirm?next=${encodeURIComponent(next)}` },
  })
  if (!error) return { enviado: true }
  const limite = error.status === 429 || (error.code ?? '').includes('rate_limit')
  return { enviado: false, error: limite ? 'Esperá un minuto y pedí otro link.' : 'No pudimos mandar el link. Probá de nuevo.' }
}
