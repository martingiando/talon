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
  const [{ data: viaje, error: e1 }, { data: yo, error: e2 }] = await Promise.all([
    supabase.from('viajes').select('nombre, destino, inicio, fin, moneda, portada_ruta').eq('id', viajeId).maybeSingle(),
    supabase.from('integrantes').select('rol').eq('viaje_id', viajeId).eq('usuario_id', usuario?.id ?? '').maybeSingle(),
  ])
  if (e1 ?? e2) throw e1 ?? e2
  if (!viaje) notFound()
  const { portada_ruta, ...inicial } = viaje
  const url = portada_ruta ? (await supabase.storage.from('portadas').createSignedUrl(portada_ruta, 3600)).data?.signedUrl ?? null : null
  return (
    <>
      <div className="sec"><h2>Editar viaje</h2><Link href={`/viajes/${viajeId}/integrantes`}>Integrantes</Link></div>
      <FormularioViaje accion={editarViaje.bind(null, viajeId)} inicial={inicial} boton="Guardá los cambios" portada={{ viajeId, url }} />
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
