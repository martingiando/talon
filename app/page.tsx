import type { Metadata } from 'next'
import Link from 'next/link'
import { Barra } from '@/components/Barra'
import { Salir } from '@/components/Salir'
import { AvisoSinRed } from '@/components/SinRed'
import { cuentaRegresiva, hoyISO, rango } from '@/lib/fechas'
import { crearClienteServidor, usuarioActual } from '@/lib/supabase/server'
import { clasificarViajes } from '@/lib/viajes'
import { Portada } from './Portada'

// sin sesión es la portada: queda el título y la descripción del layout
export const generateMetadata = async (): Promise<Metadata> => ((await usuarioActual()) ? { title: 'Mis viajes · Talón' } : {})

type Viaje = { id: string; nombre: string; destino: string; inicio: string; fin: string; portada?: string }

function Seccion({ titulo, viajes, hoy, ruta = '' }: { titulo: string; viajes: Viaje[]; hoy: string; ruta?: string }) {
  if (!viajes.length) return null
  return (
    <>
      <div className="sec"><h2>{titulo}</h2></div>
      <div className="viajes">
        {viajes.map((v) => {
          const cuenta = cuentaRegresiva(hoy, v.inicio, v.fin)
          return (
            <Link key={v.id} className={v.portada ? 'pass cover' : 'pass banded'} href={`/viajes/${v.id}${ruta}`}>
              {v.portada && <img className="portada" src={v.portada} alt="" />}
              <div className="main">
                <span className="row">
                  <span className="title">{v.nombre}</span>
                  {cuenta && <span style={{ font: '700 var(--t-m)/1.1 var(--font-cond)', whiteSpace: 'nowrap' }}>{cuenta}</span>}
                </span>
                <span className="mute">{rango(v.inicio, v.fin)} · {v.destino}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </>
  )
}

export default async function MisViajes({ searchParams }: { searchParams: Promise<{ invitacion?: string }> }) {
  const { invitacion } = await searchParams
  const usuario = await usuarioActual()
  if (!usuario) return <Portada />
  const supabase = await crearClienteServidor()
  // Desde integrantes: pedir viajes sin filtro hace que la regla de seguridad revise cada viaje de la base.
  const { data: filas, error } = await supabase.from('integrantes').select('viajes(id, nombre, destino, inicio, fin, portada_ruta)').eq('usuario_id', usuario.id)
  if (error) throw error
  const data = filas.map((f) => f.viajes)
  const rutas = data.flatMap((v) => (v.portada_ruta ? [v.portada_ruta] : []))
  const { data: firmadas } = rutas.length ? await supabase.storage.from('portadas').createSignedUrls(rutas, 3600) : { data: [] }
  const urls = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]))
  const viajes: Viaje[] = data.map(({ portada_ruta, ...v }) => ({ ...v, portada: (portada_ruta && urls.get(portada_ruta)) || undefined }))
  const hoy = hoyISO()
  const { enCurso, proximos, pasados } = clasificarViajes(viajes, hoy)
  const armadoEn = Date.now()
  const nombre = usuario.nombre
  return (
    <>
      <Barra />
      <main className="wrap">
        <h1 className="vh">Mis viajes</h1>
        <AvisoSinRed armadoEn={armadoEn} />
        {invitacion === 'invalida' && (
          <p className="free">Ese link de invitación ya no sirve. Pedile uno nuevo a quien organiza el viaje.</p>
        )}
        {viajes.length === 0 ? (
          <div className="bienvenida">
            <section className="pase-entrada" aria-labelledby="hola">
              <div className="pase-cabeza">
                <h2 id="hola">{nombre && <><span>Hola, {nombre}.</span> </>}<span>Armá tu</span> <span>primer viaje</span></h2>
                <p>Cargás las reservas y los pagos, y Talón te dice qué falta pagar y qué toca cada día.</p>
              </div>
              <ol className="pasos">
                <li>
                  <b>1. Creá el viaje</b>
                  <span className="mute sm">Nombre, fechas y adónde van.</span>
                  <Link className="btn solid alto wide solo-red" href="/viajes/nuevo">Creá un viaje</Link>
                </li>
                <li><b>2. Sumá a quien viaja con vos</b><span className="sm">Le mandás un link y entra con su mail.</span></li>
                <li><b>3. Cargá reservas y pagos</b><span className="sm">Cada compra lleva su talón con lo que falta pagar.</span></li>
              </ol>
            </section>
            <p className="free sm"><b>¿Te invitaron a un viaje?</b> Abrí el link que te mandaron: entrás directo y el viaje aparece acá.</p>
          </div>
        ) : (
          <>
            <Seccion titulo="En curso" viajes={enCurso} hoy={hoy} ruta="/hoy" />
            <Seccion titulo="Próximos" viajes={proximos} hoy={hoy} />
            <Seccion titulo="Pasados" viajes={pasados} hoy={hoy} />
            <div className="actions solo-red" style={{ marginTop: 24 }}><Link className="btn" href="/viajes/nuevo">Creá un viaje</Link></div>
          </>
        )}
        {nombre && (
          <p className="mute sm solo-red cuenta">Entrás como <strong>{nombre}</strong> · <Link className="tap" href="/nombre?next=%2F">Cambiá tu nombre</Link></p>
        )}
        <Salir />
      </main>
    </>
  )
}
