import { notFound } from 'next/navigation'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { Confirmar } from '@/components/Confirmar'
import { formatNumero } from '@/lib/plata'
import { crearClienteServidor, viajeDe } from '@/lib/supabase/server'
import { borrarGasto, editarGasto } from '../../acciones'
import { FormularioGasto } from '../../FormularioGasto'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Editá el gasto')
}

export default async function Editar({ params }: { params: Promise<{ viajeId: string; gastoId: string }> }) {
  const { viajeId, gastoId } = await params
  const supabase = await crearClienteServidor()
  const [{ data: g, error }, { data: viaje }] = await Promise.all([
    supabase.from('gastos').select('*, pagos(id)').eq('id', gastoId).eq('viaje_id', viajeId).maybeSingle(),
    viajeDe(viajeId),
  ])
  if (error) throw error
  if (!g) notFound()
  const { data: res } = g.reserva_id ? await supabase.from('reservas').select('tipo').eq('id', g.reserva_id).maybeSingle() : { data: null }
  return (
    <div className="angosto" style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <Volver href={`/viajes/${viajeId}/pagos`} texto="Pagos" />
      <div className="sec" style={{ padding: 0 }}><h1>Editá el gasto</h1></div>
      <FormularioGasto conSinPrecio={!g.reserva_id} inicioViaje={viaje?.inicio ?? ''} cancelar={`/viajes/${viajeId}/pagos`} monedaFija={g.pagos.length > 0} alojamiento={res?.tipo === 'alojamiento'} boton="Guardá los cambios" accion={editarGasto.bind(null, viajeId, gastoId)}
        inicial={{ concepto: g.concepto, categoria: g.categoria, total: g.total_cents == null ? '' : formatNumero(g.total_cents), moneda: g.moneda, sin_precio: g.total_cents == null ? 'on' : '', fecha_limite: g.fecha_limite ?? '', ...(g.en_alojamiento && { en_alojamiento: 'on' }) }} />
      <Confirmar clase="linkbtn" titulo="Eliminá el gasto" texto={`¿Eliminás "${g.concepto}"?`} confirmar="Eliminá el gasto" accion={borrarGasto.bind(null, viajeId, gastoId)} />
    </div>
  )
}
