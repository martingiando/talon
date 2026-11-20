'use server'

import { borrarViajeConArchivos } from '@/lib/borrarViaje'
import { hoyISO } from '@/lib/fechas'
import { alIrme, armarSucesores, type AlIrme } from '@/lib/integrantes'
import { crearClienteServidor, misViajesConIntegrantes, usuarioActual } from '@/lib/supabase/server'

const CAMBIO = 'Algo cambió en tus viajes. Volvé a abrir esta pantalla.'

/** `vistos` es lo que la pantalla mostró (un viaje y su tipo): si ya no coincide con lo de ahora, no se borra nada. */
export async function borrarMiCuenta(elegidos: Record<string, string>, vistos: { id: string; tipo: AlIrme['tipo'] }[]): Promise<{ error: string } | null> {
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
  const igual = (x: { id: string; tipo: string }[]) => x.map((v) => `${v.id}:${v.tipo}`).sort().join()
  const validos = Array.isArray(vistos) && vistos.every((v) => typeof v?.id === 'string' && typeof v?.tipo === 'string')
  if (!validos || igual(vistos) !== igual(viajes.map((v) => ({ id: v.id, tipo: v.al.tipo })))) return { error: CAMBIO }
  // validar todo antes de borrar nada
  const s = armarSucesores(viajes, elegidos)
  if (!s.ok) return { error: `Elegí quién sigue organizando ${s.falta}.` }
  for (const v of viajes.filter((v) => v.al.tipo === 'se-borra')) {
    if ((await borrarViajeConArchivos(supabase, v.id)) !== 'ok') return { error: `No pudimos borrar "${v.nombre}". Probá de nuevo.` }
  }
  const { error } = await supabase.rpc('borrar_mi_cuenta', { p_sucesores: s.sucesores })
  if (error) {
    return { error: ['solo_en_viaje', 'sucesor_invalido', 'ya_se_fue', 'no_es_integrante'].includes(error.message)
      ? CAMBIO
      : 'No pudimos borrar tu cuenta. Probá de nuevo.' }
  }
  // auth-js 2.119 saca la sesión local antes de llamar al servidor: anda aunque la cuenta ya no exista
  await supabase.auth.signOut({ scope: 'local' })
  return null
}
