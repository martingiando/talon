import type { Metadata } from 'next'
import Link from 'next/link'
import { Barra } from '@/components/Barra'
import { cuentaRegresiva, hoyISO, rango } from '@/lib/fechas'
import { crearClienteServidor } from '@/lib/supabase/server'
import { clasificarViajes } from '@/lib/viajes'

export const metadata: Metadata = { title: 'Mis viajes · Talón' }

type Viaje = { id: string; nombre: string; destino: string; inicio: string; fin: string; portada?: string }

function Seccion({ titulo, viajes, hoy, ruta = '' }: { titulo: string; viajes: Viaje[]; hoy: string; ruta?: string }) {
  if (!viajes.length) return null
  return (
    <>
      <div className="sec"><h2>{titulo}</h2></div>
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
    </>
  )
}

export default async function MisViajes({ searchParams }: { searchParams: Promise<{ invitacion?: string }> }) {
  const { invitacion } = await searchParams
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.from('viajes').select('id, nombre, destino, inicio, fin, portada_ruta')
  if (error) throw error
  const rutas = (data ?? []).flatMap((v) => (v.portada_ruta ? [v.portada_ruta] : []))
  const { data: firmadas } = rutas.length ? await supabase.storage.from('portadas').createSignedUrls(rutas, 3600) : { data: [] }
  const urls = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]))
  const viajes: Viaje[] = (data ?? []).map(({ portada_ruta, ...v }) => ({ ...v, portada: (portada_ruta && urls.get(portada_ruta)) || undefined }))
  const hoy = hoyISO()
  const { enCurso, proximos, pasados } = clasificarViajes(viajes, hoy)
  return (
    <>
      <Barra />
      <main className="wrap">
        <h1 className="vh">Mis viajes</h1>
        {invitacion === 'invalida' && (
          <p className="free">Ese link de invitación ya no sirve. Pedile uno nuevo a quien organiza el viaje.</p>
        )}
        {viajes.length === 0 ? (
          <div style={{ display: 'grid', gap: 16, paddingTop: 16 }}>
            <p className="mute">Todavía no hay viajes. Creá el primero y sumá a quien viaja con vos.</p>
            <Link className="btn solid" href="/viajes/nuevo">Creá un viaje</Link>
          </div>
        ) : (
          <>
            <Seccion titulo="En curso" viajes={enCurso} hoy={hoy} ruta="/hoy" />
            <Seccion titulo="Próximos" viajes={proximos} hoy={hoy} />
            <Seccion titulo="Pasados" viajes={pasados} hoy={hoy} />
            <div className="actions" style={{ marginTop: 24 }}><Link className="btn" href="/viajes/nuevo">Creá un viaje</Link></div>
          </>
        )}
        <form action="/salir" method="post" style={{ marginTop: 32, textAlign: 'center' }}>
          <button className="linkbtn">Salí de tu cuenta</button>
        </form>
      </main>
    </>
  )
}
