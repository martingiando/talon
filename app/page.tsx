import Link from 'next/link'
import { Barra } from '@/components/Barra'
import { cuentaRegresiva, hoyISO, rango } from '@/lib/fechas'
import { crearClienteServidor } from '@/lib/supabase/server'
import { clasificarViajes } from '@/lib/viajes'

type Viaje = { id: string; nombre: string; destino: string; inicio: string; fin: string }

function Seccion({ titulo, viajes, hoy }: { titulo: string; viajes: Viaje[]; hoy: string }) {
  if (!viajes.length) return null
  return (
    <>
      <div className="sec"><h2>{titulo}</h2></div>
      {viajes.map((v) => {
        const cuenta = cuentaRegresiva(hoy, v.inicio, v.fin)
        return (
          <Link key={v.id} className="pass banded" href={`/viajes/${v.id}`}>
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
  const { data } = await supabase.from('viajes').select('id, nombre, destino, inicio, fin')
  const viajes: Viaje[] = data ?? []
  const hoy = hoyISO()
  const { enCurso, proximos, pasados } = clasificarViajes(viajes, hoy)
  return (
    <>
      <Barra />
      <main className="wrap">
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
            <Seccion titulo="En curso" viajes={enCurso} hoy={hoy} />
            <Seccion titulo="Próximos" viajes={proximos} hoy={hoy} />
            <Seccion titulo="Pasados" viajes={pasados} hoy={hoy} />
            <div className="actions" style={{ marginTop: 24 }}><Link className="btn" href="/viajes/nuevo">Creá un viaje</Link></div>
          </>
        )}
      </main>
    </>
  )
}
