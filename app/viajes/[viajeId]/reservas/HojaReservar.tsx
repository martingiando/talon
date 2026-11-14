'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useActionState, useEffect, useRef } from 'react'
import type { TipoReserva } from '@/lib/supabase/filas'
import { CamposCobro } from './CamposCobro'
import { reservarConCobro, type RespuestaEstado } from './acciones'

type Integrante = { id: string; nombre: string; soyYo: boolean }
type Props = {
  viajeId: string; reservaId: string; titulo: string; monto: string; tipo: TipoReserva; integrantes: Integrante[]; hoy: string
  onCerrar: () => void; alAvisar: (texto: string) => void
}

/** "Reservá" una opción con precio: pregunta cómo se paga. Copia de HojaPago: el cuerpo se monta al abrir. */
export function HojaReservar({ abierta, ...p }: Props & { abierta: boolean }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (abierta && !d.open) { d.showModal(); d.querySelector<HTMLInputElement>('[name=cobro]:checked')?.focus() }
    if (!abierta && d.open) d.close()
  }, [abierta])
  return (
    <dialog ref={dialogo} className="sheet" aria-labelledby={`reservar-${p.reservaId}`} onClose={p.onCerrar}>
      {abierta && <Cuerpo {...p} />}
    </dialog>
  )
}

function Cuerpo({ viajeId, reservaId, titulo, monto, tipo, integrantes, hoy, onCerrar, alAvisar }: Props) {
  const router = useRouter()
  const [estado, enviar, pending] = useActionState<RespuestaEstado, FormData>(async (prev, form) => {
    const r = await reservarConCobro(viajeId, reservaId, prev, form)
    if (r?.error) return r
    router.refresh()
    onCerrar()
    if (r?.aviso) alAvisar(r.aviso)
    return r
  }, null)
  return (
    <form className="panel" noValidate onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); startTransition(() => enviar(f)) }}>
      <div className="head">
        <h2 className="title" id={`reservar-${reservaId}`}>Reservá {titulo}</h2>
        <button type="button" className="x" aria-label="Cerrar" onClick={onCerrar}>
          <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>
      <p className="mute">Cuesta {monto}.</p>
      <CamposCobro tipo={tipo} integrantes={integrantes} hoy={hoy} valores={{}} errores={{}} />
      {estado?.error && <p className="err" role="alert">{estado.error}</p>}
      <div className="foot">
        <button type="button" className="btn" onClick={onCerrar}>Cancelar</button>
        <button type="submit" className="btn solid" disabled={pending}>Reservá</button>
      </div>
    </form>
  )
}
