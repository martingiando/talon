import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { TIPOS } from '@/lib/reservas/tipos'
import { crearClienteServidor } from '@/lib/supabase/server'
import type { TipoReserva } from '@/lib/supabase/filas'
import { crearReserva } from '../acciones'
import { FormularioReserva } from '../FormularioReserva'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Agregá una reserva')
}

export default async function Nueva({ params, searchParams }: {
  params: Promise<{ viajeId: string }>
  searchParams: Promise<{ tipo?: string; grupo?: string; incluida_en?: string }>
}) {
  const { viajeId } = await params
  const { tipo, grupo, incluida_en } = await searchParams
  const incluidaEn = incluida_en || null
  const elegido = tipo && tipo in TIPOS && !(incluidaEn && tipo === 'paquete') ? (tipo as TipoReserva) : null

  if (!elegido) {
    const resto = new URLSearchParams()
    if (grupo) resto.set('grupo', grupo)
    if (incluidaEn) resto.set('incluida_en', incluidaEn)
    return (
      <div style={{ paddingTop: 16 }}>
        <Volver href={`/viajes/${viajeId}/reservas`} texto="Reservas" />
        <div className="sec"><h1>¿Qué querés agregar?</h1></div>
        {(Object.keys(TIPOS) as TipoReserva[]).filter((k) => !(incluidaEn && k === 'paquete')).map((k) => {
          const q = new URLSearchParams(resto); q.set('tipo', k)
          return (
            <Link key={k} className="pass" href={`/viajes/${viajeId}/reservas/nueva?${q}`}>
              <span className="main"><b className="title">{TIPOS[k].etiqueta}</b></span>
            </Link>
          )
        })}
      </div>
    )
  }

  const supabase = await crearClienteServidor()
  const [{ data: viaje, error: e1 }, { data: gs, error: e2 }] = await Promise.all([
    supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle(),
    supabase.from('reservas').select('grupo').eq('viaje_id', viajeId).not('grupo', 'is', null),
  ])
  if (e1 ?? e2) throw e1 ?? e2
  if (!viaje) notFound()
  const grupos = [...new Set((gs ?? []).map((g) => g.grupo as string))]
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <Volver href={`/viajes/${viajeId}/reservas`} texto="Reservas" />
      <div className="sec" style={{ padding: 0 }}><h1>{TIPOS[elegido].etiqueta}</h1></div>
      <FormularioReserva
        cancelar={`/viajes/${viajeId}/reservas`}
        viajeId={viajeId} tipo={elegido} grupos={grupos} monedaViaje={viaje.moneda} incluida={!!incluidaEn}
        inicial={grupo ? { grupo } : {}} boton="Guardá la reserva"
        accion={crearReserva.bind(null, viajeId, elegido, incluidaEn)}
      />
    </div>
  )
}
