'use server'

import { redirect } from 'next/navigation'
import { destinoTrasNombre, leerNombre, nombreDeCuenta, nombresPorDefecto } from '@/lib/nombre'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'

type Estado = { error?: string; nombre?: string; destino?: string }

/** Guarda el nombre general y lo pasa a los viajes donde no pusiste otro. */
export async function guardarNombre(_prev: Estado, form: FormData): Promise<Estado> {
  const escrito = String(form.get('nombre') ?? '')
  const leido = leerNombre(form)
  if ('error' in leido) return { error: leido.error, nombre: escrito }
  const usuario = await usuarioActual()
  if (!usuario) redirect('/login')
  const supabase = await crearClienteServidor()
  const fallo = { error: 'No pudimos guardar tu nombre. Probá de nuevo.', nombre: escrito }

  // el anterior sale de la cuenta y no del JWT: otra sesión pudo haberlo puesto hace un rato
  const { data: cuenta, error: errorCuenta } = await supabase.auth.getUser()
  if (errorCuenta) return fallo
  // primero los viajes: si después falla la cuenta, al reintentar el nombre anterior sigue siendo el mismo
  const viejos = nombresPorDefecto(usuario.email, nombreDeCuenta(cuenta.user.user_metadata))
  if (viejos.length) {
    const { error } = await supabase.from('integrantes').update({ nombre: leido.nombre }).eq('usuario_id', usuario.id).in('nombre', viejos)
    if (error) return fallo
  }
  const { error } = await supabase.auth.updateUser({ data: { full_name: leido.nombre } })
  if (error) return fallo
  // el proxy lee el nombre del JWT: sin uno nuevo, volvería a pedirlo
  const { error: errorSesion } = await supabase.auth.refreshSession()
  if (errorSesion) return fallo
  // carga completa en el cliente, como al entrar con el código: /invitacion/… es un route handler
  return { destino: destinoTrasNombre(String(form.get('next') ?? '')) }
}
