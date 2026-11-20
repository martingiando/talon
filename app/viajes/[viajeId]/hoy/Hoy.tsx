'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Aviso } from '@/components/Aviso'
import { FilaGasto } from '@/components/FilaGasto'
import { HojaGastoViaje } from '@/components/HojaGastoViaje'
import { usePendientes } from '@/components/SubirGastos'
import { useGuardados, useRegistro } from '@/components/Guardado'
import { useSinRed } from '@/components/SinRed'
import { TiraVence } from '@/components/TiraVence'
import { useHoy } from '@/components/useHoy'
import { archivoDe, paginaAdjunto } from '@/lib/archivos'
import { diaCorto, diaLargo } from '@/lib/fechas'
import { armarGastosHoy, juntarGastos } from '@/lib/gastosViaje'
import { linkMaps, type AMano, type DiaHoy, type ItemHoy } from '@/lib/hoy'
import { formatMonto } from '@/lib/plata'
import type { GastoViajeRow } from '@/lib/supabase/filas'
import { cuandoSeGuardo } from '@/lib/sinConexion'
import type { Quien } from '@/lib/integrantes'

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

type VistaGastos = ReturnType<typeof armarGastosHoy>
type Abrir = (ev: React.MouseEvent<HTMLElement>, id?: string) => void

/** "Gastos de hoy" y "Por subir": las dos listas al pie, con el pase y la lista de Pagos. */
function GastosDelDia({ vista, sinRed, abrir }: { vista: VistaGastos; sinRed: boolean; abrir: Abrir }) {
  const items = vista.dia.dias[0]?.items ?? []
  return (
    <>
      {items.length > 0 && (
        <section className="hoy-gastos" aria-labelledby="gastos-hoy">
          <div className="sec"><h2 id="gastos-hoy">Gastos de hoy</h2></div>
          <div className="pass gv"><div className="main"><ul className="hist">
            {items.map((g) => <FilaGasto key={g.id} g={g} onAbrir={(ev) => abrir(ev, g.id)} puedeAbrir={!sinRed || g.estado !== 'subido'} />)}
          </ul></div></div>
          {vista.dia.porCategoria.filter((c) => c.partes.length).map((c) => (
            <p key={c.moneda} className="mute desglose">{c.partes.map((p) => `${p.categoria} ${formatMonto(p.cents, c.moneda)}`).join(' · ')}</p>
          ))}
        </section>
      )}
      {vista.porSubir.length > 0 && (
        <section className="hoy-gastos" aria-labelledby="por-subir">
          <div className="sec"><h2 id="por-subir">Por subir</h2></div>
          <div className="pass gv"><div className="main"><ul className="hist">
            {vista.porSubir.map((g) => <FilaGasto key={g.id} g={g} onAbrir={(ev) => abrir(ev, g.id)} puedeAbrir />)}
          </ul></div></div>
        </section>
      )}
    </>
  )
}

function DiaDeHoy({ dia, total, color, base, viajeId, sinRed, vista, abrir, anotarBoton }: {
  dia: DiaHoy; total: number; color: string | undefined; base: string; viajeId: string; sinRed: boolean; vista: VistaGastos; abrir: Abrir; anotarBoton: React.RefObject<HTMLButtonElement | null>
}) {
  const { noche } = dia
  const gastos = <GastosDelDia vista={vista} sinRed={sinRed} abrir={abrir} />
  return (
    <>
      {/* sin alojamiento esa noche, la banda es punteada como en Días: el celeste es del viaje */}
      <section className="pass banded" style={{ '--c': color ?? 'var(--dash)' } as CSSProperties}>
        <div className="main">
          <h2 className="title">{diaLargo(dia.fecha)}</h2>
          <p className="mute">{dia.ciudad ?? 'Sin alojamiento'} · día {dia.numero} de {total}</p>
        </div>
        <div className="dia-gasto">
          <span className="cuanto">
            {vista.dia.totales.length
              ? <><span className="lbl">Hoy gastaron</span>{vista.dia.totales.map((t) => <b key={t.moneda}>{formatMonto(t.cents, t.moneda)}</b>)}</>
              : <span className="mute">Todavía no anotaron gastos hoy.</span>}
          </span>
          <button type="button" className="btn solid" ref={anotarBoton} onClick={(ev) => abrir(ev)}>Anotá un gasto</button>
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
          {dia.ultimo && gastos}
        </div>
        {!dia.ultimo && (<div>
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
          {gastos}
        </div>)}
      </div>
    </>
  )
}

