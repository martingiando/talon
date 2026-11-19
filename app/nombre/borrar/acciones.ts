'use server'

import { borrarViajeConArchivos } from '@/lib/borrarViaje'
import { hoyISO } from '@/lib/fechas'
import { alIrme, armarSucesores } from '@/lib/integrantes'
import { crearClienteServidor, misViajesConIntegrantes, usuarioActual } from '@/lib/supabase/server'

export async function borrarMiCuenta(elegidos: Record<string, string>): Promise<{ error: string } | null> {
  if (!(await usuarioActual())) return { error: 'Tenés que iniciar sesión.' }
  const supabase = await crearClienteServidor()
  let mios
  try {
    mios = await misViajesConIntegrantes()
  } catch {
    return { error: 'No pudimos leer tus viajes. Probá de nuevo.' }
  }
  const viajes = mios.map((v) => ({
    id: v.viaje.id,
    nombre: v.viaje.nombre,
    al: alIrme(v.viaje, v.integrantes, v.yo, hoyISO()),
  }))
  // validar todo antes de borrar nada
  const s = armarSucesores(viajes, elegidos)
  if (!s.ok) return { error: `Elegí quién sigue organizando ${s.falta}.` }
  for (const v of viajes.filter((v) => v.al.tipo === 'se-borra')) {
    if ((await borrarViajeConArchivos(supabase, v.id)) !== 'ok') return { error: `No pudimos borrar "${v.nombre}". Probá de nuevo.` }
  }
  const { error } = await supabase.rpc('borrar_mi_cuenta', { p_sucesores: s.sucesores })
  if (error) {
    return { error: ['solo_en_viaje', 'sucesor_invalido'].includes(error.message)
      ? 'Algo cambió en tus viajes. Volvé a abrir esta pantalla.'
      : 'No pudimos borrar tu cuenta. Probá de nuevo.' }
  }
  // auth-js 2.119 saca la sesión local antes de llamar al servidor: anda aunque la cuenta ya no exista
  await supabase.auth.signOut({ scope: 'local' })
  return null
}
