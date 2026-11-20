'use client'

import { useParams, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { borrarGastoViaje, editarGastoViaje, restaurarGastoViaje } from '@/app/viajes/[viajeId]/pagos/acciones'
import { CampoFecha } from '@/components/CamposDiferidos'
import { revisarArchivo } from '@/lib/archivos'
import { conCandado, guardarPendiente, leerPendientes, quitarPendiente } from '@/lib/colaGastos'
import { hoyDispositivo } from '@/lib/fechas'
import { CATEGORIAS_VIAJE, leerGastoViaje, rutaTicket, type Pendiente } from '@/lib/gastosViaje'
import { nuevoId } from '@/lib/id'
import { achicar } from '@/lib/imagen'
import { esDudoso, formatMonto, formatNumero, MONEDAS, parseMonto } from '@/lib/plata'
import type { CategoriaGastoViaje, GastoViajeRow } from '@/lib/supabase/filas'
import type { Quien } from '@/lib/integrantes'

type Avisar = (texto: string, deshacer?: () => Promise<void>) => void

/** Al salir del campo, el monto se reescribe como se va a guardar. */
const reescribir = (texto: string) => { const n = parseMonto(texto); return n && !esDudoso(texto) ? formatNumero(n) : texto }

export function HojaGastoViaje({ gasto, pendiente, usuarioId, integrantes, moneda, viaje, abierta, onCerrar, alAvisar }: {
  gasto?: GastoViajeRow; pendiente?: Pendiente; usuarioId: string; integrantes: Quien[]; moneda: string; viaje: { inicio: string; fin: string }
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
      {abierta && <Cuerpo key={gasto?.id ?? pendiente?.id ?? 'nuevo'} gasto={gasto} pendiente={pendiente} usuarioId={usuarioId} integrantes={integrantes} moneda={moneda} viaje={viaje} onCerrar={onCerrar} alAvisar={alAvisar} />}
    </dialog>
  )
}

function Cuerpo({ gasto, pendiente, usuarioId, integrantes, moneda: monedaViaje, viaje, onCerrar, alAvisar }: {
  gasto?: GastoViajeRow; pendiente?: Pendiente; usuarioId: string; integrantes: Quien[]; moneda: string
  viaje: { inicio: string; fin: string }; onCerrar: () => void; alAvisar: Avisar
}) {
  const { viajeId } = useParams<{ viajeId: string }>()
  const router = useRouter()
  const o = gasto ?? pendiente?.fila // lo que se edita, venga de la base o de la cola
  const editando = !!o
  const formulario = useRef<HTMLFormElement>(null)
  const campoConcepto = useRef<HTMLInputElement>(null)
  const ocupado = useRef(false)
  const SIN_SENAL = 'Necesitás conexión para cambiar este gasto. Probá de nuevo cuando haya señal.'
  const [id, setId] = useState(() => o?.id ?? nuevoId())
  const hoy = hoyDispositivo()
  const [concepto, setConcepto] = useState(o?.concepto ?? '')
  const [dia, setDia] = useState(o?.dia ?? (hoy >= viaje.inicio && hoy <= viaje.fin ? hoy : ''))
  const [monto, setMonto] = useState(o ? formatNumero(Number(o.monto_cents)) : '')
  const [moneda, setMoneda] = useState(o?.moneda ?? monedaViaje)
  const [quien, setQuien] = useState(o ? (o.pagado_por ?? '') : (integrantes.find((i) => i.soyYo)?.id ?? ''))
  const [categoria, setCategoria] = useState<CategoriaGastoViaje | ''>(o?.categoria ?? '')
  const [nueva, setNueva] = useState<File | null>(null) // la foto que se eligió en esta hoja
  const [quitada, setQuitada] = useState(false)
  const [mini, setMini] = useState<string | null>(null)
  const [grande, setGrande] = useState(false)
  const [error, setError] = useState('')
  const [anotado, setAnotado] = useState('')
  const [guardando, setGuardando] = useState(false)

  const rutaGuardada = nueva || quitada ? null : (o?.ticket_ruta ?? null)
  const tieneFoto = !!nueva || !!rutaGuardada
  const local = nueva ?? (quitada ? null : pendiente?.foto ?? null)
  useEffect(() => {
    let vigente = true
    let url: string | null = null
    if (local) { url = URL.createObjectURL(local); setMini(url) }
    else if (rutaGuardada) {
      import('@/lib/supabase/client').then(async ({ crearClienteNavegador }) => {
        const { data } = await crearClienteNavegador().storage.from('adjuntos').createSignedUrl(rutaGuardada, 600)
        if (vigente) setMini(data?.signedUrl ?? null)
      }, () => {})
    } else setMini(null)
    return () => { vigente = false; if (url) URL.revokeObjectURL(url) }
  }, [local, rutaGuardada])

  async function guardar(seguir: boolean) {
    if (ocupado.current) return
    setError(''); setAnotado('')
    const f = new FormData(formulario.current!)
    const r = leerGastoViaje(f, monedaViaje)
    if (!r.ok) { setError(Object.values(r.errores)[0]); return }
    ocupado.current = true
    setGuardando(true)
    let alServidor = false
    try {
      let foto: Blob | null = null
      if (nueva) {
        const chica = await achicar(nueva)
        const malo = revisarArchivo(chica, 'adjunto')
        if (malo) { setError(malo); return }
        foto = chica
      }
      const texto = `${r.fila.concepto}, ${formatMonto(r.fila.monto_cents, r.fila.moneda)}`
      if (!editando) {
        await guardarPendiente({
          id, usuarioId, viajeId, fila: { ...r.fila, ticket_ruta: foto ? rutaTicket(viajeId, id, nuevoId()) : null },
          foto, error: null, subidoEn: null, creadoEn: Date.now(),
        })
        if (seguir) {
          setId(nuevoId()); setConcepto(''); setMonto(''); setCategoria(''); setNueva(null); setGrande(false)
          setAnotado(`Anotado: ${texto}.`)
          campoConcepto.current?.focus()
          return
        }
        onCerrar()
        alAvisar(`Gasto anotado: ${texto}.${navigator.onLine ? '' : ' Se sube cuando abras Talón con señal.'}`, deshacerAnotado(id))
        return
      }
      const { fallo, servidor } = await conCandado(async () => {
        const actual = (await leerPendientes()).find((p) => p.id === id)
        if (actual && actual.subidoEn === null) {
          const ticket_ruta = foto ? rutaTicket(viajeId, id, nuevoId()) : quitada ? null : actual.fila.ticket_ruta
          await guardarPendiente({ ...actual, fila: { ...r.fila, ticket_ruta }, foto: foto ?? (quitada ? null : actual.foto), error: null })
          return { fallo: '', servidor: false }
        }
        alServidor = true
        // ya está en la base (o se subió mientras tanto): se edita allá
        const envio = new FormData()
        for (const [k, v] of f.entries()) if (typeof v === 'string') envio.set(k, v)
        if (foto) {
          const ruta = rutaTicket(viajeId, id, nuevoId())
          const { crearClienteNavegador } = await import('@/lib/supabase/client')
          const { error: e } = await crearClienteNavegador().storage.from('adjuntos').upload(ruta, foto, { contentType: foto.type })
          if (e) return { fallo: 'No pudimos subir la foto. Probá de nuevo.', servidor: true }
          envio.set('ticket_ruta', ruta)
        } else if (quitada) envio.set('ticket_ruta', '')
        const res = await editarGastoViaje(viajeId, id, null, envio)
        if (!res?.ok) return { fallo: res?.error ?? 'No pudimos guardar los cambios. Probá de nuevo.', servidor: true }
        if (actual) await quitarPendiente(id)
        return { fallo: '', servidor: true }
      })
      if (fallo) { setError(fallo); return }
      if (servidor) router.refresh() // lo de la cola llega solo por EVENTO_COLA; sin señal, refresh recarga la página
      onCerrar()
      alAvisar(`Gasto editado: ${texto}.`)
    } catch {
      setError(alServidor ? SIN_SENAL : 'No pudimos guardar el gasto en el teléfono. Probá de nuevo.')
    } finally {
      ocupado.current = false
      setGuardando(false)
    }
  }

  /** Deshacer de "Gasto anotado": si ya se subió, se borra de la base; si no, se saca de la cola. */
  const deshacerAnotado = (gastoId: string) => async () => {
    try {
      const { fallo, servidor } = await conCandado(async () => {
        const actual = (await leerPendientes()).find((p) => p.id === gastoId)
        if (actual && actual.subidoEn === null) { await quitarPendiente(gastoId); return { fallo: '', servidor: false } }
        const b = await borrarGastoViaje(viajeId, gastoId)
        if (actual) await quitarPendiente(gastoId)
        return { fallo: b.ok ? '' : b.error, servidor: true }
      })
      if (servidor) router.refresh()
      if (fallo) alAvisar(fallo)
    } catch { alAvisar(SIN_SENAL) }
  }

  async function borrar() {
    if (!editando) return
    ocupado.current = true
    setGuardando(true)
    try {
      const res = await conCandado(async () => {
        const actual = (await leerPendientes()).find((p) => p.id === id)
        if (actual && actual.subidoEn === null) {
          await quitarPendiente(id)
          return {
            ok: true as const, servidor: false, texto: `${actual.fila.concepto}, ${formatMonto(actual.fila.monto_cents, actual.fila.moneda)}`,
            restaurar: async () => { await guardarPendiente(actual); return '' },
          }
        }
        const b = await borrarGastoViaje(viajeId, id)
        if (!b.ok) return b
        if (actual) await quitarPendiente(id)
        return {
          ok: true as const, servidor: true, texto: `${b.gasto.concepto}, ${formatMonto(b.gasto.monto_cents, b.gasto.moneda)}`,
          restaurar: async () => { const x = await restaurarGastoViaje(viajeId, b.gasto); return x.ok ? '' : x.error },
        }
      })
      if (!res.ok) { setError(res.error); return }
      if (res.servidor) router.refresh()
      onCerrar()
      alAvisar(`Gasto eliminado: ${res.texto}.`, async () => {
        try {
          const fallo = await conCandado(res.restaurar)
          if (res.servidor) router.refresh()
          if (fallo) alAvisar(fallo)
        } catch { alAvisar(SIN_SENAL) }
      })
    } catch {
      setError(SIN_SENAL)
    } finally {
      ocupado.current = false
      setGuardando(false)
    }
  }

  const raro = esDudoso(monto) ? `¿Quisiste decir ${monto.trim().replace(',', '.')}? Acá la coma separa los centavos.` : ''
  const yaSubida = !!o?.ticket_ruta && !pendiente && !nueva
  const entrada = <input className="vh" type="file" accept="image/*" onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) { setNueva(f); setQuitada(false); setGrande(false) } }} />

  return (
    <form ref={formulario} className="panel" noValidate onSubmit={(ev) => { ev.preventDefault(); void guardar(false) }}>
      <div className="head">
        <h2 className="title" id="hoja-gasto-viaje">{editando ? 'Editá el gasto' : 'Anotá un gasto del día'}</h2>
        <button type="button" className="x" aria-label="Cerrar" onClick={onCerrar}>
          <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>
      <input type="hidden" name="id" value={id} />
      <label className="field"><span>Qué fue</span>
        <input ref={campoConcepto} name="concepto" autoComplete="off" maxLength={80} placeholder="Top Golf" value={concepto}
          onChange={(ev) => { setConcepto(ev.target.value); setAnotado('') }} /></label>
      <div className="pair">
        <label className="field"><span>Monto</span>
          <input name="monto" inputMode="decimal" autoComplete="off" value={monto}
            onChange={(ev) => { setMonto(ev.target.value); setAnotado('') }} onBlur={() => setMonto(reescribir(monto))} /></label>
        <label className="field"><span>Moneda</span>
          <select name="moneda" value={moneda} onChange={(ev) => setMoneda(ev.target.value)}>
            {MONEDAS.map((x) => <option key={x}>{x}</option>)}
          </select></label>
      </div>
      <CampoFecha etiqueta="Día" name="dia" value={dia} onChange={setDia} mesInicial={viaje.inicio} />
      <fieldset className="field"><legend>Pagó</legend>
        <div className="chips">
          {integrantes.filter((i) => i.activo || i.id === o?.pagado_por).map((i) => (
            <label key={i.id} className="chip">
              <input type="radio" name="pagado_por" value={i.id} checked={quien === i.id} onChange={() => setQuien(i.id)} />
              <span>{i.soyYo ? 'Vos' : i.nombre}</span>
            </label>
          ))}
        </div></fieldset>
      <fieldset className="field"><legend>Categoría</legend>
        <div className="chips">
          {(Object.entries(CATEGORIAS_VIAJE) as [CategoriaGastoViaje, string][]).map(([k, texto]) => (
            <label key={k} className="chip">
              <input type="radio" name="categoria" value={k} checked={categoria === k} onChange={() => setCategoria(k)} />
              <span>{texto}</span>
            </label>
          ))}
        </div></fieldset>
      <div className="field"><span>Foto del ticket (opcional)</span>
        {tieneFoto ? (
          <div className="foto">
            <button type="button" className={`mini${grande ? ' grande' : ''}`} aria-label={grande ? 'Achicar la foto' : 'Agrandar la foto'} aria-pressed={grande} onClick={() => setGrande(!grande)}>
              {mini && <img src={mini} alt="" />}
            </button>
            <span className="que">
              <span className="sm mute">{yaSubida ? 'Ya está subida.' : 'Se sube junto con el gasto.'}</span>
              <span className="acc">
                <label className="linkbtn">{entrada}Cambiala</label>
                <button type="button" className="linkbtn" onClick={() => { setNueva(null); setQuitada(true); setGrande(false) }}>Sacala</button>
              </span>
            </span>
          </div>
        ) : (
          <label className="btn">{entrada}Sumá la foto del ticket</label>
        )}
      </div>
      <p className="after" role="status">{anotado || raro}</p>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="foot tres">
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        {editando
          ? <button type="button" className="btn" disabled={guardando} onClick={borrar}>Eliminá el gasto</button>
          : <button type="button" className="btn" disabled={guardando} onClick={() => void guardar(true)}>Anotá y seguí</button>}
        <button type="submit" className="btn solid" disabled={guardando}>{editando ? 'Guardá los cambios' : 'Anotá el gasto'}</button>
      </div>
    </form>
  )
}
