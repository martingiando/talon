import { headers } from 'next/headers'
import { Volver } from '@/components/Volver'
import { tituloViaje } from '@/lib/titulo'
import { Confirmar } from '@/components/Confirmar'
import { CompartirLink } from '@/components/CompartirLink'
import { urlBase } from '@/lib/sitio'
import { crearClienteServidor, usuarioActual, viajeDe } from '@/lib/supabase/server'
import { cambiarMiNombre, regenerarLink, sacarIntegrante } from './acciones'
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
  let viaje = ''
  if (organiza) {
    const { data } = await supabase.from('invitaciones').select('token').eq('viaje_id', viajeId).maybeSingle()
    const h = await headers()
    if (data) link = `${urlBase(h)}/invitacion/${data.token}`
    viaje = (await viajeDe(viajeId)).data?.nombre ?? ''
  }

  const pase = organiza && link && (
    <section className="pase-entrada invitacion" aria-labelledby="invita">
      <header className="pase-cabeza">
        <div className="pase-marca">
          <span className="pase-viaje">{viaje}</span>
          <span className="pase-clase">Pase de invitación</span>
        </div>
        <h2 id="invita"><span>Sumá a quien</span> <span>viaja con vos</span></h2>
        <p>Le mandás este link: quien lo abra entra con su mail y queda en el viaje.</p>
      </header>
      <div className="pasos">
        <div className="copia">
          <input readOnly aria-label="Link de invitación" value={link.replace(/^https?:\/\//, '')} />
          <CompartirLink link={link} titulo={viaje} />
        </div>
        <div className="otra sm">
          <Confirmar
            clase="linkbtn"
            titulo="Generá un link nuevo"
            texto="¿Generamos un link nuevo? El link anterior deja de funcionar."
            confirmar="Generá un link nuevo"
            accion={regenerarLink.bind(null, viajeId)}
          />
          <span className="mute">(el anterior deja de andar)</span>
        </div>
      </div>
    </section>
  )

  const viajan = (
    <section aria-labelledby="viajan">
      <div className="sec"><h2 id="viajan">Viajan</h2></div>
      <ul className="pass viajan">
        {integrantes.map((i) => {
          const soyYo = i.usuario_id === usuario?.id
          const quien = [soyYo && 'vos', i.rol === 'organizador' && 'organiza'].filter(Boolean).join(' · ')
          return (
            <li key={i.id}>
              <p className="quien">
                <span className="title">{i.nombre}</span>{' '}
                {quien && <span className="mute sm">{quien}</span>}
              </p>
              {soyYo && <FormularioNombre accion={cambiarMiNombre.bind(null, viajeId)} nombre={i.nombre} />}
              {organiza && i.rol !== 'organizador' && (
                <Confirmar
                  clase="linkbtn"
                  titulo="Eliminá del viaje"
                  texto={`¿Eliminamos a ${i.nombre} del viaje? El link para invitar va a cambiar.`}
                  confirmar="Eliminá del viaje"
                  accion={sacarIntegrante.bind(null, viajeId, i.id)}
                />
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )

  return (
    <div className="angosto integrantes">
      <Volver href={`/viajes/${viajeId}/editar`} texto="Ajustes del viaje" />
      <div className="sec"><h1>Integrantes</h1></div>
      {/* solo en el viaje, lo primero es invitar; con alguien más, primero quienes viajan */}
      {integrantes.length === 1 ? <>{pase}{viajan}</> : <>{viajan}{pase}</>}
    </div>
  )
}
