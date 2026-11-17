import { notFound } from 'next/navigation'
import { AvisoSinRed } from '@/components/SinRed'
import { coloresDeCiudad, nochesDelViaje } from '@/lib/ciudades'
import { armarHoy } from '@/lib/hoy'
import { crearClienteServidor, usuarioActual, viajeDe } from '@/lib/supabase/server'
import { tituloViaje } from '@/lib/titulo'
import { Visita } from '@/components/Visita'
import { Hoy } from './Hoy'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Hoy')
}

export default async function PaginaHoy({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const [user, { data: viaje, error: e1 }, { data: reservas, error: e2 }, { data: planes, error: e3 }, { data: adjuntos, error: e4 }, { data: gastos, error: e5 }, { data: gastosViaje, error: e6 }, { data: integrantes, error: e7 }] = await Promise.all([
    usuarioActual(),
    viajeDe(viajeId),
    supabase.from('reservas').select('*').eq('viaje_id', viajeId),
    supabase.from('planes').select('*').eq('viaje_id', viajeId),
    supabase.from('adjuntos').select('id, reserva_id, nombre, tipo_mime').eq('viaje_id', viajeId).order('creado_en'),
    supabase.from('gastos').select('*, pagos(*)').eq('viaje_id', viajeId),
    supabase.from('gastos_viaje').select('*').eq('viaje_id', viajeId),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
  ])
  const fallo = e1 ?? e2 ?? e3 ?? e4 ?? e5 ?? e6 ?? e7
  if (fallo) throw fallo
  if (!viaje) notFound()
  // todos los días del viaje: el día de hoy lo elige el teléfono, con su reloj
  const dias = armarHoy({ viaje, reservas: reservas ?? [], planes: planes ?? [], adjuntos: adjuntos ?? [], gastos: gastos ?? [] })
  // el mismo orden que Días y el Resumen, así cada ciudad tiene el mismo color en todas las pantallas
  const colores = Object.fromEntries(coloresDeCiudad(nochesDelViaje(viaje, reservas ?? []).map((n) => n.ciudad)))
  // como en Pagos: quién es "Vos", y "Vos" primero entre los chips
  const yo = (integrantes ?? []).find((i) => i.usuario_id === user?.id)?.id ?? ''
  const quienes = (integrantes ?? []).map((i) => ({ id: i.id, nombre: i.nombre, soyYo: i.id === yo })).sort((a, b) => Number(b.soyYo) - Number(a.soyYo))
  const armadoEn = Date.now()

  return (
    <>
      <h1 className="vh">Hoy</h1>
      <AvisoSinRed armadoEn={armadoEn} final="Los gastos que anotes se suben cuando abras Talón con señal." />
      <Hoy viajeId={viajeId} viaje={{ inicio: viaje.inicio, fin: viaje.fin }} dias={dias} colores={colores} armadoEn={armadoEn}
        gastos={gastosViaje ?? []} quienes={quienes} moneda={viaje.moneda} usuarioId={user?.id ?? ''} />
      <Visita />
    </>
  )
}
