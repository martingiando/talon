'use client'

import { useParams, useRouter } from 'next/navigation'
import { startTransition, useActionState, useEffect, useRef, useState } from 'react'
import { borrarPago, cargarPago, editarPago, restaurarPago, type EstadoPago } from '@/app/viajes/[viajeId]/pagos/acciones'
import { Aviso } from '@/components/Aviso'
import { useRecien } from '@/components/Recien'
import { fechaCorta, hoyISO } from '@/lib/fechas'
import { nuevoId } from '@/lib/id'
import type { Compra, PagoVista } from '@/lib/pagos/armar'
import { avisoDudoso, cubre, fraseDespues } from '@/lib/pagos/hoja'
import { esDudoso, formatMonto, formatNumero, MONEDAS, parseMonto } from '@/lib/plata'

type Integrante = { id: string; nombre: string; soyYo: boolean }
type Avisar = (texto: string, deshacer?: () => Promise<void>) => void

const PALABRA: Record<string, string> = { USD: 'dólares', ARS: 'pesos', EUR: 'euros', BRL: 'reales', UYU: 'pesos uruguayos', CLP: 'pesos chilenos' }

/** Al salir del campo, el monto se reescribe como se va a guardar. */
const reescribir = (texto: string) => { const n = parseMonto(texto); return n && !esDudoso(texto) ? formatNumero(n) : texto }

export function HojaPago({ compra, integrantes, pago, abierta, onCerrar, alAvisar }: {
  compra: Compra; integrantes: Integrante[]; pago?: PagoVista; abierta: boolean; onCerrar: () => void; alAvisar: Avisar
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (abierta && !d.open) { d.showModal(); d.querySelector<HTMLInputElement>('[name=monto]')?.focus() }
    if (!abierta && d.open) d.close()
  }, [abierta])
  return (
    <dialog ref={dialogo} className="sheet" aria-labelledby={`hoja-${compra.id}`} onClose={onCerrar}>
      {/* El cuerpo se monta al abrir: cada apertura arranca con estado e id nuevos. */}
      {abierta && <Cuerpo key={pago?.id ?? 'nuevo'} compra={compra} integrantes={integrantes} pago={pago} onCerrar={onCerrar} alAvisar={alAvisar} />}
    </dialog>
  )
}

function Cuerpo({ compra, integrantes, pago, onCerrar, alAvisar }: {
  compra: Compra; integrantes: Integrante[]; pago?: PagoVista; onCerrar: () => void; alAvisar: Avisar
}) {
  const { viajeId } = useParams<{ viajeId: string }>()
  const router = useRouter()
  const { marcar, limpiar } = useRecien()
  const [id] = useState(() => pago?.id ?? nuevoId())
  const [fecha, setFecha] = useState(pago?.fecha ?? hoyISO())
  const [monto, setMonto] = useState(pago ? formatNumero(pago.montoCents) : '')
  const [moneda, setMoneda] = useState(pago?.moneda ?? compra.moneda)
  const [equiv, setEquiv] = useState(pago?.equivalenteCents != null ? formatNumero(pago.equivalenteCents) : '')
  const [nose, setNose] = useState(!!pago && pago.moneda !== compra.moneda && pago.equivalenteCents === null)
  const [quien, setQuien] = useState(pago ? (pago.pagadoPor ?? '') : (integrantes.find((i) => i.soyYo)?.id ?? ''))
  const [errorBorrar, setErrorBorrar] = useState('')
  const [borrando, setBorrando] = useState(false)

  const [estado, enviar, pending] = useActionState<EstadoPago, FormData>(async (prev, form) => {
    const r = pago ? await editarPago(viajeId, pago.id, prev, form) : await cargarPago(viajeId, compra.id, prev, form)
    if (!r?.ok) return r
    marcar({ gastoId: compra.id, moneda: compra.moneda, pagoId: r.pagoId })
    router.refresh()
    onCerrar()
    if (pago) alAvisar(r.aviso)
    else alAvisar(r.aviso, async () => {
      limpiar() // deshacer no anima
      const b = await borrarPago(viajeId, r.pagoId)
      router.refresh()
      if (!b.ok) alAvisar(b.error)
    })
    return r
  }, null)

  async function borrar() {
    if (!pago) return
    setBorrando(true)
    limpiar()
    const r = await borrarPago(viajeId, pago.id)
    setBorrando(false)
    if (!r.ok) { setErrorBorrar(r.error); return }
    router.refresh()
    onCerrar()
    alAvisar(r.aviso, async () => {
      const b = await restaurarPago(viajeId, r.pago)
      router.refresh()
      if (!b.ok) alAvisar(b.error)
    })
  }

  // Cuánto falta sin contar el pago que se está editando.
  const falta = Math.max(0, compra.totalCents - compra.pagadoCents + (pago?.cubreCents ?? 0))
  const otra = moneda !== compra.moneda
  const m = parseMonto(monto)
  const e = parseMonto(equiv)
  const raro = [monto, equiv].find(esDudoso)
  let frase = ''
  if (raro) frase = avisoDudoso(raro)
  else if (m && m > 0 && (!otra || nose || (e && e > 0)))
    frase = fraseDespues({ moneda: compra.moneda, faltaCents: falta }, moneda, m,
      cubre({ monedaGasto: compra.moneda, moneda, montoCents: m, equivalenteCents: nose ? null : e }))
  const error = errorBorrar || (estado && !estado.ok ? estado.error : '')

  return (
    <form className="panel" noValidate onSubmit={(ev) => { ev.preventDefault(); setErrorBorrar(''); const f = new FormData(ev.currentTarget); startTransition(() => enviar(f)) }}>
      <div className="head">
        <h2 className="title" id={`hoja-${compra.id}`}>{pago ? 'Editá el pago' : 'Cargá un pago'} · {compra.concepto}</h2>
        <button type="button" className="x" aria-label="Cerrar" onClick={onCerrar}>
          <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>
      <input type="hidden" name="id" value={id} />
      <p className="mute cuanto">Falta {formatMonto(falta, compra.moneda)} de {formatMonto(compra.totalCents, compra.moneda)}.</p>
      <div className="pair">
        <label className="field"><span>Monto</span>
          <input name="monto" inputMode="decimal" autoComplete="off" value={monto}
            onChange={(ev) => setMonto(ev.target.value)} onBlur={() => setMonto(reescribir(monto))} /></label>
        <label className="field"><span>Moneda</span>
          <select name="moneda" value={moneda} onChange={(ev) => setMoneda(ev.target.value)}>
            {MONEDAS.map((x) => <option key={x}>{x}</option>)}
          </select></label>
      </div>
      {falta > 0 && (
        <button type="button" className="todo" onClick={() => { setMoneda(compra.moneda); setMonto(formatNumero(falta)) }}>
          Todo lo que falta: {formatMonto(falta, compra.moneda)}
        </button>
      )}
      {otra && (
        <div className="equiv">
          <label className="field"><span>¿Cuántos {PALABRA[compra.moneda] ?? compra.moneda} cubrió?</span>
            <input name="equivalente" inputMode="decimal" autoComplete="off" value={equiv} disabled={nose}
              onChange={(ev) => setEquiv(ev.target.value)} onBlur={() => setEquiv(reescribir(equiv))} /></label>
          <label className="check"><input type="checkbox" name="nose" checked={nose} onChange={(ev) => setNose(ev.target.checked)} /> Todavía no lo sé</label>
          <p className="sm mute">Si todavía no llegó el resumen de la tarjeta, lo completás después.</p>
        </div>
      )}
      <div className="pair who">
        <label className="field"><span>Fecha</span>
          <input type="date" name="fecha" value={fecha} onChange={(ev) => setFecha(ev.target.value)} /></label>
        <fieldset className="field"><legend>Pagó</legend>
          <div className="chips">
            {integrantes.map((i) => (
              <label key={i.id} className="chip">
                <input type="radio" name="pagado_por" value={i.id} checked={quien === i.id} onChange={() => setQuien(i.id)} />
                <span>{i.soyYo ? 'Vos' : i.nombre}</span>
              </label>
            ))}
          </div></fieldset>
      </div>
      <p className="after" aria-live="polite">{frase}</p>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="foot">
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        {pago && <button type="button" className="btn" disabled={borrando || pending} onClick={borrar}>Borrá el pago</button>}
        <button type="submit" className="btn solid" disabled={pending || borrando}>{pago ? 'Guardá los cambios' : 'Cargá el pago'}</button>
      </div>
    </form>
  )
}

