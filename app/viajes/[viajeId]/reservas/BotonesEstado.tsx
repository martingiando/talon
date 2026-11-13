'use client'

import { useActionState } from 'react'
import type { EstadoReserva } from '@/lib/supabase/filas'
import { cambiarEstadoForm } from './acciones'

type Boton = { estado: EstadoReserva; texto: string; solido?: boolean; label?: string }

export function BotonesEstado({ viajeId, reservaId, botones }: { viajeId: string; reservaId: string; botones: Boton[] }) {
  const [res, accion, pendiente] = useActionState(cambiarEstadoForm, null)
  return (
    <form action={accion}>
      <input type="hidden" name="viajeId" value={viajeId} />
      <input type="hidden" name="reservaId" value={reservaId} />
      <div className="actions">
        {botones.map((b) => (
          <button key={b.estado} name="estado" value={b.estado} className={`btn${b.solido ? ' solid' : ''}`} disabled={pendiente} aria-label={b.label}>{b.texto}</button>
        ))}
      </div>
      <p role="status" className={res?.error ? 'err' : 'sm mute'}>{res?.error ?? res?.aviso}</p>
    </form>
  )
}
