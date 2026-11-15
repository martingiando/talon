'use client'

import { useEffect, useRef, useState } from 'react'
import { Aviso } from '@/components/Aviso'
import { HojaGastoViaje } from '@/components/HojaGastoViaje'
import { diaCorto } from '@/lib/fechas'
import type { armarGastosViaje } from '@/lib/gastosViaje'
import { formatMonto, montoJunto } from '@/lib/plata'
import type { GastoViajeRow } from '@/lib/supabase/filas'

/** Los gastos de todos los días: no suman a lo que falta pagar, así que no llevan talón. */
export function GastosViaje({ filas, vista, integrantes, moneda, viaje, antes }: {
  filas: GastoViajeRow[]; vista: ReturnType<typeof armarGastosViaje>
  integrantes: { id: string; nombre: string; soyYo: boolean }[]; moneda: string; viaje: { inicio: string; fin: string }
  antes: boolean // todavía no empezó el viaje: anotar un gasto del día no es lo principal de la página
}) {
  const [hoja, setHoja] = useState<{ gasto?: GastoViajeRow } | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => Promise<void> } | null>(null)
  const abridor = useRef<HTMLElement | null>(null)
  const abrir = (ev: React.MouseEvent<HTMLElement>, gasto?: GastoViajeRow) => { abridor.current = ev.currentTarget; setHoja({ gasto }) }
  const anotar = (ev: React.MouseEvent<HTMLElement>) => abrir(ev)
  const anotarBoton = useRef<HTMLButtonElement>(null)
  const clase = antes ? 'btn' : 'btn solid'
  // al anotar el primero o al borrar, quien abrió la hoja se desmonta: el foco va a "Anotá un gasto del día" y no al cuerpo
  useEffect(() => {
    if (hoja || !abridor.current || abridor.current.isConnected || document.activeElement !== document.body) return
    abridor.current = anotarBoton.current
    abridor.current?.focus()
  }, [hoja, filas])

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
                      <li key={g.id}>
                        <button type="button" className="pay" onClick={(ev) => abrir(ev, filas.find((f) => f.id === g.id))}>
                          <b>{g.concepto}</b> · {montoJunto(g.montoCents, g.moneda)} · {g.quien}
                        </button>
                      </li>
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
      <HojaGastoViaje gasto={hoja?.gasto} integrantes={integrantes} moneda={moneda} viaje={viaje}
        abierta={!!hoja} onCerrar={() => setHoja(null)}
        alAvisar={(texto, deshacer) => setAviso({ texto, deshacer: deshacer && (async () => { await deshacer(); abridor.current?.focus() }) })} />
      {aviso && <Aviso texto={aviso.texto} deshacer={aviso.deshacer} onCerrar={() => setAviso((a) => (a === aviso ? null : a))} />}
    </>
  )
}
