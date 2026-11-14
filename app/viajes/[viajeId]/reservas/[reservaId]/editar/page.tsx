import { notFound } from 'next/navigation'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { aValores } from '@/lib/reservas/tipos'
import { crearClienteServidor } from '@/lib/supabase/server'
import { editarReserva } from '../../acciones'
import { FormularioReserva } from '../../FormularioReserva'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Editá la reserva')
}

export default async function Editar({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const supabase = await crearClienteServidor()
  const [{ data: viaje, error: e1 }, { data: r, error: e2 }, { data: gs, error: e3 }, { data: gasto, error: e4 }] = await Promise.all([
    supabase.from('viajes').select('moneda, inicio').eq('id', viajeId).maybeSingle(),
    supabase.from('reservas').select('*').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle(),
    supabase.from('reservas').select('grupo').eq('viaje_id', viajeId).not('grupo', 'is', null),
    supabase.from('gastos').select('id').eq('reserva_id', reservaId).maybeSingle(),
  ])
  if (e1 ?? e2 ?? e3 ?? e4) throw e1 ?? e2 ?? e3 ?? e4
  if (!viaje || !r) notFound()
  const incluidas = r.tipo === 'paquete'
    ? (await supabase.from('reservas').select('id, titulo').eq('incluida_en', r.id).order('inicio')).data ?? []
    : undefined
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <Volver href={`/viajes/${viajeId}/reservas/${reservaId}`} texto={r.titulo} />
      <div className="sec" style={{ padding: 0 }}><h1>Editá la reserva</h1></div>
      <FormularioReserva
        cancelar={`/viajes/${viajeId}/reservas/${reservaId}`}
        viajeId={viajeId} inicioViaje={viaje.inicio} tipo={r.tipo} grupos={[...new Set((gs ?? []).map((g) => g.grupo as string))]}
        monedaViaje={viaje.moneda} incluida={!!r.incluida_en} incluidasExistentes={incluidas}
        inicial={aValores(r, r.tipo)} boton="Guardá los cambios" editando gastoId={gasto?.id}
        accion={editarReserva.bind(null, viajeId, reservaId, r.tipo)}
      />
    </div>
  )
}