export function Hoy({ viajeId, viaje, dias, colores, armadoEn, gastos, quienes, moneda, usuarioId }: {
  viajeId: string
  viaje: { inicio: string; fin: string }
  dias: DiaHoy[]
  colores: Record<string, string>
  armadoEn: number
  gastos: GastoViajeRow[]
  quienes: Quien[]
  moneda: string
  usuarioId: string
}) {
  // null hasta hidratar: el servidor no sabe qué día es en el teléfono, y un día equivocado es peor que ninguno
  const hoy = useHoy(null)
  const base = `/viajes/${viajeId}`
  const dia = hoy ? dias.find((d) => d.fecha === hoy) : undefined
  const sinRed = useSinRed(armadoEn)
  const pendientes = usePendientes(viajeId, usuarioId)
  // lo de la base y lo anotado en este teléfono que todavía no llegó
  const vista = useMemo(
    () => armarGastosHoy(juntarGastos(gastos, pendientes ?? []), quienes, quienes.find((i) => i.soyYo)?.id ?? '', hoy ?? '', moneda),
    [gastos, pendientes, quienes, hoy, moneda],
  )
  const [hoja, setHoja] = useState<{ id?: string } | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => Promise<void> } | null>(null)
  const abridor = useRef<HTMLElement | null>(null)
  const anotarBoton = useRef<HTMLButtonElement>(null)
  // al borrar (o si la fila pasa a otra lista), quien abrió la hoja se desmonta: el foco va a "Anotá un gasto" y no al cuerpo
  useEffect(() => {
    if (hoja || !abridor.current || abridor.current.isConnected || document.activeElement !== document.body) return
    abridor.current = anotarBoton.current
    abridor.current?.focus()
  }, [hoja, vista])
  const abrir: Abrir = (ev, id) => { abridor.current = ev.currentTarget; setHoja({ id }) }
  const gasto = hoja?.id ? gastos.find((f) => f.id === hoja.id) : undefined

  return (
    <div className="hoy">
      {!hoy ? <div className="hoy-espera" /> : dia ? (
        <DiaDeHoy dia={dia} total={dias.length} color={dia.ciudad ? colores[dia.ciudad] : undefined} base={base} viajeId={viajeId} sinRed={sinRed} vista={vista} abrir={abrir} anotarBoton={anotarBoton} />
      ) : (
        <section className="pass banded">
          <div className="main">
            <h2 className="title">{hoy < viaje.inicio ? `El viaje empieza el ${diaCorto(viaje.inicio)}` : `El viaje terminó el ${diaCorto(viaje.fin)}`}</h2>
          </div>
        </section>
      )}
      {dia && (
        <HojaGastoViaje gasto={gasto} pendiente={gasto ? undefined : pendientes?.find((p) => p.id === hoja?.id)} usuarioId={usuarioId} integrantes={quienes} moneda={moneda} viaje={viaje}
          abierta={!!hoja} onCerrar={() => setHoja(null)}
          alAvisar={(texto, deshacer) => setAviso({ texto, deshacer: deshacer && (async () => { await deshacer(); abridor.current?.focus() }) })} />
      )}
      {aviso && <Aviso texto={aviso.texto} deshacer={aviso.deshacer} onCerrar={() => setAviso((a) => (a === aviso ? null : a))} />}
      <footer className="hoy-pie">
        <PieGuardado viajeId={viajeId} />
        <Link className="tap" href={base}>Ver el resumen del viaje</Link>
      </footer>
    </div>
  )
}
