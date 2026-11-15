import { headers } from 'next/headers'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { Confirmar } from '@/components/Confirmar'
import { CopiarLink } from '@/components/CopiarLink'
import { urlBase } from '@/lib/sitio'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { regenerarLink, sacarIntegrante } from './acciones'
import { FormularioNombre } from './FormularioNombre'

export async function generateMetadata({ params }: { params: Promise<{ viajeId: string }> }) {
  return tituloViaje((await params).viajeId, 'Integrantes')
}

export default async function Integrantes({ params }: { params: Promise<{ viajeId: string }> }) {
  const { viajeId } = await params
  const supabase = await crearClienteServidor()
  const usuario = await usuarioActual()
  const { data: lista, error } = await supabase.from('integrantes').select('id, usuario_id, nombre, rol').eq('viaje_id', viajeId).order('nombre')
  if (error) throw error
  const integrantes = lista ?? []
  const yo = integrantes.find((i) => i.usuario_id === usuario?.id)
  const organiza = yo?.rol === 'organizador'

  let link = ''
  if (organiza) {
    const { data } = await supabase.from('invitaciones').select('token').eq('viaje_id', viajeId).maybeSingle()
    const h = await headers()
    if (data) link = `${urlBase(h)}/invitacion/${data.token}`
  }

  return (
    <div className="angosto">
      <Volver href={`/viajes/${viajeId}/editar`} texto="Ajustes del viaje" />
      <div className="sec"><h1>Integrantes</h1></div>
      <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 12 }}>
        {integrantes.map((i) => (
          <li key={i.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ overflowWrap: 'anywhere' }}>
              {i.nombre}{i.usuario_id === usuario?.id && ' (vos)'}
              {i.rol === 'organizador' && <span className="mute sm"> organiza</span>}
            </span>
            {organiza && i.rol !== 'organizador' && (
              <Confirmar
                titulo="Eliminá del viaje"
                texto={`¿Eliminamos a ${i.nombre} del viaje?`}
                confirmar="Eliminá del viaje"
                accion={sacarIntegrante.bind(null, viajeId, i.id)}
              />
            )}
          </li>
        ))}
      </ul>
      {organiza && link && (
        <div className="invitar">
          <p className="link-code">{link}</p>
          <CopiarLink link={link} />
          <p className="mute sm">Mandáselo a quien viaja con vos. Entra con su cuenta y queda en el viaje.</p>
          <Confirmar
            clase="linkbtn"
            titulo="Generá un link nuevo"
            texto="¿Generamos un link nuevo? El link anterior deja de funcionar."
            confirmar="Generá un link nuevo"
            accion={regenerarLink.bind(null, viajeId)}
          />
          <p className="mute sm">El link anterior deja de funcionar.</p>
        </div>
      )}
      {yo && <FormularioNombre viajeId={viajeId} nombre={yo.nombre} />}
    </div>
  )
}
