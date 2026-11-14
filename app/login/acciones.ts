'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { destinoSeguro } from '@/lib/destino'
import { urlBase } from '@/lib/sitio'
import { crearClienteServidor } from '@/lib/supabase/server'

type Estado = { enviado: boolean; error?: string; email?: string }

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
  if (!error) return { enviado: true, email }
  const limite = error.status === 429 || (error.code ?? '').includes('rate_limit')
  return { enviado: false, error: limite ? 'Esperá un minuto y pedí otro link.' : 'No pudimos mandar el link. Probá de nuevo.' }
}

export async function entrarConCodigo(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get('email') ?? '').trim()
  const codigo = String(form.get('codigo') ?? '').trim()
  const malo = { error: 'Ese código no anda. Pedí otro link.' }
  if (!/^\d{6}$/.test(codigo)) return malo
  const { error } = await (await crearClienteServidor()).auth.verifyOtp({ email, token: codigo, type: 'email' })
  if (error) return malo
  redirect(destinoSeguro(String(form.get('next') ?? '')))
}
