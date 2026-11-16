import { notFound, redirect } from 'next/navigation'
import { categoriaDe, puedeTenerGasto } from '@/lib/pagos/leer'
import { formatNumero } from '@/lib/plata'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { crearClienteServidor } from '@/lib/supabase/server'
import { crearGasto } from '../../acciones'
import { FormularioGasto } from '../../FormularioGasto'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Agregá algo por pagar')
}

export default async function Nuevo({ params, searchParams }: {
  params: Promise<{ viajeId: string }>
  searchParams: Promise<{ reserva?: string }>
}) {
  const { viajeId } = await params
  const { reserva } = await searchParams
  const supabase = await crearClienteServidor()
  const [{ data: viaje, error: e1 }, { data: r, error: e2 }, { data: g, error: e3 }] = await Promise.all([
    supabase.from('viajes').select('moneda, inicio').eq('id', viajeId).maybeSingle(),
    reserva ? supabase.from('reservas').select('*').eq('id', reserva).eq('viaje_id', viajeId).maybeSingle() : { data: null, error: null },
    reserva ? supabase.from('gastos').select('id').eq('reserva_id', reserva).eq('viaje_id', viajeId).maybeSingle() : { data: null, error: null },
  ])
  if (e1 ?? e2 ?? e3) throw e1 ?? e2 ?? e3
  if (!viaje || (reserva && !r)) notFound()
  if (r && !puedeTenerGasto(r)) notFound()
  if (g) redirect(`/viajes/${viajeId}/pagos/gasto/${g.id}`)
  const inicial: Record<string, string> = { moneda: r?.moneda ?? viaje.moneda }
  if (r) {
    inicial.concepto = r.titulo
    inicial.categoria = categoriaDe(r.tipo)
    if (r.precio_cents) inicial.total = formatNumero(r.precio_cents)
  }
  return (
    <div className="angosto" style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <Volver href={`/viajes/${viajeId}/pagos`} texto="Pagos" />
      <div className="sec" style={{ padding: 0 }}><h1>{r ? 'Agregá el costo' : 'Agregá algo por pagar'}</h1></div>
      <FormularioGasto conSinPrecio={!r} inicioViaje={viaje.inicio} alojamiento={r?.tipo === 'alojamiento'} para={r?.titulo} cancelar={`/viajes/${viajeId}/pagos`} inicial={inicial} boton="Guardá el gasto" accion={crearGasto.bind(null, viajeId, r?.id ?? null)} />
    </div>
  )
}
