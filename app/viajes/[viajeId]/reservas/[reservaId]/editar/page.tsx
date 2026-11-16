import { notFound } from 'next/navigation'
import { Volver } from '@/components/Volver'
import { hoyISO } from '@/lib/fechas'
import { tituloViaje } from '@/lib/titulo'
import { porDiaYTipo } from '@/lib/reservas/agrupar'
import { aValores } from '@/lib/reservas/tipos'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { editarReserva } from '../../acciones'
import { FormularioReserva } from '../../FormularioReserva'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Editá la reserva')
}

export default async function Editar({ params }: { params: Promise<{ viajeId: string; reservaId: string }> }) {
  const { viajeId, reservaId } = await params
  const supabase = await crearClienteServidor()
  const [user, { data: viaje, error: e1 }, { data: r, error: e2 }, { data: gs, error: e3 }, { data: gasto, error: e4 }, { data: ints, error: e5 }] = await Promise.all([
    usuarioActual(),
    supabase.from('viajes').select('moneda, inicio, fin').eq('id', viajeId).maybeSingle(),
    supabase.from('reservas').select('*').eq('id', reservaId).eq('viaje_id', viajeId).maybeSingle(),
    supabase.from('reservas').select('grupo').eq('viaje_id', viajeId).not('grupo', 'is', null),
    supabase.from('gastos').select('id').eq('reserva_id', reservaId).maybeSingle(),
    supabase.from('integrantes').select('*').eq('viaje_id', viajeId),
  ])
  if (e1 ?? e2 ?? e3 ?? e4 ?? e5) throw e1 ?? e2 ?? e3 ?? e4 ?? e5
  if (!viaje || !r) notFound()
  const incluidas = r.tipo === 'paquete'
    ? ((await supabase.from('reservas').select('id, titulo, tipo, inicio').eq('incluida_en', r.id)).data ?? []).sort(porDiaYTipo)
    : undefined
  const integrantes = (ints ?? []).map((i) => ({ id: i.id, nombre: i.nombre, soyYo: i.usuario_id === user?.id })).sort((a, b) => Number(b.soyYo) - Number(a.soyYo))
  return (
    <div className="angosto" style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
      <Volver href={`/viajes/${viajeId}/reservas/${reservaId}`} texto={r.titulo} />
      <div className="sec" style={{ padding: 0 }}><h1>Editá la reserva</h1></div>
      <FormularioReserva
        cancelar={`/viajes/${viajeId}/reservas/${reservaId}`}
        viajeId={viajeId} viaje={viaje} tipo={r.tipo} grupos={[...new Set((gs ?? []).map((g) => g.grupo as string))]}
        monedaViaje={viaje.moneda} incluida={!!r.incluida_en} incluidasExistentes={incluidas}
        inicial={aValores(r, r.tipo)} integrantes={integrantes} hoy={hoyISO()} boton="Guardá los cambios" editando gastoId={gasto?.id}
        accion={editarReserva.bind(null, viajeId, reservaId, r.tipo)}
      />
    </div>
  )
}
