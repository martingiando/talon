import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Volver } from '@/components/Volver'
import { activo } from '@/lib/integrantes'
import { tituloViaje } from '@/lib/titulo'
import { Confirmar } from '@/components/Confirmar'
import { crearClienteServidor, usuarioActual, viajeDe } from '@/lib/supabase/server'
import { borrarViaje, editarViaje } from '../../acciones'
import { FormularioViaje } from '../../FormularioViaje'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Editá el viaje')
}

export default async function EditarViaje({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const [usuario, { data: viaje, error: e1 }, { data: gente, error: e2 }] = await Promise.all([
    usuarioActual(),
    viajeDe(viajeId),
    supabase.from('integrantes').select('nombre, rol, usuario_id, se_fue_en').eq('viaje_id', viajeId).order('nombre'),
  ])
  if (e1 ?? e2) throw e1 ?? e2
  if (!viaje) notFound()
  const yo = gente?.find((i) => i.usuario_id === usuario?.id)
  // al formulario (cliente) van solo los campos que edita
  const { portada_ruta, nombre, destino, inicio, fin, moneda } = viaje
  const inicial = { nombre, destino, inicio, fin, moneda }
  const url = portada_ruta ? (await supabase.storage.from('portadas').createSignedUrl(portada_ruta, 3600)).data?.signedUrl ?? null : null
  const nombres = (gente ?? []).filter(activo).map((i) => i.nombre)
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
