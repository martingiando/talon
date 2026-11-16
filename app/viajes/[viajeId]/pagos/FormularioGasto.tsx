'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { Campo } from '@/components/Campo'
import { CampoFecha } from '@/components/Fecha'
import { CATEGORIAS } from '@/lib/pagos/leer'
import { formatNumero, MONEDAS, parseMonto } from '@/lib/plata'
import type { EstadoGastoForm } from './acciones'

export function FormularioGasto({ accion, inicial, boton, cancelar, monedaFija, para, inicioViaje, alojamiento, conSinPrecio }: {
  accion: (prev: EstadoGastoForm, form: FormData) => Promise<EstadoGastoForm>
  inicial: Record<string, string>
  boton: string
  cancelar: string
  monedaFija?: boolean
  para?: string
  inicioViaje: string
  alojamiento?: boolean
  conSinPrecio?: boolean
}) {
  const [sinPrecio, setSinPrecio] = useState(!!inicial.sin_precio)
  const [version, setVersion] = useState(0)
  const [estado, enviar, pendiente] = useActionState(async (p: EstadoGastoForm, f: FormData) => {
    setVersion((n) => n + 1) // remonta la fecha con lo que devuelva el servidor
    return accion(p, f)
  }, null)
  const e = estado?.errores ?? {}
  const vals = { ...inicial, ...estado?.valores }
  const v = (k: string) => vals[k] ?? ''
  return (
    <form action={enviar} style={{ display: 'grid', gap: 16 }}>
      {e.general && <p className="err" role="alert">{e.general}</p>}
      {para && <p className="mute">Para {para}</p>}
      <Campo etiqueta="Qué es" name="concepto" placeholder="Seguro de viaje" defaultValue={v('concepto')} error={e.concepto} />
      <label className="field">
        <span>Categoría</span>
        <select key={`c${version}`} name="categoria" defaultValue={v('categoria') || 'otros'}>
          {Object.entries(CATEGORIAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
      </label>
      {conSinPrecio && (
        <>
          {/* controlada: el reset del form la vuelve a como se montó; con la key se remonta con lo que dice sinPrecio */}
          <label className="check"><input key={`sp${version}`} type="checkbox" name="sin_precio" checked={sinPrecio} onChange={(ev) => setSinPrecio(ev.target.checked)} /> Todavía no tiene precio</label>
          {e.sin_precio && <small role="alert">{e.sin_precio}</small>}
        </>
      )}
      {!(conSinPrecio && sinPrecio) && <div className="pair">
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
            <select key={`mo${version}`} name="moneda" defaultValue={v('moneda')}>
              {MONEDAS.map((m) => <option key={m}>{m}</option>)}
            </select>
            {e.moneda && <small role="alert">{e.moneda}</small>}
          </label>
        )}
      </div>}
      <div className="field">
        <CampoFecha key={version} etiqueta="Fecha límite de pago (opcional)" name="fecha_limite" defaultValue={v('fecha_limite')} mesInicial={inicioViaje} error={e.fecha_limite} />
        <small className="mute">Si se paga unos días antes, poné la fecha que da.</small>
      </div>
      {alojamiento && (
        // sin marcar no viene en valores: v() la volvería a marcar con lo de inicial
        <label className="check"><input type="checkbox" name="en_alojamiento" defaultChecked={!!(estado?.valores ?? inicial).en_alojamiento} /> Se paga en el alojamiento: vence el día de llegada</label>
      )}
      <div className="form-actions">
        <button className="btn solid" disabled={pendiente}>{boton}</button>
        <Link className="btn" href={cancelar}>Cancelar</Link>
      </div>
    </form>
  )
}
