import { notFound } from 'next/navigation'
import { Confirmar } from '@/components/Confirmar'
import { formatNumero } from '@/lib/plata'
import { crearClienteServidor } from '@/lib/supabase/server'
import { borrarGasto, editarGasto } from '../../acciones'
import { FormularioGasto } from '../../FormularioGasto'

export default async function Editar({ params }: { params: Promise<{ viajeId: string; gastoId: string }> }) {
  const { viajeId, gastoId } = await params
  const supabase = await crearClienteServidor()
  const { data: g, error } = await supabase.from('gastos').select('*, pagos(id)').eq('id', gastoId).eq('viaje_id', viajeId).maybeSingle()
  if (error) throw error
  if (!g) notFound()
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <div className="sec" style={{ padding: 0 }}><h2>Editá el gasto</h2></div>
      <FormularioGasto monedaFija={g.pagos.length > 0} boton="Guardá los cambios" accion={editarGasto.bind(null, viajeId, gastoId)}
        inicial={{ concepto: g.concepto, categoria: g.categoria, total: formatNumero(g.total_cents), moneda: g.moneda, fecha_limite: g.fecha_limite ?? '' }} />
      <Confirmar titulo="Borrá el gasto" texto={`¿Borrar "${g.concepto}"?`} confirmar="Borrá el gasto" accion={borrarGasto.bind(null, viajeId, gastoId)} />
    </div>
  )
}
