'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { useGuardados, useRegistro } from '@/components/Guardado'
import { useSinRed } from '@/components/SinRed'
import { TiraVence } from '@/components/TiraVence'
import { useHoy } from '@/components/useHoy'
import { archivoDe, paginaAdjunto } from '@/lib/archivos'
import { diaCorto, diaLargo } from '@/lib/fechas'
import { linkMaps, type AMano, type DiaHoy, type ItemHoy } from '@/lib/hoy'
import { cuandoSeGuardo } from '@/lib/sinConexion'

/** Un lugar con su link a Google Maps, que se abre aparte. Sin red, avisa que el mapa no va a cargar. */
function Mapa({ donde, sinRed }: { donde: string; sinRed: boolean }) {
  return (
    <>
      <a className="mapa" href={linkMaps(donde)} target="_blank" rel="noreferrer">
        <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.5s-4.6-4.2-4.6-8a4.6 4.6 0 0 1 9.2 0c0 3.8-4.6 8-4.6 8z" /><path d="M9.6 6.4a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0z" /></svg>
        <span>{donde}<span className="vh"> (se abre en Maps)</span></span>
      </a>
      {sinRed && <span className="sm mute">El mapa necesita conexión</span>}
    </>
  )
}

/** Lo que hay que mostrar en la puerta: el código bien grande, a nombre de quién y los vouchers. */
function BloqueAMano({ aMano, viajeId }: { aMano: AMano; viajeId: string }) {
  // lo que tiene que estar guardado para abrirlo: la imagen se ve acá; el PDF abre su página, que muestra el archivo
  const necesita = aMano.adjuntos.map((a) => (a.imagen ? [archivoDe(viajeId, a.id)] : [paginaAdjunto(viajeId, a.id), archivoDe(viajeId, a.id)]))
  const guardados = useGuardados(necesita.flat()) // null mientras mira la caché: no se dice nada
  const guardado = necesita.map((us) => !!guardados && us.every((u) => guardados.has(u)))
  return (
    <div className="amano">
      {aMano.codigo && <p className="conf"><span className="lbl">Confirmación</span><span className="code">{aMano.codigo}</span></p>}
      {aMano.titulares && <p>A nombre de {aMano.titulares}</p>}
      {aMano.adjuntos.map((a, i) => (
        <div key={a.id} className="amano-adj">
          {a.imagen
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={archivoDe(viajeId, a.id)} alt={a.nombre} />
            : <Link className="btn" href={paginaAdjunto(viajeId, a.id)}>Abrí {a.nombre}</Link>}
          {guardados && !guardado[i] && <span className="sm mute">Este archivo necesita conexión</span>}
        </div>
      ))}
      {guardado.some(Boolean) && <p className="sm mute">Guardado en este dispositivo: se abre sin conexión</p>}
    </div>
  )
}

/** Al pie: cuándo se guardó este viaje en el teléfono, para saber antes de quedarse sin señal. Hidratando, nada. */
function PieGuardado({ viajeId }: { viajeId: string }) {
  const reg = useRegistro()
  if (reg === undefined) return null
  // si lo guardado es otro viaje, este no está en el teléfono
  return <p className="sm mute">{reg?.viajeId === viajeId ? `Guardado en este dispositivo: ${cuandoSeGuardo(reg.en)}` : 'Todavía no se guardó en este dispositivo.'}</p>
}

function Item({ it, base, viajeId, sinRed }: { it: ItemHoy; base: string; viajeId: string; sinRed: boolean }) {
  return (
    <article className="pass hoy-item">
      <div className="main">
        {/* el espacio va en el DOM, como en Días: sin él se lee "09:00Universal Studios" */}
        <h3 className="title">
          {it.hora && <><b>{it.hora}</b>{' '}</>}
          <Link href={`${base}${it.href}`}>{it.titulo}</Link>
          {it.detalle && <span className="via"> · {it.detalle}</span>}
          {it.vinculo && <span className="via"> · {it.vinculo}</span>}
        </h3>
        {it.notas && <p className="sm det-notas">{it.notas}</p>}
        {it.donde && <Mapa donde={it.donde} sinRed={sinRed} />}
      </div>
      {it.aMano && <BloqueAMano aMano={it.aMano} viajeId={viajeId} />}
    </article>
  )
}

function DiaDeHoy({ dia, total, color, base, viajeId, sinRed }: {
  dia: DiaHoy; total: number; color: string | undefined; base: string; viajeId: string; sinRed: boolean
}) {
  const { noche } = dia
  return (
    <>
      {/* sin alojamiento esa noche, la banda es punteada como en Días: el celeste es del viaje */}
      <section className="pass banded" style={{ '--c': color ?? 'var(--dash)' } as CSSProperties}>
        <div className="main">
          <h2 className="title">{diaLargo(dia.fecha)}</h2>
          <p className="mute">{dia.ciudad ?? 'Sin alojamiento'} · día {dia.numero} de {total}</p>
        </div>
      </section>
      <div className="cols">
        <div className="hoy-lista">
          {dia.vence.map((c) => (
            <TiraVence key={c.id} href={`${base}/pagos#${c.id}`} plazo="Vence hoy" concepto={c.concepto} faltaCents={c.faltaCents} moneda={c.moneda} />
          ))}
          {dia.items.length
            ? dia.items.map((it) => <Item key={it.clave} it={it} base={base} viajeId={viajeId} sinRed={sinRed} />)
            : <p className="free">Día libre</p>}
        </div>
        {!dia.ultimo && (
          <section className="hoy-noche" aria-labelledby="esta-noche">
            <div className="sec"><h2 id="esta-noche">Esta noche</h2></div>
            {noche ? (
              <article className="pass">
                <div className="main">
                  <h3 className="title"><Link href={`${base}/reservas/${noche.reservaId}`}>{noche.titulo}</Link></h3>
                  {noche.codigo && <span className="sm mute">Código <span className="code">{noche.codigo}</span></span>}
                  {noche.direccion && <Mapa donde={noche.direccion} sinRed={sinRed} />}
                </div>
              </article>
            ) : <p className="free falta">Sin alojamiento para esta noche</p>}
          </section>
        )}
      </div>
    </>
  )
}

export function Hoy({ viajeId, viaje, dias, colores, armadoEn }: {
  viajeId: string
  viaje: { inicio: string; fin: string }
  dias: DiaHoy[]
  colores: Record<string, string>
  armadoEn: number
}) {
  // null hasta hidratar: el servidor no sabe qué día es en el teléfono, y un día equivocado es peor que ninguno
  const hoy = useHoy(null)
  const base = `/viajes/${viajeId}`
  const dia = hoy ? dias.find((d) => d.fecha === hoy) : undefined
  const sinRed = useSinRed(armadoEn)

  return (
    <div className="hoy">
      {!hoy ? <div className="hoy-espera" /> : dia ? (
        <DiaDeHoy dia={dia} total={dias.length} color={dia.ciudad ? colores[dia.ciudad] : undefined} base={base} viajeId={viajeId} sinRed={sinRed} />
      ) : (
        <section className="pass banded">
          <div className="main">
            <h2 className="title">{hoy < viaje.inicio ? `El viaje empieza el ${diaCorto(viaje.inicio)}` : `El viaje terminó el ${diaCorto(viaje.fin)}`}</h2>
          </div>
        </section>
      )}
      <footer className="hoy-pie">
        <PieGuardado viajeId={viajeId} />
        <Link className="tap" href={base}>Ver el resumen del viaje</Link>
      </footer>
    </div>
  )
}
