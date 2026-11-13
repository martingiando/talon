import { notFound } from 'next/navigation'
import { aValores } from '@/lib/reservas/tipos'
import { crearClienteServidor } from '@/lib/supabase/server'
import { editarReserva } from '../../acciones'
import { FormularioReserva } from '../../FormularioReserva'

export default async function Editar({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const supabase = await crearClienteServidor()
  const [{ data: viaje }, { data: r }, { data: gs }] = await Promise.all([
    supabase.from('viajes').select('moneda').eq('id', viajeId).maybeSingle(),
    supabase.from('reservas').select('*').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle(),
    supabase.from('reservas').select('grupo').eq('viaje_id', viajeId).not('grupo', 'is', null),
  ])
  if (!viaje || !r) notFound()
  const incluidas = r.tipo === 'paquete'
    ? (await supabase.from('reservas').select('id, titulo').eq('incluida_en', r.id).order('inicio')).data ?? []
    : undefined
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <div className="sec" style={{ padding: 0 }}><h2>Editá la reserva</h2></div>
      <FormularioReserva
        viajeId={viajeId} tipo={r.tipo} grupos={[...new Set((gs ?? []).map((g) => g.grupo as string))]}
        monedaViaje={viaje.moneda} incluida={!!r.incluida_en} incluidasExistentes={incluidas}
        inicial={aValores(r, r.tipo)} boton="Guardá los cambios" editando
        accion={editarReserva.bind(null, viajeId, reservaId, r.tipo)}
      />
    </div>
  )
}
