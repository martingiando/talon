'use client'

import { useActionState, useState } from 'react'
import { Aviso } from '@/components/Aviso'
import type { EstadoReserva, TipoReserva } from '@/lib/supabase/filas'
import { cambiarEstadoForm } from './acciones'
import { HojaReservar } from './HojaReservar'
import type { Quien } from '@/lib/integrantes'

type Boton = { estado: EstadoReserva; texto: string; solido?: boolean; link?: boolean; label?: string } // link: una acción secundaria, como "Pasala a opción"
type Cobro = { tipo: TipoReserva; integrantes: Quien[]; hoy: string; titulo: string; monto: string }

/** Con `cobro` (una opción con precio), "Ya la reservé" abre la hoja de cómo se paga; sin JavaScript envía el form de siempre. */
export function BotonesEstado({ viajeId, reservaId, botones, cobro }: { viajeId: string; reservaId: string; botones: Boton[]; cobro?: Cobro }) {
  const [res, accion, pendiente] = useActionState(cambiarEstadoForm, null)
  const [hoja, setHoja] = useState(false)
  const [aviso, setAviso] = useState('')
  return (
    <>
      <form action={accion}>
        <input type="hidden" name="viajeId" value={viajeId} />
        <input type="hidden" name="reservaId" value={reservaId} />
        <div className="actions">
          {botones.map((b) => (
            <button key={b.estado} name="estado" value={b.estado} className={b.link ? 'linkbtn' : `btn${b.solido ? ' solid' : ''}`} disabled={pendiente} aria-label={b.label}
              onClick={cobro && b.estado === 'reservada' ? (ev) => { ev.preventDefault(); setHoja(true) } : undefined}>{b.texto}</button>
          ))}
        </div>
        <p role="status" className={res?.error ? 'err' : 'sm mute'}>{res?.error ?? res?.aviso}</p>
      </form>
      {cobro && <HojaReservar viajeId={viajeId} reservaId={reservaId} {...cobro} abierta={hoja} onCerrar={() => setHoja(false)} alAvisar={setAviso} />}
      {aviso && <Aviso texto={aviso} onCerrar={() => setAviso('')} />}
    </>
  )
}
