'use client'

import { useActionState } from 'react'
import { Campo } from '@/components/Campo'
import { MONEDAS } from '@/lib/plata'
import type { EstadoViaje } from './acciones'

type Valores = { nombre: string; destino: string; inicio: string; fin: string; moneda: string }

export function FormularioViaje({ accion, inicial, boton }: {
  accion: (prev: EstadoViaje, form: FormData) => Promise<EstadoViaje>
  inicial?: Valores
  boton: string
}) {
  const [estado, enviar, pendiente] = useActionState(accion, null)
  const e = estado?.errores ?? {}
  const v = (k: keyof Valores) => estado?.valores?.[k] ?? inicial?.[k] ?? (k === 'moneda' ? 'USD' : '')
  return (
    <form action={enviar} style={{ display: 'grid', gap: 16 }}>
      {e.general && <p className="err" role="alert">{e.general}</p>}
      <Campo etiqueta="Nombre" name="nombre" defaultValue={v('nombre')} error={e.nombre} />
      <Campo etiqueta="Destino" name="destino" defaultValue={v('destino')} error={e.destino} />
      <Campo etiqueta="Desde" name="inicio" type="date" defaultValue={v('inicio')} error={e.inicio} />
      <Campo etiqueta="Hasta" name="fin" type="date" defaultValue={v('fin')} error={e.fin} />
      <label className="field">
        <span>Moneda</span>
        <select name="moneda" defaultValue={v('moneda')}>
          {MONEDAS.map((m) => <option key={m}>{m}</option>)}
        </select>
        {e.moneda && <small role="alert">{e.moneda}</small>}
      </label>
      <button className="btn solid wide" disabled={pendiente}>{boton}</button>
    </form>
  )
}
