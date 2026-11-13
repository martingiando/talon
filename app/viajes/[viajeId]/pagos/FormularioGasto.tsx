'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { Campo } from '@/components/Campo'
import { CATEGORIAS } from '@/lib/pagos/leer'
import { formatNumero, MONEDAS, parseMonto } from '@/lib/plata'
import type { EstadoGastoForm } from './acciones'

export function FormularioGasto({ accion, inicial, boton, cancelar, monedaFija, para }: {
  accion: (prev: EstadoGastoForm, form: FormData) => Promise<EstadoGastoForm>
  inicial: Record<string, string>
  boton: string
  cancelar: string
  monedaFija?: boolean
  para?: string
}) {
  const [estado, enviar, pendiente] = useActionState(accion, null)
  const e = estado?.errores ?? {}
  const vals = { ...inicial, ...estado?.valores }
  const v = (k: string) => vals[k] ?? ''
  return (
    <form action={enviar} style={{ display: 'grid', gap: 16 }}>
      {e.general && <p className="err" role="alert">{e.general}</p>}
      {para && <p className="mute">Para {para}</p>}
      <Campo etiqueta="Qué es" name="concepto" defaultValue={v('concepto')} error={e.concepto} />
      <label className="field">
        <span>Categoría</span>
        <select name="categoria" defaultValue={v('categoria') || 'otros'}>
          {Object.entries(CATEGORIAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
      </label>
      <div className="pair">
        <Campo etiqueta="Total" name="total" inputMode="decimal" defaultValue={v('total')} error={e.total}
          onBlur={(ev) => { const n = parseMonto(ev.currentTarget.value); if (n !== null) ev.currentTarget.value = formatNumero(n) }} />
        {monedaFija ? (
          <div className="field">
            <span>Moneda</span>
            <p>{v('moneda')}</p>
            <input type="hidden" name="moneda" value={v('moneda')} />
            <small className="mute">Tiene pagos cargados: no se puede cambiar la moneda.</small>
          </div>
        ) : (
          <label className="field">
            <span>Moneda</span>
            <select name="moneda" defaultValue={v('moneda')}>
              {MONEDAS.map((m) => <option key={m}>{m}</option>)}
            </select>
            {e.moneda && <small role="alert">{e.moneda}</small>}
          </label>
        )}
      </div>
      <div className="field">
        <Campo etiqueta="Fecha límite de pago (opcional)" name="fecha_limite" type="date" defaultValue={v('fecha_limite')} error={e.fecha_limite} />
        <small className="mute">Si se paga unos días antes, poné la fecha que da.</small>
      </div>
      <div className="form-actions">
        <button className="btn solid" disabled={pendiente}>{boton}</button>
        <Link className="btn" href={cancelar}>Cancelar</Link>
      </div>
    </form>
  )
}
