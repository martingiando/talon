import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Volver } from '@/components/Volver'
import { hoyISO } from '@/lib/fechas'
import { tituloViaje } from '@/lib/titulo'
import { TIPOS } from '@/lib/reservas/tipos'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import type { TipoReserva } from '@/lib/supabase/filas'
import { crearReserva } from '../acciones'
import { FormularioReserva } from '../FormularioReserva'

const PASOS: { titulo: string; tipos: TipoReserva[] }[] = [
  { titulo: 'Viajar y dormir', tipos: ['transporte', 'alojamiento', 'alquiler_auto'] },
  { titulo: 'Para hacer', tipos: ['parque', 'excursion'] },
  { titulo: 'Todo junto', tipos: ['paquete'] },
  { titulo: 'Otros', tipos: ['extra'] },
]
const LINEA: Record<TipoReserva, string> = {
  transporte: 'Vuelos, micros, trenes o barcos, con sus tramos.',
  alojamiento: 'Hotel, departamento o cabaña.',
  alquiler_auto: 'Retiro y devolución del auto.',
  parque: 'Válidas por días o por fechas, para uno o varios parques.',
  excursion: 'Una salida o actividad con punto de encuentro.',
  paquete: 'Una compra que incluye varias cosas, como vuelo y hotel.',
  extra: 'Seguro de viaje, cochecito o lo que quieras tener anotado.',
}

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Agregá una reserva')
}

export default async function Nueva({ params, searchParams }: {
  params: Promise<{ viajeId: string }>
  searchParams: Promise<{ tipo?: string; grupo?: string; estado?: string; incluida_en?: string }>
}) {
  const { viajeId } = await params
  const { tipo, grupo, estado, incluida_en } = await searchParams
  const incluidaEn = incluida_en || null
  const elegido = tipo && tipo in TIPOS && !(incluidaEn && tipo === 'paquete') ? (tipo as TipoReserva) : null

  if (!elegido) {
    const resto = new URLSearchParams()
    if (grupo) resto.set('grupo', grupo)
    if (estado === 'opcion') resto.set('estado', 'opcion')
    if (incluidaEn) resto.set('incluida_en', incluidaEn)
    return (
      <div className="angosto" style={{ paddingTop: 16 }}>
        <Volver href={`/viajes/${viajeId}/reservas`} texto="Reservas" />
        <div className="sec"><h1>¿Qué querés agregar?</h1></div>
        {PASOS.map((p) => {
          const ks = p.tipos.filter((k) => !(incluidaEn && k === 'paquete'))
          return ks.length > 0 && (
            <section key={p.titulo} aria-label={p.titulo}>
              <div className="sec"><h2>{p.titulo}</h2></div>
              {ks.map((k) => {
                const q = new URLSearchParams(resto); q.set('tipo', k)
                return (
                  <Link key={k} className="pass" href={`/viajes/${viajeId}/reservas/nueva?${q}`}>
                    <span className="main"><b className="title">{TIPOS[k].etiqueta}</b><span className="mute sm">{LINEA[k]}</span></span>
                  </Link>
                )
              })}
            </section>
          )
        })}
      </div>
    )
  }

  const supabase = await crearClienteServidor()
  const [user, { data: viaje, error: e1 }, { data: gs, error: e2 }, { data: ints, error: e3 }] = await Promise.all([
    usuarioActual(),
    supabase.from('viajes').select('moneda, inicio, fin').eq('id', viajeId).maybeSingle(),
    supabase.from('reservas').select('grupo').eq('viaje_id', viajeId).not('grupo', 'is', null),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
  ])
  if (e1 ?? e2 ?? e3) throw e1 ?? e2 ?? e3
  if (!viaje) notFound()
  const grupos = [...new Set((gs ?? []).map((g) => g.grupo as string))]
  const integrantes = (ints ?? []).map((i) => ({ id: i.id, nombre: i.nombre, soyYo: i.usuario_id === user?.id })).sort((a, b) => Number(b.soyYo) - Number(a.soyYo))
  return (
    <div className="angosto" style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <Volver href={`/viajes/${viajeId}/reservas`} texto="Reservas" />
      <div className="sec" style={{ padding: 0 }}><h1>Agregá una reserva</h1></div>
      <p className="mute" style={{ marginTop: -8 }}>{TIPOS[elegido].etiqueta}</p>
      <FormularioReserva
        cancelar={`/viajes/${viajeId}/reservas`}
        viajeId={viajeId} viaje={viaje} tipo={elegido} integrantes={integrantes} hoy={hoyISO()} grupos={grupos} monedaViaje={viaje.moneda} incluida={!!incluidaEn}
        inicial={grupo || estado === 'opcion' ? { ...(grupo && { grupo }), estado: 'opcion' } : { estado: 'reservada' }} boton="Guardá la reserva"
        accion={crearReserva.bind(null, viajeId, elegido, incluidaEn)}
      />
    </div>
  )
}
