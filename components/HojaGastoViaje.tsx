'use client'

import { useParams, useRouter } from 'next/navigation'
import { startTransition, useActionState, useEffect, useRef, useState } from 'react'
import { anotarGastoViaje, borrarGastoViaje, editarGastoViaje, restaurarGastoViaje, type EstadoGastoViaje } from '@/app/viajes/[viajeId]/pagos/acciones'
import { CampoFecha } from '@/components/Fecha'
import { hoyISO } from '@/lib/fechas'
import { CATEGORIAS_VIAJE } from '@/lib/gastosViaje'
import { nuevoId } from '@/lib/id'
import { esDudoso, formatNumero, MONEDAS, parseMonto } from '@/lib/plata'
import type { CategoriaGastoViaje, GastoViajeRow } from '@/lib/supabase/filas'

type Integrante = { id: string; nombre: string; soyYo: boolean }
type Avisar = (texto: string, deshacer?: () => Promise<void>) => void

/** Al salir del campo, el monto se reescribe como se va a guardar. */
const reescribir = (texto: string) => { const n = parseMonto(texto); return n && !esDudoso(texto) ? formatNumero(n) : texto }

export function HojaGastoViaje({ gasto, integrantes, moneda, viaje, abierta, onCerrar, alAvisar }: {
  gasto?: GastoViajeRow; integrantes: Integrante[]; moneda: string; viaje: { inicio: string; fin: string }
  abierta: boolean; onCerrar: () => void; alAvisar: Avisar
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (abierta && !d.open) { d.showModal(); d.querySelector<HTMLInputElement>('[name=concepto]')?.focus() }
    if (!abierta && d.open) d.close()
  }, [abierta])
  return (
    <dialog ref={dialogo} className="sheet" aria-labelledby="hoja-gasto-viaje" onClose={onCerrar}>
      {/* El cuerpo se monta al abrir: cada apertura arranca con estado e id nuevos. */}
      {abierta && <Cuerpo key={gasto?.id ?? 'nuevo'} gasto={gasto} integrantes={integrantes} moneda={moneda} viaje={viaje} onCerrar={onCerrar} alAvisar={alAvisar} />}
    </dialog>
  )
}

function Cuerpo({ gasto, integrantes, moneda: monedaViaje, viaje, onCerrar, alAvisar }: {
  gasto?: GastoViajeRow; integrantes: Integrante[]; moneda: string; viaje: { inicio: string; fin: string }; onCerrar: () => void; alAvisar: Avisar
}) {
  const { viajeId } = useParams<{ viajeId: string }>()
  const router = useRouter()
  const [id] = useState(() => gasto?.id ?? nuevoId())
  const hoy = hoyISO()
  const [dia, setDia] = useState(gasto?.dia ?? (hoy >= viaje.inicio && hoy <= viaje.fin ? hoy : ''))
  const [monto, setMonto] = useState(gasto ? formatNumero(Number(gasto.monto_cents)) : '')
  const [moneda, setMoneda] = useState(gasto?.moneda ?? monedaViaje)
  const [quien, setQuien] = useState(gasto ? (gasto.pagado_por ?? '') : (integrantes.find((i) => i.soyYo)?.id ?? ''))
  const [categoria, setCategoria] = useState<CategoriaGastoViaje | ''>(gasto?.categoria ?? '')
  const [errorBorrar, setErrorBorrar] = useState('')
  const [borrando, setBorrando] = useState(false)

  const [estado, enviar, pending] = useActionState<EstadoGastoViaje, FormData>(async (prev, form) => {
    const r = gasto ? await editarGastoViaje(viajeId, gasto.id, prev, form) : await anotarGastoViaje(viajeId, prev, form)
    if (!r?.ok) return r
    router.refresh()
    onCerrar()
    if (gasto) alAvisar(r.aviso)
    else alAvisar(r.aviso, async () => {
      const b = await borrarGastoViaje(viajeId, r.gastoId)
      router.refresh()
      if (!b.ok) alAvisar(b.error)
    })
    return r
  }, null)

  async function borrar() {
    if (!gasto) return
    setBorrando(true)
    const r = await borrarGastoViaje(viajeId, gasto.id)
    setBorrando(false)
    if (!r.ok) { setErrorBorrar(r.error); return }
    router.refresh()
    onCerrar()
    alAvisar(r.aviso, async () => {
      const b = await restaurarGastoViaje(viajeId, r.gasto)
      router.refresh()
      if (!b.ok) alAvisar(b.error)
    })
  }

  const raro = esDudoso(monto) ? `¿Quisiste decir ${monto.trim().replace(',', '.')}? Acá la coma separa los centavos.` : ''
  const error = errorBorrar || (estado && !estado.ok ? estado.error : '')

  return (
    <form className="panel" noValidate onSubmit={(ev) => { ev.preventDefault(); setErrorBorrar(''); const f = new FormData(ev.currentTarget); startTransition(() => enviar(f)) }}>
      <div className="head">
        <h2 className="title" id="hoja-gasto-viaje">{gasto ? 'Editá el gasto' : 'Anotá un gasto'}</h2>
        <button type="button" className="x" aria-label="Cerrar" onClick={onCerrar}>
          <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>
      <input type="hidden" name="id" value={id} />
      <label className="field"><span>Qué fue</span>
        <input name="concepto" autoComplete="off" maxLength={80} placeholder="Top Golf" defaultValue={gasto?.concepto ?? ''} /></label>
      <div className="pair">
        <label className="field"><span>Monto</span>
          <input name="monto" inputMode="decimal" autoComplete="off" value={monto}
            onChange={(ev) => setMonto(ev.target.value)} onBlur={() => setMonto(reescribir(monto))} /></label>
        <label className="field"><span>Moneda</span>
          <select name="moneda" value={moneda} onChange={(ev) => setMoneda(ev.target.value)}>
            {MONEDAS.map((x) => <option key={x}>{x}</option>)}
          </select></label>
      </div>
      <CampoFecha etiqueta="Día" name="dia" value={dia} onChange={setDia} mesInicial={viaje.inicio} />
      <fieldset className="field"><legend>Pagó</legend>
        <div className="chips">
          {integrantes.map((i) => (
            <label key={i.id} className="chip">
              <input type="radio" name="pagado_por" value={i.id} checked={quien === i.id} onChange={() => setQuien(i.id)} />
              <span>{i.soyYo ? 'Vos' : i.nombre}</span>
            </label>
          ))}
        </div></fieldset>
      <fieldset className="field"><legend>Categoría (opcional)</legend>
        <div className="chips">
          {(Object.entries(CATEGORIAS_VIAJE) as [CategoriaGastoViaje, string][]).map(([k, texto]) => (
            // tocar la elegida otra vez la saca: un radio solo no se puede desmarcar
            <label key={k} className="chip">
              <input type="radio" name="categoria" value={k} checked={categoria === k} onChange={() => setCategoria(k)} onClick={() => categoria === k && setCategoria('')} />
              <span>{texto}</span>
            </label>
          ))}
        </div></fieldset>
      <p className="after" aria-live="polite">{raro}</p>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="foot">
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        {gasto && <button type="button" className="btn" disabled={borrando || pending} onClick={borrar}>Borrá el gasto</button>}
        <button type="submit" className="btn solid" disabled={pending || borrando}>{gasto ? 'Guardá los cambios' : 'Anotá el gasto'}</button>
      </div>
    </form>
  )
}
