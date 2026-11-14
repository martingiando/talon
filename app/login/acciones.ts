'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { destinoSeguro } from '@/lib/destino'
import { urlBase } from '@/lib/sitio'
import { crearClienteServidor } from '@/lib/supabase/server'

// veces: cuántos códigos seguidos se mandaron a ese mail, para decir "otro código"
type Estado = { enviado: boolean; error?: string; email?: string; veces?: number }

export async function pedirLink(prev: Estado, form: FormData): Promise<Estado> {
  const email = String(form.get('email') ?? '').trim()
  if (!email) return { enviado: false, error: 'Escribí tu mail.' }
  const base = urlBase(await headers())
  const next = destinoSeguro(String(form.get('next') ?? ''))
  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${base}/auth/confirm?next=${encodeURIComponent(next)}` },
  })
  const mismo = prev.enviado && prev.email === email
  if (!error) return { enviado: true, email, veces: mismo ? (prev.veces ?? 1) + 1 : 1 }
  const limite = error.status === 429 || (error.code ?? '').includes('rate_limit')
  const mensaje = limite ? 'Esperá un minuto y pedí otro código.' : 'No pudimos mandar el código. Probá de nuevo.'
  // si falla un reenvío, el código anterior sigue valiendo: el paso 2 queda abierto
  return mismo ? { ...prev, error: mensaje } : { enviado: false, email, error: mensaje }
}

export async function entrarConCodigo(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get('email') ?? '').trim()
  const codigo = String(form.get('codigo') ?? '').trim()
  const malo = { error: 'Ese código no es o ya venció.' } // cómo seguir ya está a la vista: las casillas vacías con el foco y "mandalo de nuevo"
  if (!/^\d{6}$/.test(codigo)) return malo
  const { error } = await (await crearClienteServidor()).auth.verifyOtp({ email, token: codigo, type: 'email' })
  if (error) return malo
  redirect(destinoSeguro(String(form.get('next') ?? '')))
}
