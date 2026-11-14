'use server'

import { headers } from 'next/headers'
import { destinoSeguro } from '@/lib/destino'
import { nombreDeCuenta } from '@/lib/nombre'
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

// devuelve el destino en vez de redirect(): el cliente navega con una carga completa, porque un redirect de un
// server action a un route handler (/invitacion/…) no se sigue bien, y así el proxy y la sesión nueva corren enteros
export async function entrarConCodigo(_prev: { error?: string; destino?: string }, form: FormData): Promise<{ error?: string; destino?: string }> {
  const email = String(form.get('email') ?? '').trim()
  const codigo = String(form.get('codigo') ?? '').trim()
  const malo = { error: 'Ese código no es o ya venció.' } // cómo seguir ya está a la vista: las casillas vacías con el foco y "mandalo de nuevo"
  if (!/^\d{6}$/.test(codigo)) return malo
  const { data, error } = await (await crearClienteServidor()).auth.verifyOtp({ email, token: codigo, type: 'email' })
  if (error) return malo
  const next = destinoSeguro(String(form.get('next') ?? ''))
  return { destino: nombreDeCuenta(data.user?.user_metadata) ? next : `/nombre?next=${encodeURIComponent(next)}` }
}
