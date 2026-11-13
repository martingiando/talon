import { notFound, redirect } from 'next/navigation'
import { categoriaDe } from '@/lib/pagos/leer'
import { formatNumero } from '@/lib/plata'
import { crearClienteServidor } from '@/lib/supabase/server'
import { crearGasto } from '../../acciones'
import { FormularioGasto } from '../../FormularioGasto'

export default async function Nuevo({ params, searchParams }: {
  params: Promise<{ viajeId: string }>
  searchParams: Promise<{ reserva?: string }>
}) {
  const { viajeId } = await params
  const { reserva } = await searchParams
  const supabase = await crearClienteServidor()
  const [{ data: viaje }, { data: r }, { data: g }] = await Promise.all([
    supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle(),
    reserva ? supabase.from('reservas').select('*').eq('id', reserva).eq('viaje_id', viajeId).maybeSingle() : { data: null },
    reserva ? supabase.from('gastos').select('id').eq('reserva_id', reserva).eq('viaje_id', viajeId).maybeSingle() : { data: null },
  ])
  if (!viaje || (reserva && !r)) notFound()
  if (g) redirect(`/viajes/${viajeId}/pagos/gasto/${g.id}`)
  const inicial: Record<string, string> = { moneda: r?.moneda ?? viaje.moneda }
  if (r) {
    inicial.concepto = r.titulo
    inicial.categoria = categoriaDe(r.tipo)
    if (r.precio_cents) inicial.total = formatNumero(r.precio_cents)
  }
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <div className="sec" style={{ padding: 0 }}><h2>{r ? 'Agregá el costo' : 'Cargá un gasto'}</h2></div>
      <FormularioGasto inicial={inicial} boton="Guardá el gasto" accion={crearGasto.bind(null, viajeId, r?.id ?? null)} />
    </div>
  )
}
