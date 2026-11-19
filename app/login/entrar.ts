import { destinoSeguro } from '@/lib/destino'
import { mensajeAuth } from '@/lib/login'
import { nombreDeCuenta } from '@/lib/nombre'
import { crearClienteNavegador } from '@/lib/supabase/client'

// Corre en el navegador: Supabase cuenta los límites por la IP de cada persona y no por la del servidor.

// veces: cuántos códigos seguidos se mandaron a ese mail, para decir "otro código"
export type EstadoPedido = { enviado: boolean; error?: string; email?: string; veces?: number }

export async function pedirCodigo(prev: EstadoPedido, form: FormData, captchaToken: string | null): Promise<EstadoPedido> {
  const email = String(form.get('email') ?? '').trim()
  if (!email) return { enviado: false, error: 'Escribí tu mail.' }
  const mismo = prev.enviado && prev.email === email
  // sin token igual se pregunta: con el captcha prendido Supabase contesta captcha_failed, y si se apaga en el
  // panel el login vuelve a andar aunque Cloudflare no cargue
  const { error } = await crearClienteNavegador().auth.signInWithOtp({ email, options: { captchaToken: captchaToken ?? undefined } })
  if (!error) return { enviado: true, email, veces: mismo ? (prev.veces ?? 1) + 1 : 1 }
  const mensaje = mensajeAuth(error, 'pedir')
  // si falla un reenvío, el código anterior sigue valiendo: el paso 2 queda abierto
  return mismo ? { ...prev, error: mensaje } : { enviado: false, email, error: mensaje }
}

export type EstadoEntrada = { error?: string; destino?: string }

// devuelve el destino en vez de navegar: el cliente hace una carga completa, así el proxy y la sesión nueva corren enteros
export async function entrarConCodigo(_prev: EstadoEntrada, form: FormData): Promise<EstadoEntrada> {
  const email = String(form.get('email') ?? '').trim()
  const codigo = String(form.get('codigo') ?? '').trim()
  // cómo seguir ya está a la vista: las casillas vacías con el foco y "mandalo de nuevo"
  if (!/^\d{6}$/.test(codigo)) return { error: mensajeAuth({}, 'entrar') }
  const { data, error } = await crearClienteNavegador().auth.verifyOtp({ email, token: codigo, type: 'email' })
  if (error) return { error: mensajeAuth(error, 'entrar') }
  const next = destinoSeguro(String(form.get('next') ?? ''))
  return { destino: nombreDeCuenta(data.user?.user_metadata) ? next : `/nombre?next=${encodeURIComponent(next)}` }
}
