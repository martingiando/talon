import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Confirmar } from '@/components/Confirmar'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { borrarViaje, editarViaje } from '../../acciones'
import { FormularioViaje } from '../../FormularioViaje'

export default async function EditarViaje({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const usuario = await usuarioActual()
  const [{ data: viaje }, { data: yo }] = await Promise.all([
    supabase.from('viajes').select('nombre, destino, inicio, fin, moneda').eq('id', viajeId).maybeSingle(),
    supabase.from('integrantes').select('rol').eq('viaje_id', viajeId).eq('usuario_id', usuario?.id ?? '').maybeSingle(),
  ])
  if (!viaje) notFound()
  return (
    <>
      <div className="sec"><h2>Editar viaje</h2><Link href={`/viajes/${viajeId}/integrantes`}>Integrantes</Link></div>
      <FormularioViaje accion={editarViaje.bind(null, viajeId)} inicial={viaje} boton="Guardá los cambios" />
      {yo?.rol === 'organizador' && (
        <div style={{ marginTop: 32 }}>
          <Confirmar
            titulo="Borrá el viaje"
            texto={`¿Borramos ${viaje.nombre}? Se borran sus reservas, gastos y pagos. No se puede deshacer.`}
            confirmar="Borrá el viaje"
            accion={borrarViaje.bind(null, viajeId)}
          />
        </div>
      )}
    </>
  )
}