/** El historial de una compra, su botón "Cargá un pago", la hoja y el aviso. */
export function PagosCompra({ compra, integrantes }: { compra: Compra; integrantes: Integrante[] }) {
  const { recien } = useRecien()
  const [hoja, setHoja] = useState<{ pago?: PagoVista } | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => Promise<void> } | null>(null)
  const abridor = useRef<HTMLElement | null>(null)
  const nuevo = useRef<HTMLLIElement>(null)
  const idNuevo = recien?.gastoId === compra.id ? recien.pagoId : null
  const hayNuevo = compra.pagos.some((p) => p.id === idNuevo)
  useEffect(() => { if (hayNuevo) nuevo.current?.scrollIntoView({ block: 'nearest' }) }, [hayNuevo, idNuevo])

  const abrir = (ev: React.MouseEvent<HTMLElement>, pago?: PagoVista) => { abridor.current = ev.currentTarget; setHoja({ pago }) }
  const avisar: Avisar = (texto, deshacer) => setAviso({
    texto,
    deshacer: deshacer && (async () => { await deshacer(); abridor.current?.focus() }),
  })

  return (
    <>
      <ul className="hist" aria-label={`Pagos de ${compra.concepto}`}>
        {!compra.pagos.length && <li className="vacio">Todavía no hay pagos.</li>}
        {compra.pagos.map((p) => (
          <li key={p.id} className={p.id === idNuevo ? 'nuevo' : undefined} ref={p.id === idNuevo ? nuevo : undefined}>
            <button type="button" className="pay" onClick={(ev) => abrir(ev, p)}>
              <b>{p.id === idNuevo && <span className="vh">Nuevo: </span>}{formatMonto(p.montoCents, p.moneda)}</b>
              <span className="mute">{fechaCorta(p.fecha)} · {p.quien}</span>
              {p.moneda !== compra.moneda && (
                <span className="mute">{p.equivalenteCents === null ? 'sin equivalencia: no resta todavía' : `= ${formatMonto(p.equivalenteCents, compra.moneda)}`}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {compra.demasCents > 0 && <span className="sm">Pagado de más: {formatMonto(compra.demasCents, compra.moneda)}</span>}
      <button type="button" className="btn" onClick={(ev) => abrir(ev)}>Cargá un pago</button>
      <HojaPago compra={compra} integrantes={integrantes} pago={hoja?.pago}
        abierta={!!hoja} onCerrar={() => setHoja(null)} alAvisar={avisar} />
      {aviso && <Aviso texto={aviso.texto} deshacer={aviso.deshacer} onCerrar={() => setAviso(null)} />}
    </>
  )
}
