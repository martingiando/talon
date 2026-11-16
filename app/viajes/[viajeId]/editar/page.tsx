import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { Confirmar } from '@/components/Confirmar'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { borrarViaje, editarViaje } from '../../acciones'
import { FormularioViaje } from '../../FormularioViaje'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Editá el viaje')
}

export default async function EditarViaje({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const usuario = await usuarioActual()
  const [{ data: viaje, error: e1 }, { data: yo, error: e2 }, { data: gente, error: e3 }] = await Promise.all([
    supabase.from('viajes').select('nombre, destino, inicio, fin, moneda, portada_ruta').eq('id', viajeId).maybeSingle(),
    supabase.from('integrantes').select('rol').eq('viaje_id', viajeId).eq('usuario_id', usuario?.id ?? '').maybeSingle(),
    supabase.from('integrantes').select('nombre').eq('viaje_id', viajeId).order('nombre'),
  ])
  if (e1 ?? e2 ?? e3) throw e1 ?? e2 ?? e3
  if (!viaje) notFound()
  const { portada_ruta, ...inicial } = viaje
  const url = portada_ruta ? (await supabase.storage.from('portadas').createSignedUrl(portada_ruta, 3600)).data?.signedUrl ?? null : null
  const nombres = (gente ?? []).map((i) => i.nombre)
  const quienes = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0]
  return (
    <div className="angosto">
      <Volver href={`/viajes/${viajeId}`} texto={viaje.nombre} />
      <div className="sec"><h1>Editá el viaje</h1></div>
      <Link className="fila" href={`/viajes/${viajeId}/integrantes`} style={{ marginBottom: 16 }}>
        <span>Integrantes{quienes && <span className="mute"> · {quienes}</span>}</span>
        <span aria-hidden="true">›</span>
      </Link>
      <FormularioViaje accion={editarViaje.bind(null, viajeId)} inicial={inicial} boton="Guardá los cambios" cancelar={`/viajes/${viajeId}`} portada={{ viajeId, url }} />
      {yo?.rol === 'organizador' && (
        <div style={{ marginTop: 32 }}>
          <Confirmar
            clase="linkbtn"
            titulo="Eliminá el viaje"
            texto={`¿Eliminamos ${viaje.nombre}? Se eliminan sus reservas, gastos y pagos. No se puede deshacer.`}
            confirmar="Eliminá el viaje"
            accion={borrarViaje.bind(null, viajeId)}
          />
        </div>
      )}
    </div>
  )
}
