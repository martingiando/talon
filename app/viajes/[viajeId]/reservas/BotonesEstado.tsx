'use client'

import { useActionState, startTransition } from 'react'
import type { EstadoReserva } from '@/lib/supabase/filas'
import { cambiarEstado, type RespuestaEstado } from './acciones'

type Boton = { estado: EstadoReserva; texto: string; solido?: boolean; label?: string; clase?: string }

export function BotonesEstado({ viajeId, reservaId, botones }: { viajeId: string; reservaId: string; botones: Boton[] }) {
  const [res, cambiar, pendiente] = useActionState(
    (prev: RespuestaEstado, estado: EstadoReserva) => cambiarEstado(viajeId, reservaId, estado, prev), null)
  return (
    <>
      <div className="actions">
        {botones.map((b) => (
          <button key={b.estado} type="button" className={b.clase ?? `btn${b.solido ? ' solid' : ''}`} disabled={pendiente}
            aria-label={b.label} onClick={() => startTransition(() => cambiar(b.estado))}>{b.texto}</button>
        ))}
      </div>
      <p role="status" className={res?.error ? 'err' : 'sm mute'}>{res?.error ?? res?.aviso}</p>
    </>
  )
}
