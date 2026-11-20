'use client'

import { useParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Aviso } from '@/components/Aviso'
import { FilaGasto } from '@/components/FilaGasto'
import { HojaGastoViaje } from '@/components/HojaGastoViaje'
import { useEnLinea } from '@/components/SinRed'
import { usePendientes } from '@/components/SubirGastos'
import { diaCorto } from '@/lib/fechas'
import { armarGastosViaje, juntarGastos } from '@/lib/gastosViaje'
import { formatMonto } from '@/lib/plata'
import type { GastoViajeRow } from '@/lib/supabase/filas'
import type { Quien } from '@/lib/integrantes'

/** Los gastos de todos los días: no suman a lo que falta pagar, así que no llevan talón. */
export function GastosViaje({ filas, usuarioId, integrantes, moneda, viaje, antes }: {
  filas: GastoViajeRow[]; usuarioId: string
  integrantes: Quien[]; moneda: string; viaje: { inicio: string; fin: string }
  antes: boolean // todavía no empezó el viaje: anotar un gasto del día no es lo principal de la página
}) {
  const { viajeId } = useParams<{ viajeId: string }>()
  const pendientes = usePendientes(viajeId, usuarioId)
  const enLinea = useEnLinea()
  // lo de la base y lo anotado en este teléfono que todavía no llegó
  const vista = useMemo(
    () => armarGastosViaje(juntarGastos(filas, pendientes ?? []), integrantes, integrantes.find((i) => i.soyYo)?.id ?? '', moneda),
    [filas, pendientes, integrantes, moneda],
  )
  const [hoja, setHoja] = useState<{ id?: string } | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => Promise<void> } | null>(null)
  const abridor = useRef<HTMLElement | null>(null)
  const abrir = (ev: React.MouseEvent<HTMLElement>, id?: string) => { abridor.current = ev.currentTarget; setHoja({ id }) }
  const anotar = (ev: React.MouseEvent<HTMLElement>) => abrir(ev)
  const anotarBoton = useRef<HTMLButtonElement>(null)
  const gasto = hoja?.id ? filas.find((f) => f.id === hoja.id) : undefined
  const clase = antes ? 'btn' : 'btn solid'
  // al anotar el primero o al borrar, quien abrió la hoja se desmonta: el foco va a "Anotá un gasto del día" y no al cuerpo
  useEffect(() => {
    if (hoja || !abridor.current || abridor.current.isConnected || document.activeElement !== document.body) return
    abridor.current = anotarBoton.current
    abridor.current?.focus()
  }, [hoja, vista])

  return (
    <>
      <div className="sec"><h2>Gastos del viaje</h2></div>
      {!vista.dias.length ? (
        <div className="free">
          <span>Todavía no anotaron gastos del viaje.</span>
          <button type="button" className={clase} ref={anotarBoton} onClick={anotar}>Anotá un gasto del día</button>
        </div>
      ) : (
        <>
          <div className="grid2">
            {vista.dias.map((d) => (
              <section key={d.fecha} className="pass gv" aria-labelledby={`gv-${d.fecha}`}>
                <div className="main">
                  <h3 className="title" id={`gv-${d.fecha}`}>{diaCorto(d.fecha)}</h3>
                  <ul className="hist">
                    {d.items.map((g) => (
                      <FilaGasto key={g.id} g={g} onAbrir={(ev) => abrir(ev, g.id)} puedeAbrir={enLinea || g.estado !== 'subido'} />
                    ))}
                  </ul>
                </div>
              </section>
            ))}
          </div>
          <div className="gv-total">
            {vista.totales.map((t) => <p key={t.moneda} className="say">Gastaron <b>{formatMonto(t.cents, t.moneda)}</b> en el viaje</p>)}
            {vista.porCategoria.filter((c) => c.partes.length).map((c) => (
              <p key={c.moneda} className="mute">{c.partes.map((p) => `${p.categoria} ${formatMonto(p.cents, c.moneda)}`).join(' · ')}</p>
            ))}
          </div>
          <div className="actions"><button type="button" className={clase} ref={anotarBoton} onClick={anotar}>Anotá un gasto del día</button></div>
        </>
      )}
      <HojaGastoViaje gasto={gasto} pendiente={gasto ? undefined : pendientes?.find((p) => p.id === hoja?.id)} usuarioId={usuarioId} integrantes={integrantes} moneda={moneda} viaje={viaje}
        abierta={!!hoja} onCerrar={() => setHoja(null)}
        alAvisar={(texto, deshacer) => setAviso({ texto, deshacer: deshacer && (async () => { await deshacer(); abridor.current?.focus() }) })} />
      {aviso && <Aviso texto={aviso.texto} deshacer={aviso.deshacer} onCerrar={() => setAviso((a) => (a === aviso ? null : a))} />}
    </>
  )
}
